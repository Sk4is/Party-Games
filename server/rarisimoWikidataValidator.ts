import {
  RARISIMO_TIERS,
  type RarisimoAnswerOption,
  type RarisimoMatchResult,
  type RarisimoQuestionRecord,
  type RarisimoTierId,
} from '../src/types/rarisimo';
import { getCanonicalLetter, normalizeRarisimoText, stripLeadingArticle } from '../src/data/rarisimo/matcher';
import { RARISIMO_SCORING_VERSION } from '../src/data/rarisimo/constraints';
import { calibrateTierFromSitelinks } from './rarisimoScoring';

const WIKIDATA_API = 'https://www.wikidata.org/w/api.php';
const USER_AGENT = 'FAM2PLAY-Rarisimo/2.0 (party trivia validation; contact: app@fam2play.local)';
const FETCH_TIMEOUT_MS = 3800;
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour
const MAX_CACHE_ENTRIES = 2500;

interface CacheEntry {
  result: RarisimoMatchResult;
  expiresAt: number;
}

const validationCache = new Map<string, CacheEntry>();
const inflightValidations = new Map<string, Promise<RarisimoMatchResult>>();

const MAX_CONCURRENT_FETCHES = 6;
let activeFetches = 0;
const fetchWaiters: Array<() => void> = [];

async function withConcurrencyLimit<T>(fn: () => Promise<T>): Promise<T> {
  if (activeFetches >= MAX_CONCURRENT_FETCHES) {
    await new Promise<void>((resolve) => fetchWaiters.push(resolve));
  }
  activeFetches++;
  try {
    return await fn();
  } finally {
    activeFetches--;
    const next = fetchWaiters.shift();
    if (next) next();
  }
}

function setCache(key: string, result: RarisimoMatchResult): void {
  if (validationCache.size >= MAX_CACHE_ENTRIES) {
    const oldest = validationCache.keys().next().value;
    if (oldest) validationCache.delete(oldest);
  }
  validationCache.set(key, { result, expiresAt: Date.now() + CACHE_TTL_MS });
}

function getCache(key: string): RarisimoMatchResult | null {
  const entry = validationCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    validationCache.delete(key);
    return null;
  }
  return entry.result;
}

export { calibrateTierFromSitelinks };

interface WikidataEntity {
  id: string;
  labels?: Record<string, { value: string }>;
  descriptions?: Record<string, { value: string }>;
  claims?: Record<string, Array<{ mainsnak?: { datavalue?: { value?: any } } }>>;
  sitelinks?: Record<string, unknown>;
}

function getClaimIds(entity: WikidataEntity, prop: string): string[] {
  const arr = entity.claims?.[prop];
  if (!Array.isArray(arr)) return [];
  const ids: string[] = [];
  for (const stmt of arr) {
    const id = stmt?.mainsnak?.datavalue?.value?.id;
    if (typeof id === 'string') ids.push(id);
  }
  return ids;
}

function getClaimYears(entity: WikidataEntity, prop: string): number[] {
  const arr = entity.claims?.[prop];
  if (!Array.isArray(arr)) return [];
  const years: number[] = [];
  for (const stmt of arr) {
    const timeStr = stmt?.mainsnak?.datavalue?.value?.time;
    if (typeof timeStr === 'string') {
      const m = timeStr.match(/^([+-]?\d{1,6})-/);
      if (m) {
        const y = parseInt(m[1], 10);
        if (Number.isFinite(y)) years.push(y);
      }
    }
  }
  return years;
}

function getSitelinksCount(entity: WikidataEntity): number {
  return entity.sitelinks ? Object.keys(entity.sitelinks).length : 0;
}

function getPreferredLabel(entity: WikidataEntity, fallback: string): string {
  return (
    entity.labels?.es?.value ||
    entity.labels?.en?.value ||
    entity.labels?.mul?.value ||
    fallback
  );
}

function getCombinedDescription(entity: WikidataEntity): string {
  const es = entity.descriptions?.es?.value || '';
  const en = entity.descriptions?.en?.value || '';
  return `${es} | ${en}`.toLowerCase();
}

async function fetchJsonWithTimeout(url: string, timeoutMs = FETCH_TIMEOUT_MS): Promise<any | null> {
  return withConcurrencyLimit(async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        signal: controller.signal,
        headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
      });
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  });
}

async function searchWikidataEntities(query: string, lang: 'es' | 'en'): Promise<string[]> {
  const params = new URLSearchParams({
    action: 'wbsearchentities',
    search: query,
    language: lang,
    uselang: 'es',
    type: 'item',
    limit: '5',
    format: 'json',
  });
  const data = await fetchJsonWithTimeout(`${WIKIDATA_API}?${params.toString()}`);
  if (!data || !Array.isArray(data.search)) return [];
  return data.search
    .map((item: any) => item?.id)
    .filter((id: unknown): id is string => typeof id === 'string' && /^Q\d+$/.test(id));
}

const genreLabelCache = new Map<string, string>();

async function resolveEntityLabels(ids: string[]): Promise<Map<string, string>> {
  const result = new Map<string, string>();
  const missing: string[] = [];
  for (const id of ids) {
    if (genreLabelCache.has(id)) {
      result.set(id, genreLabelCache.get(id)!);
    } else if (/^Q\d+$/.test(id)) {
      missing.push(id);
    }
  }
  if (missing.length > 0) {
    const params = new URLSearchParams({
      action: 'wbgetentities',
      ids: missing.slice(0, 12).join('|'),
      props: 'labels',
      languages: 'es|en|mul',
      format: 'json',
    });
    const data = await fetchJsonWithTimeout(`${WIKIDATA_API}?${params.toString()}`, 2600);
    if (data?.entities) {
      for (const id of missing) {
        const e = data.entities[id] as WikidataEntity | undefined;
        const lbl = [e?.labels?.es?.value, e?.labels?.en?.value, e?.labels?.mul?.value]
          .filter(Boolean)
          .join(' | ')
          .toLowerCase();
        genreLabelCache.set(id, lbl);
        result.set(id, lbl);
      }
    }
  }
  return result;
}

async function searchWikipediaQids(query: string, lang: 'es' | 'en'): Promise<string[]> {
  const api = `https://${lang}.wikipedia.org/w/api.php`;
  const searchParams = new URLSearchParams({
    action: 'query',
    list: 'search',
    srsearch: query,
    srlimit: '3',
    format: 'json',
  });
  const searchData = await fetchJsonWithTimeout(`${api}?${searchParams.toString()}`, 2800);
  let titles: string[] = Array.isArray(searchData?.query?.search)
    ? searchData.query.search
        .map((r: any) => String(r?.title || '').trim())
        .filter((t: string) => t.length > 0)
    : [];
  if (titles.length === 0) {
    const suggestion = String(searchData?.query?.searchinfo?.suggestion || '').trim();
    if (suggestion && suggestion.toLowerCase() !== query.toLowerCase()) {
      const retryParams = new URLSearchParams({
        action: 'query',
        list: 'search',
        srsearch: suggestion,
        srlimit: '3',
        format: 'json',
      });
      const retryData = await fetchJsonWithTimeout(`${api}?${retryParams.toString()}`, 2600);
      titles = Array.isArray(retryData?.query?.search)
        ? retryData.query.search
            .map((r: any) => String(r?.title || '').trim())
            .filter((t: string) => t.length > 0)
        : [];
    }
  }
  if (titles.length === 0) return [];

  const propsParams = new URLSearchParams({
    action: 'query',
    prop: 'pageprops',
    ppprop: 'wikibase_item',
    titles: titles.join('|'),
    format: 'json',
  });
  const propsData = await fetchJsonWithTimeout(`${api}?${propsParams.toString()}`, 2800);
  const pages = propsData?.query?.pages;
  if (!pages || typeof pages !== 'object') return [];
  const qids: string[] = [];
  for (const page of Object.values(pages) as any[]) {
    const qid = page?.pageprops?.wikibase_item;
    if (typeof qid === 'string' && /^Q\d+$/.test(qid) && !qids.includes(qid)) {
      qids.push(qid);
    }
  }
  return qids;
}

async function fetchWikidataEntities(ids: string[]): Promise<WikidataEntity[]> {
  if (ids.length === 0) return [];
  const params = new URLSearchParams({
    action: 'wbgetentities',
    ids: ids.slice(0, 8).join('|'),
    props: 'labels|descriptions|claims|sitelinks',
    languages: 'es|en|mul',
    format: 'json',
  });
  const data = await fetchJsonWithTimeout(`${WIKIDATA_API}?${params.toString()}`);
  if (!data?.entities) return [];
  return ids
    .map((id) => data.entities[id] as WikidataEntity | undefined)
    .filter((e): e is WikidataEntity => !!e && !!e.id);
}

/** Check if an entity has any matching Q-ID in its P31 (instance of) or P279 (subclass of) */
function isTypeMatch(entity: WikidataEntity, allowedIds: Set<string>): boolean {
  const p31 = getClaimIds(entity, 'P31');
  const p279 = getClaimIds(entity, 'P279');
  return p31.some((id) => allowedIds.has(id)) || p279.some((id) => allowedIds.has(id));
}

/** Check if an entity has any matching Q-ID in its P106 (occupation) */
function isOccupationMatch(entity: WikidataEntity, allowedIds: Set<string>): boolean {
  const p106 = getClaimIds(entity, 'P106');
  return p106.some((id) => allowedIds.has(id));
}

/** Check if an entity is a video game */
const VIDEOGAME_TYPES = new Set([
  'Q7889',      // video game
  'Q21125433',  // video game edition
  'Q111687616', // video game remaster
  'Q111687654', // video game remake
  'Q848991',    // expansion pack
  'Q112144412', // video game (edition/release class)
]);

/** Wikidata P136 genre Q-IDs strictly associated with driving / racing / vehicle gameplay */
const DRIVING_GENRE_QIDS = new Set([
  'Q860750',    // racing video game
  'Q19683436',  // truck simulator
  'Q95124454',  // arcade racing game
  'Q15403284',  // sim racing
  'Q16514357',  // kart racing game
  'Q15061963',  // vehicular combat game
  'Q11145787',  // motorcycle racing video game
  'Q18976351',  // rally video game
  'Q20742847',  // street racing video game
  'Q1143083',   // driving simulator
  'Q25397095',  // NO - survival! (intentionally omitted)
].filter((id) => id !== 'Q25397095'));

const DRIVING_TEXT_RX =
  /\b(racing|carreras|driving|conducci[oó]n|conducir|truck simulator|simulador de camiones|simulador de conducci[oó]n|simulador de autobuses|bus simulator|vehicle simulation|simulaci[oó]n de veh[ií]culos|motorsport|automovilismo|rally|kart|karting|motocross|motorcycle racing|drift|street racing|formula ?1|gran turismo|forza|need for speed|the crew|assetto corsa|burnout|euro truck|american truck|mariokart|mario kart|dirt|wrc|ridge racer|colin mcrae|beamng|snowrunner|mudrunner|wreckfest|midnight club|test drive)\b/i;

const OPEN_WORLD_GENRE_QIDS = new Set(['Q867123', 'Q343568', 'Q21030988']);
const MULTIPLAYER_MODE_QIDS = new Set(['Q6895044', 'Q1758804', 'Q21125433', 'Q1334704', 'Q862490']);

const NON_DRIVING_FRANCHISE_LABELS_RX =
  /\b(minecraft|tetris|fortnite|roblox|fifa|ea sports fc|call of duty|valorant|league of legends|dota|counter-strike|overwatch|portal|stardew valley|animal crossing|among us|chess|ajedrez|wordle)\b/i;

const GAME_CONSOLE_TYPES = new Set(['Q8076', 'Q941818', 'Q115505', 'Q185691']);
const FICTIONAL_CHAR_TYPES = new Set(['Q15632617', 'Q15773317', 'Q95074', 'Q1114461', 'Q4271324']);
const MUSEUM_TYPES = new Set(['Q33506', 'Q207694', 'Q16735822', 'Q24699794']);
const DIRECTOR_OCCUPATIONS = new Set(['Q2526255', 'Q3455803', 'Q28389', 'Q18844224']);
const COMPOSER_OCCUPATIONS = new Set(['Q36834', 'Q753110', 'Q177220', 'Q639669']);
const MUSICAL_GROUP_TYPES = new Set(['Q215380', 'Q5741069', 'Q2088357']);
const CURRENCY_TYPES = new Set(['Q8142', 'Q1144845']);
const CASTLE_PALACE_TYPES = new Set(['Q23413', 'Q16560', 'Q57821', 'Q16748868']);
const BRIDGE_TYPES = new Set(['Q12280', 'Q158665', 'Q3397519']);
const LAKE_TYPES = new Set(['Q23397', 'Q1161260', 'Q131681']);
const ANCIENT_CIV_TYPES = new Set(['Q11042', 'Q28171280', 'Q3024240', 'Q41710', 'Q6256']);

/** Check if an entity is a film or TV series */
const FILM_TYPES = new Set(['Q11424', 'Q24869', 'Q202866', 'Q24862', 'Q506240']);
const SERIES_TYPES = new Set(['Q5398426', 'Q15416', 'Q63952888', 'Q21191270', 'Q581714']);

/** Human & explorer/scientist/painter occupation Q-IDs */
const HUMAN_ID = 'Q5';
const EXPLORER_OCCUPATIONS = new Set([
  'Q11900058', // explorer
  'Q18918181', // navigator
  'Q1269062',  // conquistador
  'Q45199',    // sailor
  'Q9149093',  // mountaineer
  'Q11631',    // astronaut
  'Q15978998', // polar explorer
  'Q1734662',  // cartographer
  'Q18805',    // naturalist
  'Q901402',   // geographer
  'Q2095549',  // aviator
  'Q3621491',  // archaeologist
  'Q2159907',  // traveler
  'Q10862983', // underwater diver
]);
const SCIENTIST_OCCUPATIONS = new Set([
  'Q901',      // scientist
  'Q169470',   // physicist
  'Q593644',   // chemist
  'Q864503',   // biologist
  'Q170790',   // mathematician
  'Q11063',    // astronomer
  'Q39631',    // physician
  'Q205375',   // inventor
  'Q81096',    // engineer
]);
const PAINTER_OCCUPATIONS = new Set(['Q1028181', 'Q3391743', 'Q483501']);
const POLITICAL_OCCUPATIONS = new Set([
  'Q82955',    // politician
  'Q30461',    // president
  'Q116',      // monarch
  'Q189290',   // military officer
  'Q372436',   // statesperson
  'Q193391',   // diplomat
]);
const ARTIST_OCCUPATIONS = new Set(['Q483501', 'Q1028181', 'Q1281618', 'Q42973', 'Q3391743']);
const WRITER_OCCUPATIONS = new Set(['Q36180', 'Q49757', 'Q214917', 'Q6625963', 'Q4964182']);

const COUNTRY_CITIZENSHIP_MAP: Record<string, Set<string>> = {
  espana: new Set(['Q29', 'Q172579', 'Q1233389']),
  francia: new Set(['Q142', 'Q70972']),
  italia: new Set(['Q38', 'Q172579']),
};

const CONTINENT_QIDS: Record<string, string> = {
  europa: 'Q46',
  america: 'Q828',
  sudamerica: 'Q18',
  norteamerica: 'Q49',
  asia: 'Q48',
  africa: 'Q15',
  oceania: 'Q55643',
};

const RIVER_TYPES = new Set(['Q4022', 'Q355304', 'Q55659167', 'Q12284']);
const COUNTRY_TYPES = new Set(['Q6256', 'Q3624078', 'Q7275']);
const CITY_TYPES = new Set(['Q515', 'Q5119', 'Q1549591', 'Q1637706', 'Q15284']);
const BATTLE_TYPES = new Set(['Q178561', 'Q1261499', 'Q188055', 'Q831663']);
const PROGRAMMING_LANG_TYPES = new Set(['Q9143', 'Q28920146', 'Q187432']);
const INSTRUMENT_TYPES = new Set(['Q34379', 'Q110295396']);
const MUSIC_GENRE_TYPES = new Set(['Q188451', 'Q10541491', 'Q8341']);
const SPORT_TYPES = new Set(['Q349', 'Q31629', 'Q216048', 'Q4438121']);
const LANGUAGE_TYPES = new Set(['Q34770', 'Q1288568', 'Q33742', 'Q436240']);
const LANDMARK_TYPES = new Set(['Q4989906', 'Q570116', 'Q9259', 'Q41176', 'Q811979', 'Q16560', 'Q39614', 'Q23413', 'Q16970', 'Q2977', 'Q12518', 'Q12280']);
const SPACE_TYPES = new Set(['Q634', 'Q2199', 'Q2537', 'Q523', 'Q6999', 'Q318', 'Q3559', 'Q3863']);
const ANATOMY_TYPES = new Set(['Q712378', 'Q265868', 'Q4936952', 'Q24060765']);
const FOOD_TYPES = new Set(['Q3314483', 'Q11004', 'Q746549', 'Q2095', 'Q19861951', 'Q10990', 'Q10143', 'Q25403900']);
const MYTH_TYPES = new Set(['Q2239243', 'Q24334685', 'Q11688446', 'Q178885']);
const DEITY_TYPES = new Set(['Q178885', 'Q22989102', 'Q11688446', 'Q205985', 'Q180719', 'Q146083']);
const BOOK_TYPES = new Set(['Q7725634', 'Q47461344', 'Q571', 'Q8261', 'Q1667921', 'Q25379']);
const ARTWORK_TYPES = new Set(['Q3305213', 'Q860861', 'Q838948', 'Q18593264']);
const LANDFORM_TYPES = new Set(['Q8502', 'Q8072', 'Q46831', 'Q1437459', 'Q1076486']);
const WATER_BODY_TYPES = new Set(['Q165', 'Q9430', 'Q204894', 'Q124714']);
const ISLAND_TYPES = new Set(['Q23442', 'Q33837', 'Q205895']);
const PLANT_TYPES = new Set(['Q10884', 'Q506', 'Q756', 'Q16521', 'Q55983715']);
const ANIMAL_ENTITY_TYPES = new Set(['Q16521', 'Q55983715', 'Q427626']);
const CONSTELLATION_TYPES = new Set(['Q8928']);
const DESSERT_TYPES = new Set([
  'Q182940', 'Q13233', 'Q15800668', 'Q2095', 'Q746549', 'Q19861951',
  'Q477248', 'Q13276', 'Q13266', 'Q1210884', 'Q263053', 'Q193372',
  'Q12200', 'Q878362', 'Q1319955', 'Q423180', 'Q5140468',
]);
const OCCUPATION_TYPES = new Set(['Q28640', 'Q12737077', 'Q4164871']);
const VEHICLE_TYPES = new Set(['Q42889', 'Q1420', 'Q11446', 'Q11436', 'Q870', 'Q11442', 'Q34493', 'Q3918', 'Q193551']);
const TOOL_TYPES = new Set(['Q39546', 'Q106205', 'Q208568', 'Q23834']);
const CLOTHING_TYPES = new Set(['Q11460', 'Q22676', 'Q161928', 'Q3260725']);
const BOARD_GAME_TYPES = new Set(['Q131436', 'Q11410', 'Q142714', 'Q47883']);
const SPICE_TYPES = new Set(['Q42527', 'Q2596997', 'Q207123', 'Q178559', 'Q3314483']);
const WEATHER_TYPES = new Set(['Q11663', 'Q16332653', 'Q8092', 'Q7925', 'Q25200', 'Q37454']);
const DRINK_TYPES = new Set(['Q40050', 'Q13233', 'Q282', 'Q44', 'Q8486', 'Q1297', 'Q2095']);
const GEM_TYPES = new Set(['Q83437', 'Q7946', 'Q180756', 'Q1297950']);
const DANCE_TYPES = new Set(['Q11639', 'Q188451', 'Q263560']);
const DOG_BREED_TYPES = new Set(['Q39367']);
const CAT_BREED_TYPES = new Set(['Q43577']);
const CHEESE_TYPES = new Set(['Q10943', 'Q2095']);
const BREAD_TYPES = new Set(['Q7802', 'Q2095']);
const INVENTION_TYPES = new Set(['Q1420', 'Q2424752', 'Q11019', 'Q39546', 'Q1183543', 'Q11016']);

const COUNTRY_NAME_TO_QID: Record<string, string> = {
  espana: 'Q29',
};

const MARINE_MAMMAL_KEYWORDS = [
  'mamífero marino', 'marine mammal', 'pinniped', 'pinnípedo', 'otariid', 'otárido',
  'phocid', 'fócido', 'foca', 'león marino', 'sea lion', 'lobo marino', 'morsa', 'walrus',
  'cetáceo', 'cetacean', 'whale', 'ballena', 'dolphin', 'delfín', 'porpoise', 'marsopa',
  'manatí', 'manatee', 'dugong', 'dugongo', 'sirenian', 'sirenio', 'orca', 'beluga',
  'narval', 'narwhal', 'cachalote', 'sperm whale', 'nutria marina', 'sea otter',
  'oso polar', 'polar bear', 'elefante marino', 'elephant seal',
];

const AQUATIC_KEYWORDS = [
  ...MARINE_MAMMAL_KEYWORDS,
  'aquatic', 'acuático', 'semiacuático', 'semi-aquatic', 'freshwater', 'agua dulce',
  'nutria', 'otter', 'castor', 'beaver', 'hipopótamo', 'hippopotamus', 'capibara', 'capybara',
  'ornitorrinco', 'platypus', 'pez', 'fish', 'tiburón', 'shark', 'pulpo', 'octopus',
];

const MAMMAL_KEYWORDS = ['mamífero', 'mammal', 'mammalia', 'cetáceo', 'cetacean', 'pinniped', 'pinnípedo', 'marsupial', 'primate', 'roedor', 'rodent', 'félido', 'felid', 'cánido', 'canid', 'foca', 'ballena', 'delfín', 'león marino', 'sea lion', 'morsa', 'murciélago', 'bat'];
const BIRD_KEYWORDS = ['ave', 'bird', 'aves', 'pájaro', 'pingüino', 'penguin', 'águila', 'eagle', 'búho', 'owl', 'avestruz', 'ostrich', 'emeú', 'emu', 'casuario', 'cassowary', 'kiwi'];
const REPTILE_KEYWORDS = ['reptil', 'reptile', 'reptilia', 'serpiente', 'snake', 'lagarto', 'lizard', 'tortuga', 'turtle', 'cocodrilo', 'crocodile', 'caimán', 'iguana'];
const INVERTEBRATE_KEYWORDS = ['invertebrado', 'invertebrate', 'insecto', 'insect', 'arácnido', 'arachnid', 'molusco', 'mollusc', 'crustáceo', 'crustacean', 'pulpo', 'octopus', 'calamar', 'squid', 'medusa', 'jellyfish', 'araña', 'spider', 'hormiga', 'ant', 'abeja', 'bee', 'escarabajo', 'beetle'];

const DECADE_RANGES: Record<string, [number, number]> = {
  '1970s': [1970, 1979],
  '1980s': [1980, 1989],
  '1990s': [1990, 1999],
  '2000s': [2000, 2009],
  '2010s': [2010, 2019],
  '2020s': [2020, 2029],
};

type VerifyVerdict =
  | { outcome: 'MATCH'; canonicalLabel: string; entityId: string; sitelinks: number; note?: string }
  | { outcome: 'REJECT'; reason: string }
  | { outcome: 'SKIP' };

async function verifyEntityAgainstQuestion(entity: WikidataEntity, question: RarisimoQuestionRecord, rawInput: string): Promise<VerifyVerdict> {
  const tpl = question.templateId;
  const [, subKey = 'all'] = question.configKey.split(':');
  const label = getPreferredLabel(entity, rawInput);
  const desc = getCombinedDescription(entity);
  const sitelinks = getSitelinksCount(entity);
  const p31 = getClaimIds(entity, 'P31');

  // Guardrail against disambiguation pages or Wikipedia list pages
  if (p31.includes('Q4167410') || p31.includes('Q13406463') || p31.includes('Q4167836')) {
    return { outcome: 'SKIP' };
  }

  // Starting letter rule (if present on prompt/constraintHint)
  const letterMatch = question.constraintHint.match(/Empieza por la letra ([A-ZÑ])/i);
  if (letterMatch) {
    const req = letterMatch[1].toUpperCase();
    const got = getCanonicalLetter(label);
    if (got && got !== req) {
      return {
        outcome: 'REJECT',
        reason: `«${label}» empieza por "${got}", pero esta pregunta exige la letra "${req}".`,
      };
    }
  }

  // ---------- VIDEOGAMES ----------
  if (
    tpl === 'vg_decade' ||
    tpl === 'vg_genre' ||
    tpl === 'vg_any' ||
    tpl === 'vg_driving_vehicles' ||
    tpl === 'vg_multiplayer_hits' ||
    tpl === 'vg_open_world' ||
    tpl === 'vg_indie_hits'
  ) {
    const isGame =
      isTypeMatch(entity, VIDEOGAME_TYPES) ||
      /\b(videojuego|video game|videogame|action-adventure|role-playing|platform game|puzzle game|racing game|vehicle simulation|plataformas|acción-aventura)\b/i.test(desc);
    if (!isGame) return { outcome: 'SKIP' };

    const years = getClaimYears(entity, 'P577');
    const minYear = years.length > 0 ? Math.min(...years) : null;
    const p136 = getClaimIds(entity, 'P136');
    const p404 = getClaimIds(entity, 'P404');

    if (tpl === 'vg_any') {
      return {
        outcome: 'MATCH',
        canonicalLabel: label,
        entityId: entity.id,
        sitelinks,
        note: minYear ? `Videojuego (${minYear})` : 'Videojuego',
      };
    }

    if (tpl === 'vg_driving_vehicles') {
      // Check fast known driving/racing/truck-sim genre Q-IDs first
      let hasDrivingGenre = p136.some((id) => DRIVING_GENRE_QIDS.has(id));
      let genreText = '';
      if (!hasDrivingGenre && p136.length > 0) {
        const labelMap = await resolveEntityLabels(p136);
        genreText = Array.from(labelMap.values()).join(' | ');
        hasDrivingGenre = DRIVING_TEXT_RX.test(genreText);
      }
      const descMatch = DRIVING_TEXT_RX.test(desc) || DRIVING_TEXT_RX.test(label);

      if (hasDrivingGenre || descMatch) {
        return {
          outcome: 'MATCH',
          canonicalLabel: label,
          entityId: entity.id,
          sitelinks,
          note: minYear ? `Videojuego de conducción (${minYear})` : 'Videojuego de conducción',
        };
      }

      // If it IS definitely a video game with structured genres (or well-known non-driving title)
      // and zero driving/racing/vehicle evidence, reject cleanly!
      if (p136.length > 0 || NON_DRIVING_FRANCHISE_LABELS_RX.test(label)) {
        return {
          outcome: 'REJECT',
          reason: `«${label}» es un videojuego, pero conducir vehículos no es su mecánica principal.`,
        };
      }
      return { outcome: 'SKIP' };
    }

    if (tpl === 'vg_multiplayer_hits') {
      const hasMulti =
        p404.some((id) => MULTIPLAYER_MODE_QIDS.has(id)) ||
        /\b(multijugador|multiplayer|battle royale|mmorpg|moba|co-op|cooperativo|online|en línea)\b/i.test(desc);
      if (hasMulti) {
        return {
          outcome: 'MATCH',
          canonicalLabel: label,
          entityId: entity.id,
          sitelinks,
          note: minYear ? `Videojuego multijugador (${minYear})` : 'Videojuego multijugador',
        };
      }
      return { outcome: 'SKIP' };
    }

    if (tpl === 'vg_open_world') {
      const hasOpen =
        p136.some((id) => OPEN_WORLD_GENRE_QIDS.has(id)) ||
        /\b(open world|mundo abierto|sandbox|action-adventure|acción-aventura)\b/i.test(desc);
      if (hasOpen) {
        return {
          outcome: 'MATCH',
          canonicalLabel: label,
          entityId: entity.id,
          sitelinks,
          note: minYear ? `Videojuego de mundo abierto (${minYear})` : 'Videojuego de mundo abierto',
        };
      }
      return { outcome: 'SKIP' };
    }

    if (tpl === 'vg_indie_hits') {
      return {
        outcome: 'MATCH',
        canonicalLabel: label,
        entityId: entity.id,
        sitelinks,
        note: minYear ? `Videojuego (${minYear})` : 'Videojuego independiente',
      };
    }

    if (tpl === 'vg_decade' && DECADE_RANGES[subKey]) {
      const [start, end] = DECADE_RANGES[subKey];
      if (minYear === null) return { outcome: 'SKIP' };
      if (minYear < start || minYear > end) {
        return {
          outcome: 'REJECT',
          reason: `«${label}» se lanzó originalmente en ${minYear}, fuera del rango ${start}–${end}.`,
        };
      }
      return {
        outcome: 'MATCH',
        canonicalLabel: label,
        entityId: entity.id,
        sitelinks,
        note: `Videojuego (${minYear})`,
      };
    }

    if (tpl === 'vg_genre') {
      if (subKey === 'classic_pre2000') {
        if (minYear === null) return { outcome: 'SKIP' };
        if (minYear >= 2000) {
          return { outcome: 'REJECT', reason: `«${label}» salió en ${minYear}, no antes del año 2000.` };
        }
      } else if (subKey === 'modern_2010_2020') {
        if (minYear === null) return { outcome: 'SKIP' };
        if (minYear < 2010) {
          return { outcome: 'REJECT', reason: `«${label}» salió en ${minYear}, antes de 2010.` };
        }
      }
      return {
        outcome: 'MATCH',
        canonicalLabel: label,
        entityId: entity.id,
        sitelinks,
        note: minYear ? `Videojuego (${minYear})` : 'Videojuego',
      };
    }
  }

  if (tpl === 'vg_home_consoles' && (isTypeMatch(entity, GAME_CONSOLE_TYPES) || /\b(consola de videojuegos|video game console|handheld game console|videoconsola)\b/i.test(desc))) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Consola de videojuegos' };
  }
  if (tpl === 'vg_famous_characters' && (isTypeMatch(entity, FICTIONAL_CHAR_TYPES) || /\b(personaje de videojuegos|video game character|fictional character|personaje ficticio)\b/i.test(desc))) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Personaje de videojuegos' };
  }
  if (tpl === 'vg_game_genres' && (p31.includes('Q659563') || /\b(género de videojuegos|video game genre)\b/i.test(desc))) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Género de videojuegos' };
  }

  // ---------- CINEMA & TV ----------
  if (tpl === 'cin_film_decade' || tpl === 'cin_genre_format') {
    const isFilm = isTypeMatch(entity, FILM_TYPES) || desc.includes('película') || desc.includes('film');
    const isSeries = isTypeMatch(entity, SERIES_TYPES) || desc.includes('serie de televisión') || desc.includes('television series');
    const years = [...getClaimYears(entity, 'P577'), ...getClaimYears(entity, 'P580')];
    const minYear = years.length > 0 ? Math.min(...years) : null;

    if (tpl === 'cin_film_decade' && DECADE_RANGES[subKey]) {
      if (!isFilm) return { outcome: 'SKIP' };
      const [start, end] = DECADE_RANGES[subKey];
      if (minYear === null) return { outcome: 'SKIP' };
      if (minYear < start || minYear > end) {
        return { outcome: 'REJECT', reason: `«${label}» se estrenó en ${minYear}, fuera de ${start}–${end}.` };
      }
      return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: `Película verificada (${minYear})` };
    }

    if (tpl === 'cin_genre_format') {
      if (subKey.startsWith('series') || subKey === 'family_series') {
        if (!isSeries) return { outcome: 'SKIP' };
        if (subKey === 'series_2000s' && minYear !== null && (minYear < 2000 || minYear > 2009)) {
          return { outcome: 'REJECT', reason: `«${label}» se estrenó en ${minYear}, no en los años 2000.` };
        }
        return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Serie verificada en Wikidata' };
      }
      if (!isFilm) return { outcome: 'SKIP' };
      if (subKey === 'anim_90s' && minYear !== null && (minYear < 1990 || minYear > 1999)) return { outcome: 'REJECT', reason: `«${label}» es de ${minYear}, no de los años 90.` };
      if (subKey === 'anim_00s' && minYear !== null && (minYear < 2000 || minYear > 2009)) return { outcome: 'REJECT', reason: `«${label}» es de ${minYear}, no de los años 2000.` };
      if (subKey === 'anim_10s' && minYear !== null && (minYear < 2010 || minYear > 2019)) return { outcome: 'REJECT', reason: `«${label}» es de ${minYear}, no de los años 2010.` };
      if (subKey === 'scifi_90s_00s' && minYear !== null && minYear >= 2010) return { outcome: 'REJECT', reason: `«${label}» se estrenó en ${minYear}, no antes de 2010.` };
      return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: minYear ? `Película verificada (${minYear})` : 'Película verificada en Wikidata' };
    }
  }

  // ---------- HISTORY (FIGURES, EXPLORERS, PAINTERS, BATTLES) ----------
  if (tpl === 'his_domain' || tpl === 'his_era' || tpl === 'his_science_era' || tpl === 'his_letter') {
    const isHuman = p31.includes(HUMAN_ID);
    if (!isHuman) return { outcome: 'SKIP' };
    const occs = getClaimIds(entity, 'P106');
    const birthYears = getClaimYears(entity, 'P569');
    const deathYears = getClaimYears(entity, 'P570');
    const refYear = birthYears[0] ?? deathYears[0] ?? null;

    if (tpl === 'his_domain') {
      if (subKey === 'exploracion') {
        const okOcc = occs.some((o) => EXPLORER_OCCUPATIONS.has(o));
        const okDesc = /(explorad|explorer|navegant|navigator|conquistad|mountaineer|alpinist|astronaut|mariner|sailor|viajer|cartógraf|expedición)/i.test(desc);
        if (!okOcc && !okDesc) return { outcome: 'SKIP' };
        return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Explorador/a verificado en Wikidata' };
      }
      if (subKey === 'ciencia') {
        const okOcc = occs.some((o) => SCIENTIST_OCCUPATIONS.has(o));
        const okDesc = /(científic|scientist|físic|physicist|químic|chemist|biólog|biologist|matemátic|mathematician|astrónom|astronomer|inventor)/i.test(desc);
        if (!okOcc && !okDesc) return { outcome: 'SKIP' };
        return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Científico/a verificado en Wikidata' };
      }
      if (subKey === 'politica') {
        const okOcc = occs.some((o) => POLITICAL_OCCUPATIONS.has(o));
        if (!okOcc) return { outcome: 'SKIP' };
        return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Figura política verificada en Wikidata' };
      }
      if (subKey === 'arte') {
        const okOcc = occs.some((o) => ARTIST_OCCUPATIONS.has(o));
        if (!okOcc) return { outcome: 'SKIP' };
        return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Artista verificado en Wikidata' };
      }
    }

    if (tpl === 'his_era' && refYear !== null) {
      if (subKey === 'antiguedad' && refYear > 500) return { outcome: 'REJECT', reason: `«${label}» nació/vivió alrededor de ${refYear}, después de la Antigüedad.` };
      if (subKey === 'edad-media' && (refYear < 400 || refYear > 1520)) return { outcome: 'REJECT', reason: `«${label}» (${refYear}) no pertenece a la Edad Media.` };
      if (subKey === 'renacimiento' && (refYear < 1350 || refYear > 1720)) return { outcome: 'REJECT', reason: `«${label}» (${refYear}) no pertenece al Renacimiento.` };
      if (subKey === 'contemporanea' && (refYear < 1789 || refYear > 1965)) return { outcome: 'REJECT', reason: `«${label}» (${refYear}) queda fuera del período pedido.` };
      return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: `Personaje histórico verificado (${refYear})` };
    }

    if (tpl === 'his_science_era') {
      if (subKey === 'pre1800_all' && refYear !== null) {
        if (refYear >= 1800) {
          return { outcome: 'REJECT', reason: `${label} nació/vivió alrededor de ${refYear}, después del año 1800. ¡Prueba otra respuesta!` };
        }
        return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: `Personaje histórico anterior a 1800 (${refYear})` };
      }
      if (subKey === 'lit_art_all' && occs.some((o) => ARTIST_OCCUPATIONS.has(o) || WRITER_OCCUPATIONS.has(o))) {
        return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Figura cultural' };
      }
      if (subKey === 'modern_sci' && refYear !== null) {
        if (refYear < 1500) {
          return { outcome: 'REJECT', reason: `${label} (${refYear}) es anterior a la Edad Moderna. ¡Prueba un científico desde el siglo XVII!` };
        }
        if (occs.some((o) => SCIENTIST_OCCUPATIONS.has(o))) {
          return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: `Científico/a (${refYear})` };
        }
      }
      if (subKey === 'ancient_thinkers' && refYear !== null) {
        if (refYear > 500) {
          const deathYr = deathYears[0];
          const range = deathYr ? `${refYear}–${deathYr}` : `${refYear}`;
          return { outcome: 'REJECT', reason: `${label} no pertenece a la Antigüedad (${range}). ¡Prueba otra respuesta!` };
        }
        if (occs.some((o) => SCIENTIST_OCCUPATIONS.has(o) || o === 'Q4964182')) {
          return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: `Pensador/a de la Antigüedad (${refYear})` };
        }
      }
    }

    if (tpl === 'his_letter' && sitelinks >= 8) {
      return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Personaje histórico verificado en Wikidata' };
    }
  }

  if (tpl === 'his_painters') {
    if (!p31.includes(HUMAN_ID)) return { outcome: 'SKIP' };
    const occs = getClaimIds(entity, 'P106');
    const isPainter = occs.some((o) => PAINTER_OCCUPATIONS.has(o)) || /\b(pintor|painter)\b/i.test(desc);
    if (!isPainter) return { outcome: 'SKIP' };
    if (subKey !== 'all' && COUNTRY_CITIZENSHIP_MAP[subKey]) {
      const citizens = getClaimIds(entity, 'P27');
      const allowed = COUNTRY_CITIZENSHIP_MAP[subKey];
      if (citizens.length > 0 && !citizens.some((c) => allowed.has(c))) {
        return { outcome: 'REJECT', reason: `«${label}» no consta con nacionalidad de ${subKey}.` };
      }
    }
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Pintor/a verificado en Wikidata' };
  }

  if (tpl === 'his_battles') {
    if (!isTypeMatch(entity, BATTLE_TYPES) && !/\b(batalla|battle|asedio|siege)\b/i.test(desc)) return { outcome: 'SKIP' };
    const years = [...getClaimYears(entity, 'P585'), ...getClaimYears(entity, 'P580')];
    const yr = years[0] ?? null;
    if (subKey === 'antiguedad' && yr !== null && yr > 500) return { outcome: 'REJECT', reason: `«${label}» tuvo lugar en ${yr}, no en la Antigüedad.` };
    if (subKey === 'contemporanea' && yr !== null && yr < 1800) return { outcome: 'REJECT', reason: `«${label}» tuvo lugar en ${yr}, antes del siglo XIX.` };
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: yr ? `Batalla verificada (${yr})` : 'Batalla verificada en Wikidata' };
  }

  // ---------- ANIMALS & NATURE ----------
  if (tpl.startsWith('ani_')) {
    const isTaxonOrAnimal =
      isTypeMatch(entity, ANIMAL_ENTITY_TYPES) ||
      MAMMAL_KEYWORDS.some((k) => desc.includes(k)) ||
      BIRD_KEYWORDS.some((k) => desc.includes(k)) ||
      REPTILE_KEYWORDS.some((k) => desc.includes(k)) ||
      INVERTEBRATE_KEYWORDS.some((k) => desc.includes(k)) ||
      desc.includes('especie de ') ||
      desc.includes('species of ') ||
      desc.includes('animal');
    if (!isTaxonOrAnimal) return { outcome: 'SKIP' };

    const isMarineMammal = MARINE_MAMMAL_KEYWORDS.some((k) => desc.includes(k) || label.toLowerCase().includes(k));
    const isMammal = isMarineMammal || MAMMAL_KEYWORDS.some((k) => desc.includes(k));
    const isBird = BIRD_KEYWORDS.some((k) => desc.includes(k));
    const isReptile = REPTILE_KEYWORDS.some((k) => desc.includes(k));
    const isInvertebrate = INVERTEBRATE_KEYWORDS.some((k) => desc.includes(k));
    const isAquatic = isMarineMammal || AQUATIC_KEYWORDS.some((k) => desc.includes(k));

    if (tpl === 'ani_trait') {
      if (subKey === 'marine_mammal') {
        if (!isMarineMammal) return { outcome: 'SKIP' };
        return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Mamífero marino verificado en Wikidata' };
      }
      if (subKey === 'aqua_mammal') {
        if (!(isMammal && isAquatic)) return { outcome: 'SKIP' };
        return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Mamífero acuático verificado en Wikidata' };
      }
      if (subKey === 'aquatic') {
        if (!isAquatic) return { outcome: 'SKIP' };
        return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Animal acuático verificado en Wikidata' };
      }
      if (subKey.endsWith('_mammal') && !isMammal) return { outcome: 'SKIP' };
    }

    if (tpl === 'ani_class') {
      if (subKey === 'mamifero' && !isMammal) return { outcome: 'SKIP' };
      if (subKey === 'ave' && !isBird) return { outcome: 'SKIP' };
      if (subKey === 'reptil' && !isReptile) return { outcome: 'SKIP' };
      if (subKey === 'invertebrado' && !isInvertebrate) return { outcome: 'SKIP' };
      return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Animal verificado en Wikidata' };
    }

    if (tpl === 'ani_flightless_birds') {
      if (!isBird || !/(no volador|flightless|non-flying)/i.test(desc)) return { outcome: 'SKIP' };
      return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Ave no voladora verificada en Wikidata' };
    }

    if (tpl === 'ani_letter') {
      return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Animal' };
    }

    if (tpl === 'ani_continent') {
      const habitatTerms: Record<string, RegExp> = {
        africa: /(áfrica|africa|africano|african|sabana|savanna|sáhara|sahara|madagascar|congo|kalahari|serengueti)/i,
        america: /(américa|america|americano|american|neotropical|amazonas|amazon|andes|patagonia|mexico|brasil|brazil|peru|canadá|canada)/i,
        asia: /(asia|asiático|asian|india|china|siberia|himalaya|borneo|sumatra|japón|japan)/i,
        europa: /(europa|europe|europeo|european|ibérico|iberico|alpes|alps|mediterráneo|mediterranean)/i,
        oceania: /(oceanía|oceania|australia|australian|nueva zelanda|new zealand|tasmania|marsupial)/i,
        oceano: /(marino|marine|océano|ocean|cetáceo|cetacean|pinniped|pinnípedo|pelágico|pelagic|sea|whale|dolphin|shark|tiburón|foca|morsa)/i,
      };
      const rx = habitatTerms[subKey];
      if (rx && rx.test(desc)) {
        return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Animal verificado por hábitat' };
      }
      // Do NOT reject animals simply because Wikidata description omits continent!
      return { outcome: 'SKIP' };
    }
  }

  // ---------- GEOGRAPHY (COUNTRIES, CITIES, RIVERS) ----------
  if (tpl === 'geo_rivers') {
    if (!isTypeMatch(entity, RIVER_TYPES) && !/\b(río|river|arroyo)\b/i.test(desc)) return { outcome: 'SKIP' };
    if (subKey === 'espana') {
      const countries = getClaimIds(entity, 'P17');
      if (countries.length > 0 && !countries.includes(COUNTRY_NAME_TO_QID.espana)) {
        return { outcome: 'REJECT', reason: `«${label}» no consta como río de España.` };
      }
    }
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Río verificado en Wikidata' };
  }

  if (
    tpl === 'geo_country_continent' ||
    tpl === 'geo_country_subregion' ||
    tpl === 'geo_country_feature' ||
    tpl === 'geo_country_letter'
  ) {
    if (!isTypeMatch(entity, COUNTRY_TYPES) && !/\b(país|country|estado soberano|sovereign state|nación|nation|república|republic|isla nación|island country)\b/i.test(desc)) {
      return { outcome: 'SKIP' };
    }
    if (tpl === 'geo_country_continent' && CONTINENT_QIDS[subKey]) {
      const conts = getClaimIds(entity, 'P30');
      if (conts.length > 0 && !conts.includes(CONTINENT_QIDS[subKey])) {
        return { outcome: 'REJECT', reason: `«${label}» no está ubicado en ${subKey}.` };
      }
    }
    if (tpl === 'geo_country_subregion' && subKey === 'sudamerica') {
      const conts = getClaimIds(entity, 'P30');
      if (conts.length > 0 && !conts.includes('Q18') && !conts.includes('Q828')) {
        return { outcome: 'REJECT', reason: `«${label}» no pertenece a Sudamérica.` };
      }
    }
    if (tpl === 'geo_country_subregion' && subKey === 'centroamerica-caribe') {
      const conts = getClaimIds(entity, 'P30');
      if (conts.length > 0 && !conts.includes('Q49') && !conts.includes('Q828') && !conts.includes('Q27611') && !conts.includes('Q664609')) {
        return { outcome: 'REJECT', reason: `«${label}» no pertenece a Centroamérica ni al Caribe.` };
      }
    }
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'País verificado' };
  }

  if (tpl === 'geo_capital_continent') {
    if (!isTypeMatch(entity, CITY_TYPES)) return { outcome: 'SKIP' };
    if (subKey.startsWith('cap_') && !p31.includes('Q5119') && !desc.includes('capital')) {
      return { outcome: 'SKIP' };
    }
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Ciudad/capital verificada en Wikidata' };
  }

  // ---------- TECHNOLOGY (PROGRAMMING LANGUAGES) ----------
  if (tpl === 'tec_programming_languages') {
    if (!isTypeMatch(entity, PROGRAMMING_LANG_TYPES) && !desc.includes('lenguaje de programación') && !desc.includes('programming language')) {
      return { outcome: 'SKIP' };
    }
    const years = getClaimYears(entity, 'P571');
    const yr = years[0] ?? null;
    if (subKey === 'pre1990' && yr !== null && yr >= 1990) return { outcome: 'REJECT', reason: `«${label}» nació en ${yr}, no antes de 1990.` };
    if (subKey === '1990s' && yr !== null && (yr < 1990 || yr > 1999)) return { outcome: 'REJECT', reason: `«${label}» nació en ${yr}, no en los años 90.` };
    if (subKey === 'modern' && yr !== null && yr < 2000) return { outcome: 'REJECT', reason: `«${label}» nació en ${yr}, antes del año 2000.` };
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: yr ? `Lenguaje de programación (${yr})` : 'Lenguaje verificado en Wikidata' };
  }

  // ---------- MUSIC / SPORTS / CULTURE / SCIENCE / FOOD ----------
  if (tpl.startsWith('mus_instrument') && (isTypeMatch(entity, INSTRUMENT_TYPES) || desc.includes('instrumento musical') || desc.includes('musical instrument'))) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Instrumento verificado en Wikidata' };
  }
  if (tpl === 'mus_genre_region' && (isTypeMatch(entity, MUSIC_GENRE_TYPES) || desc.includes('género musical') || desc.includes('music genre'))) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Género musical verificado en Wikidata' };
  }
  if (tpl.startsWith('spt_') && (isTypeMatch(entity, SPORT_TYPES) || /\b(deporte|sport)\b/i.test(desc))) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Deporte verificado en Wikidata' };
  }
  if (tpl === 'cul_languages' && (isTypeMatch(entity, LANGUAGE_TYPES) || /\b(idioma|lengua|language)\b/i.test(desc))) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Idioma verificado en Wikidata' };
  }
  if (tpl === 'cul_landmarks' && isTypeMatch(entity, LANDMARK_TYPES)) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Monumento verificado en Wikidata' };
  }
  if (tpl === 'cul_mythology' && (isTypeMatch(entity, MYTH_TYPES) || desc.includes('criatura mitológica') || desc.includes('mythological'))) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Criatura mitológica verificada en Wikidata' };
  }
  if (tpl === 'sci_space' && isTypeMatch(entity, SPACE_TYPES)) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Cuerpo celeste verificado en Wikidata' };
  }
  if (tpl === 'sci_anatomy' && isTypeMatch(entity, ANATOMY_TYPES)) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Estructura anatómica verificada en Wikidata' };
  }
  if (tpl.startsWith('foo_') && isTypeMatch(entity, FOOD_TYPES)) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Alimento/plato' };
  }

  // ---------- RARÍSIMO 4.0 OPEN CATEGORIES ----------
  if (tpl === 'geo_any_country' && isTypeMatch(entity, COUNTRY_TYPES)) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'País' };
  }
  if (tpl === 'ani_any' && (isTypeMatch(entity, ANIMAL_ENTITY_TYPES) || /\b(animal|especie|species|mamífero|mammal|ave|bird|pez|fish|reptil|insecto)\b/i.test(desc))) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Animal' };
  }
  if (tpl === 'geo_landforms' && (isTypeMatch(entity, LANDFORM_TYPES) || /\b(montaña|mountain|volcán|volcano|cordillera|mountain range|pico|peak)\b/i.test(desc))) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Relieve' };
  }
  if (tpl === 'geo_water_bodies' && (isTypeMatch(entity, WATER_BODY_TYPES) || /\b(mar|sea|océano|ocean)\b/i.test(desc))) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Mar u océano' };
  }
  if (tpl === 'geo_islands' && (isTypeMatch(entity, ISLAND_TYPES) || /\b(isla|island|archipiélago|archipelago)\b/i.test(desc))) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Isla' };
  }
  if (tpl === 'nat_plants_trees' && (isTypeMatch(entity, PLANT_TYPES) || /\b(árbol|tree|flor|flower|planta|plant|especie de planta)\b/i.test(desc))) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Planta o árbol' };
  }
  if (tpl === 'lit_works' && (isTypeMatch(entity, BOOK_TYPES) || /\b(novela|novel|libro|book|obra literaria|literary work|poema épico)\b/i.test(desc))) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Obra literaria' };
  }
  if (tpl === 'lit_authors' && (isOccupationMatch(entity, WRITER_OCCUPATIONS) || /\b(escritor|escritora|writer|author|novelist|poet|poeta)\b/i.test(desc))) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Autor/a' };
  }
  if (tpl === 'art_works' && (isTypeMatch(entity, ARTWORK_TYPES) || /\b(pintura|painting|cuadro|escultura|sculpture|obra de arte|artwork)\b/i.test(desc))) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Obra de arte' };
  }
  if (tpl === 'art_painters_era' && (isOccupationMatch(entity, PAINTER_OCCUPATIONS) || /\b(pintor|pintora|painter)\b/i.test(desc))) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Pintor/a' };
  }
  if (tpl === 'myt_deities' && (isTypeMatch(entity, DEITY_TYPES) || /\b(dios|diosa|deidad|deity|god|goddess|mitología|mythology)\b/i.test(desc))) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Deidad mitológica' };
  }
  if (tpl === 'myt_creatures' && (isTypeMatch(entity, MYTH_TYPES) || /\b(criatura mitológica|mythological|ser mitológico)\b/i.test(desc))) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Criatura mitológica' };
  }

  // ---------- EVERYDAY & KITCHEN OBJECTS (Previously completely missing!) ----------
  if (tpl === 'gen_object_property' || tpl === 'gen_object_letter') {
    const isObjectType =
      /\b(electrodoméstico|appliance|utensilio|utensil|herramienta|tool|recipiente|container|cookware|kitchenware|menaje|cuchillo|knife|olla|pot|sartén|pan|freidora|fryer|batidora|blender|mixer|horno|oven|tostadora|toaster|cafetera|coffee maker|nevera|refrigerator|tableware|vajilla|cubertería|cutlery|dispositivo|device|instrumento de|furniture|mueble|objeto|object|stationery|papelería)\b/i.test(
        desc,
      );
    if (!isObjectType) return { outcome: 'SKIP' };

    if (tpl === 'gen_object_property' && subKey === 'cocina') {
      const isKitchenSpecific =
        /\b(cocina|kitchen|cook|cooking|culinar|hornear|baking|freír|fry|fryer|freidora|alimento|food|café|coffee|té|tea|mesa|tableware|cutlery|cubertería|vajilla|electrodoméstico|appliance|utensilio)\b/i.test(
          desc,
        );
      if (isKitchenSpecific) {
        return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Objeto o electrodoméstico de cocina' };
      }
      return { outcome: 'SKIP' };
    }
    if (tpl === 'gen_object_property' && subKey === 'oficina') {
      const isOffice = /\b(oficina|office|escritorio|desk|papelería|stationery|escribir|writing|papel|paper|ordenador|computer)\b/i.test(desc);
      if (isOffice) return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Objeto de oficina' };
      return { outcome: 'SKIP' };
    }
    if (tpl === 'gen_object_letter') {
      return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Objeto cotidiano' };
    }
    return { outcome: 'SKIP' };
  }

  // ---------- OPEN TECHNOLOGY & LETTER TEMPLATES ----------
  if ((tpl === 'tec_kind' || tpl === 'tec_letter') && /\b(software|hardware|dispositivo|device|protocolo|protocol|computadora|computer|red|network|sistema operativo|operating system|tecnología|technology|app|aplicación|navegador|browser)\b/i.test(desc)) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Tecnología' };
  }
  if (tpl === 'mus_instrument_letter' && (isTypeMatch(entity, INSTRUMENT_TYPES) || desc.includes('instrumento musical') || desc.includes('musical instrument'))) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Instrumento musical' };
  }
  if (tpl === 'sci_element_letter' && /\b(elemento químico|chemical element)\b/i.test(desc)) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Elemento químico' };
  }

  // ---------- RARÍSIMO 6.0 & 7.0 EXPANDED FAMILIES ----------
  if (tpl.startsWith('desserts_')) {
    if (
      isTypeMatch(entity, DESSERT_TYPES) ||
      /\b(postre|dessert|dulce|sweet|pastel|cake|tarta|pie|pastry|repostería|confection|caramelo|candy|helado|ice cream|galleta|cookie|chocolate|flan|pudín|pudding|mousse|merengue|crema|crepe|bizcocho|dulce de leche|manjar|arequipe|cajeta|bombón|turrón|mazapán|buñuelo|tart)\b/i.test(desc)
    ) {
      return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Postre o dulce tradicional' };
    }
    return { outcome: 'SKIP' };
  }
  if (tpl.startsWith('prof_') && (isTypeMatch(entity, OCCUPATION_TYPES) || /\b(profesión|profession|oficio|occupation|trabajo|job|especialista|specialist|persona que|técnico|ingeniero|médico)\b/i.test(desc))) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Profesión u oficio' };
  }
  if (tpl.startsWith('veh_') && (isTypeMatch(entity, VEHICLE_TYPES) || /\b(vehículo|vehicle|transporte|transport|embarcación|boat|ship|aeronave|aircraft|avión|airplane|coche|car|tren|train|nave|spacecraft)\b/i.test(desc))) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Vehículo o medio de transporte' };
  }
  if (tpl.startsWith('tools_') && (isTypeMatch(entity, TOOL_TYPES) || /\b(herramienta|tool|instrumento|utensilio|carpintería|mecánica|bricolaje)\b/i.test(desc))) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Herramienta real' };
  }
  if (tpl.startsWith('insects_') && (isTypeMatch(entity, ANIMAL_ENTITY_TYPES) || /\b(insecto|insect|artrópodo|arthropod|escarabajo|beetle|mariposa|butterfly|hormiga|ant|abeja|bee|mosca|fly|araña|spider|avispa|wasp|libélula|grillo|polilla|moth)\b/i.test(desc))) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Insecto o artrópodo' };
  }
  if (tpl.startsWith('constellations_') && (isTypeMatch(entity, CONSTELLATION_TYPES) || /\b(constelación|constellation)\b/i.test(desc))) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Constelación astronómica' };
  }
  if (tpl.startsWith('dinosaurs_') && (/\b(dinosaurio|dinosaur|género extinto|extinct genus|theropod|sauropod|ornithischian)\b/i.test(desc))) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Dinosaurio reconocido' };
  }
  if (tpl.startsWith('clothing_') && (isTypeMatch(entity, CLOTHING_TYPES) || /\b(prenda|garment|ropa|clothing|vestimenta|calzado|footwear|sombrero|hat|abrigo|coat|camisa|shirt|falda|skirt|vestido|dress|pantalón|trousers|accesorio de vestir)\b/i.test(desc))) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Prenda o accesorio' };
  }
  if (tpl.startsWith('board_games_') && (isTypeMatch(entity, BOARD_GAME_TYPES) || /\b(juego de mesa|board game|juego de cartas|card game|juego de tablero|tabletop game|juego abstracto)\b/i.test(desc))) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Juego de mesa' };
  }
  if (tpl.startsWith('spices_') && (isTypeMatch(entity, SPICE_TYPES) || /\b(especia|spice|condimento|condiment|hierba aromática|culinary herb|seasoning|sazonador)\b/i.test(desc))) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Especia o hierba aromática' };
  }
  if (tpl.startsWith('weather_') && (isTypeMatch(entity, WEATHER_TYPES) || /\b(fenómeno meteorológico|weather phenomenon|meteorológic|meteorological|tormenta|storm|viento|wind|lluvia|rain|nieve|snow|ciclón|cyclone|nube|cloud|atmosféric|atmospheric)\b/i.test(desc))) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Fenómeno meteorológico' };
  }
  if (tpl.startsWith('drinks_') && (isTypeMatch(entity, DRINK_TYPES) || /\b(bebida|beverage|drink|infusión|infusion|cóctel|cocktail|zumo|juice|refresco|soda|café|coffee|té|tea|vino|wine|cerveza|beer|licor|liqueur)\b/i.test(desc))) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Bebida real' };
  }
  if (tpl.startsWith('cheeses_') && (isTypeMatch(entity, CHEESE_TYPES) || /\b(queso|cheese)\b/i.test(desc))) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Queso real' };
  }
  if (tpl.startsWith('breads_') && (isTypeMatch(entity, BREAD_TYPES) || /\b(pan|bread|panecillo|hogaza|bollería|flatbread|masa)\b/i.test(desc))) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Pan o masa tradicional' };
  }
  if (tpl.startsWith('gems_') && (isTypeMatch(entity, GEM_TYPES) || /\b(mineral|gema|gemstone|piedra preciosa|gem|cristal|crystal|cuarzo|quartz)\b/i.test(desc))) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Mineral o gema' };
  }
  if (tpl.startsWith('dances_') && (isTypeMatch(entity, DANCE_TYPES) || /\b(danza|dance|baile|bailes)\b/i.test(desc))) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Baile o danza' };
  }
  if (tpl.startsWith('dogs_') && (isTypeMatch(entity, DOG_BREED_TYPES) || /\b(raza de perro|dog breed)\b/i.test(desc))) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Raza canina' };
  }
  if (tpl.startsWith('cats_') && (isTypeMatch(entity, CAT_BREED_TYPES) || /\b(raza de gato|cat breed)\b/i.test(desc))) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Raza felina' };
  }
  if (tpl.startsWith('inventions_') && (isTypeMatch(entity, INVENTION_TYPES) || /\b(invento|invention|dispositivo|device|máquina|machine|aparato|apparatus|tecnología|technology)\b/i.test(desc))) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Invento histórico' };
  }
  if (tpl.startsWith('flowers_') || tpl.startsWith('trees_')) {
    if (isTypeMatch(entity, PLANT_TYPES) || /\b(flor|flower|árbol|tree|planta|plant|especie de planta|arbusto|shrub)\b/i.test(desc)) {
      return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Planta, flor o árbol' };
    }
    return { outcome: 'SKIP' };
  }
  if (tpl.startsWith('arch_')) {
    if (isTypeMatch(entity, LANDMARK_TYPES) || /\b(edificio|building|estilo arquitectónico|architectural|estructura|structure|puente|bridge|torre|tower|catedral|cathedral|templo|temple|palacio|palace)\b/i.test(desc)) {
      return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Arquitectura o estructura' };
    }
    return { outcome: 'SKIP' };
  }
  if (tpl.startsWith('space_missions_')) {
    if (/\b(misión espacial|space mission|sonda espacial|spacecraft|programa espacial|spaceflight|vuelo espacial|rover|telescopio espacial)\b/i.test(desc)) {
      return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Misión o nave espacial' };
    }
    return { outcome: 'SKIP' };
  }

  // ---------- RARÍSIMO 8.0 EXPANDED SEMANTIC FAMILIES ----------
  if (tpl === 'his_famous_explorers') {
    if (!p31.includes(HUMAN_ID)) return { outcome: 'SKIP' };
    const occs = getClaimIds(entity, 'P106');
    const okOcc = occs.some((o) => EXPLORER_OCCUPATIONS.has(o));
    const okDesc = /(explorad|explorer|navegant|navigator|conquistad|mountaineer|alpinist|astronaut|mariner|sailor|viajer|traveler|cartógraf|expedición)/i.test(desc);
    if (okOcc || okDesc) {
      return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Explorador/a o navegante histórico' };
    }
    return { outcome: 'SKIP' };
  }
  if (tpl === 'his_women_in_science') {
    if (!p31.includes(HUMAN_ID)) return { outcome: 'SKIP' };
    const occs = getClaimIds(entity, 'P106');
    if (occs.some((o) => SCIENTIST_OCCUPATIONS.has(o)) || /(científic|scientist|físic|physicist|químic|chemist|biólog|biologist|matemátic|mathematician|astrónom|astronomer|inventor)/i.test(desc)) {
      return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Científica o inventora' };
    }
    return { outcome: 'SKIP' };
  }
  if (tpl === 'his_ancient_civilizations' && (isTypeMatch(entity, ANCIENT_CIV_TYPES) || /\b(civilización|civilization|imperio|empire|cultura antigua|ancient)\b/i.test(desc))) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Civilización antigua' };
  }
  if (tpl === 'his_castles_palaces' && (isTypeMatch(entity, CASTLE_PALACE_TYPES) || /\b(castillo|castle|palacio|palace|fortaleza|fortress|alcázar|citadel)\b/i.test(desc))) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Castillo, palacio o fortaleza' };
  }
  if (tpl === 'his_space_race' && /\b(misión espacial|space mission|sonda espacial|spacecraft|programa espacial|spaceflight|estación espacial|space station|telescopio espacial|rover)\b/i.test(desc)) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Hito de la exploración espacial' };
  }
  if (tpl === 'his_medieval_world' && sitelinks >= 5 && /\b(medieval|edad media|middle ages|castillo|castle|feudal|catedral|cathedral|monasterio|monastery|gremio|guild|oficio)\b/i.test(desc)) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Elemento medieval' };
  }

  if (tpl.startsWith('cine_') || tpl === 'series_classic_sitcom') {
    if (tpl === 'cine_tv_drama_shows' || tpl === 'series_classic_sitcom') {
      if (isTypeMatch(entity, SERIES_TYPES) || /\b(serie de televisión|television series|sitcom|tv series)\b/i.test(desc)) {
        return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Serie de televisión' };
      }
      return { outcome: 'SKIP' };
    }
    if (tpl === 'cine_famous_directors') {
      if (p31.includes(HUMAN_ID) && (isOccupationMatch(entity, DIRECTOR_OCCUPATIONS) || /\b(director de cine|film director|cineasta|filmmaker)\b/i.test(desc))) {
        return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Director/a de cine' };
      }
      return { outcome: 'SKIP' };
    }
    if (tpl === 'cine_film_genres') {
      if (p31.includes('Q201658') || /\b(género cinematográfico|film genre)\b/i.test(desc)) {
        return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Género cinematográfico' };
      }
      return { outcome: 'SKIP' };
    }
    if (tpl === 'cine_awards_festivals' && /\b(premio de cine|film award|festival de cine|film festival|galardón)\b/i.test(desc)) {
      return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Premio o festival de cine' };
    }
    if (tpl === 'cine_animation_franchises' && /\b(estudio de animación|animation studio|productora cinematográfica|film studio|production company)\b/i.test(desc)) {
      return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Estudio de cine o animación' };
    }
    if (tpl === 'cine_classic_monsters' && (isTypeMatch(entity, FICTIONAL_CHAR_TYPES) || /\b(personaje ficticio|fictional character|monstruo|monster|vampiro|vampire)\b/i.test(desc))) {
      return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Icono del terror' };
    }
    if (isTypeMatch(entity, FILM_TYPES) || /\b(película|film|movie|largometraje|animated film)\b/i.test(desc)) {
      return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Película' };
    }
    return { outcome: 'SKIP' };
  }

  if (tpl.startsWith('fic_') && (isTypeMatch(entity, FICTIONAL_CHAR_TYPES) || /\b(personaje ficticio|fictional character|superhéroe|superhero|villano|villain|robot)\b/i.test(desc))) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Personaje de ficción' };
  }

  if (tpl === 'mus_classical_composers' && p31.includes(HUMAN_ID) && (isOccupationMatch(entity, COMPOSER_OCCUPATIONS) || /\b(compositor|composer)\b/i.test(desc))) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Compositor/a de música clásica' };
  }
  if (tpl === 'mus_solo_artists' && p31.includes(HUMAN_ID) && /\b(cantante|singer|músico|musician|cantautor|songwriter)\b/i.test(desc)) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Cantante solista' };
  }
  if (tpl === 'mus_latin_genres' && (isTypeMatch(entity, MUSIC_GENRE_TYPES) || /\b(género musical|music genre|ritmo|baile|estilo musical)\b/i.test(desc))) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Género musical' };
  }
  if (tpl === 'mus_theory_terms' && sitelinks >= 5 && /\b(música|music|musical|canción|song|notación|notation|teoría musical)\b/i.test(desc)) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Concepto musical' };
  }
  if (tpl.startsWith('mus_') && (isTypeMatch(entity, INSTRUMENT_TYPES) || /\b(instrumento musical|musical instrument)\b/i.test(desc))) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Instrumento musical' };
  }

  if (tpl === 'spo_major_events' && /\b(competición deportiva|torneo|tournament|championship|juegos olímpicos|olympic|campeonato|liga|league|copa)\b/i.test(desc)) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Competición deportiva' };
  }
  if (tpl === 'spo_sports_gear' && /\b(balón|ball|raqueta|racket|casco|helmet|guante|glove|deporte|sport|equipamiento)\b/i.test(desc)) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Equipamiento deportivo' };
  }
  if (tpl === 'spo_playground_games' && /\b(juego tradicional|juego infantil|children's game|playground game|juego|game)\b/i.test(desc)) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Juego tradicional' };
  }
  if ((tpl.startsWith('spo_') || tpl.startsWith('sport_')) && (isTypeMatch(entity, SPORT_TYPES) || /\b(deporte|sport|arte marcial|martial art|disciplina|prueba olímpica|athletics|atletismo)\b/i.test(desc))) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Deporte o disciplina deportiva' };
  }

  if (tpl === 'geo_famous_bridges' && (isTypeMatch(entity, BRIDGE_TYPES) || /\b(puente|bridge|viaducto|viaduct)\b/i.test(desc))) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Puente o viaducto' };
  }
  if (tpl === 'geo_world_lakes' && (isTypeMatch(entity, LAKE_TYPES) || /\b(lago|lake|laguna|reservoir)\b/i.test(desc))) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Lago' };
  }
  if (tpl === 'geo_famous_european_rivers' && (isTypeMatch(entity, RIVER_TYPES) || /\b(río|river)\b/i.test(desc))) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Río europeo' };
  }
  if (tpl === 'geo_famous_volcanoes' && (p31.includes('Q8072') || /\b(volcán|volcano|stratovolcano|estratovolcán)\b/i.test(desc))) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Volcán' };
  }
  if (tpl === 'geo_mountain_ranges' && (p31.includes('Q46831') || /\b(cordillera|mountain range|sistema montañoso|sierra)\b/i.test(desc))) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Cordillera' };
  }
  if (tpl === 'geo_world_deserts' && (p31.includes('Q8514') || /\b(desierto|desert)\b/i.test(desc))) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Desierto' };
  }
  if (tpl === 'geo_famous_waterfalls' && (p31.includes('Q34038') || /\b(cascada|catarata|waterfall)\b/i.test(desc))) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Cascada o catarata' };
  }
  if (tpl === 'geo_famous_parks' && (p31.includes('Q46169') || /\b(parque nacional|national park|reserva natural)\b/i.test(desc))) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Parque nacional' };
  }
  if (tpl === 'geo_famous_archipelagos' && (isTypeMatch(entity, ISLAND_TYPES) || /\b(archipiélago|archipelago|islas|islands)\b/i.test(desc))) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Archipiélago' };
  }
  if (tpl === 'geo_famous_straits_canals' && /\b(estrecho|strait|canal|channel)\b/i.test(desc)) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Estrecho o canal' };
  }
  if (tpl === 'geo_world_wonders' && (isTypeMatch(entity, LANDMARK_TYPES) || /\b(monumento|monument|maravilla|wonder|patrimonio|site)\b/i.test(desc))) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Maravilla o monumento mundial' };
  }
  if (tpl.startsWith('geo_neighbors_') || tpl === 'geo_country_not_spanish') {
    if (isTypeMatch(entity, COUNTRY_TYPES) || /\b(país|country|estado soberano|sovereign state)\b/i.test(desc)) {
      return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'País' };
    }
    return { outcome: 'SKIP' };
  }
  if (
    tpl === 'geo_asian_capitals' ||
    tpl === 'geo_two_word_capitals' ||
    tpl === 'geo_cities_canals' ||
    tpl === 'geo_cities_metro' ||
    tpl === 'geo_spain_coasts_cities'
  ) {
    if (isTypeMatch(entity, CITY_TYPES) || /\b(ciudad|city|capital|municipio|municipality)\b/i.test(desc)) {
      return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Ciudad o capital' };
    }
    return { outcome: 'SKIP' };
  }

  if (tpl === 'art_world_museums' && (isTypeMatch(entity, MUSEUM_TYPES) || /\b(museo|museum|galería de arte|art gallery)\b/i.test(desc))) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Museo' };
  }
  if (tpl === 'art_movements' && /\b(movimiento artístico|art movement|corriente artística|estilo artístico|vanguardia)\b/i.test(desc)) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Movimiento artístico' };
  }
  if (tpl === 'art_painting_supplies' && /\b(técnica|technique|pintura|painting|herramienta|tool|material|pigmento|dibujo|drawing)\b/i.test(desc)) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Técnica o material artístico' };
  }

  if (tpl === 'lit_hispanic_authors' && p31.includes(HUMAN_ID) && (isOccupationMatch(entity, WRITER_OCCUPATIONS) || /\b(escritor|escritora|writer|author|poeta|poet|novelista|novelist)\b/i.test(desc))) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Autor/a en lengua española' };
  }
  if (tpl === 'lit_literary_genres' && /\b(género literario|literary genre|subgénero|literary form|forma literaria)\b/i.test(desc)) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Género literario' };
  }
  if (tpl === 'lit_mystery_detectives' && (isTypeMatch(entity, FICTIONAL_CHAR_TYPES) || /\b(detective|investigador|personaje ficticio|fictional character)\b/i.test(desc))) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Detective de ficción' };
  }
  if (tpl === 'lit_parts_of_book' && /\b(libro|book|encuadernación|publicación|edición|texto)\b/i.test(desc)) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Parte de un libro' };
  }

  if (tpl.startsWith('myt_') || tpl === 'cul_roman_gods' || tpl === 'cul_norse_myth') {
    if (isTypeMatch(entity, DEITY_TYPES) || isTypeMatch(entity, MYTH_TYPES) || /\b(mitología|mythology|dios|diosa|god|goddess|héroe|hero|leyenda|legend|arma mitológica|espada|sword)\b/i.test(desc)) {
      return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Mitología o leyenda' };
    }
    return { outcome: 'SKIP' };
  }

  if (tpl === 'cul_famous_bands' && (isTypeMatch(entity, MUSICAL_GROUP_TYPES) || /\b(banda|grupo musical|rock band|pop group|musical group)\b/i.test(desc))) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Banda musical' };
  }
  if (tpl === 'cul_currencies' && (isTypeMatch(entity, CURRENCY_TYPES) || /\b(moneda|currency|divisa)\b/i.test(desc))) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Moneda oficial o histórica' };
  }
  if (tpl === 'cul_card_games' && /\b(juego de cartas|card game|baraja|naipes)\b/i.test(desc)) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Juego de cartas' };
  }
  if (tpl === 'cul_world_dances' && (isTypeMatch(entity, DANCE_TYPES) || /\b(danza|dance|baile)\b/i.test(desc))) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Baile o danza' };
  }
  if (tpl === 'cul_world_festivals' && /\b(festival|celebración|festividad|fiesta|holiday|carnaval|carnival)\b/i.test(desc)) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Festival o celebración' };
  }
  if (tpl === 'cul_languages_global' && (isTypeMatch(entity, LANGUAGE_TYPES) || /\b(idioma|lengua|language)\b/i.test(desc))) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Idioma' };
  }
  if (tpl === 'cul_alphabets' && /\b(alfabeto|alphabet|sistema de escritura|writing system|silabario|syllabary|escritura|script)\b/i.test(desc)) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Sistema de escritura' };
  }
  if (tpl === 'cul_fairy_tales' && /\b(cuento de hadas|fairy tale|cuento|fábula|story|folktale)\b/i.test(desc)) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Cuento clásico' };
  }
  if (tpl === 'cul_zodiac_constellations' && /\b(signo zodiacal|zodiac|constelación|constellation|astrolog)\b/i.test(desc)) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Signo zodiacal' };
  }
  if (tpl === 'cul_punctuation_marks' && /\b(signo de puntuación|punctuation mark|símbolo ortográfico|diacrítico|diacritic)\b/i.test(desc)) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Signo ortográfico' };
  }
  if (tpl === 'cul_creative_professions' && (isTypeMatch(entity, OCCUPATION_TYPES) || /\b(profesión|profession|oficio|occupation|artista|diseñador|fotógrafo|arquitecto|periodista|escritor)\b/i.test(desc))) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Profesión creativa' };
  }
  if (tpl === 'cul_transport_modes' && (isTypeMatch(entity, VEHICLE_TYPES) || /\b(transporte|transport|autobús|bus|metro|tranvía|tram|tren|train|ferry|teleférico|funicular)\b/i.test(desc))) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Transporte público' };
  }

  if (tpl === 'bg_strategy_classics' && (isTypeMatch(entity, BOARD_GAME_TYPES) || /\b(juego de mesa|board game|juego de estrategia|strategy game)\b/i.test(desc))) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Juego de mesa' };
  }

  if (tpl.startsWith('sci_')) {
    if (tpl === 'sci_body_systems' || tpl === 'sci_internal_organs' || tpl === 'sci_human_bones') {
      if (isTypeMatch(entity, ANATOMY_TYPES) || /\b(órgano|organ|hueso|bone|sistema|system|aparato|anatomía|anatomy)\b/i.test(desc)) {
        return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Anatomía humana' };
      }
      return { outcome: 'SKIP' };
    }
    if (tpl === 'sci_physics_units' && /\b(unidad|unit of|sistema internacional|si unit)\b/i.test(desc)) {
      return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Unidad de medida' };
    }
    if ((tpl === 'sci_cloud_and_sky' || tpl === 'sci_sky_phenomena') && /\b(nube|cloud|fenómeno|phenomenon|meteorológic|meteorological|atmosféric|atmospheric|astronómic|astronomical|aurora|arcoíris|rainbow|eclipse)\b/i.test(desc)) {
      return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Fenómeno del cielo o atmósfera' };
    }
    if (tpl === 'sci_materials_common' && /\b(metal|aleación|alloy|elemento químico|chemical element|material)\b/i.test(desc)) {
      return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Metal o material' };
    }
    if (sitelinks >= 5 && /\b(ciencia|science|científico|invento|invention|dispositivo|device|instrumento|instrument|energía|energy|laboratorio|laboratory|teoría|theory|descubrimiento)\b/i.test(desc)) {
      return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Concepto o invento científico' };
    }
    return { outcome: 'SKIP' };
  }

  if (tpl.startsWith('tec_') && /\b(software|hardware|dispositivo|device|formato de archivo|file format|navegador|browser|sistema operativo|operating system|aplicación|app|red social|social networking|componente|ordenador|computer|plataforma)\b/i.test(desc)) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Tecnología' };
  }

  if (tpl.startsWith('food_') && (isTypeMatch(entity, FOOD_TYPES) || isTypeMatch(entity, DESSERT_TYPES) || isTypeMatch(entity, DRINK_TYPES) || /\b(comida|food|plato|dish|fruta|fruit|verdura|vegetable|hortaliza|postre|dessert|helado|ice cream|bebida|drink|infusión|tea|queso|cheese|pan|bread|salsa|sauce|sopa|soup|pasta|ingrediente|ingredient|especia|spice|tubérculo|tuber|raíz|root|aperitivo|snack|pastel|pastry|bollería)\b/i.test(desc))) {
    return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Alimento o bebida' };
  }

  if ((tpl.startsWith('place_') || tpl.startsWith('prop_') || tpl.startsWith('gen_')) && sitelinks >= 5) {
    if (isTypeMatch(entity, TOOL_TYPES) || isTypeMatch(entity, VEHICLE_TYPES) || isTypeMatch(entity, CLOTHING_TYPES) || /\b(objeto|object|herramienta|tool|utensilio|utensil|dispositivo|device|electrodoméstico|appliance|mueble|furniture|prenda|garment|accesorio|accessory|equipo|equipment|instrumento|instrument|material|asignatura|academic discipline)\b/i.test(desc)) {
      return { outcome: 'MATCH', canonicalLabel: label, entityId: entity.id, sitelinks, note: 'Elemento cotidiano' };
    }
  }

  return { outcome: 'SKIP' };
}

/**
 * Open factual validation fallback against Wikidata for answers missing from local curated datasets.
 * Safe for complete universes (never overrides authoritative 50 Spanish provinces / 118 IUPAC elements).
 */
export async function validateOpenAnswerWithWikidata(
  question: RarisimoQuestionRecord,
  rawInput: string,
): Promise<RarisimoMatchResult> {
  const trimmed = rawInput.trim();
  const norm = normalizeRarisimoText(trimmed);

  // Never query external sources for empty/tiny strings or authoritative complete universes
  if (!norm || norm.length < 2 || question.isCompleteUniverse) {
    return {
      status: question.isCompleteUniverse ? 'INVALID' : 'UNVERIFIED',
      autoCorrected: false,
      reason: question.isCompleteUniverse
        ? `«${trimmed}» no forma parte del conjunto completo válido para esta pregunta.`
        : `No se pudo verificar «${trimmed}».`,
    };
  }

  const cacheKey = `${question.configKey}::${norm}`;
  const cached = getCache(cacheKey);
  if (cached) return cached;

  const existingInflight = inflightValidations.get(cacheKey);
  if (existingInflight) return existingInflight;

  const task = (async (): Promise<RarisimoMatchResult> => {
  try {
    // Search Spanish first, then English (so "Sea lion", "The Crew Motorfest", etc. resolve effortlessly)
    let ids = await searchWikidataEntities(trimmed, 'es');
    if (ids.length === 0) {
      ids = await searchWikidataEntities(trimmed, 'en');
    } else {
      const enIds = await searchWikidataEntities(trimmed, 'en');
      for (const id of enIds) {
        if (!ids.includes(id)) ids.push(id);
      }
    }

    // Fallback to Wikipedia search -> Wikidata Q-ID for typos/multiword/lowercase queries
    if (ids.length === 0) {
      const [wikiEn, wikiEs] = await Promise.all([
        searchWikipediaQids(trimmed, 'en'),
        searchWikipediaQids(trimmed, 'es'),
      ]);
      for (const qid of [...wikiEn, ...wikiEs]) {
        if (!ids.includes(qid)) ids.push(qid);
      }
    }

    if (ids.length === 0) {
      const res: RarisimoMatchResult = {
        status: 'UNVERIFIED',
        autoCorrected: false,
        reason: 'Estamos comprobando tu respuesta.',
        provisionalAllowed: true,
        scoringVersion: RARISIMO_SCORING_VERSION,
      };
      setCache(cacheKey, res);
      return res;
    }

    const entities = await fetchWikidataEntities(ids);
    const normInput = stripLeadingArticle(normalizeRarisimoText(trimmed));

    // Rank canonical primary entities first (exact normalized label + highest sitelinks)
    // so e.g. original 1998 "Ocarina of Time" beats minor ports/remakes sharing the title.
    entities.sort((a, b) => {
      const la = stripLeadingArticle(normalizeRarisimoText(getPreferredLabel(a, '')));
      const lb = stripLeadingArticle(normalizeRarisimoText(getPreferredLabel(b, '')));
      const exactA = la === normInput ? 1 : 0;
      const exactB = lb === normInput ? 1 : 0;
      if (exactB !== exactA) return exactB - exactA;
      return getSitelinksCount(b) - getSitelinksCount(a);
    });

    let firstRejectReason: string | null = null;
    let firstRejectSitelinks = -1;

    for (const entity of entities) {
      const verdict = await verifyEntityAgainstQuestion(entity, question, trimmed);
      const sl = getSitelinksCount(entity);
      if (verdict.outcome === 'MATCH') {
        // Do not let a minor remake/re-release override a much more famous exact-title REJECT
        if (firstRejectReason && firstRejectSitelinks >= Math.max(40, sl * 2)) {
          break;
        }
        const tier = calibrateTierFromSitelinks(verdict.sitelinks);
        const points = RARISIMO_TIERS[tier].points;
        const dynamicOption: RarisimoAnswerOption = {
          id: `wd_${verdict.entityId}`,
          label: verdict.canonicalLabel,
          aliases: [trimmed],
          tier,
          points,
          note: verdict.note,
        };
        const rawLower = stripLeadingArticle(trimmed.toLowerCase().replace(/\s+/g, ' '));
        const canonLower = stripLeadingArticle(verdict.canonicalLabel.toLowerCase().replace(/\s+/g, ' '));
        const autoCorrected = rawLower !== canonLower;

        const res: RarisimoMatchResult = {
          status: 'VALID',
          answer: dynamicOption,
          autoCorrected,
          correctedFrom: autoCorrected ? trimmed : undefined,
          validationSource: 'WIKIDATA',
          sitelinksCount: verdict.sitelinks,
          canonicalId: verdict.entityId,
        };
        setCache(cacheKey, res);
        return res;
      }
      if (verdict.outcome === 'REJECT' && !firstRejectReason) {
        firstRejectReason = verdict.reason;
        firstRejectSitelinks = sl;
      }
    }

    if (firstRejectReason) {
      const res: RarisimoMatchResult = {
        status: 'INVALID',
        autoCorrected: false,
        reason: firstRejectReason,
        validationSource: 'WIKIDATA',
      };
      setCache(cacheKey, res);
      return res;
    }

    const res: RarisimoMatchResult = {
      status: 'UNVERIFIED',
      autoCorrected: false,
      reason: 'Estamos comprobando tu respuesta.',
      provisionalAllowed: true,
      scoringVersion: RARISIMO_SCORING_VERSION,
    };
    setCache(cacheKey, res);
    return res;
  } catch {
    return {
      status: 'UNVERIFIED',
      autoCorrected: false,
      reason: 'Estamos comprobando tu respuesta.',
      provisionalAllowed: true,
      scoringVersion: RARISIMO_SCORING_VERSION,
    };
  }
  })();

  inflightValidations.set(cacheKey, task);
  try {
    return await task;
  } finally {
    inflightValidations.delete(cacheKey);
  }
}

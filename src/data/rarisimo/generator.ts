import {
  RARISIMO_CATEGORIES,
  RARISIMO_TIERS,
  RARISIMO_TIER_ORDER,
  type RarisimoAnswerOption,
  type RarisimoCatalogStats,
  type RarisimoCategoryId,
  type RarisimoPublicQuestion,
  type RarisimoQuestionRecord,
  type RarisimoTierId,
} from '../../types/rarisimo';
import {
  ANIMALS,
  BODY_PARTS,
  GEO_CITIES,
  GEO_COUNTRIES,
  SCIENCE_ELEMENTS,
  SPACE_OBJECTS,
  type BaseFamiliarity,
} from './datasetsGeoBio';
import {
  CINEMA_TV,
  CULTURE_LANGUAGES,
  EVERYDAY_OBJECTS,
  FOODS,
  HISTORY_FIGURES,
  LANDMARKS,
  MUSIC_GENRES,
  MUSIC_INSTRUMENTS,
  MYTH_CREATURES,
  SPORTS,
  TECH_ITEMS,
  VIDEOGAMES,
} from './datasetsCultureTech';
import {
  EXTRA_CHEMICAL_ELEMENTS,
  FLIGHTLESS_BIRDS,
  HISTORICAL_BATTLES,
  PAINTERS,
  PROGRAMMING_LANGUAGES,
  SPAIN_PROVINCES,
  WORLD_RIVERS,
} from './datasetsExpanded';
import {
  ART_WORKS,
  GEO_ISLANDS,
  GEO_LANDFORMS,
  GEO_WATER_BODIES,
  LITERATURE_AUTHORS,
  LITERATURE_WORKS,
  MYTH_DEITIES,
  PLANTS_AND_TREES,
} from './datasetsRarisimo4';
import {
  BOARD_GAMES,
  CLOTHING_ITEMS,
  CONSTELLATIONS,
  DESSERTS_AND_SWEETS,
  DINOSAURS,
  INSECTS,
  PROFESSIONS,
  RARISIMO_EXPANSION_STATS,
  SPICES_AND_HERBS,
  TOOLS,
  VEHICLES,
  WEATHER_PHENOMENA,
} from './datasetsExpansion6';
import {
  ARCHITECTURE_STYLES,
  BREADS,
  CAT_BREEDS,
  CHEESES,
  DANCES,
  DOG_BREEDS,
  DRINKS,
  FLOWERS,
  GEMS_AND_MINERALS,
  INVENTIONS,
  RARISIMO_EXPANSION_7_STATS,
  SPACE_MISSIONS,
  TREES,
} from './datasetsExpansion7';
import { CREATIVE_QUESTIONS_8A, type CreativeRarisimoPromptSpec } from './datasetsExpansion8A';
import { CREATIVE_QUESTIONS_8B } from './datasetsExpansion8B';
import { CREATIVE_QUESTIONS_8C } from './datasetsExpansion8C';
import { CREATIVE_QUESTIONS_9A } from './datasetsExpansion9A';
import { CREATIVE_QUESTIONS_9B } from './datasetsExpansion9B';
import { CREATIVE_QUESTIONS_9C } from './datasetsExpansion9C';
import { CREATIVE_QUESTIONS_9D } from './datasetsExpansion9D';
import { RARISIMO_CREATIVE_10, RARISIMO_EXPANSION_10_SPECS, RARISIMO_FAMILY_DATASET_CONFIGS } from './packs';
import { getCanonicalLetter, normalizeRarisimoText, stripLeadingArticle } from './matcher';

const ALL_CREATIVE_9: CreativeRarisimoPromptSpec[] = [
  ...CREATIVE_QUESTIONS_9A,
  ...CREATIVE_QUESTIONS_9B,
  ...CREATIVE_QUESTIONS_9C,
  ...CREATIVE_QUESTIONS_9D,
];

const ALL_CREATIVE_8: CreativeRarisimoPromptSpec[] = [
  ...CREATIVE_QUESTIONS_8A,
  ...CREATIVE_QUESTIONS_8B,
  ...CREATIVE_QUESTIONS_8C,
  ...ALL_CREATIVE_9,
  ...RARISIMO_EXPANSION_10_SPECS,
];

const ALL_CHEMICAL_ELEMENTS = [...SCIENCE_ELEMENTS, ...EXTRA_CHEMICAL_ELEMENTS];

interface RawCandidate {
  id: string;
  label: string;
  aliases: string[];
  baseFamiliarity: BaseFamiliarity;
  familyFriendly: boolean;
  note?: string;
}

interface QuestionTemplateSpec {
  id: string;
  category: RarisimoCategoryId;
  description: string;
  generate: () => RarisimoQuestionRecord[];
}

const FAMILIARITY_TO_TIER: Record<BaseFamiliarity, RarisimoTierId> = {
  1: 'EVIDENTE',
  2: 'CONOCIDA',
  3: 'CURIOSA',
  4: 'INUSUAL',
  5: 'EXTRAORDINARIA',
  6: 'RARISIMO',
};

const MIN_ANSWERS_PER_QUESTION = 8;

/**
 * Deterministic context-aware rarity calibration:
 * - Assigns editorial rarity tiers (10, 20, 35, 55, 80, 100 pts) before match start.
 * - Strictly enforces EXACTLY 1 canonical 100-pt `RARÍSIMO` answer per generated question!
 * - Ensures a balanced distribution: larger pool of 10–55 pts, small pool of 80 pts, 1 single 100 pt.
 */
function buildCalibratedAnswers(rawItems: RawCandidate[], salt: string): RarisimoAnswerOption[] | null {
  if (rawItems.length < MIN_ANSWERS_PER_QUESTION) return null;

  // Deduplicate by normalized canonical label
  const seenCanon = new Set<string>();
  const unique: RawCandidate[] = [];
  for (const item of rawItems) {
    const key = stripLeadingArticle(normalizeRarisimoText(item.label));
    if (!key || seenCanon.has(key)) continue;
    seenCanon.add(key);
    unique.push(item);
  }
  if (unique.length < MIN_ANSWERS_PER_QUESTION) return null;

  // Sort deterministically by baseFamiliarity ascending (most common first, rarest last)
  // Tie-break with a stable hash using id + salt
  const stableTie = (id: string) => {
    let h = 0;
    const str = `${salt}:${id}`;
    for (let i = 0; i < str.length; i++) {
      h = (h * 31 + str.charCodeAt(i)) >>> 0;
    }
    return h;
  };

  const sorted = [...unique].sort((a, b) => {
    if (a.baseFamiliarity !== b.baseFamiliarity) return a.baseFamiliarity - b.baseFamiliarity;
    return stableTie(a.id) - stableTie(b.id);
  });

  // Require at least some familiarity contrast (cannot all be 1s)
  const rarestItem = sorted[sorted.length - 1];
  const commonestItem = sorted[0];
  if (rarestItem.baseFamiliarity - commonestItem.baseFamiliarity < 2) {
    return null;
  }

  // Assign editorial gameplay tiers using RARISIMO_TIERS (10 / 25 / 45 / 65 / 85 / 100 m).
  // Rarity balance (9.0): allow 1 to 3 genuinely rare yet discoverable 100 m answers
  // depending on pool richness, prioritizing familiarity-5 entries over obscure 6s.
  const targetRareCount =
    sorted.length >= 45 ? 3 : sorted.length >= 12 ? 2 : 1;

  const fam5Indices = sorted
    .map((item, idx) => (item.baseFamiliarity === 5 ? idx : -1))
    .filter((idx) => idx >= 0);

  const rarisimoIndexSet = new Set<number>();
  if (fam5Indices.length > 0 && sorted[sorted.length - 1].baseFamiliarity >= 5) {
    for (let i = 0; i < Math.min(targetRareCount, fam5Indices.length); i++) {
      rarisimoIndexSet.add(fam5Indices[i]);
    }
  } else {
    rarisimoIndexSet.add(sorted.length - 1);
  }

  const options: RarisimoAnswerOption[] = sorted.map((item, idx) => {
    const isRarisimo = rarisimoIndexSet.has(idx);
    let tier: RarisimoTierId;

    if (isRarisimo) {
      tier = 'RARISIMO';
    } else {
      const mapped = FAMILIARITY_TO_TIER[item.baseFamiliarity];
      if (mapped === 'RARISIMO') {
        tier = 'EXTRAORDINARIA';
      } else {
        tier = mapped;
      }
    }

    return {
      id: item.id,
      label: item.label,
      aliases: item.aliases,
      tier,
      points: RARISIMO_TIERS[tier].points,
      note: item.note,
    };
  });

  // Ensure at least one EXTRAORDINARIA (85 m) if pool has >= 9 items and none exists
  const hasExtra = options.some((o) => o.tier === 'EXTRAORDINARIA');
  if (!hasExtra && options.length >= 9) {
    for (let i = options.length - 1; i >= 0; i--) {
      if (options[i].tier === 'INUSUAL' || options[i].tier === 'CURIOSA') {
        options[i].tier = 'EXTRAORDINARIA';
        options[i].points = RARISIMO_TIERS.EXTRAORDINARIA.points;
        break;
      }
    }
  }

  // Keep EXTRAORDINARIA (85 m) rewarding without crowding the top tier (~25% of pool, min 1, max 6)
  const maxExtra = Math.max(1, Math.min(6, Math.floor(options.length * 0.26)));
  let extraCount = options.filter((o) => o.tier === 'EXTRAORDINARIA').length;
  for (let i = 0; i < options.length && extraCount > maxExtra; i++) {
    if (options[i].tier === 'EXTRAORDINARIA') {
      options[i].tier = 'INUSUAL';
      options[i].points = RARISIMO_TIERS.INUSUAL.points;
      extraCount--;
    }
  }

  // Ensure at least one EVIDENTE (10 m) / CONOCIDA (25 m) exists
  const hasCommon = options.some((o) => o.tier === 'EVIDENTE' || o.tier === 'CONOCIDA');
  if (!hasCommon) {
    options[0].tier = 'CONOCIDA';
    options[0].points = RARISIMO_TIERS.CONOCIDA.points;
  }

  // Ensure aliases don't collide across different canonical answers in the same question
  const usedForms = new Set<string>();
  for (const opt of options) {
    usedForms.add(stripLeadingArticle(normalizeRarisimoText(opt.label)));
  }
  for (const opt of options) {
    opt.aliases = opt.aliases.filter((al) => {
      const k = stripLeadingArticle(normalizeRarisimoText(al));
      if (!k || usedForms.has(k)) return false;
      usedForms.add(k);
      return true;
    });
  }

  return options;
}

function deriveSemanticGroup(templateId: string, configKey: string): string {
  const [, sub = 'all'] = configKey.split(':');
  if (templateId === 'geo_spain_provinces') return 'spain_provinces';
  if (templateId.startsWith('sci_element')) return `periodic_table:${sub}`;
  if (
    templateId === 'geo_islands' ||
    (templateId === 'geo_country_feature' && sub.includes('island')) ||
    configKey === 'c8_geo_archipelagos'
  ) {
    return 'geo_islands_archipelagos';
  }
  if (templateId === 'ani_continent' || (templateId === 'ani_trait' && sub.includes('africa'))) {
    return sub.includes('africa') ? 'animals_africa' : `animals:${sub}`;
  }
  if (templateId === 'ani_trait' && sub.includes('america')) return 'animals_america';
  if (templateId === 'ani_trait' && sub.includes('oceania')) return 'animals_oceania';
  if (templateId === 'ani_trait' && (sub.includes('marine') || sub.includes('aqua'))) return 'animals_aquatic';
  if (templateId === 'ani_trait' && sub.includes('nocturnal')) return 'animals_nocturnal';
  if (templateId === 'ani_trait' && (sub.includes('fly') || sub === 'flying_bird')) return 'animals_flying';
  if (templateId === 'myt_creatures' || templateId === 'cul_mythology') return 'myth_creatures';
  if (templateId === 'his_painters' || templateId === 'art_painters_era') return 'painters';
  if (templateId === 'gen_object_letter') return `objects_letter:${sub}`;
  if (templateId.startsWith('drinks_')) return 'drinks';
  if (templateId.startsWith('cheeses_')) return 'cheeses';
  if (templateId.startsWith('breads_')) return 'breads';
  if (templateId.startsWith('dogs_')) return 'dogs';
  if (templateId.startsWith('cats_')) return 'cats';
  if (templateId.startsWith('gems_')) return 'gems';
  if (templateId.startsWith('dances_')) return 'dances';
  if (templateId.startsWith('inventions_') || templateId === 'tec_kind') return 'inventions';
  if (templateId.startsWith('flowers_')) return 'flowers';
  if (templateId.startsWith('trees_')) return 'trees';
  if (templateId.startsWith('desserts_')) return 'desserts';
  if (templateId.startsWith('board_games_')) return 'board_games';
  if (templateId.startsWith('spices_')) return 'spices';
  if (templateId.startsWith('clothing_')) return 'clothing';
  if (templateId.startsWith('tools_')) return 'tools';
  if (templateId.startsWith('insects_')) return 'insects';
  if (templateId.startsWith('dinosaurs_')) return 'dinosaurs';
  if (templateId.startsWith('prof_')) return 'professions';
  if (templateId.startsWith('veh_')) return 'vehicles';
  if (templateId.startsWith('constellations_')) return 'constellations';
  return `${templateId}:${sub}`;
}

export function deriveTopicFamily(
  templateId: string,
  configKey: string,
  category: RarisimoCategoryId,
  prompt: string,
): string {
  const p = prompt.toLowerCase();
  if (templateId.startsWith('sci_element') || /tabla peri[oó]dica|elemento qu[ií]mico/.test(p)) {
    return 'periodic-table';
  }
  if (
    templateId === 'geo_islands' ||
    (templateId === 'geo_country_feature' && configKey.includes('island')) ||
    /\bisla|\barchipi[eé]lago|\binsular/.test(p)
  ) {
    return 'islands';
  }
  if (templateId.startsWith('inventions_') || /invento|invenci[oó]n/.test(p)) {
    return 'inventions';
  }
  if (templateId.includes('letter') || /empiece por|empieza por|letra [A-ZÑ]/.test(p)) {
    return `by-letter:${category}`;
  }
  if (templateId.startsWith('geo_spain_provinces')) return 'spain-geography';
  if (templateId.startsWith('geo_country') || templateId === 'geo_any_country' || templateId === 'geo_landlocked_countries') {
    return 'countries';
  }
  if (templateId.startsWith('geo_capital') || templateId.startsWith('geo_city') || templateId.includes('canal_cities') || templateId.includes('metro')) {
    return 'cities-capitals';
  }
  if (templateId.startsWith('geo_river') || templateId.startsWith('geo_water') || /lago|cascada|estrecho|oc[eé]ano|mar\b/.test(p)) {
    return 'rivers-waters';
  }
  if (templateId.startsWith('geo_landform') || /volc[aá]n|monta[nñ]a|desierto|pen[ií]nsula|ca[nñ][oó]n|meseta/.test(p)) {
    return 'landforms';
  }
  if (templateId.includes('space') || templateId.includes('constellation') || /planeta|estrella|galaxia|nebulosa|espacial/.test(p)) {
    return 'space-astronomy';
  }
  if (templateId.includes('ani_trait') || templateId.includes('ani_class') || templateId.includes('ani_continent') || templateId === 'ani_any') {
    return 'animals-general';
  }
  if (templateId.startsWith('dogs_') || templateId.startsWith('cats_') || templateId.startsWith('insects_') || templateId.startsWith('dinosaurs_')) {
    return 'animals-specialized';
  }
  if (templateId.startsWith('flowers_') || templateId.startsWith('trees_') || templateId.includes('plants')) {
    return 'flora-plants';
  }
  if (templateId.startsWith('cin_') || templateId.startsWith('cine_')) return 'movies';
  if (templateId.startsWith('tv_') || /serie de televisi/.test(p)) return 'tv-series';
  if (templateId.includes('instrument') || templateId.includes('percussion') || templateId.includes('wind') || templateId.includes('string')) {
    return 'music-instruments';
  }
  if (category === 'musica') return 'music-general';
  if (category === 'videojuegos') return 'videogames';
  if (category === 'mitologia') return 'mythology-folklore';
  if (category === 'literatura') return 'literature-books';
  if (category === 'arte') return 'art-architecture';
  if (category === 'historia') return 'history-heritage';
  if (category === 'deportes') return 'sports-games';
  if (category === 'comida') return 'food-culinary';
  if (category === 'tecnologia') {
    if (/veh[ií]culo|tren|avi[oó]n|embarcaci[oó]n|nave|aeronave/.test(p)) return 'transport-vehicles';
    return 'technology-digital';
  }
  if (templateId.includes('object') || templateId.startsWith('gen_')) return 'everyday-objects';
  if (category === 'cultura') {
    if (/lengua|idioma|alfabeto|saludo|palabra|signo de puntuaci/.test(p)) return 'languages-writing';
    if (/fiesta|celebraci|festiv|tradici/.test(p)) return 'traditions-celebrations';
    return 'culture-general';
  }
  return `cat:${category}`;
}

function makeQuestion(params: {
  templateId: string;
  configKey: string;
  category: RarisimoCategoryId;
  prompt: string;
  constraintHint: string;
  rawItems: RawCandidate[];
  sourceSummary: string;
  editorialNote?: string;
  isCompleteUniverse?: boolean;
  coverageNote?: string;
  semanticGroup?: string;
  topicFamily?: string;
}): RarisimoQuestionRecord | null {
  const answers = buildCalibratedAnswers(params.rawItems, params.configKey);
  if (!answers) return null;

  const isComplete = Boolean(params.isCompleteUniverse);
  const allFamilyFriendly = params.rawItems.every((i) => i.familyFriendly);
  const rareCount = answers.filter((a) => a.tier === 'RARISIMO').length;
  const record: RarisimoQuestionRecord = {
    id: `rq_${params.configKey.replace(/[^a-zA-Z0-9_-]/g, '_')}`,
    configKey: params.configKey,
    templateId: params.templateId,
    category: params.category,
    prompt: params.prompt,
    constraintHint: params.constraintHint,
    familyFriendly: allFamilyFriendly,
    answers,
    sourceSummary: params.sourceSummary,
    editorialNote:
      params.editorialNote ??
      'Las rarezas son niveles de juego editoriales asignados antes de la partida (no porcentajes medidos en vivo).',
    rareAnswerCount: rareCount,
    isCompleteUniverse: isComplete,
    coverageNote:
      params.coverageNote ??
      (isComplete
        ? `Universo completo (${answers.length} respuestas válidas).`
        : `Amplio abanico de respuestas válidas verificables.`),
    semanticGroup: params.semanticGroup ?? deriveSemanticGroup(params.templateId, params.configKey),
    topicFamily:
      params.topicFamily ??
      deriveTopicFamily(params.templateId, params.configKey, params.category, params.prompt),
  };

  return validateGeneratedQuestion(record) ? record : null;
}

/** Strict validation gate rejecting any weak, ambiguous, or misbalanced question */
export function validateGeneratedQuestion(q: RarisimoQuestionRecord): boolean {
  if (!q.prompt || q.prompt.trim().length < 10) return false;
  if (q.answers.length < MIN_ANSWERS_PER_QUESTION) return false;

  // Allow 1 to 3 canonical 100-pt RARÍSIMO answers depending on pool richness
  const rarisimoAnswers = q.answers.filter((a) => a.tier === 'RARISIMO' && a.points === 100);
  if (rarisimoAnswers.length < 1 || rarisimoAnswers.length > 3) return false;

  // Confirm points always match tier definition
  for (const a of q.answers) {
    if (a.points !== RARISIMO_TIERS[a.tier].points) return false;
  }

  // Confirm no duplicate canonical normalized names
  const canonSet = new Set<string>();
  for (const a of q.answers) {
    const key = stripLeadingArticle(normalizeRarisimoText(a.label));
    if (!key || canonSet.has(key)) return false;
    canonSet.add(key);
  }

  // Confirm credible spread: at least 3 distinct rarity tiers including 100 pts and <= 45 pts
  const tiers = new Set(q.answers.map((a) => a.tier));
  if (tiers.size < 3) return false;
  const hasLow = q.answers.some((a) => a.points <= 45);
  if (!hasLow) return false;

  // Ensure prompt doesn't leak any 100-pt answer verbatim
  const promptNorm = normalizeRarisimoText(q.prompt);
  for (const rare of rarisimoAnswers) {
    const rareNorm = normalizeRarisimoText(rare.label);
    if (rareNorm.length >= 4 && promptNorm.includes(rareNorm)) return false;
  }

  return true;
}

const CONTINENT_LABELS: Record<string, string> = {
  europa: 'Europa',
  america: 'América',
  asia: 'Asia',
  africa: 'África',
  oceania: 'Oceanía',
};

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVYZ'.split('');

export const QUESTION_TEMPLATES: QuestionTemplateSpec[] = [
  // ===================== GEOGRAFÍA =====================
  {
    id: 'geo_country_continent',
    category: 'geografia',
    description: 'Países soberanos por continente',
    generate: () => {
      const out: RarisimoQuestionRecord[] = [];
      for (const [cont, label] of Object.entries(CONTINENT_LABELS)) {
        const q = makeQuestion({
          templateId: 'geo_country_continent',
          configKey: `geo_country_continent:${cont}`,
          category: 'geografia',
          prompt: `Nombra un país ubicado en ${label}`,
          constraintHint: `País reconocido en ${label}`,
          rawItems: GEO_COUNTRIES.filter((c) => c.continent === cont),
          sourceSummary: 'Catálogo estructurado de países soberanos (ONU / ISO 3166 en español)',
        });
        if (q) out.push(q);
      }
      return out;
    },
  },
  {
    id: 'geo_country_subregion',
    category: 'geografia',
    description: 'Países por subregión americana',
    generate: () => {
      const map: [string, string][] = [
        ['sudamerica', 'Sudamérica'],
        ['centroamerica-caribe', 'Centroamérica o el Caribe'],
      ];
      return map
        .map(([sub, label]) =>
          makeQuestion({
            templateId: 'geo_country_subregion',
            configKey: `geo_country_subregion:${sub}`,
            category: 'geografia',
            prompt: `Nombra un país de ${label}`,
            constraintHint: `Ubicado en ${label}`,
            rawItems: GEO_COUNTRIES.filter((c) => c.subregion === sub),
            sourceSummary: 'Catálogo estructurado de geografía americana',
          }),
        )
        .filter((x): x is RarisimoQuestionRecord => x !== null);
    },
  },
  {
    id: 'geo_country_letter',
    category: 'geografia',
    description: 'Países por letra inicial',
    generate: () => {
      const out: RarisimoQuestionRecord[] = [];
      for (const letter of LETTERS) {
        const items = GEO_COUNTRIES.filter((c) => getCanonicalLetter(c.label) === letter);
        if (items.length < 4) continue;
        const q = makeQuestion({
          templateId: 'geo_country_letter',
          configKey: `geo_country_letter:${letter}`,
          category: 'geografia',
          prompt: `Nombra un país que empiece por la letra ${letter}`,
          constraintHint: `Empieza por la letra ${letter}`,
          rawItems: items,
          sourceSummary: 'Catálogo estructurado de países soberanos en español',
        });
        if (q) out.push(q);
      }
      return out;
    },
  },
  {
    id: 'geo_country_feature',
    category: 'geografia',
    description: 'Países por característica geográfica (isla, sin costa, hispanohablante, hemisferio sur)',
    generate: () => {
      const specs: [string, string, string, (c: (typeof GEO_COUNTRIES)[number]) => boolean][] = [
        ['island_all', 'Nombra un país insular (formado por isla o islas)', 'País rodeado de mar', (c) => !!c.island],
        ['island_america', 'Nombra un país insular de América', 'Isla o archipiélago americano', (c) => !!c.island && c.continent === 'america'],
        ['island_oceania', 'Nombra un país insular de Oceanía', 'País de Oceanía', (c) => !!c.island && c.continent === 'oceania'],
        ['island_asia', 'Nombra un país insular de Asia', 'Isla o archipiélago asiático', (c) => !!c.island && c.continent === 'asia'],
        ['landlocked_all', 'Nombra un país sin salida al mar', 'País rodeado completamente de tierra', (c) => !!c.landlocked],
        ['landlocked_europe', 'Nombra un país europeo sin salida al mar', 'Europa · sin costa marítima', (c) => !!c.landlocked && c.continent === 'europa'],
        ['landlocked_africa', 'Nombra un país africano sin salida al mar', 'África · sin costa marítima', (c) => !!c.landlocked && c.continent === 'africa'],
        ['spanish', 'Nombra un país donde el español sea idioma oficial', 'Idioma oficial: español', (c) => !!c.spanishSpeaking],
        ['south_all', 'Nombra un país situado en el hemisferio sur', 'Parte o totalidad al sur del ecuador', (c) => !!c.southernHemisphere],
        ['south_africa', 'Nombra un país africano en el hemisferio sur', 'África · hemisferio sur', (c) => !!c.southernHemisphere && c.continent === 'africa'],
      ];
      return specs
        .map(([key, prompt, hint, fn]) =>
          makeQuestion({
            templateId: 'geo_country_feature',
            configKey: `geo_country_feature:${key}`,
            category: 'geografia',
            prompt,
            constraintHint: hint,
            rawItems: GEO_COUNTRIES.filter(fn),
            sourceSummary: 'Atributos geográficos verificados (países soberanos)',
          }),
        )
        .filter((x): x is RarisimoQuestionRecord => x !== null);
    },
  },
  {
    id: 'geo_capital_continent',
    category: 'geografia',
    description: 'Capitales del mundo por continente o rasgo costero',
    generate: () => {
      const specs: [string, string, string, (c: (typeof GEO_CITIES)[number]) => boolean][] = [
        ['cap_europa', 'Nombra una capital de Europa', 'Capital europea', (c) => !!c.capital && c.continent === 'europa'],
        ['cap_america', 'Nombra una capital de América', 'Capital americana', (c) => !!c.capital && c.continent === 'america'],
        ['cap_asia', 'Nombra una capital de Asia', 'Capital asiática', (c) => !!c.capital && c.continent === 'asia'],
        ['cap_coastal', 'Nombra una capital del mundo que tenga costa al mar', 'Capital costera', (c) => !!c.capital && !!c.coastal],
        ['city_all', 'Nombra una gran ciudad o capital europea', 'Ciudad de Europa', (c) => c.continent === 'europa'],
        ['cap_non_coastal_eu', 'Nombra una capital europea sin costa al mar', 'Capital interior de Europa', (c) => !!c.capital && c.continent === 'europa' && !c.coastal],
      ];
      return specs
        .map(([key, prompt, hint, fn]) =>
          makeQuestion({
            templateId: 'geo_capital_continent',
            configKey: `geo_capital_continent:${key}`,
            category: 'geografia',
            prompt,
            constraintHint: hint,
            rawItems: GEO_CITIES.filter(fn),
            sourceSummary: 'Catálogo de capitales y grandes ciudades del mundo',
          }),
        )
        .filter((x): x is RarisimoQuestionRecord => x !== null);
    },
  },
  {
    id: 'geo_country_not_spanish',
    category: 'geografia',
    description: 'Países de América que no tienen español como idioma oficial',
    generate: () => {
      const q = makeQuestion({
        templateId: 'geo_country_not_spanish',
        configKey: 'geo_country_not_spanish:america',
        category: 'geografia',
        prompt: 'Nombra un país de América donde NO se hable español como idioma oficial',
        constraintHint: 'América · idioma oficial distinto del español',
        rawItems: GEO_COUNTRIES.filter((c) => c.continent === 'america' && !c.spanishSpeaking),
        sourceSummary: 'Catálogo de idiomas oficiales por país americano',
      });
      return q ? [q] : [];
    },
  },
  {
    id: 'geo_spain_provinces',
    category: 'geografia',
    description: 'Las 50 provincias de España (universo completo verificado)',
    generate: () => {
      const specs: [string, string, string, (p: (typeof SPAIN_PROVINCES)[number]) => boolean][] = [
        ['all', 'Nombra una provincia de España', 'Cualquiera de las 50 provincias españolas', () => true],
        ['coastal', 'Nombra una provincia española con costa al mar', 'España · provincia costera', (p) => p.coastal],
        ['interior', 'Nombra una provincia española sin costa (de interior)', 'España · interior peninsular', (p) => !p.coastal],
        ['north', 'Nombra una provincia de la mitad norte de España', 'Mitad norte de España', (p) => !!p.north],
        ['south', 'Nombra una provincia de la mitad sur de España', 'Mitad sur / Canarias', (p) => !!p.south],
        ['andalucia', 'Nombra una provincia de Andalucía', 'Comunidad: Andalucía (8 provincias)', (p) => p.community === 'Andalucía'],
        ['cyl', 'Nombra una provincia de Castilla y León', 'Comunidad: Castilla y León (9 provincias)', (p) => p.community === 'Castilla y León'],
      ];
      const out: RarisimoQuestionRecord[] = specs
        .map(([key, prompt, hint, fn]) =>
          makeQuestion({
            templateId: 'geo_spain_provinces',
            configKey: `geo_spain_provinces:${key}`,
            category: 'geografia',
            prompt,
            constraintHint: hint,
            rawItems: SPAIN_PROVINCES.filter(fn),
            sourceSummary: 'Organización territorial de España (las 50 provincias oficiales, INE)',
            isCompleteUniverse: true,
          }),
        )
        .filter((x): x is RarisimoQuestionRecord => x !== null);
      return out;
    },
  },
  {
    id: 'geo_rivers',
    category: 'geografia',
    description: 'Ríos principales del mundo y de España',
    generate: () => {
      const specs: [string, string, string, (r: (typeof WORLD_RIVERS)[number]) => boolean][] = [
        ['sudamerica', 'Nombra un río de Sudamérica', 'Río sudamericano', (r) => r.continent === 'sudamerica'],
        ['espana', 'Nombra un río que pase por España', 'Hidrografía española', (r) => !!r.inSpain],
        ['europa', 'Nombra un río de Europa', 'Río europeo', (r) => r.continent === 'europa'],
        ['africa', 'Nombra un río de África', 'Río africano', (r) => r.continent === 'africa'],
        ['asia', 'Nombra un río de Asia', 'Río asiático', (r) => r.continent === 'asia'],
        ['norteamerica', 'Nombra un río de Norteamérica', 'Río norteamericano', (r) => r.continent === 'norteamerica'],
        ['all', 'Nombra un río importante del mundo', 'Hidrografía mundial', () => true],
      ];
      return specs
        .map(([key, prompt, hint, fn]) =>
          makeQuestion({
            templateId: 'geo_rivers',
            configKey: `geo_rivers:${key}`,
            category: 'geografia',
            prompt,
            constraintHint: hint,
            rawItems: WORLD_RIVERS.filter(fn),
            sourceSummary: 'Catálogo hidrográfico mundial y español',
            isCompleteUniverse: false,
          }),
        )
        .filter((x): x is RarisimoQuestionRecord => x !== null);
    },
  },

  // ===================== HISTORIA =====================
  {
    id: 'his_era',
    category: 'historia',
    description: 'Personajes históricos por época',
    generate: () => {
      const specs: [string, string, string][] = [
        ['antiguedad', 'la Antigüedad', 'Antes del siglo V d. C.'],
        ['edad-media', 'la Edad Media', 'Siglos V al XV'],
        ['renacimiento', 'el Renacimiento o la Edad Moderna temprana', 'Siglos XV al XVII'],
        ['contemporanea', 'la época contemporánea (siglos XIX–XX)', 'Nacidos entre 1800 y 1950'],
      ];
      return specs
        .map(([era, label, hint]) =>
          makeQuestion({
            templateId: 'his_era',
            configKey: `his_era:${era}`,
            category: 'historia',
            prompt: `Nombra un personaje histórico de ${label}`,
            constraintHint: hint,
            rawItems: HISTORY_FIGURES.filter((h) => h.era === era),
            sourceSummary: 'Biografías históricas verificadas por período',
          }),
        )
        .filter((x): x is RarisimoQuestionRecord => x !== null);
    },
  },
  {
    id: 'his_domain',
    category: 'historia',
    description: 'Personajes históricos por disciplina',
    generate: () => {
      const specs: [string, string, string][] = [
        ['ciencia', 'un científico o científica histórica', 'Disciplina: ciencia o matemáticas'],
        ['politica', 'un líder político o gobernante de la historia', 'Disciplina: política o liderazgo'],
        ['exploracion', 'un explorador o exploradora histórica', 'Disciplina: exploración'],
        ['arte', 'un artista célebre de la historia', 'Disciplina: arte'],
      ];
      return specs
        .map(([dom, label, hint]) =>
          makeQuestion({
            templateId: 'his_domain',
            configKey: `his_domain:${dom}`,
            category: 'historia',
            prompt: `Nombra a ${label}`,
            constraintHint: hint,
            rawItems: HISTORY_FIGURES.filter((h) => h.domain === dom),
            sourceSummary: 'Catálogo histórico clasificado por disciplina',
          }),
        )
        .filter((x): x is RarisimoQuestionRecord => x !== null);
    },
  },
  {
    id: 'his_science_era',
    category: 'historia',
    description: 'Científicos de época antigua o contemporánea',
    generate: () => {
      const specs: [string, string, string, (h: (typeof HISTORY_FIGURES)[number]) => boolean][] = [
        ['ancient_thinkers', 'Nombra un pensador, filósofo o científico de la Antigüedad', 'Antigüedad · ciencia o filosofía', (h) => h.era === 'antiguedad' && (h.domain === 'ciencia' || h.domain === 'filosofia')],
        ['modern_sci', 'Nombra un científico de la Edad Moderna o Contemporánea', 'Ciencia desde el siglo XVII', (h) => h.domain === 'ciencia' && (h.era === 'moderna' || h.era === 'contemporanea')],
        ['pre1800_all', 'Nombra un personaje histórico anterior al año 1800', 'Anterior al siglo XIX', (h) => h.era !== 'contemporanea'],
        ['lit_art_all', 'Nombra un escritor, filósofo o artista histórico', 'Arte, literatura o filosofía', (h) => h.domain === 'arte' || h.domain === 'literatura' || h.domain === 'filosofia'],
      ];
      return specs
        .map(([key, prompt, hint, fn]) =>
          makeQuestion({
            templateId: 'his_science_era',
            configKey: `his_science_era:${key}`,
            category: 'historia',
            prompt,
            constraintHint: hint,
            rawItems: HISTORY_FIGURES.filter(fn),
            sourceSummary: 'Base histórica estructurada (época × disciplina)',
          }),
        )
        .filter((x): x is RarisimoQuestionRecord => x !== null);
    },
  },
  {
    id: 'his_letter',
    category: 'historia',
    description: 'Personajes históricos por letra inicial',
    generate: () => {
      const out: RarisimoQuestionRecord[] = [];
      for (const letter of ['A', 'C', 'M', 'P', 'S']) {
        const q = makeQuestion({
          templateId: 'his_letter',
          configKey: `his_letter:${letter}`,
          category: 'historia',
          prompt: `Nombra un personaje histórico cuyo nombre empiece por ${letter}`,
          constraintHint: `Empieza por la letra ${letter}`,
          rawItems: HISTORY_FIGURES.filter((h) => getCanonicalLetter(h.label) === letter),
          sourceSummary: 'Base histórica estructurada',
        });
        if (q) out.push(q);
      }
      return out;
    },
  },
  {
    id: 'his_painters',
    category: 'historia',
    description: 'Pintores célebres por país',
    generate: () => {
      const specs: [string, string, string, (p: (typeof PAINTERS)[number]) => boolean][] = [
        ['espana', 'Nombra un pintor célebre de España', 'Arte español', (p) => p.country === 'espana'],
        ['francia', 'Nombra un pintor célebre de Francia', 'Arte francés', (p) => p.country === 'francia'],
        ['italia', 'Nombra un pintor célebre de Italia', 'Arte italiano', (p) => p.country === 'italia'],
        ['all', 'Nombra un pintor o pintora de la historia del arte', 'Historia de la pintura', () => true],
      ];
      return specs
        .map(([key, prompt, hint, fn]) =>
          makeQuestion({
            templateId: 'his_painters',
            configKey: `his_painters:${key}`,
            category: 'historia',
            prompt,
            constraintHint: hint,
            rawItems: PAINTERS.filter(fn),
            sourceSummary: 'Catálogo de historia del arte por nacionalidad',
          }),
        )
        .filter((x): x is RarisimoQuestionRecord => x !== null);
    },
  },
  {
    id: 'his_battles',
    category: 'historia',
    description: 'Batallas históricas por época',
    generate: () => {
      const specs: [string, string, string, (b: (typeof HISTORICAL_BATTLES)[number]) => boolean][] = [
        ['all', 'Nombra una batalla histórica real', 'Historia militar mundial', () => true],
        ['antiguedad', 'Nombra una batalla de la Antigüedad', 'Antes del siglo V d. C.', (b) => b.era === 'antiguedad'],
        ['contemporanea', 'Nombra una batalla de los siglos XIX o XX', 'Edad Contemporánea', (b) => b.era === 'contemporanea'],
      ];
      return specs
        .map(([key, prompt, hint, fn]) =>
          makeQuestion({
            templateId: 'his_battles',
            configKey: `his_battles:${key}`,
            category: 'historia',
            prompt,
            constraintHint: hint,
            rawItems: HISTORICAL_BATTLES.filter(fn),
            sourceSummary: 'Registro estructurado de batallas históricas',
          }),
        )
        .filter((x): x is RarisimoQuestionRecord => x !== null);
    },
  },

  // ===================== ANIMALES Y NATURALEZA =====================
  {
    id: 'ani_continent',
    category: 'animales-naturaleza',
    description: 'Animales por continente u océano',
    generate: () => {
      const specs: [string, string, string][] = [
        ['africa', 'África', 'Fauna africana'],
        ['america', 'América', 'Fauna americana'],
        ['asia', 'Asia', 'Fauna asiática'],
        ['europa', 'Europa', 'Fauna europea'],
        ['oceania', 'Oceanía', 'Fauna de Oceanía'],
        ['oceano', 'los océanos', 'Fauna marina'],
      ];
      return specs
        .map(([cont, label, hint]) =>
          makeQuestion({
            templateId: 'ani_continent',
            configKey: `ani_continent:${cont}`,
            category: 'animales-naturaleza',
            prompt: `Nombra un animal que viva en ${label}`,
            constraintHint: hint,
            rawItems: ANIMALS.filter((a) => a.continents.includes(cont as (typeof a.continents)[number])),
            sourceSummary: 'Catálogo zoológico estructurado por hábitat y clase',
          }),
        )
        .filter((x): x is RarisimoQuestionRecord => x !== null);
    },
  },
  {
    id: 'ani_class',
    category: 'animales-naturaleza',
    description: 'Animales por clase biológica',
    generate: () => {
      const specs: [string, string, string][] = [
        ['mamifero', 'un mamífero', 'Clase: mamíferos'],
        ['ave', 'un ave', 'Clase: aves'],
        ['reptil', 'un reptil', 'Clase: reptiles'],
        ['invertebrado', 'un animal invertebrado', 'Sin columna vertebral'],
      ];
      return specs
        .map(([cls, label, hint]) =>
          makeQuestion({
            templateId: 'ani_class',
            configKey: `ani_class:${cls}`,
            category: 'animales-naturaleza',
            prompt: `Nombra ${label}`,
            constraintHint: hint,
            rawItems: ANIMALS.filter((a) => a.animalClass === cls),
            sourceSummary: 'Clasificación taxonómica básica de animales',
          }),
        )
        .filter((x): x is RarisimoQuestionRecord => x !== null);
    },
  },
  {
    id: 'ani_trait',
    category: 'animales-naturaleza',
    description: 'Animales por rasgo biológico',
    generate: () => {
      const specs: [string, string, string, (a: (typeof ANIMALS)[number]) => boolean][] = [
        ['aquatic', 'Nombra un animal acuático o semiacuático', 'Vive en el agua o pasa gran parte del tiempo en ella', (a) => !!a.aquatic],
        ['nocturnal', 'Nombra un animal de hábitos nocturnos', 'Principalmente activo de noche', (a) => !!a.nocturnal],
        ['venomous', 'Nombra un animal venenoso', 'Produce o inyecta veneno', (a) => !!a.venomous],
        ['can_fly', 'Nombra un animal capaz de volar', 'Vuelo activo natural', (a) => !!a.canFly],
        ['herbivore', 'Nombra un animal herbívoro', 'Dieta basada en plantas', (a) => !!a.herbivore],
        ['predator', 'Nombra un animal depredador', 'Caza otros animales', (a) => !!a.predator],
        ['aqua_mammal', 'Nombra un mamífero acuático o semiacuático', 'Mamífero vinculado al agua', (a) => a.animalClass === 'mamifero' && !!a.aquatic],
        ['marine_mammal', 'Nombra un mamífero marino', 'Mamífero que vive en el mar u océano', (a) => a.animalClass === 'mamifero' && a.continents.includes('oceano')],
        ['nocturnal_mammal', 'Nombra un mamífero nocturno', 'Mamífero activo de noche', (a) => a.animalClass === 'mamifero' && !!a.nocturnal],
        ['africa_mammal', 'Nombra un mamífero que viva en África', 'África · mamífero', (a) => a.animalClass === 'mamifero' && a.continents.includes('africa')],
        ['america_mammal', 'Nombra un mamífero que viva en América', 'América · mamífero', (a) => a.animalClass === 'mamifero' && a.continents.includes('america')],
        ['oceania_mammal', 'Nombra un mamífero originario de Oceanía', 'Oceanía · mamífero', (a) => a.animalClass === 'mamifero' && a.continents.includes('oceania')],
        ['flying_bird', 'Nombra un ave que sí pueda volar', 'Ave voladora', (a) => a.animalClass === 'ave' && !!a.canFly],
      ];
      return specs
        .map(([key, prompt, hint, fn]) =>
          makeQuestion({
            templateId: 'ani_trait',
            configKey: `ani_trait:${key}`,
            category: 'animales-naturaleza',
            prompt,
            constraintHint: hint,
            rawItems: ANIMALS.filter(fn),
            sourceSummary: 'Atributos zoológicos verificados',
          }),
        )
        .filter((x): x is RarisimoQuestionRecord => x !== null);
    },
  },
  {
    id: 'ani_letter',
    category: 'animales-naturaleza',
    description: 'Animales por letra inicial',
    generate: () => {
      const out: RarisimoQuestionRecord[] = [];
      for (const letter of ['A', 'C', 'G', 'M', 'O', 'P', 'T']) {
        const q = makeQuestion({
          templateId: 'ani_letter',
          configKey: `ani_letter:${letter}`,
          category: 'animales-naturaleza',
          prompt: `Nombra un animal que empiece por la letra ${letter}`,
          constraintHint: `Empieza por la letra ${letter}`,
          rawItems: ANIMALS.filter((a) => getCanonicalLetter(a.label) === letter),
          sourceSummary: 'Catálogo zoológico en español',
        });
        if (q) out.push(q);
      }
      return out;
    },
  },
  {
    id: 'ani_flightless_birds',
    category: 'animales-naturaleza',
    description: 'Aves que no pueden volar',
    generate: () => {
      const q = makeQuestion({
        templateId: 'ani_flightless_birds',
        configKey: 'ani_flightless_birds:all',
        category: 'animales-naturaleza',
        prompt: 'Nombra un ave que no pueda volar',
        constraintHint: 'Ave no voladora (actual o icónica como el dodo)',
        rawItems: FLIGHTLESS_BIRDS,
        sourceSummary: 'Catálogo ornitológico de aves no voladoras',
        isCompleteUniverse: false,
      });
      return q ? [q] : [];
    },
  },

  // ===================== CINE Y TV =====================
  {
    id: 'cin_film_decade',
    category: 'cine-tv',
    description: 'Películas por década',
    generate: () => {
      const specs: [string, string][] = [
        ['1980s', 'los años 80'],
        ['1990s', 'los años 90'],
        ['2000s', 'los años 2000'],
        ['2010s', 'los años 2010'],
      ];
      return specs
        .map(([dec, label]) =>
          makeQuestion({
            templateId: 'cin_film_decade',
            configKey: `cin_film_decade:${dec}`,
            category: 'cine-tv',
            prompt: `Nombra una película estrenada en ${label}`,
            constraintHint: `Estreno en ${label}`,
            rawItems: CINEMA_TV.filter((m) => m.format === 'pelicula' && m.decade === dec),
            sourceSummary: 'Filmografía curada con año de estreno verificado',
          }),
        )
        .filter((x): x is RarisimoQuestionRecord => x !== null);
    },
  },
  {
    id: 'cin_genre_format',
    category: 'cine-tv',
    description: 'Películas y series por género y década',
    generate: () => {
      const specs: [string, string, string, (m: (typeof CINEMA_TV)[number]) => boolean][] = [
        ['anim_90s', 'Nombra una película de animación de los años 90', 'Animación · 1990–1999', (m) => m.format === 'pelicula' && m.genre === 'animacion' && m.decade === '1990s'],
        ['anim_00s', 'Nombra una película de animación de los años 2000', 'Animación · 2000–2009', (m) => m.format === 'pelicula' && m.genre === 'animacion' && m.decade === '2000s'],
        ['anim_10s', 'Nombra una película de animación de los años 2010', 'Animación · 2010–2019', (m) => m.format === 'pelicula' && m.genre === 'animacion' && m.decade === '2010s'],
        ['anim_all', 'Nombra una película de animación', 'Cine de animación', (m) => m.format === 'pelicula' && m.genre === 'animacion'],
        ['scifi_all', 'Nombra una película de ciencia ficción', 'Cine · ciencia ficción', (m) => m.format === 'pelicula' && m.genre === 'ciencia-ficcion'],
        ['series_comedy', 'Nombra una serie de comedia televisiva', 'Serie de comedia', (m) => m.format === 'serie' && m.genre === 'comedia'],
        ['series_all', 'Nombra una serie de televisión', 'Series de TV', (m) => m.format === 'serie'],
        ['series_2000s', 'Nombra una serie estrenada en los años 2000', 'Series · 2000–2009', (m) => m.format === 'serie' && m.decade === '2000s'],
        ['scifi_90s_00s', 'Nombra una película de ciencia ficción anterior a 2010', 'Ciencia ficción · 1980–2009', (m) => m.format === 'pelicula' && m.genre === 'ciencia-ficcion' && m.decade !== '2010s'],
        ['family_series', 'Nombra una serie animada o de comedia', 'Serie animada o comedia', (m) => m.format === 'serie' && (m.genre === 'animacion' || m.genre === 'comedia')],
      ];
      return specs
        .map(([key, prompt, hint, fn]) =>
          makeQuestion({
            templateId: 'cin_genre_format',
            configKey: `cin_genre_format:${key}`,
            category: 'cine-tv',
            prompt,
            constraintHint: hint,
            rawItems: CINEMA_TV.filter(fn),
            sourceSummary: 'Catálogo estructurado de cine y televisión',
          }),
        )
        .filter((x): x is RarisimoQuestionRecord => x !== null);
    },
  },

  // ===================== MÚSICA =====================
  {
    id: 'mus_instrument_family',
    category: 'musica',
    description: 'Instrumentos musicales por familia',
    generate: () => {
      const specs: [string, string, string][] = [
        ['cuerda', 'de cuerda', 'Familia: cuerda'],
        ['viento-madera', 'de viento-madera', 'Familia: viento-madera'],
        ['viento-metal', 'de viento-metal', 'Familia: viento-metal'],
        ['percusion', 'de percusión', 'Familia: percusión'],
        ['teclado', 'de teclado', 'Familia: teclado'],
      ];
      return specs
        .map(([fam, label, hint]) =>
          makeQuestion({
            templateId: 'mus_instrument_family',
            configKey: `mus_instrument_family:${fam}`,
            category: 'musica',
            prompt: `Nombra un instrumento musical ${label}`,
            constraintHint: hint,
            rawItems: MUSIC_INSTRUMENTS.filter((i) => i.family === fam),
            sourceSummary: 'Organología musical (familias instrumentales)',
          }),
        )
        .filter((x): x is RarisimoQuestionRecord => x !== null);
    },
  },
  {
    id: 'mus_instrument_letter',
    category: 'musica',
    description: 'Instrumentos musicales por letra inicial o familia combinada',
    generate: () => {
      const out: RarisimoQuestionRecord[] = [];
      for (const letter of ['B', 'C', 'F', 'M', 'P', 'T']) {
        const q = makeQuestion({
          templateId: 'mus_instrument_letter',
          configKey: `mus_instrument_letter:${letter}`,
          category: 'musica',
          prompt: `Nombra un instrumento musical que empiece por ${letter}`,
          constraintHint: `Empieza por la letra ${letter}`,
          rawItems: MUSIC_INSTRUMENTS.filter((i) => getCanonicalLetter(i.label) === letter),
          sourceSummary: 'Catálogo de instrumentos musicales',
        });
        if (q) out.push(q);
      }
      const wind = makeQuestion({
        templateId: 'mus_instrument_wind',
        configKey: 'mus_instrument_wind:all',
        category: 'musica',
        prompt: 'Nombra un instrumento de viento (madera o metal)',
        constraintHint: 'Se toca soplando',
        rawItems: MUSIC_INSTRUMENTS.filter((i) => i.family === 'viento-madera' || i.family === 'viento-metal'),
        sourceSummary: 'Organología musical',
      });
      if (wind) out.push(wind);
      return out;
    },
  },
  {
    id: 'mus_genre_region',
    category: 'musica',
    description: 'Géneros musicales por origen geográfico',
    generate: () => {
      const specs: [string, string, string, (g: (typeof MUSIC_GENRES)[number]) => boolean][] = [
        ['america', 'Nombra un género musical nacido en América', 'Origen: América', (g) => g.region === 'america'],
        ['global', 'Nombra un género musical', 'Cualquier origen', () => true],
      ];
      return specs
        .map(([key, prompt, hint, fn]) =>
          makeQuestion({
            templateId: 'mus_genre_region',
            configKey: `mus_genre_region:${key}`,
            category: 'musica',
            prompt,
            constraintHint: hint,
            rawItems: MUSIC_GENRES.filter(fn),
            sourceSummary: 'Enciclopedia de géneros musicales',
          }),
        )
        .filter((x): x is RarisimoQuestionRecord => x !== null);
    },
  },

  // ===================== VIDEOJUEGOS =====================
  {
    id: 'vg_decade',
    category: 'videojuegos',
    description: 'Videojuegos por década',
    generate: () => {
      const specs: [string, string][] = [
        ['1990s', 'los años 90'],
        ['2000s', 'los años 2000'],
        ['2010s', 'los años 2010'],
        ['2020s', 'los años 2020'],
      ];
      return specs
        .map(([dec, label]) =>
          makeQuestion({
            templateId: 'vg_decade',
            configKey: `vg_decade:${dec}`,
            category: 'videojuegos',
            prompt: `Nombra un videojuego lanzado en ${label}`,
            constraintHint: `Lanzamiento original en ${label}`,
            rawItems: VIDEOGAMES.filter((g) => g.decade === dec),
            sourceSummary: 'Catálogo histórico de videojuegos con década verificada',
          }),
        )
        .filter((x): x is RarisimoQuestionRecord => x !== null);
    },
  },
  {
    id: 'vg_genre',
    category: 'videojuegos',
    description: 'Videojuegos por género',
    generate: () => {
      const specs: [string, string, string, (g: (typeof VIDEOGAMES)[number]) => boolean][] = [
        ['plataformas', 'Nombra un videojuego de plataformas', 'Género: plataformas', (g) => g.genre === 'plataformas'],
        ['rpg', 'Nombra un videojuego de rol (RPG)', 'Género: RPG', (g) => g.genre === 'rpg'],
        ['aventura', 'Nombra un videojuego de aventura', 'Género: aventura', (g) => g.genre === 'aventura'],
        ['puzle', 'Nombra un videojuego de puzles o ingenio', 'Género: puzle', (g) => g.genre === 'puzle'],
        ['classic_pre2000', 'Nombra un videojuego clásico lanzado antes del año 2000', 'Clásico · años 80 o 90', (g) => g.decade === '1980s' || g.decade === '1990s'],
        ['modern_2010_2020', 'Nombra un videojuego lanzado desde 2010', 'Décadas 2010s–2020s', (g) => g.decade === '2010s' || g.decade === '2020s'],
      ];
      return specs
        .map(([key, prompt, hint, fn]) =>
          makeQuestion({
            templateId: 'vg_genre',
            configKey: `vg_genre:${key}`,
            category: 'videojuegos',
            prompt,
            constraintHint: hint,
            rawItems: VIDEOGAMES.filter(fn),
            sourceSummary: 'Catálogo estructurado de videojuegos',
          }),
        )
        .filter((x): x is RarisimoQuestionRecord => x !== null);
    },
  },

  // ===================== DEPORTES =====================
  {
    id: 'spt_tag',
    category: 'deportes',
    description: 'Deportes por característica o categoría olímpica',
    generate: () => {
      const specs: [string, string, string, (s: (typeof SPORTS)[number]) => boolean][] = [
        ['olympic', 'Nombra un deporte olímpico', 'Incluido en Juegos Olímpicos', (s) => s.olympic],
        ['pelota', 'Nombra un deporte que se juegue con pelota o balón', 'Usa pelota o balón', (s) => s.tags.includes('pelota')],
        ['agua', 'Nombra un deporte acuático', 'Se practica en el agua', (s) => s.tags.includes('agua')],
        ['invierno', 'Nombra un deporte de invierno', 'Sobre nieve o hielo', (s) => s.tags.includes('invierno')],
        ['combate', 'Nombra un deporte de combate o arte marcial', 'Modalidad de combate', (s) => s.tags.includes('combate')],
        ['equipo', 'Nombra un deporte de equipo', 'Múltiples jugadores por equipo', (s) => s.tags.includes('equipo')],
        ['individual', 'Nombra un deporte individual', 'Competición individual', (s) => s.tags.includes('individual')],
        ['interior', 'Nombra un deporte que se practique en interior', 'Pista o pabellón cubierto', (s) => s.tags.includes('interior')],
        ['non_olympic', 'Nombra un deporte que no sea olímpico actualmente', 'Fuera del programa olímpico', (s) => !s.olympic],
      ];
      return specs
        .map(([key, prompt, hint, fn]) =>
          makeQuestion({
            templateId: 'spt_tag',
            configKey: `spt_tag:${key}`,
            category: 'deportes',
            prompt,
            constraintHint: hint,
            rawItems: SPORTS.filter(fn),
            sourceSummary: 'Catálogo de disciplinas deportivas y programa olímpico',
          }),
        )
        .filter((x): x is RarisimoQuestionRecord => x !== null);
    },
  },
  {
    id: 'spt_letter',
    category: 'deportes',
    description: 'Deportes por letra inicial',
    generate: () => {
      const out: RarisimoQuestionRecord[] = [];
      for (const letter of ['B', 'C', 'E', 'P', 'S']) {
        const q = makeQuestion({
          templateId: 'spt_letter',
          configKey: `spt_letter:${letter}`,
          category: 'deportes',
          prompt: `Nombra un deporte que empiece por la letra ${letter}`,
          constraintHint: `Empieza por la letra ${letter}`,
          rawItems: SPORTS.filter((s) => getCanonicalLetter(s.label) === letter),
          sourceSummary: 'Catálogo de deportes en español',
        });
        if (q) out.push(q);
      }
      return out;
    },
  },

  // ===================== CIENCIA =====================
  {
    id: 'sci_element_group',
    category: 'ciencia',
    description: 'Los 118 elementos de la tabla periódica (universo completo IUPAC)',
    generate: () => {
      const specs: [string, string, string, (e: (typeof ALL_CHEMICAL_ELEMENTS)[number]) => boolean][] = [
        ['all', 'Nombra un elemento químico de la tabla periódica', 'Cualquiera de los 118 elementos IUPAC', () => true],
        ['metal', 'Nombra un elemento químico metálico', 'Tabla periódica · metales', (e) => e.group === 'metal' || e.group === 'alcalino'],
        ['gas_noble', 'Nombra un gas noble de la tabla periódica', 'Grupo 18 (incl. oganesón)', (e) => e.group === 'gas-noble'],
        ['no_metal_gas', 'Nombra un elemento químico que sea gas a temperatura ambiente', 'Estado gaseoso a 25 °C', (e) => e.stateAtRoomTemp === 'gas'],
        ['halogeno_metaloide', 'Nombra un halógeno o metaloide de la tabla periódica', 'Grupo 17 o metaloides', (e) => e.group === 'halogeno' || e.group === 'metaloide'],
        ['light_el', 'Nombra un elemento químico con número atómico menor que 20', 'Z < 20', (e) => e.atomicNumber < 20],
        ['heavy_el', 'Nombra un elemento químico con número atómico mayor que 30', 'Z > 30', (e) => e.atomicNumber > 30],
        ['mid_el', 'Nombra un elemento químico con número atómico entre 15 y 60', '15 ≤ Z ≤ 60', (e) => e.atomicNumber >= 15 && e.atomicNumber <= 60],
        ['superheavy', 'Nombra un elemento químico con número atómico mayor que 80', 'Z > 80', (e) => e.atomicNumber > 80],
      ];
      return specs
        .map(([key, prompt, hint, fn]) =>
          makeQuestion({
            templateId: 'sci_element_group',
            configKey: `sci_element_group:${key}`,
            category: 'ciencia',
            prompt,
            constraintHint: hint,
            rawItems: ALL_CHEMICAL_ELEMENTS.filter(fn),
            sourceSummary: 'Tabla periódica completa estándar (118 elementos IUPAC)',
            isCompleteUniverse: true,
          }),
        )
        .filter((x): x is RarisimoQuestionRecord => x !== null);
    },
  },
  {
    id: 'sci_element_letter',
    category: 'ciencia',
    description: 'Elementos químicos por letra inicial (tabla completa de 118)',
    generate: () => {
      const out: RarisimoQuestionRecord[] = [];
      for (const letter of ['A', 'B', 'C', 'E', 'F', 'L', 'M', 'N', 'O', 'P', 'R', 'S', 'T']) {
        const q = makeQuestion({
          templateId: 'sci_element_letter',
          configKey: `sci_element_letter:${letter}`,
          category: 'ciencia',
          prompt: `Nombra un elemento químico que empiece por ${letter}`,
          constraintHint: `Empieza por la letra ${letter}`,
          rawItems: ALL_CHEMICAL_ELEMENTS.filter((e) => getCanonicalLetter(e.label) === letter),
          sourceSummary: 'Tabla periódica completa estándar (118 elementos IUPAC)',
          isCompleteUniverse: true,
        });
        if (q) out.push(q);
      }
      return out;
    },
  },
  {
    id: 'sci_space',
    category: 'ciencia',
    description: 'Cuerpos celestes (planetas, lunas, estrellas)',
    generate: () => {
      const specs: [string, string, string, (s: (typeof SPACE_OBJECTS)[number]) => boolean][] = [
        ['planetas', 'Nombra un planeta o planeta enano del Sistema Solar', 'Planetas y planetas enanos', (s) => s.kind === 'planeta' || s.kind === 'planeta-enano'],
        ['lunas', 'Nombra un satélite natural (luna) del Sistema Solar', 'Lunas planetarias', (s) => s.kind === 'luna'],
        ['estrellas', 'Nombra una estrella real del universo', 'Estrella real', (s) => s.kind === 'estrella'],
        ['celestes_all', 'Nombra un cuerpo celeste natural (planeta, luna o estrella)', 'Astronomía · Sistema Solar o estrellas', () => true],
      ];
      return specs
        .map(([key, prompt, hint, fn]) =>
          makeQuestion({
            templateId: 'sci_space',
            configKey: `sci_space:${key}`,
            category: 'ciencia',
            prompt,
            constraintHint: hint,
            rawItems: SPACE_OBJECTS.filter(fn),
            sourceSummary: 'Catálogo astronómico básico (UAI)',
          }),
        )
        .filter((x): x is RarisimoQuestionRecord => x !== null);
    },
  },
  {
    id: 'sci_anatomy',
    category: 'ciencia',
    description: 'Anatomía humana: órganos y huesos',
    generate: () => {
      const specs: [string, string, string, (b: (typeof BODY_PARTS)[number]) => boolean][] = [
        ['organos', 'Nombra un órgano o glándula del cuerpo humano', 'Anatomía · órganos', (b) => b.kind === 'organo'],
        ['huesos', 'Nombra un hueso del cuerpo humano', 'Anatomía · sistema óseo', (b) => b.kind === 'hueso'],
        ['tronco', 'Nombra un órgano o hueso del tronco humano', 'Región: tronco o tórax', (b) => b.region === 'tronco'],
        ['cabeza', 'Nombra un hueso u órgano de la cabeza o cuello', 'Región: cabeza y cuello', (b) => b.region === 'cabeza'],
      ];
      return specs
        .map(([key, prompt, hint, fn]) =>
          makeQuestion({
            templateId: 'sci_anatomy',
            configKey: `sci_anatomy:${key}`,
            category: 'ciencia',
            prompt,
            constraintHint: hint,
            rawItems: BODY_PARTS.filter(fn),
            sourceSummary: 'Terminología anatómica humana estándar',
          }),
        )
        .filter((x): x is RarisimoQuestionRecord => x !== null);
    },
  },

  // ===================== TECNOLOGÍA =====================
  {
    id: 'tec_kind',
    category: 'tecnologia',
    description: 'Dispositivos, inventos y conceptos digitales',
    generate: () => {
      const specs: [string, string, string, (t: (typeof TECH_ITEMS)[number]) => boolean][] = [
        ['dispositivo', 'Nombra un dispositivo tecnológico o electrónico', 'Hardware o gadget', (t) => t.kind === 'dispositivo'],
        ['invento', 'Nombra un invento importante de la historia', 'Invención científica o práctica', (t) => t.kind === 'invento'],
        ['digital', 'Nombra un concepto o término de informática e internet', 'Mundo digital y redes', (t) => t.kind === 'concepto-digital'],
        ['all', 'Nombra un dispositivo, invento o tecnología clave', 'Ciencia aplicada y tecnología', () => true],
      ];
      return specs
        .map(([key, prompt, hint, fn]) =>
          makeQuestion({
            templateId: 'tec_kind',
            configKey: `tec_kind:${key}`,
            category: 'tecnologia',
            prompt,
            constraintHint: hint,
            rawItems: TECH_ITEMS.filter(fn),
            sourceSummary: 'Catálogo de inventos, dispositivos y conceptos digitales',
          }),
        )
        .filter((x): x is RarisimoQuestionRecord => x !== null);
    },
  },
  {
    id: 'tec_letter',
    category: 'tecnologia',
    description: 'Términos tecnológicos por letra inicial',
    generate: () => {
      const out: RarisimoQuestionRecord[] = [];
      for (const letter of ['B', 'C', 'P', 'R', 'T']) {
        const q = makeQuestion({
          templateId: 'tec_letter',
          configKey: `tec_letter:${letter}`,
          category: 'tecnologia',
          prompt: `Nombra un invento o dispositivo tecnológico que empiece por ${letter}`,
          constraintHint: `Empieza por la letra ${letter}`,
          rawItems: TECH_ITEMS.filter((t) => getCanonicalLetter(t.label) === letter),
          sourceSummary: 'Catálogo de tecnología',
        });
        if (q) out.push(q);
      }
      return out;
    },
  },
  {
    id: 'tec_programming_languages',
    category: 'tecnologia',
    description: 'Lenguajes de programación por paradigma o época',
    generate: () => {
      const specs: [string, string, string, (p: (typeof PROGRAMMING_LANGUAGES)[number]) => boolean][] = [
        ['all', 'Nombra un lenguaje de programación', 'Cualquier paradigma o época', () => true],
        ['sistemas', 'Nombra un lenguaje de programación usado en sistemas', 'Sistemas / alto rendimiento', (p) => p.paradigm === 'sistemas'],
        ['pre1990', 'Nombra un lenguaje de programación creado antes de 1990', 'Clásico · anterior a 1990', (p) => p.era === 'pre-1990'],
        ['1990s', 'Nombra un lenguaje de programación nacido en los años 90', 'Década de 1990', (p) => p.era === '1990s'],
        ['modern', 'Nombra un lenguaje de programación nacido desde el año 2000', 'Años 2000 en adelante', (p) => p.era === '2000s' || p.era === '2010s-plus'],
      ];
      return specs
        .map(([key, prompt, hint, fn]) =>
          makeQuestion({
            templateId: 'tec_programming_languages',
            configKey: `tec_programming_languages:${key}`,
            category: 'tecnologia',
            prompt,
            constraintHint: hint,
            rawItems: PROGRAMMING_LANGUAGES.filter(fn),
            sourceSummary: 'Catálogo de lenguajes de programación por paradigma y década',
          }),
        )
        .filter((x): x is RarisimoQuestionRecord => x !== null);
    },
  },

  // ===================== COMIDA =====================
  {
    id: 'foo_kind',
    category: 'comida',
    description: 'Frutas, verduras y platos del mundo',
    generate: () => {
      const specs: [string, string, string, (f: (typeof FOODS)[number]) => boolean][] = [
        ['fruta', 'Nombra una fruta comestible que crezca en un árbol, arbusto o planta', 'Cualquier fruta comestible', (f) => f.kind === 'fruta'],
        ['fruta_america', 'Nombra una fruta originaria de América', 'Origen: América', (f) => f.kind === 'fruta' && f.origin === 'america'],
        ['fruta_asia', 'Nombra una fruta originaria de Asia', 'Origen: Asia', (f) => f.kind === 'fruta' && f.origin === 'asia'],
        ['verdura', 'Nombra una verdura u hortaliza', 'Verdura o tubérculo', (f) => f.kind === 'verdura'],
        ['plato_europa', 'Nombra un plato tradicional de Europa', 'Gastronomía europea', (f) => f.kind === 'plato' && f.origin === 'europa'],
        ['plato_america', 'Nombra un plato tradicional de América', 'Gastronomía americana', (f) => f.kind === 'plato' && f.origin === 'america'],
        ['plato_asia', 'Nombra un plato tradicional de Asia', 'Gastronomía asiática', (f) => f.kind === 'plato' && f.origin === 'asia'],
        ['plato_salado', 'Nombra un plato salado internacional', 'Plato típico del mundo', (f) => f.kind === 'plato' && f.flavor === 'salado'],
      ];
      return specs
        .map(([key, prompt, hint, fn]) =>
          makeQuestion({
            templateId: 'foo_kind',
            configKey: `foo_kind:${key}`,
            category: 'comida',
            prompt,
            constraintHint: hint,
            rawItems: FOODS.filter(fn),
            sourceSummary: 'Catálogo gastronómico internacional con sinónimos España/LatAm',
          }),
        )
        .filter((x): x is RarisimoQuestionRecord => x !== null);
    },
  },
  {
    id: 'foo_letter',
    category: 'comida',
    description: 'Alimentos y platos por letra inicial',
    generate: () => {
      const out: RarisimoQuestionRecord[] = [];
      for (const letter of ['C', 'G', 'M', 'P', 'R', 'T']) {
        const q = makeQuestion({
          templateId: 'foo_letter',
          configKey: `foo_letter:${letter}`,
          category: 'comida',
          prompt: `Nombra una fruta, verdura o plato que empiece por ${letter}`,
          constraintHint: `Empieza por la letra ${letter}`,
          rawItems: FOODS.filter((f) => getCanonicalLetter(f.label) === letter),
          sourceSummary: 'Catálogo gastronómico en español',
        });
        if (q) out.push(q);
      }
      return out;
    },
  },

  // ===================== CULTURA =====================
  {
    id: 'cul_languages',
    category: 'cultura',
    description: 'Idiomas del mundo por región',
    generate: () => {
      const specs: [string, string, string, (l: (typeof CULTURE_LANGUAGES)[number]) => boolean][] = [
        ['all', 'Nombra un idioma real hablado en Europa o Asia', 'Lengua viva', () => true],
        ['europa', 'Nombra un idioma hablado tradicionalmente en Europa', 'Lengua europea', (l) => l.region === 'europa'],
        ['asia', 'Nombra un idioma hablado tradicionalmente en Asia', 'Lengua asiática', (l) => l.region === 'asia'],
      ];
      return specs
        .map(([key, prompt, hint, fn]) =>
          makeQuestion({
            templateId: 'cul_languages',
            configKey: `cul_languages:${key}`,
            category: 'cultura',
            prompt,
            constraintHint: hint,
            rawItems: CULTURE_LANGUAGES.filter(fn),
            sourceSummary: 'Catálogo de lenguas del mundo',
          }),
        )
        .filter((x): x is RarisimoQuestionRecord => x !== null);
    },
  },
  {
    id: 'cul_landmarks',
    category: 'cultura',
    description: 'Monumentos y maravillas arquitectónicas por continente',
    generate: () => {
      const specs: [string, string, string, (l: (typeof LANDMARKS)[number]) => boolean][] = [
        ['europa', 'Nombra un monumento histórico de Europa', 'Patrimonio europeo', (l) => l.continent === 'europa'],
        ['america', 'Nombra un monumento o lugar emblemático de América', 'Patrimonio americano', (l) => l.continent === 'america'],
        ['asia', 'Nombra un monumento histórico de Asia', 'Patrimonio asiático', (l) => l.continent === 'asia'],
        ['all', 'Nombra un monumento histórico del mundo', 'Arquitectura y patrimonio', () => true],
      ];
      return specs
        .map(([key, prompt, hint, fn]) =>
          makeQuestion({
            templateId: 'cul_landmarks',
            configKey: `cul_landmarks:${key}`,
            category: 'cultura',
            prompt,
            constraintHint: hint,
            rawItems: LANDMARKS.filter(fn),
            sourceSummary: 'Monumentos y sitios históricos de referencia internacional',
          }),
        )
        .filter((x): x is RarisimoQuestionRecord => x !== null);
    },
  },
  {
    id: 'cul_mythology',
    category: 'cultura',
    description: 'Criaturas mitológicas del mundo',
    generate: () => {
      const specs: [string, string, string, (m: (typeof MYTH_CREATURES)[number]) => boolean][] = [
        ['griega', 'Nombra una criatura de la mitología griega', 'Mitología griega', (m) => m.mythology === 'griega'],
        ['all', 'Nombra una criatura mitológica de cualquier cultura', 'Ser mitológico', () => true],
      ];
      return specs
        .map(([key, prompt, hint, fn]) =>
          makeQuestion({
            templateId: 'cul_mythology',
            configKey: `cul_mythology:${key}`,
            category: 'cultura',
            prompt,
            constraintHint: hint,
            rawItems: MYTH_CREATURES.filter(fn),
            sourceSummary: 'Compendio de mitología comparada',
          }),
        )
        .filter((x): x is RarisimoQuestionRecord => x !== null);
    },
  },

  // ===================== CONOCIMIENTO GENERAL =====================
  {
    id: 'gen_object_property',
    category: 'conocimiento-general',
    description: 'Objetos cotidianos por habitación, material o forma',
    generate: () => {
      const specs: [string, string, string, (o: (typeof EVERYDAY_OBJECTS)[number]) => boolean][] = [
        ['cocina', 'Nombra un objeto que suele haber en una cocina', 'Habitación: cocina', (o) => o.room === 'cocina'],
        ['oficina', 'Nombra un objeto de oficina o escritorio', 'Habitación: oficina / estudio', (o) => o.room === 'oficina'],
        ['metal', 'Nombra un objeto cotidiano hecho principalmente de metal', 'Material: metal', (o) => o.material === 'metal'],
        ['vidrio', 'Nombra un objeto cotidiano hecho de vidrio o cristal', 'Material: vidrio', (o) => o.material === 'vidrio'],
        ['circular', 'Nombra un objeto cotidiano que sea redondo o circular', 'Forma circular', (o) => !!o.circular],
        ['transparent', 'Nombra un objeto cotidiano transparente', 'Deja pasar la luz', (o) => !!o.transparent],
        ['plastico', 'Nombra un objeto cotidiano que suele ser de plástico', 'Material: plástico', (o) => o.material === 'plastico'],
      ];
      return specs
        .map(([key, prompt, hint, fn]) =>
          makeQuestion({
            templateId: 'gen_object_property',
            configKey: `gen_object_property:${key}`,
            category: 'conocimiento-general',
            prompt,
            constraintHint: hint,
            rawItems: EVERYDAY_OBJECTS.filter(fn),
            sourceSummary: 'Catálogo de objetos cotidianos con propiedades verificadas',
          }),
        )
        .filter((x): x is RarisimoQuestionRecord => x !== null);
    },
  },
  {
    id: 'gen_object_letter',
    category: 'conocimiento-general',
    description: 'Objetos cotidianos por letra inicial',
    generate: () => {
      const out: RarisimoQuestionRecord[] = [];
      for (const letter of ['B', 'C', 'P', 'R', 'T']) {
        const q = makeQuestion({
          templateId: 'gen_object_letter',
          configKey: `gen_object_letter:${letter}`,
          category: 'conocimiento-general',
          prompt: `Nombra un objeto cotidiano que empiece por ${letter}`,
          constraintHint: `Empieza por la letra ${letter}`,
          rawItems: EVERYDAY_OBJECTS.filter((o) => getCanonicalLetter(o.label) === letter),
          sourceSummary: 'Catálogo de objetos cotidianos en español',
        });
        if (q) out.push(q);
      }
      return out;
    },
  },

  // ===================== RARÍSIMO 4.0: AMPLIOS UNIVERSOS Y NUEVAS CATEGORÍAS =====================
  {
    id: 'vg_any',
    category: 'videojuegos',
    description: 'Cualquier videojuego real',
    generate: () => {
      const q = makeQuestion({
        templateId: 'vg_any',
        configKey: 'vg_any:all',
        category: 'videojuegos',
        prompt: 'Nombra cualquier videojuego real',
        constraintHint: 'Título oficial de videojuego',
        rawItems: VIDEOGAMES,
        sourceSummary: 'Amplio catálogo de videojuegos clásicos y modernos',
      });
      return q ? [q] : [];
    },
  },
  {
    id: 'geo_any_country',
    category: 'geografia',
    description: 'Cualquier país del mundo',
    generate: () => {
      const q = makeQuestion({
        templateId: 'geo_any_country',
        configKey: 'geo_any_country:all',
        category: 'geografia',
        prompt: 'Nombra cualquier país del mundo',
        constraintHint: 'Estado soberano actual',
        rawItems: GEO_COUNTRIES,
        sourceSummary: 'Países reconocidos internacionalmente',
      });
      return q ? [q] : [];
    },
  },
  {
    id: 'ani_any',
    category: 'animales-naturaleza',
    description: 'Cualquier animal real',
    generate: () => {
      const q = makeQuestion({
        templateId: 'ani_any',
        configKey: 'ani_any:all',
        category: 'animales-naturaleza',
        prompt: 'Nombra cualquier animal real',
        constraintHint: 'Especie o grupo animal existente',
        rawItems: [...ANIMALS, ...FLIGHTLESS_BIRDS],
        sourceSummary: 'Taxonomía animal general',
      });
      return q ? [q] : [];
    },
  },
  {
    id: 'geo_landforms',
    category: 'geografia',
    description: 'Montañas, volcanes y cordilleras famosas',
    generate: () => {
      const specs: [string, string, string, (l: (typeof GEO_LANDFORMS)[number]) => boolean][] = [
        ['montana', 'Nombra una montaña o pico real del mundo', 'Relieve montañoso', (l) => l.kind === 'montana' || l.kind === 'volcan'],
        ['volcan', 'Nombra un volcán real del planeta', 'Volcán real', (l) => l.kind === 'volcan'],
        ['cordillera', 'Nombra una cordillera del mundo', 'Sistema montañoso', (l) => l.kind === 'cordillera'],
        ['europa', 'Nombra una montaña, volcán o cordillera de Europa', 'Relieve europeo', (l) => l.continent === 'europa'],
      ];
      return specs
        .map(([key, prompt, hint, fn]) =>
          makeQuestion({
            templateId: 'geo_landforms',
            configKey: `geo_landforms:${key}`,
            category: 'geografia',
            prompt,
            constraintHint: hint,
            rawItems: GEO_LANDFORMS.filter(fn),
            sourceSummary: 'Geografía física mundial',
          }),
        )
        .filter((x): x is RarisimoQuestionRecord => x !== null);
    },
  },
  {
    id: 'geo_water_bodies',
    category: 'geografia',
    description: 'Mares y océanos del planeta',
    generate: () => {
      const specs: [string, string, string, (w: (typeof GEO_WATER_BODIES)[number]) => boolean][] = [
        ['mar', 'Nombra un mar del planeta', 'No incluye ríos ni lagos', (w) => w.kind === 'mar'],
        ['all', 'Nombra un mar u océano de la Tierra', 'Masa de agua salada', () => true],
      ];
      return specs
        .map(([key, prompt, hint, fn]) =>
          makeQuestion({
            templateId: 'geo_water_bodies',
            configKey: `geo_water_bodies:${key}`,
            category: 'geografia',
            prompt,
            constraintHint: hint,
            rawItems: GEO_WATER_BODIES.filter(fn),
            sourceSummary: 'Océanos y mares de referencia mundial',
          }),
        )
        .filter((x): x is RarisimoQuestionRecord => x !== null);
    },
  },
  {
    id: 'geo_islands',
    category: 'geografia',
    description: 'Islas del mundo',
    generate: () => {
      const specs: [string, string, string, (i: (typeof GEO_ISLANDS)[number]) => boolean][] = [
        ['europa', 'Nombra una isla de Europa', 'Geografía insular europea', (i) => i.region === 'europa'],
        ['all', 'Nombra una isla real del planeta', 'Isla o archipiélago', () => true],
      ];
      return specs
        .map(([key, prompt, hint, fn]) =>
          makeQuestion({
            templateId: 'geo_islands',
            configKey: `geo_islands:${key}`,
            category: 'geografia',
            prompt,
            constraintHint: hint,
            rawItems: GEO_ISLANDS.filter(fn),
            sourceSummary: 'Atlas insular internacional',
          }),
        )
        .filter((x): x is RarisimoQuestionRecord => x !== null);
    },
  },
  {
    id: 'nat_plants_trees',
    category: 'animales-naturaleza',
    description: 'Árboles, flores y plantas reales',
    generate: () => {
      const specs: [string, string, string, (p: (typeof PLANTS_AND_TREES)[number]) => boolean][] = [
        ['arbol', 'Nombra un tipo de árbol', 'Especie arbórea', (p) => p.kind === 'arbol'],
        ['flor', 'Nombra una flor real', 'Especie floral', (p) => p.kind === 'flor'],
        ['all', 'Nombra un árbol, flor o planta real', 'Reino vegetal', () => true],
      ];
      return specs
        .map(([key, prompt, hint, fn]) =>
          makeQuestion({
            templateId: 'nat_plants_trees',
            configKey: `nat_plants_trees:${key}`,
            category: 'animales-naturaleza',
            prompt,
            constraintHint: hint,
            rawItems: PLANTS_AND_TREES.filter(fn),
            sourceSummary: 'Botánica general en español',
          }),
        )
        .filter((x): x is RarisimoQuestionRecord => x !== null);
    },
  },
  {
    id: 'lit_works',
    category: 'literatura',
    description: 'Libros y novelas famosas por origen o género',
    generate: () => {
      const specs: [string, string, string, (w: (typeof LITERATURE_WORKS)[number]) => boolean][] = [
        ['all', 'Nombra un libro o novela publicada', 'Obra literaria real', () => true],
        ['hispano', 'Nombra un libro escrito originalmente en español', 'Literatura hispana', (w) => w.origin === 'hispano'],
        ['clasico', 'Nombra un clásico de la literatura universal', 'Obra clásica', (w) => w.genre === 'clasico'],
        ['fantasia_scifi', 'Nombra un libro de fantasía o ciencia ficción', 'Fantasía o Sci-Fi', (w) => w.genre === 'fantasia' || w.genre === 'scifi'],
      ];
      return specs
        .map(([key, prompt, hint, fn]) =>
          makeQuestion({
            templateId: 'lit_works',
            configKey: `lit_works:${key}`,
            category: 'literatura',
            prompt,
            constraintHint: hint,
            rawItems: LITERATURE_WORKS.filter(fn),
            sourceSummary: 'Literatura universal e hispanoamericana',
          }),
        )
        .filter((x): x is RarisimoQuestionRecord => x !== null);
    },
  },
  {
    id: 'lit_authors',
    category: 'literatura',
    description: 'Escritores y escritoras célebres',
    generate: () => {
      const specs: [string, string, string, (a: (typeof LITERATURE_AUTHORS)[number]) => boolean][] = [
        ['all', 'Nombra un escritor o escritora publicada', 'Autor/a de literatura', () => true],
        ['hispano', 'Nombra un escritor o escritora en lengua española', 'Autores hispanos', (a) => a.region === 'hispano'],
        ['anglo', 'Nombra un escritor o escritora en lengua inglesa', 'Autores anglófonos', (a) => a.region === 'anglo'],
      ];
      return specs
        .map(([key, prompt, hint, fn]) =>
          makeQuestion({
            templateId: 'lit_authors',
            configKey: `lit_authors:${key}`,
            category: 'literatura',
            prompt,
            constraintHint: hint,
            rawItems: LITERATURE_AUTHORS.filter(fn),
            sourceSummary: 'Autores y autoras de referencia',
          }),
        )
        .filter((x): x is RarisimoQuestionRecord => x !== null);
    },
  },
  {
    id: 'art_works',
    category: 'arte',
    description: 'Pinturas y esculturas icónicas',
    generate: () => {
      const specs: [string, string, string, (w: (typeof ART_WORKS)[number]) => boolean][] = [
        ['pintura', 'Nombra una pintura o cuadro de la historia del arte', 'Obra pictórica', (w) => w.medium === 'pintura'],
        ['escultura', 'Nombra una escultura célebre', 'Obra escultórica', (w) => w.medium === 'escultura'],
        ['espana', 'Nombra una obra de arte española', 'Arte español', (w) => w.region === 'espana'],
        ['all', 'Nombra una pintura o escultura de la historia del arte', 'Bellas artes', () => true],
      ];
      return specs
        .map(([key, prompt, hint, fn]) =>
          makeQuestion({
            templateId: 'art_works',
            configKey: `art_works:${key}`,
            category: 'arte',
            prompt,
            constraintHint: hint,
            rawItems: ART_WORKS.filter(fn),
            sourceSummary: 'Historia del arte mundial',
          }),
        )
        .filter((x): x is RarisimoQuestionRecord => x !== null);
    },
  },
  {
    id: 'art_painters_era',
    category: 'arte',
    description: 'Grandes pintores de la historia',
    generate: () => {
      const q = makeQuestion({
        templateId: 'art_painters_era',
        configKey: 'art_painters_era:all',
        category: 'arte',
        prompt: 'Nombra un pintor o pintora célebre de cualquier época',
        constraintHint: 'Historia de la pintura',
        rawItems: PAINTERS,
        sourceSummary: 'Pintores universales',
      });
      return q ? [q] : [];
    },
  },
  {
    id: 'myt_deities',
    category: 'mitologia',
    description: 'Dioses y diosas de distintas mitologías',
    generate: () => {
      const specs: [string, string, string, (d: (typeof MYTH_DEITIES)[number]) => boolean][] = [
        ['griega', 'Nombra un dios o diosa de la mitología griega', 'Panteón griego', (d) => d.pantheon === 'griega'],
        ['nordica_egipcia', 'Nombra un dios de la mitología nórdica o egipcia', 'Nórdica o egipcia', (d) => d.pantheon === 'nordica' || d.pantheon === 'egipcia'],
        ['all', 'Nombra un dios o diosa de cualquier mitología', 'Deidad mitológica', () => true],
      ];
      return specs
        .map(([key, prompt, hint, fn]) =>
          makeQuestion({
            templateId: 'myt_deities',
            configKey: `myt_deities:${key}`,
            category: 'mitologia',
            prompt,
            constraintHint: hint,
            rawItems: MYTH_DEITIES.filter(fn),
            sourceSummary: 'Mitología comparada clásica',
          }),
        )
        .filter((x): x is RarisimoQuestionRecord => x !== null);
    },
  },
  {
    id: 'myt_creatures',
    category: 'mitologia',
    description: 'Criaturas y monstruos mitológicos',
    generate: () => {
      const q = makeQuestion({
        templateId: 'myt_creatures',
        configKey: 'myt_creatures:all',
        category: 'mitologia',
        prompt: 'Nombra una criatura o monstruo de la mitología',
        constraintHint: 'Ser fantástico tradicional',
        rawItems: MYTH_CREATURES,
        sourceSummary: 'Bestiario mitológico mundial',
      });
      return q ? [q] : [];
    },
  },
  // ---- RARÍSIMO 6.0 Expanded Templates ----
  {
    id: 'prof_all',
    category: 'conocimiento-general',
    description: 'Profesiones y oficios del mundo',
    generate: () => {
      const q = makeQuestion({
        templateId: 'prof_all',
        configKey: 'prof_all:all',
        category: 'conocimiento-general',
        prompt: 'Nombra una profesión u oficio real',
        constraintHint: 'Cualquier profesión u oficio reconocido',
        rawItems: PROFESSIONS,
        sourceSummary: 'Clasificación de oficios y profesiones',
      });
      return q ? [q] : [];
    },
  },
  {
    id: 'prof_sector',
    category: 'conocimiento-general',
    description: 'Profesiones por sector',
    generate: () => {
      const specs: [string, string, string, (p: (typeof PROFESSIONS)[number]) => boolean][] = [
        ['ciencia_salud', 'Nombra una profesión de ciencia o salud', 'Ámbito científico o sanitario', (p) => p.sector === 'ciencia' || p.sector === 'salud'],
        ['tecnica_arte', 'Nombra un oficio técnico, artesanal o artístico', 'Técnica, artesanía o arte', (p) => p.sector === 'tecnica' || p.sector === 'arte'],
      ];
      return specs
        .map(([key, prompt, hint, fn]) =>
          makeQuestion({
            templateId: 'prof_sector',
            configKey: `prof_sector:${key}`,
            category: 'conocimiento-general',
            prompt,
            constraintHint: hint,
            rawItems: PROFESSIONS.filter(fn),
            sourceSummary: 'Profesiones por especialidad',
          }),
        )
        .filter((x): x is RarisimoQuestionRecord => x !== null);
    },
  },
  {
    id: 'veh_all',
    category: 'tecnologia',
    description: 'Vehículos y medios de transporte',
    generate: () => {
      const q = makeQuestion({
        templateId: 'veh_all',
        configKey: 'veh_all:all',
        category: 'tecnologia',
        prompt: 'Nombra un vehículo o medio de transporte',
        constraintHint: 'Terrestre, acuático, aéreo o espacial',
        rawItems: VEHICLES,
        sourceSummary: 'Transporte e ingeniería moderna',
      });
      return q ? [q] : [];
    },
  },
  {
    id: 'veh_medium',
    category: 'tecnologia',
    description: 'Vehículos por medio de desplazamiento',
    generate: () => {
      const specs: [string, string, string, (v: (typeof VEHICLES)[number]) => boolean][] = [
        ['tierra', 'Nombra un vehículo terrestre', 'Circula por tierra o raíles', (v) => v.medium === 'tierra'],
        ['agua', 'Nombra una embarcación o vehículo acuático', 'Navega por agua o bajo ella', (v) => v.medium === 'agua'],
        ['aire_espacio', 'Nombra una aeronave o vehículo aéreo/espacial', 'Vuela por aire o espacio', (v) => v.medium === 'aire' || v.medium === 'espacio'],
      ];
      return specs
        .map(([key, prompt, hint, fn]) =>
          makeQuestion({
            templateId: 'veh_medium',
            configKey: `veh_medium:${key}`,
            category: 'tecnologia',
            prompt,
            constraintHint: hint,
            rawItems: VEHICLES.filter(fn),
            sourceSummary: 'Medios de transporte por entorno',
          }),
        )
        .filter((x): x is RarisimoQuestionRecord => x !== null);
    },
  },
  {
    id: 'tools_all',
    category: 'conocimiento-general',
    description: 'Herramientas de taller y bricolaje',
    generate: () => {
      const q = makeQuestion({
        templateId: 'tools_all',
        configKey: 'tools_all:all',
        category: 'conocimiento-general',
        prompt: 'Nombra una herramienta manual o eléctrica',
        constraintHint: 'Herramienta de taller, carpintería u obra',
        rawItems: TOOLS,
        sourceSummary: 'Herramientas y bricolaje',
      });
      return q ? [q] : [];
    },
  },
  {
    id: 'insects_all',
    category: 'animales-naturaleza',
    description: 'Insectos y artrópodos reales',
    generate: () => {
      const q = makeQuestion({
        templateId: 'insects_all',
        configKey: 'insects_all:all',
        category: 'animales-naturaleza',
        prompt: 'Nombra un insecto o artrópodo real',
        constraintHint: 'Insectos, arácnidos y bichos reales',
        rawItems: INSECTS,
        sourceSummary: 'Entomología general en español',
      });
      return q ? [q] : [];
    },
  },
  {
    id: 'desserts_all',
    category: 'comida',
    description: 'Postres y dulces del mundo',
    generate: () => {
      const q = makeQuestion({
        templateId: 'desserts_all',
        configKey: 'desserts_all:all',
        category: 'comida',
        prompt: 'Nombra un postre o dulce de cualquier cocina',
        constraintHint: 'Repostería tradicional o internacional',
        rawItems: DESSERTS_AND_SWEETS,
        sourceSummary: 'Repostería y dulces internacionales',
      });
      return q ? [q] : [];
    },
  },
  {
    id: 'constellations_all',
    category: 'ciencia',
    description: 'Constelaciones astronómicas',
    generate: () => {
      const q = makeQuestion({
        templateId: 'constellations_all',
        configKey: 'constellations_all:all',
        category: 'ciencia',
        prompt: 'Nombra una constelación del cielo',
        constraintHint: 'Constelación astronómica oficial',
        rawItems: CONSTELLATIONS,
        sourceSummary: 'Catálogo astronómico de constelaciones',
        coverageNote: 'Acepta las 88 constelaciones astronómicas oficiales reconocidas internacionalmente.',
      });
      return q ? [q] : [];
    },
  },
  {
    id: 'dinosaurs_all',
    category: 'animales-naturaleza',
    description: 'Dinosaurios prehistóricos',
    generate: () => {
      const q = makeQuestion({
        templateId: 'dinosaurs_all',
        configKey: 'dinosaurs_all:all',
        category: 'animales-naturaleza',
        prompt: 'Nombra un dinosaurio real',
        constraintHint: 'Género de dinosaurio extinto real',
        rawItems: DINOSAURS,
        sourceSummary: 'Paleontología básica',
      });
      return q ? [q] : [];
    },
  },
  {
    id: 'clothing_all',
    category: 'cultura',
    description: 'Prendas de vestir y calzado',
    generate: () => {
      const q = makeQuestion({
        templateId: 'clothing_all',
        configKey: 'clothing_all:all',
        category: 'cultura',
        prompt: 'Nombra una prenda de vestir o calzado',
        constraintHint: 'Ropa, calzado o accesorio vestible',
        rawItems: CLOTHING_ITEMS,
        sourceSummary: 'Indumentaria cotidiana e histórica',
      });
      return q ? [q] : [];
    },
  },
  {
    id: 'board_games_all',
    category: 'cultura',
    description: 'Juegos de mesa clásicos y modernos',
    generate: () => {
      const q = makeQuestion({
        templateId: 'board_games_all',
        configKey: 'board_games_all:all',
        category: 'cultura',
        prompt: 'Nombra un juego de mesa',
        constraintHint: 'Clásico o moderno de tablero/cartas',
        rawItems: BOARD_GAMES,
        sourceSummary: 'Ludoteca internacional',
      });
      return q ? [q] : [];
    },
  },
  {
    id: 'spices_all',
    category: 'comida',
    description: 'Especias y hierbas aromáticas',
    generate: () => {
      const q = makeQuestion({
        templateId: 'spices_all',
        configKey: 'spices_all:all',
        category: 'comida',
        prompt: 'Nombra una especia o hierba aromática',
        constraintHint: 'Condimento natural para cocinar',
        rawItems: SPICES_AND_HERBS,
        sourceSummary: 'Gastronomía y especias del mundo',
      });
      return q ? [q] : [];
    },
  },
  {
    id: 'weather_all',
    category: 'ciencia',
    description: 'Fenómenos meteorológicos',
    generate: () => {
      const q = makeQuestion({
        templateId: 'weather_all',
        configKey: 'weather_all:all',
        category: 'ciencia',
        prompt: 'Nombra un fenómeno meteorológico',
        constraintHint: 'Evento atmosférico o climático real',
        rawItems: WEATHER_PHENOMENA,
        sourceSummary: 'Meteorología y climatología',
      });
      return q ? [q] : [];
    },
  },
  {
    id: 'prof_letter',
    category: 'conocimiento-general',
    description: 'Profesiones filtradas por letra inicial',
    generate: () => {
      const out: RarisimoQuestionRecord[] = [];
      for (const letter of ['A', 'C', 'E', 'F', 'P']) {
        const items = PROFESSIONS.filter((p) => getCanonicalLetter(p.label) === letter);
        const q = makeQuestion({
          templateId: 'prof_letter',
          configKey: `prof_letter:${letter}`,
          category: 'conocimiento-general',
          prompt: `Nombra una profesión u oficio que empiece por ${letter}`,
          constraintHint: `Empieza por la letra ${letter}`,
          rawItems: items,
          sourceSummary: 'Profesiones por inicial',
        });
        if (q) out.push(q);
      }
      return out;
    },
  },
  {
    id: 'veh_letter',
    category: 'tecnologia',
    description: 'Vehículos filtrados por letra inicial',
    generate: () => {
      const out: RarisimoQuestionRecord[] = [];
      for (const letter of ['A', 'B', 'C', 'G', 'T']) {
        const items = VEHICLES.filter((v) => getCanonicalLetter(v.label) === letter);
        const q = makeQuestion({
          templateId: 'veh_letter',
          configKey: `veh_letter:${letter}`,
          category: 'tecnologia',
          prompt: `Nombra un vehículo que empiece por ${letter}`,
          constraintHint: `Empieza por la letra ${letter}`,
          rawItems: items,
          sourceSummary: 'Vehículos por inicial',
        });
        if (q) out.push(q);
      }
      return out;
    },
  },
  {
    id: 'desserts_letter',
    category: 'comida',
    description: 'Postres filtrados por letra inicial',
    generate: () => {
      const out: RarisimoQuestionRecord[] = [];
      for (const letter of ['B', 'C', 'F', 'P', 'T']) {
        const items = DESSERTS_AND_SWEETS.filter((d) => getCanonicalLetter(d.label) === letter);
        const q = makeQuestion({
          templateId: 'desserts_letter',
          configKey: `desserts_letter:${letter}`,
          category: 'comida',
          prompt: `Nombra un postre o dulce que empiece por ${letter}`,
          constraintHint: `Empieza por la letra ${letter}`,
          rawItems: items,
          sourceSummary: 'Postres por inicial',
        });
        if (q) out.push(q);
      }
      return out;
    },
  },
  {
    id: 'constellations_letter',
    category: 'ciencia',
    description: 'Constelaciones por letra inicial',
    generate: () => {
      const out: RarisimoQuestionRecord[] = [];
      for (const letter of ['A', 'C', 'L', 'O', 'P']) {
        const items = CONSTELLATIONS.filter((c) => getCanonicalLetter(c.label) === letter);
        const q = makeQuestion({
          templateId: 'constellations_letter',
          configKey: `constellations_letter:${letter}`,
          category: 'ciencia',
          prompt: `Nombra una constelación que empiece por ${letter}`,
          constraintHint: `Empieza por la letra ${letter}`,
          rawItems: items,
          sourceSummary: 'Constelaciones por inicial',
          isCompleteUniverse: true,
        });
        if (q) out.push(q);
      }
      return out;
    },
  },
  // =========================================================================
  // RARÍSIMO 7.0 EXPANSION: 30+ NATURAL QUESTION FORMATS & NEW THEMES
  // =========================================================================
  {
    id: 'drinks_all',
    category: 'comida',
    description: 'Bebidas e infusiones del mundo',
    generate: () => {
      const q = makeQuestion({
        templateId: 'drinks_all',
        configKey: 'drinks_all:all',
        category: 'comida',
        prompt: '¿Qué bebida o infusión sin alcohol conoces?',
        constraintHint: 'Bebida real sin alcohol',
        rawItems: DRINKS.filter((d) => d.nonAlcoholic),
        sourceSummary: 'Bebidas e infusiones cotidianas del mundo',
      });
      return q ? [q] : [];
    },
  },
  {
    id: 'drinks_hot',
    category: 'comida',
    description: 'Bebidas calientes',
    generate: () => {
      const q = makeQuestion({
        templateId: 'drinks_hot',
        configKey: 'drinks_hot:hot',
        category: 'comida',
        prompt: 'Di una bebida que se suele tomar caliente',
        constraintHint: 'Infusión o bebida caliente habitual',
        rawItems: DRINKS.filter((d) => d.hot),
        sourceSummary: 'Bebidas calientes internacionales',
      });
      return q ? [q] : [];
    },
  },
  {
    id: 'cheeses_all',
    category: 'comida',
    description: 'Variedades de queso',
    generate: () => {
      const q = makeQuestion({
        templateId: 'cheeses_all',
        configKey: 'cheeses_all:all',
        category: 'comida',
        prompt: '¿Qué tipo de queso te viene a la cabeza?',
        constraintHint: 'Variedad real de queso',
        rawItems: CHEESES,
        sourceSummary: 'Quesos tradicionales de España y el mundo',
      });
      return q ? [q] : [];
    },
  },
  {
    id: 'cheeses_letter',
    category: 'comida',
    description: 'Quesos por letra inicial',
    generate: () => {
      const out: RarisimoQuestionRecord[] = [];
      for (const letter of ['C', 'M', 'P']) {
        const items = CHEESES.filter((c) => getCanonicalLetter(c.label) === letter);
        if (items.length < 4) continue;
        const q = makeQuestion({
          templateId: 'cheeses_letter',
          configKey: `cheeses_letter:${letter}`,
          category: 'comida',
          prompt: `Menciona un queso que empiece por la letra ${letter}`,
          constraintHint: `Empieza por la letra ${letter}`,
          rawItems: items,
          sourceSummary: 'Variedades de queso por inicial',
        });
        if (q) out.push(q);
      }
      return out;
    },
  },
  {
    id: 'breads_all',
    category: 'comida',
    description: 'Panes tradicionales',
    generate: () => {
      const q = makeQuestion({
        templateId: 'breads_all',
        configKey: 'breads_all:all',
        category: 'comida',
        prompt: 'Menciona un tipo de pan tradicional',
        constraintHint: 'Pan o masa típica de panadería',
        rawItems: BREADS,
        sourceSummary: 'Panadería internacional',
      });
      return q ? [q] : [];
    },
  },
  {
    id: 'dogs_all',
    category: 'animales-naturaleza',
    description: 'Razas de perro',
    generate: () => {
      const q = makeQuestion({
        templateId: 'dogs_all',
        configKey: 'dogs_all:all',
        category: 'animales-naturaleza',
        prompt: '¿Qué raza de perro conoces?',
        constraintHint: 'Raza canina reconocida',
        rawItems: DOG_BREEDS,
        sourceSummary: 'Razas caninas reconocidas',
      });
      return q ? [q] : [];
    },
  },
  {
    id: 'dogs_letter',
    category: 'animales-naturaleza',
    description: 'Razas de perro por inicial',
    generate: () => {
      const out: RarisimoQuestionRecord[] = [];
      for (const letter of ['B', 'C', 'S']) {
        const items = DOG_BREEDS.filter((d) => getCanonicalLetter(d.label) === letter);
        if (items.length < 4) continue;
        const q = makeQuestion({
          templateId: 'dogs_letter',
          configKey: `dogs_letter:${letter}`,
          category: 'animales-naturaleza',
          prompt: `Di una raza de perro que empiece por ${letter}`,
          constraintHint: `Empieza por la letra ${letter}`,
          rawItems: items,
          sourceSummary: 'Razas de perro por letra inicial',
        });
        if (q) out.push(q);
      }
      return out;
    },
  },
  {
    id: 'cats_all',
    category: 'animales-naturaleza',
    description: 'Razas de gato',
    generate: () => {
      const q = makeQuestion({
        templateId: 'cats_all',
        configKey: 'cats_all:all',
        category: 'animales-naturaleza',
        prompt: '¿Qué raza de gato sabrías decir?',
        constraintHint: 'Raza felina reconocida',
        rawItems: CAT_BREEDS,
        sourceSummary: 'Razas felinas reconocidas',
      });
      return q ? [q] : [];
    },
  },
  {
    id: 'gems_all',
    category: 'ciencia',
    description: 'Gemas y minerales',
    generate: () => {
      const q = makeQuestion({
        templateId: 'gems_all',
        configKey: 'gems_all:all',
        category: 'ciencia',
        prompt: 'Di una gema, piedra preciosa o mineral',
        constraintHint: 'Mineral o piedra real',
        rawItems: GEMS_AND_MINERALS,
        sourceSummary: 'Mineralogía y gemología básica',
      });
      return q ? [q] : [];
    },
  },
  {
    id: 'gems_letter',
    category: 'ciencia',
    description: 'Gemas y minerales por inicial',
    generate: () => {
      const out: RarisimoQuestionRecord[] = [];
      for (const letter of ['A', 'C', 'T']) {
        const items = GEMS_AND_MINERALS.filter((g) => getCanonicalLetter(g.label) === letter);
        if (items.length < 4) continue;
        const q = makeQuestion({
          templateId: 'gems_letter',
          configKey: `gems_letter:${letter}`,
          category: 'ciencia',
          prompt: `¿Qué mineral o gema empieza por la letra ${letter}?`,
          constraintHint: `Empieza por la letra ${letter}`,
          rawItems: items,
          sourceSummary: 'Minerales por inicial',
        });
        if (q) out.push(q);
      }
      return out;
    },
  },
  {
    id: 'dances_all',
    category: 'musica',
    description: 'Bailes y danzas',
    generate: () => {
      const q = makeQuestion({
        templateId: 'dances_all',
        configKey: 'dances_all:all',
        category: 'musica',
        prompt: '¿Qué baile o danza del mundo se te ocurre?',
        constraintHint: 'Baile o danza tradicional o moderna',
        rawItems: DANCES,
        sourceSummary: 'Danzas tradicionales y contemporáneas',
      });
      return q ? [q] : [];
    },
  },
  {
    id: 'dances_letter',
    category: 'musica',
    description: 'Bailes por inicial',
    generate: () => {
      const out: RarisimoQuestionRecord[] = [];
      for (const letter of ['B', 'C', 'S']) {
        const items = DANCES.filter((d) => getCanonicalLetter(d.label) === letter);
        if (items.length < 4) continue;
        const q = makeQuestion({
          templateId: 'dances_letter',
          configKey: `dances_letter:${letter}`,
          category: 'musica',
          prompt: `Di un baile o danza que empiece por ${letter}`,
          constraintHint: `Empieza por la letra ${letter}`,
          rawItems: items,
          sourceSummary: 'Bailes por letra inicial',
        });
        if (q) out.push(q);
      }
      return out;
    },
  },
  {
    id: 'inventions_all',
    category: 'tecnologia',
    description: 'Grandes inventos de la historia',
    generate: () => {
      const q = makeQuestion({
        templateId: 'inventions_all',
        configKey: 'inventions_all:all',
        category: 'tecnologia',
        prompt: '¿Qué invento cambió la vida de las personas?',
        constraintHint: 'Invento histórico real',
        rawItems: INVENTIONS,
        sourceSummary: 'Historia de la tecnología e inventos',
      });
      return q ? [q] : [];
    },
  },
  {
    id: 'inventions_era',
    category: 'historia',
    description: 'Inventos por época histórica',
    generate: () => {
      const specs: ['antigua' | 'siglo19' | 'siglo20', string, string][] = [
        ['antigua', '¿Qué invento apareció antes del siglo XVIII?', 'Anterior al año 1700'],
        ['siglo19', '¿Qué inventos aparecieron durante el siglo XIX?', 'Inventado entre 1800 y 1899'],
        ['siglo20', 'Menciona un invento creado en el siglo XX', 'Inventado entre 1900 y 1999'],
      ];
      return specs
        .map(([era, prompt, hint]) =>
          makeQuestion({
            templateId: 'inventions_era',
            configKey: `inventions_era:${era}`,
            category: 'historia',
            prompt,
            constraintHint: hint,
            rawItems: INVENTIONS.filter((i) => i.era === era),
            sourceSummary: 'Cronología histórica de inventos',
          }),
        )
        .filter((x): x is RarisimoQuestionRecord => x !== null);
    },
  },
  {
    id: 'flowers_all',
    category: 'animales-naturaleza',
    description: 'Flores reales',
    generate: () => {
      const q = makeQuestion({
        templateId: 'flowers_all',
        configKey: 'flowers_all:all',
        category: 'animales-naturaleza',
        prompt: 'Di el nombre de una flor real',
        constraintHint: 'Flor o planta floral reconocible',
        rawItems: FLOWERS,
        sourceSummary: 'Botánica básica de flores',
      });
      return q ? [q] : [];
    },
  },
  {
    id: 'flowers_letter',
    category: 'animales-naturaleza',
    description: 'Flores por inicial',
    generate: () => {
      const out: RarisimoQuestionRecord[] = [];
      for (const letter of ['A', 'C', 'G', 'H', 'L', 'M', 'P']) {
        const items = FLOWERS.filter((f) => getCanonicalLetter(f.label) === letter);
        if (items.length < 2) continue;
        const q = makeQuestion({
          templateId: 'flowers_letter',
          configKey: `flowers_letter:${letter}`,
          category: 'animales-naturaleza',
          prompt: `¿Qué flor empieza por la letra ${letter}?`,
          constraintHint: `Empieza por la letra ${letter}`,
          rawItems: items,
          sourceSummary: 'Flores por letra inicial',
        });
        if (q) out.push(q);
      }
      return out;
    },
  },
  {
    id: 'trees_all',
    category: 'animales-naturaleza',
    description: 'Árboles reales',
    generate: () => {
      const q = makeQuestion({
        templateId: 'trees_all',
        configKey: 'trees_all:all',
        category: 'animales-naturaleza',
        prompt: '¿Qué árbol conoces que exista en la naturaleza?',
        constraintHint: 'Especie o nombre común de árbol',
        rawItems: TREES,
        sourceSummary: 'Botánica básica de árboles',
      });
      return q ? [q] : [];
    },
  },
  {
    id: 'space_missions_all',
    category: 'ciencia',
    description: 'Misiones y telescopios espaciales',
    generate: () => {
      const q = makeQuestion({
        templateId: 'space_missions_all',
        configKey: 'space_missions_all:all',
        category: 'ciencia',
        prompt: 'Menciona una misión, sonda o telescopio espacial',
        constraintHint: 'Exploración espacial real',
        rawItems: SPACE_MISSIONS,
        sourceSummary: 'Historia de la exploración espacial',
      });
      return q ? [q] : [];
    },
  },
  {
    id: 'arch_styles_all',
    category: 'arte',
    description: 'Estilos arquitectónicos',
    generate: () => {
      const q = makeQuestion({
        templateId: 'arch_styles_all',
        configKey: 'arch_styles_all:all',
        category: 'arte',
        prompt: '¿Qué estilo arquitectónico sabes nombrar?',
        constraintHint: 'Estilo o movimiento arquitectónico real',
        rawItems: ARCHITECTURE_STYLES,
        sourceSummary: 'Historia de la arquitectura',
      });
      return q ? [q] : [];
    },
  },
  // Letter variants for existing rich datasets (fast, fun, accessible)
  {
    id: 'board_games_letter',
    category: 'conocimiento-general',
    description: 'Juegos de mesa por letra inicial',
    generate: () => {
      const out: RarisimoQuestionRecord[] = [];
      for (const letter of ['A', 'C', 'D', 'P']) {
        const items = BOARD_GAMES.filter((b) => getCanonicalLetter(b.label) === letter);
        if (items.length < 3) continue;
        const q = makeQuestion({
          templateId: 'board_games_letter',
          configKey: `board_games_letter:${letter}`,
          category: 'conocimiento-general',
          prompt: `¿Qué juego de mesa empieza por la letra ${letter}?`,
          constraintHint: `Empieza por la letra ${letter}`,
          rawItems: items,
          sourceSummary: 'Juegos de mesa por inicial',
        });
        if (q) out.push(q);
      }
      return out;
    },
  },
  {
    id: 'spices_letter',
    category: 'comida',
    description: 'Especias y hierbas por inicial',
    generate: () => {
      const out: RarisimoQuestionRecord[] = [];
      for (const letter of ['A', 'C', 'P']) {
        const items = SPICES_AND_HERBS.filter((s) => getCanonicalLetter(s.label) === letter);
        if (items.length < 4) continue;
        const q = makeQuestion({
          templateId: 'spices_letter',
          configKey: `spices_letter:${letter}`,
          category: 'comida',
          prompt: `Menciona una especia o hierba que empiece por ${letter}`,
          constraintHint: `Empieza por la letra ${letter}`,
          rawItems: items,
          sourceSummary: 'Especias y condimentos por inicial',
        });
        if (q) out.push(q);
      }
      return out;
    },
  },
  {
    id: 'clothing_letter',
    category: 'conocimiento-general',
    description: 'Prendas de vestir por inicial',
    generate: () => {
      const out: RarisimoQuestionRecord[] = [];
      for (const letter of ['B', 'C', 'P']) {
        const items = CLOTHING_ITEMS.filter((c) => getCanonicalLetter(c.label) === letter);
        if (items.length < 4) continue;
        const q = makeQuestion({
          templateId: 'clothing_letter',
          configKey: `clothing_letter:${letter}`,
          category: 'conocimiento-general',
          prompt: `¿Qué prenda de ropa empieza por la letra ${letter}?`,
          constraintHint: `Empieza por la letra ${letter}`,
          rawItems: items,
          sourceSummary: 'Prendas de vestir por inicial',
        });
        if (q) out.push(q);
      }
      return out;
    },
  },
  {
    id: 'tools_letter',
    category: 'conocimiento-general',
    description: 'Herramientas por inicial',
    generate: () => {
      const out: RarisimoQuestionRecord[] = [];
      for (const letter of ['A', 'C', 'L', 'S']) {
        const items = TOOLS.filter((t) => getCanonicalLetter(t.label) === letter);
        if (items.length < 3) continue;
        const q = makeQuestion({
          templateId: 'tools_letter',
          configKey: `tools_letter:${letter}`,
          category: 'conocimiento-general',
          prompt: `Di una herramienta que empiece por ${letter}`,
          constraintHint: `Empieza por la letra ${letter}`,
          rawItems: items,
          sourceSummary: 'Herramientas por inicial',
        });
        if (q) out.push(q);
      }
      return out;
    },
  },
  {
    id: 'insects_letter',
    category: 'animales-naturaleza',
    description: 'Insectos por inicial',
    generate: () => {
      const out: RarisimoQuestionRecord[] = [];
      for (const letter of ['A', 'E', 'M']) {
        const items = INSECTS.filter((i) => getCanonicalLetter(i.label) === letter);
        if (items.length < 3) continue;
        const q = makeQuestion({
          templateId: 'insects_letter',
          configKey: `insects_letter:${letter}`,
          category: 'animales-naturaleza',
          prompt: `¿Qué insecto empieza por la letra ${letter}?`,
          constraintHint: `Empieza por la letra ${letter}`,
          rawItems: items,
          sourceSummary: 'Insectos por inicial',
        });
        if (q) out.push(q);
      }
      return out;
    },
  },
  {
    id: 'dinosaurs_letter',
    category: 'animales-naturaleza',
    description: 'Dinosaurios por inicial',
    generate: () => {
      const out: RarisimoQuestionRecord[] = [];
      for (const letter of ['A', 'B', 'C', 'D', 'T']) {
        const items = DINOSAURS.filter((d) => getCanonicalLetter(d.label) === letter);
        if (items.length < 2) continue;
        const q = makeQuestion({
          templateId: 'dinosaurs_letter',
          configKey: `dinosaurs_letter:${letter}`,
          category: 'animales-naturaleza',
          prompt: `Di un dinosaurio que empiece por la letra ${letter}`,
          constraintHint: `Empieza por la letra ${letter}`,
          rawItems: items,
          sourceSummary: 'Dinosaurios por inicial',
        });
        if (q) out.push(q);
      }
      return out;
    },
  },
  // ===================== RARÍSIMO 8.0: PREGUNTAS CREATIVAS, AMPLIAS Y VARIADAS =====================
  ...ALL_CREATIVE_8.map((spec): QuestionTemplateSpec => ({
    id: spec.templateId,
    category: spec.category,
    description: spec.prompt,
    generate: () => {
      const q = makeQuestion({
        templateId: spec.templateId,
        configKey: spec.id,
        category: spec.category,
        prompt: spec.prompt,
        constraintHint: spec.constraintHint,
        semanticGroup: spec.semanticGroup,
        sourceSummary: spec.sourceSummary,
        rawItems: spec.items.map((item) => ({
          id: item.id,
          label: item.label,
          aliases: item.aliases ?? [],
          baseFamiliarity: item.fam,
          familyFriendly: true,
          note: item.note,
        })),
      });
      return q ? [q] : [];
    },
  })),
];

let cachedAllQuestions: RarisimoQuestionRecord[] | null = null;

export function getAllValidatedConfigurations(): RarisimoQuestionRecord[] {
  if (cachedAllQuestions) return cachedAllQuestions;
  const map = new Map<string, RarisimoQuestionRecord>();
  const seenPrompts = new Set<string>();
  for (const tpl of QUESTION_TEMPLATES) {
    const generated = tpl.generate();
    for (const q of generated) {
      const pKey = normalizeRarisimoText(q.prompt);
      if (!map.has(q.configKey) && !seenPrompts.has(pKey) && validateGeneratedQuestion(q)) {
        map.set(q.configKey, q);
        seenPrompts.add(pKey);
      }
    }
  }
  cachedAllQuestions = Array.from(map.values());
  return cachedAllQuestions;
}

export function generateValidatedPool(
  categories: RarisimoCategoryId[],
  familyFriendlyOnly: boolean,
): RarisimoQuestionRecord[] {
  const allowed = new Set<RarisimoCategoryId>(categories);
  return getAllValidatedConfigurations().filter(
    (q) => allowed.has(q.category) && (!familyFriendlyOnly || q.familyFriendly),
  );
}

export function toPublicQuestion(q: RarisimoQuestionRecord): RarisimoPublicQuestion {
  return {
    id: q.id,
    category: q.category,
    prompt: q.prompt,
    constraintHint: q.constraintHint,
    familyFriendly: q.familyFriendly,
    isCompleteUniverse: q.isCompleteUniverse,
    coverageNote: q.coverageNote,
    tierGuide: RARISIMO_TIER_ORDER.map((id) => ({
      id,
      label: RARISIMO_TIERS[id].label,
      points: RARISIMO_TIERS[id].points,
    })),
  };
}

const OVERREPRESENTED_FAMILIES = new Map<string, number>([
  ['periodic-table', 0.4],
  ['islands', 0.45],
  ['inventions', 0.55],
  ['by-letter:ciencia', 0.35],
  ['by-letter:geografia', 0.45],
  ['by-letter:animales-naturaleza', 0.5],
]);

const GENERIC_BROAD_KEYS = new Set<string>([
  'ani_any:all',
  'geo_any_country:all',
  'vg_any:all',
  'sci_element_group:all',
  'prof_all:all',
  'tools_all:all',
  'foo_kind:fruta',
]);

function pickWeighted<T>(items: T[], getWeight: (item: T) => number, rand: () => number): T {
  let total = 0;
  const weights = items.map((item) => {
    const w = Math.max(0.0001, getWeight(item));
    total += w;
    return w;
  });
  let r = rand() * total;
  for (let i = 0; i < items.length; i++) {
    r -= weights[i];
    if (r <= 0) return items[i];
  }
  return items[items.length - 1];
}

/**
 * Diversity-balanced, randomized question selector (RARÍSIMO 9.0):
 * 1. Never repeats an exact `configKey` in the same match
 * 2. Avoids semantically equivalent questions (`semanticGroup`) in the same match
 * 3. Softly avoids recent cross-match questions (room + server bounded history)
 * 4. Balances categories via inverse-recency + match-count weighting (NOT proportional to pool size!)
 * 5. Enforces soft topic-family & template cooldowns, especially for periodic-table / islands / inventions / letter prompts
 * 6. Mildly dampens overly generic broad prompts in favor of specific factual constraints
 */
export function pickNextRarisimoQuestion(params: {
  categories: RarisimoCategoryId[];
  familyFriendlyOnly: boolean;
  usedConfigKeys: Set<string>;
  usedSemanticGroups?: Set<string>;
  lastTemplateId?: string | null;
  lastCategory?: RarisimoCategoryId | null;
  lastTopicFamily?: string | null;
  recentTemplateIds?: string[];
  recentCategories?: RarisimoCategoryId[];
  recentTopicFamilies?: string[];
  categoryMatchCounts?: Record<string, number>;
  crossMatchRecentConfigKeys?: Set<string>;
  crossMatchRecentSemanticGroups?: Set<string>;
  rng?: () => number;
}): RarisimoQuestionRecord | null {
  const pool = generateValidatedPool(params.categories, params.familyFriendlyOnly);
  if (pool.length === 0) return null;

  const unused = pool.filter((q) => !params.usedConfigKeys.has(q.configKey));
  if (unused.length === 0) return null;

  const rand = params.rng ?? Math.random;
  const usedSem = params.usedSemanticGroups;
  const recentTpls = new Set<string>(params.recentTemplateIds ?? []);
  if (params.lastTemplateId) recentTpls.add(params.lastTemplateId);
  const recentCats = new Set<RarisimoCategoryId>(params.recentCategories ?? []);
  if (params.lastCategory) recentCats.add(params.lastCategory);
  const recentTopics = new Set<string>(params.recentTopicFamilies ?? []);
  if (params.lastTopicFamily) recentTopics.add(params.lastTopicFamily);

  // Hard match-level semantic duplicate prevention (fallback only if exhausted)
  const semFree = usedSem
    ? unused.filter((q) => !q.semanticGroup || !usedSem.has(q.semanticGroup))
    : unused;
  const matchLevelCandidates = semFree.length > 0 ? semFree : unused;

  // Bounded cross-match duplicate prevention (never permanently excludes)
  const crossKeys = params.crossMatchRecentConfigKeys;
  const crossSem = params.crossMatchRecentSemanticGroups;
  const crossFresh =
    crossKeys && crossKeys.size > 0
      ? matchLevelCandidates.filter(
          (q) =>
            !crossKeys.has(q.configKey) &&
            (!crossSem || !q.semanticGroup || !crossSem.has(q.semanticGroup)),
        )
      : matchLevelCandidates;
  const crossKeyOnlyFresh =
    crossFresh.length > 0
      ? crossFresh
      : crossKeys && crossKeys.size > 0
        ? matchLevelCandidates.filter((q) => !crossKeys.has(q.configKey))
        : matchLevelCandidates;
  const baseCandidates = crossKeyOnlyFresh.length > 0 ? crossKeyOnlyFresh : matchLevelCandidates;

  // Step A: Choose category via anti-dominance weighting (NOT proportional to raw pool size!)
  const byCategory = new Map<RarisimoCategoryId, RarisimoQuestionRecord[]>();
  for (const q of baseCandidates) {
    const arr = byCategory.get(q.category);
    if (arr) arr.push(q);
    else byCategory.set(q.category, [q]);
  }

  let eligibleCategories = Array.from(byCategory.keys()).filter((c) => !recentCats.has(c));
  if (eligibleCategories.length === 0) {
    eligibleCategories = Array.from(byCategory.keys()).filter((c) => c !== params.lastCategory);
  }
  if (eligibleCategories.length === 0) {
    eligibleCategories = Array.from(byCategory.keys());
  }

  const catCounts = params.categoryMatchCounts ?? {};
  const recentCatOrder = params.recentCategories ?? [];
  const chosenCategory = pickWeighted(
    eligibleCategories,
    (cat) => {
      const seenCount = catCounts[cat] ?? 0;
      const sizeFactor = Math.pow((byCategory.get(cat)?.length ?? 1), 0.12);
      const countPenalty = 1 / (1 + seenCount * 1.4);
      const recencyIdx = recentCatOrder.lastIndexOf(cat);
      const recencyPenalty =
        recencyIdx >= 0
          ? 0.25 + 0.1 * (recentCatOrder.length - 1 - recencyIdx)
          : 1;
      return sizeFactor * countPenalty * recencyPenalty;
    },
    rand,
  );

  const catPool = byCategory.get(chosenCategory) ?? baseCandidates;

  // Step B: Inside chosen category, enforce topic-family & template cooldowns
  let candidates = catPool.filter((q) => {
    const topic = q.topicFamily ?? `cat:${q.category}`;
    return !recentTpls.has(q.templateId) && !recentTopics.has(topic);
  });
  if (candidates.length === 0) {
    candidates = catPool.filter((q) => {
      const topic = q.topicFamily ?? `cat:${q.category}`;
      return topic !== params.lastTopicFamily && q.templateId !== params.lastTemplateId;
    });
  }
  if (candidates.length === 0) {
    candidates = catPool.filter((q) => q.templateId !== params.lastTemplateId);
  }
  if (candidates.length === 0) {
    candidates = catPool;
  }

  // Step C: Softly dampen overrepresented narrow families & generic broad prompts
  const recentTopicOrder = params.recentTopicFamilies ?? [];
  return pickWeighted(
    candidates,
    (q) => {
      let w = 1;
      const topic = q.topicFamily ?? `cat:${q.category}`;
      const familyPenalty = OVERREPRESENTED_FAMILIES.get(topic);
      if (familyPenalty !== undefined) w *= familyPenalty;
      else if (topic.startsWith('by-letter:')) w *= 0.55;
      if (GENERIC_BROAD_KEYS.has(q.configKey)) w *= 0.35;
      if (recentTopicOrder.includes(topic)) w *= 0.35;
      return w;
    },
    rand,
  );
}

export function getRarisimoCatalogStats(): RarisimoCatalogStats {
  const all = getAllValidatedConfigurations();
  const categoryCounts = RARISIMO_CATEGORIES.reduce(
    (acc, cat) => {
      acc[cat.id] = 0;
      return acc;
    },
    {} as Record<RarisimoCategoryId, number>,
  );

  for (const q of all) {
    categoryCounts[q.category] = (categoryCounts[q.category] || 0) + 1;
  }

  return {
    totalTemplates: QUESTION_TEMPLATES.length,
    totalValidatedConfigurations: all.length,
    familyFriendlyConfigurations: all.filter((q) => q.familyFriendly).length,
    completeUniverseConfigurations: all.filter((q) => q.isCompleteUniverse).length,
    categoryCounts,
    datasetCounts: {
      paises: GEO_COUNTRIES.length,
      provinciasEspana: SPAIN_PROVINCES.length,
      ciudades: GEO_CITIES.length,
      rios: WORLD_RIVERS.length,
      animales: ANIMALS.length + FLIGHTLESS_BIRDS.length,
      elementosQuimicos: ALL_CHEMICAL_ELEMENTS.length,
      cuerposCelestes: SPACE_OBJECTS.length,
      anatomia: BODY_PARTS.length,
      personajesHistoricos: HISTORY_FIGURES.length,
      pintores: PAINTERS.length,
      batallasHistoricas: HISTORICAL_BATTLES.length,
      cineYSeries: CINEMA_TV.length,
      instrumentosMusicales: MUSIC_INSTRUMENTS.length,
      generosMusicales: MUSIC_GENRES.length,
      videojuegos: VIDEOGAMES.length,
      deportes: SPORTS.length,
      tecnologia: TECH_ITEMS.length + PROGRAMMING_LANGUAGES.length,
      comidaYPlatos: FOODS.length,
      idiomas: CULTURE_LANGUAGES.length,
      monumentos: LANDMARKS.length,
      criaturasMitologicas: MYTH_CREATURES.length,
      objetosCotidianos: EVERYDAY_OBJECTS.length,
      literatura: LITERATURE_WORKS.length + LITERATURE_AUTHORS.length,
      arte: ART_WORKS.length,
      deidadesMitologicas: MYTH_DEITIES.length,
      relieveYMares: GEO_LANDFORMS.length + GEO_WATER_BODIES.length + GEO_ISLANDS.length,
      plantasYArboles: PLANTS_AND_TREES.length,
      ...RARISIMO_EXPANSION_STATS,
      ...RARISIMO_EXPANSION_7_STATS,
      preguntasCreativas8: ALL_CREATIVE_8.length - ALL_CREATIVE_9.length - RARISIMO_EXPANSION_10_SPECS.length,
      preguntasCreativas9: ALL_CREATIVE_9.length,
      preguntasCreativas10: RARISIMO_CREATIVE_10.length,
      familiasDataset10: RARISIMO_FAMILY_DATASET_CONFIGS.length,
    },
    standardOneRarisimoPerQuestion: all.every((q) => q.rareAnswerCount >= 1 && q.rareAnswerCount <= 3),
  };
}

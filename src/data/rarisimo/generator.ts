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
import { getCanonicalLetter, normalizeRarisimoText, stripLeadingArticle } from './matcher';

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

  // Assign tiers editorially, guaranteeing EXACTLY 1 RARISIMO (100 m).
  // Improved rarity balance: recognizable unusual answers can comfortably reach 55–80 m!
  const options: RarisimoAnswerOption[] = sorted.map((item, idx) => {
    const isTheOneRarisimo = idx === sorted.length - 1;
    let tier: RarisimoTierId;

    if (isTheOneRarisimo) {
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

  // Ensure at least one EXTRAORDINARIA (80 pts) if pool has >= 9 items and none exists
  const hasExtra = options.some((o) => o.tier === 'EXTRAORDINARIA');
  if (!hasExtra && options.length >= 9) {
    const secondRarest = options[options.length - 2];
    if (secondRarest.tier === 'INUSUAL' || secondRarest.tier === 'CURIOSA') {
      secondRarest.tier = 'EXTRAORDINARIA';
      secondRarest.points = 80;
    }
  }

  // Keep EXTRAORDINARIA (80 m) generous enough to be rewarding (~25% of pool, min 1, max 5)
  const maxExtra = Math.max(1, Math.min(5, Math.floor(options.length * 0.25)));
  let extraCount = options.filter((o) => o.tier === 'EXTRAORDINARIA').length;
  for (let i = 0; i < options.length - 1 && extraCount > maxExtra; i++) {
    if (options[i].tier === 'EXTRAORDINARIA') {
      options[i].tier = 'INUSUAL';
      options[i].points = 55;
      extraCount--;
    }
  }

  // Ensure at least one EVIDENTE/CONOCIDA exists
  const hasCommon = options.some((o) => o.tier === 'EVIDENTE' || o.tier === 'CONOCIDA');
  if (!hasCommon) {
    options[0].tier = 'CONOCIDA';
    options[0].points = 20;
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
}): RarisimoQuestionRecord | null {
  const answers = buildCalibratedAnswers(params.rawItems, params.configKey);
  if (!answers) return null;

  const isComplete = Boolean(params.isCompleteUniverse);
  const allFamilyFriendly = params.rawItems.every((i) => i.familyFriendly);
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
      'Las rarezas son puntuaciones editoriales fijas asignadas antes de la partida (no porcentajes medidos en vivo).',
    rareAnswerCount: answers.filter((a) => a.points === 100).length,
    isCompleteUniverse: isComplete,
    coverageNote:
      params.coverageNote ??
      (isComplete
        ? `Universo completo (${answers.length} respuestas válidas).`
        : `Amplio abanico de respuestas válidas verificables.`),
  };

  return validateGeneratedQuestion(record) ? record : null;
}

/** Strict validation gate rejecting any weak, ambiguous, or misbalanced question */
export function validateGeneratedQuestion(q: RarisimoQuestionRecord): boolean {
  if (!q.prompt || q.prompt.trim().length < 10) return false;
  if (q.answers.length < MIN_ANSWERS_PER_QUESTION) return false;

  // Strictly 1 canonical 100-pt RARÍSIMO answer by default
  const rarisimoAnswers = q.answers.filter((a) => a.tier === 'RARISIMO' && a.points === 100);
  if (rarisimoAnswers.length !== 1) return false;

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

  // Confirm credible spread: at least 3 distinct rarity tiers including 100 pts and <= 35 pts
  const tiers = new Set(q.answers.map((a) => a.tier));
  if (tiers.size < 3) return false;
  const hasLow = q.answers.some((a) => a.points <= 35);
  if (!hasLow) return false;

  // Ensure prompt doesn't leak the 100-pt answer verbatim
  const rareNorm = normalizeRarisimoText(rarisimoAnswers[0].label);
  const promptNorm = normalizeRarisimoText(q.prompt);
  if (rareNorm.length >= 4 && promptNorm.includes(rareNorm)) return false;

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
        ['all', 'Nombra un pintor famoso de la historia del arte', 'Historia de la pintura', () => true],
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
        ['all', 'Nombra una batalla histórica famosa', 'Historia militar mundial', () => true],
        ['antiguedad', 'Nombra una batalla famosa de la Antigüedad', 'Antes del siglo V d. C.', (b) => b.era === 'antiguedad'],
        ['contemporanea', 'Nombra una batalla famosa de los siglos XIX o XX', 'Edad Contemporánea', (b) => b.era === 'contemporanea'],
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
        ['anim_all', 'Nombra una película de animación famosa o de culto', 'Cine de animación', (m) => m.format === 'pelicula' && m.genre === 'animacion'],
        ['scifi_all', 'Nombra una película de ciencia ficción', 'Cine · ciencia ficción', (m) => m.format === 'pelicula' && m.genre === 'ciencia-ficcion'],
        ['series_comedy', 'Nombra una serie de comedia televisiva', 'Serie de comedia', (m) => m.format === 'serie' && m.genre === 'comedia'],
        ['series_all', 'Nombra una serie de televisión conocida o de culto', 'Series de TV', (m) => m.format === 'serie'],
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
        ['global', 'Nombra un género musical popular del mundo', 'Cualquier origen', () => true],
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
        ['estrellas', 'Nombra una estrella conocida del universo', 'Estrella real', (s) => s.kind === 'estrella'],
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
        ['fruta', 'Nombra una fruta', 'Cualquier fruta comestible', (f) => f.kind === 'fruta'],
        ['fruta_america', 'Nombra una fruta originaria de América', 'Origen: América', (f) => f.kind === 'fruta' && f.origin === 'america'],
        ['fruta_asia', 'Nombra una fruta originaria de Asia', 'Origen: Asia', (f) => f.kind === 'fruta' && f.origin === 'asia'],
        ['verdura', 'Nombra una verdura u hortaliza', 'Verdura o tubérculo', (f) => f.kind === 'verdura'],
        ['plato_europa', 'Nombra un plato típico de Europa', 'Gastronomía europea', (f) => f.kind === 'plato' && f.origin === 'europa'],
        ['plato_america', 'Nombra un plato típico de América', 'Gastronomía americana', (f) => f.kind === 'plato' && f.origin === 'america'],
        ['plato_asia', 'Nombra un plato típico de Asia', 'Gastronomía asiática', (f) => f.kind === 'plato' && f.origin === 'asia'],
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
        ['europa', 'Nombra un monumento famoso de Europa', 'Patrimonio europeo', (l) => l.continent === 'europa'],
        ['america', 'Nombra un monumento o lugar emblemático de América', 'Patrimonio americano', (l) => l.continent === 'america'],
        ['asia', 'Nombra un monumento famoso de Asia', 'Patrimonio asiático', (l) => l.continent === 'asia'],
        ['all', 'Nombra un monumento icónico del mundo', 'Arquitectura y patrimonio', () => true],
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
        ['oficina', 'Nombra un objeto habitual de oficina o escritorio', 'Habitación: oficina / estudio', (o) => o.room === 'oficina'],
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
        ['montana', 'Nombra una montaña o pico famoso del mundo', 'Relieve montañoso', (l) => l.kind === 'montana' || l.kind === 'volcan'],
        ['volcan', 'Nombra un volcán conocido', 'Volcán real', (l) => l.kind === 'volcan'],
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
        ['all', 'Nombra una isla famosa del mundo', 'Isla o archipiélago', () => true],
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
        ['all', 'Nombra un libro o novela famosa', 'Obra literaria real', () => true],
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
        ['all', 'Nombra un escritor o escritora famosa', 'Autor/a de literatura', () => true],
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
        ['pintura', 'Nombra una pintura o cuadro famoso', 'Obra pictórica', (w) => w.medium === 'pintura'],
        ['escultura', 'Nombra una escultura célebre', 'Obra escultórica', (w) => w.medium === 'escultura'],
        ['espana', 'Nombra una obra de arte española famosa', 'Arte español', (w) => w.region === 'espana'],
        ['all', 'Nombra una pintura o escultura icónica del mundo', 'Bellas artes', () => true],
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
];

let cachedAllQuestions: RarisimoQuestionRecord[] | null = null;

export function getAllValidatedConfigurations(): RarisimoQuestionRecord[] {
  if (cachedAllQuestions) return cachedAllQuestions;
  const map = new Map<string, RarisimoQuestionRecord>();
  for (const tpl of QUESTION_TEMPLATES) {
    const generated = tpl.generate();
    for (const q of generated) {
      if (!map.has(q.configKey) && validateGeneratedQuestion(q)) {
        map.set(q.configKey, q);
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

/**
 * Picks the next question while:
 * 1. Never repeating an exact `configKey` in the same match
 * 2. Strongly avoiding consecutive repeats of the same `templateId` or `category`
 */
export function pickNextRarisimoQuestion(params: {
  categories: RarisimoCategoryId[];
  familyFriendlyOnly: boolean;
  usedConfigKeys: Set<string>;
  lastTemplateId?: string | null;
  lastCategory?: RarisimoCategoryId | null;
  rng?: () => number;
}): RarisimoQuestionRecord | null {
  const pool = generateValidatedPool(params.categories, params.familyFriendlyOnly);
  if (pool.length === 0) return null;

  const unused = pool.filter((q) => !params.usedConfigKeys.has(q.configKey));
  if (unused.length === 0) return null;

  // Prefer different template AND different category
  let candidates = unused.filter(
    (q) => q.templateId !== params.lastTemplateId && q.category !== params.lastCategory,
  );
  if (candidates.length === 0) {
    candidates = unused.filter((q) => q.templateId !== params.lastTemplateId);
  }
  if (candidates.length === 0) {
    candidates = unused;
  }

  const rand = params.rng ?? Math.random;
  const idx = Math.floor(rand() * candidates.length);
  return candidates[idx] ?? candidates[0];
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
    },
    standardOneRarisimoPerQuestion: all.every((q) => q.rareAnswerCount === 1),
  };
}

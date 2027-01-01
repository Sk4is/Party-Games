import type { RarisimoCategoryId } from '../../../types/rarisimo';
import type { BaseFamiliarity } from '../datasetsGeoBio';
import {
  ANIMALS,
  BODY_PARTS,
  GEO_CITIES,
  GEO_COUNTRIES,
  SPACE_OBJECTS,
} from '../datasetsGeoBio';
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
} from '../datasetsCultureTech';
import {
  FLIGHTLESS_BIRDS,
  PAINTERS,
  SPAIN_PROVINCES,
  WORLD_RIVERS,
} from '../datasetsExpanded';
import {
  ART_WORKS,
  GEO_LANDFORMS,
  GEO_WATER_BODIES,
  LITERATURE_AUTHORS,
  LITERATURE_WORKS,
  MYTH_DEITIES,
  PLANTS_AND_TREES,
} from '../datasetsRarisimo4';
import {
  BOARD_GAMES,
  CLOTHING_ITEMS,
  CONSTELLATIONS,
  DESSERTS_AND_SWEETS,
  DINOSAURS,
  INSECTS,
  PROFESSIONS,
  SPICES_AND_HERBS,
  TOOLS,
  VEHICLES,
  WEATHER_PHENOMENA,
} from '../datasetsExpansion6';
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
  TREES,
} from '../datasetsExpansion7';
import type { CreativeRarisimoPromptSpec } from '../datasetsExpansion8A';
import { getCanonicalLetter, normalizeRarisimoText, stripLeadingArticle } from '../matcher';

interface DatasetEntry {
  id: string;
  label: string;
  aliases: string[];
  baseFamiliarity: BaseFamiliarity;
  familyFriendly: boolean;
}

interface FamilyDatasetSpec {
  key: string;
  category: RarisimoCategoryId;
  singular: string;
  plural: string;
  source: string;
  items: DatasetEntry[];
}

function dedupeItems(items: DatasetEntry[]): DatasetEntry[] {
  const seen = new Set<string>();
  const out: DatasetEntry[] = [];
  for (const item of items) {
    if (!item.familyFriendly) continue;
    const key = stripLeadingArticle(normalizeRarisimoText(item.label));
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

function toAlphaOnly(label: string): string {
  return stripLeadingArticle(normalizeRarisimoText(label)).replace(/[^a-zñ]/g, '');
}

function getLastLetter(label: string): string {
  const clean = toAlphaOnly(label);
  return clean ? clean[clean.length - 1].toUpperCase() : '';
}

function hasWordCount(label: string, count: number): boolean {
  const words = stripLeadingArticle(normalizeRarisimoText(label))
    .split(/\s+/)
    .filter(Boolean);
  return words.length === count;
}

function countSyllablesEs(word: string): number {
  const w = word.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zñ]/g, '');
  const groups = w.match(/[aeiou]+/g);
  return groups ? groups.length : 0;
}

function ensureCalibrated(items: DatasetEntry[]): DatasetEntry[] | null {
  const unique = dedupeItems(items);
  if (unique.length < 8) return null;
  const sorted = [...unique].sort((a, b) => a.baseFamiliarity - b.baseFamiliarity);
  // Confirm credible spread: must include at least 1 common/curious item (<= 3)
  if (sorted[0].baseFamiliarity > 3) return null;
  // Clone with gentle curve only when the dataset slice lacked top-tier rarity (rare items still capped at 5)
  const needsSpread = new Set(sorted.map((x) => x.baseFamiliarity)).size < 3;
  if (!needsSpread) {
    return sorted.slice(0, 36);
  }
  return sorted.slice(0, 36).map((x, idx, arr) => ({
    ...x,
    baseFamiliarity: (idx === arr.length - 1 ? 5 : idx < arr.length * 0.4 ? 1 : 3) as BaseFamiliarity,
  }));
}

// Accessible, family-friendly datasets ONLY (NO chemical elements, NO historical battles, NO obscure academic trivia!)
const FAMILY_DATASETS: FamilyDatasetSpec[] = [
  { key: 'animal', category: 'animales-naturaleza', singular: 'un animal', plural: 'animales', source: 'Fauna familiar verificada', items: [...ANIMALS, ...FLIGHTLESS_BIRDS] },
  { key: 'pais', category: 'geografia', singular: 'un país', plural: 'países', source: 'Países soberanos (ONU / ISO)', items: GEO_COUNTRIES },
  { key: 'ciudad', category: 'geografia', singular: 'una ciudad del mundo', plural: 'ciudades', source: 'Ciudades conocidas', items: GEO_CITIES },
  { key: 'provincia', category: 'geografia', singular: 'una provincia española', plural: 'provincias españolas', source: 'Provincias de España', items: SPAIN_PROVINCES },
  { key: 'rio', category: 'geografia', singular: 'un río', plural: 'ríos', source: 'Hidrografía mundial', items: WORLD_RIVERS },
  { key: 'relieve', category: 'geografia', singular: 'una montaña, desierto, mar o accidente geográfico', plural: 'accidentes geográficos', source: 'Relieve y aguas del mundo', items: [...GEO_LANDFORMS, ...GEO_WATER_BODIES] },
  { key: 'comida', category: 'comida', singular: 'una comida, plato o alimento', plural: 'comidas y platos', source: 'Gastronomía internacional', items: FOODS },
  { key: 'postre', category: 'comida', singular: 'un postre o dulce', plural: 'postres y dulces', source: 'Repostería popular', items: DESSERTS_AND_SWEETS },
  { key: 'bebida', category: 'comida', singular: 'una bebida', plural: 'bebidas', source: 'Bebidas del mundo', items: DRINKS },
  { key: 'queso', category: 'comida', singular: 'un queso', plural: 'quesos', source: 'Quesos conocidos', items: CHEESES },
  { key: 'pan', category: 'comida', singular: 'un tipo de pan', plural: 'panes', source: 'Panadería internacional', items: BREADS },
  { key: 'especia', category: 'comida', singular: 'una especia o hierba de cocina', plural: 'especias y hierbas', source: 'Especias culinarias', items: SPICES_AND_HERBS },
  { key: 'deporte', category: 'deportes', singular: 'un deporte', plural: 'deportes', source: 'Deportes del mundo', items: SPORTS },
  { key: 'juego_mesa', category: 'cultura', singular: 'un juego de mesa o salón', plural: 'juegos de mesa', source: 'Juegos de mesa populares', items: BOARD_GAMES },
  { key: 'videojuego', category: 'videojuegos', singular: 'un videojuego', plural: 'videojuegos', source: 'Videojuegos conocidos', items: VIDEOGAMES },
  { key: 'cine_tv', category: 'cine-tv', singular: 'una película o serie', plural: 'películas y series', source: 'Cine y televisión', items: CINEMA_TV },
  { key: 'instrumento', category: 'musica', singular: 'un instrumento musical', plural: 'instrumentos', source: 'Instrumentos musicales', items: MUSIC_INSTRUMENTS },
  { key: 'genero_musica', category: 'musica', singular: 'un género musical', plural: 'géneros musicales', source: 'Géneros musicales', items: MUSIC_GENRES },
  { key: 'baile', category: 'musica', singular: 'un baile o danza', plural: 'bailes', source: 'Danzas populares', items: DANCES },
  { key: 'objeto', category: 'conocimiento-general', singular: 'un objeto cotidiano de casa', plural: 'objetos cotidianos', source: 'Objetos del hogar', items: EVERYDAY_OBJECTS },
  { key: 'herramienta', category: 'conocimiento-general', singular: 'una herramienta', plural: 'herramientas', source: 'Herramientas habituales', items: TOOLS },
  { key: 'ropa', category: 'conocimiento-general', singular: 'una prenda de ropa o accesorio', plural: 'prendas de ropa', source: 'Vestuario cotidiano', items: CLOTHING_ITEMS },
  { key: 'vehiculo', category: 'tecnologia', singular: 'un vehículo o medio de transporte', plural: 'vehículos', source: 'Transporte y vehículos', items: VEHICLES },
  { key: 'tecnologia', category: 'tecnologia', singular: 'un invento o aparato tecnológico', plural: 'tecnología e inventos', source: 'Tecnología cotidiana', items: [...TECH_ITEMS, ...INVENTIONS] },
  { key: 'profesion', category: 'conocimiento-general', singular: 'una profesión u oficio', plural: 'profesiones', source: 'Oficios conocidos', items: PROFESSIONS },
  { key: 'monumento', category: 'geografia', singular: 'un monumento o lugar famoso', plural: 'monumentos', source: 'Monumentos del mundo', items: LANDMARKS },
  { key: 'idioma', category: 'cultura', singular: 'un idioma o lengua del mundo', plural: 'idiomas', source: 'Lenguas del mundo', items: CULTURE_LANGUAGES },
  { key: 'literatura', category: 'literatura', singular: 'una obra literaria o escritor famoso', plural: 'literatura', source: 'Obras y autores', items: [...LITERATURE_WORKS, ...LITERATURE_AUTHORS] },
  { key: 'arte', category: 'arte', singular: 'un pintor, cuadro o estilo arquitectónico', plural: 'arte y arquitectura', source: 'Arte universal', items: [...PAINTERS, ...ART_WORKS, ...ARCHITECTURE_STYLES] },
  { key: 'mitologia', category: 'mitologia', singular: 'un dios o criatura mitológica', plural: 'mitología', source: 'Mitología clásica y mundial', items: [...MYTH_DEITIES, ...MYTH_CREATURES] },
  { key: 'espacio', category: 'ciencia', singular: 'un cuerpo celeste o constelación', plural: 'astronomía', source: 'Astronomía popular', items: [...SPACE_OBJECTS, ...CONSTELLATIONS] },
  { key: 'cuerpo', category: 'ciencia', singular: 'una parte del cuerpo humano', plural: 'anatomía', source: 'Cuerpo humano básico', items: BODY_PARTS },
  { key: 'clima', category: 'animales-naturaleza', singular: 'un fenómeno meteorológico', plural: 'clima y tiempo', source: 'Meteorología cotidiana', items: WEATHER_PHENOMENA },
  { key: 'planta', category: 'animales-naturaleza', singular: 'una flor, árbol o planta', plural: 'flora y plantas', source: 'Botánica cotidiana', items: [...PLANTS_AND_TREES, ...FLOWERS, ...TREES] },
  { key: 'perro', category: 'animales-naturaleza', singular: 'una raza de perro', plural: 'razas de perro', source: 'Razas caninas conocidas', items: DOG_BREEDS },
  { key: 'gato', category: 'animales-naturaleza', singular: 'una raza de gato', plural: 'razas de gato', source: 'Razas felinas conocidas', items: CAT_BREEDS },
  { key: 'insecto', category: 'animales-naturaleza', singular: 'un insecto o bichito', plural: 'insectos', source: 'Insectos conocidos', items: INSECTS },
  { key: 'dinosaurio', category: 'animales-naturaleza', singular: 'un dinosaurio', plural: 'dinosaurios', source: 'Dinosaurios famosos', items: DINOSAURS },
  { key: 'mineral', category: 'ciencia', singular: 'una gema o mineral conocido', plural: 'gemas y minerales', source: 'Gemas y minerales', items: GEMS_AND_MINERALS },
  { key: 'historia', category: 'historia', singular: 'un personaje histórico famoso', plural: 'historia', source: 'Personajes históricos', items: HISTORY_FIGURES },
];

const START_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVZ'.split('');
const END_LETTERS = ['A', 'E', 'I', 'O', 'N', 'R', 'S', 'L'];
const CONTAINS_LETTERS = ['A', 'E', 'I', 'O', 'U', 'R', 'L', 'M', 'N', 'S', 'T', 'C', 'P', 'B', 'D', 'G'];
const VOWELS_EXCLUDED = ['A', 'E', 'O'];

/**
 * Generates genuinely distinct, accessible Spanish word-pattern & category-filter
 * RARÍSIMO configurations strictly from verified family-friendly datasets.
 * Zero chemical elements, zero battles, zero obscure dynasties!
 */
export function buildFamilyDatasetConfigs(): CreativeRarisimoPromptSpec[] {
  const out: CreativeRarisimoPromptSpec[] = [];
  const seenPrompts = new Set<string>();

  const pushSpec = (spec: {
    id: string;
    templateId: string;
    category: RarisimoCategoryId;
    prompt: string;
    constraintHint: string;
    semanticGroup: string;
    sourceSummary: string;
    rawItems: DatasetEntry[];
  }) => {
    const pKey = normalizeRarisimoText(spec.prompt);
    if (seenPrompts.has(pKey)) return;
    const calibrated = ensureCalibrated(spec.rawItems);
    if (!calibrated) return;
    seenPrompts.add(pKey);
    out.push({
      id: spec.id,
      templateId: spec.templateId,
      category: spec.category,
      prompt: spec.prompt,
      constraintHint: spec.constraintHint,
      semanticGroup: spec.semanticGroup,
      sourceSummary: spec.sourceSummary,
      items: calibrated.map((item) => ({
        id: `${spec.id}_${item.id}`,
        label: item.label,
        aliases: item.aliases,
        fam: item.baseFamiliarity,
      })),
    });
  };

  for (const ds of FAMILY_DATASETS) {
    const base = dedupeItems(ds.items);

    // 1. Starting letter (only when rich pool >= 8)
    for (const letter of START_LETTERS) {
      const subset = base.filter((it) => getCanonicalLetter(it.label) === letter);
      if (subset.length < 8) continue;
      pushSpec({
        id: `fd_start_${ds.key}_${letter}`,
        templateId: `fd_start_${ds.key}`,
        category: ds.category,
        prompt: `Nombra ${ds.singular} que empiece por la letra ${letter}`,
        constraintHint: `Empieza por ${letter} (sin contar artículos)`,
        semanticGroup: `fd_start_${ds.key}_${letter}`,
        sourceSummary: `${ds.source} — inicial ${letter}`,
        rawItems: subset,
      });
    }

    // 2. Ending letter (classic fun Spanish word-game twist!)
    for (const letter of END_LETTERS) {
      const subset = base.filter((it) => getLastLetter(it.label) === letter);
      if (subset.length < 8) continue;
      pushSpec({
        id: `fd_end_${ds.key}_${letter}`,
        templateId: `fd_end_${ds.key}`,
        category: ds.category,
        prompt: `Di ${ds.singular} que termine por la letra ${letter}`,
        constraintHint: `Acaba en la letra ${letter}`,
        semanticGroup: `fd_end_${ds.key}_${letter}`,
        sourceSummary: `${ds.source} — terminación ${letter}`,
        rawItems: subset,
      });
    }

    // 3. Contains a specific letter (excluding obvious starting-letter duplication via natural phrasing)
    for (const letter of CONTAINS_LETTERS) {
      const subset = base.filter((it) => toAlphaOnly(it.label).toUpperCase().includes(letter));
      // Require meaningful diversity so not literally the entire tiny list
      if (subset.length < 10 || (base.length <= 28 && subset.length === base.length)) continue;
      // Pick up to 6 distinct letters per dataset to stay varied and crisp without flooding
      const countForDs = out.filter((q) => q.id.startsWith(`fd_has_${ds.key}_`)).length;
      if (countForDs >= 6) break;
      pushSpec({
        id: `fd_has_${ds.key}_${letter}`,
        templateId: `fd_has_${ds.key}`,
        category: ds.category,
        prompt: `Nombra ${ds.singular} que contenga la letra ${letter}`,
        constraintHint: `Debe incluir la letra ${letter}`,
        semanticGroup: `fd_has_${ds.key}_${letter}`,
        sourceSummary: `${ds.source} — contiene ${letter}`,
        rawItems: subset,
      });
    }

    // 4. Excludes a common vowel (classic Pasapalabra/party-game challenge!)
    for (const vowel of VOWELS_EXCLUDED) {
      const subset = base.filter((it) => !toAlphaOnly(it.label).toUpperCase().includes(vowel));
      if (subset.length < 8) continue;
      pushSpec({
        id: `fd_no_${ds.key}_${vowel}`,
        templateId: `fd_no_${ds.key}`,
        category: ds.category,
        prompt: `Nombra ${ds.singular} sin la letra ${vowel}`,
        constraintHint: `No puede llevar la letra ${vowel}`,
        semanticGroup: `fd_no_${ds.key}_${vowel}`,
        sourceSummary: `${ds.source} — sin ${vowel}`,
        rawItems: subset,
      });
    }

    // 5. Short names (<= 5 letters) & Long names (>= 8 letters)
    const shortSubset = base.filter((it) => toAlphaOnly(it.label).length > 0 && toAlphaOnly(it.label).length <= 5);
    pushSpec({
      id: `fd_short_${ds.key}`,
      templateId: 'fd_short_name',
      category: ds.category,
      prompt: `Di ${ds.singular} de nombre corto (5 letras o menos)`,
      constraintHint: 'Máximo 5 letras sin contar artículos',
      semanticGroup: `fd_short_${ds.key}`,
      sourceSummary: `${ds.source} — nombre corto`,
      rawItems: shortSubset,
    });

    const longSubset = base.filter((it) => toAlphaOnly(it.label).length >= 8);
    pushSpec({
      id: `fd_long_${ds.key}`,
      templateId: 'fd_long_name',
      category: ds.category,
      prompt: `Nombra ${ds.singular} de nombre largo (8 letras o más)`,
      constraintHint: 'Al menos 8 letras sin contar artículos',
      semanticGroup: `fd_long_${ds.key}`,
      sourceSummary: `${ds.source} — nombre largo`,
      rawItems: longSubset,
    });

    // 6. Starts with a vowel / consonant
    const startsVowel = base.filter((it) => ['A', 'E', 'I', 'O', 'U'].includes(getCanonicalLetter(it.label)));
    pushSpec({
      id: `fd_svowel_${ds.key}`,
      templateId: 'fd_starts_vowel',
      category: ds.category,
      prompt: `Di ${ds.singular} que empiece por vocal`,
      constraintHint: 'Inicial A, E, I, O o U',
      semanticGroup: `fd_svowel_${ds.key}`,
      sourceSummary: `${ds.source} — inicial vocal`,
      rawItems: startsVowel,
    });

    // 7. Ends with a vowel / consonant
    const endsVowel = base.filter((it) => ['A', 'E', 'I', 'O', 'U'].includes(getLastLetter(it.label)));
    pushSpec({
      id: `fd_evowel_${ds.key}`,
      templateId: 'fd_ends_vowel',
      category: ds.category,
      prompt: `Nombra ${ds.singular} que acabe en vocal`,
      constraintHint: 'Termina en A, E, I, O o U',
      semanticGroup: `fd_evowel_${ds.key}`,
      sourceSummary: `${ds.source} — final vocal`,
      rawItems: endsVowel,
    });

    const endsCons = base.filter((it) => {
      const l = getLastLetter(it.label);
      return l && !['A', 'E', 'I', 'O', 'U'].includes(l);
    });
    pushSpec({
      id: `fd_econs_${ds.key}`,
      templateId: 'fd_ends_consonant',
      category: ds.category,
      prompt: `Nombra ${ds.singular} que acabe en consonante`,
      constraintHint: 'Última letra consonante',
      semanticGroup: `fd_econs_${ds.key}`,
      sourceSummary: `${ds.source} — final consonante`,
      rawItems: endsCons,
    });

    // 8. Two-word names & single-word 2-syllable / 3-syllable names
    const twoWords = base.filter((it) => hasWordCount(it.label, 2));
    pushSpec({
      id: `fd_2words_${ds.key}`,
      templateId: 'fd_two_words',
      category: ds.category,
      prompt: `Nombra ${ds.singular} que se escriba con dos palabras`,
      constraintHint: 'Nombre compuesto de 2 palabras',
      semanticGroup: `fd_2words_${ds.key}`,
      sourceSummary: `${ds.source} — dos palabras`,
      rawItems: twoWords,
    });

    const twoSyl = base.filter((it) => hasWordCount(it.label, 1) && countSyllablesEs(it.label) === 2);
    pushSpec({
      id: `fd_2syl_${ds.key}`,
      templateId: 'fd_two_syllables',
      category: ds.category,
      prompt: `Di ${ds.singular} de una palabra y dos sílabas`,
      constraintHint: 'Por ejemplo, dos golpes de voz',
      semanticGroup: `fd_2syl_${ds.key}`,
      sourceSummary: `${ds.source} — dos sílabas`,
      rawItems: twoSyl,
    });

    const threeSyl = base.filter((it) => hasWordCount(it.label, 1) && countSyllablesEs(it.label) === 3);
    pushSpec({
      id: `fd_3syl_${ds.key}`,
      templateId: 'fd_three_syllables',
      category: ds.category,
      prompt: `Di ${ds.singular} de una palabra y tres sílabas`,
      constraintHint: 'Tres golpes de voz',
      semanticGroup: `fd_3syl_${ds.key}`,
      sourceSummary: `${ds.source} — tres sílabas`,
      rawItems: threeSyl,
    });

    const fourPlusSyl = base.filter((it) => hasWordCount(it.label, 1) && countSyllablesEs(it.label) >= 4);
    pushSpec({
      id: `fd_4syl_${ds.key}`,
      templateId: 'fd_four_syllables',
      category: ds.category,
      prompt: `Nombra ${ds.singular} de una palabra y cuatro sílabas o más`,
      constraintHint: 'Al menos cuatro golpes de voz',
      semanticGroup: `fd_4syl_${ds.key}`,
      sourceSummary: `${ds.source} — cuatro sílabas o más`,
      rawItems: fourPlusSyl,
    });

    // 9. Contains an accent/tilde OR double letter / specific digraph (very Spanish & fun!)
    const withTilde = base.filter((it) => /[áéíóúÁÉÍÓÚ]/.test(it.label));
    pushSpec({
      id: `fd_tilde_${ds.key}`,
      templateId: 'fd_with_tilde',
      category: ds.category,
      prompt: `Di ${ds.singular} que lleve tilde en español`,
      constraintHint: 'Con acento gráfico (á, é, í, ó, ú)',
      semanticGroup: `fd_tilde_${ds.key}`,
      sourceSummary: `${ds.source} — con tilde`,
      rawItems: withTilde,
    });

    const withDoubleLetter = base.filter((it) => /(.)\1/i.test(toAlphaOnly(it.label)));
    pushSpec({
      id: `fd_double_${ds.key}`,
      templateId: 'fd_double_letter',
      category: ds.category,
      prompt: `Nombra ${ds.singular} con una letra repetida seguida`,
      constraintHint: 'Ejemplo: ll, rr, cc, oo, ee',
      semanticGroup: `fd_double_${ds.key}`,
      sourceSummary: `${ds.source} — letra doble`,
      rawItems: withDoubleLetter,
    });

    const withRepeatedVowel = base.filter((it) => {
      const a = toAlphaOnly(it.label);
      return (a.match(/a/g) || []).length >= 2;
    });
    pushSpec({
      id: `fd_two_a_${ds.key}`,
      templateId: 'fd_two_a',
      category: ds.category,
      prompt: `Di ${ds.singular} que tenga al menos dos letras A`,
      constraintHint: 'La letra A aparece 2 veces o más',
      semanticGroup: `fd_two_a_${ds.key}`,
      sourceSummary: `${ds.source} — dos o más A`,
      rawItems: withRepeatedVowel,
    });

    const withTwoO = base.filter((it) => {
      const a = toAlphaOnly(it.label);
      return (a.match(/o/g) || []).length >= 2;
    });
    pushSpec({
      id: `fd_two_o_${ds.key}`,
      templateId: 'fd_two_o',
      category: ds.category,
      prompt: `Di ${ds.singular} que tenga al menos dos letras O`,
      constraintHint: 'La letra O aparece 2 veces o más',
      semanticGroup: `fd_two_o_${ds.key}`,
      sourceSummary: `${ds.source} — dos o más O`,
      rawItems: withTwoO,
    });

    const withTwoE = base.filter((it) => {
      const a = toAlphaOnly(it.label);
      return (a.match(/e/g) || []).length >= 2;
    });
    pushSpec({
      id: `fd_two_e_${ds.key}`,
      templateId: 'fd_two_e',
      category: ds.category,
      prompt: `Di ${ds.singular} que tenga al menos dos letras E`,
      constraintHint: 'La letra E aparece 2 veces o más',
      semanticGroup: `fd_two_e_${ds.key}`,
      sourceSummary: `${ds.source} — dos o más E`,
      rawItems: withTwoE,
    });

    // 10. Exact 6 or 7 letter names (fun quick thinking!)
    const len6 = base.filter((it) => toAlphaOnly(it.label).length === 6);
    pushSpec({
      id: `fd_len6_${ds.key}`,
      templateId: 'fd_len_6',
      category: ds.category,
      prompt: `Nombra ${ds.singular} que tenga exactamente 6 letras`,
      constraintHint: 'Cuenta las letras sin espacios',
      semanticGroup: `fd_len6_${ds.key}`,
      sourceSummary: `${ds.source} — 6 letras`,
      rawItems: len6,
    });

    const len7 = base.filter((it) => toAlphaOnly(it.label).length === 7);
    pushSpec({
      id: `fd_len7_${ds.key}`,
      templateId: 'fd_len_7',
      category: ds.category,
      prompt: `Nombra ${ds.singular} que tenga exactamente 7 letras`,
      constraintHint: 'Cuenta las letras sin espacios',
      semanticGroup: `fd_len7_${ds.key}`,
      sourceSummary: `${ds.source} — 7 letras`,
      rawItems: len7,
    });
  }

  return out;
}

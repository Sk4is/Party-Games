import type { QdCategoryId, QdDifficulty, QdQuestion } from '../../types/queDirias';

/**
 * Curated, sourced numeric datasets generating strictly non-equal,
 * ratio-constrained, deduplicated MAYOR / MENOR comparisons.
 *
 * Every pair guarantees:
 * 1. valueA !== valueB (zero ties / zero ambiguity)
 * 2. Realistic ratio (not absurdly obvious, not indistinguishably close)
 * 3. Unique unordered comparison key so (A vs B) and (B vs A) never coexist
 * 4. Balanced 0 (MAYOR) and 1 (MENOR) answers via deterministic hash ordering
 * 5. Entity usage caps so no single item floods matches
 * 6. Natural Spanish wording + exact factual explanation & source
 */

interface NumericEntity {
  id: string;
  label: string;
  value: number;
  note?: string;
}

interface ComparisonSpec {
  packId: string;
  category: QdCategoryId;
  metric: string;
  unit: string;
  source: string;
  minRatio: number;
  maxRatio: number;
  maxPairsPerEntity: number;
  maxTotalPairs: number;
  promptTemplate: (a: string, b: string) => string;
  formatValue: (v: number) => string;
  entities: NumericEntity[];
}

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function difficultyFromRatio(ratio: number): QdDifficulty {
  if (ratio >= 2.2) return 'easy';
  if (ratio >= 1.35) return 'normal';
  return 'hard';
}

function fmtNum(v: number, unit: string): string {
  const formatted =
    v >= 1000
      ? Math.round(v).toLocaleString('es-ES')
      : Number.isInteger(v)
      ? String(v)
      : v.toLocaleString('es-ES', { maximumFractionDigits: 1 });
  return unit ? `${formatted} ${unit}` : formatted;
}

const SPECS: ComparisonSpec[] = [
  // 1. GEOGRAPHY — Country land area (km²)
  {
    packId: 'geo_area',
    category: 'geography',
    metric: 'superficie',
    unit: 'km²',
    source: 'ONU / Banco Mundial',
    minRatio: 1.15,
    maxRatio: 9.0,
    maxPairsPerEntity: 6,
    maxTotalPairs: 150,
    promptTemplate: (a, b) => `La superficie de ${a} comparada con la de ${b} es...`,
    formatValue: (v) => fmtNum(v, 'km²'),
    entities: [
      { id: 'ru', label: 'Rusia', value: 17098242 },
      { id: 'ca', label: 'Canadá', value: 9984670 },
      { id: 'us', label: 'Estados Unidos', value: 9833517 },
      { id: 'cn', label: 'China', value: 9596961 },
      { id: 'br', label: 'Brasil', value: 8515767 },
      { id: 'au', label: 'Australia', value: 7692024 },
      { id: 'in', label: 'India', value: 3287263 },
      { id: 'ar', label: 'Argentina', value: 2780400 },
      { id: 'dz', label: 'Argelia', value: 2381741 },
      { id: 'mx', label: 'México', value: 1964375 },
      { id: 'id', label: 'Indonesia', value: 1904569 },
      { id: 'sa', label: 'Arabia Saudita', value: 2149690 },
      { id: 'za', label: 'Sudáfrica', value: 1221037 },
      { id: 'co', label: 'Colombia', value: 1141748 },
      { id: 'pe', label: 'Perú', value: 1285216 },
      { id: 'eg', label: 'Egipto', value: 1002450 },
      { id: 'tr', label: 'Turquía', value: 783562 },
      { id: 'cl', label: 'Chile', value: 756102 },
      { id: 'fr', label: 'Francia metropolitana', value: 551695 },
      { id: 'es', label: 'España', value: 505990 },
      { id: 'se', label: 'Suecia', value: 450295 },
      { id: 'ma', label: 'Marruecos', value: 446550 },
      { id: 'no', label: 'Noruega', value: 385207 },
      { id: 'jp', label: 'Japón', value: 377975 },
      { id: 'de', label: 'Alemania', value: 357022 },
      { id: 'it', label: 'Italia', value: 301340 },
      { id: 'nz', label: 'Nueva Zelanda', value: 268021 },
      { id: 'uk', label: 'Reino Unido', value: 242495 },
      { id: 'gr', label: 'Grecia', value: 131957 },
      { id: 'cu', label: 'Cuba', value: 109884 },
      { id: 'is', label: 'Islandia', value: 103000 },
      { id: 'kr', label: 'Corea del Sur', value: 100210 },
      { id: 'pt', label: 'Portugal', value: 92212 },
      { id: 'ie', label: 'Irlanda', value: 70273 },
      { id: 'ch', label: 'Suiza', value: 41285 },
      { id: 'nl', label: 'Países Bajos', value: 41543 },
      { id: 'dk', label: 'Dinamarca', value: 42933 },
      { id: 'be', label: 'Bélgica', value: 30528 },
    ],
  },

  // 2. GEOGRAPHY — Country population (millions)
  {
    packId: 'geo_pop',
    category: 'geography',
    metric: 'población',
    unit: 'M hab.',
    source: 'ONU World Population Prospects',
    minRatio: 1.2,
    maxRatio: 8.5,
    maxPairsPerEntity: 6,
    maxTotalPairs: 150,
    promptTemplate: (a, b) => `La población de ${a} comparada con la de ${b} es...`,
    formatValue: (v) => `${v.toLocaleString('es-ES', { maximumFractionDigits: 1 })} millones de hab.`,
    entities: [
      { id: 'in', label: 'India', value: 1440 },
      { id: 'cn', label: 'China', value: 1410 },
      { id: 'us', label: 'Estados Unidos', value: 335 },
      { id: 'id', label: 'Indonesia', value: 279 },
      { id: 'pk', label: 'Pakistán', value: 245 },
      { id: 'br', label: 'Brasil', value: 212 },
      { id: 'ng', label: 'Nigeria', value: 228 },
      { id: 'bd', label: 'Bangladés', value: 173 },
      { id: 'ru', label: 'Rusia', value: 144 },
      { id: 'mx', label: 'México', value: 130 },
      { id: 'jp', label: 'Japón', value: 124 },
      { id: 'ph', label: 'Filipinas', value: 118 },
      { id: 'eg', label: 'Egipto', value: 114 },
      { id: 'vn', label: 'Vietnam', value: 100 },
      { id: 'tr', label: 'Turquía', value: 86 },
      { id: 'de', label: 'Alemania', value: 84 },
      { id: 'th', label: 'Tailandia', value: 72 },
      { id: 'uk', label: 'Reino Unido', value: 68 },
      { id: 'fr', label: 'Francia', value: 66 },
      { id: 'it', label: 'Italia', value: 59 },
      { id: 'za', label: 'Sudáfrica', value: 63 },
      { id: 'co', label: 'Colombia', value: 52 },
      { id: 'kr', label: 'Corea del Sur', value: 51.7 },
      { id: 'es', label: 'España', value: 48.6 },
      { id: 'ar', label: 'Argentina', value: 46 },
      { id: 'ca', label: 'Canadá', value: 40 },
      { id: 'pl', label: 'Polonia', value: 37 },
      { id: 'ma', label: 'Marruecos', value: 38 },
      { id: 'pe', label: 'Perú', value: 34 },
      { id: 'au', label: 'Australia', value: 27 },
      { id: 'cl', label: 'Chile', value: 19.6 },
      { id: 'nl', label: 'Países Bajos', value: 18 },
      { id: 'ec', label: 'Ecuador', value: 18.2 },
      { id: 'be', label: 'Bélgica', value: 11.7 },
      { id: 'pt', label: 'Portugal', value: 10.6 },
      { id: 'se', label: 'Suecia', value: 10.5 },
      { id: 'gr', label: 'Grecia', value: 10.3 },
      { id: 'ch', label: 'Suiza', value: 8.9 },
      { id: 'no', label: 'Noruega', value: 5.5 },
      { id: 'nz', label: 'Nueva Zelanda', value: 5.2 },
      { id: 'ie', label: 'Irlanda', value: 5.3 },
    ],
  },

  // 3. GEOGRAPHY — Mountains & Rivers & Landmarks
  {
    packId: 'geo_peaks',
    category: 'geography',
    metric: 'altitud',
    unit: 'm',
    source: 'National Geographic / IGN',
    minRatio: 1.08,
    maxRatio: 4.5,
    maxPairsPerEntity: 5,
    maxTotalPairs: 90,
    promptTemplate: (a, b) => `La altura de ${a} comparada con la de ${b} es...`,
    formatValue: (v) => fmtNum(v, 'm'),
    entities: [
      { id: 'everest', label: 'el Monte Everest', value: 8849 },
      { id: 'k2', label: 'el K2', value: 8611 },
      { id: 'aconcagua', label: 'el Aconcagua', value: 6961 },
      { id: 'denali', label: 'el Denali', value: 6190 },
      { id: 'kilimanjaro', label: 'el Kilimanjaro', value: 5895 },
      { id: 'elbrus', label: 'el Monte Elbrús', value: 5642 },
      { id: 'montblanc', label: 'el Mont Blanc', value: 4808 },
      { id: 'matterhorn', label: 'el Cervino (Matterhorn)', value: 4478 },
      { id: 'fuji', label: 'el Monte Fuji', value: 3776 },
      { id: 'teide', label: 'el Teide', value: 3715 },
      { id: 'mulhacen', label: 'el Mulhacén', value: 3479 },
      { id: 'aneto', label: 'el Aneto', value: 3404 },
      { id: 'etna', label: 'el volcán Etna', value: 3357 },
      { id: 'olympus_gr', label: 'el Monte Olimpo (Grecia)', value: 2917 },
      { id: 'ben_nevis', label: 'el Ben Nevis', value: 1345 },
      { id: 'vesuvius', label: 'el Vesubio', value: 1281 },
      { id: 'table_mtn', label: 'la Montaña de la Mesa', value: 1085 },
    ],
  },

  {
    packId: 'geo_rivers',
    category: 'geography',
    metric: 'longitud',
    unit: 'km',
    source: 'Britannica / USGS',
    minRatio: 1.15,
    maxRatio: 6.0,
    maxPairsPerEntity: 5,
    maxTotalPairs: 80,
    promptTemplate: (a, b) => `La longitud del río ${a} comparada con la del río ${b} es...`,
    formatValue: (v) => fmtNum(v, 'km'),
    entities: [
      { id: 'nilo', label: 'Nilo', value: 6650 },
      { id: 'amazonas', label: 'Amazonas', value: 6400 },
      { id: 'yangtse', label: 'Yangtsé', value: 6300 },
      { id: 'mississippi', label: 'Misisipi-Misuri', value: 6275 },
      { id: 'amarillo', label: 'Amarillo', value: 5464 },
      { id: 'mekong', label: 'Mekong', value: 4350 },
      { id: 'volga', label: 'Volga', value: 3530 },
      { id: 'danubio', label: 'Danubio', value: 2850 },
      { id: 'ganges', label: 'Ganges', value: 2525 },
      { id: 'orinoco', label: 'Orinoco', value: 2140 },
      { id: 'rin', label: 'Rin', value: 1230 },
      { id: 'tajo', label: 'Tajo', value: 1007 },
      { id: 'ebro', label: 'Ebro', value: 930 },
      { id: 'duero', label: 'Duero', value: 897 },
      { id: 'sena', label: 'Sena', value: 777 },
      { id: 'guadalquivir', label: 'Guadalquivir', value: 657 },
      { id: 'tamesis', label: 'Támesis', value: 346 },
    ],
  },

  // 4. ANIMALS — Top Speed (km/h)
  {
    packId: 'ani_speed',
    category: 'animals_nature',
    metric: 'velocidad máxima',
    unit: 'km/h',
    source: 'National Geographic / Smithsonian',
    minRatio: 1.15,
    maxRatio: 6.5,
    maxPairsPerEntity: 6,
    maxTotalPairs: 140,
    promptTemplate: (a, b) => `La velocidad máxima de ${a} comparada con la de ${b} es...`,
    formatValue: (v) => fmtNum(v, 'km/h'),
    entities: [
      { id: 'halcon', label: 'un halcón peregrino en picado', value: 320 },
      { id: 'aguila', label: 'un águila real en picado', value: 240 },
      { id: 'guepardo', label: 'un guepardo', value: 112 },
      { id: 'berrendo', label: 'un berrendo americano', value: 88 },
      { id: 'leon', label: 'un león', value: 80 },
      { id: 'gacela', label: 'una gacela de Thomson', value: 75 },
      { id: 'caballo', label: 'un caballo de carreras', value: 71 },
      { id: 'avestruz', label: 'un avestruz', value: 70 },
      { id: 'galgo', label: 'un galgo inglés', value: 68 },
      { id: 'liebre', label: 'una liebre europea', value: 64 },
      { id: 'tigre', label: 'un tigre', value: 60 },
      { id: 'jirafa', label: 'una jirafa', value: 56 },
      { id: 'canguro', label: 'un canguro rojo', value: 55 },
      { id: 'lobo', label: 'un lobo gris', value: 58 },
      { id: 'delfin', label: 'un delfín mular', value: 35 },
      { id: 'gato', label: 'un gato doméstico', value: 48 },
      { id: 'rinoceronte', label: 'un rinoceronte blanco', value: 45 },
      { id: 'oso', label: 'un oso pardo', value: 49 },
      { id: 'elefante', label: 'un elefante africano', value: 40 },
      { id: 'hipopotamo', label: 'un hipopótamo', value: 30 },
      { id: 'pinguino', label: 'un pingüino papúa nadando', value: 36 },
      { id: 'tiburon_b', label: 'un tiburón blanco', value: 40 },
      { id: 'humano', label: 'un humano en esprint olímpico', value: 44 },
      { id: 'cocodrilo', label: 'un cocodrilo en tierra', value: 17 },
      { id: 'tortuga_m', label: 'una tortuga marina nadando', value: 24 },
      { id: 'koala', label: 'un koala', value: 16 },
      { id: 'ardilla', label: 'una ardilla', value: 20 },
    ],
  },

  // 5. ANIMALS — Typical adult weight (kg)
  {
    packId: 'ani_weight',
    category: 'animals_nature',
    metric: 'peso medio',
    unit: 'kg',
    source: 'WWF / Smithsonian / Britannica',
    minRatio: 1.3,
    maxRatio: 9.0,
    maxPairsPerEntity: 6,
    maxTotalPairs: 140,
    promptTemplate: (a, b) => `El peso de un adulto de ${a} comparado con el de ${b} es...`,
    formatValue: (v) => fmtNum(v, 'kg'),
    entities: [
      { id: 'ballena_az', label: 'ballena azul', value: 130000 },
      { id: 'cachalote', label: 'cachalote', value: 41000 },
      { id: 'ballena_jor', label: 'ballena jorobada', value: 30000 },
      { id: 'orca', label: 'orca macho', value: 5500 },
      { id: 'elefante_af', label: 'elefante africano', value: 6000 },
      { id: 'elefante_as', label: 'elefante asiático', value: 4000 },
      { id: 'rinoceronte', label: 'rinoceronte blanco', value: 2300 },
      { id: 'hipopotamo', label: 'hipopótamo', value: 1800 },
      { id: 'jirafa', label: 'jirafa macho', value: 1200 },
      { id: 'bisonte', label: 'bisonte americano', value: 900 },
      { id: 'tiburon_b', label: 'tiburón blanco', value: 1000 },
      { id: 'morsa', label: 'morsa macho', value: 1100 },
      { id: 'camello', label: 'camello bactriano', value: 600 },
      { id: 'oso_polar', label: 'oso polar macho', value: 450 },
      { id: 'caballo', label: 'caballo adulto', value: 500 },
      { id: 'cocodrilo_m', label: 'cocodrilo marino macho', value: 550 },
      { id: 'cebra', label: 'cebra de llanura', value: 300 },
      { id: 'tigre', label: 'tigre de Bengala macho', value: 220 },
      { id: 'leon', label: 'león macho', value: 190 },
      { id: 'gorila', label: 'gorila de espalda plateada', value: 165 },
      { id: 'delfin', label: 'delfín mular', value: 260 },
      { id: 'avestruz', label: 'avestruz', value: 115 },
      { id: 'panda', label: 'panda gigante', value: 105 },
      { id: 'puma', label: 'puma', value: 65 },
      { id: 'guepardo', label: 'guepardo', value: 50 },
      { id: 'lobo', label: 'lobo gris', value: 42 },
      { id: 'pinguino_e', label: 'pingüino emperador', value: 30 },
      { id: 'wombat', label: 'wombat común', value: 26 },
      { id: 'koala', label: 'koala', value: 10 },
      { id: 'zorro', label: 'zorro rojo', value: 7 },
      { id: 'gato', label: 'gato doméstico', value: 4.5 },
    ],
  },

  // 6. ANIMALS — Average Lifespan (years)
  {
    packId: 'ani_life',
    category: 'animals_nature',
    metric: 'esperanza de vida',
    unit: 'años',
    source: 'Smithsonian / Animal Diversity Web',
    minRatio: 1.25,
    maxRatio: 6.5,
    maxPairsPerEntity: 5,
    maxTotalPairs: 100,
    promptTemplate: (a, b) => `La esperanza de vida típica de ${a} comparada con la de ${b} es...`,
    formatValue: (v) => fmtNum(v, 'años'),
    entities: [
      { id: 'tortuga_g', label: 'una tortuga de Galápagos', value: 100 },
      { id: 'ballena_az', label: 'una ballena azul', value: 85 },
      { id: 'guacamayo', label: 'un guacamayo', value: 55 },
      { id: 'elefante', label: 'un elefante africano', value: 65 },
      { id: 'chimpance', label: 'un chimpancé', value: 42 },
      { id: 'hipopotamo', label: 'un hipopótamo', value: 45 },
      { id: 'gorila', label: 'un gorila', value: 37 },
      { id: 'delfin', label: 'un delfín mular', value: 32 },
      { id: 'caballo', label: 'un caballo', value: 28 },
      { id: 'jirafa', label: 'una jirafa', value: 25 },
      { id: 'oso_p', label: 'un oso pardo', value: 23 },
      { id: 'tigre', label: 'un tigre salvaje', value: 15 },
      { id: 'leon', label: 'un león salvaje', value: 13 },
      { id: 'gato', label: 'un gato doméstico', value: 15 },
      { id: 'perro', label: 'un perro doméstico', value: 12 },
      { id: 'conejo', label: 'un conejo doméstico', value: 9 },
      { id: 'zorro', label: 'un zorro rojo salvaje', value: 5 },
      { id: 'hamster', label: 'un hámster', value: 2.5 },
      { id: 'pulpo', label: 'un pulpo común', value: 1.5 },
    ],
  },

  // 7. SPACE — Planets diameter (km)
  {
    packId: 'spc_diam',
    category: 'space',
    metric: 'diámetro',
    unit: 'km',
    source: 'NASA Planetary Fact Sheet',
    minRatio: 1.05,
    maxRatio: 15.0,
    maxPairsPerEntity: 6,
    maxTotalPairs: 40,
    promptTemplate: (a, b) => `El diámetro de ${a} comparado con el de ${b} es...`,
    formatValue: (v) => fmtNum(v, 'km'),
    entities: [
      { id: 'jupiter', label: 'Júpiter', value: 139820 },
      { id: 'saturno', label: 'Saturno', value: 116460 },
      { id: 'urano', label: 'Urano', value: 50724 },
      { id: 'neptuno', label: 'Neptuno', value: 49244 },
      { id: 'tierra', label: 'la Tierra', value: 12742 },
      { id: 'venus', label: 'Venus', value: 12104 },
      { id: 'marte', label: 'Marte', value: 6779 },
      { id: 'ganimedes', label: 'Ganímedes (luna de Júpiter)', value: 5268 },
      { id: 'titan', label: 'Titán (luna de Saturno)', value: 5150 },
      { id: 'mercurio', label: 'Mercurio', value: 4879 },
      { id: 'luna', label: 'la Luna', value: 3474 },
      { id: 'pluton', label: 'Plutón', value: 2377 },
    ],
  },

  // 8. SPACE — Distance from the Sun (million km)
  {
    packId: 'spc_dist',
    category: 'space',
    metric: 'distancia media al Sol',
    unit: 'M km',
    source: 'NASA Planetary Fact Sheet',
    minRatio: 1.35,
    maxRatio: 15.0,
    maxPairsPerEntity: 5,
    maxTotalPairs: 30,
    promptTemplate: (a, b) => `La distancia media al Sol de ${a} comparada con la de ${b} es...`,
    formatValue: (v) => `${v.toLocaleString('es-ES')} millones de km`,
    entities: [
      { id: 'mercurio', label: 'Mercurio', value: 58 },
      { id: 'venus', label: 'Venus', value: 108 },
      { id: 'tierra', label: 'la Tierra', value: 150 },
      { id: 'marte', label: 'Marte', value: 228 },
      { id: 'jupiter', label: 'Júpiter', value: 778 },
      { id: 'saturno', label: 'Saturno', value: 1434 },
      { id: 'urano', label: 'Urano', value: 2871 },
      { id: 'neptuno', label: 'Neptuno', value: 4495 },
      { id: 'pluton', label: 'Plutón', value: 5906 },
    ],
  },

  // 9. SPACE — Orbital Period (Earth years / days converted to days)
  {
    packId: 'spc_orbit',
    category: 'space',
    metric: 'duración del año',
    unit: 'días terrestres',
    source: 'NASA Planetary Fact Sheet',
    minRatio: 1.5,
    maxRatio: 18.0,
    maxPairsPerEntity: 5,
    maxTotalPairs: 25,
    promptTemplate: (a, b) => `La duración de un año en ${a} comparada con un año en ${b} es...`,
    formatValue: (v) =>
      v >= 730
        ? `${(v / 365.25).toLocaleString('es-ES', { maximumFractionDigits: 1 })} años terrestres`
        : `${Math.round(v)} días terrestres`,
    entities: [
      { id: 'mercurio', label: 'Mercurio', value: 88 },
      { id: 'venus', label: 'Venus', value: 225 },
      { id: 'tierra', label: 'la Tierra', value: 365 },
      { id: 'marte', label: 'Marte', value: 687 },
      { id: 'jupiter', label: 'Júpiter', value: 4333 },
      { id: 'saturno', label: 'Saturno', value: 10759 },
      { id: 'urano', label: 'Urano', value: 30687 },
      { id: 'neptuno', label: 'Neptuno', value: 60190 },
    ],
  },

  // 10. SPACE — Surface Gravity (m/s²)
  {
    packId: 'spc_grav',
    category: 'space',
    metric: 'gravedad superficial',
    unit: 'm/s²',
    source: 'NASA Planetary Fact Sheet',
    minRatio: 1.1,
    maxRatio: 10.0,
    maxPairsPerEntity: 5,
    maxTotalPairs: 30,
    promptTemplate: (a, b) => `La gravedad superficial en ${a} comparada con la de ${b} es...`,
    formatValue: (v) => `${v.toLocaleString('es-ES', { maximumFractionDigits: 1 })} m/s²`,
    entities: [
      { id: 'jupiter', label: 'Júpiter', value: 24.8 },
      { id: 'neptuno', label: 'Neptuno', value: 11.2 },
      { id: 'saturno', label: 'Saturno', value: 10.4 },
      { id: 'tierra', label: 'la Tierra', value: 9.8 },
      { id: 'venus', label: 'Venus', value: 8.9 },
      { id: 'marte', label: 'Marte', value: 3.7 },
      { id: 'luna', label: 'la Luna', value: 1.6 },
      { id: 'pluton', label: 'Plutón', value: 0.6 },
    ],
  },

  // 11. COMPARISONS — Famous Towers, Bridges & Monuments height (m)
  {
    packId: 'cmp_towers',
    category: 'comparisons',
    metric: 'altura',
    unit: 'm',
    source: 'CTBUH / Patrimonio Mundial',
    minRatio: 1.1,
    maxRatio: 6.5,
    maxPairsPerEntity: 6,
    maxTotalPairs: 120,
    promptTemplate: (a, b) => `La altura de ${a} comparada con la de ${b} es...`,
    formatValue: (v) => fmtNum(v, 'm'),
    entities: [
      { id: 'burj', label: 'el Burj Khalifa (Dubái)', value: 828 },
      { id: 'merdeka', label: 'la torre Merdeka 118', value: 679 },
      { id: 'shanghai', label: 'la Torre de Shanghái', value: 632 },
      { id: 'onewtc', label: 'el One World Trade Center', value: 541 },
      { id: 'cn_tower', label: 'la Torre CN de Toronto', value: 553 },
      { id: 'taipei101', label: 'el Taipei 101', value: 508 },
      { id: 'empire', label: 'el Empire State Building', value: 443 },
      { id: 'petronas', label: 'las Torres Petronas', value: 452 },
      { id: 'eiffel', label: 'la Torre Eiffel', value: 330 },
      { id: 'shard', label: 'el rascacielos The Shard (Londres)', value: 310 },
      { id: 'chrysler', label: 'el edificio Chrysler', value: 319 },
      { id: 'torrecristal', label: 'la Torre de Cristal (Madrid)', value: 249 },
      { id: 'sagrada', label: 'la torre central prevista de la Sagrada Familia', value: 172 },
      { id: 'piramide', label: 'la Gran Pirámide de Giza', value: 139 },
      { id: 'london_eye', label: 'el London Eye', value: 135 },
      { id: 'giralda', label: 'la Giralda de Sevilla', value: 104 },
      { id: 'bigben', label: 'la Torre Elizabeth (Big Ben)', value: 96 },
      { id: 'libertad', label: 'la Estatua de la Libertad (con pedestal)', value: 93 },
      { id: 'pisa', label: 'la Torre de Pisa', value: 56 },
      { id: 'coliseo', label: 'el Coliseo de Roma', value: 48 },
      { id: 'cristo', label: 'el Cristo Redentor (con pedestal)', value: 38 },
      { id: 'esfinge', label: 'la Gran Esfinge de Giza', value: 20 },
    ],
  },

  // 12. COMPARISONS — Everyday & Vehicle Speeds (km/h)
  {
    packId: 'cmp_speed',
    category: 'comparisons',
    metric: 'velocidad típica o máxima',
    unit: 'km/h',
    source: 'Física / Transporte internacional',
    minRatio: 1.3,
    maxRatio: 9.0,
    maxPairsPerEntity: 5,
    maxTotalPairs: 80,
    promptTemplate: (a, b) => `La velocidad de ${a} comparada con la de ${b} es...`,
    formatValue: (v) => fmtNum(v, 'km/h'),
    entities: [
      { id: 'iss', label: 'la Estación Espacial Internacional en órbita', value: 27600 },
      { id: 'sonido', label: 'el sonido en el aire', value: 1235 },
      { id: 'concorde', label: 'el avión supersónico Concorde', value: 2180 },
      { id: 'avion_com', label: 'un avión comercial de crucero', value: 900 },
      { id: 'shinkansen', label: 'un tren bala Shinkansen', value: 320 },
      { id: 'f1', label: 'un coche de Fórmula 1', value: 350 },
      { id: 'guepardo', label: 'un guepardo en esprint', value: 112 },
      { id: 'autopista', label: 'un coche al límite legal en autovía española', value: 120 },
      { id: 'huracan', label: 'los vientos mínimos de un huracán cat. 1', value: 119 },
      { id: 'bolt', label: 'Usain Bolt en su pico de velocidad', value: 44 },
      { id: 'ciclismo', label: 'un ciclista urbano promedio', value: 20 },
      { id: 'trota', label: 'una persona trotando despacio', value: 10 },
      { id: 'camina', label: 'una persona caminando tranquila', value: 5 },
      { id: 'nadador', label: 'un nadador olímpico de crol', value: 8 },
    ],
  },

  // 13. FOOD & DRINKS — Calories per 100g (kcal)
  {
    packId: 'foo_cal',
    category: 'food_drinks',
    metric: 'calorías por 100 g',
    unit: 'kcal/100g',
    source: 'USDA FoodData Central',
    minRatio: 1.25,
    maxRatio: 9.0,
    maxPairsPerEntity: 6,
    maxTotalPairs: 120,
    promptTemplate: (a, b) => `Las calorías por cada 100 gramos de ${a} comparadas con ${b} son...`,
    formatValue: (v) => `${v} kcal / 100 g`,
    entities: [
      { id: 'aceite', label: 'aceite de oliva', value: 884 },
      { id: 'mantequilla', label: 'mantequilla', value: 717 },
      { id: 'nueces', label: 'nueces', value: 654 },
      { id: 'cacahuete', label: 'cacahuetes tostados', value: 567 },
      { id: 'choc_n', label: 'chocolate negro (70%)', value: 598 },
      { id: 'patatas_b', label: 'patatas fritas de bolsa', value: 536 },
      { id: 'azucar', label: 'azúcar blanco', value: 387 },
      { id: 'parmesano', label: 'queso parmesano', value: 431 },
      { id: 'miel', label: 'miel', value: 304 },
      { id: 'pan_b', label: 'pan blanco', value: 265 },
      { id: 'aguacate', label: 'aguacate', value: 160 },
      { id: 'huevo', label: 'huevo cocido', value: 155 },
      { id: 'pollo', label: 'pechuga de pollo cocinada', value: 165 },
      { id: 'salmon', label: 'salmón cocinado', value: 208 },
      { id: 'arroz', label: 'arroz blanco cocido', value: 130 },
      { id: 'pasta', label: 'pasta cocida', value: 158 },
      { id: 'platano', label: 'plátano', value: 89 },
      { id: 'patata_c', label: 'patata hervida', value: 87 },
      { id: 'manzana', label: 'manzana', value: 52 },
      { id: 'naranja', label: 'naranja', value: 47 },
      { id: 'sandia', label: 'sandía', value: 30 },
      { id: 'tomate', label: 'tomate', value: 18 },
      { id: 'pepino', label: 'pepino', value: 15 },
    ],
  },

  // 14. SCIENCE — Element Atomic Number (well-known elements only)
  {
    packId: 'sci_elem',
    category: 'science',
    metric: 'número atómico',
    unit: '',
    source: 'IUPAC Tabla Periódica',
    minRatio: 1.25,
    maxRatio: 9.0,
    maxPairsPerEntity: 4,
    maxTotalPairs: 70,
    promptTemplate: (a, b) => `El número atómico del ${a} comparado con el del ${b} es...`,
    formatValue: (v) => `Z = ${v}`,
    entities: [
      { id: 'h', label: 'hidrógeno', value: 1 },
      { id: 'he', label: 'helio', value: 2 },
      { id: 'li', label: 'litio', value: 3 },
      { id: 'c', label: 'carbono', value: 6 },
      { id: 'n', label: 'nitrógeno', value: 7 },
      { id: 'o', label: 'oxígeno', value: 8 },
      { id: 'na', label: 'sodio', value: 11 },
      { id: 'al', label: 'aluminio', value: 13 },
      { id: 'si', label: 'silicio', value: 14 },
      { id: 'cl', label: 'cloro', value: 17 },
      { id: 'k', label: 'potasio', value: 19 },
      { id: 'ca', label: 'calcio', value: 20 },
      { id: 'fe', label: 'hierro', value: 26 },
      { id: 'cu', label: 'cobre', value: 29 },
      { id: 'zn', label: 'zinc', value: 30 },
      { id: 'ag', label: 'plata', value: 47 },
      { id: 'sn', label: 'estaño', value: 50 },
      { id: 'au', label: 'oro', value: 79 },
      { id: 'hg', label: 'mercurio', value: 80 },
      { id: 'pb', label: 'plomo', value: 82 },
      { id: 'u', label: 'uranio', value: 92 },
    ],
  },

  // 15. SCIENCE — Melting Points of Common Materials (°C) — only positive to keep ratio intuitive
  {
    packId: 'sci_melt',
    category: 'science',
    metric: 'punto de fusión',
    unit: '°C',
    source: 'CRC Handbook of Chemistry and Physics',
    minRatio: 1.2,
    maxRatio: 9.0,
    maxPairsPerEntity: 4,
    maxTotalPairs: 40,
    promptTemplate: (a, b) => `La temperatura de fusión del ${a} comparada con la del ${b} es...`,
    formatValue: (v) => fmtNum(v, '°C'),
    entities: [
      { id: 'tungsteno', label: 'tungsteno', value: 3422 },
      { id: 'titanio', label: 'titanio', value: 1668 },
      { id: 'hierro', label: 'hierro', value: 1538 },
      { id: 'cobre', label: 'cobre', value: 1085 },
      { id: 'oro', label: 'oro', value: 1064 },
      { id: 'plata', label: 'plata', value: 962 },
      { id: 'aluminio', label: 'aluminio', value: 660 },
      { id: 'plomo', label: 'plomo', value: 327 },
      { id: 'estano', label: 'estaño', value: 232 },
      { id: 'azucar', label: 'azúcar común', value: 186 },
      { id: 'cera', label: 'cera de vela', value: 60 },
      { id: 'manteca', label: 'mantequilla', value: 35 },
    ],
  },

  // 16. COMPARISONS — Historical Year (earlier = MENOR, later = MAYOR)
  {
    packId: 'cmp_years',
    category: 'famous_people',
    metric: 'año',
    unit: '',
    source: 'Cronología histórica mundial',
    minRatio: 1.02,
    maxRatio: 1.5,
    maxPairsPerEntity: 5,
    maxTotalPairs: 80,
    promptTemplate: (a, b) => `El año de ${a} comparado con el de ${b} es...`,
    formatValue: (v) => String(v),
    entities: [
      { id: 'imprenta', label: 'la imprenta de Gutenberg', value: 1440 },
      { id: 'america', label: 'la llegada de Colón a América', value: 1492 },
      { id: 'quijote', label: 'la publicación del primer Quijote', value: 1605 },
      { id: 'eeuu', label: 'la independencia de Estados Unidos', value: 1776 },
      { id: 'francia', label: 'el inicio de la Revolución Francesa', value: 1789 },
      { id: 'eiffel', label: 'la inauguración de la Torre Eiffel', value: 1889 },
      { id: 'avion', label: 'el primer vuelo de los hermanos Wright', value: 1903 },
      { id: 'titanic', label: 'el hundimiento del Titanic', value: 1912 },
      { id: 'penicilina', label: 'el descubrimiento de la penicilina', value: 1928 },
      { id: 'tv_color', label: 'la primera emisión masiva de TV en color en EE. UU.', value: 1954 },
      { id: 'sputnik', label: 'el lanzamiento del Sputnik 1', value: 1957 },
      { id: 'luna', label: 'el primer alunizaje del Apolo 11', value: 1969 },
      { id: 'web', label: 'el lanzamiento público de la Web', value: 1991 },
      { id: 'euro', label: 'la entrada en circulación del euro en billetes', value: 2002 },
      { id: 'iphone', label: 'el lanzamiento del primer iPhone', value: 2007 },
      { id: 'jwst', label: 'el lanzamiento del telescopio James Webb', value: 2021 },
    ],
  },

  // 17. SPORTS — Olympic/Regulation Dimensions (m)
  {
    packId: 'spo_dims',
    category: 'sports',
    metric: 'longitud oficial',
    unit: 'm',
    source: 'COI / Federaciones internacionales',
    minRatio: 1.2,
    maxRatio: 8.5,
    maxPairsPerEntity: 4,
    maxTotalPairs: 40,
    promptTemplate: (a, b) => `La longitud oficial de ${a} comparada con la de ${b} es...`,
    formatValue: (v) => `${v.toLocaleString('es-ES', { maximumFractionDigits: 1 })} m`,
    entities: [
      { id: 'pista_atl', label: 'una vuelta a pista de atletismo', value: 400 },
      { id: 'campo_fut', label: 'un campo de fútbol FIFA', value: 105 },
      { id: 'campo_rugby', label: 'un campo de rugby (sin zonas de marca)', value: 100 },
      { id: 'piscina_ol', label: 'una piscina olímpica', value: 50 },
      { id: 'balonmano', label: 'una pista de balonmano', value: 40 },
      { id: 'baloncesto', label: 'una pista de baloncesto FIBA', value: 28 },
      { id: 'tenis', label: 'una pista de tenis', value: 23.8 },
      { id: 'padel', label: 'una pista de pádel', value: 20 },
      { id: 'voleibol', label: 'una pista de voleibol', value: 18 },
      { id: 'badminton', label: 'una pista de bádminton', value: 13.4 },
      { id: 'porteria_fut', label: 'el ancho de una portería de fútbol', value: 7.3 },
      { id: 'mesa_ping', label: 'una mesa de ping-pong', value: 2.7 },
    ],
  },

  // 18. GEOGRAPHY — Country Land Elevation / Deepest Oceans (m)
  {
    packId: 'geo_oceans',
    category: 'geography',
    metric: 'profundidad máxima',
    unit: 'm',
    source: 'NOAA / IHO',
    minRatio: 1.15,
    maxRatio: 8.0,
    maxPairsPerEntity: 4,
    maxTotalPairs: 25,
    promptTemplate: (a, b) => `La profundidad máxima del ${a} comparada con la del ${b} es...`,
    formatValue: (v) => fmtNum(v, 'm'),
    entities: [
      { id: 'pacifico', label: 'océano Pacífico (Fosa de las Marianas)', value: 10984 },
      { id: 'atlantico', label: 'océano Atlántico (Fosa de Puerto Rico)', value: 8376 },
      { id: 'indico', label: 'océano Índico (Fosa de Java)', value: 7290 },
      { id: 'artico', label: 'océano Ártico', value: 5550 },
      { id: 'mediterraneo', label: 'mar Mediterráneo', value: 5109 },
      { id: 'baikal', label: 'lago Baikal', value: 1642 },
      { id: 'mar_rojo', label: 'mar Rojo', value: 3040 },
    ],
  },

  // 19. EVERYDAY / TECH — Data Sizes & Units (MB)
  {
    packId: 'tec_data',
    category: 'technology',
    metric: 'capacidad de almacenamiento',
    unit: 'MB',
    source: 'Historia informática / Estándares',
    minRatio: 1.8,
    maxRatio: 250.0,
    maxPairsPerEntity: 4,
    maxTotalPairs: 25,
    promptTemplate: (a, b) => `La capacidad de ${a} comparada con la de ${b} es...`,
    formatValue: (v) =>
      v >= 1_000_000
        ? `${(v / 1_000_000).toLocaleString('es-ES', { maximumFractionDigits: 1 })} TB`
        : v >= 1000
        ? `${(v / 1000).toLocaleString('es-ES', { maximumFractionDigits: 1 })} GB`
        : `${v} MB`,
    entities: [
      { id: 'disquete', label: 'un disquete clásico de 3,5"', value: 1.44 },
      { id: 'cd', label: 'un CD-ROM estándar', value: 700 },
      { id: 'dvd', label: 'un DVD de una capa', value: 4700 },
      { id: 'bluray', label: 'un disco Blu-ray estándar', value: 25000 },
      { id: 'ssd1tb', label: 'un SSD de 1 TB', value: 1000000 },
      { id: 'iphone128', label: 'un smartphone de 128 GB', value: 128000 },
      { id: 'usb32', label: 'un pendrive de 32 GB', value: 32000 },
    ],
  },

  // 20. INTERNET / POP — Platform Founding Year
  {
    packId: 'int_years',
    category: 'internet_pop',
    metric: 'año de lanzamiento',
    unit: '',
    source: 'Historia corporativa / Crunchbase',
    minRatio: 1.001,
    maxRatio: 1.1,
    maxPairsPerEntity: 5,
    maxTotalPairs: 55,
    promptTemplate: (a, b) => `El año de lanzamiento de ${a} comparado con el de ${b} es...`,
    formatValue: (v) => String(v),
    entities: [
      { id: 'amazon', label: 'Amazon', value: 1994 },
      { id: 'netflix', label: 'Netflix', value: 1997 },
      { id: 'google', label: 'Google', value: 1998 },
      { id: 'wikipedia', label: 'Wikipedia', value: 2001 },
      { id: 'linkedin', label: 'LinkedIn', value: 2003 },
      { id: 'facebook', label: 'Facebook', value: 2004 },
      { id: 'youtube', label: 'YouTube', value: 2005 },
      { id: 'twitter', label: 'Twitter', value: 2006 },
      { id: 'spotify', label: 'Spotify', value: 2008 },
      { id: 'whatsapp', label: 'WhatsApp', value: 2009 },
      { id: 'instagram', label: 'Instagram', value: 2010 },
      { id: 'twitch', label: 'Twitch', value: 2011 },
      { id: 'discord', label: 'Discord', value: 2015 },
      { id: 'tiktok', label: 'TikTok (internacional)', value: 2017 },
      { id: 'threads', label: 'Threads', value: 2023 },
    ],
  },

  // 21. HUMAN BODY — Organ / Body Measurements (normalized notes)
  {
    packId: 'hum_weight',
    category: 'human_body',
    metric: 'peso aproximado en un adulto',
    unit: 'g',
    source: 'Gray\'s Anatomy / Medicina estándar',
    minRatio: 1.25,
    maxRatio: 10.0,
    maxPairsPerEntity: 4,
    maxTotalPairs: 30,
    promptTemplate: (a, b) => `El peso medio en un adulto de ${a} comparado con el de ${b} es...`,
    formatValue: (v) => (v >= 1000 ? `${(v / 1000).toLocaleString('es-ES', { maximumFractionDigits: 2 })} kg` : `${v} g`),
    entities: [
      { id: 'piel', label: 'la piel completa', value: 4000 },
      { id: 'higado', label: 'el hígado', value: 1500 },
      { id: 'cerebro', label: 'el cerebro', value: 1350 },
      { id: 'pulmones', label: 'ambos pulmones juntos', value: 1100 },
      { id: 'corazon', label: 'el corazón', value: 300 },
      { id: 'bazo', label: 'el bazo', value: 180 },
      { id: 'rinon', label: 'un solo riñón', value: 140 },
      { id: 'estomago', label: 'el estómago vacío', value: 155 },
      { id: 'tiroides', label: 'la glándula tiroides', value: 20 },
    ],
  },

  // 22. COMPARISONS — Country GDP / Distances from Madrid (km)
  {
    packId: 'geo_dist_mad',
    category: 'comparisons',
    metric: 'distancia en línea recta desde Madrid',
    unit: 'km',
    source: 'Coordenadas geográficas / IGN',
    minRatio: 1.15,
    maxRatio: 8.5,
    maxPairsPerEntity: 5,
    maxTotalPairs: 80,
    promptTemplate: (a, b) => `La distancia en línea recta de Madrid a ${a} comparada con Madrid a ${b} es...`,
    formatValue: (v) => fmtNum(v, 'km'),
    entities: [
      { id: 'sidney', label: 'Sídney', value: 17680 },
      { id: 'tokio', label: 'Tokio', value: 10760 },
      { id: 'baires', label: 'Buenos Aires', value: 10040 },
      { id: 'mexico', label: 'Ciudad de México', value: 9070 },
      { id: 'bogota', label: 'Bogotá', value: 8030 },
      { id: 'miami', label: 'Miami', value: 7100 },
      { id: 'ny', label: 'Nueva York', value: 5760 },
      { id: 'moscu', label: 'Moscú', value: 3440 },
      { id: 'estambul', label: 'Estambul', value: 2740 },
      { id: 'atenas', label: 'Atenas', value: 2370 },
      { id: 'estocolmo', label: 'Estocolmo', value: 2590 },
      { id: 'berlin', label: 'Berlín', value: 1870 },
      { id: 'tenerife', label: 'Tenerife', value: 1750 },
      { id: 'roma', label: 'Roma', value: 1365 },
      { id: 'londres', label: 'Londres', value: 1265 },
      { id: 'paris', label: 'París', value: 1055 },
      { id: 'marrakech', label: 'Marrakech', value: 1015 },
      { id: 'palma', label: 'Palma de Mallorca', value: 550 },
      { id: 'barcelona', label: 'Barcelona', value: 505 },
      { id: 'lisboa', label: 'Lisboa', value: 502 },
      { id: 'sevilla', label: 'Sevilla', value: 390 },
      { id: 'bilbao', label: 'Bilbao', value: 325 },
      { id: 'valencia', label: 'Valencia', value: 302 },
    ],
  },
];

function generateComparisonsFromSpec(spec: ComparisonSpec): QdQuestion[] {
  const candidates: Array<{ a: NumericEntity; b: NumericEntity; ratio: number; key: string; score: number }> = [];

  for (let i = 0; i < spec.entities.length; i++) {
    for (let j = i + 1; j < spec.entities.length; j++) {
      const e1 = spec.entities[i];
      const e2 = spec.entities[j];
      if (e1.value === e2.value) continue;

      const maxV = Math.max(e1.value, e2.value);
      const minV = Math.min(e1.value, e2.value);
      const ratio = minV > 0 ? maxV / minV : 999;

      if (ratio < spec.minRatio || ratio > spec.maxRatio) continue;

      const sortedIds = [e1.id, e2.id].sort();
      const compKey = `${spec.packId}:${sortedIds[0]}__${sortedIds[1]}`;
      // Deterministic pseudo-random flip to guarantee ~50/50 MAYOR/MENOR balance
      const flip = (hashStr(compKey) & 1) === 1;
      const a = flip ? e2 : e1;
      const b = flip ? e1 : e2;
      const score = hashStr(`ord_${compKey}`);
      candidates.push({ a, b, ratio, key: compKey, score });
    }
  }

  // Spread across all entities fairly using deterministic hash order
  candidates.sort((x, y) => x.score - y.score);

  const entityUses = new Map<string, number>();
  const out: QdQuestion[] = [];

  for (const c of candidates) {
    if (out.length >= spec.maxTotalPairs) break;
    const ua = entityUses.get(c.a.id) || 0;
    const ub = entityUses.get(c.b.id) || 0;
    if (ua >= spec.maxPairsPerEntity || ub >= spec.maxPairsPerEntity) continue;

    entityUses.set(c.a.id, ua + 1);
    entityUses.set(c.b.id, ub + 1);

    const correctAnswer: 0 | 1 = c.a.value > c.b.value ? 0 : 1;
    const relWord = correctAnswer === 0 ? 'mayor' : 'menor';

    // Special difficulty for years / close numerical comparisons
    let diff = difficultyFromRatio(c.ratio);
    if (spec.metric.includes('año')) {
      const gap = Math.abs(c.a.value - c.b.value);
      diff = gap >= 40 ? 'easy' : gap >= 12 ? 'normal' : 'hard';
    }

    const explanation = `${c.a.label}: ${spec.formatValue(c.a.value)} frente a ${c.b.label}: ${spec.formatValue(c.b.value)} (${relWord}).`;

    out.push({
      id: `qd_hl_${spec.packId}_${String(out.length + 1).padStart(3, '0')}`,
      question: spec.promptTemplate(c.a.label, c.b.label),
      type: 'higher_lower',
      correctAnswer,
      explanation,
      category: spec.category,
      difficulty: diff,
      verifiedBasis: spec.source,
      comparisonKey: c.key,
    });
  }

  return out;
}

export const QD_HIGHER_LOWER_DATA: QdQuestion[] = SPECS.flatMap(generateComparisonsFromSpec);

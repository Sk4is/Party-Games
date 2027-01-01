/**
 * Normalization, synonym/regional equivalence, gibberish detection,
 * first-letter checking, and conservative typo matching for ALTO EL LÁPIZ.
 */

const LEADING_ARTICLES = /^(el|la|los|las|un|una|unos|unas|the)\s+/;

/** Spanish / LatAm regional aliases, abbreviations, and common synonyms */
export const ALTO_GLOBAL_EQUIVALENCES: Record<string, string> = {
  // Transport & vehicles
  auto: 'coche',
  automovil: 'coche',
  carro: 'coche',
  coche: 'coche',
  bici: 'bicicleta',
  moto: 'motocicleta',
  bus: 'autobus',
  colectivo: 'autobus',
  guagua: 'autobus',
  micro: 'autobus',
  subte: 'metro',
  subterraneo: 'metro',
  barca: 'barco',
  buque: 'barco',
  navio: 'barco',
  heli: 'helicoptero',
  // Tech & everyday objects
  movil: 'telefono movil',
  celular: 'telefono movil',
  smartphone: 'telefono movil',
  celu: 'telefono movil',
  computadora: 'ordenador',
  computador: 'ordenador',
  pc: 'ordenador',
  laptop: 'portatil',
  ordenador: 'ordenador',
  tv: 'televisor',
  tele: 'televisor',
  television: 'televisor',
  lentes: 'gafas',
  anteojos: 'gafas',
  espejuelos: 'gafas',
  heladera: 'nevera',
  refrigerador: 'nevera',
  frigorifico: 'nevera',
  refri: 'nevera',
  nevera: 'nevera',
  foco: 'bombilla',
  birome: 'boligrafo',
  lapicera: 'boligrafo',
  lapicero: 'boligrafo',
  boli: 'boligrafo',
  engrapadora: 'grapadora',
  abrochadora: 'grapadora',
  borrador: 'goma',
  cartuchera: 'estuche',
  libreta: 'cuaderno',
  valija: 'maleta',
  // Food, fruit, veg, kitchen
  papa: 'patata',
  papas: 'patata',
  patatas: 'patata',
  palta: 'aguacate',
  durazno: 'melocoton',
  frutilla: 'fresa',
  elote: 'maiz',
  choclo: 'maiz',
  anana: 'pina',
  patilla: 'sandia',
  zapallo: 'calabaza',
  auyama: 'calabaza',
  banana: 'platano',
  banano: 'platano',
  cambur: 'platano',
  guineo: 'platano',
  jitomate: 'tomate',
  damasco: 'albaricoque',
  toronja: 'pomelo',
  oliva: 'aceituna',
  olivas: 'aceituna',
  tupper: 'taper',
  tupperware: 'taper',
  fiambrera: 'taper',
  escurridor: 'colador',
  pava: 'hervidor',
  palo: 'rodillo',
  'palo de amasar': 'rodillo',
  cacerola: 'olla',
  sartencita: 'sarten',
  // Countries & cities
  'ee uu': 'estados unidos',
  eeuu: 'estados unidos',
  usa: 'estados unidos',
  'u s a': 'estados unidos',
  eua: 'estados unidos',
  'estados unidos de america': 'estados unidos',
  uk: 'reino unido',
  'gran bretana': 'reino unido',
  inglaterra: 'reino unido',
  holanda: 'paises bajos',
  rd: 'republica dominicana',
  cdmx: 'ciudad de mexico',
  df: 'ciudad de mexico',
  nyc: 'nueva york',
  mejico: 'mexico',
  // Sports & instruments & animals
  basquet: 'baloncesto',
  basquetbol: 'baloncesto',
  basketball: 'baloncesto',
  soccer: 'futbol',
  balompie: 'futbol',
  voley: 'voleibol',
  volley: 'voleibol',
  'ping pong': 'tenis de mesa',
  pingpong: 'tenis de mesa',
  chelo: 'violonchelo',
  cello: 'violonchelo',
  saxo: 'saxofon',
  alacran: 'escorpion',
  carpincho: 'capibara',
  zorrillo: 'mofeta',
  picaflor: 'colibri',
  catarina: 'mariquita',
  // Clothing, bath, beach, brands
  playera: 'camiseta',
  remera: 'camiseta',
  polera: 'camiseta',
  chamarra: 'chaqueta',
  campera: 'chaqueta',
  pantalones: 'pantalon',
  tenis: 'zapatillas',
  parasol: 'sombrilla',
  quitasol: 'sombrilla',
  balde: 'cubo',
  dentifrico: 'pasta de dientes',
  vater: 'inodoro',
  retrete: 'inodoro',
  barca_fc: 'fc barcelona',
  barcelona: 'fc barcelona',
  'fc barcelona': 'fc barcelona',
  'f c barcelona': 'fc barcelona',
  barza: 'fc barcelona',
  // Abbreviations
  vw: 'volkswagen',
  hm: 'h m',
  mcdonalds: 'mcdonald s',
  cr7: 'cristiano ronaldo',
  messi: 'lionel messi',
  nadal: 'rafael nadal',
  'rafa nadal': 'rafael nadal',
  jlo: 'jennifer lopez',
  // Colors
  beis: 'beige',
  kaki: 'caqui',
  // People / names common short forms
  paco: 'francisco',
  pepe: 'jose',
  nacho: 'ignacio',
  rafa: 'rafael',
  santi: 'santiago',
  dona: 'rosquilla',
  donut: 'rosquilla',
};

export function normalizeAltoText(raw: string): string {
  if (!raw) return '';
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’`´]/g, ' ')
    .replace(/["“”«»()[\]{}]/g, ' ')
    .replace(/[.,;:!?¿¡/\\|_+*=~@#%^&<>-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function stripLeadingArticle(normalized: string): string {
  return normalized.replace(LEADING_ARTICLES, '').trim();
}

/** Canonical starting letter ignoring Spanish accents and leading articles */
export function getAltoStartingLetter(raw: string): string {
  const clean = stripLeadingArticle(normalizeAltoText(raw));
  if (!clean) return '';
  return clean.charAt(0).toUpperCase();
}

const INVARIANT_AS_WORDS = new Set([
  'lucas', 'tomas', 'nicolas', 'matias', 'elias', 'jonas', 'jeremias',
  'isaias', 'tobias', 'zacarias', 'atlas', 'mecenas', 'alias', 'compas',
  'detras', 'ademas', 'jamas', 'quiza', 'quizas', 'texas', 'dallas',
  'las vegas', 'honduras', 'bahamas', 'filipinas', 'maldivas', 'comoras',
  'seychelles', 'paraguas', 'parabrisas', 'lavavajillas', 'microondas',
  'sacacorchos', 'guardabarros', 'cumpleanos', 'cortacesped',
]);

/** Conservative Spanish singularization */
export function toSingularSpanish(token: string): string {
  if (token.length <= 3) return token;
  if (INVARIANT_AS_WORDS.has(token)) return token;
  if (token.endsWith('ces') && token.length > 5) return `${token.slice(0, -3)}z`;
  if (token.endsWith('iones') && token.length > 6) return `${token.slice(0, -5)}ion`;
  if (token.endsWith('es') && /[lndrjsz]es$/.test(token) && token.length > 4) {
    return token.slice(0, -2);
  }
  if (
    token.endsWith('s') &&
    !token.endsWith('ss') &&
    !token.endsWith('is') &&
    !token.endsWith('us') &&
    token.length > 3
  ) {
    return token.slice(0, -1);
  }
  return token;
}

export function singularizePhrase(normalized: string): string {
  const parts = normalized.split(' ').filter(Boolean);
  if (parts.length === 0) return '';
  const last = parts[parts.length - 1];
  const sing = toSingularSpanish(last);
  parts[parts.length - 1] = sing;
  return parts.join(' ');
}

/**
 * Produces the canonical comparison key used strictly for duplicate detection
 * within the same category & round. Equivalent spellings, accents, articles,
 * singular/plural forms, and regional aliases collapse to the exact same key.
 */
export function buildDuplicateCanonicalKey(
  raw: string,
  categoryAliasToCanonical?: Map<string, string>
): string {
  const norm = normalizeAltoText(raw);
  if (!norm) return '';
  const noArt = stripLeadingArticle(norm);
  const sing = singularizePhrase(noArt);

  // Check category-specific canonical alias map first
  if (categoryAliasToCanonical) {
    const direct =
      categoryAliasToCanonical.get(norm) ||
      categoryAliasToCanonical.get(noArt) ||
      categoryAliasToCanonical.get(sing);
    if (direct) return direct;
  }

  // Global synonym / regional equivalence map
  const globalMatch =
    ALTO_GLOBAL_EQUIVALENCES[norm] ||
    ALTO_GLOBAL_EQUIVALENCES[noArt] ||
    ALTO_GLOBAL_EQUIVALENCES[sing];
  if (globalMatch) {
    const canonGlobal = singularizePhrase(stripLeadingArticle(normalizeAltoText(globalMatch)));
    if (categoryAliasToCanonical) {
      return categoryAliasToCanonical.get(canonGlobal) || canonGlobal;
    }
    return canonGlobal;
  }

  return sing || noArt || norm;
}

/** Damerau-Levenshtein edit distance for catching minor typos */
export function damerauLevenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        dp[i][j] = Math.min(dp[i][j], dp[i - 2][j - 2] + cost);
      }
    }
  }
  return dp[m][n];
}

export function stringSimilarity(a: string, b: string): number {
  const maxLen = Math.max(a.length, b.length);
  if (maxLen === 0) return 1;
  return 1 - damerauLevenshtein(a, b) / maxLen;
}

/**
 * Rejects obvious keyboard mashes, consonant-only gibberish, repeated-letter
 * nonsense, or strings without enough real alphabetic content.
 */
export function isObviousGibberish(raw: string): boolean {
  const clean = normalizeAltoText(raw);
  if (!clean) return true;
  const compact = clean.replace(/\s+/g, '');
  if (compact.length < 2) return true;
  if (/^\d+$/.test(compact)) return true;

  // Same character repeated 4+ times (e.g. "aaaa", "xxxxxx")
  if (/(.)\1{3,}/.test(compact)) return true;

  // Keyboard smash substrings
  const mashes = [
    'asdf', 'qwer', 'zxcv', 'sdfg', 'dfgh', 'fghj', 'hjkl', 'qwerty', 'azerty',
    'lkjh', 'mnbv', 'poiu', 'jklm', 'aaaa', 'zzzz', 'xxxx', 'vvvv', 'bbbb',
  ];
  if (mashes.some((m) => compact.includes(m))) return true;

  // Check if any token of length >= 4 has zero vowels (allows short acronyms like "KFC", "BMW", "PSG", "TV", "CD", "LG", "HP", "VW", "DS", "BTS", "RM", "DJ")
  const tokens = clean.split(' ').filter(Boolean);
  for (const tok of tokens) {
    if (tok.length >= 5 && !/[aeiouy]/.test(tok)) return true;
    // Alternating absurd consonant runs >= 5 (e.g. "bcdfg", "xkptq")
    if (/[bcdfghjklmnpqrstvwxz]{6,}/.test(tok)) return true;
  }

  return false;
}

/** Collapse accidental triple+ letters (e.g. "gaaato" -> "gato") */
export function collapseRepeats(norm: string): string {
  return norm.replace(/(.)\1{2,}/g, '$1$1').replace(/(.)\1+/g, '$1');
}

export function getAltoVariants(norm: string): string[] {
  const out = new Set<string>();
  const clean = normalizeAltoText(norm);
  if (!clean) return [];
  out.add(clean);
  const noArt = stripLeadingArticle(clean);
  if (noArt) out.add(noArt);
  const sing = singularizePhrase(noArt);
  if (sing) out.add(sing);
  const eq = ALTO_GLOBAL_EQUIVALENCES[clean] || ALTO_GLOBAL_EQUIVALENCES[noArt] || ALTO_GLOBAL_EQUIVALENCES[sing];
  if (eq) {
    const eqNorm = normalizeAltoText(eq);
    out.add(eqNorm);
    out.add(stripLeadingArticle(eqNorm));
    out.add(singularizePhrase(stripLeadingArticle(eqNorm)));
  }
  return Array.from(out).filter(Boolean);
}

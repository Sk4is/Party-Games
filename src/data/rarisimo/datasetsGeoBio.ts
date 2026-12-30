export type BaseFamiliarity = 1 | 2 | 3 | 4 | 5 | 6;

export interface GeoCountryEntry {
  id: string;
  label: string;
  aliases: string[];
  continent: 'europa' | 'america' | 'asia' | 'africa' | 'oceania';
  subregion?: 'norteamerica' | 'sudamerica' | 'centroamerica-caribe';
  island?: boolean;
  landlocked?: boolean;
  spanishSpeaking?: boolean;
  southernHemisphere?: boolean;
  baseFamiliarity: BaseFamiliarity;
  familyFriendly: boolean;
}

export interface GeoCityEntry {
  id: string;
  label: string;
  aliases: string[];
  country: string;
  continent: 'europa' | 'america' | 'asia' | 'africa' | 'oceania';
  capital?: boolean;
  coastal?: boolean;
  baseFamiliarity: BaseFamiliarity;
  familyFriendly: boolean;
}

export interface AnimalEntry {
  id: string;
  label: string;
  aliases: string[];
  animalClass: 'mamifero' | 'ave' | 'reptil' | 'anfibio' | 'pez' | 'invertebrado';
  continents: ('europa' | 'america' | 'asia' | 'africa' | 'oceania' | 'oceano')[];
  aquatic?: boolean;
  nocturnal?: boolean;
  venomous?: boolean;
  canFly?: boolean;
  herbivore?: boolean;
  predator?: boolean;
  baseFamiliarity: BaseFamiliarity;
  familyFriendly: boolean;
}

export interface ScienceElementEntry {
  id: string;
  label: string;
  aliases: string[];
  symbol: string;
  atomicNumber: number;
  group: 'metal' | 'gas-noble' | 'no-metal' | 'halogeno' | 'metaloide' | 'alcalino';
  stateAtRoomTemp: 'solido' | 'liquido' | 'gas';
  preciousOrCommon?: boolean;
  baseFamiliarity: BaseFamiliarity;
  familyFriendly: boolean;
}

export interface SpaceObjectEntry {
  id: string;
  label: string;
  aliases: string[];
  kind: 'planeta' | 'planeta-enano' | 'luna' | 'estrella' | 'constelacion' | 'galaxia';
  hasRings?: boolean;
  baseFamiliarity: BaseFamiliarity;
  familyFriendly: boolean;
}

export interface BodyPartEntry {
  id: string;
  label: string;
  aliases: string[];
  kind: 'organo' | 'hueso' | 'musculo';
  region: 'cabeza' | 'tronco' | 'extremidades';
  baseFamiliarity: BaseFamiliarity;
  familyFriendly: boolean;
}

export const GEO_COUNTRIES: GeoCountryEntry[] = [
  // EUROPA
  { id: 'es', label: 'España', aliases: ['Espana', 'Reino de España'], continent: 'europa', spanishSpeaking: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'fr', label: 'Francia', aliases: ['República Francesa'], continent: 'europa', baseFamiliarity: 1, familyFriendly: true },
  { id: 'it', label: 'Italia', aliases: ['República Italiana'], continent: 'europa', baseFamiliarity: 1, familyFriendly: true },
  { id: 'de', label: 'Alemania', aliases: ['República Federal de Alemania'], continent: 'europa', baseFamiliarity: 1, familyFriendly: true },
  { id: 'pt', label: 'Portugal', aliases: ['República Portuguesa'], continent: 'europa', baseFamiliarity: 1, familyFriendly: true },
  { id: 'gb', label: 'Reino Unido', aliases: ['Gran Bretaña', 'UK', 'Inglaterra', 'Reino Unido de Gran Bretaña'], continent: 'europa', island: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'gr', label: 'Grecia', aliases: ['República Helénica'], continent: 'europa', baseFamiliarity: 2, familyFriendly: true },
  { id: 'nl', label: 'Países Bajos', aliases: ['Holanda', 'Paises Bajos'], continent: 'europa', baseFamiliarity: 2, familyFriendly: true },
  { id: 'be', label: 'Bélgica', aliases: ['Belgica'], continent: 'europa', baseFamiliarity: 2, familyFriendly: true },
  { id: 'ch', label: 'Suiza', aliases: ['Confederación Suiza'], continent: 'europa', landlocked: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'at', label: 'Austria', aliases: [], continent: 'europa', landlocked: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'pl', label: 'Polonia', aliases: [], continent: 'europa', baseFamiliarity: 2, familyFriendly: true },
  { id: 'se', label: 'Suecia', aliases: [], continent: 'europa', baseFamiliarity: 2, familyFriendly: true },
  { id: 'no', label: 'Noruega', aliases: [], continent: 'europa', baseFamiliarity: 2, familyFriendly: true },
  { id: 'dk', label: 'Dinamarca', aliases: [], continent: 'europa', baseFamiliarity: 3, familyFriendly: true },
  { id: 'fi', label: 'Finlandia', aliases: [], continent: 'europa', baseFamiliarity: 2, familyFriendly: true },
  { id: 'ie', label: 'Irlanda', aliases: ['Eire'], continent: 'europa', island: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'is', label: 'Islandia', aliases: [], continent: 'europa', island: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'cz', label: 'Chequia', aliases: ['República Checa', 'Republica Checa'], continent: 'europa', landlocked: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'hu', label: 'Hungría', aliases: ['Hungria'], continent: 'europa', landlocked: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'ro', label: 'Rumanía', aliases: ['Rumania'], continent: 'europa', baseFamiliarity: 3, familyFriendly: true },
  { id: 'bg', label: 'Bulgaria', aliases: [], continent: 'europa', baseFamiliarity: 3, familyFriendly: true },
  { id: 'hr', label: 'Croacia', aliases: [], continent: 'europa', baseFamiliarity: 3, familyFriendly: true },
  { id: 'rs', label: 'Serbia', aliases: [], continent: 'europa', landlocked: true, baseFamiliarity: 4, familyFriendly: true },
  { id: 'sk', label: 'Eslovaquia', aliases: [], continent: 'europa', landlocked: true, baseFamiliarity: 4, familyFriendly: true },
  { id: 'si', label: 'Eslovenia', aliases: [], continent: 'europa', baseFamiliarity: 4, familyFriendly: true },
  { id: 'ee', label: 'Estonia', aliases: [], continent: 'europa', baseFamiliarity: 4, familyFriendly: true },
  { id: 'lv', label: 'Letonia', aliases: [], continent: 'europa', baseFamiliarity: 4, familyFriendly: true },
  { id: 'lt', label: 'Lituania', aliases: [], continent: 'europa', baseFamiliarity: 4, familyFriendly: true },
  { id: 'ua', label: 'Ucrania', aliases: [], continent: 'europa', baseFamiliarity: 2, familyFriendly: true },
  { id: 'mt', label: 'Malta', aliases: [], continent: 'europa', island: true, baseFamiliarity: 4, familyFriendly: true },
  { id: 'cy', label: 'Chipre', aliases: [], continent: 'europa', island: true, baseFamiliarity: 4, familyFriendly: true },
  { id: 'lu', label: 'Luxemburgo', aliases: [], continent: 'europa', landlocked: true, baseFamiliarity: 4, familyFriendly: true },
  { id: 'ad', label: 'Andorra', aliases: [], continent: 'europa', landlocked: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'mc', label: 'Mónaco', aliases: ['Monaco'], continent: 'europa', baseFamiliarity: 3, familyFriendly: true },
  { id: 'al', label: 'Albania', aliases: [], continent: 'europa', baseFamiliarity: 4, familyFriendly: true },
  { id: 'mk', label: 'Macedonia del Norte', aliases: ['Macedonia'], continent: 'europa', landlocked: true, baseFamiliarity: 5, familyFriendly: true },
  { id: 'me', label: 'Montenegro', aliases: [], continent: 'europa', baseFamiliarity: 5, familyFriendly: true },
  { id: 'md', label: 'Moldavia', aliases: ['República de Moldavia'], continent: 'europa', landlocked: true, baseFamiliarity: 5, familyFriendly: true },
  { id: 'li', label: 'Liechtenstein', aliases: [], continent: 'europa', landlocked: true, baseFamiliarity: 6, familyFriendly: true },
  { id: 'sm', label: 'San Marino', aliases: [], continent: 'europa', landlocked: true, baseFamiliarity: 5, familyFriendly: true },
  { id: 'va', label: 'Ciudad del Vaticano', aliases: ['Vaticano', 'El Vaticano'], continent: 'europa', landlocked: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'by', label: 'Bielorrusia', aliases: ['Belarús', 'Belarus'], continent: 'europa', landlocked: true, baseFamiliarity: 4, familyFriendly: true },

  // AMÉRICA
  { id: 'us', label: 'Estados Unidos', aliases: ['EE. UU.', 'EEUU', 'USA', 'US', 'Estados Unidos de América', 'EUA'], continent: 'america', subregion: 'norteamerica', baseFamiliarity: 1, familyFriendly: true },
  { id: 'mx', label: 'México', aliases: ['Mexico', 'Mejico', 'Estados Unidos Mexicanos'], continent: 'america', subregion: 'norteamerica', spanishSpeaking: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'ca', label: 'Canadá', aliases: ['Canada'], continent: 'america', subregion: 'norteamerica', baseFamiliarity: 1, familyFriendly: true },
  { id: 'br', label: 'Brasil', aliases: ['Brazil'], continent: 'america', subregion: 'sudamerica', southernHemisphere: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'ar', label: 'Argentina', aliases: ['República Argentina'], continent: 'america', subregion: 'sudamerica', spanishSpeaking: true, southernHemisphere: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'co', label: 'Colombia', aliases: [], continent: 'america', subregion: 'sudamerica', spanishSpeaking: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'cl', label: 'Chile', aliases: [], continent: 'america', subregion: 'sudamerica', spanishSpeaking: true, southernHemisphere: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'pe', label: 'Perú', aliases: ['Peru'], continent: 'america', subregion: 'sudamerica', spanishSpeaking: true, southernHemisphere: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 've', label: 'Venezuela', aliases: [], continent: 'america', subregion: 'sudamerica', spanishSpeaking: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'ec', label: 'Ecuador', aliases: [], continent: 'america', subregion: 'sudamerica', spanishSpeaking: true, southernHemisphere: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'uy', label: 'Uruguay', aliases: [], continent: 'america', subregion: 'sudamerica', spanishSpeaking: true, southernHemisphere: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'py', label: 'Paraguay', aliases: [], continent: 'america', subregion: 'sudamerica', landlocked: true, spanishSpeaking: true, southernHemisphere: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'bo', label: 'Bolivia', aliases: [], continent: 'america', subregion: 'sudamerica', landlocked: true, spanishSpeaking: true, southernHemisphere: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'cu', label: 'Cuba', aliases: [], continent: 'america', subregion: 'centroamerica-caribe', island: true, spanishSpeaking: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'do', label: 'República Dominicana', aliases: ['Republica Dominicana', 'RD'], continent: 'america', subregion: 'centroamerica-caribe', island: true, spanishSpeaking: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'cr', label: 'Costa Rica', aliases: [], continent: 'america', subregion: 'centroamerica-caribe', spanishSpeaking: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'pa', label: 'Panamá', aliases: ['Panama'], continent: 'america', subregion: 'centroamerica-caribe', spanishSpeaking: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'gt', label: 'Guatemala', aliases: [], continent: 'america', subregion: 'centroamerica-caribe', spanishSpeaking: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'hn', label: 'Honduras', aliases: [], continent: 'america', subregion: 'centroamerica-caribe', spanishSpeaking: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'sv', label: 'El Salvador', aliases: ['Salvador'], continent: 'america', subregion: 'centroamerica-caribe', spanishSpeaking: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'ni', label: 'Nicaragua', aliases: [], continent: 'america', subregion: 'centroamerica-caribe', spanishSpeaking: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'jm', label: 'Jamaica', aliases: [], continent: 'america', subregion: 'centroamerica-caribe', island: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'ht', label: 'Haití', aliases: ['Haiti'], continent: 'america', subregion: 'centroamerica-caribe', island: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'bs', label: 'Bahamas', aliases: ['Las Bahamas'], continent: 'america', subregion: 'centroamerica-caribe', island: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'bb', label: 'Barbados', aliases: [], continent: 'america', subregion: 'centroamerica-caribe', island: true, baseFamiliarity: 4, familyFriendly: true },
  { id: 'bz', label: 'Belice', aliases: ['Belize'], continent: 'america', subregion: 'centroamerica-caribe', baseFamiliarity: 4, familyFriendly: true },
  { id: 'gy', label: 'Guyana', aliases: [], continent: 'america', subregion: 'sudamerica', baseFamiliarity: 5, familyFriendly: true },
  { id: 'sr', label: 'Surinam', aliases: ['Suriname'], continent: 'america', subregion: 'sudamerica', baseFamiliarity: 6, familyFriendly: true },
  { id: 'tt', label: 'Trinidad y Tobago', aliases: ['Trinidad'], continent: 'america', subregion: 'centroamerica-caribe', island: true, baseFamiliarity: 4, familyFriendly: true },
  { id: 'lc', label: 'Santa Lucía', aliases: ['Santa Lucia'], continent: 'america', subregion: 'centroamerica-caribe', island: true, baseFamiliarity: 5, familyFriendly: true },
  { id: 'ag', label: 'Antigua y Barbuda', aliases: [], continent: 'america', subregion: 'centroamerica-caribe', island: true, baseFamiliarity: 6, familyFriendly: true },

  // ASIA
  { id: 'jp', label: 'Japón', aliases: ['Japon', 'Nipón'], continent: 'asia', island: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'cn', label: 'China', aliases: ['República Popular China'], continent: 'asia', baseFamiliarity: 1, familyFriendly: true },
  { id: 'in', label: 'India', aliases: [], continent: 'asia', baseFamiliarity: 1, familyFriendly: true },
  { id: 'kr', label: 'Corea del Sur', aliases: ['Corea', 'Surcorea'], continent: 'asia', baseFamiliarity: 1, familyFriendly: true },
  { id: 'th', label: 'Tailandia', aliases: [], continent: 'asia', baseFamiliarity: 2, familyFriendly: true },
  { id: 'vn', label: 'Vietnam', aliases: [], continent: 'asia', baseFamiliarity: 2, familyFriendly: true },
  { id: 'ph', label: 'Filipinas', aliases: ['Las Filipinas'], continent: 'asia', island: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'id', label: 'Indonesia', aliases: [], continent: 'asia', island: true, southernHemisphere: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'my', label: 'Malasia', aliases: [], continent: 'asia', baseFamiliarity: 3, familyFriendly: true },
  { id: 'sg', label: 'Singapur', aliases: [], continent: 'asia', island: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'tr', label: 'Turquía', aliases: ['Turquia', 'Türkiye'], continent: 'asia', baseFamiliarity: 2, familyFriendly: true },
  { id: 'il', label: 'Israel', aliases: [], continent: 'asia', baseFamiliarity: 2, familyFriendly: true },
  { id: 'sa', label: 'Arabia Saudita', aliases: ['Arabia Saudí', 'Arabia Saudi'], continent: 'asia', baseFamiliarity: 2, familyFriendly: true },
  { id: 'ae', label: 'Emiratos Árabes Unidos', aliases: ['Emiratos Árabes', 'EAU', 'UAE'], continent: 'asia', baseFamiliarity: 2, familyFriendly: true },
  { id: 'qa', label: 'Catar', aliases: ['Qatar'], continent: 'asia', baseFamiliarity: 3, familyFriendly: true },
  { id: 'jo', label: 'Jordania', aliases: [], continent: 'asia', baseFamiliarity: 3, familyFriendly: true },
  { id: 'pk', label: 'Pakistán', aliases: ['Pakistan'], continent: 'asia', baseFamiliarity: 3, familyFriendly: true },
  { id: 'ir', label: 'Irán', aliases: ['Iran', 'Persia'], continent: 'asia', baseFamiliarity: 3, familyFriendly: true },
  { id: 'iq', label: 'Irak', aliases: ['Iraq'], continent: 'asia', baseFamiliarity: 3, familyFriendly: true },
  { id: 'np', label: 'Nepal', aliases: [], continent: 'asia', landlocked: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'mn', label: 'Mongolia', aliases: [], continent: 'asia', landlocked: true, baseFamiliarity: 4, familyFriendly: true },
  { id: 'kz', label: 'Kazajistán', aliases: ['Kazajstan', 'Kazajstán'], continent: 'asia', landlocked: true, baseFamiliarity: 4, familyFriendly: true },
  { id: 'lk', label: 'Sri Lanka', aliases: ['Ceilán'], continent: 'asia', island: true, baseFamiliarity: 4, familyFriendly: true },
  { id: 'mv', label: 'Maldivas', aliases: ['Las Maldivas'], continent: 'asia', island: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'kh', label: 'Camboya', aliases: [], continent: 'asia', baseFamiliarity: 4, familyFriendly: true },
  { id: 'la', label: 'Laos', aliases: [], continent: 'asia', landlocked: true, baseFamiliarity: 5, familyFriendly: true },
  { id: 'bt', label: 'Bután', aliases: ['Bhután', 'Butan'], continent: 'asia', landlocked: true, baseFamiliarity: 5, familyFriendly: true },
  { id: 'bd', label: 'Bangladés', aliases: ['Bangladesh'], continent: 'asia', baseFamiliarity: 4, familyFriendly: true },
  { id: 'mm', label: 'Myanmar', aliases: ['Birmania'], continent: 'asia', baseFamiliarity: 4, familyFriendly: true },
  { id: 'uz', label: 'Uzbekistán', aliases: ['Uzbekistan'], continent: 'asia', landlocked: true, baseFamiliarity: 5, familyFriendly: true },
  { id: 'kg', label: 'Kirguistán', aliases: ['Kirguizistán'], continent: 'asia', landlocked: true, baseFamiliarity: 6, familyFriendly: true },
  { id: 'bn', label: 'Brunéi', aliases: ['Brunei'], continent: 'asia', baseFamiliarity: 6, familyFriendly: true },
  { id: 'om', label: 'Omán', aliases: ['Oman'], continent: 'asia', baseFamiliarity: 5, familyFriendly: true },
  { id: 'am', label: 'Armenia', aliases: [], continent: 'asia', landlocked: true, baseFamiliarity: 4, familyFriendly: true },
  { id: 'ge', label: 'Georgia', aliases: [], continent: 'asia', baseFamiliarity: 4, familyFriendly: true },
  { id: 'tl', label: 'Timor Oriental', aliases: ['Timor-Leste'], continent: 'asia', island: true, southernHemisphere: true, baseFamiliarity: 6, familyFriendly: true },

  // ÁFRICA
  { id: 'eg', label: 'Egipto', aliases: [], continent: 'africa', baseFamiliarity: 1, familyFriendly: true },
  { id: 'ma', label: 'Marruecos', aliases: [], continent: 'africa', baseFamiliarity: 1, familyFriendly: true },
  { id: 'za', label: 'Sudáfrica', aliases: ['Sudafrica', 'África del Sur'], continent: 'africa', southernHemisphere: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'ke', label: 'Kenia', aliases: ['Kenya'], continent: 'africa', southernHemisphere: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'ng', label: 'Nigeria', aliases: [], continent: 'africa', baseFamiliarity: 2, familyFriendly: true },
  { id: 'mg', label: 'Madagascar', aliases: [], continent: 'africa', island: true, southernHemisphere: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'sn', label: 'Senegal', aliases: [], continent: 'africa', baseFamiliarity: 3, familyFriendly: true },
  { id: 'gh', label: 'Ghana', aliases: [], continent: 'africa', baseFamiliarity: 3, familyFriendly: true },
  { id: 'tn', label: 'Túnez', aliases: ['Tunez'], continent: 'africa', baseFamiliarity: 2, familyFriendly: true },
  { id: 'dz', label: 'Argelia', aliases: [], continent: 'africa', baseFamiliarity: 3, familyFriendly: true },
  { id: 'et', label: 'Etiopía', aliases: ['Etiopia'], continent: 'africa', landlocked: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'tz', label: 'Tanzania', aliases: [], continent: 'africa', southernHemisphere: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'cm', label: 'Camerún', aliases: ['Camerun'], continent: 'africa', baseFamiliarity: 3, familyFriendly: true },
  { id: 'ci', label: 'Costa de Marfil', aliases: ["Côte d'Ivoire"], continent: 'africa', baseFamiliarity: 3, familyFriendly: true },
  { id: 'ao', label: 'Angola', aliases: [], continent: 'africa', southernHemisphere: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'mz', label: 'Mozambique', aliases: [], continent: 'africa', southernHemisphere: true, baseFamiliarity: 4, familyFriendly: true },
  { id: 'na', label: 'Namibia', aliases: [], continent: 'africa', southernHemisphere: true, baseFamiliarity: 4, familyFriendly: true },
  { id: 'bw', label: 'Botsuana', aliases: ['Botswana'], continent: 'africa', landlocked: true, southernHemisphere: true, baseFamiliarity: 4, familyFriendly: true },
  { id: 'zw', label: 'Zimbabue', aliases: ['Zimbabwe'], continent: 'africa', landlocked: true, southernHemisphere: true, baseFamiliarity: 4, familyFriendly: true },
  { id: 'ug', label: 'Uganda', aliases: [], continent: 'africa', landlocked: true, baseFamiliarity: 4, familyFriendly: true },
  { id: 'rw', label: 'Ruanda', aliases: ['Rwanda'], continent: 'africa', landlocked: true, southernHemisphere: true, baseFamiliarity: 4, familyFriendly: true },
  { id: 'gq', label: 'Guinea Ecuatorial', aliases: [], continent: 'africa', spanishSpeaking: true, baseFamiliarity: 4, familyFriendly: true },
  { id: 'cv', label: 'Cabo Verde', aliases: [], continent: 'africa', island: true, baseFamiliarity: 4, familyFriendly: true },
  { id: 'mu', label: 'Mauricio', aliases: ['Islas Mauricio'], continent: 'africa', island: true, southernHemisphere: true, baseFamiliarity: 5, familyFriendly: true },
  { id: 'sc', label: 'Seychelles', aliases: [], continent: 'africa', island: true, southernHemisphere: true, baseFamiliarity: 5, familyFriendly: true },
  { id: 'ml', label: 'Mali', aliases: ['Malí'], continent: 'africa', landlocked: true, baseFamiliarity: 4, familyFriendly: true },
  { id: 'zm', label: 'Zambia', aliases: [], continent: 'africa', landlocked: true, southernHemisphere: true, baseFamiliarity: 5, familyFriendly: true },
  { id: 'ga', label: 'Gabón', aliases: ['Gabon'], continent: 'africa', baseFamiliarity: 5, familyFriendly: true },
  { id: 'ls', label: 'Lesoto', aliases: ['Lesotho'], continent: 'africa', landlocked: true, southernHemisphere: true, baseFamiliarity: 6, familyFriendly: true },
  { id: 'dj', label: 'Yibuti', aliases: ['Djibouti'], continent: 'africa', baseFamiliarity: 6, familyFriendly: true },
  { id: 'sz', label: 'Esuatini', aliases: ['Suazilandia'], continent: 'africa', landlocked: true, southernHemisphere: true, baseFamiliarity: 6, familyFriendly: true },
  { id: 'km', label: 'Comoras', aliases: [], continent: 'africa', island: true, southernHemisphere: true, baseFamiliarity: 6, familyFriendly: true },
  { id: 'st', label: 'Santo Tomé y Príncipe', aliases: ['Santo Tomé'], continent: 'africa', island: true, baseFamiliarity: 6, familyFriendly: true },

  // OCEANÍA
  { id: 'au', label: 'Australia', aliases: [], continent: 'oceania', island: true, southernHemisphere: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'nz', label: 'Nueva Zelanda', aliases: ['Nueva Zelandia'], continent: 'oceania', island: true, southernHemisphere: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'fj', label: 'Fiyi', aliases: ['Fiji'], continent: 'oceania', island: true, southernHemisphere: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'pg', label: 'Papúa Nueva Guinea', aliases: ['Papua Nueva Guinea'], continent: 'oceania', island: true, southernHemisphere: true, baseFamiliarity: 4, familyFriendly: true },
  { id: 'ws', label: 'Samoa', aliases: [], continent: 'oceania', island: true, southernHemisphere: true, baseFamiliarity: 4, familyFriendly: true },
  { id: 'to', label: 'Tonga', aliases: [], continent: 'oceania', island: true, southernHemisphere: true, baseFamiliarity: 5, familyFriendly: true },
  { id: 'vu', label: 'Vanuatu', aliases: [], continent: 'oceania', island: true, southernHemisphere: true, baseFamiliarity: 5, familyFriendly: true },
  { id: 'pw', label: 'Palaos', aliases: ['Palau'], continent: 'oceania', island: true, baseFamiliarity: 5, familyFriendly: true },
  { id: 'ki', label: 'Kiribati', aliases: [], continent: 'oceania', island: true, baseFamiliarity: 5, familyFriendly: true },
  { id: 'nr', label: 'Nauru', aliases: [], continent: 'oceania', island: true, southernHemisphere: true, baseFamiliarity: 6, familyFriendly: true },
  { id: 'tv', label: 'Tuvalu', aliases: [], continent: 'oceania', island: true, southernHemisphere: true, baseFamiliarity: 6, familyFriendly: true },
  { id: 'mh', label: 'Islas Marshall', aliases: ['Marshall'], continent: 'oceania', island: true, baseFamiliarity: 5, familyFriendly: true },
  { id: 'fm', label: 'Micronesia', aliases: ['Estados Federados de Micronesia'], continent: 'oceania', island: true, baseFamiliarity: 5, familyFriendly: true },
  { id: 'sb', label: 'Islas Salomón', aliases: ['Salomón'], continent: 'oceania', island: true, southernHemisphere: true, baseFamiliarity: 5, familyFriendly: true },
];

export const GEO_CITIES: GeoCityEntry[] = [
  // Europa
  { id: 'c_madrid', label: 'Madrid', aliases: [], country: 'España', continent: 'europa', capital: true, coastal: false, baseFamiliarity: 1, familyFriendly: true },
  { id: 'c_barcelona', label: 'Barcelona', aliases: [], country: 'España', continent: 'europa', coastal: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'c_paris', label: 'París', aliases: ['Paris'], country: 'Francia', continent: 'europa', capital: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'c_roma', label: 'Roma', aliases: ['Rome'], country: 'Italia', continent: 'europa', capital: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'c_londres', label: 'Londres', aliases: ['London'], country: 'Reino Unido', continent: 'europa', capital: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'c_berlin', label: 'Berlín', aliases: ['Berlin'], country: 'Alemania', continent: 'europa', capital: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'c_lisboa', label: 'Lisboa', aliases: ['Lisbon'], country: 'Portugal', continent: 'europa', capital: true, coastal: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'c_amsterdam', label: 'Ámsterdam', aliases: ['Amsterdam'], country: 'Países Bajos', continent: 'europa', capital: true, coastal: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'c_viena', label: 'Viena', aliases: ['Vienna'], country: 'Austria', continent: 'europa', capital: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'c_praga', label: 'Praga', aliases: ['Prague'], country: 'Chequia', continent: 'europa', capital: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'c_atenas', label: 'Atenas', aliases: ['Athens'], country: 'Grecia', continent: 'europa', capital: true, coastal: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'c_bruselas', label: 'Bruselas', aliases: ['Brussels'], country: 'Bélgica', continent: 'europa', capital: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'c_dublin', label: 'Dublín', aliases: ['Dublin'], country: 'Irlanda', continent: 'europa', capital: true, coastal: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'c_budapest', label: 'Budapest', aliases: [], country: 'Hungría', continent: 'europa', capital: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'c_estocolmo', label: 'Estocolmo', aliases: ['Stockholm'], country: 'Suecia', continent: 'europa', capital: true, coastal: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'c_oslo', label: 'Oslo', aliases: [], country: 'Noruega', continent: 'europa', capital: true, coastal: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'c_copenhague', label: 'Copenhague', aliases: ['Copenhagen'], country: 'Dinamarca', continent: 'europa', capital: true, coastal: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'c_helsinki', label: 'Helsinki', aliases: [], country: 'Finlandia', continent: 'europa', capital: true, coastal: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'c_varsovia', label: 'Varsovia', aliases: ['Warsaw'], country: 'Polonia', continent: 'europa', capital: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'c_reikiavik', label: 'Reikiavik', aliases: ['Reykjavík', 'Reykjavik'], country: 'Islandia', continent: 'europa', capital: true, coastal: true, baseFamiliarity: 4, familyFriendly: true },
  { id: 'c_liubliana', label: 'Liubliana', aliases: ['Ljubljana'], country: 'Eslovenia', continent: 'europa', capital: true, baseFamiliarity: 5, familyFriendly: true },
  { id: 'c_bratislava', label: 'Bratislava', aliases: [], country: 'Eslovaquia', continent: 'europa', capital: true, baseFamiliarity: 4, familyFriendly: true },
  { id: 'c_tallin', label: 'Tallin', aliases: ['Tallinn'], country: 'Estonia', continent: 'europa', capital: true, coastal: true, baseFamiliarity: 5, familyFriendly: true },
  { id: 'c_chisinau', label: 'Chisináu', aliases: ['Chisinau', 'Kishinev'], country: 'Moldavia', continent: 'europa', capital: true, baseFamiliarity: 6, familyFriendly: true },
  { id: 'c_vaduz', label: 'Vaduz', aliases: [], country: 'Liechtenstein', continent: 'europa', capital: true, baseFamiliarity: 6, familyFriendly: true },

  // América
  { id: 'c_cdmx', label: 'Ciudad de México', aliases: ['CDMX', 'México DF', 'DF'], country: 'México', continent: 'america', capital: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'c_bsas', label: 'Buenos Aires', aliases: ['CABA'], country: 'Argentina', continent: 'america', capital: true, coastal: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'c_ny', label: 'Nueva York', aliases: ['New York', 'NYC'], country: 'Estados Unidos', continent: 'america', coastal: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'c_lima', label: 'Lima', aliases: [], country: 'Perú', continent: 'america', capital: true, coastal: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'c_bogota', label: 'Bogotá', aliases: ['Bogota'], country: 'Colombia', continent: 'america', capital: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'c_santiago', label: 'Santiago de Chile', aliases: ['Santiago'], country: 'Chile', continent: 'america', capital: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'c_washington', label: 'Washington D. C.', aliases: ['Washington', 'Washington DC'], country: 'Estados Unidos', continent: 'america', capital: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'c_ottawa', label: 'Ottawa', aliases: [], country: 'Canadá', continent: 'america', capital: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'c_brasilia', label: 'Brasilia', aliases: ['Brasília'], country: 'Brasil', continent: 'america', capital: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'c_montevideo', label: 'Montevideo', aliases: [], country: 'Uruguay', continent: 'america', capital: true, coastal: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'c_quito', label: 'Quito', aliases: [], country: 'Ecuador', continent: 'america', capital: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'c_caracas', label: 'Caracas', aliases: [], country: 'Venezuela', continent: 'america', capital: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'c_habana', label: 'La Habana', aliases: ['Habana'], country: 'Cuba', continent: 'america', capital: true, coastal: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'c_asuncion', label: 'Asunción', aliases: ['Asuncion'], country: 'Paraguay', continent: 'america', capital: true, baseFamiliarity: 4, familyFriendly: true },
  { id: 'c_sucre', label: 'Sucre', aliases: [], country: 'Bolivia', continent: 'america', capital: true, baseFamiliarity: 5, familyFriendly: true },
  { id: 'c_tegucigalpa', label: 'Tegucigalpa', aliases: [], country: 'Honduras', continent: 'america', capital: true, baseFamiliarity: 4, familyFriendly: true },
  { id: 'c_paramaribo', label: 'Paramaribo', aliases: [], country: 'Surinam', continent: 'america', capital: true, coastal: true, baseFamiliarity: 6, familyFriendly: true },

  // Asia & África & Oceanía
  { id: 'c_tokio', label: 'Tokio', aliases: ['Tokyo'], country: 'Japón', continent: 'asia', capital: true, coastal: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'c_pekin', label: 'Pekín', aliases: ['Beijing', 'Pekin'], country: 'China', continent: 'asia', capital: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'c_seul', label: 'Seúl', aliases: ['Seoul', 'Seul'], country: 'Corea del Sur', continent: 'asia', capital: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'c_bangkok', label: 'Bangkok', aliases: [], country: 'Tailandia', continent: 'asia', capital: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'c_nuevadelhi', label: 'Nueva Delhi', aliases: ['New Delhi', 'Delhi'], country: 'India', continent: 'asia', capital: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'c_hanoi', label: 'Hanói', aliases: ['Hanoi'], country: 'Vietnam', continent: 'asia', capital: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'c_yakarta', label: 'Yakarta', aliases: ['Jakarta'], country: 'Indonesia', continent: 'asia', capital: true, coastal: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'c_ankara', label: 'Ankara', aliases: [], country: 'Turquía', continent: 'asia', capital: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'c_katmandu', label: 'Katmandú', aliases: ['Katmandu', 'Kathmandu'], country: 'Nepal', continent: 'asia', capital: true, baseFamiliarity: 4, familyFriendly: true },
  { id: 'c_ulanbator', label: 'Ulán Bator', aliases: ['Ulaanbaatar', 'Ulan Bator'], country: 'Mongolia', continent: 'asia', capital: true, baseFamiliarity: 5, familyFriendly: true },
  { id: 'c_timbu', label: 'Timbu', aliases: ['Thimphu'], country: 'Bután', continent: 'asia', capital: true, baseFamiliarity: 6, familyFriendly: true },
  { id: 'c_cairo', label: 'El Cairo', aliases: ['Cairo'], country: 'Egipto', continent: 'africa', capital: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'c_rabat', label: 'Rabat', aliases: [], country: 'Marruecos', continent: 'africa', capital: true, coastal: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'c_nairobi', label: 'Nairobi', aliases: [], country: 'Kenia', continent: 'africa', capital: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'c_dakar', label: 'Dakar', aliases: [], country: 'Senegal', continent: 'africa', capital: true, coastal: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'c_antananarivo', label: 'Antananarivo', aliases: [], country: 'Madagascar', continent: 'africa', capital: true, baseFamiliarity: 5, familyFriendly: true },
  { id: 'c_adisabeba', label: 'Adís Abeba', aliases: ['Addis Abeba', 'Adis Abeba'], country: 'Etiopía', continent: 'africa', capital: true, baseFamiliarity: 4, familyFriendly: true },
  { id: 'c_gaborone', label: 'Gaborone', aliases: [], country: 'Botsuana', continent: 'africa', capital: true, baseFamiliarity: 6, familyFriendly: true },
  { id: 'c_canberra', label: 'Canberra', aliases: [], country: 'Australia', continent: 'oceania', capital: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'c_wellington', label: 'Wellington', aliases: [], country: 'Nueva Zelanda', continent: 'oceania', capital: true, coastal: true, baseFamiliarity: 3, familyFriendly: true },
];

export const ANIMALS: AnimalEntry[] = [
  // Mamíferos
  { id: 'a_leon', label: 'León', aliases: ['Leon'], animalClass: 'mamifero', continents: ['africa', 'asia'], predator: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'a_elefante', label: 'Elefante', aliases: ['Elefante africano', 'Elefante asiático'], animalClass: 'mamifero', continents: ['africa', 'asia'], herbivore: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'a_jirafa', label: 'Jirafa', aliases: [], animalClass: 'mamifero', continents: ['africa'], herbivore: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'a_cebra', label: 'Cebra', aliases: ['Zebra'], animalClass: 'mamifero', continents: ['africa'], herbivore: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'a_hipopotamo', label: 'Hipopótamo', aliases: ['Hipopotamo'], animalClass: 'mamifero', continents: ['africa'], aquatic: true, herbivore: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'a_rinoceronte', label: 'Rinoceronte', aliases: [], animalClass: 'mamifero', continents: ['africa', 'asia'], herbivore: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'a_guepardo', label: 'Guepardo', aliases: ['Chita'], animalClass: 'mamifero', continents: ['africa'], predator: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'a_hiena', label: 'Hiena', aliases: [], animalClass: 'mamifero', continents: ['africa', 'asia'], predator: true, nocturnal: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'a_suricata', label: 'Suricata', aliases: [], animalClass: 'mamifero', continents: ['africa'], baseFamiliarity: 3, familyFriendly: true },
  { id: 'a_lemur', label: 'Lémur', aliases: ['Lemur'], animalClass: 'mamifero', continents: ['africa'], nocturnal: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'a_okapi', label: 'Okapi', aliases: [], animalClass: 'mamifero', continents: ['africa'], herbivore: true, baseFamiliarity: 5, familyFriendly: true },
  { id: 'a_pangolin', label: 'Pangolín', aliases: ['Pangolin'], animalClass: 'mamifero', continents: ['africa', 'asia'], nocturnal: true, baseFamiliarity: 5, familyFriendly: true },
  { id: 'a_ayeaye', label: 'Aye-aye', aliases: ['Aye aye', 'Ayeaye'], animalClass: 'mamifero', continents: ['africa'], nocturnal: true, baseFamiliarity: 6, familyFriendly: true },
  { id: 'a_fosa', label: 'Fosa', aliases: ['Fossa'], animalClass: 'mamifero', continents: ['africa'], predator: true, nocturnal: true, baseFamiliarity: 6, familyFriendly: true },
  { id: 'a_tigre', label: 'Tigre', aliases: [], animalClass: 'mamifero', continents: ['asia'], predator: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'a_panda', label: 'Oso panda', aliases: ['Panda', 'Panda gigante'], animalClass: 'mamifero', continents: ['asia'], herbivore: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'a_orangutan', label: 'Orangután', aliases: ['Orangutan'], animalClass: 'mamifero', continents: ['asia'], herbivore: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'a_tapir', label: 'Tapir', aliases: [], animalClass: 'mamifero', continents: ['america', 'asia'], herbivore: true, baseFamiliarity: 4, familyFriendly: true },
  { id: 'a_pandarojo', label: 'Panda rojo', aliases: [], animalClass: 'mamifero', continents: ['asia'], nocturnal: true, herbivore: true, baseFamiliarity: 4, familyFriendly: true },
  { id: 'a_bintu', label: 'Binturong', aliases: ['Gato oso'], animalClass: 'mamifero', continents: ['asia'], nocturnal: true, baseFamiliarity: 6, familyFriendly: true },
  { id: 'a_canguro', label: 'Canguro', aliases: [], animalClass: 'mamifero', continents: ['oceania'], herbivore: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'a_koala', label: 'Koala', aliases: [], animalClass: 'mamifero', continents: ['oceania'], nocturnal: true, herbivore: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'a_ornitorrinco', label: 'Ornitorrinco', aliases: [], animalClass: 'mamifero', continents: ['oceania'], aquatic: true, venomous: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'a_wombat', label: 'Wombat', aliases: ['Uombat'], animalClass: 'mamifero', continents: ['oceania'], nocturnal: true, herbivore: true, baseFamiliarity: 4, familyFriendly: true },
  { id: 'a_quokka', label: 'Quokka', aliases: [], animalClass: 'mamifero', continents: ['oceania'], nocturnal: true, herbivore: true, baseFamiliarity: 5, familyFriendly: true },
  { id: 'a_equidna', label: 'Equidna', aliases: [], animalClass: 'mamifero', continents: ['oceania'], nocturnal: true, baseFamiliarity: 5, familyFriendly: true },
  { id: 'a_numbat', label: 'Numbat', aliases: [], animalClass: 'mamifero', continents: ['oceania'], baseFamiliarity: 6, familyFriendly: true },
  { id: 'a_jaguar', label: 'Jaguar', aliases: ['Yaguareté'], animalClass: 'mamifero', continents: ['america'], predator: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'a_puma', label: 'Puma', aliases: ['León de montaña'], animalClass: 'mamifero', continents: ['america'], predator: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'a_perezoso', label: 'Perezoso', aliases: ['Oso perezoso'], animalClass: 'mamifero', continents: ['america'], herbivore: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'a_llama', label: 'Llama', aliases: [], animalClass: 'mamifero', continents: ['america'], herbivore: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'a_capibara', label: 'Capibara', aliases: ['Carpincho', 'Chigüire'], animalClass: 'mamifero', continents: ['america'], aquatic: true, herbivore: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'a_armadillo', label: 'Armadillo', aliases: ['Quirquincho', 'Tatú'], animalClass: 'mamifero', continents: ['america'], nocturnal: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'a_mapache', label: 'Mapache', aliases: [], animalClass: 'mamifero', continents: ['america'], nocturnal: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'a_mofeta', label: 'Mofeta', aliases: ['Zorrillo'], animalClass: 'mamifero', continents: ['america'], nocturnal: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'a_ocelote', label: 'Ocelote', aliases: [], animalClass: 'mamifero', continents: ['america'], predator: true, nocturnal: true, baseFamiliarity: 4, familyFriendly: true },
  { id: 'a_kinkaju', label: 'Kinkajú', aliases: ['Kinkaju', 'Martucha'], animalClass: 'mamifero', continents: ['america'], nocturnal: true, baseFamiliarity: 6, familyFriendly: true },
  { id: 'a_lobo', label: 'Lobo', aliases: ['Lobo gris'], animalClass: 'mamifero', continents: ['europa', 'america', 'asia'], predator: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'a_zorro', label: 'Zorro', aliases: ['Zorro rojo'], animalClass: 'mamifero', continents: ['europa', 'america', 'asia'], predator: true, nocturnal: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'a_lince', label: 'Lince', aliases: ['Lince ibérico'], animalClass: 'mamifero', continents: ['europa', 'america', 'asia'], predator: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'a_erizo', label: 'Erizo', aliases: [], animalClass: 'mamifero', continents: ['europa', 'africa', 'asia'], nocturnal: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'a_tejon', label: 'Tejón', aliases: ['Tejon'], animalClass: 'mamifero', continents: ['europa', 'asia', 'america'], nocturnal: true, baseFamiliarity: 4, familyFriendly: true },
  { id: 'a_gloton', label: 'Glotón', aliases: ['Gloton', 'Carcayú'], animalClass: 'mamifero', continents: ['europa', 'america', 'asia'], predator: true, baseFamiliarity: 5, familyFriendly: true },
  { id: 'a_murcielago', label: 'Murciélago', aliases: ['Murcielago'], animalClass: 'mamifero', continents: ['europa', 'america', 'asia', 'africa', 'oceania'], canFly: true, nocturnal: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'a_delfin', label: 'Delfín', aliases: ['Delfin'], animalClass: 'mamifero', continents: ['oceano'], aquatic: true, predator: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'a_ballena', label: 'Ballena azul', aliases: ['Ballena'], animalClass: 'mamifero', continents: ['oceano'], aquatic: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'a_orca', label: 'Orca', aliases: ['Ballena asesina'], animalClass: 'mamifero', continents: ['oceano'], aquatic: true, predator: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'a_narval', label: 'Narval', aliases: [], animalClass: 'mamifero', continents: ['oceano'], aquatic: true, baseFamiliarity: 4, familyFriendly: true },
  { id: 'a_manati', label: 'Manatí', aliases: ['Manati', 'Vaca marina'], animalClass: 'mamifero', continents: ['oceano', 'america'], aquatic: true, herbivore: true, baseFamiliarity: 4, familyFriendly: true },
  { id: 'a_dugongo', label: 'Dugongo', aliases: [], animalClass: 'mamifero', continents: ['oceano', 'asia', 'oceania'], aquatic: true, herbivore: true, baseFamiliarity: 6, familyFriendly: true },
  { id: 'a_nutria', label: 'Nutria', aliases: [], animalClass: 'mamifero', continents: ['europa', 'america', 'asia', 'africa'], aquatic: true, predator: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'a_castor', label: 'Castor', aliases: [], animalClass: 'mamifero', continents: ['europa', 'america', 'asia'], aquatic: true, herbivore: true, baseFamiliarity: 2, familyFriendly: true },

  // Aves
  { id: 'a_aguila', label: 'Águila', aliases: ['Aguila'], animalClass: 'ave', continents: ['europa', 'america', 'asia', 'africa'], canFly: true, predator: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'a_buho', label: 'Búho', aliases: ['Buho', 'Lechuza'], animalClass: 'ave', continents: ['europa', 'america', 'asia', 'africa'], canFly: true, predator: true, nocturnal: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'a_flamenco', label: 'Flamenco', aliases: [], animalClass: 'ave', continents: ['europa', 'america', 'africa', 'asia'], canFly: true, aquatic: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'a_pinguino', label: 'Pingüino', aliases: ['Pinguino'], animalClass: 'ave', continents: ['oceano', 'america', 'africa', 'oceania'], aquatic: true, predator: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'a_tucan', label: 'Tucán', aliases: ['Tucan'], animalClass: 'ave', continents: ['america'], canFly: true, herbivore: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'a_colibri', label: 'Colibrí', aliases: ['Colibri', 'Picaflor'], animalClass: 'ave', continents: ['america'], canFly: true, herbivore: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'a_avestruz', label: 'Avestruz', aliases: [], animalClass: 'ave', continents: ['africa'], baseFamiliarity: 1, familyFriendly: true },
  { id: 'a_pelicano', label: 'Pelícano', aliases: ['Pelicano'], animalClass: 'ave', continents: ['america', 'europa', 'asia', 'africa', 'oceania'], canFly: true, aquatic: true, predator: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'a_kiwi', label: 'Kiwi', aliases: ['Ave kiwi'], animalClass: 'ave', continents: ['oceania'], nocturnal: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'a_casuario', label: 'Casuario', aliases: [], animalClass: 'ave', continents: ['oceania'], baseFamiliarity: 5, familyFriendly: true },
  { id: 'a_kakapo', label: 'Kakapo', aliases: ['Kākāpō'], animalClass: 'ave', continents: ['oceania'], nocturnal: true, herbivore: true, baseFamiliarity: 6, familyFriendly: true },
  { id: 'a_quetzal', label: 'Quetzal', aliases: [], animalClass: 'ave', continents: ['america'], canFly: true, baseFamiliarity: 4, familyFriendly: true },
  { id: 'a_hoatzin', label: 'Hoatzín', aliases: ['Hoatzin', 'Shansho'], animalClass: 'ave', continents: ['america'], canFly: true, herbivore: true, baseFamiliarity: 6, familyFriendly: true },
  { id: 'a_cuervo', label: 'Cuervo', aliases: [], animalClass: 'ave', continents: ['europa', 'america', 'asia'], canFly: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'a_cisne', label: 'Cisne', aliases: [], animalClass: 'ave', continents: ['europa', 'america', 'asia', 'oceania'], canFly: true, aquatic: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'a_pavo_real', label: 'Pavo real', aliases: ['Pavorreal'], animalClass: 'ave', continents: ['asia'], canFly: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'a_albatros', label: 'Albatros', aliases: [], animalClass: 'ave', continents: ['oceano'], canFly: true, aquatic: true, baseFamiliarity: 4, familyFriendly: true },

  // Reptiles, Anfibios, Peces, Invertebrados
  { id: 'a_cocodrilo', label: 'Cocodrilo', aliases: [], animalClass: 'reptil', continents: ['africa', 'america', 'asia', 'oceania'], aquatic: true, predator: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'a_tortuga', label: 'Tortuga marina', aliases: ['Tortuga'], animalClass: 'reptil', continents: ['oceano', 'america', 'africa', 'asia'], aquatic: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'a_camaleon', label: 'Camaleón', aliases: ['Camaleon'], animalClass: 'reptil', continents: ['africa', 'europa', 'asia'], baseFamiliarity: 2, familyFriendly: true },
  { id: 'a_iguana', label: 'Iguana', aliases: [], animalClass: 'reptil', continents: ['america'], herbivore: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'a_cobra', label: 'Cobra', aliases: ['Cobra real'], animalClass: 'reptil', continents: ['asia', 'africa'], venomous: true, predator: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'a_komodo', label: 'Dragón de Komodo', aliases: ['Dragon de Komodo', 'Komodo'], animalClass: 'reptil', continents: ['asia'], venomous: true, predator: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'a_monstruo_gila', label: 'Monstruo de Gila', aliases: [], animalClass: 'reptil', continents: ['america'], venomous: true, baseFamiliarity: 5, familyFriendly: true },
  { id: 'a_mamba', label: 'Mamba negra', aliases: ['Mamba'], animalClass: 'reptil', continents: ['africa'], venomous: true, predator: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'a_taipan', label: 'Taipán', aliases: ['Taipan', 'Taipán del interior'], animalClass: 'reptil', continents: ['oceania'], venomous: true, predator: true, baseFamiliarity: 5, familyFriendly: true },
  { id: 'a_tuatara', label: 'Tuátara', aliases: ['Tuatara'], animalClass: 'reptil', continents: ['oceania'], nocturnal: true, baseFamiliarity: 6, familyFriendly: true },
  { id: 'a_rana', label: 'Rana', aliases: [], animalClass: 'anfibio', continents: ['europa', 'america', 'asia', 'africa', 'oceania'], aquatic: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'a_ajolote', label: 'Ajolote', aliases: ['Axolote', 'Axolotl'], animalClass: 'anfibio', continents: ['america'], aquatic: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'a_salamandra', label: 'Salamandra', aliases: [], animalClass: 'anfibio', continents: ['europa', 'america', 'asia'], nocturnal: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'a_rana_dardo', label: 'Rana dardo venenosa', aliases: ['Rana flecha', 'Rana dardo'], animalClass: 'anfibio', continents: ['america'], venomous: true, baseFamiliarity: 4, familyFriendly: true },
  { id: 'a_tiburon', label: 'Tiburón blanco', aliases: ['Tiburón', 'Tiburon'], animalClass: 'pez', continents: ['oceano'], aquatic: true, predator: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'a_payaso', label: 'Pez payaso', aliases: [], animalClass: 'pez', continents: ['oceano'], aquatic: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'a_pez_globo', label: 'Pez globo', aliases: ['Fugu'], animalClass: 'pez', continents: ['oceano'], aquatic: true, venomous: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'a_pez_piedra', label: 'Pez piedra', aliases: [], animalClass: 'pez', continents: ['oceano'], aquatic: true, venomous: true, baseFamiliarity: 5, familyFriendly: true },
  { id: 'a_celacanto', label: 'Celacanto', aliases: [], animalClass: 'pez', continents: ['oceano'], aquatic: true, baseFamiliarity: 6, familyFriendly: true },
  { id: 'a_pulpo', label: 'Pulpo', aliases: [], animalClass: 'invertebrado', continents: ['oceano'], aquatic: true, predator: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'a_medusa', label: 'Medusa', aliases: [], animalClass: 'invertebrado', continents: ['oceano'], aquatic: true, venomous: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'a_escorpion', label: 'Escorpión', aliases: ['Escorpion', 'Alacrán'], animalClass: 'invertebrado', continents: ['africa', 'america', 'asia', 'europa'], venomous: true, nocturnal: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'a_viuda_negra', label: 'Viuda negra', aliases: [], animalClass: 'invertebrado', continents: ['america', 'europa', 'asia', 'africa', 'oceania'], venomous: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'a_abeja', label: 'Abeja', aliases: [], animalClass: 'invertebrado', continents: ['europa', 'america', 'asia', 'africa', 'oceania'], canFly: true, venomous: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'a_avispa', label: 'Avispa', aliases: [], animalClass: 'invertebrado', continents: ['europa', 'america', 'asia', 'africa', 'oceania'], canFly: true, venomous: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'a_mariposa', label: 'Mariposa', aliases: [], animalClass: 'invertebrado', continents: ['europa', 'america', 'asia', 'africa', 'oceania'], canFly: true, herbivore: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'a_calamar', label: 'Calamar', aliases: [], animalClass: 'invertebrado', continents: ['oceano'], aquatic: true, predator: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'a_nautilo', label: 'Nautilo', aliases: ['Nautilus'], animalClass: 'invertebrado', continents: ['oceano'], aquatic: true, baseFamiliarity: 5, familyFriendly: true },
  { id: 'a_pulpo_anillos', label: 'Pulpo de anillos azules', aliases: [], animalClass: 'invertebrado', continents: ['oceano', 'oceania'], aquatic: true, venomous: true, baseFamiliarity: 5, familyFriendly: true },
  { id: 'a_avispa_mar', label: 'Avispa de mar', aliases: ['Cubomedusa'], animalClass: 'invertebrado', continents: ['oceano', 'oceania'], aquatic: true, venomous: true, baseFamiliarity: 6, familyFriendly: true },
  { id: 'a_tardigrado', label: 'Tardígrado', aliases: ['Tardigrado', 'Oso de agua'], animalClass: 'invertebrado', continents: ['europa', 'america', 'asia', 'africa', 'oceania'], baseFamiliarity: 5, familyFriendly: true },
];

export const SCIENCE_ELEMENTS: ScienceElementEntry[] = [
  { id: 'el_h', label: 'Hidrógeno', aliases: ['Hidrogeno', 'H'], symbol: 'H', atomicNumber: 1, group: 'no-metal', stateAtRoomTemp: 'gas', baseFamiliarity: 1, familyFriendly: true },
  { id: 'el_he', label: 'Helio', aliases: ['He'], symbol: 'He', atomicNumber: 2, group: 'gas-noble', stateAtRoomTemp: 'gas', baseFamiliarity: 1, familyFriendly: true },
  { id: 'el_li', label: 'Litio', aliases: ['Li'], symbol: 'Li', atomicNumber: 3, group: 'alcalino', stateAtRoomTemp: 'solido', baseFamiliarity: 2, familyFriendly: true },
  { id: 'el_c', label: 'Carbono', aliases: ['Carbón'], symbol: 'C', atomicNumber: 6, group: 'no-metal', stateAtRoomTemp: 'solido', baseFamiliarity: 1, familyFriendly: true },
  { id: 'el_n', label: 'Nitrógeno', aliases: ['Nitrogeno'], symbol: 'N', atomicNumber: 7, group: 'no-metal', stateAtRoomTemp: 'gas', baseFamiliarity: 1, familyFriendly: true },
  { id: 'el_o', label: 'Oxígeno', aliases: ['Oxigeno'], symbol: 'O', atomicNumber: 8, group: 'no-metal', stateAtRoomTemp: 'gas', baseFamiliarity: 1, familyFriendly: true },
  { id: 'el_f', label: 'Flúor', aliases: ['Fluor'], symbol: 'F', atomicNumber: 9, group: 'halogeno', stateAtRoomTemp: 'gas', baseFamiliarity: 2, familyFriendly: true },
  { id: 'el_ne', label: 'Neón', aliases: ['Neon'], symbol: 'Ne', atomicNumber: 10, group: 'gas-noble', stateAtRoomTemp: 'gas', baseFamiliarity: 2, familyFriendly: true },
  { id: 'el_na', label: 'Sodio', aliases: ['Na'], symbol: 'Na', atomicNumber: 11, group: 'alcalino', stateAtRoomTemp: 'solido', baseFamiliarity: 1, familyFriendly: true },
  { id: 'el_mg', label: 'Magnesio', aliases: ['Mg'], symbol: 'Mg', atomicNumber: 12, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 2, familyFriendly: true },
  { id: 'el_al', label: 'Aluminio', aliases: ['Al'], symbol: 'Al', atomicNumber: 13, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 1, familyFriendly: true },
  { id: 'el_si', label: 'Silicio', aliases: ['Si'], symbol: 'Si', atomicNumber: 14, group: 'metaloide', stateAtRoomTemp: 'solido', baseFamiliarity: 2, familyFriendly: true },
  { id: 'el_p', label: 'Fósforo', aliases: ['Fosforo'], symbol: 'P', atomicNumber: 15, group: 'no-metal', stateAtRoomTemp: 'solido', baseFamiliarity: 2, familyFriendly: true },
  { id: 'el_s', label: 'Azufre', aliases: [], symbol: 'S', atomicNumber: 16, group: 'no-metal', stateAtRoomTemp: 'solido', baseFamiliarity: 2, familyFriendly: true },
  { id: 'el_cl', label: 'Cloro', aliases: ['Cl'], symbol: 'Cl', atomicNumber: 17, group: 'halogeno', stateAtRoomTemp: 'gas', baseFamiliarity: 1, familyFriendly: true },
  { id: 'el_ar', label: 'Argón', aliases: ['Argon', 'Ar'], symbol: 'Ar', atomicNumber: 18, group: 'gas-noble', stateAtRoomTemp: 'gas', baseFamiliarity: 3, familyFriendly: true },
  { id: 'el_k', label: 'Potasio', aliases: [], symbol: 'K', atomicNumber: 19, group: 'alcalino', stateAtRoomTemp: 'solido', baseFamiliarity: 2, familyFriendly: true },
  { id: 'el_ca', label: 'Calcio', aliases: ['Ca'], symbol: 'Ca', atomicNumber: 20, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 1, familyFriendly: true },
  { id: 'el_ti', label: 'Titanio', aliases: ['Ti'], symbol: 'Ti', atomicNumber: 22, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 2, familyFriendly: true },
  { id: 'el_fe', label: 'Hierro', aliases: ['Fierro', 'Fe'], symbol: 'Fe', atomicNumber: 26, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 1, familyFriendly: true },
  { id: 'el_ni', label: 'Níquel', aliases: ['Niquel', 'Ni'], symbol: 'Ni', atomicNumber: 28, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 3, familyFriendly: true },
  { id: 'el_cu', label: 'Cobre', aliases: ['Cu'], symbol: 'Cu', atomicNumber: 29, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 1, familyFriendly: true },
  { id: 'el_zn', label: 'Zinc', aliases: ['Cinc', 'Zn'], symbol: 'Zn', atomicNumber: 30, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 2, familyFriendly: true },
  { id: 'el_ga', label: 'Galio', aliases: ['Ga'], symbol: 'Ga', atomicNumber: 31, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 4, familyFriendly: true },
  { id: 'el_ge', label: 'Germanio', aliases: ['Ge'], symbol: 'Ge', atomicNumber: 32, group: 'metaloide', stateAtRoomTemp: 'solido', baseFamiliarity: 4, familyFriendly: true },
  { id: 'el_as', label: 'Arsénico', aliases: ['Arsenico'], symbol: 'As', atomicNumber: 33, group: 'metaloide', stateAtRoomTemp: 'solido', baseFamiliarity: 3, familyFriendly: true },
  { id: 'el_se', label: 'Selenio', aliases: ['Se'], symbol: 'Se', atomicNumber: 34, group: 'no-metal', stateAtRoomTemp: 'solido', baseFamiliarity: 4, familyFriendly: true },
  { id: 'el_br', label: 'Bromo', aliases: ['Br'], symbol: 'Br', atomicNumber: 35, group: 'halogeno', stateAtRoomTemp: 'liquido', baseFamiliarity: 3, familyFriendly: true },
  { id: 'el_kr', label: 'Kriptón', aliases: ['Kripton', 'Criptón', 'Kr'], symbol: 'Kr', atomicNumber: 36, group: 'gas-noble', stateAtRoomTemp: 'gas', baseFamiliarity: 4, familyFriendly: true },
  { id: 'el_rb', label: 'Rubidio', aliases: ['Rb'], symbol: 'Rb', atomicNumber: 37, group: 'alcalino', stateAtRoomTemp: 'solido', baseFamiliarity: 5, familyFriendly: true },
  { id: 'el_ag', label: 'Plata', aliases: ['Ag'], symbol: 'Ag', atomicNumber: 47, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 1, familyFriendly: true },
  { id: 'el_sn', label: 'Estaño', aliases: ['Estano', 'Sn'], symbol: 'Sn', atomicNumber: 50, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 3, familyFriendly: true },
  { id: 'el_sb', label: 'Antimonio', aliases: ['Sb'], symbol: 'Sb', atomicNumber: 51, group: 'metaloide', stateAtRoomTemp: 'solido', baseFamiliarity: 5, familyFriendly: true },
  { id: 'el_te', label: 'Telurio', aliases: ['Teluro', 'Te'], symbol: 'Te', atomicNumber: 52, group: 'metaloide', stateAtRoomTemp: 'solido', baseFamiliarity: 5, familyFriendly: true },
  { id: 'el_i', label: 'Yodo', aliases: ['Iodo'], symbol: 'I', atomicNumber: 53, group: 'halogeno', stateAtRoomTemp: 'solido', baseFamiliarity: 3, familyFriendly: true },
  { id: 'el_xe', label: 'Xenón', aliases: ['Xenon', 'Xe'], symbol: 'Xe', atomicNumber: 54, group: 'gas-noble', stateAtRoomTemp: 'gas', baseFamiliarity: 4, familyFriendly: true },
  { id: 'el_cs', label: 'Cesio', aliases: ['Cs'], symbol: 'Cs', atomicNumber: 55, group: 'alcalino', stateAtRoomTemp: 'solido', baseFamiliarity: 5, familyFriendly: true },
  { id: 'el_w', label: 'Wolframio', aliases: ['Tungsteno'], symbol: 'W', atomicNumber: 74, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 4, familyFriendly: true },
  { id: 'el_os', label: 'Osmio', aliases: ['Os'], symbol: 'Os', atomicNumber: 76, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 5, familyFriendly: true },
  { id: 'el_pt', label: 'Platino', aliases: ['Pt'], symbol: 'Pt', atomicNumber: 78, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 2, familyFriendly: true },
  { id: 'el_au', label: 'Oro', aliases: ['Au'], symbol: 'Au', atomicNumber: 79, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 1, familyFriendly: true },
  { id: 'el_hg', label: 'Mercurio', aliases: ['Hg', 'Azogue'], symbol: 'Hg', atomicNumber: 80, group: 'metal', stateAtRoomTemp: 'liquido', baseFamiliarity: 1, familyFriendly: true },
  { id: 'el_pb', label: 'Plomo', aliases: ['Pb'], symbol: 'Pb', atomicNumber: 82, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 2, familyFriendly: true },
  { id: 'el_bi', label: 'Bismuto', aliases: ['Bi'], symbol: 'Bi', atomicNumber: 83, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 4, familyFriendly: true },
  { id: 'el_po', label: 'Polonio', aliases: ['Po'], symbol: 'Po', atomicNumber: 84, group: 'metaloide', stateAtRoomTemp: 'solido', baseFamiliarity: 4, familyFriendly: true },
  { id: 'el_at', label: 'Astato', aliases: ['Ástato'], symbol: 'At', atomicNumber: 85, group: 'halogeno', stateAtRoomTemp: 'solido', baseFamiliarity: 6, familyFriendly: true },
  { id: 'el_rn', label: 'Radón', aliases: ['Radon', 'Rn'], symbol: 'Rn', atomicNumber: 86, group: 'gas-noble', stateAtRoomTemp: 'gas', baseFamiliarity: 5, familyFriendly: true },
  { id: 'el_fr', label: 'Francio', aliases: ['Fr'], symbol: 'Fr', atomicNumber: 87, group: 'alcalino', stateAtRoomTemp: 'solido', baseFamiliarity: 6, familyFriendly: true },
  { id: 'el_u', label: 'Uranio', aliases: [], symbol: 'U', atomicNumber: 92, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 2, familyFriendly: true },
  { id: 'el_pu', label: 'Plutonio', aliases: ['Pu'], symbol: 'Pu', atomicNumber: 94, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 3, familyFriendly: true },
  { id: 'el_og', label: 'Oganesón', aliases: ['Oganeson', 'Og'], symbol: 'Og', atomicNumber: 118, group: 'gas-noble', stateAtRoomTemp: 'solido', baseFamiliarity: 6, familyFriendly: true },
  { id: 'el_b', label: 'Boro', aliases: [], symbol: 'B', atomicNumber: 5, group: 'metaloide', stateAtRoomTemp: 'solido', baseFamiliarity: 3, familyFriendly: true },
  { id: 'el_co', label: 'Cobalto', aliases: ['Co'], symbol: 'Co', atomicNumber: 27, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 3, familyFriendly: true },
  { id: 'el_cr', label: 'Cromo', aliases: ['Cr'], symbol: 'Cr', atomicNumber: 24, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 3, familyFriendly: true },
  { id: 'el_mn', label: 'Manganeso', aliases: ['Mn'], symbol: 'Mn', atomicNumber: 25, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 4, familyFriendly: true },
  { id: 'el_ts', label: 'Teneso', aliases: ['Ts'], symbol: 'Ts', atomicNumber: 117, group: 'halogeno', stateAtRoomTemp: 'solido', baseFamiliarity: 6, familyFriendly: true },
  { id: 'el_yt', label: 'Itrio', aliases: ['Y'], symbol: 'Y', atomicNumber: 39, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 6, familyFriendly: true },
  { id: 'el_pr', label: 'Praseodimio', aliases: ['Pr'], symbol: 'Pr', atomicNumber: 59, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 6, familyFriendly: true },
  { id: 'el_sc', label: 'Escandio', aliases: ['Sc'], symbol: 'Sc', atomicNumber: 21, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 5, familyFriendly: true },
  { id: 'el_v', label: 'Vanadio', aliases: [], symbol: 'V', atomicNumber: 23, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 5, familyFriendly: true },
];

export const SPACE_OBJECTS: SpaceObjectEntry[] = [
  { id: 'sp_mercurio', label: 'Mercurio', aliases: [], kind: 'planeta', baseFamiliarity: 1, familyFriendly: true },
  { id: 'sp_venus', label: 'Venus', aliases: [], kind: 'planeta', baseFamiliarity: 1, familyFriendly: true },
  { id: 'sp_tierra', label: 'Tierra', aliases: ['La Tierra', 'Planeta Tierra'], kind: 'planeta', baseFamiliarity: 1, familyFriendly: true },
  { id: 'sp_marte', label: 'Marte', aliases: ['Planeta rojo'], kind: 'planeta', baseFamiliarity: 1, familyFriendly: true },
  { id: 'sp_jupiter', label: 'Júpiter', aliases: ['Jupiter'], kind: 'planeta', hasRings: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'sp_saturno', label: 'Saturno', aliases: [], kind: 'planeta', hasRings: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'sp_urano', label: 'Urano', aliases: [], kind: 'planeta', hasRings: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'sp_neptuno', label: 'Neptuno', aliases: [], kind: 'planeta', hasRings: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'sp_pluton', label: 'Plutón', aliases: ['Pluton'], kind: 'planeta-enano', baseFamiliarity: 1, familyFriendly: true },
  { id: 'sp_ceres', label: 'Ceres', aliases: [], kind: 'planeta-enano', baseFamiliarity: 4, familyFriendly: true },
  { id: 'sp_eris', label: 'Eris', aliases: [], kind: 'planeta-enano', baseFamiliarity: 5, familyFriendly: true },
  { id: 'sp_makemake', label: 'Makemake', aliases: [], kind: 'planeta-enano', baseFamiliarity: 6, familyFriendly: true },
  { id: 'sp_haumea', label: 'Haumea', aliases: [], kind: 'planeta-enano', baseFamiliarity: 5, familyFriendly: true },
  { id: 'sp_luna', label: 'Luna', aliases: ['La Luna'], kind: 'luna', baseFamiliarity: 1, familyFriendly: true },
  { id: 'sp_europa', label: 'Europa', aliases: [], kind: 'luna', baseFamiliarity: 3, familyFriendly: true },
  { id: 'sp_titan', label: 'Titán', aliases: ['Titan'], kind: 'luna', baseFamiliarity: 3, familyFriendly: true },
  { id: 'sp_ganimedes', label: 'Ganimedes', aliases: [], kind: 'luna', baseFamiliarity: 4, familyFriendly: true },
  { id: 'sp_io', label: 'Ío', aliases: ['Io'], kind: 'luna', baseFamiliarity: 4, familyFriendly: true },
  { id: 'sp_fobos', label: 'Fobos', aliases: ['Phobos'], kind: 'luna', baseFamiliarity: 4, familyFriendly: true },
  { id: 'sp_deimos', label: 'Deimos', aliases: [], kind: 'luna', baseFamiliarity: 5, familyFriendly: true },
  { id: 'sp_encelado', label: 'Encélado', aliases: ['Encelado'], kind: 'luna', baseFamiliarity: 5, familyFriendly: true },
  { id: 'sp_calisto', label: 'Calisto', aliases: [], kind: 'luna', baseFamiliarity: 5, familyFriendly: true },
  { id: 'sp_triton', label: 'Tritón', aliases: ['Triton'], kind: 'luna', baseFamiliarity: 5, familyFriendly: true },
  { id: 'sp_caronte', label: 'Caronte', aliases: [], kind: 'luna', baseFamiliarity: 5, familyFriendly: true },
  { id: 'sp_mimas', label: 'Mimas', aliases: [], kind: 'luna', baseFamiliarity: 6, familyFriendly: true },
  { id: 'sp_sol', label: 'Sol', aliases: ['El Sol'], kind: 'estrella', baseFamiliarity: 1, familyFriendly: true },
  { id: 'sp_sirio', label: 'Sirio', aliases: ['Sirius'], kind: 'estrella', baseFamiliarity: 2, familyFriendly: true },
  { id: 'sp_polaris', label: 'Estrella Polar', aliases: ['Polaris'], kind: 'estrella', baseFamiliarity: 2, familyFriendly: true },
  { id: 'sp_betelgeuse', label: 'Betelgeuse', aliases: [], kind: 'estrella', baseFamiliarity: 3, familyFriendly: true },
  { id: 'sp_proxima', label: 'Próxima Centauri', aliases: ['Proxima Centauri'], kind: 'estrella', baseFamiliarity: 3, familyFriendly: true },
  { id: 'sp_vega', label: 'Vega', aliases: [], kind: 'estrella', baseFamiliarity: 4, familyFriendly: true },
  { id: 'sp_rigel', label: 'Rigel', aliases: [], kind: 'estrella', baseFamiliarity: 4, familyFriendly: true },
  { id: 'sp_antares', label: 'Antares', aliases: [], kind: 'estrella', baseFamiliarity: 4, familyFriendly: true },
  { id: 'sp_aldebaran', label: 'Aldebarán', aliases: ['Aldebaran'], kind: 'estrella', baseFamiliarity: 5, familyFriendly: true },
  { id: 'sp_deneb', label: 'Deneb', aliases: [], kind: 'estrella', baseFamiliarity: 5, familyFriendly: true },
  { id: 'sp_altair', label: 'Altair', aliases: [], kind: 'estrella', baseFamiliarity: 5, familyFriendly: true },
  { id: 'sp_canopus', label: 'Canopus', aliases: [], kind: 'estrella', baseFamiliarity: 6, familyFriendly: true },
];

export const BODY_PARTS: BodyPartEntry[] = [
  { id: 'bp_corazon', label: 'Corazón', aliases: ['Corazon'], kind: 'organo', region: 'tronco', baseFamiliarity: 1, familyFriendly: true },
  { id: 'bp_cerebro', label: 'Cerebro', aliases: [], kind: 'organo', region: 'cabeza', baseFamiliarity: 1, familyFriendly: true },
  { id: 'bp_pulmon', label: 'Pulmón', aliases: ['Pulmon', 'Pulmones'], kind: 'organo', region: 'tronco', baseFamiliarity: 1, familyFriendly: true },
  { id: 'bp_higado', label: 'Hígado', aliases: ['Higado'], kind: 'organo', region: 'tronco', baseFamiliarity: 1, familyFriendly: true },
  { id: 'bp_estomago', label: 'Estómago', aliases: ['Estomago'], kind: 'organo', region: 'tronco', baseFamiliarity: 1, familyFriendly: true },
  { id: 'bp_rinon', label: 'Riñón', aliases: ['Rinon', 'Riñones'], kind: 'organo', region: 'tronco', baseFamiliarity: 2, familyFriendly: true },
  { id: 'bp_intestino', label: 'Intestino', aliases: ['Intestino delgado', 'Intestino grueso'], kind: 'organo', region: 'tronco', baseFamiliarity: 2, familyFriendly: true },
  { id: 'bp_pancreas', label: 'Páncreas', aliases: ['Pancreas'], kind: 'organo', region: 'tronco', baseFamiliarity: 2, familyFriendly: true },
  { id: 'bp_bazo', label: 'Bazo', aliases: [], kind: 'organo', region: 'tronco', baseFamiliarity: 4, familyFriendly: true },
  { id: 'bp_vesicula', label: 'Vesícula biliar', aliases: ['Vesícula', 'Vesicula'], kind: 'organo', region: 'tronco', baseFamiliarity: 4, familyFriendly: true },
  { id: 'bp_tiroides', label: 'Tiroides', aliases: [], kind: 'organo', region: 'cabeza', baseFamiliarity: 3, familyFriendly: true },
  { id: 'bp_vejiga', label: 'Vejiga', aliases: [], kind: 'organo', region: 'tronco', baseFamiliarity: 3, familyFriendly: true },
  { id: 'bp_piel', label: 'Piel', aliases: ['La piel'], kind: 'organo', region: 'extremidades', baseFamiliarity: 2, familyFriendly: true },
  { id: 'bp_ojo', label: 'Ojo', aliases: ['Ojos'], kind: 'organo', region: 'cabeza', baseFamiliarity: 2, familyFriendly: true },
  { id: 'bp_lengua', label: 'Lengua', aliases: [], kind: 'organo', region: 'cabeza', baseFamiliarity: 2, familyFriendly: true },
  { id: 'bp_timo', label: 'Timo', aliases: ['Glándula timo'], kind: 'organo', region: 'tronco', baseFamiliarity: 5, familyFriendly: true },
  { id: 'bp_pineal', label: 'Glándula pineal', aliases: ['Pineal'], kind: 'organo', region: 'cabeza', baseFamiliarity: 5, familyFriendly: true },
  { id: 'bp_suprarrenal', label: 'Glándula suprarrenal', aliases: ['Suprarrenal'], kind: 'organo', region: 'tronco', baseFamiliarity: 6, familyFriendly: true },
  { id: 'bp_femur', label: 'Fémur', aliases: ['Femur'], kind: 'hueso', region: 'extremidades', baseFamiliarity: 1, familyFriendly: true },
  { id: 'bp_craneo', label: 'Cráneo', aliases: ['Craneo'], kind: 'hueso', region: 'cabeza', baseFamiliarity: 1, familyFriendly: true },
  { id: 'bp_humero', label: 'Húmero', aliases: ['Humero'], kind: 'hueso', region: 'extremidades', baseFamiliarity: 2, familyFriendly: true },
  { id: 'bp_radio', label: 'Radio', aliases: [], kind: 'hueso', region: 'extremidades', baseFamiliarity: 2, familyFriendly: true },
  { id: 'bp_cubito', label: 'Cúbito', aliases: ['Cubito'], kind: 'hueso', region: 'extremidades', baseFamiliarity: 3, familyFriendly: true },
  { id: 'bp_tibia', label: 'Tibia', aliases: [], kind: 'hueso', region: 'extremidades', baseFamiliarity: 2, familyFriendly: true },
  { id: 'bp_perone', label: 'Peroné', aliases: ['Perone', 'Fíbula'], kind: 'hueso', region: 'extremidades', baseFamiliarity: 3, familyFriendly: true },
  { id: 'bp_clavicula', label: 'Clavícula', aliases: ['Clavicula'], kind: 'hueso', region: 'tronco', baseFamiliarity: 2, familyFriendly: true },
  { id: 'bp_esternon', label: 'Esternón', aliases: ['Esternon'], kind: 'hueso', region: 'tronco', baseFamiliarity: 3, familyFriendly: true },
  { id: 'bp_costilla', label: 'Costilla', aliases: ['Costillas'], kind: 'hueso', region: 'tronco', baseFamiliarity: 1, familyFriendly: true },
  { id: 'bp_rotula', label: 'Rótula', aliases: ['Rotula'], kind: 'hueso', region: 'extremidades', baseFamiliarity: 3, familyFriendly: true },
  { id: 'bp_escapula', label: 'Escápula', aliases: ['Omóplato', 'Omoplato'], kind: 'hueso', region: 'tronco', baseFamiliarity: 3, familyFriendly: true },
  { id: 'bp_mandibula', label: 'Mandíbula', aliases: ['Mandibula'], kind: 'hueso', region: 'cabeza', baseFamiliarity: 2, familyFriendly: true },
  { id: 'bp_estribo', label: 'Estribo', aliases: [], kind: 'hueso', region: 'cabeza', baseFamiliarity: 4, familyFriendly: true },
  { id: 'bp_yunque', label: 'Yunque', aliases: [], kind: 'hueso', region: 'cabeza', baseFamiliarity: 4, familyFriendly: true },
  { id: 'bp_martillo', label: 'Martillo', aliases: [], kind: 'hueso', region: 'cabeza', baseFamiliarity: 4, familyFriendly: true },
  { id: 'bp_hioides', label: 'Hioides', aliases: ['Hueso hioides'], kind: 'hueso', region: 'cabeza', baseFamiliarity: 5, familyFriendly: true },
  { id: 'bp_escafoides', label: 'Escafoides', aliases: [], kind: 'hueso', region: 'extremidades', baseFamiliarity: 5, familyFriendly: true },
  { id: 'bp_astragalo', label: 'Astrágalo', aliases: ['Astragalo'], kind: 'hueso', region: 'extremidades', baseFamiliarity: 6, familyFriendly: true },
  { id: 'bp_etmoides', label: 'Etmoides', aliases: ['Hueso etmoides'], kind: 'hueso', region: 'cabeza', baseFamiliarity: 6, familyFriendly: true },
];

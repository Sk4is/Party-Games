import type { BaseFamiliarity, ScienceElementEntry } from './datasetsGeoBio';

/**
 * Authoritatively complete dataset of ALL 50 Spanish provinces.
 * Source: Organización territorial de España (INE / Constitución Española).
 * Includes co-official names and standard aliases in Spanish, Catalan, Galician, and Basque.
 */
export interface SpainProvinceEntry {
  id: string;
  label: string;
  aliases: string[];
  community: string;
  coastal: boolean;
  island?: boolean;
  north?: boolean;
  south?: boolean;
  baseFamiliarity: BaseFamiliarity;
  familyFriendly: boolean;
}

export const SPAIN_PROVINCES: SpainProvinceEntry[] = [
  // Andalucía (8)
  { id: 'es_pr_almeria', label: 'Almería', aliases: ['Almeria'], community: 'Andalucía', coastal: true, south: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'es_pr_cadiz', label: 'Cádiz', aliases: ['Cadiz'], community: 'Andalucía', coastal: true, south: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'es_pr_cordoba', label: 'Córdoba', aliases: ['Cordoba'], community: 'Andalucía', coastal: false, south: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'es_pr_granada', label: 'Granada', aliases: [], community: 'Andalucía', coastal: true, south: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'es_pr_huelva', label: 'Huelva', aliases: [], community: 'Andalucía', coastal: true, south: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'es_pr_jaen', label: 'Jaén', aliases: ['Jaen'], community: 'Andalucía', coastal: false, south: true, baseFamiliarity: 4, familyFriendly: true },
  { id: 'es_pr_malaga', label: 'Málaga', aliases: ['Malaga'], community: 'Andalucía', coastal: true, south: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'es_pr_sevilla', label: 'Sevilla', aliases: [], community: 'Andalucía', coastal: false, south: true, baseFamiliarity: 1, familyFriendly: true },

  // Aragón (3)
  { id: 'es_pr_huesca', label: 'Huesca', aliases: [], community: 'Aragón', coastal: false, north: true, baseFamiliarity: 4, familyFriendly: true },
  { id: 'es_pr_teruel', label: 'Teruel', aliases: [], community: 'Aragón', coastal: false, baseFamiliarity: 5, familyFriendly: true },
  { id: 'es_pr_zaragoza', label: 'Zaragoza', aliases: [], community: 'Aragón', coastal: false, north: true, baseFamiliarity: 1, familyFriendly: true },

  // Asturias (1)
  { id: 'es_pr_asturias', label: 'Asturias', aliases: ['Principado de Asturias'], community: 'Principado de Asturias', coastal: true, north: true, baseFamiliarity: 2, familyFriendly: true },

  // Illes Balears (1)
  { id: 'es_pr_baleares', label: 'Baleares', aliases: ['Illes Balears', 'Islas Baleares'], community: 'Illes Balears', coastal: true, island: true, baseFamiliarity: 2, familyFriendly: true },

  // Canarias (2)
  { id: 'es_pr_las_palmas', label: 'Las Palmas', aliases: ['Provincia de Las Palmas'], community: 'Canarias', coastal: true, island: true, south: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'es_pr_tenerife', label: 'Santa Cruz de Tenerife', aliases: ['Tenerife', 'Provincia de Santa Cruz de Tenerife'], community: 'Canarias', coastal: true, island: true, south: true, baseFamiliarity: 2, familyFriendly: true },

  // Cantabria (1)
  { id: 'es_pr_cantabria', label: 'Cantabria', aliases: [], community: 'Cantabria', coastal: true, north: true, baseFamiliarity: 2, familyFriendly: true },

  // Castilla-La Mancha (5)
  { id: 'es_pr_albacete', label: 'Albacete', aliases: [], community: 'Castilla-La Mancha', coastal: false, baseFamiliarity: 3, familyFriendly: true },
  { id: 'es_pr_ciudad_real', label: 'Ciudad Real', aliases: [], community: 'Castilla-La Mancha', coastal: false, baseFamiliarity: 4, familyFriendly: true },
  { id: 'es_pr_cuenca', label: 'Cuenca', aliases: [], community: 'Castilla-La Mancha', coastal: false, baseFamiliarity: 4, familyFriendly: true },
  { id: 'es_pr_guadalajara', label: 'Guadalajara', aliases: [], community: 'Castilla-La Mancha', coastal: false, baseFamiliarity: 4, familyFriendly: true },
  { id: 'es_pr_toledo', label: 'Toledo', aliases: [], community: 'Castilla-La Mancha', coastal: false, baseFamiliarity: 2, familyFriendly: true },

  // Castilla y León (9)
  { id: 'es_pr_avila', label: 'Ávila', aliases: ['Avila'], community: 'Castilla y León', coastal: false, baseFamiliarity: 4, familyFriendly: true },
  { id: 'es_pr_burgos', label: 'Burgos', aliases: [], community: 'Castilla y León', coastal: false, north: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'es_pr_leon', label: 'León', aliases: ['Leon'], community: 'Castilla y León', coastal: false, north: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'es_pr_palencia', label: 'Palencia', aliases: [], community: 'Castilla y León', coastal: false, north: true, baseFamiliarity: 5, familyFriendly: true },
  { id: 'es_pr_salamanca', label: 'Salamanca', aliases: [], community: 'Castilla y León', coastal: false, baseFamiliarity: 2, familyFriendly: true },
  { id: 'es_pr_segovia', label: 'Segovia', aliases: [], community: 'Castilla y León', coastal: false, baseFamiliarity: 3, familyFriendly: true },
  { id: 'es_pr_soria', label: 'Soria', aliases: [], community: 'Castilla y León', coastal: false, north: true, baseFamiliarity: 6, familyFriendly: true },
  { id: 'es_pr_valladolid', label: 'Valladolid', aliases: [], community: 'Castilla y León', coastal: false, north: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'es_pr_zamora', label: 'Zamora', aliases: [], community: 'Castilla y León', coastal: false, north: true, baseFamiliarity: 5, familyFriendly: true },

  // Cataluña (4)
  { id: 'es_pr_barcelona', label: 'Barcelona', aliases: [], community: 'Cataluña', coastal: true, north: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'es_pr_girona', label: 'Girona', aliases: ['Gerona'], community: 'Cataluña', coastal: true, north: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'es_pr_lleida', label: 'Lleida', aliases: ['Lérida', 'Lerida'], community: 'Cataluña', coastal: false, north: true, baseFamiliarity: 4, familyFriendly: true },
  { id: 'es_pr_tarragona', label: 'Tarragona', aliases: [], community: 'Cataluña', coastal: true, north: true, baseFamiliarity: 3, familyFriendly: true },

  // Comunitat Valenciana (3)
  { id: 'es_pr_alicante', label: 'Alicante', aliases: ['Alacant'], community: 'Comunitat Valenciana', coastal: true, south: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'es_pr_castellon', label: 'Castellón', aliases: ['Castelló', 'Castello', 'Castellon', 'Castellón de la Plana'], community: 'Comunitat Valenciana', coastal: true, baseFamiliarity: 4, familyFriendly: true },
  { id: 'es_pr_valencia', label: 'Valencia', aliases: ['València'], community: 'Comunitat Valenciana', coastal: true, baseFamiliarity: 1, familyFriendly: true },

  // Extremadura (2)
  { id: 'es_pr_badajoz', label: 'Badajoz', aliases: [], community: 'Extremadura', coastal: false, south: true, baseFamiliarity: 4, familyFriendly: true },
  { id: 'es_pr_caceres', label: 'Cáceres', aliases: ['Caceres'], community: 'Extremadura', coastal: false, baseFamiliarity: 4, familyFriendly: true },

  // Galicia (4)
  { id: 'es_pr_coruna', label: 'A Coruña', aliases: ['La Coruña', 'La Coruna', 'Coruña', 'Coruna'], community: 'Galicia', coastal: true, north: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'es_pr_lugo', label: 'Lugo', aliases: [], community: 'Galicia', coastal: true, north: true, baseFamiliarity: 4, familyFriendly: true },
  { id: 'es_pr_ourense', label: 'Ourense', aliases: ['Orense'], community: 'Galicia', coastal: false, north: true, baseFamiliarity: 5, familyFriendly: true },
  { id: 'es_pr_pontevedra', label: 'Pontevedra', aliases: [], community: 'Galicia', coastal: true, north: true, baseFamiliarity: 3, familyFriendly: true },

  // La Rioja (1)
  { id: 'es_pr_rioja', label: 'La Rioja', aliases: ['Rioja'], community: 'La Rioja', coastal: false, north: true, baseFamiliarity: 3, familyFriendly: true },

  // Comunidad de Madrid (1)
  { id: 'es_pr_madrid', label: 'Madrid', aliases: ['Comunidad de Madrid'], community: 'Comunidad de Madrid', coastal: false, baseFamiliarity: 1, familyFriendly: true },

  // Región de Murcia (1)
  { id: 'es_pr_murcia', label: 'Murcia', aliases: ['Región de Murcia'], community: 'Región de Murcia', coastal: true, south: true, baseFamiliarity: 2, familyFriendly: true },

  // Comunidad Foral de Navarra (1)
  { id: 'es_pr_navarra', label: 'Navarra', aliases: ['Nafarroa', 'Comunidad Foral de Navarra'], community: 'Navarra', coastal: false, north: true, baseFamiliarity: 3, familyFriendly: true },

  // País Vasco (3)
  { id: 'es_pr_alava', label: 'Álava', aliases: ['Alava', 'Araba'], community: 'País Vasco', coastal: false, north: true, baseFamiliarity: 4, familyFriendly: true },
  { id: 'es_pr_gipuzkoa', label: 'Gipuzkoa', aliases: ['Guipúzcoa', 'Guipuzcoa'], community: 'País Vasco', coastal: true, north: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'es_pr_bizkaia', label: 'Bizkaia', aliases: ['Vizcaya'], community: 'País Vasco', coastal: true, north: true, baseFamiliarity: 2, familyFriendly: true },
];

/**
 * Remaining 58 IUPAC elements so SCIENCE_ELEMENTS + EXTRA_CHEMICAL_ELEMENTS = ALL 118 elements!
 */
export const EXTRA_CHEMICAL_ELEMENTS: ScienceElementEntry[] = [
  { id: 'el_be', label: 'Berilio', aliases: ['Be'], symbol: 'Be', atomicNumber: 4, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 3, familyFriendly: true },
  { id: 'el_sr', label: 'Estroncio', aliases: ['Sr'], symbol: 'Sr', atomicNumber: 38, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 4, familyFriendly: true },
  { id: 'el_zr', label: 'Circonio', aliases: ['Zirconio', 'Zr'], symbol: 'Zr', atomicNumber: 40, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 4, familyFriendly: true },
  { id: 'el_nb', label: 'Niobio', aliases: ['Nb'], symbol: 'Nb', atomicNumber: 41, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 5, familyFriendly: true },
  { id: 'el_mo', label: 'Molibdeno', aliases: ['Mo'], symbol: 'Mo', atomicNumber: 42, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 5, familyFriendly: true },
  { id: 'el_tc', label: 'Tecnecio', aliases: ['Tc'], symbol: 'Tc', atomicNumber: 43, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 5, familyFriendly: true },
  { id: 'el_ru', label: 'Rutenio', aliases: ['Ru'], symbol: 'Ru', atomicNumber: 44, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 5, familyFriendly: true },
  { id: 'el_rh', label: 'Rodio', aliases: ['Rh'], symbol: 'Rh', atomicNumber: 45, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 5, familyFriendly: true },
  { id: 'el_pd', label: 'Paladio', aliases: ['Pd'], symbol: 'Pd', atomicNumber: 46, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 4, familyFriendly: true },
  { id: 'el_cd', label: 'Cadmio', aliases: ['Cd'], symbol: 'Cd', atomicNumber: 48, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 4, familyFriendly: true },
  { id: 'el_in', label: 'Indio', aliases: ['In'], symbol: 'In', atomicNumber: 49, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 4, familyFriendly: true },
  { id: 'el_ba', label: 'Bario', aliases: ['Ba'], symbol: 'Ba', atomicNumber: 56, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 3, familyFriendly: true },
  { id: 'el_la', label: 'Lantano', aliases: ['La'], symbol: 'La', atomicNumber: 57, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 5, familyFriendly: true },
  { id: 'el_ce', label: 'Cerio', aliases: ['Ce'], symbol: 'Ce', atomicNumber: 58, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 5, familyFriendly: true },
  { id: 'el_nd', label: 'Neodimio', aliases: ['Nd'], symbol: 'Nd', atomicNumber: 60, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 4, familyFriendly: true },
  { id: 'el_pm', label: 'Prometio', aliases: ['Pm'], symbol: 'Pm', atomicNumber: 61, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 5, familyFriendly: true },
  { id: 'el_sm', label: 'Samario', aliases: ['Sm'], symbol: 'Sm', atomicNumber: 62, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 5, familyFriendly: true },
  { id: 'el_eu', label: 'Europio', aliases: ['Eu'], symbol: 'Eu', atomicNumber: 63, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 5, familyFriendly: true },
  { id: 'el_gd', label: 'Gadolinio', aliases: ['Gd'], symbol: 'Gd', atomicNumber: 64, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 5, familyFriendly: true },
  { id: 'el_tb', label: 'Terbio', aliases: ['Tb'], symbol: 'Tb', atomicNumber: 65, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 5, familyFriendly: true },
  { id: 'el_dy', label: 'Disprosio', aliases: ['Dy'], symbol: 'Dy', atomicNumber: 66, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 5, familyFriendly: true },
  { id: 'el_ho', label: 'Holmio', aliases: ['Ho'], symbol: 'Ho', atomicNumber: 67, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 5, familyFriendly: true },
  { id: 'el_er', label: 'Erbio', aliases: ['Er'], symbol: 'Er', atomicNumber: 68, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 5, familyFriendly: true },
  { id: 'el_tm', label: 'Tulio', aliases: ['Tm'], symbol: 'Tm', atomicNumber: 69, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 6, familyFriendly: true },
  { id: 'el_yb', label: 'Iterbio', aliases: ['Yb'], symbol: 'Yb', atomicNumber: 70, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 5, familyFriendly: true },
  { id: 'el_lu', label: 'Lutecio', aliases: ['Lu'], symbol: 'Lu', atomicNumber: 71, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 5, familyFriendly: true },
  { id: 'el_hf', label: 'Hafnio', aliases: ['Hf'], symbol: 'Hf', atomicNumber: 72, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 5, familyFriendly: true },
  { id: 'el_ta', label: 'Tántalo', aliases: ['Tantalo', 'Tantalio', 'Ta'], symbol: 'Ta', atomicNumber: 73, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 5, familyFriendly: true },
  { id: 'el_re', label: 'Renio', aliases: ['Re'], symbol: 'Re', atomicNumber: 75, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 5, familyFriendly: true },
  { id: 'el_ir', label: 'Iridio', aliases: ['Ir'], symbol: 'Ir', atomicNumber: 77, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 4, familyFriendly: true },
  { id: 'el_tl', label: 'Talio', aliases: ['Tl'], symbol: 'Tl', atomicNumber: 81, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 5, familyFriendly: true },
  { id: 'el_ra', label: 'Radio', aliases: ['Ra'], symbol: 'Ra', atomicNumber: 88, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 2, familyFriendly: true },
  { id: 'el_ac', label: 'Actinio', aliases: ['Ac'], symbol: 'Ac', atomicNumber: 89, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 5, familyFriendly: true },
  { id: 'el_th', label: 'Torio', aliases: ['Th'], symbol: 'Th', atomicNumber: 90, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 4, familyFriendly: true },
  { id: 'el_pa', label: 'Protactinio', aliases: ['Pa'], symbol: 'Pa', atomicNumber: 91, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 5, familyFriendly: true },
  { id: 'el_np', label: 'Neptunio', aliases: ['Np'], symbol: 'Np', atomicNumber: 93, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 4, familyFriendly: true },
  { id: 'el_am', label: 'Americio', aliases: ['Am'], symbol: 'Am', atomicNumber: 95, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 4, familyFriendly: true },
  { id: 'el_cm', label: 'Curio', aliases: ['Cm'], symbol: 'Cm', atomicNumber: 96, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 4, familyFriendly: true },
  { id: 'el_bk', label: 'Berkelio', aliases: ['Bk'], symbol: 'Bk', atomicNumber: 97, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 5, familyFriendly: true },
  { id: 'el_cf', label: 'Californio', aliases: ['Cf'], symbol: 'Cf', atomicNumber: 98, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 5, familyFriendly: true },
  { id: 'el_es', label: 'Einstenio', aliases: ['Es'], symbol: 'Es', atomicNumber: 99, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 4, familyFriendly: true },
  { id: 'el_fm', label: 'Fermio', aliases: ['Fm'], symbol: 'Fm', atomicNumber: 100, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 5, familyFriendly: true },
  { id: 'el_md', label: 'Mendelevio', aliases: ['Md'], symbol: 'Md', atomicNumber: 101, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 5, familyFriendly: true },
  { id: 'el_no', label: 'Nobelio', aliases: ['No'], symbol: 'No', atomicNumber: 102, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 5, familyFriendly: true },
  { id: 'el_lr', label: 'Lawrencio', aliases: ['Laurencio', 'Lr'], symbol: 'Lr', atomicNumber: 103, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 5, familyFriendly: true },
  { id: 'el_rf', label: 'Rutherfordio', aliases: ['Rf'], symbol: 'Rf', atomicNumber: 104, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 5, familyFriendly: true },
  { id: 'el_db', label: 'Dubnio', aliases: ['Db'], symbol: 'Db', atomicNumber: 105, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 5, familyFriendly: true },
  { id: 'el_sg', label: 'Seaborgio', aliases: ['Sg'], symbol: 'Sg', atomicNumber: 106, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 5, familyFriendly: true },
  { id: 'el_bh', label: 'Bohrio', aliases: ['Bh'], symbol: 'Bh', atomicNumber: 107, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 5, familyFriendly: true },
  { id: 'el_hs', label: 'Hassio', aliases: ['Hs'], symbol: 'Hs', atomicNumber: 108, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 5, familyFriendly: true },
  { id: 'el_mt', label: 'Meitnerio', aliases: ['Mt'], symbol: 'Mt', atomicNumber: 109, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 5, familyFriendly: true },
  { id: 'el_ds', label: 'Darmstatio', aliases: ['Darmstadtio', 'Ds'], symbol: 'Ds', atomicNumber: 110, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 5, familyFriendly: true },
  { id: 'el_rg', label: 'Roentgenio', aliases: ['Rg'], symbol: 'Rg', atomicNumber: 111, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 5, familyFriendly: true },
  { id: 'el_cn', label: 'Copernicio', aliases: ['Cn'], symbol: 'Cn', atomicNumber: 112, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 5, familyFriendly: true },
  { id: 'el_nh', label: 'Nihonio', aliases: ['Nh'], symbol: 'Nh', atomicNumber: 113, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 5, familyFriendly: true },
  { id: 'el_fl', label: 'Flerovio', aliases: ['Fl'], symbol: 'Fl', atomicNumber: 114, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 5, familyFriendly: true },
  { id: 'el_mc', label: 'Moscovio', aliases: ['Mc'], symbol: 'Mc', atomicNumber: 115, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 5, familyFriendly: true },
  { id: 'el_lv', label: 'Livermorio', aliases: ['Lv'], symbol: 'Lv', atomicNumber: 116, group: 'metal', stateAtRoomTemp: 'solido', baseFamiliarity: 5, familyFriendly: true },
];

export interface WorldRiverEntry {
  id: string;
  label: string;
  aliases: string[];
  continent: 'sudamerica' | 'europa' | 'asia' | 'africa' | 'norteamerica';
  inSpain?: boolean;
  baseFamiliarity: BaseFamiliarity;
  familyFriendly: boolean;
}

export const WORLD_RIVERS: WorldRiverEntry[] = [
  // Sudamérica
  { id: 'rv_amazonas', label: 'Amazonas', aliases: ['Río Amazonas'], continent: 'sudamerica', baseFamiliarity: 1, familyFriendly: true },
  { id: 'rv_parana', label: 'Paraná', aliases: ['Parana', 'Río Paraná'], continent: 'sudamerica', baseFamiliarity: 2, familyFriendly: true },
  { id: 'rv_orinoco', label: 'Orinoco', aliases: ['Río Orinoco'], continent: 'sudamerica', baseFamiliarity: 2, familyFriendly: true },
  { id: 'rv_magdalena', label: 'Magdalena', aliases: ['Río Magdalena'], continent: 'sudamerica', baseFamiliarity: 3, familyFriendly: true },
  { id: 'rv_plata', label: 'Río de la Plata', aliases: ['La Plata'], continent: 'sudamerica', baseFamiliarity: 2, familyFriendly: true },
  { id: 'rv_uruguay', label: 'Uruguay', aliases: ['Río Uruguay'], continent: 'sudamerica', baseFamiliarity: 3, familyFriendly: true },
  { id: 'rv_paraguay', label: 'Paraguay', aliases: ['Río Paraguay'], continent: 'sudamerica', baseFamiliarity: 3, familyFriendly: true },
  { id: 'rv_sao_francisco', label: 'São Francisco', aliases: ['San Francisco', 'Sao Francisco'], continent: 'sudamerica', baseFamiliarity: 4, familyFriendly: true },
  { id: 'rv_negro', label: 'Río Negro', aliases: [], continent: 'sudamerica', baseFamiliarity: 3, familyFriendly: true },
  { id: 'rv_madeira', label: 'Madeira', aliases: ['Río Madeira'], continent: 'sudamerica', baseFamiliarity: 5, familyFriendly: true },
  { id: 'rv_ucayali', label: 'Ucayali', aliases: ['Río Ucayali'], continent: 'sudamerica', baseFamiliarity: 5, familyFriendly: true },
  { id: 'rv_marañon', label: 'Marañón', aliases: ['Maranon'], continent: 'sudamerica', baseFamiliarity: 5, familyFriendly: true },
  { id: 'rv_cauca', label: 'Cauca', aliases: ['Río Cauca'], continent: 'sudamerica', baseFamiliarity: 4, familyFriendly: true },
  { id: 'rv_biobio', label: 'Biobío', aliases: ['Biobio'], continent: 'sudamerica', baseFamiliarity: 5, familyFriendly: true },
  { id: 'rv_esequibo', label: 'Esequibo', aliases: ['Río Esequibo'], continent: 'sudamerica', baseFamiliarity: 6, familyFriendly: true },

  // Europa y España
  { id: 'rv_ebro', label: 'Ebro', aliases: ['Río Ebro'], continent: 'europa', inSpain: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'rv_tajo', label: 'Tajo', aliases: ['Río Tajo', 'Tejo'], continent: 'europa', inSpain: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'rv_duero', label: 'Duero', aliases: ['Río Duero', 'Douro'], continent: 'europa', inSpain: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'rv_guadalquivir', label: 'Guadalquivir', aliases: ['Río Guadalquivir'], continent: 'europa', inSpain: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'rv_guadiana', label: 'Guadiana', aliases: ['Río Guadiana'], continent: 'europa', inSpain: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'rv_mino', label: 'Miño', aliases: ['Mino', 'Minho'], continent: 'europa', inSpain: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'rv_jucar', label: 'Júcar', aliases: ['Jucar', 'Xúquer'], continent: 'europa', inSpain: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'rv_segura', label: 'Segura', aliases: ['Río Segura'], continent: 'europa', inSpain: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'rv_turia', label: 'Turia', aliases: ['Río Turia'], continent: 'europa', inSpain: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'rv_piso', label: 'Pisuerga', aliases: ['Río Pisuerga'], continent: 'europa', inSpain: true, baseFamiliarity: 4, familyFriendly: true },
  { id: 'rv_sil', label: 'Sil', aliases: ['Río Sil'], continent: 'europa', inSpain: true, baseFamiliarity: 4, familyFriendly: true },
  { id: 'rv_esla', label: 'Esla', aliases: ['Río Esla'], continent: 'europa', inSpain: true, baseFamiliarity: 5, familyFriendly: true },
  { id: 'rv_carrión', label: 'Carrión', aliases: ['Carrion'], continent: 'europa', inSpain: true, baseFamiliarity: 6, familyFriendly: true },
  { id: 'rv_danubio', label: 'Danubio', aliases: ['Río Danubio'], continent: 'europa', baseFamiliarity: 1, familyFriendly: true },
  { id: 'rv_sena', label: 'Sena', aliases: ['Río Sena', 'Seine'], continent: 'europa', baseFamiliarity: 1, familyFriendly: true },
  { id: 'rv_tamesis', label: 'Támesis', aliases: ['Tamesis', 'Thames'], continent: 'europa', baseFamiliarity: 1, familyFriendly: true },
  { id: 'rv_rin', label: 'Rin', aliases: ['Río Rin', 'Rhine'], continent: 'europa', baseFamiliarity: 1, familyFriendly: true },
  { id: 'rv_volga', label: 'Volga', aliases: ['Río Volga'], continent: 'europa', baseFamiliarity: 2, familyFriendly: true },
  { id: 'rv_loira', label: 'Loira', aliases: ['Loire'], continent: 'europa', baseFamiliarity: 3, familyFriendly: true },
  { id: 'rv_po', label: 'Po', aliases: ['Río Po'], continent: 'europa', baseFamiliarity: 3, familyFriendly: true },
  { id: 'rv_tiber', label: 'Tíber', aliases: ['Tiber'], continent: 'europa', baseFamiliarity: 2, familyFriendly: true },
  { id: 'rv_elba', label: 'Elba', aliases: ['Elbe'], continent: 'europa', baseFamiliarity: 4, familyFriendly: true },
  { id: 'rv_dnieper', label: 'Dniéper', aliases: ['Dnieper'], continent: 'europa', baseFamiliarity: 4, familyFriendly: true },
  { id: 'rv_vistula', label: 'Vístula', aliases: ['Vistula'], continent: 'europa', baseFamiliarity: 4, familyFriendly: true },
  { id: 'rv_shannon', label: 'Shannon', aliases: [], continent: 'europa', baseFamiliarity: 5, familyFriendly: true },

  // África, Asia, Norteamérica
  { id: 'rv_nilo', label: 'Nilo', aliases: ['Río Nilo'], continent: 'africa', baseFamiliarity: 1, familyFriendly: true },
  { id: 'rv_congo', label: 'Congo', aliases: ['Río Congo'], continent: 'africa', baseFamiliarity: 2, familyFriendly: true },
  { id: 'rv_zambeze', label: 'Zambeze', aliases: ['Zambezi'], continent: 'africa', baseFamiliarity: 4, familyFriendly: true },
  { id: 'rv_niger', label: 'Níger', aliases: ['Niger', 'Río Níger'], continent: 'africa', baseFamiliarity: 3, familyFriendly: true },
  { id: 'rv_limpopo', label: 'Limpopo', aliases: [], continent: 'africa', baseFamiliarity: 5, familyFriendly: true },
  { id: 'rv_orange', label: 'Orange', aliases: ['Río Orange'], continent: 'africa', baseFamiliarity: 5, familyFriendly: true },
  { id: 'rv_okavango', label: 'Okavango', aliases: [], continent: 'africa', baseFamiliarity: 4, familyFriendly: true },
  { id: 'rv_senegal', label: 'Senegal', aliases: ['Río Senegal'], continent: 'africa', baseFamiliarity: 4, familyFriendly: true },
  { id: 'rv_ganges', label: 'Ganges', aliases: ['Río Ganges'], continent: 'asia', baseFamiliarity: 1, familyFriendly: true },
  { id: 'rv_yangtse', label: 'Yangtsé', aliases: ['Yangtse', 'Río Azul'], continent: 'asia', baseFamiliarity: 2, familyFriendly: true },
  { id: 'rv_mekong', label: 'Mekong', aliases: [], continent: 'asia', baseFamiliarity: 3, familyFriendly: true },
  { id: 'rv_tigris', label: 'Tigris', aliases: [], continent: 'asia', baseFamiliarity: 2, familyFriendly: true },
  { id: 'rv_eufrates', label: 'Éufrates', aliases: ['Eufrates'], continent: 'asia', baseFamiliarity: 2, familyFriendly: true },
  { id: 'rv_indo', label: 'Indo', aliases: ['Río Indo'], continent: 'asia', baseFamiliarity: 3, familyFriendly: true },
  { id: 'rv_amarillo', label: 'Río Amarillo', aliases: ['Huang He'], continent: 'asia', baseFamiliarity: 2, familyFriendly: true },
  { id: 'rv_brahmaputra', label: 'Brahmaputra', aliases: [], continent: 'asia', baseFamiliarity: 5, familyFriendly: true },
  { id: 'rv_misisipi', label: 'Misisipi', aliases: ['Mississippi', 'Misisipí'], continent: 'norteamerica', baseFamiliarity: 1, familyFriendly: true },
  { id: 'rv_colorado', label: 'Colorado', aliases: ['Río Colorado'], continent: 'norteamerica', baseFamiliarity: 2, familyFriendly: true },
  { id: 'rv_rio_grande', label: 'Río Grande', aliases: ['Río Bravo'], continent: 'norteamerica', baseFamiliarity: 2, familyFriendly: true },
  { id: 'rv_misuri', label: 'Misuri', aliases: ['Missouri'], continent: 'norteamerica', baseFamiliarity: 3, familyFriendly: true },
  { id: 'rv_san_lorenzo', label: 'San Lorenzo', aliases: ['Saint Lawrence'], continent: 'norteamerica', baseFamiliarity: 4, familyFriendly: true },
  { id: 'rv_yukon', label: 'Yukón', aliases: ['Yukon'], continent: 'norteamerica', baseFamiliarity: 4, familyFriendly: true },
  { id: 'rv_mackenzie', label: 'Mackenzie', aliases: [], continent: 'norteamerica', baseFamiliarity: 5, familyFriendly: true },
  { id: 'rv_columbia', label: 'Columbia', aliases: ['Río Columbia'], continent: 'norteamerica', baseFamiliarity: 4, familyFriendly: true },
];

export interface ProgrammingLanguageEntry {
  id: string;
  label: string;
  aliases: string[];
  paradigm: 'web' | 'sistemas' | 'scripting' | 'clasico' | 'funcional' | 'datos';
  era: 'pre-1990' | '1990s' | '2000s' | '2010s-plus';
  baseFamiliarity: BaseFamiliarity;
  familyFriendly: boolean;
}

export const PROGRAMMING_LANGUAGES: ProgrammingLanguageEntry[] = [
  { id: 'pl_python', label: 'Python', aliases: [], paradigm: 'scripting', era: '1990s', baseFamiliarity: 1, familyFriendly: true },
  { id: 'pl_js', label: 'JavaScript', aliases: ['JS', 'ECMAScript'], paradigm: 'web', era: '1990s', baseFamiliarity: 1, familyFriendly: true },
  { id: 'pl_java', label: 'Java', aliases: [], paradigm: 'sistemas', era: '1990s', baseFamiliarity: 1, familyFriendly: true },
  { id: 'pl_c', label: 'C', aliases: ['Lenguaje C'], paradigm: 'sistemas', era: 'pre-1990', baseFamiliarity: 1, familyFriendly: true },
  { id: 'pl_cpp', label: 'C++', aliases: ['CPP', 'C plus plus'], paradigm: 'sistemas', era: 'pre-1990', baseFamiliarity: 1, familyFriendly: true },
  { id: 'pl_csharp', label: 'C#', aliases: ['C Sharp', 'CSharp'], paradigm: 'sistemas', era: '2000s', baseFamiliarity: 2, familyFriendly: true },
  { id: 'pl_php', label: 'PHP', aliases: [], paradigm: 'web', era: '1990s', baseFamiliarity: 2, familyFriendly: true },
  { id: 'pl_ts', label: 'TypeScript', aliases: ['TS'], paradigm: 'web', era: '2010s-plus', baseFamiliarity: 2, familyFriendly: true },
  { id: 'pl_sql', label: 'SQL', aliases: [], paradigm: 'datos', era: 'pre-1990', baseFamiliarity: 1, familyFriendly: true },
  { id: 'pl_ruby', label: 'Ruby', aliases: [], paradigm: 'scripting', era: '1990s', baseFamiliarity: 2, familyFriendly: true },
  { id: 'pl_go', label: 'Go', aliases: ['Golang'], paradigm: 'sistemas', era: '2000s', baseFamiliarity: 3, familyFriendly: true },
  { id: 'pl_rust', label: 'Rust', aliases: [], paradigm: 'sistemas', era: '2010s-plus', baseFamiliarity: 3, familyFriendly: true },
  { id: 'pl_swift', label: 'Swift', aliases: [], paradigm: 'sistemas', era: '2010s-plus', baseFamiliarity: 2, familyFriendly: true },
  { id: 'pl_kotlin', label: 'Kotlin', aliases: [], paradigm: 'sistemas', era: '2010s-plus', baseFamiliarity: 3, familyFriendly: true },
  { id: 'pl_r', label: 'R', aliases: ['Lenguaje R'], paradigm: 'datos', era: '1990s', baseFamiliarity: 3, familyFriendly: true },
  { id: 'pl_perl', label: 'Perl', aliases: [], paradigm: 'scripting', era: 'pre-1990', baseFamiliarity: 4, familyFriendly: true },
  { id: 'pl_pascal', label: 'Pascal', aliases: [], paradigm: 'clasico', era: 'pre-1990', baseFamiliarity: 3, familyFriendly: true },
  { id: 'pl_cobol', label: 'COBOL', aliases: ['Cobol'], paradigm: 'clasico', era: 'pre-1990', baseFamiliarity: 4, familyFriendly: true },
  { id: 'pl_fortran', label: 'Fortran', aliases: ['FORTRAN'], paradigm: 'clasico', era: 'pre-1990', baseFamiliarity: 4, familyFriendly: true },
  { id: 'pl_basic', label: 'BASIC', aliases: ['Basic', 'Visual Basic'], paradigm: 'clasico', era: 'pre-1990', baseFamiliarity: 2, familyFriendly: true },
  { id: 'pl_lisp', label: 'Lisp', aliases: ['Common Lisp'], paradigm: 'funcional', era: 'pre-1990', baseFamiliarity: 4, familyFriendly: true },
  { id: 'pl_haskell', label: 'Haskell', aliases: [], paradigm: 'funcional', era: '1990s', baseFamiliarity: 4, familyFriendly: true },
  { id: 'pl_scala', label: 'Scala', aliases: [], paradigm: 'funcional', era: '2000s', baseFamiliarity: 4, familyFriendly: true },
  { id: 'pl_dart', label: 'Dart', aliases: [], paradigm: 'web', era: '2010s-plus', baseFamiliarity: 3, familyFriendly: true },
  { id: 'pl_lua', label: 'Lua', aliases: [], paradigm: 'scripting', era: '1990s', baseFamiliarity: 4, familyFriendly: true },
  { id: 'pl_elixir', label: 'Elixir', aliases: [], paradigm: 'funcional', era: '2010s-plus', baseFamiliarity: 5, familyFriendly: true },
  { id: 'pl_erlang', label: 'Erlang', aliases: [], paradigm: 'funcional', era: 'pre-1990', baseFamiliarity: 5, familyFriendly: true },
  { id: 'pl_clojure', label: 'Clojure', aliases: [], paradigm: 'funcional', era: '2000s', baseFamiliarity: 5, familyFriendly: true },
  { id: 'pl_julia', label: 'Julia', aliases: [], paradigm: 'datos', era: '2010s-plus', baseFamiliarity: 5, familyFriendly: true },
  { id: 'pl_matlab', label: 'MATLAB', aliases: ['Matlab'], paradigm: 'datos', era: 'pre-1990', baseFamiliarity: 2, familyFriendly: true },
  { id: 'pl_prolog', label: 'Prolog', aliases: [], paradigm: 'clasico', era: 'pre-1990', baseFamiliarity: 5, familyFriendly: true },
  { id: 'pl_ada', label: 'Ada', aliases: [], paradigm: 'clasico', era: 'pre-1990', baseFamiliarity: 5, familyFriendly: true },
  { id: 'pl_zig', label: 'Zig', aliases: [], paradigm: 'sistemas', era: '2010s-plus', baseFamiliarity: 5, familyFriendly: true },
  { id: 'pl_nim', label: 'Nim', aliases: [], paradigm: 'sistemas', era: '2000s', baseFamiliarity: 6, familyFriendly: true },
  { id: 'pl_ocaml', label: 'OCaml', aliases: ['Ocaml'], paradigm: 'funcional', era: '1990s', baseFamiliarity: 5, familyFriendly: true },
  { id: 'pl_scratch', label: 'Scratch', aliases: [], paradigm: 'scripting', era: '2000s', baseFamiliarity: 2, familyFriendly: true },
  { id: 'pl_assembly', label: 'Ensamblador', aliases: ['Assembly', 'Asm'], paradigm: 'sistemas', era: 'pre-1990', baseFamiliarity: 3, familyFriendly: true },
];

export interface PainterEntry {
  id: string;
  label: string;
  aliases: string[];
  country: 'espana' | 'francia' | 'italia' | 'paises-bajos' | 'otros';
  baseFamiliarity: BaseFamiliarity;
  familyFriendly: boolean;
}

export const PAINTERS: PainterEntry[] = [
  // España
  { id: 'pt_picasso', label: 'Pablo Picasso', aliases: ['Picasso'], country: 'espana', baseFamiliarity: 1, familyFriendly: true },
  { id: 'pt_velazquez', label: 'Diego Velázquez', aliases: ['Velázquez', 'Velazquez'], country: 'espana', baseFamiliarity: 1, familyFriendly: true },
  { id: 'pt_dali', label: 'Salvador Dalí', aliases: ['Dalí', 'Dali'], country: 'espana', baseFamiliarity: 1, familyFriendly: true },
  { id: 'pt_goya', label: 'Francisco de Goya', aliases: ['Goya'], country: 'espana', baseFamiliarity: 1, familyFriendly: true },
  { id: 'pt_miro', label: 'Joan Miró', aliases: ['Miró', 'Miro'], country: 'espana', baseFamiliarity: 2, familyFriendly: true },
  { id: 'pt_sorolla', label: 'Joaquín Sorolla', aliases: ['Sorolla'], country: 'espana', baseFamiliarity: 2, familyFriendly: true },
  { id: 'pt_elgreco', label: 'El Greco', aliases: ['Greco'], country: 'espana', baseFamiliarity: 2, familyFriendly: true },
  { id: 'pt_murillo', label: 'Bartolomé Esteban Murillo', aliases: ['Murillo'], country: 'espana', baseFamiliarity: 3, familyFriendly: true },
  { id: 'pt_zurbaran', label: 'Francisco de Zurbarán', aliases: ['Zurbarán', 'Zurbaran'], country: 'espana', baseFamiliarity: 4, familyFriendly: true },
  { id: 'pt_juangris', label: 'Juan Gris', aliases: [], country: 'espana', baseFamiliarity: 4, familyFriendly: true },
  { id: 'pt_ribera', label: 'José de Ribera', aliases: ['Ribera', 'El Españoleto'], country: 'espana', baseFamiliarity: 5, familyFriendly: true },
  { id: 'pt_anguissola_es', label: 'Maruja Mallo', aliases: [], country: 'espana', baseFamiliarity: 5, familyFriendly: true },
  { id: 'pt_zuloaga', label: 'Ignacio Zuloaga', aliases: ['Zuloaga'], country: 'espana', baseFamiliarity: 5, familyFriendly: true },
  { id: 'pt_barcelo', label: 'Miquel Barceló', aliases: ['Barceló', 'Barcelo'], country: 'espana', baseFamiliarity: 4, familyFriendly: true },
  { id: 'pt_tapies', label: 'Antoni Tàpies', aliases: ['Tàpies', 'Tapies'], country: 'espana', baseFamiliarity: 4, familyFriendly: true },
  { id: 'pt_romerodetorres', label: 'Julio Romero de Torres', aliases: ['Romero de Torres'], country: 'espana', baseFamiliarity: 4, familyFriendly: true },
  { id: 'pt_berruguete', label: 'Pedro Berruguete', aliases: ['Berruguete'], country: 'espana', baseFamiliarity: 6, familyFriendly: true },

  // Francia
  { id: 'pt_monet', label: 'Claude Monet', aliases: ['Monet'], country: 'francia', baseFamiliarity: 1, familyFriendly: true },
  { id: 'pt_renoir', label: 'Pierre-Auguste Renoir', aliases: ['Renoir'], country: 'francia', baseFamiliarity: 2, familyFriendly: true },
  { id: 'pt_matisse', label: 'Henri Matisse', aliases: ['Matisse'], country: 'francia', baseFamiliarity: 2, familyFriendly: true },
  { id: 'pt_cezanne', label: 'Paul Cézanne', aliases: ['Cézanne', 'Cezanne'], country: 'francia', baseFamiliarity: 2, familyFriendly: true },
  { id: 'pt_degas', label: 'Edgar Degas', aliases: ['Degas'], country: 'francia', baseFamiliarity: 3, familyFriendly: true },
  { id: 'pt_gauguin', label: 'Paul Gauguin', aliases: ['Gauguin'], country: 'francia', baseFamiliarity: 3, familyFriendly: true },
  { id: 'pt_delacroix', label: 'Eugène Delacroix', aliases: ['Delacroix'], country: 'francia', baseFamiliarity: 3, familyFriendly: true },
  { id: 'pt_manet', label: 'Édouard Manet', aliases: ['Manet'], country: 'francia', baseFamiliarity: 2, familyFriendly: true },
  { id: 'pt_toulouse', label: 'Henri de Toulouse-Lautrec', aliases: ['Toulouse-Lautrec', 'Lautrec'], country: 'francia', baseFamiliarity: 4, familyFriendly: true },
  { id: 'pt_seurat', label: 'Georges Seurat', aliases: ['Seurat'], country: 'francia', baseFamiliarity: 4, familyFriendly: true },
  { id: 'pt_poussin', label: 'Nicolas Poussin', aliases: ['Poussin'], country: 'francia', baseFamiliarity: 5, familyFriendly: true },
  { id: 'pt_morisot', label: 'Berthe Morisot', aliases: ['Morisot'], country: 'francia', baseFamiliarity: 5, familyFriendly: true },
  { id: 'pt_millet', label: 'Jean-François Millet', aliases: ['Millet'], country: 'francia', baseFamiliarity: 4, familyFriendly: true },
  { id: 'pt_fragonard', label: 'Jean-Honoré Fragonard', aliases: ['Fragonard'], country: 'francia', baseFamiliarity: 6, familyFriendly: true },

  // Italia
  { id: 'pt_leonardo', label: 'Leonardo da Vinci', aliases: ['Da Vinci', 'Leonardo'], country: 'italia', baseFamiliarity: 1, familyFriendly: true },
  { id: 'pt_miguelangel', label: 'Miguel Ángel', aliases: ['Michelangelo', 'Miguel Angel'], country: 'italia', baseFamiliarity: 1, familyFriendly: true },
  { id: 'pt_rafael', label: 'Rafael Sanzio', aliases: ['Rafael'], country: 'italia', baseFamiliarity: 2, familyFriendly: true },
  { id: 'pt_botticelli', label: 'Sandro Botticelli', aliases: ['Botticelli'], country: 'italia', baseFamiliarity: 2, familyFriendly: true },
  { id: 'pt_caravaggio', label: 'Caravaggio', aliases: [], country: 'italia', baseFamiliarity: 2, familyFriendly: true },
  { id: 'pt_tiziano', label: 'Tiziano', aliases: ['Titian'], country: 'italia', baseFamiliarity: 3, familyFriendly: true },
  { id: 'pt_modigliani', label: 'Amedeo Modigliani', aliases: ['Modigliani'], country: 'italia', baseFamiliarity: 4, familyFriendly: true },
  { id: 'pt_artemisia', label: 'Artemisia Gentileschi', aliases: ['Gentileschi'], country: 'italia', baseFamiliarity: 5, familyFriendly: true },
  { id: 'pt_giotto', label: 'Giotto', aliases: ['Giotto di Bondone'], country: 'italia', baseFamiliarity: 4, familyFriendly: true },
  { id: 'pt_tintoretto', label: 'Tintoretto', aliases: [], country: 'italia', baseFamiliarity: 4, familyFriendly: true },
  { id: 'pt_mantegna', label: 'Andrea Mantegna', aliases: ['Mantegna'], country: 'italia', baseFamiliarity: 6, familyFriendly: true },

  // Países Bajos y Otros
  { id: 'pt_vangogh', label: 'Vincent van Gogh', aliases: ['Van Gogh'], country: 'paises-bajos', baseFamiliarity: 1, familyFriendly: true },
  { id: 'pt_rembrandt', label: 'Rembrandt', aliases: [], country: 'paises-bajos', baseFamiliarity: 1, familyFriendly: true },
  { id: 'pt_vermeer', label: 'Johannes Vermeer', aliases: ['Vermeer'], country: 'paises-bajos', baseFamiliarity: 2, familyFriendly: true },
  { id: 'pt_bosco', label: 'El Bosco', aliases: ['Hieronymus Bosch', 'Bosch'], country: 'paises-bajos', baseFamiliarity: 3, familyFriendly: true },
  { id: 'pt_mondrian', label: 'Piet Mondrian', aliases: ['Mondrian'], country: 'paises-bajos', baseFamiliarity: 3, familyFriendly: true },
  { id: 'pt_frida', label: 'Frida Kahlo', aliases: ['Frida'], country: 'otros', baseFamiliarity: 1, familyFriendly: true },
  { id: 'pt_munch', label: 'Edvard Munch', aliases: ['Munch'], country: 'otros', baseFamiliarity: 2, familyFriendly: true },
  { id: 'pt_klimt', label: 'Gustav Klimt', aliases: ['Klimt'], country: 'otros', baseFamiliarity: 2, familyFriendly: true },
  { id: 'pt_kandinsky', label: 'Vasili Kandinski', aliases: ['Kandinsky', 'Kandinski'], country: 'otros', baseFamiliarity: 3, familyFriendly: true },
  { id: 'pt_warhol', label: 'Andy Warhol', aliases: ['Warhol'], country: 'otros', baseFamiliarity: 1, familyFriendly: true },
  { id: 'pt_durer', label: 'Alberto Durero', aliases: ['Durero', 'Dürer'], country: 'otros', baseFamiliarity: 4, familyFriendly: true },
  { id: 'pt_magritte', label: 'René Magritte', aliases: ['Magritte'], country: 'otros', baseFamiliarity: 3, familyFriendly: true },
  { id: 'pt_hopper', label: 'Edward Hopper', aliases: ['Hopper'], country: 'otros', baseFamiliarity: 4, familyFriendly: true },
  { id: 'pt_hokusai', label: 'Katsushika Hokusai', aliases: ['Hokusai'], country: 'otros', baseFamiliarity: 3, familyFriendly: true },
  { id: 'pt_turner', label: 'William Turner', aliases: ['Turner'], country: 'otros', baseFamiliarity: 4, familyFriendly: true },
];

export interface HistoricalBattleEntry {
  id: string;
  label: string;
  aliases: string[];
  era: 'antiguedad' | 'edad-media' | 'moderna' | 'contemporanea';
  baseFamiliarity: BaseFamiliarity;
  familyFriendly: boolean;
}

export const HISTORICAL_BATTLES: HistoricalBattleEntry[] = [
  { id: 'bt_waterloo', label: 'Waterloo', aliases: ['Batalla de Waterloo'], era: 'contemporanea', baseFamiliarity: 1, familyFriendly: true },
  { id: 'bt_termopilas', label: 'Termópilas', aliases: ['Batalla de las Termópilas', 'Termopilas'], era: 'antiguedad', baseFamiliarity: 1, familyFriendly: true },
  { id: 'bt_normandia', label: 'Desembarco de Normandía', aliases: ['Normandía', 'Día D', 'Normandia'], era: 'contemporanea', baseFamiliarity: 1, familyFriendly: true },
  { id: 'bt_stalingrado', label: 'Stalingrado', aliases: ['Batalla de Stalingrado'], era: 'contemporanea', baseFamiliarity: 1, familyFriendly: true },
  { id: 'bt_trafalgar', label: 'Trafalgar', aliases: ['Batalla de Trafalgar'], era: 'contemporanea', baseFamiliarity: 2, familyFriendly: true },
  { id: 'bt_maraton', label: 'Maratón', aliases: ['Batalla de Maratón', 'Maraton'], era: 'antiguedad', baseFamiliarity: 2, familyFriendly: true },
  { id: 'bt_lepanto', label: 'Lepanto', aliases: ['Batalla de Lepanto'], era: 'moderna', baseFamiliarity: 2, familyFriendly: true },
  { id: 'bt_cannas', label: 'Cannas', aliases: ['Batalla de Cannas'], era: 'antiguedad', baseFamiliarity: 3, familyFriendly: true },
  { id: 'bt_hastings', label: 'Hastings', aliases: ['Batalla de Hastings'], era: 'edad-media', baseFamiliarity: 3, familyFriendly: true },
  { id: 'bt_gettysburg', label: 'Gettysburg', aliases: ['Batalla de Gettysburg'], era: 'contemporanea', baseFamiliarity: 2, familyFriendly: true },
  { id: 'bt_midway', label: 'Midway', aliases: ['Batalla de Midway'], era: 'contemporanea', baseFamiliarity: 3, familyFriendly: true },
  { id: 'bt_navas', label: 'Las Navas de Tolosa', aliases: ['Navas de Tolosa'], era: 'edad-media', baseFamiliarity: 3, familyFriendly: true },
  { id: 'bt_austerlitz', label: 'Austerlitz', aliases: ['Batalla de Austerlitz'], era: 'contemporanea', baseFamiliarity: 3, familyFriendly: true },
  { id: 'bt_agincourt', label: 'Azincourt', aliases: ['Agincourt'], era: 'edad-media', baseFamiliarity: 4, familyFriendly: true },
  { id: 'bt_covadonga', label: 'Covadonga', aliases: ['Batalla de Covadonga'], era: 'edad-media', baseFamiliarity: 3, familyFriendly: true },
  { id: 'bt_salamina', label: 'Salamina', aliases: ['Batalla de Salamina'], era: 'antiguedad', baseFamiliarity: 4, familyFriendly: true },
  { id: 'bt_gaugamela', label: 'Gaugamela', aliases: ['Batalla de Gaugamela'], era: 'antiguedad', baseFamiliarity: 5, familyFriendly: true },
  { id: 'bt_zama', label: 'Zama', aliases: ['Batalla de Zama'], era: 'antiguedad', baseFamiliarity: 5, familyFriendly: true },
  { id: 'bt_verdun', label: 'Verdún', aliases: ['Verdun', 'Batalla de Verdún'], era: 'contemporanea', baseFamiliarity: 3, familyFriendly: true },
  { id: 'bt_somme', label: 'Somme', aliases: ['Batalla del Somme'], era: 'contemporanea', baseFamiliarity: 4, familyFriendly: true },
  { id: 'bt_bailen', label: 'Bailén', aliases: ['Bailen', 'Batalla de Bailén'], era: 'contemporanea', baseFamiliarity: 4, familyFriendly: true },
  { id: 'bt_numancia', label: 'Numancia', aliases: ['Sitio de Numancia'], era: 'antiguedad', baseFamiliarity: 3, familyFriendly: true },
  { id: 'bt_boyaca', label: 'Boyacá', aliases: ['Boyaca', 'Batalla de Boyacá'], era: 'contemporanea', baseFamiliarity: 3, familyFriendly: true },
  { id: 'bt_ayacucho', label: 'Ayacucho', aliases: ['Batalla de Ayacucho'], era: 'contemporanea', baseFamiliarity: 4, familyFriendly: true },
  { id: 'bt_pavia', label: 'Pavía', aliases: ['Pavia', 'Batalla de Pavía'], era: 'moderna', baseFamiliarity: 5, familyFriendly: true },
  { id: 'bt_kadesh', label: 'Kadesh', aliases: ['Qadesh', 'Batalla de Kadesh'], era: 'antiguedad', baseFamiliarity: 6, familyFriendly: true },
  { id: 'bt_bannockburn', label: 'Bannockburn', aliases: [], era: 'edad-media', baseFamiliarity: 5, familyFriendly: true },
  { id: 'bt_rocroi', label: 'Rocroi', aliases: ['Batalla de Rocroi'], era: 'moderna', baseFamiliarity: 5, familyFriendly: true },
];

export interface FlightlessBirdEntry {
  id: string;
  label: string;
  aliases: string[];
  baseFamiliarity: BaseFamiliarity;
  familyFriendly: boolean;
}

export const FLIGHTLESS_BIRDS: FlightlessBirdEntry[] = [
  { id: 'fb_pinguino', label: 'Pingüino', aliases: ['Pinguino'], baseFamiliarity: 1, familyFriendly: true },
  { id: 'fb_avestruz', label: 'Avestruz', aliases: [], baseFamiliarity: 1, familyFriendly: true },
  { id: 'fb_pato_vapor', label: 'Pato vapor', aliases: ['Pato vapor austral'], baseFamiliarity: 5, familyFriendly: true },
  { id: 'fb_kiwi', label: 'Kiwi', aliases: ['Ave kiwi'], baseFamiliarity: 2, familyFriendly: true },
  { id: 'fb_emu', label: 'Emú', aliases: ['Emu'], baseFamiliarity: 2, familyFriendly: true },
  { id: 'fb_nandu', label: 'Ñandú', aliases: ['Nandu'], baseFamiliarity: 3, familyFriendly: true },
  { id: 'fb_casuario', label: 'Casuario', aliases: [], baseFamiliarity: 4, familyFriendly: true },
  { id: 'fb_kakapo', label: 'Kakapo', aliases: ['Kākāpō'], baseFamiliarity: 5, familyFriendly: true },
  { id: 'fb_dodo', label: 'Dodo', aliases: [], baseFamiliarity: 3, familyFriendly: true },
  { id: 'fb_takahe', label: 'Takahē', aliases: ['Takahe'], baseFamiliarity: 6, familyFriendly: true },
  { id: 'fb_weka', label: 'Weka', aliases: [], baseFamiliarity: 5, familyFriendly: true },
  { id: 'fb_cormoran_galap', label: 'Cormorán de las Galápagos', aliases: ['Cormorán no volador'], baseFamiliarity: 5, familyFriendly: true },
];

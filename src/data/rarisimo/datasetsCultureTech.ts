import type { BaseFamiliarity } from './datasetsGeoBio';

export interface HistoryEntry {
  id: string;
  label: string;
  aliases: string[];
  era: 'antiguedad' | 'edad-media' | 'renacimiento' | 'moderna' | 'contemporanea';
  domain: 'ciencia' | 'arte' | 'politica' | 'exploracion' | 'literatura' | 'filosofia';
  baseFamiliarity: BaseFamiliarity;
  familyFriendly: boolean;
}

export interface CinemaTvEntry {
  id: string;
  label: string;
  aliases: string[];
  format: 'pelicula' | 'serie';
  decade: '1970s' | '1980s' | '1990s' | '2000s' | '2010s' | '2020s';
  genre: 'animacion' | 'ciencia-ficcion' | 'comedia' | 'drama' | 'fantasia' | 'accion' | 'terror';
  baseFamiliarity: BaseFamiliarity;
  familyFriendly: boolean;
}

export interface MusicInstrumentEntry {
  id: string;
  label: string;
  aliases: string[];
  family: 'cuerda' | 'viento-madera' | 'viento-metal' | 'percusion' | 'teclado';
  baseFamiliarity: BaseFamiliarity;
  familyFriendly: boolean;
}

export interface MusicGenreEntry {
  id: string;
  label: string;
  aliases: string[];
  region: 'america' | 'europa' | 'africa' | 'asia' | 'global';
  baseFamiliarity: BaseFamiliarity;
  familyFriendly: boolean;
}

export interface VideogameEntry {
  id: string;
  label: string;
  aliases: string[];
  decade: '1980s' | '1990s' | '2000s' | '2010s' | '2020s';
  genre: 'plataformas' | 'aventura' | 'rpg' | 'accion' | 'estrategia' | 'deportes' | 'puzle';
  baseFamiliarity: BaseFamiliarity;
  familyFriendly: boolean;
}

export interface SportEntry {
  id: string;
  label: string;
  aliases: string[];
  olympic: boolean;
  tags: ('pelota' | 'agua' | 'invierno' | 'raqueta' | 'combate' | 'equipo' | 'individual' | 'interior')[];
  baseFamiliarity: BaseFamiliarity;
  familyFriendly: boolean;
}

export interface TechEntry {
  id: string;
  label: string;
  aliases: string[];
  kind: 'dispositivo' | 'invento' | 'concepto-digital';
  baseFamiliarity: BaseFamiliarity;
  familyFriendly: boolean;
}

export interface FoodEntry {
  id: string;
  label: string;
  aliases: string[];
  kind: 'fruta' | 'verdura' | 'plato' | 'postre' | 'especia' | 'queso';
  origin: 'america' | 'europa' | 'asia' | 'africa' | 'mediterraneo' | 'global';
  flavor: 'dulce' | 'salado' | 'picante' | 'neutro';
  baseFamiliarity: BaseFamiliarity;
  familyFriendly: boolean;
}

export interface CultureLanguageEntry {
  id: string;
  label: string;
  aliases: string[];
  region: 'europa' | 'asia' | 'africa' | 'america' | 'oceania';
  baseFamiliarity: BaseFamiliarity;
  familyFriendly: boolean;
}

export interface LandmarkEntry {
  id: string;
  label: string;
  aliases: string[];
  continent: 'europa' | 'america' | 'asia' | 'africa' | 'oceania';
  baseFamiliarity: BaseFamiliarity;
  familyFriendly: boolean;
}

export interface MythCreatureEntry {
  id: string;
  label: string;
  aliases: string[];
  mythology: 'griega' | 'nordica' | 'japonesa' | 'global' | 'egipcia';
  baseFamiliarity: BaseFamiliarity;
  familyFriendly: boolean;
}

export interface EverydayObjectEntry {
  id: string;
  label: string;
  aliases: string[];
  room: 'cocina' | 'bano' | 'dormitorio' | 'oficina' | 'salon';
  material: 'metal' | 'madera' | 'plastico' | 'vidrio' | 'tela';
  circular?: boolean;
  transparent?: boolean;
  wearable?: boolean;
  electric?: boolean;
  baseFamiliarity: BaseFamiliarity;
  familyFriendly: boolean;
}

export const HISTORY_FIGURES: HistoryEntry[] = [
  // Antigüedad
  { id: 'h_cleopatra', label: 'Cleopatra', aliases: ['Cleopatra VII'], era: 'antiguedad', domain: 'politica', baseFamiliarity: 1, familyFriendly: true },
  { id: 'h_juliocesar', label: 'Julio César', aliases: ['Julio Cesar', 'César'], era: 'antiguedad', domain: 'politica', baseFamiliarity: 1, familyFriendly: true },
  { id: 'h_alejandro', label: 'Alejandro Magno', aliases: ['Alejandro el Grande'], era: 'antiguedad', domain: 'politica', baseFamiliarity: 1, familyFriendly: true },
  { id: 'h_socrates', label: 'Sócrates', aliases: ['Socrates'], era: 'antiguedad', domain: 'filosofia', baseFamiliarity: 2, familyFriendly: true },
  { id: 'h_platon', label: 'Platón', aliases: ['Platon'], era: 'antiguedad', domain: 'filosofia', baseFamiliarity: 2, familyFriendly: true },
  { id: 'h_aristoteles', label: 'Aristóteles', aliases: ['Aristoteles'], era: 'antiguedad', domain: 'filosofia', baseFamiliarity: 1, familyFriendly: true },
  { id: 'h_arquimedes', label: 'Arquímedes', aliases: ['Arquimedes'], era: 'antiguedad', domain: 'ciencia', baseFamiliarity: 2, familyFriendly: true },
  { id: 'h_pitagoras', label: 'Pitágoras', aliases: ['Pitagoras'], era: 'antiguedad', domain: 'ciencia', baseFamiliarity: 2, familyFriendly: true },
  { id: 'h_hipatia', label: 'Hipatia', aliases: ['Hipatia de Alejandría'], era: 'antiguedad', domain: 'ciencia', baseFamiliarity: 4, familyFriendly: true },
  { id: 'h_euclides', label: 'Euclides', aliases: [], era: 'antiguedad', domain: 'ciencia', baseFamiliarity: 3, familyFriendly: true },
  { id: 'h_eratostenes', label: 'Eratóstenes', aliases: ['Eratostenes'], era: 'antiguedad', domain: 'ciencia', baseFamiliarity: 5, familyFriendly: true },
  { id: 'h_anibal', label: 'Aníbal Barca', aliases: ['Aníbal', 'Anibal'], era: 'antiguedad', domain: 'politica', baseFamiliarity: 3, familyFriendly: true },
  { id: 'h_confucio', label: 'Confucio', aliases: [], era: 'antiguedad', domain: 'filosofia', baseFamiliarity: 2, familyFriendly: true },
  { id: 'h_homero', label: 'Homero', aliases: [], era: 'antiguedad', domain: 'literatura', baseFamiliarity: 2, familyFriendly: true },
  { id: 'h_nefertiti', label: 'Nefertiti', aliases: [], era: 'antiguedad', domain: 'politica', baseFamiliarity: 2, familyFriendly: true },
  { id: 'h_hatshepsut', label: 'Hatshepsut', aliases: [], era: 'antiguedad', domain: 'politica', baseFamiliarity: 5, familyFriendly: true },
  { id: 'h_apolo', label: 'Apolonio de Perga', aliases: ['Apolonio'], era: 'antiguedad', domain: 'ciencia', baseFamiliarity: 6, familyFriendly: true },
  { id: 'h_zenon', label: 'Zenón de Elea', aliases: ['Zenón', 'Zenon'], era: 'antiguedad', domain: 'filosofia', baseFamiliarity: 5, familyFriendly: true },

  // Edad Media y Renacimiento
  { id: 'h_marcopolo', label: 'Marco Polo', aliases: [], era: 'edad-media', domain: 'exploracion', baseFamiliarity: 1, familyFriendly: true },
  { id: 'h_juana', label: 'Juana de Arco', aliases: [], era: 'edad-media', domain: 'politica', baseFamiliarity: 1, familyFriendly: true },
  { id: 'h_carlomagno', label: 'Carlomagno', aliases: [], era: 'edad-media', domain: 'politica', baseFamiliarity: 2, familyFriendly: true },
  { id: 'h_gengis', label: 'Gengis Kan', aliases: ['Gengis Khan'], era: 'edad-media', domain: 'politica', baseFamiliarity: 2, familyFriendly: true },
  { id: 'h_dante', label: 'Dante Alighieri', aliases: ['Dante'], era: 'edad-media', domain: 'literatura', baseFamiliarity: 2, familyFriendly: true },
  { id: 'h_aljuarismi', label: 'Al-Juarismi', aliases: ['Al-Khwarizmi', 'Al Juarismi'], era: 'edad-media', domain: 'ciencia', baseFamiliarity: 5, familyFriendly: true },
  { id: 'h_ibnbattuta', label: 'Ibn Battuta', aliases: ['Ibn Batuta'], era: 'edad-media', domain: 'exploracion', baseFamiliarity: 5, familyFriendly: true },
  { id: 'h_hildegarda', label: 'Hildegarda de Bingen', aliases: ['Hildegarda'], era: 'edad-media', domain: 'ciencia', baseFamiliarity: 6, familyFriendly: true },
  { id: 'h_mansamusa', label: 'Mansa Musa', aliases: [], era: 'edad-media', domain: 'politica', baseFamiliarity: 4, familyFriendly: true },
  { id: 'h_leonardo', label: 'Leonardo da Vinci', aliases: ['Da Vinci', 'Leonardo'], era: 'renacimiento', domain: 'arte', baseFamiliarity: 1, familyFriendly: true },
  { id: 'h_miguelangel', label: 'Miguel Ángel', aliases: ['Michelangelo', 'Miguel Angel'], era: 'renacimiento', domain: 'arte', baseFamiliarity: 1, familyFriendly: true },
  { id: 'h_colon', label: 'Cristóbal Colón', aliases: ['Cristobal Colon', 'Colón'], era: 'renacimiento', domain: 'exploracion', baseFamiliarity: 1, familyFriendly: true },
  { id: 'h_galileo', label: 'Galileo Galilei', aliases: ['Galileo'], era: 'renacimiento', domain: 'ciencia', baseFamiliarity: 1, familyFriendly: true },
  { id: 'h_copernico', label: 'Nicolás Copérnico', aliases: ['Copérnico', 'Copernico'], era: 'renacimiento', domain: 'ciencia', baseFamiliarity: 2, familyFriendly: true },
  { id: 'h_shakespeare', label: 'William Shakespeare', aliases: ['Shakespeare'], era: 'renacimiento', domain: 'literatura', baseFamiliarity: 1, familyFriendly: true },
  { id: 'h_cervantes', label: 'Miguel de Cervantes', aliases: ['Cervantes'], era: 'renacimiento', domain: 'literatura', baseFamiliarity: 1, familyFriendly: true },
  { id: 'h_magallanes', label: 'Fernando de Magallanes', aliases: ['Magallanes'], era: 'renacimiento', domain: 'exploracion', baseFamiliarity: 2, familyFriendly: true },
  { id: 'h_elcano', label: 'Juan Sebastián Elcano', aliases: ['Elcano'], era: 'renacimiento', domain: 'exploracion', baseFamiliarity: 3, familyFriendly: true },
  { id: 'h_zhenghe', label: 'Zheng He', aliases: [], era: 'edad-media', domain: 'exploracion', baseFamiliarity: 5, familyFriendly: true },
  { id: 'h_vesalio', label: 'Andrés Vesalio', aliases: ['Vesalio'], era: 'renacimiento', domain: 'ciencia', baseFamiliarity: 6, familyFriendly: true },
  { id: 'h_botticelli', label: 'Sandro Botticelli', aliases: ['Botticelli'], era: 'renacimiento', domain: 'arte', baseFamiliarity: 3, familyFriendly: true },
  { id: 'h_rafael', label: 'Rafael Sanzio', aliases: ['Rafael'], era: 'renacimiento', domain: 'arte', baseFamiliarity: 3, familyFriendly: true },
  { id: 'h_donatello', label: 'Donatello', aliases: [], era: 'renacimiento', domain: 'arte', baseFamiliarity: 3, familyFriendly: true },

  // Moderna y Contemporánea
  { id: 'h_newton', label: 'Isaac Newton', aliases: ['Newton'], era: 'moderna', domain: 'ciencia', baseFamiliarity: 1, familyFriendly: true },
  { id: 'h_napoleon', label: 'Napoleón Bonaparte', aliases: ['Napoleón', 'Napoleon'], era: 'moderna', domain: 'politica', baseFamiliarity: 1, familyFriendly: true },
  { id: 'h_bolivar', label: 'Simón Bolívar', aliases: ['Simon Bolivar', 'Bolívar'], era: 'moderna', domain: 'politica', baseFamiliarity: 2, familyFriendly: true },
  { id: 'h_einstein', label: 'Albert Einstein', aliases: ['Einstein'], era: 'contemporanea', domain: 'ciencia', baseFamiliarity: 1, familyFriendly: true },
  { id: 'h_curie', label: 'Marie Curie', aliases: ['Maria Curie', 'Curie'], era: 'contemporanea', domain: 'ciencia', baseFamiliarity: 1, familyFriendly: true },
  { id: 'h_tesla', label: 'Nikola Tesla', aliases: ['Tesla'], era: 'contemporanea', domain: 'ciencia', baseFamiliarity: 1, familyFriendly: true },
  { id: 'h_darwin', label: 'Charles Darwin', aliases: ['Darwin'], era: 'contemporanea', domain: 'ciencia', baseFamiliarity: 2, familyFriendly: true },
  { id: 'h_lovelace', label: 'Ada Lovelace', aliases: [], era: 'contemporanea', domain: 'ciencia', baseFamiliarity: 3, familyFriendly: true },
  { id: 'h_turing', label: 'Alan Turing', aliases: ['Turing'], era: 'contemporanea', domain: 'ciencia', baseFamiliarity: 2, familyFriendly: true },
  { id: 'h_gandhi', label: 'Mahatma Gandhi', aliases: ['Gandhi'], era: 'contemporanea', domain: 'politica', baseFamiliarity: 1, familyFriendly: true },
  { id: 'h_mandela', label: 'Nelson Mandela', aliases: ['Mandela'], era: 'contemporanea', domain: 'politica', baseFamiliarity: 1, familyFriendly: true },
  { id: 'h_mlk', label: 'Martin Luther King Jr.', aliases: ['Martin Luther King', 'MLK'], era: 'contemporanea', domain: 'politica', baseFamiliarity: 1, familyFriendly: true },
  { id: 'h_picasso', label: 'Pablo Picasso', aliases: ['Picasso'], era: 'contemporanea', domain: 'arte', baseFamiliarity: 1, familyFriendly: true },
  { id: 'h_frida', label: 'Frida Kahlo', aliases: ['Frida'], era: 'contemporanea', domain: 'arte', baseFamiliarity: 1, familyFriendly: true },
  { id: 'h_vangogh', label: 'Vincent van Gogh', aliases: ['Van Gogh'], era: 'contemporanea', domain: 'arte', baseFamiliarity: 1, familyFriendly: true },
  { id: 'h_rosalind', label: 'Rosalind Franklin', aliases: [], era: 'contemporanea', domain: 'ciencia', baseFamiliarity: 4, familyFriendly: true },
  { id: 'h_noether', label: 'Emmy Noether', aliases: [], era: 'contemporanea', domain: 'ciencia', baseFamiliarity: 6, familyFriendly: true },
  { id: 'h_earhart', label: 'Amelia Earhart', aliases: [], era: 'contemporanea', domain: 'exploracion', baseFamiliarity: 3, familyFriendly: true },
  { id: 'h_shackleton', label: 'Ernest Shackleton', aliases: ['Shackleton'], era: 'contemporanea', domain: 'exploracion', baseFamiliarity: 5, familyFriendly: true },
  { id: 'h_hedy', label: 'Hedy Lamarr', aliases: [], era: 'contemporanea', domain: 'ciencia', baseFamiliarity: 4, familyFriendly: true },
  { id: 'h_meitner', label: 'Lise Meitner', aliases: [], era: 'contemporanea', domain: 'ciencia', baseFamiliarity: 5, familyFriendly: true },
  // Exploradores adicionales
  { id: 'h_cook', label: 'James Cook', aliases: ['Capitán Cook'], era: 'moderna', domain: 'exploracion', baseFamiliarity: 2, familyFriendly: true },
  { id: 'h_vascodagama', label: 'Vasco da Gama', aliases: ['Vasco de Gama'], era: 'renacimiento', domain: 'exploracion', baseFamiliarity: 2, familyFriendly: true },
  { id: 'h_amundsen', label: 'Roald Amundsen', aliases: ['Amundsen'], era: 'contemporanea', domain: 'exploracion', baseFamiliarity: 3, familyFriendly: true },
  { id: 'h_vespucio', label: 'Américo Vespucio', aliases: ['Americo Vespucio', 'Amerigo Vespucci'], era: 'renacimiento', domain: 'exploracion', baseFamiliarity: 2, familyFriendly: true },
  { id: 'h_leiferikson', label: 'Leif Erikson', aliases: ['Leif Eriksson'], era: 'edad-media', domain: 'exploracion', baseFamiliarity: 3, familyFriendly: true },
  { id: 'h_cousteau', label: 'Jacques Cousteau', aliases: ['Jacques-Yves Cousteau', 'Cousteau'], era: 'contemporanea', domain: 'exploracion', baseFamiliarity: 2, familyFriendly: true },
  { id: 'h_hillary', label: 'Edmund Hillary', aliases: [], era: 'contemporanea', domain: 'exploracion', baseFamiliarity: 3, familyFriendly: true },
  { id: 'h_norgay', label: 'Tenzing Norgay', aliases: [], era: 'contemporanea', domain: 'exploracion', baseFamiliarity: 4, familyFriendly: true },
  { id: 'h_scott', label: 'Robert Falcon Scott', aliases: ['Capitán Scott'], era: 'contemporanea', domain: 'exploracion', baseFamiliarity: 4, familyFriendly: true },
  { id: 'h_livingstone', label: 'David Livingstone', aliases: ['Livingstone'], era: 'contemporanea', domain: 'exploracion', baseFamiliarity: 3, familyFriendly: true },
  { id: 'h_humboldt', label: 'Alexander von Humboldt', aliases: ['Humboldt'], era: 'moderna', domain: 'exploracion', baseFamiliarity: 3, familyFriendly: true },
  { id: 'h_drake', label: 'Francis Drake', aliases: [], era: 'renacimiento', domain: 'exploracion', baseFamiliarity: 3, familyFriendly: true },
  { id: 'h_balboa', label: 'Vasco Núñez de Balboa', aliases: ['Núñez de Balboa', 'Balboa'], era: 'renacimiento', domain: 'exploracion', baseFamiliarity: 3, familyFriendly: true },
  { id: 'h_orellana', label: 'Francisco de Orellana', aliases: ['Orellana'], era: 'renacimiento', domain: 'exploracion', baseFamiliarity: 4, familyFriendly: true },
  { id: 'h_cabezadevaca', label: 'Álvar Núñez Cabeza de Vaca', aliases: ['Cabeza de Vaca'], era: 'renacimiento', domain: 'exploracion', baseFamiliarity: 4, familyFriendly: true },
  { id: 'h_bell', label: 'Gertrude Bell', aliases: [], era: 'contemporanea', domain: 'exploracion', baseFamiliarity: 5, familyFriendly: true },
  { id: 'h_bly', label: 'Nellie Bly', aliases: [], era: 'contemporanea', domain: 'exploracion', baseFamiliarity: 5, familyFriendly: true },
  { id: 'h_nansen', label: 'Fridtjof Nansen', aliases: ['Nansen'], era: 'contemporanea', domain: 'exploracion', baseFamiliarity: 6, familyFriendly: true },
];

export const CINEMA_TV: CinemaTvEntry[] = [
  // Películas Animación
  { id: 'm_reyleon', label: 'El rey león', aliases: ['Rey león', 'The Lion King'], format: 'pelicula', decade: '1990s', genre: 'animacion', baseFamiliarity: 1, familyFriendly: true },
  { id: 'm_toystory', label: 'Toy Story', aliases: [], format: 'pelicula', decade: '1990s', genre: 'animacion', baseFamiliarity: 1, familyFriendly: true },
  { id: 'm_mulan', label: 'Mulán', aliases: ['Mulan'], format: 'pelicula', decade: '1990s', genre: 'animacion', baseFamiliarity: 2, familyFriendly: true },
  { id: 'm_aladdin', label: 'Aladdín', aliases: ['Aladdin'], format: 'pelicula', decade: '1990s', genre: 'animacion', baseFamiliarity: 1, familyFriendly: true },
  { id: 'm_tarzan', label: 'Tarzán', aliases: ['Tarzan'], format: 'pelicula', decade: '1990s', genre: 'animacion', baseFamiliarity: 2, familyFriendly: true },
  { id: 'm_hercules', label: 'Hércules', aliases: ['Hercules'], format: 'pelicula', decade: '1990s', genre: 'animacion', baseFamiliarity: 2, familyFriendly: true },
  { id: 'm_bichos', label: 'Bichos', aliases: ["A Bug's Life"], format: 'pelicula', decade: '1990s', genre: 'animacion', baseFamiliarity: 3, familyFriendly: true },
  { id: 'm_gigante', label: 'El gigante de hierro', aliases: ['The Iron Giant'], format: 'pelicula', decade: '1990s', genre: 'animacion', baseFamiliarity: 4, familyFriendly: true },
  { id: 'm_princesamononoke', label: 'La princesa Mononoke', aliases: ['Princesa Mononoke'], format: 'pelicula', decade: '1990s', genre: 'animacion', baseFamiliarity: 3, familyFriendly: true },
  { id: 'm_anastasia', label: 'Anastasia', aliases: [], format: 'pelicula', decade: '1990s', genre: 'animacion', baseFamiliarity: 3, familyFriendly: true },
  { id: 'm_principeegipto', label: 'El príncipe de Egipto', aliases: ['Príncipe de Egipto'], format: 'pelicula', decade: '1990s', genre: 'animacion', baseFamiliarity: 4, familyFriendly: true },
  { id: 'm_kiriku', label: 'Kirikú y la bruja', aliases: ['Kirikú', 'Kiriku'], format: 'pelicula', decade: '1990s', genre: 'animacion', baseFamiliarity: 6, familyFriendly: true },

  { id: 'm_shrek', label: 'Shrek', aliases: [], format: 'pelicula', decade: '2000s', genre: 'animacion', baseFamiliarity: 1, familyFriendly: true },
  { id: 'm_nemo', label: 'Buscando a Nemo', aliases: ['Finding Nemo'], format: 'pelicula', decade: '2000s', genre: 'animacion', baseFamiliarity: 1, familyFriendly: true },
  { id: 'm_monsters', label: 'Monsters, Inc.', aliases: ['Monstruos S.A.', 'Monsters Inc'], format: 'pelicula', decade: '2000s', genre: 'animacion', baseFamiliarity: 1, familyFriendly: true },
  { id: 'm_chihiro', label: 'El viaje de Chihiro', aliases: ['Spirited Away', 'Chihiro'], format: 'pelicula', decade: '2000s', genre: 'animacion', baseFamiliarity: 2, familyFriendly: true },
  { id: 'm_ratatouille', label: 'Ratatouille', aliases: [], format: 'pelicula', decade: '2000s', genre: 'animacion', baseFamiliarity: 2, familyFriendly: true },
  { id: 'm_walle', label: 'WALL-E', aliases: ['Wall E', 'Walle'], format: 'pelicula', decade: '2000s', genre: 'animacion', baseFamiliarity: 2, familyFriendly: true },
  { id: 'm_up', label: 'Up', aliases: [], format: 'pelicula', decade: '2000s', genre: 'animacion', baseFamiliarity: 1, familyFriendly: true },
  { id: 'm_increibles', label: 'Los Increíbles', aliases: ['The Incredibles'], format: 'pelicula', decade: '2000s', genre: 'animacion', baseFamiliarity: 1, familyFriendly: true },
  { id: 'm_coraline', label: 'Los mundos de Coraline', aliases: ['Coraline'], format: 'pelicula', decade: '2000s', genre: 'animacion', baseFamiliarity: 3, familyFriendly: true },
  { id: 'm_persepolis', label: 'Persépolis', aliases: ['Persepolis'], format: 'pelicula', decade: '2000s', genre: 'animacion', baseFamiliarity: 5, familyFriendly: true },
  { id: 'm_trillizas', label: 'Bienvenidos a Belleville', aliases: ['Las trillizas de Belleville'], format: 'pelicula', decade: '2000s', genre: 'animacion', baseFamiliarity: 6, familyFriendly: true },

  { id: 'm_frozen', label: 'Frozen', aliases: ['Frozen: El reino del hielo'], format: 'pelicula', decade: '2010s', genre: 'animacion', baseFamiliarity: 1, familyFriendly: true },
  { id: 'm_coco', label: 'Coco', aliases: [], format: 'pelicula', decade: '2010s', genre: 'animacion', baseFamiliarity: 1, familyFriendly: true },
  { id: 'm_intensamente', label: 'Del revés', aliases: ['Intensamente', 'Inside Out'], format: 'pelicula', decade: '2010s', genre: 'animacion', baseFamiliarity: 1, familyFriendly: true },
  { id: 'm_zootopia', label: 'Zootopia', aliases: ['Zootrópolis', 'Zootropolis'], format: 'pelicula', decade: '2010s', genre: 'animacion', baseFamiliarity: 2, familyFriendly: true },
  { id: 'm_spiderverse', label: 'Spider-Man: Un nuevo universo', aliases: ['Into the Spider-Verse', 'Spider-Verse'], format: 'pelicula', decade: '2010s', genre: 'animacion', baseFamiliarity: 2, familyFriendly: true },
  { id: 'm_yourname', label: 'Your Name', aliases: ['Kimi no Na wa'], format: 'pelicula', decade: '2010s', genre: 'animacion', baseFamiliarity: 3, familyFriendly: true },
  { id: 'm_klaus', label: 'Klaus', aliases: [], format: 'pelicula', decade: '2010s', genre: 'animacion', baseFamiliarity: 3, familyFriendly: true },
  { id: 'm_cancionmar', label: 'La canción del mar', aliases: ['Song of the Sea'], format: 'pelicula', decade: '2010s', genre: 'animacion', baseFamiliarity: 5, familyFriendly: true },
  { id: 'm_calabacin', label: 'La vida de Calabacín', aliases: ['Ma vie de Courgette'], format: 'pelicula', decade: '2010s', genre: 'animacion', baseFamiliarity: 6, familyFriendly: true },

  // Películas Ciencia Ficción & Aventura
  { id: 'm_matrix', label: 'Matrix', aliases: ['The Matrix'], format: 'pelicula', decade: '1990s', genre: 'ciencia-ficcion', baseFamiliarity: 1, familyFriendly: false },
  { id: 'm_jurassic', label: 'Parque Jurásico', aliases: ['Jurassic Park'], format: 'pelicula', decade: '1990s', genre: 'ciencia-ficcion', baseFamiliarity: 1, familyFriendly: true },
  { id: 'm_mib', label: 'Hombres de Negro', aliases: ['Men in Black', 'MIB'], format: 'pelicula', decade: '1990s', genre: 'ciencia-ficcion', baseFamiliarity: 2, familyFriendly: true },
  { id: 'm_quinto', label: 'El quinto elemento', aliases: ['The Fifth Element'], format: 'pelicula', decade: '1990s', genre: 'ciencia-ficcion', baseFamiliarity: 3, familyFriendly: true },
  { id: 'm_gattaca', label: 'Gattaca', aliases: [], format: 'pelicula', decade: '1990s', genre: 'ciencia-ficcion', baseFamiliarity: 4, familyFriendly: true },
  { id: 'm_contact', label: 'Contact', aliases: ['Contacto'], format: 'pelicula', decade: '1990s', genre: 'ciencia-ficcion', baseFamiliarity: 4, familyFriendly: true },
  { id: 'm_truman', label: 'El show de Truman', aliases: ['The Truman Show'], format: 'pelicula', decade: '1990s', genre: 'drama', baseFamiliarity: 2, familyFriendly: true },
  { id: 'm_titanic', label: 'Titanic', aliases: [], format: 'pelicula', decade: '1990s', genre: 'drama', baseFamiliarity: 1, familyFriendly: true },
  { id: 'm_forrest', label: 'Forrest Gump', aliases: [], format: 'pelicula', decade: '1990s', genre: 'drama', baseFamiliarity: 1, familyFriendly: true },
  { id: 'm_darkcity', label: 'Dark City', aliases: ['Ciudad en tinieblas'], format: 'pelicula', decade: '1990s', genre: 'ciencia-ficcion', baseFamiliarity: 5, familyFriendly: true },
  { id: 'm_primer', label: 'Primer', aliases: [], format: 'pelicula', decade: '2000s', genre: 'ciencia-ficcion', baseFamiliarity: 6, familyFriendly: true },
  { id: 'm_avatar', label: 'Avatar', aliases: [], format: 'pelicula', decade: '2000s', genre: 'ciencia-ficcion', baseFamiliarity: 1, familyFriendly: true },
  { id: 'm_distrito9', label: 'Distrito 9', aliases: ['District 9'], format: 'pelicula', decade: '2000s', genre: 'ciencia-ficcion', baseFamiliarity: 3, familyFriendly: false },
  { id: 'm_moon', label: 'Moon', aliases: [], format: 'pelicula', decade: '2000s', genre: 'ciencia-ficcion', baseFamiliarity: 5, familyFriendly: true },
  { id: 'm_eternalsun', label: '¡Olvídate de mí!', aliases: ['Eterno resplandor de una mente sin recuerdos', 'Eternal Sunshine of the Spotless Mind'], format: 'pelicula', decade: '2000s', genre: 'ciencia-ficcion', baseFamiliarity: 3, familyFriendly: true },
  { id: 'm_interstellar', label: 'Interestelar', aliases: ['Interstellar'], format: 'pelicula', decade: '2010s', genre: 'ciencia-ficcion', baseFamiliarity: 1, familyFriendly: true },
  { id: 'm_origen', label: 'Origen', aliases: ['El origen', 'Inception'], format: 'pelicula', decade: '2010s', genre: 'ciencia-ficcion', baseFamiliarity: 1, familyFriendly: true },
  { id: 'm_gravity', label: 'Gravity', aliases: ['Gravedad'], format: 'pelicula', decade: '2010s', genre: 'ciencia-ficcion', baseFamiliarity: 2, familyFriendly: true },
  { id: 'm_llegada', label: 'La llegada', aliases: ['Arrival'], format: 'pelicula', decade: '2010s', genre: 'ciencia-ficcion', baseFamiliarity: 3, familyFriendly: true },
  { id: 'm_martian', label: 'Marte', aliases: ['Misión rescate', 'The Martian'], format: 'pelicula', decade: '2010s', genre: 'ciencia-ficcion', baseFamiliarity: 2, familyFriendly: true },
  { id: 'm_exmachina', label: 'Ex Machina', aliases: [], format: 'pelicula', decade: '2010s', genre: 'ciencia-ficcion', baseFamiliarity: 4, familyFriendly: false },
  { id: 'm_coherence', label: 'Coherence', aliases: [], format: 'pelicula', decade: '2010s', genre: 'ciencia-ficcion', baseFamiliarity: 6, familyFriendly: true },
  { id: 'm_volver', label: 'Regreso al futuro', aliases: ['Volver al futuro', 'Back to the Future'], format: 'pelicula', decade: '1980s', genre: 'ciencia-ficcion', baseFamiliarity: 1, familyFriendly: true },
  { id: 'm_et', label: 'E.T., el extraterrestre', aliases: ['E.T.', 'ET'], format: 'pelicula', decade: '1980s', genre: 'ciencia-ficcion', baseFamiliarity: 1, familyFriendly: true },
  { id: 'm_bladerunner', label: 'Blade Runner', aliases: [], format: 'pelicula', decade: '1980s', genre: 'ciencia-ficcion', baseFamiliarity: 2, familyFriendly: true },
  { id: 'm_imperio', label: 'El imperio contraataca', aliases: ['Star Wars: El imperio contraataca'], format: 'pelicula', decade: '1980s', genre: 'ciencia-ficcion', baseFamiliarity: 1, familyFriendly: true },
  { id: 'm_cazafantasmas', label: 'Los cazafantasmas', aliases: ['Ghostbusters'], format: 'pelicula', decade: '1980s', genre: 'comedia', baseFamiliarity: 1, familyFriendly: true },
  { id: 'm_tron', label: 'Tron', aliases: [], format: 'pelicula', decade: '1980s', genre: 'ciencia-ficcion', baseFamiliarity: 3, familyFriendly: true },
  { id: 'm_brazil', label: 'Brazil', aliases: [], format: 'pelicula', decade: '1980s', genre: 'ciencia-ficcion', baseFamiliarity: 5, familyFriendly: true },
  { id: 'm_krull', label: 'Krull', aliases: [], format: 'pelicula', decade: '1980s', genre: 'ciencia-ficcion', baseFamiliarity: 6, familyFriendly: true },

  // Series
  { id: 's_friends', label: 'Friends', aliases: [], format: 'serie', decade: '1990s', genre: 'comedia', baseFamiliarity: 1, familyFriendly: true },
  { id: 's_simpson', label: 'Los Simpson', aliases: ['The Simpsons'], format: 'serie', decade: '1980s', genre: 'animacion', baseFamiliarity: 1, familyFriendly: true },
  { id: 's_stranger', label: 'Stranger Things', aliases: [], format: 'serie', decade: '2010s', genre: 'ciencia-ficcion', baseFamiliarity: 1, familyFriendly: true },
  { id: 's_dark', label: 'Dark', aliases: [], format: 'serie', decade: '2010s', genre: 'ciencia-ficcion', baseFamiliarity: 2, familyFriendly: false },
  { id: 's_blackmirror', label: 'Black Mirror', aliases: [], format: 'serie', decade: '2010s', genre: 'ciencia-ficcion', baseFamiliarity: 2, familyFriendly: false },
  { id: 's_office', label: 'The Office', aliases: [], format: 'serie', decade: '2000s', genre: 'comedia', baseFamiliarity: 1, familyFriendly: true },
  { id: 's_howimet', label: 'Cómo conocí a vuestra madre', aliases: ['How I Met Your Mother', 'HIMYM'], format: 'serie', decade: '2000s', genre: 'comedia', baseFamiliarity: 1, familyFriendly: true },
  { id: 's_bigbang', label: 'The Big Bang Theory', aliases: ['Big Bang Theory'], format: 'serie', decade: '2000s', genre: 'comedia', baseFamiliarity: 1, familyFriendly: true },
  { id: 's_modernfamily', label: 'Modern Family', aliases: [], format: 'serie', decade: '2000s', genre: 'comedia', baseFamiliarity: 2, familyFriendly: true },
  { id: 's_malcolm', label: 'Malcolm el de en medio', aliases: ['Malcolm in the Middle'], format: 'serie', decade: '2000s', genre: 'comedia', baseFamiliarity: 2, familyFriendly: true },
  { id: 's_scrubs', label: 'Scrubs', aliases: [], format: 'serie', decade: '2000s', genre: 'comedia', baseFamiliarity: 3, familyFriendly: true },
  { id: 's_community', label: 'Community', aliases: [], format: 'serie', decade: '2000s', genre: 'comedia', baseFamiliarity: 4, familyFriendly: true },
  { id: 's_arrested', label: 'Arrested Development', aliases: [], format: 'serie', decade: '2000s', genre: 'comedia', baseFamiliarity: 4, familyFriendly: true },
  { id: 's_parks', label: 'Parks and Recreation', aliases: ['Parks & Rec'], format: 'serie', decade: '2000s', genre: 'comedia', baseFamiliarity: 4, familyFriendly: true },
  { id: 's_flightconc', label: 'Flight of the Conchords', aliases: ['Los Conchords'], format: 'serie', decade: '2000s', genre: 'comedia', baseFamiliarity: 5, familyFriendly: true },
  { id: 's_pushing', label: 'Pushing Daisies', aliases: ['Criando malvas'], format: 'serie', decade: '2000s', genre: 'comedia', baseFamiliarity: 6, familyFriendly: true },
  { id: 's_seinfeld', label: 'Seinfeld', aliases: [], format: 'serie', decade: '1980s', genre: 'comedia', baseFamiliarity: 2, familyFriendly: true },
  { id: 's_mandalorian', label: 'The Mandalorian', aliases: ['El Mandaloriano'], format: 'serie', decade: '2010s', genre: 'ciencia-ficcion', baseFamiliarity: 2, familyFriendly: true },
  { id: 's_doctorwho', label: 'Doctor Who', aliases: [], format: 'serie', decade: '2000s', genre: 'ciencia-ficcion', baseFamiliarity: 2, familyFriendly: true },
  { id: 's_breaking', label: 'Breaking Bad', aliases: [], format: 'serie', decade: '2000s', genre: 'drama', baseFamiliarity: 1, familyFriendly: false },
  { id: 's_lost', label: 'Perdidos', aliases: ['Lost'], format: 'serie', decade: '2000s', genre: 'ciencia-ficcion', baseFamiliarity: 2, familyFriendly: true },
  { id: 's_avatar_tla', label: 'Avatar: La leyenda de Aang', aliases: ['Avatar: El último maestro aire'], format: 'serie', decade: '2000s', genre: 'animacion', baseFamiliarity: 2, familyFriendly: true },
  { id: 's_gravityfalls', label: 'Gravity Falls', aliases: [], format: 'serie', decade: '2010s', genre: 'animacion', baseFamiliarity: 3, familyFriendly: true },
  { id: 's_futurama', label: 'Futurama', aliases: [], format: 'serie', decade: '1990s', genre: 'animacion', baseFamiliarity: 2, familyFriendly: true },
  { id: 's_bobesponja', label: 'Bob Esponja', aliases: ['SpongeBob SquarePants'], format: 'serie', decade: '1990s', genre: 'animacion', baseFamiliarity: 1, familyFriendly: true },
  { id: 's_pokemon', label: 'Pokémon', aliases: ['Pokemon'], format: 'serie', decade: '1990s', genre: 'animacion', baseFamiliarity: 1, familyFriendly: true },
  { id: 's_dragonballz', label: 'Dragon Ball Z', aliases: ['DBZ'], format: 'serie', decade: '1980s', genre: 'animacion', baseFamiliarity: 1, familyFriendly: true },
];

export const MUSIC_INSTRUMENTS: MusicInstrumentEntry[] = [
  // Cuerda
  { id: 'in_guitarra', label: 'Guitarra', aliases: ['Guitarra acústica', 'Guitarra clásica'], family: 'cuerda', baseFamiliarity: 1, familyFriendly: true },
  { id: 'in_violin', label: 'Violín', aliases: ['Violin'], family: 'cuerda', baseFamiliarity: 1, familyFriendly: true },
  { id: 'in_violonchelo', label: 'Violonchelo', aliases: ['Chelo', 'Cello'], family: 'cuerda', baseFamiliarity: 2, familyFriendly: true },
  { id: 'in_bajo', label: 'Bajo eléctrico', aliases: ['Bajo'], family: 'cuerda', baseFamiliarity: 2, familyFriendly: true },
  { id: 'in_contrabajo', label: 'Contrabajo', aliases: [], family: 'cuerda', baseFamiliarity: 3, familyFriendly: true },
  { id: 'in_arpa', label: 'Arpa', aliases: [], family: 'cuerda', baseFamiliarity: 2, familyFriendly: true },
  { id: 'in_ukelele', label: 'Ukelele', aliases: ['Ukulele'], family: 'cuerda', baseFamiliarity: 2, familyFriendly: true },
  { id: 'in_viola', label: 'Viola', aliases: [], family: 'cuerda', baseFamiliarity: 3, familyFriendly: true },
  { id: 'in_banjo', label: 'Banjo', aliases: [], family: 'cuerda', baseFamiliarity: 3, familyFriendly: true },
  { id: 'in_mandolina', label: 'Mandolina', aliases: [], family: 'cuerda', baseFamiliarity: 4, familyFriendly: true },
  { id: 'in_laud', label: 'Laúd', aliases: ['Laud'], family: 'cuerda', baseFamiliarity: 4, familyFriendly: true },
  { id: 'in_sitar', label: 'Sitar', aliases: [], family: 'cuerda', baseFamiliarity: 4, familyFriendly: true },
  { id: 'in_charango', label: 'Charango', aliases: [], family: 'cuerda', baseFamiliarity: 4, familyFriendly: true },
  { id: 'in_balalaica', label: 'Balalaica', aliases: ['Balalaika'], family: 'cuerda', baseFamiliarity: 5, familyFriendly: true },
  { id: 'in_zanfona', label: 'Zanfona', aliases: ['Zanfoña'], family: 'cuerda', baseFamiliarity: 6, familyFriendly: true },
  { id: 'in_koto', label: 'Koto', aliases: [], family: 'cuerda', baseFamiliarity: 5, familyFriendly: true },
  { id: 'in_bandurria', label: 'Bandurria', aliases: [], family: 'cuerda', baseFamiliarity: 5, familyFriendly: true },

  // Viento madera
  { id: 'in_flauta', label: 'Flauta travesera', aliases: ['Flauta'], family: 'viento-madera', baseFamiliarity: 1, familyFriendly: true },
  { id: 'in_clarinete', label: 'Clarinete', aliases: [], family: 'viento-madera', baseFamiliarity: 2, familyFriendly: true },
  { id: 'in_saxofon', label: 'Saxofón', aliases: ['Saxofon', 'Saxo'], family: 'viento-madera', baseFamiliarity: 1, familyFriendly: true },
  { id: 'in_oboe', label: 'Oboe', aliases: [], family: 'viento-madera', baseFamiliarity: 3, familyFriendly: true },
  { id: 'in_fagot', label: 'Fagot', aliases: [], family: 'viento-madera', baseFamiliarity: 4, familyFriendly: true },
  { id: 'in_flautin', label: 'Flautín', aliases: ['Piccolo', 'Flautin'], family: 'viento-madera', baseFamiliarity: 4, familyFriendly: true },
  { id: 'in_ocarina', label: 'Ocarina', aliases: [], family: 'viento-madera', baseFamiliarity: 3, familyFriendly: true },
  { id: 'in_gaita', label: 'Gaita', aliases: [], family: 'viento-madera', baseFamiliarity: 3, familyFriendly: true },
  { id: 'in_armonica', label: 'Armónica', aliases: ['Armonica'], family: 'viento-madera', baseFamiliarity: 2, familyFriendly: true },
  { id: 'in_zampogna', label: 'Zampoña', aliases: ['Zampona', 'Flauta de pan'], family: 'viento-madera', baseFamiliarity: 4, familyFriendly: true },
  { id: 'in_quena', label: 'Quena', aliases: [], family: 'viento-madera', baseFamiliarity: 5, familyFriendly: true },
  { id: 'in_cornoingles', label: 'Corno inglés', aliases: ['Corno ingles'], family: 'viento-madera', baseFamiliarity: 5, familyFriendly: true },
  { id: 'in_dulzaina', label: 'Dulzaina', aliases: [], family: 'viento-madera', baseFamiliarity: 5, familyFriendly: true },
  { id: 'in_shakuhachi', label: 'Shakuhachi', aliases: [], family: 'viento-madera', baseFamiliarity: 6, familyFriendly: true },

  // Viento metal
  { id: 'in_trompeta', label: 'Trompeta', aliases: [], family: 'viento-metal', baseFamiliarity: 1, familyFriendly: true },
  { id: 'in_trombon', label: 'Trombón', aliases: ['Trombon'], family: 'viento-metal', baseFamiliarity: 2, familyFriendly: true },
  { id: 'in_tuba', label: 'Tuba', aliases: [], family: 'viento-metal', baseFamiliarity: 2, familyFriendly: true },
  { id: 'in_trompa', label: 'Trompa', aliases: ['Corno francés'], family: 'viento-metal', baseFamiliarity: 3, familyFriendly: true },
  { id: 'in_corneta', label: 'Corneta', aliases: [], family: 'viento-metal', baseFamiliarity: 3, familyFriendly: true },
  { id: 'in_bombardino', label: 'Bombardino', aliases: ['Eufonio'], family: 'viento-metal', baseFamiliarity: 5, familyFriendly: true },
  { id: 'in_fliscorno', label: 'Fliscorno', aliases: [], family: 'viento-metal', baseFamiliarity: 5, familyFriendly: true },
  { id: 'in_sousafon', label: 'Sousafón', aliases: ['Sousafon'], family: 'viento-metal', baseFamiliarity: 5, familyFriendly: true },
  { id: 'in_didgeridoo', label: 'Didgeridoo', aliases: ['Didyeridú'], family: 'viento-metal', baseFamiliarity: 4, familyFriendly: true },
  { id: 'in_trompa_alpina', label: 'Trompa alpina', aliases: ['Cuerno alpino'], family: 'viento-metal', baseFamiliarity: 5, familyFriendly: true },
  { id: 'in_serpenton', label: 'Serpentón', aliases: ['Serpenton'], family: 'viento-metal', baseFamiliarity: 6, familyFriendly: true },

  // Percusión
  { id: 'in_bateria', label: 'Batería', aliases: ['Bateria'], family: 'percusion', baseFamiliarity: 1, familyFriendly: true },
  { id: 'in_tambor', label: 'Tambor', aliases: [], family: 'percusion', baseFamiliarity: 1, familyFriendly: true },
  { id: 'in_pandereta', label: 'Pandereta', aliases: [], family: 'percusion', baseFamiliarity: 2, familyFriendly: true },
  { id: 'in_maracas', label: 'Maracas', aliases: [], family: 'percusion', baseFamiliarity: 2, familyFriendly: true },
  { id: 'in_xilofono', label: 'Xilófono', aliases: ['Xilofono'], family: 'percusion', baseFamiliarity: 2, familyFriendly: true },
  { id: 'in_triangulo', label: 'Triángulo', aliases: ['Triangulo'], family: 'percusion', baseFamiliarity: 2, familyFriendly: true },
  { id: 'in_cajon', label: 'Cajón flamenco', aliases: ['Cajón', 'Cajon'], family: 'percusion', baseFamiliarity: 3, familyFriendly: true },
  { id: 'in_bongo', label: 'Bongó', aliases: ['Bongo', 'Bongos'], family: 'percusion', baseFamiliarity: 3, familyFriendly: true },
  { id: 'in_congas', label: 'Congas', aliases: ['Tumbadora'], family: 'percusion', baseFamiliarity: 3, familyFriendly: true },
  { id: 'in_timbales', label: 'Timbales', aliases: [], family: 'percusion', baseFamiliarity: 3, familyFriendly: true },
  { id: 'in_castanuelas', label: 'Castañuelas', aliases: ['Castanuelas'], family: 'percusion', baseFamiliarity: 3, familyFriendly: true },
  { id: 'in_marimba', label: 'Marimba', aliases: [], family: 'percusion', baseFamiliarity: 4, familyFriendly: true },
  { id: 'in_vibrafono', label: 'Vibráfono', aliases: ['Vibrafono'], family: 'percusion', baseFamiliarity: 4, familyFriendly: true },
  { id: 'in_djembe', label: 'Djembé', aliases: ['Djembe', 'Yembé'], family: 'percusion', baseFamiliarity: 4, familyFriendly: true },
  { id: 'in_gong', label: 'Gong', aliases: [], family: 'percusion', baseFamiliarity: 3, familyFriendly: true },
  { id: 'in_kalimba', label: 'Kalimba', aliases: [], family: 'percusion', baseFamiliarity: 4, familyFriendly: true },
  { id: 'in_hang', label: 'Handpan', aliases: ['Hang drum', 'Hang'], family: 'percusion', baseFamiliarity: 5, familyFriendly: true },
  { id: 'in_berimbau', label: 'Berimbau', aliases: ['Berimbao'], family: 'percusion', baseFamiliarity: 6, familyFriendly: true },

  // Teclado
  { id: 'in_piano', label: 'Piano', aliases: [], family: 'teclado', baseFamiliarity: 1, familyFriendly: true },
  { id: 'in_organo', label: 'Órgano', aliases: ['Organo'], family: 'teclado', baseFamiliarity: 2, familyFriendly: true },
  { id: 'in_acordeon', label: 'Acordeón', aliases: ['Acordeon'], family: 'teclado', baseFamiliarity: 2, familyFriendly: true },
  { id: 'in_sintetizador', label: 'Sintetizador', aliases: ['Teclado electrónico'], family: 'teclado', baseFamiliarity: 2, familyFriendly: true },
  { id: 'in_clavecin', label: 'Clavecín', aliases: ['Clave', 'Clavecin', 'Clavicémbalo'], family: 'teclado', baseFamiliarity: 4, familyFriendly: true },
  { id: 'in_celesta', label: 'Celesta', aliases: [], family: 'teclado', baseFamiliarity: 5, familyFriendly: true },
  { id: 'in_bandoneon', label: 'Bandoneón', aliases: ['Bandoneon'], family: 'teclado', baseFamiliarity: 4, familyFriendly: true },
  { id: 'in_melodica', label: 'Melódica', aliases: ['Melodica'], family: 'teclado', baseFamiliarity: 4, familyFriendly: true },
  { id: 'in_harmonio', label: 'Armonio', aliases: ['Harmonio'], family: 'teclado', baseFamiliarity: 5, familyFriendly: true },
  { id: 'in_clavicordio', label: 'Clavicordio', aliases: [], family: 'teclado', baseFamiliarity: 5, familyFriendly: true },
  { id: 'in_virginal', label: 'Virginal', aliases: [], family: 'teclado', baseFamiliarity: 6, familyFriendly: true },
];

export const MUSIC_GENRES: MusicGenreEntry[] = [
  { id: 'mg_rock', label: 'Rock', aliases: [], region: 'global', baseFamiliarity: 1, familyFriendly: true },
  { id: 'mg_pop', label: 'Pop', aliases: [], region: 'global', baseFamiliarity: 1, familyFriendly: true },
  { id: 'mg_jazz', label: 'Jazz', aliases: [], region: 'america', baseFamiliarity: 1, familyFriendly: true },
  { id: 'mg_salsa', label: 'Salsa', aliases: [], region: 'america', baseFamiliarity: 1, familyFriendly: true },
  { id: 'mg_regueton', label: 'Reguetón', aliases: ['Reggaetón', 'Reggaeton', 'Regueton'], region: 'america', baseFamiliarity: 1, familyFriendly: true },
  { id: 'mg_reggae', label: 'Reggae', aliases: [], region: 'america', baseFamiliarity: 1, familyFriendly: true },
  { id: 'mg_hiphop', label: 'Hip-hop', aliases: ['Rap', 'Hip hop'], region: 'america', baseFamiliarity: 1, familyFriendly: true },
  { id: 'mg_blues', label: 'Blues', aliases: [], region: 'america', baseFamiliarity: 2, familyFriendly: true },
  { id: 'mg_country', label: 'Country', aliases: [], region: 'america', baseFamiliarity: 2, familyFriendly: true },
  { id: 'mg_tango', label: 'Tango', aliases: [], region: 'america', baseFamiliarity: 2, familyFriendly: true },
  { id: 'mg_cumbia', label: 'Cumbia', aliases: [], region: 'america', baseFamiliarity: 2, familyFriendly: true },
  { id: 'mg_bachata', label: 'Bachata', aliases: [], region: 'america', baseFamiliarity: 2, familyFriendly: true },
  { id: 'mg_merengue', label: 'Merengue', aliases: [], region: 'america', baseFamiliarity: 2, familyFriendly: true },
  { id: 'mg_bossanova', label: 'Bossa nova', aliases: ['Bosanova'], region: 'america', baseFamiliarity: 3, familyFriendly: true },
  { id: 'mg_samba', label: 'Samba', aliases: [], region: 'america', baseFamiliarity: 2, familyFriendly: true },
  { id: 'mg_funk', label: 'Funk', aliases: [], region: 'america', baseFamiliarity: 3, familyFriendly: true },
  { id: 'mg_soul', label: 'Soul', aliases: [], region: 'america', baseFamiliarity: 3, familyFriendly: true },
  { id: 'mg_bluegrass', label: 'Bluegrass', aliases: [], region: 'america', baseFamiliarity: 5, familyFriendly: true },
  { id: 'mg_zydeco', label: 'Zydeco', aliases: [], region: 'america', baseFamiliarity: 6, familyFriendly: true },
  { id: 'mg_flamenco', label: 'Flamenco', aliases: [], region: 'europa', baseFamiliarity: 1, familyFriendly: true },
  { id: 'mg_clasica', label: 'Música clásica', aliases: ['Clásica'], region: 'europa', baseFamiliarity: 1, familyFriendly: true },
  { id: 'mg_techno', label: 'Techno', aliases: ['Tecno'], region: 'global', baseFamiliarity: 2, familyFriendly: true },
  { id: 'mg_metal', label: 'Heavy metal', aliases: ['Metal'], region: 'global', baseFamiliarity: 2, familyFriendly: true },
  { id: 'mg_punk', label: 'Punk', aliases: [], region: 'global', baseFamiliarity: 2, familyFriendly: true },
  { id: 'mg_opera', label: 'Ópera', aliases: ['Opera'], region: 'europa', baseFamiliarity: 2, familyFriendly: true },
  { id: 'mg_fado', label: 'Fado', aliases: [], region: 'europa', baseFamiliarity: 4, familyFriendly: true },
  { id: 'mg_kpop', label: 'K-pop', aliases: ['Kpop'], region: 'asia', baseFamiliarity: 1, familyFriendly: true },
  { id: 'mg_afrobeat', label: 'Afrobeat', aliases: ['Afrobeats'], region: 'africa', baseFamiliarity: 3, familyFriendly: true },
];

export const VIDEOGAMES: VideogameEntry[] = [
  // 1990s
  { id: 'vg_sm64', label: 'Super Mario 64', aliases: ['Mario 64'], decade: '1990s', genre: 'plataformas', baseFamiliarity: 1, familyFriendly: true },
  { id: 'vg_oot', label: 'The Legend of Zelda: Ocarina of Time', aliases: ['Ocarina of Time', 'Zelda Ocarina of Time'], decade: '1990s', genre: 'aventura', baseFamiliarity: 1, familyFriendly: true },
  { id: 'vg_ff7', label: 'Final Fantasy VII', aliases: ['FF7', 'Final Fantasy 7'], decade: '1990s', genre: 'rpg', baseFamiliarity: 1, familyFriendly: true },
  { id: 'vg_sonic', label: 'Sonic the Hedgehog', aliases: ['Sonic'], decade: '1990s', genre: 'plataformas', baseFamiliarity: 1, familyFriendly: true },
  { id: 'vg_pkmnred', label: 'Pokémon Rojo y Azul', aliases: ['Pokémon Rojo', 'Pokemon Rojo'], decade: '1990s', genre: 'rpg', baseFamiliarity: 1, familyFriendly: true },
  { id: 'vg_mariokart64', label: 'Mario Kart 64', aliases: ['Mario Kart'], decade: '1990s', genre: 'deportes', baseFamiliarity: 2, familyFriendly: true },
  { id: 'vg_crash', label: 'Crash Bandicoot', aliases: [], decade: '1990s', genre: 'plataformas', baseFamiliarity: 1, familyFriendly: true },
  { id: 'vg_spyro', label: 'Spyro the Dragon', aliases: ['Spyro'], decade: '1990s', genre: 'plataformas', baseFamiliarity: 2, familyFriendly: true },
  { id: 'vg_banjo', label: 'Banjo-Kazooie', aliases: [], decade: '1990s', genre: 'plataformas', baseFamiliarity: 3, familyFriendly: true },
  { id: 'vg_donkey', label: 'Donkey Kong Country', aliases: ['Donkey Kong'], decade: '1990s', genre: 'plataformas', baseFamiliarity: 2, familyFriendly: true },
  { id: 'vg_chronotrigger', label: 'Chrono Trigger', aliases: [], decade: '1990s', genre: 'rpg', baseFamiliarity: 3, familyFriendly: true },
  { id: 'vg_aoe2', label: 'Age of Empires II', aliases: ['Age of Empires 2', 'AoE2'], decade: '1990s', genre: 'estrategia', baseFamiliarity: 2, familyFriendly: true },
  { id: 'vg_starcraft', label: 'StarCraft', aliases: [], decade: '1990s', genre: 'estrategia', baseFamiliarity: 3, familyFriendly: true },
  { id: 'vg_earthbound', label: 'EarthBound', aliases: ['Mother 2'], decade: '1990s', genre: 'rpg', baseFamiliarity: 4, familyFriendly: true },
  { id: 'vg_grim', label: 'Grim Fandango', aliases: [], decade: '1990s', genre: 'aventura', baseFamiliarity: 4, familyFriendly: true },
  { id: 'vg_klonoa', label: 'Klonoa', aliases: [], decade: '1990s', genre: 'plataformas', baseFamiliarity: 6, familyFriendly: true },

  // 2000s
  { id: 'vg_sims', label: 'Los Sims', aliases: ['The Sims'], decade: '2000s', genre: 'estrategia', baseFamiliarity: 1, familyFriendly: true },
  { id: 'vg_halo', label: 'Halo: Combat Evolved', aliases: ['Halo'], decade: '2000s', genre: 'accion', baseFamiliarity: 1, familyFriendly: false },
  { id: 'vg_gtasa', label: 'Grand Theft Auto: San Andreas', aliases: ['GTA San Andreas'], decade: '2000s', genre: 'accion', baseFamiliarity: 1, familyFriendly: false },
  { id: 'vg_wow', label: 'World of Warcraft', aliases: ['WoW'], decade: '2000s', genre: 'rpg', baseFamiliarity: 1, familyFriendly: true },
  { id: 'vg_galaxy', label: 'Super Mario Galaxy', aliases: ['Mario Galaxy'], decade: '2000s', genre: 'plataformas', baseFamiliarity: 2, familyFriendly: true },
  { id: 'vg_wiisports', label: 'Wii Sports', aliases: [], decade: '2000s', genre: 'deportes', baseFamiliarity: 1, familyFriendly: true },
  { id: 'vg_portal', label: 'Portal', aliases: [], decade: '2000s', genre: 'puzle', baseFamiliarity: 2, familyFriendly: true },
  { id: 'vg_kh', label: 'Kingdom Hearts', aliases: [], decade: '2000s', genre: 'rpg', baseFamiliarity: 2, familyFriendly: true },
  { id: 'vg_shadow', label: 'Shadow of the Colossus', aliases: [], decade: '2000s', genre: 'aventura', baseFamiliarity: 3, familyFriendly: true },
  { id: 'vg_ac', label: 'Animal Crossing', aliases: [], decade: '2000s', genre: 'estrategia', baseFamiliarity: 2, familyFriendly: true },
  { id: 'vg_okami', label: 'Ōkami', aliases: ['Okami'], decade: '2000s', genre: 'aventura', baseFamiliarity: 4, familyFriendly: true },
  { id: 'vg_katamari', label: 'Katamari Damacy', aliases: ['Katamari'], decade: '2000s', genre: 'puzle', baseFamiliarity: 5, familyFriendly: true },
  { id: 'vg_psychonauts', label: 'Psychonauts', aliases: [], decade: '2000s', genre: 'plataformas', baseFamiliarity: 5, familyFriendly: true },
  { id: 'vg_worldofgoo', label: 'World of Goo', aliases: [], decade: '2000s', genre: 'puzle', baseFamiliarity: 5, familyFriendly: true },
  { id: 'vg_braid', label: 'Braid', aliases: [], decade: '2000s', genre: 'puzle', baseFamiliarity: 5, familyFriendly: true },
  { id: 'vg_cavestory', label: 'Cave Story', aliases: ['Doukutsu Monogatari'], decade: '2000s', genre: 'plataformas', baseFamiliarity: 6, familyFriendly: true },

  // 2010s & 2020s
  { id: 'vg_minecraft', label: 'Minecraft', aliases: [], decade: '2010s', genre: 'aventura', baseFamiliarity: 1, familyFriendly: true },
  { id: 'vg_fortnite', label: 'Fortnite', aliases: [], decade: '2010s', genre: 'accion', baseFamiliarity: 1, familyFriendly: true },
  { id: 'vg_botw', label: 'The Legend of Zelda: Breath of the Wild', aliases: ['Breath of the Wild', 'BOTW'], decade: '2010s', genre: 'aventura', baseFamiliarity: 1, familyFriendly: true },
  { id: 'vg_amongus', label: 'Among Us', aliases: [], decade: '2010s', genre: 'estrategia', baseFamiliarity: 1, familyFriendly: true },
  { id: 'vg_stardew', label: 'Stardew Valley', aliases: [], decade: '2010s', genre: 'rpg', baseFamiliarity: 2, familyFriendly: true },
  { id: 'vg_hollow', label: 'Hollow Knight', aliases: [], decade: '2010s', genre: 'aventura', baseFamiliarity: 2, familyFriendly: true },
  { id: 'vg_undertale', label: 'Undertale', aliases: [], decade: '2010s', genre: 'rpg', baseFamiliarity: 2, familyFriendly: true },
  { id: 'vg_celeste', label: 'Celeste', aliases: [], decade: '2010s', genre: 'plataformas', baseFamiliarity: 3, familyFriendly: true },
  { id: 'vg_cuphead', label: 'Cuphead', aliases: [], decade: '2010s', genre: 'plataformas', baseFamiliarity: 2, familyFriendly: true },
  { id: 'vg_rocket', label: 'Rocket League', aliases: [], decade: '2010s', genre: 'deportes', baseFamiliarity: 2, familyFriendly: true },
  { id: 'vg_journey', label: 'Journey', aliases: [], decade: '2010s', genre: 'aventura', baseFamiliarity: 3, familyFriendly: true },
  { id: 'vg_outerwilds', label: 'Outer Wilds', aliases: [], decade: '2010s', genre: 'aventura', baseFamiliarity: 4, familyFriendly: true },
  { id: 'vg_obradinn', label: 'Return of the Obra Dinn', aliases: ['Obra Dinn'], decade: '2010s', genre: 'puzle', baseFamiliarity: 5, familyFriendly: true },
  { id: 'vg_gris', label: 'GRIS', aliases: [], decade: '2010s', genre: 'plataformas', baseFamiliarity: 5, familyFriendly: true },
  { id: 'vg_subnautica', label: 'Subnautica', aliases: [], decade: '2010s', genre: 'aventura', baseFamiliarity: 3, familyFriendly: true },
  { id: 'vg_baba', label: 'Baba Is You', aliases: [], decade: '2010s', genre: 'puzle', baseFamiliarity: 6, familyFriendly: true },
  { id: 'vg_skyrim', label: 'Skyrim', aliases: ['The Elder Scrolls V: Skyrim'], decade: '2010s', genre: 'rpg', baseFamiliarity: 1, familyFriendly: false },
  { id: 'vg_hades', label: 'Hades', aliases: [], decade: '2020s', genre: 'accion', baseFamiliarity: 2, familyFriendly: true },
  { id: 'vg_elden', label: 'Elden Ring', aliases: [], decade: '2020s', genre: 'rpg', baseFamiliarity: 1, familyFriendly: false },
  { id: 'vg_it_takes', label: 'It Takes Two', aliases: [], decade: '2020s', genre: 'aventura', baseFamiliarity: 2, familyFriendly: true },
  { id: 'vg_sonic_frontiers', label: 'Sonic Frontiers', aliases: ['Sonic frontiers'], decade: '2020s', genre: 'plataformas', baseFamiliarity: 3, familyFriendly: true },
  { id: 'vg_totk', label: 'The Legend of Zelda: Tears of the Kingdom', aliases: ['Tears of the Kingdom', 'TOTK', 'Zelda TOTK'], decade: '2020s', genre: 'aventura', baseFamiliarity: 1, familyFriendly: true },
  { id: 'vg_acnh', label: 'Animal Crossing: New Horizons', aliases: ['New Horizons'], decade: '2020s', genre: 'estrategia', baseFamiliarity: 1, familyFriendly: true },
  { id: 'vg_bg3', label: "Baldur's Gate 3", aliases: ['Baldurs Gate 3', 'BG3'], decade: '2020s', genre: 'rpg', baseFamiliarity: 1, familyFriendly: false },
  { id: 'vg_gowr', label: 'God of War Ragnarök', aliases: ['God of War Ragnarok'], decade: '2020s', genre: 'accion', baseFamiliarity: 1, familyFriendly: false },
  { id: 'vg_mario_wonder', label: 'Super Mario Bros. Wonder', aliases: ['Mario Wonder'], decade: '2020s', genre: 'plataformas', baseFamiliarity: 1, familyFriendly: true },
  { id: 'vg_stray', label: 'Stray', aliases: [], decade: '2020s', genre: 'aventura', baseFamiliarity: 2, familyFriendly: true },
  { id: 'vg_cyberpunk', label: 'Cyberpunk 2077', aliases: ['Cyberpunk'], decade: '2020s', genre: 'rpg', baseFamiliarity: 1, familyFriendly: false },
  { id: 'vg_splatoon3', label: 'Splatoon 3', aliases: [], decade: '2020s', genre: 'accion', baseFamiliarity: 2, familyFriendly: true },
  { id: 'vg_pikmin4', label: 'Pikmin 4', aliases: [], decade: '2020s', genre: 'estrategia', baseFamiliarity: 3, familyFriendly: true },
  { id: 'vg_astrobot', label: 'Astro Bot', aliases: ['Astrobot'], decade: '2020s', genre: 'plataformas', baseFamiliarity: 2, familyFriendly: true },
  { id: 'vg_hogwarts', label: 'Hogwarts Legacy', aliases: [], decade: '2020s', genre: 'rpg', baseFamiliarity: 1, familyFriendly: true },
  { id: 'vg_palworld', label: 'Palworld', aliases: [], decade: '2020s', genre: 'aventura', baseFamiliarity: 2, familyFriendly: true },
  { id: 'vg_tunic', label: 'Tunic', aliases: [], decade: '2020s', genre: 'aventura', baseFamiliarity: 4, familyFriendly: true },
  { id: 'vg_cocoon', label: 'Cocoon', aliases: [], decade: '2020s', genre: 'puzle', baseFamiliarity: 5, familyFriendly: true },
  { id: 'vg_chants', label: 'Chants of Sennaar', aliases: [], decade: '2020s', genre: 'puzle', baseFamiliarity: 6, familyFriendly: true },
  { id: 'vg_tetris', label: 'Tetris', aliases: [], decade: '1980s', genre: 'puzle', baseFamiliarity: 1, familyFriendly: true },
  { id: 'vg_pacman', label: 'Pac-Man', aliases: ['Pacman', 'Comecocos'], decade: '1980s', genre: 'puzle', baseFamiliarity: 1, familyFriendly: true },
  { id: 'vg_kirby_epic_yarn', label: "Kirby's Epic Yarn", aliases: ['Kirbys Epic Yarn', 'Kirby Epic Yarn', 'Kirby y el hilo mágico', 'Kirby y el hilo magico'], decade: '2010s', genre: 'plataformas', baseFamiliarity: 4, familyFriendly: true },
  { id: 'vg_gravity_rush', label: 'Gravity Rush', aliases: ['Gravity Daze'], decade: '2010s', genre: 'aventura', baseFamiliarity: 4, familyFriendly: true },
  { id: 'vg_minish_cap', label: 'The Legend of Zelda: The Minish Cap', aliases: ['Minish Cap', 'Zelda Minish Cap', 'The Minish Cap'], decade: '2000s', genre: 'aventura', baseFamiliarity: 4, familyFriendly: true },
  { id: 'vg_twewy', label: 'The World Ends with You', aliases: ['TWEWY', 'Subarashiki Kono Sekai'], decade: '2000s', genre: 'rpg', baseFamiliarity: 5, familyFriendly: true },
  { id: 'vg_chrono_trigger', label: 'Chrono Trigger', aliases: [], decade: '1990s', genre: 'rpg', baseFamiliarity: 3, familyFriendly: true },
  { id: 'vg_dkc', label: 'Donkey Kong Country', aliases: ['DKC'], decade: '1990s', genre: 'plataformas', baseFamiliarity: 2, familyFriendly: true },
  { id: 'vg_mario_galaxy', label: 'Super Mario Galaxy', aliases: ['Mario Galaxy'], decade: '2000s', genre: 'plataformas', baseFamiliarity: 2, familyFriendly: true },
  { id: 'vg_golden_sun', label: 'Golden Sun', aliases: [], decade: '2000s', genre: 'rpg', baseFamiliarity: 4, familyFriendly: true },
  { id: 'vg_advance_wars', label: 'Advance Wars', aliases: [], decade: '2000s', genre: 'estrategia', baseFamiliarity: 4, familyFriendly: true },
  { id: 'vg_paper_mario', label: 'Paper Mario', aliases: [], decade: '2000s', genre: 'rpg', baseFamiliarity: 3, familyFriendly: true },
  { id: 'vg_luigis_mansion', label: "Luigi's Mansion", aliases: ['Luigis Mansion', 'Luigi Mansion'], decade: '2000s', genre: 'aventura', baseFamiliarity: 2, familyFriendly: true },
  { id: 'vg_professor_layton', label: 'El profesor Layton y la villa misteriosa', aliases: ['Profesor Layton', 'Professor Layton'], decade: '2000s', genre: 'puzle', baseFamiliarity: 3, familyFriendly: true },
  { id: 'vg_pikmin', label: 'Pikmin', aliases: [], decade: '2000s', genre: 'estrategia', baseFamiliarity: 3, familyFriendly: true },
  { id: 'vg_xenoblade', label: 'Xenoblade Chronicles', aliases: ['Xenoblade'], decade: '2010s', genre: 'rpg', baseFamiliarity: 3, familyFriendly: true },
  { id: 'vg_fe_awakening', label: 'Fire Emblem: Awakening', aliases: ['Fire Emblem Awakening'], decade: '2010s', genre: 'estrategia', baseFamiliarity: 4, familyFriendly: true },
  { id: 'vg_splatoon', label: 'Splatoon', aliases: [], decade: '2010s', genre: 'accion', baseFamiliarity: 2, familyFriendly: true },
  { id: 'vg_ori', label: 'Ori and the Blind Forest', aliases: ['Ori'], decade: '2010s', genre: 'plataformas', baseFamiliarity: 3, familyFriendly: true },
  { id: 'vg_shovel_knight', label: 'Shovel Knight', aliases: [], decade: '2010s', genre: 'plataformas', baseFamiliarity: 4, familyFriendly: true },
  { id: 'vg_rayman_legends', label: 'Rayman Legends', aliases: ['Rayman'], decade: '2010s', genre: 'plataformas', baseFamiliarity: 3, familyFriendly: true },
  { id: 'vg_persona5', label: 'Persona 5', aliases: ['Persona 5 Royal'], decade: '2010s', genre: 'rpg', baseFamiliarity: 2, familyFriendly: false },
  { id: 'vg_slay_spire', label: 'Slay the Spire', aliases: [], decade: '2010s', genre: 'estrategia', baseFamiliarity: 4, familyFriendly: true },
  { id: 'vg_short_hike', label: 'A Short Hike', aliases: [], decade: '2010s', genre: 'aventura', baseFamiliarity: 4, familyFriendly: true },
  { id: 'vg_spiritfarer', label: 'Spiritfarer', aliases: [], decade: '2020s', genre: 'aventura', baseFamiliarity: 4, familyFriendly: true },
  { id: 'vg_metroid_dread', label: 'Metroid Dread', aliases: [], decade: '2020s', genre: 'accion', baseFamiliarity: 3, familyFriendly: true },
  { id: 'vg_kirby_forgotten', label: 'Kirby y la tierra olvidada', aliases: ['Kirby and the Forgotten Land'], decade: '2020s', genre: 'plataformas', baseFamiliarity: 2, familyFriendly: true },
  { id: 'vg_balatro', label: 'Balatro', aliases: [], decade: '2020s', genre: 'estrategia', baseFamiliarity: 3, familyFriendly: true },
];

export const SPORTS: SportEntry[] = [
  { id: 'sp_futbol', label: 'Fútbol', aliases: ['Futbol', 'Balompié', 'Soccer'], olympic: true, tags: ['pelota', 'equipo'], baseFamiliarity: 1, familyFriendly: true },
  { id: 'sp_baloncesto', label: 'Baloncesto', aliases: ['Básquet', 'Basquet', 'Básquetbol', 'Basketball'], olympic: true, tags: ['pelota', 'equipo', 'interior'], baseFamiliarity: 1, familyFriendly: true },
  { id: 'sp_tenis', label: 'Tenis', aliases: [], olympic: true, tags: ['pelota', 'raqueta', 'individual'], baseFamiliarity: 1, familyFriendly: true },
  { id: 'sp_voleibol', label: 'Voleibol', aliases: ['Vóley', 'Voley', 'Volley'], olympic: true, tags: ['pelota', 'equipo', 'interior'], baseFamiliarity: 1, familyFriendly: true },
  { id: 'sp_natacion', label: 'Natación', aliases: ['Natacion'], olympic: true, tags: ['agua', 'individual'], baseFamiliarity: 1, familyFriendly: true },
  { id: 'sp_balonmano', label: 'Balonmano', aliases: ['Handball'], olympic: true, tags: ['pelota', 'equipo', 'interior'], baseFamiliarity: 2, familyFriendly: true },
  { id: 'sp_waterpolo', label: 'Waterpolo', aliases: ['Polo acuático'], olympic: true, tags: ['pelota', 'agua', 'equipo'], baseFamiliarity: 3, familyFriendly: true },
  { id: 'sp_rugby', label: 'Rugby', aliases: ['Rugby 7'], olympic: true, tags: ['pelota', 'equipo'], baseFamiliarity: 2, familyFriendly: true },
  { id: 'sp_hockey_hierba', label: 'Hockey sobre hierba', aliases: ['Hockey'], olympic: true, tags: ['pelota', 'equipo'], baseFamiliarity: 3, familyFriendly: true },
  { id: 'sp_hockey_hielo', label: 'Hockey sobre hielo', aliases: [], olympic: true, tags: ['invierno', 'equipo', 'interior'], baseFamiliarity: 2, familyFriendly: true },
  { id: 'sp_golf', label: 'Golf', aliases: [], olympic: true, tags: ['pelota', 'individual'], baseFamiliarity: 1, familyFriendly: true },
  { id: 'sp_badminton', label: 'Bádminton', aliases: ['Badminton'], olympic: true, tags: ['raqueta', 'individual', 'interior'], baseFamiliarity: 2, familyFriendly: true },
  { id: 'sp_pingpong', label: 'Tenis de mesa', aliases: ['Ping-pong', 'Ping pong'], olympic: true, tags: ['pelota', 'raqueta', 'individual', 'interior'], baseFamiliarity: 1, familyFriendly: true },
  { id: 'sp_padel', label: 'Pádel', aliases: ['Padel'], olympic: false, tags: ['pelota', 'raqueta', 'equipo'], baseFamiliarity: 2, familyFriendly: true },
  { id: 'sp_squash', label: 'Squash', aliases: [], olympic: false, tags: ['pelota', 'raqueta', 'individual', 'interior'], baseFamiliarity: 4, familyFriendly: true },
  { id: 'sp_beisbol', label: 'Béisbol', aliases: ['Beisbol', 'Baseball'], olympic: true, tags: ['pelota', 'equipo'], baseFamiliarity: 2, familyFriendly: true },
  { id: 'sp_futsal', label: 'Fútbol sala', aliases: ['Futsal', 'Fútsal'], olympic: false, tags: ['pelota', 'equipo', 'interior'], baseFamiliarity: 2, familyFriendly: true },
  { id: 'sp_surf', label: 'Surf', aliases: [], olympic: true, tags: ['agua', 'individual'], baseFamiliarity: 2, familyFriendly: true },
  { id: 'sp_remo', label: 'Remo', aliases: [], olympic: true, tags: ['agua', 'equipo'], baseFamiliarity: 3, familyFriendly: true },
  { id: 'sp_piraguismo', label: 'Piragüismo', aliases: ['Canotaje', 'Kayak'], olympic: true, tags: ['agua', 'individual'], baseFamiliarity: 3, familyFriendly: true },
  { id: 'sp_vela', label: 'Vela', aliases: [], olympic: true, tags: ['agua', 'individual'], baseFamiliarity: 3, familyFriendly: true },
  { id: 'sp_saltos', label: 'Saltos de trampolín', aliases: ['Clavados', 'Saltos'], olympic: true, tags: ['agua', 'individual'], baseFamiliarity: 3, familyFriendly: true },
  { id: 'sp_natacion_art', label: 'Natación artística', aliases: ['Nado sincronizado'], olympic: true, tags: ['agua', 'equipo'], baseFamiliarity: 4, familyFriendly: true },
  { id: 'sp_buceo', label: 'Apnea', aliases: ['Buceo en apnea'], olympic: false, tags: ['agua', 'individual'], baseFamiliarity: 5, familyFriendly: true },
  { id: 'sp_subacuatico', label: 'Hockey subacuático', aliases: [], olympic: false, tags: ['agua', 'equipo'], baseFamiliarity: 6, familyFriendly: true },
  { id: 'sp_esqui', label: 'Esquí alpino', aliases: ['Esquí', 'Esqui'], olympic: true, tags: ['invierno', 'individual'], baseFamiliarity: 1, familyFriendly: true },
  { id: 'sp_snowboard', label: 'Snowboard', aliases: [], olympic: true, tags: ['invierno', 'individual'], baseFamiliarity: 2, familyFriendly: true },
  { id: 'sp_patinaje', label: 'Patinaje artístico', aliases: ['Patinaje sobre hielo'], olympic: true, tags: ['invierno', 'individual', 'interior'], baseFamiliarity: 2, familyFriendly: true },
  { id: 'sp_curling', label: 'Curling', aliases: [], olympic: true, tags: ['invierno', 'equipo', 'interior'], baseFamiliarity: 3, familyFriendly: true },
  { id: 'sp_bobsleigh', label: 'Bobsleigh', aliases: ['Bobsled'], olympic: true, tags: ['invierno', 'equipo'], baseFamiliarity: 4, familyFriendly: true },
  { id: 'sp_biatlon', label: 'Biatlón', aliases: ['Biatlon'], olympic: true, tags: ['invierno', 'individual'], baseFamiliarity: 4, familyFriendly: true },
  { id: 'sp_luge', label: 'Luge', aliases: [], olympic: true, tags: ['invierno', 'individual'], baseFamiliarity: 5, familyFriendly: true },
  { id: 'sp_skeleton', label: 'Skeleton', aliases: [], olympic: true, tags: ['invierno', 'individual'], baseFamiliarity: 5, familyFriendly: true },
  { id: 'sp_esqui_comb', label: 'Combinada nórdica', aliases: ['Combinada nordica'], olympic: true, tags: ['invierno', 'individual'], baseFamiliarity: 6, familyFriendly: true },
  { id: 'sp_boxeo', label: 'Boxeo', aliases: [], olympic: true, tags: ['combate', 'individual', 'interior'], baseFamiliarity: 1, familyFriendly: true },
  { id: 'sp_judo', label: 'Judo', aliases: [], olympic: true, tags: ['combate', 'individual', 'interior'], baseFamiliarity: 2, familyFriendly: true },
  { id: 'sp_taekwondo', label: 'Taekwondo', aliases: [], olympic: true, tags: ['combate', 'individual', 'interior'], baseFamiliarity: 2, familyFriendly: true },
  { id: 'sp_esgrima', label: 'Esgrima', aliases: [], olympic: true, tags: ['combate', 'individual', 'interior'], baseFamiliarity: 3, familyFriendly: true },
  { id: 'sp_lucha', label: 'Lucha libre', aliases: ['Lucha olímpica', 'Lucha'], olympic: true, tags: ['combate', 'individual', 'interior'], baseFamiliarity: 3, familyFriendly: true },
  { id: 'sp_karate', label: 'Karate', aliases: ['Kárate'], olympic: false, tags: ['combate', 'individual', 'interior'], baseFamiliarity: 2, familyFriendly: true },
  { id: 'sp_kendo', label: 'Kendo', aliases: [], olympic: false, tags: ['combate', 'individual', 'interior'], baseFamiliarity: 5, familyFriendly: true },
  { id: 'sp_capoeira', label: 'Capoeira', aliases: [], olympic: false, tags: ['combate', 'individual'], baseFamiliarity: 4, familyFriendly: true },
  { id: 'sp_savate', label: 'Savate', aliases: ['Boxeo francés'], olympic: false, tags: ['combate', 'individual', 'interior'], baseFamiliarity: 6, familyFriendly: true },
  { id: 'sp_atletismo', label: 'Atletismo', aliases: [], olympic: true, tags: ['individual'], baseFamiliarity: 1, familyFriendly: true },
  { id: 'sp_ciclismo', label: 'Ciclismo', aliases: [], olympic: true, tags: ['individual'], baseFamiliarity: 1, familyFriendly: true },
  { id: 'sp_gimnasia', label: 'Gimnasia artística', aliases: ['Gimnasia'], olympic: true, tags: ['individual', 'interior'], baseFamiliarity: 2, familyFriendly: true },
  { id: 'sp_escalada', label: 'Escalada deportiva', aliases: ['Escalada'], olympic: true, tags: ['individual'], baseFamiliarity: 3, familyFriendly: true },
  { id: 'sp_tiroarco', label: 'Tiro con arco', aliases: ['Arquería'], olympic: true, tags: ['individual'], baseFamiliarity: 3, familyFriendly: true },
  { id: 'sp_sepaktakraw', label: 'Sepak takraw', aliases: [], olympic: false, tags: ['pelota', 'equipo'], baseFamiliarity: 6, familyFriendly: true },
  { id: 'sp_korfbal', label: 'Korfbal', aliases: ['Korfball'], olympic: false, tags: ['pelota', 'equipo', 'interior'], baseFamiliarity: 6, familyFriendly: true },
  { id: 'sp_fronton', label: 'Frontón', aliases: ['Fronton', 'Pelota vasca', 'Pelota mano', 'Cesta punta', 'Frontenis', 'Paleta goma', 'Pelota valenciana'], olympic: false, tags: ['pelota', 'individual', 'interior'], baseFamiliarity: 3, familyFriendly: true },
  { id: 'sp_triatlon', label: 'Triatlón', aliases: ['Triatlon'], olympic: true, tags: ['agua', 'individual'], baseFamiliarity: 2, familyFriendly: true },
  { id: 'sp_halterofilia', label: 'Halterofilia', aliases: ['Levantamiento de pesas'], olympic: true, tags: ['individual', 'interior'], baseFamiliarity: 3, familyFriendly: true },
  { id: 'sp_ajedrez', label: 'Ajedrez', aliases: [], olympic: false, tags: ['individual', 'interior'], baseFamiliarity: 1, familyFriendly: true },
  { id: 'sp_billar', label: 'Billar', aliases: ['Snooker', 'Pool'], olympic: false, tags: ['pelota', 'individual', 'interior'], baseFamiliarity: 2, familyFriendly: true },
  { id: 'sp_dardos', label: 'Dardos', aliases: [], olympic: false, tags: ['individual', 'interior'], baseFamiliarity: 2, familyFriendly: true },
  { id: 'sp_bolos', label: 'Bolos', aliases: ['Bowling'], olympic: false, tags: ['pelota', 'individual', 'interior'], baseFamiliarity: 2, familyFriendly: true },
  { id: 'sp_skate', label: 'Skateboarding', aliases: ['Skate', 'Monopatín'], olympic: true, tags: ['individual'], baseFamiliarity: 2, familyFriendly: true },
  { id: 'sp_parkour', label: 'Parkour', aliases: [], olympic: false, tags: ['individual'], baseFamiliarity: 3, familyFriendly: true },
  { id: 'sp_hipica', label: 'Hípica', aliases: ['Equitación', 'Equitacion'], olympic: true, tags: ['individual'], baseFamiliarity: 3, familyFriendly: true },
  { id: 'sp_pentatlon', label: 'Pentatlón moderno', aliases: ['Pentatlón', 'Pentatlon'], olympic: true, tags: ['individual'], baseFamiliarity: 5, familyFriendly: true },
  { id: 'sp_motociclismo', label: 'Motociclismo', aliases: ['MotoGP'], olympic: false, tags: ['individual'], baseFamiliarity: 2, familyFriendly: true },
  { id: 'sp_automovilismo', label: 'Fórmula 1', aliases: ['Formula 1', 'F1', 'Automovilismo'], olympic: false, tags: ['individual'], baseFamiliarity: 1, familyFriendly: true },
  { id: 'sp_tiro_olimpico', label: 'Tiro olímpico', aliases: ['Tiro deportivo'], olympic: true, tags: ['individual'], baseFamiliarity: 4, familyFriendly: true },
  { id: 'sp_petanca', label: 'Petanca', aliases: [], olympic: false, tags: ['pelota', 'individual'], baseFamiliarity: 3, familyFriendly: true },
  { id: 'sp_marcha', label: 'Marcha atlética', aliases: ['Marcha'], olympic: true, tags: ['individual'], baseFamiliarity: 4, familyFriendly: true },
];

export const TECH_ITEMS: TechEntry[] = [
  { id: 't_movil', label: 'Teléfono móvil', aliases: ['Móvil', 'Movil', 'Celular', 'Smartphone', 'Teléfono inteligente'], kind: 'dispositivo', baseFamiliarity: 1, familyFriendly: true },
  { id: 't_ordenador', label: 'Ordenador', aliases: ['Computadora', 'Computador', 'PC', 'Portátil', 'Laptop'], kind: 'dispositivo', baseFamiliarity: 1, familyFriendly: true },
  { id: 't_tablet', label: 'Tableta', aliases: ['Tablet', 'iPad'], kind: 'dispositivo', baseFamiliarity: 1, familyFriendly: true },
  { id: 't_tv', label: 'Televisor', aliases: ['Televisión', 'Television', 'TV', 'Tele'], kind: 'dispositivo', baseFamiliarity: 1, familyFriendly: true },
  { id: 't_auriculares', label: 'Auriculares', aliases: ['Cascos', 'Audífonos', 'Audifonos'], kind: 'dispositivo', baseFamiliarity: 1, familyFriendly: true },
  { id: 't_raton', label: 'Ratón', aliases: ['Mouse', 'Ratón de ordenador'], kind: 'dispositivo', baseFamiliarity: 2, familyFriendly: true },
  { id: 't_teclado', label: 'Teclado', aliases: ['Keyboard'], kind: 'dispositivo', baseFamiliarity: 2, familyFriendly: true },
  { id: 't_impresora', label: 'Impresora', aliases: [], kind: 'dispositivo', baseFamiliarity: 2, familyFriendly: true },
  { id: 't_router', label: 'Rúter', aliases: ['Router', 'Enrutador'], kind: 'dispositivo', baseFamiliarity: 2, familyFriendly: true },
  { id: 't_smartwatch', label: 'Reloj inteligente', aliases: ['Smartwatch'], kind: 'dispositivo', baseFamiliarity: 2, familyFriendly: true },
  { id: 't_camara', label: 'Cámara digital', aliases: ['Cámara', 'Camara'], kind: 'dispositivo', baseFamiliarity: 2, familyFriendly: true },
  { id: 't_dron', label: 'Dron', aliases: ['Drone'], kind: 'dispositivo', baseFamiliarity: 3, familyFriendly: true },
  { id: 't_usb', label: 'Memoria USB', aliases: ['Pendrive', 'USB', 'Llave USB'], kind: 'dispositivo', baseFamiliarity: 2, familyFriendly: true },
  { id: 't_altavoz', label: 'Altavoz Bluetooth', aliases: ['Altavoz', 'Bocina', 'Parlante'], kind: 'dispositivo', baseFamiliarity: 2, familyFriendly: true },
  { id: 't_consola', label: 'Videoconsola', aliases: ['Consola'], kind: 'dispositivo', baseFamiliarity: 2, familyFriendly: true },
  { id: 't_ereader', label: 'Lector de libros electrónicos', aliases: ['E-reader', 'Kindle'], kind: 'dispositivo', baseFamiliarity: 3, familyFriendly: true },
  { id: 't_proyector', label: 'Proyector', aliases: [], kind: 'dispositivo', baseFamiliarity: 3, familyFriendly: true },
  { id: 't_raspberry', label: 'Raspberry Pi', aliases: [], kind: 'dispositivo', baseFamiliarity: 5, familyFriendly: true },
  { id: 't_osciloscopio', label: 'Osciloscopio', aliases: [], kind: 'dispositivo', baseFamiliarity: 5, familyFriendly: true },
  { id: 't_espectrometro', label: 'Espectrómetro', aliases: ['Espectrometro'], kind: 'dispositivo', baseFamiliarity: 6, familyFriendly: true },

  { id: 't_imprenta', label: 'Imprenta', aliases: [], kind: 'invento', baseFamiliarity: 2, familyFriendly: true },
  { id: 't_rueda', label: 'Rueda', aliases: ['La rueda'], kind: 'invento', baseFamiliarity: 1, familyFriendly: true },
  { id: 't_bombilla', label: 'Bombilla', aliases: ['Foco', 'Lámpara incandescente'], kind: 'invento', baseFamiliarity: 1, familyFriendly: true },
  { id: 't_telefono', label: 'Teléfono', aliases: ['Telefono'], kind: 'invento', baseFamiliarity: 1, familyFriendly: true },
  { id: 't_internet', label: 'Internet', aliases: [], kind: 'invento', baseFamiliarity: 1, familyFriendly: true },
  { id: 't_radio', label: 'Radio', aliases: [], kind: 'invento', baseFamiliarity: 1, familyFriendly: true },
  { id: 't_brujula', label: 'Brújula', aliases: ['Brujula'], kind: 'invento', baseFamiliarity: 2, familyFriendly: true },
  { id: 't_telescopio', label: 'Telescopio', aliases: [], kind: 'invento', baseFamiliarity: 2, familyFriendly: true },
  { id: 't_microscopio', label: 'Microscopio', aliases: [], kind: 'invento', baseFamiliarity: 2, familyFriendly: true },
  { id: 't_gps', label: 'GPS', aliases: [], kind: 'invento', baseFamiliarity: 2, familyFriendly: true },
  { id: 't_codigo_qr', label: 'Código QR', aliases: ['QR'], kind: 'invento', baseFamiliarity: 3, familyFriendly: true },
  { id: 't_penicilina', label: 'Penicilina', aliases: [], kind: 'invento', baseFamiliarity: 3, familyFriendly: true },
  { id: 't_radar', label: 'Radar', aliases: [], kind: 'invento', baseFamiliarity: 3, familyFriendly: true },
  { id: 't_transistor', label: 'Transistor', aliases: [], kind: 'invento', baseFamiliarity: 4, familyFriendly: true },
  { id: 't_fibra', label: 'Fibra óptica', aliases: ['Fibra optica'], kind: 'invento', baseFamiliarity: 4, familyFriendly: true },
  { id: 't_bateria', label: 'Pila eléctrica', aliases: ['Batería', 'Pila'], kind: 'invento', baseFamiliarity: 2, familyFriendly: true },
  { id: 't_cremallera', label: 'Cremallera', aliases: ['Cierre', 'Zipper'], kind: 'invento', baseFamiliarity: 3, familyFriendly: true },
  { id: 't_velcro', label: 'Velcro', aliases: [], kind: 'invento', baseFamiliarity: 4, familyFriendly: true },
  { id: 't_seismografo', label: 'Sismógrafo', aliases: ['Sismografo'], kind: 'invento', baseFamiliarity: 5, familyFriendly: true },
  { id: 't_astrolabio', label: 'Astrolabio', aliases: [], kind: 'invento', baseFamiliarity: 6, familyFriendly: true },

  { id: 't_wifi', label: 'Wi-Fi', aliases: ['WiFi', 'Wifi'], kind: 'concepto-digital', baseFamiliarity: 1, familyFriendly: true },
  { id: 't_bluetooth', label: 'Bluetooth', aliases: [], kind: 'concepto-digital', baseFamiliarity: 1, familyFriendly: true },
  { id: 't_nube', label: 'Computación en la nube', aliases: ['La nube', 'Cloud'], kind: 'concepto-digital', baseFamiliarity: 2, familyFriendly: true },
  { id: 't_algoritmo', label: 'Algoritmo', aliases: [], kind: 'concepto-digital', baseFamiliarity: 2, familyFriendly: true },
  { id: 't_pixel', label: 'Píxel', aliases: ['Pixel'], kind: 'concepto-digital', baseFamiliarity: 2, familyFriendly: true },
  { id: 't_cookie', label: 'Cookie', aliases: ['Galleta digital'], kind: 'concepto-digital', baseFamiliarity: 3, familyFriendly: true },
  { id: 't_firewall', label: 'Cortafuegos', aliases: ['Firewall'], kind: 'concepto-digital', baseFamiliarity: 3, familyFriendly: true },
  { id: 't_captcha', label: 'CAPTCHA', aliases: ['Captcha'], kind: 'concepto-digital', baseFamiliarity: 4, familyFriendly: true },
  { id: 't_api', label: 'API', aliases: [], kind: 'concepto-digital', baseFamiliarity: 4, familyFriendly: true },
  { id: 't_latency', label: 'Latencia', aliases: ['Ping'], kind: 'concepto-digital', baseFamiliarity: 4, familyFriendly: true },
  { id: 't_hash', label: 'Función hash', aliases: ['Hash'], kind: 'concepto-digital', baseFamiliarity: 5, familyFriendly: true },
  { id: 't_heuristica', label: 'Heurística', aliases: ['Heuristica'], kind: 'concepto-digital', baseFamiliarity: 6, familyFriendly: true },
];

export const FOODS: FoodEntry[] = [
  // Frutas (con sinónimos España/LatAm)
  { id: 'f_manzana', label: 'Manzana', aliases: [], kind: 'fruta', origin: 'global', flavor: 'dulce', baseFamiliarity: 1, familyFriendly: true },
  { id: 'f_platano', label: 'Plátano', aliases: ['Banana', 'Banano', 'Platano', 'Cambur', 'Guineo'], kind: 'fruta', origin: 'global', flavor: 'dulce', baseFamiliarity: 1, familyFriendly: true },
  { id: 'f_naranja', label: 'Naranja', aliases: [], kind: 'fruta', origin: 'global', flavor: 'dulce', baseFamiliarity: 1, familyFriendly: true },
  { id: 'f_fresa', label: 'Fresa', aliases: ['Frutilla'], kind: 'fruta', origin: 'global', flavor: 'dulce', baseFamiliarity: 1, familyFriendly: true },
  { id: 'f_melocoton', label: 'Melocotón', aliases: ['Durazno', 'Melocoton'], kind: 'fruta', origin: 'global', flavor: 'dulce', baseFamiliarity: 2, familyFriendly: true },
  { id: 'f_sandia', label: 'Sandía', aliases: ['Sandia', 'Patilla'], kind: 'fruta', origin: 'africa', flavor: 'dulce', baseFamiliarity: 1, familyFriendly: true },
  { id: 'f_melon', label: 'Melón', aliases: ['Melon'], kind: 'fruta', origin: 'global', flavor: 'dulce', baseFamiliarity: 1, familyFriendly: true },
  { id: 'f_uva', label: 'Uva', aliases: ['Uvas'], kind: 'fruta', origin: 'mediterraneo', flavor: 'dulce', baseFamiliarity: 1, familyFriendly: true },
  { id: 'f_pina', label: 'Piña', aliases: ['Ananá', 'Anana', 'Pina'], kind: 'fruta', origin: 'america', flavor: 'dulce', baseFamiliarity: 1, familyFriendly: true },
  { id: 'f_mango', label: 'Mango', aliases: [], kind: 'fruta', origin: 'asia', flavor: 'dulce', baseFamiliarity: 1, familyFriendly: true },
  { id: 'f_aguacate', label: 'Aguacate', aliases: ['Palta'], kind: 'fruta', origin: 'america', flavor: 'salado', baseFamiliarity: 1, familyFriendly: true },
  { id: 'f_kiwi', label: 'Kiwi', aliases: [], kind: 'fruta', origin: 'asia', flavor: 'dulce', baseFamiliarity: 2, familyFriendly: true },
  { id: 'f_cereza', label: 'Cereza', aliases: [], kind: 'fruta', origin: 'europa', flavor: 'dulce', baseFamiliarity: 2, familyFriendly: true },
  { id: 'f_frambuesa', label: 'Frambuesa', aliases: [], kind: 'fruta', origin: 'europa', flavor: 'dulce', baseFamiliarity: 2, familyFriendly: true },
  { id: 'f_arandano', label: 'Arándano', aliases: ['Arandano'], kind: 'fruta', origin: 'america', flavor: 'dulce', baseFamiliarity: 2, familyFriendly: true },
  { id: 'f_papaya', label: 'Papaya', aliases: ['Lechosa'], kind: 'fruta', origin: 'america', flavor: 'dulce', baseFamiliarity: 2, familyFriendly: true },
  { id: 'f_maracuya', label: 'Maracuyá', aliases: ['Maracuya', 'Fruta de la pasión', 'Parchita'], kind: 'fruta', origin: 'america', flavor: 'dulce', baseFamiliarity: 3, familyFriendly: true },
  { id: 'f_granada', label: 'Granada', aliases: [], kind: 'fruta', origin: 'mediterraneo', flavor: 'dulce', baseFamiliarity: 3, familyFriendly: true },
  { id: 'f_higo', label: 'Higo', aliases: ['Breva'], kind: 'fruta', origin: 'mediterraneo', flavor: 'dulce', baseFamiliarity: 3, familyFriendly: true },
  { id: 'f_litchi', label: 'Lichi', aliases: ['Litchi'], kind: 'fruta', origin: 'asia', flavor: 'dulce', baseFamiliarity: 4, familyFriendly: true },
  { id: 'f_guayaba', label: 'Guayaba', aliases: [], kind: 'fruta', origin: 'america', flavor: 'dulce', baseFamiliarity: 3, familyFriendly: true },
  { id: 'f_chirimoya', label: 'Chirimoya', aliases: ['Chirimoyo'], kind: 'fruta', origin: 'america', flavor: 'dulce', baseFamiliarity: 4, familyFriendly: true },
  { id: 'f_pitahaya', label: 'Pitahaya', aliases: ['Fruta del dragón', 'Pitaya'], kind: 'fruta', origin: 'america', flavor: 'dulce', baseFamiliarity: 4, familyFriendly: true },
  { id: 'f_carambola', label: 'Carambola', aliases: ['Fruta estrella'], kind: 'fruta', origin: 'asia', flavor: 'dulce', baseFamiliarity: 5, familyFriendly: true },
  { id: 'f_durian', label: 'Durián', aliases: ['Durian'], kind: 'fruta', origin: 'asia', flavor: 'dulce', baseFamiliarity: 5, familyFriendly: true },
  { id: 'f_mangostan', label: 'Mangostán', aliases: ['Mangostan'], kind: 'fruta', origin: 'asia', flavor: 'dulce', baseFamiliarity: 5, familyFriendly: true },
  { id: 'f_rambutan', label: 'Rambután', aliases: ['Rambutan'], kind: 'fruta', origin: 'asia', flavor: 'dulce', baseFamiliarity: 5, familyFriendly: true },
  { id: 'f_feijoa', label: 'Feijoa', aliases: [], kind: 'fruta', origin: 'america', flavor: 'dulce', baseFamiliarity: 6, familyFriendly: true },
  { id: 'f_salak', label: 'Salak', aliases: ['Fruta serpiente'], kind: 'fruta', origin: 'asia', flavor: 'dulce', baseFamiliarity: 6, familyFriendly: true },

  // Verduras
  { id: 'f_patata', label: 'Patata', aliases: ['Papa'], kind: 'verdura', origin: 'america', flavor: 'neutro', baseFamiliarity: 1, familyFriendly: true },
  { id: 'f_tomate', label: 'Tomate', aliases: ['Jitomate'], kind: 'verdura', origin: 'america', flavor: 'salado', baseFamiliarity: 1, familyFriendly: true },
  { id: 'f_maiz', label: 'Maíz', aliases: ['Elote', 'Choclo', 'Maiz'], kind: 'verdura', origin: 'america', flavor: 'dulce', baseFamiliarity: 1, familyFriendly: true },
  { id: 'f_calabaza', label: 'Calabaza', aliases: ['Auyama', 'Zapallo'], kind: 'verdura', origin: 'america', flavor: 'dulce', baseFamiliarity: 2, familyFriendly: true },
  { id: 'f_zanahoria', label: 'Zanahoria', aliases: [], kind: 'verdura', origin: 'global', flavor: 'dulce', baseFamiliarity: 1, familyFriendly: true },
  { id: 'f_cebolla', label: 'Cebolla', aliases: [], kind: 'verdura', origin: 'global', flavor: 'salado', baseFamiliarity: 1, familyFriendly: true },
  { id: 'f_brocoli', label: 'Brócoli', aliases: ['Brocoli', 'Brécol'], kind: 'verdura', origin: 'mediterraneo', flavor: 'neutro', baseFamiliarity: 1, familyFriendly: true },
  { id: 'f_alcachofa', label: 'Alcachofa', aliases: ['Alcaucil'], kind: 'verdura', origin: 'mediterraneo', flavor: 'neutro', baseFamiliarity: 3, familyFriendly: true },
  { id: 'f_berenjena', label: 'Berenjena', aliases: [], kind: 'verdura', origin: 'asia', flavor: 'neutro', baseFamiliarity: 2, familyFriendly: true },
  { id: 'f_chayote', label: 'Chayote', aliases: ['Chayota'], kind: 'verdura', origin: 'america', flavor: 'neutro', baseFamiliarity: 5, familyFriendly: true },
  { id: 'f_colinabo', label: 'Colinabo', aliases: [], kind: 'verdura', origin: 'europa', flavor: 'neutro', baseFamiliarity: 6, familyFriendly: true },

  // Platos del mundo
  { id: 'f_paella', label: 'Paella', aliases: [], kind: 'plato', origin: 'europa', flavor: 'salado', baseFamiliarity: 1, familyFriendly: true },
  { id: 'f_pizza', label: 'Pizza', aliases: [], kind: 'plato', origin: 'europa', flavor: 'salado', baseFamiliarity: 1, familyFriendly: true },
  { id: 'f_pasta', label: 'Espaguetis', aliases: ['Pasta', 'Spaghetti'], kind: 'plato', origin: 'europa', flavor: 'salado', baseFamiliarity: 1, familyFriendly: true },
  { id: 'f_lasa', label: 'Lasaña', aliases: ['Lasagna', 'Lasana'], kind: 'plato', origin: 'europa', flavor: 'salado', baseFamiliarity: 1, familyFriendly: true },
  { id: 'f_tortilla', label: 'Tortilla de patatas', aliases: ['Tortilla española'], kind: 'plato', origin: 'europa', flavor: 'salado', baseFamiliarity: 1, familyFriendly: true },
  { id: 'f_gazpacho', label: 'Gazpacho', aliases: [], kind: 'plato', origin: 'europa', flavor: 'salado', baseFamiliarity: 2, familyFriendly: true },
  { id: 'f_croissant', label: 'Cruasán', aliases: ['Croissant'], kind: 'plato', origin: 'europa', flavor: 'dulce', baseFamiliarity: 2, familyFriendly: true },
  { id: 'f_ratat', label: 'Ratatouille', aliases: [], kind: 'plato', origin: 'europa', flavor: 'salado', baseFamiliarity: 3, familyFriendly: true },
  { id: 'f_musaka', label: 'Musaka', aliases: ['Moussaka'], kind: 'plato', origin: 'europa', flavor: 'salado', baseFamiliarity: 4, familyFriendly: true },
  { id: 'f_gulash', label: 'Gulasch', aliases: ['Gulash'], kind: 'plato', origin: 'europa', flavor: 'salado', baseFamiliarity: 4, familyFriendly: true },
  { id: 'f_fondue', label: 'Fondue', aliases: [], kind: 'plato', origin: 'europa', flavor: 'salado', baseFamiliarity: 3, familyFriendly: true },
  { id: 'f_pierogi', label: 'Pierogi', aliases: [], kind: 'plato', origin: 'europa', flavor: 'salado', baseFamiliarity: 5, familyFriendly: true },
  { id: 'f_poutine', label: 'Poutine', aliases: [], kind: 'plato', origin: 'america', flavor: 'salado', baseFamiliarity: 4, familyFriendly: true },
  { id: 'f_cepelinai', label: 'Cepelinai', aliases: [], kind: 'plato', origin: 'europa', flavor: 'salado', baseFamiliarity: 6, familyFriendly: true },

  { id: 'f_tacos', label: 'Tacos', aliases: ['Taco'], kind: 'plato', origin: 'america', flavor: 'salado', baseFamiliarity: 1, familyFriendly: true },
  { id: 'f_arepa', label: 'Arepa', aliases: ['Arepas'], kind: 'plato', origin: 'america', flavor: 'salado', baseFamiliarity: 2, familyFriendly: true },
  { id: 'f_ceviche', label: 'Ceviche', aliases: ['Cebiche'], kind: 'plato', origin: 'america', flavor: 'salado', baseFamiliarity: 2, familyFriendly: true },
  { id: 'f_empanada', label: 'Empanada', aliases: ['Empanadas'], kind: 'plato', origin: 'america', flavor: 'salado', baseFamiliarity: 1, familyFriendly: true },
  { id: 'f_feijoada', label: 'Feijoada', aliases: [], kind: 'plato', origin: 'america', flavor: 'salado', baseFamiliarity: 4, familyFriendly: true },
  { id: 'f_pupusa', label: 'Pupusa', aliases: ['Pupusas'], kind: 'plato', origin: 'america', flavor: 'salado', baseFamiliarity: 4, familyFriendly: true },
  { id: 'f_pozole', label: 'Pozole', aliases: [], kind: 'plato', origin: 'america', flavor: 'salado', baseFamiliarity: 3, familyFriendly: true },
  { id: 'f_tamal', label: 'Tamal', aliases: ['Tamales', 'Hallaca'], kind: 'plato', origin: 'america', flavor: 'salado', baseFamiliarity: 2, familyFriendly: true },
  { id: 'f_locro', label: 'Locro', aliases: [], kind: 'plato', origin: 'america', flavor: 'salado', baseFamiliarity: 5, familyFriendly: true },
  { id: 'f_moqueca', label: 'Moqueca', aliases: [], kind: 'plato', origin: 'america', flavor: 'salado', baseFamiliarity: 6, familyFriendly: true },

  { id: 'f_sushi', label: 'Sushi', aliases: [], kind: 'plato', origin: 'asia', flavor: 'salado', baseFamiliarity: 1, familyFriendly: true },
  { id: 'f_ramen', label: 'Ramen', aliases: [], kind: 'plato', origin: 'asia', flavor: 'salado', baseFamiliarity: 1, familyFriendly: true },
  { id: 'f_padthai', label: 'Pad Thai', aliases: [], kind: 'plato', origin: 'asia', flavor: 'salado', baseFamiliarity: 2, familyFriendly: true },
  { id: 'f_curry', label: 'Curry', aliases: [], kind: 'plato', origin: 'asia', flavor: 'picante', baseFamiliarity: 1, familyFriendly: true },
  { id: 'f_kimchi', label: 'Kimchi', aliases: [], kind: 'plato', origin: 'asia', flavor: 'picante', baseFamiliarity: 3, familyFriendly: true },
  { id: 'f_bibimbap', label: 'Bibimbap', aliases: [], kind: 'plato', origin: 'asia', flavor: 'salado', baseFamiliarity: 4, familyFriendly: true },
  { id: 'f_pho', label: 'Pho', aliases: ['Phở'], kind: 'plato', origin: 'asia', flavor: 'salado', baseFamiliarity: 4, familyFriendly: true },
  { id: 'f_gyoza', label: 'Gyoza', aliases: ['Gyozas'], kind: 'plato', origin: 'asia', flavor: 'salado', baseFamiliarity: 3, familyFriendly: true },
  { id: 'f_dimsum', label: 'Dim sum', aliases: [], kind: 'plato', origin: 'asia', flavor: 'salado', baseFamiliarity: 4, familyFriendly: true },
  { id: 'f_rendang', label: 'Rendang', aliases: [], kind: 'plato', origin: 'asia', flavor: 'picante', baseFamiliarity: 5, familyFriendly: true },
  { id: 'f_khachapuri', label: 'Khachapuri', aliases: [], kind: 'plato', origin: 'asia', flavor: 'salado', baseFamiliarity: 5, familyFriendly: true },
  { id: 'f_okonomiyaki', label: 'Okonomiyaki', aliases: [], kind: 'plato', origin: 'asia', flavor: 'salado', baseFamiliarity: 5, familyFriendly: true },
  { id: 'f_laksa', label: 'Laksa', aliases: [], kind: 'plato', origin: 'asia', flavor: 'picante', baseFamiliarity: 6, familyFriendly: true },
];

export const CULTURE_LANGUAGES: CultureLanguageEntry[] = [
  { id: 'l_es', label: 'Español', aliases: ['Castellano'], region: 'europa', baseFamiliarity: 1, familyFriendly: true },
  { id: 'l_en', label: 'Inglés', aliases: ['Ingles'], region: 'europa', baseFamiliarity: 1, familyFriendly: true },
  { id: 'l_fr', label: 'Francés', aliases: ['Frances'], region: 'europa', baseFamiliarity: 1, familyFriendly: true },
  { id: 'l_de', label: 'Alemán', aliases: ['Aleman'], region: 'europa', baseFamiliarity: 1, familyFriendly: true },
  { id: 'l_it', label: 'Italiano', aliases: [], region: 'europa', baseFamiliarity: 1, familyFriendly: true },
  { id: 'l_pt', label: 'Portugués', aliases: ['Portugues'], region: 'europa', baseFamiliarity: 1, familyFriendly: true },
  { id: 'l_ru', label: 'Ruso', aliases: [], region: 'europa', baseFamiliarity: 2, familyFriendly: true },
  { id: 'l_nl', label: 'Neerlandés', aliases: ['Holandés', 'Holandes'], region: 'europa', baseFamiliarity: 3, familyFriendly: true },
  { id: 'l_el', label: 'Griego', aliases: [], region: 'europa', baseFamiliarity: 2, familyFriendly: true },
  { id: 'l_pl', label: 'Polaco', aliases: [], region: 'europa', baseFamiliarity: 3, familyFriendly: true },
  { id: 'l_sv', label: 'Sueco', aliases: [], region: 'europa', baseFamiliarity: 3, familyFriendly: true },
  { id: 'l_fi', label: 'Finés', aliases: ['Finlandés'], region: 'europa', baseFamiliarity: 3, familyFriendly: true },
  { id: 'l_hu', label: 'Húngaro', aliases: ['Hungaro'], region: 'europa', baseFamiliarity: 4, familyFriendly: true },
  { id: 'l_eu', label: 'Euskera', aliases: ['Vasco'], region: 'europa', baseFamiliarity: 3, familyFriendly: true },
  { id: 'l_ca', label: 'Catalán', aliases: ['Catalan'], region: 'europa', baseFamiliarity: 2, familyFriendly: true },
  { id: 'l_is', label: 'Islandés', aliases: ['Islandes'], region: 'europa', baseFamiliarity: 4, familyFriendly: true },
  { id: 'l_cy', label: 'Galés', aliases: ['Gales'], region: 'europa', baseFamiliarity: 5, familyFriendly: true },
  { id: 'l_et', label: 'Estonio', aliases: [], region: 'europa', baseFamiliarity: 5, familyFriendly: true },
  { id: 'l_mt', label: 'Maltés', aliases: ['Maltes'], region: 'europa', baseFamiliarity: 5, familyFriendly: true },
  { id: 'l_rm', label: 'Romanche', aliases: [], region: 'europa', baseFamiliarity: 6, familyFriendly: true },

  { id: 'l_zh', label: 'Chino mandarín', aliases: ['Chino', 'Mandarín'], region: 'asia', baseFamiliarity: 1, familyFriendly: true },
  { id: 'l_ja', label: 'Japonés', aliases: ['Japones'], region: 'asia', baseFamiliarity: 1, familyFriendly: true },
  { id: 'l_ko', label: 'Coreano', aliases: [], region: 'asia', baseFamiliarity: 1, familyFriendly: true },
  { id: 'l_hi', label: 'Hindi', aliases: ['Indio'], region: 'asia', baseFamiliarity: 2, familyFriendly: true },
  { id: 'l_ar', label: 'Árabe', aliases: ['Arabe'], region: 'asia', baseFamiliarity: 1, familyFriendly: true },
  { id: 'l_tr', label: 'Turco', aliases: [], region: 'asia', baseFamiliarity: 2, familyFriendly: true },
  { id: 'l_th', label: 'Tailandés', aliases: ['Tailandes'], region: 'asia', baseFamiliarity: 3, familyFriendly: true },
  { id: 'l_vi', label: 'Vietnamita', aliases: [], region: 'asia', baseFamiliarity: 3, familyFriendly: true },
  { id: 'l_he', label: 'Hebreo', aliases: [], region: 'asia', baseFamiliarity: 3, familyFriendly: true },
  { id: 'l_fa', label: 'Persa', aliases: ['Farsi'], region: 'asia', baseFamiliarity: 3, familyFriendly: true },
  { id: 'l_id', label: 'Indonesio', aliases: [], region: 'asia', baseFamiliarity: 4, familyFriendly: true },
  { id: 'l_tl', label: 'Tagalo', aliases: ['Filipino'], region: 'asia', baseFamiliarity: 4, familyFriendly: true },
  { id: 'l_ta', label: 'Tamil', aliases: [], region: 'asia', baseFamiliarity: 5, familyFriendly: true },
  { id: 'l_mn', label: 'Mongol', aliases: [], region: 'asia', baseFamiliarity: 5, familyFriendly: true },
  { id: 'l_dz', label: 'Dzongkha', aliases: [], region: 'asia', baseFamiliarity: 6, familyFriendly: true },
];

export const LANDMARKS: LandmarkEntry[] = [
  { id: 'lm_eiffel', label: 'Torre Eiffel', aliases: [], continent: 'europa', baseFamiliarity: 1, familyFriendly: true },
  { id: 'lm_coliseo', label: 'Coliseo', aliases: ['Coliseo de Roma'], continent: 'europa', baseFamiliarity: 1, familyFriendly: true },
  { id: 'lm_sagrada', label: 'Sagrada Familia', aliases: [], continent: 'europa', baseFamiliarity: 1, familyFriendly: true },
  { id: 'lm_pisa', label: 'Torre de Pisa', aliases: [], continent: 'europa', baseFamiliarity: 1, familyFriendly: true },
  { id: 'lm_bigben', label: 'Big Ben', aliases: ['Torre de Isabel'], continent: 'europa', baseFamiliarity: 1, familyFriendly: true },
  { id: 'lm_acropolis', label: 'Acrópolis de Atenas', aliases: ['Partenón', 'Acrópolis'], continent: 'europa', baseFamiliarity: 2, familyFriendly: true },
  { id: 'lm_alhambra', label: 'La Alhambra', aliases: ['Alhambra'], continent: 'europa', baseFamiliarity: 2, familyFriendly: true },
  { id: 'lm_stonehenge', label: 'Stonehenge', aliases: [], continent: 'europa', baseFamiliarity: 2, familyFriendly: true },
  { id: 'lm_brandeburgo', label: 'Puerta de Brandeburgo', aliases: [], continent: 'europa', baseFamiliarity: 3, familyFriendly: true },
  { id: 'lm_neuschwanstein', label: 'Castillo de Neuschwanstein', aliases: ['Neuschwanstein'], continent: 'europa', baseFamiliarity: 4, familyFriendly: true },
  { id: 'lm_montsmichel', label: 'Monte Saint-Michel', aliases: ['Mont Saint-Michel'], continent: 'europa', baseFamiliarity: 3, familyFriendly: true },
  { id: 'lm_charles', label: 'Puente de Carlos', aliases: [], continent: 'europa', baseFamiliarity: 4, familyFriendly: true },
  { id: 'lm_atomium', label: 'Atomium', aliases: [], continent: 'europa', baseFamiliarity: 4, familyFriendly: true },
  { id: 'lm_meteora', label: 'Monasterios de Meteora', aliases: ['Meteora'], continent: 'europa', baseFamiliarity: 5, familyFriendly: true },
  { id: 'lm_brancusi', label: 'Pena Palace', aliases: ['Palacio da Pena'], continent: 'europa', baseFamiliarity: 5, familyFriendly: true },
  { id: 'lm_skellig', label: 'Skellig Michael', aliases: [], continent: 'europa', baseFamiliarity: 6, familyFriendly: true },

  { id: 'lm_machupicchu', label: 'Machu Picchu', aliases: [], continent: 'america', baseFamiliarity: 1, familyFriendly: true },
  { id: 'lm_libertad', label: 'Estatua de la Libertad', aliases: [], continent: 'america', baseFamiliarity: 1, familyFriendly: true },
  { id: 'lm_cristo', label: 'Cristo Redentor', aliases: [], continent: 'america', baseFamiliarity: 1, familyFriendly: true },
  { id: 'lm_chichen', label: 'Chichén Itzá', aliases: ['Chichen Itza'], continent: 'america', baseFamiliarity: 2, familyFriendly: true },
  { id: 'lm_goldengate', label: 'Puente Golden Gate', aliases: ['Golden Gate'], continent: 'america', baseFamiliarity: 1, familyFriendly: true },
  { id: 'lm_rushmore', label: 'Monte Rushmore', aliases: [], continent: 'america', baseFamiliarity: 2, familyFriendly: true },
  { id: 'lm_moais', label: 'Moáis de la Isla de Pascua', aliases: ['Moáis', 'Rapa Nui'], continent: 'america', baseFamiliarity: 3, familyFriendly: true },
  { id: 'lm_teotihuacan', label: 'Teotihuacán', aliases: ['Teotihuacan'], continent: 'america', baseFamiliarity: 3, familyFriendly: true },
  { id: 'lm_tikal', label: 'Tikal', aliases: [], continent: 'america', baseFamiliarity: 4, familyFriendly: true },
  { id: 'lm_nazca', label: 'Líneas de Nazca', aliases: ['Nazca'], continent: 'america', baseFamiliarity: 3, familyFriendly: true },
  { id: 'lm_obelisco', label: 'Obelisco de Buenos Aires', aliases: ['El Obelisco'], continent: 'america', baseFamiliarity: 3, familyFriendly: true },
  { id: 'lm_iguazu', label: 'Cataratas del Iguazú', aliases: ['Iguazú'], continent: 'america', baseFamiliarity: 2, familyFriendly: true },
  { id: 'lm_uyuni', label: 'Salar de Uyuni', aliases: [], continent: 'america', baseFamiliarity: 3, familyFriendly: true },
  { id: 'lm_chanchan', label: 'Chan Chan', aliases: [], continent: 'america', baseFamiliarity: 5, familyFriendly: true },
  { id: 'lm_kuelap', label: 'Kuélap', aliases: ['Kuelap'], continent: 'america', baseFamiliarity: 6, familyFriendly: true },

  { id: 'lm_muralla', label: 'Gran Muralla China', aliases: ['Muralla China'], continent: 'asia', baseFamiliarity: 1, familyFriendly: true },
  { id: 'lm_tajmahal', label: 'Taj Mahal', aliases: [], continent: 'asia', baseFamiliarity: 1, familyFriendly: true },
  { id: 'lm_petra', label: 'Petra', aliases: [], continent: 'asia', baseFamiliarity: 2, familyFriendly: true },
  { id: 'lm_burj', label: 'Burj Khalifa', aliases: [], continent: 'asia', baseFamiliarity: 1, familyFriendly: true },
  { id: 'lm_angkor', label: 'Angkor Wat', aliases: [], continent: 'asia', baseFamiliarity: 3, familyFriendly: true },
  { id: 'lm_fushimi', label: 'Fushimi Inari', aliases: [], continent: 'asia', baseFamiliarity: 4, familyFriendly: true },
  { id: 'lm_borobudur', label: 'Borobudur', aliases: [], continent: 'asia', baseFamiliarity: 5, familyFriendly: true },
  { id: 'lm_taktsang', label: 'Nido del Tigre', aliases: ['Paro Taktsang'], continent: 'asia', baseFamiliarity: 6, familyFriendly: true },
];

export const MYTH_CREATURES: MythCreatureEntry[] = [
  { id: 'my_minotauro', label: 'Minotauro', aliases: [], mythology: 'griega', baseFamiliarity: 1, familyFriendly: true },
  { id: 'my_pegaso', label: 'Pegaso', aliases: [], mythology: 'griega', baseFamiliarity: 1, familyFriendly: true },
  { id: 'my_medusa', label: 'Medusa', aliases: [], mythology: 'griega', baseFamiliarity: 1, familyFriendly: true },
  { id: 'my_centauro', label: 'Centauro', aliases: [], mythology: 'griega', baseFamiliarity: 1, familyFriendly: true },
  { id: 'my_ciclope', label: 'Cíclope', aliases: ['Ciclope'], mythology: 'griega', baseFamiliarity: 1, familyFriendly: true },
  { id: 'my_cerbero', label: 'Cerbero', aliases: ['Cancerbero'], mythology: 'griega', baseFamiliarity: 2, familyFriendly: true },
  { id: 'my_hidra', label: 'Hidra', aliases: ['Hidra de Lerna'], mythology: 'griega', baseFamiliarity: 2, familyFriendly: true },
  { id: 'my_sirena', label: 'Sirena', aliases: [], mythology: 'griega', baseFamiliarity: 1, familyFriendly: true },
  { id: 'my_grifo', label: 'Grifo', aliases: [], mythology: 'griega', baseFamiliarity: 3, familyFriendly: true },
  { id: 'my_quimera', label: 'Quimera', aliases: [], mythology: 'griega', baseFamiliarity: 3, familyFriendly: true },
  { id: 'my_harpia', label: 'Harpía', aliases: ['Arpía', 'Harpia'], mythology: 'griega', baseFamiliarity: 3, familyFriendly: true },
  { id: 'my_esfinge', label: 'Esfinge', aliases: [], mythology: 'griega', baseFamiliarity: 2, familyFriendly: true },
  { id: 'my_satiro', label: 'Sátiro', aliases: ['Satiro', 'Fauno'], mythology: 'griega', baseFamiliarity: 4, familyFriendly: true },
  { id: 'my_mantícora', label: 'Mantícora', aliases: ['Manticora'], mythology: 'griega', baseFamiliarity: 5, familyFriendly: true },
  { id: 'my_ortro', label: 'Ortro', aliases: [], mythology: 'griega', baseFamiliarity: 6, familyFriendly: true },
  { id: 'my_dragon', label: 'Dragón', aliases: ['Dragon'], mythology: 'global', baseFamiliarity: 1, familyFriendly: true },
  { id: 'my_unicornio', label: 'Unicornio', aliases: [], mythology: 'global', baseFamiliarity: 1, familyFriendly: true },
  { id: 'my_fenix', label: 'Fénix', aliases: ['Fenix', 'Ave fénix'], mythology: 'global', baseFamiliarity: 1, familyFriendly: true },
  { id: 'my_kraken', label: 'Kraken', aliases: [], mythology: 'nordica', baseFamiliarity: 2, familyFriendly: true },
  { id: 'my_fenrir', label: 'Fenrir', aliases: [], mythology: 'nordica', baseFamiliarity: 3, familyFriendly: true },
  { id: 'my_valquiria', label: 'Valquiria', aliases: ['Valkiria'], mythology: 'nordica', baseFamiliarity: 3, familyFriendly: true },
  { id: 'my_kitsune', label: 'Kitsune', aliases: [], mythology: 'japonesa', baseFamiliarity: 3, familyFriendly: true },
  { id: 'my_basilisco', label: 'Basilisco', aliases: [], mythology: 'global', baseFamiliarity: 3, familyFriendly: true },
  { id: 'my_kappa', label: 'Kappa', aliases: [], mythology: 'japonesa', baseFamiliarity: 5, familyFriendly: true },
];

export const EVERYDAY_OBJECTS: EverydayObjectEntry[] = [
  // Cocina
  { id: 'ob_sarten', label: 'Sartén', aliases: ['Sarten'], room: 'cocina', material: 'metal', circular: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'ob_olla', label: 'Olla', aliases: ['Cacerola', 'Cazuela'], room: 'cocina', material: 'metal', circular: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'ob_plato', label: 'Plato', aliases: [], room: 'cocina', material: 'vidrio', circular: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'ob_vaso', label: 'Vaso', aliases: [], room: 'cocina', material: 'vidrio', circular: true, transparent: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'ob_copa', label: 'Copa', aliases: [], room: 'cocina', material: 'vidrio', transparent: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'ob_jarra', label: 'Jarra', aliases: [], room: 'cocina', material: 'vidrio', transparent: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'ob_tenedor', label: 'Tenedor', aliases: [], room: 'cocina', material: 'metal', baseFamiliarity: 1, familyFriendly: true },
  { id: 'ob_cuchara', label: 'Cuchara', aliases: [], room: 'cocina', material: 'metal', baseFamiliarity: 1, familyFriendly: true },
  { id: 'ob_cuchillo', label: 'Cuchillo', aliases: [], room: 'cocina', material: 'metal', baseFamiliarity: 1, familyFriendly: true },
  { id: 'ob_tostadora', label: 'Tostadora', aliases: [], room: 'cocina', material: 'metal', electric: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'ob_microondas', label: 'Microondas', aliases: ['Horno microondas'], room: 'cocina', material: 'metal', electric: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'ob_batidora', label: 'Batidora', aliases: ['Licuadora'], room: 'cocina', material: 'plastico', electric: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'ob_cafetera', label: 'Cafetera', aliases: [], room: 'cocina', material: 'metal', electric: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'ob_nevera', label: 'Nevera', aliases: ['Frigorífico', 'Heladera', 'Refrigerador', 'Refri'], room: 'cocina', material: 'metal', electric: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'ob_colador', label: 'Colador', aliases: [], room: 'cocina', material: 'metal', circular: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'ob_rallador', label: 'Rallador', aliases: [], room: 'cocina', material: 'metal', baseFamiliarity: 3, familyFriendly: true },
  { id: 'ob_sacacorchos', label: 'Sacacorchos', aliases: ['Descorchador'], room: 'cocina', material: 'metal', baseFamiliarity: 3, familyFriendly: true },
  { id: 'ob_mortero', label: 'Mortero', aliases: [], room: 'cocina', material: 'madera', circular: true, baseFamiliarity: 4, familyFriendly: true },
  { id: 'ob_mandolina_coc', label: 'Mandolina de cocina', aliases: ['Mandolina'], room: 'cocina', material: 'metal', baseFamiliarity: 5, familyFriendly: true },
  { id: 'ob_chino', label: 'Colador chino', aliases: ['Chino'], room: 'cocina', material: 'metal', baseFamiliarity: 6, familyFriendly: true },
  { id: 'ob_embudo', label: 'Embudo', aliases: [], room: 'cocina', material: 'plastico', circular: true, baseFamiliarity: 4, familyFriendly: true },
  { id: 'ob_rodillo', label: 'Rodillo de amasar', aliases: ['Rodillo'], room: 'cocina', material: 'madera', baseFamiliarity: 3, familyFriendly: true },
  { id: 'ob_tabla', label: 'Tabla de cortar', aliases: [], room: 'cocina', material: 'madera', baseFamiliarity: 2, familyFriendly: true },
  { id: 'ob_exprimidor', label: 'Exprimidor', aliases: [], room: 'cocina', material: 'plastico', electric: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'ob_olla_expres', label: 'Olla exprés', aliases: ['Olla a presión', 'Olla express', 'Olla rápida'], room: 'cocina', material: 'metal', circular: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'ob_robot_cocina', label: 'Robot de cocina', aliases: ['Thermomix', 'Procesador de alimentos'], room: 'cocina', material: 'plastico', electric: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'ob_rallador', label: 'Rallador', aliases: [], room: 'cocina', material: 'metal', baseFamiliarity: 2, familyFriendly: true },
  { id: 'ob_pelador', label: 'Pelador', aliases: ['Pelapatatas'], room: 'cocina', material: 'metal', baseFamiliarity: 2, familyFriendly: true },
  { id: 'ob_espumadera', label: 'Espumadera', aliases: [], room: 'cocina', material: 'metal', circular: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'ob_cazo', label: 'Cazo', aliases: ['Cucharón'], room: 'cocina', material: 'metal', circular: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'ob_bascula_coc', label: 'Báscula de cocina', aliases: ['Balanza de cocina', 'Peso de cocina'], room: 'cocina', material: 'plastico', electric: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'ob_panificadora', label: 'Panificadora', aliases: ['Máquina de hacer pan'], room: 'cocina', material: 'plastico', electric: true, baseFamiliarity: 5, familyFriendly: true },
  { id: 'ob_gofrera', label: 'Gofrera', aliases: ['Waflera'], room: 'cocina', material: 'metal', electric: true, baseFamiliarity: 4, familyFriendly: true },
  { id: 'ob_sandwichera', label: 'Sandwichera', aliases: [], room: 'cocina', material: 'metal', electric: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'ob_cafetera_italiana', label: 'Cafetera italiana', aliases: ['Moka', 'Cafetera moka'], room: 'cocina', material: 'metal', baseFamiliarity: 3, familyFriendly: true },
  { id: 'ob_prensa_francesa', label: 'Prensa francesa', aliases: ['Cafetera de émbolo'], room: 'cocina', material: 'vidrio', transparent: true, baseFamiliarity: 4, familyFriendly: true },
  { id: 'ob_vaporera', label: 'Vaporera', aliases: [], room: 'cocina', material: 'metal', electric: true, baseFamiliarity: 4, familyFriendly: true },
  { id: 'ob_wok', label: 'Wok', aliases: [], room: 'cocina', material: 'metal', circular: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'ob_tetera', label: 'Tetera', aliases: ['Hervidor de agua'], room: 'cocina', material: 'metal', baseFamiliarity: 2, familyFriendly: true },

  // Oficina / Salón / Dormitorio / Baño
  { id: 'ob_gafas', label: 'Gafas', aliases: ['Lentes', 'Anteojos', 'Espejuelos'], room: 'salon', material: 'vidrio', transparent: true, wearable: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'ob_ventana', label: 'Ventana', aliases: [], room: 'salon', material: 'vidrio', transparent: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'ob_bombilla_ob', label: 'Bombilla', aliases: ['Foco'], room: 'salon', material: 'vidrio', transparent: true, electric: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'ob_lupa', label: 'Lupa', aliases: [], room: 'oficina', material: 'vidrio', circular: true, transparent: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'ob_reloj_pared', label: 'Reloj de pared', aliases: ['Reloj'], room: 'salon', material: 'plastico', circular: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'ob_espejo', label: 'Espejo', aliases: [], room: 'bano', material: 'vidrio', baseFamiliarity: 1, familyFriendly: true },
  { id: 'ob_pecera', label: 'Pecera', aliases: ['Acuario'], room: 'salon', material: 'vidrio', transparent: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'ob_botella', label: 'Botella de cristal', aliases: ['Botella'], room: 'cocina', material: 'vidrio', transparent: true, baseFamiliarity: 1, familyFriendly: true },
  { id: 'ob_tarro', label: 'Tarro de cristal', aliases: ['Frasco', 'Tarro'], room: 'cocina', material: 'vidrio', transparent: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'ob_reloj_arena', label: 'Reloj de arena', aliases: [], room: 'oficina', material: 'vidrio', transparent: true, baseFamiliarity: 4, familyFriendly: true },
  { id: 'ob_probeta', label: 'Probeta', aliases: [], room: 'oficina', material: 'vidrio', transparent: true, baseFamiliarity: 5, familyFriendly: true },
  { id: 'ob_prisma', label: 'Prisma de cristal', aliases: ['Prisma'], room: 'oficina', material: 'vidrio', transparent: true, baseFamiliarity: 6, familyFriendly: true },
  { id: 'ob_boligrafo', label: 'Bolígrafo', aliases: ['Boli', 'Pluma', 'Lapicera', 'Birome', 'Boligrafo'], room: 'oficina', material: 'plastico', baseFamiliarity: 1, familyFriendly: true },
  { id: 'ob_lapiz', label: 'Lápiz', aliases: ['Lapiz'], room: 'oficina', material: 'madera', baseFamiliarity: 1, familyFriendly: true },
  { id: 'ob_cuaderno', label: 'Cuaderno', aliases: ['Libreta'], room: 'oficina', material: 'madera', baseFamiliarity: 1, familyFriendly: true },
  { id: 'ob_grapadora', label: 'Grapadora', aliases: ['Engrapadora', 'Abrochadora'], room: 'oficina', material: 'metal', baseFamiliarity: 2, familyFriendly: true },
  { id: 'ob_tijeras', label: 'Tijeras', aliases: ['Tijera'], room: 'oficina', material: 'metal', baseFamiliarity: 1, familyFriendly: true },
  { id: 'ob_clip', label: 'Clip', aliases: ['Sujetapapeles'], room: 'oficina', material: 'metal', baseFamiliarity: 2, familyFriendly: true },
  { id: 'ob_sacapuntas', label: 'Sacapuntas', aliases: ['Tajador', 'Afilalápices'], room: 'oficina', material: 'plastico', baseFamiliarity: 2, familyFriendly: true },
  { id: 'ob_compas', label: 'Compás', aliases: ['Compas'], room: 'oficina', material: 'metal', baseFamiliarity: 3, familyFriendly: true },
  { id: 'ob_perforadora', label: 'Perforadora', aliases: ['Taladradora de papel'], room: 'oficina', material: 'metal', baseFamiliarity: 4, familyFriendly: true },
  { id: 'ob_abrecartas', label: 'Abrecartas', aliases: [], room: 'oficina', material: 'metal', baseFamiliarity: 5, familyFriendly: true },
  { id: 'ob_pisapapeles', label: 'Pisapapeles', aliases: [], room: 'oficina', material: 'vidrio', transparent: true, baseFamiliarity: 4, familyFriendly: true },
  { id: 'ob_portaminas', label: 'Portaminas', aliases: ['Lapicero'], room: 'oficina', material: 'plastico', baseFamiliarity: 3, familyFriendly: true },
  { id: 'ob_regla', label: 'Regla', aliases: [], room: 'oficina', material: 'plastico', baseFamiliarity: 2, familyFriendly: true },
  { id: 'ob_escalimetro', label: 'Escalímetro', aliases: ['Escalimetro'], room: 'oficina', material: 'plastico', baseFamiliarity: 6, familyFriendly: true },
  { id: 'ob_moneda', label: 'Moneda', aliases: [], room: 'salon', material: 'metal', circular: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'ob_rueda_ob', label: 'Rueda', aliases: ['Llanta'], room: 'salon', material: 'plastico', circular: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'ob_anillo', label: 'Anillo', aliases: ['Sortija'], room: 'dormitorio', material: 'metal', circular: true, wearable: true, baseFamiliarity: 2, familyFriendly: true },
  { id: 'ob_cd', label: 'Disco compacto', aliases: ['CD', 'DVD'], room: 'salon', material: 'plastico', circular: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'ob_boton', label: 'Botón', aliases: ['Boton'], room: 'dormitorio', material: 'plastico', circular: true, baseFamiliarity: 3, familyFriendly: true },
  { id: 'ob_brújula_ob', label: 'Brújula', aliases: ['Brujula'], room: 'oficina', material: 'metal', circular: true, baseFamiliarity: 4, familyFriendly: true },
  { id: 'ob_diapasón', label: 'Diapasón', aliases: ['Diapason'], room: 'salon', material: 'metal', baseFamiliarity: 5, familyFriendly: true },
  { id: 'ob_pandereta_ob', label: 'Pandereta', aliases: [], room: 'salon', material: 'madera', circular: true, baseFamiliarity: 4, familyFriendly: true },
  { id: 'ob_boya', label: 'Salvavidas circular', aliases: ['Flotador', 'Salvavidas'], room: 'salon', material: 'plastico', circular: true, baseFamiliarity: 5, familyFriendly: true },
  { id: 'ob_monoculo', label: 'Monóculo', aliases: ['Monoculo'], room: 'dormitorio', material: 'vidrio', circular: true, transparent: true, wearable: true, baseFamiliarity: 6, familyFriendly: true },
];

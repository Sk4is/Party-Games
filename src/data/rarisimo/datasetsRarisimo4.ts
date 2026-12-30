import type { BaseFamiliarity } from './datasetsGeoBio';

export interface LiteratureWorkEntry {
  id: string;
  label: string;
  aliases: string[];
  origin: 'hispano' | 'anglo' | 'europeo' | 'asiatico';
  genre: 'novela' | 'fantasia' | 'scifi' | 'clasico';
  baseFamiliarity: BaseFamiliarity;
  familyFriendly: boolean;
}

export interface LiteratureAuthorEntry {
  id: string;
  label: string;
  aliases: string[];
  region: 'hispano' | 'anglo' | 'europeo' | 'mundo';
  baseFamiliarity: BaseFamiliarity;
  familyFriendly: boolean;
}

export interface ArtworkEntry {
  id: string;
  label: string;
  aliases: string[];
  medium: 'pintura' | 'escultura';
  region: 'espana' | 'europa' | 'mundo';
  baseFamiliarity: BaseFamiliarity;
  familyFriendly: boolean;
}

export interface MythDeityEntry {
  id: string;
  label: string;
  aliases: string[];
  pantheon: 'griega' | 'romana' | 'nordica' | 'egipcia' | 'otra';
  baseFamiliarity: BaseFamiliarity;
  familyFriendly: boolean;
}

export interface GeoLandformEntry {
  id: string;
  label: string;
  aliases: string[];
  kind: 'montana' | 'volcan' | 'cordillera';
  continent: 'europa' | 'america' | 'asia' | 'africa' | 'oceania';
  baseFamiliarity: BaseFamiliarity;
  familyFriendly: boolean;
}

export interface GeoWaterBodyEntry {
  id: string;
  label: string;
  aliases: string[];
  kind: 'oceano' | 'mar';
  baseFamiliarity: BaseFamiliarity;
  familyFriendly: boolean;
}

export interface GeoIslandEntry {
  id: string;
  label: string;
  aliases: string[];
  region: 'europa' | 'america' | 'asia' | 'africa' | 'oceania';
  baseFamiliarity: BaseFamiliarity;
  familyFriendly: boolean;
}

export interface PlantTreeEntry {
  id: string;
  label: string;
  aliases: string[];
  kind: 'arbol' | 'flor' | 'planta';
  baseFamiliarity: BaseFamiliarity;
  familyFriendly: boolean;
}

export const LITERATURE_WORKS: LiteratureWorkEntry[] = [
  { id: 'lit_quijote', label: 'Don Quijote de la Mancha', aliases: ['El Quijote', 'Don Quijote'], origin: 'hispano', genre: 'clasico', baseFamiliarity: 1, familyFriendly: true },
  { id: 'lit_cien_anos', label: 'Cien años de soledad', aliases: [], origin: 'hispano', genre: 'novela', baseFamiliarity: 1, familyFriendly: true },
  { id: 'lit_principito', label: 'El principito', aliases: ['Le Petit Prince', 'The Little Prince'], origin: 'europeo', genre: 'clasico', baseFamiliarity: 1, familyFriendly: true },
  { id: 'lit_hp', label: 'Harry Potter y la piedra filosofal', aliases: ['Harry Potter'], origin: 'anglo', genre: 'fantasia', baseFamiliarity: 1, familyFriendly: true },
  { id: 'lit_lotr', label: 'El señor de los anillos', aliases: ['Lord of the Rings'], origin: 'anglo', genre: 'fantasia', baseFamiliarity: 1, familyFriendly: true },
  { id: 'lit_hobbit', label: 'El hobbit', aliases: ['The Hobbit'], origin: 'anglo', genre: 'fantasia', baseFamiliarity: 1, familyFriendly: true },
  { id: 'lit_1984', label: '1984', aliases: ['Mil novecientos ochenta y cuatro'], origin: 'anglo', genre: 'scifi', baseFamiliarity: 1, familyFriendly: true },
  { id: 'lit_orgullo', label: 'Orgullo y prejuicio', aliases: ['Pride and Prejudice'], origin: 'anglo', genre: 'clasico', baseFamiliarity: 2, familyFriendly: true },
  { id: 'lit_odisea', label: 'La Odisea', aliases: ['Odisea'], origin: 'europeo', genre: 'clasico', baseFamiliarity: 1, familyFriendly: true },
  { id: 'lit_iliada', label: 'La Ilíada', aliases: ['Ilíada', 'Iliada'], origin: 'europeo', genre: 'clasico', baseFamiliarity: 2, familyFriendly: true },
  { id: 'lit_romeo', label: 'Romeo y Julieta', aliases: [], origin: 'anglo', genre: 'clasico', baseFamiliarity: 1, familyFriendly: true },
  { id: 'lit_hamlet', label: 'Hamlet', aliases: [], origin: 'anglo', genre: 'clasico', baseFamiliarity: 2, familyFriendly: true },
  { id: 'lit_frankenstein', label: 'Frankenstein', aliases: [], origin: 'anglo', genre: 'scifi', baseFamiliarity: 1, familyFriendly: true },
  { id: 'lit_dracula', label: 'Drácula', aliases: ['Dracula'], origin: 'anglo', genre: 'clasico', baseFamiliarity: 1, familyFriendly: true },
  { id: 'lit_moby', label: 'Moby-Dick', aliases: ['Moby Dick'], origin: 'anglo', genre: 'clasico', baseFamiliarity: 2, familyFriendly: true },
  { id: 'lit_dune', label: 'Dune', aliases: [], origin: 'anglo', genre: 'scifi', baseFamiliarity: 2, familyFriendly: true },
  { id: 'lit_narnia', label: 'Las crónicas de Narnia', aliases: ['Narnia'], origin: 'anglo', genre: 'fantasia', baseFamiliarity: 2, familyFriendly: true },
  { id: 'lit_alicia', label: 'Alicia en el país de las maravillas', aliases: ['Alice in Wonderland'], origin: 'anglo', genre: 'fantasia', baseFamiliarity: 1, familyFriendly: true },
  { id: 'lit_sombra_viento', label: 'La sombra del viento', aliases: [], origin: 'hispano', genre: 'novela', baseFamiliarity: 2, familyFriendly: true },
  { id: 'lit_lazarillo', label: 'El Lazarillo de Tormes', aliases: ['Lazarillo de Tormes'], origin: 'hispano', genre: 'clasico', baseFamiliarity: 2, familyFriendly: true },
  { id: 'lit_celestina', label: 'La Celestina', aliases: [], origin: 'hispano', genre: 'clasico', baseFamiliarity: 2, familyFriendly: true },
  { id: 'lit_casa_espiritus', label: 'La casa de los espíritus', aliases: [], origin: 'hispano', genre: 'novela', baseFamiliarity: 3, familyFriendly: true },
  { id: 'lit_rayuela', label: 'Rayuela', aliases: [], origin: 'hispano', genre: 'novela', baseFamiliarity: 3, familyFriendly: true },
  { id: 'lit_pedro_paramo', label: 'Pedro Páramo', aliases: ['Pedro Paramo'], origin: 'hispano', genre: 'novela', baseFamiliarity: 4, familyFriendly: true },
  { id: 'lit_aleph', label: 'El Aleph', aliases: [], origin: 'hispano', genre: 'novela', baseFamiliarity: 4, familyFriendly: true },
  { id: 'lit_fortunata', label: 'Fortunata y Jacinta', aliases: [], origin: 'hispano', genre: 'clasico', baseFamiliarity: 4, familyFriendly: true },
  { id: 'lit_regenta', label: 'La Regenta', aliases: [], origin: 'hispano', genre: 'clasico', baseFamiliarity: 3, familyFriendly: true },
  { id: 'lit_miserables', label: 'Los miserables', aliases: ['Les Misérables'], origin: 'europeo', genre: 'clasico', baseFamiliarity: 2, familyFriendly: true },
  { id: 'lit_montecristo', label: 'El conde de Montecristo', aliases: ['Conde de Montecristo'], origin: 'europeo', genre: 'clasico', baseFamiliarity: 2, familyFriendly: true },
  { id: 'lit_mosqueteros', label: 'Los tres mosqueteros', aliases: [], origin: 'europeo', genre: 'clasico', baseFamiliarity: 2, familyFriendly: true },
  { id: 'lit_divina', label: 'La divina comedia', aliases: ['Divina comedia'], origin: 'europeo', genre: 'clasico', baseFamiliarity: 2, familyFriendly: true },
  { id: 'lit_metamorfosis', label: 'La metamorfosis', aliases: ['Metamorfosis'], origin: 'europeo', genre: 'novela', baseFamiliarity: 2, familyFriendly: true },
  { id: 'lit_crimen', label: 'Crimen y castigo', aliases: [], origin: 'europeo', genre: 'clasico', baseFamiliarity: 3, familyFriendly: true },
  { id: 'lit_guerra_paz', label: 'Guerra y paz', aliases: [], origin: 'europeo', genre: 'clasico', baseFamiliarity: 3, familyFriendly: true },
  { id: 'lit_fahrenheit', label: 'Fahrenheit 451', aliases: [], origin: 'anglo', genre: 'scifi', baseFamiliarity: 2, familyFriendly: true },
  { id: 'lit_mundo_feliz', label: 'Un mundo feliz', aliases: ['Brave New World'], origin: 'anglo', genre: 'scifi', baseFamiliarity: 3, familyFriendly: true },
  { id: 'lit_fundacion', label: 'Fundación', aliases: ['Foundation'], origin: 'anglo', genre: 'scifi', baseFamiliarity: 4, familyFriendly: true },
  { id: 'lit_guia_autoestopista', label: 'Guía del autoestopista galáctico', aliases: ['Hitchhikers Guide'], origin: 'anglo', genre: 'scifi', baseFamiliarity: 4, familyFriendly: true },
  { id: 'lit_rebelion_granja', label: 'Rebelión en la granja', aliases: ['Animal Farm'], origin: 'anglo', genre: 'clasico', baseFamiliarity: 2, familyFriendly: true },
  { id: 'lit_matar_ruisenor', label: 'Matar a un ruiseñor', aliases: ['To Kill a Mockingbird'], origin: 'anglo', genre: 'novela', baseFamiliarity: 3, familyFriendly: true },
  { id: 'lit_gatsby', label: 'El gran Gatsby', aliases: ['The Great Gatsby'], origin: 'anglo', genre: 'clasico', baseFamiliarity: 2, familyFriendly: true },
  { id: 'lit_viaje_centro', label: 'Viaje al centro de la Tierra', aliases: [], origin: 'europeo', genre: 'scifi', baseFamiliarity: 2, familyFriendly: true },
  { id: 'lit_veinte_mil', label: 'Veinte mil leguas de viaje submarino', aliases: ['20000 leguas'], origin: 'europeo', genre: 'scifi', baseFamiliarity: 2, familyFriendly: true },
  { id: 'lit_historia_interminable', label: 'La historia interminable', aliases: ['The Neverending Story'], origin: 'europeo', genre: 'fantasia', baseFamiliarity: 3, familyFriendly: true },
  { id: 'lit_momo', label: 'Momo', aliases: [], origin: 'europeo', genre: 'fantasia', baseFamiliarity: 4, familyFriendly: true },
  { id: 'lit_nombre_viento', label: 'El nombre del viento', aliases: ['The Name of the Wind'], origin: 'anglo', genre: 'fantasia', baseFamiliarity: 4, familyFriendly: true },
  { id: 'lit_terramar', label: 'Un mago de Terramar', aliases: ['Terramar', 'Earthsea'], origin: 'anglo', genre: 'fantasia', baseFamiliarity: 5, familyFriendly: true },
  { id: 'lit_tokio_blues', label: 'Tokio blues', aliases: ['Norwegian Wood'], origin: 'asiatico', genre: 'novela', baseFamiliarity: 4, familyFriendly: true },
  { id: 'lit_kafka_orilla', label: 'Kafka en la orilla', aliases: [], origin: 'asiatico', genre: 'novela', baseFamiliarity: 5, familyFriendly: true },
  { id: 'lit_solaris', label: 'Solaris', aliases: [], origin: 'europeo', genre: 'scifi', baseFamiliarity: 5, familyFriendly: true },
  { id: 'lit_niebla', label: 'Niebla', aliases: [], origin: 'hispano', genre: 'novela', baseFamiliarity: 4, familyFriendly: true },
  { id: 'lit_tirante', label: 'Tirante el Blanco', aliases: ['Tirant lo Blanc'], origin: 'hispano', genre: 'clasico', baseFamiliarity: 5, familyFriendly: true },
  { id: 'lit_cantar_cid', label: 'Cantar de mio Cid', aliases: ['Mio Cid', 'El Cid'], origin: 'hispano', genre: 'clasico', baseFamiliarity: 3, familyFriendly: true },
  { id: 'lit_arte_guerra', label: 'El arte de la guerra', aliases: [], origin: 'asiatico', genre: 'clasico', baseFamiliarity: 2, familyFriendly: true },
  { id: 'lit_tres_reinos', label: 'Romance de los Tres Reinos', aliases: [], origin: 'asiatico', genre: 'clasico', baseFamiliarity: 5, familyFriendly: true },
];

export const LITERATURE_AUTHORS: LiteratureAuthorEntry[] = [
  { id: 'aut_cervantes', label: 'Miguel de Cervantes', aliases: ['Cervantes'], region: 'hispano', baseFamiliarity: 1, familyFriendly: true },
  { id: 'aut_marquez', label: 'Gabriel García Márquez', aliases: ['García Márquez', 'Gabo'], region: 'hispano', baseFamiliarity: 1, familyFriendly: true },
  { id: 'aut_lorca', label: 'Federico García Lorca', aliases: ['García Lorca', 'Lorca'], region: 'hispano', baseFamiliarity: 1, familyFriendly: true },
  { id: 'aut_borges', label: 'Jorge Luis Borges', aliases: ['Borges'], region: 'hispano', baseFamiliarity: 2, familyFriendly: true },
  { id: 'aut_neruda', label: 'Pablo Neruda', aliases: ['Neruda'], region: 'hispano', baseFamiliarity: 2, familyFriendly: true },
  { id: 'aut_allende', label: 'Isabel Allende', aliases: ['Allende'], region: 'hispano', baseFamiliarity: 2, familyFriendly: true },
  { id: 'aut_zafon', label: 'Carlos Ruiz Zafón', aliases: ['Ruiz Zafón', 'Zafón'], region: 'hispano', baseFamiliarity: 2, familyFriendly: true },
  { id: 'aut_cortazar', label: 'Julio Cortázar', aliases: ['Cortázar'], region: 'hispano', baseFamiliarity: 3, familyFriendly: true },
  { id: 'aut_galdos', label: 'Benito Pérez Galdós', aliases: ['Galdós', 'Pérez Galdós'], region: 'hispano', baseFamiliarity: 2, familyFriendly: true },
  { id: 'aut_lope', label: 'Lope de Vega', aliases: [], region: 'hispano', baseFamiliarity: 2, familyFriendly: true },
  { id: 'aut_quevedo', label: 'Francisco de Quevedo', aliases: ['Quevedo'], region: 'hispano', baseFamiliarity: 2, familyFriendly: true },
  { id: 'aut_unamuno', label: 'Miguel de Unamuno', aliases: ['Unamuno'], region: 'hispano', baseFamiliarity: 3, familyFriendly: true },
  { id: 'aut_machado', label: 'Antonio Machado', aliases: ['Machado'], region: 'hispano', baseFamiliarity: 2, familyFriendly: true },
  { id: 'aut_clarín', label: 'Leopoldo Alas Clarín', aliases: ['Clarín'], region: 'hispano', baseFamiliarity: 4, familyFriendly: true },
  { id: 'aut_rulfo', label: 'Juan Rulfo', aliases: ['Rulfo'], region: 'hispano', baseFamiliarity: 5, familyFriendly: true },
  { id: 'aut_shakespeare', label: 'William Shakespeare', aliases: ['Shakespeare'], region: 'anglo', baseFamiliarity: 1, familyFriendly: true },
  { id: 'aut_rowling', label: 'J. K. Rowling', aliases: ['JK Rowling', 'Rowling'], region: 'anglo', baseFamiliarity: 1, familyFriendly: true },
  { id: 'aut_tolkien', label: 'J. R. R. Tolkien', aliases: ['Tolkien'], region: 'anglo', baseFamiliarity: 1, familyFriendly: true },
  { id: 'aut_orwell', label: 'George Orwell', aliases: ['Orwell'], region: 'anglo', baseFamiliarity: 1, familyFriendly: true },
  { id: 'aut_austen', label: 'Jane Austen', aliases: ['Austen'], region: 'anglo', baseFamiliarity: 2, familyFriendly: true },
  { id: 'aut_poe', label: 'Edgar Allan Poe', aliases: ['Poe'], region: 'anglo', baseFamiliarity: 2, familyFriendly: true },
  { id: 'aut_agatha', label: 'Agatha Christie', aliases: [], region: 'anglo', baseFamiliarity: 1, familyFriendly: true },
  { id: 'aut_king', label: 'Stephen King', aliases: [], region: 'anglo', baseFamiliarity: 1, familyFriendly: true },
  { id: 'aut_dickens', label: 'Charles Dickens', aliases: ['Dickens'], region: 'anglo', baseFamiliarity: 2, familyFriendly: true },
  { id: 'aut_shelley', label: 'Mary Shelley', aliases: [], region: 'anglo', baseFamiliarity: 2, familyFriendly: true },
  { id: 'aut_asimov', label: 'Isaac Asimov', aliases: ['Asimov'], region: 'anglo', baseFamiliarity: 3, familyFriendly: true },
  { id: 'aut_verne', label: 'Julio Verne', aliases: ['Jules Verne'], region: 'europeo', baseFamiliarity: 1, familyFriendly: true },
  { id: 'aut_hugo', label: 'Víctor Hugo', aliases: ['Victor Hugo'], region: 'europeo', baseFamiliarity: 2, familyFriendly: true },
  { id: 'aut_kafka', label: 'Franz Kafka', aliases: ['Kafka'], region: 'europeo', baseFamiliarity: 2, familyFriendly: true },
  { id: 'aut_dostoievski', label: 'Fiódor Dostoievski', aliases: ['Dostoievski', 'Dostoyevski'], region: 'europeo', baseFamiliarity: 3, familyFriendly: true },
  { id: 'aut_tolstoi', label: 'León Tolstói', aliases: ['Tolstoi', 'Tolstoy'], region: 'europeo', baseFamiliarity: 3, familyFriendly: true },
  { id: 'aut_dante', label: 'Dante Alighieri', aliases: ['Dante'], region: 'europeo', baseFamiliarity: 2, familyFriendly: true },
  { id: 'aut_homero', label: 'Homero', aliases: ['Homer'], region: 'europeo', baseFamiliarity: 2, familyFriendly: true },
  { id: 'aut_saint_exupery', label: 'Antoine de Saint-Exupéry', aliases: ['Saint-Exupéry', 'Saint Exupery'], region: 'europeo', baseFamiliarity: 3, familyFriendly: true },
  { id: 'aut_murakami', label: 'Haruki Murakami', aliases: ['Murakami'], region: 'mundo', baseFamiliarity: 3, familyFriendly: true },
  { id: 'aut_lem', label: 'Stanisław Lem', aliases: ['Stanislaw Lem'], region: 'europeo', baseFamiliarity: 5, familyFriendly: true },
  { id: 'aut_leguin', label: 'Ursula K. Le Guin', aliases: ['Le Guin'], region: 'anglo', baseFamiliarity: 4, familyFriendly: true },
  { id: 'aut_ende', label: 'Michael Ende', aliases: [], region: 'europeo', baseFamiliarity: 4, familyFriendly: true },
];

export const ART_WORKS: ArtworkEntry[] = [
  { id: 'aw_monalisa', label: 'La Mona Lisa', aliases: ['La Gioconda', 'Mona Lisa', 'Gioconda'], medium: 'pintura', region: 'europa', baseFamiliarity: 1, familyFriendly: true },
  { id: 'aw_noche_estrellada', label: 'La noche estrellada', aliases: ['Starry Night'], medium: 'pintura', region: 'europa', baseFamiliarity: 1, familyFriendly: true },
  { id: 'aw_guernica', label: 'Guernica', aliases: ['El Guernica'], medium: 'pintura', region: 'espana', baseFamiliarity: 1, familyFriendly: true },
  { id: 'aw_meninas', label: 'Las Meninas', aliases: ['Meninas'], medium: 'pintura', region: 'espana', baseFamiliarity: 1, familyFriendly: true },
  { id: 'aw_grito', label: 'El grito', aliases: ['The Scream'], medium: 'pintura', region: 'europa', baseFamiliarity: 1, familyFriendly: true },
  { id: 'aw_ultima_cena', label: 'La última cena', aliases: ['The Last Supper'], medium: 'pintura', region: 'europa', baseFamiliarity: 1, familyFriendly: true },
  { id: 'aw_persistencia', label: 'La persistencia de la memoria', aliases: ['Los relojes blandos'], medium: 'pintura', region: 'espana', baseFamiliarity: 2, familyFriendly: true },
  { id: 'aw_creacion_adan', label: 'La creación de Adán', aliases: ['Creación de Adán'], medium: 'pintura', region: 'europa', baseFamiliarity: 1, familyFriendly: true },
  { id: 'aw_nacimiento_venus', label: 'El nacimiento de Venus', aliases: [], medium: 'pintura', region: 'europa', baseFamiliarity: 2, familyFriendly: true },
  { id: 'aw_joven_perla', label: 'La joven de la perla', aliases: ['Muchacha con arete de perla'], medium: 'pintura', region: 'europa', baseFamiliarity: 2, familyFriendly: true },
  { id: 'aw_gran_ola', label: 'La gran ola de Kanagawa', aliases: ['La gran ola'], medium: 'pintura', region: 'mundo', baseFamiliarity: 2, familyFriendly: true },
  { id: 'aw_girasoles', label: 'Los girasoles', aliases: ['Girasoles'], medium: 'pintura', region: 'europa', baseFamiliarity: 1, familyFriendly: true },
  { id: 'aw_jardin_delicias', label: 'El jardín de las delicias', aliases: [], medium: 'pintura', region: 'europa', baseFamiliarity: 2, familyFriendly: true },
  { id: 'aw_rendicion_breda', label: 'La rendición de Breda', aliases: ['Las lanzas'], medium: 'pintura', region: 'espana', baseFamiliarity: 3, familyFriendly: true },
  { id: 'aw_fusilamientos', label: 'El 3 de mayo en Madrid', aliases: ['Los fusilamientos del tres de mayo', 'Los fusilamientos'], medium: 'pintura', region: 'espana', baseFamiliarity: 2, familyFriendly: true },
  { id: 'aw_maja_vestida', label: 'La maja vestida', aliases: [], medium: 'pintura', region: 'espana', baseFamiliarity: 3, familyFriendly: true },
  { id: 'aw_nenufares', label: 'Los nenúfares', aliases: ['Nenúfares'], medium: 'pintura', region: 'europa', baseFamiliarity: 2, familyFriendly: true },
  { id: 'aw_impresion_sol', label: 'Impresión, sol naciente', aliases: ['Impresión sol naciente'], medium: 'pintura', region: 'europa', baseFamiliarity: 4, familyFriendly: true },
  { id: 'aw_libertad', label: 'La libertad guiando al pueblo', aliases: [], medium: 'pintura', region: 'europa', baseFamiliarity: 2, familyFriendly: true },
  { id: 'aw_ronda_noche', label: 'La ronda de noche', aliases: [], medium: 'pintura', region: 'europa', baseFamiliarity: 3, familyFriendly: true },
  { id: 'aw_saturno', label: 'Saturno devorando a su hijo', aliases: [], medium: 'pintura', region: 'espana', baseFamiliarity: 3, familyFriendly: false },
  { id: 'aw_senoritas_avignon', label: 'Las señoritas de Avignon', aliases: ['Las señoritas de Aviñón'], medium: 'pintura', region: 'espana', baseFamiliarity: 3, familyFriendly: true },
  { id: 'aw_beso_klimt', label: 'El beso', aliases: ['The Kiss'], medium: 'pintura', region: 'europa', baseFamiliarity: 2, familyFriendly: true },
  { id: 'aw_american_gothic', label: 'American Gothic', aliases: ['Gótico estadounidense'], medium: 'pintura', region: 'mundo', baseFamiliarity: 3, familyFriendly: true },
  { id: 'aw_noctambulos', label: 'Noctámbulos', aliases: ['Nighthawks'], medium: 'pintura', region: 'mundo', baseFamiliarity: 4, familyFriendly: true },
  { id: 'aw_dos_fridas', label: 'Las dos Fridas', aliases: [], medium: 'pintura', region: 'mundo', baseFamiliarity: 3, familyFriendly: true },
  { id: 'aw_david', label: 'David de Miguel Ángel', aliases: ['El David', 'David'], medium: 'escultura', region: 'europa', baseFamiliarity: 1, familyFriendly: true },
  { id: 'aw_pensador', label: 'El pensador', aliases: ['The Thinker'], medium: 'escultura', region: 'europa', baseFamiliarity: 1, familyFriendly: true },
  { id: 'aw_venus_milo', label: 'Venus de Milo', aliases: [], medium: 'escultura', region: 'europa', baseFamiliarity: 2, familyFriendly: true },
  { id: 'aw_piedad', label: 'La Piedad', aliases: ['Pietà'], medium: 'escultura', region: 'europa', baseFamiliarity: 2, familyFriendly: true },
  { id: 'aw_victoria_samotracia', label: 'Victoria alada de Samotracia', aliases: ['Victoria de Samotracia'], medium: 'escultura', region: 'europa', baseFamiliarity: 4, familyFriendly: true },
  { id: 'aw_dama_elche', label: 'Dama de Elche', aliases: [], medium: 'escultura', region: 'espana', baseFamiliarity: 2, familyFriendly: true },
  { id: 'aw_laocoonte', label: 'Laocoonte y sus hijos', aliases: ['El Laocoonte'], medium: 'escultura', region: 'europa', baseFamiliarity: 5, familyFriendly: true },
  { id: 'aw_disco_bol', label: 'El discóbolo', aliases: ['Discóbolo de Mirón', 'Discobolo'], medium: 'escultura', region: 'europa', baseFamiliarity: 3, familyFriendly: true },
  { id: 'aw_guerreros_terracota', label: 'Guerreros de terracota', aliases: ['Ejército de terracota'], medium: 'escultura', region: 'mundo', baseFamiliarity: 2, familyFriendly: true },
];

export const MYTH_DEITIES: MythDeityEntry[] = [
  { id: 'md_zeus', label: 'Zeus', aliases: [], pantheon: 'griega', baseFamiliarity: 1, familyFriendly: true },
  { id: 'md_poseidon', label: 'Poseidón', aliases: ['Poseidon'], pantheon: 'griega', baseFamiliarity: 1, familyFriendly: true },
  { id: 'md_atenea', label: 'Atenea', aliases: ['Athena'], pantheon: 'griega', baseFamiliarity: 1, familyFriendly: true },
  { id: 'md_hades', label: 'Hades', aliases: [], pantheon: 'griega', baseFamiliarity: 1, familyFriendly: true },
  { id: 'md_apolo', label: 'Apolo', aliases: ['Apollo'], pantheon: 'griega', baseFamiliarity: 2, familyFriendly: true },
  { id: 'md_afrodita', label: 'Afrodita', aliases: ['Aphrodite'], pantheon: 'griega', baseFamiliarity: 2, familyFriendly: true },
  { id: 'md_ares', label: 'Ares', aliases: [], pantheon: 'griega', baseFamiliarity: 2, familyFriendly: true },
  { id: 'md_hermes', label: 'Hermes', aliases: [], pantheon: 'griega', baseFamiliarity: 2, familyFriendly: true },
  { id: 'md_artemisa', label: 'Artemisa', aliases: ['Artemis'], pantheon: 'griega', baseFamiliarity: 2, familyFriendly: true },
  { id: 'md_hera', label: 'Hera', aliases: [], pantheon: 'griega', baseFamiliarity: 2, familyFriendly: true },
  { id: 'md_hefesto', label: 'Hefesto', aliases: ['Hephaestus'], pantheon: 'griega', baseFamiliarity: 3, familyFriendly: true },
  { id: 'md_dioniso', label: 'Dioniso', aliases: ['Dionisio'], pantheon: 'griega', baseFamiliarity: 3, familyFriendly: true },
  { id: 'md_demeter', label: 'Deméter', aliases: ['Demeter'], pantheon: 'griega', baseFamiliarity: 4, familyFriendly: true },
  { id: 'md_persefone', label: 'Perséfone', aliases: ['Persefone'], pantheon: 'griega', baseFamiliarity: 4, familyFriendly: true },
  { id: 'md_hestia', label: 'Hestia', aliases: [], pantheon: 'griega', baseFamiliarity: 5, familyFriendly: true },
  { id: 'md_thor', label: 'Thor', aliases: [], pantheon: 'nordica', baseFamiliarity: 1, familyFriendly: true },
  { id: 'md_odin', label: 'Odín', aliases: ['Odin'], pantheon: 'nordica', baseFamiliarity: 1, familyFriendly: true },
  { id: 'md_loki', label: 'Loki', aliases: [], pantheon: 'nordica', baseFamiliarity: 1, familyFriendly: true },
  { id: 'md_freya', label: 'Freya', aliases: ['Freyja'], pantheon: 'nordica', baseFamiliarity: 3, familyFriendly: true },
  { id: 'md_balder', label: 'Balder', aliases: ['Baldur'], pantheon: 'nordica', baseFamiliarity: 4, familyFriendly: true },
  { id: 'md_tyr', label: 'Tyr', aliases: [], pantheon: 'nordica', baseFamiliarity: 5, familyFriendly: true },
  { id: 'md_ra', label: 'Ra', aliases: [], pantheon: 'egipcia', baseFamiliarity: 1, familyFriendly: true },
  { id: 'md_anubis', label: 'Anubis', aliases: [], pantheon: 'egipcia', baseFamiliarity: 1, familyFriendly: true },
  { id: 'md_horus', label: 'Horus', aliases: [], pantheon: 'egipcia', baseFamiliarity: 2, familyFriendly: true },
  { id: 'md_isis', label: 'Isis', aliases: [], pantheon: 'egipcia', baseFamiliarity: 2, familyFriendly: true },
  { id: 'md_osiris', label: 'Osiris', aliases: [], pantheon: 'egipcia', baseFamiliarity: 2, familyFriendly: true },
  { id: 'md_set', label: 'Set', aliases: ['Seth'], pantheon: 'egipcia', baseFamiliarity: 3, familyFriendly: true },
  { id: 'md_thot', label: 'Thot', aliases: ['Thoth'], pantheon: 'egipcia', baseFamiliarity: 4, familyFriendly: true },
  { id: 'md_bastet', label: 'Bastet', aliases: [], pantheon: 'egipcia', baseFamiliarity: 4, familyFriendly: true },
  { id: 'md_jupiter', label: 'Júpiter', aliases: ['Jupiter'], pantheon: 'romana', baseFamiliarity: 2, familyFriendly: true },
  { id: 'md_marte', label: 'Marte', aliases: [], pantheon: 'romana', baseFamiliarity: 2, familyFriendly: true },
  { id: 'md_venus', label: 'Venus', aliases: [], pantheon: 'romana', baseFamiliarity: 2, familyFriendly: true },
  { id: 'md_neptuno', label: 'Neptuno', aliases: [], pantheon: 'romana', baseFamiliarity: 2, familyFriendly: true },
  { id: 'md_minerva', label: 'Minerva', aliases: [], pantheon: 'romana', baseFamiliarity: 3, familyFriendly: true },
  { id: 'md_mercurio', label: 'Mercurio', aliases: [], pantheon: 'romana', baseFamiliarity: 3, familyFriendly: true },
  { id: 'md_vulcano', label: 'Vulcano', aliases: [], pantheon: 'romana', baseFamiliarity: 4, familyFriendly: true },
  { id: 'md_jano', label: 'Jano', aliases: ['Janus'], pantheon: 'romana', baseFamiliarity: 5, familyFriendly: true },
  { id: 'md_quetzalcoatl', label: 'Quetzalcóatl', aliases: ['Quetzalcoatl'], pantheon: 'otra', baseFamiliarity: 3, familyFriendly: true },
  { id: 'md_amaterasu', label: 'Amaterasu', aliases: [], pantheon: 'otra', baseFamiliarity: 4, familyFriendly: true },
  { id: 'md_shiva', label: 'Shiva', aliases: [], pantheon: 'otra', baseFamiliarity: 2, familyFriendly: true },
  { id: 'md_ganesha', label: 'Ganesha', aliases: ['Ganesh'], pantheon: 'otra', baseFamiliarity: 3, familyFriendly: true },
  { id: 'md_inti', label: 'Inti', aliases: [], pantheon: 'otra', baseFamiliarity: 5, familyFriendly: true },
];

export const GEO_LANDFORMS: GeoLandformEntry[] = [
  { id: 'lf_everest', label: 'Monte Everest', aliases: ['Everest'], kind: 'montana', continent: 'asia', baseFamiliarity: 1, familyFriendly: true },
  { id: 'lf_k2', label: 'K2', aliases: [], kind: 'montana', continent: 'asia', baseFamiliarity: 2, familyFriendly: true },
  { id: 'lf_kilimanjaro', label: 'Kilimanjaro', aliases: ['Monte Kilimanjaro'], kind: 'volcan', continent: 'africa', baseFamiliarity: 1, familyFriendly: true },
  { id: 'lf_teide', label: 'Teide', aliases: ['El Teide'], kind: 'volcan', continent: 'europa', baseFamiliarity: 1, familyFriendly: true },
  { id: 'lf_mulhacen', label: 'Mulhacén', aliases: ['Mulhacen'], kind: 'montana', continent: 'europa', baseFamiliarity: 2, familyFriendly: true },
  { id: 'lf_aneto', label: 'Aneto', aliases: [], kind: 'montana', continent: 'europa', baseFamiliarity: 2, familyFriendly: true },
  { id: 'lf_mont_blanc', label: 'Mont Blanc', aliases: ['Monte Blanco'], kind: 'montana', continent: 'europa', baseFamiliarity: 1, familyFriendly: true },
  { id: 'lf_cervino', label: 'Cervino', aliases: ['Matterhorn'], kind: 'montana', continent: 'europa', baseFamiliarity: 3, familyFriendly: true },
  { id: 'lf_etna', label: 'Etna', aliases: ['Monte Etna'], kind: 'volcan', continent: 'europa', baseFamiliarity: 2, familyFriendly: true },
  { id: 'lf_vesubio', label: 'Vesubio', aliases: ['Monte Vesubio'], kind: 'volcan', continent: 'europa', baseFamiliarity: 2, familyFriendly: true },
  { id: 'lf_fuji', label: 'Monte Fuji', aliases: ['Fuji', 'Fujiyama'], kind: 'volcan', continent: 'asia', baseFamiliarity: 1, familyFriendly: true },
  { id: 'lf_aconcagua', label: 'Aconcagua', aliases: [], kind: 'montana', continent: 'america', baseFamiliarity: 2, familyFriendly: true },
  { id: 'lf_denali', label: 'Denali', aliases: ['Monte McKinley'], kind: 'montana', continent: 'america', baseFamiliarity: 4, familyFriendly: true },
  { id: 'lf_popocatepetl', label: 'Popocatépetl', aliases: ['Popocatepetl'], kind: 'volcan', continent: 'america', baseFamiliarity: 2, familyFriendly: true },
  { id: 'lf_cotopaxi', label: 'Cotopaxi', aliases: [], kind: 'volcan', continent: 'america', baseFamiliarity: 4, familyFriendly: true },
  { id: 'lf_krakatoa', label: 'Krakatoa', aliases: [], kind: 'volcan', continent: 'asia', baseFamiliarity: 3, familyFriendly: true },
  { id: 'lf_stromboli', label: 'Strómboli', aliases: ['Stromboli'], kind: 'volcan', continent: 'europa', baseFamiliarity: 4, familyFriendly: true },
  { id: 'lf_eyjafjalla', label: 'Eyjafjallajökull', aliases: ['Eyjafjalla'], kind: 'volcan', continent: 'europa', baseFamiliarity: 5, familyFriendly: true },
  { id: 'lf_himalaya', label: 'Himalaya', aliases: [], kind: 'cordillera', continent: 'asia', baseFamiliarity: 1, familyFriendly: true },
  { id: 'lf_andes', label: 'Andes', aliases: ['Cordillera de los Andes'], kind: 'cordillera', continent: 'america', baseFamiliarity: 1, familyFriendly: true },
  { id: 'lf_alpes', label: 'Alpes', aliases: [], kind: 'cordillera', continent: 'europa', baseFamiliarity: 1, familyFriendly: true },
  { id: 'lf_pirineos', label: 'Pirineos', aliases: [], kind: 'cordillera', continent: 'europa', baseFamiliarity: 1, familyFriendly: true },
  { id: 'lf_sierra_nevada', label: 'Sierra Nevada', aliases: [], kind: 'cordillera', continent: 'europa', baseFamiliarity: 2, familyFriendly: true },
  { id: 'lf_rocosas', label: 'Montañas Rocosas', aliases: ['Rocosas'], kind: 'cordillera', continent: 'america', baseFamiliarity: 2, familyFriendly: true },
  { id: 'lf_atlas', label: 'Atlas', aliases: ['Cordillera del Atlas'], kind: 'cordillera', continent: 'africa', baseFamiliarity: 3, familyFriendly: true },
  { id: 'lf_caucaso', label: 'Cáucaso', aliases: ['Caucaso'], kind: 'cordillera', continent: 'europa', baseFamiliarity: 3, familyFriendly: true },
  { id: 'lf_urales', label: 'Urales', aliases: ['Montes Urales'], kind: 'cordillera', continent: 'europa', baseFamiliarity: 3, familyFriendly: true },
  { id: 'lf_karakorum', label: 'Karakórum', aliases: ['Karakorum'], kind: 'cordillera', continent: 'asia', baseFamiliarity: 4, familyFriendly: true },
  { id: 'lf_apeninos', label: 'Apeninos', aliases: [], kind: 'cordillera', continent: 'europa', baseFamiliarity: 4, familyFriendly: true },
  { id: 'lf_kilauea', label: 'Kīlauea', aliases: ['Kilauea'], kind: 'volcan', continent: 'oceania', baseFamiliarity: 3, familyFriendly: true },
  { id: 'lf_elbrus', label: 'Monte Elbrús', aliases: ['Elbrús', 'Elbrus'], kind: 'montana', continent: 'europa', baseFamiliarity: 4, familyFriendly: true },
  { id: 'lf_annapurna', label: 'Annapurna', aliases: [], kind: 'montana', continent: 'asia', baseFamiliarity: 4, familyFriendly: true },
  { id: 'lf_veleta', label: 'Veleta', aliases: ['Pico Veleta'], kind: 'montana', continent: 'europa', baseFamiliarity: 3, familyFriendly: true },
];

export const GEO_WATER_BODIES: GeoWaterBodyEntry[] = [
  { id: 'wb_pacifico', label: 'Océano Pacífico', aliases: ['Pacífico', 'Pacifico'], kind: 'oceano', baseFamiliarity: 1, familyFriendly: true },
  { id: 'wb_atlantico', label: 'Océano Atlántico', aliases: ['Atlántico', 'Atlantico'], kind: 'oceano', baseFamiliarity: 1, familyFriendly: true },
  { id: 'wb_indico', label: 'Océano Índico', aliases: ['Índico', 'Indico'], kind: 'oceano', baseFamiliarity: 1, familyFriendly: true },
  { id: 'wb_artico', label: 'Océano Ártico', aliases: ['Ártico', 'Artico'], kind: 'oceano', baseFamiliarity: 2, familyFriendly: true },
  { id: 'wb_antartico', label: 'Océano Antártico', aliases: ['Antártico', 'Antartico', 'Océano Austral'], kind: 'oceano', baseFamiliarity: 2, familyFriendly: true },
  { id: 'wb_mediterraneo', label: 'Mar Mediterráneo', aliases: ['Mediterráneo', 'Mediterraneo'], kind: 'mar', baseFamiliarity: 1, familyFriendly: true },
  { id: 'wb_cantabrico', label: 'Mar Cantábrico', aliases: ['Cantábrico', 'Cantabrico'], kind: 'mar', baseFamiliarity: 1, familyFriendly: true },
  { id: 'wb_caribe', label: 'Mar Caribe', aliases: ['Caribe'], kind: 'mar', baseFamiliarity: 1, familyFriendly: true },
  { id: 'wb_rojo', label: 'Mar Rojo', aliases: [], kind: 'mar', baseFamiliarity: 1, familyFriendly: true },
  { id: 'wb_negro', label: 'Mar Negro', aliases: [], kind: 'mar', baseFamiliarity: 2, familyFriendly: true },
  { id: 'wb_muerto', label: 'Mar Muerto', aliases: [], kind: 'mar', baseFamiliarity: 1, familyFriendly: true },
  { id: 'wb_norte', label: 'Mar del Norte', aliases: [], kind: 'mar', baseFamiliarity: 2, familyFriendly: true },
  { id: 'wb_baltico', label: 'Mar Báltico', aliases: ['Báltico', 'Baltico'], kind: 'mar', baseFamiliarity: 2, familyFriendly: true },
  { id: 'wb_egeo', label: 'Mar Egeo', aliases: ['Egeo'], kind: 'mar', baseFamiliarity: 3, familyFriendly: true },
  { id: 'wb_adriatico', label: 'Mar Adriático', aliases: ['Adriático', 'Adriatico'], kind: 'mar', baseFamiliarity: 3, familyFriendly: true },
  { id: 'wb_japon', label: 'Mar de Japón', aliases: [], kind: 'mar', baseFamiliarity: 3, familyFriendly: true },
  { id: 'wb_caspio', label: 'Mar Caspio', aliases: ['Caspio'], kind: 'mar', baseFamiliarity: 2, familyFriendly: true },
  { id: 'wb_bering', label: 'Mar de Bering', aliases: [], kind: 'mar', baseFamiliarity: 3, familyFriendly: true },
  { id: 'wb_tirreno', label: 'Mar Tirreno', aliases: ['Tirreno'], kind: 'mar', baseFamiliarity: 4, familyFriendly: true },
  { id: 'wb_jonico', label: 'Mar Jónico', aliases: ['Jónico', 'Jonico'], kind: 'mar', baseFamiliarity: 4, familyFriendly: true },
  { id: 'wb_alboran', label: 'Mar de Alborán', aliases: ['Alborán', 'Alboran'], kind: 'mar', baseFamiliarity: 4, familyFriendly: true },
  { id: 'wb_coral', label: 'Mar del Coral', aliases: [], kind: 'mar', baseFamiliarity: 4, familyFriendly: true },
  { id: 'wb_tasmania', label: 'Mar de Tasmania', aliases: [], kind: 'mar', baseFamiliarity: 4, familyFriendly: true },
  { id: 'wb_amarillo', label: 'Mar Amarillo', aliases: [], kind: 'mar', baseFamiliarity: 4, familyFriendly: true },
  { id: 'wb_aral', label: 'Mar de Aral', aliases: ['Aral'], kind: 'mar', baseFamiliarity: 5, familyFriendly: true },
  { id: 'wb_sargazos', label: 'Mar de los Sargazos', aliases: ['Sargazos'], kind: 'mar', baseFamiliarity: 5, familyFriendly: true },
  { id: 'wb_barents', label: 'Mar de Barents', aliases: [], kind: 'mar', baseFamiliarity: 5, familyFriendly: true },
];

export const GEO_ISLANDS: GeoIslandEntry[] = [
  { id: 'is_mallorca', label: 'Mallorca', aliases: [], region: 'europa', baseFamiliarity: 1, familyFriendly: true },
  { id: 'is_menorca', label: 'Menorca', aliases: [], region: 'europa', baseFamiliarity: 1, familyFriendly: true },
  { id: 'is_ibiza', label: 'Ibiza', aliases: ['Eivissa'], region: 'europa', baseFamiliarity: 1, familyFriendly: true },
  { id: 'is_tenerife', label: 'Tenerife', aliases: [], region: 'africa', baseFamiliarity: 1, familyFriendly: true },
  { id: 'is_grancanaria', label: 'Gran Canaria', aliases: [], region: 'africa', baseFamiliarity: 1, familyFriendly: true },
  { id: 'is_lanzarote', label: 'Lanzarote', aliases: [], region: 'africa', baseFamiliarity: 2, familyFriendly: true },
  { id: 'is_sicilia', label: 'Sicilia', aliases: [], region: 'europa', baseFamiliarity: 1, familyFriendly: true },
  { id: 'is_cerdena', label: 'Cerdeña', aliases: ['Cerdena'], region: 'europa', baseFamiliarity: 2, familyFriendly: true },
  { id: 'is_creta', label: 'Creta', aliases: [], region: 'europa', baseFamiliarity: 2, familyFriendly: true },
  { id: 'is_corcega', label: 'Córcega', aliases: ['Corcega'], region: 'europa', baseFamiliarity: 3, familyFriendly: true },
  { id: 'is_groenlandia', label: 'Groenlandia', aliases: ['Greenland'], region: 'america', baseFamiliarity: 1, familyFriendly: true },
  { id: 'is_islandia', label: 'Islandia', aliases: ['Iceland'], region: 'europa', baseFamiliarity: 1, familyFriendly: true },
  { id: 'is_irlanda', label: 'Irlanda', aliases: [], region: 'europa', baseFamiliarity: 1, familyFriendly: true },
  { id: 'is_madagascar', label: 'Madagascar', aliases: [], region: 'africa', baseFamiliarity: 1, familyFriendly: true },
  { id: 'is_cuba', label: 'Cuba', aliases: [], region: 'america', baseFamiliarity: 1, familyFriendly: true },
  { id: 'is_puerto_rico', label: 'Puerto Rico', aliases: [], region: 'america', baseFamiliarity: 1, familyFriendly: true },
  { id: 'is_hawai', label: 'Hawái', aliases: ['Hawai', 'Hawaii'], region: 'oceania', baseFamiliarity: 1, familyFriendly: true },
  { id: 'is_bali', label: 'Bali', aliases: [], region: 'asia', baseFamiliarity: 2, familyFriendly: true },
  { id: 'is_borneo', label: 'Borneo', aliases: [], region: 'asia', baseFamiliarity: 3, familyFriendly: true },
  { id: 'is_sumatra', label: 'Sumatra', aliases: [], region: 'asia', baseFamiliarity: 3, familyFriendly: true },
  { id: 'is_java', label: 'Java', aliases: [], region: 'asia', baseFamiliarity: 3, familyFriendly: true },
  { id: 'is_honshu', label: 'Honshu', aliases: [], region: 'asia', baseFamiliarity: 4, familyFriendly: true },
  { id: 'is_hokkaido', label: 'Hokkaido', aliases: [], region: 'asia', baseFamiliarity: 4, familyFriendly: true },
  { id: 'is_tasmania', label: 'Tasmania', aliases: [], region: 'oceania', baseFamiliarity: 3, familyFriendly: true },
  { id: 'is_pascua', label: 'Isla de Pascua', aliases: ['Rapa Nui'], region: 'oceania', baseFamiliarity: 2, familyFriendly: true },
  { id: 'is_galapagos', label: 'Islas Galápagos', aliases: ['Galápagos', 'Galapagos'], region: 'america', baseFamiliarity: 2, familyFriendly: true },
  { id: 'is_malta', label: 'Malta', aliases: [], region: 'europa', baseFamiliarity: 2, familyFriendly: true },
  { id: 'is_chipre', label: 'Chipre', aliases: [], region: 'europa', baseFamiliarity: 2, familyFriendly: true },
  { id: 'is_santorini', label: 'Santorini', aliases: [], region: 'europa', baseFamiliarity: 2, familyFriendly: true },
  { id: 'is_gomera', label: 'La Gomera', aliases: ['Gomera'], region: 'africa', baseFamiliarity: 3, familyFriendly: true },
  { id: 'is_formentera', label: 'Formentera', aliases: [], region: 'europa', baseFamiliarity: 3, familyFriendly: true },
  { id: 'is_svalbard', label: 'Svalbard', aliases: [], region: 'europa', baseFamiliarity: 5, familyFriendly: true },
  { id: 'is_zanzibar', label: 'Zanzíbar', aliases: ['Zanzibar'], region: 'africa', baseFamiliarity: 4, familyFriendly: true },
];

export const PLANTS_AND_TREES: PlantTreeEntry[] = [
  { id: 'pl_pino', label: 'Pino', aliases: [], kind: 'arbol', baseFamiliarity: 1, familyFriendly: true },
  { id: 'pl_roble', label: 'Roble', aliases: [], kind: 'arbol', baseFamiliarity: 1, familyFriendly: true },
  { id: 'pl_encina', label: 'Encina', aliases: [], kind: 'arbol', baseFamiliarity: 1, familyFriendly: true },
  { id: 'pl_olivo', label: 'Olivo', aliases: [], kind: 'arbol', baseFamiliarity: 1, familyFriendly: true },
  { id: 'pl_palmera', label: 'Palmera', aliases: [], kind: 'arbol', baseFamiliarity: 1, familyFriendly: true },
  { id: 'pl_sauce', label: 'Sauce llorón', aliases: ['Sauce'], kind: 'arbol', baseFamiliarity: 2, familyFriendly: true },
  { id: 'pl_abedul', label: 'Abedul', aliases: [], kind: 'arbol', baseFamiliarity: 2, familyFriendly: true },
  { id: 'pl_arce', label: 'Arce', aliases: [], kind: 'arbol', baseFamiliarity: 2, familyFriendly: true },
  { id: 'pl_cipres', label: 'Ciprés', aliases: ['Cipres'], kind: 'arbol', baseFamiliarity: 2, familyFriendly: true },
  { id: 'pl_secuoya', label: 'Secuoya', aliases: ['Sequoia'], kind: 'arbol', baseFamiliarity: 3, familyFriendly: true },
  { id: 'pl_baobab', label: 'Baobab', aliases: [], kind: 'arbol', baseFamiliarity: 3, familyFriendly: true },
  { id: 'pl_eucalipto', label: 'Eucalipto', aliases: [], kind: 'arbol', baseFamiliarity: 2, familyFriendly: true },
  { id: 'pl_cerezo', label: 'Cerezo', aliases: [], kind: 'arbol', baseFamiliarity: 2, familyFriendly: true },
  { id: 'pl_haya', label: 'Haya', aliases: [], kind: 'arbol', baseFamiliarity: 3, familyFriendly: true },
  { id: 'pl_castano', label: 'Castaño', aliases: ['Castano'], kind: 'arbol', baseFamiliarity: 2, familyFriendly: true },
  { id: 'pl_jacaranda', label: 'Jacaranda', aliases: [], kind: 'arbol', baseFamiliarity: 4, familyFriendly: true },
  { id: 'pl_drago', label: 'Drago', aliases: ['Drago canario'], kind: 'arbol', baseFamiliarity: 4, familyFriendly: true },
  { id: 'pl_ginkgo', label: 'Ginkgo biloba', aliases: ['Ginkgo'], kind: 'arbol', baseFamiliarity: 5, familyFriendly: true },
  { id: 'pl_rosa', label: 'Rosa', aliases: [], kind: 'flor', baseFamiliarity: 1, familyFriendly: true },
  { id: 'pl_margarita', label: 'Margarita', aliases: [], kind: 'flor', baseFamiliarity: 1, familyFriendly: true },
  { id: 'pl_girasol', label: 'Girasol', aliases: [], kind: 'flor', baseFamiliarity: 1, familyFriendly: true },
  { id: 'pl_tulipan', label: 'Tulipán', aliases: ['Tulipan'], kind: 'flor', baseFamiliarity: 1, familyFriendly: true },
  { id: 'pl_clavel', label: 'Clavel', aliases: [], kind: 'flor', baseFamiliarity: 1, familyFriendly: true },
  { id: 'pl_orquidea', label: 'Orquídea', aliases: ['Orquidea'], kind: 'flor', baseFamiliarity: 2, familyFriendly: true },
  { id: 'pl_lavanda', label: 'Lavanda', aliases: [], kind: 'flor', baseFamiliarity: 1, familyFriendly: true },
  { id: 'pl_amapola', label: 'Amapola', aliases: [], kind: 'flor', baseFamiliarity: 2, familyFriendly: true },
  { id: 'pl_lirio', label: 'Lirio', aliases: [], kind: 'flor', baseFamiliarity: 2, familyFriendly: true },
  { id: 'pl_jazmin', label: 'Jazmín', aliases: ['Jazmin'], kind: 'flor', baseFamiliarity: 2, familyFriendly: true },
  { id: 'pl_hortensia', label: 'Hortensia', aliases: [], kind: 'flor', baseFamiliarity: 3, familyFriendly: true },
  { id: 'pl_dalia', label: 'Dalia', aliases: [], kind: 'flor', baseFamiliarity: 3, familyFriendly: true },
  { id: 'pl_azalea', label: 'Azalea', aliases: [], kind: 'flor', baseFamiliarity: 4, familyFriendly: true },
  { id: 'pl_edelweiss', label: 'Edelweiss', aliases: [], kind: 'flor', baseFamiliarity: 5, familyFriendly: true },
  { id: 'pl_cactus', label: 'Cactus', aliases: [], kind: 'planta', baseFamiliarity: 1, familyFriendly: true },
  { id: 'pl_aloe', label: 'Aloe vera', aliases: ['Áloe vera', 'Sábila'], kind: 'planta', baseFamiliarity: 1, familyFriendly: true },
  { id: 'pl_helecho', label: 'Helecho', aliases: [], kind: 'planta', baseFamiliarity: 2, familyFriendly: true },
  { id: 'pl_bambu', label: 'Bambú', aliases: ['Bambu'], kind: 'planta', baseFamiliarity: 1, familyFriendly: true },
  { id: 'pl_hiedra', label: 'Hiedra', aliases: [], kind: 'planta', baseFamiliarity: 2, familyFriendly: true },
  { id: 'pl_musgo', label: 'Musgo', aliases: [], kind: 'planta', baseFamiliarity: 2, familyFriendly: true },
  { id: 'pl_dionaea', label: 'Venus atrapamoscas', aliases: [], kind: 'planta', baseFamiliarity: 3, familyFriendly: true },
];

/**
 * Unified category lexicon for ALTO EL LÁPIZ.
 * Reuses curated, verified Spanish datasets from RARÍSIMO (READ-ONLY imports!)
 * and merges them with ALTO_RAW_LISTS_A and ALTO_RAW_LISTS_B so every one of
 * the 60 categories has rich local coverage and canonical duplicate aliases.
 */

import { ANIMALS, BODY_PARTS, GEO_CITIES, GEO_COUNTRIES } from '../rarisimo/datasetsGeoBio';
import {
  CINEMA_TV,
  EVERYDAY_OBJECTS,
  FOODS,
  HISTORY_FIGURES,
  LANDMARKS,
  MUSIC_INSTRUMENTS,
  SPORTS,
  VIDEOGAMES,
} from '../rarisimo/datasetsCultureTech';
import {
  BOARD_GAMES,
  CLOTHING_ITEMS,
  DESSERTS_AND_SWEETS,
  INSECTS,
  PROFESSIONS,
  TOOLS,
  VEHICLES,
} from '../rarisimo/datasetsExpansion6';
import { DRINKS, FLOWERS, TREES } from '../rarisimo/datasetsExpansion7';
import { LITERATURE_AUTHORS, PLANTS_AND_TREES } from '../rarisimo/datasetsRarisimo4';
import { ALTO_RAW_LISTS_A } from './wordListsPartA';
import { ALTO_RAW_LISTS_B } from './wordListsPartB';
import {
  getAltoStartingLetter,
  getAltoVariants,
  normalizeAltoText,
  singularizePhrase,
  stripLeadingArticle,
} from './matcher';

export interface AltoLexiconEntry {
  canonicalKey: string;
  label: string;
  startingLetter: string;
  forms: string[]; // normalized forms including aliases
}

export interface AltoCategoryLexicon {
  categoryId: string;
  entries: AltoLexiconEntry[];
  exactFormToEntry: Map<string, AltoLexiconEntry>;
  aliasToCanonical: Map<string, string>;
  countByLetter: Map<string, number>;
}

interface RawSeed {
  label: string;
  aliases?: string[];
}

function parsePipeList(list: string[] | undefined): RawSeed[] {
  if (!list) return [];
  const out: RawSeed[] = [];
  for (const raw of list) {
    const parts = raw.split('|').map((p) => p.trim()).filter(Boolean);
    if (parts.length === 0) continue;
    out.push({ label: parts[0], aliases: parts.slice(1) });
  }
  return out;
}

function fromRarisimo<T extends { label: string; aliases?: string[] }>(items: T[]): RawSeed[] {
  return items.map((i) => ({ label: i.label, aliases: i.aliases || [] }));
}

function buildCategoryLexicon(categoryId: string, seeds: RawSeed[]): AltoCategoryLexicon {
  const entryMap = new Map<string, AltoLexiconEntry>();
  const exactFormToEntry = new Map<string, AltoLexiconEntry>();
  const aliasToCanonical = new Map<string, string>();
  const countByLetter = new Map<string, number>();

  for (const seed of seeds) {
    const cleanLabel = seed.label.trim();
    if (!cleanLabel) continue;
    const normLabel = normalizeAltoText(cleanLabel);
    if (!normLabel) continue;
    const canonicalKey = singularizePhrase(stripLeadingArticle(normLabel)) || normLabel;
    const startingLetter = getAltoStartingLetter(cleanLabel);

    const formSet = new Set<string>();
    for (const v of getAltoVariants(normLabel)) formSet.add(v);
    for (const al of seed.aliases || []) {
      const alNorm = normalizeAltoText(al);
      if (!alNorm) continue;
      for (const v of getAltoVariants(alNorm)) formSet.add(v);
    }

    const existing = entryMap.get(canonicalKey);
    if (existing) {
      for (const f of formSet) {
        if (!existing.forms.includes(f)) existing.forms.push(f);
        exactFormToEntry.set(f, existing);
        aliasToCanonical.set(f, existing.canonicalKey);
      }
      continue;
    }

    const entry: AltoLexiconEntry = {
      canonicalKey,
      label: cleanLabel,
      startingLetter,
      forms: Array.from(formSet),
    };
    entryMap.set(canonicalKey, entry);
    for (const f of entry.forms) {
      exactFormToEntry.set(f, entry);
      aliasToCanonical.set(f, entry.canonicalKey);
    }
    if (startingLetter) {
      countByLetter.set(startingLetter, (countByLetter.get(startingLetter) || 0) + 1);
    }
  }

  return {
    categoryId,
    entries: Array.from(entryMap.values()),
    exactFormToEntry,
    aliasToCanonical,
    countByLetter,
  };
}

let cachedLexicons: Map<string, AltoCategoryLexicon> | null = null;

export function getAltoLexiconMap(): Map<string, AltoCategoryLexicon> {
  if (cachedLexicons) return cachedLexicons;

  const foodsByKind = (kind: string) => fromRarisimo(FOODS.filter((f) => f.kind === kind));
  const cinemaByFormat = (format: 'pelicula' | 'serie') =>
    fromRarisimo(CINEMA_TV.filter((c) => c.format === format));
  const objectsByRoom = (room: string) =>
    fromRarisimo(EVERYDAY_OBJECTS.filter((o) => o.room === room));

  const rawByCategory: Record<string, RawSeed[]> = {
    nombres: parsePipeList(ALTO_RAW_LISTS_A.nombres),
    apellidos: parsePipeList(ALTO_RAW_LISTS_A.apellidos),
    animales: [
      ...fromRarisimo(ANIMALS),
      ...fromRarisimo(INSECTS),
      ...parsePipeList(['Ballena', 'Caballo', 'Cerdo', 'Conejo', 'Delfín', 'Elefante', 'Foca', 'Gato', 'Hámster', 'Iguana', 'Jirafa', 'Koala', 'León', 'Lobo', 'Mono', 'Nutria', 'Oso', 'Oveja', 'Perro', 'Pingüino', 'Quetzal', 'Ratón', 'Serpiente', 'Tigre', 'Urraca', 'Vaca', 'Yegua', 'Zorro']),
    ],
    comidas: [
      ...fromRarisimo(FOODS),
      ...fromRarisimo(DESSERTS_AND_SWEETS),
      ...parsePipeList(ALTO_RAW_LISTS_B.cosas_comen_manos),
    ],
    frutas: [
      ...foodsByKind('fruta'),
      ...parsePipeList(ALTO_RAW_LISTS_B.frutas_extra),
    ],
    verduras: [
      ...foodsByKind('verdura'),
      ...parsePipeList(ALTO_RAW_LISTS_B.verduras_extra),
    ],
    bebidas: [
      ...fromRarisimo(DRINKS),
      ...parsePipeList(['Agua', 'Agua con gas', 'Agua mineral', 'Batido', 'Café', 'Café con leche', 'Cerveza', 'Chocolate caliente', 'Cóctel', 'Cava', 'Champán', 'Fanta', 'Gaseosa', 'Granizado', 'Horchata', 'Infusión', 'Jugo|Zumo', 'Kéfir', 'Leche', 'Limonada', 'Licor', 'Manzanilla', 'Mate', 'Mosto', 'Naranjada', 'Poleo', 'Refresco', 'Ron', 'Sangría', 'Sidra', 'Smoothie', 'Té', 'Tila', 'Tónica', 'Vermut', 'Vino', 'Vodka', 'Yogur líquido', 'Zumo']),
    ],
    postres: [
      ...fromRarisimo(DESSERTS_AND_SWEETS),
      ...foodsByKind('postre'),
      ...parsePipeList(['Arroz con leche', 'Bizcocho', 'Brownie', 'Buñuelo', 'Crema catalana', 'Crepe', 'Churros', 'Coulant', 'Cupcake', 'Donut|Rosquilla', 'Ensaimada', 'Flan', 'Filloa', 'Fruta', 'Galleta', 'Gelatina', 'Gofre', 'Helado', 'Hojaldre', 'Leche frita', 'Macedonia', 'Magdalena', 'Mazapán', 'Merengue', 'Mousse', 'Natillas', 'Napolitana', 'Orejuelas', 'Palmera', 'Pastel', 'Pionono', 'Polvorón', 'Profiteroles', 'Pudín', 'Quesada', 'Rosquilla', 'Roscón', 'Sorbete', 'Tarta', 'Tiramisú', 'Torrija', 'Trufa', 'Turrón', 'Yogur']),
    ],
    paises: fromRarisimo(GEO_COUNTRIES),
    ciudades: [
      ...fromRarisimo(GEO_CITIES),
      ...parsePipeList(['Alicante', 'Almería', 'Ávila', 'Barcelona', 'Bilbao', 'Burgos', 'Cádiz', 'Córdoba', 'Cuenca', 'Florencia', 'Gijón', 'Ginebra', 'Granada', 'Huelva', 'Huesca', 'Ibiza', 'Jerusalén', 'León', 'Lleida', 'Logroño', 'Madrid', 'Málaga', 'Murcia', 'Nápoles', 'Oviedo', 'Pamplona', 'Salamanca', 'San Sebastián', 'Santander', 'Segovia', 'Sevilla', 'Tarragona', 'Toledo', 'Valencia', 'Valladolid', 'Venecia', 'Vigo', 'Vitoria', 'Zaragoza']),
    ],
    lugares_famosos: [
      ...fromRarisimo(LANDMARKS),
      ...parsePipeList(['Alhambra', 'Big Ben', 'Coliseo', 'Chichén Itzá', 'Cristo Redentor', 'Central Park', 'Disneyland', 'Empire State', 'Fontana de Trevi', 'Gran Cañón', 'Guggenheim', 'Iguazú', 'Kremlin', 'Louvre', 'Machu Picchu', 'Mont Saint-Michel', 'Niágara', 'Notre Dame', 'Ópera de Sídney', 'Partenón', 'Petra', 'Pirámides de Giza', 'Puerta del Sol', 'Plaza Mayor', 'Retiro', 'Sagrada Familia', 'Stonehenge', 'Taj Mahal', 'Times Square', 'Torre Eiffel', 'Torre de Pisa', 'Vaticano', 'Versalles']),
    ],
    personas_famosas: [
      ...fromRarisimo(HISTORY_FIGURES),
      ...fromRarisimo(LITERATURE_AUTHORS),
      ...parsePipeList(ALTO_RAW_LISTS_A.cantantes),
      ...parsePipeList(ALTO_RAW_LISTS_B.deportistas),
    ],
    cantantes: parsePipeList(ALTO_RAW_LISTS_A.cantantes),
    artistas_musicales: [
      ...parsePipeList(ALTO_RAW_LISTS_A.cantantes),
      ...parsePipeList(ALTO_RAW_LISTS_A.grupos_musicales),
    ],
    grupos_musicales: parsePipeList(ALTO_RAW_LISTS_A.grupos_musicales),
    canciones: parsePipeList(ALTO_RAW_LISTS_A.canciones),
    peliculas: [
      ...cinemaByFormat('pelicula'),
      ...parsePipeList(['Avatar', 'Avengers|Vengadores', 'Barbie', 'Batman', 'Braveheart', 'Casablanca', 'Coco', 'Del Revés|Inside Out', 'Dune', 'El Padrino', 'El Rey León', 'El Señor de los Anillos', 'ET|E.T.', 'Forrest Gump', 'Frozen', 'Gladiator', 'Grease', 'Harry Potter', 'Inception|Origen', 'Indiana Jones', 'Interstellar', 'Joker', 'Jurassic Park|Parque Jurásico', 'Kill Bill', 'La La Land', 'Matrix', 'Memento', 'Nemo', 'Oppenheimer', 'Parásitos', 'Pulp Fiction', 'Ratatouille', 'Rocky', 'Shrek', 'Star Wars', 'Terminator', 'Titanic', 'Top Gun', 'Toy Story', 'Up', 'Vengadores', 'Zootrópolis']),
    ],
    series_tv: [
      ...cinemaByFormat('serie'),
      ...parsePipeList(['Aquí no hay quien viva', 'Águila Roja', 'Black Mirror', 'Breaking Bad', 'Cómo conocí a vuestra madre', 'Cuéntame', 'Dark', 'Dexter', 'Doctor Who', 'El Juego del Calamar', 'El Ministerio del Tiempo', 'Élite', 'Física o Química', 'Friends', 'Futurama', 'Glee', 'Gossip Girl', 'House', 'Juego de Tronos|Game of Thrones', 'La Casa de Papel', 'La Que Se Avecina', 'Lost|Perdidos', 'Los Serrano', 'Los Simpson', 'Merlí', 'Modern Family', 'Narcos', 'Naruto', 'One Piece', 'Paquita Salas', 'Peaky Blinders', 'Prison Break', 'Rick y Morty', 'Sherlock', 'Smallville', 'Soprano', 'Stranger Things', 'Suits', 'The Big Bang Theory', 'The Boys', 'The Crown', 'The Last of Us', 'The Mandalorian', 'The Office', 'The Walking Dead', 'True Detective', 'Velvet', 'Vikingos', 'You']),
    ],
    dibujos_animados: parsePipeList(ALTO_RAW_LISTS_A.dibujos_animados),
    personajes_ficcion: [
      ...parsePipeList(ALTO_RAW_LISTS_A.personajes_ficcion),
      ...parsePipeList(ALTO_RAW_LISTS_A.superheroes),
      ...parsePipeList(ALTO_RAW_LISTS_A.personajes_videojuegos),
    ],
    superheroes: parsePipeList(ALTO_RAW_LISTS_A.superheroes),
    videojuegos: fromRarisimo(VIDEOGAMES),
    personajes_videojuegos: parsePipeList(ALTO_RAW_LISTS_A.personajes_videojuegos),
    marcas: [
      ...parsePipeList(ALTO_RAW_LISTS_B.marcas),
      ...parsePipeList(ALTO_RAW_LISTS_B.marcas_ropa),
      ...parsePipeList(ALTO_RAW_LISTS_B.marcas_coches),
      ...parsePipeList(ALTO_RAW_LISTS_B.marcas_tecnologia),
    ],
    marcas_ropa: parsePipeList(ALTO_RAW_LISTS_B.marcas_ropa),
    marcas_coches: parsePipeList(ALTO_RAW_LISTS_B.marcas_coches),
    marcas_tecnologia: parsePipeList(ALTO_RAW_LISTS_B.marcas_tecnologia),
    tiendas: parsePipeList(ALTO_RAW_LISTS_B.tiendas),
    restaurantes: parsePipeList(ALTO_RAW_LISTS_B.restaurantes),
    deportes: fromRarisimo(SPORTS),
    deportistas: parsePipeList(ALTO_RAW_LISTS_B.deportistas),
    equipos_futbol: parsePipeList(ALTO_RAW_LISTS_B.equipos_futbol),
    profesiones: [
      ...fromRarisimo(PROFESSIONS),
      ...parsePipeList(['Abogado', 'Actor', 'Actriz', 'Agricultor', 'Albañil', 'Arquitecto', 'Astronauta', 'Barbero', 'Biólogo', 'Bombero', 'Camarero', 'Cantante', 'Carnicero', 'Carpintero', 'Cartero', 'Científico', 'Cocinero|Chef', 'Conductor', 'Dentista', 'Diseñador', 'Economista', 'Electricista', 'Enfermero', 'Entrenador', 'Escritor', 'Farmacéutico', 'Fontanero', 'Fotógrafo', 'Futbolista', 'Geólogo', 'Guía', 'Heladero', 'Herrero', 'Historiador', 'Ingeniero', 'Informático', 'Inspector', 'Jardinero', 'Juez', 'Joyero', 'Locutor', 'Maestro', 'Mecánico', 'Médico|Doctor', 'Músico', 'Notario', 'Obrero', 'Odontólogo', 'Panadero', 'Peluquero', 'Periodista', 'Pescador', 'Piloto', 'Pintor', 'Policía', 'Profesor', 'Programador', 'Psicólogo', 'Químico', 'Recepcionista', 'Reportero', 'Sastre', 'Secretario', 'Soldador', 'Taxista', 'Técnico', 'Traductor', 'Veterinario', 'Vigilante', 'Zapatero']),
    ],
    objetos: [
      ...fromRarisimo(EVERYDAY_OBJECTS),
      ...fromRarisimo(TOOLS),
      ...parsePipeList(ALTO_RAW_LISTS_B.objetos_hogar_extra),
      ...parsePipeList(ALTO_RAW_LISTS_B.material_escolar),
    ],
    objetos_hogar: [
      ...fromRarisimo(EVERYDAY_OBJECTS),
      ...parsePipeList(ALTO_RAW_LISTS_B.objetos_hogar_extra),
    ],
    utensilios_cocina: [
      ...objectsByRoom('cocina'),
      ...parsePipeList(ALTO_RAW_LISTS_B.utensilios_cocina_extra),
    ],
    prendas_ropa: [
      ...fromRarisimo(CLOTHING_ITEMS),
      ...parsePipeList(['Abrigo', 'Albornoz', 'Americana', 'Anorak', 'Bañador', 'Bata', 'Bermudas', 'Bikini', 'Blusa', 'Boina', 'Bota', 'Braga', 'Bufanda', 'Cazadora', 'Calcetín', 'Camisa', 'Camiseta', 'Chaleco', 'Chándal', 'Chaqueta', 'Cinturón', 'Corbata', 'Delantal', 'Falda', 'Gabardina', 'Gorra', 'Gorro', 'Guante', 'Jersey|Suéter', 'Leggins', 'Malla', 'Medias', 'Minifalda', 'Mono', 'Pajarita', 'Pantalón', 'Pañuelo', 'Parka', 'Pijama', 'Polo', 'Poncho', 'Saco', 'Sandalia', 'Sombrero', 'Sudadera', 'Sujetador', 'Traje', 'Túnica', 'Uniforme', 'Vaquero', 'Vestido', 'Zapatilla', 'Zapato']),
    ],
    accesorios: parsePipeList(ALTO_RAW_LISTS_B.accesorios),
    colores: parsePipeList(ALTO_RAW_LISTS_B.colores),
    flores: [
      ...fromRarisimo(FLOWERS),
      ...parsePipeList(['Amapola', 'Azalea', 'Azucena', 'Begonia', 'Buganvilla', 'Caléndula', 'Camelia', 'Clavel', 'Crisantemo', 'Dalia', 'Edelweiss', 'Flor de lis', 'Freesia', 'Gardenia', 'Geranio', 'Girasol', 'Gladiolo', 'Hibisco', 'Hortensia', 'Iris', 'Jacinto', 'Jazmín', 'Lavanda', 'Lila', 'Lirio', 'Loto', 'Madreselva', 'Magnolia', 'Margarita', 'Mimosa', 'Narciso', 'Nardo', 'Orquídea', 'Pensamiento', 'Peonía', 'Petunia', 'Prímula', 'Rosa', 'Tulipán', 'Verbena', 'Violeta', 'Zinnia']),
    ],
    arboles: [
      ...fromRarisimo(TREES),
      ...parsePipeList(['Abeto', 'Abedul', 'Almendro', 'Arce', 'Baobab', 'Castaño', 'Cedro', 'Cerezo', 'Ciprés', 'Encina', 'Eucalipto', 'Fresno', 'Haya', 'Jacaranda', 'Limonero', 'Manzano', 'Naranjo', 'Nogal', 'Olivo', 'Olmo', 'Palmera', 'Pino', 'Roble', 'Sauce', 'Secuoya']),
    ],
    plantas: [
      ...fromRarisimo(PLANTS_AND_TREES),
      ...fromRarisimo(FLOWERS),
      ...fromRarisimo(TREES),
      ...parsePipeList(['Albahaca', 'Aloe vera', 'Bambú', 'Cactus', 'Diente de león', 'Eucalipto', 'Helecho', 'Hiedra', 'Hierbabuena', 'Jazmín', 'Lavanda', 'Menta', 'Musgo', 'Orégano', 'Ortiga', 'Palmera', 'Romero', 'Sábila', 'Tomillo', 'Trébol', 'Yedra', 'Zarza']),
    ],
    partes_cuerpo: [
      ...fromRarisimo(BODY_PARTS),
      ...parsePipeList(['Abdomen', 'Antebrazo', 'Axila', 'Barbilla', 'Boca', 'Brazo', 'Cabeza', 'Cadera', 'Cejas', 'Cerebro', 'Cintura', 'Clavícula', 'Codo', 'Corazón', 'Costilla', 'Cráneo', 'Cuello', 'Dedo', 'Diente', 'Espalda', 'Estómago', 'Frente', 'Garganta', 'Hígado', 'Hombro', 'Hueso', 'Labio', 'Lengua', 'Mano', 'Mejilla', 'Mentón', 'Muñeca', 'Músculo', 'Nariz', 'Nuca', 'Oído', 'Ojo', 'Ombligo', 'Oreja', 'Párpado', 'Pecho', 'Pestaña', 'Pie', 'Pierna', 'Pulmón', 'Puño', 'Riñón', 'Rodilla', 'Talón', 'Tobillo', 'Torso', 'Uña']),
    ],
    instrumentos_musicales: [
      ...fromRarisimo(MUSIC_INSTRUMENTS),
      ...parsePipeList(['Acordeón', 'Arpa', 'Bajo', 'Batería', 'Bombo', 'Castañuelas', 'Clarinete', 'Contrabajo', 'Flauta', 'Gaita', 'Guitarra', 'Harmónica|Armónica', 'Laúd', 'Mandolina', 'Maracas', 'Oboe', 'Órgano', 'Pandereta', 'Piano', 'Saxofón', 'Tambor', 'Timbal', 'Triángulo', 'Trombón', 'Trompeta', 'Tuba', 'Ukelele', 'Violín', 'Violonchelo', 'Xilófono', 'Zambomba']),
    ],
    vehiculos: [
      ...fromRarisimo(VEHICLES),
      ...parsePipeList(['Ambulancia', 'Autobús', 'Autocar', 'Avión', 'Avioneta', 'Barca', 'Barco', 'Bicicleta|Bici', 'Buggy', 'Camión', 'Camioneta', 'Canoa', 'Caravana', 'Carro', 'Coche|Auto', 'Crucero', 'Dirigible', 'Escúter', 'Excavadora', 'Ferry', 'Furgoneta', 'Globo', 'Góndola', 'Grúa', 'Helicóptero', 'Jeep', 'Lancha', 'Limusina', 'Locomotora', 'Metro', 'Monopatín|Skate', 'Moto|Motocicleta', 'Nave', 'Patinete', 'Patrulla', 'Quad', 'Remolcador', 'Submarino', 'Taxi', 'Teleférico', 'Todo terreno', 'Tractor', 'Tranvía', 'Tren', 'Triciclo', 'Velero', 'Yate']),
    ],
    medios_transporte: [
      ...fromRarisimo(VEHICLES),
      ...parsePipeList(['Autobús', 'Avión', 'Barco', 'Bicicleta', 'Camión', 'Canoa', 'Carreta', 'Coche', 'Ferry', 'Globo aerostático', 'Helicóptero', 'Lancha', 'Metro', 'Monopatín', 'Motocicleta', 'Patinete', 'Submarino', 'Taxi', 'Teleférico', 'Tranvía', 'Tren', 'Velero']),
    ],
    material_escolar: parsePipeList(ALTO_RAW_LISTS_B.material_escolar),
    cosas_playa: parsePipeList(ALTO_RAW_LISTS_B.cosas_playa),
    cosas_supermercado: parsePipeList(ALTO_RAW_LISTS_B.cosas_supermercado),
    cosas_bano: [
      ...objectsByRoom('bano'),
      ...parsePipeList(ALTO_RAW_LISTS_B.cosas_bano),
    ],
    cosas_cocina: [
      ...objectsByRoom('cocina'),
      ...parsePipeList(ALTO_RAW_LISTS_B.utensilios_cocina_extra),
      ...parsePipeList(['Cafetera', 'Campana', 'Fregadero', 'Frigorífico|Nevera', 'Horno', 'Lavavajillas', 'Mesa', 'Microondas', 'Silla', 'Tostadora', 'Vitrocerámica']),
    ],
    cosas_dormitorio: [
      ...objectsByRoom('dormitorio'),
      ...parsePipeList(ALTO_RAW_LISTS_B.cosas_dormitorio),
    ],
    juguetes: [
      ...fromRarisimo(BOARD_GAMES),
      ...parsePipeList(ALTO_RAW_LISTS_B.juguetes),
    ],
    aficiones: parsePipeList(ALTO_RAW_LISTS_B.aficiones),
    cosas_ruido: parsePipeList(ALTO_RAW_LISTS_B.cosas_ruido),
    cosas_vuelan: parsePipeList(ALTO_RAW_LISTS_B.cosas_vuelan),
    cosas_frias: parsePipeList(ALTO_RAW_LISTS_B.cosas_frias),
    cosas_redondas: [
      ...fromRarisimo(EVERYDAY_OBJECTS.filter((o) => o.circular)),
      ...parsePipeList(ALTO_RAW_LISTS_B.cosas_redondas),
    ],
    cosas_comen_manos: parsePipeList(ALTO_RAW_LISTS_B.cosas_comen_manos),
    cosas_naturaleza: parsePipeList(ALTO_RAW_LISTS_B.cosas_naturaleza),
  };

  const map = new Map<string, AltoCategoryLexicon>();
  for (const [catId, seeds] of Object.entries(rawByCategory)) {
    map.set(catId, buildCategoryLexicon(catId, seeds));
  }
  cachedLexicons = map;
  return map;
}

export function getCategoryLexicon(categoryId: string): AltoCategoryLexicon | undefined {
  return getAltoLexiconMap().get(categoryId);
}

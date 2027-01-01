import type { AltoCategoryDef } from '../../types/altoElLapiz';

/**
 * Curated pool of 28 simple, classic, family-friendly Spanish categories
 * inspired by traditional paper-and-pencil STOP / BASTA.
 *
 * - Zero niche, room-specific, or overly narrow categories.
 * - Grouped into 6 balanced pillars (`themeGroup`) so every 10-category match
 *   mixes names, places, animals/nature, food, objects, and entertainment.
 * - Very similar pairs share a `conflictGroup` so they never appear together.
 */
export const ALTO_CATEGORIES: AltoCategoryDef[] = [
  // ── Nombres y personas ──────────────────────────────────────────────
  {
    id: 'nombres',
    label: 'Nombre',
    shortLabel: 'Nombre',
    hint: 'Nombre propio de persona',
    themeGroup: 'names',
    entityMode: 'named_entity',
  },
  {
    id: 'apellidos',
    label: 'Apellido',
    shortLabel: 'Apellido',
    hint: 'Apellido común o conocido',
    themeGroup: 'names',
    entityMode: 'named_entity',
  },
  {
    id: 'profesiones',
    label: 'Profesión',
    shortLabel: 'Profesión',
    hint: 'Oficio, carrera o trabajo',
    themeGroup: 'names',
    entityMode: 'dictionary',
  },
  {
    id: 'personas_famosas',
    label: 'Famoso',
    shortLabel: 'Famoso',
    hint: 'Persona famosa o personaje histórico',
    themeGroup: 'names',
    conflictGroup: 'celebrity-athlete',
    entityMode: 'named_entity',
  },
  {
    id: 'deportistas',
    label: 'Deportista',
    shortLabel: 'Deportista',
    hint: 'Atleta, futbolista o deportista conocido',
    themeGroup: 'names',
    conflictGroup: 'celebrity-athlete',
    entityMode: 'named_entity',
  },

  // ── Lugares ─────────────────────────────────────────────────────────
  {
    id: 'paises',
    label: 'País',
    shortLabel: 'País',
    hint: 'País del mundo',
    themeGroup: 'places',
    entityMode: 'named_entity',
  },
  {
    id: 'ciudades',
    label: 'Ciudad',
    shortLabel: 'Ciudad',
    hint: 'Ciudad o capital del mundo',
    themeGroup: 'places',
    entityMode: 'named_entity',
  },

  // ── Animales y naturaleza ───────────────────────────────────────────
  {
    id: 'animales',
    label: 'Animal',
    shortLabel: 'Animal',
    hint: 'Cualquier animal',
    themeGroup: 'nature',
    entityMode: 'dictionary',
    allowAnySpanishWordFallback: false,
  },
  {
    id: 'flores',
    label: 'Flor',
    shortLabel: 'Flor',
    hint: 'Tipo de flor conocida',
    themeGroup: 'nature',
    entityMode: 'dictionary',
  },
  {
    id: 'partes_cuerpo',
    label: 'Parte del cuerpo',
    shortLabel: 'Cuerpo',
    hint: 'Parte del cuerpo humano',
    themeGroup: 'nature',
    entityMode: 'dictionary',
  },

  // ── Comida y bebida ─────────────────────────────────────────────────
  {
    id: 'comidas',
    label: 'Comida',
    shortLabel: 'Comida',
    hint: 'Plato, alimento o comida cotidiana',
    themeGroup: 'food',
    entityMode: 'dictionary',
  },
  {
    id: 'frutas',
    label: 'Fruta',
    shortLabel: 'Fruta',
    hint: 'Fruta fresca o seca',
    themeGroup: 'food',
    entityMode: 'dictionary',
  },
  {
    id: 'verduras',
    label: 'Verdura',
    shortLabel: 'Verdura',
    hint: 'Verdura u hortaliza',
    themeGroup: 'food',
    entityMode: 'dictionary',
  },
  {
    id: 'bebidas',
    label: 'Bebida',
    shortLabel: 'Bebida',
    hint: 'Bebida fría o caliente',
    themeGroup: 'food',
    entityMode: 'dictionary',
  },
  {
    id: 'postres',
    label: 'Postre',
    shortLabel: 'Postre',
    hint: 'Dulce, tarta, helado o postre',
    themeGroup: 'food',
    entityMode: 'dictionary',
  },

  // ── Objetos y cosas cotidianas ──────────────────────────────────────
  {
    id: 'colores',
    label: 'Color',
    shortLabel: 'Color',
    hint: 'Color o tono conocido',
    themeGroup: 'objects',
    entityMode: 'dictionary',
  },
  {
    id: 'objetos',
    label: 'Objeto',
    shortLabel: 'Objeto',
    hint: 'Cualquier objeto cotidiano',
    themeGroup: 'objects',
    entityMode: 'dictionary',
  },
  {
    id: 'marcas',
    label: 'Marca conocida',
    shortLabel: 'Marca',
    hint: 'Marca comercial conocida',
    themeGroup: 'objects',
    entityMode: 'named_entity',
  },
  {
    id: 'vehiculos',
    label: 'Vehículo',
    shortLabel: 'Vehículo',
    hint: 'Coche, bici, barco, avión y más',
    themeGroup: 'objects',
    entityMode: 'dictionary',
  },
  {
    id: 'prendas_ropa',
    label: 'Prenda de ropa',
    shortLabel: 'Ropa',
    hint: 'Ropa o calzado',
    themeGroup: 'objects',
    entityMode: 'dictionary',
  },
  {
    id: 'instrumentos_musicales',
    label: 'Instrumento musical',
    shortLabel: 'Instrumento',
    hint: 'Instrumento de música',
    themeGroup: 'objects',
    entityMode: 'dictionary',
  },

  // ── Entretenimiento y deporte ───────────────────────────────────────
  {
    id: 'cantantes',
    label: 'Cantante',
    shortLabel: 'Cantante',
    hint: 'Cantante o solista conocido',
    themeGroup: 'entertainment',
    conflictGroup: 'music-performer',
    entityMode: 'named_entity',
  },
  {
    id: 'grupos_musicales',
    label: 'Grupo musical',
    shortLabel: 'Grupo',
    hint: 'Banda, dúo o grupo de música',
    themeGroup: 'entertainment',
    conflictGroup: 'music-performer',
    entityMode: 'named_entity',
  },
  {
    id: 'peliculas',
    label: 'Película',
    shortLabel: 'Película',
    hint: 'Título de una película',
    themeGroup: 'entertainment',
    conflictGroup: 'screen-title',
    entityMode: 'named_entity',
  },
  {
    id: 'series_tv',
    label: 'Serie',
    shortLabel: 'Serie',
    hint: 'Serie de televisión o plataforma',
    themeGroup: 'entertainment',
    conflictGroup: 'screen-title',
    entityMode: 'named_entity',
  },
  {
    id: 'personajes_ficcion',
    label: 'Personaje ficticio',
    shortLabel: 'Personaje',
    hint: 'Personaje de cine, tele, libros o cómics',
    themeGroup: 'entertainment',
    entityMode: 'named_entity',
  },
  {
    id: 'videojuegos',
    label: 'Videojuego',
    shortLabel: 'Videojuego',
    hint: 'Título de un videojuego',
    themeGroup: 'entertainment',
    entityMode: 'named_entity',
  },
  {
    id: 'deportes',
    label: 'Deporte',
    shortLabel: 'Deporte',
    hint: 'Cualquier deporte',
    themeGroup: 'entertainment',
    entityMode: 'dictionary',
  },
];

export const ALTO_CATEGORY_BY_ID = new Map<string, AltoCategoryDef>(
  ALTO_CATEGORIES.map((c) => [c.id, c])
);

export const ALTO_TOTAL_CATEGORIES = ALTO_CATEGORIES.length;

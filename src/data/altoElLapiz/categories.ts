import type { AltoCategoryDef } from '../../types/altoElLapiz';

/**
 * Curated pool of 16 simple, classic, family-friendly Spanish categories
 * inspired by traditional paper-and-pencil STOP / BASTA.
 *
 * Every match selects 10 distinct random categories from this pool with no
 * artificial restrictions between categories.
 */
export const ALTO_CATEGORIES: AltoCategoryDef[] = [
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
    label: 'Persona famosa',
    shortLabel: 'Famoso',
    hint: 'Famoso, deportista, actor, músico o figura pública',
    themeGroup: 'names',
    entityMode: 'named_entity',
  },
  {
    id: 'paises_o_ciudades',
    label: 'País o ciudad',
    shortLabel: 'Lugar',
    hint: 'País o ciudad del mundo',
    themeGroup: 'places',
    entityMode: 'named_entity',
  },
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
    id: 'comidas',
    label: 'Comida',
    shortLabel: 'Comida',
    hint: 'Plato, alimento, fruta, verdura o postre',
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
    label: 'Marca',
    shortLabel: 'Marca',
    hint: 'Marca comercial conocida',
    themeGroup: 'objects',
    entityMode: 'named_entity',
  },
  {
    id: 'prendas_ropa',
    label: 'Ropa',
    shortLabel: 'Ropa',
    hint: 'Prenda de ropa o calzado',
    themeGroup: 'objects',
    entityMode: 'dictionary',
  },
  {
    id: 'peliculas_o_series',
    label: 'Película o serie',
    shortLabel: 'Cine / Serie',
    hint: 'Título de película o serie de TV / streaming',
    themeGroup: 'entertainment',
    entityMode: 'named_entity',
  },
  {
    id: 'cantantes_o_grupos',
    label: 'Cantante o grupo musical',
    shortLabel: 'Música',
    hint: 'Solista, banda o grupo musical',
    themeGroup: 'entertainment',
    entityMode: 'named_entity',
  },
  {
    id: 'personajes_ficcion',
    label: 'Personaje ficticio',
    shortLabel: 'Personaje',
    hint: 'Cine, series, dibujos, cómics, libros o videojuegos',
    themeGroup: 'entertainment',
    entityMode: 'named_entity',
  },
  {
    id: 'deportes',
    label: 'Deporte',
    shortLabel: 'Deporte',
    hint: 'Deporte o disciplina deportiva',
    themeGroup: 'entertainment',
    entityMode: 'dictionary',
  },
];

export const ALTO_CATEGORY_BY_ID = new Map<string, AltoCategoryDef>(
  ALTO_CATEGORIES.map((c) => [c.id, c])
);

export const ALTO_TOTAL_CATEGORIES = ALTO_CATEGORIES.length;

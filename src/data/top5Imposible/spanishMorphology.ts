/**
 * Spanish morphology, polarity, antonym, action-frame, and semantic equivalence
 * utilities for LA RESPUESTA POPULAR's deterministic 5-layer validator.
 *
 * Design rules:
 * - Zero generative AI; 100% deterministic, reproducible, explainable, and fast (<1ms).
 * - Never erases negation ("no abrir" != "abrir"; "no abrir" == "cerrar").
 * - Distinguishes reflexive/self actions ("quemarse", "me quemo", "quemarte")
 *   from transitive external-object actions ("quemar la ropa", "quemar la camisa").
 * - Distinguishes related-but-different concepts ("cortina" != "persiana",
 *   "arrugarse" != "quemarse" != "romperse").
 */

export const NEGATION_TOKENS = new Set([
  'no',
  'ni',
  'sin',
  'nunca',
  'jamas',
  'tampoco',
  'ningun',
  'ninguna',
  'ninguno',
  'ningunos',
  'ningunas',
  'nada',
  'nadie',
]);

/** Safe Spanish loanword & orthographic variants */
export const SAFE_TOKEN_VARIANTS: Record<string, string> = {
  mahonesa: 'mayonesa',
  yogurt: 'yogur',
  yoghurt: 'yogur',
  shampoo: 'champu',
  zombie: 'zombi',
  zombies: 'zombis',
  futball: 'futbol',
  football: 'futbol',
  tictac: 'tic tac',
  postit: 'post it',
  postits: 'post it',
  tele: 'tv',
  bici: 'bicicleta',
  moto: 'motocicleta',
  peli: 'pelicula',
  boli: 'boligrafo',
  refri: 'refrigerador',
  compu: 'computadora',
  celu: 'celular',
  captus: 'cactus',
  tv: 'television',
};

/** Harmless function words / prepositions / articles / conjunctions (NOT negation!) */
export const FUNCTION_WORDS = new Set([
  'de', 'del', 'la', 'el', 'los', 'las', 'un', 'una', 'unos', 'unas',
  'al', 'en', 'con', 'por', 'para', 'y', 'o', 'u', 'e', 'a', 'que', 'si',
  'mi', 'tu', 'su', 'mis', 'tus', 'sus', 'nuestro', 'nuestra', 'vuestro', 'vuestra',
  'este', 'esta', 'estos', 'estas', 'ese', 'esa', 'esos', 'esas',
  'algo', 'alguien', 'algun', 'alguna', 'algunos', 'algunas',
  'como', 'cuando', 'donde', 'pero', 'sino', 'hasta', 'desde', 'sobre', 'entre',
  'solo', 'solamente', 'ya', 'aun', 'todavia', 'quiza', 'quizas', 'tal', 'vez',
  'puedes', 'puede', 'pueden', 'puedo', 'debes', 'debe', 'tienes', 'tengo',
  'hace', 'hay', 'van', 'vas', 'voy', 'va', 'muy',
]);

/** Proclitic reflexive/object pronouns */
export const REFLEXIVE_PROCLITICS = new Set(['me', 'te', 'se', 'nos', 'os']);
export const OBJECT_PROCLITICS = new Set(['lo', 'la', 'los', 'las', 'le', 'les']);

/**
 * Harmless degree / intensifier / aspectual tokens that preserve core meaning
 * (e.g., "la ropa se arruga más" == "la ropa se arruga", "se arruga mucho" == "se arruga").
 * NOTE: Never put negation words here!
 */
export const INTENSIFIER_TOKENS = new Set([
  'mas',
  'mucho',
  'mucha',
  'muchos',
  'muchas',
  'muchisimo',
  'muchisima',
  'demasiado',
  'demasiada',
  'demasiados',
  'demasiadas',
  'bastante',
  'bastantes',
  'super',
  'totalmente',
  'completamente',
  'entero',
  'entera',
  'bien',
  'muy',
  'poco',
  'poquito',
  'un',
  'otra',
  'otro',
  'otras',
  'otros',
  'nuevo',
  'nueva',
  'nuevas',
  'nuevos',
  'todavia',
  'aun',
  'seguido',
  'siempre',
  'muchas',
  'veces',
  'rapido',
  'rapidamente',
  'prisa',
  'deprisa',
  'peor',
  'todavia',
  'incluso',
  'extremadamente',
  'hiper',
  'ultra',
  'todo',
  'toda',
  'todos',
  'todas',
]);

/**
 * Copular / light / resultative support verbs stripped ONLY when paired with a
 * real action lemma or content noun (e.g., "queda más arrugada" -> "arrugar",
 * "se forman arrugas" -> "arrugar", "sufrir una quemadura" -> "quemar").
 */
export const LIGHT_VERB_LEMMAS = new Set([
  'quedar',
  'estar',
  'ser',
  'poner', // Note: stripped as light verb ONLY alongside a state adjective/participle
  'volver',
  'resultar',
  'formar',
  'salir',
  'aparecer',
  'producir',
  'sufrir',
  'tener',
  'hacer',
  'dar',
  'acabar',
  'terminar',
  'empezar',
  'comenzar',
  'seguir',
  'parecer',
  'provocar',
  'causar',
  'generar',
  'dejar',
]);

/** Body parts — burning/hurting your own body part counts as SELF-reflexive ("quemarse la mano" == "quemarse"). */
export const BODY_PART_TOKENS = new Set([
  'mano', 'dedo', 'brazo', 'piel', 'cara', 'pie', 'pierna', 'cabeza', 'cuerpo',
  'ojo', 'boca', 'nariz', 'oreja', 'cuello', 'espalda', 'rodilla', 'codo',
  'muneca', 'tobillo', 'hombro', 'barriga', 'estomago', 'panza', 'lengua', 'labio',
  'pelo', 'cabello', 'una', 'diente', 'muela', 'garganta', 'pecho',
]);

/** Garment hypernyms vs specific garments */
export const GARMENT_HYPERNYMS = new Set(['ropa', 'prenda', 'indumentaria', 'vestimenta']);
export const SPECIFIC_GARMENTS = new Set([
  'camisa', 'camiseta', 'blusa', 'jersey', 'sueter', 'sudadera', 'chaqueta',
  'cazadora', 'abrigo', 'pantalon', 'vaquero', 'falda', 'vestido', 'traje',
  'falda', 'corbata', 'panuelo', 'bufanda', 'calcetin', 'media', 'sabana',
  'mantel', 'toalla', 'pijama', 'polo', 'chaleco', 'bata',
]);

/**
 * Antonym pairs (normalized verb/adjective lemmas).
 * Positive input vs positive candidate with opposite pair -> REJECT!
 * Negated input vs positive candidate with opposite pair -> EQUIVALENT ("no abrir" == "cerrar")!
 */
export const ANTONYM_PAIRS: ReadonlyArray<readonly [string, string]> = [
  ['abrir', 'cerrar'],
  ['abrir', 'echar'],
  ['abrir', 'correr'], // handled contextually when object is cortina/persiana
  ['subir', 'bajar'],
  ['encender', 'apagar'],
  ['prender', 'apagar'],
  ['enchufar', 'desenchufar'],
  ['conectar', 'desconectar'],
  ['activar', 'desactivar'],
  ['poner', 'quitar'],
  ['ponerse', 'quitarse'],
  ['entrar', 'salir'],
  ['dar', 'recibir'],
  ['comprar', 'vender'],
  ['ganar', 'perder'],
  ['arrugar', 'planchar'],
  ['arrugar', 'alisar'],
  ['limpiar', 'ensuciar'],
  ['limpio', 'sucio'],
  ['llenar', 'vaciar'],
  ['lleno', 'vacio'],
  ['calentar', 'enfriar'],
  ['caliente', 'frio'],
  ['aumentar', 'reducir'],
  ['aumentar', 'disminuir'],
  ['mejorar', 'empeorar'],
  ['construir', 'destruir'],
  ['crear', 'borrar'],
  ['recordar', 'olvidar'],
  ['empezar', 'terminar'],
  ['comenzar', 'acabar'],
  ['hablar', 'callar'],
  ['reir', 'llorar'],
  ['dormir', 'despertar'],
  ['mojar', 'secar'],
  ['mojado', 'seco'],
  ['atar', 'desatar'],
  ['vestir', 'desvestir'],
  ['cargar', 'descargar'],
  ['acercar', 'alejar'],
  ['aceptar', 'rechazar'],
  ['permitir', 'prohibir'],
  ['encontrar', 'perder'],
  ['guardar', 'sacar'],
  ['levantar', 'sentar'],
  ['levantar', 'acostar'],
  ['despertar', 'dormir'],
  ['romper', 'arreglar'],
  ['romper', 'reparar'],
  ['estropear', 'arreglar'],
  ['subir', 'descender'],
  ['avanzar', 'retroceder'],
  ['acelerar', 'frenar'],
  ['entrar', 'irse'],
  ['venir', 'irse'],
  ['llegar', 'irse'],
  ['amar', 'odiar'],
  ['gustar', 'odiar'],
  ['querer', 'odiar'],
  ['grande', 'pequeno'],
  ['alto', 'bajo'],
  ['largo', 'corto'],
  ['rapido', 'lento'],
  ['nuevo', 'viejo'],
  ['bueno', 'malo'],
  ['claro', 'oscuro'],
  ['facil', 'dificil'],
  ['barato', 'caro'],
  ['llorar', 'reir'],
  ['sonreir', 'llorar'],
  ['tapar', 'destapar'],
  ['tapar', 'abrir'],
  ['cubrir', 'descubrir'],
  ['cerrar', 'destapar'],
];

/**
 * Check if two lemmas are antonyms.
 * NOTE: `abrir`/`correr` is only an antonym when paired with window-covering nouns (cortina/estor),
 * because "correr" in sports means running, not drawing curtains!
 */
export function areLemmasAntonyms(
  a: string,
  b: string,
  sharedObjects: Set<string> = new Set()
): boolean {
  if (!a || !b || a === b) return false;
  for (const [x, y] of ANTONYM_PAIRS) {
    if ((a === x && b === y) || (a === y && b === x)) {
      if ((x === 'abrir' && y === 'correr') || (x === 'correr' && y === 'abrir')) {
        return sharedObjects.has('cortina') || sharedObjects.has('visillo') || sharedObjects.has('estor');
      }
      if ((x === 'abrir' && y === 'echar') || (x === 'echar' && y === 'abrir')) {
        return (
          sharedObjects.has('cortina') ||
          sharedObjects.has('visillo') ||
          sharedObjects.has('estor') ||
          sharedObjects.has('persiana') ||
          sharedObjects.has('llave') ||
          sharedObjects.has('cierre') ||
          sharedObjects.has('pestillo')
        );
      }
      return true;
    }
  }
  return false;
}

/**
 * Protected distinct-concept groups: terms inside the same group are RELATED
 * but DIFFERENT objects/consequences and must NEVER cross-match as equivalent.
 */
export const PROTECTED_DISTINCT_GROUPS: ReadonlyArray<ReadonlyArray<string>> = [
  // Window coverings & window parts
  ['cortina', 'persiana', 'estor', 'toldo', 'contraventana', 'visillo', 'ventana', 'cristal', 'reja', 'mosquitera'],
  // Ironing / laundry damage consequences (NEVER conflate wrinkle vs burn vs tear vs stain vs shrink!)
  ['arrugar', 'quemar', 'romper', 'manchar', 'encoger', 'destenir', 'mojar', 'marcar', 'brillar', 'perforar'],
  // Household mistakes
  ['desenchufar', 'romper', 'derramar', 'quemar', 'inundar', 'olvidar'],
  // Pets / common animals
  ['perro', 'gato', 'pajaro', 'pez', 'conejo', 'hamster', 'tortuga', 'caballo', 'vaca', 'oveja', 'cerdo', 'pollo', 'pato', 'oso', 'leon', 'tigre', 'lobo', 'zorro', 'serpiente', 'rana'],
  // Specific garments (distinct clothing items; true synonyms like chaqueta/cazadora excluded!)
  ['camisa', 'camiseta', 'jersey', 'sudadera', 'abrigo', 'chaqueta', 'pantalon', 'falda', 'vestido', 'bufanda', 'gorro', 'gorra', 'guante', 'calcetin', 'zapato', 'zapatilla', 'bota', 'sandalia', 'corbata', 'pajarita', 'pijama', 'banador', 'traje'],
  // Drinks (true synonyms like zumo/jugo excluded!)
  ['cafe', 'te', 'chocolate', 'leche', 'agua', 'zumo', 'refresco', 'cerveza', 'vino', 'batido', 'limonada'],
  // Vehicles
  ['avion', 'tren', 'autobus', 'barco', 'coche', 'moto', 'bicicleta', 'patinete', 'metro', 'tranvia', 'taxi', 'helicoptero', 'camion', 'furgoneta', 'submarino'],
  // Tableware & cookware
  ['cuchara', 'tenedor', 'cuchillo', 'plato', 'vaso', 'taza', 'copa', 'sarten', 'olla', 'cazuela', 'cuenco', 'bol', 'jarra'],
  // Body parts
  ['mano', 'pie', 'cabeza', 'ojo', 'oreja', 'boca', 'nariz', 'dedo', 'pierna', 'brazo', 'espalda', 'rodilla', 'codo', 'cuello', 'hombro', 'diente', 'lengua', 'estomago'],
  // Furniture
  ['mesa', 'silla', 'sofa', 'sillon', 'cama', 'armario', 'estanteria', 'escritorio', 'taburete', 'banco', 'mesita', 'comoda', 'espejo', 'cuadro', 'alfombra'],
  // Tech devices (true synonyms like telefono/movil excluded!)
  ['movil', 'ordenador', 'tablet', 'television', 'reloj', 'cargador', 'auriculares', 'altavoz', 'raton', 'teclado', 'impresora', 'camara', 'consola', 'microondas', 'lavadora', 'secadora', 'tostadora', 'cafetera', 'nevera', 'horno', 'plancha', 'ventilador', 'aspiradora', 'secador'],
  // Seasons
  ['primavera', 'verano', 'otono', 'invierno'],
  // Days of week
  ['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo'],
  // Colors
  ['rojo', 'azul', 'verde', 'amarillo', 'negro', 'blanco', 'gris', 'rosa', 'morado', 'violeta', 'naranja', 'marron', 'beige', 'turquesa', 'dorado', 'plateado'],
  // Rooms (true synonyms like dormitorio/habitacion excluded!)
  ['cocina', 'salon', 'dormitorio', 'bano', 'pasillo', 'garaje', 'jardin', 'terraza', 'balcon', 'despacho', 'trastero', 'sotano', 'atico'],
  // Weather
  ['lluvia', 'nieve', 'granizo', 'viento', 'tormenta', 'niebla', 'calor', 'frio', 'sol', 'trueno', 'rayo'],
  // Time units
  ['segundo', 'minuto', 'hora', 'dia', 'semana', 'mes', 'ano', 'decada', 'siglo'],
];

const PROTECTED_GROUPS_BY_TERM = new Map<string, number[]>();
PROTECTED_DISTINCT_GROUPS.forEach((group, idx) => {
  for (const term of group) {
    const list = PROTECTED_GROUPS_BY_TERM.get(term) ?? [];
    list.push(idx);
    PROTECTED_GROUPS_BY_TERM.set(term, list);
  }
});

/** Check if term A and term B are distinct siblings in the same protected group. */
export function areProtectedDistinctConcepts(a: string, b: string): boolean {
  if (!a || !b || a === b) return false;
  const ga = PROTECTED_GROUPS_BY_TERM.get(a);
  const gb = PROTECTED_GROUPS_BY_TERM.get(b);
  if (!ga || !gb) return false;
  for (const id of ga) {
    if (gb.includes(id)) return true;
  }
  return false;
}

/**
 * Context-scoped action verb equivalence groups.
 * These are checked ONLY when objects are compatible and no antonym / protected conflict exists.
 */
export const ACTION_SYNONYM_GROUPS: ReadonlyArray<{
  verbs: ReadonlyArray<string>;
  /** Optional object constraint: if set, equivalence ONLY applies when object matches one of these. */
  onlyWithObjects?: ReadonlyArray<string>;
}> = [
  // Window coverings: "echar las cortinas" == "cerrar las cortinas" == "correr las cortinas" == "tapar con las cortinas"
  {
    verbs: ['echar', 'cerrar', 'correr', 'tapar', 'cubrir'],
    onlyWithObjects: ['cortina', 'visillo', 'estor'],
  },
  // Blinds: "bajar la persiana" == "cerrar la persiana" == "echar la persiana"
  {
    verbs: ['bajar', 'cerrar', 'echar', 'tapar'],
    onlyWithObjects: ['persiana', 'toldo', 'contraventana'],
  },
  // Opening window coverings / doors / boxes
  {
    verbs: ['abrir', 'destapar', 'descorrer'],
    onlyWithObjects: ['cortina', 'ventana', 'puerta', 'tapa', 'caja'],
  },
  {
    verbs: ['subir', 'levantar', 'abrir'],
    onlyWithObjects: ['persiana', 'toldo'],
  },
  // General everyday verb synonyms (safe across contexts)
  { verbs: ['encender', 'prender', 'activar'] },
  { verbs: ['apagar', 'desactivar'] },
  { verbs: ['desenchufar', 'desconectar'] },
  { verbs: ['tirar', 'lanzar', 'arrojar', 'aventar'] },
  { verbs: ['romper', 'quebrar', 'partir', 'destrozar'] },
  { verbs: ['estropear', 'danar', 'averiar', 'arruinar'] },
  { verbs: ['arreglar', 'reparar', 'componer'] },
  { verbs: ['comprar', 'adquirir'] },
  { verbs: ['caminar', 'andar', 'pasear'] },
  { verbs: ['gritar', 'chillar', 'berrear', 'vocear'] },
  { verbs: ['mover', 'desplazar', 'apartar'] },
  { verbs: ['tapar', 'cubrir'] },
  { verbs: ['sujetar', 'agarrar', 'sostener', 'coger'] },
  { verbs: ['derramar', 'volcar', 'verter'] },
  { verbs: ['estirar', 'extender'] },
  { verbs: ['conducir', 'manejar', 'pilotar'] },
  { verbs: ['pagar', 'abonar'] },
  { verbs: ['llamar', 'telefonear'] },
  { verbs: ['huir', 'escapar'] },
  { verbs: ['pulsar', 'apretar', 'presionar', 'oprimir'] },
  { verbs: ['avisar', 'advertir', 'alertar', 'notificar'] },
  { verbs: ['parar', 'detener', 'frenar'] },
  { verbs: ['elegir', 'escoger', 'seleccionar'] },
  { verbs: ['cambiar', 'sustituir', 'reemplazar'] },
  { verbs: ['comprobar', 'revisar', 'verificar', 'chequear'] },
  { verbs: ['mirar', 'observar'] },
  { verbs: ['esconder', 'ocultar'] },
  { verbs: ['empezar', 'comenzar', 'iniciar'] },
  { verbs: ['terminar', 'acabar', 'finalizar'] },
  { verbs: ['quitar', 'retirar'] },
  { verbs: ['ponerse', 'vestir'] },
  { verbs: ['duchar', 'banar'] },
  { verbs: ['bajar', 'descender'] },
  { verbs: ['subir', 'ascender'] },
  { verbs: ['encontrar', 'hallar'] },
  { verbs: ['buscar', 'procurar'] },
  { verbs: ['entender', 'comprender'] },
  { verbs: ['contestar', 'responder'] },
  { verbs: ['preguntar', 'consultar'] },
  { verbs: ['olvidar', 'descuidar'] },
  { verbs: ['retrasar', 'tardar', 'demorar'] },
  { verbs: ['enfadar', 'enojar', 'molestar', 'cabrear'] },
  { verbs: ['asustar', 'espantar', 'atemorizar'] },
  { verbs: ['descansar', 'reposar'] },
  { verbs: ['limpiar', 'asear'] },
  { verbs: ['beber', 'tomar'] },
  { verbs: ['dar', 'entregar', 'brindar'] },
  { verbs: ['recibir', 'obtener'] },
  { verbs: ['guardar', 'almacenar', 'conservar'] },
  { verbs: ['devolver', 'regresar'] },
  { verbs: ['girar', 'voltear', 'rotar'] },
  { verbs: ['cocinar', 'guisar'] },
  { verbs: ['cortar', 'rebanar', 'trocear'] },
  { verbs: ['pegar', 'golpear'] },
  { verbs: ['pelear', 'luchar', 'renir'] },
  { verbs: ['reir', 'carcajear'] },
  { verbs: ['llorar', 'sollozar'] },
  { verbs: ['hablar', 'conversar', 'charlar', 'platicar'] },
  { verbs: ['quitar', 'sacar'] },
  { verbs: ['olvidar', 'dejar'] }, // scoped? check below
];

/**
 * Check if two normalized verb lemmas are semantically equivalent given the shared object nouns.
 */
export function areVerbLemmasEquivalent(
  v1: string,
  v2: string,
  objectSet: Set<string>
): boolean {
  if (!v1 || !v2) return false;
  if (v1 === v2) return true;
  if (areLemmasAntonyms(v1, v2, objectSet)) return false;

  for (const group of ACTION_SYNONYM_GROUPS) {
    if (group.onlyWithObjects && group.onlyWithObjects.length > 0) {
      const hasAllowedObject = group.onlyWithObjects.some((o) => objectSet.has(o));
      if (!hasAllowedObject) continue;
    }
    if (group.verbs.includes(v1) && group.verbs.includes(v2)) {
      return true;
    }
  }
  return false;
}

/**
 * Explicit Spanish noun/adjective/irregular-verb -> canonical verb lemma dictionary.
 * Covers everyday actions, consequences, feelings, and irregular conjugations.
 */
const DERIVATIONAL_TO_VERB: Record<string, string> = {
  // arrugar
  arruga: 'arrugar', arrugas: 'arrugar', arrugado: 'arrugar', arrugada: 'arrugar',
  arrugados: 'arrugar', arrugadas: 'arrugar', arrugo: 'arrugar', arrugue: 'arrugar',
  // quemar
  quemadura: 'quemar', quemaduras: 'quemar', quemado: 'quemar', quemada: 'quemar',
  quemados: 'quemar', quemadas: 'quemar', quemo: 'quemar', quemas: 'quemar',
  quema: 'quemar', quemamos: 'quemar', queman: 'quemar', queme: 'quemar',
  quemaste: 'quemar', quemo_: 'quemar', quemando: 'quemar', quemarse: 'quemar',
  quemarte: 'quemar', quemarme: 'quemar', quemarnos: 'quemar',
  // manchar
  mancha: 'manchar', manchas: 'manchar', manchado: 'manchar', manchada: 'manchar',
  manchados: 'manchar', manchadas: 'manchar', mancho: 'manchar', manche: 'manchar',
  // romper
  roto: 'romper', rota: 'romper', rotos: 'romper', rotas: 'romper',
  rotura: 'romper', roturas: 'romper', rompo: 'romper', rompes: 'romper',
  rompe: 'romper', rompemos: 'romper', rompen: 'romper', rompi: 'romper',
  rompiendo: 'romper',
  // encoger
  encogido: 'encoger', encogida: 'encoger', encoge: 'encoger', encojo: 'encoger',
  encogen: 'encoger', encogimiento: 'encoger',
  // destenir
  destenido: 'destenir', destenida: 'destenir', destine: 'destenir', destinen: 'destenir',
  // marcar
  marca: 'marcar', marcas: 'marcar', marcado: 'marcar', marcada: 'marcar',
  marcados: 'marcar', marcadas: 'marcar',
  // cerrar
  cierro: 'cerrar', cierras: 'cerrar', cierra: 'cerrar', cerramos: 'cerrar',
  cierran: 'cerrar', cierre: 'cerrar', cerrado: 'cerrar', cerrada: 'cerrar',
  cerrados: 'cerrar', cerradas: 'cerrar', cerrando: 'cerrar',
  // abrir
  abro: 'abrir', abres: 'abrir', abre: 'abrir', abrimos: 'abrir', abren: 'abrir',
  abierto: 'abrir', abierta: 'abrir', abiertos: 'abrir', abiertas: 'abrir', abriendo: 'abrir',
  // echar
  echo: 'echar', echas: 'echar', echa: 'echar', echamos: 'echar', echan: 'echar',
  echado: 'echar', echada: 'echar', echando: 'echar',
  // correr
  corro: 'correr', corres: 'correr', corre: 'correr', corremos: 'correr', corren: 'correr',
  corrido: 'correr', corrida: 'correr', corriendo: 'correr',
  // bajar / subir
  bajo: 'bajar', bajas: 'bajar', baja: 'bajar', bajamos: 'bajar', bajan: 'bajar',
  bajado: 'bajar', bajada: 'bajar', bajando: 'bajar',
  subo: 'subir', subes: 'subir', sube: 'subir', subimos: 'subir', suben: 'subir',
  subido: 'subir', subida: 'subir', subiendo: 'subir',
  // poner / quitar
  pongo: 'poner', pones: 'poner', pone: 'poner', ponemos: 'poner', ponen: 'poner',
  puesto: 'poner', puesta: 'poner', puestos: 'poner', puestas: 'poner', poniendo: 'poner',
  quito: 'quitar', quitas: 'quitar', quita: 'quitar', quitamos: 'quitar', quitan: 'quitar',
  quitado: 'quitar', quitada: 'quitar', quitando: 'quitar',
  // hacer / formar / quedar
  hago: 'hacer', haces: 'hacer', hace: 'hacer', hacemos: 'hacer', hacen: 'hacer',
  hecho: 'hacer', hecha: 'hacer', haciendo: 'hacer', hice: 'hacer', hizo: 'hacer',
  formo: 'formar', forma: 'formar', forman: 'formar', formando: 'formar',
  queda: 'quedar', quedo: 'quedar', quedan: 'quedar', quedas: 'quedar', quedando: 'quedar',
  // tener / estar / ser / ir / salir / venir / caer / dormir / perder
  tengo: 'tener', tienes: 'tener', tiene: 'tener', tenemos: 'tener', tienen: 'tener',
  estoy: 'estar', estas: 'estar', esta: 'estar', estamos: 'estar', estan: 'estar',
  soy: 'ser', eres: 'ser', es: 'ser', somos: 'ser', son: 'ser', era: 'ser', fue: 'ser',
  voy: 'ir', vas: 'ir', va: 'ir', vamos: 'ir', van: 'ir', fui: 'ir', yendo: 'ir',
  salgo: 'salir', sales: 'salir', sale: 'salir', salimos: 'salir', salen: 'salir',
  vengo: 'venir', vienes: 'venir', viene: 'venir', venimos: 'venir', vienen: 'venir',
  caigo: 'caer', caes: 'caer', cae: 'caer', caemos: 'caer', caen: 'caer',
  caida: 'caer', caido: 'caer', caida_: 'caer', cayendo: 'caer',
  duermo: 'dormir', duermes: 'dormir', duerme: 'dormir', dormimos: 'dormir', duermen: 'dormir',
  dormido: 'dormir', dormida: 'dormir', durmiendo: 'dormir',
  pierdo: 'perder', pierdes: 'perder', pierde: 'perder', perdemos: 'perder', pierden: 'perder',
  perdido: 'perder', perdida: 'perder', perdiendo: 'perder',
  // encender / apagar / enchufar / desenchufar
  enciendo: 'encender', enciendes: 'encender', enciende: 'encender', encendido: 'encender', encendida: 'encender',
  apago: 'apagar', apagas: 'apagar', apaga: 'apagar', apagado: 'apagar', apagada: 'apagar',
  desenchufado: 'desenchufar', desenchufada: 'desenchufar', desenchufo: 'desenchufar', desenchufa: 'desenchufar',
  enchufado: 'enchufar', enchufada: 'enchufar', enchufo: 'enchufar', enchufa: 'enchufar',
  // mojar / secar / limpiar / ensuciar
  mojado: 'mojar', mojada: 'mojar', mojo: 'mojar', moja: 'mojar',
  seco: 'secar', seca: 'secar', secado: 'secar', secada: 'secar',
  limpio: 'limpiar', limpia: 'limpiar', limpieza: 'limpiar', limpiado: 'limpiar',
  sucio: 'ensuciar', sucia: 'ensuciar', suciedad: 'ensuciar', ensuciado: 'ensuciar',
  // golpe / corte / olvido / retraso / enfado / susto / estres / cansancio / risa / llanto
  golpe: 'golpear', golpes: 'golpear', golpeado: 'golpear', golpeada: 'golpear',
  corte: 'cortar', cortes: 'cortar', cortado: 'cortar', cortada: 'cortar',
  olvido: 'olvidar', olvidado: 'olvidar', olvidada: 'olvidar', olvido_: 'olvidar',
  retraso: 'retrasar', retrasado: 'retrasar', retrasada: 'retrasar',
  enfado: 'enfadar', enfadado: 'enfadar', enfadada: 'enfadar',
  susto: 'asustar', asustado: 'asustar', asustada: 'asustar',
  estres: 'estresar', estresado: 'estresar', estresada: 'estresar',
  cansancio: 'cansar', cansado: 'cansar', cansada: 'cansar',
  aburrimiento: 'aburrir', aburrido: 'aburrir', aburrida: 'aburrir',
  risa: 'reir', risas: 'reir', rio: 'reir', ries: 'reir', rie: 'reir', riendo: 'reir',
  llanto: 'llorar', lloro: 'llorar', lloras: 'llorar', llora: 'llorar',
  pelea: 'pelear', peleas: 'pelear', grito: 'gritar', gritos: 'gritar',
  bostezo: 'bostezar', ronquido: 'roncar', ronquidos: 'roncar',
  estornudo: 'estornudar', tos: 'toser',
  resbalon: 'resbalar', tropezon: 'tropezar',
  derrame: 'derramar', derramado: 'derramar', derramada: 'derramar',
  pinchazo: 'pinchar', pinchado: 'pinchar',
  desmayo: 'desmayar', frenazo: 'frenar',
  equivocacion: 'equivocar', error: 'equivocar',
  averia: 'estropear', averiado: 'estropear', estropeado: 'estropear', estropeada: 'estropear',
  ducha: 'duchar', bano: 'banar', cepillado: 'cepillar', lavado: 'lavar',
  cubro: 'cubrir', cubre: 'cubrir', cubierto: 'cubrir', cubierta: 'cubrir',
  tapo: 'tapar', tapa: 'tapar', tapado: 'tapar', tapada: 'tapar',
  dicho: 'decir', digo: 'decir', dices: 'decir', dice: 'decir',
  visto: 'ver', veo: 'ver', ves: 'ver', ve: 'ver',
  vuelto: 'volver', vuelvo: 'volver', vuelve: 'volver',
  escrito: 'escribir', muerto: 'morir', muero: 'morir', muere: 'morir',
  muerto_: 'morir',
  // common regular stem-changers & high-frequency forms
  caliento: 'calentar', calienta: 'calentar', caliente: 'calentar',
  enfrio: 'enfriar', enfria: 'enfriar',
  siento: 'sentir', sientes: 'sentir', siente: 'sentir',
  empiezo: 'empezar', empieza: 'empezar', empiezas: 'empezar',
  comienzo: 'comenzar', comienza: 'comenzar',
  termino: 'terminar', termina: 'terminar', acabo: 'acabar', acaba: 'acabar',
  suelto: 'soltar', suelta: 'soltar',
  cuelgo: 'colgar', cuelga: 'colgar', colgado: 'colgar',
  muevo: 'mover', mueves: 'mover', mueve: 'mover',
  juego: 'jugar', juegas: 'jugar', juega: 'jugar',
  cuento: 'contar', cuenta: 'contar',
  encuentro: 'encontrar', encuentra: 'encontrar',
  recuerdo: 'recordar', recuerda: 'recordar',
  vuelo: 'volar', vuela: 'volar',
  sueno_: 'sonar', suena: 'sonar', suenas: 'sonar',
  llamo: 'llamar', llamas: 'llamar', llama: 'llamar',
  pago: 'pagar', pagas: 'pagar', paga: 'pagar',
  compro: 'comprar', compras: 'comprar', compra: 'comprar',
  vendo: 'vender', vendes: 'vender', vende: 'vender',
  guardo: 'guardar', guardas: 'guardar', guarda: 'guardar',
  tiro: 'tirar', tiras: 'tirar', tira: 'tirar',
  saco: 'sacar', sacas: 'sacar', saca: 'sacar',
  meto: 'meter', metes: 'meter', mete: 'meter',
  cojo: 'coger', coges: 'coger', coge: 'coger',
  agarro: 'agarrar', agarras: 'agarrar', agarra: 'agarrar',
  dejo: 'dejar', dejas: 'dejar', deja: 'dejar',
  llevo: 'llevar', llevas: 'llevar', lleva: 'llevar',
  traigo: 'traer', traes: 'traer', trae: 'traer',
  busco: 'buscar', buscas: 'buscar', busca: 'buscar',
  miro: 'mirar', miras: 'mirar', mira: 'mirar',
  paro: 'parar', paras: 'parar', para: 'parar',
  uso: 'usar', usas: 'usar', usa: 'usar',
  cambio: 'cambiar', cambias: 'cambiar', cambia: 'cambiar',
  reviso: 'revisar', revisas: 'revisar', revisa: 'revisar',
  compruebo: 'comprobar', comprueba: 'comprobar',
  pulso: 'pulsar', pulsas: 'pulsar', pulsa: 'pulsar',
  aprieto: 'apretar', aprieta: 'apretar',
  escucho: 'escuchar', escuchas: 'escuchar', escucha: 'escuchar',
  espero: 'esperar', esperas: 'esperar', espera: 'esperar',
  hablo: 'hablar', hablas: 'hablar', habla: 'hablar',
  como: 'comer', comes: 'comer', come: 'comer',
  bebo: 'beber', bebes: 'beber', bebe: 'beber',
  tomo: 'tomar', tomas: 'tomar', toma: 'tomar',
  lavo: 'lavar', lavas: 'lavar', lava: 'lavar',
  plancha_: 'planchar', plancho: 'planchar', planchas: 'planchar', plancha: 'planchar',
  friego: 'fregar', friega: 'fregar',
  cocino: 'cocinar', cocinas: 'cocinar', cocina: 'cocinar',
  pido: 'pedir', pides: 'pedir', pide: 'pedir',
  sigo: 'seguir', sigues: 'seguir', sigue: 'seguir',
  sirvo: 'servir', sirve: 'servir',
  elijo: 'elegir', eliges: 'elegir', elige: 'elegir',
  conduzco: 'conducir', conduces: 'conducir', conduce: 'conducir',
  manejo: 'manejar', manejas: 'manejar', maneja: 'manejar',
};

/** Safe list of known Spanish verb infinitives for disambiguating token types */
const KNOWN_INFINITIVES_EXTRA = new Set([
  'arrugar', 'quemar', 'manchar', 'romper', 'encoger', 'destenir', 'marcar', 'planchar',
  'cerrar', 'abrir', 'echar', 'correr', 'bajar', 'subir', 'tapar', 'cubrir', 'destapar',
  'descorrer', 'encender', 'apagar', 'prender', 'enchufar', 'desenchufar', 'conectar',
  'desconectar', 'activar', 'desactivar', 'poner', 'quitar', 'sacar', 'meter', 'tirar',
  'lanzar', 'arrojar', 'aventar', 'caer', 'levantar', 'sentar', 'acostar', 'dormir',
  'despertar', 'descansar', 'comer', 'beber', 'tomar', 'cocinar', 'freir', 'hervir',
  'hornear', 'lavar', 'fregar', 'limpiar', 'ensuciar', 'secar', 'mojar', 'duchar', 'banar',
  'cepillar', 'peinar', 'vestir', 'desvestir', 'desmaquillar', 'comprar', 'vender', 'pagar',
  'gastar', 'ahorrar', 'regalar', 'donar', 'cambiar', 'devolver', 'elegir', 'escoger',
  'buscar', 'encontrar', 'perder', 'olvidar', 'recordar', 'guardar', 'esconder', 'ocultar',
  'mostrar', 'ensenar', 'mirar', 'ver', 'observar', 'revisar', 'comprobar', 'verificar',
  'escuchar', 'oir', 'hablar', 'decir', 'contar', 'preguntar', 'contestar', 'responder',
  'gritar', 'chillar', 'callar', 'reir', 'llorar', 'sonreir', 'bostezar', 'roncar',
  'estornudar', 'toser', 'cantar', 'bailar', 'saltar', 'nadar', 'caminar', 'andar',
  'pasear', 'viajar', 'conducir', 'manejar', 'frenar', 'acelerar', 'parar', 'detener',
  'chocar', 'tropezar', 'resbalar', 'golpear', 'pegar', 'cortar', 'pinchar', 'morder',
  'picar', 'rascar', 'pelear', 'discutir', 'abrazar', 'besar', 'aplaudir', 'llamar',
  'escribir', 'leer', 'estudiar', 'trabajar', 'aprender', 'entender', 'comprender',
  'pensar', 'decidir', 'esperar', 'llegar', 'salir', 'entrar', 'volver', 'regresar',
  'quedarse', 'mover', 'desplazar', 'apartar', 'girar', 'voltear', 'doblar', 'estirar',
  'sujetar', 'agarrar', 'sostener', 'coger', 'derramar', 'volcar', 'verter', 'arreglar',
  'reparar', 'estropear', 'danar', 'averiar', 'arruinar', 'quebrar', 'partir', 'destrozar',
  'pulsar', 'apretar', 'presionar', 'tocar', 'avisar', 'advertir', 'alertar', 'huir',
  'escapar', 'asustar', 'enfadar', 'enojar', 'molestar', 'preocupar', 'estresar', 'cansar',
  'aburrir', 'relajar', 'desmayar', 'equivocar', 'retrasar', 'tardar', 'demorar', 'seguir',
  'empezar', 'comenzar', 'terminar', 'acabar', 'dejar', 'usar', 'utilizar', 'llevar',
  'traer', 'hacer', 'formar', 'producir', 'sufrir', 'tener', 'dar', 'recibir', 'querer',
  'gustar', 'odiar', 'amar', 'sentir', 'quejar', 'agachar', 'ignorar', 'comprobar',
]);

/** Nouns that end in -ar/-er/-ir so we do NOT blindly treat them as verbs! */
const NON_VERB_AR_ER_IR = new Set([
  'mar', 'bar', 'par', 'sol', 'sal', 'azucar', 'collar', 'lugar', 'hogar', 'altar',
  'calamar', 'pulgar', 'dolar', 'radar', 'avatar', 'celular', 'escolar', 'militar',
  'familiar', 'regular', 'popular', 'circular', 'solar', 'lunar', 'polar', 'pilar',
  'mujer', 'taller', 'alquiler', 'chofer', 'sueter', 'poster', 'cuter', 'tupper',
  'leader', 'lider', 'ordenador', 'motor', 'color', 'calor', 'amor', 'dolor', 'olor',
  'humor', 'favor', 'vapor', 'sudor', 'temor', 'terror', 'doctor', 'actor', 'pintor',
  'aire', 'agua', 'flor', 'sabor', 'valor', 'mayor', 'menor', 'mejor', 'peor',
  'aire', 'mar', 'ser', 'ayer', 'hacer', 'comer', 'beber',
  'taller', 'placer', 'poder', 'deber', 'saber',
]);

/**
 * Strip enclitic Spanish pronouns from infinitives/gerunds:
 *   "quemarte" -> { base: "quemar", reflexive: true, objectClitic: false }
 *   "arrugarse" -> { base: "arrugar", reflexive: true, objectClitic: false }
 *   "cerrarlas" -> { base: "cerrar", reflexive: false, objectClitic: true }
 *   "quitarmelo" -> { base: "quitar", reflexive: true, objectClitic: true }
 */
export function stripEncliticPronoun(token: string): {
  base: string;
  hasReflexive: boolean;
  hasObjectClitic: boolean;
} {
  if (token.length < 6) {
    return { base: token, hasReflexive: false, hasObjectClitic: false };
  }

  // Compound enclitic (e.g., quitarmelo, darsela, ponerselo)
  const compoundMatch = token.match(/^([a-z]{3,}(?:ar|er|ir|ando|iendo))(me|te|se|nos|os)(lo|la|los|las)$/);
  if (compoundMatch) {
    const [, stem] = compoundMatch;
    if (!NON_VERB_AR_ER_IR.has(stem)) {
      return { base: stem, hasReflexive: true, hasObjectClitic: true };
    }
  }

  // Single reflexive enclitic on infinitive or gerund
  const reflMatch = token.match(/^([a-z]{3,}(?:ar|er|ir|ando|iendo))(me|te|se|nos|os)$/);
  if (reflMatch) {
    const [, stem] = reflMatch;
    if (!NON_VERB_AR_ER_IR.has(stem)) {
      return { base: stem, hasReflexive: true, hasObjectClitic: false };
    }
  }

  // Single direct-object enclitic on infinitive or gerund
  const objMatch = token.match(/^([a-z]{3,}(?:ar|er|ir|ando|iendo))(lo|la|los|las|le|les)$/);
  if (objMatch) {
    const [, stem] = objMatch;
    if (!NON_VERB_AR_ER_IR.has(stem)) {
      return { base: stem, hasReflexive: false, hasObjectClitic: true };
    }
  }

  return { base: token, hasReflexive: false, hasObjectClitic: false };
}

/**
 * Resolve a single normalized Spanish word to a canonical verb lemma if it is a
 * verb form (infinitive, conjugated, gerund, participle) or verb-derived consequence noun.
 */
export function toVerbLemma(token: string): { lemma: string | null; hasReflexive: boolean; hasObjectClitic: boolean } {
  if (!token || token.length < 2) {
    return { lemma: null, hasReflexive: false, hasObjectClitic: false };
  }

  const enclitic = stripEncliticPronoun(token);
  const w = enclitic.base;

  // 1. Explicit irregular/derivational map (highest precision; prototype-safe)
  if (Object.hasOwn(DERIVATIONAL_TO_VERB, w)) {
    return {
      lemma: DERIVATIONAL_TO_VERB[w],
      hasReflexive: enclitic.hasReflexive,
      hasObjectClitic: enclitic.hasObjectClitic,
    };
  }
  if (Object.hasOwn(DERIVATIONAL_TO_VERB, token)) {
    return {
      lemma: DERIVATIONAL_TO_VERB[token],
      hasReflexive: enclitic.hasReflexive,
      hasObjectClitic: enclitic.hasObjectClitic,
    };
  }

  // 2. Known infinitives
  if (KNOWN_INFINITIVES_EXTRA.has(w)) {
    return {
      lemma: w,
      hasReflexive: enclitic.hasReflexive,
      hasObjectClitic: enclitic.hasObjectClitic,
    };
  }

  // 3. Regular infinitives (avoid nouns like "collar", "hogar", "motor", "lugar")
  if (
    w.length >= 5 &&
    /(ar|er|ir)$/.test(w) &&
    !NON_VERB_AR_ER_IR.has(w) &&
    !(w.endsWith('tar') && ['altar'].includes(w)) &&
    enclitic.hasReflexive // High confidence if it carried an enclitic pronoun!
  ) {
    return {
      lemma: w,
      hasReflexive: enclitic.hasReflexive,
      hasObjectClitic: enclitic.hasObjectClitic,
    };
  }

  // 4. Productive Spanish verb morphology matching known infinitives
  //    e.g., arrugaba / arrugando / arrugaron / arrugara -> arrugar
  const verbSuffixes: Array<[RegExp, string[]]> = [
    [/ando$/, ['ar']],
    [/iendo$/, ['er', 'ir']],
    [/aron$/, ['ar']],
    [/ieron$/, ['er', 'ir']],
    [/aba[sn]?$/, ['ar']],
    [/abamos$/, ['ar']],
    [/ia[sn]?$/, ['er', 'ir']],
    [/iamos$/, ['er', 'ir']],
    [/ado[s]?$/, ['ar']],
    [/ada[s]?$/, ['ar']],
    [/ido[s]?$/, ['er', 'ir']],
    [/ida[s]?$/, ['er', 'ir']],
    [/aste[s]?$/, ['ar']],
    [/iste[s]?$/, ['er', 'ir']],
    [/amos$/, ['ar']],
    [/emos$/, ['er']],
    [/imos$/, ['ir']],
    [/an$/, ['ar']],
    [/en$/, ['er', 'ir']],
    [/as$/, ['ar']],
    [/es$/, ['er', 'ir']],
    [/a$/, ['ar']],
    [/e$/, ['er', 'ir']],
    [/o$/, ['ar', 'er', 'ir']],
  ];

  if (w.length >= 4 && !NON_VERB_AR_ER_IR.has(w)) {
    for (const [re, endings] of verbSuffixes) {
      if (!re.test(w)) continue;
      const stem = w.replace(re, '');
      if (stem.length < 2) continue;
      for (const end of endings) {
        const cand = stem + end;
        if (KNOWN_INFINITIVES_EXTRA.has(cand)) {
          return {
            lemma: cand,
            hasReflexive: enclitic.hasReflexive,
            hasObjectClitic: enclitic.hasObjectClitic,
          };
        }
      }
    }
  }

  return { lemma: null, hasReflexive: enclitic.hasReflexive, hasObjectClitic: enclitic.hasObjectClitic };
}

export interface SemanticFrame {
  isNegated: boolean;
  isReflexive: boolean;
  hasObjectClitic: boolean;
  /** Primary non-light action verb lemmas (canonical infinitives) */
  verbLemmas: string[];
  /** Singularized content object/noun/adjective tokens (excluding verbs, light verbs, intensifiers, stop words) */
  objectTokens: string[];
  /** Whether a light/resultative verb was present (e.g., "quedar", "formarse", "sufrir") */
  hasLightVerb: boolean;
  /** Raw meaningful non-negation tokens after normalization */
  meaningfulTokens: string[];
  /** Whether the frame describes an explicit body part (for self-reflexive equivalence) */
  hasBodyPart: boolean;
  /** External (non-body-part) object tokens */
  externalObjects: string[];
  /** True if all meaningful content collapsed cleanly to a valid frame */
  isEmpty: boolean;
}

/**
 * Extract a structured SemanticFrame from a normalized Spanish phrase.
 * Requires the caller's basic normalizer and singularizer so normalization stays unified.
 */
export function buildSemanticFrame(
  rawInput: string,
  normalizeBasic: (s: string) => string,
  singularize: (tok: string) => string
): SemanticFrame {
  const basic = normalizeBasic(rawInput);
  if (!basic) {
    return {
      isNegated: false,
      isReflexive: false,
      hasObjectClitic: false,
      verbLemmas: [],
      objectTokens: [],
      hasLightVerb: false,
      meaningfulTokens: [],
      hasBodyPart: false,
      externalObjects: [],
      isEmpty: true,
    };
  }

  const rawTokens = basic
    .split(' ')
    .filter(Boolean)
    .map((t) => (Object.hasOwn(SAFE_TOKEN_VARIANTS, t) ? SAFE_TOKEN_VARIANTS[t] : t))
    .flatMap((t) => t.split(' '))
    .filter(Boolean);

  let isNegated = false;
  let isReflexive = false;
  let hasObjectClitic = false;
  let hasLightVerb = false;
  const verbSet = new Set<string>();
  const lightVerbSet = new Set<string>();
  const objectSet = new Set<string>();
  const meaningfulTokens: string[] = [];

  for (const tok of rawTokens) {
    if (NEGATION_TOKENS.has(tok)) {
      isNegated = true;
      continue;
    }
    if (REFLEXIVE_PROCLITICS.has(tok)) {
      isReflexive = true;
      continue;
    }
    if (OBJECT_PROCLITICS.has(tok)) {
      hasObjectClitic = true;
      continue;
    }
    if (FUNCTION_WORDS.has(tok)) {
      continue;
    }
    if (INTENSIFIER_TOKENS.has(tok)) {
      continue;
    }

    meaningfulTokens.push(tok);

    // Try resolving as a verb or verb-derived consequence noun
    const vInfo = toVerbLemma(tok);
    if (vInfo.hasReflexive) isReflexive = true;
    if (vInfo.hasObjectClitic) hasObjectClitic = true;

    if (vInfo.lemma) {
      if (LIGHT_VERB_LEMMAS.has(vInfo.lemma)) {
        hasLightVerb = true;
        lightVerbSet.add(vInfo.lemma);
      } else {
        verbSet.add(vInfo.lemma);
      }
      continue;
    }

    const sing = singularize(tok);
    // Avoid treating leftover 1-char artifacts as objects
    if (sing.length >= 2 && !INTENSIFIER_TOKENS.has(sing) && !FUNCTION_WORDS.has(sing)) {
      objectSet.add(sing);
    }
  }

  // If NO real action verb was found, promote non-copular light verbs (e.g., "dejar", "poner", "tener")
  // so phrases like "poner agua" or "dejar ropa" keep their actual verb.
  if (verbSet.size === 0 && lightVerbSet.size > 0) {
    const COPULAR_ONLY = new Set(['ser', 'estar', 'quedar', 'resultar', 'parecer']);
    for (const lv of lightVerbSet) {
      if (!COPULAR_ONLY.has(lv)) {
        verbSet.add(lv);
      }
    }
  }

  const objectTokens = Array.from(objectSet);
  const hasBodyPart = objectTokens.some((o) => BODY_PART_TOKENS.has(o));
  const externalObjects = objectTokens.filter((o) => !BODY_PART_TOKENS.has(o));

  return {
    isNegated,
    isReflexive,
    hasObjectClitic,
    verbLemmas: Array.from(verbSet),
    objectTokens,
    hasLightVerb,
    meaningfulTokens,
    hasBodyPart,
    externalObjects,
    isEmpty: verbSet.size === 0 && objectTokens.length === 0,
  };
}

/**
 * Checks whether two object token sets are semantically compatible.
 * Returns:
 *   - 'EXACT': identical non-empty object sets (e.g., ['cortina'] vs ['cortina'])
 *   - 'HYPERNYM': compatible garment/generic match (e.g., ['ropa'] vs ['camisa'])
 *   - 'IMPLICIT': one side omitted the object (e.g., ['ropa'] vs [] in "Queda arrugada" vs "La ropa se arruga")
 *   - 'BOTH_EMPTY': neither side has an explicit object (e.g., "Quemarse" vs "Me quemo")
 *   - 'CONFLICT': incompatible/different objects (e.g., ['cortina'] vs ['persiana'], ['ropa'] vs [])
 */
export type ObjectCompatibility = 'EXACT' | 'HYPERNYM' | 'IMPLICIT' | 'BOTH_EMPTY' | 'CONFLICT';

export function compareFrameObjects(
  input: SemanticFrame,
  cand: SemanticFrame
): ObjectCompatibility {
  const a = input.objectTokens;
  const b = cand.objectTokens;

  // Check for protected distinct concepts between any input object and candidate object
  for (const oa of a) {
    for (const ob of b) {
      if (areProtectedDistinctConcepts(oa, ob)) {
        return 'CONFLICT';
      }
    }
  }

  // Case 1: Both empty (e.g. "quemarse" vs "me quemo" vs "quemarte")
  if (a.length === 0 && b.length === 0) {
    return 'BOTH_EMPTY';
  }

  // Case 2: One side has external objects, the other is self-reflexive / empty!
  //   CRITICAL: "quemar la ropa" (externalObjects=['ropa']) MUST NOT match "quemarse" (isReflexive, empty)!
  //   AND "quemarse" (isReflexive, empty) MUST NOT match "quemar la camisa" (externalObjects=['camisa'])!
  if (a.length > 0 && b.length === 0) {
    // Allow "quemarse la mano" (body part + reflexive) -> "quemarse" (reflexive)
    if (input.externalObjects.length === 0 && input.hasBodyPart && cand.isReflexive) {
      return 'IMPLICIT';
    }
    // Reject if candidate is explicitly reflexive with no object and input names an external object!
    if (cand.isReflexive && input.externalObjects.length > 0) {
      return 'CONFLICT';
    }
    // Reject if input names a specific external object like "la ropa" while candidate is bare "quemarse"
    if (cand.verbLemmas.length > 0 && input.externalObjects.length > 0) {
      // Allow ONLY when input's verb matches an answer describing a *state* of that garment
      // (handled by caller: e.g. "La ropa se arruga más" vs candidate "La ropa se arruga" has both='ropa'!).
      // If candidate has NO object at all (e.g., "Quemarse" or "Arrugarse"), check reflexivity.
      if (cand.isReflexive && !input.isReflexive) return 'CONFLICT';
      if (cand.verbLemmas.includes('quemar') && input.externalObjects.length > 0) return 'CONFLICT';
    }
    return 'IMPLICIT';
  }

  if (a.length === 0 && b.length > 0) {
    // "me quemo" / "quemarte" / "quemarse" (a=[], reflexive) vs "quemar la camisa" (b=['camisa']) -> CONFLICT!
    if (cand.externalObjects.length > 0) {
      if (input.isReflexive && !cand.isReflexive) return 'CONFLICT';
      if (input.verbLemmas.includes('quemar') && !GARMENT_HYPERNYMS.has(cand.externalObjects[0]) && !SPECIFIC_GARMENTS.has(cand.externalObjects[0])) {
        return 'CONFLICT';
      }
      if (input.verbLemmas.includes('quemar') && (GARMENT_HYPERNYMS.has(cand.externalObjects[0]) || SPECIFIC_GARMENTS.has(cand.externalObjects[0]))) {
        // "quemarse" / "me quemo" / "quemarte" -> NEVER matches "quemar la camisa" or "quemar la ropa"!
        return 'CONFLICT';
      }
      // For "queda más arrugada" -> "la ropa se arruga": input is NOT reflexive self-harm,
      // it's a garment state whose subject ("la ropa") was implied by the question context!
      if (cand.verbLemmas.includes('arrugar') || cand.verbLemmas.includes('manchar') || cand.verbLemmas.includes('encoger') || cand.verbLemmas.includes('destenir')) {
        return 'IMPLICIT';
      }
      // Otherwise, if input omitted the external object completely (e.g. just "bajar" vs "bajar la persiana"),
      // allow only caller to verify no ambiguity (IMPLICIT is lower priority than EXACT).
      return 'IMPLICIT';
    }
    if (cand.hasBodyPart && cand.externalObjects.length === 0 && input.isReflexive) {
      return 'IMPLICIT';
    }
    return 'IMPLICIT';
  }

  // Case 3: Both sides have objects
  const setA = new Set(a);
  const setB = new Set(b);
  const exactSame = a.length === b.length && a.every((x) => setB.has(x));
  if (exactSame) return 'EXACT';

  // Subset / hypernym checks (e.g., "ropa" <-> "camisa" ONLY for garments!)
  const aIsGarment = a.some((x) => GARMENT_HYPERNYMS.has(x));
  const bIsGarment = b.some((x) => GARMENT_HYPERNYMS.has(x));
  const aHasSpecGarment = a.some((x) => SPECIFIC_GARMENTS.has(x));
  const bHasSpecGarment = b.some((x) => SPECIFIC_GARMENTS.has(x));
  if (
    (aIsGarment && bHasSpecGarment && a.length === 1 && b.length === 1) ||
    (bIsGarment && aHasSpecGarment && a.length === 1 && b.length === 1)
  ) {
    return 'HYPERNYM';
  }

  // Strict overlap: reject if input introduces an unshared non-hypernym object
  // (e.g., "bajar la persiana con la mano" vs "echar cortina" already caught by CONFLICT above;
  // "tapar la ventana" vs "echar cortina" -> 'ventana' != 'cortina' -> CONFLICT!).
  const overlap = a.filter((x) => setB.has(x));
  if (overlap.length === 0) return 'CONFLICT';

  // Extra unshared objects mean different target or nuance -> CONFLICT unless one is a garment hypernym
  const onlyInA = a.filter((x) => !setB.has(x));
  const onlyInB = b.filter((x) => !setA.has(x));
  if (onlyInA.length === 0 && onlyInB.length === 0) return 'EXACT';
  return 'CONFLICT';
}

/**
 * Evaluate semantic equivalence between a player's input frame and one candidate answer's frame.
 * Returns a confidence score in [0..1] (0 = reject / not equivalent).
 */
export function evaluateSemanticFrameEquivalence(
  input: SemanticFrame,
  cand: SemanticFrame,
  candAllVerbsAreSameGroup = true
): { equivalent: boolean; score: number; reason: string } {
  if (input.isEmpty || cand.isEmpty) {
    return { equivalent: false, score: 0, reason: 'empty_frame' };
  }

  const allObjects = new Set<string>([...input.objectTokens, ...cand.objectTokens]);

  // 1. Check for protected distinct verb-consequence conflict (e.g. "arrugar" vs "quemar" vs "romper")
  for (const va of input.verbLemmas) {
    for (const vb of cand.verbLemmas) {
      if (areProtectedDistinctConcepts(va, vb)) {
        return { equivalent: false, score: 0, reason: `distinct_action:${va}_vs_${vb}` };
      }
    }
  }

  // 2. Check polarity (negation MUST NOT be erased!)
  const hasAntonym =
    input.verbLemmas.some((va) => cand.verbLemmas.some((vb) => areLemmasAntonyms(va, vb, allObjects))) ||
    input.objectTokens.some((oa) => cand.objectTokens.some((ob) => areLemmasAntonyms(oa, ob, allObjects)));

  if (input.isNegated !== cand.isNegated) {
    // Allow negated-antonym equivalence ONLY when objects match ("no abrir las cortinas" == "cerrar las cortinas")
    const objCompat = compareFrameObjects(input, cand);
    if (hasAntonym && (objCompat === 'EXACT' || objCompat === 'BOTH_EMPTY')) {
      return { equivalent: true, score: 0.88, reason: 'negated_antonym' };
    }
    return { equivalent: false, score: 0, reason: 'polarity_mismatch' };
  }

  // Same polarity + antonym = STRICT OPPOSITE -> REJECT! ("abrir las cortinas" vs "echar las cortinas")
  if (hasAntonym) {
    return { equivalent: false, score: 0, reason: 'antonym_conflict' };
  }

  // 3. Compare objects (includes protected distinct-concept & reflexive-vs-object checks!)
  const objCompat = compareFrameObjects(input, cand);
  if (objCompat === 'CONFLICT') {
    return { equivalent: false, score: 0, reason: 'object_conflict' };
  }

  // 4. Compare verbs
  const vA = input.verbLemmas;
  const vB = cand.verbLemmas;

  // Both have verbs: every verb in input must match or be equivalent to a verb in cand
  if (vA.length > 0 && vB.length > 0) {
    const allMatchExact = vA.length === vB.length && vA.every((va) => vB.includes(va));
    const allEquiv =
      vA.every((va) => vB.some((vb) => areVerbLemmasEquivalent(va, vb, allObjects))) &&
      vB.every((vb) => vA.some((va) => areVerbLemmasEquivalent(va, vb, allObjects)));

    if (!allMatchExact && !allEquiv) {
      return { equivalent: false, score: 0, reason: 'verb_mismatch' };
    }

    // Extra safety on reflexive vs transitive with same verb when no explicit external object!
    // e.g. candidate "quemar la ropa" vs input "quemarse": already rejected in compareFrameObjects.
    // What about candidate "quemar" (bare) vs input "quemarse"? Avoid false match only if candAllVerbsAreSameGroup is false.
    if (!candAllVerbsAreSameGroup && objCompat === 'BOTH_EMPTY') {
      return { equivalent: false, score: 0, reason: 'verb_ambiguous' };
    }

    // Exact verb + exact/both-empty object -> very high confidence!
    if (allMatchExact && (objCompat === 'EXACT' || objCompat === 'BOTH_EMPTY')) {
      return { equivalent: true, score: 0.96, reason: 'exact_frame' };
    }
    // Synonym verb + exact/both-empty object -> high confidence!
    if (allEquiv && (objCompat === 'EXACT' || objCompat === 'BOTH_EMPTY')) {
      return { equivalent: true, score: 0.91, reason: 'synonym_verb_frame' };
    }
    // Same/synonym verb + garment hypernym ("quemar la ropa" == "quemar la camisa" if unique)
    if (objCompat === 'HYPERNYM') {
      return { equivalent: true, score: 0.85, reason: 'hypernym_object_frame' };
    }
    // Same/synonym verb + implicit subject ("queda más arrugada" -> "la ropa se arruga", "se forman arrugas" -> "la ropa se arruga")
    if (objCompat === 'IMPLICIT' && (allMatchExact || allEquiv)) {
      // Only accept implicit object when the action verb itself is specific & unambiguous
      // (avoid matching bare "cerrar" to "cerrar los ojos" OR bare "bajar" to "bajar la persiana" unless caller confirms unique!)
      const GENERIC_IMPLICIT_BLOCK = new Set(['cerrar', 'abrir', 'echar', 'bajar', 'subir', 'poner', 'quitar', 'sacar', 'meter', 'mover', 'mirar', 'tocar', 'dar', 'tomar', 'usar', 'dejar', 'cambiar']);
      if (input.objectTokens.length === 0 && vA.every((v) => GENERIC_IMPLICIT_BLOCK.has(v))) {
        return { equivalent: false, score: 0, reason: 'generic_verb_missing_object' };
      }
      return { equivalent: true, score: 0.82, reason: 'implicit_object_frame' };
    }
  }

  // Neither side has verbs — compare objects directly only when EXACT
  if (vA.length === 0 && vB.length === 0 && objCompat === 'EXACT') {
    return { equivalent: true, score: 0.94, reason: 'exact_objects' };
  }

  // One side has a noun/state, the other has a verb derived from that noun — already unified via DERIVATIONAL_TO_VERB!
  // Reject mismatched verb-vs-noun pairs (e.g. "bajar la persiana" vs "la persiana" when caller should use alias if intended).
  return { equivalent: false, score: 0, reason: 'incomplete_frame_match' };
}

/**
 * Checks whether a candidate answer can safely be matched via phrase-contains / typo tier
 * without violating polarity, antonym, protected distinct-concept, or reflexive-object rules.
 */
export function isSemanticGateSafe(
  inputFrame: SemanticFrame,
  candFrame: SemanticFrame
): boolean {
  const allObjects = new Set<string>([...inputFrame.objectTokens, ...candFrame.objectTokens]);

  // 1. Polarity mismatch without negated-antonym
  if (inputFrame.isNegated !== candFrame.isNegated) {
    return false;
  }

  // 2. Antonym conflict
  for (const va of inputFrame.verbLemmas) {
    for (const vb of candFrame.verbLemmas) {
      if (areLemmasAntonyms(va, vb, allObjects)) return false;
      if (areProtectedDistinctConcepts(va, vb)) return false;
    }
  }
  for (const oa of inputFrame.objectTokens) {
    for (const ob of candFrame.objectTokens) {
      if (areLemmasAntonyms(oa, ob, allObjects)) return false;
      if (areProtectedDistinctConcepts(oa, ob)) return false;
    }
  }

  // 3. Reflexive vs external-object conflict
  if (compareFrameObjects(inputFrame, candFrame) === 'CONFLICT') {
    return false;
  }

  return true;
}

/**
 * Typo-tier semantic safety gate: blocks polarity flips, antonyms, and protected
 * distinct concepts (e.g. never typo-matches "camisa" <-> "camiseta" or "bota" <-> "bata"),
 * while allowing genuine misspellings like "moivl" -> "movil" or "conputadora" -> "computadora".
 */
export function isTypoGateSafe(
  inputFrame: SemanticFrame,
  candFrame: SemanticFrame
): boolean {
  const allObjects = new Set<string>([...inputFrame.objectTokens, ...candFrame.objectTokens]);

  if (inputFrame.isNegated !== candFrame.isNegated) {
    return false;
  }
  for (const va of inputFrame.verbLemmas) {
    for (const vb of candFrame.verbLemmas) {
      if (areLemmasAntonyms(va, vb, allObjects)) return false;
      if (areProtectedDistinctConcepts(va, vb)) return false;
    }
  }
  for (const oa of inputFrame.objectTokens) {
    for (const ob of candFrame.objectTokens) {
      if (areLemmasAntonyms(oa, ob, allObjects)) return false;
      if (areProtectedDistinctConcepts(oa, ob)) return false;
    }
  }
  return true;
}

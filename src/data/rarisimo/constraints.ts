import type {
  RarisimoQuestionRecord,
  RarisimoValidationConstraints,
} from '../../types/rarisimo';

export const RARISIMO_SCORING_VERSION = 'rarisimo-scoring-v3';

const ROOM_LABELS: Record<string, string> = {
  cocina: 'suele encontrarse o usarse en una cocina doméstica (utensilio, electrodoméstico, menaje o accesorio de cocina)',
  oficina: 'suele encontrarse o usarse en una oficina o escritorio de estudio',
  metal: 'objeto cotidiano fabricado principalmente de metal',
  vidrio: 'objeto cotidiano fabricado principalmente de vidrio o cristal',
  circular: 'objeto cotidiano de forma circular o redonda',
  transparent: 'objeto cotidiano transparente que deja pasar la luz',
  plastico: 'objeto cotidiano fabricado habitualmente de plástico',
};

const CONTINENT_NAMES: Record<string, string> = {
  africa: 'africa',
  america: 'america',
  sudamerica: 'sudamerica',
  norteamerica: 'norteamerica',
  asia: 'asia',
  europa: 'europa',
  oceania: 'oceania',
  oceano: 'oceano',
};

/**
 * Derives explicit, machine-readable semantic validation constraints for every
 * procedurally generated RARÍSIMO question so local, external, and AI layers
 * evaluate the EXACT same factual contract.
 */
export function deriveQuestionConstraints(
  question: RarisimoQuestionRecord,
): RarisimoValidationConstraints {
  const tpl = question.templateId;
  const [, subKey = 'all'] = question.configKey.split(':');
  const letterMatch = question.constraintHint.match(/Empieza por la letra ([A-ZÑ])/i);
  const letterConstraint = letterMatch ? letterMatch[1].toUpperCase() : undefined;

  const base: RarisimoValidationConstraints = {
    entityType: 'entidad general',
    requiredAttributes: [],
    letterConstraint,
    acceptsOpenEntities: !question.isCompleteUniverse,
    allowsCommonNames: true,
    rarityRubricVersion: RARISIMO_SCORING_VERSION,
  };

  if (letterConstraint) {
    base.requiredAttributes.push(`empieza por la letra ${letterConstraint} (ignorando artículos iniciales)`);
  }

  // ---- Everyday / Kitchen Objects ----
  if (tpl === 'gen_object_property' || tpl === 'gen_object_letter') {
    base.entityType = 'objeto cotidiano';
    if (tpl === 'gen_object_property' && ROOM_LABELS[subKey]) {
      base.requiredAttributes.push(ROOM_LABELS[subKey]);
    } else {
      base.requiredAttributes.push('objeto físico cotidiano reconocible');
    }
    base.ambiguityHints = [
      'Aceptar electrodomésticos modernos y tradicionales, utensilios especializados y sinónimos regionales de España/LatAm o anglicismos comunes (p. ej. freidora de aire / freidora sin aceite / air fryer).',
    ];
    return base;
  }

  // ---- Animals ----
  if (tpl.startsWith('ani_')) {
    base.entityType = 'animal real';
    base.ambiguityHints = [
      'Aceptar nombres comunes, variantes melánicas o subespecies reales siempre que encajen con el hábitat/clase pedidos.',
      'Ejemplo: "pantera negra" o "black panther" designa a un leopardo melánico (Panthera pardus) en África/Asia y a un jaguar melánico (Panthera onca) en América; usar SIEMPRE el contexto geográfico de la pregunta.',
      'Rechazar animales que vivan de forma natural exclusivamente en otro continente.',
    ];

    if (tpl === 'ani_continent' && CONTINENT_NAMES[subKey]) {
      base.geoScope = subKey;
      base.requiredAttributes.push(`habita de forma natural en ${subKey}`);
    } else if (tpl === 'ani_class') {
      if (['mamifero', 'ave', 'reptil', 'invertebrado'].includes(subKey)) {
        base.animalClass = subKey as RarisimoValidationConstraints['animalClass'];
        base.requiredAttributes.push(`pertenece a la clase/grupo: ${subKey}`);
      }
    } else if (tpl === 'ani_trait') {
      if (subKey === 'africa_mammal') {
        base.animalClass = 'mamifero';
        base.geoScope = 'africa';
        base.requiredAttributes.push('mamífero real', 'habita de forma natural en África');
      } else if (subKey === 'america_mammal') {
        base.animalClass = 'mamifero';
        base.geoScope = 'america';
        base.requiredAttributes.push('mamífero real', 'habita de forma natural en América');
      } else if (subKey === 'oceania_mammal') {
        base.animalClass = 'mamifero';
        base.geoScope = 'oceania';
        base.requiredAttributes.push('mamífero real', 'originario o nativo de Oceanía');
      } else if (subKey === 'marine_mammal') {
        base.animalClass = 'mamifero';
        base.geoScope = 'oceano';
        base.requiredAttributes.push('mamífero real', 'vida marina u oceánica');
      } else if (subKey === 'aqua_mammal') {
        base.animalClass = 'mamifero';
        base.requiredAttributes.push('mamífero real', 'acuático o semiacuático');
      } else if (subKey === 'nocturnal_mammal') {
        base.animalClass = 'mamifero';
        base.requiredAttributes.push('mamífero real', 'hábitos nocturnos');
      } else if (subKey === 'flying_bird') {
        base.animalClass = 'ave';
        base.requiredAttributes.push('ave real', 'capaz de vuelo activo natural');
      } else if (subKey === 'aquatic') {
        base.requiredAttributes.push('animal acuático o semiacuático');
      } else if (subKey === 'nocturnal') {
        base.requiredAttributes.push('animal principalmente nocturno');
      } else if (subKey === 'venomous') {
        base.requiredAttributes.push('animal venenoso');
      } else if (subKey === 'can_fly') {
        base.requiredAttributes.push('animal capaz de vuelo activo natural');
      } else if (subKey === 'herbivore') {
        base.requiredAttributes.push('animal herbívoro');
      } else if (subKey === 'predator') {
        base.requiredAttributes.push('animal depredador/cazador');
      }
    } else if (tpl === 'ani_flightless_birds') {
      base.animalClass = 'ave';
      base.requiredAttributes.push('ave real', 'no voladora');
    }
    return base;
  }

  // ---- Geography ----
  if (tpl === 'geo_spain_provinces') {
    base.entityType = 'provincia de España';
    base.geoScope = 'espana';
    base.acceptsOpenEntities = false;
    base.requiredAttributes.push('una de las 50 provincias oficiales de España');
    return base;
  }
  if (tpl.startsWith('geo_')) {
    if (tpl === 'geo_rivers') {
      base.entityType = 'río real';
      if (subKey === 'espana') {
        base.geoScope = 'espana';
        base.requiredAttributes.push('río que discurre por España');
      } else if (CONTINENT_NAMES[subKey]) {
        base.geoScope = subKey;
        base.requiredAttributes.push(`río ubicado en ${subKey}`);
      }
    } else if (tpl === 'geo_capital_continent') {
      base.entityType = subKey.startsWith('cap_') ? 'ciudad capital' : 'ciudad real';
      const cont = subKey.replace(/^cap_/, '');
      if (CONTINENT_NAMES[cont]) {
        base.geoScope = cont;
        base.requiredAttributes.push(`ubicada en ${cont}`);
      }
    } else if (tpl === 'geo_landforms') {
      base.entityType = 'montaña, volcán o cordillera';
    } else if (tpl === 'geo_water_bodies') {
      base.entityType = 'mar u océano';
    } else if (tpl === 'geo_islands') {
      base.entityType = 'isla o archipiélago';
    } else {
      base.entityType = 'país soberano o territorio nacional';
      if (CONTINENT_NAMES[subKey]) base.geoScope = subKey;
    }
    return base;
  }

  // ---- History ----
  if (tpl.startsWith('his_')) {
    if (tpl === 'his_battles') {
      base.entityType = 'batalla o conflicto histórico';
      if (subKey === 'antiguedad') {
        base.eraScope = 'antiguedad';
        base.requiredAttributes.push('ocurrida en la Antigüedad (antes del siglo V d. C., ~476 d. C.)');
      } else if (subKey === 'contemporanea') {
        base.eraScope = 'contemporanea';
        base.requiredAttributes.push('ocurrida en los siglos XIX o XX (1800–1999)');
      }
      return base;
    }

    base.entityType = 'personaje histórico real';
    if (tpl === 'his_science_era') {
      if (subKey === 'ancient_thinkers') {
        base.eraScope = 'antiguedad';
        base.requiredAttributes.push(
          'científico, matemático, médico o filósofo de la Antigüedad (antes del 500 d. C.)',
        );
      } else if (subKey === 'modern_sci') {
        base.eraScope = 'moderna-contemporanea';
        base.requiredAttributes.push('científico o inventor desde el siglo XVII en adelante (nacimiento/obra >= 1500)');
      } else if (subKey === 'pre1800_all') {
        base.eraScope = 'pre1800';
        base.requiredAttributes.push('personaje histórico anterior al año 1800');
      }
    } else if (tpl === 'his_era') {
      base.eraScope = subKey;
      base.requiredAttributes.push(`pertenece al período histórico: ${subKey}`);
    } else if (tpl === 'his_domain') {
      base.requiredAttributes.push(`destacó en el ámbito: ${subKey}`);
    } else if (tpl === 'his_painters') {
      base.entityType = 'pintor o pintora real';
      if (subKey !== 'all') base.geoScope = subKey;
    }
    return base;
  }

  // ---- Videogames ----
  if (tpl.startsWith('vg_')) {
    base.entityType = 'videojuego oficial';
    if (tpl === 'vg_decade') base.eraScope = subKey;
    base.requiredAttributes.push('título oficial de videojuego real lanzado comercialmente o indie reconocido');
    base.ambiguityHints = ['Aceptar títulos con apóstrofos omitidos o grafías sin acentos (p. ej. "kirbys epic yarn" -> "Kirby\'s Epic Yarn").'];
    return base;
  }

  // ---- Cinema & TV ----
  if (tpl.startsWith('cin_')) {
    base.entityType = subKey.includes('series') ? 'serie de televisión' : 'película';
    base.requiredAttributes.push(question.constraintHint);
    return base;
  }

  // ---- Science ----
  if (tpl === 'sci_element_group' || tpl === 'sci_element_letter') {
    base.entityType = 'elemento químico IUPAC';
    if (subKey === 'all') base.acceptsOpenEntities = false;
    base.requiredAttributes.push(question.constraintHint);
    return base;
  }
  if (tpl === 'sci_space') {
    base.entityType = 'cuerpo celeste o fenómeno astronómico';
    return base;
  }
  if (tpl === 'sci_anatomy') {
    base.entityType = 'estructura anatómica humana (hueso, órgano o músculo)';
    return base;
  }

  // ---- Tech, Music, Sports, Food, Literature, Art, Mythology, Culture ----
  if (tpl === 'tec_programming_languages') {
    base.entityType = 'lenguaje de programación';
    base.eraScope = subKey;
    return base;
  }
  if (tpl.startsWith('tec_')) {
    base.entityType = 'tecnología, dispositivo, software o concepto informático';
    base.requiredAttributes.push(question.constraintHint);
    return base;
  }
  if (tpl.startsWith('mus_instrument')) {
    base.entityType = 'instrumento musical';
    base.requiredAttributes.push(question.constraintHint);
    return base;
  }
  if (tpl === 'mus_genre_region') {
    base.entityType = 'género musical';
    base.requiredAttributes.push(question.constraintHint);
    return base;
  }
  if (tpl.startsWith('spt_')) {
    base.entityType = 'deporte o disciplina deportiva';
    base.requiredAttributes.push(question.constraintHint);
    return base;
  }
  if (tpl.startsWith('foo_')) {
    base.entityType = 'alimento, ingrediente o plato gastronómico';
    base.requiredAttributes.push(question.constraintHint);
    return base;
  }
  if (tpl === 'lit_works') {
    base.entityType = 'obra literaria';
    return base;
  }
  if (tpl === 'lit_authors') {
    base.entityType = 'escritor o escritora real';
    return base;
  }
  if (tpl === 'art_works') {
    base.entityType = 'obra de arte (pintura, escultura, arquitectura)';
    return base;
  }
  if (tpl === 'art_painters_era') {
    base.entityType = 'pintor o artista visual real';
    return base;
  }
  if (tpl === 'myt_deities') {
    base.entityType = 'deidad mitológica';
    return base;
  }
  if (tpl === 'myt_creatures' || tpl === 'cul_mythology') {
    base.entityType = 'criatura o ser mitológico';
    return base;
  }
  if (tpl === 'cul_languages') {
    base.entityType = 'idioma o lengua real';
    return base;
  }
  if (tpl === 'cul_landmarks') {
    base.entityType = 'monumento o sitio histórico real';
    return base;
  }
  if (tpl === 'nat_plants_trees') {
    base.entityType = 'planta, árbol o flor real';
    return base;
  }

  // ---- RARÍSIMO 6.0 expanded categories ----
  if (tpl.startsWith('prof_')) {
    base.entityType = 'profesión u oficio real';
    base.requiredAttributes.push(question.constraintHint);
    return base;
  }
  if (tpl.startsWith('veh_')) {
    base.entityType = 'vehículo o medio de transporte real';
    base.requiredAttributes.push(question.constraintHint);
    return base;
  }
  if (tpl.startsWith('tools_')) {
    base.entityType = 'herramienta manual o eléctrica real';
    base.requiredAttributes.push(question.constraintHint);
    return base;
  }
  if (tpl.startsWith('insects_')) {
    base.entityType = 'insecto o artrópodo real';
    base.animalClass = 'invertebrado';
    base.requiredAttributes.push('insecto o artrópodo real');
    return base;
  }
  if (tpl.startsWith('desserts_')) {
    base.entityType = 'postre, dulce o repostería tradicional o internacional';
    base.requiredAttributes.push(question.constraintHint);
    return base;
  }
  if (tpl.startsWith('constellations_')) {
    base.entityType = 'constelación astronómica oficial';
    base.acceptsOpenEntities = true;
    base.requiredAttributes.push('constelación reconocida por la astronomía');
    return base;
  }
  if (tpl.startsWith('dinosaurs_')) {
    base.entityType = 'dinosaurio o género extinto real';
    base.requiredAttributes.push('dinosaurio real reconocido por la paleontología');
    return base;
  }
  if (tpl.startsWith('clothing_')) {
    base.entityType = 'prenda de vestir, calzado o accesorio de ropa';
    base.requiredAttributes.push(question.constraintHint);
    return base;
  }
  if (tpl.startsWith('board_games_')) {
    base.entityType = 'juego de mesa clásico o moderno';
    base.requiredAttributes.push(question.constraintHint);
    return base;
  }
  if (tpl.startsWith('spices_')) {
    base.entityType = 'especia, condimento o hierba aromática culinaria';
    base.requiredAttributes.push(question.constraintHint);
    return base;
  }
  if (tpl.startsWith('weather_')) {
    base.entityType = 'fenómeno meteorológico o climático real';
    base.requiredAttributes.push(question.constraintHint);
    return base;
  }

  // ---- RARÍSIMO 7.0 expanded categories ----
  if (tpl.startsWith('drinks_')) {
    base.entityType = 'bebida, infusión o refresco real';
    base.requiredAttributes.push(question.constraintHint);
    return base;
  }
  if (tpl.startsWith('cheeses_')) {
    base.entityType = 'queso real o variedad quesera tradicional';
    base.requiredAttributes.push(question.constraintHint);
    return base;
  }
  if (tpl.startsWith('breads_')) {
    base.entityType = 'pan o masa tradicional de panadería';
    base.requiredAttributes.push(question.constraintHint);
    return base;
  }
  if (tpl.startsWith('dogs_')) {
    base.entityType = 'raza de perro reconocida';
    base.animalClass = 'mamifero';
    base.requiredAttributes.push(question.constraintHint);
    return base;
  }
  if (tpl.startsWith('cats_')) {
    base.entityType = 'raza de gato reconocida';
    base.animalClass = 'mamifero';
    base.requiredAttributes.push(question.constraintHint);
    return base;
  }
  if (tpl.startsWith('gems_')) {
    base.entityType = 'gema, mineral o piedra preciosa real';
    base.requiredAttributes.push(question.constraintHint);
    return base;
  }
  if (tpl.startsWith('dances_')) {
    base.entityType = 'baile o danza real';
    base.requiredAttributes.push(question.constraintHint);
    return base;
  }
  if (tpl.startsWith('inventions_')) {
    base.entityType = 'invento o descubrimiento técnico histórico';
    base.requiredAttributes.push(question.constraintHint);
    return base;
  }
  if (tpl.startsWith('flowers_')) {
    base.entityType = 'flor real';
    base.requiredAttributes.push(question.constraintHint);
    return base;
  }
  if (tpl.startsWith('trees_')) {
    base.entityType = 'árbol real';
    base.requiredAttributes.push(question.constraintHint);
    return base;
  }
  if (tpl.startsWith('space_missions_')) {
    base.entityType = 'misión espacial, sonda o telescopio real';
    base.requiredAttributes.push(question.constraintHint);
    return base;
  }
  if (tpl.startsWith('arch_')) {
    base.entityType = 'estilo arquitectónico reconocido';
    base.requiredAttributes.push(question.constraintHint);
    return base;
  }

  // ---- RARÍSIMO 8.0 creative & semantic template families ----
  if (tpl === 'vg_driving_vehicles') {
    base.entityType = 'videojuego oficial de conducción o carreras';
    base.requiredAttributes.push(
      'es un videojuego real lanzado comercialmente o indie reconocido',
      'conducir vehículos (coches, camiones, motos, karts, autobuses, rally o carreras) es el eje central de la jugabilidad',
    );
    base.ambiguityHints = [
      'Aceptar simuladores y arcades de carreras/conducción (p. ej. The Crew Motorfest, Forza Horizon 5, Gran Turismo 7, Euro Truck Simulator 2, Need for Speed Heat, Assetto Corsa, Mario Kart 8 Deluxe, F1 24, Burnout Paradise).',
      'Rechazar juegos donde conducir sea secundario o inexistente (p. ej. Minecraft, Tetris, FIFA).',
    ];
    return base;
  }
  if (tpl === 'vg_multiplayer_hits') {
    base.entityType = 'videojuego multijugador en línea';
    base.requiredAttributes.push('videojuego real', 'tiene modo multijugador o cooperativo en línea relevante');
    return base;
  }
  if (tpl === 'vg_open_world') {
    base.entityType = 'videojuego de mundo abierto';
    base.requiredAttributes.push('videojuego real', 'explorable en mundo abierto o sandbox amplio');
    return base;
  }
  if (tpl === 'vg_home_consoles') {
    base.entityType = 'consola de videojuegos real';
    base.requiredAttributes.push(question.constraintHint);
    return base;
  }
  if (tpl === 'vg_famous_characters') {
    base.entityType = 'personaje protagonista de videojuegos';
    base.requiredAttributes.push(question.constraintHint);
    return base;
  }
  if (tpl === 'vg_indie_hits') {
    base.entityType = 'videojuego independiente (indie)';
    base.requiredAttributes.push(question.constraintHint);
    return base;
  }
  if (tpl === 'vg_game_genres') {
    base.entityType = 'género de videojuegos';
    base.requiredAttributes.push(question.constraintHint);
    return base;
  }

  if (tpl.startsWith('cine_') || tpl === 'series_classic_sitcom') {
    base.entityType =
      tpl === 'cine_famous_directors'
        ? 'director o directora de cine'
        : tpl === 'cine_film_genres'
          ? 'género cinematográfico'
          : tpl === 'cine_awards_festivals'
            ? 'premio o festival de cine'
            : tpl === 'cine_animation_franchises'
              ? 'estudio o productora de cine o animación'
              : tpl === 'cine_classic_monsters'
                ? 'personaje clásico de terror'
                : tpl === 'cine_tv_drama_shows' || tpl === 'series_classic_sitcom'
                  ? 'serie de televisión'
                  : 'película real';
    base.requiredAttributes.push(question.constraintHint);
    return base;
  }

  if (tpl.startsWith('fic_')) {
    base.entityType = 'personaje de ficción';
    base.requiredAttributes.push(question.constraintHint);
    return base;
  }

  if (tpl.startsWith('mus_')) {
    base.entityType =
      tpl === 'mus_classical_composers'
        ? 'compositor o compositora clásica'
        : tpl === 'mus_solo_artists'
          ? 'cantante solista reconocido'
          : tpl === 'mus_latin_genres'
            ? 'género musical latinoamericano o caribeño'
            : tpl === 'mus_theory_terms'
              ? 'término musical'
              : 'instrumento musical';
    base.requiredAttributes.push(question.constraintHint);
    return base;
  }

  if (tpl.startsWith('spo_') || tpl.startsWith('sport_')) {
    base.entityType =
      tpl === 'spo_major_events'
        ? 'competición deportiva'
        : tpl === 'spo_sports_gear'
          ? 'equipamiento deportivo'
          : tpl === 'spo_playground_games'
            ? 'juego tradicional infantil'
            : 'deporte o disciplina deportiva';
    base.requiredAttributes.push(question.constraintHint);
    return base;
  }

  if (tpl.startsWith('sci_')) {
    base.entityType =
      tpl === 'sci_body_systems' || tpl === 'sci_internal_organs' || tpl === 'sci_human_bones'
        ? 'estructura o sistema del cuerpo humano'
        : tpl === 'sci_lab_equipment' || tpl === 'sci_devices_with_screens'
          ? 'dispositivo o instrumento científico/técnico'
          : tpl === 'sci_physics_units'
            ? 'unidad de medida científica'
            : tpl === 'sci_cloud_and_sky' || tpl === 'sci_sky_phenomena'
              ? 'fenómeno atmosférico o astronómico'
              : tpl === 'sci_materials_common'
                ? 'metal, aleación o material real'
                : 'concepto, invento o descubrimiento científico';
    base.requiredAttributes.push(question.constraintHint);
    return base;
  }

  if (tpl.startsWith('lit_')) {
    base.entityType =
      tpl === 'lit_literary_genres'
        ? 'género literario'
        : tpl === 'lit_hispanic_authors'
          ? 'escritor o escritora en español'
          : tpl === 'lit_mystery_detectives'
            ? 'detective de ficción'
            : 'elemento o parte de un libro';
    base.requiredAttributes.push(question.constraintHint);
    return base;
  }

  if (tpl.startsWith('art_')) {
    base.entityType =
      tpl === 'art_world_museums'
        ? 'museo real'
        : tpl === 'art_movements'
          ? 'movimiento artístico'
          : 'técnica o material artístico';
    base.requiredAttributes.push(question.constraintHint);
    return base;
  }

  if (tpl.startsWith('myt_')) {
    base.entityType = 'figura, objeto o concepto mitológico';
    base.requiredAttributes.push(question.constraintHint);
    return base;
  }

  if (tpl.startsWith('food_')) {
    base.entityType = 'alimento, ingrediente, fruta, verdura, postre o plato real';
    base.requiredAttributes.push(question.constraintHint);
    return base;
  }

  if (tpl.startsWith('cul_')) {
    base.entityType =
      tpl === 'cul_famous_bands'
        ? 'banda o grupo musical real'
        : tpl === 'cul_world_dances'
          ? 'baile o danza'
          : tpl === 'cul_currencies'
            ? 'moneda oficial o histórica'
            : tpl === 'cul_card_games'
              ? 'juego de cartas'
              : tpl === 'cul_world_festivals'
                ? 'festival o celebración cultural'
                : tpl === 'cul_roman_gods' || tpl === 'cul_norse_myth'
                  ? 'deidad o figura mitológica'
                  : tpl === 'cul_creative_professions'
                    ? 'profesión creativa'
                    : tpl === 'cul_transport_modes'
                      ? 'medio de transporte público'
                      : 'elemento cultural verificable';
    base.requiredAttributes.push(question.constraintHint);
    return base;
  }

  if (tpl === 'bg_strategy_classics') {
    base.entityType = 'juego de mesa de estrategia';
    base.requiredAttributes.push(question.constraintHint);
    return base;
  }

  if (tpl.startsWith('place_') || tpl.startsWith('prop_') || tpl.startsWith('gen_')) {
    base.entityType = 'objeto, elemento o concepto cotidiano';
    base.requiredAttributes.push(question.constraintHint);
    return base;
  }

  if (tpl.startsWith('tv_')) {
    base.entityType =
      tpl === 'tv_anime_series'
        ? 'serie de anime japonesa'
        : tpl === 'tv_competition_shows'
          ? 'programa o concurso de televisión'
          : 'serie de televisión real';
    base.requiredAttributes.push(question.constraintHint);
    return base;
  }

  // Fallback for any future open template so AI/external validators always receive the hint
  if (question.constraintHint) {
    base.requiredAttributes.push(question.constraintHint);
  }
  return base;
}

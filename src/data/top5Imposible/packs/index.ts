import type { T5iQuestion } from '../../../types/top5Imposible';
import { T5I_PACK_01_CASA_RUTINAS } from './pack01CasaRutinas';
import { T5I_PACK_02_COMIDA_SABORES } from './pack02ComidaSabores';
import { T5I_PACK_03_VIAJES_VERANO } from './pack03ViajesVerano';
import { T5I_PACK_04_CINE_SERIES_MUSICA } from './pack04CineSeriesMusica';
import { T5I_PACK_05_DEPORTES_JUEGOS } from './pack05DeportesJuegos';
import { T5I_PACK_06_FAMILIA_FIESTAS } from './pack06FamiliaFiestas';
import { T5I_PACK_07_ANIMALES_NATURALEZA } from './pack07AnimalesNaturaleza';
import { T5I_PACK_08_COLEGIO_TRABAJOS } from './pack08ColegioTrabajos';
import { T5I_PACK_09_TECH_MOVIL_INTERNET } from './pack09TechMovilInternet';
import { T5I_PACK_10_AMIGOS_IMPREVISTOS } from './pack10AmigosImprevistos';
import { T5I_PACK_11_ROPA_COMPRAS_CALLE } from './pack11RopaComprasCalle';
import { T5I_PACK_12_MIX_FAMILIAR } from './pack12MixFamiliar';
import { T5I_PACK_13_TRABAJO_HABITOS } from './pack13TrabajoEstudiosExtra';
import { T5I_PACK_14_VIAJES_FAMILIA } from './pack14ViajesVeranoExtra';
import { T5I_PACK_15_SOCIAL_IMPREVISTOS } from './pack15SocialImprevistosExtra';
import { T5I_PACK_16_MIX_EXTRA } from './pack16FiestasNostalgiaExtra';

/**
 * Modular expansion packs for LA RESPUESTA POPULAR (1,600 raw family-friendly editorial questions).
 * All entries are honestly marked `editorial_ranking` with zero invented survey percentages.
 */
export const T5I_EXPANSION_PACKS: T5iQuestion[] = [
  ...T5I_PACK_01_CASA_RUTINAS,
  ...T5I_PACK_02_COMIDA_SABORES,
  ...T5I_PACK_03_VIAJES_VERANO,
  ...T5I_PACK_04_CINE_SERIES_MUSICA,
  ...T5I_PACK_05_DEPORTES_JUEGOS,
  ...T5I_PACK_06_FAMILIA_FIESTAS,
  ...T5I_PACK_07_ANIMALES_NATURALEZA,
  ...T5I_PACK_08_COLEGIO_TRABAJOS,
  ...T5I_PACK_09_TECH_MOVIL_INTERNET,
  ...T5I_PACK_10_AMIGOS_IMPREVISTOS,
  ...T5I_PACK_11_ROPA_COMPRAS_CALLE,
  ...T5I_PACK_12_MIX_FAMILIAR,
  ...T5I_PACK_13_TRABAJO_HABITOS,
  ...T5I_PACK_14_VIAJES_FAMILIA,
  ...T5I_PACK_15_SOCIAL_IMPREVISTOS,
  ...T5I_PACK_16_MIX_EXTRA,
];

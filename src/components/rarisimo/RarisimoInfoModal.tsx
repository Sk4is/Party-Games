import React from 'react';
import { X, Sparkles, Database, ShieldCheck, Info } from 'lucide-react';
import {
  RARISIMO_CATEGORIES,
  RARISIMO_TIERS,
  RARISIMO_TIER_ORDER,
  type RarisimoCatalogStats,
} from '../../types/rarisimo';

interface RarisimoInfoModalProps {
  isOpen: boolean;
  onClose: () => void;
  stats: RarisimoCatalogStats;
}

export const RarisimoInfoModal: React.FC<RarisimoInfoModalProps> = ({ isOpen, onClose, stats }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-md">
      <div className="relative w-full max-w-2xl max-h-[88dvh] flex flex-col rounded-3xl border border-violet-400/40 bg-[#100720] shadow-[0_0_60px_rgba(139,92,246,0.3)] overflow-hidden">
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-white/10 bg-violet-950/40">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-5 h-5 text-amber-300" />
            <h2 className="font-display text-xl sm:text-2xl text-white tracking-wide">
              Cómo funciona RARÍSIMO
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="p-2 rounded-xl bg-white/5 hover:bg-white/15 text-violet-200 hover:text-white transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-6 text-sm text-violet-100/90">
          <section className="space-y-2.5">
            <h3 className="text-base font-extrabold text-fuchsia-200 flex items-center gap-2">
              <Info className="w-4 h-4" /> Reglas clave
            </h3>
            <ul className="space-y-2 text-violet-100/85 leading-relaxed list-disc pl-5">
              <li>De <strong className="text-white">1 a 10 jugadores</strong>: todos escalan simultáneamente <strong className="text-amber-200">La Torre Imposible</strong> hasta la Corona Astral.</li>
              <li>Todos reciben la misma pregunta abierta con restricciones verificables.</li>
              <li>Cuanto más rara sea tu respuesta válida, más puntos fijos recibes y más alto subes.</li>
              <li>
                <strong className="text-white">No hay penalización por coincidir:</strong> si dos jugadores aciertan la misma respuesta válida, ambos suman sus puntos completos.
              </li>
              <li>
                Reconocemos tildes, erratas leves, abreviaturas y sinónimos de España y Latinoamérica (<em>EE. UU./USA</em>, <em>UK/Reino Unido</em>, <em>León marino/Sea lion</em>, <em>Sevila → Sevilla</em>).
              </li>
              <li>
                <strong className="text-sky-300">Validación abierta con Wikidata:</strong> si una respuesta correcta no está en nuestro catálogo local (en preguntas abiertas), la verificamos en vivo en Wikidata y calculamos su rareza objetiva (tope +80 pts <em>EXTRAORDINARIA</em>).
              </li>
              <li>
                <strong className="text-violet-200">Avance controlado por el anfitrión:</strong> las rondas nunca pasan solas; al terminar los resultados, el anfitrión pulsa <em>Siguiente ronda</em>.
              </li>
            </ul>
          </section>

          <section className="space-y-3">
            <h3 className="text-base font-extrabold text-amber-300 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4" /> Escala de rareza (local + Wikidata)
            </h3>
            <p className="text-xs text-violet-200/75 leading-relaxed">
              Las respuestas del catálogo local usan niveles editoriales fijos en español. Las verificadas dinámicamente vía <strong>Wikidata</strong> se calibran según su número de enlaces interidioma (sitelinks) y nunca superan <strong>80 pts (EXTRAORDINARIA)</strong>. Los <strong>100 pts (RARÍSIMO)</strong> quedan reservados para la joya editorial de cada pregunta.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {RARISIMO_TIER_ORDER.map((id) => {
                const t = RARISIMO_TIERS[id];
                return (
                  <div
                    key={id}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl border border-white/10"
                    style={{ background: t.badgeBg }}
                  >
                    <div>
                      <div className="text-xs font-black tracking-wider" style={{ color: t.color }}>
                        {t.label}
                      </div>
                      <div className="text-[11px] text-violet-100/75">{t.description}</div>
                    </div>
                    <div
                      className="text-lg font-black tabular-nums shrink-0"
                      style={{ color: t.color }}
                    >
                      +{t.points}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="space-y-3">
            <h3 className="text-base font-extrabold text-sky-300 flex items-center gap-2">
              <Database className="w-4 h-4" /> Motor procedural y catálogo verificado
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
              <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-3">
                <div className="text-2xl font-black text-white tabular-nums">{stats.totalTemplates}</div>
                <div className="text-[11px] text-violet-200/75">Plantillas</div>
              </div>
              <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-3">
                <div className="text-2xl font-black text-fuchsia-300 tabular-nums">
                  {stats.totalValidatedConfigurations}
                </div>
                <div className="text-[11px] text-violet-200/75">Preguntas validadas</div>
              </div>
              <div className="rounded-2xl bg-white/[0.04] border border-emerald-400/25 p-3">
                <div className="text-2xl font-black text-emerald-300 tabular-nums">
                  {stats.completeUniverseConfigurations}
                </div>
                <div className="text-[11px] text-emerald-200/80">Universos completos</div>
              </div>
              <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-3">
                <div className="text-2xl font-black text-amber-300 tabular-nums">1</div>
                <div className="text-[11px] text-violet-200/75">Joya 100 pts / pregunta</div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
              {RARISIMO_CATEGORIES.map((cat) => (
                <div
                  key={cat.id}
                  className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-white/[0.03] border border-white/[0.07] text-xs"
                >
                  <span className="text-violet-100/85 truncate">{cat.shortLabel}</span>
                  <span className="font-bold text-violet-300 tabular-nums ml-2">
                    {stats.categoryCounts[cat.id] ?? 0}
                  </span>
                </div>
              ))}
            </div>
            <p className="text-[11px] text-violet-200/65 leading-relaxed">
              Datos factuales locales verificados en español: <strong className="text-violet-100">50 provincias de España (INE)</strong>, <strong className="text-violet-100">118 elementos químicos (IUPAC)</strong>, países ONU/ISO, ríos, pintores, batallas históricas, lenguajes de programación, aves no voladoras, astronomía UAI, taxonomía, cine/TV, música, videojuegos, deportes olímpicos, gastronomía, idiomas, monumentos, mitología y objetos cotidianos.
            </p>
          </section>
        </div>

        <div className="px-5 sm:px-6 py-3.5 border-t border-white/10 bg-[#0b0416] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-6 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 text-white font-bold text-sm cursor-pointer transition"
          >
            ¡Entendido!
          </button>
        </div>
      </div>
    </div>
  );
};

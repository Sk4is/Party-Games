import React from 'react';
import { X, Database, Scale, Info, ExternalLink } from 'lucide-react';
import { T5I_DATASET_ATTRIBUTION, T5I_QUESTIONS } from '../../data/top5Imposible/questions';

interface Top5AttributionModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const Top5AttributionModal: React.FC<Top5AttributionModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  const verifiedCount = T5I_QUESTIONS.filter((q) => q.verificationStatus === 'verified_protoqa').length;
  const editorialCount = T5I_QUESTIONS.filter((q) => q.verificationStatus === 'editorial_ranking').length;
  const totalAnswers = T5I_QUESTIONS.reduce((acc, q) => acc + q.answers.length, 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="t5i-attribution-title"
    >
      <div className="w-full max-w-lg rounded-3xl bg-slate-900 border border-white/10 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <Database className="w-5 h-5 text-cyan-400" />
            <h2 id="t5i-attribution-title" className="text-lg font-black text-white">
              Fuentes de datos y atribución
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center cursor-pointer"
            aria-label="Cerrar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto text-sm text-slate-300 leading-relaxed">
          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="rounded-2xl bg-slate-950/70 border border-white/10 p-3">
              <div className="text-2xl font-black text-cyan-300 tabular-nums">{verifiedCount}</div>
              <div className="text-[11px] font-semibold text-slate-400 mt-0.5">ProtoQA (encuesta)</div>
            </div>
            <div className="rounded-2xl bg-slate-950/70 border border-white/10 p-3">
              <div className="text-2xl font-black text-emerald-300 tabular-nums">{editorialCount}</div>
              <div className="text-[11px] font-semibold text-slate-400 mt-0.5">Popularidad estimada</div>
            </div>
            <div className="rounded-2xl bg-slate-950/70 border border-white/10 p-3">
              <div className="text-2xl font-black text-amber-300 tabular-nums">{totalAnswers}</div>
              <div className="text-[11px] font-semibold text-slate-400 mt-0.5">Respuestas</div>
            </div>
          </div>

          <section className="space-y-1.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
              <Scale className="w-3.5 h-3.5" />
              Conjunto de datos y licencia
            </h3>
            <p className="text-white font-semibold">{T5I_DATASET_ATTRIBUTION.name}</p>
            <p className="text-xs text-slate-400">{T5I_DATASET_ATTRIBUTION.citation}</p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <span className="text-xs font-bold text-emerald-300">
                Licencia: {T5I_DATASET_ATTRIBUTION.license}
              </span>
              <span className="inline-flex items-center gap-1 text-xs text-cyan-300">
                <ExternalLink className="w-3.5 h-3.5" />
                {T5I_DATASET_ATTRIBUTION.repositoryUrl.replace('https://', '')}
              </span>
            </div>
          </section>

          <section className="rounded-2xl bg-amber-500/10 border border-amber-400/25 p-4 space-y-1.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
              <Info className="w-3.5 h-3.5" />
              Transparencia sobre las encuestas
            </h3>
            <p className="text-xs text-amber-100/90 leading-relaxed">
              {T5I_DATASET_ATTRIBUTION.languageDisclaimer}
            </p>
          </section>

          <section className="space-y-1.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Cálculo determinista de puntos
            </h3>
            <p className="text-xs text-slate-300">
              En las preguntas de ProtoQA se conserva el recuento original de respuestas:
            </p>
            <div className="rounded-xl bg-slate-950 border border-white/10 px-3 py-2 font-mono text-xs text-cyan-200">
              {T5I_DATASET_ATTRIBUTION.scoringFormula}
            </div>
            <p className="text-[11px] text-slate-400 pt-1">
              {T5I_DATASET_ATTRIBUTION.editorialNote} Todas las preguntas jugables contienen exactamente 10 respuestas distintas ordenadas por popularidad estimada o recuento real. Cuando una pregunta de ProtoQA tenía menos de 10 grupos originales, los puestos adicionales se marcan como «est.» sin inventar porcentajes ni encuestas.
            </p>
          </section>
        </div>

        <div className="px-6 py-4 border-t border-white/10 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-6 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-sm cursor-pointer"
          >
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
};

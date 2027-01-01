import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Download,
  Lock,
  Pause,
  Play,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Upload,
  Volume2,
  X,
  XCircle,
} from 'lucide-react';
import { HOM_DECADES } from '../../types/hitOMiss';
import {
  HomItunesBrowserPlaybackStatus,
  HomItunesCandidate,
  HomItunesDiagnosticsPayload,
  HomItunesImportResult,
  HomItunesMatchRecord,
} from '../../types/hitOMissItunes';
import { getApiUrl } from '../../config/network';

interface HitOMissItunesAdminModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type FilterKey =
  | 'ALL'
  | 'AMBIGUOUS'
  | 'UNMATCHED'
  | 'VALIDATED_OK'
  | 'PREVIEW_ERROR'
  | 'BROWSER_TESTED'
  | 'BROWSER_ERROR'
  | 'WITH_PREVIEW'
  | 'NO_PREVIEW'
  | 'MANUAL';

const FILTER_TABS: Array<{ id: FilterKey; label: string }> = [
  { id: 'ALL', label: 'Todas' },
  { id: 'AMBIGUOUS', label: 'Ambiguas' },
  { id: 'UNMATCHED', label: 'Sin match' },
  { id: 'VALIDATED_OK', label: 'Validadas HTTP' },
  { id: 'PREVIEW_ERROR', label: 'Error HTTP' },
  { id: 'BROWSER_TESTED', label: 'Probadas nav.' },
  { id: 'BROWSER_ERROR', label: 'Error nav.' },
  { id: 'WITH_PREVIEW', label: 'Con preview' },
  { id: 'NO_PREVIEW', label: 'Sin preview' },
  { id: 'MANUAL', label: 'Manuales' },
];

function isSafeApplePreviewUrl(raw: string | null): boolean {
  if (!raw) return false;
  try {
    const u = new URL(raw);
    if (u.protocol !== 'https:') return false;
    const h = u.hostname.toLowerCase();
    return h === 'itunes.apple.com' || h.endsWith('.itunes.apple.com') || h.endsWith('.mzstatic.com');
  } catch {
    return false;
  }
}

function describeMediaError(code: number | null): string {
  if (code === 1) return 'MEDIA_ERR_ABORTED: reproducción abortada.';
  if (code === 2) return 'MEDIA_ERR_NETWORK: error de red al cargar el audio.';
  if (code === 3) return 'MEDIA_ERR_DECODE: error al decodificar el archivo de audio.';
  if (code === 4) return 'MEDIA_ERR_SRC_NOT_SUPPORTED: formato o MIME no soportado por este navegador.';
  return 'Error desconocido al reproducir el preview.';
}

export const HitOMissItunesAdminModal: React.FC<HitOMissItunesAdminModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [data, setData] = useState<HomItunesDiagnosticsPayload | null>(null);
  const [filter, setFilter] = useState<FilterKey>('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Admin Bearer token held strictly in React memory (never persisted in localStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [passcodeInput, setPasscodeInput] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  // Manual override editor state
  const [editingSong, setEditingSong] = useState<HomItunesMatchRecord | null>(null);
  const [customTerm, setCustomTerm] = useState('');
  const [liveCandidates, setLiveCandidates] = useState<HomItunesCandidate[] | null>(null);
  const [overrideBusy, setOverrideBusy] = useState(false);

  // Developer-only native browser audio tester state
  const [testingAudioSong, setTestingAudioSong] = useState<HomItunesMatchRecord | null>(null);
  const [audioEventLog, setAudioEventLog] = useState<string[]>([]);
  const [audioDurationSec, setAudioDurationSec] = useState<number | null>(null);
  const [audioErrorCode, setAudioErrorCode] = useState<number | null>(null);
  const [audioErrorText, setAudioErrorText] = useState<string | null>(null);
  const [audioPlayedSuccessfully, setAudioPlayedSuccessfully] = useState(false);
  const [audioCanPlaySummary, setAudioCanPlaySummary] = useState<string>('');
  const [savingAudioTest, setSavingAudioTest] = useState(false);

  // Cache export / import state
  const [transferBusy, setTransferBusy] = useState(false);
  const [transferNotice, setTransferNotice] = useState<string | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const fetchDiagnostics = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ filter, search });
      const res = await fetch(getApiUrl(`/api/hit-o-miss/itunes/diagnostics?${params.toString()}`));
      if (!res.ok) throw new Error('No se pudieron cargar los diagnósticos.');
      const payload = (await res.json()) as HomItunesDiagnosticsPayload;
      setData(payload);
      setErrorMsg(null);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Error cargando diagnósticos de iTunes.');
    } finally {
      setLoading(false);
    }
  }, [filter, search]);

  useEffect(() => {
    if (!isOpen) return;
    void fetchDiagnostics();
  }, [fetchDiagnostics, isOpen]);

  // Poll cleanly while background job runs
  useEffect(() => {
    if (!isOpen || !data?.summary.job.running) return;
    const timer = window.setInterval(() => {
      void fetchDiagnostics();
    }, 3000);
    return () => window.clearInterval(timer);
  }, [data?.summary.job.running, fetchDiagnostics, isOpen]);

  if (!isOpen) return null;

  const authHeaders = (): Record<string, string> => ({
    'Content-Type': 'application/json',
    ...(adminToken ? { Authorization: `Bearer ${adminToken}` } : {}),
  });

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (passcodeInput.trim().length < 6) {
      setErrorMsg('Introduce una clave de al menos 6 caracteres.');
      return;
    }
    setAuthBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch(getApiUrl('/api/hit-o-miss/itunes/auth'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: passcodeInput.trim() }),
      });
      const json = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !json.token) {
        setErrorMsg(json.error || 'No se pudo autenticar.');
        return;
      }
      setAdminToken(json.token);
      setPasscodeInput('');
      void fetchDiagnostics();
    } catch {
      setErrorMsg('Error de red al autenticar.');
    } finally {
      setAuthBusy(false);
    }
  };

  const startJob = async (mode: 'sample' | 'review' | 'all' | 'validate', forceRetry = false) => {
    if (!adminToken) return;
    setErrorMsg(null);
    try {
      const endpoint =
        mode === 'validate'
          ? '/api/hit-o-miss/itunes/validate-previews'
          : '/api/hit-o-miss/itunes/job/start';
      const body =
        mode === 'validate'
          ? { sampleSize: 25, all: forceRetry }
          : { mode, forceRetry };
      const res = await fetch(getApiUrl(endpoint), {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify(body),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErrorMsg(json.error || 'No se pudo iniciar el trabajo.');
        return;
      }
      await fetchDiagnostics();
    } catch {
      setErrorMsg('Error de red al iniciar el trabajo de iTunes.');
    }
  };

  const stopJob = async () => {
    if (!adminToken) return;
    try {
      await fetch(getApiUrl('/api/hit-o-miss/itunes/job/stop'), {
        method: 'POST',
        headers: authHeaders(),
      });
      await fetchDiagnostics();
    } catch {
      // Ignore stop errors
    }
  };

  const openEditor = (rec: HomItunesMatchRecord) => {
    setEditingSong(rec);
    setCustomTerm(`${rec.catalogArtist} ${rec.catalogTitle}`);
    setLiveCandidates(null);
    setErrorMsg(null);
  };

  const runLiveSearch = async () => {
    if (!editingSong || !adminToken) return;
    setOverrideBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch(getApiUrl('/api/hit-o-miss/itunes/search'), {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ songId: editingSong.songId, term: customTerm.trim() }),
      });
      const json = (await res.json()) as { candidates?: HomItunesCandidate[]; error?: string };
      if (!res.ok) {
        setErrorMsg(json.error || 'Error buscando en iTunes.');
        return;
      }
      setLiveCandidates(json.candidates ?? []);
    } catch {
      setErrorMsg('Error de red al buscar en iTunes.');
    } finally {
      setOverrideBusy(false);
    }
  };

  const applyOverride = async (trackId: number | null) => {
    if (!editingSong || !adminToken) return;
    setOverrideBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch(getApiUrl('/api/hit-o-miss/itunes/override'), {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ songId: editingSong.songId, trackId }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErrorMsg(json.error || 'No se pudo guardar la corrección.');
        return;
      }
      setEditingSong(null);
      setLiveCandidates(null);
      await fetchDiagnostics();
    } catch {
      setErrorMsg('Error de red guardando la corrección.');
    } finally {
      setOverrideBusy(false);
    }
  };

  const openAudioTester = (rec: HomItunesMatchRecord) => {
    setTestingAudioSong(rec);
    setAudioDurationSec(null);
    setAudioErrorCode(null);
    setAudioErrorText(null);
    setAudioPlayedSuccessfully(false);
    setAudioEventLog([]);
    setErrorMsg(null);
    if (typeof document !== 'undefined') {
      const probe = document.createElement('audio');
      const m4p = probe.canPlayType('audio/x-m4p') || '""';
      const mp4 = probe.canPlayType('audio/mp4') || '""';
      const mp4a = probe.canPlayType('audio/mp4; codecs="mp4a.40.2"') || '""';
      const aac = probe.canPlayType('audio/aac') || '""';
      setAudioCanPlaySummary(`x-m4p:${m4p} | mp4:${mp4} | mp4a.40.2:${mp4a} | aac:${aac}`);
    } else {
      setAudioCanPlaySummary('unavailable');
    }
  };

  const pushAudioEvent = (msg: string) => {
    const stamp = new Date().toLocaleTimeString();
    setAudioEventLog((prev) => [`${stamp} — ${msg}`, ...prev].slice(0, 8));
  };

  const saveBrowserPlaybackTest = async (status: HomItunesBrowserPlaybackStatus) => {
    if (!testingAudioSong || !adminToken) return;
    setSavingAudioTest(true);
    setErrorMsg(null);
    try {
      const res = await fetch(getApiUrl('/api/hit-o-miss/itunes/browser-playback-result'), {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          songId: testingAudioSong.songId,
          status,
          canPlayType: audioCanPlaySummary,
          durationSec: audioDurationSec,
          mediaErrorCode: audioErrorCode,
          errorDetail: audioErrorText,
          userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : null,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErrorMsg(json.error || 'No se pudo guardar el resultado de prueba de navegador.');
        return;
      }
      await fetchDiagnostics();
      setTestingAudioSong(null);
    } catch {
      setErrorMsg('Error de red al guardar la prueba de navegador.');
    } finally {
      setSavingAudioTest(false);
    }
  };

  const handleExportCache = async () => {
    if (!adminToken) return;
    setTransferBusy(true);
    setTransferNotice(null);
    setErrorMsg(null);
    try {
      const res = await fetch(getApiUrl('/api/hit-o-miss/itunes/export'), {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (!res.ok) {
        setErrorMsg('No se pudo exportar la caché de emparejamientos.');
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const rev = data?.persistenceStatus?.revision ?? 0;
      const a = document.createElement('a');
      a.href = url;
      a.download = `hit_o_miss_itunes_matches_rev${rev}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setTransferNotice(`Backup exportado (${data?.summary.checkedCount ?? 0} registros).`);
    } catch {
      setErrorMsg('Error de red al exportar la caché.');
    } finally {
      setTransferBusy(false);
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !adminToken) return;
    setTransferBusy(true);
    setTransferNotice(null);
    setErrorMsg(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = await fetch(getApiUrl('/api/hit-o-miss/itunes/import'), {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ payload: parsed, mode: 'merge' }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        result?: HomItunesImportResult;
        error?: string;
      };
      if (!res.ok || !json.ok) {
        setErrorMsg(json.result?.message || json.error || 'No se pudo importar la caché.');
        return;
      }
      setTransferNotice(json.result?.message || 'Caché importada correctamente.');
      await fetchDiagnostics();
    } catch {
      setErrorMsg('El archivo seleccionado no es un JSON válido.');
    } finally {
      setTransferBusy(false);
    }
  };

  const summary = data?.summary;
  const authStatus = data?.authStatus;
  const persistenceStatus = data?.persistenceStatus;
  const shownCandidates = liveCandidates ?? editingSong?.candidates ?? [];

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Diagnósticos iTunes Search API"
    >
      <div className="w-full max-w-5xl max-h-[92vh] flex flex-col rounded-3xl bg-slate-950 border border-white/15 shadow-2xl overflow-hidden">
        {/* Header */}
        <header className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-cyan-400/15 border border-cyan-300/30 text-cyan-300 flex items-center justify-center shrink-0">
              <Database className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-lg sm:text-xl font-black text-white truncate">
                Diagnósticos iTunes Search API (Solo desarrolladores)
              </h2>
              <p className="text-xs text-slate-400 truncate">
                country=ES · media=music · entity=song · limit=10 · máx. ~18 req/min
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar diagnósticos"
            className="min-h-[44px] min-w-[44px] rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-slate-200 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Mandatory licensing disclaimer */}
          <div className="rounded-2xl bg-amber-500/10 border border-amber-400/30 p-3.5 flex items-start gap-3 text-xs sm:text-sm text-amber-100">
            <AlertTriangle className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
            <p>
              <strong>Aviso de licencias:</strong> las <code className="font-mono">previewUrl</code> de Apple iTunes se almacenan únicamente como <strong>disponibilidad técnica de metadatos</strong>. <strong>0 pistas</strong> están autorizadas o habilitadas para reproducción en el juego HIT O MISS mediante esta API.
            </p>
          </div>

          {errorMsg && (
            <div className="rounded-xl bg-rose-500/15 border border-rose-400/35 px-4 py-2.5 text-sm text-rose-200">
              {errorMsg}
            </div>
          )}

          {transferNotice && (
            <div className="rounded-xl bg-emerald-500/15 border border-emerald-400/35 px-4 py-2.5 text-sm text-emerald-100">
              {transferNotice}
            </div>
          )}

          {persistenceStatus && (
            <div className="rounded-2xl bg-slate-900/70 border border-white/10 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="text-slate-300">
                <span className="font-bold text-white">Persistencia v{persistenceStatus.schemaVersion}</span>
                {' · '}rev {persistenceStatus.revision}
                {' · '}{persistenceStatus.recordCount} registros
                {' · '}{persistenceStatus.backupCount} backups
                {' · '}checksum {persistenceStatus.checksumOk ? 'OK' : 'ERROR'}
                {' · '}origen: {persistenceStatus.recoveredFrom}
              </div>
              <span className={`font-semibold ${persistenceStatus.durableCloudConfigured ? 'text-emerald-300' : 'text-amber-300'}`}>
                {persistenceStatus.durableCloudConfigured ? 'BD en la nube activa' : 'Solo local del servidor (sin BD en la nube)'}
              </span>
            </div>
          )}

          {/* Summary KPIs */}
          {summary && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-8 gap-2.5 text-center">
                <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-3">
                  <p className="text-[10px] uppercase tracking-wider text-slate-400">Catálogo</p>
                  <p className="font-display text-2xl font-black text-white tabular-nums mt-0.5">
                    {summary.totalCatalogSongs}
                  </p>
                  <p className="text-[10px] text-slate-400 tabular-nums">
                    {summary.checkedCount} proc. · {summary.pendingCount} pend.
                  </p>
                </div>

                <div className="rounded-2xl bg-cyan-500/10 border border-cyan-400/25 p-3">
                  <p className="text-[10px] uppercase tracking-wider text-cyan-300">Emparejadas</p>
                  <p className="font-display text-2xl font-black text-cyan-200 tabular-nums mt-0.5">
                    {summary.matchedCount}
                  </p>
                  <p className="text-[10px] text-cyan-200/70 tabular-nums">
                    {summary.matchedWithPreviewCount} c/prev · {summary.matchedWithoutPreviewCount} s/prev
                  </p>
                </div>

                <div className="rounded-2xl bg-emerald-500/10 border border-emerald-400/25 p-3">
                  <p className="text-[10px] uppercase tracking-wider text-emerald-300">Validadas HTTP</p>
                  <p className="font-display text-2xl font-black text-emerald-200 tabular-nums mt-0.5">
                    {summary.validatedPreviewCount}
                  </p>
                  <p className="text-[10px] text-emerald-200/70 tabular-nums">
                    {summary.previewNotTestedCount} sin probar
                  </p>
                </div>

                <div className="rounded-2xl bg-orange-500/10 border border-orange-400/25 p-3">
                  <p className="text-[10px] uppercase tracking-wider text-orange-300">Error HTTP</p>
                  <p className="font-display text-2xl font-black text-orange-200 tabular-nums mt-0.5">
                    {summary.previewErrorCount}
                  </p>
                  <p className="text-[10px] text-orange-200/70 tabular-nums">
                    CORS / MIME / red
                  </p>
                </div>

                <div className="rounded-2xl bg-indigo-500/10 border border-indigo-400/25 p-3">
                  <p className="text-[10px] uppercase tracking-wider text-indigo-300">Test navegador</p>
                  <p className="font-display text-2xl font-black text-indigo-200 tabular-nums mt-0.5">
                    {summary.browserPlaybackTestedCount}
                  </p>
                  <p className="text-[10px] text-indigo-200/70 tabular-nums">
                    {summary.browserPlaybackSupportedCount} OK · {summary.browserPlaybackErrorCount} err
                  </p>
                </div>

                <div className="rounded-2xl bg-amber-500/10 border border-amber-400/25 p-3">
                  <p className="text-[10px] uppercase tracking-wider text-amber-300">Ambiguas</p>
                  <p className="font-display text-2xl font-black text-amber-200 tabular-nums mt-0.5">
                    {summary.ambiguousCount}
                  </p>
                  <p className="text-[10px] text-amber-200/70 tabular-nums">
                    Manual: {summary.manualOverrideCount}
                  </p>
                </div>

                <div className="rounded-2xl bg-rose-500/10 border border-rose-400/25 p-3">
                  <p className="text-[10px] uppercase tracking-wider text-rose-300">Sin match</p>
                  <p className="font-display text-2xl font-black text-rose-200 tabular-nums mt-0.5">
                    {summary.unmatchedCount}
                  </p>
                  <p className="text-[10px] text-rose-200/70 tabular-nums">
                    Conf.: {summary.avgConfidence}%
                  </p>
                </div>

                <div className="rounded-2xl bg-slate-800/70 border border-white/15 p-3">
                  <p className="text-[10px] uppercase tracking-wider text-slate-300">Audio juego</p>
                  <p className="font-display text-2xl font-black text-white tabular-nums mt-0.5">
                    {summary.authorizedForGameplayCount}
                  </p>
                  <p className="text-[10px] text-slate-400 tabular-nums">
                    No autorizado
                  </p>
                </div>
              </div>

              {/* Per-decade compact table */}
              <div className="overflow-x-auto rounded-2xl border border-white/10">
                <table className="w-full text-xs text-left">
                  <thead className="bg-white/[0.04] text-slate-400 uppercase tracking-wider">
                    <tr>
                      <th className="px-3 py-2">Década</th>
                      <th className="px-3 py-2 text-right">Total</th>
                      <th className="px-3 py-2 text-right">Revisadas</th>
                      <th className="px-3 py-2 text-right">Con preview</th>
                      <th className="px-3 py-2 text-right">Sin preview</th>
                      <th className="px-3 py-2 text-right">Sin match</th>
                      <th className="px-3 py-2 text-right">Ambiguas</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06] tabular-nums">
                    {HOM_DECADES.map((d) => {
                      const row = summary.byDecade[d.id];
                      return (
                        <tr key={d.id} className="text-slate-200">
                          <td className="px-3 py-2 font-bold">{d.label}</td>
                          <td className="px-3 py-2 text-right">{row.total}</td>
                          <td className="px-3 py-2 text-right">{row.checked}</td>
                          <td className="px-3 py-2 text-right text-emerald-300">{row.matchedWithPreview}</td>
                          <td className="px-3 py-2 text-right text-cyan-300">{row.matchedWithoutPreview}</td>
                          <td className="px-3 py-2 text-right text-rose-300">{row.unmatched}</td>
                          <td className="px-3 py-2 text-right text-amber-300">{row.ambiguous}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Admin gate for mutations */}
              <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-4 space-y-3">
                {!adminToken ? (
                  <form onSubmit={handleLogin} className="flex flex-col sm:flex-row sm:items-center gap-3">
                    <div className="flex items-center gap-2 text-xs text-slate-300 sm:flex-1">
                      <Lock className="w-4 h-4 text-cyan-300 shrink-0" />
                      <span>
                        {authStatus?.envConfigured
                          ? 'Introduce HITOMISS_ADMIN_PASSCODE para iniciar trabajos o corregir emparejamientos.'
                          : authStatus?.claimed
                          ? 'Introduce tu clave de desarrollador para modificar emparejamientos.'
                          : 'Configura tu clave de desarrollador (mín. 6 caracteres) para habilitar controles de emparejamiento.'}
                      </span>
                    </div>
                    <input
                      type="password"
                      value={passcodeInput}
                      onChange={(e) => setPasscodeInput(e.target.value)}
                      placeholder="Clave de desarrollador"
                      className="min-h-[42px] px-3 rounded-xl bg-slate-900 border border-white/15 text-sm text-white placeholder:text-slate-500"
                    />
                    <button
                      type="submit"
                      disabled={authBusy}
                      className="min-h-[42px] px-4 rounded-xl bg-cyan-400 hover:bg-cyan-300 disabled:opacity-50 text-slate-950 font-bold text-sm cursor-pointer whitespace-nowrap"
                    >
                      {authStatus?.envConfigured || authStatus?.claimed ? 'Desbloquear' : 'Configurar'}
                    </button>
                  </form>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="text-xs text-slate-300 space-y-0.5">
                      <p className="font-semibold text-white">{summary.job.lastMessage}</p>
                      <p className="tabular-nums text-slate-400">
                        Req/min: {summary.job.requestsThisMinute} · Pendientes: {summary.pendingCount}
                        {summary.job.lastHttpStatus ? ` · Último HTTP: ${summary.job.lastHttpStatus}` : ''}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {summary.job.running ? (
                        <button
                          type="button"
                          onClick={stopJob}
                          className="min-h-[40px] px-4 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 text-rose-100 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Pause className="w-3.5 h-3.5" /> Detener
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => void startJob('sample')}
                            className="min-h-[40px] px-3.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/15 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Play className="w-3.5 h-3.5" /> Probar 20
                          </button>
                          <button
                            type="button"
                            onClick={() => void startJob('review', false)}
                            className="min-h-[40px] px-3.5 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/40 text-amber-100 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Search className="w-3.5 h-3.5" /> Resolver ambiguas / sin match
                          </button>
                          <button
                            type="button"
                            onClick={() => void startJob('validate', false)}
                            className="min-h-[40px] px-3.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-100 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" /> Validar previews
                          </button>
                          <button
                            type="button"
                            onClick={() => void startJob('all', false)}
                            className="min-h-[40px] px-3.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Play className="w-3.5 h-3.5" /> Reanudar 600
                          </button>
                        </>
                      )}
                      <input
                        ref={importInputRef}
                        type="file"
                        accept=".json,application/json"
                        onChange={handleImportFile}
                        className="hidden"
                      />
                      <button
                        type="button"
                        disabled={transferBusy}
                        onClick={() => void handleExportCache()}
                        className="min-h-[40px] px-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] disabled:opacity-50 border border-white/15 text-slate-100 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" /> Exportar JSON
                      </button>
                      <button
                        type="button"
                        disabled={transferBusy}
                        onClick={() => importInputRef.current?.click()}
                        className="min-h-[40px] px-3 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 disabled:opacity-50 border border-indigo-400/40 text-indigo-100 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5" /> Importar JSON
                      </button>
                      <button
                        type="button"
                        onClick={() => void fetchDiagnostics()}
                        aria-label="Actualizar diagnósticos"
                        className="min-h-[40px] min-w-[40px] rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-slate-200 flex items-center justify-center cursor-pointer"
                      >
                        <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}

          {/* Filter & search controls */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {FILTER_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                    filter === tab.id
                      ? 'bg-cyan-400/20 border-cyan-300 text-cyan-100'
                      : 'bg-white/[0.04] border-white/10 text-slate-300 hover:bg-white/[0.08]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <div className="relative sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filtrar artista o título..."
                className="w-full min-h-[38px] pl-9 pr-3 rounded-lg bg-slate-900 border border-white/15 text-xs text-white placeholder:text-slate-500"
              />
            </div>
          </div>

          {/* Records list */}
          <div className="overflow-x-auto rounded-2xl border border-white/10">
            <table className="w-full text-xs text-left">
              <thead className="bg-white/[0.04] text-slate-400 uppercase tracking-wider">
                <tr>
                  <th className="px-3 py-2">Catálogo</th>
                  <th className="px-3 py-2">Match iTunes ES</th>
                  <th className="px-3 py-2">Estado</th>
                  <th className="px-3 py-2 text-right">Conf.</th>
                  <th className="px-3 py-2 text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {data && data.records.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                      No hay registros para este filtro todavía.
                    </td>
                  </tr>
                ) : (
                  data?.records.map((rec) => (
                    <tr key={rec.songId} className="hover:bg-white/[0.03] text-slate-200">
                      <td className="px-3 py-2.5">
                        <p className="font-bold text-white">{rec.catalogTitle}</p>
                        <p className="text-slate-400 tabular-nums">
                          {rec.catalogArtist} · {rec.catalogYear}
                        </p>
                      </td>
                      <td className="px-3 py-2.5">
                        {rec.trackId ? (
                          <div>
                            <p className="font-semibold text-cyan-100">{rec.matchedTrackName}</p>
                            <p className="text-slate-400 tabular-nums">
                              {rec.matchedArtistName} · ID {rec.trackId}
                              {rec.itunesReleaseYear ? ` (${rec.itunesReleaseYear})` : ''}
                              {rec.storefront ? ` · ${rec.storefront}` : ''}
                              {rec.searchStrategy ? ` · ${rec.searchStrategy}` : ''}
                              {rec.reissueDetected ? ' · reedición' : ''}
                            </p>
                            {rec.previewValidation && (
                              <p
                                className={`text-[10px] mt-0.5 ${
                                  rec.previewValidation.status === 'VALIDATED_OK'
                                    ? 'text-emerald-300/85'
                                    : 'text-orange-300/85'
                                }`}
                              >
                                {rec.previewValidation.note}
                              </p>
                            )}
                          </div>
                        ) : (
                          <div>
                            <span className="text-slate-500">Sin emparejamiento</span>
                            {rec.unresolvedReason && (
                              <p className="text-[10px] text-rose-300/80 mt-0.5 max-w-xs">
                                {rec.unresolvedReason}
                              </p>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        {rec.status === 'MATCHED_WITH_PREVIEW' ? (
                          <span className="inline-flex items-center gap-1 text-emerald-300 font-semibold">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Preview
                          </span>
                        ) : rec.status === 'MATCHED_NO_PREVIEW' ? (
                          <span className="inline-flex items-center gap-1 text-cyan-300 font-semibold">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Sin preview
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-rose-300 font-semibold">
                            <XCircle className="w-3.5 h-3.5" /> Sin match
                          </span>
                        )}
                        {rec.previewValidation?.status === 'VALIDATED_OK' && (
                          <p className="text-[10px] text-emerald-300">Validada HTTP {rec.previewValidation.httpStatus}</p>
                        )}
                        {rec.previewValidation?.status === 'PLAYBACK_ERROR' && (
                          <p className="text-[10px] text-orange-300">Error HTTP</p>
                        )}
                        {rec.browserPlaybackTest?.status === 'SUPPORTED' && (
                          <p className="text-[10px] text-indigo-300">Navegador: OK</p>
                        )}
                        {(rec.browserPlaybackTest?.status === 'UNSUPPORTED' || rec.browserPlaybackTest?.status === 'ERROR') && (
                          <p className="text-[10px] text-rose-300">Navegador: {rec.browserPlaybackTest.status}</p>
                        )}
                        {rec.reviewStatus === 'AMBIGUOUS' && (
                          <p className="text-[11px] text-amber-300">Revisar</p>
                        )}
                        {rec.reviewStatus === 'MANUAL_OVERRIDE' && (
                          <p className="text-[11px] text-violet-300">Manual</p>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{rec.confidence}%</td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {rec.previewUrl && isSafeApplePreviewUrl(rec.previewUrl) && (
                            <button
                              type="button"
                              onClick={() => openAudioTester(rec)}
                              title="Probar preview oficial en el navegador (solo diagnóstico)"
                              className="min-h-[34px] px-2.5 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-400/30 text-indigo-100 inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Volume2 className="w-3.5 h-3.5" />
                              <span>Probar</span>
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={!adminToken}
                            onClick={() => openEditor(rec)}
                            title={adminToken ? 'Corregir match' : 'Desbloquea el panel para editar'}
                            className="min-h-[34px] px-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] disabled:opacity-40 text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <SlidersHorizontal className="w-3.5 h-3.5" />
                            <span>Editar</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Manual Override Sub-modal */}
      {editingSong && (
        <div className="fixed inset-0 z-[60] bg-slate-950/85 flex items-center justify-center p-4">
          <div className="w-full max-w-xl rounded-2xl bg-slate-900 border border-white/15 p-5 space-y-4 shadow-2xl max-h-[85vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-black text-white">
                  Corregir emparejamiento
                </h3>
                <p className="text-xs text-slate-400">
                  {editingSong.catalogArtist} — {editingSong.catalogTitle} ({editingSong.catalogYear})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingSong(null)}
                className="p-2 rounded-lg hover:bg-white/10 text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={customTerm}
                onChange={(e) => setCustomTerm(e.target.value)}
                placeholder="Buscar en iTunes ES..."
                className="flex-1 min-h-[40px] px-3 rounded-xl bg-slate-950 border border-white/15 text-sm text-white"
              />
              <button
                type="button"
                disabled={overrideBusy}
                onClick={() => void runLiveSearch()}
                className="min-h-[40px] px-4 rounded-xl bg-cyan-400 text-slate-950 font-bold text-xs cursor-pointer"
              >
                Buscar
              </button>
            </div>

            <ul className="space-y-2">
              {shownCandidates.map((cand) => (
                <li
                  key={cand.trackId}
                  className="p-3 rounded-xl bg-slate-950/70 border border-white/10 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-white truncate">
                      {cand.trackName} — {cand.artistName}
                    </p>
                    <p className="text-slate-400 truncate tabular-nums">
                      {cand.collectionName} ({cand.releaseYear ?? '?'}) · ID {cand.trackId} · {cand.hasPreviewUrl ? 'con preview' : 'sin preview'}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={overrideBusy}
                    onClick={() => void applyOverride(cand.trackId)}
                    className="min-h-[34px] px-3 rounded-lg bg-violet-500 hover:bg-violet-400 text-white font-bold cursor-pointer shrink-0"
                  >
                    Elegir
                  </button>
                </li>
              ))}
            </ul>

            <div className="pt-2 flex justify-between gap-2 border-t border-white/10">
              <button
                type="button"
                disabled={overrideBusy}
                onClick={() => void applyOverride(null)}
                className="min-h-[38px] px-3.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/35 text-rose-200 text-xs font-bold cursor-pointer"
              >
                Marcar sin match
              </button>
              <button
                type="button"
                onClick={() => setEditingSong(null)}
                className="min-h-[38px] px-4 rounded-xl bg-white/[0.06] text-slate-200 text-xs font-bold cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Developer-only native browser audio diagnostics sub-modal */}
      {testingAudioSong && (
        <div className="fixed inset-0 z-[60] bg-slate-950/85 flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-slate-900 border border-indigo-400/35 p-5 space-y-4 shadow-2xl max-h-[88vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-black text-white">
                  Diagnóstico de reproducción en navegador
                </h3>
                <p className="text-xs text-slate-400">
                  {testingAudioSong.catalogArtist} — {testingAudioSong.catalogTitle} ({testingAudioSong.storefront ?? 'ES'})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTestingAudioSong(null)}
                aria-label="Cerrar prueba de audio"
                className="p-2 rounded-lg hover:bg-white/10 text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-xl bg-amber-500/10 border border-amber-400/30 p-3 text-xs text-amber-100">
              <strong>Solo diagnóstico técnico:</strong> este reproductor usa el elemento nativo <code className="font-mono">&lt;audio&gt;</code> sobre la preview oficial de Apple. <strong>No habilita la pista para partidas de HIT O MISS.</strong>
            </div>

            <div className="rounded-xl bg-slate-950/70 border border-white/10 p-3 space-y-1.5 text-[11px] text-slate-300 font-mono">
              <p>Track ID: {testingAudioSong.trackId ?? '-'} · MIME HTTP: {testingAudioSong.previewValidation?.contentType ?? 'no probado'}</p>
              <p>CORS: {testingAudioSong.previewValidation?.corsAllowOrigin ?? 'no probado'}</p>
              <p className="break-all">canPlayType: {audioCanPlaySummary}</p>
              <p className="truncate">UA: {typeof navigator !== 'undefined' ? navigator.userAgent : '-'}</p>
            </div>

            {isSafeApplePreviewUrl(testingAudioSong.previewUrl) ? (
              <audio
                key={testingAudioSong.songId}
                controls
                preload="none"
                src={testingAudioSong.previewUrl!}
                className="w-full"
                onLoadedMetadata={(e) => {
                  const d = e.currentTarget.duration;
                  if (Number.isFinite(d)) {
                    setAudioDurationSec(d);
                    pushAudioEvent(`loadedmetadata (duración ${d.toFixed(1)} s)`);
                  }
                }}
                onCanPlay={() => pushAudioEvent('canplay listo')}
                onPlaying={() => {
                  setAudioPlayedSuccessfully(true);
                  setAudioErrorCode(null);
                  setAudioErrorText(null);
                  pushAudioEvent('playing (audio reproduciéndose)');
                }}
                onEnded={() => pushAudioEvent('ended (preview finalizada)')}
                onError={(e) => {
                  const code = e.currentTarget.error?.code ?? null;
                  const desc = describeMediaError(code);
                  setAudioErrorCode(code);
                  setAudioErrorText(desc);
                  setAudioPlayedSuccessfully(false);
                  pushAudioEvent(`error (${code ?? '?'}): ${desc}`);
                }}
              />
            ) : (
              <p className="text-xs text-rose-300">URL de preview bloqueada por la lista blanca de hosts Apple HTTPS.</p>
            )}

            {audioErrorText && (
              <div className="rounded-lg bg-rose-500/15 border border-rose-400/35 px-3 py-2 text-xs text-rose-200">
                {audioErrorText}
              </div>
            )}

            {audioEventLog.length > 0 && (
              <div className="rounded-xl bg-slate-950/60 border border-white/10 p-2.5 text-[11px] font-mono text-slate-300 space-y-1 max-h-28 overflow-y-auto">
                {audioEventLog.map((line, i) => (
                  <p key={i}>{line}</p>
                ))}
              </div>
            )}

            <div className="pt-2 border-t border-white/10 space-y-2">
              {adminToken ? (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={savingAudioTest}
                    onClick={() => void saveBrowserPlaybackTest('SUPPORTED')}
                    className={`min-h-[38px] px-3 rounded-xl text-xs font-bold cursor-pointer ${
                      audioPlayedSuccessfully
                        ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                        : 'bg-emerald-500/20 border border-emerald-400/40 text-emerald-100 hover:bg-emerald-500/30'
                    }`}
                  >
                    Guardar: Reproduce OK
                  </button>
                  <button
                    type="button"
                    disabled={savingAudioTest}
                    onClick={() => void saveBrowserPlaybackTest('UNSUPPORTED')}
                    className="min-h-[38px] px-3 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-100 text-xs font-bold cursor-pointer"
                  >
                    Guardar: No soportado
                  </button>
                  <button
                    type="button"
                    disabled={savingAudioTest}
                    onClick={() => void saveBrowserPlaybackTest('ERROR')}
                    className="min-h-[38px] px-3 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 text-rose-100 text-xs font-bold cursor-pointer"
                  >
                    Guardar: Error
                  </button>
                </div>
              ) : (
                <p className="text-[11px] text-slate-400">
                  Desbloquea el panel con la clave de desarrollador si quieres guardar el resultado de esta prueba en el servidor.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

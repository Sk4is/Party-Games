import type { RarisimoMatchStatus, RarisimoValidationSource } from '../src/types/rarisimo';

export type ValidationPipelinePath =
  | 'CACHE'
  | 'LOCAL'
  | 'SEMANTIC'
  | 'WIKIDATA'
  | 'WIKIPEDIA_WIKIDATA'
  | 'AI_VERIFIED'
  | 'TIMEOUT'
  | 'FALLBACK';

export interface ValidationTelemetryEvent {
  timestamp: number;
  questionId: string;
  configKey: string;
  templateId: string;
  category: string;
  targetEntityType: string;
  constraints: string[];
  normalizedAnswer: string;
  entityResolution: string | null;
  validationPath: ValidationPipelinePath;
  externalOutcome: 'MATCH' | 'REJECT' | 'NO_MATCH' | 'TIMEOUT' | 'ERROR' | 'NOT_CALLED';
  finalStatus: RarisimoMatchStatus;
  validationSource?: RarisimoValidationSource;
  uncertaintyReason: string | null;
  durationMs: number;
  cacheHit: boolean;
}

export interface FamilyMetricsSummary {
  total: number;
  valid: number;
  invalid: number;
  needsClarification: number;
  unverified: number;
  timeouts: number;
  avgDurationMs: number;
}

export interface ValidationMetricsSummary {
  totalEvents: number;
  byStatus: Record<string, number>;
  byPath: Record<string, number>;
  cacheHitRate: number;
  timeoutCount: number;
  avgDurationMs: number;
  topUnverifiedTemplates: Array<{ templateId: string; count: number }>;
  byFamily: Record<string, FamilyMetricsSummary>;
}

const MAX_BUFFER_SIZE = 500;
const telemetryBuffer: ValidationTelemetryEvent[] = [];

function sanitizeNormalized(raw: string): string {
  // Never store excessive raw text or control characters; keep concise normalized token only (no PII)
  return String(raw || '')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .trim()
    .slice(0, 64);
}

/**
 * Records a bounded, PII-free server-side diagnostic event for answer validation.
 * Never exposed to gameplay UI.
 */
export function recordValidationEvent(event: Omit<ValidationTelemetryEvent, 'timestamp'>): void {
  if (telemetryBuffer.length >= MAX_BUFFER_SIZE) {
    telemetryBuffer.shift();
  }
  telemetryBuffer.push({
    ...event,
    timestamp: Date.now(),
    normalizedAnswer: sanitizeNormalized(event.normalizedAnswer),
    entityResolution: event.entityResolution ? sanitizeNormalized(event.entityResolution) : null,
    uncertaintyReason: event.uncertaintyReason ? event.uncertaintyReason.slice(0, 120) : null,
    durationMs: Math.max(0, Math.round(event.durationMs)),
  });
}

export function getRecentValidationEvents(limit = 50): ValidationTelemetryEvent[] {
  const n = Math.max(1, Math.min(MAX_BUFFER_SIZE, Math.floor(limit)));
  return telemetryBuffer.slice(-n);
}

export function resetValidationTelemetry(): void {
  telemetryBuffer.length = 0;
}

function extractFamily(templateId: string): string {
  const idx = templateId.indexOf('_');
  return idx > 0 ? templateId.slice(0, idx) : templateId;
}

export function getValidationMetricsSummary(): ValidationMetricsSummary {
  const byStatus: Record<string, number> = {};
  const byPath: Record<string, number> = {};
  const unverifiedByTpl: Record<string, number> = {};
  const byFamily: Record<string, FamilyMetricsSummary> = {};

  let totalDuration = 0;
  let cacheHits = 0;
  let timeoutCount = 0;

  for (const ev of telemetryBuffer) {
    byStatus[ev.finalStatus] = (byStatus[ev.finalStatus] || 0) + 1;
    byPath[ev.validationPath] = (byPath[ev.validationPath] || 0) + 1;
    totalDuration += ev.durationMs;
    if (ev.cacheHit) cacheHits += 1;
    if (ev.externalOutcome === 'TIMEOUT' || ev.validationPath === 'TIMEOUT') timeoutCount += 1;
    if (ev.finalStatus === 'UNVERIFIED') {
      unverifiedByTpl[ev.templateId] = (unverifiedByTpl[ev.templateId] || 0) + 1;
    }

    const fam = extractFamily(ev.templateId);
    if (!byFamily[fam]) {
      byFamily[fam] = {
        total: 0,
        valid: 0,
        invalid: 0,
        needsClarification: 0,
        unverified: 0,
        timeouts: 0,
        avgDurationMs: 0,
      };
    }
    const fm = byFamily[fam];
    fm.total += 1;
    fm.avgDurationMs += ev.durationMs;
    if (ev.finalStatus === 'VALID') fm.valid += 1;
    else if (ev.finalStatus === 'INVALID') fm.invalid += 1;
    else if (ev.finalStatus === 'NEEDS_CLARIFICATION') fm.needsClarification += 1;
    else if (ev.finalStatus === 'UNVERIFIED') fm.unverified += 1;
    if (ev.externalOutcome === 'TIMEOUT' || ev.validationPath === 'TIMEOUT') fm.timeouts += 1;
  }

  for (const fm of Object.values(byFamily)) {
    fm.avgDurationMs = fm.total > 0 ? Math.round(fm.avgDurationMs / fm.total) : 0;
  }

  const topUnverifiedTemplates = Object.entries(unverifiedByTpl)
    .map(([templateId, count]) => ({ templateId, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 12);

  const total = telemetryBuffer.length;
  return {
    totalEvents: total,
    byStatus,
    byPath,
    cacheHitRate: total > 0 ? Number((cacheHits / total).toFixed(3)) : 0,
    timeoutCount,
    avgDurationMs: total > 0 ? Math.round(totalDuration / total) : 0,
    topUnverifiedTemplates,
    byFamily,
  };
}

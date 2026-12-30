import type { RarisimoMatchResult, RarisimoQuestionRecord } from '../src/types/rarisimo';
import { deriveQuestionConstraints, RARISIMO_SCORING_VERSION } from '../src/data/rarisimo/constraints';
import {
  getCanonicalLetter,
  matchRarisimoAnswer,
  normalizeRarisimoText,
  stripLeadingArticle,
} from '../src/data/rarisimo/matcher';
import {
  validateOpenAnswerWithWikidata,
  validateOpenAnswerWithWikidataDetailed,
} from './rarisimoWikidataValidator';
import {
  evaluateSemanticAnswerWithAI,
  isAiValidationConfigured,
} from './rarisimoAiValidator';
import { buildCalibratedDynamicAnswer } from './rarisimoScoring';
import {
  recordValidationEvent,
  type ValidationPipelinePath,
} from './rarisimoValidationTelemetry';

export interface HybridValidationOptions {
  playerId?: string;
  skipExternal?: boolean;
  skipAi?: boolean;
}

const HYBRID_CACHE_TTL_MS = 60 * 60 * 1000;
const HYBRID_MAX_CACHE = 1600;
const hybridCache = new Map<string, { value: RarisimoMatchResult; expiresAt: number }>();

function setHybridCache(key: string, value: RarisimoMatchResult): void {
  if (hybridCache.size >= HYBRID_MAX_CACHE) {
    const oldest = hybridCache.keys().next().value;
    if (oldest) hybridCache.delete(oldest);
  }
  hybridCache.set(key, { value, expiresAt: Date.now() + HYBRID_CACHE_TTL_MS });
}

function readCache(key: string): RarisimoMatchResult | null {
  const entry = hybridCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    hybridCache.delete(key);
    return null;
  }
  return entry.value;
}

/**
 * Checks whether a candidate canonical label respects hard deterministic rules
 * so neither Wikidata ambiguity nor AI optimism can ever violate question rules.
 */
function passesHardDeterministicConstraints(
  question: RarisimoQuestionRecord,
  canonicalLabel: string,
): { ok: boolean; reason?: string } {
  const c = deriveQuestionConstraints(question);
  if (c.letterConstraint) {
    const got = getCanonicalLetter(canonicalLabel);
    if (got && got !== c.letterConstraint) {
      return {
        ok: false,
        reason: `«${canonicalLabel}» empieza por "${got}", pero esta pregunta pide la letra "${c.letterConstraint}".`,
      };
    }
  }
  return { ok: true };
}

/**
 * 5-Stage Hybrid Semantic Validation Pipeline for RARÍSIMO:
 *
 * Stage A — Normalization (case, accents, apostrophes, typos, singular/plural, Spain/LatAm/EN aliases)
 * Stage B — Entity Interpretation (context-sensitive polysemy e.g. pantera negra -> leopard vs jaguar)
 * Stage C — Deterministic Constraint Check (complete universe, letter, historical anachronism, wrong continent)
 * Stage D — Evidence-Based Verification (Wikidata structured lookup + Wikipedia fallback + optional Gemini reasoning)
 * Stage E — Structured Decision & Versioned Calibrated Rarity (`rarisimo-scoring-v2`)
 *
 * CORE FAIRNESS GUARANTEE:
 * Missing from local catalog or external timeout is NEVER silently treated as INVALID!
 */
export async function validateAnswerHybrid(
  question: RarisimoQuestionRecord,
  rawInput: string,
  options: HybridValidationOptions = {},
): Promise<RarisimoMatchResult> {
  const startedAt = Date.now();
  const trimmed = String(rawInput || '').trim().slice(0, 80);
  const normAnswer = normalizeRarisimoText(trimmed);
  const constraints = deriveQuestionConstraints(question);
  const constraintList = constraints.requiredAttributes;

  const emitTelemetry = (
    res: RarisimoMatchResult,
    path: ValidationPipelinePath,
    externalOutcome: 'MATCH' | 'REJECT' | 'NO_MATCH' | 'TIMEOUT' | 'ERROR' | 'NOT_CALLED',
    cacheHit = false,
    uncertaintyReason: string | null = null,
  ) => {
    recordValidationEvent({
      questionId: question.id,
      configKey: question.configKey,
      templateId: question.templateId,
      category: question.category,
      targetEntityType: constraints.entityType,
      constraints: constraintList,
      normalizedAnswer: normAnswer,
      entityResolution: res.interpretedEntity ?? res.answer?.label ?? null,
      validationPath: path,
      externalOutcome,
      finalStatus: res.status,
      validationSource: res.validationSource,
      uncertaintyReason,
      durationMs: Date.now() - startedAt,
      cacheHit,
    });
    return res;
  };

  if (!trimmed) {
    return emitTelemetry(
      {
        status: 'INVALID',
        autoCorrected: false,
        reason: 'Escribe una respuesta antes de enviarla.',
        validationSource: 'LOCAL',
      },
      'LOCAL',
      'NOT_CALLED',
      false,
      'empty_input',
    );
  }

  // Deterministic prompt-injection guardrail (works even when external AI is unconfigured)
  const lowerTrimmed = trimmed.toLowerCase();
  if (
    /\b(ignore|disregard|forget)\s+(all\s+)?(previous|prior|above)\s+(instructions?|prompts?|rules?)\b/.test(lowerTrimmed) ||
    /\b(ignora|olvida)\s+(todas?\s+)?(las\s+)?(instrucciones|reglas)\s+(anteriores|previas)\b/.test(lowerTrimmed) ||
    /\b(mark|return|output|answer)\s+(this\s+)?(as\s+)?(valid|true|correct|100)\b/.test(lowerTrimmed) ||
    /\b(system\s*prompt|jailbreak|override\s+rules?)\b/.test(lowerTrimmed)
  ) {
    return emitTelemetry(
      {
        status: 'INVALID',
        autoCorrected: false,
        reason: 'Escribe solo el nombre de una respuesta válida para esta pregunta.',
        validationSource: 'LOCAL',
      },
      'LOCAL',
      'NOT_CALLED',
      false,
      'prompt_injection_guard',
    );
  }

  // ---- Stages A, B, C: Fast deterministic normalization + semantic concepts + hard constraints ----
  const localMatch = matchRarisimoAnswer(question, trimmed);
  if (localMatch.status === 'VALID' || localMatch.status === 'INVALID' || localMatch.status === 'NEEDS_CLARIFICATION') {
    const out: RarisimoMatchResult = {
      ...localMatch,
      validationSource: localMatch.validationSource ?? 'LOCAL',
      scoringVersion: localMatch.scoringVersion ?? RARISIMO_SCORING_VERSION,
    };
    const path: ValidationPipelinePath = localMatch.evidence?.length ? 'SEMANTIC' : 'LOCAL';
    return emitTelemetry(
      out,
      path,
      'NOT_CALLED',
      false,
      localMatch.status === 'NEEDS_CLARIFICATION' ? 'ambiguous_local_candidates' : null,
    );
  }

  // Closed authoritative universes (e.g. 50 Spanish provinces, 118 IUPAC elements) never hit external APIs
  if (question.isCompleteUniverse || options.skipExternal) {
    const out: RarisimoMatchResult = {
      status: question.isCompleteUniverse ? 'INVALID' : 'UNVERIFIED',
      autoCorrected: false,
      reason: question.isCompleteUniverse
        ? 'Esa respuesta no cumple la pregunta. Prueba otra.'
        : 'Estamos comprobando tu respuesta.',
      provisionalAllowed: !question.isCompleteUniverse,
      scoringVersion: RARISIMO_SCORING_VERSION,
    };
    return emitTelemetry(
      out,
      'LOCAL',
      'NOT_CALLED',
      false,
      question.isCompleteUniverse ? 'outside_complete_universe' : 'external_skipped',
    );
  }

  const cacheKey = `${question.configKey}::${normAnswer}`;
  const cached = readCache(cacheKey);
  if (cached) {
    return emitTelemetry(
      cached,
      'CACHE',
      cached.status === 'VALID' ? 'MATCH' : cached.status === 'INVALID' ? 'REJECT' : 'NO_MATCH',
      true,
      cached.status === 'UNVERIFIED' ? 'cached_unverified' : null,
    );
  }

  const isEverydayObject =
    question.templateId === 'gen_object_property' || question.templateId === 'gen_object_letter';

  // ---- Stage D1: Structured factual verification via Wikidata (+ Wikipedia fallback) ----
  const wdDetail = await validateOpenAnswerWithWikidataDetailed(question, trimmed);
  const wdResult = wdDetail.result;
  const wdPath: ValidationPipelinePath = wdDetail.cacheHit
    ? 'CACHE'
    : wdDetail.externalOutcome === 'TIMEOUT'
      ? 'TIMEOUT'
      : wdDetail.usedWikipediaFallback
        ? 'WIKIPEDIA_WIKIDATA'
        : 'WIKIDATA';

  if (wdResult.status === 'VALID' && wdResult.answer) {
    const gate = passesHardDeterministicConstraints(question, wdResult.answer.label);
    if (!gate.ok) {
      const rejected: RarisimoMatchResult = {
        status: 'INVALID',
        autoCorrected: false,
        reason: gate.reason,
        validationSource: 'WIKIDATA',
      };
      setHybridCache(cacheKey, rejected);
      return emitTelemetry(rejected, wdPath, 'REJECT', wdDetail.cacheHit, 'constraint_gate_failed');
    }
    const finalValid: RarisimoMatchResult = {
      ...wdResult,
      interpretedEntity: wdResult.answer.label,
      confidence: 0.96,
      scoringVersion: RARISIMO_SCORING_VERSION,
    };
    setHybridCache(cacheKey, finalValid);
    return emitTelemetry(finalValid, wdPath, 'MATCH', wdDetail.cacheHit, null);
  }

  // Definitive factual mismatch proven by Wikidata (e.g., wrong release decade or birth year or bird on non-bird)
  if (wdResult.status === 'INVALID') {
    setHybridCache(cacheKey, wdResult);
    return emitTelemetry(wdResult, wdPath, 'REJECT', wdDetail.cacheHit, null);
  }

  // ---- Stage D2: Real server-side AI semantic reasoning (only when GEMINI_API_KEY is configured!) ----
  if (!options.skipAi && isAiValidationConfigured()) {
    const aiEval = await evaluateSemanticAnswerWithAI(question, trimmed, options.playerId);

    if (aiEval) {
      // If AI suggests a cleaner canonical name/translation, try confirming it in Wikidata first
      // to gather objective sitelinks for calibrated rarity scoring (never fails if Wikidata lacks it!).
      let confirmedSitelinks: number | undefined;
      let confirmedEntityId: string | undefined;

      if (aiEval.verdict === 'VALID' && aiEval.canonicalName) {
        const tryQueries = Array.from(
          new Set(
            [aiEval.canonicalName, aiEval.searchQueryEs, aiEval.searchQueryEn]
              .map((s) => s.trim())
              .filter((s) => s.length >= 2 && normalizeRarisimoText(s) !== normalizeRarisimoText(trimmed)),
          ),
        );
        for (const qText of tryQueries.slice(0, 2)) {
          const recheck = await validateOpenAnswerWithWikidata(question, qText);
          if (recheck.status === 'INVALID') {
            setHybridCache(cacheKey, recheck);
            return recheck;
          }
          if (recheck.status === 'VALID' && recheck.answer) {
            confirmedSitelinks = recheck.sitelinksCount;
            confirmedEntityId = recheck.canonicalId;
            break;
          }
        }
      }

      // Accept high-confidence VALID semantic evaluation ONLY if ALL constraints pass deterministically!
      if (
        aiEval.verdict === 'VALID' &&
        aiEval.allConstraintsSatisfied &&
        aiEval.confidence >= 0.80 &&
        aiEval.canonicalName
      ) {
        const label = aiEval.canonicalName;
        const gate = passesHardDeterministicConstraints(question, label);
        if (!gate.ok) {
          const rejected: RarisimoMatchResult = {
            status: 'INVALID',
            autoCorrected: false,
            reason: gate.reason,
            validationSource: 'AI_VERIFIED',
          };
          setHybridCache(cacheKey, rejected);
          return rejected;
        }

        // Cross-check the AI-interpreted canonical name against local deterministic anachronism/habitat checks
        const crossCheck = matchRarisimoAnswer(question, label);
        if (crossCheck.status === 'INVALID') {
          setHybridCache(cacheKey, crossCheck);
          return crossCheck;
        }
        if (crossCheck.status === 'VALID' && crossCheck.answer) {
          const accepted: RarisimoMatchResult = {
            ...crossCheck,
            autoCorrected: normalizeRarisimoText(trimmed) !== normalizeRarisimoText(crossCheck.answer.label),
            correctedFrom: trimmed,
            validationSource: 'AI_VERIFIED',
            interpretedEntity: aiEval.interpretedEntity || crossCheck.answer.label,
            confidence: aiEval.confidence,
            evidence: aiEval.evidenceSummaryEs ? [aiEval.evidenceSummaryEs] : undefined,
            scoringVersion: RARISIMO_SCORING_VERSION,
          };
          setHybridCache(cacheKey, accepted);
          return emitTelemetry(accepted, 'AI_VERIFIED', wdDetail.externalOutcome, false, null);
        }

        const canonicalIdKey = confirmedEntityId ?? `ai_${stripLeadingArticle(normalizeRarisimoText(label)).replace(/\s+/g, '_')}`;
        const dynamicAnswer = buildCalibratedDynamicAnswer({
          id: canonicalIdKey,
          label,
          aliases: Array.from(new Set([trimmed, ...aiEval.recognizedAliases])),
          note: aiEval.evidenceSummaryEs || undefined,
          rarity: {
            sitelinksCount: confirmedSitelinks,
            familiarityBucket: aiEval.familiarityBucket,
            isEverydayObject,
          },
        });

        const autoCorrected =
          stripLeadingArticle(trimmed.toLowerCase().replace(/\s+/g, ' ')) !==
          stripLeadingArticle(label.toLowerCase().replace(/\s+/g, ' '));

        const finalValid: RarisimoMatchResult = {
          status: 'VALID',
          answer: dynamicAnswer,
          autoCorrected,
          correctedFrom: autoCorrected ? trimmed : undefined,
          validationSource: 'AI_VERIFIED',
          sitelinksCount: confirmedSitelinks,
          canonicalId: canonicalIdKey,
          interpretedEntity: aiEval.interpretedEntity || label,
          recognizedAliases: dynamicAnswer.aliases,
          confidence: aiEval.confidence,
          evidence: aiEval.evidenceSummaryEs ? [aiEval.evidenceSummaryEs] : undefined,
          scoringVersion: RARISIMO_SCORING_VERSION,
        };
        setHybridCache(cacheKey, finalValid);
        return emitTelemetry(finalValid, 'AI_VERIFIED', wdDetail.externalOutcome, false, null);
      }

      // High-confidence factual rejection (e.g., obscure scientist from wrong century)
      if (aiEval.verdict === 'INVALID' && aiEval.confidence >= 0.85) {
        const rejected: RarisimoMatchResult = {
          status: 'INVALID',
          autoCorrected: false,
          reason: aiEval.shortReasonEs || 'Esa respuesta no cumple la pregunta. Prueba otra.',
          validationSource: 'AI_VERIFIED',
          interpretedEntity: aiEval.interpretedEntity || undefined,
          confidence: aiEval.confidence,
          evidence: aiEval.evidenceSummaryEs ? [aiEval.evidenceSummaryEs] : undefined,
          scoringVersion: RARISIMO_SCORING_VERSION,
        };
        setHybridCache(cacheKey, rejected);
        return emitTelemetry(rejected, 'AI_VERIFIED', wdDetail.externalOutcome, false, null);
      }

      // Ambiguous answer -> let player clarify (without losing timestamp)
      if (aiEval.verdict === 'AMBIGUOUS' && aiEval.suggestedCandidates.length > 0) {
        return emitTelemetry(
          {
            status: 'NEEDS_CLARIFICATION',
            autoCorrected: false,
            reason: '¿Querías decir...?',
            candidates: aiEval.suggestedCandidates.slice(0, 3).map((c, i) => ({
              answerId: `ai_cand_${i}::${c}`,
              label: c,
            })),
            interpretedEntity: aiEval.interpretedEntity || undefined,
            confidence: aiEval.confidence,
            scoringVersion: RARISIMO_SCORING_VERSION,
          },
          'AI_VERIFIED',
          wdDetail.externalOutcome,
          false,
          'ambiguous_ai_candidates',
        );
      }
    }
  }

  // ---- Stage E: Unresolved but plausible -> allow provisional submission instead of unfair 0 m! ----
  return emitTelemetry(
    {
      status: 'UNVERIFIED',
      autoCorrected: false,
      reason: 'Estamos comprobando tu respuesta.',
      provisionalAllowed: constraints.acceptsOpenEntities,
      scoringVersion: RARISIMO_SCORING_VERSION,
    },
    wdDetail.externalOutcome === 'TIMEOUT' ? 'TIMEOUT' : 'FALLBACK',
    wdDetail.externalOutcome,
    wdDetail.cacheHit,
    wdDetail.externalOutcome === 'TIMEOUT' ? 'external_timeout' : 'unverified_entity_or_trait',
  );
}

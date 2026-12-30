import type {
  RarisimoAnswerOption,
  RarisimoMatchResult,
  RarisimoQuestionRecord,
  RarisimoTierId,
} from '../../types/rarisimo';
import { RARISIMO_TIERS } from '../../types/rarisimo';
import { deriveQuestionConstraints, RARISIMO_SCORING_VERSION } from './constraints';
import { damerauLevenshtein, normalizeRarisimoText, stripLeadingArticle } from './matcher';

/**
 * Semantic Concept & Context-Dependent Entity Disambiguation Layer.
 *
 * IMPORTANT: This is NOT a closed answer catalog — open questions continue to
 * flow through Wikidata + AI hybrid semantic verification. This module specifically:
 * 1) Resolves well-known polysemy using the question's geographic/taxonomic context
 *    (e.g. "pantera negra" -> African melanistic leopard vs American melanistic jaguar).
 * 2) Normalizes cross-language & missing-preposition aliases for real-world concepts
 *    (e.g. "freidora aire", "freidora sin aceite", "air fryer" -> "Freidora de aire").
 * 3) Provides deterministic negative factual checks (e.g. exclusively Australian mammals
 *    submitted for Africa) with clear educational Spanish explanations.
 */

interface PolysemousConceptRule {
  id: string;
  canonicalTerms: string[];
  aliases: string[];
  resolveForQuestion: (
    question: RarisimoQuestionRecord,
    rawInput: string,
    wasTypoCorrected: boolean,
  ) => RarisimoMatchResult | null;
}

function makeSemanticAnswer(
  id: string,
  label: string,
  aliases: string[],
  tier: RarisimoTierId,
  note: string,
): RarisimoAnswerOption {
  return {
    id: `sem_${id}`,
    label,
    aliases,
    tier,
    points: RARISIMO_TIERS[tier].points,
    note,
  };
}

/**
 * Context-sensitive semantic concept rules for tricky cross-language / polysemous entities.
 */
const POLYSEMOUS_RULES: PolysemousConceptRule[] = [
  // ---- PANTERA NEGRA (Black Panther): melanistic leopard (Africa/Asia) vs melanistic jaguar (America) ----
  {
    id: 'black_panther',
    canonicalTerms: ['pantera negra', 'black panther', 'pantera melanica'],
    aliases: [
      'pantera negra',
      'pantera',
      'black panther',
      'leopardo melanico',
      'leopardo negro',
      'jaguar melanico',
      'jaguar negro',
      'melanistic leopard',
      'melanistic jaguar',
    ],
    resolveForQuestion: (question, rawInput, wasTypoCorrected) => {
      const c = deriveQuestionConstraints(question);
      const norm = stripLeadingArticle(normalizeRarisimoText(rawInput));
      const isPantherOnly = norm === 'pantera' || norm === 'pantera negra' || norm === 'black panther' || norm === 'pantera melanica' || norm === 'pantera negraa';
      const isLeopardExplicit = norm.includes('leopardo') || norm.includes('leopard');
      const isJaguarExplicit = norm.includes('jaguar');

      if (!question.templateId.startsWith('ani_')) return null;

      // Reject wrong-continent explicit species
      if (isJaguarExplicit && (c.geoScope === 'africa' || c.geoScope === 'asia' || c.geoScope === 'oceania' || c.geoScope === 'europa')) {
        return {
          status: 'INVALID',
          autoCorrected: false,
          reason: 'El jaguar (incluida su variante melánica) habita de forma natural en América, no en África ni Asia. En África vive el leopardo melánico.',
          validationSource: 'SEMANTIC',
          evidence: ['Panthera onca es nativa exclusivamente de América.'],
        };
      }
      if (isLeopardExplicit && (c.geoScope === 'america' || c.geoScope === 'oceania')) {
        return {
          status: 'INVALID',
          autoCorrected: false,
          reason: 'El leopardo (incluida su variante melánica) habita de forma natural en África y Asia, no en América ni Oceanía.',
          validationSource: 'SEMANTIC',
          evidence: ['Panthera pardus es nativa de África y Asia.'],
        };
      }

      // Disallow marine/aquatic/non-mammal mismatches cleanly
      if (c.geoScope === 'oceano') {
        return {
          status: 'INVALID',
          autoCorrected: false,
          reason: 'La pantera negra es un felino terrestre, no un mamífero marino.',
          validationSource: 'SEMANTIC',
        };
      }
      if (c.animalClass && c.animalClass !== 'mamifero') {
        return {
          status: 'INVALID',
          autoCorrected: false,
          reason: 'La pantera negra es un mamífero felino (no ave, reptil ni invertebrado).',
          validationSource: 'SEMANTIC',
        };
      }
      if (c.letterConstraint && c.letterConstraint !== 'P' && c.letterConstraint !== 'L' && c.letterConstraint !== 'J') {
        return null;
      }

      // Valid African / Asian interpretation -> Melanistic Leopard (Panthera pardus)
      if (c.geoScope === 'africa' || c.geoScope === 'asia') {
        const label = 'Pantera negra (leopardo melánico)';
        const opt = makeSemanticAnswer(
          'pantera_negra_leopardo',
          label,
          ['Pantera negra', 'Black panther', 'Leopardo melánico', 'Leopardo negro'],
          'CURIOSA',
          'En África y Asia, la «pantera negra» es un leopardo (Panthera pardus) con melanismo.',
        );
        return {
          status: 'VALID',
          answer: opt,
          autoCorrected: wasTypoCorrected || norm !== 'pantera negra',
          correctedFrom: wasTypoCorrected || norm !== 'pantera negra' ? rawInput : undefined,
          validationSource: 'SEMANTIC',
          interpretedEntity: label,
          recognizedAliases: opt.aliases,
          confidence: 0.98,
          evidence: ['Variante melánica de Panthera pardus (leopardo), mamífero nativo de África y Asia.'],
          scoringVersion: RARISIMO_SCORING_VERSION,
        };
      }

      // Valid American interpretation -> Melanistic Jaguar (Panthera onca)
      if (c.geoScope === 'america') {
        const label = 'Pantera negra (jaguar melánico)';
        const opt = makeSemanticAnswer(
          'pantera_negra_jaguar',
          label,
          ['Pantera negra', 'Black panther', 'Jaguar melánico', 'Jaguar negro'],
          'CURIOSA',
          'En América, la «pantera negra» es un jaguar (Panthera onca) con melanismo.',
        );
        return {
          status: 'VALID',
          answer: opt,
          autoCorrected: wasTypoCorrected || norm !== 'pantera negra',
          correctedFrom: wasTypoCorrected || norm !== 'pantera negra' ? rawInput : undefined,
          validationSource: 'SEMANTIC',
          interpretedEntity: label,
          recognizedAliases: opt.aliases,
          confidence: 0.98,
          evidence: ['Variante melánica de Panthera onca (jaguar), mamífero nativo de América.'],
          scoringVersion: RARISIMO_SCORING_VERSION,
        };
      }

      // Reject exclusively European / Oceanian questions
      if (c.geoScope === 'europa' || c.geoScope === 'oceania') {
        return {
          status: 'INVALID',
          autoCorrected: false,
          reason: `La pantera negra (leopardo o jaguar melánico) no habita de forma natural en ${c.geoScope === 'europa' ? 'Europa' : 'Oceanía'}.`,
          validationSource: 'SEMANTIC',
        };
      }

      // Generic mammal / animal / predator / nocturnal question (both interpretations valid!)
      if (isPantherOnly || isLeopardExplicit || isJaguarExplicit) {
        const label = isLeopardExplicit
          ? 'Leopardo melánico (pantera negra)'
          : isJaguarExplicit
          ? 'Jaguar melánico (pantera negra)'
          : 'Pantera negra';
        const opt = makeSemanticAnswer(
          isLeopardExplicit ? 'pantera_negra_leopardo' : isJaguarExplicit ? 'pantera_negra_jaguar' : 'pantera_negra',
          label,
          ['Pantera negra', 'Black panther'],
          'CONOCIDA',
          'Nombre común de grandes félidos (leopardo o jaguar) con melanismo.',
        );
        return {
          status: 'VALID',
          answer: opt,
          autoCorrected: wasTypoCorrected,
          correctedFrom: wasTypoCorrected ? rawInput : undefined,
          validationSource: 'SEMANTIC',
          interpretedEntity: label,
          recognizedAliases: opt.aliases,
          confidence: 0.96,
          evidence: ['Nombre común válido para variantes melánicas de grandes félidos (Panthera pardus / Panthera onca).'],
          scoringVersion: RARISIMO_SCORING_VERSION,
        };
      }
      return null;
    },
  },

  // ---- AIR FRYER (Freidora de aire / sin aceite / air fryer) ----
  {
    id: 'air_fryer',
    canonicalTerms: ['freidora de aire', 'freidora sin aceite', 'air fryer'],
    aliases: ['freidora de aire', 'freidora aire', 'freidora sin aceite', 'air fryer', 'airfryer', 'aerofreidora'],
    resolveForQuestion: (question, rawInput, wasTypoCorrected) => {
      const cfg = question.configKey;
      const isKitchenOrGenericObj =
        cfg === 'gen_object_property:cocina' ||
        (question.templateId === 'gen_object_letter' && deriveQuestionConstraints(question).letterConstraint === 'F');
      if (!isKitchenOrGenericObj) return null;

      const norm = stripLeadingArticle(normalizeRarisimoText(rawInput));
      const exactCanonical = norm === 'freidora de aire';
      const opt = makeSemanticAnswer(
        'freidora_de_aire',
        'Freidora de aire',
        ['Freidora de aire', 'Freidora sin aceite', 'Air fryer', 'Airfryer'],
        'CONOCIDA',
        'Electrodoméstico de cocina que cocina por convección de aire caliente.',
      );
      return {
        status: 'VALID',
        answer: opt,
        autoCorrected: wasTypoCorrected || !exactCanonical,
        correctedFrom: wasTypoCorrected || !exactCanonical ? rawInput : undefined,
        validationSource: 'SEMANTIC',
        interpretedEntity: 'Freidora de aire (air fryer)',
        recognizedAliases: opt.aliases,
        confidence: 0.99,
        evidence: ['Electrodoméstico de cocina ampliamente reconocido (freidora de aire / air fryer).'],
        scoringVersion: RARISIMO_SCORING_VERSION,
      };
    },
  },
];

/**
 * Known exclusive habitats for quick deterministic false-positive rejection
 * on continent-scoped mammal/animal questions.
 */
const EXCLUSIVE_CONTINENT_ANIMALS: Array<{ terms: string[]; label: string; native: string[] }> = [
  { terms: ['canguro', 'kangaroo'], label: 'Canguro', native: ['oceania'] },
  { terms: ['koala'], label: 'Koala', native: ['oceania'] },
  { terms: ['ornitorrinco', 'platypus'], label: 'Ornitorrinco', native: ['oceania'] },
  { terms: ['wombat', 'uombat'], label: 'Wombat', native: ['oceania'] },
  { terms: ['quokka'], label: 'Quokka', native: ['oceania'] },
  { terms: ['equidna', 'echidna'], label: 'Equidna', native: ['oceania'] },
  { terms: ['numbat'], label: 'Numbat', native: ['oceania'] },
  { terms: ['oso panda', 'panda gigante', 'giant panda'], label: 'Oso panda', native: ['asia'] },
  { terms: ['tigre', 'tiger'], label: 'Tigre', native: ['asia'] },
  { terms: ['orangutan'], label: 'Orangután', native: ['asia'] },
  { terms: ['capibara', 'carpincho', 'capybara'], label: 'Capibara', native: ['america'] },
  { terms: ['perezoso', 'sloth'], label: 'Perezoso', native: ['america'] },
  { terms: ['armadillo'], label: 'Armadillo', native: ['america'] },
  { terms: ['mapache', 'raccoon'], label: 'Mapache', native: ['america'] },
  { terms: ['llama'], label: 'Llama', native: ['america'] },
  { terms: ['lemur'], label: 'Lémur', native: ['africa'] },
  { terms: ['okapi'], label: 'Okapi', native: ['africa'] },
  { terms: ['jirafa', 'giraffe'], label: 'Jirafa', native: ['africa'] },
];

const CONTINENT_ES: Record<string, string> = {
  africa: 'África',
  america: 'América',
  asia: 'Asia',
  europa: 'Europa',
  oceania: 'Oceanía',
  oceano: 'los océanos',
};

/**
 * Strip simple consecutive triple/double accidental trailing letters ("negraa" -> "negra")
 * for forgiving typo comparison without corrupting legitimate Spanish double letters (ll, rr, cc, ee).
 */
export function collapseAccidentalRepeats(normalized: string): string {
  return normalized.replace(/([a-bd-km-qt-z])\1+/g, '$1').replace(/(.)\1{2,}/g, '$1');
}

/**
 * Checks semantic disambiguation rules & deterministic geographic/taxonomic mismatches
 * BEFORE hitting external network calls. Returns null when open verification should proceed.
 */
export function resolveSemanticConcept(
  question: RarisimoQuestionRecord,
  rawInput: string,
): RarisimoMatchResult | null {
  const norm = stripLeadingArticle(normalizeRarisimoText(rawInput));
  if (!norm || norm.length < 2) return null;
  const collapsed = collapseAccidentalRepeats(norm);

  // 1. Check polysemous / cross-language semantic rules with smart typo tolerance
  for (const rule of POLYSEMOUS_RULES) {
    let matched = false;
    let wasTypo = false;

    for (const al of rule.aliases) {
      const alNorm = stripLeadingArticle(normalizeRarisimoText(al));
      if (norm === alNorm) {
        matched = true;
        break;
      }
      if (collapsed === collapseAccidentalRepeats(alNorm)) {
        matched = true;
        wasTypo = true;
        break;
      }
      if (alNorm.length >= 6 && Math.abs(norm.length - alNorm.length) <= 2) {
        const d = damerauLevenshtein(norm, alNorm);
        if (d === 1 || (alNorm.length >= 10 && d <= 2)) {
          matched = true;
          wasTypo = true;
          break;
        }
      }
    }

    if (matched) {
      const resolved = rule.resolveForQuestion(question, rawInput, wasTypo);
      if (resolved) return resolved;
    }
  }

  // 2. Deterministic wrong-continent rejection for classic well-known species
  const c = deriveQuestionConstraints(question);
  if (question.templateId.startsWith('ani_') && c.geoScope && CONTINENT_ES[c.geoScope]) {
    for (const item of EXCLUSIVE_CONTINENT_ANIMALS) {
      if (item.terms.some((t) => norm === t || collapsed === t)) {
        if (!item.native.includes(c.geoScope)) {
          const nativeText = item.native.map((n) => CONTINENT_ES[n] ?? n).join(' y ');
          return {
            status: 'INVALID',
            autoCorrected: false,
            reason: `${item.label} habita de forma natural en ${nativeText}, no en ${CONTINENT_ES[c.geoScope]}. ¡Prueba otra respuesta!`,
            validationSource: 'SEMANTIC',
            evidence: [`Distribución natural: ${nativeText}.`],
          };
        }
      }
    }
  }

  return null;
}

/**
 * Generates a normalized canonical duplicate-grouping key so synonyms
 * (e.g. "freidora de aire", "air fryer", "freidora sin aceite") collapse consistently.
 */
export function getCanonicalConceptKey(label: string): string {
  const norm = stripLeadingArticle(normalizeRarisimoText(label));
  for (const rule of POLYSEMOUS_RULES) {
    if (rule.aliases.some((al) => stripLeadingArticle(normalizeRarisimoText(al)) === norm)) {
      return `concept:${rule.id}`;
    }
  }
  return `text:${norm}`;
}

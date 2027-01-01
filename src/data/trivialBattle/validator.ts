import type {
  TrivialConcreteCategoryId,
  TrivialDifficulty,
  TrivialQuestion,
} from '../../types/trivialBattle';

export function normalizeQuestionText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[¿?¡!.,;:()"'«»—–-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface TrivialValidationIssue {
  questionId: string;
  severity: 'error' | 'warning';
  code: string;
  message: string;
}

export interface TrivialValidationReport {
  totalQuestions: number;
  validQuestions: number;
  errorCount: number;
  warningCount: number;
  byCategory: Record<TrivialConcreteCategoryId, number>;
  byDifficulty: Record<TrivialDifficulty, number>;
  issues: TrivialValidationIssue[];
}

const AMBIGUOUS_PATTERNS = [
  /todas las anteriores/i,
  /ninguna de las anteriores/i,
  /\b(a|b|c|d)\s+y\s+(a|b|c|d)\b/i,
  /\[.*\]/,
  /\btodo\b.*\bningun/i,
];

const PLACEHOLDER_PATTERNS = [
  /lorem ipsum/i,
  /\bTBD\b/i,
  /\bTODO\b/,
  /opcion\s+[1-4]/i,
];

export function validateTrivialQuestionBank(questions: TrivialQuestion[]): TrivialValidationReport {
  const issues: TrivialValidationIssue[] = [];
  const seenIds = new Set<string>();
  const seenQuestions = new Map<string, string>();
  const validIds = new Set<string>();

  const byCategory: Record<TrivialConcreteCategoryId, number> = {
    geography: 0,
    history: 0,
    science: 0,
    movies_tv: 0,
    music: 0,
    video_games: 0,
    sports: 0,
    animals_nature: 0,
    food: 0,
    art_culture: 0,
    technology: 0,
    everyday_life: 0,
    fun_facts: 0,
  };

  const byDifficulty: Record<TrivialDifficulty, number> = {
    easy: 0,
    normal: 0,
    hard: 0,
  };

  for (const q of questions) {
    let hasError = false;
    const pushErr = (code: string, message: string) => {
      hasError = true;
      issues.push({ questionId: q.id || '(sin id)', severity: 'error', code, message });
    };
    const pushWarn = (code: string, message: string) => {
      issues.push({ questionId: q.id || '(sin id)', severity: 'warning', code, message });
    };

    if (!q.id || seenIds.has(q.id)) {
      pushErr('DUPLICATE_ID', `ID inválido o duplicado: ${q.id}`);
    } else {
      seenIds.add(q.id);
    }

    if (!q.question || q.question.trim().length < 12) {
      pushErr('QUESTION_TOO_SHORT', `Pregunta demasiado corta: "${q.question}"`);
    }

    if (!q.question.includes('¿') && !q.question.endsWith('?') && !q.question.endsWith(':')) {
      pushWarn('QUESTION_PUNCTUATION', `Posible falta de signos de interrogación: "${q.question}"`);
    }

    const normQ = normalizeQuestionText(q.question);
    if (seenQuestions.has(normQ)) {
      pushErr('DUPLICATE_QUESTION', `Pregunta duplicada con ${seenQuestions.get(normQ)}: "${q.question}"`);
    } else {
      seenQuestions.set(normQ, q.id);
    }

    if (!Array.isArray(q.options) || q.options.length !== 4) {
      pushErr('INVALID_OPTIONS_COUNT', `Debe tener exactamente 4 opciones.`);
    } else {
      const seenOpts = new Set<string>();
      for (let i = 0; i < 4; i++) {
        const opt = q.options[i];
        if (!opt || !opt.trim()) {
          pushErr('EMPTY_OPTION', `Opción ${i} vacía.`);
          continue;
        }
        const normOpt = normalizeQuestionText(opt);
        if (seenOpts.has(normOpt)) {
          pushErr('DUPLICATE_OPTION', `Opciones duplicadas en ${q.id}: "${opt}"`);
        } else {
          seenOpts.add(normOpt);
        }
        if (AMBIGUOUS_PATTERNS.some((p) => p.test(opt))) {
          pushErr('AMBIGUOUS_OPTION', `Opción ambigua o estilo examen no permitido: "${opt}"`);
        }
        if (PLACEHOLDER_PATTERNS.some((p) => p.test(opt))) {
          pushErr('PLACEHOLDER_TEXT', `Texto placeholder detectado en opción: "${opt}"`);
        }
      }
    }

    if (![0, 1, 2, 3].includes(q.correctIndex)) {
      pushErr('INVALID_CORRECT_INDEX', `correctIndex inválido: ${q.correctIndex}`);
    }

    if (!q.explanation || q.explanation.trim().length < 15) {
      pushErr('EXPLANATION_TOO_SHORT', `Explicación demasiado corta o vacía.`);
    }

    if (PLACEHOLDER_PATTERNS.some((p) => p.test(q.question) || p.test(q.explanation))) {
      pushErr('PLACEHOLDER_TEXT', `Texto placeholder detectado en pregunta o explicación.`);
    }

    if (!(q.category in byCategory)) {
      pushErr('INVALID_CATEGORY', `Categoría desconocida: ${q.category}`);
    }

    if (!(q.difficulty in byDifficulty)) {
      pushErr('INVALID_DIFFICULTY', `Dificultad desconocida: ${q.difficulty}`);
    }

    if (!hasError) {
      validIds.add(q.id);
      byCategory[q.category] += 1;
      byDifficulty[q.difficulty] += 1;
    }
  }

  return {
    totalQuestions: questions.length,
    validQuestions: validIds.size,
    errorCount: issues.filter((i) => i.severity === 'error').length,
    warningCount: issues.filter((i) => i.severity === 'warning').length,
    byCategory,
    byDifficulty,
    issues,
  };
}

import type { Question } from '../content/schemas';
import type { QuizAttempt } from '../store/quizHistory';

export interface QuizSessionAnswer {
  questionId: string;
  selectedIndex: number;
  isCorrect: boolean;
}

export interface QuizScoreSummary {
  total: number;
  correct: number;
  percent: number;
  passed: boolean; // >= 25/30 in examen (~83%) or >= 75% otherwise
  wrongQuestionIds: string[];
  perCategory: Record<string, { correct: number; total: number }>;
}

/**
 * Pure timestamp-based countdown helper so timers survive backgrounded tabs
 * or locked phone screens without drifting like setInterval counters.
 */
export function computeRemainingSeconds(
  startedAtMs: number,
  durationSeconds: number,
  nowMs: number = Date.now()
): number {
  const elapsedSec = Math.floor((nowMs - startedAtMs) / 1000);
  return Math.max(0, durationSeconds - elapsedSec);
}

export function scoreQuizSession(
  questions: Question[],
  answers: Record<string, number>,
  mode: 'categorie' | 'mixte' | 'examen' | 'erreurs'
): QuizScoreSummary {
  let correct = 0;
  const wrongQuestionIds: string[] = [];
  const perCategory: Record<string, { correct: number; total: number }> = {};

  for (const q of questions) {
    const selected = answers[q.id];
    const isCorrect = selected === q.bonne_reponse;
    if (!perCategory[q.categorie]) {
      perCategory[q.categorie] = { correct: 0, total: 0 };
    }
    perCategory[q.categorie].total += 1;
    if (isCorrect) {
      correct += 1;
      perCategory[q.categorie].correct += 1;
    } else {
      wrongQuestionIds.push(q.id);
    }
  }

  const total = questions.length;
  const percent = total > 0 ? Math.round((correct / total) * 100) : 0;
  const passed = mode === 'examen' ? correct >= Math.ceil(total * 0.8) : percent >= 70;

  return { total, correct, percent, passed, wrongQuestionIds, perCategory };
}

export interface CategoryStat {
  categorie: string;
  correct: number;
  total: number;
  percent: number;
}

export function aggregateCategoryStats(attempts: QuizAttempt[]): CategoryStat[] {
  const map: Record<string, { correct: number; total: number }> = {};
  for (const a of attempts) {
    for (const [cat, stats] of Object.entries(a.perCategory)) {
      if (!map[cat]) map[cat] = { correct: 0, total: 0 };
      map[cat].correct += stats.correct;
      map[cat].total += stats.total;
    }
  }
  return Object.entries(map)
    .map(([categorie, s]) => ({
      categorie,
      correct: s.correct,
      total: s.total,
      percent: s.total > 0 ? Math.round((s.correct / s.total) * 100) : 0,
    }))
    .sort((a, b) => a.percent - b.percent);
}

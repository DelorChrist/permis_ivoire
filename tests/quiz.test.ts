import { describe, it, expect } from 'vitest';
import {
  aggregateCategoryStats,
  computeRemainingSeconds,
  scoreQuizSession,
} from '../src/quiz/engine';
import { generateSignQuestions } from '../src/quiz/generator';
import { loadContent } from '../src/content/loader';

describe('Moteur de quiz et scoring', () => {
  it('calcule correctement le temps restant via horodatage (résistant à l’arrière-plan)', () => {
    const start = 1_000_000;
    expect(computeRemainingSeconds(start, 1200, start + 300_000)).toBe(900);
    expect(computeRemainingSeconds(start, 1200, start + 1_500_000)).toBe(0);
  });

  it('calcule le score, le taux de réussite et les questions ratées', () => {
    const sample = loadContent().questions.slice(0, 4);
    const answers: Record<string, number> = {
      [sample[0].id]: sample[0].bonne_reponse,
      [sample[1].id]: sample[1].bonne_reponse,
      [sample[2].id]: sample[2].bonne_reponse,
      [sample[3].id]: (sample[3].bonne_reponse + 1) % sample[3].choix.length,
    };
    const res = scoreQuizSession(sample, answers, 'mixte');
    expect(res.total).toBe(4);
    expect(res.correct).toBe(3);
    expect(res.percent).toBe(75);
    expect(res.passed).toBe(true);
    expect(res.wrongQuestionIds).toEqual([sample[3].id]);
  });

  it('génère des questions de panneaux avec 4 choix distincts incluant la bonne réponse', () => {
    const signs = loadContent().signs.slice(0, 20);
    const generated = generateSignQuestions(signs, { limit: 5, rng: () => 0.42 });
    expect(generated).toHaveLength(5);
    for (const q of generated) {
      expect(q.choix).toHaveLength(4);
      expect(new Set(q.choix).size).toBe(4);
      expect(q.bonne_reponse).toBeGreaterThanOrEqual(0);
      expect(q.bonne_reponse).toBeLessThan(4);
    }
  });

  it('trie les statistiques par catégorie des points les plus faibles aux plus forts', () => {
    const stats = aggregateCategoryStats([
      {
        id: '1',
        date: new Date().toISOString(),
        mode: 'mixte',
        total: 4,
        correct: 2,
        durationSec: 60,
        wrongQuestionIds: [],
        perCategory: {
          interdiction: { correct: 2, total: 2 },
          danger_permanent: { correct: 0, total: 2 },
        },
      },
    ]);
    expect(stats[0].categorie).toBe('danger_permanent');
    expect(stats[0].percent).toBe(0);
    expect(stats[1].categorie).toBe('interdiction');
    expect(stats[1].percent).toBe(100);
  });
});

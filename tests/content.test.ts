import { describe, it, expect } from 'vitest';
import { loadContent } from '../src/content/loader';

describe('Intégrité des données du livret', () => {
  const content = loadContent();

  it('charge les panneaux, leçons, questions et scénarios sans erreur Zod', () => {
    expect(content.signs.length).toBeGreaterThan(80);
    expect(content.lessons.length).toBeGreaterThan(10);
    expect(content.questions.length).toBeGreaterThan(30);
    expect(content.scenarios.length).toBeGreaterThanOrEqual(6);
  });

  it('garantit des identifiants uniques pour tous les panneaux et questions', () => {
    const signIds = content.signs.map((s) => s.id);
    expect(new Set(signIds).size).toBe(signIds.length);

    const qIds = content.questions.map((q) => q.id);
    expect(new Set(qIds).size).toBe(qIds.length);
  });

  it('vérifie que chaque bonne_reponse est dans les bornes de choix et que sign_id existe', () => {
    for (const q of content.questions) {
      expect(q.bonne_reponse).toBeGreaterThanOrEqual(0);
      expect(q.bonne_reponse).toBeLessThan(q.choix.length);
      if (q.sign_id) {
        expect(content.signsById.has(q.sign_id)).toBe(true);
      }
    }
  });

  it('vérifie que chaque sign_id référencé dans les leçons et scénarios existe', () => {
    for (const l of content.lessons) {
      for (const id of l.sign_ids) {
        expect(content.signsById.has(id)).toBe(true);
      }
    }
    for (const sc of content.scenarios) {
      for (const ev of sc.evenements) {
        if (ev.sign_id) {
          expect(content.signsById.has(ev.sign_id)).toBe(true);
        }
        expect(content.lessonsById.has(ev.lecon_id)).toBe(true);
      }
    }
  });
});

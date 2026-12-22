import { loadContent } from '../content/loader';
import type { Question, Sign, SignCategory } from '../content/schemas';

function shuffle<T>(items: T[], rng: () => number = Math.random): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Generates "Que signifie ce panneau ?" questions dynamically from signs.json.
 * Distractors are selected from the same category when possible so questions stay challenging.
 */
export function generateSignQuestions(
  signs: Sign[],
  opts?: { categorie?: SignCategory; limit?: number; rng?: () => number }
): Question[] {
  const rng = opts?.rng ?? Math.random;
  const pool = opts?.categorie
    ? signs.filter((s) => s.categorie === opts.categorie)
    : signs;

  if (pool.length === 0) return [];

  const shuffled = shuffle(pool, rng);
  const selected = opts?.limit ? shuffled.slice(0, opts.limit) : shuffled;

  return selected.map((sign) => {
    const sameCat = signs.filter((s) => s.categorie === sign.categorie && s.id !== sign.id);
    const fallback = signs.filter((s) => s.categorie !== sign.categorie && s.id !== sign.id);
    const distractorPool = sameCat.length >= 3 ? sameCat : [...sameCat, ...fallback];
    const distractors = shuffle(distractorPool, rng)
      .slice(0, 3)
      .map((s) => s.nom);

    const choix = shuffle([sign.nom, ...distractors], rng);
    const bonne_reponse = choix.indexOf(sign.nom);

    return {
      id: `gen-${sign.id}`,
      categorie: sign.categorie,
      type: 'signification',
      question: 'Que signifie ce panneau ?',
      choix,
      bonne_reponse,
      explication: `${sign.signification}${sign.regle ? ` ${sign.regle}` : ''} (Livret p.${sign.page_livret}).`,
      sign_id: sign.id,
      difficulte: sign.statut === 'a_verifier' ? 2 : 1,
      page_livret: sign.page_livret,
      statut: sign.statut === 'a_verifier' ? 'a_verifier' : 'ok',
    };
  });
}

export function buildQuizPool(opts: {
  mode: 'categorie' | 'mixte' | 'examen' | 'erreurs';
  categorie?: SignCategory;
  wrongIds?: string[];
  limit?: number;
  rng?: () => number;
}): Question[] {
  const rng = opts.rng ?? Math.random;
  const content = loadContent();

  if (opts.mode === 'erreurs') {
    const ids = new Set(opts.wrongIds ?? []);
    const allGenerated = generateSignQuestions(content.signs, { rng });
    const combined = [...content.questions, ...allGenerated];
    return shuffle(
      combined.filter((q) => ids.has(q.id)),
      rng
    );
  }

  if (opts.mode === 'categorie' && opts.categorie) {
    const authored = content.questions.filter((q) => q.categorie === opts.categorie);
    const generated = generateSignQuestions(content.signs, {
      categorie: opts.categorie,
      limit: 10,
      rng,
    });
    const combined = shuffle([...authored, ...generated], rng);
    return opts.limit ? combined.slice(0, opts.limit) : combined.slice(0, 12);
  }

  // Mixte or Examen (30 questions)
  const target = opts.mode === 'examen' ? 30 : (opts.limit ?? 15);
  const generated = generateSignQuestions(content.signs, {
    limit: Math.max(12, target),
    rng,
  });
  const combined = shuffle([...content.questions, ...generated], rng);
  return combined.slice(0, target);
}

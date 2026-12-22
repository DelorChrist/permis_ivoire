import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Clock,
  Shuffle,
  RotateCcw,
  Target,
  Play,
} from 'lucide-react';
import { loadContent } from '../content/loader';
import type { SignCategory } from '../content/schemas';
import { useQuizHistoryStore } from '../store/quizHistory';
import { CATEGORY_META } from '../content/categories';
import { clsx } from '../utils/clsx';

export function QuizHubPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const content = loadContent();
  const { lastWrongIds } = useQuizHistoryStore();

  const initialCat = (params.get('cat') as SignCategory) || 'danger_permanent';
  const [selectedCat, setSelectedCat] = useState<SignCategory>(initialCat);

  const quizCategories = content.lessons.filter((l) => l.sign_ids.length > 0);

  const start = (mode: 'categorie' | 'mixte' | 'examen' | 'erreurs', cat?: SignCategory) => {
    const search = new URLSearchParams({ mode });
    if (cat) search.set('cat', cat);
    navigate(`/quiz/session?${search.toString()}`);
  };

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="font-display font-extrabold text-3xl sm:text-4xl">Quiz & Examen</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Correction immédiate avec explication tirée du livret. Les questions de reconnaissance de
          panneaux sont générées avec des pièges de la même catégorie.
        </p>
      </header>

      {/* Modes principaux */}
      <section className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <button
          type="button"
          onClick={() => start('examen')}
          className="plaque plaque-interactive p-5 text-left flex flex-col gap-3 cursor-pointer border-signal-red"
        >
          <div className="flex items-center justify-between">
            <div className="w-11 h-11 rounded-xl bg-signal-red text-white inline-flex items-center justify-center">
              <Clock className="w-6 h-6" aria-hidden="true" />
            </div>
            <span className="text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded-md bg-signal-red/10 text-signal-red dark:text-[#FCA5A5]">
              30 questions · 20 min
            </span>
          </div>
          <div>
            <h2 className="font-display font-bold text-2xl">Mode examen</h2>
            <p className="text-sm text-[var(--text-secondary)]">
              Conditions d&apos;épreuve chronométrée avec résultat détaillé et seuil de réussite.
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => start('mixte')}
          className="plaque plaque-interactive p-5 text-left flex flex-col gap-3 cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <div className="w-11 h-11 rounded-xl bg-signal-blue text-white inline-flex items-center justify-center">
              <Shuffle className="w-6 h-6" aria-hidden="true" />
            </div>
            <span className="text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded-md bg-signal-blue/10 text-signal-blue dark:text-signal-yellow">
              15 questions
            </span>
          </div>
          <div>
            <h2 className="font-display font-bold text-2xl">Quiz mixte</h2>
            <p className="text-sm text-[var(--text-secondary)]">
              Mélange aléatoire de toutes les catégories disponibles du livret.
            </p>
          </div>
        </button>
      </section>

      {/* Refaire mes erreurs */}
      {lastWrongIds.length > 0 && (
        <section className="plaque p-4 flex flex-wrap items-center justify-between gap-3 border-signal-orange">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-signal-orange text-white inline-flex items-center justify-center shrink-0">
              <RotateCcw className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-display font-bold text-xl leading-tight">
                Refaire mes dernières erreurs
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                {lastWrongIds.length} question{lastWrongIds.length > 1 ? 's' : ''} ratée
                {lastWrongIds.length > 1 ? 's' : ''} lors du dernier quiz.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => start('erreurs')}
            className="min-h-[44px] px-4 rounded-xl bg-signal-orange text-white font-bold text-sm hover:bg-signal-orange-bright cursor-pointer"
          >
            Reprendre
          </button>
        </section>
      )}

      <div className="road-divider" aria-hidden="true" />

      {/* Quiz par catégorie */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <Target className="w-5 h-5 text-signal-blue dark:text-signal-yellow" aria-hidden="true" />
          <h2 className="font-display font-bold text-2xl">Quiz par catégorie</h2>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
          {quizCategories.map((lesson) => {
            const meta = CATEGORY_META[lesson.categorie];
            const active = selectedCat === lesson.categorie;
            return (
              <button
                key={lesson.id}
                type="button"
                onClick={() => setSelectedCat(lesson.categorie)}
                className={clsx(
                  'min-h-[54px] p-3 rounded-xl border-2 text-left text-sm font-bold cursor-pointer transition-colors',
                  active
                    ? 'bg-bitume text-marquage border-bitume dark:bg-signal-yellow dark:text-bitume dark:border-signal-yellow'
                    : 'bg-marquage-card dark:bg-bitume border-marquage-border dark:border-bitume-line hover:border-bitume dark:hover:border-signal-yellow'
                )}
              >
                {meta.shortLabel}
              </button>
            );
          })}
        </div>

        <div>
          <button
            type="button"
            onClick={() => start('categorie', selectedCat)}
            className="inline-flex items-center justify-center gap-2 min-h-[48px] px-6 rounded-xl bg-signal-blue text-white font-bold text-sm hover:bg-signal-blue-dark cursor-pointer"
          >
            <Play className="w-4 h-4" aria-hidden="true" />
            Lancer : {CATEGORY_META[selectedCat].label}
          </button>
        </div>
      </section>
    </div>
  );
}

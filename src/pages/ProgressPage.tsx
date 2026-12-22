import { Link } from 'react-router-dom';
import { loadContent } from '../content/loader';
import { CATEGORY_META } from '../content/categories';
import { useProgressStore } from '../store/progress';
import { useQuizHistoryStore } from '../store/quizHistory';
import { aggregateCategoryStats } from '../quiz/engine';
import { KmMarker } from '../components/KmMarker';
import { formatDateFr, formatDuration } from '../utils/format';

export function ProgressPage() {
  const content = loadContent();
  const { learnedSignIds } = useProgressStore();
  const { attempts, driveRecords } = useQuizHistoryStore();

  const stats = aggregateCategoryStats(attempts);
  const learnedCount = learnedSignIds.filter((id) => content.signsById.has(id)).length;
  const globalPercent = Math.round((learnedCount / Math.max(1, content.signs.length)) * 100);

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="font-display font-extrabold text-3xl sm:text-4xl">Progrès & Statistiques</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Les catégories les plus faibles apparaissent en haut pour cibler tes révisions.
        </p>
      </header>

      <section className="plaque p-5 space-y-3">
        <h2 className="font-display font-bold text-2xl">Panneaux mémorisés</h2>
        <KmMarker
          percent={globalPercent}
          label={`${learnedCount} / ${content.signs.length} panneaux appris`}
        />
      </section>

      {/* Stats par catégorie */}
      <section className="plaque p-5 space-y-4">
        <h2 className="font-display font-bold text-2xl">Résultats par catégorie</h2>
        {stats.length === 0 ? (
          <p className="text-sm text-[var(--text-secondary)]">
            Aucun quiz terminé pour le moment.{' '}
            <Link to="/quiz" className="text-signal-blue dark:text-signal-yellow font-bold hover:underline">
              Commencer un quiz
            </Link>
          </p>
        ) : (
          <ul className="space-y-3.5">
            {stats.map((s) => {
              const meta = CATEGORY_META[s.categorie as keyof typeof CATEGORY_META];
              return (
                <li key={s.categorie}>
                  <KmMarker
                    percent={s.percent}
                    label={`${meta?.label ?? s.categorie} (${s.correct}/${s.total})`}
                    compact
                  />
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Historique quiz */}
      <section className="plaque p-5 space-y-3">
        <h2 className="font-display font-bold text-2xl">Historique des quiz</h2>
        {attempts.length === 0 ? (
          <p className="text-sm text-[var(--text-secondary)]">Aucune tentative enregistrée.</p>
        ) : (
          <ul className="divide-y divide-marquage-border/60 dark:divide-bitume-line">
            {attempts.slice(0, 12).map((a) => (
              <li key={a.id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                <div>
                  <span className="font-bold capitalize">{a.mode}</span>
                  {a.categorie && (
                    <span className="text-[var(--text-secondary)]">
                      {' '}
                      · {CATEGORY_META[a.categorie as keyof typeof CATEGORY_META]?.shortLabel ?? a.categorie}
                    </span>
                  )}
                  <p className="text-xs text-[var(--text-secondary)]">
                    {formatDateFr(a.date)} · {formatDuration(a.durationSec)}
                  </p>
                </div>
                <span className="font-display font-bold text-xl tabular-nums">
                  {a.correct}/{a.total}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Historique simulation */}
      {driveRecords.length > 0 && (
        <section className="plaque p-5 space-y-3">
          <h2 className="font-display font-bold text-2xl">Parcours de conduite</h2>
          <ul className="divide-y divide-marquage-border/60 dark:divide-bitume-line">
            {driveRecords.slice(0, 10).map((r) => (
              <li key={r.id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                <div>
                  <span className="font-bold">{r.titre}</span>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {formatDateFr(r.date)} · {r.errorsCount} erreur{r.errorsCount > 1 ? 's' : ''}
                  </p>
                </div>
                <span className="font-display font-bold text-xl tabular-nums">{r.score} pts</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

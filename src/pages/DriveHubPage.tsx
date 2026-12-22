import { Link } from 'react-router-dom';
import { Play, CarFront, Shuffle } from 'lucide-react';
import { loadContent } from '../content/loader';
import { useQuizHistoryStore } from '../store/quizHistory';
import { CATEGORY_META } from '../content/categories';

export function DriveHubPage() {
  const content = loadContent();
  const { driveRecords } = useQuizHistoryStore();

  const bestScore = (scenarioId: string) => {
    const records = driveRecords.filter((r) => r.scenarioId === scenarioId);
    if (records.length === 0) return null;
    return Math.max(...records.map((r) => r.score));
  };

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="font-display font-extrabold text-3xl sm:text-4xl">
          Simulation de conduite
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Conduis en vue de dessus : les panneaux apparaissent à la distance du livret (150 m hors
          agglomération, 50 m en agglomération). Contrôles clavier (flèches / ZQSD) et tactiles.
        </p>
      </header>

      {/* Balade libre */}
      <section className="plaque p-4 bg-[#062A52] text-white border-[#1F4B7A] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-[#FD8402] text-white inline-flex items-center justify-center shrink-0">
            <Shuffle className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-display font-bold text-2xl leading-tight text-white">Balade libre</h2>
            <p className="text-xs text-white/80">
              Parcours aléatoire mêlant panneaux de danger, interdictions, feux et passages.
            </p>
          </div>
        </div>
        <Link
          to="/conduite/libre"
          className="inline-flex items-center gap-2 min-h-[46px] px-5 rounded-xl bg-[#FD8402] text-[#062A52] font-bold text-sm hover:bg-[#ff9726] transition-colors"
        >
          <Play className="w-4 h-4" aria-hidden="true" />
          Rouler
        </Link>
      </section>

      {/* Scénarios progressifs */}
      <section className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        {content.scenarios.map((sc) => {
          const best = bestScore(sc.id);
          return (
            <Link
              key={sc.id}
              to={`/conduite/${sc.id}`}
              className="plaque plaque-interactive p-4 flex flex-col gap-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-signal-green text-white inline-flex items-center justify-center shrink-0">
                    <CarFront className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-signal-blue dark:text-signal-yellow">
                      Niveau {sc.niveau} · {sc.agglomeration ? 'Agglomération' : 'Hors agglo'}
                    </p>
                    <h2 className="font-display font-bold text-2xl leading-tight">{sc.titre}</h2>
                  </div>
                </div>
                {best !== null && (
                  <span className="font-display font-bold text-lg text-signal-green dark:text-[#6EE7B7] shrink-0">
                    {best} pts
                  </span>
                )}
              </div>

              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                {sc.description}
              </p>

              <div className="flex flex-wrap gap-1.5 pt-1">
                {sc.categories.map((c) => (
                  <span
                    key={c}
                    className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-marquage-muted dark:bg-bitume-elevated"
                  >
                    {CATEGORY_META[c]?.shortLabel ?? c}
                  </span>
                ))}
                <span className="ml-auto text-xs font-bold text-[var(--text-secondary)]">
                  {sc.longueur_m} m
                </span>
              </div>
            </Link>
          );
        })}
      </section>
    </div>
  );
}

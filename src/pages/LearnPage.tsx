import { Link } from 'react-router-dom';
import { ChevronRight, BookOpen } from 'lucide-react';
import { loadContent } from '../content/loader';
import { CATEGORY_META } from '../content/categories';
import { useProgressStore } from '../store/progress';
import { KmMarker } from '../components/KmMarker';
import { StatusBadge } from '../components/StatusBadge';
import { SignPlate } from '../components/SignPlate';

export function LearnPage() {
  const content = loadContent();
  const { learnedSignIds } = useProgressStore();

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="font-display font-extrabold text-3xl sm:text-4xl">Apprendre</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Chaque catégorie correspond à une section du livret. Ouvre une leçon pour voir les
          panneaux, la règle exacte et lancer les flashcards.
        </p>
      </header>

      {/* Grille de catégories */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {content.lessons.map((lesson) => {
          const meta = CATEGORY_META[lesson.categorie];
          const signs = lesson.sign_ids
            .map((id) => content.signsById.get(id))
            .filter((s): s is NonNullable<typeof s> => Boolean(s));
          const learned = signs.filter((s) => learnedSignIds.includes(s.id)).length;
          const percent = signs.length > 0 ? Math.round((learned / signs.length) * 100) : 0;
          const previewSign = signs[0];

          return (
            <Link
              key={lesson.id}
              to={`/apprendre/${lesson.categorie}`}
              className="plaque plaque-interactive p-4 flex flex-col gap-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {previewSign ? (
                    <SignPlate sign={previewSign} size="sm" />
                  ) : (
                    <div
                      className="w-14 h-14 rounded-xl inline-flex items-center justify-center shrink-0 border-2"
                      style={{
                        backgroundColor: meta.badgeColor,
                        borderColor: meta.borderColor,
                        color: meta.textColor,
                      }}
                    >
                      <BookOpen className="w-6 h-6" aria-hidden="true" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <h2 className="font-display font-bold text-xl leading-tight">
                      {lesson.titre}
                    </h2>
                    <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                      {signs.length > 0
                        ? `${signs.length} panneau${signs.length > 1 ? 'x' : ''}`
                        : 'Définition uniquement'}
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
              </div>

              {lesson.statut !== 'ok' && (
                <div>
                  <StatusBadge statut={lesson.statut} />
                </div>
              )}

              {signs.length > 0 && (
                <KmMarker
                  percent={percent}
                  label={`${learned} / ${signs.length} appris`}
                  compact
                />
              )}
            </Link>
          );
        })}
      </section>

      {/* Chapitres à venir */}
      {content.pendingChapters.length > 0 && (
        <section className="space-y-3 pt-2">
          <div className="road-divider" aria-hidden="true" />
          <div>
            <h2 className="font-display font-bold text-2xl">Chapitres à venir</h2>
            <p className="text-sm text-[var(--text-secondary)]">
              Ces chapitres seront disponibles prochainement.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {content.pendingChapters.map((ch) => (
              <div
                key={ch.id}
                className="rounded-xl border-2 border-dashed border-marquage-border dark:border-bitume-line p-3.5 bg-marquage-muted/40 dark:bg-bitume-elevated/40 space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-sm">{ch.titre}</span>
                  <StatusBadge statut="a_completer" />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

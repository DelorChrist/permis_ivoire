import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Circle,
  Layers,
  Search,
  ClipboardCheck,
} from 'lucide-react';
import { loadContent } from '../content/loader';
import type { SignCategory } from '../content/schemas';
import { useProgressStore } from '../store/progress';
import { SignPlate } from '../components/SignPlate';
import { StatusBadge } from '../components/StatusBadge';
import { KmMarker } from '../components/KmMarker';
import { normalizeText, clsx } from '../utils/format';

export function LessonPage() {
  const { categorie } = useParams<{ categorie: string }>();
  const [searchParams] = useSearchParams();
  const content = loadContent();
  const { learnedSignIds, toggleLearnedSign, setLastVisitedLesson } = useProgressStore();

  const [query, setQuery] = useState(() => searchParams.get('q') ?? '');
  const [shapeFilter, setShapeFilter] = useState<string>('toutes');
  const [statusFilter, setStatusFilter] = useState<'tous' | 'appris' | 'a_apprendre'>('tous');

  const lessonIndex = content.lessons.findIndex((l) => l.categorie === categorie);
  const lesson = lessonIndex >= 0 ? content.lessons[lessonIndex] : undefined;
  const prevLesson = lessonIndex > 0 ? content.lessons[lessonIndex - 1] : undefined;
  const nextLesson =
    lessonIndex >= 0 && lessonIndex < content.lessons.length - 1
      ? content.lessons[lessonIndex + 1]
      : undefined;

  useEffect(() => {
    if (lesson) setLastVisitedLesson(lesson.categorie);
  }, [lesson, setLastVisitedLesson]);

  const lessonSigns = useMemo(() => {
    if (!lesson) return [];
    return lesson.sign_ids
      .map((id) => content.signsById.get(id))
      .filter((s): s is NonNullable<typeof s> => Boolean(s));
  }, [lesson, content.signsById]);

  const shapes = useMemo(() => {
    const set = new Set(lessonSigns.map((s) => s.forme));
    return Array.from(set);
  }, [lessonSigns]);

  const filteredSigns = useMemo(() => {
    const q = normalizeText(query);
    return lessonSigns.filter((s) => {
      if (shapeFilter !== 'toutes' && s.forme !== shapeFilter) return false;
      const isLearned = learnedSignIds.includes(s.id);
      if (statusFilter === 'appris' && !isLearned) return false;
      if (statusFilter === 'a_apprendre' && isLearned) return false;
      if (!q) return true;
      return (
        normalizeText(s.nom).includes(q) ||
        normalizeText(s.signification).includes(q) ||
        normalizeText(s.regle).includes(q)
      );
    });
  }, [lessonSigns, query, shapeFilter, statusFilter, learnedSignIds]);

  if (!lesson) {
    return (
      <div className="plaque p-6 text-center space-y-3">
        <p className="font-display font-bold text-2xl">Leçon introuvable</p>
        <Link to="/apprendre" className="text-signal-blue font-bold hover:underline">
          Retour aux leçons
        </Link>
      </div>
    );
  }

  const learnedCount = lessonSigns.filter((s) => learnedSignIds.includes(s.id)).length;
  const percent = lessonSigns.length > 0 ? Math.round((learnedCount / lessonSigns.length) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-2">
        <Link
          to="/apprendre"
          className="inline-flex items-center gap-1.5 min-h-[44px] px-2 text-sm font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Toutes les leçons
        </Link>
      </div>

      {/* Résumé du cours */}
      <section className="plaque p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h1 className="font-display font-extrabold text-3xl sm:text-4xl leading-none">
              {lesson.titre}
            </h1>
            <StatusBadge statut={lesson.statut} />
          </div>
          <div className="flex flex-wrap gap-2">
            {lessonSigns.length > 0 && (
              <Link
                to={`/apprendre/${lesson.categorie}/cartes`}
                className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-signal-blue text-white font-bold text-sm hover:bg-signal-blue-dark transition-colors"
              >
                <Layers className="w-4 h-4" aria-hidden="true" />
                Flashcards
              </Link>
            )}
            <Link
              to={`/quiz?cat=${lesson.categorie as SignCategory}`}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border-2 border-bitume dark:border-marquage-border font-bold text-sm hover:bg-marquage-muted dark:hover:bg-bitume-elevated transition-colors"
            >
              <ClipboardCheck className="w-4 h-4" aria-hidden="true" />
              Quiz ciblé
            </Link>
          </div>
        </div>

        <p className="text-base leading-relaxed">{lesson.resume}</p>

        {lesson.note_verification && (
          <p className="text-xs rounded-lg border border-signal-yellow-dark bg-signal-yellow/20 px-3 py-2 text-[#5E4500] dark:text-signal-yellow">
            Note : {lesson.note_verification}
          </p>
        )}

        <div className="space-y-2">
          <h2 className="font-display font-bold text-xl">Points clés à retenir</h2>
          <ul className="space-y-1.5">
            {lesson.points_cles.map((pt, idx) => (
              <li key={idx} className="flex items-start gap-2.5 text-sm leading-relaxed">
                <span
                  className="mt-1.5 w-2 h-2 rounded-full bg-signal-orange shrink-0"
                  aria-hidden="true"
                />
                <span>{pt}</span>
              </li>
            ))}
          </ul>
        </div>

        {lessonSigns.length > 0 && (
          <KmMarker
            percent={percent}
            label={`${learnedCount} / ${lessonSigns.length} panneaux appris`}
          />
        )}
      </section>

      {/* Recherche + filtres */}
      {lessonSigns.length > 0 && (
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <label className="relative flex-1">
              <span className="sr-only">Rechercher un panneau</span>
              <Search
                className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-secondary)]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Rechercher un panneau..."
                className="w-full min-h-[44px] pl-10 pr-3 rounded-xl border-2 border-marquage-border dark:border-bitume-line bg-marquage-card dark:bg-bitume text-sm"
              />
            </label>

            <div className="flex gap-2 overflow-x-auto pb-1">
              {(['tous', 'a_apprendre', 'appris'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={clsx(
                    'min-h-[44px] px-3.5 rounded-xl text-xs font-bold border-2 whitespace-nowrap cursor-pointer transition-colors',
                    statusFilter === st
                      ? 'bg-bitume text-marquage border-bitume dark:bg-signal-yellow dark:text-bitume dark:border-signal-yellow'
                      : 'border-marquage-border dark:border-bitume-line bg-marquage-card dark:bg-bitume'
                  )}
                >
                  {st === 'tous' ? 'Tous' : st === 'appris' ? 'Appris' : 'À apprendre'}
                </button>
              ))}
              {shapes.length > 1 && (
                <select
                  aria-label="Filtrer par forme"
                  value={shapeFilter}
                  onChange={(e) => setShapeFilter(e.target.value)}
                  className="min-h-[44px] px-3 rounded-xl text-xs font-bold border-2 border-marquage-border dark:border-bitume-line bg-marquage-card dark:bg-bitume"
                >
                  <option value="toutes">Toutes formes</option>
                  {shapes.map((sh) => (
                    <option key={sh} value={sh}>
                      {sh}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          {filteredSigns.length === 0 ? (
            <p className="text-sm text-[var(--text-secondary)] py-6 text-center">
              Aucun panneau ne correspond à ta recherche.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {filteredSigns.map((sign) => {
                const isLearned = learnedSignIds.includes(sign.id);
                return (
                  <article key={sign.id} className="plaque p-3.5 flex flex-col gap-3">
                    <Link
                      to={`/panneau/${sign.id}`}
                      className="flex items-start gap-3 group"
                    >
                      <SignPlate sign={sign} size="md" />
                      <div className="min-w-0 flex-1 space-y-1">
                        <h3 className="font-display font-bold text-xl leading-tight group-hover:text-signal-blue dark:group-hover:text-signal-yellow">
                          {sign.nom}
                        </h3>
                        <p className="text-xs text-[var(--text-secondary)] line-clamp-3 leading-relaxed">
                          {sign.signification}
                        </p>
                        <StatusBadge statut={sign.statut} />
                      </div>
                    </Link>

                    <div className="flex items-center justify-end pt-2 border-t border-marquage-border/60 dark:border-bitume-line">
                      <button
                        type="button"
                        onClick={() => toggleLearnedSign(sign.id)}
                        className={clsx(
                          'inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-lg text-xs font-bold cursor-pointer transition-colors',
                          isLearned
                            ? 'bg-signal-green/15 text-signal-green dark:text-[#6EE7B7]'
                            : 'bg-marquage-muted dark:bg-bitume-elevated hover:bg-marquage-border/60'
                        )}
                      >
                        {isLearned ? (
                          <>
                            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                            Appris
                          </>
                        ) : (
                          <>
                            <Circle className="w-4 h-4" aria-hidden="true" />
                            Marquer appris
                          </>
                        )}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Navigation Précédent / Suivant */}
      <nav aria-label="Navigation entre leçons" className="grid grid-cols-2 gap-3 pt-2">
        {prevLesson ? (
          <Link
            to={`/apprendre/${prevLesson.categorie}`}
            className="plaque plaque-interactive p-3.5 flex items-center gap-2 min-h-[56px]"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <span className="text-[11px] text-[var(--text-secondary)] block">Précédent</span>
              <span className="font-bold text-sm truncate block">{prevLesson.titre}</span>
            </div>
          </Link>
        ) : (
          <div />
        )}
        {nextLesson && (
          <Link
            to={`/apprendre/${nextLesson.categorie}`}
            className="plaque plaque-interactive p-3.5 flex items-center justify-end gap-2 text-right min-h-[56px]"
          >
            <div className="min-w-0">
              <span className="text-[11px] text-[var(--text-secondary)] block">Suivant</span>
              <span className="font-bold text-sm truncate block">{nextLesson.titre}</span>
            </div>
            <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
          </Link>
        )}
      </nav>
    </div>
  );
}

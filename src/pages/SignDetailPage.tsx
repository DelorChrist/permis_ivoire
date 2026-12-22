import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Circle, BookOpen } from 'lucide-react';
import { loadContent } from '../content/loader';
import { CATEGORY_META } from '../content/categories';
import { useProgressStore } from '../store/progress';
import { SignPlate } from '../components/SignPlate';
import { StatusBadge } from '../components/StatusBadge';
import { clsx } from '../utils/clsx';

export function SignDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const content = loadContent();
  const { learnedSignIds, toggleLearnedSign } = useProgressStore();

  const sign = id ? content.signsById.get(id) : undefined;
  if (!sign) {
    return (
      <div className="plaque p-6 text-center space-y-3">
        <p className="font-display font-bold text-2xl">Panneau introuvable</p>
        <Link to="/apprendre" className="text-[#0052A3] font-bold hover:underline">
          Retour aux leçons
        </Link>
      </div>
    );
  }

  const isLearned = learnedSignIds.includes(sign.id);
  const meta = CATEGORY_META[sign.categorie];

  return (
    <div className="max-w-5xl mx-auto space-y-3">
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="inline-flex items-center gap-1.5 min-h-[40px] px-2 text-sm font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        Retour
      </button>

      <article className="plaque p-5 sm:p-7 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
        {/* Colonne gauche : panneau bien visible */}
        <div className="md:col-span-5 flex flex-col items-center justify-center gap-3">
          <div className="p-6 sm:p-8 rounded-2xl bg-[#F0F4F8] dark:bg-[#0F345F] border-2 border-[#CBD5E1] dark:border-[#1F4B7A] w-full flex items-center justify-center">
            <SignPlate sign={sign} size="xl" />
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[#0052A3] dark:text-[#FD8402]">
              {meta.label}
            </span>
            <StatusBadge statut={sign.statut} />
          </div>
        </div>

        {/* Colonne droite : titre, détails & actions */}
        <div className="md:col-span-7 space-y-4">
          <h1 className="font-display font-extrabold text-3xl sm:text-4xl leading-none text-[#062A52] dark:text-white">
            {sign.nom}
          </h1>

          <div className="road-divider" aria-hidden="true" />

          <dl className="space-y-3">
            <div>
              <dt className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                Signification
              </dt>
              <dd className="text-base mt-0.5 leading-relaxed">{sign.signification}</dd>
            </div>
            {sign.regle && (
              <div>
                <dt className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  Règle à retenir
                </dt>
                <dd className="text-sm mt-0.5 leading-relaxed">{sign.regle}</dd>
              </div>
            )}
            <div className="grid grid-cols-2 gap-3 text-sm pt-1">
              <div className="p-3 rounded-xl bg-[#F0F4F8] dark:bg-[#0F345F]">
                <dt className="text-xs font-bold text-[var(--text-secondary)]">Forme</dt>
                <dd className="font-bold capitalize mt-0.5">{sign.forme}</dd>
              </div>
              <div className="p-3 rounded-xl bg-[#F0F4F8] dark:bg-[#0F345F]">
                <dt className="text-xs font-bold text-[var(--text-secondary)]">Couleurs</dt>
                <dd className="font-bold capitalize mt-0.5">{sign.couleurs.join(', ')}</dd>
              </div>
            </div>
          </dl>

          {sign.note_verification && (
            <div className="rounded-xl border border-[#D9A400] bg-[#FFC72C]/20 p-2.5 text-xs text-[#5E4500] dark:text-[#FFC72C]">
              <strong>À vérifier :</strong> {sign.note_verification}
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => toggleLearnedSign(sign.id)}
              className={clsx(
                'flex-1 inline-flex items-center justify-center gap-2 min-h-[46px] px-4 rounded-xl font-bold text-sm cursor-pointer transition-colors',
                isLearned
                  ? 'bg-[#008A38] text-white'
                  : 'bg-[#062A52] text-white hover:bg-[#0B3C6E] dark:bg-[#FD8402] dark:text-[#062A52]'
              )}
            >
              {isLearned ? (
                <>
                  <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                  Panneau appris (annuler)
                </>
              ) : (
                <>
                  <Circle className="w-5 h-5" aria-hidden="true" />
                  Marquer comme appris
                </>
              )}
            </button>

            <Link
              to={`/apprendre/${sign.categorie}`}
              className="inline-flex items-center justify-center gap-2 min-h-[46px] px-4 rounded-xl border-2 border-[#CBD5E1] dark:border-[#1F4B7A] font-bold text-sm hover:bg-[#F0F4F8] dark:hover:bg-[#0F345F]"
            >
              <BookOpen className="w-4 h-4" aria-hidden="true" />
              Voir la leçon
            </Link>
          </div>
        </div>
      </article>
    </div>
  );
}

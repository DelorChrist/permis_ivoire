import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, RotateCcw, RefreshCw } from 'lucide-react';
import { loadContent } from '../content/loader';
import { useProgressStore } from '../store/progress';
import { useSettingsStore } from '../store/settings';
import { SignPlate } from '../components/SignPlate';
import { playClick, playSuccess } from '../utils/sound';
import { clsx } from '../utils/clsx';

export function FlashcardsPage() {
  const { categorie } = useParams<{ categorie: string }>();
  const content = loadContent();
  const { recordFlashcard } = useProgressStore();
  const { soundEnabled } = useSettingsStore();

  const lesson = content.lessons.find((l) => l.categorie === categorie);
  const signs = (lesson?.sign_ids ?? [])
    .map((id) => content.signsById.get(id))
    .filter((s): s is NonNullable<typeof s> => Boolean(s));

  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [doneCount, setDoneCount] = useState(0);
  const [knownCount, setKnownCount] = useState(0);

  const current = signs[index];

  const handleAnswer = useCallback(
    (known: boolean) => {
      if (!current) return;
      recordFlashcard(current.id, known);
      if (known) {
        playSuccess(soundEnabled);
        setKnownCount((c) => c + 1);
      } else {
        playClick(soundEnabled);
      }
      setDoneCount((d) => d + 1);
      setFlipped(false);
      setIndex((i) => i + 1);
    },
    [current, recordFlashcard, soundEnabled]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!current) return;
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        setFlipped((f) => !f);
      } else if (flipped && (e.key === 'ArrowRight' || e.key === 'k')) {
        handleAnswer(true);
      } else if (flipped && (e.key === 'ArrowLeft' || e.key === 'j')) {
        handleAnswer(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [current, flipped, handleAnswer]);

  if (!lesson || signs.length === 0) {
    return (
      <div className="plaque p-6 text-center space-y-3">
        <p className="font-display font-bold text-2xl">Aucune carte pour cette catégorie</p>
        <Link to="/apprendre" className="text-signal-blue font-bold hover:underline">
          Retour aux leçons
        </Link>
      </div>
    );
  }

  if (!current) {
    return (
      <div className="max-w-md mx-auto plaque p-6 text-center space-y-4">
        <CheckCircle2 className="w-12 h-12 text-signal-green mx-auto" aria-hidden="true" />
        <h1 className="font-display font-extrabold text-3xl">Session terminée !</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Tu as reconnu <strong>{knownCount}</strong> panneau{knownCount > 1 ? 'x' : ''} sur{' '}
          <strong>{doneCount}</strong>.
        </p>
        <div className="flex flex-col sm:flex-row gap-2.5 justify-center pt-2">
          <button
            type="button"
            onClick={() => {
              setIndex(0);
              setDoneCount(0);
              setKnownCount(0);
              setFlipped(false);
            }}
            className="inline-flex items-center justify-center gap-2 min-h-[46px] px-4 rounded-xl bg-signal-blue text-white font-bold text-sm cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            Recommencer
          </button>
          <Link
            to={`/apprendre/${lesson.categorie}`}
            className="inline-flex items-center justify-center gap-2 min-h-[46px] px-4 rounded-xl border-2 border-marquage-border dark:border-bitume-line font-bold text-sm"
          >
            Retour à la leçon
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-lg mx-auto space-y-3">
      <div className="flex items-center justify-between">
        <Link
          to={`/apprendre/${lesson.categorie}`}
          className="inline-flex items-center gap-1.5 min-h-[40px] px-2 text-sm font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Leçon
        </Link>
        <span className="font-display font-bold text-lg tabular-nums">
          {index + 1} / {signs.length}
        </span>
      </div>

      {/* Carte retournable */}
      <button
        type="button"
        onClick={() => setFlipped((f) => !f)}
        aria-label={flipped ? 'Afficher le panneau' : 'Révéler la signification'}
        className="flashcard-scene w-full h-[270px] sm:h-[290px] block cursor-pointer text-left"
      >
        <div className={clsx('flashcard-inner', flipped && 'is-flipped')}>
          {/* Recto */}
          <div className="flashcard-face plaque p-6 flex flex-col items-center justify-center gap-4">
            <SignPlate sign={current} size="xl" />
            <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              Touche la carte (ou Espace) pour révéler
            </p>
          </div>

          {/* Verso */}
          <div className="flashcard-face flashcard-back plaque p-6 flex flex-col items-center justify-center text-center gap-3">
            <SignPlate sign={current} size="sm" />
            <h2 className="font-display font-extrabold text-3xl leading-tight">{current.nom}</h2>
            <p className="text-sm leading-relaxed">{current.signification}</p>
            {current.regle && (
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                {current.regle}
              </p>
            )}
          </div>
        </div>
      </button>

      {/* Boutons d'auto-évaluation */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => (flipped ? handleAnswer(false) : setFlipped(true))}
          className="inline-flex items-center justify-center gap-2 min-h-[52px] px-4 rounded-xl border-2 border-signal-red text-signal-red dark:text-[#FCA5A5] font-bold text-sm hover:bg-signal-red/10 cursor-pointer transition-colors"
        >
          <RotateCcw className="w-4 h-4" aria-hidden="true" />
          À revoir
        </button>
        <button
          type="button"
          onClick={() => (flipped ? handleAnswer(true) : setFlipped(true))}
          className="inline-flex items-center justify-center gap-2 min-h-[52px] px-4 rounded-xl bg-signal-green text-white font-bold text-sm hover:bg-signal-green-bright cursor-pointer transition-colors"
        >
          <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
          Je sais
        </button>
      </div>
    </div>
  );
}

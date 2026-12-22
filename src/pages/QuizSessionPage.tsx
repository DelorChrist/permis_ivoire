import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Clock, RotateCcw, XCircle } from 'lucide-react';
import { loadContent } from '../content/loader';
import type { SignCategory } from '../content/schemas';
import { buildQuizPool } from '../quiz/generator';
import { computeRemainingSeconds, scoreQuizSession } from '../quiz/engine';
import { useQuizHistoryStore } from '../store/quizHistory';
import { useSettingsStore } from '../store/settings';
import { SignPlate } from '../components/SignPlate';
import { FeedbackBanner } from '../components/FeedbackBanner';
import { formatDuration, clsx } from '../utils/format';
import { playError, playSuccess } from '../utils/sound';

const EXAM_DURATION_SEC = 20 * 60;

export function QuizSessionPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const content = loadContent();
  const { lastWrongIds, addAttempt } = useQuizHistoryStore();
  const { soundEnabled } = useSettingsStore();

  const mode = (params.get('mode') as 'categorie' | 'mixte' | 'examen' | 'erreurs') || 'mixte';
  const cat = params.get('cat') as SignCategory | null;

  const questions = useMemo(
    () =>
      buildQuizPool({
        mode,
        categorie: cat ?? undefined,
        wrongIds: lastWrongIds,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mode, cat]
  );

  const startedAtRef = useRef<number>(Date.now());
  const savedRef = useRef(false);

  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [finished, setFinished] = useState(false);
  const [remaining, setRemaining] = useState(EXAM_DURATION_SEC);

  const current = questions[index];
  const selected = current ? answers[current.id] : undefined;
  const isAnswered = selected !== undefined;

  useEffect(() => {
    if (mode !== 'examen' || finished) return;
    const tick = () => {
      const rem = computeRemainingSeconds(startedAtRef.current, EXAM_DURATION_SEC);
      setRemaining(rem);
      if (rem <= 0) setFinished(true);
    };
    tick();
    const id = window.setInterval(tick, 1000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [mode, finished]);

  const summary = useMemo(
    () => (finished ? scoreQuizSession(questions, answers, mode) : null),
    [finished, questions, answers, mode]
  );

  useEffect(() => {
    if (!finished || !summary || savedRef.current) return;
    savedRef.current = true;
    const durationSec = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
    addAttempt({
      id: `att-${Date.now()}`,
      date: new Date().toISOString(),
      mode,
      categorie: cat ?? undefined,
      total: summary.total,
      correct: summary.correct,
      durationSec,
      wrongQuestionIds: summary.wrongQuestionIds,
      perCategory: summary.perCategory,
    });
  }, [finished, summary, addAttempt, mode, cat]);

  if (questions.length === 0) {
    return (
      <div className="plaque p-6 text-center space-y-3">
        <p className="font-display font-bold text-2xl">Aucune question disponible</p>
        <Link to="/quiz" className="text-signal-blue font-bold hover:underline">
          Retour aux quiz
        </Link>
      </div>
    );
  }

  if (finished && summary) {
    const wrongQuestions = questions.filter((q) => summary.wrongQuestionIds.includes(q.id));
    return (
      <div className="max-w-2xl mx-auto space-y-5">
        <section className="plaque p-6 text-center space-y-3">
          {summary.passed ? (
            <CheckCircle2 className="w-14 h-14 text-signal-green mx-auto" aria-hidden="true" />
          ) : (
            <XCircle className="w-14 h-14 text-signal-red mx-auto" aria-hidden="true" />
          )}
          <h1 className="font-display font-extrabold text-4xl">
            {summary.correct} / {summary.total} ({summary.percent} %)
          </h1>
          <p className="text-sm font-bold text-[var(--text-secondary)]">
            {summary.passed
              ? 'Bravo ! Tu maîtrises bien cette série.'
              : 'Continue à t’entraîner : revois les erreurs ci-dessous.'}
          </p>

          <div className="flex flex-wrap justify-center gap-3 pt-2">
            {wrongQuestions.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  navigate('/quiz/session?mode=erreurs', { replace: true });
                  window.location.reload();
                }}
                className="inline-flex items-center gap-2 min-h-[46px] px-4 rounded-xl bg-signal-orange text-white font-bold text-sm cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                Refaire mes erreurs ({wrongQuestions.length})
              </button>
            )}
            <Link
              to="/quiz"
              className="inline-flex items-center justify-center min-h-[46px] px-4 rounded-xl bg-signal-blue text-white font-bold text-sm"
            >
              Nouveau quiz
            </Link>
            <Link
              to="/progres"
              className="inline-flex items-center justify-center min-h-[46px] px-4 rounded-xl border-2 border-marquage-border dark:border-bitume-line font-bold text-sm"
            >
              Voir mes statistiques
            </Link>
          </div>
        </section>

        {wrongQuestions.length > 0 && (
          <section className="space-y-3">
            <h2 className="font-display font-bold text-2xl">Correction des erreurs</h2>
            {wrongQuestions.map((q) => {
              const sign = q.sign_id ? content.signsById.get(q.sign_id) : undefined;
              return (
                <article key={q.id} className="plaque p-4 space-y-2.5">
                  <div className="flex items-start gap-3">
                    {sign && <SignPlate sign={sign} size="sm" />}
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="font-bold text-sm">{q.question}</p>
                      <p className="text-xs text-signal-green dark:text-[#6EE7B7] font-bold">
                        Bonne réponse : {q.choix[q.bonne_reponse]}
                      </p>
                      <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                        {q.explication}
                      </p>
                    </div>
                  </div>
                </article>
              );
            })}
          </section>
        )}
      </div>
    );
  }

  const sign = current.sign_id ? content.signsById.get(current.sign_id) : undefined;

  const choose = (choiceIdx: number) => {
    if (isAnswered) return;
    setAnswers((prev) => ({ ...prev, [current.id]: choiceIdx }));
    if (choiceIdx === current.bonne_reponse) {
      playSuccess(soundEnabled);
    } else {
      playError(soundEnabled);
    }
  };

  const next = () => {
    if (index + 1 >= questions.length) {
      setFinished(true);
    } else {
      setIndex((i) => i + 1);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-4">
      <div className="flex items-center justify-between gap-2">
        <Link
          to="/quiz"
          className="inline-flex items-center gap-1.5 min-h-[44px] px-2 text-sm font-bold text-[var(--text-secondary)]"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Quitter
        </Link>

        <div className="flex items-center gap-3">
          {mode === 'examen' && (
            <span
              className={clsx(
                'inline-flex items-center gap-1.5 px-3 py-1 rounded-lg font-display font-bold text-lg tabular-nums',
                remaining < 120
                  ? 'bg-signal-red text-white'
                  : 'bg-marquage-muted dark:bg-bitume-elevated'
              )}
            >
              <Clock className="w-4 h-4" aria-hidden="true" />
              {formatDuration(remaining)}
            </span>
          )}
          <span className="font-display font-bold text-lg tabular-nums">
            {index + 1} / {questions.length}
          </span>
        </div>
      </div>

      {/* Barre de progression fine */}
      <div className="h-2 rounded-full bg-marquage-muted dark:bg-bitume-elevated overflow-hidden">
        <div
          className="h-full bg-signal-blue dark:bg-signal-yellow transition-[width] duration-200"
          style={{ width: `${((index + 1) / questions.length) * 100}%` }}
        />
      </div>

      <section className="plaque p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-col sm:flex-row items-center sm:text-left text-center gap-3.5">
          {sign && <SignPlate sign={sign} size="md" />}
          <h1 className="font-display font-bold text-2xl sm:text-3xl leading-snug">
            {current.question}
          </h1>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {current.choix.map((choice, idx) => {
            const isSelected = selected === idx;
            const isRight = idx === current.bonne_reponse;
            return (
              <button
                key={idx}
                type="button"
                disabled={isAnswered}
                onClick={() => choose(idx)}
                className={clsx(
                  'w-full min-h-[52px] px-4 py-3 rounded-xl border-2 text-left text-sm font-bold flex items-center justify-between gap-3 transition-colors',
                  !isAnswered &&
                    'cursor-pointer bg-marquage-card dark:bg-bitume border-marquage-border dark:border-bitume-line hover:border-signal-blue dark:hover:border-signal-yellow',
                  isAnswered &&
                    isRight &&
                    'bg-signal-green/15 border-signal-green text-signal-green dark:text-[#6EE7B7]',
                  isAnswered &&
                    isSelected &&
                    !isRight &&
                    'bg-signal-red/15 border-signal-red text-signal-red dark:text-[#FCA5A5]',
                  isAnswered &&
                    !isSelected &&
                    !isRight &&
                    'opacity-55 border-marquage-border dark:border-bitume-line'
                )}
              >
                <span>{choice}</span>
                {isAnswered && isRight && <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />}
                {isAnswered && isSelected && !isRight && <XCircle className="w-5 h-5 shrink-0" aria-hidden="true" />}
              </button>
            );
          })}
        </div>

        {isAnswered && (
          <div className="space-y-3 pt-1">
            <FeedbackBanner
              kind={selected === current.bonne_reponse ? 'success' : 'error'}
              title={selected === current.bonne_reponse ? 'Bonne réponse !' : 'Mauvaise réponse'}
              description={current.explication}
            />
            <button
              type="button"
              onClick={next}
              className="w-full min-h-[50px] rounded-xl bg-bitume text-marquage dark:bg-signal-yellow dark:text-bitume font-bold text-sm cursor-pointer"
            >
              {index + 1 >= questions.length ? 'Voir le résultat' : 'Question suivante'}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}

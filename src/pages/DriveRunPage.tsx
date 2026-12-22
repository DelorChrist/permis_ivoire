import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Car,
  ChevronLeft,
  ChevronRight,
  Gauge,
  Heart,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import { loadContent } from '../content/loader';
import type { Scenario, ScenarioEvent } from '../content/schemas';
import {
  ThreeDrivingScene,
  type CameraView,
  type DriveControlsRef,
  type HudSnapshot,
} from '../game/ThreeDrivingScene';
import { PriorityModal } from '../game/PriorityModal';
import { useQuizHistoryStore } from '../store/quizHistory';
import { useSettingsStore } from '../store/settings';
import { SignPlate } from '../components/SignPlate';
import { FeedbackBanner } from '../components/FeedbackBanner';
import { playError, playIgnitionSound, playSuccess } from '../utils/sound';
import { clsx } from '../utils/clsx';

interface ErrorEntry {
  event: ScenarioEvent;
  message: string;
}

function buildRandomScenario(): Scenario {
  const content = loadContent();
  // Mode libre : regroupe TOUS les types de panneaux du livret sans limite de distance !
  const pool = content.scenarios.flatMap((s) => s.evenements).filter((e) => e.type !== 'priorite');
  const seen = new Set<string>();
  const uniqueSigns = pool.filter((ev) => {
    const key = ev.sign_id ?? ev.id;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  const shuffled = [...uniqueSigns].sort(() => Math.random() - 0.5);
  const evenements = shuffled.map((ev, i) => ({
    ...ev,
    id: `libre-${i}-${ev.id}`,
    declencheur_m: 110 + i * 115,
  }));
  return {
    id: 'libre',
    titre: 'Balade libre (infinie)',
    description: 'Roule sans limite de distance et rencontre tous les types de panneaux.',
    environnement: 'virages',
    niveau: 2,
    agglomeration: false,
    longueur_m: 999999,
    categories: ['danger_permanent', 'interdiction', 'signaux_temporaires'],
    evenements,
  };
}

export function DriveRunPage() {
  const { id } = useParams<{ id: string }>();
  const content = loadContent();
  const { addDriveRecord } = useQuizHistoryStore();
  const { soundEnabled } = useSettingsStore();

  const scenario = useMemo(() => {
    if (id === 'libre') return buildRandomScenario();
    return content.scenarios.find((s) => s.id === id) ?? null;
  }, [id, content.scenarios]);

  const wrapperRef = useRef<HTMLDivElement>(null);
  const controlsRef = useRef<DriveControlsRef>({
    accel: false,
    brake: false,
    reverse: false,
    revving: false,
    steerLeft: false,
    steerRight: false,
    blinker: 'none',
    engineStarted: false,
    paused: false,
  });
  const priorityPauseRef = useRef(false);
  const savedRef = useRef(false);
  const streakRef = useRef(0);

  const [engineStarted, setEngineStarted] = useState(false);
  const [view, setView] = useState<CameraView>('cockpit');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [paused, setPaused] = useState(false);
  const [blinkerUi, setBlinkerUi] = useState<'none' | 'gauche' | 'droite'>('none');
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [errors, setErrors] = useState<ErrorEntry[]>([]);
  const [finished, setFinished] = useState(false);
  const [priorityEvent, setPriorityEvent] = useState<ScenarioEvent | null>(null);
  const [feedback, setFeedback] = useState<{
    kind: 'success' | 'error';
    message: string;
    signId?: string | null;
  } | null>(null);
  const [hud, setHud] = useState<HudSnapshot>({
    speedKmh: 0,
    distanceM: 0,
    totalM: scenario?.longueur_m ?? 500,
    lane: 'droite',
    blinker: 'none',
    steerAngle: 0,
    gear: 'N',
    activeEvent: null,
    upcomingDistanceM: null,
  });

  const isLibre = scenario?.id === 'libre';
  const lastActivityRef = useRef<number>(Date.now());
  const [autoPaused, setAutoPaused] = useState(false);

  const touchActivity = useCallback(() => {
    lastActivityRef.current = Date.now();
  }, []);

  const startEngine = useCallback(() => {
    touchActivity();
    if (controlsRef.current.engineStarted) return;
    controlsRef.current.engineStarted = true;
    setEngineStarted(true);
    playIgnitionSound();
  }, [touchActivity]);

  const handleCrash = useCallback((message: string) => {
    if (!isLibre) setLives((l) => Math.max(0, l - 1));
    streakRef.current = 0;
    setFeedback({ kind: 'error', message });
    window.setTimeout(() => setFeedback(null), 3200);
  }, [isLibre]);

  const handleWarning = useCallback((message: string) => {
    setFeedback({ kind: 'error', message });
    window.setTimeout(() => setFeedback(null), 2600);
  }, []);

  const handleBlinkerViolation = useCallback(
    (message: string, direction: 'gauche' | 'droite') => {
      playError(soundEnabled);
      streakRef.current = 0;
      setScore((s) => Math.max(0, s - 30));
      if (!isLibre) {
        setLives((l) => Math.max(0, l - 1));
      }
      setErrors((prev) => [
        ...prev,
        {
          event: {
            id: `cligno-${Date.now()}`,
            declencheur_m: 0,
            fenetre_m: 0,
            type: 'panneau',
            action_attendue: direction === 'gauche' ? 'clignotant_g' : 'clignotant_d',
            lecon_id: 'signalisation_types',
            msg_ok: 'Clignotant activé avant de tourner au carrefour.',
            msg_erreur: message,
          },
          message,
        },
      ]);
      setFeedback({ kind: 'error', message });
      window.setTimeout(() => setFeedback(null), 3400);
    },
    [soundEnabled, isLibre]
  );

  const handleBlinkerGood = useCallback(
    (message: string) => {
      playSuccess(soundEnabled);
      setScore((s) => s + 25);
      setFeedback({ kind: 'success', message });
      window.setTimeout(() => setFeedback(null), 2400);
    },
    [soundEnabled]
  );

  const toggleBlinker = useCallback((side: 'gauche' | 'droite') => {
    touchActivity();
    const next = controlsRef.current.blinker === side ? 'none' : side;
    controlsRef.current.blinker = next;
    setBlinkerUi(next);
  }, [touchActivity]);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement && wrapperRef.current) {
        await wrapperRef.current.requestFullscreen();
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore if fullscreen is blocked
    }
  }, []);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const handleEventResult = useCallback(
    ({ event, passed, message }: { event: ScenarioEvent; passed: boolean; message: string }) => {
      if (passed) {
        playSuccess(soundEnabled);
        setScore((s) => s + 100 + streakRef.current * 20);
        streakRef.current += 1;
        setFeedback({ kind: 'success', message, signId: event.sign_id });
      } else {
        playError(soundEnabled);
        // En mode libre : pas de perte de vie, uniquement la correction pédagogique !
        if (!isLibre) setLives((l) => Math.max(0, l - 1));
        streakRef.current = 0;
        setErrors((prev) => [...prev, { event, message }]);
        setFeedback({ kind: 'error', message, signId: event.sign_id });
      }
      window.setTimeout(() => setFeedback(null), 3200);
    },
    [soundEnabled, isLibre]
  );

  const handlePriorityResolve = (passed: boolean, message: string) => {
    if (priorityEvent) {
      handleEventResult({ event: priorityEvent, passed, message });
    }
    setPriorityEvent(null);
    priorityPauseRef.current = false;
  };

  useEffect(() => {
    if (!isLibre && !finished && lives === 0) setFinished(true);
  }, [isLibre, lives, finished]);

  // Pause automatique après 30 s d'inactivité (le jeu ne plante plus jamais !)
  useEffect(() => {
    const id = window.setInterval(() => {
      if (
        !controlsRef.current.paused &&
        !finished &&
        Date.now() - lastActivityRef.current >= 30_000
      ) {
        controlsRef.current.paused = true;
        setPaused(true);
        setAutoPaused(true);
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [finished]);

  useEffect(() => {
    if (!finished || !scenario || savedRef.current) return;
    savedRef.current = true;
    addDriveRecord({
      id: `drv-${Date.now()}`,
      scenarioId: scenario.id,
      titre: scenario.titre,
      date: new Date().toISOString(),
      score,
      livesLeft: lives,
      errorsCount: errors.length,
      completed: lives > 0,
    });
  }, [finished, scenario, score, lives, errors.length, addDriveRecord]);

  // Contrôles clavier : ↑ accélérer, ↓/Espace freiner, ←/→ direction progressive, G/D clignotants, C vue, F plein écran, P pause
  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      touchActivity();
      const k = e.key.toLowerCase();
      if (k === 'arrowup' || k === 'z' || k === 'w') {
        e.preventDefault();
        controlsRef.current.accel = true;
      }
      if (k === 'arrowdown' || k === 's' || k === ' ') {
        e.preventDefault();
        controlsRef.current.brake = true;
      }
      if (k === 'arrowleft' || k === 'q' || k === 'a') {
        e.preventDefault();
        controlsRef.current.steerLeft = true;
      }
      if (k === 'arrowright') {
        e.preventDefault();
        controlsRef.current.steerRight = true;
      }
      if (k === 'g') {
        toggleBlinker('gauche');
      }
      if (k === 'd') {
        toggleBlinker('droite');
      }
      if (k === 'e') {
        if (!controlsRef.current.engineStarted) {
          startEngine();
        }
      }
      if (k === 'c') {
        setView((v) => (v === 'cockpit' ? 'chase' : 'cockpit'));
      }
      if (k === 'f') {
        void toggleFullscreen();
      }
      if (k === 'p') {
        setPaused((p) => {
          controlsRef.current.paused = !p;
          return !p;
        });
      }
    };
    const onUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'arrowup' || k === 'z' || k === 'w') controlsRef.current.accel = false;
      if (k === 'arrowdown' || k === 's' || k === ' ') controlsRef.current.brake = false;
      if (k === 'arrowleft' || k === 'q' || k === 'a') controlsRef.current.steerLeft = false;
      if (k === 'arrowright') controlsRef.current.steerRight = false;
      if (k === 'e') {
        controlsRef.current.revving = false;
      }
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, [toggleBlinker, toggleFullscreen, startEngine]);

  if (!scenario) {
    return (
      <div className="plaque p-6 text-center space-y-3">
        <p className="font-display font-bold text-2xl">Parcours introuvable</p>
        <Link to="/conduite" className="text-[#0052A3] font-bold hover:underline">
          Retour aux parcours
        </Link>
      </div>
    );
  }

  if (finished) {
    return (
      <div className="max-w-2xl mx-auto space-y-5">
        <section className="plaque p-6 text-center space-y-3">
          <p className="text-xs font-bold uppercase tracking-wider text-[#0052A3] dark:text-[#FD8402]">
            {scenario.titre}
          </p>
          <h1 className="font-display font-extrabold text-4xl">
            {lives > 0 ? 'Parcours terminé !' : 'Fin de partie'}
          </h1>
          <p className="font-display font-bold text-3xl text-[#008A38] dark:text-[#0AB449]">
            {score} pts
          </p>
          <p className="text-sm text-[var(--text-secondary)]">
            {errors.length === 0
              ? 'Aucune erreur sur ce parcours, bravo !'
              : `${errors.length} erreur${errors.length > 1 ? 's' : ''} à revoir ci-dessous.`}
          </p>

          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 min-h-[46px] px-4 rounded-xl bg-[#0052A3] text-white font-bold text-sm cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              Rejouer
            </button>
            <Link
              to="/conduite"
              className="inline-flex items-center justify-center min-h-[46px] px-4 rounded-xl border-2 border-[#CBD5E1] dark:border-[#1F4B7A] font-bold text-sm"
            >
              Autres parcours
            </Link>
          </div>
        </section>

        {errors.length > 0 && (
          <section className="space-y-3">
            <h2 className="font-display font-bold text-2xl">Bilan des erreurs</h2>
            {errors.map((err, i) => {
              const sign = err.event.sign_id ? content.signsById.get(err.event.sign_id) : undefined;
              const lesson = content.lessonsById.get(err.event.lecon_id);
              return (
                <article key={i} className="plaque p-4 flex items-start gap-3">
                  {sign && <SignPlate sign={sign} size="sm" />}
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-sm font-bold">{err.message}</p>
                    {lesson && (
                      <Link
                        to={`/apprendre/${lesson.categorie}`}
                        className="text-xs font-bold text-[#0052A3] dark:text-[#FD8402] hover:underline"
                      >
                        Revoir la leçon : {lesson.titre}
                      </Link>
                    )}
                  </div>
                </article>
              );
            })}
          </section>
        )}
      </div>
    );
  }

  const feedbackSign = feedback?.signId ? content.signsById.get(feedback.signId) : undefined;
  const upcomingSign = hud.activeEvent?.sign_id
    ? content.signsById.get(hud.activeEvent.sign_id)
    : undefined;

  return (
    <div
      ref={wrapperRef}
      onPointerDown={touchActivity}
      className={clsx(
        'space-y-2',
        isFullscreen && 'bg-[var(--surface-bg)] p-3 h-dvh flex flex-col justify-between'
      )}
    >
      {/* Barre supérieure compacte */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          to="/conduite"
          className="inline-flex items-center gap-1 min-h-[38px] px-2 text-sm font-bold text-[var(--text-secondary)]"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Quitter
        </Link>

        {/* Sélecteur de vue (Intérieur / Extérieur) */}
        <div className="inline-flex items-center p-1 rounded-full bg-[#F0F4F8] dark:bg-[#0F345F] border border-[#CBD5E1] dark:border-[#1F4B7A]">
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              setView('cockpit');
            }}
            className={clsx(
              'inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold cursor-pointer transition-colors',
              view === 'cockpit'
                ? 'bg-[#062A52] text-white'
                : 'text-[#062A52] dark:text-white/80'
            )}
          >
            <Gauge className="w-3.5 h-3.5" aria-hidden="true" />
            Intérieur
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              setView('chase');
            }}
            className={clsx(
              'inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold cursor-pointer transition-colors',
              view === 'chase'
                ? 'bg-[#062A52] text-white'
                : 'text-[#062A52] dark:text-white/80'
            )}
          >
            <Car className="w-3.5 h-3.5" aria-hidden="true" />
            Extérieur
          </button>
        </div>

        <div className="flex items-center gap-2 text-sm font-bold">
          {isLibre ? (
            <span className="px-2.5 py-0.5 rounded-full bg-[#009940]/15 text-[#008A38] dark:text-[#0AB449] text-xs font-bold">
              Mode libre
            </span>
          ) : (
            <span className="inline-flex items-center gap-0.5" aria-label={`${lives} vies`}>
              {[0, 1, 2].map((i) => (
                <Heart
                  key={i}
                  className={clsx(
                    'w-4 h-4',
                    i < lives ? 'fill-[#D91E2A] text-[#D91E2A]' : 'text-[#CBD5E1]'
                  )}
                  aria-hidden="true"
                />
              ))}
            </span>
          )}
          <span className="font-display font-bold text-lg tabular-nums">{score} pts</span>
          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            aria-label={isFullscreen ? 'Quitter le plein écran' : 'Plein écran'}
            title="Plein écran (F)"
            className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-xl border border-[#CBD5E1] dark:border-[#1F4B7A] cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() =>
              setPaused((p) => {
                controlsRef.current.paused = !p;
                return !p;
              })
            }
            aria-label={paused ? 'Reprendre' : 'Pause'}
            className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-xl border border-[#CBD5E1] dark:border-[#1F4B7A] cursor-pointer"
          >
            {paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Zone de feedback HORS DE LA ROUTE (ne cache jamais la vue !) */}
      <div className="min-h-[44px] flex items-center">
        {feedback ? (
          <div className="w-full flex items-center gap-2 rounded-xl bg-white dark:bg-[#0C2340] border border-[#CBD5E1] dark:border-[#1F4B7A] p-1">
            {feedbackSign && <SignPlate sign={feedbackSign} size="xs" className="ml-1" />}
            <FeedbackBanner
              kind={feedback.kind}
              title={feedback.kind === 'success' ? 'Bien joué !' : 'Attention !'}
              description={feedback.message}
              className="flex-1 border-0 py-1 px-2"
            />
          </div>
        ) : (
          <div className="w-full flex items-center justify-between text-xs font-bold text-[var(--text-secondary)] px-1">
            <span>
              {scenario.id === 'libre'
                ? `Distance : ${hud.distanceM} m (Libre)`
                : `Distance : ${hud.distanceM} / ${hud.totalM} m`}
            </span>
            {hud.activeEvent && hud.upcomingDistanceM !== null && (
              <span className="inline-flex items-center gap-1.5 text-[#D96B00] dark:text-[#FD8402]">
                {upcomingSign && <SignPlate sign={upcomingSign} size="xs" className="!w-6 !h-6" />}
                Dans {hud.upcomingDistanceM} m : {upcomingSign?.nom ?? 'Situation'}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Écran de simulation 3D fluide et totalement dégagé */}
      <div
        className={clsx(
          'relative rounded-2xl overflow-hidden border-2 border-[#062A52] shadow-lg bg-[#0B1F38]',
          isFullscreen ? 'flex-1 min-h-0' : 'h-[54vh] min-h-[320px] max-h-[490px]'
        )}
      >
        <ThreeDrivingScene
          scenario={scenario}
          signsById={content.signsById}
          view={view}
          controlsRef={controlsRef}
          priorityPauseRef={priorityPauseRef}
          onHudUpdate={setHud}
          onEventResult={handleEventResult}
          onCrash={handleCrash}
          onWarning={handleWarning}
          onBlinkerViolation={handleBlinkerViolation}
          onBlinkerGood={handleBlinkerGood}
          onTurnComplete={() => setBlinkerUi('none')}
          onPriorityTrigger={(ev) => setPriorityEvent(ev)}
          onComplete={() => setFinished(true)}
        />

        <div className="absolute top-3 left-3 px-3 py-1.5 rounded-xl bg-[#062A52]/90 text-white border border-white/15 leading-none pointer-events-none flex items-center gap-2.5">
          <div>
            <span className="font-display font-extrabold text-2xl tabular-nums">
              {hud.speedKmh}
            </span>
            <span className="text-[10px] ml-1 text-white/75">km/h · {hud.gear}</span>
          </div>
          {blinkerUi !== 'none' && (
            <span className="px-2 py-0.5 rounded bg-[#FFC72C] text-[#062A52] text-[10px] font-extrabold animate-pulse">
              {blinkerUi === 'gauche' ? '◀ CLIGNO' : 'CLIGNO ▶'}
            </span>
          )}
        </div>

        {/* Overlay Démarrage manuel du moteur */}
        {!engineStarted && !paused && (
          <div className="absolute inset-0 bg-[#062A52]/45 backdrop-blur-[2px] flex items-center justify-center z-20 p-4">
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                startEngine();
              }}
              className="min-h-[58px] px-8 rounded-full bg-[#009940] text-white font-display font-extrabold text-2xl tracking-wide shadow-2xl border-2 border-white/70 hover:bg-[#0AB449] active:scale-95 transition-all cursor-pointer"
            >
              Démarrer le moteur (E)
            </button>
          </div>
        )}

        {paused && (
          <div className="absolute inset-0 bg-black/60 flex flex-col items-center justify-center gap-3 z-20 p-4 text-center">
            {autoPaused && (
              <p className="text-white font-bold text-sm max-w-xs">
                Pause automatique après 30 s d&apos;inactivité.
              </p>
            )}
            <button
              type="button"
              onClick={() => {
                touchActivity();
                controlsRef.current.paused = false;
                setPaused(false);
                setAutoPaused(false);
              }}
              className="min-h-[50px] px-6 rounded-full bg-[#FD8402] text-[#062A52] font-bold text-base inline-flex items-center gap-2 cursor-pointer shadow-lg"
            >
              <Play className="w-5 h-5" aria-hidden="true" />
              Reprendre
            </button>
          </div>
        )}
      </div>

      {/* Contrôles : direction progressive + clignotants manuels + pédales */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {/* Direction progressive (maintenir) */}
        <div className="flex gap-1.5">
          <button
            type="button"
            onPointerDown={() => (controlsRef.current.steerLeft = true)}
            onPointerUp={() => (controlsRef.current.steerLeft = false)}
            onPointerLeave={() => (controlsRef.current.steerLeft = false)}
            className="flex-1 min-h-[46px] rounded-xl border-2 border-[#CBD5E1] dark:border-[#1F4B7A] bg-white dark:bg-[#0C2340] active:bg-[#0052A3] active:text-white font-bold text-sm inline-flex items-center justify-center gap-1 cursor-pointer touch-none"
          >
            <ChevronLeft className="w-5 h-5" aria-hidden="true" />
            Gauche
          </button>
          <button
            type="button"
            onPointerDown={() => (controlsRef.current.steerRight = true)}
            onPointerUp={() => (controlsRef.current.steerRight = false)}
            onPointerLeave={() => (controlsRef.current.steerRight = false)}
            className="flex-1 min-h-[46px] rounded-xl border-2 border-[#CBD5E1] dark:border-[#1F4B7A] bg-white dark:bg-[#0C2340] active:bg-[#0052A3] active:text-white font-bold text-sm inline-flex items-center justify-center gap-1 cursor-pointer touch-none"
          >
            Droite
            <ChevronRight className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Clignotants manuels (G / D) */}
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => toggleBlinker('gauche')}
            className={clsx(
              'flex-1 min-h-[46px] rounded-xl border-2 font-bold text-xs cursor-pointer transition-colors',
              blinkerUi === 'gauche'
                ? 'bg-[#FFC72C] text-[#062A52] border-[#D9A400]'
                : 'bg-white dark:bg-[#0C2340] border-[#CBD5E1] dark:border-[#1F4B7A]'
            )}
          >
            ◀ Cligno (G)
          </button>
          <button
            type="button"
            onClick={() => toggleBlinker('droite')}
            className={clsx(
              'flex-1 min-h-[46px] rounded-xl border-2 font-bold text-xs cursor-pointer transition-colors',
              blinkerUi === 'droite'
                ? 'bg-[#FFC72C] text-[#062A52] border-[#D9A400]'
                : 'bg-white dark:bg-[#0C2340] border-[#CBD5E1] dark:border-[#1F4B7A]'
            )}
          >
            Cligno ▶ (D)
          </button>
        </div>

        {/* Pédales : Freiner (maintenir à 0 km/h = marche arrière) & Accélérer */}
        <div className="flex gap-1.5">
          <button
            type="button"
            onPointerDown={() => (controlsRef.current.brake = true)}
            onPointerUp={() => (controlsRef.current.brake = false)}
            onPointerLeave={() => (controlsRef.current.brake = false)}
            className="flex-1 min-h-[46px] rounded-xl bg-[#D91E2A] text-white font-bold text-sm active:scale-95 transition-transform cursor-pointer touch-none"
          >
            Freiner / Reculer
          </button>
          <button
            type="button"
            onPointerDown={() => (controlsRef.current.accel = true)}
            onPointerUp={() => (controlsRef.current.accel = false)}
            onPointerLeave={() => (controlsRef.current.accel = false)}
            className="flex-1 min-h-[46px] rounded-xl bg-[#009940] text-white font-bold text-sm active:scale-95 transition-transform cursor-pointer touch-none"
          >
            Accélérer
          </button>
        </div>
      </div>

      <p className="text-[11px] text-center text-[var(--text-secondary)]">
        Clavier : E démarrer · ↑/Z accélérer · ↓/S/Espace freiner (maintenir à l’arrêt = reculer)
        · ←/→ tourner / demi-tour · G/D clignotants · C vue · F plein écran · P pause
      </p>

      {priorityEvent && (
        <PriorityModal event={priorityEvent} onResolve={handlePriorityResolve} />
      )}
    </div>
  );
}

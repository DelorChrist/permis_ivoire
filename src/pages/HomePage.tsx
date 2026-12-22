import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  CarFront,
  ClipboardCheck,
  GraduationCap,
  Layers,
  ShieldCheck,
  Sparkles,
  Star,
  Timer,
  WifiOff,
  AlertTriangle,
} from 'lucide-react';
import { loadContent } from '../content/loader';
import { CATEGORY_META } from '../content/categories';
import { useProgressStore } from '../store/progress';
import { useQuizHistoryStore } from '../store/quizHistory';
import { aggregateCategoryStats } from '../quiz/engine';
import { SignPlate } from '../components/SignPlate';
import { InstallButton } from '../components/InstallButton';

/** Anneau circulaire de progression fidèle à la maquette */
function ProgressRing({ percent }: { percent: number }) {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  const r = 54;
  const c = 2 * Math.PI * r;
  const offset = c - (clamped / 100) * c;

  return (
    <div className="relative w-28 h-28 lg:w-[116px] lg:h-[116px] mx-auto flex items-center justify-center">
      <svg className="w-full h-full -rotate-90" viewBox="0 0 128 128" aria-hidden="true">
        <circle
          cx="64"
          cy="64"
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth="6.5"
          className="text-black/10 dark:text-white/15"
        />
        <circle
          cx="64"
          cy="64"
          r={r}
          fill="none"
          stroke="#062A52"
          strokeWidth="6.5"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          className="dark:stroke-[#FD8402] transition-[stroke-dashoffset] duration-500"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="font-display font-extrabold text-[34px] leading-none tabular-nums text-[#062A52] dark:text-white">
          {clamped}%
        </span>
        <span className="text-[10px] font-bold text-[var(--text-secondary)] mt-0.5">
          Progression
        </span>
      </div>
    </div>
  );
}

export function HomePage() {
  const content = loadContent();
  const { learnedSignIds, lastVisitedLessonCat } = useProgressStore();
  const { attempts } = useQuizHistoryStore();

  const totalSigns = content.signs.length;
  const learnedCount = learnedSignIds.filter((id) => content.signsById.has(id)).length;
  const globalPercent = totalSigns > 0 ? Math.round((learnedCount / totalSigns) * 100) : 0;

  const stats = aggregateCategoryStats(attempts);
  const weakCats = stats.filter((s) => s.percent < 75).slice(0, 3);

  const resumeLesson =
    (lastVisitedLessonCat && content.lessonsByCategory.get(lastVisitedLessonCat as never)) ||
    content.lessons[0];

  const dayIndex = Math.floor(Date.now() / 86400000) % content.signs.length;
  const dailySign = content.signs[dayIndex];

  const showcaseIds = [
    'danger-virage-droite',
    'interd-vitesse-50',
    'prio-stop',
    'oblig-giratoire',
    'temp-travaux',
    'ind-autoroute-entree',
  ];
  const showcaseSigns = showcaseIds
    .map((id) => content.signsById.get(id))
    .filter((s): s is NonNullable<typeof s> => Boolean(s));

  return (
    <div className="space-y-12 sm:space-y-16 pb-12 sm:pb-16">
      {/* === 1. HERO EXACTEMENT SELON LA CAPTURE (100% ÉCRAN, SANS SCROLL) === */}
      <section className="relative overflow-hidden bg-white dark:bg-[#0B1F38] lg:h-[calc(100dvh-78px)] lg:min-h-[480px] lg:max-h-[760px] flex items-stretch">
        {/* Image portrait centrée / arrière-plan propre sans logo (fondu invisible sur blanc) */}
        <div className="pointer-events-none hidden lg:flex absolute inset-x-0 bottom-0 top-2 justify-center pl-14">
          <img
            src={`${import.meta.env.BASE_URL}hero-learner.jpg`}
            alt="Candidate révisant le code de la route sur tablette"
            className="h-full w-auto object-contain object-bottom select-none mix-blend-multiply brightness-[1.03] contrast-[1.03] dark:mix-blend-normal dark:brightness-100 dark:contrast-100 dark:rounded-t-3xl"
          />
        </div>

        <div className="relative z-10 w-full px-5 sm:px-8 lg:px-12 py-6 lg:py-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Colonne gauche : titre condensé empilé + sous-titre + 1 bouton pilule bleu + carte flottante */}
          <div className="lg:col-span-5 flex flex-col justify-between gap-4 py-1">
            <div className="space-y-4 my-auto">
              <h1 className="font-display font-extrabold text-[50px] sm:text-[62px] lg:text-[68px] leading-[0.92] tracking-tight text-[#062A52] dark:text-white">
                <span className="block">Le code</span>
                <span className="block">de la route</span>
                <span className="block">
                  à portée de <span className="text-[#FD8402]">main</span>.
                </span>
              </h1>

              <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed max-w-sm">
                Permis Ivoire simplifie ton apprentissage du livret officiel jusqu&apos;à la
                réussite de l&apos;examen.
              </p>

              <div className="pt-1">
                <Link
                  to={`/apprendre/${resumeLesson.categorie}`}
                  className="inline-flex items-center justify-center gap-2 min-h-[46px] px-7 rounded-full bg-[#0052A3] text-white font-bold text-sm hover:bg-[#003B75] transition-colors shadow-sm"
                >
                  Commencer la session
                </Link>
              </div>
            </div>

            {/* Carte flottante bas-gauche */}
            <div>
              <div className="inline-flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-white dark:bg-[#0C2340] shadow-[0_8px_24px_-12px_rgba(6,42,82,0.22)] border border-[#E2E8F0] dark:border-[#1F4B7A]">
                <div className="w-9 h-9 rounded-xl bg-[#0AB449]/20 inline-flex items-center justify-center shrink-0">
                  <Star className="w-4 h-4 text-[#008A38] dark:text-[#0AB449]" aria-hidden="true" />
                </div>
                <div className="leading-tight">
                  <p className="font-display font-extrabold text-lg tabular-nums text-[#062A52] dark:text-white">
                    {totalSigns}
                  </p>
                  <p className="text-[11px] text-[var(--text-secondary)]">Panneaux du livret</p>
                </div>
              </div>
            </div>
          </div>

          {/* Portrait mobile & tablette visible proprement sans chevaucher le texte */}
          <div className="lg:hidden flex justify-center -my-2">
            <img
              src={`${import.meta.env.BASE_URL}hero-learner.jpg`}
              alt="Candidate révisant le code de la route sur tablette"
              className="h-72 sm:h-96 w-auto object-contain object-bottom mix-blend-multiply brightness-[1.03] contrast-[1.03] dark:mix-blend-normal"
            />
          </div>

          {/* Espace central laissant respirer le portrait */}
          <div className="hidden lg:block lg:col-span-4" aria-hidden="true" />

          {/* Colonne droite : 3 cartes empilées tenant entièrement à l'écran */}
          <div className="lg:col-span-3 flex flex-col justify-center gap-2.5 w-full max-w-[280px] mx-auto lg:ml-auto lg:mr-0">
            {/* Carte 1 : Disponibilité */}
            <div className="rounded-2xl border border-[#062A52]/25 dark:border-[#1F4B7A] bg-white dark:bg-[#0C2340] p-3 flex items-center gap-3 shadow-sm">
              <div className="relative w-9 h-9 rounded-full bg-[#FD8402]/15 text-[#D96B00] dark:text-[#FD8402] inline-flex items-center justify-center shrink-0">
                <GraduationCap className="w-4 h-4" aria-hidden="true" />
                <span
                  className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#0AB449] ring-2 ring-white dark:ring-[#0C2340]"
                  aria-hidden="true"
                />
              </div>
              <div className="min-w-0 leading-tight">
                <p className="font-bold text-sm text-[#062A52] dark:text-white truncate">
                  Livret officiel
                </p>
                <p className="text-[11px] font-bold text-[#008A38] dark:text-[#0AB449] mt-0.5">
                  Disponible hors ligne
                </p>
              </div>
            </div>

            {/* Carte 2 : Anneau de progression */}
            <div className="rounded-2xl border border-[#062A52]/25 dark:border-[#1F4B7A] bg-white dark:bg-[#0C2340] px-4 py-4 text-center space-y-2 shadow-sm">
              <div>
                <h2 className="font-display font-bold text-2xl leading-none text-[#062A52] dark:text-white">
                  Ta progression
                </h2>
                <p className="text-[11px] text-[var(--text-secondary)] mt-1">
                  {learnedCount === 0
                    ? 'Bon départ ! Lance une leçon.'
                    : `Bravo ! ${learnedCount}/${totalSigns} appris.`}
                </p>
              </div>
              <ProgressRing percent={globalPercent} />
            </div>

            {/* Carte 3 : Prochain examen */}
            <Link
              to="/quiz/session?mode=examen"
              className="rounded-2xl bg-[#FFF0E0] dark:bg-[#FD8402]/20 border border-[#FD8402]/40 p-3 flex items-center gap-3 hover:bg-[#FFE4C7] dark:hover:bg-[#FD8402]/30 transition-colors"
            >
              <div className="w-9 h-9 rounded-xl bg-[#062A52] text-white inline-flex items-center justify-center shrink-0">
                <Timer className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0 leading-tight">
                <p className="font-bold text-sm text-[#062A52] dark:text-white truncate">
                  Prochain examen
                </p>
                <p className="text-[11px] text-[var(--text-secondary)]">30 questions · 20 min</p>
              </div>
            </Link>
          </div>
        </div>
      </section>

      {/* === 2. SECTION « APPRENEZ • RÉVISEZ • RÉUSSISSEZ » === */}
      <section className="px-5 sm:px-8 lg:px-12 space-y-6">
        <div className="space-y-1">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FD8402]/15 text-[#D96B00] dark:text-[#FD8402] text-xs font-bold">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            Méthode en 3 étapes
          </span>
          <h2 className="font-display font-extrabold text-3xl sm:text-5xl leading-none text-[#062A52] dark:text-white">
            Apprenez • Révisez • Réussissez
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
          <Link
            to="/apprendre"
            className="group rounded-3xl border border-[#CBD5E1] dark:border-[#1F4B7A] bg-white dark:bg-[#0C2340] p-6 flex flex-col gap-5 hover:border-[#0052A3] transition-colors"
          >
            <div className="flex items-center justify-between">
              <span className="px-3 py-1 rounded-full bg-[#0052A3]/10 text-[#0052A3] dark:text-[#93C5FD] font-display font-bold text-lg">
                01
              </span>
              <div className="w-11 h-11 rounded-2xl bg-[#0052A3] text-white inline-flex items-center justify-center">
                <BookOpen className="w-5 h-5" aria-hidden="true" />
              </div>
            </div>
            <div className="space-y-1.5">
              <h3 className="font-display font-bold text-3xl leading-tight text-[#062A52] dark:text-white">
                Apprendre
              </h3>
              <p className="text-sm text-[#3E5570] dark:text-[#B7C9DF] leading-relaxed">
                {content.lessons.length} leçons claires, recherche et filtres par forme, fiches
                détaillées et flashcards à retournement.
              </p>
            </div>
            <span className="mt-auto inline-flex items-center gap-1.5 text-sm font-bold text-[#0052A3] dark:text-[#93C5FD] group-hover:translate-x-1 transition-transform">
              Explorer les leçons <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </span>
          </Link>

          {/* Carte centrale mise en avant en ORANGE */}
          <Link
            to="/quiz"
            className="group rounded-3xl border-2 border-[#E06E00] bg-[#FD8402] text-white p-6 md:scale-[1.03] shadow-[0_14px_32px_-12px_rgba(253,132,2,0.55)] flex flex-col gap-5 hover:bg-[#EB7700] transition-all"
          >
            <div className="flex items-center justify-between">
              <span className="px-3 py-1 rounded-full bg-white/25 text-white font-display font-bold text-lg">
                02
              </span>
              <div className="w-11 h-11 rounded-2xl bg-white text-[#FD8402] inline-flex items-center justify-center shadow-sm">
                <ClipboardCheck className="w-5 h-5" aria-hidden="true" />
              </div>
            </div>
            <div className="space-y-1.5">
              <h3 className="font-display font-bold text-3xl leading-tight text-white">
                Révisez
              </h3>
              <p className="text-sm text-white/95 leading-relaxed">
                Quiz par catégorie, mode mixte ou examen chronométré de 30 questions avec
                correction immédiate et reprise des erreurs.
              </p>
            </div>
            <span className="mt-auto inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-full bg-[#062A52] text-white text-sm font-bold group-hover:translate-x-0.5 transition-transform w-fit">
              Lancer un quiz <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </span>
          </Link>

          <Link
            to="/conduite"
            className="group rounded-3xl border border-[#CBD5E1] dark:border-[#1F4B7A] bg-white dark:bg-[#0C2340] p-6 flex flex-col gap-5 hover:border-[#009940] transition-colors"
          >
            <div className="flex items-center justify-between">
              <span className="px-3 py-1 rounded-full bg-[#009940]/15 text-[#008A38] dark:text-[#0AB449] font-display font-bold text-lg">
                03
              </span>
              <div className="w-11 h-11 rounded-2xl bg-[#009940] text-white inline-flex items-center justify-center">
                <CarFront className="w-5 h-5" aria-hidden="true" />
              </div>
            </div>
            <div className="space-y-1.5">
              <h3 className="font-display font-bold text-3xl leading-tight text-[#062A52] dark:text-white">
                Réussissez
              </h3>
              <p className="text-sm text-[#3E5570] dark:text-[#B7C9DF] leading-relaxed">
                {content.scenarios.length} parcours de conduite interactifs avec feux, agent de
                circulation, passage à niveau et schémas de priorité.
              </p>
            </div>
            <span className="mt-auto inline-flex items-center gap-1.5 text-sm font-bold text-[#008A38] dark:text-[#0AB449] group-hover:translate-x-1 transition-transform">
              Ouvrir la simulation <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </span>
          </Link>
        </div>
      </section>

      {/* === 3. BENTO : VITRINE DES PANNEAUX & DISTANCES CLÉS === */}
      <section className="px-5 sm:px-8 lg:px-12 grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 rounded-3xl border border-[#CBD5E1] dark:border-[#1F4B7A] bg-[#F0F4F8] dark:bg-[#0C2340] p-6 sm:p-7 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#008A38] dark:text-[#0AB449]">
                Signalisation vectorielle nette
              </p>
              <h2 className="font-display font-extrabold text-3xl leading-tight text-[#062A52] dark:text-white">
                Les panneaux essentiels du livret
              </h2>
            </div>
            <Link
              to="/apprendre"
              className="px-4 py-2 rounded-full bg-[#062A52] text-white dark:bg-[#FD8402] dark:text-[#062A52] text-xs font-bold hover:opacity-90 transition-opacity"
            >
              Tout voir ({totalSigns})
            </Link>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
            {showcaseSigns.map((sign) => (
              <Link
                key={sign.id}
                to={`/panneau/${sign.id}`}
                className="flex flex-col items-center gap-2 p-2.5 rounded-2xl bg-white/80 dark:bg-[#062A52]/60 border border-[#E2E8F0] dark:border-[#1F4B7A] hover:border-[#FD8402] hover:bg-white dark:hover:bg-[#062A52] transition-colors text-center"
              >
                <SignPlate sign={sign} size="md" />
                <span className="text-[11px] font-bold leading-tight line-clamp-2 text-[#062A52] dark:text-white">
                  {sign.nom}
                </span>
              </Link>
            ))}
          </div>
        </div>

        <div className="lg:col-span-4 rounded-3xl bg-[#062A52] text-white p-6 sm:p-7 flex flex-col justify-between gap-5">
          <div className="space-y-1">
            <p className="text-xs font-bold uppercase tracking-wider text-[#FD8402]">
              À retenir
            </p>
            <h2 className="font-display font-extrabold text-3xl leading-none">
              Distances des dangers
            </h2>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-white/10 p-4 border border-white/10">
              <p className="font-display font-extrabold text-4xl text-[#FD8402] leading-none">
                150 m
              </p>
              <p className="text-xs text-white/75 mt-1">Hors agglomération</p>
            </div>
            <div className="rounded-2xl bg-white/10 p-4 border border-white/10">
              <p className="font-display font-extrabold text-4xl text-[#0AB449] leading-none">
                50 m
              </p>
              <p className="text-xs text-white/75 mt-1">En agglomération</p>
            </div>
          </div>

          <Link
            to="/apprendre/danger_permanent"
            className="inline-flex items-center justify-between text-sm font-bold text-white hover:text-ivoire-orange transition-colors"
          >
            <span>Voir la leçon complète</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>
      </section>

      {/* === 4. PANNEAU DU JOUR + POINTS FAIBLES === */}
      <section className="px-5 sm:px-8 lg:px-12 grid grid-cols-1 md:grid-cols-2 gap-4">
        {dailySign && (
          <Link
            to={`/panneau/${dailySign.id}`}
            className="rounded-3xl border border-[#CBD5E1] dark:border-[#1F4B7A] bg-white dark:bg-[#0C2340] p-6 flex items-center gap-5 hover:border-[#FD8402] transition-colors"
          >
            <SignPlate sign={dailySign} size="lg" />
            <div className="min-w-0 space-y-1.5">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FD8402]/15 text-[#D96B00] dark:text-[#FD8402] text-[11px] font-bold">
                Panneau du jour
              </span>
              <h3 className="font-display font-bold text-2xl sm:text-3xl leading-tight truncate text-[#062A52] dark:text-white">
                {dailySign.nom}
              </h3>
              <p className="text-sm text-[#3E5570] dark:text-[#B7C9DF] line-clamp-2">
                {dailySign.signification}
              </p>
            </div>
          </Link>
        )}

        <div className="rounded-3xl border border-[#CBD5E1] dark:border-[#1F4B7A] bg-white dark:bg-[#0C2340] p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display font-bold text-2xl sm:text-3xl leading-none text-[#062A52] dark:text-white">
              Points à renforcer
            </h2>
            <Link
              to="/progres"
              className="text-xs font-bold text-[#0052A3] dark:text-[#FD8402] hover:underline"
            >
              Statistiques
            </Link>
          </div>

          {weakCats.length > 0 ? (
            <ul className="space-y-2.5">
              {weakCats.map((item) => {
                const meta = CATEGORY_META[item.categorie as keyof typeof CATEGORY_META];
                return (
                  <li key={item.categorie}>
                    <Link
                      to={`/apprendre/${item.categorie}`}
                      className="flex items-center justify-between gap-3 py-1.5 hover:opacity-80"
                    >
                      <span className="font-bold text-sm truncate text-[#062A52] dark:text-white">
                        {meta?.label ?? item.categorie}
                      </span>
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#D91E2A]/10 text-[#D91E2A] dark:text-[#FCA5A5] shrink-0">
                        <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                        {item.percent} %
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="space-y-3 text-sm text-[#3E5570] dark:text-[#B7C9DF]">
              <p>
                Termine un premier quiz pour repérer automatiquement les catégories à réviser en
                priorité.
              </p>
              <div className="flex flex-wrap gap-2">
                <Link
                  to="/apprendre/danger_permanent/cartes"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#F0F4F8] dark:bg-[#0F345F] border border-[#CBD5E1] dark:border-[#1F4B7A] text-xs font-bold text-[#062A52] dark:text-white hover:border-[#FD8402] transition-colors"
                >
                  <Layers className="w-3.5 h-3.5 text-[#FD8402]" aria-hidden="true" />
                  Flashcards Danger
                </Link>
                <Link
                  to="/apprendre/ordre_passage"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#F0F4F8] dark:bg-[#0F345F] border border-[#CBD5E1] dark:border-[#1F4B7A] text-xs font-bold text-[#062A52] dark:text-white hover:border-[#0AB449] transition-colors"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-[#008A38] dark:text-[#0AB449]" aria-hidden="true" />
                  Ordres de passage
                </Link>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* === 5. BANNIÈRE CTA FINALE === */}
      <section className="px-5 sm:px-8 lg:px-12">
        <div className="rounded-[28px] bg-gradient-to-br from-[#062A52] via-[#062A52] to-[#0B3C6E] text-white p-7 sm:p-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 border border-white/10">
          <div className="space-y-2 max-w-xl">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-ivoire-green-bright">
              <WifiOff className="w-4 h-4" aria-hidden="true" />
              Installe l&apos;application sur ton téléphone
            </span>
            <h2 className="font-display font-extrabold text-3xl sm:text-5xl leading-[0.98]">
              Prêt à réviser partout, même sans internet ?
            </h2>
            <p className="text-sm text-white/75">
              Aucun compte requis. Ta progression, tes flashcards et tes scores restent enregistrés
              sur ton appareil.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <InstallButton />
            <Link
              to="/quiz/session?mode=examen"
              className="inline-flex items-center justify-center gap-2 min-h-[46px] px-6 rounded-full bg-ivoire-green text-white font-bold text-sm hover:bg-ivoire-green-dark transition-colors"
            >
              Lancer l&apos;examen
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

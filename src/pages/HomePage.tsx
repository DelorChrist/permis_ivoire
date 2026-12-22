import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  CarFront,
  ClipboardCheck,
  Layers,
  Search,
  ShieldCheck,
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
import { normalizeText } from '../utils/format';

export function HomePage() {
  const content = loadContent();
  const navigate = useNavigate();
  const { lastVisitedLessonCat } = useProgressStore();
  const { attempts } = useQuizHistoryStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');

  const totalSigns = content.signs.length;

  const stats = aggregateCategoryStats(attempts);
  const weakCats = stats.filter((s) => s.percent < 75).slice(0, 3);

  const resumeLesson =
    (lastVisitedLessonCat && content.lessonsByCategory.get(lastVisitedLessonCat as never)) ||
    content.lessons[0];

  const handleBannerSearch = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    const norm = normalizeText(trimmed);

    if (selectedCategory) {
      const qs = trimmed ? `?q=${encodeURIComponent(trimmed)}` : '';
      navigate(`/apprendre/${selectedCategory}${qs}`);
      return;
    }

    if (norm) {
      const matchedSign = content.signs.find(
        (s) =>
          normalizeText(s.nom).includes(norm) ||
          normalizeText(s.signification).includes(norm) ||
          normalizeText(s.regle).includes(norm)
      );
      if (matchedSign) {
        navigate(`/panneau/${matchedSign.id}`);
        return;
      }
      const matchedLesson = content.lessons.find(
        (l) =>
          normalizeText(l.titre).includes(norm) || normalizeText(l.resume).includes(norm)
      );
      if (matchedLesson) {
        navigate(`/apprendre/${matchedLesson.categorie}?q=${encodeURIComponent(trimmed)}`);
        return;
      }
    }

    navigate(`/apprendre/${resumeLesson.categorie}`);
  };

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
      {/* === 1. BANNER PHOTOGRAPHIQUE AVEC BARRE DE RECHERCHE ET BORDURE COURBÉE === */}
      <section className="relative overflow-hidden min-h-[480px] sm:min-h-[540px] lg:h-[calc(100dvh-78px)] lg:max-h-[670px] flex flex-col items-center justify-center">
        {/* Photo contextuelle en fond (conduite sur route ensoleillée) */}
        <img
          src={`${import.meta.env.BASE_URL}banner-road.jpg`}
          alt="Vue depuis le poste de conduite sur une route ensoleillée"
          className="absolute inset-0 w-full h-full object-cover object-center select-none"
        />
        {/* Voile bleu marine de notre charte graphique pour un contraste parfait */}
        <div
          className="absolute inset-0 bg-gradient-to-b from-[#062A52]/80 via-[#062A52]/70 to-[#062A52]/85"
          aria-hidden="true"
        />

        {/* Contenu centré du banner */}
        <div className="relative z-10 w-full max-w-4xl mx-auto px-5 sm:px-8 pt-8 pb-20 sm:pb-24 text-center space-y-6">
          <div className="space-y-2.5">
            <p className="text-xs sm:text-sm font-bold tracking-wide text-white/90">
              Livret officiel · Cours, Quiz &amp; Simulation de conduite 3D
            </p>
            <h1 className="font-display font-extrabold text-[40px] sm:text-[56px] lg:text-[64px] leading-[1.02] tracking-tight text-white">
              <span className="block">Le code de la route</span>
              <span className="block">
                à portée de <span className="text-[#FD8402]">main</span> !
              </span>
            </h1>
          </div>

          {/* Barre flottante translucide de recherche (fidèle à la maquette) */}
          <form
            onSubmit={handleBannerSearch}
            className="w-full rounded-2xl bg-white/85 dark:bg-[#0C2340]/90 backdrop-blur-md p-3.5 sm:p-4 shadow-2xl border border-white/40 dark:border-[#1F4B7A]"
          >
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end text-left">
              <div className="md:col-span-5 space-y-1">
                <label
                  htmlFor="banner-keyword"
                  className="block text-xs font-bold text-[#062A52] dark:text-white/90"
                >
                  Panneau ou règle :
                </label>
                <input
                  id="banner-keyword"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Stop, virage, zone 30, priorité..."
                  className="w-full min-h-[46px] px-3.5 rounded-xl bg-white dark:bg-[#062A52] border border-[#CBD5E1] dark:border-[#1F4B7A] text-sm text-[#062A52] dark:text-white placeholder:text-[#64748B] focus:outline-none focus:ring-2 focus:ring-[#FD8402]"
                />
              </div>

              <div className="md:col-span-4 space-y-1">
                <label
                  htmlFor="banner-category"
                  className="block text-xs font-bold text-[#062A52] dark:text-white/90"
                >
                  Catégorie :
                </label>
                <select
                  id="banner-category"
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  className="w-full min-h-[46px] px-3.5 rounded-xl bg-white dark:bg-[#062A52] border border-[#CBD5E1] dark:border-[#1F4B7A] text-sm text-[#062A52] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#FD8402]"
                >
                  <option value="">Toutes les catégories</option>
                  {content.lessons.map((l) => (
                    <option key={l.id} value={l.categorie}>
                      {l.titre}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-3">
                <button
                  type="submit"
                  className="w-full min-h-[46px] px-4 rounded-xl bg-[#FD8402] hover:bg-[#E07400] text-[#062A52] font-display font-extrabold text-base tracking-wider uppercase inline-flex items-center justify-center gap-2 transition-colors shadow-md cursor-pointer"
                >
                  Rechercher
                  <Search className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </form>

          {/* Liens rapides sous la barre (comme "Trending Keywords") */}
          <p className="text-xs sm:text-sm text-white/90 flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1">
            <span className="font-bold text-white">Accès rapides :</span>
            <Link
              to="/apprendre/danger_permanent"
              className="hover:text-[#FD8402] underline-offset-2 hover:underline transition-colors"
            >
              Panneaux de danger
            </Link>
            <span>,</span>
            <Link
              to="/apprendre/interdiction"
              className="hover:text-[#FD8402] underline-offset-2 hover:underline transition-colors"
            >
              Interdictions
            </Link>
            <span>,</span>
            <Link
              to="/apprendre/ordres_passage"
              className="hover:text-[#FD8402] underline-offset-2 hover:underline transition-colors"
            >
              Ordres de passage
            </Link>
            <span>,</span>
            <Link
              to="/conduite"
              className="hover:text-[#FD8402] underline-offset-2 hover:underline transition-colors"
            >
              Simulation 3D
            </Link>
            <span>,</span>
            <Link
              to="/quiz/session?mode=examen"
              className="hover:text-[#FD8402] underline-offset-2 hover:underline transition-colors"
            >
              Examen (30 q)
            </Link>
          </p>
        </div>

        {/* Bordure inférieure courbée blanche (fidèle à la maquette) */}
        <svg
          viewBox="0 0 1440 110"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 inset-x-0 w-full h-12 sm:h-16 lg:h-20 text-white dark:text-[#07182E]"
        >
          <path fill="currentColor" d="M0,0 Q720,130 1440,0 L1440,110 L0,110 Z" />
        </svg>
      </section>

      {/* === 2. SECTION « APPRENEZ • RÉVISEZ • RÉUSSISSEZ » (SOBRE ET ÉPURÉE) === */}
      <section className="px-5 sm:px-8 lg:px-12 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div className="space-y-1">
            <p className="text-xs font-bold uppercase tracking-widest text-[#D96B00] dark:text-[#FD8402]">
              Méthode en 3 étapes
            </p>
            <h2 className="font-display font-extrabold text-3xl sm:text-4xl leading-none text-[#062A52] dark:text-white">
              Apprenez • Révisez • Réussissez
            </h2>
          </div>
          <p className="text-sm text-[var(--text-secondary)] max-w-sm">
            Un parcours simple du livret officiel jusqu&apos;à la pratique sur route.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
          <Link
            to="/apprendre"
            className="group rounded-2xl border border-[#E2E8F0] dark:border-[#1F4B7A] bg-white dark:bg-[#0C2340] p-6 flex flex-col gap-4 hover:border-[#062A52] dark:hover:border-[#FD8402] transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#F0F4F8] dark:bg-[#133256] text-[#062A52] dark:text-white inline-flex items-center justify-center shrink-0">
                <BookOpen className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <span className="block text-[11px] font-bold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
                  Étape 01
                </span>
                <h3 className="font-display font-bold text-2xl leading-tight text-[#062A52] dark:text-white">
                  Apprenez
                </h3>
              </div>
            </div>
            <p className="text-sm text-[#475569] dark:text-[#B7C9DF] leading-relaxed">
              {content.lessons.length} leçons claires, filtres par forme, fiches détaillées et
              flashcards de mémorisation.
            </p>
            <span className="mt-auto pt-2 inline-flex items-center gap-1.5 text-sm font-bold text-[#062A52] dark:text-white group-hover:text-[#FD8402] transition-colors">
              Explorer les leçons
              <ArrowRight
                className="w-4 h-4 group-hover:translate-x-1 transition-transform"
                aria-hidden="true"
              />
            </span>
          </Link>

          <Link
            to="/quiz"
            className="group rounded-2xl border border-[#FD8402]/50 bg-[#FFFBF7] dark:bg-[#0F2C4E] p-6 flex flex-col gap-4 hover:border-[#FD8402] transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#FD8402]/15 text-[#D96B00] dark:text-[#FD8402] inline-flex items-center justify-center shrink-0">
                <ClipboardCheck className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <span className="block text-[11px] font-bold uppercase tracking-wider text-[#D96B00] dark:text-[#FD8402]">
                  Étape 02
                </span>
                <h3 className="font-display font-bold text-2xl leading-tight text-[#062A52] dark:text-white">
                  Révisez
                </h3>
              </div>
            </div>
            <p className="text-sm text-[#475569] dark:text-[#B7C9DF] leading-relaxed">
              Quiz par catégorie, mode mixte ou examen chronométré de 30 questions avec correction
              immédiate.
            </p>
            <span className="mt-auto pt-2 inline-flex items-center gap-1.5 text-sm font-bold text-[#D96B00] dark:text-[#FD8402]">
              Lancer un quiz
              <ArrowRight
                className="w-4 h-4 group-hover:translate-x-1 transition-transform"
                aria-hidden="true"
              />
            </span>
          </Link>

          <Link
            to="/conduite"
            className="group rounded-2xl border border-[#E2E8F0] dark:border-[#1F4B7A] bg-white dark:bg-[#0C2340] p-6 flex flex-col gap-4 hover:border-[#062A52] dark:hover:border-[#FD8402] transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#F0F4F8] dark:bg-[#133256] text-[#062A52] dark:text-white inline-flex items-center justify-center shrink-0">
                <CarFront className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <span className="block text-[11px] font-bold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
                  Étape 03
                </span>
                <h3 className="font-display font-bold text-2xl leading-tight text-[#062A52] dark:text-white">
                  Réussissez
                </h3>
              </div>
            </div>
            <p className="text-sm text-[#475569] dark:text-[#B7C9DF] leading-relaxed">
              {content.scenarios.length} parcours de conduite 3D avec feux, agent de circulation,
              carrefours et priorités.
            </p>
            <span className="mt-auto pt-2 inline-flex items-center gap-1.5 text-sm font-bold text-[#062A52] dark:text-white group-hover:text-[#FD8402] transition-colors">
              Ouvrir la simulation
              <ArrowRight
                className="w-4 h-4 group-hover:translate-x-1 transition-transform"
                aria-hidden="true"
              />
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

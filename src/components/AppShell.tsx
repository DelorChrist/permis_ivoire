import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { NavLink, Outlet, Link, useLocation } from 'react-router-dom';
import {
  Moon,
  Sun,
  Settings,
} from 'lucide-react';
import { useSettingsStore } from '../store/settings';
import { clsx } from '../utils/clsx';

const NAV_ITEMS = [
  { to: '/', label: 'Accueil', end: true },
  { to: '/apprendre', label: 'Apprendre', end: false },
  { to: '/quiz', label: 'Quiz', end: false },
  { to: '/conduite', label: 'Conduite', end: false },
  { to: '/progres', label: 'Progrès', end: false },
];

function isRouteActive(pathname: string, to: string, end: boolean) {
  if (end) return pathname === to;
  return pathname === to || pathname.startsWith(`${to}/`);
}

function SlidingPillNav({
  compact = false,
  ariaLabel,
}: {
  compact?: boolean;
  ariaLabel: string;
}) {
  const { pathname } = useLocation();
  const containerRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Array<HTMLAnchorElement | null>>([]);
  const [indicator, setIndicator] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });

  const activeIndex = NAV_ITEMS.findIndex((item) =>
    isRouteActive(pathname, item.to, item.end)
  );

  useLayoutEffect(() => {
    const update = () => {
      const el = activeIndex >= 0 ? itemRefs.current[activeIndex] : null;
      if (!el) {
        setIndicator((prev) => ({ ...prev, ready: false }));
        return;
      }
      setIndicator({
        left: el.offsetLeft,
        width: el.offsetWidth,
        ready: true,
      });
    };

    update();
    const ro = new ResizeObserver(update);
    if (containerRef.current) ro.observe(containerRef.current);
    window.addEventListener('resize', update);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', update);
    };
  }, [activeIndex, pathname]);

  return (
    <nav aria-label={ariaLabel} className={compact ? 'w-full' : ''}>
      <div
        ref={containerRef}
        className={clsx(
          'relative flex items-center gap-1 p-1 rounded-full bg-white/10 border border-white/20',
          compact && 'overflow-x-auto no-scrollbar'
        )}
      >
        {/* Pilule active qui glisse fluidement */}
        <span
          aria-hidden="true"
          className={clsx(
            'pointer-events-none absolute top-1 bottom-1 left-0 rounded-full bg-[#EEF2F7] shadow-sm transition-[transform,width,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]',
            indicator.ready ? 'opacity-100' : 'opacity-0'
          )}
          style={{
            transform: `translateX(${indicator.left}px)`,
            width: `${indicator.width}px`,
          }}
        />

        {NAV_ITEMS.map(({ to, label, end }, idx) => {
          const active = idx === activeIndex;
          return (
            <NavLink
              key={to}
              to={to}
              end={end}
              ref={(node) => {
                itemRefs.current[idx] = node;
              }}
              className={clsx(
                'relative z-10 text-center rounded-full font-bold whitespace-nowrap transition-colors duration-200',
                compact
                  ? 'flex-1 px-3 py-1.5 text-xs'
                  : 'px-4 py-1.5 text-sm',
                active
                  ? 'text-[#062A52]'
                  : 'text-white/90 hover:text-white'
              )}
            >
              {label}
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}

export function AppShell() {
  const { theme, toggleTheme } = useSettingsStore();
  const location = useLocation();
  const isHome = location.pathname === '/';

  // Toujours remonter en haut de la page lors d'un changement de route
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [location.pathname, location.search]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', '#062A52');
    }
  }, [theme]);

  return (
    <div className="min-h-dvh flex flex-col bg-[#062A52] text-[var(--text-primary)]">
      {/* Header flottant avec onglets en pilule (style éditorial) */}
      <header className="sticky top-0 z-30 bg-[#062A52] text-white pt-safe">
        <div className="max-w-7xl mx-auto px-3 sm:px-5 h-16 flex items-center justify-between gap-3">
          {/* Logo à gauche */}
          <Link to="/" className="flex items-center gap-2.5 shrink-0 group">
            <img
              src={`${import.meta.env.BASE_URL}logo.png`}
              alt="Logo Permis Ivoire"
              className="w-9 h-9 rounded-full bg-white p-0.5 object-contain shrink-0 group-hover:scale-105 transition-transform"
            />
            <span className="font-display font-extrabold text-xl sm:text-2xl tracking-wide leading-none">
              <span className="text-white">Permis </span>
              <span className="text-[#FD8402]">Ivoire</span>
            </span>
          </Link>

          {/* Barre d'onglets centrale avec pilule glissante (desktop & tablette) */}
          <div className="hidden md:block">
            <SlidingPillNav ariaLabel="Modules" />
          </div>

          {/* Actions + CTA pilule à droite */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                theme === 'dark' ? 'Passer en mode jour' : 'Passer en mode nuit'
              }
              className="min-w-[38px] min-h-[38px] inline-flex items-center justify-center rounded-full text-white/85 hover:text-white hover:bg-white/15 transition-colors cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-[#FD8402]" aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
            <Link
              to="/reglages"
              aria-label="Réglages"
              className="min-w-[38px] min-h-[38px] inline-flex items-center justify-center rounded-full text-white/85 hover:text-white hover:bg-white/15 transition-colors"
            >
              <Settings className="w-4 h-4" aria-hidden="true" />
            </Link>
            <Link
              to="/quiz/session?mode=examen"
              className="hidden sm:inline-flex items-center justify-center min-h-[38px] px-4 rounded-full bg-[#FD8402] text-[#062A52] font-bold text-sm hover:bg-[#ff9726] transition-colors whitespace-nowrap"
            >
              Mode examen
            </Link>
          </div>
        </div>

        {/* Barre d'onglets mobile avec pilule glissante intégrée au header */}
        <div className="md:hidden px-3 pb-2.5">
          <SlidingPillNav ariaLabel="Modules mobile" compact />
        </div>
      </header>

      {/* Surface principale arrondie dans le cadre bleu marine */}
      <main className="flex-1 w-full px-2 sm:px-3 pb-4">
        <div
          className={clsx(
            'max-w-7xl mx-auto rounded-[24px] sm:rounded-[28px] bg-[var(--surface-bg)] text-[var(--text-primary)] overflow-hidden shadow-2xl',
            isHome ? 'p-0' : 'px-4 sm:px-6 lg:px-8 py-4 sm:py-5 min-h-[70vh]'
          )}
        >
          <Outlet />
        </div>
      </main>

      {/* Footer éditorial complet dans le cadre bleu marine */}
      <footer className="bg-[#062A52] text-white pt-10 pb-8 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto space-y-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {/* Marque */}
            <div className="space-y-3 sm:col-span-2 lg:col-span-1">
              <Link to="/" className="inline-flex items-center gap-2.5">
                <img
                  src={`${import.meta.env.BASE_URL}logo.png`}
                  alt="Permis Ivoire"
                  className="w-10 h-10 rounded-full bg-white p-0.5 object-contain"
                />
                <span className="font-display font-extrabold text-2xl tracking-wide">
                  Permis <span className="text-[#FD8402]">Ivoire</span>
                </span>
              </Link>
              <p className="text-sm text-white/75 leading-relaxed">
                Apprenez • Révisez • Réussissez le code de la route à partir du livret officiel,
                même sans connexion internet.
              </p>
              <div className="h-1 w-24 rounded-full ivoire-stripe" aria-hidden="true" />
            </div>

            {/* Modules */}
            <div className="space-y-2.5">
              <h3 className="font-display font-bold text-lg text-white">Modules</h3>
              <ul className="space-y-2 text-sm text-white/75">
                <li>
                  <Link to="/apprendre" className="hover:text-[#FD8402] transition-colors">
                    Apprendre les panneaux
                  </Link>
                </li>
                <li>
                  <Link to="/quiz" className="hover:text-[#FD8402] transition-colors">
                    Quiz &amp; Examens
                  </Link>
                </li>
                <li>
                  <Link to="/conduite" className="hover:text-[#FD8402] transition-colors">
                    Simulation de conduite
                  </Link>
                </li>
                <li>
                  <Link to="/progres" className="hover:text-[#FD8402] transition-colors">
                    Statistiques &amp; Progrès
                  </Link>
                </li>
              </ul>
            </div>

            {/* Livret */}
            <div className="space-y-2.5">
              <h3 className="font-display font-bold text-lg text-white">Livret officiel</h3>
              <ul className="space-y-2 text-sm text-white/75">
                <li>
                  <Link to="/apprendre/danger_permanent" className="hover:text-[#FD8402] transition-colors">
                    Danger permanent (150 m / 50 m)
                  </Link>
                </li>
                <li>
                  <Link to="/apprendre/interdiction" className="hover:text-[#FD8402] transition-colors">
                    Interdictions &amp; obligations
                  </Link>
                </li>
                <li>
                  <Link to="/apprendre/ordre_passage" className="hover:text-[#FD8402] transition-colors">
                    Ordres de passage
                  </Link>
                </li>
                <li>
                  <Link to="/reglages" className="hover:text-[#FD8402] transition-colors">
                    Points à vérifier
                  </Link>
                </li>
              </ul>
            </div>

            {/* Application */}
            <div className="space-y-2.5">
              <h3 className="font-display font-bold text-lg text-white">Application PWA</h3>
              <ul className="space-y-2 text-sm text-white/75">
                <li>100 % hors ligne</li>
                <li>Sauvegarde locale sur ton appareil</li>
                <li>
                  <Link to="/quiz/session?mode=examen" className="text-[#0AB449] font-bold hover:underline">
                    Lancer un examen (30 q) →
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-6 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs text-white/60">
            <p>
              © {new Date().getFullYear()} Permis Ivoire · Contenu issu uniquement de « LE CODE DE
              LA ROUTE : Mon livret qui m&apos;ouvre les portes des routes en toute quiétude ».
            </p>
            <p className="inline-flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#0AB449]" aria-hidden="true" />
              Prêt hors ligne
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}

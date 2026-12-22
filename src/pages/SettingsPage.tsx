import { useState } from 'react';
import { Trash2, Moon, Sun, Volume2, VolumeX, AlertCircle } from 'lucide-react';
import { loadContent } from '../content/loader';
import { useSettingsStore } from '../store/settings';
import { useProgressStore } from '../store/progress';
import { useQuizHistoryStore } from '../store/quizHistory';
import { InstallButton } from '../components/InstallButton';

export function SettingsPage() {
  const content = loadContent();
  const { theme, toggleTheme, soundEnabled, toggleSound } = useSettingsStore();
  const { resetProgress } = useProgressStore();
  const { clearHistory } = useQuizHistoryStore();
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <header className="space-y-1">
        <h1 className="font-display font-extrabold text-3xl sm:text-4xl">Réglages</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Tout est stocké localement sur ton appareil (aucun compte, fonctionne hors ligne).
        </p>
      </header>

      <section className="plaque p-5 space-y-4">
        <h2 className="font-display font-bold text-2xl">Préférences</h2>

        <div className="flex items-center justify-between gap-3 py-1">
          <div>
            <p className="font-bold text-sm">Apparence</p>
            <p className="text-xs text-[var(--text-secondary)]">
              {theme === 'dark' ? 'Conduite de nuit (sombre)' : 'Jour (clair)'}
            </p>
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl border-2 border-marquage-border dark:border-bitume-line font-bold text-sm cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            Basculer
          </button>
        </div>

        <div className="flex items-center justify-between gap-3 py-1 border-t border-marquage-border/60 dark:border-bitume-line pt-4">
          <div>
            <p className="font-bold text-sm">Effets sonores</p>
            <p className="text-xs text-[var(--text-secondary)]">
              Sons synthétisés pour le quiz, les cartes et la conduite.
            </p>
          </div>
          <button
            type="button"
            onClick={toggleSound}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl border-2 border-marquage-border dark:border-bitume-line font-bold text-sm cursor-pointer"
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            {soundEnabled ? 'Activé' : 'Coupé'}
          </button>
        </div>

        <div className="pt-2 border-t border-marquage-border/60 dark:border-bitume-line">
          <InstallButton />
        </div>
      </section>

      {/* Liste des contenus "à vérifier" */}
      <section className="plaque p-5 space-y-3">
        <div className="flex items-center gap-2">
          <AlertCircle className="w-5 h-5 text-signal-yellow-dark dark:text-signal-yellow" aria-hidden="true" />
          <h2 className="font-display font-bold text-2xl">
            Éléments marqués « à vérifier » ({content.toVerify.length})
          </h2>
        </div>
        <p className="text-xs text-[var(--text-secondary)]">
          Ces points proviennent de textes coupés, sans légende ou incohérents dans le livret
          scanné.
        </p>
        <ul className="divide-y divide-marquage-border/60 dark:divide-bitume-line max-h-80 overflow-y-auto">
          {content.toVerify.map((item) => (
            <li key={`${item.kind}-${item.id}`} className="py-2.5 space-y-0.5">
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="font-bold">{item.titre}</span>
                <span className="text-xs text-[var(--text-secondary)] shrink-0">{item.page}</span>
              </div>
              <p className="text-xs text-[var(--text-secondary)]">{item.note}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* Réinitialisation */}
      <section className="plaque p-5 space-y-3 border-signal-red/50">
        <h2 className="font-display font-bold text-2xl text-signal-red dark:text-[#FCA5A5]">
          Réinitialiser les données
        </h2>
        {!confirmReset ? (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl border-2 border-signal-red text-signal-red dark:text-[#FCA5A5] font-bold text-sm cursor-pointer"
          >
            <Trash2 className="w-4 h-4" aria-hidden="true" />
            Effacer ma progression et mon historique
          </button>
        ) : (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                resetProgress();
                clearHistory();
                setConfirmReset(false);
              }}
              className="min-h-[44px] px-4 rounded-xl bg-signal-red text-white font-bold text-sm cursor-pointer"
            >
              Confirmer la suppression
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="min-h-[44px] px-4 rounded-xl border-2 border-marquage-border dark:border-bitume-line font-bold text-sm cursor-pointer"
            >
              Annuler
            </button>
          </div>
        )}
      </section>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { clsx } from '../utils/clsx';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function InstallButton({ className }: { className?: string }) {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [showIosHint, setShowIosHint] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    if (isStandalone) {
      setInstalled(true);
      return;
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (installed) return null;

  const isIos = /iphone|ipad|ipod/i.test(window.navigator.userAgent);

  const handleClick = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') setInstalled(true);
      setDeferredPrompt(null);
    } else if (isIos) {
      setShowIosHint((v) => !v);
    }
  };

  if (!deferredPrompt && !isIos) return null;

  return (
    <div className={className}>
      <button
        type="button"
        onClick={handleClick}
        className={clsx(
          'inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl font-bold text-sm',
          'bg-signal-orange text-white hover:bg-signal-orange-bright transition-colors cursor-pointer'
        )}
      >
        <Download className="w-4 h-4" aria-hidden="true" />
        Installer l&apos;application
      </button>
      {showIosHint && (
        <p className="mt-2 text-xs text-[var(--text-secondary)]">
          Sur iPhone / iPad : appuie sur Partager puis « Sur l&apos;écran d&apos;accueil ».
        </p>
      )}
    </div>
  );
}

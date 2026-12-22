import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { App } from './App';
import './index.css';

// Service Worker PWA avec notification console si nouvelle version disponible
registerSW({
  onNeedRefresh() {
    if (window.confirm('Une nouvelle version de Permis Ivoire est disponible. Mettre à jour ?')) {
      window.location.reload();
    }
  },
  onOfflineReady() {
    // Prêt pour une utilisation hors ligne complète
  },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);

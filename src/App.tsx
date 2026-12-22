import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes, Navigate } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { HomePage } from './pages/HomePage';
import { LearnPage } from './pages/LearnPage';
import { LessonPage } from './pages/LessonPage';
import { SignDetailPage } from './pages/SignDetailPage';
import { FlashcardsPage } from './pages/FlashcardsPage';
import { QuizHubPage } from './pages/QuizHubPage';
import { QuizSessionPage } from './pages/QuizSessionPage';
import { ProgressPage } from './pages/ProgressPage';
import { DriveHubPage } from './pages/DriveHubPage';
import { SettingsPage } from './pages/SettingsPage';

// Chargement à la demande de Phaser 3 pour garder Apprendre et Quiz ultra-légers
const DriveRunPage = lazy(() =>
  import('./pages/DriveRunPage').then((m) => ({ default: m.DriveRunPage }))
);

function LoadingFallback() {
  return (
    <div className="plaque p-8 text-center text-sm font-bold text-[var(--text-secondary)]">
      Chargement du parcours…
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <Routes>
        <Route element={<AppShell />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/apprendre" element={<LearnPage />} />
          <Route path="/apprendre/:categorie" element={<LessonPage />} />
          <Route path="/apprendre/:categorie/cartes" element={<FlashcardsPage />} />
          <Route path="/panneau/:id" element={<SignDetailPage />} />
          <Route path="/quiz" element={<QuizHubPage />} />
          <Route path="/quiz/session" element={<QuizSessionPage />} />
          <Route path="/progres" element={<ProgressPage />} />
          <Route path="/conduite" element={<DriveHubPage />} />
          <Route
            path="/conduite/:id"
            element={
              <Suspense fallback={<LoadingFallback />}>
                <DriveRunPage />
              </Suspense>
            }
          />
          <Route path="/reglages" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

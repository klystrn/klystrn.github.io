import { lazy, Suspense, useEffect } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { ModeProvider } from './chrome/ModeContext';
import PillNav from './chrome/PillNav';
import Toast from './chrome/Toast';
import NotFound from './modes/NotFound';
import { initAnalytics, trackPageview } from './lib/analytics';

// The CV is the home page: eager (and prerendered into index.html at build time) so
// the first paint is the real text. Every other mode loads on demand.
import CV from './modes/cv/CV';
const Paper = lazy(() => import('./modes/paper/Paper'));
const Tech = lazy(() => import('./modes/tech/Tech'));
const Finance = lazy(() => import('./modes/finance/Finance'));
const Life = lazy(() => import('./modes/life/Life'));
const Photography = lazy(() => import('./modes/life/Photography'));
const WatchStory = lazy(() => import('./modes/life/WatchStory'));
const CardGame = lazy(() => import('./modes/life/CardGame'));

// Story mode is archived (see docs/ARCHIVE.md); its links land on the CV.
function ToHome() {
  const { search } = useLocation();
  return <Navigate to={`/${search}`} replace />;
}

function Analytics() {
  const location = useLocation();
  useEffect(() => { initAnalytics(); }, []);
  useEffect(() => {
    trackPageview(location.pathname, document.title);
  }, [location.pathname]);
  return null;
}

export default function App() {
  return (
    <ModeProvider>
      <Analytics />
      <a className="skip-link" href="#main">Skip to content</a>
      <PillNav />
      <main id="main" tabIndex={-1}>
        <Suspense fallback={<div className="route-loading" aria-live="polite">Loading…</div>}>
          <Routes>
            <Route path="/" element={<CV />} />
            <Route path="/paper" element={<Paper />} />
            <Route path="/tech" element={<Tech />} />
            <Route path="/finance" element={<Finance />} />
            <Route path="/life" element={<Life />} />
            <Route path="/life/photography" element={<Photography />} />
            <Route path="/life/watch" element={<WatchStory />} />
            <Route path="/life/cards" element={<CardGame />} />
            <Route path="/story/*" element={<ToHome />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </main>
      <Toast />
    </ModeProvider>
  );
}

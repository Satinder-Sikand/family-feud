import { useCallback, useEffect, useState } from 'react';
import { Navbar } from './components/Navbar';
import { EditorPage } from './pages/EditorPage';
import { HelpPage } from './pages/HelpPage';
import { PhonePage } from './pages/PhonePage';
import { PublicPage } from './pages/PublicPage';
import { ReviewPage } from './pages/ReviewPage';
import { SetupPage } from './pages/SetupPage';
import type { AppViewMode, FeudBank, GameState } from './types/feud';
import {
  createInitialGameState,
  loadBank,
  loadGameState,
  saveBank,
  saveGameState,
} from './utils/storage';

function parseViewFromHashOrQuery(): AppViewMode {
  if (typeof window === 'undefined') return 'setup';
  const hash = window.location.hash.replace(/^#/, '').toLowerCase();
  const hashRoute = hash.split('?')[0].split('&')[0];
  if (
    hashRoute === 'setup' ||
    hashRoute === 'editor' ||
    hashRoute === 'public' ||
    hashRoute === 'host' ||
    hashRoute === 'review' ||
    hashRoute === 'help'
  ) {
    return hashRoute;
  }
  if (hashRoute === 'phone') return 'host';
  if (hashRoute === 'play' || hashRoute === 'control') return 'public';

  const params = new URLSearchParams(window.location.search);
  const view = params.get('view');
  if (view === 'public' || view === 'play' || view === 'control') return 'public';
  if (view === 'host' || view === 'phone') return 'host';
  if (view === 'editor' || view === 'review' || view === 'help' || view === 'setup') {
    return view;
  }
  return 'setup';
}

export function App() {
  const [view, setView] = useState<AppViewMode>(() => parseViewFromHashOrQuery());
  const [bank, setBank] = useState<FeudBank>(() => loadBank());
  const [gameState, setGameState] = useState<GameState>(() => loadGameState(loadBank()));

  useEffect(() => {
    const onHashChange = () => {
      setView(parseViewFromHashOrQuery());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = useCallback((nextView: AppViewMode) => {
    setView(nextView);
    if (typeof window !== 'undefined') {
      const targetHash = `#${nextView}`;
      if (window.location.hash !== targetHash) {
        window.location.hash = targetHash;
      }
    }
  }, []);

  const handleUpdateBank = useCallback((next: FeudBank) => {
    setBank(next);
    saveBank(next);
  }, []);

  const handleUpdateGameState = useCallback((updater: (prev: GameState) => GameState) => {
    setGameState((prev) => {
      const next = updater(prev);
      saveGameState(next);
      return next;
    });
  }, []);

  const handleUpdateTeams = useCallback(
    (teamA: string, teamB: string) => {
      handleUpdateGameState((prev) => ({
        ...prev,
        teams: [
          { ...prev.teams[0], name: teamA || 'Team A' },
          { ...prev.teams[1], name: teamB || 'Team B' },
        ],
        updatedAt: Date.now(),
      }));
    },
    [handleUpdateGameState]
  );

  const handleStartNewGame = useCallback(() => {
    const fresh = createInitialGameState(bank, gameState.teams[0].name, gameState.teams[1].name);
    setGameState(fresh);
    saveGameState(fresh);
  }, [bank, gameState.teams]);

  if (view === 'public') {
    return (
      <PublicPage
        bank={bank}
        gameState={gameState}
        onUpdateState={handleUpdateGameState}
        onNavigate={navigate}
      />
    );
  }

  if (view === 'host') {
    return <PhonePage onBackToSetup={() => navigate('setup')} />;
  }

  return (
    <>
      <Navbar currentView={view} onNavigate={navigate} />
      {view === 'setup' && (
        <SetupPage
          bank={bank}
          gameState={gameState}
          onUpdateBank={handleUpdateBank}
          onUpdateTeams={handleUpdateTeams}
          onStartNewGame={handleStartNewGame}
          onNavigate={navigate}
        />
      )}
      {view === 'editor' && <EditorPage bank={bank} onUpdateBank={handleUpdateBank} />}
      {view === 'review' && (
        <ReviewPage bank={bank} gameState={gameState} onNavigate={navigate} />
      )}
      {view === 'help' && <HelpPage />}
    </>
  );
}

export default App;

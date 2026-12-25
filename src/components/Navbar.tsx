import { BookOpen, ClipboardList, HelpCircle, MonitorPlay, Settings, Smartphone, Trophy } from 'lucide-react';
import type { AppViewMode } from '../types/feud';

interface NavbarProps {
  currentView: AppViewMode;
  onNavigate: (view: AppViewMode) => void;
}

export function Navbar({ currentView, onNavigate }: NavbarProps) {
  return (
    <header className="app-nav">
      <div className="app-nav-brand">
        <Trophy size={22} />
        <span>FAMILY FEUD</span>
      </div>
      <nav className="app-nav-links" aria-label="Main navigation">
        <button
          className={`nav-btn ${currentView === 'setup' ? 'active' : ''}`}
          onClick={() => onNavigate('setup')}
        >
          <Settings size={16} />
          Setup
        </button>
        <button
          className={`nav-btn ${currentView === 'editor' ? 'active' : ''}`}
          onClick={() => onNavigate('editor')}
        >
          <ClipboardList size={16} />
          Question Bank
        </button>
        <button
          className={`nav-btn ${currentView === 'review' ? 'active' : ''}`}
          onClick={() => onNavigate('review')}
        >
          <BookOpen size={16} />
          Review
        </button>
        <button
          className={`nav-btn ${currentView === 'help' ? 'active' : ''}`}
          onClick={() => onNavigate('help')}
        >
          <HelpCircle size={16} />
          Help &amp; Rules
        </button>
        <button
          className={`nav-btn ${currentView === 'host' ? 'active' : ''}`}
          onClick={() => onNavigate('host')}
          title="Host Phone Reference View (#host)"
        >
          <Smartphone size={16} />
          Host (`#host`)
        </button>
        <button
          className="nav-btn play-cta"
          onClick={() => onNavigate('public')}
        >
          <MonitorPlay size={16} />
          Play / Projector (`#public`)
        </button>
      </nav>
    </header>
  );
}

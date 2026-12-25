import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Database,
  MonitorPlay,
  QrCode,
  Shuffle,
  Users,
} from 'lucide-react';
import { QrSharePanel } from '../components/QrSharePanel';
import {
  POOL_COUNTS,
  generateQuestionsFromPool,
  validateBank,
  type QuestionPoolCategory,
} from '../data/defaultBank';
import type { AppViewMode, FeudBank, GameState } from '../types/feud';

interface SetupPageProps {
  bank: FeudBank;
  gameState: GameState;
  onUpdateBank: (next: FeudBank) => void;
  onUpdateTeams: (teamA: string, teamB: string) => void;
  onStartNewGame: () => void;
  onNavigate: (view: AppViewMode) => void;
}

export function SetupPage({
  bank,
  gameState,
  onUpdateBank,
  onUpdateTeams,
  onStartNewGame,
  onNavigate,
}: SetupPageProps) {
  const [teamA, setTeamA] = useState(gameState.teams[0].name);
  const [teamB, setTeamB] = useState(gameState.teams[1].name);
  const [poolCategory, setPoolCategory] = useState<QuestionPoolCategory>('sfw');
  const [poolCount, setPoolCount] = useState<number>(7);
  const [qrExpanded, setQrExpanded] = useState(false);

  const validation = useMemo(() => validateBank(bank), [bank]);

  const handleRoundsChange = (rounds: number) => {
    const clamped = Math.max(1, Math.min(10, rounds));
    const schedule: number[] = [];
    for (let i = 0; i < clamped; i++) {
      if (i < bank.config.multiplierSchedule.length) {
        schedule.push(bank.config.multiplierSchedule[i]);
      } else if (i === clamped - 1 && clamped >= 4) {
        schedule.push(3);
      } else if (i >= clamped - 2 && clamped >= 3) {
        schedule.push(2);
      } else {
        schedule.push(1);
      }
    }
    onUpdateBank({
      ...bank,
      config: { ...bank.config, rounds: clamped, multiplierSchedule: schedule },
    });
  };

  const handleMultiplierChange = (idx: number, val: number) => {
    const nextSchedule = [...bank.config.multiplierSchedule];
    nextSchedule[idx] = val;
    onUpdateBank({
      ...bank,
      config: { ...bank.config, multiplierSchedule: nextSchedule },
    });
  };

  const handlePopulateFromPool = () => {
    const maxAvail = POOL_COUNTS[poolCategory];
    const count = Math.max(bank.config.rounds, Math.min(maxAvail, poolCount));
    const { questions, order } = generateQuestionsFromPool(
      poolCategory,
      count,
      bank.config.rounds,
      bank.config.multiplierSchedule
    );
    onUpdateBank({
      ...bank,
      questions,
      order,
    });
  };

  return (
    <div className="page-container">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 20 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.85rem', color: 'var(--gold)' }}>Game Setup</h1>
          <p style={{ margin: '4px 0 0', color: 'var(--text-muted)' }}>
            Configure rounds, teams, populate questions, and share to the host phone (<code>#host</code>).
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button
            className="btn btn-green"
            disabled={!validation.valid}
            onClick={() => {
              onUpdateTeams(teamA.trim() || 'Team A', teamB.trim() || 'Team B');
              onStartNewGame();
              onNavigate('public');
            }}
          >
            <MonitorPlay size={16} />
            Start New Game (#public)
          </button>
          {gameState.phase !== 'waiting' && (
            <button
              className="btn btn-gold"
              onClick={() => {
                onUpdateTeams(teamA.trim() || 'Team A', teamB.trim() || 'Team B');
                onNavigate('public');
              }}
            >
              Resume Play / Projector
            </button>
          )}
        </div>
      </div>

      {!validation.valid ? (
        <div className="card" style={{ borderColor: 'var(--red)', background: 'rgba(239,68,68,0.08)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#f87171', fontWeight: 700, marginBottom: 8 }}>
            <AlertTriangle size={18} />
            Question Bank Validation Issues ({validation.errors.length})
          </div>
          <ul style={{ margin: 0, paddingLeft: 20, color: '#fecaca', fontSize: '0.9rem' }}>
            {validation.errors.slice(0, 5).map((err, i) => (
              <li key={i}>{err}</li>
            ))}
          </ul>
          <button
            className="btn btn-sm btn-ghost"
            style={{ marginTop: 10 }}
            onClick={() => onNavigate('editor')}
          >
            Fix in Question Bank Editor
          </button>
        </div>
      ) : (
        <div className="card" style={{ borderColor: 'rgba(34,197,94,0.4)', background: 'rgba(34,197,94,0.08)', padding: '12px 18px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#4ade80', fontWeight: 600 }}>
            <CheckCircle2 size={18} />
            Bank Ready: {bank.questions.length} main questions (3+ answers each)
            {bank.config.includeFastMoney ? ` + ${bank.fastMoneyQuestions.length} Fast Money questions` : ''}
          </div>
        </div>
      )}

      <div className="grid-2">
        {/* Teams */}
        <div className="card">
          <h2 className="card-title">
            <Users size={18} />
            Teams
          </h2>
          <div style={{ display: 'grid', gap: 12 }}>
            <label style={{ display: 'grid', gap: 4 }}>
              <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Team A Name</span>
              <input
                value={teamA}
                onChange={(e) => {
                  setTeamA(e.target.value);
                  onUpdateTeams(e.target.value, teamB);
                }}
                placeholder="Team A"
              />
            </label>
            <label style={{ display: 'grid', gap: 4 }}>
              <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Team B Name</span>
              <input
                value={teamB}
                onChange={(e) => {
                  setTeamB(e.target.value);
                  onUpdateTeams(teamA, e.target.value);
                }}
                placeholder="Team B"
              />
            </label>
          </div>
        </div>

        {/* Round & Board Settings */}
        <div className="card">
          <h2 className="card-title">Round &amp; Board Settings</h2>
          <div style={{ display: 'grid', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontWeight: 600 }}>Number of Rounds</div>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Recommended: 4 (1x, 1x, 2x, 3x)</div>
              </div>
              <input
                type="number"
                min={1}
                max={10}
                value={bank.config.rounds}
                onChange={(e) => handleRoundsChange(Number(e.target.value) || 4)}
                style={{ width: 80, textAlign: 'center' }}
              />
            </div>

            <div>
              <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: 6 }}>
                Round Multipliers
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {Array.from({ length: bank.config.rounds }).map((_, idx) => (
                  <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: 4, background: '#121324', padding: '4px 8px', borderRadius: 8 }}>
                    <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>R{idx + 1}:</span>
                    <select
                      value={bank.config.multiplierSchedule[idx] ?? 1}
                      onChange={(e) => handleMultiplierChange(idx, Number(e.target.value))}
                      style={{ padding: '4px 6px', fontSize: '0.85rem' }}
                    >
                      <option value={1}>1x</option>
                      <option value={2}>2x</option>
                      <option value={3}>3x</option>
                    </select>
                  </div>
                ))}
              </div>
            </div>

            <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}>
              <div>
                <div style={{ fontWeight: 600 }}>Include Fast Money Bonus Round</div>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>5 questions · 20s + 25s · 200 pt target</div>
              </div>
              <input
                type="checkbox"
                checked={bank.config.includeFastMoney}
                onChange={(e) =>
                  onUpdateBank({
                    ...bank,
                    config: { ...bank.config, includeFastMoney: e.target.checked },
                  })
                }
                style={{ width: 20, height: 20 }}
              />
            </label>
          </div>
        </div>
      </div>

      {/* Populate Questions from Built-in Pools */}
      <div className="card">
        <h2 className="card-title">
          <Database size={18} />
          Load Questions from Pool
        </h2>
        <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', margin: '0 0 12px' }}>
          Populate a random set of questions from the built-in SFW ({POOL_COUNTS.sfw}) and Adult ({POOL_COUNTS.adult}) libraries.
        </p>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {(
              [
                { id: 'sfw', label: `SFW (${POOL_COUNTS.sfw})` },
                { id: 'mixed', label: `Mixed (${POOL_COUNTS.mixed})` },
                { id: 'adult', label: `Adult Only (${POOL_COUNTS.adult})` },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                className={`btn btn-sm ${poolCategory === opt.id ? 'btn-gold' : 'btn-ghost'}`}
                onClick={() => {
                  setPoolCategory(opt.id);
                  if (poolCount > POOL_COUNTS[opt.id]) {
                    setPoolCount(POOL_COUNTS[opt.id]);
                  }
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>How many:</span>
              <input
                type="number"
                min={bank.config.rounds}
                max={POOL_COUNTS[poolCategory]}
                value={poolCount}
                onChange={(e) => setPoolCount(Number(e.target.value) || bank.config.rounds)}
                style={{ width: 84, textAlign: 'center' }}
              />
            </label>
            <button className="btn btn-gold" onClick={handlePopulateFromPool}>
              <Shuffle size={15} />
              Populate Questions
            </button>
          </div>
        </div>
      </div>

      {/* Collapsible Host Phone QR Setup (Collapsed by Default) */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <button
            className="btn btn-ghost"
            onClick={() => setQrExpanded((v) => !v)}
            aria-expanded={qrExpanded}
          >
            {qrExpanded ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
            <QrCode size={18} color="var(--gold)" />
            Host Phone QR Codes (<code>#host</code> Link &amp; Question Chunks)
          </button>
          <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
            {qrExpanded ? 'Click to collapse' : 'Click to show QR codes'}
          </span>
        </div>

        {qrExpanded && (
          <div style={{ marginTop: 16 }}>
            <QrSharePanel bank={bank} />
          </div>
        )}
      </div>
    </div>
  );
}

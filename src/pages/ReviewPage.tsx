import { CheckCircle2, Edit3, ShieldAlert, SkipForward } from 'lucide-react';
import type { AppViewMode, FeudBank, GameState } from '../types/feud';
import { getOrderedQuestions } from '../utils/storage';

interface ReviewPageProps {
  bank: FeudBank;
  gameState: GameState;
  onNavigate: (view: AppViewMode) => void;
}

export function ReviewPage({ bank, gameState, onNavigate }: ReviewPageProps) {
  const ordered = getOrderedQuestions(bank);

  const getTeamName = (id: 'A' | 'B' | null | undefined) => {
    if (!id) return 'None';
    return gameState.teams.find((t) => t.id === id)?.name ?? `Team ${id}`;
  };

  return (
    <div className="page-container">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 18 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.85rem', color: 'var(--gold)' }}>Game Review</h1>
          <p style={{ margin: '4px 0 0', color: 'var(--text-muted)' }}>
            Inspect question outcomes, revealed answers, and point awards from the current or last game.
          </p>
        </div>
        <button className="btn btn-ghost" onClick={() => onNavigate('editor')}>
          <Edit3 size={16} />
          Open Question Editor
        </button>
      </div>

      <div className="card" style={{ display: 'flex', justifyContent: 'space-around', textAlign: 'center', flexWrap: 'wrap', gap: 16 }}>
        <div>
          <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>{gameState.teams[0].name}</div>
          <div style={{ fontSize: '2rem', fontWeight: 900, color: 'var(--gold)' }}>{gameState.teams[0].score}</div>
        </div>
        <div>
          <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>{gameState.teams[1].name}</div>
          <div style={{ fontSize: '2rem', fontWeight: 900, color: 'var(--gold)' }}>{gameState.teams[1].score}</div>
        </div>
      </div>

      {ordered.map((q, idx) => {
        const record = gameState.reviewLog[q.id];
        const status = record?.status ?? 'unused';
        const revealedIds = record?.revealedAnswerIds ?? [];

        return (
          <div key={q.id} className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap', marginBottom: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span className="badge badge-gold">Q{idx + 1} · {q.multiplier}x</span>
                {status === 'completed' && (
                  <span className="badge badge-green">
                    <CheckCircle2 size={12} /> Completed · {getTeamName(record?.winningTeam)} (+{record?.pointsAwarded ?? 0})
                  </span>
                )}
                {status === 'stolen' && (
                  <span className="badge badge-gold">
                    <ShieldAlert size={12} /> Stolen · {getTeamName(record?.winningTeam)} (+{record?.pointsAwarded ?? 0})
                  </span>
                )}
                {status === 'abandoned' && (
                  <span className="badge badge-red">
                    <SkipForward size={12} /> Abandoned / Skipped
                  </span>
                )}
                {status === 'unused' && <span className="badge badge-muted">Unused</span>}
              </div>
              <button className="btn btn-sm btn-ghost" onClick={() => onNavigate('editor')}>
                <Edit3 size={14} />
                Edit
              </button>
            </div>

            <div style={{ fontWeight: 700, fontSize: '1.05rem', marginBottom: 10 }}>{q.question}</div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: 8 }}>
              {[...q.answers]
                .sort((a, b) => b.points - a.points)
                .map((ans) => {
                  const wasRevealed = revealedIds.includes(ans.id);
                  return (
                    <div
                      key={ans.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        padding: '8px 12px',
                        borderRadius: 8,
                        background: wasRevealed ? 'rgba(34,197,94,0.12)' : 'rgba(255,255,255,0.04)',
                        border: `1px solid ${wasRevealed ? 'rgba(34,197,94,0.4)' : 'var(--border)'}`,
                      }}
                    >
                      <span style={{ fontWeight: wasRevealed ? 700 : 400 }}>{ans.text}</span>
                      <span style={{ color: 'var(--gold)', fontWeight: 800 }}>{ans.points}</span>
                    </div>
                  );
                })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  FastForward,
  Minus,
  Pause,
  Play,
  Plus,
  QrCode,
  RotateCcw,
  ShieldAlert,
  SkipForward,
  Trophy,
  Volume2,
  VolumeX,
  X,
  XOctagon,
  Zap,
} from 'lucide-react';
import { QrSharePanel } from '../components/QrSharePanel';
import type { AppViewMode, FeudBank, GameState } from '../types/feud';
import { soundEngine } from '../utils/sounds';
import {
  createInitialFastMoneyState,
  getMultiplierForRound,
  getOrderedQuestions,
} from '../utils/storage';

interface PublicPageProps {
  bank: FeudBank;
  gameState: GameState;
  onUpdateState: (updater: (prev: GameState) => GameState) => void;
  onNavigate: (view: AppViewMode) => void;
}

export function PublicPage({ bank, gameState, onUpdateState, onNavigate }: PublicPageProps) {
  const [showStrikeFlash, setShowStrikeFlash] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);
  const lastStrikeSeenRef = useRef<number | null>(gameState.lastStrikeAt ?? null);

  const orderedQuestions = useMemo(() => getOrderedQuestions(bank), [bank]);

  const currentQuestion = useMemo(() => {
    if (!gameState.currentQuestionId) return null;
    return bank.questions.find((q) => q.id === gameState.currentQuestionId) ?? null;
  }, [bank.questions, gameState.currentQuestionId]);

  const sortedAnswers = useMemo(() => {
    if (!currentQuestion) return [];
    return [...currentQuestion.answers].sort((a, b) => b.points - a.points);
  }, [currentQuestion]);

  const multiplier = currentQuestion
    ? currentQuestion.multiplier
    : getMultiplierForRound(bank, gameState.currentRound);

  const boardPoints = useMemo(() => {
    const sum = sortedAnswers.reduce(
      (acc, ans) => (gameState.revealedAnswerIds.includes(ans.id) ? acc + ans.points : acc),
      0
    );
    return sum * multiplier;
  }, [sortedAnswers, gameState.revealedAnswerIds, multiplier]);

  // Sync mute state
  useEffect(() => {
    soundEngine.setMuted(gameState.muted);
  }, [gameState.muted]);

  // Trigger dramatic strike overlay flash when lastStrikeAt changes
  useEffect(() => {
    if (gameState.lastStrikeAt && gameState.lastStrikeAt !== lastStrikeSeenRef.current) {
      lastStrikeSeenRef.current = gameState.lastStrikeAt;
      setShowStrikeFlash(true);
      const t = window.setTimeout(() => setShowStrikeFlash(false), 950);
      return () => window.clearTimeout(t);
    }
  }, [gameState.lastStrikeAt]);

  // Fast Money countdown timer
  useEffect(() => {
    if (gameState.phase !== 'fast-money' || !gameState.fastMoney.timerRunning) return;
    const id = window.setInterval(() => {
      onUpdateState((prev) => {
        if (prev.phase !== 'fast-money' || !prev.fastMoney.timerRunning) return prev;
        const nextTime = prev.fastMoney.timeLeft - 1;
        if (nextTime <= 0) {
          soundEngine.playTimeUp();
          return {
            ...prev,
            fastMoney: { ...prev.fastMoney, timeLeft: 0, timerRunning: false },
            updatedAt: Date.now(),
          };
        }
        if (nextTime <= 5) {
          soundEngine.playTick();
        }
        return {
          ...prev,
          fastMoney: { ...prev.fastMoney, timeLeft: nextTime },
          updatedAt: Date.now(),
        };
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [gameState.phase, gameState.fastMoney.timerRunning, onUpdateState]);

  const drawQuestionAtIndex = (idx: number) => {
    const q = orderedQuestions[idx];
    if (!q) return;
    onUpdateState((prev) => ({
      ...prev,
      phase: 'face-off',
      currentQuestionIndex: idx,
      currentQuestionId: q.id,
      revealedAnswerIds: [],
      strikes: 0,
      controlTeam: null,
      lastStrikeAt: null,
      lastOutcome: null,
      updatedAt: Date.now(),
    }));
  };

  const handleRevealSlot = (ansId: string) => {
    if (gameState.revealedAnswerIds.includes(ansId)) return;
    soundEngine.playRevealDing();
    onUpdateState((prev) => {
      const nextRevealed = [...prev.revealedAnswerIds, ansId];
      const nextLog = { ...prev.reviewLog };
      if (prev.currentQuestionId && nextLog[prev.currentQuestionId]) {
        nextLog[prev.currentQuestionId] = {
          ...nextLog[prev.currentQuestionId],
          revealedAnswerIds: nextRevealed,
        };
      }
      return {
        ...prev,
        revealedAnswerIds: nextRevealed,
        reviewLog: nextLog,
        updatedAt: Date.now(),
      };
    });
  };

  const handleStrike = () => {
    soundEngine.playStrikeBuzzer();
    onUpdateState((prev) => {
      const nextStrikes = Math.min(3, prev.strikes + 1);
      return {
        ...prev,
        strikes: nextStrikes,
        phase: nextStrikes >= 3 ? 'steal' : prev.phase,
        lastStrikeAt: Date.now(),
        updatedAt: Date.now(),
      };
    });
  };

  const handleSetControlTeam = (teamId: 'A' | 'B') => {
    onUpdateState((prev) => ({
      ...prev,
      phase: 'playing',
      controlTeam: teamId,
      strikes: 0,
      updatedAt: Date.now(),
    }));
  };

  const finalizeQuestion = (
    winningTeam: 'A' | 'B' | null,
    stolen: boolean,
    status: 'completed' | 'stolen' | 'abandoned'
  ) => {
    onUpdateState((prev) => {
      const nextTeams = prev.teams.map((t) =>
        t.id === winningTeam ? { ...t, score: t.score + boardPoints } : t
      ) as GameState['teams'];

      const nextLog = { ...prev.reviewLog };
      if (currentQuestion) {
        nextLog[currentQuestion.id] = {
          questionId: currentQuestion.id,
          questionText: currentQuestion.question,
          multiplier,
          roundNumber: prev.currentRound,
          status,
          winningTeam,
          pointsAwarded: winningTeam ? boardPoints : 0,
          revealedAnswerIds: prev.revealedAnswerIds,
        };
      }

      return {
        ...prev,
        phase: 'question-ended',
        teams: nextTeams,
        lastOutcome: {
          winningTeam,
          points: winningTeam ? boardPoints : 0,
          stolen,
        },
        reviewLog: nextLog,
        updatedAt: Date.now(),
      };
    });
  };

  const handleStealSuccess = () => {
    if (!gameState.controlTeam) return;
    const opponent: 'A' | 'B' = gameState.controlTeam === 'A' ? 'B' : 'A';
    soundEngine.playStealSuccess();
    finalizeQuestion(opponent, true, 'stolen');
  };

  const handleStealFailed = () => {
    if (!gameState.controlTeam) return;
    soundEngine.playStealFailure();
    finalizeQuestion(gameState.controlTeam, false, 'completed');
  };

  const handleAdvanceRound = (nextRound: number) => {
    const clamped = Math.max(1, Math.min(bank.config.rounds, nextRound));
    const nextMult = getMultiplierForRound(bank, clamped);
    if (nextMult > 1) {
      soundEngine.playRoundTransition();
    }
    onUpdateState((prev) => ({
      ...prev,
      currentRound: clamped,
      updatedAt: Date.now(),
    }));
  };

  const handleAdjustScore = (teamId: 'A' | 'B', delta: number) => {
    onUpdateState((prev) => ({
      ...prev,
      teams: prev.teams.map((t) =>
        t.id === teamId ? { ...t, score: Math.max(0, t.score + delta) } : t
      ) as GameState['teams'],
      updatedAt: Date.now(),
    }));
  };

  const handleStartFastMoney = () => {
    const leadingTeam: 'A' | 'B' =
      gameState.teams[0].score >= gameState.teams[1].score ? 'A' : 'B';
    onUpdateState((prev) => ({
      ...prev,
      phase: 'fast-money',
      fastMoney: {
        ...createInitialFastMoneyState(bank),
        activeTeam: leadingTeam,
      },
      updatedAt: Date.now(),
    }));
  };

  const handleAwardFastMoney = (teamId: 'A' | 'B', points: number) => {
    onUpdateState((prev) => {
      const previousTeam = prev.fastMoney.awardedTeam ?? null;
      const previousPoints = prev.fastMoney.awardedPoints ?? 0;

      const teams = prev.teams.map((team) => {
        let score = team.score;
        if (previousTeam === team.id) score -= previousPoints;
        if (teamId === team.id) score += points;
        return { ...team, score: Math.max(0, score) };
      }) as GameState['teams'];

      return {
        ...prev,
        teams,
        fastMoney: {
          ...prev.fastMoney,
          awardedTeam: teamId,
          awardedPoints: points,
        },
        updatedAt: Date.now(),
      };
    });
  };

  const handleUndoFastMoneyAward = () => {
    onUpdateState((prev) => {
      const previousTeam = prev.fastMoney.awardedTeam ?? null;
      const previousPoints = prev.fastMoney.awardedPoints ?? 0;
      if (!previousTeam || previousPoints <= 0) return prev;

      const teams = prev.teams.map((team) =>
        team.id === previousTeam
          ? { ...team, score: Math.max(0, team.score - previousPoints) }
          : team
      ) as GameState['teams'];

      return {
        ...prev,
        teams,
        fastMoney: {
          ...prev.fastMoney,
          awardedTeam: null,
          awardedPoints: 0,
        },
        updatedAt: Date.now(),
      };
    });
  };

  const handleEndGame = () => {
    soundEngine.playWinner();
    onUpdateState((prev) => ({
      ...prev,
      phase: 'game-ended',
      updatedAt: Date.now(),
    }));
  };

  const [teamA, teamB] = gameState.teams;
  const fmQuestions = bank.fastMoneyQuestions.slice(0, 5);
  const activeFastMoneyIndex = Math.min(
    Math.max(gameState.fastMoney.activeQuestionIndex ?? 0, 0),
    Math.max(fmQuestions.length - 1, 0)
  );
  const fmTotalPoints =
    gameState.fastMoney.memberAEntries.reduce((s, e) => s + (e.points || 0), 0) +
    gameState.fastMoney.memberBEntries.reduce((s, e) => s + (e.points || 0), 0);

  return (
    <div className="public-screen">
      {/* Dramatic Strike Overlay */}
      {showStrikeFlash && (
        <div className="strike-overlay-flash" aria-hidden="true">
          {Array.from({ length: Math.max(1, gameState.strikes) }).map((_, i) => (
            <div key={i} className="strike-overlay-x">
              X
            </div>
          ))}
        </div>
      )}

      {/* Top Bar */}
      <div className="public-header" style={{ flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button className="btn btn-sm btn-ghost" onClick={() => onNavigate('setup')} title="Back to Setup">
            <ArrowLeft size={15} /> Setup
          </button>
          <Trophy size={24} color="var(--gold)" />
          <span style={{ fontWeight: 900, fontSize: '1.2rem', color: 'var(--gold)', letterSpacing: 1 }}>
            FAMILY FEUD
          </span>
          <button
            className="btn btn-sm btn-ghost"
            onClick={() => onUpdateState((p) => ({ ...p, muted: !p.muted, updatedAt: Date.now() }))}
            title={gameState.muted ? 'Unmute sounds' : 'Mute sounds'}
          >
            {gameState.muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
          </button>
          <button
            className={`btn btn-sm ${showQrModal ? 'btn-gold' : 'btn-ghost'}`}
            onClick={() => setShowQrModal((v) => !v)}
            title="Show Host Link & Question Chunk QRs"
          >
            <QrCode size={15} /> Host QRs
          </button>
        </div>

        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          {gameState.phase === 'fast-money' ? (
            <span className="badge badge-green" style={{ fontSize: '0.9rem', padding: '6px 12px' }}>
              <Zap size={14} /> FAST MONEY
            </span>
          ) : (
            <>
              <button
                className="btn btn-sm btn-ghost"
                disabled={gameState.currentRound <= 1}
                onClick={() => handleAdvanceRound(gameState.currentRound - 1)}
              >
                -
              </button>
              <span className="badge badge-gold" style={{ fontSize: '0.9rem', padding: '6px 12px' }}>
                ROUND {gameState.currentRound} / {bank.config.rounds}
              </span>
              <button
                className="btn btn-sm btn-ghost"
                disabled={gameState.currentRound >= bank.config.rounds}
                onClick={() => handleAdvanceRound(gameState.currentRound + 1)}
              >
                +
              </button>
              {multiplier > 1 && (
                <span className="badge badge-red" style={{ fontSize: '0.9rem', padding: '6px 12px' }}>
                  {multiplier}X POINTS
                </span>
              )}
            </>
          )}

          {bank.config.includeFastMoney && gameState.phase !== 'fast-money' && (
            <button className="btn btn-sm btn-green" onClick={handleStartFastMoney}>
              <Zap size={14} /> Fast Money
            </button>
          )}
          <button className="btn btn-sm btn-red" onClick={handleEndGame}>
            <Trophy size={14} /> End Game
          </button>
        </div>
      </div>

      {/* Host QR Modal */}
      {showQrModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(6, 7, 20, 0.85)',
            zIndex: 60,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20,
            overflowY: 'auto',
          }}
        >
          <div className="card" style={{ maxWidth: 820, width: '100%', margin: 0 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h2 className="card-title" style={{ margin: 0 }}>
                <QrCode size={18} /> Host Phone Setup QRs
              </h2>
              <button className="btn btn-sm btn-ghost" onClick={() => setShowQrModal(false)}>
                <X size={16} /> Close
              </button>
            </div>
            <QrSharePanel bank={bank} compact />
          </div>
        </div>
      )}

      {/* Scoreboard */}
      <div className="public-scoreboard">
        {[teamA, teamB].map((team, idx) => (
          <div
            key={team.id}
            className={`team-score-box ${gameState.controlTeam === team.id ? 'in-control' : ''}`}
            style={{ order: idx === 0 ? 1 : 3 }}
          >
            <div className="team-score-name">
              {team.name} {gameState.controlTeam === team.id ? '★' : ''}
            </div>
            <div className="team-score-value">{team.score}</div>
            <div style={{ display: 'flex', justifyContent: 'center', gap: 6, marginTop: 6 }}>
              <button
                className="btn btn-sm btn-ghost"
                style={{ padding: '2px 8px', fontSize: '0.75rem' }}
                onClick={() => handleAdjustScore(team.id, -10)}
              >
                <Minus size={12} /> 10
              </button>
              <button
                className="btn btn-sm btn-ghost"
                style={{ padding: '2px 8px', fontSize: '0.75rem' }}
                onClick={() => handleAdjustScore(team.id, 10)}
              >
                <Plus size={12} /> 10
              </button>
            </div>
          </div>
        ))}

        <div className="board-pot-box" style={{ order: 2 }}>
          <div className="board-pot-label">Board Points</div>
          <div className="board-pot-value">{boardPoints}</div>
        </div>
      </div>

      {/* Main Board Phases */}
      {gameState.phase !== 'fast-money' && gameState.phase !== 'game-ended' && (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
          {/* Question Draw / Navigation Bar (no spoilers!) */}
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
            <select
              value={gameState.currentQuestionIndex}
              onChange={(e) => drawQuestionAtIndex(Number(e.target.value))}
              aria-label="Select question number"
            >
              {orderedQuestions.map((q, idx) => (
                <option key={q.id} value={idx}>
                  Question {idx + 1} of {orderedQuestions.length} ({q.multiplier}x)
                  {gameState.reviewLog[q.id] ? ` · ${gameState.reviewLog[q.id].status}` : ''}
                </option>
              ))}
            </select>
            <button
              className="btn btn-gold"
              onClick={() => {
                const nextIdx =
                  gameState.phase === 'waiting'
                    ? gameState.currentQuestionIndex
                    : Math.min(orderedQuestions.length - 1, gameState.currentQuestionIndex + 1);
                drawQuestionAtIndex(nextIdx);
              }}
            >
              <FastForward size={16} />
              {gameState.phase === 'waiting' ? 'Draw Question' : 'Next Question'}
            </button>
          </div>

          {gameState.phase === 'waiting' || !currentQuestion ? (
            <div className="public-question-banner" style={{ maxWidth: 680, margin: '24px auto' }}>
              Get Ready! Click &ldquo;Draw Question&rdquo; to begin.
            </div>
          ) : (
            <>
              {/* Phase Badges */}
              <div style={{ textAlign: 'center', marginBottom: 10 }}>
                {gameState.phase === 'face-off' && (
                  <span className="badge badge-gold" style={{ fontSize: '1rem', padding: '6px 16px' }}>
                    FACE-OFF — BUZZ IN!
                  </span>
                )}
                {gameState.phase === 'steal' && (
                  <span className="badge badge-red" style={{ fontSize: '1.05rem', padding: '8px 18px' }}>
                    STEAL OPPORTUNITY — {gameState.controlTeam === 'A' ? teamB.name : teamA.name}!
                  </span>
                )}
                {gameState.phase === 'question-ended' && gameState.lastOutcome && (
                  <span className="badge badge-green" style={{ fontSize: '1.05rem', padding: '8px 18px' }}>
                    {gameState.lastOutcome.winningTeam
                      ? `${gameState.lastOutcome.stolen ? 'STEAL! ' : ''}${
                          gameState.teams.find((t) => t.id === gameState.lastOutcome?.winningTeam)?.name
                        } WINS ${gameState.lastOutcome.points} POINTS!`
                      : 'QUESTION ENDED'}
                  </span>
                )}
              </div>

              <div className="public-question-banner">{currentQuestion.question}</div>

              {/* Clickable Answer Slots (No unrevealed text leaked!) */}
              <div className="answer-board-grid">
                {sortedAnswers.map((ans, idx) => {
                  const revealed = gameState.revealedAnswerIds.includes(ans.id);
                  return (
                    <button
                      key={ans.id}
                      type="button"
                      onClick={() => handleRevealSlot(ans.id)}
                      disabled={revealed}
                      className={`answer-slot ${revealed ? 'revealed' : ''}`}
                      style={{
                        width: '100%',
                        cursor: revealed ? 'default' : 'pointer',
                        opacity: 1,
                      }}
                      title={revealed ? undefined : `Click to reveal #${idx + 1}`}
                    >
                      {revealed ? (
                        <>
                          <span className="answer-slot-text">{ans.text}</span>
                          <span className="answer-slot-points">{ans.points}</span>
                        </>
                      ) : (
                        <div className="answer-slot-rank">{idx + 1}</div>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Strikes Row */}
              <div className="strikes-row" aria-label={`Strikes: ${gameState.strikes} of 3`}>
                {[1, 2, 3].map((num) => (
                  <div key={num} className={`strike-x ${gameState.strikes >= num ? 'active' : ''}`}>
                    X
                  </div>
                ))}
              </div>

              {/* Interactive Host Controls on Projector */}
              <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap', marginTop: 22 }}>
                {gameState.phase === 'face-off' && (
                  <>
                    <button className="btn btn-blue" onClick={() => handleSetControlTeam('A')}>
                      {teamA.name} Gains Control
                    </button>
                    <button className="btn btn-blue" onClick={() => handleSetControlTeam('B')}>
                      {teamB.name} Gains Control
                    </button>
                  </>
                )}

                {gameState.phase === 'playing' && (
                  <>
                    <button className="btn btn-red" onClick={handleStrike}>
                      <XOctagon size={18} />
                      Strike ({gameState.strikes}/3)
                    </button>
                    <button
                      className="btn btn-green"
                      onClick={() => finalizeQuestion(gameState.controlTeam, false, 'completed')}
                    >
                      <CheckCircle2 size={18} />
                      Award {boardPoints} pts to {gameState.controlTeam === 'A' ? teamA.name : teamB.name}
                    </button>
                    <button
                      className="btn btn-ghost"
                      onClick={() => finalizeQuestion(null, false, 'abandoned')}
                    >
                      <SkipForward size={16} /> Abandon
                    </button>
                  </>
                )}

                {gameState.phase === 'steal' && (
                  <>
                    <button className="btn btn-green" onClick={handleStealSuccess}>
                      Steal Success ({gameState.controlTeam === 'A' ? teamB.name : teamA.name} Takes All)
                    </button>
                    <button className="btn btn-red" onClick={handleStealFailed}>
                      Steal Failed ({gameState.controlTeam === 'A' ? teamA.name : teamB.name} Keeps)
                    </button>
                  </>
                )}

                {gameState.phase === 'question-ended' && (
                  <button
                    className="btn btn-gold"
                    onClick={() => {
                      if (gameState.currentQuestionIndex + 1 < orderedQuestions.length) {
                        drawQuestionAtIndex(gameState.currentQuestionIndex + 1);
                      } else if (bank.config.includeFastMoney) {
                        handleStartFastMoney();
                      } else {
                        handleEndGame();
                      }
                    }}
                  >
                    {gameState.currentQuestionIndex + 1 < orderedQuestions.length
                      ? 'Next Question'
                      : bank.config.includeFastMoney
                      ? 'Start Fast Money'
                      : 'Finish Game'}
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* Fast Money Playable Directly on #public */}
      {gameState.phase === 'fast-money' && (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', maxWidth: 1020, width: '100%', margin: '0 auto' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {(['setup', 'member-a', 'member-b', 'results'] as const).map((stg) => (
                <button
                  key={stg}
                  className={`btn btn-sm ${gameState.fastMoney.stage === stg ? 'btn-green' : 'btn-ghost'}`}
                  onClick={() =>
                    onUpdateState((p) => ({
                      ...p,
                      fastMoney: {
                        ...p.fastMoney,
                        stage: stg,
                        timerRunning: false,
                        activeQuestionIndex: 0,
                        timeLeft: stg === 'member-a' ? 20 : stg === 'member-b' ? 25 : p.fastMoney.timeLeft,
                      },
                      updatedAt: Date.now(),
                    }))
                  }
                >
                  {stg === 'setup'
                    ? '1. Setup'
                    : stg === 'member-a'
                    ? '2. Member A (20s)'
                    : stg === 'member-b'
                    ? '3. Member B (25s)'
                    : '4. Results'}
                </button>
              ))}
              <button
                className="btn btn-sm btn-ghost"
                onClick={() => onUpdateState((p) => ({ ...p, phase: 'waiting', updatedAt: Date.now() }))}
              >
                Back to Board
              </button>
            </div>

            <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
              <div style={{ background: '#090b26', border: '2px solid var(--green)', borderRadius: 12, padding: '6px 16px', textAlign: 'center' }}>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Timer</div>
                <div style={{ fontSize: '1.8rem', fontWeight: 900, color: gameState.fastMoney.timeLeft <= 5 ? 'var(--red)' : 'var(--green)' }}>
                  {gameState.fastMoney.timeLeft}s
                </div>
              </div>
              <div style={{ background: '#090b26', border: '2px solid var(--gold)', borderRadius: 12, padding: '6px 16px', textAlign: 'center' }}>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Total / 200</div>
                <div style={{ fontSize: '1.8rem', fontWeight: 900, color: fmTotalPoints >= 200 ? 'var(--green)' : 'var(--gold)' }}>
                  {fmTotalPoints}
                </div>
              </div>
            </div>
          </div>

          {gameState.fastMoney.stage === 'setup' && (
            <div className="card fm-card" style={{ maxWidth: 460, margin: '0 auto', width: '100%' }}>
              <h3 className="card-title fm-title">Fast Money Setup</h3>
              <div style={{ display: 'grid', gap: 12 }}>
                <label style={{ display: 'grid', gap: 4 }}>
                  <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Playing Team</span>
                  <select
                    value={gameState.fastMoney.activeTeam}
                    onChange={(e) =>
                      onUpdateState((p) => ({
                        ...p,
                        fastMoney: { ...p.fastMoney, activeTeam: e.target.value as 'A' | 'B' },
                        updatedAt: Date.now(),
                      }))
                    }
                  >
                    <option value="A">{teamA.name}</option>
                    <option value="B">{teamB.name}</option>
                  </select>
                </label>
                <label style={{ display: 'grid', gap: 4 }}>
                  <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Member A</span>
                  <input
                    value={gameState.fastMoney.memberAName}
                    onChange={(e) =>
                      onUpdateState((p) => ({
                        ...p,
                        fastMoney: { ...p.fastMoney, memberAName: e.target.value },
                        updatedAt: Date.now(),
                      }))
                    }
                  />
                </label>
                <label style={{ display: 'grid', gap: 4 }}>
                  <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Member B</span>
                  <input
                    value={gameState.fastMoney.memberBName}
                    onChange={(e) =>
                      onUpdateState((p) => ({
                        ...p,
                        fastMoney: { ...p.fastMoney, memberBName: e.target.value },
                        updatedAt: Date.now(),
                      }))
                    }
                  />
                </label>
              </div>
            </div>
          )}

          {(gameState.fastMoney.stage === 'member-a' || gameState.fastMoney.stage === 'member-b') && (
            <>
              <div style={{ display: 'flex', justifyContent: 'center', gap: 10, marginBottom: 14 }}>
                <button
                  className="btn btn-sm btn-green"
                  onClick={() =>
                    onUpdateState((p) => ({
                      ...p,
                      fastMoney: { ...p.fastMoney, timerRunning: !p.fastMoney.timerRunning },
                      updatedAt: Date.now(),
                    }))
                  }
                >
                  {gameState.fastMoney.timerRunning ? <Pause size={14} /> : <Play size={14} />}
                  {gameState.fastMoney.timerRunning ? 'Pause Timer' : 'Start Timer'}
                </button>
                <button
                  className="btn btn-sm btn-ghost"
                  onClick={() =>
                    onUpdateState((p) => ({
                      ...p,
                      fastMoney: {
                        ...p.fastMoney,
                        timerRunning: false,
                        timeLeft: p.fastMoney.stage === 'member-a' ? 20 : 25,
                      },
                      updatedAt: Date.now(),
                    }))
                  }
                >
                  <RotateCcw size={14} /> Reset Timer
                </button>
              </div>

              <div className="grid-2">
                {(['A', 'B'] as const).map((col) => {
                  const isColA = col === 'A';
                  const isEditingThisCol =
                    (isColA && gameState.fastMoney.stage === 'member-a') ||
                    (!isColA && gameState.fastMoney.stage === 'member-b');
                  const entries = isColA
                    ? gameState.fastMoney.memberAEntries
                    : gameState.fastMoney.memberBEntries;

                  return (
                    <div key={col} className="card fm-card" style={{ background: '#0d0f33' }}>
                      <h3 className="card-title fm-title">
                        {isColA ? gameState.fastMoney.memberAName : gameState.fastMoney.memberBName}
                      </h3>
                      <div style={{ display: 'grid', gap: 8 }}>
                        {!isEditingThisCol ? (() => {
                          const q = fmQuestions[activeFastMoneyIndex];
                          const entry = entries[activeFastMoneyIndex] ?? {
                            questionId: q?.id ?? '',
                            answerText: '',
                            points: 0,
                          };
                          if (!q) return null;
                          return (
                            <div
                              style={{
                                minHeight: 184,
                                display: 'flex',
                                flexDirection: 'column',
                                justifyContent: 'space-between',
                                padding: 18,
                                borderRadius: 12,
                                background: 'linear-gradient(135deg, #17205c, #11164a)',
                                border: '2px solid var(--gold)',
                                textAlign: 'center',
                              }}
                            >
                              <div style={{ color: 'var(--gold)', fontWeight: 900, fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                                Question {activeFastMoneyIndex + 1} of {fmQuestions.length}
                              </div>
                              <div style={{ fontSize: '1.55rem', fontWeight: 900, lineHeight: 1.25, margin: '12px 0' }}>
                                {q.question}
                              </div>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                                <span style={{ textAlign: 'left', fontWeight: 800, textTransform: 'uppercase', color: entry.answerText ? '#fff' : 'var(--text-muted)' }}>
                                  {entry.answerText || 'Waiting for answer'}
                                </span>
                                <span className="answer-slot-points" style={{ fontSize: '1.1rem', padding: '4px 12px' }}>
                                  {entry.points ?? 0}
                                </span>
                              </div>
                            </div>
                          );
                        })() : fmQuestions.map((q, idx) => {
                          const entry = entries[idx] ?? { questionId: q.id, answerText: '', points: 0 };
                          const memberAEntry = gameState.fastMoney.memberAEntries[idx];
                          const isDuplicate =
                            !isColA &&
                            entry.answerText.trim() !== '' &&
                            memberAEntry?.answerText.trim().toLowerCase() === entry.answerText.trim().toLowerCase();

                          return (
                            <div
                              key={q.id}
                              style={{
                                padding: '8px 10px',
                                borderRadius: 10,
                                background: '#13184a',
                                border: `2px solid ${
                                  idx === activeFastMoneyIndex
                                    ? 'var(--gold)'
                                    : isDuplicate
                                      ? 'var(--red)'
                                      : 'rgba(34,197,94,0.35)'
                                }`,
                              }}
                            >
                              {isEditingThisCol ? (
                                <div style={{ display: 'grid', gap: 6 }}>
                                  <div style={{ color: idx === activeFastMoneyIndex ? 'var(--gold)' : 'var(--text-muted)', fontWeight: 800, fontSize: '0.78rem' }}>
                                    #{idx + 1} — {q.question}
                                  </div>
                                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                                    <input
                                      value={entry.answerText}
                                      placeholder={`Answer #${idx + 1}`}
                                      style={{ flex: 1, padding: '6px 8px' }}
                                      onFocus={() =>
                                        onUpdateState((p) => ({
                                          ...p,
                                          fastMoney: { ...p.fastMoney, activeQuestionIndex: idx },
                                          updatedAt: Date.now(),
                                        }))
                                      }
                                      onChange={(e) => {
                                      const val = e.target.value;
                                      onUpdateState((p) => {
                                        const list = isColA
                                          ? [...p.fastMoney.memberAEntries]
                                          : [...p.fastMoney.memberBEntries];
                                        list[idx] = { ...list[idx], questionId: q.id, answerText: val };
                                        return {
                                          ...p,
                                          fastMoney: {
                                            ...p.fastMoney,
                                            activeQuestionIndex: idx,
                                            memberAEntries: isColA ? list : p.fastMoney.memberAEntries,
                                            memberBEntries: !isColA ? list : p.fastMoney.memberBEntries,
                                          },
                                          updatedAt: Date.now(),
                                        };
                                      });
                                    }}
                                    />
                                    <input
                                      type="number"
                                      min={0}
                                      max={100}
                                      value={entry.points}
                                      style={{ width: 64, textAlign: 'center', padding: '6px 4px' }}
                                      onFocus={() =>
                                        onUpdateState((p) => ({
                                          ...p,
                                          fastMoney: { ...p.fastMoney, activeQuestionIndex: idx },
                                          updatedAt: Date.now(),
                                        }))
                                      }
                                      onChange={(e) => {
                                        const pts = Number(e.target.value) || 0;
                                        onUpdateState((p) => {
                                          const list = isColA
                                            ? [...p.fastMoney.memberAEntries]
                                            : [...p.fastMoney.memberBEntries];
                                          list[idx] = { ...list[idx], questionId: q.id, points: pts };
                                          return {
                                            ...p,
                                            fastMoney: {
                                              ...p.fastMoney,
                                              activeQuestionIndex: idx,
                                              memberAEntries: isColA ? list : p.fastMoney.memberAEntries,
                                              memberBEntries: !isColA ? list : p.fastMoney.memberBEntries,
                                            },
                                            updatedAt: Date.now(),
                                          };
                                        });
                                      }}
                                    />
                                    {isDuplicate && (
                                      <span className="badge badge-red" title="Duplicate answer">
                                        <ShieldAlert size={12} />
                                      </span>
                                    )}
                                  </div>
                                </div>
                              ) : (
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                  <span style={{ fontWeight: 700, textTransform: 'uppercase' }}>
                                    {entry.answerText || `Question ${idx + 1}`}
                                  </span>
                                  <span className="answer-slot-points" style={{ fontSize: '1rem', padding: '3px 10px' }}>
                                    {entry.points ?? 0}
                                  </span>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {gameState.fastMoney.stage === 'results' && (
            <div className="card fm-card" style={{ textAlign: 'center', padding: 28 }}>
              <div style={{ fontSize: '2.4rem', fontWeight: 900, color: fmTotalPoints >= 200 ? 'var(--green)' : 'var(--gold)', marginBottom: 12 }}>
                {fmTotalPoints} POINTS {fmTotalPoints >= 200 ? '— 200+ REACHED! WINNER!' : '— Short of 200'}
              </div>
              <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
                {gameState.fastMoney.awardedTeam ? (
                  <>
                    <button
                      className="btn btn-green"
                      disabled
                    >
                      {(gameState.fastMoney.awardedPoints ?? 0)} Points Awarded to{' '}
                      {gameState.fastMoney.awardedTeam === 'A' ? teamA.name : teamB.name}
                    </button>
                    <button className="btn btn-ghost" onClick={handleUndoFastMoneyAward}>
                      Undo Award
                    </button>
                  </>
                ) : (
                  <button
                    className="btn btn-green"
                    onClick={() =>
                      handleAwardFastMoney(gameState.fastMoney.activeTeam, fmTotalPoints)
                    }
                  >
                    Award {fmTotalPoints} Points to{' '}
                    {gameState.fastMoney.activeTeam === 'A' ? teamA.name : teamB.name}
                  </button>
                )}
                <button className="btn btn-gold" onClick={handleEndGame}>
                  Finish Game
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Game Ended */}
      {gameState.phase === 'game-ended' && (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', textAlign: 'center' }}>
          <Trophy size={72} color="var(--gold)" style={{ marginBottom: 16 }} />
          <h1 style={{ fontSize: '3rem', color: 'var(--gold)', margin: '0 0 12px' }}>
            {teamA.score === teamB.score
              ? "IT'S A TIE!"
              : `${teamA.score > teamB.score ? teamA.name : teamB.name} WINS!`}
          </h1>
          <p style={{ fontSize: '1.4rem', color: '#e2e8f0', marginBottom: 24 }}>
            Final Score: {teamA.name} {teamA.score} — {teamB.score} {teamB.name}
          </p>
          <div style={{ display: 'flex', gap: 12 }}>
            <button className="btn btn-gold" onClick={() => onNavigate('review')}>
              View Game Review
            </button>
            <button className="btn btn-ghost" onClick={() => onNavigate('setup')}>
              Back to Setup
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

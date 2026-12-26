import { createDefaultBank } from '../data/defaultBank';
import type {
  FastMoneyState,
  FeudBank,
  FeudQuestion,
  GameState,
  PhoneProgress,
  PublicAnswerSlot,
  PublicGameState,
} from '../types/feud';

const BANK_STORAGE_KEY = 'feud_bank_v1';
const GAME_STATE_STORAGE_KEY = 'feud_game_state_v1';
const PUBLIC_STATE_MIRROR_KEY = 'feud_public_mirror_v1';
const PHONE_PROGRESS_KEY = 'feud_phone_progress_v1';
const PHONE_BANK_CACHE_KEY = 'feud_phone_bank_cache_v1';
export const BROADCAST_CHANNEL_NAME = 'family-feud-sync';

export function loadBank(): FeudBank {
  try {
    const raw = localStorage.getItem(BANK_STORAGE_KEY);
    if (!raw) return createDefaultBank();
    const parsed = JSON.parse(raw) as FeudBank;
    if (!parsed || !Array.isArray(parsed.questions) || !parsed.config) {
      return createDefaultBank();
    }
    if (!Array.isArray(parsed.order) || parsed.order.length === 0) {
      parsed.order = parsed.questions.map((q) => q.id);
    }
    return parsed;
  } catch {
    return createDefaultBank();
  }
}

export function saveBank(bank: FeudBank): void {
  try {
    localStorage.setItem(BANK_STORAGE_KEY, JSON.stringify(bank));
  } catch {
    // ignore quota errors
  }
}

export function createInitialFastMoneyState(bank: FeudBank): FastMoneyState {
  const fmQuestions = bank.fastMoneyQuestions.slice(0, 5);
  return {
    activeTeam: 'A',
    memberAName: 'Player 1',
    memberBName: 'Player 2',
    stage: 'setup',
    activeQuestionIndex: 0,
    awardedTeam: null,
    awardedPoints: 0,
    timeLeft: 20,
    timerRunning: false,
    memberAEntries: fmQuestions.map((q) => ({
      questionId: q.id,
      answerText: '',
      points: 0,
      matchedAnswerId: null,
    })),
    memberBEntries: fmQuestions.map((q) => ({
      questionId: q.id,
      answerText: '',
      points: 0,
      matchedAnswerId: null,
      duplicateWarning: false,
    })),
    revealIndexA: 0,
    revealIndexB: 0,
  };
}

export function createInitialGameState(
  bank: FeudBank,
  teamAName = 'Team A',
  teamBName = 'Team B'
): GameState {
  return {
    phase: 'waiting',
    currentRound: 1,
    currentQuestionIndex: 0,
    currentQuestionId: null,
    revealedAnswerIds: [],
    strikes: 0,
    controlTeam: null,
    teams: [
      { id: 'A', name: teamAName, score: 0 },
      { id: 'B', name: teamBName, score: 0 },
    ],
    lastStrikeAt: null,
    lastOutcome: null,
    reviewLog: {},
    fastMoney: createInitialFastMoneyState(bank),
    muted: false,
    updatedAt: Date.now(),
  };
}

export function loadGameState(bank: FeudBank): GameState {
  try {
    const raw = localStorage.getItem(GAME_STATE_STORAGE_KEY);
    if (!raw) return createInitialGameState(bank);
    const parsed = JSON.parse(raw) as GameState;
    if (!parsed || !Array.isArray(parsed.teams) || parsed.teams.length !== 2) {
      return createInitialGameState(bank);
    }
    return parsed;
  } catch {
    return createInitialGameState(bank);
  }
}

export function saveGameState(state: GameState): void {
  try {
    localStorage.setItem(GAME_STATE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
}

export function getOrderedQuestions(bank: FeudBank): FeudQuestion[] {
  const byId = new Map(bank.questions.map((q) => [q.id, q]));
  const ordered: FeudQuestion[] = [];
  for (const id of bank.order) {
    const q = byId.get(id);
    if (q) ordered.push(q);
  }
  for (const q of bank.questions) {
    if (!bank.order.includes(q.id)) {
      ordered.push(q);
    }
  }
  return ordered;
}

export function getMultiplierForRound(bank: FeudBank, round: number): 1 | 2 | 3 {
  const schedule = bank.config.multiplierSchedule;
  const val = schedule[round - 1] ?? schedule[schedule.length - 1] ?? 1;
  if (val >= 3) return 3;
  if (val === 2) return 2;
  return 1;
}

/**
 * Produces a strictly sanitized PublicGameState for the projector window.
 * Unrevealed answers have text: null and points: null.
 */
export function toPublicGameState(state: GameState, bank: FeudBank): PublicGameState {
  const currentQuestion = state.currentQuestionId
    ? bank.questions.find((q) => q.id === state.currentQuestionId) ?? null
    : null;

  const multiplier: 1 | 2 | 3 = currentQuestion
    ? currentQuestion.multiplier
    : getMultiplierForRound(bank, state.currentRound);

  const sortedAnswers = currentQuestion
    ? [...currentQuestion.answers].sort((a, b) => b.points - a.points)
    : [];

  const answerSlots: PublicAnswerSlot[] = sortedAnswers.map((ans, idx) => {
    const isRevealed = state.revealedAnswerIds.includes(ans.id);
    return {
      id: ans.id,
      rank: idx + 1,
      revealed: isRevealed,
      text: isRevealed ? ans.text : null,
      points: isRevealed ? ans.points : null,
    };
  });

  const revealedSum = sortedAnswers.reduce((acc, ans) => {
    return state.revealedAnswerIds.includes(ans.id) ? acc + ans.points : acc;
  }, 0);

  const fmQuestions = bank.fastMoneyQuestions.slice(0, 5);
  const fmTotal =
    state.fastMoney.memberAEntries
      .slice(0, state.fastMoney.revealIndexA)
      .reduce((s, e) => s + (e.points || 0), 0) +
    state.fastMoney.memberBEntries
      .slice(0, state.fastMoney.revealIndexB)
      .reduce((s, e) => s + (e.points || 0), 0);

  const activeTeamObj = state.teams.find((t) => t.id === state.fastMoney.activeTeam);

  return {
    phase: state.phase,
    currentRound: state.currentRound,
    totalRounds: bank.config.rounds,
    multiplier,
    questionText: currentQuestion ? currentQuestion.question : null,
    answerSlots,
    boardPoints: revealedSum * multiplier,
    strikes: state.strikes,
    controlTeam: state.controlTeam,
    teams: state.teams,
    lastStrikeAt: state.lastStrikeAt,
    lastOutcome: state.lastOutcome,
    fastMoney: {
      stage: state.fastMoney.stage,
      activeQuestionIndex: state.fastMoney.activeQuestionIndex ?? 0,
      activeTeamName: activeTeamObj?.name ?? 'Team A',
      memberAName: state.fastMoney.memberAName,
      memberBName: state.fastMoney.memberBName,
      timeLeft: state.fastMoney.timeLeft,
      timerRunning: state.fastMoney.timerRunning,
      questions: fmQuestions.map((q) => ({ id: q.id, text: q.question })),
      memberAEntries: state.fastMoney.memberAEntries.map((e, idx) => {
        const revealed = idx < state.fastMoney.revealIndexA;
        return {
          revealed,
          answerText: revealed ? e.answerText : null,
          points: revealed ? e.points : null,
        };
      }),
      memberBEntries: state.fastMoney.memberBEntries.map((e, idx) => {
        const revealed = idx < state.fastMoney.revealIndexB;
        return {
          revealed,
          answerText: revealed ? e.answerText : null,
          points: revealed ? e.points : null,
        };
      }),
      totalPoints: fmTotal,
    },
    updatedAt: state.updatedAt,
  };
}

export function broadcastPublicState(publicState: PublicGameState): void {
  try {
    localStorage.setItem(PUBLIC_STATE_MIRROR_KEY, JSON.stringify(publicState));
  } catch {
    // ignore
  }
  if (typeof BroadcastChannel !== 'undefined') {
    const ch = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
    ch.postMessage({ type: 'STATE_UPDATE', payload: publicState });
    ch.close();
  }
}

export function loadPublicMirrorState(): PublicGameState | null {
  try {
    const raw = localStorage.getItem(PUBLIC_STATE_MIRROR_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as PublicGameState;
  } catch {
    return null;
  }
}

// Phone-only local storage (never read by laptop, never written by laptop)
export function loadPhoneProgress(): PhoneProgress {
  try {
    const raw = localStorage.getItem(PHONE_PROGRESS_KEY);
    if (!raw) {
      return { doneQuestionIds: [], markedAnswerIdsByQuestion: {}, currentIndex: 0 };
    }
    const parsed = JSON.parse(raw) as PhoneProgress;
    return {
      doneQuestionIds: Array.isArray(parsed.doneQuestionIds) ? parsed.doneQuestionIds : [],
      markedAnswerIdsByQuestion: parsed.markedAnswerIdsByQuestion ?? {},
      currentIndex: typeof parsed.currentIndex === 'number' ? parsed.currentIndex : 0,
    };
  } catch {
    return { doneQuestionIds: [], markedAnswerIdsByQuestion: {}, currentIndex: 0 };
  }
}

export function savePhoneProgress(progress: PhoneProgress): void {
  try {
    localStorage.setItem(PHONE_PROGRESS_KEY, JSON.stringify(progress));
  } catch {
    // ignore
  }
}

export function resetPhoneProgress(): PhoneProgress {
  const empty: PhoneProgress = {
    doneQuestionIds: [],
    markedAnswerIdsByQuestion: {},
    currentIndex: 0,
  };
  savePhoneProgress(empty);
  return empty;
}

export function savePhoneBankCache(bank: FeudBank): void {
  try {
    localStorage.setItem(PHONE_BANK_CACHE_KEY, JSON.stringify(bank));
  } catch {
    // ignore
  }
}

export function loadPhoneBankCache(): FeudBank | null {
  try {
    const raw = localStorage.getItem(PHONE_BANK_CACHE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as FeudBank;
  } catch {
    return null;
  }
}

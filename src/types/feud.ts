export interface FeudAnswer {
  id: string;
  text: string;
  points: number;
  revealed?: boolean;
}

export interface FeudQuestion {
  id: string;
  question: string;
  answers: FeudAnswer[]; // sorted by points descending
  multiplier: 1 | 2 | 3;
  used?: boolean;
}

export interface FeudGameConfig {
  rounds: number; // recommended 4
  answersPerQuestion: number; // 4-6
  includeFastMoney: boolean;
  multiplierSchedule: number[]; // e.g., [1, 1, 2, 3]
}

export interface FeudBank {
  config: FeudGameConfig;
  questions: FeudQuestion[];
  order: string[]; // question IDs in fixed play order
  fastMoneyQuestions: FeudQuestion[]; // 5 questions
}

export interface TeamState {
  id: 'A' | 'B';
  name: string;
  score: number;
}

export type GamePhase =
  | 'waiting'
  | 'face-off'
  | 'playing'
  | 'steal'
  | 'question-ended'
  | 'fast-money'
  | 'game-ended';

export type QuestionOutcomeStatus = 'completed' | 'stolen' | 'abandoned' | 'unused';

export interface QuestionReviewRecord {
  questionId: string;
  questionText: string;
  multiplier: 1 | 2 | 3;
  roundNumber: number;
  status: QuestionOutcomeStatus;
  winningTeam?: 'A' | 'B' | null;
  pointsAwarded: number;
  revealedAnswerIds: string[];
}

export interface FastMoneyEntry {
  questionId: string;
  answerText: string;
  points: number;
  matchedAnswerId?: string | null;
  duplicateWarning?: boolean;
}

export interface FastMoneyState {
  activeTeam: 'A' | 'B';
  memberAName: string;
  memberBName: string;
  stage: 'setup' | 'member-a' | 'member-b' | 'results';
  activeQuestionIndex?: number;
  awardedTeam?: 'A' | 'B' | null;
  awardedPoints?: number;
  timeLeft: number; // 20s for A, 25s for B
  timerRunning: boolean;
  memberAEntries: FastMoneyEntry[];
  memberBEntries: FastMoneyEntry[];
  revealIndexA: number; // how many of A's entries are revealed on public screen
  revealIndexB: number; // how many of B's entries are revealed on public screen
}

export interface GameState {
  phase: GamePhase;
  currentRound: number; // 1-indexed
  currentQuestionIndex: number; // index into bank.order
  currentQuestionId: string | null;
  revealedAnswerIds: string[];
  strikes: number; // 0..3
  controlTeam: 'A' | 'B' | null;
  teams: [TeamState, TeamState];
  lastStrikeAt: number | null; // timestamp to trigger strike flash animation
  lastOutcome: {
    winningTeam: 'A' | 'B' | null;
    points: number;
    stolen: boolean;
  } | null;
  reviewLog: Record<string, QuestionReviewRecord>;
  fastMoney: FastMoneyState;
  muted: boolean;
  updatedAt: number;
}

/**
 * Sanitized state sent over BroadcastChannel to the Public Projector window.
 * Unrevealed answers have text: null and points: null so they NEVER exist in the public DOM/JS state.
 */
export interface PublicAnswerSlot {
  id: string;
  rank: number;
  revealed: boolean;
  text: string | null;
  points: number | null;
}

export interface PublicGameState {
  phase: GamePhase;
  currentRound: number;
  totalRounds: number;
  multiplier: 1 | 2 | 3;
  questionText: string | null;
  answerSlots: PublicAnswerSlot[];
  boardPoints: number; // sum of revealed points * multiplier
  strikes: number;
  controlTeam: 'A' | 'B' | null;
  teams: [TeamState, TeamState];
  lastStrikeAt: number | null;
  lastOutcome: GameState['lastOutcome'];
  fastMoney: {
    stage: FastMoneyState['stage'];
    activeQuestionIndex: number;
    activeTeamName: string;
    memberAName: string;
    memberBName: string;
    timeLeft: number;
    timerRunning: boolean;
    questions: { id: string; text: string }[];
    memberAEntries: { answerText: string | null; points: number | null; revealed: boolean }[];
    memberBEntries: { answerText: string | null; points: number | null; revealed: boolean }[];
    totalPoints: number;
  };
  updatedAt: number;
}

export interface PhoneProgress {
  doneQuestionIds: string[];
  markedAnswerIdsByQuestion: Record<string, string[]>;
  currentIndex: number;
}

export type AppViewMode = 'setup' | 'editor' | 'public' | 'host' | 'review' | 'help';

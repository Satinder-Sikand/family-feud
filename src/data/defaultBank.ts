import type { FeudBank, FeudQuestion } from '../types/feud';
import { ADULT_QUESTION_POOL } from './adultQuestions';
import { SFW_QUESTION_POOL } from './sfwQuestions';

export type QuestionPoolCategory = 'sfw' | 'mixed' | 'adult';

export const POOL_COUNTS: Record<QuestionPoolCategory, number> = {
  sfw: SFW_QUESTION_POOL.length,
  mixed: SFW_QUESTION_POOL.length + ADULT_QUESTION_POOL.length,
  adult: ADULT_QUESTION_POOL.length,
};

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function generateQuestionsFromPool(
  category: QuestionPoolCategory,
  count: number,
  rounds: number,
  multiplierSchedule: number[]
): { questions: FeudQuestion[]; order: string[] } {
  let pool: FeudQuestion[];
  if (category === 'sfw') {
    pool = shuffleArray(SFW_QUESTION_POOL);
  } else if (category === 'adult') {
    pool = shuffleArray(ADULT_QUESTION_POOL);
  } else {
    // Mixed: interleave shuffled SFW and Adult so both appear evenly even for smaller counts
    const sfw = shuffleArray(SFW_QUESTION_POOL);
    const adult = shuffleArray(ADULT_QUESTION_POOL);
    pool = [];
    const maxLen = Math.max(sfw.length, adult.length);
    for (let i = 0; i < maxLen; i++) {
      if (i < sfw.length) pool.push(sfw[i]);
      if (i < adult.length) pool.push(adult[i]);
    }
    pool = shuffleArray(pool.slice(0, Math.min(count, pool.length)));
  }

  const clampedCount = Math.max(1, Math.min(count, pool.length));
  const selected = pool.slice(0, clampedCount).map((q, idx) => {
    const roundIdx = Math.min(
      rounds - 1,
      Math.floor((idx / Math.max(1, clampedCount)) * rounds)
    );
    const schedMult = multiplierSchedule[roundIdx] ?? 1;
    const mult: 1 | 2 | 3 = schedMult >= 3 ? 3 : schedMult === 2 ? 2 : 1;
    return {
      ...q,
      multiplier: mult,
      answers: q.answers.map((a) => ({ ...a })),
    };
  });

  return {
    questions: selected,
    order: selected.map((q) => q.id),
  };
}

export const DEFAULT_QUESTIONS: FeudQuestion[] = SFW_QUESTION_POOL.slice(0, 7).map((q, idx) => ({
  ...q,
  multiplier: idx >= 5 ? 3 : idx >= 3 ? 2 : 1,
}));

export const DEFAULT_FAST_MONEY_QUESTIONS: FeudQuestion[] = [
  {
    id: 'fm1',
    question: 'Name a fruit people put in a smoothie.',
    multiplier: 1,
    answers: [
      { id: 'fm1-a1', text: 'Strawberry', points: 38 },
      { id: 'fm1-a2', text: 'Banana', points: 34 },
      { id: 'fm1-a3', text: 'Blueberry', points: 14 },
      { id: 'fm1-a4', text: 'Mango', points: 9 },
      { id: 'fm1-a5', text: 'Pineapple', points: 5 },
    ],
  },
  {
    id: 'fm2',
    question: 'Name something you see in the sky at night.',
    multiplier: 1,
    answers: [
      { id: 'fm2-a1', text: 'Stars', points: 45 },
      { id: 'fm2-a2', text: 'Moon', points: 37 },
      { id: 'fm2-a3', text: 'Airplane', points: 9 },
      { id: 'fm2-a4', text: 'Clouds', points: 5 },
      { id: 'fm2-a5', text: 'Shooting star / meteor', points: 4 },
    ],
  },
  {
    id: 'fm3',
    question: 'Name a popular pizza topping.',
    multiplier: 1,
    answers: [
      { id: 'fm3-a1', text: 'Pepperoni', points: 51 },
      { id: 'fm3-a2', text: 'Mushrooms', points: 19 },
      { id: 'fm3-a3', text: 'Sausage', points: 14 },
      { id: 'fm3-a4', text: 'Extra cheese', points: 10 },
      { id: 'fm3-a5', text: 'Onions / peppers', points: 6 },
    ],
  },
  {
    id: 'fm4',
    question: 'Name a room in a house that usually has a rug.',
    multiplier: 1,
    answers: [
      { id: 'fm4-a1', text: 'Living room', points: 52 },
      { id: 'fm4-a2', text: 'Bedroom', points: 24 },
      { id: 'fm4-a3', text: 'Bathroom', points: 12 },
      { id: 'fm4-a4', text: 'Dining room', points: 7 },
      { id: 'fm4-a5', text: 'Hallway / entryway', points: 5 },
    ],
  },
  {
    id: 'fm5',
    question: 'Name something people buy at a movie theater.',
    multiplier: 1,
    answers: [
      { id: 'fm5-a1', text: 'Popcorn', points: 58 },
      { id: 'fm5-a2', text: 'Soda / drink', points: 22 },
      { id: 'fm5-a3', text: 'Candy', points: 12 },
      { id: 'fm5-a4', text: 'Nachos', points: 5 },
      { id: 'fm5-a5', text: 'Tickets', points: 3 },
    ],
  },
];

export function createDefaultBank(): FeudBank {
  const rounds = 4;
  const multiplierSchedule = [1, 1, 2, 3];
  const { questions, order } = generateQuestionsFromPool(
    'sfw',
    7,
    rounds,
    multiplierSchedule
  );
  return {
    config: {
      rounds,
      answersPerQuestion: 5,
      includeFastMoney: true,
      multiplierSchedule,
    },
    questions,
    order,
    fastMoneyQuestions: DEFAULT_FAST_MONEY_QUESTIONS,
  };
}

export interface BankValidationResult {
  valid: boolean;
  errors: string[];
}

export function validateBank(bank: FeudBank): BankValidationResult {
  const errors: string[] = [];

  if (bank.questions.length < bank.config.rounds) {
    errors.push(
      `Need at least ${bank.config.rounds} questions for ${bank.config.rounds} rounds (currently ${bank.questions.length}).`
    );
  }

  bank.questions.forEach((q, idx) => {
    if (!q.question.trim()) {
      errors.push(`Question #${idx + 1} has empty question text.`);
    }
    if (q.answers.length < 3) {
      errors.push(
        `Question #${idx + 1} ("${q.question.slice(0, 30)}...") needs at least 3 answers (has ${q.answers.length}).`
      );
    }
    q.answers.forEach((a, aIdx) => {
      if (!a.text.trim()) {
        errors.push(`Question #${idx + 1}, Answer #${aIdx + 1} has empty text.`);
      }
      if (!Number.isFinite(a.points) || a.points <= 0) {
        errors.push(`Question #${idx + 1}, Answer #${aIdx + 1} must have points > 0.`);
      }
    });
  });

  if (bank.config.includeFastMoney) {
    if (bank.fastMoneyQuestions.length < 5) {
      errors.push(
        `Fast Money requires 5 questions (currently ${bank.fastMoneyQuestions.length}).`
      );
    }
    bank.fastMoneyQuestions.forEach((q, idx) => {
      if (!q.question.trim()) {
        errors.push(`Fast Money Q#${idx + 1} has empty question text.`);
      }
      if (q.answers.length === 0) {
        errors.push(`Fast Money Q#${idx + 1} needs at least 1 answer.`);
      }
      q.answers.forEach((a, aIdx) => {
        if (!a.text.trim() || !Number.isFinite(a.points) || a.points <= 0) {
          errors.push(`Fast Money Q#${idx + 1}, Answer #${aIdx + 1} is invalid.`);
        }
      });
    });
  }

  return { valid: errors.length === 0, errors };
}

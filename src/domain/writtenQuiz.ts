import type { Flashcard } from '../types/leitner';

export function normalizeQuizAnswer(value: string): string {
  return value.trim();
}

export interface WrittenQuizEvaluation {
  isCorrect: boolean;
  normalizedUserAnswer: string;
  expectedAnswer: string;
}

export function evaluateWrittenAnswer(
  card: Flashcard,
  rawUserAnswer: string,
): WrittenQuizEvaluation {
  const normalizedUserAnswer = normalizeQuizAnswer(rawUserAnswer);
  const expectedAnswer = normalizeQuizAnswer(card.answer);
  return {
    isCorrect: normalizedUserAnswer === expectedAnswer,
    normalizedUserAnswer,
    expectedAnswer,
  };
}

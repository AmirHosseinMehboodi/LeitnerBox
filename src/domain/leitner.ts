import type { BoxNumber, Deck, Flashcard, StudyOutcome } from '../types/leitner';

export const BOX_INTERVALS: Readonly<Record<BoxNumber, number>> = {
  1: 1,
  2: 2,
  3: 4,
  4: 8,
  5: 16,
};

export const MS_PER_MINUTE = 60_000;
export const MS_PER_DAY = 86_400_000;
export const TIMED_MODE_SECONDS = 15;
export const TIMED_WARNING_SECONDS = 5;

export function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function isBoxNumber(value: unknown): value is BoxNumber {
  return value === 1 || value === 2 || value === 3 || value === 4 || value === 5;
}

export function getNextBox(currentBox: BoxNumber, outcome: StudyOutcome): BoxNumber {
  if (outcome === 'wrong') {
    return 1;
  }
  switch (currentBox) {
    case 1:
      return 2;
    case 2:
      return 3;
    case 3:
      return 4;
    case 4:
    case 5:
      return 5;
  }
}

export function getIntervalDurationMs(box: BoxNumber, useMinuteIntervals: boolean): number {
  const unitCount = BOX_INTERVALS[box];
  const unitMs = useMinuteIntervals ? MS_PER_MINUTE : MS_PER_DAY;
  return unitCount * unitMs;
}

export function calculateNextReviewAt(
  box: BoxNumber,
  useMinuteIntervals: boolean,
  now: number = Date.now(),
): number {
  return now + getIntervalDurationMs(box, useMinuteIntervals);
}

export interface ReviewCardResult {
  updatedCard: Flashcard;
  previousBox: BoxNumber;
  newBox: BoxNumber;
  boxChanged: boolean;
}

export function reviewCard(
  card: Flashcard,
  outcome: StudyOutcome,
  useMinuteIntervals: boolean,
  now: number = Date.now(),
): ReviewCardResult {
  const previousBox = card.box;
  const newBox = getNextBox(previousBox, outcome);
  const nextReviewAt = calculateNextReviewAt(newBox, useMinuteIntervals, now);

  return {
    updatedCard: {
      ...card,
      box: newBox,
      nextReviewAt,
    },
    previousBox,
    newBox,
    boxChanged: previousBox !== newBox,
  };
}

export function isCardDue(card: Flashcard, now: number = Date.now()): boolean {
  return card.nextReviewAt <= now;
}

export function getDueCardsForDeck(
  cards: readonly Flashcard[],
  deckId: string,
  now: number = Date.now(),
): Flashcard[] {
  return cards
    .filter((card) => card.deckId === deckId && isCardDue(card, now))
    .sort((a, b) => {
      if (a.nextReviewAt !== b.nextReviewAt) {
        return a.nextReviewAt - b.nextReviewAt;
      }
      return a.createdAt - b.createdAt;
    });
}

export function getNearestNextReviewAt(
  cards: readonly Flashcard[],
  deckId: string,
  now: number = Date.now(),
): number | null {
  let nearest: number | null = null;
  for (const card of cards) {
    if (card.deckId !== deckId || isCardDue(card, now)) {
      continue;
    }
    if (nearest === null || card.nextReviewAt < nearest) {
      nearest = card.nextReviewAt;
    }
  }
  return nearest;
}

export function createDeck(name: string, now: number = Date.now()): Deck {
  return {
    id: generateId(),
    name: name.trim(),
    createdAt: now,
  };
}

export function createBasicCard(
  deckId: string,
  question: string,
  answer: string,
  now: number = Date.now(),
): Flashcard {
  return {
    id: generateId(),
    deckId,
    question: question.trim(),
    answer: answer.trim(),
    box: 1,
    nextReviewAt: now,
    createdAt: now,
  };
}

export function isDeckNameValid(
  rawName: string,
  existingDecks: readonly Deck[],
  excludeDeckId?: string,
): { valid: true; trimmed: string } | { valid: false; error: string } {
  const trimmed = rawName.trim();
  if (trimmed.length === 0) {
    return { valid: false, error: 'نام مجموعه نمی‌تواند خالی باشد.' };
  }
  const normalized = trimmed.toLocaleLowerCase();
  const duplicate = existingDecks.some(
    (deck) => deck.id !== excludeDeckId && deck.name.trim().toLocaleLowerCase() === normalized,
  );
  if (duplicate) {
    return { valid: false, error: 'مجموعه‌ای با این نام از قبل وجود دارد.' };
  }
  return { valid: true, trimmed };
}

export function formatDurationMs(durationMs: number): string {
  const totalSeconds = Math.max(0, Math.round(durationMs / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  if (minutes === 0) {
    return `${seconds} ثانیه`;
  }
  return `${minutes} دقیقه و ${seconds} ثانیه`;
}

export function formatRemainingUntil(targetMs: number, now: number = Date.now()): string {
  const diffMs = Math.max(0, targetMs - now);
  const totalMinutes = Math.ceil(diffMs / MS_PER_MINUTE);
  if (diffMs < MS_PER_MINUTE) {
    const seconds = Math.max(1, Math.ceil(diffMs / 1000));
    return `حدود ${seconds} ثانیه دیگر`;
  }
  if (totalMinutes < 60) {
    return `حدود ${totalMinutes} دقیقه دیگر`;
  }
  const totalHours = Math.floor(totalMinutes / 60);
  const remMinutes = totalMinutes % 60;
  if (totalHours < 24) {
    return remMinutes > 0
      ? `حدود ${totalHours} ساعت و ${remMinutes} دقیقه دیگر`
      : `حدود ${totalHours} ساعت دیگر`;
  }
  const days = Math.floor(totalHours / 24);
  const remHours = totalHours % 24;
  return remHours > 0 ? `حدود ${days} روز و ${remHours} ساعت دیگر` : `حدود ${days} روز دیگر`;
}

export function formatDateTimeFa(timestamp: number): string {
  try {
    return new Intl.DateTimeFormat('fa-IR', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(timestamp));
  } catch {
    return new Date(timestamp).toLocaleString();
  }
}

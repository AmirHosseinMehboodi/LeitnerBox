import { describe, expect, it } from 'vitest';
import type { BoxNumber } from '../../types/leitner';
import {
  BOX_INTERVALS,
  MS_PER_DAY,
  MS_PER_MINUTE,
  createBasicCard,
  getDueCardsForDeck,
  getNearestNextReviewAt,
  getNextBox,
  isDeckNameValid,
  reviewCard,
} from '../leitner';
import { filterCards } from '../searchFilter';
import { evaluateWrittenAnswer } from '../writtenQuiz';

describe('Leitner Box logic', () => {
  it('moves cards across boxes 1..5 according to Leitner transition table', () => {
    expect(getNextBox(1, 'correct')).toBe(2);
    expect(getNextBox(2, 'correct')).toBe(3);
    expect(getNextBox(3, 'correct')).toBe(4);
    expect(getNextBox(4, 'correct')).toBe(5);
    expect(getNextBox(5, 'correct')).toBe(5);

    expect(getNextBox(1, 'wrong')).toBe(1);
    expect(getNextBox(2, 'wrong')).toBe(1);
    expect(getNextBox(3, 'wrong')).toBe(1);
    expect(getNextBox(4, 'wrong')).toBe(1);
    expect(getNextBox(5, 'wrong')).toBe(1);
  });

  it('computes nextReviewAt in days or minutes based on settings', () => {
    const now = 1_700_000_000_000;
    const card = createBasicCard('deck-1', 'Q1', 'A1', now);
    expect(card.box).toBe(1);
    expect(card.nextReviewAt).toBe(now);

    const dayReview = reviewCard(card, 'correct', false, now);
    expect(dayReview.newBox).toBe(2);
    expect(dayReview.boxChanged).toBe(true);
    expect(dayReview.updatedCard.nextReviewAt).toBe(now + BOX_INTERVALS[2] * MS_PER_DAY);

    const minuteReview = reviewCard(dayReview.updatedCard, 'correct', true, now);
    expect(minuteReview.newBox).toBe(3);
    expect(minuteReview.boxChanged).toBe(true);
    expect(minuteReview.updatedCard.nextReviewAt).toBe(now + BOX_INTERVALS[3] * MS_PER_MINUTE);

    const stayBox1 = reviewCard(card, 'wrong', true, now);
    expect(stayBox1.newBox).toBe(1);
    expect(stayBox1.boxChanged).toBe(false);
    expect(stayBox1.updatedCard.nextReviewAt).toBe(now + BOX_INTERVALS[1] * MS_PER_MINUTE);

    const box5: BoxNumber = 5;
    const box5Card = { ...card, box: box5 };
    const stayBox5 = reviewCard(box5Card, 'correct', false, now);
    expect(stayBox5.newBox).toBe(5);
    expect(stayBox5.boxChanged).toBe(false);
  });

  it('orders due cards oldest-first and finds nearest future review', () => {
    const now = 1_000_000;
    const dueLater = { ...createBasicCard('d1', 'Q2', 'A2', now), nextReviewAt: now - 100 };
    const dueEarlier = { ...createBasicCard('d1', 'Q1', 'A1', now), nextReviewAt: now - 500 };
    const futureSoon = { ...createBasicCard('d1', 'Q3', 'A3', now), nextReviewAt: now + 5_000 };
    const futureLater = { ...createBasicCard('d1', 'Q4', 'A4', now), nextReviewAt: now + 20_000 };
    const otherDeck = { ...createBasicCard('d2', 'Q5', 'A5', now), nextReviewAt: now - 999 };

    const all = [dueLater, futureLater, otherDeck, dueEarlier, futureSoon];
    const due = getDueCardsForDeck(all, 'd1', now);
    expect(due.map((c) => c.question)).toEqual(['Q1', 'Q2']);

    expect(getNearestNextReviewAt(all, 'd1', now)).toBe(now + 5_000);
    expect(getNearestNextReviewAt([dueEarlier], 'd1', now)).toBeNull();
  });

  it('validates deck names for empty and duplicate values', () => {
    const decks = [{ id: 'd1', name: 'English', createdAt: 1 }];
    expect(isDeckNameValid('   ', decks).valid).toBe(false);
    expect(isDeckNameValid('english', decks).valid).toBe(false);
    expect(isDeckNameValid('english', decks, 'd1').valid).toBe(true);
    expect(isDeckNameValid('Math', decks).valid).toBe(true);
  });
});

describe('Search, filter, and written quiz', () => {
  it('filters by due status and case-insensitive English query across question and answer', () => {
    const now = 50_000;
    const c1 = { ...createBasicCard('d1', 'Capital of France', 'Paris', 1), nextReviewAt: now - 10 };
    const c2 = { ...createBasicCard('d1', 'JS Runtime', 'Node.js', 2), nextReviewAt: now + 10_000 };

    expect(filterCards([c1, c2], 'PARIS', 'all', now).map((c) => c.id)).toEqual([c1.id]);
    expect(filterCards([c1, c2], 'runtime', 'not_due', now).map((c) => c.id)).toEqual([c2.id]);
    expect(filterCards([c1, c2], 'runtime', 'due', now)).toEqual([]);
  });

  it('evaluates written answers ignoring leading and trailing whitespace', () => {
    const card = createBasicCard('d1', 'Capital of Iran?', 'تهران', 1);
    expect(evaluateWrittenAnswer(card, '  تهران  ').isCorrect).toBe(true);
    expect(evaluateWrittenAnswer(card, 'تهران ').isCorrect).toBe(true);
    expect(evaluateWrittenAnswer(card, 'شیراز').isCorrect).toBe(false);
  });
});

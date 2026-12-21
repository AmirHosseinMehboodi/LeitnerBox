import { describe, expect, it } from 'vitest';
import type { BoxNumber } from '../../types/leitner';
import { createClozeCards, parseClozeTemplate, updateClozeGroupCards } from '../cloze';

describe('Cloze cards logic', () => {
  it('creates separate cards for each [[...]] blank starting in box 1', () => {
    const now = 10_000;
    const result = createClozeCards(
      'deck-1',
      'پایتخت ایران [[تهران]] و پایتخت فرانسه [[پاریس]] است',
      now,
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.cards).toHaveLength(2);
    expect(result.cards[0]?.question).toBe('پایتخت ایران [......] و پایتخت فرانسه پاریس است');
    expect(result.cards[0]?.answer).toBe('تهران');
    expect(result.cards[0]?.box).toBe(1);
    expect(result.cards[1]?.question).toBe('پایتخت ایران تهران و پایتخت فرانسه [......] است');
    expect(result.cards[1]?.answer).toBe('پاریس');
  });

  it('rejects invalid cloze syntax', () => {
    expect(parseClozeTemplate('').ok).toBe(false);
    expect(parseClozeTemplate('بدون جای خالی').ok).toBe(false);
    expect(parseClozeTemplate('جای خالی [[باز مانده').ok).toBe(false);
    expect(parseClozeTemplate('بسته‌شده ]] بدون بازشدن').ok).toBe(false);
    expect(parseClozeTemplate('خالی [[   ]] است').ok).toBe(false);
    expect(parseClozeTemplate('تودرتو [[الف [[ب]]]]').ok).toBe(false);
  });

  it('preserves box and nextReviewAt for unchanged blanks while adding/removing others', () => {
    const created = createClozeCards(
      'deck-1',
      'پایتخت ایران [[تهران]] و ژاپن [[توکیو]] است',
      1_000,
    );
    expect(created.ok).toBe(true);
    if (!created.ok) {
      return;
    }

    const firstCard = created.cards[0];
    const secondCard = created.cards[1];
    if (!firstCard || !secondCard) {
      throw new Error('Expected 2 cards');
    }

    const box4: BoxNumber = 4;
    const box2: BoxNumber = 2;
    const progressedFirst = { ...firstCard, box: box4, nextReviewAt: 99_999 };
    const progressedSecond = { ...secondCard, box: box2, nextReviewAt: 50_000 };

    const updated = updateClozeGroupCards(
      'deck-1',
      created.groupId,
      'پایتخت کشور ایران [[تهران]] و آلمان [[برلین]] است',
      [progressedFirst, progressedSecond],
      2_000,
    );

    expect(updated.ok).toBe(true);
    if (!updated.ok) {
      return;
    }

    expect(updated.removedCardIds).toEqual([secondCard.id]);
    expect(updated.updatedCards).toHaveLength(2);

    const keptTehran = updated.updatedCards.find((c) => c.answer === 'تهران');
    const addedBerlin = updated.updatedCards.find((c) => c.answer === 'برلین');

    expect(keptTehran?.id).toBe(firstCard.id);
    expect(keptTehran?.box).toBe(4);
    expect(keptTehran?.nextReviewAt).toBe(99_999);
    expect(keptTehran?.question).toBe('پایتخت کشور ایران [......] و آلمان برلین است');

    expect(addedBerlin?.box).toBe(1);
    expect(addedBerlin?.nextReviewAt).toBe(2_000);
    expect(addedBerlin?.question).toBe('پایتخت کشور ایران تهران و آلمان [......] است');
  });
});

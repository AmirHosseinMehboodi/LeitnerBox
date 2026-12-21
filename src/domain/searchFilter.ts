import type { Flashcard, ReviewFilter } from '../types/leitner';
import { isCardDue } from './leitner';

export function filterCards(
  cards: readonly Flashcard[],
  query: string,
  status: ReviewFilter,
  now: number = Date.now(),
): Flashcard[] {
  const normalizedQuery = query.trim().toLocaleLowerCase('en-US');

  return cards.filter((card) => {
    if (status === 'due' && !isCardDue(card, now)) {
      return false;
    }
    if (status === 'not_due' && isCardDue(card, now)) {
      return false;
    }
    if (normalizedQuery.length === 0) {
      return true;
    }
    const q = card.question.toLocaleLowerCase('en-US');
    const a = card.answer.toLocaleLowerCase('en-US');
    return q.includes(normalizedQuery) || a.includes(normalizedQuery);
  });
}

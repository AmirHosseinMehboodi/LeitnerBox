import { describe, expect, it } from 'vitest';
import { deserializeAppData, parseImportPayload } from '../storage';

describe('LocalStorage resilience and JSON import validation', () => {
  it('recovers safely from malformed JSON', () => {
    const result = deserializeAppData('{ invalid json !!!');
    expect(result.data.decks).toEqual([]);
    expect(result.data.cards).toEqual([]);
    expect(result.warning).not.toBeNull();
  });

  it('skips corrupted cards (e.g. missing box) while keeping valid decks and cards', () => {
    const raw = JSON.stringify({
      decks: [{ id: 'd1', name: 'Test Deck', createdAt: 100 }],
      cards: [
        { id: 'c1', deckId: 'd1', question: 'Valid?', answer: 'Yes', box: 2, nextReviewAt: 200, createdAt: 100 },
        { id: 'c2', deckId: 'd1', question: 'Missing Box?', answer: 'Broken', nextReviewAt: 200, createdAt: 100 },
        { id: 'c3', deckId: 'd1', question: 'Bad Box?', answer: 'Broken', box: 9, nextReviewAt: 200, createdAt: 100 },
      ],
      activeSession: null,
      settings: { useMinuteIntervals: true, defaultTimedMode: false },
    });

    const result = deserializeAppData(raw);
    expect(result.data.decks).toHaveLength(1);
    expect(result.data.cards).toHaveLength(1);
    expect(result.data.cards[0]?.id).toBe('c1');
    expect(result.data.settings.useMinuteIntervals).toBe(true);
    expect(result.warning).not.toBeNull();
  });

  it('validates JSON export/import payloads strictly', () => {
    expect(parseImportPayload('not json').ok).toBe(false);
    expect(parseImportPayload('{"decks": [], "cards": [{"id": "c1"}]}').ok).toBe(false);

    const validJson = JSON.stringify({
      version: 1,
      exportedAt: 12345,
      decks: [{ id: 'd1', name: 'Deck 1', createdAt: 100 }],
      cards: [
        { id: 'c1', deckId: 'd1', question: 'Q', answer: 'A', box: 1, nextReviewAt: 100, createdAt: 100 },
      ],
    });
    const okResult = parseImportPayload(validJson);
    expect(okResult.ok).toBe(true);
  });
});

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { createClozeCards, updateClozeGroupCards } from '../domain/cloze';
import {
  createBasicCard,
  createDeck,
  generateId,
  getDueCardsForDeck,
  isDeckNameValid,
  reviewCard,
} from '../domain/leitner';
import {
  DEFAULT_APP_DATA,
  loadAppData,
  parseImportPayload,
  saveAppData,
} from '../storage/storage';
import type {
  AppData,
  Deck,
  Flashcard,
  Settings,
  StudyOutcome,
  StudySession,
  StudySummary,
  UndoEntry,
} from '../types/leitner';

type ActionResult = { ok: true } | { ok: false; error: string };

interface StartStudyResult {
  started: boolean;
  reason?: 'no_due_cards' | 'other_session_active' | 'deck_not_found';
}

interface LeitnerContextValue {
  decks: Deck[];
  cards: Flashcard[];
  activeSession: StudySession | null;
  settings: Settings;
  storageWarning: string | null;
  dismissStorageWarning: () => void;
  canUndo: boolean;
  canRedo: boolean;
  addDeck: (name: string) => ActionResult;
  renameDeck: (deckId: string, newName: string) => ActionResult;
  deleteDeck: (deckId: string) => void;
  addBasicCard: (deckId: string, question: string, answer: string) => ActionResult;
  updateBasicCard: (cardId: string, question: string, answer: string) => ActionResult;
  addClozeCardGroup: (deckId: string, template: string) => ActionResult;
  updateClozeCardGroup: (deckId: string, groupId: string, template: string) => ActionResult;
  deleteCard: (cardId: string) => void;
  startStudySession: (deckId: string, timedMode: boolean, replaceExisting?: boolean) => StartStudyResult;
  recordStudyAnswer: (outcome: StudyOutcome, timedOut?: boolean) => StudySummary | null;
  endStudySessionEarly: () => StudySummary | null;
  cancelActiveSession: () => void;
  undoStudyAnswer: () => boolean;
  redoStudyAnswer: () => boolean;
  clearUndoHistory: () => void;
  updateSettings: (partial: Partial<Settings>) => void;
  importDataJson: (rawJson: string) => ActionResult;
  resetAllData: () => void;
}

const LeitnerContext = createContext<LeitnerContextValue | null>(null);

function sanitizeSessionAfterCardRemoval(
  session: StudySession | null,
  removedIds: ReadonlySet<string>,
): StudySession | null {
  if (session === null) {
    return null;
  }
  const nextCardIds: string[] = [];
  let removedBeforeCurrent = 0;

  for (let i = 0; i < session.cardIds.length; i += 1) {
    const id = session.cardIds[i];
    if (id === undefined) {
      continue;
    }
    if (removedIds.has(id)) {
      if (i < session.currentIndex) {
        removedBeforeCurrent += 1;
      }
      continue;
    }
    nextCardIds.push(id);
  }

  const nextIndex = Math.max(0, session.currentIndex - removedBeforeCurrent);
  if (nextCardIds.length === 0 || nextIndex >= nextCardIds.length) {
    return null;
  }

  return {
    ...session,
    cardIds: nextCardIds,
    currentIndex: nextIndex,
  };
}

export function LeitnerProvider({ children }: { children: ReactNode }) {
  const [initialLoad] = useState(() => loadAppData());
  const [data, setData] = useState<AppData>(initialLoad.data);
  const [storageWarning, setStorageWarning] = useState<string | null>(initialLoad.warning);
  const [undoStack, setUndoStack] = useState<UndoEntry[]>([]);
  const [redoStack, setRedoStack] = useState<UndoEntry[]>([]);

  useEffect(() => {
    saveAppData(data);
  }, [data]);

  const dismissStorageWarning = useCallback(() => {
    setStorageWarning(null);
  }, []);

  const clearUndoHistory = useCallback(() => {
    setUndoStack([]);
    setRedoStack([]);
  }, []);

  const addDeck = useCallback(
    (name: string): ActionResult => {
      const check = isDeckNameValid(name, data.decks);
      if (!check.valid) {
        return { ok: false, error: check.error };
      }
      const newDeck = createDeck(check.trimmed);
      setData((prev) => ({
        ...prev,
        decks: [...prev.decks, newDeck],
      }));
      return { ok: true };
    },
    [data.decks],
  );

  const renameDeck = useCallback(
    (deckId: string, newName: string): ActionResult => {
      const check = isDeckNameValid(newName, data.decks, deckId);
      if (!check.valid) {
        return { ok: false, error: check.error };
      }
      setData((prev) => ({
        ...prev,
        decks: prev.decks.map((deck) =>
          deck.id === deckId ? { ...deck, name: check.trimmed } : deck,
        ),
      }));
      return { ok: true };
    },
    [data.decks],
  );

  const deleteDeck = useCallback((deckId: string) => {
    setData((prev) => {
      const remainingDecks = prev.decks.filter((deck) => deck.id !== deckId);
      const remainingCards = prev.cards.filter((card) => card.deckId !== deckId);
      const nextSession =
        prev.activeSession?.deckId === deckId ? null : prev.activeSession;
      return {
        ...prev,
        decks: remainingDecks,
        cards: remainingCards,
        activeSession: nextSession,
      };
    });
    setUndoStack([]);
    setRedoStack([]);
  }, []);

  const addBasicCard = useCallback(
    (deckId: string, question: string, answer: string): ActionResult => {
      const trimmedQ = question.trim();
      const trimmedA = answer.trim();
      if (trimmedQ.length === 0) {
        return { ok: false, error: 'متن سوال نمی‌تواند خالی باشد.' };
      }
      if (trimmedA.length === 0) {
        return { ok: false, error: 'متن پاسخ نمی‌تواند خالی باشد.' };
      }
      const newCard = createBasicCard(deckId, trimmedQ, trimmedA);
      setData((prev) => ({
        ...prev,
        cards: [...prev.cards, newCard],
      }));
      return { ok: true };
    },
    [],
  );

  const updateBasicCard = useCallback(
    (cardId: string, question: string, answer: string): ActionResult => {
      const trimmedQ = question.trim();
      const trimmedA = answer.trim();
      if (trimmedQ.length === 0) {
        return { ok: false, error: 'متن سوال نمی‌تواند خالی باشد.' };
      }
      if (trimmedA.length === 0) {
        return { ok: false, error: 'متن پاسخ نمی‌تواند خالی باشد.' };
      }
      setData((prev) => ({
        ...prev,
        cards: prev.cards.map((card) =>
          card.id === cardId ? { ...card, question: trimmedQ, answer: trimmedA } : card,
        ),
      }));
      return { ok: true };
    },
    [],
  );

  const addClozeCardGroup = useCallback((deckId: string, template: string): ActionResult => {
    const result = createClozeCards(deckId, template);
    if (!result.ok) {
      return result;
    }
    setData((prev) => ({
      ...prev,
      cards: [...prev.cards, ...result.cards],
    }));
    return { ok: true };
  }, []);

  const updateClozeCardGroup = useCallback(
    (deckId: string, groupId: string, template: string): ActionResult => {
      const existingGroupCards = data.cards.filter(
        (card) => card.deckId === deckId && card.cloze?.groupId === groupId,
      );
      const result = updateClozeGroupCards(deckId, groupId, template, existingGroupCards);
      if (!result.ok) {
        return result;
      }

      const removedSet = new Set(result.removedCardIds);
      const updatedMap = new Map<string, Flashcard>();
      const newlyAdded: Flashcard[] = [];
      const existingIds = new Set(existingGroupCards.map((c) => c.id));

      for (const card of result.updatedCards) {
        if (existingIds.has(card.id)) {
          updatedMap.set(card.id, card);
        } else {
          newlyAdded.push(card);
        }
      }

      setData((prev) => {
        const mappedCards = prev.cards
          .filter((card) => !removedSet.has(card.id))
          .map((card) => updatedMap.get(card.id) ?? card);
        return {
          ...prev,
          cards: [...mappedCards, ...newlyAdded],
          activeSession: sanitizeSessionAfterCardRemoval(prev.activeSession, removedSet),
        };
      });

      return { ok: true };
    },
    [data.cards],
  );

  const deleteCard = useCallback((cardId: string) => {
    const removedSet = new Set([cardId]);
    setData((prev) => ({
      ...prev,
      cards: prev.cards.filter((card) => card.id !== cardId),
      activeSession: sanitizeSessionAfterCardRemoval(prev.activeSession, removedSet),
    }));
  }, []);

  const startStudySession = useCallback(
    (deckId: string, timedMode: boolean, replaceExisting = false): StartStudyResult => {
      const deckExists = data.decks.some((deck) => deck.id === deckId);
      if (!deckExists) {
        return { started: false, reason: 'deck_not_found' };
      }

      if (data.activeSession !== null) {
        if (data.activeSession.deckId === deckId) {
          return { started: true };
        }
        if (!replaceExisting) {
          return { started: false, reason: 'other_session_active' };
        }
      }

      const dueCards = getDueCardsForDeck(data.cards, deckId);
      if (dueCards.length === 0) {
        return { started: false, reason: 'no_due_cards' };
      }

      const newSession: StudySession = {
        id: generateId(),
        deckId,
        cardIds: dueCards.map((card) => card.id),
        currentIndex: 0,
        correctCount: 0,
        wrongCount: 0,
        changedBoxCount: 0,
        timedOutCount: 0,
        startedAt: Date.now(),
        timedMode,
      };

      setData((prev) => ({
        ...prev,
        activeSession: newSession,
      }));
      setUndoStack([]);
      setRedoStack([]);

      return { started: true };
    },
    [data.activeSession, data.cards, data.decks],
  );

  const recordStudyAnswer = useCallback(
    (outcome: StudyOutcome, timedOut = false): StudySummary | null => {
      const session = data.activeSession;
      if (session === null) {
        return null;
      }

      const currentCardId = session.cardIds[session.currentIndex];
      const currentCard =
        currentCardId === undefined
          ? undefined
          : data.cards.find((card) => card.id === currentCardId);

      if (currentCard === undefined) {
        return null;
      }

      const now = Date.now();
      const reviewResult = reviewCard(
        currentCard,
        outcome,
        data.settings.useMinuteIntervals,
        now,
      );

      const nextCorrect = session.correctCount + (outcome === 'correct' ? 1 : 0);
      const nextWrong = session.wrongCount + (outcome === 'wrong' ? 1 : 0);
      const nextChangedBox = session.changedBoxCount + (reviewResult.boxChanged ? 1 : 0);
      const nextTimedOut = session.timedOutCount + (timedOut ? 1 : 0);
      const nextIndex = session.currentIndex + 1;
      const isComplete = nextIndex >= session.cardIds.length;

      const updatedCards = data.cards.map((card) =>
        card.id === currentCard.id ? reviewResult.updatedCard : card,
      );

      if (isComplete) {
        const totalAnswered = nextCorrect + nextWrong;
        const summary: StudySummary = {
          deckId: session.deckId,
          totalAnswered,
          correctCount: nextCorrect,
          wrongCount: nextWrong,
          successRate: totalAnswered === 0 ? 0 : Math.round((nextCorrect / totalAnswered) * 100),
          durationMs: Math.max(0, now - session.startedAt),
          changedBoxCount: nextChangedBox,
          timedOutCount: nextTimedOut,
          timedMode: session.timedMode,
          endedEarly: false,
        };

        setData((prev) => ({
          ...prev,
          cards: updatedCards,
          activeSession: null,
        }));
        setUndoStack([]);
        setRedoStack([]);
        return summary;
      }

      const updatedSession: StudySession = {
        ...session,
        currentIndex: nextIndex,
        correctCount: nextCorrect,
        wrongCount: nextWrong,
        changedBoxCount: nextChangedBox,
        timedOutCount: nextTimedOut,
      };

      setData((prev) => ({
        ...prev,
        cards: updatedCards,
        activeSession: updatedSession,
      }));

      if (!session.timedMode) {
        const undoEntry: UndoEntry = {
          cardId: currentCard.id,
          previousBox: reviewResult.previousBox,
          previousNextReviewAt: currentCard.nextReviewAt,
          nextBox: reviewResult.newBox,
          nextNextReviewAt: reviewResult.updatedCard.nextReviewAt,
          outcome,
          boxChanged: reviewResult.boxChanged,
          previousSession: session,
        };
        setUndoStack((prev) => [...prev, undoEntry]);
        setRedoStack([]);
      }

      return null;
    },
    [data.activeSession, data.cards, data.settings.useMinuteIntervals],
  );

  const endStudySessionEarly = useCallback((): StudySummary | null => {
    const session = data.activeSession;
    if (session === null) {
      return null;
    }
    const totalAnswered = session.correctCount + session.wrongCount;
    const summary: StudySummary = {
      deckId: session.deckId,
      totalAnswered,
      correctCount: session.correctCount,
      wrongCount: session.wrongCount,
      successRate: totalAnswered === 0 ? 0 : Math.round((session.correctCount / totalAnswered) * 100),
      durationMs: Math.max(0, Date.now() - session.startedAt),
      changedBoxCount: session.changedBoxCount,
      timedOutCount: session.timedOutCount,
      timedMode: session.timedMode,
      endedEarly: true,
    };

    setData((prev) => ({
      ...prev,
      activeSession: null,
    }));
    setUndoStack([]);
    setRedoStack([]);
    return summary;
  }, [data.activeSession]);

  const cancelActiveSession = useCallback(() => {
    setData((prev) => ({
      ...prev,
      activeSession: null,
    }));
    setUndoStack([]);
    setRedoStack([]);
  }, []);

  const undoStudyAnswer = useCallback((): boolean => {
    const session = data.activeSession;
    if (session === null || session.timedMode || undoStack.length === 0) {
      return false;
    }
    const entry = undoStack[undoStack.length - 1];
    if (entry === undefined) {
      return false;
    }

    setData((prev) => ({
      ...prev,
      cards: prev.cards.map((card) =>
        card.id === entry.cardId
          ? {
              ...card,
              box: entry.previousBox,
              nextReviewAt: entry.previousNextReviewAt,
            }
          : card,
      ),
      activeSession: entry.previousSession,
    }));
    setUndoStack((prev) => prev.slice(0, -1));
    setRedoStack((prev) => [...prev, entry]);
    return true;
  }, [data.activeSession, undoStack]);

  const redoStudyAnswer = useCallback((): boolean => {
    const session = data.activeSession;
    if (session === null || session.timedMode || redoStack.length === 0) {
      return false;
    }
    const entry = redoStack[redoStack.length - 1];
    if (entry === undefined) {
      return false;
    }

    const nextSession: StudySession = {
      ...entry.previousSession,
      currentIndex: entry.previousSession.currentIndex + 1,
      correctCount:
        entry.previousSession.correctCount + (entry.outcome === 'correct' ? 1 : 0),
      wrongCount: entry.previousSession.wrongCount + (entry.outcome === 'wrong' ? 1 : 0),
      changedBoxCount:
        entry.previousSession.changedBoxCount + (entry.boxChanged ? 1 : 0),
    };

    setData((prev) => ({
      ...prev,
      cards: prev.cards.map((card) =>
        card.id === entry.cardId
          ? {
              ...card,
              box: entry.nextBox,
              nextReviewAt: entry.nextNextReviewAt,
            }
          : card,
      ),
      activeSession: nextSession,
    }));
    setRedoStack((prev) => prev.slice(0, -1));
    setUndoStack((prev) => [...prev, entry]);
    return true;
  }, [data.activeSession, redoStack]);

  const updateSettings = useCallback((partial: Partial<Settings>) => {
    setData((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        ...partial,
      },
    }));
  }, []);

  const importDataJson = useCallback((rawJson: string): ActionResult => {
    const parsed = parseImportPayload(rawJson);
    if (!parsed.ok) {
      return { ok: false, error: parsed.error };
    }
    setData((prev) => ({
      ...prev,
      decks: parsed.decks,
      cards: parsed.cards,
      activeSession: null,
    }));
    setUndoStack([]);
    setRedoStack([]);
    return { ok: true };
  }, []);

  const resetAllData = useCallback(() => {
    setData(DEFAULT_APP_DATA);
    setUndoStack([]);
    setRedoStack([]);
    setStorageWarning(null);
  }, []);

  const canUndo =
    data.activeSession !== null && !data.activeSession.timedMode && undoStack.length > 0;
  const canRedo =
    data.activeSession !== null && !data.activeSession.timedMode && redoStack.length > 0;

  return (
    <LeitnerContext.Provider
      value={{
        decks: data.decks,
        cards: data.cards,
        activeSession: data.activeSession,
        settings: data.settings,
        storageWarning,
        dismissStorageWarning,
        canUndo,
        canRedo,
        addDeck,
        renameDeck,
        deleteDeck,
        addBasicCard,
        updateBasicCard,
        addClozeCardGroup,
        updateClozeCardGroup,
        deleteCard,
        startStudySession,
        recordStudyAnswer,
        endStudySessionEarly,
        cancelActiveSession,
        undoStudyAnswer,
        redoStudyAnswer,
        clearUndoHistory,
        updateSettings,
        importDataJson,
        resetAllData,
      }}
    >
      {children}
    </LeitnerContext.Provider>
  );
}

export function useLeitner(): LeitnerContextValue {
  const context = useContext(LeitnerContext);
  if (context === null) {
    throw new Error('useLeitner must be used inside LeitnerProvider');
  }
  return context;
}

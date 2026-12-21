export type BoxNumber = 1 | 2 | 3 | 4 | 5;

export interface Deck {
  id: string;
  name: string;
  createdAt: number;
}

export interface ClozeMetadata {
  groupId: string;
  template: string;
  blankIndex: number;
  blankText: string;
}

export interface Flashcard {
  id: string;
  deckId: string;
  question: string;
  answer: string;
  box: BoxNumber;
  nextReviewAt: number;
  createdAt: number;
  cloze?: ClozeMetadata;
}

export type StudyOutcome = 'correct' | 'wrong';

export interface StudySession {
  id: string;
  deckId: string;
  cardIds: string[];
  currentIndex: number;
  correctCount: number;
  wrongCount: number;
  changedBoxCount: number;
  timedOutCount: number;
  startedAt: number;
  timedMode: boolean;
}

export interface StudySummary {
  deckId: string;
  totalAnswered: number;
  correctCount: number;
  wrongCount: number;
  successRate: number;
  durationMs: number;
  changedBoxCount: number;
  timedOutCount: number;
  timedMode: boolean;
  endedEarly: boolean;
}

export interface Settings {
  useMinuteIntervals: boolean;
  defaultTimedMode: boolean;
}

export interface AppData {
  decks: Deck[];
  cards: Flashcard[];
  activeSession: StudySession | null;
  settings: Settings;
}

export interface ExportPayload {
  version: 1;
  exportedAt: number;
  decks: Deck[];
  cards: Flashcard[];
}

export type ReviewFilter = 'all' | 'due' | 'not_due';

export interface UndoEntry {
  cardId: string;
  previousBox: BoxNumber;
  previousNextReviewAt: number;
  nextBox: BoxNumber;
  nextNextReviewAt: number;
  outcome: StudyOutcome;
  boxChanged: boolean;
  previousSession: StudySession;
}

export interface WrittenQuizMistake {
  cardId: string;
  question: string;
  userAnswer: string;
  correctAnswer: string;
}

export interface WrittenQuizResult {
  deckId: string;
  totalCards: number;
  correctCount: number;
  wrongCount: number;
  mistakes: WrittenQuizMistake[];
}

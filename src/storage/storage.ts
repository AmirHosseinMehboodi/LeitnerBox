import { isBoxNumber } from '../domain/leitner';
import type {
  AppData,
  ClozeMetadata,
  Deck,
  ExportPayload,
  Flashcard,
  Settings,
  StudySession,
} from '../types/leitner';

export const STORAGE_KEY = 'leitner-box-app-data-v1';

export const DEFAULT_SETTINGS: Settings = {
  useMinuteIntervals: false,
  defaultTimedMode: false,
};

export const DEFAULT_APP_DATA: AppData = {
  decks: [],
  cards: [],
  activeSession: null,
  settings: DEFAULT_SETTINGS,
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isNonNegativeInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

function parseDeck(raw: unknown): Deck | null {
  if (!isRecord(raw)) {
    return null;
  }
  const id = raw['id'];
  const name = raw['name'];
  const createdAt = raw['createdAt'];

  if (!isNonEmptyString(id) || !isNonEmptyString(name) || !isFiniteNumber(createdAt)) {
    return null;
  }

  return {
    id,
    name: name.trim(),
    createdAt,
  };
}

function parseClozeMetadata(raw: unknown): ClozeMetadata | null {
  if (!isRecord(raw)) {
    return null;
  }
  const groupId = raw['groupId'];
  const template = raw['template'];
  const blankIndex = raw['blankIndex'];
  const blankText = raw['blankText'];

  if (
    !isNonEmptyString(groupId) ||
    !isNonEmptyString(template) ||
    !isNonNegativeInt(blankIndex) ||
    !isNonEmptyString(blankText)
  ) {
    return null;
  }

  return {
    groupId,
    template,
    blankIndex,
    blankText,
  };
}

function parseFlashcard(raw: unknown): Flashcard | null {
  if (!isRecord(raw)) {
    return null;
  }
  const id = raw['id'];
  const deckId = raw['deckId'];
  const question = raw['question'];
  const answer = raw['answer'];
  const box = raw['box'];
  const nextReviewAt = raw['nextReviewAt'];
  const createdAt = raw['createdAt'];
  const rawCloze = raw['cloze'];

  if (
    !isNonEmptyString(id) ||
    !isNonEmptyString(deckId) ||
    !isNonEmptyString(question) ||
    !isNonEmptyString(answer) ||
    !isBoxNumber(box) ||
    !isFiniteNumber(nextReviewAt) ||
    !isFiniteNumber(createdAt)
  ) {
    return null;
  }

  if (rawCloze !== undefined) {
    const parsedCloze = parseClozeMetadata(rawCloze);
    if (parsedCloze === null) {
      return null;
    }
    return {
      id,
      deckId,
      question,
      answer,
      box,
      nextReviewAt,
      createdAt,
      cloze: parsedCloze,
    };
  }

  return {
    id,
    deckId,
    question,
    answer,
    box,
    nextReviewAt,
    createdAt,
  };
}

function parseSettings(raw: unknown): Settings {
  if (!isRecord(raw)) {
    return DEFAULT_SETTINGS;
  }
  return {
    useMinuteIntervals:
      typeof raw['useMinuteIntervals'] === 'boolean' ? raw['useMinuteIntervals'] : false,
    defaultTimedMode:
      typeof raw['defaultTimedMode'] === 'boolean' ? raw['defaultTimedMode'] : false,
  };
}

function parseStudySession(
  raw: unknown,
  validDeckIds: ReadonlySet<string>,
  validCardIdsByDeck: ReadonlyMap<string, ReadonlySet<string>>,
): StudySession | null {
  if (!isRecord(raw)) {
    return null;
  }
  const id = raw['id'];
  const deckId = raw['deckId'];
  const cardIds = raw['cardIds'];
  const currentIndex = raw['currentIndex'];
  const correctCount = raw['correctCount'];
  const wrongCount = raw['wrongCount'];
  const changedBoxCount = raw['changedBoxCount'];
  const timedOutCount = raw['timedOutCount'];
  const startedAt = raw['startedAt'];
  const timedMode = raw['timedMode'];

  if (
    !isNonEmptyString(id) ||
    !isNonEmptyString(deckId) ||
    !validDeckIds.has(deckId) ||
    !Array.isArray(cardIds) ||
    !isNonNegativeInt(currentIndex) ||
    !isNonNegativeInt(correctCount) ||
    !isNonNegativeInt(wrongCount) ||
    !isNonNegativeInt(changedBoxCount) ||
    !isNonNegativeInt(timedOutCount) ||
    !isFiniteNumber(startedAt) ||
    typeof timedMode !== 'boolean'
  ) {
    return null;
  }

  const deckCardSet = validCardIdsByDeck.get(deckId);
  const filteredCardIds: string[] = [];
  for (const item of cardIds) {
    if (typeof item === 'string' && deckCardSet?.has(item)) {
      filteredCardIds.push(item);
    }
  }

  if (filteredCardIds.length === 0 || currentIndex >= filteredCardIds.length) {
    return null;
  }

  return {
    id,
    deckId,
    cardIds: filteredCardIds,
    currentIndex,
    correctCount,
    wrongCount,
    changedBoxCount,
    timedOutCount,
    startedAt,
    timedMode,
  };
}

export interface LoadAppDataResult {
  data: AppData;
  warning: string | null;
}

export function deserializeAppData(rawString: string | null): LoadAppDataResult {
  if (rawString === null || rawString.trim().length === 0) {
    return { data: DEFAULT_APP_DATA, warning: null };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawString);
  } catch {
    return {
      data: DEFAULT_APP_DATA,
      warning: 'داده‌های ذخیره‌شده در LocalStorage آسیب دیده بود و برنامه با وضعیت امن بازیابی شد.',
    };
  }

  if (!isRecord(parsed)) {
    return {
      data: DEFAULT_APP_DATA,
      warning: 'ساختار داده‌های ذخیره‌شده نامعتبر بود و برنامه با وضعیت امن اجرا شد.',
    };
  }

  let hadCorruption = false;

  const decks: Deck[] = [];
  const deckIds = new Set<string>();
  const rawDecks = parsed['decks'];
  if (Array.isArray(rawDecks)) {
    for (const item of rawDecks) {
      const deck = parseDeck(item);
      if (deck !== null && !deckIds.has(deck.id)) {
        decks.push(deck);
        deckIds.add(deck.id);
      } else {
        hadCorruption = true;
      }
    }
  } else if (rawDecks !== undefined) {
    hadCorruption = true;
  }

  const cards: Flashcard[] = [];
  const cardIds = new Set<string>();
  const cardIdsByDeck = new Map<string, Set<string>>();
  const rawCards = parsed['cards'];
  if (Array.isArray(rawCards)) {
    for (const item of rawCards) {
      const card = parseFlashcard(item);
      if (card !== null && deckIds.has(card.deckId) && !cardIds.has(card.id)) {
        cards.push(card);
        cardIds.add(card.id);
        let deckSet = cardIdsByDeck.get(card.deckId);
        if (deckSet === undefined) {
          deckSet = new Set<string>();
          cardIdsByDeck.set(card.deckId, deckSet);
        }
        deckSet.add(card.id);
      } else {
        hadCorruption = true;
      }
    }
  } else if (rawCards !== undefined) {
    hadCorruption = true;
  }

  const settings = parseSettings(parsed['settings']);
  const rawSession = parsed['activeSession'];
  const activeSession =
    rawSession === null || rawSession === undefined
      ? null
      : parseStudySession(rawSession, deckIds, cardIdsByDeck);

  if (rawSession !== null && rawSession !== undefined && activeSession === null) {
    hadCorruption = true;
  }

  return {
    data: {
      decks,
      cards,
      activeSession,
      settings,
    },
    warning: hadCorruption
      ? 'بخشی از داده‌های ذخیره‌شده در LocalStorage ناقص یا نامعتبر بود و با موفقیت نادیده گرفته شد.'
      : null,
  };
}

export function loadAppData(storage: Storage | undefined = getBrowserStorage()): LoadAppDataResult {
  if (storage === undefined) {
    return { data: DEFAULT_APP_DATA, warning: null };
  }
  try {
    return deserializeAppData(storage.getItem(STORAGE_KEY));
  } catch {
    return {
      data: DEFAULT_APP_DATA,
      warning: 'امکان خواندن از LocalStorage وجود نداشت؛ وضعیت پیش‌فرض بارگذاری شد.',
    };
  }
}

export function saveAppData(
  data: AppData,
  storage: Storage | undefined = getBrowserStorage(),
): boolean {
  if (storage === undefined) {
    return false;
  }
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

function getBrowserStorage(): Storage | undefined {
  if (typeof window === 'undefined') {
    return undefined;
  }
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

export function createExportPayload(decks: readonly Deck[], cards: readonly Flashcard[]): ExportPayload {
  return {
    version: 1,
    exportedAt: Date.now(),
    decks: [...decks],
    cards: [...cards],
  };
}

export type ImportValidationResult =
  | { ok: true; decks: Deck[]; cards: Flashcard[] }
  | { ok: false; error: string };

export function parseImportPayload(rawJson: string): ImportValidationResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: 'فایل انتخاب‌شده JSON معتبر نیست.' };
  }

  if (!isRecord(parsed)) {
    return { ok: false, error: 'ساختار ریشه فایل JSON نامعتبر است.' };
  }

  if (parsed['version'] !== undefined && parsed['version'] !== 1) {
    return { ok: false, error: 'نسخه فایل خروجی پشتیبانی نمی‌شود.' };
  }

  const rawDecks = parsed['decks'];
  const rawCards = parsed['cards'];

  if (!Array.isArray(rawDecks) || !Array.isArray(rawCards)) {
    return { ok: false, error: 'فایل JSON باید شامل آرایه‌های decks و cards باشد.' };
  }

  const decks: Deck[] = [];
  const deckIds = new Set<string>();
  const deckNames = new Set<string>();

  for (const item of rawDecks) {
    const deck = parseDeck(item);
    if (deck === null) {
      return { ok: false, error: 'یکی از مجموعه‌های داخل فایل ساختار نامعتبر دارد.' };
    }
    const normalizedName = deck.name.toLocaleLowerCase();
    if (deckIds.has(deck.id) || deckNames.has(normalizedName)) {
      return { ok: false, error: 'شناسه یا نام تکراری در مجموعه‌های فایل وجود دارد.' };
    }
    decks.push(deck);
    deckIds.add(deck.id);
    deckNames.add(normalizedName);
  }

  const cards: Flashcard[] = [];
  const cardIds = new Set<string>();

  for (const item of rawCards) {
    const card = parseFlashcard(item);
    if (card === null) {
      return { ok: false, error: 'یکی از کارت‌های داخل فایل ناقص یا نامعتبر است.' };
    }
    if (!deckIds.has(card.deckId)) {
      return { ok: false, error: 'کارتی در فایل به مجموعه‌ای ناموجود اشاره دارد.' };
    }
    if (cardIds.has(card.id)) {
      return { ok: false, error: 'شناسه تکراری در کارت‌های فایل وجود دارد.' };
    }
    cards.push(card);
    cardIds.add(card.id);
  }

  return { ok: true, decks, cards };
}

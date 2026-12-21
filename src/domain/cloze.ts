import type { Flashcard } from '../types/leitner';
import { generateId } from './leitner';

export interface ClozeBlank {
  index: number;
  start: number;
  end: number;
  text: string;
}

export type ClozeParseResult =
  | { ok: true; template: string; blanks: ClozeBlank[] }
  | { ok: false; error: string };

export function parseClozeTemplate(rawTemplate: string): ClozeParseResult {
  const template = rawTemplate.trim();
  if (template.length === 0) {
    return { ok: false, error: 'متن کارت جای خالی نمی‌تواند خالی باشد.' };
  }

  const blanks: ClozeBlank[] = [];
  let cursor = 0;

  while (cursor < template.length) {
    const openIdx = template.indexOf('[[', cursor);
    const closeIdx = template.indexOf(']]', cursor);

    if (closeIdx !== -1 && (openIdx === -1 || closeIdx < openIdx)) {
      return { ok: false, error: 'علامت بسته‌شدن جای خالی (]]) بدون بازشدن وجود دارد.' };
    }

    if (openIdx === -1) {
      break;
    }

    const matchingClose = template.indexOf(']]', openIdx + 2);
    if (matchingClose === -1) {
      return { ok: false, error: 'جای خالی بسته‌نشده ([[ بدون ]]) در متن وجود دارد.' };
    }

    const inner = template.slice(openIdx + 2, matchingClose);
    if (inner.includes('[[')) {
      return { ok: false, error: 'استفاده از جای خالی تودرتو مجاز نیست.' };
    }

    const trimmedInner = inner.trim();
    if (trimmedInner.length === 0) {
      return { ok: false, error: 'عبارت داخل [[ ]] نمی‌تواند خالی باشد.' };
    }

    blanks.push({
      index: blanks.length,
      start: openIdx,
      end: matchingClose + 2,
      text: trimmedInner,
    });

    cursor = matchingClose + 2;
  }

  if (blanks.length === 0) {
    return {
      ok: false,
      error: 'حداقل یک جای خالی با قالب [[عبارت]] در متن وارد کنید.',
    };
  }

  return { ok: true, template, blanks };
}

export function renderClozeQuestion(
  template: string,
  blanks: readonly ClozeBlank[],
  targetIndex: number,
): string {
  let result = '';
  let lastIndex = 0;

  for (const blank of blanks) {
    result += template.slice(lastIndex, blank.start);
    if (blank.index === targetIndex) {
      result += '[......]';
    } else {
      result += blank.text;
    }
    lastIndex = blank.end;
  }

  result += template.slice(lastIndex);
  return result.trim();
}

function buildOccurrenceKeys(texts: readonly string[]): string[] {
  const counts = new Map<string, number>();
  return texts.map((text) => {
    const normalized = text.trim();
    const count = counts.get(normalized) ?? 0;
    counts.set(normalized, count + 1);
    return `${normalized}#${count}`;
  });
}

export type ClozeCreateResult =
  | { ok: true; groupId: string; cards: Flashcard[] }
  | { ok: false; error: string };

export function createClozeCards(
  deckId: string,
  rawTemplate: string,
  now: number = Date.now(),
): ClozeCreateResult {
  const parsed = parseClozeTemplate(rawTemplate);
  if (!parsed.ok) {
    return parsed;
  }

  const groupId = generateId();
  const cards: Flashcard[] = parsed.blanks.map((blank) => ({
    id: generateId(),
    deckId,
    question: renderClozeQuestion(parsed.template, parsed.blanks, blank.index),
    answer: blank.text,
    box: 1,
    nextReviewAt: now,
    createdAt: now,
    cloze: {
      groupId,
      template: parsed.template,
      blankIndex: blank.index,
      blankText: blank.text,
    },
  }));

  return { ok: true, groupId, cards };
}

export type ClozeUpdateResult =
  | { ok: true; updatedCards: Flashcard[]; removedCardIds: string[] }
  | { ok: false; error: string };

export function updateClozeGroupCards(
  deckId: string,
  groupId: string,
  rawTemplate: string,
  existingGroupCards: readonly Flashcard[],
  now: number = Date.now(),
): ClozeUpdateResult {
  const parsed = parseClozeTemplate(rawTemplate);
  if (!parsed.ok) {
    return parsed;
  }

  const sortedExisting = [...existingGroupCards].sort((a, b) => {
    const aIdx = a.cloze?.blankIndex ?? 0;
    const bIdx = b.cloze?.blankIndex ?? 0;
    return aIdx - bIdx;
  });

  const existingKeys = buildOccurrenceKeys(
    sortedExisting.map((card) => card.cloze?.blankText ?? card.answer),
  );
  const existingByKey = new Map<string, Flashcard>();
  for (let i = 0; i < sortedExisting.length; i += 1) {
    const card = sortedExisting[i];
    const key = existingKeys[i];
    if (card !== undefined && key !== undefined) {
      existingByKey.set(key, card);
    }
  }

  const nextKeys = buildOccurrenceKeys(parsed.blanks.map((b) => b.text));
  const usedExistingIds = new Set<string>();
  const updatedCards: Flashcard[] = [];

  for (let i = 0; i < parsed.blanks.length; i += 1) {
    const blank = parsed.blanks[i];
    const key = nextKeys[i];
    if (blank === undefined || key === undefined) {
      continue;
    }

    const question = renderClozeQuestion(parsed.template, parsed.blanks, blank.index);
    const matched = existingByKey.get(key);

    if (matched !== undefined) {
      usedExistingIds.add(matched.id);
      updatedCards.push({
        ...matched,
        question,
        answer: blank.text,
        cloze: {
          groupId,
          template: parsed.template,
          blankIndex: blank.index,
          blankText: blank.text,
        },
      });
    } else {
      updatedCards.push({
        id: generateId(),
        deckId,
        question,
        answer: blank.text,
        box: 1,
        nextReviewAt: now,
        createdAt: now,
        cloze: {
          groupId,
          template: parsed.template,
          blankIndex: blank.index,
          blankText: blank.text,
        },
      });
    }
  }

  const removedCardIds = sortedExisting
    .filter((card) => !usedExistingIds.has(card.id))
    .map((card) => card.id);

  return { ok: true, updatedCards, removedCardIds };
}

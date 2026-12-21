import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { BoxBadge } from '../components/StatusBadge';
import { useLeitner } from '../context/LeitnerContext';
import {
  TIMED_MODE_SECONDS,
  TIMED_WARNING_SECONDS,
  formatDateTimeFa,
  formatDurationMs,
  formatRemainingUntil,
  getDueCardsForDeck,
  getNearestNextReviewAt,
} from '../domain/leitner';
import type { StudyOutcome, StudySummary } from '../types/leitner';

export function StudySessionPage() {
  const { deckId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    decks,
    cards,
    activeSession,
    canUndo,
    canRedo,
    startStudySession,
    recordStudyAnswer,
    endStudySessionEarly,
    cancelActiveSession,
    undoStudyAnswer,
    redoStudyAnswer,
  } = useLeitner();

  const [summary, setSummary] = useState<StudySummary | null>(null);
  const [isAnswerRevealed, setIsAnswerRevealed] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState(TIMED_MODE_SECONDS);

  const deadlineRef = useRef<number>(Date.now() + TIMED_MODE_SECONDS * 1000);
  const submittedKeyRef = useRef<string | null>(null);

  const deck = decks.find((d) => d.id === deckId);
  const autostartMode = searchParams.get('autostart');

  // Auto-start session when navigated with ?autostart=normal|timed
  useEffect(() => {
    if (deckId === undefined || deck === undefined || summary !== null) {
      return;
    }
    if (autostartMode !== 'normal' && autostartMode !== 'timed') {
      return;
    }
    if (activeSession === null) {
      startStudySession(deckId, autostartMode === 'timed');
    }
    setSearchParams({}, { replace: true });
  }, [activeSession, autostartMode, deck, deckId, setSearchParams, startStudySession, summary]);

  const isSessionForThisDeck =
    activeSession !== null && deckId !== undefined && activeSession.deckId === deckId;

  const currentCardId = isSessionForThisDeck
    ? activeSession.cardIds[activeSession.currentIndex]
    : undefined;
  const currentCard =
    currentCardId === undefined ? undefined : cards.find((c) => c.id === currentCardId);

  const activeCardKey =
    isSessionForThisDeck && currentCard !== undefined
      ? `${activeSession.id}:${activeSession.currentIndex}:${currentCard.id}`
      : null;

  const handleAnswer = useCallback(
    (outcome: StudyOutcome, timedOut = false) => {
      if (activeCardKey === null) {
        return;
      }
      if (submittedKeyRef.current === activeCardKey) {
        return;
      }
      submittedKeyRef.current = activeCardKey;

      const completedSummary = recordStudyAnswer(outcome, timedOut);
      setIsAnswerRevealed(false);
      if (completedSummary !== null) {
        setSummary(completedSummary);
      }
    },
    [activeCardKey, recordStudyAnswer],
  );

  // Reset answer reveal and wall-clock deadline whenever active card changes (or on reload)
  useEffect(() => {
    setIsAnswerRevealed(false);
    if (activeCardKey !== null && activeSession?.timedMode) {
      deadlineRef.current = Date.now() + TIMED_MODE_SECONDS * 1000;
      setRemainingSeconds(TIMED_MODE_SECONDS);
    }
  }, [activeCardKey, activeSession?.timedMode]);

  // Wall-clock timer safe across tab switches and cleaned up on unmount/card change
  useEffect(() => {
    if (activeCardKey === null || !activeSession?.timedMode) {
      return;
    }

    const tick = () => {
      const msLeft = deadlineRef.current - Date.now();
      const secsLeft = Math.max(0, Math.ceil(msLeft / 1000));
      setRemainingSeconds(secsLeft);
      if (msLeft <= 0) {
        handleAnswer('wrong', true);
      }
    };

    tick();
    const intervalId = window.setInterval(tick, 200);
    document.addEventListener('visibilitychange', tick);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [activeCardKey, activeSession?.timedMode, handleAnswer]);

  const dueCards = useMemo(
    () => (deckId === undefined ? [] : getDueCardsForDeck(cards, deckId)),
    [cards, deckId],
  );
  const nearestNextReview = useMemo(
    () => (deckId === undefined ? null : getNearestNextReviewAt(cards, deckId)),
    [cards, deckId],
  );

  if (deck === undefined || deckId === undefined) {
    return (
      <div className="empty-state">
        <h1>مجموعه پیدا نشد</h1>
        <p>مجموعه مورد نظر برای مطالعه وجود ندارد.</p>
        <Link to="/decks" className="btn btn-primary">
          بازگشت به مجموعه‌ها
        </Link>
      </div>
    );
  }

  if (summary !== null) {
    return (
      <div className="study-shell">
        <section className="study-card" aria-labelledby="summary-heading">
          <div>
            <p className="page-subtitle">{deck.name}</p>
            <h1 id="summary-heading" className="page-title">
              {summary.endedEarly ? 'پایان زودهنگام جلسه' : 'پایان جلسه مطالعه'}
            </h1>
          </div>

          <div className="summary-grid">
            <div className="summary-metric">
              <span className="summary-metric-value">{summary.correctCount}</span>
              <span className="summary-metric-label">پاسخ درست</span>
            </div>
            <div className="summary-metric">
              <span className="summary-metric-value">{summary.wrongCount}</span>
              <span className="summary-metric-label">پاسخ نادرست</span>
            </div>
            <div className="summary-metric">
              <span className="summary-metric-value">{summary.successRate}٪</span>
              <span className="summary-metric-label">درصد موفقیت</span>
            </div>
            <div className="summary-metric">
              <span className="summary-metric-value">{formatDurationMs(summary.durationMs)}</span>
              <span className="summary-metric-label">مدت جلسه</span>
            </div>
            <div className="summary-metric">
              <span className="summary-metric-value">{summary.changedBoxCount}</span>
              <span className="summary-metric-label">کارت با تغییر جعبه</span>
            </div>
            {summary.timedMode && (
              <div className="summary-metric">
                <span className="summary-metric-value">{summary.timedOutCount}</span>
                <span className="summary-metric-label">تمام‌شده زمان</span>
              </div>
            )}
          </div>

          <div className="form-row">
            <Link to={`/decks/${deck.id}`} className="btn btn-primary">
              مشاهده کارت‌های مجموعه
            </Link>
            <Link to="/decks" className="btn btn-secondary">
              بازگشت به مجموعه‌ها
            </Link>
          </div>
        </section>
      </div>
    );
  }

  // Conflict: another deck has an unfinished session
  if (activeSession !== null && activeSession.deckId !== deckId) {
    const otherDeck = decks.find((d) => d.id === activeSession.deckId);
    return (
      <div className="study-shell">
        <section className="section-card">
          <h1 className="page-title">جلسه نیمه‌تمام دیگری فعال است</h1>
          <p>
            در حال حاضر یک جلسه نیمه‌تمام برای مجموعه{' '}
            <strong>«{otherDeck?.name ?? 'نامشخص'}»</strong> در جریان است. هم‌زمان فقط یک جلسه
            نیمه‌تمام مجاز است.
          </p>
          <div className="form-row">
            {otherDeck !== undefined && (
              <Link to={`/study/${otherDeck.id}`} className="btn btn-primary">
                ادامه جلسه قبلی
              </Link>
            )}
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => {
                cancelActiveSession();
              }}
            >
              لغو جلسه قبلی
            </button>
          </div>
        </section>
      </div>
    );
  }

  // Active session for this deck
  if (isSessionForThisDeck && currentCard !== undefined) {
    const isWarning = activeSession.timedMode && remainingSeconds <= TIMED_WARNING_SECONDS;
    const progressPercent = Math.max(
      0,
      Math.min(100, Math.round((remainingSeconds / TIMED_MODE_SECONDS) * 100)),
    );

    const revealedFullSentence =
      currentCard.cloze !== undefined
        ? currentCard.question.replace('[......]', `«${currentCard.answer}»`)
        : null;

    return (
      <div className="study-shell">
        <div className="study-stats-bar">
          <div>
            <strong>{deck.name}</strong>
          </div>
          <div className="study-stats-metrics">
            <span>
              کارت {activeSession.currentIndex + 1} از {activeSession.cardIds.length}
            </span>
            <span style={{ color: 'var(--color-success)' }}>
              درست: {activeSession.correctCount}
            </span>
            <span style={{ color: 'var(--color-danger)' }}>
              غلط: {activeSession.wrongCount}
            </span>
          </div>
        </div>

        {activeSession.timedMode && (
          <div
            className={isWarning ? 'timer-box timer-box-warning' : 'timer-box'}
            role="status"
            aria-live="polite"
          >
            <span>زمان باقی‌مانده: {remainingSeconds} ثانیه</span>
            <div className="timer-track" aria-hidden="true">
              <div className="timer-fill" style={{ width: `${progressPercent}%` }} />
            </div>
            {isWarning && <span>عجله کنید!</span>}
          </div>
        )}

        <article className="study-card">
          <div className="item-card-header">
            <BoxBadge box={currentCard.box} />
            {currentCard.cloze !== undefined && (
              <span className="badge badge-cloze">کارت جای خالی</span>
            )}
          </div>

          <div className="study-question">{currentCard.question}</div>

          {isAnswerRevealed && (
            <div className="study-answer-panel">
              <div style={{ fontWeight: 700, marginBlockEnd: '0.25rem' }}>
                پاسخ: {currentCard.answer}
              </div>
              {revealedFullSentence !== null && (
                <div style={{ fontSize: 'var(--text-sm)', color: 'var(--color-text-muted)' }}>
                  جمله کامل: {revealedFullSentence}
                </div>
              )}
            </div>
          )}

          {!isAnswerRevealed ? (
            <div className="study-actions">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setIsAnswerRevealed(true)}
              >
                نمایش پاسخ
              </button>
            </div>
          ) : (
            <div className="study-actions">
              <button
                type="button"
                className="btn btn-success"
                onClick={() => handleAnswer('correct', false)}
              >
                بلد بودم
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => handleAnswer('wrong', false)}
              >
                بلد نبودم
              </button>
            </div>
          )}
        </article>

        <div className="study-secondary-actions">
          {!activeSession.timedMode ? (
            <div className="form-row">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={!canUndo}
                onClick={() => {
                  if (undoStudyAnswer()) {
                    submittedKeyRef.current = null;
                    setIsAnswerRevealed(false);
                  }
                }}
              >
                بازگشت پاسخ قبلی (Undo)
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={!canRedo}
                onClick={() => {
                  if (redoStudyAnswer()) {
                    submittedKeyRef.current = null;
                    setIsAnswerRevealed(false);
                  }
                }}
              >
                اعمال دوباره (Redo)
              </button>
            </div>
          ) : (
            <span className="field-hint">امکان Undo/Redo در حالت زمان‌دار غیرفعال است.</span>
          )}

          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => {
              const earlySummary = endStudySessionEarly();
              if (earlySummary !== null) {
                setSummary(earlySummary);
              }
            }}
          >
            پایان زودهنگام جلسه
          </button>
        </div>
      </div>
    );
  }

  // No active session yet
  if (dueCards.length === 0) {
    return (
      <div className="study-shell">
        <div className="empty-state">
          <h1>کارت سررسیدشده‌ای برای «{deck.name}» وجود ندارد</h1>
          {nearestNextReview !== null ? (
            <p>
              نزدیک‌ترین مرور بعدی: <strong>{formatDateTimeFa(nearestNextReview)}</strong> (
              {formatRemainingUntil(nearestNextReview)})
            </p>
          ) : (
            <p>هنوز هیچ کارتی در این مجموعه ثبت نشده است.</p>
          )}
          <div className="form-row" style={{ justifyContent: 'center' }}>
            <Link to={`/decks/${deck.id}`} className="btn btn-primary">
              مدیریت کارت‌ها
            </Link>
            <Link to="/decks" className="btn btn-secondary">
              بازگشت به مجموعه‌ها
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="study-shell">
      <section className="section-card">
        <h1 className="page-title">آماده شروع مطالعه: {deck.name}</h1>
        <p className="page-subtitle" style={{ marginBlockEnd: '1rem' }}>
          {dueCards.length} کارت سررسیدشده به ترتیب قدیمی‌ترین زمان مرور آماده نمایش هستند.
        </p>
        <div className="form-row">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => startStudySession(deck.id, false)}
          >
            شروع جلسه عادی (با Undo/Redo)
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => startStudySession(deck.id, true)}
          >
            شروع جلسه زمان‌دار (۱۵ ثانیه برای هر کارت)
          </button>
        </div>
      </section>
    </div>
  );
}

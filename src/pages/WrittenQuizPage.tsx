import { useId, useMemo, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useLeitner } from '../context/LeitnerContext';
import { evaluateWrittenAnswer } from '../domain/writtenQuiz';
import type { WrittenQuizMistake, WrittenQuizResult } from '../types/leitner';

export function WrittenQuizPage() {
  const { deckId } = useParams();
  const { decks, cards } = useLeitner();

  const deck = decks.find((d) => d.id === deckId);
  const deckCards = useMemo(
    () => cards.filter((c) => c.deckId === deckId),
    [cards, deckId],
  );

  const [currentIndex, setCurrentIndex] = useState(0);
  const [typedAnswer, setTypedAnswer] = useState('');
  const [checkedFeedback, setCheckedFeedback] = useState<{
    isCorrect: boolean;
    expectedAnswer: string;
    userAnswer: string;
  } | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [mistakes, setMistakes] = useState<WrittenQuizMistake[]>([]);
  const [result, setResult] = useState<WrittenQuizResult | null>(null);

  const answerInputId = useId();

  if (deck === undefined || deckId === undefined) {
    return (
      <div className="empty-state">
        <h1>مجموعه پیدا نشد</h1>
        <Link to="/decks" className="btn btn-primary">
          بازگشت به مجموعه‌ها
        </Link>
      </div>
    );
  }

  if (deckCards.length === 0) {
    return (
      <div className="empty-state">
        <h1>آزمون نوشتاری: {deck.name}</h1>
        <p>این مجموعه هنوز هیچ کارتی برای آزمون ندارد.</p>
        <Link to={`/decks/${deck.id}`} className="btn btn-primary">
          افزودن کارت
        </Link>
      </div>
    );
  }

  if (result !== null) {
    return (
      <div className="study-shell">
        <section className="section-card">
          <h1 className="page-title">نتیجه آزمون نوشتاری: {deck.name}</h1>
          <p className="page-subtitle">
            این آزمون تمرینی بود و جعبه یا زمان مرور کارت‌ها را تغییر نداد.
          </p>

          <div className="summary-grid">
            <div className="summary-metric">
              <span className="summary-metric-value">{result.correctCount}</span>
              <span className="summary-metric-label">پاسخ درست</span>
            </div>
            <div className="summary-metric">
              <span className="summary-metric-value">{result.wrongCount}</span>
              <span className="summary-metric-label">پاسخ نادرست</span>
            </div>
            <div className="summary-metric">
              <span className="summary-metric-value">{result.totalCards}</span>
              <span className="summary-metric-label">کل کارت‌ها</span>
            </div>
          </div>

          {result.mistakes.length > 0 ? (
            <div>
              <h2 style={{ fontSize: 'var(--text-lg)' }}>مرور اشتباهات</h2>
              <ul className="mistake-list">
                {result.mistakes.map((mistake) => (
                  <li key={mistake.cardId} className="mistake-item">
                    <div style={{ fontWeight: 700, marginBlockEnd: '0.25rem' }}>
                      سوال: {mistake.question}
                    </div>
                    <div style={{ color: 'var(--color-danger)' }}>
                      پاسخ شما: {mistake.userAnswer || '— (خالی)'}
                    </div>
                    <div style={{ color: 'var(--color-success)' }}>
                      پاسخ درست: {mistake.correctAnswer}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="banner banner-success">
              <span>عالی! به همه سوالات آزمون نوشتاری پاسخ درست دادید.</span>
            </div>
          )}

          <div className="form-row" style={{ marginBlockStart: '1.25rem' }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setCurrentIndex(0);
                setTypedAnswer('');
                setCheckedFeedback(null);
                setCorrectCount(0);
                setMistakes([]);
                setResult(null);
              }}
            >
              تکرار آزمون
            </button>
            <Link to={`/decks/${deck.id}`} className="btn btn-secondary">
              بازگشت به مجموعه
            </Link>
          </div>
        </section>
      </div>
    );
  }

  const currentCard = deckCards[currentIndex];
  if (currentCard === undefined) {
    return null;
  }

  function handleCheckAnswer(event: FormEvent) {
    event.preventDefault();
    if (currentCard === undefined || checkedFeedback !== null) {
      return;
    }
    const evaluation = evaluateWrittenAnswer(currentCard, typedAnswer);
    if (evaluation.isCorrect) {
      setCorrectCount((c) => c + 1);
    } else {
      setMistakes((prev) => [
        ...prev,
        {
          cardId: currentCard.id,
          question: currentCard.question,
          userAnswer: evaluation.normalizedUserAnswer,
          correctAnswer: evaluation.expectedAnswer,
        },
      ]);
    }
    setCheckedFeedback({
      isCorrect: evaluation.isCorrect,
      expectedAnswer: evaluation.expectedAnswer,
      userAnswer: evaluation.normalizedUserAnswer,
    });
  }

  function handleNext() {
    if (deckId === undefined) return;
    const nextIndex = currentIndex + 1;
    if (nextIndex >= deckCards.length) {
      setResult({
        deckId,
        totalCards: deckCards.length,
        correctCount,
        wrongCount: mistakes.length,
        mistakes,
      });
      return;
    }
    setCurrentIndex(nextIndex);
    setTypedAnswer('');
    setCheckedFeedback(null);
  }

  return (
    <div className="study-shell">
      <div className="study-stats-bar">
        <strong>آزمون نوشتاری: {deck.name}</strong>
        <span>
          سوال {currentIndex + 1} از {deckCards.length}
        </span>
      </div>

      <article className="study-card">
        <div className="study-question">{currentCard.question}</div>

        <form className="form-stack" onSubmit={handleCheckAnswer}>
          <div className="field">
            <label htmlFor={answerInputId}>پاسخ خود را بنویسید</label>
            <input
              id={answerInputId}
              type="text"
              className="input"
              value={typedAnswer}
              onChange={(e) => setTypedAnswer(e.target.value)}
              disabled={checkedFeedback !== null}
              placeholder="پاسخ را تایپ کنید (فاصله‌های ابتدا و انتها نادیده گرفته می‌شوند)"
              autoFocus
            />
          </div>

          {checkedFeedback === null ? (
            <button type="submit" className="btn btn-primary">
              بررسی پاسخ
            </button>
          ) : (
            <div className="form-stack">
              <div
                className={checkedFeedback.isCorrect ? 'banner banner-success' : 'banner banner-error'}
                role="status"
                style={{ marginBlockEnd: 0 }}
              >
                <div>
                  <strong>
                    {checkedFeedback.isCorrect ? 'پاسخ شما درست بود!' : 'پاسخ نادرست بود.'}
                  </strong>
                  <div>پاسخ درست: {checkedFeedback.expectedAnswer}</div>
                </div>
              </div>
              <button type="button" className="btn btn-primary" onClick={handleNext}>
                {currentIndex + 1 >= deckCards.length ? 'مشاهده نتیجه نهایی' : 'کارت بعدی'}
              </button>
            </div>
          )}
        </form>
      </article>
    </div>
  );
}

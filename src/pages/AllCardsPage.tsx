import { useId, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { Link } from 'react-router-dom';
import { BoxBadge, ReviewStatusBadge } from '../components/StatusBadge';
import { useLeitner } from '../context/LeitnerContext';
import { filterCards } from '../domain/searchFilter';
import { createExportPayload } from '../storage/storage';
import type { ReviewFilter } from '../types/leitner';

export function AllCardsPage() {
  const { decks, cards, importDataJson } = useLeitner();

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<ReviewFilter>('all');
  const [importFeedback, setImportFeedback] = useState<{
    kind: 'success' | 'error';
    message: string;
  } | null>(null);

  const searchId = useId();
  const filterId = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const deckNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const deck of decks) {
      map.set(deck.id, deck.name);
    }
    return map;
  }, [decks]);

  const filteredCards = useMemo(
    () => filterCards(cards, query, statusFilter),
    [cards, query, statusFilter],
  );

  function handleExportJson() {
    const payload = createExportPayload(decks, cards);
    const jsonString = JSON.stringify(payload, null, 2);
    const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dateStamp = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `leitner-export-${dateStamp}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  async function handleImportFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file === undefined) {
      return;
    }

    try {
      const text = await file.text();
      const result = importDataJson(text);
      if (!result.ok) {
        setImportFeedback({ kind: 'error', message: result.error });
      } else {
        setImportFeedback({
          kind: 'success',
          message: 'مجموعه‌ها و فلش‌کارت‌ها با موفقیت از فایل JSON وارد شدند.',
        });
      }
    } catch {
      setImportFeedback({
        kind: 'error',
        message: 'خواندن فایل انتخاب‌شده ممکن نبود.',
      });
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">همه کارت‌ها</h1>
          <p className="page-subtitle">
            جست‌وجو در سوال و پاسخ، فیلتر وضعیت مرور و خروجی یا ورود فایل JSON.
          </p>
        </div>

        <div className="form-row">
          <button type="button" className="btn btn-secondary" onClick={handleExportJson}>
            خروجی JSON
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => fileInputRef.current?.click()}
          >
            ورود از JSON
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className="visually-hidden"
            aria-label="انتخاب فایل JSON برای ورود داده‌ها"
            onChange={handleImportFile}
          />
        </div>
      </div>

      {importFeedback !== null && (
        <div
          className={
            importFeedback.kind === 'success' ? 'banner banner-success' : 'banner banner-error'
          }
          role="alert"
        >
          <span>{importFeedback.message}</span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setImportFeedback(null)}
          >
            بستن
          </button>
        </div>
      )}

      <section className="section-card" aria-label="جست‌وجو و فیلتر کارت‌ها">
        <search>
          <form className="form-row" onSubmit={(e) => e.preventDefault()}>
            <div className="field">
              <label htmlFor={searchId}>جست‌وجو بر اساس سوال یا پاسخ</label>
              <input
                id={searchId}
                type="search"
                className="input"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="متن فارسی یا انگلیسی را وارد کنید..."
              />
            </div>

            <div className="field" style={{ maxWidth: '16rem' }}>
              <label htmlFor={filterId}>وضعیت مرور</label>
              <select
                id={filterId}
                className="select"
                value={statusFilter}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === 'all' || val === 'due' || val === 'not_due') {
                    setStatusFilter(val);
                  }
                }}
              >
                <option value="all">همه کارت‌ها ({cards.length})</option>
                <option value="due">سررسیدشده</option>
                <option value="not_due">سررسیدنشده</option>
              </select>
            </div>

            {(query.length > 0 || statusFilter !== 'all') && (
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  setQuery('');
                  setStatusFilter('all');
                }}
              >
                پاک‌کردن فیلتر
              </button>
            )}
          </form>
        </search>
      </section>

      {cards.length === 0 ? (
        <div className="empty-state">
          <h2>هیچ کارتی وجود ندارد</h2>
          <p>ابتدا یک مجموعه بسازید یا یک فایل JSON معتبر وارد کنید.</p>
          <Link to="/decks" className="btn btn-primary">
            رفتن به مجموعه‌ها
          </Link>
        </div>
      ) : filteredCards.length === 0 ? (
        <div className="empty-state">
          <h2>کارتی با این جست‌وجو یا فیلتر پیدا نشد</h2>
          <p>عبارت جست‌وجو یا فیلتر وضعیت مرور را تغییر دهید.</p>
        </div>
      ) : (
        <div className="card-grid">
          {filteredCards.map((card) => {
            const deckName = deckNameById.get(card.deckId) ?? 'مجموعه نامشخص';
            return (
              <article key={card.id} className="item-card">
                <div className="item-card-header">
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                    <BoxBadge box={card.box} />
                    {card.cloze !== undefined && (
                      <span className="badge badge-cloze">جای خالی</span>
                    )}
                  </div>
                  <ReviewStatusBadge card={card} />
                </div>

                <div>
                  <p className="page-subtitle" style={{ marginBlockEnd: '0.25rem' }}>
                    مجموعه: <Link to={`/decks/${card.deckId}`}>{deckName}</Link>
                  </p>
                  <h2 className="item-card-title" style={{ marginBlockEnd: '0.35rem' }}>
                    {card.question}
                  </h2>
                  <p style={{ margin: 0, color: 'var(--color-text-muted)', overflowWrap: 'anywhere' }}>
                    پاسخ: <strong>{card.answer}</strong>
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

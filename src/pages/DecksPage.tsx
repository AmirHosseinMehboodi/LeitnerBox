import { useId, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useLeitner } from '../context/LeitnerContext';
import { isCardDue } from '../domain/leitner';

export function DecksPage() {
  const { decks, cards, activeSession, settings, addDeck, renameDeck, deleteDeck } = useLeitner();
  const navigate = useNavigate();

  const [newDeckName, setNewDeckName] = useState('');
  const [createError, setCreateError] = useState<string | null>(null);

  const [editingDeckId, setEditingDeckId] = useState<string | null>(null);
  const [editDeckName, setEditDeckName] = useState('');
  const [editError, setEditError] = useState<string | null>(null);

  const [deckPendingDelete, setDeckPendingDelete] = useState<{ id: string; name: string } | null>(
    null,
  );

  const createInputId = useId();
  const createErrorId = useId();
  const editInputId = useId();

  const deckStats = useMemo(() => {
    const now = Date.now();
    const map = new Map<string, { total: number; due: number }>();
    for (const deck of decks) {
      map.set(deck.id, { total: 0, due: 0 });
    }
    for (const card of cards) {
      const entry = map.get(card.deckId);
      if (entry === undefined) continue;
      entry.total += 1;
      if (isCardDue(card, now)) {
        entry.due += 1;
      }
    }
    return map;
  }, [decks, cards]);

  function handleCreateDeck(event: FormEvent) {
    event.preventDefault();
    const result = addDeck(newDeckName);
    if (!result.ok) {
      setCreateError(result.error);
      return;
    }
    setNewDeckName('');
    setCreateError(null);
  }

  function startEditDeck(deckId: string, currentName: string) {
    setEditingDeckId(deckId);
    setEditDeckName(currentName);
    setEditError(null);
  }

  function handleRenameSubmit(event: FormEvent, deckId: string) {
    event.preventDefault();
    const result = renameDeck(deckId, editDeckName);
    if (!result.ok) {
      setEditError(result.error);
      return;
    }
    setEditingDeckId(null);
    setEditError(null);
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">مجموعه‌ها</h1>
          <p className="page-subtitle">
            مجموعه فلش‌کارت‌های خود را بسازید، مرور روزانه را آغاز کنید یا آزمون نوشتاری بدهید.
          </p>
        </div>
      </div>

      <section className="section-card" aria-labelledby="create-deck-heading">
        <h2 id="create-deck-heading" style={{ fontSize: 'var(--text-lg)', marginBlockEnd: '0.75rem' }}>
          ایجاد مجموعه جدید
        </h2>
        <form className="form-row" onSubmit={handleCreateDeck} noValidate>
          <div className="field">
            <label htmlFor={createInputId}>
              نام مجموعه <span aria-hidden="true">*</span>
            </label>
            <input
              id={createInputId}
              type="text"
              className="input"
              value={newDeckName}
              onChange={(e) => {
                setNewDeckName(e.target.value);
                if (createError !== null) setCreateError(null);
              }}
              aria-invalid={createError !== null}
              aria-describedby={createError !== null ? createErrorId : undefined}
              placeholder="مثلاً: لغات انگلیسی، ساختار داده‌ها..."
              required
            />
            {createError !== null && (
              <p id={createErrorId} className="field-error" role="alert">
                {createError}
              </p>
            )}
          </div>
          <button type="submit" className="btn btn-primary">
            افزودن مجموعه
          </button>
        </form>
      </section>

      {decks.length === 0 ? (
        <div className="empty-state">
          <h2>هنوز هیچ مجموعه‌ای نساخته‌اید</h2>
          <p>از فرم بالا اولین مجموعه خود را ایجاد کنید تا بتوانید فلش‌کارت اضافه کنید.</p>
        </div>
      ) : (
        <div className="card-grid">
          {decks.map((deck) => {
            const stats = deckStats.get(deck.id) ?? { total: 0, due: 0 };
            const isEditing = editingDeckId === deck.id;
            const hasActiveHere = activeSession?.deckId === deck.id;

            return (
              <article key={deck.id} className="item-card">
                <div className="item-card-header">
                  {isEditing ? (
                    <form
                      className="form-stack"
                      style={{ width: '100%' }}
                      onSubmit={(e) => handleRenameSubmit(e, deck.id)}
                      noValidate
                    >
                      <div className="field">
                        <label htmlFor={editInputId} className="visually-hidden">
                          نام جدید مجموعه
                        </label>
                        <input
                          id={editInputId}
                          type="text"
                          className="input"
                          value={editDeckName}
                          onChange={(e) => {
                            setEditDeckName(e.target.value);
                            if (editError !== null) setEditError(null);
                          }}
                          aria-invalid={editError !== null}
                          autoFocus
                        />
                        {editError !== null && (
                          <p className="field-error" role="alert">
                            {editError}
                          </p>
                        )}
                      </div>
                      <div className="form-row">
                        <button type="submit" className="btn btn-primary btn-sm">
                          ذخیره
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => setEditingDeckId(null)}
                        >
                          انصراف
                        </button>
                      </div>
                    </form>
                  ) : (
                    <>
                      <h2 className="item-card-title">{deck.name}</h2>
                      <div style={{ display: 'flex', gap: '0.25rem' }}>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => startEditDeck(deck.id, deck.name)}
                        >
                          ویرایش
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          style={{ color: 'var(--color-danger)' }}
                          onClick={() => setDeckPendingDelete({ id: deck.id, name: deck.name })}
                        >
                          حذف
                        </button>
                      </div>
                    </>
                  )}
                </div>

                <div className="item-card-meta">
                  <span>کل کارت‌ها: {stats.total}</span>
                  <span>•</span>
                  <span className={stats.due > 0 ? 'badge badge-due' : 'badge badge-scheduled'}>
                    آماده مرور: {stats.due}
                  </span>
                </div>

                <footer className="item-card-footer">
                  <Link to={`/decks/${deck.id}`} className="btn btn-secondary btn-sm">
                    مدیریت کارت‌ها
                  </Link>

                  {hasActiveHere ? (
                    <Link to={`/study/${deck.id}`} className="btn btn-primary btn-sm">
                      ادامه جلسه فعال
                    </Link>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() =>
                        navigate(
                          `/study/${deck.id}?autostart=${settings.defaultTimedMode ? 'timed' : 'normal'}`,
                        )
                      }
                    >
                      شروع مطالعه
                    </button>
                  )}

                  {!hasActiveHere && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => navigate(`/study/${deck.id}?autostart=timed`)}
                    >
                      زمان‌دار (۱۵ ثانیه)
                    </button>
                  )}

                  <Link to={`/quiz/${deck.id}`} className="btn btn-ghost btn-sm">
                    آزمون نوشتاری
                  </Link>
                </footer>
              </article>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={deckPendingDelete !== null}
        title="حذف مجموعه"
        message={
          deckPendingDelete !== null
            ? `آیا از حذف مجموعه «${deckPendingDelete.name}» مطمئن هستید؟ همه کارت‌ها و جلسه نیمه‌تمام مرتبط با آن نیز حذف می‌شوند.`
            : ''
        }
        confirmLabel="حذف مجموعه"
        onConfirm={() => {
          if (deckPendingDelete !== null) {
            deleteDeck(deckPendingDelete.id);
          }
          setDeckPendingDelete(null);
        }}
        onCancel={() => setDeckPendingDelete(null)}
      />
    </div>
  );
}

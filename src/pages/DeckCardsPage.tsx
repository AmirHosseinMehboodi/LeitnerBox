import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CardEditor, type CardEditorPayload } from '../components/CardEditor';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { BoxBadge, ReviewStatusBadge } from '../components/StatusBadge';
import { useLeitner } from '../context/LeitnerContext';
import { isCardDue } from '../domain/leitner';
import type { Flashcard } from '../types/leitner';

export function DeckCardsPage() {
  const { deckId } = useParams();
  const navigate = useNavigate();
  const {
    decks,
    cards,
    activeSession,
    settings,
    addBasicCard,
    updateBasicCard,
    addClozeCardGroup,
    updateClozeCardGroup,
    deleteCard,
  } = useLeitner();

  const deck = decks.find((d) => d.id === deckId);
  const deckCards = useMemo(
    () => cards.filter((c) => c.deckId === deckId),
    [cards, deckId],
  );

  const [editingCard, setEditingCard] = useState<Flashcard | null>(null);
  const [cardPendingDelete, setCardPendingDelete] = useState<Flashcard | null>(null);

  if (deck === undefined || deckId === undefined) {
    return (
      <div className="empty-state">
        <h1>مجموعه پیدا نشد</h1>
        <p>ممکن است این مجموعه حذف شده باشد یا آدرس اشتباه باشد.</p>
        <Link to="/decks" className="btn btn-primary">
          بازگشت به مجموعه‌ها
        </Link>
      </div>
    );
  }

  const dueCount = deckCards.filter((card) => isCardDue(card)).length;
  const hasActiveHere = activeSession?.deckId === deck.id;

  function handleAddSubmit(payload: CardEditorPayload): { ok: true } | { ok: false; error: string } {
    if (deckId === undefined) {
      return { ok: false, error: 'شناسه مجموعه نامعتبر است.' };
    }
    if (payload.mode === 'basic') {
      return addBasicCard(deckId, payload.question, payload.answer);
    }
    return addClozeCardGroup(deckId, payload.template);
  }

  function handleEditSubmit(
    card: Flashcard,
    payload: CardEditorPayload,
  ): { ok: true } | { ok: false; error: string } {
    if (payload.mode === 'basic') {
      const result = updateBasicCard(card.id, payload.question, payload.answer);
      if (result.ok) setEditingCard(null);
      return result;
    }
    if (card.cloze === undefined || deckId === undefined) {
      return { ok: false, error: 'اطلاعات جای خالی کارت نامعتبر است.' };
    }
    const result = updateClozeCardGroup(deckId, card.cloze.groupId, payload.template);
    if (result.ok) setEditingCard(null);
    return result;
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <p className="page-subtitle">
            <Link to="/decks">مجموعه‌ها</Link> / فلش‌کارت‌ها
          </p>
          <h1 className="page-title">{deck.name}</h1>
          <p className="page-subtitle">
            {deckCards.length} کارت کل • {dueCount} کارت آماده مرور
          </p>
        </div>

        <div className="form-row">
          {hasActiveHere ? (
            <Link to={`/study/${deck.id}`} className="btn btn-primary">
              ادامه جلسه فعال
            </Link>
          ) : (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() =>
                navigate(
                  `/study/${deck.id}?autostart=${settings.defaultTimedMode ? 'timed' : 'normal'}`,
                )
              }
            >
              شروع مطالعه
            </button>
          )}
          <Link to={`/quiz/${deck.id}`} className="btn btn-secondary">
            آزمون نوشتاری
          </Link>
        </div>
      </div>

      <section className="section-card" aria-labelledby="add-card-heading">
        <h2 id="add-card-heading" style={{ fontSize: 'var(--text-lg)', marginBlockEnd: '0.75rem' }}>
          افزودن فلش‌کارت جدید
        </h2>
        <CardEditor submitLabel="افزودن کارت به جعبه ۱" onSubmit={handleAddSubmit} />
      </section>

      {editingCard !== null && (
        <section className="section-card" aria-labelledby="edit-card-heading">
          <h2 id="edit-card-heading" style={{ fontSize: 'var(--text-lg)', marginBlockEnd: '0.75rem' }}>
            {editingCard.cloze !== undefined
              ? 'ویرایش متن کارت جای خالی (Cloze)'
              : 'ویرایش فلش‌کارت'}
          </h2>
          <CardEditor
            key={editingCard.id}
            initialMode={editingCard.cloze !== undefined ? 'cloze' : 'basic'}
            lockMode
            initialQuestion={editingCard.question}
            initialAnswer={editingCard.answer}
            initialTemplate={editingCard.cloze?.template ?? ''}
            submitLabel="ذخیره تغییرات"
            onSubmit={(payload) => handleEditSubmit(editingCard, payload)}
            onCancel={() => setEditingCard(null)}
          />
        </section>
      )}

      {deckCards.length === 0 ? (
        <div className="empty-state">
          <h2>این مجموعه هنوز کارتی ندارد</h2>
          <p>اولین فلش‌کارت عادی یا جای خالی خود را از فرم بالا بسازید.</p>
        </div>
      ) : (
        <div className="card-grid">
          {deckCards.map((card) => (
            <article key={card.id} className="item-card">
              <div className="item-card-header">
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                  <BoxBadge box={card.box} />
                  {card.cloze !== undefined && <span className="badge badge-cloze">جای خالی</span>}
                </div>
                <ReviewStatusBadge card={card} />
              </div>

              <div>
                <h3 className="item-card-title" style={{ marginBlockEnd: '0.35rem' }}>
                  {card.question}
                </h3>
                <p style={{ margin: 0, color: 'var(--color-text-muted)', overflowWrap: 'anywhere' }}>
                  پاسخ: <strong>{card.answer}</strong>
                </p>
              </div>

              <footer className="item-card-footer">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setEditingCard(card)}
                >
                  ویرایش
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  style={{ color: 'var(--color-danger)' }}
                  onClick={() => setCardPendingDelete(card)}
                >
                  حذف
                </button>
              </footer>
            </article>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={cardPendingDelete !== null}
        title="حذف فلش‌کارت"
        message={
          cardPendingDelete !== null
            ? `آیا از حذف کارت «${cardPendingDelete.question}» مطمئن هستید؟`
            : ''
        }
        confirmLabel="حذف کارت"
        onConfirm={() => {
          if (cardPendingDelete !== null) {
            if (editingCard?.id === cardPendingDelete.id) {
              setEditingCard(null);
            }
            deleteCard(cardPendingDelete.id);
          }
          setCardPendingDelete(null);
        }}
        onCancel={() => setCardPendingDelete(null)}
      />
    </div>
  );
}

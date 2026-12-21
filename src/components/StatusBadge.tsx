import { formatDateTimeFa, isCardDue } from '../domain/leitner';
import type { BoxNumber, Flashcard } from '../types/leitner';

export function BoxBadge({ box }: { box: BoxNumber }) {
  return <span className="badge badge-box">جعبه {box}</span>;
}

export function ReviewStatusBadge({ card }: { card: Flashcard }) {
  const due = isCardDue(card);
  if (due) {
    return <span className="badge badge-due">آماده مرور</span>;
  }
  return (
    <span className="badge badge-scheduled" title={formatDateTimeFa(card.nextReviewAt)}>
      مرور بعدی: {formatDateTimeFa(card.nextReviewAt)}
    </span>
  );
}

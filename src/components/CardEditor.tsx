import { useId, useMemo, useState, type FormEvent } from 'react';
import { parseClozeTemplate, renderClozeQuestion } from '../domain/cloze';

interface BasicSubmitPayload {
  mode: 'basic';
  question: string;
  answer: string;
}

interface ClozeSubmitPayload {
  mode: 'cloze';
  template: string;
}

export type CardEditorPayload = BasicSubmitPayload | ClozeSubmitPayload;

interface CardEditorProps {
  initialMode?: 'basic' | 'cloze';
  lockMode?: boolean;
  initialQuestion?: string;
  initialAnswer?: string;
  initialTemplate?: string;
  submitLabel: string;
  onSubmit: (payload: CardEditorPayload) => { ok: true } | { ok: false; error: string };
  onCancel?: () => void;
}

export function CardEditor({
  initialMode = 'basic',
  lockMode = false,
  initialQuestion = '',
  initialAnswer = '',
  initialTemplate = '',
  submitLabel,
  onSubmit,
  onCancel,
}: CardEditorProps) {
  const [mode, setMode] = useState<'basic' | 'cloze'>(initialMode);
  const [question, setQuestion] = useState(initialQuestion);
  const [answer, setAnswer] = useState(initialAnswer);
  const [template, setTemplate] = useState(initialTemplate);
  const [error, setError] = useState<string | null>(null);

  const qId = useId();
  const aId = useId();
  const tId = useId();
  const errId = useId();

  const clozePreview = useMemo(() => {
    if (mode !== 'cloze' || template.trim().length === 0) {
      return null;
    }
    return parseClozeTemplate(template);
  }, [mode, template]);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const result =
      mode === 'basic'
        ? onSubmit({ mode: 'basic', question, answer })
        : onSubmit({ mode: 'cloze', template });

    if (!result.ok) {
      setError(result.error);
      return;
    }

    setError(null);
    if (!lockMode) {
      setQuestion('');
      setAnswer('');
      setTemplate('');
    }
  }

  return (
    <form className="form-stack" onSubmit={handleSubmit} noValidate>
      {!lockMode && (
        <fieldset className="radio-group">
          <legend>نوع فلش‌کارت</legend>
          <label className="radio-option">
            <input
              type="radio"
              name="card-kind"
              value="basic"
              checked={mode === 'basic'}
              onChange={() => {
                setMode('basic');
                setError(null);
              }}
            />
            <span>کارت عادی (سوال و پاسخ)</span>
          </label>
          <label className="radio-option">
            <input
              type="radio"
              name="card-kind"
              value="cloze"
              checked={mode === 'cloze'}
              onChange={() => {
                setMode('cloze');
                setError(null);
              }}
            />
            <span>کارت جای خالی (Cloze)</span>
          </label>
        </fieldset>
      )}

      {mode === 'basic' ? (
        <>
          <div className="field">
            <label htmlFor={qId}>
              سوال <span aria-hidden="true">*</span>
            </label>
            <textarea
              id={qId}
              className="textarea"
              value={question}
              onChange={(e) => {
                setQuestion(e.target.value);
                if (error !== null) setError(null);
              }}
              aria-invalid={error !== null && question.trim().length === 0}
              aria-describedby={error !== null ? errId : undefined}
              placeholder="مثلاً: پایتخت ایران کجاست؟"
              required
            />
          </div>

          <div className="field">
            <label htmlFor={aId}>
              پاسخ <span aria-hidden="true">*</span>
            </label>
            <textarea
              id={aId}
              className="textarea"
              value={answer}
              onChange={(e) => {
                setAnswer(e.target.value);
                if (error !== null) setError(null);
              }}
              aria-invalid={error !== null && answer.trim().length === 0}
              aria-describedby={error !== null ? errId : undefined}
              placeholder="مثلاً: تهران"
              required
            />
          </div>
        </>
      ) : (
        <div className="field">
          <label htmlFor={tId}>
            متن با جای خالی <span aria-hidden="true">*</span>
          </label>
          <textarea
            id={tId}
            className="textarea"
            value={template}
            onChange={(e) => {
              setTemplate(e.target.value);
              if (error !== null) setError(null);
            }}
            aria-invalid={error !== null || (clozePreview !== null && !clozePreview.ok)}
            aria-describedby={`${tId}-hint`}
            placeholder="مثلاً: پایتخت ایران [[تهران]] و پایتخت ژاپن [[توکیو]] است"
            required
          />
          <p id={`${tId}-hint`} className="field-hint">
            هر عبارت داخل [[ ]] یک کارت جداگانه می‌سازد. با ویرایش متن، جعبه و زمان مرور جای خالی‌های
            ثابت دست‌نخورده می‌ماند.
          </p>

          {clozePreview !== null && clozePreview.ok && (
            <div className="banner banner-info" style={{ marginBlockEnd: 0 }}>
              <div>
                <strong>پیش‌نمایش ({clozePreview.blanks.length} کارت):</strong>
                <ul style={{ margin: '0.35rem 0 0', paddingInlineStart: '1.25rem' }}>
                  {clozePreview.blanks.map((blank) => (
                    <li key={blank.index}>
                      {renderClozeQuestion(clozePreview.template, clozePreview.blanks, blank.index)}{' '}
                      ← <strong>{blank.text}</strong>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>
      )}

      {error !== null && (
        <p id={errId} className="field-error" role="alert">
          {error}
        </p>
      )}

      <div className="form-row">
        <button type="submit" className="btn btn-primary">
          {submitLabel}
        </button>
        {onCancel !== undefined && (
          <button type="button" className="btn btn-secondary" onClick={onCancel}>
            انصراف
          </button>
        )}
      </div>
    </form>
  );
}

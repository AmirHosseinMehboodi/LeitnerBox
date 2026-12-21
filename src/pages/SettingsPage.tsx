import { useState } from 'react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useLeitner } from '../context/LeitnerContext';
import { BOX_INTERVALS } from '../domain/leitner';
import type { BoxNumber } from '../types/leitner';

const BOX_LIST: BoxNumber[] = [1, 2, 3, 4, 5];

export function SettingsPage() {
  const { settings, updateSettings, resetAllData } = useLeitner();
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const unitLabel = settings.useMinuteIntervals ? 'دقیقه' : 'روز';

  return (
    <div className="study-shell">
      <div className="page-header">
        <div>
          <h1 className="page-title">تنظیمات</h1>
          <p className="page-subtitle">تنظیم زمان‌بندی جعبه‌های لایتنر و رفتار پیش‌فرض جلسه مطالعه.</p>
        </div>
      </div>

      <section className="section-card">
        <h2 style={{ fontSize: 'var(--text-lg)', marginBlockEnd: '1rem' }}>تنظیمات مرور و آزمون</h2>
        <div className="form-stack">
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={settings.useMinuteIntervals}
              onChange={(e) => updateSettings({ useMinuteIntervals: e.target.checked })}
            />
            <span>
              <strong>حالت آزمایشی (محاسبه فاصله‌ها بر حسب دقیقه به‌جای روز)</strong>
              <span className="field-hint" style={{ display: 'block' }}>
                با فعال‌کردن این گزینه، فاصله مرور جعبه‌های ۱ تا ۵ به ترتیب ۱، ۲، ۴، ۸ و ۱۶ دقیقه
                خواهد بود.
              </span>
            </span>
          </label>

          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={settings.defaultTimedMode}
              onChange={(e) => updateSettings({ defaultTimedMode: e.target.checked })}
            />
            <span>
              <strong>شروع پیش‌فرض جلسه‌ها در حالت زمان‌دار (۱۵ ثانیه برای هر کارت)</strong>
              <span className="field-hint" style={{ display: 'block' }}>
                در حالت زمان‌دار، پس از اتمام ۱۵ ثانیه پاسخ نادرست ثبت می‌شود و Undo غیرفعال است.
              </span>
            </span>
          </label>
        </div>
      </section>

      <section className="section-card">
        <h2 style={{ fontSize: 'var(--text-lg)', marginBlockEnd: '0.75rem' }}>
          فاصله مرور جعبه‌های لایتنر (واحد فعلی: {unitLabel})
        </h2>
        <div className="summary-grid" style={{ marginBlock: 0 }}>
          {BOX_LIST.map((box) => (
            <div key={box} className="summary-metric">
              <span className="summary-metric-value">
                {BOX_INTERVALS[box]} {unitLabel}
              </span>
              <span className="summary-metric-label">جعبه {box}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="section-card">
        <h2 style={{ fontSize: 'var(--text-lg)', color: 'var(--color-danger)' }}>
          بازنشانی داده‌ها
        </h2>
        <p className="page-subtitle" style={{ marginBlockEnd: '1rem' }}>
          همه مجموعه‌ها، فلش‌کارت‌ها و جلسه نیمه‌تمام ذخیره شده در مرورگر پاک می‌شوند.
        </p>
        <button
          type="button"
          className="btn btn-danger"
          onClick={() => setConfirmResetOpen(true)}
        >
          پاک‌کردن همه داده‌ها
        </button>
      </section>

      <ConfirmDialog
        open={confirmResetOpen}
        title="پاک‌کردن همه داده‌ها"
        message="آیا مطمئن هستید که می‌خواهید تمام مجموعه‌ها و کارت‌های ذخیره‌شده را پاک کنید؟"
        confirmLabel="پاک‌کردن کامل"
        onConfirm={() => {
          resetAllData();
          setConfirmResetOpen(false);
        }}
        onCancel={() => setConfirmResetOpen(false)}
      />
    </div>
  );
}

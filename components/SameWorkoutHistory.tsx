'use client';

import Link from 'next/link';
import type { RecordedTraining } from '@/lib/training-log';
import { isCompletedNo, isCompletedYes } from '@/lib/training-log';
import { formatDisplayDate } from '@/lib/day-info';
import { useLocale, useT } from '@/lib/i18n';

const MAX_VISIBLE = 8;

interface SameWorkoutHistoryProps {
  workout: string;
  records: RecordedTraining[];
}

export function SameWorkoutHistory({ workout, records }: SameWorkoutHistoryProps) {
  const t = useT();
  const { bcp47 } = useLocale();
  const visible = records.slice(0, MAX_VISIBLE);

  function statusBadge(entry: RecordedTraining['entry']) {
    if (isCompletedYes(entry)) {
      return { label: t('log.completed'), className: 'bg-success-soft text-success-text' };
    }
    if (isCompletedNo(entry)) {
      return { label: t('log.missed'), className: 'bg-danger-soft text-danger-text' };
    }
    return { label: t('log.unrecorded'), className: 'bg-surface-muted text-ink-muted' };
  }

  return (
    <div className="mt-6 glass-panel rounded-3xl p-5 sm:p-6">
      <h2 className="font-semibold text-ink">{t('day.historySection', { workout })}</h2>
      <p className="mt-1 text-sm text-ink-muted">{t('day.historyHint')}</p>

      {visible.length === 0 ? (
        <p className="mt-4 text-sm text-ink-muted">{t('day.historyEmpty', { workout })}</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {visible.map(({ date, entry, label, plannedWorkout }) => {
            const badge = statusBadge(entry);
            return (
              <li key={date}>
                <Link
                  href={`/day/${date}`}
                  className="block rounded-2xl border border-ink/5 bg-surface p-4 transition hover:border-ink/15 hover:shadow-soft"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-ink">
                        {formatDisplayDate(date, bcp47)}
                      </p>
                      <p className="mt-0.5 text-xs text-ink-muted">
                        {label} · {plannedWorkout}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${badge.className}`}
                    >
                      {badge.label}
                    </span>
                  </div>
                  {entry.notes.trim() ? (
                    <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-ink-muted">
                      {entry.notes}
                    </p>
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      {records.length > MAX_VISIBLE ? (
        <p className="mt-3 text-center">
          <Link
            href="/workout-log"
            className="text-xs font-medium text-ink-muted underline-offset-2 hover:text-ink hover:underline"
          >
            {t('day.historyMore')}
          </Link>
        </p>
      ) : null}
    </div>
  );
}

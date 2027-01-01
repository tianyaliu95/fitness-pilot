'use client';

import { useEffect, useMemo, useState } from 'react';
import type { AppState } from '@/lib/types';
import {
  buildDayInfo,
  formatMonthYear,
  getCalendarGrid,
  getWeekdayLabels,
  formatDateISO,
} from '@/lib/day-info';
import { isoDateParts } from '@/lib/local-date';
import { useTodayISO } from '@/lib/today-context';
import { useLocale, useT } from '@/lib/i18n';
import { DayCell } from './DayCell';

interface CalendarProps {
  state: AppState;
}

export function Calendar({ state }: CalendarProps) {
  const t = useT();
  const { bcp47 } = useLocale();
  const todayIso = useTodayISO();
  const todayParts = useMemo(() => isoDateParts(todayIso), [todayIso]);
  const [viewYear, setViewYear] = useState(todayParts.year);
  const [viewMonth, setViewMonth] = useState(todayParts.month);

  useEffect(() => {
    setViewYear(todayParts.year);
    setViewMonth(todayParts.month);
  }, [todayParts.year, todayParts.month]);

  // Fill the blanks before the 1st with the end of last month, so recent days stay in reach.
  const grid = useMemo(() => {
    const cells = getCalendarGrid(viewYear, viewMonth);
    const lead = cells.findIndex((date) => date !== null);
    return cells.map((date, i) =>
      i < lead ? new Date(viewYear, viewMonth, 1 - lead + i) : date
    );
  }, [viewYear, viewMonth]);

  const weekdays = getWeekdayLabels([
    t('weekday.0'),
    t('weekday.1'),
    t('weekday.2'),
    t('weekday.3'),
    t('weekday.4'),
    t('weekday.5'),
    t('weekday.6'),
  ]);

  function prevMonth() {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  }

  function nextMonth() {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  function goToday() {
    setViewYear(todayParts.year);
    setViewMonth(todayParts.month);
  }

  return (
    <div className="glass-panel rounded-2xl px-2.5 pt-3 pb-5 sm:rounded-3xl sm:px-6 sm:pt-6 sm:pb-10">
      <div className="mb-3 flex items-center justify-between sm:mb-6">
        <button
          type="button"
          onClick={prevMonth}
          className="flex h-11 w-11 items-center justify-center rounded-xl bg-surface-muted text-ink transition hover:bg-ink/5 active:scale-95 sm:h-10 sm:w-10 sm:rounded-2xl"
          aria-label={t('calendar.prevMonth')}
        >
          <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
          </svg>
        </button>

        <div className="text-center">
          <h2 className="text-lg font-bold text-ink sm:text-xl">
            {formatMonthYear(viewYear, viewMonth, bcp47)}
          </h2>
          <button
            type="button"
            onClick={goToday}
            className="mt-0.5 text-xs font-medium text-low-dark hover:underline"
          >
            {t('home.goToday')}
          </button>
        </div>

        <button
          type="button"
          onClick={nextMonth}
          className="flex h-11 w-11 items-center justify-center rounded-xl bg-surface-muted text-ink transition hover:bg-ink/5 active:scale-95 sm:h-10 sm:w-10 sm:rounded-2xl"
          aria-label={t('calendar.nextMonth')}
        >
          <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
          </svg>
        </button>
      </div>

      <div className="mb-1.5 grid grid-cols-7 gap-0.5 sm:mb-2 sm:gap-2">
        {weekdays.map((wd, i) => (
          <div
            key={i}
            className="py-0.5 text-center text-xs font-medium text-ink-faint sm:py-1 sm:text-sm"
          >
            {wd}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-0.5 sm:gap-2">
        {grid.map((date, i) => {
          if (!date) {
            return <div key={`empty-${i}`} className="min-h-[52px] sm:min-h-[88px]" />;
          }
          const iso = formatDateISO(date);
          const dayInfo = buildDayInfo(iso, state);
          return (
            <DayCell
              key={iso}
              day={dayInfo}
              dayNumber={date.getDate()}
              outsideMonth={date.getMonth() !== viewMonth}
            />
          );
        })}
      </div>
    </div>
  );
}

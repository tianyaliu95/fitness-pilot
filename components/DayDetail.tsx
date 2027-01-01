'use client';

import Link from 'next/link';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { DayInfo, TrainingLogEntry, TrainingStatus } from '@/lib/types';
import { hasCompletionChoice, isCompletedYes } from '@/lib/training-log';
import { formatDisplayDate } from '@/lib/day-info';
import { todayISO } from '@/lib/cycle';
import { formatShortDate } from '@/lib/weight';
import { restoreNotes, writeNotesDraft } from '@/lib/notes-draft';
import { useLocale, useT } from '@/lib/i18n';
import type { RecordedTraining } from '@/lib/training-log';
import { SaveBar } from './SaveBar';
import { SameWorkoutHistory } from './SameWorkoutHistory';

interface DayDetailProps {
  day: DayInfo;
  /** Whose unsaved notes to keep on this device; null disables drafts. */
  draftOwner: string | null;
  /** Short name of this cycle day, e.g. 背. */
  historyName: string;
  savedTraining: TrainingLogEntry | null;
  savedWeight: string;
  sameWorkoutHistory: RecordedTraining[];
  cloudSyncing: boolean;
  lastSavedAt: Date | null;
  cloudSaveError: string | null;
  onSave: (entry: TrainingLogEntry) => void;
  onSaveWeight: (weight: string) => void;
  onToggleDelay: (delayed: boolean) => void;
}

function statusToUi(completed: TrainingStatus | undefined): boolean | null {
  if (completed === 'yes') return true;
  if (completed === 'no') return false;
  return null;
}

export function DayDetail({
  day,
  draftOwner,
  historyName,
  savedTraining,
  savedWeight,
  sameWorkoutHistory,
  cloudSyncing,
  lastSavedAt,
  cloudSaveError,
  onSave,
  onSaveWeight,
  onToggleDelay,
}: DayDetailProps) {
  const t = useT();
  const { bcp47 } = useLocale();
  const isLow = day.carbType === 'low';
  const savedNotes = savedTraining?.notes ?? '';
  const [draftNotes, setDraftNotes] = useState(() =>
    restoreNotes(draftOwner, day.date, savedNotes)
  );
  const [draftWeight, setDraftWeight] = useState(savedWeight);
  const [selectedCompleted, setSelectedCompleted] = useState<boolean | null>(
    statusToUi(savedTraining?.completed)
  );

  // Notes are saved exactly as typed, so trailing spaces and line breaks compare equal.
  const notesDirty = draftNotes !== savedNotes;
  const needsChoiceToSave = notesDirty && selectedCompleted === null && draftOwner !== null;
  const weightDirty = draftWeight.trim() !== savedWeight.trim();
  const canLogWeight = day.date <= todayISO();

  useEffect(() => {
    if (!notesDirty) {
      setDraftNotes(savedNotes);
    }
  }, [savedNotes, notesDirty]);

  useEffect(() => {
    if (!weightDirty) {
      setDraftWeight(savedWeight);
    }
  }, [savedWeight, weightDirty]);

  useEffect(() => {
    setSelectedCompleted(statusToUi(savedTraining?.completed));
  }, [savedTraining]);

  // Grow with the content so a whole session is visible without scrolling inside the box.
  const notesRef = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = notesRef.current;
    if (!el) return;
    const scrollY = window.scrollY;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight + el.offsetHeight - el.clientHeight}px`;
    if (window.scrollY !== scrollY) window.scrollTo(0, scrollY);
  }, [draftNotes]);

  // Prefer a session that was actually completed as the starting point.
  const lastSession =
    sameWorkoutHistory.find((r) => isCompletedYes(r.entry)) ?? sameWorkoutHistory[0];

  function handleNotesChange(notes: string) {
    setDraftNotes(notes);
    if (draftOwner) writeNotesDraft(draftOwner, day.date, notes, savedNotes);
  }

  function handleChoice(completed: boolean) {
    setSelectedCompleted(completed);
    onSave({
      completed: completed ? 'yes' : 'no',
      notes: draftNotes,
    });
  }

  function handleSaveNotes() {
    if (selectedCompleted === null) return;
    onSave({
      completed: selectedCompleted ? 'yes' : 'no',
      notes: draftNotes,
    });
  }

  function handleReset() {
    setSelectedCompleted(null);
    onSave({
      completed: 'unknown',
      notes: draftNotes,
    });
  }

  const canReset = hasCompletionChoice(savedTraining ?? undefined);

  return (
    <div className="mx-auto max-w-3xl">
      <Link
        href="/"
        className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-ink-muted transition hover:text-ink"
      >
        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
        </svg>
        {t('common.backToCalendar')}
      </Link>

      <div
        className={`
          relative overflow-hidden rounded-3xl p-5 shadow-card sm:p-6
          ${day.isDelayed
            ? 'bg-gradient-to-br from-[#3d4454] to-[#1a1a2e]'
            : isLow
              ? 'bg-gradient-to-br from-low-dark to-[#2f5bb8]'
              : 'bg-gradient-to-br from-high-dark to-[#a84f0a]'
          }
        `}
      >
        <p className="text-sm font-medium text-white/80">{formatDisplayDate(day.date, bcp47)}</p>
        <h1 className="mt-2 text-3xl font-bold text-white">
          {day.isDelayed ? t('cycle.paused') : isLow ? t('carb.lowDay') : t('carb.highDay')}
        </h1>
        <p className="mt-1 text-lg text-white/90">
          {day.isDelayed
            ? t('cycle.originalPlan', {
                label: day.label,
                workout: day.scheduledWorkout,
              })
            : `${day.label} · ${day.workout}`}
        </p>
        {day.weight && (
          <p className="mt-2 text-sm text-white/80">
            {t('day.weight', { weight: day.weight })}
          </p>
        )}
        {day.isDelayed && (
          <span className="mt-3 inline-block rounded-full bg-white/20 px-3 py-1 text-sm text-white">
            {t('cycle.deferredBadge')}
          </span>
        )}
      </div>

      <div className="mt-6 glass-panel rounded-3xl p-5 sm:p-6">
        <h2 className="font-semibold text-ink">{t('day.trainingSection')}</h2>
        <p className="mt-1 text-sm text-ink-muted">
          {day.isDelayed
            ? t('day.pausedPlan', { workout: day.scheduledWorkout })
            : t('day.plannedWorkout', { workout: day.workout })}
        </p>

        <div className="mt-4">
          <div className="mb-1 flex min-h-11 items-center justify-between gap-3">
            <label htmlFor="day-notes" className="text-sm font-medium text-ink">
              {t('day.notesLabel')}
            </label>
            {lastSession && !draftNotes.trim() ? (
              <button
                type="button"
                onClick={() => handleNotesChange(lastSession.entry.notes)}
                className="min-h-11 shrink-0 rounded-xl border border-low/25 bg-low-light px-3.5 text-sm font-semibold text-low-dark transition hover:border-low/40 active:scale-[0.98]"
              >
                {t('day.fillLast', { date: formatShortDate(lastSession.date) })}
              </button>
            ) : null}
          </div>
          <textarea
            id="day-notes"
            ref={notesRef}
            value={draftNotes}
            onChange={(e) => handleNotesChange(e.target.value)}
            placeholder={t('day.notesDetailPh')}
            rows={5}
            className="block w-full resize-none overflow-hidden rounded-xl border border-ink/10 bg-surface px-3 py-2.5 text-base text-ink outline-none transition-shadow focus-visible:ring-2 focus-visible:ring-low/40"
          />
        </div>

        {needsChoiceToSave ? (
          <p className="mt-1 rounded-xl bg-amber-50 px-3 py-2 text-center text-xs font-medium text-amber-800">
            {t('day.notesDraft')}
          </p>
        ) : (
          <SaveBar
            embedded
            dirty={notesDirty && selectedCompleted !== null}
            saving={cloudSyncing}
            lastSavedAt={lastSavedAt}
            saveError={cloudSaveError}
            onSave={handleSaveNotes}
          />
        )}

        <div className="mt-4 flex flex-col gap-3 rounded-2xl bg-surface px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-sm font-medium text-ink">{t('day.completionQ')}</span>
          <div className="flex shrink-0 gap-2">
            <button
              type="button"
              onClick={() => handleChoice(true)}
              className={`min-h-10 cursor-pointer rounded-xl px-4 text-sm font-semibold transition ${
                selectedCompleted === true
                  ? 'bg-success text-white shadow-soft'
                  : 'border border-ink/10 bg-white text-ink-muted hover:border-success/40 hover:text-success-text'
              }`}
            >
              {t('common.yes')}
            </button>
            <button
              type="button"
              onClick={() => handleChoice(false)}
              className={`min-h-10 cursor-pointer rounded-xl px-4 text-sm font-semibold transition ${
                selectedCompleted === false
                  ? 'bg-danger text-white shadow-soft'
                  : 'border border-ink/10 bg-white text-ink-muted hover:border-danger/40 hover:text-danger-text'
              }`}
            >
              {t('common.no')}
            </button>
            <button
              type="button"
              onClick={handleReset}
              disabled={!canReset}
              title={t('day.resetTitle')}
              className={`min-h-10 rounded-xl px-3 text-sm font-medium transition ${
                canReset
                  ? 'cursor-pointer border border-ink/10 bg-white text-ink-muted hover:border-ink/20 hover:text-ink'
                  : 'cursor-not-allowed border border-ink/5 bg-surface/50 text-ink-faint'
              }`}
            >
              {t('day.resetChoice')}
            </button>
          </div>
        </div>

        <label className="mt-4 flex cursor-pointer items-center gap-3 rounded-2xl bg-surface px-4 py-3.5 transition hover:bg-surface-muted">
          <input
            type="checkbox"
            checked={day.isDelayed}
            onChange={(e) => onToggleDelay(e.target.checked)}
            className="h-4 w-4 cursor-pointer rounded border-ink/20 text-ink focus-visible:ring-2 focus-visible:ring-low/40"
          />
          <div>
            <span className="text-sm font-medium text-ink">
              {day.isToday ? t('day.pauseTodayQ') : t('day.pauseDayQ')}
            </span>
            <p className="mt-0.5 text-xs text-ink-faint">{t('day.pauseHint')}</p>
          </div>
        </label>
      </div>

      <SameWorkoutHistory
        workout={historyName}
        records={sameWorkoutHistory}
      />

      <div className="mt-6 glass-panel rounded-3xl p-5 sm:p-6">
        <h2 className="font-semibold text-ink">{t('day.weightSection')}</h2>
        {canLogWeight ? (
          <>
            <label className="mt-3 block">
              <span className="mb-1 block text-xs font-medium text-ink-muted">
                {t('profile.weightKg')}
              </span>
              <input
                type="text"
                inputMode="decimal"
                value={draftWeight}
                onChange={(e) => setDraftWeight(e.target.value)}
                placeholder={t('profile.weightPlaceholder')}
                className="w-full rounded-xl border border-ink/10 bg-surface px-3 py-2.5 text-base text-ink outline-none transition focus-visible:ring-2 focus-visible:ring-low/40"
              />
            </label>
            <SaveBar
              embedded
              dirty={weightDirty}
              saving={cloudSyncing}
              lastSavedAt={lastSavedAt}
              saveError={cloudSaveError}
              onSave={() => onSaveWeight(draftWeight.trim())}
            />
          </>
        ) : (
          <p className="mt-2 text-sm text-ink-muted">{t('day.weightFuture')}</p>
        )}
      </div>
    </div>
  );
}

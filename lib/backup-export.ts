import type { AppState } from './types';
import type { MessageKey } from './i18n/en';
import { getCarbMessageKey, parseDateISO } from './cycle';
import { MACRO_FIELDS, MEAL_FIELDS } from './intake';
import { getListedTrainings, isCompletedNo, isCompletedYes } from './training-log';
import { getCycleDayShortName } from './workout-filter';
import { buildXlsx, MAX_CELL_LENGTH, type Cell, type Sheet } from './xlsx';

type Translate = (key: MessageKey) => string;

/** Leaves room for escaping; also keeps rows readable. */
const RAW_CHUNK = 30000;

export interface Backup {
  bytes: Uint8Array;
  trainingDays: number;
  weights: number;
}

/**
 * Everything saved in the cloud, plus any date only this device has (e.g. a save
 * that did not get through). Never drops a record; neither input is changed.
 */
export function combineForBackup(cloud: AppState, device: AppState): AppState {
  return {
    ...cloud,
    trainingLog: { ...device.trainingLog, ...cloud.trainingLog },
    weightLog: { ...device.weightLog, ...cloud.weightLog },
    historicalDays: { ...device.historicalDays, ...cloud.historicalDays },
  };
}

function numberOrText(value: string): Cell {
  const text = value.trim();
  return /^\d+(\.\d+)?$/.test(text) ? Number(text) : value;
}

function clip(text: string, note: string): string {
  return text.length > MAX_CELL_LENGTH
    ? `${text.slice(0, MAX_CELL_LENGTH - note.length - 1)}\n${note}`
    : text;
}

export function createBackup(state: AppState, t: Translate): Backup {
  const trainings = getListedTrainings(state.trainingLog, state);
  const weights = Object.entries(state.weightLog)
    .filter(([, weight]) => weight.trim())
    .sort(([a], [b]) => b.localeCompare(a));

  const training: Sheet = {
    name: t('log.title'),
    widths: [12, 8, 12, 30, 10, 8, 70],
    header: [
      t('datePicker.label'),
      'Day',
      t('export.type'),
      t('export.plan'),
      t('export.completed'),
      t('cycle.paused'),
      t('export.notes'),
    ],
    rows: trainings.map((r) => [
      parseDateISO(r.date),
      r.label,
      getCycleDayShortName({
        dayIndex: r.cycleDayIndex,
        carbType: 'low',
        workout: r.plannedWorkout,
        label: r.label,
      }),
      r.plannedWorkout,
      isCompletedYes(r.entry)
        ? t('log.completed')
        : isCompletedNo(r.entry)
          ? t('log.missed')
          : t('log.unrecorded'),
      r.isDelayed ? t('common.yes') : '',
      clip(r.entry.notes, t('export.clipped')),
    ]),
  };

  const weight: Sheet = {
    name: t('day.weightSection'),
    widths: [12, 12],
    header: [t('datePicker.label'), t('profile.weightKg')],
    rows: weights.map(([date, value]) => [parseDateISO(date), numberOrText(value)]),
  };

  const plan: Sheet = {
    name: t('export.sheetPlan'),
    widths: [18, 50, 50],
    rows: [
      [t('planning.title')],
      ...state.cycleDays.map((d): Cell[] => [
        d.label,
        d.workout,
        t(getCarbMessageKey(d.carbType)),
      ]),
      [],
      [t('intake.title'), t('carb.lowDay'), t('carb.highDay')],
      ...[...MEAL_FIELDS, ...MACRO_FIELDS].map(({ key, labelKey }): Cell[] => [
        t(labelKey),
        state.intakeLow[key],
        state.intakeHigh[key],
      ]),
      [t('intake.notes'), state.intakeLow.notes, state.intakeHigh.notes],
      [],
      [t('profile.title')],
      [t('profile.name'), state.profile.name],
      [t('profile.age'), numberOrText(state.profile.age)],
      [t('profile.height'), numberOrText(state.profile.height)],
    ],
  };

  // Complete copy for recovery: join column A from row 2 down to get the JSON back.
  const json = JSON.stringify(state);
  const rawRows: Cell[][] = [];
  for (let i = 0; i < json.length; ) {
    let end = Math.min(i + RAW_CHUNK, json.length);
    // Do not cut an emoji in half.
    if (end < json.length && /[\uD800-\uDBFF]/.test(json[end - 1])) end--;
    rawRows.push([json.slice(i, end)]);
    i = end;
  }
  const raw: Sheet = {
    name: t('export.sheetRaw'),
    widths: [100],
    header: [t('export.rawHint')],
    rows: rawRows,
  };

  return {
    bytes: buildXlsx([training, weight, plan, raw]),
    trainingDays: trainings.length,
    weights: weights.length,
  };
}

const LAST_EXPORT_KEY = 'fitness-pilot-last-export-';

/** Date (YYYY-MM-DD) of the last backup saved from this device. */
export function readLastExport(owner: string): string | null {
  try {
    const value = localStorage.getItem(LAST_EXPORT_KEY + owner);
    return value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;
  } catch {
    return null;
  }
}

export function writeLastExport(owner: string, date: string): void {
  try {
    localStorage.setItem(LAST_EXPORT_KEY + owner, date);
  } catch {
    /* ignore */
  }
}

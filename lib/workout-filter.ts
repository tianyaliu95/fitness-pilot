import type { CycleDayTemplate } from './types';

/**
 * Workout-log filter keyed by cycle day (Day 1, Day 2, …), so it keeps working
 * when the planned workout text changes. View preference only: stored on this
 * device, never in AppState or the cloud.
 */
const STORAGE_KEY = 'fitness-pilot-log-filter';
const MAX_LABEL_LENGTH = 16;

/** "胸: 卧推 8✖️8" → "胸", "休息 / 篮球" → "休息", "练肩 + 练腿" → "肩 + 腿". */
export function getCycleDayShortName(day: CycleDayTemplate): string {
  const name = day.workout
    .split(/[:：/／]/)[0]
    .replace(/练/g, '')
    .trim();
  return name && name.length <= MAX_LABEL_LENGTH ? name : day.label;
}

/** One label per cycle day; days sharing a name get their day number to tell them apart. */
export function getCycleDayFilterLabels(cycleDays: CycleDayTemplate[]): string[] {
  const names = cycleDays.map(getCycleDayShortName);
  return names.map((name, i) => {
    const { label } = cycleDays[i];
    const shared = names.filter((n) => n === name).length > 1;
    return shared && name !== label ? `${label} · ${name}` : name;
  });
}

export function readStoredDayFilter(): number | null {
  if (typeof window === 'undefined') return null;
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return value && /^\d$/.test(value) ? Number(value) : null;
  } catch {
    return null;
  }
}

export function writeStoredDayFilter(cycleDayIndex: number | null): void {
  try {
    if (cycleDayIndex === null) localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, String(cycleDayIndex));
  } catch {
    /* ignore */
  }
}

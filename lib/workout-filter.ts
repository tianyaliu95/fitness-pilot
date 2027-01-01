import type { CycleDayTemplate } from './types';

const MAX_LABEL_LENGTH = 16;

/** "胸: 卧推 8✖️8" → "胸", "休息 / 篮球" → "休息", "练肩 + 练腿" → "肩 + 腿". */
export function getCycleDayShortName(day: CycleDayTemplate): string {
  const name = day.workout
    .split(/[:：/／]/)[0]
    .replace(/练/g, '')
    .trim();
  return name && name.length <= MAX_LABEL_LENGTH ? name : day.label;
}

/**
 * Log filter labels, one per cycle day (the filter key, so it survives plan text edits).
 * Days sharing a name get their day number to tell them apart.
 */
export function getCycleDayFilterLabels(cycleDays: CycleDayTemplate[]): string[] {
  const names = cycleDays.map(getCycleDayShortName);
  return names.map((name, i) => {
    const { label } = cycleDays[i];
    const shared = names.filter((n) => n === name).length > 1;
    return shared && name !== label ? `${label} · ${name}` : name;
  });
}

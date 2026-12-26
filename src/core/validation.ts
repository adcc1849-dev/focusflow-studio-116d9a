export const CATEGORIES = ['Deep Work', 'Health', 'Learning', 'Mindfulness'] as const;
export type HabitCategory = (typeof CATEGORIES)[number];

export interface ValidationResult<T> {
  ok: boolean;
  value?: T;
  error?: string;
}

export function sanitizeText(input: string, maxLength = 80): string {
  return input
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

export function validateHabitTitle(raw: string): ValidationResult<string> {
  const cleaned = sanitizeText(raw, 80);
  if (cleaned.length < 2) {
    return { ok: false, error: 'Habit name must be at least 2 characters.' };
  }
  if (cleaned.length > 80) {
    return { ok: false, error: 'Habit name must be 80 characters or fewer.' };
  }
  return { ok: true, value: cleaned };
}

export function validateCategory(raw: string): ValidationResult<HabitCategory> {
  if ((CATEGORIES as readonly string[]).includes(raw)) {
    return { ok: true, value: raw as HabitCategory };
  }
  return { ok: false, error: 'Please choose a valid category.' };
}

export function validateFocusMinutes(raw: number): ValidationResult<number> {
  if (!Number.isFinite(raw) || Math.floor(raw) !== raw) {
    return { ok: false, error: 'Duration must be a whole number of minutes.' };
  }
  if (raw < 1 || raw > 120) {
    return { ok: false, error: 'Duration must be between 1 and 120 minutes.' };
  }
  return { ok: true, value: raw };
}

export function isValidIsoDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

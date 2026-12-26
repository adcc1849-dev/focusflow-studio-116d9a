import { AppState, createDefaultState } from './state';
import { CATEGORIES, isValidIsoDate, sanitizeText } from './validation';

const STORAGE_KEY = 'reel2app_focusflow_state_v1';

export function validateImportedState(raw: unknown): AppState | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as Record<string, unknown>;
  if (candidate.version !== 1) return null;
  if (!Array.isArray(candidate.habits) || !Array.isArray(candidate.sessions)) return null;

  const theme = candidate.theme === 'light' ? 'light' : 'dark';
  const rawDurations = (candidate.durations ?? {}) as Record<string, unknown>;
  const clampMin = (val: unknown, fallback: number): number => {
    const num = Number(val);
    return Number.isFinite(num) && num >= 1 && num <= 120 ? Math.round(num) : fallback;
  };

  const habits = candidate.habits
    .slice(0, 200)
    .map((item) => {
      if (!item || typeof item !== 'object') return null;
      const obj = item as Record<string, unknown>;
      const title = sanitizeText(String(obj.title ?? ''), 80);
      const id = sanitizeText(String(obj.id ?? ''), 48);
      const cat = String(obj.category ?? '');
      if (!title || title.length < 2 || !id) return null;
      if (!(CATEGORIES as readonly string[]).includes(cat)) return null;
      const completedDates = Array.isArray(obj.completedDates)
        ? obj.completedDates.map(String).filter(isValidIsoDate).slice(0, 1000)
        : [];
      const createdAt = isValidIsoDate(String(obj.createdAt ?? ''))
        ? String(obj.createdAt)
        : '2026-01-01';
      return { id, title, category: cat as AppState['habits'][number]['category'], createdAt, completedDates };
    })
    .filter((x): x is AppState['habits'][number] => x !== null);

  const sessions = candidate.sessions
    .slice(0, 500)
    .map((item) => {
      if (!item || typeof item !== 'object') return null;
      const obj = item as Record<string, unknown>;
      const id = sanitizeText(String(obj.id ?? ''), 48);
      const date = String(obj.date ?? '');
      const minutes = Number(obj.minutes);
      const mode = String(obj.mode ?? 'focus');
      if (!id || !isValidIsoDate(date) || !Number.isFinite(minutes) || minutes < 1 || minutes > 120) return null;
      if (mode !== 'focus' && mode !== 'short_break' && mode !== 'long_break') return null;
      return {
        id,
        date,
        minutes: Math.round(minutes),
        mode: mode as AppState['sessions'][number]['mode'],
        label: sanitizeText(String(obj.label ?? mode), 60),
      };
    })
    .filter((x): x is AppState['sessions'][number] => x !== null);

  return {
    version: 1,
    theme,
    durations: {
      focus: clampMin(rawDurations.focus, 25),
      short_break: clampMin(rawDurations.short_break, 5),
      long_break: clampMin(rawDurations.long_break, 15),
    },
    habits,
    sessions,
  };
}

export function loadState(): AppState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    const parsed = JSON.parse(raw) as unknown;
    return validateImportedState(parsed) ?? createDefaultState();
  } catch {
    return createDefaultState();
  }
}

export function saveState(state: AppState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully in restricted browsers
  }
}

export function serializeState(state: AppState): string {
  return JSON.stringify(state, null, 2);
}

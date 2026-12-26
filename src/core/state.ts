import { HabitCategory, isValidIsoDate, sanitizeText, validateCategory, validateHabitTitle } from './validation';

export type TimerMode = 'focus' | 'short_break' | 'long_break';

export interface HabitItem {
  id: string;
  title: string;
  category: HabitCategory;
  createdAt: string;
  completedDates: string[];
}

export interface FocusSession {
  id: string;
  date: string;
  minutes: number;
  mode: TimerMode;
  label: string;
}

export interface AppState {
  version: 1;
  theme: 'dark' | 'light';
  habits: HabitItem[];
  sessions: FocusSession[];
  durations: Record<TimerMode, number>;
}

export const MODE_LABELS: Record<TimerMode, string> = {
  focus: 'Deep Focus',
  short_break: 'Short Break',
  long_break: 'Long Break',
};

export function todayIso(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function shiftDateIso(dateIso: string, deltaDays: number): string {
  const [y, m, d] = dateIso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + deltaDays);
  return todayIso(dt);
}

export function createDefaultState(now: Date = new Date()): AppState {
  const today = todayIso(now);
  const yesterday = shiftDateIso(today, -1);
  return {
    version: 1,
    theme: 'dark',
    durations: {
      focus: 25,
      short_break: 5,
      long_break: 15,
    },
    habits: [
      {
        id: 'habit-deep-work',
        title: '90-minute uninterrupted deep work block',
        category: 'Deep Work',
        createdAt: yesterday,
        completedDates: [yesterday],
      },
      {
        id: 'habit-hydration',
        title: 'Hydrate & morning stretch',
        category: 'Health',
        createdAt: yesterday,
        completedDates: [yesterday, today],
      },
      {
        id: 'habit-reading',
        title: 'Read 20 pages of technical docs or book',
        category: 'Learning',
        createdAt: yesterday,
        completedDates: [],
      },
    ],
    sessions: [
      { id: 'sess-seed-1', date: shiftDateIso(today, -2), minutes: 50, mode: 'focus', label: 'Architecture notes' },
      { id: 'sess-seed-2', date: yesterday, minutes: 75, mode: 'focus', label: 'Core implementation' },
      { id: 'sess-seed-3', date: today, minutes: 25, mode: 'focus', label: 'Morning sprint' },
    ],
  };
}

export function makeId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function addHabit(
  state: AppState,
  title: string,
  category: string,
  now: Date = new Date(),
): { state: AppState; error?: string } {
  const titleRes = validateHabitTitle(title);
  if (!titleRes.ok || !titleRes.value) {
    return { state, error: titleRes.error ?? 'Invalid habit name.' };
  }
  const catRes = validateCategory(category);
  if (!catRes.ok || !catRes.value) {
    return { state, error: catRes.error ?? 'Invalid category.' };
  }
  const duplicate = state.habits.some(
    (h) => h.title.toLowerCase() === titleRes.value!.toLowerCase(),
  );
  if (duplicate) {
    return { state, error: 'That habit already exists in your list.' };
  }
  const newItem: HabitItem = {
    id: makeId('habit'),
    title: titleRes.value,
    category: catRes.value,
    createdAt: todayIso(now),
    completedDates: [],
  };
  return { state: { ...state, habits: [newItem, ...state.habits] } };
}

export function toggleHabitForDate(state: AppState, habitId: string, dateIso: string): AppState {
  if (!isValidIsoDate(dateIso)) return state;
  return {
    ...state,
    habits: state.habits.map((h) => {
      if (h.id !== habitId) return h;
      const done = h.completedDates.includes(dateIso);
      const nextDates = done
        ? h.completedDates.filter((d) => d !== dateIso)
        : [...h.completedDates, dateIso].sort();
      return { ...h, completedDates: nextDates };
    }),
  };
}

export function deleteHabit(state: AppState, habitId: string): AppState {
  return {
    ...state,
    habits: state.habits.filter((h) => h.id !== habitId),
  };
}

export function computeHabitStreak(habit: HabitItem, refDateIso: string = todayIso()): number {
  const dateSet = new Set(habit.completedDates);
  let cursor = dateSet.has(refDateIso) ? refDateIso : shiftDateIso(refDateIso, -1);
  let streak = 0;
  while (dateSet.has(cursor)) {
    streak += 1;
    cursor = shiftDateIso(cursor, -1);
  }
  return streak;
}

export function computeCompletionRate(state: AppState, dateIso: string = todayIso()): number {
  if (state.habits.length === 0) return 0;
  const done = state.habits.filter((h) => h.completedDates.includes(dateIso)).length;
  return Math.round((done / state.habits.length) * 100);
}

export function recordFocusSession(
  state: AppState,
  minutes: number,
  mode: TimerMode,
  label: string,
  now: Date = new Date(),
): AppState {
  if (!Number.isFinite(minutes) || minutes < 1 || minutes > 120) return state;
  const session: FocusSession = {
    id: makeId('sess'),
    date: todayIso(now),
    minutes: Math.round(minutes),
    mode,
    label: sanitizeText(label || MODE_LABELS[mode], 60) || MODE_LABELS[mode],
  };
  return { ...state, sessions: [session, ...state.sessions].slice(0, 500) };
}

export function getWeeklyFocusMinutes(
  state: AppState,
  now: Date = new Date(),
): Array<{ date: string; label: string; minutes: number }> {
  const today = todayIso(now);
  const buckets: Array<{ date: string; label: string; minutes: number }> = [];
  for (let i = 6; i >= 0; i -= 1) {
    const date = shiftDateIso(today, -i);
    const [y, m, d] = date.split('-').map(Number);
    const weekday = new Date(y, m - 1, d).toLocaleDateString('en-US', { weekday: 'short' });
    const mins = state.sessions
      .filter((s) => s.date === date && s.mode === 'focus')
      .reduce((acc, s) => acc + s.minutes, 0);
    buckets.push({ date, label: weekday, minutes: mins });
  }
  return buckets;
}

export function formatClock(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

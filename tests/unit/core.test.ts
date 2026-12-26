import { describe, expect, it } from 'vitest';
import {
  addHabit,
  computeCompletionRate,
  computeHabitStreak,
  createDefaultState,
  deleteHabit,
  formatClock,
  recordFocusSession,
  toggleHabitForDate,
} from '../../src/core/state';
import { sanitizeText, validateFocusMinutes, validateHabitTitle } from '../../src/core/validation';

describe('validation', () => {
  it('sanitizes HTML angle brackets and trims whitespace', () => {
    expect(sanitizeText('  <script>alert(1)</script>  ')).toBe('scriptalert(1)/script');
  });

  it('rejects overly short habit titles', () => {
    expect(validateHabitTitle('a').ok).toBe(false);
    expect(validateHabitTitle('Daily walk').ok).toBe(true);
  });

  it('validates focus durations strictly', () => {
    expect(validateFocusMinutes(0).ok).toBe(false);
    expect(validateFocusMinutes(121).ok).toBe(false);
    expect(validateFocusMinutes(25.5).ok).toBe(false);
    expect(validateFocusMinutes(45).ok).toBe(true);
  });
});

describe('state logic', () => {
  it('adds, prevents duplicates, toggles, and deletes habits', () => {
    const base = createDefaultState(new Date('2026-12-26T09:00:00Z'));
    const added = addHabit(base, 'Write unit tests', 'Learning', new Date('2026-12-26T09:00:00Z'));
    expect(added.error).toBeUndefined();
    expect(added.state.habits.length).toBe(base.habits.length + 1);

    const dup = addHabit(added.state, 'write unit tests', 'Learning');
    expect(dup.error).toBeDefined();

    const newId = added.state.habits[0].id;
    const toggled = toggleHabitForDate(added.state, newId, '2026-12-26');
    expect(toggled.habits[0].completedDates).toContain('2026-12-26');

    const deleted = deleteHabit(toggled, newId);
    expect(deleted.habits.find((h) => h.id === newId)).toBeUndefined();
  });

  it('computes streaks, completion rate, and clock formatting', () => {
    const state = createDefaultState(new Date('2026-12-26T09:00:00Z'));
    const habit = { ...state.habits[0], completedDates: ['2026-12-24', '2026-12-25', '2026-12-26'] };
    expect(computeHabitStreak(habit, '2026-12-26')).toBe(3);
    expect(computeCompletionRate(state, '2026-12-26')).toBeGreaterThanOrEqual(0);
    expect(formatClock(1505)).toBe('25:05');

    const next = recordFocusSession(state, 30, 'focus', 'Sprint review', new Date('2026-12-26T09:00:00Z'));
    expect(next.sessions[0].minutes).toBe(30);
  });
});

import { beforeEach, describe, expect, it } from 'vitest';
import { addHabit, createDefaultState, toggleHabitForDate } from '../../src/core/state';
import { loadState, saveState, serializeState, validateImportedState } from '../../src/core/storage';

describe('storage integration', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('persists and reloads state cleanly across sessions', () => {
    const initial = createDefaultState(new Date('2026-12-26T09:00:00Z'));
    const added = addHabit(initial, 'Ship production build', 'Deep Work', new Date('2026-12-26T09:00:00Z'));
    const newId = added.state.habits[0].id;
    const toggled = toggleHabitForDate(added.state, newId, '2026-12-26');
    saveState(toggled);

    const reloaded = loadState();
    expect(reloaded.habits.some((h) => h.title === 'Ship production build')).toBe(true);
    expect(reloaded.habits.find((h) => h.id === newId)?.completedDates).toContain('2026-12-26');
  });

  it('rejects malformed or malicious imported JSON safely', () => {
    expect(validateImportedState({ version: 99 })).toBeNull();
    expect(validateImportedState('not-an-object')).toBeNull();

    const validJson = JSON.parse(serializeState(createDefaultState()));
    expect(validateImportedState(validJson)).not.toBeNull();
  });
});

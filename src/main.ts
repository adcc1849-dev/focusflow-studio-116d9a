import './styles.css';
import {
  AppState,
  MODE_LABELS,
  TimerMode,
  addHabit,
  computeCompletionRate,
  computeHabitStreak,
  deleteHabit,
  formatClock,
  getWeeklyFocusMinutes,
  recordFocusSession,
  toggleHabitForDate,
  todayIso,
} from './core/state';
import { loadState, saveState, serializeState, validateImportedState } from './core/storage';
import { CATEGORIES, validateFocusMinutes } from './core/validation';

const APP_TITLE = "FocusFlow Studio";
const APP_TAGLINE = "Deep-work focus timer paired with daily habit streaks and weekly rhythm insights.";
const CREATOR_ATTR = "@reel2app_verification_spec";
const SOURCE_REEL_URL = "https://www.instagram.com/reel/REEL2APP_E2E_V3/";

type ViewTab = 'focus' | 'habits' | 'insights';

let state: AppState = loadState();
let activeTab: ViewTab = 'focus';
let timerMode: TimerMode = 'focus';
let remainingSec = state.durations[timerMode] * 60;
let isRunning = false;
let timerHandle: number | null = null;
let sessionIntent = 'Deep work session';
let selectedCategory = 'All';
let formError = '';
let toastMessage = '';
let toastTimeout: number | null = null;

function applyTheme(): void {
  document.documentElement.setAttribute('data-theme', state.theme);
}

function persist(): void {
  saveState(state);
}

function showToast(msg: string): void {
  toastMessage = msg;
  if (toastTimeout !== null) window.clearTimeout(toastTimeout);
  renderToastOnly();
  toastTimeout = window.setTimeout(() => {
    toastMessage = '';
    renderToastOnly();
  }, 2800);
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Record<string, string> = {},
  ...children: Array<Node | string | null | undefined>
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, v);
  }
  for (const child of children) {
    if (child === null || child === undefined) continue;
    node.append(typeof child === 'string' ? document.createTextNode(child) : child);
  }
  return node;
}

function svgEl<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string> = {},
): SVGElementTagNameMap[K] {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, v);
  }
  return node;
}

function stopTimer(): void {
  isRunning = false;
  if (timerHandle !== null) {
    window.clearInterval(timerHandle);
    timerHandle = null;
  }
}

function completeCurrentSession(): void {
  stopTimer();
  const minutes = state.durations[timerMode];
  state = recordFocusSession(state, minutes, timerMode, sessionIntent);
  persist();
  remainingSec = state.durations[timerMode] * 60;
  showToast(`Logged ${minutes}m ${MODE_LABELS[timerMode]} session.`);
  render();
}

function startTimer(): void {
  if (isRunning) return;
  isRunning = true;
  timerHandle = window.setInterval(() => {
    remainingSec -= 1;
    if (remainingSec <= 0) {
      completeCurrentSession();
      return;
    }
    updateTimerDisplayOnly();
  }, 1000);
  render();
}

function updateTimerDisplayOnly(): void {
  const digits = document.getElementById('timer-digits');
  const ring = document.getElementById('timer-ring-progress');
  const total = state.durations[timerMode] * 60;
  const circumference = 2 * Math.PI * 92;
  if (digits) digits.textContent = formatClock(remainingSec);
  if (ring) {
    const fraction = total > 0 ? remainingSec / total : 0;
    ring.setAttribute('stroke-dashoffset', String(circumference * (1 - fraction)));
  }
}

function renderToastOnly(): void {
  const existing = document.getElementById('live-toast');
  if (!toastMessage) {
    existing?.remove();
    return;
  }
  if (existing) {
    existing.textContent = toastMessage;
    return;
  }
  const toast = el('div', { id: 'live-toast', class: 'toast', role: 'status', 'aria-live': 'polite' }, toastMessage);
  document.body.append(toast);
}

function buildHeader(): HTMLElement {
  const tabsNav = el('div', { class: 'tabs', role: 'tablist', 'aria-label': 'Workspace views' });
  const tabDefs: Array<{ id: ViewTab; label: string }> = [
    { id: 'focus', label: 'Focus' },
    { id: 'habits', label: 'Habits' },
    { id: 'insights', label: 'Insights' },
  ];
  for (const t of tabDefs) {
    const btn = el(
      'button',
      {
        type: 'button',
        class: 'tab-btn',
        role: 'tab',
        'aria-selected': String(activeTab === t.id),
        'data-tab': t.id,
      },
      t.label,
    );
    btn.addEventListener('click', () => {
      activeTab = t.id;
      formError = '';
      render();
    });
    tabsNav.append(btn);
  }

  const themeBtn = el(
    'button',
    {
      type: 'button',
      class: 'btn btn-sm',
      'aria-label': state.theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme',
      'data-testid': 'theme-toggle',
    },
    state.theme === 'dark' ? 'Light Mode' : 'Dark Mode',
  );
  themeBtn.addEventListener('click', () => {
    state = { ...state, theme: state.theme === 'dark' ? 'light' : 'dark' };
    applyTheme();
    persist();
    render();
  });

  return el(
    'header',
    { class: 'topbar' },
    el(
      'div',
      { class: 'brand' },
      el('div', { class: 'brand-mark', 'aria-hidden': 'true' }, 'FF'),
      el('div', {}, el('h1', {}, APP_TITLE), el('p', {}, APP_TAGLINE)),
    ),
    el('div', { class: 'nav-actions' }, tabsNav, themeBtn),
  );
}

function buildKpiRow(): HTMLElement {
  const today = todayIso();
  const rate = computeCompletionRate(state, today);
  const focusToday = state.sessions
    .filter((s) => s.date === today && s.mode === 'focus')
    .reduce((sum, s) => sum + s.minutes, 0);
  const bestStreak = state.habits.reduce(
    (max, h) => Math.max(max, computeHabitStreak(h, today)),
    0,
  );

  const card = (label: string, value: string, testId: string): HTMLElement =>
    el(
      'div',
      { class: 'card' },
      el('div', { class: 'kpi-label' }, label),
      el('div', { class: 'kpi-value', 'data-testid': testId }, value),
    );

  return el(
    'section',
    { class: 'grid-kpi', 'aria-label': 'Daily summary metrics' },
    card("Today's Focus", `${focusToday}m`, 'kpi-focus-today'),
    card('Habits Complete', `${rate}%`, 'kpi-completion-rate'),
    card('Best Streak', `${bestStreak}d`, 'kpi-best-streak'),
  );
}

function buildFocusCard(): HTMLElement {
  const totalSec = state.durations[timerMode] * 60;
  const circumference = 2 * Math.PI * 92;
  const fraction = totalSec > 0 ? remainingSec / totalSec : 0;

  const modePills = el('div', { class: 'mode-pills', role: 'group', 'aria-label': 'Timer mode' });
  for (const mode of ['focus', 'short_break', 'long_break'] as TimerMode[]) {
    const pill = el(
      'button',
      {
        type: 'button',
        class: `pill${timerMode === mode ? ' active' : ''}`,
        'data-mode': mode,
        'aria-pressed': String(timerMode === mode),
      },
      `${MODE_LABELS[mode]} (${state.durations[mode]}m)`,
    );
    pill.addEventListener('click', () => {
      stopTimer();
      timerMode = mode;
      remainingSec = state.durations[mode] * 60;
      render();
    });
    modePills.append(pill);
  }

  const svg = svgEl('svg', { viewBox: '0 0 220 220', class: 'ring-svg', 'aria-hidden': 'true' });
  svg.append(svgEl('circle', { cx: '110', cy: '110', r: '92', class: 'ring-bg' }));
  svg.append(
    svgEl('circle', {
      id: 'timer-ring-progress',
      cx: '110',
      cy: '110',
      r: '92',
      class: 'ring-progress',
      'stroke-dasharray': String(circumference),
      'stroke-dashoffset': String(circumference * (1 - fraction)),
    }),
  );

  const ringWrap = el(
    'div',
    { class: 'ring-container' },
    svg,
    el(
      'div',
      { class: 'ring-center' },
      el('div', { id: 'timer-digits', class: 'timer-digits', 'data-testid': 'timer-digits' }, formatClock(remainingSec)),
      el('div', { class: 'timer-status', 'aria-live': 'polite' }, isRunning ? 'Focusing…' : 'Ready'),
    ),
  );

  const intentInput = el('input', {
    id: 'session-intent-input',
    type: 'text',
    class: 'input',
    maxlength: '60',
    value: sessionIntent,
    placeholder: 'What are you focusing on?',
  });
  intentInput.addEventListener('input', () => {
    sessionIntent = intentInput.value;
  });

  const startPauseBtn = el(
    'button',
    { type: 'button', class: 'btn btn-primary', 'data-testid': 'timer-toggle' },
    isRunning ? 'Pause' : 'Start Focus',
  );
  startPauseBtn.addEventListener('click', () => {
    if (isRunning) {
      stopTimer();
      render();
    } else {
      startTimer();
    }
  });

  const resetBtn = el('button', { type: 'button', class: 'btn', 'data-testid': 'timer-reset' }, 'Reset');
  resetBtn.addEventListener('click', () => {
    stopTimer();
    remainingSec = state.durations[timerMode] * 60;
    render();
  });

  const logNowBtn = el(
    'button',
    { type: 'button', class: 'btn', 'data-testid': 'timer-complete' },
    'Log Session',
  );
  logNowBtn.addEventListener('click', () => {
    completeCurrentSession();
  });

  const durationInput = el('input', {
    id: 'custom-duration-input',
    type: 'number',
    class: 'input',
    min: '1',
    max: '120',
    value: String(state.durations[timerMode]),
    'aria-label': 'Custom duration in minutes',
  });
  const applyDurBtn = el('button', { type: 'button', class: 'btn btn-sm' }, 'Set Min');
  applyDurBtn.addEventListener('click', () => {
    const res = validateFocusMinutes(Number(durationInput.value));
    if (!res.ok || !res.value) {
      showToast(res.error ?? 'Invalid duration.');
      return;
    }
    stopTimer();
    state = { ...state, durations: { ...state.durations, [timerMode]: res.value } };
    remainingSec = res.value * 60;
    persist();
    showToast(`Updated ${MODE_LABELS[timerMode]} to ${res.value} minutes.`);
    render();
  });

  return el(
    'section',
    { class: 'card' },
    el('h2', {}, 'Focus Timer'),
    el('p', { class: 'card-subtitle' }, 'Run structured focus blocks and log completed sessions automatically.'),
    el(
      'div',
      { class: 'timer-wrap' },
      modePills,
      ringWrap,
      el('div', { class: 'field', style: 'width:100%;max-width:340px;' }, el('label', { for: 'session-intent-input' }, 'Session intent'), intentInput),
      el('div', { class: 'timer-controls' }, startPauseBtn, resetBtn, logNowBtn),
      el('div', { class: 'form-row', style: 'max-width:260px;align-items:center;justify-content:center;margin-top:4px;' }, durationInput, applyDurBtn),
    ),
  );
}

function buildHabitsCard(compact = false): HTMLElement {
  const today = todayIso();
  const errorNode = formError ? el('div', { class: 'error-banner', role: 'alert' }, formError) : null;

  const titleInput = el('input', {
    id: 'habit-title-input',
    type: 'text',
    class: 'input',
    maxlength: '80',
    placeholder: 'e.g., Review PRs before noon',
    'data-testid': 'habit-title-input',
  });

  const catSelect = el('select', {
    id: 'habit-category-select',
    class: 'select',
    'aria-label': 'Habit category',
    'data-testid': 'habit-category-select',
  });
  for (const c of CATEGORIES) {
    catSelect.append(el('option', { value: c }, c));
  }

  const form = el(
    'form',
    { class: 'form-row', novalidate: 'novalidate' },
    el('div', { class: 'field' }, el('label', { for: 'habit-title-input' }, 'New habit'), titleInput),
    el('div', { class: 'field', style: 'flex:0 1 160px;' }, el('label', { for: 'habit-category-select' }, 'Category'), catSelect),
    el('button', { type: 'submit', class: 'btn btn-primary', style: 'align-self:flex-end;', 'data-testid': 'add-habit-btn' }, 'Add Habit'),
  );
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const res = addHabit(state, titleInput.value, catSelect.value);
    if (res.error) {
      formError = res.error;
      render();
      return;
    }
    formError = '';
    state = res.state;
    persist();
    showToast('Habit added.');
    render();
  });

  const filterRow = el('div', { class: 'mode-pills', style: 'justify-content:flex-start;margin-bottom:12px;' });
  for (const cat of ['All', ...CATEGORIES]) {
    const chip = el(
      'button',
      { type: 'button', class: `pill${selectedCategory === cat ? ' active' : ''}`, 'aria-pressed': String(selectedCategory === cat) },
      cat,
    );
    chip.addEventListener('click', () => {
      selectedCategory = cat;
      render();
    });
    filterRow.append(chip);
  }

  const filtered = state.habits.filter(
    (h) => selectedCategory === 'All' || h.category === selectedCategory,
  );
  const shown = compact ? filtered.slice(0, 6) : filtered;

  const listEl = el('ul', { class: 'list', 'data-testid': 'habit-list' });
  if (shown.length === 0) {
    listEl.append(el('li', { class: 'empty-state' }, 'No habits match this filter yet. Add one above to get started.'));
  } else {
    for (const habit of shown) {
      const doneToday = habit.completedDates.includes(today);
      const streak = computeHabitStreak(habit, today);
      const checkBtn = el(
        'button',
        {
          type: 'button',
          class: `check-btn${doneToday ? ' checked' : ''}`,
          'aria-pressed': String(doneToday),
          'aria-label': `Mark ${habit.title} as ${doneToday ? 'incomplete' : 'complete'}`,
          'data-testid': `habit-toggle-${habit.id}`,
        },
        doneToday ? '✓' : '',
      );
      checkBtn.addEventListener('click', () => {
        state = toggleHabitForDate(state, habit.id, today);
        persist();
        render();
      });

      const delBtn = el(
        'button',
        {
          type: 'button',
          class: 'btn btn-danger btn-sm',
          'aria-label': `Delete ${habit.title}`,
        },
        'Delete',
      );
      delBtn.addEventListener('click', () => {
        state = deleteHabit(state, habit.id);
        persist();
        showToast('Habit removed.');
        render();
      });

      listEl.append(
        el(
          'li',
          { class: 'item-row', 'data-testid': 'habit-item' },
          el(
            'div',
            { class: 'item-main' },
            checkBtn,
            el(
              'div',
              { style: 'min-width:0;' },
              el('div', { class: `item-title${doneToday ? ' done' : ''}` }, habit.title),
              el(
                'div',
                { style: 'display:flex;gap:6px;flex-wrap:wrap;margin-top:4px;' },
                el('span', { class: 'badge' }, habit.category),
                el('span', { class: 'badge badge-success' }, `${streak}d streak`),
              ),
            ),
          ),
          delBtn,
        ),
      );
    }
  }

  return el(
    'section',
    { class: 'card' },
    el('h2', {}, 'Daily Habits'),
    el('p', { class: 'card-subtitle' }, 'Track consistency locally in your browser with zero account required.'),
    errorNode,
    form,
    filterRow,
    listEl,
  );
}

function buildInsightsCard(): HTMLElement {
  const weekly = getWeeklyFocusMinutes(state);
  const maxMin = Math.max(30, ...weekly.map((b) => b.minutes));
  const svg = svgEl('svg', { viewBox: '0 0 420 200', class: 'chart-svg', role: 'img', 'aria-label': 'Seven-day focus minutes bar chart' });

  weekly.forEach((bucket, idx) => {
    const x = 18 + idx * 56;
    const barMaxH = 135;
    const h = Math.max(4, Math.round((bucket.minutes / maxMin) * barMaxH));
    const y = 160 - h;
    svg.append(
      svgEl('rect', {
        x: String(x),
        y: String(y),
        width: '36',
        height: String(h),
        rx: '8',
        fill: bucket.minutes > 0 ? 'var(--accent)' : 'var(--bg-subtle)',
      }),
    );
    const valTxt = svgEl('text', {
      x: String(x + 18),
      y: String(Math.max(16, y - 6)),
      'text-anchor': 'middle',
      fill: 'var(--text-muted)',
      'font-size': '11',
    });
    valTxt.textContent = `${bucket.minutes}m`;
    svg.append(valTxt);

    const lblTxt = svgEl('text', {
      x: String(x + 18),
      y: '184',
      'text-anchor': 'middle',
      fill: 'var(--text-muted)',
      'font-size': '12',
    });
    lblTxt.textContent = bucket.label;
    svg.append(lblTxt);
  });

  const exportBtn = el('button', { type: 'button', class: 'btn btn-primary btn-sm', 'data-testid': 'export-json-btn' }, 'Export JSON Backup');
  exportBtn.addEventListener('click', () => {
    const blob = new Blob([serializeState(state)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = el('a', { href: url, download: 'focusflow-backup.json' });
    a.click();
    URL.revokeObjectURL(url);
    showToast('Backup exported as JSON.');
  });

  const importInput = el('input', { type: 'file', accept: 'application/json', class: 'sr-only', id: 'import-file-input' });
  const importLabel = el('label', { for: 'import-file-input', class: 'btn btn-sm', role: 'button', tabindex: '0' }, 'Import JSON');
  importInput.addEventListener('change', async () => {
    const file = importInput.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as unknown;
      const validated = validateImportedState(parsed);
      if (!validated) {
        showToast('Invalid backup file schema.');
        return;
      }
      state = validated;
      applyTheme();
      persist();
      showToast('Backup imported successfully.');
      render();
    } catch {
      showToast('Failed to parse JSON backup.');
    }
  });

  const recentList = el('ul', { class: 'list' });
  const recentSessions = state.sessions.slice(0, 6);
  if (recentSessions.length === 0) {
    recentList.append(el('li', { class: 'empty-state' }, 'No focus sessions logged yet.'));
  } else {
    for (const s of recentSessions) {
      recentList.append(
        el(
          'li',
          { class: 'item-row' },
          el('div', {}, el('div', { class: 'item-title' }, s.label), el('span', { class: 'badge' }, s.date)),
          el('span', { class: 'badge badge-success' }, `${s.minutes}m`),
        ),
      );
    }
  }

  return el(
    'div',
    { class: 'grid-2' },
    el(
      'section',
      { class: 'card' },
      el('h2', {}, 'Weekly Focus Rhythm'),
      el('p', { class: 'card-subtitle' }, 'Total deep focus minutes logged over the last 7 days.'),
      svg,
      el('div', { class: 'nav-actions', style: 'margin-top:16px;' }, exportBtn, importLabel, importInput),
    ),
    el(
      'section',
      { class: 'card' },
      el('h2', {}, 'Recent Sessions'),
      el('p', { class: 'card-subtitle' }, 'Your latest completed focus and break blocks.'),
      recentList,
    ),
  );
}

function render(): void {
  const root = document.getElementById('app');
  if (!root) return;
  root.replaceChildren();

  const main = el('main', { id: 'main-content', tabindex: '-1' });
  main.append(buildKpiRow());
  if (activeTab === 'focus') {
    main.append(el('div', { class: 'grid-2' }, buildFocusCard(), buildHabitsCard(true)));
  } else if (activeTab === 'habits') {
    main.append(buildHabitsCard(false));
  } else {
    main.append(buildInsightsCard());
  }

  const footer = el(
    'footer',
    { class: 'footer' },
    'Original clean-room implementation inspired by ',
    el('a', { href: SOURCE_REEL_URL, target: '_blank', rel: 'noopener noreferrer' }, CREATOR_ATTR),
    ' · MIT Licensed · Data stays private in your browser.',
  );

  root.append(el('div', { class: 'shell' }, buildHeader(), main, footer));
  renderToastOnly();
}

applyTheme();
render();

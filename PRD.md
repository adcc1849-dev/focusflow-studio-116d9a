# Product Requirements Document — FocusFlow Studio

- **Project ID**: `r2a-20261226-116d9a76`
- **Slug**: `focusflow-studio-116d9a`
- **Source Reel URL**: https://www.instagram.com/reel/REEL2APP_E2E_V3/
- **Creator Attribution**: @reel2app_verification_spec
- **Licensing Notice**: Original clean-room implementation inspired by functionality demonstrated by @reel2app_verification_spec (https://www.instagram.com/reel/REEL2APP_E2E_V3/). All code, design assets, and copy in this repository are independently authored and MIT-licensed.

## Summary

Original responsive web application inspired by @reel2app_verification_spec: Deep-work focus timer paired with daily habit streaks and weekly rhythm insights.

## Observations (Directly Verified)

- Source Reel URL: https://www.instagram.com/reel/REEL2APP_E2E_V3/
- Attributed creator: @reel2app_verification_spec
- Caption text inspected: "Deep-work focus timer with 25/5/15 presets, daily habit streaks, category filtering, 7-day focus analytics chart, dark/light theme, and local JSON backup."
- Visual observation: End-to-end verification run validating factory, TypeScript, ESLint, unit/integration tests, headless Chrome Playwright CUJ/mobile/a11y QA, security gates, separate GitHub repo, free-tier GitHub Pages HTTPS deploy, and live smoke test.

## Inferences (Design & Architecture Deductions)

- Combining a focus timer with daily habit tracking turns passive productivity Reel concepts into a cohesive daily tool.
- Local browser persistence keeps hosting 100% free, fast, private, and offline-capable with zero PII sent to servers.
- Original SVG progress visuals avoid heavy chart library vulnerabilities and keep bundle size tiny.

## Unknowns & Open Items

- Original creator's internal backend stack, database engine, and private APIs are not visible in the Reel.
- Any audio-only spoken requirements or off-screen settings require manual confirmation if no transcript is provided.
- Commercial trademarks or proprietary assets shown in the Reel are intentionally excluded from this original implementation.

## Screens

- Focus Studio (Timer + Active Task)
- Habit Tracker & Streaks
- Insights (Weekly Chart)
- Settings & Backup

## Navigation

- Accessible top navigation tabs (Focus, Habits, Insights)
- Responsive mobile tab bar

## Components

- Configurable Pomodoro/Focus countdown ring with pause/resume/reset
- Session intent selector (Deep Work, Short Break, Long Break)
- Daily habit checklist with streak counters and category filter
- Quick-add habit form with inline validation
- 7-day focus minutes SVG bar chart
- Theme toggle (dark/light) and JSON export/import

## Interactions

- Start, pause, reset, and switch focus timer presets (25/5/15 min or custom)
- Complete a focus session and log minutes automatically to Insights
- Create, toggle completion for today, filter by category, and delete habits
- Track live daily completion rate and consecutive-day streak
- Persist all state safely in browser localStorage with schema validation
- Export/import workspace data as validated JSON

## Data Inputs

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `habitTitle` | `string` | `True` | Habit name (2–80 chars) |
| `category` | `enum(Health,Deep Work,Learning,Mindfulness)` | `True` | Habit grouping |
| `targetMinutes` | `number` | `True` | Focus session duration (1–120 minutes) |

## Outputs

- Live countdown clock and ARIA-announced session state
- Today's completion percentage and active streak count
- 7-day SVG activity bar chart
- Validated JSON backup download

## Backend, Auth & Integrations

- **Backend**: Zero-server client-side persistence via validated localStorage with JSON export/import.
- **Authentication**: No account required; all data remains local to the user's browser.
- **External Integrations**: None (self-contained)

## Responsive Behaviour

- Mobile viewport (390×844): single-column stack, touch targets ≥ 44px, zero horizontal overflow
- Tablet viewport (768×1024): balanced 2-column grid with persistent header
- Desktop viewport (1280×800): centered max-width workspace with side-by-side focus & habit panels

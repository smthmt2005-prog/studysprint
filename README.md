# StudySprint

A responsive, local-first study planner built for the IAIB 2026 StudySprint brief. It runs entirely in the browser: no account, server, database, API key, or third-party runtime service is required.

## Run locally

```bash
npm install
npm run dev
```

Run verification checks:

```bash
npm test
npm run verify
```

Create a production build with `npm run build`; Vite writes the static bundle to `dist/`.

## IAIB mandatory-feature checklist

| IAIB feature | StudySprint implementation |
|---|---|
| **F1 · Add an entry** | Session form captures date, subject, topic, positive minutes, confidence (1–5), study mode, and an optional linked planned task. Rejects blank or oversized topics, invalid calendar dates, future dates, non-integer minutes, values outside 1–1,440 minutes, and confidence outside 1–5. |
| **F2 · Saved history** | All sessions, tasks, notes, revisions, flashcards, timers, and milestone unlocks persist in browser `localStorage`, ordered newest first by local study date and creation timestamp. |
| **F3 · Edit and delete** | Any saved session, task, revision item, or flashcard can be edited or removed with Undo support. Deleting a planned task preserves any historical study sessions that referenced it. All dashboard metrics, charts, alerts, and daily progress recalculate from saved records. |
| **F4 · Filter or search** | Study Log supports combined live text search (across subject, topic, and mode), subject filtering, and calendar date range filtering. |
| **F5 · Goal and dashboard** | Rolling 7-day target (today + 6 preceding local calendar days), 7-day activity chart with pointer scrubbing, subject distribution, and a two-layer progress view combining daily targets with 7 permanent achievements. |
| **F6 · Smart alerts** | Calculates genuine date-gap alerts per subject, exam-horizon alerts when `examDate` is within 21 days, rolling 7-day target shortfall/completion status, and low-confidence subject flags directly from saved sessions. |

**Rolling week:** today and the six preceding local calendar days, not Monday–Sunday.

## The Learning Loop & key workflows

- **Plan-to-session linking:** Planned tasks support an optional estimated duration and a one-tap **Log time** action that opens the session modal prefilled and linked to the task without auto-completing it. Multiple sessions can be logged per task, and Daily Plan compares planned completion against actual measured minutes.
- **Two-layer achievement system:**
  - *Today's progress* tracks daily study minutes from saved sessions, due/overdue revisions, and today's planned tasks.
  - *7 permanent milestones* (*First Block*, *Three-Day Rhythm*, *A Wider Week*, *Second Look*, *Plan Into Practice*, *Recall in Use*, *Thirty-Day Rhythm*) evaluate only non-sample records (`sample !== true`) and stay permanently unlocked once earned.
- **Low-confidence revision loop:** Saving a session rated 1–2/5 offers **Add to revision for tomorrow** with normalized duplicate prevention (`1d → 3d → 7d → 14d → 30d` intervals).
- **Deterministic Next Useful Step:** Overview prioritizes overdue revisions, revisions due today, incomplete high-priority tasks due today, neglected or unstudied subjects, unscheduled low-confidence topics, remaining daily target, or flashcard practice.
- **Honest subject insights:** Compares the latest 3 sessions vs. preceding 3 sessions once a subject reaches 6+ sessions, lists recent weak topics for revision scheduling, and keeps unstudied subjects separated rather than plotting zero confidence.
- **Focus & Tracker accuracy:** Focus intervals only contribute study minutes once explicitly saved, cannot be double-logged on the same completed block, and preserve wall-clock timing across routes and tabs.

## Data and privacy

All records and preferences are stored locally in `localStorage` under `studysprint_wp_v1`. Use **Settings → Export backup** before clearing browser data or moving devices. Import supports both earlier `version: 1` backups and backups with task links, estimates, revision confidence history, and milestone records.

Do not enter passwords, API keys, or sensitive personal information.

## Tools and libraries used

- **React 19** & **React DOM:** component UI architecture.
- **React Router (`react-router-dom`):** client-side navigation across Overview, Study Space, Study Log, Daily Plan, Focus Mode, Study Tracker, Recall & Revision, Goals, Insights, and Settings.
- **TypeScript:** strict static typing across models, validation, analytics, achievements, and storage.
- **Vite 6:** local development server and production bundling.
- **Framer Motion:** physics-backed UI transitions honoring `prefers-reduced-motion` and in-app reduced motion.
- **`@paper-design/shaders-react`:** ambient `GrainGradient` backdrop behind translucent glass surfaces.
- **`lucide-react` & Apple-style duotone icons (`src/components/AppleIcons.tsx`):** interface iconography.
- **Browser `localStorage`:** zero-backend local persistence.

## Liquid Glass refraction engine

Designated UI chrome surfaces render translucent glass layers over the animated backdrop using SDF Snell displacement maps (`src/utils/liquidGlass.ts`) and deduplicated SVG filters (`src/components/LiquidGlassEngine.tsx`) in Chromium/Blink browsers, falling back cleanly to frosted backdrop blur in WebKit/Firefox and under **Reduce transparency**. Append `?glass-test=1` to inspect the optical test harness.

## Release notes

See [CHANGELOG.md](./CHANGELOG.md).

# StudySprint

**A local-first smart study planner for students.** StudySprint turns study-session logs into a clear view of time spent, subject coverage, confidence, revision priorities, and progress towards a weekly study goal.

<p align="center">
  <a href="https://studysprint-smthmt2005-prog.vercel.app/"><strong>Open the live app</strong></a>
  &nbsp; · &nbsp;
  <a href="https://github.com/smthmt2005-prog/studysprint"><strong>View source on GitHub</strong></a>
</p>

## Project overview

Students can use StudySprint to record study sessions, organise planned work, review topics, and understand which subjects may need more attention. The application runs in the browser without an account or backend service. Its study records and preferences are saved locally in the user's browser.

The interface uses an animated warm paper-texture background, translucent Liquid Glass surfaces, and a blue-and-gold visual identity.

## Screenshots

### Study Tracker · Desktop

![StudySprint Study Tracker desktop screenshot](docs/screenshots/study-tracker-desktop.jpg)

This is an actual StudySprint interface capture showing the Study Tracker, session controls, subject and topic selectors, confidence rating, and study-mode selector.

> Additional screenshots of Overview, Study Log, Recall & Revision, and mobile layouts should be added here after capturing the final submission build.

## IAIB 2026 mandatory feature mapping

The official brief requires all six features, a responsive laptop-and-phone experience, local browser persistence, no login, and sample or fictional data.

| Requirement | Current implementation |
|---|---|
| **F1 · Add an entry** | The session form records date, subject, study duration, and confidence (1–5), with optional chapter/topic and study-mode details. Validation rejects missing required values, invalid or future dates, non-integer durations, values outside 1–1,440 minutes, and confidence ratings outside 1–5. |
| **F2 · Saved history** | Study sessions are persisted in browser `localStorage` and ordered newest first. The application also stores related planning, revision, flashcard, and preference data locally. |
| **F3 · Edit and delete** | Study Log supports editing and deleting saved sessions. Related workspace data is recalculated from the saved records. |
| **F4 · Filter or search** | Study Log supports text search across session information, subject filtering, and a date-range filter. |
| **F5 · Goal and dashboard** | Overview includes rolling 7-day study time, an activity chart, time by subject, and weekly-goal progress. The lowest-confidence subject is calculated and displayed in Insights under Revision Priority. **Brief-alignment check:** the official brief asks for the weakest-subject indicator on the dashboard itself, so its placement on Overview still needs to be completed or verified before judging. |
| **F6 · Smart alerts** | The analytics layer calculates date-based subject-inactivity alerts, exam-horizon alerts, rolling weekly-goal status, and low-confidence alerts from saved data. **Brief-alignment check:** on the current `main` branch, alert data is generated and exposed through workspace state, but a visible component rendering that alert list was not found. The user-facing alert display still needs to be completed or verified before judging. |

### Rolling 7-day calculation

For this project, “this week” means today plus the previous six calendar days. It is a rolling seven-day window, not a Monday-to-Sunday week.

## Other included workflows

- **Study Space:** organise subject, chapter, and topic-level study work.
- **Recall & Revision:** review saved revision items and practise flashcards.
- **Daily Plan:** organise planned tasks and link measured study sessions to planned work.
- **Study Tracker:** run a study timer and save completed study time to the log.
- **Goals & Achievements:** track daily progress and permanent milestones.
- **Insights:** inspect subject confidence, weaker topics, and revision priorities.
- **Focus Mode:** use a focused study interval.
- **Settings:** manage goals and preferences, and export or import a JSON backup.

## Local setup

### Requirements

- Node.js (LTS recommended)
- npm

### Install and run

```bash
git clone https://github.com/smthmt2005-prog/studysprint.git
cd studysprint
npm install
npm run dev
```

Vite prints the local development URL in the terminal.

### Verification and production build

```bash
npm test
npm run typecheck
npm run build
npm run verify
```

- `npm test` runs the repository's logic and Liquid Glass verification scripts.
- `npm run typecheck` runs the TypeScript compiler without emitting files.
- `npm run build` runs type-checking, tests, and the Vite production build.
- `npm run verify` runs the production verification build.

The production bundle is generated in `dist/`.

## Technology, libraries, and tools disclosure

The project uses the following application dependencies and development tools. AI-assisted tools are disclosed below as required by the IAIB brief.

### Application libraries

| Tool / library | Purpose |
|---|---|
| React 19 | Component-based interface |
| React DOM 19 | Browser rendering |
| React Router DOM 7 | Client-side page navigation |
| TypeScript 5 | Static typing |
| Vite 6 | Development server and production bundler |
| Framer Motion 15 | Interface motion and transitions |
| `@paper-design/shaders-react` 0.0.84 | Animated GrainGradient background |
| `lucide-react` | Interface iconography |
| Browser `localStorage` | Local persistence without an application backend |

### Development dependencies

- `@vitejs/plugin-react`
- `@types/react`
- `@types/react-dom`

Exact dependency ranges are recorded in `package.json` and `package-lock.json`.

### AI tools and app/design builders

The following AI-assisted tools and builders were used during project planning, design, implementation, asset work, or refinement:

- **ChatGPT (OpenAI):** planning, requirements analysis, research, prompt development, and implementation support.
- **Google AI Studio:** AI-assisted application development and refinement.
- **Claude Code:** AI-assisted coding and codebase changes.
- **MagicPath:** interface/design exploration and dashboard work.
- **Stitch:** design/animation asset workflow; the related source package is retained in the repository as `stitch_dynamic_logo_intro_animation.zip`.

### Development, source control, and deployment tools

- **Node.js and npm:** dependency installation, local development, scripts, and builds.
- **Git and GitHub:** source control and public repository hosting.
- **Vercel:** public deployment and production hosting.

## Data storage and privacy

- Study data is stored in the current browser's `localStorage` under the key `studysprint.iaib.v1`.
- No user account, login, application server, or external database is required for the study-tracking workflow.
- Data is browser- and device-specific. It does not automatically synchronise between different browsers or devices.
- Use **Settings → Export backup** before clearing browser data or moving to another device.
- JSON import supports earlier version-1 backups as well as the extended task, revision, confidence-history, and milestone records.
- Use fictional/sample information for demonstrations. Do not enter passwords, API keys, or sensitive personal information.

The repository's `.gitignore` excludes `.env`, `.env.local`, and local environment-specific files. Do not commit credentials, private keys, tokens, or other secrets.

## Submission links

| Submission item | Link / status |
|---|---|
| **Public GitHub repository** | [https://github.com/smthmt2005-prog/studysprint](https://github.com/smthmt2005-prog/studysprint) |
| **Deployed live application** | [https://studysprint-smthmt2005-prog.vercel.app/](https://studysprint-smthmt2005-prog.vercel.app/) |
| **2–3 minute explanation video** | [Watch the StudySprint explanation video](https://drive.google.com/file/d/1Mo5dIEj1H6WTlFo9IotoWsrTr3I1vGRi/view?usp=sharing) *(Google Drive; set access to Anyone with the link → Viewer)* |

The live app should remain publicly accessible through the IAIB screening period. The official brief specifies keeping the deployment available until **27 December 2026**.

## Release notes

See [CHANGELOG.md](./CHANGELOG.md).

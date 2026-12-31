# StudySprint

**A focused, local-first study planner that turns study activity into clear next steps.**

StudySprint helps students plan their work, track study sessions, reflect on confidence, and build a consistent revision routine — all in a responsive browser app with no account required.

<p align="center">
  <a href="https://studysprint-smthmt2005-prog.vercel.app/"><strong>Launch StudySprint</strong></a>
  &nbsp;·&nbsp;
  <a href="https://github.com/smthmt2005-prog/studysprint"><strong>Source code</strong></a>
  &nbsp;·&nbsp;
  <a href="https://drive.google.com/file/d/1Mo5dIEj1H6WTlFo9IotoWsrTr3I1vGRi/view?usp=sharing"><strong>Project walkthrough</strong></a>
</p>

---

## What you can do

- **Track study sessions** with date, subject, duration, confidence, and optional topic and study-mode details.
- **Review your study history** with search, subject filters, date ranges, editing, and deletion.
- **Plan your day** with tasks, estimated time, and links between planned work and recorded sessions.
- **Prioritise revision** using confidence history, low-confidence topics, and revision follow-ups.
- **Practise recall** with revision items and flashcards.
- **Understand your progress** through weekly activity, subject-level study time, goals, and insights.
- **Keep your data portable** with JSON export and import.

StudySprint also includes a study timer, focus tools, goals and achievements, and configurable preferences.

## Screenshots

### Study Tracker

![StudySprint Study Tracker desktop screenshot](docs/screenshots/study-tracker-desktop.jpg)

## Get started

### Requirements

- Node.js (LTS recommended)
- npm

### Run locally

```bash
git clone https://github.com/smthmt2005-prog/studysprint.git
cd studysprint
npm install
npm run dev
```

Vite prints the local development URL in your terminal.

### Verify and build

```bash
npm test
npm run typecheck
npm run build
```

The production build is generated in `dist/`.

Available scripts:

| Command | Purpose |
|---|---|
| `npm run dev` | Start the local Vite development server |
| `npm test` | Run the repository's logic and Liquid Glass verification scripts |
| `npm run typecheck` | Run TypeScript checks without emitting files |
| `npm run build` | Type-check, run tests, and create the production build |
| `npm run preview` | Preview the production build locally |
| `npm run verify` | Run the production verification build |

## How data works

StudySprint is local-first. Study records and preferences are stored in the browser's `localStorage`; the current storage key is `studysprint.iaib.v1`.

- No account or login is required.
- Data stays in the browser and device where it was created; it does not automatically sync across devices.
- Export a JSON backup from **Settings** before clearing browser data or moving to another device.
- Import a compatible StudySprint JSON backup to restore your data.
- Use sample information for demonstrations and avoid entering passwords, API keys, or sensitive personal information.

## Built with

| Technology | Role |
|---|---|
| React 19 | User interface |
| TypeScript 5 | Application typing |
| Vite 6 | Development and production tooling |
| React Router DOM 7 | Client-side navigation |
| Framer Motion 15 | Motion and transitions |
| `@paper-design/shaders-react` | Animated GrainGradient background |
| `lucide-react` | Interface icons |
| Browser `localStorage` | Local data persistence |

## AI-assisted development disclosure

AI-assisted tools were used as part of the planning, design, implementation, and refinement workflow:

- **ChatGPT (OpenAI):** planning, requirements analysis, research, prompt development, and implementation support.
- **Google AI Studio:** AI-assisted application development and refinement.
- **Claude Code:** coding assistance and codebase changes.
- **MagicPath:** interface and design exploration.
- **Stitch:** design and animation asset workflow.

The application libraries and development tools are listed above; exact dependency versions are recorded in `package.json` and `package-lock.json`.

## Project links

| Resource | Link |
|---|---|
| Live application | [studysprint-smthmt2005-prog.vercel.app](https://studysprint-smthmt2005-prog.vercel.app/) |
| Source repository | [github.com/smthmt2005-prog/studysprint](https://github.com/smthmt2005-prog/studysprint) |
| Explanation video | [Watch the project walkthrough](https://drive.google.com/file/d/1Mo5dIEj1H6WTlFo9IotoWsrTr3I1vGRi/view?usp=sharing) |

## Contributing

Issues and pull requests are welcome. For a substantial change, open an issue first to describe the problem or proposed improvement.

When contributing:

1. Keep changes focused and explain the user-facing impact.
2. Run `npm test`, `npm run typecheck`, and `npm run build` before submitting.
3. Do not commit credentials, private keys, tokens, local environment files, or personal study data.

## License

No license file is currently included. Unless a license is added, the repository remains under the default copyright terms and should not be assumed to grant permission to reuse, redistribute, or modify the code.

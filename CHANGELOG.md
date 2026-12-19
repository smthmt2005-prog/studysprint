# Changelog

## 1.1.0

- **Task-to-session linking:** Added optional `estimatedMinutes` on planned tasks and `taskId` / `taskTitle` links on study sessions. Added **Log time** actions on Daily Plan rows, multiple-session summing per task, and plan-vs-actual completion summaries while keeping historical sessions intact when a task is deleted.
- **Two-layer Goals & Achievements:** Added a daily progress layer (logged study minutes vs. daily goal, due/overdue revisions, and today's planned tasks) alongside 7 permanent verified milestones (`first-block`, `three-day-rhythm`, `wider-week`, `second-look`, `plan-into-practice`, `recall-in-use`, `thirty-day-rhythm`) that exclude sample records and persist once unlocked.
- **Low-confidence → Revision loop:** Added one-tap **Add to revision for tomorrow** follow-ups after 1–2/5 confidence sessions with case/whitespace-normalized deduplication, `previousConfidence` tracking across reviews, and actionable weakest-recent-topic scheduling in Insights.
- **Deterministic Next Useful Step:** Upgraded the Overview recommendation card with a strict 7-tier priority ladder (overdue revisions, due revisions, urgent open tasks, subject gaps, unscheduled low-confidence topics, remaining daily target, caught-up flashcard review) wired to real workspace actions and Recall deep-linking.
- **Insights & Focus integrity:** Added self-reported 3-vs-3 confidence trend comparisons (when >= 6 sessions exist per subject), separated unstudied subjects from low-confidence subjects, prevented unstarted Focus timers from claiming full block duration, and blocked duplicate logging of finished Focus intervals.
- **Verification:** Expanded `scripts/verify-logic.mjs` from 10 to 12 suites covering achievements, task-session linking, confidence trends, recommendation priority, and legacy v1 backup compatibility.

## 1.0.0

- Finalized the MagicPath dashboard design as a responsive React + TypeScript application.
- Preserved the current CSS, typography, component styling, charts, sidebar and mobile navigation.
- Implemented persistent browser storage for study sessions, daily tasks, notes, goals, appearance and preferences.
- Added strict session validation, validated JSON backup import, export and confirmed deletion.
- Made Science inactivity and weekly-goal reminders independently dynamic.
- Made progress milestones reflect actual recorded study activity.
- Removed prototype-only actions that previously advertised unfinished subject/chapter creation.
- Added documented IAIB F1–F6 compliance and privacy notes.

# StudySprint V3 QA Notes

The current, evidence-backed QA status is maintained in [`QA_REPORT.md`](QA_REPORT.md).

Completed checks in this environment:
- `npm run typecheck`: PASS.
- `npm test`: PASS for rolling seven-day calculations, all-time totals, weakest-subject selection, dynamic alerts, and study-session validation.

Not verified in this environment:
- Vite production build, because the available dependency tree is Windows-specific and lacks Rollup's Linux optional binary.
- Actual browser screenshots and interactive visual QA. Capture these after installing dependencies on the target Windows machine.

Do not mark the remaining checks PASS until they have been completed in a real browser.

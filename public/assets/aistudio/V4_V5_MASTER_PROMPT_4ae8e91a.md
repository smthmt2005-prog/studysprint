# STUDYSPRINT V4 → V5 MASTER REFINEMENT PROMPT

## Role
Act as a principal product designer, senior frontend architect, interaction and motion engineer, accessibility specialist, and QA lead. You are working on the existing StudySprint application. Your objective is not to decorate a dashboard. Your objective is to raise the product's visual quality, usability, consistency, and engineering reliability to a polished commercial-web standard.

## Source-of-truth order
1. The current StudySprint V5 source code and assets.
2. The StudySprint V3/V4 directives and original Master Design and Engineering Brief.
3. The IAIB 2026 Official Problem Statement.
4. The approved StudySprint Visual Identity Specification.
5. The complete supplied `apple-design/SKILL.md`.
6. Current official documentation for any library or API you intend to use.

Read every supplied source completely before implementation. Do not rely on summaries. Preserve the exact product requirements and distinguish source-derived requirements from your own design judgement. Do not invent functionality, statistics, or successful QA results.

## Product identity that must remain intact
- Product: StudySprint, a personal, browser-based study planner.
- Warm cream/peach animated Paper GrainGradient background using the actual `@paper-design/shaders-react` implementation and approved configuration. Do not replace it with a static image or CSS-only imitation.
- Original blue-and-gold brand identity and supplied logo artwork. Preserve artwork, proportions, and transparency. Use the illustrated logo prominently at the top-right of the topbar; never show both official logo variants on one screen.
- SF Pro visual direction with legitimate resources and robust system fallbacks.
- Apple-inspired craftsmanship, not an imitation of Apple's own product UI.
- Local-first architecture. No authentication, remote database, or unnecessary backend.

## Mandatory IAIB functionality
Preserve and test all six requirements:
1. Add a study entry with date, subject, positive duration, and confidence rating 1–5. Reject empty, impossible, or invalid values.
2. Persist entries in localStorage and show newest first.
3. Edit and delete entries, recalculating all dependent UI immediately.
4. Search and filter by subject and date range.
5. Weekly goals, accurate totals, charts, and progress. “This week” means today and the previous six calendar days.
6. At least two genuinely data-driven alerts, including a date-based alert.

Every statistic must derive from saved data. Do not replace calculations with demo values. Protect existing user data and avoid destructive migrations.

---

# V4: DESIGN AND IMPLEMENTATION PROGRAM

Execute the stages below in order. Each stage is a complete, reviewable increment. Do not skip ahead to decorative polish while foundational hierarchy or behaviour remains weak. Keep a short decision log and update the changelog after each stage.

## V4.1 — Product audit and visual diagnosis
**Goal:** Understand the current product before changing it.

1. Inspect every route and every existing component, including Dashboard, Study Log, Goals, Subjects, Subject Details, Tasks, Task Details, Insights, and Settings where present.
2. Inspect the current tokens, CSS cascade, responsive rules, data model, storage layer, calculations, validation, routing, and dependencies.
3. Run the app in a real browser. Capture baseline screenshots at 1440px, 1024px, 768px, 390px, and 320px.
4. Build an audit table with: preserve, improve, redesign, remove, introduce.
5. Identify actual visual defects from screenshots. Do not claim visual defects from source inspection alone.
6. Record functional risks and verify the six IAIB requirements before changing them.

**Exit criteria:** Every route and major interaction is inventoried; baseline evidence exists; no implementation is started on assumptions that could have been checked.

## V4.2 — Art direction and design-system foundations
**Goal:** Establish one coherent StudySprint visual language called “Warm Precision”.

1. Define semantic tokens for ink, muted text, cobalt, gold, paper surfaces, borders, elevation, radii, spacing, typography, motion, and breakpoints.
2. Use a restrained palette: warm paper environment, deep cobalt as primary data/action colour, gold as a secondary accent, warm ivory for content surfaces.
3. Establish a typography scale with deliberate tracking, line-height, weight, and tabular numerals for metrics.
4. Define a surface hierarchy: expressive translucency only for functional navigation and overlays; calmer, more opaque content surfaces for charts, forms, metrics, and lists.
5. Standardise icon sizes/strokes, control heights, button geometry, card padding, separators, focus rings, and empty states.
6. Remove duplicate and conflicting CSS declarations rather than accumulating overrides indefinitely. Centralise tokens and component rules.

**Exit criteria:** Tokens and reusable primitives form a documented system; no page-specific arbitrary styling is added without a clear reason.

## V4.3 — Dashboard composition
**Goal:** Make the dashboard immediately understandable.

1. The first viewport must answer: How much have I studied? Am I progressing toward my goal? What should I do next?
2. Use a compact contextual introduction, one primary “Log a study session” action, weekly progress, subject distribution, recent activity, and genuinely useful alerts.
3. Prioritise hierarchy over card count. Remove redundant statistics and decorative filler.
4. Use the weekly goal ring only if it is readable, accurate, and visually balanced. Never show fabricated values.
5. Design empty, populated, loading, and error states.
6. Keep the background shader atmospheric. Ensure it never competes with dashboard information.

**Exit criteria:** Dashboard hierarchy is obvious at desktop and mobile widths; primary action is easy to find; all values are data-driven.

## V4.4 — Data visualisation and insight language
**Goal:** Give every chart a consistent visual grammar.

1. Define a consistent chart palette and typography.
2. Improve weekly activity, subject distribution, confidence indicators, goal progress, and trends where the underlying data supports them.
3. Label axes and units clearly. Provide text alternatives or summaries for charts.
4. Animate only meaningful changes. Respect reduced motion.
5. Do not introduce unsupported academic predictions, scores, or performance claims.
6. Use accessible colour contrast and do not rely on colour alone to encode meaning.

**Exit criteria:** Charts are coherent, legible, responsive, accessible, and mathematically traceable to saved records.

## V4.5 — Study Log, History, Subjects, and Tasks
**Goal:** Make the operational pages feel like one polished product.

1. Refine the study-entry form with logical grouping, concise labels, inline validation, keyboard support, and clear save/cancel feedback.
2. Organise history by date with strong scanning rhythm, compact metadata, clear duration, confidence, and contextual actions.
3. Make search and filters discoverable and easy to clear.
4. Give subject detail pages a reusable structure: identity, study time, session frequency, confidence summary, recent activity. Only show metrics supported by stored data.
5. Refine tasks without making them compete with the study-tracking purpose.
6. Create polished empty and no-results states.

**Exit criteria:** CRUD, filters, navigation, and data updates are verified in the browser; pages share consistent interaction patterns.

## V4.6 — Interaction, motion, and feedback
**Goal:** Make the interface feel responsive, coherent, and interruptible.

1. Read the Apple design skill again before implementing motion.
2. Give immediate pointer-down feedback. Use critically damped springs by default; reserve bounce for interactions with genuine momentum.
3. Menus and popovers originate from their trigger, remain within the viewport, close on outside click and Escape, and support keyboard navigation.
4. Dialogs preserve and restore focus, have clear dismissal paths, and do not trap users unexpectedly.
5. Add meaningful success, error, warning, and status feedback. Use undo for destructive actions when appropriate.
6. Avoid animation that delays input, blocks interaction, or repeatedly distracts.
7. Respect system and application reduced-motion preferences.

**Exit criteria:** Every important interaction works with pointer and keyboard; transitions can be interrupted; reduced-motion mode remains usable.

## V4.7 — Responsive and accessibility refinement
**Goal:** Design mobile as a first-class expression of the product.

Test at 320, 360, 375, 390, 430, 768, 1024, 1280, and 1440 CSS pixels.

1. Redesign navigation for small screens rather than shrinking the desktop sidebar.
2. Check topbar density and official logo visibility.
3. Reflow charts, forms, lists, and dialogs intentionally.
4. Check touch target size, keyboard focus, text zoom, contrast, semantic landmarks, labels, and screen-reader announcements.
5. Respect `prefers-reduced-motion`, `prefers-reduced-transparency`, and `prefers-contrast` where supported.
6. Check for horizontal overflow, clipping, sticky elements covering content, and mobile keyboard collisions.

**Exit criteria:** No known layout defects at target widths; essential workflows remain possible on a narrow phone.

## V4.8 — Performance, browser QA, and release hardening
**Goal:** Ship only what has been verified.

1. Profile shader rendering, re-renders, transitions, chart work, and memory usage.
2. Pause unnecessary shader work when the page is hidden. Keep a usable static fallback for unsupported WebGL or accessibility preferences.
3. Run type checks, automated tests, production build, and browser interaction tests.
4. Test add/edit/delete, search, filters, weekly boundaries, goal progress, alerts, localStorage persistence, refresh, export/import, navigation, keyboard, and reduced motion.
5. Capture real screenshots at every target viewport. Inspect them and fix visible defects. Repeat until clean.
6. Update README, changelog, research log, QA report, and screenshots. The QA report must label each criterion PASS, FAIL, or NOT VERIFIED and include evidence.
7. Produce a clean ZIP with source, public assets, configuration, package manifest, lockfile, documentation, and Windows launch script. Exclude node_modules, caches, and temporary files.

**Exit criteria:** A clean install/build and actual browser QA are evidenced. Never mark PASS because code merely exists.

---

# V5: IMPLEMENTATION STANDARD

V5 is not a new theme layered on top of V4. It is the fully integrated, production-minded result of the V4 programme.

## Required V5 implementation work
- Build reusable, typed components where repeated UI patterns genuinely exist. Avoid unused abstractions and monolithic page components.
- Keep calculations, validation, storage, and presentation separate.
- Use semantic HTML and explicit TypeScript types. Avoid `any` unless justified and documented.
- Keep design tokens centralised. Do not create an endless chain of CSS override files.
- Use the existing shader package and verify its actual API from installed type declarations and official documentation before changing props.
- Preserve the official artwork files. Do not regenerate or distort logos.
- Add accessible chart summaries and empty states.
- Ensure all buttons have real actions. Remove dead controls and decorative fake affordances.
- Make all data-changing actions update dependent pages and alerts immediately.
- Preserve localStorage compatibility and provide safe export/import behaviour.
- Include deterministic tests for date boundaries, invalid data, calculations, and storage normalisation.

## Visual acceptance principles
- A clear focal point per page.
- A readable hierarchy at a glance.
- Consistent spacing and optical alignment.
- Deliberate typography and tabular numeric alignment.
- Warm paper atmosphere without sacrificing contrast.
- Glass reserved for functional navigation and overlays.
- Content surfaces calm, tactile, and easy to scan.
- Blue leads actions and data; gold is a restrained accent.
- Motion explains state and spatial relationships.
- No gratuitous cards, gradients, shadows, statistics, or animations.

## Final delivery
Return:
1. Complete V5 source code.
2. Clean downloadable ZIP.
3. Updated README and Windows launch instructions.
4. V4 phased implementation log showing completion of V4.1–V4.8.
5. Changelog and research log.
6. QA report with PASS / FAIL / NOT VERIFIED and evidence.
7. Real screenshots from the running browser at the required viewport sizes.
8. A short list of known limitations and any work that genuinely remains.

Do not stop at a plan or mockup. Implement the product, run it, inspect it, test it, fix it, and package it. If the environment prevents browser or build verification, state that precisely and do not fabricate evidence.

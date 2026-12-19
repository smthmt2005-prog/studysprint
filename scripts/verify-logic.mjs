import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import ts from "typescript";

const root = process.cwd();
const tmpDir = path.join(root, ".tmp-verify");

fs.rmSync(tmpDir, { recursive: true, force: true });
fs.mkdirSync(path.join(tmpDir, "utils"), { recursive: true });
fs.mkdirSync(path.join(tmpDir, "types"), { recursive: true });

const filesToCompile = [
  "src/types/study.ts",
  "src/utils/dates.ts",
  "src/utils/constants.ts",
  "src/utils/validation.ts",
  "src/utils/achievements.ts",
  "src/utils/analytics.ts",
  "src/utils/storage.ts",
];

for (const rel of filesToCompile) {
  const source = fs.readFileSync(path.join(root, rel), "utf8");
  const transpiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  });
  const rewritten = transpiled.outputText.replace(
    /require\("@\/([^"]+)"\)/g,
    (_, target) => `require("${path.join(tmpDir, target).replace(/\\/g, "/")}.cjs")`,
  );
  const outPath = path.join(tmpDir, rel.replace(/^src\//, "").replace(/\.ts$/, ".cjs"));
  fs.writeFileSync(outPath, rewritten, "utf8");
}

const require = createRequire(import.meta.url);
const dates = require(path.join(tmpDir, "utils/dates.cjs"));
const validation = require(path.join(tmpDir, "utils/validation.cjs"));
const achievements = require(path.join(tmpDir, "utils/achievements.cjs"));
const analytics = require(path.join(tmpDir, "utils/analytics.cjs"));
const storage = require(path.join(tmpDir, "utils/storage.cjs"));
const { DEFAULT_SUBJECTS } = require(path.join(tmpDir, "utils/constants.cjs"));

let suitesPassed = 0;

try {
  const fixedNow = new Date(2026, 11, 17, 14, 30, 0, 0); // Dec 17, 2026 local

  // 1. Rolling 7-day range & calendar edge cases (month/year/leap-year)
  const weekKeys = dates.getRollingWeekKeys(fixedNow);
  assert.equal(weekKeys.length, 7);
  assert.equal(weekKeys[0], "2026-12-11");
  assert.equal(weekKeys[6], "2026-12-17");

  const janBoundary = dates.getRollingWeekKeys(new Date(2026, 0, 2, 9, 0, 0));
  assert.equal(janBoundary[0], "2025-12-27");
  assert.equal(janBoundary[6], "2026-01-02");

  const leapBoundary = dates.getRollingWeekKeys(new Date(2024, 2, 2, 9, 0, 0));
  assert.equal(leapBoundary[0], "2024-02-25");
  assert.ok(leapBoundary.includes("2024-02-29"));
  assert.equal(leapBoundary[6], "2024-03-02");
  suitesPassed += 1;

  const sampleSessions = [
    {
      id: "a",
      subject: "Mathematics",
      topic: "Vectors",
      minutes: 45,
      confidence: 4,
      mode: "Practice",
      date: "2026-12-17",
      createdAt: 200,
    },
    {
      id: "b",
      subject: "Mathematics",
      topic: "Earlier same day",
      minutes: 30,
      confidence: 3,
      mode: "Revision",
      date: "2026-12-17",
      createdAt: 100,
    },
    {
      id: "c",
      subject: "Science",
      topic: "Optics",
      minutes: 50,
      confidence: 2,
      mode: "Deep focus",
      date: "2026-12-13",
      createdAt: 300,
    },
    {
      id: "old",
      subject: "History",
      topic: "Ancient India",
      minutes: 60,
      confidence: 5,
      mode: "Reading",
      date: "2026-12-10", // outside rolling 7 days
      createdAt: 400,
    },
  ];

  // 2. Daily study activity includes all 7 days including zeroes and excludes 8th day ago
  const activity = analytics.getDailyStudyActivity(sampleSessions, fixedNow);
  assert.equal(activity.days.length, 7);
  assert.equal(activity.totalMinutes, 125);
  assert.equal(activity.activeDays, 2);
  assert.equal(activity.days.find((d) => d.dateKey === "2026-12-17").minutes, 75);
  assert.equal(activity.days.find((d) => d.dateKey === "2026-12-15").minutes, 0);
  suitesPassed += 1;

  // 3. Newest-first chronological ordering (study date desc, then createdAt desc)
  const ordered = analytics.sortSessionsNewestFirst(sampleSessions);
  assert.deepEqual(
    ordered.map((s) => s.id),
    ["a", "b", "c", "old"],
  );
  suitesPassed += 1;

  // 4. Weekly goal math & streak
  const progress = analytics.getWeeklyGoalProgress(sampleSessions, 4, fixedNow);
  assert.equal(progress.weekMinutes, 125);
  assert.equal(progress.remainingMinutes, 115);
  assert.equal(progress.percent, 52);
  assert.equal(analytics.getStudyStreak(sampleSessions, fixedNow), 1);
  suitesPassed += 1;

  // 5. Validation checks (sessions + optional task estimates)
  assert.equal(
    validation.validateSessionInput(
      { subject: "Science", topic: "   ", minutes: 30, confidence: 3, mode: "Practice", date: "2026-12-17" },
      fixedNow,
    ).valid,
    false,
  );
  assert.equal(
    validation.validateSessionInput(
      { subject: "Science", topic: "Atoms", minutes: 0, confidence: 3, mode: "Practice", date: "2026-12-17" },
      fixedNow,
    ).valid,
    false,
  );
  assert.equal(
    validation.validateSessionInput(
      { subject: "Science", topic: "Atoms", minutes: 1441, confidence: 3, mode: "Practice", date: "2026-12-17" },
      fixedNow,
    ).valid,
    false,
  );
  assert.equal(
    validation.validateSessionInput(
      { subject: "Science", topic: "Atoms", minutes: 12.5, confidence: 3, mode: "Practice", date: "2026-12-17" },
      fixedNow,
    ).valid,
    false,
  );
  assert.equal(
    validation.validateSessionInput(
      { subject: "Science", topic: "Atoms", minutes: 30, confidence: 6, mode: "Practice", date: "2026-12-17" },
      fixedNow,
    ).valid,
    false,
  );
  assert.equal(
    validation.validateSessionInput(
      { subject: "Science", topic: "Atoms", minutes: 30, confidence: 3, mode: "Practice", date: "2026-02-30" },
      fixedNow,
    ).valid,
    false,
  );
  assert.equal(
    validation.validateSessionInput(
      { subject: "Science", topic: "Atoms", minutes: 30, confidence: 3, mode: "Practice", date: "2026-12-18" },
      fixedNow,
    ).valid,
    false,
  );
  const validLinkedSession = validation.validateSessionInput(
    {
      subject: "Science",
      topic: "Atoms",
      minutes: 40,
      confidence: 4,
      mode: "Practice",
      date: "2026-12-17",
      taskId: "t1",
      taskTitle: "Finish Atoms worksheet",
    },
    fixedNow,
  );
  assert.equal(validLinkedSession.valid, true);
  assert.equal(validLinkedSession.session.taskId, "t1");
  assert.equal(validLinkedSession.session.taskTitle, "Finish Atoms worksheet");

  assert.equal(
    validation.validateTaskInput({
      title: "Valid without estimate",
      subject: "Mathematics",
      due: "2026-12-17",
      priority: "High",
      estimatedMinutes: "",
    }).valid,
    true,
  );
  assert.equal(
    validation.validateTaskInput({
      title: "Invalid estimate",
      subject: "Mathematics",
      due: "2026-12-17",
      priority: "High",
      estimatedMinutes: "0",
    }).valid,
    false,
  );
  const validTaskRes = validation.validateTaskInput({
    title: "Valid with estimate",
    subject: "Mathematics",
    due: "2026-12-17",
    priority: "High",
    estimatedMinutes: "45",
  });
  assert.equal(validTaskRes.valid, true);
  assert.equal(validTaskRes.task.estimatedMinutes, 45);
  suitesPassed += 1;

  // 6. Search + subject + date range filtering + smart alerts
  const filtered = analytics.filterSessions(sampleSessions, {
    query: "opt",
    subject: "Science",
    dateFrom: "2026-12-12",
    dateTo: "2026-12-14",
  });
  assert.deepEqual(
    filtered.map((s) => s.id),
    ["c"],
  );
  const summaries = analytics.getSubjectSummaries(sampleSessions, DEFAULT_SUBJECTS, fixedNow);
  const alerts = analytics.getDataDrivenAlerts(sampleSessions, summaries, 4, "2026-12-25", fixedNow);
  assert.ok(alerts.length >= 2);
  assert.ok(alerts.some((a) => a.kind === "date-gap" || a.kind === "exam"));
  suitesPassed += 1;

  // 7. Spaced revision ladder & normalized topic deduplication
  const revLow = analytics.computeNextRevisionSchedule(3, 2, fixedNow);
  assert.equal(revLow.nextIntervalDays, 1);
  assert.equal(revLow.nextReviewDate, "2026-12-18");
  const revHigh = analytics.computeNextRevisionSchedule(3, 5, fixedNow);
  assert.equal(revHigh.nextIntervalDays, 7);
  assert.equal(revHigh.nextReviewDate, "2026-12-24");

  const dupMatch = analytics.findMatchingRevision(
    [
      {
        id: "r1",
        subject: "Science",
        topic: "Cellular   Respiration",
        nextReviewDate: "2026-12-18",
        intervalDays: 1,
        confidence: 2,
        reviewCount: 0,
        lastReviewedDate: null,
      },
    ],
    "science",
    "  cellular respiration ",
  );
  assert.ok(dupMatch);
  assert.equal(dupMatch.topic, "Cellular   Respiration");
  suitesPassed += 1;

  // 8. Achievement engine: sample exclusion & short-session anti-farming
  const defaultSnapshot = storage.createDefaultSnapshot();
  const sampleEval = achievements.evaluateAchievements(defaultSnapshot, fixedNow);
  assert.equal(sampleEval.every((a) => !a.earned), true);

  const shortSessionFarm = {
    sessions: [
      { id: "s1", subject: "Mathematics", topic: "Quick", minutes: 14, confidence: 4, mode: "Practice", date: "2026-12-17", sample: false },
      { id: "s2", subject: "Science", topic: "Quick", minutes: 14, confidence: 4, mode: "Practice", date: "2026-12-16", sample: false },
      { id: "s3", subject: "English", topic: "Quick", minutes: 14, confidence: 4, mode: "Practice", date: "2026-12-15", sample: false },
    ],
    tasks: [],
    revisions: [{ id: "r1", subject: "Science", topic: "Sample rev", nextReviewDate: "2026-12-17", intervalDays: 3, confidence: 4, previousConfidence: 1, reviewCount: 1, lastReviewedDate: "2026-12-17", sample: true }],
    flashcards: Array.from({ length: 12 }, (_, i) => ({
      id: `fc${i}`,
      subject: "Science",
      front: `Q${i}`,
      back: `A${i}`,
      confidence: 4,
      reviewCount: 1,
      lastReviewResult: i === 0 ? "remembered" : "again",
      nextReviewDate: "2026-12-20",
      sample: i < 10,
    })),
    achievements: {},
  };
  const farmEval = achievements.evaluateAchievements(shortSessionFarm, fixedNow);
  assert.equal(farmEval.find((a) => a.id === "first-footprint").earned, false);
  assert.equal(farmEval.find((a) => a.id === "three-day-thread").earned, false);
  assert.equal(farmEval.find((a) => a.id === "wider-week").earned, false);
  assert.equal(farmEval.find((a) => a.id === "second-look").earned, false);
  assert.equal(farmEval.find((a) => a.id === "memory-builder").earned, false);

  // Unlocks from the earlier seven-milestone catalogue migrate to their rarity-system equivalents.
  const legacyUnlocks = achievements.reconcileAchievements({
    ...shortSessionFarm,
    achievements: {
      "first-block": { unlockedAt: "2026-12-01T10:00:00.000Z" },
      "three-day-rhythm": { unlockedAt: "2026-12-02T10:00:00.000Z" },
      "recall-in-use": { unlockedAt: "2026-12-03T10:00:00.000Z" },
      "thirty-day-rhythm": { unlockedAt: "2026-12-04T10:00:00.000Z" },
    },
  }, fixedNow);
  assert.equal(legacyUnlocks.evaluated.find((a) => a.id === "first-footprint").unlockedAt, "2026-12-01T10:00:00.000Z");
  assert.equal(legacyUnlocks.evaluated.find((a) => a.id === "three-day-thread").unlockedAt, "2026-12-02T10:00:00.000Z");
  assert.equal(legacyUnlocks.evaluated.find((a) => a.id === "memory-builder").unlockedAt, "2026-12-03T10:00:00.000Z");
  assert.equal(legacyUnlocks.evaluated.find((a) => a.id === "monthly-rhythm").unlockedAt, "2026-12-04T10:00:00.000Z");
  suitesPassed += 1;

  // 9. Achievement engine: rarity milestones unlock from real evidence & remain permanently unlocked
  const fullMilestoneSnapshot = {
    sessions: [
      // 12 distinct days >= 20m across 30 days ending Dec 17, including 3 consecutive days & 3 subjects >= 20m in last 7d
      ...Array.from({ length: 12 }, (_, idx) => {
        const day = dates.addDaysToKey("2026-12-17", -(idx === 0 ? 0 : idx === 1 ? 1 : idx === 2 ? 2 : idx * 2));
        const subj = idx === 0 ? "Mathematics" : idx === 1 ? "Science" : idx === 2 ? "English" : "History";
        return {
          id: `real-s-${idx}`,
          subject: subj,
          topic: `Topic ${idx}`,
          minutes: 25,
          confidence: 4,
          mode: "Practice",
          date: day,
          taskId: idx < 5 ? `real-t-${idx}` : undefined,
          sample: false,
        };
      }),
    ],
    tasks: Array.from({ length: 5 }, (_, idx) => ({
      id: `real-t-${idx}`,
      title: `Task ${idx}`,
      subject: "Mathematics",
      due: "2026-12-17",
      priority: "High",
      done: true,
      sample: false,
    })),
    revisions: [
      {
        id: "real-rev-1",
        subject: "Science",
        topic: "Respiration",
        nextReviewDate: "2026-12-20",
        intervalDays: 3,
        confidence: 3,
        previousConfidence: 2,
        reviewCount: 1,
        lastReviewedDate: "2026-12-17",
        sample: false,
      },
    ],
    flashcards: Array.from({ length: 10 }, (_, idx) => ({
      id: `real-fc-${idx}`,
      subject: "Science",
      front: `Front ${idx}`,
      back: `Back ${idx}`,
      confidence: 4,
      reviewCount: 1,
      lastReviewResult: "remembered",
      nextReviewDate: "2026-12-21",
      sample: false,
    })),
    achievements: {},
  };

  const rec1 = achievements.reconcileAchievements(fullMilestoneSnapshot, fixedNow);
  const expectedEarnedIds = [
    "first-footprint", "settling-in", "three-day-thread", "wider-week",
    "first-discovery", "second-look", "first-commitment", "plan-into-practice",
    "complete-the-cycle", "first-retrieval", "memory-builder",
  ];
  assert.ok(expectedEarnedIds.every((id) => rec1.evaluated.find((a) => a.id === id)?.earned), "Expected genuine rarity achievements should unlock");
  assert.ok(rec1.newlyUnlocked.length >= expectedEarnedIds.length);

  // Re-evaluating later (outside rolling windows) preserves permanent unlocks & produces 0 duplicate unlocks
  const sixtyDaysLater = new Date(2027, 1, 15, 10, 0, 0);
  const rec2 = achievements.reconcileAchievements(
    { ...fullMilestoneSnapshot, achievements: rec1.nextAchievements },
    sixtyDaysLater,
  );
  assert.equal(rec2.newlyUnlocked.length, 0);
  assert.ok(expectedEarnedIds.every((id) => rec2.evaluated.find((a) => a.id === id)?.earned), "Previously unlocked rarity achievements must remain earned");
  suitesPassed += 1;

  // 10. Task-to-session metrics & plan vs actual integrity
  const tasksForMetrics = [
    { id: "t1", title: "Algebra set", subject: "Mathematics", due: "2026-12-17", priority: "High", done: true, estimatedMinutes: 45 },
    { id: "t2", title: "Biology notes", subject: "Science", due: "2026-12-17", priority: "Medium", done: true }, // done WITHOUT session
  ];
  const sessionsForMetrics = [
    { id: "m1", subject: "Mathematics", topic: "Part 1", minutes: 20, confidence: 4, mode: "Practice", date: "2026-12-17", taskId: "t1", taskTitle: "Algebra set" },
    { id: "m2", subject: "Mathematics", topic: "Part 2", minutes: 30, confidence: 5, mode: "Practice", date: "2026-12-17", taskId: "t1", taskTitle: "Algebra set" },
    { id: "m3", subject: "English", topic: "Unlinked", minutes: 50, confidence: 4, mode: "Reading" },
  ];
  const metrics = analytics.getTaskStudyMetrics(tasksForMetrics, sessionsForMetrics);
  assert.equal(metrics.byTaskId.t1.loggedMinutes, 50);
  assert.equal(metrics.byTaskId.t1.sessionCount, 2);
  assert.equal(metrics.byTaskId.t1.hasMeasuredTime, true);
  assert.equal(metrics.byTaskId.t2.loggedMinutes, 0);
  assert.equal(metrics.byTaskId.t2.hasMeasuredTime, false);
  assert.equal(metrics.tasksWithTimeCount, 1);
  assert.equal(metrics.totalLinkedMinutes, 50);
  suitesPassed += 1;

  // 11. Self-reported confidence trends & Next Useful Step priority ordering
  const trendSessions = [
    // 6 Mathematics sessions (prev 3 = 2,2,2 -> 2.0; latest 3 = 4,4,5 -> 4.3 => increasing)
    { id: "t6", subject: "Mathematics", topic: "T6", minutes: 30, confidence: 5, mode: "Practice", date: "2026-12-17", createdAt: 600 },
    { id: "t5", subject: "Mathematics", topic: "T5", minutes: 30, confidence: 4, mode: "Practice", date: "2026-12-16", createdAt: 500 },
    { id: "t4", subject: "Mathematics", topic: "T4", minutes: 30, confidence: 4, mode: "Practice", date: "2026-12-15", createdAt: 400 },
    { id: "t3", subject: "Mathematics", topic: "T3", minutes: 30, confidence: 2, mode: "Practice", date: "2026-12-14", createdAt: 300 },
    { id: "t2", subject: "Mathematics", topic: "T2", minutes: 30, confidence: 2, mode: "Practice", date: "2026-12-13", createdAt: 200 },
    { id: "t1", subject: "Mathematics", topic: "T1", minutes: 30, confidence: 2, mode: "Practice", date: "2026-12-12", createdAt: 100 },
    // 5 Science sessions (< 6 -> no trend emitted)
    ...Array.from({ length: 5 }, (_, i) => ({
      id: `sc-${i}`,
      subject: "Science",
      topic: `S${i}`,
      minutes: 25,
      confidence: 3,
      mode: "Reading",
      date: "2026-12-17",
      createdAt: i,
    })),
  ];
  const trends = analytics.getSubjectConfidenceTrends(trendSessions, DEFAULT_SUBJECTS);
  assert.equal(trends.length, 1);
  assert.equal(trends[0].subject, "Mathematics");
  assert.equal(trends[0].previousAverage, 2.0);
  assert.equal(trends[0].recentAverage, 4.3);
  assert.equal(trends[0].direction, "increasing");

  const nextOverdue = analytics.getNextUsefulStep({
    sessions: sampleSessions,
    tasks: [{ id: "ht1", title: "Urgent task", subject: "English", due: "2026-12-17", priority: "High", done: false }],
    revisions: [
      { id: "r-due", subject: "Mathematics", topic: "Due today", nextReviewDate: "2026-12-17", intervalDays: 3, confidence: 3, reviewCount: 1, lastReviewedDate: "2026-12-14" },
      { id: "r-over", subject: "Science", topic: "Overdue item", nextReviewDate: "2026-12-15", intervalDays: 1, confidence: 2, reviewCount: 0, lastReviewedDate: null },
    ],
    summaries,
    dailyGoal: 90,
    now: fixedNow,
  });
  assert.equal(nextOverdue.priority, "overdue-revision");
  assert.equal(nextOverdue.routeState.focusRevisionId, "r-over");

  const nextHighTask = analytics.getNextUsefulStep({
    sessions: sampleSessions,
    tasks: [{ id: "ht1", title: "Urgent task", subject: "English", due: "2026-12-17", priority: "High", done: false }],
    revisions: [],
    summaries,
    dailyGoal: 90,
    now: fixedNow,
  });
  assert.equal(nextHighTask.priority, "due-task");
  assert.equal(nextHighTask.actionKind, "log-task");
  suitesPassed += 1;

  // 12. Backward-compatible v1 backup normalization & new field preservation
  assert.equal(storage.normalizeWorkspacePayload({ version: 2 }), null);
  const legacyV1Backup = {
    version: 1,
    sessions: [
      {
        id: "leg-1",
        subject: "Mathematics",
        topic: "Integrals",
        minutes: 30,
        confidence: 4,
        mode: "Practice",
        date: "2026-12-17",
        sample: false,
      },
    ],
    tasks: [
      {
        id: "leg-t1",
        title: "Solve integrals",
        subject: "Mathematics",
        due: "2026-12-17",
        priority: "Medium",
        done: false,
      },
    ],
    notes: {},
    showSample: false,
    preferences: { weeklyGoal: 10, dailyGoal: 60, dark: true, examDate: "2027-01-15" },
  };
  const importedLegacy = storage.normalizeWorkspacePayload(legacyV1Backup);
  assert.ok(importedLegacy);
  assert.equal(importedLegacy.sessions.length, 1);
  assert.equal(importedLegacy.version, 2);
  assert.equal(importedLegacy.catalogue.subjects[0].id, "sub_mathematics");
  assert.equal(importedLegacy.sessions[0].subjectId, "sub_mathematics");
  assert.equal(importedLegacy.sessions[0].topicId, null, "Unmatched legacy topic text must remain unlinked, not guessed.");
  // Silent reconciliation unlocks the new First Spark rarity achievement from a legacy v1 backup.
  assert.ok(importedLegacy.achievements["first-footprint"]?.unlockedAt);

  const modernRoundTrip = storage.normalizeWorkspacePayload({
    ...legacyV1Backup,
    sessions: [
      {
        ...legacyV1Backup.sessions[0],
        taskId: "deleted-task-id",
        taskTitle: "Preserved deleted task name",
      },
    ],
    tasks: [{ ...legacyV1Backup.tasks[0], estimatedMinutes: 40 }],
    revisionReviews: [
      {
        id: "review-rt",
        revisionId: "rev-rt",
        subject: "Science",
        topic: "Enzymes",
        reviewDate: "2026-12-17",
        reviewedAt: new Date(2026, 11, 17, 12, 0, 0).getTime(),
        confidence: 4,
        previousConfidence: 2,
        intervalDays: 7,
        nextReviewDate: "2026-12-24",
      },
    ],
    revisions: [
      {
        id: "rev-rt",
        subject: "Science",
        topic: "Enzymes",
        nextReviewDate: "2026-12-18",
        intervalDays: 3,
        confidence: 4,
        previousConfidence: 2,
        reviewCount: 1,
        lastReviewedDate: "2026-12-17",
      },
    ],
    flashcards: [
      {
        id: "fc-rt",
        subject: "Science",
        front: "Q",
        back: "A",
        confidence: 4,
        reviewCount: 1,
        nextReviewDate: "2026-12-19",
        lastReviewResult: "remembered",
      },
    ],
  });
  assert.equal(modernRoundTrip.sessions[0].taskId, "deleted-task-id");
  assert.equal(modernRoundTrip.sessions[0].taskTitle, "Preserved deleted task name");
  assert.equal(modernRoundTrip.tasks[0].estimatedMinutes, 40);
  assert.equal(modernRoundTrip.revisions[0].previousConfidence, 2);
  assert.equal(modernRoundTrip.flashcards[0].lastReviewResult, "remembered");
  assert.equal(modernRoundTrip.revisionReviews[0].id, "review-rt");
  assert.equal(modernRoundTrip.revisionReviews[0].revisionId, "rev-rt");
  assert.equal(modernRoundTrip.revisionReviews[0].nextReviewDate, "2026-12-24");

  const duplicateTopicCatalogue = {
    subjects: [{ id: "subject-science", name: "Science", status: "active", createdAt: 1 }],
    chapters: [
      { id: "chapter-one", subjectId: "subject-science", name: "Chapter One", status: "active", order: 0, createdAt: 1 },
      { id: "chapter-two", subjectId: "subject-science", name: "Chapter Two", status: "active", order: 1, createdAt: 1 },
    ],
    topics: [
      { id: "topic-one", subjectId: "subject-science", chapterId: "chapter-one", name: "Introduction", status: "active", order: 0, createdAt: 1 },
      { id: "topic-two", subjectId: "subject-science", chapterId: "chapter-two", name: "Introduction", status: "active", order: 0, createdAt: 1 },
    ],
  };
  const ambiguousLegacy = storage.normalizeWorkspacePayload({
    version: 2,
    catalogue: duplicateTopicCatalogue,
    sessions: [{
      id: "ambiguous-session", subject: "Science", topic: "Introduction",
      minutes: 20, confidence: 3, mode: "Practice", date: "2026-12-17",
    }],
    tasks: [],
    notes: {},
    showSample: false,
    preferences: { weeklyGoal: 8, dailyGoal: 90, examDate: "2027-01-15" },
  });
  assert.equal(ambiguousLegacy.sessions[0].subjectId, "subject-science");
  assert.equal(ambiguousLegacy.sessions[0].chapterId, null);
  assert.equal(ambiguousLegacy.sessions[0].topicId, null, "Duplicate names across chapters must not be auto-linked.");
  suitesPassed += 1;

  console.log(`StudySprint logic verification passed (${suitesPassed}/12 suites).`);
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}

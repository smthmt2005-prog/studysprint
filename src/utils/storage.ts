import type {
  AchievementId,
  AchievementUnlockMap,
  FlashcardItem,
  PersistedTimers,
  RevisionItem,
  RevisionReview,
  StudySession,
  StudyTask,
  StudyCatalogue,
  WorkspaceSnapshot,
  XPDailyGoalSnapshot,
  XPProgression,
  XPSourceType,
  XPTransaction,
} from "@/types/study";
import { ACHIEVEMENT_IDS, reconcileAchievements } from "@/utils/achievements";
import { STORAGE_KEY, STUDY_MODES, TASK_PRIORITIES, SUBJECT_STARTER_CHAPTERS } from "@/utils/constants";
import { addDaysToKey, isValidDateKey, parseLocalDateKey, todayKey, toLocalDateKey } from "@/utils/dates";
import { createEmptyProgression, migrateLegacyXP, XP_SCHEMA_VERSION } from "@/utils/xp";

const VALID_XP_SOURCE_TYPES: readonly XPSourceType[] = [
  "study-time",
  "revision",
  "flashcard",
  "task",
  "notebook",
  "daily-target",
  "achievement",
  "adjustment",
];

function makeSampleDate(daysAgo: number, hour: number, minute: number): string {
  const key = addDaysToKey(todayKey(), -daysAgo);
  const d = parseLocalDateKey(key);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

export function createSampleSessions(): StudySession[] {
  return [
    {
      id: "s1",
      subject: "Mathematics",
      topic: "Quadratic equations",
      minutes: 48,
      confidence: 3,
      mode: "Practice",
      date: makeSampleDate(0, 10, 15),
      createdAt: new Date(makeSampleDate(0, 10, 15)).getTime(),
      sample: true,
    },
    {
      id: "s2",
      subject: "English",
      topic: "Analytical writing skills",
      minutes: 32,
      confidence: 4,
      mode: "Reading",
      date: makeSampleDate(1, 18, 30),
      createdAt: new Date(makeSampleDate(1, 18, 30)).getTime(),
      sample: true,
    },
    {
      id: "s3",
      subject: "Science",
      topic: "Life processes & respiration",
      minutes: 42,
      confidence: 2,
      mode: "Revision",
      date: makeSampleDate(3, 16, 10),
      createdAt: new Date(makeSampleDate(3, 16, 10)).getTime(),
      sample: true,
    },
    {
      id: "s4",
      subject: "Mathematics",
      topic: "Arithmetic progression",
      minutes: 55,
      confidence: 3,
      mode: "Deep focus",
      date: makeSampleDate(3, 11, 0),
      createdAt: new Date(makeSampleDate(3, 11, 0)).getTime(),
      sample: true,
    },
    {
      id: "s5",
      subject: "History",
      topic: "Historiography & sources",
      minutes: 28,
      confidence: 4,
      mode: "Note making",
      date: makeSampleDate(4, 19, 0),
      createdAt: new Date(makeSampleDate(4, 19, 0)).getTime(),
      sample: true,
    },
    {
      id: "s6",
      subject: "Science",
      topic: "Heredity and evolution",
      minutes: 36,
      confidence: 2,
      mode: "Practice",
      date: makeSampleDate(5, 14, 20),
      createdAt: new Date(makeSampleDate(5, 14, 20)).getTime(),
      sample: true,
    },
    {
      id: "s7",
      subject: "Geography",
      topic: "Monsoon & climate systems",
      minutes: 40,
      confidence: 4,
      mode: "Reading",
      date: makeSampleDate(6, 17, 45),
      createdAt: new Date(makeSampleDate(6, 17, 45)).getTime(),
      sample: true,
    },
  ];
}

export function createSampleTasks(): StudyTask[] {
  const today = todayKey();
  return [
    {
      id: "t1",
      sample: true,
      title: "Revise quadratic equation discriminant cases",
      subject: "Mathematics",
      due: today,
      priority: "High",
      done: true,
      estimatedMinutes: 45,
    },
    {
      id: "t2",
      sample: true,
      title: "Review Life Processes diagrams and flashcards",
      subject: "Science",
      due: today,
      priority: "High",
      done: false,
      estimatedMinutes: 30,
    },
    {
      id: "t3",
      sample: true,
      title: "Complete one timed English comprehension set",
      subject: "English",
      due: today,
      priority: "Medium",
      done: false,
    },
    {
      id: "t4",
      sample: true,
      title: "Annotate monsoon drainage map notes",
      subject: "Geography",
      due: today,
      priority: "Low",
      done: false,
    },
  ];
}

export function createSampleRevisions(): RevisionItem[] {
  const today = todayKey();
  return [
    {
      id: "r1",
      subject: "Science",
      topic: "Cellular respiration pathways (aerobic vs anaerobic)",
      nextReviewDate: today,
      intervalDays: 1,
      confidence: 2,
      reviewCount: 1,
      lastReviewedDate: addDaysToKey(today, -3),
      sample: true,
    },
    {
      id: "r2",
      subject: "Mathematics",
      topic: "Quadratic discriminant & root nature",
      nextReviewDate: today,
      intervalDays: 3,
      confidence: 3,
      reviewCount: 2,
      lastReviewedDate: addDaysToKey(today, -3),
      sample: true,
    },
    {
      id: "r3",
      subject: "History",
      topic: "Primary vs secondary historical sources",
      nextReviewDate: addDaysToKey(today, 2),
      intervalDays: 7,
      confidence: 4,
      reviewCount: 3,
      lastReviewedDate: addDaysToKey(today, -5),
      sample: true,
    },
  ];
}

export function createSampleFlashcards(): FlashcardItem[] {
  const today = todayKey();
  return [
    {
      id: "f1",
      subject: "Mathematics",
      front: "When does ax² + bx + c = 0 have two distinct real roots?",
      back: "When the discriminant Δ = b² − 4ac is strictly greater than 0.",
      confidence: 3,
      reviewCount: 1,
      nextReviewDate: today,
      sample: true,
    },
    {
      id: "f2",
      subject: "Science",
      front: "Where does glycolysis occur in the cell, and does it require oxygen?",
      back: "Glycolysis takes place in the cytoplasm and does not require oxygen.",
      confidence: 2,
      reviewCount: 0,
      nextReviewDate: today,
      sample: true,
    },
    {
      id: "f3",
      subject: "Geography",
      front: "Why do winds deflect right in the Northern Hemisphere?",
      back: "Because of the Coriolis effect caused by Earth's rotation from west to east.",
      confidence: 4,
      reviewCount: 2,
      nextReviewDate: addDaysToKey(today, 3),
      sample: true,
    },
  ];
}

export function createDefaultTimers(): PersistedTimers {
  return {
    tracker: {
      running: false,
      startedAtMs: null,
      accumulatedMs: 0,
      subject: "Mathematics",
      mode: "Deep focus",
      topic: "",
      confidence: 3,
    },
    focus: {
      interval: "Focus",
      focusMinutes: 25,
      running: false,
      endAtMs: null,
      remainingMs: 25 * 60 * 1000,
      subject: "Mathematics",
      subjectId: "sub_mathematics",
      chapterId: "sub_mathematics_ch_1",
      topicId: "sub_mathematics_ch_1_topic_1",
      topic: SUBJECT_STARTER_CHAPTERS["Mathematics"]?.[0] ?? "Core Fundamentals",
      cycleLogged: false,
    },
  };
}

export function createDefaultCatalogue(): StudyCatalogue {
  const now = Date.now();
  const subjects = ["Mathematics", "Science", "English", "History", "Geography", "Computer", "Marathi", "Hindi"];
  const catalogue: StudyCatalogue = { subjects: [], chapters: [], topics: [] };
  subjects.forEach((name) => {
    const subjectId = `sub_${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
    catalogue.subjects.push({ id: subjectId, name, status: "active", createdAt: now });
    const chapters = (SUBJECT_STARTER_CHAPTERS[name] ?? ["Core Fundamentals", "Worked Examples & Problem Sets", "Revision & Self-Testing"]);
    chapters.forEach((chapterName, chapterIndex) => {
      const chapterId = `${subjectId}_ch_${chapterIndex + 1}`;
      catalogue.chapters.push({ id: chapterId, subjectId, name: chapterName, status: "active", order: chapterIndex, createdAt: now });
      catalogue.topics.push({ id: `${chapterId}_topic_1`, subjectId, chapterId, name: chapterName, status: "active", order: 0, createdAt: now });
    });
  });
  return catalogue;
}

export function createDefaultSnapshot(): WorkspaceSnapshot {
  return {
    version: 2,
    catalogue: createDefaultCatalogue(),
    sessions: createSampleSessions(),
    tasks: createSampleTasks(),
    notes: {},
    revisions: createSampleRevisions(),
    revisionReviews: [],
    flashcards: createSampleFlashcards(),
    timers: createDefaultTimers(),
    achievements: {},
    dailyGoalHistory: { [todayKey()]: 90 },
    dailySessionGoalHistory: { [todayKey()]: 3 },
    progression: createEmptyProgression(Date.now()),
    showSample: true,
    preferences: {
      weeklyGoal: 8,
      dailyGoal: 90,
      dailySessionGoal: 3,
      dark: false,
      examDate: addDaysToKey(todayKey(), 45),
      reducedMotion: false,
      reducedTransparency: false,
      soundEffects: true,
    },
  };
}

export function normalizeWorkspacePayload(raw: unknown): WorkspaceSnapshot | null {
  if (!raw || typeof raw !== "object") return null;
  const data = raw as Record<string, unknown>;
  if ((data.version !== 1 && data.version !== 2) || !Array.isArray(data.sessions) || !Array.isArray(data.tasks)) {
    return null;
  }

  const currentToday = todayKey();
  const sessions: StudySession[] = [];
  for (const item of data.sessions) {
    if (!item || typeof item !== "object") continue;
    const s = item as Record<string, unknown>;
    const subject = typeof s.subject === "string" ? s.subject.trim() : "";
    const topic = typeof s.topic === "string" ? s.topic.trim() : "";
    const minutes = Number(s.minutes);
    const confidence = Number(s.confidence);
    const mode = s.mode as StudySession["mode"];
    const date = typeof s.date === "string" ? s.date : "";
    const dateKey = toLocalDateKey(date);

    if (
      !subject ||
      !topic ||
      !Number.isInteger(minutes) ||
      minutes < 1 ||
      minutes > 1440 ||
      !Number.isInteger(confidence) ||
      confidence < 1 ||
      confidence > 5 ||
      !STUDY_MODES.includes(mode) ||
      !dateKey ||
      !isValidDateKey(dateKey) ||
      dateKey > currentToday
    ) {
      continue;
    }

    const taskId = typeof s.taskId === "string" && s.taskId.trim() ? s.taskId.trim() : undefined;
    const taskTitle =
      typeof s.taskTitle === "string" && s.taskTitle.trim() ? s.taskTitle.trim() : undefined;
    const origin =
      s.origin === "manual" || s.origin === "timer" || s.origin === "focus"
        ? s.origin
        : undefined;
    const startedAt =
      typeof s.startedAt === "number" && Number.isFinite(s.startedAt) && s.startedAt > 0
        ? s.startedAt
        : undefined;
    const endedAt =
      typeof s.endedAt === "number" && Number.isFinite(s.endedAt) && s.endedAt > 0
        ? s.endedAt
        : undefined;
    const subjectId = typeof s.subjectId === "string" && s.subjectId.trim() ? s.subjectId.trim() : undefined;
    const chapterId = typeof s.chapterId === "string" && s.chapterId.trim() ? s.chapterId.trim() : s.chapterId === null ? null : undefined;
    const topicId = typeof s.topicId === "string" && s.topicId.trim() ? s.topicId.trim() : s.topicId === null ? null : undefined;

    sessions.push({
      id: typeof s.id === "string" && s.id ? s.id : `ss_${Math.random().toString(36).slice(2, 10)}`,
      subject,
      topic,
      ...(subjectId ? { subjectId } : {}),
      ...(chapterId !== undefined ? { chapterId } : {}),
      ...(topicId !== undefined ? { topicId } : {}),
      ...(origin ? { origin } : {}),
      ...(startedAt !== undefined ? { startedAt } : {}),
      ...(endedAt !== undefined ? { endedAt } : {}),
      minutes,
      confidence,
      mode,
      date,
      createdAt:
        typeof s.createdAt === "number" && Number.isFinite(s.createdAt)
          ? s.createdAt
          : new Date(date).getTime() || Date.now(),
      ...(taskId ? { taskId } : {}),
      ...(taskId && taskTitle ? { taskTitle } : {}),
      sample: Boolean(s.sample),
    });
  }

  const tasks: StudyTask[] = [];
  for (const item of data.tasks) {
    if (!item || typeof item !== "object") continue;
    const t = item as Record<string, unknown>;
    const title = typeof t.title === "string" ? t.title.trim() : "";
    const subject = typeof t.subject === "string" && t.subject.trim() ? t.subject.trim() : "General";
    const due = typeof t.due === "string" ? toLocalDateKey(t.due) : "";
    const priority = t.priority as StudyTask["priority"];
    if (!title || !due || !isValidDateKey(due) || !TASK_PRIORITIES.includes(priority)) {
      continue;
    }
    const estRaw = Number(t.estimatedMinutes);
    const estimatedMinutes =
      t.estimatedMinutes !== undefined &&
      t.estimatedMinutes !== null &&
      Number.isInteger(estRaw) &&
      estRaw >= 1 &&
      estRaw <= 1440
        ? estRaw
        : undefined;
    const completedAt =
      typeof t.completedAt === "number" && Number.isFinite(t.completedAt) && t.completedAt > 0
        ? t.completedAt
        : undefined;
    tasks.push({
      id: typeof t.id === "string" && t.id ? t.id : `st_${Math.random().toString(36).slice(2, 10)}`,
      title,
      subject,
      due,
      priority,
      done: Boolean(t.done),
      ...(estimatedMinutes !== undefined ? { estimatedMinutes } : {}),
      ...(completedAt !== undefined ? { completedAt } : {}),
      sample: Boolean(t.sample),
    });
  }

  const revisions: RevisionItem[] = [];
  if (Array.isArray(data.revisions)) {
    for (const item of data.revisions) {
      if (!item || typeof item !== "object") continue;
      const r = item as Record<string, unknown>;
      const subject = typeof r.subject === "string" ? r.subject.trim() : "";
      const topic = typeof r.topic === "string" ? r.topic.trim() : "";
      const nextReviewDate = typeof r.nextReviewDate === "string" ? toLocalDateKey(r.nextReviewDate) : "";
      const intervalDays = Number(r.intervalDays);
      const confidence = Number(r.confidence);
      if (
        !subject ||
        !topic ||
        !nextReviewDate ||
        !isValidDateKey(nextReviewDate) ||
        !Number.isFinite(intervalDays) ||
        !Number.isFinite(confidence)
      ) {
        continue;
      }
      const prevConfNum = Number(r.previousConfidence);
      const previousConfidence =
        r.previousConfidence !== undefined &&
        r.previousConfidence !== null &&
        Number.isFinite(prevConfNum) &&
        prevConfNum >= 1 &&
        prevConfNum <= 5
          ? Math.round(prevConfNum)
          : undefined;
      revisions.push({
        id: typeof r.id === "string" && r.id ? r.id : `rev_${Math.random().toString(36).slice(2, 10)}`,
        subject,
        topic,
        nextReviewDate,
        intervalDays: Math.max(1, Math.min(90, Math.round(intervalDays))),
        confidence: Math.max(1, Math.min(5, Math.round(confidence))),
        ...(previousConfidence !== undefined ? { previousConfidence } : {}),
        reviewCount: Math.max(0, Math.round(Number(r.reviewCount) || 0)),
        lastReviewedDate:
          typeof r.lastReviewedDate === "string" && isValidDateKey(r.lastReviewedDate)
            ? r.lastReviewedDate
            : null,
        sample: Boolean(r.sample),
      });
    }
  } else if (Boolean(data.showSample)) {
    revisions.push(...createSampleRevisions());
  }

  const revisionReviews: RevisionReview[] = [];
  if (Array.isArray(data.revisionReviews)) {
    for (const item of data.revisionReviews) {
      if (!item || typeof item !== "object") continue;
      const review = item as Record<string, unknown>;
      const subject = typeof review.subject === "string" ? review.subject.trim() : "";
      const topic = typeof review.topic === "string" ? review.topic.trim() : "";
      const revisionId = typeof review.revisionId === "string" ? review.revisionId : "";
      const reviewDate = typeof review.reviewDate === "string" ? toLocalDateKey(review.reviewDate) : "";
      const nextReviewDate = typeof review.nextReviewDate === "string" ? toLocalDateKey(review.nextReviewDate) : "";
      const confidence = Number(review.confidence);
      const previousConfidence = Number(review.previousConfidence);
      const intervalDays = Number(review.intervalDays);
      const reviewedAt = Number(review.reviewedAt);
      if (
        !subject || !topic || !revisionId ||
        !isValidDateKey(reviewDate) || !isValidDateKey(nextReviewDate) ||
        !Number.isFinite(confidence) || !Number.isFinite(previousConfidence) ||
        !Number.isFinite(intervalDays)
      ) continue;
      const safeReviewedAt = Number.isFinite(reviewedAt) && reviewedAt > 0
        ? reviewedAt
        : parseLocalDateKey(reviewDate).getTime();
      revisionReviews.push({
        id: typeof review.id === "string" && review.id ? review.id : `revision_review_${Math.random().toString(36).slice(2, 10)}`,
        revisionId,
        subject,
        topic,
        ...(typeof review.subjectId === "string" ? { subjectId: review.subjectId } : {}),
        ...(typeof review.chapterId === "string" ? { chapterId: review.chapterId } : {}),
        ...(typeof review.topicId === "string" ? { topicId: review.topicId } : {}),
        reviewDate,
        reviewedAt: safeReviewedAt,
        confidence: Math.max(1, Math.min(5, Math.round(confidence))),
        previousConfidence: Math.max(1, Math.min(5, Math.round(previousConfidence))),
        intervalDays: Math.max(1, Math.min(90, Math.round(intervalDays))),
        nextReviewDate,
        sample: Boolean(review.sample),
      });
    }
  }

  const flashcards: FlashcardItem[] = [];
  if (Array.isArray(data.flashcards)) {
    for (const item of data.flashcards) {
      if (!item || typeof item !== "object") continue;
      const f = item as Record<string, unknown>;
      const subject = typeof f.subject === "string" ? f.subject.trim() : "";
      const front = typeof f.front === "string" ? f.front.trim() : "";
      const back = typeof f.back === "string" ? f.back.trim() : "";
      const nextReviewDate =
        typeof f.nextReviewDate === "string" && isValidDateKey(f.nextReviewDate)
          ? f.nextReviewDate
          : currentToday;
      if (!subject || !front || !back) continue;
      const lastReviewResult =
        f.lastReviewResult === "remembered" || f.lastReviewResult === "again"
          ? f.lastReviewResult
          : undefined;
      flashcards.push({
        id: typeof f.id === "string" && f.id ? f.id : `fc_${Math.random().toString(36).slice(2, 10)}`,
        subject,
        front,
        back,
        confidence: Math.max(1, Math.min(5, Math.round(Number(f.confidence) || 3))),
        reviewCount: Math.max(0, Math.round(Number(f.reviewCount) || 0)),
        nextReviewDate,
        ...(lastReviewResult ? { lastReviewResult } : {}),
        sample: Boolean(f.sample),
      });
    }
  } else if (Boolean(data.showSample)) {
    flashcards.push(...createSampleFlashcards());
  }

  const defaultTimers = createDefaultTimers();
  const rawTimers = (data.timers && typeof data.timers === "object"
    ? data.timers
    : {}) as Record<string, unknown>;
  const rawTracker = (rawTimers.tracker && typeof rawTimers.tracker === "object"
    ? rawTimers.tracker
    : {}) as Record<string, unknown>;
  const rawFocus = (rawTimers.focus && typeof rawTimers.focus === "object"
    ? rawTimers.focus
    : {}) as Record<string, unknown>;

  const timers: PersistedTimers = {
    tracker: {
      running: Boolean(rawTracker.running),
      startedAtMs:
        typeof rawTracker.startedAtMs === "number" && Number.isFinite(rawTracker.startedAtMs)
          ? rawTracker.startedAtMs
          : null,
      accumulatedMs:
        typeof rawTracker.accumulatedMs === "number" && Number.isFinite(rawTracker.accumulatedMs)
          ? Math.max(0, rawTracker.accumulatedMs)
          : 0,
      sessionStartedAtMs:
        typeof rawTracker.sessionStartedAtMs === "number" && Number.isFinite(rawTracker.sessionStartedAtMs)
          ? rawTracker.sessionStartedAtMs
          : null,
      subject:
        typeof rawTracker.subject === "string" && rawTracker.subject.trim()
          ? rawTracker.subject.trim()
          : defaultTimers.tracker.subject,
      ...(typeof rawTracker.subjectId === "string" ? { subjectId: rawTracker.subjectId } : {}),
      ...(typeof rawTracker.chapterId === "string" ? { chapterId: rawTracker.chapterId } : {}),
      ...(typeof rawTracker.topicId === "string" ? { topicId: rawTracker.topicId } : {}),
      mode: STUDY_MODES.includes(rawTracker.mode as StudySession["mode"])
        ? (rawTracker.mode as StudySession["mode"])
        : defaultTimers.tracker.mode,
      topic: typeof rawTracker.topic === "string" ? rawTracker.topic : "",
      confidence: Math.max(1, Math.min(5, Math.round(Number(rawTracker.confidence) || 3))),
    },
    focus: {
      interval:
        rawFocus.interval === "Short break" || rawFocus.interval === "Long break"
          ? rawFocus.interval
          : "Focus",
      focusMinutes:
        typeof rawFocus.focusMinutes === "number" &&
        Number.isFinite(rawFocus.focusMinutes) &&
        rawFocus.focusMinutes >= 5 &&
        rawFocus.focusMinutes <= 120
          ? Math.round(rawFocus.focusMinutes)
          : 25,
      running: Boolean(rawFocus.running),
      endAtMs:
        typeof rawFocus.endAtMs === "number" && Number.isFinite(rawFocus.endAtMs)
          ? rawFocus.endAtMs
          : null,
      remainingMs:
        typeof rawFocus.remainingMs === "number" && Number.isFinite(rawFocus.remainingMs)
          ? Math.max(0, rawFocus.remainingMs)
          : defaultTimers.focus.remainingMs,
      subject:
        typeof rawFocus.subject === "string" && rawFocus.subject.trim()
          ? rawFocus.subject.trim()
          : defaultTimers.focus.subject,
      ...(typeof rawFocus.subjectId === "string" ? { subjectId: rawFocus.subjectId } : {}),
      ...(typeof rawFocus.chapterId === "string" ? { chapterId: rawFocus.chapterId } : {}),
      ...(typeof rawFocus.topicId === "string" ? { topicId: rawFocus.topicId } : {}),
      topic: typeof rawFocus.topic === "string" ? rawFocus.topic : "",
      cycleLogged: Boolean(rawFocus.cycleLogged),
    },
  };

  const rawNotes = data.notes && typeof data.notes === "object" && !Array.isArray(data.notes)
    ? Object.fromEntries(
        Object.entries(data.notes as Record<string, unknown>).filter(
          (entry): entry is [string, string] => typeof entry[1] === "string",
        ),
      )
    : {};

  const achievements: AchievementUnlockMap = {};
  if (data.achievements && typeof data.achievements === "object" && !Array.isArray(data.achievements)) {
    const rawAch = data.achievements as Record<string, unknown>;
    for (const id of ACHIEVEMENT_IDS) {
      const rec = rawAch[id];
      if (rec && typeof rec === "object") {
        const unlockedAt = (rec as Record<string, unknown>).unlockedAt;
        if (typeof unlockedAt === "string" && !Number.isNaN(new Date(unlockedAt).getTime())) {
          achievements[id as AchievementId] = { unlockedAt };
        }
      }
    }
  }

  const prefs = (data.preferences && typeof data.preferences === "object"
    ? data.preferences
    : {}) as Record<string, unknown>;

  const weeklyGoal = Number.isFinite(Number(prefs.weeklyGoal))
    ? Math.min(50, Math.max(1, Math.round(Number(prefs.weeklyGoal))))
    : 8;
  const dailyGoal = Number.isFinite(Number(prefs.dailyGoal))
    ? Math.min(360, Math.max(15, Math.round(Number(prefs.dailyGoal))))
    : 90;
  const dailySessionGoal = Number.isFinite(Number(prefs.dailySessionGoal))
    ? Math.min(20, Math.max(1, Math.round(Number(prefs.dailySessionGoal))))
    : 3;
  const examDate =
    typeof prefs.examDate === "string" && isValidDateKey(prefs.examDate)
      ? prefs.examDate
      : addDaysToKey(currentToday, 45);

  const rawGoalHistory = data.dailyGoalHistory && typeof data.dailyGoalHistory === "object" && !Array.isArray(data.dailyGoalHistory) ? data.dailyGoalHistory as Record<string, unknown> : {};
  const dailyGoalHistory = Object.fromEntries(Object.entries(rawGoalHistory).filter(([key, value]) => isValidDateKey(key) && Number.isFinite(Number(value)) && Number(value) >= 15 && Number(value) <= 360).map(([key, value]) => [key, Math.round(Number(value))]));
  if (!dailyGoalHistory[currentToday]) dailyGoalHistory[currentToday] = dailyGoal;

  const rawDailySessionGoalHistory = data.dailySessionGoalHistory && typeof data.dailySessionGoalHistory === "object" && !Array.isArray(data.dailySessionGoalHistory)
    ? data.dailySessionGoalHistory as Record<string, unknown>
    : {};
  const dailySessionGoalHistory = Object.fromEntries(
    Object.entries(rawDailySessionGoalHistory)
      .filter(([key, value]) => isValidDateKey(key) && Number.isFinite(Number(value)) && Number(value) >= 1 && Number(value) <= 20)
      .map(([key, value]) => [key, Math.round(Number(value))]),
  );
  if (!dailySessionGoalHistory[currentToday]) dailySessionGoalHistory[currentToday] = dailySessionGoal;

  const legacyCatalogue = createDefaultCatalogue();
  const rawCatalogue = data.catalogue && typeof data.catalogue === "object" ? data.catalogue as Record<string, unknown> : null;
  const catalogue: StudyCatalogue = rawCatalogue &&
    Array.isArray(rawCatalogue.subjects) && Array.isArray(rawCatalogue.chapters) && Array.isArray(rawCatalogue.topics)
      ? rawCatalogue as unknown as StudyCatalogue
      : legacyCatalogue;

  const subjectCandidates = new Map<string, string[]>();
  for (const item of catalogue.subjects) {
    const key = item.name.toLocaleLowerCase();
    subjectCandidates.set(key, [...(subjectCandidates.get(key) ?? []), item.id]);
  }
  const subjectIdByName = new Map(
    Array.from(subjectCandidates.entries())
      .filter(([, ids]) => ids.length === 1)
      .map(([name, ids]) => [name, ids[0]] as const),
  );
  const topicCandidates = new Map<string, typeof catalogue.topics>();
  for (const item of catalogue.topics) {
    const key = `${item.subjectId}::${item.name.toLocaleLowerCase()}`;
    topicCandidates.set(key, [...(topicCandidates.get(key) ?? []), item]);
  }
  const topicBySubjectAndName = new Map(
    Array.from(topicCandidates.entries())
      .filter(([, matches]) => matches.length === 1)
      .map(([key, matches]) => [key, matches[0]] as const),
  );
  const topicsById = new Map(catalogue.topics.map((item) => [item.id, item]));
  const subjectsById = new Map(catalogue.subjects.map((item) => [item.id, item]));

  const resolveSessionCatalogueLink = (record: { subject: string; topic: string; subjectId?: string | null; topicId?: string | null }) => {
    const storedTopic = record.topicId ? topicsById.get(record.topicId) : undefined;
    const storedSubject = record.subjectId ? subjectsById.get(record.subjectId) : undefined;
    const subjectId = storedSubject?.id
      ?? (storedTopic ? storedTopic.subjectId : subjectIdByName.get(record.subject.toLocaleLowerCase()));
    const topic = storedTopic?.subjectId === subjectId
      ? storedTopic
      : subjectId
        ? topicBySubjectAndName.get(`${subjectId}::${record.topic.toLocaleLowerCase()}`)
        : undefined;
    return { subjectId, chapterId: topic?.chapterId ?? null, topicId: topic?.id ?? null };
  };

  const migratedSessions = sessions.map((session) => ({
    ...session,
    ...resolveSessionCatalogueLink(session),
    ...(session.origin ? { origin: session.origin } : {}),
  }));
  const migratedRevisions = revisions.map((item) => ({
    ...item,
    ...resolveSessionCatalogueLink(item),
  }));
  const migratedRevisionReviews = revisionReviews.map((item) => ({
    ...item,
    ...resolveSessionCatalogueLink(item),
  }));
  const migratedFlashcards = flashcards.map((item) => {
    const storedSubject = item.subjectId ? subjectsById.get(item.subjectId) : undefined;
    const subjectId = storedSubject?.id ?? subjectIdByName.get(item.subject.toLocaleLowerCase());
    const storedTopic = item.topicId ? topicsById.get(item.topicId) : undefined;
    const topic = storedTopic?.subjectId === subjectId ? storedTopic : undefined;
    return {
      ...item,
      ...(subjectId ? { subjectId } : {}),
      chapterId: topic?.chapterId ?? item.chapterId ?? null,
      topicId: topic?.id ?? null,
    };
  });

  // Preserve and validate central XP progression ledger
  let progression: XPProgression | undefined;
  if (data.progression && typeof data.progression === "object" && !Array.isArray(data.progression)) {
    const rawProg = data.progression as Record<string, unknown>;
    const transactions: XPTransaction[] = [];
    const seenIds = new Set<string>();
    if (Array.isArray(rawProg.transactions)) {
      for (const item of rawProg.transactions) {
        if (!item || typeof item !== "object") continue;
        const tx = item as Record<string, unknown>;
        const id = typeof tx.id === "string" && tx.id.trim() ? tx.id.trim() : "";
        const sourceKey = typeof tx.sourceKey === "string" && tx.sourceKey.trim() ? tx.sourceKey.trim() : "";
        const sourceType = tx.sourceType as XPSourceType;
        const description = typeof tx.description === "string" ? tx.description.trim() : "";
        const amount = Number(tx.amount);
        const dateKey = typeof tx.dateKey === "string" ? toLocalDateKey(tx.dateKey) : "";
        const createdAt = Number(tx.createdAt);
        if (
          !id ||
          seenIds.has(id) ||
          !sourceKey ||
          !VALID_XP_SOURCE_TYPES.includes(sourceType) ||
          !Number.isFinite(amount) ||
          !isValidDateKey(dateKey)
        ) {
          continue;
        }
        seenIds.add(id);
        transactions.push({
          id,
          sourceKey,
          sourceType,
          description: description || sourceType,
          amount: Math.round(amount),
          dateKey,
          createdAt: Number.isFinite(createdAt) && createdAt > 0 ? createdAt : Date.now(),
        });
      }
    }
    const dailyGoalSnapshots: Record<string, XPDailyGoalSnapshot> = {};
    if (
      rawProg.dailyGoalSnapshots &&
      typeof rawProg.dailyGoalSnapshots === "object" &&
      !Array.isArray(rawProg.dailyGoalSnapshots)
    ) {
      for (const [key, val] of Object.entries(rawProg.dailyGoalSnapshots as Record<string, unknown>)) {
        if (!isValidDateKey(key) || !val || typeof val !== "object" || Array.isArray(val)) continue;
        const snap = val as Record<string, unknown>;
        const sessionGoal = Number(snap.sessionGoal);
        const timeGoalMinutes = Number(snap.timeGoalMinutes);
        if (
          Number.isFinite(sessionGoal) &&
          sessionGoal >= 1 &&
          sessionGoal <= 20 &&
          Number.isFinite(timeGoalMinutes) &&
          timeGoalMinutes >= 15 &&
          timeGoalMinutes <= 360
        ) {
          dailyGoalSnapshots[key] = {
            sessionGoal: Math.round(sessionGoal),
            timeGoalMinutes: Math.round(timeGoalMinutes),
          };
        }
      }
    }
    const migratedAt =
      typeof rawProg.migratedAt === "number" && Number.isFinite(rawProg.migratedAt) && rawProg.migratedAt > 0
        ? rawProg.migratedAt
        : undefined;
    progression = {
      schemaVersion: XP_SCHEMA_VERSION,
      ...(migratedAt !== undefined ? { migratedAt } : {}),
      transactions,
      dailyGoalSnapshots,
    };
  }

  const normalizedDraft: WorkspaceSnapshot = {
    version: 2,
    catalogue,
    sessions: migratedSessions,
    tasks,
    notes: rawNotes,
    revisions: migratedRevisions,
    revisionReviews: migratedRevisionReviews,
    flashcards: migratedFlashcards,
    timers,
    achievements,
    dailyGoalHistory,
    dailySessionGoalHistory,
    ...(progression ? { progression } : {}),
    showSample: Boolean(data.showSample),
    preferences: {
      weeklyGoal,
      dailyGoal,
      dailySessionGoal,
      dark: Boolean(prefs.dark),
      examDate,
      reducedMotion: Boolean(prefs.reducedMotion),
      reducedTransparency: Boolean(prefs.reducedTransparency),
      soundEffects: prefs.soundEffects === undefined ? true : Boolean(prefs.soundEffects),
    },
  };

  // Silently reconcile historical non-sample achievements on load or v1 backup import
  const { nextAchievements } = reconcileAchievements(normalizedDraft);
  const withAchievements: WorkspaceSnapshot = {
    ...normalizedDraft,
    achievements: nextAchievements,
  };

  // Run one-time versioned XP migration if the workspace has not yet been migrated
  if (!withAchievements.progression?.migratedAt) {
    const migration = migrateLegacyXP(withAchievements);
    return {
      ...withAchievements,
      progression: migration.nextProgression,
    };
  }

  return withAchievements;
}

export function loadWorkspaceSnapshot(): WorkspaceSnapshot {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultSnapshot();
    const parsed = JSON.parse(raw);
    const isLegacyV1 = Boolean(parsed && typeof parsed === "object" && parsed.version === 1);
    if (isLegacyV1) {
      const backupKey = `${STORAGE_KEY}.pre-v2-backup`;
      try {
        if (!window.localStorage.getItem(backupKey)) window.localStorage.setItem(backupKey, raw);
      } catch {
        // Preserve the ability to load the original payload if storage is full.
      }
    }
    const normalized = normalizeWorkspacePayload(parsed);
    if (!normalized) return createDefaultSnapshot();
    if (isLegacyV1) {
      try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized)); } catch {
        // The normalized in-memory snapshot remains usable when storage is full.
      }
    }
    return normalized;
  } catch {
    return createDefaultSnapshot();
  }
}

export function saveWorkspaceSnapshot(snapshot: WorkspaceSnapshot): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
    return true;
  } catch {
    return false;
  }
}

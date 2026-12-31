import type {
  DailyActivityPoint,
  NextUsefulStep,
  RevisionItem,
  SessionFilterState,
  StudyAlert,
  StudyCatalogue,
  StudySession,
  StudyTask,
  SubjectConfidenceTrend,
  SubjectSummary,
  TaskStudyMetrics,
} from "@/types/study";
import {
  addDaysToKey,
  diffCalendarDays,
  formatMinutes,
  getRollingWeekKeys,
  parseLocalDateKey,
  todayKey,
  toLocalDateKey,
} from "@/utils/dates";

/**
 * V5.1 chronological ordering: sort by local calendar study date descending,
 * then by creation/timestamp descending for same-day entries.
 */
export function sortSessionsNewestFirst(sessions: StudySession[]): StudySession[] {
  return [...sessions].sort((a, b) => {
    const keyA = toLocalDateKey(a.date);
    const keyB = toLocalDateKey(b.date);
    if (keyA !== keyB) return keyB.localeCompare(keyA);

    const timeA = a.createdAt ?? new Date(a.date).getTime();
    const timeB = b.createdAt ?? new Date(b.date).getTime();
    return timeB - timeA;
  });
}

/**
 * "This week" is defined as today and the previous six calendar days (7 days inclusive).
 */
export function getRollingWeekSessions(
  sessions: StudySession[],
  now: Date = new Date(),
): StudySession[] {
  const keys = getRollingWeekKeys(now);
  const startKey = keys[0];
  const endKey = keys[keys.length - 1];
  return sessions.filter((session) => {
    const key = toLocalDateKey(session.date);
    return key >= startKey && key <= endKey;
  });
}

export function getDailyStudyActivity(
  sessions: StudySession[],
  now: Date = new Date(),
): {
  days: DailyActivityPoint[];
  totalMinutes: number;
  activeDays: number;
  maxMinutes: number;
  startKey: string;
  endKey: string;
} {
  const keys = getRollingWeekKeys(now);
  const currentToday = keys[keys.length - 1];

  const days: DailyActivityPoint[] = keys.map((key) => {
    const daySessions = sessions.filter((s) => toLocalDateKey(s.date) === key);
    const minutes = daySessions.reduce((sum, s) => sum + s.minutes, 0);
    const parsed = parseLocalDateKey(key);
    return {
      dateKey: key,
      dayLabel: parsed.toLocaleDateString(undefined, { weekday: "short" }),
      shortLabel: parsed.toLocaleDateString(undefined, { month: "short", day: "numeric" }),
      minutes,
      sessionCount: daySessions.length,
      isToday: key === currentToday,
    };
  });

  const totalMinutes = days.reduce((sum, d) => sum + d.minutes, 0);
  const activeDays = days.filter((d) => d.minutes > 0).length;
  const maxMinutes = Math.max(60, ...days.map((d) => d.minutes));

  return {
    days,
    totalMinutes,
    activeDays,
    maxMinutes,
    startKey: keys[0],
    endKey: currentToday,
  };
}

export function getWeeklyGoalProgress(
  sessions: StudySession[],
  weeklyGoalHours: number,
  now: Date = new Date(),
): {
  weekMinutes: number;
  goalMinutes: number;
  remainingMinutes: number;
  percent: number;
  averageConfidence: number | null;
  sessionCount: number;
} {
  const weekSessions = getRollingWeekSessions(sessions, now);
  const weekMinutes = weekSessions.reduce((sum, s) => sum + s.minutes, 0);
  const safeHours = Math.max(1, Math.min(50, weeklyGoalHours));
  const goalMinutes = safeHours * 60;
  const remainingMinutes = Math.max(0, goalMinutes - weekMinutes);
  const percent = goalMinutes > 0 ? Math.round((weekMinutes / goalMinutes) * 100) : 0;
  const averageConfidence = weekSessions.length
    ? weekSessions.reduce((sum, s) => sum + s.confidence, 0) / weekSessions.length
    : null;

  return {
    weekMinutes,
    goalMinutes,
    remainingMinutes,
    percent,
    averageConfidence,
    sessionCount: weekSessions.length,
  };
}

export function getStudyStreak(sessions: StudySession[], now: Date = new Date()): number {
  const studiedKeys = new Set(sessions.map((s) => toLocalDateKey(s.date)).filter(Boolean));
  let cursor = todayKey(now);
  if (!studiedKeys.has(cursor)) {
    cursor = addDaysToKey(cursor, -1);
  }
  let streak = 0;
  while (studiedKeys.has(cursor)) {
    streak += 1;
    cursor = addDaysToKey(cursor, -1);
  }
  return streak;
}

export function getSubjectSummaries(
  sessions: StudySession[],
  subjects: readonly string[],
  now: Date = new Date(),
): SubjectSummary[] {
  const weekSessions = getRollingWeekSessions(sessions, now);
  const currentToday = todayKey(now);
  const allSubjectNames = Array.from(
    new Set([...subjects, ...sessions.map((s) => s.subject)]),
  );

  return allSubjectNames.map((name) => {
    const items = sortSessionsNewestFirst(sessions.filter((s) => s.subject === name));
    const weekMinutes = weekSessions
      .filter((s) => s.subject === name)
      .reduce((sum, s) => sum + s.minutes, 0);
    const totalMinutes = items.reduce((sum, s) => sum + s.minutes, 0);
    const averageConfidence = items.length
      ? items.reduce((sum, s) => sum + s.confidence, 0) / items.length
      : null;
    const lastStudiedKey = items.length ? toLocalDateKey(items[0].date) : null;
    const daysSinceLastStudy = lastStudiedKey
      ? Math.max(0, diffCalendarDays(lastStudiedKey, currentToday))
      : null;

    return {
      name,
      weekMinutes,
      totalMinutes,
      sessionCount: items.length,
      averageConfidence,
      lastStudiedKey,
      daysSinceLastStudy,
    };
  });
}

export function getWeakestSubject(summaries: SubjectSummary[]): SubjectSummary | null {
  const candidates = summaries.filter((s) => s.averageConfidence !== null);
  if (!candidates.length) return null;
  return [...candidates].sort((a, b) => {
    const confDiff = (a.averageConfidence ?? 9) - (b.averageConfidence ?? 9);
    if (Math.abs(confDiff) > 0.05) return confDiff;
    return a.weekMinutes - b.weekMinutes;
  })[0];
}

export function getRecentActivity(
  sessions: StudySession[],
  limit = 5,
): StudySession[] {
  return sortSessionsNewestFirst(sessions).slice(0, limit);
}

export function filterSessions(
  sessions: StudySession[],
  filters: SessionFilterState,
  catalogue?: StudyCatalogue,
): StudySession[] {
  const ordered = sortSessionsNewestFirst(sessions);
  const q = filters.query.trim().toLowerCase();
  const subjectsById = catalogue ? new Map(catalogue.subjects.map((item) => [item.id, item])) : null;
  const chaptersById = catalogue ? new Map(catalogue.chapters.map((item) => [item.id, item])) : null;
  const topicsById = catalogue ? new Map(catalogue.topics.map((item) => [item.id, item])) : null;

  return ordered.filter((session) => {
    const resolvedSubject =
      (session.subjectId && subjectsById?.get(session.subjectId)?.name) ?? session.subject;
    const resolvedChapter =
      (session.chapterId && chaptersById?.get(session.chapterId)?.name) ?? "";
    const resolvedTopic =
      (session.topicId && topicsById?.get(session.topicId)?.name) ?? session.topic;

    if (
      filters.subject &&
      filters.subject !== "All subjects" &&
      resolvedSubject !== filters.subject &&
      session.subject !== filters.subject
    ) {
      return false;
    }
    const key = toLocalDateKey(session.date);
    if (filters.dateFrom && key < filters.dateFrom) {
      return false;
    }
    if (filters.dateTo && key > filters.dateTo) {
      return false;
    }
    if (q) {
      const haystack = `${resolvedSubject} ${resolvedChapter} ${resolvedTopic} ${session.subject} ${session.topic} ${session.mode}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

/**
 * Transparent fixed-interval spaced revision ladder (1d -> 3d -> 7d -> 14d -> 30d).
 * Lower confidence resets shorter to consolidate understanding cleanly.
 */
const FIXED_REVISION_STEPS = [1, 3, 7, 14, 30];

export function computeNextRevisionSchedule(
  currentIntervalDays: number,
  confidenceRating: number,
  now: Date = new Date(),
): { nextIntervalDays: number; nextReviewDate: string } {
  const idx = FIXED_REVISION_STEPS.findIndex((step) => step >= currentIntervalDays);
  const safeIdx = idx === -1 ? FIXED_REVISION_STEPS.length - 1 : idx;

  let nextIdx = safeIdx;
  if (confidenceRating <= 2) {
    nextIdx = 0; // reset to 1 day when shaky
  } else if (confidenceRating === 3) {
    nextIdx = Math.max(0, safeIdx); // repeat current interval
  } else {
    nextIdx = Math.min(FIXED_REVISION_STEPS.length - 1, safeIdx + 1); // advance ladder
  }

  const nextIntervalDays = FIXED_REVISION_STEPS[nextIdx];
  return {
    nextIntervalDays,
    nextReviewDate: addDaysToKey(todayKey(now), nextIntervalDays),
  };
}

export function classifyRevisions(
  revisions: RevisionItem[],
  now: Date = new Date(),
): {
  overdue: RevisionItem[];
  dueToday: RevisionItem[];
  upcoming: RevisionItem[];
} {
  const current = todayKey(now);
  const sorted = [...revisions].sort((a, b) => a.nextReviewDate.localeCompare(b.nextReviewDate));
  return {
    overdue: sorted.filter((r) => r.nextReviewDate < current),
    dueToday: sorted.filter((r) => r.nextReviewDate === current),
    upcoming: sorted.filter((r) => r.nextReviewDate > current),
  };
}

/**
 * Mandatory IAIB #6: Generates genuinely data-driven alerts including at least
 * one date-based alert derived from saved records.
 */
export function getDataDrivenAlerts(
  sessions: StudySession[],
  summaries: SubjectSummary[],
  weeklyGoalHours: number,
  examDate: string,
  now: Date = new Date(),
): StudyAlert[] {
  const alerts: StudyAlert[] = [];
  const currentToday = todayKey(now);
  const progress = getWeeklyGoalProgress(sessions, weeklyGoalHours, now);

  // 1. Always surface a date-aware activity signal whenever records exist.
  // Prefer a neglected subject; otherwise describe the most recent saved session.
  const studiedWithGap = summaries
    .filter((subject) => subject.daysSinceLastStudy !== null && subject.daysSinceLastStudy >= 3)
    .sort((a, b) => (b.daysSinceLastStudy ?? 0) - (a.daysSinceLastStudy ?? 0));
  const unstudiedSubject = summaries.find((subject) => subject.sessionCount === 0);
  const newestSession = sortSessionsNewestFirst(sessions)[0];

  if (studiedWithGap.length > 0) {
    const neglected = studiedWithGap[0];
    alerts.push({
      id: `gap-${neglected.name}`,
      kind: "date-gap",
      severity: "warning",
      title: `${neglected.name} revision gap`,
      message: `No ${neglected.name} session recorded in ${neglected.daysSinceLastStudy} days (last studied ${neglected.lastStudiedKey}).`,
      actionLabel: "Plan a session",
      actionTo: "/plan",
    });
  } else if (sessions.length === 0) {
    alerts.push({
      id: "date-empty-start",
      kind: "date-gap",
      severity: "info",
      title: `No study logged for ${currentToday}`,
      message: "Your rolling 7-day timeline starts with your first session. Log a study block to anchor today.",
      actionLabel: "Start tracker",
      actionTo: "/tracker",
    });
  } else if (unstudiedSubject) {
    alerts.push({
      id: `gap-unstarted-${unstudiedSubject.name}`,
      kind: "date-gap",
      severity: "info",
      title: `${unstudiedSubject.name} not yet logged`,
      message: `No ${unstudiedSubject.name} sessions are saved yet. Add one when you next study it to build a balanced record.`,
      actionLabel: `Plan ${unstudiedSubject.name}`,
      actionTo: "/plan",
    });
  } else if (newestSession) {
    const newestKey = toLocalDateKey(newestSession.date);
    const idleDays = Math.max(0, diffCalendarDays(newestKey, currentToday));
    alerts.push({
      id: idleDays >= 2 ? "date-idle" : "date-recent-activity",
      kind: "date-gap",
      severity: idleDays >= 2 ? "warning" : idleDays === 0 ? "positive" : "info",
      title: idleDays >= 2 ? `${idleDays}-day pause detected` : idleDays === 0 ? "Study logged today" : "Recent study logged",
      message: idleDays >= 2
        ? `Your latest saved session was on ${newestKey}. A short study block can help you restart your routine.`
        : idleDays === 0
          ? `Your latest saved session is dated ${newestKey}. Your activity timeline is up to date.`
          : `Your latest saved session was on ${newestKey}. Keep the rhythm going with your next planned block.`,
      actionLabel: idleDays >= 2 ? "Resume today" : "View study log",
      actionTo: idleDays >= 2 ? "/tracker" : "/log",
    });
  }

  // 2. Exam horizon reminder, based on the configured target date.
  if (examDate && /^\d{4}-\d{2}-\d{2}$/.test(examDate)) {
    const daysLeft = diffCalendarDays(currentToday, examDate);
    if (daysLeft >= 0 && daysLeft <= 21) {
      alerts.push({
        id: "date-exam-horizon",
        kind: "exam",
        severity: daysLeft <= 7 ? "warning" : "info",
        title: daysLeft === 0 ? "Exam day is today" : `${daysLeft} days until exam target`,
        message: daysLeft === 0
          ? "Focus on light review and calm recall rather than heavy new material."
          : `Target date ${examDate} is approaching. Prioritise low-confidence topics this week.`,
        actionLabel: "Open insights",
        actionTo: "/insights",
      });
    }
  }

  // 3. Rolling 7-day goal status.
  if (progress.remainingMinutes > 0) {
    alerts.push({
      id: "goal-remaining",
      kind: "goal",
      severity: "info",
      title: "Rolling 7-day target",
      message: `${formatMinutes(progress.remainingMinutes)} remaining to reach your ${weeklyGoalHours}h rolling weekly goal (${progress.percent}% complete).`,
      actionLabel: "Start studying",
      actionTo: "/tracker",
    });
  } else {
    alerts.push({
      id: "goal-met",
      kind: "goal",
      severity: "positive",
      title: "Weekly goal achieved",
      message: `You logged ${formatMinutes(progress.weekMinutes)} across the rolling 7-day window, meeting your ${weeklyGoalHours}h goal.`,
      actionLabel: "Review goals",
      actionTo: "/goals",
    });
  }

  // 4. Low-confidence subject reminder, derived from saved ratings.
  const weakest = getWeakestSubject(summaries);
  if (weakest && weakest.averageConfidence !== null && weakest.averageConfidence <= 3.0) {
    alerts.push({
      id: `conf-${weakest.name}`,
      kind: "confidence",
      severity: "warning",
      title: `Low confidence in ${weakest.name}`,
      message: `Average confidence is ${weakest.averageConfidence.toFixed(1)} / 5 across ${weakest.sessionCount} session${weakest.sessionCount === 1 ? "" : "s"}.`,
      actionLabel: `Open ${weakest.name}`,
      actionTo: `/subjects/${encodeURIComponent(weakest.name)}`,
    });
  }

  return alerts;
}
export function normalizeTopicText(topic: string): string {
  return topic.trim().replace(/\s+/g, " ").toLowerCase();
}

export function normalizeTopicKey(subject: string, topic: string): string {
  return `${subject.trim().toLowerCase()}::${normalizeTopicText(topic)}`;
}

export function findMatchingRevision(
  revisions: RevisionItem[],
  subject: string,
  topic: string,
  topicId?: string | null,
): RevisionItem | undefined {
  if (topicId) {
    const byId = revisions.find((r) => r.topicId === topicId);
    if (byId) return byId;
  }
  const key = normalizeTopicKey(subject, topic);
  return revisions.find((r) => normalizeTopicKey(r.subject, r.topic) === key);
}

export function getTodayLoggedMinutes(
  sessions: StudySession[],
  now: Date = new Date(),
): number {
  const current = todayKey(now);
  return sessions
    .filter((s) => toLocalDateKey(s.date) === current)
    .reduce((sum, s) => sum + s.minutes, 0);
}

export function getTaskStudyMetrics(
  tasks: StudyTask[],
  sessions: StudySession[],
): {
  byTaskId: Record<string, TaskStudyMetrics>;
  plannedCount: number;
  completedCount: number;
  tasksWithTimeCount: number;
  completedWithTimeCount: number;
  totalLinkedMinutes: number;
} {
  const taskIdSet = new Set(tasks.map((t) => t.id));
  const byTaskId: Record<string, TaskStudyMetrics> = {};

  for (const task of tasks) {
    byTaskId[task.id] = {
      taskId: task.id,
      loggedMinutes: 0,
      sessionCount: 0,
      hasMeasuredTime: false,
    };
  }

  let totalLinkedMinutes = 0;
  for (const session of sessions) {
    if (!session.taskId || !taskIdSet.has(session.taskId)) continue;
    const entry = byTaskId[session.taskId];
    entry.loggedMinutes += session.minutes;
    entry.sessionCount += 1;
    entry.hasMeasuredTime = entry.loggedMinutes > 0;
    totalLinkedMinutes += session.minutes;
  }

  let completedCount = 0;
  let tasksWithTimeCount = 0;
  let completedWithTimeCount = 0;

  for (const task of tasks) {
    const metrics = byTaskId[task.id];
    if (task.done) completedCount += 1;
    if (metrics.hasMeasuredTime) tasksWithTimeCount += 1;
    if (task.done && metrics.hasMeasuredTime) completedWithTimeCount += 1;
  }

  return {
    byTaskId,
    plannedCount: tasks.length,
    completedCount,
    tasksWithTimeCount,
    completedWithTimeCount,
    totalLinkedMinutes,
  };
}

export function getSubjectConfidenceTrends(
  sessions: StudySession[],
  subjects: readonly string[],
): SubjectConfidenceTrend[] {
  const allSubjectNames = Array.from(
    new Set([...subjects, ...sessions.map((s) => s.subject)]),
  );

  const trends: SubjectConfidenceTrend[] = [];
  for (const subject of allSubjectNames) {
    const ordered = sortSessionsNewestFirst(sessions.filter((s) => s.subject === subject));
    if (ordered.length < 6) continue;

    const recentSlice = ordered.slice(0, 3);
    const previousSlice = ordered.slice(3, 6);
    const recentAverage =
      recentSlice.reduce((sum, s) => sum + s.confidence, 0) / recentSlice.length;
    const previousAverage =
      previousSlice.reduce((sum, s) => sum + s.confidence, 0) / previousSlice.length;
    const delta = recentAverage - previousAverage;
    const direction: SubjectConfidenceTrend["direction"] =
      delta >= 0.25 ? "increasing" : delta <= -0.25 ? "declining" : "stable";

    trends.push({
      subject,
      recentAverage: Number(recentAverage.toFixed(1)),
      previousAverage: Number(previousAverage.toFixed(1)),
      delta: Number(delta.toFixed(1)),
      direction,
      recentCount: recentSlice.length,
      totalCount: ordered.length,
    });
  }

  return trends;
}

export interface WeakRecentTopic {
  subject: string;
  topic: string;
  subjectId?: string;
  chapterId?: string | null;
  topicId?: string | null;
  confidence: number;
  dateKey: string;
  alreadyScheduled: boolean;
}

export function getWeakestRecentTopics(
  sessions: StudySession[],
  revisions: RevisionItem[],
  limit = 4,
  catalogue?: StudyCatalogue,
): WeakRecentTopic[] {
  const ordered = sortSessionsNewestFirst(sessions);
  const subjectsById = catalogue ? new Map(catalogue.subjects.map((item) => [item.id, item])) : null;
  const topicsById = catalogue ? new Map(catalogue.topics.map((item) => [item.id, item])) : null;
  const seen = new Set<string>();
  const candidates: WeakRecentTopic[] = [];

  for (const session of ordered) {
    const canonicalTopic = session.topicId ? topicsById?.get(session.topicId) : undefined;
    const canonicalSubject = canonicalTopic?.subjectId
      ? subjectsById?.get(canonicalTopic.subjectId)
      : session.subjectId
        ? subjectsById?.get(session.subjectId)
        : undefined;
    const subjectName = canonicalSubject?.name ?? session.subject;
    const topicName = canonicalTopic?.name ?? session.topic;
    const topicId = canonicalTopic?.id ?? session.topicId ?? null;
    const chapterId = canonicalTopic?.chapterId ?? session.chapterId ?? null;
    const subjectId = canonicalSubject?.id ?? session.subjectId;
    const dedupeKey = topicId ? `topic:${topicId}` : normalizeTopicKey(subjectName, topicName);

    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    if (session.confidence <= 3) {
      candidates.push({
        subject: subjectName,
        topic: topicName,
        ...(subjectId ? { subjectId } : {}),
        ...(chapterId ? { chapterId } : {}),
        ...(topicId ? { topicId } : {}),
        confidence: session.confidence,
        dateKey: toLocalDateKey(session.date),
        alreadyScheduled: Boolean(findMatchingRevision(revisions, subjectName, topicName, topicId)),
      });
    }
  }

  return candidates
    .sort((a, b) => {
      if (a.confidence !== b.confidence) return a.confidence - b.confidence;
      return b.dateKey.localeCompare(a.dateKey);
    })
    .slice(0, limit);
}

export function getNextUsefulStep(params: {
  sessions: StudySession[];
  tasks: StudyTask[];
  revisions: RevisionItem[];
  summaries: SubjectSummary[];
  dailyGoal: number;
  now?: Date;
}): NextUsefulStep {
  const now = params.now ?? new Date();
  const currentToday = todayKey(now);
  const queue = classifyRevisions(params.revisions, now);

  // 1. Overdue revision
  if (queue.overdue.length > 0) {
    const item = queue.overdue[0];
    return {
      id: `overdue-rev-${item.id}`,
      priority: "overdue-revision",
      title: `Review ${item.topic}`,
      reason: `${item.topic} (${item.subject}) is overdue for revision. Your last confidence rating was ${item.confidence}/5.`,
      actionLabel: "Review in Recall",
      actionKind: "navigate",
      to: "/recall",
      routeState: { tab: "revision", focusRevisionId: item.id },
      subject: item.subject,
      topic: item.topic,
      confidence: item.confidence,
    };
  }

  // 2. Revision due today
  if (queue.dueToday.length > 0) {
    const item = queue.dueToday[0];
    return {
      id: `due-rev-${item.id}`,
      priority: "due-revision",
      title: `Complete today's review: ${item.topic}`,
      reason: `${item.topic} (${item.subject}) is due for spaced revision today. Your last rating was ${item.confidence}/5.`,
      actionLabel: "Open Recall & Revision",
      actionKind: "navigate",
      to: "/recall",
      routeState: { tab: "revision", focusRevisionId: item.id },
      subject: item.subject,
      topic: item.topic,
      confidence: item.confidence,
    };
  }

  // 3. Incomplete high-priority task due today
  const taskMetrics = getTaskStudyMetrics(params.tasks, params.sessions);
  const highDueTasks = params.tasks
    .filter((t) => !t.done && t.due === currentToday && t.priority === "High")
    .sort((a, b) => {
      const aMins = taskMetrics.byTaskId[a.id]?.loggedMinutes ?? 0;
      const bMins = taskMetrics.byTaskId[b.id]?.loggedMinutes ?? 0;
      return aMins - bMins;
    });

  if (highDueTasks.length > 0) {
    const task = highDueTasks[0];
    const logged = taskMetrics.byTaskId[task.id]?.loggedMinutes ?? 0;
    return {
      id: `due-task-${task.id}`,
      priority: "due-task",
      title: task.title,
      reason:
        logged === 0
          ? `Your high-priority ${task.subject} task is due today and has no recorded study time yet.`
          : `Your high-priority ${task.subject} task is due today (${formatMinutes(logged)} logged so far, still open).`,
      actionLabel: "Log time for this task",
      actionKind: "log-task",
      taskId: task.id,
      subject: task.subject,
      topic: task.title,
      suggestedMinutes: task.estimatedMinutes,
      to: "/plan",
    };
  }

  // 4. Subject with meaningful inactivity gap (or unstudied core subject when others studied this week)
  const gapSubjects = params.summaries
    .filter((s) => s.daysSinceLastStudy !== null && s.daysSinceLastStudy >= 3)
    .sort((a, b) => (b.daysSinceLastStudy ?? 0) - (a.daysSinceLastStudy ?? 0));

  if (gapSubjects.length > 0) {
    const gap = gapSubjects[0];
    return {
      id: `gap-subject-${gap.name}`,
      priority: "subject-gap",
      title: `Revisit ${gap.name}`,
      reason: `No ${gap.name} session has been recorded in ${gap.daysSinceLastStudy} days (last studied ${gap.lastStudiedKey}).`,
      actionLabel: `Log ${gap.name} session`,
      actionKind: "log-subject",
      subject: gap.name,
      to: `/subjects/${encodeURIComponent(gap.name)}`,
    };
  }

  const studiedThisWeek = params.summaries.filter((s) => s.weekMinutes > 0);
  const unstudiedSubjects = params.summaries.filter((s) => s.sessionCount === 0);
  if (studiedThisWeek.length >= 2 && unstudiedSubjects.length > 0) {
    const missing = unstudiedSubjects[0];
    const recentNames = studiedThisWeek
      .slice(0, 2)
      .map((s) => s.name)
      .join(" and ");
    return {
      id: `unstudied-${missing.name}`,
      priority: "subject-gap",
      title: `Add a ${missing.name} block`,
      reason: `You have studied ${recentNames} this week, but no ${missing.name} session has been recorded yet.`,
      actionLabel: `Log ${missing.name} session`,
      actionKind: "log-subject",
      subject: missing.name,
      to: `/subjects/${encodeURIComponent(missing.name)}`,
    };
  }

  // 5. Low-confidence topic (<= 2) not yet scheduled for revision
  const ordered = sortSessionsNewestFirst(params.sessions);
  const unscheduledLow = ordered.find(
    (s) => s.confidence <= 2 && !findMatchingRevision(params.revisions, s.subject, s.topic, s.topicId),
  );
  if (unscheduledLow) {
    return {
      id: `low-conf-${unscheduledLow.id}`,
      priority: "low-confidence",
      title: `Schedule review for ${unscheduledLow.topic}`,
      reason: `You rated "${unscheduledLow.topic}" (${unscheduledLow.subject}) ${unscheduledLow.confidence}/5, and it is not in your revision queue yet.`,
      actionLabel: "Add to revision for tomorrow",
      actionKind: "schedule-revision",
      subject: unscheduledLow.subject,
      subjectId: unscheduledLow.subjectId,
      chapterId: unscheduledLow.chapterId ?? undefined,
      topic: unscheduledLow.topic,
      topicId: unscheduledLow.topicId ?? undefined,
      confidence: unscheduledLow.confidence,
      to: "/recall",
    };
  }

  // 6. Remaining daily target
  const todayMinutes = getTodayLoggedMinutes(params.sessions, now);
  if (todayMinutes < params.dailyGoal) {
    const remaining = params.dailyGoal - todayMinutes;
    return {
      id: "daily-target-remaining",
      priority: "daily-target",
      title: `Complete today's ${params.dailyGoal}m target`,
      reason: `You have logged ${todayMinutes} of ${params.dailyGoal} minutes today (${formatMinutes(remaining)} remaining).`,
      actionLabel: "Log a study session",
      actionKind: "log-session",
      suggestedMinutes: Math.min(45, remaining),
      to: "/tracker",
    };
  }

  // 7. Plain fallback when caught up
  return {
    id: "caught-up",
    priority: "caught-up",
    title: "Daily target and reviews are up to date",
    reason: `You have no overdue revisions or urgent tasks today, and you have met your ${params.dailyGoal}m daily target.`,
    actionLabel: "Practise flashcards",
    actionKind: "navigate",
    to: "/recall",
    routeState: { tab: "flashcards" },
  };
}


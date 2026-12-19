import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type {
  DailyActivityPoint,
  EvaluatedAchievement,
  FlashcardItem,
  FocusInterval,
  FocusTimerState,
  LevelUpEvent,
  NextUsefulStep,
  RevisionItem,
  RevisionReview,
  StudyAlert,
  StudyCatalogue,
  StudyChapter,
  StudySession,
  StudySubject,
  StudyTask,
  StudyTopic,
  SubjectConfidenceTrend,
  SubjectSummary,
  TaskStudyMetrics,
  TrackerTimerState,
  WorkspacePreferences,
  WorkspaceSnapshot,
  XPDailyBreakdown,
  XPLevelState,
  XPRewardNotification,
  XPTransaction,
} from "@/types/study";
import { evaluateAchievements, reconcileAchievements } from "@/utils/achievements";
import {
  classifyRevisions,
  computeNextRevisionSchedule,
  findMatchingRevision,
  getDailyStudyActivity,
  getDataDrivenAlerts,
  getNextUsefulStep,
  getRecentActivity,
  getStudyStreak,
  getSubjectConfidenceTrends,
  getSubjectSummaries,
  getTaskStudyMetrics,
  getTodayLoggedMinutes,
  getWeakestRecentTopics,
  getWeakestSubject,
  getWeeklyGoalProgress,
  sortSessionsNewestFirst,
  type WeakRecentTopic,
} from "@/utils/analytics";
import { playLevelUpChime, playSoftCommitTone, playTimerCompleteChime, playXPGainChime } from "@/utils/audio";
import { addDaysToKey, todayKey, toLocalDateKey } from "@/utils/dates";
import {
  computeLevelFromXP,
  getDailyXPBreakdown,
  getLifetimeXP,
  reconcileXPProgression,
  type XPLiveEvent,
} from "@/utils/xp";
import {
  createDefaultTimers,
  loadWorkspaceSnapshot,
  normalizeWorkspacePayload,
  saveWorkspaceSnapshot,
} from "@/utils/storage";
import {
  validateFlashcardInput,
  validateRevisionInput,
  validateSessionInput,
  validateTaskInput,
  type RawFlashcardInput,
  type RawRevisionInput,
  type RawSessionInput,
  type RawTaskInput,
} from "@/utils/validation";

export interface ToastState {
  message: string;
  undoLabel?: string;
  onUndo?: () => void;
  actionLabel?: string;
  onAction?: () => void;
}

export interface NewSessionPrefill {
  subject?: string;
  minutes?: number;
  topic?: string;
  chapterId?: string;
  topicId?: string;
  taskId?: string;
  taskTitle?: string;
  source?: "focus" | "task" | "general";
}

type NotifyOptions =
  | { label: string; handler: () => void }
  | {
      undo?: { label: string; handler: () => void };
      action?: { label: string; handler: () => void };
    };

interface WorkspaceContextValue {
  snapshot: WorkspaceSnapshot;
  addCatalogueSubject: (name: string) => string | null;
  renameCatalogueSubject: (id: string, name: string) => boolean;
  archiveCatalogueSubject: (id: string) => void;
  addCatalogueNote: (subjectId: string, name: string) =>
    | { ok: true; chapterId: string; topicId: string; name: string }
    | { ok: false; error: string };
  addCatalogueChapter: (subjectId: string, name: string) => string | null;
  renameCatalogueChapter: (id: string, name: string) => boolean;
  archiveCatalogueChapter: (id: string) => void;
  addCatalogueTopic: (chapterId: string, name: string) => string | null;
  renameCatalogueTopic: (id: string, name: string) => boolean;
  moveCatalogueTopic: (topicId: string, chapterId: string) => boolean;
  archiveCatalogueTopic: (id: string) => void;
  orderedSessions: StudySession[];
  dailyActivity: {
    days: DailyActivityPoint[];
    totalMinutes: number;
    activeDays: number;
    maxMinutes: number;
    startKey: string;
    endKey: string;
  };
  weeklyProgress: {
    weekMinutes: number;
    goalMinutes: number;
    remainingMinutes: number;
    percent: number;
    averageConfidence: number | null;
    sessionCount: number;
  };
  todayMinutes: number;
  streak: number;
  subjectSummaries: SubjectSummary[];
  weakestSubject: SubjectSummary | null;
  confidenceTrends: SubjectConfidenceTrend[];
  weakRecentTopics: WeakRecentTopic[];
  taskMetrics: {
    byTaskId: Record<string, TaskStudyMetrics>;
    plannedCount: number;
    completedCount: number;
    tasksWithTimeCount: number;
    completedWithTimeCount: number;
    totalLinkedMinutes: number;
  };
  achievements: EvaluatedAchievement[];
  xpLevel: XPLevelState;
  todayXP: XPDailyBreakdown;
  recentXPTransactions: XPTransaction[];
  xpToasts: XPRewardNotification[];
  pendingLevelUp: LevelUpEvent | null;
  dismissXPToast: (id: string) => void;
  dismissLevelUp: () => void;
  nextUsefulStep: NextUsefulStep;
  recentActivity: StudySession[];
  alerts: StudyAlert[];
  revisions: RevisionItem[];
  revisionQueue: {
    overdue: RevisionItem[];
    dueToday: RevisionItem[];
    upcoming: RevisionItem[];
  };
  flashcards: FlashcardItem[];
  tracker: TrackerTimerState;
  trackerElapsedMs: number;
  focus: FocusTimerState;
  focusRemainingMs: number;
  sessionModalOpen: boolean;
  editingSession: StudySession | null;
  prefilledSubject: string | null;
  prefilledMinutes: number | null;
  prefilledTopic: string | null;
  prefilledChapterId: string | null;
  prefilledTopicId: string | null;
  prefilledTaskId: string | null;
  prefilledTaskTitle: string | null;
  sessionSource: "focus" | "task" | "general" | null;
  taskModalOpen: boolean;
  commandOpen: boolean;
  hasAnyModalOpen: boolean;
  toast: ToastState | null;
  searchQuery: string;
  setSearchQuery: (value: string) => void;
  openNewSessionModal: (subjectOrOptions?: string | NewSessionPrefill, minutes?: number) => void;
  openSessionForTask: (task: StudyTask) => void;
  openEditSessionModal: (session: StudySession) => void;
  closeSessionModal: () => void;
  saveSession: (raw: RawSessionInput) => { ok: true } | { ok: false; errors: Record<string, string> };
  deleteSession: (id: string) => void;
  openTaskModal: () => void;
  closeTaskModal: () => void;
  openCommandModal: () => void;
  closeCommandModal: () => void;
  addTask: (raw: RawTaskInput) => { ok: true } | { ok: false; errors: Record<string, string> };
  toggleTask: (id: string) => void;
  deleteTask: (id: string) => void;
  addRevision: (raw: RawRevisionInput) => { ok: true } | { ok: false; errors: Record<string, string> };
  scheduleRevisionForTomorrow: (
    subject: string,
    topic: string,
    confidence: number,
    catalogueRef?: { subjectId?: string; chapterId?: string | null; topicId?: string | null },
  ) => { added: boolean; updated?: boolean };
  completeRevision: (id: string, confidence: number, logSessionMinutes?: number) => void;
  deleteRevision: (id: string) => void;
  addFlashcard: (raw: RawFlashcardInput) => { ok: true } | { ok: false; errors: Record<string, string> };
  reviewFlashcard: (id: string, remembered: boolean) => void;
  deleteFlashcard: (id: string) => void;
  startTracker: () => void;
  pauseTracker: () => void;
  resetTracker: () => void;
  finishTrackerAndSave: () => boolean;
  updateTrackerMeta: (patch: Partial<Pick<TrackerTimerState, "subject" | "subjectId" | "chapterId" | "topicId" | "mode" | "topic" | "confidence">>) => void;
  toggleFocusTimer: () => void;
  resetFocusTimer: () => void;
  switchFocusInterval: (interval: FocusInterval) => void;
  setFocusDuration: (minutes: number) => void;
  setFocusSubject: (subject: string) => void;
  setFocusSelection: (selection: { subject: string; subjectId?: string; chapterId?: string | null; topicId?: string | null; topic?: string }) => void;
  updatePreferences: (patch: Partial<WorkspacePreferences>) => void;
  setTopicNote: (key: string, value: string) => void;
  clearSampleData: () => void;
  exportBackup: () => void;
  importBackup: (file: File) => Promise<void>;
  notify: (message: string, options?: NotifyOptions) => void;
  dismissToast: () => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

function makeCatalogueId(prefix: string): string {
  const token = typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${token}`;
}

function createInitialNotebookPayload(title: string): string {
  const pageId = `page_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  return JSON.stringify({
    format: "studysprint-notebook-v1",
    pages: [{ id: pageId, title, content: "" }],
  });
}

function renameNotebookPageTitleIfMatching(
  raw: string | undefined,
  oldName: string,
  newName: string,
): string | undefined {
  if (!raw) return raw;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed === "object" &&
      "format" in parsed &&
      (parsed as { format?: unknown }).format === "studysprint-notebook-v1" &&
      "pages" in parsed &&
      Array.isArray((parsed as { pages?: unknown }).pages)
    ) {
      const pages = (parsed as { pages: Array<Record<string, unknown>> }).pages;
      if (pages.length > 0 && typeof pages[0]?.title === "string" && pages[0].title.trim() === oldName) {
        const nextPages = pages.map((page, index) =>
          index === 0 ? { ...page, title: newName } : page,
        );
        return JSON.stringify({ ...(parsed as Record<string, unknown>), pages: nextPages });
      }
    }
  } catch {
    // Preserve non-JSON legacy notes verbatim.
  }
  return raw;
}

function resolveCatalogueLink(
  catalogue: StudyCatalogue,
  input: {
    subject: string;
    topic: string;
    subjectId?: string;
    chapterId?: string | null;
    topicId?: string | null;
  },
): {
  subject: string;
  topic: string;
  subjectId?: string;
  chapterId: string | null;
  topicId: string | null;
} {
  const topicById = input.topicId
    ? catalogue.topics.find((item) => item.id === input.topicId)
    : undefined;
  const chapterById = input.chapterId
    ? catalogue.chapters.find((item) => item.id === input.chapterId)
    : undefined;
  const subjectById = input.subjectId
    ? catalogue.subjects.find((item) => item.id === input.subjectId)
    : undefined;

  const subjectRecord =
    (topicById && catalogue.subjects.find((item) => item.id === topicById.subjectId))
    ?? subjectById
    ?? (chapterById && catalogue.subjects.find((item) => item.id === chapterById.subjectId))
    ?? catalogue.subjects.find(
      (item) =>
        item.status === "active" &&
        item.name.toLocaleLowerCase() === input.subject.trim().toLocaleLowerCase(),
    );

  let matchedTopic = topicById;
  if (!matchedTopic && subjectRecord && input.topic.trim()) {
    const targetChapterId = chapterById?.subjectId === subjectRecord.id ? chapterById.id : null;
    const candidates = catalogue.topics.filter(
      (item) =>
        item.status === "active" &&
        item.subjectId === subjectRecord.id &&
        (!targetChapterId || item.chapterId === targetChapterId) &&
        item.name.toLocaleLowerCase() === input.topic.trim().toLocaleLowerCase(),
    );
    if (candidates.length === 1) matchedTopic = candidates[0];
  }

  return {
    subject: subjectRecord?.name ?? input.subject,
    topic: matchedTopic?.name ?? input.topic,
    ...(subjectRecord?.id ? { subjectId: subjectRecord.id } : {}),
    chapterId: matchedTopic?.chapterId ?? chapterById?.id ?? null,
    topicId: matchedTopic?.id ?? null,
  };
}

function getFocusIntervalMs(interval: FocusInterval, focusMinutes: number): number {
  if (interval === "Focus") return focusMinutes * 60 * 1000;
  if (interval === "Short break") return 5 * 60 * 1000;
  return 15 * 60 * 1000;
}

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [snapshot, setSnapshot] = useState<WorkspaceSnapshot>(() => loadWorkspaceSnapshot());
  const latestSnapshotRef = useRef<WorkspaceSnapshot>(snapshot);
  latestSnapshotRef.current = snapshot;

  const [sessionModalOpen, setSessionModalOpen] = useState(false);
  const [editingSession, setEditingSession] = useState<StudySession | null>(null);
  const [prefilledSubject, setPrefilledSubject] = useState<string | null>(null);
  const [prefilledMinutes, setPrefilledMinutes] = useState<number | null>(null);
  const [prefilledTopic, setPrefilledTopic] = useState<string | null>(null);
  const [prefilledChapterId, setPrefilledChapterId] = useState<string | null>(null);
  const [prefilledTopicId, setPrefilledTopicId] = useState<string | null>(null);
  const [prefilledTaskId, setPrefilledTaskId] = useState<string | null>(null);
  const [prefilledTaskTitle, setPrefilledTaskTitle] = useState<string | null>(null);
  const [sessionSource, setSessionSource] = useState<"focus" | "task" | "general" | null>(null);
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [xpToasts, setXPToasts] = useState<XPRewardNotification[]>([]);
  const [levelUpQueue, setLevelUpQueue] = useState<LevelUpEvent[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [clockNow, setClockNow] = useState<number>(() => Date.now());
  const focusNotifiedEndRef = useRef<number | null>(null);

  const timers = snapshot.timers ?? createDefaultTimers();
  const tracker = timers.tracker;
  const focus = timers.focus;

  const notify = useCallback((message: string, options?: NotifyOptions) => {
    if (!options) {
      setToast({ message });
      return;
    }
    if ("handler" in options) {
      setToast({
        message,
        undoLabel: options.label,
        onUndo: options.handler,
      });
      return;
    }
    setToast({
      message,
      undoLabel: options.undo?.label,
      onUndo: options.undo?.handler,
      actionLabel: options.action?.label,
      onAction: options.action?.handler,
    });
  }, []);

  const dismissXPToast = useCallback((id: string) => {
    setXPToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const dismissLevelUp = useCallback(() => {
    setLevelUpQueue((prev) => prev.slice(1));
  }, []);

  const commitSnapshot = useCallback(
    (
      updater: (prev: WorkspaceSnapshot) => WorkspaceSnapshot,
      options?: {
        reconcile?: boolean;
        affectedDateKeys?: string[];
        xpEvents?: XPLiveEvent[];
        suppressXPToast?: boolean;
      },
    ): { next: WorkspaceSnapshot; newlyUnlocked: EvaluatedAchievement[]; xpDelta: number } => {
      const prev = latestSnapshotRef.current;
      const updated = updater(prev);
      const draft: WorkspaceSnapshot = {
        ...updated,
        dailyGoalHistory: {
          ...(updated.dailyGoalHistory ?? {}),
          [todayKey()]: updated.preferences.dailyGoal,
        },
        dailySessionGoalHistory: {
          ...(updated.dailySessionGoalHistory ?? {}),
          [todayKey()]: updated.preferences.dailySessionGoal,
        },
      };
      let next = draft;
      let newlyUnlocked: EvaluatedAchievement[] = [];
      let xpDelta = 0;

      if (options?.reconcile) {
        const reconciled = reconcileAchievements(draft);
        next = { ...draft, achievements: reconciled.nextAchievements };
        newlyUnlocked = reconciled.newlyUnlocked;
      }

      const shouldReconcileXP = Boolean(
        options?.reconcile ||
        (options?.affectedDateKeys && options.affectedDateKeys.length > 0) ||
        (options?.xpEvents && options.xpEvents.length > 0),
      );

      if (shouldReconcileXP) {
        const xpResult = reconcileXPProgression(next, {
          affectedDateKeys: options?.affectedDateKeys,
          events: options?.xpEvents,
        });
        next = { ...next, progression: xpResult.nextProgression };
        xpDelta = xpResult.netDelta;

        if (!options?.suppressXPToast && xpResult.addedTransactions.length > 0) {
          const positive = xpResult.addedTransactions.filter((t) => t.amount > 0);
          const totalGain = positive.reduce((s, t) => s + t.amount, 0);
          if (totalGain > 0 && xpResult.netDelta > 0) {
            const first = positive[0];
            const title =
              positive.length === 1
                ? first.description.split(" · ")[0]
                : "Study XP earned";
            const subtitle =
              positive.length === 1
                ? first.description.split(" · ")[1] ?? "Saved progress"
                : `${positive.length} rewards combined`;
            const notif: XPRewardNotification = {
              id: `xpt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
              amount: xpResult.netDelta,
              title,
              subtitle,
              createdAt: Date.now(),
            };
            setXPToasts((cur) => [...cur.slice(-2), notif]);
            if (!xpResult.leveledUp) {
              playXPGainChime(next.preferences.soundEffects);
            }
          }
        }

        if (xpResult.levelUpEvent && !options?.suppressXPToast) {
          setLevelUpQueue((cur) => [...cur, xpResult.levelUpEvent!]);
          playLevelUpChime(next.preferences.soundEffects);
        }
      }

      latestSnapshotRef.current = next;
      setSnapshot(next);
      return { next, newlyUnlocked, xpDelta };
    },
    [],
  );

  const didMountPersistRef = useRef(false);
  const pendingPersistRef = useRef<WorkspaceSnapshot | null>(null);
  const persistTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const flushPersist = () => {
      if (persistTimerRef.current !== null) {
        window.clearTimeout(persistTimerRef.current);
        persistTimerRef.current = null;
      }
      const pending = pendingPersistRef.current;
      if (!pending) return;
      pendingPersistRef.current = null;
      const saved = saveWorkspaceSnapshot(pending);
      if (!saved) {
        setToast({ message: "Browser storage is full. Export a backup or clear older records." });
      }
    };
    const onVisibilityHide = () => {
      if (document.visibilityState === "hidden") flushPersist();
    };
    window.addEventListener("pagehide", flushPersist);
    document.addEventListener("visibilitychange", onVisibilityHide);
    return () => {
      window.removeEventListener("pagehide", flushPersist);
      document.removeEventListener("visibilitychange", onVisibilityHide);
      flushPersist();
    };
  }, []);

  useEffect(() => {
    if (!didMountPersistRef.current) {
      didMountPersistRef.current = true;
      return;
    }
    pendingPersistRef.current = snapshot;
    if (persistTimerRef.current !== null) {
      window.clearTimeout(persistTimerRef.current);
    }
    persistTimerRef.current = window.setTimeout(() => {
      persistTimerRef.current = null;
      const pending = pendingPersistRef.current;
      if (!pending) return;
      pendingPersistRef.current = null;
      const saved = saveWorkspaceSnapshot(pending);
      if (!saved) {
        setToast({ message: "Browser storage is full. Export a backup or clear older records." });
      }
    }, 180);
  }, [snapshot]);

  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute("content", snapshot.preferences.dark ? "#10141C" : "#FAF2E2");
    }
    document.documentElement.classList.toggle("dark", snapshot.preferences.dark);
  }, [snapshot.preferences.dark]);

  useEffect(() => {
    if (!toast) return;
    const duration = toast.onUndo || toast.onAction ? 8000 : 3400;
    const id = window.setTimeout(() => setToast(null), duration);
    return () => window.clearTimeout(id);
  }, [toast]);

  useEffect(() => {
    if (xpToasts.length === 0) return;
    const oldest = xpToasts[0];
    const id = window.setTimeout(() => {
      setXPToasts((cur) => cur.filter((item) => item.id !== oldest.id));
    }, 3800);
    return () => window.clearTimeout(id);
  }, [xpToasts]);

  // Wall-clock synchronized 1s tick while visible, plus exact completion wake-up for Focus
  useEffect(() => {
    if (!tracker.running && !focus.running) return;
    const now = Date.now();
    setClockNow(now);

    let intervalId: number | null = null;
    let completionId: number | null = null;

    const startInterval = () => {
      if (intervalId !== null || document.visibilityState !== "visible") return;
      intervalId = window.setInterval(() => setClockNow(Date.now()), 1000);
    };

    const stopInterval = () => {
      if (intervalId === null) return;
      window.clearInterval(intervalId);
      intervalId = null;
    };

    if (focus.running && focus.endAtMs !== null) {
      const remaining = Math.max(0, focus.endAtMs - now);
      completionId = window.setTimeout(() => setClockNow(Date.now()), remaining);
    }

    startInterval();

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        setClockNow(Date.now());
        startInterval();
      } else {
        stopInterval();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stopInterval();
      if (completionId !== null) window.clearTimeout(completionId);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [tracker.running, focus.running, focus.endAtMs]);

  const trackerElapsedMs = useMemo(() => {
    if (!tracker.running || tracker.startedAtMs === null) {
      return tracker.accumulatedMs;
    }
    return tracker.accumulatedMs + Math.max(0, clockNow - tracker.startedAtMs);
  }, [tracker.running, tracker.startedAtMs, tracker.accumulatedMs, clockNow]);

  const focusRemainingMs = useMemo(() => {
    if (!focus.running || focus.endAtMs === null) {
      return focus.remainingMs;
    }
    return Math.max(0, focus.endAtMs - clockNow);
  }, [focus.running, focus.endAtMs, focus.remainingMs, clockNow]);

  // Detect Focus completion accurately from wall-clock timestamp
  useEffect(() => {
    if (!focus.running || focus.endAtMs === null) return;
    if (clockNow >= focus.endAtMs && focusNotifiedEndRef.current !== focus.endAtMs) {
      focusNotifiedEndRef.current = focus.endAtMs;
      const completedInterval = focus.interval;
      const soundEnabled = snapshot.preferences.soundEffects;
      commitSnapshot((prev) => {
        const cur = prev.timers ?? createDefaultTimers();
        return {
          ...prev,
          timers: {
            ...cur,
            focus: {
              ...cur.focus,
              running: false,
              endAtMs: null,
              remainingMs: 0,
              cycleLogged: false,
            },
          },
        };
      });
      playTimerCompleteChime(soundEnabled);
      notify(`${completedInterval} interval finished.`);
    }
  }, [focus.running, focus.endAtMs, focus.interval, clockNow, snapshot.preferences.soundEffects, notify, commitSnapshot]);

  const orderedSessions = useMemo(
    () => sortSessionsNewestFirst(snapshot.sessions),
    [snapshot.sessions],
  );

  const dailyActivity = useMemo(
    () => getDailyStudyActivity(snapshot.sessions),
    [snapshot.sessions],
  );

  const weeklyProgress = useMemo(
    () => getWeeklyGoalProgress(snapshot.sessions, snapshot.preferences.weeklyGoal),
    [snapshot.sessions, snapshot.preferences.weeklyGoal],
  );

  const todayMinutes = useMemo(
    () => getTodayLoggedMinutes(snapshot.sessions),
    [snapshot.sessions],
  );

  const streak = useMemo(() => getStudyStreak(snapshot.sessions), [snapshot.sessions]);

  const analyticsSubjects = useMemo(() => {
    const subjectsById = new Map(snapshot.catalogue.subjects.map((item) => [item.id, item.name]));
    return Array.from(new Set([
      ...snapshot.catalogue.subjects.filter((item) => item.status === "active").map((item) => item.name),
      ...snapshot.sessions.map((session) =>
        (session.subjectId && subjectsById.get(session.subjectId)) ?? session.subject,
      ),
    ]));
  }, [snapshot.catalogue.subjects, snapshot.sessions]);

  const subjectSummaries = useMemo(
    () => getSubjectSummaries(snapshot.sessions, analyticsSubjects),
    [snapshot.sessions, analyticsSubjects],
  );

  const weakestSubject = useMemo(
    () => getWeakestSubject(subjectSummaries),
    [subjectSummaries],
  );

  const recentActivity = useMemo(
    () => getRecentActivity(snapshot.sessions, 5),
    [snapshot.sessions],
  );

  const alerts = useMemo(
    () =>
      getDataDrivenAlerts(
        snapshot.sessions,
        subjectSummaries,
        snapshot.preferences.weeklyGoal,
        snapshot.preferences.examDate,
      ),
    [snapshot.sessions, subjectSummaries, snapshot.preferences.weeklyGoal, snapshot.preferences.examDate],
  );

  const revisions = useMemo(() => snapshot.revisions ?? [], [snapshot.revisions]);
  const flashcards = useMemo(() => snapshot.flashcards ?? [], [snapshot.flashcards]);

  const revisionQueue = useMemo(
    () => classifyRevisions(revisions),
    [revisions],
  );

  const taskMetrics = useMemo(
    () => getTaskStudyMetrics(snapshot.tasks, snapshot.sessions),
    [snapshot.tasks, snapshot.sessions],
  );

  const confidenceTrends = useMemo(
    () => getSubjectConfidenceTrends(snapshot.sessions, analyticsSubjects),
    [snapshot.sessions, analyticsSubjects],
  );

  const weakRecentTopics = useMemo(
    () => getWeakestRecentTopics(snapshot.sessions, revisions, 4, snapshot.catalogue),
    [snapshot.sessions, revisions, snapshot.catalogue],
  );

  const achievements = useMemo(
    () => evaluateAchievements(snapshot),
    [snapshot],
  );

  const xpLevel = useMemo(
    () => computeLevelFromXP(getLifetimeXP(snapshot.progression)),
    [snapshot.progression],
  );

  const todayXP = useMemo(
    () => getDailyXPBreakdown(snapshot.progression, todayKey()),
    [snapshot.progression],
  );

  const recentXPTransactions = useMemo(() => {
    const txs = snapshot.progression?.transactions ?? [];
    return [...txs].sort((a, b) => b.createdAt - a.createdAt || b.id.localeCompare(a.id)).slice(0, 8);
  }, [snapshot.progression]);

  const nextUsefulStep = useMemo(
    () =>
      getNextUsefulStep({
        sessions: snapshot.sessions,
        tasks: snapshot.tasks,
        revisions,
        summaries: subjectSummaries,
        dailyGoal: snapshot.preferences.dailyGoal,
      }),
    [snapshot.sessions, snapshot.tasks, revisions, subjectSummaries, snapshot.preferences.dailyGoal],
  );

  const openNewSessionModal = (
    subjectOrOptions?: string | NewSessionPrefill,
    minutes?: number,
  ) => {
    setEditingSession(null);
    if (typeof subjectOrOptions === "object" && subjectOrOptions !== null) {
      setPrefilledSubject(subjectOrOptions.subject ?? null);
      setPrefilledMinutes(subjectOrOptions.minutes ?? null);
      setPrefilledTopic(subjectOrOptions.topic ?? null);
      setPrefilledChapterId(subjectOrOptions.chapterId ?? null);
      setPrefilledTopicId(subjectOrOptions.topicId ?? null);
      setPrefilledTaskId(subjectOrOptions.taskId ?? null);
      setPrefilledTaskTitle(subjectOrOptions.taskTitle ?? null);
      setSessionSource(subjectOrOptions.source ?? null);
    } else {
      setPrefilledSubject(subjectOrOptions ?? null);
      setPrefilledMinutes(minutes ?? null);
      setPrefilledTopic(null);
      setPrefilledChapterId(null);
      setPrefilledTopicId(null);
      setPrefilledTaskId(null);
      setPrefilledTaskTitle(null);
      setSessionSource(null);
    }
    setSessionModalOpen(true);
  };

  const openSessionForTask = (task: StudyTask) => {
    openNewSessionModal({
      subject: task.subject,
      minutes: task.estimatedMinutes ?? 30,
      topic: task.title,
      taskId: task.id,
      taskTitle: task.title,
      source: "task",
    });
  };

  const openEditSessionModal = (session: StudySession) => {
    setEditingSession(session);
    setPrefilledSubject(null);
    setPrefilledMinutes(null);
    setPrefilledTopic(null);
    setPrefilledChapterId(null);
    setPrefilledTopicId(null);
    setPrefilledTaskId(null);
    setPrefilledTaskTitle(null);
    setSessionSource(null);
    setSessionModalOpen(true);
  };

  const closeSessionModal = () => {
    setSessionModalOpen(false);
    setEditingSession(null);
    setPrefilledSubject(null);
    setPrefilledMinutes(null);
    setPrefilledTopic(null);
    setPrefilledTaskId(null);
    setPrefilledTaskTitle(null);
    setSessionSource(null);
  };

  const scheduleRevisionForTomorrow = useCallback(
    (
      subject: string,
      topic: string,
      confidence: number,
      catalogueRef?: { subjectId?: string; chapterId?: string | null; topicId?: string | null },
    ) => {
      const tomorrow = addDaysToKey(todayKey(), 1);
      const current = latestSnapshotRef.current;
      const canonical = resolveCatalogueLink(current.catalogue, {
        subject,
        topic,
        subjectId: catalogueRef?.subjectId,
        chapterId: catalogueRef?.chapterId,
        topicId: catalogueRef?.topicId,
      });
      const currentRevs = current.revisions ?? [];
      const existing = findMatchingRevision(
        currentRevs,
        canonical.subject,
        canonical.topic,
        canonical.topicId,
      );

      if (existing) {
        if (existing.nextReviewDate <= tomorrow) {
          notify(`"${existing.topic}" is already scheduled in Recall & Revision.`);
          return { added: false };
        }
        commitSnapshot((prev) => ({
          ...prev,
          revisions: (prev.revisions ?? []).map((r) =>
            r.id === existing.id
              ? {
                  ...r,
                  subject: canonical.subject,
                  topic: canonical.topic,
                  ...(canonical.subjectId ? { subjectId: canonical.subjectId } : {}),
                  chapterId: canonical.chapterId ?? r.chapterId ?? null,
                  topicId: canonical.topicId ?? r.topicId ?? null,
                  nextReviewDate: tomorrow,
                  intervalDays: 1,
                  confidence: Math.min(r.confidence, Math.max(1, Math.min(5, Math.round(confidence)))),
                }
              : r,
          ),
        }));
        playSoftCommitTone(latestSnapshotRef.current.preferences.soundEffects);
        notify(`Moved "${canonical.topic}" revision to tomorrow.`);
        return { added: false, updated: true };
      }

      const res = validateRevisionInput({
        subject: canonical.subject,
        topic: canonical.topic.trim(),
        subjectId: canonical.subjectId,
        chapterId: canonical.chapterId,
        topicId: canonical.topicId,
        confidence: Math.max(1, Math.min(5, Math.round(confidence))),
        nextReviewDate: tomorrow,
      });
      if (!res.valid) {
        notify("Could not schedule revision topic.");
        return { added: false };
      }

      commitSnapshot((prev) => ({
        ...prev,
        revisions: [res.item, ...(prev.revisions ?? [])],
      }));
      playSoftCommitTone(latestSnapshotRef.current.preferences.soundEffects);
      notify(`Added "${res.item.topic}" to revision for tomorrow.`);
      return { added: true };
    },
    [commitSnapshot, notify],
  );

  const toggleTask = useCallback(
    (id: string) => {
      const target = latestSnapshotRef.current.tasks.find((t) => t.id === id);
      const markingDone = Boolean(target && !target.done);
      const now = Date.now();
      const today = todayKey();
      const { newlyUnlocked } = commitSnapshot(
        (prev) => ({
          ...prev,
          tasks: prev.tasks.map((t) =>
            t.id === id
              ? {
                  ...t,
                  done: !t.done,
                  ...(markingDone ? { completedAt: t.completedAt ?? now } : {}),
                }
              : t,
          ),
        }),
        {
          reconcile: true,
          ...(markingDone
            ? { xpEvents: [{ type: "task-complete", taskId: id, dateKey: today }] }
            : {}),
        },
      );
      if (newlyUnlocked.length > 0) {
        playSoftCommitTone(latestSnapshotRef.current.preferences.soundEffects);
      }
    },
    [commitSnapshot, notify],
  );

  const saveSession = (raw: RawSessionInput) => {
    const current = latestSnapshotRef.current;
    const canonical = resolveCatalogueLink(current.catalogue, {
      subject: raw.subject,
      topic: raw.topic,
      subjectId: raw.subjectId,
      chapterId: raw.chapterId,
      topicId: raw.topicId,
    });
    const matchedTask = raw.taskId
      ? current.tasks.find((t) => t.id === raw.taskId)
      : undefined;
    const result = validateSessionInput(
      {
        ...raw,
        subject: canonical.subject,
        topic: canonical.topic,
        subjectId: canonical.subjectId,
        chapterId: canonical.chapterId,
        topicId: canonical.topicId,
        id: editingSession?.id ?? raw.id,
        taskTitle: raw.taskTitle ?? matchedTask?.title ?? editingSession?.taskTitle,
        origin: raw.origin ?? editingSession?.origin ?? (sessionSource === "focus" ? "focus" : "manual"),
        startedAt: raw.startedAt ?? editingSession?.startedAt,
        endedAt: raw.endedAt ?? editingSession?.endedAt,
      },
      new Date(),
      editingSession?.createdAt,
    );
    if (!result.valid) {
      return { ok: false as const, errors: result.errors };
    }

    const entry = result.session;
    const fromFocus = sessionSource === "focus";

    const affectedDateKeys = new Set<string>();
    const entryDateKey = toLocalDateKey(entry.date);
    if (entryDateKey) affectedDateKeys.add(entryDateKey);
    if (editingSession) {
      const prevDateKey = toLocalDateKey(editingSession.date);
      if (prevDateKey) affectedDateKeys.add(prevDateKey);
    }

    const { next } = commitSnapshot(
      (prev) => {
        const exists = prev.sessions.some((s) => s.id === entry.id);
        const sessions = exists
          ? prev.sessions.map((s) => (s.id === entry.id ? entry : s))
          : [entry, ...prev.sessions];

        let timersPatch = prev.timers;
        if (fromFocus && prev.timers) {
          timersPatch = {
            ...prev.timers,
            focus: {
              ...prev.timers.focus,
              cycleLogged: true,
            },
          };
        }
        return { ...prev, sessions, ...(timersPatch ? { timers: timersPatch } : {}) };
      },
      {
        reconcile: true,
        affectedDateKeys: [...affectedDateKeys],
        xpEvents:
          !entry.sample && entry.taskId && entryDateKey
            ? [{ type: "session-saved", dateKey: entryDateKey, taskId: entry.taskId }]
            : undefined,
      },
    );

    closeSessionModal();
    playSoftCommitTone(next.preferences.soundEffects);

    const baseMessage = editingSession ? "Study session updated." : "Study session saved.";


    const alreadyInRevision = Boolean(
      findMatchingRevision(next.revisions ?? [], entry.subject, entry.topic, entry.topicId),
    );
    if (!entry.sample && entry.confidence <= 2 && !alreadyInRevision) {
      notify(baseMessage, {
        action: {
          label: "Add to revision for tomorrow",
          handler: () =>
            scheduleRevisionForTomorrow(entry.subject, entry.topic, entry.confidence, {
              subjectId: entry.subjectId,
              chapterId: entry.chapterId,
              topicId: entry.topicId,
            }),
        },
      });
    } else if (entry.taskId) {
      const linkedTask = next.tasks.find((t) => t.id === entry.taskId);
      if (linkedTask && !linkedTask.done) {
        notify(baseMessage, {
          action: {
            label: "Mark task done",
            handler: () => toggleTask(linkedTask.id),
          },
        });
      } else {
        notify(baseMessage);
      }
    } else {
      notify(baseMessage);
    }

    return { ok: true as const };
  };

  const deleteSession = (id: string) => {
    const target = latestSnapshotRef.current.sessions.find((s) => s.id === id);
    if (!target) return;
    const targetDateKey = toLocalDateKey(target.date);
    commitSnapshot(
      (prev) => ({
        ...prev,
        sessions: prev.sessions.filter((s) => s.id !== id),
      }),
      {
        reconcile: true,
        affectedDateKeys: targetDateKey ? [targetDateKey] : [],
        suppressXPToast: true,
      },
    );
    notify(`Removed ${target.subject} session.`, {
      label: "Undo",
      handler: () => {
        commitSnapshot(
          (prev) => ({
            ...prev,
            sessions: prev.sessions.some((s) => s.id === target.id)
              ? prev.sessions
              : [target, ...prev.sessions],
          }),
          {
            reconcile: true,
            affectedDateKeys: targetDateKey ? [targetDateKey] : [],
            suppressXPToast: true,
          },
        );
      },
    });
  };

  const addTask = (raw: RawTaskInput) => {
    const result = validateTaskInput(raw);
    if (!result.valid) {
      return { ok: false as const, errors: result.errors };
    }
    commitSnapshot((prev) => ({
      ...prev,
      tasks: [result.task, ...prev.tasks],
    }));
    setTaskModalOpen(false);
    playSoftCommitTone(latestSnapshotRef.current.preferences.soundEffects);
    notify("Task added to your plan.");
    return { ok: true as const };
  };

  const deleteTask = (id: string) => {
    const target = latestSnapshotRef.current.tasks.find((t) => t.id === id);
    if (!target) return;
    // Historical study sessions linked to this task are intentionally preserved untouched.
    commitSnapshot((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((t) => t.id !== id),
    }));
    notify("Task removed.", {
      label: "Undo",
      handler: () => {
        commitSnapshot((prev) => ({
          ...prev,
          tasks: prev.tasks.some((t) => t.id === target.id)
            ? prev.tasks
            : [target, ...prev.tasks],
        }));
      },
    });
  };

  const addRevision = (raw: RawRevisionInput) => {
    const current = latestSnapshotRef.current;
    const canonical = resolveCatalogueLink(current.catalogue, {
      subject: raw.subject,
      topic: raw.topic,
      subjectId: raw.subjectId,
      chapterId: raw.chapterId,
      topicId: raw.topicId,
    });
    const existing = findMatchingRevision(
      current.revisions ?? [],
      canonical.subject,
      canonical.topic,
      canonical.topicId,
    );
    if (existing) {
      return {
        ok: false as const,
        errors: {
          topic: `"${existing.topic}" is already scheduled in your revision queue.`,
        },
      };
    }
    const res = validateRevisionInput({
      ...raw,
      subject: canonical.subject,
      topic: canonical.topic,
      subjectId: canonical.subjectId,
      chapterId: canonical.chapterId,
      topicId: canonical.topicId,
    });
    if (!res.valid) return { ok: false as const, errors: res.errors };
    commitSnapshot((prev) => ({
      ...prev,
      revisions: [res.item, ...(prev.revisions ?? [])],
    }));
    playSoftCommitTone(latestSnapshotRef.current.preferences.soundEffects);
    notify(`Scheduled ${res.item.subject} revision.`);
    return { ok: true as const };
  };

  const completeRevision = (id: string, confidence: number, logSessionMinutes?: number) => {
    const target = (latestSnapshotRef.current.revisions ?? []).find((r) => r.id === id);
    if (!target) return;
    const safeConfidence = Math.max(1, Math.min(5, Math.round(confidence)));
    const { nextIntervalDays, nextReviewDate } = computeNextRevisionSchedule(
      target.intervalDays,
      safeConfidence,
    );
    const today = todayKey();
    const reviewedAt = Date.now();
    const current = latestSnapshotRef.current;
    const canonical = resolveCatalogueLink(current.catalogue, {
      subject: target.subject,
      topic: target.topic,
      subjectId: target.subjectId,
      chapterId: target.chapterId,
      topicId: target.topicId,
    });
    const reviewEvent: RevisionReview = {
      id: makeCatalogueId("revision-review"),
      revisionId: target.id,
      subject: canonical.subject,
      topic: canonical.topic,
      ...(canonical.subjectId ? { subjectId: canonical.subjectId } : {}),
      ...(canonical.chapterId ? { chapterId: canonical.chapterId } : {}),
      ...(canonical.topicId ? { topicId: canonical.topicId } : {}),
      reviewDate: today,
      reviewedAt,
      confidence: safeConfidence,
      previousConfidence: target.confidence,
      intervalDays: nextIntervalDays,
      nextReviewDate,
      sample: target.sample,
    };

    commitSnapshot(
      (prev) => {
        let nextSessions = prev.sessions;
        if (logSessionMinutes && logSessionMinutes >= 1) {
          const res = validateSessionInput({
            subject: canonical.subject,
            topic: canonical.topic,
            subjectId: canonical.subjectId,
            chapterId: canonical.chapterId,
            topicId: canonical.topicId,
            origin: "manual",
            minutes: logSessionMinutes,
            confidence: safeConfidence,
            mode: "Revision",
            date: today,
          });
          if (res.valid) nextSessions = [res.session, ...prev.sessions];
        }
        return {
          ...prev,
          sessions: nextSessions,
          revisionReviews: [...(prev.revisionReviews ?? []), reviewEvent],
          revisions: (prev.revisions ?? []).map((r) =>
            r.id === id
              ? {
                  ...r,
                  previousConfidence: r.confidence,
                  confidence: safeConfidence,
                  intervalDays: nextIntervalDays,
                  nextReviewDate,
                  reviewCount: r.reviewCount + 1,
                  lastReviewedDate: today,
                  sample: r.sample,
                }
              : r,
          ),
        };
      },
      { reconcile: true, affectedDateKeys: [today] },
    );
    playSoftCommitTone(latestSnapshotRef.current.preferences.soundEffects);
    notify(`Next review scheduled in ${nextIntervalDays} day${nextIntervalDays === 1 ? "" : "s"}.`);
  };

  const deleteRevision = (id: string) => {
    const target = (latestSnapshotRef.current.revisions ?? []).find((r) => r.id === id);
    if (!target) return;
    commitSnapshot((prev) => ({
      ...prev,
      revisions: (prev.revisions ?? []).filter((r) => r.id !== id),
    }));
    notify("Revision topic removed.", {
      label: "Undo",
      handler: () => {
        commitSnapshot((prev) => ({
          ...prev,
          revisions: (prev.revisions ?? []).some((r) => r.id === target.id)
            ? prev.revisions ?? []
            : [target, ...(prev.revisions ?? [])],
        }));
      },
    });
  };

  const addFlashcard = (raw: RawFlashcardInput) => {
    const canonical = resolveCatalogueLink(latestSnapshotRef.current.catalogue, {
      subject: raw.subject,
      topic: "",
      subjectId: raw.subjectId,
      chapterId: raw.chapterId,
      topicId: raw.topicId,
    });
    const res = validateFlashcardInput({
      ...raw,
      subject: canonical.subject,
      subjectId: canonical.subjectId,
      chapterId: canonical.chapterId,
      topicId: canonical.topicId,
    });
    if (!res.valid) return { ok: false as const, errors: res.errors };
    commitSnapshot((prev) => ({
      ...prev,
      flashcards: [res.card, ...(prev.flashcards ?? [])],
    }));
    playSoftCommitTone(latestSnapshotRef.current.preferences.soundEffects);
    notify("Flashcard added.");
    return { ok: true as const };
  };

  const reviewFlashcard = (id: string, remembered: boolean) => {
    const today = todayKey();
    const { newlyUnlocked } = commitSnapshot(
      (prev) => ({
        ...prev,
        flashcards: (prev.flashcards ?? []).map((card) => {
          if (card.id !== id) return card;
          const nextConfidence = remembered ? Math.min(5, card.confidence + 1) : Math.max(1, card.confidence - 1);
          const daysAhead = remembered ? (nextConfidence >= 4 ? 4 : 2) : 0;
          return {
            ...card,
            confidence: nextConfidence,
            reviewCount: card.reviewCount + 1,
            nextReviewDate: addDaysToKey(today, daysAhead),
            lastReviewResult: remembered ? "remembered" : "again",
            sample: card.sample,
          };
        }),
      }),
      {
        reconcile: true,
        xpEvents: [{ type: "flashcard-review", cardId: id, dateKey: today }],
      },
    );
    if (newlyUnlocked.length > 0) {
      playSoftCommitTone(latestSnapshotRef.current.preferences.soundEffects);

    }
  };

  const deleteFlashcard = (id: string) => {
    const target = (latestSnapshotRef.current.flashcards ?? []).find((c) => c.id === id);
    if (!target) return;
    commitSnapshot((prev) => ({
      ...prev,
      flashcards: (prev.flashcards ?? []).filter((c) => c.id !== id),
    }));
    notify("Flashcard removed.", {
      label: "Undo",
      handler: () => {
        commitSnapshot((prev) => ({
          ...prev,
          flashcards: (prev.flashcards ?? []).some((c) => c.id === target.id)
            ? prev.flashcards ?? []
            : [target, ...(prev.flashcards ?? [])],
        }));
      },
    });
  };

  // Wall-clock persistent tracker controls
  const startTracker = () => {
    const now = Date.now();
    commitSnapshot((prev) => {
      const cur = prev.timers ?? createDefaultTimers();
      if (cur.tracker.running) return prev;
      return {
        ...prev,
        timers: {
          ...cur,
          tracker: {
            ...cur.tracker,
            running: true,
            startedAtMs: now,
            sessionStartedAtMs: cur.tracker.sessionStartedAtMs ?? now,
          },
        },
      };
    });
    notify("Study tracker running.");
  };

  const pauseTracker = () => {
    const now = Date.now();
    commitSnapshot((prev) => {
      const cur = prev.timers ?? createDefaultTimers();
      if (!cur.tracker.running) return prev;
      const delta = cur.tracker.startedAtMs ? Math.max(0, now - cur.tracker.startedAtMs) : 0;
      return {
        ...prev,
        timers: {
          ...cur,
          tracker: {
            ...cur.tracker,
            running: false,
            startedAtMs: null,
            accumulatedMs: cur.tracker.accumulatedMs + delta,
          },
        },
      };
    });
  };

  const resetTracker = () => {
    commitSnapshot((prev) => {
      const cur = prev.timers ?? createDefaultTimers();
      return {
        ...prev,
        timers: {
          ...cur,
          tracker: {
            ...cur.tracker,
            running: false,
            startedAtMs: null,
            sessionStartedAtMs: null,
            accumulatedMs: 0,
          },
        },
      };
    });
    notify("Tracker reset.");
  };

  const finishTrackerAndSave = (): boolean => {
    const now = Date.now();
    const currentTracker = (latestSnapshotRef.current.timers ?? createDefaultTimers()).tracker;
    const elapsedMs = currentTracker.accumulatedMs + (
      currentTracker.running && currentTracker.startedAtMs
        ? Math.max(0, now - currentTracker.startedAtMs)
        : 0
    );
    const elapsedSeconds = Math.floor(elapsedMs / 1000);
    if (elapsedSeconds < 60) {
      pauseTracker();
      notify("Sessions shorter than 1 minute are not saved.");
      return false;
    }

    const canonical = resolveCatalogueLink(latestSnapshotRef.current.catalogue, {
      subject: currentTracker.subject,
      topic: currentTracker.topic.trim() || `${currentTracker.mode} session`,
      subjectId: currentTracker.subjectId,
      chapterId: currentTracker.chapterId,
      topicId: currentTracker.topicId,
    });
    const loggedMinutes = Math.max(1, Math.round(elapsedSeconds / 60));
    const res = validateSessionInput({
      subject: canonical.subject,
      topic: canonical.topic,
      subjectId: canonical.subjectId,
      chapterId: canonical.chapterId,
      topicId: canonical.topicId,
      origin: "timer",
      startedAt: currentTracker.sessionStartedAtMs ?? now - elapsedMs,
      endedAt: now,
      minutes: loggedMinutes,
      confidence: currentTracker.confidence,
      mode: currentTracker.mode,
      date: todayKey(),
    });
    if (!res.valid) return false;

    const { next } = commitSnapshot(
      (prev) => {
        const cur = prev.timers ?? createDefaultTimers();
        return {
          ...prev,
          sessions: [res.session, ...prev.sessions],
          timers: {
            ...cur,
            tracker: {
              ...cur.tracker,
              running: false,
              startedAtMs: null,
              sessionStartedAtMs: null,
              accumulatedMs: 0,
            },
          },
        };
      },
      { reconcile: true, affectedDateKeys: [toLocalDateKey(res.session.date)] },
    );

    playSoftCommitTone(next.preferences.soundEffects);
    const alreadyInRevision = Boolean(
      findMatchingRevision(next.revisions ?? [], res.session.subject, res.session.topic, res.session.topicId),
    );
    if (res.session.confidence <= 2 && !alreadyInRevision) {
      notify(`Saved ${loggedMinutes}m ${res.session.subject} session.`, {
        action: {
          label: "Add to revision for tomorrow",
          handler: () =>
            scheduleRevisionForTomorrow(
              res.session.subject,
              res.session.topic,
              res.session.confidence,
              {
                subjectId: res.session.subjectId,
                chapterId: res.session.chapterId,
                topicId: res.session.topicId,
              },
            ),
        },
      });
    } else {
      notify(`Saved ${loggedMinutes}m ${res.session.subject} session.`);
    }
    return true;
  };

  const updateTrackerMeta = (
    patch: Partial<Pick<TrackerTimerState, "subject" | "subjectId" | "chapterId" | "topicId" | "mode" | "topic" | "confidence">>,
  ) => {
    commitSnapshot((prev) => {
      const cur = prev.timers ?? createDefaultTimers();
      const merged = { ...cur.tracker, ...patch };
      const touchesSelection =
        patch.subject !== undefined ||
        patch.subjectId !== undefined ||
        patch.chapterId !== undefined ||
        patch.topicId !== undefined ||
        patch.topic !== undefined;
      if (!touchesSelection) {
        return { ...prev, timers: { ...cur, tracker: merged } };
      }
      const canonical = resolveCatalogueLink(prev.catalogue, {
        subject: merged.subject,
        topic: merged.topic,
        subjectId: merged.subjectId,
        chapterId: merged.chapterId,
        topicId: merged.topicId,
      });
      return {
        ...prev,
        timers: {
          ...cur,
          tracker: {
            ...merged,
            subject: canonical.subject,
            ...(canonical.subjectId ? { subjectId: canonical.subjectId } : {}),
            chapterId: canonical.chapterId,
            topicId: canonical.topicId,
            topic: canonical.topic,
          },
        },
      };
    });
  };

  // Wall-clock persistent Focus timer controls
  const toggleFocusTimer = () => {
    const now = Date.now();
    commitSnapshot((prev) => {
      const cur = prev.timers ?? createDefaultTimers();
      const f = cur.focus;
      if (f.running) {
        const remaining = f.endAtMs ? Math.max(0, f.endAtMs - now) : f.remainingMs;
        return {
          ...prev,
          timers: {
            ...cur,
            focus: { ...f, running: false, endAtMs: null, remainingMs: remaining },
          },
        };
      }
      const startingFresh = f.remainingMs === 0;
      const baseMs =
        f.remainingMs > 0 ? f.remainingMs : getFocusIntervalMs(f.interval, f.focusMinutes);
      focusNotifiedEndRef.current = null;
      return {
        ...prev,
        timers: {
          ...cur,
          focus: {
            ...f,
            running: true,
            remainingMs: baseMs,
            endAtMs: now + baseMs,
            cycleLogged: startingFresh ? false : f.cycleLogged,
          },
        },
      };
    });
  };

  const resetFocusTimer = () => {
    commitSnapshot((prev) => {
      const cur = prev.timers ?? createDefaultTimers();
      const f = cur.focus;
      return {
        ...prev,
        timers: {
          ...cur,
          focus: {
            ...f,
            running: false,
            endAtMs: null,
            remainingMs: getFocusIntervalMs(f.interval, f.focusMinutes),
            cycleLogged: false,
          },
        },
      };
    });
  };

  const switchFocusInterval = (interval: FocusInterval) => {
    commitSnapshot((prev) => {
      const cur = prev.timers ?? createDefaultTimers();
      return {
        ...prev,
        timers: {
          ...cur,
          focus: {
            ...cur.focus,
            interval,
            running: false,
            endAtMs: null,
            remainingMs: getFocusIntervalMs(interval, cur.focus.focusMinutes),
            cycleLogged: false,
          },
        },
      };
    });
  };

  const setFocusDuration = (minutes: number) => {
    const safeMin = Math.max(5, Math.min(120, Math.round(minutes)));
    commitSnapshot((prev) => {
      const cur = prev.timers ?? createDefaultTimers();
      return {
        ...prev,
        timers: {
          ...cur,
          focus: {
            ...cur.focus,
            focusMinutes: safeMin,
            running: cur.focus.interval === "Focus" ? false : cur.focus.running,
            endAtMs: cur.focus.interval === "Focus" ? null : cur.focus.endAtMs,
            remainingMs:
              cur.focus.interval === "Focus" ? safeMin * 60 * 1000 : cur.focus.remainingMs,
            cycleLogged: cur.focus.interval === "Focus" ? false : cur.focus.cycleLogged,
          },
        },
      };
    });
  };

  const setFocusSelection = (selection: { subject: string; subjectId?: string; chapterId?: string | null; topicId?: string | null; topic?: string }) => {
    commitSnapshot((prev) => {
      const cur = prev.timers ?? createDefaultTimers();
      const canonical = resolveCatalogueLink(prev.catalogue, {
        subject: selection.subject,
        topic: selection.topic ?? "",
        subjectId: selection.subjectId,
        chapterId: selection.chapterId,
        topicId: selection.topicId,
      });
      return {
        ...prev,
        timers: {
          ...cur,
          focus: {
            ...cur.focus,
            subject: canonical.subject,
            ...(canonical.subjectId ? { subjectId: canonical.subjectId } : {}),
            chapterId: canonical.chapterId,
            topicId: canonical.topicId,
            topic: canonical.topic,
          },
        },
      };
    });
  };

  const setFocusSubject = (subject: string) => {
    const catalogue = latestSnapshotRef.current.catalogue;
    const subjectRecord = catalogue.subjects.find((item) => item.status === "active" && item.name === subject);
    const chapter = catalogue.chapters.filter((item) => item.subjectId === subjectRecord?.id && item.status === "active").sort((a, b) => a.order - b.order)[0];
    const topic = catalogue.topics.filter((item) => item.chapterId === chapter?.id && item.status === "active").sort((a, b) => a.order - b.order)[0];
    setFocusSelection({ subject, subjectId: subjectRecord?.id, chapterId: chapter?.id ?? null, topicId: topic?.id ?? null, topic: topic?.name ?? "" });
  };

  const updatePreferences = (patch: Partial<WorkspacePreferences>) => {
    commitSnapshot((prev) => {
      const nextPreferences = { ...prev.preferences, ...patch };
      const dailyGoalHistory = { ...(prev.dailyGoalHistory ?? {}) };
      const dailySessionGoalHistory = { ...(prev.dailySessionGoalHistory ?? {}) };
      if (patch.dailyGoal !== undefined) dailyGoalHistory[todayKey()] = nextPreferences.dailyGoal;
      if (patch.dailySessionGoal !== undefined) dailySessionGoalHistory[todayKey()] = nextPreferences.dailySessionGoal;
      return { ...prev, preferences: nextPreferences, dailyGoalHistory, dailySessionGoalHistory };
    }, { reconcile: true });
  };

  const setTopicNote = (key: string, value: string) => {
    commitSnapshot(
      (prev) => ({
        ...prev,
        notes: { ...prev.notes, [key]: value },
      }),
      {
        xpEvents: [{ type: "notebook-save", noteKey: key, dateKey: todayKey() }],
      },
    );
  };

  const addCatalogueSubject = (rawName: string): string | null => {
    const name = rawName.trim();
    const current = latestSnapshotRef.current.catalogue;
    if (!name || name.length > 80 || current.subjects.some((item) => item.status === "active" && item.name.toLocaleLowerCase() === name.toLocaleLowerCase())) return null;
    const subject: StudySubject = { id: makeCatalogueId("subject"), name, status: "active", createdAt: Date.now() };
    commitSnapshot((prev) => ({ ...prev, catalogue: { ...prev.catalogue, subjects: [...prev.catalogue.subjects, subject] } }));
    notify(`Added ${name} to Study Space.`);
    return subject.id;
  };

  const renameCatalogueSubject = (id: string, rawName: string): boolean => {
    const name = rawName.trim();
    const current = latestSnapshotRef.current;
    const target = current.catalogue.subjects.find((item) => item.id === id);
    if (!target || !name || name.length > 80 || current.catalogue.subjects.some((item) => item.id !== id && item.status === "active" && item.name.toLocaleLowerCase() === name.toLocaleLowerCase())) return false;
    const oldName = target.name;
    commitSnapshot((prev) => {
      const notes = { ...prev.notes };
      for (const [key, value] of Object.entries(prev.notes)) {
        if (key.startsWith(`${oldName}::`)) notes[`${name}${key.slice(oldName.length)}`] = value;
      }
      return {
        ...prev,
        catalogue: { ...prev.catalogue, subjects: prev.catalogue.subjects.map((item) => item.id === id ? { ...item, name } : item) },
        sessions: prev.sessions.map((item) => item.subjectId === id || item.subject === oldName ? { ...item, subject: name, subjectId: id } : item),
        tasks: prev.tasks.map((item) => item.subject === oldName ? { ...item, subject: name } : item),
        revisions: (prev.revisions ?? []).map((item) => item.subjectId === id || item.subject === oldName ? { ...item, subject: name, subjectId: id } : item),
        revisionReviews: (prev.revisionReviews ?? []).map((item) => item.subjectId === id || item.subject === oldName ? { ...item, subject: name, subjectId: id } : item),
        flashcards: (prev.flashcards ?? []).map((item) => item.subjectId === id || item.subject === oldName ? { ...item, subject: name, subjectId: id } : item),
        timers: prev.timers ? {
          ...prev.timers,
          tracker: prev.timers.tracker.subjectId === id || prev.timers.tracker.subject === oldName ? { ...prev.timers.tracker, subject: name, subjectId: id } : prev.timers.tracker,
          focus: prev.timers.focus.subjectId === id || prev.timers.focus.subject === oldName ? { ...prev.timers.focus, subject: name, subjectId: id } : prev.timers.focus,
        } : prev.timers,
        notes,
      };
    });
    notify(`Renamed subject to ${name}.`);
    return true;
  };

  const archiveCatalogueSubject = (id: string) => {
    const subject = latestSnapshotRef.current.catalogue.subjects.find((item) => item.id === id);
    if (!subject) return;
    commitSnapshot((prev) => {
      const chapterIds = new Set(prev.catalogue.chapters.filter((item) => item.subjectId === id).map((item) => item.id));
      return {
        ...prev,
        catalogue: {
          ...prev.catalogue,
          subjects: prev.catalogue.subjects.map((item) => item.id === id ? { ...item, status: "archived" } : item),
          chapters: prev.catalogue.chapters.map((item) => chapterIds.has(item.id) ? { ...item, status: "archived" } : item),
          topics: prev.catalogue.topics.map((item) => item.subjectId === id ? { ...item, status: "archived" } : item),
        },
      };
    });
    notify(`Archived ${subject.name}. Its study history is preserved.`);
  };

  const addCatalogueNote = (
    subjectId: string,
    rawName: string,
  ): { ok: true; chapterId: string; topicId: string; name: string } | { ok: false; error: string } => {
    const name = rawName.trim().replace(/\s+/g, " ");
    const current = latestSnapshotRef.current.catalogue;
    const subject = current.subjects.find((item) => item.id === subjectId && item.status === "active");
    if (!subject) return { ok: false, error: "Could not find this subject." };
    if (!name) return { ok: false, error: "Enter a note title." };
    if (name.length > 100) return { ok: false, error: "Keep the note title under 100 characters." };
    if (
      current.chapters.some(
        (item) =>
          item.subjectId === subjectId &&
          item.status === "active" &&
          item.name.toLocaleLowerCase() === name.toLocaleLowerCase(),
      )
    ) {
      return { ok: false, error: `A chapter named "${name}" already exists in ${subject.name}.` };
    }
    const now = Date.now();
    const chapterId = makeCatalogueId("chapter");
    const topicId = makeCatalogueId("topic");
    const order = current.chapters.filter((item) => item.subjectId === subjectId).length;
    const chapter: StudyChapter = {
      id: chapterId,
      subjectId,
      name,
      status: "active",
      order,
      createdAt: now,
    };
    const topic: StudyTopic = {
      id: topicId,
      subjectId,
      chapterId,
      name,
      status: "active",
      order: 0,
      createdAt: now,
    };
    const noteKey = `topic:${topicId}`;
    const initialNote = createInitialNotebookPayload(name);
    commitSnapshot((prev) => ({
      ...prev,
      catalogue: {
        ...prev.catalogue,
        chapters: [...prev.catalogue.chapters, chapter],
        topics: [...prev.catalogue.topics, topic],
      },
      notes: {
        ...prev.notes,
        [noteKey]: initialNote,
      },
    }));
    notify(`Created "${name}" in ${subject.name}.`);
    return { ok: true, chapterId, topicId, name };
  };

  const addCatalogueChapter = (subjectId: string, rawName: string): string | null => {
    const name = rawName.trim();
    const current = latestSnapshotRef.current.catalogue;
    const subject = current.subjects.find((item) => item.id === subjectId && item.status === "active");
    if (!subject || !name || name.length > 100 || current.chapters.some((item) => item.subjectId === subjectId && item.status === "active" && item.name.toLocaleLowerCase() === name.toLocaleLowerCase())) return null;
    const chapter: StudyChapter = { id: makeCatalogueId("chapter"), subjectId, name, status: "active", order: current.chapters.filter((item) => item.subjectId === subjectId).length, createdAt: Date.now() };
    commitSnapshot((prev) => ({ ...prev, catalogue: { ...prev.catalogue, chapters: [...prev.catalogue.chapters, chapter] } }));
    notify(`Added chapter: ${name}.`);
    return chapter.id;
  };

  const renameCatalogueChapter = (id: string, rawName: string): boolean => {
    const name = rawName.trim().replace(/\s+/g, " ");
    const current = latestSnapshotRef.current.catalogue;
    const target = current.chapters.find((item) => item.id === id);
    if (!target || !name || name.length > 100 || current.chapters.some((item) => item.id !== id && item.subjectId === target.subjectId && item.status === "active" && item.name.toLocaleLowerCase() === name.toLocaleLowerCase())) return false;
    const subject = current.subjects.find((item) => item.id === target.subjectId);
    const oldName = target.name;
    // Keep the linked primary topic in sync when it represented this chapter (1:1 note model)
    // without disturbing legacy custom-named subtopics.
    const chapterActiveTopics = current.topics.filter(
      (item) => item.chapterId === id && item.status === "active",
    );
    const matchingPrimaryTopic = chapterActiveTopics.find(
      (item) => item.name.toLocaleLowerCase() === oldName.toLocaleLowerCase(),
    );
    const canSyncPrimaryTopic =
      matchingPrimaryTopic &&
      !chapterActiveTopics.some(
        (item) =>
          item.id !== matchingPrimaryTopic.id &&
          item.name.toLocaleLowerCase() === name.toLocaleLowerCase(),
      );
    const syncedTopicId = canSyncPrimaryTopic ? matchingPrimaryTopic.id : null;

    commitSnapshot((prev) => {
      const notes = { ...prev.notes };
      if (subject) {
        const oldKey = `${subject.name}::${oldName}`;
        const newKey = `${subject.name}::${name}`;
        if (notes[oldKey] !== undefined) {
          const updated = renameNotebookPageTitleIfMatching(notes[oldKey], oldName, name);
          notes[newKey] = updated ?? notes[oldKey];
        }
      }
      if (syncedTopicId && notes[`topic:${syncedTopicId}`] !== undefined) {
        const updated = renameNotebookPageTitleIfMatching(
          notes[`topic:${syncedTopicId}`],
          matchingPrimaryTopic!.name,
          name,
        );
        if (updated !== undefined) notes[`topic:${syncedTopicId}`] = updated;
      }
      return {
        ...prev,
        catalogue: {
          ...prev.catalogue,
          chapters: prev.catalogue.chapters.map((item) => item.id === id ? { ...item, name } : item),
          topics: syncedTopicId
            ? prev.catalogue.topics.map((item) => item.id === syncedTopicId ? { ...item, name } : item)
            : prev.catalogue.topics,
        },
        sessions: syncedTopicId
          ? prev.sessions.map((item) => item.topicId === syncedTopicId ? { ...item, topic: name } : item)
          : prev.sessions,
        revisions: syncedTopicId
          ? (prev.revisions ?? []).map((item) => item.topicId === syncedTopicId ? { ...item, topic: name } : item)
          : prev.revisions,
        revisionReviews: syncedTopicId
          ? (prev.revisionReviews ?? []).map((item) => item.topicId === syncedTopicId ? { ...item, topic: name } : item)
          : prev.revisionReviews,
        timers: syncedTopicId && prev.timers ? {
          ...prev.timers,
          tracker: prev.timers.tracker.topicId === syncedTopicId ? { ...prev.timers.tracker, topic: name } : prev.timers.tracker,
          focus: prev.timers.focus.topicId === syncedTopicId ? { ...prev.timers.focus, topic: name } : prev.timers.focus,
        } : prev.timers,
        notes,
      };
    });
    notify(`Renamed chapter to ${name}.`);
    return true;
  };

  const archiveCatalogueChapter = (id: string) => {
    const target = latestSnapshotRef.current.catalogue.chapters.find((item) => item.id === id);
    if (!target) return;
    commitSnapshot((prev) => ({
      ...prev,
      catalogue: {
        ...prev.catalogue,
        chapters: prev.catalogue.chapters.map((item) => item.id === id ? { ...item, status: "archived" } : item),
        topics: prev.catalogue.topics.map((item) => item.chapterId === id ? { ...item, status: "archived" } : item),
      },
    }));
    notify("Chapter archived. Linked sessions and notes remain intact.");
  };

  const addCatalogueTopic = (chapterId: string, rawName: string): string | null => {
    const name = rawName.trim().replace(/\s+/g, " ");
    const current = latestSnapshotRef.current.catalogue;
    const chapter = current.chapters.find((item) => item.id === chapterId && item.status === "active");
    if (!chapter || !name || name.length > 120) return null;
    const existing = current.topics.find(
      (item) =>
        item.chapterId === chapterId &&
        item.status === "active" &&
        item.name.toLocaleLowerCase() === name.toLocaleLowerCase(),
    );
    if (existing) return existing.id;
    const topic = { id: makeCatalogueId("topic"), subjectId: chapter.subjectId, chapterId, name, status: "active" as const, order: current.topics.filter((item) => item.chapterId === chapterId).length, createdAt: Date.now() };
    commitSnapshot((prev) => ({ ...prev, catalogue: { ...prev.catalogue, topics: [...prev.catalogue.topics, topic] } }));
    notify(`Added topic: ${name}.`);
    return topic.id;
  };

  const renameCatalogueTopic = (id: string, rawName: string): boolean => {
    const name = rawName.trim().replace(/\s+/g, " ");
    const current = latestSnapshotRef.current.catalogue;
    const target = current.topics.find((item) => item.id === id);
    if (!target || !name || name.length > 120 || current.topics.some((item) => item.id !== id && item.chapterId === target.chapterId && item.status === "active" && item.name.toLocaleLowerCase() === name.toLocaleLowerCase())) return false;
    const parentChapter = current.chapters.find((item) => item.id === target.chapterId);
    const activeSiblings = current.topics.filter(
      (item) => item.chapterId === target.chapterId && item.status === "active",
    );
    const canSyncChapter = Boolean(
      parentChapter &&
      activeSiblings.length === 1 &&
      parentChapter.name.toLocaleLowerCase() === target.name.toLocaleLowerCase() &&
      name.length <= 100 &&
      !current.chapters.some(
        (item) =>
          item.id !== parentChapter.id &&
          item.subjectId === parentChapter.subjectId &&
          item.status === "active" &&
          item.name.toLocaleLowerCase() === name.toLocaleLowerCase(),
      ),
    );
    commitSnapshot((prev) => {
      const notes = { ...prev.notes };
      if (notes[`topic:${id}`] !== undefined) {
        const updated = renameNotebookPageTitleIfMatching(notes[`topic:${id}`], target.name, name);
        if (updated !== undefined) notes[`topic:${id}`] = updated;
      }
      return {
        ...prev,
        catalogue: {
          ...prev.catalogue,
          topics: prev.catalogue.topics.map((item) => item.id === id ? { ...item, name } : item),
          chapters: canSyncChapter && parentChapter
            ? prev.catalogue.chapters.map((item) => item.id === parentChapter.id ? { ...item, name } : item)
            : prev.catalogue.chapters,
        },
        sessions: prev.sessions.map((item) => item.topicId === id ? { ...item, topic: name } : item),
        revisions: (prev.revisions ?? []).map((item) => item.topicId === id ? { ...item, topic: name } : item),
        revisionReviews: (prev.revisionReviews ?? []).map((item) => item.topicId === id ? { ...item, topic: name } : item),
        timers: prev.timers ? {
          ...prev.timers,
          tracker: prev.timers.tracker.topicId === id ? { ...prev.timers.tracker, topic: name } : prev.timers.tracker,
          focus: prev.timers.focus.topicId === id ? { ...prev.timers.focus, topic: name } : prev.timers.focus,
        } : prev.timers,
        notes,
      };
    });
    notify(`Renamed topic to ${name}. Its linked history is preserved.`);
    return true;
  };

  const moveCatalogueTopic = (topicId: string, chapterId: string): boolean => {
    const current = latestSnapshotRef.current.catalogue;
    const topic = current.topics.find((item) => item.id === topicId);
    const chapter = current.chapters.find((item) => item.id === chapterId && item.status === "active");
    if (!topic || !chapter || topic.status !== "active") return false;
    const subject = current.subjects.find((item) => item.id === chapter.subjectId);
    if (!subject) return false;
    const order = current.topics.filter((item) => item.chapterId === chapterId).length;
    commitSnapshot((prev) => ({
      ...prev,
      catalogue: { ...prev.catalogue, topics: prev.catalogue.topics.map((item) => item.id === topicId ? { ...item, chapterId, subjectId: chapter.subjectId, order } : item) },
      sessions: prev.sessions.map((item) => item.topicId === topicId ? { ...item, subject: subject.name, subjectId: subject.id, chapterId } : item),
      revisions: (prev.revisions ?? []).map((item) => item.topicId === topicId ? { ...item, subject: subject.name, subjectId: subject.id, chapterId } : item),
      revisionReviews: (prev.revisionReviews ?? []).map((item) => item.topicId === topicId ? { ...item, subject: subject.name, subjectId: subject.id, chapterId } : item),
      flashcards: (prev.flashcards ?? []).map((item) => item.topicId === topicId ? { ...item, subject: subject.name, subjectId: subject.id, chapterId } : item),
      timers: prev.timers ? {
        ...prev.timers,
        tracker: prev.timers.tracker.topicId === topicId ? { ...prev.timers.tracker, subject: subject.name, subjectId: subject.id, chapterId } : prev.timers.tracker,
        focus: prev.timers.focus.topicId === topicId ? { ...prev.timers.focus, subject: subject.name, subjectId: subject.id, chapterId } : prev.timers.focus,
      } : prev.timers,
    }));
    notify(`Moved ${topic.name} without changing its identity.`);
    return true;
  };

  const archiveCatalogueTopic = (id: string) => {
    const target = latestSnapshotRef.current.catalogue.topics.find((item) => item.id === id);
    if (!target) return;
    commitSnapshot((prev) => ({
      ...prev,
      catalogue: { ...prev.catalogue, topics: prev.catalogue.topics.map((item) => item.id === id ? { ...item, status: "archived" } : item) },
    }));
    notify("Topic archived. Historical records remain linked.");
  };

  const clearSampleData = () => {
    commitSnapshot((prev) => ({
      ...prev,
      sessions: prev.sessions.filter((s) => !s.sample),
      tasks: prev.tasks.filter((t) => !t.sample),
      revisions: (prev.revisions ?? []).filter((r) => !r.sample),
      flashcards: (prev.flashcards ?? []).filter((f) => !f.sample),
      showSample: false,
    }));
    notify("Sample workspace records removed.");
  };

  const exportBackup = () => {
    const cur = latestSnapshotRef.current;
    const payload: WorkspaceSnapshot = {
      ...cur,
      sessions: cur.sessions.filter((s) => !s.sample),
      tasks: cur.tasks.filter((t) => !t.sample),
      revisions: (cur.revisions ?? []).filter((r) => !r.sample),
      flashcards: (cur.flashcards ?? []).filter((f) => !f.sample),
      showSample: false,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "studysprint-backup.json";
    link.click();
    URL.revokeObjectURL(url);
    notify("Backup downloaded.");
  };

  const importBackup = async (file: File) => {
    try {
      const parsed = JSON.parse(await file.text());
      const hadMigrated = Boolean(
        parsed &&
          typeof parsed === "object" &&
          parsed.progression &&
          typeof parsed.progression === "object" &&
          parsed.progression.migratedAt,
      );
      const normalized = normalizeWorkspacePayload(parsed);
      if (!normalized) {
        notify("That backup file is invalid or uses an unsupported format.");
        return;
      }
      commitSnapshot(() => normalized, { suppressXPToast: true });
      if (!hadMigrated && normalized.progression) {
        const totalXP = getLifetimeXP(normalized.progression);
        const migratedState = computeLevelFromXP(totalXP);
        if (migratedState.level > 1) {
          const initialState = computeLevelFromXP(0);
          setLevelUpQueue((cur) => [
            ...cur,
            {
              id: `mig_${Date.now()}`,
              previousLevel: 1,
              newLevel: migratedState.level,
              previousRank: initialState.rank,
              newRank: migratedState.rank,
              totalXP,
              xpDelta: totalXP,
              isMigrationSummary: true,
            },
          ]);
        }
      }
      notify(`Imported ${normalized.sessions.length} study sessions.`);
    } catch {
      notify("Could not read backup JSON file.");
    }
  };

  const openTaskModal = useCallback(() => setTaskModalOpen(true), []);
  const closeTaskModal = useCallback(() => setTaskModalOpen(false), []);
  const openCommandModal = useCallback(() => setCommandOpen(true), []);
  const closeCommandModal = useCallback(() => setCommandOpen(false), []);
  const dismissToast = useCallback(() => setToast(null), []);

  const hasAnyModalOpen = sessionModalOpen || taskModalOpen || commandOpen;

  const value: WorkspaceContextValue = {
    snapshot,
    addCatalogueSubject,
    renameCatalogueSubject,
    archiveCatalogueSubject,
    addCatalogueNote,
    addCatalogueChapter,
    renameCatalogueChapter,
    archiveCatalogueChapter,
    addCatalogueTopic,
    renameCatalogueTopic,
    moveCatalogueTopic,
    archiveCatalogueTopic,
    orderedSessions,
    dailyActivity,
    weeklyProgress,
    todayMinutes,
    streak,
    subjectSummaries,
    weakestSubject,
    confidenceTrends,
    weakRecentTopics,
    taskMetrics,
    achievements,
    xpLevel,
    todayXP,
    recentXPTransactions,
    xpToasts,
    pendingLevelUp: levelUpQueue[0] ?? null,
    dismissXPToast,
    dismissLevelUp,
    nextUsefulStep,
    recentActivity,
    alerts,
    revisions,
    revisionQueue,
    flashcards,
    tracker,
    trackerElapsedMs,
    focus,
    focusRemainingMs,
    sessionModalOpen,
    editingSession,
    prefilledSubject,
    prefilledMinutes,
    prefilledTopic,
    prefilledChapterId,
    prefilledTopicId,
    prefilledTaskId,
    prefilledTaskTitle,
    sessionSource,
    taskModalOpen,
    commandOpen,
    hasAnyModalOpen,
    toast,
    searchQuery,
    setSearchQuery,
    openNewSessionModal,
    openSessionForTask,
    openEditSessionModal,
    closeSessionModal,
    saveSession,
    deleteSession,
    openTaskModal,
    closeTaskModal,
    openCommandModal,
    closeCommandModal,
    addTask,
    toggleTask,
    deleteTask,
    addRevision,
    scheduleRevisionForTomorrow,
    completeRevision,
    deleteRevision,
    addFlashcard,
    reviewFlashcard,
    deleteFlashcard,
    startTracker,
    pauseTracker,
    resetTracker,
    finishTrackerAndSave,
    updateTrackerMeta,
    toggleFocusTimer,
    resetFocusTimer,
    switchFocusInterval,
    setFocusDuration,
    setFocusSubject,
    setFocusSelection,
    updatePreferences,
    setTopicNote,
    clearSampleData,
    exportBackup,
    importBackup,
    notify,
    dismissToast,
  };

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error("useWorkspace must be used inside WorkspaceProvider");
  return ctx;
}

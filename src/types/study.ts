export type StudyMode =
  | "Deep focus"
  | "Practice"
  | "Revision"
  | "Reading"
  | "Note making"
  | "Video lesson"
  | "Flashcards"
  | "Mock test"
  | "Homework"
  | "Research"
  | "Coding & projects"
  | "Group study"
  | "Other study";

export type TaskPriority = "High" | "Medium" | "Low";

export type CatalogueEntityStatus = "active" | "archived";
export interface StudySubject { id: string; name: string; status: CatalogueEntityStatus; createdAt: number; }
export interface StudyChapter { id: string; subjectId: string; name: string; status: CatalogueEntityStatus; order: number; createdAt: number; }
export interface StudyTopic { id: string; subjectId: string; chapterId: string; name: string; status: CatalogueEntityStatus; order: number; createdAt: number; }
export interface StudyCatalogue { subjects: StudySubject[]; chapters: StudyChapter[]; topics: StudyTopic[]; }
export type SessionOrigin = "manual" | "timer" | "focus";

export interface StudySession {
  id: string;
  subject: string;
  topic: string;
  subjectId?: string;
  chapterId?: string | null;
  topicId?: string | null;
  origin?: SessionOrigin;
  startedAt?: number;
  endedAt?: number;
  minutes: number;
  confidence: number;
  mode: StudyMode;
  /** ISO string or YYYY-MM-DD local study date */
  date: string;
  /** Creation / edit timestamp in ms for deterministic same-day sorting */
  createdAt?: number;
  /** Optional link to a planned StudyTask */
  taskId?: string;
  /** Preserved task title snapshot so history remains descriptive if task is deleted */
  taskTitle?: string;
  sample?: boolean;
}

export interface StudyTask {
  id: string;
  title: string;
  subject: string;
  due: string;
  priority: TaskPriority;
  done: boolean;
  /** Optional planned duration in minutes */
  estimatedMinutes?: number;
  /** Timestamp when the task was marked completed */
  completedAt?: number;
  sample?: boolean;
}

export interface RevisionItem {
  id: string;
  subject: string;
  topic: string;
  subjectId?: string;
  chapterId?: string | null;
  topicId?: string | null;
  /** YYYY-MM-DD local date when next review is scheduled */
  nextReviewDate: string;
  /** Current fixed interval in days (1 -> 3 -> 7 -> 14 -> 30) */
  intervalDays: number;
  /** Last confidence rating 1-5 */
  confidence: number;
  /** Confidence rating recorded immediately prior to the latest review */
  previousConfidence?: number;
  reviewCount: number;
  lastReviewedDate: string | null;
  sample?: boolean;
}

export interface RevisionReview {
  id: string;
  revisionId: string;
  subject: string;
  topic: string;
  subjectId?: string;
  chapterId?: string | null;
  topicId?: string | null;
  /** YYYY-MM-DD local date on which the recall event was completed. */
  reviewDate: string;
  /** Exact completion timestamp, in milliseconds since epoch. */
  reviewedAt: number;
  confidence: number;
  previousConfidence: number;
  intervalDays: number;
  nextReviewDate: string;
  sample?: boolean;
}

export type FlashcardReviewResult = "remembered" | "again";

export interface FlashcardItem {
  id: string;
  subject: string;
  subjectId?: string;
  chapterId?: string | null;
  topicId?: string | null;
  front: string;
  back: string;
  confidence: number;
  reviewCount: number;
  nextReviewDate: string;
  /** Outcome of the latest flashcard review interaction */
  lastReviewResult?: FlashcardReviewResult;
  sample?: boolean;
}

export type AchievementId =
  | "first-footprint" | "settling-in" | "finding-your-pace" | "the-century"
  | "three-day-thread" | "five-day-flow" | "wider-week" | "monthly-rhythm"
  | "first-discovery" | "subject-explorer" | "full-spectrum" | "second-look"
  | "first-commitment" | "plan-into-practice" | "the-organiser" | "complete-the-cycle"
  | "first-retrieval" | "memory-builder" | "recall-specialist" | "knowledge-keeper"
  | "first-block" | "three-day-rhythm" | "recall-in-use" | "thirty-day-rhythm"
  | "hour-power" | "time-to-climb" | "endurance-assurance" | "unbroken-month";

export interface AchievementUnlockRecord {
  unlockedAt: string;
}

export type AchievementUnlockMap = Partial<Record<AchievementId, AchievementUnlockRecord>>;

export interface EvaluatedAchievement {
  id: AchievementId;
  title: string;
  description: string;
  rule: string;
  earned: boolean;
  unlockedAt: string | null;
  current: number;
  target: number;
  unit: string;
  category?: string;
  rarity?: "Common" | "Uncommon" | "Rare" | "Epic" | "Legendary" | "Mythic" | "Secret";
}

export interface TrackerTimerState {
  running: boolean;
  startedAtMs: number | null;
  accumulatedMs: number;
  sessionStartedAtMs?: number | null;
  subject: string;
  subjectId?: string;
  chapterId?: string | null;
  topicId?: string | null;
  mode: StudyMode;
  topic: string;
  confidence: number;
}

export type FocusInterval = "Focus" | "Short break" | "Long break";

export interface FocusTimerState {
  interval: FocusInterval;
  focusMinutes: number;
  running: boolean;
  endAtMs: number | null;
  remainingMs: number;
  subject: string;
  subjectId?: string;
  chapterId?: string | null;
  topicId?: string | null;
  topic?: string;
  /** True once a completed focus interval has already been saved to Study Log */
  cycleLogged?: boolean;
}

export interface PersistedTimers {
  tracker: TrackerTimerState;
  focus: FocusTimerState;
}

export interface WorkspacePreferences {
  weeklyGoal: number;
  dailyGoal: number;
  dailySessionGoal: number;
  dark: boolean;
  examDate: string;
  reducedMotion: boolean;
  reducedTransparency: boolean;
  soundEffects: boolean;
}

export type XPSourceType =
  | "study-time"
  | "revision"
  | "flashcard"
  | "task"
  | "notebook"
  | "daily-target"
  | "achievement"
  | "adjustment";

export interface XPTransaction {
  id: string;
  sourceKey: string;
  sourceType: XPSourceType;
  description: string;
  amount: number;
  /** YYYY-MM-DD local date this XP belongs to */
  dateKey: string;
  createdAt: number;
}

export interface XPDailyGoalSnapshot {
  sessionGoal: number;
  timeGoalMinutes: number;
}

export interface XPProgression {
  schemaVersion: 1;
  migratedAt?: number;
  transactions: XPTransaction[];
  dailyGoalSnapshots: Record<string, XPDailyGoalSnapshot>;
}

export type RankId =
  | "initiate"
  | "apprentice"
  | "scholar"
  | "specialist"
  | "adept"
  | "virtuoso"
  | "master"
  | "grandmaster"
  | "sage";

export interface RankDefinition {
  id: RankId;
  label: string;
  minLevel: number;
  maxLevel: number | null;
  description: string;
  accent: string;
}

export interface XPLevelState {
  totalXP: number;
  level: number;
  xpIntoLevel: number;
  nextLevelXP: number;
  xpRemaining: number;
  progressPercent: number;
  currentLevelStartXP: number;
  nextLevelTotalXP: number;
  rank: RankDefinition;
  nextRank: {
    rank: RankDefinition;
    levelsRemaining: number;
    xpRequired: number;
    xpRemaining: number;
  } | null;
}

export interface XPDailyBreakdown {
  dateKey: string;
  studyTime: number;
  revision: number;
  flashcard: number;
  task: number;
  notebook: number;
  dailyTarget: number;
  achievement: number;
  standardTotal: number;
  total: number;
}

export interface XPRewardNotification {
  id: string;
  amount: number;
  title: string;
  subtitle: string;
  createdAt: number;
}

export interface LevelUpEvent {
  id: string;
  previousLevel: number;
  newLevel: number;
  previousRank: RankDefinition;
  newRank: RankDefinition;
  totalXP: number;
  xpDelta: number;
  isMigrationSummary: boolean;
}

export interface WorkspaceSnapshot {
  version: 2;
  catalogue: StudyCatalogue;
  sessions: StudySession[];
  tasks: StudyTask[];
  notes: Record<string, string>;
  revisions?: RevisionItem[];
  /** Immutable review events; deleting a schedule item does not erase its review history. */
  revisionReviews?: RevisionReview[];
  flashcards?: FlashcardItem[];
  timers?: PersistedTimers;
  achievements?: AchievementUnlockMap;
  /** Daily target snapshot used to evaluate historical day-by-day goal completion. */
  dailyGoalHistory?: Record<string, number>;
  dailySessionGoalHistory?: Record<string, number>;
  /** Central immutable XP progression ledger and frozen daily goal snapshots. */
  progression?: XPProgression;
  showSample: boolean;
  preferences: WorkspacePreferences;
}

export interface DailyActivityPoint {
  dateKey: string;
  dayLabel: string;
  shortLabel: string;
  minutes: number;
  sessionCount: number;
  isToday: boolean;
}

export interface SubjectSummary {
  name: string;
  weekMinutes: number;
  totalMinutes: number;
  sessionCount: number;
  averageConfidence: number | null;
  lastStudiedKey: string | null;
  daysSinceLastStudy: number | null;
}

export interface SubjectConfidenceTrend {
  subject: string;
  recentAverage: number;
  previousAverage: number;
  delta: number;
  direction: "increasing" | "stable" | "declining";
  recentCount: number;
  totalCount: number;
}

export interface TaskStudyMetrics {
  taskId: string;
  loggedMinutes: number;
  sessionCount: number;
  hasMeasuredTime: boolean;
}

export interface NextUsefulStep {
  id: string;
  priority: "overdue-revision" | "due-revision" | "due-task" | "subject-gap" | "low-confidence" | "daily-target" | "caught-up";
  title: string;
  reason: string;
  actionLabel: string;
  actionKind: "navigate" | "log-task" | "log-subject" | "schedule-revision" | "log-session";
  to?: string;
  routeState?: Record<string, unknown>;
  taskId?: string;
  subject?: string;
  subjectId?: string;
  chapterId?: string;
  topic?: string;
  topicId?: string;
  confidence?: number;
  suggestedMinutes?: number;
}

export interface StudyAlert {
  id: string;
  kind: "date-gap" | "confidence" | "goal" | "exam";
  severity: "warning" | "info" | "positive";
  title: string;
  message: string;
  actionLabel: string;
  actionTo: string;
}

export interface SessionFilterState {
  query: string;
  subject: string;
  dateFrom: string;
  dateTo: string;
}


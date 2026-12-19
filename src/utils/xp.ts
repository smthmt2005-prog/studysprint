import type {
  AchievementId,
  EvaluatedAchievement,
  LevelUpEvent,
  RankDefinition,
  StudyCatalogue,
  StudySession,
  WorkspaceSnapshot,
  XPDailyBreakdown,
  XPDailyGoalSnapshot,
  XPLevelState,
  XPProgression,
  XPSourceType,
  XPTransaction,
} from "@/types/study";
import { ACHIEVEMENT_DEFINITIONS, LEGACY_ACHIEVEMENT_ALIASES } from "@/utils/achievements";
import { todayKey, toLocalDateKey } from "@/utils/dates";

export const XP_SCHEMA_VERSION = 1 as const;

export const XP_MIN_SESSION_MINUTES = 10;
export const XP_MIN_TASK_SESSION_MINUTES = 15;
export const XP_MIN_NOTEBOOK_CHARS = 100;
export const XP_MIN_DAILY_SESSION_GOAL = 2;
export const XP_MIN_DAILY_TIME_GOAL_MINUTES = 60;

export const XP_DAILY_CAPS = {
  studyTime: 36,
  revision: 12,
  flashcardIndividual: 10,
  flashcardBatchBonus: 5,
  flashcardTotal: 15,
  task: 10,
  notebook: 16,
  dailySessionTarget: 8,
  dailyTimeTarget: 12,
  dailyBothTargetBonus: 5,
  dailyTargetTotal: 25,
  standardMax: 114, // 36 + 12 + 15 + 10 + 16 + 25
} as const;

export const XP_REWARDS = {
  minutesPerXP: 5,
  revisionReview: 4,
  flashcardReview: 1,
  flashcardBatchThreshold: 10,
  flashcardBatchBonus: 5,
  completedTask: 5,
  notebookEntry: 8,
  dailySessionTarget: 8,
  dailyTimeTarget: 12,
  dailyBothTargetBonus: 5,
} as const;

export const ACHIEVEMENT_XP_BY_RARITY: Record<
  NonNullable<EvaluatedAchievement["rarity"]>,
  number
> = {
  Common: 15,
  Uncommon: 25,
  Rare: 40,
  Epic: 65,
  Legendary: 100,
  Mythic: 150,
  Secret: 225,
};

export const RANK_DEFINITIONS: readonly RankDefinition[] = [
  {
    id: "initiate",
    label: "Initiate",
    minLevel: 1,
    maxLevel: 4,
    description: "Establishing your first habits of steady study.",
    accent: "#8A7A66",
  },
  {
    id: "apprentice",
    label: "Apprentice",
    minLevel: 5,
    maxLevel: 9,
    description: "Turning daily curiosity into dependable rhythm.",
    accent: "#6B8E6E",
  },
  {
    id: "scholar",
    label: "Scholar",
    minLevel: 10,
    maxLevel: 19,
    description: "Sustaining focused study and active recall across subjects.",
    accent: "#3A6FA3",
  },
  {
    id: "specialist",
    label: "Specialist",
    minLevel: 20,
    maxLevel: 34,
    description: "Deepening mastery through deliberate revision and structure.",
    accent: "#5C5B9E",
  },
  {
    id: "adept",
    label: "Adept",
    minLevel: 35,
    maxLevel: 49,
    description: "Balancing consistency, recall, and disciplined execution.",
    accent: "#B07024",
  },
  {
    id: "virtuoso",
    label: "Virtuoso",
    minLevel: 50,
    maxLevel: 69,
    description: "Demonstrating sustained academic craft over the long arc.",
    accent: "#A65336",
  },
  {
    id: "master",
    label: "Master",
    minLevel: 70,
    maxLevel: 89,
    description: "Commanding deep knowledge built across countless sessions.",
    accent: "#8C3B4B",
  },
  {
    id: "grandmaster",
    label: "Grandmaster",
    minLevel: 90,
    maxLevel: 99,
    description: "Standing among the most dedicated learners.",
    accent: "#C08A1A",
  },
  {
    id: "sage",
    label: "Sage",
    minLevel: 100,
    maxLevel: null,
    description: "Embodying lifelong inquiry, calm focus, and enduring wisdom.",
    accent: "#2A241E",
  },
] as const;

export function xpForNextLevel(level: number): number {
  const safeLevel = Math.max(1, Math.floor(level));
  return 200 + 35 * (safeLevel - 1);
}

export function cumulativeXPForLevel(level: number): number {
  const target = Math.max(1, Math.floor(level));
  if (target === 1) return 0;
  const n = target - 1;
  // sum_{k=0}^{n-1} (200 + 35*k) = 200*n + 35 * n*(n-1)/2
  return 200 * n + (35 * n * (n - 1)) / 2;
}

export function getRankForLevel(level: number): RankDefinition {
  const safeLevel = Math.max(1, Math.floor(level));
  for (let i = RANK_DEFINITIONS.length - 1; i >= 0; i -= 1) {
    if (safeLevel >= RANK_DEFINITIONS[i].minLevel) return RANK_DEFINITIONS[i];
  }
  return RANK_DEFINITIONS[0];
}

export function getNextRankMilestone(level: number): {
  rank: RankDefinition;
  levelsRemaining: number;
  xpRequired: number;
  xpRemaining: number;
} | null {
  const safeLevel = Math.max(1, Math.floor(level));
  const currentRank = getRankForLevel(safeLevel);
  const idx = RANK_DEFINITIONS.findIndex((r) => r.id === currentRank.id);
  const next = idx >= 0 && idx + 1 < RANK_DEFINITIONS.length ? RANK_DEFINITIONS[idx + 1] : null;
  if (!next) return null;
  const targetXP = cumulativeXPForLevel(next.minLevel);
  const currentFloor = cumulativeXPForLevel(safeLevel);
  return {
    rank: next,
    levelsRemaining: next.minLevel - safeLevel,
    xpRequired: targetXP,
    xpRemaining: Math.max(0, targetXP - currentFloor),
  };
}

export function computeLevelFromXP(rawTotalXP: number): XPLevelState {
  const totalXP = Math.max(0, Math.floor(Number.isFinite(rawTotalXP) ? rawTotalXP : 0));
  let level = 1;
  while (totalXP >= cumulativeXPForLevel(level + 1)) {
    level += 1;
  }
  const currentLevelStartXP = cumulativeXPForLevel(level);
  const nextLevelXP = xpForNextLevel(level);
  const nextLevelTotalXP = currentLevelStartXP + nextLevelXP;
  const xpIntoLevel = totalXP - currentLevelStartXP;
  const xpRemaining = Math.max(0, nextLevelTotalXP - totalXP);
  const progressPercent = nextLevelXP > 0 ? Math.min(100, Math.round((xpIntoLevel / nextLevelXP) * 1000) / 10) : 100;
  const rank = getRankForLevel(level);
  const nextRank = getNextRankMilestone(level);
  return {
    totalXP,
    level,
    xpIntoLevel,
    nextLevelXP,
    xpRemaining,
    progressPercent,
    currentLevelStartXP,
    nextLevelTotalXP,
    rank,
    nextRank: nextRank
      ? {
          ...nextRank,
          xpRemaining: Math.max(0, nextRank.xpRequired - totalXP),
        }
      : null,
  };
}

export function getAchievementXPReward(rarity?: EvaluatedAchievement["rarity"]): number {
  if (!rarity) return ACHIEVEMENT_XP_BY_RARITY.Common;
  return ACHIEVEMENT_XP_BY_RARITY[rarity] ?? ACHIEVEMENT_XP_BY_RARITY.Common;
}

export function createEmptyProgression(migratedAt?: number): XPProgression {
  return {
    schemaVersion: XP_SCHEMA_VERSION,
    ...(migratedAt !== undefined ? { migratedAt } : {}),
    transactions: [],
    dailyGoalSnapshots: {},
  };
}

export function getLifetimeXP(progression?: XPProgression | null): number {
  if (!progression || !Array.isArray(progression.transactions)) return 0;
  const sum = progression.transactions.reduce(
    (total, tx) => total + (Number.isFinite(tx.amount) ? tx.amount : 0),
    0,
  );
  return Math.max(0, Math.round(sum));
}

function makeTxId(sourceKey: string, suffix: string): string {
  const cleanKey = sourceKey.replace(/[^a-zA-Z0-9:_-]+/g, "_");
  return `xp_${cleanKey}_${suffix}`;
}

function getSourceKeyBalance(transactions: readonly XPTransaction[], sourceKey: string): number {
  let sum = 0;
  for (const tx of transactions) {
    if (tx.sourceKey === sourceKey) sum += tx.amount;
  }
  return sum;
}

function hasSourceKey(transactions: readonly XPTransaction[], sourceKey: string): boolean {
  return transactions.some((tx) => tx.sourceKey === sourceKey);
}

function getDateSourceXP(
  transactions: readonly XPTransaction[],
  dateKey: string,
  sourceType: XPSourceType,
  keyPrefix?: string,
): number {
  let sum = 0;
  for (const tx of transactions) {
    if (tx.dateKey !== dateKey) continue;
    if (tx.sourceType === sourceType || (tx.sourceType === "adjustment" && keyPrefix && tx.sourceKey.startsWith(keyPrefix))) {
      if (!keyPrefix || tx.sourceKey.startsWith(keyPrefix)) {
        sum += tx.amount;
      }
    }
  }
  return Math.max(0, sum);
}

export function getDailyXPBreakdown(
  progression: XPProgression | null | undefined,
  dateKey: string,
): XPDailyBreakdown {
  const txs = progression?.transactions ?? [];
  let studyTime = 0;
  let revision = 0;
  let flashcard = 0;
  let task = 0;
  let notebook = 0;
  let dailyTarget = 0;
  let achievement = 0;

  for (const tx of txs) {
    if (tx.dateKey !== dateKey) continue;
    const key = tx.sourceKey;
    if (tx.sourceType === "study-time" || (tx.sourceType === "adjustment" && key.startsWith("study-time:"))) {
      studyTime += tx.amount;
    } else if (tx.sourceType === "revision" || (tx.sourceType === "adjustment" && key.startsWith("revision:"))) {
      revision += tx.amount;
    } else if (tx.sourceType === "flashcard" || (tx.sourceType === "adjustment" && key.startsWith("flashcard"))) {
      flashcard += tx.amount;
    } else if (tx.sourceType === "task" || (tx.sourceType === "adjustment" && key.startsWith("task:"))) {
      task += tx.amount;
    } else if (tx.sourceType === "notebook" || (tx.sourceType === "adjustment" && key.startsWith("notebook:"))) {
      notebook += tx.amount;
    } else if (tx.sourceType === "daily-target" || (tx.sourceType === "adjustment" && key.startsWith("daily-"))) {
      dailyTarget += tx.amount;
    } else if (tx.sourceType === "achievement") {
      achievement += tx.amount;
    }
  }

  studyTime = Math.max(0, studyTime);
  revision = Math.max(0, revision);
  flashcard = Math.max(0, flashcard);
  task = Math.max(0, task);
  notebook = Math.max(0, notebook);
  dailyTarget = Math.max(0, dailyTarget);
  achievement = Math.max(0, achievement);

  const standardTotal = studyTime + revision + flashcard + task + notebook + dailyTarget;
  return {
    dateKey,
    studyTime,
    revision,
    flashcard,
    task,
    notebook,
    dailyTarget,
    achievement,
    standardTotal,
    total: standardTotal + achievement,
  };
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, num) => {
      const code = Number(num);
      return Number.isFinite(code) && code > 0 ? String.fromCharCode(code) : " ";
    });
}

function stripRichText(raw: string): string {
  const withoutBlocks = raw
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ");
  return decodeHtmlEntities(withoutBlocks).replace(/\s+/g, " ").trim();
}

export function extractMeaningfulNoteText(raw: string | undefined): string {
  if (!raw || typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (!trimmed) return "";

  try {
    const parsed: unknown = JSON.parse(trimmed);
    if (
      parsed &&
      typeof parsed === "object" &&
      "format" in parsed &&
      (parsed as { format?: unknown }).format === "studysprint-notebook-v1" &&
      "pages" in parsed &&
      Array.isArray((parsed as { pages?: unknown }).pages)
    ) {
      const combined = (parsed as { pages: Array<{ content?: unknown }> }).pages
        .map((page) => (typeof page?.content === "string" ? stripRichText(page.content) : ""))
        .filter(Boolean)
        .join(" ");
      return combined.replace(/\s+/g, " ").trim();
    }
  } catch {
    // Legacy plain/HTML note string
  }
  return stripRichText(trimmed);
}

/**
 * Resolves a note key to a canonical Study Space topic or chapter entity ID.
 * Returns null if the entity does not exist or cannot be identified unambiguously.
 */
export function resolveCanonicalNoteEntityId(
  noteKey: string,
  catalogue: StudyCatalogue | undefined,
): { entityId: string; label: string } | null {
  if (!noteKey || !catalogue) return null;
  if (noteKey.startsWith("topic:")) {
    const topicId = noteKey.slice("topic:".length).trim();
    if (!topicId) return null;
    const topic = catalogue.topics.find((t) => t.id === topicId);
    if (!topic) return null;
    return { entityId: `topic:${topic.id}`, label: topic.name };
  }
  if (noteKey.startsWith("chapter:")) {
    const chapterId = noteKey.slice("chapter:".length).trim();
    if (!chapterId) return null;
    const chapter = catalogue.chapters.find((c) => c.id === chapterId);
    if (!chapter) return null;
    return { entityId: `chapter:${chapter.id}`, label: chapter.name };
  }

  // Legacy format: "<subjectName>::<chapterOrTopicName>"
  const sepIdx = noteKey.indexOf("::");
  if (sepIdx <= 0) return null;
  const subjectName = noteKey.slice(0, sepIdx).trim().toLocaleLowerCase();
  const entryName = noteKey.slice(sepIdx + 2).trim().toLocaleLowerCase();
  if (!subjectName || !entryName) return null;

  const matchingSubjects = catalogue.subjects.filter(
    (s) => s.name.trim().toLocaleLowerCase() === subjectName,
  );
  if (matchingSubjects.length !== 1) return null;
  const subject = matchingSubjects[0];

  // Try matching an unambiguous chapter first
  const matchingChapters = catalogue.chapters.filter(
    (c) => c.subjectId === subject.id && c.name.trim().toLocaleLowerCase() === entryName,
  );
  if (matchingChapters.length === 1) {
    const ch = matchingChapters[0];
    // If the chapter has a single 1:1 primary topic sharing its name, unify on topic:<id>
    const matchingTopics = catalogue.topics.filter(
      (t) => t.chapterId === ch.id && t.name.trim().toLocaleLowerCase() === entryName,
    );
    if (matchingTopics.length === 1) {
      return { entityId: `topic:${matchingTopics[0].id}`, label: matchingTopics[0].name };
    }
    return { entityId: `chapter:${ch.id}`, label: ch.name };
  }
  if (matchingChapters.length > 1) return null;

  // Otherwise match an unambiguous topic inside that subject
  const matchingTopics = catalogue.topics.filter(
    (t) => t.subjectId === subject.id && t.name.trim().toLocaleLowerCase() === entryName,
  );
  if (matchingTopics.length === 1) {
    return { entityId: `topic:${matchingTopics[0].id}`, label: matchingTopics[0].name };
  }
  return null;
}

export function getQualifyingDayStats(
  sessions: readonly StudySession[],
  dateKey: string,
): { qualifyingMinutes: number; qualifyingSessionCount: number } {
  let qualifyingMinutes = 0;
  let qualifyingSessionCount = 0;
  for (const s of sessions) {
    if (s.sample) continue;
    if (s.minutes < XP_MIN_SESSION_MINUTES) continue;
    if (toLocalDateKey(s.date) !== dateKey) continue;
    qualifyingMinutes += s.minutes;
    qualifyingSessionCount += 1;
  }
  return { qualifyingMinutes, qualifyingSessionCount };
}

export function computeStudyTimeXP(qualifyingMinutes: number): number {
  if (!Number.isFinite(qualifyingMinutes) || qualifyingMinutes < XP_MIN_SESSION_MINUTES) return 0;
  return Math.min(XP_DAILY_CAPS.studyTime, Math.floor(qualifyingMinutes / XP_REWARDS.minutesPerXP));
}

export type XPLiveEvent =
  | { type: "flashcard-review"; cardId: string; dateKey: string }
  | { type: "notebook-save"; noteKey: string; dateKey: string }
  | { type: "task-complete"; taskId: string; dateKey: string }
  | { type: "session-saved"; dateKey: string; taskId?: string };

export interface ReconcileXPOptions {
  now?: Date;
  affectedDateKeys?: string[];
  events?: XPLiveEvent[];
  /** When true, avoids recording live-only events (notes, flashcards, tasks) */
  migrationMode?: boolean;
}

export interface ReconcileXPResult {
  nextProgression: XPProgression;
  addedTransactions: XPTransaction[];
  netDelta: number;
  previousTotalXP: number;
  nextTotalXP: number;
  previousLevel: XPLevelState;
  nextLevel: XPLevelState;
  leveledUp: boolean;
  newRank: RankDefinition | null;
  levelUpEvent: LevelUpEvent | null;
}

function resolveCanonicalAchievementId(id: AchievementId): AchievementId {
  return LEGACY_ACHIEVEMENT_ALIASES[id] ?? id;
}

function applyEntitlementForKey(
  transactions: XPTransaction[],
  added: XPTransaction[],
  params: {
    sourceKey: string;
    sourceType: XPSourceType;
    entitled: number;
    dateKey: string;
    createdAt: number;
    baseDescription: string;
    adjustUpDescription: string;
    adjustDownDescription: string;
  },
): void {
  const { sourceKey, sourceType, entitled, dateKey, createdAt } = params;
  const recorded = getSourceKeyBalance(transactions, sourceKey);
  const delta = entitled - recorded;
  if (delta === 0) return;

  const exists = hasSourceKey(transactions, sourceKey);
  if (!exists && entitled > 0) {
    const tx: XPTransaction = {
      id: makeTxId(sourceKey, "base"),
      sourceKey,
      sourceType,
      description: params.baseDescription,
      amount: entitled,
      dateKey,
      createdAt,
    };
    transactions.push(tx);
    added.push(tx);
    return;
  }

  const adjCount = transactions.filter((t) => t.sourceKey === sourceKey).length;
  const tx: XPTransaction = {
    id: makeTxId(sourceKey, `adj${adjCount}_${createdAt}`),
    sourceKey,
    sourceType: "adjustment",
    description: delta > 0 ? params.adjustUpDescription : params.adjustDownDescription,
    amount: delta,
    dateKey,
    createdAt,
  };
  transactions.push(tx);
  added.push(tx);
}

function reconcileDayStudyAndTargets(
  snapshot: WorkspaceSnapshot,
  dateKey: string,
  dailyGoalSnapshots: Record<string, XPDailyGoalSnapshot>,
  transactions: XPTransaction[],
  added: XPTransaction[],
  createdAt: number,
  allowCurrentPreferencesFallback: boolean,
): void {
  const { qualifyingMinutes, qualifyingSessionCount } = getQualifyingDayStats(
    snapshot.sessions,
    dateKey,
  );
  const studyTimeEntitled = computeStudyTimeXP(qualifyingMinutes);
  const studyKey = `study-time:${dateKey}`;

  applyEntitlementForKey(transactions, added, {
    sourceKey: studyKey,
    sourceType: "study-time",
    entitled: studyTimeEntitled,
    dateKey,
    createdAt,
    baseDescription: `Saved study time (${qualifyingMinutes}m on ${dateKey})`,
    adjustUpDescription: `Study time updated (${qualifyingMinutes}m on ${dateKey})`,
    adjustDownDescription: `Study time adjusted (${qualifyingMinutes}m on ${dateKey})`,
  });

  // Determine frozen daily goal snapshot for this local date
  let goalSnapshot = dailyGoalSnapshots[dateKey];
  if (!goalSnapshot && qualifyingSessionCount > 0) {
    const histSession = snapshot.dailySessionGoalHistory?.[dateKey];
    const histTime = snapshot.dailyGoalHistory?.[dateKey];
    if (histSession !== undefined && histTime !== undefined) {
      goalSnapshot = {
        sessionGoal: histSession,
        timeGoalMinutes: histTime,
      };
      dailyGoalSnapshots[dateKey] = goalSnapshot;
    } else if (allowCurrentPreferencesFallback && dateKey === todayKey(new Date(createdAt))) {
      goalSnapshot = {
        sessionGoal: snapshot.preferences.dailySessionGoal,
        timeGoalMinutes: snapshot.preferences.dailyGoal,
      };
      dailyGoalSnapshots[dateKey] = goalSnapshot;
    }
  }

  const sessionKey = `daily-session-target:${dateKey}`;
  const timeKey = `daily-time-target:${dateKey}`;
  const bothKey = `daily-both-target:${dateKey}`;

  // If we have a trustworthy snapshot for this date, reconcile target rewards & adjustments
  if (goalSnapshot) {
    const sessionEligible = goalSnapshot.sessionGoal >= XP_MIN_DAILY_SESSION_GOAL;
    const timeEligible = goalSnapshot.timeGoalMinutes >= XP_MIN_DAILY_TIME_GOAL_MINUTES;
    const sessionMet = sessionEligible && qualifyingSessionCount >= goalSnapshot.sessionGoal;
    const timeMet = timeEligible && qualifyingMinutes >= goalSnapshot.timeGoalMinutes;
    const bothMet = sessionMet && timeMet;

    applyEntitlementForKey(transactions, added, {
      sourceKey: sessionKey,
      sourceType: "daily-target",
      entitled: sessionMet ? XP_REWARDS.dailySessionTarget : 0,
      dateKey,
      createdAt,
      baseDescription: `Daily session target reached (${goalSnapshot.sessionGoal} sessions)`,
      adjustUpDescription: `Daily session target restored (${dateKey})`,
      adjustDownDescription: `Daily session target reversed (${dateKey})`,
    });

    applyEntitlementForKey(transactions, added, {
      sourceKey: timeKey,
      sourceType: "daily-target",
      entitled: timeMet ? XP_REWARDS.dailyTimeTarget : 0,
      dateKey,
      createdAt,
      baseDescription: `Daily study-time target reached (${goalSnapshot.timeGoalMinutes}m)`,
      adjustUpDescription: `Daily study-time target restored (${dateKey})`,
      adjustDownDescription: `Daily study-time target reversed (${dateKey})`,
    });

    applyEntitlementForKey(transactions, added, {
      sourceKey: bothKey,
      sourceType: "daily-target",
      entitled: bothMet ? XP_REWARDS.dailyBothTargetBonus : 0,
      dateKey,
      createdAt,
      baseDescription: `Both daily targets completed (${dateKey})`,
      adjustUpDescription: `Combined daily target bonus restored (${dateKey})`,
      adjustDownDescription: `Combined daily target bonus reversed (${dateKey})`,
    });
  }
}

function reconcileRevisions(
  snapshot: WorkspaceSnapshot,
  transactions: XPTransaction[],
  added: XPTransaction[],
  createdAt: number,
  targetDateKeys?: Set<string>,
): void {
  const reviews = [...(snapshot.revisionReviews ?? [])]
    .filter((r) => !r.sample && r.id && r.reviewDate)
    .filter((r) => !targetDateKeys || targetDateKeys.has(r.reviewDate))
    .sort((a, b) => a.reviewedAt - b.reviewedAt || a.id.localeCompare(b.id));

  for (const review of reviews) {
    const sourceKey = `revision:${review.id}`;
    if (hasSourceKey(transactions, sourceKey)) continue;
    const earnedOnDay = getDateSourceXP(transactions, review.reviewDate, "revision", "revision:");
    if (earnedOnDay + XP_REWARDS.revisionReview > XP_DAILY_CAPS.revision) continue;

    const tx: XPTransaction = {
      id: makeTxId(sourceKey, "base"),
      sourceKey,
      sourceType: "revision",
      description: `Completed revision · ${review.subject}`,
      amount: XP_REWARDS.revisionReview,
      dateKey: review.reviewDate,
      createdAt: Number.isFinite(review.reviewedAt) && review.reviewedAt > 0 ? review.reviewedAt : createdAt,
    };
    transactions.push(tx);
    added.push(tx);
  }
}

function reconcileAchievementsXP(
  snapshot: WorkspaceSnapshot,
  transactions: XPTransaction[],
  added: XPTransaction[],
  createdAt: number,
): void {
  const persisted = snapshot.achievements ?? {};
  const defById = new Map(ACHIEVEMENT_DEFINITIONS.map((d) => [d.id, d]));

  // Collapse legacy aliases to canonical IDs before awarding
  const canonicalUnlocks = new Map<AchievementId, string>();
  for (const [rawId, record] of Object.entries(persisted) as Array<[AchievementId, { unlockedAt?: string } | undefined]>) {
    if (!record?.unlockedAt) continue;
    const canonicalId = resolveCanonicalAchievementId(rawId);
    if (!defById.has(canonicalId)) continue;
    const prev = canonicalUnlocks.get(canonicalId);
    if (!prev || record.unlockedAt < prev) {
      canonicalUnlocks.set(canonicalId, record.unlockedAt);
    }
  }

  for (const [achId, unlockedAt] of canonicalUnlocks.entries()) {
    const sourceKey = `achievement:${achId}`;
    if (hasSourceKey(transactions, sourceKey)) continue;
    const def = defById.get(achId);
    if (!def) continue;
    const amount = getAchievementXPReward(def.rarity);
    const unlockDate = toLocalDateKey(unlockedAt) || todayKey(new Date(createdAt));
    const unlockTs = new Date(unlockedAt).getTime();
    const tx: XPTransaction = {
      id: makeTxId(sourceKey, "base"),
      sourceKey,
      sourceType: "achievement",
      description: `Achievement unlocked · ${def.title}`,
      amount,
      dateKey: unlockDate,
      createdAt: Number.isFinite(unlockTs) && unlockTs > 0 ? unlockTs : createdAt,
    };
    transactions.push(tx);
    added.push(tx);
  }
}

function handleFlashcardEvent(
  snapshot: WorkspaceSnapshot,
  event: Extract<XPLiveEvent, { type: "flashcard-review" }>,
  transactions: XPTransaction[],
  added: XPTransaction[],
  createdAt: number,
): void {
  const card = (snapshot.flashcards ?? []).find((c) => c.id === event.cardId);
  if (!card || card.sample) return;

  const sourceKey = `flashcard:${card.id}:${event.dateKey}`;
  if (hasSourceKey(transactions, sourceKey)) return;

  const individualToday = transactions.filter(
    (t) =>
      t.dateKey === event.dateKey &&
      t.sourceType === "flashcard" &&
      t.sourceKey.startsWith("flashcard:") &&
      !t.sourceKey.startsWith("flashcard-bonus:"),
  ).length;

  if (individualToday < XP_DAILY_CAPS.flashcardIndividual) {
    const tx: XPTransaction = {
      id: makeTxId(sourceKey, "base"),
      sourceKey,
      sourceType: "flashcard",
      description: `Reviewed flashcard · ${card.subject}`,
      amount: XP_REWARDS.flashcardReview,
      dateKey: event.dateKey,
      createdAt,
    };
    transactions.push(tx);
    added.push(tx);
  }

  // Batch bonus: +5 XP at 10 distinct non-sample cards reviewed same local date
  const distinctCountAfter = individualToday + (individualToday < XP_DAILY_CAPS.flashcardIndividual ? 1 : 0);
  const bonusKey = `flashcard-bonus:${event.dateKey}`;
  if (
    distinctCountAfter >= XP_REWARDS.flashcardBatchThreshold &&
    !hasSourceKey(transactions, bonusKey)
  ) {
    const bonusTx: XPTransaction = {
      id: makeTxId(bonusKey, "base"),
      sourceKey: bonusKey,
      sourceType: "flashcard",
      description: "Daily flashcard review bonus (10 distinct cards)",
      amount: XP_REWARDS.flashcardBatchBonus,
      dateKey: event.dateKey,
      createdAt,
    };
    transactions.push(bonusTx);
    added.push(bonusTx);
  }
}

function handleTaskCompleteEvent(
  snapshot: WorkspaceSnapshot,
  taskId: string,
  dateKey: string,
  transactions: XPTransaction[],
  added: XPTransaction[],
  createdAt: number,
): void {
  const task = snapshot.tasks.find((t) => t.id === taskId);
  if (!task || task.sample || !task.done) return;

  const sourceKey = `task:${task.id}`;
  if (hasSourceKey(transactions, sourceKey)) return;

  const hasQualifyingLinkedSession = snapshot.sessions.some(
    (s) => !s.sample && s.taskId === task.id && s.minutes >= XP_MIN_TASK_SESSION_MINUTES,
  );
  if (!hasQualifyingLinkedSession) return;

  const earnedOnDay = getDateSourceXP(transactions, dateKey, "task", "task:");
  if (earnedOnDay + XP_REWARDS.completedTask > XP_DAILY_CAPS.task) return;

  const tx: XPTransaction = {
    id: makeTxId(sourceKey, "base"),
    sourceKey,
    sourceType: "task",
    description: `Completed task · ${task.title}`,
    amount: XP_REWARDS.completedTask,
    dateKey,
    createdAt,
  };
  transactions.push(tx);
  added.push(tx);
}

function handleNotebookSaveEvent(
  snapshot: WorkspaceSnapshot,
  event: Extract<XPLiveEvent, { type: "notebook-save" }>,
  transactions: XPTransaction[],
  added: XPTransaction[],
  createdAt: number,
): void {
  const raw = snapshot.notes[event.noteKey];
  if (!raw) return;

  const resolved = resolveCanonicalNoteEntityId(event.noteKey, snapshot.catalogue);
  if (!resolved) return;

  const sourceKey = `notebook:${resolved.entityId}`;
  if (hasSourceKey(transactions, sourceKey)) return;

  const meaningfulText = extractMeaningfulNoteText(raw);
  if (meaningfulText.length < XP_MIN_NOTEBOOK_CHARS) return;

  const earnedOnDay = getDateSourceXP(transactions, event.dateKey, "notebook", "notebook:");
  if (earnedOnDay + XP_REWARDS.notebookEntry > XP_DAILY_CAPS.notebook) return;

  const tx: XPTransaction = {
    id: makeTxId(sourceKey, "base"),
    sourceKey,
    sourceType: "notebook",
    description: `Study Space note · ${resolved.label}`,
    amount: XP_REWARDS.notebookEntry,
    dateKey: event.dateKey,
    createdAt,
  };
  transactions.push(tx);
  added.push(tx);
}

export function reconcileXPProgression(
  snapshot: WorkspaceSnapshot,
  options: ReconcileXPOptions = {},
): ReconcileXPResult {
  const now = options.now ?? new Date();
  const createdAt = now.getTime();
  const currentToday = todayKey(now);

  const prevProgression = snapshot.progression ?? createEmptyProgression();
  const previousTotalXP = getLifetimeXP(prevProgression);
  const previousLevel = computeLevelFromXP(previousTotalXP);

  const transactions: XPTransaction[] = [...prevProgression.transactions];
  const dailyGoalSnapshots: Record<string, XPDailyGoalSnapshot> = {
    ...(prevProgression.dailyGoalSnapshots ?? {}),
  };
  const addedTransactions: XPTransaction[] = [];

  const affectedDateKeys = new Set<string>(options.affectedDateKeys ?? []);
  for (const ev of options.events ?? []) {
    if ("dateKey" in ev && ev.dateKey) affectedDateKeys.add(ev.dateKey);
  }

  // Always reconcile affected dates for study-time and daily targets
  for (const dk of affectedDateKeys) {
    reconcileDayStudyAndTargets(
      snapshot,
      dk,
      dailyGoalSnapshots,
      transactions,
      addedTransactions,
      createdAt,
      !options.migrationMode,
    );
  }

  // Reconcile immutable non-sample RevisionReview events
  reconcileRevisions(
    snapshot,
    transactions,
    addedTransactions,
    createdAt,
    options.migrationMode ? undefined : affectedDateKeys.size > 0 ? affectedDateKeys : new Set([currentToday]),
  );

  // Process explicit live events
  if (!options.migrationMode && options.events && options.events.length > 0) {
    for (const ev of options.events) {
      if (ev.type === "flashcard-review") {
        handleFlashcardEvent(snapshot, ev, transactions, addedTransactions, createdAt);
      } else if (ev.type === "task-complete") {
        handleTaskCompleteEvent(snapshot, ev.taskId, ev.dateKey, transactions, addedTransactions, createdAt);
      } else if (ev.type === "notebook-save") {
        handleNotebookSaveEvent(snapshot, ev, transactions, addedTransactions, createdAt);
      } else if (ev.type === "session-saved" && ev.taskId) {
        // If a linked >= 15m session is saved for an already-completed task, grant its one-time XP
        handleTaskCompleteEvent(snapshot, ev.taskId, ev.dateKey, transactions, addedTransactions, createdAt);
      }
    }
  }

  // Reconcile canonical achievements (one-time, separate from daily caps)
  reconcileAchievementsXP(snapshot, transactions, addedTransactions, createdAt);

  const nextProgression: XPProgression = {
    schemaVersion: XP_SCHEMA_VERSION,
    ...(prevProgression.migratedAt !== undefined ? { migratedAt: prevProgression.migratedAt } : {}),
    transactions,
    dailyGoalSnapshots,
  };

  const nextTotalXP = getLifetimeXP(nextProgression);
  const nextLevel = computeLevelFromXP(nextTotalXP);
  const netDelta = addedTransactions.reduce((sum, tx) => sum + tx.amount, 0);
  const leveledUp = nextLevel.level > previousLevel.level;
  const newRank = nextLevel.rank.id !== previousLevel.rank.id ? nextLevel.rank : null;

  const levelUpEvent: LevelUpEvent | null = leveledUp
    ? {
        id: `lvl_${previousLevel.level}_${nextLevel.level}_${createdAt}`,
        previousLevel: previousLevel.level,
        newLevel: nextLevel.level,
        previousRank: previousLevel.rank,
        newRank: nextLevel.rank,
        totalXP: nextTotalXP,
        xpDelta: netDelta,
        isMigrationSummary: Boolean(options.migrationMode),
      }
    : null;

  return {
    nextProgression,
    addedTransactions,
    netDelta,
    previousTotalXP,
    nextTotalXP,
    previousLevel,
    nextLevel,
    leveledUp,
    newRank,
    levelUpEvent,
  };
}

/**
 * One-time versioned migration for existing workspaces without progression.migratedAt.
 * Processes only trustworthy historical records:
 * - non-sample StudySessions (grouped by local date, capped at 36 XP/day)
 * - non-sample RevisionReviews (grouped by reviewDate, capped at 12 XP/day)
 * - persisted canonical achievements (legacy aliases collapsed)
 * - historical daily targets ONLY where both dailyGoalHistory and dailySessionGoalHistory exist for that date
 * Does NOT fabricate retroactive XP for flashcards, notes, or tasks lacking reliable timestamps.
 */
export function migrateLegacyXP(
  snapshot: WorkspaceSnapshot,
  now: Date = new Date(),
): ReconcileXPResult & { migrated: boolean } {
  if (snapshot.progression?.migratedAt) {
    const totalXP = getLifetimeXP(snapshot.progression);
    const levelState = computeLevelFromXP(totalXP);
    return {
      migrated: false,
      nextProgression: snapshot.progression,
      addedTransactions: [],
      netDelta: 0,
      previousTotalXP: totalXP,
      nextTotalXP: totalXP,
      previousLevel: levelState,
      nextLevel: levelState,
      leveledUp: false,
      newRank: null,
      levelUpEvent: null,
    };
  }

  const dateKeys = new Set<string>();
  for (const s of snapshot.sessions) {
    if (s.sample) continue;
    const dk = toLocalDateKey(s.date);
    if (dk) dateKeys.add(dk);
  }
  for (const r of snapshot.revisionReviews ?? []) {
    if (r.sample) continue;
    if (r.reviewDate) dateKeys.add(r.reviewDate);
  }

  const result = reconcileXPProgression(snapshot, {
    now,
    affectedDateKeys: [...dateKeys].sort(),
    migrationMode: true,
  });

  const nextProgression: XPProgression = {
    ...result.nextProgression,
    schemaVersion: XP_SCHEMA_VERSION,
    migratedAt: now.getTime(),
  };

  return {
    ...result,
    nextProgression,
    migrated: true,
  };
}

import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { dispatchAchievementPreview } from "@/components/AchievementReveal";
import { ChevronLeft, ChevronRight, Flame, Minus, Plus } from "@/components/AppleIcons";
import { GlassCoat } from "@/components/GlassCoat";
import { GoogleIcon, type GoogleIconName } from "@/components/GoogleIcon";
import { PAGE_TRANSITION } from "@/components/MotionPrimitives";
import { RankEmblem } from "@/components/RankEmblem";
import { useWorkspace } from "@/context/WorkspaceContext";
import { formatMinutes, formatShortDate, parseLocalDateKey, todayKey, toLocalDateKey } from "@/utils/dates";
import { ACHIEVEMENT_DEFINITIONS } from "@/utils/achievements";
import { cumulativeXPForLevel, getAchievementXPReward, XP_DAILY_CAPS } from "@/utils/xp";
import type { EvaluatedAchievement, XPTransaction } from "@/types/study";
import "./goals-redesign.css";

const RARITY_TIERS = [
  { rarity: "Common", swatch: "#22d389" },
  { rarity: "Uncommon", swatch: "#3d9bff" },
  { rarity: "Rare", swatch: "#d8e2ee" },
  { rarity: "Epic", swatch: "#b36cff" },
  { rarity: "Legendary", swatch: "#f3bc44" },
  { rarity: "Mythic", swatch: "#ff385c" },
  { rarity: "Secret", swatch: "#ff2d64" },
] as const;

const CALENDAR_START = "2026-12-01";
const CALENDAR_END = "2027-03-31";
const MONTH_FORMAT = new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" });
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const CATEGORY_ORDER = ["The Foundation", "Consistency", "Academic Explorer", "Planning & Execution", "Active Recall", "The Long Haul"];

function monthDateAt(index: number) { return new Date(2026, 11 + index, 1, 12); }
function dateKey(date: Date) { return toLocalDateKey(date); }
function getFillLevel(minutes: number, goal: number) {
  if (minutes <= 0 || goal <= 0) return 0;
  return Math.min(100, Math.ceil((minutes / goal) * 5) * 20);
}
function achievementProgress(item: EvaluatedAchievement) {
  return item.target > 0 ? Math.min(100, Math.round((item.current / item.target) * 100)) : 0;
}

function getTransactionIcon(tx: XPTransaction): GoogleIconName {
  if (tx.sourceType === "study-time") return "schedule";
  if (tx.sourceType === "revision") return "replay";
  if (tx.sourceType === "flashcard") return "style";
  if (tx.sourceType === "task") return "task_alt";
  if (tx.sourceType === "notebook") return "edit_note";
  if (tx.sourceType === "daily-target") return "flag";
  if (tx.sourceType === "achievement") return "workspace_premium";
  return "tune";
}

function formatTransactionCopy(tx: XPTransaction): { title: string; detail: string } {
  const dateLabel = formatShortDate(tx.dateKey);
  const raw = tx.description.trim();

  // "Saved study time (20m on 2026-12-19)" -> title: "Saved study time", detail: "20m logged · Dec 19"
  const studyMatch = raw.match(/^(Saved study time|Study time updated|Study time adjusted)\s*\(([^)]+?)\s+on\s+\d{4}-\d{2}-\d{2}\)$/i);
  if (studyMatch) {
    return { title: studyMatch[1], detail: `${studyMatch[2]} logged · ${dateLabel}` };
  }

  // "Completed revision · Computer" -> title: "Completed revision", detail: "Computer · Dec 19"
  if (raw.includes(" · ")) {
    const [head, ...rest] = raw.split(" · ");
    return { title: head.trim(), detail: `${rest.join(" · ").trim()} · ${dateLabel}` };
  }

  // Strip trailing "(2026-12-19)" if present
  const cleaned = raw.replace(/\s*\(\d{4}-\d{2}-\d{2}\)$/, "");
  return { title: cleaned, detail: dateLabel };
}

export function GoalsPage() {
  const {
    snapshot,
    weeklyProgress,
    todayMinutes,
    streak,
    achievements,
    xpLevel,
    todayXP,
    recentXPTransactions,
    updatePreferences,
  } = useWorkspace();
  const location = useLocation();
  const { dailyGoal, weeklyGoal, reducedMotion } = snapshot.preferences;
  const today = todayKey();
  const [monthIndex, setMonthIndex] = useState(0);
  const [expandedAchievement, setExpandedAchievement] = useState<string | null>(null);
  const [controlPanelOpen, setControlPanelOpen] = useState(false);
  const [previewSound, setPreviewSound] = useState(true);
  const goalHistory = snapshot.dailyGoalHistory ?? {};

  useEffect(() => {
    if (location.hash === "#progression") {
      const el = document.getElementById("progression");
      if (el) {
        el.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" });
      }
    }
  }, [location.hash, reducedMotion]);

  const monthDate = monthDateAt(monthIndex);
  const monthTitle = MONTH_FORMAT.format(monthDate);
  const sessions = snapshot.sessions.filter((session) => !session.sample);
  const tasks = snapshot.tasks.filter((task) => !task.sample);
  const cards = (snapshot.flashcards ?? []).filter((card) => !card.sample);

  const daily = useMemo(() => {
    const map = new Map<string, { minutes: number; sessions: number }>();
    for (const session of sessions) {
      const key = toLocalDateKey(session.date);
      if (!key || key < CALENDAR_START || key > CALENDAR_END) continue;
      const entry = map.get(key) ?? { minutes: 0, sessions: 0 };
      entry.minutes += session.minutes;
      entry.sessions += 1;
      map.set(key, entry);
    }
    return map;
  }, [snapshot.sessions]);

  const calendarCells = useMemo(() => {
    const first = new Date(monthDate.getFullYear(), monthDate.getMonth(), 1, 12);
    const count = new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0).getDate();
    const mondayOffset = (first.getDay() + 6) % 7;
    const total = Math.ceil((mondayOffset + count) / 7) * 7;
    return Array.from({ length: total }, (_, index) => {
      const day = index - mondayOffset + 1;
      if (day < 1 || day > count) return null;
      const key = dateKey(new Date(monthDate.getFullYear(), monthDate.getMonth(), day, 12));
      if (key < CALENDAR_START || key > CALENDAR_END) return null;
      return { key, day };
    });
  }, [monthIndex]);

  const currentAchievements = new Map(achievements.map((item) => [item.id, item]));
  const achievementGroups = CATEGORY_ORDER.map((category) => ({
    category,
    items: ACHIEVEMENT_DEFINITIONS.filter((definition) => definition.category === category),
  }));
  const unlockedCount = achievements.filter((item) => item.earned).length;
  const totalFocusedMinutes = sessions.reduce((total, session) => total + session.minutes, 0);
  const totalStudyDays = new Set(sessions.map((session) => toLocalDateKey(session.date)).filter(Boolean)).size;
  const recalledCards = new Set(cards.filter((card) => card.reviewCount > 0 && card.lastReviewResult === "remembered").map((card) => card.id)).size;
  const exploredSubjects = new Set(sessions.map((session) => session.subject).filter(Boolean)).size;
  const completedTasks = tasks.filter((task) => task.done).length;
  const todayPercent = dailyGoal > 0 ? Math.min(100, Math.round((todayMinutes / dailyGoal) * 100)) : 0;

  const changeDailyGoal = (delta: number) => updatePreferences({ dailyGoal: Math.max(15, Math.min(360, dailyGoal + delta)) });

  return (
    <motion.div className="wp-page ss-progress-page ss-goals-v2" initial={reducedMotion ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={PAGE_TRANSITION}>
      <header className="ss-goals-heading">
        <div>
          <div className="wp-kicker">Consistency over intensity</div>
          <h1>Goals &amp; Achievements</h1>
          <p>Your effort, made visible.</p>
        </div>
        <span className="ss-goals-period">December 1, 2026 – March 31, 2027</span>
      </header>

      <section
        id="progression"
        className="wp-card ss-coat-host ss-prog-glass"
        style={{ "--rank-accent": xpLevel.rank.accent } as CSSProperties}
        aria-labelledby="ss-progression-title"
      >
        <GlassCoat variant="card" />

        {/* Header: frosted glass rank medallion + identity + hero XP readout */}
        <div className="ss-prog-head">
          <div className="ss-prog-identity">
            <RankEmblem rankId={xpLevel.rank.id} accent={xpLevel.rank.accent} size={76} className="ss-prog-hero-emblem" />
            <div className="ss-prog-identity-copy">
              <span className="ss-prog-eyebrow">Academic Progression</span>
              <div className="ss-prog-rank-line">
                <h2 id="ss-progression-title">{xpLevel.rank.label}</h2>
                <span className="ss-prog-level-tag wp-tabular">
                  {xpLevel.rank.maxLevel !== null
                    ? `Levels ${xpLevel.rank.minLevel}–${xpLevel.rank.maxLevel}`
                    : `Level ${xpLevel.rank.minLevel}+`}
                </span>
              </div>
              <p className="ss-prog-desc">{xpLevel.rank.description}</p>
            </div>
          </div>

          <div className="ss-prog-score">
            <span className="ss-prog-level-label wp-tabular">Level {xpLevel.level}</span>
            <div className="ss-prog-total-row wp-tabular">
              <strong>{xpLevel.totalXP.toLocaleString()}</strong>
              <span>XP</span>
            </div>
            <span className="ss-prog-today-chip wp-tabular">
              <GoogleIcon name="bolt" size={14} weight={500} filled />
              +{todayXP.total} XP today
            </span>
          </div>
        </div>

        {/* Hero Liquid Glass Level Bar */}
        <div className="ss-prog-level-meter">
          <div
            className="ss-glass-bar ss-glass-bar--hero"
            role="progressbar"
            aria-valuenow={Math.round(xpLevel.progressPercent)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`Progress toward Level ${xpLevel.level + 1}`}
          >
            <div className="ss-glass-bar__ticks" aria-hidden="true">
              <i />
              <i />
              <i />
            </div>
            <div
              className="ss-glass-bar__fill"
              style={{ width: `${Math.max(xpLevel.xpIntoLevel > 0 ? 3 : 0, Math.min(100, xpLevel.progressPercent))}%` }}
            >
              <span className="ss-glass-bar__gloss" aria-hidden="true" />
              {xpLevel.progressPercent > 1 && <span className="ss-glass-bar__bead" aria-hidden="true" />}
            </div>
          </div>
          <div className="ss-prog-meter-meta wp-tabular">
            <span>
              <strong>{xpLevel.xpIntoLevel.toLocaleString()}</strong> / {xpLevel.nextLevelXP.toLocaleString()} XP toward Level {xpLevel.level + 1}
            </span>
            <span className="ss-prog-meter-pct">{Math.round(xpLevel.progressPercent)}%</span>
            <span className="ss-prog-meter-rem">
              <strong>{xpLevel.xpRemaining.toLocaleString()} XP</strong> remaining
            </span>
          </div>
        </div>

        {/* Daily Activity XP Cap Grid (6 clean frosted glass tiles with Google icons) */}
        <div className="ss-prog-daily-panel">
          <div className="ss-prog-daily-head">
            <span className="ss-prog-section-label">
              <span className="ss-prog-label-icon">
                <GoogleIcon name="bolt" size={15} weight={500} />
              </span>
              Daily activity XP
            </span>
            <div className="ss-prog-daily-summary wp-tabular">
              <span><strong>{todayXP.standardTotal}</strong> / {XP_DAILY_CAPS.standardMax} XP</span>
              <div className="ss-glass-bar ss-glass-bar--mini" aria-hidden="true">
                <div
                  className="ss-glass-bar__fill"
                  style={{
                    width: `${Math.min(100, Math.round((todayXP.standardTotal / XP_DAILY_CAPS.standardMax) * 100))}%`,
                  }}
                />
              </div>
            </div>
          </div>

          <div className="ss-prog-cap-grid">
            {([
              { key: "study", label: "Study", icon: "schedule" as GoogleIconName, value: todayXP.studyTime, cap: XP_DAILY_CAPS.studyTime },
              { key: "revise", label: "Revise", icon: "replay" as GoogleIconName, value: todayXP.revision, cap: XP_DAILY_CAPS.revision },
              { key: "cards", label: "Cards", icon: "style" as GoogleIconName, value: todayXP.flashcard, cap: XP_DAILY_CAPS.flashcardTotal },
              { key: "tasks", label: "Tasks", icon: "task_alt" as GoogleIconName, value: todayXP.task, cap: XP_DAILY_CAPS.task },
              { key: "notes", label: "Notes", icon: "edit_note" as GoogleIconName, value: todayXP.notebook, cap: XP_DAILY_CAPS.notebook },
              { key: "goals", label: "Goals", icon: "flag" as GoogleIconName, value: todayXP.dailyTarget, cap: XP_DAILY_CAPS.dailyTargetTotal },
            ]).map((item) => {
              const pct = item.cap > 0 ? Math.min(100, Math.round((item.value / item.cap) * 100)) : 0;
              const active = item.value > 0;
              return (
                <div
                  key={item.key}
                  className={`ss-prog-cap-tile ${active ? "is-active" : ""} ${pct >= 100 ? "is-complete" : ""}`}
                >
                  <div className="ss-prog-cap-top">
                    <span className="ss-prog-cap-icon">
                      <GoogleIcon name={item.icon} size={15} weight={active ? 500 : 400} filled={pct >= 100} />
                    </span>
                    <span className="ss-prog-cap-label">{item.label}</span>
                  </div>
                  <div className="ss-prog-cap-val wp-tabular">
                    <strong>{item.value}</strong>
                    <span>/ {item.cap}</span>
                  </div>
                  <div className="ss-glass-bar ss-glass-bar--micro" aria-hidden="true">
                    <div className="ss-glass-bar__fill" style={{ width: `${active ? Math.max(8, pct) : 0}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Split lower deck: Next Rank Journey + Inset Frosted XP Activity Ledger */}
        <div className="ss-prog-deck">
          <div className="ss-prog-subpane">
            <div className="ss-prog-section-head">
              <span className="ss-prog-section-label">
                <span className="ss-prog-label-icon">
                  <GoogleIcon name="trending_up" size={15} weight={500} />
                </span>
                Next rank milestone
              </span>
            </div>

            {xpLevel.nextRank ? (() => {
              const rankFloorXP = cumulativeXPForLevel(xpLevel.rank.minLevel);
              const rankSpan = Math.max(1, xpLevel.nextRank.xpRequired - rankFloorXP);
              const rankPct = Math.min(100, Math.max(0, Math.round(((xpLevel.totalXP - rankFloorXP) / rankSpan) * 1000) / 10));
              return (
                <div className="ss-prog-rank-card" style={{ "--next-accent": xpLevel.nextRank.rank.accent } as CSSProperties}>
                  <div className="ss-prog-rank-card-top">
                    <RankEmblem
                      rankId={xpLevel.nextRank.rank.id}
                      accent={xpLevel.nextRank.rank.accent}
                      size={46}
                    />
                    <div className="ss-prog-rank-card-copy">
                      <strong>{xpLevel.nextRank.rank.label}</strong>
                      <span className="wp-tabular">
                        Level {xpLevel.nextRank.rank.minLevel} · {xpLevel.nextRank.levelsRemaining} level{xpLevel.nextRank.levelsRemaining === 1 ? "" : "s"} away
                      </span>
                    </div>
                    <span className="ss-prog-rank-rem wp-tabular">
                      {xpLevel.nextRank.xpRemaining.toLocaleString()} XP
                    </span>
                  </div>

                  <div className="ss-prog-journey">
                    <div className="ss-glass-bar ss-glass-bar--journey" aria-hidden="true">
                      <div
                        className="ss-glass-bar__fill"
                        style={{ width: `${Math.max(rankPct > 0 ? 4 : 0, rankPct)}%` }}
                      >
                        <span className="ss-glass-bar__bead" />
                      </div>
                    </div>
                    <div className="ss-prog-journey-meta wp-tabular">
                      <span>{xpLevel.rank.label} · Lv {xpLevel.rank.minLevel}</span>
                      <strong>{Math.round(rankPct)}%</strong>
                      <span>{xpLevel.nextRank.rank.label} · Lv {xpLevel.nextRank.rank.minLevel}</span>
                    </div>
                  </div>

                  <p className="ss-prog-rank-note">
                    {xpLevel.nextRank.rank.description}
                  </p>
                </div>
              );
            })() : (
              <div className="ss-prog-rank-card">
                <div className="ss-prog-rank-card-top">
                  <RankEmblem rankId={xpLevel.rank.id} accent={xpLevel.rank.accent} size={46} />
                  <div className="ss-prog-rank-card-copy">
                    <strong>Highest rank reached</strong>
                    <span>Continue growing lifetime Study XP beyond Level 100.</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="ss-prog-subpane">
            <div className="ss-prog-section-head">
              <span className="ss-prog-section-label">
                <span className="ss-prog-label-icon">
                  <GoogleIcon name="history" size={15} weight={500} />
                </span>
                Recent XP activity
              </span>
              {recentXPTransactions.length > 0 && (
                <span className="ss-prog-count-meta wp-tabular">
                  {recentXPTransactions.length} latest
                </span>
              )}
            </div>

            {recentXPTransactions.length === 0 ? (
              <div className="ss-prog-empty">
                <GoogleIcon name="schedule" size={20} weight={300} />
                <p>No Study XP recorded yet. Save a study session of 10 minutes or more to begin.</p>
              </div>
            ) : (
              <ul className="ss-prog-ledger">
                {recentXPTransactions.map((tx) => {
                  const { title, detail } = formatTransactionCopy(tx);
                  const isAch = tx.sourceType === "achievement";
                  return (
                    <li key={tx.id} className="ss-prog-ledger-row">
                      <span className={`ss-prog-ledger-icon ${isAch ? "is-highlight" : ""}`}>
                        <GoogleIcon
                          name={getTransactionIcon(tx)}
                          size={17}
                          weight={400}
                          filled={isAch}
                        />
                      </span>
                      <div className="ss-prog-ledger-copy">
                        <strong>{title}</strong>
                        <span>{detail}</span>
                      </div>
                      <span className={`ss-prog-ledger-xp wp-tabular ${tx.amount < 0 ? "is-negative" : isAch ? "is-highlight" : ""}`}>
                        {tx.amount > 0 ? `+${tx.amount}` : tx.amount} XP
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </section>

      <section aria-label="Study goals">
        <div className="ss-goal-pair">
          <article className="wp-card ss-goal-card">
            <div className="ss-goal-card-top">
              <span className="wp-kicker">Today's study target</span>
              <span className="ss-goal-card-icon"><Flame size={16} /></span>
            </div>
            <div className="ss-goal-number">{formatMinutes(todayMinutes)} <small>/ {formatMinutes(dailyGoal)}</small></div>
            <div className="wp-progress-track"><span className="wp-progress-fill" style={{ width: `${todayPercent}%` }} /></div>
            <div className="ss-goal-meta">
              <span>{todayMinutes >= dailyGoal ? "Today's target reached" : `${formatMinutes(Math.max(0, dailyGoal - todayMinutes))} remaining today`}</span>
              <strong>{todayPercent}%</strong>
            </div>
            <div className="ss-goal-adjust">
              <button className="wp-icon-btn" type="button" aria-label="Decrease daily target" onClick={() => changeDailyGoal(-15)} disabled={dailyGoal <= 15}><Minus size={14} /></button>
              <span>Daily target · {dailyGoal} min</span>
              <button className="wp-icon-btn" type="button" aria-label="Increase daily target" onClick={() => changeDailyGoal(15)} disabled={dailyGoal >= 360}><Plus size={14} /></button>
            </div>
          </article>

          <article className="wp-card ss-goal-card">
            <div className="ss-goal-card-top">
              <span className="wp-kicker">Rolling 7-day goal</span>
              <span className="ss-goal-card-icon"><Flame size={16} /></span>
            </div>
            <div className="ss-goal-number">{formatMinutes(weeklyProgress.weekMinutes)} <small>/ {formatMinutes(weeklyProgress.goalMinutes)}</small></div>
            <div className="wp-progress-track"><span className="wp-progress-fill" style={{ width: `${Math.min(100, weeklyProgress.percent)}%` }} /></div>
            <div className="ss-goal-meta">
              <span>{weeklyProgress.remainingMinutes > 0 ? `${formatMinutes(weeklyProgress.remainingMinutes)} remaining this week` : "Weekly target reached"}</span>
              <strong>{Math.min(100, weeklyProgress.percent)}%</strong>
            </div>
            <div className="ss-goal-adjust"><span>Last 7 days, including today</span><strong>{weeklyGoal}h target</strong></div>
          </article>
        </div>
      </section>

      <section className="wp-card ss-study-rhythm" aria-labelledby="ss-study-rhythm-title">
        <div className="ss-study-rhythm-head">
          <div className="ss-study-rhythm-title">
            <div className="wp-kicker">December 2026 – March 2027</div>
            <h2 id="ss-study-rhythm-title">Study Rhythm</h2>
            <p>Each day fills in 20% steps as you work towards its study target.</p>
          </div>
          <nav className="ss-study-month-nav" aria-label="Calendar month navigation">
            <button className="wp-icon-btn" type="button" aria-label="Previous month" disabled={monthIndex === 0} onClick={() => setMonthIndex((value) => Math.max(0, value - 1))}><ChevronLeft size={17} /></button>
            <strong aria-live="polite">{monthTitle}</strong>
            <button className="wp-icon-btn" type="button" aria-label="Next month" disabled={monthIndex === 3} onClick={() => setMonthIndex((value) => Math.min(3, value + 1))}><ChevronRight size={17} /></button>
          </nav>
        </div>

        <div className="ss-study-calendar" role="grid" aria-label={`${monthTitle} study calendar`}>
          {WEEKDAYS.map((weekday) => <span className="ss-study-weekday" role="columnheader" key={weekday}>{weekday}</span>)}
          {calendarCells.map((cell, index) => {
            if (!cell) return <span className="ss-study-day is-outside" aria-hidden="true" key={`empty-${index}`} />;
            const record = daily.get(cell.key);
            const minutes = record?.minutes ?? 0;
            const goal = goalHistory[cell.key] ?? dailyGoal;
            const fill = getFillLevel(minutes, goal);
            const future = cell.key > today;
            const isToday = cell.key === today;
            const labelDate = parseLocalDateKey(cell.key).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" });
            const classes = ["ss-study-day", fill === 0 ? "is-empty" : "is-partial", fill === 100 ? "is-complete" : "", future ? "is-future" : "", isToday ? "is-today" : ""].filter(Boolean).join(" ");
            return (
              <button key={cell.key} type="button" className={classes} style={{ "--day-fill": `${fill}%`, "--day-scale": fill / 100 } as CSSProperties} data-level={fill} disabled={future} aria-label={`${labelDate}: ${minutes} minutes studied, ${fill}% of daily target`} title={`${minutes} min studied · ${fill}% of daily target`}>
                <span className="ss-study-day-number">{cell.day}</span>
              </button>
            );
          })}
        </div>

        <div className="ss-study-legend" aria-label="Calendar fill legend">
          <span>Progress</span>
          {[20, 40, 60, 80, 100].map((level) => <span className="ss-study-legend-item" key={level}><i className="ss-study-legend-swatch" data-level={level} />{level}%</span>)}
          <span className="ss-study-legend-item"><i className="ss-study-legend-swatch" />No study</span>
        </div>
      </section>

      <section className="ss-milestones-section" aria-labelledby="ss-milestones-title">
        <div className="ss-goals-section-head">
          <div><div className="wp-kicker">Earn every one</div><h2 id="ss-milestones-title">Milestones</h2><p>{unlockedCount} of 24 unlocked · Built from genuine study records.</p></div>
        </div>
        <div className="ss-milestone-groups">
          {achievementGroups.map(({ category, items }) => {
            const earnedInGroup = items.filter((definition) => currentAchievements.get(definition.id)?.earned).length;
            return (
              <article className="wp-card ss-milestone-category" key={category}>
                <div className="ss-milestone-category-head"><h3>{category}</h3><span>{earnedInGroup} / {items.length} unlocked</span></div>
                <div className="ss-milestone-list">
                  {items.map((definition, index) => {
                    const achievement = currentAchievements.get(definition.id);
                    if (!achievement) return null;
                    const expanded = expandedAchievement === definition.id;
                    const progress = achievementProgress(achievement);
                    return (
                      <div key={definition.id}>
                        <button type="button" className={`ss-milestone-row rarity-${definition.rarity.toLowerCase().replaceAll(" ", "-")} ${achievement.earned ? "is-earned" : "is-locked"}`} aria-expanded={expanded} onClick={() => setExpandedAchievement(expanded ? null : definition.id)}>
                          <span className={`ss-milestone-emblem rarity-${definition.rarity.toLowerCase().replaceAll(" ", "-")}`} aria-hidden="true">{achievement.earned ? "✦" : <span className="ss-glass-lock" />}</span>
                          <span className="ss-milestone-copy">
                            <span className="ss-milestone-name">{String(index + 1).padStart(2, "0")} · {definition.title}</span>
                            <span className="ss-milestone-sub">{definition.rarity} · +{getAchievementXPReward(definition.rarity)} XP</span>
                          </span>
                          <span className="ss-milestone-status">{achievement.earned ? "Earned" : `${Math.round(progress)}%`}</span>
                        </button>
                        {expanded && (
                          <div className="ss-milestone-detail">
                            <strong>{definition.description}</strong>
                            {definition.rule}
                            {!achievement.earned && <><div className="wp-progress-track"><span className="wp-progress-fill" style={{ width: `${progress}%` }} /></div><span>{achievement.current} / {achievement.target} {achievement.unit}</span></>}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="ss-lifetime-section" aria-labelledby="ss-lifetime-title">
        <div className="ss-goals-section-head"><div><div className="wp-kicker">Everything you've built</div><h2 id="ss-lifetime-title">Lifetime Totals</h2></div></div>
        <div className="ss-lifetime-grid">
          <article className="wp-card ss-lifetime-card"><span className="ss-lifetime-label">Total study time</span><strong className="ss-lifetime-value">{formatMinutes(totalFocusedMinutes)}</strong></article>
          <article className="wp-card ss-lifetime-card"><span className="ss-lifetime-label">Total study days</span><strong className="ss-lifetime-value">{totalStudyDays}</strong></article>
          <article className="wp-card ss-lifetime-card"><span className="ss-lifetime-label">Current streak</span><strong className="ss-lifetime-value">{streak} {streak === 1 ? "day" : "days"}</strong></article>
          <article className="wp-card ss-lifetime-card"><span className="ss-lifetime-label">Cards recalled</span><strong className="ss-lifetime-value">{recalledCards}</strong></article>
          <article className="wp-card ss-lifetime-card"><span className="ss-lifetime-label">Subjects explored</span><strong className="ss-lifetime-value">{exploredSubjects}</strong></article>
          <article className="wp-card ss-lifetime-card"><span className="ss-lifetime-label">Tasks completed</span><strong className="ss-lifetime-value">{completedTasks}</strong></article>
        </div>
      </section>

      <div className="ss-preview-footer">
        <button
          type="button"
          className="ss-preview-toggle"
          aria-expanded={controlPanelOpen}
          aria-controls="ss-achievement-control-panel"
          onClick={() => setControlPanelOpen((open) => !open)}
        >
          {controlPanelOpen ? "Close control panel" : "Control panel"}
        </button>

        <AnimatePresence>
          {controlPanelOpen && (
            <motion.section
              id="ss-achievement-control-panel"
              className="wp-card ss-preview-panel"
              aria-label="Temporary achievement animation control panel"
              initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            >
              <div className="ss-preview-panel-head">
                <div>
                  <strong>Achievement reveal control panel</strong>
                  <span>Temporary preview · plays animations without changing progress or unlocks</span>
                </div>
                <div className="ss-preview-panel-actions">
                  <button
                    type="button"
                    className="ss-preview-chip-btn is-active"
                    onClick={() => {
                      const starter = ACHIEVEMENT_DEFINITIONS.find((def) => def.rarity === "Common");
                      if (!starter) return;
                      dispatchAchievementPreview({
                        achievementId: starter.id,
                        soundEnabled: previewSound,
                        showcase: true,
                      });
                    }}
                  >
                    Play all 7 tiers
                  </button>
                  <button
                    type="button"
                    className={`ss-preview-chip-btn ${previewSound ? "is-active" : ""}`}
                    onClick={() => setPreviewSound((on) => !on)}
                  >
                    Sound: {previewSound ? "On" : "Off"}
                  </button>
                  <button
                    type="button"
                    className="ss-preview-chip-btn"
                    onClick={() => setControlPanelOpen(false)}
                  >
                    Close
                  </button>
                </div>
              </div>

              <div className="ss-preview-tiers" role="group" aria-label="Preview by rarity tier">
                <span className="ss-preview-tier-label">Play by tier</span>
                {RARITY_TIERS.map(({ rarity, swatch }) => {
                  const sample = ACHIEVEMENT_DEFINITIONS.find((def) => def.rarity === rarity);
                  if (!sample) return null;
                  return (
                    <button
                      key={rarity}
                      type="button"
                      className="ss-preview-tier-btn"
                      style={{ "--tier-swatch": swatch } as CSSProperties}
                      onClick={() =>
                        dispatchAchievementPreview({
                          achievementId: sample.id,
                          soundEnabled: previewSound,
                        })
                      }
                    >
                      <span className="ss-preview-tier-swatch" aria-hidden="true" />
                      {rarity}
                    </button>
                  );
                })}
              </div>

              <div className="ss-preview-grid" role="list" aria-label="Preview all 24 achievements">
                {ACHIEVEMENT_DEFINITIONS.map((def, idx) => (
                  <button
                    key={def.id}
                    type="button"
                    role="listitem"
                    className="ss-preview-item"
                    onClick={() =>
                      dispatchAchievementPreview({
                        achievementId: def.id,
                        soundEnabled: previewSound,
                      })
                    }
                  >
                    <span className="ss-preview-item-copy">
                      <strong>{String(idx + 1).padStart(2, "0")} · {def.title}</strong>
                      <span>{def.category} · {def.rarity}</span>
                    </span>
                    <span className="ss-preview-item-play">Play</span>
                  </button>
                ))}
              </div>
            </motion.section>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}

import { useMemo, useState, type CSSProperties } from "react";
import { motion } from "framer-motion";
import { ChevronLeft, ChevronRight, Flame, Minus, Plus } from "@/components/AppleIcons";
import { PAGE_TRANSITION } from "@/components/MotionPrimitives";
import { useWorkspace } from "@/context/WorkspaceContext";
import { formatMinutes, parseLocalDateKey, todayKey, toLocalDateKey } from "@/utils/dates";
import { ACHIEVEMENT_DEFINITIONS } from "@/utils/achievements";
import type { EvaluatedAchievement } from "@/types/study";
import "./goals-redesign.css";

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

export function GoalsPage() {
  const { snapshot, weeklyProgress, todayMinutes, streak, achievements, updatePreferences } = useWorkspace();
  const { dailyGoal, weeklyGoal, reducedMotion } = snapshot.preferences;
  const today = todayKey();
  const [monthIndex, setMonthIndex] = useState(0);
  const [expandedAchievement, setExpandedAchievement] = useState<string | null>(null);
  const goalHistory = snapshot.dailyGoalHistory ?? {};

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
              <button key={cell.key} type="button" className={classes} style={{ "--day-fill": `${fill}%` } as CSSProperties} data-level={fill} disabled={future} aria-label={`${labelDate}: ${minutes} minutes studied, ${fill}% of daily target`} title={`${minutes} min studied · ${fill}% of daily target`}>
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
                            <span className="ss-milestone-sub">{definition.rarity}</span>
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
    </motion.div>
  );
}

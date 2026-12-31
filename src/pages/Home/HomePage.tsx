import { motion } from "framer-motion";
import {
  ArrowRight,
  BookOpen,
  CalendarCheck2,
  Clock,
  Flame,
  Layers,
  Play,
  Plus,
  Target,
} from "@/components/AppleIcons";
import { useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { LoadingSlot } from "@/components/BookLoader";
import { GlassCoat } from "@/components/GlassCoat";
import { APPLE_EASE_SMOOTH, APPLE_SPRING_SETTLE, APPLE_SPRING_SNAPPY, PAGE_TRANSITION } from "@/components/MotionPrimitives";
import { useWorkspace } from "@/context/WorkspaceContext";
import { SUBJECT_COLORS } from "@/utils/constants";
import {
  diffCalendarDays,
  formatHeadingDate,
  formatMinutes,
  formatShortDate,
  isValidDateKey,
  todayKey,
} from "@/utils/dates";

export function HomePage() {
  const navigate = useNavigate();
  const {
    snapshot,
    dailyActivity,
    weeklyProgress,
    streak,
    subjectSummaries,
    weakestSubject,
    alerts,
    nextUsefulStep,
    recentActivity,
    revisionQueue,
    openNewSessionModal,
    openSessionForTask,
    openEditSessionModal,
    scheduleRevisionForTomorrow,
    clearSampleData,
  } = useWorkspace();

  const [activeDayKey, setActiveDayKey] = useState<string | null>(null);
  const [chartInteracted, setChartInteracted] = useState(false);
  const scrubbingRef = useRef(false);
  const barsRef = useRef<HTMLDivElement>(null);

  const currentToday = todayKey();
  const todayTasks = snapshot.tasks.filter((t) => t.due === currentToday);
  const completedTodayTasks = todayTasks.filter((t) => t.done).length;
  const dueRevisionsCount = revisionQueue.overdue.length + revisionQueue.dueToday.length;

  const examCountdown = (() => {
    const exam = snapshot.preferences.examDate;
    if (!isValidDateKey(exam)) return null;
    const diff = diffCalendarDays(currentToday, exam);
    if (diff > 1) return `${diff} days to exam`;
    if (diff === 1) return "1 day to exam";
    if (diff === 0) return "Exam day today";
    return null;
  })();

  const activeSubjectsThisWeek = subjectSummaries
    .filter((s) => s.weekMinutes > 0)
    .sort((a, b) => b.weekMinutes - a.weekMinutes)
    .slice(0, 5);

  const shouldReduceMotion = snapshot.preferences.reducedMotion;

  const clampedPct = Math.min(100, Math.max(0, weeklyProgress.percent));
  const ringRadius = 38;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - clampedPct / 100);

  const alertPriority = { warning: 0, info: 1, positive: 2 } as const;
  const prioritizedAlerts = [...alerts].sort(
    (a, b) => alertPriority[a.severity] - alertPriority[b.severity],
  );
  const inspectedDay = activeDayKey
    ? dailyActivity.days.find((d) => d.dateKey === activeDayKey) ?? null
    : null;

  const selectDayFromPointer = (clientX: number) => {
    const rect = barsRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const ratio = Math.min(0.999, Math.max(0, (clientX - rect.left) / rect.width));
    const idx = Math.min(
      dailyActivity.days.length - 1,
      Math.max(0, Math.floor(ratio * dailyActivity.days.length)),
    );
    const day = dailyActivity.days[idx];
    if (day && day.dateKey !== activeDayKey) {
      setActiveDayKey(day.dateKey);
    }
  };

  const handleBarsPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    scrubbingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    selectDayFromPointer(e.clientX);
  };

  const handleBarsPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!scrubbingRef.current) return;
    selectDayFromPointer(e.clientX);
  };

  const handleBarsPointerEnd = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (scrubbingRef.current) {
      scrubbingRef.current = false;
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  };

  return (
    <motion.div
      className="wp-page"
      initial={shouldReduceMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={PAGE_TRANSITION}
    >
      {/* Editorial Hero with integrated Weekly Goal Ring (single-level composition) */}
      <section
        className="wp-card wp-hero ss-coat-host"
        aria-label="Study overview"
      >
        <GlassCoat variant="card" />
        <div>
          <div className="wp-hero-meta">
            <span>{formatHeadingDate()}</span>
            {examCountdown && (
              <>
                <span aria-hidden="true">·</span>
                <strong>{examCountdown}</strong>
              </>
            )}
          </div>
          <h1>A calm pace builds real momentum.</h1>
          <p>
            Track focused hours across your rolling week, spot confidence dips early, and
            pick your next revision block with clarity.
          </p>

          <div className="wp-hero-actions">
            <button
              type="button"
              className="wp-btn wp-btn-primary"
              onClick={() => openNewSessionModal()}
            >
              <Plus size={16} />
              <span>Log a study session</span>
            </button>
            <Link to="/log" className="wp-btn wp-btn-secondary">
              <span>Study history</span>
              <ArrowRight size={15} />
            </Link>
            <Link to="/tracker" className="wp-btn wp-btn-ghost">
              <Play size={14} />
              <span>Start timer</span>
            </Link>
          </div>
        </div>

        <Link
          to="/goals"
          className="wp-hero-ring-link"
          aria-label={`Weekly study goal: ${weeklyProgress.percent}% complete (${formatMinutes(
            weeklyProgress.weekMinutes,
          )} of ${snapshot.preferences.weeklyGoal}h)`}
        >
          <div style={{ position: "relative", width: 88, height: 88, flexShrink: 0 }}>
            <svg width="88" height="88" viewBox="0 0 88 88" aria-hidden="true">
              <defs>
                <linearGradient id="wp-goal-ring-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="var(--wp-cobalt)" stopOpacity="0.88" />
                  <stop offset="100%" stopColor="var(--wp-gold)" stopOpacity="1" />
                </linearGradient>
              </defs>
              <circle
                cx="44"
                cy="44"
                r={ringRadius}
                fill="none"
                stroke="var(--wp-border-strong)"
                strokeOpacity="0.45"
                strokeWidth="6.5"
              />
              <motion.circle
                cx="44"
                cy="44"
                r={ringRadius}
                fill="none"
                stroke="url(#wp-goal-ring-grad)"
                strokeWidth="6.5"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                initial={shouldReduceMotion ? false : { strokeDashoffset: ringCircumference }}
                animate={{ strokeDashoffset: ringOffset }}
                transition={{ duration: 1.15, delay: 0.16, ease: APPLE_EASE_SMOOTH }}
                transform="rotate(-90 44 44)"
              />
            </svg>
            <span
              className="wp-mono"
              style={{
                position: "absolute",
                inset: 0,
                display: "grid",
                placeItems: "center",
                fontSize: "0.96rem",
                fontWeight: 700,
              }}
            >
              {weeklyProgress.percent}%
            </span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
            <span style={{ fontSize: "0.76rem", fontWeight: 600, color: "var(--wp-ink-muted)" }}>
              Weekly goal
            </span>
            <strong className="wp-tabular" style={{ fontSize: "1.1rem", fontFamily: "var(--wp-font-display)" }}>
              {formatMinutes(weeklyProgress.weekMinutes)}
            </strong>
            <span className="wp-tabular" style={{ fontSize: "0.79rem", color: "var(--wp-ink-muted)" }}>
              of {snapshot.preferences.weeklyGoal}h target
            </span>
          </div>
        </Link>
      </section>

      {snapshot.showSample && (
        <div className="wp-sample-strip" role="note">
          <div className="wp-sample-copy">
            <strong>Sample workspace active</strong>
            <span aria-hidden="true">·</span>
            <span>Starter study sessions are loaded so trends are clear on first launch.</span>
          </div>
          <button type="button" className="wp-link-btn" onClick={clearSampleData}>
            Remove sample data
          </button>
        </div>
      )}

      {/* Data-driven signals: weakest subject + actionable alerts (IAIB F5/F6). */}
      <motion.section
        className="wp-card ss-dashboard-signals"
        aria-labelledby="dashboard-signals-title"
        initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="wp-card-head">
          <div>
            <h2 id="dashboard-signals-title">Study signals</h2>
            <p>{alerts.length} live signal{alerts.length === 1 ? "" : "s"} from your saved study records.</p>
          </div>
          <Link to="/insights" className="wp-link-btn">View insights <ArrowRight size={14} /></Link>
        </div>
        <div className="ss-dashboard-signals-grid">
          <div className="ss-weakest-subject" aria-live="polite">
            <span className="ss-signal-eyebrow">FOCUS SUBJECT</span>
            {weakestSubject ? (
              <>
                <strong>{weakestSubject.name}</strong>
                <span>Average confidence {weakestSubject.averageConfidence?.toFixed(1) ?? "—"} / 5{weakestSubject.sessionCount ? ` · ${weakestSubject.sessionCount} session${weakestSubject.sessionCount === 1 ? "" : "s"}` : ""}</span>
                <Link to={`/subjects/${encodeURIComponent(weakestSubject.name)}`} className="wp-link-btn">Review subject <ArrowRight size={14} /></Link>
              </>
            ) : (
              <>
                <strong>Build your baseline</strong>
                <span>Log a session with a confidence rating to identify your focus subject.</span>
                <button type="button" className="wp-link-btn" onClick={() => openNewSessionModal()}>Log a session <ArrowRight size={14} /></button>
              </>
            )}
          </div>
          <div className="ss-alert-list" aria-label="Smart study alerts" aria-live="polite">
            {prioritizedAlerts.slice(0, 4).map((alert) => (
              <article className={`ss-alert-item is-${alert.severity}`} key={alert.id}>
                <span className="ss-alert-mark" aria-hidden="true" />
                <div className="ss-alert-copy">
                  <span className="ss-alert-status">{alert.severity === "warning" ? "Needs attention" : alert.severity === "positive" ? "On track" : "Heads up"}</span>
                  <h3>{alert.title}</h3>
                  <p>{alert.message}</p>
                  <Link to={alert.actionTo} className="wp-link-btn">{alert.actionLabel} <ArrowRight size={13} /></Link>
                </div>
              </article>
            ))}
          </div>
        </div>
      </motion.section>
      {/* 4-column KPI strip */}
      <section className="wp-kpi-grid" aria-label="Rolling weekly metrics">
        <article className="wp-card wp-kpi-card">
          <div className="wp-kpi-top">
            <span>Study time · rolling 7 days</span>
            <span className="wp-kpi-icon">
              <Clock size={16} />
            </span>
          </div>
          <div className="wp-kpi-value wp-tabular">
            {formatMinutes(weeklyProgress.weekMinutes)}
          </div>
          <div className="wp-kpi-foot">
            <div className="wp-progress-track" aria-hidden="true">
              <span
                className="wp-progress-fill"
                style={{ width: `${Math.min(100, weeklyProgress.percent)}%` }}
              />
            </div>
            <span className="wp-tabular">
              {weeklyProgress.percent}% of {snapshot.preferences.weeklyGoal}h weekly goal
            </span>
          </div>
        </article>

        <article className="wp-card wp-kpi-card">
          <div className="wp-kpi-top">
            <span>Active days</span>
            <span className="wp-kpi-icon">
              <CalendarCheck2 size={16} />
            </span>
          </div>
          <div className="wp-kpi-value wp-tabular">
            {dailyActivity.activeDays}
            <small> / 7</small>
          </div>
          <div className="wp-kpi-foot">
            <span>{formatShortDate(dailyActivity.startKey)} – {formatShortDate(dailyActivity.endKey)}</span>
            <div className="wp-mini-week" aria-hidden="true">
              {dailyActivity.days.map((d) => (
                <span
                  key={d.dateKey}
                  title={`${d.shortLabel}: ${formatMinutes(d.minutes)}`}
                  className={`wp-mini-week-bar ${d.minutes > 0 ? "is-active" : ""} ${d.isToday ? "is-today" : ""}`.trim()}
                />
              ))}
            </div>
          </div>
        </article>

        <article className="wp-card wp-kpi-card">
          <div className="wp-kpi-top">
            <span>Current streak</span>
            <span className="wp-kpi-icon gold">
              <Flame size={16} />
            </span>
          </div>
          <div className="wp-kpi-value wp-tabular">
            {streak}
            <small> {streak === 1 ? "day" : "days"}</small>
          </div>
          <div className="wp-kpi-foot">
            <span>
              {streak >= 3 ? "Steady daily rhythm" : streak > 0 ? "Keep the streak going today" : "Log a session to start"}
            </span>
          </div>
        </article>

        <article className="wp-card wp-kpi-card">
          <div className="wp-kpi-top">
            <span>Average confidence</span>
            <span className="wp-kpi-icon emerald">
              <Target size={16} />
            </span>
          </div>
          <div className="wp-kpi-value wp-tabular">
            {weeklyProgress.averageConfidence !== null
              ? weeklyProgress.averageConfidence.toFixed(1)
              : "—"}
            <small> / 5</small>
          </div>
          <div className="wp-kpi-foot">
            <span className="wp-tabular">
              {weeklyProgress.sessionCount} session{weeklyProgress.sessionCount === 1 ? "" : "s"} this week
            </span>
          </div>
        </article>
      </section>

      {/* Main Dashboard Grid */}
      <div className="wp-dashboard-grid">
        {/* Rolling 7-Day Daily Activity Chart with 1:1 Pointer Scrubbing */}
        <section className="wp-card" aria-labelledby="weekly-chart-title">
          <div className="wp-card-head">
            <div>
              <h2 id="weekly-chart-title">Rolling 7-day activity</h2>
              <p>
                {inspectedDay
                  ? `${inspectedDay.shortLabel}: ${formatMinutes(inspectedDay.minutes)} (${inspectedDay.sessionCount} session${
                      inspectedDay.sessionCount === 1 ? "" : "s"
                    })`
                  : `Daily study minutes from ${formatShortDate(dailyActivity.startKey)} to ${formatShortDate(
                      dailyActivity.endKey,
                    )}`}
              </p>
            </div>
            <span className="wp-mono" style={{ fontSize: "0.86rem", fontWeight: 700, color: inspectedDay ? "var(--wp-cobalt)" : "var(--wp-ink)" }}>
              {inspectedDay ? formatMinutes(inspectedDay.minutes) : formatMinutes(dailyActivity.totalMinutes)}
            </span>
          </div>

          <LoadingSlot
            panelKey="home-weekly-chart"
            durationMs={0}
            minHeight={214}
            size="sm"
            label="Loading activity…"
            reducedMotion={shouldReduceMotion}
          >
          <div
            className="wp-chart-wrap"
            role="img"
            aria-label={`Seven-day study chart: ${dailyActivity.days
              .map((d) => `${d.dayLabel} ${formatMinutes(d.minutes)}`)
              .join(", ")}. Total ${formatMinutes(dailyActivity.totalMinutes)} across ${
              dailyActivity.activeDays
            } active days.`}
          >
            <div className="wp-chart-y wp-mono" aria-hidden="true">
              <span>{Math.ceil(dailyActivity.maxMinutes / 60)}h</span>
              <span>{Math.round(dailyActivity.maxMinutes / 2)}m</span>
              <span>0m</span>
            </div>

            <div
              ref={barsRef}
              className="wp-chart-bars"
              onPointerDown={(e) => {
                if (!chartInteracted) setChartInteracted(true);
                handleBarsPointerDown(e);
              }}
              onPointerMove={handleBarsPointerMove}
              onPointerUp={handleBarsPointerEnd}
              onPointerCancel={handleBarsPointerEnd}
              onMouseLeave={() => {
                if (!scrubbingRef.current) setActiveDayKey(null);
              }}
            >
              {dailyActivity.days.map((day, idx) => {
                const pct =
                  day.minutes > 0
                    ? Math.max(10, Math.round((day.minutes / dailyActivity.maxMinutes) * 100))
                    : 4;
                const isActive = activeDayKey === day.dateKey;
                return (
                  <div
                    className="wp-chart-col"
                    key={day.dateKey}
                    onMouseEnter={() => {
                      if (!chartInteracted) setChartInteracted(true);
                      if (!scrubbingRef.current) setActiveDayKey(day.dateKey);
                    }}
                  >
                    <div className="wp-chart-bar-slot">
                      <span
                        className={`wp-chart-tooltip wp-tabular ${isActive ? "is-visible" : ""} ${
                          idx === 0 ? "align-start" : idx === dailyActivity.days.length - 1 ? "align-end" : ""
                        }`.trim()}
                        style={{ bottom: `calc(${pct}% + 10px)` }}
                        aria-hidden="true"
                      >
                        <strong>{day.isToday ? "Today" : day.dayLabel}</strong>
                        <span>{formatMinutes(day.minutes)}</span>
                        {day.sessionCount > 0 && (
                          <small>
                            {day.sessionCount} {day.sessionCount === 1 ? "session" : "sessions"}
                          </small>
                        )}
                      </span>
                      <motion.div
                        className={`wp-chart-bar ${day.isToday ? "today" : ""} ${isActive ? "active" : ""} ${
                          day.minutes === 0 ? "zero" : ""
                        }`}
                        style={{ height: `${pct}%`, transformOrigin: "bottom center" }}
                        initial={shouldReduceMotion ? false : { scaleY: 0.08, opacity: 0.4 }}
                        animate={{
                          scaleY: isActive && !shouldReduceMotion ? 1.04 : 1,
                          scaleX: isActive && !shouldReduceMotion ? 1.06 : 1,
                          opacity: 1,
                        }}
                        transition={
                          isActive
                            ? APPLE_SPRING_SNAPPY
                            : { ...APPLE_SPRING_SETTLE, delay: chartInteracted ? 0 : idx * 0.055 }
                        }
                      />
                    </div>
                    <span className={`wp-chart-day ${day.isToday ? "today" : ""} ${isActive ? "active" : ""}`}>
                      {day.isToday ? "Today" : day.dayLabel}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="wp-chart-caption">
            <span>
              Drag or hover across bars · {dailyActivity.activeDays} active {dailyActivity.activeDays === 1 ? "day" : "days"}
            </span>
            <Link to="/goals" className="wp-link-btn">
              Adjust goal <ArrowRight size={14} />
            </Link>
          </div>
          </LoadingSlot>
        </section>

        {/* Subject Distribution */}
        <section className="wp-card" aria-labelledby="subject-dist-title">
          <div className="wp-card-head">
            <div>
              <h2 id="subject-dist-title">Time by subject</h2>
              <p>Rolling 7-day breakdown</p>
            </div>
            <Link to="/insights" className="wp-link-btn">
              Insights <ArrowRight size={14} />
            </Link>
          </div>

          <LoadingSlot
            panelKey="home-subject-dist"
            durationMs={0}
            minHeight={180}
            size="sm"
            label="Loading breakdown…"
            reducedMotion={shouldReduceMotion}
          >
          {activeSubjectsThisWeek.length > 0 ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              {activeSubjectsThisWeek.map((subject) => {
                const palette = SUBJECT_COLORS[subject.name] ?? {
                  cobalt: "var(--wp-cobalt)",
                  tint: "var(--wp-cobalt-soft)",
                  badge: "var(--wp-cobalt)",
                };
                const sharePct = weeklyProgress.weekMinutes
                  ? Math.round((subject.weekMinutes / weeklyProgress.weekMinutes) * 100)
                  : 0;
                return (
                  <div key={subject.name}>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        fontSize: "0.87rem",
                        marginBottom: 6,
                      }}
                    >
                      <Link
                        to={`/subjects/${encodeURIComponent(subject.name)}`}
                        className="wp-subject-name-link"
                      >
                        {subject.name}
                      </Link>
                      <span className="wp-tabular" style={{ color: "var(--wp-ink-muted)" }}>
                        <strong style={{ color: "var(--wp-ink)" }}>
                          {formatMinutes(subject.weekMinutes)}
                        </strong>{" "}
                        · {sharePct}%
                      </span>
                    </div>
                    <div className="wp-progress-track">
                      <span
                        className="wp-progress-fill"
                        style={{
                          width: `${sharePct}%`,
                          background: palette.cobalt,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="wp-empty">
              <span className="wp-empty-icon" aria-hidden="true">
                <Clock size={18} />
              </span>
              <strong>No weekly subjects yet</strong>
              <p>Log a study session to see how your hours distribute across subjects.</p>
              <button
                type="button"
                className="wp-btn wp-btn-secondary"
                onClick={() => openNewSessionModal()}
              >
                <Plus size={15} /> Log first session
              </button>
            </div>
          )}
          </LoadingSlot>
        </section>

        {/* Recent Activity (sorted newest by study date) */}
        <section className="wp-card" aria-labelledby="recent-activity-title">
          <div className="wp-card-head">
            <div>
              <h2 id="recent-activity-title">Recent activity</h2>
              <p>Ordered by study date, newest first</p>
            </div>
            <Link to="/log" className="wp-link-btn">
              View all <ArrowRight size={14} />
            </Link>
          </div>

          {recentActivity.length > 0 ? (
            <div className="wp-list">
              {recentActivity.map((session) => {
                const palette = SUBJECT_COLORS[session.subject] ?? {
                  cobalt: "var(--wp-cobalt)",
                  tint: "var(--wp-cobalt-soft)",
                  badge: "var(--wp-cobalt)",
                };
                return (
                  <div className="wp-row" key={session.id}>
                    <div className="wp-row-main">
                      <span
                        className="wp-subject-dot"
                        style={{ background: palette.tint, color: palette.cobalt }}
                        aria-hidden="true"
                      >
                        {session.subject[0]}
                      </span>
                      <div className="wp-row-text">
                        <strong>{session.subject}</strong>
                        <span>
                          {session.topic} · {session.mode} · {formatShortDate(session.date)}
                        </span>
                      </div>
                    </div>
                    <div className="wp-row-right">
                      <span className="wp-mono" style={{ fontSize: "0.85rem", fontWeight: 600 }}>
                        {formatMinutes(session.minutes)}
                      </span>
                      <button
                        type="button"
                        className="wp-link-btn"
                        onClick={() => openEditSessionModal(session)}
                      >
                        Edit
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="wp-empty">
              <span className="wp-empty-icon" aria-hidden="true">
                <BookOpen size={18} />
              </span>
              <strong>No sessions logged yet</strong>
              <p>Start by recording your latest study block to build momentum.</p>
            </div>
          )}
        </section>

        {/* Next Step, Spaced Revision Queue & Daily Plan */}
        <section className="wp-card" aria-labelledby="next-step-title">
          <div className="wp-card-head">
            <div>
              <h2 id="next-step-title">Next useful step</h2>
              <p>Deterministic priority from your revisions, plan, and confidence</p>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "flex-start",
              gap: 12,
              paddingBottom: 14,
              borderBottom: "1px solid var(--wp-border)",
            }}
          >
            <span className="wp-kpi-icon gold" style={{ flexShrink: 0 }}>
              <BookOpen size={17} />
            </span>
            <div style={{ minWidth: 0 }}>
              <strong style={{ display: "block", fontSize: "0.95rem" }}>
                {nextUsefulStep.title}
              </strong>
              <p
                style={{
                  margin: "4px 0 10px",
                  fontSize: "0.84rem",
                  color: "var(--wp-ink-secondary)",
                  lineHeight: 1.48,
                }}
              >
                {nextUsefulStep.reason}
              </p>
              <button
                type="button"
                className="wp-link-btn"
                onClick={() => {
                  if (nextUsefulStep.actionKind === "navigate" && nextUsefulStep.to) {
                    navigate(nextUsefulStep.to, { state: nextUsefulStep.routeState });
                  } else if (nextUsefulStep.actionKind === "log-task") {
                    const matched = snapshot.tasks.find((t) => t.id === nextUsefulStep.taskId);
                    if (matched) {
                      openSessionForTask(matched);
                    } else {
                      openNewSessionModal({
                        subject: nextUsefulStep.subject,
                        minutes: nextUsefulStep.suggestedMinutes,
                        topic: nextUsefulStep.topic,
                        taskId: nextUsefulStep.taskId,
                      });
                    }
                  } else if (nextUsefulStep.actionKind === "log-subject") {
                    openNewSessionModal({ subject: nextUsefulStep.subject });
                  } else if (
                    nextUsefulStep.actionKind === "schedule-revision" &&
                    nextUsefulStep.subject &&
                    nextUsefulStep.topic
                  ) {
                    scheduleRevisionForTomorrow(
                      nextUsefulStep.subject,
                      nextUsefulStep.topic,
                      nextUsefulStep.confidence ?? 2,
                      {
                        subjectId: nextUsefulStep.subjectId,
                        chapterId: nextUsefulStep.chapterId,
                        topicId: nextUsefulStep.topicId,
                      },
                    );
                  } else {
                    openNewSessionModal({ minutes: nextUsefulStep.suggestedMinutes });
                  }
                }}
              >
                {nextUsefulStep.actionLabel} <ArrowRight size={14} />
              </button>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
              padding: "14px 0",
              borderBottom: "1px solid var(--wp-border)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span className="wp-kpi-icon" style={{ flexShrink: 0 }}>
                <Layers size={16} />
              </span>
              <div>
                <strong style={{ display: "block", fontSize: "0.9rem" }}>Spaced revision</strong>
                <span className="wp-tabular" style={{ fontSize: "0.81rem", color: "var(--wp-ink-muted)" }}>
                  {dueRevisionsCount > 0
                    ? `${dueRevisionsCount} topic${dueRevisionsCount === 1 ? "" : "s"} due for review`
                    : "All scheduled topics caught up"}
                </span>
              </div>
            </div>
            <Link to="/recall" className="wp-btn wp-btn-secondary wp-btn-compact">
              Review <ArrowRight size={14} />
            </Link>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
              paddingTop: 14,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span className="wp-kpi-icon emerald" style={{ flexShrink: 0 }}>
                <CalendarCheck2 size={16} />
              </span>
              <div>
                <strong style={{ display: "block", fontSize: "0.9rem" }}>Today&apos;s plan</strong>
                <span className="wp-tabular" style={{ fontSize: "0.81rem", color: "var(--wp-ink-muted)" }}>
                  {completedTodayTasks} of {todayTasks.length} tasks completed
                </span>
              </div>
            </div>
            <Link to="/plan" className="wp-btn wp-btn-secondary wp-btn-compact">
              View plan <ArrowRight size={14} />
            </Link>
          </div>
        </section>
      </div>
    </motion.div>
  );
}

import { motion } from "framer-motion";
import { ArrowRight, Clock, Edit3, Minus, Plus, Trash2 } from "@/components/AppleIcons";
import { useEffect, useMemo, useState, type KeyboardEvent } from "react";
import { Link } from "react-router-dom";
import { GlassCoat } from "@/components/GlassCoat";
import { PAGE_TRANSITION } from "@/components/MotionPrimitives";
import { useWorkspace } from "@/context/WorkspaceContext";
import { formatMinutes, todayKey, toLocalDateKey } from "@/utils/dates";
import "./daily-plan.css";

const MIN_SESSION_TARGET = 1;
const MAX_SESSION_TARGET = 20;
const MIN_MINUTE_TARGET = 15;
const MAX_MINUTE_TARGET = 360;
const MINUTE_STEP = 15;

function getSessionTimestamp(session: {
  startedAt?: number;
  createdAt?: number | string;
  date: string;
}): number {
  if (typeof session.startedAt === "number" && Number.isFinite(session.startedAt) && session.startedAt > 0) {
    return session.startedAt;
  }
  if (typeof session.createdAt === "number" && Number.isFinite(session.createdAt) && session.createdAt > 0) {
    return session.createdAt;
  }
  if (typeof session.createdAt === "string") {
    const parsed = Date.parse(session.createdAt);
    if (Number.isFinite(parsed)) return parsed;
  }
  const parsedDate = Date.parse(session.date);
  return Number.isFinite(parsedDate) ? parsedDate : 0;
}

function formatReadableDuration(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;
  const hourLabel = hours === 1 ? "1 hour" : `${hours} hours`;
  const minLabel = mins === 1 ? "1 minute" : `${mins} minutes`;
  if (hours && mins) return `${hourLabel} ${minLabel}`;
  if (hours) return hourLabel;
  return minLabel;
}

function sanitizeTarget(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, Math.round(value)));
}

export function DailyPlanPage() {
  const {
    snapshot,
    updatePreferences,
    openNewSessionModal,
    openEditSessionModal,
    deleteSession,
  } = useWorkspace();

  const [currentToday, setCurrentToday] = useState(() => todayKey());
  useEffect(() => {
    const syncDate = () => {
      const next = todayKey();
      setCurrentToday((prev) => (prev === next ? prev : next));
    };
    const intervalId = window.setInterval(syncDate, 60_000);
    document.addEventListener("visibilitychange", syncDate);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", syncDate);
    };
  }, []);

  const rawSessionGoal = snapshot.preferences.dailySessionGoal;
  const rawMinuteGoal = snapshot.preferences.dailyGoal;
  const sessionGoal = Number.isFinite(rawSessionGoal) && rawSessionGoal > 0
    ? Math.max(MIN_SESSION_TARGET, Math.min(MAX_SESSION_TARGET, Math.round(rawSessionGoal)))
    : 0;
  const minuteGoal = Number.isFinite(rawMinuteGoal) && rawMinuteGoal > 0
    ? Math.max(MIN_MINUTE_TARGET, Math.min(MAX_MINUTE_TARGET, Math.round(rawMinuteGoal)))
    : 0;

  const [sessionsDraft, setSessionsDraft] = useState(String(sessionGoal || 3));
  const [minutesDraft, setMinutesDraft] = useState(String(minuteGoal || 90));

  useEffect(() => {
    if (sessionGoal > 0) setSessionsDraft(String(sessionGoal));
  }, [sessionGoal]);

  useEffect(() => {
    if (minuteGoal > 0) setMinutesDraft(String(minuteGoal));
  }, [minuteGoal]);

  const commitSessionTarget = (nextValue: number) => {
    const clamped = sanitizeTarget(
      nextValue,
      MIN_SESSION_TARGET,
      MAX_SESSION_TARGET,
      sessionGoal || 3,
    );
    setSessionsDraft(String(clamped));
    if (clamped !== snapshot.preferences.dailySessionGoal) {
      updatePreferences({ dailySessionGoal: clamped });
    }
  };

  const commitMinuteTarget = (nextValue: number) => {
    const clamped = sanitizeTarget(
      nextValue,
      MIN_MINUTE_TARGET,
      MAX_MINUTE_TARGET,
      minuteGoal || 90,
    );
    setMinutesDraft(String(clamped));
    if (clamped !== snapshot.preferences.dailyGoal) {
      updatePreferences({ dailyGoal: clamped });
    }
  };

  const commitSessionDraft = () => {
    const trimmed = sessionsDraft.trim();
    if (!trimmed) {
      setSessionsDraft(String(sessionGoal || 3));
      return;
    }
    commitSessionTarget(Number(trimmed));
  };

  const commitMinuteDraft = () => {
    const trimmed = minutesDraft.trim();
    if (!trimmed) {
      setMinutesDraft(String(minuteGoal || 90));
      return;
    }
    commitMinuteTarget(Number(trimmed));
  };

  const handleDraftKeyDown = (event: KeyboardEvent<HTMLInputElement>, onCancel: () => void) => {
    if (event.key === "Enter") {
      event.currentTarget.blur();
    } else if (event.key === "Escape") {
      onCancel();
      event.currentTarget.blur();
    }
  };

  const todaySessions = useMemo(
    () =>
      snapshot.sessions
        .filter((session) => !session.sample && toLocalDateKey(session.date) === currentToday)
        .sort((a, b) => getSessionTimestamp(a) - getSessionTimestamp(b)),
    [snapshot.sessions, currentToday],
  );

  const sessionCount = todaySessions.length;
  const todayMinutes = useMemo(
    () =>
      todaySessions.reduce(
        (sum, session) => sum + (Number.isFinite(session.minutes) ? session.minutes : 0),
        0,
      ),
    [todaySessions],
  );

  const timerSessions = useMemo(
    () => todaySessions.filter((session) => session.origin === "timer").length,
    [todaySessions],
  );
  const focusSessions = useMemo(
    () => todaySessions.filter((session) => session.origin === "focus").length,
    [todaySessions],
  );

  const sessionPercent = sessionGoal > 0
    ? Math.min(100, Math.round((sessionCount / sessionGoal) * 100))
    : 0;
  const minutePercent = minuteGoal > 0
    ? Math.min(100, Math.round((todayMinutes / minuteGoal) * 100))
    : 0;

  const sessionTargetReached = sessionGoal > 0 && sessionCount >= sessionGoal;
  const minuteTargetReached = minuteGoal > 0 && todayMinutes >= minuteGoal;

  const remainingSessions = sessionGoal > 0 ? Math.max(0, sessionGoal - sessionCount) : 0;
  const extraSessions = sessionGoal > 0 ? Math.max(0, sessionCount - sessionGoal) : 0;
  const remainingMinutes = minuteGoal > 0 ? Math.max(0, minuteGoal - todayMinutes) : 0;
  const extraMinutes = minuteGoal > 0 ? Math.max(0, todayMinutes - minuteGoal) : 0;

  const sessionStatusText = (() => {
    if (sessionGoal <= 0) return "Set a session target.";
    if (!sessionTargetReached) {
      return `${remainingSessions} more ${remainingSessions === 1 ? "session" : "sessions"} to target.`;
    }
    if (extraSessions > 0) {
      return `Target reached · ${extraSessions} extra ${extraSessions === 1 ? "session" : "sessions"}.`;
    }
    return "Session target reached.";
  })();

  const minuteStatusText = (() => {
    if (minuteGoal <= 0) return "Set a time target.";
    if (!minuteTargetReached) {
      return `${formatMinutes(remainingMinutes)} remaining.`;
    }
    if (extraMinutes > 0) {
      return `Target reached · ${formatMinutes(extraMinutes)} ahead.`;
    }
    return "Time target reached.";
  })();

  const resolveSessionMeta = (session: typeof todaySessions[number]) => {
    const linkedSubject = session.subjectId
      ? snapshot.catalogue.subjects.find((item) => item.id === session.subjectId)
      : undefined;
    const linkedTopic = session.topicId
      ? snapshot.catalogue.topics.find((item) => item.id === session.topicId)
      : undefined;
    const linkedChapter = session.chapterId
      ? snapshot.catalogue.chapters.find((item) => item.id === session.chapterId)
      : undefined;

    return {
      subjectName: linkedSubject?.name ?? session.subject,
      topicName: linkedTopic?.name ?? session.topic,
      archived: linkedTopic?.status === "archived" || linkedChapter?.status === "archived",
    };
  };

  const formattedDate = useMemo(() => {
    const [year, month, day] = currentToday.split("-").map(Number);
    const localDate = new Date(year, month - 1, day, 12, 0, 0, 0);
    return localDate.toLocaleDateString(undefined, {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  }, [currentToday]);

  return (
    <motion.div
      className="wp-page ss-dp-page"
      initial={snapshot.preferences.reducedMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={PAGE_TRANSITION}
    >
      <header className="wp-page-head">
        <div>
          <h1>Daily Plan</h1>
          <p>Set two realistic targets and measure actual saved study activity.</p>
          <span className="ss-dp-date">{formattedDate}</span>
        </div>
        <div className="wp-head-actions">
          <Link to="/tracker" className="wp-btn wp-btn-secondary">
            <Clock size={15} />
            Start timer
          </Link>
          <button
            type="button"
            className="wp-btn wp-btn-primary"
            onClick={() => openNewSessionModal()}
          >
            <Plus size={15} />
            Log session
          </button>
        </div>
      </header>

      <div className="ss-dp-grid">
        {/* ROW 1 — Daily targets */}
        <div className="ss-dp-row ss-dp-row--halves">
          {/* CARD 01 — SESSIONS TARGET */}
          <section
            className="wp-card ss-coat-host ss-dp-card"
            aria-labelledby="dp-card-sessions-target"
          >
            <GlassCoat variant="card" />
            <h2 className="ss-dp-label" id="dp-card-sessions-target">
              Sessions to log today
            </h2>

            <div className="ss-dp-target-line">
              <div className="ss-dp-target-readout">
                <input
                  className="ss-dp-num-input"
                  type="number"
                  inputMode="numeric"
                  min={MIN_SESSION_TARGET}
                  max={MAX_SESSION_TARGET}
                  step={1}
                  value={sessionsDraft}
                  onChange={(event) => setSessionsDraft(event.target.value)}
                  onBlur={commitSessionDraft}
                  onFocus={(event) => event.currentTarget.select()}
                  onKeyDown={(event) =>
                    handleDraftKeyDown(event, () => setSessionsDraft(String(sessionGoal || 3)))
                  }
                  aria-label="Sessions to log today"
                />
                <span className="ss-dp-unit">
                  {sessionGoal === 1 ? "session" : "sessions"}
                </span>
              </div>

              <div className="ss-dp-inline-adjust" role="group" aria-label="Adjust session target">
                <button
                  type="button"
                  className="ss-dp-nudge-btn"
                  onClick={() => commitSessionTarget((sessionGoal || 3) - 1)}
                  disabled={sessionGoal <= MIN_SESSION_TARGET}
                  aria-label="Decrease session target"
                >
                  <Minus size={15} />
                </button>
                <button
                  type="button"
                  className="ss-dp-nudge-btn"
                  onClick={() => commitSessionTarget((sessionGoal || 3) + 1)}
                  disabled={sessionGoal >= MAX_SESSION_TARGET}
                  aria-label="Increase session target"
                >
                  <Plus size={15} />
                </button>
              </div>
            </div>

            <p className="ss-dp-note">Daily target saved for today.</p>
          </section>

          {/* CARD 02 — STUDY TIME TARGET */}
          <section
            className="wp-card ss-coat-host ss-dp-card"
            aria-labelledby="dp-card-time-target"
          >
            <GlassCoat variant="card" />
            <h2 className="ss-dp-label" id="dp-card-time-target">
              Minutes to study today
            </h2>

            <div className="ss-dp-target-line">
              <span className="ss-dp-time-heading">
                {formatReadableDuration(minuteGoal)}
              </span>

              <div className="ss-dp-inline-adjust" role="group" aria-label="Adjust time target">
                <button
                  type="button"
                  className="ss-dp-nudge-btn"
                  onClick={() => commitMinuteTarget((minuteGoal || 90) - MINUTE_STEP)}
                  disabled={minuteGoal <= MIN_MINUTE_TARGET}
                  aria-label="Decrease daily minutes target by 15 minutes"
                >
                  <Minus size={15} />
                </button>
                <div className="ss-dp-min-input-wrap">
                  <input
                    className="ss-dp-min-input"
                    type="number"
                    inputMode="numeric"
                    min={MIN_MINUTE_TARGET}
                    max={MAX_MINUTE_TARGET}
                    step={MINUTE_STEP}
                    value={minutesDraft}
                    onChange={(event) => setMinutesDraft(event.target.value)}
                    onBlur={commitMinuteDraft}
                    onFocus={(event) => event.currentTarget.select()}
                    onKeyDown={(event) =>
                      handleDraftKeyDown(event, () => setMinutesDraft(String(minuteGoal || 90)))
                    }
                    aria-label="Minutes to study today"
                  />
                  <span className="ss-dp-min-suffix" aria-hidden="true">
                    m
                  </span>
                </div>
                <button
                  type="button"
                  className="ss-dp-nudge-btn"
                  onClick={() => commitMinuteTarget((minuteGoal || 90) + MINUTE_STEP)}
                  disabled={minuteGoal >= MAX_MINUTE_TARGET}
                  aria-label="Increase daily minutes target by 15 minutes"
                >
                  <Plus size={15} />
                </button>
              </div>
            </div>

            <p className="ss-dp-note">Daily target · Weekly goals remain separate.</p>
          </section>
        </div>

        {/* ROW 2 — Actual progress */}
        <div className="ss-dp-row ss-dp-row--halves">
          {/* CARD 03 — SESSIONS PROGRESS */}
          <section
            className="wp-card ss-coat-host ss-dp-card"
            aria-labelledby="dp-card-sessions-progress"
          >
            <GlassCoat variant="card" />
            <h2 className="ss-dp-label" id="dp-card-sessions-progress">
              Sessions logged
            </h2>

            <div className="ss-dp-ratio-line">
              <span className="ss-dp-ratio-main">{sessionCount}</span>
              <span className="ss-dp-ratio-of">/ {sessionGoal}</span>
            </div>

            <div
              className="ss-dp-slim-track"
              role="progressbar"
              aria-label="Daily session progress"
              aria-valuemin={0}
              aria-valuemax={sessionGoal || 1}
              aria-valuenow={Math.min(sessionCount, sessionGoal)}
            >
              <span
                className={`ss-dp-slim-fill${sessionTargetReached ? " is-reached" : ""}`}
                style={{ width: `${sessionPercent}%` }}
              />
            </div>

            <p className={`ss-dp-note${sessionTargetReached ? " is-reached" : ""}`}>
              {sessionStatusText}
            </p>
          </section>

          {/* CARD 04 — TIME PROGRESS */}
          <section
            className="wp-card ss-coat-host ss-dp-card"
            aria-labelledby="dp-card-time-progress"
          >
            <GlassCoat variant="card" />
            <h2 className="ss-dp-label" id="dp-card-time-progress">
              Time studied
            </h2>

            <div className="ss-dp-ratio-line">
              <span className="ss-dp-ratio-main">{formatMinutes(todayMinutes)}</span>
              <span className="ss-dp-ratio-of">/ {formatMinutes(minuteGoal)}</span>
            </div>

            <div
              className="ss-dp-slim-track"
              role="progressbar"
              aria-label="Daily study time progress"
              aria-valuemin={0}
              aria-valuemax={minuteGoal || 1}
              aria-valuenow={Math.min(todayMinutes, minuteGoal)}
            >
              <span
                className={`ss-dp-slim-fill${minuteTargetReached ? " is-reached" : ""}`}
                style={{ width: `${minutePercent}%` }}
              />
            </div>

            <p className={`ss-dp-note${minuteTargetReached ? " is-reached" : ""}`}>
              {minuteStatusText}
            </p>
          </section>
        </div>

        {/* ROW 3 — Breakdown & Today's log */}
        <div className="ss-dp-row ss-dp-row--activity">
          {/* CARD 05 — SESSION BREAKDOWN */}
          <section
            className="wp-card ss-coat-host ss-dp-card"
            aria-labelledby="dp-card-breakdown"
          >
            <GlassCoat variant="card" />
            <h2 className="ss-dp-label" id="dp-card-breakdown">
              Session breakdown
            </h2>

            <div className="ss-dp-breakdown-rows">
              <div className="ss-dp-breakdown-row">
                <div className="ss-dp-breakdown-copy">
                  <span className="ss-dp-breakdown-name">Timer-led sessions</span>
                  <span className="ss-dp-breakdown-source">Study Tracker</span>
                </div>
                <span className={`ss-dp-breakdown-count${timerSessions === 0 ? " is-zero" : ""}`}>
                  {timerSessions}
                </span>
              </div>

              <div className="ss-dp-breakdown-row">
                <div className="ss-dp-breakdown-copy">
                  <span className="ss-dp-breakdown-name">Focus sessions</span>
                  <span className="ss-dp-breakdown-source">Focus</span>
                </div>
                <span className={`ss-dp-breakdown-count${focusSessions === 0 ? " is-zero" : ""}`}>
                  {focusSessions}
                </span>
              </div>
            </div>
          </section>

          {/* CARD 06 — TODAY'S STUDY LOG */}
          <section
            className="wp-card ss-coat-host ss-dp-card ss-dp-card--log"
            aria-labelledby="dp-card-log"
          >
            <GlassCoat variant="card" />
            <div className="ss-dp-card-head">
              <h2 className="ss-dp-label" id="dp-card-log">
                Today&apos;s study log
              </h2>
              <Link to="/log" className="wp-link-btn ss-dp-log-link">
                Full Study Log <ArrowRight size={13} />
              </Link>
            </div>

            {todaySessions.length > 0 ? (
              <div className="ss-dp-log-list">
                {todaySessions.map((session) => {
                  const meta = resolveSessionMeta(session);
                  const timestamp = getSessionTimestamp(session);
                  const timeLabel = timestamp
                    ? new Date(timestamp).toLocaleTimeString(undefined, {
                        hour: "numeric",
                        minute: "2-digit",
                      })
                    : "Time not recorded";
                  const originLabel =
                    session.origin === "timer"
                      ? "Timer"
                      : session.origin === "focus"
                        ? "Focus"
                        : null;

                  return (
                    <article className="ss-dp-log-entry" key={session.id}>
                      <div className="ss-dp-log-text">
                        <div className="ss-dp-log-subject">{meta.subjectName}</div>
                        <div className="ss-dp-log-detail">
                          {meta.topicName}
                          {meta.archived ? " · Archived" : ""}
                          {" · "}
                          {session.mode}
                          {originLabel ? ` · ${originLabel}` : ""}
                        </div>
                        <div className="ss-dp-log-time">{timeLabel}</div>
                      </div>

                      <div className="ss-dp-log-duration">{formatMinutes(session.minutes)}</div>

                      <div className="ss-dp-log-actions">
                        <button
                          type="button"
                          className="wp-icon-btn"
                          onClick={() => openEditSessionModal(session)}
                          aria-label={`Edit ${meta.subjectName} session`}
                        >
                          <Edit3 size={14} />
                        </button>
                        <button
                          type="button"
                          className="wp-icon-btn danger"
                          onClick={() => deleteSession(session.id)}
                          aria-label={`Delete ${meta.subjectName} session`}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <p className="ss-dp-empty-note">
                No sessions recorded today yet. Saved sessions will appear here in the order you studied them.
              </p>
            )}
          </section>
        </div>
      </div>
    </motion.div>
  );
}

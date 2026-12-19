import { useMemo, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Pause, Play, RotateCcw, Square } from "@/components/AppleIcons";
import { GlassCoat } from "@/components/GlassCoat";
import { GlassSelect } from "@/components/GlassSelect";
import { FluidConfidencePicker, PAGE_TRANSITION } from "@/components/MotionPrimitives";
import { useWorkspace } from "@/context/WorkspaceContext";
import { CONFIDENCE_LABELS, STUDY_MODES } from "@/utils/constants";
import { formatMinutes, todayKey, toLocalDateKey } from "@/utils/dates";
import "./tracker.css";

const DIAL_TICKS = Array.from({ length: 60 }, (_, index) => {
  const angle = (index * 6 - 90) * (Math.PI / 180);
  const isMajor = index % 5 === 0;
  const rOuter = isMajor ? 121 : 119.5;
  const rInner = isMajor ? 111 : 114.5;
  return {
    key: index,
    isMajor,
    x1: 124 + rInner * Math.cos(angle),
    y1: 124 + rInner * Math.sin(angle),
    x2: 124 + rOuter * Math.cos(angle),
    y2: 124 + rOuter * Math.sin(angle),
  };
});

function formatOriginLabel(origin?: string) {
  if (origin === "timer") return "Timer";
  if (origin === "focus") return "Focus";
  return "Manual";
}

export function TrackerPage() {
  const {
    tracker,
    trackerElapsedMs,
    todayMinutes,
    startTracker,
    pauseTracker,
    resetTracker,
    finishTrackerAndSave,
    updateTrackerMeta,
    snapshot,
  } = useWorkspace();

  const activeSubjects = snapshot.catalogue.subjects.filter((item) => item.status === "active");
  const selectedSubject = activeSubjects.find((item) => item.id === tracker.subjectId)
    ?? activeSubjects.find((item) => item.name === tracker.subject)
    ?? activeSubjects[0];
  const activeChapters = snapshot.catalogue.chapters
    .filter((item) => item.status === "active" && item.subjectId === selectedSubject?.id)
    .sort((a, b) => a.order - b.order);
  const selectedChapter = activeChapters.find((item) => item.id === tracker.chapterId) ?? activeChapters[0];
  const activeTopics = snapshot.catalogue.topics
    .filter((item) => item.status === "active" && item.chapterId === selectedChapter?.id)
    .sort((a, b) => a.order - b.order);
  const selectedTopic = activeTopics.find((item) => item.id === tracker.topicId) ?? activeTopics[0];

  const totalSeconds = Math.floor(trackerElapsedMs / 1000);
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  const clockLabel = `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  const sweepDeg = totalSeconds > 0 ? ((totalSeconds % 60) === 0 ? 360 : (totalSeconds % 60) * 6) : 0;

  const dailyGoal = Math.max(0, snapshot.preferences.dailyGoal ?? 0);
  const goalRemaining = Math.max(0, dailyGoal - todayMinutes);
  const todayDateKey = todayKey();

  const todaySessions = useMemo(() => {
    return snapshot.sessions
      .filter((item) => !item.sample && toLocalDateKey(item.date) === todayDateKey)
      .sort((a, b) => (b.createdAt ?? b.endedAt ?? 0) - (a.createdAt ?? a.endedAt ?? 0));
  }, [snapshot.sessions, todayDateKey]);

  const visibleTodaySessions = todaySessions.slice(0, 4);
  const statusLabel = tracker.running
    ? "Tracking in progress"
    : totalSeconds > 0
      ? "Paused"
      : "Ready when you are";
  const statusClass = tracker.running ? "is-running" : totalSeconds > 0 ? "is-paused" : "";
  const elapsedRoundedMins = Math.max(1, Math.round(totalSeconds / 60));

  return (
    <motion.div
      className="wp-page ss-tracker-page"
      initial={snapshot.preferences.reducedMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={PAGE_TRANSITION}
    >
      <div className="wp-page-head">
        <div>
          <div className="wp-kicker">Wall-clock synced session</div>
          <h1>Study Tracker</h1>
          <p>
            Time a live study block across route switches or background tabs, then save straight to your Study Log.
          </p>
        </div>
      </div>

      {/* Row 1: Symmetrical Live Chronometer + Session Details */}
      <div className="ss-tracker-grid">
        <section className="ss-tracker-card ss-coat-host ss-tracker-stage">
          <GlassCoat variant="card" />

          <div className="ss-tracker-status-bar">
            <span className={`ss-tracker-state ${statusClass}`}>
              {statusLabel}
            </span>
            <span className="ss-tracker-context">
              {selectedSubject?.name ?? tracker.subject}
              {selectedChapter?.name ? ` · ${selectedChapter.name}` : ""}
            </span>
          </div>

          <div className="ss-tracker-dial-wrap">
            <div
              className={`ss-tracker-dial${tracker.running ? " is-running" : ""}`}
              style={{ "--tracker-sweep": `${sweepDeg}deg` } as CSSProperties}
              role="timer"
              aria-live="off"
              aria-label={`Study tracker timer: ${clockLabel}`}
            >
              <svg className="ss-tracker-dial-ticks" viewBox="0 0 248 248" aria-hidden="true">
                {DIAL_TICKS.map((tick) => (
                  <line
                    key={tick.key}
                    x1={tick.x1}
                    y1={tick.y1}
                    x2={tick.x2}
                    y2={tick.y2}
                    strokeWidth={tick.isMajor ? 1.8 : 1}
                    className={tick.isMajor ? "is-major" : undefined}
                  />
                ))}
              </svg>

              <div className="ss-tracker-dial-lens ss-coat-host">
                <GlassCoat variant="circle" />
                <span className="ss-tracker-dial-mode">{tracker.mode}</span>
                <div className="ss-tracker-clock">{clockLabel}</div>
                <span className="ss-tracker-dial-sub">
                  {selectedTopic?.name ?? "Select a topic"}
                </span>
              </div>
            </div>
          </div>

          <div className="ss-tracker-controls">
            {tracker.running ? (
              <>
                <button type="button" className="wp-btn wp-btn-secondary" onClick={pauseTracker}>
                  <Pause size={15} /> Pause
                </button>
                <button type="button" className="wp-btn wp-btn-primary" onClick={finishTrackerAndSave}>
                  <Square size={14} /> Finish &amp; save
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="wp-btn wp-btn-primary"
                  onClick={startTracker}
                  disabled={!selectedSubject || !selectedChapter || !selectedTopic}
                >
                  <Play size={15} /> {totalSeconds > 0 ? "Resume" : "Start session"}
                </button>
                {totalSeconds > 0 && (
                  <>
                    <button type="button" className="wp-btn wp-btn-secondary" onClick={finishTrackerAndSave}>
                      <Square size={14} /> Save ({elapsedRoundedMins}m)
                    </button>
                    <button type="button" className="wp-btn wp-btn-ghost" onClick={resetTracker}>
                      <RotateCcw size={14} /> Reset
                    </button>
                  </>
                )}
              </>
            )}
          </div>

          <div className="ss-tracker-metrics">
            <div className="ss-tracker-metric">
              <span className="ss-tracker-metric-label">Logged today</span>
              <strong className="ss-tracker-metric-value">{formatMinutes(todayMinutes)}</strong>
            </div>
            <div className="ss-tracker-metric">
              <span className="ss-tracker-metric-label">Goal left</span>
              <strong className="ss-tracker-metric-value">
                {dailyGoal > 0 ? (goalRemaining > 0 ? formatMinutes(goalRemaining) : "Done") : "—"}
              </strong>
            </div>
            <div className="ss-tracker-metric">
              <span className="ss-tracker-metric-label">Sessions today</span>
              <strong className="ss-tracker-metric-value">{todaySessions.length}</strong>
            </div>
          </div>
        </section>

        <section className="ss-tracker-card ss-coat-host ss-tracker-setup">
          <GlassCoat variant="card" />

          <div className="ss-tracker-card-head">
            <div>
              <h2>Session details</h2>
              <p>Choose what you are studying before saving.</p>
            </div>
          </div>

          <div className="ss-tracker-setup-fields">
            <label className="wp-field">
              Subject
              <GlassSelect
                value={selectedSubject?.id ?? ""}
                onChange={(nextId) => {
                  const nextSubject = activeSubjects.find((item) => item.id === nextId);
                  if (!nextSubject) return;
                  const nextChapter = snapshot.catalogue.chapters
                    .filter((item) => item.status === "active" && item.subjectId === nextSubject.id)
                    .sort((a, b) => a.order - b.order)[0];
                  const nextTopic = nextChapter
                    ? snapshot.catalogue.topics
                        .filter((item) => item.status === "active" && item.chapterId === nextChapter.id)
                        .sort((a, b) => a.order - b.order)[0]
                    : undefined;
                  updateTrackerMeta({
                    subject: nextSubject.name,
                    subjectId: nextSubject.id,
                    chapterId: nextChapter?.id ?? null,
                    topicId: nextTopic?.id ?? null,
                    topic: nextTopic?.name ?? "",
                  });
                }}
                options={activeSubjects.map((item) => ({ value: item.id, label: item.name }))}
                ariaLabel="Subject"
              />
            </label>

            <label className="wp-field">
              Study mode
              <GlassSelect
                value={tracker.mode}
                onChange={(next) => updateTrackerMeta({ mode: next as typeof tracker.mode })}
                options={STUDY_MODES}
                ariaLabel="Study mode"
              />
            </label>

            <label className="wp-field">
              Chapter
              <GlassSelect
                value={selectedChapter?.id ?? ""}
                onChange={(nextId) => {
                  const nextChapter = activeChapters.find((item) => item.id === nextId);
                  if (!nextChapter) return;
                  const nextTopic = snapshot.catalogue.topics
                    .filter((item) => item.status === "active" && item.chapterId === nextChapter.id)
                    .sort((a, b) => a.order - b.order)[0];
                  updateTrackerMeta({
                    chapterId: nextChapter.id,
                    topicId: nextTopic?.id ?? null,
                    topic: nextTopic?.name ?? "",
                  });
                }}
                options={activeChapters.map((item) => ({ value: item.id, label: item.name }))}
                ariaLabel="Chapter"
                placeholder="Choose a chapter"
              />
            </label>

            <label className="wp-field">
              Topic
              <GlassSelect
                value={selectedTopic?.id ?? ""}
                onChange={(nextId) => {
                  const nextTopic = activeTopics.find((item) => item.id === nextId);
                  updateTrackerMeta({ topicId: nextTopic?.id ?? null, topic: nextTopic?.name ?? "" });
                }}
                options={activeTopics.map((item) => ({ value: item.id, label: item.name }))}
                ariaLabel="Topic"
                placeholder="Choose a topic"
              />
            </label>
          </div>

          <div className="ss-tracker-confidence">
            <div className="ss-tracker-confidence-head">
              <span>Confidence rating</span>
              <strong>
                {tracker.confidence} / 5 · {CONFIDENCE_LABELS[tracker.confidence]}
              </strong>
            </div>
            <FluidConfidencePicker
              value={tracker.confidence}
              onChange={(score) => updateTrackerMeta({ confidence: score })}
              reducedMotion={snapshot.preferences.reducedMotion}
            />
          </div>

          <p className="ss-tracker-setup-foot">
            Your elapsed time stays synced to the wall clock even if you switch tabs, and saves straight into your Study Log with this confidence rating.
          </p>
        </section>
      </div>

      {/* Row 2: Aligned Study Modes + Today's Sessions */}
      <div className="ss-tracker-grid">
        <section className="ss-tracker-card ss-coat-host">
          <GlassCoat variant="card" />

          <div className="ss-tracker-card-head">
            <div>
              <h2>Study modes</h2>
              <p>Match your timer to the type of work.</p>
            </div>
          </div>

          <div className="ss-tracker-modes-grid" role="group" aria-label="Study mode quick picker">
            {STUDY_MODES.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => updateTrackerMeta({ mode: m })}
                className={`ss-tracker-mode-btn${tracker.mode === m ? " is-active" : ""}`}
                aria-pressed={tracker.mode === m}
              >
                {m}
              </button>
            ))}
          </div>
        </section>

        <section className="ss-tracker-card ss-coat-host">
          <GlassCoat variant="card" />

          <div className="ss-tracker-card-head">
            <div>
              <h2>Today's sessions</h2>
              <p>
                {todaySessions.length === 0
                  ? "No study blocks saved yet today."
                  : `${todaySessions.length} saved · ${formatMinutes(todayMinutes)} total`}
              </p>
            </div>
            <Link to="/log" className="ss-tracker-head-link">
              Study Log
            </Link>
          </div>

          {visibleTodaySessions.length > 0 ? (
            <ul className="ss-tracker-today-list">
              {visibleTodaySessions.map((session) => (
                <li key={session.id} className="ss-tracker-today-row">
                  <div className="ss-tracker-today-copy">
                    <strong>{session.subject}</strong>
                    <span>
                      {session.topic ? `${session.topic} · ` : ""}
                      {session.mode}
                    </span>
                  </div>
                  <div className="ss-tracker-today-meta">
                    <strong>{formatMinutes(session.minutes)}</strong>
                    <span>{formatOriginLabel(session.origin)}</span>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="ss-tracker-empty">
              <strong>Ready for your first block</strong>
              <p>Start the timer above and finish when you are done to see your saved sessions here.</p>
            </div>
          )}
        </section>
      </div>
    </motion.div>
  );
}

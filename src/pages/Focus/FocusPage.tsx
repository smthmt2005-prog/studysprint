import { motion } from "framer-motion";
import { ArrowRight, Pause, Play, RotateCcw } from "@/components/AppleIcons";
import { GlassCoat } from "@/components/GlassCoat";
import { GlassSelect } from "@/components/GlassSelect";
import { APPLE_SPRING_SNAPPY, PAGE_TRANSITION } from "@/components/MotionPrimitives";
import { useWorkspace } from "@/context/WorkspaceContext";
import type { FocusInterval } from "@/types/study";
import "./focus.css";

const DIAL_SIZE = 280;
const DIAL_CENTER = DIAL_SIZE / 2;
const ARC_RADIUS = 118;
const ARC_CIRCUMFERENCE = 2 * Math.PI * ARC_RADIUS;

const DIAL_TICKS = Array.from({ length: 60 }, (_, index) => {
  const angle = (index * 6 - 90) * (Math.PI / 180);
  const isMajor = index % 5 === 0;
  const rOuter = 136;
  const rInner = isMajor ? 127 : 131;
  return {
    key: index,
    isMajor,
    x1: DIAL_CENTER + rInner * Math.cos(angle),
    y1: DIAL_CENTER + rInner * Math.sin(angle),
    x2: DIAL_CENTER + rOuter * Math.cos(angle),
    y2: DIAL_CENTER + rOuter * Math.sin(angle),
  };
});

function formatEta(remainingMs: number): string {
  const target = new Date(Date.now() + remainingMs);
  return target.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function getIntervalModeClass(interval: FocusInterval): string {
  if (interval === "Short break") return "mode-short";
  if (interval === "Long break") return "mode-long";
  return "mode-focus";
}

function getIntervalShortLabel(interval: FocusInterval): string {
  if (interval === "Short break") return "Short Break";
  if (interval === "Long break") return "Long Break";
  return "Focus";
}

export function FocusPage() {
  const {
    focus,
    focusRemainingMs,
    toggleFocusTimer,
    resetFocusTimer,
    switchFocusInterval,
    setFocusDuration,
    setFocusSelection,
    openNewSessionModal,
    snapshot,
  } = useWorkspace();

  const totalMs =
    (focus.interval === "Focus" ? focus.focusMinutes : focus.interval === "Short break" ? 5 : 15) *
    60 *
    1000;
  const secondsLeft = Math.ceil(focusRemainingMs / 1000);
  const clampedRemaining = Math.max(0, Math.min(totalMs, focusRemainingMs));
  const progressRatio = totalMs > 0 ? Math.min(1, Math.max(0, (totalMs - clampedRemaining) / totalMs)) : 0;
  const progressPct = Math.round(progressRatio * 100);
  const dashOffset = ARC_CIRCUMFERENCE * (1 - progressRatio);

  // Leading glowing orb position along the SVG progress arc
  const orbAngle = (progressRatio * 360 - 90) * (Math.PI / 180);
  const orbX = DIAL_CENTER + ARC_RADIUS * Math.cos(orbAngle);
  const orbY = DIAL_CENTER + ARC_RADIUS * Math.sin(orbAngle);

  const formatted = `${String(Math.floor(secondsLeft / 60)).padStart(2, "0")}:${String(
    secondsLeft % 60,
  ).padStart(2, "0")}`;

  const activeSubjects = snapshot.catalogue.subjects.filter((item) => item.status === "active");
  const selectedSubject =
    activeSubjects.find((item) => item.id === focus.subjectId) ??
    activeSubjects.find((item) => item.name === focus.subject) ??
    activeSubjects[0];
  const activeChapters = snapshot.catalogue.chapters
    .filter((item) => item.status === "active" && item.subjectId === selectedSubject?.id)
    .sort((a, b) => a.order - b.order);
  const selectedChapter =
    activeChapters.find((item) => item.id === focus.chapterId) ?? activeChapters[0];
  const activeTopics = snapshot.catalogue.topics
    .filter((item) => item.status === "active" && item.chapterId === selectedChapter?.id)
    .sort((a, b) => a.order - b.order);
  const selectedTopic = activeTopics.find((item) => item.id === focus.topicId) ?? activeTopics[0];
  const resolvedSubjectName = selectedSubject?.name ?? focus.subject;
  const selectionLocked = focus.running || focusRemainingMs < totalMs;

  const rawElapsedMs = Math.max(0, totalMs - clampedRemaining);
  const elapsedWholeMinutes = Math.floor(rawElapsedMs / 60000);
  const elapsedSecTotal = Math.floor(rawElapsedMs / 1000);
  const elapsedFormatted = `${String(Math.floor(elapsedSecTotal / 60)).padStart(2, "0")}:${String(
    elapsedSecTotal % 60,
  ).padStart(2, "0")}`;

  const isFocusMode = focus.interval === "Focus";
  const isCycleCompleted = isFocusMode && focusRemainingMs === 0;
  const isPaused = !focus.running && focusRemainingMs < totalMs && focusRemainingMs > 0;
  const canLogTimedBlock = isFocusMode && !focus.cycleLogged && elapsedWholeMinutes >= 1;
  const logMinutes = isCycleCompleted ? focus.focusMinutes : elapsedWholeMinutes;

  const modeClass = getIntervalModeClass(focus.interval);
  const stateClass = focus.running
    ? "is-running"
    : focusRemainingMs === 0
      ? "is-complete"
      : isPaused
        ? "is-paused"
        : "";
  const stateText = focus.running
    ? isFocusMode
      ? "Focusing"
      : "Resting"
    : focusRemainingMs === 0
      ? "Block complete"
      : isPaused
        ? "Paused"
        : "Ready";

  const lensSubText = focus.running
    ? `${resolvedSubjectName}${selectedTopic?.name ? ` · ${selectedTopic.name}` : ""}`
    : focusRemainingMs === 0
      ? "Ready to log"
      : isPaused
        ? `${progressPct}% complete`
        : resolvedSubjectName;

  const passedTickCount = Math.round(progressRatio * 60);

  return (
    <motion.div
      className="wp-page ss-focus-page"
      initial={snapshot.preferences.reducedMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={PAGE_TRANSITION}
    >
      <div className="wp-page-head">
        <div>
          <div className="wp-kicker">Calm Pomodoro timer</div>
          <h1>Focus Mode</h1>
          <p>Wall-clock countdown dial that stays accurate across routes and background tabs.</p>
        </div>
      </div>

      <div className="ss-focus-grid">
        {/* Left: Sculpted Pomodoro Chronometer Stage */}
        <section
          className={`ss-focus-card ss-focus-stage ss-coat-host ${modeClass}${focus.running ? " is-running" : ""}`}
        >
          <GlassCoat variant="card" />
          <div className="ss-focus-aura" aria-hidden="true" />

          <div className="ss-focus-status-bar">
            <span className={`ss-focus-state ${stateClass}`}>
              <span className="ss-focus-state-dot" aria-hidden="true" />
              <span>{stateText}</span>
            </span>
            <span className="ss-focus-eta wp-tabular">
              {focus.running && focusRemainingMs > 0
                ? `Ends ${formatEta(focusRemainingMs)}`
                : isCycleCompleted
                  ? "Done"
                  : `${Math.round(totalMs / 60000)} min block`}
            </span>
          </div>

          <div className="wp-segmented ss-focus-segmented" role="tablist" aria-label="Timer interval">
            {(["Focus", "Short break", "Long break"] as FocusInterval[]).map((item) => (
              <button
                key={item}
                type="button"
                role="tab"
                aria-selected={focus.interval === item}
                className={focus.interval === item ? "active" : ""}
                onClick={() => switchFocusInterval(item)}
              >
                {focus.interval === item && (
                  <motion.span
                    layoutId="wp-focus-segment"
                    className="wp-seg-thumb"
                    transition={APPLE_SPRING_SNAPPY}
                    aria-hidden="true"
                  />
                )}
                <span>{getIntervalShortLabel(item)}</span>
              </button>
            ))}
          </div>

          <div className="ss-focus-dial-wrap">
            <div
              className="ss-focus-dial"
              role="timer"
              aria-live="off"
              aria-label={`${focus.interval} timer: ${formatted}`}
            >
              <svg
                className="ss-focus-dial-svg"
                viewBox={`0 0 ${DIAL_SIZE} ${DIAL_SIZE}`}
                aria-hidden="true"
              >
                {DIAL_TICKS.map((tick) => (
                  <line
                    key={tick.key}
                    x1={tick.x1}
                    y1={tick.y1}
                    x2={tick.x2}
                    y2={tick.y2}
                    strokeWidth={tick.isMajor ? 2 : 1.1}
                    className={`ss-focus-tick${tick.isMajor ? " is-major" : ""}${
                      tick.key < passedTickCount ? " is-passed" : ""
                    }`}
                  />
                ))}
                <circle
                  cx={DIAL_CENTER}
                  cy={DIAL_CENTER}
                  r={ARC_RADIUS}
                  className="ss-focus-arc-track"
                />
                {progressRatio > 0.002 && (
                  <circle
                    cx={DIAL_CENTER}
                    cy={DIAL_CENTER}
                    r={ARC_RADIUS}
                    className="ss-focus-arc-glow"
                    strokeDasharray={ARC_CIRCUMFERENCE}
                    strokeDashoffset={dashOffset}
                  />
                )}
                <circle
                  cx={DIAL_CENTER}
                  cy={DIAL_CENTER}
                  r={ARC_RADIUS}
                  className="ss-focus-arc-progress"
                  strokeDasharray={ARC_CIRCUMFERENCE}
                  strokeDashoffset={dashOffset}
                />
                {progressRatio > 0.005 && (
                  <circle cx={orbX} cy={orbY} r={5.5} className="ss-focus-arc-orb" />
                )}
              </svg>

              <div className="wp-focus-ring-inner ss-focus-lens ss-coat-host">
                <GlassCoat variant="circle" />
                <span className="ss-focus-lens-kicker">{getIntervalShortLabel(focus.interval)}</span>
                <strong className="ss-focus-clock">{formatted}</strong>
                <span className="ss-focus-lens-sub">{lensSubText}</span>
              </div>
            </div>
          </div>

          <div className="ss-focus-controls">
            <button
              type="button"
              className="wp-btn wp-btn-primary ss-focus-primary-btn"
              onClick={toggleFocusTimer}
            >
              {focus.running ? <Pause size={16} /> : <Play size={16} />}
              <span>{focus.running ? "Pause" : secondsLeft === 0 ? "Restart" : isPaused ? "Resume" : "Start"}</span>
            </button>
            <button
              type="button"
              className="wp-btn wp-btn-secondary ss-focus-reset-btn"
              onClick={resetFocusTimer}
              disabled={!selectionLocked && secondsLeft === Math.round(totalMs / 1000)}
              aria-label="Reset timer"
            >
              <RotateCcw size={15} />
              <span>Reset</span>
            </button>
          </div>

          <div className="ss-focus-presets">
            <span className="ss-focus-presets-label">Focus duration</span>
            <div className="ss-focus-preset-row">
              {[15, 25, 45, 60].map((len) => (
                <button
                  key={len}
                  type="button"
                  className={`ss-focus-preset-btn${focus.focusMinutes === len ? " is-active" : ""}`}
                  onClick={() => setFocusDuration(len)}
                  disabled={focus.running && isFocusMode}
                  aria-pressed={focus.focusMinutes === len}
                >
                  {len}m
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Right: Session Metrics, Topic Binding & Save Panel */}
        <section className={`ss-focus-card ss-coat-host ${modeClass}`}>
          <GlassCoat variant="card" />

          <div className="ss-focus-panel-head">
            <div className="wp-kicker">Turn focus into progress</div>
            <h2>Save completed focus time</h2>
            <p>Focus minutes only count toward your goals once you save them into your Study Log.</p>
          </div>

          <div className="ss-focus-metrics" aria-label="Current block progress">
            <div className="ss-focus-metric">
              <span>Elapsed</span>
              <strong>{elapsedFormatted}</strong>
            </div>
            <div className="ss-focus-metric">
              <span>Remaining</span>
              <strong>{formatted}</strong>
            </div>
            <div className="ss-focus-metric">
              <span>Progress</span>
              <strong>{progressPct}%</strong>
            </div>
          </div>

          <div className="ss-focus-progress-rail" aria-hidden="true">
            <div className="ss-focus-progress-fill" style={{ width: `${progressPct}%` }} />
          </div>

          <div className="ss-focus-fields">
            <label className="wp-field">
              Focus subject
              <GlassSelect
                value={resolvedSubjectName}
                onChange={(name) => {
                  const nextSubject = activeSubjects.find((item) => item.name === name);
                  const nextChapter = snapshot.catalogue.chapters
                    .filter((item) => item.subjectId === nextSubject?.id && item.status === "active")
                    .sort((a, b) => a.order - b.order)[0];
                  const nextTopic = snapshot.catalogue.topics
                    .filter((item) => item.chapterId === nextChapter?.id && item.status === "active")
                    .sort((a, b) => a.order - b.order)[0];
                  setFocusSelection({
                    subject: name,
                    subjectId: nextSubject?.id,
                    chapterId: nextChapter?.id ?? null,
                    topicId: nextTopic?.id ?? null,
                    topic: nextTopic?.name ?? "",
                  });
                }}
                options={activeSubjects.map((item) => item.name)}
                ariaLabel="Focus subject"
                disabled={selectionLocked}
              />
            </label>

            <label className="wp-field">
              Focus chapter
              <GlassSelect
                value={selectedChapter?.id ?? ""}
                onChange={(chapterId) => {
                  const nextChapter = activeChapters.find((item) => item.id === chapterId);
                  const nextTopic = snapshot.catalogue.topics
                    .filter((item) => item.chapterId === chapterId && item.status === "active")
                    .sort((a, b) => a.order - b.order)[0];
                  setFocusSelection({
                    subject: resolvedSubjectName,
                    subjectId: selectedSubject?.id,
                    chapterId: nextChapter?.id ?? null,
                    topicId: nextTopic?.id ?? null,
                    topic: nextTopic?.name ?? "",
                  });
                }}
                options={activeChapters.map((item) => ({ value: item.id, label: item.name }))}
                ariaLabel="Focus chapter"
                placeholder="Choose a chapter"
                disabled={selectionLocked || activeChapters.length === 0}
              />
            </label>

            <label className="wp-field span-2">
              Focus topic
              <GlassSelect
                value={selectedTopic?.id ?? ""}
                onChange={(topicId) => {
                  const nextTopic = activeTopics.find((item) => item.id === topicId);
                  setFocusSelection({
                    subject: resolvedSubjectName,
                    subjectId: selectedSubject?.id,
                    chapterId: selectedChapter?.id ?? null,
                    topicId: nextTopic?.id ?? null,
                    topic: nextTopic?.name ?? "",
                  });
                }}
                options={activeTopics.map((item) => ({ value: item.id, label: item.name }))}
                ariaLabel="Focus topic"
                placeholder="Choose a topic"
                disabled={selectionLocked || activeTopics.length === 0}
              />
            </label>
          </div>

          {selectionLocked && (
            <p className="ss-focus-lock-note">
              Reset this focus block to change its study topic.
            </p>
          )}

          <div className="ss-focus-action-box">
            {!isFocusMode ? (
              <p className="ss-focus-action-note">
                Break timers do not add study minutes. Switch back to Focus when you are ready for your next study block.
              </p>
            ) : focus.cycleLogged ? (
              <>
                <p className="ss-focus-action-note is-saved">
                  This focus block has already been saved to your Study Log.
                </p>
                <button
                  type="button"
                  className="wp-btn wp-btn-secondary"
                  onClick={resetFocusTimer}
                >
                  <RotateCcw size={14} /> Ready next block
                </button>
              </>
            ) : canLogTimedBlock ? (
              <button
                type="button"
                className="wp-btn wp-btn-primary"
                onClick={() =>
                  openNewSessionModal({
                    subject: resolvedSubjectName,
                    minutes: logMinutes,
                    chapterId: selectedChapter?.id,
                    topicId: selectedTopic?.id,
                    topic: selectedTopic?.name,
                    source: "focus",
                  })
                }
              >
                <span>
                  {isCycleCompleted
                    ? `Log completed ${resolvedSubjectName} block (${logMinutes}m)`
                    : `Log elapsed ${resolvedSubjectName} time (${logMinutes}m)`}
                </span>
                <ArrowRight size={15} />
              </button>
            ) : (
              <>
                <p className="ss-focus-action-note">
                  Start the focus timer and complete at least 1 minute to log elapsed time automatically.
                </p>
                <button
                  type="button"
                  className="wp-link-btn"
                  onClick={() =>
                    openNewSessionModal({
                      subject: resolvedSubjectName,
                      chapterId: selectedChapter?.id,
                      topicId: selectedTopic?.id,
                      topic: selectedTopic?.name,
                      source: "focus",
                    })
                  }
                >
                  Or log a completed session manually <ArrowRight size={14} />
                </button>
              </>
            )}
          </div>
        </section>
      </div>
    </motion.div>
  );
}

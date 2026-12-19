import { motion } from "framer-motion";
import { ArrowRight, Pause, Play, RotateCcw } from "@/components/AppleIcons";
import type { CSSProperties } from "react";
import { GlassCoat } from "@/components/GlassCoat";
import { GlassSelect } from "@/components/GlassSelect";
import { APPLE_SPRING_SNAPPY, PAGE_TRANSITION } from "@/components/MotionPrimitives";
import { useWorkspace } from "@/context/WorkspaceContext";
import type { FocusInterval } from "@/types/study";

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
  const progressPct = totalMs > 0 ? Math.min(100, ((totalMs - focusRemainingMs) / totalMs) * 100) : 0;
  const formatted = `${String(Math.floor(secondsLeft / 60)).padStart(2, "0")}:${String(
    secondsLeft % 60,
  ).padStart(2, "0")}`;

  const activeSubjects = snapshot.catalogue.subjects.filter((item) => item.status === "active");
  const selectedSubject = activeSubjects.find((item) => item.id === focus.subjectId)
    ?? activeSubjects.find((item) => item.name === focus.subject)
    ?? activeSubjects[0];
  const activeChapters = snapshot.catalogue.chapters.filter((item) => item.status === "active" && item.subjectId === selectedSubject?.id).sort((a, b) => a.order - b.order);
  const selectedChapter = activeChapters.find((item) => item.id === focus.chapterId) ?? activeChapters[0];
  const activeTopics = snapshot.catalogue.topics.filter((item) => item.status === "active" && item.chapterId === selectedChapter?.id).sort((a, b) => a.order - b.order);
  const selectedTopic = activeTopics.find((item) => item.id === focus.topicId) ?? activeTopics[0];
  const selectionLocked = focus.running || focusRemainingMs < totalMs;

  const rawElapsedMs = Math.max(0, totalMs - focusRemainingMs);
  const elapsedWholeMinutes = Math.floor(rawElapsedMs / 60000);
  const isFocusMode = focus.interval === "Focus";
  const isCycleCompleted = isFocusMode && focusRemainingMs === 0;
  const canLogTimedBlock = isFocusMode && !focus.cycleLogged && elapsedWholeMinutes >= 1;
  const logMinutes = isCycleCompleted ? focus.focusMinutes : elapsedWholeMinutes;

  return (
    <motion.div
      className="wp-page"
      initial={snapshot.preferences.reducedMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={PAGE_TRANSITION}
    >
      <div className="wp-page-head">
        <div>
          <div className="wp-kicker">Calm Pomodoro timer</div>
          <h1>Focus Mode</h1>
          <p>Wall-clock countdown ring that continues accurately across routes and browser tabs.</p>
        </div>
      </div>

      <div className="wp-two-col">
        <section className="wp-card" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 18 }}>
          <div className="wp-segmented">
            {(["Focus", "Short break", "Long break"] as FocusInterval[]).map((item) => (
              <button
                key={item}
                type="button"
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
                {item}
              </button>
            ))}
          </div>

          <div
            className="wp-focus-ring"
            style={{ "--timer-progress": `${progressPct}%` } as CSSProperties}
            role="timer"
            aria-label={`${focus.interval} timer: ${formatted}`}
          >
            <div className="wp-focus-ring-inner ss-coat-host">
              <GlassCoat variant="circle" />
              <strong className="wp-mono" style={{ fontSize: "2.35rem", letterSpacing: "-0.04em" }}>
                {formatted}
              </strong>
              <span style={{ fontSize: "0.82rem", color: "var(--wp-ink-muted)" }}>
                {focus.running ? `${selectedSubject?.name ?? focus.subject} · ${selectedTopic?.name ?? "Study"} · Running` : focus.interval}
              </span>
            </div>
          </div>

          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", justifyContent: "center" }}>
            <button type="button" className="wp-btn wp-btn-primary" onClick={toggleFocusTimer}>
              {focus.running ? <Pause size={15} /> : <Play size={15} />}
              <span>{focus.running ? "Pause" : secondsLeft === 0 ? "Restart" : "Start"}</span>
            </button>
            <button type="button" className="wp-btn wp-btn-secondary" onClick={resetFocusTimer}>
              <RotateCcw size={15} /> Reset
            </button>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", justifyContent: "center" }}>
            <span style={{ fontSize: "0.82rem", color: "var(--wp-ink-muted)" }}>Focus length:</span>
            {[15, 25, 45, 60].map((len) => (
              <button
                key={len}
                type="button"
                className={`wp-btn ${focus.focusMinutes === len ? "wp-btn-primary" : "wp-btn-secondary"}`}
                style={{ minHeight: 34, padding: "4px 12px", fontSize: "0.82rem" }}
                onClick={() => setFocusDuration(len)}
              >
                {len}m
              </button>
            ))}
          </div>
        </section>

        <section className="wp-card" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div>
            <div className="wp-kicker">Turn focus into progress</div>
            <h2 style={{ fontFamily: "var(--wp-font-display)", margin: "4px 0 8px", fontSize: "1.25rem" }}>
              Save completed focus time
            </h2>
            <p style={{ margin: 0, fontSize: "0.88rem", color: "var(--wp-ink-secondary)", lineHeight: 1.55 }}>
              Focus minutes only count toward your goals once you save them into your Study Log.
            </p>
          </div>

          <div className="wp-two-col" style={{ gap: 12 }}>
            <label className="wp-field">Focus subject
              <GlassSelect value={selectedSubject?.name ?? focus.subject} onChange={(name) => {
                const nextSubject = activeSubjects.find((item) => item.name === name);
                const nextChapter = snapshot.catalogue.chapters.filter((item) => item.subjectId === nextSubject?.id && item.status === "active").sort((a, b) => a.order - b.order)[0];
                const nextTopic = snapshot.catalogue.topics.filter((item) => item.chapterId === nextChapter?.id && item.status === "active").sort((a, b) => a.order - b.order)[0];
                setFocusSelection({ subject: name, subjectId: nextSubject?.id, chapterId: nextChapter?.id ?? null, topicId: nextTopic?.id ?? null, topic: nextTopic?.name ?? "" });
              }} options={activeSubjects.map((item) => item.name)} ariaLabel="Focus subject" disabled={selectionLocked} />
            </label>
            <label className="wp-field">Focus chapter
              <GlassSelect value={selectedChapter?.id ?? ""} onChange={(chapterId) => {
                const nextChapter = activeChapters.find((item) => item.id === chapterId);
                const nextTopic = snapshot.catalogue.topics.filter((item) => item.chapterId === chapterId && item.status === "active").sort((a, b) => a.order - b.order)[0];
                setFocusSelection({ subject: selectedSubject?.name ?? focus.subject, subjectId: selectedSubject?.id, chapterId: nextChapter?.id ?? null, topicId: nextTopic?.id ?? null, topic: nextTopic?.name ?? "" });
              }} options={activeChapters.map((item) => ({ value: item.id, label: item.name }))} ariaLabel="Focus chapter" placeholder="Choose a chapter" disabled={selectionLocked || activeChapters.length === 0} />
            </label>
            <label className="wp-field span-2">Focus topic
              <GlassSelect value={selectedTopic?.id ?? ""} onChange={(topicId) => {
                const nextTopic = activeTopics.find((item) => item.id === topicId);
                setFocusSelection({ subject: selectedSubject?.name ?? focus.subject, subjectId: selectedSubject?.id, chapterId: selectedChapter?.id ?? null, topicId: nextTopic?.id ?? null, topic: nextTopic?.name ?? "" });
              }} options={activeTopics.map((item) => ({ value: item.id, label: item.name }))} ariaLabel="Focus topic" placeholder="Choose a topic" disabled={selectionLocked || activeTopics.length === 0} />
            </label>
          </div>
          {selectionLocked && <p style={{ margin: 0, fontSize: "0.78rem", color: "var(--wp-ink-muted)" }}>Reset this focus block to change its study topic.</p>}

          {!isFocusMode ? (
            <p style={{ margin: 0, fontSize: "0.84rem", color: "var(--wp-ink-muted)", lineHeight: 1.5 }}>
              Break timers do not add study minutes. Switch back to Focus when you are ready for your next study block.
            </p>
          ) : focus.cycleLogged ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <p style={{ margin: 0, fontSize: "0.84rem", color: "var(--wp-emerald)", fontWeight: 600 }}>
                This focus block has already been saved to your Study Log.
              </p>
              <button
                type="button"
                className="wp-btn wp-btn-secondary"
                style={{ alignSelf: "flex-start" }}
                onClick={resetFocusTimer}
              >
                <RotateCcw size={14} /> Ready next block
              </button>
            </div>
          ) : canLogTimedBlock ? (
            <button
              type="button"
              className="wp-btn wp-btn-primary"
              style={{ alignSelf: "flex-start" }}
              onClick={() =>
                openNewSessionModal({
                  subject: selectedSubject?.name ?? focus.subject,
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
                  ? `Log completed ${focus.subject} block (${logMinutes}m)`
                  : `Log elapsed ${focus.subject} time (${logMinutes}m)`}
              </span>
              <ArrowRight size={15} />
            </button>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 10, alignItems: "flex-start" }}>
              <p style={{ margin: 0, fontSize: "0.84rem", color: "var(--wp-ink-muted)", lineHeight: 1.5 }}>
                Start the focus timer and complete at least 1 minute to log elapsed time automatically.
              </p>
              <button
                type="button"
                className="wp-link-btn"
                onClick={() => openNewSessionModal({ subject: selectedSubject?.name ?? focus.subject, chapterId: selectedChapter?.id, topicId: selectedTopic?.id, topic: selectedTopic?.name, source: "focus" })}
              >
                Or log a completed session manually <ArrowRight size={14} />
              </button>
            </div>
          )}
        </section>
      </div>
    </motion.div>
  );
}

import { motion } from "framer-motion";
import { Edit3, Plus, RotateCcw, Trash2 } from "@/components/AppleIcons";
import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { LoadingSlot } from "@/components/BookLoader";
import { GlassSelect } from "@/components/GlassSelect";
import { PAGE_TRANSITION } from "@/components/MotionPrimitives";
import { SearchInput } from "@/components/SearchInput";
import { useWorkspace } from "@/context/WorkspaceContext";
import { filterSessions } from "@/utils/analytics";
import { CONFIDENCE_LABELS, SUBJECT_COLORS } from "@/utils/constants";
import { addDaysToKey, formatMinutes, formatShortDate, todayKey } from "@/utils/dates";

export function StudyLogPage() {
  const {
    orderedSessions,
    openNewSessionModal,
    openEditSessionModal,
    deleteSession,
    snapshot,
    searchQuery,
    setSearchQuery,
  } = useWorkspace();

  const location = useLocation();
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [subject, setSubject] = useState("All subjects");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  useEffect(() => {
    const state = location.state as { focusSearch?: boolean } | null;
    if (state?.focusSearch) {
      requestAnimationFrame(() => searchInputRef.current?.focus());
    }
  }, [location.state]);

  const resolveSessionSubjectName = (session: typeof snapshot.sessions[number]): string =>
    snapshot.catalogue.subjects.find((item) => item.id === session.subjectId)?.name ?? session.subject;

  const resolveSessionTopicName = (session: typeof snapshot.sessions[number]): string => {
    const topic = snapshot.catalogue.topics.find((item) => item.id === session.topicId);
    return topic
      ? `${topic.name}${topic.status === "archived" ? " · Archived" : ""}`
      : session.topic;
  };

  const resolveSessionChapterName = (session: typeof snapshot.sessions[number]): string | null => {
    const chapter = session.chapterId
      ? snapshot.catalogue.chapters.find((item) => item.id === session.chapterId)
      : undefined;
    return chapter ? chapter.name : null;
  };

  const subjectOptions = useMemo(
    () => Array.from(new Set([
      ...snapshot.catalogue.subjects.filter((item) => item.status === "active").map((item) => item.name),
      ...orderedSessions.map((session) => resolveSessionSubjectName(session)),
    ])),
    [snapshot.catalogue.subjects, orderedSessions],
  );

  const filtered = useMemo(
    () => filterSessions(orderedSessions, { query: searchQuery, subject, dateFrom, dateTo }, snapshot.catalogue),
    [orderedSessions, searchQuery, subject, dateFrom, dateTo, snapshot.catalogue],
  );

  const filteredMinutes = useMemo(
    () => filtered.reduce((sum, s) => sum + s.minutes, 0),
    [filtered],
  );

  const hasFilters = Boolean(searchQuery.trim() || subject !== "All subjects" || dateFrom || dateTo);

  const resetFilters = () => {
    setSearchQuery("");
    setSubject("All subjects");
    setDateFrom("");
    setDateTo("");
  };

  const applyRollingWeek = () => {
    const today = todayKey();
    setDateFrom(addDaysToKey(today, -6));
    setDateTo(today);
  };

  return (
    <motion.div
      className="wp-page"
      initial={snapshot.preferences.reducedMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={PAGE_TRANSITION}
    >
      <div className="wp-page-head">
        <div>
          <div className="wp-kicker">Chronological record</div>
          <h1>Study Log</h1>
          <p>
            Search, filter by subject or calendar date range, and edit or remove any saved session.
          </p>
        </div>
        <div className="wp-head-actions">
          <button type="button" className="wp-btn wp-btn-secondary" onClick={applyRollingWeek}>
            This rolling week
          </button>
          <button type="button" className="wp-btn wp-btn-primary" onClick={() => openNewSessionModal()}>
            <Plus size={16} /> Log session
          </button>
        </div>
      </div>

      <section className="wp-card" aria-label="Session filters and history">
        <div className="wp-log-toolbar">
          <label className="wp-field">
            Search topic, subject, or mode
            <SearchInput
              ref={searchInputRef}
              variant="page"
              name="study-log-search"
              value={searchQuery}
              onClear={() => {
                setSearchQuery("");
                searchInputRef.current?.focus();
              }}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search quadratic, biology, revision…"
            />
          </label>

          <label className="wp-field">
            Subject
            <GlassSelect
              value={subject}
              onChange={setSubject}
              ariaLabel="Filter study log by subject"
              options={[
                { value: "All subjects", label: "All subjects", dividerAfter: true },
                ...subjectOptions.map((s) => ({ value: s, label: s })),
              ]}
            />
          </label>

          <label className="wp-field">
            From date
            <input
              className="wp-input wp-tabular"
              type="date"
              max={dateTo || todayKey()}
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
            />
          </label>

          <label className="wp-field">
            To date
            <input
              className="wp-input wp-tabular"
              type="date"
              min={dateFrom || undefined}
              max={todayKey()}
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
            />
          </label>

          <button
            type="button"
            className="wp-btn wp-btn-secondary"
            disabled={!hasFilters}
            onClick={resetFilters}
            style={{ minHeight: 44 }}
          >
            <RotateCcw size={14} /> Clear
          </button>
        </div>

        <div
          className="wp-tabular"
          style={{
            display: "flex",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 8,
            fontSize: "0.82rem",
            color: "var(--wp-ink-muted)",
            marginBottom: 10,
          }}
        >
          <span>
            Showing <strong style={{ color: "var(--wp-ink)" }}>{filtered.length}</strong>{" "}
            {filtered.length === 1 ? "entry" : "entries"}
          </span>
          <span>
            Filtered total: <strong style={{ color: "var(--wp-ink)" }}>{formatMinutes(filteredMinutes)}</strong>
          </span>
        </div>

        <LoadingSlot
          triggerKey={`${subject}|${dateFrom}|${dateTo}`}
          skipInitial
          durationMs={0}
          minHeight={190}
          size="sm"
          label="Filtering sessions…"
          reducedMotion={snapshot.preferences.reducedMotion}
        >
        {filtered.length > 0 ? (
          <div className="wp-log-table">
            <div className="wp-log-head">
              <span>Subject &amp; topic</span>
              <span>Study date</span>
              <span>Duration</span>
              <span>Confidence</span>
              <span style={{ textAlign: "right" }}>Actions</span>
            </div>

            {filtered.map((session) => {
              const palette = SUBJECT_COLORS[resolveSessionSubjectName(session)] ?? {
                cobalt: "var(--wp-cobalt)",
                tint: "var(--wp-cobalt-soft)",
                badge: "var(--wp-cobalt)",
              };
              return (
                <div className="wp-log-row" key={session.id}>
                  <div className="wp-row-main">
                    <span
                      className="wp-subject-dot"
                      style={{ background: palette.tint, color: palette.cobalt }}
                      aria-hidden="true"
                    >
                      {resolveSessionSubjectName(session)[0]}
                    </span>
                    <div className="wp-row-text">
                      <strong>{resolveSessionSubjectName(session)}</strong>
                      <span>
                        {(() => {
                          const chapterName = resolveSessionChapterName(session);
                          const topicLabel = resolveSessionTopicName(session);
                          const showChapter =
                            chapterName &&
                            chapterName.toLocaleLowerCase() !==
                              topicLabel.replace(/ · Archived$/, "").toLocaleLowerCase();
                          return showChapter ? `${chapterName} · ${topicLabel}` : topicLabel;
                        })()} · {session.mode}
                        {session.taskId
                          ? ` · Task: ${
                              snapshot.tasks.find((t) => t.id === session.taskId)?.title ??
                              session.taskTitle ??
                              "Planned task"
                            }`
                          : ""}
                      </span>
                    </div>
                  </div>

                  <span className="wp-tabular" style={{ fontSize: "0.85rem", color: "var(--wp-ink-secondary)" }}>
                    {formatShortDate(session.date)}
                  </span>

                  <strong className="wp-mono" style={{ fontSize: "0.88rem" }}>
                    {formatMinutes(session.minutes)}
                  </strong>

                  <div
                    style={{ display: "flex", alignItems: "center", gap: 8 }}
                    title={`Confidence ${session.confidence}/5 · ${CONFIDENCE_LABELS[session.confidence]}`}
                  >
                    <span className="wp-conf-dots" aria-hidden="true">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <i key={n} className={n <= session.confidence ? "filled" : ""} />
                      ))}
                    </span>
                    <span className="wp-tabular" style={{ fontSize: "0.78rem", color: "var(--wp-ink-muted)" }}>
                      {session.confidence}/5
                    </span>
                  </div>

                  <div style={{ display: "flex", justifyContent: "flex-end", gap: 6 }}>
                    <button
                      type="button"
                      className="wp-icon-btn"
                      onClick={() => openEditSessionModal(session)}
                      aria-label={`Edit ${resolveSessionSubjectName(session)} session`}
                    >
                      <Edit3 size={15} />
                    </button>
                    <button
                      type="button"
                      className="wp-icon-btn danger"
                      onClick={() => deleteSession(session.id)}
                      aria-label={`Delete ${resolveSessionSubjectName(session)} session`}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="wp-empty">
            <span className="wp-empty-icon" aria-hidden="true">
              {hasFilters ? <RotateCcw size={18} /> : <Edit3 size={18} />}
            </span>
            <strong>{hasFilters ? "No matching sessions" : "No sessions logged yet"}</strong>
            <p>
              {hasFilters
                ? "Try clearing your search or widening the selected date range."
                : "Log your first study session to start tracking time and confidence."}
            </p>
            {hasFilters ? (
              <button type="button" className="wp-btn wp-btn-secondary" onClick={resetFilters}>
                Reset all filters
              </button>
            ) : (
              <button type="button" className="wp-btn wp-btn-primary" onClick={() => openNewSessionModal()}>
                <Plus size={15} /> Log first session
              </button>
            )}
          </div>
        )}
        </LoadingSlot>
      </section>
    </motion.div>
  );
}

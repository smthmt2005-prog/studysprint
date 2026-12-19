import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, X } from "@/components/AppleIcons";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { GlassSelect, type GlassSelectOption } from "@/components/GlassSelect";
import { BACKDROP_TRANSITION, FluidConfidencePicker, FluidSheet } from "@/components/MotionPrimitives";
import { useWorkspace } from "@/context/WorkspaceContext";
import { CONFIDENCE_LABELS, STUDY_MODES } from "@/utils/constants";
import { todayKey, toLocalDateKey } from "@/utils/dates";

export function SessionModal() {
  const {
    sessionModalOpen,
    editingSession,
    prefilledSubject,
    prefilledMinutes,
    prefilledTopic,
    prefilledChapterId,
    prefilledTopicId,
    prefilledTaskId,
    prefilledTaskTitle,
    closeSessionModal,
    saveSession,
    snapshot,
  } = useWorkspace();

  const [subject, setSubject] = useState<string>("Mathematics");
  const [mode, setMode] = useState<string>("Practice");
  const [topic, setTopic] = useState<string>("");
  const [chapterId, setChapterId] = useState<string>("");
  const [topicId, setTopicId] = useState<string>("");
  const [minutes, setMinutes] = useState<string>("45");
  const [confidence, setConfidence] = useState<number>(3);
  const [date, setDate] = useState<string>(todayKey());
  const [taskId, setTaskId] = useState<string>("");
  const [taskTitle, setTaskTitle] = useState<string>("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  const restoreFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (sessionModalOpen) {
      restoreFocusRef.current = document.activeElement as HTMLElement | null;
      const activeSubjects = snapshot.catalogue.subjects.filter((item) => item.status === "active");
      if (editingSession) {
        const subjectRecord = activeSubjects.find((item) => item.id === editingSession.subjectId) ?? activeSubjects.find((item) => item.name === editingSession.subject);
        const matches = snapshot.catalogue.topics.filter((item) => item.status === "active" && item.subjectId === subjectRecord?.id && item.name.toLocaleLowerCase() === editingSession.topic.toLocaleLowerCase());
        const initialTopic = snapshot.catalogue.topics.find((item) => item.id === editingSession.topicId) ?? (matches.length === 1 ? matches[0] : undefined);
        const initialChapter = snapshot.catalogue.chapters.find((item) => item.id === initialTopic?.chapterId) ?? snapshot.catalogue.chapters.find((item) => item.id === editingSession.chapterId) ?? snapshot.catalogue.chapters.find((item) => item.subjectId === subjectRecord?.id && item.status === "active");
        setSubject(editingSession.subject);
        setChapterId(initialChapter?.id ?? "");
        setTopicId(initialTopic?.id ?? editingSession.topicId ?? "");
        setMode(editingSession.mode);
        setTopic(initialTopic && initialTopic.name === editingSession.topic ? "" : editingSession.topic);
        setMinutes(String(editingSession.minutes));
        setConfidence(editingSession.confidence);
        setDate(toLocalDateKey(editingSession.date));
        setTaskId(editingSession.taskId ?? "");
        setTaskTitle(editingSession.taskTitle ?? "");
      } else {
        const preferredSubject = prefilledSubject || "Mathematics";
        const subjectRecord = activeSubjects.find((item) => item.name === preferredSubject) ?? activeSubjects[0];
        const initialChapters = snapshot.catalogue.chapters.filter((item) => item.subjectId === subjectRecord?.id && item.status === "active").sort((a, b) => a.order - b.order);
        const matches = snapshot.catalogue.topics.filter((item) => item.status === "active" && item.subjectId === subjectRecord?.id && item.name.toLocaleLowerCase() === (prefilledTopic ?? "").toLocaleLowerCase());
        const preferredTopic = snapshot.catalogue.topics.find((item) => item.id === prefilledTopicId && item.status === "active") ?? (matches.length === 1 ? matches[0] : undefined);
        const initialChapter = snapshot.catalogue.chapters.find((item) => item.id === prefilledChapterId) ?? snapshot.catalogue.chapters.find((item) => item.id === preferredTopic?.chapterId) ?? initialChapters[0];
        const initialTopic = preferredTopic ?? snapshot.catalogue.topics.filter((item) => item.chapterId === initialChapter?.id && item.status === "active").sort((a, b) => a.order - b.order)[0];
        setSubject(subjectRecord?.name ?? preferredSubject);
        setChapterId(initialChapter?.id ?? "");
        setTopicId(initialTopic?.id ?? "");
        setMode("Practice");
        setTopic(prefilledTopic && !preferredTopic && prefilledChapterId ? prefilledTopic : "");
        setMinutes(prefilledMinutes ? String(prefilledMinutes) : "45");
        setConfidence(3);
        setDate(todayKey());
        setTaskId(prefilledTaskId ?? "");
        setTaskTitle(prefilledTaskTitle ?? "");
      }
      setErrors({});
    } else if (restoreFocusRef.current) {
      restoreFocusRef.current.focus?.();
      restoreFocusRef.current = null;
    }
  }, [sessionModalOpen, editingSession, prefilledSubject, prefilledMinutes, prefilledTopic, prefilledChapterId, prefilledTopicId, prefilledTaskId, prefilledTaskTitle, snapshot.catalogue]);

  useEffect(() => {
    if (!sessionModalOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeSessionModal();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [sessionModalOpen, closeSessionModal]);

  const activeSubjects = snapshot.catalogue.subjects.filter((item) => item.status === "active");
  const selectedSubject = activeSubjects.find((item) => item.name === subject);
  const subjectOptions = useMemo(() => {
    const list = activeSubjects.map((item) => item.name);
    if (subject && !list.includes(subject)) list.unshift(subject);
    return list;
  }, [activeSubjects, subject]);
  const activeChapters = snapshot.catalogue.chapters.filter((item) => item.subjectId === selectedSubject?.id && item.status === "active").sort((a, b) => a.order - b.order);
  const archivedEditingChapter = editingSession?.chapterId ? snapshot.catalogue.chapters.find((item) => item.id === editingSession.chapterId && item.status === "archived") : undefined;
  const chapterOptions = archivedEditingChapter && archivedEditingChapter.subjectId === selectedSubject?.id ? [...activeChapters, archivedEditingChapter] : activeChapters;
  const selectedChapter = chapterOptions.find((item) => item.id === chapterId) ?? (!editingSession ? chapterOptions[0] : undefined);
  const activeTopics = snapshot.catalogue.topics.filter((item) => item.chapterId === selectedChapter?.id && item.status === "active").sort((a, b) => a.order - b.order);
  const archivedEditingTopic = editingSession?.topicId ? snapshot.catalogue.topics.find((item) => item.id === editingSession.topicId && item.status === "archived") : undefined;
  const topicOptions = archivedEditingTopic ? [...activeTopics, archivedEditingTopic] : activeTopics;
  const selectedTopic = topicOptions.find((item) => item.id === topicId) ?? (!editingSession ? topicOptions[0] : undefined);

  const handleSubjectChange = (nextSubject: string) => {
    const nextRecord = activeSubjects.find((item) => item.name === nextSubject);
    const nextChapter = snapshot.catalogue.chapters
      .filter((item) => item.subjectId === nextRecord?.id && item.status === "active")
      .sort((a, b) => a.order - b.order)[0];
    const nextTopic = snapshot.catalogue.topics
      .filter((item) => item.chapterId === nextChapter?.id && item.status === "active")
      .sort((a, b) => a.order - b.order)[0];
    setSubject(nextSubject);
    setChapterId(nextChapter?.id ?? "");
    setTopicId(nextTopic?.id ?? "");
    setTopic("");
    setErrors((prev) => ({ ...prev, subject: "", topic: "" }));
  };

  const handleChapterChange = (nextChapterId: string) => {
    const nextTopic = snapshot.catalogue.topics
      .filter((item) => item.chapterId === nextChapterId && item.status === "active")
      .sort((a, b) => a.order - b.order)[0];
    setChapterId(nextChapterId);
    setTopicId(nextTopic?.id ?? "");
    setTopic("");
  };

  const handleTopicChange = (nextTopicId: string) => {
    setTopicId(nextTopicId);
    setTopic("");
    setErrors((prev) => ({ ...prev, topic: "" }));
  };

  const taskOptions = useMemo<GlassSelectOption[]>(() => {
    const options: GlassSelectOption[] = [
      { value: "", label: "No linked planned task", dividerAfter: snapshot.tasks.length > 0 },
    ];
    const seen = new Set<string>();
    for (const task of snapshot.tasks) {
      if (!task.done || task.id === taskId) {
        seen.add(task.id);
        options.push({
          value: task.id,
          label: `${task.subject} · ${task.title}`,
        });
      }
    }
    if (taskId && !seen.has(taskId)) {
      options.push({
        value: taskId,
        label: taskTitle ? `${taskTitle} (removed from plan)` : "Previously linked task",
      });
    }
    return options;
  }, [snapshot.tasks, taskId, taskTitle]);

  const handleTaskChange = (nextTaskId: string) => {
    setTaskId(nextTaskId);
    if (!nextTaskId) {
      setTaskTitle("");
      return;
    }
    const found = snapshot.tasks.find((t) => t.id === nextTaskId);
    if (found) {
      setTaskTitle(found.title);
      const taskSubject = activeSubjects.find((item) => item.name === found.subject);
      if (taskSubject) handleSubjectChange(taskSubject.name);
      else setSubject(found.subject);
      if (!editingSession && found.estimatedMinutes && minutes === "45") {
        setMinutes(String(found.estimatedMinutes));
      }
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedTopic && !editingSession) {
      setErrors({ topic: "Choose a topic from Study Space before saving a new session." });
      return;
    }
    const res = saveSession({
      id: editingSession?.id,
      subject,
      topic: selectedTopic?.name ?? (editingSession?.topic || topic.trim()),
      subjectId: selectedSubject?.id ?? editingSession?.subjectId,
      chapterId: selectedTopic?.chapterId ?? (editingSession && !selectedTopic ? editingSession.chapterId : selectedChapter?.id) ?? null,
      topicId: selectedTopic?.id ?? (editingSession && !selectedTopic ? editingSession.topicId : null) ?? null,
      minutes,
      confidence,
      mode,
      date,
      taskId: taskId || undefined,
      taskTitle: taskId ? taskTitle || snapshot.tasks.find((t) => t.id === taskId)?.title : undefined,
    });
    if (!res.ok) {
      setErrors(res.errors);
    }
  };

  return (
    <AnimatePresence>
      {sessionModalOpen && (
        <motion.div
          className="wp-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={BACKDROP_TRANSITION}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) closeSessionModal();
          }}
        >
          <FluidSheet
            open={sessionModalOpen}
            onClose={closeSessionModal}
            className="wp-modal wp-liquid-overlay"
            ariaLabelledBy="session-modal-title"
            reducedMotion={snapshot.preferences.reducedMotion}
          >
            <form onSubmit={handleSubmit} noValidate style={{ display: "flex", flexDirection: "column", gap: 18 }}>
              <div className="wp-modal-head">
                <div>
                  <div className="wp-kicker">{editingSession ? "Edit session" : "Log study session"}</div>
                  <h2 id="session-modal-title">
                    {editingSession ? "Update study entry" : "Record a study block"}
                  </h2>
                  <p>Track duration, date, and your confidence rating from 1 to 5.</p>
                </div>
                <button
                  type="button"
                  className="wp-icon-btn"
                  onClick={closeSessionModal}
                  aria-label="Close session dialog"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="wp-form-grid">
                <label className="wp-field">
                  Subject
                  <GlassSelect
                    value={subject}
                    onChange={handleSubjectChange}
                    options={subjectOptions}
                    ariaLabel="Subject"
                    invalid={Boolean(errors.subject)}
                  />
                  {errors.subject && <span className="wp-field-error">{errors.subject}</span>}
                </label>

                <label className="wp-field">
                  Study mode
                  <GlassSelect
                    value={mode}
                    onChange={setMode}
                    options={STUDY_MODES}
                    ariaLabel="Study mode"
                    invalid={Boolean(errors.mode)}
                  />
                  {errors.mode && <span className="wp-field-error">{errors.mode}</span>}
                </label>

                <label className="wp-field">
                  Chapter
                  <GlassSelect
                    value={selectedChapter?.id ?? ""}
                    onChange={handleChapterChange}
                    options={chapterOptions.map((item) => ({ value: item.id, label: item.status === "archived" ? `Archived · ${item.name}` : item.name }))}
                    ariaLabel="Chapter"
                    placeholder="Choose a chapter"
                    disabled={chapterOptions.length === 0}
                  />
                </label>

                <label className="wp-field">
                  Topic
                  <GlassSelect
                    value={selectedTopic?.id ?? ""}
                    onChange={handleTopicChange}
                    options={activeTopics.map((item) => ({ value: item.id, label: item.name }))}
                    ariaLabel="Topic"
                    placeholder="Choose a topic"
                    disabled={activeTopics.length === 0}
                  />
                </label>

                <div className="wp-field span-2">
                  <span>Study topic</span>
                  <GlassSelect value={selectedTopic?.id ?? ""} onChange={handleTopicChange}
                    options={topicOptions.map((item) => ({ value: item.id, label: item.status === "archived" ? `Archived · ${item.name}` : item.name }))}
                    ariaLabel="Study topic" placeholder="Choose a topic" disabled={topicOptions.length === 0} />
                  {errors.topic && <span className="wp-field-error">{errors.topic}</span>}
                  {editingSession && !selectedTopic && <span className="wp-field-hint">Legacy topic retained: {editingSession.topic}. It remains unchanged unless you choose a catalogue topic.</span>}
                  {topicOptions.length === 0 && !editingSession && <span className="wp-field-hint">Add a topic in Study Space before logging a new session for this subject.</span>}
                </div>

                {taskOptions.length > 1 && (
                  <label className="wp-field span-2">
                    Linked planned task (optional)
                    <GlassSelect
                      value={taskId}
                      onChange={handleTaskChange}
                      options={taskOptions}
                      ariaLabel="Linked planned task"
                    />
                  </label>
                )}

                <label className="wp-field">
                  Duration (minutes)
                  <input
                    className="wp-input wp-tabular"
                    type="number"
                    min={1}
                    max={1440}
                    step={1}
                    value={minutes}
                    onChange={(e) => {
                      setMinutes(e.target.value);
                      setErrors((prev) => ({ ...prev, minutes: "" }));
                    }}
                  />
                  {errors.minutes && <span className="wp-field-error">{errors.minutes}</span>}
                </label>

                <label className="wp-field">
                  Study date
                  <input
                    className="wp-input wp-tabular"
                    type="date"
                    max={todayKey()}
                    value={date}
                    onChange={(e) => {
                      setDate(e.target.value);
                      setErrors((prev) => ({ ...prev, date: "" }));
                    }}
                  />
                  {errors.date && <span className="wp-field-error">{errors.date}</span>}
                </label>

                <div className="wp-field span-2">
                  <span>
                    Confidence: <strong>{confidence} / 5</strong> · {CONFIDENCE_LABELS[confidence]}
                  </span>
                  <FluidConfidencePicker
                    value={confidence}
                    onChange={setConfidence}
                    reducedMotion={snapshot.preferences.reducedMotion}
                  />
                  {errors.confidence && <span className="wp-field-error">{errors.confidence}</span>}
                </div>
              </div>

              <div className="wp-modal-actions">
                <button type="button" className="wp-btn wp-btn-secondary" onClick={closeSessionModal}>
                  Cancel
                </button>
                <button type="submit" className="wp-btn wp-btn-primary">
                  <span>{editingSession ? "Save changes" : "Save session"}</span>
                  <ArrowRight size={15} />
                </button>
              </div>
            </form>
          </FluidSheet>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

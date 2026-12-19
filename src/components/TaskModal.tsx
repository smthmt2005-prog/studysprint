import { AnimatePresence, motion } from "framer-motion";
import { Plus, X } from "@/components/AppleIcons";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { GlassSelect, type GlassSelectOption } from "@/components/GlassSelect";
import { BACKDROP_TRANSITION, FluidSheet } from "@/components/MotionPrimitives";
import { useWorkspace } from "@/context/WorkspaceContext";
import { DEFAULT_SUBJECTS, TASK_PRIORITIES } from "@/utils/constants";
import { todayKey } from "@/utils/dates";

const TASK_SUBJECT_OPTIONS: GlassSelectOption[] = [
  { value: "General", label: "General", dividerAfter: true },
  ...DEFAULT_SUBJECTS.map((s) => ({ value: s, label: s })),
];

const TASK_PRIORITY_OPTIONS: GlassSelectOption[] = TASK_PRIORITIES.map((p) => ({
  value: p,
  label: p,
  dot: p === "High" ? "red" : p === "Medium" ? "gray" : "muted",
}));

export function TaskModal() {
  const { taskModalOpen, closeTaskModal, addTask, snapshot } = useWorkspace();
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState<string>("Mathematics");
  const [priority, setPriority] = useState<string>("Medium");
  const [due, setDue] = useState<string>(todayKey());
  const [estimatedMinutes, setEstimatedMinutes] = useState<string>("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  const inputRef = useRef<HTMLInputElement>(null);
  const restoreFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (taskModalOpen) {
      restoreFocusRef.current = document.activeElement as HTMLElement | null;
      setTitle("");
      setSubject("Mathematics");
      setPriority("Medium");
      setDue(todayKey());
      setEstimatedMinutes("");
      setErrors({});
      requestAnimationFrame(() => inputRef.current?.focus());
    } else if (restoreFocusRef.current) {
      restoreFocusRef.current.focus?.();
      restoreFocusRef.current = null;
    }
  }, [taskModalOpen]);

  useEffect(() => {
    if (!taskModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeTaskModal();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [taskModalOpen, closeTaskModal]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const res = addTask({ title, subject, due, priority, estimatedMinutes });
    if (!res.ok) setErrors(res.errors);
  };

  return (
    <AnimatePresence>
      {taskModalOpen && (
        <motion.div
          className="wp-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={BACKDROP_TRANSITION}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) closeTaskModal();
          }}
        >
          <FluidSheet
            open={taskModalOpen}
            onClose={closeTaskModal}
            className="wp-modal wp-liquid-overlay"
            ariaLabelledBy="task-modal-title"
            reducedMotion={snapshot.preferences.reducedMotion}
          >
            <form onSubmit={handleSubmit} noValidate style={{ display: "flex", flexDirection: "column", gap: 18 }}>
              <div className="wp-modal-head">
                <div>
                  <div className="wp-kicker">Daily plan</div>
                  <h2 id="task-modal-title">Add a study task</h2>
                  <p>Keep the action concrete so you can finish it in one session.</p>
                </div>
                <button
                  type="button"
                  className="wp-icon-btn"
                  onClick={closeTaskModal}
                  aria-label="Close task dialog"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="wp-form-grid">
                <label className="wp-field span-2">
                  Task title
                  <input
                    ref={inputRef}
                    className="wp-input"
                    value={title}
                    onChange={(e) => {
                      setTitle(e.target.value);
                      setErrors((prev) => ({ ...prev, title: "" }));
                    }}
                    placeholder="e.g. Solve 10 trigonometry practice problems"
                    maxLength={140}
                  />
                  {errors.title && <span className="wp-field-error">{errors.title}</span>}
                </label>

                <label className="wp-field">
                  Subject
                  <GlassSelect
                    value={subject}
                    onChange={setSubject}
                    options={TASK_SUBJECT_OPTIONS}
                    ariaLabel="Subject"
                  />
                </label>

                <label className="wp-field">
                  Priority
                  <GlassSelect
                    value={priority}
                    onChange={setPriority}
                    options={TASK_PRIORITY_OPTIONS}
                    ariaLabel="Priority"
                  />
                </label>

                <label className="wp-field">
                  Due date
                  <input
                    className="wp-input wp-tabular"
                    type="date"
                    value={due}
                    onChange={(e) => {
                      setDue(e.target.value);
                      setErrors((prev) => ({ ...prev, due: "" }));
                    }}
                  />
                  {errors.due && <span className="wp-field-error">{errors.due}</span>}
                </label>

                <label className="wp-field">
                  Estimated duration (min, optional)
                  <input
                    className="wp-input wp-tabular"
                    type="number"
                    min={1}
                    max={1440}
                    step={1}
                    placeholder="e.g. 45"
                    value={estimatedMinutes}
                    onChange={(e) => {
                      setEstimatedMinutes(e.target.value);
                      setErrors((prev) => ({ ...prev, estimatedMinutes: "" }));
                    }}
                  />
                  {errors.estimatedMinutes && (
                    <span className="wp-field-error">{errors.estimatedMinutes}</span>
                  )}
                </label>
              </div>

              <div className="wp-modal-actions">
                <button type="button" className="wp-btn wp-btn-secondary" onClick={closeTaskModal}>
                  Cancel
                </button>
                <button type="submit" className="wp-btn wp-btn-primary">
                  <Plus size={15} />
                  <span>Add task</span>
                </button>
              </div>
            </form>
          </FluidSheet>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

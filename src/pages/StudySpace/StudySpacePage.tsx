import { AnimatePresence, motion } from "framer-motion";
import { Atom, Code2, Globe2, ScrollText } from "lucide-react";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  X,
} from "@/components/AppleIcons";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { BACKDROP_TRANSITION, FluidSheet, PAGE_TRANSITION } from "@/components/MotionPrimitives";
import { useWorkspace } from "@/context/WorkspaceContext";
import { SUBJECT_COLORS } from "@/utils/constants";
import { formatMinutes } from "@/utils/dates";
import "./notebook.css";

type NotebookPage = { id: string; title: string; content: string };

type SpaceDialogState =
  | {
      kind: "input";
      kicker: string;
      title: string;
      description?: string;
      fieldLabel: string;
      placeholder?: string;
      initialValue: string;
      submitLabel: string;
      onSubmit: (value: string) => string | null | void;
    }
  | {
      kind: "confirm";
      kicker: string;
      title: string;
      description: string;
      confirmLabel: string;
      danger?: boolean;
      onConfirm: () => void;
    }
  | {
      kind: "move-topic";
      kicker: string;
      title: string;
      description: string;
      destinations: Array<{ id: string; name: string; orderLabel: string }>;
      onSelect: (chapterId: string) => void;
    };

function StudySpaceDialog({
  dialog,
  reducedMotion,
  onClose,
}: {
  dialog: SpaceDialogState | null;
  reducedMotion: boolean;
  onClose: () => void;
}) {
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!dialog) return;
    setValue(dialog.kind === "input" ? dialog.initialValue : "");
    setError("");
    const frame =
      dialog.kind === "input"
        ? requestAnimationFrame(() => {
            inputRef.current?.focus();
            inputRef.current?.select();
          })
        : null;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => {
      if (frame !== null) cancelAnimationFrame(frame);
      window.removeEventListener("keydown", handleKey);
    };
  }, [dialog, onClose]);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!dialog || dialog.kind !== "input") return;
    const trimmed = value.trim();
    if (!trimmed) {
      setError("Please enter a name.");
      return;
    }
    const err = dialog.onSubmit(trimmed);
    if (typeof err === "string" && err) {
      setError(err);
      return;
    }
    onClose();
  };

  return (
    <AnimatePresence>
      {dialog && (
        <motion.div
          className="wp-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={BACKDROP_TRANSITION}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) onClose();
          }}
        >
          <FluidSheet
            open={Boolean(dialog)}
            onClose={onClose}
            className="wp-modal wp-liquid-overlay"
            ariaLabelledBy="space-dialog-title"
            reducedMotion={reducedMotion}
          >
            {dialog.kind === "input" && (
              <form onSubmit={handleSubmit} noValidate style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                <div className="wp-modal-head">
                  <div>
                    <div className="wp-kicker">{dialog.kicker}</div>
                    <h2 id="space-dialog-title">{dialog.title}</h2>
                    {dialog.description && <p>{dialog.description}</p>}
                  </div>
                  <button type="button" className="wp-icon-btn" onClick={onClose} aria-label="Close dialog">
                    <X size={16} />
                  </button>
                </div>

                <label className="wp-field">
                  {dialog.fieldLabel}
                  <input
                    ref={inputRef}
                    className="wp-input"
                    type="text"
                    value={value}
                    onChange={(event) => {
                      setValue(event.currentTarget.value);
                      if (error) setError("");
                    }}
                    placeholder={dialog.placeholder}
                    maxLength={100}
                    autoComplete="off"
                  />
                  {error && <span className="wp-field-error">{error}</span>}
                </label>

                <div className="wp-modal-actions">
                  <button type="button" className="wp-btn wp-btn-secondary" onClick={onClose}>
                    Cancel
                  </button>
                  <button type="submit" className="wp-btn wp-btn-primary">
                    {dialog.submitLabel}
                  </button>
                </div>
              </form>
            )}

            {dialog.kind === "confirm" && (
              <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                <div className="wp-modal-head">
                  <div>
                    <div className="wp-kicker">{dialog.kicker}</div>
                    <h2 id="space-dialog-title">{dialog.title}</h2>
                    <p>{dialog.description}</p>
                  </div>
                  <button type="button" className="wp-icon-btn" onClick={onClose} aria-label="Close dialog">
                    <X size={16} />
                  </button>
                </div>

                <div className="wp-modal-actions">
                  <button type="button" className="wp-btn wp-btn-secondary" onClick={onClose}>
                    Cancel
                  </button>
                  <button
                    type="button"
                    className={`wp-btn ${dialog.danger ? "wp-btn-danger" : "wp-btn-primary"}`}
                    onClick={() => {
                      dialog.onConfirm();
                      onClose();
                    }}
                  >
                    {dialog.confirmLabel}
                  </button>
                </div>
              </div>
            )}

            {dialog.kind === "move-topic" && (
              <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                <div className="wp-modal-head">
                  <div>
                    <div className="wp-kicker">{dialog.kicker}</div>
                    <h2 id="space-dialog-title">{dialog.title}</h2>
                    <p>{dialog.description}</p>
                  </div>
                  <button type="button" className="wp-icon-btn" onClick={onClose} aria-label="Close dialog">
                    <X size={16} />
                  </button>
                </div>

                {dialog.destinations.length > 0 ? (
                  <div className="wp-move-chapter-list" role="listbox" aria-label="Destination chapters">
                    {dialog.destinations.map((dest) => (
                      <button
                        key={dest.id}
                        type="button"
                        className="wp-move-chapter-option"
                        onClick={() => {
                          dialog.onSelect(dest.id);
                          onClose();
                        }}
                      >
                        <span className="wp-tabular wp-move-chapter-num">{dest.orderLabel}</span>
                        <span className="wp-move-chapter-name">{dest.name}</span>
                        <ChevronRight size={15} />
                      </button>
                    ))}
                  </div>
                ) : (
                  <p style={{ margin: 0, fontSize: "0.88rem", color: "var(--wp-ink-muted)" }}>
                    Add another chapter in this subject first to move this topic.
                  </p>
                )}

                <div className="wp-modal-actions">
                  <button type="button" className="wp-btn wp-btn-secondary" onClick={onClose}>
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </FluidSheet>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function SubjectMark({ subject }: { subject: string }) {
  const iconProps = { size: 23, strokeWidth: 1.8, "aria-hidden": true as const };
  const marks: Record<string, React.ReactNode> = {
    Mathematics: <span className="wp-subject-mark__symbol" aria-hidden="true">∑</span>,
    Science: <Atom {...iconProps} />,
    English: <span className="wp-subject-mark__word" aria-hidden="true">ENG</span>,
    History: <ScrollText {...iconProps} />,
    Geography: <Globe2 {...iconProps} />,
    Computer: <Code2 {...iconProps} />,
    Marathi: <span className="wp-subject-mark__devanagari" lang="mr" aria-hidden="true">म</span>,
    Hindi: <span className="wp-subject-mark__devanagari" lang="hi" aria-hidden="true">हि</span>,
  };
  return <>{marks[subject] ?? <span className="wp-subject-mark__fallback" aria-hidden="true">{subject.slice(0, 2)}</span>}</>;
}

function createPage(title = "Untitled page"): NotebookPage {
  return { id: `page_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`, title, content: "" };
}

function parseNotebook(raw: string, chapter: string): NotebookPage[] {
  if (!raw) return [createPage(chapter)];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (
      parsed && typeof parsed === "object" &&
      "format" in parsed && (parsed as { format?: unknown }).format === "studysprint-notebook-v1" &&
      "pages" in parsed && Array.isArray((parsed as { pages?: unknown }).pages)
    ) {
      const pages = (parsed as { pages: unknown[] }).pages
        .filter((page): page is Record<string, unknown> => Boolean(page) && typeof page === "object")
        .map((page, index) => ({
          id: typeof page.id === "string" ? page.id : `page_${index}`,
          title: typeof page.title === "string" ? page.title : `Page ${index + 1}`,
          content: typeof page.content === "string" ? page.content : "",
        }));
      return pages.length ? pages : [createPage(chapter)];
    }
  } catch {
    // Legacy notes were plain text. Preserve them verbatim on the first notebook page.
  }
  return [{ ...createPage(chapter), content: raw }];
}

const NOTEBOOK_TAGS = new Set(["P", "BR", "STRONG", "B", "EM", "I", "U", "H2", "H3", "UL", "OL", "LI", "MARK", "SPAN"]);

function countNotebookWords(html: string): number {
  if (typeof document === "undefined") return html.replace(/<[^>]*>/g, " ").trim().split(/\s+/).filter(Boolean).length;
  const container = document.createElement("div");
  container.innerHTML = sanitizeNotebookHtml(html);
  return (container.textContent ?? "").trim().split(/\s+/).filter(Boolean).length;
}

function extractNotebookHeadings(html: string): string[] {
  if (typeof DOMParser === "undefined") return [];
  const parsed = new DOMParser().parseFromString(sanitizeNotebookHtml(html), "text/html");
  const seen = new Set<string>();
  return Array.from(parsed.body.querySelectorAll("h2, h3"))
    .map((heading) => (heading.textContent ?? "").replace(/\s+/g, " ").trim())
    .filter((heading) => {
      const key = heading.toLocaleLowerCase();
      if (!heading || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

function sanitizeNotebookHtml(html: string): string {
  if (typeof DOMParser === "undefined") return html.replace(/<(?!\/?(?:p|br|strong|b|em|i|u|h2|h3|ul|ol|li|mark|span)\b)[^>]*>/gi, "");
  const parsed = new DOMParser().parseFromString(html, "text/html");
  const cleanNode = (node: Node): Node | null => {
    if (node.nodeType === Node.TEXT_NODE) return document.createTextNode(node.textContent ?? "");
    if (!(node instanceof HTMLElement)) return null;
    if (!NOTEBOOK_TAGS.has(node.tagName)) {
      const fragment = document.createDocumentFragment();
      Array.from(node.childNodes).forEach((child) => {
        const clean = cleanNode(child);
        if (clean) fragment.appendChild(clean);
      });
      return fragment;
    }
    const clean = document.createElement(node.tagName.toLowerCase());
    if (node.tagName === "SPAN") {
      const background = node.style.backgroundColor;
      if (background && /^(rgb\(244,\s*211,\s*104\)|#f4d368)$/i.test(background)) {
        (clean as HTMLElement).style.backgroundColor = "#f4d368";
      }
    }
    Array.from(node.childNodes).forEach((child) => {
      const safeChild = cleanNode(child);
      if (safeChild) clean.appendChild(safeChild);
    });
    return clean;
  };
  const output = document.createElement("div");
  Array.from(parsed.body.childNodes).forEach((node) => {
    const clean = cleanNode(node);
    if (clean) output.appendChild(clean);
  });
  return output.innerHTML;
}

function NotebookEditor({
  page,
  pageNumber,
  onChange,
}: {
  page: NotebookPage;
  pageNumber: number;
  onChange: (content: string) => void;
}) {
  const editorRef = useRef<HTMLDivElement>(null);

  // Only hydrate when switching pages. Syncing on every keystroke resets the caret.
  useEffect(() => {
    if (editorRef.current) editorRef.current.innerHTML = sanitizeNotebookHtml(page.content);
  }, [page.id]);

  const handleInput = (event: FormEvent<HTMLDivElement>) => {
    onChange(sanitizeNotebookHtml(event.currentTarget.innerHTML));
  };

  return (
    <div className="study-notebook__page study-notebook__page--right">
      <span className="study-notebook__page-label">{String(pageNumber).padStart(2, "0")}</span>
      <div
        ref={editorRef}
        className="study-notebook__editor"
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-label={page.title}
        aria-multiline="true"
        data-placeholder="Start writing your notes here…"
        onInput={handleInput}
        onBlur={(event) => onChange(sanitizeNotebookHtml(event.currentTarget.innerHTML))}
      />
    </div>
  );
}

function runEditorCommand(command: string, value?: string) {
  const selection = window.getSelection();
  const savedRange = selection && selection.rangeCount > 0 ? selection.getRangeAt(0).cloneRange() : null;
  const editor = document.querySelector<HTMLElement>(".study-notebook__editor");
  if (!editor) return;
  editor.focus();
  if (savedRange && editor.contains(savedRange.commonAncestorContainer)) {
    const restoredSelection = window.getSelection();
    restoredSelection?.removeAllRanges();
    restoredSelection?.addRange(savedRange);
  }
  document.execCommand(command, false, value);
  editor.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "format" }));
}

export function StudySpacePage() {
  const { subject: subjectParam } = useParams<{ subject?: string }>();
  const navigate = useNavigate();
  const {
    subjectSummaries,
    snapshot,
    setTopicNote,
    addRevision,
    openNewSessionModal,
    addCatalogueSubject,
    renameCatalogueSubject,
    archiveCatalogueSubject,
    addCatalogueNote,
    renameCatalogueChapter,
    archiveCatalogueChapter,
    addCatalogueTopic,
    renameCatalogueTopic,
    moveCatalogueTopic,
    archiveCatalogueTopic,
  } = useWorkspace();

  const decodedSubject = subjectParam
    ? (() => {
        try {
          return decodeURIComponent(subjectParam);
        } catch {
          return subjectParam;
        }
      })()
    : null;
  const [selectedChapter, setSelectedChapter] = useState<string | null>(null);
  const [selectedTopic, setSelectedTopic] = useState<string | null>(null);
  const [activePage, setActivePage] = useState(0);
  const [saveState, setSaveState] = useState<"saved" | "saving">("saved");
  const [newNoteOpen, setNewNoteOpen] = useState(false);
  const [newNoteTitle, setNewNoteTitle] = useState("");
  const [newNoteError, setNewNoteError] = useState("");
  const [spaceDialog, setSpaceDialog] = useState<SpaceDialogState | null>(null);
  const newNoteInputRef = useRef<HTMLInputElement>(null);
  const saveStateTimerRef = useRef<number | null>(null);
  const activeSubjects = snapshot.catalogue.subjects.filter((item) => item.status === "active");

  useEffect(() => () => {
    if (saveStateTimerRef.current !== null) window.clearTimeout(saveStateTimerRef.current);
  }, []);

  useEffect(() => {
    setSelectedChapter(null);
    setSelectedTopic(null);
    setActivePage(0);
    setNewNoteOpen(false);
    setNewNoteTitle("");
    setNewNoteError("");
    setSpaceDialog(null);
  }, [decodedSubject]);

  useEffect(() => {
    if (!newNoteOpen) return;
    const frame = requestAnimationFrame(() => newNoteInputRef.current?.focus());
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setNewNoteOpen(false);
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", handleKey);
    };
  }, [newNoteOpen]);

  if (decodedSubject) {
    const subjectRecord = activeSubjects.find((item) => item.name === decodedSubject);
    const summary = subjectSummaries.find((s) => s.name === decodedSubject);
    const chapters = snapshot.catalogue.chapters
      .filter((item) => item.subjectId === subjectRecord?.id && item.status === "active")
      .sort((a, b) => a.order - b.order);
    const currentChapter = chapters.find((item) => item.id === selectedChapter) ?? chapters[0];
    const topics = snapshot.catalogue.topics
      .filter((item) => item.chapterId === currentChapter?.id && item.status === "active")
      .sort((a, b) => a.order - b.order);
    const activeTopicRecord = topics.find((item) => item.id === selectedTopic) ?? topics[0];
    const activeTopic = activeTopicRecord?.name ?? currentChapter?.name ?? "Choose a topic";
    const legacyNoteKey = currentChapter ? `${decodedSubject}::${currentChapter.name}` : "";
    const noteKey = activeTopicRecord ? `topic:${activeTopicRecord.id}` : legacyNoteKey;
    const rawNote = snapshot.notes[noteKey] ?? (activeTopicRecord?.name === currentChapter?.name ? snapshot.notes[legacyNoteKey] : undefined) ?? "";
    const pages = parseNotebook(rawNote, activeTopic);
    const safePageIndex = Math.min(activePage, Math.max(0, pages.length - 1));
    const currentPage = pages[safePageIndex] ?? pages[0];
    const revisionHeadings = extractNotebookHeadings(currentPage.content);
    const scheduledTopics = new Set(
      (snapshot.revisions ?? [])
        .filter((item) => item.subject === decodedSubject)
        .map((item) => item.topic.trim().toLocaleLowerCase()),
    );
    const palette = SUBJECT_COLORS[decodedSubject] ?? {
      cobalt: "var(--wp-cobalt)",
      tint: "var(--wp-cobalt-soft)",
      badge: "var(--wp-cobalt)",
    };

    const savePages = (nextPages: NotebookPage[]) => {
      setSaveState("saving");
      setTopicNote(noteKey, JSON.stringify({ format: "studysprint-notebook-v1", pages: nextPages }));
      if (saveStateTimerRef.current !== null) window.clearTimeout(saveStateTimerRef.current);
      saveStateTimerRef.current = window.setTimeout(() => {
        saveStateTimerRef.current = null;
        setSaveState("saved");
      }, 450);
    };

    const updatePage = (patch: Partial<NotebookPage>) => {
      const latestRaw = snapshot.notes[noteKey] ?? (activeTopicRecord?.name === currentChapter?.name ? snapshot.notes[legacyNoteKey] : undefined) ?? "";
      const latestPages = parseNotebook(latestRaw, activeTopic);
      const nextPages = latestPages.map((page, index) =>
        index === safePageIndex ? { ...page, ...patch } : page,
      );
      savePages(nextPages);
    };

    const addPage = () => {
      const next = [...pages, createPage(`Page ${pages.length + 1}`)];
      savePages(next);
      setActivePage(next.length - 1);
    };

    const deletePage = () => {
      if (pages.length <= 1) return;
      setSpaceDialog({
        kind: "confirm",
        kicker: decodedSubject,
        title: "Delete notebook page?",
        description: `Remove “${currentPage.title || `Page ${safePageIndex + 1}`}” from this topic. This cannot be undone.`,
        confirmLabel: "Delete page",
        danger: true,
        onConfirm: () => {
          const next = pages.filter((_, index) => index !== safePageIndex);
          savePages(next);
          setActivePage(Math.max(0, safePageIndex - 1));
        },
      });
    };

    const openNewNoteModal = () => {
      setNewNoteTitle("");
      setNewNoteError("");
      setNewNoteOpen(true);
    };

    const handleCreateNote = (event: FormEvent) => {
      event.preventDefault();
      if (!subjectRecord) {
        setNewNoteError("Could not find this subject.");
        return;
      }
      const res = addCatalogueNote(subjectRecord.id, newNoteTitle);
      if (!res.ok) {
        setNewNoteError(res.error);
        return;
      }
      setSelectedChapter(res.chapterId);
      setSelectedTopic(res.topicId);
      setActivePage(0);
      setNewNoteOpen(false);
      setNewNoteTitle("");
      setNewNoteError("");
      window.requestAnimationFrame(() => {
        document.querySelector<HTMLElement>(".study-notebook__editor")?.focus();
      });
    };

    return (
      <motion.div
        className="wp-page"
        initial={snapshot.preferences.reducedMotion ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={PAGE_TRANSITION}
      >
        <div>
          <Link to="/space" className="wp-link-btn">
            <ArrowLeft size={15} /> All subjects
          </Link>
        </div>

        <section className="wp-card" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 16 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <span
              className="wp-subject-dot"
              style={{ width: 48, height: 48, fontSize: "1.2rem", background: palette.tint, color: palette.cobalt }}
            >
              <SubjectMark subject={decodedSubject} />
            </span>
            <div>
              <div className="wp-kicker">Subject workspace</div>
              <h1 style={{ fontFamily: "var(--wp-font-display)", margin: 0, fontSize: "1.65rem" }}>
                {decodedSubject}
              </h1>
              <span className="wp-tabular" style={{ fontSize: "0.85rem", color: "var(--wp-ink-muted)" }}>
                {summary ? formatMinutes(summary.totalMinutes) : "0m"} all-time · {summary?.sessionCount ?? 0} sessions · Confidence{" "}
                {summary?.averageConfidence !== null && summary?.averageConfidence !== undefined
                  ? `${summary.averageConfidence.toFixed(1)} / 5`
                  : "—"}
              </span>
            </div>
          </div>
          <div className="wp-space-header-actions">
            <button
              type="button"
              className="wp-btn wp-btn-secondary"
              onClick={() => {
                if (!subjectRecord) return;
                setSpaceDialog({
                  kind: "input",
                  kicker: "Subject workspace",
                  title: "Rename subject",
                  description: "Updates this subject everywhere across StudySprint.",
                  fieldLabel: "Subject name",
                  initialValue: decodedSubject,
                  submitLabel: "Save name",
                  onSubmit: (next) => {
                    if (next === decodedSubject) return null;
                    if (!renameCatalogueSubject(subjectRecord.id, next)) {
                      return "A subject with that name already exists.";
                    }
                    navigate(`/subjects/${encodeURIComponent(next)}`);
                    return null;
                  },
                });
              }}
            >
              Rename
            </button>
            <button
              type="button"
              className="wp-btn wp-btn-ghost"
              onClick={() => {
                if (!subjectRecord) return;
                setSpaceDialog({
                  kind: "confirm",
                  kicker: "Archive subject",
                  title: `Archive ${decodedSubject}?`,
                  description: "Study history, revision logs, and notebook entries will remain safe.",
                  confirmLabel: "Archive subject",
                  onConfirm: () => {
                    archiveCatalogueSubject(subjectRecord.id);
                    navigate("/space");
                  },
                });
              }}
            >
              Archive
            </button>
            <button type="button" className="wp-btn wp-btn-primary" onClick={() => openNewSessionModal({ subject: decodedSubject, topic: activeTopic })}>
              <Plus size={15} /> Log {decodedSubject}
            </button>
          </div>
        </section>

        <section className="wp-card study-notebook-workspace">
          <div className="wp-card-head study-notebook-workspace__heading">
            <div>
              <h2>Chapters, revision &amp; notes</h2>
              <p>Create a new note to add a chapter and canonical topic connected across StudySprint.</p>
            </div>
            <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
              <span className="study-notebook-workspace__count">
                {chapters.length} {chapters.length === 1 ? "chapter" : "chapters"}
              </span>
              <button
                type="button"
                className="wp-btn wp-btn-primary"
                onClick={openNewNoteModal}
                disabled={!subjectRecord}
              >
                <Plus size={14} /> Add New Note
              </button>
            </div>
          </div>

          {chapters.length > 0 ? (
            <>
              <div className="study-notebook__shelf">
                <div className="study-notebook__chapter-list" aria-label="Notebook chapters">
                  <span className="study-notebook__shelf-label">Chapters</span>
                  {chapters.map((chapter, index) => (
                    <button
                      key={chapter.id}
                      type="button"
                      className="study-notebook__chapter-chip"
                      aria-pressed={currentChapter?.id === chapter.id}
                      onClick={() => { setSelectedChapter(chapter.id); setSelectedTopic(null); setActivePage(0); }}
                    >
                      {String(index + 1).padStart(2, "0")} · {chapter.name}
                    </button>
                  ))}
                </div>

                {currentChapter && (
                  <div className="study-notebook__meta-bar">
                    <div className="study-notebook__topic-strip" aria-label="Topics in chapter">
                      <span className="study-notebook__shelf-label">Topics</span>
                      {topics.map((topic) => (
                        <button
                          key={topic.id}
                          type="button"
                          className="study-notebook__chapter-chip is-compact"
                          aria-pressed={activeTopicRecord?.id === topic.id}
                          onClick={() => { setSelectedTopic(topic.id); setActivePage(0); }}
                        >
                          {topic.name}
                        </button>
                      ))}
                    </div>

                    <div className="study-notebook__meta-actions">
                      {activeTopicRecord && (
                        <>
                          <button
                            type="button"
                            className="study-notebook__inline-action"
                            onClick={() => {
                              setSpaceDialog({
                                kind: "input",
                                kicker: currentChapter.name,
                                title: "Rename topic",
                                fieldLabel: "Topic name",
                                initialValue: activeTopicRecord.name,
                                submitLabel: "Save name",
                                onSubmit: (name) => {
                                  if (name !== activeTopicRecord.name && !renameCatalogueTopic(activeTopicRecord.id, name)) {
                                    return "Could not rename topic. Try a different name.";
                                  }
                                  return null;
                                },
                              });
                            }}
                          >
                            Rename topic
                          </button>
                          <button
                            type="button"
                            className="study-notebook__inline-action"
                            onClick={() => {
                              const destinations = chapters
                                .map((item, index) => ({
                                  id: item.id,
                                  name: item.name,
                                  orderLabel: String(index + 1).padStart(2, "0"),
                                }))
                                .filter((item) => item.id !== currentChapter.id);
                              setSpaceDialog({
                                kind: "move-topic",
                                kicker: activeTopicRecord.name,
                                title: "Move topic to chapter",
                                description: `Choose the destination chapter inside ${decodedSubject}.`,
                                destinations,
                                onSelect: (targetChapterId) => {
                                  moveCatalogueTopic(activeTopicRecord.id, targetChapterId);
                                  setSelectedChapter(targetChapterId);
                                },
                              });
                            }}
                          >
                            Move
                          </button>
                          <button
                            type="button"
                            className="study-notebook__inline-action"
                            onClick={() => {
                              setSpaceDialog({
                                kind: "confirm",
                                kicker: currentChapter.name,
                                title: `Archive “${activeTopicRecord.name}”?`,
                                description: "Its study history and notes remain preserved.",
                                confirmLabel: "Archive topic",
                                onConfirm: () => {
                                  archiveCatalogueTopic(activeTopicRecord.id);
                                  setSelectedTopic(null);
                                },
                              });
                            }}
                          >
                            Archive topic
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        className="study-notebook__inline-action"
                        onClick={() => {
                          setSpaceDialog({
                            kind: "input",
                            kicker: decodedSubject,
                            title: "Rename chapter",
                            fieldLabel: "Chapter name",
                            initialValue: currentChapter.name,
                            submitLabel: "Save name",
                            onSubmit: (name) => {
                              if (name !== currentChapter.name && !renameCatalogueChapter(currentChapter.id, name)) {
                                return "Could not rename chapter. Try a different name.";
                              }
                              return null;
                            },
                          });
                        }}
                      >
                        Rename chapter
                      </button>
                      <button
                        type="button"
                        className="study-notebook__inline-action is-subtle"
                        onClick={() => {
                          setSpaceDialog({
                            kind: "confirm",
                            kicker: decodedSubject,
                            title: `Archive “${currentChapter.name}”?`,
                            description: "This chapter and its topics will be hidden from active notes while keeping history intact.",
                            confirmLabel: "Archive chapter",
                            onConfirm: () => {
                              archiveCatalogueChapter(currentChapter.id);
                              setSelectedChapter(null);
                              setSelectedTopic(null);
                            },
                          });
                        }}
                      >
                        Archive chapter
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <section className="study-notebook" aria-label={`${activeTopic} notebook`}>
                <header className="study-notebook__top">
                  <div className="study-notebook__chapter">
                    <label className="study-notebook__eyebrow" htmlFor="study-notebook-page-title">
                      {decodedSubject} · {currentChapter?.name ?? "Note"}
                      {activeTopicRecord && activeTopicRecord.name !== currentChapter?.name ? ` · ${activeTopicRecord.name}` : ""}
                      {" · EDIT PAGE TITLE"}
                    </label>
                  <input
                    id="study-notebook-page-title"
                    className="study-notebook__title-input"
                    type="text"
                    autoComplete="off"
                    spellCheck={false}
                    aria-label="Edit notebook page title"
                    value={currentPage.title}
                    placeholder="Click to name this page…"
                    onChange={(event) => updatePage({ title: event.currentTarget.value })}
                  />
                </div>
                <div className="study-notebook__tools" role="toolbar" aria-label="Text formatting">
                  <button className="study-notebook__tool" type="button" title="Bold" aria-label="Bold" onMouseDown={(event) => event.preventDefault()} onClick={() => runEditorCommand("bold")}>B</button>
                  <button className="study-notebook__tool" type="button" title="Italic" aria-label="Italic" onMouseDown={(event) => event.preventDefault()} onClick={() => { runEditorCommand("italic"); }}><em>I</em></button>
                  <button className="study-notebook__tool" type="button" title="Underline" aria-label="Underline" onMouseDown={(event) => event.preventDefault()} onClick={() => { runEditorCommand("underline"); }}>U</button>
                  <button className="study-notebook__tool" type="button" title="Heading" aria-label="Heading" onMouseDown={(event) => event.preventDefault()} onClick={() => runEditorCommand("formatBlock", "h2")}>H</button>
                  <button className="study-notebook__tool" type="button" title="Bulleted list" aria-label="Bulleted list" onMouseDown={(event) => event.preventDefault()} onClick={() => runEditorCommand("insertUnorderedList")}>•</button>
                  <button className="study-notebook__tool" type="button" title="Numbered list" aria-label="Numbered list" onMouseDown={(event) => event.preventDefault()} onClick={() => runEditorCommand("insertOrderedList")}>1.</button>
                  <button className="study-notebook__tool" type="button" title="Highlight" aria-label="Highlight" onMouseDown={(event) => event.preventDefault()} onClick={() => runEditorCommand("hiliteColor", "#f4d368")}>▧</button>
                  <button className="study-notebook__tool" type="button" title="Undo" aria-label="Undo" onMouseDown={(event) => event.preventDefault()} onClick={() => runEditorCommand("undo")}>↶</button>
                  <button className="study-notebook__tool" type="button" title="Redo" aria-label="Redo" onMouseDown={(event) => event.preventDefault()} onClick={() => runEditorCommand("redo")}>↷</button>
                </div>
              </header>

              <div className="study-notebook__single-page">
                <motion.div
                  key={currentPage.id}
                  className="study-notebook__page-turn"
                  initial={snapshot.preferences.reducedMotion ? false : { opacity: 0.72, x: 7, rotateY: 1.8 }}
                  animate={{ opacity: 1, x: 0, rotateY: 0 }}
                  transition={{ duration: 0.22, ease: "easeOut" }}
                  style={{ transformOrigin: "left center" }}
                >
                  <NotebookEditor
                    page={currentPage}
                    pageNumber={safePageIndex + 1}
                    onChange={(content) => updatePage({ content })}
                  />
                </motion.div>
              </div>

              <footer className="study-notebook__foot">
                <span>{saveState === "saving" ? "Saving…" : "Saved locally"} · {countNotebookWords(currentPage.content)} {countNotebookWords(currentPage.content) === 1 ? "word" : "words"}</span>
                <div className="study-notebook__pager">
                  <button type="button" aria-label="Previous page" disabled={safePageIndex === 0} onClick={() => setActivePage((index) => Math.max(0, index - 1))}><ChevronLeft size={15} /></button>
                  <span>{safePageIndex + 1} / {pages.length}</span>
                  <button type="button" aria-label="Next page" disabled={safePageIndex >= pages.length - 1} onClick={() => setActivePage((index) => Math.min(pages.length - 1, index + 1))}><ChevronRight size={15} /></button>
                  <button className="study-notebook__add" type="button" onClick={addPage}><Plus size={13} /> Page</button>
                  <button className="study-notebook__tool" type="button" aria-label="Delete page" title="Delete page" disabled={pages.length <= 1} onClick={deletePage}><Trash2 size={14} /></button>
                </div>
              </footer>
            </section>

            <section className="study-notebook-revision-source" aria-label="Notebook headings for revision">
              <div className="study-notebook-revision-source__intro">
                <div>
                  <span className="study-notebook__eyebrow">From this page</span>
                  <h3>Headings for revision</h3>
                  <p>Use the H tool in your notes to create headings. Choose only the topics you want to revisit.</p>
                </div>
                <span className="study-notebook-revision-source__count">{revisionHeadings.length} found</span>
              </div>

              {revisionHeadings.length > 0 ? (
                <div className="study-notebook-revision-source__list">
                  {revisionHeadings.map((heading) => {
                    const isScheduled = scheduledTopics.has(heading.toLocaleLowerCase());
                    const isTooLong = heading.length > 120;
                    return (
                      <div className="study-notebook-revision-source__row" key={heading}>
                        <span>{heading}</span>
                        <button
                          type="button"
                          className={isScheduled ? "is-scheduled" : ""}
                          disabled={isScheduled || isTooLong}
                          title={isTooLong ? "Revision topics must be 120 characters or fewer" : undefined}
                          onClick={() => {
                            const linkedTopic = snapshot.catalogue.topics.find((item) =>
                              item.status === "active" &&
                              item.chapterId === currentChapter?.id &&
                              item.name.toLocaleLowerCase() === heading.toLocaleLowerCase()
                            );
                            const linkedTopicId = linkedTopic?.id
                              ?? (currentChapter ? addCatalogueTopic(currentChapter.id, heading) : null);
                            const canonicalTopicName = linkedTopic?.name ?? heading;
                            addRevision({
                              subject: decodedSubject,
                              subjectId: subjectRecord?.id,
                              chapterId: currentChapter?.id ?? null,
                              topicId: linkedTopicId,
                              topic: canonicalTopicName,
                              confidence: 3,
                            });
                          }}
                        >
                          {isScheduled ? "Scheduled" : isTooLong ? "Too long" : "Add to revision"}
                        </button>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="study-notebook-revision-source__empty">
                  No headings yet. Select a line in your notes, then use the <strong>H</strong> formatting tool to turn it into a revision topic.
                </p>
              )}
            </section>
            </>
          ) : (
            <div className="wp-empty" style={{ marginTop: 10 }}>
              <span className="wp-empty-icon" aria-hidden="true">
                <ScrollText size={20} />
              </span>
              <strong>No notes in {decodedSubject} yet</strong>
              <p>Create your first note to add a chapter and canonical topic connected across StudySprint.</p>
              <button
                type="button"
                className="wp-btn wp-btn-primary"
                onClick={openNewNoteModal}
                disabled={!subjectRecord}
              >
                <Plus size={14} /> Add New Note
              </button>
            </div>
          )}
        </section>

        <AnimatePresence>
          {newNoteOpen && (
            <motion.div
              className="wp-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={BACKDROP_TRANSITION}
              onMouseDown={(event) => {
                if (event.target === event.currentTarget) setNewNoteOpen(false);
              }}
            >
              <FluidSheet
                open={newNoteOpen}
                onClose={() => setNewNoteOpen(false)}
                className="wp-modal wp-liquid-overlay"
                ariaLabelledBy="new-note-modal-title"
                reducedMotion={snapshot.preferences.reducedMotion}
              >
                <form onSubmit={handleCreateNote} noValidate style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                  <div className="wp-modal-head">
                    <div>
                      <div className="wp-kicker">{decodedSubject}</div>
                      <h2 id="new-note-modal-title">Add New Note</h2>
                      <p>Creates a new chapter, canonical topic, and notebook file synced across StudySprint.</p>
                    </div>
                    <button
                      type="button"
                      className="wp-icon-btn"
                      onClick={() => setNewNoteOpen(false)}
                      aria-label="Close new note dialog"
                    >
                      <X size={16} />
                    </button>
                  </div>

                  <label className="wp-field">
                    Note &amp; chapter title
                    <input
                      ref={newNoteInputRef}
                      className="wp-input"
                      type="text"
                      value={newNoteTitle}
                      onChange={(event) => {
                        setNewNoteTitle(event.currentTarget.value);
                        if (newNoteError) setNewNoteError("");
                      }}
                      placeholder={`e.g. Chapter ${chapters.length + 1} notes`}
                      maxLength={100}
                      autoComplete="off"
                    />
                    {newNoteError && <span className="wp-field-error">{newNoteError}</span>}
                  </label>

                  <div className="wp-modal-actions">
                    <button type="button" className="wp-btn wp-btn-secondary" onClick={() => setNewNoteOpen(false)}>
                      Cancel
                    </button>
                    <button type="submit" className="wp-btn wp-btn-primary">
                      <Plus size={15} /> Create Note
                    </button>
                  </div>
                </form>
              </FluidSheet>
            </motion.div>
          )}
        </AnimatePresence>

        <StudySpaceDialog
          dialog={spaceDialog}
          reducedMotion={snapshot.preferences.reducedMotion}
          onClose={() => setSpaceDialog(null)}
        />
      </motion.div>
    );
  }

  return (
    <motion.div className="wp-page" initial={snapshot.preferences.reducedMotion ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={PAGE_TRANSITION}>
      <div className="wp-page-head">
        <div>
          <div className="wp-kicker">Your learning map</div>
          <h1>Study Space</h1>
          <p>One catalogue for every subject, chapter, topic, note and future study session.</p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button
            type="button"
            className="wp-btn wp-btn-secondary"
            onClick={() => {
              setSpaceDialog({
                kind: "input",
                kicker: "Study Space",
                title: "Add new subject",
                description: "Create a dedicated workspace for chapters, notes, sessions, and recall.",
                fieldLabel: "Subject name",
                placeholder: "e.g. Physics, Economics",
                initialValue: "",
                submitLabel: "Create subject",
                onSubmit: (name) => {
                  const id = addCatalogueSubject(name);
                  if (!id) return "A subject with that name already exists.";
                  navigate(`/subjects/${encodeURIComponent(name)}`);
                  return null;
                },
              });
            }}
          >
            <Plus size={15} /> Add subject
          </button>
          <button type="button" className="wp-btn wp-btn-primary" onClick={() => openNewSessionModal()}>
            <Plus size={16} /> Log session
          </button>
        </div>
      </div>

      <div className="wp-subject-grid">
        {activeSubjects.map((subjectRecord) => {
          const subject = subjectSummaries.find((item) => item.name === subjectRecord.name) ?? {
            name: subjectRecord.name, weekMinutes: 0, totalMinutes: 0, sessionCount: 0,
            averageConfidence: null, lastStudiedKey: null, daysSinceLastStudy: null,
          };
          const palette = SUBJECT_COLORS[subject.name] ?? {
            cobalt: "var(--wp-cobalt)",
            tint: "var(--wp-cobalt-soft)",
            badge: "var(--wp-cobalt)",
          };
          const progressPct = Math.min(100, Math.round((subject.totalMinutes / 240) * 100));
          return (
            <button
              key={subject.name}
              type="button"
              className="wp-card wp-subject-tile"
              style={{ ["--subject-accent" as string]: palette.cobalt } as React.CSSProperties}
              onClick={() => navigate(`/subjects/${encodeURIComponent(subject.name)}`)}
            >
              <div className="wp-subject-tile__top">
                <span className="wp-subject-dot" style={{ background: palette.tint, color: palette.cobalt }}>
                  <SubjectMark subject={subject.name} />
                </span>
                <span className="wp-subject-tile__chevron" aria-hidden="true">
                  <ChevronRight size={15} />
                </span>
              </div>
              <div className="wp-subject-tile__body">
                <strong>{subject.name}</strong>
                <span className="wp-tabular wp-subject-tile__meta">
                  {subject.sessionCount} session{subject.sessionCount === 1 ? "" : "s"} · {subject.averageConfidence !== null ? `Confidence ${subject.averageConfidence.toFixed(1)}/5` : "No ratings yet"}
                </span>
              </div>
              <div className="wp-subject-tile__footer">
                <div className="wp-progress-track">
                  <span className="wp-progress-fill" style={{ width: `${progressPct}%`, background: palette.cobalt }} />
                </div>
                <span className="wp-tabular wp-subject-tile__stat">
                  {subject.totalMinutes > 0 ? `${formatMinutes(subject.totalMinutes)} total · ${formatMinutes(subject.weekMinutes)} this week` : "Ready for your first session"}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      <StudySpaceDialog
        dialog={spaceDialog}
        reducedMotion={snapshot.preferences.reducedMotion}
        onClose={() => setSpaceDialog(null)}
      />
    </motion.div>
  );
}

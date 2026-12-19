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

  const decodedSubject = subjectParam ? decodeURIComponent(subjectParam) : null;
  const [selectedChapter, setSelectedChapter] = useState<string | null>(null);
  const [selectedTopic, setSelectedTopic] = useState<string | null>(null);
  const [activePage, setActivePage] = useState(0);
  const [saveState, setSaveState] = useState<"saved" | "saving">("saved");
  const [newNoteOpen, setNewNoteOpen] = useState(false);
  const [newNoteTitle, setNewNoteTitle] = useState("");
  const [newNoteError, setNewNoteError] = useState("");
  const newNoteInputRef = useRef<HTMLInputElement>(null);
  const activeSubjects = snapshot.catalogue.subjects.filter((item) => item.status === "active");

  useEffect(() => {
    setSelectedChapter(null);
    setSelectedTopic(null);
    setActivePage(0);
    setNewNoteOpen(false);
    setNewNoteTitle("");
    setNewNoteError("");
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
      window.setTimeout(() => setSaveState("saved"), 450);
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
      if (pages.length <= 1 || !window.confirm("Delete this notebook page? This cannot be undone.")) return;
      const next = pages.filter((_, index) => index !== safePageIndex);
      savePages(next);
      setActivePage(Math.max(0, safePageIndex - 1));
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
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <button type="button" className="wp-btn wp-btn-secondary" onClick={() => {
              const next = window.prompt("Rename subject", decodedSubject);
              if (next && renameCatalogueSubject(subjectRecord?.id ?? "", next)) navigate(`/subjects/${encodeURIComponent(next.trim())}`);
            }}>Rename subject</button>
            <button type="button" className="wp-btn wp-btn-ghost" onClick={() => {
              if (subjectRecord && window.confirm(`Archive ${decodedSubject}? Study history and notes will remain.`)) { archiveCatalogueSubject(subjectRecord.id); navigate("/space"); }
            }}>Archive</button>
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
              <div className="study-notebook__chapter-list" aria-label="Notebook chapters">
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
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", padding: "8px 0 14px" }}>
                  <span className="wp-kicker">Topics</span>
                  {topics.map((topic) => (
                    <button key={topic.id} type="button" className="study-notebook__chapter-chip" aria-pressed={activeTopicRecord?.id === topic.id} onClick={() => { setSelectedTopic(topic.id); setActivePage(0); }}>
                      {topic.name}
                    </button>
                  ))}
                  {activeTopicRecord && <>
                    <button type="button" className="wp-btn wp-btn-ghost" onClick={() => {
                      const name = window.prompt("Rename topic", activeTopicRecord.name);
                      if (name) renameCatalogueTopic(activeTopicRecord.id, name);
                    }}>Rename topic</button>
                    <button type="button" className="wp-btn wp-btn-ghost" onClick={() => {
                      const destination = window.prompt("Move to chapter number:\n" + chapters.map((item, index) => `${index + 1}. ${item.name}`).join("\n"));
                      const index = Number(destination) - 1;
                      if (Number.isInteger(index) && chapters[index] && chapters[index].id !== currentChapter.id) {
                        moveCatalogueTopic(activeTopicRecord.id, chapters[index].id);
                        setSelectedChapter(chapters[index].id);
                      }
                    }}>Move</button>
                    <button type="button" className="wp-btn wp-btn-ghost" onClick={() => {
                      if (window.confirm("Archive this topic? Its history and notes remain.")) { archiveCatalogueTopic(activeTopicRecord.id); setSelectedTopic(null); }
                    }}>Archive</button>
                  </>}
                  <button type="button" className="wp-btn wp-btn-ghost" onClick={() => {
                    const name = window.prompt("Rename chapter", currentChapter.name);
                    if (name) renameCatalogueChapter(currentChapter.id, name);
                  }}>Rename chapter</button>
                  <button type="button" className="wp-btn wp-btn-ghost" onClick={() => {
                    if (window.confirm("Archive this chapter and its topics?")) { archiveCatalogueChapter(currentChapter.id); setSelectedChapter(null); setSelectedTopic(null); }
                  }}>Archive chapter</button>
                </div>
              )}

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
              <strong>No notes in {decodedSubject} yet</strong>
              <p>Create your first note to add a chapter and canonical topic connected across Focus, Tracker, Log, Recall, Flashcards, and Analytics.</p>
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

                  <div className="wp-modal-foot">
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
          <button type="button" className="wp-btn wp-btn-secondary" onClick={() => {
            const name = window.prompt("New subject name");
            if (name) { const id = addCatalogueSubject(name); if (id) navigate(`/subjects/${encodeURIComponent(name.trim())}`); }
          }}><Plus size={15} /> Add subject</button>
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
          const subjectAccent = {
            Mathematics: "#66849a",
            "Science 1": "#648c84",
            "Science 2": "#648c84",
            History: "#ad806e",
            Geography: "#8a9271",
            English: "#7f829f",
            Marathi: "#9a7b8c",
            Hindi: "#ad8961",
          }[subject.name] ?? "#788a91";
          return (
            <button
              key={subject.name}
              type="button"
              className="wp-card wp-subject-tile"
              style={{ ["--subject-accent" as string]: subjectAccent } as React.CSSProperties}
              onClick={() => navigate(`/subjects/${encodeURIComponent(subject.name)}`)}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%" }}>
                <span className="wp-subject-dot" style={{ background: palette.tint, color: palette.cobalt }}><SubjectMark subject={subject.name} /></span>
                <ChevronRight size={16} style={{ color: "var(--wp-ink-muted)" }} />
              </div>
              <div>
                <strong style={{ display: "block", fontSize: "1.02rem", fontFamily: "var(--wp-font-display)" }}>{subject.name}</strong>
                <span className="wp-tabular" style={{ fontSize: "0.82rem", color: "var(--wp-ink-muted)" }}>
                  {subject.sessionCount} session{subject.sessionCount === 1 ? "" : "s"} · {subject.averageConfidence !== null ? `Confidence ${subject.averageConfidence.toFixed(1)}/5` : "No ratings yet"}
                </span>
              </div>
              <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: 6 }}>
                <div className="wp-progress-track"><span className="wp-progress-fill" style={{ width: `${progressPct}%`, background: palette.cobalt }} /></div>
                <span className="wp-tabular" style={{ fontSize: "0.79rem", color: "var(--wp-ink-secondary)", fontWeight: 600 }}>
                  {subject.totalMinutes > 0 ? `${formatMinutes(subject.totalMinutes)} total · ${formatMinutes(subject.weekMinutes)} this week` : "Ready for your first session"}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </motion.div>
  );
}

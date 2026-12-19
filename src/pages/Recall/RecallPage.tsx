import { motion } from "framer-motion";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Plus,
  RotateCcw,
  Shuffle,
  Trash2,
} from "@/components/AppleIcons";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { useLocation } from "react-router-dom";
import { LoadingSlot } from "@/components/BookLoader";
import { GlassPlaqueFlashcard } from "@/components/GlassPlaqueFlashcard";
import { GlassSelect, type GlassSelectOption } from "@/components/GlassSelect";
import {
  APPLE_SPRING_SNAPPY,
  FluidConfidencePicker,
  PAGE_TRANSITION,
} from "@/components/MotionPrimitives";
import { useWorkspace } from "@/context/WorkspaceContext";
import type { StudyCatalogue } from "@/types/study";
import { CONFIDENCE_LABELS, SUBJECT_COLORS } from "@/utils/constants";
import { formatShortDate, todayKey } from "@/utils/dates";

type RecallTab = "revision" | "flashcards";

type NotebookRevisionOption = {
  id: string;
  subject: string;
  topic: string;
  subjectId?: string;
  chapterId?: string;
  topicId?: string;
};

function collectNotebookRevisionOptions(
  notes: Record<string, string>,
  catalogue: StudyCatalogue,
): NotebookRevisionOption[] {
  const options: NotebookRevisionOption[] = [];
  const activeSubjects = catalogue.subjects.filter((item) => item.status === "active");
  const activeChapters = catalogue.chapters.filter((item) => item.status === "active");
  const activeTopics = catalogue.topics.filter((item) => item.status === "active");

  for (const [noteKey, raw] of Object.entries(notes)) {
    if (typeof raw !== "string" || !raw.trim()) continue;

    let subject = "";
    let subjectId: string | undefined;
    let chapterId: string | undefined;
    let parentTopicId: string | undefined;

    if (noteKey.startsWith("topic:")) {
      parentTopicId = noteKey.slice("topic:".length);
      const parentTopic = activeTopics.find((item) => item.id === parentTopicId);
      if (!parentTopic) continue;
      const chapter = activeChapters.find((item) => item.id === parentTopic.chapterId);
      const subjectRecord = activeSubjects.find((item) => item.id === parentTopic.subjectId);
      if (!chapter || !subjectRecord) continue;
      subject = subjectRecord.name;
      subjectId = subjectRecord.id;
      chapterId = chapter.id;
    } else {
      const separator = noteKey.indexOf("::");
      if (separator < 1) continue;
      subject = noteKey.slice(0, separator).trim();
      const chapterName = noteKey.slice(separator + 2).trim();
      if (!subject || !chapterName) continue;
      const subjectRecord = activeSubjects.find(
        (item) => item.name.toLocaleLowerCase() === subject.toLocaleLowerCase(),
      );
      const chapter = activeChapters.find(
        (item) =>
          item.subjectId === subjectRecord?.id &&
          item.name.toLocaleLowerCase() === chapterName.toLocaleLowerCase(),
      );
      subjectId = subjectRecord?.id;
      chapterId = chapter?.id;
      subject = subjectRecord?.name ?? subject;
    }

    let pages: unknown[] = [];
    try {
      const parsed: unknown = JSON.parse(raw);
      if (
        parsed && typeof parsed === "object" &&
        "format" in parsed &&
        (parsed as { format?: unknown }).format === "studysprint-notebook-v1" &&
        "pages" in parsed && Array.isArray((parsed as { pages?: unknown }).pages)
      ) {
        pages = (parsed as { pages: unknown[] }).pages;
      } else {
        pages = [{ content: raw }];
      }
    } catch {
      pages = [{ content: raw }];
    }

    pages.forEach((page, pageIndex) => {
      if (!page || typeof page !== "object" || !("content" in page)) return;
      const html = String((page as { content?: unknown }).content ?? "");
      if (!html || typeof DOMParser === "undefined") return;
      const parsed = new DOMParser().parseFromString(html, "text/html");
      parsed.body.querySelectorAll("h2, h3").forEach((heading, headingIndex) => {
        const topic = (heading.textContent ?? "").replace(/\s+/g, " ").trim();
        if (!topic || topic.length > 120) return;
        const exactTopic = activeTopics.find(
          (item) =>
            item.subjectId === subjectId &&
            item.chapterId === chapterId &&
            item.name.toLocaleLowerCase() === topic.toLocaleLowerCase(),
        );
        options.push({
          id: `heading:${noteKey}::page-${pageIndex}::heading-${headingIndex}`,
          subject,
          topic: exactTopic?.name ?? topic,
          ...(subjectId ? { subjectId } : {}),
          ...(chapterId ? { chapterId } : {}),
          ...(exactTopic?.id ? { topicId: exactTopic.id } : {}),
        });
      });
    });
  }

  // Include catalogue topics even when their notebook has no formatted heading yet.
  for (const topic of activeTopics) {
    const subject = activeSubjects.find((item) => item.id === topic.subjectId);
    if (!subject) continue;
    if (options.some((option) => option.topicId === topic.id && option.topic === topic.name)) continue;
    options.push({
      id: `catalogue:${topic.id}`,
      subject: subject.name,
      topic: topic.name,
      subjectId: subject.id,
      chapterId: topic.chapterId,
      topicId: topic.id,
    });
  }

  return options.sort((a, b) =>
    a.subject.localeCompare(b.subject) || a.topic.localeCompare(b.topic),
  );
}

export function RecallPage() {
  const {
    revisionQueue,
    addRevision,
    completeRevision,
    deleteRevision,
    flashcards,
    addFlashcard,
    reviewFlashcard,
    deleteFlashcard,
    snapshot,
    addCatalogueTopic,
  } = useWorkspace();

  const location = useLocation();
  const [tab, setTab] = useState<RecallTab>(() => {
    const st = location.state as { tab?: RecallTab } | null;
    return st?.tab === "flashcards" ? "flashcards" : "revision";
  });

  // Revision form
  const [revSubject, setRevSubject] = useState<string>(() =>
    snapshot.catalogue.subjects.find((item) => item.status === "active" && item.name === "Mathematics")?.name
      ?? snapshot.catalogue.subjects.find((item) => item.status === "active")?.name
      ?? "",
  );
  const [revTopic, setRevTopic] = useState<string>("");
  const [revConfidence, setRevConfidence] = useState<number>(3);
  const [revErrors, setRevErrors] = useState<Record<string, string>>({});
  const [reviewingId, setReviewingId] = useState<string | null>(() => {
    const st = location.state as { focusRevisionId?: string } | null;
    return st?.focusRevisionId ?? null;
  });
  const [reviewScore, setReviewScore] = useState<number>(4);

  useEffect(() => {
    const st = location.state as { tab?: RecallTab; focusRevisionId?: string } | null;
    if (st?.tab === "flashcards" || st?.tab === "revision") {
      setTab(st.tab);
    }
    if (st?.focusRevisionId) {
      const target = [...revisionQueue.overdue, ...revisionQueue.dueToday, ...revisionQueue.upcoming].find(
        (item) => item.id === st.focusRevisionId,
      );
      if (target) {
        setTab("revision");
        setReviewingId(target.id);
        setReviewScore(target.confidence);
      }
    }
  }, [location.state, revisionQueue]);

  // Flashcard study deck state
  const [cardFilterSubject, setCardFilterSubject] = useState<string>("All subjects");
  const [dueOnly, setDueOnly] = useState<boolean>(false);
  const [shuffledOrder, setShuffledOrder] = useState<string[] | null>(null);
  const [shuffleEpoch, setShuffleEpoch] = useState<number>(0);
  const [cardIndex, setCardIndex] = useState<number>(0);
  const [flipped, setFlipped] = useState<boolean>(false);
  const [sessionReviewedIds, setSessionReviewedIds] = useState<string[]>([]);
  const [sessionRecalledIds, setSessionRecalledIds] = useState<string[]>([]);
  const [fcSubject, setFcSubject] = useState<string>(() =>
    snapshot.catalogue.subjects.find((item) => item.status === "active" && item.name === "Mathematics")?.name
      ?? snapshot.catalogue.subjects.find((item) => item.status === "active")?.name
      ?? "",
  );
  const [fcChapterId, setFcChapterId] = useState<string>("");
  const [fcTopicId, setFcTopicId] = useState<string>("");
  const [fcFront, setFcFront] = useState<string>("");
  const [fcBack, setFcBack] = useState<string>("");
  const [fcErrors, setFcErrors] = useState<Record<string, string>>({});

  const reducedMotion = snapshot.preferences.reducedMotion;
  const today = todayKey();
  const activeSubjects = snapshot.catalogue.subjects.filter((item) => item.status === "active");
  const resolveCanonicalSubject = useCallback(
    (subjectId: string | undefined, fallback: string) =>
      (subjectId && snapshot.catalogue.subjects.find((item) => item.id === subjectId)?.name) ?? fallback,
    [snapshot.catalogue.subjects],
  );
  const resolveCanonicalTopic = useCallback(
    (topicId: string | null | undefined, fallback: string) => {
      const match = topicId
        ? snapshot.catalogue.topics.find((item) => item.id === topicId)
        : undefined;
      return match ? `${match.name}${match.status === "archived" ? " · Archived" : ""}` : fallback;
    },
    [snapshot.catalogue.topics],
  );
  const deckFilterOptions = useMemo<GlassSelectOption[]>(() => [
    { value: "All subjects", label: "All subjects", dividerAfter: true },
    ...activeSubjects.map((item) => ({ value: item.name, label: item.name })),
  ], [activeSubjects]);
  const notebookRevisionOptions = useMemo(
    () => collectNotebookRevisionOptions(snapshot.notes ?? {}, snapshot.catalogue),
    [snapshot.notes, snapshot.catalogue],
  );
  const subjectNotebookOptions = useMemo(
    () => notebookRevisionOptions.filter(
      (option) => option.subject.trim().toLocaleLowerCase() === revSubject.trim().toLocaleLowerCase(),
    ),
    [notebookRevisionOptions, revSubject],
  );
  const selectedRevisionOption = subjectNotebookOptions.find((option) => option.id === revTopic);

  useEffect(() => {
    if (revTopic && !subjectNotebookOptions.some((option) => option.id === revTopic)) {
      setRevTopic("");
    }
  }, [revTopic, subjectNotebookOptions]);

  const selectedFlashcardSubject = activeSubjects.find((item) => item.name === fcSubject) ?? activeSubjects[0];
  const flashcardChapters = snapshot.catalogue.chapters
    .filter((item) => item.subjectId === selectedFlashcardSubject?.id && item.status === "active")
    .sort((a, b) => a.order - b.order);
  const selectedFlashcardChapter = flashcardChapters.find((item) => item.id === fcChapterId) ?? flashcardChapters[0];
  const flashcardTopics = snapshot.catalogue.topics
    .filter((item) => item.chapterId === selectedFlashcardChapter?.id && item.status === "active")
    .sort((a, b) => a.order - b.order);
  const selectedFlashcardTopic = flashcardTopics.find((item) => item.id === fcTopicId) ?? flashcardTopics[0];

  const selectFlashcardSubject = (nextSubject: string) => {
    const nextRecord = activeSubjects.find((item) => item.name === nextSubject);
    const nextChapter = snapshot.catalogue.chapters
      .filter((item) => item.subjectId === nextRecord?.id && item.status === "active")
      .sort((a, b) => a.order - b.order)[0];
    const nextTopic = snapshot.catalogue.topics
      .filter((item) => item.chapterId === nextChapter?.id && item.status === "active")
      .sort((a, b) => a.order - b.order)[0];
    setFcSubject(nextSubject);
    setFcChapterId(nextChapter?.id ?? "");
    setFcTopicId(nextTopic?.id ?? "");
  };

  const dueItems = [...revisionQueue.overdue, ...revisionQueue.dueToday];

  const subjectCards = useMemo(() => {
    if (cardFilterSubject === "All subjects") return flashcards;
    return flashcards.filter((c) => resolveCanonicalSubject(c.subjectId, c.subject) === cardFilterSubject);
  }, [flashcards, cardFilterSubject, resolveCanonicalSubject]);

  const dueCardCount = useMemo(
    () => subjectCards.filter((c) => c.nextReviewDate <= today).length,
    [subjectCards, today],
  );

  const masteredCount = useMemo(
    () => subjectCards.filter((c) => c.confidence >= 4).length,
    [subjectCards],
  );

  const visibleCards = useMemo(() => {
    const base = dueOnly ? subjectCards.filter((c) => c.nextReviewDate <= today) : subjectCards;
    if (!shuffledOrder) return base;
    const rank = new Map(shuffledOrder.map((id, idx) => [id, idx]));
    return [...base].sort((a, b) => {
      const ra = rank.has(a.id) ? (rank.get(a.id) as number) : -1;
      const rb = rank.has(b.id) ? (rank.get(b.id) as number) : -1;
      return ra - rb;
    });
  }, [subjectCards, dueOnly, today, shuffledOrder]);

  const safeCardIndex =
    visibleCards.length > 0
      ? ((cardIndex % visibleCards.length) + visibleCards.length) % visibleCards.length
      : 0;
  const activeCard = visibleCards[safeCardIndex] ?? null;
  const activePalette = activeCard
    ? SUBJECT_COLORS[activeCard.subject] ?? {
        cobalt: "var(--wp-cobalt)",
        tint: "var(--wp-cobalt-soft)",
        badge: "var(--wp-cobalt)",
      }
    : null;

  const visibleIdSet = useMemo(() => new Set(visibleCards.map((c) => c.id)), [visibleCards]);
  const reviewedInView = useMemo(
    () => sessionReviewedIds.filter((id) => visibleIdSet.has(id)).length,
    [sessionReviewedIds, visibleIdSet],
  );
  const recalledInView = useMemo(
    () => sessionRecalledIds.filter((id) => visibleIdSet.has(id)).length,
    [sessionRecalledIds, visibleIdSet],
  );
  const roundComplete = visibleCards.length > 0 && reviewedInView === visibleCards.length;
  const progressPct =
    visibleCards.length > 0
      ? Math.round(((reviewedInView > 0 ? reviewedInView : safeCardIndex + 1) / visibleCards.length) * 100)
      : 0;

  useEffect(() => {
    setFlipped(false);
  }, [activeCard?.id]);

  const resetSessionPass = useCallback(() => {
    setSessionReviewedIds([]);
    setSessionRecalledIds([]);
    setCardIndex(0);
    setFlipped(false);
  }, []);

  const goPrevCard = useCallback(() => {
    if (visibleCards.length <= 1) return;
    setFlipped(false);
    setCardIndex((prev) => (prev - 1 + visibleCards.length) % visibleCards.length);
  }, [visibleCards.length]);

  const goNextCard = useCallback(() => {
    if (visibleCards.length <= 1) return;
    setFlipped(false);
    setCardIndex((prev) => (prev + 1) % visibleCards.length);
  }, [visibleCards.length]);

  const advanceCard = useCallback(
    (remembered: boolean) => {
      if (!activeCard) return;
      const cardId = activeCard.id;
      reviewFlashcard(cardId, remembered);
      setSessionReviewedIds((prev) => (prev.includes(cardId) ? prev : [...prev, cardId]));
      setSessionRecalledIds((prev) =>
        remembered
          ? prev.includes(cardId)
            ? prev
            : [...prev, cardId]
          : prev.filter((id) => id !== cardId),
      );
      setFlipped(false);
      // When filtering to due cards only, marking "Got it" removes this card from the view immediately.
      if (!(dueOnly && remembered)) {
        setCardIndex((prev) => (visibleCards.length > 1 ? (prev + 1) % visibleCards.length : 0));
      }
    },
    [activeCard, dueOnly, reviewFlashcard, visibleCards.length],
  );

  const handleToggleShuffle = () => {
    if (visibleCards.length <= 1 && !shuffledOrder) return;
    setFlipped(false);
    setCardIndex(0);
    if (shuffledOrder) {
      setShuffledOrder(null);
      setShuffleEpoch((n) => n + 1);
      return;
    }
    const ids = visibleCards.map((c) => c.id);
    for (let i = ids.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    setShuffledOrder(ids);
    setShuffleEpoch((n) => n + 1);
  };

  const handleSelectSubjectFilter = (next: string) => {
    setCardFilterSubject(next);
    setShuffledOrder(null);
    resetSessionPass();
    if (next !== "All subjects" && !fcFront.trim() && !fcBack.trim()) {
      selectFlashcardSubject(next);
    }
  };

  // Keyboard shortcuts while actively studying flashcards (Space flip, arrows browse, 1/2 rate).
  useEffect(() => {
    if (tab !== "flashcards" || !activeCard) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const tag = target.tagName;
      if (
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        target.isContentEditable ||
        target.closest('[role="dialog"], [role="listbox"]')
      ) {
        return;
      }
      if (e.code === "Space" && tag !== "BUTTON") {
        e.preventDefault();
        setFlipped((v) => !v);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        goPrevCard();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        goNextCard();
      } else if (e.key === "1") {
        e.preventDefault();
        advanceCard(false);
      } else if (e.key === "2") {
        e.preventDefault();
        advanceCard(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [tab, activeCard, goPrevCard, goNextCard, advanceCard]);

  const handleAddRevision = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedRevisionOption) {
      setRevErrors({ topic: "Choose a topic from Study Space or the catalogue." });
      return;
    }
    const existingTopic = selectedRevisionOption.chapterId
      ? snapshot.catalogue.topics.find(
          (item) =>
            item.status === "active" &&
            item.chapterId === selectedRevisionOption.chapterId &&
            item.name.toLocaleLowerCase() === selectedRevisionOption.topic.toLocaleLowerCase(),
        )
      : undefined;
    const topicId = existingTopic?.id
      ?? (selectedRevisionOption.chapterId
        ? addCatalogueTopic(selectedRevisionOption.chapterId, selectedRevisionOption.topic)
        : selectedRevisionOption.topicId ?? null);
    const res = addRevision({
      subject: selectedRevisionOption.subject,
      subjectId: selectedRevisionOption.subjectId,
      chapterId: selectedRevisionOption.chapterId ?? null,
      topicId: topicId ?? undefined,
      topic: selectedRevisionOption.topic,
      confidence: revConfidence,
    });
    if (!res.ok) {
      setRevErrors(res.errors);
      return;
    }
    setRevTopic("");
    setRevErrors({});
  };

  const handleAddFlashcard = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedFlashcardSubject || !selectedFlashcardChapter || !selectedFlashcardTopic) {
      setFcErrors({ topic: "Create a chapter and topic in Study Space first." });
      return;
    }
    const res = addFlashcard({
      subject: selectedFlashcardSubject.name,
      subjectId: selectedFlashcardSubject.id,
      chapterId: selectedFlashcardChapter.id,
      topicId: selectedFlashcardTopic.id,
      front: fcFront,
      back: fcBack,
    });
    if (!res.ok) {
      setFcErrors(res.errors);
      return;
    }
    setFcFront("");
    setFcBack("");
    setFcErrors({});
    setCardIndex(0);
    setFlipped(false);
  };

  return (
    <motion.div
      className="wp-page"
      initial={reducedMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={PAGE_TRANSITION}
    >
      <div className={`wp-page-head ss-recall-page-head${tab === "revision" ? " ss-recall-page-head--revision" : ""}`}>
        <div className="ss-recall-title">
          <div className="wp-kicker">{tab === "revision" ? "Your revision schedule" : "Fixed-interval retention"}</div>
          <h1>Recall &amp; Revision</h1>
          {tab === "flashcards" && (
            <p>
              Scheduled using transparent intervals (1d → 3d → 7d → 14d → 30d) based on your confidence ratings, paired with swipeable flashcards.
            </p>
          )}
        </div>

        <div className="wp-segmented" role="tablist" aria-label="Recall mode">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "revision"}
            className={tab === "revision" ? "active" : ""}
            onClick={() => setTab("revision")}
          >
            {tab === "revision" && (
              <motion.span
                layoutId="wp-recall-tab"
                className="wp-seg-thumb"
                transition={APPLE_SPRING_SNAPPY}
                aria-hidden="true"
              />
            )}
            Spaced Revision ({dueItems.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "flashcards"}
            className={tab === "flashcards" ? "active" : ""}
            onClick={() => setTab("flashcards")}
          >
            {tab === "flashcards" && (
              <motion.span
                layoutId="wp-recall-tab"
                className="wp-seg-thumb"
                transition={APPLE_SPRING_SNAPPY}
                aria-hidden="true"
              />
            )}
            Flashcards ({flashcards.length})
          </button>
        </div>
      </div>

      {tab === "revision" ? (
        <div className="wp-two-col ss-recall-revision-layout">
          <section className="wp-card">
            <div className="wp-card-head">
              <div>
                <h2>Due &amp; upcoming queue</h2>
                <p>Complete a topic review to advance its next interval</p>
              </div>
            </div>

            {dueItems.length > 0 ? (
              <div className="wp-list">
                {dueItems.map((item) => {
                  const palette = SUBJECT_COLORS[item.subject] ?? {
                    cobalt: "var(--wp-cobalt)",
                    tint: "var(--wp-cobalt-soft)",
                    badge: "var(--wp-cobalt)",
                  };
                  const isReviewing = reviewingId === item.id;
                  return (
                    <div
                      key={item.id}
                      style={{
                        padding: "12px 0",
                        borderBottom: "1px solid var(--wp-border)",
                        display: "flex",
                        flexDirection: "column",
                        gap: 10,
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
                        <div className="wp-row-main">
                          <span
                            className="wp-subject-dot"
                            style={{ background: palette.tint, color: palette.cobalt }}
                          >
                            {resolveCanonicalSubject(item.subjectId, item.subject)[0]}
                          </span>
                          <div className="wp-row-text">
                            <strong>{resolveCanonicalTopic(item.topicId, item.topic)}</strong>
                            <span>
                              {resolveCanonicalSubject(item.subjectId, item.subject)} · Due {formatShortDate(item.nextReviewDate)} · Interval {item.intervalDays}d
                            </span>
                          </div>
                        </div>

                        <div className="wp-row-right">
                          <button
                            type="button"
                            className={`wp-btn ${isReviewing ? "wp-btn-secondary" : "wp-btn-primary"}`}
                            style={{ minHeight: 34, padding: "4px 12px", fontSize: "0.82rem" }}
                            onClick={() => {
                              if (isReviewing) {
                                setReviewingId(null);
                              } else {
                                setReviewingId(item.id);
                                setReviewScore(item.confidence);
                              }
                            }}
                          >
                            {isReviewing ? "Cancel" : "Review"}
                          </button>
                          <button
                            type="button"
                            className="wp-icon-btn danger"
                            onClick={() => deleteRevision(item.id)}
                            aria-label={`Delete ${item.topic}`}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>

                      {isReviewing && (
                        <div
                          style={{
                            padding: "12px",
                            borderRadius: 22,
                            background: "var(--wp-surface-subtle)",
                            display: "flex",
                            flexDirection: "column",
                            gap: 10,
                          }}
                        >
                          <span style={{ fontSize: "0.82rem", fontWeight: 600 }}>
                            How confident do you feel now? ({reviewScore}/5 · {CONFIDENCE_LABELS[reviewScore]})
                          </span>
                          <FluidConfidencePicker
                            value={reviewScore}
                            onChange={setReviewScore}
                            reducedMotion={reducedMotion}
                          />
                          <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
                            <button
                              type="button"
                              className="wp-btn wp-btn-secondary"
                              style={{ minHeight: 34, padding: "4px 12px", fontSize: "0.82rem" }}
                              onClick={() => {
                                completeRevision(item.id, reviewScore);
                                setReviewingId(null);
                              }}
                            >
                              <Check size={14} /> Complete review
                            </button>
                            <button
                              type="button"
                              className="wp-btn wp-btn-primary"
                              style={{ minHeight: 34, padding: "4px 12px", fontSize: "0.82rem" }}
                              onClick={() => {
                                completeRevision(item.id, reviewScore, 20);
                                setReviewingId(null);
                              }}
                            >
                              Complete &amp; log 20m
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="wp-empty">
                <span className="wp-empty-icon" aria-hidden="true">
                  <Check size={18} />
                </span>
                <strong>All caught up for today</strong>
                <p>Add a topic on the right or review your upcoming schedule below.</p>
              </div>
            )}

            {revisionQueue.upcoming.length > 0 && (
              <div style={{ marginTop: 18 }}>
                <div className="wp-kicker" style={{ marginBottom: 6 }}>
                  Upcoming ({revisionQueue.upcoming.length})
                </div>
                <div className="wp-list">
                  {revisionQueue.upcoming.map((item) => (
                    <div className="wp-row" key={item.id}>
                      <div className="wp-row-text">
                        <strong>{resolveCanonicalTopic(item.topicId, item.topic)}</strong>
                        <span>
                          {resolveCanonicalSubject(item.subjectId, item.subject)} · Scheduled {formatShortDate(item.nextReviewDate)} ({item.intervalDays}d interval)
                        </span>
                      </div>
                      <button
                        type="button"
                        className="wp-icon-btn danger"
                        onClick={() => deleteRevision(item.id)}
                        aria-label={`Delete ${item.topic}`}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          <section className="wp-card">
            <div className="wp-card-head">
              <div>
                <h2>Schedule a revision topic</h2>

              </div>
            </div>

            <form onSubmit={handleAddRevision} noValidate style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <label className="wp-field">
                Subject
                <GlassSelect
                  value={revSubject}
                  onChange={(nextSubject) => {
                    setRevSubject(nextSubject);
                    setRevTopic("");
                    setRevErrors((previous) => ({ ...previous, topic: "" }));
                  }}
                  options={activeSubjects.map((item) => item.name)}
                  ariaLabel="Revision subject"
                />
              </label>

              <label className="wp-field">
                Choose a topic
                <GlassSelect
                  className="ss-recall-topic-select"
                  value={revTopic}
                  onChange={(nextTopic) => {
                    setRevTopic(nextTopic);
                    setRevErrors((previous) => ({ ...previous, topic: "" }));
                  }}
                  options={subjectNotebookOptions.map((option) => ({
                    value: option.id,
                    label: option.topic,
                  }))}
                  placeholder={
                    subjectNotebookOptions.length > 0
                      ? "Choose a topic…"
                      : `No headings available for ${revSubject}`
                  }
                  ariaLabel={`Choose a topic from ${revSubject} Study Space notebooks`}
                  disabled={subjectNotebookOptions.length === 0}
                  invalid={Boolean(revErrors.topic)}
                />
                <span className="ss-recall-topic-hint">
                  {subjectNotebookOptions.length > 0
                    ? `${subjectNotebookOptions.length} topic${subjectNotebookOptions.length === 1 ? "" : "s"} available · ${revSubject}`
                    : `Add formatted H headings to your ${revSubject} notebooks in Study Space to populate this list.`}
                </span>
                {revErrors.topic && <span className="wp-field-error">{revErrors.topic}</span>}
              </label>

              <div className="wp-field">
                <span>
                  Starting confidence: <strong>{revConfidence} / 5</strong> · {CONFIDENCE_LABELS[revConfidence]}
                </span>
                <FluidConfidencePicker
                  value={revConfidence}
                  onChange={setRevConfidence}
                  reducedMotion={reducedMotion}
                />
              </div>

              <button type="submit" className="wp-btn wp-btn-primary" style={{ alignSelf: "flex-start" }}>
                <Plus size={15} /> Add to queue
              </button>
            </form>
          </section>
        </div>
      ) : (
        <div className="ss-fc-layout">
          <section className="wp-card ss-fc-studio-card" aria-label="Flashcard practice deck">
            <div className="wp-card-head" style={{ marginBottom: 0 }}>
              <div>
                <h2>Practice deck</h2>
                <p>Click the glass card to reveal the answer, then rate your recall</p>
              </div>
              <div className="ss-fc-head-controls">
                <button
                  type="button"
                  className={`wp-btn ${dueOnly ? "wp-btn-primary" : "wp-btn-secondary"}`}
                  style={{ minHeight: 38, padding: "6px 12px", fontSize: "0.82rem" }}
                  aria-pressed={dueOnly}
                  onClick={() => {
                    setDueOnly((v) => !v);
                    resetSessionPass();
                  }}
                >
                  Due ({dueCardCount})
                </button>
                <GlassSelect
                  compact
                  value={cardFilterSubject}
                  onChange={handleSelectSubjectFilter}
                  options={deckFilterOptions}
                  ariaLabel="Filter flashcards by subject"
                />
              </div>
            </div>

            <LoadingSlot
              triggerKey={`${cardFilterSubject}|${dueOnly ? "due" : "all"}|${shuffleEpoch}`}
              skipInitial
              durationMs={0}
              minHeight={340}
              size="sm"
              label={shuffledOrder ? "Shuffling deck…" : "Loading deck…"}
              reducedMotion={reducedMotion}
            >
              {activeCard && activePalette ? (
                <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                  <div className="ss-fc-meta-bar">
                    <div className="ss-fc-meta-left wp-tabular">
                      <span
                        className="wp-subject-dot"
                        style={{
                          width: 24,
                          height: 24,
                          fontSize: "0.72rem",
                          background: activePalette.tint,
                          color: activePalette.cobalt,
                        }}
                        aria-hidden="true"
                      >
                        {resolveCanonicalSubject(activeCard.subjectId, activeCard.subject)[0]}
                      </span>
                      <span className="ss-fc-meta-subject">{resolveCanonicalSubject(activeCard.subjectId, activeCard.subject)}</span>
                      {activeCard.topicId && (
                        <>
                          <span className="ss-fc-meta-sep" aria-hidden="true">·</span>
                          <span className="ss-fc-meta-sub">
                            {resolveCanonicalTopic(activeCard.topicId, "")}
                          </span>
                        </>
                      )}
                      <span className="ss-fc-meta-sep" aria-hidden="true">·</span>
                      <span className="ss-fc-meta-sub">
                        Card {safeCardIndex + 1} of {visibleCards.length}
                      </span>
                      <span className="ss-fc-meta-sep" aria-hidden="true">·</span>
                      <span className="ss-fc-meta-sub">
                        {activeCard.reviewCount === 0
                          ? "New card"
                          : `Reviewed ${activeCard.reviewCount}×`}
                      </span>
                      {activeCard.nextReviewDate <= today ? (
                        <>
                          <span className="ss-fc-meta-sep" aria-hidden="true">·</span>
                          <span className="ss-fc-meta-due">Due now</span>
                        </>
                      ) : null}
                      <span
                        className="wp-conf-dots"
                        title={`Confidence ${activeCard.confidence}/5 · ${CONFIDENCE_LABELS[activeCard.confidence]}`}
                        aria-label={`Confidence ${activeCard.confidence} out of 5`}
                      >
                        {[1, 2, 3, 4, 5].map((n) => (
                          <i key={n} className={n <= activeCard.confidence ? "filled" : ""} />
                        ))}
                      </span>
                    </div>

                    <div className="ss-fc-meta-right">
                      <button
                        type="button"
                        className={`wp-icon-btn ss-fc-nav-btn${shuffledOrder ? " is-active" : ""}`}
                        onClick={handleToggleShuffle}
                        disabled={visibleCards.length <= 1 && !shuffledOrder}
                        aria-pressed={Boolean(shuffledOrder)}
                        aria-label={shuffledOrder ? "Restore default card order" : "Shuffle deck"}
                        title={shuffledOrder ? "Restore order" : "Shuffle deck"}
                      >
                        <Shuffle size={14} />
                      </button>
                      <button
                        type="button"
                        className="wp-icon-btn"
                        onClick={goPrevCard}
                        disabled={visibleCards.length <= 1}
                        aria-label="Previous card"
                        title="Previous card (←)"
                      >
                        <ChevronLeft size={15} />
                      </button>
                      <button
                        type="button"
                        className="wp-icon-btn"
                        onClick={goNextCard}
                        disabled={visibleCards.length <= 1}
                        aria-label="Next card"
                        title="Next card (→)"
                      >
                        <ChevronRight size={15} />
                      </button>
                    </div>
                  </div>

                  <div className="ss-fc-progress-wrap" aria-hidden="true">
                    <div className="ss-fc-progress-track">
                      <span
                        className={`ss-fc-progress-fill${roundComplete ? " is-done" : ""}`}
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </div>

                  {roundComplete && (
                    <div className="ss-fc-complete-banner" role="status">
                      <span>
                        <strong>Round complete</strong> · {recalledInView} of {visibleCards.length} recalled cleanly
                      </span>
                      <button
                        type="button"
                        className="wp-btn wp-btn-secondary"
                        style={{ minHeight: 32, padding: "4px 12px", fontSize: "0.78rem" }}
                        onClick={resetSessionPass}
                      >
                        <RotateCcw size={13} /> New round
                      </button>
                    </div>
                  )}

                  <GlassPlaqueFlashcard
                    cardId={activeCard.id}
                    question={activeCard.front}
                    answer={activeCard.back}
                    subject={activeCard.subject}
                    accentColor={activePalette.cobalt}
                    revealed={flipped}
                    reducedMotion={reducedMotion}
                    onToggle={() => setFlipped((v) => !v)}
                    onSwipeCommit={advanceCard}
                  />

                  <div className={`ss-fc-actions${flipped ? " is-revealed" : ""}`}>
                    <button
                      type="button"
                      className="wp-btn wp-btn-secondary ss-fc-btn-repeat"
                      onClick={() => advanceCard(false)}
                    >
                      <RotateCcw size={15} />
                      <span>Review again</span>
                      <kbd className="wp-shortcut-key">1</kbd>
                    </button>

                    <button
                      type="button"
                      className="wp-btn wp-btn-ghost ss-fc-btn-flip"
                      onClick={() => setFlipped((v) => !v)}
                      aria-pressed={flipped}
                    >
                      {flipped ? <EyeOff size={15} /> : <Eye size={15} />}
                      <span>{flipped ? "Show question" : "Reveal answer"}</span>
                      <kbd className="wp-shortcut-key">Space</kbd>
                    </button>

                    <button
                      type="button"
                      className="wp-btn wp-btn-primary ss-fc-btn-gotit"
                      onClick={() => advanceCard(true)}
                    >
                      <Check size={15} />
                      <span>Got it</span>
                      <kbd className="wp-shortcut-key">2</kbd>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="wp-empty" style={{ minHeight: 260, justifyContent: "center" }}>
                  <span className="wp-empty-icon" aria-hidden="true">
                    {dueOnly && subjectCards.length > 0 ? <Check size={18} /> : <Plus size={18} />}
                  </span>
                  <strong>
                    {dueOnly && subjectCards.length > 0
                      ? "All due flashcards reviewed"
                      : "No flashcards in this subject"}
                  </strong>
                  <p>
                    {dueOnly && subjectCards.length > 0
                      ? "Every card scheduled for today is complete. Review the full deck anytime."
                      : "Create your first question-and-answer card to start active recall."}
                  </p>
                  {dueOnly && subjectCards.length > 0 ? (
                    <button
                      type="button"
                      className="wp-btn wp-btn-secondary"
                      onClick={() => {
                        setDueOnly(false);
                        resetSessionPass();
                      }}
                    >
                      Show all {subjectCards.length} cards
                    </button>
                  ) : null}
                </div>
              )}
            </LoadingSlot>

            <div className="ss-fc-footer wp-tabular">
              <div className="ss-fc-footer-stats">
                <span>
                  Due <strong>{dueCardCount}</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Mastered <strong>{masteredCount}/{subjectCards.length}</strong>
                </span>
                {reviewedInView > 0 ? (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>
                      Session <strong>{recalledInView}/{reviewedInView}</strong> recalled
                    </span>
                  </>
                ) : null}
              </div>
              <div className="ss-fc-keys" aria-hidden="true">
                <span>
                  <kbd className="wp-shortcut-key">←</kbd>
                  <kbd className="wp-shortcut-key">→</kbd>
                  browse
                </span>
                <span>
                  <kbd className="wp-shortcut-key">Space</kbd>
                  flip
                </span>
              </div>
            </div>
          </section>

          <div className="ss-fc-rail">
            <section className="wp-card">
              <div className="wp-card-head">
                <div>
                  <h2>Create flashcard</h2>
                  <p>Keep one clear question and one direct answer per card</p>
                </div>
              </div>

              <form onSubmit={handleAddFlashcard} noValidate style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                <label className="wp-field">
                  Subject
                  <GlassSelect
                    value={fcSubject}
                    onChange={selectFlashcardSubject}
                    options={activeSubjects.map((item) => item.name)}
                    ariaLabel="Flashcard subject"
                  />
                </label>

                <label className="wp-field">
                  Chapter
                  <GlassSelect
                    value={selectedFlashcardChapter?.id ?? ""}
                    onChange={(nextId) => {
                      const nextTopic = snapshot.catalogue.topics
                        .filter((item) => item.chapterId === nextId && item.status === "active")
                        .sort((a, b) => a.order - b.order)[0];
                      setFcChapterId(nextId);
                      setFcTopicId(nextTopic?.id ?? "");
                    }}
                    options={flashcardChapters.map((item) => ({ value: item.id, label: item.name }))}
                    ariaLabel="Flashcard chapter"
                    placeholder="Choose a chapter"
                    disabled={flashcardChapters.length === 0}
                  />
                </label>

                <label className="wp-field">
                  Topic
                  <GlassSelect
                    value={selectedFlashcardTopic?.id ?? ""}
                    onChange={setFcTopicId}
                    options={flashcardTopics.map((item) => ({ value: item.id, label: item.name }))}
                    ariaLabel="Flashcard topic"
                    placeholder="Choose a topic"
                    disabled={flashcardTopics.length === 0}
                  />
                  {fcErrors.topic && <span className="wp-field-error">{fcErrors.topic}</span>}
                </label>

                <label className="wp-field">
                  <span className="ss-fc-field-label">
                    <span>Question or prompt</span>
                    {fcFront.length > 0 && (
                      <span className="ss-fc-char-count wp-tabular">{fcFront.length}/240</span>
                    )}
                  </span>
                  <input
                    className="wp-input"
                    value={fcFront}
                    onChange={(e) => {
                      setFcFront(e.target.value);
                      setFcErrors((p) => ({ ...p, front: "" }));
                    }}
                    placeholder="e.g. State Ohm's Law and its SI units"
                    maxLength={240}
                  />
                  {fcErrors.front && <span className="wp-field-error">{fcErrors.front}</span>}
                </label>

                <label className="wp-field">
                  <span className="ss-fc-field-label">
                    <span>Answer</span>
                    {fcBack.length > 0 && (
                      <span className="ss-fc-char-count wp-tabular">{fcBack.length}/600</span>
                    )}
                  </span>
                  <textarea
                    className="wp-textarea"
                    style={{ minHeight: 88 }}
                    value={fcBack}
                    onChange={(e) => {
                      setFcBack(e.target.value);
                      setFcErrors((p) => ({ ...p, back: "" }));
                    }}
                    placeholder="V = I × R (Voltage in Volts, Current in Amperes, Resistance in Ohms)"
                    maxLength={600}
                  />
                  {fcErrors.back && <span className="wp-field-error">{fcErrors.back}</span>}
                </label>

                <button type="submit" className="wp-btn wp-btn-primary" style={{ alignSelf: "flex-start" }}>
                  <Plus size={15} /> Add card
                </button>
              </form>
            </section>

            {visibleCards.length > 0 && (
              <section className="wp-card">
                <div className="wp-card-head">
                  <div>
                    <h2>Deck library ({visibleCards.length})</h2>
                    <p>Select any card to study it immediately</p>
                  </div>
                </div>
                <div className="ss-fc-library-list" role="list">
                  {visibleCards.map((card, i) => {
                    const isCurrent = activeCard?.id === card.id;
                    const isDue = card.nextReviewDate <= today;
                    const palette = SUBJECT_COLORS[card.subject] ?? {
                      cobalt: "var(--wp-cobalt)",
                      tint: "var(--wp-cobalt-soft)",
                      badge: "var(--wp-cobalt)",
                    };
                    return (
                      <div
                        className={`ss-fc-library-row${isCurrent ? " is-active" : ""}`}
                        key={card.id}
                        role="listitem"
                      >
                        <button
                          type="button"
                          className="ss-fc-library-select"
                          aria-current={isCurrent ? "true" : undefined}
                          onClick={() => {
                            setCardIndex(i);
                            setFlipped(false);
                          }}
                        >
                          <span
                            className="ss-fc-library-dot"
                            style={{ background: palette.cobalt }}
                            aria-hidden="true"
                          />
                          <div className="wp-row-text">
                            <strong>{card.front}</strong>
                            <span className="ss-fc-library-meta wp-tabular">
                              <span>
                                {resolveCanonicalSubject(card.subjectId, card.subject)}
                                {card.topicId ? ` · ${resolveCanonicalTopic(card.topicId, "")}` : ""}
                              </span>
                              <span
                                className="wp-conf-dots"
                                aria-hidden="true"
                                title={`Confidence ${card.confidence}/5`}
                              >
                                {[1, 2, 3, 4, 5].map((n) => (
                                  <i key={n} className={n <= card.confidence ? "filled" : ""} />
                                ))}
                              </span>
                              <span>{isDue ? "Due today" : formatShortDate(card.nextReviewDate)}</span>
                            </span>
                          </div>
                        </button>
                        <button
                          type="button"
                          className="wp-icon-btn danger"
                          onClick={() => deleteFlashcard(card.id)}
                          aria-label={`Delete flashcard ${card.front}`}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}
          </div>
        </div>
      )}
    </motion.div>
  );
}

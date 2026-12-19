/*
 * From Uiverse.io by dexter-st - https://uiverse.io/dexter-st/terrible-mule-36
 * MIT License, Copyright (c) dexter-st
 */

import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "framer-motion";
import { useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { GlassCoat } from "@/components/GlassCoat";
import { APPLE_SPRING_MOMENTUM, projectMomentum } from "@/components/MotionPrimitives";

type PlaquePhase = "idle" | "to-answer" | "to-question";

export interface GlassPlaqueFlashcardProps {
  cardId: string;
  question: string;
  answer: string;
  subject: string;
  accentColor: string;
  revealed: boolean;
  reducedMotion?: boolean;
  hintQuestion?: string;
  hintAnswer?: string;
  onToggle: () => void;
  onSwipeCommit?: (remembered: boolean) => void;
}

export function GlassPlaqueFlashcard({
  cardId,
  question,
  answer,
  subject,
  accentColor,
  revealed,
  reducedMotion = false,
  hintQuestion = "Click card to reveal answer · or drag to rate",
  hintAnswer = "Click card to show question · or drag to rate",
  onToggle,
  onSwipeCommit,
}: GlassPlaqueFlashcardProps) {
  const prefersReduced = useReducedMotion();
  const isReduced = Boolean(reducedMotion || prefersReduced);

  const [transition, setTransition] = useState<{
    cardId: string;
    revealed: boolean;
    phase: PlaquePhase;
  }>({ cardId, revealed, phase: "idle" });

  // Sync phase before paint so the shutter animation never flashes the opposite face.
  if (transition.cardId !== cardId) {
    setTransition({ cardId, revealed, phase: "idle" });
  } else if (transition.revealed !== revealed) {
    setTransition({
      cardId,
      revealed,
      phase: isReduced ? "idle" : revealed ? "to-answer" : "to-question",
    });
  }

  const activePhase: PlaquePhase = isReduced ? "idle" : transition.phase;

  // Direct-manipulation horizontal swipe physics (left = repeat, right = got it).
  const dragX = useMotionValue(0);
  const dragRotate = useTransform(dragX, [-220, 0, 220], [-6, 0, 6]);
  const dragOpacity = useTransform(dragX, [-260, 0, 260], [0.68, 1, 0.68]);
  const repeatHintOpacity = useTransform(dragX, [-110, -28, 0], [1, 0.35, 0]);
  const gotItHintOpacity = useTransform(dragX, [0, 28, 110], [0, 0.35, 1]);

  const swipeRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startX: number;
    startY: number;
    lockedHorizontal: boolean;
    moved: boolean;
    samples: Array<{ x: number; t: number }>;
  }>({
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    lockedHorizontal: false,
    moved: false,
    samples: [],
  });

  // Prevents the native button click from toggling right after a swipe gesture.
  const suppressNextClickRef = useRef(false);

  const handlePointerDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    dragX.stop();
    suppressNextClickRef.current = false;
    swipeRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lockedHorizontal: false,
      moved: false,
      samples: [{ x: 0, t: performance.now() }],
    };
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const s = swipeRef.current;
    if (!s.active || s.pointerId !== e.pointerId) return;
    const dx = e.clientX - s.startX;
    const dy = e.clientY - s.startY;

    if (!s.lockedHorizontal) {
      if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) {
        // Yield to vertical scrolling (page or scrollable long answer).
        s.active = false;
        s.pointerId = null;
        return;
      }
      if (Math.abs(dx) > 10) {
        s.lockedHorizontal = true;
        s.moved = true;
        e.currentTarget.setPointerCapture(e.pointerId);
      } else {
        return;
      }
    }

    if (!isReduced) {
      dragX.set(dx);
    }
    s.samples.push({ x: dx, t: performance.now() });
    if (s.samples.length > 6) s.samples.shift();
  };

  const finishSwipe = (e: ReactPointerEvent<HTMLButtonElement>, cancelled: boolean) => {
    const s = swipeRef.current;
    if (!s.active || s.pointerId !== e.pointerId) return;
    s.active = false;
    s.pointerId = null;

    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    if (!s.moved) return;

    suppressNextClickRef.current = true;
    window.setTimeout(() => {
      suppressNextClickRef.current = false;
    }, 60);

    if (cancelled || !onSwipeCommit) {
      animate(dragX, 0, APPLE_SPRING_MOMENTUM);
      return;
    }

    const latest = s.samples[s.samples.length - 1];
    const first = s.samples[0];
    const dt = Math.max(0.01, (latest.t - first.t) / 1000);
    const velocityX = (latest.x - first.x) / dt;
    const currentX = isReduced ? latest.x : dragX.get();
    const projected = currentX + projectMomentum(velocityX, 0.996);

    if (Math.abs(projected) > 125) {
      const remembered = projected > 0;
      if (isReduced) {
        dragX.set(0);
        onSwipeCommit(remembered);
        return;
      }
      animate(dragX, remembered ? 360 : -360, {
        type: "spring",
        bounce: 0,
        duration: 0.44,
        velocity: velocityX,
        onComplete: () => {
          dragX.set(0);
          onSwipeCommit(remembered);
        },
      });
    } else {
      animate(dragX, 0, {
        ...APPLE_SPRING_MOMENTUM,
        velocity: velocityX,
      });
    }
  };

  const handleClick = () => {
    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false;
      return;
    }
    onToggle();
  };

  return (
    <div
      className="ss-plaque-wrapper"
      data-revealed={revealed ? "true" : "false"}
      data-phase={activePhase}
    >
      {!isReduced && (
        <>
          <motion.span
            className="ss-plaque-swipe-cue ss-plaque-swipe-cue--left"
            style={{ opacity: repeatHintOpacity }}
            aria-hidden="true"
          >
            Review again
          </motion.span>
          <motion.span
            className="ss-plaque-swipe-cue ss-plaque-swipe-cue--right"
            style={{ opacity: gotItHintOpacity }}
            aria-hidden="true"
          >
            Got it
          </motion.span>
        </>
      )}

      <span className="ss-plaque-whisper" aria-hidden="true">
        {revealed ? "Answer revealed" : "Question shown"}
      </span>

      <motion.div
        className="ss-plaque-motion"
        style={isReduced ? undefined : { x: dragX, rotate: dragRotate, opacity: dragOpacity }}
      >
        <button
          type="button"
          className="ss-plaque-btn"
          aria-pressed={revealed}
          aria-label={
            revealed
              ? `${subject} answer visible: ${answer}. Click to return to question.`
              : `${subject} question: ${question}. Click to reveal answer.`
          }
          onClick={handleClick}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={(e) => finishSwipe(e, false)}
          onPointerCancel={(e) => finishSwipe(e, true)}
        >
          <span className="ss-plaque-stage" aria-hidden="true">
            <span className="ss-plaque-pane ss-coat-host">
              <GlassCoat variant="card" />
            </span>
            <span className="ss-plaque-rail ss-plaque-rail--left">
              <span className="ss-plaque-point ss-plaque-point--top ss-plaque-point--left" />
              <span className="ss-plaque-point ss-plaque-point--bottom ss-plaque-point--left" />
            </span>
            <span className="ss-plaque-rail ss-plaque-rail--right">
              <span className="ss-plaque-point ss-plaque-point--top ss-plaque-point--right" />
              <span className="ss-plaque-point ss-plaque-point--bottom ss-plaque-point--right" />
            </span>
          </span>

          <span className="ss-plaque-content">
            <span className="ss-plaque-face ss-plaque-face--question" aria-hidden={revealed}>
              <span className="ss-plaque-face-tag">
                <i className="ss-plaque-tag-dot" style={{ background: accentColor }} />
                Question
              </span>
              <span className="ss-plaque-txt ss-plaque-txt--question">{question}</span>
            </span>

            <span className="ss-plaque-face ss-plaque-face--answer" aria-hidden={!revealed}>
              <span className="ss-plaque-face-tag ss-plaque-face-tag--answer">
                <i className="ss-plaque-tag-dot" />
                Answer
              </span>
              <span className="ss-plaque-txt ss-plaque-txt--answer">{answer}</span>
            </span>
          </span>
        </button>
      </motion.div>

      <div className="ss-plaque-hints" aria-hidden="true">
        <span className="ss-plaque-hint ss-plaque-hint--question">{hintQuestion}</span>
        <span className="ss-plaque-hint ss-plaque-hint--answer">{hintAnswer}</span>
      </div>
    </div>
  );
}

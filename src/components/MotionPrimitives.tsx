import { animate, motion, useMotionValue, type Transition } from "framer-motion";
import { useEffect, useId, useRef, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { GlassCoat } from "@/components/GlassCoat";

/**
 * Shared silky easing curves for calm, deliberate, non-janky UI choreography.
 */
export const APPLE_EASE_SILK = [0.16, 1, 0.3, 1] as const;
export const APPLE_EASE_SMOOTH = [0.22, 1, 0.36, 1] as const;
export const APPLE_EASE_GENTLE = [0.32, 0.72, 0, 1] as const;

/**
 * Critically damped Apple UI spring (damping ratio = 1.0, response = 0.68s).
 * Unhurried, smooth settle with zero unintended overshoot.
 */
export const APPLE_SPRING_SETTLE: Transition = {
  type: "spring",
  bounce: 0,
  duration: 0.68,
};

/**
 * Fluid critically damped spring for sliding nav pills, segmented tabs, and pickers.
 */
export const APPLE_SPRING_SNAPPY: Transition = {
  type: "spring",
  bounce: 0,
  duration: 0.5,
};

/**
 * Gentle momentum-driven spring reserved for flicked drawers and swipeable cards.
 */
export const APPLE_SPRING_MOMENTUM: Transition = {
  type: "spring",
  bounce: 0.06,
  duration: 0.7,
};

/**
 * Unified route-entry transition (paired with staggered CSS section rise).
 */
export const PAGE_TRANSITION: Transition = {
  duration: 0.58,
  delay: 0.03,
  ease: APPLE_EASE_SILK,
};

/**
 * Soft backdrop dim transition for modals, drawers, and command palette.
 */
export const BACKDROP_TRANSITION: Transition = {
  duration: 0.42,
  ease: APPLE_EASE_GENTLE,
};

/**
 * Calm notification toast entry spring.
 */
export const TOAST_TRANSITION: Transition = {
  type: "spring",
  bounce: 0,
  duration: 0.62,
  delay: 0.03,
};

/**
 * Apple's exact exponential-decay momentum projection function (WWDC 2018).
 */
export function projectMomentum(initialVelocityPxPerSec: number, decelerationRate = 0.998): number {
  return ((initialVelocityPxPerSec / 1000) * decelerationRate) / (1 - decelerationRate);
}

/**
 * Apple's rubber-banding progressive resistance formula at boundaries.
 */
export function rubberband(overshoot: number, dimension: number, constant = 0.55): number {
  const safeDim = Math.max(1, dimension);
  return (overshoot * safeDim * constant) / (safeDim + constant * Math.abs(overshoot));
}

interface VelocitySample {
  pos: number;
  time: number;
}

function computeReleaseVelocity(samples: VelocitySample[]): number {
  if (samples.length < 2) return 0;
  const latest = samples[samples.length - 1];
  const cutoff = latest.time - 90;
  let anchor = samples[0];
  for (let i = samples.length - 2; i >= 0; i--) {
    anchor = samples[i];
    if (anchor.time <= cutoff) break;
  }
  const dt = (latest.time - anchor.time) / 1000;
  if (dt <= 0.004) return 0;
  return (latest.pos - anchor.pos) / dt;
}

interface FluidSheetProps {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  className?: string;
  variant?: "modal" | "bottom-drawer";
  ariaLabelledBy?: string;
  ariaLabel?: string;
  reducedMotion?: boolean;
}

/**
 * Interruptible, pointer-captured draggable sheet with 1:1 tracking,
 * upward rubber-banding, momentum projection, and velocity handoff.
 */
export function FluidSheet({
  open,
  onClose,
  children,
  className = "",
  variant = "modal",
  ariaLabelledBy,
  ariaLabel,
  reducedMotion = false,
}: FluidSheetProps) {
  const y = useMotionValue(0);
  const sheetRef = useRef<HTMLDivElement>(null);
  const dragState = useRef<{
    active: boolean;
    pointerId: number | null;
    startClientY: number;
    startSheetY: number;
    samples: VelocitySample[];
  }>({
    active: false,
    pointerId: null,
    startClientY: 0,
    startSheetY: 0,
    samples: [],
  });

  useEffect(() => {
    if (open) {
      y.stop();
      y.set(0);
    }
  }, [open, y]);

  const handleGrabPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (reducedMotion || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    y.stop();
    const now = performance.now();
    dragState.current = {
      active: true,
      pointerId: e.pointerId,
      startClientY: e.clientY,
      startSheetY: y.get(),
      samples: [{ pos: y.get(), time: now }],
    };
  };

  const handleGrabPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const state = dragState.current;
    if (!state.active || state.pointerId !== e.pointerId) return;
    const rawY = state.startSheetY + (e.clientY - state.startClientY);
    const height = sheetRef.current?.offsetHeight ?? 420;
    const nextY = rawY < 0 ? -rubberband(Math.abs(rawY), height, 0.25) : rawY;
    y.set(nextY);

    const now = performance.now();
    state.samples.push({ pos: nextY, time: now });
    if (state.samples.length > 6) state.samples.shift();
  };

  const handleGrabPointerEnd = (e: ReactPointerEvent<HTMLDivElement>) => {
    const state = dragState.current;
    if (!state.active || state.pointerId !== e.pointerId) return;
    state.active = false;
    state.pointerId = null;

    const currentY = y.get();
    const velocity = computeReleaseVelocity(state.samples);
    const height = sheetRef.current?.offsetHeight ?? 400;
    const projectedY = currentY + projectMomentum(velocity, 0.996);
    const threshold = Math.min(180, height * 0.32);

    if (projectedY > threshold || (velocity > 650 && currentY > 24)) {
      animate(y, height + 40, {
        type: "spring",
        bounce: 0,
        duration: 0.46,
        velocity,
        onComplete: onClose,
      });
    } else {
      animate(y, 0, {
        type: "spring",
        bounce: Math.abs(velocity) > 350 ? 0.06 : 0,
        duration: 0.62,
        velocity,
      });
    }
  };

  if (!open) return null;

  const isDrawer = variant === "bottom-drawer";

  return (
    <motion.div
      ref={sheetRef}
      style={{ y }}
      className={`ss-coat-host ${className}`.trim()}
      role="dialog"
      aria-modal="true"
      aria-labelledby={ariaLabelledBy}
      aria-label={ariaLabel}
      initial={
        reducedMotion
          ? { opacity: 0 }
          : isDrawer
            ? { y: "100%" }
            : { opacity: 0, scale: 1.045, y: 10, filter: "blur(14px)" }
      }
      animate={
        reducedMotion
          ? { opacity: 1 }
          : isDrawer
            ? { y: 0, transition: { ...APPLE_SPRING_SETTLE, delay: 0.04 } }
            : {
                opacity: 1,
                scale: 1,
                y: 0,
                filter: "blur(0px)",
                transition: { duration: 0.32, ease: APPLE_EASE_SILK },
              }
      }
      exit={
        reducedMotion
          ? { opacity: 0, transition: { duration: 0.14 } }
          : isDrawer
            ? { y: "100%", transition: { duration: 0.38, ease: APPLE_EASE_GENTLE } }
            : {
                opacity: 0,
                scale: 0.98,
                y: 8,
                filter: "blur(6px)",
                transition: { duration: 0.24, ease: APPLE_EASE_GENTLE },
              }
      }
      onAnimationComplete={() => {
        // Clear inline filter after materialize settles so Chromium's backdrop-filter: url(#ss-lg-N) stays active.
        if (sheetRef.current) {
          sheetRef.current.style.filter = "";
        }
      }}
      onClick={(e) => e.stopPropagation()}
    >
      <GlassCoat variant="overlay" />
      <div
        className="wp-sheet-grab-area"
        onPointerDown={handleGrabPointerDown}
        onPointerMove={handleGrabPointerMove}
        onPointerUp={handleGrabPointerEnd}
        onPointerCancel={handleGrabPointerEnd}
        aria-hidden="true"
      >
        <span className="wp-sheet-grab-pill" />
      </div>
      {children}
    </motion.div>
  );
}

interface FluidConfidencePickerProps {
  value: number;
  onChange: (score: number) => void;
  reducedMotion?: boolean;
}

/**
 * Direct-manipulation & accessible confidence picker (1-5) with sliding Apple pill indicator.
 */
export function FluidConfidencePicker({
  value,
  onChange,
  reducedMotion = false,
}: FluidConfidencePickerProps) {
  const uid = useId();
  const trackRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);

  const pickFromClientX = (clientX: number) => {
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const ratio = Math.min(0.999, Math.max(0, (clientX - rect.left) / rect.width));
    const score = Math.min(5, Math.max(1, Math.floor(ratio * 5) + 1));
    if (score !== value) {
      onChange(score);
    }
  };

  return (
    <div
      ref={trackRef}
      className="wp-confidence-picker"
      role="radiogroup"
      aria-label="Confidence rating 1 to 5"
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        draggingRef.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        pickFromClientX(e.clientX);
      }}
      onPointerMove={(e) => {
        if (!draggingRef.current) return;
        pickFromClientX(e.clientX);
      }}
      onPointerUp={(e) => {
        if (draggingRef.current) {
          draggingRef.current = false;
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      }}
      onPointerCancel={() => {
        draggingRef.current = false;
      }}
    >
      {[1, 2, 3, 4, 5].map((score) => {
        const selected = value === score;
        return (
          <button
            key={score}
            type="button"
            role="radio"
            aria-checked={selected}
            className={`wp-conf-btn wp-tabular ${selected ? "selected" : ""}`}
            onClick={() => onChange(score)}
          >
            {selected && (
              <motion.span
                layoutId={`conf-pill-${uid}`}
                className="wp-conf-pill"
                transition={reducedMotion ? { duration: 0.1 } : APPLE_SPRING_SNAPPY}
                aria-hidden="true"
              />
            )}
            <span style={{ position: "relative", zIndex: 1 }}>{score}</span>
          </button>
        );
      })}
    </div>
  );
}

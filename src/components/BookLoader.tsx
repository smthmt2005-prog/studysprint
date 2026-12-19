/*
 * From Uiverse.io by Nawsome - https://uiverse.io/Nawsome/curly-goose-54
 * MIT License, Copyright (c) Nawsome
 */

import { useReducedMotion } from "framer-motion";
import { memo, useEffect, useRef, useState, type ReactNode } from "react";

export type BookLoaderSize = "sm" | "md" | "lg" | "full";

const BOOK_FLIP_PAGES = [0, 1, 2, 3] as const;
const warmedPanels = new Set<string>();

export interface BookLoaderProps {
  /** Compact widget sizing while preserving the original 200x140 page geometry. */
  size?: BookLoaderSize;
  /** Accessible status text and optional visible caption below the book. */
  label?: string;
  /** Whether to show the visible caption below the book. Defaults to true. */
  showLabel?: boolean;
  className?: string;
}

function PageLines({ variant = "body" }: { variant?: "chapter" | "body" | "flip" }) {
  return (
    <span className={`ss-book-lines ss-book-lines--${variant}`} aria-hidden="true">
      {variant === "chapter" && <i className="is-title" />}
      <i />
      <i />
      <i className="is-short" />
      <i />
      <i className="is-med" />
      <i />
      <i className="is-short" />
    </span>
  );
}

export const BookLoader = memo(function BookLoader({
  size = "md",
  label = "Loading",
  showLabel = true,
  className = "",
}: BookLoaderProps) {
  return (
    <div
      className={`ss-book-loader ss-book-loader--${size}${className ? ` ${className}` : ""}`}
      role="status"
      aria-live="polite"
      aria-label={label}
    >
      <div className="ss-book-loader-frame" aria-hidden="true">
        <div className="ss-book-loader-stage">
          <div className="ss-book-loader-book">
            {/* Overhanging matte black hardcover boards & rounded center spine */}
            <div className="ss-book-cover" />
            <div className="ss-book-spine" />
            <div className="ss-book-ribbon" />

            {/* Opaque white stacked page blocks resting inside the black cover */}
            <div className="ss-book-block ss-book-block--left">
              <div className="ss-book-sheet ss-book-sheet--left">
                <PageLines variant="chapter" />
              </div>
            </div>
            <div className="ss-book-block ss-book-block--right">
              <div className="ss-book-sheet ss-book-sheet--right">
                <PageLines variant="body" />
              </div>
            </div>

            {/* Flipping opaque white leaves hinged cleanly at the center gutter */}
            <ul className="ss-book-loader-pages">
              {BOOK_FLIP_PAGES.map((index) => (
                <li key={index} className={`ss-book-leaf ss-book-leaf--${index + 1}`}>
                  <span className="ss-book-leaf-face ss-book-leaf-face--front">
                    <PageLines variant="flip" />
                  </span>
                  <span className="ss-book-leaf-face ss-book-leaf-face--back">
                    <PageLines variant="flip" />
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
      {showLabel && label ? (
        <span className="ss-book-loader-label" aria-hidden="true">
          {label}
        </span>
      ) : null}
    </div>
  );
});

export interface UseSectionLoadingOptions {
  /** Unique key for mount-once panels so revisiting stays instant. */
  panelKey?: string;
  /** Reactive key (e.g., active filter) that briefly reveals the loader on change. */
  triggerKey?: string;
  /** Display duration in milliseconds, capped at 1000ms. Defaults to 760ms. */
  durationMs?: number;
  /** Skip the initial mount loading phase (useful with `triggerKey`). */
  skipInitial?: boolean;
  /** Explicit reduced-motion flag; combined with OS and MotionConfig preferences. */
  reducedMotion?: boolean;
  /** Disables the timer altogether (used when a parent passes controlled `loading`). */
  disabled?: boolean;
}

export function useSectionLoading({
  panelKey,
  triggerKey,
  durationMs = 760,
  skipInitial = false,
  reducedMotion = false,
  disabled = false,
}: UseSectionLoadingOptions): boolean {
  const prefersReduced = useReducedMotion();
  const isReduced = Boolean(reducedMotion || prefersReduced);
  const clampedMs = Math.min(1000, Math.max(0, durationMs));

  const [loading, setLoading] = useState<boolean>(() => {
    if (disabled || isReduced || skipInitial || clampedMs <= 0) return false;
    if (panelKey && warmedPanels.has(panelKey)) return false;
    return true;
  });

  const prevTriggerRef = useRef<string | undefined>(triggerKey);

  // Initial brief load (marked warm only after the timer finishes so StrictMode stays consistent).
  useEffect(() => {
    if (disabled || isReduced || skipInitial || clampedMs <= 0) {
      if (panelKey && isReduced) warmedPanels.add(panelKey);
      setLoading(false);
      return;
    }
    if (panelKey && warmedPanels.has(panelKey)) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const timer = window.setTimeout(() => {
      if (panelKey) warmedPanels.add(panelKey);
      setLoading(false);
    }, clampedMs);
    return () => window.clearTimeout(timer);
  }, [disabled, isReduced, skipInitial, panelKey, clampedMs]);

  // Reactive load when a filter or deck selection changes.
  useEffect(() => {
    if (disabled || triggerKey === undefined) {
      prevTriggerRef.current = triggerKey;
      return;
    }
    if (prevTriggerRef.current === triggerKey) return;
    prevTriggerRef.current = triggerKey;

    if (isReduced || clampedMs <= 0) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const timer = window.setTimeout(() => {
      setLoading(false);
    }, clampedMs);
    return () => window.clearTimeout(timer);
  }, [disabled, triggerKey, isReduced, clampedMs]);

  return disabled ? false : loading;
}

export function waitMinDuration(ms: number, reducedMotion: boolean): Promise<void> {
  if (reducedMotion || ms <= 0) return Promise.resolve();
  const clamped = Math.min(1000, ms);
  return new Promise((resolve) => {
    window.setTimeout(resolve, clamped);
  });
}

export interface LoadingSlotProps {
  /** Controlled loading boolean (e.g., async backup import). */
  loading?: boolean;
  /** Unique key for mount-once panels so navigating back never re-stutters. */
  panelKey?: string;
  /** Reactive key (e.g., filter selection) to run a brief localized transition. */
  triggerKey?: string;
  /** Duration in milliseconds for automatic transitions (capped at 1000ms). */
  durationMs?: number;
  /** Skip initial load when driven by `triggerKey`. */
  skipInitial?: boolean;
  /** Explicit reduced-motion override. */
  reducedMotion?: boolean;
  size?: BookLoaderSize;
  label?: string;
  showLabel?: boolean;
  minHeight?: number | string;
  /** When true, covers only this container with a translucent scrim instead of unmounting children. */
  overlay?: boolean;
  className?: string;
  children: ReactNode;
}

export function LoadingSlot({
  loading,
  panelKey,
  triggerKey,
  durationMs = 760,
  skipInitial = false,
  reducedMotion = false,
  size = "sm",
  label = "Loading…",
  showLabel = true,
  minHeight,
  overlay = false,
  className = "",
  children,
}: LoadingSlotProps) {
  const isControlled = loading !== undefined;
  const autoLoading = useSectionLoading({
    panelKey,
    triggerKey,
    durationMs,
    skipInitial,
    reducedMotion,
    disabled: isControlled,
  });

  const isLoading = isControlled ? Boolean(loading) : autoLoading;
  const [revealAfterLoad, setRevealAfterLoad] = useState(false);
  const wasLoadingRef = useRef(isLoading);

  useEffect(() => {
    if (wasLoadingRef.current && !isLoading && !overlay) {
      setRevealAfterLoad(true);
    }
    wasLoadingRef.current = isLoading;
  }, [isLoading, overlay]);

  if (overlay) {
    return (
      <div
        className={`ss-loading-slot ss-loading-slot--overlay${className ? ` ${className}` : ""}`}
        style={minHeight !== undefined ? { minHeight } : undefined}
        aria-busy={isLoading || undefined}
      >
        <div className={isLoading ? "ss-loading-slot-dimmed" : undefined}>{children}</div>
        {isLoading ? (
          <div className="ss-loading-slot-scrim">
            <BookLoader size={size} label={label} showLabel={showLabel} />
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div
      className={`ss-loading-slot${className ? ` ${className}` : ""}`}
      style={minHeight !== undefined ? { minHeight } : undefined}
      aria-busy={isLoading || undefined}
    >
      {isLoading ? (
        <div className="ss-loading-slot-center">
          <BookLoader size={size} label={label} showLabel={showLabel} />
        </div>
      ) : (
        <div className={revealAfterLoad ? "ss-loading-slot-reveal" : undefined}>{children}</div>
      )}
    </div>
  );
}

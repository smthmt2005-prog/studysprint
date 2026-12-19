import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useMemo, useRef, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { createPortal } from "react-dom";
import { ACHIEVEMENT_DEFINITIONS } from "@/utils/achievements";
import { playAchievementChime, stopAchievementChime } from "@/utils/audio";
import type { EvaluatedAchievement } from "@/types/study";
import "./AchievementReveal.css";

export interface AchievementPreviewEventDetail {
  achievementId: string;
  soundEnabled?: boolean;
  showcase?: boolean;
}

export const ACHIEVEMENT_PREVIEW_EVENT = "studysprint:preview-achievement";

export function dispatchAchievementPreview(detail: AchievementPreviewEventDetail): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<AchievementPreviewEventDetail>(ACHIEVEMENT_PREVIEW_EVENT, { detail }));
}

function notifyRevealState(open: boolean): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("studysprint:reveal-state", { detail: { open } }));
}

export type RarityTierKey =
  | "common"
  | "uncommon"
  | "rare"
  | "epic"
  | "legendary"
  | "mythic"
  | "secret";

const RARITY_RANK: Record<RarityTierKey, number> = {
  common: 1,
  uncommon: 2,
  rare: 3,
  epic: 4,
  legendary: 5,
  mythic: 6,
  secret: 7,
};

export function getAchievementHoldDuration(rarity: string, reducedMotion: boolean): number {
  if (reducedMotion) return 2200;
  const key = rarity.toLowerCase() as RarityTierKey;
  switch (key) {
    case "common":
      return 5200;
    case "uncommon":
      return 5600;
    case "rare":
      return 6000;
    case "epic":
      return 6400;
    case "legendary":
      return 7000;
    case "mythic":
      return 7600;
    case "secret":
      return 8400;
    default:
      return 5800;
  }
}

export function getShowcaseStepDuration(rarity: string, reducedMotion: boolean): number {
  if (reducedMotion) return 1800;
  const key = rarity.toLowerCase() as RarityTierKey;
  switch (key) {
    case "common":
      return 3000;
    case "uncommon":
      return 3200;
    case "rare":
      return 3400;
    case "epic":
      return 3600;
    case "legendary":
      return 3900;
    case "mythic":
      return 4300;
    case "secret":
      return 4800;
    default:
      return 3400;
  }
}

/** Deterministic ambient dust motes (compositor-only drift). */
function buildMotes(count: number) {
  return Array.from({ length: count }, (_, i) => {
    const seed = (i + 1) * 73.137;
    const fx = (n: number) => Math.abs(Math.sin(n) * 43758.5453) % 1;
    const mx = 14 + fx(seed) * 72;
    const my = 32 + fx(seed + 1.7) * 54;
    const ms = 2 + fx(seed + 3.1) * 2.0;
    const md = 3.6 + fx(seed + 5.3) * 3.0;
    const ml = fx(seed + 7.9) * 1.6;
    const mdx = (fx(seed + 9.2) - 0.5) * 24;
    const mo = 0.34 + fx(seed + 11.4) * 0.38;
    return {
      key: i,
      style: {
        "--mx": `${mx.toFixed(1)}%`,
        "--my": `${my.toFixed(1)}%`,
        "--ms": `${ms.toFixed(1)}px`,
        "--md": `${md.toFixed(2)}s`,
        "--ml": `${ml.toFixed(2)}s`,
        "--mdx": `${mdx.toFixed(1)}px`,
        "--mo": mo.toFixed(2),
      } as CSSProperties,
    };
  });
}

/** Razor-sharp SVG hairline sunburst rays for Legendary / Mythic / Secret. */
function SunburstLattice({ tier }: { tier: number }) {
  const rayCount = tier >= 7 ? 24 : tier >= 6 ? 20 : 16;
  const rays = useMemo(
    () =>
      Array.from({ length: rayCount }, (_, i) => {
        const angle = (i * 360) / rayCount;
        const isPrimary = i % 2 === 0;
        const rad = (angle * Math.PI) / 180;
        const r1 = 84;
        const r2 = isPrimary ? 196 : 162;
        return {
          i,
          x1: 200 + r1 * Math.cos(rad),
          y1: 200 + r1 * Math.sin(rad),
          x2: 200 + r2 * Math.cos(rad),
          y2: 200 + r2 * Math.sin(rad),
          isPrimary,
        };
      }),
    [rayCount],
  );

  return (
    <div className="ss-ar-rays-wrap" aria-hidden="true">
      <svg viewBox="0 0 400 400" className="ss-ar-rays-svg">
        {rays.map((ray) => (
          <line
            key={ray.i}
            x1={ray.x1}
            y1={ray.y1}
            x2={ray.x2}
            y2={ray.y2}
            stroke={ray.isPrimary ? "var(--ar-accent-core)" : "var(--ar-accent)"}
            strokeOpacity={ray.isPrimary ? 0.44 : 0.22}
            strokeWidth={ray.isPrimary ? 0.9 : 0.55}
          />
        ))}
      </svg>
    </div>
  );
}

/** Precision Swiss-watchmaker geometric SVG emblem (pure CSS stroke-dashoffset). */
function CategoryEmblem({ category, tier }: { category: string; tier: number }) {
  const sw = tier >= 5 ? 1.65 : 1.5;

  switch (category) {
    case "The Foundation":
      return (
        <svg viewBox="0 0 80 80" fill="none" className="ss-ar-emblem-svg" aria-hidden="true">
          <path className="ss-ar-emblem-draw" d="M40 12 L64 40 L40 68 L16 40 Z" stroke="currentColor" strokeWidth={sw} />
          <path className="ss-ar-emblem-draw-2" d="M40 23 L53 40 L40 57 L27 40 Z" stroke="currentColor" strokeWidth={1.1} />
          <path className="ss-ar-emblem-draw-2" d="M40 8 V72 M10 40 H70" stroke="currentColor" strokeWidth={0.75} strokeOpacity="0.45" />
          <circle className="ss-ar-emblem-dot" cx="40" cy="40" r="3.4" fill="currentColor" />
        </svg>
      );

    case "Consistency":
      return (
        <svg viewBox="0 0 80 80" fill="none" className="ss-ar-emblem-svg" aria-hidden="true">
          <circle className="ss-ar-emblem-arc" cx="40" cy="40" r="26" stroke="currentColor" strokeWidth={sw} strokeDasharray="116 48" strokeLinecap="round" />
          <circle className="ss-ar-emblem-arc" cx="40" cy="40" r="18" stroke="currentColor" strokeWidth={1.15} strokeDasharray="78 36" strokeLinecap="round" transform="rotate(140 40 40)" />
          <circle className="ss-ar-emblem-draw-2" cx="40" cy="40" r="9.5" stroke="currentColor" strokeWidth={1.1} />
          <path className="ss-ar-emblem-draw-2" d="M40 10 V15 M40 65 V70 M10 40 H15 M65 40 H70" stroke="currentColor" strokeWidth={1.2} strokeLinecap="round" />
          <circle className="ss-ar-emblem-dot" cx="40" cy="40" r="2.8" fill="currentColor" />
        </svg>
      );

    case "Academic Explorer":
      return (
        <svg viewBox="0 0 80 80" fill="none" className="ss-ar-emblem-svg" aria-hidden="true">
          <circle className="ss-ar-emblem-draw-2" cx="40" cy="40" r="25" stroke="currentColor" strokeWidth={0.95} strokeOpacity="0.68" />
          <path className="ss-ar-emblem-draw" d="M40 11 L47 33 L69 40 L47 47 L40 69 L33 47 L11 40 L33 33 Z" stroke="currentColor" strokeWidth={sw} strokeLinejoin="round" />
          <path className="ss-ar-emblem-draw-2" d="M23 23 L57 57 M57 23 L23 57" stroke="currentColor" strokeWidth={0.75} strokeOpacity="0.42" />
          <circle className="ss-ar-emblem-dot" cx="40" cy="40" r="3" fill="currentColor" />
        </svg>
      );

    case "Planning & Execution":
      return (
        <svg viewBox="0 0 80 80" fill="none" className="ss-ar-emblem-svg" aria-hidden="true">
          <rect className="ss-ar-emblem-draw" x="18" y="18" width="44" height="44" rx="5" stroke="currentColor" strokeWidth={sw} />
          <rect className="ss-ar-emblem-draw-2" x="26" y="26" width="28" height="28" rx="3" stroke="currentColor" strokeWidth={0.9} strokeOpacity="0.58" transform="rotate(45 40 40)" />
          <path className="ss-ar-emblem-draw" d="M30 41 L37.5 48.5 L51.5 32.5" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case "Active Recall":
      return (
        <svg viewBox="0 0 80 80" fill="none" className="ss-ar-emblem-svg" aria-hidden="true">
          <circle className="ss-ar-emblem-draw" cx="32" cy="40" r="18" stroke="currentColor" strokeWidth={sw} />
          <circle className="ss-ar-emblem-draw" cx="48" cy="40" r="18" stroke="currentColor" strokeWidth={sw} />
          <path className="ss-ar-emblem-draw-2" d="M40 24.5 V55.5" stroke="currentColor" strokeWidth={0.95} strokeOpacity="0.62" />
          <circle className="ss-ar-emblem-dot" cx="40" cy="40" r="3.4" fill="currentColor" />
        </svg>
      );

    case "The Long Haul":
    default:
      return (
        <svg viewBox="0 0 80 80" fill="none" className="ss-ar-emblem-svg" aria-hidden="true">
          <circle className="ss-ar-emblem-draw" cx="40" cy="40" r="26" stroke="currentColor" strokeWidth={sw} />
          <ellipse className="ss-ar-emblem-draw-2" cx="40" cy="40" rx="26" ry="10.5" stroke="currentColor" strokeWidth={1.08} transform="rotate(-24 40 40)" />
          <ellipse className="ss-ar-emblem-draw-2" cx="40" cy="40" rx="10.5" ry="26" stroke="currentColor" strokeWidth={1.08} strokeOpacity="0.72" transform="rotate(-24 40 40)" />
          <path className="ss-ar-emblem-dot" d="M40 8 L43.5 14 L36.5 14 Z" fill="currentColor" />
          <circle className="ss-ar-emblem-dot" cx="40" cy="40" r="3.8" fill="currentColor" />
        </svg>
      );
  }
}

/** Machined horological SVG tick ring (lean tick count + pure CSS rotation). */
function HorologicalDial({ tier }: { tier: number }) {
  const tickCount = tier >= 4 ? 48 : tier >= 2 ? 36 : 24;
  const ticks = useMemo(
    () =>
      Array.from({ length: tickCount }, (_, i) => {
        const angle = (i * 360) / tickCount;
        const isMajor = i % (tickCount / 12) === 0;
        const rOuter = 148;
        const rInner = isMajor ? (tier >= 5 ? 131 : 135) : 142;
        const rad = ((angle - 90) * Math.PI) / 180;
        return {
          i,
          x1: 160 + rInner * Math.cos(rad),
          y1: 160 + rInner * Math.sin(rad),
          x2: 160 + rOuter * Math.cos(rad),
          y2: 160 + rOuter * Math.sin(rad),
          isMajor,
        };
      }),
    [tickCount, tier],
  );

  return (
    <svg viewBox="0 0 320 320" className="ss-ar-dial-svg" aria-hidden="true">
      <circle
        cx="160"
        cy="160"
        r="124"
        fill="none"
        stroke="var(--ar-accent)"
        strokeOpacity={tier >= 5 ? 0.48 : 0.28}
        strokeWidth="0.75"
      />
      <g className="ss-ar-spin-cw">
        {ticks.map((t) => (
          <line
            key={t.i}
            x1={t.x1}
            y1={t.y1}
            x2={t.x2}
            y2={t.y2}
            stroke={t.isMajor ? "var(--ar-accent-core)" : "var(--ar-accent)"}
            strokeOpacity={t.isMajor ? 0.78 : 0.34}
            strokeWidth={t.isMajor ? 1.2 : 0.65}
          />
        ))}
      </g>
      {tier >= 2 && (
        <g className="ss-ar-spin-ccw">
          <circle
            cx="160"
            cy="160"
            r="112"
            fill="none"
            stroke="var(--ar-accent)"
            strokeOpacity={tier >= 5 ? 0.72 : 0.45}
            strokeWidth="1.05"
            strokeDasharray={tier >= 5 ? "72 44 20 44" : "64 112"}
            strokeLinecap="round"
          />
        </g>
      )}
    </svg>
  );
}

interface AchievementRevealProps {
  achievement: EvaluatedAchievement | null;
  open: boolean;
  reducedMotion: boolean;
  soundEnabled: boolean;
  previewMode?: boolean;
  showcaseActive?: boolean;
  replayKey?: number;
  onClose: () => void;
  onExitComplete?: () => void;
  onPreviewPrev?: () => void;
  onPreviewNext?: () => void;
  onPreviewReplay?: () => void;
  onToggleShowcase?: () => void;
}

export function AchievementReveal({
  achievement,
  open,
  reducedMotion,
  soundEnabled,
  previewMode = false,
  showcaseActive = false,
  replayKey = 0,
  onClose,
  onExitComplete,
  onPreviewPrev,
  onPreviewNext,
  onPreviewReplay,
  onToggleShowcase,
}: AchievementRevealProps) {
  const tiltElRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const swipeStartXRef = useRef<number | null>(null);

  const rarityLabel = achievement?.rarity ?? "Common";
  const categoryLabel = achievement?.category ?? "The Foundation";
  const rarityKey = rarityLabel.toLowerCase() as RarityTierKey;
  const tier = RARITY_RANK[rarityKey] ?? 1;
  const holdDurationMs = achievement ? getAchievementHoldDuration(rarityLabel, reducedMotion) : 5800;
  const showcaseStepMs = achievement ? getShowcaseStepDuration(rarityLabel, reducedMotion) : 3400;

  const indexNum = useMemo(() => {
    if (!achievement) return "01";
    const found = ACHIEVEMENT_DEFINITIONS.findIndex((d) => d.id === achievement.id);
    return String(found >= 0 ? found + 1 : 1).padStart(2, "0");
  }, [achievement]);

  const motes = useMemo(
    () => buildMotes(tier >= 7 ? 11 : tier >= 6 ? 9 : tier >= 5 ? 7 : tier >= 4 ? 5 : 0),
    [tier],
  );

  // Pause background WebGL shader & CSS loops + lock scroll while reveal is open
  useEffect(() => {
    if (!open || typeof document === "undefined") return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.body.classList.add("ss-ar-open");
    notifyRevealState(true);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.body.classList.remove("ss-ar-open");
      notifyRevealState(false);
    };
  }, [open]);

  // Play bespoke rarity acoustic signature; fade out cleanly on close
  useEffect(() => {
    if (!open || !achievement) {
      stopAchievementChime();
      return;
    }
    playAchievementChime(rarityLabel, soundEnabled);
    return () => {
      stopAchievementChime();
    };
  }, [open, achievement?.id, rarityLabel, soundEnabled, replayKey]);

  // Cancel any pending rAF tilt frame on unmount/switch
  useEffect(() => {
    if (tiltElRef.current) {
      tiltElRef.current.style.transform = "perspective(1000px) rotateX(0deg) rotateY(0deg)";
    }
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [achievement?.id, open, replayKey]);

  // Keyboard shortcuts
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      } else if (previewMode && event.key === "ArrowRight" && onPreviewNext) {
        event.preventDefault();
        onPreviewNext();
      } else if (previewMode && event.key === "ArrowLeft" && onPreviewPrev) {
        event.preventDefault();
        onPreviewPrev();
      } else if (previewMode && event.key.toLowerCase() === "r" && onPreviewReplay) {
        event.preventDefault();
        onPreviewReplay();
      } else if (previewMode && event.key === " " && onToggleShowcase) {
        event.preventDefault();
        onToggleShowcase();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, previewMode, onClose, onPreviewNext, onPreviewPrev, onPreviewReplay, onToggleShowcase]);

  // Zero-React-render direct GPU transform tilt via rAF
  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (reducedMotion || !tiltElRef.current) return;
    const nx = (event.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    const ny = (event.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
    const rx = (-ny * 7.5).toFixed(2);
    const ry = (nx * 9.5).toFixed(2);
    if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
    rafRef.current = window.requestAnimationFrame(() => {
      if (tiltElRef.current) {
        tiltElRef.current.style.transform = `perspective(1000px) rotateX(${rx}deg) rotateY(${ry}deg)`;
      }
      rafRef.current = null;
    });
  };

  const resetTilt = () => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (tiltElRef.current) {
      tiltElRef.current.style.transition = "transform 320ms cubic-bezier(0.16, 1, 0.3, 1)";
      tiltElRef.current.style.transform = "perspective(1000px) rotateX(0deg) rotateY(0deg)";
      window.setTimeout(() => {
        if (tiltElRef.current) tiltElRef.current.style.transition = "";
      }, 340);
    }
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!previewMode) return;
    swipeStartXRef.current = event.clientX;
  };

  const handlePointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!previewMode || swipeStartXRef.current === null) return;
    const deltaX = event.clientX - swipeStartXRef.current;
    swipeStartXRef.current = null;
    if (Math.abs(deltaX) > 64) {
      if (deltaX < 0 && onPreviewNext) onPreviewNext();
      if (deltaX > 0 && onPreviewPrev) onPreviewPrev();
    }
  };

  if (typeof document === "undefined") return null;

  const hasShutters = tier >= 6 && !reducedMotion;
  const stageKey = achievement ? `${achievement.id}-${replayKey}` : "empty";
  const progressMs = showcaseActive ? showcaseStepMs : holdDurationMs;

  return createPortal(
    <AnimatePresence onExitComplete={onExitComplete}>
      {open && achievement && (
        <motion.div
          key="ss-ar-shell"
          className={`ss-ar-root is-${rarityKey} ${reducedMotion ? "is-reduced" : ""}`}
          role="dialog"
          aria-modal="true"
          aria-label={`Achievement unlocked: ${achievement.title}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: { duration: reducedMotion ? 0.12 : 0.24 } }}
          exit={{ opacity: 0, transition: { duration: reducedMotion ? 0.12 : 0.28 } }}
          onClick={onClose}
          onPointerMove={handlePointerMove}
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
          onPointerLeave={() => {
            resetTilt();
            swipeStartXRef.current = null;
          }}
        >
          <div className="ss-ar-backdrop" aria-hidden="true" />
          <div className="ss-ar-vignette" aria-hidden="true" />

          <button
            type="button"
            className="ss-ar-close"
            aria-label="Close achievement reveal"
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
          >
            ×
          </button>

          {/* Keyed stage remount restarts every CSS GPU keyframe cleanly at frame 0 */}
          <div key={stageKey} className="ss-ar-stage-slot">
            {hasShutters && (
              <>
                <div className="ss-ar-shutter top" aria-hidden="true" />
                <div className="ss-ar-shutter bottom" aria-hidden="true" />
              </>
            )}

            {!reducedMotion && tier >= 3 && <div className="ss-ar-slit" aria-hidden="true" />}
            {!reducedMotion && tier >= 2 && <div className="ss-ar-column" aria-hidden="true" />}

            <div className="ss-ar-stage" onClick={(e) => e.stopPropagation()}>
              <div className="ss-ar-optical-field">
                <div className="ss-ar-halo" aria-hidden="true" />

                {!reducedMotion && tier >= 5 && <SunburstLattice tier={tier} />}

                {!reducedMotion && tier >= 3 && (
                  <div className="ss-ar-flare-wrap" aria-hidden="true">
                    <div className="ss-ar-flare" />
                  </div>
                )}

                {!reducedMotion && (
                  <>
                    <div className="ss-ar-pulse-ring" aria-hidden="true" />
                    {tier >= 3 && <div className="ss-ar-pulse-ring ring-2" aria-hidden="true" />}
                    {tier >= 6 && <div className="ss-ar-pulse-ring ring-3" aria-hidden="true" />}
                  </>
                )}

                {!reducedMotion && tier >= 6 && <div className="ss-ar-eclipse" aria-hidden="true" />}

                <HorologicalDial tier={tier} />

                {!reducedMotion && tier >= 3 && (
                  <>
                    <div className="ss-ar-orbit-plane plane-a-back" aria-hidden="true">
                      <div className="ss-ar-orbit-ring" />
                    </div>
                    <div className="ss-ar-orbit-plane plane-a-front" aria-hidden="true">
                      <div className="ss-ar-orbit-ring">
                        <span className="ss-ar-orbit-node" />
                      </div>
                    </div>
                  </>
                )}

                {!reducedMotion && tier >= 4 && (
                  <div className="ss-ar-orbit-plane plane-b" aria-hidden="true">
                    <div className="ss-ar-orbit-ring">
                      <span className="ss-ar-orbit-node" />
                    </div>
                  </div>
                )}

                {!reducedMotion && motes.length > 0 && (
                  <div className="ss-ar-motes" aria-hidden="true">
                    {motes.map((mote) => (
                      <span key={mote.key} className="ss-ar-mote" style={mote.style} />
                    ))}
                  </div>
                )}

                <div className="ss-ar-medallion-entry">
                  <div ref={tiltElRef} className="ss-ar-medallion-tilt">
                    <div className="ss-ar-bezel-wrap">
                      {!reducedMotion && tier >= 3 && <div className="ss-ar-bezel-light" aria-hidden="true" />}
                      <div className="ss-ar-medallion">
                        {!reducedMotion && <div className="ss-ar-sheen" aria-hidden="true" />}
                        <CategoryEmblem category={categoryLabel} tier={tier} />
                        <span className="ss-ar-medallion-num">{indexNum}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="ss-ar-copy">
                <div className="ss-ar-meta">
                  <span>{indexNum} of 24</span>
                  <span aria-hidden="true">·</span>
                  <span>{categoryLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span className="ss-ar-meta-rarity">{rarityLabel}</span>
                </div>

                <div className="ss-ar-title-mask">
                  <h2 className="ss-ar-title">{achievement.title}</h2>
                </div>

                <div className="ss-ar-rule" aria-hidden="true" />

                <p className="ss-ar-desc">{achievement.description}</p>
              </div>
            </div>
          </div>

          <div className="ss-ar-footer" onClick={(e) => e.stopPropagation()}>
            {previewMode && (
              <div className="ss-ar-preview-bar" role="toolbar" aria-label="Achievement preview controls">
                <button type="button" className="ss-ar-preview-btn" onClick={onPreviewPrev}>
                  Prev
                </button>
                <span className="ss-ar-preview-count">{rarityLabel} · {indexNum}/24</span>
                <button type="button" className="ss-ar-preview-btn is-primary" onClick={onPreviewReplay}>
                  Replay
                </button>
                {onToggleShowcase && (
                  <button type="button" className="ss-ar-preview-btn" onClick={onToggleShowcase}>
                    {showcaseActive ? "Pause" : "Auto"}
                  </button>
                )}
                <button type="button" className="ss-ar-preview-btn" onClick={onPreviewNext}>
                  Next
                </button>
              </div>
            )}
            <span className="ss-ar-hint">
              {previewMode
                ? showcaseActive
                  ? `Playing tier ${tier} of 7 · Space to pause · Esc closes`
                  : "Swipe or Arrows step · R replays · Space auto-plays · Esc closes"
                : "Click anywhere or press Esc to continue"}
            </span>
          </div>

          {(!previewMode || showcaseActive) && (
            <div className="ss-ar-progress" aria-hidden="true">
              <div
                key={`prog-${stageKey}-${showcaseActive}`}
                className="ss-ar-progress-fill"
                style={{ "--ar-progress-ms": `${progressMs}ms` } as CSSProperties}
              />
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

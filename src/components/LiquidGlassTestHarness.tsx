import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { GlassCoat } from "@/components/GlassCoat";
import { supportsSvgBackdropRefraction } from "@/utils/liquidGlass";

/**
 * Opt-in Optical Refraction QA Test Harness (Section 7).
 *
 * Completely unmounted during normal use. Activate by appending `?glass-test=1`
 * to the URL to render high-contrast 45° diagonal stripes or a square grid behind
 * draggable Liquid Glass lenses (card, circle, pill) so curved-bezel bending and
 * undistorted flat-center alignment can be visually inspected in Chromium.
 */
export function LiquidGlassTestHarness() {
  const [open, setOpen] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return new URLSearchParams(window.location.search).get("glass-test") === "1";
  });
  const [gridMode, setGridMode] = useState(false);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{ startX: number; startY: number; baseX: number; baseY: number } | null>(
    null,
  );

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeHarness();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!open) return null;

  const supported = supportsSvgBackdropRefraction();

  const closeHarness = () => {
    setOpen(false);
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete("glass-test");
      window.history.replaceState({}, "", url.toString());
    } catch {
      // Ignore history errors in sandboxed frames
    }
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.target instanceof HTMLElement && e.target.closest("button")) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      baseX: offset.x,
      baseY: offset.y,
    };
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    setOffset({
      x: dragRef.current.baseX + (e.clientX - dragRef.current.startX),
      y: dragRef.current.baseY + (e.clientY - dragRef.current.startY),
    });
  };

  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    dragRef.current = null;
    e.currentTarget.releasePointerCapture(e.pointerId);
  };

  return (
    <div
      className={`ss-glass-harness ${gridMode ? "grid-mode" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-label="Liquid Glass optical refraction test harness"
    >
      <div
        className="ss-glass-harness-row"
        style={{ transform: `translate3d(${offset.x}px, ${offset.y}px, 0)`, cursor: "grab" }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <div
          className="glass-base ss-coat-host ss-glass-harness-card"
          data-glass-profile="card"
          data-glass-dispersion="true"
        >
          <GlassCoat variant="card" />
          <div>
            <strong style={{ fontSize: "1.1rem", display: "block" }}>
              Liquid Glass Optical Test
            </strong>
            <span style={{ fontSize: "0.86rem", opacity: 0.85 }}>
              {supported
                ? "SVG displacement active — lines should bend sharply along the curved bezel and stay straight in the flat center."
                : "Non-Chromium browser detected — showing graceful frosted fallback without SVG refraction."}
            </span>
          </div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button
              type="button"
              className="wp-btn wp-btn-secondary"
              onClick={() => setGridMode((v) => !v)}
            >
              {gridMode ? "Show diagonal stripes" : "Show square grid"}
            </button>
            <button type="button" className="wp-btn wp-btn-primary" onClick={closeHarness}>
              Close test
            </button>
          </div>
        </div>

        <div
          className="glass-base ss-coat-host ss-glass-harness-circle"
          data-glass-profile="circle"
          data-glass-dispersion="true"
        >
          <GlassCoat variant="circle" />
          <span>Drag lenses</span>
        </div>
      </div>

      <button
        type="button"
        className="glass-base ss-coat-host ss-glass-harness-pill"
        data-glass-profile="control"
        onClick={() => setOffset({ x: 0, y: 0 })}
      >
        <GlassCoat variant="chrome" />
        <span>Reset lens position</span>
      </button>
    </div>
  );
}

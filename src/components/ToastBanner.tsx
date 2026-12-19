import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useRef } from "react";
import { CheckCircle2, X } from "@/components/AppleIcons";
import { GlassCoat } from "@/components/GlassCoat";
import { APPLE_EASE_GENTLE, APPLE_EASE_SILK } from "@/components/MotionPrimitives";
import { useWorkspace } from "@/context/WorkspaceContext";

export function ToastBanner() {
  const { toast, dismissToast, snapshot } = useWorkspace();
  const prefersReduced = useReducedMotion();
  const isReduced = Boolean(snapshot.preferences.reducedMotion || prefersReduced);
  const toastRef = useRef<HTMLDivElement>(null);

  return (
    <AnimatePresence>
      {toast && (
        <motion.div
          ref={toastRef}
          key={toast.message}
          className="wp-toast ss-coat-host wp-liquid-overlay"
          role="status"
          aria-live="polite"
          initial={
            isReduced
              ? { opacity: 0 }
              : { opacity: 0, y: 12, scale: 1.04, filter: "blur(12px)" }
          }
          animate={
            isReduced
              ? { opacity: 1, transition: { duration: 0.14 } }
              : {
                  opacity: 1,
                  y: 0,
                  scale: 1,
                  filter: "blur(0px)",
                  transition: { duration: 0.32, ease: APPLE_EASE_SILK },
                }
          }
          exit={
            isReduced
              ? { opacity: 0, transition: { duration: 0.12 } }
              : {
                  opacity: 0,
                  y: 8,
                  scale: 0.97,
                  filter: "blur(6px)",
                  transition: { duration: 0.24, ease: APPLE_EASE_GENTLE },
                }
          }
          onAnimationComplete={() => {
            if (toastRef.current) {
              toastRef.current.style.filter = "";
            }
          }}
        >
          <GlassCoat variant="overlay" />
          <CheckCircle2 size={17} style={{ color: "var(--wp-cobalt)", flexShrink: 0 }} />
          <span style={{ flex: 1 }}>{toast.message}</span>
          {toast.actionLabel && toast.onAction && (
            <button
              type="button"
              className="wp-link-btn"
              onClick={() => {
                const handler = toast.onAction;
                dismissToast();
                handler?.();
              }}
            >
              {toast.actionLabel}
            </button>
          )}
          {toast.onUndo && (
            <button
              type="button"
              className="wp-link-btn"
              onClick={() => {
                const handler = toast.onUndo;
                dismissToast();
                handler?.();
              }}
            >
              {toast.undoLabel || "Undo"}
            </button>
          )}
          <button
            type="button"
            className="wp-icon-btn"
            style={{ width: 28, height: 28 }}
            onClick={dismissToast}
            aria-label="Dismiss notification"
          >
            <X size={14} />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

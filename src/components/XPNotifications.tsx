import { AnimatePresence, motion } from "framer-motion";
import { X } from "@/components/AppleIcons";
import { GoogleIcon } from "@/components/GoogleIcon";
import { RankEmblem } from "@/components/RankEmblem";
import type { LevelUpEvent, XPLevelState, XPRewardNotification } from "@/types/study";
import "./XPNotifications.css";

interface XPNotificationsProps {
  toasts: XPRewardNotification[];
  levelUp: LevelUpEvent | null;
  xpLevel: XPLevelState;
  reducedMotion: boolean;
  /** Defer level-up overlay when an achievement reveal is occupying the viewport */
  suppressLevelUpModal?: boolean;
  onDismissToast: (id: string) => void;
  onDismissLevelUp: () => void;
  onOpenProgression: () => void;
}

export function XPNotifications({
  toasts,
  levelUp,
  xpLevel,
  reducedMotion,
  suppressLevelUpModal = false,
  onDismissToast,
  onDismissLevelUp,
  onOpenProgression,
}: XPNotificationsProps) {
  const showLevelUp = Boolean(levelUp && !suppressLevelUpModal);
  const rankChanged = Boolean(levelUp && levelUp.newRank.id !== levelUp.previousRank.id);

  return (
    <>
      {/* Subtle stacked XP reward toasts — bottom-left to never collide with general or achievement toasts */}
      <div className="ss-xp-toast-stack" aria-live="polite" aria-atomic="false">
        <AnimatePresence>
          {toasts.map((toast) => (
            <motion.button
              key={toast.id}
              type="button"
              className="ss-xp-toast"
              initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.96 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              onClick={() => {
                onDismissToast(toast.id);
                onOpenProgression();
              }}
              aria-label={`Earned ${toast.amount} Study XP: ${toast.title}`}
            >
              <span className="ss-xp-toast-amount wp-tabular">+{toast.amount} XP</span>
              <span className="ss-xp-toast-copy">
                <strong>{toast.title}</strong>
                <span>{toast.subtitle}</span>
              </span>
            </motion.button>
          ))}
        </AnimatePresence>
      </div>

      {/* Refined Level-Up / Migration Summary Celebration */}
      <AnimatePresence>
        {showLevelUp && levelUp && (
          <motion.div
            className="ss-levelup-backdrop"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ss-levelup-title"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reducedMotion ? 0.12 : 0.24 }}
            onClick={onDismissLevelUp}
          >
            <motion.div
              className="ss-levelup-card"
              style={{ "--rank-accent": levelUp.newRank.accent } as React.CSSProperties}
              initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.97 }}
              transition={{ duration: reducedMotion ? 0.12 : 0.34, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                className="ss-levelup-close"
                aria-label="Close level up summary"
                onClick={onDismissLevelUp}
              >
                <X size={16} />
              </button>

              <div className="ss-levelup-emblem">
                <RankEmblem rankId={levelUp.newRank.id} accent={levelUp.newRank.accent} size={78} />
              </div>

              <div className="ss-levelup-kicker">
                {levelUp.isMigrationSummary ? "Progression synced from history" : rankChanged ? "New rank reached" : "Level advanced"}
              </div>

              <h2 id="ss-levelup-title" className="ss-levelup-title">
                Level {levelUp.previousLevel}
                <GoogleIcon name="arrow_forward" size={22} weight={400} className="ss-levelup-arrow" />
                <span>Level {levelUp.newLevel}</span>
              </h2>

              <p className="ss-levelup-rank">
                {levelUp.newRank.label}
                {rankChanged && !levelUp.isMigrationSummary ? ` · Promoted from ${levelUp.previousRank.label}` : ""}
              </p>

              <p className="ss-levelup-desc">
                {levelUp.isMigrationSummary
                  ? `Recognised ${levelUp.totalXP.toLocaleString()} Study XP from your existing study log, revisions, and unlocked milestones.`
                  : levelUp.newRank.description}
              </p>

              <div className="ss-levelup-stats">
                <div className="ss-levelup-stat">
                  <span>Lifetime XP</span>
                  <strong className="wp-tabular">{levelUp.totalXP.toLocaleString()} XP</strong>
                </div>
                <div className="ss-levelup-stat">
                  <span>Next level</span>
                  <strong className="wp-tabular">{xpLevel.xpRemaining.toLocaleString()} XP left</strong>
                </div>
              </div>

              <div className="ss-levelup-bar-wrap">
                <div className="ss-glass-bar ss-glass-bar--hero">
                  <div
                    className="ss-glass-bar__fill"
                    style={{ width: `${Math.max(xpLevel.xpIntoLevel > 0 ? 4 : 0, Math.min(100, xpLevel.progressPercent))}%` }}
                  >
                    <span className="ss-glass-bar__gloss" />
                    {xpLevel.progressPercent > 1 && <span className="ss-glass-bar__bead" />}
                  </div>
                </div>
                <div className="ss-levelup-bar-meta wp-tabular">
                  <span>{xpLevel.xpIntoLevel.toLocaleString()} / {xpLevel.nextLevelXP.toLocaleString()} XP</span>
                  <span>{Math.round(xpLevel.progressPercent)}%</span>
                </div>
              </div>

              <div className="ss-levelup-actions">
                <button
                  type="button"
                  className="wp-btn wp-btn-secondary"
                  onClick={() => {
                    onDismissLevelUp();
                    onOpenProgression();
                  }}
                >
                  View progression
                </button>
                <button
                  type="button"
                  className="wp-btn wp-btn-primary"
                  onClick={onDismissLevelUp}
                >
                  Continue studying
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

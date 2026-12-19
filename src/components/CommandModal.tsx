import { AnimatePresence, motion } from "framer-motion";
import {
  BarChart3,
  BookOpen,
  CalendarDays,
  Layers,
  LayoutGrid,
  ListChecks,
  Plus,
  Settings,
  Target,
  Timer,
  X,
  Zap,
} from "@/components/AppleIcons";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { BACKDROP_TRANSITION, FluidSheet } from "@/components/MotionPrimitives";
import { SearchInput } from "@/components/SearchInput";
import { useWorkspace } from "@/context/WorkspaceContext";

export function CommandModal() {
  const {
    commandOpen,
    closeCommandModal,
    openNewSessionModal,
    openTaskModal,
    snapshot,
    updatePreferences,
  } = useWorkspace();
  const [filter, setFilter] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    if (commandOpen) setFilter("");
  }, [commandOpen]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "j") {
        e.preventDefault();
        if (commandOpen) closeCommandModal();
      } else if (e.key === "Escape" && commandOpen) {
        e.preventDefault();
        closeCommandModal();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [commandOpen, closeCommandModal]);

  const actions = [
    {
      id: "new-session",
      label: "Log study session",
      hint: "Action",
      icon: Plus,
      run: () => {
        closeCommandModal();
        openNewSessionModal();
      },
    },
    {
      id: "new-task",
      label: "Add study task to Daily Plan",
      hint: "Action",
      icon: CalendarDays,
      run: () => {
        closeCommandModal();
        openTaskModal();
      },
    },
    {
      id: "toggle-dark",
      label: snapshot.preferences.dark ? "Switch to warm cream light mode" : "Switch to warm dark mode",
      hint: "Theme",
      icon: Settings,
      run: () => {
        updatePreferences({ dark: !snapshot.preferences.dark });
        closeCommandModal();
      },
    },
    { id: "nav-home", label: "Go to Overview", hint: "Workspace", icon: LayoutGrid, run: () => { closeCommandModal(); navigate("/"); } },
    { id: "nav-space", label: "Go to Study Space & Notes", hint: "Study", icon: BookOpen, run: () => { closeCommandModal(); navigate("/space"); } },
    { id: "nav-recall", label: "Go to Revision & Recall Deck", hint: "Study", icon: Layers, run: () => { closeCommandModal(); navigate("/recall"); } },
    { id: "nav-plan", label: "Go to Daily Plan", hint: "Study", icon: CalendarDays, run: () => { closeCommandModal(); navigate("/plan"); } },
    { id: "nav-tracker", label: "Go to Live Study Tracker", hint: "Timing", icon: Timer, run: () => { closeCommandModal(); navigate("/tracker"); } },
    { id: "nav-focus", label: "Go to Focus Mode", hint: "Timing", icon: Zap, run: () => { closeCommandModal(); navigate("/focus"); } },
    { id: "nav-log", label: "Go to Study Log", hint: "History", icon: ListChecks, run: () => { closeCommandModal(); navigate("/log"); } },
    { id: "nav-goals", label: "Go to Goals & Streaks", hint: "Progress", icon: Target, run: () => { closeCommandModal(); navigate("/goals"); } },
    { id: "nav-insights", label: "Go to Insights", hint: "Progress", icon: BarChart3, run: () => { closeCommandModal(); navigate("/insights"); } },
    { id: "nav-settings", label: "Go to Settings & Backups", hint: "System", icon: Settings, run: () => { closeCommandModal(); navigate("/settings"); } },
  ];

  const q = filter.trim().toLowerCase();
  const visible = q
    ? actions.filter((a) => `${a.label} ${a.hint}`.toLowerCase().includes(q))
    : actions;

  return (
    <AnimatePresence>
      {commandOpen && (
        <motion.div
          className="wp-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={BACKDROP_TRANSITION}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) closeCommandModal();
          }}
        >
          <FluidSheet
            open={commandOpen}
            onClose={closeCommandModal}
            className="wp-command-modal wp-liquid-overlay"
            ariaLabel="Quick actions and navigation"
            reducedMotion={snapshot.preferences.reducedMotion}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
              <strong style={{ fontFamily: "var(--wp-font-display)", fontSize: "1.02rem" }}>
                Quick Jump &amp; Actions
              </strong>
              <button
                type="button"
                className="wp-icon-btn"
                onClick={closeCommandModal}
                aria-label="Close quick jump"
              >
                <X size={16} />
              </button>
            </div>

            <SearchInput
              autoFocus
              variant="page"
              placeholder="Type a destination or action…"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && visible.length > 0) {
                  e.preventDefault();
                  visible[0].run();
                }
              }}
            />

            <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
              {visible.length > 0 ? (
                visible.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className="wp-command-item"
                      onClick={item.run}
                    >
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
                        <Icon size={16} style={{ color: "var(--wp-cobalt)" }} />
                        <span>{item.label}</span>
                      </span>
                      <span style={{ fontSize: "0.76rem", color: "var(--wp-ink-muted)" }}>
                        {item.hint}
                      </span>
                    </button>
                  );
                })
              ) : (
                <p style={{ padding: "12px 4px", margin: 0, fontSize: "0.86rem", color: "var(--wp-ink-muted)" }}>
                  No matching commands.
                </p>
              )}
            </div>
          </FluidSheet>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

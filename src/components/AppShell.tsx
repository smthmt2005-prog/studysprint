import { AnimatePresence, motion } from "framer-motion";
import { createPortal } from "react-dom";
import {
  BarChart3,
  BookOpen,
  CalendarDays,
  ChevronRight,
  Command,
  Layers,
  LayoutGrid,
  ListChecks,
  MoreHorizontal,
  Plus,
  Settings,
  Target,
  Timer,
  X,
  Zap,
} from "@/components/AppleIcons";
import { useEffect, useMemo, useRef, useState, type ReactNode, type CSSProperties } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { BrandLogo } from "@/components/BrandLogo";
import { GlassCoat } from "@/components/GlassCoat";
import { APPLE_SPRING_SNAPPY, BACKDROP_TRANSITION, FluidSheet } from "@/components/MotionPrimitives";
import { SearchInput } from "@/components/SearchInput";
import { useWorkspace } from "@/context/WorkspaceContext";
import type { EvaluatedAchievement } from "@/types/study";
import "./AchievementNotifications.css";

const ROUTE_TITLES: Record<string, string> = {
  "/": "Overview",
  "/space": "Study Space",
  "/recall": "Recall & Revision",
  "/plan": "Daily Plan",
  "/tracker": "Study Tracker",
  "/log": "Study Log",
  "/goals": "Goals & Streaks",
  "/insights": "Insights",
  "/focus": "Focus Mode",
  "/settings": "Settings",
};

const MOBILE_PRIMARY_TABS = [
  { to: "/", label: "Overview", icon: LayoutGrid },
  { to: "/space", label: "Subjects", icon: BookOpen },
  { to: "/recall", label: "Recall", icon: Layers },
  { to: "/log", label: "Log", icon: ListChecks },
] as const;

const MOBILE_MORE_ITEMS = [
  { to: "/plan", label: "Daily Plan", icon: CalendarDays },
  { to: "/tracker", label: "Study Tracker", icon: Timer },
  { to: "/focus", label: "Focus Mode", icon: Zap },
  { to: "/goals", label: "Goals & Streaks", icon: Target },
  { to: "/insights", label: "Insights", icon: BarChart3 },
  { to: "/settings", label: "Settings", icon: Settings },
] as const;

function formatClockBrief(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function AppShell({ children }: { children: ReactNode }) {
  const {
    openNewSessionModal,
    openCommandModal,
    searchQuery,
    setSearchQuery,
    tracker,
    trackerElapsedMs,
    focus,
    focusRemainingMs,
    revisionQueue,
    hasAnyModalOpen,
    snapshot,
    achievements,
  } = useWorkspace();

  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const topbarSearchRef = useRef<HTMLInputElement>(null);
  const sidebarRef = useRef<HTMLDivElement>(null);
  const location = useLocation();
  const navigate = useNavigate();


  const dueCount = revisionQueue.overdue.length + revisionQueue.dueToday.length;
  const NOTIFICATION_QUEUE_KEY = "studysprint.achievement-notification-queue.v1";
  const KNOWN_ACHIEVEMENTS_KEY = "studysprint.achievement-notification-known.v1";
  const readPendingUnlocks = (): EvaluatedAchievement[] => {
    try { const raw = window.localStorage.getItem(NOTIFICATION_QUEUE_KEY); return raw ? JSON.parse(raw) as EvaluatedAchievement[] : []; }
    catch { return []; }
  };
  const [pendingUnlocks, setPendingUnlocks] = useState<EvaluatedAchievement[]>(readPendingUnlocks);
  const [celebrationOpen, setCelebrationOpen] = useState(false);
  const celebrationClosingRef = useRef(false);
  const [achievementToast, setAchievementToast] = useState<EvaluatedAchievement | null>(null);
  const activeUnlock = pendingUnlocks[0] ?? null;

  useEffect(() => {
    let known: string[] | null = null;
    try { const raw = window.localStorage.getItem(KNOWN_ACHIEVEMENTS_KEY); known = raw ? JSON.parse(raw) as string[] : null; }
    catch { known = null; }
    const earned = achievements.filter((item) => item.earned);
    const earnedIds = earned.map((item) => item.id);
    if (known === null) {
      try { window.localStorage.setItem(KNOWN_ACHIEVEMENTS_KEY, JSON.stringify(earnedIds)); } catch { /* storage unavailable */ }
      return;
    }
    const fresh = earned.filter((item) => !known!.includes(item.id));
    if (!fresh.length) return;
    try { window.localStorage.setItem(KNOWN_ACHIEVEMENTS_KEY, JSON.stringify([...new Set([...known, ...earnedIds])])); } catch { /* storage unavailable */ }
    setPendingUnlocks((current) => {
      const ids = new Set(current.map((item) => item.id));
      const next = [...current, ...fresh.filter((item) => !ids.has(item.id))];
      try { window.localStorage.setItem(NOTIFICATION_QUEUE_KEY, JSON.stringify(next)); } catch { /* storage unavailable */ }
      return next;
    });
    setAchievementToast(fresh[fresh.length - 1]);
  }, [achievements]);

  useEffect(() => {
    if (!achievementToast) return;
    const timer = window.setTimeout(() => setAchievementToast(null), 9000);
    return () => window.clearTimeout(timer);
  }, [achievementToast]);

  useEffect(() => {
    if (!celebrationOpen || !activeUnlock) return;
    const timer = window.setTimeout(() => closeAchievementCelebration(), snapshot.preferences.reducedMotion ? 1500 : 8200);
    return () => window.clearTimeout(timer);
  }, [celebrationOpen, activeUnlock?.id, snapshot.preferences.reducedMotion]);

  const openAchievementCelebration = () => {
    setAchievementToast(null);
    if (pendingUnlocks.length > 0) {
      celebrationClosingRef.current = false;
      setCelebrationOpen(true);
    }
  };
  const closeAchievementCelebration = () => {
    if (!celebrationOpen || celebrationClosingRef.current) return;
    celebrationClosingRef.current = true;
    setCelebrationOpen(false);
  };
  const finishAchievementCelebration = () => {
    if (!celebrationClosingRef.current) return;
    celebrationClosingRef.current = false;
    setPendingUnlocks((current) => {
      const next = current.slice(1);
      try { window.localStorage.setItem(NOTIFICATION_QUEUE_KEY, JSON.stringify(next)); } catch { /* storage unavailable */ }
      setCelebrationOpen(next.length > 0);
      return next;
    });
  };


  const navGroups = useMemo(
    () => [
      {
        label: "Workspace",
        items: [{ to: "/", label: "Overview", icon: LayoutGrid, end: true, count: null as number | null }],
      },
      {
        label: "Study",
        items: [
          { to: "/space", label: "Study Space", icon: BookOpen, end: false, count: null },
          { to: "/recall", label: "Recall & Revision", icon: Layers, end: false, count: dueCount > 0 ? dueCount : null },
          { to: "/plan", label: "Daily Plan", icon: CalendarDays, end: false, count: null },
          { to: "/tracker", label: "Study Tracker", icon: Timer, end: false, count: null },
          { to: "/log", label: "Study Log", icon: ListChecks, end: false, count: null },
        ],
      },
      {
        label: "Progress",
        items: [
          { to: "/goals", label: "Goals & Streaks", icon: Target, end: false, count: null },
          { to: "/insights", label: "Insights", icon: BarChart3, end: false, count: null },
          { to: "/focus", label: "Focus Mode", icon: Zap, end: false, count: null },
        ],
      },
    ],
    [dueCount],
  );

  const currentTitle = location.pathname.startsWith("/subjects/")
    ? decodeURIComponent(location.pathname.replace("/subjects/", ""))
    : ROUTE_TITLES[location.pathname] ?? "StudySprint";

  useEffect(() => {
    setMobileMoreOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onScroll = () => {
      const next = window.scrollY > 12;
      setScrolled((prev) => (prev === next ? prev : next));
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Reveal the minimal sidebar scrollbar pill while actively scrolling without React re-renders
  useEffect(() => {
    const el = sidebarRef.current;
    if (!el) return;
    let hideTimer: number | null = null;
    const onSidebarScroll = () => {
      if (el.dataset.scrolling !== "true") {
        el.dataset.scrolling = "true";
      }
      if (hideTimer !== null) window.clearTimeout(hideTimer);
      hideTimer = window.setTimeout(() => {
        delete el.dataset.scrolling;
        hideTimer = null;
      }, 900);
    };
    el.addEventListener("scroll", onSidebarScroll, { passive: true });
    return () => {
      el.removeEventListener("scroll", onSidebarScroll);
      if (hideTimer !== null) window.clearTimeout(hideTimer);
      delete el.dataset.scrolling;
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        topbarSearchRef.current?.focus();
      } else if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "j") {
        event.preventDefault();
        openCommandModal();
      } else if (event.key === "Escape" && mobileMoreOpen) {
        setMobileMoreOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileMoreOpen, openCommandModal]);

  const isNavItemActive = (to: string, end: boolean) => {
    if (to === "/space" && location.pathname.startsWith("/subjects/")) return true;
    return end ? location.pathname === to : location.pathname === to || location.pathname.startsWith(`${to}/`);
  };

  const activeTimerLink = tracker.running
    ? { to: "/tracker", label: formatClockBrief(trackerElapsedMs) }
    : focus.running
      ? { to: "/focus", label: formatClockBrief(focusRemainingMs) }
      : null;

  return (
    <div className={`wp-shell ${hasAnyModalOpen || mobileMoreOpen ? "modal-dimmed" : ""}`}>
      <aside className="wp-sidebar-wrap" aria-label="Primary sidebar">
        {/* Independent top-left slab uses the deepest crystal-bezel profile directly over the live shader */}
        <Link
          to="/"
          className="ss-brand-slab ss-coat-host glass-base wp-brand-header"
          data-glass-profile="circle"
          aria-label="StudySprint home"
        >
          <GlassCoat variant="chrome" />
          <BrandLogo className="wp-sidebar-logo" />
        </Link>

        <div ref={sidebarRef} className="wp-sidebar ss-coat-host wp-liquid-glass">
          <GlassCoat variant="chrome" />

          <nav className="wp-nav" aria-label="Main navigation">
            {navGroups.map((group) => (
              <div className="wp-nav-group" key={group.label}>
                <div className="wp-nav-label">{group.label}</div>
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = isNavItemActive(item.to, item.end);
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      className={`wp-nav-link ${active ? "active" : ""}`}
                      onClick={item.to === "/goals" ? openAchievementCelebration : undefined}
                    >
                      {active && (
                        <motion.span
                          layoutId="wp-sidebar-pill"
                          className="wp-nav-pill"
                          transition={APPLE_SPRING_SNAPPY}
                          aria-hidden="true"
                        />
                      )}
                      <span className="wp-nav-link-inner">
                        <Icon size={18} />
                        <span>{item.label}</span>
                      </span>
                      {item.to === "/goals" && pendingUnlocks.length > 0 && !celebrationOpen && <span className="ss-achievement-nav-dot" aria-label="New achievement" title="New achievement" />}
                      {item.count !== null && (
                        <span className="wp-nav-count">{item.count}</span>
                      )}
                    </NavLink>
                  );
                })}
              </div>
            ))}
          </nav>

          <div className="wp-sidebar-footer">
            <div className="wp-local-note">
              <strong>Local-first storage</strong>
              <span>Saved privately in your browser</span>
            </div>
            <NavLink
              to="/settings"
              className={({ isActive }) => `wp-nav-link ${isActive ? "active" : ""}`}
            >
              {location.pathname === "/settings" && (
                <motion.span
                  layoutId="wp-sidebar-pill"
                  className="wp-nav-pill"
                  transition={APPLE_SPRING_SNAPPY}
                  aria-hidden="true"
                />
              )}
              <span className="wp-nav-link-inner">
                <Settings size={18} />
                <span>Settings</span>
              </span>
            </NavLink>
          </div>
        </div>
      </aside>

      <div className="wp-main">
        <header className={`wp-topbar ss-coat-host wp-liquid-glass ${scrolled ? "scrolled" : ""}`}>
          <GlassCoat variant="chrome" />
          <div className="wp-topbar-left">
            <Link
              to="/"
              className="ss-brand-slab ss-brand-slab--compact ss-coat-host glass-base wp-mobile-top-logo"
              data-glass-profile="control"
              aria-label="StudySprint home"
            >
              <GlassCoat variant="chrome" />
              <BrandLogo className="wp-mobile-logo-img" />
            </Link>
            <nav className="wp-breadcrumb" aria-label="Breadcrumb">
              <span>Workspace</span>
              <ChevronRight size={14} aria-hidden="true" />
              <strong>{currentTitle}</strong>
            </nav>
          </div>

          <div className="wp-topbar-right">
            {activeTimerLink && (
              <Link
                to={activeTimerLink.to}
                className="wp-live-timer-chip"
                aria-label={`Active timer ${activeTimerLink.label}`}
              >
                <Timer size={14} />
                <span className="wp-tabular">{activeTimerLink.label}</span>
              </Link>
            )}

            <SearchInput
              ref={topbarSearchRef}
              variant="topbar"
              name="global-search"
              aria-label="Search study sessions"
              placeholder="Search sessions…"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (location.pathname !== "/log") {
                  navigate("/log");
                }
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && location.pathname !== "/log") {
                  navigate("/log", { state: { focusSearch: true } });
                }
              }}
            />

            <button
              type="button"
              className="wp-icon-btn"
              onClick={openCommandModal}
              aria-label="Open quick jump palette (Cmd+J)"
              title="Quick Jump (⌘J)"
            >
              <Command size={15} />
            </button>

            <button
              type="button"
              className="wp-btn wp-btn-primary"
              onClick={() => openNewSessionModal()}
            >
              <Plus size={16} />
              <span>Log session</span>
            </button>
          </div>
        </header>

        <main id="main-content" className="wp-main-body">
          {children}
        </main>
      </div>

      {/* Mobile bottom translucent bar */}
      <nav className="wp-mobile-bar ss-coat-host wp-liquid-glass" aria-label="Mobile navigation">
        <GlassCoat variant="chrome" />
        {MOBILE_PRIMARY_TABS.map((item) => {
          const Icon = item.icon;
          const active = isNavItemActive(item.to, item.to === "/");
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/"}
              className={`wp-mobile-tab ${active ? "active" : ""}`}
              style={{ position: "relative", isolation: "isolate" }}
            >
              {active && !mobileMoreOpen && (
                <motion.span
                  layoutId="wp-mobile-pill"
                  transition={APPLE_SPRING_SNAPPY}
                  aria-hidden="true"
                  className="wp-mobile-tab-pill"
                />
              )}
              <Icon size={20} />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
        <button
          type="button"
          className={`wp-mobile-tab ${mobileMoreOpen ? "active" : ""}`}
          style={{ position: "relative", isolation: "isolate" }}
          onClick={() => setMobileMoreOpen((v) => !v)}
          aria-expanded={mobileMoreOpen}
          aria-label="More pages"
        >
          {mobileMoreOpen && (
            <motion.span
              layoutId="wp-mobile-pill"
              transition={APPLE_SPRING_SNAPPY}
              aria-hidden="true"
              className="wp-mobile-tab-pill"
            />
          )}
          <MoreHorizontal size={20} />
          <span>More</span>
        </button>
      </nav>

      <AnimatePresence>
        {mobileMoreOpen && (
          <motion.div
            className="wp-mobile-drawer-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={BACKDROP_TRANSITION}
            onClick={() => setMobileMoreOpen(false)}
          >
            <FluidSheet
              open={mobileMoreOpen}
              onClose={() => setMobileMoreOpen(false)}
              variant="bottom-drawer"
              className="wp-mobile-drawer wp-liquid-overlay"
              ariaLabel="More navigation"
              reducedMotion={snapshot.preferences.reducedMotion}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  paddingBottom: 6,
                  borderBottom: "1px solid var(--wp-border)",
                }}
              >
                <strong style={{ fontFamily: "var(--wp-font-display)", fontSize: "1rem" }}>
                  More in StudySprint
                </strong>
                <button
                  type="button"
                  className="wp-icon-btn"
                  onClick={() => setMobileMoreOpen(false)}
                  aria-label="Close navigation menu"
                >
                  <X size={16} />
                </button>
              </div>
              {MOBILE_MORE_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={({ isActive }) => `wp-nav-link ${isActive ? "active" : ""}`}
                    onClick={item.to === "/goals" ? openAchievementCelebration : undefined}
                  >
                    <span className="wp-nav-link-inner">
                      <Icon size={18} />
                      <span>{item.label}</span>
                    </span>
                    {item.to === "/goals" && pendingUnlocks.length > 0 && !celebrationOpen && <span className="ss-achievement-nav-dot" aria-label="New achievement" title="New achievement" />}
                  </NavLink>
                );
              })}
            </FluidSheet>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {achievementToast && (
          <motion.button type="button" className={`ss-achievement-toast rarity-${(achievementToast.rarity ?? "Common").toLowerCase()}`}
            initial={{ opacity: 0, y: -18, scale: .96, filter: "blur(8px)" }}
            animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
            exit={{ opacity: 0, y: -12, scale: .97, filter: "blur(6px)" }}
            transition={{ duration: .42, ease: [0.16, 1, 0.3, 1] }}
            onClick={() => { navigate("/goals"); openAchievementCelebration(); }}
            aria-label={`Achievement unlocked: ${achievementToast.title}. View achievement.`}>
            <span className="ss-achievement-toast-gem">✦</span>
            <span className="ss-achievement-toast-copy"><small>Achievement unlocked</small><strong>{achievementToast.title}</strong><em>{achievementToast.rarity}</em></span>
            <span className="ss-achievement-toast-arrow">↗</span>
          </motion.button>
        )}
      </AnimatePresence>

      {createPortal(
        <AnimatePresence onExitComplete={finishAchievementCelebration}>
          {celebrationOpen && activeUnlock && (
            <motion.div
              key={activeUnlock.id}
              className={`ss-achievement-reveal rarity-${(activeUnlock.rarity ?? "Common").toLowerCase()}`}
              initial={{ opacity: 0, scale: 1.015 }}
              animate={{ opacity: 1, scale: 1, transition: { duration: snapshot.preferences.reducedMotion ? .12 : .55, ease: [0.16, 1, 0.3, 1] } }}
              exit={{ opacity: 0, scale: 1.025, transition: { duration: snapshot.preferences.reducedMotion ? .12 : .9, ease: [0.7, 0, 0.2, 1] } }}
              role="dialog"
              aria-modal="true"
              aria-label={`Achievement unlocked: ${activeUnlock.title}`}
            >
              <motion.div className="ss-achievement-reveal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: .7 } }} />
              <button className="ss-achievement-reveal-close" type="button" aria-label="Close achievement reveal" onClick={closeAchievementCelebration}>×</button>
              <div className="ss-achievement-reveal-stage">
                <motion.div className="ss-achievement-reveal-aura"
                  initial={snapshot.preferences.reducedMotion ? { opacity: 0 } : { opacity: 0, scale: .25, filter: "blur(42px)" }}
                  animate={snapshot.preferences.reducedMotion ? { opacity: .45 } : { opacity: [.18, .72, .42, .82, .35], scale: [.72, 1.08, .94, 1.18, 1.42], filter: ["blur(42px)", "blur(20px)", "blur(28px)", "blur(18px)", "blur(34px)"] }}
                  exit={snapshot.preferences.reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 2.4, filter: "blur(48px)", transition: { duration: .82, ease: "easeOut" } }}
                  transition={{ duration: 7.1, ease: "easeInOut" }} />
                {!snapshot.preferences.reducedMotion && <>
                  <motion.div className="ss-achievement-reveal-ring ring-a" initial={{ opacity: 0, scale: .3 }} animate={{ opacity: [0, .8, 0], scale: [.3, 1.45, 2.05] }} transition={{ duration: 2.2, ease: "easeOut" }} exit={{ opacity: 0, scale: 2.4, transition: { duration: .6 } }} />
                  <motion.div className="ss-achievement-reveal-ring ring-b" initial={{ opacity: 0, scale: .3 }} animate={{ opacity: [0, .55, 0], scale: [.3, 1.8, 2.4] }} transition={{ duration: 2.8, delay: .45, ease: "easeOut" }} exit={{ opacity: 0, scale: 2.7, transition: { duration: .7 } }} />
                  <motion.div className="ss-achievement-reveal-orbit" animate={{ rotate: 360 }} exit={{ opacity: 0, scale: 1.55, transition: { duration: .55 } }} transition={{ duration: 18, repeat: Infinity, ease: "linear" }}>{Array.from({ length: 16 }, (_, index) => <i key={index} style={{ "--particle-index": index } as CSSProperties} />)}</motion.div>
                </>}
                <motion.div className="ss-achievement-reveal-crest" initial={snapshot.preferences.reducedMotion ? { opacity: 0 } : { opacity: 0, scale: .25, rotateY: -115, y: 32 }} animate={{ opacity: 1, scale: 1, rotateY: 0, y: 0 }} exit={snapshot.preferences.reducedMotion ? { opacity: 0 } : { opacity: 0, scale: .42, rotateY: 45, y: -28, filter: "blur(16px)", transition: { duration: .62, ease: [0.7, 0, 0.84, 0] } }} transition={{ delay: snapshot.preferences.reducedMotion ? 0 : .35, duration: snapshot.preferences.reducedMotion ? .15 : 1.15, ease: [0.16, 1, 0.3, 1] }}><span>✦</span></motion.div>
                <motion.span className="ss-achievement-reveal-kicker" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12, filter: "blur(8px)", transition: { duration: .35 } }} transition={{ delay: snapshot.preferences.reducedMotion ? 0 : .85, duration: .5 }}>A NEW MILESTONE</motion.span>
                <motion.h2 initial={{ opacity: 0, y: 18, filter: "blur(8px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} exit={{ opacity: 0, y: -16, filter: "blur(12px)", transition: { duration: .42 } }} transition={{ delay: snapshot.preferences.reducedMotion ? 0 : 1.08, duration: .7, ease: [0.16, 1, .3, 1] }}>{activeUnlock.title}</motion.h2>
                <motion.span className="ss-achievement-reveal-rarity" initial={{ opacity: 0, letterSpacing: ".5em" }} animate={{ opacity: 1, letterSpacing: ".24em" }} exit={{ opacity: 0, filter: "blur(8px)" }} transition={{ delay: snapshot.preferences.reducedMotion ? 0 : 1.42, duration: .7 }}>{activeUnlock.rarity}</motion.span>
                <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, y: 8, filter: "blur(8px)" }} transition={{ delay: snapshot.preferences.reducedMotion ? 0 : 1.75, duration: .65 }}>{activeUnlock.description}</motion.p>
                <motion.span className="ss-achievement-reveal-earned" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, y: 6 }} transition={{ delay: snapshot.preferences.reducedMotion ? 0 : 2.05, duration: .5 }}>Earned through your own effort</motion.span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </div>
  );
}

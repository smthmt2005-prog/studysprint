import { AnimatePresence, motion } from "framer-motion";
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
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  ACHIEVEMENT_PREVIEW_EVENT,
  AchievementReveal,
  getAchievementHoldDuration,
  getShowcaseStepDuration,
  type AchievementPreviewEventDetail,
} from "@/components/AchievementReveal";
import { BrandLogo } from "@/components/BrandLogo";
import { GlassCoat } from "@/components/GlassCoat";
import { APPLE_SPRING_SNAPPY, BACKDROP_TRANSITION, FluidSheet } from "@/components/MotionPrimitives";
import { RankEmblem } from "@/components/RankEmblem";
import { SearchInput } from "@/components/SearchInput";
import { XPNotifications } from "@/components/XPNotifications";
import { useWorkspace } from "@/context/WorkspaceContext";
import { ACHIEVEMENT_DEFINITIONS } from "@/utils/achievements";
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
    xpLevel,
    xpToasts,
    pendingLevelUp,
    dismissXPToast,
    dismissLevelUp,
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
  const [previewAchievement, setPreviewAchievement] = useState<EvaluatedAchievement | null>(null);
  const [previewSoundEnabled, setPreviewSoundEnabled] = useState(true);
  const [previewShowcase, setPreviewShowcase] = useState(false);
  const [previewReplayKey, setPreviewReplayKey] = useState(0);
  const [previewOpen, setPreviewOpen] = useState(false);
  const activeUnlock = pendingUnlocks[0] ?? null;

  const SHOWCASE_ORDER = ["Common", "Uncommon", "Rare", "Epic", "Legendary", "Mythic", "Secret"] as const;

  const toPreviewEntity = (achievementId: string): EvaluatedAchievement | null => {
    const def = ACHIEVEMENT_DEFINITIONS.find((item) => item.id === achievementId);
    if (!def) return null;
    const live = achievements.find((item) => item.id === achievementId);
    return {
      ...def,
      earned: live?.earned ?? true,
      unlockedAt: live?.unlockedAt ?? new Date().toISOString(),
      current: live?.current ?? def.target,
    };
  };

  useEffect(() => {
    const onPreview = (event: Event) => {
      const detail = (event as CustomEvent<AchievementPreviewEventDetail>).detail;
      if (!detail?.achievementId) return;
      const entity = toPreviewEntity(detail.achievementId);
      if (!entity) return;
      setAchievementToast(null);
      setPreviewSoundEnabled(detail.soundEnabled ?? snapshot.preferences.soundEffects);
      setPreviewShowcase(Boolean(detail.showcase));
      setPreviewAchievement(entity);
      setPreviewReplayKey((value) => value + 1);
      setPreviewOpen(true);
    };
    window.addEventListener(ACHIEVEMENT_PREVIEW_EVENT, onPreview);
    return () => window.removeEventListener(ACHIEVEMENT_PREVIEW_EVENT, onPreview);
  }, [achievements, snapshot.preferences.soundEffects]);

  // Smooth auto-showcase cycling through all 7 rarity tiers with per-tier pacing
  useEffect(() => {
    if (!previewOpen || !previewShowcase || !previewAchievement) return;
    const stepMs = getShowcaseStepDuration(previewAchievement.rarity ?? "Common", snapshot.preferences.reducedMotion);
    const timer = window.setTimeout(() => {
      const currentTierIdx = SHOWCASE_ORDER.findIndex(
        (tier) => tier.toLowerCase() === (previewAchievement.rarity ?? "Common").toLowerCase(),
      );
      const nextTierIdx = currentTierIdx + 1;
      if (nextTierIdx >= SHOWCASE_ORDER.length) {
        setPreviewShowcase(false);
        return;
      }
      const nextDef = ACHIEVEMENT_DEFINITIONS.find((item) => item.rarity === SHOWCASE_ORDER[nextTierIdx]);
      if (!nextDef) {
        setPreviewShowcase(false);
        return;
      }
      const nextEntity = toPreviewEntity(nextDef.id);
      if (!nextEntity) return;
      setPreviewAchievement(nextEntity);
      setPreviewReplayKey((value) => value + 1);
    }, stepMs);
    return () => window.clearTimeout(timer);
  }, [previewOpen, previewShowcase, previewAchievement?.id, previewAchievement?.rarity, previewReplayKey, snapshot.preferences.reducedMotion]);

  const stepPreview = (delta: number) => {
    if (!previewAchievement) return;
    setPreviewShowcase(false);
    const idx = ACHIEVEMENT_DEFINITIONS.findIndex((item) => item.id === previewAchievement.id);
    const nextIdx = (idx + delta + ACHIEVEMENT_DEFINITIONS.length) % ACHIEVEMENT_DEFINITIONS.length;
    const nextEntity = toPreviewEntity(ACHIEVEMENT_DEFINITIONS[nextIdx].id);
    if (!nextEntity) return;
    setPreviewAchievement(nextEntity);
    setPreviewReplayKey((value) => value + 1);
  };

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
    if (!celebrationOpen || !activeUnlock || previewOpen) return;
    const holdMs = getAchievementHoldDuration(activeUnlock.rarity ?? "Common", snapshot.preferences.reducedMotion);
    const timer = window.setTimeout(() => closeAchievementCelebration(), holdMs);
    return () => window.clearTimeout(timer);
  }, [celebrationOpen, activeUnlock?.id, activeUnlock?.rarity, previewOpen, snapshot.preferences.reducedMotion]);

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

            <Link
              to="/goals#progression"
              className="ss-xp-capsule"
              aria-label={`Level ${xpLevel.level} ${xpLevel.rank.label}, ${xpLevel.totalXP} Study XP. View progression.`}
              title={`Level ${xpLevel.level} · ${xpLevel.rank.label} · ${xpLevel.totalXP.toLocaleString()} XP`}
            >
              <RankEmblem rankId={xpLevel.rank.id} accent={xpLevel.rank.accent} size={24} />
              <span className="ss-xp-capsule-body">
                <span className="ss-xp-capsule-row">
                  <strong className="wp-tabular">Lv {xpLevel.level}</strong>
                  <span className="ss-xp-capsule-xp wp-tabular">{xpLevel.totalXP.toLocaleString()} XP</span>
                </span>
                <span className="ss-xp-capsule-track" aria-hidden="true">
                  <span
                    className="ss-xp-capsule-fill"
                    style={{ width: `${Math.min(100, xpLevel.progressPercent)}%` }}
                  />
                </span>
              </span>
            </Link>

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

      <AchievementReveal
        achievement={previewOpen ? previewAchievement : activeUnlock}
        open={previewOpen || (celebrationOpen && Boolean(activeUnlock))}
        reducedMotion={snapshot.preferences.reducedMotion}
        soundEnabled={previewOpen ? previewSoundEnabled : snapshot.preferences.soundEffects}
        previewMode={previewOpen}
        showcaseActive={previewOpen && previewShowcase}
        replayKey={previewOpen ? previewReplayKey : 0}
        onClose={() => {
          if (previewOpen) {
            setPreviewShowcase(false);
            setPreviewOpen(false);
          } else {
            closeAchievementCelebration();
          }
        }}
        onExitComplete={() => {
          if (!previewOpen) finishAchievementCelebration();
        }}
        onPreviewPrev={() => stepPreview(-1)}
        onPreviewNext={() => stepPreview(1)}
        onPreviewReplay={() => {
          setPreviewShowcase(false);
          setPreviewReplayKey((value) => value + 1);
        }}
        onToggleShowcase={() => setPreviewShowcase((on) => !on)}
      />

      <XPNotifications
        toasts={xpToasts}
        levelUp={pendingLevelUp}
        xpLevel={xpLevel}
        reducedMotion={snapshot.preferences.reducedMotion}
        suppressLevelUpModal={previewOpen || (celebrationOpen && Boolean(activeUnlock))}
        onDismissToast={dismissXPToast}
        onDismissLevelUp={dismissLevelUp}
        onOpenProgression={() => navigate("/goals#progression")}
      />
    </div>
  );
}

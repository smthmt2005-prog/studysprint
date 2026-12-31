const routeLoaders = {
  "/space": () => import("@/pages/StudySpace/StudySpacePage"),
  "/recall": () => import("@/pages/Recall/RecallPage"),
  "/plan": () => import("@/pages/DailyPlan/DailyPlanPage"),
  "/tracker": () => import("@/pages/Tracker/TrackerPage"),
  "/log": () => import("@/pages/StudyLog/StudyLogPage"),
  "/goals": () => import("@/pages/Goals/GoalsPage"),
  "/insights": () => import("@/pages/Insights/InsightsPage"),
  "/focus": () => import("@/pages/Focus/FocusPage"),
  "/settings": () => import("@/pages/Settings/SettingsPage"),
} as const;

export type PrefetchableRoute = keyof typeof routeLoaders;

const prefetched = new Set<string>();

/** Shared loader reference so React.lazy and prefetching reuse the exact same chunk. */
export const PAGE_LOADERS = routeLoaders;

export function prefetchRoute(path: string): void {
  const basePath = path.startsWith("/subjects/") ? "/space" : path.split("#")[0];
  if (prefetched.has(basePath)) return;
  const loader = routeLoaders[basePath as PrefetchableRoute];
  if (!loader) return;
  prefetched.add(basePath);
  void loader().catch(() => {
    // Allow retry if a transient network error occurred during hover prefetch.
    prefetched.delete(basePath);
  });
}

/** Gently warms secondary route chunks after initial idle paint without competing with clicks. */
export function scheduleIdleRoutePrefetch(): () => void {
  if (typeof window === "undefined") return () => {};

  // Avoid warming every route on data-saving or very slow mobile connections.
  const connection = (navigator as Navigator & {
    connection?: { saveData?: boolean; effectiveType?: string };
  }).connection;
  if (
    connection?.saveData ||
    connection?.effectiveType === "slow-2g" ||
    connection?.effectiveType === "2g"
  ) {
    return () => {};
  }

  const routes = Object.keys(routeLoaders) as PrefetchableRoute[];
  let cancelled = false;
  let timerId: number | null = null;
  let idleId: number | null = null;

  const warmNext = (index: number) => {
    if (cancelled || index >= routes.length) return;
    prefetchRoute(routes[index]);
    timerId = window.setTimeout(() => warmNext(index + 1), 160);
  };

  const w = window as Window & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
    cancelIdleCallback?: (id: number) => void;
  };

  if (typeof w.requestIdleCallback === "function") {
    idleId = w.requestIdleCallback(() => warmNext(0), { timeout: 1400 });
  } else {
    timerId = window.setTimeout(() => warmNext(0), 900);
  }

  return () => {
    cancelled = true;
    if (timerId !== null) window.clearTimeout(timerId);
    if (idleId !== null && typeof w.cancelIdleCallback === "function") {
      w.cancelIdleCallback(idleId);
    }
  };
}

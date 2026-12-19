import { MotionConfig } from "framer-motion";
import { Suspense, lazy, memo, useEffect, useRef, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { AmbientPaperShader } from "@/components/AmbientPaperShader";
import { AppShell } from "@/components/AppShell";
import { BookLoader } from "@/components/BookLoader";
import { LiquidGlassEngine } from "@/components/LiquidGlassEngine";
import { ToastBanner } from "@/components/ToastBanner";
import { IntroScreen } from "@/components/IntroScreen";
import { WorkspaceProvider, useWorkspace } from "@/context/WorkspaceContext";
import { HomePage } from "@/pages/Home/HomePage";
import { PAGE_LOADERS, scheduleIdleRoutePrefetch } from "@/utils/routePrefetch";

const MemoLiquidGlassEngine = memo(LiquidGlassEngine);

const SessionModal = lazy(() =>
  import("@/components/SessionModal").then((m) => ({ default: m.SessionModal })),
);
const TaskModal = lazy(() =>
  import("@/components/TaskModal").then((m) => ({ default: m.TaskModal })),
);
const CommandModal = lazy(() =>
  import("@/components/CommandModal").then((m) => ({ default: m.CommandModal })),
);
const LiquidGlassTestHarness = lazy(() =>
  import("@/components/LiquidGlassTestHarness").then((m) => ({ default: m.LiquidGlassTestHarness })),
);
const PerfDiagnosticsHUD = lazy(() =>
  import("@/components/PerfDiagnosticsHUD").then((m) => ({ default: m.PerfDiagnosticsHUD })),
);

const DailyPlanPage = lazy(() =>
  PAGE_LOADERS["/plan"]().then((m) => ({ default: m.DailyPlanPage })),
);
const FocusPage = lazy(() =>
  PAGE_LOADERS["/focus"]().then((m) => ({ default: m.FocusPage })),
);
const GoalsPage = lazy(() =>
  PAGE_LOADERS["/goals"]().then((m) => ({ default: m.GoalsPage })),
);
const InsightsPage = lazy(() =>
  PAGE_LOADERS["/insights"]().then((m) => ({ default: m.InsightsPage })),
);
const RecallPage = lazy(() =>
  PAGE_LOADERS["/recall"]().then((m) => ({ default: m.RecallPage })),
);
const SettingsPage = lazy(() =>
  PAGE_LOADERS["/settings"]().then((m) => ({ default: m.SettingsPage })),
);
const StudyLogPage = lazy(() =>
  PAGE_LOADERS["/log"]().then((m) => ({ default: m.StudyLogPage })),
);
const StudySpacePage = lazy(() =>
  PAGE_LOADERS["/space"]().then((m) => ({ default: m.StudySpacePage })),
);
const TrackerPage = lazy(() =>
  PAGE_LOADERS["/tracker"]().then((m) => ({ default: m.TrackerPage })),
);

function StudySprintShell() {
  const { snapshot, sessionModalOpen, taskModalOpen, commandOpen } = useWorkspace();
  const { dark, reducedMotion, reducedTransparency } = snapshot.preferences;
  const { pathname } = useLocation();
  const prevPathRef = useRef(pathname);
  const [mountSession, setMountSession] = useState(sessionModalOpen);
  const [mountTask, setMountTask] = useState(taskModalOpen);
  const [mountCommand, setMountCommand] = useState(commandOpen);
  const [mountHarness] = useState(
    () =>
      typeof window !== "undefined" &&
      new URLSearchParams(window.location.search).get("glass-test") === "1",
  );
  const [mountPerfHud] = useState(
    () =>
      typeof window !== "undefined" &&
      new URLSearchParams(window.location.search).get("perf-test") === "1",
  );

  const [showIntro, setShowIntro] = useState(() => {
    if (typeof window === "undefined") return false;
    try {
      return window.localStorage.getItem("studysprint:intro-completed") !== "true";
    } catch {
      return true;
    }
  });

  if (sessionModalOpen && !mountSession) setMountSession(true);
  if (taskModalOpen && !mountTask) setMountTask(true);
  if (commandOpen && !mountCommand) setMountCommand(true);

  useEffect(() => scheduleIdleRoutePrefetch(), []);

  useEffect(() => {
    if (prevPathRef.current !== pathname) {
      prevPathRef.current = pathname;
      if (window.scrollY > 8) {
        window.scrollTo({ top: 0, behavior: "auto" });
      }
    }
  }, [pathname]);

  return (
    <MotionConfig reducedMotion={reducedMotion ? "always" : "user"}>
      <div
        className={`ss-app ${dark ? "ss-dark" : ""} ${
          reducedTransparency ? "ss-reduced-transparency" : ""
        } ${reducedMotion ? "ss-reduced-motion" : ""}`}
      >
        {showIntro ? (
          <IntroScreen
            soundEnabled={snapshot.preferences.soundEffects}
            onStartStudying={() => {
              try {
                window.localStorage.setItem("studysprint:intro-completed", "true");
              } catch {
                // The intro still dismisses when storage is unavailable.
              }
              setShowIntro(false);
            }}
          />
        ) : (
          <>
            <MemoLiquidGlassEngine disabled={reducedTransparency} />
            <AmbientPaperShader dark={dark} reducedMotion={reducedMotion} />
            <AppShell>
              <Suspense
                fallback={
                  <div className="wp-card ss-route-loader">
                    <BookLoader size="md" label="Loading view…" />
                  </div>
                }
              >
                <Routes>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/space" element={<StudySpacePage />} />
                  <Route path="/subjects/:subject" element={<StudySpacePage />} />
                  <Route path="/recall" element={<RecallPage />} />
                  <Route path="/plan" element={<DailyPlanPage />} />
                  <Route path="/tracker" element={<TrackerPage />} />
                  <Route path="/log" element={<StudyLogPage />} />
                  <Route path="/goals" element={<GoalsPage />} />
                  <Route path="/insights" element={<InsightsPage />} />
                  <Route path="/focus" element={<FocusPage />} />
                  <Route path="/settings" element={<SettingsPage />} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </Suspense>
            </AppShell>
            <Suspense fallback={null}>
              {mountSession && <SessionModal />}
              {mountTask && <TaskModal />}
              {mountCommand && <CommandModal />}
              {mountHarness && <LiquidGlassTestHarness />}
              {mountPerfHud && <PerfDiagnosticsHUD />}
            </Suspense>
            <ToastBanner />
          </>
        )}
      </div>
    </MotionConfig>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <WorkspaceProvider>
        <StudySprintShell />
      </WorkspaceProvider>
    </BrowserRouter>
  );
}

export default App;

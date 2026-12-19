import { motion, useReducedMotion } from "framer-motion";
import { Download, Trash2, Upload } from "@/components/AppleIcons";
import { useEffect, useRef, useState } from "react";
import { LoadingSlot, waitMinDuration } from "@/components/BookLoader";
import { PAGE_TRANSITION } from "@/components/MotionPrimitives";
import { useWorkspace } from "@/context/WorkspaceContext";

export function SettingsPage() {
  const { snapshot, updatePreferences, exportBackup, importBackup, clearSampleData } = useWorkspace();
  const { dark, reducedMotion, reducedTransparency, soundEffects, weeklyGoal, dailyGoal, dailySessionGoal, examDate } =
    snapshot.preferences;
  const prefersReduced = useReducedMotion();
  const skipDelay = Boolean(reducedMotion || prefersReduced);
  const [backupBusy, setBackupBusy] = useState<"import" | "export" | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const handleExportBackup = async () => {
    if (backupBusy) return;
    setBackupBusy("export");
    try {
      await waitMinDuration(650, skipDelay);
      if (mountedRef.current) {
        exportBackup();
      }
    } finally {
      if (mountedRef.current) setBackupBusy(null);
    }
  };

  const handleImportBackup = async (file: File) => {
    if (backupBusy) return;
    setBackupBusy("import");
    try {
      await Promise.all([importBackup(file), waitMinDuration(900, skipDelay)]);
    } finally {
      if (mountedRef.current) setBackupBusy(null);
    }
  };

  return (
    <motion.div
      className="wp-page"
      initial={reducedMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={PAGE_TRANSITION}
    >
      <div className="wp-page-head">
        <div>
          <div className="wp-kicker">Workspace preferences</div>
          <h1>Settings</h1>
          <p>Adjust appearance, accessibility, causal audio, goals, and local JSON backups.</p>
        </div>
      </div>

      <div className="wp-three-col">
        <section className="wp-card">
          <div className="wp-card-head">
            <div>
              <h2>Appearance &amp; Accessibility</h2>
              <p>Tune contrast, glass, audio, and motion</p>
            </div>
          </div>

          <div className="wp-list">
            <div className="wp-row">
              <div className="wp-row-text">
                <strong>Dark appearance</strong>
                <span>Warm midnight backdrop &amp; surfaces</span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={dark}
                className={`wp-btn ${dark ? "wp-btn-primary" : "wp-btn-secondary"}`}
                style={{ minHeight: 34, padding: "4px 12px" }}
                onClick={() => updatePreferences({ dark: !dark })}
              >
                {dark ? "On" : "Off"}
              </button>
            </div>

            <div className="wp-row">
              <div className="wp-row-text">
                <strong>Reduce motion</strong>
                <span>Pause shader motion &amp; transitions</span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={reducedMotion}
                className={`wp-btn ${reducedMotion ? "wp-btn-primary" : "wp-btn-secondary"}`}
                style={{ minHeight: 34, padding: "4px 12px" }}
                onClick={() => updatePreferences({ reducedMotion: !reducedMotion })}
              >
                {reducedMotion ? "On" : "Off"}
              </button>
            </div>

            <div className="wp-row">
              <div className="wp-row-text">
                <strong>Reduce transparency</strong>
                <span>Use solid ivory instead of Liquid Glass blur</span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={reducedTransparency}
                className={`wp-btn ${reducedTransparency ? "wp-btn-primary" : "wp-btn-secondary"}`}
                style={{ minHeight: 34, padding: "4px 12px" }}
                onClick={() => updatePreferences({ reducedTransparency: !reducedTransparency })}
              >
                {reducedTransparency ? "On" : "Off"}
              </button>
            </div>

            <div className="wp-row">
              <div className="wp-row-text">
                <strong>Completion chimes</strong>
                <span>Subtle audio feedback on saves &amp; focus end</span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={soundEffects}
                className={`wp-btn ${soundEffects ? "wp-btn-primary" : "wp-btn-secondary"}`}
                style={{ minHeight: 34, padding: "4px 12px" }}
                onClick={() => updatePreferences({ soundEffects: !soundEffects })}
              >
                {soundEffects ? "On" : "Off"}
              </button>
            </div>
          </div>
        </section>

        <section className="wp-card">
          <div className="wp-card-head">
            <div>
              <h2>Study targets</h2>
              <p>Updates dashboard goals &amp; alerts immediately</p>
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <label className="wp-field">
              Weekly goal (hours, rolling 7 days)
              <input
                className="wp-input wp-tabular"
                type="number"
                min={1}
                max={50}
                value={weeklyGoal}
                onChange={(e) =>
                  updatePreferences({
                    weeklyGoal: Math.max(1, Math.min(50, Math.round(Number(e.target.value) || 1))),
                  })
                }
              />
            </label>

            <label className="wp-field">
              Daily target (sessions)
              <input className="wp-input wp-tabular" type="number" min={1} max={20} step={1} value={dailySessionGoal}
                onChange={(event) => updatePreferences({ dailySessionGoal: Math.max(1, Math.min(20, Math.round(Number(event.target.value) || 1))) })}
              />
            </label>

            <label className="wp-field">
              Daily target (minutes)
              <input
                className="wp-input wp-tabular"
                type="number"
                min={15}
                max={360}
                step={15}
                value={dailyGoal}
                onChange={(e) =>
                  updatePreferences({
                    dailyGoal: Math.max(15, Math.min(360, Math.round(Number(e.target.value) || 15))),
                  })
                }
              />
            </label>

            <label className="wp-field">
              Exam target date
              <input
                className="wp-input wp-tabular"
                type="date"
                value={examDate}
                onChange={(e) => updatePreferences({ examDate: e.target.value })}
              />
            </label>
          </div>
        </section>

        <section className="wp-card">
          <div className="wp-card-head">
            <div>
              <h2>Local data &amp; backups</h2>
              <p>Stored exclusively in browser localStorage</p>
            </div>
          </div>

          <LoadingSlot
            loading={Boolean(backupBusy)}
            overlay
            size="sm"
            label={backupBusy === "import" ? "Importing backup…" : "Preparing backup…"}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <button
                type="button"
                className="wp-btn wp-btn-secondary"
                disabled={Boolean(backupBusy)}
                onClick={handleExportBackup}
              >
                <Download size={15} /> Export JSON backup
              </button>

              <label
                className="wp-btn wp-btn-secondary"
                aria-disabled={Boolean(backupBusy) || undefined}
                style={{ cursor: backupBusy ? "default" : "pointer" }}
              >
                <Upload size={15} /> Import JSON backup
                <input
                  type="file"
                  accept="application/json,.json"
                  disabled={Boolean(backupBusy)}
                  style={{ display: "none" }}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleImportBackup(file);
                    e.target.value = "";
                  }}
                />
              </label>

              {snapshot.showSample && (
                <button
                  type="button"
                  className="wp-btn wp-btn-ghost"
                  disabled={Boolean(backupBusy)}
                  onClick={clearSampleData}
                  style={{ color: "var(--wp-crimson)" }}
                >
                  <Trash2 size={15} /> Remove sample records
                </button>
              )}
            </div>
          </LoadingSlot>
        </section>
      </div>
    </motion.div>
  );
}

import { useEffect, useState } from "react";
import { getLiquidGlassDiagnostics } from "@/components/LiquidGlassEngine";

interface PerfSnapshot {
  refractionStatus: string;
  activeSurfaces: number;
  svgFilterCount: number;
  filterPrimitiveCount: number;
  asyncGenCount: number;
  workerGenCount: number;
  cacheHits: number;
  cacheMisses: number;
  cacheEntries: number;
  cacheBytesKb: number;
  lastGenTimeMs: number;
  avgGenTimeMs: number;
  inFlightJobs: number;
  staleJobsDiscarded: number;
  revokedBlobUrls: number;
  longTaskCount: number;
  longTaskTotalMs: number;
  fpsEstimate: number;
}

declare global {
  interface Window {
    __ssPerfDiag?: () => PerfSnapshot;
  }
}

/**
 * Dev/QA-only Liquid Glass Performance Diagnostics HUD.
 * Strictly unmounted during normal sessions; mounts only via `?perf-test=1`.
 */
export function PerfDiagnosticsHUD() {
  const [snap, setSnap] = useState<PerfSnapshot | null>(null);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    let longTaskCount = 0;
    let longTaskTotalMs = 0;
    let po: PerformanceObserver | null = null;

    if (typeof PerformanceObserver !== "undefined") {
      try {
        po = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            longTaskCount += 1;
            longTaskTotalMs += entry.duration;
          }
        });
        po.observe({ entryTypes: ["longtask"] });
      } catch {
        // Ignore if longtask entry type is unsupported
      }
    }

    let frames = 0;
    let fpsStart = performance.now();
    let fpsEstimate = 60;
    let raf = 0;

    const tickFps = (now: number) => {
      frames += 1;
      const elapsed = now - fpsStart;
      if (elapsed >= 500) {
        fpsEstimate = Math.round((frames * 1000) / elapsed);
        frames = 0;
        fpsStart = now;
      }
      raf = window.requestAnimationFrame(tickFps);
    };
    raf = window.requestAnimationFrame(tickFps);

    const buildSnapshot = (): PerfSnapshot => {
      const d = getLiquidGlassDiagnostics();
      const totalGenCount = d.syncGenCount + d.asyncGenCount;
      return {
        refractionStatus: d.refractionStatus,
        activeSurfaces: d.activeSurfaces,
        svgFilterCount: d.svgFilterCount,
        filterPrimitiveCount: d.filterPrimitiveCount,
        asyncGenCount: d.asyncGenCount,
        workerGenCount: d.workerGenCount,
        cacheHits: d.cacheHits,
        cacheMisses: d.cacheMisses,
        cacheEntries: d.cacheEntries,
        cacheBytesKb: Number((d.cacheBytes / 1024).toFixed(1)),
        lastGenTimeMs: d.lastGenTimeMs,
        avgGenTimeMs:
          totalGenCount > 0
            ? Number((d.totalGenTimeMs / totalGenCount).toFixed(2))
            : 0,
        inFlightJobs: d.inFlightJobs + d.inFlightEngineJobs,
        staleJobsDiscarded: d.staleJobsDiscarded,
        revokedBlobUrls: d.revokedBlobUrls,
        longTaskCount,
        longTaskTotalMs: Number(longTaskTotalMs.toFixed(1)),
        fpsEstimate,
      };
    };

    window.__ssPerfDiag = buildSnapshot;
    setSnap(buildSnapshot());

    const interval = window.setInterval(() => {
      setSnap(buildSnapshot());
    }, 450);

    return () => {
      window.clearInterval(interval);
      window.cancelAnimationFrame(raf);
      po?.disconnect();
      delete window.__ssPerfDiag;
    };
  }, []);

  if (!snap) return null;

  return (
    <aside
      aria-label="Liquid Glass performance diagnostics"
      data-glass-ignore="true"
      style={{
        position: "fixed",
        right: 12,
        bottom: 12,
        zIndex: 9999,
        fontFamily: "var(--wp-font-mono)",
        fontSize: "11px",
        lineHeight: 1.45,
        padding: collapsed ? "6px 10px" : "10px 12px",
        borderRadius: 12,
        background: "rgba(18, 22, 30, 0.88)",
        color: "#f4f6fb",
        border: "1px solid rgba(255, 255, 255, 0.18)",
        boxShadow: "0 10px 28px rgba(0, 0, 0, 0.32)",
        minWidth: collapsed ? undefined : 244,
        pointerEvents: "auto",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 10,
          marginBottom: collapsed ? 0 : 6,
          fontWeight: 700,
        }}
      >
        <span>GLASS DIAG · {snap.refractionStatus.toUpperCase()}</span>
        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          style={{
            background: "rgba(255,255,255,0.12)",
            color: "#fff",
            border: "none",
            borderRadius: 6,
            padding: "2px 6px",
            cursor: "pointer",
            fontSize: "10px",
          }}
        >
          {collapsed ? "Expand" : "Hide"}
        </button>
      </div>
      {!collapsed && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: "2px 12px" }}>
          <span>FPS / LongTasks:</span>
          <strong>
            {snap.fpsEstimate} fps · {snap.longTaskCount} ({snap.longTaskTotalMs}ms)
          </strong>
          <span>Surfaces / Filters:</span>
          <strong>
            {snap.activeSurfaces} / {snap.svgFilterCount} ({snap.filterPrimitiveCount} prims)
          </strong>
          <span>Worker / Async Maps:</span>
          <strong>
            {snap.workerGenCount} / {snap.asyncGenCount} ({snap.avgGenTimeMs}ms avg)
          </strong>
          <span>Cache (Hit / Miss):</span>
          <strong>
            {snap.cacheHits} / {snap.cacheMisses} ({snap.cacheEntries} · {snap.cacheBytesKb} KB)
          </strong>
          <span>Stale / Revoked Blobs:</span>
          <strong>
            {snap.staleJobsDiscarded} / {snap.revokedBlobUrls}
          </strong>
        </div>
      )}
    </aside>
  );
}

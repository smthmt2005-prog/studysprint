/**
 * StudySprint V5.2 — True Apple-Style Liquid Glass Optical Refraction Utilities
 *
 * Implements the rounded-rectangle Signed Distance Field (SDF) displacement map
 * generator, non-blocking off-thread Web Worker + OffscreenCanvas PNG encoder,
 * Blob-URL byte-budgeted LRU cache with reference-counted cleanup, and
 * Chromium SVG `backdrop-filter: url(#...)` feature detection.
 *
 * Architecture:
 *   - Tier A (Full Chrome & Overlays + Focal Lenses): `.ss-brand-slab`,
 *     `.wp-sidebar`, `.wp-topbar`, `.wp-mobile-bar`, `.wp-liquid-overlay`,
 *     `.wp-focus-ring-inner`, and `?glass-test=1` test lenses.
 *   - Tier B (Selective Focal Cards): `.wp-hero`, `.ss-squircle-card`,
 *     `.wp-flashcard-surface`, `.wp-card--focal`.
 *   - Tier C (Nested & Compact Interactive Controls): buttons, inputs,
 *     segmented controls, nav pills — zero per-element SVG `<filter>` nodes.
 *
 * Dispersion is strictly selective (`circle` lenses + `[data-glass-dispersion="true"]`)
 * so standard chrome/card/overlay surfaces execute as crisp single-pass
 * 2-primitive SVG displacement filters instead of 8-primitive RGB splits.
 */

export type GlassProfileName =
  | "chrome"
  | "card"
  | "overlay"
  | "circle"
  | "control"
  | "input";

export type RefractionSupportStatus =
  | "active"
  | "fallback"
  | "disabled"
  | "unsupported";

export interface GlassProfile {
  /** How far inward (in CSS px) from the rounded border the curved bezel bends light. */
  bezel: number;
  /** `<feDisplacementMap scale>` in CSS px. Max edge shift is `±scale * 0.5`. */
  scale: number;
  /** Subtle optical diffusion blur (CSS px) applied after refraction. */
  blurPx: number;
  /** Color saturation boost (%) applied to refracted backdrop pixels. */
  saturatePct: number;
  /** Fallback blur (CSS px) on non-Chromium browsers without SVG backdrop-filter refraction. */
  fallbackBlurPx: number;
  /** Chromatic dispersion ratio (0 = single-pass 2-primitive filter). */
  dispersion: number;
}

export const GLASS_PROFILES: Record<GlassProfileName, GlassProfile> = {
  // Tier A Chrome: Sidebar, sticky topbar, floating mobile bottom bar (single-pass crisp edge)
  chrome: {
    bezel: 26,
    scale: 54,
    blurPx: 2.5,
    saturatePct: 185,
    fallbackBlurPx: 14,
    dispersion: 0,
  },
  // Tier B Focal Cards: Hero slab, flashcard lens, SquircleCard (dispersion opt-in via data attr)
  card: {
    bezel: 26,
    scale: 56,
    blurPx: 2.5,
    saturatePct: 180,
    fallbackBlurPx: 12,
    dispersion: 0,
  },
  // Tier A Overlays: Modals, command palette, toasts, bottom drawer, menus (single-pass)
  overlay: {
    bezel: 28,
    scale: 58,
    blurPx: 5,
    saturatePct: 180,
    fallbackBlurPx: 18,
    dispersion: 0,
  },
  // Focal circular / crystal lenses (brand slab, Focus dial, optical harness circle)
  circle: {
    bezel: 32,
    scale: 66,
    blurPx: 2,
    saturatePct: 185,
    fallbackBlurPx: 14,
    dispersion: 0,
  },
  // Compact glass test pill & backward-compatible profile
  control: {
    bezel: 14,
    scale: 34,
    blurPx: 1.5,
    saturatePct: 175,
    fallbackBlurPx: 10,
    dispersion: 0,
  },
  // Recessed input profile (backward-compatible)
  input: {
    bezel: 12,
    scale: 24,
    blurPx: 2,
    saturatePct: 170,
    fallbackBlurPx: 10,
    dispersion: 0,
  },
};

export type CornerRadii = [number, number, number, number]; // [topLeft, topRight, bottomRight, bottomLeft]

/**
 * Signed distance to a rounded rectangle centered at (0, 0) with half-extents (bx, by)
 * and per-corner radii [topLeft, topRight, bottomRight, bottomLeft].
 * Negative inside, 0 on the boundary, positive outside.
 */
export function roundedRectSdf(
  px: number,
  py: number,
  bx: number,
  by: number,
  radii: CornerRadii,
): number {
  const [tl, tr, br, bl] = radii;
  const r = px >= 0 ? (py >= 0 ? br : tr) : py >= 0 ? bl : tl;
  const qx = Math.abs(px) - bx + r;
  const qy = Math.abs(py) - by + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

/**
 * Return the outward unit normal of the rounded-rectangle signed distance field.
 * This analytic gradient removes four additional SDF evaluations per bezel pixel.
 */
export function roundedRectSdfNormal(
  px: number, py: number, bx: number, by: number, radii: CornerRadii,
): [number, number] {
  const [tl, tr, br, bl] = radii;
  const radius = px >= 0 ? (py >= 0 ? br : tr) : py >= 0 ? bl : tl;
  const qx = Math.abs(px) - bx + radius;
  const qy = Math.abs(py) - by + radius;
  const sx = px < 0 ? -1 : 1;
  const sy = py < 0 ? -1 : 1;
  const outsideX = Math.max(qx, 0);
  const outsideY = Math.max(qy, 0);
  const outsideLength = Math.hypot(outsideX, outsideY);
  if (outsideLength > 1e-6) return [sx * outsideX / outsideLength, sy * outsideY / outsideLength];
  return qx > qy ? [sx, 0] : [0, sy];
}

/**
 * Clamp corner radii so adjacent corners never exceed the edge length (per CSS Backgrounds L3).
 */
export function clampCornerRadii(
  width: number,
  height: number,
  radius: number | CornerRadii,
): CornerRadii {
  const raw: CornerRadii = Array.isArray(radius)
    ? [radius[0], radius[1], radius[2], radius[3]]
    : [radius, radius, radius, radius];
  const safe: CornerRadii = [
    Math.max(0, raw[0]),
    Math.max(0, raw[1]),
    Math.max(0, raw[2]),
    Math.max(0, raw[3]),
  ];
  const top = safe[0] + safe[1];
  const bottom = safe[2] + safe[3];
  const left = safe[0] + safe[3];
  const right = safe[1] + safe[2];
  const factor = Math.min(
    1,
    top > 0 ? width / top : 1,
    bottom > 0 ? width / bottom : 1,
    left > 0 ? height / left : 1,
    right > 0 ? height / right : 1,
  );
  return [
    safe[0] * factor,
    safe[1] * factor,
    safe[2] * factor,
    safe[3] * factor,
  ];
}

const LUT_SIZE = 256;
const GLASS_IOR = 1.5; // Crown glass refractive index (air n=1.0 -> glass n=1.5)

function buildSnellSquircleLut(): Float32Array {
  const lut = new Float32Array(LUT_SIZE);
  const raw = new Float32Array(LUT_SIZE);
  const baseThickness = 0.65;
  let maxDisp = 1e-6;

  for (let i = 0; i < LUT_SIZE; i++) {
    const u = i / (LUT_SIZE - 1);
    if (u >= 1) {
      raw[i] = 0;
      continue;
    }
    const uSafe = Math.max(0.015, u);
    const q = 1 - uSafe;
    const h = Math.pow(Math.max(1e-6, 1 - q * q * q * q), 0.25);
    const slope = (q * q * q) / (h * h * h);
    const theta1 = Math.atan(slope);
    const sinTheta2 = Math.min(0.999, Math.sin(theta1) / GLASS_IOR);
    const theta2 = Math.asin(sinTheta2);
    const disp = (h + baseThickness) * Math.tan(theta1 - theta2);
    raw[i] = disp;
    if (disp > maxDisp) maxDisp = disp;
  }

  for (let i = 0; i < LUT_SIZE; i++) {
    lut[i] = raw[i] / maxDisp;
  }
  lut[0] = 1;
  lut[LUT_SIZE - 1] = 0;
  return lut;
}

const SNELL_SQUIRCLE_LUT = buildSnellSquircleLut();

/**
 * Sample the normalized Snell convex-squircle refraction strength for `t = inset / bezel`
 * (where `t = 0` is the outer rim and `t = 1` is the flat interior).
 */
export function sampleBezelStrength(insetRatio: number): number {
  if (insetRatio <= 0) return 1;
  if (insetRatio >= 1) return 0;
  const pos = insetRatio * (LUT_SIZE - 1);
  const idx = Math.floor(pos);
  const frac = pos - idx;
  return SNELL_SQUIRCLE_LUT[idx] * (1 - frac) + SNELL_SQUIRCLE_LUT[idx + 1] * frac;
}

/**
 * Fill an RGBA Uint8ClampedArray with the SDF-based displacement vector field.
 * Pure computation (no DOM dependency) so it runs in both Node tests and Web Workers.
 */
export function fillDisplacementPixels(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  radius: number | CornerRadii,
  bezel: number,
): void {
  const safeW = Math.max(1, Math.round(width));
  const safeH = Math.max(1, Math.round(height));
  const halfW = safeW / 2;
  const halfH = safeH / 2;
  const radii = clampCornerRadii(safeW, safeH, radius);
  const safeBezel = Math.max(1, Math.min(bezel, Math.min(safeW, safeH) * 0.48));

  for (let y = 0; y < safeH; y++) {
    const py = y + 0.5 - halfH;
    for (let x = 0; x < safeW; x++) {
      const px = x + 0.5 - halfW;
      const dist = roundedRectSdf(px, py, halfW, halfH, radii);
      const inset = -dist;

      let dx = 0;
      let dy = 0;

      if (inset < safeBezel) {
        const [nx, ny] = roundedRectSdfNormal(px, py, halfW, halfH, radii);
        const strength = inset <= 0 ? 1 : sampleBezelStrength(inset / safeBezel);
        dx = -nx * strength;
        dy = -ny * strength;
      }

      const i = (y * safeW + x) * 4;
      data[i] = Math.round(128 + dx * 127);
      data[i + 1] = Math.round(128 + dy * 127);
      data[i + 2] = 128;
      data[i + 3] = 255;
    }
  }
}

const MAX_MAP_DIMENSION = 480;
const MAX_MAP_PIXELS = 68_000;
const MAX_SYNC_CACHE_ENTRIES = 64;
const MAX_BLOB_CACHE_ENTRIES = 120;
const MAX_BLOB_CACHE_BYTES = 6 * 1024 * 1024; // 6 MB byte budget

const syncMapCache = new Map<string, string>();
let sharedCanvas: HTMLCanvasElement | null = null;
let sharedCtx: CanvasRenderingContext2D | null = null;

function getSharedContext(): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} | null {
  if (typeof document === "undefined") return null;
  if (!sharedCanvas) {
    sharedCanvas = document.createElement("canvas");
    sharedCtx = sharedCanvas.getContext("2d", { willReadFrequently: false });
  }
  if (!sharedCtx) return null;
  return { canvas: sharedCanvas, ctx: sharedCtx };
}

interface NormalizedMapSpec {
  key: string;
  mapW: number;
  mapH: number;
  scaledRadii: CornerRadii;
  scaledBezel: number;
}

function computeNormalizedMapSpec(
  width: number,
  height: number,
  radius: number | CornerRadii,
  bezel: number,
): NormalizedMapSpec {
  const safeW = Math.max(8, Math.ceil(width));
  const safeH = Math.max(8, Math.ceil(height));
  const clampedRadii = clampCornerRadii(safeW, safeH, radius);
  const safeBezel = Math.max(2, Math.min(Math.round(bezel), Math.min(safeW, safeH) * 0.48));

  // Cache identity matches the exact geometry rasterized below.
  const key = `${safeW}x${safeH}|${clampedRadii.join(",")}|${safeBezel}`;

  const dimScale = MAX_MAP_DIMENSION / Math.max(safeW, safeH);
  const areaScale = Math.sqrt(MAX_MAP_PIXELS / (safeW * safeH));
  const downscale = Math.min(1, dimScale, areaScale);
  const mapW = Math.max(16, Math.round(safeW * downscale));
  const mapH = Math.max(16, Math.round(safeH * downscale));
  const avgScale = (mapW / safeW + mapH / safeH) * 0.5;

  return {
    key,
    mapW,
    mapH,
    scaledRadii: [
      clampedRadii[0] * avgScale,
      clampedRadii[1] * avgScale,
      clampedRadii[2] * avgScale,
      clampedRadii[3] * avgScale,
    ],
    scaledBezel: safeBezel * avgScale,
  };
}

export interface DisplacementMapStats {
  cacheEntries: number;
  cacheBytes: number;
  activeBlobUrls: number;
  cacheHits: number;
  cacheMisses: number;
  syncGenCount: number;
  asyncGenCount: number;
  workerGenCount: number;
  totalGenTimeMs: number;
  lastGenTimeMs: number;
  inFlightJobs: number;
  revokedBlobUrls: number;
}

const statsState = {
  cacheHits: 0,
  cacheMisses: 0,
  syncGenCount: 0,
  asyncGenCount: 0,
  workerGenCount: 0,
  totalGenTimeMs: 0,
  lastGenTimeMs: 0,
  revokedBlobUrls: 0,
};

export interface DisplacementMapEntry {
  key: string;
  url: string;
  isBlobUrl: boolean;
  byteSize: number;
  width: number;
  height: number;
  refCount: number;
  evicted: boolean;
}

const blobCache = new Map<string, DisplacementMapEntry>();
const entriesByUrl = new Map<string, DisplacementMapEntry>();
const inflightMapJobs = new Map<string, Promise<DisplacementMapEntry | null>>();
let blobCacheBytes = 0;

function revokeEntryIfUnused(entry: DisplacementMapEntry) {
  if (entry.refCount > 0 || !entry.evicted) return;
  entriesByUrl.delete(entry.url);
  if (entry.isBlobUrl && typeof URL !== "undefined" && typeof URL.revokeObjectURL === "function") {
    URL.revokeObjectURL(entry.url);
    statsState.revokedBlobUrls += 1;
  }
}

function insertBlobCacheEntry(entry: DisplacementMapEntry) {
  const existing = blobCache.get(entry.key);
  if (existing) {
    blobCache.delete(entry.key);
    blobCacheBytes = Math.max(0, blobCacheBytes - existing.byteSize);
    existing.evicted = true;
    revokeEntryIfUnused(existing);
  }
  blobCache.set(entry.key, entry);
  entriesByUrl.set(entry.url, entry);
  blobCacheBytes += entry.byteSize;

  while (
    blobCache.size > MAX_BLOB_CACHE_ENTRIES ||
    (blobCacheBytes > MAX_BLOB_CACHE_BYTES && blobCache.size > 1)
  ) {
    const oldestKey = blobCache.keys().next().value;
    if (oldestKey === undefined) break;
    const oldest = blobCache.get(oldestKey);
    blobCache.delete(oldestKey);
    if (oldest) {
      blobCacheBytes = Math.max(0, blobCacheBytes - oldest.byteSize);
      oldest.evicted = true;
      revokeEntryIfUnused(oldest);
    }
  }
}

export function acquireMapRef(url: string): void {
  const entry = entriesByUrl.get(url);
  if (entry) {
    entry.refCount += 1;
  }
}

export function releaseMapRef(url: string | null | undefined): void {
  if (!url) return;
  const entry = entriesByUrl.get(url);
  if (!entry) return;
  entry.refCount = Math.max(0, entry.refCount - 1);
  revokeEntryIfUnused(entry);
}

export function getDisplacementMapStats(): DisplacementMapStats {
  return {
    cacheEntries: blobCache.size,
    cacheBytes: blobCacheBytes,
    activeBlobUrls: entriesByUrl.size,
    cacheHits: statsState.cacheHits,
    cacheMisses: statsState.cacheMisses,
    syncGenCount: statsState.syncGenCount,
    asyncGenCount: statsState.asyncGenCount,
    workerGenCount: statsState.workerGenCount,
    totalGenTimeMs: Number(statsState.totalGenTimeMs.toFixed(2)),
    lastGenTimeMs: Number(statsState.lastGenTimeMs.toFixed(2)),
    inFlightJobs: inflightMapJobs.size,
    revokedBlobUrls: statsState.revokedBlobUrls,
  };
}

export function resetDisplacementMapCache(): void {
  for (const entry of blobCache.values()) {
    entry.evicted = true;
    revokeEntryIfUnused(entry);
  }
  blobCache.clear();
  blobCacheBytes = 0;
  syncMapCache.clear();
  statsState.cacheHits = 0;
  statsState.cacheMisses = 0;
  statsState.syncGenCount = 0;
  statsState.asyncGenCount = 0;
  statsState.workerGenCount = 0;
  statsState.totalGenTimeMs = 0;
  statsState.lastGenTimeMs = 0;
  statsState.revokedBlobUrls = 0;
}

/**
 * Synchronous PNG displacement map generator (used for baseline seed `#glass-refraction`
 * and Node optical unit tests). Normal UI elements use `requestDisplacementMapAsync()`.
 */
export function makeDisplacementMap(
  width: number,
  height: number,
  radius: number | CornerRadii,
  bezel: number,
): string {
  const spec = computeNormalizedMapSpec(width, height, radius, bezel);
  const cached = syncMapCache.get(spec.key);
  if (cached) {
    syncMapCache.delete(spec.key);
    syncMapCache.set(spec.key, cached);
    statsState.cacheHits += 1;
    return cached;
  }

  const surface = getSharedContext();
  if (!surface) return "";

  const t0 = typeof performance !== "undefined" ? performance.now() : Date.now();
  const { canvas, ctx } = surface;
  canvas.width = spec.mapW;
  canvas.height = spec.mapH;
  const img = ctx.createImageData(spec.mapW, spec.mapH);
  fillDisplacementPixels(
    img.data,
    spec.mapW,
    spec.mapH,
    spec.scaledRadii,
    spec.scaledBezel,
  );
  ctx.putImageData(img, 0, 0);

  const dataUrl = canvas.toDataURL("image/png");
  const dt = (typeof performance !== "undefined" ? performance.now() : Date.now()) - t0;
  statsState.syncGenCount += 1;
  statsState.cacheMisses += 1;
  statsState.totalGenTimeMs += dt;
  statsState.lastGenTimeMs = dt;

  syncMapCache.set(spec.key, dataUrl);
  if (syncMapCache.size > MAX_SYNC_CACHE_ENTRIES) {
    const oldest = syncMapCache.keys().next().value;
    if (oldest !== undefined) syncMapCache.delete(oldest);
  }
  return dataUrl;
}

// Self-contained Worker script that computes Snell SDF displacement pixels and encodes a PNG Blob on OffscreenCanvas.
const WORKER_SCRIPT = `
const LUT_SIZE = 256;
const GLASS_IOR = 1.5;
const LUT = (() => {
  const lut = new Float32Array(LUT_SIZE);
  const raw = new Float32Array(LUT_SIZE);
  const baseThickness = 0.65;
  let maxDisp = 1e-6;
  for (let i = 0; i < LUT_SIZE; i++) {
    const u = i / (LUT_SIZE - 1);
    if (u >= 1) { raw[i] = 0; continue; }
    const uSafe = Math.max(0.015, u);
    const q = 1 - uSafe;
    const h = Math.pow(Math.max(1e-6, 1 - q * q * q * q), 0.25);
    const slope = (q * q * q) / (h * h * h);
    const theta1 = Math.atan(slope);
    const theta2 = Math.asin(Math.min(0.999, Math.sin(theta1) / GLASS_IOR));
    const disp = (h + baseThickness) * Math.tan(theta1 - theta2);
    raw[i] = disp;
    if (disp > maxDisp) maxDisp = disp;
  }
  for (let i = 0; i < LUT_SIZE; i++) lut[i] = raw[i] / maxDisp;
  lut[0] = 1;
  lut[LUT_SIZE - 1] = 0;
  return lut;
})();

function sampleBezelStrength(t) {
  if (t <= 0) return 1;
  if (t >= 1) return 0;
  const pos = t * (LUT_SIZE - 1);
  const idx = Math.floor(pos);
  const frac = pos - idx;
  return LUT[idx] * (1 - frac) + LUT[idx + 1] * frac;
}

function clampCornerRadii(w, h, r) {
  const s0 = Math.max(0, r[0]), s1 = Math.max(0, r[1]), s2 = Math.max(0, r[2]), s3 = Math.max(0, r[3]);
  const top = s0 + s1, bottom = s2 + s3, left = s0 + s3, right = s1 + s2;
  const f = Math.min(1, top > 0 ? w / top : 1, bottom > 0 ? w / bottom : 1, left > 0 ? h / left : 1, right > 0 ? h / right : 1);
  return [s0 * f, s1 * f, s2 * f, s3 * f];
}

function roundedRectSdf(px, py, bx, by, radii) {
  const r = px >= 0 ? (py >= 0 ? radii[2] : radii[1]) : (py >= 0 ? radii[3] : radii[0]);
  const qx = Math.abs(px) - bx + r;
  const qy = Math.abs(py) - by + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

function roundedRectSdfNormal(px, py, bx, by, radii) {
  const r = px >= 0 ? (py >= 0 ? radii[2] : radii[1]) : (py >= 0 ? radii[3] : radii[0]);
  const qx = Math.abs(px) - bx + r;
  const qy = Math.abs(py) - by + r;
  const sx = px < 0 ? -1 : 1, sy = py < 0 ? -1 : 1;
  const outsideX = Math.max(qx, 0), outsideY = Math.max(qy, 0);
  const outsideLength = Math.hypot(outsideX, outsideY);
  if (outsideLength > 1e-6) return [sx * outsideX / outsideLength, sy * outsideY / outsideLength];
  return qx > qy ? [sx, 0] : [0, sy];
}

let offscreen = null;
let ctx = null;

self.onmessage = async (ev) => {
  const { id, mapW, mapH, scaledRadii, scaledBezel } = ev.data;
  try {
    if (!offscreen) {
      offscreen = new OffscreenCanvas(mapW, mapH);
      ctx = offscreen.getContext("2d", { willReadFrequently: false });
    } else {
      offscreen.width = mapW;
      offscreen.height = mapH;
    }
    if (!ctx) throw new Error("No 2D context in OffscreenCanvas");

    const img = ctx.createImageData(mapW, mapH);
    const data = img.data;
    const halfW = mapW / 2;
    const halfH = mapH / 2;
    const radii = clampCornerRadii(mapW, mapH, scaledRadii);
    const safeBezel = Math.max(1, Math.min(scaledBezel, Math.min(mapW, mapH) * 0.48));

    for (let y = 0; y < mapH; y++) {
      const py = y + 0.5 - halfH;
      for (let x = 0; x < mapW; x++) {
        const px = x + 0.5 - halfW;
        const inset = -roundedRectSdf(px, py, halfW, halfH, radii);
        let dx = 0, dy = 0;
        if (inset < safeBezel) {
          const [nx, ny] = roundedRectSdfNormal(px, py, halfW, halfH, radii);
          const strength = inset <= 0 ? 1 : sampleBezelStrength(inset / safeBezel);
          dx = -nx * strength;
          dy = -ny * strength;
        }
        const i = (y * mapW + x) * 4;
        data[i] = Math.round(128 + dx * 127);
        data[i + 1] = Math.round(128 + dy * 127);
        data[i + 2] = 128;
        data[i + 3] = 255;
      }
    }

    ctx.putImageData(img, 0, 0);
    const blob = await offscreen.convertToBlob({ type: "image/png" });
    self.postMessage({ id, ok: true, blob });
  } catch (err) {
    self.postMessage({ id, ok: false, error: String(err) });
  }
};
`;

let mapWorker: Worker | null = null;
let workerDisabled = false;
let workerJobSeq = 0;
const workerCallbacks = new Map<
  number,
  { resolve: (blob: Blob | null) => void; startedAt: number }
>();

function getMapWorker(): Worker | null {
  if (workerDisabled || typeof window === "undefined") return null;
  if (mapWorker) return mapWorker;
  if (
    typeof Worker === "undefined" ||
    typeof OffscreenCanvas === "undefined" ||
    typeof URL === "undefined" ||
    typeof URL.createObjectURL !== "function"
  ) {
    workerDisabled = true;
    return null;
  }
  try {
    const scriptBlob = new Blob([WORKER_SCRIPT], { type: "text/javascript" });
    const scriptUrl = URL.createObjectURL(scriptBlob);
    const worker = new Worker(scriptUrl);
    URL.revokeObjectURL(scriptUrl);

    worker.onmessage = (ev: MessageEvent<{ id: number; ok: boolean; blob?: Blob }>) => {
      const pending = workerCallbacks.get(ev.data.id);
      if (!pending) return;
      workerCallbacks.delete(ev.data.id);
      const dt = performance.now() - pending.startedAt;
      statsState.totalGenTimeMs += dt;
      statsState.lastGenTimeMs = dt;
      statsState.workerGenCount += 1;
      pending.resolve(ev.data.ok && ev.data.blob ? ev.data.blob : null);
    };
    worker.onerror = () => {
      workerDisabled = true;
      for (const [, cb] of workerCallbacks) {
        cb.resolve(null);
      }
      workerCallbacks.clear();
      worker.terminate();
      mapWorker = null;
    };
    mapWorker = worker;
    return mapWorker;
  } catch {
    workerDisabled = true;
    return null;
  }
}

function encodeViaWorker(spec: NormalizedMapSpec): Promise<Blob | null> {
  const worker = getMapWorker();
  if (!worker) return Promise.resolve(null);
  return new Promise((resolve) => {
    const id = ++workerJobSeq;
    workerCallbacks.set(id, { resolve, startedAt: performance.now() });
    worker.postMessage({
      id,
      mapW: spec.mapW,
      mapH: spec.mapH,
      scaledRadii: spec.scaledRadii,
      scaledBezel: spec.scaledBezel,
    });
  });
}

function encodeViaMainCanvasBlob(spec: NormalizedMapSpec): Promise<{
  url: string;
  isBlobUrl: boolean;
  byteSize: number;
} | null> {
  return new Promise((resolve) => {
    const run = () => {
      const surface = getSharedContext();
      if (!surface) {
        resolve(null);
        return;
      }
      const t0 = performance.now();
      const { canvas, ctx } = surface;
      canvas.width = spec.mapW;
      canvas.height = spec.mapH;
      const img = ctx.createImageData(spec.mapW, spec.mapH);
      fillDisplacementPixels(
        img.data,
        spec.mapW,
        spec.mapH,
        spec.scaledRadii,
        spec.scaledBezel,
      );
      ctx.putImageData(img, 0, 0);

      if (
        typeof canvas.toBlob === "function" &&
        typeof URL !== "undefined" &&
        typeof URL.createObjectURL === "function"
      ) {
        canvas.toBlob((blob) => {
          const dt = performance.now() - t0;
          statsState.totalGenTimeMs += dt;
          statsState.lastGenTimeMs = dt;
          if (!blob) {
            resolve(null);
            return;
          }
          resolve({
            url: URL.createObjectURL(blob),
            isBlobUrl: true,
            byteSize: blob.size,
          });
        }, "image/png");
      } else {
        const dataUrl = canvas.toDataURL("image/png");
        const dt = performance.now() - t0;
        statsState.totalGenTimeMs += dt;
        statsState.lastGenTimeMs = dt;
        resolve({
          url: dataUrl,
          isBlobUrl: false,
          byteSize: dataUrl.length,
        });
      }
    };

    if (typeof window !== "undefined") {
      window.setTimeout(run, 0);
    } else {
      run();
    }
  });
}

/**
 * Non-blocking displacement map request:
 * 1) Checks the byte-budgeted Blob-URL LRU cache.
 * 2) Deduplicates concurrent in-flight jobs for identical quantized geometry.
 * 3) Computes & PNG-encodes off-thread in a dedicated Web Worker (`OffscreenCanvas.convertToBlob`),
 *    falling back cleanly to scheduled `canvas.toBlob()` when Workers/OffscreenCanvas are absent.
 */
export function requestDisplacementMapAsync(
  width: number,
  height: number,
  radius: number | CornerRadii,
  bezel: number,
): Promise<DisplacementMapEntry | null> {
  const spec = computeNormalizedMapSpec(width, height, radius, bezel);

  const cached = blobCache.get(spec.key);
  if (cached) {
    // Refresh LRU order
    blobCache.delete(spec.key);
    blobCache.set(spec.key, cached);
    statsState.cacheHits += 1;
    return Promise.resolve(cached);
  }

  const inflight = inflightMapJobs.get(spec.key);
  if (inflight) {
    statsState.cacheHits += 1;
    return inflight;
  }

  statsState.cacheMisses += 1;

  const job = (async (): Promise<DisplacementMapEntry | null> => {
    statsState.asyncGenCount += 1;
    const workerBlob = await encodeViaWorker(spec);
    let url = "";
    let isBlobUrl = false;
    let byteSize = 0;

    if (
      workerBlob &&
      typeof URL !== "undefined" &&
      typeof URL.createObjectURL === "function"
    ) {
      url = URL.createObjectURL(workerBlob);
      isBlobUrl = true;
      byteSize = workerBlob.size;
    } else {
      const fallback = await encodeViaMainCanvasBlob(spec);
      if (!fallback) return null;
      url = fallback.url;
      isBlobUrl = fallback.isBlobUrl;
      byteSize = fallback.byteSize;
    }

    const entry: DisplacementMapEntry = {
      key: spec.key,
      url,
      isBlobUrl,
      byteSize,
      width: spec.mapW,
      height: spec.mapH,
      refCount: 0,
      evicted: false,
    };
    insertBlobCacheEntry(entry);
    return entry;
  })().finally(() => {
    inflightMapJobs.delete(spec.key);
  });

  inflightMapJobs.set(spec.key, job);
  return job;
}

export interface BrowserInfoLike {
  brands?: ReadonlyArray<{ brand: string; version?: string }>;
  userAgent?: string;
  platform?: string;
  maxTouchPoints?: number;
  cssSupportsBackdropUrl?: boolean;
}

/**
 * Pure helper to determine whether the browser engine genuinely executes
 * `backdrop-filter: url(#...)` containing `<feImage>` + `<feDisplacementMap>`.
 */
export function evaluateSvgBackdropSupport(info: BrowserInfoLike): boolean {
  if (info.cssSupportsBackdropUrl === false) return false;

  const ua = info.userAgent ?? "";
  const isIOS =
    /iPhone|iPad|iPod|CriOS|FxiOS|EdgiOS/i.test(ua) ||
    (info.platform === "MacIntel" && (info.maxTouchPoints ?? 0) > 1);
  if (isIOS) return false;

  if (/Firefox|Gecko\/\d/i.test(ua) && !/Chrome|Chromium|Edg/i.test(ua)) {
    return false;
  }

  if (Array.isArray(info.brands) && info.brands.length > 0) {
    const isBlink = info.brands.some((b) =>
      /Chromium|Google Chrome|Microsoft Edge|Opera|Brave/i.test(b.brand),
    );
    if (isBlink) return true;
  }

  return /(Chrome|Chromium|Edg|OPR)\/\d+/i.test(ua);
}

let cachedSupport: boolean | null = null;

export function supportsSvgBackdropRefraction(): boolean {
  if (cachedSupport !== null) return cachedSupport;
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return false;
  }

  const nav = navigator as Navigator & {
    userAgentData?: { brands?: ReadonlyArray<{ brand: string; version?: string }> };
  };
  const cssSupports =
    typeof CSS !== "undefined" && typeof CSS.supports === "function"
      ? CSS.supports("backdrop-filter", "url(#glass-refraction)")
      : true;

  const svgPrimitivesAvailable =
    typeof SVGFEImageElement !== "undefined" &&
    typeof SVGFEDisplacementMapElement !== "undefined";

  cachedSupport =
    svgPrimitivesAvailable &&
    evaluateSvgBackdropSupport({
      brands: nav.userAgentData?.brands,
      userAgent: navigator.userAgent,
      platform: navigator.platform,
      maxTouchPoints: navigator.maxTouchPoints,
      cssSupportsBackdropUrl: cssSupports,
    });
  return cachedSupport;
}

export function getRefractionSupportStatus(disabled: boolean): RefractionSupportStatus {
  if (disabled) return "disabled";
  if (typeof window === "undefined") return "unsupported";
  if (supportsSvgBackdropRefraction()) return "active";
  if (
    typeof CSS !== "undefined" &&
    typeof CSS.supports === "function" &&
    (CSS.supports("backdrop-filter", "blur(8px)") ||
      CSS.supports("-webkit-backdrop-filter", "blur(8px)"))
  ) {
    return "fallback";
  }
  return "unsupported";
}

/**
 * Resolve which optical glass profile applies to a given DOM element.
 */
export function resolveGlassProfile(el: HTMLElement): GlassProfileName {
  const explicit = el.dataset.glassProfile as GlassProfileName | undefined;
  if (explicit && explicit in GLASS_PROFILES) return explicit;

  const cl = el.classList;
  if (cl.contains("wp-focus-ring-inner")) return "circle";
  if (
    cl.contains("wp-liquid-overlay") ||
    cl.contains("wp-modal") ||
    cl.contains("wp-command-modal") ||
    cl.contains("wp-mobile-drawer") ||
    cl.contains("wp-toast") ||
    cl.contains("wp-dropdown-menu")
  ) {
    return "overlay";
  }
  if (
    cl.contains("wp-liquid-glass") ||
    cl.contains("wp-sidebar") ||
    cl.contains("wp-topbar") ||
    cl.contains("wp-mobile-bar")
  ) {
    return "chrome";
  }
  if (
    cl.contains("wp-card") ||
    cl.contains("wp-hero") ||
    cl.contains("ss-squircle-card") ||
    cl.contains("wp-sample-strip") ||
    cl.contains("wp-flashcard-surface")
  ) {
    return "card";
  }
  if (
    cl.contains("wp-btn") ||
    cl.contains("wp-icon-btn") ||
    cl.contains("wp-live-timer-chip") ||
    cl.contains("wp-seg-thumb") ||
    cl.contains("wp-nav-pill")
  ) {
    return "control";
  }
  return "input";
}

/**
 * Resolve selective chromatic dispersion ratio for an element.
 * Keeps Tier A/B single-pass (dispersion = 0) except signature optical lenses
 * (`circle` profile and elements explicitly marked `data-glass-dispersion="true"`).
 */
export function resolveGlassDispersion(
  el: HTMLElement,
  profileName: GlassProfileName,
  isNested: boolean,
): number {
  if (isNested) return 0;
  if (el.dataset.glassDispersion === "true") {
    return Math.max(GLASS_PROFILES[profileName].dispersion, 0.048);
  }
  if (el.dataset.glassDispersion === "false") {
    return 0;
  }
  return GLASS_PROFILES[profileName].dispersion;
}

/**
 * Tier A + Tier B designated Liquid Glass SVG-refracting surfaces.
 * Tier C controls (buttons, inputs, segmented switches, nav pills, KPI tiles,
 * generic content cards) rely on crisp frosted CSS glass + edge lighting without
 * generating redundant SVG `<filter>` nodes.
 */
export const LIQUID_GLASS_SELECTOR = [
  ".glass-base",
  ".wp-liquid-glass",
  ".wp-liquid-overlay",
  ".wp-hero",
  ".wp-card",
  ".wp-sample-strip",
  ".ss-squircle-card",
  ".wp-flashcard-surface",
  ".wp-focus-ring-inner",
  ".wp-card--focal",
].join(", ");

/**
 * Elements that should attach SVG refraction immediately regardless of scroll position
 * (fixed/sticky chrome, overlays, active circular lenses, and optical harness cards).
 */
export const LIQUID_GLASS_EAGER_SELECTOR = [
  ".ss-brand-slab",
  ".wp-liquid-glass",
  ".wp-liquid-overlay",
  ".wp-focus-ring-inner",
  ".ss-glass-harness-card",
  ".ss-glass-harness-circle",
  ".ss-glass-harness-pill",
  '[data-glass-eager="true"]',
].join(", ");

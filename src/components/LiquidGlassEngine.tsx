import { useEffect, useRef, useState } from "react";
import {
  acquireMapRef,
  getDisplacementMapStats,
  getRefractionSupportStatus,
  GLASS_PROFILES,
  LIQUID_GLASS_EAGER_SELECTOR,
  LIQUID_GLASS_SELECTOR,
  releaseMapRef,
  requestDisplacementMapAsync,
  resolveGlassDispersion,
  resolveGlassProfile,
  supportsSvgBackdropRefraction,
  type CornerRadii,
  type GlassProfileName,
  type RefractionSupportStatus,
} from "@/utils/liquidGlass";

const SVG_NS = "http://www.w3.org/2000/svg";
const XLINK_NS = "http://www.w3.org/1999/xlink";
const RESIZE_DEBOUNCE_MS = 85;

interface FilterRecord {
  id: string;
  node: SVGFilterElement;
  mapUrl: string;
  refCount: number;
  primitiveCount: number;
}

interface ElementBinding {
  filterKey: string | null;
  filterId: string | null;
  width: number;
  height: number;
  radiiKey: string;
  profileName: string;
  dispersion: number;
  jobToken: number;
  externalClassSig: string;
}

interface EngineRuntimeStats {
  refractionStatus: RefractionSupportStatus;
  staleJobsDiscarded: number;
  inFlightEngineJobs: number;
  activeSurfaces: number;
  svgFilterCount: number;
  filterPrimitiveCount: number;
  mutationsProcessed: number;
  mutationsIgnoredSelf: number;
}

const runtimeStats: EngineRuntimeStats = {
  refractionStatus: "fallback",
  staleJobsDiscarded: 0,
  inFlightEngineJobs: 0,
  activeSurfaces: 0,
  svgFilterCount: 1,
  filterPrimitiveCount: 2,
  mutationsProcessed: 0,
  mutationsIgnoredSelf: 0,
};

export function getLiquidGlassDiagnostics() {
  const mapStats = getDisplacementMapStats();
  return {
    ...runtimeStats,
    ...mapStats,
  };
}

function getExternalClassSig(el: HTMLElement): string {
  const tokens: string[] = [];
  el.classList.forEach((cls) => {
    if (cls !== "glass-base" && cls !== "is-refracting") {
      tokens.push(cls);
    }
  });
  return tokens.join(" ");
}

function parseRadiusPx(raw: string, refSize: number): number {
  if (!raw) return 0;
  const first = raw.split(" ")[0];
  if (first.endsWith("%")) {
    return (parseFloat(first) / 100) * refSize;
  }
  const n = parseFloat(first);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function readCornerRadii(el: HTMLElement, width: number, height: number): CornerRadii {
  const style = window.getComputedStyle(el);
  const ref = Math.min(width, height);
  return [
    parseRadiusPx(style.borderTopLeftRadius, ref),
    parseRadiusPx(style.borderTopRightRadius, ref),
    parseRadiusPx(style.borderBottomRightRadius, ref),
    parseRadiusPx(style.borderBottomLeftRadius, ref),
  ];
}

function readBorderBox(el: HTMLElement): { width: number; height: number } {
  const ow = el.offsetWidth;
  const oh = el.offsetHeight;
  if (ow > 0 && oh > 0) {
    return { width: Math.ceil(ow), height: Math.ceil(oh) };
  }
  const rect = el.getBoundingClientRect();
  return { width: Math.ceil(rect.width), height: Math.ceil(rect.height) };
}

function appendColorMask(
  filter: SVGFilterElement,
  input: string,
  values: string,
  result: string,
) {
  const cm = document.createElementNS(SVG_NS, "feColorMatrix");
  cm.setAttribute("in", input);
  cm.setAttribute("type", "matrix");
  cm.setAttribute("values", values);
  cm.setAttribute("result", result);
  filter.appendChild(cm);
}

function appendDisplacement(
  filter: SVGFilterElement,
  scale: number,
  result?: string,
) {
  const feDisp = document.createElementNS(SVG_NS, "feDisplacementMap");
  feDisp.setAttribute("in", "SourceGraphic");
  feDisp.setAttribute("in2", "map");
  feDisp.setAttribute("scale", scale.toFixed(1));
  feDisp.setAttribute("xChannelSelector", "R");
  feDisp.setAttribute("yChannelSelector", "G");
  if (result) feDisp.setAttribute("result", result);
  filter.appendChild(feDisp);
}

function createFilterElement(
  id: string,
  width: number,
  height: number,
  scale: number,
  dispersion: number,
  mapUrl: string,
): { node: SVGFilterElement; primitiveCount: number } {
  const filter = document.createElementNS(SVG_NS, "filter");
  filter.setAttribute("id", id);
  filter.setAttribute("x", "0");
  filter.setAttribute("y", "0");
  filter.setAttribute("width", "100%");
  filter.setAttribute("height", "100%");
  filter.setAttribute("filterUnits", "objectBoundingBox");
  filter.setAttribute("primitiveUnits", "userSpaceOnUse");
  filter.setAttribute("color-interpolation-filters", "sRGB");

  const feImage = document.createElementNS(SVG_NS, "feImage");
  feImage.setAttribute("x", "0");
  feImage.setAttribute("y", "0");
  feImage.setAttribute("width", String(width));
  feImage.setAttribute("height", String(height));
  feImage.setAttribute("preserveAspectRatio", "none");
  feImage.setAttribute("href", mapUrl);
  feImage.setAttributeNS(XLINK_NS, "xlink:href", mapUrl);
  feImage.setAttribute("result", "map");
  filter.appendChild(feImage);

  let primitiveCount = 2;

  if (dispersion > 0 && scale >= 24) {
    appendDisplacement(filter, scale * (1 + dispersion), "dispR");
    appendColorMask(filter, "dispR", "1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0", "chR");

    appendDisplacement(filter, scale, "dispG");
    appendColorMask(filter, "dispG", "0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0", "chG");

    appendDisplacement(filter, scale * (1 - dispersion), "dispB");
    appendColorMask(filter, "dispB", "0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0", "chB");

    const blendRG = document.createElementNS(SVG_NS, "feBlend");
    blendRG.setAttribute("in", "chR");
    blendRG.setAttribute("in2", "chG");
    blendRG.setAttribute("mode", "screen");
    blendRG.setAttribute("result", "chRG");
    filter.appendChild(blendRG);

    const blendRGB = document.createElementNS(SVG_NS, "feBlend");
    blendRGB.setAttribute("in", "chRG");
    blendRGB.setAttribute("in2", "chB");
    blendRGB.setAttribute("mode", "screen");
    filter.appendChild(blendRGB);

    primitiveCount = 9;
  } else {
    appendDisplacement(filter, scale);
  }

  return { node: filter, primitiveCount };
}

interface LiquidGlassEngineProps {
  disabled?: boolean;
}

interface ReadMeasurement {
  el: HTMLElement;
  width: number;
  height: number;
  profileName: GlassProfileName;
  radii: CornerRadii;
  radiiKey: string;
  dispersion: number;
}

/**
 * Top-level Liquid Glass SVG Refraction Engine (V5.2 Project Aether).
 *
 * - Strictly separates DOM read and DOM write phases per animation frame.
 * - Generates SDF displacement maps asynchronously off-thread via Web Worker + OffscreenCanvas,
 *   attaching cached Blob URLs with reference-counted cleanup.
 * - Guards against stale async completions using monotonically increasing per-element job tokens.
 * - Defers below-the-fold Tier B surfaces with IntersectionObserver while keeping Tier A chrome eager.
 * - Ignores internal `.glass-base` / `.is-refracting` class mutations to avoid feedback loops.
 */
export function LiquidGlassEngine({ disabled = false }: LiquidGlassEngineProps) {
  const defsRef = useRef<SVGDefsElement | null>(null);
  const baseMapRef = useRef<SVGFEImageElement | null>(null);
  const baseDispRef = useRef<SVGFEDisplacementMapElement | null>(null);
  const [envTick, setEnvTick] = useState(0);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const rtQuery = window.matchMedia("(prefers-reduced-transparency: reduce)");
    const hcQuery = window.matchMedia("(prefers-contrast: more)");
    const bump = () => setEnvTick((n) => n + 1);
    rtQuery.addEventListener?.("change", bump);
    hcQuery.addEventListener?.("change", bump);
    return () => {
      rtQuery.removeEventListener?.("change", bump);
      hcQuery.removeEventListener?.("change", bump);
    };
  }, []);

  useEffect(() => {
    const appRoot = document.querySelector(".ss-app") as HTMLElement | null;
    const defs = defsRef.current;
    if (!defs) return;

    const prefersReducedTransparency =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-transparency: reduce)").matches;
    const prefersMoreContrast =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-contrast: more)").matches;

    const isBlocked = disabled || prefersReducedTransparency || prefersMoreContrast;
    const status = getRefractionSupportStatus(isBlocked);
    const supported = status === "active" && supportsSvgBackdropRefraction();

    runtimeStats.refractionStatus = status;

    if (appRoot) {
      appRoot.dataset.refraction = status;
    }

    const stripAll = () => {
      document.querySelectorAll<HTMLElement>(".is-refracting").forEach((el) => {
        el.classList.remove("is-refracting");
        el.style.removeProperty("--lg-filter");
      });
    };

    if (!supported) {
      stripAll();
      runtimeStats.activeSurfaces = 0;
      runtimeStats.svgFilterCount = 1;
      runtimeStats.filterPrimitiveCount = 2;
      return;
    }

    let disposed = false;
    let baseSeedUrl: string | null = null;
    if (baseMapRef.current && baseDispRef.current) {
      void requestDisplacementMapAsync(320, 200, 28, 24).then((entry) => {
        const seedUrl = entry?.url;
        if (disposed || !seedUrl || !baseMapRef.current || !baseDispRef.current) return;
        baseSeedUrl = seedUrl;
        acquireMapRef(seedUrl);
        baseMapRef.current.setAttribute("width", "320");
        baseMapRef.current.setAttribute("height", "200");
        baseMapRef.current.setAttribute("href", seedUrl);
        baseMapRef.current.setAttributeNS(XLINK_NS, "xlink:href", seedUrl);
        baseDispRef.current.setAttribute("scale", "50");
      });
    }

    let idCounter = 0;
    const filterPool = new Map<string, FilterRecord>();
    const decodedUrls = new Set<string>();
    const tracked = new Map<HTMLElement, ElementBinding>();
    const visibleTierB = new WeakSet<HTMLElement>();
    const pendingElements = new Set<HTMLElement>();
    let flushTimer: number | null = null;
    let rafId: number | null = null;

    const syncRuntimeCounters = () => {
      let primitiveTotal = 2; // Baseline #glass-refraction filter
      let activeCount = 0;
      filterPool.forEach((rec) => {
        primitiveTotal += rec.primitiveCount;
      });
      tracked.forEach((b) => {
        if (b.filterId) activeCount += 1;
      });
      runtimeStats.activeSurfaces = activeCount;
      runtimeStats.svgFilterCount = 1 + filterPool.size;
      runtimeStats.filterPrimitiveCount = primitiveTotal;
    };

    const acquireExistingFilter = (key: string): FilterRecord | null => {
      const existing = filterPool.get(key);
      if (!existing) return null;
      existing.refCount += 1;
      return existing;
    };

    const acquireFilter = (
      key: string,
      width: number,
      height: number,
      scale: number,
      dispersion: number,
      mapUrl: string,
    ): FilterRecord => {
      const existing = filterPool.get(key);
      if (existing) {
        existing.refCount += 1;
        return existing;
      }
      const id = `ss-lg-${++idCounter}`;
      const { node, primitiveCount } = createFilterElement(
        id,
        width,
        height,
        scale,
        dispersion,
        mapUrl,
      );
      defs.appendChild(node);
      acquireMapRef(mapUrl);
      const record: FilterRecord = {
        id,
        node,
        mapUrl,
        refCount: 1,
        primitiveCount,
      };
      filterPool.set(key, record);
      syncRuntimeCounters();
      return record;
    };

    const releaseFilter = (key: string | null) => {
      if (!key) return;
      const record = filterPool.get(key);
      if (!record) return;
      record.refCount -= 1;
      if (record.refCount <= 0) {
        record.node.remove();
        filterPool.delete(key);
        releaseMapRef(record.mapUrl);
        syncRuntimeCounters();
      }
    };

    const commitFilterToElement = (
      el: HTMLElement,
      filterId: string,
      token: number,
    ) => {
      if (disposed || !el.isConnected) return;
      const current = tracked.get(el);
      if (!current || current.filterId !== filterId || current.jobToken !== token) return;
      el.style.setProperty("--lg-filter", `url(#${filterId})`);
      if (!el.classList.contains("is-refracting")) {
        el.classList.add("is-refracting");
      }
      syncRuntimeCounters();
    };

    const decodeAndCommit = (
      el: HTMLElement,
      filterId: string,
      mapUrl: string,
      token: number,
    ) => {
      if (decodedUrls.has(mapUrl)) {
        commitFilterToElement(el, filterId, token);
        return;
      }

      const probe = new Image();
      probe.src = mapUrl;
      const onReady = () => {
        decodedUrls.add(mapUrl);
        if (!disposed) {
          window.requestAnimationFrame(() => commitFilterToElement(el, filterId, token));
        }
      };
      if (typeof probe.decode === "function") {
        probe.decode().then(onReady, onReady);
      } else {
        probe.onload = onReady;
        probe.onerror = onReady;
      }
    };

    const processBatch = (batch: HTMLElement[]) => {
      // PHASE 1: Pure DOM reads (zero mutations)
      const measurements: ReadMeasurement[] = [];
      for (const el of batch) {
        if (!el.isConnected || el.dataset.glassIgnore === "true") continue;
        const isEager = el.matches(LIQUID_GLASS_EAGER_SELECTOR);
        if (!isEager && !visibleTierB.has(el)) continue;

        const { width, height } = readBorderBox(el);
        const profileName = resolveGlassProfile(el);
        const radii =
          width >= 8 && height >= 8
            ? readCornerRadii(el, width, height)
            : ([0, 0, 0, 0] as CornerRadii);
        const radiiKey = radii.map((r) => Math.round(r)).join(",");
        const isNested = Boolean(el.parentElement?.closest(LIQUID_GLASS_SELECTOR));
        const dispersion = resolveGlassDispersion(el, profileName, isNested);

        measurements.push({
          el,
          width,
          height,
          profileName,
          radii,
          radiiKey,
          dispersion,
        });
      }

      // PHASE 2: Batched DOM writes & non-blocking async Worker dispatch
      for (const m of measurements) {
        const { el, width, height, profileName, radii, radiiKey, dispersion } = m;
        const prev = tracked.get(el);
        if (!prev) continue;

        if (width < 8 || height < 8) {
          if (el.classList.contains("is-refracting")) {
            el.classList.remove("is-refracting");
          }
          continue;
        }

        const profile = GLASS_PROFILES[profileName];
        if (!el.classList.contains("glass-base")) {
          el.classList.add("glass-base");
        }
        el.style.setProperty("--lg-blur", `${profile.blurPx}px`);
        el.style.setProperty("--lg-saturate", `${profile.saturatePct}%`);
        el.style.setProperty("--lg-fallback-blur", `${profile.fallbackBlurPx}px`);

        if (
          prev.width === width &&
          prev.height === height &&
          prev.radiiKey === radiiKey &&
          prev.profileName === profileName &&
          prev.dispersion === dispersion &&
          prev.filterId
        ) {
          if (!el.classList.contains("is-refracting")) {
            el.style.setProperty("--lg-filter", `url(#${prev.filterId})`);
            el.classList.add("is-refracting");
          }
          continue;
        }

        const minSide = Math.min(width, height);
        const effectiveBezel = Math.min(profile.bezel, Math.max(4, minSide * 0.42));
        const effectiveScale = Math.round(
          Math.min(profile.scale, Math.max(12, minSide * 1.15)),
        );
        const filterKey = `${width}x${height}|${radiiKey}|${effectiveScale}|${Math.round(effectiveBezel)}|${dispersion}`;

        if (prev.filterKey === filterKey && prev.filterId) {
          prev.width = width;
          prev.height = height;
          prev.radiiKey = radiiKey;
          prev.profileName = profileName;
          prev.dispersion = dispersion;
          continue;
        }

        const token = prev.jobToken + 1;
        prev.jobToken = token;

        // Fast path: reuse an already-built SVG <filter> node synchronously.
        const existingRecord = acquireExistingFilter(filterKey);
        if (existingRecord) {
          const oldKey = prev.filterKey;
          prev.filterKey = filterKey;
          prev.filterId = existingRecord.id;
          prev.width = width;
          prev.height = height;
          prev.radiiKey = radiiKey;
          prev.profileName = profileName;
          prev.dispersion = dispersion;
          releaseFilter(oldKey);
          decodeAndCommit(el, existingRecord.id, existingRecord.mapUrl, token);
          continue;
        }

        // Async off-thread Worker displacement map generation
        runtimeStats.inFlightEngineJobs += 1;
        requestDisplacementMapAsync(width, height, radii, effectiveBezel)
          .then((entry) => {
            runtimeStats.inFlightEngineJobs = Math.max(
              0,
              runtimeStats.inFlightEngineJobs - 1,
            );
            if (disposed || !el.isConnected || !entry) return;
            const current = tracked.get(el);
            if (!current || current.jobToken !== token) {
              runtimeStats.staleJobsDiscarded += 1;
              return;
            }

            const record = acquireFilter(
              filterKey,
              width,
              height,
              effectiveScale,
              dispersion,
              entry.url,
            );
            const oldKey = current.filterKey;
            current.filterKey = filterKey;
            current.filterId = record.id;
            current.width = width;
            current.height = height;
            current.radiiKey = radiiKey;
            current.profileName = profileName;
            current.dispersion = dispersion;
            releaseFilter(oldKey);

            decodeAndCommit(el, record.id, entry.url, token);
          })
          .catch(() => {
            runtimeStats.inFlightEngineJobs = Math.max(
              0,
              runtimeStats.inFlightEngineJobs - 1,
            );
          });
      }
    };

    const flushPending = () => {
      flushTimer = null;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        if (disposed) return;
        const batch = Array.from(pendingElements);
        pendingElements.clear();
        if (batch.length > 0) {
          processBatch(batch);
        }
      });
    };

    const scheduleElement = (el: HTMLElement, immediate = false) => {
      pendingElements.add(el);
      if (immediate) {
        if (flushTimer !== null) {
          window.clearTimeout(flushTimer);
          flushTimer = null;
        }
        if (rafId === null) {
          flushPending();
        }
        return;
      }
      if (flushTimer === null) {
        flushTimer = window.setTimeout(flushPending, RESIZE_DEBOUNCE_MS);
      }
    };

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.target instanceof HTMLElement) {
          scheduleElement(entry.target, false);
        }
      }
    });

    const intersectionObserver =
      typeof IntersectionObserver === "function"
        ? new IntersectionObserver(
            (entries, observer) => {
              for (const entry of entries) {
                if (
                  entry.isIntersecting &&
                  entry.target instanceof HTMLElement
                ) {
                  visibleTierB.add(entry.target);
                  observer.unobserve(entry.target);
                  scheduleElement(entry.target, true);
                }
              }
            },
            { rootMargin: "240px 0px" },
          )
        : null;

    const registerElement = (el: HTMLElement) => {
      if (tracked.has(el) || el.dataset.glassIgnore === "true") return;
      tracked.set(el, {
        filterKey: null,
        filterId: null,
        width: 0,
        height: 0,
        radiiKey: "",
        profileName: "",
        dispersion: 0,
        jobToken: 0,
        externalClassSig: getExternalClassSig(el),
      });
      resizeObserver.observe(el);

      if (el.matches(LIQUID_GLASS_EAGER_SELECTOR) || !intersectionObserver) {
        visibleTierB.add(el);
        scheduleElement(el, true);
      } else {
        intersectionObserver.observe(el);
      }
    };

    const unregisterElement = (el: HTMLElement) => {
      const binding = tracked.get(el);
      if (!binding) return;
      binding.jobToken += 1;
      resizeObserver.unobserve(el);
      intersectionObserver?.unobserve(el);
      pendingElements.delete(el);
      releaseFilter(binding.filterKey);
      tracked.delete(el);
      el.classList.remove("is-refracting");
      el.style.removeProperty("--lg-filter");
      syncRuntimeCounters();
    };

    const scanSubtree = (root: ParentNode) => {
      if (root instanceof HTMLElement && root.matches(LIQUID_GLASS_SELECTOR)) {
        registerElement(root);
      }
      root.querySelectorAll<HTMLElement>(LIQUID_GLASS_SELECTOR).forEach(registerElement);
    };

    const cleanupSubtree = (node: Node) => {
      if (!(node instanceof HTMLElement)) return;
      if (tracked.has(node)) unregisterElement(node);
      if (tracked.size > 0) {
        node.querySelectorAll<HTMLElement>(LIQUID_GLASS_SELECTOR).forEach(unregisterElement);
      }
    };

    const observeTarget = appRoot ?? document.body;
    scanSubtree(observeTarget);

    const mutationObserver = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (mutation.type === "childList") {
          mutation.addedNodes.forEach((node) => {
            if (node instanceof HTMLElement) scanSubtree(node);
          });
          mutation.removedNodes.forEach(cleanupSubtree);
        } else if (
          mutation.type === "attributes" &&
          mutation.target instanceof HTMLElement
        ) {
          const target = mutation.target;
          const matchesSelector = target.matches(LIQUID_GLASS_SELECTOR);
          const binding = tracked.get(target);

          if (mutation.attributeName === "class" && binding && matchesSelector) {
            const nextSig = getExternalClassSig(target);
            if (nextSig === binding.externalClassSig) {
              runtimeStats.mutationsIgnoredSelf += 1;
              continue;
            }
            binding.externalClassSig = nextSig;
            // `.scrolled` only adjusts shadow/border alpha; geometry is handled by ResizeObserver.
            continue;
          }

          runtimeStats.mutationsProcessed += 1;
          if (matchesSelector && target.dataset.glassIgnore !== "true") {
            if (binding) {
              scheduleElement(target, false);
            } else {
              registerElement(target);
            }
          } else if (binding) {
            unregisterElement(target);
          }
        }
      }
    });

    mutationObserver.observe(observeTarget, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: [
        "class",
        "data-glass-profile",
        "data-glass-ignore",
        "data-glass-dispersion",
      ],
    });

    return () => {
      disposed = true;
      if (flushTimer !== null) window.clearTimeout(flushTimer);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      mutationObserver.disconnect();
      resizeObserver.disconnect();
      intersectionObserver?.disconnect();
      tracked.forEach((binding, el) => {
        binding.jobToken += 1;
        el.classList.remove("is-refracting");
        el.style.removeProperty("--lg-filter");
        releaseFilter(binding.filterKey);
      });
      tracked.clear();
      filterPool.forEach((record) => {
        record.node.remove();
        releaseMapRef(record.mapUrl);
      });
      filterPool.clear();
      if (baseSeedUrl) {
        releaseMapRef(baseSeedUrl);
        baseSeedUrl = null;
      }
      syncRuntimeCounters();
    };
  }, [disabled, envTick]);

  return (
    <svg
      id="ss-liquid-glass-svg"
      width="0"
      height="0"
      aria-hidden="true"
      focusable="false"
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        width: 0,
        height: 0,
        pointerEvents: "none",
        overflow: "hidden",
      }}
    >
      <defs ref={defsRef}>
        <filter
          id="glass-refraction"
          x="0"
          y="0"
          width="100%"
          height="100%"
          filterUnits="objectBoundingBox"
          primitiveUnits="userSpaceOnUse"
          colorInterpolationFilters="sRGB"
        >
          <feImage
            ref={baseMapRef}
            id="glass-map"
            x="0"
            y="0"
            width="320"
            height="200"
            preserveAspectRatio="none"
            result="map"
          />
          <feDisplacementMap
            ref={baseDispRef}
            in="SourceGraphic"
            in2="map"
            scale="50"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </defs>
    </svg>
  );
}

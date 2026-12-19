import { ArrowRight, Volume2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import "./IntroScreen.css";
import { ALL_INTRO_LAYER_URLS, INTRO_ASSETS, INTRO_WINGS } from "@/data/introAssets";
import {
  getIntroAudioEnvelope,
  INTRO_AUDIO_DURATION_S,
  playClickSnap,
  playIntroTrack,
  playStartChime,
  preloadIntroAudio,
  stopIntroTrack,
} from "@/utils/introAudio";

interface IntroScreenProps {
  onStartBegin?: () => void;
  onStartComplete: () => void;
  soundEnabled: boolean;
  dark?: boolean;
  reducedMotion?: boolean;
}

const EXIT_DURATION_MS = 460;
const RING_COUNT = 10;
const SPARK_COUNT = 8;
const TIMELINE_END_S = INTRO_AUDIO_DURATION_S;

// Continuous, C1-smooth easing curves (exact original math)
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smoothstep = (t: number) => {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
};
const smootherstep = (t: number) => {
  const x = clamp01(t);
  return x * x * x * (x * (x * 6 - 15) + 10);
};
const easeOutQuart = (t: number) => 1 - Math.pow(1 - clamp01(t), 4);
const easeOutQuint = (t: number) => 1 - Math.pow(1 - clamp01(t), 5);
const easeInOutQuint = (t: number) => {
  const x = clamp01(t);
  return x < 0.5 ? 16 * x * x * x * x * x : 1 - Math.pow(-2 * x + 2, 5) / 2;
};

// Critically damped spring impulse for silky, jitter-free click settle
const dampedSpring = (dt: number, freq = 18, damp = 9.5) => {
  if (dt <= 0) return 0;
  return Math.exp(-damp * dt) * Math.sin(freq * dt);
};

export function IntroScreen({
  onStartBegin,
  onStartComplete,
  soundEnabled,
  dark = false,
  reducedMotion = false,
}: IntroScreenProps) {
  const [btnVisible, setBtnVisible] = useState(reducedMotion);
  const [isExiting, setIsExiting] = useState(false);
  const [logoFallback, setLogoFallback] = useState(false);
  const [needsAudioUnlock, setNeedsAudioUnlock] = useState(false);

  const plaqueRef = useRef<HTMLButtonElement>(null);
  const startBtnRef = useRef<HTMLButtonElement>(null);
  const audioAuraRef = useRef<HTMLDivElement>(null);
  const sheenRef = useRef<HTMLDivElement>(null);
  const clickRingRef = useRef<HTMLDivElement>(null);
  const clickFlashRef = useRef<HTMLDivElement>(null);
  const sparkRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const ringRefs = useRef<(HTMLDivElement | null)[]>([]);
  const nibRef = useRef<HTMLImageElement>(null);
  const capRef = useRef<HTMLImageElement>(null);
  const sprintRef = useRef<HTMLImageElement>(null);
  const finalLogoRef = useRef<HTMLImageElement>(null);
  const wingRefs = useRef<(HTMLImageElement | null)[]>([]);

  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;

  const startedRef = useRef(false);
  const isPlayingRef = useRef(false);
  const introSettledRef = useRef(false);
  const btnShownRef = useRef(reducedMotion);
  const rafRef = useRef<number | null>(null);
  const clickRafRef = useRef<number | null>(null);
  const exitTimerRef = useRef<number | null>(null);
  const startTimeRef = useRef(0);
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);
  const audioTimeStartFallbackRef = useRef(0);
  const runIdRef = useRef(0);

  const renderClickBurst = useCallback((progress: number) => {
    const p = clamp01(progress);
    const rp = easeOutQuint(p);
    const fade = Math.pow(1 - rp, 1.8);

    if (clickRingRef.current) {
      clickRingRef.current.style.opacity = p > 0 && p < 1 ? String(fade * 0.88) : "0";
      clickRingRef.current.style.transform = `scale(${lerp(0.35, 18.5, rp).toFixed(4)})`;
    }
    if (clickFlashRef.current) {
      clickFlashRef.current.style.opacity = p > 0 && p < 1 ? String(Math.pow(1 - rp, 2.4) * 0.78) : "0";
    }
    sparkRefs.current.forEach((sp, idx) => {
      if (!sp) return;
      const angle = idx * 45 + 18;
      const dist = lerp(12, 128, rp);
      const scX = lerp(1.25, 0.2, rp);
      sp.style.opacity = p > 0 && p < 1 ? String(fade * 0.92) : "0";
      sp.style.transform = `rotate(${angle}deg) translate3d(${dist.toFixed(2)}px, 0, 0) scaleX(${scX.toFixed(4)})`;
    });
  }, []);

  const resetVisuals = useCallback(() => {
    introSettledRef.current = false;
    btnShownRef.current = false;
    setBtnVisible(false);

    if (nibRef.current) {
      nibRef.current.style.opacity = "0";
      nibRef.current.style.transform = "translate3d(0, 36px, 0) scale(0.94)";
      nibRef.current.style.filter = "blur(4px)";
    }
    if (capRef.current) {
      capRef.current.style.opacity = "0";
      capRef.current.style.transform = "translate3d(0, -56px, 0) scale(1.06) rotate(-6deg)";
    }
    if (sprintRef.current) {
      sprintRef.current.style.opacity = "0";
      sprintRef.current.style.transform = "translate3d(-18px, 0, 0) scale(0.95)";
    }
    if (finalLogoRef.current) {
      finalLogoRef.current.style.opacity = "0";
      finalLogoRef.current.style.transform = "scale(1)";
      finalLogoRef.current.style.filter = "drop-shadow(0 12px 24px rgba(18, 22, 31, 0.14))";
    }
    wingRefs.current.forEach((w, i) => {
      if (!w) return;
      w.style.opacity = "0";
      w.style.transform = `rotate(${-26 - i * 3}deg) scale(0.76)`;
    });
    if (plaqueRef.current) {
      plaqueRef.current.style.transform = "translate3d(0, 0, 0) scale(1)";
      plaqueRef.current.style.cursor = "default";
    }
    if (audioAuraRef.current) audioAuraRef.current.style.opacity = "0";
    if (sheenRef.current) {
      sheenRef.current.style.opacity = "0";
      sheenRef.current.style.transform = "translate3d(-90%, 0, 0)";
    }
    ringRefs.current.forEach((ring) => {
      if (!ring) return;
      ring.style.opacity = "0";
      ring.style.transform = "scale(0.92)";
    });
    renderClickBurst(0);
  }, [renderClickBurst]);

  const applySettledFrame = useCallback(() => {
    introSettledRef.current = true;
    btnShownRef.current = true;
    setBtnVisible(true);

    if (nibRef.current) nibRef.current.style.opacity = "0";
    if (capRef.current) capRef.current.style.opacity = "0";
    if (sprintRef.current) sprintRef.current.style.opacity = "0";
    wingRefs.current.forEach((w) => {
      if (w) w.style.opacity = "0";
    });
    if (finalLogoRef.current) {
      finalLogoRef.current.style.opacity = "1";
      finalLogoRef.current.style.transform = "scale(1)";
      finalLogoRef.current.style.filter = "drop-shadow(0 12px 24px rgba(18, 22, 31, 0.14))";
    }
    if (plaqueRef.current) {
      plaqueRef.current.style.transform = "translate3d(0, 0, 0) scale(1)";
      plaqueRef.current.style.cursor = "pointer";
    }
    if (audioAuraRef.current) {
      audioAuraRef.current.style.opacity = "0.28";
      audioAuraRef.current.style.transform = "scale(0.96)";
    }
    ringRefs.current.forEach((ring, i) => {
      if (!ring) return;
      ring.style.opacity = Math.max(0.14, 0.78 - i * 0.065).toFixed(3);
      ring.style.transform = "scale(1)";
      ring.style.borderColor = `rgba(255, 250, 236, ${(0.34 - i * 0.02).toFixed(3)})`;
    });
  }, []);

  /**
   * Exact C1-continuous choreography synced to `StudySprintIntroFinal_621d1570.mp3` (5.80s):
   *  - 0.00s -> 1.15s: Fluid emergence (nib glides up into focus, 5 wings unfurl like liquid gold, cap hovers)
   *  - 1.15s -> 1.63s: Magnetic poise (wings hold a graceful upward breath; diagonal glass sheen sweeps)
   *  - 1.62s -> 1.70s: THE CLICK & FINAL SHAPE SNAP (cap + wings + SPRINT lock simultaneously at 1.70s)
   *  - 1.70s -> 5.80s: Critically-damped settle, seamless crossfade into master logo, gentle living breath finishing at 5.80s
   */
  const renderFrame = useCallback(
    (t: number) => {
      // Continuous poise curve: gently rises 0.95s -> 1.55s, then snaps cleanly to 0 at 1.70s
      const poise = smootherstep((t - 0.95) / 0.6) * (1 - easeInOutQuint((t - 1.61) / 0.09));
      const settleSpring = t >= 1.7 ? dampedSpring(t - 1.7, 20, 10) : 0;

      // Crossfade cleanly AFTER finalLogo is 100% opaque so there is zero alpha dip
      const finalAlpha = smoothstep((t - 1.7) / 0.08);
      const partsFadeOut = 1 - smoothstep((t - 1.82) / 0.18);

      // 1. Fountain pen nib + STUDY glides up into sharp focus
      if (nibRef.current) {
        const nibP = easeOutQuart((t - 0.04) / 0.78);
        const nibOp = smoothstep((t - 0.04) / 0.36) * partsFadeOut;
        nibRef.current.style.opacity = String(nibOp);
        nibRef.current.style.filter = `blur(${lerp(4, 0, nibP).toFixed(2)}px)`;
        nibRef.current.style.transform = `translate3d(${(-3 * poise).toFixed(2)}px, ${(lerp(36, 0, nibP) + poise * 3).toFixed(2)}px, 0) scale(${(lerp(0.94, 1, nibP) + poise * 0.018).toFixed(4)})`;
      }

      // 2. Five golden sprint wings unfurl sequentially with long, silky arcs
      wingRefs.current.forEach((w, i) => {
        if (!w) return;
        const start = 0.22 + i * 0.105;
        const p = easeOutQuart((t - start) / 0.66);
        const op = smoothstep((t - start) / 0.26) * partsFadeOut;
        const rot = lerp(-26 - i * 3, 0, p) + poise * (2.6 + i * 0.65);
        const sc = lerp(0.76, 1, p) + poise * 0.016;
        const tx = poise * (4 + i * 1.1);
        const ty = poise * (-3.5 - i * 0.9);
        w.style.opacity = String(op);
        w.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) rotate(${rot.toFixed(2)}deg) scale(${sc.toFixed(4)})`;
      });

      // 3. Graduation cap floats into poise, then glides decisively down onto the nib at 1.70s
      if (capRef.current) {
        const capAppear = easeOutQuart((t - 0.38) / 0.68);
        const capSnap = easeInOutQuint((t - 1.62) / 0.08);
        const hoverWave = Math.sin(t * 4.2) * 2.2 * (1 - capSnap) * capAppear;
        const capY = lerp(-56, -28, capAppear) * (1 - capSnap) + hoverWave + settleSpring * 2.8;
        const capRot = lerp(-6, -2.8, capAppear) * (1 - capSnap);
        const capScale = lerp(1.06, 1.035, capAppear) * (1 - capSnap) + capSnap;
        capRef.current.style.opacity = String(smoothstep((t - 0.38) / 0.28) * partsFadeOut);
        capRef.current.style.transform = `translate3d(0, ${capY.toFixed(2)}px, 0) scale(${capScale.toFixed(4)}) rotate(${capRot.toFixed(2)}deg)`;
      }

      // 4. SPRINT wordmark glides into lock right on the 1.70s click
      if (sprintRef.current) {
        const sprintP = easeOutQuart((t - 1.65) / 0.22);
        const sprintOp = smoothstep((t - 1.65) / 0.08) * partsFadeOut;
        sprintRef.current.style.opacity = String(sprintOp);
        sprintRef.current.style.transform = `translate3d(${lerp(-18, 0, sprintP).toFixed(2)}px, 0, 0) scale(${lerp(0.95, 1, sprintP).toFixed(4)})`;
      }

      // Smoothly damp idle breathing down to exact rest as the 5.80s track finishes
      const idleEnv =
        t >= 2.2
          ? smoothstep((t - 2.2) / 0.8) * (1 - smoothstep((t - 5.25) / 0.55))
          : 0;

      // 5. Unified Master Logo snaps in with critically-damped spring + subtle living breath
      if (finalLogoRef.current) {
        if (t >= 1.7) {
          const idleBreath = Math.sin((t - 2.2) * 1.8) * 0.008 * idleEnv;
          const snapScale = 1 + settleSpring * 0.032 + idleBreath;
          const flashBright = 1 + Math.max(0, 1 - (t - 1.7) / 0.22) * 0.32;
          finalLogoRef.current.style.opacity = String(finalAlpha);
          finalLogoRef.current.style.transform = `scale(${snapScale.toFixed(4)})`;
          finalLogoRef.current.style.filter = `brightness(${flashBright.toFixed(3)}) drop-shadow(0 12px 24px rgba(18, 22, 31, 0.14))`;
        } else {
          finalLogoRef.current.style.opacity = "0";
        }
      }

      // 6. Silky diagonal sheen sweep across glass squircle (0.90s -> 1.74s)
      if (sheenRef.current) {
        if (t >= 0.9 && t <= 1.74) {
          const sp = smoothstep((t - 0.9) / 0.84);
          sheenRef.current.style.opacity = (Math.sin(sp * Math.PI) * 0.78).toFixed(3);
          sheenRef.current.style.transform = `translate3d(${lerp(-90, 95, sp).toFixed(2)}%, 0, 0)`;
        } else {
          sheenRef.current.style.opacity = "0";
        }
      }

      // 7. At 1.70s click: Shockwave ring + radial sparks + flash + plaque weighted recoil
      // (Audio transient lives natively inside StudySprintIntroFinal_621d1570.mp3 — no synthetic overlap)
      if (t >= 1.7 && t <= 2.38) {
        renderClickBurst((t - 1.7) / 0.68);
      } else {
        renderClickBurst(0);
      }
      if (plaqueRef.current) {
        const plaqueRecoil = t >= 1.7 && t <= 2.15 ? dampedSpring(t - 1.7, 16, 11) : 0;
        plaqueRef.current.style.transform = `translate3d(0, ${(plaqueRecoil * 4.5).toFixed(2)}px, 0) scale(${(1 - plaqueRecoil * 0.016).toFixed(4)})`;
      }

      // 8. Ambient aura glow driven by the measured StudySprintIntroFinal_621d1570.mp3 envelope
      if (audioAuraRef.current) {
        const glow = getIntroAudioEnvelope(t);
        audioAuraRef.current.style.opacity = clamp01(glow * 0.92).toFixed(3);
        audioAuraRef.current.style.transform = `scale(${(0.78 + glow * 0.34).toFixed(3)})`;
      }

      // 9. Concentric squircle-in-squircle tunnel ripple
      ringRefs.current.forEach((ring, i) => {
        if (!ring) return;
        const emerge = smoothstep((t - i * 0.065) / 0.75);
        const baseOpacity = Math.max(0.14, 0.78 - i * 0.065) * emerge;
        const poiseTighten = 1 - poise * (0.012 + i * 0.002);
        const rippleDt = t - (1.7 + i * 0.045);
        const rippleSpring = rippleDt > 0 ? dampedSpring(rippleDt, 14, 8.5) : 0;
        const rippleFlash = rippleDt > 0 ? Math.max(0, 1 - rippleDt / 0.55) : 0;
        const idleWave = Math.sin((t - 2.2) * 1.6 - i * 0.45) * 0.009 * idleEnv;
        const sc =
          lerp(0.92, 1, easeOutQuart((t - i * 0.065) / 0.85)) * poiseTighten +
          rippleSpring * 0.022 +
          idleWave;
        ring.style.opacity = clamp01(baseOpacity + rippleFlash * 0.24).toFixed(3);
        ring.style.transform = `scale(${sc.toFixed(4)})`;
        ring.style.borderColor = `rgba(255, 250, 236, ${(0.34 + rippleFlash * 0.46 - i * 0.02).toFixed(3)})`;
      });

      if (t >= 1.85 && !btnShownRef.current) {
        btnShownRef.current = true;
        setBtnVisible(true);
      }

      if (t >= 2.25 && !introSettledRef.current) {
        introSettledRef.current = true;
        if (plaqueRef.current) plaqueRef.current.style.cursor = "pointer";
      }
    },
    [renderClickBurst],
  );

  const startIntro = useCallback(
    async (fromUserGesture = false) => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      if (clickRafRef.current !== null) cancelAnimationFrame(clickRafRef.current);

      if (reducedMotion) {
        applySettledFrame();
        return;
      }

      resetVisuals();
      activeAudioRef.current = null;
      const runId = ++runIdRef.current;

      // Start the single MP3 track right at t = 0.00s.
      // When allowed, audio.currentTime becomes the authoritative clock so the 1.70s click never drifts.
      let audioEl: HTMLAudioElement | null = null;
      if (soundEnabledRef.current) {
        audioEl = await playIntroTrack(true);
        if (runId !== runIdRef.current || startedRef.current) {
          if (audioEl && !startedRef.current) stopIntroTrack(0);
          return;
        }
        setNeedsAudioUnlock(audioEl === null);
      } else {
        stopIntroTrack(0);
        setNeedsAudioUnlock(false);
      }

      // Guard if component unmounted, restarted, or started exiting during async audio start
      if (runId !== runIdRef.current || startedRef.current) {
        if (audioEl) stopIntroTrack(0);
        return;
      }

      activeAudioRef.current = audioEl;
      isPlayingRef.current = true;
      startTimeRef.current = performance.now();
      audioTimeStartFallbackRef.current = 0;

      const tick = (now: number) => {
        if (!isPlayingRef.current || startedRef.current) return;

        const audio = activeAudioRef.current;
        let t: number;

        if (audio && !audio.ended) {
          if (!audio.paused) {
            t = Number.isFinite(audio.currentTime) ? audio.currentTime : 0;
            audioTimeStartFallbackRef.current = t;
            startTimeRef.current = now;
          } else {
            // Audio was paused externally (e.g., tab switch/OS interruption); keep timeline moving cleanly.
            t = audioTimeStartFallbackRef.current + (now - startTimeRef.current) / 1000;
          }
        } else if (audio && audio.ended) {
          t = TIMELINE_END_S;
        } else {
          // Fallback clock used only when muted or browser autoplay is blocked until first tap/click.
          t = (now - startTimeRef.current) / 1000;
        }

        const clampedT = Math.min(TIMELINE_END_S, Math.max(0, t));
        renderFrame(clampedT);

        if (clampedT < TIMELINE_END_S && !(audio && audio.ended)) {
          rafRef.current = requestAnimationFrame(tick);
        } else {
          isPlayingRef.current = false;
          rafRef.current = null;
        }
      };

      if (fromUserGesture || audioEl) {
        renderFrame(0);
      }
      rafRef.current = requestAnimationFrame(tick);
    },
    [applySettledFrame, reducedMotion, renderFrame, resetVisuals],
  );

  // Preload & decode the 9 local PNG layers + intro MP3 cleanly before starting t = 0
  useEffect(() => {
    let cancelled = false;

    if (reducedMotion) {
      applySettledFrame();
      return;
    }

    preloadIntroAudio();

    const preloadLayers = () => {
      const decoders = ALL_INTRO_LAYER_URLS.map(
        (src) =>
          new Promise<void>((resolve) => {
            const img = new Image();
            img.decoding = "sync";
            img.src = src;
            if (typeof img.decode === "function") {
              img.decode().then(() => resolve()).catch(() => resolve());
            } else {
              img.onload = () => resolve();
              img.onerror = () => resolve();
            }
          }),
      );
      const timeout = new Promise<void>((resolve) => window.setTimeout(resolve, 420));
      return Promise.race([Promise.all(decoders), timeout]);
    };

    void preloadLayers().then(() => {
      if (!cancelled) void startIntro(false);
    });

    return () => {
      cancelled = true;
      runIdRef.current += 1;
      isPlayingRef.current = false;
      activeAudioRef.current = null;
      stopIntroTrack(0.08);
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      if (clickRafRef.current !== null) cancelAnimationFrame(clickRafRef.current);
      if (exitTimerRef.current !== null) window.clearTimeout(exitTimerRef.current);
    };
  }, [applySettledFrame, reducedMotion, startIntro]);

  const handleLaunch = useCallback(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    runIdRef.current += 1;
    isPlayingRef.current = false;
    activeAudioRef.current = null;
    stopIntroTrack(0.14);
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    if (clickRafRef.current !== null) cancelAnimationFrame(clickRafRef.current);

    playStartChime(soundEnabledRef.current);
    setIsExiting(true);
    onStartBegin?.();

    const delay = reducedMotion ? 20 : EXIT_DURATION_MS;
    exitTimerRef.current = window.setTimeout(() => {
      onStartComplete();
    }, delay);
  }, [onStartBegin, onStartComplete, reducedMotion]);

  const handlePlaqueClick = useCallback(() => {
    if (startedRef.current) return;

    // If browser autoplay blocked the opening sound, tapping the emblem unlocks & replays with sound.
    if (needsAudioUnlock && soundEnabledRef.current) {
      void startIntro(true);
      return;
    }

    if (!introSettledRef.current || isPlayingRef.current) return;
    playClickSnap(soundEnabledRef.current);

    if (clickRafRef.current !== null) cancelAnimationFrame(clickRafRef.current);
    const start = performance.now();
    const step = (now: number) => {
      const elapsed = (now - start) / 1000;
      const p = clamp01(elapsed / 0.58);
      renderClickBurst(p);
      const spring = dampedSpring(elapsed, 18, 10);
      if (plaqueRef.current) {
        plaqueRef.current.style.transform = `translate3d(0, ${(spring * 4).toFixed(2)}px, 0) scale(${(1 - spring * 0.018).toFixed(4)})`;
      }
      if (finalLogoRef.current) {
        finalLogoRef.current.style.transform = `scale(${(1 + spring * 0.038).toFixed(4)})`;
      }
      if (p < 1) {
        clickRafRef.current = requestAnimationFrame(step);
      } else {
        if (plaqueRef.current) plaqueRef.current.style.transform = "translate3d(0, 0, 0) scale(1)";
        if (finalLogoRef.current) finalLogoRef.current.style.transform = "scale(1)";
        clickRafRef.current = null;
      }
    };
    clickRafRef.current = requestAnimationFrame(step);
  }, [needsAudioUnlock, renderClickBurst, startIntro]);

  // Global Enter shortcut to enter the workspace smoothly once the button appears
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (startedRef.current) return;
      if (event.key === "Enter" && document.activeElement !== plaqueRef.current) {
        event.preventDefault();
        handleLaunch();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleLaunch]);

  // Focus Start Studying smoothly once it becomes visible
  useEffect(() => {
    if (!btnVisible || startedRef.current) return;
    if (document.activeElement === document.body) {
      startBtnRef.current?.focus({ preventScroll: true });
    }
  }, [btnVisible]);

  const handleBackdropPointerDown = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (!needsAudioUnlock || !soundEnabledRef.current || startedRef.current) return;
      const target = event.target as HTMLElement | null;
      if (
        target?.closest(".ss-start-btn") ||
        target?.closest(".ss-glass-plaque") ||
        target?.closest(".ss-intro-sound-prompt")
      ) {
        return;
      }
      void startIntro(true);
    },
    [needsAudioUnlock, startIntro],
  );

  return (
    <div
      className={`ss-intro-root ${dark ? "is-dark" : ""} ${isExiting ? "is-exiting" : ""}`}
      onPointerDown={handleBackdropPointerDown}
    >
      <div className="ss-intro-ambient-bg" aria-hidden="true" />
      <div className="ss-intro-grain" aria-hidden="true" />

      {/* 10 concentric squircle-in-squircle tunnel rings */}
      <div className="ss-squircle-field" aria-hidden="true">
        {Array.from({ length: RING_COUNT }, (_, i) => {
          const size = 540 + i * 126;
          return (
            <div
              key={i}
              ref={(el) => {
                ringRefs.current[i] = el;
              }}
              className="ss-squircle-ring"
              style={{
                width: `${size}px`,
                borderRadius: `${Math.round(size * 0.128)}px`,
              }}
            />
          );
        })}
      </div>

      {/* Pure Original Logo Animation Stage */}
      <main className="ss-intro-stage">
        <button
          ref={plaqueRef}
          type="button"
          className="ss-glass-plaque"
          onClick={handlePlaqueClick}
          aria-label={
            needsAudioUnlock && soundEnabled
              ? "Replay StudySprint intro with sound"
              : "StudySprint emblem — press for pulse"
          }
        >
          <div ref={audioAuraRef} className="ss-audio-aura" />
          <div ref={sheenRef} className="ss-sheen-sweep" />
          <div ref={clickRingRef} className="ss-click-ring" />
          <div ref={clickFlashRef} className="ss-click-flash" />
          <div className="ss-click-sparks" aria-hidden="true">
            {Array.from({ length: SPARK_COUNT }, (_, i) => (
              <span
                key={i}
                ref={(el) => {
                  sparkRefs.current[i] = el;
                }}
                className="ss-click-spark"
              />
            ))}
          </div>

          {/* Original 9-layer Logo Rig (1274x1196 coordinate space) */}
          <div className="ss-logo-rig" aria-label="StudySprint animated logo">
            {!logoFallback ? (
              <>
                {INTRO_WINGS.map((src, idx) => (
                  <img
                    key={src}
                    ref={(el) => {
                      wingRefs.current[idx] = el;
                    }}
                    className="ss-logo-layer ss-wing"
                    src={src}
                    alt=""
                    aria-hidden="true"
                    draggable={false}
                    onError={() => setLogoFallback(true)}
                  />
                ))}
                <img
                  ref={nibRef}
                  className="ss-logo-layer ss-nib"
                  src={INTRO_ASSETS.nib}
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                  onError={() => setLogoFallback(true)}
                />
                <img
                  ref={capRef}
                  className="ss-logo-layer ss-cap"
                  src={INTRO_ASSETS.cap}
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                  onError={() => setLogoFallback(true)}
                />
                <img
                  ref={sprintRef}
                  className="ss-logo-layer ss-sprint"
                  src={INTRO_ASSETS.sprint}
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                  onError={() => setLogoFallback(true)}
                />
                <img
                  ref={finalLogoRef}
                  className="ss-logo-layer ss-final-logo"
                  src={INTRO_ASSETS.finalLogo}
                  alt="StudySprint"
                  draggable={false}
                  onError={() => setLogoFallback(true)}
                />
              </>
            ) : (
              <span className="ss-intro-logo-fallback">
                <span className="ss-intro-wordmark-study">Study</span>
                <span className="ss-intro-wordmark-sprint">Sprint</span>
              </span>
            )}
          </div>
        </button>

        {/* Smooth, high-contrast Start Studying action group */}
        <div className={`ss-intro-actions ${btnVisible ? "is-visible" : ""}`}>
          <button
            ref={startBtnRef}
            type="button"
            onClick={handleLaunch}
            disabled={isExiting}
            className={`ss-start-btn ${isExiting ? "is-starting" : ""}`}
            aria-label="Start Studying"
          >
            <span className="ss-start-btn-ripple" aria-hidden="true" />
            <span className="ss-start-btn-sheen" aria-hidden="true" />
            <span className="ss-start-btn-label">Start Studying</span>
            <span className="ss-start-btn-icon" aria-hidden="true">
              <ArrowRight size={19} strokeWidth={2.35} />
            </span>
          </button>

          <div className="ss-intro-subrow">
            {needsAudioUnlock && soundEnabled ? (
              <button
                type="button"
                className="ss-intro-sound-prompt"
                onClick={() => void startIntro(true)}
              >
                <Volume2 size={14} strokeWidth={2.2} aria-hidden="true" />
                <span>Play with sound</span>
              </button>
            ) : (
              <p className="ss-intro-hint">
                Press <kbd>Enter</kbd> to begin
              </p>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

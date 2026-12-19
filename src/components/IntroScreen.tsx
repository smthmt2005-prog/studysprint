import { useEffect, useRef, useState } from 'react';
import { INTRO_ASSETS } from '@/data/introAssets';
import { playClickSnap } from '@/utils/introAudio';

interface IntroScreenProps {
  onStartStudying: () => void;
  soundEnabled: boolean;
}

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
const dampedSpring = (dt: number, freq = 18, damp = 9.5) => {
  if (dt <= 0) return 0;
  return Math.exp(-damp * dt) * Math.sin(freq * dt);
};

export function IntroScreen({ onStartStudying, soundEnabled }: IntroScreenProps) {
  const plaqueRef = useRef<HTMLDivElement>(null);
  const auraRef = useRef<HTMLDivElement>(null);
  const sheenRef = useRef<HTMLDivElement>(null);
  const clickRingRef = useRef<HTMLDivElement>(null);
  const clickFlashRef = useRef<HTMLDivElement>(null);
  const sparkRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const ringRefs = useRef<(HTMLDivElement | null)[]>([]);
  const wingRefs = useRef<(HTMLImageElement | null)[]>([]);
  const nibRef = useRef<HTMLImageElement>(null);
  const capRef = useRef<HTMLImageElement>(null);
  const sprintRef = useRef<HTMLImageElement>(null);
  const finalLogoRef = useRef<HTMLImageElement>(null);

  const [btnVisible, setBtnVisible] = useState(false);
  const [btnClicked, setBtnClicked] = useState(false);
  const [logoFallback, setLogoFallback] = useState(false);

  const settledRef = useRef(false);
  const isPlayingRef = useRef(true);
  const snapSoundPlayedRef = useRef(false);
  const clickAnimRafRef = useRef<number | null>(null);
  const navTimerRef = useRef<number | null>(null);
  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;

  const renderClickBurst = (progress: number) => {
    const p = clamp01(progress);
    const rp = easeOutQuint(p);
    const fade = Math.pow(1 - rp, 1.8);

    if (clickRingRef.current) {
      clickRingRef.current.style.opacity = p > 0 && p < 1 ? String(fade * 0.88) : '0';
      clickRingRef.current.style.transform = `scale(${lerp(0.35, 18.5, rp)})`;
    }
    if (clickFlashRef.current) {
      clickFlashRef.current.style.opacity =
        p > 0 && p < 1 ? String(Math.pow(1 - rp, 2.4) * 0.78) : '0';
    }
    sparkRefs.current.forEach((sp, idx) => {
      if (!sp) return;
      const angle = idx * 45 + 18;
      const dist = lerp(12, 128, rp);
      const scX = lerp(1.25, 0.2, rp);
      sp.style.opacity = p > 0 && p < 1 ? String(fade * 0.92) : '0';
      sp.style.transform = `rotate(${angle}deg) translate3d(${dist}px, 0, 0) scaleX(${scX})`;
    });
  };

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId: number | null = null;
    const startTime = performance.now();
    settledRef.current = false;
    isPlayingRef.current = true;
    snapSoundPlayedRef.current = false;

    const renderFrame = (t: number) => {
      const poise =
        smootherstep((t - 0.95) / 0.6) * (1 - easeInOutQuint((t - 1.61) / 0.09));
      const settleSpring = t >= 1.7 ? dampedSpring(t - 1.7, 20, 10) : 0;
      const finalAlpha = smoothstep((t - 1.7) / 0.08);
      const partsFadeOut = 1 - smoothstep((t - 1.82) / 0.18);

      // 1. Fountain pen nib + STUDY glides up into sharp focus
      if (nibRef.current) {
        const nibP = easeOutQuart((t - 0.04) / 0.78);
        const nibOp = smoothstep((t - 0.04) / 0.36) * partsFadeOut;
        nibRef.current.style.opacity = String(nibOp);
        nibRef.current.style.filter = `blur(${lerp(4, 0, nibP).toFixed(2)}px)`;
        nibRef.current.style.transform = `translate3d(${(-3 * poise).toFixed(2)}px, ${(
          lerp(36, 0, nibP) +
          poise * 3
        ).toFixed(2)}px, 0) scale(${(lerp(0.94, 1, nibP) + poise * 0.018).toFixed(4)})`;
      }

      // 2. Five golden sprint wings unfurl sequentially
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
        w.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(
          2
        )}px, 0) rotate(${rot.toFixed(2)}deg) scale(${sc.toFixed(4)})`;
      });

      // 3. Graduation cap floats into poise, then snaps decisively down onto nib at 1.70s
      if (capRef.current) {
        const capAppear = easeOutQuart((t - 0.38) / 0.68);
        const capSnap = easeInOutQuint((t - 1.62) / 0.08);
        const hoverWave = Math.sin(t * 4.2) * 2.2 * (1 - capSnap) * capAppear;
        const capY =
          lerp(-56, -28, capAppear) * (1 - capSnap) + hoverWave + settleSpring * 2.8;
        const capRot = lerp(-6, -2.8, capAppear) * (1 - capSnap);
        const capScale = lerp(1.06, 1.035, capAppear) * (1 - capSnap) + capSnap;
        capRef.current.style.opacity = String(
          smoothstep((t - 0.38) / 0.28) * partsFadeOut
        );
        capRef.current.style.transform = `translate3d(0, ${capY.toFixed(
          2
        )}px, 0) scale(${capScale.toFixed(4)}) rotate(${capRot.toFixed(2)}deg)`;
      }

      // 4. SPRINT wordmark glides into lock at 1.70s
      if (sprintRef.current) {
        const sprintP = easeOutQuart((t - 1.65) / 0.22);
        const sprintOp = smoothstep((t - 1.65) / 0.08) * partsFadeOut;
        sprintRef.current.style.opacity = String(sprintOp);
        sprintRef.current.style.transform = `translate3d(${lerp(
          -18,
          0,
          sprintP
        ).toFixed(2)}px, 0, 0) scale(${lerp(0.95, 1, sprintP).toFixed(4)})`;
      }

      // 5. Unified Master Logo snaps in with critically damped spring + living breath
      if (finalLogoRef.current) {
        if (t >= 1.7) {
          const idleBreath =
            t >= 2.2
              ? Math.sin((t - 2.2) * 1.8) * 0.008 * smoothstep((t - 2.2) / 0.8)
              : 0;
          const snapScale = 1 + settleSpring * 0.032 + idleBreath;
          const flashBright = 1 + Math.max(0, 1 - (t - 1.7) / 0.22) * 0.32;
          finalLogoRef.current.style.opacity = String(finalAlpha);
          finalLogoRef.current.style.transform = `scale(${snapScale.toFixed(4)})`;
          finalLogoRef.current.style.filter = `brightness(${flashBright.toFixed(
            3
          )}) drop-shadow(0 12px 24px rgba(18, 22, 31, 0.14))`;
        } else {
          finalLogoRef.current.style.opacity = '0';
        }
      }

      // 6. Diagonal sheen sweep across glass squircle (0.90s -> 1.74s)
      if (sheenRef.current) {
        if (t >= 0.9 && t <= 1.74) {
          const sp = smoothstep((t - 0.9) / 0.84);
          sheenRef.current.style.opacity = (Math.sin(sp * Math.PI) * 0.78).toFixed(3);
          sheenRef.current.style.transform = `translate3d(${lerp(
            -90,
            95,
            sp
          ).toFixed(2)}%, 0, 0)`;
        } else {
          sheenRef.current.style.opacity = '0';
        }
      }

      // 7. At 1.70s click burst & plaque recoil
      if (t >= 1.7 && !snapSoundPlayedRef.current) {
        snapSoundPlayedRef.current = true;
      }

      if (t >= 1.7 && t <= 2.38) {
        renderClickBurst((t - 1.7) / 0.68);
      } else if (t < 1.7) {
        renderClickBurst(0);
      }

      if (plaqueRef.current) {
        const plaqueRecoil =
          t >= 1.7 && t <= 2.15 ? dampedSpring(t - 1.7, 16, 11) : 0;
        plaqueRef.current.style.transform = `translate3d(0, ${(
          plaqueRecoil * 4.5
        ).toFixed(2)}px, 0) scale(${(1 - plaqueRecoil * 0.016).toFixed(4)})`;
      }

      // 8. Ambient aura glow envelope
      if (auraRef.current) {
        const envFallback =
          t < 1.15
            ? smoothstep(t / 1.15) * 0.65
            : Math.max(0, 0.85 * Math.exp(-(t - 1.15) * 0.62));
        auraRef.current.style.opacity = clamp01(envFallback * 0.88).toFixed(3);
        auraRef.current.style.transform = `scale(${(0.78 + envFallback * 0.32).toFixed(
          3
        )})`;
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
        const idleWave =
          t >= 2.2
            ? Math.sin((t - 2.2) * 1.6 - i * 0.45) *
              0.009 *
              smoothstep((t - 2.2) / 0.8)
            : 0;
        const sc =
          lerp(0.92, 1, easeOutQuart((t - i * 0.065) / 0.85)) * poiseTighten +
          rippleSpring * 0.022 +
          idleWave;
        ring.style.opacity = clamp01(baseOpacity + rippleFlash * 0.24).toFixed(3);
        ring.style.transform = `scale(${sc.toFixed(4)})`;
        ring.style.borderColor = `rgba(255, 250, 236, ${(
          0.34 +
          rippleFlash * 0.46 -
          i * 0.02
        ).toFixed(3)})`;
      });

      if (t >= 1.85) {
        setBtnVisible(true);
      }

      if (t >= 2.25 && !settledRef.current) {
        settledRef.current = true;
        if (plaqueRef.current) {
          plaqueRef.current.style.cursor = 'pointer';
        }
      }

      // Keep subtle living breath running while on intro screen
      if (isPlayingRef.current) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const tick = () => {
      const elapsed = (performance.now() - startTime) / 1000;
      renderFrame(elapsed);
    };

    if (prefersReduced) {
      renderFrame(2.5);
      setBtnVisible(true);
      settledRef.current = true;
      isPlayingRef.current = false;
      if (plaqueRef.current) plaqueRef.current.style.cursor = 'pointer';
    } else {
      rafId = requestAnimationFrame(tick);
    }

    return () => {
      isPlayingRef.current = false;
      if (rafId !== null) cancelAnimationFrame(rafId);
      if (clickAnimRafRef.current !== null)
        cancelAnimationFrame(clickAnimRafRef.current);
      if (navTimerRef.current !== null) window.clearTimeout(navTimerRef.current);
    };
  }, []);

  const handlePlaqueClick = () => {
    if (!settledRef.current) return;
    playClickSnap(soundEnabledRef.current);
    if (clickAnimRafRef.current !== null) {
      cancelAnimationFrame(clickAnimRafRef.current);
    }
    const start = performance.now();
    const step = (now: number) => {
      const elapsed = (now - start) / 1000;
      const p = clamp01(elapsed / 0.58);
      renderClickBurst(p);
      const spring = dampedSpring(elapsed, 18, 10);
      if (plaqueRef.current) {
        plaqueRef.current.style.transform = `translate3d(0, ${(spring * 4).toFixed(
          2
        )}px, 0) scale(${(1 - spring * 0.018).toFixed(4)})`;
      }
      if (finalLogoRef.current) {
        finalLogoRef.current.style.transform = `scale(${(
          1 +
          spring * 0.038
        ).toFixed(4)})`;
      }
      if (p < 1) {
        clickAnimRafRef.current = requestAnimationFrame(step);
      } else {
        if (plaqueRef.current) {
          plaqueRef.current.style.transform = 'translate3d(0, 0, 0) scale(1)';
        }
        if (finalLogoRef.current) {
          finalLogoRef.current.style.transform = 'scale(1)';
        }
      }
    };
    clickAnimRafRef.current = requestAnimationFrame(step);
  };

  const handleStartClick = () => {
    if (btnClicked) return;
    playClickSnap(soundEnabledRef.current);
    setBtnClicked(true);
    navTimerRef.current = window.setTimeout(() => {
      onStartStudying();
    }, 340);
  };

  const wings = [
    INTRO_ASSETS.wing1,
    INTRO_ASSETS.wing2,
    INTRO_ASSETS.wing3,
    INTRO_ASSETS.wing4,
    INTRO_ASSETS.wing5,
  ];

  return (
    <div className="relative w-full min-h-screen overflow-hidden">
      {/* Concentric Squircle-in-Squircle Tunnel Field */}
      <div className="ss-squircle-field" aria-hidden="true">
        {Array.from({ length: 10 }, (_, i) => {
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

      {/* Main Intro Stage */}
      <main className="fixed inset-0 z-10 flex flex-col items-center justify-center p-8">
        <div
          ref={plaqueRef}
          onClick={handlePlaqueClick}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              handlePlaqueClick();
            }
          }}
          role="button"
          tabIndex={0}
          aria-label="StudySprint emblem — click for ripple pulse"
          className="ss-glass-plaque focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#12161f]"
        >
          <div ref={auraRef} className="ss-audio-aura" />
          <div ref={sheenRef} className="ss-sheen-sweep" />
          <div ref={clickRingRef} className="ss-click-ring" />
          <div ref={clickFlashRef} className="ss-click-flash" />
          <div className="ss-click-sparks" aria-hidden="true">
            {Array.from({ length: 8 }, (_, idx) => (
              <span
                key={idx}
                ref={(el) => {
                  sparkRefs.current[idx] = el;
                }}
                className="ss-click-spark"
              />
            ))}
          </div>

          {/* Layered Logo Rig */}
          <div className="ss-logo-rig" aria-label="StudySprint animated logo">
            {!logoFallback ? (
              <>
                {wings.map((src, i) => (
                  <img
                    key={i}
                    ref={(el) => {
                      wingRefs.current[i] = el;
                    }}
                    className="ss-logo-layer ss-wing"
                    src={src}
                    alt=""
                    referrerPolicy="no-referrer"
                    onError={() => setLogoFallback(true)}
                  />
                ))}
                <img
                  ref={nibRef}
                  className="ss-logo-layer ss-nib"
                  src={INTRO_ASSETS.nib}
                  alt=""
                  referrerPolicy="no-referrer"
                  onError={() => setLogoFallback(true)}
                />
                <img
                  ref={capRef}
                  className="ss-logo-layer ss-cap"
                  src={INTRO_ASSETS.cap}
                  alt=""
                  referrerPolicy="no-referrer"
                  onError={() => setLogoFallback(true)}
                />
                <img
                  ref={sprintRef}
                  className="ss-logo-layer ss-sprint"
                  src={INTRO_ASSETS.sprint}
                  alt=""
                  referrerPolicy="no-referrer"
                  onError={() => setLogoFallback(true)}
                />
                <img
                  ref={finalLogoRef}
                  className="ss-logo-layer ss-final-logo"
                  src={INTRO_ASSETS.finalLogo}
                  alt="StudySprint"
                  referrerPolicy="no-referrer"
                  onError={() => setLogoFallback(true)}
                />
              </>
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center text-center select-none">
                <div className="font-display text-5xl sm:text-6xl font-bold tracking-tight text-[#12161f]">
                  Study
                </div>
                <div className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-[#c97f00] -mt-1">
                  Sprint
                </div>
              </div>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={handleStartClick}
          className={`ss-overview-btn ${btnVisible ? 'is-visible' : ''} ${
            btnClicked ? 'is-clicked' : ''
          }`}
          aria-label="Start Studying"
        >
          <span className="ss-btn-ripple" aria-hidden="true" />
          <span className="ss-btn-text-wrap">
            <span className="ss-actual-text">&nbsp;Start Studying&nbsp;</span>
            <span aria-hidden="true" className="ss-hover-text">
              &nbsp;Start Studying&nbsp;
            </span>
          </span>
        </button>
      </main>
    </div>
  );
}

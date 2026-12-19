import { INTRO_ASSETS } from "@/data/introAssets";

export const INTRO_AUDIO_DURATION_S = 5.8;

let introAudioEl: HTMLAudioElement | null = null;
let fadeTimer: number | null = null;
let fadeRaf: number | null = null;

let sharedCtx: AudioContext | null = null;
let sharedCompressor: DynamicsCompressorNode | null = null;
let sharedMasterBus: GainNode | null = null;

function clearFade(): void {
  if (fadeTimer !== null) {
    window.clearTimeout(fadeTimer);
    fadeTimer = null;
  }
  if (fadeRaf !== null) {
    cancelAnimationFrame(fadeRaf);
    fadeRaf = null;
  }
}

function getOrCreateIntroAudio(): HTMLAudioElement | null {
  if (typeof window === "undefined" || typeof Audio === "undefined") return null;
  if (!introAudioEl) {
    const audio = new Audio(INTRO_ASSETS.introAudio);
    audio.preload = "auto";
    audio.loop = false;
    audio.volume = 1;
    audio.muted = false;
    audio.setAttribute("playsinline", "true");
    audio.setAttribute("webkit-playsinline", "true");
    try {
      audio.load();
    } catch {
      // Ignore preload errors on restricted environments.
    }
    introAudioEl = audio;
  }
  return introAudioEl;
}

/**
 * Eagerly initializes and buffers the single intro MP3 track.
 */
export function preloadIntroAudio(): void {
  getOrCreateIntroAudio();
}

/**
 * Starts `StudySprintIntroFinal_621d1570.mp3` from 0.00s at full volume (1.0).
 * Returns the HTMLAudioElement when playback actually starts so the visual
 * animation clock can read `audio.currentTime` directly, or `null` if muted
 * or blocked by browser autoplay rules.
 */
export async function playIntroTrack(enabled = true): Promise<HTMLAudioElement | null> {
  if (!enabled) {
    stopIntroTrack(0);
    return null;
  }

  const audio = getOrCreateIntroAudio();
  if (!audio) return null;

  clearFade();

  try {
    audio.pause();
    audio.volume = 1;
    audio.muted = false;
    audio.currentTime = 0;
  } catch {
    // Some browsers throw on setting currentTime before metadata loads; play() will start at 0.
  }

  try {
    const playPromise = audio.play();
    if (playPromise !== undefined) {
      let timerId: number | null = null;
      const started = await Promise.race<boolean>([
        playPromise.then(() => true).catch(() => false),
        new Promise<boolean>((resolve) => {
          timerId = window.setTimeout(() => resolve(!audio.paused), 350);
        }),
      ]);
      if (timerId !== null) window.clearTimeout(timerId);
      if (!started || audio.paused) {
        return null;
      }
    }
    return audio;
  } catch {
    return null;
  }
}

/**
 * Prime the intro soundtrack from a trusted user gesture.
 * It plays silently while the logo layers decode, so the later audible start is permitted
 * by browser autoplay policy and can be synchronized to the first visual frame.
 */
export async function primeIntroTrackFromGesture(): Promise<HTMLAudioElement | null> {
  const audio = getOrCreateIntroAudio();
  if (!audio) return null;

  clearFade();

  try {
    audio.pause();
    audio.volume = 1;
    audio.muted = true;
    audio.loop = true;
    audio.currentTime = 0;
  } catch {
    // Metadata may still be loading; play() can start from the beginning.
  }

  try {
    const playPromise = audio.play();
    if (playPromise !== undefined) {
      let timeoutId: number | null = null;
      const started = await Promise.race<boolean>([
        playPromise.then(() => true).catch(() => false),
        new Promise<boolean>((resolve) => {
          timeoutId = window.setTimeout(() => resolve(!audio.paused), 12000);
        }),
      ]);
      if (timeoutId !== null) window.clearTimeout(timeoutId);
      if (!started || audio.paused) {
        audio.loop = false;
        audio.muted = false;
        audio.volume = 1;
        return null;
      }
    }
    return audio;
  } catch {
    audio.loop = false;
    audio.muted = false;
    audio.volume = 1;
    return null;
  }
}

/**
 * Stops and resets `StudySprintIntroFinal_621d1570.mp3`, with an optional smooth fade-out.
 */
export function stopIntroTrack(fadeSeconds = 0.14): void {
  const audio = introAudioEl;
  if (!audio) return;

  clearFade();

  if (fadeSeconds <= 0 || audio.paused || audio.ended) {
    try {
      audio.pause();
      audio.currentTime = 0;
      audio.volume = 1;
      audio.loop = false;
      audio.muted = false;
    } catch {
      // Ignore media errors on teardown.
    }
    return;
  }

  const startVol = audio.volume;
  const startTime = performance.now();
  const durationMs = Math.max(40, fadeSeconds * 1000);

  const finalize = () => {
    clearFade();
    try {
      audio.pause();
      audio.currentTime = 0;
      audio.volume = 1;
      audio.loop = false;
      audio.muted = false;
    } catch {
      // Ignore media errors on teardown.
    }
  };

  const step = (now: number) => {
    const progress = Math.min(1, (now - startTime) / durationMs);
    try {
      audio.volume = Math.max(0, startVol * (1 - progress));
    } catch {
      // Volume may be read-only on iOS Safari; timeout still pauses cleanly.
    }
    if (progress < 1 && !audio.paused) {
      fadeRaf = requestAnimationFrame(step);
    } else {
      finalize();
    }
  };

  fadeRaf = requestAnimationFrame(step);
  fadeTimer = window.setTimeout(finalize, durationMs + 40);
}

/**
 * Smooth ambient aura envelope measured directly from `StudySprintIntroFinal_621d1570.mp3`:
 *  - 0.00s -> 1.15s: rising swell peaking at 1.15s
 *  - 1.15s -> 1.70s: sustained poise tension
 *  - 1.70s -> 1.86s: fast fade-out handoff
 *  - 1.86s -> 2.10s: clean breath silence
 *  - 2.12s -> 5.80s: jingle impact and warm decay to rest
 */
export function getIntroAudioEnvelope(t: number): number {
  if (t <= 0) return 0;
  if (t < 1.15) {
    const x = t / 1.15;
    return x * x * (3 - 2 * x) * 0.85;
  }
  if (t < 1.7) {
    const x = (t - 1.15) / 0.55;
    return 0.85 - x * 0.23;
  }
  if (t < 1.88) {
    const x = (t - 1.7) / 0.18;
    return 0.62 * Math.max(0, 1 - x * x);
  }
  if (t < 2.1) {
    return 0;
  }
  if (t < 2.18) {
    const x = (t - 2.1) / 0.08;
    return x * 0.72;
  }
  if (t < INTRO_AUDIO_DURATION_S) {
    return 0.72 * Math.exp(-(t - 2.18) * 1.15);
  }
  return 0;
}

// ---------------------------------------------------------------------------
// Post-intro UI interaction tones (emblem pulse tap & Start Studying click)
// ---------------------------------------------------------------------------

function ensureUiAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AudioCtor =
    window.AudioContext ||
    (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtor) return null;

  try {
    if (!sharedCtx || (sharedCtx.state as string) === "closed") {
      sharedCtx = new AudioCtor();

      sharedCompressor = sharedCtx.createDynamicsCompressor();
      sharedCompressor.threshold.setValueAtTime(-10, sharedCtx.currentTime);
      sharedCompressor.knee.setValueAtTime(14, sharedCtx.currentTime);
      sharedCompressor.ratio.setValueAtTime(4, sharedCtx.currentTime);
      sharedCompressor.attack.setValueAtTime(0.008, sharedCtx.currentTime);
      sharedCompressor.release.setValueAtTime(0.18, sharedCtx.currentTime);

      sharedMasterBus = sharedCtx.createGain();
      sharedMasterBus.gain.setValueAtTime(1.1, sharedCtx.currentTime);

      sharedMasterBus.connect(sharedCompressor);
      sharedCompressor.connect(sharedCtx.destination);
    }
    const state = sharedCtx.state as string;
    if (state === "suspended" || state === "interrupted") {
      void sharedCtx.resume().catch(() => {});
    }
    return sharedCtx;
  } catch {
    return null;
  }
}

export function playClickSnap(enabled = true): void {
  if (!enabled) return;
  const ctx = ensureUiAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const dest = sharedMasterBus ?? ctx.destination;

  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  oscillator.type = "triangle";
  oscillator.frequency.setValueAtTime(520, now);
  oscillator.frequency.exponentialRampToValueAtTime(1040, now + 0.04);
  oscillator.frequency.exponentialRampToValueAtTime(660, now + 0.22);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.09, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
  oscillator.connect(gain);
  gain.connect(dest);
  oscillator.start(now);
  oscillator.stop(now + 0.36);

  const shimmer = ctx.createOscillator();
  const shimmerGain = ctx.createGain();
  shimmer.type = "sine";
  shimmer.frequency.setValueAtTime(1320, now + 0.02);
  shimmerGain.gain.setValueAtTime(0.0001, now + 0.02);
  shimmerGain.gain.linearRampToValueAtTime(0.045, now + 0.045);
  shimmerGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);
  shimmer.connect(shimmerGain);
  shimmerGain.connect(dest);
  shimmer.start(now + 0.02);
  shimmer.stop(now + 0.5);
}

/**
 * Warm ascending glass chord played when entering the StudySprint workspace.
 */
export function playStartChime(enabled = true): void {
  if (!enabled) return;
  const ctx = ensureUiAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const dest = sharedMasterBus ?? ctx.destination;
  const notes = [392.0, 493.88, 587.33, 783.99];

  notes.forEach((freq, idx) => {
    const start = now + idx * 0.048;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = idx === notes.length - 1 ? "triangle" : "sine";
    osc.frequency.setValueAtTime(freq, start);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.004, start + 0.38);

    const peak = idx === notes.length - 1 ? 0.064 : 0.056;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(peak, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.6);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(start);
    osc.stop(start + 0.64);
  });
}

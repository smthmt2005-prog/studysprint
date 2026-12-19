/**
 * Causal, unobtrusive Web Audio feedback (Apple Design §13: Causality, Harmony, Utility).
 * Synthesizes crisp, gentle acoustic tones strictly in response to meaningful user commits
 * or focus interval completions when soundEffects is enabled.
 */

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx || (audioCtx.state as string) === "closed") {
    audioCtx = new Ctor();
  }
  const state = audioCtx.state as string;
  if (state === "suspended" || state === "interrupted") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function playSoftCommitTone(enabled: boolean): void {
  if (!enabled) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(523.25, now); // C5
    osc.frequency.exponentialRampToValueAtTime(659.25, now + 0.09); // E5

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.045, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);
  } catch {
    // Audio unavailable or blocked by autoplay policy
  }
}

export function playTimerCompleteChime(enabled: boolean): void {
  if (!enabled) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99]; // C5 - E5 - G5 warm triad
    notes.forEach((freq, i) => {
      const start = now + i * 0.11;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.055, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.45);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.48);
    });
  } catch {
    // Ignore audio error
  }
}

export type AchievementRarityKey =
  | "common"
  | "uncommon"
  | "rare"
  | "epic"
  | "legendary"
  | "mythic"
  | "secret";

function playTone(
  ctx: AudioContext,
  dest: AudioNode,
  freq: number,
  start: number,
  duration: number,
  peak: number,
  type: OscillatorType = "sine",
  detune = 0,
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (detune !== 0) osc.detune.setValueAtTime(detune, start);

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), start + Math.min(0.055, duration * 0.14));
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  osc.connect(gain);
  gain.connect(dest);
  osc.start(start);
  osc.stop(start + duration + 0.04);
}

let activeAchievementGain: GainNode | null = null;

export function stopAchievementChime(): void {
  try {
    if (!activeAchievementGain || !audioCtx) return;
    const prev = activeAchievementGain;
    activeAchievementGain = null;
    const now = audioCtx.currentTime;
    prev.gain.cancelScheduledValues(now);
    prev.gain.setValueAtTime(Math.max(0.0001, prev.gain.value), now);
    prev.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    window.setTimeout(() => {
      try {
        prev.disconnect();
      } catch {
        // Already disconnected
      }
    }, 180);
  } catch {
    activeAchievementGain = null;
  }
}

/**
 * Synthesizes a minimal, museum-grade acoustic harmonic signature scaled by rarity tier.
 * Pure Web Audio API (no external files), gently low-pass filtered with clean voice stealing
 * so rapid preview navigation never muddies overlapping chords.
 */
export function playAchievementChime(rarity: string, enabled: boolean): void {
  stopAchievementChime();
  if (!enabled) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const key = (rarity.toLowerCase() as AchievementRarityKey) || "common";

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.exponentialRampToValueAtTime(0.86, now + 0.025);
    activeAchievementGain = master;

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(key === "secret" || key === "mythic" ? 3600 : 4200, now);
    filter.Q.setValueAtTime(0.7, now);
    filter.connect(master);
    master.connect(ctx.destination);

    switch (key) {
      case "common": {
        playTone(ctx, filter, 523.25, now + 0.06, 0.9, 0.048, "sine");
        playTone(ctx, filter, 783.99, now + 0.18, 1.1, 0.04, "triangle");
        break;
      }
      case "uncommon": {
        playTone(ctx, filter, 587.33, now + 0.05, 1.15, 0.045, "sine");
        playTone(ctx, filter, 880.0, now + 0.17, 1.3, 0.038, "triangle");
        playTone(ctx, filter, 1318.51, now + 0.32, 1.4, 0.025, "sine");
        break;
      }
      case "rare": {
        playTone(ctx, filter, 329.63, now + 0.04, 1.75, 0.042, "sine");
        playTone(ctx, filter, 659.25, now + 0.14, 1.45, 0.036, "triangle");
        playTone(ctx, filter, 987.77, now + 0.27, 1.55, 0.03, "sine");
        playTone(ctx, filter, 1479.98, now + 0.42, 1.85, 0.022, "sine", 4);
        break;
      }
      case "epic": {
        playTone(ctx, filter, 110.0, now + 0.02, 2.15, 0.065, "sine");
        playTone(ctx, filter, 329.63, now + 0.12, 1.75, 0.038, "sine");
        playTone(ctx, filter, 523.25, now + 0.25, 1.75, 0.034, "triangle");
        playTone(ctx, filter, 783.99, now + 0.4, 1.95, 0.028, "sine");
        playTone(ctx, filter, 987.77, now + 0.56, 2.1, 0.022, "sine", -3);
        break;
      }
      case "legendary": {
        playTone(ctx, filter, 130.81, now + 0.02, 2.75, 0.072, "sine");
        playTone(ctx, filter, 196.0, now + 0.04, 2.55, 0.042, "triangle");
        playTone(ctx, filter, 523.25, now + 0.16, 1.95, 0.036, "sine");
        playTone(ctx, filter, 659.25, now + 0.28, 2.05, 0.034, "triangle");
        playTone(ctx, filter, 783.99, now + 0.42, 2.15, 0.032, "sine");
        playTone(ctx, filter, 987.77, now + 0.56, 2.35, 0.026, "sine");
        playTone(ctx, filter, 1174.66, now + 0.72, 2.55, 0.022, "sine", 4);
        break;
      }
      case "mythic": {
        const sub = ctx.createOscillator();
        const subGain = ctx.createGain();
        sub.type = "sine";
        sub.frequency.setValueAtTime(98.0, now);
        sub.frequency.exponentialRampToValueAtTime(49.0, now + 0.68);
        subGain.gain.setValueAtTime(0.0001, now);
        subGain.gain.exponentialRampToValueAtTime(0.11, now + 0.045);
        subGain.gain.exponentialRampToValueAtTime(0.0001, now + 2.5);
        sub.connect(subGain);
        subGain.connect(master);
        sub.start(now);
        sub.stop(now + 2.6);

        playTone(ctx, filter, 146.83, now + 0.1, 2.9, 0.052, "triangle");
        playTone(ctx, filter, 369.99, now + 0.25, 2.45, 0.034, "sine");
        playTone(ctx, filter, 440.0, now + 0.39, 2.45, 0.032, "sine");
        playTone(ctx, filter, 587.33, now + 0.53, 2.55, 0.034, "triangle");
        playTone(ctx, filter, 739.99, now + 0.67, 2.65, 0.028, "sine", 3);
        playTone(ctx, filter, 1108.73, now + 0.84, 2.9, 0.02, "sine", -4);
        break;
      }
      case "secret": {
        const sub = ctx.createOscillator();
        const subGain = ctx.createGain();
        sub.type = "sine";
        sub.frequency.setValueAtTime(123.47, now);
        sub.frequency.exponentialRampToValueAtTime(61.74, now + 0.82);
        subGain.gain.setValueAtTime(0.0001, now);
        subGain.gain.exponentialRampToValueAtTime(0.1, now + 0.16);
        subGain.gain.exponentialRampToValueAtTime(0.0001, now + 2.9);
        sub.connect(subGain);
        subGain.connect(master);
        sub.start(now);
        sub.stop(now + 3.0);

        playTone(ctx, filter, 311.13, now + 0.08, 2.75, 0.03, "sine", -5);
        playTone(ctx, filter, 466.16, now + 0.32, 2.65, 0.032, "sine", 3);
        playTone(ctx, filter, 554.37, now + 0.52, 2.65, 0.03, "triangle");
        playTone(ctx, filter, 739.99, now + 0.7, 2.75, 0.028, "sine", 4);
        playTone(ctx, filter, 987.77, now + 0.9, 3.0, 0.024, "sine", -3);
        playTone(ctx, filter, 1975.53, now + 1.08, 2.75, 0.012, "sine");
        break;
      }
    }
  } catch {
    // Ignore audio error
  }
}

export function playXPGainChime(enabled: boolean): void {
  if (!enabled) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    playTone(ctx, ctx.destination, 587.33, now, 0.22, 0.032, "sine"); // D5
    playTone(ctx, ctx.destination, 880.0, now + 0.065, 0.34, 0.026, "triangle"); // A5
  } catch {
    // Audio unavailable or blocked
  }
}

export function playLevelUpChime(enabled: boolean): void {
  if (!enabled) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [440.0, 554.37, 659.25, 880.0]; // A4 major warm ascent
    notes.forEach((freq, i) => {
      playTone(ctx, ctx.destination, freq, now + i * 0.085, 0.65, 0.04, i % 2 === 0 ? "sine" : "triangle");
    });
  } catch {
    // Audio unavailable or blocked
  }
}



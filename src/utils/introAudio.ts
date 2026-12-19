let sharedCtx: AudioContext | null = null;
let sharedAnalyser: AnalyserNode | null = null;
let sharedCompressor: DynamicsCompressorNode | null = null;
let sharedMasterBus: GainNode | null = null;
let freqData: Uint8Array<ArrayBuffer> | null = null;
let activeSwellGain: GainNode | null = null;
let activeSwellNodes: AudioScheduledSourceNode[] = [];
let noiseBuffer: AudioBuffer | null = null;
let unlockListenersInstalled = false;
let silentBufferPlayed = false;

function isCtxRunning(ctx: AudioContext): boolean {
  return (ctx.state as string) === "running";
}

function isCtxResumable(ctx: AudioContext): boolean {
  const s = ctx.state as string;
  return s === "suspended" || s === "interrupted";
}

function playSilentUnlockBuffer(ctx: AudioContext): void {
  if (silentBufferPlayed) return;
  try {
    const buffer = ctx.createBuffer(1, 1, Math.max(22050, ctx.sampleRate || 44100));
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.value = 0.0001;
    source.connect(gain);
    gain.connect(ctx.destination);
    source.start(0);
    silentBufferPlayed = true;
  } catch {
    // Ignore if blocked before gesture.
  }
}

function installGlobalUnlockListeners(): void {
  if (unlockListenersInstalled || typeof window === "undefined") return;
  unlockListenersInstalled = true;

  const unlock = () => {
    const ctx = ensureContext();
    if (!ctx) return;
    if (isCtxResumable(ctx)) {
      void ctx.resume().then(() => playSilentUnlockBuffer(ctx)).catch(() => {});
    } else if (isCtxRunning(ctx)) {
      playSilentUnlockBuffer(ctx);
    }
    if (isCtxRunning(ctx) && silentBufferPlayed) {
      cleanup();
    }
  };

  const cleanup = () => {
    window.removeEventListener("pointerdown", unlock, true);
    window.removeEventListener("touchstart", unlock, true);
    window.removeEventListener("mousedown", unlock, true);
    window.removeEventListener("keydown", unlock, true);
    unlockListenersInstalled = false;
  };

  window.addEventListener("pointerdown", unlock, { capture: true, passive: true });
  window.addEventListener("touchstart", unlock, { capture: true, passive: true });
  window.addEventListener("mousedown", unlock, { capture: true, passive: true });
  window.addEventListener("keydown", unlock, { capture: true, passive: true });
}

function ensureContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AudioCtor =
    window.AudioContext ||
    (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtor) return null;

  try {
    if (!sharedCtx || (sharedCtx.state as string) === "closed") {
      sharedCtx = new AudioCtor();
      silentBufferPlayed = false;

      // Gentle master limiter so swell + jingle sound full on phone speakers without clipping
      sharedCompressor = sharedCtx.createDynamicsCompressor();
      sharedCompressor.threshold.setValueAtTime(-10, sharedCtx.currentTime);
      sharedCompressor.knee.setValueAtTime(14, sharedCtx.currentTime);
      sharedCompressor.ratio.setValueAtTime(4, sharedCtx.currentTime);
      sharedCompressor.attack.setValueAtTime(0.008, sharedCtx.currentTime);
      sharedCompressor.release.setValueAtTime(0.18, sharedCtx.currentTime);

      sharedMasterBus = sharedCtx.createGain();
      sharedMasterBus.gain.setValueAtTime(1.15, sharedCtx.currentTime);

      sharedAnalyser = sharedCtx.createAnalyser();
      sharedAnalyser.fftSize = 128;
      sharedAnalyser.smoothingTimeConstant = 0.84;

      sharedMasterBus.connect(sharedCompressor);
      sharedCompressor.connect(sharedAnalyser);
      sharedAnalyser.connect(sharedCtx.destination);

      freqData = new Uint8Array(new ArrayBuffer(sharedAnalyser.frequencyBinCount));
    }
    installGlobalUnlockListeners();
    return sharedCtx;
  } catch {
    return null;
  }
}

function getDestination(ctx: AudioContext): AudioNode {
  return sharedMasterBus ?? sharedAnalyser ?? ctx.destination;
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) {
    return noiseBuffer;
  }
  const length = Math.floor(ctx.sampleRate * 2.1);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  noiseBuffer = buffer;
  return buffer;
}

export function stopIntroSwell(fadeSeconds = 0.16): void {
  const ctx = sharedCtx;
  const gain = activeSwellGain;
  const nodes = activeSwellNodes;
  activeSwellGain = null;
  activeSwellNodes = [];

  if (!ctx || !gain) return;
  const now = ctx.currentTime;
  try {
    gain.gain.cancelScheduledValues(now);
    const current = Math.max(0.0001, gain.gain.value);
    gain.gain.setValueAtTime(current, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(0.03, fadeSeconds));
  } catch {
    // Ignore scheduling errors on closed contexts.
  }

  for (const node of nodes) {
    try {
      node.stop(now + Math.max(0.05, fadeSeconds + 0.04));
    } catch {
      // Already stopped.
    }
  }
}

/**
 * Attempts to resume the shared AudioContext (including iOS "interrupted" state).
 * Returns true if audio is ready immediately, or false if autoplay is blocked.
 */
export async function unlockIntroAudio(): Promise<boolean> {
  const ctx = ensureContext();
  if (!ctx) return false;
  if (isCtxRunning(ctx)) {
    playSilentUnlockBuffer(ctx);
    return true;
  }
  try {
    await Promise.race([
      ctx.resume(),
      new Promise<void>((resolve) => window.setTimeout(resolve, 140)),
    ]);
    if (isCtxRunning(ctx)) {
      playSilentUnlockBuffer(ctx);
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function isIntroAudioUnlocked(): boolean {
  return sharedCtx !== null && isCtxRunning(sharedCtx);
}

/**
 * Real-time audio energy in [0, 1] used to drive the ambient aura glow behind the logo.
 */
export function getIntroAudioEnergy(): number {
  if (!sharedAnalyser || !freqData || !sharedCtx || !isCtxRunning(sharedCtx)) {
    return 0;
  }
  sharedAnalyser.getByteFrequencyData(freqData);
  let sum = 0;
  const bins = Math.min(24, freqData.length);
  for (let i = 0; i < bins; i++) sum += freqData[i];
  return bins > 0 ? sum / (bins * 255) : 0;
}

/**
 * Plays a warm cinematic swell matching the 0.00s -> 1.70s emergence and poise
 * choreography. Returns false if the browser suspended audio due to autoplay rules.
 */
export async function playIntroSwell(enabled = true): Promise<boolean> {
  if (!enabled) return true;
  const ctx = ensureContext();
  if (!ctx) return false;

  if (isCtxResumable(ctx)) {
    try {
      await Promise.race([
        ctx.resume(),
        new Promise<void>((resolve) => window.setTimeout(resolve, 120)),
      ]);
    } catch {
      return false;
    }
  }
  if (!isCtxRunning(ctx)) return false;

  playSilentUnlockBuffer(ctx);
  stopIntroSwell(0.06);

  const now = ctx.currentTime;
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.0001, now);
  master.gain.exponentialRampToValueAtTime(0.28, now + 1.18);
  master.gain.linearRampToValueAtTime(0.32, now + 1.66);
  master.gain.exponentialRampToValueAtTime(0.0001, now + 1.98);
  master.connect(getDestination(ctx));

  const nodes: AudioScheduledSourceNode[] = [];

  // 1. Sub-warm rising bass tone
  const sub = ctx.createOscillator();
  const subGain = ctx.createGain();
  sub.type = "sine";
  sub.frequency.setValueAtTime(65.41, now); // C2
  sub.frequency.exponentialRampToValueAtTime(98.0, now + 1.65); // G2
  subGain.gain.setValueAtTime(0.42, now);
  sub.connect(subGain);
  subGain.connect(master);
  sub.start(now);
  sub.stop(now + 2.05);
  nodes.push(sub);

  // 2. Lush detuned warm pad fifth (G3 + D4 + A4)
  const freqs = [196.0, 197.4, 293.66, 440.0];
  freqs.forEach((f, idx) => {
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = idx < 2 ? "sawtooth" : "triangle";
    osc.frequency.setValueAtTime(f * 0.94, now);
    osc.frequency.exponentialRampToValueAtTime(f, now + 1.55);

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(240, now);
    filter.frequency.exponentialRampToValueAtTime(idx < 2 ? 1280 : 2300, now + 1.62);
    filter.Q.setValueAtTime(1.3, now);

    g.gain.setValueAtTime(idx < 2 ? 0.16 : 0.14, now);
    osc.connect(filter);
    filter.connect(g);
    g.connect(master);
    osc.start(now);
    osc.stop(now + 2.05);
    nodes.push(osc);
  });

  // 3. Airy rising silk sweep noise
  const noise = ctx.createBufferSource();
  noise.buffer = getNoiseBuffer(ctx);
  const bp = ctx.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.setValueAtTime(360, now);
  bp.frequency.exponentialRampToValueAtTime(2800, now + 1.62);
  bp.Q.setValueAtTime(1.7, now);
  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(0.0001, now);
  noiseGain.gain.exponentialRampToValueAtTime(0.20, now + 1.52);
  noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.78);
  noise.connect(bp);
  bp.connect(noiseGain);
  noiseGain.connect(master);
  noise.start(now);
  noise.stop(now + 1.9);
  nodes.push(noise);

  activeSwellGain = master;
  activeSwellNodes = nodes;
  return true;
}

function scheduleClickJingleVoices(ctx: AudioContext): void {
  stopIntroSwell(0.16);

  const now = ctx.currentTime;
  const dest = getDestination(ctx);

  // Impact thump (clean cinematic hit)
  const thump = ctx.createOscillator();
  const thumpGain = ctx.createGain();
  thump.type = "sine";
  thump.frequency.setValueAtTime(160, now);
  thump.frequency.exponentialRampToValueAtTime(48, now + 0.16);
  thumpGain.gain.setValueAtTime(0.28, now);
  thumpGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
  thump.connect(thumpGain);
  thumpGain.connect(dest);
  thump.start(now);
  thump.stop(now + 0.27);

  // Crisp mechanical lock transient
  const snap = ctx.createOscillator();
  const snapGain = ctx.createGain();
  snap.type = "triangle";
  snap.frequency.setValueAtTime(640, now);
  snap.frequency.exponentialRampToValueAtTime(1280, now + 0.032);
  snap.frequency.exponentialRampToValueAtTime(520, now + 0.14);
  snapGain.gain.setValueAtTime(0.0001, now);
  snapGain.gain.linearRampToValueAtTime(0.115, now + 0.008);
  snapGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.19);
  snap.connect(snapGain);
  snapGain.connect(dest);
  snap.start(now);
  snap.stop(now + 0.21);

  // Signature two-beat warm glass shimmer chord (clearly audible on phone & desktop speakers)
  const hits = [
    { offset: 0.0, freqs: [523.25, 783.99], dur: 0.62, vol: 0.09 },
    { offset: 0.13, freqs: [659.25, 987.77, 1318.5], dur: 1.12, vol: 0.078 },
  ];

  for (const hit of hits) {
    const start = now + hit.offset;
    for (const freq of hit.freqs) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(hit.vol, start + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + hit.dur);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(start);
      osc.stop(start + hit.dur + 0.04);
    }
  }
}

/**
 * Decisive 1.70s lock jingle: crisp low-mid snap + resonant two-note glass chord
 * triggered right when the cap, wings, and SPRINT wordmark lock together.
 */
export function playClickJingle(enabled = true): void {
  if (!enabled) return;
  const ctx = ensureContext();
  if (!ctx) return;

  if (isCtxRunning(ctx)) {
    scheduleClickJingleVoices(ctx);
    return;
  }

  if (isCtxResumable(ctx)) {
    void ctx
      .resume()
      .then(() => {
        if (isCtxRunning(ctx)) scheduleClickJingleVoices(ctx);
      })
      .catch(() => {});
  }
}

export function playClickSnap(enabled = true): void {
  if (!enabled) return;
  const ctx = ensureContext();
  if (!ctx) return;
  if (isCtxResumable(ctx)) void ctx.resume().catch(() => {});

  const now = ctx.currentTime;
  const dest = getDestination(ctx);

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
  const ctx = ensureContext();
  if (!ctx) return;
  if (isCtxResumable(ctx)) void ctx.resume().catch(() => {});

  const now = ctx.currentTime;
  const dest = getDestination(ctx);
  const notes = [392.0, 493.88, 587.33, 783.99]; // G major warm glass lift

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

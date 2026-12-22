export type FeedbackKind = "light" | "tap" | "medium" | "shutter" | "success" | "delete";

export interface TactilePrefs {
  soundEnabled: boolean;
  hapticsEnabled: boolean;
}

const STORAGE_KEY = "makanpadia_tactile_prefs";
const DEFAULT_PREFS: TactilePrefs = {
  soundEnabled: true,
  hapticsEnabled: true,
};

const DEDUPE_WINDOW_MS = 32;
const OVERRIDE_KINDS: ReadonlySet<FeedbackKind> = new Set<FeedbackKind>([
  "shutter",
  "success",
  "delete",
]);

const VIBRATION_PATTERNS: Record<FeedbackKind, number | number[]> = {
  light: 6,
  tap: 9,
  medium: 15,
  shutter: [12, 22, 8],
  success: [10, 32, 18],
  delete: [18, 35, 10],
};

let cachedPrefs: TactilePrefs | null = null;
const listeners = new Set<(prefs: TactilePrefs) => void>();
let storageListenerAttached = false;

let audioCtx: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;
let audioPrimed = false;

let iosHapticLabel: HTMLLabelElement | null = null;
let isDispatchingIosHaptic = false;

let lastTriggerMs = -Infinity;
let lastTriggerKind: FeedbackKind | null = null;

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

function readStoredPrefs(): TactilePrefs {
  if (!isBrowser()) return { ...DEFAULT_PREFS };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    const parsed = JSON.parse(raw) as Partial<TactilePrefs> | null;
    if (!parsed || typeof parsed !== "object") return { ...DEFAULT_PREFS };
    return {
      soundEnabled:
        typeof parsed.soundEnabled === "boolean"
          ? parsed.soundEnabled
          : DEFAULT_PREFS.soundEnabled,
      hapticsEnabled:
        typeof parsed.hapticsEnabled === "boolean"
          ? parsed.hapticsEnabled
          : DEFAULT_PREFS.hapticsEnabled,
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

function notifyListeners(prefs: TactilePrefs): void {
  for (const listener of listeners) {
    try {
      listener({ ...prefs });
    } catch {
      // Ignore individual subscriber errors
    }
  }
}

function handleStorageEvent(event: StorageEvent): void {
  if (event.key !== STORAGE_KEY) return;
  cachedPrefs = readStoredPrefs();
  notifyListeners(cachedPrefs);
}

export function getTactilePrefs(): TactilePrefs {
  if (!isBrowser()) return { ...DEFAULT_PREFS };
  if (!cachedPrefs) {
    cachedPrefs = readStoredPrefs();
  }
  return { ...cachedPrefs };
}

export function setTactilePrefs(patch: Partial<TactilePrefs>): TactilePrefs {
  const current = getTactilePrefs();
  const next: TactilePrefs = {
    soundEnabled:
      typeof patch.soundEnabled === "boolean" ? patch.soundEnabled : current.soundEnabled,
    hapticsEnabled:
      typeof patch.hapticsEnabled === "boolean" ? patch.hapticsEnabled : current.hapticsEnabled,
  };

  cachedPrefs = next;

  if (isBrowser()) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore private browsing or quota errors
    }
  }

  notifyListeners(next);
  return { ...next };
}

export function subscribeTactilePrefs(listener: (prefs: TactilePrefs) => void): () => void {
  listeners.add(listener);

  if (isBrowser() && !storageListenerAttached) {
    window.addEventListener("storage", handleStorageEvent);
    storageListenerAttached = true;
  }

  return () => {
    listeners.delete(listener);
    if (isBrowser() && storageListenerAttached && listeners.size === 0) {
      window.removeEventListener("storage", handleStorageEvent);
      storageListenerAttached = false;
    }
  };
}

function getAudioContextCtor(): typeof AudioContext | null {
  if (!isBrowser()) return null;
  const w = window as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

function getOrCreateAudioContext(): AudioContext | null {
  if (!isBrowser()) return null;
  if (audioCtx && audioCtx.state !== "closed") {
    return audioCtx;
  }

  const Ctor = getAudioContextCtor();
  if (!Ctor) return null;

  try {
    audioCtx = new Ctor();
    noiseBuffer = null;
    audioPrimed = false;
    return audioCtx;
  } catch {
    return null;
  }
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) {
    return noiseBuffer;
  }
  const length = Math.max(1, Math.floor(ctx.sampleRate * 0.05));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }
  noiseBuffer = buffer;
  return buffer;
}

export function unlockTactileAudio(): void {
  if (!isBrowser()) return;
  const ctx = getOrCreateAudioContext();
  if (!ctx) return;

  if (ctx.state === "suspended") {
    void ctx.resume().catch(() => {});
  }

  if (!audioPrimed) {
    try {
      const silent = ctx.createBuffer(1, 1, 22050);
      const source = ctx.createBufferSource();
      source.buffer = silent;
      source.connect(ctx.destination);
      source.start(0);
      audioPrimed = true;
    } catch {
      // Ignore if AudioContext cannot start yet
    }
  }
}

function playNoiseBurst(
  ctx: AudioContext,
  startTime: number,
  duration: number,
  filterType: BiquadFilterType,
  frequency: number,
  q: number,
  peakGain: number
): void {
  const source = ctx.createBufferSource();
  source.buffer = getNoiseBuffer(ctx);

  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.setValueAtTime(frequency, startTime);
  filter.Q.setValueAtTime(q, startTime);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.linearRampToValueAtTime(peakGain, startTime + Math.min(0.0008, duration * 0.25));
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

  source.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);

  source.start(startTime);
  source.stop(startTime + duration + 0.005);
}

function playTone(
  ctx: AudioContext,
  startTime: number,
  duration: number,
  startFreq: number,
  endFreq: number,
  peakGain: number,
  attack = 0.001,
  type: OscillatorType = "sine"
): void {
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(startFreq, startTime);
  if (endFreq !== startFreq) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + duration);
  }

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.linearRampToValueAtTime(peakGain, startTime + Math.min(attack, duration * 0.35));
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(startTime);
  osc.stop(startTime + duration + 0.006);
}

function playSynthesizedSound(kind: FeedbackKind): void {
  unlockTactileAudio();
  const ctx = getOrCreateAudioContext();
  if (!ctx || ctx.state === "closed") return;

  try {
    const now = ctx.currentTime;

    switch (kind) {
      case "light": {
        // Ultra-brief 8ms crisp high tick (bandpass noise pop + 1480->880Hz sine drop)
        playNoiseBurst(ctx, now, 0.006, "bandpass", 3200, 2.2, 0.032);
        playTone(ctx, now, 0.008, 1480, 880, 0.055, 0.0008);
        break;
      }
      case "tap": {
        // Crisp 12ms iPhone keyboard/button click (2400Hz bandpass noise + 1120->480Hz sine)
        playNoiseBurst(ctx, now, 0.008, "bandpass", 2400, 1.8, 0.055);
        playTone(ctx, now, 0.012, 1120, 480, 0.085, 0.001);
        break;
      }
      case "medium": {
        // Fuller 18ms tactile pop (720->260Hz sine + subtle transient click)
        playNoiseBurst(ctx, now, 0.009, "bandpass", 1900, 1.5, 0.05);
        playTone(ctx, now, 0.018, 720, 260, 0.115, 0.0012);
        break;
      }
      case "shutter": {
        // Crisp 2-click mechanical camera snap (sharp click + 28ms delayed release click)
        playNoiseBurst(ctx, now, 0.01, "bandpass", 3100, 1.6, 0.085);
        playTone(ctx, now, 0.014, 1400, 420, 0.11, 0.0009);

        const releaseTime = now + 0.028;
        playNoiseBurst(ctx, releaseTime, 0.009, "bandpass", 2400, 2.0, 0.055);
        playTone(ctx, releaseTime, 0.012, 920, 310, 0.072, 0.0009);
        break;
      }
      case "success": {
        // Warm pleasant 2-note soft marimba/glass chime (C6 1046Hz -> G6 1568Hz)
        playTone(ctx, now, 0.115, 1046.5, 1046.5, 0.085, 0.004);
        playTone(ctx, now, 0.065, 2093, 2093, 0.02, 0.003);

        const secondNote = now + 0.058;
        playTone(ctx, secondNote, 0.13, 1568, 1568, 0.09, 0.004);
        playTone(ctx, secondNote, 0.075, 3136, 3136, 0.022, 0.003);
        break;
      }
      case "delete": {
        // Soft low thud (240->105Hz sine, 28ms)
        playTone(ctx, now, 0.028, 240, 105, 0.09, 0.002);
        playNoiseBurst(ctx, now, 0.014, "lowpass", 450, 0.8, 0.028);
        break;
      }
    }
  } catch {
    // Ignore audio scheduling errors in restricted environments
  }
}

function isAppleMobileTouchDevice(): boolean {
  if (!isBrowser() || typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  if (/iPad|iPhone|iPod/i.test(ua)) return true;
  // iPadOS 13+ reports Macintosh in UA while exposing touch points
  return (
    /Macintosh/i.test(ua) &&
    typeof navigator.maxTouchPoints === "number" &&
    navigator.maxTouchPoints > 1
  );
}

function ensureIosHapticLabel(): HTMLLabelElement | null {
  if (typeof document === "undefined" || !document.body) return null;
  if (iosHapticLabel && document.body.contains(iosHapticLabel)) {
    return iosHapticLabel;
  }

  const label = document.createElement("label");
  label.setAttribute("aria-hidden", "true");
  label.setAttribute("data-haptic", "none");
  label.htmlFor = "makanpadia-ios-taptic-switch";
  Object.assign(label.style, {
    position: "fixed",
    top: "0",
    left: "-9999px",
    width: "1px",
    height: "1px",
    opacity: "0",
    pointerEvents: "none",
    overflow: "hidden",
    margin: "0",
    padding: "0",
    border: "0",
  });

  // Prevent synthetic label/input clicks from bubbling to document outside-click handlers
  label.addEventListener("click", (event) => {
    event.stopPropagation();
  });

  const input = document.createElement("input");
  input.id = "makanpadia-ios-taptic-switch";
  input.type = "checkbox";
  input.setAttribute("switch", "");
  input.setAttribute("aria-hidden", "true");
  input.setAttribute("data-haptic", "none");
  input.tabIndex = -1;
  Object.assign(input.style, {
    width: "1px",
    height: "1px",
    margin: "0",
    padding: "0",
    pointerEvents: "none",
  });

  label.appendChild(input);
  document.body.appendChild(label);
  iosHapticLabel = label;
  return label;
}

function triggerIosSwitchHaptic(): void {
  if (isDispatchingIosHaptic) return;
  try {
    const label = ensureIosHapticLabel();
    if (!label) return;
    isDispatchingIosHaptic = true;
    label.click();
  } catch {
    // Ignore errors in restricted browser contexts
  } finally {
    isDispatchingIosHaptic = false;
  }
}

function triggerHapticVibration(kind: FeedbackKind): void {
  if (typeof navigator === "undefined") return;

  if (typeof navigator.vibrate === "function") {
    try {
      navigator.vibrate(VIBRATION_PATTERNS[kind]);
    } catch {
      // Ignore blocked or unsupported vibrate calls
    }
    return;
  }

  if (isAppleMobileTouchDevice()) {
    triggerIosSwitchHaptic();
  }
}

export function triggerFeedback(kind: FeedbackKind = "tap"): void {
  if (!isBrowser()) return;

  const prefs = getTactilePrefs();
  if (!prefs.soundEnabled && !prefs.hapticsEnabled) return;

  const nowMs = typeof performance !== "undefined" ? performance.now() : Date.now();
  const delta = nowMs - lastTriggerMs;
  if (delta >= 0 && delta < DEDUPE_WINDOW_MS) {
    const canOverride =
      kind !== lastTriggerKind &&
      OVERRIDE_KINDS.has(kind) &&
      !(lastTriggerKind !== null && OVERRIDE_KINDS.has(lastTriggerKind));
    if (!canOverride) {
      return;
    }
  }

  lastTriggerMs = nowMs;
  lastTriggerKind = kind;

  if (prefs.soundEnabled) {
    playSynthesizedSound(kind);
  }

  if (prefs.hapticsEnabled) {
    triggerHapticVibration(kind);
  }
}

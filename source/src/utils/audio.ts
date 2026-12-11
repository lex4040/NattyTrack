// Bulletproof iOS / iPhone 13 Safari & Standalone PWA Audio Engine
// Uses a synthesized PCM WAV played via a user-gesture-primed HTMLAudioElement
// + iOS 17+ navigator.audioSession ('playback') + Web Audio API fallback.

let sharedAudioCtx: AudioContext | null = null;
let chimeAudioEl: HTMLAudioElement | null = null;
let tickAudioEl: HTMLAudioElement | null = null;
let audioUnlocked = false;

function encodeWavDataUri(samples: Float32Array, sampleRate: number): string {
  const numSamples = samples.length;
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // byte rate
  view.setUint16(32, 2, true); // block align
  view.setUint16(34, 16, true); // bits per sample
  writeStr(36, 'data');
  view.setUint32(40, numSamples * 2, true);

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }

  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return `data:audio/wav;base64,${btoa(binary)}`;
}

function buildChimeWavUri(): string {
  const sampleRate = 22050;
  const durationSec = 1.05;
  const length = Math.floor(sampleRate * durationSec);
  const samples = new Float32Array(length);

  // Crisp 3-tone gym timer bell: A5 (880Hz) -> D6 (1174.66Hz) -> A6 (1760Hz) with rich bell harmonics
  const notes = [
    { freq: 880, start: 0.0, dur: 0.34, amp: 0.45 },
    { freq: 1174.66, start: 0.16, dur: 0.38, amp: 0.45 },
    { freq: 1760, start: 0.32, dur: 0.7, amp: 0.5 },
  ];

  for (const n of notes) {
    const startIdx = Math.floor(n.start * sampleRate);
    const endIdx = Math.min(length, Math.floor((n.start + n.dur) * sampleRate));
    for (let i = startIdx; i < endIdx; i++) {
      const t = (i - startIdx) / sampleRate;
      const attack = Math.min(1, t / 0.008);
      const decay = Math.exp(-t * 5.2);
      const env = attack * decay;
      const wave =
        Math.sin(2 * Math.PI * n.freq * t) * 0.75 +
        Math.sin(2 * Math.PI * n.freq * 2 * t) * 0.2 +
        Math.sin(2 * Math.PI * n.freq * 3 * t) * 0.05;
      samples[i] += wave * env * n.amp;
    }
  }

  return encodeWavDataUri(samples, sampleRate);
}

function buildTickWavUri(): string {
  const sampleRate = 22050;
  const durationSec = 0.09;
  const length = Math.floor(sampleRate * durationSec);
  const samples = new Float32Array(length);

  for (let i = 0; i < length; i++) {
    const t = i / sampleRate;
    const freq = 720 + (t / durationSec) * 320;
    const env = Math.min(1, t / 0.004) * Math.exp(-t * 36);
    samples[i] = Math.sin(2 * Math.PI * freq * t) * env * 0.32;
  }

  return encodeWavDataUri(samples, sampleRate);
}

function buildSilentWavUri(): string {
  const samples = new Float32Array(128);
  return encodeWavDataUri(samples, 8000);
}

let cachedChimeUri: string | null = null;
let cachedTickUri: string | null = null;
let cachedSilentUri: string | null = null;

function ensureElements(): void {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') return;
  if (!cachedChimeUri) cachedChimeUri = buildChimeWavUri();
  if (!cachedTickUri) cachedTickUri = buildTickWavUri();
  if (!cachedSilentUri) cachedSilentUri = buildSilentWavUri();

  if (!chimeAudioEl) {
    chimeAudioEl = new Audio(cachedChimeUri);
    chimeAudioEl.preload = 'auto';
    chimeAudioEl.setAttribute('playsinline', 'true');
  }
  if (!tickAudioEl) {
    tickAudioEl = new Audio(cachedTickUri);
    tickAudioEl.preload = 'auto';
    tickAudioEl.setAttribute('playsinline', 'true');
  }
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  return sharedAudioCtx;
}

function configureIosAudioSession(): void {
  try {
    const nav = navigator as Navigator & { audioSession?: { type: string } };
    if (nav.audioSession && nav.audioSession.type !== 'playback') {
      nav.audioSession.type = 'playback';
    }
  } catch {
    // Ignore on non-iOS browsers
  }
}

/**
 * Call inside ANY user tap/click handler (e.g. checking off a set, tapping Start,
 * tapping the bell) so iPhone 13 Safari & Standalone PWA unlock audio playback
 * before the rest timer reaches 0:00 asynchronously.
 */
export function unlockAudio(): void {
  if (typeof window === 'undefined') return;
  configureIosAudioSession();
  ensureElements();

  const ctx = getAudioContext();
  if (ctx) {
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    try {
      const buf = ctx.createBuffer(1, 1, 22050);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);
      src.start(0);
    } catch {
      // Non-fatal
    }
  }

  // Prime HTMLAudioElement once inside a user gesture so async playback at 0:00 succeeds on iOS
  if (!audioUnlocked && chimeAudioEl && cachedChimeUri && cachedSilentUri) {
    audioUnlocked = true;
    const el = chimeAudioEl;
    const prevSrc = el.src;
    el.src = cachedSilentUri;
    el.volume = 0.01;
    el.play()
      .then(() => {
        el.pause();
        el.src = prevSrc || cachedChimeUri!;
        el.volume = 1;
        el.load();
      })
      .catch(() => {
        el.src = cachedChimeUri!;
        el.volume = 1;
        audioUnlocked = false;
      });
  }
}

function playWebAudioChimeFallback(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }

  const now = ctx.currentTime;
  const notes = [
    { freq: 880, start: 0, dur: 0.3, vol: 0.3 },
    { freq: 1174.66, start: 0.16, dur: 0.34, vol: 0.3 },
    { freq: 1760, start: 0.32, dur: 0.65, vol: 0.28 },
  ];

  for (const note of notes) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(note.freq, now + note.start);

    gain.gain.setValueAtTime(0.0001, now + note.start);
    gain.gain.linearRampToValueAtTime(note.vol, now + note.start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + note.start + note.dur);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + note.start);
    osc.stop(now + note.start + note.dur + 0.02);
  }
}

/**
 * Subtle tactile confirmation tick when marking a set complete.
 */
export function playSetCompleteTick(): void {
  configureIosAudioSession();
  ensureElements();

  if (tickAudioEl) {
    try {
      tickAudioEl.currentTime = 0;
      tickAudioEl.volume = 0.7;
      tickAudioEl.play().catch(() => {
        // Silent fallback via Web Audio
        const ctx = getAudioContext();
        if (!ctx) return;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(720, now);
        osc.frequency.exponentialRampToValueAtTime(1040, now + 0.06);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.12, now + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.09);
      });
      return;
    } catch {
      // fall through
    }
  }
}

/**
 * Loud, crisp 3-tone athletic bell chime played when rest timer hits 0:00
 * or when testing the bell manually. Works reliably on iPhone 13 Safari & Standalone PWA.
 */
export function playRestTimerChime(): void {
  configureIosAudioSession();
  ensureElements();

  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate([120, 60, 120]);
    } catch {
      // Ignore on iOS
    }
  }

  if (chimeAudioEl && cachedChimeUri) {
    try {
      if (chimeAudioEl.src !== cachedChimeUri) {
        chimeAudioEl.src = cachedChimeUri;
      }
      chimeAudioEl.currentTime = 0;
      chimeAudioEl.volume = 1;
      const playPromise = chimeAudioEl.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          playWebAudioChimeFallback();
        });
      }
      return;
    } catch {
      playWebAudioChimeFallback();
      return;
    }
  }

  playWebAudioChimeFallback();
}

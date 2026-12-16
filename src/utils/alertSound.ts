const SOUND_PREF_KEY = 'sarpwe_alert_sound';

let sharedAudioCtx: AudioContext | null = null;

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

export function getAlertSoundEnabled(): boolean {
  try {
    const saved = window.localStorage.getItem(SOUND_PREF_KEY);
    return saved !== 'false';
  } catch {
    return true;
  }
}

export function setAlertSoundEnabled(enabled: boolean): void {
  try {
    window.localStorage.setItem(SOUND_PREF_KEY, enabled ? 'true' : 'false');
  } catch {
    // Ignore storage errors in restricted contexts
  }
}

export function unlockAlertAudio(): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
  } catch {
    // Ignore unsupported audio contexts
  }
}

function playToneSequence(
  notes: Array<{ freq: number; delay: number; duration: number; gain: number; type: OscillatorType }>
): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const schedule = () => {
      const now = ctx.currentTime;
      for (const note of notes) {
        const osc = ctx.createOscillator();
        const gainNode = ctx.createGain();
        osc.type = note.type;
        osc.frequency.setValueAtTime(note.freq, now + note.delay);

        gainNode.gain.setValueAtTime(0.0001, now + note.delay);
        gainNode.gain.exponentialRampToValueAtTime(note.gain, now + note.delay + 0.015);
        gainNode.gain.exponentialRampToValueAtTime(0.0001, now + note.delay + note.duration);

        osc.connect(gainNode);
        gainNode.connect(ctx.destination);

        osc.start(now + note.delay);
        osc.stop(now + note.delay + note.duration + 0.02);
      }
    };

    if (ctx.state === 'suspended') {
      void ctx.resume().then(schedule).catch(() => {});
    } else {
      schedule();
    }
  } catch {
    // Ignore browser audio autoplay restrictions
  }
}

/** Crisp 3-note ascending chime for new incoming QR orders */
export function playNewOrderChime(): void {
  playToneSequence([
    { freq: 659.25, delay: 0, duration: 0.16, gain: 0.16, type: 'triangle' }, // E5
    { freq: 830.61, delay: 0.11, duration: 0.18, gain: 0.16, type: 'triangle' }, // G#5
    { freq: 1046.5, delay: 0.22, duration: 0.34, gain: 0.18, type: 'sine' }, // C6
  ]);
}

/** Warm two-tap service bell for table assistance calls */
export function playServiceCallChime(): void {
  playToneSequence([
    { freq: 880, delay: 0, duration: 0.24, gain: 0.18, type: 'sine' }, // A5
    { freq: 1174.66, delay: 0.18, duration: 0.38, gain: 0.18, type: 'sine' }, // D6
  ]);
}

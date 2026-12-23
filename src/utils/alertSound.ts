const SOUND_PREF_KEY = 'sarpwe_alert_sound';
const REPEAT_ALERT_KEY = 'sarpwe_repeat_alert_until_response';
const ORDER_SOUND_ID_KEY = 'sarpwe_order_alert_sound_id';
const CALL_SOUND_ID_KEY = 'sarpwe_call_alert_sound_id';
const SYSTEM_NOTI_PREF_KEY = 'sarpwe_system_notifications';

export type NotificationPermissionState = 'granted' | 'denied' | 'default' | 'unsupported';

export type AlertSoundId =
  | 'classic_chime'
  | 'service_bell'
  | 'soft_marimba'
  | 'kitchen_ding'
  | 'urgent_alert';

export interface AlertSoundPreset {
  id: AlertSoundId;
  label: string;
}

export const ALERT_SOUND_PRESETS: ReadonlyArray<AlertSoundPreset> = [
  { id: 'classic_chime', label: 'Classic Chime' },
  { id: 'service_bell', label: 'Service Bell' },
  { id: 'soft_marimba', label: 'Soft Marimba' },
  { id: 'kitchen_ding', label: 'Kitchen Ding' },
  { id: 'urgent_alert', label: 'Urgent Alert' },
];

export const DEFAULT_ORDER_SOUND_ID: AlertSoundId = 'classic_chime';
export const DEFAULT_CALL_SOUND_ID: AlertSoundId = 'service_bell';

const VALID_SOUND_IDS = new Set<AlertSoundId>(ALERT_SOUND_PRESETS.map((p) => p.id));

function normalizeSoundId(value: string | null, fallback: AlertSoundId): AlertSoundId {
  if (value && VALID_SOUND_IDS.has(value as AlertSoundId)) {
    return value as AlertSoundId;
  }
  return fallback;
}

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

export function getRepeatAlertEnabled(): boolean {
  try {
    const saved = window.localStorage.getItem(REPEAT_ALERT_KEY);
    return saved !== 'false';
  } catch {
    return true;
  }
}

export function setRepeatAlertEnabled(enabled: boolean): void {
  try {
    window.localStorage.setItem(REPEAT_ALERT_KEY, enabled ? 'true' : 'false');
  } catch {
    // Ignore storage errors in restricted contexts
  }
}

export function getOrderAlertSoundId(): AlertSoundId {
  try {
    return normalizeSoundId(window.localStorage.getItem(ORDER_SOUND_ID_KEY), DEFAULT_ORDER_SOUND_ID);
  } catch {
    return DEFAULT_ORDER_SOUND_ID;
  }
}

export function setOrderAlertSoundId(id: AlertSoundId): void {
  try {
    window.localStorage.setItem(ORDER_SOUND_ID_KEY, id);
  } catch {
    // Ignore storage errors in restricted contexts
  }
}

export function getCallAlertSoundId(): AlertSoundId {
  try {
    return normalizeSoundId(window.localStorage.getItem(CALL_SOUND_ID_KEY), DEFAULT_CALL_SOUND_ID);
  } catch {
    return DEFAULT_CALL_SOUND_ID;
  }
}

export function setCallAlertSoundId(id: AlertSoundId): void {
  try {
    window.localStorage.setItem(CALL_SOUND_ID_KEY, id);
  } catch {
    // Ignore storage errors in restricted contexts
  }
}

export function getNotificationPermissionState(): NotificationPermissionState {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export function getSystemNotiEnabled(): boolean {
  if (getNotificationPermissionState() !== 'granted') {
    return false;
  }
  try {
    const saved = window.localStorage.getItem(SYSTEM_NOTI_PREF_KEY);
    return saved !== 'false';
  } catch {
    return true;
  }
}

export function setSystemNotiEnabled(enabled: boolean): void {
  try {
    window.localStorage.setItem(SYSTEM_NOTI_PREF_KEY, enabled ? 'true' : 'false');
  } catch {
    // Ignore storage errors in restricted contexts
  }
}

export async function requestSystemNotificationPermission(): Promise<NotificationPermissionState> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    const permission = await Notification.requestPermission();
    if (permission === 'granted') {
      setSystemNotiEnabled(true);
    }
    return permission;
  } catch {
    return Notification.permission;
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

function triggerVibration(pattern: number[]): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // Ignore unsupported vibration APIs
  }
}

interface ToneNote {
  freq: number;
  delay: number;
  duration: number;
  gain: number;
  type: OscillatorType;
}

function playToneSequence(notes: ToneNote[]): void {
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

const SOUND_PATTERNS: Record<AlertSoundId, { notes: ToneNote[]; vibrate: number[] }> = {
  classic_chime: {
    vibrate: [180, 90, 180],
    notes: [
      { freq: 659.25, delay: 0, duration: 0.16, gain: 0.28, type: 'triangle' }, // E5
      { freq: 830.61, delay: 0.12, duration: 0.18, gain: 0.28, type: 'triangle' }, // G#5
      { freq: 1046.5, delay: 0.24, duration: 0.34, gain: 0.32, type: 'sine' }, // C6
      { freq: 659.25, delay: 0.62, duration: 0.16, gain: 0.24, type: 'triangle' }, // E5 repeat
      { freq: 1046.5, delay: 0.76, duration: 0.42, gain: 0.3, type: 'sine' }, // C6 repeat
    ],
  },
  service_bell: {
    vibrate: [120, 70, 120, 70, 200],
    notes: [
      { freq: 987.77, delay: 0, duration: 0.26, gain: 0.3, type: 'sine' }, // B5
      { freq: 1318.51, delay: 0.16, duration: 0.36, gain: 0.28, type: 'sine' }, // E6
      { freq: 987.77, delay: 0.56, duration: 0.26, gain: 0.26, type: 'sine' }, // B5 repeat
      { freq: 1318.51, delay: 0.72, duration: 0.44, gain: 0.28, type: 'sine' }, // E6 repeat
    ],
  },
  soft_marimba: {
    vibrate: [140, 80, 140],
    notes: [
      { freq: 523.25, delay: 0, duration: 0.18, gain: 0.3, type: 'sine' }, // C5
      { freq: 659.25, delay: 0.13, duration: 0.18, gain: 0.28, type: 'sine' }, // E5
      { freq: 783.99, delay: 0.26, duration: 0.26, gain: 0.3, type: 'sine' }, // G5
      { freq: 1046.5, delay: 0.4, duration: 0.38, gain: 0.28, type: 'sine' }, // C6
    ],
  },
  kitchen_ding: {
    vibrate: [240, 100, 240],
    notes: [
      { freq: 1567.98, delay: 0, duration: 0.55, gain: 0.28, type: 'sine' }, // G6 fundamental
      { freq: 3135.96, delay: 0, duration: 0.25, gain: 0.1, type: 'triangle' }, // overtone
      { freq: 1567.98, delay: 0.45, duration: 0.65, gain: 0.28, type: 'sine' }, // second ding
      { freq: 3135.96, delay: 0.45, duration: 0.28, gain: 0.1, type: 'triangle' },
    ],
  },
  urgent_alert: {
    vibrate: [160, 60, 160, 60, 220],
    notes: [
      { freq: 880, delay: 0, duration: 0.14, gain: 0.24, type: 'square' }, // A5
      { freq: 1174.66, delay: 0.16, duration: 0.14, gain: 0.24, type: 'square' }, // D6
      { freq: 880, delay: 0.34, duration: 0.14, gain: 0.24, type: 'square' }, // A5
      { freq: 1174.66, delay: 0.5, duration: 0.14, gain: 0.24, type: 'square' }, // D6
      { freq: 1396.91, delay: 0.68, duration: 0.28, gain: 0.26, type: 'triangle' }, // F6
    ],
  },
};

export function playAlertSoundPreset(id: AlertSoundId, options?: { vibrate?: boolean }): void {
  const pattern = SOUND_PATTERNS[id] || SOUND_PATTERNS.classic_chime;
  if (options?.vibrate !== false) {
    triggerVibration(pattern.vibrate);
  }
  playToneSequence(pattern.notes);
}

/** Plays the owner's selected sound for new incoming QR orders */
export function playNewOrderChime(): void {
  playAlertSoundPreset(getOrderAlertSoundId());
}

/** Plays the owner's selected sound for table Call Staff requests */
export function playServiceCallChime(): void {
  playAlertSoundPreset(getCallAlertSoundId());
}

interface SystemNotificationPayload {
  title: string;
  body: string;
  tag: string;
  vibrate?: number[];
}

/** Show an OS/browser notification banner (with system sound & vibration) when permitted */
export async function showSystemNotification(payload: SystemNotificationPayload): Promise<void> {
  if (getNotificationPermissionState() !== 'granted') return;

  const options: NotificationOptions & { renotify?: boolean; vibrate?: number[] } = {
    body: payload.body,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag: payload.tag,
    renotify: true,
    requireInteraction: true,
    vibrate: payload.vibrate ?? [180, 80, 180],
    data: { url: '/' },
  };

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration('/');
      if (reg) {
        await reg.showNotification(payload.title, options);
        return;
      }
    }
  } catch {
    // Fall through to window Notification constructor
  }

  try {
    const noti = new Notification(payload.title, options);
    noti.onclick = () => {
      try {
        window.focus();
      } catch {
        // Ignore focus errors
      }
      noti.close();
    };
  } catch {
    // Ignore unsupported notification constructors
  }
}

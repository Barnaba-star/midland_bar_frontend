/**
 * How this phone tells a waiter that a customer ordered or called
 * (owner, 2026-12-09 - as the app's Mipangilio ya mlio): sound, vibration,
 * torch. Kept on the device; the screen always flashes.
 */
export interface AlarmPrefs { sound: boolean; vibrate: boolean; torch: boolean; }

const KEY = 'waiter_alarm_prefs_v1';

export function loadAlarmPrefs(): AlarmPrefs {
  try {
    const m = JSON.parse(localStorage.getItem(KEY) || '{}');
    return { sound: m.sound !== false, vibrate: m.vibrate !== false, torch: m.torch !== false };
  } catch {
    return { sound: true, vibrate: true, torch: true };
  }
}

export function saveAlarmPrefs(p: AlarmPrefs): void {
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* private mode */ }
}

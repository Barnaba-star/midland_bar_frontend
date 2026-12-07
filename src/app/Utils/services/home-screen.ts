/**
 * "Weka kwenye simu" (owner, 2026-12-07): waiters' phones of every kind keep
 * the website on their home screen instead of an APK. Chrome / Edge / Samsung
 * offer their own install prompt (caught here, early, so a button can open it
 * later); Safari and others get written steps.
 */
let deferred: any = null;
const listeners = new Set<() => void>();

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    deferred = e;
    listeners.forEach((f) => f());
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    listeners.forEach((f) => f());
  });
}

/** Already opened from the home screen (no browser bar). */
export function runningInstalled(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia?.('(display-mode: standalone)').matches || (navigator as any).standalone === true;
}

/** The browser can show its own install prompt right now. */
export function canPromptInstall(): boolean {
  return !!deferred;
}

export function onInstallChange(f: () => void): () => void {
  listeners.add(f);
  return () => listeners.delete(f);
}

/** Opens the browser's prompt; false when there is none (show the steps instead). */
export async function promptInstall(): Promise<boolean> {
  if (!deferred) return false;
  const e = deferred;
  deferred = null;
  e.prompt();
  try { await e.userChoice; } catch { /* closed */ }
  return true;
}

export type PhoneKind = 'iphone' | 'android' | 'other';
export function phoneKind(): PhoneKind {
  const ua = typeof navigator === 'undefined' ? '' : navigator.userAgent;
  if (/iPhone|iPad|iPod/i.test(ua)) return 'iphone';
  if (/Android/i.test(ua)) return 'android';
  return 'other';
}

/** While a page is open, the home-screen app it offers is this manifest (Wahudumu opens on Staff Sell). */
export function useManifest(href: string): () => void {
  if (typeof document === 'undefined') return () => undefined;
  const link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
  if (!link) return () => undefined;
  const before = link.getAttribute('href') || 'manifest.webmanifest';
  link.setAttribute('href', href);
  return () => link.setAttribute('href', before);
}

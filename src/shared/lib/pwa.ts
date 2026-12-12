import { useSyncExternalStore } from 'react';

type InstallPromptEvent = Event & { prompt(): Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };
export type InstallMode = 'prompt' | 'ios' | null;

const STANDALONE_QUERY = '(display-mode: standalone)';
export const STALE_BUNDLE_RELOAD_KEY = 'facodi-stale-bundle-reload';
const UPDATE_CHECK_INTERVAL = 15 * 60 * 1000;

let installPrompt: InstallPromptEvent | null = null;
let pendingUpdate = false;
let lastUpdateCheck = 0;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach(listener => listener());
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function isStandalone() {
  return (typeof window.matchMedia === 'function' && window.matchMedia(STANDALONE_QUERY).matches)
    || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

// iOS has no install prompt API; every iOS browser installs from its share menu.
function isIos() {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

function installMode(): InstallMode {
  if (isStandalone()) return null;
  if (installPrompt) return 'prompt';
  return isIos() ? 'ios' : null;
}

export const useInstallMode = () => useSyncExternalStore(subscribe, installMode, () => null);
export const useStandalone = () => useSyncExternalStore(subscribe, isStandalone, () => false);
export const useOnline = () => useSyncExternalStore(subscribe, () => navigator.onLine, () => true);

export async function promptInstall() {
  const event = installPrompt;
  if (!event) return false;
  installPrompt = null;
  notify();
  await event.prompt();
  return (await event.userChoice).outcome === 'accepted';
}

/** A newer worker took control: the next route change loads the new bundle without discarding in-page work. */
export const hasPendingUpdate = () => pendingUpdate;

/** Reload once when a deployment removed a lazy chunk that the running bundle still references. */
export function recoverStaleBundle(event: Event, storage: Pick<Storage, 'getItem' | 'setItem'>, reload: () => void, now = Date.now()) {
  try {
    if (now - Number(storage.getItem(STALE_BUNDLE_RELOAD_KEY) ?? 0) < 60_000) return false;
    storage.setItem(STALE_BUNDLE_RELOAD_KEY, String(now));
  } catch {
    return false;
  }
  event.preventDefault();
  reload();
  return true;
}

function checkForUpdate() {
  if (document.visibilityState !== 'visible' || Date.now() - lastUpdateCheck < UPDATE_CHECK_INTERVAL) return;
  lastUpdateCheck = Date.now();
  void navigator.serviceWorker.getRegistration().then(registration => registration?.update()).catch(() => undefined);
}

export function startPwaShell() {
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    installPrompt = event as InstallPromptEvent;
    notify();
  });
  window.addEventListener('appinstalled', () => { installPrompt = null; notify(); });
  window.addEventListener('online', notify);
  window.addEventListener('offline', notify);
  if (typeof window.matchMedia === 'function') window.matchMedia(STANDALONE_QUERY).addEventListener('change', notify);
  window.addEventListener('vite:preloadError', event => {
    try { recoverStaleBundle(event, window.sessionStorage, () => window.location.reload()); } catch { /* site data blocked: surface the error */ }
  });

  if (!('serviceWorker' in navigator)) return;
  // The first claim of a fresh install is not an update.
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController) pendingUpdate = true; });
  // Installed apps resume from memory for days; look for a deployment when they come back.
  lastUpdateCheck = Date.now();
  document.addEventListener('visibilitychange', checkForUpdate);
}

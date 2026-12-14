import { useEffect, useState } from 'react';

// beforeinstallprompt can fire before any component mounts, so it is captured at module load.
let deferred = null;
const listeners = new Set();
const notify = () => listeners.forEach(fn => fn());
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', event => { event.preventDefault(); deferred = event; notify(); });
  window.addEventListener('appinstalled', () => { deferred = null; notify(); });
}

export const isStandalone = () => typeof window !== 'undefined' && (window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true);
export const isIosSafari = () => {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent, ipad = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  return (/iPhone|iPad|iPod/.test(ua) || ipad) && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
};

/** kind: 'prompt' (Chromium install prompt available), 'ios' (show the Share hint), or null (hide the entry). */
export function usePwaInstall() {
  const [, tick] = useState(0);
  useEffect(() => { const fn = () => tick(n => n + 1); listeners.add(fn); return () => listeners.delete(fn); }, []);
  const kind = isStandalone() ? null : deferred ? 'prompt' : isIosSafari() ? 'ios' : null;
  const install = async () => {
    if (!deferred) return;
    const event = deferred; deferred = null; notify();
    await event.prompt();
  };
  return { kind, install };
}

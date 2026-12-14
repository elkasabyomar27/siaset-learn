export const PHONE_QUERY = '(max-width: 760px)';
const COARSE_QUERY = '(pointer: coarse)';

/**
 * Which shell this page load uses. Decided once and never switched: rotating a phone, splitting the
 * screen or resizing a desktop window must not unmount the app and lose practice answers or quiz drafts.
 * Phone if the viewport is phone-sized at load, or the device is a touch device whose short screen side
 * is phone-sized (a phone opened in landscape or split-screen).
 */
export function chooseShell(win = globalThis.window) {
  try {
    if (win.matchMedia(PHONE_QUERY).matches) return 'phone';
    const {width, height} = win.screen ?? {};
    if (win.matchMedia(COARSE_QUERY).matches && Math.min(width, height) <= 760) return 'phone';
  } catch { /* no matchMedia: desktop */ }
  return 'desktop';
}

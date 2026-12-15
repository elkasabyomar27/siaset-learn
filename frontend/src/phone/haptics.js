// Haptics where the browser offers them (Android). iOS Safari has no vibrate(); nothing happens there.
// Called once per answer, never per frame.
const canVibrate = () => typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
export const reducedMotion = () => { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };
export const hapticCorrect = () => { if (canVibrate()) navigator.vibrate(15); };
export const hapticWrong = () => { if (canVibrate()) navigator.vibrate([20, 40, 20]); };

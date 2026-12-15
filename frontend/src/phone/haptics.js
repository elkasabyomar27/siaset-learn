import {playSound} from './sound.js';

// Haptics where the browser offers them (Android). iOS Safari has no vibrate(); nothing happens there.
// Called once per answer, never per frame. The answer sounds ride along, so every place that buzzes also chimes.
const canVibrate = () => typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
export const reducedMotion = () => { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };
export const hapticCorrect = () => { playSound('correct'); if (canVibrate()) navigator.vibrate(15); };
export const hapticWrong = () => { playSound('wrong'); if (canVibrate()) navigator.vibrate([20, 40, 20]); };

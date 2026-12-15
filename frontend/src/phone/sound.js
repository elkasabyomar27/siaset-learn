// Phone sound effects, all synthesized with the Web Audio API: no audio files, nothing to license.
// One lazily created AudioContext, created and resumed only from playSound (which callers invoke from taps),
// so iOS/Safari lets it run. Every path is a quiet no-op when Web Audio is missing or the learner muted sounds.
export const SOUND_KEY = 'siaset-sound-v1';

// Each sound is a list of notes: f = Hz (f2 slides to it), at = start (s), len = length (s), g = peak gain, type = wave, noise = filtered noise instead of a tone.
const note = (f, at, len, g = 0.16, type = 'sine', f2 = null) => ({f, at, len, g, type, f2});
export const SOUNDS = {
  tap: [note(1500, 0, 0.035, 0.05, 'sine', 1100)],
  correct: [note(659.25, 0, 0.13, 0.16, 'triangle'), note(987.77, 0.1, 0.24, 0.17, 'triangle')],
  wrong: [note(246.94, 0, 0.14, 0.14, 'sine'), note(196, 0.12, 0.26, 0.14, 'sine')],
  goal: [note(880, 0, 0.12, 0.14, 'sine'), note(1318.5, 0.09, 0.4, 0.15, 'sine'), note(1760, 0.09, 0.4, 0.05, 'sine')],
  complete: [note(523.25, 0, 0.14, 0.15, 'triangle'), note(659.25, 0.09, 0.14, 0.15, 'triangle'), note(783.99, 0.18, 0.14, 0.15, 'triangle'), note(1046.5, 0.27, 0.32, 0.17, 'triangle')],
  heart: [note(392, 0, 0.14, 0.13, 'sine'), note(329.63, 0.1, 0.14, 0.13, 'sine'), note(261.63, 0.2, 0.3, 0.13, 'sine')],
  badge: [note(1318.5, 0, 0.1, 0.12, 'sine'), note(1567.98, 0.07, 0.1, 0.12, 'sine'), note(2093, 0.14, 0.1, 0.12, 'sine'), note(1567.98, 0.21, 0.1, 0.1, 'sine'), note(2637, 0.28, 0.3, 0.11, 'sine')],
};
SOUNDS.streak = SOUNDS.badge;

const ATTACK = 0.005;

export function createSound({storage = () => globalThis.localStorage, AudioContextClass = () => globalThis.AudioContext ?? globalThis.webkitAudioContext} = {}) {
  let ctx = null;
  let on = null;
  const read = () => { try { return storage()?.getItem(SOUND_KEY) !== 'off'; } catch { return true; } };
  const soundOn = () => { if (on === null) on = read(); return on; };
  const setSoundOn = value => { on = !!value; try { storage()?.setItem(SOUND_KEY, on ? 'on' : 'off'); } catch { /* private mode: the choice lasts for this visit */ } };

  // iOS starts a context 'suspended' outside a tap and moves it to 'interrupted' after a call or app switch: resume both
  const wake = audio => { if (audio.state !== 'running') audio.resume?.()?.catch?.(() => {}); };
  /** Called from a tap: create (if sounds are on) and resume the context, so later sounds from effects can play. */
  function unlock() { try { if (!soundOn()) return; const audio = context(); if (audio) wake(audio); } catch { /* no audio */ } }

  function context() {
    if (ctx && ctx.state !== 'closed') return ctx;
    try {
      const Ctor = AudioContextClass();
      if (typeof Ctor !== 'function') return null;
      ctx = new Ctor();
    } catch { ctx = null; }
    return ctx;
  }

  /** delay (seconds) lets one event follow another, e.g. the heart sound after the wrong-answer sound. */
  function playSound(name, delay = 0) {
    try {
      const notes = Object.hasOwn(SOUNDS, name) ? SOUNDS[name] : null;
      if (!notes || !soundOn()) return false;
      const audio = context();
      if (!audio) return false;
      wake(audio);
      const start = audio.currentTime + 0.01 + Math.max(0, delay);
      for (const n of notes) {
        const osc = audio.createOscillator();
        const gain = audio.createGain();
        const t0 = start + n.at, t1 = t0 + n.len;
        osc.type = n.type;
        osc.frequency.setValueAtTime(n.f2 ? n.f2 : n.f, t0);
        if (n.f2) osc.frequency.exponentialRampToValueAtTime(n.f, t1);
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.linearRampToValueAtTime(n.g, t0 + ATTACK);
        gain.gain.exponentialRampToValueAtTime(0.0001, t1);
        osc.connect(gain);
        gain.connect(audio.destination);
        osc.start(t0);
        osc.stop(t1 + 0.02);
      }
      return true;
    } catch { return false; }
  }

  return {playSound, soundOn, setSoundOn, unlock};
}

const shared = createSound();
export const playSound = shared.playSound;
export const soundOn = shared.soundOn;
export const setSoundOn = shared.setSoundOn;
export const unlockSound = shared.unlock;

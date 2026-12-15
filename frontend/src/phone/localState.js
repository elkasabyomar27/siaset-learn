import {useEffect, useSyncExternalStore} from 'react';
import {DEFAULT_GOAL, normalizeGoal, withReachedDay} from './goalMath.js';
import {gainHeart, loseHeart, MAX_HEARTS, nextRefillAt, refill} from './heartsMath.js';
import {localDay} from './xpMath.js';

// Small per-device settings and records for the phone app. Each one is a few lines of JSON in localStorage:
// storage can be missing or full, so every read and write is allowed to fail quietly.

export const GOAL_KEY = 'siaset-goal-v1';
export const HEARTS_KEY = 'siaset-hearts-v1';
export const BADGES_KEY = 'siaset-badges-v1';
export const REMINDERS_KEY = 'siaset-reminders-v1';
export const REVIEW_KEY = 'siaset-review-v1';
export const INSTALL_KEY = 'siaset-install-prompt-v1';

const defaultStorage = () => { try { return globalThis.localStorage; } catch { return null; } };

/** A tiny observable value kept in one storage key. `normalize` repairs whatever was stored. */
export function createLocalState(key, normalize, {storage = defaultStorage} = {}) {
  const listeners = new Set();
  const read = () => { try { return normalize(JSON.parse(storage()?.getItem(key))); } catch { return normalize(null); } };
  let state = read();
  const emit = () => listeners.forEach(fn => fn());
  return {
    get: () => state,
    set(update) {
      const next = normalize(typeof update === 'function' ? update(state) : {...state, ...update});
      if (JSON.stringify(next) === JSON.stringify(state)) return state;
      state = next;
      try { storage()?.setItem(key, JSON.stringify(state)); } catch { /* the choice still holds until the page closes */ }
      emit();
      return state;
    },
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    reload() { state = read(); emit(); },
  };
}

const object = value => (value && typeof value === 'object' && !Array.isArray(value) ? value : {});
const day = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;

export const createGoalState = options => createLocalState(GOAL_KEY, raw => {
  const v = object(raw);
  return {goal: normalizeGoal(v.goal ?? DEFAULT_GOAL), reached: withReachedDay(v.reached, '0000-00-00', 0, DEFAULT_GOAL)};
}, options);

export const createRemindersState = options => createLocalState(REMINDERS_KEY, raw => {
  const v = object(raw);
  return {on: v.on === true, lastDay: day(v.lastDay)};
}, options);

export const createReviewState = options => createLocalState(REVIEW_KEY, raw => {
  const v = object(raw);
  // creditDay/credited: review answers that already gave a heart back, so leaving and restarting cannot farm hearts.
  return {doneDay: day(v.doneDay), correct: Number.isInteger(v.correct) ? v.correct : 0, total: Number.isInteger(v.total) ? v.total : 0, creditDay: day(v.creditDay), credited: (Array.isArray(v.credited) ? v.credited : []).filter(ref => typeof ref === 'string').slice(0, 20)};
}, options);

export const createInstallState = options => createLocalState(INSTALL_KEY, raw => ({dismissed: object(raw).dismissed === true}), options);

export const createBadgeState = options => createLocalState(BADGES_KEY, raw => {
  const v = object(raw), pick = value => Object.fromEntries(Object.entries(object(value)).filter(([, d]) => day(d)));
  return {earned: pick(v.earned), perfect: pick(v.perfect), unseen: (Array.isArray(v.unseen) ? v.unseen : []).filter(id => typeof id === 'string')};
}, options);

/** Hearts keep {enabled, count, since}. Reads apply the refill, so a closed app still earns hearts back. */
export function createHeartsState({now = () => Date.now(), ...options} = {}) {
  const base = createLocalState(HEARTS_KEY, raw => {
    const v = object(raw);
    return {enabled: v.enabled !== false, count: Number.isFinite(v.count) ? Math.min(MAX_HEARTS, Math.max(0, Math.floor(v.count))) : MAX_HEARTS, since: Number.isFinite(v.since) ? v.since : now()};
  }, options);
  let view = null, viewKey = '';
  const compute = () => {
    const t = now(), s = base.get(), r = refill(s, t);
    return {enabled: s.enabled, count: r.count, max: MAX_HEARTS, nextAt: nextRefillAt(r, t), blocked: s.enabled && r.count === 0};
  };
  const snapshot = () => { const next = compute(), k = JSON.stringify(next); if (k !== viewKey) { view = next; viewKey = k; } return view; };
  const apply = fn => { const t = now(); base.set(s => ({...s, ...fn(refill(s, t), t)})); };
  return {
    get: snapshot,
    subscribe: base.subscribe,
    /** Re-read the clock (a heart may have come back). */
    refresh() { const before = viewKey; snapshot(); if (viewKey !== before) base.reload(); },
    lose() { if (base.get().enabled) apply((s, t) => loseHeart(s, t)); },
    gain() { if (base.get().enabled) apply((s, t) => gainHeart(s, t)); },
    setEnabled(enabled) { base.set({enabled: !!enabled}); },
  };
}

// The app's own instances.
export const goalState = createGoalState();
export const remindersState = createRemindersState();
export const reviewLog = createReviewState();
export const installState = createInstallState();
export const badgeState = createBadgeState();
export const heartsState = createHeartsState();

export const useLocalState = store => useSyncExternalStore(store.subscribe, store.get, store.get);

/** Hearts, with a quiet tick so a heart that comes back while the app is open shows up. */
export function useHearts() {
  const snap = useSyncExternalStore(heartsState.subscribe, heartsState.get, heartsState.get);
  useEffect(() => {
    if (snap.nextAt === null) return undefined;
    const id = setInterval(() => heartsState.refresh(), 15000);
    return () => clearInterval(id);
  }, [snap.nextAt]);
  return snap;
}

export const todayKey = () => localDay(new Date());

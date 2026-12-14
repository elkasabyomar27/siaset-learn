import {useSyncExternalStore} from 'react';
import {XP_KINDS, awardKey, localDay, mergeAwards, summarize, xpFor} from './xpMath.js';

export const XP_STORAGE_KEY = 'siaset-xp-v1';
const RETRY_MS = 60000;
const MAX_REF = 200;
const MAX_AGE_DAYS = 30; // the server refuses awards dated further back than this
const SIGN_OUT_FLUSH_MS = 4000;
const strings = list => (Array.isArray(list) ? list.filter(k => typeof k === 'string') : []);
const validRemote = row => row && XP_KINDS[row.kind] && typeof row.ref === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(String(row.day ?? '').slice(0, 10));

/**
 * Streaks and XP. Awards live in this browser first (so nothing depends on the network) and, for a
 * verified signed-in learner, are also written to public.xp_awards. Writes that cannot go through
 * yet (offline, or the table has not been created) wait in a queue and are retried quietly.
 * Awards are keyed by (kind, ref), so doing a station again never earns the same XP twice.
 */
export function createXpStore({
  storage = () => globalThis.localStorage,
  now = () => new Date(),
  events = globalThis.window,
} = {}) {
  let state = load();
  let owner = null, client = null, retryAt = 0, flushing = false, inflight = null, snapshot = null, signature = '';
  const listeners = new Set();

  function load() {
    const fresh = {guest: [], users: {}};
    try {
      const parsed = JSON.parse(storage().getItem(XP_STORAGE_KEY));
      if (parsed?.version !== 1) return fresh;
      const clean = list => (Array.isArray(list) ? list : []).filter(a => a && XP_KINDS[a.kind] && typeof a.ref === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(a.day ?? '')).map(a => ({kind: a.kind, ref: a.ref, xp: xpFor(a.kind), day: a.day, at: a.at}));
      fresh.guest = clean(parsed.guest);
      for (const [id, bucket] of Object.entries(parsed.users ?? {})) {
        fresh.users[id] = {awards: clean(bucket?.awards), pending: strings(bucket?.pending), unsynced: strings(bucket?.unsynced)};
      }
    } catch { /* unreadable storage: start empty */ }
    return fresh;
  }

  function persist() {
    try { storage().setItem(XP_STORAGE_KEY, JSON.stringify({version: 1, ...state})); } catch { /* private mode: keep in memory */ }
  }

  const bucket = id => (state.users[id] ??= {awards: [], pending: [], unsynced: []});
  const mine = () => (owner ? bucket(owner).awards : state.guest);

  function compute() {
    const awards = mine();
    return {awards, ...summarize(awards, now()), signedIn: !!owner, pending: owner ? bucket(owner).pending.length : 0, unsynced: owner ? bucket(owner).unsynced.length : 0};
  }

  function emit(force = false) {
    const next = compute();
    const nextSignature = JSON.stringify({...next, awards: next.awards.length});
    if (!force && nextSignature === signature) return;
    signature = nextSignature;
    snapshot = next;
    for (const listener of listeners) listener();
  }

  function award(kind, ref) {
    if (!XP_KINDS[kind] || typeof ref !== 'string' || !ref || ref.length > MAX_REF) return 0;
    const list = mine();
    if (list.some(a => a.kind === kind && a.ref === ref)) return 0;
    const when = now();
    list.push({kind, ref, xp: xpFor(kind), day: localDay(when), at: when.toISOString()});
    if (owner) bucket(owner).pending.push(awardKey(kind, ref));
    persist();
    emit();
    flush();
    return xpFor(kind);
  }

  async function pull() {
    const id = owner, c = client;
    if (!c || !id) return;
    try {
      const {data, error} = await c.from('xp_awards').select('kind,ref,xp,day').order('day', {ascending: false}).limit(2000);
      if (error || !Array.isArray(data) || owner !== id) return;
      const remote = data.filter(validRemote).map(r => ({kind: r.kind, ref: r.ref, xp: xpFor(r.kind), day: String(r.day).slice(0, 10)}));
      const b = bucket(id), known = new Set(remote.map(r => awardKey(r.kind, r.ref)));
      b.awards = mergeAwards(remote, b.awards);
      b.pending = b.pending.filter(key => !known.has(key));
      b.unsynced = b.unsynced.filter(key => !known.has(key));
      persist();
      emit();
    } catch { /* offline or table missing: local awards still work */ }
  }

  function flush() {
    if (!inflight) inflight = write().finally(() => { inflight = null; });
    return inflight;
  }

  async function write() {
    const id = owner, c = client;
    if (!c || !id || flushing || now().getTime() < retryAt) return;
    const b = bucket(id);
    if (!b.pending.length) return;
    // Awards the server will never take (too old) stay on this phone: kept as unsynced, never sent.
    const oldest = localDay(new Date(now().getTime() - MAX_AGE_DAYS * 86400000));
    const keep = key => { b.pending = b.pending.filter(k => k !== key); if (!b.unsynced.includes(key)) b.unsynced.push(key); };
    const found = b.pending.map(key => [key, b.awards.find(a => awardKey(a.kind, a.ref) === key)]);
    for (const [key, a] of found) if (!a || a.day < oldest) keep(key);
    const keys = found.filter(([, a]) => a && a.day >= oldest).map(([key]) => key);
    if (!keys.length) { persist(); emit(); return; }
    const rows = keys.map(key => b.awards.find(a => awardKey(a.kind, a.ref) === key))
      .map(a => ({user_id: id, kind: a.kind, ref: a.ref, xp: a.xp, day: a.day}));
    const done = sent => { b.pending = b.pending.filter(key => !sent.includes(key)); };
    const upsert = batch => c.from('xp_awards').upsert(batch, {onConflict: 'user_id,kind,ref', ignoreDuplicates: true});
    flushing = true;
    try {
      const {error} = await upsert(rows);
      if (!error) done(keys);
      else if (error.code === '23514') {
        // The server refused at least one row for good (for example a day older than it allows). Find which.
        for (const row of rows) {
          const key = awardKey(row.kind, row.ref);
          const single = await upsert([row]);
          if (!single.error) done([key]);
          else if (single.error.code === '23514') keep(key);
          else { retryAt = now().getTime() + RETRY_MS; break; }
        }
      } else retryAt = now().getTime() + RETRY_MS;
    } catch { retryAt = now().getTime() + RETRY_MS; }
    finally {
      flushing = false;
      persist();
      emit();
      // Awards made while this write was in flight are sent straight after it.
      if (owner === id && b.pending.some(key => !keys.includes(key)) && now().getTime() >= retryAt) Promise.resolve().then(() => { flush(); });
    }
  }

  async function attach(nextClient, user) {
    const id = user && !user.is_anonymous ? user.id : null;
    if (id === owner && nextClient === client) return;
    owner = id;
    client = nextClient ?? null;
    if (id) {
      const b = bucket(id);
      for (const g of state.guest) if (!b.awards.some(a => a.kind === g.kind && a.ref === g.ref)) { b.awards.push(g); b.pending.push(awardKey(g.kind, g.ref)); }
      state.guest = [];
      persist();
    }
    emit(true);
    if (id) { await pull(); await flush(); }
  }

  /**
   * Step one of signing out: try to upload what is waiting (never longer than timeoutMs). Throws if any
   * award is still unsent, so sign-out is blocked rather than losing it. Awards the server refused for
   * good (unsynced) can never sync and do not block. Returns how many of those will be dropped.
   */
  async function flushForSignOut(timeoutMs = SIGN_OUT_FLUSH_MS) {
    const id = owner;
    if (!id) return {discarded: 0};
    let timer;
    try {
      await Promise.race([retry(), new Promise(resolve => { timer = setTimeout(resolve, timeoutMs); })]);
    } catch { /* offline or refused: pending is checked below */ }
    clearTimeout(timer);
    const b = bucket(id);
    if (b.pending.length) throw Error("Some XP hasn't reached your account yet. Connect to the internet and try again.");
    return {discarded: b.unsynced.length};
  }

  /** Step two, only after auth sign-out succeeded: forget this learner's local copy and detach. */
  function clearUser(id = owner) {
    if (id) delete state.users[id];
    if (!id || id === owner) { owner = null; client = null; }
    persist();
    emit(true);
  }

  const refresh = () => emit(true);
  const retry = async () => { retryAt = 0; while (inflight) await inflight; return flush(); };
  const onOnline = () => { retryAt = 0; flush(); };
  const onFocus = () => { refresh(); flush(); };

  return {
    getSnapshot() { if (!snapshot) { snapshot = compute(); signature = JSON.stringify({...snapshot, awards: snapshot.awards.length}); } return snapshot; },
    subscribe(listener) {
      if (!listeners.size) {
        events?.addEventListener('online', onOnline);
        events?.addEventListener('focus', onFocus);
        events?.document?.addEventListener('visibilitychange', refresh);
      }
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
        if (!listeners.size) {
          events?.removeEventListener('online', onOnline);
          events?.removeEventListener('focus', onFocus);
          events?.document?.removeEventListener('visibilitychange', refresh);
        }
      };
    },
    award, attach, flush: retry, refresh, flushForSignOut, clearUser,
  };
}

export const xpStore = createXpStore();
export const useXp = () => useSyncExternalStore(xpStore.subscribe, xpStore.getSnapshot, xpStore.getSnapshot);

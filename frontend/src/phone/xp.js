import {useSyncExternalStore} from 'react';
import {XP_KINDS, awardKey, localDay, mergeAwards, summarize, xpFor} from './xpMath.js';

export const XP_STORAGE_KEY = 'siaset-xp-v1';
const RETRY_MS = 60000;
const MAX_REF = 200;
const MAX_AGE_DAYS = 30; // the server refuses awards dated further back than this
const UPLOAD_MS = 10000; // per request
const PULL_MS = 20000; // per page
const CHUNK = 50; // rows per upload request
const PAGE = 1000; // rows per pull request
const MAX_PAGES = 30;
const QUOTA_CODE = '54000'; // the server's daily/total quota; the award is fine and syncs on a later day
const SIGN_OUT_MS = 8000; // overall limit for the flush before signing out
const QUOTA_GRACE_MS = 5 * 60000; // a few minutes past the server's midnight, for a phone clock running slightly ahead
const nextUtcMidnight = date => Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + 1) + QUOTA_GRACE_MS; // the server counts its quota per UTC day
const PERMANENT_CODE = '23514'; // the server will never take this award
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
  let owner = null, client = null, retryAt = 0, pulled = false, pullingFor = null, pullGen = 0, flushing = false, inflight = null, writeAbort = null, snapshot = null, signature = '';
  const listeners = new Set();

  function load() {
    const fresh = {guest: [], users: {}};
    try {
      const parsed = JSON.parse(storage().getItem(XP_STORAGE_KEY));
      if (parsed?.version !== 1) return fresh;
      const clean = list => (Array.isArray(list) ? list : []).filter(a => a && XP_KINDS[a.kind] && typeof a.ref === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(a.day ?? '')).map(a => ({kind: a.kind, ref: a.ref, xp: xpFor(a.kind), day: a.day, at: a.at}));
      fresh.guest = clean(parsed.guest);
      for (const [id, bucket] of Object.entries(parsed.users ?? {})) {
        fresh.users[id] = {awards: clean(bucket?.awards), pending: strings(bucket?.pending), unsynced: strings(bucket?.unsynced), quotaRetryAt: Number.isFinite(bucket?.quotaRetryAt) ? bucket.quotaRetryAt : 0};
      }
    } catch { /* unreadable storage: start empty */ }
    return fresh;
  }

  function persist() {
    try { storage().setItem(XP_STORAGE_KEY, JSON.stringify({version: 1, ...state})); } catch { /* private mode: keep in memory */ }
  }

  const bucket = id => (state.users[id] ??= {awards: [], pending: [], unsynced: [], quotaRetryAt: 0});
  const mine = () => (owner ? bucket(owner).awards : state.guest);

  /** Runs one request with a hard time limit: abort the call, and stop waiting even if it ignores the abort. */
  function bounded(build, ms = UPLOAD_MS, outer = null) {
    const control = new AbortController();
    let timer;
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => { control.abort(); reject(Error('xp request timed out')); }, ms);
      outer?.addEventListener('abort', () => { control.abort(); reject(Error('xp request cancelled')); }, {once: true});
    });
    const query = build();
    const request = Promise.resolve(typeof query?.abortSignal === 'function' ? query.abortSignal(control.signal) : query);
    return Promise.race([request, timeout]).finally(() => clearTimeout(timer));
  }

  function mergeGuest(id) {
    const b = bucket(id);
    for (const g of state.guest) if (!b.awards.some(a => a.kind === g.kind && a.ref === g.ref)) { b.awards.push(g); b.pending.push(awardKey(g.kind, g.ref)); }
    state.guest = [];
  }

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
    const list = mine(), toOwner = !!owner;
    if (list.some(a => a.kind === kind && a.ref === ref)) return 0;
    const when = now();
    list.push({kind, ref, xp: xpFor(kind), day: localDay(when), at: when.toISOString()});
    if (toOwner) bucket(owner).pending.push(awardKey(kind, ref));
    persist();
    emit();
    flush();
    return xpFor(kind);
  }

  /** Reads this learner's awards, a page at a time. Returns true once they are merged in. */
  async function pull() {
    const id = owner, c = client, gen = pullGen;
    if (!c || !id || pullingFor === gen) return false;
    pullingFor = gen;
    const stale = () => owner !== id || pullGen !== gen;
    try {
      const rows = [];
      for (let page = 0; page < MAX_PAGES; page++) {
        const {data, error} = await bounded(() => c.from('xp_awards').select('kind,ref,xp,day').order('day', {ascending: false}).order('kind').order('ref').range(page * PAGE, (page + 1) * PAGE - 1), PULL_MS);
        if (error || !Array.isArray(data)) return false;
        rows.push(...data);
        if (data.length < PAGE) break;
      }
      if (stale()) return false;
      const remote = rows.filter(validRemote).map(r => ({kind: r.kind, ref: r.ref, xp: xpFor(r.kind), day: String(r.day).slice(0, 10)}));
      const b = bucket(id), known = new Set(remote.map(r => awardKey(r.kind, r.ref)));
      b.awards = mergeAwards(remote, b.awards);
      b.pending = b.pending.filter(key => !known.has(key));
      b.unsynced = b.unsynced.filter(key => !known.has(key));
      pulled = true;
      persist();
      emit();
      return true;
    } catch { return false; /* offline or table missing: local awards still work; retried on online / focus */ }
    finally { if (pullingFor === gen) pullingFor = null; }
  }

  function flush() {
    if (!inflight) { const run = write().finally(() => { if (inflight === run) inflight = null; }); inflight = run; }
    return inflight;
  }

  async function write() {
    const id = owner, c = client;
    if (!c || !id || flushing || now().getTime() < retryAt) return;
    const b = bucket(id);
    // A pause set from a wrong (far-ahead) phone clock must not outlive one server day.
    const capAt = nextUtcMidnight(now());
    if (b.quotaRetryAt > capAt) { b.quotaRetryAt = capAt; persist(); }
    if (now().getTime() < b.quotaRetryAt || !b.pending.length) return;
    // This write belongs to one learner: once they sign out (or another learner attaches) it stops and changes nothing shared.
    const gen = pullGen, abort = new AbortController();
    const stale = () => owner !== id || pullGen !== gen;
    // Awards the server will never take (too old) stay on this phone: kept as unsynced, never sent.
    const oldest = localDay(new Date(now().getTime() - MAX_AGE_DAYS * 86400000));
    const keep = key => { b.pending = b.pending.filter(k => k !== key); if (!b.unsynced.includes(key)) b.unsynced.push(key); };
    const found = b.pending.map(key => [key, b.awards.find(a => awardKey(a.kind, a.ref) === key)]);
    for (const [key, a] of found) if (!a || a.day < oldest) keep(key);
    const keys = found.filter(([, a]) => a && a.day >= oldest).map(([key]) => key);
    if (!keys.length) { persist(); emit(); return; }
    const rowFor = key => { const a = b.awards.find(x => awardKey(x.kind, x.ref) === key); return {user_id: id, kind: a.kind, ref: a.ref, xp: a.xp, day: a.day}; };
    const done = sent => { b.pending = b.pending.filter(key => !sent.includes(key)); };
    const upsert = batch => bounded(() => c.from('xp_awards').upsert(batch, {onConflict: 'user_id,kind,ref', ignoreDuplicates: true}), UPLOAD_MS, abort.signal);
    const later = () => { if (!stale()) retryAt = now().getTime() + RETRY_MS; };
    const capped = () => { b.quotaRetryAt = nextUtcMidnight(now()); };
    /** Sends one chunk. Returns true when uploading should stop for now. */
    async function sendChunk(chunk) {
      const {error} = await upsert(chunk.map(rowFor));
      if (!error) { done(chunk); return false; }
      if (error.code === QUOTA_CODE) { capped(); return true; }
      if (error.code !== PERMANENT_CODE) { later(); return true; }
      // The server refused at least one row for good (for example a day older than it allows). Find which.
      for (const key of chunk) {
        const single = await upsert([rowFor(key)]);
        if (!single.error) done([key]);
        else if (single.error.code === PERMANENT_CODE) keep(key);
        else { if (single.error.code === QUOTA_CODE) capped(); else later(); return true; }
      }
      return false;
    }
    flushing = true;
    writeAbort = abort;
    try {
      // Network, abort, timeout, 5xx, 401 / PGRST301, 42501 and a missing table all land in "later": the award stays pending.
      for (let i = 0; i < keys.length && !stale(); i += CHUNK) if (await sendChunk(keys.slice(i, i + CHUNK))) break;
    } catch { later(); }
    finally {
      // When stale, clearUser or attach already reset the shared state for the next learner: leave it alone.
      if (!stale()) {
        flushing = false;
        writeAbort = null;
        persist();
        emit();
        // Awards made while this write was in flight are sent straight after it.
        if (b.pending.some(key => !keys.includes(key)) && now().getTime() >= retryAt && now().getTime() >= b.quotaRetryAt) Promise.resolve().then(() => { flush(); });
      }
    }
  }

  async function attach(nextClient, user) {
    const id = user && !user.is_anonymous ? user.id : null;
    if (id === owner && nextClient === client) return;
    owner = id;
    client = nextClient ?? null;
    pulled = false;
    pullGen++;
    writeAbort?.abort(); writeAbort = null; inflight = null; flushing = false; // a write for the previous learner stops here
    if (id) { mergeGuest(id); persist(); }
    emit(true);
    if (id) { await pull(); await flush(); }
  }

  /**
   * Step one of signing out: one flush (never throws), then the caller learns what would be lost:
   * `unsent` awards still waiting for the server and `discarded` ones the server refused for good.
   */
  async function prepareSignOut() {
    const id = owner;
    if (!id) return {unsent: 0, discarded: 0};
    let timer;
    const deadline = new Promise(resolve => { timer = setTimeout(resolve, SIGN_OUT_MS); });
    try { await Promise.race([retry(), deadline]); } catch { /* offline or refused: pending is counted below */ } finally { clearTimeout(timer); }
    const b = bucket(id);
    return {unsent: b.pending.length, discarded: b.unsynced.length};
  }

  /** Step two, only after auth sign-out succeeded: forget this learner's local copy and detach. Returns how many awards that were not on the server were removed. */
  function clearUser(id = owner) {
    const b = id ? state.users[id] : null;
    const removed = b ? new Set([...b.pending, ...b.unsynced]).size : 0;
    if (id) delete state.users[id];
    if (!id || id === owner) {
      owner = null; client = null; pulled = false; pullGen++;
      // Stop this learner's upload still in flight (for example after the sign-out deadline) so it never runs into the next learner.
      writeAbort?.abort(); writeAbort = null; inflight = null; flushing = false; retryAt = 0;
    }
    persist();
    emit(true);
    return removed;
  }

  const refresh = () => emit(true);
  const retry = async () => { retryAt = 0; while (inflight) await inflight; return flush(); };
  const repull = () => { if (owner && client && !pulled) pull(); };
  const onOnline = () => { retryAt = 0; repull(); flush(); };
  const onFocus = () => { refresh(); repull(); flush(); };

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
    award, attach, flush: retry, refresh, prepareSignOut, clearUser,
  };
}

export const xpStore = createXpStore();
export const useXp = () => useSyncExternalStore(xpStore.subscribe, xpStore.getSnapshot, xpStore.getSnapshot);

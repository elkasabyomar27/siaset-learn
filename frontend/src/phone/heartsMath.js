// Lives. Five hearts, one comes back every 30 minutes. The state is {count, since}: `since` is when the
// current refill clock started (it only matters while count < MAX). Every function takes `now` in ms.

export const MAX_HEARTS = 5;
export const REFILL_MS = 30 * 60 * 1000;

export const fullHearts = now => ({count: MAX_HEARTS, since: now});

function clean(state, now) {
  const count = Number.isFinite(state?.count) ? Math.min(MAX_HEARTS, Math.max(0, Math.floor(state.count))) : MAX_HEARTS;
  const since = Number.isFinite(state?.since) ? Math.min(state.since, now) : now; // a clock that went backwards restarts the timer, never a negative wait
  return {count, since};
}

/** Hearts earned back by time. Pure: the same state and clock always answer the same. */
export function refill(state, now) {
  const {count, since} = clean(state, now);
  if (count >= MAX_HEARTS) return fullHearts(now);
  const gained = Math.floor((now - since) / REFILL_MS);
  if (gained <= 0) return {count, since};
  const next = Math.min(MAX_HEARTS, count + gained);
  return next >= MAX_HEARTS ? fullHearts(now) : {count: next, since: since + gained * REFILL_MS};
}

/** A wrong answer costs one heart. Refill is applied first, and the timer starts when a full set first drops. */
export function loseHeart(state, now) {
  const current = refill(state, now);
  if (current.count <= 0) return current;
  return {count: current.count - 1, since: current.count >= MAX_HEARTS ? now : current.since};
}

/** A correct review answer gives one heart back (never past five). */
export function gainHeart(state, now) {
  const current = refill(state, now);
  const count = Math.min(MAX_HEARTS, current.count + 1);
  return count >= MAX_HEARTS ? fullHearts(now) : {count, since: current.since};
}

/** When the next heart arrives (ms), or null when the hearts are full. */
export function nextRefillAt(state, now) {
  const current = refill(state, now);
  return current.count >= MAX_HEARTS ? null : current.since + REFILL_MS;
}

// Pure streak and XP arithmetic. Days are local calendar days written 'YYYY-MM-DD'.

/** What each kind of award is worth. The database trigger holds the same table and is the authority. */
export const XP_KINDS = Object.freeze({
  lesson_complete: 20,
  check_first_try: 10,
  check_correct: 5,
  lab_complete: 15,
  practice_correct: 2,
});

export const xpFor = kind => XP_KINDS[kind] ?? 0;
export const awardKey = (kind, ref) => `${kind}|${ref}`;

const pad = value => String(value).padStart(2, '0');

/** The learner's own calendar day for an instant (local time, not UTC). */
export function localDay(date = new Date()) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Whole days since 1970-01-01 for a 'YYYY-MM-DD' string; UTC arithmetic keeps DST out of it. */
export function dayNumber(day) {
  const [year, month, date] = day.split('-').map(Number);
  return Math.round(Date.UTC(year, month - 1, date) / 86400000);
}

export function dayFromNumber(number) {
  const date = new Date(number * 86400000);
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

export const shiftDay = (day, delta) => dayFromNumber(dayNumber(day) + delta);

const validDay = day => typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day);

/** Union of award lists, one per kind and ref. Earlier lists win, so pass the authoritative list first. */
export function mergeAwards(...lists) {
  const merged = new Map();
  for (const list of lists) for (const award of list ?? []) {
    if (!award || !validDay(award.day)) continue;
    const key = awardKey(award.kind, award.ref);
    if (!merged.has(key)) merged.set(key, award);
  }
  return [...merged.values()];
}

/**
 * Streak and XP totals. The current streak is the run of consecutive days with at least one
 * award that ends today, or ends yesterday (then `atRisk` is true: it ends if nothing is
 * earned today). Anything older is a streak of 0.
 */
export function summarize(awards, now = new Date()) {
  const today = localDay(now), todayNumber = dayNumber(today);
  const clean = (awards ?? []).filter(award => award && validDay(award.day) && Number.isFinite(award.xp));
  const days = [...new Set(clean.map(award => dayNumber(award.day)))].sort((a, b) => a - b);
  const set = new Set(days);

  let longest = 0, run = 0, previous = null;
  for (const day of days) {
    run = previous !== null && day === previous + 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
    previous = day;
  }

  const activeToday = set.has(todayNumber);
  const anchor = activeToday ? todayNumber : set.has(todayNumber - 1) ? todayNumber - 1 : null;
  let streak = 0;
  if (anchor !== null) while (set.has(anchor - streak)) streak += 1;

  return {
    total: clean.reduce((sum, award) => sum + award.xp, 0),
    today: clean.filter(award => award.day === today).reduce((sum, award) => sum + award.xp, 0),
    streak,
    longest: Math.max(longest, streak),
    activeToday,
    atRisk: streak > 0 && !activeToday,
    lastDay: days.length ? dayFromNumber(days[days.length - 1]) : null,
  };
}

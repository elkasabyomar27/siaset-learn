// Badges are computed from records the app already keeps (XP days, lesson progress, labs). Only the date a
// badge was first earned is stored. Pure: the catalog and the facts come in as arguments.

import {tPlain as tp} from '../i18n/index.js';

export const STREAK_BADGES = [3, 7, 30];

export function badgeCatalog(modules = []) {
  return [
    {id: 'first-station', title: tp('phone.badgeList.first'), how: tp('phone.badgeList.firstHow'), art: 'flask'},
    {id: 'five-stations', title: tp('phone.badgeList.five'), how: tp('phone.badgeList.fiveHow'), art: 'stack'},
    ...modules.map(m => ({id: `module:${m.id}`, title: tp('phone.badgeList.module', {module: m.title}), how: tp('phone.badgeList.moduleHow', {module: m.title}), art: 'book'})),
    ...STREAK_BADGES.map(n => ({id: `streak-${n}`, title: tp('phone.badgeList.streak', {n, count: n}), how: tp('phone.badgeList.streakHow', {n, count: n}), art: 'spark', days: n})),
    {id: 'perfect-station', title: tp('phone.badgeList.perfect'), how: tp('phone.badgeList.perfectHow'), art: 'star'},
    // A lab record only keeps the finished experiment, not how many wrong checkpoint attempts came before it, so there is no honest "perfect lab".
    {id: 'lab-finished', title: tp('phone.badgeList.lab'), how: tp('phone.badgeList.labHow'), art: 'beaker'},
    {id: 'goal-7', title: tp('phone.badgeList.goal'), how: tp('phone.badgeList.goalHow'), art: 'ring'},
  ];
}

/** facts: {stationsDone, modulesDone: [moduleId], longestStreak, perfectStations, labsDone, goalDays} -> the set of badge ids that hold now. */
export function earnedBadgeIds(facts) {
  const f = {stationsDone: 0, modulesDone: [], longestStreak: 0, perfectStations: 0, labsDone: 0, goalDays: 0, ...facts};
  const ids = new Set();
  if (f.stationsDone >= 1) ids.add('first-station');
  if (f.stationsDone >= 5) ids.add('five-stations');
  for (const id of f.modulesDone) ids.add(`module:${id}`);
  for (const n of STREAK_BADGES) if (f.longestStreak >= n) ids.add(`streak-${n}`);
  if (f.perfectStations >= 1) ids.add('perfect-station');
  if (f.labsDone >= 1) ids.add('lab-finished');
  if (f.goalDays >= 7) ids.add('goal-7');
  return ids;
}

/** Badges that hold now but were not stored yet. Never removes one: a badge, once earned, stays earned. */
export function newBadges(catalog, facts, earned, today) {
  const holds = earnedBadgeIds(facts), fresh = {};
  for (const badge of catalog) if (holds.has(badge.id) && !earned?.[badge.id]) fresh[badge.id] = today;
  return fresh;
}

/** A station is perfect when it was finished in this session with at least one check answered and no wrong answer anywhere (check, match, predict, practice). */
export const isPerfectSession = session => !!session && session.answered > 0 && (session.misses ?? session.wrong) === 0
  && Object.values(session.practice ?? {}).every(item => item.first);

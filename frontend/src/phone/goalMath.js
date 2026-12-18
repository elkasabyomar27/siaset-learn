import {localDay} from './xpMath.js';
import {t} from '../i18n/index.js';

// Pure arithmetic for the daily goal, the streak-at-risk banner and the reminder rule. No React, no storage.

export const DAILY_GOALS = Object.freeze([20, 40, 60]);
export const DEFAULT_GOAL = 20;
export const REMIND_HOUR = 18; // local time: the evening nudge starts at 6pm

export const normalizeGoal = value => DAILY_GOALS.includes(Number(value)) ? Number(value) : DEFAULT_GOAL;

/** How far today's XP is toward the goal. */
export function goalProgress(todayXp, goal) {
  const target = normalizeGoal(goal), xp = Math.max(0, Math.floor(Number(todayXp) || 0));
  return {goal: target, xp, pct: Math.min(100, Math.round(xp / target * 100)), reached: xp >= target, remaining: Math.max(0, target - xp)};
}

/** True when an award moved today's XP from under the goal to the goal or past it. */
export const crossedGoal = (before, after, goal) => Number(before) < normalizeGoal(goal) && Number(after) >= normalizeGoal(goal);

/** The days on which the goal was reached, with `today` added once today's XP gets there. Sorted, unique, the last 400 kept. */
export function withReachedDay(reached, today, todayXp, goal) {
  const days = new Set((Array.isArray(reached) ? reached : []).filter(day => /^\d{4}-\d{2}-\d{2}$/.test(day)));
  if (Number(todayXp) >= normalizeGoal(goal) && Number(todayXp) > 0) days.add(today);
  return [...days].sort().slice(-400);
}

/** Streak at risk and it is evening: the last active day was yesterday and nothing has been earned today. `summary` is xpMath.summarize(). */
export const streakWarningDue = (summary, now = new Date(), hour = REMIND_HOUR) => !!summary?.atRisk && summary.streak > 0 && now.getHours() >= hour;

export const streakBannerText = streak => t('phone.streak.banner', {n: streak});

/** One reminder a day, only when the learner opted in, the browser allows it and the streak is at risk in the evening. */
export function shouldNotify({enabled, permission, summary, now = new Date(), lastDay = null}) {
  return !!enabled && permission === 'granted' && streakWarningDue(summary, now) && lastDay !== localDay(now);
}

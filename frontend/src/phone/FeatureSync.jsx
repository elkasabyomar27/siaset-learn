import {useEffect} from 'react';
import {useProgress} from '../features/transposable-elements/useProgress.js';
import {newBadges} from './badgeRules.js';
import {catalog, badgeFacts} from './featureFacts.js';
import {shouldNotify, withReachedDay} from './goalMath.js';
import {badgeState, goalState, remindersState, useLocalState} from './localState.js';
import {useXp, xpStore} from './xp.js';
import {localDay} from './xpMath.js';
import {tPlain} from '../i18n/index.js';

/** Shows the streak reminder through the service worker when there is one (so it works from an installed app), else directly. */
export async function showReminder(streak) {
  const title = tPlain('phone.notify.title', {n: streak});
  const options = {body: tPlain('phone.notify.body'), icon: '/icons/icon-192.png', tag: 'siaset-streak', data: {url: '/learn'}};
  // Android Chrome has no page Notification constructor, so give a first-visit worker time to activate.
  try {
    const registration = await Promise.race([navigator.serviceWorker?.ready, new Promise(resolve => setTimeout(resolve, 10000))]);
    if (registration?.showNotification) { await registration.showNotification(title, options); return true; }
  } catch { /* fall through to the page notification */ }
  try { new Notification(title, options); return true; } catch { return false; }
}

/**
 * Background bookkeeping for the phone features, with no screen of its own:
 * - remembers the days the daily goal was reached,
 * - stores each badge the moment its rule holds (with the date),
 * - shows one streak reminder a day when the app is opened or resumed in the evening (only if the learner opted in).
 */
export default function FeatureSync() {
  const {progress, labs} = useProgress();
  const xp = useXp();
  const goal = useLocalState(goalState);
  const badges = useLocalState(badgeState);
  const reminders = useLocalState(remindersState);

  // Days the goal was reached.
  useEffect(() => {
    goalState.set(state => ({...state, reached: withReachedDay(state.reached, localDay(), xp.today, state.goal)}));
  }, [xp.today, goal.goal]);

  // Badges.
  useEffect(() => {
    const facts = badgeFacts({progress, labs, longest: xp.longest, perfect: badges.perfect, reached: goal.reached});
    const fresh = newBadges(catalog, facts, badges.earned, localDay());
    const ids = Object.keys(fresh);
    if (ids.length) badgeState.set(state => ({...state, earned: {...fresh, ...state.earned}, unseen: [...new Set([...state.unseen, ...ids.filter(id => !state.earned[id])])]}));
  }, [progress, labs, xp.longest, badges.perfect, badges.earned, goal.reached]);

  // Reminder: when the app opens, and when it comes back to the foreground.
  useEffect(() => {
    const check = () => {
      // Read the stores directly: after a day in the background the rendered summary is stale.
      xpStore.refresh();
      const summary = xpStore.getSnapshot(), settings = remindersState.get();
      if (!summary || typeof Notification === 'undefined') return;
      const now = new Date();
      if (!shouldNotify({enabled: settings.on, permission: Notification.permission, summary, now, lastDay: settings.lastDay})) return;
      remindersState.set({lastDay: localDay(now)}); // before sending: a second tab or a quick resume must not repeat it
      showReminder(summary.streak);
    };
    check();
    const onVisible = () => { if (document.visibilityState === 'visible') check(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [xp.streak, xp.atRisk, reminders.on]);
  return null;
}

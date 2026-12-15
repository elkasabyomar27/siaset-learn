import {Link} from 'react-router';
import {goalProgress, streakBannerText, streakWarningDue} from './goalMath.js';
import {HeartPill} from './HeartsUi.jsx';
import {Refresh, Target} from './icons.jsx';
import {useDailyReview} from './dailyReview.js';
import {goalState, useLocalState} from './localState.js';
import {useXp} from './xp.js';

/** A small ring that fills toward the daily goal. */
export function GoalRing({pct, size = 22}) {
  const r = 9, c = 2 * Math.PI * r;
  return <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" focusable="false">
    <circle cx="12" cy="12" r={r} fill="none" stroke="#CBD9E2" strokeWidth="3.4"/>
    <circle cx="12" cy="12" r={r} fill="none" stroke={pct >= 100 ? '#166653' : '#176D80'} strokeWidth="3.4" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)} transform="rotate(-90 12 12)"/>
  </svg>;
}

export function useGoal() {
  const {today} = useXp();
  const {goal} = useLocalState(goalState);
  return goalProgress(today, goal);
}

/** Today's progress toward the daily goal, and the hearts, under the streak and XP chips on the path. */
export function DailyStrip() {
  const goal = useGoal();
  return <div className="pn-daily">
    <span className={`pn-chip pn-chip--goal${goal.reached ? ' is-done' : ''}`} role="img" aria-label={goal.reached ? `Daily goal reached: ${goal.xp} of ${goal.goal} XP` : `Daily goal: ${goal.xp} of ${goal.goal} XP`}>
      <GoalRing pct={goal.pct}/><b>{goal.reached ? 'Goal reached' : `${goal.xp} / ${goal.goal} XP`}</b>
    </span>
    <HeartPill/>
  </div>;
}

/** After 6pm, when the streak will end unless something is earned today. */
export function StreakBanner() {
  const xp = useXp();
  if (!streakWarningDue(xp, new Date())) return null;
  return <div className="pn-banner-risk" role="status"><span className="pn-banner-risk-icon"><Refresh size={20}/></span><p>{streakBannerText(xp.streak)}</p></div>;
}

/** The quick daily review as a card: ready, done for today, or waiting for a first finished station. */
export function ReviewCard() {
  const {items, status, log} = useDailyReview();
  const body = status === 'ready' ? [`Daily review`, `${items.length} question${items.length === 1 ? '' : 's'} from stations you finished`]
    : status === 'done' ? ['Daily review done', `${log.correct} of ${log.total} right. A new one tomorrow.`]
    : ['Daily review', 'Finish a station to unlock review'];
  const inner = <><span className="pn-num pn-num--icon"><Target size={20}/></span><div><b>{body[0]}</b><small>{body[1]}</small></div>{status === 'ready' && <span className="pn-go" aria-hidden="true">›</span>}</>;
  return status === 'ready'
    ? <Link className="pn-row-card pn-row-card--dark pn-row-link pn-review-card" to="/review">{inner}</Link>
    : <div className={`pn-row-card pn-review-card${status === 'done' ? ' is-done' : ' is-locked'}`}>{inner}</div>;
}

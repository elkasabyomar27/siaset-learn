import {Link} from 'react-router';
import {useProgress} from '../features/transposable-elements/useProgress.js';
import {journeyStops} from '../features/transposable-elements/journey.js';
import {useXp} from './xp.js';
import {Helix, Spark} from './icons.jsx';
import MeFeatures from './MeFeatures.jsx';

/** Streak, XP and station count at the top of the Me tab. The account page below is unchanged. */
export default function MeSummary() {
  const {streak, longest, total, today, atRisk, signedIn, pending, unsynced} = useXp();
  const {progress, labs} = useProgress();
  const stops = journeyStops(progress, labs, '/'), done = stops.filter(stop => stop.completed).length;
  return <><section className="pn-me" aria-labelledby="pn-me-title">
    <h2 id="pn-me-title" className="pn-sr">Your streak and XP</h2>
    <div className="pn-me-grid">
      <div className={`pn-me-tile${atRisk ? ' is-risk' : ''}`}><Helix size={22}/><b>{streak}</b><span>{atRisk ? 'day streak, at risk' : 'day streak'}</span></div>
      <div className="pn-me-tile"><Spark size={22}/><b>{total.toLocaleString()}</b><span>total XP</span></div>
      <div className="pn-me-tile"><b>{today}</b><span>XP today</span></div>
      <div className="pn-me-tile"><b>{longest}</b><span>longest streak</span></div>
    </div>
    <p className="pn-me-line">{done} of {stops.length} stations done. {signedIn ? (pending ? 'Some XP is waiting to sync.' : unsynced ? 'Some XP from earlier is kept on this phone only.' : 'XP is saved to your account.') : 'XP is saved on this device. Sign in to keep it with your account.'}</p>
    <Link className="pn-btn pn-btn--ghost" to="/notebook">Open your notebook</Link>
  </section><MeFeatures/></>;
}

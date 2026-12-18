import {Link} from 'react-router';
import {useProgress} from '../features/transposable-elements/useProgress.js';
import {journeyStops} from '../features/transposable-elements/journey.js';
import {useXp} from './xp.js';
import {Helix, Spark} from './icons.jsx';
import MeFeatures from './MeFeatures.jsx';
import {fmtNumber, t} from '../i18n/index.js';

/** Streak, XP and station count at the top of the Me tab. The account page below is unchanged. */
export default function MeSummary() {
  const {streak, longest, total, today, atRisk, signedIn, pending, unsynced} = useXp();
  const {progress, labs} = useProgress();
  const stops = journeyStops(progress, labs, '/'), done = stops.filter(stop => stop.completed).length;
  return <><section className="pn-me" aria-labelledby="pn-me-title">
    <h2 id="pn-me-title" className="pn-sr">{t('phone.me.srTitle')}</h2>
    <div className="pn-me-grid">
      <div className={`pn-me-tile${atRisk ? ' is-risk' : ''}`}><Helix size={22}/><b>{streak}</b><span>{atRisk ? t('phone.me.dayStreakRisk') : t('phone.me.dayStreak')}</span></div>
      <div className="pn-me-tile"><Spark size={22}/><b>{fmtNumber(total)}</b><span>{t('phone.me.totalXp')}</span></div>
      <div className="pn-me-tile"><b>{today}</b><span>{t('phone.me.xpToday')}</span></div>
      <div className="pn-me-tile"><b>{longest}</b><span>{t('phone.me.longest')}</span></div>
    </div>
    <p className="pn-me-line">{t('phone.me.stationsDone', {done, total: stops.length})} {signedIn ? (pending ? t('phone.me.xpPending') : unsynced ? t('phone.me.xpUnsynced') : t('phone.me.xpSaved')) : t('phone.me.xpLocal')}</p>
    <Link className="pn-btn pn-btn--ghost" to="/notebook">{t('btn.openNotebook')}</Link>
  </section><MeFeatures/></>;
}

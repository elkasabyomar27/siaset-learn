import {Link} from 'react-router';
import {journeyStops} from '../features/transposable-elements/journey.js';
import {modules} from '../features/transposable-elements/curriculum/modules.js';
import {Helix, People} from './icons.jsx';

/**
 * "/" for a brand-new visitor on a phone. Every claim here is already on the desktop landing page:
 * the headline, the one-line description, "no account needed", the free account and where progress is kept.
 */
export default function PhoneWelcome() {
  const stations = journeyStops({}, {}, '/').length;
  return <main className="pn-welcome" id="main-content" tabIndex={-1}>
    <div className="pn-welcome-top">
      <img src="/branding/siaset-logo-compact-dark.svg" alt="SiaSet" width="150" height="43"/>
      <p className="pn-welcome-eyebrow">The SiaSet virtual lab</p>
      <h1>Do real science <span>with your own hands.</span></h1>
      <p className="pn-welcome-lede">A virtual lab where every idea becomes a station you can try, predict and test.</p>
      <ul className="pn-welcome-facts" aria-label="At a glance">
        <li><b>{stations}</b><span>stations to try</span></li>
        <li><b>{modules.length}</b><span>modules</span></li>
        <li><b>Free</b><span>every station open</span></li>
      </ul>
    </div>
    <div className="pn-welcome-actions">
      <Link className="pn-btn pn-btn--orange" to="/learn">Start learning</Link>
      <Link className="pn-btn pn-btn--ghost-dark" to="/account">I have an account</Link>
      <Link className="pn-welcome-join" to="/play"><People size={22}/><span><b>Join a class or quiz</b><small>Use a PIN from your teacher</small></span></Link>
      <p className="pn-welcome-note"><Helix size={16}/>No account needed. Without one, your progress stays in this browser. Sign in to sync it across devices and join a class.</p>
    </div>
  </main>;
}

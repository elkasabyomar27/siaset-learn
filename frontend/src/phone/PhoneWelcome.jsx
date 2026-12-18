import {Link} from 'react-router';
import {journeyStops} from '../features/transposable-elements/journey.js';
import {modules} from '../features/transposable-elements/curriculum/modules.js';
import {Helix, People} from './icons.jsx';
import {t} from '../i18n/index.js';
import LanguageSwitch from '../i18n/LanguageSwitch.jsx';

/**
 * "/" for a brand-new visitor on a phone. Every claim here is already on the desktop landing page:
 * the headline, the one-line description, "no account needed", the free account and where progress is kept.
 */
export default function PhoneWelcome() {
  const stations = journeyStops({}, {}, '/').length;
  return <main className="pn-welcome" id="main-content" tabIndex={-1}>
    <div className="pn-welcome-top">
      <img src="/branding/siaset-logo-compact-dark.svg" alt="SiaSet" width="150" height="43"/>
      <LanguageSwitch className="pn-welcome-lang"/>
      <p className="pn-welcome-eyebrow">{t('phone.welcome.eyebrow')}</p>
      <h1>{t('phone.welcome.titleA')} <span>{t('phone.welcome.titleB')}</span></h1>
      <p className="pn-welcome-lede">{t('phone.welcome.lede')}</p>
      <ul className="pn-welcome-facts" aria-label={t('phone.welcome.glance')}>
        <li><b>{stations}</b><span>{t('phone.welcome.stationsToTry')}</span></li>
        <li><b>{modules.length}</b><span>{t('phone.welcome.modules')}</span></li>
        <li><b>{t('phone.welcome.free')}</b><span>{t('phone.welcome.everyOpen')}</span></li>
      </ul>
    </div>
    <div className="pn-welcome-actions">
      <Link className="pn-btn pn-btn--orange" to="/learn">{t('btn.startLearning')}</Link>
      <Link className="pn-btn pn-btn--ghost-dark" to="/account">{t('btn.haveAccount')}</Link>
      <Link className="pn-welcome-join" to="/play"><People size={22}/><span><b>{t('phone.welcome.join')}</b><small>{t('phone.welcome.joinHint')}</small></span></Link>
      <p className="pn-welcome-note"><Helix size={16}/>{t('phone.welcome.note')}</p>
    </div>
  </main>;
}

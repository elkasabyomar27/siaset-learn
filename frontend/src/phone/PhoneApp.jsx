import {lazy, Suspense} from 'react';
import {Link, Route, Routes} from 'react-router';
import {useAuth} from '../auth/AuthProvider.jsx';
import {useProgress} from '../features/transposable-elements/useProgress.js';
import './phone.css';
import './station.css';
import './fit.css';
import './screens.css';
import './classes.css';
import './features.css';
import {FontLoader, Framed, Loading, SoundUnlock, XpSync} from './chrome.jsx';
import FeatureSync from './FeatureSync.jsx';
import LearnPath, {hasOpenedPath} from './LearnPath.jsx';
import PhoneLesson from './LessonPlayer.jsx';
import PhoneAccount from './PhoneAccount.jsx';
import PhoneApprove from './PhoneApprove.jsx';
import PhoneClasses from './PhoneClasses.jsx';
import PhoneHost from './PhoneHost.jsx';
import PhoneLab from './PhoneLab.jsx';
import PhoneNotebook from './PhoneNotebook.jsx';
import PhonePlay from './PhonePlay.jsx';
import PhonePractice from './PhonePractice.jsx';
import PhoneReview from './PhoneReview.jsx';
import PhoneStation, {StationBar} from './PhoneStation.jsx';
import PhoneTeach from './PhoneTeach.jsx';
import PhoneWelcome from './PhoneWelcome.jsx';
import {LabFrame} from './ActivityHost.jsx';
import {Helix} from './icons.jsx';
import {useXp} from './xp.js';
import {t} from '../i18n/index.js';

const Sandbox = lazy(() => import('../features/transposable-elements/Sandbox.jsx'));

/**
 * "/" on a phone: the learning path for anyone who has signed in or started (progress, XP, or opened
 * the path before); a phone-first welcome for brand-new visitors.
 */
function Home() {
  const {user, ready} = useAuth();
  const {progress, labs, attempts} = useProgress();
  const {awards} = useXp();
  const started = !!user || hasOpenedPath() || awards.length > 0 || attempts.length > 0 || Object.keys(progress).length > 0 || Object.keys(labs).length > 0;
  if (!ready && !started) return <Loading/>;
  if (started) return <Framed><LearnPath/></Framed>;
  return <PhoneWelcome/>;
}

/** The free sandbox in the station layout: close goes back to the lab, nothing here records progress. */
function SandboxScreen() {
  return <div className="pn-station-page">
    <StationBar closeTo="/lab" label={t('phone.sandbox.bar')}/>
    <PhoneStation title={t('phone.sandbox.title')} chip={t('phone.sandbox.chip')} activity="sandbox">
      <Suspense fallback={<p className="pn-station-note" role="status">{t('common.settingUp')}</p>}><LabFrame><Sandbox/></LabFrame></Suspense>
    </PhoneStation>
  </div>;
}

function NotFound() {
  return <Framed><main className="pn-note-page pn-notfound">
    <span className="pn-disc pn-disc--sm"><Helix size={38} stroke="#176D80"/></span>
    <p className="pn-code">404</p><h1 className="pn-h1">{t('notFound.title')}</h1><p className="pn-body">{t('notFound.body')}</p>
    <Link className="pn-btn pn-btn--teal" to="/learn">{t('btn.backToPath')}</Link><Link className="pn-btn pn-btn--ghost" to="/lab">{t('btn.openLab')}</Link>
  </main></Framed>;
}

export default function PhoneApp() {
  const lessonRoute = moduleId => <PhoneLesson moduleId={moduleId}/>;
  return <div className="pn-root">
    <FontLoader/>
    <SoundUnlock/>
    <XpSync/>
    <FeatureSync/>
    <a className="skip-link" href="#main-content">{t('common.skip')}</a>
    <Routes>
      <Route path="/" element={<Home/>}/>
      <Route path="/learn" element={<Framed><LearnPath/></Framed>}/>
      <Route path="/stations" element={<Framed><LearnPath/></Framed>}/>
      <Route path="/learn/transposable-elements" element={<Framed><LearnPath/></Framed>}/>
      <Route path="/learn/dna-extraction" element={<Framed><LearnPath/></Framed>}/>
      <Route path="/learn/bench-workflow" element={<Framed><LearnPath/></Framed>}/>
      <Route path="/learn/transposable-elements/assessment" element={<PhonePractice/>}/>
      <Route path="/learn/transposable-elements/progress" element={<PhoneNotebook/>}/>
      <Route path="/learn/transposable-elements/:topicId" element={lessonRoute('transposable-elements')}/>
      <Route path="/learn/dna-extraction/:topicId" element={lessonRoute('dna-extraction')}/>
      <Route path="/learn/bench-workflow/:topicId" element={lessonRoute('bench-workflow')}/>
      <Route path="/lab/transposable-elements" element={lessonRoute(null)}/>
      <Route path="/lab/transposable-elements/sandbox" element={<SandboxScreen/>}/>
      <Route path="/lab" element={<PhoneLab/>}/>
      <Route path="/practice" element={<PhonePractice/>}/>
      <Route path="/review" element={<PhoneReview/>}/>
      <Route path="/notebook" element={<PhoneNotebook/>}/>
      <Route path="/account" element={<Framed><PhoneAccount key="account"/></Framed>}/>
      <Route path="/auth/callback" element={<PhoneAccount key="callback" variant="callback"/>}/>
      <Route path="/auth/recovery" element={<PhoneAccount key="recovery" variant="recovery"/>}/>
      <Route path="/teach" element={<Framed><PhoneTeach/></Framed>}/>
      <Route path="/teach/approve" element={<PhoneApprove/>}/>
      <Route path="/teach/live/:sessionId" element={<PhoneHost/>}/>
      <Route path="/classes" element={<Framed><PhoneClasses/></Framed>}/>
      <Route path="/play" element={<PhonePlay/>}/>
      <Route path="/play/:sessionId" element={<PhonePlay/>}/>
      <Route path="*" element={<NotFound/>}/>
    </Routes>
  </div>;
}

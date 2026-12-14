import {lazy, Suspense} from 'react';
import {Link, Route, Routes, useLocation} from 'react-router';
import {useAuth} from '../auth/AuthProvider.jsx';
import {useProgress} from '../features/transposable-elements/useProgress.js';
import WorkspaceShell from '../ui/WorkspaceShell.jsx';
import Landing from '../ui/Landing.jsx';
import ReviewWorkspace from '../ui/ReviewWorkspace.jsx';
import './phone.css';
import './station.css';
import {FontLoader, StatsStrip, TabBar, XpSync} from './chrome.jsx';
import LearnPath, {hasOpenedPath} from './LearnPath.jsx';
import PhoneLesson from './LessonPlayer.jsx';
import MeSummary from './MeSummary.jsx';
import PhoneStation, {StationBar} from './PhoneStation.jsx';
import {LabFrame} from './ActivityHost.jsx';
import {useXp} from './xp.js';

// Screens that have not been redesigned yet render their existing component inside the phone shell.
const LabRoom = lazy(() => import('../ui/LabRoom.jsx'));
const Account = lazy(() => import('../auth/Account.jsx'));
const Sandbox = lazy(() => import('../features/transposable-elements/Sandbox.jsx'));
const Assessment = lazy(() => import('../features/transposable-elements/Assessment.jsx'));
const ProgressDashboard = lazy(() => import('../features/transposable-elements/ProgressDashboard.jsx'));
const Teach = lazy(() => import('../classroom/Teach.jsx'));
const TeacherApprove = lazy(() => import('../classroom/TeacherApprove.jsx'));
const MyClasses = lazy(() => import('../classroom/MyClasses.jsx'));
const QuizHost = lazy(() => import('../classroom/QuizHost.jsx'));
const QuizPlay = lazy(() => import('../classroom/QuizPlay.jsx'));

const Loading = () => <main className="pn-note-page" aria-busy="true"><p role="status" className="pn-note">Setting up the bench…</p></main>;

/** Screen with the bottom tab bar. */
function Framed({started = true, children}) {
  return <div className="pn-frame">
    <div className="pn-main" id="main-content" tabIndex={-1}><Suspense fallback={<Loading/>}>{children}</Suspense></div>
    <TabBar started={started}/>
  </div>;
}

/** An existing screen, shown unchanged under a slim phone top bar. */
function Legacy({children, extra}) {
  return <Framed>
    <div className="pn-topbar"><Link to="/" aria-label="SiaSet home"><img src="/branding/siaset-logo-compact-light.svg" alt="SiaSet" width="104" height="30"/></Link><StatsStrip compact/></div>
    {extra}
    <WorkspaceShell bare>{children}</WorkspaceShell>
  </Framed>;
}

/**
 * "/" on a phone: the learning path for anyone who has signed in or started (progress, XP, or opened
 * the path before); the existing landing page, with a Start learning bar, for brand-new visitors.
 */
function Home() {
  const {user, ready} = useAuth();
  const {progress, labs, attempts} = useProgress();
  const {awards} = useXp();
  const started = !!user || hasOpenedPath() || awards.length > 0 || attempts.length > 0 || Object.keys(progress).length > 0 || Object.keys(labs).length > 0;
  if (!ready && !started) return <Loading/>;
  if (started) return <Framed><LearnPath/></Framed>;
  return <div className="pn-landing">
    <WorkspaceShell><Landing/></WorkspaceShell>
    <div className="pn-start-bar"><Link className="pn-btn pn-btn--orange" to="/learn">Start learning</Link></div>
  </div>;
}

/** The free sandbox in the station layout: close goes back to the lab, nothing here records progress. */
function SandboxScreen() {
  return <div className="pn-station-page">
    <StationBar closeTo="/lab" label="Free bench · never records progress"/>
    <PhoneStation title="Your DNA playground" chip="Hands-on: Sandbox">
      <Suspense fallback={<p className="pn-station-note" role="status">Setting up the bench…</p>}><LabFrame><Sandbox/></LabFrame></Suspense>
    </PhoneStation>
  </div>;
}

function NotFound() {
  return <Framed><main className="pn-note-page"><p className="pn-code">404</p><h1 className="pn-h1">This sample went missing.</h1><p className="pn-body">The page you asked for is not on any bench.</p><Link className="pn-btn pn-btn--teal" to="/learn">Back to the path</Link></main></Framed>;
}

function AccountScreen({keyName}) {
  const {pathname} = useLocation();
  return <Legacy extra={pathname.replace(/\/+$/, '') === '/account' ? <MeSummary/> : null}><Account key={keyName}/></Legacy>;
}

export default function PhoneApp() {
  const lessonRoute = moduleId => <PhoneLesson moduleId={moduleId}/>;
  return <div className="pn-root">
    <FontLoader/>
    <XpSync/>
    <a className="skip-link" href="#main-content">Skip to content</a>
    <Routes>
      <Route path="/" element={<Home/>}/>
      <Route path="/learn" element={<Framed><LearnPath/></Framed>}/>
      <Route path="/stations" element={<Framed><LearnPath/></Framed>}/>
      <Route path="/learn/transposable-elements" element={<Framed><LearnPath/></Framed>}/>
      <Route path="/learn/dna-extraction" element={<Framed><LearnPath/></Framed>}/>
      <Route path="/learn/bench-workflow" element={<Framed><LearnPath/></Framed>}/>
      <Route path="/learn/transposable-elements/assessment" element={<Legacy><ReviewWorkspace><Assessment/></ReviewWorkspace></Legacy>}/>
      <Route path="/learn/transposable-elements/progress" element={<Legacy><ReviewWorkspace><ProgressDashboard/></ReviewWorkspace></Legacy>}/>
      <Route path="/learn/transposable-elements/:topicId" element={lessonRoute('transposable-elements')}/>
      <Route path="/learn/dna-extraction/:topicId" element={lessonRoute('dna-extraction')}/>
      <Route path="/learn/bench-workflow/:topicId" element={lessonRoute('bench-workflow')}/>
      <Route path="/lab/transposable-elements" element={lessonRoute(null)}/>
      <Route path="/lab/transposable-elements/sandbox" element={<SandboxScreen/>}/>
      <Route path="/lab" element={<Legacy><LabRoom/></Legacy>}/>
      <Route path="/practice" element={<Legacy><ReviewWorkspace><Assessment/></ReviewWorkspace></Legacy>}/>
      <Route path="/notebook" element={<Legacy><ReviewWorkspace><ProgressDashboard/></ReviewWorkspace></Legacy>}/>
      <Route path="/account" element={<AccountScreen keyName="account"/>}/>
      <Route path="/auth/callback" element={<AccountScreen keyName="callback"/>}/>
      <Route path="/auth/recovery" element={<AccountScreen keyName="recovery"/>}/>
      <Route path="/teach" element={<Legacy><Teach/></Legacy>}/>
      <Route path="/teach/approve" element={<Legacy><TeacherApprove/></Legacy>}/>
      <Route path="/teach/live/:sessionId" element={<Legacy><QuizHost/></Legacy>}/>
      <Route path="/classes" element={<Legacy><MyClasses/></Legacy>}/>
      <Route path="/play" element={<Legacy><QuizPlay/></Legacy>}/>
      <Route path="/play/:sessionId" element={<Legacy><QuizPlay/></Legacy>}/>
      <Route path="*" element={<NotFound/>}/>
    </Routes>
  </div>;
}

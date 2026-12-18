import {Suspense, useEffect, useRef} from 'react';
import {Link, useLocation} from 'react-router';
import {useAuth} from '../auth/AuthProvider.jsx';
import {useTeacherStatus} from '../classroom/api.js';
import {useProgress} from '../features/transposable-elements/useProgress.js';
import {scoreAssessment} from '../features/transposable-elements/assessment.js';
import {xpStore, useXp} from './xp.js';
import {Spark, Helix, Flask, Bars, People, Person} from './icons.jsx';
import {unlockSound} from './sound.js';
import {fmtNumber, t} from '../i18n/index.js';

const FONT_HREF = 'https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,800&family=Figtree:wght@500;600;700&display=swap';

/** Bricolage Grotesque and Figtree are for the phone shell only: the link is added when it mounts and removed when it leaves. */
/** iOS only lets audio start inside a tap: every tap in the phone app wakes the sound context (also after a call or app switch). */
export function SoundUnlock() {
  useEffect(() => {
    document.addEventListener('pointerdown', unlockSound, true);
    return () => document.removeEventListener('pointerdown', unlockSound, true);
  }, []);
  return null;
}

export function FontLoader() {
  useEffect(() => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = FONT_HREF;
    link.dataset.phoneFonts = '';
    document.head.appendChild(link);
    return () => link.remove();
  }, []);
  return null;
}

/** Connects XP to the signed-in account and awards practice XP for assessment attempts saved during this visit. */
export function XpSync() {
  const {client, user, ready} = useAuth();
  const {attempts} = useProgress();
  const seen = useRef(null);
  useEffect(() => { if (ready) xpStore.attach(client, user); }, [client, user, ready]);
  useEffect(() => {
    // Only attempts submitted a moment ago count; attempts synced in from another device do not.
    const known = seen.current ?? attempts.length;
    seen.current = attempts.length;
    for (const attempt of attempts.slice(known)) {
      if (Date.now() - Date.parse(attempt.date) > 120000) continue;
      try {
        for (const item of scoreAssessment(attempt.answers).items) if (item.correct) xpStore.award('practice_correct', `${attempt.bankVersion}:${item.id}`);
      } catch { /* an attempt the scorer rejects earns nothing */ }
    }
  }, [attempts]);
  return null;
}

export function StatsStrip({compact = false}) {
  const {streak, total, atRisk} = useXp();
  const label = streak === 0 ? t('phone.streak.start') : atRisk ? t('phone.streak.risk') : t('phone.streak.days', {count: streak});
  return <div className={`pn-stats${compact ? ' pn-stats--compact' : ''}`}>
    <span className={`pn-chip pn-chip--streak${atRisk ? ' is-risk' : streak === 0 ? ' is-idle' : ''}`}><Helix size={16} width={2.6}/>{compact && streak > 0 && !atRisk ? t('phone.streak.short', {count: streak}) : label}{atRisk && streak > 0 ? <span className="pn-chip-note">{t('phone.streak.short', {count: streak})}</span> : null}</span>
    <span className="pn-chip pn-chip--xp"><Spark size={16} width={2.2}/><bdi dir="ltr">{t('phone.xpAmount', {n: fmtNumber(total)})}</bdi></span>
  </div>;
}

const TABS = [
  {id: 'learn', label: () => t('phone.tabs.learn'), Icon: Helix, to: '/'},
  {id: 'lab', label: () => t('phone.tabs.lab'), Icon: Flask, to: '/lab'},
  {id: 'practice', label: () => t('phone.tabs.practice'), Icon: Bars, to: '/practice'},
  {id: 'classes', label: () => t('phone.tabs.classes'), Icon: People, to: '/classes'},
  {id: 'me', label: () => t('phone.tabs.me'), Icon: Person, to: '/account'},
];

export function activeTab(pathname) {
  const path = pathname.replace(/\/+$/, '') || '/';
  if (path === '/' || path === '/learn' || path === '/stations' || /^\/learn\/[^/]+$/.test(path) && !path.endsWith('/assessment') && !path.endsWith('/progress')) return 'learn';
  if (path === '/practice' || path === '/review' || path.endsWith('/assessment')) return 'practice';
  if (path.startsWith('/classes') || path.startsWith('/teach') || path.startsWith('/play')) return 'classes';
  if (path === '/notebook' || path.endsWith('/progress') || path.startsWith('/account') || path.startsWith('/auth/')) return 'me';
  if (path.startsWith('/lab')) return 'lab';
  return 'learn';
}

export function TabBar({started}) {
  const {pathname} = useLocation();
  const {client, user} = useAuth();
  const teacher = useTeacherStatus(client, user);
  const current = activeTab(pathname);
  const tabs = TABS.map(tab => tab.id === 'classes' && teacher.status === 'approved' ? {...tab, to: '/teach'} : tab.id === 'learn' && !started ? {...tab, to: '/learn'} : tab);
  return <nav className="pn-tabs" aria-label={t('phone.mainNav')}>
    {tabs.map(tab => { const {id, label, to} = tab, Icon = tab.Icon; return <Link key={id} to={to} className={`pn-tab${current === id ? ' is-active' : ''}`} aria-current={current === id ? 'page' : undefined}>
      <span className="pn-tab-icon"><Icon size={22}/></span>{label()}
    </Link>; })}
  </nav>;
}

export const Loading = () => <main className="pn-note-page" aria-busy="true"><p role="status" className="pn-note">{t('common.settingUp')}</p></main>;

/** Screen with the bottom tab bar. */
export function Framed({started = true, children}) {
  return <div className="pn-frame">
    <div className="pn-main" id="main-content" tabIndex={-1}><Suspense fallback={<Loading/>}>{children}</Suspense></div>
    <TabBar started={started}/>
  </div>;
}

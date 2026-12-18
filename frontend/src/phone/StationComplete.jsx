import {useEffect, useMemo, useRef, useState} from 'react';
import {Link} from 'react-router';
import {useProgress} from '../features/transposable-elements/useProgress.js';
import {nextStationAfter, unitOf} from './pathModel.js';
import {useXp} from './xp.js';
import {isPerfectSession} from './badgeRules.js';
import {BadgeSheet} from './BadgesUi.jsx';
import {crossedGoal} from './goalMath.js';
import {badgeState, goalState, useLocalState} from './localState.js';
import {localDay} from './xpMath.js';
import {Book, Check, Flask, Helix, Spark} from './icons.jsx';
import {playSound} from './sound.js';
import SourcesSheet from './SourcesSheet.jsx';
import {t} from '../i18n/index.js';

const BURST = [
  ['M40 60l14 8', '#F5B75E'], ['M330 50l-12 12', '#68D9D1'], ['M70 190l16-4', '#68D9D1'], ['M312 180l14 10', '#F5B75E'],
  ['M200 26v14', '#68D9D1'], ['M110 110l-10 12', '#176D80'], ['M290 112l10 12', '#176D80'],
];

/** The celebration screen. Every number on it comes from the learner's real records. */
export default function StationComplete({topic, module, session, lesson, fresh = false, onReset}) {
  const [sources, setSources] = useState(false);
  const {progress, labs} = useProgress();
  const {streak, today} = useXp();
  const {goal} = useLocalState(goalState);
  const goalReached = crossedGoal(session.todayAtOpen ?? today, today, goal);
  const perfect = fresh && !!lesson && isPerfectSession(session);
  const lab = topic.learning?.kind === 'laboratory';
  const unit = useMemo(() => unitOf(topic.id, progress, labs), [topic.id, progress, labs]);
  const next = useMemo(() => nextStationAfter(topic.id, progress, labs), [topic.id, progress, labs]);
  const heading = useRef(null);
  // A perfect station (finished this visit, nothing missed) is remembered with its date for the Perfect station badge.
  useEffect(() => { if (perfect) badgeState.set(state => state.perfect[topic.id] ? state : {...state, perfect: {...state.perfect, [topic.id]: localDay()}}); }, [perfect, topic.id]);
  // Plays once when the screen opens after finishing a station this visit (the learner just tapped Continue), not when revisiting a finished one.
  const chimed = useRef(false);
  useEffect(() => {
    if (!fresh || chimed.current) return;
    chimed.current = true;
    playSound('complete');
    if (goalReached) playSound('goal', 0.5);
  }, [fresh, goalReached]);
  useEffect(() => { heading.current?.focus({preventScroll: true}); window.scrollTo({top: 0, behavior: 'instant'}); }, []);

  const check = lab ? [t('phone.complete.lab'), t('phone.complete.saved')] : [t('phone.complete.check'), session.answered === 0 ? t('phone.complete.reviewed') : session.wrong === 0 ? t('phone.complete.firstTry') : t('phone.complete.retries', {count: session.wrong})];
  const practice = Object.values(session.practice ?? {}).filter(item => item.right);
  const assessment = module.id === 'transposable-elements' ? '/learn/transposable-elements/assessment' : `/learn/transposable-elements/assessment?module=${module.id}`;
  const NextIcon = next?.learning.kind === 'laboratory' ? Flask : Book;
  return <div className="pn-complete">
    <svg className="pn-burst" viewBox="0 0 390 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true" focusable="false">
      <g strokeLinecap="round" strokeWidth="6" fill="none">{BURST.map(([d, stroke], i) => <path key={d} d={d} stroke={stroke} style={{animationDelay: `${i * 60}ms`}}/>)}</g>
    </svg>
    <div className="pn-disc"><img src="/branding/siaset-monogram-dark.svg" alt="" width="92" height="92"/></div>
    <h1 className="pn-complete-title" ref={heading} tabIndex={-1}>{t('phone.complete.title')}</h1>
    <p className="pn-complete-sub" lang="en" dir="auto">{topic.title}</p>
    <div className="pn-tiles">
      <div className="pn-tile pn-tile--cyan"><p>{check[0]}</p><b>{check[1]}</b></div>
      <div className="pn-tile pn-tile--amber"><p>{t('phone.complete.unit', {n: unit?.index ?? 1})}</p><b>{unit ? t('phone.complete.unitDone', {done: unit.done, total: unit.stops.length}) : t('phone.complete.done')}</b></div>
      {practice.length > 0 && <div className="pn-tile pn-tile--wide"><p>{t('phone.complete.practice')}</p><b>{t('phone.complete.practiceFirst', {first: practice.filter(item => item.first).length, total: practice.length})}</b></div>}
    </div>
    <div className="pn-gains" aria-label={t('phone.complete.rewards')}>
      <span><Spark size={18} stroke="#68D9D1"/><b>{session.xp > 0 ? <bdi dir="ltr">{t('phone.xpGain', {n: session.xp})}</bdi> : t('phone.complete.noXp')}</b></span>
      <span><Helix size={18} stroke="#F5B75E"/><b>{streak > 0 ? t('phone.streak.days', {count: streak}) : t('phone.complete.noStreak')}</b></span>
      {goalReached && <span className="pn-goal-hit"><Check size={18} stroke="#68D9D1" width={3}/><b>{t('phone.complete.goalReached')}</b></span>}
    </div>
    <div className="pn-next">
      <span className="pn-next-icon">{next ? <NextIcon size={22} stroke="#68D9D1"/> : <Helix size={22} stroke="#68D9D1"/>}</span>
      <div><p>{next ? t('phone.complete.upNext') : t('phone.complete.moduleFinished')}</p><b>{next ? <span lang="en" dir="auto">{next.title}</span> : t('phone.complete.lastStation', {module: <span lang="en">{module.title}</span>})}</b></div>
    </div>
    <div className="pn-complete-actions">
      {next ? <Link className="pn-btn pn-btn--orange" to={next.href}>{t('btn.startNextStation')}</Link> : <Link className="pn-btn pn-btn--orange" to={assessment}>{t('btn.practiceModule')}</Link>}
      <Link className="pn-complete-back" to={module.basePath}>{t('btn.backToPath')}</Link>
      {lesson && <button type="button" className="pn-complete-more" onClick={() => setSources(true)}>{t('btn.limitsSources')}</button>}
    </div>
    <BadgeSheet/>
    {sources && lesson && <SourcesSheet topic={topic} lesson={lesson} onClose={() => setSources(false)} onReset={onReset}/>}
  </div>;
}

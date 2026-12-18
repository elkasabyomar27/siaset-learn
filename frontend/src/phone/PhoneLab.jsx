import {useLayoutEffect, useState} from 'react';
import {Link, useLocation} from 'react-router';
import {useProgress} from '../features/transposable-elements/useProgress.js';
import {journeyStops} from '../features/transposable-elements/journey.js';
import {modules, fields, fieldById} from '../features/transposable-elements/curriculum/modules.js';
import {challengeFor, activityFor} from '../features/transposable-elements/curriculum/stations.js';
import PersistenceStatus from '../features/transposable-elements/PersistenceStatus.jsx';
import {stationStatus, STATUS_LABEL, chapterBadges} from '../ui/labData.js';
import {Framed, StatsStrip} from './chrome.jsx';
import {Book, Check, Flask} from './icons.jsx';
import {t} from '../i18n/index.js';

/** The Lab tab: every station of every module as a card with its status, the guided labs and the sandbox. Same data as the desktop lab room. */
export default function PhoneLab() {
  const {progress, labs} = useProgress();
  const {hash} = useLocation();
  const [field, setField] = useState('all');
  const stops = journeyStops(progress, labs, '/lab');
  const done = stops.filter(stop => stop.completed).length;
  const next = stops.find(stop => !stop.completed);
  const badges = chapterBadges(stops), earned = badges.filter(badge => badge.earned).length;
  const shown = modules.filter(module => field === 'all' || module.field === field);
  const guided = stops.filter(stop => stop.learning.kind === 'laboratory');
  const count = id => stops.filter(stop => id === 'all' || fieldById(modules.find(m => m.id === stop.module)?.field)?.id === id).length;

  useLayoutEffect(() => {
    const id = hash.slice(1);
    if (!id.startsWith('module-')) return;
    if (modules.some(m => `module-${m.id}` === id)) setField('all');
    const target = document.getElementById(id);
    target?.focus({preventScroll: true});
    target?.scrollIntoView({block: 'start'});
  }, [hash]);

  return <Framed><main className="pn-screen">
    <header className="pn-screen-head">
      <div><p className="pn-eyebrow">{done ? t('phone.lab.ready') : t('phone.lab.welcome')}</p><h1 className="pn-title">{t('phone.lab.title')}</h1></div>
      <StatsStrip compact/>
    </header>

    <section className="pn-hero" aria-label={t('phone.lab.next')}>
      {next ? <>
        <p className="pn-hero-eyebrow"><span lang="en">{fieldById(modules.find(m => m.id === next.module)?.field)?.title} · {modules.find(m => m.id === next.module)?.title}</span> · {t('phone.lab.stationN', {n: String(next.order).padStart(2, '0')})}</p>
        <h2 className="pn-hero-title" lang="en" dir="auto">{next.title}</h2>
        <p className="pn-hero-line">{t('phone.lab.challenge', {text: <span lang="en">{challengeFor(next.id)}</span>})}</p>
        <Link className="pn-btn pn-btn--orange" to={next.href}>{stationStatus(next, progress) === 'progress' ? t('btn.resumeStation') : t('btn.startStation')}</Link>
      </> : <p className="pn-hero-title">{t('labRoom.allDone')}</p>}
      <div className="pn-hero-progress"><div className="pn-bar" role="progressbar" aria-label={t('common.stationsCompleted')} aria-valuemin={0} aria-valuemax={stops.length} aria-valuenow={done}><span style={{width: `${Math.round(done / stops.length * 100)}%`}}/></div><bdi dir="ltr">{done} / {stops.length}</bdi></div>
      <p className="pn-hero-line">{t('phone.lab.badgesLine', {earned, badges: badges.length, labs: ['tn5', 'tn3'].filter(id => labs?.[id]).length})}</p>
    </section>

    <div className="pn-persist"><PersistenceStatus/></div>

    <section aria-labelledby="pn-guided-h"><h2 id="pn-guided-h" className="pn-section-title">{t('phone.lab.handsOn')}</h2>
      <ul className="pn-rows">
        {guided.map(stop => { const status = stationStatus(stop, progress); return <li key={stop.id}><Link className={`pn-row-card pn-row-link is-${status}`} to={stop.href}>
          <span className="pn-num pn-num--icon"><Flask size={20}/></span>
          <div lang="en" dir="auto"><b>{stop.title}</b><small>{challengeFor(stop.id)}</small></div>
          <span className={`pn-status is-${status}`}>{STATUS_LABEL[status]}</span></Link></li>; })}
        <li><Link className="pn-row-card pn-row-link pn-row-card--dark" to="/lab/transposable-elements/sandbox">
          <span className="pn-num pn-num--icon"><Flask size={20}/></span>
          <div><b>{t('labRoom.sandbox')}</b><small>{t('labRoom.sandboxBody')}</small></div></Link></li>
      </ul></section>

    <section aria-labelledby="pn-fields-h"><h2 id="pn-fields-h" className="pn-section-title">{t('labRoom.chooseField')}</h2>
      <div role="group" aria-label={t('common.field')} className="pn-chips">
        {[{id: 'all', title: t('common.allFields')}, ...fields].map(f => <button key={f.id} type="button" className="pn-chip-btn" aria-pressed={field === f.id} onClick={() => setField(f.id)}>{f.title}<span>{count(f.id)}</span></button>)}
      </div></section>

    {shown.map(module => {
      const own = stops.filter(stop => stop.module === module.id);
      return <section key={module.id} id={`module-${module.id}`} tabIndex={-1} className="pn-module-section" aria-labelledby={`module-h-${module.id}`}>
        <p className="pn-eyebrow"><span lang="en">{fieldById(module.field)?.title}</span> · {t('labRoom.moduleDone', {n: own.filter(stop => stop.completed).length, count: own.length})}</p>
        <h2 id={`module-h-${module.id}`} className="pn-title pn-title--sm" lang="en">{module.title}</h2>
        <p className="pn-note">{module.summary}</p>
        {module.chapters.map(chapter => <div key={chapter.id} id={`journey-${chapter.id}`} className="pn-shelf">
          <p className="pn-shelf-title"><b>{chapter.title}</b> · {chapter.question}</p>
          <ul className="pn-rows">{own.filter(stop => chapter.topics.includes(stop.id)).map(stop => {
            const status = stationStatus(stop, progress), lab = stop.learning.kind === 'laboratory';
            return <li key={stop.id}><Link className={`pn-row-card pn-row-link is-${status}`} to={stop.href}>
              <span className={`pn-num pn-num--${status}`}>{status === 'done' ? <Check size={18} stroke="#fff"/> : String(stop.order).padStart(2, '0')}</span>
              <div><b lang="en" dir="auto">{stop.title}</b><small>{lab ? t('common.handsOnLab') : activityFor(stop.id) || t('common.interactiveLesson')}</small></div>
              <span className={`pn-status is-${status}`}>{STATUS_LABEL[status]}</span></Link></li>;
          })}</ul>
        </div>)}
      </section>;
    })}

    <section aria-label={t('phone.lab.moreOf')}><ul className="pn-rows">
      <li><Link className="pn-row-card pn-row-link" to="/practice"><span className="pn-num pn-num--icon"><Book size={20}/></span><div><b>{t('labRoom.assessments')}</b><small>{t('labRoom.assessmentsBody')}</small></div></Link></li>
      <li><Link className="pn-row-card pn-row-link" to="/notebook"><span className="pn-num pn-num--icon"><Book size={20}/></span><div><b>{t('phone.lab.notebook')}</b><small>{t('phone.lab.notebookBody')}</small></div></Link></li>
    </ul><p className="pn-note">{t('phone.lab.moreFields')}</p></section>
  </main></Framed>;
}

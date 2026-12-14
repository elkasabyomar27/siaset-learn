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
      <div><p className="pn-eyebrow">{done ? 'Your bench is ready' : 'Welcome to the lab'}</p><h1 className="pn-title">Lab</h1></div>
      <StatsStrip compact/>
    </header>

    <section className="pn-hero" aria-label="Next station">
      {next ? <>
        <p className="pn-hero-eyebrow">{fieldById(modules.find(m => m.id === next.module)?.field)?.title} · {modules.find(m => m.id === next.module)?.title} · Station {String(next.order).padStart(2, '0')}</p>
        <h2 className="pn-hero-title">{next.title}</h2>
        <p className="pn-hero-line">Challenge: {challengeFor(next.id)}</p>
        <Link className="pn-btn pn-btn--orange" to={next.href}>{stationStatus(next, progress) === 'progress' ? 'Resume station' : 'Start station'}</Link>
      </> : <p className="pn-hero-title">Every station is complete. Revisit any of them below, or test yourself in Practice.</p>}
      <div className="pn-hero-progress"><div className="pn-bar" role="progressbar" aria-label="Stations completed" aria-valuemin={0} aria-valuemax={stops.length} aria-valuenow={done}><span style={{width: `${Math.round(done / stops.length * 100)}%`}}/></div><span>{done} / {stops.length}</span></div>
      <p className="pn-hero-line">{earned} of {badges.length} chapter badges · {['tn5', 'tn3'].filter(id => labs?.[id]).length} of 2 hands-on labs saved</p>
    </section>

    <div className="pn-persist"><PersistenceStatus/></div>

    <section aria-labelledby="pn-guided-h"><h2 id="pn-guided-h" className="pn-section-title">Hands-on labs</h2>
      <ul className="pn-rows">
        {guided.map(stop => { const status = stationStatus(stop, progress); return <li key={stop.id}><Link className={`pn-row-card pn-row-link is-${status}`} to={stop.href}>
          <span className="pn-num pn-num--icon"><Flask size={20}/></span>
          <div><b>{stop.title}</b><small>{challengeFor(stop.id)}</small></div>
          <span className={`pn-status is-${status}`}>{STATUS_LABEL[status]}</span></Link></li>; })}
        <li><Link className="pn-row-card pn-row-link pn-row-card--dark" to="/lab/transposable-elements/sandbox">
          <span className="pn-num pn-num--icon"><Flask size={20}/></span>
          <div><b>Sandbox: no script, any order</b><small>Try Tn5 or Tn3 freely. Session only, never records progress.</small></div></Link></li>
      </ul></section>

    <section aria-labelledby="pn-fields-h"><h2 id="pn-fields-h" className="pn-section-title">Choose a field</h2>
      <div role="group" aria-label="Field" className="pn-chips">
        {[{id: 'all', title: 'All fields'}, ...fields].map(f => <button key={f.id} type="button" className="pn-chip-btn" aria-pressed={field === f.id} onClick={() => setField(f.id)}>{f.title}<span>{count(f.id)}</span></button>)}
      </div></section>

    {shown.map(module => {
      const own = stops.filter(stop => stop.module === module.id);
      return <section key={module.id} id={`module-${module.id}`} tabIndex={-1} className="pn-module-section" aria-labelledby={`module-h-${module.id}`}>
        <p className="pn-eyebrow">{fieldById(module.field)?.title} · {own.filter(stop => stop.completed).length} of {own.length} stations done</p>
        <h2 id={`module-h-${module.id}`} className="pn-title pn-title--sm">{module.title}</h2>
        <p className="pn-note">{module.summary}</p>
        {module.chapters.map(chapter => <div key={chapter.id} id={`journey-${chapter.id}`} className="pn-shelf">
          <p className="pn-shelf-title"><b>{chapter.title}</b> · {chapter.question}</p>
          <ul className="pn-rows">{own.filter(stop => chapter.topics.includes(stop.id)).map(stop => {
            const status = stationStatus(stop, progress), lab = stop.learning.kind === 'laboratory';
            return <li key={stop.id}><Link className={`pn-row-card pn-row-link is-${status}`} to={stop.href}>
              <span className={`pn-num pn-num--${status}`}>{status === 'done' ? <Check size={18} stroke="#fff"/> : String(stop.order).padStart(2, '0')}</span>
              <div><b>{stop.title}</b><small>{lab ? 'Hands-on lab' : activityFor(stop.id) || 'Interactive lesson'}</small></div>
              <span className={`pn-status is-${status}`}>{STATUS_LABEL[status]}</span></Link></li>;
          })}</ul>
        </div>)}
      </section>;
    })}

    <section aria-label="More of the lab"><ul className="pn-rows">
      <li><Link className="pn-row-card pn-row-link" to="/practice"><span className="pn-num pn-num--icon"><Book size={20}/></span><div><b>Module assessments</b><small>Each module has its own assessment. Check what you know, then review your evidence.</small></div></Link></li>
      <li><Link className="pn-row-card pn-row-link" to="/notebook"><span className="pn-num pn-num--icon"><Book size={20}/></span><div><b>Your notebook</b><small>Finish a station and it lands in your notebook with its evidence.</small></div></Link></li>
    </ul><p className="pn-note">More fields are joining the lab. New modules from other fields appear here with the same stations, notebook and practice.</p></section>
  </main></Framed>;
}

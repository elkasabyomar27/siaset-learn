import { useLayoutEffect, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { useProgress } from '../features/transposable-elements/useProgress.js';
import { journeyStops } from '../features/transposable-elements/journey.js';
import { modules, fields, fieldById } from '../features/transposable-elements/curriculum/modules.js';
import { challengeFor, activityFor } from '../features/transposable-elements/curriculum/stations.js';
import { fmtNumber, t } from '../i18n/index.js';
import PersistenceStatus from '../features/transposable-elements/PersistenceStatus.jsx';
import { stationStatus, STATUS_LABEL, chapterBadges } from './labData.js';

const TOUR_KEY = 'siaset-lab-tour-v1';
const tourSeen = () => { try { return localStorage.getItem(TOUR_KEY) === 'done'; } catch { return true; } };
const markTour = () => { try { localStorage.setItem(TOUR_KEY, 'done'); } catch { /* per-viewer convenience only */ } };

const TOUR = [
  [t('labRoom.tour1'), t('labRoom.tour1Body')],
  [t('labRoom.tour2'), t('labRoom.tour2Body')],
  [t('labRoom.tour3'), t('labRoom.tour3Body')],
];

export default function LabRoom() {
  const { progress, labs } = useProgress();
  const { hash } = useLocation();
  const [field, setField] = useState('all');
  const [tour, setTour] = useState(() => (tourSeen() ? -1 : 0));
  const stops = journeyStops(progress, labs, '/lab');
  const done = stops.filter(stop => stop.completed).length;
  const next = stops.find(stop => !stop.completed);
  const badges = chapterBadges(stops);
  const earned = badges.filter(badge => badge.earned).length;
  const shown = modules.filter(module => field === 'all' || module.field === field);

  useLayoutEffect(() => {
    const id = hash.slice(1);
    if (!id.startsWith('module-')) return;
    const module = modules.find(m => `module-${m.id}` === id);
    if (module) setField('all');
    const target = document.getElementById(id);
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: 'start' });
  }, [hash]);

  const closeTour = () => { markTour(); setTour(-1); };
  const count = id => stops.filter(stop => id === 'all' || fieldById(modules.find(m => m.id === stop.module)?.field)?.id === id).length;

  return <main className="lab-room">
    {tour >= 0 && <section className="lab-tour" aria-labelledby="tour-h" aria-live="polite">
      <p className="lab-eyebrow on-dark">{t('labRoom.firstVisit', {n: tour + 1, total: TOUR.length})}</p>
      <h2 id="tour-h">{TOUR[tour][0]}</h2>
      <p>{TOUR[tour][1]}</p>
      <ol className="lab-tour-dots" aria-hidden="true">{TOUR.map((_, i) => <li key={i} className={i <= tour ? 'on' : ''}/>)}</ol>
      <div className="lab-tour-actions">
        {tour < TOUR.length - 1 ? <button type="button" className="lab-button lab-button--amber" onClick={() => setTour(tour + 1)}>{t('btn.next')}</button> : <button type="button" className="lab-button lab-button--amber" onClick={closeTour}>{t('btn.startExploring')}</button>}
        <button type="button" className="lab-text-button on-dark" onClick={closeTour}>{t('btn.skipTour')}</button>
      </div>
    </section>}

    <section className="lab-room-hero" aria-labelledby="lab-h">
      <div className="lab-room-welcome">
        <p className="lab-eyebrow on-dark">{done ? t('labRoom.ready') : t('labRoom.welcome')}</p>
        <h1 id="lab-h">{done ? t('labRoom.titleBack') : t('labRoom.titleNew')}</h1>
        {next ? <div className="lab-next">
          <div className="lab-next-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M9 3h6M10 3v7L4 19q-1 2 2 2h12q3 0 2-2l-6-9V3M7 15h10"/></svg></div>
          <div className="lab-next-copy">
            <p>{fieldById(modules.find(m => m.id === next.module)?.field)?.title} · {modules.find(m => m.id === next.module)?.title} · {t('common.stationN', {n: String(next.order).padStart(2, '0')})}</p>
            <b>{next.title}</b>
            <span>{t('labRoom.challenge', {text: challengeFor(next.id)})}</span>
          </div>
          <Link className="lab-button lab-button--amber" to={next.href}>{stationStatus(next, progress) === 'progress' ? t('btn.resumeStation') : t('btn.startStation')} <span className="rtl-mirror" aria-hidden="true">→</span></Link>
        </div> : <p className="lab-next-done">{t('labRoom.allDone')}</p>}
      </div>
      <aside className="lab-room-progress" aria-label={t('labRoom.yourProgress')}>
        <div className="lab-room-progress-head"><b>{t('labRoom.progressAll')}</b><bdi dir="ltr"><strong>{done}</strong> / {stops.length}</bdi></div>
        <div className="lab-progress" role="progressbar" aria-label={t('common.stationsCompleted')} aria-valuemin={0} aria-valuemax={stops.length} aria-valuenow={done}><i style={{ width: `${Math.round(done / stops.length * 100)}%` }}/></div>
        <p className="lab-quiet">{t('labRoom.evidenceNote')}</p>
        <div className="lab-room-tiles">
          <div className="tile-teal"><span>{t('labRoom.chapterBadges')}</span><b>{t('common.nOfM', {n: earned, m: badges.length})}</b></div>
          <div className="tile-amber"><span>{t('labRoom.handsOnLabs')}</span><b>{t('common.nOfM', {n: ['tn5', 'tn3'].filter(id => labs?.[id]).length, m: 2})}</b></div>
        </div>
        <Link className="lab-link" to="/notebook">{t('btn.openNotebook')} <span className="rtl-mirror" aria-hidden="true">→</span></Link>
      </aside>
    </section>

    <PersistenceStatus/>

    <section className="lab-fields" aria-labelledby="fields-h">
      <div><p className="lab-eyebrow">{t('labRoom.theLab')}</p><h2 id="fields-h">{t('labRoom.chooseField')}</h2></div>
      <div role="group" aria-label={t('common.field')} className="lab-pills">
        {[{ id: 'all', title: t('common.allFields') }, ...fields].map(f => <button key={f.id} type="button" aria-pressed={field === f.id} onClick={() => setField(f.id)}>{f.title}<span>{count(f.id)}</span></button>)}
      </div>
    </section>

    {shown.map(module => {
      const own = stops.filter(stop => stop.module === module.id);
      return <section key={module.id} id={`module-${module.id}`} tabIndex={-1} className="lab-module" aria-labelledby={`module-h-${module.id}`}>
        <header className="lab-module-head">
          <div>
            <p className="lab-eyebrow"><span className="lab-field-chip">{fieldById(module.field)?.title.toUpperCase()}</span>{t('labRoom.moduleStations', {stations: t('common.stationsCount', {count: module.topics.length})})}</p>
            <h2 id={`module-h-${module.id}`}>{module.title}</h2>
            <p>{module.summary}</p>
          </div>
          <p className="lab-module-count">{t('labRoom.moduleDone', {n: <b>{fmtNumber(own.filter(stop => stop.completed).length)}</b>, count: own.length})}</p>
        </header>
        {module.chapters.map(chapter => <div key={chapter.id} className="lab-shelf" id={`journey-${chapter.id}`}>
          <p className="lab-shelf-title"><b>{chapter.title}</b> · {chapter.question}</p>
          <ul className="lab-station-grid">
            {own.filter(stop => chapter.topics.includes(stop.id)).map(stop => {
              const status = stationStatus(stop, progress);
              return <li key={stop.id}><Link className={`lab-station is-${status}`} to={stop.href}>
                <span className="lab-station-top"><span className="lab-station-num">{String(stop.order).padStart(2, '0')}</span><span className={`lab-status is-${status}`}>{STATUS_LABEL[status]}{status === 'done' ? ' ✓' : ''}</span></span>
                <b>{stop.title}</b>
                <span className="lab-station-kind">{stop.learning.kind === 'laboratory' ? t('common.handsOnLab') : activityFor(stop.id) || t('common.interactiveLesson')}</span>
              </Link></li>;
            })}
          </ul>
        </div>)}
      </section>;
    })}

    <section className="lab-more" aria-label={t('labRoom.more')}>
      <Link className="lab-more-card is-dark" to="/lab/transposable-elements/sandbox"><span className="lab-eyebrow on-dark">{t('labRoom.freeBench')}</span><b>{t('labRoom.sandbox')}</b><span>{t('labRoom.sandboxBody')}</span></Link>
      <Link className="lab-more-card" to="/practice"><span className="lab-eyebrow">{t('labRoom.practiceEyebrow')}</span><b>{t('labRoom.assessments')}</b><span>{t('labRoom.assessmentsBody')}</span></Link>
      <div className="lab-more-card is-placeholder"><span className="lab-eyebrow">{t('landing.nextField')}</span><b>{t('labRoom.moreFields')}</b><span>{t('labRoom.moreFieldsBody')}</span></div>
    </section>
  </main>;
}

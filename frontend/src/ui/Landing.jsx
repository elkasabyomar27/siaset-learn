import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import Brand from '../Brand.jsx';
import { useAuth } from '../auth/AuthProvider.jsx';
import { profileDetails } from '../auth/profile.js';
import { useProgress } from '../features/transposable-elements/useProgress.js';
import { journeyStops } from '../features/transposable-elements/journey.js';
import { modules, fields, allChapters, fieldById } from '../features/transposable-elements/curriculum/modules.js';
import { fmtNumber, t } from '../i18n/index.js';
import { activityFor } from '../features/transposable-elements/curriculum/stations.js';

const reducedMotion = () => { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };

function useCountUp(targets) {
  const [k, setK] = useState(0);
  useEffect(() => {
    if (reducedMotion()) { setK(1); return undefined; }
    let raf, start;
    const tick = now => { start ??= now; const t = Math.min(1, (now - start) / 1400); setK(1 - (1 - t) ** 3); if (t < 1) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  return targets.map(value => Math.round(value * k));
}

const RUNGS = Array.from({ length: 22 }, (_, i) => ({ i, element: i >= 9 && i <= 13 }));

function Helix() {
  return <figure className="landing-helix" role="img" aria-label={t('landing.helixAlt')}>
    <div className="landing-orbit landing-orbit--outer" aria-hidden="true"/>
    <div className="landing-orbit landing-orbit--inner" aria-hidden="true"/>
    <div className="helix-stage" aria-hidden="true">
      <div className="helix">
        {RUNGS.map(({ i, element }) => <div key={i} className={`helix-rung${element ? ' is-element' : ''}`} style={{ top: `${i * 19}px`, transform: `rotateY(${i * 22}deg)` }}><i/><b/><b/></div>)}
      </div>
    </div>
    <figcaption className="helix-legend"><span><i className="host"/>{t('landing.hostDna')}</span><span><i className="element"/>{t('landing.element')}</span><span>{t('landing.hoverPause')}</span></figcaption>
  </figure>;
}

const GUESSES = [t('landing.guess1'), t('landing.guess2'), t('landing.guess3')];

// A simplified animation teaser. It does not use or replace the lab engine; the real station does.
function LiveDemo() {
  const [guess, setGuess] = useState(null), [phase, setPhase] = useState('idle');
  const timer = useRef();
  useEffect(() => () => clearTimeout(timer.current), []);
  const run = () => {
    if (guess === null || phase !== 'idle') return;
    setPhase('lift');
    timer.current = setTimeout(() => setPhase('inserted'), reducedMotion() ? 0 : 750);
  };
  const placed = phase === 'inserted', right = guess === 0;
  const message = !placed ? (guess === null ? t('landing.pickPrediction') : t('landing.locked'))
    : right ? t('landing.right') : t('landing.wrong');
  return <section className="landing-live" aria-labelledby="live-h">
    <div className="landing-live-copy">
      <p className="lab-eyebrow"><span className="live-dot" aria-hidden="true"/>{t('landing.liveEyebrow')}</p>
      <h2 id="live-h">{t('landing.liveQuestion')}</h2>
      <div role="radiogroup" aria-label={t('landing.yourPrediction')} className="landing-guesses">
        {GUESSES.map((label, i) => <button key={label} type="button" role="radio" aria-checked={guess === i} disabled={phase !== 'idle'} onClick={() => setGuess(i)}>{label}</button>)}
      </div>
      <div className="landing-live-actions">
        <button type="button" className="lab-button" disabled={guess === null || phase !== 'idle'} onClick={run}>{t('btn.runTransposition')} <span className="rtl-mirror" aria-hidden="true">→</span></button>
        <button type="button" className="lab-text-button" onClick={() => { clearTimeout(timer.current); setGuess(null); setPhase('idle'); }}>↺ {t('btn.reset')}</button>
      </div>
      <p role="status" className={`lab-callout${placed ? (right ? ' is-good' : ' is-warn') : ''}`}>{message}</p>
    </div>
    <div className="landing-live-stage">
      <div className="landing-vitals">
        <span>{t('landing.copies')} <b>1</b></span><span>{t('landing.molecules')} <b>{placed ? 3 : 2}</b></span><span>{t('landing.state')} <b className="accent">{placed ? t('landing.inserted') : phase === 'lift' ? t('landing.moving') : t('landing.separate')}</b></span>
      </div>
      <div className="landing-stage-scroll" dir="ltr">
        <div className={`landing-stage is-${phase}`} role="img" aria-label={placed ? t('landing.stageAfter') : t('landing.stageBefore')}>
          <span className="stage-label stage-label--donor">{t('landing.donor')}</span>
          <div className="stage-donor a"/><div className="stage-donor b"/>
          <span className="stage-label stage-label--target">{t('landing.targetRing')}</span>
          <div className="stage-ring"/>
          <div className="stage-chip">Tn5</div>
          <div className="stage-repeat left"/><div className="stage-repeat right"/>
        </div>
      </div>
      <p className="landing-stage-note">{t('landing.stageNote')}</p>
    </div>
  </section>;
}

export default function Landing() {
  const { user } = useAuth();
  const { progress, labs } = useProgress();
  const stops = journeyStops(progress, labs, '/');
  const done = stops.filter(stop => stop.completed).length;
  const next = stops.find(stop => !stop.completed);
  const [nStations, nFields, nModules] = useCountUp([stops.length, fields.length, modules.length]);
  const name = user ? profileDetails(user).name : '';
  const labCount = stops.filter(stop => stop.learning.kind === 'laboratory').length;

  return <main className="landing">
    <div className="landing-hero-band">
      <section className="landing-hero" aria-labelledby="hero">
        <div className="landing-hero-copy">
          <div className="landing-hero-logo"><Brand tone="dark"/></div>
          <p className="lab-eyebrow on-dark">{t('landing.heroEyebrow')}</p>
          <h1 id="hero">{t('landing.heroTitle1')}<br/><span>{t('landing.heroTitle2')}</span></h1>
          <p className="landing-lede">{t('landing.lede')}</p>
          {user
            ? <div className="landing-resume">
                <div>
                  <p className="lab-eyebrow on-dark">{name ? t('landing.welcomeBackName', {name: name.toUpperCase()}) : t('landing.welcomeBack')}</p>
                  <p className="landing-resume-title">{next ? t('landing.resumeStation', {n: String(next.order).padStart(2, '0'), title: next.title}) : t('landing.allDone')}</p>
                  <div className="lab-progress on-dark" role="progressbar" aria-label={t('common.stationsCompleted')} aria-valuemin={0} aria-valuemax={stops.length} aria-valuenow={done}><i style={{ width: `${Math.round(done / stops.length * 100)}%` }}/></div>
                  <p className="landing-resume-meta">{t('common.nOfMStations', {n: done, count: stops.length})}</p>
                </div>
                <div className="landing-resume-actions">
                  <Link className="lab-button lab-button--amber" to={next ? next.href : '/lab'}>{next ? t('btn.resumeStation') : t('btn.revisitLab')} <span className="rtl-mirror" aria-hidden="true">→</span></Link>
                  <Link className="lab-link on-dark" to="/lab">{t('btn.openLabRoom')}</Link>
                </div>
              </div>
            : <div className="landing-guest">
                <div className="landing-guest-actions">
                  <Link className="lab-button lab-button--amber lab-button--lg" to="/lab">{t('btn.enterLabNoAccount')} <span className="rtl-mirror" aria-hidden="true">→</span></Link>
                  <Link className="lab-button lab-button--ghost lab-button--lg" to="/account">{t('btn.createAccount')}</Link>
                </div>
                <p className="landing-guest-note">{t('landing.guestNote')}</p>
              </div>}
        </div>
        <Helix/>
      </section>
    </div>

    <section className="landing-facts" aria-label={t('landing.atAGlance')}>
      <p><b>{fmtNumber(nStations)}</b>{t('landing.factStations')}</p>
      <p><b>{fmtNumber(nFields)}</b>{t('landing.factFields')}</p>
      <p><b>{fmtNumber(nModules)}</b>{t('landing.factModules', {n: allChapters.length})}</p>
      <p><b><bdi>{labCount} + 1</bdi></b>{t('landing.factLabs')}</p>
      <p><b>{t('landing.free')}</b>{t('landing.factFree')}</p>
    </section>

    <div className="landing-body">
      <LiveDemo/>

      <section id="how" className="landing-section" aria-labelledby="how-h" tabIndex={-1}>
        <div className="landing-section-head"><p className="lab-eyebrow">{t('landing.howEyebrow')}</p><h2 id="how-h">{t('landing.howTitle')}</h2></div>
        <ol className="landing-steps">
          <li><span className="step-1">1</span><b>{t('landing.step1')}</b><p>{t('landing.step1Body')}</p></li>
          <li><span className="step-2">2</span><b>{t('landing.step2')}</b><p>{t('landing.step2Body')}</p></li>
          <li><span className="step-3">3</span><b>{t('landing.step3')}</b><p>{t('landing.step3Body')}</p></li>
          <li><span className="step-4">4</span><b>{t('landing.step4')}</b><p>{t('landing.step4Body')}</p></li>
        </ol>
      </section>

      <section id="fields" className="landing-section" aria-labelledby="fields-h" tabIndex={-1}>
        <div className="landing-section-head row">
          <div><p className="lab-eyebrow">{t('landing.fieldsEyebrow')}</p><h2 id="fields-h">{t('landing.fieldsTitle')}</h2><p>{t('landing.fieldsBody')}</p></div>
          <Link className="lab-link" to="/stations">{t('btn.browseStations')} <span className="rtl-mirror" aria-hidden="true">→</span></Link>
        </div>
        <div className="landing-field-grid">
          {modules.map(module => <Link key={module.id} className="landing-field-card tilt" to={`/lab#module-${module.id}`}>
            <span className="lab-field-chip">{t('landing.fieldChip', {title: fieldById(module.field)?.title.toUpperCase()})}</span>
            <span className="lab-eyebrow">{t('landing.moduleChip', {stations: t('common.stationsCount', {count: module.topics.length}), chapters: t('common.chaptersCount', {count: module.chapters.length})})}</span>
            <span className="landing-field-title depth">{module.title}</span>
            <span className="landing-field-summary">{module.summary}</span>
            <span className="landing-field-tags">{[...new Set(module.topics.map(topic => activityFor(topic.id)).filter(Boolean))].slice(0, 4).map(tag => <span key={tag}>{tag}</span>)}</span>
            <span className="landing-field-open">{t('btn.openModule')} <span className="rtl-mirror" aria-hidden="true">→</span></span>
          </Link>)}
          <div className="landing-field-card is-placeholder">
            <span className="lab-field-chip muted">{t('landing.nextField')}</span>
            <span className="landing-field-title">{t('landing.moreFields')}</span>
            <span className="landing-field-summary">{t('landing.moreFieldsBody')}</span>
          </div>
        </div>
      </section>

      <section className="landing-peek" aria-labelledby="peek-h">
        <div>
          <p className="lab-eyebrow">{t('landing.peekEyebrow')}</p>
          <h2 id="peek-h">{t('landing.peekTitle')}</h2>
          <p>{t('landing.peekBody')}</p>
          <Link className="lab-link" to="/lab/transposable-elements?experiment=tn5">{t('btn.tryStation06')} <span className="rtl-mirror" aria-hidden="true">→</span></Link>
        </div>
        <div className="landing-device" aria-hidden="true">
          <div className="device-banner">{t('landing.deviceBanner')}</div>
          <div className="device-body">
            <div className="device-col"><i/><i className="on"/><i/><i/></div>
            <div className="device-canvas"><svg width="140" height="120" viewBox="0 0 140 120"><circle cx="70" cy="60" r="44" fill="none" stroke="#176D80" strokeWidth="8"/><path d="M70 16 A44 44 0 0 1 108 38" fill="none" stroke="#F5B75E" strokeWidth="10"/></svg></div>
            <div className="device-col"><i className="predict"/><i/><i className="go"/></div>
          </div>
        </div>
      </section>

      <section id="teachers" className="landing-teachers" aria-labelledby="teach-h" tabIndex={-1}>
        <div>
          <p className="lab-eyebrow on-dark">{t('landing.teachEyebrow')}</p>
          <h2 id="teach-h">{t('landing.teachTitle')}</h2>
          <p>{t('landing.teachBody')}</p>
          <div className="landing-teachers-actions">
            <Link className="lab-button lab-button--aqua" to={user ? '/teach' : '/account'}>{user ? t('btn.requestTeacher') : t('btn.signInToRequestTeacher')}</Link>
            <Link className="lab-link on-dark" to="/classes">{t('landing.joiningClass')} <span className="rtl-mirror" aria-hidden="true">→</span></Link>
          </div>
        </div>
        <ul>
          <li><b>{t('landing.teach1')}</b><span>{t('landing.teach1Body')}</span></li>
          <li><b>{t('landing.teach2')}</b><span>{t('landing.teach2Body')}</span></li>
          <li><b>{t('landing.teach3')}</b><span>{t('landing.teach3Body')}</span></li>
        </ul>
      </section>

      <section className="landing-honest" aria-labelledby="honest-h">
        <h2 id="honest-h">{t('landing.honest')}</h2>
        <div><b>{t('landing.honest1')}</b><p>{t('landing.honest1Body')}</p></div>
        <div><b>{t('landing.honest2')}</b><p>{t('landing.honest2Body')}</p></div>
        <div><b>{t('landing.honest3')}</b><p>{t('landing.honest3Body')}</p></div>
      </section>

      <section className="landing-final" aria-labelledby="cta-h">
        <h2 id="cta-h">{user ? t('landing.finalUser') : t('landing.finalGuest')}</h2>
        <Link className="lab-button lab-button--navy lab-button--lg" to={user && next ? next.href : '/lab'}>{user && next ? t('btn.resumeYourStation') : t('btn.enterLab')} <span className="rtl-mirror" aria-hidden="true">→</span></Link>
      </section>
    </div>

    <footer className="lab-footer-bar"><Brand tone="light"/><p>{t('landing.footer')}</p></footer>
  </main>;
}

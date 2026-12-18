import {useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {Link, useLocation} from 'react-router';
import {useProgress} from '../features/transposable-elements/useProgress.js';
import {buildModulePath, defaultModuleId, moduleIdFromPath, moduleSummaries} from './pathModel.js';
import {StatsStrip} from './chrome.jsx';
import {DailyStrip, ReviewCard, StreakBanner} from './DailyUi.jsx';
import {InstallPrompt} from './InstallUi.jsx';
import {Check, Chevron, Book, Flask, Star} from './icons.jsx';
import {t, tPlain} from '../i18n/index.js';

const MODULE_KEY = 'siaset-phone-module-v1';
const STARTED_KEY = 'siaset-phone-started-v1';
export const readStoredModule = () => { try { return localStorage.getItem(MODULE_KEY); } catch { return null; } };
export const rememberModule = id => { try { localStorage.setItem(MODULE_KEY, id); localStorage.setItem(STARTED_KEY, '1'); } catch { /* optional */ } };
export const hasOpenedPath = () => { try { return localStorage.getItem(STARTED_KEY) === '1'; } catch { return false; } };

const ROW = 108;          // height of a station row
const CURRENT_EXTRA = 112; // room above the "Up next" node for its bubble
const PAD = 22;

/** The decorative double helix behind one unit's stations. Pure drawing: the real controls are the links above it. */
function Strand({height}) {
  const strands = [], rungs = [];
  const half = 200, amp = 105, start = 10;
  const wave = sign => {
    let d = `M195 ${start}`;
    for (let y = start, k = 0; y < height; y += half, k += 1) {
      const dir = (k % 2 === 0 ? 1 : -1) * sign;
      d += ` C ${195 + dir * amp} ${y + 80}, ${195 + dir * amp} ${y + 140}, 195 ${y + half}`;
    }
    return d;
  };
  for (let y = 40; y < height - 20; y += 50) {
    const phase = Math.sin(Math.PI * (y - start) / half);
    const reach = Math.abs(phase) * 70;
    if (reach > 12) rungs.push(`M${195 - reach} ${y} H${195 + reach}`);
  }
  strands.push(wave(1), wave(-1));
  return <svg className="pn-strand" viewBox={`0 0 390 ${height}`} preserveAspectRatio="none" aria-hidden="true" focusable="false" style={{height}}>
    <path d={strands[0]} fill="none" stroke="#68D9D1" strokeWidth="8" strokeLinecap="round" opacity=".55" vectorEffect="non-scaling-stroke"/>
    <path d={strands[1]} fill="none" stroke="#176D80" strokeWidth="8" strokeLinecap="round" opacity=".35" vectorEffect="non-scaling-stroke"/>
    <path d={rungs.join(' ')} fill="none" stroke="#CBD9E2" strokeWidth="4" strokeLinecap="round" vectorEffect="non-scaling-stroke"/>
  </svg>;
}

function Station({stop, side, current}) {
  const lab = stop.learning.kind === 'laboratory';
  const state = stop.completed ? 'done' : current ? 'current' : 'open';
  const verb = stop.completed ? tPlain('phone.path.stationDone') : current ? tPlain('btn.startStation') : tPlain('phone.path.station');
  const label = tPlain('phone.path.nodeLabel', {verb, title: stop.title});
  const body = stop.completed ? <Check size={30} stroke="#FFFFFF" width={3}/> : current ? <Flask size={38} stroke="#10283F"/> : lab ? <Flask size={26} stroke="#526B7C"/> : <Book size={26} stroke="#526B7C"/>;
  return <div className={`pn-row${current ? ' is-current' : ''}`} style={{'--x': side === 'left' ? '31%' : '69%', height: ROW + (current ? CURRENT_EXTRA : 0)}}>
    {current && <div className="pn-bubble"><p>{t('phone.path.upNext')}</p><p lang="en" dir="auto">{stop.title}</p></div>}
    <div className="pn-node-wrap" style={{top: current ? CURRENT_EXTRA : 8}}>
      {stop.href
        ? <Link to={stop.href} className={`pn-node pn-node--${state}`} aria-label={label} data-station={stop.id}>{body}</Link>
        : <span className={`pn-node pn-node--${state} is-unavailable`} role="img" aria-label={tPlain('phone.path.unavailable', {title: stop.title})}>{body}</span>}
      {!current && <span className="pn-node-label" aria-hidden="true" lang="en" dir="auto">{stop.title}</span>}
    </div>
  </div>;
}

function Unit({unit, current}) {
  const height = unit.stops.reduce((sum, stop) => sum + ROW + (stop.id === current?.id ? CURRENT_EXTRA : 0), PAD * 2);
  return <section className="pn-unit" aria-labelledby={`unit-${unit.id}`}>
    <div className="pn-banner">
      <p className="pn-banner-eyebrow">{t('phone.path.unitOf', {n: unit.index, m: unit.total})}</p>
      <h2 id={`unit-${unit.id}`} lang="en" dir="auto">{unit.title}</h2>
      <div className="pn-banner-progress">
        <div className="pn-bar" role="progressbar" aria-label={tPlain('phone.path.unitProgress', {title: unit.title})} aria-valuemin={0} aria-valuemax={unit.stops.length} aria-valuenow={unit.done}><span style={{width: `${unit.stops.length ? unit.done / unit.stops.length * 100 : 0}%`}}/></div>
        <span>{t('phone.path.nOfM', {n: unit.done, m: unit.stops.length})}</span>
      </div>
    </div>
    <div className="pn-strand-wrap" style={{height}}>
      <Strand height={height}/>
      <div className="pn-rows" style={{paddingTop: PAD}}>
        {unit.stops.map((stop, i) => <Station key={stop.id} stop={stop} side={i % 2 === 0 ? 'left' : 'right'} current={stop.id === current?.id}/>)}
      </div>
    </div>
  </section>;
}

function ModuleSheet({summaries, activeId, onClose, opener}) {
  const sheet = useRef(null);
  useEffect(() => {
    const items = sheet.current?.querySelectorAll('a');
    (sheet.current?.querySelector('[aria-current="true"]') ?? items?.[0])?.focus();
    const onKey = event => {
      if (event.key === 'Escape') { onClose(); return; }
      if (event.key !== 'Tab') return;
      const focusable = [...sheet.current.querySelectorAll('a, button')];
      const first = focusable[0], last = focusable.at(-1);
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); opener?.focus(); };
  }, [onClose, opener]);
  return <div className="pn-scrim" onClick={onClose}>
    <div className="pn-modal" role="dialog" aria-modal="true" aria-labelledby="module-sheet-title" ref={sheet} onClick={event => event.stopPropagation()}>
      <span className="pn-grabber" aria-hidden="true"/>
      <h2 id="module-sheet-title">{t('phone.path.chooseModule')}</h2>
      <ul className="pn-module-list">
        {summaries.map(item => <li key={item.id}>
          <Link to={item.basePath} onClick={onClose} className={`pn-module${item.id === activeId ? ' is-active' : ''}`} aria-current={item.id === activeId ? 'true' : undefined}>
            <span className="pn-module-text"><b lang="en">{item.title}</b><small>{t('phone.path.moduleStations', {done: item.done, total: item.total})}</small></span>
            <span className="pn-bar pn-bar--light" aria-hidden="true"><span style={{width: `${item.percent}%`}}/></span>
          </Link>
        </li>)}
      </ul>
      <button type="button" className="pn-btn pn-btn--ghost" onClick={onClose}>{t('btn.close')}</button>
    </div>
  </div>;
}

export default function LearnPath() {
  const {pathname} = useLocation();
  const {progress, labs} = useProgress();
  const fromUrl = moduleIdFromPath(pathname);
  const moduleId = fromUrl ?? defaultModuleId(progress, labs, readStoredModule());
  const path = useMemo(() => buildModulePath(moduleId, progress, labs), [moduleId, progress, labs]);
  const summaries = useMemo(() => moduleSummaries(progress, labs), [progress, labs]);
  const [sheet, setSheet] = useState(false);
  const opener = useRef(null);
  const closeSheet = useRef(() => setSheet(false)).current;
  useEffect(() => { rememberModule(path.module.id); }, [path.module.id]);

  // Bring the "Up next" station into view when the path opens.
  const scrolled = useRef(null);
  useLayoutEffect(() => {
    if (scrolled.current === path.module.id) return;
    scrolled.current = path.module.id;
    const node = document.querySelector(`[data-station="${path.current?.id}"]`);
    if (!node) { window.scrollTo(0, 0); return; }
    const rect = node.getBoundingClientRect();
    // Only scroll when the next station starts below the first screen.
    window.scrollTo({top: rect.top + rect.height > window.innerHeight * 0.72 ? Math.max(0, rect.top + window.scrollY - window.innerHeight * 0.42) : 0, behavior: 'instant'});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path.module.id, path.current?.id]);

  const assessmentHref = path.module.id === 'transposable-elements' ? '/learn/transposable-elements/assessment' : `/learn/transposable-elements/assessment?module=${path.module.id}`;
  return <div className="pn-path">
    <header className="pn-path-header">
      <img className="pn-logo" src="/branding/siaset-logo-compact-light.svg" alt="SiaSet" width="112" height="32"/>
      <button type="button" ref={opener} className="pn-module-pill" aria-label={tPlain('phone.path.switchModule', {module: path.module.title})} aria-haspopup="dialog" aria-expanded={sheet} onClick={() => setSheet(true)}>
        <span className="pn-dot" aria-hidden="true"/><span className="pn-pill-text" lang="en">{path.module.title}</span><Chevron size={14} stroke="#10283F"/>
      </button>
    </header>
    <div className="pn-path-stats"><StatsStrip/><DailyStrip/></div>
    <div className="pn-path-cards"><StreakBanner/><ReviewCard/><InstallPrompt stationsDone={summaries.reduce((sum, item) => sum + item.done, 0)}/></div>
    <h1 className="pn-sr">{t('phone.path.srTitle', {module: path.module.title, done: path.done, total: path.total})}</h1>
    {path.units.map(unit => <Unit key={unit.id} unit={unit} current={path.current}/>)}
    <div className="pn-row pn-row--end" style={{'--x': '50%', height: ROW}}>
      <div className="pn-node-wrap" style={{top: 8}}>
        <Link to={assessmentHref} className="pn-node pn-node--open" aria-label={tPlain('phone.path.practiceAria', {module: path.module.title})}><Star size={26} stroke="#526B7C"/></Link>
        <span className="pn-node-label" aria-hidden="true">{t('phone.complete.practice')}</span>
      </div>
    </div>
    {sheet && <ModuleSheet summaries={summaries} activeId={path.module.id} onClose={closeSheet} opener={opener.current}/>}
  </div>;
}

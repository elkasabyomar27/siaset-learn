import {useEffect, useLayoutEffect, useRef} from 'react';
import {Link} from 'react-router';
import {Close} from './icons.jsx';
import {sheetTop} from './stationLayout.js';
import StationFit from './StationFit.jsx';
import {hasPlan} from './stationPlans.js';
import {t} from '../i18n/index.js';

const SHEET_LEAD = 24;
const ROOT = '.lesson-body > section, .lab-page > main.story-lab';

/**
 * The hands-on station layout: a navy screen with the experiment's visual in a card on top and its controls
 * in a white bottom sheet. The experiment components are hosted unchanged; station.css arranges their own
 * sections (header text and the first figure above, everything else in the sheet). Here we only measure where
 * the sheet starts and flag visuals that are wider than the screen so they can show a swipe hint.
 */
export default function PhoneStation({title, chip, activity, children}) {
  const fit = !!activity && hasPlan(activity);
  const heading = useRef(null);
  const station = useRef(null);
  useEffect(() => { heading.current?.focus({preventScroll: true}); window.scrollTo({top: 0, behavior: 'instant'}); }, []);
  useLayoutEffect(() => {
    const el = station.current;
    if (!el || fit) return undefined;
    let observed = new Set();
    const resizer = new ResizeObserver(() => measure());
    function measure() {
      const root = el.querySelector(ROOT);
      if (!root) return;
      const base = el.getBoundingClientRect().top;
      const items = [...root.children].filter(child => getComputedStyle(child).display !== 'none').map(child => ({top: child.getBoundingClientRect().top - base, order: Number.parseInt(getComputedStyle(child).order, 10) || 0}));
      const top = sheetTop(items, SHEET_LEAD);
      el.style.setProperty('--pn-sheet-top', `${top}px`);
      for (const figure of root.querySelectorAll(':scope > figure, :scope > section > figure, .sl-stage-wrap')) figure.toggleAttribute('data-pn-pan', figure.scrollWidth > figure.clientWidth + 2);
    }
    function watch() {
      const root = el.querySelector(ROOT);
      if (!root) return;
      const next = new Set([el, root, ...root.children]);
      for (const node of observed) if (!next.has(node)) resizer.unobserve(node);
      for (const node of next) if (!observed.has(node)) resizer.observe(node);
      observed = next;
      measure();
    }
    const mutations = new MutationObserver(watch);
    mutations.observe(el, {childList: true, subtree: true});
    watch();
    return () => { resizer.disconnect(); mutations.disconnect(); };
  }, [fit]);
  return <div className={`pn-station${fit ? ' pn-fit' : ''}`} ref={station}>
    <h1 className="pn-sr" ref={heading} tabIndex={-1} lang="en">{title}</h1>
    {fit ? <StationFit activity={activity} chip={chip}/> : chip && <p className="pn-station-chip" aria-hidden="true">{chip}</p>}
    {children}
  </div>;
}

/** Top bar for stations that are not inside the lesson player (the sandbox): close, label. */
export function StationBar({closeTo, label}) {
  return <header className="pn-lesson-top pn-station-bar">
    <Link to={closeTo} className="pn-close" aria-label={t('phone.step.closeStation')}><Close size={22} stroke="#C6DBE5"/></Link>
    <span className="pn-station-bar-label">{label}</span>
  </header>;
}

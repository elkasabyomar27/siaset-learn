import {useCallback, useLayoutEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {useNavigate} from 'react-router';
import {Sheet} from './ui.jsx';
import {planFor} from './stationPlans.js';

const ROOT = '.lesson-body > section, .lab-page > main.story-lab';
const SCROLLERS = '.cb-canvas, .kg-canvas, .tsd-canvas, .al-strip, .pb-rail, .rl-stage, .gel-figure';
const GOALS = '.pb-goals .eyebrow, .investigations-head b';

/**
 * Fits a hosted experiment on one screen. The experiment's own markup is never moved: stationPlans.js names each part's role
 * (result, verdict, controls, info) and fit.css lays those roles out as one card. Here we tag the parts, show only the open
 * tab's controls, and render the tab row (portalled into the experiment's own section so CSS `order` can place it) and the
 * Info button that opens everything that is not on the card.
 */
export default function StationFit({activity, chip}) {
  const marker = useRef(null);
  const plan = planFor(activity);
  const navigate = useNavigate();
  const [root, setRoot] = useState(null);
  const [tabs, setTabs] = useState([]);
  const [active, setActive] = useState(null);
  const [goals, setGoals] = useState('');
  const [info, setInfo] = useState(null);
  const wanted = useRef(null);
  const run = useRef(() => {});

  useLayoutEffect(() => {
    const el = marker.current?.parentElement;
    if (!el || !plan) return undefined;
    const marked = new Set();
    run.current = () => {
      const found = el.querySelector(ROOT);
      setRoot(previous => previous === found ? previous : found);
      if (!found) return;
      found.setAttribute('data-pn-activity', activity);
      const next = tagParts(found, plan, wanted.current, marked);
      setTabs(previous => sameList(previous, next.tabs) ? previous : next.tabs);
      setActive(previous => previous === next.active ? previous : next.active);
      setGoals(previous => previous === next.goals ? previous : next.goals);
    };
    const mutations = new MutationObserver(() => run.current());
    mutations.observe(el, {childList: true, subtree: true});
    run.current();
    return () => { mutations.disconnect(); for (const node of marked) clearTags(node); };
  }, [plan, activity]);

  const choose = useCallback(label => { wanted.current = label; run.current(); }, []);
  const open = () => setInfo(infoHtml(marker.current?.parentElement?.querySelector(ROOT), plan));
  const follow = event => {
    const link = event.target.closest?.('a[href^="/"]');
    if (!link) return;
    event.preventDefault();
    setInfo(null);
    navigate(link.getAttribute('href'));
  };

  return <>
    <span ref={marker} hidden/>
    <div className="pn-fit-bar">
      <p className="pn-fit-chip">{chip}</p>
      {goals && <button type="button" className="pn-fit-pill" onClick={open}>{goals}</button>}
      <button type="button" className="pn-fit-info" onClick={open} aria-label="About this station: goal, goals list and notes"><span aria-hidden="true">i</span>Info</button>
    </div>
    {root && tabs.length > 1 && createPortal(<div className="pn-fit-tabs" data-pn="tabs" role="tablist" aria-label="Controls">
      {tabs.map(label => <button type="button" role="tab" key={label} aria-selected={label === active} aria-label={/^\d+$/.test(label) ? `Sample ${label}` : undefined} onClick={() => choose(label)}>{label}</button>)}
    </div>, root)}
    {info !== null && <Sheet title="About this station" onClose={() => setInfo(null)} tall>
      <div className="pn-host pn-info" onClick={follow}><div className="app workspace-shell lab-shell" data-surface="academic" dangerouslySetInnerHTML={{__html: info}}/></div>
    </Sheet>}
  </>;
}

const sameList = (a, b) => a.length === b.length && a.every((item, i) => item === b[i]);

function clearTags(node) {
  node.removeAttribute('data-pn');
  node.removeAttribute('data-pn-off');
  node.removeAttribute('data-pn-pan');
  node.removeAttribute('data-pn-solo');
}

/** Tag every part of the experiment with its role and hide the tabs that are not open. Returns what the React side shows. */
function tagParts(root, plan, wanted, marked) {
  for (const node of marked) clearTags(node);
  marked.clear();
  const built = plan(root);
  const owners = new Set(built.parts.filter(p => p.role === 'ctl' && p.els.length && p.tab).flatMap(p => [].concat(p.tab)));
  const tabs = built.tabs.filter(label => owners.has(label));
  const active = tabs.includes(wanted) ? wanted : tabs.includes(built.start) ? built.start : tabs[0] ?? null;
  root.setAttribute('data-pn-root', '');
  root.toggleAttribute('data-pn-tabs', tabs.length > 1);
  const shown = (p, role) => p.role === role && p.els.length > 0 && !(p.tab !== undefined && active !== null && ![].concat(p.tab).includes(active));
  root.toggleAttribute('data-pn-empty', !built.parts.some(p => shown(p, 'result')));
  root.setAttribute('data-pn-hint', built.hint?.(active) ?? '');
  const shownControls = built.parts.filter(p => shown(p, 'ctl')).flatMap(p => p.els);
  for (const p of built.parts) {
    const own = p.tab === undefined ? null : [].concat(p.tab);
    for (const node of p.els) {
      node.setAttribute('data-pn', p.role);
      if (own && active !== null && !own.includes(active)) node.setAttribute('data-pn-off', '');
      marked.add(node);
    }
  }
  for (const node of marked) node.toggleAttribute('data-pn-solo', shownControls.length === 1 && node === shownControls[0]);
  for (const node of marked) if (node.dataset.pn === 'result') node.toggleAttribute('data-pn-pan', [node, ...node.querySelectorAll(SCROLLERS)].some(box => box.scrollWidth > box.clientWidth + 2));
  const goalText = root.querySelector(GOALS)?.textContent.match(/(\d+)\s*\/\s*(\d+)/);
  return {tabs, active, goals: goalText ? `Goals ${goalText[1]}/${goalText[2]}` : ''};
}

/** What the card leaves out, copied (ids removed) so the live experiment is never touched. */
function infoHtml(root, plan) {
  if (!root || !plan) return '';
  const wanted = plan(root).parts.filter(p => p.role === 'info' || p.also).flatMap(p => p.els);
  const picked = [...new Set(wanted)].filter(node => !wanted.some(other => other !== node && other.contains(node)));
  picked.sort((a, b) => a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1);
  return picked.map(node => {
    const copy = node.cloneNode(true);
    for (const item of [copy, ...copy.querySelectorAll('*')]) {
      item.removeAttribute('id');
      for (const name of ['data-pn', 'data-pn-off', 'data-pn-pan']) item.removeAttribute(name);
      if (item.tagName === 'DETAILS') item.setAttribute('open', '');
    }
    return copy.outerHTML;
  }).join('');
}

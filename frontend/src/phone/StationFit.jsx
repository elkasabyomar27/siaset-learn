import {useCallback, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {useNavigate} from 'react-router';
import {Sheet} from './ui.jsx';
import {planFor} from './stationPlans.js';
import {playSound} from './sound.js';
import SwipeSort from './SwipeSort.jsx';
import {EmptyState, GoalRing, Overlay} from './fitWidgets.jsx';

const ROOT = '.lesson-body > section, .lab-page > main.story-lab';
const SCROLLERS = '.cb-canvas, .kg-canvas, .tsd-canvas, .al-strip, .pb-rail, .rl-stage, .gel-figure';
const GOALS = '.pb-goals .eyebrow, .investigations-head b';
const SAY_SKIP = '.op-results, .what-changed, figcaption, .hg-step-label';
const COVER = {slots: '.pb-empty', meter: '.bw-readings', genes: '.op-result > b'};
const TAGS = ['data-pn-short', 'data-pn-cover', 'data-pn-lone', 'data-pn', 'data-pn-off', 'data-pn-pan', 'data-pn-solo', 'data-pn-title', 'data-pn-say', 'data-pn-tone'];
const NO_VIEW = {ordered: false, empty: false, hint: '', challenge: '', preview: '', overlay: '', game: ''};
const NO_AFTER = {predicted: '', clamped: false};

/**
 * Fits a hosted experiment on one screen. The experiment's own markup is never moved: stationPlans.js names each part's role
 * (result, verdict, controls, info) and fit.css lays those roles out as one card. Here we tag the parts, show only the open
 * tab's controls, and render the tab row (portalled into the experiment's own section so CSS `order` can place it) and the
 * Info button that opens everything that is not on the card.
 *
 * Everything else the phone adds is injected with a `pn-fit-` class and is derived from the experiment's DOM, never fed back:
 * the empty start screen, big answer buttons for predictions (they drive the real, hidden select), the "You predicted" chip,
 * the "Why?" sheet for a long outcome, numbered steps and the goal ring.
 */
export default function StationFit({activity, chip}) {
  const marker = useRef(null);
  const plan = planFor(activity);
  const navigate = useNavigate();
  const [root, setRoot] = useState(null);
  const [tabs, setTabs] = useState([]);
  const [active, setActive] = useState(null);
  const [goals, setGoals] = useState(null);
  const [view, setView] = useState(NO_VIEW);
  const [choices, setChoices] = useState([]);
  const [after, setAfter] = useState(NO_AFTER);
  const [info, setInfo] = useState(null);
  const [why, setWhy] = useState(null);
  const [pop, setPop] = useState(false);
  const [announce, setAnnounce] = useState('');
  const lastGoals = useRef(null);
  const touched = useRef(false); // a goal counts as met only after the learner has done something here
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
      setGoals(previous => sameGoals(previous, next.goals) ? previous : next.goals);
      setView(previous => sameView(previous, next.view) ? previous : next.view);
      setChoices(previous => sameChoices(previous, next.choices) ? previous : next.choices);
      setAfter(previous => previous.predicted === next.after.predicted && previous.clamped === next.after.clamped ? previous : next.after);
    };
    let alive = true;
    // a prediction that is reset changes a property, not the DOM: re-read after any click or change inside the experiment
    const later = () => { touched.current = true; setTimeout(() => { if (alive) run.current(); }, 0); };
    const mutations = new MutationObserver(() => run.current());
    mutations.observe(el, {childList: true, subtree: true});
    el.addEventListener('click', later, true);
    el.addEventListener('change', later, true);
    const resize = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => run.current());
    resize?.observe(el);
    run.current();
    return () => {
      alive = false;
      mutations.disconnect();
      resize?.disconnect();
      el.removeEventListener('click', later, true);
      el.removeEventListener('change', later, true);
      for (const node of marked) clearTags(node);
    };
  }, [plan, activity]);

  // a goal reached: tell screen readers always, and pop a short confirmation when motion is allowed
  useEffect(() => {
    if (!goals) { lastGoals.current = null; setPop(false); return undefined; }
    const before = lastGoals.current;
    lastGoals.current = goals.n;
    if (before === null || goals.n <= before || !touched.current) { setPop(false); return undefined; }
    setAnnounce(`Goal met. ${goals.n} of ${goals.total}.`);
    playSound('goal');
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    setPop(true);
    const timer = setTimeout(() => setPop(false), 2200);
    return () => clearTimeout(timer);
  }, [goals]);

  // another experiment in the same wrapper starts from scratch
  useEffect(() => { lastGoals.current = null; touched.current = false; setPop(false); }, [activity]);

  const choose = useCallback(label => { wanted.current = label; run.current(); }, []);
  const pick = useCallback((select, value) => {
    if (select.value === value) return;
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(select, value);
    select.dispatchEvent(new Event('change', {bubbles: true}));
  }, []);
  const open = () => setInfo(infoHtml(marker.current?.parentElement?.querySelector(ROOT), plan));
  const openWhy = () => setWhy(whyHtml(root));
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
      {goals && <span className="pn-fit-goal">
        <button type="button" className="pn-fit-pill" onClick={open} aria-label={`Goals: ${goals.n} of ${goals.total} met. Open the goals list`}><GoalRing {...goals}/><span aria-hidden="true">{goals.n}/{goals.total}</span></button>
        {pop && <span className="pn-fit-pop" aria-hidden="true">✓ Goal met</span>}
      </span>}
      <button type="button" className="pn-fit-info" onClick={open} aria-label="About this station: goal, goals list and notes"><span aria-hidden="true">i</span>Info</button>
      <span className="pn-fit-sr" role="status">{announce}</span>
    </div>
    {root && tabs.length > 1 && createPortal(<div className={`pn-fit-tabs${view.ordered ? ' pn-fit-tabs--steps' : ''}`} data-pn="tabs" role="tablist" aria-label="Controls">
      {tabs.map((label, i) => <button type="button" role="tab" key={label} aria-selected={label === active} aria-label={/^\d+$/.test(label) ? `Sample ${label}` : undefined} onClick={() => choose(label)}>
        {view.ordered ? <><span className="pn-fit-stepn" aria-hidden="true">{i + 1}</span><span className="pn-fit-stepl">{label}</span></> : label}
      </button>)}
    </div>, root)}
    {root && view.empty && <EmptyState root={root} preview={view.preview} challenge={view.challenge} hint={view.hint}/>}
    {root && view.game === 'swipe-sort' && createPortal(<SwipeSort root={root}/>, root, 'game')}
    {root && view.overlay && <Overlay root={root} spec={view.overlay} challenge={view.challenge}/>}
    {choices.map((c, i) => createPortal(<div className={`pn-fit-choices${c.options.some(([, text]) => text.split(/\s+/).some(word => word.length > 10)) ? ' pn-fit-choices--wide' : ''}`} role="group" aria-label={c.label || 'Choose an answer'}>
      {c.options.map(([value, text]) => <button type="button" className="pn-fit-choice" key={value} aria-pressed={c.value === value} onClick={() => pick(c.select, value)}>{text}</button>)}
    </div>, c.host, `choice${i}`))}
    {root && (after.predicted || after.clamped) && createPortal(<div className={`pn-fit-after${after.clamped ? ' pn-fit-after--inline' : ''}`} data-pn="after">
      {after.predicted && !after.clamped && <p className="pn-fit-predicted">You predicted: <b>{after.predicted}</b></p>}
      {after.clamped && <button type="button" className="pn-fit-why" onClick={openWhy}>Why?</button>}
    </div>, root)}
    {info !== null && <Sheet title="About this station" onClose={() => setInfo(null)} tall>
      <div className="pn-host pn-info" onClick={follow}><div className="app workspace-shell lab-shell" data-surface="academic" dangerouslySetInnerHTML={{__html: info}}/></div>
    </Sheet>}
    {why !== null && <Sheet title="Why?" onClose={() => setWhy(null)}>
      <div className="pn-host pn-info"><div className="pn-fit-whybody" data-tone={why.tone} dangerouslySetInnerHTML={{__html: why.html}}/></div>
    </Sheet>}
  </>;
}

const sameList = (a, b) => a.length === b.length && a.every((item, i) => item === b[i]);
const sameGoals = (a, b) => a === b || (a !== null && b !== null && a.n === b.n && a.total === b.total);
const sameView = (a, b) => Object.keys(a).every(key => a[key] === b[key]);
const optionKey = options => options.map(pair => pair.join('\u0001')).join('\u0002');
const sameChoices = (a, b) => a.length === b.length && a.every((c, i) => c.select === b[i].select && c.host === b[i].host && c.value === b[i].value && c.label === b[i].label && optionKey(c.options) === optionKey(b[i].options));

function clearTags(node) {
  for (const name of TAGS) node.removeAttribute(name);
  if (node.hasAttribute('data-pn-sel')) for (const name of ['data-pn-sel', 'aria-hidden', 'tabindex']) node.removeAttribute(name);
}

/** The box that holds an outcome's wording: the verdict itself, or the .pb-verdict inside a live region. */
function sayBox(el) {
  if (el.matches(SAY_SKIP)) return null;
  const box = el.querySelector(':scope > .pb-verdict') ?? el;
  return box.querySelector('ul, table, .op-result') ? null : box;
}

function toneOf(box) {
  if (box.matches('.is-good, .hg-ok')) return 'good';
  if (box.matches('.is-bad, .hg-no, .rejected')) return 'bad';
  const text = box.textContent.trim();
  return /^[✓✔]/.test(text) ? 'good' : /^[✗✕✘]/.test(text) ? 'bad' : '';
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
  const empty = built.isEmpty ? built.isEmpty(root) : !built.parts.some(p => shown(p, 'result'));
  root.toggleAttribute('data-pn-empty', empty);
  root.setAttribute('data-pn-hint', built.hint?.(active) ?? '');
  const shownControls = built.parts.filter(p => shown(p, 'ctl')).flatMap(p => p.els);
  for (const p of built.parts) {
    const own = p.tab === undefined ? null : [].concat(p.tab);
    for (const node of p.els) {
      node.setAttribute('data-pn', p.role);
      if ((own && active !== null && !own.includes(active)) || (built.isEmpty && empty && p.role === 'result')) node.setAttribute('data-pn-off', '');
      marked.add(node);
    }
  }
  for (const node of marked) node.toggleAttribute('data-pn-solo', shownControls.length === 1 && node === shownControls[0]);
  // one group of options plus its action row: on short phones the tab name stands in for the group's label
  const groups = shownControls.filter(node => !node.matches('.pb-actions, .tsd-actions, .sl-actions, .hg-actions'));
  for (const node of marked) node.toggleAttribute('data-pn-lone', groups.length === 1 && node === groups[0]);
  for (const node of marked) if (node.dataset.pn === 'result') node.toggleAttribute('data-pn-pan', [node, ...node.querySelectorAll(SCROLLERS)].some(box => box.scrollWidth > box.clientWidth + 2));

  // a plan with a title opts into the app-style result card: the title replaces the experiment's all-caps heading
  root.toggleAttribute('data-pn-v2', Boolean(built.title));
  if (built.title) for (const p of built.parts) if (p.role === 'result') for (const node of p.els) {
    const target = node.querySelector(':scope > .pb-stage-head > span:first-child') ?? node;
    target.setAttribute('data-pn-title', built.title);
    marked.add(target);
  }

  // outcomes: tone, a two-line clamp, and whether anything is cut off (then "Why?" opens the full text)
  const says = [];
  for (const p of built.parts) if (shown(p, 'verdict')) for (const el of p.els) {
    const box = sayBox(el);
    if (!box) continue;
    box.setAttribute('data-pn-say', '');
    const tone = toneOf(box);
    if (tone) box.setAttribute('data-pn-tone', tone);
    marked.add(box);
    if (box.textContent.trim() && box.getClientRects().length) says.push({box, tab: p.tab});
  }
  if (built.title) for (const band of root.querySelectorAll('.gel-band')) band.style.setProperty('--pn-dy', String(Math.max(0, band.y.baseVal.value - 30)));
  const clamped = says.some(({box}) => box.scrollHeight > box.clientHeight + 1);

  // predictions: each select in the controls is answered with big buttons; the real select stays, hidden, and is driven by them
  const found = [];
  for (const select of root.querySelectorAll('select')) {
    if (!select.closest('[data-pn=ctl]')) continue;
    const options = [...select.options].filter(o => o.value && !o.disabled).map(o => [o.value, o.textContent.trim()]);
    if (!options.length) continue;
    const host = select.closest('label') ?? select.parentElement;
    select.setAttribute('data-pn-sel', '');
    select.setAttribute('aria-hidden', 'true');
    select.setAttribute('tabindex', '-1');
    marked.add(select);
    const owner = built.parts.find(p => p.role === 'ctl' && p.els.some(node => node.contains(select)));
    found.push({select, host, options, value: select.value, label: host.querySelector(':scope > span')?.textContent.trim() ?? '', tab: owner?.tab});
  }
  const related = (a, b) => a === undefined || b === undefined || [].concat(a).some(x => [].concat(b).includes(x));
  const answered = found.find(c => c.value && says.some(s => related(s.tab, c.tab)));

  // long names on the anatomy naming buttons get their short form ("Target-site duplication (host repeat)" -> "TSD")
  for (const button of root.querySelectorAll('.al-labels button')) {
    const name = button.textContent.trim();
    const short = /\(/.test(name) ? name.split(/[\s-]+/).filter(word => /^[A-Za-z]/.test(word)).slice(0, 3).map(word => word[0].toUpperCase()).join('') : '';
    if (short.length > 1) { button.setAttribute('data-pn-short', short); marked.add(button); }
  }

  // a drawn overlay covers the experiment's own text for the same thing (the text stays in the DOM for screen readers)
  const overlay = built.overlay ? overlayOf(built.overlay, root) : '';
  if (overlay) for (const node of root.querySelectorAll(COVER[built.overlay])) { node.setAttribute('data-pn-cover', ''); marked.add(node); }

  const goalText = root.querySelector(GOALS)?.textContent.match(/(\d+)\s*\/\s*(\d+)/);
  return {
    tabs, active,
    goals: goalText ? {n: Number(goalText[1]), total: Number(goalText[2])} : null,
    view: {ordered: Boolean(built.ordered), empty: root.hasAttribute('data-pn-empty'), hint: built.hint?.(active) ?? '', challenge: (typeof built.challenge === 'function' ? built.challenge(active) : built.challenge) ?? '', preview: built.preview ?? '', overlay, game: built.game ?? ''},
    choices: found.map(c => ({select: c.select, host: c.host, options: c.options, value: c.value, label: c.label})),
    after: {predicted: answered ? answered.options.find(([v]) => v === answered.value)?.[1] ?? '' : '', clamped},
  };
}

/** What a phone-only overlay draws, read from the experiment's own rendered text (never fed back). '' = nothing to draw, the text shows. */
function overlayOf(kind, root) {
  if (kind === 'slots') {
    const total = root.querySelector('.pb-stage-head')?.textContent.match(/\/\s*(\d+)\s*parts/)?.[1] ?? '5';
    return `slots:${root.querySelectorAll('.pb-tile').length}:${total}`;
  }
  if (kind === 'meter') {
    const text = root.querySelector('.bw-readings:not([data-pn-off])')?.textContent.match(/A260\s*([\d.]+).*?A280\s*([\d.]+).*?A230\s*([\d.]+)/);
    return text ? `meter:${text[1]}:${text[2]}:${text[3]}` : '';
  }
  if (kind === 'genes') {
    const genes = [...root.querySelectorAll('.op-results .op-result')].map(card => {
      const m = card.querySelector('b')?.textContent.trim().match(/^(\S+)\s+Gene\s+(\w+):\s*(.+)$/);
      const tone = card.className.match(/op-result--(\w+)/)?.[1] ?? '';
      return m ? `${m[2]}|${m[1]}|${m[3]}|${tone}` : '';
    });
    return genes.length && genes.every(Boolean) ? `genes:${genes.join(';')}` : '';
  }
  return '';
}

/** The full outcome text for the "Why?" sheet: a copy with ids removed, so the live experiment is never touched. */
function whyHtml(root) {
  const shown = [...(root?.querySelectorAll('[data-pn-say]') ?? [])].filter(node => node.textContent.trim() && node.getClientRects().length);
  const box = shown.find(node => node.scrollHeight > node.clientHeight + 1) ?? shown[0]; // the outcome that is cut off
  if (!box) return {html: '', tone: ''};
  const copy = box.cloneNode(true);
  for (const item of [copy, ...copy.querySelectorAll('*')]) {
    item.removeAttribute('id');
    for (const name of TAGS) item.removeAttribute(name);
  }
  return {html: copy.outerHTML, tone: box.getAttribute('data-pn-tone') ?? ''};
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
      for (const name of TAGS) item.removeAttribute(name);
      if (item.tagName === 'DETAILS') item.setAttribute('open', '');
    }
    return copy.outerHTML;
  }).join('');
}

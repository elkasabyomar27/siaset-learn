import {useEffect, useRef, useState} from 'react';
import {playSound} from './sound.js';

/**
 * Phone game for the sorting bench: one element card at a time. Swipe left/right to choose the class (I or II),
 * then up/down to choose the copy outcome. The game never judges anything itself: it presses the bench's own
 * card and grid buttons (which stay in the DOM, hidden) and reads the bench's own feedback, so the results are
 * exactly the desktop experiment's. Every swipe has a button fallback, and the arrow keys work on the card.
 */
const CLASS = {I: 'Class I', II: 'Class II'};
const CLASS_HINT = {I: 'RNA intermediate', II: 'DNA-based'};
const COPIES = {increase: 'Copies increase', same: 'Copies stay the same'};
const CELL = (cls, copies) => (copies === 'increase' ? 0 : 2) + (cls === 'I' ? 0 : 1); // grid buttons: increase I, II, same I, II
const PULL = 70; // px past which a release counts as a swipe

function read(root) {
  const cards = [...root.querySelectorAll('.cs-tray .cs-card')].map(button => ({
    button,
    name: button.querySelector('b')?.firstChild?.textContent.trim() ?? button.textContent.trim(),
    hypothetical: Boolean(button.querySelector('b small')),
    steps: [...button.querySelectorAll('.cs-steps em')].map(em => ({text: em.textContent.trim(), rna: em.classList.contains('is-rna')})),
  }));
  const cells = [...root.querySelectorAll('.cs-grid .cs-cell')];
  const piles = cells.map(cell => [...cell.querySelectorAll('.cs-placed')].map(p => p.textContent.replace('✓', '').trim()));
  const verdicts = [...root.querySelectorAll(':scope > .pb-verdict')];
  const say = verdicts.at(-1);
  const restart = root.querySelector(':scope > .pb-actions button');
  return {
    cards, cells, piles, restart,
    say: say ? {title: say.querySelector('b')?.textContent.trim() ?? '', text: say.textContent.replace(say.querySelector('b')?.textContent ?? '', '').trim(), good: say.classList.contains('is-good')} : null,
    canRestart: Boolean(restart && !restart.disabled),
  };
}

const key = s => [s.cards.map(c => c.name).join('|'), s.piles.map(p => p.join(',')).join('/'), s.say ? `${s.say.good}${s.say.title}${s.say.text}` : '', s.canRestart].join('#');

export default function SwipeSort({root}) {
  const [state, setState] = useState(() => read(root));
  const [cls, setCls] = useState(null); // chosen class for the top card, then the copy swipe
  const [drag, setDrag] = useState(null); // {x, y}
  const [fly, setFly] = useState(null); // 'good' | 'bad' animation on the card
  const start = useRef(null);
  const stamp = useRef(key(state));

  useEffect(() => {
    root.setAttribute('data-pn-game', 'swipe-sort');
    const update = () => {
      const next = read(root);
      const k = key(next);
      if (k !== stamp.current) { stamp.current = k; setState(next); }
    };
    const watch = new MutationObserver(update);
    watch.observe(root, {childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['disabled', 'class']});
    return () => { watch.disconnect(); root.removeAttribute('data-pn-game'); };
  }, [root]);

  const top = state.cards[0];
  const done = state.cards.length === 0;

  function chooseClass(value) { setCls(value); setDrag(null); playSound('tap'); }

  function chooseCopies(value) {
    if (!top || !cls) return;
    const before = state.cards.length;
    top.button.click(); // select the card on the bench
    // the bench re-renders between the two clicks: find the grid button again after React has flushed
    setTimeout(() => {
      const cell = root.querySelectorAll('.cs-grid .cs-cell')[CELL(cls, value)];
      cell?.click();
      setTimeout(() => {
        const placed = read(root).cards.length < before;
        playSound(placed ? 'correct' : 'wrong');
        setFly(placed ? 'good' : 'bad');
        setTimeout(() => setFly(null), placed ? 320 : 420);
        setCls(null);
        setDrag(null);
      }, 0);
    }, 0);
  }

  function down(event) {
    if (!top || fly) return;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    start.current = {x: event.clientX, y: event.clientY};
    setDrag({x: 0, y: 0});
  }
  function move(event) {
    if (!start.current) return;
    const x = event.clientX - start.current.x, y = event.clientY - start.current.y;
    setDrag(cls ? {x: 0, y} : {x, y: 0});
  }
  function up() {
    if (!start.current || !drag) { start.current = null; return; }
    start.current = null;
    if (!cls && Math.abs(drag.x) > PULL) chooseClass(drag.x < 0 ? 'I' : 'II');
    else if (cls && Math.abs(drag.y) > PULL) chooseCopies(drag.y < 0 ? 'increase' : 'same');
    else setDrag(null);
  }
  function keys(event) {
    const map = cls ? {ArrowUp: () => chooseCopies('increase'), ArrowDown: () => chooseCopies('same'), Escape: () => setCls(null)} : {ArrowLeft: () => chooseClass('I'), ArrowRight: () => chooseClass('II')};
    if (map[event.key]) { event.preventDefault(); map[event.key](); }
  }

  const lean = drag ? (cls ? (drag.y < -PULL / 2 ? 'up' : drag.y > PULL / 2 ? 'down' : '') : (drag.x < -PULL / 2 ? 'left' : drag.x > PULL / 2 ? 'right' : '')) : '';
  const style = drag ? {transform: `translate(${drag.x}px, ${drag.y}px) rotate(${drag.x / 18}deg)`, transition: 'none'} : undefined;
  const sorted = state.piles.reduce((n, p) => n + p.length, 0);
  const total = sorted + state.cards.length;

  return <div className="pn-fit-game pn-fit-sort" data-pn="game" data-class={cls ?? ''}>
    <p className="pn-fit-sort-goal">{done ? 'All sorted!' : cls ? 'Now: do copies increase?' : 'Which class is it?'}</p>

    <div className="pn-fit-sort-stage">
      {!done && !cls && <>
        <span className={`pn-fit-sort-side pn-fit-sort-side--left${lean === 'left' ? ' is-hot' : ''}`} aria-hidden="true"><b>← {CLASS.I}</b><small>{CLASS_HINT.I}</small></span>
        <span className={`pn-fit-sort-side pn-fit-sort-side--right${lean === 'right' ? ' is-hot' : ''}`} aria-hidden="true"><b>{CLASS.II} →</b><small>{CLASS_HINT.II}</small></span>
      </>}
      {!done && cls && <>
        <span className={`pn-fit-sort-side pn-fit-sort-side--top${lean === 'up' ? ' is-hot' : ''}`} aria-hidden="true"><b>↑ {COPIES.increase}</b></span>
        <span className={`pn-fit-sort-side pn-fit-sort-side--bottom${lean === 'down' ? ' is-hot' : ''}`} aria-hidden="true"><b>↓ {COPIES.same}</b></span>
      </>}

      {top && <div key={top.name} className={`pn-fit-sort-card${fly ? ` is-${fly}` : ''}`} style={style} tabIndex={0} role="group"
        aria-label={`${top.name}${top.hypothetical ? ', hypothetical' : ''}. ${top.steps.map(s => s.text).join(', then ')}. ${cls ? `${CLASS[cls]} chosen. Swipe up if copies increase, down if they stay the same.` : 'Swipe left for Class I, right for Class II.'}`}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={keys}>
        {cls && <span className="pn-fit-sort-tag">{CLASS[cls]}</span>}
        <h3>{top.name}</h3>
        {top.hypothetical && <small className="pn-fit-sort-hypo">hypothetical</small>}
        <ol className="pn-fit-sort-path">{top.steps.map(s => <li key={s.text} className={s.rna ? 'is-rna' : ''}>{s.text}</li>)}</ol>
      </div>}
      {done && <div className="pn-fit-sort-done" aria-hidden="true">✓</div>}
    </div>

    {state.say && <p className={`pn-fit-sort-say${state.say.good ? ' is-good' : ' is-bad'}`} role="status"><span><b>{state.say.title}</b> {state.say.text}</span></p>}

    <div className="pn-fit-sort-buttons">
      {!done && !cls && <>
        <button type="button" onClick={() => chooseClass('I')}>← {CLASS.I}</button>
        <button type="button" onClick={() => chooseClass('II')}>{CLASS.II} →</button>
      </>}
      {!done && cls && <>
        <button type="button" onClick={() => chooseCopies('increase')}>↑ Increase</button>
        <button type="button" onClick={() => chooseCopies('same')}>↓ Same</button>
        <button type="button" className="pn-fit-sort-back" onClick={() => setCls(null)} aria-label="Back to choosing the class">Back</button>
      </>}
      {done && state.canRestart && <button type="button" onClick={() => state.restart?.click()}>Play again</button>}
    </div>

    <p className="pn-fit-sort-count" aria-hidden="true">{sorted} of {total} sorted</p>
    <div className="pn-fit-sort-board" aria-label={`${sorted} of ${total} sorted`}>
      {[['increase', 'I'], ['increase', 'II'], ['same', 'I'], ['same', 'II']].map(([copies, c]) => <div key={copies + c} className="pn-fit-sort-pile">
        <span className="pn-fit-sort-pilehead">{c} · {copies === 'increase' ? 'more copies' : 'same copies'}</span>
        {state.piles[CELL(c, copies)]?.map(name => <span key={name} className="pn-fit-sort-chip">{name}</span>)}
      </div>)}
    </div>
  </div>;
}

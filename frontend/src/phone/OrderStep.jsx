import {useState} from 'react';
import {createPortal} from 'react-dom';
import {hapticCorrect, hapticWrong} from './haptics.js';
import FeedbackSheet from './FeedbackSheet.jsx';
import {StepShell} from './AnswerStep.jsx';
import {checkOrder} from './practice.js';

/** Tile ids that spell the correct order (a tile with a repeated label can stand in for either copy). */
function solvedIds(item) {
  const left = [...item.tiles];
  return item.correct.map(label => left.splice(left.findIndex(tile => tile.label === label), 1)[0].id);
}

/**
 * "Put the parts in order": tap a part to add it to the row, tap a placed part to take it back.
 * `submit(ok)` records the result and answers {ok, xp}; nothing here touches lesson progress.
 */
export default function OrderStep({dock, chip, item, savedCorrect, submit, onContinue, continueLabel}) {
  const [answer, setAnswer] = useState(() => savedCorrect ? solvedIds(item) : []);
  const [phase, setPhase] = useState(savedCorrect ? 'right' : 'build');
  const [tries, setTries] = useState(0), [xp, setXp] = useState(0), [placed, setPlaced] = useState(0);
  const already = savedCorrect && tries === 0, building = phase === 'build', total = item.correct.length;
  const label = id => item.tiles.find(tile => tile.id === id).label;
  function check() {
    const result = checkOrder(item, answer), outcome = submit(result.ok);
    setTries(tries + 1); setXp(outcome.xp); setPlaced(result.placed);
    setPhase(result.ok ? 'right' : 'wrong');
    if (result.ok) hapticCorrect(); else hapticWrong();
  }
  return <>
    <StepShell chip={chip} title="Put the parts in order">
      <p className="pn-body">Build the <b>{item.label}</b> view from top to bottom. Tap a part to place it, tap a placed part to take it back.</p>
      <ol className="pn-slots" aria-label="Your order">
        {Array.from({length: total}, (_, slot) => {
          const id = answer[slot], filled = id !== undefined;
          const tone = phase === 'right' ? ' is-right' : phase === 'wrong' ? ' is-wrong' : '';
          return <li key={slot}>{filled
            ? <button type="button" className={`pn-slot is-filled${tone}`} disabled={!building} onClick={() => setAnswer(answer.filter(x => x !== id))} aria-label={`Part ${slot + 1}: ${label(id)}. Tap to remove.`}><i>{slot + 1}</i><span>{label(id)}</span></button>
            : <span className="pn-slot"><i>{slot + 1}</i></span>}</li>;
        })}
      </ol>
      <div role="group" aria-label="Parts to place" className="pn-pieces">
        {item.tiles.filter(tile => !answer.includes(tile.id)).map(tile => <button key={tile.id} type="button" className="pn-piece" disabled={!building} onClick={() => setAnswer([...answer, tile.id])}>{tile.label}</button>)}
      </div>
    </StepShell>
    {dock && createPortal(building
      ? <footer className="pn-footer"><button type="button" className="pn-btn pn-btn--teal" disabled={answer.length < total} onClick={check}>Check</button></footer>
      : <FeedbackSheet right={phase === 'right'} xp={phase === 'right' ? xp : 0}
          title={phase === 'right' ? (already ? 'You answered this correctly' : tries === 1 ? 'Right on the first try' : 'Correct') : 'Not quite'}
          text={phase === 'right' ? `Order: ${item.correct.join(', ')}. ${item.explanation}` : `${placed} of ${total} in the right place. Look at the arrows and the labels, then try again.`}
          actionLabel={phase === 'right' ? continueLabel : 'Try again'}
          onAction={phase === 'right' ? onContinue : () => { setAnswer([]); setPhase('build'); }}/>, dock)}
  </>;
}

import {useState} from 'react';
import {createPortal} from 'react-dom';
import {hapticCorrect, hapticWrong} from './haptics.js';
import FeedbackSheet from './FeedbackSheet.jsx';
import {StepShell} from './AnswerStep.jsx';
import {checkOrder} from './practice.js';
import {t, tPlain} from '../i18n/index.js';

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
    <StepShell chip={chip} title={t('phone.step.orderTitle')}>
      <p className="pn-body">{t('phone.step.orderBody', {view: <b lang="en" dir="ltr">{item.label}</b>})}</p>
      <ol className="pn-slots" aria-label={t('phone.step.yourOrder')} lang="en">
        {Array.from({length: total}, (_, slot) => {
          const id = answer[slot], filled = id !== undefined;
          const tone = phase === 'right' ? ' is-right' : phase === 'wrong' ? ' is-wrong' : '';
          return <li key={slot}>{filled
            ? <button type="button" className={`pn-slot is-filled${tone}`} disabled={!building} onClick={() => setAnswer(answer.filter(x => x !== id))} aria-label={tPlain('phone.step.partAria', {n: slot + 1, label: label(id)})}><i>{slot + 1}</i><span>{label(id)}</span></button>
            : <span className="pn-slot"><i>{slot + 1}</i></span>}</li>;
        })}
      </ol>
      <div role="group" aria-label={t('phone.step.partsToPlace')} className="pn-pieces" lang="en">
        {item.tiles.filter(tile => !answer.includes(tile.id)).map(tile => <button key={tile.id} type="button" className="pn-piece" disabled={!building} onClick={() => setAnswer([...answer, tile.id])}>{tile.label}</button>)}
      </div>
    </StepShell>
    {dock && createPortal(building
      ? <footer className="pn-footer"><button type="button" className="pn-btn pn-btn--teal" disabled={answer.length < total} onClick={check}>{t('btn.check')}</button></footer>
      : <FeedbackSheet right={phase === 'right'} xp={phase === 'right' ? xp : 0}
          title={phase === 'right' ? (already ? t('phone.step.answeredBefore') : tries === 1 ? t('phone.step.firstTry') : t('phone.step.correct')) : t('phone.step.notQuite')}
          text={phase === 'right' ? t('phone.step.orderRight', {order: item.correct.join(', '), explanation: item.explanation}) : t('phone.step.orderWrong', {placed, total})}
          actionLabel={phase === 'right' ? continueLabel : t('btn.tryAgain')}
          onAction={phase === 'right' ? onContinue : () => { setAnswer([]); setPhase('build'); }}/>, dock)}
  </>;
}

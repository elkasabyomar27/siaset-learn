import {useEffect, useRef, useState, useMemo} from 'react';
import {createPortal} from 'react-dom';
import {hapticCorrect, hapticWrong} from './haptics.js';
import FeedbackSheet from './FeedbackSheet.jsx';
import {seededShuffle} from './practice.js';
import {playSound} from './sound.js';
import {t} from '../i18n/index.js';

/** `contentLang` marks the title as lesson content (English for now), so it keeps its own language and direction. */
export function StepShell({chip, tone = 'teal', title, contentLang, children}) {
  const heading = useRef(null);
  useEffect(() => { heading.current?.focus({preventScroll: true}); window.scrollTo({top: 0, behavior: 'instant'}); }, []);
  return <div className="pn-step">
    <span className={`pn-chip-label pn-chip-label--${tone}`}>{chip}</span>
    <h1 className="pn-h1" ref={heading} tabIndex={-1} lang={contentLang} dir={contentLang ? 'auto' : undefined}>{title}</h1>
    {children}
  </div>;
}

/**
 * Pick, press Check, read the verdict. Used for the lesson questions and for the explorer
 * lessons' predictions. `submit(choice)` records through the existing progress calls and answers {ok, xp}.
 */
export function AnswerStep({dock, chip, tone, title, lead, diagram, options, correctIndex, savedCorrect, submit, right: rightCopy, wrong: wrongCopy, onContinue, continueLabel, lockWrong = false, wrongTitle = t('phone.step.notQuite'), shuffleSeed = null}) {
  // Shown order only: every index below is still the option's original index, so saved answers are unchanged.
  const order = useMemo(() => (shuffleSeed == null ? options.map((_, i) => i) : seededShuffle(options.map((_, i) => i), String(shuffleSeed))), [options, shuffleSeed]);
  const [selected, setSelected] = useState(savedCorrect ? correctIndex : null);
  const [phase, setPhase] = useState(savedCorrect ? 'right' : 'choose');
  const [tries, setTries] = useState(0);
  const [xp, setXp] = useState(0);
  const already = savedCorrect && tries === 0;
  function check() {
    if (selected === null) return;
    const result = submit(selected);
    setTries(tries + 1);
    setXp(result.xp);
    setPhase(result.ok ? 'right' : 'wrong');
    if (result.ok) hapticCorrect(); else hapticWrong();
  }
  const reveal = lockWrong && phase === 'wrong';
  const verdict = i => phase === 'choose' ? (selected === i ? 'is-selected' : '') : reveal && i === correctIndex ? 'is-right' : i === selected ? (phase === 'right' ? 'is-right' : 'is-wrong') : '';
  const locked = phase !== 'choose';
  return <>
    <StepShell chip={chip} tone={tone} title={title} contentLang="en">
      <div className="pn-en" lang="en" dir="auto">{lead}{diagram}</div>
      <div role="group" aria-label={t('phone.step.answers')} className="pn-answers" lang="en">
        {order.map(i => { const option = options[i]; return <button key={option} type="button" aria-pressed={selected === i} disabled={locked} className={`pn-answer ${verdict(i)}`} onClick={() => { playSound('tap'); setSelected(i); }}>
          <span dir="auto">{option}</span>
          {phase !== 'choose' && (i === selected || (reveal && i === correctIndex)) && <Mark right={phase === 'right' || i === correctIndex}/>}
        </button>; })}
      </div>
    </StepShell>
    {dock && createPortal(phase === 'choose'
      ? <footer className="pn-footer"><button type="button" className="pn-btn pn-btn--teal" disabled={selected === null} onClick={check}>{t('btn.check')}</button></footer>
      : <FeedbackSheet right={phase === 'right'} xp={phase === 'right' ? xp : 0}
          title={phase === 'right' ? (already ? t('phone.step.answeredBefore') : tries === 1 ? t('phone.step.firstTry') : t('phone.step.correct')) : wrongTitle}
          text={phase === 'right' ? rightCopy : wrongCopy}
          actionLabel={phase === 'right' || lockWrong ? continueLabel : t('btn.tryAgain')}
          onAction={phase === 'right' || lockWrong ? onContinue : () => { setSelected(null); setPhase('choose'); }}/>, dock)}
  </>;
}

function Mark({right}) {
  return right
    ? <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>
    : <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>;
}


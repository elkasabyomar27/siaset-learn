import {useEffect, useRef} from 'react';
import {Check, Cross} from './icons.jsx';
import {playSound} from './sound.js';
import {t} from '../i18n/index.js';

/** The sheet that slides up after Check: success is green on a mint tint, a miss is red on a blush tint. */
export default function FeedbackSheet({right, title, text, xp = 0, actionLabel, onAction}) {
  const button = useRef(null);
  useEffect(() => { button.current?.focus({preventScroll: true}); }, []);
  return <section className={`pn-sheet pn-sheet--${right ? 'right' : 'wrong'}`} role="status" aria-live="polite">
    <div className="pn-sheet-head">
      <span className="pn-sheet-mark">{right ? <Check size={24} stroke="#FFFFFF" width={3}/> : <Cross size={22} stroke="#FFFFFF" width={3}/>}</span>
      <p className="pn-sheet-title">{title}</p>
      {xp > 0 && <bdi className="pn-xp-gain" dir="ltr">{t('phone.xpGain', {n: xp})}</bdi>}
    </div>
    <p className="pn-sheet-text" dir="auto">{text}</p>
    <button type="button" ref={button} className={`pn-btn ${right ? 'pn-btn--green' : 'pn-btn--red'}`} onClick={() => { playSound('tap'); onAction(); }}>{actionLabel}</button>
  </section>;
}

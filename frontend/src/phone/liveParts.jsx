import {Close} from './icons.jsx';
import {Link} from 'react-router';
import {Shape} from './icons.jsx';
import {t} from '../i18n/index.js';

/** Standings: rank, name, score. The row for `highlight` (the player's own id) is marked. */
export function Board({players, limit, highlight}) {
  return <ol className="pn-board">{players.slice(0, limit).map((p, i) => <li key={p.user_id} className={p.user_id === highlight ? 'is-me' : ''}>
    <span className="pn-rank">{i + 1}</span><span className="pn-pname"><bdi>{p.nickname}</bdi></span><b>{p.score}</b></li>)}</ol>;
}

/** Seconds left as a number and a bar that drains. */
export function Timer({remaining, seconds}) {
  if (remaining == null) return null;
  const share = seconds ? Math.max(0, Math.min(1, remaining / seconds)) : 0;
  return <div className={`pn-timer${remaining <= 5 ? ' is-low' : ''}`} role="timer" aria-label={String(t('phone.board.secondsLeft', {count: remaining})).replace(/[\u2066-\u2069]/g, '')}>
    <b aria-hidden="true">{remaining}</b><div className="pn-timebar" aria-hidden="true"><span style={{width: `${share * 100}%`}}/></div>
  </div>;
}

/** The round letter-and-shape badge on an answer, so the colour is never the only cue. */
export const AnswerBadge = ({k}) => <span className={`pn-shape pn-shape--${k}`} aria-hidden="true"><Shape kind={k}/></span>;

/** Top bar of a live screen with a clear exit on the left. */
export function LiveTop({exitTo, exitLabel, title, meta, right}) {
  return <header className="pn-livetop">
    <Link to={exitTo} className="pn-close" aria-label={exitLabel}><Close size={24}/></Link>
    <div className="pn-livetop-text"><b>{title}</b>{meta && <small>{meta}</small>}</div>
    {right}
  </header>;
}

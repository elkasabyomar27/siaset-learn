import {Link, useParams} from 'react-router';
import {useAuth} from '../auth/AuthProvider.jsx';
import {useHostGame} from '../classroom/liveGame.js';
import {Check, Play} from './icons.jsx';
import {formatPin} from './classModel.js';
import {Gate, Notice, useConfirm} from './ui.jsx';
import {AnswerBadge, Board, LiveTop, Timer} from './liveParts.jsx';

function Podium({players}) {
  const slots = [1, 0, 2].filter(i => players[i]);
  return <div className="pn-podium" aria-label="Top three">{slots.map(i => <div key={i} className={`pn-podium-${i + 1}`}>
    <b className="pn-pname">{players[i].nickname}</b><span>{players[i].score}</span><div className="pn-block">{i + 1}</div></div>)}</div>;
}

function Host({client, sessionId}) {
  const {session, players, answered, message, remaining, advance, endGame} = useHostGame(client, sessionId);
  const [confirm, confirmNode] = useConfirm();
  if (!session) return <main className="pn-livepage pn-livepage--dark"><LiveTop exitTo="/teach" exitLabel="Back to teaching" title="Live quiz"/>
    <div className="pn-livecenter"><p className="pn-note-light" role="status">{message || 'Loading game…'}</p></div></main>;
  const last = session.question_index + 1 >= session.question_count, status = session.status;
  const joinUrl = `${window.location.origin}/play`;
  const total = Object.values(session.answer_counts || {}).reduce((a, b) => a + b, 0) || 1;
  const footer = status === 'lobby' ? <button type="button" className="pn-btn pn-btn--orange" disabled={players.length === 0} onClick={advance}><Play size={20}/>&nbsp;Start game</button>
    : status === 'question' ? <button type="button" className="pn-btn pn-btn--orange" onClick={advance}>Show answer now</button>
    : status === 'reveal' ? <button type="button" className="pn-btn pn-btn--orange" onClick={advance}>{last ? 'Final results' : 'Next question'}</button> : null;
  return <main className="pn-livepage pn-livepage--dark pn-livepage--host">
    <LiveTop exitTo="/teach" exitLabel="Leave the host screen. The game keeps running." title={session.title}
      meta={status !== 'lobby' && status !== 'finished' ? `Question ${session.question_index + 1} of ${session.question_count}` : `PIN ${formatPin(session.pin)}`}
      right={status !== 'finished' ? <button type="button" className="pn-endbtn" onClick={async () => { if (await confirm({title: 'End this game?', text: 'It ends for everyone and the players see the final results.', action: 'End game'})) endGame(); }}>End game</button> : null}/>
    {status === 'lobby' && <section className="pn-livecenter pn-lobby" aria-label="Lobby">
      <p className="pn-lead-light">Students open <b>{joinUrl}</b>, sign in, and enter</p>
      <p className="pn-pin" aria-label={`Game PIN ${session.pin.split('').join(' ')}`}>{formatPin(session.pin)}</p>
      <p className="pn-count-light" role="status">{players.length} player{players.length === 1 ? '' : 's'} joined</p>
      <ul className="pn-namechips">{players.map(p => <li key={p.user_id}>{p.nickname}</li>)}</ul></section>}
    {(status === 'question' || status === 'reveal') && session.current && <section className="pn-liveq" aria-label="Question">
      {status === 'question' ? <><Timer remaining={remaining} seconds={session.current.seconds}/><p className="pn-count-light" role="status">{answered} / {players.length} answered</p></>
        : <p className="pn-count-light">Answers are in</p>}
      <h1 className="pn-qtext">{session.current.text}</h1>
      <ul className="pn-hostopts">{session.current.options.map((option, k) => {
        const count = session.answer_counts?.[k] || 0, correct = status === 'reveal' && session.correct_option === k;
        return <li key={k} className={`pn-hostopt${status === 'reveal' && !correct ? ' is-dim' : ''}${correct ? ' is-correct' : ''}`}>
          <AnswerBadge k={k}/><span className="pn-ans-text">{option}</span>
          {status === 'reveal' && <span className="pn-tally" aria-label={`${count} answered this${correct ? ', the correct answer' : ''}`}><i style={{width: `${(count / total) * 100}%`}}/><b>{count}</b>{correct && <Check size={18} width={3.4}/>}</span>}</li>;
      })}</ul>
      {status === 'reveal' && <div><h2 className="pn-section-title pn-light">Top players</h2><Board players={players} limit={5}/></div>}
    </section>}
    {status === 'finished' && <section className="pn-livefinal" aria-label="Final results">
      <p className="pn-hero-eyebrow">Final results</p>
      <Podium players={players}/>
      <Board players={players} limit={50}/>
      <div className="pn-actions"><Link className="pn-btn pn-btn--orange" to="/teach">Back to teaching</Link></div></section>}
    <Notice tone="error">{message}</Notice>
    {footer && <footer className="pn-livefoot">{footer}</footer>}
    {confirmNode}
  </main>;
}

/** /teach/live/:sessionId on a phone. No tab bar: big PIN, players, the question, and chunky controls pinned at the bottom. */
export default function PhoneHost() {
  const {client, user, ready} = useAuth();
  const {sessionId} = useParams();
  const signedIn = !!(client && ready && user);
  return <div className="pn-livefull">{!signedIn && <LiveTop exitTo="/teach" exitLabel="Back to teaching" title="Live quiz"/>}<Gate><Host client={client} sessionId={sessionId}/></Gate></div>;
}

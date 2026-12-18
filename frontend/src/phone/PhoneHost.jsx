import {Link, useParams} from 'react-router';
import {useAuth} from '../auth/AuthProvider.jsx';
import {useHostGame} from '../classroom/liveGame.js';
import {Check, Play} from './icons.jsx';
import {formatPin} from './classModel.js';
import {Gate, Notice, useConfirm} from './ui.jsx';
import {AnswerBadge, Board, LiveTop, Timer} from './liveParts.jsx';
import {t, tPlain} from '../i18n/index.js';

function Podium({players}) {
  const slots = [1, 0, 2].filter(i => players[i]);
  return <div className="pn-podium" aria-label={t('phone.host.topThree')}>{slots.map(i => <div key={i} className={`pn-podium-${i + 1}`}>
    <b className="pn-pname">{players[i].nickname}</b><span>{players[i].score}</span><div className="pn-block">{i + 1}</div></div>)}</div>;
}

function Host({client, sessionId}) {
  const {session, players, answered, message, remaining, advance, endGame} = useHostGame(client, sessionId);
  const [confirm, confirmNode] = useConfirm();
  if (!session) return <main className="pn-livepage pn-livepage--dark"><LiveTop exitTo="/teach" exitLabel={t('btn.backToTeaching')} title={t('phone.host.liveQuiz')}/>
    <div className="pn-livecenter"><p className="pn-note-light" role="status">{message || t('live.loadingGame')}</p></div></main>;
  const last = session.question_index + 1 >= session.question_count, status = session.status;
  const joinUrl = `${window.location.origin}/play`;
  const total = Object.values(session.answer_counts || {}).reduce((a, b) => a + b, 0) || 1;
  const footer = status === 'lobby' ? <button type="button" className="pn-btn pn-btn--orange" disabled={players.length === 0} onClick={advance}><Play size={20}/>&nbsp;{t('btn.startGame')}</button>
    : status === 'question' ? <button type="button" className="pn-btn pn-btn--orange" onClick={advance}>{t('btn.showAnswer')}</button>
    : status === 'reveal' ? <button type="button" className="pn-btn pn-btn--orange" onClick={advance}>{last ? t('btn.finalResults') : t('btn.nextQuestion')}</button> : null;
  return <main className="pn-livepage pn-livepage--dark pn-livepage--host">
    <LiveTop exitTo="/teach" exitLabel={t('phone.host.leaveHost')} title={session.title}
      meta={status !== 'lobby' && status !== 'finished' ? t('live.questionOf', {n: session.question_index + 1, m: session.question_count}) : <bdi dir="ltr">PIN {formatPin(session.pin)}</bdi>}
      right={status !== 'finished' ? <button type="button" className="pn-endbtn" onClick={async () => { if (await confirm({title: t('phone.host.endTitle'), text: t('phone.host.endText'), action: t('btn.endGame')})) endGame(); }}>{t('btn.endGame')}</button> : null}/>
    {status === 'lobby' && <section className="pn-livecenter pn-lobby" aria-label={t('phone.host.lobby')}>
      <p className="pn-lead-light">{t('phone.host.studentsOpen', {url: <b><bdi dir="ltr">{joinUrl}</bdi></b>})}</p>
      <p className="pn-pin" aria-label={tPlain('live.pinAria', {pin: session.pin.split('').join(' ')})} dir="ltr">{formatPin(session.pin)}</p>
      <p className="pn-count-light" role="status">{t('live.playersJoined', {count: players.length})}</p>
      <ul className="pn-namechips">{players.map(p => <li key={p.user_id}><bdi>{p.nickname}</bdi></li>)}</ul></section>}
    {(status === 'question' || status === 'reveal') && session.current && <section className="pn-liveq" aria-label={t('phone.host.question')}>
      {status === 'question' ? <><Timer remaining={remaining} seconds={session.current.seconds}/><p className="pn-count-light" role="status">{t('live.answered', {n: answered, m: players.length})}</p></>
        : <p className="pn-count-light">{t('live.answersIn')}</p>}
      <h1 className="pn-qtext" dir="auto">{session.current.text}</h1>
      <ul className="pn-hostopts">{session.current.options.map((option, k) => {
        const count = session.answer_counts?.[k] || 0, correct = status === 'reveal' && session.correct_option === k;
        return <li key={k} className={`pn-hostopt${status === 'reveal' && !correct ? ' is-dim' : ''}${correct ? ' is-correct' : ''}`}>
          <AnswerBadge k={k}/><span className="pn-ans-text" dir="auto">{option}</span>
          {status === 'reveal' && <span className="pn-tally" aria-label={tPlain(correct ? 'phone.host.tallyCorrect' : 'phone.host.tally', {count})}><i style={{width: `${(count / total) * 100}%`}}/><b>{count}</b>{correct && <Check size={18} width={3.4}/>}</span>}</li>;
      })}</ul>
      {status === 'reveal' && <div><h2 className="pn-section-title pn-light">{t('phone.host.topPlayers')}</h2><Board players={players} limit={5}/></div>}
    </section>}
    {status === 'finished' && <section className="pn-livefinal" aria-label={t('live.finalResults')}>
      <p className="pn-hero-eyebrow">{t('live.finalResults')}</p>
      <Podium players={players}/>
      <Board players={players} limit={50}/>
      <div className="pn-actions"><Link className="pn-btn pn-btn--orange" to="/teach">{t('btn.backToTeaching')}</Link></div></section>}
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
  return <div className="pn-livefull">{!signedIn && <LiveTop exitTo="/teach" exitLabel={t('btn.backToTeaching')} title={t('phone.host.liveQuiz')}/>}<Gate><Host client={client} sessionId={sessionId}/></Gate></div>;
}

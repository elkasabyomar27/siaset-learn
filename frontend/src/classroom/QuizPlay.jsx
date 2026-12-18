import {Link, useParams} from 'react-router';
import {useAuth} from '../auth/AuthProvider.jsx';
import {profileDetails} from '../auth/profile.js';
import {OPTION_STYLES} from './api.js';
import {useJoinQuiz, usePlayGame} from './liveGame.js';
import {ClassroomGate} from './Teach.jsx';
import {Leaderboard} from './QuizHost.jsx';
import ClassroomNav from './ClassroomNav.jsx';
import './classroom.css';
import {fmtNumber, t} from '../i18n/index.js';

function JoinGame({client, user}) {
  const {busy, message, join} = useJoinQuiz(client);
  return <form className="live-join" onSubmit={join}>
    <h1>{t('route.play')}</h1>
    <label>{t('live.pin')}<input name="pin" dir="ltr" required inputMode="numeric" pattern="[0-9 ]{6,7}" maxLength={7} autoComplete="off" placeholder="123 456" className="code-input" disabled={busy}/></label>
    <label>{t('live.nickname')}<input name="nickname" required maxLength={30} defaultValue={(profileDetails(user).name || '').slice(0, 30)} disabled={busy}/></label>
    <button className="class-button primary big" disabled={busy}>{busy ? t('live.joining') : <>{t('btn.enterGame')} <span className="rtl-mirror" aria-hidden="true">▶</span></>}</button>
    {message && <p role="status" className="class-status">{message}</p>}
  </form>;
}

export function PlayScreen({client, user, sessionId}) {
  const {session, players, message, remaining, sending, me, rank, mine, answer} = usePlayGame(client, user, sessionId);
  if (!session) return <p role="status" className="live-wait">{message || t('live.connecting')} {message && <Link to="/play">{t('btn.joinGame')}</Link>}</p>;
  return <div className={`live-stage player is-${session.status}`}>
    <header className="live-top"><span><b>{me?.nickname}</b></span><span>{session.status !== 'lobby' && session.status !== 'finished' && <bdi dir="ltr">{`Q${session.question_index + 1}/${session.question_count}`}</bdi>}</span><span className="score">{t('live.points', {count: me?.score ?? 0})}</span></header>
    {session.status === 'lobby' && <div className="live-wait"><h2>{t('live.in')}</h2><p>{t('live.watch')}</p><p className="live-count">{t('live.playersHere', {count: players.length})}</p></div>}
    {session.status === 'question' && session.current && (mine
      ? <div className="live-wait"><h2>{t('live.locked')}</h2><p>{t('live.waiting')} {remaining != null && <bdi dir="ltr">{remaining}s</bdi>}</p></div>
      : remaining === 0 ? <div className="live-wait"><h2>{t('live.timeUp')}</h2></div>
      : <div className="live-question player-question">
        <div className="live-meta"><span className="timer">{remaining}</span></div>
        <h2 dir="auto">{session.current.text}</h2>
        <div className="live-options answer-buttons">{session.current.options.map((option, k) => <button key={k} disabled={sending} className={`live-option option-${OPTION_STYLES[k].name}`} onClick={() => answer(k)}>
          <span className="shape" aria-hidden="true">{OPTION_STYLES[k].shape}</span><span>{option}</span></button>)}</div>
      </div>)}
    {session.status === 'reveal' && <div className={`live-wait result ${mine ? (mine.choice === session.correct_option ? 'is-right' : 'is-wrong') : 'is-wrong'}`}>
      <h2>{!mine ? t('live.noAnswer') : mine.choice === session.correct_option ? t('live.correct') : t('live.notThisTime')}</h2>
      {mine?.choice === session.correct_option && <p className="points"><bdi dir="ltr">+{fmtNumber(mine.points)}</bdi></p>}
      {mine?.choice !== session.correct_option && session.current && <p>{t('live.answerWas', {answer: <b>{session.current.options[session.correct_option]}</b>})}</p>}
      <p>{t('live.rank', {rank: <b><bdi>#{rank}</bdi></b>, total: players.length})}</p>
    </div>}
    {session.status === 'finished' && <div className="live-final"><h2>{t('live.gameOver')}</h2><p>{t('live.finished', {rank: <b><bdi>#{rank}</bdi></b>, score: <b>{fmtNumber(me?.score ?? 0)}</b>, correct: me?.correct_count ?? 0})}</p><Leaderboard players={players} limit={10} highlight={user.id}/><Link className="class-button" to="/play">{t('btn.joinAnother')}</Link></div>}
    {message && <p role="status" className="class-status">{message}</p>}
  </div>;
}

export default function QuizPlay() {
  const {client, user, ready} = useAuth();
  const {sessionId} = useParams();
  return <main className="classroom-page live-page">
    <ClassroomNav/>
    <ClassroomGate client={client} user={user} ready={ready}>{sessionId ? <PlayScreen key={sessionId} client={client} user={user} sessionId={sessionId}/> : <JoinGame client={client} user={user}/>}</ClassroomGate>
  </main>;
}

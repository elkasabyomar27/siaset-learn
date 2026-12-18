import {Link, useParams} from 'react-router';
import {useAuth} from '../auth/AuthProvider.jsx';
import {OPTION_STYLES} from './api.js';
import {useHostGame} from './liveGame.js';
import {ClassroomGate} from './Teach.jsx';
import './classroom.css';
import {t} from '../i18n/index.js';

export function Leaderboard({players, limit, highlight}) {
  return <ol className="leaderboard">{players.slice(0, limit).map((p, i) => <li key={p.user_id} className={p.user_id === highlight ? 'is-me' : ''}>
    <span className="rank">{i + 1}</span><span className="name">{p.nickname}</span><span className="score">{p.score}</span></li>)}</ol>;
}

export function HostScreen({client, sessionId}) {
  const {session, players, answered, message, remaining, advance, endGame} = useHostGame(client, sessionId);

  if (!session) return <p role="status">{message || t('live.loadingGame')}</p>;
  const last = session.question_index + 1 >= session.question_count;
  const joinUrl = `${window.location.origin}/play`;
  return <div className={`live-stage host is-${session.status}`}>
    <header className="live-top">
      <span><b>{session.title}</b>{session.status !== 'lobby' && session.status !== 'finished' && ` · ${t('live.questionOf', {n: session.question_index + 1, m: session.question_count})}`}</span>
      <span className="live-pin-small">{t('live.pinShort')} <b dir="ltr">{session.pin}</b></span>
      {session.status !== 'finished' && <button className="class-link" onClick={() => { if (window.confirm(t('live.endConfirm'))) endGame(); }}>{t('btn.endGame')}</button>}
    </header>

    {session.status === 'lobby' && <section className="live-lobby">
      <p>{t('live.goTo', {url: <b><bdi dir="ltr">{joinUrl}</bdi></b>})}</p>
      <div className="live-pin" dir="ltr" aria-label={t('live.pinAria', {pin: session.pin})}>{session.pin.slice(0, 3)} {session.pin.slice(3)}</div>
      <p className="live-count">{t('live.playersJoined', {count: players.length})}</p>
      <ul className="lobby-names">{players.map(p => <li key={p.user_id}>{p.nickname}</li>)}</ul>
      <button className="class-button primary big" disabled={players.length === 0} onClick={advance}>{t('btn.start')} <span className="rtl-mirror" aria-hidden="true">▶</span></button>
    </section>}

    {(session.status === 'question' || session.status === 'reveal') && session.current && <section className="live-question">
      <div className="live-meta">
        {session.status === 'question' ? <><span className="timer" aria-label={t('live.secondsLeft', {count: remaining})}>{remaining}</span><span className="live-count">{t('live.answered', {n: answered, m: players.length})}</span></>
          : <span className="live-count">{t('live.answersIn')}</span>}
      </div>
      <h2 dir="auto">{session.current.text}</h2>
      <div className="live-options">{session.current.options.map((option, k) => {
        const count = session.answer_counts?.[k] || 0, total = Object.values(session.answer_counts || {}).reduce((a, b) => a + b, 0) || 1;
        const correct = session.status === 'reveal' && session.correct_option === k;
        return <div key={k} className={`live-option option-${OPTION_STYLES[k].name}${session.status === 'reveal' && !correct ? ' is-dim' : ''}${correct ? ' is-correct' : ''}`}>
          <span className="shape" aria-hidden="true">{OPTION_STYLES[k].shape}</span><span>{option}</span>
          {session.status === 'reveal' && <span className="tally"><i style={{width: `${(count / total) * 100}%`}}/>{count}{correct && ' ✓'}</span>}
        </div>;
      })}</div>
      <div className="live-actions">
        {session.status === 'question' ? <button className="class-button" onClick={advance}>{t('btn.showAnswer')}</button>
          : <><Leaderboard players={players} limit={5}/><button className="class-button primary big" onClick={advance}>{last ? `${t('btn.finalResults')} 🏆` : <>{t('btn.nextQuestion')} <span className="rtl-mirror" aria-hidden="true">▶</span></>}</button></>}
      </div>
    </section>}

    {session.status === 'finished' && <section className="live-final">
      <h2>🏆 {t('live.finalResults')}</h2>
      <div className="podium">{[1, 0, 2].map(i => players[i] && <div key={i} className={`podium-${i + 1}`}><b>{players[i].nickname}</b><span>{players[i].score}</span><div className="block">{i + 1}</div></div>)}</div>
      <Leaderboard players={players} limit={50}/>
      <Link className="class-button" to="/teach">{t('btn.backToTeaching')}</Link>
    </section>}
    {message && <p role="status" className="class-status">{message}</p>}
  </div>;
}

export default function QuizHost() {
  const {client, user, ready} = useAuth();
  const {sessionId} = useParams();
  return <main className="classroom-page live-page"><ClassroomGate client={client} user={user} ready={ready}><HostScreen client={client} sessionId={sessionId}/></ClassroomGate></main>;
}

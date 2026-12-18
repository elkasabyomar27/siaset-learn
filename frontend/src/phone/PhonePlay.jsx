import {Link, useParams} from 'react-router';
import {useAuth} from '../auth/AuthProvider.jsx';
import {profileDetails} from '../auth/profile.js';
import {useJoinQuiz, usePlayGame} from '../classroom/liveGame.js';
import {Check, Cross, Helix, Spark} from './icons.jsx';
import {Gate, Notice} from './ui.jsx';
import {fmtNumber, t} from '../i18n/index.js';
import {AnswerBadge, Board, LiveTop, Timer} from './liveParts.jsx';
import {hapticCorrect, hapticWrong} from './haptics.js';
import {useEffect, useRef} from 'react';

function JoinScreen({client, user}) {
  const {busy, message, join} = useJoinQuiz(client);
  return <main className="pn-livepage pn-livepage--light">
    <LiveTop exitTo="/classes" exitLabel={t('phone.play.closeToClasses')} title={t('phone.host.liveQuiz')}/>
    <form className="pn-livejoin" onSubmit={join}>
      <span className="pn-disc pn-disc--sm"><Helix size={34} stroke="#176D80"/></span>
      <h1 className="pn-h1">{t('phone.play.join')}</h1>
      <p className="pn-body">{t('phone.play.enterPin')}</p>
      <label className="pn-field"><span>{t('live.pin')}</span>
        <input name="pin" required inputMode="numeric" pattern="[0-9 ]{6,7}" maxLength={7} autoComplete="off" placeholder="123 456" className="pn-pin-input" dir="ltr" disabled={busy}/></label>
      <label className="pn-field"><span>{t('live.nickname')}</span>
        <input name="nickname" required maxLength={30} defaultValue={(profileDetails(user).name || '').slice(0, 30)} disabled={busy}/></label>
      <Notice tone="error">{message}</Notice>
      <button className="pn-btn pn-btn--teal" disabled={busy}>{busy ? t('live.joining') : t('btn.enterGame')}</button>
    </form>
  </main>;
}

function Game({client, user, sessionId}) {
  const {session, players, message, remaining, sending, me, rank, mine, answer} = usePlayGame(client, user, sessionId);
  const status = session?.status, correct = session?.correct_option;
  const verdictSeen = useRef(null);
  // One buzz per question when the result arrives.
  useEffect(() => {
    if (status !== 'reveal' || !session) return;
    const key = `${sessionId}:${session.question_index}`;
    if (verdictSeen.current === key) return;
    verdictSeen.current = key;
    if (mine && mine.choice === correct) hapticCorrect(); else hapticWrong();
  }, [status, session, sessionId, mine, correct]);
  if (!session) return <main className="pn-livepage pn-livepage--dark"><LiveTop exitTo="/play" exitLabel={t('phone.play.backToJoin')} title={t('phone.host.liveQuiz')}/>
    <div className="pn-livecenter"><p className="pn-note-light" role="status">{message || t('live.connecting')}</p>{message && <Link className="pn-btn pn-btn--orange" to="/play">{t('btn.joinGame')}</Link>}</div></main>;
  const options = session.current?.options || [], right = mine && mine.choice === correct;
  const question = <section className="pn-liveq" aria-label={t('phone.host.question')}>
    {status === 'question' && <Timer remaining={remaining} seconds={session.current?.seconds}/>}
    <h1 className="pn-qtext" dir="auto">{session.current?.text}</h1>
    <div role="group" aria-label={t('phone.step.answers')} className="pn-answers pn-answers--live">
      {options.map((option, k) => {
        const locked = status !== 'question' || !!mine || remaining === 0 || sending;
        const cls = status === 'reveal' ? (k === correct ? 'is-right' : mine?.choice === k ? 'is-wrong' : 'is-dim') : mine ? (mine.choice === k ? 'is-selected' : 'is-dim') : '';
        return <button key={k} type="button" className={`pn-answer ${cls}`} disabled={locked} aria-pressed={mine?.choice === k} onClick={() => answer(k)}>
          <AnswerBadge k={k}/><span className="pn-ans-text" dir="auto">{option}</span>
          {status === 'reveal' && k === correct && <Check size={26} width={3}/>}{status === 'reveal' && mine?.choice === k && k !== correct && <Cross size={22} width={3}/>}</button>;
      })}
    </div>
    {status === 'question' && mine && <p className="pn-lockline" role="status"><b>{t('phone.play.lockedIn')}</b> {t('phone.play.waitingOthers')}{remaining != null ? <> · <bdi dir="ltr">{remaining}s</bdi></> : ''}</p>}
    {status === 'question' && !mine && remaining === 0 && <p className="pn-lockline" role="status"><b>{t('phone.play.timesUp')}</b> {t('phone.play.waitingAnswer')}</p>}
  </section>;
  return <main className="pn-livepage pn-livepage--dark">
    <LiveTop exitTo="/classes" exitLabel={t('phone.play.leave')} title={me?.nickname || t('phone.play.player')}
      meta={status !== 'lobby' && status !== 'finished' ? t('live.questionOf', {n: session.question_index + 1, m: session.question_count}) : session.title}
      right={<span className="pn-chip pn-chip--xp"><Spark size={16} width={2.2}/><bdi dir="ltr">{t('live.points', {count: me?.score ?? 0})}</bdi></span>}/>
    {status === 'lobby' && <div className="pn-livecenter">
      <span className="pn-disc pn-disc--sm"><Helix size={38} stroke="#176D80"/></span>
      <h1 className="pn-h1 pn-h1--light">{t('phone.play.youreIn')}</h1>
      <p className="pn-lead-light">{t('live.watch')}</p>
      <p className="pn-count-light">{t('live.playersHere', {count: players.length})}</p>
      <ul className="pn-namechips">{players.map(p => <li key={p.user_id} className={p.user_id === user.id ? 'is-me' : ''}><bdi>{p.nickname}</bdi></li>)}</ul></div>}
    {(status === 'question' || status === 'reveal') && session.current && question}
    {status === 'reveal' && <section className={`pn-sheet pn-sheet--${right ? 'right' : 'wrong'} pn-resultsheet`} role="status" aria-live="polite">
      <div className="pn-sheet-head"><span className="pn-sheet-mark">{right ? <Check size={24} stroke="#FFFFFF" width={3}/> : <Cross size={22} stroke="#FFFFFF" width={3}/>}</span>
        <p className="pn-sheet-title">{!mine ? t('live.noAnswer') : right ? t('phone.play.correct') : t('live.notThisTime')}</p>{right && <bdi className="pn-xp-gain" dir="ltr">+{fmtNumber(mine.points)}</bdi>}</div>
      {!right && session.current && <p className="pn-sheet-text">{t('phone.play.answerWas', {answer: <b dir="auto">{options[correct]}</b>})}</p>}
      <p className="pn-sheet-text">{t('phone.play.rank', {rank: <b><bdi dir="ltr">#{rank}</bdi></b>, total: players.length})}</p>
    </section>}
    {status === 'finished' && <div className="pn-livefinal">
      <p className="pn-hero-eyebrow">{t('live.gameOver')}</p>
      <p className="pn-bigrank" dir="ltr">#{rank || '–'}</p>
      <p className="pn-lead-light">{t('phone.play.finished', {score: <b>{fmtNumber(me?.score ?? 0)}</b>, correct: me?.correct_count ?? 0})}</p>
      <Board players={players} limit={10} highlight={user.id}/>
      <div className="pn-actions"><Link className="pn-btn pn-btn--orange" to="/play">{t('btn.joinAnother')}</Link><Link className="pn-btn pn-btn--ghost-dark" to="/classes">{t('btn.backToClasses')}</Link></div>
    </div>}
    <Notice tone="error">{message}</Notice>
  </main>;
}

/** /play and /play/:sessionId on a phone. No tab bar: the game owns the whole screen and has its own exit. */
export default function PhonePlay() {
  const {client, user, ready} = useAuth();
  const {sessionId} = useParams();
  const signedIn = !!(client && ready && user);
  return <div className="pn-livefull">{!signedIn && <LiveTop exitTo="/" exitLabel={t('btn.close')} title={t('phone.host.liveQuiz')}/>}<Gate>{sessionId ? <Game key={sessionId} client={client} user={user} sessionId={sessionId}/> : <JoinScreen client={client} user={user}/>}</Gate></div>;
}

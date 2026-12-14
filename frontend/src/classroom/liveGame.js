// Live quiz state and calls, shared by the desktop screens (QuizHost, QuizPlay) and the phone screens.
// No markup and no styles here, so each surface keeps its own look.
import {useEffect, useRef, useState} from 'react';
import {useNavigate} from 'react-router';
import {friendlyError, useCountdown, useLive} from './api.js';

/** The host's session, players and controls. Reveals on its own when time runs out or everyone has answered. */
export function useHostGame(client, sessionId) {
  const [session, setSession] = useState(null), [players, setPlayers] = useState([]), [tally, setTally] = useState({count: 0, index: -1}), [message, setMessage] = useState('');
  const busy = useRef(false);
  useLive(client, sessionId, [{table: 'quiz_sessions', filter: `id=eq.${sessionId}`}, {table: 'quiz_players', filter: `session_id=eq.${sessionId}`}, {table: 'quiz_answers', filter: `session_id=eq.${sessionId}`}], async () => {
    const [s, p] = await Promise.all([
      client.from('quiz_sessions').select('*').eq('id', sessionId).maybeSingle(),
      client.from('quiz_players').select('user_id, nickname, score, correct_count').eq('session_id', sessionId).order('score', {ascending: false}).order('joined_at'),
    ]);
    if (s.error) { setMessage(friendlyError(s.error)); return; }
    setSession(s.data); setPlayers(p.data || []);
    if (s.data?.status === 'question') {
      const a = await client.from('quiz_answers').select('user_id', {count: 'exact', head: true}).eq('session_id', sessionId).eq('question_index', s.data.question_index);
      setTally({count: a.count || 0, index: s.data.question_index});
    }
  }, 2000);
  const remaining = useCountdown(session?.status === 'question' ? session.question_started_at : null, session?.current?.seconds);
  // The count belongs to the question it was read for. Without this, the previous question's full count briefly
  // looks like "everyone has answered" on the next question and reveals it at once.
  const answered = tally.index === session?.question_index ? tally.count : 0;

  async function advance() {
    if (busy.current || !session) return;
    busy.current = true;
    const {data, error} = await client.rpc('quiz_advance', {p_session: sessionId, p_from_status: session.status, p_from_index: session.question_index});
    busy.current = false;
    if (error) setMessage(friendlyError(error));
    // A reply that changes nothing (the game already moved on) must not re-render, or the auto-reveal effect would call again at once.
    else setSession(current => current && current.status !== data ? {...current, status: data} : current);
  }
  async function endGame() {
    const {error} = await client.rpc('quiz_end', {p_session: sessionId});
    if (error) setMessage(friendlyError(error));
  }
  // Reveal automatically when time runs out or everyone has answered.
  const allIn = players.length > 0 && answered >= players.length;
  useEffect(() => {
    if (session?.status === 'question' && (remaining === 0 || allIn)) advance();
  });
  return {session, players, answered, message, remaining, advance, endGame};
}

/** The player's session, standings and own answers, plus the call that sends an answer. */
export function usePlayGame(client, user, sessionId) {
  const [session, setSession] = useState(null), [players, setPlayers] = useState([]), [answers, setAnswers] = useState({}), [message, setMessage] = useState(''), [sending, setSending] = useState(false);
  useLive(client, sessionId, [{table: 'quiz_sessions', filter: `id=eq.${sessionId}`}, {table: 'quiz_players', filter: `session_id=eq.${sessionId}`}], async () => {
    const [s, p, a] = await Promise.all([
      client.from('quiz_sessions').select('id, title, status, question_index, question_count, current, question_started_at, correct_option').eq('id', sessionId).maybeSingle(),
      client.from('quiz_players').select('user_id, nickname, score, correct_count').eq('session_id', sessionId).order('score', {ascending: false}).order('joined_at'),
      client.from('quiz_answers').select('question_index, choice, is_correct, points').eq('session_id', sessionId).eq('user_id', user.id),
    ]);
    if (s.error || !s.data) { setMessage(s.error ? friendlyError(s.error) : 'This game isn’t available. Check the PIN and join again.'); return; }
    setSession(s.data); setPlayers(p.data || []);
    setAnswers(Object.fromEntries((a.data || []).map(r => [r.question_index, r])));
  }, 1500);
  const remaining = useCountdown(session?.status === 'question' ? session.question_started_at : null, session?.current?.seconds);
  const me = players.find(p => p.user_id === user.id), rank = players.findIndex(p => p.user_id === user.id) + 1;
  const mine = session ? answers[session.question_index] : undefined;
  async function answer(choice) {
    if (sending || mine) return;
    setSending(true);
    const {data, error} = await client.rpc('quiz_answer', {p_session: sessionId, p_choice: choice});
    setSending(false);
    if (error) setMessage(friendlyError(error));
    else { setMessage(''); setAnswers(current => ({...current, [session.question_index]: {choice, points: data[0].points, is_correct: null}})); }
  }
  return {session, players, message, remaining, sending, me, rank, mine, answer};
}

/** Joins a live game by PIN and nickname, then opens it. */
export function useJoinQuiz(client) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false), [message, setMessage] = useState('');
  async function join(event) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    setBusy(true); setMessage('');
    const {data, error} = await client.rpc('join_quiz', {p_pin: String(values.get('pin')).replace(/\D/g, ''), p_nickname: values.get('nickname')});
    setBusy(false);
    if (error) setMessage(friendlyError(error)); else navigate(`/play/${data}`);
  }
  return {busy, message, join};
}

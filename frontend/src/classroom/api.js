import {useCallback, useEffect, useRef, useState} from 'react';
import {fmtDateTime, t} from '../i18n/index.js';

// Friendly text for the error codes raised by the classroom database functions and the teacher-request function.
const MESSAGES = {
  sign_in_required: t('class.err.signInRequired'),
  class_not_found: t('class.err.classNotFound'),
  own_class: t('class.err.ownClass'),
  class_full: t('class.err.classFull'),
  not_your_class: t('class.err.notYourClass'),
  game_not_found: t('class.err.gameNotFound'),
  own_game: t('class.err.ownGame'),
  nickname_taken: t('class.err.nicknameTaken'),
  game_full: t('class.err.gameFull'),
  question_closed: t('class.err.questionClosed'),
  already_answered: t('class.err.alreadyAnswered'),
  not_in_game: t('class.err.notInGame'),
  not_your_quiz: t('class.err.notYourQuiz'),
  details_required: t('class.err.detailsRequired'),
  recently_declined: t('class.err.recentlyDeclined'),
  email_failed: t('class.err.emailFailed'),
  not_configured: t('class.err.notConfigured'),
  origin_denied: t('class.err.originDenied'),
  link_used_or_invalid: t('class.err.linkUsedOrInvalid'),
  'row-level security': t('class.err.rowLevelSecurity'),
  'Payload too large': t('class.err.payloadTooLarge'),
  'mime type': t('class.err.mimeType'),
};
export function friendlyError(error, fallback = t('class.err.generic')) {
  const text = [error?.message, error?.context?.error, error?.error, typeof error === 'string' ? error : ''].filter(Boolean).join(' ');
  const key = Object.keys(MESSAGES).find(k => text.includes(k));
  return key ? MESSAGES[key] : fallback;
}
export function missingSetup(error) {
  // PostgREST answers this way before the classroom migration has been applied to the project.
  return /PGRST20[25]|Could not find the (table|function)|relation .* does not exist/.test(error?.message || '') || error?.code === 'PGRST205' || error?.code === 'PGRST202';
}

/** Calls the teacher-request Edge Function and returns its JSON body, throwing friendly errors. */
export async function teacherRequest(client, body) {
  const {data, error} = await client.functions.invoke('teacher-request', {body});
  if (error) {
    let detail = null;
    try { detail = await error.context?.json(); } catch { /* not JSON */ }
    throw Error(friendlyError(detail || error, error.context?.status === 404 ? t('class.err.notConfigured') : undefined));
  }
  return data;
}

/** The signed-in user's teacher status: loading | none | pending | approved | declined | unavailable. */
export function useTeacherStatus(client, user) {
  const [state, setState] = useState({status: 'loading', request: null});
  const load = useCallback(async () => {
    if (!client || !user) { setState({status: 'none', request: null}); return; }
    const {data, error} = await client.from('teacher_requests').select('status, school, reason, created_at, decided_at').maybeSingle();
    if (error) setState({status: missingSetup(error) ? 'unavailable' : 'none', request: null});
    else setState({status: data?.status || 'none', request: data});
  }, [client, user]);
  useEffect(() => { load(); }, [load]);
  return {...state, reload: load};
}

/**
 * Keeps data fresh for live screens: refetches on Supabase Realtime changes to the given tables
 * (filtered to one row set) and also polls, so screens still move if Realtime is unavailable.
 */
export function useLive(client, key, subscriptions, fetcher, pollMs = 2500) {
  const fetchRef = useRef(fetcher);
  useEffect(() => { fetchRef.current = fetcher; });
  const subsKey = JSON.stringify(subscriptions);
  useEffect(() => {
    if (!client || !key) return undefined;
    let active = true, timer;
    const run = () => { if (active) fetchRef.current(); };
    run();
    const channel = client.channel(`live-${key}-${Math.random().toString(36).slice(2)}`);
    for (const {table, filter} of JSON.parse(subsKey))
      channel.on('postgres_changes', {event: '*', schema: 'public', table, ...(filter ? {filter} : {})}, run);
    channel.subscribe();
    const poll = () => { timer = setTimeout(() => { run(); poll(); }, document.hidden ? pollMs * 4 : pollMs); };
    poll();
    return () => { active = false; clearTimeout(timer); client.removeChannel(channel); };
  }, [client, key, subsKey, pollMs]);
}

/** Seconds left on the current question, ticking locally from the server start time. */
export function useCountdown(startedAt, seconds) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!startedAt) return undefined;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [startedAt]);
  if (!startedAt || !seconds) return null;
  return Math.max(0, Math.ceil(seconds - (now - new Date(startedAt).getTime()) / 1000));
}

export const OPTION_STYLES = [
  {name: 'red', shape: '▲'}, {name: 'blue', shape: '◆'}, {name: 'gold', shape: '●'}, {name: 'green', shape: '■'},
];

export function formatDate(value) {
  if (!value) return '';
  return fmtDateTime(value, {dateStyle: 'medium', timeStyle: 'short'});
}
export function safeFileName(name) {
  const cleaned = String(name).normalize('NFKD').replace(/[^\w.\- ]+/g, '').replace(/\s+/g, '-').replace(/^[.-]+/, '').slice(-120);
  return cleaned || 'file';
}

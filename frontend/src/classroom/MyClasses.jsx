import {useCallback, useEffect, useState} from 'react';
import {Link} from 'react-router';
import {useAuth} from '../auth/AuthProvider.jsx';
import {profileDetails} from '../auth/profile.js';
import {formatDate, friendlyError, missingSetup, safeFileName} from './api.js';
import {ClassroomGate} from './Teach.jsx';
import {assignedTopics} from './stationResults.js';
import {useProgress} from '../features/transposable-elements/useProgress.js';
import {journeyStops} from '../features/transposable-elements/journey.js';
import {stationStatus, STATUS_LABEL} from '../ui/labData.js';
import ClassroomNav from './ClassroomNav.jsx';
import './classroom.css';
import {t} from '../i18n/index.js';

const MAX_BYTES = 25 * 1024 * 1024;
const ACCEPT = '.pdf,.png,.jpg,.jpeg,.webp,.gif,.txt,.doc,.docx,.ppt,.pptx,.xlsx,.odt';
const ALLOWED_TYPES = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp', 'image/gif', 'text/plain', 'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/vnd.oasis.opendocument.text'];

/** The status pill: a file decides it when there is one; otherwise station progress does. */
export function assignmentPill({submission, overdue, stationsTotal, stationsDone}) {
  if (submission?.graded_at) return {label: t('class.pill.graded'), tone: 'graded'};
  if (submission) return {label: t('class.pill.handedIn'), tone: 'done'};
  if (stationsTotal > 0 && stationsDone === stationsTotal) return {label: t('class.pill.stationsDone'), tone: 'done'};
  return overdue ? {label: t('class.pill.overdue'), tone: 'late'} : {label: t('class.pill.todo'), tone: ''};
}

/** Assigned stations with this student's own status (same rules as the Lab room). */
export function AssignedStations({stations, progress, labs}) {
  const topics = assignedTopics(stations);
  if (!topics.length) return null;
  const stops = journeyStops(progress, labs, '/classes');
  return <div className="station-assigned-wrap">
    <ul className="station-assigned" aria-label={t('class.assigned')}>
      {topics.map(topic => { const stop = stops.find(s => s.id === topic.id), status = stationStatus(stop, progress);
        return <li key={topic.id}><b>{String(topic.order).padStart(2, '0')} · {topic.title}</b>
          <span className={`lab-status is-${status}`}>{STATUS_LABEL[status]}</span>
          <Link className="class-link" to={stop.href}>{t('btn.openStation')}</Link></li>; })}
    </ul>
    <p className="station-privacy">{t('class.privacy')}</p>
  </div>;
}

function AssignmentCard({client, user, cls, assignment, submission, onChanged}) {
  const [busy, setBusy] = useState(false), [message, setMessage] = useState('');
  const {progress, labs} = useProgress();
  const assigned = assignedTopics(assignment.stations || []);
  const stops = assigned.length ? journeyStops(progress, labs, '/classes') : [];
  const stationsDone = assigned.filter(topic => stops.find(stop => stop.id === topic.id)?.completed).length;
  const overdue = assignment.due_at && new Date(assignment.due_at) < new Date();
  const pill = assignmentPill({submission, overdue, stationsTotal: assigned.length, stationsDone});
  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget, values = new FormData(form), file = values.get('file');
    if (!file?.size) { setMessage(t('class.file.choose')); return; }
    if (file.size > MAX_BYTES) { setMessage(t('class.err.payloadTooLarge')); return; }
    if (!ALLOWED_TYPES.includes(file.type)) { setMessage(t('class.err.mimeType')); return; }
    setBusy(true); setMessage('');
    const path = `${cls.id}/${assignment.id}/${user.id}/${Date.now()}-${safeFileName(file.name)}`;
    try {
      const uploaded = await client.storage.from('class-submissions').upload(path, file, {contentType: file.type, upsert: false});
      if (uploaded.error) throw uploaded.error;
      const row = {file_path: path, file_name: file.name.slice(0, 200), file_size: file.size, note: String(values.get('note') || '').slice(0, 2000)};
      const saved = submission
        ? await client.from('submissions').update({...row, submitted_at: new Date().toISOString()}).eq('assignment_id', assignment.id).eq('user_id', user.id)
        : await client.from('submissions').insert({assignment_id: assignment.id, ...row});
      if (saved.error) { await client.storage.from('class-submissions').remove([path]); throw saved.error; }
      if (submission) await client.storage.from('class-submissions').remove([submission.file_path]);
      form.reset(); setMessage(t('class.file.handedIn')); onChanged();
    } catch (error) { setMessage(friendlyError(error, t('class.file.uploadFailed'))); } finally { setBusy(false); }
  }
  async function view() {
    const {data, error} = await client.storage.from('class-submissions').createSignedUrl(submission.file_path, 300, {download: submission.file_name});
    if (error) setMessage(friendlyError(error, t('class.file.openFailed'))); else window.open(data.signedUrl, '_blank', 'noopener');
  }
  return <article className="assignment-row student">
    <div className="assignment-title"><b>{assignment.title}</b>
      <span className={`class-pill ${pill.tone}`}>{pill.label}</span></div>
    <p className="class-muted">{assignment.due_at ? t('class.due', {date: formatDate(assignment.due_at)}) : t('class.noDue')}</p>
    {assignment.instructions && <p className="class-pre">{assignment.instructions}</p>}
    <AssignedStations stations={assignment.stations || []} progress={progress} labs={labs}/>
    {submission && <div className="my-submission">
      <span>{t('class.file.yours')} <button className="class-link" onClick={view}>📎 <bdi>{submission.file_name}</bdi></button> · {formatDate(submission.submitted_at)}</span>
      {submission.graded_at && <div className="feedback-box"><b>{t('class.grade')} <bdi>{submission.grade || '—'}</bdi></b>{submission.feedback && <p>{submission.feedback}</p>}</div>}
    </div>}
    <form className="class-form inline-form" onSubmit={submit}>
      <label>{submission ? t('class.file.replace') : assigned.length ? t('class.file.optional') : t('class.file.label')}<input name="file" type="file" accept={ACCEPT} required disabled={busy}/></label>
      <label className="wide">{t('class.file.note')}<input name="note" maxLength={2000} disabled={busy}/></label>
      <button className="class-button primary" disabled={busy}>{busy ? t('common.uploading') : submission ? t('btn.handInAgain') : t('btn.handIn')}</button>
    </form>
    {submission?.graded_at && <p className="class-muted">{t('class.file.againNote')}</p>}
    {message && <p role="status" className="class-status">{message}</p>}
  </article>;
}

export function ClassView({client, user, cls, onLeft}) {
  const [data, setData] = useState(null);
  const load = useCallback(async () => {
    const [assignments, submissions] = await Promise.all([
      client.from('assignments').select('*').eq('class_id', cls.id).order('created_at', {ascending: false}),
      client.from('submissions').select('*').eq('user_id', user.id),
    ]);
    setData({assignments: assignments.data || [], submissions: submissions.data || []});
  }, [client, cls.id, user.id]);
  useEffect(() => { load(); }, [load]);
  return <section className="class-card">
    <div className="class-detail-head"><div><p className="class-eyebrow">{t('class.classEyebrow')}</p><h2>{cls.name}</h2></div>
      <button className="class-link danger" onClick={async () => { if (window.confirm(t('class.leaveConfirm', {name: cls.name}))) { await client.from('class_members').delete().eq('class_id', cls.id).eq('user_id', user.id); onLeft(); } }}>{t('btn.leaveClass')}</button></div>
    {!data ? <p role="status">{t('common.loading')}</p> : data.assignments.length === 0 ? <p className="class-muted">{t('class.noAssignments')}</p>
      : data.assignments.map(a => <AssignmentCard key={a.id} client={client} user={user} cls={cls} assignment={a} submission={data.submissions.find(s => s.assignment_id === a.id)} onChanged={load}/>)}
  </section>;
}

export default function MyClasses() {
  const {client, user, ready} = useAuth();
  const [classes, setClasses] = useState(null), [selected, setSelected] = useState(null), [message, setMessage] = useState(''), [unavailable, setUnavailable] = useState(false);
  const load = useCallback(async () => {
    if (!client || !user) return;
    const {data, error} = await client.from('class_members').select('class_id, classes(id, name, teacher_id)').eq('user_id', user.id).order('joined_at');
    if (error) { if (missingSetup(error)) setUnavailable(true); else setMessage(friendlyError(error)); return; }
    const list = data.map(row => row.classes).filter(Boolean);
    setClasses(list);
    setSelected(current => current && list.some(c => c.id === current) ? current : list[0]?.id ?? null);
  }, [client, user]);
  useEffect(() => { load(); }, [load]);
  async function join(event) {
    event.preventDefault();
    const form = event.currentTarget, code = new FormData(form).get('code');
    const {data, error} = await client.rpc('join_class', {p_code: code, p_display_name: profileDetails(user).name || user.email.split('@')[0]});
    if (error) { setMessage(friendlyError(error)); return; }
    form.reset(); setMessage(t('class.joined', {name: data[0].class_name})); await load(); setSelected(data[0].class_id);
  }
  const current = classes?.find(c => c.id === selected);
  return <main className="dashboard classroom-page">
    <ClassroomNav/>
    <header className="class-heading"><p className="class-eyebrow">{t('class.eyebrow')}</p><h1>{t('route.classes')}</h1><p>{t('class.myLede')}</p></header>
    <ClassroomGate client={client} user={user} ready={ready}>
      {unavailable ? <p className="class-notice">{t('class.notSetUpShort')}</p> : <div className="class-columns">
        <aside className="class-card class-list">
          <form className="class-form" onSubmit={join}><label>{t('class.code')}<input name="code" dir="ltr" required minLength={6} maxLength={6} autoCapitalize="characters" autoComplete="off" placeholder="ABC234" className="code-input"/></label><button className="class-button primary">{t('btn.joinClass')}</button></form>
          {message && <p role="status" className="class-status">{message}</p>}
          <h2>{t('class.joinedTitle')}</h2>
          {classes?.length === 0 && <p className="class-muted">{t('class.noneJoined')}</p>}
          <ul>{classes?.map(c => <li key={c.id}><button aria-current={c.id === selected} onClick={() => setSelected(c.id)}><b>{c.name}</b></button></li>)}</ul>
          <Link className="class-button live-link" to="/play">🎮 {t('btn.joinLiveQuiz')}</Link>
        </aside>
        {current ? <ClassView key={current.id} client={client} user={user} cls={current} onLeft={() => { setSelected(null); setMessage(t('class.left', {name: current.name})); load(); }}/>
          : <section className="class-card class-empty"><p>{t('class.enterCode')}</p></section>}
      </div>}
    </ClassroomGate>
  </main>;
}

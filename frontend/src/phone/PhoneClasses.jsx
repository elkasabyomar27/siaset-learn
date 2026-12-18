import {useCallback, useEffect, useState} from 'react';
import {Link} from 'react-router';
import {useAuth} from '../auth/AuthProvider.jsx';
import {profileDetails} from '../auth/profile.js';
import {formatDate, friendlyError, missingSetup, safeFileName} from '../classroom/api.js';
import {assignedTopics} from '../classroom/stationResults.js';
import {useProgress} from '../features/transposable-elements/useProgress.js';
import {journeyStops} from '../features/transposable-elements/journey.js';
import {stationStatus, STATUS_LABEL} from '../ui/labData.js';
import {Clip, People, Play} from './icons.jsx';
import {assignmentPill, percent} from './classModel.js';
import {Field, Gate, Notice, Sheet, useConfirm} from './ui.jsx';
import {t, tPlain} from '../i18n/index.js';
import ClassLeaderboard from './ClassLeaderboard.jsx';

const MAX_BYTES = 25 * 1024 * 1024;
const ACCEPT = '.pdf,.png,.jpg,.jpeg,.webp,.gif,.txt,.doc,.docx,.ppt,.pptx,.xlsx,.odt';
const ALLOWED_TYPES = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp', 'image/gif', 'text/plain', 'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/vnd.oasis.opendocument.text'];

function HandIn({client, user, cls, assignment, submission, hasStations, onClose, onChanged}) {
  const [busy, setBusy] = useState(false), [message, setMessage] = useState('');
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
      onChanged(); onClose();
    } catch (error) { setMessage(friendlyError(error, t('class.file.uploadFailed'))); } finally { setBusy(false); }
  }
  return <Sheet title={submission ? t('class.file.replace') : t('phone.classes.handIn')} onClose={busy ? () => {} : onClose}>
    <p className="pn-body pn-sheet-lead">{assignment.title}</p>
    <form className="pn-form" onSubmit={submit}>
      <Field label={submission ? t('phone.classes.newFile') : hasStations ? t('class.file.optional') : t('class.file.label')} hint={t('phone.classes.fileHint')}><input name="file" type="file" accept={ACCEPT} required disabled={busy} className="pn-file"/></Field>
      <Field label={t('class.file.note')}><input dir="auto" name="note" maxLength={2000} disabled={busy}/></Field>
      {submission?.graded_at && <p className="pn-note">{t('class.file.againNote')}</p>}
      <Notice tone="error">{message}</Notice>
      <button className="pn-btn pn-btn--teal" disabled={busy}>{busy ? t('common.uploading') : submission ? t('btn.handInAgain') : t('btn.handIn')}</button>
    </form>
  </Sheet>;
}

function AssignmentCard({client, user, cls, assignment, submission, onChanged}) {
  const [handIn, setHandIn] = useState(false), [message, setMessage] = useState('');
  const {progress, labs} = useProgress();
  const assigned = assignedTopics(assignment.stations || []);
  const stops = assigned.length ? journeyStops(progress, labs, '/classes') : [];
  const stationsDone = assigned.filter(topic => stops.find(stop => stop.id === topic.id)?.completed).length;
  const overdue = assignment.due_at && new Date(assignment.due_at) < new Date();
  const pill = assignmentPill({submission, overdue, stationsTotal: assigned.length, stationsDone});
  async function view() {
    const {data, error} = await client.storage.from('class-submissions').createSignedUrl(submission.file_path, 300, {download: submission.file_name});
    if (error) setMessage(friendlyError(error, t('class.file.openFailed'))); else window.open(data.signedUrl, '_blank', 'noopener');
  }
  return <article className="pn-card pn-assign">
    <div className="pn-assign-head"><h3 dir="auto">{assignment.title}</h3><span className={`pn-pill ${pill.tone}`}>{pill.label}</span></div>
    <p className={`pn-due${overdue && !submission ? ' is-late' : ''}`}>{assignment.due_at ? t('class.due', {date: formatDate(assignment.due_at)}) : t('class.noDue')}</p>
    {assignment.instructions && <p className="pn-pre" dir="auto">{assignment.instructions}</p>}
    {assigned.length > 0 && <div className="pn-stations">
      <div className="pn-stations-head"><b>{t('phone.classes.stations')}</b><span>{t('phone.classes.stationsDone', {n: stationsDone, m: assigned.length})}</span></div>
      <div className="pn-bar pn-bar--light" role="progressbar" aria-label={t('phone.classes.stationsDoneAria')} aria-valuemin={0} aria-valuemax={assigned.length} aria-valuenow={stationsDone}><span style={{width: `${percent(stationsDone, assigned.length)}%`}}/></div>
      <ul className="pn-rows" aria-label={t('class.assigned')}>{assigned.map(topic => { const stop = stops.find(s => s.id === topic.id), status = stationStatus(stop, progress);
        return <li key={topic.id}><Link className={`pn-row-card pn-row-link${status === 'done' ? ' is-done' : status === 'progress' ? ' is-progress' : ''}`} to={stop.href}>
          <span className={`pn-num${status === 'done' ? ' pn-num--done' : status === 'progress' ? ' pn-num--progress' : ''}`}>{String(topic.order).padStart(2, '0')}</span>
          <div><b lang="en" dir="auto">{topic.title}</b><small>{t('btn.openStation')}</small></div>
          <span className={`pn-status${status === 'done' ? ' is-done' : status === 'progress' ? ' is-progress' : ''}`}>{STATUS_LABEL[status]}</span></Link></li>; })}</ul>
      <p className="pn-note">{t('class.privacy')}</p>
    </div>}
    {submission && <div className="pn-submission">
      <button type="button" className="pn-filebtn" onClick={view}><Clip size={20}/><span>{submission.file_name}</span></button>
      <small>{t('phone.classes.handedInOn', {date: formatDate(submission.submitted_at)})}</small>
      {submission.graded_at && <div className="pn-feedback"><b>{t('phone.classes.grade', {grade: submission.grade || '—'})}</b>{submission.feedback && <p dir="auto">{submission.feedback}</p>}</div>}
    </div>}
    <button type="button" className={`pn-btn ${submission ? 'pn-btn--ghost' : 'pn-btn--teal'}`} onClick={() => setHandIn(true)}>{submission ? t('class.file.replace') : t('btn.handIn')}</button>
    <Notice>{message}</Notice>
    {handIn && <HandIn client={client} user={user} cls={cls} assignment={assignment} submission={submission} hasStations={assigned.length > 0} onClose={() => setHandIn(false)} onChanged={() => { setMessage(t('class.file.handedIn')); onChanged(); }}/>}
  </article>;
}

function ClassView({client, user, cls, onLeft}) {
  const [data, setData] = useState(null), [confirm, confirmNode] = useConfirm();
  const load = useCallback(async () => {
    const [assignments, submissions] = await Promise.all([
      client.from('assignments').select('*').eq('class_id', cls.id).order('created_at', {ascending: false}),
      client.from('submissions').select('*').eq('user_id', user.id),
    ]);
    setData({assignments: assignments.data || [], submissions: submissions.data || []});
  }, [client, cls.id, user.id]);
  useEffect(() => { load(); }, [load]);
  async function leave() {
    if (await confirm({title: tPlain('phone.classes.leaveTitle', {name: cls.name}), text: t('phone.classes.leaveText'), action: t('btn.leaveClass')})) {
      await client.from('class_members').delete().eq('class_id', cls.id).eq('user_id', user.id); onLeft();
    }
  }
  return <section className="pn-classview" aria-label={cls.name}>
    <ClassLeaderboard client={client} classId={cls.id}/>
    <h2 className="pn-section-title">{t('phone.classes.assignments')}<small><bdi>{cls.name}</bdi></small></h2>
    {!data ? <p className="pn-note" role="status">{t('common.loading')}</p> : data.assignments.length === 0 ? <p className="pn-card pn-card--plain pn-note">{t('class.noAssignments')}</p>
      : data.assignments.map(a => <AssignmentCard key={a.id} client={client} user={user} cls={cls} assignment={a} submission={data.submissions.find(s => s.assignment_id === a.id)} onChanged={load}/>)}
    <button type="button" className="pn-link-btn pn-danger" onClick={leave}>{t('btn.leaveThisClass')}</button>
    {confirmNode}
  </section>;
}

/** /classes on a phone: the code to join, the classes joined, then that class's assignments with hand-in and feedback. */
export default function PhoneClasses() {
  const {client, user} = useAuth();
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
  return <main className="pn-screen">
    <header><p className="pn-eyebrow">{t('phone.classes.eyebrow')}</p><h1 className="pn-title">{t('phone.classes.title')}</h1></header>
    <p className="pn-body">{t('class.myLede')}</p>
    <Gate>
      {unavailable ? <Notice>{t('class.notSetUpShort')}</Notice> : <>
        <form className="pn-card pn-join" onSubmit={join}>
          <Field label={t('class.code')} hint={t('phone.classes.codeHint')}><input name="code" required minLength={6} maxLength={6} autoCapitalize="characters" autoComplete="off" autoCorrect="off" spellCheck={false} placeholder="ABC234" className="pn-code-input" dir="ltr"/></Field>
          <button className="pn-btn pn-btn--teal">{t('btn.joinClass')}</button>
        </form>
        <Notice tone={/^You joined/.test(message) ? 'ok' : 'info'}>{message}</Notice>
        <section aria-labelledby="pn-joined">
          <h2 className="pn-section-title" id="pn-joined">{t('class.joinedTitle')}</h2>
          {classes === null ? <p className="pn-note" role="status">{t('common.loading')}</p> : classes.length === 0 ? <p className="pn-card pn-card--plain pn-note">{t('class.noneJoined')}</p>
            : <ul className="pn-rows">{classes.map(c => <li key={c.id}><button type="button" className={`pn-row-card pn-row-btn${c.id === selected ? ' is-done' : ''}`} aria-current={c.id === selected} onClick={() => setSelected(c.id)}>
              <span className="pn-num pn-num--icon"><People size={20}/></span><div><b dir="auto">{c.name}</b><small>{c.id === selected ? t('phone.classes.showing') : t('phone.classes.tapToSee')}</small></div></button></li>)}</ul>}
        </section>
        {current && <ClassView key={current.id} client={client} user={user} cls={current} onLeft={() => { setSelected(null); setMessage(t('class.left', {name: current.name})); load(); }}/>}
        <Link className="pn-row-card pn-row-card--dark pn-row-link" to="/play"><span className="pn-num pn-num--icon"><Play size={20}/></span><div><b>{t('phone.classes.joinQuiz')}</b><small>{t('phone.classes.joinQuizHint')}</small></div></Link>
      </>}
    </Gate>
  </main>;
}

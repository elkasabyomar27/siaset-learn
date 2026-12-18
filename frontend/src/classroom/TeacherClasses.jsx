import {useCallback, useEffect, useState} from 'react';
import {formatDate, friendlyError} from './api.js';
import StationPicker from './StationPicker.jsx';
import StationDashboard from './StationDashboard.jsx';
import {fmtDate, t} from '../i18n/index.js';

/** Row for a new assignment. `stations` is sent only when chosen, so file-only posts never depend on that column. */
export function newAssignmentRow({classId, title, instructions, due, stations}) {
  const row = {class_id: classId, title, instructions, due_at: due ? new Date(due).toISOString() : null};
  if (stations.length) row.stations = stations;
  return row;
}

function useRows(load, deps) {
  const [rows, setRows] = useState(null), [error, setError] = useState('');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const reload = useCallback(async () => { const {data, error: e} = await load(); if (e) setError(friendlyError(e)); else { setError(''); setRows(data); } }, deps);
  useEffect(() => { reload(); }, [reload]);
  return [rows, reload, error];
}

function Submissions({client, assignment, roster}) {
  const [rows, reload, error] = useRows(() => client.from('submissions').select('*').eq('assignment_id', assignment.id).order('submitted_at'), [client, assignment.id]);
  const [message, setMessage] = useState('');
  async function open(row) {
    const {data, error: e} = await client.storage.from('class-submissions').createSignedUrl(row.file_path, 300, {download: row.file_name});
    if (e) setMessage(friendlyError(e, t('class.file.openFailed'))); else window.open(data.signedUrl, '_blank', 'noopener');
  }
  async function grade(event, row) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const {error: e} = await client.rpc('grade_submission', {p_assignment: assignment.id, p_student: row.user_id, p_grade: values.get('grade'), p_feedback: values.get('feedback')});
    setMessage(e ? friendlyError(e) : t('class.sub.saved', {name: roster[row.user_id] || t('class.sub.student')}));
    reload();
  }
  if (error) return <p className="class-error">{error}</p>;
  if (!rows) return <p role="status">{t('class.sub.loading')}</p>;
  const missing = Object.keys(roster).filter(id => !rows.some(r => r.user_id === id));
  return <div className="submissions">
    <p className="class-muted">{t('class.sub.count', {n: rows.length, m: Object.keys(roster).length})}{missing.length ? ` · ${t('class.sub.waiting', {names: missing.map(id => roster[id]).join(t('common.listSep'))})}` : ''}</p>
    {rows.map(row => {
      const late = assignment.due_at && new Date(row.submitted_at) > new Date(assignment.due_at);
      return <article key={row.user_id} className="submission-row">
        <div><b>{roster[row.user_id] || t('class.sub.former')}</b><span className="class-muted"> · {formatDate(row.submitted_at)}{late && <em className="class-late"> {t('class.sub.late')}</em>}</span>
          <button className="class-link" onClick={() => open(row)}>📎 <bdi>{row.file_name}</bdi></button>
          {row.note && <p className="class-note">{t('common.quoted', {text: row.note})}</p>}</div>
        <form className="grade-form" onSubmit={event => grade(event, row)}>
          <label>{t('class.sub.grade')}<input name="grade" maxLength={40} defaultValue={row.grade || ''} placeholder={t('class.sub.gradePlaceholder')}/></label>
          <label>{t('class.sub.feedback')}<textarea name="feedback" maxLength={2000} rows={2} defaultValue={row.feedback || ''}/></label>
          <button className="class-button">{row.graded_at ? t('btn.update') : t('btn.save')}</button>
        </form>
      </article>;
    })}
    {message && <p role="status" className="class-status">{message}</p>}
  </div>;
}

function ClassDetail({client, cls, onChanged, onDeleted}) {
  const [members, reloadMembers] = useRows(() => client.from('class_members').select('user_id, display_name, joined_at').eq('class_id', cls.id).order('display_name'), [client, cls.id]);
  const [assignments, reloadAssignments] = useRows(() => client.from('assignments').select('*').eq('class_id', cls.id).order('created_at', {ascending: false}), [client, cls.id]);
  const [openId, setOpenId] = useState(null), [message, setMessage] = useState(''), [confirmDelete, setConfirmDelete] = useState(false);
  const [stations, setStations] = useState([]);
  const roster = Object.fromEntries((members || []).map(m => [m.user_id, m.display_name]));
  async function act(promise, done) { const {error} = await promise; setMessage(error ? friendlyError(error) : done); return !error; }
  async function addAssignment(event) {
    event.preventDefault();
    const form = event.currentTarget, values = new FormData(form), due = values.get('due');
    if (await act(client.from('assignments').insert(newAssignmentRow({classId: cls.id, title: values.get('title'), instructions: values.get('instructions'), due, stations})), t('class.posted'))) { form.reset(); setStations([]); reloadAssignments(); }
  }
  return <section className="class-card">
    <div className="class-detail-head">
      <div><p className="class-eyebrow">{t('class.classEyebrow')}</p><h2>{cls.name}</h2></div>
      <div className="join-code"><span>{t('class.joinCode')}</span><strong dir="ltr">{cls.join_code}</strong>
        <button className="class-link" onClick={async () => { if (await act(client.rpc('new_join_code', {p_class: cls.id}), t('class.newCodeDone'))) onChanged(); }}>{t('btn.newCode')}</button></div>
    </div>
    <p className="class-muted">{t('class.studentsOpen', {page: <b>{t('route.classes')}</b>})}</p>

    <h3>{t('landing.teach2')}</h3>
    <form className="class-form inline-form" onSubmit={addAssignment}>
      <label>{t('class.form.title')}<input name="title" required maxLength={160}/></label>
      <label>{t('class.form.due')}<input name="due" type="datetime-local"/></label>
      <label className="wide">{t('class.form.instructions')}<textarea name="instructions" maxLength={5000} rows={2}/></label>
      <div className="wide"><StationPicker value={stations} onChange={setStations}/></div>
      <button className="class-button primary">{t('btn.postAssignment')}</button>
    </form>
    {assignments?.length === 0 && <p className="class-muted">{t('class.noAssignments')}</p>}
    {assignments?.map(a => <article key={a.id} className="assignment-row">
      <button className="assignment-toggle" aria-expanded={openId === a.id} onClick={() => setOpenId(openId === a.id ? null : a.id)}>
        <b>{a.title}</b><span className="class-muted">{a.due_at ? t('class.due', {date: formatDate(a.due_at)}) : t('class.noDue')}</span><span aria-hidden="true" className="rtl-mirror">{openId === a.id ? '▾' : '▸'}</span></button>
      {openId === a.id && <div className="assignment-body">
        {a.instructions && <p className="class-pre">{a.instructions}</p>}
        {a.stations?.length > 0 && <StationDashboard client={client} assignment={a} joinCode={cls.join_code}/>}
        <Submissions client={client} assignment={a} roster={roster}/>
        <button className="class-link danger" onClick={async () => { if (window.confirm(t('class.deleteAssignmentConfirm', {title: a.title})) && await act(client.from('assignments').delete().eq('id', a.id), t('class.assignmentDeleted'))) reloadAssignments(); }}>{t('btn.deleteAssignment')}</button>
      </div>}
    </article>)}

    <h3>{t('class.students', {n: members?.length ?? '…'})}</h3>
    {members?.length === 0 && <p className="class-muted">{t('class.noStudents', {code: <bdi dir="ltr">{cls.join_code}</bdi>})}</p>}
    <ul className="roster">{members?.map(m => <li key={m.user_id}><span>{m.display_name}</span><span className="class-muted">{t('class.joinedOn', {date: fmtDate(m.joined_at)})}</span>
      <button className="class-link danger" onClick={async () => { if (window.confirm(t('class.removeConfirm', {name: m.display_name, cls: cls.name})) && await act(client.from('class_members').delete().eq('class_id', cls.id).eq('user_id', m.user_id), t('class.removed', {name: m.display_name}))) reloadMembers(); }}>{t('btn.remove')}</button></li>)}</ul>

    <div className="class-danger-zone">{confirmDelete
      ? <><span>{t('class.deleteClassConfirm', {name: cls.name})}</span><button className="class-button danger" onClick={async () => { if (await act(client.from('classes').delete().eq('id', cls.id), t('class.classDeleted'))) onDeleted(); }}>{t('btn.deleteClass')}</button><button className="class-button" onClick={() => setConfirmDelete(false)}>{t('btn.cancel')}</button></>
      : <button className="class-link danger" onClick={() => setConfirmDelete(true)}>{t('btn.deleteThisClass')}</button>}</div>
    {message && <p role="status" className="class-status">{message}</p>}
  </section>;
}

export default function TeacherClasses({client}) {
  const [classes, reload, error] = useRows(() => client.from('classes').select('id, name, join_code, created_at').order('created_at'), [client]);
  const [selected, setSelected] = useState(null), [message, setMessage] = useState('');
  async function create(event) {
    event.preventDefault();
    const form = event.currentTarget, name = new FormData(form).get('name');
    const {data, error: e} = await client.from('classes').insert({name}).select('id').single();
    if (e) setMessage(friendlyError(e)); else { form.reset(); setMessage(''); await reload(); setSelected(data.id); }
  }
  const current = classes?.find(c => c.id === selected) || null;
  return <div className="class-columns">
    <aside className="class-card class-list">
      <h2>{t('class.yourClasses')}</h2>
      {error && <p className="class-error">{error}</p>}
      {classes?.length === 0 && <p className="class-muted">{t('class.createFirst')}</p>}
      <ul>{classes?.map(c => <li key={c.id}><button aria-current={c.id === selected} onClick={() => setSelected(c.id)}><b>{c.name}</b><span dir="ltr">{c.join_code}</span></button></li>)}</ul>
      <form className="class-form" onSubmit={create}><label>{t('class.newName')}<input name="name" required maxLength={120} placeholder={t('class.newNamePlaceholder')}/></label><button className="class-button primary">{t('btn.createClass')}</button></form>
      {message && <p role="status" className="class-status">{message}</p>}
    </aside>
    {current ? <ClassDetail key={current.id} client={client} cls={current} onChanged={reload} onDeleted={() => { setSelected(null); reload(); }}/>
      : <section className="class-card class-empty"><p>{t('class.select')}</p></section>}
  </div>;
}

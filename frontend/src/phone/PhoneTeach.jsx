import ClassLeaderboard from './ClassLeaderboard.jsx';
import {useState} from 'react';
import {Link} from 'react-router';
import {useAuth} from '../auth/AuthProvider.jsx';
import {formatDate, friendlyError, teacherRequest, useTeacherStatus} from '../classroom/api.js';
import {newAssignmentRow} from '../classroom/TeacherClasses.jsx';
import {Cap, Copy, People, Play, Plus} from './icons.jsx';
import {StationChooser, StationProgress, Submissions} from './PhoneAssignment.jsx';
import PhoneQuizzes from './PhoneQuizzes.jsx';
import {Field, FullSheet, Gate, Notice, Segmented, Sheet, SubHead, useConfirm, useRows} from './ui.jsx';
import {fmtDate, t, tPlain} from '../i18n/index.js';

function RequestAccess({client, teacher}) {
  const [busy, setBusy] = useState(false), [message, setMessage] = useState('');
  async function submit(event) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    setBusy(true); setMessage('');
    try {
      const result = await teacherRequest(client, {action: 'request', school: values.get('school'), reason: values.get('reason')});
      setMessage(result.alreadySent ? t('class.req.already') : result.status === 'approved' ? t('class.req.approved') : t('class.req.sent'));
      teacher.reload();
    } catch (error) { setMessage(error.message); } finally { setBusy(false); }
  }
  const pending = teacher.status === 'pending', declined = teacher.status === 'declined';
  return <section className="pn-card pn-request">
    <span className="pn-num pn-num--icon pn-request-icon"><Cap size={24}/></span>
    <h2 className="pn-section-title">{pending ? t('class.req.pending') : declined ? t('class.req.declined') : t('class.req.become')}</h2>
    <p className="pn-body">{pending ? t('class.req.pendingBody', {date: fmtDate(teacher.request.created_at)}) : t('class.req.intro')}</p>
    <form onSubmit={submit} className="pn-form">
      <Field label={t('class.req.school')}><input dir="auto" name="school" required maxLength={200} defaultValue={teacher.request?.school || ''} disabled={busy} autoComplete="organization"/></Field>
      <Field label={t('class.req.reason')}><textarea dir="auto" name="reason" required maxLength={1000} rows={4} defaultValue={teacher.request?.reason || ''} disabled={busy}/></Field>
      <button className="pn-btn pn-btn--teal" disabled={busy}>{busy ? t('common.sending') : pending ? t('btn.resendRequest') : t('btn.requestTeacher')}</button>
    </form>
    <Notice tone={/^(Request sent|You’re approved)/.test(message) ? 'ok' : 'info'}>{message}</Notice>
  </section>;
}

function NewAssignment({client, cls, onClose, onPosted}) {
  const [stations, setStations] = useState([]), [message, setMessage] = useState(''), [busy, setBusy] = useState(false);
  async function post(event) {
    event.preventDefault();
    const form = event.currentTarget, values = new FormData(form), due = values.get('due');
    setBusy(true);
    const {error} = await client.from('assignments').insert(newAssignmentRow({classId: cls.id, title: values.get('title'), instructions: values.get('instructions'), due, stations}));
    setBusy(false);
    if (error) setMessage(friendlyError(error)); else { onPosted(t('class.posted')); onClose(); }
  }
  return <FullSheet title={t('phone.teach.newAssignment')} onClose={onClose} footer={<button type="submit" form="pn-new-assignment" className="pn-btn pn-btn--teal" disabled={busy}>{busy ? t('phone.teach.posting') : t('btn.postAssignment')}</button>}>
    <form id="pn-new-assignment" className="pn-form" onSubmit={post}>
      <p className="pn-note">{t('phone.teach.forClass', {name: cls.name})}</p>
      <Field label={t('class.form.title')}><input name="title" required maxLength={160} dir="auto"/></Field>
      <Field label={t('class.form.due')}><input name="due" type="datetime-local"/></Field>
      <Field label={t('class.form.instructions')}><textarea name="instructions" maxLength={5000} rows={4} dir="auto"/></Field>
      <StationChooser value={stations} onChange={setStations}/>
      <Notice tone="error">{message}</Notice>
    </form>
  </FullSheet>;
}

function AssignmentDetail({client, cls, assignment, roster, onBack, onDeleted}) {
  const [message, setMessage] = useState(''), [confirm, confirmNode] = useConfirm();
  async function remove() {
    if (!await confirm({title: tPlain('quiz.deleteConfirm', {title: assignment.title}), text: t('phone.teach.deleteAssignText'), action: t('btn.deleteAssignment')})) return;
    const {error} = await client.from('assignments').delete().eq('id', assignment.id);
    if (error) setMessage(friendlyError(error)); else onDeleted(t('class.assignmentDeleted'));
  }
  return <>
    <SubHead title={assignment.title} eyebrow={cls.name} onBack={onBack} backLabel={t('phone.teach.backToClass')}/>
    <p className="pn-due">{assignment.due_at ? t('class.due', {date: formatDate(assignment.due_at)}) : t('class.noDue')}</p>
    {assignment.instructions && <p className="pn-card pn-card--plain pn-pre">{assignment.instructions}</p>}
    {assignment.stations?.length > 0 && <section><h2 className="pn-section-title">{t('phone.teach.stationProgress')}</h2><StationProgress client={client} assignment={assignment} joinCode={cls.join_code}/></section>}
    <section><h2 className="pn-section-title">{t('phone.assign.submissions')}</h2><Submissions client={client} assignment={assignment} roster={roster}/></section>
    <button type="button" className="pn-link-btn pn-danger" onClick={remove}>{t('btn.deleteAssignment')}</button>
    <Notice>{message}</Notice>
    {confirmNode}
  </>;
}

function ClassDetail({client, cls, onBack, onChanged, onDeleted}) {
  const [members, reloadMembers] = useRows(() => client.from('class_members').select('user_id, display_name, joined_at').eq('class_id', cls.id).order('display_name'), [client, cls.id], friendlyError);
  const [assignments, reloadAssignments] = useRows(() => client.from('assignments').select('*').eq('class_id', cls.id).order('created_at', {ascending: false}), [client, cls.id], friendlyError);
  const [openId, setOpenId] = useState(null), [message, setMessage] = useState(''), [tab, setTab] = useState('assignments'), [adding, setAdding] = useState(false);
  const [confirm, confirmNode] = useConfirm();
  const roster = Object.fromEntries((members || []).map(m => [m.user_id, m.display_name]));
  async function act(promise, done) { const {error} = await promise; setMessage(error ? friendlyError(error) : done); return !error; }
  async function copy() {
    try { await navigator.clipboard.writeText(cls.join_code); setMessage(t('phone.teach.copied', {code: cls.join_code})); } catch { setMessage(t('phone.teach.copyFailed', {code: cls.join_code})); }
  }
  const open = assignments?.find(a => a.id === openId);
  if (open) return <div className="pn-classpage"><AssignmentDetail client={client} cls={cls} assignment={open} roster={roster} onBack={() => setOpenId(null)} onDeleted={done => { setOpenId(null); setMessage(done); reloadAssignments(); }}/></div>;
  return <div className="pn-classpage">
    <SubHead title={cls.name} eyebrow={t('phone.teach.classEyebrow')} onBack={onBack} backLabel={t('phone.teach.backToClasses')}/>
    <section className="pn-hero pn-code-hero" aria-label={t('class.joinCode')}>
      <p className="pn-hero-eyebrow">{t('class.joinCode')}</p>
      <p className="pn-bigcode" dir="ltr" aria-label={tPlain('phone.teach.joinCodeAria', {code: cls.join_code.split('').join(' ')})}>{cls.join_code}</p>
      <p className="pn-hero-line">{t('class.studentsOpen', {page: <b>{t('phone.teach.myClasses')}</b>})}</p>
      <div className="pn-pair">
        <button type="button" className="pn-btn pn-btn--orange" onClick={copy}><Copy size={20}/>&nbsp;{t('btn.copy')}</button>
        <button type="button" className="pn-btn pn-btn--ghost-dark" onClick={async () => { if (await act(client.rpc('new_join_code', {p_class: cls.id}), t('class.newCodeDone'))) onChanged(); }}>{t('btn.newCode')}</button>
      </div>
    </section>
    <Notice>{message}</Notice>
    <Segmented label={t('phone.teach.sections')} value={tab} onChange={setTab} options={[['assignments', assignments ? t('phone.teach.assignmentsTabN', {n: assignments.length}) : t('phone.teach.assignmentsTab')], ['students', t('phone.teach.studentsTab', {n: members?.length ?? '…'})]]}/>
    {tab === 'assignments' ? <section aria-label={t('phone.classes.assignments')}>
      <button type="button" className="pn-btn pn-btn--teal" onClick={() => setAdding(true)}><Plus size={20}/>&nbsp;{t('btn.newAssignment')}</button>
      {assignments?.length === 0 && <p className="pn-card pn-card--plain pn-note">{t('class.noAssignments')}</p>}
      <ul className="pn-rows pn-gap">{assignments?.map(a => <li key={a.id}><button type="button" className="pn-row-card pn-row-btn" onClick={() => setOpenId(a.id)}>
        <div><b dir="auto">{a.title}</b><small>{a.due_at ? t('class.due', {date: formatDate(a.due_at)}) : t('class.noDue')}{a.stations?.length ? t('phone.teach.stationsN', {count: a.stations.length}) : ''}</small></div><span className="pn-go rtl-mirror" aria-hidden="true">›</span></button></li>)}</ul>
    </section> : <section aria-label={t('phone.teach.students')}>
      <ClassLeaderboard client={client} classId={cls.id} teacher/>
      {members?.length === 0 && <p className="pn-card pn-card--plain pn-note">{t('class.noStudents', {code: <bdi dir="ltr">{cls.join_code}</bdi>})}</p>}
      <ul className="pn-rows">{members?.map(m => <li key={m.user_id} className="pn-card pn-student"><div><b><bdi>{m.display_name}</bdi></b><small>{t('class.joinedOn', {date: fmtDate(m.joined_at)})}</small></div>
        <button type="button" className="pn-btn pn-btn--ghost pn-btn--small pn-danger" onClick={async () => { if (await confirm({title: tPlain('phone.teach.removeTitle', {name: m.display_name}), text: tPlain('phone.teach.removeText', {cls: cls.name}), action: t('btn.removeStudent')}) && await act(client.from('class_members').delete().eq('class_id', cls.id).eq('user_id', m.user_id), t('class.removed', {name: m.display_name}))) reloadMembers(); }}>{t('btn.remove')}</button></li>)}</ul>
    </section>}
    <button type="button" className="pn-link-btn pn-danger" onClick={async () => { if (await confirm({title: tPlain('phone.teach.deleteClassTitle', {name: cls.name}), text: t('phone.teach.deleteClassText'), action: t('btn.deleteClass')}) && await act(client.from('classes').delete().eq('id', cls.id), t('class.classDeleted'))) onDeleted(); }}>{t('btn.deleteThisClass')}</button>
    {adding && <NewAssignment client={client} cls={cls} onClose={() => setAdding(false)} onPosted={done => { setMessage(done); reloadAssignments(); setTab('assignments'); }}/>}
    {confirmNode}
  </div>;
}

function ClassesTab({client, selected, setSelected}) {
  const [classes, reload, error] = useRows(() => client.from('classes').select('id, name, join_code, created_at').order('created_at'), [client], friendlyError);
  const [message, setMessage] = useState(''), [creating, setCreating] = useState(false), [busy, setBusy] = useState(false);
  async function create(event) {
    event.preventDefault();
    const form = event.currentTarget, name = new FormData(form).get('name');
    setBusy(true);
    const {data, error: e} = await client.from('classes').insert({name}).select('id').single();
    setBusy(false);
    if (e) setMessage(friendlyError(e)); else { form.reset(); setMessage(''); setCreating(false); await reload(); setSelected(data.id); }
  }
  const current = classes?.find(c => c.id === selected) || null;
  if (current) return <ClassDetail key={current.id} client={client} cls={current} onBack={() => setSelected(null)} onChanged={reload} onDeleted={() => { setSelected(null); reload(); }}/>;
  return <>
    <h2 className="pn-section-title">{t('class.yourClasses')}</h2>
    <Notice tone="error">{error}</Notice>
    {classes?.length === 0 && <p className="pn-card pn-card--plain pn-note">{t('class.createFirst')}</p>}
    <ul className="pn-rows">{classes?.map(c => <li key={c.id}><button type="button" className="pn-row-card pn-row-btn" onClick={() => setSelected(c.id)}>
      <span className="pn-num pn-num--icon"><People size={20}/></span><div><b dir="auto">{c.name}</b><small>{t('class.joinCode')}</small></div><span className="pn-codechip" dir="ltr">{c.join_code}</span></button></li>)}</ul>
    <button type="button" className="pn-btn pn-btn--teal" onClick={() => setCreating(true)}><Plus size={20}/>&nbsp;{t('btn.newClass')}</button>
    <Notice>{message}</Notice>
    {creating && <Sheet title={t('phone.teach.newClass')} onClose={() => setCreating(false)}>
      <form className="pn-form" onSubmit={create}><Field label={t('phone.teach.className')}><input name="name" required maxLength={120} placeholder={tPlain('class.newNamePlaceholder')} dir="auto" autoFocus/></Field>
        <Notice tone="error">{message}</Notice>
        <button className="pn-btn pn-btn--teal" disabled={busy}>{busy ? t('phone.teach.creating') : t('btn.createClass')}</button></form>
    </Sheet>}
  </>;
}

/** /teach on a phone: request access, or classes and live quizzes as stacked cards. */
export default function PhoneTeach() {
  const {client, user} = useAuth();
  const teacher = useTeacherStatus(client, user);
  const [tab, setTab] = useState('classes'), [selected, setSelected] = useState(null);
  const approved = teacher.status === 'approved';
  // A class opens in place of the list, so the heading and the tab strip belong to the list only.
  const inClass = approved && tab === 'classes' && selected !== null;
  return <main className="pn-screen" aria-label={t('phone.teach.teach')}>
    {!inClass && <><header><p className="pn-eyebrow">{t('phone.classes.eyebrow')}</p><h1 className="pn-title">{t('phone.teach.teach')}</h1></header>
    <p className="pn-body">{t('class.teachLede')}</p></>}
    <Gate>
      {teacher.status === 'loading' ? <p className="pn-note" role="status">{t('common.loading')}</p>
        : teacher.status === 'unavailable' ? <Notice>{t('class.notSetUp')}</Notice>
        : !approved ? <RequestAccess client={client} teacher={teacher}/>
        : <>
          {!inClass && <Segmented label={t('class.tools')} value={tab} onChange={setTab} options={[['classes', t('phone.teach.tabClasses')], ['quizzes', t('phone.teach.tabQuizzes')]]}/>}
          {tab === 'classes' ? <ClassesTab client={client} selected={selected} setSelected={setSelected}/> : <PhoneQuizzes client={client}/>}
        </>}
      {!inClass && <ul className="pn-rows pn-more" aria-label={t('phone.teach.also')}>
        <li><Link className="pn-row-card pn-row-link" to="/classes"><span className="pn-num pn-num--icon"><People size={20}/></span><div><b>{t('phone.teach.myClasses')}</b><small>{t('phone.teach.myClassesHint')}</small></div></Link></li>
        <li><Link className="pn-row-card pn-row-link" to="/play"><span className="pn-num pn-num--icon"><Play size={20}/></span><div><b>{t('phone.classes.joinQuiz')}</b><small>{t('phone.teach.joinHint')}</small></div></Link></li>
      </ul>}
    </Gate>
  </main>;
}

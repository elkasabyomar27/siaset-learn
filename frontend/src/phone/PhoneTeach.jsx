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

function RequestAccess({client, teacher}) {
  const [busy, setBusy] = useState(false), [message, setMessage] = useState('');
  async function submit(event) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    setBusy(true); setMessage('');
    try {
      const result = await teacherRequest(client, {action: 'request', school: values.get('school'), reason: values.get('reason')});
      setMessage(result.alreadySent ? 'Your request was already sent. The site owner has been emailed.' : result.status === 'approved' ? 'You’re approved.' : 'Request sent. You’ll get an email once the site owner reviews it.');
      teacher.reload();
    } catch (error) { setMessage(error.message); } finally { setBusy(false); }
  }
  const pending = teacher.status === 'pending', declined = teacher.status === 'declined';
  return <section className="pn-card pn-request">
    <span className="pn-num pn-num--icon pn-request-icon"><Cap size={24}/></span>
    <h2 className="pn-section-title">{pending ? 'Your request is waiting for approval' : declined ? 'Your last request was declined' : 'Become a teacher'}</h2>
    <p className="pn-body">{pending ? `Sent ${new Date(teacher.request.created_at).toLocaleDateString()}. The site owner reviews every request by email. You can update the details below and resend after 10 minutes.` : 'Teachers can create classes, post assignments and run live quizzes. Tell us a little about where you teach; every request is checked by the site owner.'}</p>
    <form onSubmit={submit} className="pn-form">
      <Field label="School or organisation"><input name="school" required maxLength={200} defaultValue={teacher.request?.school || ''} disabled={busy} autoComplete="organization"/></Field>
      <Field label="How will you use SIASET?"><textarea name="reason" required maxLength={1000} rows={4} defaultValue={teacher.request?.reason || ''} disabled={busy}/></Field>
      <button className="pn-btn pn-btn--teal" disabled={busy}>{busy ? 'Sending…' : pending ? 'Resend request' : 'Request teacher access'}</button>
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
    if (error) setMessage(friendlyError(error)); else { onPosted('Assignment posted.'); onClose(); }
  }
  return <FullSheet title="New assignment" onClose={onClose} footer={<button type="submit" form="pn-new-assignment" className="pn-btn pn-btn--teal" disabled={busy}>{busy ? 'Posting…' : 'Post assignment'}</button>}>
    <form id="pn-new-assignment" className="pn-form" onSubmit={post}>
      <p className="pn-note">For {cls.name}</p>
      <Field label="Title"><input name="title" required maxLength={160}/></Field>
      <Field label="Due (optional)"><input name="due" type="datetime-local"/></Field>
      <Field label="Instructions"><textarea name="instructions" maxLength={5000} rows={4}/></Field>
      <StationChooser value={stations} onChange={setStations}/>
      <Notice tone="error">{message}</Notice>
    </form>
  </FullSheet>;
}

function AssignmentDetail({client, cls, assignment, roster, onBack, onDeleted}) {
  const [message, setMessage] = useState(''), [confirm, confirmNode] = useConfirm();
  async function remove() {
    if (!await confirm({title: `Delete “${assignment.title}”?`, text: 'This also deletes all its submissions. It can’t be undone.', action: 'Delete assignment'})) return;
    const {error} = await client.from('assignments').delete().eq('id', assignment.id);
    if (error) setMessage(friendlyError(error)); else onDeleted('Assignment deleted.');
  }
  return <>
    <SubHead title={assignment.title} eyebrow={cls.name} onBack={onBack} backLabel="Back to class"/>
    <p className="pn-due">{assignment.due_at ? `Due ${formatDate(assignment.due_at)}` : 'No due date'}</p>
    {assignment.instructions && <p className="pn-card pn-card--plain pn-pre">{assignment.instructions}</p>}
    {assignment.stations?.length > 0 && <section><h2 className="pn-section-title">Station progress</h2><StationProgress client={client} assignment={assignment} joinCode={cls.join_code}/></section>}
    <section><h2 className="pn-section-title">Submissions</h2><Submissions client={client} assignment={assignment} roster={roster}/></section>
    <button type="button" className="pn-link-btn pn-danger" onClick={remove}>Delete assignment</button>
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
    try { await navigator.clipboard.writeText(cls.join_code); setMessage(`Copied ${cls.join_code}.`); } catch { setMessage(`Couldn’t copy. The code is ${cls.join_code}.`); }
  }
  const open = assignments?.find(a => a.id === openId);
  if (open) return <div className="pn-classpage"><AssignmentDetail client={client} cls={cls} assignment={open} roster={roster} onBack={() => setOpenId(null)} onDeleted={done => { setOpenId(null); setMessage(done); reloadAssignments(); }}/></div>;
  return <div className="pn-classpage">
    <SubHead title={cls.name} eyebrow="Class" onBack={onBack} backLabel="Back to your classes"/>
    <section className="pn-hero pn-code-hero" aria-label="Join code">
      <p className="pn-hero-eyebrow">Join code</p>
      <p className="pn-bigcode" aria-label={`Join code ${cls.join_code.split('').join(' ')}`}>{cls.join_code}</p>
      <p className="pn-hero-line">Students open <b>My classes</b>, sign in and enter this code.</p>
      <div className="pn-pair">
        <button type="button" className="pn-btn pn-btn--orange" onClick={copy}><Copy size={20}/>&nbsp;Copy</button>
        <button type="button" className="pn-btn pn-btn--ghost-dark" onClick={async () => { if (await act(client.rpc('new_join_code', {p_class: cls.id}), 'New code created. The old code no longer works.')) onChanged(); }}>New code</button>
      </div>
    </section>
    <Notice>{message}</Notice>
    <Segmented label="Class sections" value={tab} onChange={setTab} options={[['assignments', `Assignments${assignments ? ` (${assignments.length})` : ''}`], ['students', `Students (${members?.length ?? '…'})`]]}/>
    {tab === 'assignments' ? <section aria-label="Assignments">
      <button type="button" className="pn-btn pn-btn--teal" onClick={() => setAdding(true)}><Plus size={20}/>&nbsp;New assignment</button>
      {assignments?.length === 0 && <p className="pn-card pn-card--plain pn-note">No assignments yet.</p>}
      <ul className="pn-rows pn-gap">{assignments?.map(a => <li key={a.id}><button type="button" className="pn-row-card pn-row-btn" onClick={() => setOpenId(a.id)}>
        <div><b>{a.title}</b><small>{a.due_at ? `Due ${formatDate(a.due_at)}` : 'No due date'}{a.stations?.length ? ` · ${a.stations.length} station${a.stations.length === 1 ? '' : 's'}` : ''}</small></div><span className="pn-go" aria-hidden="true">›</span></button></li>)}</ul>
    </section> : <section aria-label="Students">
      <ClassLeaderboard client={client} classId={cls.id} teacher/>
      {members?.length === 0 && <p className="pn-card pn-card--plain pn-note">No one has joined yet. Share the join code {cls.join_code}.</p>}
      <ul className="pn-rows">{members?.map(m => <li key={m.user_id} className="pn-card pn-student"><div><b>{m.display_name}</b><small>joined {new Date(m.joined_at).toLocaleDateString()}</small></div>
        <button type="button" className="pn-btn pn-btn--ghost pn-btn--small pn-danger" onClick={async () => { if (await confirm({title: `Remove ${m.display_name}?`, text: `They leave ${cls.name}. Their handed-in work stays with you.`, action: 'Remove student'}) && await act(client.from('class_members').delete().eq('class_id', cls.id).eq('user_id', m.user_id), `${m.display_name} removed.`)) reloadMembers(); }}>Remove</button></li>)}</ul>
    </section>}
    <button type="button" className="pn-link-btn pn-danger" onClick={async () => { if (await confirm({title: `Delete ${cls.name}?`, text: 'This also deletes its assignments and all submissions. It can’t be undone.', action: 'Delete class'}) && await act(client.from('classes').delete().eq('id', cls.id), 'Class deleted.')) onDeleted(); }}>Delete this class…</button>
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
    <h2 className="pn-section-title">Your classes</h2>
    <Notice tone="error">{error}</Notice>
    {classes?.length === 0 && <p className="pn-card pn-card--plain pn-note">Create your first class to get a join code.</p>}
    <ul className="pn-rows">{classes?.map(c => <li key={c.id}><button type="button" className="pn-row-card pn-row-btn" onClick={() => setSelected(c.id)}>
      <span className="pn-num pn-num--icon"><People size={20}/></span><div><b>{c.name}</b><small>Join code</small></div><span className="pn-codechip">{c.join_code}</span></button></li>)}</ul>
    <button type="button" className="pn-btn pn-btn--teal" onClick={() => setCreating(true)}><Plus size={20}/>&nbsp;New class</button>
    <Notice>{message}</Notice>
    {creating && <Sheet title="New class" onClose={() => setCreating(false)}>
      <form className="pn-form" onSubmit={create}><Field label="Class name"><input name="name" required maxLength={120} placeholder="e.g. Genetics — Group A" autoFocus/></Field>
        <Notice tone="error">{message}</Notice>
        <button className="pn-btn pn-btn--teal" disabled={busy}>{busy ? 'Creating…' : 'Create class'}</button></form>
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
  return <main className="pn-screen" aria-label="Teach">
    {!inClass && <><header><p className="pn-eyebrow">Classroom</p><h1 className="pn-title">Teach</h1></header>
    <p className="pn-body">Run your classes, collect assignments and host live quizzes.</p></>}
    <Gate>
      {teacher.status === 'loading' ? <p className="pn-note" role="status">Loading…</p>
        : teacher.status === 'unavailable' ? <Notice>The classroom isn’t set up on this site yet. The site owner needs to apply the classroom database update.</Notice>
        : !approved ? <RequestAccess client={client} teacher={teacher}/>
        : <>
          {!inClass && <Segmented label="Teaching tools" value={tab} onChange={setTab} options={[['classes', 'Classes'], ['quizzes', 'Live quizzes']]}/>}
          {tab === 'classes' ? <ClassesTab client={client} selected={selected} setSelected={setSelected}/> : <PhoneQuizzes client={client}/>}
        </>}
      {!inClass && <ul className="pn-rows pn-more" aria-label="Also in the classroom">
        <li><Link className="pn-row-card pn-row-link" to="/classes"><span className="pn-num pn-num--icon"><People size={20}/></span><div><b>My classes</b><small>Classes you have joined as a student</small></div></Link></li>
        <li><Link className="pn-row-card pn-row-link" to="/play"><span className="pn-num pn-num--icon"><Play size={20}/></span><div><b>Join a live quiz</b><small>Enter a PIN from another host</small></div></Link></li>
      </ul>}
    </Gate>
  </main>;
}

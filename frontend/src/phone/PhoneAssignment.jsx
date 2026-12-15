import {useCallback, useEffect, useRef, useState} from 'react';
import {formatDate, friendlyError} from '../classroom/api.js';
import {assignedTopics, buildResults, stationTotals} from '../classroom/stationResults.js';
import {modules, fieldById} from '../features/transposable-elements/curriculum/modules.js';
import {Check, Chevron, Clip} from './icons.jsx';
import {isLate, percent} from './classModel.js';
import {Field, Notice, useRows} from './ui.jsx';

const num = topic => String(topic.order).padStart(2, '0');
const LABEL = {done: 'Done', progress: 'In progress', new: 'Not started'};

/** Choose stations for an assignment: grouped by field and module, kept in the order picked. */
export function StationChooser({value, onChange}) {
  const [query, setQuery] = useState('');
  const term = query.trim().toLocaleLowerCase();
  const byId = new Map(modules.flatMap(m => m.topics.map(t => [t.id, t])));
  const toggle = id => onChange(value.includes(id) ? value.filter(x => x !== id) : [...value, id]);
  return <div className="pn-picker">
    <Field label="Stations (optional)" hint={value.length ? `${value.length} chosen` : 'Pick stations your students should work through.'}>
      <input type="search" aria-label="Search stations" value={query} onChange={e => setQuery(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') e.preventDefault(); }} placeholder="Search by title"/>
    </Field>
    {value.length > 0 && <ul className="pn-chosen" aria-label="Selected stations">{value.filter(id => byId.has(id)).map(id => { const t = byId.get(id); return <li key={id}>
      <button type="button" className="pn-chosen-chip" aria-label={`Remove ${num(t)} ${t.title}`} onClick={() => toggle(id)}><span>{num(t)} · {t.title}</span><b aria-hidden="true">×</b></button></li>; })}</ul>}
    {modules.map(module => {
      const shown = module.topics.filter(t => !term || t.title.toLocaleLowerCase().includes(term));
      if (!shown.length) return null;
      return <fieldset key={module.id} className="pn-picker-group"><legend>{fieldById(module.field)?.title} · {module.title}</legend>
        {shown.map(t => { const on = value.includes(t.id); return <label key={t.id} className={`pn-pick${on ? ' is-on' : ''}`}>
          <input type="checkbox" checked={on} onChange={() => toggle(t.id)}/><span className="pn-pick-box" aria-hidden="true">{on && <Check size={16} width={3.4}/>}</span><span>{num(t)} · {t.title}</span></label>; })}
      </fieldset>;
    })}
  </div>;
}

function Detail({student, topic, result}) {
  return <div className="pn-sp-detail" role="region" aria-label={`${student.name}, ${num(topic)} ${topic.title}`}>
    {result.detail.kind === 'lesson'
      ? <><p>Views inspected: {result.detail.inspected} of {result.detail.views}</p>
        <ul>{result.detail.questions.map(q => <li key={q.key}><b>{q.label}:</b> {q.answer === undefined ? 'Not answered' : <>{q.answerText} <span className={q.correct ? 'is-right' : 'is-wrong'}>{q.correct ? 'Correct' : 'Not correct'}</span></>}</li>)}</ul></>
      : <p>{result.detail.saved ? 'Completed lab review saved.' : 'No completed lab review saved yet.'}</p>}
  </div>;
}

/** Each student's progress on the assigned stations as stacked cards, with the same fetch and rules as the desktop grid. */
export function StationProgress({client, assignment, joinCode}) {
  const [state, setState] = useState({load: 'loading', rows: [], files: []});
  const [openStudent, setOpenStudent] = useState(null), [openCell, setOpenCell] = useState(null);
  const latest = useRef(0);
  const fetchRows = useCallback(async () => {
    const request = ++latest.current;
    setState(s => ({...s, load: s.load === 'ready' ? 'refreshing' : 'loading'}));
    let next;
    try {
      const [progress, files] = await Promise.all([
        client.rpc('assignment_station_progress', {p_assignment: assignment.id}),
        client.from('submissions').select('user_id, file_name').eq('assignment_id', assignment.id),
      ]);
      next = progress.error ? {load: 'error', rows: [], files: []} : {load: 'ready', rows: progress.data || [], files: files.data || []};
    } catch { next = {load: 'error', rows: [], files: []}; }
    if (request === latest.current) setState(next);
  }, [client, assignment.id]);
  useEffect(() => { fetchRows(); }, [fetchRows]);
  const topics = assignedTopics(assignment.stations);
  const results = buildResults(state.rows, topics), totals = stationTotals(results, topics);
  const files = new Map(state.files.map(f => [f.user_id, f]));
  if (state.load === 'loading') return <p className="pn-note" role="status" aria-busy="true">Loading progress…</p>;
  if (state.load === 'error') return <div className="pn-card pn-card--plain"><Notice tone="error">Couldn’t load progress. Check your connection.</Notice><button type="button" className="pn-btn pn-btn--ghost" onClick={fetchRows}>Try again</button></div>;
  if (!results.length) return <p className="pn-card pn-card--plain pn-note">No students yet. Share the join code <b>{joinCode}</b>.</p>;
  const complete = results.filter(s => topics.every(t => s.stations[t.id]?.status === 'done')).length;
  const refreshing = state.load === 'refreshing';
  return <section className="pn-sp" aria-busy={refreshing ? 'true' : undefined} aria-label="Station progress">
    <div className="pn-sp-head"><p><b>{complete} of {results.length} complete</b><small>every assigned station done</small></p>
      <button type="button" className="pn-btn pn-btn--ghost pn-btn--small" onClick={fetchRows}>{refreshing ? 'Updating…' : 'Refresh'}</button></div>
    <ul className="pn-rows">{results.map(student => {
      const doneCount = topics.filter(t => student.stations[t.id]?.status === 'done').length, open = openStudent === student.userId;
      return <li key={student.userId} className={`pn-sp-student${open ? ' is-open' : ''}`}>
        <button type="button" className="pn-sp-toggle" aria-expanded={open} onClick={() => { setOpenStudent(open ? null : student.userId); setOpenCell(null); }}>
          <span className="pn-sp-name"><b>{student.name}</b><small>{doneCount} of {topics.length} stations{files.get(student.userId) ? ' · file handed in' : ''}</small></span>
          <span className="pn-sp-meter" aria-hidden="true"><i style={{width: `${percent(doneCount, topics.length)}%`}}/></span><Chevron size={20} className="pn-sp-chev"/></button>
        {open && <ul className="pn-sp-cells">{topics.map(t => { const r = student.stations[t.id], on = openCell === t.id;
          return <li key={t.id}><button type="button" className={`pn-sp-cell is-${r.status}`} aria-expanded={on} aria-label={`${student.name}, ${num(t)} ${t.title}: ${LABEL[r.status]}`} onClick={() => setOpenCell(on ? null : t.id)}>
            <span>{num(t)} · {t.title}</span><em>{r.status === 'progress' ? `${r.detail.inspected}/${r.detail.views} views` : LABEL[r.status]}</em></button>
            {on && <Detail student={student} topic={t} result={r}/>}</li>; })}</ul>}
      </li>; })}</ul>
    <div className="pn-card pn-card--plain pn-totals"><h4>Across the class</h4>
      <ul>{topics.map(t => <li key={t.id}><b>{num(t)} · {t.title}</b><span>Done {totals[t.id].done}/{totals[t.id].total}</span><span>Most missed: {totals[t.id].mostMissed ?? '—'}</span></li>)}</ul></div>
  </section>;
}

/** Files handed in for one assignment, each as a card with its grade form. */
export function Submissions({client, assignment, roster}) {
  const [rows, reload, error] = useRows(() => client.from('submissions').select('*').eq('assignment_id', assignment.id).order('submitted_at'), [client, assignment.id], friendlyError);
  const [message, setMessage] = useState(''), [grading, setGrading] = useState(null);
  async function open(row) {
    const {data, error: e} = await client.storage.from('class-submissions').createSignedUrl(row.file_path, 300, {download: row.file_name});
    if (e) setMessage(friendlyError(e, 'The file could not be opened.')); else window.open(data.signedUrl, '_blank', 'noopener');
  }
  async function grade(event, row) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const {error: e} = await client.rpc('grade_submission', {p_assignment: assignment.id, p_student: row.user_id, p_grade: values.get('grade'), p_feedback: values.get('feedback')});
    setMessage(e ? friendlyError(e) : `Saved feedback for ${roster[row.user_id] || 'student'}.`);
    if (!e) setGrading(null);
    reload();
  }
  if (error) return <Notice tone="error">{error}</Notice>;
  if (!rows) return <p className="pn-note" role="status">Loading submissions…</p>;
  const missing = Object.keys(roster).filter(id => !rows.some(r => r.user_id === id));
  return <section className="pn-subs" aria-label="Submissions">
    <p className="pn-note">{rows.length} of {Object.keys(roster).length} handed in{missing.length ? ` · waiting on ${missing.map(id => roster[id]).join(', ')}` : ''}</p>
    {rows.map(row => { const late = isLate(row.submitted_at, assignment.due_at), editing = grading === row.user_id;
      return <article key={row.user_id} className="pn-card pn-sub">
        <div className="pn-sub-head"><b>{roster[row.user_id] || 'Former student'}</b>{row.graded_at && <span className="pn-pill graded">{row.grade || 'Graded'}</span>}</div>
        <p className="pn-due">{formatDate(row.submitted_at)}{late && <em className="pn-late"> · late</em>}</p>
        <button type="button" className="pn-filebtn" onClick={() => open(row)}><Clip size={20}/><span>{row.file_name}</span></button>
        {row.note && <p className="pn-quote">“{row.note}”</p>}
        {row.feedback && !editing && <p className="pn-feedback"><b>Your feedback</b>{row.feedback}</p>}
        {editing ? <form className="pn-form" onSubmit={event => grade(event, row)}>
          <Field label="Grade"><input name="grade" maxLength={40} defaultValue={row.grade || ''} placeholder="e.g. 18/20"/></Field>
          <Field label="Feedback"><textarea name="feedback" maxLength={2000} rows={3} defaultValue={row.feedback || ''}/></Field>
          <div className="pn-pair"><button className="pn-btn pn-btn--teal">{row.graded_at ? 'Update' : 'Save'}</button><button type="button" className="pn-btn pn-btn--ghost" onClick={() => setGrading(null)}>Cancel</button></div>
        </form> : <button type="button" className="pn-btn pn-btn--ghost" onClick={() => setGrading(row.user_id)}>{row.graded_at ? 'Update grade' : 'Grade this file'}</button>}
      </article>; })}
    <Notice>{message}</Notice>
  </section>;
}

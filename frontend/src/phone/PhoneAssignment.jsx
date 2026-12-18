import {useCallback, useEffect, useRef, useState} from 'react';
import {formatDate, friendlyError} from '../classroom/api.js';
import {assignedTopics, buildResults, stationTotals} from '../classroom/stationResults.js';
import {modules, fieldById} from '../features/transposable-elements/curriculum/modules.js';
import {Check, Chevron, Clip} from './icons.jsx';
import {isLate, percent} from './classModel.js';
import {Field, Notice, useRows} from './ui.jsx';
import {lower, t as tr, tPlain} from '../i18n/index.js';

const num = topic => String(topic.order).padStart(2, '0');
const LABEL = {get done() { return tPlain('phone.assign.done'); }, get progress() { return tPlain('phone.assign.progress'); }, get new() { return tPlain('phone.assign.new'); }};

/** Choose stations for an assignment: grouped by field and module, kept in the order picked. */
export function StationChooser({value, onChange}) {
  const [query, setQuery] = useState('');
  const term = lower(query.trim());
  const byId = new Map(modules.flatMap(m => m.topics.map(t => [t.id, t])));
  const toggle = id => onChange(value.includes(id) ? value.filter(x => x !== id) : [...value, id]);
  return <div className="pn-picker">
    <Field label={tr('class.picker.label')} hint={value.length ? tr('phone.assign.chosen', {n: value.length}) : tr('phone.assign.pickHint')}>
      <input type="search" aria-label={tr('phone.assign.search')} value={query} onChange={e => setQuery(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') e.preventDefault(); }} placeholder={tPlain('class.picker.placeholder')}/>
    </Field>
    {value.length > 0 && <ul className="pn-chosen" aria-label={tr('class.picker.selected')} lang="en">{value.filter(id => byId.has(id)).map(id => { const t = byId.get(id); return <li key={id}>
      <button type="button" className="pn-chosen-chip" aria-label={tPlain('class.picker.remove', {title: `${num(t)} ${t.title}`})} onClick={() => toggle(id)}><span>{num(t)} · {t.title}</span><b aria-hidden="true">×</b></button></li>; })}</ul>}
    {modules.map(module => {
      const shown = module.topics.filter(t => !term || lower(t.title).includes(term));
      if (!shown.length) return null;
      return <fieldset key={module.id} className="pn-picker-group" lang="en"><legend>{fieldById(module.field)?.title} · {module.title}</legend>
        {shown.map(t => { const on = value.includes(t.id); return <label key={t.id} className={`pn-pick${on ? ' is-on' : ''}`}>
          <input type="checkbox" checked={on} onChange={() => toggle(t.id)}/><span className="pn-pick-box" aria-hidden="true">{on && <Check size={16} width={3.4}/>}</span><span>{num(t)} · {t.title}</span></label>; })}
      </fieldset>;
    })}
  </div>;
}

function Detail({student, topic, result}) {
  return <div className="pn-sp-detail" role="region" aria-label={`${student.name}, ${num(topic)} ${topic.title}`}>
    {result.detail.kind === 'lesson'
      ? <><p>{tr('class.dash.inspected', {n: result.detail.inspected, m: result.detail.views})}</p>
        <ul>{result.detail.questions.map(q => <li key={q.key}><b>{q.label}:</b> {q.answer === undefined ? tr('class.dash.notAnswered') : <><span lang="en" dir="auto">{q.answerText}</span> <span className={q.correct ? 'is-right' : 'is-wrong'}>{q.correct ? tr('phone.step.correct') : tr('class.dash.incorrect').replace('✗ ', '')}</span></>}</li>)}</ul></>
      : <p>{result.detail.saved ? tr('class.dash.labSaved') : tr('class.dash.labNotSaved')}</p>}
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
  if (state.load === 'loading') return <p className="pn-note" role="status" aria-busy="true">{tr('class.dash.loading')}</p>;
  if (state.load === 'error') return <div className="pn-card pn-card--plain"><Notice tone="error">{tr('class.dash.error')}</Notice><button type="button" className="pn-btn pn-btn--ghost" onClick={fetchRows}>{tr('btn.tryAgain')}</button></div>;
  if (!results.length) return <p className="pn-card pn-card--plain pn-note">{tr('class.dash.noStudents', {code: <b><bdi dir="ltr">{joinCode}</bdi></b>})}</p>;
  const complete = results.filter(s => topics.every(t => s.stations[t.id]?.status === 'done')).length;
  const refreshing = state.load === 'refreshing';
  return <section className="pn-sp" aria-busy={refreshing ? 'true' : undefined} aria-label={tr('phone.assign.progressAria')}>
    <div className="pn-sp-head"><p><b>{tr('class.dash.complete', {n: complete, m: results.length})}</b><small>{tr('class.dash.everyDone')}</small></p>
      <button type="button" className="pn-btn pn-btn--ghost pn-btn--small" onClick={fetchRows}>{refreshing ? tr('common.updating') : tr('btn.refresh')}</button></div>
    <ul className="pn-rows">{results.map(student => {
      const doneCount = topics.filter(t => student.stations[t.id]?.status === 'done').length, open = openStudent === student.userId;
      return <li key={student.userId} className={`pn-sp-student${open ? ' is-open' : ''}`}>
        <button type="button" className="pn-sp-toggle" aria-expanded={open} onClick={() => { setOpenStudent(open ? null : student.userId); setOpenCell(null); }}>
          <span className="pn-sp-name"><b><bdi>{student.name}</bdi></b><small>{tr('phone.assign.stationsOf', {n: doneCount, m: topics.length})}{files.get(student.userId) ? tr('phone.assign.fileIn') : ''}</small></span>
          <span className="pn-sp-meter" aria-hidden="true"><i style={{width: `${percent(doneCount, topics.length)}%`}}/></span><Chevron size={20} className="pn-sp-chev"/></button>
        {open && <ul className="pn-sp-cells">{topics.map(t => { const r = student.stations[t.id], on = openCell === t.id;
          return <li key={t.id}><button type="button" className={`pn-sp-cell is-${r.status}`} aria-expanded={on} aria-label={`${student.name}, ${num(t)} ${t.title}: ${LABEL[r.status]}`} onClick={() => setOpenCell(on ? null : t.id)}>
            <span lang="en" dir="auto">{num(t)} · {t.title}</span><em>{r.status === 'progress' ? tr('phone.assign.cellViews', {n: r.detail.inspected, m: r.detail.views}) : LABEL[r.status]}</em></button>
            {on && <Detail student={student} topic={t} result={r}/>}</li>; })}</ul>}
      </li>; })}</ul>
    <div className="pn-card pn-card--plain pn-totals"><h4>{tr('phone.assign.across')}</h4>
      <ul>{topics.map(t => <li key={t.id}><b lang="en" dir="auto">{num(t)} · {t.title}</b><span>{tr('phone.assign.doneOf', {n: totals[t.id].done, m: totals[t.id].total})}</span><span>{tr('phone.assign.mostMissed', {item: totals[t.id].mostMissed ?? '—'})}</span></li>)}</ul></div>
  </section>;
}

/** Files handed in for one assignment, each as a card with its grade form. */
export function Submissions({client, assignment, roster}) {
  const [rows, reload, error] = useRows(() => client.from('submissions').select('*').eq('assignment_id', assignment.id).order('submitted_at'), [client, assignment.id], friendlyError);
  const [message, setMessage] = useState(''), [grading, setGrading] = useState(null);
  async function open(row) {
    const {data, error: e} = await client.storage.from('class-submissions').createSignedUrl(row.file_path, 300, {download: row.file_name});
    if (e) setMessage(friendlyError(e, tr('class.file.openFailed'))); else window.open(data.signedUrl, '_blank', 'noopener');
  }
  async function grade(event, row) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const {error: e} = await client.rpc('grade_submission', {p_assignment: assignment.id, p_student: row.user_id, p_grade: values.get('grade'), p_feedback: values.get('feedback')});
    setMessage(e ? friendlyError(e) : tr('class.sub.saved', {name: roster[row.user_id] || tr('class.sub.student')}));
    if (!e) setGrading(null);
    reload();
  }
  if (error) return <Notice tone="error">{error}</Notice>;
  if (!rows) return <p className="pn-note" role="status">{tr('class.sub.loading')}</p>;
  const missing = Object.keys(roster).filter(id => !rows.some(r => r.user_id === id));
  return <section className="pn-subs" aria-label={tr('phone.assign.submissions')}>
    <p className="pn-note">{tr('class.sub.count', {n: rows.length, m: Object.keys(roster).length})}{missing.length ? <> · {tr('class.sub.waiting', {names: missing.map(id => roster[id]).join(tr('common.listSep'))})}</> : ''}</p>
    {rows.map(row => { const late = isLate(row.submitted_at, assignment.due_at), editing = grading === row.user_id;
      return <article key={row.user_id} className="pn-card pn-sub">
        <div className="pn-sub-head"><b><bdi>{roster[row.user_id] || tr('class.sub.former')}</bdi></b>{row.graded_at && <span className="pn-pill graded"><bdi>{row.grade || tr('class.pill.graded')}</bdi></span>}</div>
        <p className="pn-due">{formatDate(row.submitted_at)}{late && <em className="pn-late"> · {tr('class.sub.late')}</em>}</p>
        <button type="button" className="pn-filebtn" onClick={() => open(row)}><Clip size={20}/><span>{row.file_name}</span></button>
        {row.note && <p className="pn-quote" dir="auto">{tr('common.quoted', {text: row.note})}</p>}
        {row.feedback && !editing && <p className="pn-feedback"><b>{tr('phone.assign.yourFeedback')}</b><span dir="auto">{row.feedback}</span></p>}
        {editing ? <form className="pn-form" onSubmit={event => grade(event, row)}>
          <Field label={tr('class.sub.grade')}><input name="grade" maxLength={40} defaultValue={row.grade || ''} placeholder={tPlain('class.sub.gradePlaceholder')} dir="auto"/></Field>
          <Field label={tr('class.sub.feedback')}><textarea dir="auto" name="feedback" maxLength={2000} rows={3} defaultValue={row.feedback || ''}/></Field>
          <div className="pn-pair"><button className="pn-btn pn-btn--teal">{row.graded_at ? tr('btn.update') : tr('btn.save')}</button><button type="button" className="pn-btn pn-btn--ghost" onClick={() => setGrading(null)}>{tr('btn.cancel')}</button></div>
        </form> : <button type="button" className="pn-btn pn-btn--ghost" onClick={() => setGrading(row.user_id)}>{row.graded_at ? tr('btn.updateGrade') : tr('btn.gradeFile')}</button>}
      </article>; })}
    <Notice>{message}</Notice>
  </section>;
}

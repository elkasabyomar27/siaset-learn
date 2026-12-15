import {useCallback, useEffect, useState} from 'react';
import {useNavigate} from 'react-router';
import {friendlyError} from '../classroom/api.js';
import {allQuestions as bank} from '../features/transposable-elements/assessment.js';
import {Check, Down, Pencil, Play, Plus, Trash, Up} from './icons.jsx';
import {AnswerBadge} from './liveParts.jsx';
import {Field, FullSheet, Notice, Sheet, useConfirm} from './ui.jsx';

const blank = () => ({text: '', options: ['', ''], correct: 0, seconds: 20});
// Bank questions that fit the live-quiz limits (2–4 options, short text).
const importable = bank.filter(q => q.options.length >= 2 && q.options.length <= 4 && q.question.length <= 300 && q.options.every(o => o.length <= 120));

function QuizEditor({client, quiz, onDone}) {
  const [title, setTitle] = useState(quiz?.title || ''), [items, setItems] = useState(() => quiz?.questions?.map(q => ({...q, options: [...q.options]})) || [blank()]);
  const [showBank, setShowBank] = useState(false), [message, setMessage] = useState(''), [busy, setBusy] = useState(false);
  const update = (i, patch) => setItems(list => list.map((q, j) => j === i ? {...q, ...patch} : q));
  const setOption = (i, k, value) => update(i, {options: items[i].options.map((o, j) => j === k ? value : o)});
  function removeOption(i, k) {
    const q = items[i];
    update(i, {options: q.options.filter((_, j) => j !== k), correct: q.correct === k ? 0 : q.correct > k ? q.correct - 1 : q.correct});
  }
  async function save(event) {
    event.preventDefault();
    const cleaned = items.map(q => ({text: q.text.trim(), options: q.options.map(o => o.trim()), correct: q.correct, seconds: Number(q.seconds)}));
    const bad = cleaned.findIndex(q => !q.text || q.options.some(o => !o));
    if (bad >= 0) { setMessage(`Question ${bad + 1} needs text in the question and every answer.`); return; }
    setBusy(true);
    const row = {title: title.trim(), questions: cleaned};
    const {error} = quiz ? await client.from('quizzes').update({...row, updated_at: new Date().toISOString()}).eq('id', quiz.id) : await client.from('quizzes').insert(row);
    setBusy(false);
    if (error) setMessage(friendlyError(error)); else onDone();
  }
  const move = (i, d) => setItems(l => { const n = [...l]; [n[i + d], n[i]] = [n[i], n[i + d]]; return n; });
  return <FullSheet title={quiz ? 'Edit quiz' : 'New quiz'} onClose={onDone} footer={<>
    <Notice tone="error">{message}</Notice>
    <button type="submit" form="pn-quiz-form" className="pn-btn pn-btn--teal" disabled={busy}>{busy ? 'Saving…' : 'Save quiz'}</button></>}>
    <form id="pn-quiz-form" className="pn-form" onSubmit={save}>
      <Field label="Quiz title"><input value={title} onChange={e => setTitle(e.target.value)} required maxLength={160} placeholder="e.g. Transposons warm-up"/></Field>
      {items.map((q, i) => <fieldset key={i} className="pn-card pn-qedit">
        <legend>Question {i + 1} of {items.length}</legend>
        <textarea aria-label={`Question ${i + 1} text`} value={q.text} onChange={e => update(i, {text: e.target.value})} maxLength={300} rows={3} placeholder="Type the question"/>
        <div role="radiogroup" aria-label={`Question ${i + 1} correct answer`} className="pn-qopts">{q.options.map((o, k) => <div key={k} className={`pn-qopt pn-qopt--${k}${q.correct === k ? ' is-correct' : ''}`}>
          <AnswerBadge k={k}/>
          <input aria-label={`Question ${i + 1} answer ${k + 1}`} value={o} onChange={e => setOption(i, k, e.target.value)} maxLength={120} placeholder={`Answer ${k + 1}`}/>
          <button type="button" role="radio" aria-checked={q.correct === k} aria-label={`Answer ${k + 1} is correct`} className="pn-qcorrect" onClick={() => update(i, {correct: k})}>{q.correct === k ? <Check size={20} width={3.4}/> : <span aria-hidden="true"/>}</button>
          {q.options.length > 2 && <button type="button" className="pn-iconbtn" aria-label={`Remove answer ${k + 1}`} onClick={() => removeOption(i, k)}><Trash size={20}/></button>}
        </div>)}</div>
        <p className="pn-note">The tick marks the correct answer.</p>
        <div className="pn-qtools">
          {q.options.length < 4 && <button type="button" className="pn-btn pn-btn--ghost pn-btn--small" onClick={() => update(i, {options: [...q.options, '']})}><Plus size={18}/>&nbsp;Answer</button>}
          <label className="pn-time">Time<select value={q.seconds} onChange={e => update(i, {seconds: Number(e.target.value)})}>{[10, 20, 30, 45, 60, 90, 120].map(s => <option key={s} value={s}>{s} s</option>)}</select></label>
          <button type="button" className="pn-iconbtn pn-iconbtn--box" aria-label={`Move question ${i + 1} up`} disabled={i === 0} onClick={() => move(i, -1)}><Up size={20}/></button>
          <button type="button" className="pn-iconbtn pn-iconbtn--box" aria-label={`Move question ${i + 1} down`} disabled={i === items.length - 1} onClick={() => move(i, 1)}><Down size={20}/></button>
          {items.length > 1 && <button type="button" className="pn-btn pn-btn--ghost pn-btn--small pn-danger" onClick={() => setItems(l => l.filter((_, j) => j !== i))}>Delete question</button>}
        </div>
      </fieldset>)}
      <button type="button" className="pn-btn pn-btn--ghost" disabled={items.length >= 50} onClick={() => setItems(l => [...l, blank()])}><Plus size={20}/>&nbsp;Add question</button>
      <button type="button" className="pn-btn pn-btn--ghost" aria-expanded={showBank} onClick={() => setShowBank(true)}>Add from SIASET question bank</button>
    </form>
    {showBank && <Sheet title="Question bank" tall onClose={() => setShowBank(false)}>
      <ul className="pn-bank">{importable.map(q => { const added = items.some(item => item.text === q.question);
        return <li key={q.id}><span>{q.question}</span><button type="button" className="pn-btn pn-btn--ghost pn-btn--small" disabled={added || items.length >= 50}
          onClick={() => setItems(l => [...l.filter(item => item.text || item.options.some(Boolean)), {text: q.question, options: [...q.options], correct: q.correct, seconds: 30}])}>{added ? 'Added' : 'Add'}</button></li>; })}</ul>
    </Sheet>}
  </FullSheet>;
}

/** The live-quizzes tab: each quiz as a card with Host live, Edit and Delete. */
export default function PhoneQuizzes({client}) {
  const navigate = useNavigate(), [confirm, confirmNode] = useConfirm();
  const [quizzes, setQuizzes] = useState(null), [editing, setEditing] = useState(undefined), [message, setMessage] = useState('');
  const load = useCallback(async () => {
    const {data, error} = await client.from('quizzes').select('id, title, questions, updated_at').order('updated_at', {ascending: false});
    if (error) setMessage(friendlyError(error)); else setQuizzes(data);
  }, [client]);
  useEffect(() => { load(); }, [load]);
  async function host(quiz) {
    const {data, error} = await client.rpc('start_quiz_session', {p_quiz: quiz.id});
    if (error) setMessage(friendlyError(error)); else navigate(`/teach/live/${data[0].session_id}`);
  }
  return <>
    <div className="pn-sectionbar"><h2 className="pn-section-title">Your quizzes</h2></div>
    <p className="pn-note">Host a quiz on the classroom screen. Students go to <b>Live quiz</b>, enter the PIN and answer on their phones. Faster correct answers score more.</p>
    <button type="button" className="pn-btn pn-btn--teal" onClick={() => setEditing(null)}><Plus size={20}/>&nbsp;New quiz</button>
    {quizzes?.length === 0 && <p className="pn-card pn-card--plain pn-note">No quizzes yet. Create one or start from the SIASET question bank.</p>}
    <ul className="pn-rows">{quizzes?.map(q => <li key={q.id} className="pn-card pn-quiz">
      <div className="pn-quiz-head"><h3>{q.title}</h3><span className="pn-codechip">{q.questions.length} question{q.questions.length === 1 ? '' : 's'}</span></div>
      <button type="button" className="pn-btn pn-btn--orange" onClick={() => host(q)}><Play size={18}/>&nbsp;Host live</button>
      <div className="pn-pair">
        <button type="button" className="pn-btn pn-btn--ghost pn-btn--small" onClick={() => setEditing(q)}><Pencil size={18}/>&nbsp;Edit</button>
        <button type="button" className="pn-btn pn-btn--ghost pn-btn--small pn-danger" onClick={async () => { if (await confirm({title: `Delete “${q.title}”?`, text: 'The quiz is removed for good.', action: 'Delete quiz'})) { const {error} = await client.from('quizzes').delete().eq('id', q.id); setMessage(error ? friendlyError(error) : 'Quiz deleted.'); load(); } }}><Trash size={18}/>&nbsp;Delete</button>
      </div></li>)}</ul>
    <Notice>{message}</Notice>
    {editing !== undefined && <QuizEditor client={client} quiz={editing} onDone={() => { setEditing(undefined); load(); }}/>}
    {confirmNode}
  </>;
}

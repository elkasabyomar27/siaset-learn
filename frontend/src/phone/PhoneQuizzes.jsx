import {useCallback, useEffect, useState} from 'react';
import {useNavigate} from 'react-router';
import {friendlyError} from '../classroom/api.js';
import {allQuestions as bank} from '../features/transposable-elements/assessment.js';
import {Check, Down, Pencil, Play, Plus, Trash, Up} from './icons.jsx';
import {AnswerBadge} from './liveParts.jsx';
import {Field, FullSheet, Notice, Sheet, useConfirm} from './ui.jsx';
import {t, tPlain} from '../i18n/index.js';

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
    if (bad >= 0) { setMessage(t('quiz.needsText', {n: bad + 1})); return; }
    setBusy(true);
    const row = {title: title.trim(), questions: cleaned};
    const {error} = quiz ? await client.from('quizzes').update({...row, updated_at: new Date().toISOString()}).eq('id', quiz.id) : await client.from('quizzes').insert(row);
    setBusy(false);
    if (error) setMessage(friendlyError(error)); else onDone();
  }
  const move = (i, d) => setItems(l => { const n = [...l]; [n[i + d], n[i]] = [n[i], n[i + d]]; return n; });
  return <FullSheet title={quiz ? t('quiz.edit') : t('quiz.new')} onClose={onDone} footer={<>
    <Notice tone="error">{message}</Notice>
    <button type="submit" form="pn-quiz-form" className="pn-btn pn-btn--teal" disabled={busy}>{busy ? t('common.saving') : t('btn.saveQuiz')}</button></>}>
    <form id="pn-quiz-form" className="pn-form" onSubmit={save}>
      <Field label={t('quiz.title')}><input value={title} onChange={e => setTitle(e.target.value)} required maxLength={160} placeholder={tPlain('quiz.titlePlaceholder')} dir="auto"/></Field>
      {items.map((q, i) => <fieldset key={i} className="pn-card pn-qedit">
        <legend>{t('live.questionOf', {n: i + 1, m: items.length})}</legend>
        <textarea aria-label={tPlain('quiz.questionText', {n: i + 1})} dir="auto" value={q.text} onChange={e => update(i, {text: e.target.value})} maxLength={300} rows={3} placeholder={tPlain('quiz.typeQuestion')}/>
        <div role="radiogroup" aria-label={tPlain('phone.quizzes.correctAria', {n: i + 1})} className="pn-qopts">{q.options.map((o, k) => <div key={k} className={`pn-qopt pn-qopt--${k}${q.correct === k ? ' is-correct' : ''}`}>
          <AnswerBadge k={k}/>
          <input aria-label={`Question ${i + 1} answer ${k + 1}`} value={o} onChange={e => setOption(i, k, e.target.value)} maxLength={120} placeholder={`Answer ${k + 1}`}/>
          <button type="button" role="radio" aria-checked={q.correct === k} aria-label={tPlain('phone.quizzes.isCorrect', {k: k + 1})} className="pn-qcorrect" onClick={() => update(i, {correct: k})}>{q.correct === k ? <Check size={20} width={3.4}/> : <span aria-hidden="true"/>}</button>
          {q.options.length > 2 && <button type="button" className="pn-iconbtn" aria-label={tPlain('quiz.removeAnswer', {k: k + 1})} onClick={() => removeOption(i, k)}><Trash size={20}/></button>}
        </div>)}</div>
        <p className="pn-note">{t('phone.quizzes.tick')}</p>
        <div className="pn-qtools">
          {q.options.length < 4 && <button type="button" className="pn-btn pn-btn--ghost pn-btn--small" onClick={() => update(i, {options: [...q.options, '']})}><Plus size={18}/>&nbsp;{t('btn.answerShort')}</button>}
          <label className="pn-time">{t('quiz.time')}<select value={q.seconds} onChange={e => update(i, {seconds: Number(e.target.value)})}>{[10, 20, 30, 45, 60, 90, 120].map(s => <option key={s} value={s}>{tPlain('quiz.seconds', {n: s})}</option>)}</select></label>
          <button type="button" className="pn-iconbtn pn-iconbtn--box" aria-label={tPlain('phone.quizzes.up', {n: i + 1})} disabled={i === 0} onClick={() => move(i, -1)}><Up size={20}/></button>
          <button type="button" className="pn-iconbtn pn-iconbtn--box" aria-label={tPlain('phone.quizzes.down', {n: i + 1})} disabled={i === items.length - 1} onClick={() => move(i, 1)}><Down size={20}/></button>
          {items.length > 1 && <button type="button" className="pn-btn pn-btn--ghost pn-btn--small pn-danger" onClick={() => setItems(l => l.filter((_, j) => j !== i))}>{t('btn.deleteQuestion')}</button>}
        </div>
      </fieldset>)}
      <button type="button" className="pn-btn pn-btn--ghost" disabled={items.length >= 50} onClick={() => setItems(l => [...l, blank()])}><Plus size={20}/>&nbsp;{t('btn.addQuestion')}</button>
      <button type="button" className="pn-btn pn-btn--ghost" aria-expanded={showBank} onClick={() => setShowBank(true)}>{t('btn.addFromBank')}</button>
    </form>
    {showBank && <Sheet title={t('phone.quizzes.bank')} tall onClose={() => setShowBank(false)}>
      <ul className="pn-bank" lang="en">{importable.map(q => { const added = items.some(item => item.text === q.question);
        return <li key={q.id}><span>{q.question}</span><button type="button" className="pn-btn pn-btn--ghost pn-btn--small" disabled={added || items.length >= 50}
          onClick={() => setItems(l => [...l.filter(item => item.text || item.options.some(Boolean)), {text: q.question, options: [...q.options], correct: q.correct, seconds: 30}])}>{added ? t('quiz.added') : t('btn.add')}</button></li>; })}</ul>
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
    <div className="pn-sectionbar"><h2 className="pn-section-title">{t('quiz.yours')}</h2></div>
    <p className="pn-note">{t('quiz.how', {page: <b>{t('phone.host.liveQuiz')}</b>})}</p>
    <button type="button" className="pn-btn pn-btn--teal" onClick={() => setEditing(null)}><Plus size={20}/>&nbsp;{t('btn.newQuiz')}</button>
    {quizzes?.length === 0 && <p className="pn-card pn-card--plain pn-note">{t('quiz.none')}</p>}
    <ul className="pn-rows">{quizzes?.map(q => <li key={q.id} className="pn-card pn-quiz">
      <div className="pn-quiz-head"><h3 dir="auto">{q.title}</h3><span className="pn-codechip">{t('quiz.count', {count: q.questions.length})}</span></div>
      <button type="button" className="pn-btn pn-btn--orange" onClick={() => host(q)}><Play size={18}/>&nbsp;{t('btn.hostLive')}</button>
      <div className="pn-pair">
        <button type="button" className="pn-btn pn-btn--ghost pn-btn--small" onClick={() => setEditing(q)}><Pencil size={18}/>&nbsp;{t('btn.edit')}</button>
        <button type="button" className="pn-btn pn-btn--ghost pn-btn--small pn-danger" onClick={async () => { if (await confirm({title: tPlain('quiz.deleteConfirm', {title: q.title}), text: t('phone.quizzes.deleteText'), action: t('btn.deleteQuiz')})) { const {error} = await client.from('quizzes').delete().eq('id', q.id); setMessage(error ? friendlyError(error) : t('quiz.deleted')); load(); } }}><Trash size={18}/>&nbsp;{t('btn.delete')}</button>
      </div></li>)}</ul>
    <Notice>{message}</Notice>
    {editing !== undefined && <QuizEditor client={client} quiz={editing} onDone={() => { setEditing(undefined); load(); }}/>}
    {confirmNode}
  </>;
}

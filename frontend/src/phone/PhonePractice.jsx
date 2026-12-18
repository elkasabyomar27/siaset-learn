import {useRef, useState} from 'react';
import {Link, useSearchParams} from 'react-router';
import {modules} from '../features/transposable-elements/curriculum/modules.js';
import {topicHref} from '../features/transposable-elements/curriculum/lessons.js';
import references from '../features/transposable-elements/profiles/references.json';
import {useProgress} from '../features/transposable-elements/useProgress.js';
import {progressRepository} from '../features/transposable-elements/progressRepository.js';
import {scoreAssessment} from '../features/transposable-elements/assessment.js';
import PersistenceStatus from '../features/transposable-elements/PersistenceStatus.jsx';
import {AnswerStep} from './AnswerStep.jsx';
import {Framed, StatsStrip} from './chrome.jsx';
import {Close} from './icons.jsx';
import {t as tr} from '../i18n/index.js';
import {ReviewCard} from './DailyUi.jsx';
import {practiceModule, scorePractice, topicOf, topicTitle, verdictFor} from './practiceModel.js';

/**
 * Practice on a phone: pick a module, answer one question per screen (same tiles, Check and feedback sheet as a lesson check),
 * then read the results. The banks, the scorer and the saved attempt (progressRepository.appendAttempt) are the existing ones.
 */
export default function PhonePractice() {
  const [params, setParams] = useSearchParams();
  const practice = practiceModule(params.get('module'));
  return <PracticeFlow key={practice.module.id} practice={practice} choose={(id, i) => setParams(i === 0 ? {} : {module: id})}/>;
}

function PracticeFlow({practice, choose}) {
  const {module, saved, bank, title} = practice;
  const {attempts} = useProgress();
  const [phase, setPhase] = useState('intro');
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [notice, setNotice] = useState('');
  const [dock, setDock] = useState(null);
  const latest = useRef(answers);
  const record = (id, value) => { latest.current = {...latest.current, [id]: value}; setAnswers(latest.current); };
  const start = () => { latest.current = {}; setAnswers({}); setIndex(0); setNotice(''); setPhase('quiz'); };

  function finish() {
    const final = latest.current, score = scorePractice(practice, final);
    if (score.answered !== score.total) return;
    if (saved) {
      const ok = progressRepository.appendAttempt(final, new Date().toISOString());
      setNotice(ok ? tr('phone.practice.saved') : tr('phone.practice.temp'));
    }
    setPhase('results');
  }

  if (phase === 'quiz') {
    const q = bank[index], last = index === bank.length - 1;
    return <div className="pn-lesson pn-practice">
      <header className="pn-lesson-top">
        <button type="button" className="pn-close" aria-label={tr('phone.practice.close')} onClick={() => setPhase('intro')}><Close size={22} stroke="#526B7C"/></button>
        <div className="pn-bar pn-bar--lesson" role="progressbar" aria-label={tr('phone.practice.progress')} aria-valuenow={index} aria-valuemin={0} aria-valuemax={bank.length}><span style={{width: `${index / bank.length * 100}%`}}/></div>
        <span className="pn-step-count">{index + 1}/{bank.length}</span>
      </header>
      <main className="pn-lesson-main" id="main-content" tabIndex={-1} key={q.id}>
        <AnswerStep dock={dock} chip={tr('phone.practice.chip', {n: index + 1, topic: topicTitle(practice, q.topicId)})} tone={index % 2 ? 'amber' : 'teal'} title={q.question} options={q.options} correctIndex={q.correct} shuffleSeed={q.id}
          savedCorrect={false} lockWrong
          submit={choice => { record(q.id, choice); return {ok: choice === q.correct, xp: 0}; }}
          right={q.explanation} wrong={tr('phone.reviewScreen.correctWas', {answer: q.options[q.correct], explanation: q.explanation})}
          onContinue={() => (last ? finish() : setIndex(index + 1))} continueLabel={last ? tr('btn.seeResults') : tr('btn.continue')}/>
      </main>
      <div className="pn-dock" ref={setDock}/>
    </div>;
  }

  if (phase === 'results') return <Framed><Results practice={practice} answers={answers} notice={notice} again={start} backToIntro={() => setPhase('intro')}/></Framed>;

  const lastAttempt = attempts.at(-1);
  return <Framed><main className="pn-screen">
    <header className="pn-screen-head">
      <div><p className="pn-eyebrow">{tr('phone.complete.practice')}</p><h1 className="pn-title">{title}</h1></div>
      <StatsStrip compact/>
    </header>
    <ReviewCard/>
    <nav aria-label={tr('phone.practice.chooseModule')} className="pn-choices">
      {modules.map((m, i) => <button key={m.id} type="button" className="pn-choice" aria-pressed={m.id === module.id} onClick={() => choose(m.id, i)}><span>{tr('phone.practice.moduleN', {n: i + 1})}</span><b lang="en">{m.title}</b></button>)}
    </nav>
    <section className="pn-card pn-card--plain" aria-label={tr('phone.practice.about')}>
      <p className="pn-body">{saved
        ? tr('phone.practice.aboutSaved', {questions: bank.length, topics: module.topics.length})
        : tr('phone.practice.aboutOther', {questions: bank.length, topics: module.topics.length, module: <span lang="en">{module.title}</span>})}</p>
      {saved && lastAttempt && <p className="pn-note">{tr('phone.practice.latest', {score: <bdi dir="ltr">{scoreAssessment(lastAttempt.answers).correct}/{bank.length}</bdi>, date: <bdi dir="ltr">{lastAttempt.date}</bdi>, n: attempts.length})}</p>}
    </section>
    <div className="pn-persist"><PersistenceStatus/></div>
    <button type="button" className="pn-btn pn-btn--orange" onClick={start}>{tr('btn.startPractice')}</button>
    <p className="pn-note">{tr('phone.practice.oneAtATime')}</p>
  </main></Framed>;
}

function Results({practice, answers, notice, again, backToIntro}) {
  const {module, saved, bank} = practice;
  const score = scorePractice(practice, answers);
  const percent = Math.round(score.correct / score.total * 100);
  return <main className="pn-screen" aria-labelledby="pn-results-title">
    <section className="pn-hero pn-hero--score">
      <p className="pn-hero-eyebrow">{saved ? tr('phone.practice.cumulative') : tr('phone.practice.moduleAssessment', {module: module.title})}</p>
      <h1 id="pn-results-title" className="pn-score" role="status">{tr('phone.practice.score', {score: <bdi dir="ltr">{score.correct}/{score.total}</bdi>})}</h1>
      <p className="pn-hero-line">{tr('phone.practice.percent', {n: percent})}</p>
      <div className="pn-bar" role="progressbar" aria-label={tr('phone.practice.scoreAria')} aria-valuemin={0} aria-valuemax={score.total} aria-valuenow={score.correct}><span style={{width: `${percent}%`}}/></div>
    </section>
    <section aria-labelledby="pn-topics-h"><h2 id="pn-topics-h" className="pn-section-title">{tr('phone.practice.byTopic')}</h2>
      <ul className="pn-rows">{score.topics.map(t => {
        const topic = topicOf(t.topicId), good = t.correct === t.total;
        return <li key={t.topicId} className="pn-row-card"><div><b lang="en" dir="auto">{topicTitle(practice, t.topicId)}</b><small><bdi dir="ltr">{t.correct}/{t.total}</bdi> · {verdictFor(t)}</small></div>
          {!good && topic && <Link className="pn-btn pn-btn--ghost pn-btn--small" to={topicHref(topic)}>{tr('btn.review')}<span className="pn-sr" lang="en"> {topic.title}</span></Link>}</li>;
      })}</ul></section>
    <details className="pn-details"><summary>{tr('phone.practice.reviewAll')}</summary>
      <ol className="pn-review" lang="en" dir="ltr">{bank.map((q, i) => {
        const ok = answers[q.id] === q.correct;
        return <li key={q.id}><p className="pn-review-q"><span className={`pn-dot-mark ${ok ? 'is-right' : 'is-wrong'}`} aria-hidden="true"/>{i + 1}. {q.question}</p>
          <p className="pn-note" role="status" dir="auto">{ok ? tr('phone.practice.correct') : tr('phone.practice.incorrect')} {tr('phone.practice.correctAnswer', {answer: q.options[q.correct]})} {q.explanation}</p>
          <div className="pn-refs">{q.references.map(id => { const r = references.find(item => item.id === id); return r ? <a key={id} href={r.url} target="_blank" rel="noreferrer">{r.citation}</a> : null; })}</div></li>;
      })}</ol></details>
    {notice && <p className="pn-note" role="status">{notice}</p>}
    <div className="pn-actions">
      <button type="button" className="pn-btn pn-btn--orange" onClick={again}>{tr('btn.retryBlank')}</button>
      <Link className="pn-btn pn-btn--ghost" to="/learn/transposable-elements/progress">{tr('btn.viewHistory')}</Link>
      <Link className="pn-btn pn-btn--ghost" to={module.basePath}>{tr('btn.returnCurriculum')}</Link>
      <button type="button" className="pn-link-btn" onClick={backToIntro}>{tr('btn.chooseModule')}</button>
    </div>
    <p className="pn-note">{tr('phone.practice.footer')}</p>
  </main>;
}

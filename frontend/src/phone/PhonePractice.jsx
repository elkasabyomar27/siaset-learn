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
      setNotice(ok ? 'Attempt saved.' : 'Attempt kept temporarily while this page remains loaded, including internal navigation. Reloading or closing can lose it.');
    }
    setPhase('results');
  }

  if (phase === 'quiz') {
    const q = bank[index], last = index === bank.length - 1;
    return <div className="pn-lesson pn-practice">
      <header className="pn-lesson-top">
        <button type="button" className="pn-close" aria-label="Close practice" onClick={() => setPhase('intro')}><Close size={22} stroke="#526B7C"/></button>
        <div className="pn-bar pn-bar--lesson" role="progressbar" aria-label="Practice progress" aria-valuenow={index} aria-valuemin={0} aria-valuemax={bank.length}><span style={{width: `${index / bank.length * 100}%`}}/></div>
        <span className="pn-step-count">{index + 1}/{bank.length}</span>
      </header>
      <main className="pn-lesson-main" id="main-content" tabIndex={-1} key={q.id}>
        <AnswerStep dock={dock} chip={`Question ${index + 1} · ${topicTitle(practice, q.topicId)}`} tone={index % 2 ? 'amber' : 'teal'} title={q.question} options={q.options} correctIndex={q.correct} shuffleSeed={q.id}
          savedCorrect={false} lockWrong
          submit={choice => { record(q.id, choice); return {ok: choice === q.correct, xp: 0}; }}
          right={q.explanation} wrong={`Correct answer: ${q.options[q.correct]}. ${q.explanation}`}
          onContinue={() => (last ? finish() : setIndex(index + 1))} continueLabel={last ? 'See results' : 'Continue'}/>
      </main>
      <div className="pn-dock" ref={setDock}/>
    </div>;
  }

  if (phase === 'results') return <Framed><Results practice={practice} answers={answers} notice={notice} again={start} backToIntro={() => setPhase('intro')}/></Framed>;

  const lastAttempt = attempts.at(-1);
  return <Framed><main className="pn-screen">
    <header className="pn-screen-head">
      <div><p className="pn-eyebrow">Practice</p><h1 className="pn-title">{title}</h1></div>
      <StatsStrip compact/>
    </header>
    <ReviewCard/>
    <nav aria-label="Choose a module" className="pn-choices">
      {modules.map((m, i) => <button key={m.id} type="button" className="pn-choice" aria-pressed={m.id === module.id} onClick={() => choose(m.id, i)}><span>Module {i + 1}</span><b>{m.title}</b></button>)}
    </nav>
    <section className="pn-card pn-card--plain" aria-label="About this assessment">
      <p className="pn-body">{saved
        ? `Local practice, not a formal qualification. ${bank.length} deterministic questions cover all ${module.topics.length} Transposable Elements topics. Each correct answer earns one point; no negative marking. Lesson completion is separate.`
        : `Practice, not a formal qualification. ${bank.length} questions cover all ${module.topics.length} ${module.title} topics. Each correct answer earns one point; no negative marking. Lesson completion is separate, and practice scores for this module are not saved.`}</p>
      {saved && lastAttempt && <p className="pn-note">Latest saved/in-session attempt: {scoreAssessment(lastAttempt.answers).correct}/{bank.length} · {lastAttempt.date}. Attempts: {attempts.length}.</p>}
    </section>
    <div className="pn-persist"><PersistenceStatus/></div>
    <button type="button" className="pn-btn pn-btn--orange" onClick={start}>Start practice</button>
    <p className="pn-note">One question at a time. You see the answer and the reason after each one.</p>
  </main></Framed>;
}

function Results({practice, answers, notice, again, backToIntro}) {
  const {module, saved, bank} = practice;
  const score = scorePractice(practice, answers);
  const percent = Math.round(score.correct / score.total * 100);
  return <main className="pn-screen" aria-labelledby="pn-results-title">
    <section className="pn-hero pn-hero--score">
      <p className="pn-hero-eyebrow">{saved ? 'Cumulative assessment' : `${module.title} assessment`}</p>
      <h1 id="pn-results-title" className="pn-score" role="status">Score: {score.correct}/{score.total}</h1>
      <p className="pn-hero-line">{percent}% correct</p>
      <div className="pn-bar" role="progressbar" aria-label="Score" aria-valuemin={0} aria-valuemax={score.total} aria-valuenow={score.correct}><span style={{width: `${percent}%`}}/></div>
    </section>
    <section aria-labelledby="pn-topics-h"><h2 id="pn-topics-h" className="pn-section-title">By topic</h2>
      <ul className="pn-rows">{score.topics.map(t => {
        const topic = topicOf(t.topicId), good = t.correct === t.total;
        return <li key={t.topicId} className="pn-row-card"><div><b>{topicTitle(practice, t.topicId)}</b><small>{t.correct}/{t.total} · {verdictFor(t)}</small></div>
          {!good && topic && <Link className="pn-btn pn-btn--ghost pn-btn--small" to={topicHref(topic)}>Review<span className="pn-sr"> {topic.title}</span></Link>}</li>;
      })}</ul></section>
    <details className="pn-details"><summary>Review every answer</summary>
      <ol className="pn-review">{bank.map((q, i) => {
        const ok = answers[q.id] === q.correct;
        return <li key={q.id}><p className="pn-review-q"><span className={`pn-dot-mark ${ok ? 'is-right' : 'is-wrong'}`} aria-hidden="true"/>{i + 1}. {q.question}</p>
          <p className="pn-note" role="status">{ok ? 'Correct.' : 'Incorrect.'} Correct answer: {q.options[q.correct]}. {q.explanation}</p>
          <div className="pn-refs">{q.references.map(id => { const r = references.find(item => item.id === id); return r ? <a key={id} href={r.url} target="_blank" rel="noreferrer">{r.citation}</a> : null; })}</div></li>;
      })}</ol></details>
    {notice && <p className="pn-note" role="status">{notice}</p>}
    <div className="pn-actions">
      <button type="button" className="pn-btn pn-btn--orange" onClick={again}>Retry with blank answers</button>
      <Link className="pn-btn pn-btn--ghost" to="/learn/transposable-elements/progress">View assessment history and progress</Link>
      <Link className="pn-btn pn-btn--ghost" to={module.basePath}>Return to the curriculum</Link>
      <button type="button" className="pn-link-btn" onClick={backToIntro}>Choose another module</button>
    </div>
    <p className="pn-note">Practice, not a formal qualification. Prior scores are recomputed from saved answers.</p>
  </main>;
}

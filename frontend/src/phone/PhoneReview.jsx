import {useRef, useState} from 'react';
import {Link, useNavigate} from 'react-router';
import {xpStore} from './xp.js';
import {AnswerStep} from './AnswerStep.jsx';
import {BadgeSheet} from './BadgesUi.jsx';
import {Framed, StatsStrip} from './chrome.jsx';
import {useDailyReview} from './dailyReview.js';
import {HeartPill} from './HeartsUi.jsx';
import {Close, Target} from './icons.jsx';
import {heartsState, reviewLog, useHearts} from './localState.js';
import {reviewDoneRef} from './reviewModel.js';

/**
 * The quick daily review: up to five questions from stations the learner finished, one per screen, one try each.
 * A first-try answer earns practice XP (ref review:<day>:<n>) and a correct answer gives a heart back.
 * It never writes lesson progress.
 */
export default function PhoneReview() {
  const {items, today, status, log} = useDailyReview();
  const navigate = useNavigate();
  const hearts = useHearts();
  const [phase, setPhase] = useState('intro');
  const [questions, setQuestions] = useState(items);
  const [index, setIndex] = useState(0);
  const [dock, setDock] = useState(null);
  const result = useRef({correct: 0, xp: 0, hearts: 0});

  const start = () => { result.current = {correct: 0, xp: 0, hearts: 0}; setQuestions(items); setIndex(0); setPhase('quiz'); };
  const answer = (item, choice) => {
    const ok = choice === item.correct;
    let gained = 0;
    if (ok) {
      result.current.correct += 1;
      gained = xpStore.award('practice_correct', item.ref);
      result.current.xp += gained;
      const credited = log.creditDay === today ? log.credited : [];
      if (hearts.enabled && !credited.includes(item.ref)) {
        heartsState.gain();
        result.current.hearts += 1;
        reviewLog.set(state => ({...state, creditDay: today, credited: [...(state.creditDay === today ? state.credited : []), item.ref]}));
      }
    }
    return {ok, xp: gained};
  };
  const finish = () => {
    // Finishing counts as activity for the streak even when no answer earned XP.
    result.current.xp += xpStore.award('practice_correct', reviewDoneRef(today));
    reviewLog.set(state => ({...state, doneDay: today, correct: result.current.correct, total: questions.length}));
    setPhase('results');
  };

  if (phase === 'quiz') {
    const item = questions[index], last = index === questions.length - 1;
    return <div className="pn-lesson pn-practice">
      <header className="pn-lesson-top">
        <button type="button" className="pn-close" aria-label="Close review" onClick={() => navigate('/learn')}><Close size={22} stroke="#526B7C"/></button>
        <div className="pn-bar pn-bar--lesson" role="progressbar" aria-label="Review progress" aria-valuenow={index} aria-valuemin={0} aria-valuemax={questions.length}><span style={{width: `${index / questions.length * 100}%`}}/></div>
        <HeartPill/>
        <span className="pn-step-count">{index + 1}/{questions.length}</span>
      </header>
      <main className="pn-lesson-main" id="main-content" tabIndex={-1} key={item.id}>
        <AnswerStep dock={dock} chip={`Daily review · ${item.chip}`} tone={item.n % 2 ? 'teal' : 'amber'} title={item.title} options={item.options} correctIndex={item.correct} shuffleSeed={`review:${item.n}:${item.title}`}
          lead={item.lead ? <p className="pn-cloze">{item.lead}</p> : null}
          savedCorrect={false} lockWrong
          submit={choice => answer(item, choice)}
          right={item.explanation} wrong={`Correct answer: ${item.options[item.correct]}. ${item.explanation}`}
          onContinue={() => (last ? finish() : setIndex(index + 1))} continueLabel={last ? 'See results' : 'Continue'}/>
      </main>
      <div className="pn-dock" ref={setDock}/>
    </div>;
  }

  if (phase === 'results') {
    const {correct, xp, hearts: back} = result.current;
    return <Framed><main className="pn-screen" aria-labelledby="pn-review-title">
      <section className="pn-hero pn-hero--score">
        <p className="pn-hero-eyebrow">Daily review</p>
        <h1 id="pn-review-title" className="pn-score" role="status">{correct} of {questions.length} right</h1>
        <p className="pn-hero-line">{xp > 0 ? `+${xp} XP. ` : ''}{back > 0 ? `${back} heart${back === 1 ? '' : 's'} back. ` : ''}Today counts toward your streak.</p>
      </section>
      <StatsStrip/>
      <div className="pn-actions">
        <Link className="pn-btn pn-btn--orange" to="/learn">Back to the path</Link>
        <Link className="pn-btn pn-btn--ghost" to="/practice">Open practice</Link>
      </div>
      <BadgeSheet/>
    </main></Framed>;
  }

  return <Framed><main className="pn-screen">
    <header className="pn-screen-head">
      <div><p className="pn-eyebrow">Practice</p><h1 className="pn-title">Daily review</h1></div>
      <StatsStrip compact/>
    </header>
    <section className="pn-card pn-card--plain" aria-label="About the daily review">
      <span className="pn-num pn-num--icon"><Target size={20}/></span>
      {status === 'ready' && <><p className="pn-body">{items.length} question{items.length === 1 ? '' : 's'} from stations you finished. One try each. A correct answer gives a heart back and counts toward your streak. It never changes your saved progress.</p></>}
      {status === 'done' && <p className="pn-body">You finished today’s review: {log.correct} of {log.total} right. A new set is ready tomorrow.</p>}
      {status === 'locked' && <p className="pn-body">Finish a station to unlock review.</p>}
    </section>
    {status === 'ready' ? <button type="button" className="pn-btn pn-btn--orange" onClick={start}>Start review</button> : <Link className="pn-btn pn-btn--teal" to="/learn">Back to the path</Link>}
  </main></Framed>;
}

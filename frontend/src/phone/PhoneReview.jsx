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
import {t} from '../i18n/index.js';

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
        <button type="button" className="pn-close" aria-label={t('phone.reviewScreen.close')} onClick={() => navigate('/learn')}><Close size={22} stroke="#526B7C"/></button>
        <div className="pn-bar pn-bar--lesson" role="progressbar" aria-label={t('phone.reviewScreen.progress')} aria-valuenow={index} aria-valuemin={0} aria-valuemax={questions.length}><span style={{width: `${index / questions.length * 100}%`}}/></div>
        <HeartPill/>
        <span className="pn-step-count">{index + 1}/{questions.length}</span>
      </header>
      <main className="pn-lesson-main" id="main-content" tabIndex={-1} key={item.id}>
        <AnswerStep dock={dock} chip={t('phone.reviewScreen.chip', {chip: item.chip})} tone={item.n % 2 ? 'teal' : 'amber'} title={item.title} options={item.options} correctIndex={item.correct} shuffleSeed={`review:${item.n}:${item.title}`}
          lead={item.lead ? <p className="pn-cloze">{item.lead}</p> : null}
          savedCorrect={false} lockWrong
          submit={choice => answer(item, choice)}
          right={item.explanation} wrong={t('phone.reviewScreen.correctWas', {answer: item.options[item.correct], explanation: item.explanation})}
          onContinue={() => (last ? finish() : setIndex(index + 1))} continueLabel={last ? t('btn.seeResults') : t('btn.continue')}/>
      </main>
      <div className="pn-dock" ref={setDock}/>
    </div>;
  }

  if (phase === 'results') {
    const {correct, xp, hearts: back} = result.current;
    return <Framed><main className="pn-screen" aria-labelledby="pn-review-title">
      <section className="pn-hero pn-hero--score">
        <p className="pn-hero-eyebrow">{t('phone.review.title')}</p>
        <h1 id="pn-review-title" className="pn-score" role="status">{t('phone.reviewScreen.score', {correct, total: questions.length})}</h1>
        <p className="pn-hero-line">{xp > 0 ? <bdi dir="ltr">{t('phone.reviewScreen.xp', {n: xp})}</bdi> : ''}{back > 0 ? t('phone.reviewScreen.heartsBack', {count: back}) : ''}{t('phone.reviewScreen.counts')}</p>
      </section>
      <StatsStrip/>
      <div className="pn-actions">
        <Link className="pn-btn pn-btn--orange" to="/learn">{t('btn.backToPath')}</Link>
        <Link className="pn-btn pn-btn--ghost" to="/practice">{t('btn.openPractice')}</Link>
      </div>
      <BadgeSheet/>
    </main></Framed>;
  }

  return <Framed><main className="pn-screen">
    <header className="pn-screen-head">
      <div><p className="pn-eyebrow">{t('phone.complete.practice')}</p><h1 className="pn-title">{t('phone.review.title')}</h1></div>
      <StatsStrip compact/>
    </header>
    <section className="pn-card pn-card--plain" aria-label={t('phone.reviewScreen.about')}>
      <span className="pn-num pn-num--icon"><Target size={20}/></span>
      {status === 'ready' && <><p className="pn-body">{t('phone.reviewScreen.ready', {count: items.length})}</p></>}
      {status === 'done' && <p className="pn-body">{t('phone.reviewScreen.done', {correct: log.correct, total: log.total})}</p>}
      {status === 'locked' && <p className="pn-body">{t('phone.reviewScreen.locked')}</p>}
    </section>
    {status === 'ready' ? <button type="button" className="pn-btn pn-btn--orange" onClick={start}>{t('btn.startReview')}</button> : <Link className="pn-btn pn-btn--teal" to="/learn">{t('btn.backToPath')}</Link>}
  </main></Framed>;
}

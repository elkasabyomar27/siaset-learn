import {Fragment, lazy, Suspense, useEffect, useMemo, useRef, useState} from 'react';
import {Link, Navigate, useLocation, useNavigate, useParams, useSearchParams} from 'react-router';
import {allTopics, moduleForTopic, positionInModule} from '../features/transposable-elements/curriculum/modules.js';
import {lessonById} from '../features/transposable-elements/curriculum/lessons.js';
import {challengeFor, activityFor} from '../features/transposable-elements/curriculum/stations.js';
import {experimentFromParams} from '../features/transposable-elements/experimentRouting.js';
import {isCorrect} from '../features/transposable-elements/lessonProgress.js';
import {topicCompleted} from '../features/transposable-elements/learnerRecords.js';
import {progressRepository} from '../features/transposable-elements/progressRepository.js';
import {useProgress} from '../features/transposable-elements/useProgress.js';
import {furthestStep, gatePassed, isExplorerLesson, outcomeChoices, stepFromHash, stepHash, stepsForTopic} from './steps.js';
import {clozeItems, matchOptions, orderItem} from './practice.js';
import {xpStore} from './xp.js';
import {heartsState, useHearts} from './localState.js';
import {HeartPill, OutOfHearts} from './HeartsUi.jsx';
import {AnswerStep, StepShell} from './AnswerStep.jsx';
import OrderStep from './OrderStep.jsx';
import {playSound} from './sound.js';
import StationComplete from './StationComplete.jsx';
import PhoneStation from './PhoneStation.jsx';
import {Close} from './icons.jsx';
import {t, tPlain, uiLang} from '../i18n/index.js';

const ActivityHost = lazy(() => import('./ActivityHost.jsx'));

/** One visit to a station. `misses` counts every wrong answer (check, match, predict, practice); `todayAtOpen` is the day's XP before it started. */
const newSession = () => ({xp: 0, wrong: 0, misses: 0, answered: 0, questions: {}, practice: {}, todayAtOpen: xpStore.getSnapshot().today});
const HEART_STEPS = ['question', 'variant', 'terms', 'order'];

const escapeRegExp = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** A view's annotations in order. Colour only helps reading: terminal ends, genes and host DNA are told apart by their own labels. */
const blockKind = text => /TSD|host/i.test(text) ? 'is-host' : /\bend\b|TIR|IS\d|terminal/i.test(text) ? 'is-ends' : /transposase|gene|encod/i.test(text) ? 'is-gene' : '';
function BlockMap({title, blocks}) {
  return <figure className="pn-map" aria-label={`${title}: ${blocks.join(', ')}`} lang="en" dir="ltr">
    <ol>{blocks.map((block, i) => <li key={`${i}-${block}`} className={blockKind(block)}>{block}</li>)}</ol>
    <figcaption {...uiLang()}>{t('phone.lesson.schematic')}</figcaption>
  </figure>;
}

/** The one read-only screen: the goal, what you will be able to do, and the key idea. A tapped term lights up where it appears in the passage. */
function IntroStep({topic, lesson, chip}) {
  const [term, setTerm] = useState(null);
  const challenge = challengeFor(topic.id), place = positionInModule(topic.id);
  const objectives = lesson?.objectives ?? topic.learningObjectives;
  const text = lesson.concept;
  const present = lesson.terms.map(item => text.toLowerCase().includes(item.toLowerCase()));
  const pieces = term ? text.split(new RegExp(`(${escapeRegExp(term)})`, 'ig')) : [text];
  return <StepShell chip={chip} title={challenge ?? topic.title} contentLang="en">
    <p className="pn-lede">{place ? t('phone.lesson.stationOf', {n: place.index, m: place.total, module: <span lang="en">{place.module.title}</span>}) : <span lang="en">{topic.title}</span>}</p>
    <div className="pn-card">
      <p className="pn-card-title">{t('phone.lesson.ableTo')}</p>
      <ul className="pn-goals" lang="en" dir="auto">{objectives.map(item => <li key={item}><span className="pn-goal-mark" aria-hidden="true"/>{item}</li>)}</ul>
    </div>
    <div className="pn-keyidea">
      <p className="pn-label">{t('phone.lesson.keyIdea')}</p>
      <p className="pn-body" lang="en" dir="auto">{pieces.map((piece, i) => term && piece.toLowerCase() === term.toLowerCase() ? <mark key={i}>{piece}</mark> : <Fragment key={i}>{piece}</Fragment>)}</p>
      <div>
        <p className="pn-label">{present.some(Boolean) ? t('phone.lesson.tapTerm') : t('phone.lesson.terms')}</p>
        <div className="pn-terms" lang="en">
          {lesson.terms.map((item, i) => present[i]
            ? <button key={item} type="button" className="pn-term" aria-pressed={term === item} onClick={() => setTerm(term === item ? null : item)}>{item}</button>
            : <span key={item} className="pn-term pn-term--plain">{item}</span>)}
        </div>
      </div>
    </div>
  </StepShell>;
}

/** Lab stations keep the plain goal screen. */
function GoalStep({topic, chip}) {
  const challenge = challengeFor(topic.id), place = positionInModule(topic.id);
  return <StepShell chip={chip} title={challenge ?? topic.title} contentLang="en">
    <p className="pn-lede">{place ? t('phone.lesson.stationOf', {n: place.index, m: place.total, module: <span lang="en">{place.module.title}</span>}) : <span lang="en">{topic.title}</span>}</p>
    <div className="pn-card">
      <p className="pn-card-title">{t('phone.lesson.ableTo')}</p>
      <ul className="pn-goals" lang="en" dir="auto">{topic.learningObjectives.map(text => <li key={text}><span className="pn-goal-mark" aria-hidden="true"/>{text}</li>)}</ul>
    </div>
  </StepShell>;
}

function ActivityStep({topic, lesson, done}) {
  const lab = topic.learning?.kind === 'laboratory';
  const activity = activityFor(topic.id);
  return <PhoneStation title={lab ? topic.title : (challengeFor(topic.id) ?? topic.title)} chip={lab || !activity ? tPlain('phone.lesson.handsOnLab') : tPlain('phone.lesson.handsOn', {activity})} activity={lab ? 'lab' : lesson?.id}>
    {lab && !done && <p className="pn-station-note">{t('phone.lesson.finishLab')}</p>}
    <Suspense fallback={<p className="pn-station-note" role="status">{t('common.settingUp')}</p>}><ActivityHost lessonId={lesson?.id} laboratory={lab}/></Suspense>
  </PhoneStation>;
}

function Player({topic}) {
  const {pathname, search, hash} = useLocation();
  const navigate = useNavigate();
  const {progress, labs} = useProgress();
  const lesson = topic.lessonId ? lessonById(topic.lessonId) : null;
  const steps = useMemo(() => stepsForTopic(topic), [topic]);
  const module = moduleForTopic(topic.id);
  const record = lesson ? progress[lesson.id] : undefined;
  const context = {lesson, record, labs, topic};
  const complete = topicCompleted(topic, progress, labs);
  const completeAtOpen = useRef(complete);
  const session = useRef(null);
  session.current ??= newSession();
  const hearts = useHearts();
  const [, bump] = useState(0);
  const [dock, setDock] = useState(null);
  // A wrong answer in a lesson costs a heart, except when reviewing a station that was already finished (or with hearts off).
  const miss = () => { session.current.misses += 1; if (!completeAtOpen.current) { if (heartsState.get().enabled) playSound('heart', 0.45); heartsState.lose(); } };

  // XP for finishing the station, once, and only when it happened during this visit.
  useEffect(() => {
    if (!complete || completeAtOpen.current) return;
    const kind = lesson ? 'lesson_complete' : 'lab_complete';
    const gained = xpStore.award(kind, lesson ? lesson.id : topic.learning.experiment);
    if (gained) { session.current.xp += gained; bump(n => n + 1); }
  }, [complete, lesson, topic]);

  const furthest = furthestStep(steps, context);
  const wantsComplete = hash === '#complete';
  const showComplete = wantsComplete && complete;
  const index = Math.min(stepFromHash(steps, hash), furthest);
  const step = steps[wantsComplete && !complete ? furthest : index];
  const at = showComplete ? steps.length : steps.indexOf(step) + 1;
  const go = i => navigate({pathname, search, hash: stepHash(steps, i)});
  const finish = () => navigate({pathname, search, hash: '#complete'});
  const advance = () => (steps.indexOf(step) >= steps.length - 1 ? (complete ? finish() : null) : go(steps.indexOf(step) + 1));
  const last = steps.indexOf(step) === steps.length - 1;

  const recordAnswer = (kind, choice) => {
    progressRepository.recordLesson(lesson.id, kind, choice);
    const ok = isCorrect(lesson[kind], choice), s = session.current;
    const tracker = (s.questions[kind] ??= {tries: 0, right: false});
    tracker.tries += 1;
    if (!ok) { s.wrong += 1; miss(); return {ok, xp: 0}; }
    if (tracker.right) return {ok, xp: 0};
    tracker.right = true;
    s.answered += 1;
    const gained = xpStore.award(tracker.tries === 1 ? 'check_first_try' : 'check_correct', `${lesson.id}:${kind}`);
    s.xp += gained;
    return {ok, xp: gained};
  };

  // Practice leaves no progress record. XP goes only to a first-try answer, once per ref (the store ignores a repeat).
  const recordPractice = (ref, ok) => {
    const tracker = (session.current.practice[ref] ??= {tries: 0, right: false, first: false});
    tracker.tries += 1;
    if (!ok) { miss(); return {ok, xp: 0}; }
    if (tracker.right) return {ok, xp: 0};
    tracker.right = true;
    tracker.first = tracker.tries === 1;
    const gained = tracker.first ? xpStore.award('practice_correct', ref) : 0;
    session.current.xp += gained;
    return {ok, xp: gained};
  };

  if (showComplete) return <StationComplete topic={topic} module={module} session={session.current} lesson={lesson} fresh={!completeAtOpen.current} onReset={lesson ? () => { progressRepository.resetLesson(lesson.id); session.current = newSession(); navigate({pathname, search, hash: ''}, {replace: true}); } : undefined}/>;

  const chip = step.chip;
  const continueLabel = last ? t('btn.finish') : t('btn.continue');
  let body;
  switch (step.type) {
    case 'intro': body = <IntroStep topic={topic} lesson={lesson} chip={chip}/>; break;
    case 'goal': body = <GoalStep topic={topic} chip={chip}/>; break;
    case 'terms': {
      const item = clozeItems(lesson)[step.index];
      body = <AnswerStep key={step.id} dock={dock} chip={chip} title={t('phone.lesson.whichTerm')} options={item.options} correctIndex={item.correctIndex}
        lead={<p className="pn-cloze">{item.blanked}</p>}
        savedCorrect={!!session.current.practice[step.ref]?.right}
        submit={choice => recordPractice(step.ref, choice === item.correctIndex)}
        right={t('phone.lesson.fullSentence', {sentence: item.sentence})} wrong={t('phone.lesson.notThatTerm')}
        onContinue={advance} continueLabel={continueLabel}/>;
      break;
    }
    case 'variant': {
      const variant = lesson.variants[step.index];
      const savedView = !!record?.inspected?.includes(step.index);
      if (!isExplorerLesson(lesson)) {
        // Match the view: the right explanation records the view the way the old Inspect step did.
        const {options, correctIndex} = matchOptions(lesson, step.index);
        body = <AnswerStep key={step.id} dock={dock} chip={chip} title={variant.label} options={options} correctIndex={correctIndex}
          diagram={<BlockMap title={variant.label} blocks={variant.blocks}/>}
          lead={<p className="pn-body" {...uiLang()}><b>{t('phone.lesson.whichExplanation')}</b> <span className="pn-count">{t('phone.lesson.viewOf', {n: step.position, m: step.of})}</span></p>}
          savedCorrect={savedView}
          submit={choice => {
            const ok = choice === correctIndex;
            if (!ok) miss();
            if (ok && !progressRepository.getSnapshot().progress[lesson.id]?.inspected?.includes(step.index)) progressRepository.recordLesson(lesson.id, 'inspect', step.index);
            return {ok, xp: 0};
          }}
          right={t('phone.lesson.fits', {label: variant.label})} wrong={t('phone.lesson.otherView')}
          onContinue={advance} continueLabel={continueLabel}/>;
        break;
      }
      const options = outcomeChoices(lesson), correctIndex = options.indexOf(variant.outcome);
      body = <AnswerStep key={step.id} dock={dock} chip={chip} title={variant.label} options={options} correctIndex={correctIndex}
        diagram={<BlockMap title={variant.label} blocks={variant.blocks}/>}
        lead={<p className="pn-body" {...uiLang()}><b>{t('phone.lesson.predict')}</b> <span className="pn-count">{t('phone.lesson.viewOf', {n: step.position, m: step.of})}</span></p>}
        savedCorrect={savedView}
        submit={choice => { const ok = options[choice] === variant.outcome; if (!ok) miss(); if (ok) progressRepository.recordLesson(lesson.id, 'inspect', step.index); return {ok, xp: 0}; }}
        right={t('phone.lesson.supported', {outcome: variant.outcome, explanation: variant.explanation})} wrong={t('phone.lesson.lookAgain')}
        onContinue={advance} continueLabel={continueLabel}/>;
      break;
    }
    case 'activity': body = <ActivityStep topic={topic} lesson={lesson} done={complete}/>; break;
    case 'question': {
      const question = lesson[step.kind];
      body = <AnswerStep key={step.id} dock={dock} chip={chip} tone={step.kind === 'exercise' ? 'teal' : 'amber'} title={question.question} options={question.options} correctIndex={question.correct} shuffleSeed={`${lesson.id}:${step.kind}`}
        savedCorrect={isCorrect(question, record?.[step.kind])}
        submit={choice => recordAnswer(step.kind, choice)}
        right={question.explanation} wrong={t('phone.lesson.hint', {text: question.explanation})}
        onContinue={advance} continueLabel={continueLabel}/>;
      break;
    }
    case 'order': {
      const item = orderItem(lesson);
      body = <OrderStep key={step.id} dock={dock} chip={chip} item={item} savedCorrect={!!session.current.practice[step.ref]?.right}
        submit={ok => recordPractice(step.ref, ok)} onContinue={advance} continueLabel={continueLabel}/>;
      break;
    }
    default: body = null;
  }
  const ownsFooter = ['question', 'variant', 'terms', 'order'].includes(step.type);
  const canContinue = gatePassed(step, context);
  const station = step.type === 'activity';
  // Out of hearts: the steps that ask for an answer wait, unless that answer is already saved. Reading and finished stations stay open.
  const answered = step.type === 'terms' || step.type === 'order' ? !!session.current.practice[step.ref]?.right : canContinue;
  const blocked = hearts.blocked && !completeAtOpen.current && HEART_STEPS.includes(step.type) && !answered;
  return <div className={`pn-lesson${station ? ' pn-lesson--station' : ''}`}>
    <header className="pn-lesson-top">
      <Link to={module.basePath} className="pn-close" aria-label={t('phone.lesson.close')}><Close size={22} stroke="#526B7C"/></Link>
      <div className="pn-bar pn-bar--lesson" role="progressbar" aria-label={t('phone.lesson.progress')} aria-valuenow={at} aria-valuemin={0} aria-valuemax={steps.length}><span style={{width: `${at / steps.length * 100}%`}}/></div>
      <HeartPill/>
      <bdi className="pn-step-count" dir="ltr">{at}/{steps.length}</bdi>
    </header>
    <main className="pn-lesson-main" id="main-content" tabIndex={-1} key={step.id}>{body}</main>
    {blocked && <OutOfHearts backTo={module.basePath}/>}
    <div className="pn-dock" ref={setDock}>{!ownsFooter && <footer className="pn-footer"><button type="button" className="pn-btn pn-btn--teal" disabled={!canContinue} onClick={advance}>{continueLabel}</button></footer>}</div>
  </div>;
}

/** Route element for /learn/<module>/<station> and /lab/transposable-elements on phones. */
export default function PhoneLesson({moduleId}) {
  const {topicId} = useParams();
  const [params] = useSearchParams();
  const topic = moduleId
    ? allTopics.find(item => item.id === topicId && moduleForTopic(item.id)?.id === moduleId)
    : allTopics.find(item => item.learning?.experiment === experimentFromParams(params));
  if (!topic) return <main className="pn-note-page"><h1 className="pn-h1">{t('phone.lesson.notFound')}</h1><p className="pn-body">{t('phone.lesson.notOnPath')}</p><Link className="pn-btn pn-btn--teal" to="/learn">{t('btn.backToPath')}</Link></main>;
  if (moduleId && topic.learning?.kind === 'laboratory') return <Navigate replace to={`/lab/transposable-elements?experiment=${topic.learning.experiment}`}/>;
  return <Player key={topic.id} topic={topic}/>;
}

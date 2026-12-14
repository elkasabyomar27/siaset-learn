import {Fragment, lazy, Suspense, useEffect, useMemo, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {Link, Navigate, useLocation, useNavigate, useParams, useSearchParams} from 'react-router';
import PersistenceStatus from '../features/transposable-elements/PersistenceStatus.jsx';
import LessonReset from '../features/transposable-elements/components/LessonReset.jsx';
import references from '../features/transposable-elements/profiles/references.json';
import {allTopics, moduleForTopic, positionInModule} from '../features/transposable-elements/curriculum/modules.js';
import {lessonById} from '../features/transposable-elements/curriculum/lessons.js';
import {challengeFor, activityFor} from '../features/transposable-elements/curriculum/stations.js';
import {experimentFromParams} from '../features/transposable-elements/experimentRouting.js';
import {isCorrect} from '../features/transposable-elements/lessonProgress.js';
import {topicCompleted} from '../features/transposable-elements/learnerRecords.js';
import {progressRepository} from '../features/transposable-elements/progressRepository.js';
import {useProgress} from '../features/transposable-elements/useProgress.js';
import {furthestStep, gatePassed, isExplorerLesson, outcomeChoices, stepFromHash, stepHash, stepsForTopic} from './steps.js';
import {xpStore} from './xp.js';
import {hapticCorrect, hapticWrong} from './haptics.js';
import FeedbackSheet from './FeedbackSheet.jsx';
import StationComplete from './StationComplete.jsx';
import PhoneStation from './PhoneStation.jsx';
import {Close} from './icons.jsx';

const ActivityHost = lazy(() => import('./ActivityHost.jsx'));

const escapeRegExp = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** A view's annotations in order. Colour only helps reading: terminal ends, genes and host DNA are told apart by their own labels. */
const blockKind = text => /TSD|host/i.test(text) ? 'is-host' : /\bend\b|TIR|IS\d|terminal/i.test(text) ? 'is-ends' : /transposase|gene|encod/i.test(text) ? 'is-gene' : '';
function BlockMap({title, blocks}) {
  return <figure className="pn-map" aria-label={`${title}: ${blocks.join(', ')}`}>
    <ol>{blocks.map((block, i) => <li key={`${i}-${block}`} className={blockKind(block)}>{block}</li>)}</ol>
    <figcaption>Schematic, not to scale.</figcaption>
  </figure>;
}

function StepShell({chip, tone = 'teal', title, children}) {
  const heading = useRef(null);
  useEffect(() => { heading.current?.focus({preventScroll: true}); window.scrollTo({top: 0, behavior: 'instant'}); }, []);
  return <div className="pn-step">
    <span className={`pn-chip-label pn-chip-label--${tone}`}>{chip}</span>
    <h1 className="pn-h1" ref={heading} tabIndex={-1}>{title}</h1>
    {children}
  </div>;
}

function GoalStep({topic, lesson, chip}) {
  const challenge = challengeFor(topic.id), place = positionInModule(topic.id);
  const objectives = lesson?.objectives ?? topic.learningObjectives;
  return <StepShell chip={chip} title={challenge ?? topic.title}>
    <p className="pn-lede">{place ? `Station ${place.index} of ${place.total} · ${place.module.title}` : topic.title}</p>
    <div className="pn-card">
      <p className="pn-card-title">You will be able to</p>
      <ul className="pn-goals">{objectives.map(text => <li key={text}><span className="pn-goal-mark" aria-hidden="true"/>{text}</li>)}</ul>
    </div>
  </StepShell>;
}

/** A tapped term lights up where it appears in the passage. The lessons carry no separate definitions, so none are shown. */
function IdeaStep({topic, lesson, chip}) {
  const [term, setTerm] = useState(null);
  const text = lesson.concept;
  const present = lesson.terms.map(item => text.toLowerCase().includes(item.toLowerCase()));
  const pieces = term ? text.split(new RegExp(`(${escapeRegExp(term)})`, 'ig')) : [text];
  return <StepShell chip={chip} title={topic.title}>
    <p className="pn-body">{pieces.map((piece, i) => term && piece.toLowerCase() === term.toLowerCase() ? <mark key={i}>{piece}</mark> : <Fragment key={i}>{piece}</Fragment>)}</p>
    <div>
      <p className="pn-label">{present.some(Boolean) ? 'Tap a term to find it in the text' : 'Terms in this station'}</p>
      <div className="pn-terms">
        {lesson.terms.map((item, i) => present[i]
          ? <button key={item} type="button" className="pn-term" aria-pressed={term === item} onClick={() => setTerm(term === item ? null : item)}>{item}</button>
          : <span key={item} className="pn-term pn-term--plain">{item}</span>)}
      </div>
    </div>
  </StepShell>;
}

function InspectStep({lesson, step, chip, lessonId}) {
  const variant = lesson.variants[step.index];
  useEffect(() => {
    // Looking at a view is what the desktop's view buttons record.
    if (!progressRepository.getSnapshot().progress[lessonId]?.inspected?.includes(step.index)) progressRepository.recordLesson(lessonId, 'inspect', step.index);
  }, [lessonId, step.index]);
  return <StepShell chip={chip} title={variant.label}>
    <BlockMap title={variant.label} blocks={variant.blocks}/>
    <p className="pn-body">{variant.explanation}</p>
    <p className="pn-count">View {step.position} of {step.of}</p>
  </StepShell>;
}

/**
 * Pick, press Check, read the verdict. Used for the lesson questions and for the explorer
 * lessons' predictions. `submit(choice)` records through the existing progress calls and answers {ok, xp}.
 */
function AnswerStep({dock, chip, tone, title, lead, diagram, options, correctIndex, savedCorrect, submit, right: rightCopy, wrong: wrongCopy, onContinue, continueLabel}) {
  const [selected, setSelected] = useState(savedCorrect ? correctIndex : null);
  const [phase, setPhase] = useState(savedCorrect ? 'right' : 'choose');
  const [tries, setTries] = useState(0);
  const [xp, setXp] = useState(0);
  const already = savedCorrect && tries === 0;
  function check() {
    if (selected === null) return;
    const result = submit(selected);
    setTries(tries + 1);
    setXp(result.xp);
    setPhase(result.ok ? 'right' : 'wrong');
    if (result.ok) hapticCorrect(); else hapticWrong();
  }
  const verdict = i => phase === 'choose' ? (selected === i ? 'is-selected' : '') : i === selected ? (phase === 'right' ? 'is-right' : 'is-wrong') : '';
  const locked = phase !== 'choose';
  return <>
    <StepShell chip={chip} tone={tone} title={title}>
      {lead}
      {diagram}
      <div role="group" aria-label="Answers" className="pn-answers">
        {options.map((option, i) => <button key={option} type="button" aria-pressed={selected === i} disabled={locked} className={`pn-answer ${verdict(i)}`} onClick={() => setSelected(i)}>
          <span>{option}</span>
          {phase !== 'choose' && i === selected && <Mark right={phase === 'right'}/>}
        </button>)}
      </div>
    </StepShell>
    {dock && createPortal(phase === 'choose'
      ? <footer className="pn-footer"><button type="button" className="pn-btn pn-btn--teal" disabled={selected === null} onClick={check}>Check</button></footer>
      : <FeedbackSheet right={phase === 'right'} xp={phase === 'right' ? xp : 0}
          title={phase === 'right' ? (already ? 'You answered this correctly' : tries === 1 ? 'Right on the first try' : 'Correct') : 'Not quite'}
          text={phase === 'right' ? rightCopy : wrongCopy}
          actionLabel={phase === 'right' ? continueLabel : 'Try again'}
          onAction={phase === 'right' ? onContinue : () => { setSelected(null); setPhase('choose'); }}/>, dock)}
  </>;
}

function Mark({right}) {
  return right
    ? <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>
    : <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>;
}

function ActivityStep({topic, lesson, done}) {
  const lab = topic.learning?.kind === 'laboratory';
  const activity = activityFor(topic.id);
  return <PhoneStation title={lab ? topic.title : (challengeFor(topic.id) ?? topic.title)} chip={lab || !activity ? 'Hands-on lab' : `Hands-on: ${activity}`}>
    {lab && !done && <p className="pn-station-note">Finish the lab and press Save to unlock the next step.</p>}
    <Suspense fallback={<p className="pn-station-note" role="status">Setting up the bench…</p>}><ActivityHost lessonId={lesson?.id} laboratory={lab}/></Suspense>
  </PhoneStation>;
}

function MoreStep({topic, lesson, chip, onReset}) {
  const list = lesson.references.map(id => references.find(item => item.id === id)).filter(Boolean);
  return <StepShell chip={chip} title="Limits and sources">
    <p className="pn-body">{lesson.limitations}</p>
    <div className="pn-card">
      <p className="pn-card-title">Reading these models</p>
      <ul className="pn-notes">
        <li>Diagrams are ordered teaching annotations: layout and spacing are schematic, not sequence, scale or molecular motion.</li>
        <li>Progress records your current answers. It is not an instructor-certified assessment.</li>
      </ul>
    </div>
    {list.length > 0 && <div className="pn-refs">{list.map(item => <a key={item.id} href={item.url} target="_blank" rel="noreferrer">{item.citation}<small>{item.verification}</small></a>)}</div>}
    {lesson.id === 'dna-diversity' && <div className="pn-links"><Link className="pn-btn pn-btn--ghost" to="/lab/transposable-elements?experiment=tn5">Launch Tn5</Link><Link className="pn-btn pn-btn--ghost" to="/lab/transposable-elements?experiment=tn3">Launch Tn3</Link></div>}
    <div className="pn-persist"><PersistenceStatus/></div>
    <LessonReset key={lesson.id} title={topic.title} onReset={onReset}/>
  </StepShell>;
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
  const session = useRef({xp: 0, wrong: 0, answered: 0, questions: {}});
  const [, bump] = useState(0);
  const [dock, setDock] = useState(null);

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
    if (!ok) { s.wrong += 1; return {ok, xp: 0}; }
    if (tracker.right) return {ok, xp: 0};
    tracker.right = true;
    s.answered += 1;
    const gained = xpStore.award(tracker.tries === 1 ? 'check_first_try' : 'check_correct', `${lesson.id}:${kind}`);
    s.xp += gained;
    return {ok, xp: gained};
  };

  if (showComplete) return <StationComplete topic={topic} module={module} session={session.current} lessonId={lesson?.id}/>;

  const chip = step.chip;
  const continueLabel = last ? 'Finish' : 'Continue';
  let body;
  switch (step.type) {
    case 'goal': body = <GoalStep topic={topic} lesson={lesson} chip={chip}/>; break;
    case 'idea': body = <IdeaStep topic={topic} lesson={lesson} chip={chip}/>; break;
    case 'variant': {
      const variant = lesson.variants[step.index];
      if (!isExplorerLesson(lesson)) { body = <InspectStep key={step.id} lesson={lesson} step={step} chip={chip} lessonId={lesson.id}/>; break; }
      const options = outcomeChoices(lesson), correctIndex = options.indexOf(variant.outcome);
      body = <AnswerStep key={step.id} dock={dock} chip={chip} title={variant.label} options={options} correctIndex={correctIndex}
        diagram={<BlockMap title={variant.label} blocks={variant.blocks}/>}
        lead={<p className="pn-body"><b>Defined context:</b> {variant.explanation}</p>}
        savedCorrect={!!record?.inspected?.includes(step.index)}
        submit={choice => { const ok = options[choice] === variant.outcome; if (ok) progressRepository.recordLesson(lesson.id, 'inspect', step.index); return {ok, xp: 0}; }}
        right={`Supported by this context. Expected: ${variant.outcome}.`} wrong="Look at the diagram and the defined context again, then try another outcome."
        onContinue={advance} continueLabel={continueLabel}/>;
      break;
    }
    case 'activity': body = <ActivityStep topic={topic} lesson={lesson} done={complete}/>; break;
    case 'question': {
      const question = lesson[step.kind];
      body = <AnswerStep key={step.id} dock={dock} chip={chip} tone={step.kind === 'exercise' ? 'teal' : 'amber'} title={question.question} options={question.options} correctIndex={question.correct}
        savedCorrect={isCorrect(question, record?.[step.kind])}
        submit={choice => recordAnswer(step.kind, choice)}
        right={question.explanation} wrong={`Hint: ${question.explanation}`}
        onContinue={advance} continueLabel={continueLabel}/>;
      break;
    }
    case 'more': body = <MoreStep topic={topic} lesson={lesson} chip={chip} onReset={() => { progressRepository.resetLesson(lesson.id); navigate({pathname, search, hash: ''}, {replace: true}); }}/>; break;
    default: body = null;
  }
  const ownsFooter = step.type === 'question' || (step.type === 'variant' && isExplorerLesson(lesson));
  const canContinue = gatePassed(step, context);
  const station = step.type === 'activity';
  return <div className={`pn-lesson${station ? ' pn-lesson--station' : ''}`}>
    <header className="pn-lesson-top">
      <Link to={module.basePath} className="pn-close" aria-label="Close lesson"><Close size={22} stroke="#526B7C"/></Link>
      <div className="pn-bar pn-bar--lesson" role="progressbar" aria-label="Lesson progress" aria-valuenow={at} aria-valuemin={0} aria-valuemax={steps.length}><span style={{width: `${at / steps.length * 100}%`}}/></div>
      <span className="pn-step-count">{at}/{steps.length}</span>
    </header>
    <main className="pn-lesson-main" id="main-content" tabIndex={-1} key={step.id}>{body}</main>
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
  if (!topic) return <main className="pn-note-page"><h1 className="pn-h1">Station not found</h1><p className="pn-body">That station is not on the path.</p><Link className="pn-btn pn-btn--teal" to="/learn">Back to the path</Link></main>;
  if (moduleId && topic.learning?.kind === 'laboratory') return <Navigate replace to={`/lab/transposable-elements?experiment=${topic.learning.experiment}`}/>;
  return <Player key={topic.id} topic={topic}/>;
}

import {lessonById} from '../features/transposable-elements/curriculum/lessons.js';
import {isCorrect} from '../features/transposable-elements/lessonProgress.js';
import {clozeItems, orderItem, seededShuffle} from './practice.js';
import {tPlain} from '../i18n/index.js';

// Steps are derived from the existing lesson object. Nothing is authored here, so the phone player
// can never drift from the lessons that the progress contract is pinned to.

/** Lessons whose desktop explorer records a view only after a correct prediction (they carry check2). */
export const isExplorerLesson = lesson => !!lesson?.check2;

/**
 * One chip per distinct outcome, in a lesson-seeded order. First-seen order would walk the chips in step
 * order (view 1's answer first, view 2's second), so the position of the right chip would give the answer away.
 * The order is fixed for the lesson and avoids having many views whose answer sits at their own position.
 */
export function outcomeChoices(lesson) {
  const outcomes = [...new Set(lesson.variants.map(variant => variant.outcome))];
  if (outcomes.length < 3) return outcomes;
  const aligned = chips => lesson.variants.filter((variant, index) => chips.indexOf(variant.outcome) === index).length;
  for (let attempt = 0; attempt < 50; attempt++) {
    const chips = seededShuffle(outcomes, `${lesson.id}:outcomes:${attempt}`);
    if (aligned(chips) <= 1) return chips;
  }
  return [...outcomes].reverse();
}

/** The only read-only step of a lesson. Every other step asks the learner to do something. */
export const READ_ONLY_TYPES = ['intro', 'goal'];

export function deriveLessonSteps(lesson) {
  if (!lesson) return [];
  const explorer = isExplorerLesson(lesson), order = orderItem(lesson);
  return [
    {id: 'intro', type: 'intro', chip: tPlain('phone.chip.labGoal')},
    ...clozeItems(lesson).map((item, n) => ({id: `terms-${n + 1}`, type: 'terms', chip: tPlain('phone.chip.fill'), index: n, ref: `${lesson.id}:terms:${n + 1}`})),
    ...lesson.variants.map((variant, index) => ({id: `view-${index + 1}`, type: 'variant', chip: explorer ? tPlain('phone.chip.predict') : tPlain('phone.chip.match'), index, position: index + 1, of: lesson.variants.length})),
    ...(order ? [{id: 'order', type: 'order', chip: tPlain('phone.chip.order'), ref: `${lesson.id}:order`}] : []),
    {id: 'hands-on', type: 'activity', chip: tPlain('phone.chip.handsOn')},
    {id: 'apply', type: 'question', kind: 'exercise', chip: tPlain('phone.chip.apply')},
    {id: 'check', type: 'question', kind: 'check', chip: tPlain('phone.chip.check')},
    ...(lesson.check2 ? [{id: 'check-2', type: 'question', kind: 'check2', chip: tPlain('phone.chip.check')}] : []),
  ];
}

/** Guided-lab stations: the existing laboratory is the lesson. */
export function deriveLabSteps(topic) {
  if (topic?.learning?.kind !== 'laboratory') return [];
  return [
    {id: 'goal', type: 'goal', chip: tPlain('phone.chip.labGoal')},
    {id: 'hands-on', type: 'activity', chip: tPlain('phone.chip.handsOn')},
  ];
}

export function stepsForTopic(topic) {
  if (!topic) return [];
  return topic.learning?.kind === 'laboratory' ? deriveLabSteps(topic) : deriveLessonSteps(lessonById(topic.lessonId));
}

/**
 * Has the learner done what this step asks? Only these steps hold the Continue button back:
 * a view (predicted or matched), a correct answer, and finishing a guided lab. The practice steps
 * (terms, order) hold Continue back themselves, but leave no record, so they never lock a returning learner out.
 */
export function gatePassed(step, {lesson, record, labs, topic}) {
  switch (step.type) {
    case 'variant': return !!record?.inspected?.includes(step.index); // a correct prediction or a matched view
    case 'question': return isCorrect(lesson[step.kind], record?.[step.kind]);
    case 'activity': return topic?.learning?.kind === 'laboratory' ? !!labs?.[topic.learning.experiment] : true;
    default: return true;
  }
}

/** The furthest step the learner may open: the first one whose gate is still closed, else the last. */
export function furthestStep(steps, context) {
  const open = steps.findIndex(step => !gatePassed(step, context));
  return open < 0 ? steps.length - 1 : open;
}

/** Step 0 has no hash; every other step is addressed by its id so the browser Back button walks the steps. */
export const stepHash = (steps, index) => (index <= 0 ? '' : `#${steps[index].id}`);
const LEGACY_HASH = {goal: 'intro', idea: 'intro'};
export function stepFromHash(steps, hash) {
  const id = String(hash || '').replace(/^#/, '');
  const index = steps.findIndex(step => step.id === (steps.some(step => step.id === id) ? id : LEGACY_HASH[id]));
  if (index >= 0) return index;
  return id === 'more' ? steps.length - 1 : 0; // the Limits and sources step is now a sheet on the complete screen
}

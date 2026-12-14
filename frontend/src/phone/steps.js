import {lessonById} from '../features/transposable-elements/curriculum/lessons.js';
import {isCorrect} from '../features/transposable-elements/lessonProgress.js';

// Steps are derived from the existing lesson object. Nothing is authored here, so the phone player
// can never drift from the lessons that the progress contract is pinned to.

/** Lessons whose desktop explorer records a view only after a correct prediction (they carry check2). */
export const isExplorerLesson = lesson => !!lesson?.check2;

/** One chip per distinct outcome, in first-seen order: the same options the desktop explorer offers. */
export const outcomeChoices = lesson => [...new Set(lesson.variants.map(variant => variant.outcome))];

export function deriveLessonSteps(lesson) {
  if (!lesson) return [];
  const explorer = isExplorerLesson(lesson);
  return [
    {id: 'goal', type: 'goal', chip: 'Goal'},
    {id: 'idea', type: 'idea', chip: 'Key idea'},
    ...lesson.variants.map((variant, index) => ({id: `view-${index + 1}`, type: 'variant', chip: explorer ? 'Predict' : 'Inspect', index, position: index + 1, of: lesson.variants.length})),
    {id: 'hands-on', type: 'activity', chip: 'Hands-on'},
    {id: 'apply', type: 'question', kind: 'exercise', chip: 'Apply it'},
    {id: 'check', type: 'question', kind: 'check', chip: 'Check'},
    ...(lesson.check2 ? [{id: 'check-2', type: 'question', kind: 'check2', chip: 'Check'}] : []),
    {id: 'more', type: 'more', chip: 'Sources'},
  ];
}

/** Guided-lab stations: the existing laboratory is the lesson. */
export function deriveLabSteps(topic) {
  if (topic?.learning?.kind !== 'laboratory') return [];
  return [
    {id: 'goal', type: 'goal', chip: 'Goal'},
    {id: 'hands-on', type: 'activity', chip: 'Hands-on'},
  ];
}

export function stepsForTopic(topic) {
  if (!topic) return [];
  return topic.learning?.kind === 'laboratory' ? deriveLabSteps(topic) : deriveLessonSteps(lessonById(topic.lessonId));
}

/**
 * Has the learner done what this step asks? Only these steps hold the Continue button back:
 * a prediction in an explorer lesson, a correct answer, and finishing a guided lab.
 */
export function gatePassed(step, {lesson, record, labs, topic}) {
  switch (step.type) {
    case 'variant': return !isExplorerLesson(lesson) || !!record?.inspected?.includes(step.index);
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
export function stepFromHash(steps, hash) {
  const id = String(hash || '').replace(/^#/, '');
  const index = steps.findIndex(step => step.id === id);
  return index < 0 ? 0 : index;
}

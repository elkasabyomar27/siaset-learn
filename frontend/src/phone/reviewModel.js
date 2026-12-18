import {clozeItems, seededShuffle} from './practice.js';
import {tPlain} from '../i18n/index.js';

// The quick daily review: questions drawn from lessons the learner has finished. Nothing is authored here.
// Lessons are passed in, so the selection never depends on which curriculum happens to be loaded.

export const REVIEW_SIZE = 5;
const KINDS = ['exercise', 'check', 'check2'];

/** Every reviewable question of these lessons: the lesson's own exercise and checks, plus the phone fill-the-blank items. */
export function reviewPool(lessons) {
  const pool = [];
  for (const lesson of lessons ?? []) {
    if (!lesson) continue;
    for (const kind of KINDS) {
      const q = lesson[kind];
      if (!q || !Array.isArray(q.options) || !Number.isInteger(q.correct)) continue;
      pool.push({id: `${lesson.id}:${kind}`, lessonId: lesson.id, source: kind, chip: kind === 'exercise' ? tPlain('phone.chip.apply') : tPlain('phone.chip.check'), title: q.question, options: q.options, correct: q.correct, explanation: q.explanation});
    }
    clozeItems(lesson).forEach((item, n) => pool.push({id: `${lesson.id}:terms:${n + 1}`, lessonId: lesson.id, source: 'terms', chip: tPlain('phone.chip.fill'), title: tPlain('phone.lesson.whichTerm'), lead: item.blanked, options: item.options, correct: item.correctIndex, explanation: tPlain('phone.lesson.fullSentence', {sentence: item.sentence})}));
  }
  return pool;
}

/** Up to `size` questions for a local day. The same day and the same lessons always give the same questions. */
export function pickReview(pool, day, size = REVIEW_SIZE) {
  const ordered = [...pool].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return seededShuffle(ordered, `review:${day}`).slice(0, size).map((item, i) => ({...item, n: i + 1, ref: `review:${day}:${i + 1}`}));
}

/** The XP ref for finishing the day's review. A finished review counts as activity for the streak even if every answer missed. */
export const reviewDoneRef = day => `review:${day}:done`;

export function reviewStatus({available, doneDay, today}) {
  if (doneDay === today) return 'done';
  return available > 0 ? 'ready' : 'locked';
}

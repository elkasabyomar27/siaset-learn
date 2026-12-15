import {useMemo} from 'react';
import {lessonById} from '../features/transposable-elements/curriculum/lessons.js';
import {journeyStops} from '../features/transposable-elements/journey.js';
import {useProgress} from '../features/transposable-elements/useProgress.js';
import {pickReview, reviewPool, reviewStatus} from './reviewModel.js';
import {reviewLog, todayKey, useLocalState} from './localState.js';

/** Today's review: questions from the stations the learner has finished, the same all day, and where it stands (locked, ready, done). */
export function useDailyReview() {
  const {progress, labs} = useProgress();
  const log = useLocalState(reviewLog);
  const today = todayKey();
  const pool = useMemo(() => reviewPool(journeyStops(progress, labs, '/').filter(stop => stop.completed && stop.lessonId).map(stop => lessonById(stop.lessonId))), [progress, labs]);
  const items = useMemo(() => pickReview(pool, today), [pool, today]);
  return {items, today, log, status: reviewStatus({available: items.length, doneDay: log.doneDay, today})};
}

import {modules} from '../features/transposable-elements/curriculum/modules.js';
import {topicCompleted} from '../features/transposable-elements/learnerRecords.js';
import {badgeCatalog} from './badgeRules.js';

export const catalog = badgeCatalog(modules);

/** Everything the badge rules need, from records the app already keeps. */
export function badgeFacts({progress, labs, longest, perfect, reached}) {
  const done = topic => topicCompleted(topic, progress, labs);
  return {
    stationsDone: modules.reduce((sum, module) => sum + module.topics.filter(done).length, 0),
    modulesDone: modules.filter(module => module.topics.length > 0 && module.topics.every(done)).map(module => module.id),
    longestStreak: longest,
    perfectStations: Object.keys(perfect).length,
    labsDone: Object.keys(labs ?? {}).length,
    goalDays: reached.length,
  };
}

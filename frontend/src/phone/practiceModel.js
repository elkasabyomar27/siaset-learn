import topics from '../features/transposable-elements/curriculum/topics.json' with {type: 'json'};
import {modules, moduleById, allTopics} from '../features/transposable-elements/curriculum/modules.js';
import {tPlain} from '../i18n/index.js';
import {questions, scoreAssessment, moduleBanks, scoreModulePractice} from '../features/transposable-elements/assessment.js';

// The phone Practice screens read the existing assessment banks and scorers. Nothing is authored or scored here.

/** The module named by ?module=, falling back to the saved cumulative assessment (module 1), as the desktop page does. */
export function practiceModule(requested) {
  const module = moduleBanks[requested] ? moduleById(requested) : modules[0];
  const saved = module.id === modules[0].id;
  return {module, saved, bank: saved ? questions : moduleBanks[module.id], title: saved ? tPlain('phone.practice.cumulative') : tPlain('phone.practice.moduleAssessment', {module: module.title})};
}

export const scorePractice = (practice, answers) => practice.saved ? scoreAssessment(answers) : scoreModulePractice(practice.module.id, answers);

/** Name of the topic a question belongs to (the saved assessment covers the first module's topics). */
export const topicTitle = (practice, topicId) => (practice.saved ? topics : allTopics).find(topic => topic.id === topicId)?.title ?? topicId;

export const topicOf = topicId => allTopics.find(topic => topic.id === topicId);
export const verdictFor = topic => topic.correct === topic.total ? tPlain('phone.practice.strength') : tPlain('phone.practice.reviewRec');

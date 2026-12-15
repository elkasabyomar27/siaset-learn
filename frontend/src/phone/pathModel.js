import {modules, moduleById, allTopics} from '../features/transposable-elements/curriculum/modules.js';
import {journeyStops} from '../features/transposable-elements/journey.js';

// The Learn path: a module's units (its chapters) with their stations in curriculum order.
// Completion comes from the existing progress selectors (journeyStops -> topicCompleted).

export function buildModulePath(moduleId, progress, labs) {
  const module = moduleById(moduleId) ?? modules[0];
  const stops = journeyStops(progress, labs, '/');
  const byId = new Map(stops.map(stop => [stop.id, stop]));
  const units = module.chapters.map((chapter, index) => {
    const own = chapter.topics.map(id => byId.get(id)).filter(Boolean);
    return {id: chapter.id, title: chapter.title, question: chapter.question, index: index + 1, total: module.chapters.length, stops: own, done: own.filter(stop => stop.completed).length};
  });
  const flat = units.flatMap(unit => unit.stops);
  const done = flat.filter(stop => stop.completed).length;
  return {module, units, stops: flat, done, total: flat.length, percent: flat.length ? Math.round(done / flat.length * 100) : 0, current: flat.find(stop => !stop.completed) ?? null};
}

export function moduleSummaries(progress, labs) {
  return modules.map(module => {
    const path = buildModulePath(module.id, progress, labs);
    return {id: module.id, title: module.title, summary: module.summary, basePath: module.basePath, done: path.done, total: path.total, percent: path.percent};
  });
}

/** The station after `topicId` on its module's path, or null at the end of the module. */
export function nextStationAfter(topicId, progress, labs) {
  const stop = journeyStops(progress, labs, '/').find(item => item.id === topicId);
  if (!stop) return null;
  const {stops} = buildModulePath(stop.module, progress, labs);
  const at = stops.findIndex(item => item.id === topicId);
  return at >= 0 ? stops[at + 1] ?? null : null;
}

export function unitOf(topicId, progress, labs) {
  const stop = journeyStops(progress, labs, '/').find(item => item.id === topicId);
  if (!stop) return null;
  const path = buildModulePath(stop.module, progress, labs);
  return path.units.find(unit => unit.stops.some(item => item.id === topicId)) ?? null;
}

/** Which module "/" shows: the learner's last choice, else the module holding their next station. */
export function defaultModuleId(progress, labs, stored) {
  if (stored && moduleById(stored)) return stored;
  const next = journeyStops(progress, labs, '/').find(stop => !stop.completed);
  return next?.module ?? modules[0].id;
}

export const topicById = id => allTopics.find(topic => topic.id === id);
export const moduleIdFromPath = pathname => modules.find(module => pathname.replace(/\/+$/, '') === module.basePath)?.id ?? null;

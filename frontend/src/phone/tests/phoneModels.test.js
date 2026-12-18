import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {lessons, lessonById} from '../../features/transposable-elements/curriculum/lessons.js';
import {modules, allTopics} from '../../features/transposable-elements/curriculum/modules.js';
import {topicHref} from '../../features/transposable-elements/curriculum/lessons.js';
import {isComplete} from '../../features/transposable-elements/lessonProgress.js';
import {clozeItems, orderItem} from '../practice.js';
import {READ_ONLY_TYPES, deriveLessonSteps, deriveLabSteps, stepsForTopic, gatePassed, furthestStep, stepFromHash, stepHash, isExplorerLesson, outcomeChoices} from '../steps.js';
import {buildModulePath, moduleSummaries, nextStationAfter, unitOf, defaultModuleId, moduleIdFromPath} from '../pathModel.js';

const completeRecord = lesson => ({inspected: lesson.variants.map((_, i) => i), exercise: lesson.exercise.correct, check: lesson.check.correct, ...(lesson.check2 ? {check2: lesson.check2.correct} : {})});

test('all 20 lessons produce a valid step list', () => {
  assert.equal(lessons.length, 20);
  for (const lesson of lessons) {
    const steps = deriveLessonSteps(lesson);
    const ids = steps.map(step => step.id);
    assert.equal(new Set(ids).size, ids.length, `${lesson.id}: unique step ids`);
    assert.equal(steps[0].type, 'intro');
    assert.ok(!ids.includes('more') && !ids.includes('goal') && !ids.includes('idea'), `${lesson.id}: no Sources, Goal or Idea step`);
    // Exactly one read-only step; everything else asks the learner to do something.
    assert.equal(steps.filter(s => READ_ONLY_TYPES.includes(s.type)).length, 1, lesson.id);
    // Every variant has its own step, in order.
    assert.deepEqual(steps.filter(s => s.type === 'variant').map(s => s.index), lesson.variants.map((_, i) => i), lesson.id);
    // Applied reasoning, the check and (when present) the second check all appear, in that order.
    assert.deepEqual(steps.filter(s => s.type === 'question').map(s => s.kind), ['exercise', 'check', ...(lesson.check2 ? ['check2'] : [])], lesson.id);
    assert.equal(steps.filter(s => s.type === 'activity').length, 1);
    // Practice appears wherever the lesson's own text allows it.
    assert.equal(steps.filter(s => s.type === 'terms').length, clozeItems(lesson).length, lesson.id);
    assert.equal(steps.filter(s => s.type === 'order').length, orderItem(lesson) ? 1 : 0, lesson.id);
    assert.ok(steps.some(s => s.type === 'terms'), `${lesson.id}: has fill-in-the-blank practice`);
    assert.ok(steps.some(s => s.type === 'order'), `${lesson.id}: has an ordering step`);
    const order = ['intro', 'terms', 'variant', 'order', 'activity', 'question'];
    const types = steps.map(s => s.type);
    assert.deepEqual(order.filter(t => types.includes(t)), [...new Set(types)], `${lesson.id}: step order`);
    // Hash round trip.
    steps.forEach((step, i) => assert.equal(stepFromHash(steps, stepHash(steps, i)), i));
  }
});

test('old step hashes still land somewhere sensible', () => {
  const steps = deriveLessonSteps(lessonById('anatomy'));
  assert.equal(stepFromHash(steps, '#goal'), 0);
  assert.equal(stepFromHash(steps, '#idea'), 0);
  assert.equal(stepFromHash(steps, '#more'), steps.length - 1);
  assert.equal(stepFromHash(steps, '#view-2'), steps.findIndex(s => s.id === 'view-2'));
  assert.equal(stepFromHash(steps, '#nonsense'), 0);
  // Lab stations keep their goal step.
  const lab = allTopics.find(t => t.learning?.kind === 'laboratory');
  assert.equal(stepFromHash(deriveLabSteps(lab), '#goal'), 0);
});

test('every lesson view gates on its own recorded view, matched or predicted', () => {
  for (const lesson of lessons) {
    const view = deriveLessonSteps(lesson).find(s => s.type === 'variant');
    assert.equal(gatePassed(view, {lesson, record: {}}), false, lesson.id);
    assert.equal(gatePassed(view, {lesson, record: {inspected: [view.index]}}), true, lesson.id);
  }
});

test('explorer lessons only record a view after a correct prediction, and every outcome is offered', () => {
  for (const lesson of lessons) {
    const explorer = isExplorerLesson(lesson);
    assert.equal(explorer, !!lesson.check2);
    if (!explorer) continue;
    assert.ok(lesson.variants.every(v => typeof v.outcome === 'string'), lesson.id);
    assert.ok(outcomeChoices(lesson).includes(lesson.variants[0].outcome));
    const steps = deriveLessonSteps(lesson), first = steps.find(s => s.type === 'variant');
    assert.equal(gatePassed(first, {lesson, record: {}}), false);
    assert.equal(gatePassed(first, {lesson, record: {inspected: [0]}}), true);
  }
});

test('questions gate on a correct answer and a finished record opens every step', () => {
  for (const lesson of lessons) {
    const steps = deriveLessonSteps(lesson), question = steps.find(s => s.type === 'question');
    const wrong = (lesson.exercise.correct + 1) % lesson.exercise.options.length;
    assert.equal(gatePassed(question, {lesson, record: {exercise: wrong}}), false);
    assert.equal(gatePassed(question, {lesson, record: {exercise: lesson.exercise.correct}}), true);
    const record = completeRecord(lesson);
    assert.equal(isComplete(lesson.id, record), true);
    assert.equal(furthestStep(steps, {lesson, record}), steps.length - 1);
    // With nothing recorded, the first explorer/question step is the furthest the learner may open.
    const open = furthestStep(steps, {lesson, record: {}});
    assert.ok(['variant', 'question'].includes(steps[open].type), lesson.id);
    assert.equal(steps[open].id, 'view-1', 'the first view is where a new learner is held');
  }
});

test('guided-lab stations are a goal plus the existing laboratory, unlocked by saved lab evidence', () => {
  const labs = allTopics.filter(t => t.learning?.kind === 'laboratory');
  assert.deepEqual(labs.map(t => t.learning.experiment), ['tn5', 'tn3']);
  for (const topic of labs) {
    const steps = deriveLabSteps(topic);
    assert.deepEqual(steps.map(s => s.type), ['goal', 'activity']);
    assert.deepEqual(stepsForTopic(topic), steps);
    assert.equal(gatePassed(steps[1], {topic, labs: {}}), false);
    assert.equal(gatePassed(steps[1], {topic, labs: {[topic.learning.experiment]: {}}}), true);
  }
});

test('every implemented station has steps and a route', () => {
  for (const topic of allTopics) {
    assert.ok(topicHref(topic), topic.id);
    assert.ok(stepsForTopic(topic).length >= 2, topic.id);
    if (topic.lessonId) assert.ok(lessonById(topic.lessonId));
  }
});

test('the path lists every module station once, in unit order, across all three modules', () => {
  assert.equal(modules.length, 3);
  const seen = [];
  for (const module of modules) {
    const path = buildModulePath(module.id, {}, {});
    assert.equal(path.module.id, module.id);
    assert.deepEqual(path.stops.map(s => s.id), module.chapters.flatMap(c => c.topics), module.id);
    assert.deepEqual(path.stops.map(s => s.id), [...module.topics].sort((a, b) => a.order - b.order).map(t => t.id), `${module.id}: unit order matches station order`);
    assert.deepEqual(path.units.map(u => u.index), module.chapters.map((_, i) => i + 1));
    assert.ok(path.units.every(u => u.total === module.chapters.length));
    seen.push(...path.stops.map(s => s.id));
  }
  assert.deepEqual(seen.map(String), allTopics.map(t => t.id));
  assert.equal(buildModulePath('transposable-elements', {}, {}).total, 15);
  assert.equal(buildModulePath('dna-extraction', {}, {}).total, 3);
  assert.equal(buildModulePath('bench-workflow', {}, {}).total, 4);
});

test('the up-next station is the first incomplete one and follows real progress', () => {
  const empty = buildModulePath('transposable-elements', {}, {});
  assert.equal(empty.current.id, 'introduction');
  assert.equal(empty.done, 0);
  const progress = {introduction: completeRecord(lessonById('introduction')), discovery: completeRecord(lessonById('discovery'))};
  const path = buildModulePath('transposable-elements', progress, {});
  assert.equal(path.done, 2);
  assert.equal(path.current.id, 'anatomy');
  assert.deepEqual(path.units[0].stops.map(s => s.completed), [true, true, false, false]);
  assert.equal(path.units[0].done, 2);
  assert.equal(nextStationAfter('discovery', progress, {}).id, 'anatomy');
  assert.equal(unitOf('anatomy', progress, {}).id, 'recognize');
  // A guided lab counts once its evidence exists; a half-done lesson does not.
  const half = {anatomy: {inspected: [0, 1, 2]}};
  assert.equal(buildModulePath('transposable-elements', half, {}).stops.find(s => s.id === 'anatomy').completed, false);
});

test('the last station of a module has no next station', () => {
  assert.equal(nextStationAfter('bacterial-hgt', {}, {}), null);
  assert.equal(nextStationAfter('ethanol-wash', {}, {}), null);
  assert.equal(nextStationAfter('restriction-digest', {}, {}), null);
  assert.equal(nextStationAfter('missing', {}, {}), null);
});

test('module summaries and the default module', () => {
  const summaries = moduleSummaries({}, {});
  assert.deepEqual(summaries.map(m => m.id), modules.map(m => m.id));
  assert.deepEqual(summaries.map(m => m.total), [15, 3, 4]);
  assert.equal(defaultModuleId({}, {}, null), 'transposable-elements');
  assert.equal(defaultModuleId({}, {}, 'bench-workflow'), 'bench-workflow');
  assert.equal(defaultModuleId({}, {}, 'unknown'), 'transposable-elements');
  assert.equal(moduleIdFromPath('/learn/dna-extraction/'), 'dna-extraction');
  assert.equal(moduleIdFromPath('/learn/dna-extraction/x'), null);
});

test('a prediction step does not give its answer away by chip position or by showing the explanation first', () => {
  const gel = lessons.find(l => l.id === 'gel-electrophoresis');
  const chips = outcomeChoices(gel), firstSeen = [...new Set(gel.variants.map(v => v.outcome))];
  assert.notDeepEqual(chips, firstSeen, 'chips are not in step order');
  assert.deepEqual([...chips].sort(), [...firstSeen].sort());
  for (const lesson of lessons.filter(isExplorerLesson)) {
    const options = outcomeChoices(lesson);
    if (options.length < 3) continue;
    const aligned = lesson.variants.filter((v, i) => options.indexOf(v.outcome) === i).length;
    assert.ok(aligned <= 1, `${lesson.id}: the right chip sits at the step's own position in ${aligned} steps`);
  }
  // The explanation states the outcome, so it may only appear in the verdict (right copy), never as the lead before the answer.
  const player = readFileSync(new URL('../LessonPlayer.jsx', import.meta.url), 'utf8');
  assert.doesNotMatch(player, /Defined context:<\/b> \{variant\.explanation\}/);
  assert.match(player, /right=\{t\('phone\.lesson\.supported', \{outcome: variant\.outcome, explanation: variant\.explanation\}\)\}/);
  assert.match(readFileSync(new URL('../../i18n/en.js', import.meta.url), 'utf8'), /supported: 'Supported by this context\. Expected: \{outcome\}\. \{explanation\}'/);
});

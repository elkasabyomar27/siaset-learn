import test from 'node:test';
import assert from 'node:assert/strict';
import {lessons} from '../../features/transposable-elements/curriculum/lessons.js';
import {BLANK, checkOrder, clozeItems, containsWord, matchOptions, orderItem, seededShuffle} from '../practice.js';

test('the seeded shuffle is repeatable and keeps every item', () => {
  const list = [1, 2, 3, 4, 5, 6];
  assert.deepEqual(seededShuffle(list, 'a'), seededShuffle(list, 'a'));
  assert.deepEqual([...seededShuffle(list, 'a')].sort(), list);
  assert.deepEqual(list, [1, 2, 3, 4, 5, 6]);
});

test('whole-word term matching ignores case, but an acronym keeps its own case', () => {
  assert.equal(containsWord('A Transposase gene', 'transposase'), true);
  assert.equal(containsWord('TIRs and TSDs', 'TIR'), false);
  assert.equal(containsWord('TIR-bearing', 'TIR'), true);
  assert.equal(containsWord('this is it', 'IS'), false);
});

test('cloze items blank a real sentence of the lesson and keep the answer among the options', () => {
  let total = 0;
  for (const lesson of lessons) {
    const items = clozeItems(lesson);
    assert.deepEqual(clozeItems(lesson), items, `${lesson.id}: deterministic`);
    assert.ok(items.length >= 1 && items.length <= 2, lesson.id);
    for (const item of items) {
      total += 1;
      const source = `${lesson.concept} ${lesson.objectives.join(' ')}`;
      assert.ok(source.includes(item.sentence), `${lesson.id}: the sentence is the lesson's own`);
      assert.ok(containsWord(item.sentence, item.answer), `${lesson.id}: the sentence holds the term`);
      assert.ok(lesson.terms.includes(item.answer));
      assert.ok(item.blanked.includes(BLANK) && !containsWord(item.blanked, item.answer), `${lesson.id}: the term is blanked out`);
      assert.ok(item.options.length >= 2 && item.options.length <= 3, lesson.id);
      assert.equal(new Set(item.options.map(o => o.toLowerCase())).size, item.options.length, `${lesson.id}: distinct options`);
      assert.equal(item.options[item.correctIndex], item.answer);
      assert.ok(item.options.every(o => lesson.terms.includes(o)));
      // No other option is itself in the sentence, so only one answer fits.
      assert.ok(item.options.filter(o => o !== item.answer).every(o => !containsWord(item.sentence, o)), lesson.id);
    }
  }
  assert.ok(total >= 20);
});

test('cloze is skipped when no sentence holds a term', () => {
  assert.deepEqual(clozeItems({id: 'x', concept: 'Nothing relevant here.', objectives: ['Do a thing.'], terms: ['alpha', 'beta']}), []);
  assert.deepEqual(clozeItems({id: 'x', concept: 'Alpha is here.', objectives: [], terms: ['alpha']}), []); // no other term to offer
});

test('match-the-view options include the right explanation, once, and are repeatable', () => {
  for (const lesson of lessons) {
    lesson.variants.forEach((variant, index) => {
      const {options, correctIndex} = matchOptions(lesson, index);
      assert.deepEqual(matchOptions(lesson, index), {options, correctIndex});
      assert.ok(options.length >= 2 && options.length <= 3, `${lesson.id}:${index}`);
      assert.equal(options[correctIndex], variant.explanation);
      assert.equal(new Set(options).size, options.length);
      assert.ok(options.every(o => lesson.variants.some(v => v.explanation === o)));
    });
  }
});

test('the order item is the first view with three blocks, shuffled the same way every time', () => {
  for (const lesson of lessons) {
    const item = orderItem(lesson);
    assert.ok(item, lesson.id);
    assert.equal(item.index, lesson.variants.findIndex(v => v.blocks.length >= 3));
    assert.deepEqual(orderItem(lesson), item);
    assert.deepEqual(item.tiles.map(t => t.label).sort(), [...item.correct].sort());
    assert.notDeepEqual(item.tiles.map(t => t.label), item.correct, `${lesson.id}: not handed over already solved`);
  }
  assert.equal(orderItem({id: 'x', variants: [{blocks: ['a', 'b']}]}), null);
});

test('checking an order compares labels, so repeated labels are interchangeable', () => {
  const item = {correct: ['TSD', 'TIR', 'gene', 'TIR', 'TSD'], tiles: [{id: 0, label: 'TIR'}, {id: 1, label: 'TSD'}, {id: 2, label: 'TIR'}, {id: 3, label: 'gene'}, {id: 4, label: 'TSD'}]};
  assert.equal(checkOrder(item, [1, 0, 3, 2, 4]).ok, true);
  assert.equal(checkOrder(item, [4, 2, 3, 0, 1]).ok, true);
  assert.equal(checkOrder(item, [0, 1, 3, 2, 4]).ok, false);
  assert.deepEqual(checkOrder(item, [0, 1, 3, 2, 4]), {ok: false, placed: 3});
  assert.equal(checkOrder(item, [1, 0, 3]).ok, false);
});

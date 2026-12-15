import test from 'node:test';
import assert from 'node:assert/strict';
import {auditAll, collectQuestions} from '../../../../../scripts/mcq-audit.mjs';

test('the right answer is not usually the longest option, and no option is lopsided', () => {
  const audit = auditAll();
  assert.ok(audit.total >= 56, 'every lesson exercise and check, and every checkpoint, is audited');
  assert.ok(audit.longestShare <= 0.35, `the correct option is strictly longest in ${(audit.longestShare * 100).toFixed(1)}% of questions (chance is about 33%, limit 35%)`);
  assert.deepEqual(audit.flagged.map(r => r.id), [], 'no question has an option more than 1.5 times as long as another');
  assert.deepEqual(audit.reasonOnly.map(r => r.id), [], 'only the correct option carries a reason');
});

test('no question uses an all/none-of-the-above option or a lone absolute on a distractor', () => {
  for (const q of collectQuestions()) {
    assert.ok(!q.options.some(o => /\b(all|none) of the above\b/i.test(o)), q.id);
    const absolute = q.options.map(o => /\b(always|never)\b/i.test(o));
    assert.ok(!(absolute.some(Boolean) && !absolute[q.correct] && absolute.filter(Boolean).length === absolute.length - 1 && q.options.length > 2), `${q.id}: absolutes only on distractors`);
  }
});

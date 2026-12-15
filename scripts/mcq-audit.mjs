// Audits multiple-choice questions for answer-position and length giveaways.
// Usage: node scripts/mcq-audit.mjs [--json] [--list]
import {lessons} from '../frontend/src/features/transposable-elements/curriculum/lessons.js';
import {checkpoints} from '../frontend/src/features/transposable-elements/learning.js';

/** Every multiple-choice question in the curriculum, with a stable id. */
export function collectQuestions() {
  const out = [];
  const add = (id, q) => { if (q && Array.isArray(q.options)) out.push({id, question:q.question, options:q.options, correct:q.correct, explanation:q.explanation}); };
  for (const lesson of lessons) for (const key of ['exercise', 'check', 'check2']) add(`${lesson.id}.${key}`, lesson[key]);
  for (const [id, q] of Object.entries(checkpoints)) add(`checkpoint.${id}`, q);
  return out;
}

export function auditQuestion(q) {
  const lengths = q.options.map(o => o.length);
  const max = Math.max(...lengths), min = Math.min(...lengths);
  const longest = lengths.filter(l => l === max).length === 1 && lengths[q.correct] === max;
  const reasonRe = /(\s[—–-]\s|\bbecause\b|\bsince\b)/i;
  const withReason = q.options.map(o => reasonRe.test(o));
  const reasonOnlyOnCorrect = withReason[q.correct] && withReason.filter(Boolean).length === 1;
  return {id:q.id, options:q.options.length, correctLongest:longest, ratio:max / min, reasonOnlyOnCorrect};
}

export function auditAll() {
  const questions = collectQuestions();
  const rows = questions.map(auditQuestion);
  const longest = rows.filter(r => r.correctLongest).length;
  return {questions, rows, total:rows.length, longest, longestShare:longest / rows.length, maxRatio:Math.max(...rows.map(r => r.ratio)), flagged:rows.filter(r => r.ratio > 1.5), reasonOnly:rows.filter(r => r.reasonOnlyOnCorrect)};
}

if (process.argv[1]?.endsWith('mcq-audit.mjs')) {
  const a = auditAll();
  if (process.argv.includes('--list')) for (const r of a.rows) console.log(`${r.id}\tlongest=${r.correctLongest}\tratio=${r.ratio.toFixed(2)}${r.reasonOnlyOnCorrect ? '\treason-only-on-correct' : ''}`);
  console.log(`questions: ${a.total}`);
  console.log(`correct strictly longest: ${a.longest} (${(a.longestShare * 100).toFixed(1)}%)`);
  console.log(`max length ratio: ${a.maxRatio.toFixed(2)}; questions with ratio > 1.5: ${a.flagged.length}`);
  console.log(`reason only on the correct option: ${a.reasonOnly.length}`);
  if (process.argv.includes('--json')) console.log(JSON.stringify(a.rows));
}

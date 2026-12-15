// Practice built only from the lesson's own fields (concept, objectives, terms, variants). Nothing is
// authored here, and every shuffle is seeded by the lesson id so a step is the same on every visit.

/** A small string hash feeding a seeded generator (mulberry32). */
function seeded(seed) {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) { h = Math.imul(h ^ seed.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fisher-Yates on a copy. */
export function seededShuffle(list, seed) {
  const next = seeded(seed), out = [...list];
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}

const escapeRegExp = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// Whole word, any case. An acronym (no lowercase letter, like IS or TIR) must match its own case, or "IS" would match every "is".
// No lookbehind (Safari before 16.4 cannot parse it): the preceding character is captured as group 1 and kept.
const wordPattern = (term, flags = 'giu') => new RegExp(`(^|[^\\p{L}\\p{N}])${escapeRegExp(term)}(?![\\p{L}\\p{N}])`, /\p{Ll}/u.test(term) ? flags : flags.replace('i', ''));
export const containsWord = (text, term) => wordPattern(term, 'iu').test(text);

export const BLANK = '_____';
const sentencesOf = text => String(text ?? '').replace(/([.!?])\s+(?=[A-Z0-9])/g, '$1\n').split('\n').map(s => s.trim()).filter(Boolean);

/** Sentences of the concept (then the objectives) that contain a lesson term as a whole word, each with the term to blank. */
function clozeCandidates(lesson) {
  const terms = [...lesson.terms].sort((a, b) => b.length - a.length);
  const found = [];
  for (const sentence of [...sentencesOf(lesson.concept), ...(lesson.objectives ?? []).flatMap(sentencesOf)]) {
    for (const answer of terms) {
      if (!containsWord(sentence, answer)) continue;
      // A distractor that also appears in the sentence would make the blank ambiguous.
      const others = lesson.terms.filter(t => t.toLowerCase() !== answer.toLowerCase() && !containsWord(sentence, t));
      if (others.length) { found.push({sentence, answer, others}); break; }
    }
  }
  return found;
}

/** Up to two fill-in-the-blank items. Options are the term plus up to two other terms of the lesson. */
export function clozeItems(lesson) {
  if (!lesson?.terms?.length) return [];
  const picked = [];
  for (const candidate of clozeCandidates(lesson)) {
    if (picked.length === 2) break;
    if (picked.some(p => p.answer.toLowerCase() === candidate.answer.toLowerCase())) continue;
    picked.push(candidate);
  }
  return picked.map(({sentence, answer, others}, n) => {
    const distractors = seededShuffle([...new Map(others.map(t => [t.toLowerCase(), t])).values()], `${lesson.id}:terms:${n + 1}:d`).slice(0, 2);
    const options = seededShuffle([answer, ...distractors], `${lesson.id}:terms:${n + 1}:o`);
    return {sentence, blanked: sentence.replace(wordPattern(answer), (_, before) => before + BLANK), answer, options, correctIndex: options.indexOf(answer)};
  });
}

/** "Match the view": this view's explanation plus up to two other views' explanations of the same lesson. */
export function matchOptions(lesson, index) {
  const correct = lesson.variants[index].explanation;
  const others = [...new Set(lesson.variants.filter((_, i) => i !== index).map(v => v.explanation).filter(text => text !== correct))];
  const options = seededShuffle([correct, ...seededShuffle(others, `${lesson.id}:match:${index}:d`).slice(0, 2)], `${lesson.id}:match:${index}:o`);
  return {options, correctIndex: options.indexOf(correct)};
}

/** "Put the parts in order": the first view with at least three blocks, shuffled. */
export function orderItem(lesson) {
  const index = lesson?.variants?.findIndex(v => v.blocks?.length >= 3) ?? -1;
  if (index < 0) return null;
  const variant = lesson.variants[index], correct = variant.blocks;
  let tiles = seededShuffle(correct.map((label, id) => ({id, label})), `${lesson.id}:order`);
  const same = list => list.every((tile, i) => tile.label === correct[i]);
  for (let turn = 0; turn < tiles.length && same(tiles); turn++) tiles = [...tiles.slice(1), tiles[0]];
  return {index, label: variant.label, explanation: variant.explanation, correct, tiles};
}

/** Labels are compared, so two blocks with the same label are interchangeable. */
export function checkOrder(item, answerIds) {
  const labels = answerIds.map(id => item.tiles.find(tile => tile.id === id)?.label);
  const placed = labels.filter((label, i) => label === item.correct[i]).length;
  return {ok: labels.length === item.correct.length && placed === item.correct.length, placed};
}

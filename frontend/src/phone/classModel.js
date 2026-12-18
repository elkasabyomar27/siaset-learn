// Pure helpers for the phone classroom screens. The rules match the desktop pages so a student sees the same status in both.

import {tPlain} from '../i18n/index.js';

/** The status pill: a handed-in file decides it when there is one; otherwise station progress does. */
export function assignmentPill({submission, overdue, stationsTotal, stationsDone}) {
  if (submission?.graded_at) return {label: tPlain('class.pill.graded'), tone: 'graded'};
  if (submission) return {label: tPlain('class.pill.handedIn'), tone: 'done'};
  if (stationsTotal > 0 && stationsDone === stationsTotal) return {label: tPlain('class.pill.stationsDone'), tone: 'done'};
  return overdue ? {label: tPlain('class.pill.overdue'), tone: 'late'} : {label: tPlain('class.pill.todo'), tone: ''};
}

/** "123456" -> "123 456", for the big join PIN. */
export const formatPin = pin => String(pin || '').replace(/\D/g, '').replace(/^(\d{3})(\d+)$/, '$1 $2');

/** Share of a whole as a whole percent, 0 when there is nothing to count. */
export const percent = (part, whole) => whole > 0 ? Math.round(part / whole * 100) : 0;

/** Whether this student's file counts as handed in after the due time. */
export const isLate = (submittedAt, dueAt) => !!dueAt && new Date(submittedAt) > new Date(dueAt);

/** A short label for an answer's position, used with a shape so colour is never the only cue. */
export const ANSWER_LETTERS = ['A', 'B', 'C', 'D'];

/** The leaderboard rows to show: the top ten, plus the learner's own row (with its rank) when it falls outside them. */
export function leaderboardRows(rows, top = 10) {
  const ranked = (rows ?? []).map((row, i) => ({...row, rank: i + 1}));
  const shown = ranked.slice(0, top), me = ranked.find(row => row.is_me && row.rank > top) ?? null;
  return {shown, me, gap: !!me && me.rank > top + 1};
}

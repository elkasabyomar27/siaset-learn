import test from 'node:test';
import assert from 'node:assert/strict';
import en from '../../i18n/en.js';
import ar from '../../i18n/ar.js';
import {t, setLanguageForTests, fmtNumber, appLocale} from '../../i18n/index.js';

const PLURAL = ['zero', 'one', 'two', 'few', 'many', 'other'];
const isPlural = v => v && typeof v === 'object' && 'other' in v && Object.keys(v).every(k => PLURAL.includes(k));
function flatten(node, prefix = '', out = {}) {
  for (const [k, v] of Object.entries(node)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (typeof v === 'string' || isPlural(v)) out[key] = v; else flatten(v, key, out);
  }
  return out;
}
const placeholders = v => [...new Set((isPlural(v) ? Object.values(v).join(' ') : v).match(/\{\w+\}/g) ?? [])].filter(p => p !== '{count}').sort();
const E = flatten(en), A = flatten(ar);

test('en and ar have the same keys', () => {
  assert.deepEqual(Object.keys(A).filter(k => !(k in E)), [], 'keys only in ar');
  assert.deepEqual(Object.keys(E).filter(k => !(k in A)), [], 'keys only in en');
});

test('every translation keeps the same placeholders', () => {
  for (const key of Object.keys(E)) assert.deepEqual(placeholders(A[key]), placeholders(E[key]), key);
});

test('Arabic strings use « » quotes, not English ones', () => {
  for (const [key, value] of Object.entries(A)) for (const text of isPlural(value) ? Object.values(value) : [value]) assert.ok(!/[“”"]/.test(text), `${key}: ${text}`);
});

test('Arabic plurals cover the forms Arabic needs', () => {
  for (const [key, value] of Object.entries(A)) if (isPlural(value)) for (const form of ['one', 'two', 'few', 'many', 'other']) assert.ok(form in value, `${key} lacks ${form}`);
});

test('t fills placeholders, picks plurals and isolates values in Arabic', () => {
  setLanguageForTests('en');
  assert.equal(t('finder.matches', {count: 1}), '1 matching station');
  assert.equal(t('finder.matches', {count: 3}), '3 matching stations');
  assert.equal(appLocale(), 'en');
  setLanguageForTests('ar');
  assert.equal(t('finder.matches', {count: 2}), 'محطتان مطابقتان');
  assert.equal(t('finder.matches', {count: 5}), '\u20685\u2069 محطات مطابقة');
  assert.equal(fmtNumber(12345), '12,345', 'Western digits by default');
  assert.equal(t('missing.key'), 'missing.key');
  setLanguageForTests('en');
});

import {createElement, Fragment, isValidElement} from 'react';
import {AR_FONT, DEFAULT_LANG, LANGUAGES, STORAGE_KEY} from './config.js';
import en from './en.js';
import ar from './ar.js';

const DICTIONARIES = {en, ar};
let current = null;

const valid = lang => Object.hasOwn(LANGUAGES, lang);

/** The language for this page load: ?lang=… (also saved), then the saved choice, then English. Safe in node. */
function detect() {
  try {
    const asked = new URLSearchParams(globalThis.location?.search ?? '').get('lang');
    if (valid(asked)) { globalThis.localStorage?.setItem(STORAGE_KEY, asked); return asked; }
    const saved = globalThis.localStorage?.getItem(STORAGE_KEY);
    if (valid(saved)) return saved;
  } catch { /* storage blocked: default */ }
  return DEFAULT_LANG;
}

export const getLang = () => (current ??= detect());
export const appLocale = () => LANGUAGES[getLang()].locale;
export const isRtl = () => LANGUAGES[getLang()].dir === 'rtl';
export const languages = LANGUAGES;

/** Test hook: pin the language without touching storage. */
export function setLanguageForTests(lang) { current = valid(lang) ? lang : DEFAULT_LANG; }

/**
 * Switch language. Strings are read at render time and in a few module-level tables, so a reload is the
 * simplest way to switch every one of them at once. Progress and drafts are already saved locally.
 */
export function setLang(lang) {
  if (!valid(lang) || lang === getLang()) return;
  try { globalThis.localStorage?.setItem(STORAGE_KEY, lang); } catch { /* storage blocked: this load only */ }
  const url = new URL(globalThis.location.href);
  url.searchParams.delete('lang');
  globalThis.location.replace(url.toString());
}

/** Sets <html lang dir> and loads the Arabic font. Called once before the first render. */
export function applyDocumentLanguage(doc = globalThis.document) {
  if (!doc) return;
  const lang = getLang();
  doc.documentElement.lang = lang;
  doc.documentElement.dir = LANGUAGES[lang].dir;
  doc.documentElement.style.setProperty('--font-ar', AR_FONT.family);
  if (lang === 'ar' && !doc.querySelector('link[data-font-ar]')) {
    const link = doc.createElement('link');
    link.rel = 'stylesheet';
    link.href = AR_FONT.href;
    link.dataset.fontAr = '';
    doc.head.appendChild(link);
  }
}

const lookup = (dict, key) => key.split('.').reduce((node, part) => (node == null ? undefined : node[part]), dict);
const PLURAL_FORMS = ['zero', 'one', 'two', 'few', 'many', 'other'];
const isPlural = value => value && typeof value === 'object' && !Array.isArray(value) && 'other' in value && Object.keys(value).every(k => PLURAL_FORMS.includes(k));

/** First Strong Isolate … Pop Directional Isolate: the plain-text <bdi>, for attributes and titles. */
export const isolate = value => (isRtl() ? `⁨${value}⁩` : String(value));

export const fmtNumber = (n, options) => (typeof n === 'number' ? n.toLocaleString(appLocale(), options) : String(n));

function pick(key, vars) {
  const lang = getLang();
  let value = lookup(DICTIONARIES[lang], key);
  if (value === undefined && lang !== 'en') value = lookup(en, key);
  if (value === undefined) return key;
  if (isPlural(value)) {
    const count = vars?.count ?? 0;
    const form = new Intl.PluralRules(lang).select(count);
    value = value[count === 0 && 'zero' in value ? 'zero' : form] ?? value.other;
  }
  return value;
}

/**
 * Translate `key`. `{name}` placeholders are filled from `vars`; numbers are formatted for the app locale
 * and, in Arabic, every filled value is direction-isolated so Latin terms, emails and units stay in order.
 * Plural entries are objects keyed by Intl.PluralRules categories and chosen by `vars.count`.
 * When a value is a React element the result is a fragment, so links and <bdi> can sit inside a sentence.
 */
export function t(key, vars) {
  const template = pick(key, vars);
  if (typeof template !== 'string') return template;
  if (!vars) return template;
  const parts = template.split(/\{(\w+)\}/);
  let rich = false;
  const out = parts.map((part, i) => {
    if (i % 2 === 0) return part;
    if (!(part in vars)) return `{${part}}`;
    const value = vars[part];
    if (isValidElement(value)) { rich = true; return value; }
    return isolate(typeof value === 'number' ? fmtNumber(value) : value);
  });
  return rich ? createElement(Fragment, null, ...out) : out.join('');
}

/** `t` as plain text without isolation marks, for places that are not rendered HTML: document titles, aria-labels, notifications. */
export const tPlain = (key, vars) => String(t(key, vars)).replace(/[\u2066-\u2069]/g, '');

/** lang and dir of the app language, to bring translated text back out of an English content block. */
export const uiLang = () => ({lang: getLang(), dir: isRtl() ? 'rtl' : 'ltr'});

/** Whether a key exists in the current language (no English fallback). */
export const has = key => lookup(DICTIONARIES[getLang()], key) !== undefined;

export const fmtDate = (value, options) => new Date(value).toLocaleDateString(appLocale(), options);
export const fmtTime = (value, options) => new Date(value).toLocaleTimeString(appLocale(), options);
export const fmtDateTime = (value, options) => new Date(value).toLocaleString(appLocale(), options);
export const lower = text => String(text).toLocaleLowerCase(appLocale());

export const dictionaries = DICTIONARIES;

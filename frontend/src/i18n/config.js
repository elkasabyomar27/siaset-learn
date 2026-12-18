/**
 * Language settings. The three Arabic choices that are still open live here, each in one place:
 *
 * 1. Digits: Arabic dates and numbers use `AR_NUMBER_LOCALE`. 'ar-EG-u-nu-latn' keeps Western digits (0-9);
 *    change it to 'ar-EG' for Eastern Arabic digits (٠-٩). Every toLocale* call goes through `appLocale()`.
 * 2. Button voice: every Arabic button and link label is in the `btn` block at the top of ar.js, written in
 *    the masculine singular imperative (ابدأ، افتح، تحقق). To switch voice, rewrite only that block.
 * 3. Font: `AR_FONT` names the Arabic typeface and the stylesheet that loads it. theme.css reads it through
 *    the --font-ar custom property, so changing the font is a change to this object only.
 */
export const AR_NUMBER_LOCALE = 'ar-EG-u-nu-latn';

export const AR_FONT = {
  family: '"IBM Plex Sans Arabic"',
  href: 'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&display=swap',
};

export const LANGUAGES = {
  en: {locale: 'en', dir: 'ltr', name: 'English'},
  ar: {locale: AR_NUMBER_LOCALE, dir: 'rtl', name: 'العربية'},
};

export const DEFAULT_LANG = 'en';
export const STORAGE_KEY = 'siaset.lang';

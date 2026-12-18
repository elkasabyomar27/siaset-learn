import {getLang, languages, setLang, t} from './index.js';

/** One button that switches to the other language. Its label is written in the language it switches to. */
export default function LanguageSwitch({className = ''}) {
  const next = getLang() === 'ar' ? 'en' : 'ar';
  const {name, dir} = languages[next];
  return <button type="button" className={`lang-switch ${className}`.trim()} onClick={() => setLang(next)} aria-label={t('common.switchLanguage', {name})}>
    <span lang={next} dir={dir}>{name}</span>
  </button>;
}

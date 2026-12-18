import {useState} from 'react';
import {DAILY_GOALS} from './goalMath.js';
import {BadgeGrid} from './BadgesUi.jsx';
import {HeartPill} from './HeartsUi.jsx';
import {InstallCard} from './InstallUi.jsx';
import {goalState, heartsState, remindersState, useHearts, useLocalState} from './localState.js';
import {Bell, HeartLine, Speaker, Target} from './icons.jsx';
import {Segmented} from './ui.jsx';
import {useGoal} from './DailyUi.jsx';
import {playSound, setSoundOn, soundOn} from './sound.js';
import {fmtTime, getLang, languages, t} from '../i18n/index.js';
import LanguageSwitch from '../i18n/LanguageSwitch.jsx';

const onOff = on => on ? t('phone.on') : t('phone.off');

function Switch({label, on, onChange, describedBy, disabled}) {
  return <button type="button" role="switch" aria-checked={on} aria-label={label} aria-describedby={describedBy} disabled={disabled} className={`pn-switch${on ? ' is-on' : ''}`} onClick={() => onChange(!on)}><span aria-hidden="true"/></button>;
}

function DailyGoal() {
  const {goal} = useLocalState(goalState);
  const progress = useGoal();
  return <section className="pn-feat" aria-labelledby="pn-goal-h">
    <h2 id="pn-goal-h" className="pn-feat-title"><Target size={22}/>{t('phone.goal.title')}<small>{progress.reached ? t('phone.goal.reached') : t('phone.goal.progress', {xp: progress.xp, goal: progress.goal})}</small></h2>
    <Segmented label={t('phone.goal.label')} value={goal} onChange={value => goalState.set({goal: value})} options={DAILY_GOALS.map(value => [value, <bdi key={value} dir="ltr">{t('phone.xpAmount', {n: value})}</bdi>])}/>
    <p className="pn-note">{t(goal === 20 ? 'phone.goal.about1' : goal === 40 ? 'phone.goal.about2' : 'phone.goal.about3')}</p>
  </section>;
}

function Reminders() {
  const {on} = useLocalState(remindersState);
  const [message, setMessage] = useState('');
  const supported = typeof Notification !== 'undefined';
  async function change(next) {
    setMessage('');
    if (!next) { remindersState.set({on: false}); return; }
    if (!supported) { setMessage(t('phone.remind.noSupport')); return; }
    const permission = Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission;
    if (permission !== 'granted') { remindersState.set({on: false}); setMessage(t('phone.remind.blocked')); return; }
    remindersState.set({on: true, lastDay: null});
    setMessage(t('phone.remind.enabled'));
  }
  return <section className="pn-feat" aria-labelledby="pn-remind-h">
    <div className="pn-feat-row">
      <h2 id="pn-remind-h" className="pn-feat-title"><Bell size={22}/>{t('phone.remind.title')}<small>{supported ? onOff(on) : t('phone.remind.unavailable')}</small></h2>
      <Switch label={t('phone.remind.title')} on={on} onChange={change} describedBy="pn-remind-note" disabled={!supported}/>
    </div>
    <p className="pn-note" id="pn-remind-note">{t('phone.remind.note')}</p>
    {message && <p className="pn-notice" role="status">{message}</p>}
  </section>;
}

function SoundSetting() {
  const [on, setOn] = useState(soundOn);
  const change = value => { setSoundOn(value); setOn(value); if (value) playSound('correct'); };
  return <section className="pn-feat" aria-labelledby="pn-sound-h">
    <div className="pn-feat-row">
      <h2 id="pn-sound-h" className="pn-feat-title"><Speaker size={22}/>{t('phone.sound.title')}<small>{onOff(on)}</small></h2>
      <Switch label={t('phone.sound.title')} on={on} onChange={change} describedBy="pn-sound-note"/>
    </div>
    <p className="pn-note" id="pn-sound-note">{t('phone.sound.note')}</p>
  </section>;
}

function HeartsSetting() {
  const hearts = useHearts();
  return <section className="pn-feat" aria-labelledby="pn-hearts-h">
    <div className="pn-feat-row">
      <h2 id="pn-hearts-h" className="pn-feat-title"><HeartLine size={22}/>{t('phone.hearts.title')}<small>{onOff(hearts.enabled)}</small></h2>
      <Switch label={t('phone.hearts.title')} on={hearts.enabled} onChange={value => heartsState.setEnabled(value)} describedBy="pn-hearts-note"/>
    </div>
    {hearts.enabled && <p className="pn-hearts-line"><HeartPill/><span>{hearts.count === hearts.max ? t('phone.hearts.full') : hearts.nextAt ? t('phone.hearts.nextAt', {time: fmtTime(hearts.nextAt, {hour: 'numeric', minute: '2-digit'})}) : ''}</span></p>}
    <p className="pn-note" id="pn-hearts-note">{t('phone.hearts.note')}</p>
  </section>;
}

function LanguageSetting() {
  return <section className="pn-feat" aria-labelledby="pn-lang-h">
    <div className="pn-feat-row">
      <h2 id="pn-lang-h" className="pn-feat-title">{t('phone.me.language')}<small>{languages[getLang()].name}</small></h2>
      <LanguageSwitch className="pn-lang-switch"/>
    </div>
    <p className="pn-note">{t('phone.me.languageNote')}</p>
  </section>;
}

/** The Me tab sections for the phone features. */
export default function MeFeatures() {
  return <div className="pn-feats"><LanguageSetting/><DailyGoal/><Reminders/><SoundSetting/><HeartsSetting/><BadgeGrid/><InstallCard/></div>;
}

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

function Switch({label, on, onChange, describedBy, disabled}) {
  return <button type="button" role="switch" aria-checked={on} aria-label={label} aria-describedby={describedBy} disabled={disabled} className={`pn-switch${on ? ' is-on' : ''}`} onClick={() => onChange(!on)}><span aria-hidden="true"/></button>;
}

function DailyGoal() {
  const {goal} = useLocalState(goalState);
  const progress = useGoal();
  return <section className="pn-feat" aria-labelledby="pn-goal-h">
    <h2 id="pn-goal-h" className="pn-feat-title"><Target size={22}/>Daily goal<small>{progress.reached ? 'Reached today' : `${progress.xp} of ${progress.goal} XP today`}</small></h2>
    <Segmented label="Daily XP goal" value={goal} onChange={value => goalState.set({goal: value})} options={DAILY_GOALS.map(value => [value, `${value} XP`])}/>
    <p className="pn-note">About {goal === 20 ? 'one station' : goal === 40 ? 'two stations' : 'three stations'} a day. Saved on this phone.</p>
  </section>;
}

function Reminders() {
  const {on} = useLocalState(remindersState);
  const [message, setMessage] = useState('');
  const supported = typeof Notification !== 'undefined';
  async function change(next) {
    setMessage('');
    if (!next) { remindersState.set({on: false}); return; }
    if (!supported) { setMessage('This browser can’t show notifications.'); return; }
    const permission = Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission;
    if (permission !== 'granted') { remindersState.set({on: false}); setMessage('Notifications are blocked for this site. Allow them in your browser settings to turn reminders on.'); return; }
    remindersState.set({on: true, lastDay: null});
    setMessage('Reminders are on. You will see one the next time you open SiaSet in the evening with your streak at risk.');
  }
  return <section className="pn-feat" aria-labelledby="pn-remind-h">
    <div className="pn-feat-row">
      <h2 id="pn-remind-h" className="pn-feat-title"><Bell size={22}/>Streak reminder<small>{supported ? (on ? 'On' : 'Off') : 'Not available here'}</small></h2>
      <Switch label="Streak reminder" on={on} onChange={change} describedBy="pn-remind-note" disabled={!supported}/>
    </div>
    <p className="pn-note" id="pn-remind-note">If your streak is at risk, a reminder appears when you open or return to SiaSet after 6pm, once a day. It does not arrive while the app is closed: there is no server sending it.</p>
    {message && <p className="pn-notice" role="status">{message}</p>}
  </section>;
}

function SoundSetting() {
  const [on, setOn] = useState(soundOn);
  const change = value => { setSoundOn(value); setOn(value); if (value) playSound('correct'); };
  return <section className="pn-feat" aria-labelledby="pn-sound-h">
    <div className="pn-feat-row">
      <h2 id="pn-sound-h" className="pn-feat-title"><Speaker size={22}/>Sounds<small>{on ? 'On' : 'Off'}</small></h2>
      <Switch label="Sounds" on={on} onChange={change} describedBy="pn-sound-note"/>
    </div>
    <p className="pn-note" id="pn-sound-note">Short sounds for answers, finished stations, hearts and badges. They follow your phone’s volume, and stay silent if it is muted. Saved on this phone.</p>
  </section>;
}

function HeartsSetting() {
  const hearts = useHearts();
  return <section className="pn-feat" aria-labelledby="pn-hearts-h">
    <div className="pn-feat-row">
      <h2 id="pn-hearts-h" className="pn-feat-title"><HeartLine size={22}/>Hearts<small>{hearts.enabled ? 'On' : 'Off'}</small></h2>
      <Switch label="Hearts" on={hearts.enabled} onChange={value => heartsState.setEnabled(value)} describedBy="pn-hearts-note"/>
    </div>
    {hearts.enabled && <p className="pn-hearts-line"><HeartPill/><span>{hearts.count === hearts.max ? 'All hearts full.' : hearts.nextAt ? `Next heart at ${new Date(hearts.nextAt).toLocaleTimeString([], {hour: 'numeric', minute: '2-digit'})}.` : ''}</span></p>}
    <p className="pn-note" id="pn-hearts-note">A wrong answer in a lesson costs a heart; one returns every 30 minutes, and a correct daily review answer gives one back. Turn hearts off to learn without limits (teachers may want that). Saved progress is never lost.</p>
  </section>;
}

/** The Me tab sections for the phone features. */
export default function MeFeatures() {
  return <div className="pn-feats"><DailyGoal/><Reminders/><SoundSetting/><HeartsSetting/><BadgeGrid/><InstallCard/></div>;
}

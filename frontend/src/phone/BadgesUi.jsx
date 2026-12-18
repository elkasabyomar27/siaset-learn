import {useEffect, useRef} from 'react';
import {badgeState, useLocalState} from './localState.js';
import {catalog} from './featureFacts.js';
import {BadgeArt} from './badgeArt.jsx';
import {Sheet} from './ui.jsx';
import {playSound} from './sound.js';
import {fmtDate, t} from '../i18n/index.js';

const dateLabel = day => { try { return fmtDate(new Date(`${day}T12:00:00`), {day: 'numeric', month: 'short', year: 'numeric'}); } catch { return day; } };

/** Badges earned since the learner last saw them, in a sheet. Mounted on the screens that end an effort (station complete, review results). */
export function BadgeSheet() {
  const {unseen} = useLocalState(badgeState);
  const fresh = catalog.filter(badge => unseen.includes(badge.id));
  // One sparkle per set of newly earned badges, not per render.
  const sparkled = useRef('');
  const key = fresh.map(badge => badge.id).join();
  useEffect(() => { if (key && key !== sparkled.current) playSound('badge', 0.9); sparkled.current = key; }, [key]);
  if (!fresh.length) return null;
  const close = () => badgeState.set(state => ({...state, unseen: []}));
  return <Sheet title={String(t('phone.badges.earnedSheet', {count: fresh.length})).replace(/[\u2066-\u2069]/g, '')} onClose={close}>
    <ul className="pn-medal-new">{fresh.map(badge => <li key={badge.id}><BadgeArt art={badge.art} earned size={72}/><div><b>{badge.title}</b><small>{badge.how}</small></div></li>)}</ul>
    <button type="button" className="pn-btn pn-btn--orange" onClick={close}>{t('btn.nice')}</button>
  </Sheet>;
}

/** Every badge: earned ones in colour with their date, locked ones greyed with how to earn them. */
export function BadgeGrid() {
  const {earned} = useLocalState(badgeState);
  const count = catalog.filter(badge => earned[badge.id]).length;
  return <section className="pn-feat" aria-labelledby="pn-badges-h">
    <h2 id="pn-badges-h" className="pn-feat-title">{t('phone.badges.title')}<small>{t('phone.badges.count', {n: count, m: catalog.length})}</small></h2>
    <ul className="pn-medals">{catalog.map(badge => {
      const day = earned[badge.id];
      return <li key={badge.id} className={`pn-medal${day ? ' is-earned' : ''}`}>
        <BadgeArt art={badge.art} earned={!!day} size={56}/>
        <b>{badge.title}</b>
        <small>{day ? t('phone.badges.earnedOn', {date: dateLabel(day)}) : badge.how}</small>
        <span className="pn-sr">{day ? t('phone.badges.earned') : t('phone.badges.locked')}</span>
      </li>;
    })}</ul>
  </section>;
}

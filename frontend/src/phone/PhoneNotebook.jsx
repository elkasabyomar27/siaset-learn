import {useState} from 'react';
import {Link} from 'react-router';
import {allTopics as topics, modules} from '../features/transposable-elements/curriculum/modules.js';
import {topicHref} from '../features/transposable-elements/curriculum/lessons.js';
import {useProgress} from '../features/transposable-elements/useProgress.js';
import {progressRepository} from '../features/transposable-elements/progressRepository.js';
import PersistenceStatus from '../features/transposable-elements/PersistenceStatus.jsx';
import {progressSummary, topicCompleted} from '../features/transposable-elements/learnerRecords.js';
import {scoreAssessment} from '../features/transposable-elements/assessment.js';
import {journeyStops} from '../features/transposable-elements/journey.js';
import {fieldSummaries, chapterBadges} from '../ui/labData.js';
import {Framed, StatsStrip} from './chrome.jsx';
import {Check} from './icons.jsx';
import {t as tr} from '../i18n/index.js';

/** The notebook / progress page on a phone. Same records and the same two repository calls (refresh, reset attempts) as the desktop dashboard. */
export default function PhoneNotebook() {
  const [confirm, setConfirm] = useState(false), [message, setMessage] = useState('');
  const {progress, labs, attempts} = useProgress();
  const summary = progressSummary(topics, progress, labs), latest = attempts.at(-1);
  const stops = journeyStops(progress, labs, '/notebook'), byField = fieldSummaries(stops), badges = chapterBadges(stops);
  const lessons = topics.filter(t => t.learning.kind === 'lesson').length, guided = topics.filter(t => t.learning.kind === 'laboratory').length;
  return <Framed><main className="pn-screen">
    <header className="pn-screen-head">
      <div><p className="pn-eyebrow">{tr('phone.notebook.eyebrow')}</p><h1 className="pn-title">{tr('phone.notebook.title')}</h1></div>
      <StatsStrip compact/>
    </header>
    <div className="pn-persist"><PersistenceStatus/></div>

    <section className="pn-hero" aria-label={tr('phone.notebook.summary')}>
      <div className="pn-metric-grid">
        <div><b><bdi dir="ltr">{summary.completed}/{summary.total}</bdi></b><span>{tr('phone.notebook.topicsDone')}</span></div>
        <div><b><bdi dir="ltr">{summary.percentage}%</bdi></b><span>{tr('phone.notebook.completion')}</span></div>
        <div><b>{attempts.length}</b><span>{tr('phone.notebook.attempts')}</span></div>
      </div>
      <div className="pn-bar" role="progressbar" aria-label={tr('phone.notebook.completion')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={summary.percentage}><span style={{width: `${summary.percentage}%`}}/></div>
    </section>
    <p className="pn-note">Denominator: all {summary.total} topics across {modules.length} modules = {lessons} interactive lessons plus {guided} guided laboratories. Sandbox activity and assessment scores do not complete topics. Not a secure certification. Past lab visits are not counted without a newly recorded completed review.</p>

    <section aria-labelledby="pn-fields-h"><h2 id="pn-fields-h" className="pn-section-title">{tr('phone.notebook.byField')}</h2>
      <div className="pn-tiles2">{byField.map(f => <div key={f.id} className="pn-tile2"><span>{f.title}</span><b>{f.done} / {f.total}</b><small>{f.modules} {f.modules === 1 ? 'module' : 'modules'}</small></div>)}
        <div className="pn-tile2 is-placeholder"><span>{tr('phone.notebook.nextField')}</span><small>{tr('phone.notebook.nextFieldNote')}</small></div></div></section>

    <section aria-labelledby="badges-h"><h2 id="badges-h" className="pn-section-title">{tr('phone.notebook.chapterBadges')}</h2>
      <p className="pn-note">{tr('phone.notebook.badgeNote')}</p>
      <ul className="pn-rows">{badges.map(b => <li key={b.id} className={`pn-row-card${b.earned ? ' is-earned' : ''}`}>
        <span className={`pn-badge${b.earned ? ' is-earned' : ''}`} aria-hidden="true">{b.earned ? <Check size={18} stroke="#fff"/> : null}</span>
        <div><b lang="en" dir="auto">{b.title}</b><small>{b.earned ? tr('phone.notebook.earned') : tr('phone.notebook.toGo', {left: b.total - b.done, total: b.total})}</small></div></li>)}</ul></section>

    <section className="pn-card" aria-labelledby="pn-miles-h"><h2 id="pn-miles-h" className="pn-section-title">{tr('phone.notebook.milestones')}</h2>
      <ul className="pn-ticks">
        <li className={summary.completed >= 1 ? 'is-done' : ''}>{tr('phone.notebook.m1', {state: summary.completed >= 1 ? tr('phone.notebook.achieved') : tr('phone.notebook.inProgress')})}</li>
        <li className={labs.tn5 && labs.tn3 ? 'is-done' : ''}>{tr('phone.notebook.m2', {state: labs.tn5 && labs.tn3 ? tr('phone.notebook.achieved') : tr('phone.notebook.inProgress')})}</li>
        <li className={summary.completed === summary.total ? 'is-done' : ''}>{tr('phone.notebook.m3', {state: summary.completed === summary.total ? tr('phone.notebook.achieved') : tr('phone.notebook.inProgress')})}</li>
      </ul>
      <h3 className="pn-label">{tr('phone.notebook.latest')}</h3>
      {latest ? <p className="pn-body"><bdi dir="ltr">{scoreAssessment(latest.answers).correct}/{scoreAssessment(latest.answers).total}</bdi> · <bdi dir="ltr">{latest.date}</bdi></p> : <p className="pn-body">{tr('phone.notebook.noAttempt')}</p>}
      <div className="pn-actions">
        <button type="button" className="pn-btn pn-btn--ghost" onClick={() => progressRepository.refresh()}>{tr('btn.refreshLocal')}</button>
        <button type="button" className="pn-btn pn-btn--ghost" onClick={() => setConfirm(true)}>{tr('btn.resetAttempts')}</button>
      </div>
      {confirm && <div className="pn-confirm" role="group" aria-label={tr('phone.notebook.confirmReset')}>
        <p className="pn-body">{tr('phone.notebook.resetBody')}</p>
        <button type="button" className="pn-btn pn-btn--red" onClick={() => {
          const ok = progressRepository.resetAttempts();
          setMessage(ok ? tr('phone.notebook.resetDone') : tr('phone.notebook.resetTemp'));
          setConfirm(false);
        }}>{tr('btn.confirmRemoveAttempts')}</button>
        <button type="button" className="pn-btn pn-btn--ghost" onClick={() => setConfirm(false)}>{tr('btn.cancel')}</button>
      </div>}
      {message && <p className="pn-note" role="status">{message}</p>}
    </section>

    <div className="pn-actions">
      <Link className="pn-btn pn-btn--ghost" to="/lab">{tr('btn.backToLabRoom')}</Link>
      <Link className="pn-btn pn-btn--orange" to="/practice">{tr('btn.practiceAssessments')}</Link>
    </div>

    <p className="pn-note">{tr('phone.notebook.chooseTopic')}</p>
    {modules.map((module, m) => { const own = progressSummary(module.topics, progress, labs); return <section key={module.id} aria-labelledby={`progress-${module.id}`}>
      <h2 id={`progress-${module.id}`} className="pn-section-title">{tr('phone.practice.moduleN', {n: m + 1})} · <span lang="en">{module.title}</span> <small>{tr('phone.notebook.doneOf', {done: own.completed, total: own.total})}</small></h2>
      <ol className="pn-rows">{module.topics.map(t => { const done = topicCompleted(t, progress, labs); return <li key={t.id}><Link className={`pn-row-card pn-row-link${done ? ' is-earned' : ''}`} to={topicHref(t)}>
        <span className="pn-num">{t.order}</span>
        <div><b lang="en" dir="auto">{t.title}</b><small>{done ? tr('phone.notebook.completed') : t.learning.kind === 'laboratory' ? tr('phone.notebook.notRecorded') : tr('phone.notebook.incomplete')}</small></div></Link></li>; })}</ol></section>; })}
  </main></Framed>;
}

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

/** The notebook / progress page on a phone. Same records and the same two repository calls (refresh, reset attempts) as the desktop dashboard. */
export default function PhoneNotebook() {
  const [confirm, setConfirm] = useState(false), [message, setMessage] = useState('');
  const {progress, labs, attempts} = useProgress();
  const summary = progressSummary(topics, progress, labs), latest = attempts.at(-1);
  const stops = journeyStops(progress, labs, '/notebook'), byField = fieldSummaries(stops), badges = chapterBadges(stops);
  const lessons = topics.filter(t => t.learning.kind === 'lesson').length, guided = topics.filter(t => t.learning.kind === 'laboratory').length;
  return <Framed><main className="pn-screen">
    <header className="pn-screen-head">
      <div><p className="pn-eyebrow">Your notebook</p><h1 className="pn-title">Your learning progress</h1></div>
      <StatsStrip compact/>
    </header>
    <div className="pn-persist"><PersistenceStatus/></div>

    <section className="pn-hero" aria-label="Summary">
      <div className="pn-metric-grid">
        <div><b>{summary.completed}/{summary.total}</b><span>Topics completed</span></div>
        <div><b>{summary.percentage}%</b><span>Curriculum completion</span></div>
        <div><b>{attempts.length}</b><span>Assessment attempts</span></div>
      </div>
      <div className="pn-bar" role="progressbar" aria-label="Curriculum completion" aria-valuemin={0} aria-valuemax={100} aria-valuenow={summary.percentage}><span style={{width: `${summary.percentage}%`}}/></div>
    </section>
    <p className="pn-note">Denominator: all {summary.total} topics across {modules.length} modules = {lessons} interactive lessons plus {guided} guided laboratories. Sandbox activity and assessment scores do not complete topics. Not a secure certification. Past lab visits are not counted without a newly recorded completed review.</p>

    <section aria-labelledby="pn-fields-h"><h2 id="pn-fields-h" className="pn-section-title">Progress by field</h2>
      <div className="pn-tiles2">{byField.map(f => <div key={f.id} className="pn-tile2"><span>{f.title}</span><b>{f.done} / {f.total}</b><small>{f.modules} {f.modules === 1 ? 'module' : 'modules'}</small></div>)}
        <div className="pn-tile2 is-placeholder"><span>Next field</span><small>Shows up here when it joins the lab.</small></div></div></section>

    <section aria-labelledby="badges-h"><h2 id="badges-h" className="pn-section-title">Chapter badges</h2>
      <p className="pn-note">A badge is earned when every station in a chapter is completed.</p>
      <ul className="pn-rows">{badges.map(b => <li key={b.id} className={`pn-row-card${b.earned ? ' is-earned' : ''}`}>
        <span className={`pn-badge${b.earned ? ' is-earned' : ''}`} aria-hidden="true">{b.earned ? <Check size={18} stroke="#fff"/> : null}</span>
        <div><b>{b.title}</b><small>{b.earned ? 'Earned' : `${b.total - b.done} of ${b.total} stations to go`}</small></div></li>)}</ul></section>

    <section className="pn-card" aria-labelledby="pn-miles-h"><h2 id="pn-miles-h" className="pn-section-title">Learning milestones</h2>
      <ul className="pn-ticks">
        <li className={summary.completed >= 1 ? 'is-done' : ''}>{summary.completed >= 1 ? 'Achieved' : 'In progress'}: first completed topic</li>
        <li className={labs.tn5 && labs.tn3 ? 'is-done' : ''}>{labs.tn5 && labs.tn3 ? 'Achieved' : 'In progress'}: both guided mechanisms reviewed</li>
        <li className={summary.completed === summary.total ? 'is-done' : ''}>{summary.completed === summary.total ? 'Achieved' : 'In progress'}: full curriculum reviewed</li>
      </ul>
      <h3 className="pn-label">Latest cumulative score</h3>
      {latest ? <p className="pn-body">{scoreAssessment(latest.answers).correct}/{scoreAssessment(latest.answers).total} · {latest.date}</p> : <p className="pn-body">No submitted assessment yet.</p>}
      <div className="pn-actions">
        <button type="button" className="pn-btn pn-btn--ghost" onClick={() => progressRepository.refresh()}>Refresh local records</button>
        <button type="button" className="pn-btn pn-btn--ghost" onClick={() => setConfirm(true)}>Reset assessment attempts only</button>
      </div>
      {confirm && <div className="pn-confirm" role="group" aria-label="Confirm reset">
        <p className="pn-body">This resets cumulative assessment history shown by SIASET. Lessons, guided records and sandbox sessions are unaffected.</p>
        <button type="button" className="pn-btn pn-btn--red" onClick={() => {
          const ok = progressRepository.resetAttempts();
          setMessage(ok ? 'Assessment history reset.' : 'Assessment history reset temporarily. Reloading or closing the page can restore unsaved records.');
          setConfirm(false);
        }}>Confirm removal of assessment attempts</button>
        <button type="button" className="pn-btn pn-btn--ghost" onClick={() => setConfirm(false)}>Cancel</button>
      </div>}
      {message && <p className="pn-note" role="status">{message}</p>}
    </section>

    <div className="pn-actions">
      <Link className="pn-btn pn-btn--ghost" to="/lab">Back to the lab room</Link>
      <Link className="pn-btn pn-btn--orange" to="/practice">Practice with the module assessments</Link>
    </div>

    <p className="pn-note">Choose a topic below to continue or revisit it. Assessment practice is separate from topic completion.</p>
    {modules.map((module, m) => { const own = progressSummary(module.topics, progress, labs); return <section key={module.id} aria-labelledby={`progress-${module.id}`}>
      <h2 id={`progress-${module.id}`} className="pn-section-title">Module {m + 1} · {module.title} <small>{own.completed}/{own.total} completed</small></h2>
      <ol className="pn-rows">{module.topics.map(t => { const done = topicCompleted(t, progress, labs); return <li key={t.id}><Link className={`pn-row-card pn-row-link${done ? ' is-earned' : ''}`} to={topicHref(t)}>
        <span className="pn-num">{t.order}</span>
        <div><b>{t.title}</b><small>{done ? 'Completed' : t.learning.kind === 'laboratory' ? 'Guided review not recorded' : 'Incomplete — continue lesson'}</small></div></Link></li>; })}</ol></section>; })}
  </main></Framed>;
}

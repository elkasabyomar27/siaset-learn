import {useEffect, useMemo, useRef, useState} from 'react';
import {Link} from 'react-router';
import {useProgress} from '../features/transposable-elements/useProgress.js';
import {nextStationAfter, unitOf} from './pathModel.js';
import {useXp} from './xp.js';
import {Book, Flask, Helix, Spark} from './icons.jsx';
import SourcesSheet from './SourcesSheet.jsx';

const BURST = [
  ['M40 60l14 8', '#F5B75E'], ['M330 50l-12 12', '#68D9D1'], ['M70 190l16-4', '#68D9D1'], ['M312 180l14 10', '#F5B75E'],
  ['M200 26v14', '#68D9D1'], ['M110 110l-10 12', '#176D80'], ['M290 112l10 12', '#176D80'],
];

/** The celebration screen. Every number on it comes from the learner's real records. */
export default function StationComplete({topic, module, session, lesson, onReset}) {
  const [sources, setSources] = useState(false);
  const {progress, labs} = useProgress();
  const {streak} = useXp();
  const lab = topic.learning?.kind === 'laboratory';
  const unit = useMemo(() => unitOf(topic.id, progress, labs), [topic.id, progress, labs]);
  const next = useMemo(() => nextStationAfter(topic.id, progress, labs), [topic.id, progress, labs]);
  const heading = useRef(null);
  useEffect(() => { heading.current?.focus({preventScroll: true}); window.scrollTo({top: 0, behavior: 'instant'}); }, []);

  const check = lab ? ['Lab', 'Saved'] : session.answered === 0 ? ['Check', 'Reviewed'] : session.wrong === 0 ? ['Check', 'First try'] : ['Check', session.wrong === 1 ? '1 retry' : `${session.wrong} retries`];
  const practice = Object.values(session.practice ?? {}).filter(item => item.right);
  const assessment = module.id === 'transposable-elements' ? '/learn/transposable-elements/assessment' : `/learn/transposable-elements/assessment?module=${module.id}`;
  const NextIcon = next?.learning.kind === 'laboratory' ? Flask : Book;
  return <div className="pn-complete">
    <svg className="pn-burst" viewBox="0 0 390 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true" focusable="false">
      <g strokeLinecap="round" strokeWidth="6" fill="none">{BURST.map(([d, stroke], i) => <path key={d} d={d} stroke={stroke} style={{animationDelay: `${i * 60}ms`}}/>)}</g>
    </svg>
    <div className="pn-disc"><img src="/branding/siaset-monogram-dark.svg" alt="" width="92" height="92"/></div>
    <h1 className="pn-complete-title" ref={heading} tabIndex={-1}>Station complete</h1>
    <p className="pn-complete-sub">{topic.title}</p>
    <div className="pn-tiles">
      <div className="pn-tile pn-tile--cyan"><p>{check[0]}</p><b>{check[1]}</b></div>
      <div className="pn-tile pn-tile--amber"><p>Unit {unit?.index ?? 1}</p><b>{unit ? `${unit.done} of ${unit.stops.length} done` : 'Done'}</b></div>
      {practice.length > 0 && <div className="pn-tile pn-tile--wide"><p>Practice</p><b>{practice.filter(item => item.first).length} of {practice.length} first try</b></div>}
    </div>
    <div className="pn-gains" aria-label="Rewards">
      <span><Spark size={18} stroke="#68D9D1"/><b>{session.xp > 0 ? `+${session.xp} XP` : 'No new XP'}</b></span>
      <span><Helix size={18} stroke="#F5B75E"/><b>{streak > 0 ? `${streak} day streak` : 'No streak yet'}</b></span>
    </div>
    <div className="pn-next">
      <span className="pn-next-icon">{next ? <NextIcon size={22} stroke="#68D9D1"/> : <Helix size={22} stroke="#68D9D1"/>}</span>
      <div><p>{next ? 'Up next' : 'Module finished'}</p><b>{next ? next.title : `That was the last station in ${module.title}`}</b></div>
    </div>
    <div className="pn-complete-actions">
      {next ? <Link className="pn-btn pn-btn--orange" to={next.href}>Start next station</Link> : <Link className="pn-btn pn-btn--orange" to={assessment}>Practice this module</Link>}
      <Link className="pn-complete-back" to={module.basePath}>Back to the path</Link>
      {lesson && <button type="button" className="pn-complete-more" onClick={() => setSources(true)}>Limits and sources</button>}
    </div>
    {sources && lesson && <SourcesSheet topic={topic} lesson={lesson} onClose={() => setSources(false)} onReset={onReset}/>}
  </div>;
}

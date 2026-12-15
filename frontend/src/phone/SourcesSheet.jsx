import {Link} from 'react-router';
import PersistenceStatus from '../features/transposable-elements/PersistenceStatus.jsx';
import LessonReset from '../features/transposable-elements/components/LessonReset.jsx';
import references from '../features/transposable-elements/profiles/references.json';
import {Sheet} from './ui.jsx';

/** What the old "Limits and sources" step held: the lesson's limitations, its references and the reset action. */
export default function SourcesSheet({topic, lesson, onClose, onReset}) {
  const list = lesson.references.map(id => references.find(item => item.id === id)).filter(Boolean);
  return <Sheet title="Limits and sources" onClose={onClose} tall>
    <div className="pn-sources">
      <p className="pn-body">{lesson.limitations}</p>
      <div className="pn-card">
        <p className="pn-card-title">Reading these models</p>
        <ul className="pn-notes">
          <li>Diagrams are ordered teaching annotations: layout and spacing are schematic, not sequence, scale or molecular motion.</li>
          <li>Progress records your current answers. It is not an instructor-certified assessment.</li>
        </ul>
      </div>
      {list.length > 0 && <div className="pn-refs">{list.map(item => <a key={item.id} href={item.url} target="_blank" rel="noreferrer">{item.citation}<small>{item.verification}</small></a>)}</div>}
      {lesson.id === 'dna-diversity' && <div className="pn-links"><Link className="pn-btn pn-btn--ghost" to="/lab/transposable-elements?experiment=tn5">Launch Tn5</Link><Link className="pn-btn pn-btn--ghost" to="/lab/transposable-elements?experiment=tn3">Launch Tn3</Link></div>}
      <div className="pn-persist"><PersistenceStatus/></div>
      <LessonReset key={lesson.id} title={topic.title} onReset={onReset}/>
    </div>
  </Sheet>;
}

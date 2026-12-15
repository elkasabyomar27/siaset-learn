import {Link, useNavigate} from 'react-router';
import {Heart, HeartLine} from './icons.jsx';
import {useDailyReview} from './dailyReview.js';
import {useHearts} from './localState.js';
import {Sheet} from './ui.jsx';

/** Hearts left, as a small chip. Renders nothing when the learner has turned hearts off. */
export function HeartPill({className = ''}) {
  const hearts = useHearts();
  if (!hearts.enabled) return null;
  const Icon = hearts.count > 0 ? Heart : HeartLine;
  return <span className={`pn-chip pn-chip--hearts${hearts.count === 0 ? ' is-empty' : ''} ${className}`} role="img" aria-label={`${hearts.count} of ${hearts.max} hearts`}>
    <Icon size={16}/><b>{hearts.count}</b>
  </span>;
}

const clock = ms => new Date(ms).toLocaleTimeString([], {hour: 'numeric', minute: '2-digit'});

/** Shown when a wrong answer used the last heart. Reading and finished stations stay open; saved progress is untouched. */
export function OutOfHearts({backTo}) {
  const hearts = useHearts();
  const navigate = useNavigate();
  const {status} = useDailyReview();
  const minutes = hearts.nextAt ? Math.max(1, Math.ceil((hearts.nextAt - Date.now()) / 60000)) : 0;
  return <Sheet title="Out of hearts" onClose={() => navigate(backTo)}>
    <p className="pn-body">{hearts.nextAt ? `Your next heart arrives at ${clock(hearts.nextAt)}, in about ${minutes} minute${minutes === 1 ? '' : 's'}.` : 'A heart just came back.'} Hearts return one every 30 minutes. Your progress is saved, and you can still read the intro or open a finished station.</p>
    <div className="pn-actions">
      {status === 'ready' && <Link className="pn-btn pn-btn--orange" to="/review">Do a quick review to earn hearts</Link>}
      {status === 'done' && <p className="pn-note">Today’s review is done. Come back tomorrow for another.</p>}
      {status === 'locked' && <p className="pn-note">Finish a station to unlock the daily review.</p>}
      <Link className="pn-btn pn-btn--ghost" to={backTo}>Back to the path</Link>
    </div>
  </Sheet>;
}

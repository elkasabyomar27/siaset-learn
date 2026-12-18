import {Link, useNavigate} from 'react-router';
import {Heart, HeartLine} from './icons.jsx';
import {useDailyReview} from './dailyReview.js';
import {useHearts} from './localState.js';
import {Sheet} from './ui.jsx';
import {fmtTime, t} from '../i18n/index.js';

/** Hearts left, as a small chip. Renders nothing when the learner has turned hearts off. */
export function HeartPill({className = ''}) {
  const hearts = useHearts();
  if (!hearts.enabled) return null;
  const Icon = hearts.count > 0 ? Heart : HeartLine;
  return <span className={`pn-chip pn-chip--hearts${hearts.count === 0 ? ' is-empty' : ''} ${className}`} role="img" aria-label={t('phone.hearts.pill', {n: hearts.count, max: hearts.max})}>
    <Icon size={16}/><b>{hearts.count}</b>
  </span>;
}

const clock = ms => fmtTime(ms, {hour: 'numeric', minute: '2-digit'});

/** Shown when a wrong answer used the last heart. Reading and finished stations stay open; saved progress is untouched. */
export function OutOfHearts({backTo}) {
  const hearts = useHearts();
  const navigate = useNavigate();
  const {status} = useDailyReview();
  const minutes = hearts.nextAt ? Math.max(1, Math.ceil((hearts.nextAt - Date.now()) / 60000)) : 0;
  return <Sheet title={t('phone.hearts.outTitle')} onClose={() => navigate(backTo)}>
    <p className="pn-body">{hearts.nextAt ? t('phone.hearts.arrives', {time: clock(hearts.nextAt), count: minutes}) : t('phone.hearts.cameBack')} {t('phone.hearts.rest')}</p>
    <div className="pn-actions">
      {status === 'ready' && <Link className="pn-btn pn-btn--orange" to="/review">{t('btn.earnHearts')}</Link>}
      {status === 'done' && <p className="pn-note">{t('phone.hearts.reviewDone')}</p>}
      {status === 'locked' && <p className="pn-note">{t('phone.hearts.reviewLocked')}</p>}
      <Link className="pn-btn pn-btn--ghost" to={backTo}>{t('btn.backToPath')}</Link>
    </div>
  </Sheet>;
}

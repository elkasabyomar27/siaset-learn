import {createPortal} from 'react-dom';
import {t} from '../i18n/index.js';

/** Generic, setting-free previews for a station's empty start screen. They never read the experiment's state. */
const Strand = () => <svg className="pn-fit-prev" viewBox="0 0 240 120" aria-hidden="true" focusable="false">
  {[0, 1].map(k => <path key={k} d={k ? 'M10 60 C50 10 90 10 120 60 S190 110 230 60' : 'M10 60 C50 110 90 110 120 60 S190 10 230 60'} fill="none" stroke={k ? 'var(--orange)' : 'var(--teal)'} strokeWidth="5" strokeLinecap="round"/>)}
  {[34, 62, 90, 120, 150, 178, 206].map(x => <line key={x} x1={x} x2={x} y1={x < 120 ? 38 : 82} y2={x < 120 ? 82 : 38} stroke="var(--navy)" strokeOpacity=".5" strokeWidth="3" strokeLinecap="round"/>)}
</svg>;

const LADDER = [18, 30, 44, 60, 78, 98, 120];
/** An empty gel tray: wells along the top, one ladder lane and five empty lanes. */
const GelTray = () => <svg className="pn-fit-prev" viewBox="0 0 240 170" aria-hidden="true" focusable="false">
  <rect x="6" y="6" width="228" height="158" rx="14" fill="var(--subtle)" stroke="var(--teal)" strokeWidth="3"/>
  <text x="16" y="24" fontSize="12" fontWeight="700" fill="var(--muted)">−</text>
  <text x="16" y="158" fontSize="12" fontWeight="700" fill="var(--muted)">+</text>
  {[0, 1, 2, 3, 4, 5].map(i => <g key={i}>
    <rect x={38 + i * 32} y="26" width="22" height="130" rx="3" fill="var(--surface)" opacity=".7"/>
    <rect x={40 + i * 32} y="22" width="18" height="9" rx="2" fill="var(--navy)" opacity=".55"/>
  </g>)}
  {LADDER.map(y => <rect key={y} x="40" y={40 + y} width="18" height="3.5" rx="1.5" fill="var(--orange)"/>)}
</svg>;

/** A kernel, not yet grown: a dashed outline with a few empty cells. */
const Kernel = () => <svg className="pn-fit-prev" viewBox="0 0 240 150" aria-hidden="true" focusable="false">
  <ellipse cx="120" cy="75" rx="62" ry="68" fill="var(--subtle)" stroke="var(--teal)" strokeWidth="4" strokeDasharray="9 7"/>
  {[[100, 50], [138, 58], [112, 86], [146, 96], [96, 112]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="8" fill="none" stroke="var(--border)" strokeWidth="3" strokeDasharray="4 4"/>)}
</svg>;

export const PREVIEWS = {strand: Strand, gel: GelTray, kernel: Kernel};

/** What the start screen shows before the experiment has anything to draw: a faint generic picture and the challenge. */
export function EmptyState({root, preview, challenge, hint}) {
  const Picture = PREVIEWS[preview] ?? Strand;
  return createPortal(<div className="pn-fit-empty" data-pn="empty">
    <Picture/>
    <p className="pn-fit-challenge">{challenge || hint}</p>
    {challenge && hint && <p className="pn-fit-hint">{hint}</p>}
  </div>, root);
}

/** Goals as a small progress ring and a count. */
export function GoalRing({n, total}) {
  const r = 8.5, c = 2 * Math.PI * r;
  return <svg className="pn-fit-ring" viewBox="0 0 22 22" aria-hidden="true" focusable="false">
    <circle cx="11" cy="11" r={r} fill="none" stroke="var(--navy-tint)" strokeWidth="3.5"/>
    <circle cx="11" cy="11" r={r} fill="none" stroke="var(--cyan)" strokeWidth="3.5" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - (total ? n / total : 0))} transform="rotate(-90 11 11)"/>
  </svg>;
}

const TONE = {permitted: 'good', interrupted: 'bad', reduced: 'warn', unchanged: '', undetermined: ''};

/** Phone-only pictures drawn from what the experiment already shows (see overlayOf in StationFit.jsx). All are aria-hidden: the
 *  experiment's own text stays in the DOM for screen readers. */
export function Overlay({root, spec, challenge}) {
  const [kind, ...rest] = spec.split(':');
  if (kind === 'slots') {
    const [n, total] = rest.map(Number);
    return createPortal(<div className={`pn-fit-slots${n > 0 ? ' pn-fit-slots--used' : ''}`} data-pn="overlay" data-pn-kind="slots" aria-hidden="true">
      {Array.from({length: total}, (_, i) => <span key={i} className={`pn-fit-slot${i < n ? ' is-filled' : i === n ? ' is-next' : ''}`}>{i < n ? '✓' : i === n ? <>+<small>{t('phone.step.addPart')}</small></> : '+'}</span>)}
    </div>, root);
  }
  if (kind === 'meter') {
    const rows = [['A260', rest[0]], ['A280', rest[1]], ['A230', rest[2]]];
    return createPortal(<div className="pn-fit-meter" data-pn="overlay" data-pn-kind="meter" aria-hidden="true">
      <svg className="pn-fit-cuv" viewBox="0 0 44 96" focusable="false">
        <clipPath id="pn-fit-cuv-clip"><path d="M9 6h26v62q0 16-13 20q-13-4-13-20Z"/></clipPath>
        <rect x="9" y="38" width="26" height="60" fill="var(--cyan)" opacity=".55" clipPath="url(#pn-fit-cuv-clip)"/>
        <path d="M9 6h26v62q0 16-13 20q-13-4-13-20Z" fill="none" stroke="var(--navy)" strokeWidth="3"/>
        <line x1="6" x2="38" y1="6" y2="6" stroke="var(--navy)" strokeWidth="3" strokeLinecap="round"/>
      </svg>
      <div className="pn-fit-meter-rows">
        {rows.map(([k, v]) => <div key={k} className="pn-fit-meter-row"><span>{k}</span><span className="pn-fit-meter-bar"><i style={{width: `${Math.min(100, Number(v) / 1.2 * 100)}%`}}/></span><b>{v}</b></div>)}
        <small>{t('phone.step.absorbance')}</small>
      </div>
      {challenge && <p className="pn-fit-challenge">{challenge}</p>}
    </div>, root);
  }
  if (kind === 'genes') {
    return createPortal(<div className="pn-fit-genes" data-pn="overlay" data-pn-kind="genes" aria-hidden="true">
      {rest.join(':').split(';').map(item => {
        const [gene, icon, status, tone] = item.split('|');
        return <span key={gene} className="pn-fit-gene" data-tone={TONE[tone] ?? ''}><b>{gene}</b><span>{icon} {status}</span></span>;
      })}
    </div>, root);
  }
  return null;
}

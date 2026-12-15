import {createPortal} from 'react-dom';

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

export const PREVIEWS = {strand: Strand, gel: GelTray};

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

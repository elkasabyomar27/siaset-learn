// Inline SVG icons for the phone shell. Decorative: every one is aria-hidden; the control around it carries the name.
const base = {viewBox: '0 0 24 24', fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, focusable: 'false'};
const icon = (paths, defaults = {}) => function Icon({size = 22, stroke = 'currentColor', width = defaults.width ?? 2.4, ...rest}) {
  return <svg {...base} width={size} height={size} stroke={stroke} strokeWidth={width} {...rest}>{paths}</svg>;
};
export const Check = icon(<path d="M5 12.5l4.5 4.5L19 7.5"/>, {width: 3});
export const Close = icon(<path d="M6 6l12 12M18 6L6 18"/>, {width: 2.6});
export const Chevron = icon(<path d="M6 9l6 6 6-6"/>, {width: 2.5});
export const Book = icon(<><path d="M4 5h6a2 2 0 0 1 2 2v13a2 2 0 0 0-2-2H4z"/><path d="M20 5h-6a2 2 0 0 0-2 2v13a2 2 0 0 1 2-2h6z"/></>);
export const Flask = icon(<><path d="M9 3h6"/><path d="M10 3v6l-5 9a2 2 0 0 0 1.8 3h10.4a2 2 0 0 0 1.8-3l-5-9V3"/><path d="M7.5 15h9"/></>);
export const FlaskLine = icon(<><path d="M9 3h6"/><path d="M10 3v6l-5 9a2 2 0 0 0 1.8 3h10.4a2 2 0 0 0 1.8-3l-5-9V3"/></>, {width: 2.2});
export const Star = icon(<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z"/>);
export const Helix = icon(<><path d="M7 3c0 6 10 6 10 12s-10 3-10 6"/><path d="M17 3c0 6-10 6-10 12s10 3 10 6"/></>);
export const Bars = icon(<><path d="M4 19V9"/><path d="M10 19V5"/><path d="M16 19v-7"/><path d="M22 19H2"/></>, {width: 2.2});
export const People = icon(<><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8"/><path d="M18 14.8c1.8.7 3 2.4 3.5 5.2"/></>, {width: 2.2});
export const Person = icon(<><circle cx="12" cy="8" r="4"/><path d="M4 21c1-4.4 4.2-6.5 8-6.5s7 2.1 8 6.5"/></>, {width: 2.2});
export const Cross = icon(<path d="M6 6l12 12M18 6L6 18"/>, {width: 3});
export const Back = icon(<path d="M15 5l-7 7 7 7"/>, {width: 2.6});
// A short run of a helix with a spark: the streak and XP mark (no flame, no mascot).
export const Spark = icon(<><path d="M5 3c0 5 8 5 8 10s-8 3-8 8"/><path d="M13 3c0 5-8 5-8 10"/><path d="M18.5 4.5l.9 2 2 .9-2 .9-.9 2-.9-2-2-.9 2-.9z" fill="currentColor" strokeWidth="1"/></>, {width: 2.2});
export const Plus = icon(<path d="M12 5v14M5 12h14"/>, {width: 3});
export const Copy = icon(<><rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M5 15V6a2 2 0 0 1 2-2h8"/></>, {width: 2.2});
export const Clip = icon(<path d="M20 11.5l-8 8a5 5 0 0 1-7-7l8.5-8.5a3.2 3.2 0 0 1 4.5 4.5L9.5 17a1.4 1.4 0 0 1-2-2L15 7.5"/>, {width: 2.1});
export const Play = icon(<path d="M8 5l11 7-11 7z" fill="currentColor"/>, {width: 2});
export const Up = icon(<path d="M6 15l6-6 6 6"/>, {width: 2.6});
export const Down = icon(<path d="M6 9l6 6 6-6"/>, {width: 2.6});
export const Trash = icon(<><path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6 7l1 13h10l1-13"/></>, {width: 2.2});
export const Pencil = icon(<><path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19z"/><path d="M14 7l3 3"/></>, {width: 2.2});
export const Eye = icon(<><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></>, {width: 2.1});
export const EyeOff = icon(<><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/><path d="M4 4l16 16"/></>, {width: 2.1});
export const Cap = icon(<><path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11.5V16c0 1.2 2.7 3 6 3s6-1.8 6-3v-4.5"/></>, {width: 2.1});
// The four live-quiz answer shapes: a second cue next to the colour.
export const Shape = ({kind, size = 22, ...rest}) => <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" focusable="false" fill="currentColor" {...rest}>
  {kind === 0 ? <path d="M12 3l10 18H2z"/> : kind === 1 ? <path d="M12 2l10 10-10 10L2 12z"/> : kind === 2 ? <circle cx="12" cy="12" r="10"/> : <rect x="3" y="3" width="18" height="18" rx="2"/>}
</svg>;
export const Heart = icon(<path d="M12 20.5C5 15.4 3 12.2 3 9a4.7 4.7 0 0 1 9-1.9A4.7 4.7 0 0 1 21 9c0 3.2-2 6.4-9 11.5z" fill="currentColor"/>, {width: 2});
export const HeartLine = icon(<path d="M12 20.5C5 15.4 3 12.2 3 9a4.7 4.7 0 0 1 9-1.9A4.7 4.7 0 0 1 21 9c0 3.2-2 6.4-9 11.5z"/>, {width: 2.2});
export const Bell = icon(<><path d="M6 17V11a6 6 0 0 1 12 0v6l1.5 2h-15z"/><path d="M10 21.5h4"/></>, {width: 2.2});
export const Speaker = icon(<><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6"/><path d="M18 6.5a7.5 7.5 0 0 1 0 11"/></>, {width: 2.2});
export const Install = icon(<><rect x="6.5" y="2.5" width="11" height="19" rx="2.8"/><path d="M12 8v6"/><path d="M9.5 11.8L12 14.3l2.5-2.5"/></>, {width: 2.2});
export const Target = icon(<><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r=".6" fill="currentColor"/></>, {width: 2.1});
export const Refresh = icon(<><path d="M20 11a8 8 0 0 0-14.5-4.2L4 8.5"/><path d="M4 4v4.5h4.5"/><path d="M4 13a8 8 0 0 0 14.5 4.2L20 15.5"/><path d="M20 20v-4.5h-4.5"/></>, {width: 2.3});

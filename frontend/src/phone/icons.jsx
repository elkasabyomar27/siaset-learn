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

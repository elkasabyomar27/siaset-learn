// Badge artwork: flat inline SVG in the app palette. Earned badges are in colour, locked ones are greyed.
const GLYPHS = {
  flask: <><path d="M26 17h12"/><path d="M28 17v11l-9 16a3 3 0 0 0 2.7 4.5h20.6A3 3 0 0 0 45 44l-9-16V17"/><path d="M23 38h18"/></>,
  stack: <><rect x="19" y="18" width="26" height="8" rx="3"/><rect x="19" y="28" width="26" height="8" rx="3"/><rect x="19" y="38" width="26" height="8" rx="3"/></>,
  book: <><path d="M17 19h12a3.5 3.5 0 0 1 3.5 3.5V46A3.5 3.5 0 0 0 29 42.5H17z"/><path d="M47 19H35a3.5 3.5 0 0 0-3.5 3.5V46a3.5 3.5 0 0 1 3.5-3.5h12z"/></>,
  spark: <><path d="M21 15c0 9 14 9 14 17s-14 5-14 14"/><path d="M35 15c0 9-14 9-14 17"/><path d="M44 17l1.6 3.4 3.4 1.6-3.4 1.6L44 27l-1.6-3.4L39 22l3.4-1.6z" fill="currentColor" strokeWidth="1.5"/></>,
  star: <path d="M32 15l5 10.6 11.4 1.4-8.4 7.7 2.3 11.3L32 40.2 21.7 47l2.3-11.3-8.4-7.7L27 26.6z"/>,
  beaker: <><path d="M26 17h12"/><path d="M28 17v11l-9 16a3 3 0 0 0 2.7 4.5h20.6A3 3 0 0 0 45 44l-9-16V17"/><circle cx="29" cy="41" r="1.8" fill="currentColor" strokeWidth="1"/><circle cx="36" cy="38" r="1.3" fill="currentColor" strokeWidth="1"/></>,
  ring: <><circle cx="32" cy="32" r="14"/><path d="M32 18a14 14 0 0 1 14 14" strokeWidth="5"/><path d="M26 32.5l4.5 4.5L39 28"/></>,
};

/** A 64-unit round badge. `earned` decides colour; the glyph is the same either way. */
export function BadgeArt({art, earned = false, size = 64}) {
  const ring = earned ? '#176D80' : '#CBD9E2', face = earned ? '#E1F4F2' : '#EAF2F6', ink = earned ? '#10283F' : '#9FB2BF', accent = earned ? '#F5B75E' : '#CBD9E2';
  return <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true" focusable="false">
    <circle cx="32" cy="35" r="28" fill={earned ? '#115365' : '#CBD9E2'}/>
    <circle cx="32" cy="32" r="28" fill={face} stroke={ring} strokeWidth="3"/>
    <circle cx="32" cy="32" r="22.5" fill="none" stroke={accent} strokeWidth="2.5" strokeDasharray="2 5" strokeLinecap="round"/>
    <g fill="none" stroke={ink} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" color={ink}>{GLYPHS[art] ?? GLYPHS.star}</g>
  </svg>;
}

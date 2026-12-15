// Pure helper for the station layout. Children of a hosted experiment are arranged by CSS `order`:
// negative orders are the navy header and visual, order 0 and above is the white controls sheet.

/** Where the white sheet starts: the top of the first control, `lead` pixels earlier for the grab handle. */
export function sheetTop(items, lead = 24) {
  const controls = items.filter(item => item.order >= 0);
  if (controls.length === 0) return 0;
  return Math.max(0, Math.min(...controls.map(item => item.top)) - lead);
}

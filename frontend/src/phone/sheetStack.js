/**
 * Open sheets form a stack: only the topmost one answers Escape, and the page scroll lock is
 * reference-counted (locked when the first sheet opens, restored when the last one closes).
 */
export function createSheetStack({lock, unlock}) {
  const stack = [];
  return {
    push(token) { stack.push(token); if (stack.length === 1) lock(); },
    remove(token) {
      const index = stack.indexOf(token);
      if (index < 0) return;
      stack.splice(index, 1);
      if (!stack.length) unlock();
    },
    isTop: token => stack.length > 0 && stack[stack.length - 1] === token,
    get size() { return stack.length; },
  };
}

let saved = '';
export const sheetStack = createSheetStack({
  lock() { saved = document.body.style.overflow; document.body.style.overflow = 'hidden'; },
  unlock() { document.body.style.overflow = saved; },
});

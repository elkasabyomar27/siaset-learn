import {useSyncExternalStore} from 'react';

export const PHONE_QUERY = '(max-width: 760px)';

/** True while the media query matches. Re-renders when it changes (rotation, window resize). */
export function useMediaQuery(query) {
  return useSyncExternalStore(
    notify => {
      const list = window.matchMedia(query);
      list.addEventListener('change', notify);
      return () => list.removeEventListener('change', notify);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

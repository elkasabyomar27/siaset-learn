import { useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import './pwa.css';

/** Shown only when a new version is installed and waiting. Nothing reloads until the learner taps Reload. */
export default function PwaUpdateToast() {
  const [dismissed, setDismissed] = useState(false);
  const { needRefresh: [needRefresh], updateServiceWorker } = useRegisterSW();
  if (!needRefresh || dismissed) return null;
  return <div className="pwa-toast" role="status" aria-live="polite">
    <p>A new version of SiaSet is ready</p>
    <div className="pwa-toast-actions">
      <button type="button" className="pwa-toast-reload" onClick={() => updateServiceWorker(true)}>Reload</button>
      <button type="button" className="pwa-toast-dismiss" onClick={() => setDismissed(true)}>Dismiss</button>
    </div>
  </div>;
}

import { useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import './pwa.css';
import { t } from '../i18n/index.js';

/** Shown only when a new version is installed and waiting. Nothing reloads until the learner taps Reload. */
export default function PwaUpdateToast() {
  const [dismissed, setDismissed] = useState(false);
  const { needRefresh: [needRefresh], updateServiceWorker } = useRegisterSW();
  if (!needRefresh || dismissed) return null;
  return <div className="pwa-toast" role="status" aria-live="polite">
    <p>{t('pwa.ready')}</p>
    <div className="pwa-toast-actions">
      <button type="button" className="pwa-toast-reload" onClick={() => updateServiceWorker(true)}>{t('btn.reload')}</button>
      <button type="button" className="pwa-toast-dismiss" onClick={() => setDismissed(true)}>{t('btn.dismiss')}</button>
    </div>
  </div>;
}

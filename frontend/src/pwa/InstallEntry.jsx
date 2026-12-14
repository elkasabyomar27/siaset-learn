import { useId, useState } from 'react';
import { usePwaInstall } from './usePwaInstall.js';
import './pwa.css';

/** Menu entry: "Install app" where the browser offers a prompt, an "Add to Home Screen" hint on iOS Safari, nothing otherwise. */
export default function InstallEntry({ onDone }) {
  const { kind, install } = usePwaInstall();
  const [hint, setHint] = useState(false);
  const hintId = useId();
  if (!kind) return null;
  if (kind === 'prompt') return <button type="button" className="lab-install" onClick={async () => { await install(); onDone?.(); }}>Install app</button>;
  return <>
    <button type="button" className="lab-install" aria-expanded={hint} aria-controls={hintId} onClick={() => setHint(v => !v)}>Add to Home Screen</button>
    {hint && <p id={hintId} className="lab-install-hint" role="note">Tap the Share button in Safari, then choose “Add to Home Screen”.</p>}
  </>;
}

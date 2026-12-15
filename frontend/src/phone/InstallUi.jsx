import {useState} from 'react';
import {Install, Close} from './icons.jsx';
import {installState, useLocalState} from './localState.js';
import {usePwaInstall} from '../pwa/usePwaInstall.js';

/** One button where the browser has an install prompt; the Share steps on iOS Safari; nothing once installed or where installing is not offered. */
function InstallBody({kind, install, compact}) {
  const [steps, setSteps] = useState(false);
  return <>
    <p className="pn-body">{compact ? 'Open SiaSet from your home screen, full screen, like an app.' : 'Add SiaSet to your home screen to open it full screen, like an app. It keeps working offline for what you have already opened.'}</p>
    {kind === 'prompt'
      ? <button type="button" className="pn-btn pn-btn--teal" onClick={install}>Install SiaSet</button>
      : <>
        <button type="button" className="pn-btn pn-btn--teal" aria-expanded={steps} onClick={() => setSteps(v => !v)}>{steps ? 'Hide steps' : 'Show me how'}</button>
        {steps && <ol className="pn-install-steps"><li>Tap the <b>Share</b> button in Safari (the square with an arrow).</li><li>Scroll and choose <b>Add to Home Screen</b>.</li><li>Tap <b>Add</b>. SiaSet appears on your home screen.</li></ol>}
      </>}
  </>;
}

/** Install card on the Me tab. */
export function InstallCard() {
  const {kind, install} = usePwaInstall();
  if (!kind) return null;
  return <section className="pn-feat" aria-labelledby="pn-install-h">
    <h2 id="pn-install-h" className="pn-feat-title"><Install size={22}/>Install SiaSet</h2>
    <InstallBody kind={kind} install={install}/>
  </section>;
}

/** One-time prompt on the path after the first finished station. Dismissing it, or installing, ends it for good. */
export function InstallPrompt({stationsDone}) {
  const {kind, install} = usePwaInstall();
  const {dismissed} = useLocalState(installState);
  if (!kind || dismissed || stationsDone < 1) return null;
  const dismiss = () => installState.set({dismissed: true});
  return <section className="pn-install-prompt" aria-labelledby="pn-install-p">
    <div className="pn-install-head"><h2 id="pn-install-p"><Install size={22}/>Install SiaSet</h2>
      <button type="button" className="pn-iconbtn" onClick={dismiss} aria-label="Dismiss install prompt"><Close size={20}/></button></div>
    <InstallBody kind={kind} install={async () => { await install(); dismiss(); }} compact/>
  </section>;
}

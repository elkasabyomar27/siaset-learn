import {useCallback, useEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {Link, useNavigate} from 'react-router';
import {useAuth} from '../auth/AuthProvider.jsx';
import {Back, Close} from './icons.jsx';
import {sheetStack} from './sheetStack.js';

/** The sign-in gate for classroom screens. Same cases and wording as the desktop ClassroomGate. */
export function Gate({children}) {
  const {client, user, ready} = useAuth();
  if (!client) return <p className="pn-notice" role="status">Accounts aren’t configured on this site, so classroom features are unavailable.</p>;
  if (!ready) return <p className="pn-note" role="status">Checking your account…</p>;
  if (!user) return <section className="pn-card pn-empty"><h2 className="pn-section-title">Sign in to use the classroom</h2><p className="pn-body">Classes, assignments and live quizzes are linked to your account.</p><Link className="pn-btn pn-btn--teal" to="/account">Sign in or create an account</Link></section>;
  return children;
}

export const Notice = ({tone = 'info', children}) => children ? <p className={`pn-notice pn-notice--${tone}`} role={tone === 'error' ? 'alert' : 'status'}>{children}</p> : null;

/** Heading for a screen reached from a list: a back control, then the title. */
export function SubHead({title, eyebrow, onBack, backLabel = 'Back', right}) {
  return <header className="pn-subhead">
    <button type="button" className="pn-iconbtn" onClick={onBack} aria-label={backLabel}><Back size={22}/></button>
    <div className="pn-subhead-text">{eyebrow && <p className="pn-eyebrow">{eyebrow}</p>}<h1 className="pn-subtitle">{title}</h1></div>
    {right}
  </header>;
}

export function Segmented({label, value, options, onChange}) {
  return <div className="pn-seg" role="tablist" aria-label={label}>
    {options.map(([id, text]) => <button key={id} type="button" role="tab" aria-selected={value === id} className={value === id ? 'is-on' : ''} onClick={() => onChange(id)}>{text}</button>)}
  </div>;
}

export function Field({label, hint, children}) {
  return <label className="pn-field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>;
}

/**
 * Focus, Escape and scroll lock for a sheet. Runs once on mount, so a parent re-render (a ticking
 * countdown, say) never moves focus or resets the lock; the latest onClose is read from a ref.
 * Only the topmost open sheet answers Escape.
 */
function useSheetBehaviour(box, onClose) {
  const latest = useRef(onClose);
  useEffect(() => { latest.current = onClose; });
  useEffect(() => {
    const previous = document.activeElement, token = {};
    box.current?.focus({preventScroll: true});
    const key = event => { if (event.key === 'Escape' && sheetStack.isTop(token)) latest.current(); };
    window.addEventListener('keydown', key);
    sheetStack.push(token);
    return () => { window.removeEventListener('keydown', key); sheetStack.remove(token); previous?.focus?.({preventScroll: true}); };
  }, [box]);
}

/** A bottom sheet for short forms and confirmations. Escape and the scrim close it; focus moves in and returns. */
export function Sheet({title, onClose, children, tall = false}) {
  const box = useRef(null);
  useSheetBehaviour(box, onClose);
  return createPortal(<div className="pn-root pn-scrim pn-scrim--sheet" onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div className={`pn-modal pn-sheetbox${tall ? ' is-tall' : ''}`} role="dialog" aria-modal="true" aria-label={title} ref={box} tabIndex={-1}>
      <span className="pn-grabber" aria-hidden="true"/>
      <div className="pn-sheet-bar"><h2>{title}</h2><button type="button" className="pn-iconbtn" onClick={onClose} aria-label="Close"><Close size={20}/></button></div>
      {children}
    </div>
  </div>, document.body);
}

/** Confirmation in a sheet instead of window.confirm. `ask({title, text, action, danger})` resolves true or false. */
export function useConfirm() {
  const [state, setState] = useState(null);
  const ask = useCallback(options => new Promise(resolve => setState({...options, resolve})), []);
  const close = useCallback(result => { setState(current => { current?.resolve(result); return null; }); }, []);
  const node = state && <Sheet title={state.title} onClose={() => close(false)}>
    {state.text && <p className="pn-body">{state.text}</p>}
    <div className="pn-actions">
      <button type="button" className={`pn-btn ${state.danger === false ? 'pn-btn--teal' : 'pn-btn--red'}`} onClick={() => close(true)}>{state.action}</button>
      <button type="button" className="pn-btn pn-btn--ghost" onClick={() => close(false)}>{state.cancel ?? 'Cancel'}</button>
    </div>
  </Sheet>;
  return [ask, node];
}

/** Loads rows with one call, reloads on demand, keeps the friendly error. */
export function useRows(load, deps, friendly) {
  const [rows, setRows] = useState(null), [error, setError] = useState('');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const reload = useCallback(async () => { const {data, error: e} = await load(); if (e) setError(friendly(e)); else { setError(''); setRows(data); } }, deps);
  useEffect(() => { reload(); }, [reload]);
  return [rows, reload, error];
}

/** Leaves a full-screen flow for a route. */
export function useLeave(to) {
  const navigate = useNavigate();
  return useCallback(() => navigate(to), [navigate, to]);
}


/** A full-screen form with its own top bar and a pinned footer (for the steps that need room: new assignment, quiz editor). */
export function FullSheet({title, onClose, footer, children}) {
  const box = useRef(null);
  useSheetBehaviour(box, onClose);
  return createPortal(<div className="pn-root pn-full" role="dialog" aria-modal="true" aria-label={title} ref={box} tabIndex={-1}>
    <header className="pn-full-top"><button type="button" className="pn-close" onClick={onClose} aria-label="Close"><Close size={24}/></button><h2>{title}</h2></header>
    <div className="pn-full-body">{children}</div>
    {footer && <footer className="pn-footer pn-full-foot">{footer}</footer>}
  </div>, document.body);
}

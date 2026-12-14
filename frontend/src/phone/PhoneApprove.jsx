import {useEffect, useState} from 'react';
import {Link} from 'react-router';
import {useAuth} from '../auth/AuthProvider.jsx';
import {formatDate, teacherRequest} from '../classroom/api.js';
import {Cap, Check} from './icons.jsx';
import {Notice} from './ui.jsx';

/**
 * /teach/approve on a phone. Opened from the approval email: the one-time token in the link is the permission to decide,
 * so the reviewer does not need to be signed in. No tab bar here.
 */
export default function PhoneApprove() {
  const {client} = useAuth();
  const [link] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return {user: params.get('user') || '', token: params.get('token') || ''};
  });
  const [request, setRequest] = useState(null), [result, setResult] = useState(null), [message, setMessage] = useState(''), [busy, setBusy] = useState(false);
  useEffect(() => {
    // Keep the token out of browser history and referrers once it has been read.
    window.history.replaceState(window.history.state, '', '/teach/approve');
    if (!client) return;
    teacherRequest(client, {action: 'review', ...link}).then(setRequest).catch(error => setMessage(error.message));
  }, [client, link]);
  async function decide(decision) {
    setBusy(true);
    try { setResult(await teacherRequest(client, {action: 'decide', ...link, decision})); } catch (error) { setMessage(error.message); } finally { setBusy(false); }
  }
  return <main className="pn-solo" id="main-content" tabIndex={-1}>
    <header><Link to="/" aria-label="SiaSet home"><img src="/branding/siaset-logo-compact-light.svg" alt="SiaSet" width="104" height="30"/></Link></header>
    <div><p className="pn-eyebrow">Teacher request</p><h1 className="pn-title">Review teacher request</h1></div>
    {!client ? <Notice>Accounts aren’t configured on this site.</Notice>
      : result ? <section className="pn-card"><span className={`pn-num ${result.status === 'approved' ? 'pn-num--done' : 'pn-num--icon'}`}>{result.status === 'approved' ? <Check size={20} stroke="#fff" width={3}/> : <Cap size={20}/>}</span>
          <h2 className="pn-section-title">{result.status === 'approved' ? `${result.display_name} is now a teacher` : `${result.display_name}’s request was declined`}</h2>
          <p className="pn-body">{result.notified ? 'They’ve been emailed the outcome.' : 'The outcome email could not be sent, so let them know yourself.'}</p></section>
      : message ? <Notice tone="error">{message}</Notice>
      : !request ? <p className="pn-note" role="status">Checking the link…</p>
      : <section className="pn-card pn-review">
          <dl><dt>Name</dt><dd>{request.display_name}</dd><dt>Email</dt><dd>{request.email || '—'}</dd><dt>School / organisation</dt><dd>{request.school}</dd><dt>How they’ll use SIASET</dt><dd>{request.reason}</dd><dt>Requested</dt><dd>{formatDate(request.created_at)}</dd></dl>
          <p className="pn-note">Teachers can create classes, see their own students’ submissions and host live quizzes. This link works once.</p>
          <button type="button" className="pn-btn pn-btn--teal" disabled={busy} onClick={() => decide('approve')}>Approve teacher</button>
          <button type="button" className="pn-btn pn-btn--ghost pn-danger" disabled={busy} onClick={() => decide('decline')}>Decline</button>
        </section>}
  </main>;
}

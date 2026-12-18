import {useEffect, useState} from 'react';
import {Link} from 'react-router';
import {useAuth} from '../auth/AuthProvider.jsx';
import {formatDate, teacherRequest} from '../classroom/api.js';
import {Cap, Check} from './icons.jsx';
import {Notice} from './ui.jsx';
import {t} from '../i18n/index.js';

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
    <div><p className="pn-eyebrow">{t('phone.approve.eyebrow')}</p><h1 className="pn-title">{t('phone.approve.title')}</h1></div>
    {!client ? <Notice>{t('class.approve.noAccounts')}</Notice>
      : result ? <section className="pn-card"><span className={`pn-num ${result.status === 'approved' ? 'pn-num--done' : 'pn-num--icon'}`}>{result.status === 'approved' ? <Check size={20} stroke="#fff" width={3}/> : <Cap size={20}/>}</span>
          <h2 className="pn-section-title">{result.status === 'approved' ? t('phone.approve.approved', {name: result.display_name}) : t('class.approve.declined', {name: result.display_name})}</h2>
          <p className="pn-body">{result.notified ? t('class.approve.notified') : t('class.approve.notNotified')}</p></section>
      : message ? <Notice tone="error">{message}</Notice>
      : !request ? <p className="pn-note" role="status">{t('class.approve.checking')}</p>
      : <section className="pn-card pn-review">
          <dl><dt>{t('class.approve.name')}</dt><dd><bdi>{request.display_name}</bdi></dd><dt>{t('phone.approve.email')}</dt><dd><bdi dir="ltr">{request.email || '—'}</bdi></dd><dt>{t('class.approve.school')}</dt><dd dir="auto">{request.school}</dd><dt>{t('class.approve.use')}</dt><dd dir="auto">{request.reason}</dd><dt>{t('class.approve.requested')}</dt><dd>{formatDate(request.created_at)}</dd></dl>
          <p className="pn-note">{t('class.approve.note')}</p>
          <button type="button" className="pn-btn pn-btn--teal" disabled={busy} onClick={() => decide('approve')}>{t('btn.approveTeacher')}</button>
          <button type="button" className="pn-btn pn-btn--ghost pn-danger" disabled={busy} onClick={() => decide('decline')}>{t('btn.decline')}</button>
        </section>}
  </main>;
}

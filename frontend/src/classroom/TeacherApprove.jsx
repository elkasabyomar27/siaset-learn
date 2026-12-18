import {useEffect, useState} from 'react';
import {useAuth} from '../auth/AuthProvider.jsx';
import {formatDate, teacherRequest} from './api.js';
import './classroom.css';
import {t} from '../i18n/index.js';

// Opened from the approval email. The one-time token in the link is the permission to decide;
// the reviewer does not need to be signed in.
export default function TeacherApprove() {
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
  return <main className="dashboard classroom-page">
    <header className="class-heading"><p className="class-eyebrow">{t('class.approve.eyebrow')}</p><h1>{t('route.approve')}</h1></header>
    {!client ? <p className="class-notice">{t('class.approve.noAccounts')}</p>
      : result ? <section className="class-card"><h2>{result.status === 'approved' ? t('class.approve.approved', {name: result.display_name}) : t('class.approve.declined', {name: result.display_name})}</h2>
          <p>{result.notified ? t('class.approve.notified') : t('class.approve.notNotified')}</p></section>
      : message ? <p className="class-notice">{message}</p>
      : !request ? <p role="status">{t('class.approve.checking')}</p>
      : <section className="class-card teacher-review">
          <dl><dt>{t('class.approve.name')}</dt><dd>{request.display_name}</dd><dt>{t('auth.email')}</dt><dd><bdi dir="ltr">{request.email || '—'}</bdi></dd><dt>{t('class.approve.school')}</dt><dd>{request.school}</dd><dt>{t('class.approve.use')}</dt><dd className="class-pre">{request.reason}</dd><dt>{t('class.approve.requested')}</dt><dd>{formatDate(request.created_at)}</dd></dl>
          <p className="class-muted">{t('class.approve.note')}</p>
          <div className="question-tools"><button className="class-button primary" disabled={busy} onClick={() => decide('approve')}>{t('btn.approveTeacher')}</button><button className="class-button danger" disabled={busy} onClick={() => decide('decline')}>{t('btn.decline')}</button></div>
        </section>}
  </main>;
}

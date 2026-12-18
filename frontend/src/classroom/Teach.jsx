import {useState} from 'react';
import {Link} from 'react-router';
import {useAuth} from '../auth/AuthProvider.jsx';
import {teacherRequest, useTeacherStatus} from './api.js';
import TeacherClasses from './TeacherClasses.jsx';
import TeacherQuizzes from './TeacherQuizzes.jsx';
import ClassroomNav from './ClassroomNav.jsx';
import './classroom.css';
import {fmtDate, t} from '../i18n/index.js';


export function ClassroomGate({client, user, ready, children}) {
  if (!client) return <p className="class-notice">{t('class.noAccounts')}</p>;
  if (!ready) return <p role="status">{t('auth.page.checking')}</p>;
  if (!user) return <div className="class-card class-empty"><h2>{t('class.signInTitle')}</h2><p>{t('class.signInBody')}</p><Link className="class-button primary" to="/account">{t('btn.signInOrCreate')}</Link></div>;
  return children;
}

function RequestTeacherAccess({client, teacher}) {
  const [busy, setBusy] = useState(false), [message, setMessage] = useState('');
  async function submit(event) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    setBusy(true); setMessage('');
    try {
      const result = await teacherRequest(client, {action: 'request', school: values.get('school'), reason: values.get('reason')});
      setMessage(result.alreadySent ? t('class.req.already') : result.status === 'approved' ? t('class.req.approved') : t('class.req.sent'));
      teacher.reload();
    } catch (error) { setMessage(error.message); } finally { setBusy(false); }
  }
  const pending = teacher.status === 'pending', declined = teacher.status === 'declined';
  return <section className="class-card teacher-request">
    <p className="class-eyebrow">{t('class.req.eyebrow')}</p>
    <h2>{pending ? t('class.req.pending') : declined ? t('class.req.declined') : t('class.req.become')}</h2>
    <p>{pending ? t('class.req.pendingBody', {date: fmtDate(teacher.request.created_at)}) : t('class.req.intro')}</p>
    <form onSubmit={submit} className="class-form">
      <label>{t('class.req.school')}<input name="school" required maxLength={200} defaultValue={teacher.request?.school || ''} disabled={busy}/></label>
      <label>{t('class.req.reason')}<textarea name="reason" required maxLength={1000} rows={3} defaultValue={teacher.request?.reason || ''} disabled={busy}/></label>
      <button className="class-button primary" disabled={busy}>{busy ? t('common.sending') : pending ? t('btn.resendRequest') : t('btn.requestTeacher')}</button>
    </form>
    {message && <p role="status" className="class-status">{message}</p>}
  </section>;
}

export default function Teach() {
  const {client, user, ready} = useAuth();
  const teacher = useTeacherStatus(client, user);
  const [tab, setTab] = useState('classes');
  return <main className="dashboard classroom-page">
    <ClassroomNav/>
    <header className="class-heading"><p className="class-eyebrow">{t('class.eyebrow')}</p><h1>{t('route.teach')}</h1><p>{t('class.teachLede')}</p></header>
    <ClassroomGate client={client} user={user} ready={ready}>
      {teacher.status === 'loading' ? <p role="status">{t('common.loading')}</p>
        : teacher.status === 'unavailable' ? <p className="class-notice">{t('class.notSetUp')}</p>
        : teacher.status !== 'approved' ? <RequestTeacherAccess client={client} teacher={teacher}/>
        : <>
          <div className="class-tabs" role="tablist" aria-label={t('class.tools')}>
            <button role="tab" aria-selected={tab === 'classes'} onClick={() => setTab('classes')}>{t('class.tabClasses')}</button>
            <button role="tab" aria-selected={tab === 'quizzes'} onClick={() => setTab('quizzes')}>{t('landing.teach3')}</button>
          </div>
          {tab === 'classes' ? <TeacherClasses client={client}/> : <TeacherQuizzes client={client}/>}
        </>}
    </ClassroomGate>
  </main>;
}

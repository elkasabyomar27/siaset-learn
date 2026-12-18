import {useEffect, useId, useRef, useState} from 'react';
import {Link, useLocation, useNavigate} from 'react-router';
import {useAuth} from '../auth/AuthProvider.jsx';
import {finishAuthFlow, restartAuthFlow, startAuthFlow} from '../auth/flows.js';
import {authRequestError} from '../auth/errors.js';
import Avatar, {PresetAvatar} from '../auth/Avatar.jsx';
import {AVATARS, prepareAvatar, profileDetails, saveProfile} from '../auth/profile.js';
import {MIN_PASSWORD_LENGTH, passwordStrength} from '../auth/passwordStrength.js';
import {progressSync} from '../auth/ProgressSync.jsx';
import {xpStore} from './xp.js';
import {Eye, EyeOff} from './icons.jsx';
import {Field, FullSheet, Notice, Segmented, useConfirm} from './ui.jsx';
import MeSummary from './MeSummary.jsx';
import {t, tPlain} from '../i18n/index.js';

function AvatarGrid({value, onChange, disabled}) {
  return <div className="pn-avatars" role="group" aria-label={t('auth.chooseAvatar')}>{AVATARS.map(avatar => <button type="button" key={avatar.id} aria-pressed={value === avatar.id} aria-label={tPlain('auth.avatarName', {name: avatar.name})} disabled={disabled} className="pn-avatar-choice" onClick={() => onChange(avatar.id)}>
    <span className="pn-avatar pn-avatar--choice"><PresetAvatar preset={avatar.id}/></span><span>{avatar.name}</span></button>)}</div>;
}

function Password({label, name, hint, describedBy, children, ...input}) {
  const id = useId(), [visible, setVisible] = useState(false);
  return <div className="pn-field">
    <label htmlFor={id}><span>{label}</span></label>
    <div className="pn-pw"><input dir="ltr" id={id} name={name} type={visible ? 'text' : 'password'} spellCheck={false} autoCapitalize="off" aria-describedby={describedBy} {...input}/>
      <button type="button" className="pn-pw-toggle" aria-label={visible ? t('auth.pw.hide') : t('auth.pw.show')} aria-pressed={visible} aria-controls={id} disabled={input.disabled} onClick={() => setVisible(v => !v)}>{visible ? <EyeOff size={22}/> : <Eye size={22}/>}</button></div>
    {hint && <small>{hint}</small>}{children}
  </div>;
}

/** New password and confirmation with the same strength rules as the desktop form. Inputs are named `password` and `confirmPassword`. */
function NewPassword({label = t('auth.password'), disabled}) {
  const [password, setPassword] = useState(''), [confirm, setConfirm] = useState('');
  const [context, setContext] = useState({email: '', name: ''});
  const anchor = useRef(null), ids = useId();
  useEffect(() => {
    const form = anchor.current?.form;
    if (!form) return;
    const sync = event => {
      if (event && !['email', 'displayName'].includes(event.target?.name)) return;
      setContext({email: form.elements.email?.value || '', name: form.elements.displayName?.value || ''});
    };
    sync(); form.addEventListener('input', sync);
    return () => form.removeEventListener('input', sync);
  }, []);
  const {level, checks, fixes} = passwordStrength(password, context);
  const mismatch = confirm.length > 0 && confirm !== password;
  return <>
    <input ref={anchor} type="hidden"/>
    <Password label={label} name="password" value={password} onChange={event => setPassword(event.target.value)} required minLength={MIN_PASSWORD_LENGTH} autoComplete="new-password" disabled={disabled} describedBy={`${ids}-strength ${ids}-checks`}>
      <div className={`pn-strength is-${level.id}`}>
        <div className="pn-meter" aria-hidden="true">{[1, 2, 3, 4].map(bar => <span key={bar} className={bar <= level.bars ? 'is-on' : ''}/>)}</div>
        <p id={`${ids}-strength`} aria-live="polite">{password ? <>{t('auth.pw.strength')} <b>{level.label}</b>{fixes.length > 0 && <span> · {t('phone.account.fixItems', {count: fixes.length})}</span>}</> : t('auth.pw.hint')}</p>
      </div>
      <ul id={`${ids}-checks`} className="pn-checks" aria-label={t('auth.pw.requirements')}>
        {checks.map(check => { const missing = !!password && check.required && !check.met;
          return <li key={check.id} className={check.met ? 'is-met' : missing ? 'is-missing' : ''}>
            <span className="pn-check-mark" aria-hidden="true">{check.met ? '✓' : missing ? '✗' : ''}</span>
            <span>{check.label}{!check.required && <em> {t('auth.pw.recommended')}</em>}{missing && check.fix && <small>{check.fix}</small>}</span>
            <span className="pn-sr">{check.met ? t('auth.pw.srDone') : missing ? t('auth.pw.srFix') : t('auth.pw.srNotYet')}</span></li>; })}
      </ul>
    </Password>
    <Password label={t('auth.confirmPassword')} name="confirmPassword" value={confirm} onChange={event => setConfirm(event.target.value)} required autoComplete="new-password" disabled={disabled} aria-invalid={mismatch || undefined} describedBy={`${ids}-match`}>
      <p id={`${ids}-match`} className={`pn-match${confirm ? mismatch ? ' is-bad' : ' is-good' : ''}`} aria-live="polite">{confirm ? mismatch ? t('auth.pw.mismatch') : t('phone.account.match') : t('auth.pw.again')}</p>
    </Password>
  </>;
}

function ProfileSheet({client, user, busy, run, message, onMessage, onClose}) {
  const initial = profileDetails(user);
  const [name, setName] = useState(initial.name), [preset, setPreset] = useState(initial.preset);
  const [photo, setPhoto] = useState(null), [preview, setPreview] = useState(null), [keepPhoto, setKeepPhoto] = useState(!!initial.path), [processing, setProcessing] = useState(false);
  useEffect(() => { if (!photo) return; const url = URL.createObjectURL(photo); setPreview(url); return () => URL.revokeObjectURL(url); }, [photo]);
  async function choosePhoto(event) {
    const file = event.target.files?.[0]; event.target.value = ''; if (!file) return;
    setProcessing(true); onMessage('');
    try { setPhoto(await prepareAvatar(file)); setKeepPhoto(false); }
    catch (error) { onMessage(error.message); } finally { setProcessing(false); }
  }
  return <FullSheet title={t('phone.account.editProfile')} onClose={onClose} footer={<button type="submit" form="pn-profile-form" className="pn-btn pn-btn--teal" disabled={busy || processing}>{busy ? t('common.saving') : t('btn.saveProfile')}</button>}>
    <div className="pn-preview"><span className="pn-avatar pn-avatar--lg"><Avatar user={keepPhoto ? user : null} preview={photo ? preview : null} preset={preset}/></span>
      <div><b dir="auto">{name.trim() || t('auth.profile.namePlaceholder')}</b><bdi dir="ltr">{user.email}</bdi></div></div>
    <form id="pn-profile-form" className="pn-form" onSubmit={event => { event.preventDefault(); run(async () => { await saveProfile(client, user, {name, preset, photo, keepPhoto}); setKeepPhoto(!!photo || keepPhoto); setPhoto(null); setPreview(null); onMessage(t('auth.profile.saved')); onClose(); }); }}>
      <Field label={t('auth.displayName')}><input dir="auto" value={name} onChange={event => setName(event.target.value)} maxLength={100} required autoComplete="nickname" disabled={busy}/></Field>
      <fieldset className="pn-fieldset" disabled={busy || processing}><legend>{t('auth.profile.customAvatar')}</legend>
        <AvatarGrid value={!photo && !keepPhoto ? preset : null} onChange={value => { setPreset(value); setPhoto(null); setPreview(null); setKeepPhoto(false); }} disabled={busy || processing}/>
        <label className="pn-upload">{processing ? t('auth.profile.preparing') : t('btn.uploadPhoto')}<input aria-label={t('auth.profile.uploadAria')} type="file" accept="image/png,image/jpeg,image/webp,image/heic,image/heif" onChange={choosePhoto} disabled={busy || processing}/></label>
        <small>{t('auth.profile.photoRules')}</small>
      </fieldset>
      <p className="pn-note">{t('auth.profile.saveNote')}</p>
      <Notice tone="error">{message && message !== t('auth.profile.saved') ? message : ''}</Notice>
    </form>
  </FullSheet>;
}

/**
 * Me, /auth/callback and /auth/recovery on a phone. Every call and rule is the desktop Account page's; only the layout is new.
 * `variant` is 'account' (inside the tab bar) or 'callback' / 'recovery' (a focused screen with no tab bar).
 */
export default function PhoneAccount({variant = 'account'}) {
  const location = useLocation(), navigate = useNavigate();
  const {client, user, ready, providers} = useAuth();
  const [message, setMessage] = useState(''), [busy, setBusy] = useState(false), [mode, setMode] = useState('login'), [signupAvatar, setSignupAvatar] = useState('helix');
  const [recoveryOwner, setRecoveryOwner] = useState(null), callback = useRef(null);
  const [confirmationEmail, setConfirmationEmail] = useState(''), [editing, setEditing] = useState(false);
  const inFlight = useRef(false), [confirm, confirmNode] = useConfirm();
  const callbackRoute = ['/auth/callback', '/auth/recovery'].includes(location.pathname);
  useEffect(() => {
    if (!callbackRoute) return;
    if (!client) { window.history.replaceState(window.history.state, '', location.pathname); return; }
    let active = true; callback.current ??= finishAuthFlow(client, window.location.href);
    callback.current.then(result => { if (!active) return; if (result.recovery) { setRecoveryOwner(result.owner); setMessage(t('auth.msg.linkVerified')); } else navigate(result.destination, {replace: true}); }).catch(() => { if (active) setMessage(t('auth.msg.linkFailed')); });
    return () => { active = false; };
  }, [client, callbackRoute, location.pathname, navigate]);
  async function run(action) { if (inFlight.current) return; inFlight.current = true; setBusy(true); setMessage(''); try { await action(); } catch (error) { setMessage(error.message || t('auth.err.fallback')); } finally { inFlight.current = false; setBusy(false); } }
  async function signOut() {
    const xpUser = user?.id;
    const {unsent} = await xpStore.prepareSignOut();
    if (unsent > 0 && !await confirm({title: t('phone.account.signOutTitle'), text: t('phone.account.unsent', {count: unsent}), action: t('btn.signOutAnyway'), cancel: t('btn.staySignedIn')})) return;
    await progressSync.signOut();
    const result = await client.auth.signOut({scope: 'local'});
    if (result.error) throw Error('Sign-out could not be confirmed. Please try again.');
    const removed = xpStore.clearUser(xpUser); setRecoveryOwner(null);
    setMessage(t('auth.msg.signedOut') + (removed > 0 ? tPlain('phone.account.removed', {count: removed}) : ''));
  }
  async function submit(event) {
    event.preventDefault(); const form = event.currentTarget, values = new FormData(form), intent = event.nativeEvent.submitter?.value || mode;
    const email = String(values.get('email') || '').trim(), password = String(values.get('password') || ''), displayName = String(values.get('displayName') || '').trim();
    const confirmPassword = String(values.get('confirmPassword') || '');
    await run(async () => {
      if (intent === 'login' && !password) throw Error(t('auth.msg.enterPassword'));
      if (['signup', 'update'].includes(intent)) {
        const strength = passwordStrength(password, {email, name: displayName});
        if (!strength.acceptable) throw Error(tPlain('auth.msg.stronger', {fixes: strength.fixes.join(tPlain('auth.msg.listSep'))}));
        if (password !== confirmPassword) throw Error(t('auth.msg.mismatch'));
      }
      if (intent === 'signup' && (!displayName || displayName.length > 100)) throw Error(t('auth.err.displayName'));
      if (intent === 'update') {
        const verified = await client.auth.getUser(); if (!recoveryOwner || verified.error || verified.data.user?.id !== recoveryOwner) throw Error(t('auth.msg.newRecovery'));
        const result = await client.auth.updateUser({password}); if (result.error) throw Error(t('auth.msg.updateFailed'));
        form.reset(); setRecoveryOwner(null); navigate('/account', {replace: true}); setMessage(t('auth.msg.updated'));
      } else if (intent === 'login') {
        const result = await client.auth.signInWithPassword({email, password}); if (result.error) { if (result.error.code === 'email_not_confirmed') setConfirmationEmail(email); throw authRequestError(result.error, 'Sign-in failed. Please try again.'); }
        try { await restartAuthFlow(); } catch { /* A verified sign-in must not be reported as failed because optional lease cleanup failed. */ }
        setConfirmationEmail(''); form.reset(); setMessage(t('auth.msg.welcomeBack'));
      } else {
        const result = await startAuthFlow(intent === 'recover' ? 'recovery' : 'signup', () => intent === 'recover' ? client.auth.resetPasswordForEmail(email, {redirectTo: `${window.location.origin}/auth/recovery`}) : client.auth.signUp({email, password, options: {emailRedirectTo: `${window.location.origin}/auth/callback`, data: {display_name: displayName, siaset_avatar_preset: signupAvatar}}}), {replacePending: true});
        if (intent === 'signup' && !result.data?.session) { setConfirmationEmail(email); setMode('login'); } else setConfirmationEmail('');
        form.reset(); setMessage(result.data?.session ? t('auth.msg.ready') : t('auth.msg.checkEmail'));
      }
    });
  }
  const solo = variant !== 'account';
  const status = message || (!ready ? t('auth.page.checking') : callbackRoute && !recoveryOwner ? t('phone.account.checkingLink') : user ? t('auth.page.signedInAs', {email: user.email ? <bdi dir="ltr">{user.email}</bdi> : t('auth.page.verifiedAccount')}) : t('auth.page.signInOrCreate'));
  const tone = /could not|failed|stronger|don’t match|Enter |Request a new|not be|couldn/i.test(message) ? 'error' : /Welcome back|ready|saved|updated|Signed out|verified|sent/i.test(message) ? 'ok' : 'info';
  const body = !client ? <p className="pn-notice" role="status">{t('auth.page.noClient')}</p> : <>
    <Notice tone={tone}>{status}</Notice>
    {!user && confirmationEmail && !callbackRoute && <section className="pn-card pn-confirm-help"><h2 className="pn-section-title">{t('auth.confirm.title')}</h2><p className="pn-body">{t('auth.confirm.body', {email: <bdi dir="ltr">{confirmationEmail}</bdi>})}</p>
      <button type="button" className="pn-btn pn-btn--ghost" disabled={busy} onClick={() => run(async () => { await startAuthFlow('signup', () => client.auth.resend({type: 'signup', email: confirmationEmail, options: {emailRedirectTo: `${window.location.origin}/auth/callback`}}), {replacePending: true}); setMessage(t('auth.confirm.resent')); })}>{t('btn.resendConfirmation')}</button>
      <button type="button" className="pn-btn pn-btn--ghost" disabled={busy} onClick={() => { setConfirmationEmail(''); setMessage(''); setMode('signup'); }}>{t('btn.useDifferentEmail')}</button></section>}
    {recoveryOwner ? <section className="pn-card"><h2 className="pn-section-title">{t('auth.newPassword')}</h2><form className="pn-form" onSubmit={submit}><NewPassword label={t('auth.newPasswordLabel')} disabled={busy}/><button className="pn-btn pn-btn--teal" value="update" disabled={busy}>{t('btn.updatePassword')}</button></form></section>
      : callbackRoute ? <Link className="pn-btn pn-btn--teal" to="/account">{t('btn.returnToSignIn')}</Link>
      : user ? <>
        <section className="pn-card pn-profile" aria-label={t('auth.profile.title')}>
          <span className="pn-avatar pn-avatar--lg"><Avatar user={user}/></span>
          <div className="pn-profile-text"><b dir="auto">{profileDetails(user).name || t('auth.profile.namePlaceholder')}</b><bdi dir="ltr">{user.email}</bdi><em>{user.email_confirmed_at ? t('auth.profile.verified') : t('auth.profile.signedIn')}</em></div>
          <button type="button" className="pn-btn pn-btn--ghost" onClick={() => setEditing(true)}>{t('btn.editProfile')}</button>
        </section>
        <p className="pn-note">{t('auth.page.followsBody')}</p>
        <section className="pn-session"><span>{t('auth.page.thisDevice')}</span>
          <button type="button" className="pn-btn pn-btn--ghost pn-danger" disabled={busy} onClick={() => run(signOut)}>{t('btn.signOut')}</button></section>
        {editing && <ProfileSheet key={user.id} client={client} user={user} busy={busy} run={run} message={message} onMessage={setMessage} onClose={() => setEditing(false)}/>}
      </> : <section className="pn-card pn-authcard">
        <Segmented label={t('auth.page.action')} value={mode === 'recover' ? 'login' : mode} onChange={id => { if (id === 'signup' && (busy || providers?.signup === false)) return; setMode(id); setMessage(''); }} options={[['login', t('btn.signIn')], ['signup', t('btn.createAccountShort')]]}/>
        <form className="pn-form" onSubmit={submit} key={mode}>
          {mode === 'recover' && <><h2 className="pn-section-title">{t('auth.reset.title')}</h2><p className="pn-body">{t('auth.reset.body')}</p></>}
          {mode === 'signup' && <Field label={t('auth.displayName')}><input dir="auto" name="displayName" required maxLength={100} autoComplete="nickname" placeholder={tPlain('auth.namePlaceholder')} disabled={busy}/></Field>}
          <Field label={t('auth.email')}><input dir="ltr" name="email" type="email" required autoComplete="email" maxLength={254} placeholder="you@example.com" disabled={busy}/></Field>
          {mode === 'login' && <Password label={t('auth.password')} name="password" required autoComplete="current-password" disabled={busy}/>}
          {mode === 'signup' && <NewPassword disabled={busy}/>}
          {mode === 'signup' && <fieldset className="pn-fieldset"><legend>{t('auth.firstAvatar')}</legend><AvatarGrid value={signupAvatar} onChange={setSignupAvatar} disabled={busy}/><small>{t('auth.uploadLater')}</small></fieldset>}
          {mode !== 'login' && <p className="pn-note">{t('auth.newestLink')}</p>}
          <button className="pn-btn pn-btn--teal" value={mode} disabled={busy || !ready || mode === 'signup' && providers?.signup === false}>{busy ? t('common.wait') : mode === 'signup' ? t('btn.createYourAccount') : mode === 'recover' ? t('btn.sendRecovery') : t('btn.signIn')}</button>
          {mode === 'login' && <button type="button" className="pn-link-btn" disabled={busy} onClick={() => { setMode('recover'); setMessage(''); }}>{t('btn.forgotPassword')}</button>}
          {mode === 'recover' && <button type="button" className="pn-link-btn" disabled={busy} onClick={() => { setMode('login'); setMessage(''); }}>{t('btn.backToSignIn')}</button>}
        </form>
        {mode !== 'recover' && <><p className="pn-or"><span>or</span></p>
          <button type="button" className="pn-btn pn-btn--ghost pn-google" disabled={busy || !ready || providers?.google !== true} onClick={() => run(() => startAuthFlow('google', () => client.auth.signInWithOAuth({provider: 'google', options: {redirectTo: `${window.location.origin}/auth/callback`}}), {replacePending: true}))}><span className="pn-g" aria-hidden="true">G</span>{t('btn.continueGoogle')}</button>
          {providers?.google === false && <p className="pn-note">{t('auth.googleUnavailable')}</p>}</>}
      </section>}
    <details className="pn-details"><summary>{t('auth.help.summary')}</summary><p className="pn-note">{t('auth.help.body')}</p>
      <button type="button" className="pn-btn pn-btn--ghost" disabled={busy} onClick={() => run(async () => { await restartAuthFlow(); setRecoveryOwner(null); navigate('/account', {replace: true}); setMessage(t('auth.help.restarted')); })}>{t('btn.restartFlow')}</button></details>
  </>;
  const heading = <header className="pn-acct-head"><p className="pn-eyebrow">{solo ? t('phone.account.yourAccount') : t('phone.account.me')}</p>
    <h1 className="pn-title">{recoveryOwner ? t('auth.newPassword') : callbackRoute ? t('phone.account.checkingLinkTitle') : user ? t('phone.account.yourAccount') : t('auth.page.titleGuest')}</h1>
    {!user && !callbackRoute && <p className="pn-body">{t('auth.page.ledeGuest')}</p>}</header>;
  const tail = <Link className="pn-link-btn pn-continue" to="/learn/transposable-elements">{t('btn.continueInBrowser')}</Link>;
  if (solo) return <main className="pn-solo" id="main-content" tabIndex={-1}><header><Link to="/" aria-label={t('phone.account.home')}><img src="/branding/siaset-logo-compact-light.svg" alt="SiaSet" width="104" height="30"/></Link></header>{heading}{body}{tail}{confirmNode}</main>;
  return <><MeSummary/><main className="pn-screen pn-account" aria-label={t('phone.account.account')}>{heading}{body}{tail}</main>{confirmNode}</>;
}

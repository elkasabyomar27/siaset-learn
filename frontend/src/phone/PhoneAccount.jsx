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

function AvatarGrid({value, onChange, disabled}) {
  return <div className="pn-avatars" role="group" aria-label="Choose your avatar">{AVATARS.map(avatar => <button type="button" key={avatar.id} aria-pressed={value === avatar.id} aria-label={`${avatar.name} avatar`} disabled={disabled} className="pn-avatar-choice" onClick={() => onChange(avatar.id)}>
    <span className="pn-avatar pn-avatar--choice"><PresetAvatar preset={avatar.id}/></span><span>{avatar.name}</span></button>)}</div>;
}

function Password({label, name, hint, describedBy, children, ...input}) {
  const id = useId(), [visible, setVisible] = useState(false);
  return <div className="pn-field">
    <label htmlFor={id}><span>{label}</span></label>
    <div className="pn-pw"><input id={id} name={name} type={visible ? 'text' : 'password'} spellCheck={false} autoCapitalize="off" aria-describedby={describedBy} {...input}/>
      <button type="button" className="pn-pw-toggle" aria-label={visible ? 'Hide password' : 'Show password'} aria-pressed={visible} aria-controls={id} disabled={input.disabled} onClick={() => setVisible(v => !v)}>{visible ? <EyeOff size={22}/> : <Eye size={22}/>}</button></div>
    {hint && <small>{hint}</small>}{children}
  </div>;
}

/** New password and confirmation with the same strength rules as the desktop form. Inputs are named `password` and `confirmPassword`. */
function NewPassword({label = 'Password', disabled}) {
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
        <p id={`${ids}-strength`} aria-live="polite">{password ? <>Strength: <b>{level.label}</b>{fixes.length > 0 && <span> · {fixes.length === 1 ? 'fix the item marked with a cross' : `fix the ${fixes.length} items marked with a cross`}</span>}</> : 'Use a long phrase with a mix of character types.'}</p>
      </div>
      <ul id={`${ids}-checks`} className="pn-checks" aria-label="Password requirements">
        {checks.map(check => { const missing = !!password && check.required && !check.met;
          return <li key={check.id} className={check.met ? 'is-met' : missing ? 'is-missing' : ''}>
            <span className="pn-check-mark" aria-hidden="true">{check.met ? '✓' : missing ? '✗' : ''}</span>
            <span>{check.label}{!check.required && <em> (recommended)</em>}{missing && check.fix && <small>{check.fix}</small>}</span>
            <span className="pn-sr">{check.met ? ' — done' : missing ? ' — needs fixing' : ' — not yet'}</span></li>; })}
      </ul>
    </Password>
    <Password label="Confirm password" name="confirmPassword" value={confirm} onChange={event => setConfirm(event.target.value)} required autoComplete="new-password" disabled={disabled} aria-invalid={mismatch || undefined} describedBy={`${ids}-match`}>
      <p id={`${ids}-match`} className={`pn-match${confirm ? mismatch ? ' is-bad' : ' is-good' : ''}`} aria-live="polite">{confirm ? mismatch ? 'Passwords don’t match yet.' : 'Passwords match.' : 'Type the same password again.'}</p>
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
  return <FullSheet title="Edit profile" onClose={onClose} footer={<button type="submit" form="pn-profile-form" className="pn-btn pn-btn--teal" disabled={busy || processing}>{busy ? 'Saving…' : 'Save profile'}</button>}>
    <div className="pn-preview"><span className="pn-avatar pn-avatar--lg"><Avatar user={keepPhoto ? user : null} preview={photo ? preview : null} preset={preset}/></span>
      <div><b>{name.trim() || 'Your display name'}</b><span>{user.email}</span></div></div>
    <form id="pn-profile-form" className="pn-form" onSubmit={event => { event.preventDefault(); run(async () => { await saveProfile(client, user, {name, preset, photo, keepPhoto}); setKeepPhoto(!!photo || keepPhoto); setPhoto(null); setPreview(null); onMessage('Your profile has been saved.'); onClose(); }); }}>
      <Field label="Display name"><input value={name} onChange={event => setName(event.target.value)} maxLength={100} required autoComplete="nickname" disabled={busy}/></Field>
      <fieldset className="pn-fieldset" disabled={busy || processing}><legend>Choose a custom avatar</legend>
        <AvatarGrid value={!photo && !keepPhoto ? preset : null} onChange={value => { setPreset(value); setPhoto(null); setPreview(null); setKeepPhoto(false); }} disabled={busy || processing}/>
        <label className="pn-upload">{processing ? 'Preparing image…' : 'Upload your own photo'}<input aria-label="Upload profile photo" type="file" accept="image/png,image/jpeg,image/webp,image/heic,image/heif" onChange={choosePhoto} disabled={busy || processing}/></label>
        <small>JPG, PNG, WebP or HEIC · up to 5 MB. A square crop is prepared before you save.</small>
      </fieldset>
      <p className="pn-note">Your name and avatar are saved to your account. Learning progress syncs across your signed-in devices.</p>
      <Notice tone="error">{message && message !== 'Your profile has been saved.' ? message : ''}</Notice>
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
    callback.current.then(result => { if (!active) return; if (result.recovery) { setRecoveryOwner(result.owner); setMessage('Link verified. Choose a new password.'); } else navigate(result.destination, {replace: true}); }).catch(() => { if (active) setMessage('This link could not be verified. Restart sign-in in the browser where you requested it.'); });
    return () => { active = false; };
  }, [client, callbackRoute, location.pathname, navigate]);
  async function run(action) { if (inFlight.current) return; inFlight.current = true; setBusy(true); setMessage(''); try { await action(); } catch (error) { setMessage(error.message || 'Account request failed. Please try again.'); } finally { inFlight.current = false; setBusy(false); } }
  async function signOut() {
    const xpUser = user?.id;
    const {unsent, discarded} = await xpStore.prepareSignOut();
    try {
      if (unsent > 0 && !await confirm({title: 'Sign out anyway?', text: `${unsent} XP ${unsent === 1 ? 'award hasn’t' : 'awards haven’t'} reached your account yet. Sign out anyway and remove ${unsent === 1 ? 'it' : 'them'} from this phone?`, action: 'Sign out anyway', cancel: 'Stay signed in'})) { xpStore.cancelSignOut(); return; }
      await progressSync.signOut();
      const result = await client.auth.signOut({scope: 'local'});
      if (result.error) throw Error('Sign-out could not be confirmed. Please try again.');
    } catch (error) { xpStore.cancelSignOut(); throw error; }
    xpStore.clearUser(xpUser); setRecoveryOwner(null);
    setMessage('Signed out. Your progress is saved to your account and was cleared from this browser.' + (unsent + discarded > 0 ? ' XP that had not reached your account was removed from this phone.' : ''));
  }
  async function submit(event) {
    event.preventDefault(); const form = event.currentTarget, values = new FormData(form), intent = event.nativeEvent.submitter?.value || mode;
    const email = String(values.get('email') || '').trim(), password = String(values.get('password') || ''), displayName = String(values.get('displayName') || '').trim();
    const confirmPassword = String(values.get('confirmPassword') || '');
    await run(async () => {
      if (intent === 'login' && !password) throw Error('Enter your password.');
      if (['signup', 'update'].includes(intent)) {
        const strength = passwordStrength(password, {email, name: displayName});
        if (!strength.acceptable) throw Error(`Choose a stronger password. ${strength.fixes.join('. ')}.`);
        if (password !== confirmPassword) throw Error('The two passwords don’t match. Type the same password in both fields.');
      }
      if (intent === 'signup' && (!displayName || displayName.length > 100)) throw Error('Enter a display name of up to 100 characters.');
      if (intent === 'update') {
        const verified = await client.auth.getUser(); if (!recoveryOwner || verified.error || verified.data.user?.id !== recoveryOwner) throw Error('Request a new recovery link.');
        const result = await client.auth.updateUser({password}); if (result.error) throw Error('Password could not be updated. Request a new link or check the password requirements.');
        form.reset(); setRecoveryOwner(null); navigate('/account', {replace: true}); setMessage('Password updated.');
      } else if (intent === 'login') {
        const result = await client.auth.signInWithPassword({email, password}); if (result.error) { if (result.error.code === 'email_not_confirmed') setConfirmationEmail(email); throw authRequestError(result.error, 'Sign-in failed. Please try again.'); }
        try { await restartAuthFlow(); } catch { /* A verified sign-in must not be reported as failed because optional lease cleanup failed. */ }
        setConfirmationEmail(''); form.reset(); setMessage('Welcome back. You are signed in.');
      } else {
        const result = await startAuthFlow(intent === 'recover' ? 'recovery' : 'signup', () => intent === 'recover' ? client.auth.resetPasswordForEmail(email, {redirectTo: `${window.location.origin}/auth/recovery`}) : client.auth.signUp({email, password, options: {emailRedirectTo: `${window.location.origin}/auth/callback`, data: {display_name: displayName, siaset_avatar_preset: signupAvatar}}}), {replacePending: true});
        if (intent === 'signup' && !result.data?.session) { setConfirmationEmail(email); setMode('login'); } else setConfirmationEmail('');
        form.reset(); setMessage(result.data?.session ? 'Your account is ready. You are signed in.' : 'If this request is eligible, check your email and spam folder. Open the newest link in this browser within 10 minutes.');
      }
    });
  }
  const solo = variant !== 'account';
  const status = message || (!ready ? 'Checking account…' : callbackRoute && !recoveryOwner ? 'Checking your link…' : user ? `Signed in as ${user.email || 'verified account'}.` : 'Sign in to your account, or create one below.');
  const tone = /could not|failed|stronger|don’t match|Enter |Request a new|not be|couldn/i.test(message) ? 'error' : /Welcome back|ready|saved|updated|Signed out|verified|sent/i.test(message) ? 'ok' : 'info';
  const body = !client ? <p className="pn-notice" role="status">Accounts are not configured in this environment. You can continue learning without signing in.</p> : <>
    <Notice tone={tone}>{status}</Notice>
    {!user && confirmationEmail && !callbackRoute && <section className="pn-card pn-confirm-help"><h2 className="pn-section-title">Confirm your email to finish signing up</h2><p className="pn-body">Use the newest confirmation email sent to {confirmationEmail}. Once confirmed, return here to sign in.</p>
      <button type="button" className="pn-btn pn-btn--ghost" disabled={busy} onClick={() => run(async () => { await startAuthFlow('signup', () => client.auth.resend({type: 'signup', email: confirmationEmail, options: {emailRedirectTo: `${window.location.origin}/auth/callback`}}), {replacePending: true}); setMessage('If eligible, a new confirmation email has been sent. Check your inbox and spam folder.'); })}>Resend confirmation email</button>
      <button type="button" className="pn-btn pn-btn--ghost" disabled={busy} onClick={() => { setConfirmationEmail(''); setMessage(''); setMode('signup'); }}>Use a different email</button></section>}
    {recoveryOwner ? <section className="pn-card"><h2 className="pn-section-title">Choose a new password</h2><form className="pn-form" onSubmit={submit}><NewPassword label="New password" disabled={busy}/><button className="pn-btn pn-btn--teal" value="update" disabled={busy}>Update password</button></form></section>
      : callbackRoute ? <Link className="pn-btn pn-btn--teal" to="/account">Return to account sign-in</Link>
      : user ? <>
        <section className="pn-card pn-profile" aria-label="Your profile">
          <span className="pn-avatar pn-avatar--lg"><Avatar user={user}/></span>
          <div className="pn-profile-text"><b>{profileDetails(user).name || 'Your display name'}</b><span>{user.email}</span><em>{user.email_confirmed_at ? 'Email verified' : 'Signed in'}</em></div>
          <button type="button" className="pn-btn pn-btn--ghost" onClick={() => setEditing(true)}>Edit profile</button>
        </section>
        <p className="pn-note">Signed in, your lessons, labs and assessments sync across your devices. Progress made before signing in is added to your account.</p>
        <section className="pn-session"><span>Signed in on this device</span>
          <button type="button" className="pn-btn pn-btn--ghost pn-danger" disabled={busy} onClick={() => run(signOut)}>Sign out</button></section>
        {editing && <ProfileSheet key={user.id} client={client} user={user} busy={busy} run={run} message={message} onMessage={setMessage} onClose={() => setEditing(false)}/>}
      </> : <section className="pn-card pn-authcard">
        <Segmented label="Account action" value={mode === 'recover' ? 'login' : mode} onChange={id => { if (id === 'signup' && (busy || providers?.signup === false)) return; setMode(id); setMessage(''); }} options={[['login', 'Sign in'], ['signup', 'Create account']]}/>
        <form className="pn-form" onSubmit={submit} key={mode}>
          {mode === 'recover' && <><h2 className="pn-section-title">Reset your password</h2><p className="pn-body">We’ll send a recovery link to your email.</p></>}
          {mode === 'signup' && <Field label="Display name"><input name="displayName" required maxLength={100} autoComplete="nickname" placeholder="What should we call you?" disabled={busy}/></Field>}
          <Field label="Email address"><input name="email" type="email" required autoComplete="email" maxLength={254} placeholder="you@example.com" disabled={busy}/></Field>
          {mode === 'login' && <Password label="Password" name="password" required autoComplete="current-password" disabled={busy}/>}
          {mode === 'signup' && <NewPassword disabled={busy}/>}
          {mode === 'signup' && <fieldset className="pn-fieldset"><legend>Pick your first avatar</legend><AvatarGrid value={signupAvatar} onChange={setSignupAvatar} disabled={busy}/><small>You can upload your own photo after signing in.</small></fieldset>}
          {mode !== 'login' && <p className="pn-note">Requesting a new email link replaces any earlier pending request in this browser. Use the newest link.</p>}
          <button className="pn-btn pn-btn--teal" value={mode} disabled={busy || !ready || mode === 'signup' && providers?.signup === false}>{busy ? 'Please wait…' : mode === 'signup' ? 'Create your account' : mode === 'recover' ? 'Send recovery link' : 'Sign in'}</button>
          {mode === 'login' && <button type="button" className="pn-link-btn" disabled={busy} onClick={() => { setMode('recover'); setMessage(''); }}>Forgot your password?</button>}
          {mode === 'recover' && <button type="button" className="pn-link-btn" disabled={busy} onClick={() => { setMode('login'); setMessage(''); }}>Back to sign in</button>}
        </form>
        {mode !== 'recover' && <><p className="pn-or"><span>or</span></p>
          <button type="button" className="pn-btn pn-btn--ghost pn-google" disabled={busy || !ready || providers?.google !== true} onClick={() => run(() => startAuthFlow('google', () => client.auth.signInWithOAuth({provider: 'google', options: {redirectTo: `${window.location.origin}/auth/callback`}}), {replacePending: true}))}><span className="pn-g" aria-hidden="true">G</span>Continue with Google</button>
          {providers?.google === false && <p className="pn-note">Google sign-in is not available yet. You can use email instead.</p>}</>}
      </section>}
    <details className="pn-details"><summary>Having trouble with an email or sign-in link?</summary><p className="pn-note">Start again to clear a pending request. Earlier email links may stop working.</p>
      <button type="button" className="pn-btn pn-btn--ghost" disabled={busy} onClick={() => run(async () => { await restartAuthFlow(); setRecoveryOwner(null); navigate('/account', {replace: true}); setMessage('Flow restarted. Earlier email links may no longer work.'); })}>Restart pending sign-in or email flow</button></details>
  </>;
  const heading = <header className="pn-acct-head"><p className="pn-eyebrow">{solo ? 'Your account' : 'Me'}</p>
    <h1 className="pn-title">{recoveryOwner ? 'Choose a new password' : callbackRoute ? 'Checking your link' : user ? 'Your account' : 'Curiosity looks good on you.'}</h1>
    {!user && !callbackRoute && <p className="pn-body">Create your profile, choose an avatar, and make yourself at home.</p>}</header>;
  const tail = <Link className="pn-link-btn pn-continue" to="/learn/transposable-elements">Continue learning in this browser</Link>;
  if (solo) return <main className="pn-solo" id="main-content" tabIndex={-1}><header><Link to="/" aria-label="SiaSet home"><img src="/branding/siaset-logo-compact-light.svg" alt="SiaSet" width="104" height="30"/></Link></header>{heading}{body}{tail}{confirmNode}</main>;
  return <><MeSummary/><main className="pn-screen pn-account" aria-label="Account">{heading}{body}{tail}</main>{confirmNode}</>;
}

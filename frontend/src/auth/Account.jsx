import {useEffect, useRef, useState} from 'react';
import {Link, useLocation, useNavigate} from 'react-router';
import {useAuth} from './AuthProvider.jsx';
import {finishAuthFlow, restartAuthFlow, startAuthFlow} from './flows.js';
import {authRequestError} from './errors.js';
import ProfileEditor from './ProfileEditor.jsx';
import {PresetAvatar, AvatarChoices} from './Avatar.jsx';
import {NewPasswordFields, PasswordInput} from './PasswordFields.jsx';
import {passwordStrength} from './passwordStrength.js';
import {progressSync} from './ProgressSync.jsx';
import './account.css';
import {t} from '../i18n/index.js';

export default function Account() {
 const location=useLocation(),navigate=useNavigate();
 const {client,user,ready,providers}=useAuth();
 const [message,setMessage]=useState(''),[busy,setBusy]=useState(false),[mode,setMode]=useState('login'),[signupAvatar,setSignupAvatar]=useState('helix');
 const [recoveryOwner,setRecoveryOwner]=useState(null),callback=useRef(null);
 const [confirmationEmail,setConfirmationEmail]=useState('');
 const inFlight=useRef(false);
 const callbackRoute=['/auth/callback','/auth/recovery'].includes(location.pathname);
 useEffect(()=>{
  if(!callbackRoute)return;
  if(!client){window.history.replaceState(window.history.state,'',location.pathname);return;}
  let active=true;callback.current??=finishAuthFlow(client,window.location.href);
  callback.current.then(result=>{if(!active)return;if(result.recovery){setRecoveryOwner(result.owner);setMessage(t('auth.msg.linkVerified'));}else navigate(result.destination,{replace:true});}).catch(()=>{if(active)setMessage(t('auth.msg.linkFailed'));});
  return()=>{active=false;};
 },[client,callbackRoute,location.pathname,navigate]);
 async function run(action){if(inFlight.current)return;inFlight.current=true;setBusy(true);setMessage('');try{await action();}catch(error){setMessage(error.message||t('auth.err.fallback'));}finally{inFlight.current=false;setBusy(false);}}
 async function submit(event){
  event.preventDefault();const form=event.currentTarget,values=new FormData(form),intent=event.nativeEvent.submitter?.value||mode;
  const email=String(values.get('email')||'').trim(),password=String(values.get('password')||''),displayName=String(values.get('displayName')||'').trim();
  const confirmPassword=String(values.get('confirmPassword')||'');
  await run(async()=>{
   if(intent==='login'&&!password)throw Error(t('auth.msg.enterPassword'));
   if(['signup','update'].includes(intent)){
    const strength=passwordStrength(password,{email,name:displayName});
    if(!strength.acceptable)throw Error(t('auth.msg.stronger', {fixes: strength.fixes.join(t('auth.msg.listSep'))}));
    if(password!==confirmPassword)throw Error(t('auth.msg.mismatch'));
   }
   if(intent==='signup'&&(!displayName||displayName.length>100))throw Error(t('auth.err.displayName'));
   if(intent==='update'){
    const verified=await client.auth.getUser();if(!recoveryOwner||verified.error||verified.data.user?.id!==recoveryOwner)throw Error(t('auth.msg.newRecovery'));
    const result=await client.auth.updateUser({password});if(result.error)throw Error(t('auth.msg.updateFailed'));
    form.reset();setRecoveryOwner(null);navigate('/account',{replace:true});setMessage(t('auth.msg.updated'));
   }else if(intent==='login'){
    const result=await client.auth.signInWithPassword({email,password});if(result.error){if(result.error.code==='email_not_confirmed')setConfirmationEmail(email);throw authRequestError(result.error,t('auth.msg.signInFailed'));}
    try{await restartAuthFlow();}catch{/* A verified sign-in must not be reported as failed because optional lease cleanup failed. */}
    setConfirmationEmail('');form.reset();setMessage(t('auth.msg.welcomeBack'));
   }else{
    const result=await startAuthFlow(intent==='recover'?'recovery':'signup',()=>intent==='recover'?client.auth.resetPasswordForEmail(email,{redirectTo:`${window.location.origin}/auth/recovery`}):client.auth.signUp({email,password,options:{emailRedirectTo:`${window.location.origin}/auth/callback`,data:{display_name:displayName,siaset_avatar_preset:signupAvatar}}}),{replacePending:true});
    if(intent==='signup'&&!result.data?.session){setConfirmationEmail(email);setMode('login');}else setConfirmationEmail('');
    form.reset();setMessage(result.data?.session?t('auth.msg.ready'):t('auth.msg.checkEmail'));
   }
  });
 }
 return <main className="dashboard account-page account-studio"><header className="account-page-heading"><p className="eyebrow">{t('auth.page.eyebrow')}</p><h1>{user?t('auth.page.titleUser'):t('auth.page.titleGuest')}</h1><p>{user?t('auth.page.ledeUser'):t('auth.page.ledeGuest')}</p></header>
 <div className="account-layout"><aside className="account-story"><div className="account-avatar-art"><PresetAvatar preset={signupAvatar}/><span className="avatar-orbit-one"/><span className="avatar-orbit-two"/></div><p className="eyebrow">{t('auth.page.storyEyebrow')}</p><h2>{t('auth.page.storyTitle')}</h2><p>{t('auth.page.storyBody')}</p><div className="account-privacy"><b>{t('auth.page.follows')}</b><span>{t('auth.page.followsBody')}</span></div></aside>
 <section className="account-main-panel" aria-label={t('auth.page.settings')}>
 {!client?<p role="status">{t('auth.page.noClient')}</p>:<>
 <p role="status" aria-live="polite" className={`account-status${message?' has-message':''}`}>{message||(!ready?t('auth.page.checking'):user?t('auth.page.signedInAs', {email: <bdi dir="ltr">{user.email||t('auth.page.verifiedAccount')}</bdi>}):t('auth.page.signInOrCreate'))}</p>
 {!user&&confirmationEmail&&!callbackRoute&&<section className="confirmation-help"><b>{t('auth.confirm.title')}</b><p>{t('auth.confirm.body', {email: <bdi dir="ltr">{confirmationEmail}</bdi>})}</p><button disabled={busy} onClick={()=>run(async()=>{await startAuthFlow('signup',()=>client.auth.resend({type:'signup',email:confirmationEmail,options:{emailRedirectTo:`${window.location.origin}/auth/callback`}}),{replacePending:true});setMessage(t('auth.confirm.resent'));})}>{t('btn.resendConfirmation')}</button><button disabled={busy} onClick={()=>{setConfirmationEmail('');setMessage('');setMode('signup');}}>{t('btn.useDifferentEmail')}</button></section>}
 {recoveryOwner?<><h2>{t('auth.newPassword')}</h2><form onSubmit={submit}><NewPasswordFields label={t('auth.newPasswordLabel')} disabled={busy}/><button className="primary-button" value="update" disabled={busy}>{t('btn.updatePassword')}</button></form></>:callbackRoute?<Link to="/account">{t('btn.returnToSignIn')}</Link>:user?<><ProfileEditor key={user.id} client={client} user={user} busy={busy} run={run} onMessage={setMessage}/><div className="account-session"><span>{t('auth.page.thisDevice')}</span><button className="account-text-button" disabled={busy} onClick={()=>run(async()=>{await progressSync.signOut();const result=await client.auth.signOut({scope:'local'});if(result.error)throw Error(t('auth.msg.signOutFailed'));setRecoveryOwner(null);setMessage(t('auth.msg.signedOut'));})}>{t('btn.signOut')}</button></div></>:<>
 <div className="account-mode-tabs" role="group" aria-label={t('auth.page.action')}><button aria-pressed={mode==='login'} disabled={busy} onClick={()=>{setMode('login');setMessage('');}}>{t('btn.signIn')}</button><button aria-pressed={mode==='signup'} disabled={busy||providers?.signup===false} onClick={()=>{setMode('signup');setMessage('');}}>{t('btn.createAccountShort')}</button></div>
 <form onSubmit={submit} key={mode}>
 {mode==='recover'&&<><h2>{t('auth.reset.title')}</h2><p>{t('auth.reset.body')}</p></>}
 {mode==='signup'&&<label>{t('auth.displayName')}<input name="displayName" required maxLength={100} autoComplete="nickname" placeholder={t('auth.namePlaceholder')} disabled={busy}/></label>}
 <label>{t('auth.email')}<input name="email" type="email" dir="ltr" required autoComplete="email" maxLength={254} placeholder="you@example.com" disabled={busy}/></label>
 {mode==='login'&&<PasswordInput label={t('auth.password')} name="password" required autoComplete="current-password" disabled={busy}/>}
 {mode==='signup'&&<NewPasswordFields disabled={busy}/>}
 {mode==='signup'&&<fieldset className="signup-avatars"><legend>{t('auth.firstAvatar')}</legend><AvatarChoices value={signupAvatar} onChange={setSignupAvatar} disabled={busy}/><p>{t('auth.uploadLater')}</p></fieldset>}
 {mode!=='login'&&<p className="profile-save-note">{t('auth.newestLink')}</p>}
 <button className="primary-button account-submit" value={mode} disabled={busy||!ready||mode==='signup'&&providers?.signup===false}>{busy?t('common.wait'):mode==='signup'?t('btn.createYourAccount'):mode==='recover'?t('btn.sendRecovery'):t('btn.signIn')} <span className="rtl-mirror" aria-hidden="true">→</span></button>
 {mode==='login'&&<button type="button" className="account-text-button" disabled={busy} onClick={()=>{setMode('recover');setMessage('');}}>{t('btn.forgotPassword')}</button>}
 </form>
 {mode!=='recover'&&<><div className="account-or-divider"><span>{t('auth.or')}</span></div><button className="google-auth-button" disabled={busy||!ready||providers?.google!==true} onClick={()=>run(()=>startAuthFlow('google',()=>client.auth.signInWithOAuth({provider:'google',options:{redirectTo:`${window.location.origin}/auth/callback`}}),{replacePending:true}))}><span aria-hidden="true">G</span> {t('btn.continueGoogle')}</button>{providers?.google===false&&<p className="provider-unavailable">{t('auth.googleUnavailable')}</p>}</>}
 </>}
 <details className="account-flow-help"><summary>{t('auth.help.summary')}</summary><p>{t('auth.help.body')}</p><button disabled={busy} onClick={()=>run(async()=>{await restartAuthFlow();setRecoveryOwner(null);navigate('/account',{replace:true});setMessage(t('auth.help.restarted'));})}>{t('btn.restartFlow')}</button></details>
 </>}
 <Link className="continue-without-account" to="/learn/transposable-elements">{t('btn.continueInBrowser')} <span className="rtl-mirror" aria-hidden="true">↗</span></Link>
 </section></div></main>;
}

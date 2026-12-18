import { useEffect, useState } from 'react';
import Avatar, { AvatarChoices } from './Avatar.jsx';
import { t } from '../i18n/index.js';
import { prepareAvatar, profileDetails, saveProfile } from './profile.js';

export default function ProfileEditor({client,user,busy,run,onMessage}){
  const initial=profileDetails(user);
  const [name,setName]=useState(initial.name),[preset,setPreset]=useState(initial.preset);
  const [photo,setPhoto]=useState(null),[preview,setPreview]=useState(null),[keepPhoto,setKeepPhoto]=useState(!!initial.path),[processing,setProcessing]=useState(false);
  useEffect(()=>{if(!photo)return;const url=URL.createObjectURL(photo);setPreview(url);return()=>URL.revokeObjectURL(url);},[photo]);
  async function choosePhoto(event){
    const file=event.target.files?.[0];event.target.value='';if(!file)return;
    setProcessing(true);onMessage('');
    try{setPhoto(await prepareAvatar(file));setKeepPhoto(false);}
    catch(error){onMessage(error.message);}finally{setProcessing(false);}
  }
  return <section className="profile-editor"><div className="profile-editor-heading"><div><p className="eyebrow">{t('auth.profile.eyebrow')}</p><h2>{t('auth.profile.title')}</h2></div><span className="account-verified">{user.email_confirmed_at?t('auth.profile.verified'):t('auth.profile.signedIn')}</span></div>
    <div className="profile-live-preview"><Avatar user={keepPhoto?user:null} preview={photo?preview:null} preset={preset}/><div><b>{name.trim()||t('auth.profile.namePlaceholder')}</b><bdi dir="ltr">{user.email}</bdi><small>{t('auth.profile.shown')}</small></div></div>
    <form onSubmit={event=>{event.preventDefault();run(async()=>{await saveProfile(client,user,{name,preset,photo,keepPhoto});setKeepPhoto(!!photo||keepPhoto);setPhoto(null);setPreview(null);onMessage(t('auth.profile.saved'));});}}>
      <label>{t('auth.displayName')}<input value={name} onChange={event=>setName(event.target.value)} maxLength={100} required autoComplete="nickname" disabled={busy}/></label>
      <fieldset disabled={busy||processing}><legend>{t('auth.profile.customAvatar')}</legend><AvatarChoices value={!photo&&!keepPhoto?preset:null} onChange={value=>{setPreset(value);setPhoto(null);setPreview(null);setKeepPhoto(false);}} disabled={busy||processing}/>
        <div className="avatar-upload"><span>{t('auth.profile.ownPhoto')}</span><label className="avatar-upload-button">{processing?t('auth.profile.preparing'):t('btn.uploadPhoto')}<input aria-label={t('auth.profile.uploadAria')} type="file" accept="image/png,image/jpeg,image/webp,image/heic,image/heif" onChange={choosePhoto} disabled={busy||processing}/></label><small>{t('auth.profile.photoRules')}</small></div>
      </fieldset><button className="primary-button" disabled={busy||processing}>{busy?t('common.saving'):t('btn.saveProfile')}</button><p className="profile-save-note">{t('auth.profile.saveNote')}</p>
    </form>
  </section>;
}

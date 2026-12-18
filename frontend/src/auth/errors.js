import {t} from '../i18n/index.js';
// Translate known Auth codes without exposing server diagnostics or account existence.
export function authRequestError(error, fallback=t('auth.err.fallback')) {
  const code=error?.code;
  let message=fallback;
  if(code==='email_not_confirmed')message=t('auth.err.unconfirmed');
  else if(code==='invalid_credentials')message=t('auth.err.credentials');
  else if(['over_email_send_rate_limit','over_request_rate_limit','over_email_send_limit'].includes(code)||error?.status===429)message=t('auth.err.rate');
  else if(['email_address_not_authorized','email_address_not_authorized_for_send','email_provider_disabled'].includes(code))message=t('auth.err.delivery');
  else if(code==='weak_password')message=t('auth.err.weak');
  else if(code==='email_address_invalid')message=t('auth.err.email');
  else if(code==='signup_disabled')message=t('auth.err.signupDisabled');
  else if(error?.name==='AuthRetryableFetchError')message=t('auth.err.network');
  return Object.assign(new Error(message),{code});
}

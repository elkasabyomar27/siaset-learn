import { t } from '../../i18n/index.js';
import { useProgress } from './useProgress.js';
import { progressRepository } from './progressRepository.js';
import { progressSync, useSyncStatus } from '../../auth/ProgressSync.jsx';

const SYNC = {
  off: t('persist.off'),
  syncing: t('persist.syncing'),
  synced: t('persist.synced'),
  error: t('persist.error'),
};

export default function PersistenceStatus() {
  const { status, damaged } = useProgress();
  const { status: sync } = useSyncStatus();
  return <div><p role="status">{status === 'saved'
    ? SYNC[sync]
    : `${status === 'read-failed' ? t('persist.readFailed') : t('persist.writeFailed')} ${t('persist.temporary')}`}
    {damaged && ` ${t('persist.damaged')}`}</p>
    {status !== 'saved' && <button className="outline-button" onClick={() => progressRepository.retry()}>{t('btn.retrySaving')}</button>}
    {status === 'saved' && sync === 'error' && <button className="outline-button" onClick={() => progressSync.syncNow()}>{t('btn.syncNow')}</button>}</div>;
}

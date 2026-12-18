import {useEffect, useState} from 'react';
import {leaderboardRows} from './classModel.js';
import {fmtNumber, t} from '../i18n/index.js';

/**
 * "This week" for one class, from public.class_weekly_xp. If the function is not there yet (migration not applied)
 * or anything else goes wrong, it renders nothing: no error banner, no empty frame.
 */
export default function ClassLeaderboard({client, classId, teacher = false}) {
  const [state, setState] = useState({classId: null, rows: null});
  useEffect(() => {
    let live = true;
    (async () => {
      let rows = null;
      try {
        const {data, error} = await client.rpc('class_weekly_xp', {p_class: classId});
        if (!error && Array.isArray(data)) rows = data;
      } catch { /* the leaderboard is optional */ }
      if (live) setState({classId, rows});
    })();
    return () => { live = false; };
  }, [client, classId]);
  const rows = state.classId === classId ? state.rows : null;
  if (!rows?.length) return null;
  const {shown, me, gap} = leaderboardRows(rows);
  const line = row => <li key={row.rank} className={`pn-lb-row${row.is_me ? ' is-me' : ''}`}>
    <span className="pn-lb-rank">{row.rank}</span><span className="pn-lb-name"><bdi>{row.display_name}</bdi>{row.is_me ? t('phone.board.you') : ''}</span><b className="pn-lb-xp"><bdi dir="ltr">{t('phone.xpAmount', {n: fmtNumber(row.xp)})}</bdi></b>
  </li>;
  return <section className="pn-leaderboard" aria-labelledby={`pn-lb-${classId}`}>
    <h2 className="pn-section-title" id={`pn-lb-${classId}`}>{t('phone.board.week')}<small>{teacher ? t('phone.board.teacherNote') : t('phone.board.studentNote')}</small></h2>
    <ol className="pn-lb">{shown.map(line)}{gap && <li className="pn-lb-gap" aria-hidden="true">…</li>}{me && line(me)}</ol>
  </section>;
}

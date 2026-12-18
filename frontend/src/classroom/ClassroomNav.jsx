import { NavLink } from 'react-router';
import { t } from '../i18n/index.js';

const LINKS = [['/classes', t('route.classes')], ['/play', t('route.live')], ['/teach', t('route.teach')]];

/** The Classroom area's own menu, so students and would-be teachers can reach every classroom page. */
export default function ClassroomNav() {
  return <nav className="classroom-nav" aria-label={t('nav.classroom')}>
    {LINKS.map(([to, label]) => <NavLink key={to} to={to} end={to === '/classes'}>{label}</NavLink>)}
  </nav>;
}

import {allTopics as topics, moduleForTopic, modules} from './curriculum/modules.js';
import {t} from '../../i18n/index.js';
import {experimentFromParams} from './experimentRouting.js';

export function routePresentation(pathname, search = '') {
  pathname = pathname.replace(/\/+$/, '') || '/';
  const learn = '/learn/transposable-elements';
  const lab = '/lab/transposable-elements';
  if (pathname === '/') return {title: t('route.virtualLab'), section: null, identity: '/'};
  if (pathname === lab) {
    const experiment = experimentFromParams(new URLSearchParams(search));
    return {title: experiment === 'tn3' ? t('route.labTn3') : t('route.labTn5'), section: 'labs', identity: `${lab}?experiment=${experiment}`};
  }
  const pages = {
    '/lab': [t('route.labRoom'), null],
    '/learn': [t('route.learn'), 'curriculum'],
    '/stations': [t('route.finder'), 'curriculum'],
    '/practice': [t('route.practice'), 'assessment'],
    '/review': [t('route.review'), 'assessment'],
    '/notebook': [t('route.notebook'), 'progress'],
    '/account': [t('route.account'), null],
    '/auth/callback': [t('route.verify'), null],
    '/auth/recovery': [t('route.recovery'), null],
    [learn]: [t('route.finder'), 'curriculum'],
    [`${lab}/sandbox`]: [t('route.sandbox'), 'sandbox'],
    [`${learn}/assessment`]: [t('route.assessment'), 'assessment'],
    [`${learn}/progress`]: [t('route.progress'), 'progress'],
    '/teach': [t('route.teach'), null],
    '/teach/approve': [t('route.approve'), null],
    '/classes': [t('route.classes'), null],
    '/play': [t('route.play'), null],
  };
  if (pathname.startsWith('/teach/live/')) return {title: t('route.liveHost'), section: null, identity: pathname};
  if (pathname.startsWith('/play/')) return {title: t('route.live'), section: null, identity: pathname};
  // Every module's own path page (e.g. /learn/dna-extraction) is titled with its module.
  const module = modules.find(m => m.basePath === pathname);
  const page = pages[pathname] || (module && [module.title, 'curriculum']);
  if (page) return {title: page[0], section: page[1], identity: pathname};
  const topic = topics.find(t => t.lessonId && pathname === `${moduleForTopic(t.id).basePath}/${t.id}`);
  return {title: topic ? t('route.lesson', {title: topic.title, n: topic.order}) : t('route.notFound'), section: topic ? 'curriculum' : null, identity: pathname};
}

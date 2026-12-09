import resources from './resources.json';

const pages = new Map(resources.filter(row => row.id.startsWith('/')).map(row => [row.id, row]));
export const activitySections = {
  '/account': 'Account', '/garage': 'My Garage', '/garage/maintenance': 'Maintenance',
  '/manage': 'Management', '/sponsors': 'Sponsorships', '/privacy': 'Privacy',
  '/terms': 'Terms of use', '/accessibility': 'Accessibility', '/contact': 'Contact',
  '/community/specialists': 'Specialist finder', '/community/threads': 'Discussions',
  '/community/garages': 'Shared cars', '/community/policies': 'Community policies',
  '/support': 'Account help and support', '/admin': 'My contributions',
  '/copyright': 'Copyright and permissions', '/partnerships': 'Retailer links and ads',
  '/community/new': 'Write a post', '/community/settings': 'Community settings',
  '/sponsors/account': 'Business account', '/parts/reference': 'OEM references',
  '/other': 'Other or unavailable page',
} as const;
export type ActivityPage = {resource: string; series: string; mode: string};

/** Only editorial paths and fixed categories leave the browser. Query values and record IDs never do. */
export function activityPage(href: string, origin: string): ActivityPage | null {
  try {
    const url = new URL(href, origin);
    if (url.origin !== origin) return null;
    const path = url.pathname.replace(/\/$/, '') || '/';
    const requestedSeries=url.searchParams.get('series') || '';
    const series = path.match(/^\/(e30|e34|e36)(?=\/|$)/)?.[1] || (['e30','e34','e36'].includes(requestedSeries)?requestedSeries:'e34');
    const local = path.replace(/^\/e(?:30|34|36)(?=\/|$)/, '') || '/';
    if(/^\/(?:reports|garage\/reports)(?:\/|$)/.test(local))return null;
    const mode = local === '/workshop/repair' || url.searchParams.get('mode') === 'repair' ? 'repair'
      : local === '/workshop' && url.searchParams.get('mode') === 'build' ? 'build' : 'browse';
    let resource: string;
    if (local.startsWith('/manage')) resource = '/manage';
    else if (/^\/garage\/maintenance(?:\/|$)/.test(local)) resource = '/garage/maintenance';
    else if (/^\/garage(?:\/|$)/.test(local)) resource = '/garage';
    else if (/^\/account(?:\/|$)/.test(local) || local === '/auth/callback') resource = '/account';
    else if (local === '/workshop/repair') resource = series === 'e34' ? '/workshop' : '/' + series + '/workshop';
    else if (local === '/parts') resource = series === 'e34' ? '/parts/catalog' : '/' + series + '/parts/catalog';
    else if (pages.has(path)) resource = path;
    else if (series === 'e34' && pages.has(local)) resource = local;
    else if (/^\/community\/cars(?:\/|$)/.test(local)) resource = '/community/cars';
    else if (/^\/community\/(specialists|threads|garages|policies)(?:\/|$)/.test(local)) resource = '/community/' + local.split('/')[2];
    else if (Object.hasOwn(activitySections, local)) resource = local;
    else if (local.startsWith('/community')) resource = '/community/threads';
    else if (local.startsWith('/builds')) resource = '/builds';
    else if (local.startsWith('/sponsors')) resource = '/sponsors';
    else {
      // A new guide or manual remains visible as a section until its editorial registry is updated.
      const section = local.split('/')[1];
      const fallback = section === 'guides' || section === 'repairs' ? '/repairs' : section === 'manual' ? '/manual' : section === 'quick-reference' ? '/quick-reference' : null;
      resource = fallback ? (series === 'e34' ? fallback : '/' + series + fallback) : '/other';
    }
    return {resource, series, mode};
  } catch { return null; }
}

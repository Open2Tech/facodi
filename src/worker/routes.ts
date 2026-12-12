import { LEGAL_DOCUMENTS } from '../components/legal/legalDocuments';
export { isPrivateRoute, NOINDEX } from '../shared/seo/indexingPolicy';

/**
 * Server-side view of the React Router table in src/App.tsx, used by the Cloudflare Worker to
 * answer requests that match no static file. Kept in sync by routes.test.ts, which reads App.tsx.
 * Relative imports only: wrangler bundles this file without the Vite "@/" alias.
 */

/** Built by scripts/generate-seo-snapshots.mjs; served for "/" only. */
export const HOME_SNAPSHOT_FILE = '__home.html';
/** Only present in a fresh Workers build with a transient catalogue failure. */
export const SEO_CATALOG_UNAVAILABLE_FILE = '__seo-catalog-unavailable.txt';

/** Permanently map retired public URLs to their current equivalents, without blanket SPA rewrites. */
const LEGACY_PUBLIC_REDIRECTS: Readonly<Record<string, string>> = {
  '/pt': '/',
  '/es': '/',
  '/fr': '/',
  '/sobre': '/about',
  '/roadmap': '/about',
  '/unidades-curriculares': '/units',
  '/slides': '/sequences',
  '/pt/slides': '/sequences',
  '/explore/content': '/resources',
  '/explore': '/resources',
  '/infrastructure': '/about',
  '/academic-model': '/how-it-works',
  // Recovered public editorial archive; exact historical paths only.
  '/blog': 'https://edu-facodi.odoo.com/en/noticias',
  '/pt/blog': 'https://edu-facodi.odoo.com/pt_PT/noticias',
  '/blog/our-blog-1': 'https://edu-facodi.odoo.com/en/noticias',
  '/blog/viagem-1': 'https://edu-facodi.odoo.com/en/noticias',
  '/blog/our-blog-1/do-youtube-ao-facodi-3': 'https://edu-facodi.odoo.com/pt_PT/noticias/do-youtube-ao-facodi',
  '/blog/our-blog-1/from-studying-on-youtube-to-an-open-education-platform-facodi-presented-in-gdansk-4': 'https://edu-facodi.odoo.com/en/noticias/facodi-apresentada-em-gdansk',
  '/blog/viagem-1/from-studying-on-youtube-to-an-open-learning-platform-facodi-presented-in-gdansk-1': 'https://edu-facodi.odoo.com/en/noticias/facodi-apresentada-em-gdansk',
  '/pt/blog/viagem-1/monynha-softwares-e-facodi-o-que-as-liga-e-o-que-continua-separado-2': 'https://edu-facodi.odoo.com/pt_PT/noticias/monynha-softwares-e-facodi',
};

export function legacyPublicRedirect(pathname: string): string | null {
  return LEGACY_PUBLIC_REDIRECTS[pathname.length > 1 ? pathname.replace(/[/]+$/, '') : pathname] ?? null;
}

const STATIC_ROUTES = new Set([
  '/', '/about', '/admin', '/auth', '/auth/callback', '/auth/reset-password', '/community', '/community/join',
  '/courses', '/cultura', '/barbarizador', '/dashboard', '/editor', '/editor/community', '/editor/culture', '/editor/course-quality', '/editor/email-templates', '/editor/knowledge-factory',
  '/editor/playlists', '/editor/project-credits', '/editor/sequence-order', '/editor/study-paths', '/editor/suggestions',
  '/facodi', '/how-it-works', '/labs', '/login', '/modules', '/notes', '/playlists/submit', '/profile', '/resources',
  '/sequences', '/suggest', '/units',
  ...LEGAL_DOCUMENTS.map(document => `/${document}`),
]);

/**
 * Content pages. A slug published after the last build has no snapshot yet, so these still get the
 * app shell with 200; the page itself marks a missing item noindex. Only paths outside every route
 * are answered with 404.
 */
const DYNAMIC_ROUTES = [
  /^\/courses\/[^/]+$/,
  /^\/courses\/[^/]+\/units\/[^/]+$/,
  /^\/modules\/[^/]+$/,
  /^\/resources\/[^/]+$/,
  /^\/sequences\/[^/]+$/,
];

const normalize = (pathname: string) => (pathname.length > 1 ? pathname.replace(/\/+$/, '') || '/' : pathname);

export function isAppRoute(pathname: string) {
  const path = normalize(pathname);
  return STATIC_ROUTES.has(path) || DYNAMIC_ROUTES.some(route => route.test(path));
}

/** Same protections public/_headers gives to static files. */
export const SECURITY_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
};


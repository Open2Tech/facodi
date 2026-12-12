export const MY_ROUTES = {
  overview: '/my',
  profile: '/my/profile',
  notes: '/my/notes',
  barbarizers: '/my/barbarizadores',
} as const;

export const LEGACY_MY_ROUTES = {
  '/dashboard': MY_ROUTES.overview,
  '/profile': MY_ROUTES.profile,
  '/barbarizador': MY_ROUTES.barbarizers,
} as const;

const privateDestinations = [
  ...Object.values(MY_ROUTES),
  '/playlists/submit',
  '/community/join',
  '/suggest',
  '/editor',
  '/editor/study-paths',
  '/editor/sequence-order',
  '/editor/course-quality',
  '/editor/culture',
  '/editor/knowledge-factory',
  '/editor/project-credits',
  '/editor/email-templates',
  '/editor/community',
  '/editor/playlists',
  '/editor/suggestions',
  '/admin',
];
/** Public pages that invite signing in to save something (notes, sequence progress) and expect the learner back. */
const contentDestination = /^\/(?:modules|resources|sequences)\/[\w.-]+$|^\/courses\/[\w.-]+(?:\/units\/[\w.-]+)?$/;
const internalOrigin = 'https://internal.invalid';

function internalUrl(value: unknown): URL | null {
  if (typeof value !== 'string' || !value || /[\\\s]/.test(value) || [...value].some(char => char.charCodeAt(0) < 32) || !value.startsWith('/') || value.startsWith('//')) return null;
  const url = new URL(value, internalOrigin);
  return url.origin === internalOrigin ? url : null;
}

export function safeReturnPath(value: string | null | undefined): string {
  const url = internalUrl(value);
  if (!url) return MY_ROUTES.overview;
  const path = url.pathname.replace(/\/+$/, '') || '/';
  const destination = path === '/notes' ? MY_ROUTES.notes
    : Object.entries(LEGACY_MY_ROUTES).find(([legacy]) => legacy === path)?.[1] ?? path;
  return privateDestinations.includes(destination) || destination === '/labs' || contentDestination.test(destination)
    ? `${destination}${url.search}${url.hash}`
    : MY_ROUTES.overview;
}

/** Use a catalogue origin only when it points to the expected local listing. */
export function catalogReturnPath(state: unknown, fallback: string): string {
  const value = state && typeof state === 'object' && 'catalogReturn' in state ? state.catalogReturn : null;
  const url = internalUrl(value);
  return url && url.pathname === new URL(fallback, internalOrigin).pathname
    ? `${url.pathname}${url.search}${url.hash}`
    : fallback;
}

/** Explicit return navigation is eligible for in-memory scroll restoration only for a valid origin. */
export function catalogReturnLinkState(state: unknown, fallback: string): { restoreCatalog: true } | undefined {
  const value = state && typeof state === 'object' && 'catalogReturn' in state ? state.catalogReturn : null;
  const url = internalUrl(value);
  return url && url.pathname === new URL(fallback, internalOrigin).pathname ? { restoreCatalog: true } : undefined;
}

export function safeExternalUrl(value: string | null | undefined): string | undefined {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? url.href : undefined;
  } catch {
    return undefined;
  }
}

/** Keep editorial links in the visitor's supported Odoo language; do not rewrite other sources. */
export function projectSourceUrl(value: string | null | undefined, language: string): string | undefined {
  const href = safeExternalUrl(value);
  if (!href) return undefined;
  const url = new URL(href);
  if (url.origin !== 'https://edu-facodi.odoo.com' || !/^\/(?:pt_PT\/|en\/)?noticias(?:\/[a-z0-9-]+)?\/?$/.test(url.pathname)) return href;
  const locale = language.split(/[-_]/)[0].toLowerCase();
  if (locale !== 'pt' && locale !== 'en') return href;
  url.pathname = (locale === 'en' ? '/en' : '/pt_PT') + url.pathname.replace(/^\/(?:pt_PT|en)(?=\/)/, '');
  return url.href;
}

/** Shared indexing policy for the browser and Cloudflare Worker.
 * Keep the static-assets rules in public/_headers aligned with these prefixes.
 * This is SEO policy only; authentication and RLS enforce access separately.
 */
export const PRIVATE_ROUTE_PREFIXES = [
  '/my', '/login', '/auth', '/barbarizador', '/dashboard', '/profile', '/editor', '/admin',
  '/notes', '/suggest', '/playlists', '/community/join',
] as const;

export const NOINDEX = 'noindex, nofollow, noarchive';

export function isPrivateRoute(pathname: string): boolean {
  const path = pathname.toLowerCase();
  return PRIVATE_ROUTE_PREFIXES.some(prefix => path.startsWith(prefix));
}

export function isPreviewHost(hostname: string): boolean {
  return /\.workers\.dev$/i.test(hostname);
}

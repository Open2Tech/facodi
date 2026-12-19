import { SITE_NAME, SITE_ORIGIN, canonicalUrl, headTags, renderHeadTags, STATIC_HEAD_ATTRIBUTE, type PageMeta } from './seo';
import { isPrivateRoute } from './indexingPolicy';

const SEO_BLOCK = /<!-- seo:start[^>]*-->[\s\S]*?<!-- seo:end -->/;
const SNAPSHOT_SEGMENT = /^[A-Za-z0-9._~%-]+$/;

function safeSegments(path: string) {
  const segments = path.split('/').filter(Boolean);
  if (!segments.length || segments.some(segment => {
    if (!SNAPSHOT_SEGMENT.test(segment)) return true;
    try {
      const decoded = decodeURIComponent(segment);
      return decoded === '.' || decoded === '..' || /[/\\\0]/.test(decoded);
    } catch {
      return true;
    }
  })) throw new Error(`Unsafe SEO snapshot path: ${path}`);
  return segments.map(segment => decodeURIComponent(segment));
}

/** Workers maps `/courses/example` to this extensionless HTML asset without redirecting. */
export function snapshotFilePath(outputDirectory: string, route: string) {
  const segments = safeSegments(route);
  const last = segments[segments.length - 1];
  if (!last) throw new Error(`SEO snapshot route must not be root: ${route}`);
  const suffix = [...segments.slice(0, -1), `${last}.html`].join('/');
  return `${outputDirectory.replace(/[\\/]+$/, '')}/${suffix}`;
}

export type SnapshotLink = { name: string; path: string };

/** A deterministic, bounded preview of a public catalogue. Detail pages and
 * the sitemap still expose the entire catalogue; avoid a huge landing-page HTML.
 */
export function catalogPreviewLinks(links: SnapshotLink[], limit = 24): SnapshotLink[] {
  return [...new Map(links.map(link => [link.path, link])).values()]
    .sort((a, b) => a.name.localeCompare(b.name, 'pt') || a.path.localeCompare(b.path, 'en'))
    .slice(0, limit);
}

const ROOT_ELEMENT = '<div id="root"></div>';
const escapeText = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function breadcrumbLinks(page: PageMeta): SnapshotLink[] {
  const list = page.jsonLd?.find(item => item['@type'] === 'BreadcrumbList');
  const items = Array.isArray(list?.itemListElement) ? list.itemListElement as { name?: unknown; item?: unknown }[] : [];
  return items.flatMap(item => (typeof item.name === 'string' && typeof item.item === 'string' && item.item.startsWith(SITE_ORIGIN)
    ? [{ name: item.name, path: item.item.slice(SITE_ORIGIN.length) || '/' }]
    : []));
}

const anchor = (link: SnapshotLink) => `<a href="${escapeText(link.path)}">${escapeText(link.name)}</a>`;

/** A titled group of public links; ordered groups keep a curated reading order (a sequence, a unit trail). */
export type SnapshotSection = { title?: string; ordered?: boolean; links: SnapshotLink[] };

function faqItems(page: PageMeta) {
  const faq = page.jsonLd?.find(item => item['@type'] === 'FAQPage');
  const entries = Array.isArray(faq?.mainEntity) ? faq.mainEntity as { name?: unknown; acceptedAnswer?: { text?: unknown } }[] : [];
  return entries.flatMap(entry => (typeof entry.name === 'string' && typeof entry.acceptedAnswer?.text === 'string'
    ? [{ question: entry.name, answer: entry.acceptedAnswer.text }]
    : []));
}

function renderSection(section: SnapshotSection) {
  if (!section.links.length) return '';
  const tag = section.ordered ? 'ol' : 'ul';
  const heading = section.title ? `<h2>${escapeText(section.title)}</h2>` : '';
  return `\n      ${heading}<${tag}>${section.links.map(link => `<li>${anchor(link)}</li>`).join('')}</${tag}>`;
}

/**
 * Plain HTML for crawlers and answer engines that never run JavaScript: the page heading,
 * its description, the breadcrumb, the FAQ it declares in structured data and the public
 * pages it links to. React's createRoot replaces it on the first render, so people only see
 * it until the app loads.
 */
export function renderSnapshotBody(page: PageMeta, sections: SnapshotSection[] = []) {
  const crumbs = [{ name: SITE_NAME, path: '/' }, ...breadcrumbLinks(page).filter(link => link.path !== '/' && link.path !== page.path)];
  const faq = faqItems(page).map(item => `\n      <h2>${escapeText(item.question)}</h2><p>${escapeText(item.answer)}</p>`).join('');
  return [
    `<main ${STATIC_HEAD_ATTRIBUTE} style="max-width:72ch;margin:0 auto;padding:3rem 1.25rem;font-family:system-ui,sans-serif;line-height:1.5">`,
    `      <nav aria-label="breadcrumb">${crumbs.map(anchor).join(' › ')}</nav>`,
    `      <h1>${escapeText(page.title)}</h1>`,
    `      <p>${escapeText(page.description)}</p>${faq}${sections.map(renderSection).join('')}`,
    '    </main>',
  ].join('\n');
}

export function renderSnapshotHtml(shell: string, page: PageMeta, sections: SnapshotSection[] = []) {
  if (!SEO_BLOCK.test(shell)) throw new Error('SPA shell is missing its seo:start/end block.');
  const tags = renderHeadTags(headTags(page));
  const language = page.language && /^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/i.test(page.language) ? page.language : 'pt';
  const html = shell.replace(/(<html\b[^>]*\blang=")[^"]*(")/i, `$1${language}$2`)
    .replace(SEO_BLOCK, () => `<!-- seo:start · generated for ${page.path} -->\n    ${tags}\n    <!-- seo:end -->`);
  return html.includes(ROOT_ELEMENT)
    ? html.replace(ROOT_ELEMENT, () => `<div id="root">\n    ${renderSnapshotBody(page, sections)}\n    </div>`)
    : html;
}

export type LlmsSection = { title: string; links: (SnapshotLink & { note?: string })[] };

/** `/llms.txt` (llmstxt.org): a plain map of the public catalogue for language models. */
export function renderLlmsTxt(intro: { summary: string; details: string[] }, sections: LlmsSection[]) {
  const line = (value: string) => value.replace(/\s+/g, ' ').trim();
  const blocks = sections.filter(section => section.links.length).map(section => [
    `## ${line(section.title)}`,
    '',
    ...section.links.map(link => `- [${line(link.name).replace(/[[\]]/g, '')}](${canonicalUrl(link.path)})${link.note ? `: ${line(link.note)}` : ''}`),
  ].join('\n'));
  return [`# ${SITE_NAME}`, '', `> ${line(intro.summary)}`, '', intro.details.map(line).join('\n\n'), '', blocks.join('\n\n'), ''].join('\n');
}

export function exactSnapshotCount(contentRange: string | null, label: string) {
  const count = contentRange?.match(/^(?:\d+-\d+|\*)\/(\d+)$/);
  const total = count ? Number(count[1]) : NaN;
  if (!Number.isSafeInteger(total)) throw new Error(`Cannot verify the exact count of ${label}.`);
  return total;
}

export function assertCompleteSequenceSnapshot(sequences: unknown, contentRange: string | null) {
  if (!Array.isArray(sequences)) throw new Error('Unexpected response while reading public editorial sequences.');
  const total = exactSnapshotCount(contentRange, 'public editorial sequences');
  if (total >= 500) {
    throw new Error('Public editorial sequence RPC reached its 500-row limit; sitemap completeness cannot be guaranteed.');
  }
  if (sequences.length !== total) {
    throw new Error(`Public editorial sequence response is incomplete (${sequences.length}/${total}).`);
  }
}

function escapeXml(value: string) {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

/** Produces a deterministic sitemap from canonical public paths only. */
export function renderSitemap(paths: string[]) {
  for (const path of paths) {
    const clean = path.split(/[?#]/)[0];
    if (!clean.startsWith('/') || clean.startsWith('//') || isPrivateRoute(clean)) {
      throw new Error(`Invalid public sitemap path: ${path}`);
    }
  }
  const canonicalPaths = [...new Set(paths.map(canonicalUrl))].sort();
  if (canonicalPaths.length > 50_000) throw new Error('Sitemap exceeds the 50,000 URL limit; split it before publishing.');
  const locations = canonicalPaths.map(url => `  <url><loc>${escapeXml(url)}</loc></url>`);
  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...locations,
    '</urlset>',
    '',
  ].join('\n');
  if (new TextEncoder().encode(xml).byteLength > 50 * 1024 * 1024) {
    throw new Error('Sitemap exceeds the 50 MB limit; split it before publishing.');
  }
  return xml;
}

export type FeedItem = { title: string; path: string; description: string; date: string; category?: string; language?: string };

/** RSS 2.0 for published news. Dates are the editorial publication dates, newest first. */
export function renderRssFeed(channel: { title: string; description: string; path: string; feedPath: string; language: string }, items: FeedItem[]) {
  const sorted = [...items].sort((a, b) => b.date.localeCompare(a.date) || a.path.localeCompare(b.path));
  const rfc822 = (date: string) => new Date(`${date.slice(0, 10)}T00:00:00Z`).toUTCString();
  const entries = sorted.map(item => [
    '    <item>',
    `      <title>${escapeXml(item.title)}</title>`,
    `      <link>${escapeXml(canonicalUrl(item.path))}</link>`,
    `      <guid isPermaLink="true">${escapeXml(canonicalUrl(item.path))}</guid>`,
    `      <description>${escapeXml(item.description)}</description>`,
    `      <pubDate>${rfc822(item.date)}</pubDate>`,
    item.category ? `      <category>${escapeXml(item.category)}</category>` : '',
    item.language ? `      <dc:language>${escapeXml(item.language)}</dc:language>` : '',
    '    </item>',
  ].filter(Boolean).join('\n'));
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">',
    '  <channel>',
    `    <title>${escapeXml(channel.title)}</title>`,
    `    <link>${escapeXml(canonicalUrl(channel.path))}</link>`,
    `    <atom:link href="${escapeXml(canonicalUrl(channel.feedPath))}" rel="self" type="application/rss+xml"/>`,
    `    <description>${escapeXml(channel.description)}</description>`,
    `    <language>${escapeXml(channel.language)}</language>`,
    sorted[0] ? `    <lastBuildDate>${rfc822(sorted[0].date)}</lastBuildDate>` : '',
    ...entries,
    '  </channel>',
    '</rss>',
    '',
  ].filter(Boolean).join('\n');
}

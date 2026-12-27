import { createElement } from 'react';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it } from 'vitest';
import { aboutMeta, courseMeta, personMeta, publicationMeta } from './seo';
import { assertCompleteSequenceSnapshot, catalogPreviewLinks, renderLlmsTxt, renderRssFeed, renderSitemap, renderSnapshotBody, renderSnapshotHtml, snapshotFilePath } from './snapshots';

describe('build-time SEO snapshots', () => {
  it('writes extensionless Worker routes as sibling .html files', () => {
    expect(snapshotFilePath('dist', '/courses/lesti')).toBe('dist/courses/lesti.html');
    expect(snapshotFilePath('dist/', '/courses/lesti%20test')).toBe('dist/courses/lesti test.html');
    expect(snapshotFilePath('dist', '/courses/educa%C3%A7%C3%A3o')).toBe('dist/courses/educação.html');
    expect(() => snapshotFilePath('dist', '/courses/../index')).toThrow('Unsafe SEO snapshot path');
    expect(() => snapshotFilePath('dist', '/courses/%2Fprivate')).toThrow('Unsafe SEO snapshot path');
  });

  it('replaces only the shell metadata block with the requested page metadata', () => {
    const shell = '<head><!-- seo:start old -->old tags<!-- seo:end --><meta name="theme-color" content="blue"></head>';
    const html = renderSnapshotHtml(shell, {
      title: 'LESTI', description: 'Curso público.', path: '/courses/lesti',
    });
    expect(html).toContain('<title data-seo-shell>LESTI — FACODI</title>');
    expect(html).toContain('<link data-seo-shell rel="canonical" href="https://facodi.com/courses/lesti" />');
    expect(html).toContain('<meta name="theme-color" content="blue">');
    expect(html).not.toContain('old tags');
    expect(() => renderSnapshotHtml('<head></head>', {
      title: 'Missing block', description: 'Invalid shell.', path: '/',
    })).toThrow('missing its seo:start/end block');
  });

  it('inserts dollar sequences in metadata literally without duplicating the shell', () => {
    const shell = '<head><!-- seo:start old -->old tags<!-- seo:end --><meta name="theme-color" content="blue"></head>';
    const html = renderSnapshotHtml(shell, {
      title: "Custo $& $' $` $$", description: 'Curso público.', path: '/courses/custo',
    });
    expect(html).toContain("<title data-seo-shell>Custo $&amp; $' $` $$ — FACODI</title>");
    expect(html.match(/<meta name="theme-color"/g)).toHaveLength(1);
    expect(html).not.toContain('old tags');
  });

  it('rejects capped, truncated, or unverifiable public sequence responses', () => {
    expect(() => assertCompleteSequenceSnapshot([], '*/0')).not.toThrow();
    expect(() => assertCompleteSequenceSnapshot(Array(499), '0-498/499')).not.toThrow();
    expect(() => assertCompleteSequenceSnapshot(Array(500), '0-499/500')).toThrow('500-row limit');
    expect(() => assertCompleteSequenceSnapshot(Array(10), '0-9/90')).toThrow('incomplete');
    expect(() => assertCompleteSequenceSnapshot([], null)).toThrow('exact count');
    expect(() => assertCompleteSequenceSnapshot({}, '*/0')).toThrow('Unexpected response');
  });

  it('deduplicates canonical URLs and XML-escapes sitemap entries', () => {
    expect(renderSitemap(['/courses/lesti', '/courses/lesti?from=search', '/resources/a&b'])).toBe([
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      '  <url><loc>https://facodi.com/courses/lesti</loc></url>',
      '  <url><loc>https://facodi.com/resources/a&amp;b</loc></url>',
      '</urlset>',
      '',
    ].join('\n'));
  });

  it('rejects private paths, external origins and oversized sitemaps', () => {
    for (const path of ['/suggest', '/dashboard', '/editor/review', '//other.example', 'https://other.example/']) {
      expect(() => renderSitemap([path])).toThrow('Invalid public sitemap path');
    }
    expect(() => renderSitemap(Array.from({ length: 50_001 }, (_, i) => `/resources/${i}`))).toThrow('50,000 URL limit');
    expect(renderSitemap(['/resources/z', '/courses/b', '/courses/a']))
      .toBe(renderSitemap(['/courses/a', '/resources/z', '/courses/b']));
  });

  it('sets the static document language from known page metadata', () => {
    const shell = '<html lang="pt"><head><!-- seo:start -->old<!-- seo:end --></head></html>';
    expect(renderSnapshotHtml(shell, { title: 'Study', description: 'Public.', path: '/resources/study', language: 'en' }))
      .toContain('<html lang="en">');
    expect(renderSnapshotHtml(shell, { title: 'Study', description: 'Public.', path: '/resources/study', language: 'en" onload="bad' }))
      .toContain('<html lang="pt">');
  });

  it('gives crawlers without JavaScript the heading, description, breadcrumb and public links', () => {
    const page = courseMeta({ slug: 'lesti', title: 'LESTI <beta>', summary: 'Curso & percurso.' }, { courses: 'Cursos' });
    const shell = '<head><!-- seo:start -->old<!-- seo:end --></head><body><div id="root"></div></body>';
    const html = renderSnapshotHtml(shell, page, [{ links: [{ name: 'Cálculo I', path: '/courses/lesti/units/calculo' }] }]);
    expect(html).toContain('<h1>LESTI &lt;beta&gt;</h1>');
    expect(html).toContain('<p>Curso &amp; percurso.</p>');
    expect(html).toContain('<nav aria-label="breadcrumb"><a href="/">FACODI</a> › <a href="/courses">Cursos</a></nav>');
    expect(html).toContain('<li><a href="/courses/lesti/units/calculo">Cálculo I</a></li>');
    expect(html.match(/<div id="root">/g)).toHaveLength(1);
    expect(renderSnapshotHtml('<head><!-- seo:start -->old<!-- seo:end --></head><body></body>', page)).not.toContain('<main');
  });

  it('keeps catalogue previews bounded, alphabetic and deduplicated by public path', () => {
    const links = [
      { name: 'Zoologia', path: '/resources/z' },
      { name: 'Álgebra', path: '/resources/a' },
      { name: 'Biologia', path: '/resources/b' },
      { name: 'Álgebra', path: '/resources/a' },
    ];
    expect(catalogPreviewLinks(links, 2)).toEqual([links[1], links[2]]);
    expect(catalogPreviewLinks(links.reverse(), 2).map(link => link.path))
      .toEqual(['/resources/a', '/resources/b']);
    expect(catalogPreviewLinks([])).toEqual([]);
    expect(catalogPreviewLinks(Array.from({ length: 30 }, (_, i) => ({
      name: String(i), path: '/resources/' + i,
    })))).toHaveLength(24);
  });

  it('renders titled link groups, keeping curated order as an ordered list and skipping empty groups', () => {
    const body = renderSnapshotBody({ title: 'Sequência', description: 'Aulas.', path: '/sequences/a' }, [
      { title: '2 aulas', ordered: true, links: [{ name: 'Limites', path: '/resources/limites' }, { name: 'Derivadas', path: '/resources/derivadas' }] },
      { title: 'Vazia', links: [] },
    ]);
    expect(body).toContain('<h2>2 aulas</h2><ol><li><a href="/resources/limites">Limites</a></li><li><a href="/resources/derivadas">Derivadas</a></li></ol>');
    expect(body).not.toContain('Vazia');
  });

  it('writes the FAQ declared in structured data as visible questions and answers', () => {
    const page = aboutMeta({ title: 'Sobre', description: 'Projeto.' }, [{ question: 'É gratuita?', answer: 'Sim & sem conta.' }]);
    expect(renderSnapshotBody(page)).toContain('<h2>É gratuita?</h2><p>Sim &amp; sem conta.</p>');
  });

  it('lets React replace the static body on its first render', async () => {
    const container = document.createElement('div');
    container.innerHTML = renderSnapshotBody({ title: 'Cursos', description: 'Catálogo.', path: '/courses' });
    const root = createRoot(container);
    await act(async () => root.render(createElement('p', null, 'app')));
    expect(container.innerHTML).toBe('<p>app</p>');
    root.unmount();
  });

  it('writes llms.txt as a plain markdown map with canonical links and no empty sections', () => {
    const text = renderLlmsTxt({ summary: 'Um campus  aberto.', details: ['Sem conta.', 'Com curadoria.'] }, [
      { title: 'Cursos', links: [{ name: 'Gestão [UAlg]', path: '/courses/gestao', note: 'Universidade do Algarve' }] },
      { title: 'Vazia', links: [] },
    ]);
    expect(text).toBe([
      '# FACODI', '', '> Um campus aberto.', '', 'Sem conta.', '', 'Com curadoria.', '',
      '## Cursos', '', '- [Gestão UAlg](https://facodi.com/courses/gestao): Universidade do Algarve', '',
    ].join('\n'));
  });
});

describe('editorial SEO', () => {
  const article = {
    slug: 'facodi-apresentada-em-gdansk', title: 'FACODI em Gdańsk', summary: 'Apresentação & debate.', category: 'event', language: 'pt',
    published_on: '2026-05-14', date_precision: 'month',
    people: [
      { name: 'Marcelo Santos', role: 'author', kind: 'person', path: '/people/marcelo-santos' },
      { name: 'SEA-EU', role: 'institution', kind: 'organization', url: 'https://sea-eu.org' },
    ],
  };

  it('describes news as NewsArticle with precision-truncated dates and credited entities', () => {
    const meta = publicationMeta(article, { news: 'Notícias' });
    const [schema] = meta.jsonLd ?? [];
    expect(meta.path).toBe('/news/facodi-apresentada-em-gdansk');
    expect(schema).toMatchObject({
      '@type': 'NewsArticle', datePublished: '2026-05',
      author: [{ '@type': 'Person', name: 'Marcelo Santos', url: 'https://facodi.com/people/marcelo-santos' }],
      mentions: [{ '@type': 'Organization', name: 'SEA-EU', url: 'https://sea-eu.org' }],
    });
    expect(publicationMeta({ ...article, category: 'story' }, { news: 'Notícias' }).jsonLd?.[0]['@type']).toBe('Article');
    expect(publicationMeta({ ...article, noindex: true }, { news: 'Notícias' }).noindex).toBe(true);
  });

  it('shares an editorial photo when present and a generated title card otherwise, never for drafts', () => {
    expect(publicationMeta(article, { news: 'Notícias' }).image).toMatchObject({
      url: 'https://facodi.com/og/news-facodi-apresentada-em-gdansk.png', width: 1200, height: 630,
      generatedCover: { kind: 'news', filename: 'news-facodi-apresentada-em-gdansk.png', theme: 'campus' },
    });
    expect(publicationMeta({ ...article, cover: { url: '/media/gdansk.webp', alt: 'Painel' } }, { news: 'Notícias' }).image)
      .toEqual({ url: 'https://facodi.com/media/gdansk.webp', alt: 'Painel' });
    expect(publicationMeta({ ...article, noindex: true }, { news: 'Notícias' }).image).toBeNull();
  });

  it('gives people a ProfilePage with only the links they authorised', () => {
    const meta = personMeta({ slug: 'marcelo-santos', name: 'Marcelo Santos', role: 'Fundador', description: 'Bio.', photo: '/team/m.jpeg', links: ['https://github.com/m'] }, { about: 'Sobre', culture: 'Cultura' });
    expect(meta.image?.url).toBe('https://facodi.com/team/m.jpeg');
    expect(meta.jsonLd?.[0]).toMatchObject({ '@type': 'ProfilePage', mainEntity: { '@type': 'Person', sameAs: ['https://github.com/m'], memberOf: { '@id': 'https://facodi.com/#organization' } } });
  });

  it('does not present credited cultural creators as FACODI members', () => {
    const meta = personMeta({ slug: 'diana', name: 'Diana', role: 'Realização', description: 'Curta.', creator: true }, { about: 'Sobre', culture: 'Cultura' });
    expect(meta.jsonLd?.[0]).not.toHaveProperty('mainEntity.memberOf');
    expect(JSON.stringify(meta.jsonLd?.[1])).toContain('/cultura');
  });

  it('renders an escaped RSS feed, newest first', () => {
    const xml = renderRssFeed(
      { title: 'Notícias · FACODI', description: 'D', path: '/news', feedPath: '/news/feed.xml', language: 'pt' },
      [
        { title: 'Antiga', path: '/news/a', description: 'x', date: '2025-01-02' },
        { title: 'A & B', path: '/news/b', description: '<b>', date: '2026-05-14', category: 'Evento' },
      ],
    );
    expect(xml.indexOf('A &amp; B')).toBeLessThan(xml.indexOf('Antiga'));
    expect(xml).toContain('<guid isPermaLink="true">https://facodi.com/news/b</guid>');
    expect(xml).toContain('<description>&lt;b&gt;</description>');
    expect(xml).toContain('<pubDate>Thu, 14 May 2026 00:00:00 GMT</pubDate>');
    expect(xml).toContain('<atom:link href="https://facodi.com/news/feed.xml" rel="self"');
  });
});

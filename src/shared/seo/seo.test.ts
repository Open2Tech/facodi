import { describe, expect, it } from 'vitest';
import en from '@/i18n/locales/en.json';
import es from '@/i18n/locales/es.json';
import fr from '@/i18n/locales/fr.json';
import pt from '@/i18n/locales/pt.json';
import indexHtml from '../../../index.html?raw';
import { aboutMeta, courseMeta, headTags, homeMeta, metaDescription, renderHeadTags, resourceMeta, sequenceMeta, SOCIAL_PROFILES, subjectDescription, unitMeta } from './seo';
import { STATIC_SEO_PATHS, staticRouteMeta } from './staticPages';

const translate = (messages: object) => (key: string) => {
  const value = key.split('.').reduce<unknown>((current, part) => (current as Record<string, unknown> | undefined)?.[part], messages);
  if (typeof value !== 'string' || !value.trim()) throw new Error(`Missing SEO translation: ${key}`);
  return value;
};

const find = (tags: ReturnType<typeof headTags>, key: string) =>
  tags.find(tag => (tag.tag === 'meta' && (tag.name === key || tag.property === key)) || (tag.tag === 'link' && tag.rel === key));

describe('page metadata', () => {
  it('cuts long plain-text descriptions on a word boundary', () => {
    const text = metaDescription(`<p>${'palavra '.repeat(40)}</p>`);
    expect(text.length).toBeLessThanOrEqual(160);
    expect(text).toMatch(/palavra…$/);
    expect(metaDescription('  ', 'Fallback &amp; more')).toBe('Fallback & more');
  });

  it('gives indexable pages a canonical on facodi.com and noindex pages none', () => {
    const page = unitMeta({ slug: 'calculo', title: 'Cálculo', summary: null, language: 'pt-BR' }, { slug: 'lesti', title: 'LESTI' }, { courses: 'Cursos' });
    const tags = headTags(page);
    expect(find(tags, 'canonical')).toMatchObject({ href: 'https://facodi.com/courses/lesti/units/calculo' });
    expect(find(tags, 'og:locale')).toMatchObject({ content: 'pt_BR' });
    expect(find(tags, 'description')).toMatchObject({ content: 'Cálculo — LESTI' });
    const hidden = headTags({ ...page, noindex: true });
    expect(find(hidden, 'canonical')).toBeUndefined();
    expect(find(hidden, 'robots')).toMatchObject({ content: 'noindex, follow' });
  });

  it('describes videos with their YouTube still and modules at their own route', () => {
    const video = resourceMeta({ slug: 'v', title: 'Aula', object_type: 'video', description: null }, { youtubeId: 'abcdefghijk', durationSeconds: 90 }, { resources: 'Recursos', type: 'Vídeo' });
    expect(video.type).toBe('video.other');
    expect(find(headTags(video), 'twitter:image:alt')).toEqual({
      tag: 'meta', name: 'twitter:image:alt', content: 'Aula',
    });
    expect(video.image?.url).toBe('https://i.ytimg.com/vi/abcdefghijk/hqdefault.jpg');
    expect(video.jsonLd?.[0]).toMatchObject({ '@type': 'VideoObject', duration: 'PT90S' });
    expect(video.jsonLd?.[0]).not.toHaveProperty('uploadDate');
    const dated = resourceMeta({ slug: 'v', title: 'Aula', object_type: 'video' }, { youtubeId: 'abcdefghijk', durationSeconds: 90, uploadDate: '2024-06-15' }, { resources: 'Recursos', type: 'Vídeo' });
    expect(dated.jsonLd?.[0]).toMatchObject({ '@type': 'VideoObject', uploadDate: '2024-06-15' });
    const module = resourceMeta({ slug: 'm 1', title: 'Módulo', object_type: 'module' }, null, { resources: 'Recursos', type: 'Módulo' });
    expect(module.path).toBe('/modules/m%201');
    expect(module.image).toBeNull();
  });

  it('preserves previously published communication preview URLs and uses generic course covers', () => {
    const course = courseMeta({ slug: 'ciencias-da-comunicacao', title: 'Ciências da Comunicação' }, { courses: 'Cursos' });
    const sequence = sequenceMeta({
      slug: 'facodi-lcc-podcast', title: 'Podcast', items: [], coverYoutubeId: 'abcdefghijk',
    }, { sequences: 'Sequências' });
    for (const [page, kind, filename] of [
      [course, 'course', 'lcc-course.png'],
      [sequence, 'sequence', 'lcc-sequence-facodi-lcc-podcast.png'],
    ] as const) {
      expect(page.image).toMatchObject({
        url: `https://facodi.com/og/${filename}`, width: 1200, height: 630,
        generatedCover: { kind, filename },
      });
    }
    const otherCourse = courseMeta({ slug: 'lesti', title: 'LESTI' }, { courses: 'Cursos' });
    expect(otherCourse.image).toMatchObject({
      url: 'https://facodi.com/og/course-lesti.png', width: 1200, height: 630,
      generatedCover: { kind: 'course', filename: 'course-lesti.png', theme: 'campus' },
    });
    const unit = unitMeta({ slug: 'calculo', title: 'Cálculo' }, { slug: 'lesti', title: 'LESTI' }, { courses: 'Cursos' });
    expect(unit.image).toMatchObject({ url: otherCourse.image?.url, alt: 'FACODI — LESTI' });
    expect(unit.image).not.toHaveProperty('generatedCover');
    const withoutVideo = sequenceMeta({ slug: 'estudo', title: 'Estudo', items: [] }, { sequences: 'Sequências' });
    expect(withoutVideo.image).toMatchObject({ generatedCover: { kind: 'sequence', filename: 'sequence-estudo.png', theme: 'campus' } });
    const unsafe = sequenceMeta({ slug: '../fora', title: 'Unsafe', items: [], coverYoutubeId: 'invalid' }, { sequences: 'Sequências' });
    expect(unsafe.image).toBeNull();
    expect(courseMeta({ slug: 'história', title: 'História' }, { courses: 'Cursos' }).image).toBeNull();
  });

  it('uses the sequence list count and reviewed cover without inventing item names', () => {
    const page = sequenceMeta({
      slug: 'study-path', title: 'Study path', description: 'Public sequence.',
      language: 'en', items: [], itemCount: 7, coverYoutubeId: 'abcdefghijk',
    }, { sequences: 'Study sequences' });
    expect(page.image?.url).toBe('https://i.ytimg.com/vi/abcdefghijk/hqdefault.jpg');
    expect(page.jsonLd?.[0]).toMatchObject({ '@type': 'ItemList', numberOfItems: 7 });
    expect(page.jsonLd?.[0]).not.toHaveProperty('itemListElement');
  });

  it('does not claim zero lessons or a generated cover before sequence details are known', () => {
    const page = sequenceMeta({ slug: 'study', title: 'Study' }, { sequences: 'Sequences' });
    expect(page.jsonLd?.[0]).not.toHaveProperty('numberOfItems');
    expect(page.jsonLd?.[0]).not.toHaveProperty('itemListElement');
    expect(page.image).toBeNull();
  });

  it('never lets catalogue text close the JSON-LD script', () => {
    const tags = headTags({ title: 'x', description: 'x', path: '/', jsonLd: [{ name: '</script><script>alert(1)</script>' }] });
    const html = renderHeadTags(tags);
    expect(html.match(/<\/script>/g)).toHaveLength(1);
  });

  it('keeps the SPA shell in index.html in sync with the home descriptor', () => {
    const shell = indexHtml.match(/<!-- seo:start[^>]*-->\s*([\s\S]*?)\s*<!-- seo:end -->/)?.[1];
    // The shell also serves the SPA fallback, so it carries no canonical or og:url.
    const expected = renderHeadTags(headTags(staticRouteMeta('/', translate(pt)))
      .filter(tag => !(tag.tag === 'link' && tag.rel === 'canonical') && !(tag.tag === 'meta' && tag.property === 'og:url')));
    expect(shell).toBe(expected);
  });

  it.each(Object.entries({ pt, en, es, fr }))('builds every public static descriptor in %s', (language, messages) => {
    expect(new Set(STATIC_SEO_PATHS).size).toBe(STATIC_SEO_PATHS.length);
    for (const path of STATIC_SEO_PATHS) {
      const page = staticRouteMeta(path, translate(messages), language);
      expect(page).toMatchObject({ path, language });
      expect(find(headTags(page), 'canonical')).toMatchObject({ href: `https://facodi.com${path}` });
    }
    const home = staticRouteMeta('/', translate(messages), language);
    expect(home.jsonLd?.[1]).toMatchObject({ inLanguage: language });
  });

  it('leads boilerplate descriptions with the page subject, without repeating a subject already named', () => {
    expect(subjectDescription('Derivadas', 'Vídeo externo do canal X.')).toBe('Derivadas. Vídeo externo do canal X.');
    expect(subjectDescription('O que é um limite?', 'Vídeo externo.')).toBe('O que é um limite? Vídeo externo.');
    expect(subjectDescription('Derivadas', 'Tema do vídeo: derivadas e regras.')).toBe('Tema do vídeo: derivadas e regras.');
    expect(subjectDescription('Derivadas', '', 'Vídeo: Derivadas')).toBe('Vídeo: Derivadas');
  });

  it('tells assistants how to search the public library', () => {
    const home = homeMeta({ title: 'FACODI', description: 'Campus aberto.' });
    expect(home.jsonLd?.[1]).toMatchObject({
      '@type': 'WebSite',
      potentialAction: { '@type': 'SearchAction', target: { urlTemplate: 'https://facodi.com/resources?search={search_term_string}' } },
    });
  });

  it('links the organization to its official profiles', () => {
    const home = homeMeta({ title: 'FACODI', description: 'Campus aberto.' });
    expect(home.jsonLd?.[0]).toMatchObject({ '@type': 'Organization', description: 'Campus aberto.', sameAs: [...SOCIAL_PROFILES] });
  });

  it('adds an FAQ to the project page only when there is copy to answer with', () => {
    const labels = { title: 'Sobre', description: 'História.' };
    const page = aboutMeta(labels, [{ question: 'É gratuita?', answer: '<p>Sem conta e sem paywall.</p>' }]);
    expect(page.path).toBe('/about');
    expect(page.jsonLd?.[page.jsonLd.length - 1]).toEqual({
      '@context': 'https://schema.org', '@type': 'FAQPage',
      mainEntity: [{ '@type': 'Question', name: 'É gratuita?', acceptedAnswer: { '@type': 'Answer', text: 'Sem conta e sem paywall.' } }],
    });
    expect(aboutMeta(labels, []).jsonLd?.some(item => item['@type'] === 'FAQPage')).toBe(false);
  });
});

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import pt from '../src/i18n/locales/pt.json';
import { videoInfo } from '../src/entities/course/video.ts';
import {
  coursePath, courseMeta, metaDescription, NEWS_FEED_PATH, newsPath, personMeta, publicationMeta,
  resourceMeta, sequenceMeta, sequencePath, unitMeta,
} from '../src/shared/seo/seo.ts';
import { STATIC_SEO_PATHS, staticRouteMeta } from '../src/shared/seo/staticPages.ts';
import { HOME_SNAPSHOT_FILE } from '../src/worker/routes.ts';
import { snapshotSequenceObjects } from './seo-catalog-pagination.mjs';
import { createPublicCatalogueReader } from './seo-public-catalogue-reader.mjs';
import { compileFormulaMathSnapshot } from './formula-math-snapshot.mjs';
import { writeSocialCover } from './generate-facodi-social-covers.mjs';
import {
  catalogPreviewLinks, renderLlmsTxt, renderRssFeed, renderSitemap, renderSnapshotHtml, snapshotFilePath,
} from '../src/shared/seo/snapshots.ts';

const outputDirectory = path.resolve('dist');
const copy = key => key.split('.').reduce((value, part) => value?.[part], pt);
const staticPages = STATIC_SEO_PATHS.map(route => staticRouteMeta(route, copy));

const { isBuildPlaceholder, readPublicPages, readPublications, summary } = createPublicCatalogueReader();
process.on('exit', () => {
  if (!isBuildPlaceholder) console.log('FACODI SEO read summary: ' + JSON.stringify(summary()));
});

async function writeSnapshot(shell, page, sections = []) {
  const file = snapshotFilePath(outputDirectory, page.path);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, renderSnapshotHtml(shell, page, sections), 'utf8');
}

/** Runs `task` over `items` with a small, fixed number of requests in flight. */
async function mapLimit(items, limit, task) {
  const results = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const index = next++;
      results[index] = await task(items[index]);
    }
  }));
  return results;
}

const pages = new Map(staticPages.map(page => [page.path, page]));
// Link public listings to detail pages and courses to their units without querying the learning graph.
const sections = new Map();
const addSection = (pagePath, section) => {
  if (section.links.length) sections.set(pagePath, [...(sections.get(pagePath) ?? []), section]);
};
/** One section per title, links in first-seen order and without repeats. */
function mergeSections(list = []) {
  const merged = new Map();
  for (const section of list) {
    const key = section.title ?? '';
    const current = merged.get(key) ?? { ...section, links: [] };
    const seen = new Set(current.links.map(link => link.path));
    current.links.push(...section.links.filter(link => !seen.has(link.path) && seen.add(link.path)));
    merged.set(key, current);
  }
  return [...merged.values()];
}
const llmsCourses = [];
const llmsSequences = [];
const addPage = page => {
  if (pages.has(page.path)) throw new Error(`Duplicate public SEO snapshot route: ${page.path}`);
  pages.set(page.path, page);
};

// A full walk reads ~14k public rows; routine local builds against production
// starved learner requests into statement timeouts, so only deploy builds,
// local Supabase stacks and explicit opt-ins read the live catalogue.
const localProject = ['127.0.0.1', 'localhost', '[::1]'].includes(new URL(process.env.VITE_SUPABASE_URL).hostname);
const readsLiveCatalogue = process.env.WORKERS_CI === '1' || process.env.FACODI_SEO_LIVE === '1' || localProject;

let catalogue;
let editorial;
if (isBuildPlaceholder) {
  console.warn('FACODI SEO snapshots: Supabase environment is a CI placeholder; generating static pages only.');
} else if (!readsLiveCatalogue) {
  console.warn('FACODI SEO snapshots: local build; generating static pages only. Set FACODI_SEO_LIVE=1 to read the live catalogue.');
} else {
  catalogue = await readPublicPages();
  editorial = await readPublications();
}
if (catalogue) {
  const { courses, units, resources } = catalogue;
  const sequences = snapshotSequenceObjects(resources);

  for (const course of courses) {
    addPage(courseMeta(course, { courses: pt.nav.courses }));
    llmsCourses.push({ name: course.title, path: coursePath(course.slug), note: [course.institution, metaDescription(course.summary, '', 200)].filter(Boolean).join(' — ') });
  }
  const courseUnits = new Map();
  const publicUnits = [];
  for (const unit of units) {
    const course = Array.isArray(unit.courses) ? unit.courses[0] : unit.courses;
    if (!unit.slug || !course?.slug) continue;
    const page = unitMeta(unit, course, { courses: pt.nav.courses });
    addPage(page);
    publicUnits.push({ ...unit, page: page.path, name: page.title });
    const coursePage = coursePath(course.slug);
    courseUnits.set(coursePage, [...(courseUnits.get(coursePage) ?? []), { name: unit.title, path: page.path }]);
  }
  for (const [coursePage, list] of courseUnits) addSection(coursePage, { title: pt.catalog.units, links: list });
  addSection('/courses', { links: llmsCourses.map(({ name, path: href }) => ({ name, path: href })) });

  addSection('/units', {
    title: pt.catalog.units,
    links: catalogPreviewLinks(publicUnits.map(unit => ({ name: unit.name, path: unit.page })), 48),
  });
  addSection('/units', {
    title: pt.nav.courses,
    links: llmsCourses.map(({ name, path }) => ({ name, path })),
  });

  const sequenceSlugs = new Set(sequences.map(sequence => sequence.slug));
  const publicCourseObjectIds = new Set(courses.map(course => course.learning_object_id).filter(Boolean));
  const publicUnitObjectIds = new Set(units.map(unit => unit.learning_object_id).filter(Boolean));
  // Canonical resource pages used by the public library's HTML previews.
  const objectPages = new Map();
  for (const resource of resources) {
    if (resource.object_type === 'course' && publicCourseObjectIds.has(resource.id)) continue;
    if (resource.object_type === 'curricular_unit' && publicUnitObjectIds.has(resource.id)) continue;
    if (resource.object_type === 'playlist' && sequenceSlugs.has(resource.slug)) {
      continue;
    }
    const page = resourceMeta(
      resource,
      resource.object_type === 'video' ? videoInfo(resource.metadata, resource.source_url) : null,
      { resources: pt.nav.resources, type: pt.objectTypes[resource.object_type] ?? resource.object_type },
    );
    addPage(page);
    objectPages.set(resource.id, { name: resource.title, path: page.path });
  }

  // Match the public library's supported discovery types; all links are derived
  // from the already-filtered, canonical snapshot graph, never from draft data.
  for (const type of ['module', 'document', 'external_resource', 'video']) {
    addSection('/resources', {
      title: pt.objectTypes[type],
      links: catalogPreviewLinks(resources
        .filter(resource => resource.object_type === type)
        .flatMap(resource => {
          const link = objectPages.get(resource.id);
          return link && pages.has(link.path) ? [link] : [];
        })),
    });
  }

  sequences.forEach(sequence => {
    const path = sequencePath(sequence.slug);
    llmsSequences.push({ name: sequence.title, path, note: metaDescription(sequence.description, '', 200) });
    addPage(sequenceMeta({
      slug: sequence.slug,
      title: sequence.title,
      description: sequence.description,
      language: sequence.language,
    }, { sequences: pt.sequences.title }));
  });

  addSection('/sequences', { links: llmsSequences.map(({ name, path: href }) => ({ name, path: href })) });
  console.log(`FACODI SEO snapshots: ${courses.length} courses, ${units.length} units, ${resources.length} learning objects, ${sequences.length} sequences.`);
}

const llmsNews = [];
const llmsPeople = [];
const llmsCreators = [];
const feedItems = [];
if (editorial) {
  const personLinks = new Map();
  for (const person of editorial.people) {
    const page = personMeta({
      slug: person.slug, name: person.display_name, role: person.role_label,
      description: person.description || person.headline, affiliation: person.affiliation, photo: person.photo_url,
      links: (Array.isArray(person.links) ? person.links : []).map(link => link?.url).filter(url => typeof url === 'string' && url.startsWith('https://')),
      creator: person.relationship_kind === 'cultural_credit',
    }, { about: pt.nav.about, culture: pt.culture.nav });
    addPage(page);
    personLinks.set(person.slug, { name: person.display_name, path: page.path, creator: person.relationship_kind === 'cultural_credit' });
    (person.relationship_kind === 'cultural_credit' ? llmsCreators : llmsPeople).push({ name: person.display_name, path: page.path, note: person.role_label });
  }
  const credited = new Map();
  for (const publication of editorial.publications) {
    const people = (publication.people ?? []).filter(credit => credit.profile)
      .sort((a, b) => a.sort_order - b.sort_order)
      .map(credit => ({
        name: credit.profile.display_name, role: credit.role, kind: credit.profile.entity_kind,
        path: personLinks.get(credit.profile.slug)?.path ?? null, url: credit.profile.website_url,
      }));
    const page = publicationMeta({
      ...publication, language: publication.original_language,
      cover: publication.cover_image_url ? { url: publication.cover_image_url, alt: publication.cover_image_alt } : null,
      people,
    }, { news: pt.news.title });
    addPage(page);
    const link = { name: publication.title, path: page.path };
    addSection('/news', { links: [link] });
    addSection(page.path, { title: pt.news.people, links: people.flatMap(person => person.path ? [{ name: person.name, path: person.path }] : []) });
    for (const person of people) {
      if (person.path) credited.set(person.path, [...(credited.get(person.path) ?? []), link]);
    }
    llmsNews.push({ ...link, note: metaDescription(publication.summary, '', 200) });
    feedItems.push({
      title: publication.title, path: newsPath(publication.slug), description: publication.summary,
      date: publication.published_on, category: pt.news.categories[publication.category] ?? publication.category,
      language: publication.original_language,
    });
  }
  for (const [personPage, links] of credited) addSection(personPage, { title: pt.people.publications, links });
  // Credited creators are not FACODI people; they belong to the culture showcase, not the project team.
  const directory = [...personLinks.values()];
  addSection('/about', { title: pt.news.people, links: directory.filter(person => !person.creator).map(({ name, path: href }) => ({ name, path: href })) });
  addSection('/cultura', { title: pt.culture.creator.directory, links: directory.filter(person => person.creator).map(({ name, path: href }) => ({ name, path: href })) });
  console.log(`FACODI SEO snapshots: ${editorial.publications.length} publications, ${editorial.people.length} public people.`);
}
// The feed always exists so the advertised alternate link never 404s.
await mkdir(path.join(outputDirectory, path.dirname(NEWS_FEED_PATH)), { recursive: true });
await writeFile(path.join(outputDirectory, NEWS_FEED_PATH), renderRssFeed(
  { title: `${pt.news.title} · FACODI`, description: pt.news.description, path: '/news', feedPath: NEWS_FEED_PATH, language: 'pt' },
  feedItems,
), 'utf8');

// The same navigation is offered by the public resource explorer.
addSection('/resources', {
  title: pt.resourceExplorer.guidedTitle,
  links: staticPages.filter(page => ['/sequences', '/labs', '/courses', '/units'].includes(page.path))
    .map(page => ({ name: page.title, path: page.path })),
});

// Generate only the covers declared by public page metadata, then verify the emitted PNG.
const generatedCovers = [...pages.values()].filter(page => page.image?.generatedCover);
await mapLimit(generatedCovers, 4, async page => {
  const { generatedCover, width, height } = page.image;
  const destination = await writeSocialCover(outputDirectory, generatedCover, page.title);
  const png = await readFile(destination);
  const pngSignature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  if (png.length < 33 || !png.subarray(0, 8).equals(pngSignature) ||
      png.readUInt32BE(16) !== width || png.readUInt32BE(20) !== height)
    throw new Error(`Invalid ${width}x${height} PNG social cover for ${page.path}: ${generatedCover.filename}`);
});

// Compile a derived rendering asset from the public catalogue; no extra DB scan.
const formulaMath = compileFormulaMathSnapshot(catalogue?.resources ?? []);
await writeFile(path.join(outputDirectory, 'lab-formulas-mathml.json'), JSON.stringify(formulaMath.snapshot), 'utf8');
console.log(`FACODI Lab MathML: ${formulaMath.snapshot.entries.length} expressions compiled; ${formulaMath.skipped} unsupported expressions use the LaTeX fallback.`);
const shell = await readFile(path.join(outputDirectory, 'index.html'), 'utf8');
for (const page of pages.values()) {
  if (page.path !== '/') await writeSnapshot(shell, page, mergeSections(sections.get(page.path)));
}

// The home snapshot cannot live in index.html: that file is also the SPA shell every app route
// falls back to. It is written aside and served for "/" only by the Worker (src/worker).
const home = pages.get('/');
if (home) {
  const learn = staticPages.filter(page => ['/courses', '/units', '/resources', '/labs', '/sequences', '/how-it-works', '/about'].includes(page.path))
    .map(page => ({ name: page.title, path: page.path }));
  await writeFile(path.join(outputDirectory, HOME_SNAPSHOT_FILE), renderSnapshotHtml(shell, home, [
    { title: pt.footer.learn, links: learn },
    { title: pt.nav.courses, links: llmsCourses.map(({ name, path: href }) => ({ name, path: href })) },
  ]), 'utf8');
}

const staticLink = page => ({ name: page.title, path: page.path, note: page.description });
const llmsTxt = renderLlmsTxt(
  { summary: pt.brand.description, details: [pt.about.seaeuScope, pt.about.principles.open.text, pt.about.principles.curated.text] },
  [
    { title: 'Descoberta', links: [
      { name: 'Sitemap XML', path: '/sitemap.xml' },
      { name: 'Catálogo público completo em texto', path: '/llms-full.txt' },
    ] },
    { title: pt.footer.learn, links: staticPages.filter(page => ['/courses', '/units', '/resources', '/labs', '/sequences', '/how-it-works'].includes(page.path)).map(staticLink) },
    { title: pt.nav.courses, links: llmsCourses },
    { title: pt.sequences.title, links: llmsSequences },
    { title: pt.footer.project, links: staticPages.filter(page => ['/about', '/news', '/community'].includes(page.path)).map(staticLink) },
    { title: pt.news.title, links: llmsNews },
    { title: pt.news.people, links: llmsPeople },
    { title: pt.culture.creator.directory, links: llmsCreators },
  ],
);
const llmsFull = renderLlmsTxt(
  { summary: pt.brand.description, details: [
    'Mapa gerado no build a partir do catálogo público da FACODI. Apenas títulos, descrições e ligações públicas; sem dados de contas.',
    'Os recursos externos mantêm a autoria e o alojamento originais. A presença no catálogo não implica acreditação ou licença verificada.',
  ] },
  [{ title: 'Catálogo público', links: [...pages.values()].map(staticLink) }],
);
await writeFile(path.join(outputDirectory, 'llms.txt'), llmsTxt, 'utf8');
await writeFile(path.join(outputDirectory, 'llms-full.txt'), llmsFull, 'utf8');
await writeFile(path.join(outputDirectory, 'sitemap.xml'), renderSitemap([...pages.values()].filter(page => !page.noindex).map(page => page.path)), 'utf8');
console.log(`FACODI SEO snapshots: wrote ${pages.size - 1} HTML snapshots plus the home (${HOME_SNAPSHOT_FILE}), ${pages.size} sitemap URLs, llms.txt and llms-full.txt.`);

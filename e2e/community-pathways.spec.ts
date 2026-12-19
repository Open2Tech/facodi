import { expect, test } from '@playwright/test';

const editions = Array.from({ length: 5 }, (_, index) => {
  const edition_slugs = { en: `pathway-${index}-en`, pt: `pathway-${index}-pt` };
  const metadata = { presentation: { kind: 'community_course', layout: 'lesson_reader' }, edition_slugs };
  return [
    { id: `${index}-en`, slug: edition_slugs.en, title: `Accounting pathway ${index + 1}`, language: 'en', tags: ['accounting'], description: '', metadata },
    { id: `${index}-pt`, slug: edition_slugs.pt, title: `Caminho de contabilidade ${index + 1}`, language: 'pt', tags: ['accounting'], description: '', metadata },
  ];
}).flat();

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('i18nextLng', 'en'));
  await page.route('**/rest/v1/**', route => route.fulfill({
    json: [], headers: { 'content-range': '0-0/0', 'access-control-expose-headers': 'content-range' },
  }));
  await page.route('**/rest/v1/learning_objects*', route => route.fulfill({
    json: new URL(route.request().url()).searchParams.has('metadata') ? editions : [],
  }));
});

for (const width of [375, 768, 1440]) {
  test(`community pathways remain compact and scrollable at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/courses');
    const section = page.getByRole('region', { name: 'Community pathways' });
    const track = section.getByRole('list');
    await expect(section).toBeVisible();
    await expect(track.getByRole('listitem')).toHaveCount(5);
    await expect(track.getByRole('link', { name: 'Start pathway: Accounting pathway 1' })).toHaveAttribute('href', '/resources/pathway-0-en');
    await expect(track.getByRole('link', { name: /PT — Caminho de contabilidade 1/ })).toHaveAttribute('href', '/resources/pathway-0-pt');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    expect(await track.evaluate(element => element.scrollWidth > element.clientWidth)).toBe(true);
    expect(await track.evaluate(element => new Set(Array.from(element.children, child => Math.round(child.getBoundingClientRect().top))).size)).toBe(1);
    const previous = section.getByRole('button', { name: 'Previous' });
    const next = section.getByRole('button', { name: 'Next' });
    await expect(previous).toBeDisabled();
    await expect(next).toBeEnabled();
    await next.click();
    await expect.poll(() => track.evaluate(element => element.scrollLeft)).toBeGreaterThan(0);
    await expect(previous).toBeEnabled();
    await previous.click();
    await expect.poll(() => track.evaluate(element => element.scrollLeft)).toBe(0);
    await page.screenshot({ path: `test-results/community-pathways-${width}.png`, fullPage: true });
  });
}

test('signed-in community learner starts, completes, reloads and resumes a lesson', async ({ page }, testInfo) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const duplicateKeyErrors: string[] = [];
  page.on('console', message => {
    if (message.type() === 'error' && message.text().includes('Encountered two children with the same key')) duplicateKeyErrors.push(message.text());
  });
  const user = { id: '11111111-1111-4111-8111-111111111111', email: 'learner@example.test', aud: 'authenticated', role: 'authenticated', created_at: '2026-01-01T00:00:00Z', app_metadata: {}, user_metadata: { full_name: 'Test Learner' }, identities: [] };
  const now = Math.floor(Date.now() / 1000);
  const payload = { sub: user.id, aud: 'authenticated', role: 'authenticated', exp: now + 3600, iat: now, app_metadata: {} };
  const token = `${Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url')}.${Buffer.from(JSON.stringify(payload)).toString('base64url')}.test-signature`;
  const session = { access_token: token, refresh_token: 'test-refresh-token', token_type: 'bearer', expires_in: 3600, expires_at: now + 3600, user };
  await page.route('**/auth/v1/**', route => {
    const path = new URL(route.request().url()).pathname;
    return route.fulfill({ json: path.endsWith('/user') ? user : path.endsWith('/logout') ? {} : session });
  });
  const course = { ...editions[0], object_type: 'collection', published: true, status: 'active', source_type: 'manual', source_url: null, objectives: [], keywords: [] };
  const portuguese = { ...course, ...editions[1] };
  const source = {
    id: 'academic-source', title: 'Original public exercise', source_url: 'https://example.org/exercise', object_type: 'external_resource',
    source_first: true, resource_kind: 'published_exercises', author: 'Original Author', publisher: 'University Archive',
    publication_year: 2024, publication_scope: 'original_link_only',
  };
  const modules = ['Introduction', 'Practice'].map((title, i) => ({
    id: `module-${i}`, slug: `pathway-module-${i}`, title, description: `Lesson content ${i + 1}`,
    object_type: 'module', language: 'en', status: 'active', published: true, tags: [], objectives: [], metadata: { course_reader: { slug: course.slug, lesson: i + 1 }, translation_group: 'test-lesson-' + i, references: i === 0 ? [source.source_url] : [] }, source_url: null,
  }));
  const translated = modules.map((module, index) => ({ ...module, id: 'pt-' + module.id, slug: 'pt-' + module.slug,
    title: ['Introdução', 'Prática'][index], description: 'Conteúdo da aula ' + (index + 1), language: 'pt',
    metadata: { ...module.metadata, course_reader: { slug: portuguese.slug, lesson: index + 1 } },
  }));
  const allModules = [...modules, ...translated];
  const relations = [course, portuguese].flatMap((edition, index) => (index ? translated : modules).map((module, i) => ({
    parent_object_id: edition.id, child_object_id: module.id, position: i + 1,
  })));
  let releaseLessonMaterials!: () => void;
  const lessonMaterialsReady = new Promise<void>(resolve => { releaseLessonMaterials = resolve; });
  const progress = new Map<string, { module_id: string; status: string; completed_at: string | null; updated_at: string }>();
  await page.route('**/rest/v1/learning_objects*', route => {
    const params = new URL(route.request().url()).searchParams;
    const slug = params.get('slug')?.replace(/^eq\./, '');
    if (slug) {
      const item = [course, portuguese, ...allModules].find(row => row.slug === slug);
      return route.fulfill({ json: item ? [item] : [] });
    }
    if (params.has('metadata')) return route.fulfill({ json: [course, portuguese] });
    if (params.get('object_type') === 'eq.module') return route.fulfill({ json: allModules.filter(module => (params.get('id') ?? '').includes(module.id) && (params.get('id') ?? '').replace(/^in\.\(/, '').replace(/\)$/, '').split(',').map(id => id.replace(/"/g, '')).includes(module.id)) });
    return route.fulfill({ json: [] });
  });
  await page.route('**/rest/v1/learning_object_relations*', async route => {
    const params = new URL(route.request().url()).searchParams;
    if (params.get('relation_type') !== 'eq.contains') return route.fulfill({ json: [] });
    const parent = params.get('parent_object_id') ?? '';
    const child = params.get('child_object_id') ?? '';
    if (parent === 'eq.' + modules[0].id) {
      await lessonMaterialsReady;
      return route.fulfill({ json: [{ child_object_id: source.id, position: 1, child: source }] });
    }
    const selected = relations.filter(row => parent ? parent.includes(row.parent_object_id) : child ? child === 'eq.' + row.child_object_id : false);
    return route.fulfill({ json: params.get('select')?.includes('child:learning_objects')
      ? selected.map(row => ({ ...row, child: allModules.find(module => module.id === row.child_object_id) ?? null })) : selected });
  });
  await page.route('**/rest/v1/rpc/get_my_community_progress_v1', route => {
    const { p_module_ids } = route.request().postDataJSON();
    return route.fulfill({ json: [...progress.values()].filter(row => p_module_ids.includes(row.module_id)) });
  });
  await page.route('**/rest/v1/rpc/set_my_community_progress_v1', route => {
    const { p_module_id, p_completed } = route.request().postDataJSON();
    const selected = allModules.find(module => module.id === p_module_id);
    if (!selected) throw new Error('Unknown module');
    for (const equivalent of allModules.filter(module => module.metadata.translation_group === selected.metadata.translation_group)) {
      const previous = progress.get(equivalent.id);
      if (p_completed !== undefined || !previous) progress.set(equivalent.id, {
        module_id: equivalent.id, status: p_completed ? 'completed' : 'in_progress',
        completed_at: p_completed ? new Date().toISOString() : null, updated_at: new Date().toISOString(),
      });
    }
    return route.fulfill({ status: 204, body: '' });
  });
  await page.goto('/resources/' + course.slug);
  try {
    await expect(page.getByText('Lesson content 1')).toBeVisible();
  } finally {
    releaseLessonMaterials();
  }
  await expect(page.getByRole('link', { name: source.title })).toHaveAttribute('href', source.source_url);
  await expect(page.getByText('Original Author · University Archive · 2024')).toBeVisible();
  await expect(page.locator(`a[href="${source.source_url}"]`)).toHaveCount(1);
  await page.getByRole('listitem').filter({ hasText: 'Original Author · University Archive · 2024' })
    .screenshot({ path: testInfo.outputPath('reader-source.png') });
  await expect(page.getByRole('link', { name: 'Sign in to save progress' })).toBeVisible();
  expect(progress.size).toBe(0);
  await page.getByRole('link', { name: 'Sign in to save progress' }).click();
  await page.getByLabel('Email', { exact: true }).fill(user.email);
  await page.getByLabel('Password', { exact: true }).fill('test-password-123');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL('/resources/' + course.slug);
  await expect.poll(() => progress.get(modules[0].id)?.status).toBe('in_progress');
  await page.getByRole('button', { name: 'Mark as done', exact: true }).click();
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Done', exact: true })).toHaveAttribute('aria-pressed', 'true');
  // The language switch must preserve lesson position and completion.
  await page.locator('a[lang="pt"][href="/resources/' + portuguese.slug + '?lesson=1"]').click();
  await expect(page).toHaveURL('/resources/' + portuguese.slug + '?lesson=1');
  await expect(page.getByRole('button', { name: 'Concluída', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1');
  await page.locator('a[lang="en"][href="/resources/' + course.slug + '?lesson=1"]').click();
  await expect(page.getByRole('button', { name: 'Done', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.goto('/dashboard');
  const dashboard = page.getByRole('region', { name: 'Community pathways' });
  await expect(dashboard.getByRole('link', { name: new RegExp(course.title) })).toHaveAttribute('href', '/resources/' + course.slug + '?lesson=2');
  await expect(dashboard.getByRole('progressbar')).toHaveCount(1);
  await expect(dashboard.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1');
  await page.goto('/courses');
  const card = page.getByRole('region', { name: 'Community pathways' });
  await expect(card.getByRole('progressbar')).toHaveAttribute('value', '1');
  await card.getByRole('link', { name: 'Continue: ' + course.title }).click();
  await expect(page).toHaveURL('/resources/' + course.slug + '?lesson=2');
  await expect(page.getByText('Lesson content 2')).toBeVisible();
  await expect.poll(() => progress.get(modules[1].id)?.status).toBe('in_progress');
  await page.getByRole('button', { name: 'Mark as done', exact: true }).click();
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '2');
  await expect(page.getByRole('button', { name: 'Share achievement', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Done', exact: true }).click();
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1');
  await expect(page.getByRole('button', { name: 'Share achievement', exact: true })).toHaveCount(0);
  await page.goto('/modules/' + modules[1].slug + '?notes=module');
  await expect(page).toHaveURL('/resources/' + course.slug + '?lesson=2&notes=module');
  const notebook = page.getByRole('dialog');
  await expect(notebook).toBeVisible();
  await expect(notebook.getByText('Practice', { exact: true })).toBeVisible();
  await notebook.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(page).toHaveURL('/resources/' + course.slug + '?lesson=2');
  await expect(notebook).not.toBeVisible();
  expect(duplicateKeyErrors).toEqual([]);
});

test('the course catalogue renders while school recommendations are pending', async ({ page }) => {
  const slug = 'facodi-math-funcoes-graficos';
  const playlist = { id: 'playlist-1', slug };
  let releaseSummaries!: () => void;
  const summariesReady = new Promise<void>(resolve => { releaseSummaries = resolve; });
  let recommendationsRequested = false;
  let summariesRequested = false;
  await page.route('**/rest/v1/rpc/list_public_course_catalog_v1', route => route.fulfill({
    json: [{ course: { id: 'course-1', slug: 'logic', title: 'Logic', published: true, status: 'active' }, unit_count: 2 }],
  }));
  await page.route('**/rest/v1/rpc/list_public_editorial_sequences_v1', () => {
    throw new Error('Courses must never request the full sequence catalogue');
  });
  await page.route('**/rest/v1/learning_object_relations*', route => {
    const params = new URL(route.request().url()).searchParams;
    expect(params.get('relation_type')).toBe('eq.recommended_for');
    expect(params.get('created_by_mechanism')).toBe('eq.facodi_school_starter_curation_v1');
    recommendationsRequested = true;
    return route.fulfill({
      json: [{
        child_object_id: playlist.id,
        position: 1,
        metadata: {
          recommendation_set: 'facodi_school_starter_v1',
          country: 'PT',
          group_key: 'math',
          school_year: 10,
          editorial_scope: 'supplementary_study_not_curriculum_mapping',
        },
      }],
    });
  });
  await page.route('**/rest/v1/rpc/get_public_editorial_sequence_summaries_v1', async route => {
    expect(route.request().postDataJSON()).toEqual({ p_ids: [playlist.id] });
    summariesRequested = true;
    await summariesReady;
    await route.fulfill({
      json: [{
        playlist_id: playlist.id,
        playlist_slug: slug,
        playlist_title: 'Functions and graphs',
        playlist_description: null,
        language: 'en',
        item_count: 2,
        unit_codes: [],
        cover_youtube_id: null,
      }],
    });
  });
  try {
    await page.goto('/courses');
    await expect.poll(() => recommendationsRequested).toBe(true);
    await expect.poll(() => summariesRequested).toBe(true);
    await expect(page.getByRole('link', { name: 'Logic', exact: true })).toBeVisible();
    await expect(page.getByText('2 units', { exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Functions and graphs', exact: true })).toHaveCount(0);
  } finally {
    releaseSummaries();
  }
  await expect(page.getByRole('link', { name: 'Functions and graphs', exact: true })).toBeVisible();
});

import { expect, test, type Page } from '@playwright/test';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const module = { id: 'm1', slug: 'study-algebra', title: 'Algebra study module', description: 'Study notes and external references.', object_type: 'module', language: 'pt-PT', tags: ['Algebra'], metadata: {}, source_url: null };
const videos = Array.from({ length: 14 }, (_, index) => ({
  id: `v${index}`, slug: `lesson-${index}`, title: `Algebra lesson ${String(index + 1).padStart(2, '0')}`,
  description: '', object_type: 'video', language: 'pt-BR', tags: ['Algebra'], metadata: { channel_name: 'Test author' }, source_url: null,
}));
const course = { ...module, id: 'c1', slug: 'algebra-course', title: 'Algebra course', object_type: 'course' };
const rows = [module, ...videos, course];
const fold = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

const algebraSequence = { playlist_id: '00000000-0000-4000-8000-000000000051', playlist_slug: 'algebra-sequence', playlist_title: 'Algebra lesson sequence',
  playlist_description: 'Ordered lessons by their original authors.', language: 'pt', item_count: 4, unit_codes: ['ALG1'], cover_youtube_id: null };

async function catalogue(page: Page) {
  const calls: { rpc: string; params: Record<string, string | number> }[] = [];
  await page.addInitScript(() => sessionStorage.setItem('i18nextLng', 'en'));
  await page.route('**/rest/v1/**', async route => {
    const request = route.request();
    const rpc = new URL(request.url()).pathname.split('/').at(-1)!;
    expect(request.headers()[request.method() === 'POST' ? 'content-profile' : 'accept-profile']).toBe('facodi');
    const params = request.method() === 'POST' ? request.postDataJSON() : {};
    calls.push({ rpc, params });
    if (rpc === 'search_public_resources_v4') {
      const scoped = rows.filter(row => (!params.p_search || fold(row.title).includes(fold(params.p_search)))
        && (!params.p_language || row.language.startsWith(params.p_language))
        && (!params.p_tag || row.tags.includes(params.p_tag))
        && (!params.p_area || params.p_area === 'mathematics'));
      const matching = scoped.filter(row => !params.p_object_type || row.object_type === params.p_object_type);
      const types = [...new Set(scoped.map(row => row.object_type))].map(value => ({ value, count: scoped.filter(row => row.object_type === value).length }));
      const offset = (params.p_page - 1) * 12;
      return route.fulfill({ json: { items: matching.slice(offset, offset + 12), total: matching.length, types } });
    }
    if (rpc === 'list_public_resource_topics_v1') return route.fulfill({ json: [
      { tag: 'Algebra', item_count: 16 }, { tag: 'Matemática', item_count: 2 }, { tag: 'Programming', item_count: 1 },
    ] });
    if (rpc === 'get_public_resource_context_v2') return route.fulfill({ json: { units: [], trail: { total: 0, position: null, start: 0, items: [] } } });
    if (rpc === 'list_public_editorial_sequence_directory_page_v1') return route.fulfill({ json: [
      { playlist_id: algebraSequence.playlist_id, playlist_slug: algebraSequence.playlist_slug, playlist_title: algebraSequence.playlist_title,
        playlist_description: algebraSequence.playlist_description, language: algebraSequence.language, unit_codes: algebraSequence.unit_codes },
    ] });
    if (rpc === 'get_public_editorial_sequence_summaries_v1' || rpc === 'list_public_editorial_sequences_v1') return route.fulfill({ json: [algebraSequence] });
    return route.fulfill({ json: [] });
  });
  return calls;
}

test('cultural collection and credits remain visible without a supported filter theme', async ({ page }) => {
  await catalogue(page);
  const collection = 'Cultural memory';
  const director = 'Example director';
  const resource = {
    ...videos[0], id: 'cultural-video', slug: 'cultural-memory', title: 'Recording cultural memory',
    source_type: 'youtube', published: true, status: 'active', keywords: [],
    metadata: {
      culture: { version: 1, theme: 'patrimonio-indigena', collection_title: collection, director },
      culture_release_contract: 'owner_authorized_reference_v1',
      publication_scope: 'original_youtube_reference',
      culture_credit: { attribution: 'Example archive', source_url: 'https://example.invalid/film' },
    },
  };
  const creatorProfile = { id: 'creator', slug: 'example-creator', entity_kind: 'person', display_name: 'Example creator', role_label: null, headline: null, translations: {} };
  await page.route('**/rest/v1/learning_object_people?**', route => route.fulfill({ json: [
    { role: 'director', credit_label: null, source_url: 'https://example.invalid/film', sort_order: 1, profile: creatorProfile },
  ] }));
  await page.route('**/rest/v1/learning_objects?**', route => {
    const params = new URL(route.request().url()).searchParams;
    if (params.has('slug')) return route.fulfill({ json: [resource] });
    if (params.get('select')?.startsWith('country_codes:')) {
      return route.fulfill({ json: [{ country_codes: null, collection }] });
    }
    return route.fulfill({ json: [resource], headers: { 'content-range': '0-0/1' } });
  });
  const listing = '/cultura?collection=Cultural+memory';
  await page.goto(listing);
  const card = page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: resource.title }) });
  await expect(card.getByText(collection, { exact: true })).toBeVisible();
  await expect(card.getByText(director, { exact: true })).toBeVisible();
  await expect(card.getByText(/culture\.theme\.|patrimonio-indigena/)).toHaveCount(0);
  await card.getByRole('link', { name: resource.title }).click();
  await expect(page).toHaveURL(`/resources/${resource.slug}`);
  const facts = page.getByRole('region', { name: 'Cultural details' });
  await expect(facts.getByText(director, { exact: true })).toBeVisible();
  await expect(facts.getByRole('link', { name: collection })).toHaveAttribute('href', listing);
  const people = page.getByRole('region', { name: 'Who made this work' });
  await expect(people.getByRole('link', { name: /Example creator/ })).toHaveAttribute('href', '/people/example-creator');
  const credits = page.getByRole('region', { name: 'Source, rights and reuse' });
  await expect(credits.getByText(/Example archive/)).toBeVisible();
  await expect(credits.getByText(/Publisher's stated licence/)).toHaveCount(0);
  await facts.getByRole('link', { name: collection }).click();
  await expect(page).toHaveURL(listing);
});

test('home reuses the unfiltered library topics without mixing filtered results', async ({ page }) => {
  await catalogue(page);
  const requests: unknown[] = [];
  await page.route('**/rest/v1/rpc/list_public_resource_topics_v1', async route => {
    const params = route.request().postDataJSON();
    requests.push(params);
    return route.fulfill({ json: params.p_language ? [{ tag: 'Ecology', item_count: 5 }] : [
      { tag: 'Robotics', item_count: 3 }, { tag: 'Astronomy', item_count: 3 },
      { tag: 'Algebra', item_count: 16 }, { tag: 'Programming', item_count: 1 },
      { tag: 'Geometry', item_count: 6 }, { tag: 'Networks', item_count: 8 },
      { tag: 'Acoustics', item_count: 4 },
    ] });
  });
  await page.goto('/#topics');
  const homeTopics = page.locator('section[aria-labelledby="topics"]').getByRole('link');
  await expect(homeTopics).toHaveText(['Algebra16', 'Networks8', 'Geometry6', 'Acoustics4', 'Astronomy3', 'Robotics3']);
  await homeTopics.first().click();
  await expect(page).toHaveURL(/\/resources\?tag=Algebra$/);
  await page.getByRole('button', { name: /^More filters/ }).click();
  const libraryTopics = page.getByRole('group', { name: 'Filter by topic', exact: true });
  await expect(libraryTopics.getByRole('button').first()).toHaveAccessibleName('Robotics 3');
  await expect(libraryTopics.getByRole('button', { name: 'Programming 1' })).toBeVisible();
  expect(requests).toHaveLength(1);

  await page.getByRole('main').getByRole('combobox', { name: 'Language', exact: true }).selectOption('pt');
  await expect(libraryTopics.getByRole('button', { name: 'Ecology 5', exact: true })).toBeVisible();
  await expect(libraryTopics.getByRole('button', { name: 'Robotics 3', exact: true })).toHaveCount(0);
  expect(requests).toEqual([
    { p_search: '', p_language: null, p_object_type: null, p_area: null },
    { p_search: '', p_language: 'pt', p_object_type: null, p_area: null },
  ]);
});

for (const width of [320, 390, 768, 1024, 1440]) {
  for (const theme of ['light', 'dark'] as const) {
    test(`shared catalogue controls at ${width}px / ${theme}`, async ({ page }, testInfo) => {
      await catalogue(page);
      await page.clock.setFixedTime(new Date('2026-12-15T12:00:00Z'));
      await page.route('**/rest/v1/rpc/get_public_editorial_playlist_v3', route => route.fulfill({ json: [{
        playlist_id: 'challenge', playlist_slug: 'facodi-gestao-sequencia-estatistica-i',
        playlist_title: 'Statistics for management — data and probability', playlist_description: '',
        language: 'en', verified_metadata_count: 0, items: [], curricular_units: [], companion_guide: null,
      }] }));
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
      await page.addInitScript(theme => sessionStorage.setItem('facodi-theme', theme), theme);
      for (const [route, label, id] of [
        ['/courses', 'Search courses', 'course-search'],
        ['/sequences', 'Search sequences', 'sequence-search'],
      ]) {
        await page.goto(`${route}?language=pt`);
        const jump = page.getByRole('main').getByRole('link', { name: label, exact: true });
        await expect(jump).toBeInViewport();
        await jump.focus();
        await jump.press('Enter');
        const search = page.getByRole('searchbox', { name: label, exact: true });
        await expect(search).toBeFocused();
        await expect(search).toBeInViewport();
        await expect(page).toHaveURL(`${route}?language=pt#${id}`);
        const header = await page.locator('[data-site-header]').boundingBox();
        expect((await search.locator('..').boundingBox())!.y).toBeGreaterThanOrEqual(header!.y + header!.height);
        if (route === '/sequences') {
          const challenge = page.getByRole('region', { name: 'Statistics for management — data and probability' });
          await expect(challenge).toBeVisible();
          const challengeBounds = (await challenge.boundingBox())!;
          const actionBounds = (await challenge.getByRole('link', { name: 'Join the challenge' }).boundingBox())!;
          expect(actionBounds.x + actionBounds.width).toBeLessThanOrEqual(challengeBounds.x + challengeBounds.width);
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        await search.pressSequentially('algebra', { delay: 10 });
        await expect(search).toHaveValue('algebra');
        await expect(page).toHaveURL(/language=pt&search=algebra/);
      }

      await page.goto('/resources?type=video&language=pt&search=algebra');
      await expect(page.getByRole('heading', { name: 'Algebra lesson 01' })).toBeVisible();
      await expect(page.locator('html')).toHaveClass(new RegExp(theme));
      const filters = page.getByRole('list', { name: 'Active filters' });
      const bounds = (await filters.boundingBox())!;
      for (const button of await filters.getByRole('button').all()) {
        const target = (await button.boundingBox())!;
        expect(target.height).toBeGreaterThanOrEqual(44);
        expect(target.x + target.width).toBeLessThanOrEqual(bounds.x + bounds.width + 1);
      }
      for (const button of await page.locator('main fieldset button').all()) {
        expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      }
      const removeLanguage = page.getByRole('button', { name: /^Remove filter Language:/ });
      await removeLanguage.focus();
      expect(await removeLanguage.evaluate(el => el.matches(':focus-visible'))).toBe(true);
      await removeLanguage.press('Space');
      await expect(page).not.toHaveURL(/language=/);
      await expect(page).toHaveURL(/type=video/);
      await expect(page).toHaveURL(/search=algebra/);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      const screenshot = testInfo.outputPath('catalogue-controls.png');
      await page.screenshot({ path: screenshot, fullPage: true });
      await testInfo.attach('catalogue-controls', { path: screenshot, contentType: 'image/png' });
      if ((width === 320 && theme === 'dark') || (width === 1440 && theme === 'light')) {
        await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
        const violations = await page.evaluate(async () => {
          const axe = (window as typeof window & { axe: typeof import('axe-core') }).axe;
          return (await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] } })).violations;
        });
        expect(violations.map(item => ({ id: item.id, nodes: item.nodes.map(node => node.target) }))).toEqual([]);
      }
      const longSearch = 'Algebra, geometry and mathematical foundations for independent study';
      await page.goto(`/resources?search=${encodeURIComponent(longSearch)}`);
      const longFilter = page.getByRole('button', { name: `Remove filter Search: ${longSearch}` });
      await expect(longFilter).toBeVisible();
      const longBounds = (await longFilter.boundingBox())!;
      expect(longBounds.x).toBeGreaterThanOrEqual(0);
      expect(longBounds.x + longBounds.width).toBeLessThanOrEqual(width);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    });
  }
}

for (const width of [375, 1280]) {
  test(`resource explorer offers distinct study entry points and accessible themes at ${width}px`, async ({ page }) => {
    test.slow();
    const calls = await catalogue(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/resources');
    await expect(page.getByRole('heading', { name: 'What would you like to learn today?' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Algebra study module', level: 4 })).toBeVisible();
    await expect(page.getByRole('link', { name: /Algebra lesson sequence/ })).toHaveAttribute('href', '/sequences/algebra-sequence');
    await expect(page.getByRole('button', { name: 'More filters' })).toHaveAttribute('aria-expanded', 'false');
    expect(calls.some(call => call.rpc === 'list_public_resource_topics_v1')).toBe(false);
    await page.getByRole('link', { name: 'Skip to the full library' }).click();
    await expect(page.getByRole('heading', { name: 'Full library' })).toBeInViewport();

    for (const dark of [false, true]) {
      if (dark) {
        if (width < 1280) await page.getByRole('button', { name: 'Open menu' }).click();
        await page.getByRole('button', { name: 'Switch to dark theme' }).click();
        if (width < 1280) await page.getByRole('button', { name: 'Close menu' }).click();
        await page.reload();
        await expect(page.locator('html')).toHaveClass(/dark/);
        await expect(page.getByRole('heading', { name: 'Algebra study module', level: 4 })).toBeVisible();
      }
      await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      const violations = await page.evaluate(async () => {
        const axe = (window as typeof window & { axe: typeof import('axe-core') }).axe;
        return (await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa'] } })).violations;
      });
      expect(violations.map(item => ({ id: item.id, nodes: item.nodes.map(node => node.target) }))).toEqual([]);
    }
    await page.getByRole('navigation', { name: 'Browse by area' }).getByRole('link', { name: /Mathematics/ }).click();
    await expect(page).toHaveURL(/area=mathematics/);
    await expect(page.getByRole('heading', { name: 'Learn step by step' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Remove filter Area: Mathematics and statistics' })).toBeVisible();
  });
}

test('progressive filters preserve deep links, search topics without accents, and reset pagination', async ({ page }) => {
  test.slow();
  const calls = await catalogue(page);
  await page.goto('/resources?type=video&language=pt&page=2');
  await expect(page.getByRole('heading', { name: 'Algebra lesson 13' })).toBeVisible();
  await expect(page.getByRole('button', { name: /More filters/ })).toHaveAttribute('aria-expanded', 'false');
  await page.getByRole('button', { name: /More filters/ }).click();
  await expect(page.getByRole('main').getByRole('combobox', { name: 'Language', exact: true })).toHaveValue('pt');
  await page.getByRole('searchbox', { name: 'Search topics' }).fill('matematica');
  await expect(page.getByRole('button', { name: 'Matemática 2', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Programming 1', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Matemática 2', exact: true }).click();
  await expect(page).not.toHaveURL(/page=/);
  await expect(page.getByRole('heading', { name: 'No resources match these filters.' })).toBeVisible();
  await page.getByRole('button', { name: /More filters/ }).click();
  await expect(page.getByRole('button', { name: 'Remove filter Topic: Matemática' })).toBeVisible();
  await page.getByRole('button', { name: 'Remove filter Topic: Matemática' }).click();
  await expect(page.getByRole('heading', { name: 'Algebra lesson 01' })).toBeVisible();
  await page.getByRole('searchbox', { name: 'Search the library' }).pressSequentially('lesson 14', { delay: 10 });
  await expect(page.getByRole('searchbox', { name: 'Search the library' })).toHaveValue('lesson 14');
  await expect(page).toHaveURL(/search=lesson\+14/);
  await expect(page.getByRole('heading', { name: 'Algebra lesson 14' })).toBeVisible();
  expect(calls.filter(call => call.rpc === 'search_public_resources_v4').at(-1)?.params).toMatchObject({ p_search: 'lesson 14', p_language: 'pt', p_object_type: 'video', p_page: 1 });
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(page.getByRole('searchbox', { name: 'Search the library' })).toHaveValue('');
  await expect(page).toHaveURL('/resources');

  await page.goto('/resources?type=course');
  await expect(page.getByRole('button', { name: 'Course 1', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('searchbox', { name: 'Search the library' }).fill('nonexistent');
  await expect(page.getByRole('button', { name: 'Course 0', exact: true })).toHaveAttribute('aria-pressed', 'true');
});

test('a resource returns to the filtered library, with a fallback for direct visits', async ({ page }) => {
  await catalogue(page);
  const resource = { ...videos[0], objectives: [], keywords: [], status: 'active', published: true };
  await page.route('**/rest/v1/learning_objects*', route => route.fulfill({ json: resource }));
  const search = '/resources?type=video&search=lesson+01&language=pt';
  await page.goto(search);
  const card = page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: resource.title, exact: true }) });
  await expect(card.getByRole('link')).toHaveCount(1);
  await page.getByRole('heading', { name: resource.title }).getByRole('link').click();
  await expect(page.getByRole('heading', { level: 1, name: resource.title })).toBeVisible();
  await page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'Resources' }).click();
  await expect(page).toHaveURL(search);
  await expect(page.getByRole('searchbox', { name: 'Search the library' })).toHaveValue('lesson 01');
  await page.goto('/resources/lesson-0');
  await expect(page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'Resources' })).toHaveAttribute('href', '/resources');
});

test('optional discovery and topic failures remain visible and retryable without hiding the library', async ({ page }) => {
  await catalogue(page);
  await page.route('**/rest/v1/rpc/list_public_editorial_sequence_directory_page_v1', route => route.fulfill({ status: 500, json: { message: 'Sequence service unavailable' } }));
  await page.goto('/resources');
  await expect(page.getByText('Sequence service unavailable')).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole('heading', { name: 'Algebra lesson 01' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
  await page.route('**/rest/v1/rpc/list_public_editorial_sequence_directory_page_v1', route => route.fulfill({ json: [] }));
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText('No sequences with published lessons yet.')).toBeVisible();
  await page.route('**/rest/v1/rpc/list_public_resource_topics_v1', route => route.fulfill({ status: 500, json: { message: 'Topics service unavailable' } }));
  await page.getByRole('button', { name: 'More filters' }).click();
  await expect(page.getByText('Topics service unavailable')).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole('heading', { name: 'Algebra lesson 01' })).toBeVisible();
});

test('an empty sequence search leads to videos with the same filters and to resource suggestions', async ({ page }) => {
  await catalogue(page);
  await page.setViewportSize({ width: 375, height: 900 });
  await page.goto('/sequences?search=vector+spaces&language=en&area=mathematics');
  await expect(page.getByRole('heading', { name: 'No study sequences match your search.' })).toBeVisible();
  await page.getByRole('link', { name: 'Search the library for videos' }).click();
  await expect(page).toHaveURL('/resources?type=video&search=vector+spaces&language=en&area=mathematics');
  const invitation = page.getByRole('region', { name: 'Missing a resource in these results?' });
  await invitation.getByRole('link', { name: 'Suggest a resource' }).click();
  await expect(page).toHaveURL('/login?next=%2Fsuggest');
  await expect(page.getByText('Sign in or create an account to suggest a resource and follow its progress in your history.')).toBeVisible();
});

for (const width of [375, 1280]) {
  test(`catalogue continuity restores result and viewport on return at ${width}px`, async ({ page }) => {
    await catalogue(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width, height: 900 });
    const resource = { ...videos[8], objectives: [], keywords: [], status: 'active', published: true };
    await page.route('**/rest/v1/learning_objects*', route => route.fulfill({ json: resource }));
    const origin = '/resources?type=video&search=algebra&language=pt';
    await page.goto(origin);
    const result = page.getByRole('heading', { name: resource.title, exact: true }).getByRole('link');
    await expect(result).toBeVisible();
    await page.evaluate(() => document.fonts.ready);

    for (const via of ['history', 'breadcrumb'] as const) {
      // Use the real position of the anchor instead of assuming card heights.
      await result.evaluate(element => element.scrollIntoView({ block: 'center', behavior: 'instant' }));
      const offset = await result.evaluate(element => element.getBoundingClientRect().top);
      expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
      await result.click();
      await expect(page.getByRole('heading', { level: 1, name: resource.title })).toBeVisible();
      if (via === 'history') await page.goBack();
      else await page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'Resources' }).click();
      await expect(page).toHaveURL(origin);
      await expect(result).toBeFocused();
      await expect.poll(async () => Math.abs(await result.evaluate(element => element.getBoundingClientRect().top) - offset)).toBeLessThan(32);
      await expect(page.getByRole('main').getByRole('searchbox', { name: 'Search the library' })).toHaveValue('algebra');
      await expect(result).toBeInViewport();
    }
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });
}

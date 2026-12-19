import { expect, test, type Page } from '@playwright/test';
import { createRequire } from 'node:module';
import { loadEnv } from 'vite';
import { renderSnapshotBody } from '../src/shared/seo/snapshots';

const require = createRequire(import.meta.url);
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('i18nextLng', 'en'));
  await page.route('**/rest/v1/**', async route => {
    expect(route.request().headers()['accept-profile'] ?? route.request().headers()['content-profile'], route.request().url()).toBe('facodi');
    expect(route.request().url()).not.toContain('/rpc/');
    await route.fulfill({ json: [], headers: { 'content-range': '0-0/0', 'access-control-expose-headers': 'content-range' } });
  });
  await page.route('**/rest/v1/rpc/list_public_course_catalog_v1', route =>
    route.fulfill({ json: { code: 'PGRST202' }, status: 404 }));
  // Read-only side panels call these on every visit; tests that need rows route them themselves.
  for (const rpc of ['list_public_sequences_for_video_v1', 'get_public_video_study_reflection_v1', 'get_my_course_study_modules_v1', 'list_public_editorial_sequences_v1', 'list_public_editorial_sequence_directory_page_v1', 'list_public_editorial_sequences_v2', 'list_public_editorial_sequences_for_unit_path_v1', 'get_public_unit_facet_groups_v1', 'list_public_resource_topics_v1', 'list_course_learning_assets_v2']) {
    await page.route(`**/rest/v1/rpc/${rpc}`, async route => {
      expect(route.request().headers()['content-profile']).toBe('facodi');
      await route.fulfill({ json: [] });
    });
  }
  await page.route('**/rest/v1/rpc/get_public_catalog_counts_v1', route => {
    expect(route.request().headers()['content-profile']).toBe('facodi');
    return route.fulfill({ json: [{ courses: 0, units: 0, resources: 0, videos: 0 }] });
  });
  await page.route('**/rest/v1/rpc/get_public_resource_context_v2', route => {
    expect(route.request().headers()['content-profile']).toBe('facodi');
    return route.fulfill({ json: { units: [], trail: { total: 0, position: null, start: 0, items: [] } } });
  });
  await page.route('**/rest/v1/rpc/list_my_editorial_sequences_v1', route =>
    route.fulfill({ json: [{ total: 0, items: [] }] }));
  await page.route('**/rest/v1/rpc/get_public_editorial_playlist_v3', route => route.fulfill({ json: [] }));
  await page.route('**/rest/v1/rpc/get_public_sequence_community_completions_v1', route => route.fulfill({ json: null }));
  await page.route('**/rest/v1/rpc/get_editorial_object_type_facets_v1', route => route.fulfill({ json: [] }));
  await page.route('**/rest/v1/rpc/get_editorial_status_counts_v1', route =>
    route.fulfill({ json: [{ draft: 0, active: 0, published: 0, archived: 0 }] }));
});

test('static SEO snapshots do not shift the body when the app replaces them', async ({ page }) => {
  const snapshot = renderSnapshotBody({ title: 'Cursos', description: 'Catálogo.', path: '/courses' });
  await page.setContent(`<style>body { margin: 0 }</style><div id="root">${snapshot}</div>`);
  expect(await page.locator('body').evaluate(body => body.getBoundingClientRect().top)).toBe(0);
  await page.locator('#root').evaluate(root => { root.innerHTML = '<div>Application</div>'; });
  expect(await page.locator('body').evaluate(body => body.getBoundingClientRect().top)).toBe(0);
});

for (const width of [375, 768, 1280, 1440]) {
  test(`FACODI layout and navigation at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Knowledge is everywhere. Find your next step.' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'FACODI — home' })).toBeVisible();
    await expect(page.getByText('No courses to show yet.')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({ path: `test-results/facodi-home-${width}.png`, fullPage: true });
    if (width >= 800 && width < 1280) await page.getByRole('button', { name: 'Open menu' }).click();
    // Phones reach the catalogue from the bottom tab bar, which the menu then does not repeat.
    const explore = width < 800
      ? page.getByRole('navigation', { name: 'Main areas' }).getByRole('link', { name: 'Explore' })
      : page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Explore courses' });
    await expect(explore).toBeVisible();
    await explore.click();
    await expect(page).toHaveURL(/\/courses$/);
    if (width < 800) await expect(explore).toHaveAttribute('aria-current', 'page');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({ path: `test-results/facodi-catalog-${width}.png`, fullPage: true });
  });
}

test('phone tabs keep accessible names and clear the offline status in short viewports', async ({ page, context }) => {
  await page.setViewportSize({ width: 799, height: 500 });
  await page.goto('/');
  const tabs = page.getByRole('navigation', { name: 'Main areas' });
  const explore = tabs.getByRole('link', { name: 'Explore' });
  await expect(explore).toBeVisible();
  await expect(explore).toHaveCSS('height', '48px');
  await expect(explore.getByText('Explore')).toHaveCSS('clip-path', 'inset(50%)');
  await context.setOffline(true);
  const offline = page.getByRole('status').filter({ hasText: 'You are offline.' });
  await expect(offline).toBeVisible();
  const gap = await offline.evaluate((notice, tabBar) =>
    tabBar.getBoundingClientRect().top - notice.getBoundingClientRect().bottom, await tabs.elementHandle());
  expect(Math.abs(gap)).toBeLessThanOrEqual(1);
  await page.emulateMedia({ media: 'print' });
  await expect(tabs).toBeHidden();
  await expect(offline).toBeHidden();
  await page.emulateMedia({ media: 'screen' });
  await page.setViewportSize({ width: 800, height: 500 });
  await expect(tabs).toBeHidden();
  await expect(offline).toHaveCSS('bottom', '0px');
  await context.setOffline(false);
  await expect(offline).toBeHidden();
});

test('header, phone tabs and navigation sheet follow the shared layer order', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 844 });
  await page.goto('/');

  const header = page.locator('[data-site-header]');
  const tabs = page.getByRole('navigation', { name: 'Main areas' });
  const headerLayer = Number(await header.evaluate(element => getComputedStyle(element).zIndex));
  const tabsLayer = Number(await tabs.evaluate(element => getComputedStyle(element).zIndex));
  expect(headerLayer).toBeGreaterThan(tabsLayer);

  await page.getByRole('button', { name: 'Open menu' }).click();
  const sheet = page.getByRole('dialog', { name: 'Main navigation' });
  await expect(sheet).toBeVisible();
  const sheetLayer = Number(await sheet.evaluate(element => getComputedStyle(element).zIndex));
  expect(sheetLayer).toBeGreaterThan(headerLayer);
});

for (const width of [375, 1280]) {
  test(`contribution guidance opens at its section at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await page.getByRole('contentinfo').locator('a[href="/about#contribute"]').click();
    await expect(page).toHaveURL('/about#contribute');
    await expect(page.locator('#contribute-title')).toBeInViewport();
    await expect(page.getByRole('contentinfo').locator('a[href="/suggest"]')).toHaveCount(1);
  });

  test(`footer exposes the founder and ways to contribute at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    const footer = page.getByRole('contentinfo');
    await expect(footer.getByRole('link', { name: 'Marcelo Santos' })).toHaveAttribute('href', '/people/marcelo-santos');
    await expect(footer.getByRole('link', { name: 'Submit playlist' })).toHaveAttribute('href', '/playlists/submit');
    await expect(footer.getByRole('link', { name: "I'd like to help" })).toHaveAttribute('href', '/community/join');
    await expect(footer.getByRole('link', { name: 'Explore interactive laboratories' })).toHaveAttribute('href', '/labs');
    await footer.getByRole('link', { name: "I'd like to help" }).click();
    await expect(page).toHaveURL(/\/login\?next=%2Fcommunity%2Fjoin$/);
  });
}

test('course catalogue searches without accents, filters by language, institution and type, and paginates', async ({ page }) => {
  const requests: URL[] = [];
  const rows = Array.from({ length: 13 }, (_, index) => ({
    id: `test-${index}`, slug: `test-course-${index}`, code: `T${index}`, title: index === 0 ? 'Gestão de Sistemas' : `Test course ${String(index).padStart(2, '0')}`,
    language: index === 0 ? 'pt-BR' : 'en', summary: 'Test fixture only', institution: index < 3 ? 'Universidade do Algarve' : 'Test University',
    school: null, degree_type: index === 0 ? 'Licenciatura' : 'CTeSP', ects_total: 180, published: true, status: 'active',
    curricular_units: [{ count: index === 0 ? 43 : 1 }],
  }));
  await page.route('**/rest/v1/courses*', async route => {
    requests.push(new URL(route.request().url()));
    await route.fulfill({ json: rows });
  });
  await page.goto('/courses');
  await expect(page.getByText('Page 1 of 2 · 13 results')).toBeVisible();
  await expect(page.getByText('43 units')).toBeVisible();
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(page).toHaveURL(/page=2/);
  await expect(page.getByRole('heading', { name: 'Test course 12', exact: true })).toBeVisible();

  await page.getByRole('searchbox', { name: 'Search courses' }).pressSequentially('gestao');
  await expect(page).toHaveURL(/\/courses\?search=gestao$/);
  await expect(page.getByRole('heading', { name: 'Gestão de Sistemas', exact: true })).toBeVisible();
  await expect(page.getByText('1 result', { exact: true })).toBeVisible();
  await page.locator('main').getByRole('combobox').selectOption('pt');
  await expect(page).toHaveURL(/search=gestao&language=pt$/);
  await expect(page.getByRole('heading', { name: 'Gestão de Sistemas', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(page).toHaveURL('/courses');

  await page.getByRole('button', { name: /^Universidade do Algarve/ }).click();
  await expect(page).toHaveURL(/institution=Universidade\+do\+Algarve/);
  await expect(page.getByRole('button', { name: /^Licenciatura/ })).toContainText('1');
  await page.getByRole('button', { name: /^Licenciatura/ }).click();
  await expect(page.getByRole('heading', { name: 'Gestão de Sistemas', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: /Test course/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'Remove filter Institution: Universidade do Algarve' }).click();
  await expect(page).toHaveURL(/\/courses\?degree=Licenciatura$/);

  await page.getByRole('searchbox', { name: 'Search courses' }).fill('nothing here');
  await expect(page.getByRole('heading', { name: 'No courses match these filters.' })).toBeVisible();
  // Filtering, paging and facets reuse the one public load instead of querying per keystroke.
  expect(requests).toHaveLength(1);
  expect(requests[0].searchParams.get('curricular_units.status')).toBe('eq.active');
});

for (const width of [375, 1280]) {
  test(`a filtered course catalogue is restored through a unit at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const pageErrors: string[] = [];
    page.on('pageerror', error => pageErrors.push(error.message));
    const course = { id: 'course-1', slug: 'logic', code: 'LOG', title: 'Logic', language: 'en', published: true, status: 'active', curricular_units: [{ count: 2 }] };
    const units = [
      { id: 'unit-1', slug: 'logic-i', code: 'L1', title: 'Logic I', year: 1, semester: 1, metadata: {}, learning_object_id: 'object-1' },
      { id: 'unit-2', slug: 'logic-ii', code: 'L2', title: 'Logic II', year: 1, semester: 1, metadata: {}, learning_object_id: 'object-2' },
    ];
    await page.route('**/rest/v1/courses*', route => {
      const url = new URL(route.request().url());
      const unitSlug = url.searchParams.get('selected.slug')?.replace(/^eq\./, '');
      if (unitSlug) return route.fulfill({ json: { ...course, outline: units, selected: units.filter(unit => unit.slug === unitSlug) } });
      return route.fulfill({ json: url.searchParams.has('slug') ? { ...course, units, resource: null } : [course] });
    });
    await page.route('**/rest/v1/curricular_units*', route => {
      const id = new URL(route.request().url()).searchParams.get('id')?.replace(/^eq\./, '');
      return route.fulfill({ json: id ? units.find(unit => unit.id === id) : units });
    });
    await page.route('**/rest/v1/rpc/list_public_editorial_sequences_for_unit_path_v1', route => route.fulfill({ json: [] }));
    await page.route('**/rest/v1/rpc/list_public_editorial_sequences_v1', route => route.fulfill({ json: [{
      playlist_id: 'p1', playlist_slug: 'logic-sequence', playlist_title: 'Logic sequence', playlist_description: '',
      language: 'en', item_count: 2, unit_codes: ['L1'], cover_youtube_id: null,
    }] }));
    await page.goto('/courses?search=logic&language=en');
    const courseCard = page.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Logic', exact: true }) });
    await expect(courseCard.locator('a[href="/courses/logic"]')).toHaveCount(1);
    await expect(courseCard.locator('a[href="/units?course=logic"]')).toHaveCount(1);
    await page.getByRole('link', { name: 'Logic', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Logic', level: 1, exact: true })).toBeVisible();
    await page.getByRole('link', { name: 'Explore course materials' }).click();
    const search = page.getByRole('searchbox', { name: 'Search materials' });
    await search.pressSequentially('logic');
    await expect(search).toHaveValue('logic');
    await page.getByRole('combobox', { name: 'Curricular unit' }).selectOption('object-1');
    await expect.poll(() => new URL(page.url()).searchParams.get('materialsSearch')).toBe('logic');
    await expect.poll(() => new URL(page.url()).searchParams.get('materialsUnit')).toBe('logic-i');
    await page.clock.install();
    await search.fill('unfinished');
    await page.getByRole('button', { name: 'Clear filters', exact: true }).click();
    await page.clock.fastForward(500);
    await expect(search).toHaveValue('');
    await expect.poll(() => new URL(page.url()).searchParams.get('materialsSearch')).toBeNull();
    await expect.poll(() => new URL(page.url()).searchParams.get('materialsUnit')).toBeNull();
    await page.getByRole('combobox', { name: 'Curricular unit' }).selectOption('object-1');
    await search.fill('not yet applied');
    await page.getByRole('button', { name: 'Clear filters', exact: true }).click();
    await page.clock.fastForward(500);
    await expect(search).toHaveValue('');
    await expect.poll(() => new URL(page.url()).searchParams.get('materialsSearch')).toBeNull();
    await page.getByRole('combobox', { name: 'Curricular unit' }).selectOption('object-1');
    await page.getByRole('link', { name: 'Open unit page' }).click();
    await expect(page.getByRole('heading', { name: 'Logic I', level: 1 })).toBeVisible();
    await page.getByRole('link', { name: /Logic II/ }).first().click();
    await expect(page.getByRole('heading', { name: 'Logic II', level: 1 })).toBeVisible();
    await page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'LOG' }).click();
    await expect(page.getByRole('heading', { name: 'Logic', level: 1, exact: true })).toBeVisible();
    await page.getByRole('link', { name: 'Skip to content' }).focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL('/courses/logic#main');
    await expect(page.locator('main#main')).toBeFocused();
    await page.getByRole('navigation', { name: 'Explore courses — Study plan' }).getByRole('link', { name: 'Study plan', exact: true }).click();
    await expect(page.locator('#units')).toBeInViewport();
    await page.goBack();
    await expect(page).toHaveURL(/#main$/);
    await page.goForward();
    await expect(page.locator('#units')).toBeInViewport();
    await page.locator('section[aria-labelledby="units"] a[href="/courses/logic/units/logic-i"]').click();
    await expect(page.getByRole('heading', { name: 'Logic I', level: 1 })).toBeVisible();
    await page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'LOG' }).click();
    await expect(page.getByRole('heading', { name: 'Logic', level: 1, exact: true })).toBeVisible();
    await page.getByRole('main').getByRole('link', { name: 'Explore courses', exact: true }).click();
    await expect(page).toHaveURL('/courses?search=logic&language=en');
    await expect(page.getByRole('searchbox', { name: 'Search courses' })).toHaveValue('logic');
    await page.goto('/courses/logic');
    await expect(page.getByRole('main').getByRole('link', { name: 'Explore courses', exact: true })).toHaveAttribute('href', '/courses');
    expect(pageErrors).toEqual([]);
  });
}

test('private direct entry retains destination and obsolete social routes do not resolve', async ({ page }) => {
  await page.goto('/editor');
  await expect(page).toHaveURL(/\/login\?next=%2Feditor$/);
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
  await page.goto('/auth');
  await expect(page).toHaveURL(/\/login$/);
  await page.goto('/facodi');
  await expect(page).toHaveURL(/\/courses$/);
  for (const route of ['/videos', '/playlists', '/messages', '/someone']) {
    await page.goto(route);
    await expect(page.getByRole('heading', { name: 'This path does not lead anywhere yet.' })).toBeVisible();
  }
});

test('a protected contribution-history link survives authentication with its query and fragment', async ({ page }) => {
  await mockAuth(page);
  const destination = '/suggest?unit=11111111-1111-4111-8111-111111111111#suggest-history';
  await page.goto(destination);
  await expect(page).toHaveURL(`/login?next=${encodeURIComponent(destination)}`);
  await page.getByLabel('Email', { exact: true }).fill('learner@example.test');
  await page.getByLabel('Password', { exact: true }).fill('test-password-123');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(destination);
  await expect(page.locator('#suggest-history')).toBeFocused();
});

test('empty campus has no critical accessibility or contrast violations', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('No courses to show yet.')).toBeVisible();
  await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
  const violations = await page.evaluate(async () => {
    const axe = (window as typeof window & { axe: typeof import('axe-core') }).axe;
    return (await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa'] } })).violations;
  });
  expect(violations.map(item => ({ id: item.id, impact: item.impact, nodes: item.nodes.map(node => node.target) }))).toEqual([]);
});

for (const theme of ['light', 'dark']) {
  test(`text fields retain a visible keyboard focus ring in ${theme} theme`, async ({ page }) => {
    await page.addInitScript(theme => sessionStorage.setItem('facodi-theme', theme), theme);
    await page.goto('/login');
    await expect(page.locator('html')).toHaveClass(new RegExp(`\\b${theme}\\b`));
    await page.keyboard.press('Tab');
    const email = page.getByLabel('Email', { exact: true });
    await expect(email).toHaveCSS('height', '44px');
    await expect(email).toHaveCSS('padding-inline-start', '12px');
    await email.focus();
    await expect(email).toBeFocused();
    expect(await email.evaluate(element => element.matches(':focus-visible'))).toBe(true);
    await expect.poll(() => email.evaluate(element => getComputedStyle(element).boxShadow))
      .toMatch(/0px 0px 0px 4px/);
  });
}

const LEGAL_PAGES = [
  ['/privacy', 'Privacy', 'Privacy Policy'],
  ['/terms', 'Terms of use', 'Terms of Use'],
  ['/cookies', 'Cookies and storage', 'Cookies and storage'],
  ['/copyright', 'Copyright', 'Copyright and content'],
  ['/accessibility', 'Accessibility', 'Accessibility'],
  ['/legal', 'Legal notice', 'Legal notice'],
] as const;

test('legal pages are reachable from the footer and carry their own metadata', async ({ page }) => {
  await page.goto('/');
  const footerLegal = page.getByRole('contentinfo').getByRole('navigation', { name: 'Legal information' });
  for (const [path, label, title] of LEGAL_PAGES) {
    await footerLegal.getByRole('link', { name: label, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${path}$`));
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
    await expect(page).toHaveTitle(new RegExp(title));
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', new RegExp(`${path}$`));
  }
});

test('legal pages deep-link to sections and stay usable on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto('/privacy#deletion');
  await expect(page.getByRole('heading', { name: 'Deleting your account' })).toBeInViewport();
  await page.locator('summary', { hasText: 'On this page' }).click();
  await page.locator('details').getByRole('link', { name: /Your rights/ }).click();
  await expect(page.getByRole('heading', { name: 'Your rights' })).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.goto('/legal');
  const identity = page.getByRole('region', { name: 'Identification', exact: true });
  await expect(identity.getByText('Personal educational project', { exact: true })).toBeVisible();
  await expect(identity.getByText('UAlg tax identification', { exact: true })).toBeVisible();
  await expect(identity.getByText('UAlg institutional address', { exact: true })).toBeVisible();
  await expect(identity.getByText('UAlg legal status and registration', { exact: true })).toBeVisible();
});

test('language and theme persist across visits only after opting in, and withdrawing deletes them', async ({ page }) => {
  const persisted = () => page.evaluate(() => Object.fromEntries(Object.entries(localStorage)));
  await page.goto('/cookies#manage');
  // The language seeded in localStorage by beforeEach predates the opt-in, so it moves to the session.
  expect(await persisted()).toEqual({});
  await page.getByRole('button', { name: 'Switch to dark theme' }).click();
  await expect(page.locator('html')).toHaveClass(/dark/);
  expect(await persisted()).toEqual({});
  expect(await page.evaluate(() => sessionStorage.getItem('facodi-theme'))).toBe('dark');

  const remember = page.getByRole('checkbox', { name: 'Remember language and theme in this browser' });
  await expect(remember).toHaveCSS('width', '20px');
  await expect(remember).toHaveCSS('height', '20px');
  await remember.focus();
  await page.keyboard.press('Space');
  await expect(remember).toBeChecked();
  await expect(remember).toHaveCSS('outline-style', 'solid');
  await expect(remember).toHaveCSS('outline-offset', '2px');
  expect(await persisted()).toEqual({ 'facodi-remember-preferences': 'true', 'facodi-theme': 'dark', i18nextLng: 'en' });
  await page.evaluate(() => sessionStorage.clear());
  await page.reload();
  await expect(page.locator('html')).toHaveClass(/dark/);
  await expect(remember).toBeChecked();

  await remember.uncheck();
  expect(await persisted()).toEqual({});
  await expect(page.locator('html')).toHaveClass(/dark/);
  await expect(page.getByText('Off: the language and theme you choose last until you close the tab.')).toBeVisible();
});

for (const [path] of LEGAL_PAGES.filter(([path]) => ['/privacy', '/cookies', '/legal'].includes(path))) {
  test(`legal page ${path} has no critical accessibility or contrast violations`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
    const violations = await page.evaluate(async () => {
      const axe = (window as typeof window & { axe: typeof import('axe-core') }).axe;
      return (await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa'] } })).violations;
    });
    expect(violations.map(item => ({ id: item.id, impact: item.impact, nodes: item.nodes.map(node => node.target) }))).toEqual([]);
  });
}

function authFixture(role?: string) {
  const now = Math.floor(Date.now() / 1000);
  const user = { id: '11111111-1111-4111-8111-111111111111', email: 'learner@example.test', aud: 'authenticated', role: 'authenticated', created_at: '2026-01-01T00:00:00Z', app_metadata: role ? { role } : {}, user_metadata: { full_name: 'Test Learner' }, identities: [] };
  const payload = { sub: user.id, aud: 'authenticated', role: 'authenticated', exp: now + 3600, iat: now, app_metadata: user.app_metadata };
  const token = `${Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url')}.${Buffer.from(JSON.stringify(payload)).toString('base64url')}.test-signature`;
  return { access_token: token, refresh_token: 'test-refresh-token', token_type: 'bearer', expires_in: 3600, expires_at: now + 3600, user };
}

function authStorageKey() {
  const env = loadEnv('development', process.cwd(), 'VITE_SUPABASE_');
  const url = process.env.VITE_SUPABASE_URL || env.VITE_SUPABASE_URL;
  if (!url) throw new Error('VITE_SUPABASE_URL is required for authenticated browser tests');
  return `sb-${new URL(url).hostname.split('.')[0]}-auth-token`;
}

async function seedAuth(page: Page, role?: string) {
  await page.addInitScript(({ key, session }) => localStorage.setItem(key, JSON.stringify(session)), {
    key: authStorageKey(),
    session: authFixture(role),
  });
}

async function mockAuth(page: Page, role?: string) {
  const session = authFixture(role);
  await page.route('**/auth/v1/**', async route => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith('/signup')) return route.fulfill({ json: { user: session.user, session: null } });
    if (url.pathname.endsWith('/recover') || url.pathname.endsWith('/logout')) return route.fulfill({ json: {} });
    if (url.pathname.endsWith('/user')) return route.fulfill({ json: session.user });
    if (url.pathname.endsWith('/token')) return route.fulfill({ json: session });
    throw new Error(`Unexpected Auth request ${url.pathname}`);
  });
}

// Regression: the signed-in header used to wrap even at 1920px because the
// account links expanded inside a fixed-width container.
for (const language of ['pt', 'en', 'es', 'fr']) {
  for (const width of [1280, 1536, 1920]) {
    test(`header stays on one row for an admin in ${language} at ${width}px`, async ({ page }) => {
      const session = authFixture('admin');
      await mockAuth(page, 'admin');
      await page.addInitScript(({ session, language, storageKey }) => {
        localStorage.setItem(storageKey, JSON.stringify(session));
        sessionStorage.setItem('i18nextLng', language);
      }, { session, language, storageKey: authStorageKey() });
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/about');
      const header = page.getByRole('banner');
      await expect(header.getByRole('button', { name: /^(Account|Conta|Cuenta|Compte)$/ })).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      const bounds = await header.evaluate(element => {
        const brand = element.querySelector('a')!.getBoundingClientRect();
        const nav = element.querySelector('nav')!.getBoundingClientRect();
        const actions = element.querySelector('nav')!.nextElementSibling!.getBoundingClientRect();
        return { height: element.getBoundingClientRect().height, brandRight: brand.right, navLeft: nav.left, navRight: nav.right, actionsLeft: actions.left, actionsRight: actions.right };
      });
      expect(bounds.height).toBe(85);
      expect(bounds.brandRight).toBeLessThan(bounds.navLeft);
      expect(bounds.navRight).toBeLessThan(bounds.actionsLeft);
      expect(bounds.actionsRight).toBeLessThanOrEqual(width);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      if (language === 'pt' && width === 1920) await page.screenshot({ path: 'test-results/header-desktop.png' });
    });
  }
}

for (const role of [undefined, 'user', 'editor', 'admin']) {
  test(`account menu preserves permissions for ${role ?? 'visitor'}`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    if (role) {
      await mockAuth(page, role);
      await seedAuth(page, role);
    }
    await page.goto('/about');
    const header = page.getByRole('banner');
    if (!role) {
      await expect(header.getByRole('link', { name: 'Sign in' })).toBeVisible();
      await expect(header.getByRole('button', { name: 'Account' })).toHaveCount(0);
      return;
    }
    await expect(header.getByRole('navigation', { name: 'Main navigation' }).getByRole('link').first()).toHaveAccessibleName('My FACODI');
    await header.getByRole('button', { name: 'Account' }).click();
    for (const name of ['Contribute', 'Sign out']) {
      await expect(page.getByRole('menuitem', { name, exact: true })).toBeVisible();
    }
    await expect(page.getByRole('menuitem', { name: 'Editorial workspace' })).toHaveCount(role === 'editor' || role === 'admin' ? 1 : 0);
    await expect(page.getByRole('menuitem', { name: 'Administration' })).toHaveCount(role === 'admin' ? 1 : 0);
    await page.keyboard.press('Escape');
    await expect(header.getByRole('button', { name: 'Account' })).toBeFocused();
  });
}

for (const [width, height] of [[320, 568], [375, 667], [768, 500]]) {
  test(`mobile menu scrolls, traps focus and closes after navigation at ${width}px`, async ({ page }) => {
    await mockAuth(page, 'admin');
    await seedAuth(page, 'admin');
    await page.setViewportSize({ width, height });
    await page.goto('/about');
    const trigger = page.getByRole('button', { name: 'Open menu' });
    await page.emulateMedia({ reducedMotion: width === 320 ? 'reduce' : 'no-preference' });
    await trigger.click();
    const sheet = page.getByRole('dialog', { name: 'Main navigation' });
    await expect(sheet).toBeVisible();
    await expect(sheet).toHaveCSS('animation-name', width === 320 ? 'none' : 'facodi-surface-enter');
    const language = sheet.getByRole('combobox', { name: 'Language' });
    await language.scrollIntoViewIfNeeded();
    await expect(language).toBeInViewport();
    await sheet.getByRole('button', { name: 'Switch to dark theme' }).click();
    await expect(page.locator('html')).toHaveClass(/dark/);
    const backgrounds = await sheet.evaluate(element => ({
      sheet: getComputedStyle(element).backgroundColor,
      page: getComputedStyle(document.body).backgroundColor,
    }));
    expect(backgrounds.sheet).toBe(backgrounds.page);
    await page.keyboard.press('Tab');
    expect(await sheet.evaluate(element => element.contains(document.activeElement))).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    if (width === 375) {
      await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
      const violations = await page.evaluate(async () => (await (window as typeof window & { axe: typeof import('axe-core') }).axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa'] } })).violations);
      expect(violations.map(item => ({ id: item.id, nodes: item.nodes.map(node => ({ target: node.target, summary: node.failureSummary })) }))).toEqual([]);
      await sheet.getByRole('navigation', { name: 'Main navigation' }).scrollIntoViewIfNeeded();
      await page.screenshot({ path: 'test-results/header-mobile-menu.png' });
    }
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
    await expect(trigger).toBeFocused();
    await trigger.click();
    await sheet.getByRole('link', { name: 'Units', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Curricular units', level: 1 })).toBeVisible();
    await expect(sheet).toBeHidden();
    await trigger.click();
    await sheet.getByRole('searchbox').fill('partial derivatives');
    await sheet.getByRole('searchbox').press('Enter');
    await expect(page).toHaveURL('/resources?search=partial%20derivatives');
    await expect(sheet).toBeHidden();
  });
}

test('header search restores focus and mobile navigation releases the page after resizing', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto('/about');
  const header = page.getByRole('banner');
  const search = header.getByRole('button', { name: 'Search the library' });
  await search.click();
  await expect(header.getByRole('searchbox')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(search).toBeFocused();
  await page.getByRole('button', { name: 'Open menu' }).click();
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(header.getByRole('navigation', { name: 'Main navigation' })).toBeVisible();
  await expect(page.locator('body')).not.toHaveAttribute('data-scroll-locked');
});

test('header search swaps navigation only at its exact responsive boundaries', async ({ page }) => {
  await page.setViewportSize({ width: 639, height: 900 });
  await page.goto('/about');
  const header = page.getByRole('banner');
  const search = header.getByRole('button', { name: 'Search the library' });
  const menu = header.getByRole('button', { name: 'Open menu' });
  const nav = header.getByRole('navigation', { name: 'Main navigation' });
  const beta = header.getByText('Beta', { exact: true });

  await search.click();
  await expect(header.getByRole('searchbox')).toBeFocused();
  await expect(menu).toBeHidden();
  await expect(beta).toBeHidden();
  await page.setViewportSize({ width: 640, height: 900 });
  await expect(menu).toBeVisible();
  await expect(beta).toBeVisible();
  await page.setViewportSize({ width: 800, height: 900 });
  await expect(menu).toBeHidden();
  await expect(nav.getByRole('link', { name: 'About' })).toHaveAttribute('aria-current', 'page');
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(nav).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(search).toBeFocused();
  const navLink = nav.getByRole('link', { name: 'About' });
  await expect(navLink).toBeInViewport();
  await expect(navLink).toHaveCSS('font-size', '13px');
  await page.setViewportSize({ width: 1536, height: 900 });
  await expect(navLink).toHaveCSS('font-size', '14px');
});

for (const { theme, width, height } of [
  { theme: 'light', width: 390, height: 844 },
  { theme: 'dark', width: 1280, height: 900 },
]) {
  test(`StyleX button variants preserve contextual actions at ${width}px in ${theme} mode`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.addInitScript(value => sessionStorage.setItem('facodi-theme', value), theme);
    await page.goto('/login');
    const form = page.getByRole('main');
    const primary = form.getByRole('button', { name: 'Sign in', exact: true });
    const secondary = form.getByRole('button', { name: 'Continue with Google', exact: true });
    const resetLink = form.locator('a[href="/auth/reset-password"]');
    const linkAction = form.getByRole('button', { name: 'Create an account', exact: true });

    for (const button of [primary, secondary]) {
      await expect(button).toHaveCSS('min-height', '44px');
      await expect(button).toHaveCSS('white-space', 'normal');
      await expect(button).toHaveCSS('overflow-wrap', 'anywhere');
      await expect(button).toHaveCSS('padding-inline-start', '16px');
      await expect(button).toHaveCSS('padding-block-start', '8px');
      const widthDifference = await button.evaluate(element =>
        element.getBoundingClientRect().width - element.parentElement!.getBoundingClientRect().width);
      expect(widthDifference).toBeCloseTo(0, 0);
    }
    await expect(primary).toHaveCSS('font-size', '14px');
    await expect(primary).toHaveCSS('font-weight', '600');
    await expect(secondary).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    for (const link of [linkAction, resetLink]) {
      await expect(link).toHaveCSS('text-decoration-line', 'underline');
      await expect(link).toHaveCSS('padding-inline-start', '0px');
      await expect(link).toHaveCSS('min-height', '44px');
    }

    for (const control of [secondary, primary, linkAction, resetLink]) {
      for (let tab = 0; tab < 30 && !(await control.evaluate(element => element.matches(':focus-visible'))); tab++) {
        await page.keyboard.press('Tab');
      }
      await expect(control).toBeFocused();
      await expect(control).toHaveCSS('outline-style', 'solid');
      await expect(control).toHaveCSS('outline-width', '2px');
      await expect(control).toHaveCSS('outline-offset', '2px');
      if (control === primary) await expect(primary).toHaveCSS('box-shadow', /0px 0px 0px 4px/);
    }
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL('/auth/reset-password');
  });
}

test('StyleX button variants still honor legacy utility overrides', async ({ page }) => {
  await page.goto('/about');
  const brandedLink = page.locator('a.bg-brand-ink[href="/suggest"]');
  await expect(brandedLink).toBeVisible();
  const actualColor = await brandedLink.evaluate(element => getComputedStyle(element).backgroundColor);
  const tokenColor = await brandedLink.evaluate(element => {
    const probe = document.createElement('span');
    probe.style.backgroundColor = 'hsl(var(--brand-ink))';
    document.body.append(probe);
    const value = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return value;
  });
  expect(actualColor).toBe(tokenColor);
});

test('signup confirmation, safe return path, profile and logout', async ({ page }) => {
  await mockAuth(page);
  await page.goto('/login?next=//evil.test');
  await page.getByRole('button', { name: 'Create an account', exact: true }).click();
  await page.getByLabel('Name', { exact: true }).fill('Test Learner');
  await page.getByLabel('Email', { exact: true }).fill('learner@example.test');
  await page.getByLabel('Password', { exact: true }).fill('test-password-123');
  await page.getByRole('button', { name: 'Create account', exact: true }).click();
  await expect(page.getByText('Check your email.')).toBeVisible();
  await page.goto('/auth/callback?code=test-confirmation&next=//evil.test');
  await expect(page).toHaveURL(/\/my$/);
  await expect(page.getByRole('heading', { name: 'My FACODI', level: 1 })).toBeVisible();
  await page.goto('/profile');
  await page.getByLabel('Name', { exact: true }).fill('New Name');
  await page.getByRole('button', { name: 'Save changes', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Changes saved.' })).toBeVisible();
  await page.goto('/admin');
  await expect(page.getByText('You do not have permission to access this area.')).toBeVisible();
  await page.locator('header').getByRole('button', { name: 'Account', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Sign out', exact: true }).click();
  await expect(page).toHaveURL(/\/login\?next=%2Fadmin$/);
});

test('profile account centre: pending email change, translated errors, sessions and preferences', async ({ page }) => {
  await mockAuth(page);
  const session = authFixture();
  const calls: string[] = [];
  await page.route('**/auth/v1/{user,resend,logout}*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    calls.push(`${request.method()} ${url.pathname.split('/').pop()}${url.search}`);
    if (url.pathname.endsWith('/logout')) return route.fulfill({ status: 204, body: '' });
    if (url.pathname.endsWith('/resend')) return route.fulfill({ json: {} });
    const body = request.method() === 'PUT' ? request.postDataJSON() as { email?: string; password?: string } : {};
    if (body.password) return route.fulfill({ status: 422, json: { code: 'same_password', error_code: 'same_password', msg: 'New password should be different from the old password.' } });
    return route.fulfill({ json: { ...session.user, ...(body.email ? { new_email: body.email } : {}) } });
  });
  await page.goto('/login?next=/profile');
  await page.getByLabel('Email', { exact: true }).fill('learner@example.test');
  await page.getByLabel('Password', { exact: true }).fill('test-password-123');
  await page.locator('main form').getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Profile', level: 1 })).toBeVisible();
  const save = page.getByRole('button', { name: 'Save changes', exact: true });
  await expect(save).toBeDisabled();
  await page.getByLabel('Email', { exact: true }).fill('new@example.test');
  await save.click();
  await expect(page.getByText('Name saved. To finish changing your email, open the confirmation links we sent.')).toBeVisible();
  await expect(page.getByText('The request to change to new@example.test is waiting for confirmation.', { exact: false })).toBeVisible();
  await expect(page.getByLabel('Email', { exact: true })).toHaveValue('learner@example.test');
  await page.getByRole('button', { name: 'Resend confirmation link' }).click();
  await expect(page.getByText('We sent a new confirmation link.')).toBeVisible();

  await page.getByLabel('New password', { exact: true }).fill('test-password-123');
  await page.getByLabel('Confirm new password', { exact: true }).fill('test-password-123');
  await page.getByRole('button', { name: 'Change password', exact: true }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'The new password must be different from the current one.' })).toBeVisible();

  await page.getByRole('button', { name: 'End other sessions' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Confirm' }).click();
  await expect(page.getByText('The other sessions have ended.')).toBeVisible();
  expect(calls).toContain('POST logout?scope=others');
  expect(calls.some(call => call.startsWith('POST resend'))).toBe(true);

  await page.locator('#preferences').getByText('Português').click();
  await expect(page.getByRole('heading', { name: 'Perfil', level: 1 })).toBeVisible();
  expect(await page.evaluate(() => [sessionStorage.getItem('i18nextLng'), localStorage.getItem('i18nextLng')])).toEqual(['pt', null]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('password recovery exchanges PKCE code once and handles expired links', async ({ page }) => {
  await mockAuth(page);
  await page.goto('/auth/reset-password');
  await page.getByLabel('Email', { exact: true }).fill('learner@example.test');
  await page.getByRole('button', { name: 'Send recovery link' }).click();
  await expect(page.getByText('If an account exists for this email, you will receive recovery instructions.')).toBeVisible();
  const exchanges: string[] = [];
  page.on('request', request => { if (request.url().includes('/auth/v1/token')) exchanges.push(request.url()); });
  await page.goto('/auth/reset-password?code=test-recovery');
  await page.getByLabel('New password', { exact: true }).fill('new-password-123');
  await page.getByLabel('Confirm new password', { exact: true }).fill('new-password-123');
  await page.getByRole('button', { name: 'Change password', exact: true }).click();
  await expect(page.getByText('Your password has been changed.')).toBeVisible();
  expect(exchanges).toHaveLength(1);
  await expect(page).not.toHaveURL(/code=/);
  await page.goto('/auth/callback?error=access_denied&error_code=otp_expired');
  await expect(page.getByRole('heading', { name: 'Invalid or expired authentication link.' })).toBeVisible();
});

test('editor creates a manual draft, validates, edits, publishes and archives without deletion', async ({ page }) => {
  await mockAuth(page, 'editor');
  let content: Record<string, unknown> | null = null;
  const methods: string[] = [];
  const listStatuses: (string | null)[] = [];
  await page.route('**/rest/v1/rpc/get_editorial_status_counts_v1', route =>
    route.fulfill({ json: [Object.fromEntries(['draft', 'active', 'published', 'archived'].map(status => [status, content?.status === status ? 1 : 0]))] }));
  await page.route('**/rest/v1/courses*', async route => {
    const request = route.request();
    const method = request.method();
    methods.push(method);
    if (method === 'GET') listStatuses.push(new URL(request.url()).searchParams.get('status'));
    if (method === 'POST') {
      content = { ...request.postDataJSON(), id: '22222222-2222-4222-8222-222222222222' };
      expect(content.status).toBe('draft');
      expect(content.published).toBe(false);
      expect(content.external_source).toBe('manual');
      return route.fulfill({ json: { id: content.id }, status: 201 });
    }
    if (method === 'PATCH') {
      content = { ...content, ...request.postDataJSON() };
      return route.fulfill({ json: { id: content.id } });
    }
    return route.fulfill({ json: content ? [content] : [], headers: { 'content-range': content ? '0-0/1' : '0-0/0', 'access-control-expose-headers': 'content-range' } });
  });
  await page.goto('/login?next=/editor');
  await page.getByLabel('Email', { exact: true }).fill('editor@example.test');
  await page.getByLabel('Password', { exact: true }).fill('test-password-123');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(/\/editor$/);
  await page.getByRole('button', { name: 'Create content', exact: true }).click();
  await page.getByRole('button', { name: 'Save changes', exact: true }).click();
  await expect(page.getByText('Complete this field.').first()).toBeVisible();
  expect(methods).not.toContain('POST');
  await page.getByLabel('Title', { exact: true }).fill('Test educational course');
  await page.getByLabel('URL identifier', { exact: true }).fill('test-educational-course');
  await page.getByRole('button', { name: 'Save changes', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Test educational course', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await page.getByLabel('Title', { exact: true }).fill('Edited test course');
  await page.getByRole('button', { name: 'Save changes', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Edited test course', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Publish', exact: true }).click();
  await page.getByRole('button', { name: 'Confirm', exact: true }).click();
  await expect(page.getByRole('listitem').filter({ hasText: 'Edited test course' }).getByText('Active', { exact: true })).toBeVisible();
  await expect(page.getByText('published=true · pt')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Publish', exact: true })).toBeDisabled();
  await expect(page.getByRole('link', { name: 'View in catalogue: Edited test course' })).toHaveAttribute('href', '/courses/test-educational-course');
  await page.getByRole('button', { name: 'Archive', exact: true }).click();
  await page.getByRole('button', { name: 'Confirm', exact: true }).click();
  await expect(page.getByRole('listitem').filter({ hasText: 'Edited test course' }).getByText('Archived', { exact: true })).toBeVisible();
  await expect(page.getByText('published=false · pt')).toBeVisible();
  await page.getByRole('radio', { name: /^Archived/ }).click();
  await expect.poll(() => listStatuses.at(-1)).toBe('eq.archived');
  await expect(page).toHaveURL(/\/editor\?status=archived$/);
  await expect(page.getByRole('link', { name: /View in catalogue/ })).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('radio', { name: /^Archived/ })).toBeChecked();
  expect(methods).not.toContain('DELETE');
  await page.goto('/admin');
  await expect(page.getByText('You do not have permission to access this area.')).toBeVisible();
});

test('admin can view real-response-shaped counts without user management', async ({ page }) => {
  await mockAuth(page, 'admin');
  await page.route('**/rest/v1/**', async route => {
    const request = route.request();
    if (new URL(request.url()).pathname.endsWith('/rpc/get_admin_content_overview_v1')) {
      expect(request.headers()['content-profile']).toBe('facodi');
      return route.fulfill({ json: ['courses', 'curricular_units', 'learning_objects'].map(kind => ({
        kind, total: kind === 'learning_objects' ? 2 : 0, draft: kind === 'learning_objects' ? 2 : 0,
        active: 0, published_state: 0, archived: 0, published: 0,
      })) });
    }
    if (request.url().includes('/rpc/')) return route.fallback();
    if (request.method() === 'GET') return route.fulfill({ json: [], headers: { 'content-range': '*/0', 'access-control-expose-headers': 'content-range' } });
    expect(request.method()).toBe('HEAD');
    const drafts = new URL(request.url()).searchParams.get('status') === 'eq.draft';
    await route.fulfill({ body: '', headers: { 'content-range': `*/${drafts ? 2 : 0}`, 'access-control-expose-headers': 'content-range' } });
  });
  await page.goto('/login?next=/admin');
  await page.getByLabel('Email', { exact: true }).fill('admin@example.test');
  await page.getByLabel('Password', { exact: true }).fill('test-password-123');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByRole('heading', { name: 'The catalogue, in perspective.' })).toBeVisible();
  await expect(page.getByRole('cell', { name: 'Courses', exact: true })).toBeVisible();
  await expect(page.getByRole('cell', { name: 'Curricular units', exact: true })).toBeVisible();
  await expect(page.getByRole('cell', { name: 'Educational objects', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /promote|delete user|manage user/i })).toHaveCount(0);
  await page.getByRole('link', { name: 'Educational objects · Draft: 2' }).click();
  await expect(page).toHaveURL(/\/editor\?kind=learning_objects&status=draft$/);
  await expect(page.getByRole('tab', { name: 'Educational objects' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('radio', { name: /^Draft/ })).toBeChecked();
});

test('home search, entry paths and new public catalogues render without overflow', async ({ page }) => {
  // Several full-page loads at two widths: give the walk-through room on busy CI runners.
  test.slow();
  const resource = { id: 'r1', slug: 'intro-logic', title: 'Introduction to logic', description: '<p>Test fixture only</p>', object_type: 'article', language: 'en', tags: ['Logic', 'Ethics'] };
  await page.route('**/rest/v1/rpc/list_public_resource_topics_v1', route =>
    route.fulfill({ json: resource.tags.map(tag => ({ tag, item_count: 1 })) }));
  await page.route('**/rest/v1/learning_objects*', async route => {
    const head = route.request().method() === 'HEAD';
    await route.fulfill({ status: 200, json: head ? undefined : [resource], headers: { 'content-range': head ? '*/1' : '0-0/1', 'access-control-expose-headers': 'content-range' } });
  });
  await page.route('**/rest/v1/rpc/search_public_resources_v4', route => {
    const moduleOnly = route.request().postDataJSON().p_object_type === 'module';
    return route.fulfill({ json: { total: moduleOnly ? 0 : 1, items: moduleOnly ? [] : [resource], types: [{ value: 'article', count: 1 }] } });
  });
  await page.route('**/rest/v1/curricular_units*', async route => {
    const unit = { id: 'u1', slug: 'logic-1', title: 'Logic I', summary: 'Test fixture only', code: 'L1', ects: 6, year: 1, semester: 1, language: 'en', courses: { slug: 'test-course', title: 'Test course', published: true, status: 'active' } };
    await route.fulfill({ json: [unit], headers: { 'content-range': '0-0/1', 'access-control-expose-headers': 'content-range' } });
  });
  for (const width of [375, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/#topics');
    await expect(page.getByRole('link', { name: /Logic/ })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({ path: `test-results/facodi-home-filled-${width}.png`, fullPage: true });
    for (const [path, heading] of [['/units', 'Curricular units'], ['/resources', 'What would you like to learn today?'], ['/about', 'One open tab became a bigger idea.']]) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
      if (path === '/resources') {
        const search = page.locator('#resource-search');
        await expect(search).toHaveCSS('height', '56px');
        await expect(search).toHaveCSS('padding-inline-start', '48px');
        await expect(search).toHaveCSS('font-size', '16px');
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      await page.screenshot({ path: `test-results/facodi${path.replace('/', '-')}-${width}.png`, fullPage: true });
    }
  }
  await page.goto('/');
  await page.getByRole('searchbox', { name: 'What do you want to understand next?' }).fill('logic');
  await page.getByRole('button', { name: 'Search the catalogue' }).click();
  await expect(page).toHaveURL('/resources?search=logic');
  await page.goto('/#topics');
  await page.getByRole('link', { name: /Logic/ }).click();
  await expect(page).toHaveURL(/\/resources\?tag=Logic$/);
  await expect(page.getByRole('heading', { name: 'Introduction to logic' })).toBeVisible();
  await page.goto('/');
  const invitation = page.getByRole('region', { name: 'Know a resource worth sharing?' });
  await invitation.getByRole('link', { name: 'Suggest a resource' }).click();
  await expect(page).toHaveURL('/login?next=%2Fsuggest');
});

test('unit catalogue facets drive the URL and open the unit page inside its course', async ({ page }) => {
  const course = { id: 'c1', slug: 'test-course', code: 'TST', title: 'Test course', institution: 'Test University', published: true, status: 'active' };
  const units = [
    { id: 'u1', slug: 'u-1', title: 'Logic I', code: '1001', ects: 6, year: 1, semester: 1, position: 1, language: 'en', courses: course },
    { id: 'u2', slug: 'u-2', title: 'Logic II', code: '1002', ects: 5, year: 1, semester: 1, position: 2, language: 'en', courses: course },
  ];
  const listRequests: URL[] = [];
  let unitRequested = false;
  let releaseUnit!: () => void;
  const unitResponse = new Promise<void>(resolve => { releaseUnit = resolve; });
  await page.route('**/rest/v1/courses*', async route => {
    const url = new URL(route.request().url());
    if (url.searchParams.has('selected.slug')) {
      unitRequested = true;
      await unitResponse;
      return route.fulfill({ json: { ...course, outline: units, selected: [{ ...units[0], summary: 'Test fixture only', description_html: null, learning_objects: null }] } });
    }
    return route.fulfill({ json: { ...course, units, resource: null } });
  });
  await page.route('**/rest/v1/rpc/get_public_unit_facet_groups_v1', route => {
    expect(route.request().headers()['content-profile']).toBe('facodi');
    return route.fulfill({ json: [{ course_slug: course.slug, course_label: course.code, year: 1, semester: 1, item_count: units.length }] });
  });
  await page.route('**/rest/v1/curricular_units*', async route => {
    const url = new URL(route.request().url());
    const headers = { 'content-range': `0-1/${units.length}`, 'access-control-expose-headers': 'content-range' };
    if (url.searchParams.get('id')) return route.fulfill({ json: { ...units[0], summary: 'Test fixture only', description_html: null, learning_objects: null } });
    if (url.searchParams.get('course_id')) return route.fulfill({ json: units });
    if (url.searchParams.has('offset')) listRequests.push(url);
    await route.fulfill({ json: units, headers });
  });
  const sequenceUnits: unknown[] = [];
  const playerModules: string[] = [];
  page.on('request', request => {
    if (new URL(request.url()).pathname.endsWith('/src/components/resource/StudyVideo.tsx')) playerModules.push(request.url());
  });
  await page.route('**/rest/v1/rpc/list_public_editorial_sequences_v2', route => {
    expect(route.request().headers()['content-profile']).toBe('facodi');
    sequenceUnits.push(route.request().postDataJSON());
    return route.fulfill({ json: [{ playlist_id: 'p1', playlist_slug: 'logic-path', playlist_title: 'Logic in practice', playlist_description: null,
      language: 'en', item_count: 3, unit_codes: ['1001'], cover_youtube_id: null }] });
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/units');
  await page.getByRole('button', { name: /^TST/ }).click();
  await expect(page).toHaveURL(/course=test-course/);
  await page.getByRole('button', { name: /^Year 1/ }).click();
  await expect(page).toHaveURL(/year=1/);
  await expect.poll(() => listRequests.some(url => url.searchParams.get('courses.slug') === 'eq.test-course' && url.searchParams.get('year') === 'eq.1')).toBe(true);
  await page.getByRole('link', { name: 'Logic I', exact: true }).hover();
  expect(sequenceUnits).toHaveLength(0);
  await page.mouse.down();
  await page.mouse.up();
  await expect.poll(() => unitRequested).toBe(true);
  expect(sequenceUnits).toHaveLength(0);
  releaseUnit();
  await expect.poll(() => sequenceUnits.length).toBe(1);
  await expect(page).toHaveURL(/\/courses\/test-course\/units\/u-1$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Logic I' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Share' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'TST' })).toBeVisible();
  const unitCatalogue = page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'Units' });
  await expect(unitCatalogue).toHaveAttribute('href', '/units?course=test-course&year=1');
  await expect(page.getByRole('link', { name: /Next unit/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /Logic in practice/ })).toHaveAttribute('href', '/sequences/logic-path?course=test-course&unit=u-1');
  expect(sequenceUnits).toEqual([{ p_unit_id: 'u1' }]);
  expect(playerModules).toEqual([]);
  await unitCatalogue.click();
  await expect(page).toHaveURL('/units?course=test-course&year=1');
  await page.getByRole('link', { name: 'Logic I', exact: true }).click();
  await page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'TST' }).click();
  await expect(page).toHaveURL(/\/courses\/test-course$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Test course' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Share' })).toBeVisible();
});

test('a native study guide opens before the sequence lookup finishes and preserves context', async ({ page }) => {
  const module = {
    id: 'm1', slug: 'study-guide', title: 'Study guide', description: null, object_type: 'module',
    language: 'en', tags: [], metadata: { native_study_module_slug: 'study-guide' }, objectives: [], source_url: null,
  };
  const playlist = { ...module, id: 'p1', slug: 'study-path', object_type: 'playlist' };
  let releaseSequence!: () => void;
  const sequenceReleased = new Promise<void>(resolve => { releaseSequence = resolve; });
  let startSequence!: () => void;
  const sequenceStarted = new Promise<void>(resolve => { startSequence = resolve; });
  await page.route('**/rest/v1/rpc/get_public_editorial_playlist_v3', async route => {
    startSequence();
    await sequenceReleased;
    await route.fulfill({ json: [] });
  });
  await page.route('**/rest/v1/learning_objects*', async route => {
    const slug = new URL(route.request().url()).searchParams.get('slug');
    if (slug === 'eq.study-path') {
      await sequenceStarted;
      return route.fulfill({ json: playlist });
    }
    return route.fulfill({ json: module });
  });

  const context = '?course=cinema&unit=history#module-materials';
  try {
    await page.goto(`/sequences/study-path${context}`);
    await expect(page).toHaveURL(`/modules/study-guide${context}`);
    await expect(page.getByRole('heading', { level: 1, name: module.title })).toBeVisible();
  } finally {
    releaseSequence();
  }
  await page.goto(`/resources/study-guide${context}`);
  await expect(page).toHaveURL(`/modules/study-guide${context}`);
  await expect(page.getByRole('heading', { level: 1, name: module.title })).toBeVisible();
});

test('sequence loading errors remain visible when no native guide exists', async ({ page }) => {
  await page.route('**/rest/v1/rpc/get_public_editorial_playlist_v3', route =>
    route.fulfill({ status: 500, json: { code: '57014', message: 'statement timeout' } }));
  await page.route('**/rest/v1/learning_objects*', route => route.fulfill({ json: null }));
  await page.goto('/sequences/unavailable');
  // Timeouts are retried with backoff (1 s, 2 s, 4 s) before the error is shown.
  await expect(page.getByText('statement timeout')).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
});

test('module details remain available when related materials are slow or fail', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 375, height: 780 });
  const module = { id: 'm1', slug: 'study-algebra', title: 'Algebra study module', description: 'Study notes.', object_type: 'module', language: 'en', tags: [], metadata: {}, objectives: [], source_url: null };
  const child = {
    id: 'c1', slug: 'algebra-reading', title: 'Algebra reading', object_type: 'document', language: 'en', source_url: null,
    source_first: true, resource_kind: 'published_exercises', author: 'Original Author', publisher: 'University Archive', publication_year: 2024,
  };
  let releaseRelations!: () => void;
  const released = new Promise<void>(resolve => { releaseRelations = resolve; });
  let fail = true;
  await page.route('**/rest/v1/learning_objects*', route => {
    const url = new URL(route.request().url());
    return route.fulfill({ json: url.searchParams.has('slug') ? module : [child] });
  });
  await page.route('**/rest/v1/learning_object_relations*', async route => {
    const url = new URL(route.request().url());
    if (!url.searchParams.has('parent_object_id')) return route.fulfill({ json: [] });
    await released;
    if (fail) return route.fulfill({ status: 500, json: { code: '57014', message: 'statement timeout' } });
    return route.fulfill({ json: [{ child_object_id: 'c1', position: 1, child }] });
  });
  try {
    await page.goto('/modules/study-algebra');
    await expect(page.getByRole('heading', { level: 1, name: module.title })).toBeVisible();
    await expect(page.getByText('Algebra reading')).toHaveCount(0);
    await expect(page.getByText('No materials yet')).toHaveCount(0);
  } finally {
    releaseRelations();
  }
  await expect(page.getByText('statement timeout')).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole('heading', { level: 1, name: module.title })).toBeVisible();
  fail = false;
  await page.getByRole('button', { name: 'Try again' }).click();
  const reference = page.getByRole('link', { name: /Algebra reading/ });
  await expect(reference).toHaveAttribute('href', '/resources/algebra-reading');
  await expect(reference.getByText('Original Author · University Archive · 2024')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await reference.screenshot({ path: testInfo.outputPath('module-source.png') });
  await expect(page.getByText('statement timeout')).toHaveCount(0);
});

test('module curricular context deep link waits for delayed relations', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 600 });
  let releaseRelations!: () => void;
  const released = new Promise<void>(resolve => { releaseRelations = resolve; });
  await page.route('**/rest/v1/learning_objects*', route => route.fulfill({ json: {
    id: 'm1', slug: 'study-algebra', title: 'Algebra study module', description: 'Study notes.',
    language: 'en', tags: [], metadata: {}, objectives: [], source_url: null,
  } }));
  await page.route('**/rest/v1/learning_object_relations*', async route => {
    await released;
    const url = new URL(route.request().url());
    await route.fulfill({ json: url.searchParams.has('child_object_id') ? [{ parent_object_id: 'unit-lo' }] : [] });
  });
  await page.route('**/rest/v1/curricular_units*', route => route.fulfill({ json: [{
    id: 'u1', slug: 'algebra', title: 'Algebra', metadata: {}, courses: { slug: 'maths', published: true, status: 'active' },
  }] }));
  try {
    await page.goto('/modules/study-algebra#module-curricular-context');
    await expect(page.getByRole('heading', { level: 1, name: 'Algebra study module' })).toBeVisible();
    await expect(page.locator('#module-curricular-context')).toHaveCount(0);
  } finally {
    releaseRelations();
  }
  await expect(page.locator('#module-curricular-context')).toBeInViewport();
});

test('module notes keep their filtered catalogue and reopen after sign-in', async ({ page }) => {
  const module = { id: 'm1', slug: 'study-algebra', title: 'Algebra study module', description: 'Study notes.', object_type: 'module', language: 'en', tags: [], metadata: {}, source_url: null };
  await mockAuth(page);
  await page.route('**/rest/v1/rpc/get_public_catalog_counts_v1', route => {
    expect(route.request().headers()['content-profile']).toBe('facodi');
    return route.fulfill({ json: [{ courses: 1, units: 1, resources: 1, videos: 1 }] });
  });
  await page.route('**/rest/v1/rpc/search_public_resources_v4', route => route.fulfill({ json: { items: [module], total: 1, types: [{ value: 'module', count: 1 }] } }));
  await page.route('**/rest/v1/learning_objects*', route => route.fulfill({ json: module }));
  const catalogue = '/resources?type=module&search=algebra';
  await page.goto(catalogue);
  await page.getByRole('link', { name: /Algebra study module/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: module.title })).toBeVisible();
  await page.getByRole('button', { name: 'Study modules', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Sign in for your own notebook' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'Study modules' })).toHaveAttribute('href', catalogue);
  await page.getByRole('link', { name: 'Sign in for your own notebook' }).click();
  await expect(page).toHaveURL(`/login?next=${encodeURIComponent('/modules/study-algebra?notes=module')}`);
  await page.getByLabel('Email', { exact: true }).fill('learner@example.test');
  await page.getByLabel('Password', { exact: true }).fill('test-password-123');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL('/modules/study-algebra?notes=module');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'Study modules' }).click();
  await expect(page).toHaveURL(catalogue);
  await expect(page.getByRole('searchbox', { name: 'Search the library' })).toHaveValue('algebra');
  await page.goto('/modules/study-algebra#module-materials');
  await expect(page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'Study modules' })).toHaveAttribute('href', '/resources?type=module');
  await page.getByRole('button', { name: 'Study modules', exact: true }).click();
  await expect(page).toHaveURL('/modules/study-algebra?notes=module#module-materials');
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(page).toHaveURL('/modules/study-algebra#module-materials');
});

test('video page loads YouTube only on demand and places the video in its unit trail', async ({ page }) => {
  const video = (id: string, slug: string, title: string, youtube: string, duration: number | null) => ({
    id, slug, title, object_type: 'video', language: 'pt', source_url: `https://www.youtube.com/watch?v=${youtube}`,
    metadata: { youtube_video_id: youtube, duration_seconds: duration, channel_name: 'Fixture Channel', review_scope: 'title_and_channel_only', full_video_reviewed: false, content_license_verified: false },
  });
  const sequence = [video('v1', 'limits', 'Limits', 'aaaaaaaaaaa', 600), video('v2', 'derivatives', 'Derivatives', 'bbbbbbbbbbb', 867), video('v3', 'integrals', 'Integrals', 'ccccccccccc', null)];
  const current = { ...sequence[1], description: '<p>Test fixture only</p>', objectives: ['Differentiate polynomials'], tags: ['Calculus'], keywords: [], status: 'active', published: true };
  const embeds: string[] = [];
  await page.route('https://i.ytimg.com/**', route => route.fulfill({ status: 404, body: '' }));
  await page.route('https://www.youtube-nocookie.com/**', route => { embeds.push(route.request().url()); return route.fulfill({ contentType: 'text/html', body: '<p>player</p>' }); });
  await page.route('**/rest/v1/learning_objects*', async route => {
    const url = new URL(route.request().url());
    if (url.searchParams.get('slug')) return route.fulfill({ json: url.searchParams.get('slug') === 'eq.derivatives' ? current : { ...current, ...sequence[2] } });
    if (url.searchParams.get('video_channel_name') === 'eq.Fixture Channel') return route.fulfill({ json: [video('v9', 'series', 'Series', 'ddddddddddd', 300)] });
    await route.fulfill({ json: [], headers: { 'content-range': '*/0', 'access-control-expose-headers': 'content-range' } });
  });
  const units = [{
    id: 'u1', slug: 'calculus-1', title: 'Calculus I', code: '1001', ects: 6, year: 1, semester: 1, learning_object_id: 'unit-lo', courses: { slug: 'test-course', title: 'Test course', code: 'TST' },
  }];
  const contextLookups: unknown[] = [];
  let releaseInitialContext = () => {};
  const initialContextGate = new Promise<void>(resolve => { releaseInitialContext = resolve; });
  await page.route('**/rest/v1/rpc/get_public_resource_context_v2', async route => {
    expect(route.request().headers()['content-profile']).toBe('facodi');
    const lookup = route.request().postDataJSON();
    contextLookups.push(lookup);
    await initialContextGate;
    // Three lessons fit in one window, so the server returns all of them with the requested position.
    const position = sequence.findIndex(item => item.id === lookup.p_resource_id);
    const items = sequence.map(({ id, slug, title, metadata }) => ({ id, slug, title, metadata: { duration_seconds: metadata.duration_seconds, channel_name: metadata.channel_name } }));
    await route.fulfill({ json: { units, trail: { total: sequence.length, position: position < 0 ? null : position, start: 0, items } } });
  });
  for (const table of ['learning_object_relations', 'curricular_units']) {
    await page.route(`**/rest/v1/${table}*`, route => {
      const filters = new URL(route.request().url()).searchParams;
      expect(filters.has('child_object_id') || filters.has('parent_object_id') || filters.has('learning_object_id')).toBe(false);
      return route.fallback();
    });
  }
  const sequenceLookups: unknown[] = [];
  await page.route('**/rest/v1/rpc/list_public_sequences_for_video_v1', route => {
    sequenceLookups.push(route.request().postDataJSON());
    if (sequenceLookups.length <= 2) return route.fulfill({ status: 500, json: { message: 'temporarily unavailable' } });
    return route.fulfill({ json: [{ playlist_id: 'p1', playlist_slug: 'calculus-path', playlist_title: 'Calculus step by step', lesson_position: 4, item_count: 9 }] });
  });

  for (const width of [375, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/resources/derivatives');
    await expect(page.getByRole('heading', { level: 1, name: 'Derivatives' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Share' })).toBeVisible();
    if (width === 375) {
      await expect.poll(() => contextLookups.length).toBe(1);
      await expect(page.getByRole('link', { name: 'Calculus I' })).toHaveCount(0);
      releaseInitialContext();
    }
    await expect(page.getByRole('link', { name: 'Calculus I' }).first()).toBeVisible();
    await expect(page.getByText('Video 2 of 3')).toBeVisible();
    await expect(page.locator('[aria-current="true"]')).toContainText('Derivatives');
    await expect(page.getByRole('heading', { name: 'Curation status' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'More from Fixture Channel' })).toBeVisible();
    if (width === 375) {
      await expect(page.getByRole('alert')).toContainText('Could not load the study sequences for this video.');
      await page.getByRole('button', { name: 'Try again' }).click();
    }
    const inSequences = page.getByRole('region', { name: 'In study sequences' });
    await expect(inSequences.getByRole('link', { name: /Calculus step by step/ })).toHaveAttribute('href', '/sequences/calculus-path?v=v2');
    await expect(inSequences).toContainText('Lesson 4 of 9');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({ path: `test-results/facodi-video-${width}.png`, fullPage: true });
  }
  expect(embeds).toHaveLength(0);
  expect(sequenceLookups.length).toBeGreaterThanOrEqual(3);
  expect(sequenceLookups[2]).toEqual({ p_video_id: 'v2' });
  await page.getByRole('button', { name: 'Play video: Derivatives' }).click();
  await expect(page.locator('iframe[title="Derivatives"]')).toHaveAttribute('src', /^https:\/\/www\.youtube-nocookie\.com\/embed\/bbbbbbbbbbb\?autoplay=1&rel=0&enablejsapi=1&origin=http/);
  await expect.poll(() => embeds.length).toBe(1);
  await page.getByRole('link', { name: /Next video/ }).click();
  await expect(page).toHaveURL(/\/resources\/integrals$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Integrals' })).toBeVisible();
  await expect(page.getByText('Video 3 of 3')).toBeVisible();
  expect(contextLookups).toEqual([{ p_resource_id: 'v2' }, { p_resource_id: 'v2' }, { p_resource_id: 'v3' }]);
});

test('video page renders the server window of a long unit trail', async ({ page }) => {
  const lesson = (n: number) => ({ id: `l${n}`, slug: `lesson-${n}`, title: `Lesson ${n}`, metadata: { duration_seconds: 60 * n } });
  const current = {
    ...lesson(8), object_type: 'video', language: 'en', source_url: null, description: null, objectives: [], tags: [], keywords: [], status: 'active', published: true,
    metadata: { duration_seconds: 480, channel_name: 'Fixture Channel' },
  };
  await page.route('**/rest/v1/learning_objects*', route => route.fulfill({ json: new URL(route.request().url()).searchParams.get('slug') ? current : [] }));
  await page.route('**/rest/v1/rpc/get_public_resource_context_v2', route => route.fulfill({ json: {
    units: [{ id: 'u1', slug: 'calculus-1', title: 'Calculus I', code: null, ects: null, year: null, semester: null, learning_object_id: 'unit-lo', courses: { slug: 'test-course', title: 'Test course', code: null } }],
    trail: { total: 12, position: 7, start: 5, items: [6, 7, 8, 9, 10].map(lesson) },
  } }));

  await page.goto('/resources/lesson-8');
  const trail = page.getByRole('region', { name: 'Unit trail' });
  await expect(trail).toContainText('Video 8 of 12');
  await expect(trail.getByRole('listitem')).toHaveText([/^06Lesson 6/, /^07Lesson 7/, /^08Lesson 8/, /^09Lesson 9/, /^10Lesson 10/]);
  await expect(trail.getByRole('link', { name: 'View all 12 videos in this unit' })).toHaveAttribute('href', '/courses/test-course/units/calculus-1#unit-resources');
  await expect(page.getByRole('link', { name: /Previous video\s*Lesson 7/ })).toHaveAttribute('href', '/resources/lesson-7');
  await expect(page.getByRole('link', { name: /Next video\s*Lesson 9/ })).toHaveAttribute('href', '/resources/lesson-9');
});

test('study notebook keeps private, timed notes beside the video and exports them', async ({ page }) => {
  const current = {
    id: 'v2', slug: 'derivatives', title: 'Derivatives', object_type: 'video', language: 'en', source_url: 'https://www.youtube.com/watch?v=bbbbbbbbbbb',
    metadata: { youtube_video_id: 'bbbbbbbbbbb', duration_seconds: 600, channel_name: 'Fixture Channel', facodi_review_scope: 'canonical_watch_url_and_og_presence_not_content' },
    description: '<p>Test fixture only</p>', objectives: [], tags: [], keywords: [], status: 'active', published: true,
  };
  // Stand-in for the embed: reports a playback position and records the commands it receives.
  const embed = `<script>
    window.commands = [];
    const send = time => parent.postMessage(JSON.stringify({ event: 'infoDelivery', info: { currentTime: time } }), '*');
    addEventListener('message', event => {
      const data = JSON.parse(event.data);
      if (data.event === 'listening') send(200.4);
      if (data.event === 'command') window.commands.push([data.func, data.args]);
    });
  </script>`;
  await page.route('https://i.ytimg.com/**', route => route.fulfill({ status: 404, body: '' }));
  await page.route('https://www.youtube-nocookie.com/**', route => route.fulfill({ contentType: 'text/html', body: embed }));
  await page.route('**/rest/v1/learning_objects*', async route => {
    const url = new URL(route.request().url());
    if (url.searchParams.get('slug')) return route.fulfill({ json: current });
    await route.fulfill({ json: [], headers: { 'content-range': '*/0', 'access-control-expose-headers': 'content-range' } });
  });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/resources/derivatives#main');
  await page.getByRole('button', { name: 'Study notebook' }).click();
  const drawer = page.getByRole('dialog', { name: 'Study notebook' });
  await expect(page).toHaveURL('/resources/derivatives?notes=open#main');
  await expect(drawer.getByRole('link', { name: 'Sign in for your own notebook' }))
    .toHaveAttribute('href', `/login?next=${encodeURIComponent('/resources/derivatives?notes=open#main')}`);
  await expect(drawer.getByText('Start the video to tie each note to the moment you write it.')).toBeVisible();
  await expect(drawer.getByText('Without signing in, these notes are visible to anyone using this browser.')).toBeVisible();

  // The drawer is non-modal: the player stays usable and the drawer reflects its position.
  await page.getByRole('button', { name: 'Play video: Derivatives' }).click();
  await expect(drawer.getByText('Linked to the video at')).toBeVisible();
  await expect(drawer.getByText('03:20', { exact: true })).toBeVisible();

  await drawer.getByLabel('Title or concept').fill('Chain rule');
  await expect(drawer.getByRole('button', { name: 'Remove the 03:20 mark' })).toBeVisible();
  await drawer.getByLabel('Tags', { exact: true }).fill('#Exam rules');
  await drawer.getByLabel('Note', { exact: true }).fill('Use the chain rule on f(g(x))');
  await drawer.getByLabel('Note', { exact: true }).selectText();
  await drawer.getByRole('button', { name: 'Inline code' }).click();
  await drawer.getByLabel('Note', { exact: true }).press('Control+Enter');
  await expect(drawer.getByRole('status').getByText('Note saved.')).toBeVisible();
  await expect(drawer.getByRole('heading', { name: 'Chain rule' })).toBeVisible();
  await expect(drawer.locator('code', { hasText: 'Use the chain rule on f(g(x))' })).toBeVisible();

  await drawer.getByLabel('Title or concept').fill('');
  await drawer.getByRole('button', { name: 'Save note' }).click();
  await expect(drawer.getByText('Complete this field.')).toBeVisible();
  await drawer.getByLabel('Title or concept').fill('General idea');
  await drawer.getByRole('button', { name: 'Remove the 03:20 mark' }).click();
  await drawer.getByRole('button', { name: 'Save note' }).click();
  await expect(drawer.getByText('2 notes')).toBeVisible();

  await drawer.getByRole('button', { name: /With a moment/ }).click();
  await expect(drawer.getByRole('heading', { name: 'General idea' })).toHaveCount(0);
  await drawer.getByRole('button', { name: /^All/ }).click();
  await drawer.getByRole('button', { name: '#exam' }).click();
  await expect(drawer.getByRole('heading', { name: 'General idea' })).toHaveCount(0);
  await drawer.getByRole('button', { name: 'Stop filtering by #exam' }).click();
  await expect(drawer.getByRole('heading', { name: 'General idea' })).toBeVisible();

  await drawer.getByRole('button', { name: 'Go to 03:20 in the video' }).click();
  const frame = page.frames().find(item => item.url().startsWith('https://www.youtube-nocookie.com/'))!;
  await expect.poll(() => frame.evaluate(() => (window as unknown as { commands: unknown[] }).commands)).toEqual([['seekTo', [200, true]], ['playVideo', []]]);
  await expect(page.getByRole('button', { name: 'Go to 03:20: Chain rule' })).toBeVisible();

  const download = page.waitForEvent('download');
  await drawer.getByRole('button', { name: 'Export Markdown (.md)' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('facodi-derivatives.md');
  const markdown = await (await import('node:fs/promises')).readFile(await file.path(), 'utf8');
  expect(markdown).toContain('## [03:20](http://');
  expect(markdown).toContain('/resources/derivatives?t=200) Chain rule');
  expect(markdown).toContain('#exam #rules');

  await drawer.getByRole('button', { name: 'Delete “General idea”' }).click();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(drawer.getByRole('heading', { name: 'General idea' })).toBeVisible();
  await drawer.getByRole('button', { name: 'Close' }).click();
  await expect(drawer).toBeHidden();
  await expect(page).toHaveURL('/resources/derivatives#main');
  const iframe = page.locator('iframe[title="Derivatives"]');
  await iframe.evaluate(node => node.setAttribute('data-test-session', 'original'));
  await page.getByRole('button', { name: 'Notes beside the video' }).click();
  const panel = page.getByRole('complementary', { name: 'Notes beside the video' });
  await expect(panel.getByRole('heading', { name: 'Chain rule' })).toBeVisible();
  await expect(iframe).toHaveAttribute('data-test-session', 'original');
  await expect(page).toHaveURL('/resources/derivatives?notes=side#main');
  await panel.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(panel).toBeHidden();
  await expect(iframe).toHaveAttribute('data-test-session', 'original');

  // Notes persist in this browser and the URL can reopen the drawer.
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto('/resources/derivatives?notes=open');
  await expect(page.getByRole('dialog', { name: 'Study notebook' }).getByRole('heading', { name: 'Chain rule' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: 'test-results/facodi-notebook-375.png' });
});

test('signed-in notebook syncs to the account, moves browser notes and rolls back failed saves', async ({ page }) => {
  await mockAuth(page);
  const userId = authFixture().user.id;
  const resource = { id: 'v2', slug: 'derivatives', title: 'Derivatives' };
  const stored = (id: string, title: string) => ({
    id, resourceId: 'v2', resourceSlug: 'derivatives', resourceTitle: 'Derivatives', title, body: '', tags: [], timestamp: 30,
    pinned: false, createdAt: '2026-11-01T10:00:00.000Z', updatedAt: '2026-11-01T10:00:00.000Z',
  });
  await page.addInitScript(({ userId, account, guest }) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem(`facodi-notes:v1:${userId}`, JSON.stringify([account]));
    localStorage.setItem('facodi-notes:v1:guest', JSON.stringify([guest]));
  }, { userId, account: stored('aaaaaaaa-0000-4000-8000-000000000001', 'Device note'), guest: stored('aaaaaaaa-0000-4000-8000-000000000002', 'Visitor note') });

  type Row = Record<string, unknown> & { id: string };
  let rows: Row[] = [];
  let failNextSave = false;
  await page.route('**/rest/v1/study_notes*', async route => {
    const request = route.request();
    const embed = (row: Row) => ({ ...row, learning_object: { slug: resource.slug, title: resource.title } });
    if (request.method() === 'GET') return route.fulfill({ json: rows.map(embed) });
    if (request.method() === 'POST') {
      if (failNextSave) {
        failNextSave = false;
        return route.fulfill({ status: 403, json: { code: '42501', message: 'permission denied' } });
      }
      const sent = request.postDataJSON() as Row[];
      expect(sent.every(row => !('owner_id' in row))).toBe(true);
      rows = [...rows.filter(row => !sent.some(item => item.id === row.id)), ...sent];
      return route.fulfill({ json: sent.map(embed) });
    }
    throw new Error(`Unexpected ${request.method()} on study_notes`);
  });
  await page.route('**/rest/v1/learning_objects*', async route => {
    const url = new URL(route.request().url());
    if (url.searchParams.get('slug')) return route.fulfill({ json: { ...resource, object_type: 'article', language: 'en', source_url: null, metadata: {}, description: null, objectives: [], tags: [], keywords: [], status: 'active', published: true } });
    await route.fulfill({ json: [], headers: { 'content-range': '*/0', 'access-control-expose-headers': 'content-range' } });
  });

  await page.goto('/login?next=/dashboard');
  await page.getByLabel('Email', { exact: true }).fill('learner@example.test');
  await page.getByLabel('Password', { exact: true }).fill('test-password-123');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  const notebook = page.getByRole('region', { name: 'Your notebook' });
  // Notes this account kept in the browser before sync move to the account on their own.
  await expect(notebook.getByText('Latest: Device note')).toBeVisible();
  await expect.poll(() => page.evaluate(id => localStorage.getItem(`facodi-notes:v1:${id}`), userId)).toBeNull();
  await expect(notebook.getByText('Synced with your FACODI account. Only you can see them, on any device.')).toBeVisible();

  // Visitor notes may belong to someone else on a shared computer, so moving them is a choice.
  await expect(notebook.getByText('There is 1 visitor note in this browser.')).toBeVisible();
  await notebook.getByRole('button', { name: 'Move to my account' }).click();
  await expect(page.getByText('1 note moved to your account.')).toBeVisible();
  await expect(notebook.getByText('There is 1 visitor note in this browser.')).toBeHidden();
  expect(rows.map(row => row.title).sort()).toEqual(['Device note', 'Visitor note']);

  await page.goto('/resources/derivatives?notes=open');
  const drawer = page.getByRole('dialog', { name: 'Study notebook' });
  await expect(drawer.getByText('2 notes')).toBeVisible();
  failNextSave = true;
  await drawer.getByLabel('Title or concept').fill('Lost idea');
  await drawer.getByRole('button', { name: 'Save note' }).click();
  await expect(page.getByText('The change could not be saved. Check your connection and try again.')).toBeVisible();
  await expect(drawer.getByRole('heading', { name: 'Lost idea' })).toHaveCount(0);
  await expect(drawer.getByLabel('Title or concept')).toHaveValue('Lost idea');
  await drawer.getByRole('button', { name: 'Save note' }).click();
  await expect(drawer.getByRole('heading', { name: 'Lost idea' })).toBeVisible();
  expect(rows).toHaveLength(3);
});

test('notebook page searches every note across resources with filters kept in the URL', async ({ page }) => {
  const stored = (id: string, resource: [string, string, string, string?], patch: Record<string, unknown>) => ({
    id, resourceId: resource[0], resourceSlug: resource[1], resourceTitle: resource[2], ...(resource[3] ? { resourceType: resource[3] } : {}),
    title: 'Note', body: '', tags: [], timestamp: null, pinned: false, createdAt: '2026-11-01T10:00:00.000Z', updatedAt: '2026-11-01T10:00:00.000Z', ...patch,
  });
  const regression: [string, string, string, string] = ['v1', 'linear-regression', 'Regressão linear', 'video'];
  const pipelines: [string, string, string] = ['d1', 'pipelines', 'Pipelines'];
  await page.addInitScript(notes => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('facodi-notes:v1:guest', JSON.stringify(notes));
  }, [
    stored('n1', regression, { title: 'Mínimos quadrados', body: 'Função de custo', tags: ['exam'], timestamp: 95, updatedAt: '2026-11-03T10:00:00.000Z' }),
    stored('n2', pipelines, { title: 'Fit on train only', body: 'Avoid `leakage`', tags: ['exam', 'sklearn'], pinned: true }),
    stored('n3', pipelines, { title: 'Column transformer', tags: ['sklearn'], timestamp: 12 }),
  ]);

  await page.goto('/notes');
  await expect(page.getByRole('heading', { level: 1, name: 'Study notebook' })).toBeVisible();
  await expect(page.getByText('3 notes · 2 resources')).toBeVisible();
  const sections = page.locator('main section[aria-labelledby^="group-"]');
  await expect(sections.first().getByRole('heading', { level: 2 })).toHaveText('Regressão linear');
  await expect(sections.first().getByText('Video', { exact: true })).toBeVisible();
  await expect(sections.first().getByRole('link', { name: 'Open the resource at 01:35' })).toHaveAttribute('href', '/resources/linear-regression?t=95');

  // Search ignores accents and case, and survives a reload through the URL.
  await page.getByLabel('Search your notes').fill('minimos CUSTO');
  await expect(page).toHaveURL(/q=minimos\+CUSTO/);
  await expect(page.getByText('1 note · 1 resource')).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Search your notes')).toHaveValue('minimos CUSTO');
  await expect(page.getByRole('heading', { name: 'Mínimos quadrados' })).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(page.getByText('3 notes · 2 resources')).toBeVisible();

  const tags = page.getByRole('group', { name: 'Tags' });
  await tags.getByRole('button', { name: '#sklearn 2' }).click();
  await expect(page).toHaveURL(/tag=sklearn/);
  await page.getByRole('group', { name: 'Filter notes' }).getByRole('button', { name: /Pinned/ }).click();
  await expect(page).toHaveURL(/view=pinned/);
  await expect(page.getByText('1 note · 1 resource')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Fit on train only' })).toBeVisible();
  await page.getByRole('group', { name: 'Filter notes' }).getByRole('button', { name: /With code/ }).click();
  await expect(page.getByRole('heading', { name: 'Fit on train only' })).toBeVisible();
  await page.getByLabel('Search your notes').fill('nothing like this');
  await expect(page.getByText('No notes match this filter.')).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters' }).click();

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export all (.md)' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('facodi-notebook.md');
  const markdown = await (await import('node:fs/promises')).readFile(await file.path(), 'utf8');
  expect(markdown).toContain('## Regressão linear');
  expect(markdown).toMatch(/### \[01:35\]\(http:\/\/[^)]+\/resources\/linear-regression\?t=95\) Mínimos quadrados/);

  await page.getByRole('button', { name: 'Delete “Column transformer”' }).click();
  await expect(page.getByText('2 notes · 2 resources')).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByText('3 notes · 2 resources')).toBeVisible();

  // Editing away from the video keeps the note's moment.
  await page.getByRole('button', { name: 'Edit “Mínimos quadrados”' }).click();
  await page.getByLabel('Title or concept').fill('Least squares');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('link', { name: 'Open the resource at 01:35' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Least squares' })).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow, noarchive');
});

test('editor reviews study paths and playlists through the review RPCs with state in the URL', async ({ page }) => {
  await mockAuth(page, 'editor');
  const blueprint = {
    id: 'b1', status: 'draft', structure_type: 'module', generated_by: 'facodi_deterministic_editorial_blueprint',
    created_at: '2026-11-14T10:00:00Z', updated_at: '2026-11-14T10:00:00Z', reviewed_at: null, reviewed_by: null, review_note: null,
    created_by: null, root_object_id: null, prompt: { editorial_kind: 'uc_study_path' },
    result: { unit_code: '19411006', unit_title: 'Object-Oriented Programming', course_code: 'LESTI', available_video_links: 2, available_reading_links: 1,
      steps: [{ order: 1, topic: 'Classes and objects', activity: 'Study the vocabulary' }] },
  };
  const playlist = {
    id: 'p1', title: 'OOP lectures', description: null, source_url: 'https://www.youtube.com/playlist?list=PL1234567890', status: 'pending',
    import_status: 'partial', language: 'en', submitted_at: '2026-11-14T10:00:00Z', review_note: null,
    courses: { code: 'LESTI', title: 'Systems Engineering' }, curricular_units: { code: '19411006', title: 'Object-Oriented Programming' },
  };
  const decisions: unknown[] = [];
  await page.route('**/rest/v1/**', async route => {
    const request = route.request();
    const url = new URL(request.url());
    expect(request.headers()['accept-profile'] ?? request.headers()['content-profile']).toBe('facodi');
    if (url.pathname.endsWith('/rpc/review_study_blueprint') || url.pathname.endsWith('/rpc/review_playlist')) {
      decisions.push({ fn: url.pathname.split('/').pop(), ...request.postDataJSON() });
      return route.fulfill({ status: 204, body: '' });
    }
    const headers = { 'access-control-expose-headers': 'content-range' };
    if (url.pathname.endsWith('/generated_structures')) {
      if (request.method() === 'HEAD') return route.fulfill({ body: '', headers: { ...headers, 'content-range': `*/${url.searchParams.get('status') === 'eq.draft' ? 1 : 0}` } });
      const draft = url.searchParams.get('status') === 'eq.draft';
      return route.fulfill({ json: draft ? [blueprint] : [], headers: { ...headers, 'content-range': draft ? '0-0/1' : '*/0' } });
    }
    if (url.pathname.endsWith('/playlists')) return route.fulfill({ json: [playlist] });
    if (url.pathname.endsWith('/playlist_items')) return route.fulfill({ json: [
      { id: 'i1', position: 0, youtube_video_id: 'dQw4w9WgXcQ', video_id: 'v1', review_status: 'pending' },
      { id: 'i2', position: 1, youtube_video_id: '9bZkp7q19f0', video_id: null, review_status: 'pending' },
    ] });
    return route.fulfill({ json: [], headers: { ...headers, 'content-range': '*/0' } });
  });
  await page.route('https://i.ytimg.com/**', route => route.fulfill({ status: 404, body: '' }));

  await page.goto('/login?next=/editor/study-paths');
  await page.getByLabel('Email', { exact: true }).fill('editor@example.test');
  await page.getByLabel('Password', { exact: true }).fill('test-password-123');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'Object-Oriented Programming' })).toBeVisible();
  await expect(page.getByText('2 videos · 1 readings available')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Awaiting review/ })).toHaveAttribute('aria-pressed', 'true');
  await page.setViewportSize({ width: 375, height: 320 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.getByRole('button', { name: 'Accept: Object-Oriented Programming' }).click();
  const dialog = page.getByRole('alertdialog');
  const bounds = await dialog.boundingBox();
  expect(bounds).not.toBeNull();
  expect(bounds!.y).toBeGreaterThanOrEqual(0);
  expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(320);
  expect(await dialog.evaluate(element => element.scrollHeight > element.clientHeight)).toBe(true);
  await page.getByLabel('Review notes').fill('Clear sequence');
  await page.getByRole('button', { name: 'Confirm' }).click();
  await expect(page.getByText('Review decision saved.')).toBeVisible();
  expect(decisions).toContainEqual({ fn: 'review_study_blueprint', p_id: 'b1', p_decision: 'accepted', p_note: 'Clear sequence' });
  await page.getByRole('button', { name: /^Accepted/ }).click();
  await expect(page).toHaveURL(/\/editor\/study-paths\?status=accepted$/);
  await expect(page.getByRole('heading', { name: 'No records' })).toBeVisible();

  await page.goto('/editor/playlists');
  await expect(page.getByRole('heading', { level: 2, name: 'OOP lectures' })).toBeVisible();
  await expect(page.getByText('Partial import')).toBeVisible();
  await expect(page.getByText('1 video(s) have not been resolved. Approval is blocked.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Approve and publish links' })).toBeDisabled();
  await page.getByRole('button', { name: /OOP lectures/ }).click();
  await expect(page).toHaveURL(/\/editor\/playlists\?playlist=p1$/);
  await page.getByRole('button', { name: 'Reject playlist' }).click();
  await page.getByRole('button', { name: 'Confirm' }).click();
  await expect(page.getByText('Playlist decision saved.')).toBeVisible();
  expect(decisions).toContainEqual({ fn: 'review_playlist', p_playlist_id: 'p1', p_decision: 'rejected', p_review_note: null });
});

test('a curricular unit stays selected after sign-in and can be changed before suggesting a resource', async ({ page }) => {
  await mockAuth(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const course = { id: '0b5f4f8e-8f0e-4d55-9c55-1f1f81907e03', slug: 'test-course', code: 'TST', title: 'Test course' };
  const unit = { id: '0b5f4f8e-8f0e-fd55-7c55-1f1f81907e01', slug: 'calculus', code: '101', title: 'Calculus' };
  const otherUnit = { id: '0b5f4f8e-8f0e-4d55-9c55-1f1f81907e02', slug: 'linear-algebra', code: '102', title: 'Linear Algebra' };
  const path = '/courses/test-course/units/calculus';
  await page.route('**/rest/v1/**', route => {
    const url = new URL(route.request().url());
    if (url.pathname.includes('/rpc/')) return route.fallback();
    if (url.pathname.endsWith('/courses')) return route.fulfill({ json: url.searchParams.get('select')?.includes('outline:curricular_units')
      ? { ...course, outline: [unit, otherUnit], selected: [unit] } : [course] });
    if (url.pathname.endsWith('/curricular_units')) {
      if (url.searchParams.get('courses.published')) {
        // Simulate a unit beyond the first page of picker options.
        if (!url.searchParams.has('id')) return route.fulfill({ json: [{ ...otherUnit, courses: course }] });
        expect(url.searchParams.get('id')).toBe(`eq.${unit.id}`);
        expect(url.searchParams.get('status')).toBe('eq.active');
        expect(url.searchParams.get('courses.status')).toBe('eq.active');
        return route.fulfill({ json: [{ ...unit, courses: course }] });
      }
      return route.fulfill({ json: url.searchParams.has('id') ? [unit] : [unit, otherUnit] });
    }
    return route.fulfill({ json: [] });
  });
  await page.route('https://www.youtube.com/oembed**', route => route.fulfill({ json: { title: 'Linear Algebra', author_name: 'Open Lessons' } }));
  await page.route('https://i.ytimg.com/**', route => route.fulfill({ status: 404, body: '' }));

  await page.goto(path);
  const invitation = page.getByRole('region', { name: 'What helped you study this unit?' });
  await invitation.getByRole('link', { name: 'Suggest a resource' }).click();
  await expect(page).toHaveURL(`/login?next=${encodeURIComponent(`/suggest?unit=${unit.id}`)}`);
  await page.getByLabel('Email', { exact: true }).fill('learner@example.test');
  await page.getByLabel('Password', { exact: true }).fill('test-password-123');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(`/suggest?unit=${unit.id}`);
  await expect(page.getByRole('link', { name: 'Back to the curricular unit' })).toHaveAttribute('href', path);
  await page.getByLabel('Resource address').fill('https://youtu.be/dQw4w9WgXcQ');
  await page.getByRole('button', { name: 'Analyse' }).click();
  await expect(page.getByLabel('Title *')).toHaveValue('Linear Algebra');
  await expect(page.getByRole('combobox', { name: 'Course', exact: true })).toHaveValue(course.id);
  const picker = page.getByRole('combobox', { name: 'Curricular unit (optional)' });
  await expect(picker).toHaveValue(unit.id);
  await picker.selectOption(otherUnit.id);
  await expect(picker).toHaveValue(otherUnit.id);
});

test('learner submits the analysed link and can follow its screening verdict in their history', async ({ page }) => {
  await mockAuth(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 375, height: 900 });
  const posted: Record<string, unknown>[] = [];
  let submitted: Record<string, unknown> | undefined;
  const unit = { id: '0b5f4f8e-8f0e-fd55-7c55-1f1f81907e01', code: '19411006', title: 'Programação Orientada a Objetos', slug: 'poo',
    courses: { id: '0b5f4f8e-8f0e-fd55-7c55-1f1f81907e02', code: 'LESTI', title: 'Systems Engineering', slug: 'lesti' } };
  const uncodedUnit = { id: '0b5f4f8e-8f0e-4d55-9c55-1f1f81907e03', code: null, title: 'History', slug: 'history',
    courses: { id: '0b5f4f8e-8f0e-4d55-9c55-1f1f81907e04', code: null, title: 'Humanities', slug: 'humanities' } };
  await page.route('**/rest/v1/**', async route => {
    const request = route.request();
    const url = new URL(request.url());
    expect(request.headers()['accept-profile'] ?? request.headers()['content-profile']).toBe('facodi');
    if (url.pathname.includes('/rpc/')) return route.fallback();
    expect(url.pathname).not.toContain('/rpc/');
    if (url.pathname.endsWith('/curricular_units')) return route.fulfill({ json: [unit, uncodedUnit] });
    if (url.pathname.endsWith('/resource_suggestions') && request.method() === 'POST') {
      const body = request.postDataJSON() as Record<string, unknown>;
      posted.push(body);
      submitted = {
        ...body, id: 's1', provider: 'youtube', status: 'pending', review_note: null, reviewed_at: null, learning_object_id: null,
        created_at: '2026-11-14T10:00:00Z', curricular_units: { code: unit.code, title: unit.title, slug: unit.slug, courses: { code: 'LESTI', slug: 'lesti' } },
        screening: { provider_recognized: true, secure_source: true, license: 'open', unit_selected: true, duplicate: null, recommendation: 'fast_track' },
      };
      return route.fulfill({ status: 201, json: submitted });
    }
    if (url.pathname.endsWith('/resource_suggestions')) return route.fulfill({ json: submitted ? [submitted] : [] });
    return route.fulfill({ json: [] });
  });
  await page.route('https://www.youtube.com/oembed**', route => {
    const address = new URL(route.request().url()).searchParams.get('url');
    const title = address?.includes('9bZkp7q19f0') ? 'First video' : 'Programação orientada a objetos em Java';
    return route.fulfill({ json: { title, author_name: 'Canal Aberto' } });
  });
  await page.route('https://i.ytimg.com/**', route => route.fulfill({ status: 404, body: '' }));

  await page.goto('/login?next=/suggest');
  await page.getByLabel('Email', { exact: true }).fill('learner@example.test');
  await page.getByLabel('Password', { exact: true }).fill('test-password-123');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Suggest a resource' })).toBeVisible();
  await expect(page.getByText('You have not suggested any resources yet.')).toBeVisible();

  await page.getByLabel('Resource address').fill('javascript:alert(1)');
  await page.getByRole('button', { name: 'Analyse' }).click();
  await expect(page.getByText('Enter a valid HTTP or HTTPS address.')).toBeVisible();

  await page.getByLabel('Resource address').fill('https://youtu.be/9bZkp7q19f0');
  await page.getByRole('button', { name: 'Analyse' }).click();
  await expect(page.getByLabel('Title *')).toHaveValue('First video');
  await page.getByLabel('Title *').fill('A title for the first video only');

  await page.getByLabel('Resource address').fill('https://youtu.be/dQw4w9WgXcQ?si=share');
  await expect(page.getByText('Analyse the new link to fill in the resource details.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Send for curation' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Analyse' }).click();
  await expect(page.getByText('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBeVisible();
  await expect(page.getByText('Title and authorship read from the source.', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Title *')).toHaveValue('Programação orientada a objetos em Java');
  await expect(page.getByLabel('Author or channel')).toHaveValue('Canal Aberto');
  await expect(page.getByRole('option', { name: 'Humanities' })).toHaveCount(1);
  await expect(page.getByRole('radio', { name: /Programação Orientada a Objetos/ })).toBeChecked();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  await page.getByLabel('Licence', { exact: true }).fill('CC BY-NC 4.0');
  await expect(page.getByText('Restricted', { exact: true })).toBeVisible();
  await page.getByLabel('Licence', { exact: true }).fill('CC BY 4.0');
  await page.getByLabel('Tags', { exact: true }).fill('#Java, java, OOP');
  await page.getByRole('button', { name: 'Send for curation' }).click();
  await expect(page.getByText('Confirm both declarations to send.')).toBeVisible();
  expect(posted).toHaveLength(0);
  await page.getByLabel('I confirm the licence allows educational use of this resource.').check();
  await page.getByLabel('I confirm the authorship stated is that of the original source.').check();
  await page.getByRole('button', { name: 'Send for curation' }).click();

  await expect(page.getByRole('heading', { name: 'Suggestion received' })).toBeVisible();
  await expect(page.getByRole('status').getByText('Fast track')).toBeVisible();
  await expect(page.getByText('Recognised source: YouTube.')).toBeVisible();
  expect(posted).toEqual([expect.objectContaining({
    url: 'https://youtu.be/dQw4w9WgXcQ?si=share', canonical_url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    title: 'Programação orientada a objetos em Java', license: 'CC BY 4.0', object_type: 'video', tags: ['java', 'oop'],
    course_id: unit.courses.id, curricular_unit_id: unit.id, license_declared: true, attribution_declared: true,
  })]);
  expect(posted[0]).not.toHaveProperty('status');
  await page.getByRole('link', { name: 'View history' }).click();
  await expect(page).toHaveURL('/suggest#suggest-history');
  const history = page.getByRole('region', { name: 'My suggestions' });
  await expect(history.getByRole('heading')).toBeFocused();
  await expect(history.getByRole('heading')).toBeInViewport();
  await expect(history.getByText('Programação orientada a objetos em Java')).toBeVisible();
});

test('the personal area opens the suggestions history directly', async ({ page }) => {
  await mockAuth(page);
  await seedAuth(page);
  await page.goto('/dashboard');
  await page.getByRole('link', { name: /My suggestions/ }).click();
  await expect(page).toHaveURL('/suggest#suggest-history');
  await expect(page.getByRole('heading', { name: 'My suggestions' })).toBeFocused();
  await expect(page.getByText('You have not suggested any resources yet.')).toBeVisible();
});

test('editor drills from a coverage matrix cell to units and matching objective evidence', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockAuth(page, 'editor');
  await seedAuth(page, 'editor');
  const course = { course_slug: 'example', course_title: 'Example course', institution: 'Example school', degree_type: 'degree' };
  const alignment = { method: 'lexical_candidate_v1', matched: 1, total: 2, pairs: 1 };
  const unit = {
    ...course, unit_id: '0b5f4f8e-8f0e-fd55-7c55-1f1f81907e01', unit_slug: 'unit-a', unit_title: 'Measured unit', unit_code: 'A',
    language: 'en', materials: 2, av: 1, editorial: 1, structured: 1, outcomes: 2,
    modality_specific: false, measured: true, video_count: 0, alignment,
  };
  await page.route('**/rest/v1/rpc/kf_refresh_curricular_depth_snapshot_v1', route => route.fulfill({ json: '2026-12-19T00:00:00Z' }));
  await page.route('**/rest/v1/rpc/kf_educational_coverage_summary_v1', route => route.fulfill({
    json: {
      contract: 'kf_educational_coverage.v1', generated_at: '2026-12-19T00:00:00Z',
      courses: [course], units: [unit, {
        ...unit, unit_id: 'unit-b', unit_slug: 'unit-b', unit_title: 'Unknown video count',
        unit_code: 'B', video_count: null, alignment: null,
      }], inventory: [],
    },
  }));
  let detailReads = 0;
  await page.route('**/rest/v1/rpc/kf_educational_coverage_unit_v1', route => {
    detailReads++;
    expect(route.request().postDataJSON()).toEqual({ p_unit_id: unit.unit_id });
    return route.fulfill({ json: { ...alignment, objectives: [
      { outcome_id: 'missing', statement: 'Objective without a candidate', candidates: 0, examples: [] },
      { outcome_id: 'found', statement: 'Objective with a candidate', candidates: 1, examples: [] },
    ] } });
  });

  await page.goto('/my?view=coverage');
  const queue = page.getByRole('region', { name: 'Curricular enrichment queue' });
  await queue.getByRole('textbox', { name: 'Search unit, code or course' }).fill('not in the catalogue');
  const cell = page.getByRole('button', { name: 'Example course · No direct video' });
  await cell.focus();
  await cell.press('Enter');
  await expect(queue.getByRole('heading')).toBeFocused();
  await expect(queue.getByRole('heading')).toBeInViewport();
  await expect(queue.getByText('Example course', { exact: true })).toBeVisible();
  await expect(queue.getByRole('link', { name: 'Measured unit' })).toBeVisible();
  await expect(queue.getByRole('link', { name: 'Unknown video count' })).toHaveCount(0);
  expect(detailReads).toBe(0);

  await page.getByRole('button', { name: /^No textual candidate/ }).click();
  await queue.getByText(/view outcomes/).click();
  await expect(queue.getByText('Objective without a candidate')).toBeVisible();
  await expect(queue.getByText('Objective with a candidate')).toHaveCount(0);
  expect(detailReads).toBe(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await expect(queue.getByRole('link', { name: 'Suggest a resource' })).toHaveAttribute('href', `/suggest?unit=${unit.unit_id}`);
});

test('editor reads the advisory analysis and approves a suggestion as a draft with a proposed unit', async ({ page }) => {
  await mockAuth(page, 'editor');
  const decisions: unknown[] = [];
  const suggestion = {
    id: 's1', url: 'https://github.com/numpy/numpy', canonical_url: 'https://github.com/numpy/numpy', provider: 'github', title: 'numpy',
    author: 'numpy', thumbnail_url: null, license: 'BSD-3-Clause', object_type: 'external_resource', language: 'en', tags: ['python'],
    note: 'Great for the arrays chapter', status: 'pending', review_note: null, reviewed_at: null, learning_object_id: null,
    created_at: '2026-11-14T10:00:00Z', curricular_units: { id: 'u1', code: '101', title: 'Scientific Computing', slug: 'sc', courses: { code: 'LESTI', slug: 'lesti' } },
    screening: { provider_recognized: true, secure_source: true, license: 'open', unit_selected: true, duplicate: null, recommendation: 'fast_track' },
    analysis_jobs: [{ status: 'succeeded', error_code: null, result_payload: { matching: { topics: ['Arrays'], matches: [
      { unit_id: 'u2', code: '102', title: 'Numerical Methods', slug: 'nm', course_code: 'LESTI', course_slug: 'lesti', fit: 'strong', reason: 'Trata vetores e matrizes.' },
    ] } } }],
  };
  await page.route('**/rest/v1/**', async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.pathname.endsWith('/rpc/review_resource_suggestion')) {
      decisions.push(request.postDataJSON());
      return route.fulfill({ json: 'lo-1' });
    }
    if (url.pathname.includes('/rpc/')) return route.fallback();
    expect(url.pathname).not.toContain('/rpc/');
    if (url.pathname.endsWith('/resource_suggestions')) return route.fulfill({ json: decisions.length ? [] : [suggestion] });
    return route.fulfill({ json: [], headers: { 'content-range': '*/0', 'access-control-expose-headers': 'content-range' } });
  });

  await page.goto('/login?next=/editor/suggestions');
  await page.getByLabel('Email', { exact: true }).fill('editor@example.test');
  await page.getByLabel('Password', { exact: true }).fill('test-password-123');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'numpy' })).toBeVisible();
  await expect(page.getByText('Recognised source: GitHub.')).toBeVisible();
  await expect(page.getByText('Great for the arrays chapter')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Numerical Methods' })).toHaveAttribute('href', '/courses/lesti/units/nm');
  await expect(page.getByText('Trata vetores e matrizes.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Analyse again' })).toBeVisible();
  await page.getByRole('button', { name: 'Approve as draft' }).click();
  const dialog = page.getByRole('alertdialog');
  await expect(dialog.getByRole('radio', { name: /Scientific Computing/ })).toBeChecked();
  await dialog.getByRole('radio', { name: /Numerical Methods/ }).check();
  await page.getByLabel('Editorial reasoning (optional)').fill('Linked to arrays');
  await page.getByRole('button', { name: 'Confirm' }).click();
  await expect(page.getByText('Draft created. Review and publish it in the editor.')).toBeVisible();
  expect(decisions).toEqual([{ p_suggestion_id: 's1', p_decision: 'approved', p_review_note: 'Linked to arrays', p_curricular_unit_id: 'u2' }]);
  await expect(page.getByRole('heading', { name: 'No pending suggestions' })).toBeVisible();
});

async function mockSequenceJourney(page: Page, showReflection = false) {
  await mockAuth(page);
  const item = (position: number, id: string, title: string) => ({
    position, video_id: id, youtube_id: `abcdefghij${position}`, title, channel: 'Canal Aberto', language: 'pt',
    slug: id === 'v1' ? 'variables' : 'functions', activity: null,
    youtube_url: `https://www.youtube.com/watch?v=abcdefghij${position}`, thumbnail_url: null, metadata_verified: true,
  });
  const sequence = {
    playlist_id: 'p1', playlist_slug: 'python-basics', playlist_title: 'Python from scratch', playlist_description: 'Variables to functions.',
    language: 'pt', item_count: 2, unit_codes: ['101', '102'], cover_youtube_id: 'abcdefghij1',
  };
  await page.route('https://i.ytimg.com/**', route => route.fulfill({ status: 404, body: '' }));
  await page.route('**/rest/v1/**', async route => {
    const request = route.request();
    const url = new URL(request.url());
    expect(request.headers()['accept-profile'] ?? request.headers()['content-profile']).toBe('facodi');
    if (url.pathname.endsWith('/rpc/list_public_editorial_sequences_v1')
      || url.pathname.endsWith('/rpc/list_public_editorial_sequence_directory_page_v1')) return route.fulfill({ json: [sequence] });
    if (url.pathname.endsWith('/rpc/get_public_editorial_sequence_summaries_v1')) {
      expect(request.postDataJSON()).toEqual({ p_ids: ['p1'] });
      return route.fulfill({ json: [sequence] });
    }
    if (url.pathname.endsWith('/rpc/get_public_sequence_community_completions_v1')) return route.fulfill({ json: null });
    if (url.pathname.endsWith('/rpc/get_public_editorial_playlist_v3')) {
      if (request.postDataJSON().p_slug !== 'python-basics') return route.fulfill({ json: [] });
      return route.fulfill({ json: [{
        playlist_id: 'p1', playlist_slug: 'python-basics', playlist_title: 'Python from scratch', playlist_description: 'Variables to functions.',
        language: 'pt', verified_metadata_count: 2, items: [
          { ...item(1, 'v1', 'Variables'), show_study_reflection: showReflection },
          item(2, 'v2', 'Functions'),
        ],
        curricular_units: [{ unit_code: '101', unit_slug: 'programming-i', unit_title: 'Programming I', course_code: 'LESTI', course_slug: 'lesti' }],
        companion_guide: {
          slug: 'python-guide', title: 'Guide to Python basics', learningGoal: null, guidingQuestions: ['How do variables change?'],
          activity: null, deliverable: null, teacherApproved: false,
        },
      }] });
    }
    if (url.pathname.endsWith('/rpc/list_public_sequences_for_video_v1')) return route.fulfill({ json: [{
      playlist_id: 'p1', playlist_slug: 'python-basics', playlist_title: 'Python from scratch', lesson_position: 2, item_count: 2,
    }] });
    if (url.pathname.endsWith('/rpc/get_public_resource_context_v2')) {
      expect(request.postDataJSON()).toEqual({ p_resource_id: 'v2' });
      return route.fulfill({ json: { units: [], trail: { total: 0, position: null, start: 0, items: [] } } });
    }
    if (url.pathname.endsWith('/rpc/get_public_catalog_counts_v1')) return route.fulfill({ json: [{ courses: 1, units: 2, resources: 2, videos: 2 }] });
    if (url.pathname.endsWith('/rpc/list_my_editorial_sequences_v1')) return route.fulfill({ json: [{ total: 0, items: [] }] });
    expect(url.pathname).not.toContain('/rpc/');
    if (url.pathname.endsWith('/learning_objects')) return route.fulfill({ json: url.searchParams.has('slug')
      ? { id: 'v2', slug: 'functions', title: 'Functions', object_type: 'video', language: 'pt', source_url: null, metadata: {}, description: null, objectives: [], tags: [], keywords: [], status: 'active', published: true }
      : [{ id: 'v1', slug: 'variables' }, { id: 'v2', slug: 'functions' }] });
    if (url.pathname.endsWith('/editorial_playlist_progress')) return route.fulfill({ json: [{
      playlist_id: 'p1', video_id: 'v1', completed_at: '2026-01-01T00:00:00Z', last_position_seconds: 0, updated_at: '2026-01-01T00:00:00Z',
    }] });
    return route.fulfill({ json: [], headers: { 'content-range': '*/0', 'access-control-expose-headers': 'content-range' } });
  });
}

async function verifySequenceJourney(page: Page) {
  const pageErrors: string[] = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  await mockSequenceJourney(page);
  await page.goto('/sequences?search=python&language=pt');
  await expect(page.getByRole('heading', { level: 1, name: 'Study sequences' })).toBeVisible();
  await expect(page.getByText('2 lessons')).toBeVisible();
  await page.getByRole('link', { name: /Python from scratch/ }).click();
  await expect(page).toHaveURL(/\/sequences\/python-basics$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Python from scratch' })).toBeVisible();
  const companion = page.getByRole('region', { name: 'Learning pathway', exact: true });
  await expect(companion.getByRole('heading', { name: 'Guide to Python basics' })).toBeVisible();
  await expect(companion.getByText('How do variables change?')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Share' })).toBeVisible();
  await expect(page.getByText('Lesson 1 of 2')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Previous lesson' })).toBeDisabled();
  await page.getByRole('button', { name: 'Next lesson', exact: true }).click();
  await expect(page.getByText('Lesson 2 of 2')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Next lesson', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Previous lesson' }).click();
  await expect(page.getByText('Lesson 1 of 2')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Sign in to save progress' }))
    .toHaveAttribute('href', `/login?next=${encodeURIComponent('/sequences/python-basics?v=v1')}`);
  await page.getByRole('list', { name: 'Lessons in this sequence' }).getByRole('button', { name: /Functions/ }).click();
  await expect(page).toHaveURL(/\?v=v2$/);
  await expect(page.getByText('Lesson 2 of 2')).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'Study sequences' }))
    .toHaveAttribute('href', '/sequences?search=python&language=pt');
  await expect(page.getByRole('link', { name: 'Sign in to save progress' }))
    .toHaveAttribute('href', `/login?next=${encodeURIComponent('/sequences/python-basics?v=v2')}`);
  await expect(page.getByRole('link', { name: /Programming I/ })).toHaveAttribute('href', '/courses/lesti/units/programming-i');
  await expect(page.getByRole('checkbox')).toHaveCount(0);
  await page.getByRole('link', { name: 'Open video page' }).click();
  await expect(page).toHaveURL('/resources/functions');
  await page.getByRole('link', { name: 'Back to the sequence' }).click();
  await expect(page).toHaveURL('/sequences/python-basics?v=v2');
  await expect(page.getByText('Lesson 2 of 2')).toBeVisible();
  await page.getByRole('link', { name: 'Sign in to save progress' }).click();
  await page.getByLabel('Email', { exact: true }).fill('learner@example.test');
  await page.getByLabel('Password', { exact: true }).fill('test-password-123');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL('/sequences/python-basics?v=v2');
  await expect(page.getByText('Lesson 2 of 2')).toBeVisible();
  await page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'Study sequences' }).click();
  await expect(page).toHaveURL('/sequences?search=python&language=pt');
  await expect(page.getByRole('searchbox', { name: 'Search sequences' })).toHaveValue('python');
  await page.goto('/sequences/python-basics?v=v1#sequence-progress');
  await page.getByRole('list', { name: 'Lessons in this sequence' }).getByRole('button', { name: /Functions.*Canal Aberto/ }).click();
  await expect(page).toHaveURL('/sequences/python-basics?v=v2#sequence-progress');
  expect(pageErrors).toEqual([]);
}

test('sign-in keeps the first visible lesson when the account has saved progress', async ({ page }) => {
  await mockSequenceJourney(page);
  await page.goto('/sequences/python-basics');
  await expect(page.getByText('Lesson 1 of 2')).toBeVisible();
  await page.getByRole('link', { name: 'Sign in to save progress' }).click();
  await page.getByLabel('Email', { exact: true }).fill('learner@example.test');
  await page.getByLabel('Password', { exact: true }).fill('test-password-123');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL('/sequences/python-basics?v=v1');
  await expect(page.getByText('Lesson 1 of 2')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Continue: Functions' })).toBeVisible();
});

test('focus mode preserves the selected lesson and the live embed', async ({ page }) => {
  await mockSequenceJourney(page);
  await page.route('https://www.youtube-nocookie.com/**', route => route.fulfill({ body: '' }));
  await page.goto('/sequences/python-basics?v=v1');
  await page.getByRole('button', { name: /Play video:/ }).click();
  const iframe = page.locator('iframe[src*="youtube-nocookie.com"]');
  await expect(iframe).toBeVisible();
  await iframe.evaluate(node => node.setAttribute('data-test-session', 'original'));
  const focus = page.getByRole('button', { name: 'Focus mode' });
  await focus.click();
  await expect(focus).toHaveAttribute('aria-pressed', 'true');
  await expect(iframe).toHaveAttribute('data-test-session', 'original');
  await expect(page.getByRole('list', { name: 'Lessons in this sequence' })).toBeVisible();
  await focus.click();
  await expect(focus).toHaveAttribute('aria-pressed', 'false');
  await expect(iframe).toHaveAttribute('data-test-session', 'original');
  await expect(page).toHaveURL('/sequences/python-basics?v=v1');
});

test('native study guide and video reflection follow the selected lesson placement', async ({ page }) => {
  const reads: unknown[] = [];
  await mockSequenceJourney(page, true);
  await page.route('**/rest/v1/rpc/get_public_video_study_reflection_v1', async route => {
    reads.push(route.request().postDataJSON());
    await route.fulfill({ json: [{
      guiding_question: 'When does a variable change?', practice_activity: 'Change its value.',
      editorial_playlists: [],
    }] });
  });
  await page.goto('/sequences/python-basics?v=v2');
  await expect(page.getByText('How do variables change?')).toBeVisible();
  await expect(page.getByText('Lesson 2 of 2')).toBeVisible();
  const panel = page.getByRole('region', { name: 'Guided video study' });
  await expect(panel).toHaveCount(0);
  expect(reads).toEqual([]);

  await page.getByRole('list', { name: 'Lessons in this sequence' }).getByRole('button', { name: /Variables.*Canal Aberto/ }).click();
  await expect(panel.getByText('When does a variable change?')).toBeVisible();
  expect(reads).toEqual([{ p_youtube_id: 'abcdefghij1' }]);
  await page.getByRole('button', { name: 'Focus mode' }).click();
  await expect(panel).toHaveCount(0);
});

for (const width of [375, 1280]) {
  test(`integrated lesson notebook preserves playback and saves a timed note at ${width}px`, async ({ page }) => {
    await mockSequenceJourney(page);
    await page.route('https://www.youtube-nocookie.com/**', route => route.fulfill({
      contentType: 'text/html',
      body: '<script>addEventListener("message", e => { if (JSON.parse(e.data).event === "listening") parent.postMessage(JSON.stringify({event:"infoDelivery",info:{currentTime:42}}),"*"); });</script>',
    }));
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/sequences/python-basics?v=v1');
    await page.getByRole('button', { name: 'Play video: Variables' }).click();
    const iframe = page.locator('iframe[title="Variables"]');
    await expect(iframe).toBeVisible();
    await iframe.evaluate(node => node.setAttribute('data-test-session', 'original'));
    await page.getByRole('button', { name: 'Notes beside the video' }).click();
    const panel = page.getByRole('complementary', { name: 'Notes beside the video' });
    await expect(panel).toBeVisible();
    await expect(iframe).toHaveAttribute('data-test-session', 'original');
    await expect(panel.getByText('00:42', { exact: true })).toBeVisible();
    await panel.getByLabel('Title or concept').fill('Variable scope');
    await panel.getByLabel('Note', { exact: true }).fill('Remember the local scope.');
    await panel.getByRole('button', { name: 'Save note', exact: true }).click();
    await expect(panel.getByRole('heading', { name: 'Variable scope' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await panel.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(panel).toBeHidden();
    await expect(iframe).toHaveAttribute('data-test-session', 'original');
  });
}

test('new note drafts survive closing the panel, changing lessons and reloading the tab', async ({ page }) => {
  await mockSequenceJourney(page);
  await page.route('https://www.youtube-nocookie.com/**', route => route.fulfill({
    contentType: 'text/html',
    body: '<script>addEventListener("message", e => { if (JSON.parse(e.data).event === "listening") parent.postMessage(JSON.stringify({event:"infoDelivery",info:{currentTime:42}}),"*"); });</script>',
  }));
  await page.goto('/sequences/python-basics?v=v1');
  await page.getByRole('button', { name: 'Play video: Variables' }).click();
  await page.getByRole('button', { name: 'Notes beside the video' }).click();
  const panel = page.getByRole('complementary', { name: 'Notes beside the video' });
  await expect(panel.getByText('00:42', { exact: true })).toBeVisible();
  await panel.getByLabel('Title or concept').fill('Unfinished variables');
  await panel.getByLabel('Note', { exact: true }).fill('Keep this draft.');
  await expect(panel.getByText('Draft kept in this tab until you save.')).toBeVisible();
  await panel.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(panel).toBeHidden();
  await page.getByRole('button', { name: 'Notes beside the video' }).click();
  await expect(panel.getByLabel('Title or concept')).toHaveValue('Unfinished variables');
  await page.getByRole('button', { name: 'Next lesson', exact: true }).click();
  await expect(panel.getByLabel('Title or concept')).toHaveValue('');
  await page.getByRole('button', { name: 'Previous lesson' }).click();
  await expect(panel.getByLabel('Note', { exact: true })).toHaveValue('Keep this draft.');
  await page.reload();
  await expect(panel.getByLabel('Title or concept')).toHaveValue('Unfinished variables');
  await expect(panel.getByLabel('Note', { exact: true })).toHaveValue('Keep this draft.');
  await panel.getByRole('button', { name: 'Save note', exact: true }).click();
  await expect(panel.getByRole('heading', { name: 'Unfinished variables' })).toBeVisible();
  await expect(panel.getByLabel('Title or concept')).toHaveValue('');
  await page.reload();
  await expect(panel.getByLabel('Title or concept')).toHaveValue('');
});

for (const fails of [false, true]) {
  test(`complete and continue waits for the save and ${fails ? 'stays on failure' : 'advances on success'}`, async ({ page }) => {
    await mockSequenceJourney(page);
    let saves = 0;
    let release!: () => void;
    const pending = new Promise<void>(resolve => { release = resolve; });
    await page.route('**/rest/v1/editorial_playlist_progress**', async route => {
      if (route.request().method() === 'GET') return route.fulfill({ json: [{
        playlist_id: 'p1', video_id: 'v1', completed_at: null, last_position_seconds: 45, updated_at: '2026-01-01T00:00:00Z',
      }] });
      expect(route.request().method()).toBe('PATCH');
      const body = route.request().postDataJSON();
      expect(body.completed_at).toBeTruthy();
      saves += 1;
      await pending;
      if (fails) return route.fulfill({ status: 400, json: { message: 'Progress unavailable' } });
      return route.fulfill({ json: [{
        video_id: 'v1', completed_at: body.completed_at, last_position_seconds: 45, updated_at: body.completed_at,
      }] });
    });
    await page.goto('/sequences/python-basics?v=v1&t=45');
    const signInLink = page.getByRole('link', { name: 'Sign in to save progress', exact: true });
    await expect(signInLink).toHaveAttribute('href', `/login?next=${encodeURIComponent('/sequences/python-basics?v=v1&t=45')}`);
    await signInLink.click();
    await expect(page).toHaveURL(`/login?next=${encodeURIComponent('/sequences/python-basics?v=v1&t=45')}`);
    await page.getByLabel('Email', { exact: true }).fill('learner@example.test');
    await page.getByLabel('Password', { exact: true }).fill('test-password-123');
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(page).toHaveURL('/sequences/python-basics?v=v1&t=45');
    const action = page.getByRole('button', { name: 'Complete and continue' });
    await expect(action).toBeVisible();
    await action.click();
    try {
      await expect.poll(() => saves).toBe(1);
      await expect(action).toBeDisabled();
      await expect(page.getByText('Lesson 1 of 2')).toBeVisible();
      await expect(page).toHaveURL(/v=v1&t=45/);
    } finally { release(); }
    if (fails) {
      await expect(page.getByText('Could not save your progress. Try again.')).toBeVisible();
      await expect(action).toBeEnabled();
      await expect(page.getByText('Lesson 1 of 2')).toBeVisible();
    } else {
      await expect(page).toHaveURL('/sequences/python-basics?v=v2');
      await expect(page.getByText('Lesson 2 of 2')).toBeVisible();
    }
  });
}

test('lesson search keeps playback and original lesson numbering intact', async ({ page }) => {
  await mockSequenceJourney(page);
  await page.route('https://www.youtube-nocookie.com/**', route => route.fulfill({ body: '' }));
  await page.goto('/sequences/python-basics?v=v1');
  await page.getByRole('button', { name: 'Play video: Variables' }).click();
  const iframe = page.locator('iframe[src*="youtube-nocookie.com"]');
  await iframe.evaluate(node => node.setAttribute('data-test-session', 'original'));
  const search = page.getByRole('searchbox', { name: 'Search lessons' });
  const list = page.getByRole('list', { name: 'Lessons in this sequence' });
  await search.fill('functions');
  await expect(list.getByRole('listitem')).toHaveCount(1);
  await expect(list.getByRole('listitem')).toContainText('02');
  await expect(iframe).toHaveAttribute('data-test-session', 'original');
  await expect(page.getByText('Lesson 1 of 2')).toBeVisible();
  await search.fill('not-found');
  await expect(list.getByRole('listitem')).toHaveCount(0);
  await page.getByRole('button', { name: 'Clear lesson filters' }).click();
  await expect(list.getByRole('listitem')).toHaveCount(2);
  await expect(iframe).toHaveAttribute('data-test-session', 'original');
});

test('sequence keyboard navigation keeps the active lesson visible and the player focused', async ({ page }) => {
  await mockSequenceJourney(page);
  await page.goto('/sequences/python-basics?v=v1');
  const list = page.getByRole('list', { name: 'Lessons in this sequence' });
  await list.evaluate(node => { node.style.maxHeight = '100px'; });
  const firstPlayer = page.getByRole('group', { name: 'Video player: Variables' });
  await firstPlayer.focus();
  await page.keyboard.press('Shift+n');
  const nextPlayer = page.getByRole('group', { name: 'Video player: Functions' });
  await expect(nextPlayer).toBeFocused();
  await expect(list.getByRole('button', { name: /Functions/ })).toHaveAttribute('aria-current', 'true');
  await expect.poll(() => list.evaluate(node => node.scrollTop)).toBeGreaterThan(0);
  await page.keyboard.press('Shift+p');
  await expect(firstPlayer).toBeFocused();
  await expect.poll(() => list.evaluate(node => node.scrollTop)).toBe(0);
  await expect(page.locator('iframe[src*="youtube-nocookie.com"]')).toHaveCount(0);
});

test('sequence navigation carries playback consent between lessons until reload', async ({ page }) => {
  await mockSequenceJourney(page);
  await page.route('https://www.youtube-nocookie.com/**', route => route.fulfill({ body: '' }));
  await page.goto('/sequences/python-basics?v=v1&t=45');
  const frame = page.locator('iframe[src*="youtube-nocookie.com"]');
  await page.getByRole('button', { name: 'Next lesson', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Play video: Functions' })).toBeVisible();
  await expect(frame).toHaveCount(0);
  await page.getByRole('button', { name: 'Play video: Functions' }).click();
  await expect(frame).toHaveAttribute('title', 'Functions');
  await page.getByRole('button', { name: 'Previous lesson' }).click();
  await expect(page).toHaveURL('/sequences/python-basics?v=v1');
  await expect(frame).toHaveAttribute('title', 'Variables');
  await expect(frame).not.toHaveAttribute('src', /start=45/);
  await page.getByRole('button', { name: 'Next lesson', exact: true }).click();
  await expect(frame).toHaveAttribute('title', 'Functions');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Play video: Functions' })).toBeVisible();
  await expect(frame).toHaveCount(0);
});

test('a progress lookup failure leaves sequence playback available', async ({ page }) => {
  await mockSequenceJourney(page);
  let recover = false;
  let release!: () => void;
  const responseGate = new Promise<void>(resolve => { release = resolve; });
  let recoveryReads = 0;
  await page.route('**/rest/v1/editorial_playlist_progress**', async route => {
    if (!recover || route.request().method() !== 'GET') return route.fulfill({ status: 400, json: { message: 'Progress unavailable' } });
    recoveryReads += 1;
    await responseGate;
    return route.fulfill({ json: [{ playlist_id: 'p1', video_id: 'v1', completed_at: null, last_position_seconds: 45, updated_at: '2026-01-01T00:00:00Z' }] });
  });
  await page.route('https://www.youtube-nocookie.com/**', route => route.fulfill({ body: '' }));
  await page.goto('/sequences/python-basics');
  await page.getByRole('link', { name: 'Sign in to save progress' }).click();
  await page.getByLabel('Email', { exact: true }).fill('learner@example.test');
  await page.getByLabel('Password', { exact: true }).fill('test-password-123');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  const alert = page.getByRole('alert').filter({ hasText: 'Could not load your progress.' });
  await expect(alert).toBeVisible();
  const play = page.getByRole('button', { name: 'Play video: Variables' });
  await expect(play).toBeEnabled();
  await play.click();
  const iframe = page.locator('iframe[title="Variables"]');
  await expect(iframe).toBeVisible();
  await iframe.evaluate(node => node.setAttribute('data-test-session', 'original'));
  recover = true;
  try {
    await page.getByRole('button', { name: 'Try again', exact: true }).click();
    await expect.poll(() => recoveryReads).toBeGreaterThan(0);
    await expect(iframe).toHaveAttribute('data-test-session', 'original');
  } finally { release(); }
  await expect(alert).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Complete and continue' })).toBeVisible();
  await expect(iframe).toHaveAttribute('data-test-session', 'original');
});

test('notebook sign-in keeps the visible lesson and playback context with saved progress', async ({ page }) => {
  await mockSequenceJourney(page);
  await page.goto('/sequences/python-basics?t=45#sequence-progress');
  await expect(page.getByText('Lesson 1 of 2')).toBeVisible();
  await page.getByRole('button', { name: 'Study notebook', exact: true }).click();
  const drawer = page.getByRole('dialog', { name: 'Study notebook' });
  await drawer.getByRole('link', { name: 'Sign in for your own notebook' }).click();
  await page.getByLabel('Email', { exact: true }).fill('learner@example.test');
  await page.getByLabel('Password', { exact: true }).fill('test-password-123');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL('/sequences/python-basics?t=45&notes=open&v=v1#sequence-progress');
  await expect(drawer.getByText('Variables', { exact: true })).toBeVisible();
  await expect(page.getByText('Lesson 1 of 2')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Continue: Functions' })).toBeVisible();
});

for (const width of [375, 1280]) {
  test(`guest continues a selected sequence lesson after sign-in at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await verifySequenceJourney(page);
  });
}

for (const surface of ['sequence', 'unit'] as const) {
  for (const width of [375, 1280]) {
    test(`embedded ${surface} notebook saves to the video and seeks locally at ${width}px`, async ({ page }) => {
      test.slow();
      const videos = [
        { id: 'v1', slug: 'variables', title: 'Variables', object_type: 'video', source_url: 'https://youtu.be/abcdefghij1',
          metadata: { youtube_video_id: 'abcdefghij1', duration_seconds: 600 }, language: 'en' },
        { id: 'v2', slug: 'functions', title: 'Functions', object_type: 'video', source_url: 'https://youtu.be/abcdefghij2',
          metadata: { youtube_video_id: 'abcdefghij2', duration_seconds: 600 }, language: 'en' },
      ];
      const course = { id: 'c1', slug: 'test-course', code: 'TST', title: 'Test course', published: true, status: 'active' };
      const unit = { id: 'u1', slug: 'programming', title: 'Programming', code: '101', learning_object_id: 'unit-lo',
        course_id: 'c1', year: 1, semester: 1, position: 1, learning_objects: null };
      const embed = `<script>
        window.commands = [];
        addEventListener('message', event => {
          const data = JSON.parse(event.data);
          if (data.event === 'listening') parent.postMessage(JSON.stringify({ event: 'infoDelivery', info: { currentTime: 83.7 } }), '*');
          if (data.event === 'command') window.commands.push([data.func, data.args]);
        });
      </script>`;
      let embeds = 0;
      await page.route('https://i.ytimg.com/**', route => route.fulfill({ status: 404, body: '' }));
      await page.route('https://www.youtube-nocookie.com/**', route => {
        embeds += 1;
        return route.fulfill({ contentType: 'text/html', body: embed });
      });
      await page.route('**/rest/v1/**', async route => {
        const url = new URL(route.request().url());
        if (url.pathname.endsWith('/rpc/get_public_editorial_playlist_v3')) return route.fulfill({ json: [{
          playlist_id: 'p1', playlist_slug: 'python-basics', playlist_title: 'Python from scratch', language: 'en',
          items: videos.map((video, index) => ({ position: index + 1, video_id: video.id, title: video.title,
            slug: video.slug, activity: null, youtube_id: video.metadata.youtube_video_id, youtube_url: video.source_url })),
          curricular_units: [], verified_metadata_count: 2, companion_guide: null,
        }] });
        if (url.pathname.endsWith('/courses')) {
          const select = url.searchParams.get('select') ?? '';
          if (select.includes('outline:curricular_units') && select.includes('selected:curricular_units')) {
            return route.fulfill({ json: { ...course, outline: [unit], selected: [unit] } });
          }
          return route.fulfill({ json: course });
        }
        if (url.pathname.endsWith('/curricular_units')) {
          return route.fulfill({ json: url.searchParams.get('id') ? unit : [unit] });
        }
        if (url.pathname.endsWith('/learning_objects')) return route.fulfill({
          json: url.searchParams.get('slug') ? { ...videos[0], published: true, status: 'active', tags: [], keywords: [], objectives: [] } : videos,
        });
        if (url.pathname.endsWith('/learning_object_relations')) return route.fulfill({
          json: url.searchParams.get('child_object_id') ? [] : videos.map(child => ({ child })),
        });
        return route.fulfill({ json: [], headers: { 'content-range': '*/0', 'access-control-expose-headers': 'content-range' } });
      });
      const path = surface === 'sequence' ? '/sequences/python-basics' : '/courses/test-course/units/programming';
      const hash = surface === 'sequence' ? '#sequence-progress' : '#unit-resources';
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`${path}?v=v1&t=12${hash}`);
      await page.getByRole('button', { name: 'Study notebook', exact: true }).click();
      const drawer = page.getByRole('dialog', { name: 'Study notebook' });
      await expect(drawer.getByText('Start the video to tie each note to the moment you write it.')).toBeVisible();
      expect(embeds).toBe(0);
      await drawer.getByRole('button', { name: 'Close', exact: true }).click();
      await page.getByRole('button', { name: 'Play video: Variables' }).click();
      await expect(page.locator('iframe[title="Variables"]')).toHaveAttribute('src', /start=12/);
      await page.getByRole('button', { name: 'Study notebook', exact: true }).click();
      await expect(drawer.getByText('01:23', { exact: true })).toBeVisible();
      await drawer.getByLabel('Title or concept').focus();
      await expect(drawer.getByRole('button', { name: 'Remove the 01:23 mark' })).toBeVisible();
      await drawer.getByLabel('Title or concept').fill('Variable scope');
      await drawer.getByLabel('Note', { exact: true }).fill('This note belongs to Variables.');
      await expect(drawer.getByLabel('Title or concept')).toHaveValue('Variable scope');
      await drawer.getByRole('button', { name: 'Save note', exact: true }).click();
      await expect(drawer.getByRole('heading', { name: 'Variable scope' })).toBeVisible();
      await expect(page).toHaveURL(`${path}?v=v1&t=12&notes=open${hash}`);
      await expect(drawer.getByRole('link', { name: 'Sign in for your own notebook' }))
        .toHaveAttribute('href', `/login?next=${encodeURIComponent(`${path}?v=v1&t=12&notes=open${hash}`)}`);
      await page.screenshot({ path: `test-results/notebook-${surface}-${width}.png` });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

      await drawer.getByRole('button', { name: 'Go to 01:23 in the video' }).click();
      const frame = page.frames().find(item => item.url().startsWith('https://www.youtube-nocookie.com/'))!;
      await expect.poll(() => frame.evaluate(() => (window as unknown as { commands: unknown[] }).commands))
        .toEqual([['seekTo', [83, true]], ['playVideo', []]]);
      if (width === 375) await expect(drawer).toBeHidden();
      else await drawer.getByRole('button', { name: 'Close', exact: true }).click();
      await expect(drawer).toBeHidden();
      const lessons = page.getByRole('list', { name: surface === 'sequence' ? 'Lessons in this sequence' : 'Video lessons for this unit' });
      await lessons.getByRole('button', { name: /Functions/ }).click();
      await expect(page).toHaveURL(`${path}?v=v2${hash}`);
      await page.getByRole('button', { name: 'Study notebook', exact: true }).click();
      await expect(drawer.getByRole('heading', { name: 'Variable scope' })).toHaveCount(0);
      await expect(drawer.getByLabel('Title or concept')).toHaveValue('');
      await drawer.getByRole('button', { name: 'Close', exact: true }).click();

      await page.goto(`${path}?v=v1&notes=open`);
      await expect(drawer.getByRole('heading', { name: 'Variable scope' })).toBeVisible();
      await page.goto('/resources/variables?notes=open');
      await expect(drawer.getByRole('heading', { name: 'Variable scope' })).toBeVisible();
      expect(await page.evaluate(() => JSON.parse(localStorage.getItem('facodi-notes:v1:guest') ?? '[]')))
        .toEqual([expect.objectContaining({ resourceId: 'v1', resourceSlug: 'variables', resourceType: 'video', timestamp: 83 })]);
    });
  }
}

test('sequence directory remains usable while summaries time out and recovers automatically', async ({ page }) => {
  const row = {
    playlist_id: 'p1', playlist_slug: 'sequence-one', playlist_title: 'Sequence one',
    playlist_description: 'A real directory entry', language: 'en', unit_codes: [],
    item_count: 3, cover_youtube_id: '',
  };
  let releaseSummary!: () => void;
  const summaryReleased = new Promise<void>(resolve => { releaseSummary = resolve; });
  let attempts = 0;
  await page.route('**/rest/v1/rpc/list_public_editorial_sequence_directory_page_v1', route => route.fulfill({ json: [row] }));
  await page.route('**/rest/v1/rpc/get_public_editorial_sequence_summaries_v1', async route => {
    attempts++;
    if (attempts === 1) {
      await summaryReleased;
      return route.fulfill({ status: 500, json: { code: '57014', message: 'statement timeout' } });
    }
    return route.fulfill({ json: [row] });
  });
  await page.route('**/rest/v1/rpc/get_public_editorial_playlist_v3', route => route.fulfill({ json: [] }));
  await page.route('**/rest/v1/rpc/get_public_sequence_community_completions_v1', route => route.fulfill({ json: null }));

  try {
    await page.goto('/sequences');
    await expect(page.getByRole('link', { name: /Sequence one/ })).toBeVisible();
    await expect(page.getByText('3 lessons')).toHaveCount(0);
  } finally {
    releaseSummary();
  }
  await expect(page.getByText('3 lessons')).toBeVisible();
  await expect(page.getByRole('link', { name: /Sequence one/ })).toBeVisible();
  await expect(page.getByText('statement timeout')).toHaveCount(0);
  expect(attempts).toBe(2);
});

test('study sequence catalogue searches, filters regional languages and paginates through the URL', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-07-01T12:00:00Z') });
  const rows = Array.from({ length: 51 }, (_, index) => ({
    playlist_id: `p${index + 1}`,
    playlist_slug: `sequence-${index + 1}`,
    playlist_title: index === 0 ? 'Análise de dados com Python' : `Study sequence ${index + 1}`,
    playlist_description: index === 0 ? '<p>Estatística exploratória</p>' : '',
    language: index === 12 ? 'en' : 'pt-BR',
    item_count: 3,
    unit_codes: index === 0 ? ['19411021'] : [],
    cover_youtube_id: '',
  }));
  let releaseContinuation!: () => void;
  const continuationReleased = new Promise<void>(resolve => { releaseContinuation = resolve; });
  let continuationRequests = 0;
  let releaseSummaries!: () => void;
  const summariesReleased = new Promise<void>(resolve => { releaseSummaries = resolve; });
  let deferSummaries = false;
  let waitingForSummaries = false;
  await page.route('**/rest/v1/rpc/list_public_editorial_sequence_directory_page_v1', async route => {
    expect(route.request().headers()['content-profile']).toBe('facodi');
    const body = route.request().postDataJSON();
    if (!body.p_after_id) {
      expect(body).toEqual({ p_limit: 50 });
      return route.fulfill({ json: rows.slice(0, 50) });
    }
    expect(body).toEqual({ p_limit: 200, p_after_id: 'p50', p_after_title: 'Study sequence 50' });
    continuationRequests++;
    await continuationReleased;
    return route.fulfill({ json: rows.slice(50) });
  });
  await page.route('**/rest/v1/rpc/get_public_editorial_sequence_summaries_v1', async route => {
    const { p_ids: ids } = route.request().postDataJSON() as { p_ids: string[] };
    expect(ids.length).toBeLessThanOrEqual(12);
    if (deferSummaries) {
      waitingForSummaries = true;
      await summariesReleased;
    }
    return route.fulfill({ json: rows.filter(row => ids.includes(row.playlist_id)) });
  });
  await page.route('**/rest/v1/rpc/get_public_editorial_playlist_v3', route => route.fulfill({
    json: route.request().postDataJSON().p_slug === 'sequence-10'
      ? [{ ...rows[9], verified_metadata_count: 0, items: [], curricular_units: [], companion_guide: null }] : [],
  }));
  await page.route('**/rest/v1/rpc/get_public_sequence_community_completions_v1', route => route.fulfill({ json: null }));

  try {
    await page.goto('/sequences');
    await expect(page.getByRole('heading', { level: 1, name: 'Study sequences' })).toBeVisible();
    await expect(page.getByRole('link', { name: /Análise de dados com Python/ })).toBeVisible();
    await expect.poll(() => continuationRequests).toBe(1);
    await expect(page.getByRole('navigation', { name: 'Pagination' })).toHaveCount(0);
  } finally {
    releaseContinuation();
  }
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page).toHaveURL('/sequences?page=2');
  await expect(page.getByRole('link', { name: /Study sequence 13/ })).toBeVisible();

  await page.getByRole('searchbox', { name: 'Search sequences' }).fill('Study sequence 51');
  await expect(page.getByRole('link', { name: /Study sequence 51/ })).toBeVisible();
  await page.getByRole('searchbox', { name: 'Search sequences' }).fill('analise');
  await expect(page).toHaveURL(/search=analise/);
  await expect(page.getByRole('link', { name: /Análise de dados com Python/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /Study sequence 13/ })).toHaveCount(0);

  await page.getByRole('main').getByRole('combobox').selectOption('pt');
  await expect(page).toHaveURL(/search=analise.*language=pt/);
  await expect(page.getByRole('link', { name: /Análise de dados com Python/ })).toBeVisible();
  await expect(page.getByText('1 result', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Remove filter Language: Português' }).click();
  await expect(page).toHaveURL('/sequences?search=analise');
  await page.getByRole('searchbox', { name: 'Search sequences' }).fill('zzz');
  await expect(page.getByRole('heading', { name: 'No study sequences match your search.' })).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters' }).first().click();
  await expect(page).toHaveURL('/sequences');
  await expect(page.getByRole('navigation', { name: 'Pagination' })).toBeVisible();

  const selected = page.getByRole('link', { name: /Study sequence 10/ });
  await selected.evaluate(element => element.scrollIntoView({ block: 'center', behavior: 'instant' }));
  const offset = await selected.evaluate(element => element.getBoundingClientRect().top);
  await selected.click();
  await expect(page).toHaveURL('/sequences/sequence-10');
  await expect(page.getByRole('heading', { level: 1, name: 'Study sequence 10' })).toBeVisible();
  await page.clock.fastForward('05:01');
  deferSummaries = true;
  try {
    await page.goBack();
    await expect.poll(() => waitingForSummaries).toBe(true);
    await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    await expect(page.locator('[aria-label="Sequence results"]')).not.toBeFocused();
  } finally {
    releaseSummaries();
  }
  await expect(selected).toBeFocused();
  expect(Math.abs(await selected.evaluate(element => element.getBoundingClientRect().top) - offset)).toBeLessThan(3);
});

test('unified resources catalogue searches every type with contextual facets, tag chips and legacy module URLs', async ({ page }) => {
  test.slow();
  const module = {
    id: 'module-1', slug: 'intro-algebra', title: 'Introduction to algebra',
    description: 'An independent study guide with practice activities.',
    language: 'en', object_type: 'module', tags: ['Algebra'], metadata: {}, source_url: null,
  };
  const video = {
    id: 'video-1', slug: 'algebra-video', title: 'Álgebra em vídeo',
    description: 'Short video explanation.', language: 'pt-BR', object_type: 'video',
    tags: ['Algebra', 'Matemática'], metadata: {}, source_url: 'https://www.youtube.com/watch?v=abc',
  };
  const fold = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const calls: Record<string, unknown>[] = [];
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: async (data: ShareData) => sessionStorage.setItem('test:module-share', JSON.stringify(data)),
    });
  });
  await page.route('**/rest/v1/rpc/search_public_resources_v4', async route => {
    expect(route.request().headers()['content-profile']).toBe('facodi');
    const body = route.request().postDataJSON() as Record<string, string | undefined>;
    calls.push(body);
    const scoped = [module, video].filter(item =>
      (!body.p_search || fold(item.title).includes(fold(body.p_search))) &&
      (!body.p_language || item.language === body.p_language || item.language.startsWith(body.p_language + '-')) &&
      (!body.p_tag || item.tags.includes(body.p_tag)));
    const items = scoped.filter(item => !body.p_object_type || item.object_type === body.p_object_type);
    const types = ['module', 'video'].map(value => ({ value, count: scoped.filter(item => item.object_type === value).length }))
      .filter(facet => facet.count);
    await route.fulfill({ json: { total: items.length, items, types } });
  });
  await page.route('**/rest/v1/learning_objects*', route =>
    route.fulfill({ json: new URL(route.request().url()).searchParams.has('slug') ? module : [] }));

  await page.goto('/resources?search=algebra');
  await expect(page.getByRole('link', { name: 'Introduction to algebra', exact: true })).toHaveAttribute('href', '/modules/intro-algebra');
  await expect(page.getByRole('link', { name: 'Álgebra em vídeo', exact: true })).toBeVisible();
  await expect(page.getByText('2 results', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Study module/ })).toContainText('1');

  await page.getByRole('button', { name: 'More filters' }).click();
  await page.getByRole('main').getByRole('combobox', { name: 'Language', exact: true }).selectOption('pt');
  await page.getByRole('button', { name: /More filters/ }).click();
  await expect(page).toHaveURL(/search=algebra&language=pt$/);
  await expect(page.getByRole('link', { name: 'Introduction to algebra', exact: true })).toHaveCount(0);
  await expect(page.getByText('1 result', { exact: true })).toBeVisible();
  // Selecting a card topic narrows the list and shows up as a removable chip.
  await page.getByRole('button', { name: 'Matemática', exact: true }).click();
  await expect(page).toHaveURL(/tag=Matem%C3%A1tica/);
  await expect.poll(() => calls.at(-1)).toMatchObject({ p_search: 'algebra', p_language: 'pt', p_tag: 'Matemática' });
  await page.getByRole('button', { name: 'Remove filter Language: Português' }).click();
  await expect(page).toHaveURL(/search=algebra&tag=Matem%C3%A1tica$/);

  await page.getByRole('searchbox').fill('nothing here');
  await expect(page.getByRole('heading', { name: 'No resources match these filters.' })).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters' }).first().click();
  await expect(page).toHaveURL('/resources');
  await expect(page.getByRole('button', { name: /^All/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('list', { name: 'Active filters' })).toHaveCount(0);

  await page.getByRole('button', { name: /^Study module/ }).click();
  await expect(page).toHaveURL(/\/resources\?type=module$/);
  await expect(page.getByRole('heading', { name: 'Study modules', level: 2 })).toBeVisible();
  await expect(page.getByRole('link', { name: /Álgebra em vídeo/ })).toHaveCount(0);

  await page.goto('/modules?search=Algebra&language=en&page=2');
  await expect(page).toHaveURL(/\/resources\?search=Algebra&language=en&page=2&type=module$/);
  await page.goto('/resources?type=module');
  await page.getByRole('link', { name: /Introduction to algebra/ }).click();
  await expect(page).toHaveURL(/\/modules\/intro-algebra$/);
  await expect(page.getByRole('heading', { name: 'Introduction to algebra', level: 1 })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Study modules' })).toHaveAttribute('href', '/resources?type=module');
  await page.goto('/modules/intro-algebra?utm_source=test#practice');
  for (const width of [375, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(page.getByRole('button', { name: 'Share' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }
  await page.getByRole('button', { name: 'Share' }).click();
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem('test:module-share'))).toBe(JSON.stringify({
    title: 'Introduction to algebra', url: 'https://facodi.com/modules/intro-algebra#practice',
  }));
});

test('a legacy Odoo link opens the public YouTube playlist player', async ({ page }) => {
  const slug = 'external-playlist';
  await page.route('**/rest/v1/rpc/get_public_editorial_playlist_v3', route => route.fulfill({ json: [] }));
  await page.route('**/rest/v1/learning_objects*', route => {
    const url = new URL(route.request().url());
    return url.searchParams.get('slug') === `eq.${slug}`
      ? route.fulfill({ json: [{
        id: 'external-1', slug, object_type: 'playlist', title: 'Public web lessons', metadata: {},
        source_type: 'youtube', source_url: 'https://www.youtube.com/playlist?list=PL1234567890',
        status: 'active', published: true, tags: [], keywords: [], objectives: [],
      }] })
      : route.fulfill({ json: [] });
  });
  await page.route('https://www.youtube-nocookie.com/embed/videoseries?**', route => route.fulfill({
    contentType: 'text/html',
    body: `<script>
      let index = 0;
      function update() {
        parent.postMessage(JSON.stringify({ event: 'infoDelivery', info: { playlistIndex: index, playlist: ['one', 'two'] } }), '*');
      }
      addEventListener('message', event => {
        const message = JSON.parse(event.data);
        if (message.func === 'nextVideo') index++;
        if (message.func === 'previousVideo') index--;
        update();
      });
    </script>`,
  }));
  await page.goto(`/sequences/${slug}?course=web&unit=intro`);
  await expect(page).toHaveURL(`/resources/${slug}?course=web&unit=intro`);
  await expect(page.getByRole('heading', { level: 1, name: 'Public web lessons' })).toBeVisible();
  await expect(page.locator('iframe[src*="youtube-nocookie"]')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Next video', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Play playlist: Public web lessons' }).click();
  await expect(page.getByText('Video 1 of 2')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Previous video' })).toBeDisabled();
  await page.getByRole('button', { name: 'Next video', exact: true }).click();
  await expect(page.getByText('Video 2 of 2')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Next video', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Previous video' }).click();
  await expect(page.getByText('Video 1 of 2')).toBeVisible();

});

for (const fail of [false, true]) {
  test(`course heading remains available while its independent unit outline ${fail ? 'fails' : 'loads'}`, async ({ page }) => {
    const course = { id: 'course-a', slug: 'logic', title: 'Logic course', summary: 'A public course.', published: true, status: 'active', metadata: {}, learning_object_id: 'course-object' };
    const unit = { id: 'unit-a', slug: 'intro', title: 'Introduction to logic', code: 'L1', year: 1, semester: 1, position: 1, metadata: {}, learning_object_id: 'unit-object' };
    const child = { id: 'video-a', slug: 'logic-lesson', title: 'Logic lesson', object_type: 'video', youtube_video_id: 'dQw4w9WgXcQ' };
    const assetsRequests: string[][] = [];
    let releaseUnits!: () => void;
    const unitsReady = new Promise<void>(resolve => { releaseUnits = resolve; });
    await page.route('**/rest/v1/courses*', route => route.fulfill({ json: course }));
    await page.route('**/rest/v1/course_unit_content_coverage*', route => route.fulfill({ json: [] }));
    await page.route('**/rest/v1/curricular_units*', async route => {
      await unitsReady;
      return fail ? route.fulfill({ status: 403, json: { message: 'Unit outline unavailable' } })
        : route.fulfill({ json: [unit] });
    });
    await page.route('**/rest/v1/learning_object_relations*', route => route.fulfill({ json: [] }));
    await page.route('**/rest/v1/rpc/list_course_learning_assets_v2', route => {
      assetsRequests.push(route.request().postDataJSON().p_parent_ids);
      return route.fulfill({ json: [{ ...child, links: [{
        parent_object_id: fail ? course.learning_object_id : unit.learning_object_id,
        position: 1, review_status: 'approved',
      }] }] });
    });
    const materials = page.locator('#course-materials');
    try {
      await page.goto('/courses/logic#course-materials');
      await expect(page.getByRole('heading', { name: course.title, level: 1 })).toBeVisible();
      await expect(page.getByText(unit.title, { exact: true })).toHaveCount(0);
      await expect(page.getByText('No curricular units found.')).toHaveCount(0);
      await expect(materials.getByRole('status')).toBeVisible();
    } finally {
      releaseUnits();
    }
    if (fail) await expect(page.getByText('Unit outline unavailable')).toBeVisible();
    else await expect(page.getByRole('link', { name: `${unit.title} ${unit.code}`, exact: true })).toBeVisible();
    await expect(materials.getByRole('link', { name: /Logic lesson/ })).toBeVisible();
    if (!fail) await expect(page.locator('section[aria-labelledby="course-videos"]').getByRole('link', { name: /Logic lesson/ })).toBeVisible();
    expect(assetsRequests).toEqual([fail ? ['course-object'] : ['course-object', 'unit-object']]);
    await expect(page.getByRole('heading', { name: course.title, level: 1 })).toBeVisible();
  });
}

test('a curricular unit exposes its sequence while supplementary materials are pending', async ({ page }) => {
  const course = { id: 'course-a', slug: 'logic', title: 'Logic', published: true, status: 'active' };
  const unit = { id: 'unit-a', slug: 'intro', title: 'Introduction to logic', code: 'L1', learning_object_id: 'object-a', metadata: {} };
  let releaseMaterials!: () => void;
  const materialsReady = new Promise<void>(resolve => { releaseMaterials = resolve; });
  let materialsRequested = false;
  await page.route('**/rest/v1/courses*', route => route.fulfill({ json: { ...course, outline: [unit], selected: [unit] } }));
  await page.route('**/rest/v1/rpc/list_public_editorial_sequences_v2', route => route.fulfill({ json: [{
    playlist_id: 'playlist-a', playlist_slug: 'logic-series', playlist_title: 'Logic series', item_count: 2, unit_codes: ['L1'],
  }] }));
  await page.route('**/rest/v1/learning_object_relations*', async route => {
    const params = new URL(route.request().url()).searchParams;
    if (params.get('select')?.includes('child:learning_objects') && params.get('child.object_type') === 'in.(playlist,module,external_resource)') {
      materialsRequested = true;
      await materialsReady;
    }
    await route.fulfill({ json: [] });
  });
  const sequenceLink = page.locator('section[aria-labelledby="unit-resources"] a[href^="/sequences/logic-series?"]');
  try {
    await page.goto('/courses/logic/units/intro#unit-resources');
    await expect.poll(() => materialsRequested).toBe(true);
    await expect(page.getByRole('heading', { name: unit.title, level: 1 })).toBeVisible();
    await expect(page.locator('#unit-study-path a[href^="/sequences/logic-series?"]').first()).toBeVisible();
    await expect(sequenceLink).toBeVisible();
  } finally {
    releaseMaterials();
  }
});

for (const [width, theme] of [[320, 'dark'], [1280, 'light']] as const) {
  test(`a curricular unit exposes its school self-review at ${width}px / ${theme}`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
    await seedAuth(page);
    await mockAuth(page);
    const owner = authFixture().user.id;
    const outcome = '79f34f55-04f9-422d-ac8b-cceeb6cba6df';
    const fingerprint = 'a'.repeat(64);
    const course = { id: 'course-a', slug: 'school', code: 'FACODI-ESCOLA-PT', title: 'Escola', published: true, status: 'active' };
    const unit = { id: 'unit-a', slug: 'functions', title: 'Functions', code: 'S1', learning_object_id: 'object-a', metadata: {} };
    const criteria = ['Compare the two functions and confirm the zeros on the graph.', 'Read the slope.', 'Locate the vertex.'];
    let contextReads = 0;
    let saved = false;
    await page.route('**/rest/v1/courses*', route => route.fulfill({ json: { ...course, outline: [unit], selected: [unit] } }));
    await page.route('**/rest/v1/learning_outcomes*', route => route.fulfill({ json: [{
      id: outcome, statement: 'Study linear and quadratic functions.', position: 1,
      metadata: {
        assessment_is_optional: true, official_learning_outcome: false, assessment_reference_title: 'Practice',
        assessment_reference_url: 'https://example.org/practice', assessment_activity_guidance_original: 'Draw two graphs.',
        facodi_formative_review_v1: {
          scope: 'original_editorial_self_review', teacher_validated: false, official_item_solution: false,
          automated_grade: false, criteria: ['Cached A', 'Cached B', 'Cached C'], worked_check: 'Cached example.',
        },
      },
    }] }));
    await page.route('**/rest/v1/rpc/school_outcome_review_context_v1', route => {
      contextReads++;
      return route.fulfill({ json: {
        outcome_id: outcome, content_fingerprint: fingerprint, criteria, guidance: 'Draw two graphs.', worked_check: 'Compare the intercepts.',
        reference_title: 'Source exercise', reference_url: 'https://example.org/current', reference_object_id: outcome, reference_relation_id: owner,
      } });
    });
    await page.route('**/rest/v1/school_outcome_review_checks*', async route => {
      if (route.request().method() === 'POST') {
        expect(route.request().postDataJSON()).toEqual({ outcome_id: outcome, content_fingerprint: fingerprint, criterion_index: 0 });
        saved = true;
        return route.fulfill({ status: 201 });
      }
      expect(route.request().method()).toBe('GET');
      return route.fulfill({ json: saved ? [{ user_id: owner, outcome_id: outcome, content_fingerprint: fingerprint, criterion_index: 0 }] : [] });
    });

    await page.goto('/courses/school/units/functions');
    const summary = page.getByText('How to review your work', { exact: true });
    await expect(summary).toBeVisible();
    expect(contextReads).toBe(0);
    await summary.focus();
    await expect(summary).toHaveCSS('outline-style', 'solid');
    await summary.press('Enter');
    const criterion = page.getByRole('checkbox', { name: criteria[0] });
    await expect(criterion).not.toBeChecked();
    await criterion.focus();
    await criterion.press('Space');
    await expect(criterion).toBeChecked();
    await expect(criterion).toBeFocused();
    expect(contextReads).toBe(1);
    const review = summary.locator('..');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
    const violations = await review.evaluate(async element => {
      const engine = (window as typeof window & { axe: typeof import('axe-core') }).axe;
      const report = await engine.run(element, { runOnly: { type: 'rule', values: ['color-contrast', 'label', 'link-name', 'aria-valid-attr-value'] } });
      return report.violations.map(issue => ({ id: issue.id, targets: issue.nodes.map(node => node.target) }));
    });
    expect(violations).toEqual([]);
    const screenshot = testInfo.outputPath('school-self-review.png');
    await review.screenshot({ path: screenshot });
    await testInfo.attach('school-self-review', { path: screenshot, contentType: 'image/png' });
    await page.reload();
    await expect(summary).toBeVisible();
    expect(contextReads).toBe(1);
    await summary.press('Enter');
    await expect(criterion).toBeChecked();
    expect(contextReads).toBe(2);
  });
}

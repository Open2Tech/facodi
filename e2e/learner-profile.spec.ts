import { expect, test, type Page } from '@playwright/test';
import axe from 'axe-core';

const cors = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, HEAD, POST, PATCH, DELETE, OPTIONS',
  'access-control-allow-headers': '*',
};
const readOnlyRpcs = new Set([
  'list_public_sequences_for_video_v1', 'get_public_course_creator_video_study_v1',
  'get_my_community_progress_v1', 'get_my_course_study_modules_v1', 'list_public_editorial_sequences_v1',
  'list_public_editorial_sequences_v2', 'list_public_resource_topics_v1',
  'list_public_course_catalog_v1', 'get_public_editorial_sequence_summaries_v1',
  'list_my_editorial_sequences_v1', 'get_public_editorial_playlist_v3',
  'get_public_sequence_community_completions_v1',
]);

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('i18nextLng', 'en'));
  // All unrelated catalogue/account side-panel reads are fixtures. This
  // standalone suite never falls back to the catalogue suite's route handler.
  // Strict schema, identity and payload assertions are on learner_profiles below.
  await page.route('**/rest/v1/**', async route => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    if (path === '/rest/v1/rpc/get_public_catalog_counts_v1') {
      expect(await req.headerValue('content-profile')).toBe('facodi');
      return route.fulfill({ json: [{ courses: 0, units: 0, resources: 0, videos: 0 }], headers: cors });
    }
    if (path.includes('/rpc/')) {
      if (!readOnlyRpcs.has(path.split('/').pop() ?? '')) throw new Error(`Unexpected RPC in profile fixture: ${path}`);
    } else if (req.method() !== 'GET' && req.method() !== 'HEAD') {
      throw new Error(`Unexpected non-profile write: ${req.method()} ${path}`);
    }
    return route.fulfill({ json: [], headers: { ...cors, 'content-range': '0-0/0', 'access-control-expose-headers': 'content-range' } });
  });
});

function authFixture(role?: string) {
  const now = Math.floor(Date.now() / 1000);
  const user = { id: '11111111-1111-4111-8111-111111111111', email: 'learner@example.test', aud: 'authenticated', role: 'authenticated', created_at: '2026-01-01T00:00:00Z', app_metadata: role ? { role } : {}, user_metadata: { full_name: 'Test Learner' }, identities: [] };
  const payload = { sub: user.id, aud: 'authenticated', role: 'authenticated', exp: now + 3600, iat: now, app_metadata: user.app_metadata };
  const token = `${Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url')}.${Buffer.from(JSON.stringify(payload)).toString('base64url')}.test-signature`;
  return { access_token: token, refresh_token: 'test-refresh-token', token_type: 'bearer', expires_in: 3600, expires_at: now + 3600, user };
}

async function mockAuth(page: Page, role?: string) {
  const session = authFixture(role);
  await page.route('**/auth/v1/**', async route => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    const url = new URL(route.request().url());
    if (url.pathname.endsWith('/signup')) return route.fulfill({ json: { user: session.user, session: null } });
    if (url.pathname.endsWith('/recover') || url.pathname.endsWith('/logout')) return route.fulfill({ json: {} });
    if (url.pathname.endsWith('/user')) return route.fulfill({ json: session.user, headers: cors });
    if (url.pathname.endsWith('/token')) return route.fulfill({ json: session, headers: cors });
    throw new Error(`Unexpected Auth request ${url.pathname}`);
  });
}

for (const width of [375, 1280]) {
  test(`personal dashboard keeps shortcuts and account details responsive at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.route('**/rest/v1/rpc/**', async route => {
      if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
      if (new URL(route.request().url()).pathname.endsWith('/get_public_catalog_counts_v1')) return route.fallback();
      return route.fulfill({ json: [], headers: cors });
    });
    await mockAuth(page);
    await page.goto('/login');
    await page.getByLabel('Email', { exact: true }).fill('learner@example.test');
    await page.getByLabel('Password', { exact: true }).fill('test-password-123');
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(page).toHaveURL('/my');

    const metadata = page.locator('main dl');
    if (width < 640) await expect(metadata).toBeHidden();
    else await expect(metadata).toBeVisible();

    const shortcuts = page.locator('section[aria-labelledby="dashboard-shortcuts"]');
    await expect(shortcuts).toBeVisible();
    await expect(shortcuts.getByRole('link')).toHaveCount(3);
    const columns = await shortcuts.locator('ul').evaluate(element =>
      getComputedStyle(element).gridTemplateColumns.trim().split(/\s+/).length,
    );
    expect(columns).toBe(width < 640 ? 1 : 2);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
}

// All account and profile responses are intercepted fixtures, never real users.
for (const width of [320, 1440]) {
  for (const theme of ['light', 'dark']) {
    test(`personal install note stays within the viewport at ${width}px / ${theme}`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width, height: 900 });
      await page.addInitScript(value => sessionStorage.setItem('facodi-theme', value), theme);
      await mockAuth(page);
      await page.goto('/login');
      await page.getByLabel('Email', { exact: true }).fill('learner@example.test');
      await page.getByLabel('Password', { exact: true }).fill('test-password-123');
      await page.getByRole('button', { name: 'Sign in', exact: true }).click();
      await expect(page).toHaveURL('/my');
      const offerInstall = () => page.evaluate(() => {
        window.dispatchEvent(Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
          prompt: async () => { document.documentElement.dataset.installPromptCalled = 'true'; },
          userChoice: Promise.resolve({ outcome: 'accepted' }),
        }));
      });
      await offerInstall();
      const note = page.locator('section[aria-labelledby="install-app-title"]');
      await expect(note).toBeVisible();
      await note.scrollIntoViewIfNeeded();
      await note.screenshot({ path: testInfo.outputPath('install-note.png') });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      const install = note.getByRole('button', { name: 'Install FACODI' });
      const size = await install.boundingBox();
      expect(size?.height).toBeGreaterThanOrEqual(44);
      const content = await note.locator('h2').locator('..').boundingBox();
      expect(size && content && size.x + size.width <= content.x + content.width + 1).toBe(true);
      if (width === 1440 && theme === 'dark') {
        await install.click();
        await expect(note).toBeHidden();
        expect(await page.evaluate(() => document.documentElement.dataset.installPromptCalled)).toBe('true');
        await offerInstall();
        await expect(note).toBeVisible();
      }
      const dismiss = note.getByRole('button', { name: 'Dismiss the install suggestion' });
      await dismiss.click();
      await expect(note).toBeHidden();
      expect(await page.evaluate(() => sessionStorage.getItem('facodi-install-hint'))).toBe('dismissed');
      expect(await page.evaluate(() => localStorage.getItem('facodi-install-hint'))).toBeNull();
      await page.reload();
      await expect(page.locator('main h1')).toBeVisible();
      await offerInstall();
      await expect(note).toBeHidden();
    });
  }
}

test('iOS install guidance remains available in the menu after dismissing the personal note', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 900 });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'userAgent', { get: () => 'iPhone' });
    sessionStorage.setItem('facodi-theme', 'dark');
  });
  await mockAuth(page);
  await page.goto('/login');
  await page.getByLabel('Email', { exact: true }).fill('learner@example.test');
  await page.getByLabel('Password', { exact: true }).fill('test-password-123');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL('/my');
  const note = page.locator('section[aria-labelledby="install-app-title"]');
  const action = note.getByRole('button', { name: 'Install FACODI' });
  await expect(action).toHaveAttribute('aria-expanded', 'false');
  await action.click();
  await expect(action).toHaveAttribute('aria-expanded', 'true');
  await expect(note.getByRole('listitem')).toHaveCount(2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await note.getByRole('button', { name: 'Dismiss the install suggestion' }).click();
  await expect(note).toBeHidden();
  await page.getByRole('button', { name: 'Open menu' }).click();
  const menu = page.getByRole('dialog');
  const menuAction = menu.getByRole('button', { name: 'Install FACODI' });
  await menuAction.click();
  await expect(menuAction).toHaveAttribute('aria-expanded', 'true');
  await expect(menu.getByRole('list')).toBeVisible();
});

// All account and profile responses are intercepted fixtures, never real users.
for (const width of [320, 390, 768, 1024, 1440]) {
  for (const theme of ['light', 'dark'] as const) {
    test(`learning resume keeps its next lesson and action at ${width}px / ${theme}`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
      await page.route('**/rest/v1/rpc/**', async route => {
        if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
        const path = new URL(route.request().url()).pathname;
        if (path.endsWith('/get_public_catalog_counts_v1')) return route.fallback();
        if (path.endsWith('/list_my_editorial_sequences_v1')) return route.fulfill({
          json: [{ total: 1, items: [{ slug: 'resume-example', title: 'A sequence with a deliberately long learning objective',
            total: 2, started: 1, completed: 1, updatedAt: '2026-01-01T00:00:00Z' }] }], headers: cors,
        });
        if (path.endsWith('/get_public_editorial_playlist_v3')) return route.fulfill({
          json: [{
            playlist_id: 'resume-playlist', playlist_slug: 'resume-example',
            playlist_title: 'A sequence with a deliberately long learning objective',
            language: 'en', verified_metadata_count: 2, curricular_units: [], companion_guide: null,
            items: [
              { position: 1, video_id: 'completed-video', youtube_id: null, title: 'Completed lesson', slug: null, activity: null },
              { position: 2, video_id: 'next-video', youtube_id: null, title: 'Next learning activity', slug: null, activity: null },
            ],
          }], headers: cors,
        });
        return route.fulfill({ json: [], headers: cors });
      });
      await page.route('**/rest/v1/editorial_playlist_progress*', route => route.fulfill({
        json: [{ video_id: 'completed-video', completed_at: '2026-01-01T00:00:00Z',
          last_position_seconds: 0, updated_at: '2026-01-01T00:00:00Z' }], headers: cors,
      }));
      await mockAuth(page);
      await page.goto('/login');
      await page.getByLabel('Email', { exact: true }).fill('learner@example.test');
      await page.getByLabel('Password', { exact: true }).fill('test-password-123');
      await page.getByRole('button', { name: 'Sign in', exact: true }).click();
      await expect(page).toHaveURL('/my');
      await expect(page.locator('html')).toHaveClass(new RegExp(theme));
      const resume = page.locator('section[aria-labelledby="continue-learning"]');
      await expect(resume.getByText('Next lesson: Next learning activity')).toBeVisible();
      const action = resume.getByRole('link', { name: 'Keep studying' });
      await expect(action).toHaveAttribute('href', '/sequences/resume-example');
      await action.focus();
      await page.keyboard.press('Tab');
      await page.keyboard.press('Shift+Tab');
      await expect(action).toBeFocused();
      await expect(action).toHaveCSS('outline-offset', '2px');
      await page.evaluate(() => document.fonts.ready);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      const bar = resume.getByRole('progressbar');
      await expect(bar).toHaveAttribute('aria-valuenow', '1');
      await expect(bar).toHaveAttribute('aria-valuemax', '2');
      await expect(resume).toHaveCSS('margin-top', '32px');
      const columns = await resume.evaluate(element => getComputedStyle(element).gridTemplateColumns.split(/\s+/).length);
      expect(columns).toBe(width < 768 ? 1 : 2);
      const personalCapture = testInfo.outputPath('resume-personal.png');
      await resume.screenshot({ path: personalCapture });
      await testInfo.attach('resume-personal', { path: personalCapture, contentType: 'image/png' });
      if ((width === 320 && theme === 'dark') || (width === 1440 && theme === 'light')) {
        await page.addScriptTag({ content: axe.source });
        const violations = await page.evaluate(async () => {
          const engine = (window as typeof window & { axe: typeof axe }).axe;
          return (await engine.run('section[aria-labelledby="continue-learning"]', {
            runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] },
          })).violations.map(({ id, nodes }) => ({ id, targets: nodes.map(node => node.target) }));
        });
        expect(violations).toEqual([]);
      }
      await action.press('Enter');
      await expect(page).toHaveURL('/sequences/resume-example');
      await expect(page.getByRole('heading', { level: 1, name: 'A sequence with a deliberately long learning objective' })).toBeVisible();
    });
  }
}

// All account and profile responses are intercepted fixtures, never real users.
for (const width of [375, 1280]) {
  test(`paused learning profile preserves campus access and optional rights at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await mockAuth(page);
    const session = authFixture();
    const initial = {
      user_id: session.user.id, learning_context: 'professional', primary_goal: 'digital_skills', institution_type: 'company',
      impact_opt_in: true, impact_notice_version: 'facodi-impact-v1', adult_attested: true,
      age_band: '25_44', region_group: 'faro', education_level: 'secondary', employment_status: 'employed',
      digital_confidence: 3, updated_at: '2026-01-01T00:00:00Z',
    };
    type Fixture = Omit<typeof initial, 'impact_notice_version' | 'age_band' | 'region_group' | 'education_level' | 'employment_status' | 'digital_confidence'> & {
      impact_notice_version: string | null; age_band: string | null; region_group: string | null;
      education_level: string | null; employment_status: string | null; digital_confidence: number | null;
    };
    let row: Fixture | null = { ...initial };
    const mutations: string[] = [];
    await page.route('**/rest/v1/learner_profiles*', async route => {
      const req = route.request();
      if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
      const schema = await req.headerValue(req.method() === 'GET' ? 'accept-profile' : 'content-profile');
      expect(schema, 'schema for ' + req.method() + ' learner_profiles').toBe('facodi');
      expect(new URL(req.url()).searchParams.get('user_id')).toBe('eq.' + session.user.id);
      if (req.method() === 'GET') return route.fulfill({ json: row ? [row] : [], headers: cors });
      mutations.push(req.method());
      if (req.method() === 'PATCH' && row) {
        expect(req.postDataJSON()).toEqual({ impact_opt_in: false });
        row = { ...row, impact_opt_in: false, adult_attested: false, impact_notice_version: null, age_band: null, region_group: null, education_level: null, employment_status: null, digital_confidence: null };
        return route.fulfill({ json: row, headers: cors });
      }
      if (req.method() === 'DELETE') {
        row = null;
        return route.fulfill({ status: 204, headers: cors });
      }
      throw new Error('Unexpected profile collection request');
    });
    await page.goto('/profile#learning');
    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
    await page.getByLabel('Email', { exact: true }).fill(session.user.email);
    await page.getByLabel('Password', { exact: true }).fill('test-password-123');
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(page).toHaveURL('/my/profile#learning');
    const section = page.getByRole('region', { name: 'My learning profile' });
    await expect(section.getByText(/The learning profile is temporarily being prepared/)).toBeVisible();
    await expect(section.getByLabel('What is your main goal?')).toBeDisabled();
    await expect(section.getByRole('button', { name: 'Save', exact: true })).toHaveCount(0);
    await section.getByRole('button', { name: 'Withdraw from impact measurement' }).click();
    await expect(section.getByText('Participation withdrawn. Impact-only fields have been deleted.')).toBeVisible();
    await expect(section.getByRole('button', { name: 'Withdraw from impact measurement' })).toHaveCount(0);
    await expect(section.getByLabel('What is your main goal?')).toHaveValue('digital_skills');
    await section.getByRole('button', { name: 'Delete learning profile' }).click();
    const confirmation = section.getByRole('group', { name: /Delete only the answers/ });
    await confirmation.getByRole('button', { name: 'Cancel' }).click();
    await expect(confirmation).toHaveCount(0);
    expect(mutations).toEqual(['PATCH']);
    await section.getByRole('button', { name: 'Delete learning profile' }).click();
    await confirmation.getByRole('button', { name: 'Delete learning profile' }).click();
    await expect(section.getByText('Learning profile deleted.')).toBeVisible();
    await expect(section.getByRole('combobox')).toHaveCount(0);
    expect(mutations).toEqual(['PATCH', 'DELETE']);
    await page.reload();
    await expect(section.getByText(/The learning profile is temporarily being prepared/)).toBeVisible();
    await expect(section.getByRole('combobox')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.goto('/courses');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('complementary', { name: 'Let’s get to know you better' })).toHaveCount(0);
    expect(mutations).toEqual(['PATCH', 'DELETE']);
  });
}

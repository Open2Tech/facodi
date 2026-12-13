import { expect, test, type Page } from '@playwright/test';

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

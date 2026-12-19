import { expect, test, type Page } from '@playwright/test';

const cors = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, HEAD, POST, OPTIONS',
  'access-control-allow-headers': '*',
  'access-control-expose-headers': 'content-range',
  'content-range': '0-0/0',
};
const course = { course_slug: 'fixture-course', course_title: 'Fixture course — editorial coverage', institution: 'Fixture institution', degree_type: 'Test' };
const coverage = {
  contract: 'kf_educational_coverage.v1', generated_at: '2026-12-01T12:00:00Z',
  courses: [course], inventory: [],
  units: [
    { ...course, unit_id: '11111111-1111-4111-8111-111111111112', unit_slug: 'fixture-unit', unit_title: 'Fixture curricular unit', unit_code: 'FIXTURE-UNIT-WITH-A-LONG-CODE-2026', language: 'en', materials: 1, av: 1, editorial: 0, structured: 0, outcomes: 0, modality_specific: false, measured: true, video_count: 1 },
  ],
};
const emailTemplate = {
  template_key: 'fixture_confirmation', locale: 'pt-PT', subject: 'Fixture email preview',
  body_html: '<!doctype html><html><body><p>Fixture only — no delivery</p></body></html>',
  site_origin: 'https://www.facodi.com', review_status: 'draft', delivery_enabled: false, version: 1,
};
const publicRpcs = new Set([
  'list_public_sequences_for_video_v1', 'get_public_course_creator_video_study_v1',
  'get_my_community_progress_v1', 'get_my_course_study_modules_v1',
  'list_public_editorial_sequences_v1', 'list_public_editorial_sequences_v2', 'list_public_resource_topics_v1',
]);

async function fixture(page: Page, role: 'user' | 'editor' | 'admin', width: number, theme: 'light' | 'dark') {
  await page.setViewportSize({ width, height: 900 });
  await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
  await page.addInitScript(({ theme }) => {
    sessionStorage.setItem('i18nextLng', 'en');
    sessionStorage.setItem('facodi-theme', theme);
  }, { theme });
  const now = Math.floor(Date.now() / 1000);
  // user_metadata deliberately claims admin; only app_metadata determines access.
  const user = { id: '11111111-1111-4111-8111-111111111111', email: 'fixture@example.test', aud: 'authenticated', role: 'authenticated', created_at: '2026-01-01T00:00:00Z', app_metadata: { role }, user_metadata: { full_name: 'Fixture learner', role: 'admin' }, identities: [] };
  const payload = { sub: user.id, aud: 'authenticated', role: 'authenticated', exp: now + 3600, iat: now, app_metadata: user.app_metadata };
  const token = `${Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url')}.${Buffer.from(JSON.stringify(payload)).toString('base64url')}.fixture-signature`;
  const session = { access_token: token, refresh_token: 'fixture-refresh', token_type: 'bearer', expires_in: 3600, expires_at: now + 3600, user };
  const reads: string[] = [];
  const unexpected: string[] = [];
  await page.route('**/auth/v1/**', async route => {
    const req = route.request();
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    const path = new URL(req.url()).pathname;
    if (path.endsWith('/token')) return route.fulfill({ json: session, headers: cors });
    if (path.endsWith('/user')) return route.fulfill({ json: user, headers: cors });
    unexpected.push(req.method() + ' ' + path);
    return route.fulfill({ status: 403, json: { message: 'Unexpected fixture Auth request' }, headers: cors });
  });
  await page.route('**/rest/v1/**', async route => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    reads.push(path);
    if (path.endsWith('/rpc/kf_educational_coverage_summary_v1') && role !== 'user') {
      expect(await req.headerValue('content-profile')).toBe('facodi');
      return route.fulfill({ json: coverage, headers: cors });
    }
    if (path.endsWith('/rpc/kf_refresh_curricular_depth_snapshot_v1') && role !== 'user') {
      return route.fulfill({ json: coverage.generated_at, headers: cors });
    }
    if (path.endsWith('/rpc/get_admin_content_overview_v1') && role === 'admin') {
      expect(await req.headerValue('content-profile')).toBe('facodi');
      return route.fulfill({ json: ['courses', 'curricular_units', 'learning_objects'].map(kind => ({
        kind, total: 0, draft: 0, active: 0, published_state: 0, archived: 0, published: 0,
      })), headers: cors });
    }
    if (path.endsWith('/rpc/get_editorial_object_type_facets_v1') && role !== 'user') {
      expect(await req.headerValue('content-profile')).toBe('facodi');
      return route.fulfill({ json: [], headers: cors });
    }
    if (path.endsWith('/rpc/get_editorial_status_counts_v1') && role !== 'user') {
      expect(await req.headerValue('content-profile')).toBe('facodi');
      return route.fulfill({ json: [{ draft: 0, active: 0, published: 0, archived: 0 }], headers: cors });
    }
    if (path.endsWith('/rpc/get_public_catalog_counts_v1')) return route.fulfill({ json: [{ courses: 0, units: 0, resources: 0, videos: 0 }], headers: cors });
    if (path.includes('/rpc/') && publicRpcs.has(path.split('/').pop() ?? '')) return route.fulfill({ json: [], headers: cors });
    if (req.method() === 'GET' || req.method() === 'HEAD') {
      if (path.endsWith('/email_template_catalog') && role !== 'user') return route.fulfill({ json: [emailTemplate], headers: cors });
      return req.method() === 'HEAD' ? route.fulfill({ status: 200, headers: cors }) : route.fulfill({ json: [], headers: cors });
    }
    unexpected.push(req.method() + ' ' + path);
    return route.fulfill({ status: 403, json: { message: 'Unexpected fixture write or RPC' }, headers: cors });
  });
  return { reads, unexpected };
}

async function signIn(page: Page, path: string) {
  await page.goto(path);
  await expect(page.getByRole('heading', { name: 'Sign in', exact: true })).toBeVisible();
  await page.getByLabel('Email', { exact: true }).fill('fixture@example.test');
  await page.getByLabel('Password', { exact: true }).fill('fixture-password-123');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(path);
}

async function assertReflow(page: Page, theme: string) {
  await expect(page.locator('html')).toHaveClass(new RegExp(theme));
  await page.evaluate(() => document.fonts.ready);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
}

for (const [width, theme] of [[320, 'dark'], [1280, 'light']] as const) {
  test(`editor management routes at ${width}px / ${theme}`, async ({ page }, testInfo) => {
    const { unexpected } = await fixture(page, 'editor', width, theme);
    await signIn(page, '/editor');
    await expect(page.getByRole('heading', { name: 'Give knowledge a structure.' })).toBeVisible();
    await expect(page.getByRole('tab').first()).toBeVisible();
    await assertReflow(page, theme);
    await page.goto('/dashboard?view=coverage');
    await expect(page.getByRole('heading', { name: 'Educational coverage', exact: true })).toBeVisible();
    const matrix = page.locator('#coverage-courses').locator('..').getByRole('region', { name: 'Course matrix' });
    await expect(matrix.getByRole('table')).toBeVisible();
    await matrix.focus();
    await expect(matrix).toBeFocused();
    await expect(matrix).toHaveAttribute('tabindex', '0');
    await expect(page.getByText('FIXTURE-UNIT-WITH-A-LONG-CODE-2026', { exact: false })).toBeVisible();
    await assertReflow(page, theme);
    const screenshot = testInfo.outputPath('coverage.png');
    await page.screenshot({ path: screenshot, fullPage: true });
    await testInfo.attach('coverage', { path: screenshot, contentType: 'image/png' });
    await page.goto('/editor/email-templates');
    await expect(page.getByRole('heading', { name: 'FACODI emails, kept separate.' })).toBeVisible();
    const preview = page.locator('iframe[title="Preview: Fixture email preview"]');
    await expect(preview).toHaveAttribute('sandbox', '');
    await expect(preview).toHaveAttribute('referrerpolicy', 'no-referrer');
    await expect(page.getByText('No sending', { exact: true })).toBeVisible();
    await assertReflow(page, theme);
    await page.goto('/admin');
    await expect(page.getByRole('heading', { name: 'You do not have permission to access this area.' })).toBeVisible();
    expect(unexpected).toEqual([]);
  });
}

test('ordinary learner cannot mount editorial or admin routes despite user metadata', async ({ page }) => {
  const { reads, unexpected } = await fixture(page, 'user', 375, 'light');
  await signIn(page, '/editor/email-templates');
  const denied = page.getByRole('heading', { name: 'You do not have permission to access this area.' });
  await expect(denied).toBeVisible();
  await page.goto('/admin');
  await expect(denied).toBeVisible();
  expect(reads.some(path => path.endsWith('/email_template_catalog') || path.includes('/rpc/kf_') || path.endsWith('/rpc/get_admin_content_overview_v1'))).toBe(false);
  expect(unexpected).toEqual([]);
});

test('administrator can open the labelled counts table and editorial routes', async ({ page }) => {
  const { reads, unexpected } = await fixture(page, 'admin', 375, 'light');
  await signIn(page, '/admin');
  await expect(page.getByRole('heading', { name: 'The catalogue, in perspective.' })).toBeVisible();
  const region = page.getByRole('region', { name: 'Detailed counts' });
  await expect(region.getByRole('table')).toBeVisible();
  expect(reads.filter(path => path.endsWith('/rpc/get_admin_content_overview_v1'))).toHaveLength(1);
  await region.focus();
  await expect(region).toBeFocused();
  await assertReflow(page, 'light');
  await page.goto('/editor');
  await expect(page.getByRole('heading', { name: 'Give knowledge a structure.' })).toBeVisible();
  await assertReflow(page, 'light');
  expect(unexpected).toEqual([]);
});


// Synthetic browser-only release, with every REST/Auth request intercepted.
for (const width of [320, 1280]) {
  test(`cultural editorial decision at ${width}px`, async ({ page }) => {
    const { unexpected } = await fixture(page, 'editor', width, 'light');
    const stamp = '2026-01-01T00:00:00.123456Z';
    const id = '10000000-0000-4000-8000-000000000001';
    const row = {
      id, title: 'Synthetic cultural film', created_by: null, updated_at: stamp, published: false, status: 'draft',
      source_id: 'TEST_ONLY01', source_url: 'https://www.youtube.com/watch?v=TEST_ONLY01',
      metadata: { culture: { version: 1, batch: 'culture-pilot-v1', theme: 'cinema' } },
      youtube_videos: [{ youtube_video_id: 'TEST_ONLY01', canonical_url: 'https://www.youtube.com/watch?v=TEST_ONLY01', status: 'pending', updated_at: stamp,
        channel_title: 'Synthetic producer', metadata: { metadata_verified_from_youtube_oembed: true, source_evidence: { method: 'youtube_oembed', status: 200, title: 'Synthetic work', author: 'Synthetic producer' } } }],
      external_sources: [{ updated_at: stamp, metadata: { origin: 'tube-o2', culture_batch: 'culture-pilot-v1', youtube_id: 'TEST_ONLY01',
        provider_observation: { method: 'youtube_oembed', outcome: 'metadata_found', http_status: 200, observed_title: 'Synthetic work', observed_author: 'Synthetic producer' },
        rights_observation: { scope: 'publisher_project_license', license: 'TEST ONLY', attribution: 'Synthetic producer', source_url: 'https://example.invalid/licence' } } }],
    };
    let calls = 0;
    let published = false;
    await page.route('**/rest/v1/learning_objects*', async route => {
      const req = route.request();
      if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
      if (req.method() !== 'GET' || !new URL(req.url()).searchParams.get('select')?.includes('external_sources(')) return route.fallback();
      expect(await req.headerValue('accept-profile')).toBe('facodi');
      const current = published ? { ...row, published: true, status: 'active', youtube_videos: row.youtube_videos.map(video => ({ ...video, status: 'published' })) } : row;
      return route.fulfill({ json: [current], headers: { ...cors, 'content-range': '0-0/1' } });
    });
    await page.route('**/rest/v1/rpc/release_reviewed_cultural_video_v1', async route => {
      const req = route.request();
      if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
      expect(req.method()).toBe('POST');
      expect(await req.headerValue('content-profile')).toBe('facodi');
      expect(req.postDataJSON()).toEqual({
        p_object: id, p_expected_object_updated_at: stamp, p_expected_video_updated_at: stamp,
        p_expected_source_updated_at: stamp, p_note: 'Synthetic independent editorial decision.',
        p_review: { identity_confirmed: true, publisher_rights_confirmed: true, audience_checked: true, framing_checked: true, original_source_access_checked: true, independent_review_attested: true },
      });
      calls++;
      published = true;
      return route.fulfill({ json: '10000000-0000-4000-8000-000000000002', headers: cors });
    });
    await signIn(page, '/editor/culture');
    await page.getByRole('button', { name: 'Editorial decision', exact: true }).click();
    const form = page.getByRole('form');
    const submit = form.getByRole('button', { name: 'Publish reviewed reference' });
    await expect(submit).toBeDisabled();
    const checks = form.getByRole('checkbox');
    await expect(checks).toHaveCount(6);
    for (const check of await checks.all()) {
      await expect(check).not.toBeChecked();
      await check.click();
    }
    await expect(submit).toBeDisabled();
    await form.getByRole('textbox').fill('Synthetic independent editorial decision.');
    await expect(submit).toBeEnabled();
    await assertReflow(page, 'light');
    await submit.click();
    await expect(page.getByText('The publication operation has completed. Synthetic cultural film')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Editorial decision', exact: true })).toHaveCount(0);
    expect(calls).toBe(1);
    expect(unexpected).toEqual([]);
  });
}

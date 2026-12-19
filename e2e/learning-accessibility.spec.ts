import { expect, test } from '@playwright/test';
import axe from 'axe-core';

const widths = [320, 375, 768, 1280];
const themes = ['light', 'dark'] as const;

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem('i18nextLng', 'en'));
  // Offline fixtures only; no real learner data or backend writes.
  await page.route('**/rest/v1/**', route => route.fulfill({
    json: [], headers: { 'content-range': '0-0/0', 'access-control-expose-headers': 'content-range' },
  }));
});

for (const width of widths) {
  for (const theme of themes) {
    test(`learning laboratory keyboard, reflow and contrast at ${width}px / ${theme}`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
      await page.goto('/labs?model=derivative');
      const experiment = page.getByRole('region', { name: 'Experiment area' });
      const step = experiment.getByRole('slider', { name: 'Step h' });
      await expect(step).toBeVisible();
      await expect(page.locator('html')).toHaveClass(new RegExp(theme));
      await page.evaluate(() => document.fonts.ready);
      await step.focus();
      await expect(step).toBeFocused();
      await step.press('Home');
      await expect(step).toHaveValue('0.05');
      await expect(experiment.getByText('Approximation: 2.05', { exact: true })).toBeVisible();
      const bounds = await page.evaluate(() => ({ document: document.documentElement.scrollWidth, viewport: window.innerWidth }));
      expect(bounds.document, 'Page must not require horizontal scrolling').toBeLessThanOrEqual(bounds.viewport);
      await page.addScriptTag({ content: axe.source });
      const results = await page.evaluate(async () => {
        const engine = (window as unknown as { axe: typeof axe }).axe;
        const result = await engine.run(document, { runOnly: { type: 'rule', values: ['color-contrast', 'button-name', 'link-name', 'label', 'aria-valid-attr-value', 'aria-required-attr'] } });
        return { violations: result.violations.map(({ id, impact, nodes }) => ({ id, impact, targets: nodes.map(node => node.target) })), incomplete: result.incomplete.map(({ id, nodes }) => ({ id, targets: nodes.map(node => node.target) })) };
      });
      await testInfo.attach('accessibility-report', { body: JSON.stringify(results, null, 2), contentType: 'application/json' });
      expect(results.violations, 'Selected automated axe rules').toEqual([]);
    });
  }

  test(`sequence related unit identifiers reflow at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const courseCode = 'IFES-CAR-ADM-INT-2026';
    const unitCode = 'IFESCAR-ADM26-2-MATEMATICA-FINANCEIRA';
    await page.route('https://i.ytimg.com/**', route => route.fulfill({ status: 404, body: '' }));
    await page.route('**/rest/v1/rpc/get_public_editorial_playlist_v3', route => route.fulfill({ json: [{
      playlist_id: 'p1', playlist_slug: 'finance-math', playlist_title: 'Financial mathematics', language: 'en',
      verified_metadata_count: 1, companion_guide: null,
      items: [{ position: 1, video_id: 'v1', youtube_id: 'abcdefghij1', title: 'Simple interest', slug: null, activity: null }],
      curricular_units: [{
        unit_code: unitCode, unit_slug: 'financial-mathematics', unit_title: 'Financial mathematics unit',
        course_code: courseCode, course_slug: 'ifes-administration',
      }],
    }] }));
    await page.goto('/sequences/finance-math');
    const unit = page.getByRole('link', { name: /Financial mathematics unit/ });
    await expect(unit).toHaveAttribute('href', '/courses/ifes-administration/units/financial-mathematics');
    const identifiers = unit.getByText(`${courseCode} · ${unitCode}`, { exact: true });
    await expect(identifiers).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const bounds = await page.evaluate(() => ({ document: document.documentElement.scrollWidth, viewport: window.innerWidth }));
    expect(bounds.document, 'Related UC codes must not cause horizontal page scrolling').toBeLessThanOrEqual(bounds.viewport);
    const text = await identifiers.evaluate(element => ({ content: element.scrollWidth, available: element.clientWidth }));
    expect(text.content, 'Identifiers must wrap rather than be clipped').toBeLessThanOrEqual(text.available);
    const screenshot = testInfo.outputPath('sequence-unit-reflow.png');
    await page.screenshot({ path: screenshot, fullPage: true });
    await testInfo.attach('sequence-unit-reflow', { path: screenshot, contentType: 'image/png' });
  });
}

import { expect, test, type Page } from '@playwright/test';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const locales = {
  pt: require('../src/i18n/locales/pt.json'),
  en: require('../src/i18n/locales/en.json'),
  es: require('../src/i18n/locales/es.json'),
  fr: require('../src/i18n/locales/fr.json'),
} as const;
// Pairwise coverage: all supported locales, both themes, all four viewport
// widths; every locale is checked once at phone width and once at a larger width.
const cases = [
  ['pt', 320, 'light'], ['pt', 768, 'dark'],
  ['en', 375, 'dark'], ['en', 1280, 'light'],
  ['es', 320, 'dark'], ['es', 1280, 'light'],
  ['fr', 375, 'light'], ['fr', 768, 'dark'],
] as const;

async function assertReflow(page: Page, label: string) {
  await page.evaluate(() => document.fonts.ready);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
    { message: label + ' must not require horizontal scrolling' }).toBeLessThanOrEqual(0);
}

for (const [locale, width, theme] of cases) {
  test(`public interface reflow: ${locale} / ${width}px / ${theme}`, async ({ page }, testInfo) => {
    const copy = locales[locale];
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
    await page.addInitScript(({ locale, theme }) => {
      sessionStorage.setItem('i18nextLng', locale);
      sessionStorage.setItem('facodi-theme', theme);
    }, { locale, theme });
    // This suite is deliberately offline: even a mistaken mutation is
    // intercepted, never sent to real catalogue or learner storage.
    await page.route('**/rest/v1/**', route => route.fulfill({
      json: new URL(route.request().url()).pathname.endsWith('/get_public_catalog_counts_v1')
        ? [{ courses: 0, units: 0, resources: 0, videos: 0 }] : [],
      headers: { 'content-range': '0-0/0', 'access-control-expose-headers': 'content-range' },
    }));
    await page.route('**/auth/v1/**', route => route.fulfill({ status: 401, json: { message: 'Offline fixture' } }));
    const pages = [
      ['/', copy.home.title.replace(/<\/?mark>/g, '')],
      ['/about', copy.about.title],
      ['/how-it-works', copy.learningGuide.pageTitle],
      ['/community', copy.projectCommunity.title],
      ['/login', copy.auth.login],
    ] as const;
    for (const [route, heading] of pages) {
      await page.goto(route);
      await expect(page.getByRole('heading', { level: 1, name: heading, exact: true })).toBeVisible();
      await expect(page.locator('html')).toHaveClass(new RegExp(theme));
      await assertReflow(page, route);
      if (route !== '/') continue;
      const explore = page.locator('#hero-tab-explore');
      const suggest = page.locator('#hero-tab-suggest');
      const explorePanel = page.locator('#hero-panel-explore');
      const suggestPanel = page.locator('#hero-panel-suggest');
      await expect(explorePanel).toBeVisible();
      await expect(suggestPanel).toHaveAttribute('hidden', '');
      await expect(explore).toHaveAttribute('aria-controls', 'hero-panel-explore');
      await expect(suggest).toHaveAttribute('aria-controls', 'hero-panel-suggest');
      await explore.focus();
      await explore.press('ArrowRight');
      await expect(suggest).toBeFocused();
      await expect(suggest).toHaveAttribute('aria-selected', 'true');
      await expect(explorePanel).toBeHidden();
      await expect(suggestPanel).toBeVisible();
      await assertReflow(page, 'homepage suggestion tab');
      const footerLink = page.getByRole('contentinfo').locator('a[href="/about#contribute"]');
      await expect(footerLink).toBeVisible();
      const bounds = await footerLink.boundingBox();
      expect(bounds?.height ?? 0, 'footer touch target').toBeGreaterThanOrEqual(44);
      const screenshot = testInfo.outputPath('home-suggestion-reflow.png');
      await page.screenshot({ path: screenshot, fullPage: true });
      await testInfo.attach('home-suggestion-reflow', { path: screenshot, contentType: 'image/png' });
    }
  });
}

test('loads the selected locale on demand and keeps it across navigation', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('i18nextLng')) sessionStorage.setItem('i18nextLng', 'en');
  });
  await page.route('**/rest/v1/**', route => route.fulfill({
    json: new URL(route.request().url()).pathname.endsWith('/get_public_catalog_counts_v1')
      ? [{ courses: 0, units: 0, resources: 0, videos: 0 }] : [],
    headers: { 'content-range': '0-0/0', 'access-control-expose-headers': 'content-range' },
  }));
  await page.route('**/auth/v1/**', route => route.fulfill({ status: 401, json: { message: 'Offline fixture' } }));
  await page.goto('/');
  const title = page.getByRole('heading', { level: 1 });
  await expect(title).toHaveText(locales.en.home.title.replace(/<\/?mark>/g, ''));
  const language = page.locator('header select').filter({ has: page.locator('option[value="pt"]') });
  await language.selectOption('pt');
  await expect(title).toHaveText(locales.pt.home.title.replace(/<\/?mark>/g, ''));
  await expect(page.locator('html')).toHaveAttribute('lang', 'pt');
  await page.reload();
  await expect(title).toHaveText(locales.pt.home.title.replace(/<\/?mark>/g, ''));
  await language.selectOption('en');
  await expect(title).toHaveText(locales.en.home.title.replace(/<\/?mark>/g, ''));
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
});

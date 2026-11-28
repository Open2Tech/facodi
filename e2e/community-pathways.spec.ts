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

import { chromium, devices } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';

const origin = 'https://facodi.com';
const routes = ['/', '/courses/lesti', '/courses/engenharia-civil/units/14491074', '/sequences/facodi-playlist-ifes-aladim-historia-brasil'];
const profiles = [
  ['desktop', devices['Desktop Chrome']],
  ['mobile', devices['Pixel 7']],
];
const results = [];
const browser = await chromium.launch({ headless: true });
try {
  // Fresh context per route: no cookies, stored credentials or previous service worker cache.
  for (const [profile, device] of profiles) {
    for (const path of routes) {
      const context = await browser.newContext({ ...device, locale: 'pt-PT', serviceWorkers: 'block' });
      try {
        const page = await context.newPage();
        const api = { requests: 0, failures: 0 };
        page.on('request', request => {
          if (new URL(request.url()).hostname === 'wvkjainfwsyiyfcmbtid.supabase.co') api.requests++;
        });
        page.on('response', response => {
          if (new URL(response.url()).hostname === 'wvkjainfwsyiyfcmbtid.supabase.co' && response.status() >= 400) api.failures++;
        });
        await page.addInitScript(() => {
          window.__facodiPerf = { lcp: null, cls: 0, session: 0, firstShift: 0, lastShift: 0 };
          const p = window.__facodiPerf;
          try {
            new PerformanceObserver(list => {
              for (const e of list.getEntries()) p.lcp = e.startTime;
            }).observe({ type: 'largest-contentful-paint', buffered: true });
            new PerformanceObserver(list => {
              for (const e of list.getEntries()) {
                if (e.hadRecentInput) continue;
                if (e.startTime - p.lastShift < 1000 && e.startTime - p.firstShift < 5000) p.session += e.value;
                else { p.session = e.value; p.firstShift = e.startTime; }
                p.lastShift = e.startTime;
                p.cls = Math.max(p.cls, p.session);
              }
            }).observe({ type: 'layout-shift', buffered: true });
          } catch { /* unsupported observer: leave LCP null */ }
        });
        const start = Date.now();
        const response = await page.goto(origin + path, { waitUntil: 'domcontentloaded', timeout: 25000 });
        if (!response?.ok()) throw new Error('HTTP ' + response?.status());
        // The HTML snapshot can contain a heading before React mounts. Wait for the
        // actual app layout and its heading, rather than accepting the snapshot alone.
        await page.locator('main#main h1').first().waitFor({ state: 'visible', timeout: 20000 });
        const headingMs = Date.now() - start;
        await page.waitForTimeout(3000);
        const metrics = await page.evaluate(() => {
          const nav = performance.getEntriesByType('navigation')[0];
          const resources = performance.getEntriesByType('resource');
          const scripts = resources.filter(e => e.initiatorType === 'script' || new URL(e.name).pathname.endsWith('.js'));
          return {
            title: document.querySelector('main#main h1')?.textContent?.trim().slice(0, 150),
            ttfbMs: Math.round(nav.responseStart),
            domContentLoadedMs: Math.round(nav.domContentLoadedEventEnd),
            fcpMs: Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? 0) || null,
            lcpMs: window.__facodiPerf.lcp === null ? null : Math.round(window.__facodiPerf.lcp),
            cls: Number(window.__facodiPerf.cls.toFixed(4)),
            scriptRequests: scripts.length,
            scriptTransferBytes: scripts.reduce((n, e) => n + e.transferSize, 0),
            resourceRequests: resources.length,
          };
        });
        results.push({ profile, path, status: response.status(), headingMs, ...metrics, api });
      } catch (error) {
        results.push({ profile, path, error: String(error) });
      } finally {
        await context.close();
      }
    }
  }
} finally {
  await browser.close();
}
await mkdir('test-results/performance', { recursive: true });
await writeFile('test-results/performance/public-baseline.json', JSON.stringify({
  measuredAt: new Date().toISOString(), origin, samplesPerRoute: 1,
  methodology: 'Chromium cold context, device emulation, no network/CPU throttling, service worker blocked, 3s observation after visible heading; LCP/CLS provisional, no INP interaction.',
  results,
}, null, 2));
console.log(JSON.stringify(results, null, 2));
if (results.some(result => result.error)) process.exitCode = 1;

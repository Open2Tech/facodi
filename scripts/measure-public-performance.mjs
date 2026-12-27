import { chromium, devices } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';

const origin = 'https://facodi.com';
const routes = [
  '/',
  '/courses',
  '/courses/lesti',
  '/courses/engenharia-civil/units/14491074',
  '/units',
  '/resources',
  '/labs',
  '/sequences',
  '/sequences/facodi-playlist-ifes-aladim-historia-brasil',
  '/cultura',
  '/news',
  '/how-it-works',
];
const profiles = [
  { name: 'desktop', device: devices['Desktop Chrome'], samples: 1 },
  { name: 'mobile', device: devices['Pixel 7'], samples: 1 },
  { name: 'mobile-limited', device: devices['Pixel 7'], samples: 3,
    network: { offline: false, latency: 150, downloadThroughput: 200_000, uploadThroughput: 93_750, connectionType: 'cellular4g' },
    cpuRate: 4 },
];
async function buildRevision() {
  try {
    const response = await fetch(origin + '/build-revision.txt', { cache: 'no-store', signal: AbortSignal.timeout(10000) });
    const revision = (await response.text()).trim();
    return response.ok && /^[a-f0-9]{40}$/i.test(revision) ? revision : null;
  } catch { return null; }
}
const revisionBefore = await buildRevision();
const results = [];
const browser = await chromium.launch({ headless: true });
try {
  // Fresh context per route: no cookies, stored credentials or previous service worker cache.
  for (const { name: profile, device, samples, network, cpuRate } of profiles) {
    for (const path of routes) for (let sample = 1; sample <= samples; sample++) {
      const context = await browser.newContext({ ...device, locale: 'pt-PT', serviceWorkers: 'block' });
      try {
        const page = await context.newPage();
        if (network) {
          const cdp = await context.newCDPSession(page);
          await cdp.send('Network.enable');
          await cdp.send('Network.emulateNetworkConditions', network);
          await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpuRate });
        }
        const api = { requests: 0, failures: 0, networkFailures: 0, completed: 0, responseBodyBytes: 0, sizeFailures: 0, endpoints: {} };
        const sizes = [];
        const isApi = url => new URL(url).hostname === 'wvkjainfwsyiyfcmbtid.supabase.co';
        page.on('request', request => {
          if (!isApi(request.url())) return;
          api.requests++;
          // Record only known API path shapes, never query parameters, headers or body contents.
          const pathname = new URL(request.url()).pathname;
          const safePath = /^\/rest\/v1\/(?:rpc\/)?[a-z_][a-z_0-9]*$/.test(pathname) ? pathname : 'other';
          const key = request.method() + ' ' + safePath;
          api.endpoints[key] = (api.endpoints[key] ?? 0) + 1;
        });
        page.on('response', response => {
          if (isApi(response.url()) && response.status() >= 400) api.failures++;
        });
        page.on('requestfailed', request => { if (isApi(request.url())) api.networkFailures++; });
        page.on('requestfinished', request => {
          if (!isApi(request.url())) return;
          api.completed++;
          sizes.push(request.sizes().then(value => { api.responseBodyBytes += value.responseBodySize; }, () => { api.sizeFailures++; }));
        });
        await page.addInitScript(() => {
          window.__facodiPerf = { lcp: null, cls: 0, session: 0, firstShift: 0, lastShift: 0, longTasks: [] };
          const p = window.__facodiPerf;
          try {
            new PerformanceObserver(list => {
              for (const e of list.getEntries()) p.lcp = e.startTime;
            }).observe({ type: 'largest-contentful-paint', buffered: true });
            new PerformanceObserver(list => {
              for (const e of list.getEntries()) p.longTasks.push({ startTime: e.startTime, duration: e.duration });
            }).observe({ type: 'longtask', buffered: true });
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
        const response = await page.goto(origin + path, { waitUntil: 'domcontentloaded', timeout: network ? 60000 : 25000 });
        if (!response?.ok()) throw new Error('HTTP ' + response?.status());
        // The HTML snapshot can contain a heading before React mounts. Wait for the
        // actual app layout and its heading, rather than accepting the snapshot alone.
        await page.locator('main#main h1').first().waitFor({ state: 'visible', timeout: network ? 60000 : 20000 });
        const headingMs = Date.now() - start;
        await page.waitForTimeout(network ? 8000 : 3000);
        const metrics = await page.evaluate(() => {
          const nav = performance.getEntriesByType('navigation')[0];
          const resources = performance.getEntriesByType('resource');
          const scripts = resources.filter(e => e.initiatorType === 'script' || new URL(e.name).pathname.endsWith('.js'));
          const longTasks = window.__facodiPerf.longTasks;
          const tbtMs = longTasks.reduce((total, task) => total + Math.max(0, task.duration - 50), 0);
          return {
            title: document.querySelector('main#main h1')?.textContent?.trim().slice(0, 150),
            ttfbMs: Math.round(nav.responseStart),
            domContentLoadedMs: Math.round(nav.domContentLoadedEventEnd),
            fcpMs: Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? 0) || null,
            lcpMs: window.__facodiPerf.lcp === null ? null : Math.round(window.__facodiPerf.lcp),
            cls: Number(window.__facodiPerf.cls.toFixed(4)),
            tbtMs: Math.round(tbtMs),
            longTaskCount: longTasks.length,
            jsHeapBytes: performance.memory?.usedJSHeapSize ?? null,
            scriptRequests: scripts.length,
            scriptTransferBytes: scripts.reduce((n, e) => n + e.transferSize, 0),
            resourceRequests: resources.length,
          };
        });
        await Promise.all(sizes);
        results.push({ profile, path, sample, status: response.status(), headingMs, ...metrics, api });
      } catch (error) {
        results.push({ profile, path, sample, error: String(error) });
      } finally {
        await context.close();
      }
    }
  }
} finally {
  await browser.close();
}
const revisionAfter = await buildRevision();
await mkdir('test-results/performance', { recursive: true });
await writeFile('test-results/performance/public-baseline.json', JSON.stringify({
  measuredAt: new Date().toISOString(), origin, revisionBefore, revisionAfter,
  revisionStable: Boolean(revisionBefore && revisionBefore === revisionAfter),
  profiles: profiles.map(({ name, samples, network, cpuRate }) => ({ name, samples, network, cpuRate })),
  methodology: 'Chromium cold contexts, SW blocked. Desktop/mobile unthrottled with 3s observation; mobile-limited 1.6 Mbps down, 0.75 Mbps up, 150 ms added latency, 4x CPU slowdown and 8s observation. LCP/CLS provisional, no INP. API bytes cover completed response bodies within the observation window.',
  results,
}, null, 2));
console.log(JSON.stringify({ revisionBefore, revisionAfter, results }, null, 2));
if (results.some(result => result.error) || (revisionBefore && revisionAfter && revisionBefore !== revisionAfter)) process.exitCode = 1;

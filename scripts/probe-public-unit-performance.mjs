import { chromium } from '@playwright/test';
import { performance } from 'node:perf_hooks';

// Read-only, bounded production diagnostic. No credentials, writes, load test or retries.
const cases = [
  { path: '/courses/lesti/units/19411008', title: 'Análise Matemática II' },
  { path: '/courses/gestao/units/14181197', title: 'Sistemas de Informação para Gestão II' },
];
const browser = await chromium.launch({ headless: true });
let failed = false;
try {
  for (const sample of cases) {
    const context = await browser.newContext({ locale: 'pt-PT', serviceWorkers: 'block' });
    const page = await context.newPage();
    const started = performance.now();
    const elapsed = () => Math.round(performance.now() - started);
    const rpc = [];
    const result = { path: sample.path, shellStatus: null, shellMs: null, headingMs: null, firstSequenceMs: null, rpc };
    page.on('response', response => {
      const url = new URL(response.url());
      if (/\/rpc\/list_public_editorial_sequences_(?:v2|for_unit_path_v1)$/.test(url.pathname)) {
        rpc.push({ name: url.pathname.split('/').at(-1), status: response.status(), responseAtMs: elapsed() });
      }
    });
    try {
      const shell = await page.goto('https://facodi.com' + sample.path, { waitUntil: 'domcontentloaded', timeout: 20_000 });
      result.shellStatus = shell?.status() ?? null;
      result.shellMs = elapsed();
      if (!shell?.ok()) throw new Error('Public page returned HTTP ' + result.shellStatus);
      await page.getByRole('heading', { level: 1, name: sample.title, exact: true }).waitFor({ state: 'visible', timeout: 20_000 });
      result.headingMs = elapsed();
      await page.locator('#unit-study-path a[href*="/sequences/"]:visible').first().waitFor({ state: 'visible', timeout: 20_000 });
      result.firstSequenceMs = elapsed();
    } catch (error) {
      failed = true;
      result.error = error instanceof Error ? error.message.split('\n')[0] : String(error);
    } finally {
      console.log('FACODI_UNIT_PERF ' + JSON.stringify(result));
      await context.close();
    }
  }
} finally {
  await browser.close();
}
if (failed) process.exitCode = 1;

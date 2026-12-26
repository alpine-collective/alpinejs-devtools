import type { Page } from '@playwright/test';
import { test, expect } from '@playwright/test';

/** Runs the built detector in `path` and records what the page can observe. */
async function runDetector(page: Page, path: string) {
  await page.addInitScript(() => {
    const seen = { messages: 0, detected: 0 };
    (window as any).__seen = seen;
    window.addEventListener('message', (event) => {
      if (event.data?.type === 'ALPINE_DETECTED') {
        seen.messages += 1;
      }
    });
    document.addEventListener('alpine-devtools:alpine-detected', () => {
      seen.detected += 1;
    });
  });
  await page.goto(path);
  await page.addScriptTag({ url: '/dist/detector.js', type: 'module' });
  // 5 checks, 300ms apart
  await page.waitForTimeout(2000);
  return page.evaluate(() => (window as any).__seen);
}

test('detector is silent on a page without Alpine.js', async ({ page }) => {
  await page.route('**/no-alpine.html', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><p>No Alpine.js</p>' }),
  );
  expect(await runDetector(page, '/no-alpine.html')).toEqual({ messages: 0, detected: 0 });
});

test('detector reports Alpine.js once, without a window message', async ({ page }) => {
  expect(await runDetector(page, '/v3.html')).toEqual({ messages: 0, detected: 1 });
});

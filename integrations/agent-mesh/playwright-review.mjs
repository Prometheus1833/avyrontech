import { createHash } from 'node:crypto';
import { chromium } from '@playwright/test';
import { release } from 'node:os';

const origin = 'https://preview.invalid';
const viewports = [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
];

// The trusted host supplies already approved static resources. An executor cannot select a URL or file.
export function previewReference(project, html, css = new Map()) {
  const hash = createHash('sha256');
  hash.update(JSON.stringify([project, html, [...css].sort(([a], [b]) => a.localeCompare(b, 'en'))]));
  return 'preview-' + hash.digest('hex');
}

export async function reviewPreview({ executor, token, project, html, css = new Map() }) {
  if (typeof html !== 'string' || Buffer.byteLength(html) > 4 * 1024 * 1024) throw Error('invalid_preview');
  if (process.platform === 'win32' && Number(release().split('.')[2]) < 22000) {
    throw Error('unsupported_windows_browser_host');
  }
  const styles = new Map(css);
  const reference = previewReference(project, html, styles);
  const job = await executor.claim(token);
  if (!job) return null;
  const { id, lease } = job;
  if (
    job.project !== project ||
    job.operation !== 'render_spec_review' ||
    job.agent !== 'ai-prod-content' ||
    job.brief !== reference
  ) {
    await executor.requestApproval(token, id, lease);
    throw Error('review_scope_mismatch');
  }
  let browser;
  try {
    browser = await chromium.launch({ headless: true });
    const results = [];
    for (const viewport of viewports) {
      await executor.progress(token, id, lease, results.length ? 60 : 10);
      const context = await browser.newContext({
        viewport,
        javaScriptEnabled: false,
        acceptDownloads: false,
        serviceWorkers: 'block',
      });
      const page = await context.newPage();
      await context.route('**/*', async (route) => {
        const url = new URL(route.request().url());
        if (url.origin !== origin || route.request().method() !== 'GET') return route.abort();
        if (url.pathname === '/' && route.request().isNavigationRequest()) {
          return route.fulfill({
            contentType: 'text/html; charset=utf-8',
            body: html,
            headers: {
              'Content-Security-Policy':
                "default-src 'none'; style-src 'self' 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-src 'none'",
            },
          });
        }
        if (route.request().resourceType() === 'stylesheet' && styles.has(url.pathname)) {
          return route.fulfill({ contentType: 'text/css', body: styles.get(url.pathname) });
        }
        return route.abort();
      });
      await page.goto(origin, { timeout: 15000 });
      if (page.url() !== origin + '/') throw Error('unexpected_navigation');
      results.push(
        await page.evaluate(() => ({
          width: innerWidth,
          horizontalOverflow: Math.max(0, document.documentElement.scrollWidth - innerWidth),
          hasTitle: Boolean(document.title.trim()),
          headings: document.querySelectorAll('h1').length,
          missingAlt: document.querySelectorAll('img:not([alt])').length,
          missingLabels: [...document.querySelectorAll('input:not([type=hidden]), textarea, select')]
            .filter((field) => field.getClientRects().length > 0 && !field.closest('[hidden],[inert]'))
            .filter(
              (field) =>
                !field.labels?.length &&
                !field.hasAttribute('aria-label') &&
                !field.hasAttribute('aria-labelledby'),
            ).length,
        })),
      );
      await context.close();
    }
    const report = { engine: 'playwright-chromium-static', reference, results };
    return executor.complete(token, id, lease, JSON.stringify(report));
  } catch (error) {
    // A revoked or expired lease can no longer be updated.
    try {
      await executor.reportError(token, id, lease);
    } catch {
      /* retain the initial error */
    }
    throw error;
  } finally {
    await browser?.close();
  }
}

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { openBridge } from './bridge.mjs';
import { previewReference, reviewPreview } from './playwright-review.mjs';

const project = 'aip_avyron_web';

test('approved AVYRON render review measures both viewports and fences changed input', async (t) => {
  const catalog = new DatabaseSync(':memory:');
  const ledger = new DatabaseSync(':memory:');
  t.after(() => {
    catalog.close();
    ledger.close();
  });
  const dir = new URL('../../cloudflare/d1/migrations/', import.meta.url);
  for (const file of readdirSync(dir)
    .filter((name) => name.endsWith('.sql'))
    .sort()) {
    catalog.exec(readFileSync(new URL(file, dir), 'utf8'));
  }
  const { admin, executor } = openBridge({ enabled: true, ledger, catalog });
  const device = 'TEST-browser';
  const token = admin.provision({
    device,
    project,
    agent: 'ai-prod-content',
    operation: 'render_spec_review',
  });
  executor.heartbeat(token, 2 ** 30);
  const html = readFileSync('dist/index.html', 'utf8');
  const css = new Map();
  for (const name of readdirSync('dist/assets').filter((name) => name.endsWith('.css'))) {
    css.set('/assets/' + name, readFileSync('dist/assets/' + name, 'utf8'));
  }
  const spec = { project, device, due: Date.now(), brief: previewReference(project, html, css) };
  const [id] = admin.schedule({ ...spec, origin: 'TEST-render' });
  const args = { executor, token, project, html, css };
  assert.equal(await reviewPreview(args), null);
  admin.control(project, id, 'approve');
  const result = await reviewPreview(args);
  const report = JSON.parse(Buffer.from(admin.material(project, result).body).toString());
  assert.deepEqual(
    report.results.map((row) => row.width),
    [390, 1440],
  );
  assert.ok(report.results.every((row) => row.hasTitle && row.headings > 0));
  assert.equal(report.reference, spec.brief);
  t.diagnostic(JSON.stringify(report.results));
  assert.equal(await reviewPreview(args), null);
  const [changed] = admin.schedule({ ...spec, origin: 'TEST-mismatch' });
  admin.control(project, changed, 'approve');
  await assert.rejects(
    reviewPreview({ ...args, html: '<script>location.href="https://invalid.invalid"</script>' }),
    /review_scope_mismatch/,
  );
  assert.equal(admin.calendar({ state: 'pending' })[0].id, changed);
});

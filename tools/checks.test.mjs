import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(root, p), 'utf8');

test('generated HID registry is valid and non-trivial', () => {
  const toml = read('driver/registry/devices.toml');
  assert.ok(!toml.includes('NaN'));
  assert.match(toml, /filter_count = (\d+)/);
  const count = Number(toml.match(/filter_count = (\d+)/)[1]);
  assert.ok(count >= 800, `expected >= 800 filters, got ${count}`);
  assert.match(toml, /vendor_count = (\d+)/);
});

test('progress.md is auto-generated with bar, phase and step', () => {
  const md = read('vault/progress.md');
  assert.match(md, /\[█+░*\]\s+\d+%/);
  assert.match(md, /## Where I am right now/);
  assert.match(md, /- \*\*Phase:\*\*/);
  assert.match(md, /- \*\*Step:\*\*/);
  assert.match(md, /## Done/);
  assert.match(md, /## Not done/);
});

test('plan.json has no partial statuses and valid structure', () => {
  const plan = JSON.parse(read('vault/plan.json'));
  assert.equal(plan.branch, 'HY-4.1-Flash');
  assert.ok(plan.phases.length >= 7);
  const statuses = new Set(plan.phases.flatMap((p) => p.steps.map((s) => s.status)));
  for (const s of statuses) assert.ok(['done', 'in_progress', 'pending', 'removed'].includes(s));
});

test('vendored nori-ui exports all 80 components and no telemetry dependency', () => {
  const nori = read('vendor/nori-ui/README.md');
  assert.match(nori, /Components included \(80\)/);
  const index = read('vendor/nori-ui/src/index.ts');
  assert.match(index, /export \{[\s\S]*?\bDeviceTile\b/);
  assert.match(index, /export \{[\s\S]*?\bTrayMenuDescriptor\b/);
  const pkg = JSON.parse(read('package.json'));
  assert.equal(pkg.dependencies['nori-ui'], 'file:./vendor/nori-ui');
  assert.ok(!('posthog-js' in (pkg.dependencies ?? {})));
});

test('config window shell enforces destroy-on-close', () => {
  const shell = read('ui/src-tauri/src/lib.rs');
  const code = shell
    .split('\n')
    .filter((l) => !l.trim().startsWith('//'))
    .join('\n');
  assert.ok(!code.includes('prevent_close'));
  assert.ok(!code.includes('.hide('));
});

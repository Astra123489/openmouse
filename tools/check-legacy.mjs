#!/usr/bin/env node
/**
 * Verifies the active build has no mouse illustration picker or draggable
 * button-piece customization, no bundled Python runtime and no PostHog
 * telemetry. Ordinary command/macro/wheel drag interactions from the UniHub
 * UI base are allowed; only the removed mouse-shell customizer is forbidden.
 */
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const activeDirs = ['src', 'driver/src', 'driver/crates'];
const forbidden = [
  /MouseAppearanceModal/i,
  /MouseLayoutArt/i,
  /mouseAppearance/i,
  /mouse-layout-art/i,
  /application\/x-unihub-piece/i,
  /(?:from\s+['"]posthog|import\s+[^\n]*posthog)/i,
];

function walk(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

let failures = 0;
for (const dir of activeDirs) {
  for (const file of walk(join(root, dir))) {
    const text = readFileSync(file, 'utf8');
    for (const pattern of forbidden) {
      if (pattern.test(text)) {
        console.error(`FORBIDDEN ${pattern} in ${relative(root, file)}`);
        failures++;
      }
    }
  }
}

const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
if (pkg.dependencies?.posthog_js || pkg.dependencies?.['posthog-js']) {
  console.error('FORBIDDEN posthog-js in package.json');
  failures++;
}
if (existsSync(join(root, 'driver', 'resources', 'python'))) {
  console.error('FORBIDDEN bundled Python runtime');
  failures++;
}
if (existsSync(join(root, 'ui', 'src-tauri', 'src', 'lib.rs'))) {
  const shell = readFileSync(join(root, 'ui', 'src-tauri', 'src', 'lib.rs'), 'utf8')
    .split('\n')
    .filter((line) => !line.trim().startsWith('//'))
    .join('\n');
  if (shell.includes('prevent_close') || shell.includes('.hide(')) {
    console.error('FORBIDDEN hide-instead-of-destroy in config window shell');
    failures++;
  }
}

if (failures) {
  console.error(`legacy check FAILED: ${failures} violation(s)`);
  process.exit(1);
}
console.log('legacy check PASS: no mouse illustration customizer, no bundled Python, no telemetry, destroy-on-close intact');

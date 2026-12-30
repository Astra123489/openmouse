#!/usr/bin/env node
/**
 * Watches the HY 4.1 Flash checkout and refreshes vault/progress.md after
 * every single edit. Run with: node tools/watch-progress.mjs
 *
 * Ignores .git, node_modules, dist, target and generated vault files so the
 * refresher never triggers itself. vault/plan.json IS watched so step status
 * changes immediately update the progress bar.
 */
import { watch } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join, dirname, relative, resolve, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(join(dirname(fileURLToPath(import.meta.url)), '..'));
const ignoredDirs = new Set(['.git', 'node_modules', 'dist', 'target', '.cache']);

function shouldIgnore(rel) {
  if (!rel || rel.startsWith('..') || isAbsolute(rel)) return true;
  const parts = rel.split('/');
  if (parts.some((p) => ignoredDirs.has(p))) return true;
  // Generated vault output is ignored; plan.json is the only vault file that triggers a refresh.
  if (parts[0] === 'vault' && rel !== 'vault/plan.json') return true;
  if (parts[0] === 'tools' && (rel === 'tools/refresh-progress.mjs' || rel === 'tools/watch-progress.mjs')) return true;
  return false;
}

let timer = null;
let pending = new Set();

function flush() {
  if (!pending.size) return;
  const changed = [...pending].sort().slice(0, 6).join(', ');
  pending.clear();
  const result = spawnSync(process.execPath, [join(root, 'tools', 'refresh-progress.mjs'), changed], {
    cwd: root,
    encoding: 'utf8',
  });
  if (result.stdout) process.stdout.write(result.stdout);
  if (result.status !== 0) process.stderr.write(result.stderr || 'refresh failed\n');
}

function onChange(event, filename) {
  if (!filename) return;
  const abs = resolve(root, filename);
  const rel = relative(root, abs).replaceAll('\\', '/');
  if (shouldIgnore(rel)) return;
  pending.add(rel);
  if (timer) clearTimeout(timer);
  timer = setTimeout(flush, 300);
}

console.log(`[progress-watcher] watching ${root}`);
watch(root, { recursive: true }, onChange);

process.on('SIGTERM', () => {
  flush();
  process.exit(0);
});
process.on('SIGINT', () => {
  flush();
  process.exit(0);
});

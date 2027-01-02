#!/usr/bin/env node
/**
 * Builds the Windows NSIS installer for Kestrel.
 *
 * Produces a single setup.exe containing both the on-demand Tauri/Nori config
 * window and the resident Rust driver (bundled as an app resource). The config
 * window resolves the bundled driver via AppHandle::path().resource_dir() and
 * launches it with CREATE_NO_WINDOW only when the window is opened.
 */
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const run = (cmd, args, cwd = root) => {
  console.log(`> ${cmd} ${args.join(' ')}`);
  const result = spawnSync(cmd, args, { cwd, stdio: 'inherit', shell: process.platform === 'win32' });
  if (result.status !== 0) throw new Error(`${cmd} failed with exit code ${result.status}`);
};

// 1. Config UI web bundle + resident driver release binary
run('npm', ['run', 'build']);
run('npm', ['run', 'driver:release']);

const driverExe = join(root, 'driver', 'target', 'release', 'hy4flash-driver.exe');
const resourceDir = join(root, 'ui', 'src-tauri', 'resources');
mkdirSync(resourceDir, { recursive: true });
copyFileSync(driverExe, join(resourceDir, 'hy4flash-driver.exe'));

// 2. Tauri NSIS bundle (compiled from ui/src-tauri)
run('npx', ['tauri', 'build', '--bundles', 'nsis'], join(root, 'ui'));

// 3. Copy the installer to the branch root with a predictable name
const bundleDir = join(root, 'ui', 'src-tauri', 'target', 'release', 'bundle', 'nsis');
const productName = JSON.parse(readFileSync(join(root, 'ui', 'src-tauri', 'tauri.conf.json'), 'utf8')).productName;
const setupFiles = existsSync(bundleDir)
  ? readdirSync(bundleDir).filter((f) => f.toLowerCase().endsWith('-setup.exe'))
  : [];
const found = setupFiles.find((f) => f.startsWith(`${productName}_`)) ?? setupFiles[0];
if (!found) throw new Error(`no NSIS setup.exe found in ${bundleDir}`);

const src = join(bundleDir, found);
const dest = join(root, `${productName}_${JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version}_x64-setup.exe`);
copyFileSync(src, dest);

const hash = createHash('sha256').update(readFileSync(dest)).digest('hex');
const sizeMb = (statSync(dest).size / 1024 / 1024).toFixed(2);
console.log(`installer ready: ${dest} (${sizeMb} MB)`);
console.log(`sha256: ${hash}`);

import { copyFileSync, cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const releaseRoot = join(root, 'releases');
const packageName = 'CiNENOX_Studio_Pro_preview';
const packageDir = join(releaseRoot, packageName);
const distDir = join(root, 'dist');
const nativeReport = join(root, 'native', 'cutx_core', 'build', 'debug', 'cutx_core_debug_report.json');

function commandExists(command) {
  const probe = spawnSync(command, ['--version'], {
    cwd: root,
    env: process.env,
    stdio: 'ignore',
    shell: false,
  });
  return probe.status === 0;
}

const packageManager = commandExists('npm') ? 'npm' : commandExists('pnpm') ? 'pnpm' : '';
if (!packageManager) {
  throw new Error('npm or pnpm is required to build the preview package.');
}

function run(command, args) {
  const result = spawnSync(command, args, {
    cwd: root,
    env: process.env,
    stdio: 'inherit',
    shell: false,
  });
  if (result.status !== 0) {
    throw new Error(`${command} ${args.join(' ')} failed`);
  }
}

run(packageManager, ['run', 'build']);
run(packageManager, ['run', 'debug:cutx']);

rmSync(packageDir, { recursive: true, force: true });
mkdirSync(packageDir, { recursive: true });
cpSync(distDir, join(packageDir, 'app'), { recursive: true });
mkdirSync(join(packageDir, 'debug'), { recursive: true });
if (existsSync(nativeReport)) {
  copyFileSync(nativeReport, join(packageDir, 'debug', 'cutx_core_debug_report.json'));
}

writeFileSync(join(packageDir, 'start-cinenox.mjs'), `import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { spawn } from 'node:child_process';

const root = resolve(new URL('.', import.meta.url).pathname, 'app');
const port = Number(process.env.PORT || 5177);
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
};

const server = createServer((req, res) => {
  const rawUrl = decodeURIComponent((req.url || '/').split('?')[0]);
  const safePath = rawUrl === '/' ? '/index.html' : rawUrl;
  let filePath = join(root, safePath);
  if (!existsSync(filePath)) filePath = join(root, 'index.html');
  const ext = extname(filePath);
  res.writeHead(200, { 'Content-Type': mime[ext] || 'application/octet-stream' });
  res.end(readFileSync(filePath));
});

server.listen(port, '127.0.0.1', () => {
  const url = 'http://127.0.0.1:' + port;
  console.log('CiNENOX Studio Pro preview running: ' + url);
  const opener = process.platform === 'darwin' ? 'open' : process.platform === 'win32' ? 'cmd' : 'xdg-open';
  const args = process.platform === 'win32' ? ['/c', 'start', url] : [url];
  spawn(opener, args, { detached: true, stdio: 'ignore' }).unref();
});
`);

writeFileSync(join(packageDir, 'START_MAC_LINUX.command'), `#!/bin/sh
DIR="$(cd "$(dirname "$0")" && pwd)"
node "$DIR/start-cinenox.mjs"
`);

writeFileSync(join(packageDir, 'START_WINDOWS.bat'), `@echo off
cd /d "%~dp0"
node start-cinenox.mjs
pause
`);

writeFileSync(join(packageDir, 'README.txt'), `CiNENOX Studio Pro Preview

Main app name: CiNENOX Studio Pro
Project extension: .cnx
CutX is the editing module, not the app name.

Start:
- macOS/Linux: double click START_MAC_LINUX.command or run node start-cinenox.mjs
- Windows: double click START_WINDOWS.bat

Included:
- Built UI preview
- Global Media Pool + CutX .cnx workflow
- Native CutX core debug report
`);

spawnSync('chmod', ['+x', join(packageDir, 'START_MAC_LINUX.command')], { stdio: 'ignore' });

const zipPath = join(releaseRoot, `${packageName}.zip`);
rmSync(zipPath, { force: true });
const zip = spawnSync('zip', ['-r', `${packageName}.zip`, packageName], {
  cwd: releaseRoot,
  stdio: 'inherit',
  shell: false,
});

if (zip.status !== 0) {
  console.log(`Preview folder ready: ${packageDir}`);
} else {
  console.log(`Preview package ready: ${zipPath}`);
}

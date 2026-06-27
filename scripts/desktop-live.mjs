import { spawn } from 'node:child_process';
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DEV_URL = 'http://127.0.0.1:5173/';
const ROOT_DIR = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const VITE_BIN = path.join(ROOT_DIR, 'node_modules', 'vite', 'bin', 'vite.js');
const ELECTRON_CLI = path.join(ROOT_DIR, 'node_modules', 'electron', 'cli.js');

function isPortOpen(port = 5173, timeoutMs = 1000) {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host: '127.0.0.1', port });
    const finish = (value) => {
      socket.removeAllListeners();
      socket.destroy();
      resolve(value);
    };
    socket.setTimeout(timeoutMs, () => finish(false));
    socket.on('connect', () => finish(true));
    socket.on('error', () => finish(false));
  });
}

function waitForDevServer(timeoutMs = 45000) {
  const startedAt = Date.now();
  return new Promise((resolve, reject) => {
    const check = () => {
      const request = http.get(DEV_URL, (response) => {
        response.resume();
        resolve(true);
      });
      request.on('error', () => {
        if (Date.now() - startedAt > timeoutMs) {
          reject(new Error('CutX dev server did not start in time.'));
          return;
        }
        setTimeout(check, 500);
      });
      request.setTimeout(1200, () => request.destroy());
    };
    check();
  });
}

async function main() {
  let devServer = null;
  let serverAlreadyRunning = false;

  if (await isPortOpen(5173)) {
    serverAlreadyRunning = true;
  }

  try {
    await waitForDevServer(1500);
    serverAlreadyRunning = true;
  } catch {
    if (!serverAlreadyRunning) {
      devServer = spawn(process.execPath, [VITE_BIN, '--host', '127.0.0.1', '--strictPort'], {
        stdio: 'inherit',
        shell: false,
        env: { ...process.env, BROWSER: 'none' },
      });
      await waitForDevServer();
    }
  }

  const electron = spawn(process.execPath, [ELECTRON_CLI, '.'], {
    stdio: 'inherit',
    shell: false,
    env: { ...process.env, CINENOX_DEV: '1' },
  });

  const cleanup = () => {
    if (!serverAlreadyRunning && devServer && !devServer.killed) devServer.kill('SIGTERM');
  };
  process.on('SIGINT', () => {
    cleanup();
    electron.kill('SIGINT');
  });
  process.on('SIGTERM', () => {
    cleanup();
    electron.kill('SIGTERM');
  });
  electron.on('exit', (code) => {
    cleanup();
    process.exit(code || 0);
  });
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});

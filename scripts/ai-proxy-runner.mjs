#!/usr/bin/env node
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, readdir } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  createProxyPlan,
  isSupportedProxyVideo,
  relativeFolder,
} from '../src/lib/aiProxyEngine.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '..');

function parseArgs(argv) {
  const options = {
    command: argv[2] || 'plan',
    codec: 'H264',
    resolution: 'Original',
    bitrate: '8M',
    parallel: 1,
    lut: 'None',
    overlay: false,
    includeFileName: true,
    includeExtension: true,
    includeCameraFormat: true,
    includeTimecode: false,
    includeLetterbox: false,
    customText: '',
  };

  for (let index = 3; index < argv.length; index += 1) {
    const arg = argv[index];
    if (!arg.startsWith('--')) continue;
    const key = arg.slice(2);
    const next = argv[index + 1];
    const booleanKeys = new Set([
      'overlay',
      'includeTimecode',
      'includeLetterbox',
      'noFileName',
      'noExtension',
      'noCameraFormat',
    ]);

    if (booleanKeys.has(key)) {
      if (key === 'noFileName') options.includeFileName = false;
      else if (key === 'noExtension') options.includeExtension = false;
      else if (key === 'noCameraFormat') options.includeCameraFormat = false;
      else options[key] = true;
    } else {
      options[key] = next;
      index += 1;
    }
  }

  options.parallel = Math.max(1, Math.min(Number(options.parallel) || 1, 5));
  return options;
}

async function scanSourceFolder(root) {
  const results = [];

  async function walk(folder) {
    const entries = await readdir(folder, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(folder, entry.name);
      if (entry.isDirectory()) {
        await walk(fullPath);
      } else if (entry.isFile() && isSupportedProxyVideo(fullPath)) {
        results.push({
          path: fullPath,
          originalName: entry.name,
          relativeFolder: relativeFolder(root, fullPath),
        });
      }
    }
  }

  await walk(root);
  results.sort((a, b) => a.path.localeCompare(b.path));
  return results;
}

function resolveBundledExecutable({ macName, windowsName, linuxName = macName }) {
  const executableName = process.platform === 'win32'
    ? windowsName
    : process.platform === 'darwin'
      ? macName
      : linuxName;

  const candidates = executableCandidates(executableName);
  return candidates.find((candidate) => existsSync(candidate)) || null;
}

function executableCandidates(executableName) {
  const executableDir = path.dirname(process.execPath);
  const cwd = process.cwd();
  const candidates = [];

  if (process.platform === 'darwin') {
    candidates.push(...macResourceCandidates(process.execPath, executableName));
    candidates.push(path.resolve(executableDir, '../Resources/DccEngine', executableName));
    candidates.push(path.resolve(cwd, 'tools/DccEngine', executableName));
    candidates.push(path.resolve(projectRoot, 'tools/DccEngine', executableName));
  } else if (process.platform === 'win32') {
    candidates.push(path.resolve(executableDir, 'DccEngine', executableName));
    candidates.push(path.resolve(cwd, 'tools/DccEngine', executableName));
    candidates.push(path.resolve(projectRoot, 'tools/DccEngine', executableName));
  } else {
    candidates.push(path.resolve(executableDir, 'DccEngine', executableName));
    candidates.push(path.resolve(cwd, 'tools/DccEngine', executableName));
    candidates.push(path.resolve(projectRoot, 'tools/DccEngine', executableName));
  }

  candidates.push(executableName);
  return candidates;
}

function macResourceCandidates(executablePath, executableName) {
  const marker = '.app/Contents/';
  const markerIndex = executablePath.indexOf(marker);
  if (markerIndex === -1) return [];
  const contentsPath = executablePath.slice(0, markerIndex + '.app/Contents'.length);
  return [path.join(contentsPath, 'Resources/DccEngine', executableName)];
}

async function prepareFolders(plan) {
  const folders = new Set(plan.map((item) => path.dirname(item.outputPath)));
  await Promise.all([...folders].map((folder) => mkdir(folder, { recursive: true })));
}

function runCommand(binary, args, onLine) {
  return new Promise((resolve, reject) => {
    const child = spawn(binary, args, {
      shell: process.platform === 'win32',
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    child.stdout.on('data', (data) => onLine?.(data.toString()));
    child.stderr.on('data', (data) => onLine?.(data.toString()));
    child.on('error', reject);
    child.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`DCC Engine exited with code ${code}`));
    });
  });
}

async function runPool(items, limit, worker) {
  let nextIndex = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (nextIndex < items.length) {
      const currentIndex = nextIndex;
      nextIndex += 1;
      await worker(items[currentIndex], currentIndex);
    }
  });
  await Promise.all(workers);
}

async function main() {
  const options = parseArgs(process.argv);

  if (!options.source || !options.output) {
    throw new Error('Usage: node scripts/ai-proxy-runner.mjs plan|render --source <folder> --output <folder> [--codec H264] [--resolution 1080p]');
  }

  const sourceRoot = path.resolve(options.source);
  const outputRoot = path.resolve(options.output);
  const sources = await scanSourceFolder(sourceRoot);
  const plan = createProxyPlan({
    sources,
    sourceRoot,
    destinationRoot: outputRoot,
    codec: options.codec,
    bitrate: options.bitrate,
    resolution: options.resolution,
    lut: options.lut,
    separator: path.sep,
    overlay: {
      enabled: options.overlay,
      includeFileName: options.includeFileName,
      includeExtension: options.includeExtension,
      includeCameraFormat: options.includeCameraFormat,
      includeTimecode: options.includeTimecode,
      includeLetterbox: options.includeLetterbox,
      customText: options.customText,
    },
  });

  if (options.command === 'plan') {
    process.stdout.write(`${JSON.stringify({ platform: os.platform(), total: plan.length, plan }, null, 2)}\n`);
    return;
  }

  const binary = resolveBundledExecutable({
    macName: 'dcc-render',
    windowsName: 'dcc-render.exe',
    linuxName: 'dcc-render',
  }) || resolveBundledExecutable({
    macName: 'ffmpeg',
    windowsName: 'ffmpeg.exe',
    linuxName: 'ffmpeg',
  });

  if (!binary) {
    throw new Error('DCC Engine / FFmpeg binary not found. Add it under tools/DccEngine for this platform.');
  }

  await prepareFolders(plan);
  let completed = 0;
  await runPool(plan, options.parallel, async (item) => {
    process.stdout.write(`Rendering ${item.outputName}\n`);
    await runCommand(binary, item.args, (line) => process.stderr.write(line));
    completed += 1;
    process.stdout.write(`Done ${completed}/${plan.length}: ${item.outputPath}\n`);
  });
}

main().catch((error) => {
  process.stderr.write(`${String(error.message || error)}\n`);
  process.exitCode = 1;
});

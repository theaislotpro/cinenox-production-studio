import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const platformFolder = process.platform === 'darwin'
  ? 'macos'
  : process.platform === 'win32'
    ? 'windows'
    : 'linux';

const executableMap = process.platform === 'win32'
  ? [
      { name: 'yt-dlp.exe', candidates: ['yt-dlp.exe', 'yt-dlp'] },
      { name: 'ffmpeg.exe', candidates: ['ffmpeg.exe', 'ffmpeg'] },
      { name: 'ffprobe.exe', candidates: ['ffprobe.exe', 'ffprobe'] },
    ]
  : [
      { name: 'yt-dlp', candidates: ['/opt/homebrew/bin/yt-dlp', '/usr/local/bin/yt-dlp', 'yt-dlp'] },
      { name: 'ffmpeg', candidates: ['/opt/homebrew/bin/ffmpeg', '/usr/local/bin/ffmpeg', 'ffmpeg'] },
      { name: 'ffprobe', candidates: ['/opt/homebrew/bin/ffprobe', '/usr/local/bin/ffprobe', 'ffprobe'] },
    ];

const outputDir = path.join(root, 'runtime', 'bin', platformFolder);
fs.mkdirSync(outputDir, { recursive: true });

function resolveExecutable(candidates = []) {
  for (const candidate of candidates) {
    if (!candidate) continue;
    if (path.isAbsolute(candidate)) {
      if (fs.existsSync(candidate) && isExecutableUsable(candidate)) return candidate;
      continue;
    }
    const probe = spawnSync('which', [candidate], { encoding: 'utf8' });
    if (probe.status === 0) {
      const resolved = String(probe.stdout || '').trim().split('\n').find(Boolean);
      if (resolved && fs.existsSync(resolved) && isExecutableUsable(resolved)) return resolved;
    }
  }
  return '';
}

function isExecutableUsable(targetPath) {
  const probe = spawnSync(targetPath, ['--version'], {
    encoding: 'utf8',
    timeout: 10000,
  });
  return !probe.error && probe.status === 0;
}

for (const entry of executableMap) {
  const sourcePath = resolveExecutable(entry.candidates);
  if (!sourcePath) {
    throw new Error(`Required runtime tool was not found: ${entry.name}`);
  }
  const targetPath = path.join(outputDir, entry.name);
  fs.copyFileSync(sourcePath, targetPath);
  fs.chmodSync(targetPath, 0o755);
  console.log(`Bundled runtime tool: ${entry.name} <- ${sourcePath}`);
}

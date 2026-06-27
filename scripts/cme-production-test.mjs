import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';
import { spawnSync } from 'node:child_process';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const sourcePath = process.env.CME_TEST_MEDIA || '/Users/umstevansathish/Desktop/QCHHK.mp4';
const sourceDir = join(root, 'native', 'cinenox_media_engine');
const buildDir = join(sourceDir, 'build', 'release');
const executable = join(buildDir, process.platform === 'win32' ? 'Release/cme_smoke.exe' : 'cme_smoke');
const reportPath = join(buildDir, 'cme_production_report.json');

function run(command, args, options = {}) {
  return spawnSync(command, args, {
    cwd: root,
    encoding: 'utf8',
    shell: false,
    maxBuffer: 64 * 1024 * 1024,
    ...options,
  });
}

function checked(command, args, label, options = {}) {
  const result = run(command, args, options);
  if (result.status !== 0) {
    throw new Error([
      `${label} failed`,
      result.stdout?.trim(),
      result.stderr?.trim(),
    ].filter(Boolean).join('\n'));
  }
  return result;
}

function commandAvailable(command, args = ['--version']) {
  const result = run(command, args, { stdio: 'ignore' });
  return result.status === 0 || result.status === 1;
}

function buildCme() {
  if (commandAvailable('cmake')) {
    checked('cmake', ['-S', sourceDir, '-B', buildDir, '-DCMAKE_BUILD_TYPE=Release'], 'CME configure');
    checked('cmake', ['--build', buildDir, '--config', 'Release'], 'CME build');
    return 'cmake';
  }

  const pkgConfig = checked('pkg-config', [
    '--cflags',
    '--libs',
    'libavformat',
    'libavcodec',
    'libavutil',
    'libswscale',
    'libswresample',
  ], 'FFmpeg development flags');
  const ffmpegFlags = pkgConfig.stdout.trim().split(/\s+/).filter(Boolean);
  const compiler = process.env.CXX || 'c++';
  checked(compiler, [
    '-std=c++20',
    '-O3',
    '-pthread',
    '-I', join(sourceDir, 'include'),
    join(sourceDir, 'src', 'cme.cpp'),
    join(sourceDir, 'tests', 'cme_smoke.cpp'),
    ...ffmpegFlags,
    '-o', executable,
  ], 'CME direct C++20 build');
  return `direct:${compiler}`;
}

if (!existsSync(sourcePath)) {
  throw new Error(`CME test media missing: ${sourcePath}`);
}

mkdirSync(buildDir, { recursive: true });
const buildStrategy = buildCme();

const smoke = checked(executable, [sourcePath], 'CME decode/seek/cache smoke');
const stat = statSync(sourcePath);
const proxyLabel = 'high-bitrate-edit-proxy-720p';
const fingerprint = `${proxyLabel}:${sourcePath}:${stat.size}:${stat.mtimeMs}`;
const proxyHash = createHash('sha1').update(fingerprint).digest('hex');
const proxyRoot = join(homedir(), 'Library', 'Application Support', 'CiNENOX Studio Pro', 'preview-proxy-cache');
const proxyPath = join(proxyRoot, `${proxyHash}.mp4`);
mkdirSync(proxyRoot, { recursive: true });

let proxyGenerated = false;
if (!existsSync(proxyPath) || statSync(proxyPath).size < 10_000) {
  const proxy = run('ffmpeg', [
    '-nostdin',
    '-hide_banner',
    '-loglevel', 'error',
    '-hwaccel', process.platform === 'darwin' ? 'videotoolbox' : 'auto',
    '-i', sourcePath,
    '-map', '0:v:0',
    '-map', '0:a?',
    '-vf', 'scale=w=min(1280\\,iw):h=-2',
    '-c:v', process.platform === 'darwin' ? 'h264_videotoolbox' : 'libx264',
    '-b:v', '3M',
    '-pix_fmt', 'yuv420p',
    '-c:a', 'aac',
    '-b:a', '128k',
    '-movflags', '+faststart',
    '-y', proxyPath,
  ]);
  if (proxy.status !== 0) {
    throw new Error(`CME proxy warm-up failed\n${proxy.stderr?.trim() || ''}`);
  }
  proxyGenerated = true;
}

const probe = checked('ffprobe', [
  '-v', 'error',
  '-show_entries', 'format=duration,size,bit_rate:stream=index,codec_type,codec_name,width,height,avg_frame_rate',
  '-of', 'json',
  proxyPath,
], 'CME proxy verification');

const report = {
  name: 'Cinenox Media Engine Production Verification',
  generatedAt: new Date().toISOString(),
  platform: process.platform,
  architecture: process.arch,
  buildStrategy,
  sourcePath,
  sourceSize: stat.size,
  nativeSmoke: smoke.stdout.trim(),
  proxyPath,
  proxyGenerated,
  proxySize: statSync(proxyPath).size,
  proxyProbe: JSON.parse(probe.stdout),
  result: 'PASS',
};
writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`);

console.log('CME production verification PASS');
console.log(`Source: ${sourcePath}`);
console.log(`Proxy: ${proxyPath}`);
console.log(`Report: ${reportPath}`);
console.log(smoke.stdout.trim());

import { existsSync, mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outputRoot = '/tmp/cutx-production-smoke';
const preferredSource = '/Volumes/RD BACK/ADD/916.mp4';
const syntheticSource = join(outputRoot, 'synthetic_source.mp4');
const thumbnailPath = join(outputRoot, 'thumbnail.jpg');
const waveformPath = join(outputRoot, 'waveform.json');
const proxyPath = join(outputRoot, 'proxy_720p.mp4');
const exportPath = join(outputRoot, 'timeline_export.mp4');

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    cwd: root,
    encoding: 'utf8',
    shell: false,
    ...options,
  });
  return {
    command,
    args,
    status: result.status,
    stdout: result.stdout || '',
    stderr: result.stderr || '',
    ok: result.status === 0,
  };
}

function requireCommand(command, args = ['-version']) {
  const result = run(command, args, { stdio: 'ignore' });
  if (!result.ok) {
    throw new Error(`${command} is required for production smoke tests.`);
  }
}

function assertFile(path, label, minBytes = 1) {
  if (!existsSync(path)) throw new Error(`${label} was not created: ${path}`);
  const size = statSync(path).size;
  if (size < minBytes) throw new Error(`${label} is too small: ${size} bytes`);
  return size;
}

function checked(command, args, label, options = {}) {
  const result = run(command, args, options);
  if (!result.ok) {
    throw new Error([
      `${label} failed.`,
      [command, ...args].join(' '),
      result.stdout.trim(),
      result.stderr.trim(),
    ].filter(Boolean).join('\n'));
  }
  return result;
}

function ensureSyntheticSource() {
  if (existsSync(syntheticSource) && statSync(syntheticSource).size > 10000) return syntheticSource;
  checked('ffmpeg', [
    '-hide_banner',
    '-loglevel', 'error',
    '-f', 'lavfi',
    '-i', 'testsrc2=size=1280x720:rate=24:duration=6',
    '-f', 'lavfi',
    '-i', 'sine=frequency=440:sample_rate=48000:duration=6',
    '-c:v', 'libx264',
    '-preset', 'ultrafast',
    '-pix_fmt', 'yuv420p',
    '-c:a', 'aac',
    '-b:a', '128k',
    '-movflags', '+faststart',
    '-y', syntheticSource,
  ], 'Synthetic media generation');
  return syntheticSource;
}

function createWaveform(sourcePath) {
  const pcm = run('ffmpeg', [
    '-hide_banner',
    '-loglevel', 'error',
    '-i', sourcePath,
    '-vn',
    '-ac', '1',
    '-ar', '8000',
    '-f', 's16le',
    'pipe:1',
  ], { encoding: 'buffer', maxBuffer: 64 * 1024 * 1024 });

  if (pcm.status !== 0 || !pcm.stdout?.length) {
    throw new Error(`Waveform extraction failed for ${sourcePath}`);
  }

  const bytes = Buffer.from(pcm.stdout);
  const blockSize = Math.max(1, Math.floor((bytes.length / 2) / 240));
  const peaks = [];
  let blockPeak = 0;
  let blockSamples = 0;
  for (let offset = 0; offset + 1 < bytes.length; offset += 2) {
    const sample = Math.abs(bytes.readInt16LE(offset)) / 32768;
    blockPeak = Math.max(blockPeak, sample);
    blockSamples += 1;
    if (blockSamples >= blockSize) {
      peaks.push(Number(blockPeak.toFixed(4)));
      blockPeak = 0;
      blockSamples = 0;
    }
  }
  if (blockSamples > 0) peaks.push(Number(blockPeak.toFixed(4)));
  writeFileSync(waveformPath, `${JSON.stringify({ sourcePath, peaks: peaks.slice(0, 360) }, null, 2)}\n`);
  return peaks.length;
}

mkdirSync(outputRoot, { recursive: true });
for (const file of [thumbnailPath, waveformPath, proxyPath, exportPath]) {
  rmSync(file, { force: true });
}

requireCommand('ffmpeg');
requireCommand('ffprobe');

const sourcePath = existsSync(preferredSource) ? preferredSource : ensureSyntheticSource();
const sourceProbe = checked('ffprobe', [
  '-hide_banner',
  '-loglevel', 'error',
  '-show_entries', 'stream=codec_type,codec_name,width,height,duration',
  '-of', 'json',
  sourcePath,
], 'Source probe');

checked('ffmpeg', [
  '-hide_banner',
  '-loglevel', 'error',
  '-ss', '00:00:01',
  '-i', sourcePath,
  '-frames:v', '1',
  '-vf', 'scale=320:-2',
  '-q:v', '4',
  '-y', thumbnailPath,
], 'Thumbnail generation');

const waveformPeaks = createWaveform(sourcePath);

checked('ffmpeg', [
  '-hide_banner',
  '-loglevel', 'error',
  '-i', sourcePath,
  '-map', '0:v:0',
  '-map', '0:a?',
  '-vf', 'scale=w=min(1280\\,iw):h=-2',
  '-c:v', 'libx264',
  '-preset', 'ultrafast',
  '-tune', 'fastdecode',
  '-crf', '27',
  '-pix_fmt', 'yuv420p',
  '-c:a', 'aac',
  '-b:a', '128k',
  '-movflags', '+faststart',
  '-y', proxyPath,
], 'Proxy generation');

checked('ffmpeg', [
  '-hide_banner',
  '-loglevel', 'error',
  '-ss', '0',
  '-t', '5',
  '-i', proxyPath,
  '-vf', 'scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2:color=black',
  '-c:v', 'libx264',
  '-preset', 'ultrafast',
  '-pix_fmt', 'yuv420p',
  '-c:a', 'aac',
  '-b:a', '160k',
  '-movflags', '+faststart',
  '-y', exportPath,
], 'Timeline export smoke');

const thumbnailSize = assertFile(thumbnailPath, 'Thumbnail', 1000);
const waveformSize = assertFile(waveformPath, 'Waveform', 100);
const proxySize = assertFile(proxyPath, 'Proxy', 10000);
const exportSize = assertFile(exportPath, 'Export', 10000);

checked('ffprobe', [
  '-hide_banner',
  '-loglevel', 'error',
  '-show_entries', 'format=duration,size',
  '-of', 'json',
  exportPath,
], 'Export probe');

console.log('CutX production smoke PASS');
console.log(`Source: ${basename(sourcePath)} (${sourcePath})`);
console.log(`Source probe: ${sourceProbe.stdout.trim().replace(/\s+/g, ' ')}`);
console.log(`Thumbnail: ${thumbnailSize} bytes`);
console.log(`Waveform: ${waveformPeaks} peaks, ${waveformSize} bytes`);
console.log(`Proxy: ${proxySize} bytes`);
console.log(`Export: ${exportSize} bytes`);

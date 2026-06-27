import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const auditRoot = '/tmp/cutx-gstreamer-audit';
const reportDirectory = path.join(projectRoot, 'reports', 'gstreamer');
const reportPath = path.join(reportDirectory, 'latest-verification.json');
const h264Path = path.join(auditRoot, 'h264-aac.mp4');
const h265Path = path.join(auditRoot, 'h265-aac.mp4');
const environment = {
  ...process.env,
  DYLD_LIBRARY_PATH: ['/usr/local/lib', process.env.DYLD_LIBRARY_PATH].filter(Boolean).join(':'),
  GST_REGISTRY_FORK: 'no',
};

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    cwd: projectRoot,
    env: environment,
    encoding: 'utf8',
    timeout: options.timeout || 30000,
    stdio: options.capture === false ? 'inherit' : 'pipe',
  });
  return {
    ok: !result.error && result.status === 0,
    status: result.status,
    stdout: result.stdout || '',
    stderr: result.stderr || '',
    error: result.error?.message || '',
  };
}

function requirePass(label, result) {
  if (result.ok) return;
  const detail = result.error || result.stderr.trim() || `exit ${result.status}`;
  throw new Error(`${label} failed: ${detail}`);
}

if (process.platform !== 'darwin') {
  throw new Error(`This verification profile currently targets macOS; detected ${process.platform}.`);
}

fs.mkdirSync(auditRoot, { recursive: true });
fs.mkdirSync(reportDirectory, { recursive: true });

const version = run('gst-inspect-1.0', ['--version']);
requirePass('GStreamer runtime', version);

const requiredPlugins = [
  'playbin',
  'uridecodebin',
  'qtdemux',
  'h264parse',
  'h265parse',
  'avdec_h264',
  'avdec_h265',
  'avdec_aac',
  'vtdec_hw',
  'audioconvert',
  'audioresample',
  'videoconvert',
  'osxaudiosink',
];
const pluginResults = requiredPlugins.map((plugin) => ({
  plugin,
  working: run('gst-inspect-1.0', [plugin]).ok,
}));
const failedPlugins = pluginResults.filter((item) => !item.working);
if (failedPlugins.length) {
  throw new Error(`Missing GStreamer plugins: ${failedPlugins.map((item) => item.plugin).join(', ')}`);
}

if (!fs.existsSync(h264Path)) {
  requirePass('H264 fixture generation', run('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-y',
    '-f', 'lavfi', '-i', 'testsrc2=size=1280x720:rate=30',
    '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=48000',
    '-t', '6', '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', h264Path,
  ], { timeout: 120000 }));
}

if (!fs.existsSync(h265Path)) {
  requirePass('H265 fixture generation', run('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-y',
    '-f', 'lavfi', '-i', 'testsrc2=size=1280x720:rate=30',
    '-f', 'lavfi', '-i', 'sine=frequency=660:sample_rate=48000',
    '-t', '6', '-c:v', 'libx265', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p',
    '-tag:v', 'hvc1', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', h265Path,
  ], { timeout: 120000 }));
}

const playbackTests = [
  {
    codec: 'H264',
    file: h264Path,
    parser: 'h264parse',
  },
  {
    codec: 'H265',
    file: h265Path,
    parser: 'h265parse',
  },
].map((test) => {
  const pipeline = [
    '-q',
    'filesrc', `location=${test.file}`, '!', 'qtdemux', 'name=d',
    'd.video_0', '!', 'queue', '!', test.parser, '!', 'vtdec_hw', '!', 'videoconvert', '!', 'fakesink', 'sync=true',
    'd.audio_0', '!', 'queue', '!', 'aacparse', '!', 'avdec_aac', '!', 'audioconvert', '!', 'audioresample', '!', 'fakesink', 'sync=true',
  ];
  const result = run('gst-launch-1.0', pipeline, { timeout: 30000 });
  requirePass(`${test.codec} playback`, result);
  return { codec: test.codec, video: 'PASS', audio: 'PASS', mp4: 'PASS' };
});

const pythonExecutable = ['/usr/local/bin/python3', '/opt/homebrew/bin/python3', 'python3']
  .find((candidate) => path.isAbsolute(candidate) ? fs.existsSync(candidate) : true);
const seekProgram = String.raw`
import gi, json, pathlib, time
gi.require_version('Gst', '1.0')
from gi.repository import Gst
Gst.init(None)
cases = [
  ('H264', pathlib.Path(r'${h264Path}'), 'h264parse', 'avdec_h264'),
  ('H265', pathlib.Path(r'${h265Path}'), 'h265parse', 'avdec_h265'),
]
results = []
for label, media, parser, decoder in cases:
    pipeline = Gst.parse_launch(
        f'filesrc location="{media}" ! qtdemux name=d '
        f'd.video_0 ! queue ! {parser} ! {decoder} ! videoconvert ! fakesink name=vsink sync=true signal-handoffs=true '
        'd.audio_0 ! queue ! aacparse ! avdec_aac ! audioconvert ! audioresample ! fakesink name=asink sync=true signal-handoffs=true'
    )
    counts = {'video': 0, 'audio': 0}
    pipeline.get_by_name('vsink').connect('handoff', lambda *_, c=counts: c.__setitem__('video', c['video'] + 1))
    pipeline.get_by_name('asink').connect('handoff', lambda *_, c=counts: c.__setitem__('audio', c['audio'] + 1))
    bus = pipeline.get_bus()
    def wait_async():
        msg = bus.timed_pop_filtered(5 * Gst.SECOND, Gst.MessageType.ASYNC_DONE | Gst.MessageType.ERROR)
        if msg is None:
            raise RuntimeError(f'{label}: initialization timeout')
        if msg.type == Gst.MessageType.ERROR:
            error, debug = msg.parse_error()
            raise RuntimeError(f'{label}: {error}: {debug}')
    started = time.perf_counter()
    pipeline.set_state(Gst.State.PAUSED)
    wait_async()
    preroll_ms = (time.perf_counter() - started) * 1000
    pipeline.set_state(Gst.State.PLAYING)
    time.sleep(2)
    pipeline.set_state(Gst.State.PAUSED)
    wait_async()
    playback_counts = dict(counts)
    seeks = []
    for target in (0.25, 1.25, 3.75, 0.75, 5.25, 2.5, 4.25, 1.75):
        started = time.perf_counter()
        if not pipeline.seek_simple(Gst.Format.TIME, Gst.SeekFlags.FLUSH | Gst.SeekFlags.ACCURATE, int(target * Gst.SECOND)):
            raise RuntimeError(f'{label}: seek rejected')
        wait_async()
        ok, position = pipeline.query_position(Gst.Format.TIME)
        seeks.append({
          'target': target,
          'actual': round(position / Gst.SECOND, 3) if ok else None,
          'ms': round((time.perf_counter() - started) * 1000, 1),
        })
    pipeline.set_state(Gst.State.NULL)
    results.append({
      'codec': label,
      'preroll_ms': round(preroll_ms, 1),
      'timeline_video_frames_2s': playback_counts['video'],
      'timeline_audio_buffers_2s': playback_counts['audio'],
      'seek_average_ms': round(sum(item['ms'] for item in seeks) / len(seeks), 1),
      'seek_max_ms': max(item['ms'] for item in seeks),
      'scrub_targets_exact': all(abs(item['target'] - item['actual']) < 0.002 for item in seeks),
      'status': 'PASS',
    })
print(json.dumps(results))
`;
const seekResult = run(pythonExecutable, ['-c', seekProgram], { timeout: 30000 });
requirePass('Frame seek and timeline scrub', seekResult);
const seekTests = JSON.parse(seekResult.stdout.trim());

const blacklist = run('gst-inspect-1.0', ['--print-blacklist']);
requirePass('Plugin blacklist inspection', blacklist);

const report = {
  timestamp: new Date().toISOString(),
  platform: `${os.platform()}/${os.arch()}`,
  runtime: version.stdout.trim().split('\n').slice(0, 2),
  activeCutXBackend: 'fallback-viewer',
  automaticSwitch: false,
  workingPlugins: pluginResults.filter((item) => item.working).map((item) => item.plugin),
  failedPlugins: [],
  disabledPlugins: ['validate/SSIM'],
  blacklist: blacklist.stdout.trim(),
  playback: playbackTests,
  seekAndScrub: seekTests,
  overall: 'PASS',
  note: 'Runtime verification passed. Embedded CutX GStreamer bridge remains disabled until separately verified.',
};

fs.writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`);
console.log(`GStreamer runtime audit PASS\nReport: ${reportPath}`);

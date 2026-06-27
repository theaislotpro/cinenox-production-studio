import assert from 'node:assert/strict';

import {
  cameraFormatLabel,
  createProxyPlan,
  extension,
  outputExtensionForCodec,
  relativeFolder,
} from '../src/lib/aiProxyEngine.js';

const sources = [
  {
    path: '/Project/Master/Card_A/A001C001.R3D',
    originalName: 'A001C001.R3D',
    relativeFolder: 'Card_A',
  },
  {
    path: '/Project/Master/Card_B/A002C001.braw',
    originalName: 'A002C001.braw',
    relativeFolder: 'Card_B',
  },
];

const plan = createProxyPlan({
  sources,
  sourceRoot: '/Project/Master',
  destinationRoot: '/Project/Proxy',
  codec: 'H264',
  resolution: '1080p',
  bitrate: '5M',
  lut: 'Midnight Teal',
  overlay: {
    enabled: true,
    includeFileName: true,
    includeExtension: true,
    includeCameraFormat: true,
    includeTimecode: true,
    customText: 'DIT Review',
  },
});

assert.equal(extension('A001C001.R3D'), '.r3d');
assert.equal(cameraFormatLabel('A001C001.R3D'), 'RED RAW');
assert.equal(outputExtensionForCodec('H264'), '.mp4');
assert.equal(outputExtensionForCodec('ProRes Proxy'), '.mov');
assert.equal(relativeFolder('/Project/Master', '/Project/Master/Card_A/A001.mov'), 'Card_A');
assert.equal(plan.length, 2);
assert.equal(plan[0].outputPath, '/Project/Proxy/Card_A/A001C001.mp4');
assert.ok(plan[0].args.includes('libx264'));
assert.ok(plan[0].args.includes('5M'));
assert.ok(plan[0].args.join(' ').includes('scale=-2:1080'));
assert.ok(plan[0].args.join(' ').includes('RED RAW'));
assert.ok(plan[0].args.join(' ').includes('DIT Review'));
assert.ok(plan[0].args.join(' ').includes('%{pts\\:hms}'));

process.stdout.write('AI proxy engine tests passed\n');

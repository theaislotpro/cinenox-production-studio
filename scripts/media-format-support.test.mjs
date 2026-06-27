import assert from 'node:assert/strict';
import {
  AUDIO_FORMATS,
  classifyMediaKind,
  EXPORT_CODECS,
  EXPORT_FORMATS,
  IMAGE_FORMATS,
  isAudioPath,
  isImagePath,
  isSubtitlePath,
  isVideoPath,
  PREVIEW_VIDEO_FORMATS,
  SUBTITLE_FORMATS,
  VIDEO_FORMATS,
} from '../src/lib/mediaFormatSupport.js';
import { proxyVideoExtensions } from '../src/lib/aiProxyEngine.js';

assert.equal(classifyMediaKind('sample.webm'), 'video');
assert.equal(classifyMediaKind('sample.flv'), 'video');
assert.equal(classifyMediaKind('sample.mts'), 'video');
assert.equal(classifyMediaKind('sample.m3u8'), 'video');
assert.equal(classifyMediaKind('sample.r3d'), 'raw');
assert.equal(classifyMediaKind('sample.braw'), 'raw');
assert.equal(classifyMediaKind('sample.jp2'), 'raw');
assert.equal(classifyMediaKind('sample.m4a'), 'audio');
assert.equal(classifyMediaKind('sample.alac'), 'audio');
assert.equal(classifyMediaKind('sample.ogg'), 'audio');
assert.equal(classifyMediaKind('sample.heic'), 'image');
assert.equal(classifyMediaKind('sample.ssa'), 'subtitle');
assert.equal(classifyMediaKind('sample.ttml'), 'subtitle');

assert.equal(isVideoPath('/tmp/example.webm'), true);
assert.equal(isVideoPath('/tmp/example.r3d'), true);
assert.equal(isVideoPath('/tmp/example.m3u8'), true);
assert.equal(isAudioPath('/tmp/example.opus'), true);
assert.equal(isImagePath('/tmp/example.heif'), true);
assert.equal(isSubtitlePath('/tmp/example.ssa'), true);

assert.ok(VIDEO_FORMATS.includes('webm'));
assert.ok(VIDEO_FORMATS.includes('flv'));
assert.ok(VIDEO_FORMATS.includes('mts'));
assert.ok(VIDEO_FORMATS.includes('m3u8'));
assert.ok(AUDIO_FORMATS.includes('ogg'));
assert.ok(AUDIO_FORMATS.includes('alac'));
assert.ok(IMAGE_FORMATS.includes('heic'));
assert.ok(SUBTITLE_FORMATS.includes('ssa'));
assert.ok(SUBTITLE_FORMATS.includes('ttml'));
assert.ok(PREVIEW_VIDEO_FORMATS.includes('r3d'));
assert.ok(PREVIEW_VIDEO_FORMATS.includes('jp2'));
assert.ok(proxyVideoExtensions.includes('.webm'));
assert.ok(proxyVideoExtensions.includes('.braw'));
assert.ok(EXPORT_FORMATS.includes('WEBM'));
assert.ok(EXPORT_FORMATS.includes('MPEG'));
assert.ok(EXPORT_CODECS.includes('VP9'));
assert.ok(EXPORT_CODECS.includes('MPEG2'));

console.log('media-format-support: ok');

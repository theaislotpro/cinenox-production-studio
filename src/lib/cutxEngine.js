import { AUDIO_EFFECT_DEFINITIONS, createAudioEffectDescriptor, normalizeAudioEffectName } from './audioEffects.js';
import { createTransitionDescriptor, TIMELINE_TRANSITION_DEFINITIONS, TIMELINE_TRANSITION_ORDER } from './transitionEffects.js';
import { createVideoEffectDescriptor, VIDEO_EFFECT_DEFINITIONS, VIDEO_EFFECT_ORDER } from './videoEffects.js';
import {
  AUDIO_FORMATS,
  EXPORT_CODECS,
  EXPORT_CODEC_OPTIONS_BY_FORMAT,
  EXPORT_FORMATS,
  IMAGE_FORMATS,
  LUT_FORMATS,
  RAW_FORMATS,
  SUBTITLE_FORMATS,
  THREE_D_FORMATS,
  VIDEO_FORMATS,
} from './mediaFormatSupport.js';
export { EXPORT_CODECS, EXPORT_CODEC_OPTIONS_BY_FORMAT, EXPORT_FORMATS };

const TRACK_COLOR_PALETTE = ['#4f6f72', '#456466', '#53779d', '#7f5a83', '#805a45', '#1d3544', '#2b4658', '#36586d'];

export const CNX_PROJECT_EXTENSION = '.cnx';
export const GLOBAL_MEDIA_MODULES = [
  'Media',
  'CutX',
  'CineColor',
  'AroundBlast',
  'rCreateX VFX',
  'AI Studio',
  'First Copy',
  'rDrive',
];

export const cutxPresets = {
  project: ['Cinema', 'OTT', 'YouTube', 'Broadcast', 'Social Media'],
  frameRates: [23.976, 24, 25, 29.97, 30, 50, 60, 120, 240],
  resolutions: {
    '720p': { width: 1280, height: 720 },
    '1080p': { width: 1920, height: 1080 },
    '2K': { width: 2048, height: 1080 },
    '4K': { width: 3840, height: 2160 },
    '6K': { width: 6144, height: 3160 },
    '8K': { width: 7680, height: 4320 },
  },
  colorSpaces: ['Rec709', 'DCI-P3', 'Rec2020', 'HDR10', 'Dolby Vision'],
  exportPresets: ['YouTube', 'Instagram', 'TikTok', 'Cinema', 'OTT', 'Broadcast', 'Custom'],
};

export const cutxEffects = {
  video: [
    ...VIDEO_EFFECT_ORDER,
    'Noise',
    'Drop Shadow',
  ],
  audio: [
    ...Object.keys(AUDIO_EFFECT_DEFINITIONS),
    'Panning',
    'AI Dialogue Clean',
    'Audio Sync',
  ],
  transitions: TIMELINE_TRANSITION_ORDER,
};

export function detectCutXPlatform() {
  const userAgent = typeof navigator === 'undefined' ? '' : navigator.userAgent;
  const os = /Windows/i.test(userAgent)
    ? 'Windows'
    : /Macintosh|Mac OS/i.test(userAgent)
      ? 'macOS'
      : /Linux/i.test(userAgent)
        ? 'Linux'
        : 'rDOS-ready';

  return {
    os,
    gpu: {
      nvidia: 'CUDA/NVENC/NVDEC adapter ready',
      amd: 'ROCm/AMF adapter ready',
      intel: 'Quick Sync adapter ready',
    },
    engines: {
      ffmpeg: 'external process adapter',
      openTimelineIO: 'timeline interchange adapter',
      openColorIO: 'color config adapter',
      sqlite: 'project database adapter',
      rCreateX: 'AI runtime adapter',
    },
  };
}

export function createGlobalMediaPool({ projectName = 'Untitled Feature', media = [], fps = 23.976 } = {}) {
  const assets = media.map((item, index) => normalizeMediaAsset(item, fps, projectName, index + 1));
  return {
    id: `global_pool_${cryptoId()}`,
    databasePath: `${projectName}${CNX_PROJECT_EXTENSION}/global_media_pool.sqlite`,
    modules: GLOBAL_MEDIA_MODULES,
    assets,
    bins: [],
    nextMediaSequence: assets.length + 1,
    lutLibrary: [
      {
        id: `lut_${cryptoId()}`,
        name: 'CNX Rec709 Clean',
        path: '/CiNENOX/LUTs/CNX_Rec709_Clean.cube',
        library: 'CNX LUTs',
        cube: true,
        sharedWith: ['CutX', 'CineColor', 'AroundBlast', 'rCreateX VFX', 'AI Studio'],
      },
      {
        id: `lut_${cryptoId()}`,
        name: 'CNX Midnight Teal',
        path: '/CiNENOX/LUTs/CNX_Midnight_Teal.cube',
        library: 'CNX LUTs',
        cube: true,
        sharedWith: ['CutX', 'CineColor', 'AroundBlast', 'rCreateX VFX', 'AI Studio'],
      },
    ],
    cache: {
      thumbnailRoot: `${projectName}${CNX_PROJECT_EXTENSION}/cache/thumbnails`,
      waveformRoot: `${projectName}${CNX_PROJECT_EXTENSION}/cache/waveforms`,
      proxyRoot: `${projectName}${CNX_PROJECT_EXTENSION}/cache/proxies`,
      gpuRoot: `${projectName}${CNX_PROJECT_EXTENSION}/cache/gpu`,
      diskRoot: `${projectName}${CNX_PROJECT_EXTENSION}/cache/disk`,
      memoryBudgetMb: 4096,
    },
  };
}

function normalizeBinParentId(parentId = '') {
  return String(parentId || '').trim();
}

function mediaPoolBins(project) {
  return Array.isArray(project?.globalMediaPool?.bins) ? project.globalMediaPool.bins : [];
}

function siblingBins(bins = [], parentId = '') {
  const normalizedParentId = normalizeBinParentId(parentId);
  return bins.filter((bin) => normalizeBinParentId(bin.parentId) === normalizedParentId);
}

function normalizeBinOrdering(bins = [], parentId = '') {
  siblingBins(bins, parentId)
    .sort((left, right) => {
      const orderDelta = (Number(left.order) || 0) - (Number(right.order) || 0);
      if (orderDelta !== 0) return orderDelta;
      return String(left.name || '').localeCompare(String(right.name || ''));
    })
    .forEach((bin, index) => {
      bin.order = index;
    });
}

function normalizeAllBinOrdering(bins = []) {
  const parentIds = new Set(bins.map((bin) => normalizeBinParentId(bin.parentId)));
  parentIds.add('');
  parentIds.forEach((parentId) => normalizeBinOrdering(bins, parentId));
  return bins;
}

function mediaPoolBinDescendants(bins = [], binId = '') {
  if (!binId) return new Set();
  const descendants = new Set();
  const queue = [binId];
  while (queue.length) {
    const currentId = queue.shift();
    bins.forEach((bin) => {
      if (normalizeBinParentId(bin.parentId) !== currentId || descendants.has(bin.id)) return;
      descendants.add(bin.id);
      queue.push(bin.id);
    });
  }
  return descendants;
}

function frameCount(duration, fps) {
  if (typeof duration === 'number') return Math.max(1, Math.round(duration * fps));
  if (duration === undefined || duration === null || duration === '') return 1;
  const parts = String(duration).split(':').map((part) => Number(part) || 0);
  const [hh = 0, mm = 0, ss = 0, ff = 1] = parts;
  return Math.max(1, Math.round(((hh * 3600) + (mm * 60) + ss) * fps + ff));
}

function extensionOf(name = '') {
  return name.split('.').pop()?.toLowerCase() || '';
}

function assetKind(item) {
  if (item.type) return item.type;
  const ext = extensionOf(item.name);
  if (RAW_FORMATS.includes(ext)) return 'raw';
  if (VIDEO_FORMATS.includes(ext)) return 'video';
  if (AUDIO_FORMATS.includes(ext)) return 'audio';
  if (IMAGE_FORMATS.includes(ext)) return 'image';
  if (LUT_FORMATS.includes(ext)) return 'lut';
  if (SUBTITLE_FORMATS.includes(ext)) return 'subtitle';
  if (THREE_D_FORMATS.includes(ext)) return '3d';
  return 'unknown';
}

function normalizeLookupPath(value = '') {
  return String(value || '')
    .replace(/\\/g, '/')
    .replace(/\/+/g, '/')
    .replace(/\/+$/g, '')
    .toLowerCase();
}

function textForInference(item = {}) {
  return [
    item.id,
    item.name,
    item.path,
    item.folderPath,
    item.relativePath,
    item.category,
    item.extension,
    item.metadata?.codec,
    item.metadata?.colorSpace,
    item.metadata?.json?.shot,
    item.metadata?.json?.scene,
    item.metadata?.json?.tags,
    ...(item.tags || []),
  ]
    .flat()
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
}

function categoryForKind(kind, item = {}) {
  const text = textForInference(item);
  const vfxHints = ['vfx', 'plate', 'plates', 'composite', 'compositing', 'roto', 'matte', 'mograph', 'motion graphics', 'fx', 'keying', 'cleanup', 'screen'];

  if (vfxHints.some((hint) => text.includes(hint))) return 'VFX Assets';
  if (kind === 'video') return 'Video Assets';
  if (kind === 'audio') return 'Audio Assets';
  if (kind === 'image') return 'Images';
  if (kind === 'raw') return 'RAW Files';
  if (kind === 'lut') return 'LUTs';
  if (kind === '3d') return '3D Assets';
  if (kind === 'subtitle') return 'Subtitles';
  return 'Metadata';
}

function codecForKind(kind, category = '') {
  if (category === 'VFX Assets') return 'Compositing-ready';
  if (kind === '3d') return '3D asset';
  if (kind === 'audio') return 'PCM/AAC/FLAC-ready';
  if (kind === 'raw') return 'Camera RAW';
  if (kind === 'image') return 'Image Sequence-ready';
  if (kind === 'lut') return '.cube LUT';
  if (kind === 'subtitle') return 'Subtitle text';
  return 'H264/H265/ProRes/DNxHR-ready';
}

function buildAiMetadata(item, kind, category) {
  const text = textForInference(item);
  const keywords = new Set(item.tags || []);
  const moduleHints = new Set(['CutX', 'CineColor', 'AroundBlast', 'rCreateX VFX', 'AI Studio']);

  if (category === 'VFX Assets') {
    ['vfx', 'plate', 'compositing', 'cleanup', 'matte', 'roto'].forEach((tag) => keywords.add(tag));
  }
  if (kind === '3d') {
    ['3d', 'model', 'asset'].forEach((tag) => keywords.add(tag));
  }
  if (kind === 'audio') {
    ['audio', 'dialogue', 'sound'].forEach((tag) => keywords.add(tag));
  }
  if (kind === 'subtitle') {
    ['subtitles', 'dialogue', 'text'].forEach((tag) => keywords.add(tag));
  }

  const inferredSubject = (() => {
    if (/interview|dialogue|voice|vocals/.test(text)) return 'Dialogue';
    if (/music|score|song|track/.test(text)) return 'Music';
    if (/vfx|plate|composite|comp|roto|matte/.test(text)) return 'VFX Plate';
    if (/texture|asset|model|3d/.test(text)) return '3D Asset';
    if (kind === 'audio') return 'Audio Clip';
    if (kind === 'subtitle') return 'Subtitle File';
    return kind === 'raw' ? 'Camera RAW' : 'Video Clip';
  })();

  return {
    subject: inferredSubject,
    category: category === 'VFX Assets' ? 'vfx' : kind,
    confidence: category === 'VFX Assets' ? 0.88 : 0.72,
    keywords: [...keywords],
    moduleHints: [...moduleHints],
    summary: `${inferredSubject} classified for ${category}`,
  };
}

function mediaIdForSequence(sequence) {
  return `CNX-${String(Math.max(1, sequence)).padStart(6, '0')}`;
}

export function normalizeMediaAsset(item, fps = 23.976, projectName = 'Untitled Feature', sequence = null) {
  const kind = assetKind(item);
  const category = categoryForKind(kind, item);
  const frames = Number.isFinite(Number(item.durationFrames)) && Number(item.durationFrames) > 0
    ? Math.max(1, Math.round(Number(item.durationFrames)))
    : frameCount(item.durationSeconds ?? item.duration, fps);
  const rawPath = item.path || item.filePath || item.sourcePath || item.folderPath || item.relativePath || '';
  const sourceKey = normalizeLookupPath(item.sourceKey || rawPath || item.name || item.id || mediaIdForSequence(sequence || 1));
  const id = item.id && /^CNX-\d{6}$/i.test(item.id)
    ? item.id.toUpperCase()
    : sequence ? mediaIdForSequence(sequence) : item.id || `CNX-${cryptoId()}`;
  const now = new Date().toISOString();
  return {
    id,
    name: item.name || 'Untitled Media',
    kind,
    category,
    extension: extensionOf(item.name),
    path: rawPath || `/Master/${item.name || 'Untitled'}`,
    folderPath: item.folderPath || '',
    relativePath: item.relativePath || '',
    sourceKey,
    sourcePath: rawPath || '',
    durationFrames: frames,
    frameRate: Number(item.frameRate || item.fps) || fps,
    durationSeconds: Number(item.durationSeconds) || (frames / fps),
    resolution: item.res || (kind === 'audio' ? '48000Hz' : '1920x1080'),
    thumbnail: item.thumbnail || item.img || '',
    thumbnailPath: item.thumbnailPath || '',
    waveformPath: item.waveformPath || '',
    proxyPath: item.proxyPath || null,
    offline: Boolean(item.offline),
    favorite: Boolean(item.favorite),
    binId: item.binId || '',
    tags: item.tags || [],
    linkedModules: item.linkedModules || GLOBAL_MEDIA_MODULES,
    creationDate: item.creationDate || now,
    modificationDate: item.modificationDate || now,
    aiMetadata: item.aiMetadata || buildAiMetadata(item, kind, category),
    metadata: {
      codec: codecForKind(kind, category),
      colorSpace: kind === 'raw' ? 'Camera Log' : 'Rec709',
      audioChannels: Number(item.metadata?.audioChannels ?? item.audioChannels ?? (kind === 'audio' ? 2 : 0)) || 0,
      audioSampleRate: Number(item.metadata?.audioSampleRate ?? item.audioSampleRate ?? (kind === 'audio' ? 48000 : 0)) || null,
      hasAudio: item.metadata?.hasAudio === true || item.hasAudio === true || kind === 'audio',
      json: item.metadata?.json || {},
      ai: item.metadata?.ai || item.aiMetadata || buildAiMetadata(item, kind, category),
    },
  };
}

function cryptoId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID().slice(0, 8);
  return Math.random().toString(36).slice(2, 10);
}

function clampNumber(value, min, max, fallback) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return fallback;
  return Math.max(min, Math.min(max, numeric));
}

function sanitizeAudioGain(value, fallback = 1) {
  return clampNumber(value, 0, 2, fallback);
}

function sanitizePan(value, fallback = 0) {
  return clampNumber(value, -100, 100, fallback);
}

function createAudioBusDescriptor(id, name, type = 'submix', order = 0, color = '#36586d') {
  return {
    id,
    name,
    type,
    order,
    color,
    volume: 1,
    pan: 0,
    muted: false,
    solo: false,
    sourceTrackIds: [],
  };
}

function defaultTimelineAudioState() {
  return {
    masterBusId: 'bus_master',
    buses: [
      createAudioBusDescriptor('bus_dialogue', 'Dialogue', 'submix', 0, '#3a6f8f'),
      createAudioBusDescriptor('bus_music', 'Music', 'submix', 1, '#406b54'),
      createAudioBusDescriptor('bus_sfx', 'SFX', 'submix', 2, '#755844'),
      createAudioBusDescriptor('bus_master', 'Master', 'master', 3, '#d4d7da'),
    ],
    monitoring: {
      enabled: true,
      mono: false,
      dim: false,
      muted: false,
      level: 1,
      cueBusId: null,
      outputDevice: 'System Default',
    },
    sync: {
      mode: 'timeline',
      lastSyncAt: null,
    },
    ui: {
      activeAutomationLane: 'volume',
      selectedBusId: 'bus_master',
    },
  };
}

function ensureAudioTrackState(track, masterBusId = 'bus_master', index = 0) {
  if (!track || track.type !== 'audio') return track;
  const busDefaults = ['bus_dialogue', 'bus_music', 'bus_sfx'];
  track.audio = {
    volume: sanitizeAudioGain(track.audio?.volume, 1),
    pan: sanitizePan(track.audio?.pan, 0),
    outputBusId: track.audio?.outputBusId || busDefaults[index] || masterBusId,
    automationMode: track.audio?.automationMode || 'clip',
    monitoringEnabled: track.audio?.monitoringEnabled !== false,
  };
  return track;
}

function ensureClipAudioState(clip) {
  if (!clip) return clip;
  clip.effects = normalizeVideoEffectStack(clip.effects);
  clip.audioEffects = normalizeAudioEffectStack(clip.audioEffects);
  const linkedReference = clip.audio?.sync?.referenceClipId || null;
  clip.audio = {
    volume: sanitizeAudioGain(clip.audio?.volume, 1),
    pan: sanitizePan(clip.audio?.pan, 0),
    fades: {
      inFrames: Math.max(0, Math.round(clip.audio?.fades?.inFrames || 0)),
      outFrames: Math.max(0, Math.round(clip.audio?.fades?.outFrames || 0)),
    },
    crossfade: clip.audio?.crossfade || null,
    sync: {
      mode: clip.audio?.sync?.mode || (clip.linkedGroupId ? 'linked' : 'manual'),
      status: clip.audio?.sync?.status || (clip.linkedGroupId ? 'linked' : 'free'),
      offsetFrames: Math.round(Number(clip.audio?.sync?.offsetFrames) || 0),
      referenceClipId: linkedReference,
      lastAlignedAt: clip.audio?.sync?.lastAlignedAt || null,
    },
  };
  return clip;
}

function ensureTimelineAudioState(project) {
  if (!project?.timeline) return project;
  const nextAudio = {
    ...defaultTimelineAudioState(),
    ...(project.timeline.audio || {}),
  };
  const busMap = new Map((nextAudio.buses || []).map((bus) => [bus.id, {
    ...createAudioBusDescriptor(bus.id, bus.name, bus.type, bus.order, bus.color),
    ...bus,
    volume: sanitizeAudioGain(bus.volume, 1),
    pan: sanitizePan(bus.pan, 0),
    muted: Boolean(bus.muted),
    solo: Boolean(bus.solo),
    sourceTrackIds: [],
  }]));
  ['bus_dialogue', 'bus_music', 'bus_sfx', 'bus_master'].forEach((busId, index) => {
    if (!busMap.has(busId)) {
      const defaults = defaultTimelineAudioState().buses[index];
      busMap.set(busId, defaults);
    }
  });
  nextAudio.buses = [...busMap.values()].sort((left, right) => (left.order || 0) - (right.order || 0));
  nextAudio.masterBusId = busMap.has(nextAudio.masterBusId) ? nextAudio.masterBusId : 'bus_master';
  nextAudio.monitoring = {
    ...defaultTimelineAudioState().monitoring,
    ...(nextAudio.monitoring || {}),
    enabled: nextAudio.monitoring?.enabled !== false,
    mono: Boolean(nextAudio.monitoring?.mono),
    dim: Boolean(nextAudio.monitoring?.dim),
    muted: Boolean(nextAudio.monitoring?.muted),
    level: sanitizeAudioGain(nextAudio.monitoring?.level, 1),
  };
  nextAudio.sync = {
    ...defaultTimelineAudioState().sync,
    ...(nextAudio.sync || {}),
  };
  nextAudio.ui = {
    ...defaultTimelineAudioState().ui,
    ...(nextAudio.ui || {}),
    activeAutomationLane: ['volume', 'pan'].includes(nextAudio.ui?.activeAutomationLane) ? nextAudio.ui.activeAutomationLane : 'volume',
    selectedBusId: busMap.has(nextAudio.ui?.selectedBusId) ? nextAudio.ui.selectedBusId : nextAudio.masterBusId,
  };

  const audioTracks = project.timeline.tracks.filter((track) => track.type === 'audio');
  audioTracks.forEach((track, index) => {
    ensureAudioTrackState(track, nextAudio.masterBusId, index);
  });
  project.timeline.tracks.forEach((track) => {
    (track.clips || []).forEach((clip) => ensureClipAudioState(clip));
  });

  audioTracks.forEach((track) => {
    const bus = busMap.get(track.audio?.outputBusId) || busMap.get(nextAudio.masterBusId);
    if (bus) {
      track.audio.outputBusId = bus.id;
      bus.sourceTrackIds.push(track.id);
    }
  });

  project.timeline.audio = nextAudio;
  return project;
}

function createTrack(id, type, name, order, color = null) {
  return ensureAudioTrackState({
    id,
    type,
    name,
    order,
    height: 48,
    locked: false,
    muted: false,
    solo: false,
    color: color || (type === 'video' ? '#4f6f72' : '#1d3544'),
    clips: [],
  });
}

function normalizeVideoEffectDescriptor(effect = {}, fallbackName = 'Transform') {
  const safeName = VIDEO_EFFECT_DEFINITIONS[effect?.name] ? effect.name : fallbackName;
  const base = createVideoEffectDescriptor(safeName);
  return {
    ...base,
    ...effect,
    id: effect?.id || base.id,
    name: safeName,
    enabled: effect?.enabled !== false,
    params: {
      ...base.params,
      ...(effect?.params || {}),
    },
    keyframes: Array.isArray(effect?.keyframes) ? effect.keyframes : [],
  };
}

function normalizeAudioEffectDescriptor(effect = {}, fallbackName = 'EQ') {
  const safeName = normalizeAudioEffectName(effect?.name || fallbackName);
  const base = createAudioEffectDescriptor(safeName);
  return {
    ...base,
    ...effect,
    id: effect?.id || base.id,
    name: safeName,
    enabled: effect?.enabled !== false,
    params: {
      ...base.params,
      ...(effect?.params || {}),
    },
    keyframes: Array.isArray(effect?.keyframes) ? effect.keyframes : [],
  };
}

function normalizeVideoEffectStack(effects = []) {
  return Array.isArray(effects)
    ? effects.map((effect) => normalizeVideoEffectDescriptor(effect))
    : [];
}

function normalizeAudioEffectStack(effects = []) {
  return Array.isArray(effects)
    ? effects.map((effect) => normalizeAudioEffectDescriptor(effect))
    : [];
}

function createClip({ asset, trackId, startFrame, durationFrames, type, name, linkedGroupId = null, inFrame = 0, speed = 1, metadata = {} }) {
  const sourceFrames = Math.max(1, Math.round(asset?.durationFrames || durationFrames || 240));
  const clipFrames = Math.max(1, Math.round(durationFrames || sourceFrames));
  const safeInFrame = Math.max(0, Math.min(sourceFrames - 1, Math.round(Number(inFrame) || 0)));
  const safeSpeed = Math.max(0.05, Number(speed) || 1);
  const appearance = {
    transform: {
      positionX: 0,
      positionY: 0,
      scaleX: 1,
      scaleY: 1,
      rotate: 0,
    },
    crop: {
      left: 0,
      right: 0,
      top: 0,
      bottom: 0,
    },
    opacity: 1,
  };
  return ensureClipAudioState({
    id: `clip_${cryptoId()}`,
    assetId: asset?.id || null,
    trackId,
    type: type || asset?.kind || 'video',
    name: name || asset?.name || 'Generated Clip',
    startFrame: Math.max(0, Math.round(startFrame || 0)),
    durationFrames: clipFrames,
    inFrame: safeInFrame,
    speed: safeSpeed,
    opacity: 1,
    transform: { ...appearance.transform },
    crop: { ...appearance.crop },
    appearance,
    linkedGroupId,
    effects: [],
    audioEffects: [],
    keyframes: [],
    metadata: {
      ...metadata,
      sourceDurationFramesAtInsert: sourceFrames,
      sourceFullDuration: safeInFrame === 0 && Math.round(clipFrames * safeSpeed) >= sourceFrames,
      sourceOutFrameAtInsert: Math.min(sourceFrames, safeInFrame + Math.round(clipFrames * safeSpeed)),
    },
  });
}

function isVideoLikeKind(kind) {
  return kind === 'video' || kind === 'raw';
}

function trackNumberFromId(trackId = '') {
  const match = String(trackId || '').match(/[A-Za-z]+(\d+)/);
  return Number(match?.[1] || 0);
}

function maxTrackNumber(project, type) {
  return project.timeline.tracks
    .filter((track) => track.type === type)
    .reduce((max, track) => Math.max(max, trackNumberFromId(track.id)), 0);
}

function nextTrackId(project, type) {
  const prefix = type === 'audio' ? 'A' : 'V';
  return `${prefix}${maxTrackNumber(project, type) + 1}`;
}

function pairedTrackId(project, sourceTrackId, desiredType = 'audio') {
  const exactNumber = trackNumberFromId(sourceTrackId);
  const exactId = `${desiredType === 'audio' ? 'A' : 'V'}${exactNumber}`;
  const exactTrack = findTrack(project, exactId);
  if (exactTrack?.type === desiredType) return exactTrack.id;

  const candidates = project.timeline.tracks.filter((track) => track.type === desiredType);
  if (!candidates.length) return null;

  return [...candidates].sort((left, right) => {
    const leftDistance = Math.abs(trackNumberFromId(left.id) - exactNumber);
    const rightDistance = Math.abs(trackNumberFromId(right.id) - exactNumber);
    if (leftDistance !== rightDistance) return leftDistance - rightDistance;
    return (left.order || 0) - (right.order || 0);
  })[0]?.id || null;
}

function linkedAudioShadowAsset(asset) {
  return {
    ...asset,
    kind: 'audio',
    name: String(asset?.name || 'Audio').replace(/\.[^.]+$/, '.wav'),
  };
}

function assetHasEmbeddedAudio(asset = {}) {
  if (!asset) return false;
  if (asset.kind === 'audio') return true;
  if (asset.hasAudio === true) return true;
  if (asset.metadata?.hasAudio === true) return true;
  const audioChannels = Number(asset.metadata?.audioChannels ?? asset.audioChannels ?? 0);
  return audioChannels > 0;
}

function sourceDurationFrames(asset) {
  return Math.max(1, Math.round(asset?.durationFrames || 240));
}

function isLegacyFallbackClipDuration(durationFrames, fps = 24) {
  const duration = Math.max(1, Math.round(Number(durationFrames) || 1));
  const safeFps = Math.max(1, Number(fps) || 24);
  const fallbackDurations = [
    Math.round(10 * safeFps),
    Math.round(15 * safeFps),
    24 * 8,
    24 * 9,
    24 * 13,
    24 * 18,
    240,
    360,
  ];
  return fallbackDurations.some((candidate) => Math.abs(duration - candidate) <= 2);
}

function repairLegacyShortSourceClips(project, targetAssetId = null) {
  if (!project?.timeline?.tracks?.length) return project;
  const assets = new Map(getGlobalAssets(project).map((asset) => [asset.id, asset]));
  const fps = Number(project.timeline?.frameRate || project.settings?.frameRate || 24) || 24;

  project.timeline.tracks.forEach((track) => {
    (track.clips || []).forEach((clip) => {
      if (targetAssetId && clip.assetId !== targetAssetId) return;
      const asset = assets.get(clip.assetId);
      const sourceFrames = Number(asset?.durationFrames) || 0;
      const clipFrames = Number(clip.durationFrames) || 0;
      if (!asset || sourceFrames <= 1 || clipFrames <= 0 || clipFrames >= sourceFrames - 1) return;
      if ((Number(clip.inFrame) || 0) !== 0) return;
      if (clip.metadata?.userTrimmed === true) return;

      const sourceAtInsert = Number(clip.metadata?.sourceDurationFramesAtInsert) || 0;
      const wasFallbackLength = isLegacyFallbackClipDuration(clipFrames, fps);
      const canRepair = clip.metadata?.sourceFullDuration === true
        || sourceAtInsert <= 1
        || wasFallbackLength
        || (sourceAtInsert > clipFrames && isLegacyFallbackClipDuration(clipFrames, fps));

      if (!canRepair) return;
      const speed = Math.max(0.05, Number(clip.speed) || 1);
      clip.durationFrames = Math.max(1, Math.round(sourceFrames / speed));
      clip.metadata = {
        ...(clip.metadata || {}),
        sourceDurationFramesAtInsert: sourceFrames,
        sourceFullDuration: true,
        repairedFromFallbackDuration: true,
      };
    });
  });

  return project;
}

function insertSingleClip(track, clip) {
  track.clips.push(clip);
}

function shiftTrackClipsFromFrame(track, startFrame, deltaFrames) {
  track.clips.forEach((clip) => {
    if (clip.startFrame >= startFrame) {
      clip.startFrame += deltaFrames;
    }
  });
}

function filterOverlaps(track, startFrame, endFrame) {
  track.clips = track.clips.filter((clip) => clip.startFrame + clip.durationFrames <= startFrame || clip.startFrame >= endFrame);
}

function trackHasClipOverlap(track, startFrame, endFrame) {
  return (track?.clips || []).some((clip) => (
    (Number(clip.startFrame) || 0) < endFrame
    && ((Number(clip.startFrame) || 0) + Math.max(1, Number(clip.durationFrames) || 1)) > startFrame
  ));
}

function findOpenTrackForRange(project, type = 'video', preferredTrackId = null, startFrame = 0, endFrame = 1) {
  const safeType = type === 'audio' ? 'audio' : 'video';
  const preferred = preferredTrackId ? findTrack(project, preferredTrackId) : null;
  const candidates = [
    ...(preferred && preferred.type === safeType ? [preferred] : []),
    ...(project.timeline.tracks || [])
      .filter((track) => track.type === safeType && track.id !== preferred?.id)
      .sort((left, right) => {
        const leftNumber = trackNumberFromId(left.id);
        const rightNumber = trackNumberFromId(right.id);
        if (leftNumber !== rightNumber) return leftNumber - rightNumber;
        return (left.order || 0) - (right.order || 0);
      }),
  ];
  const openTrack = candidates.find((track) => !track.locked && !trackHasClipOverlap(track, startFrame, endFrame));
  if (openTrack) return openTrack;

  const preferredIsAvailable = preferredTrackId
    && String(preferredTrackId).toUpperCase().startsWith(safeType === 'audio' ? 'A' : 'V')
    && !findTrack(project, preferredTrackId);
  return createTimelineTrackIfMissing(project, safeType, preferredIsAvailable ? preferredTrackId : nextTrackId(project, safeType));
}

function firstEditableTrack(project, type = 'video', preferredTrackId = null) {
  const preferred = preferredTrackId ? findTrack(project, preferredTrackId) : null;
  if (preferred && preferred.type === type && !preferred.locked) return preferred;
  return (project.timeline.tracks || [])
    .filter((track) => track.type === type && !track.locked)
    .sort((left, right) => {
      const leftNumber = trackNumberFromId(left.id);
      const rightNumber = trackNumberFromId(right.id);
      if (leftNumber !== rightNumber) return leftNumber - rightNumber;
      return (left.order || 0) - (right.order || 0);
    })[0] || null;
}

function sourceEditRange(asset, options = {}, timelineFps = 24) {
  const sourceFrames = sourceDurationFrames(asset);
  const sourceFps = Math.max(1, Number(asset?.frameRate || asset?.fps || timelineFps) || timelineFps || 24);
  const sourceInFrame = Math.max(0, Math.min(sourceFrames - 1, Math.round(Number(options.sourceInFrame) || 0)));
  const fallbackOut = Number.isFinite(Number(options.sourceOutFrame)) && Number(options.sourceOutFrame) > sourceInFrame
    ? Number(options.sourceOutFrame)
    : sourceFrames;
  const sourceOutFrame = Math.max(sourceInFrame + 1, Math.min(sourceFrames, Math.round(fallbackOut)));
  const selectedSourceFrames = Math.max(1, sourceOutFrame - sourceInFrame);
  const timelineDurationFrames = Math.max(1, Math.round((selectedSourceFrames / sourceFps) * Math.max(1, timelineFps || 24)));
  return {
    sourceFrames,
    sourceFps,
    sourceInFrame,
    sourceOutFrame,
    sourceDurationFrames: selectedSourceFrames,
    timelineDurationFrames,
  };
}

function applyEditPlacement(track, clip, startFrame, endFrame, editMode, durationFrames) {
  if (editMode === 'insert') shiftTrackClipsFromFrame(track, startFrame, durationFrames);
  if (editMode === 'overwrite' || editMode === 'fit-to-fill') filterOverlaps(track, startFrame, endFrame);
  insertSingleClip(track, clip);
}

function getGlobalAssets(project) {
  return project.globalMediaPool?.assets || project.mediaPool || [];
}

function syncLegacyMediaAlias(project) {
  if (project.globalMediaPool) {
    project.mediaPool = project.globalMediaPool.assets;
  }
  return project;
}

export function createCutXProject({ name = 'Untitled Feature', preset = 'Cinema', media = [] } = {}) {
  const fps = preset === 'YouTube' ? 30 : 23.976;
  const globalMediaPool = createGlobalMediaPool({ projectName: name, media, fps });
  const project = {
    id: `cnx_${cryptoId()}`,
    extension: CNX_PROJECT_EXTENSION,
    name,
    version: 1,
    dirty: false,
    autosaveAt: Date.now(),
    preset,
    databasePath: globalMediaPool.databasePath,
    settings: {
      frameRate: fps,
      resolution: cutxPresets.resolutions['4K'],
      aspectRatio: '16:9',
      colorSpace: 'Rec709',
    },
    globalMediaPool,
    mediaPool: globalMediaPool.assets,
    smartBins: [],
    activeTimelineId: null,
    timelineLibrary: [],
    timelineNavigation: [],
    timeline: {
      id: `timeline_${cryptoId()}`,
      name: 'Timeline 1',
      frameRate: fps,
      playheadFrame: 0,
      snapping: true,
      linkedSelection: true,
      magneticTimeline: true,
      view: {
        zoom: 1,
      },
      rootTimelineId: null,
      parentTimelineId: null,
      tracks: [],
      markers: [
        { id: 'mark_replace', frame: Math.round(fps * 62), color: '#d63b3b', message: 'This video replace need', status: 'pending' },
      ],
      compoundClips: [],
      nestedTimelines: [],
      audio: defaultTimelineAudioState(),
      cache: { enabled: true, status: 'dirty', dirty: true, previewFrames: [], segments: [], version: 1, frameCount: 0, generatedAt: null, updatedAt: new Date().toISOString() },
    },
    renderQueue: [],
    exportHistory: [],
    platform: detectCutXPlatform(),
  };

  project.timeline.rootTimelineId = project.timeline.id;
  ensureTimelineAudioState(project);
  syncTimelineRegistry(project);
  invalidateTimelineCache(project);
  ensureTimelineAudioState(project);
  syncTimelineRegistry(project);
  return syncLegacyMediaAlias(project);
}

export function hydrateCutXProject(source) {
  const parsed = typeof source === 'string' ? JSON.parse(source) : cloneProject(source || {});
  const loaded = parsed?.project ? { ...parsed.project, globalMediaPool: parsed.globalMediaPool || parsed.project.globalMediaPool } : parsed;
  const fallback = createCutXProject({
    name: loaded?.name || 'Recovered Project',
    preset: loaded?.preset || 'Cinema',
    media: loaded?.globalMediaPool?.assets || loaded?.mediaPool || [],
  });

  const globalMediaPool = {
    ...fallback.globalMediaPool,
    ...(loaded.globalMediaPool || {}),
    assets: Array.isArray(loaded.globalMediaPool?.assets)
      ? loaded.globalMediaPool.assets
      : Array.isArray(loaded.mediaPool)
        ? loaded.mediaPool
        : fallback.globalMediaPool.assets,
    bins: Array.isArray(loaded.globalMediaPool?.bins)
      ? loaded.globalMediaPool.bins
      : Array.isArray(loaded.mediaPoolBins)
        ? loaded.mediaPoolBins
        : fallback.globalMediaPool.bins,
    modules: Array.isArray(loaded.globalMediaPool?.modules) && loaded.globalMediaPool.modules.length
      ? loaded.globalMediaPool.modules
      : fallback.globalMediaPool.modules,
    lutLibrary: Array.isArray(loaded.globalMediaPool?.lutLibrary)
      ? loaded.globalMediaPool.lutLibrary
      : fallback.globalMediaPool.lutLibrary,
    cache: {
      ...fallback.globalMediaPool.cache,
      ...(loaded.globalMediaPool?.cache || {}),
    },
  };

  const timelineAudio = {
    ...fallback.timeline.audio,
    ...(loaded.timeline?.audio || {}),
    monitoring: {
      ...(fallback.timeline.audio?.monitoring || {}),
      ...(loaded.timeline?.audio?.monitoring || {}),
    },
    ui: {
      ...(fallback.timeline.audio?.ui || {}),
      ...(loaded.timeline?.audio?.ui || {}),
    },
  };

  const project = {
    ...fallback,
    ...loaded,
    settings: {
      ...fallback.settings,
      ...(loaded.settings || {}),
    },
    globalMediaPool,
    databasePath: globalMediaPool.databasePath || loaded.databasePath || fallback.databasePath,
    mediaPool: globalMediaPool.assets,
    smartBins: [],
    timelineLibrary: Array.isArray(loaded.timelineLibrary) ? loaded.timelineLibrary : [],
    timelineNavigation: Array.isArray(loaded.timelineNavigation) ? loaded.timelineNavigation : [],
    renderQueue: Array.isArray(loaded.renderQueue) ? loaded.renderQueue : [],
    exportHistory: Array.isArray(loaded.exportHistory) ? loaded.exportHistory : [],
    timeline: {
      ...fallback.timeline,
      ...(loaded.timeline || {}),
      view: {
        ...fallback.timeline.view,
        ...(loaded.timeline?.view || {}),
      },
      audio: timelineAudio,
      cache: {
        ...fallback.timeline.cache,
        ...(loaded.timeline?.cache || {}),
      },
      tracks: Array.isArray(loaded.timeline?.tracks) && loaded.timeline.tracks.length
        ? loaded.timeline.tracks
        : fallback.timeline.tracks,
      markers: Array.isArray(loaded.timeline?.markers) ? loaded.timeline.markers : fallback.timeline.markers,
      compoundClips: Array.isArray(loaded.timeline?.compoundClips) ? loaded.timeline.compoundClips : [],
      nestedTimelines: Array.isArray(loaded.timeline?.nestedTimelines) ? loaded.timeline.nestedTimelines : [],
    },
  };

  ensureTimelineAudioState(project);
  repairLegacyShortSourceClips(project);
  syncTimelineRegistry(project);
  invalidateTimelineCache(project, project.timeline?.cache?.status || 'dirty');
  return syncLegacyMediaAlias(project);
}

function createTimelineTrackIfMissing(project, type = 'video', preferredTrackId = null) {
  const safeType = type === 'audio' ? 'audio' : 'video';
  const preferredTrack = preferredTrackId ? findTrack(project, preferredTrackId) : null;
  if (preferredTrack && preferredTrack.type === safeType && !preferredTrack.locked) {
    return preferredTrack;
  }

  const preferredIsCompatible = preferredTrackId
    && String(preferredTrackId).toUpperCase().startsWith(safeType === 'audio' ? 'A' : 'V')
    && !findTrack(project, preferredTrackId);
  if (!preferredIsCompatible) {
    const editableTrack = firstEditableTrack(project, safeType, preferredTrackId);
    if (editableTrack) return editableTrack;
  }
  const trackId = preferredIsCompatible ? preferredTrackId : nextTrackId(project, safeType);
  const sameTypeTracks = project.timeline.tracks.filter((track) => track.type === safeType);
  const track = createTrack(
    trackId,
    safeType,
    `${safeType === 'audio' ? 'Audio' : 'Video'} ${trackNumberFromId(trackId) || sameTypeTracks.length + 1}`,
    project.timeline.tracks.length,
    TRACK_COLOR_PALETTE[sameTypeTracks.length % TRACK_COLOR_PALETTE.length],
  );
  if (safeType === 'video') {
    const firstAudioIndex = project.timeline.tracks.findIndex((item) => item.type === 'audio');
    if (firstAudioIndex >= 0) project.timeline.tracks.splice(firstAudioIndex, 0, track);
    else project.timeline.tracks.push(track);
  } else {
    project.timeline.tracks.push(track);
  }
  project.timeline.tracks.forEach((item, index) => {
    item.order = index;
  });
  return track;
}

function ensureTracksForAsset(project, asset, options = {}) {
  const assetKind = asset?.kind || 'video';
  const avMode = options.avMode || (assetKind === 'audio' ? 'audio-only' : assetHasEmbeddedAudio(asset) ? 'video+audio' : 'video-only');
  const wantsVideo = isVideoLikeKind(assetKind) && !['audio-only', 'left-audio', 'right-audio', 'mono-mix'].includes(avMode);
  const wantsAudio = assetKind === 'audio' || (assetHasEmbeddedAudio(asset) && avMode !== 'video-only');

  return {
    wantsVideo,
    wantsAudio,
    videoTrack: wantsVideo ? createTimelineTrackIfMissing(project, 'video', options.videoTrackId || options.trackId) : null,
    audioTrack: wantsAudio ? createTimelineTrackIfMissing(project, 'audio', options.audioTrackId || (assetKind === 'audio' ? options.trackId : null)) : null,
  };
}

function cloneProject(project) {
  return JSON.parse(JSON.stringify(project));
}

function sortedClips(track) {
  return [...track.clips].sort((a, b) => a.startFrame - b.startFrame);
}

function findTrack(project, trackId) {
  return project.timeline.tracks.find((track) => track.id === trackId);
}

function inferTrackTypeFromId(track = {}) {
  const trackId = String(track?.id || '').toUpperCase();
  if (trackId.startsWith('A')) return 'audio';
  if (trackId.startsWith('V')) return 'video';
  return track?.type === 'audio' ? 'audio' : 'video';
}

function inferTrackDefaultName(track = {}) {
  const trackId = String(track?.id || '').toUpperCase();
  const number = trackNumberFromId(trackId);
  const inferredType = inferTrackTypeFromId(track);
  return `${inferredType === 'audio' ? 'Audio' : 'Video'} ${number || 1}`;
}

function clipPrefersAudioLane(clip = {}, asset = null) {
  return clip?.type === 'audio' || asset?.kind === 'audio';
}

function findClip(project, clipId) {
  for (const track of project.timeline.tracks) {
    const clip = track.clips.find((item) => item.id === clipId);
    if (clip) return { track, clip };
  }
  return { track: null, clip: null };
}

function timelineLength(project) {
  return project.timeline.tracks.reduce((max, track) => (
    Math.max(max, ...track.clips.map((clip) => clip.startFrame + clip.durationFrames), 0)
  ), 0);
}

export function timelineById(project, timelineId = null) {
  if (!timelineId || project.timeline?.id === timelineId) return project.timeline;
  return (project.timelineLibrary || []).find((timeline) => timeline.id === timelineId) || project.timeline;
}

function sanitizeFileToken(value = '') {
  return String(value || 'Export')
    .trim()
    .replace(/[^a-z0-9._-]+/gi, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '') || 'Export';
}

export function normalizeExportFormat(format = 'MP4') {
  const aliases = {
    ProRes: 'MOV',
    DNxHR: 'MOV',
    DNxHD: 'MOV',
    MPEG: 'MP4',
    TS: 'MP4',
    MKV: 'MKV',
    WEBM: 'WEBM',
    'Image Sequence': 'Image Sequence',
  };
  const requested = aliases[String(format || '').trim()] || format;
  const matched = EXPORT_FORMATS.find((item) => item.toLowerCase() === String(requested || '').toLowerCase());
  return matched || 'MP4';
}

export function normalizeExportCodec(codec = 'H264') {
  const matched = EXPORT_CODECS.find((item) => item.toLowerCase() === String(codec || '').toLowerCase());
  return matched || 'H264';
}

export function resolveExportCodecForFormat(format = 'MP4', codec = 'H264') {
  const normalizedFormat = normalizeExportFormat(format);
  const normalizedCodec = normalizeExportCodec(codec);
  const allowedCodecs = EXPORT_CODEC_OPTIONS_BY_FORMAT[normalizedFormat] || EXPORT_CODECS;
  if (['DCP', 'DPX', 'EXR', 'PNG Sequence', 'TIFF Sequence', 'JPEG Sequence'].includes(normalizedFormat)) {
    return allowedCodecs[0] || normalizedCodec;
  }
  if (normalizedFormat === 'Image Sequence') {
    return allowedCodecs.includes(normalizedCodec) ? normalizedCodec : (allowedCodecs[0] || 'PNG');
  }
  if (normalizedFormat === 'Audio Only' || ['WAV', 'MP3', 'AAC'].includes(normalizedFormat)) {
    return allowedCodecs.includes(normalizedCodec) ? normalizedCodec : (allowedCodecs[0] || normalizedCodec);
  }
  if (normalizedFormat === 'WEBM') {
    return allowedCodecs.includes('AV1') ? 'AV1' : (allowedCodecs[0] || 'H264');
  }
  if (allowedCodecs.includes(normalizedCodec)) return normalizedCodec;
  return allowedCodecs[0] || 'H264';
}

export function exportExtensionForFormat(format = 'MP4', codec = 'H264') {
  const normalizedFormat = normalizeExportFormat(format);
  const normalizedCodec = normalizeExportCodec(codec);
  if (normalizedFormat === 'Image Sequence') return String(normalizedCodec || 'PNG').toLowerCase().replace(/[^a-z0-9]+/g, '');
  if (normalizedFormat === 'PNG Sequence') return 'png';
  if (normalizedFormat === 'TIFF Sequence') return 'tiff';
  if (normalizedFormat === 'JPEG Sequence') return 'jpg';
  if (normalizedFormat === 'DPX') return 'dpx';
  if (normalizedFormat === 'EXR') return 'exr';
  if (normalizedFormat === 'DCP') return 'dcp';
  if (normalizedFormat === 'Audio Only') return String(normalizedCodec || 'wav').toLowerCase().replace(/[^a-z0-9]+/g, '');
  if (normalizedFormat === 'WAV') return 'wav';
  if (normalizedFormat === 'MP3') return 'mp3';
  if (normalizedFormat === 'AAC') return 'aac';
  if (normalizedFormat === 'ProRes') return 'mov';
  if (normalizedFormat === 'DNxHR') return 'mov';
  if (normalizedFormat === 'MPEG') return 'mpg';
  return normalizedFormat.toLowerCase();
}

function presetDefaultsForExport(preset = 'YouTube') {
  switch (preset) {
    case 'First Copy':
      return { format: 'MP4', codec: 'H264' };
    case 'Master Copy':
      return { format: 'MOV', codec: 'ProRes HQ' };
    case 'Review Copy':
      return { format: 'MP4', codec: 'H264' };
    case 'Client Copy':
      return { format: 'MP4', codec: 'H265' };
    case 'Archive Copy':
      return { format: 'MOV', codec: 'ProRes 4444' };
    case 'Cinema DCP':
      return { format: 'DCP', codec: 'JPEG2000' };
    case 'Cinema':
      return { format: 'MOV', codec: 'ProRes HQ' };
    case 'Broadcast':
      return { format: 'MXF', codec: 'DNxHR' };
    case 'OTT':
      return { format: 'MOV', codec: 'H265' };
    case 'Facebook':
      return { format: 'MP4', codec: 'H264' };
    case 'WhatsApp':
      return { format: 'MP4', codec: 'H264' };
    case 'Instagram':
    case 'TikTok':
    case 'YouTube':
    default:
      return { format: 'MP4', codec: 'H264' };
  }
}

export function createRenderJobDescriptor(project, options = {}) {
  const settings = options.preset ? presetDefaultsForExport(options.preset) : null;
  const timeline = timelineById(project, options.timelineId || project.timeline?.id || null);
  const normalizedFormat = normalizeExportFormat(options.format || settings?.format || 'MP4');
  const normalizedCodec = resolveExportCodecForFormat(normalizedFormat, options.codec || settings?.codec || 'H264');
  const extension = exportExtensionForFormat(normalizedFormat, normalizedCodec);
  const outputRoot = options.outputRoot || '/Exports';
  const resolution = options.resolution || project.settings?.resolution || cutxPresets.resolutions['4K'];
  const fps = timeline?.frameRate || project.settings?.frameRate || 24;
  const timelineFrames = Math.max(1, timelineLengthFromTracks(timeline?.tracks || []));
  const rangeInFrame = Math.max(0, Math.min(timelineFrames - 1, Math.round(Number(options.inFrame) || 0)));
  const requestedOutFrame = Number.isFinite(Number(options.outFrame)) ? Math.round(Number(options.outFrame)) : timelineFrames;
  const rangeOutFrame = Math.max(rangeInFrame + 1, Math.min(timelineFrames, requestedOutFrame));
  const safeProject = sanitizeFileToken(project.name || 'CiNENOX_Project');
  const safeTimeline = sanitizeFileToken(options.outputName || timeline?.name || 'Timeline');
  const suffix = options.batchIndex ? `_${String(options.batchIndex).padStart(2, '0')}` : '';
  const fileName = `${safeProject}_${safeTimeline}${suffix}.${extension}`;
  return {
    id: options.id || `render_${cryptoId()}`,
    name: options.name || `${timeline?.name || project.timeline?.name || 'Timeline'} - ${normalizedFormat}`,
    preset: options.preset || 'Custom',
    deliveryPreset: options.deliveryPreset || options.preset || 'Custom',
    timelineId: timeline?.id || project.timeline?.id || null,
    timelineName: timeline?.name || project.timeline?.name || 'Timeline',
    format: normalizedFormat,
    codec: normalizedCodec,
    videoCodec: options.videoCodec || (['Audio Only', 'WAV', 'MP3', 'AAC'].includes(normalizedFormat) ? 'None' : normalizedCodec),
    audioCodec: options.audioCodec || (['Audio Only', 'WAV', 'MP3', 'AAC'].includes(normalizedFormat) ? normalizedCodec : 'AAC'),
    container: ['Audio Only', 'WAV', 'MP3', 'AAC'].includes(normalizedFormat)
      ? (normalizedCodec === 'PCM' || normalizedCodec === 'WAV' ? 'WAV' : normalizedCodec)
      : normalizedFormat,
    status: options.status || 'Queued',
    priority: Number(options.priority) || 1,
    progress: Math.max(0, Math.min(100, Number(options.progress) || 0)),
    etaSeconds: Math.max(1, Number(options.etaSeconds) || Math.round(timelineFrames / fps)),
    outputRoot,
    outputPath: options.outputPath || `${outputRoot.replace(/\/+$/g, '')}/${fileName}`,
    resolution,
    frameRate: fps,
    rangeMode: options.rangeMode || options.mode || 'current',
    renderMode: options.renderMode || options.backgroundRendering || 'Background',
    inFrame: rangeInFrame,
    outFrame: rangeOutFrame,
    durationFrames: rangeOutFrame - rangeInFrame,
    durationSeconds: (rangeOutFrame - rangeInFrame) / fps,
    background: options.background !== false,
    backgroundRendering: options.backgroundRendering !== false,
    aspectRatio: options.aspectRatio || 'Auto',
    colorSpace: options.colorSpace || 'Rec709',
    alpha: options.alpha || 'Off',
    proxy: options.proxy || 'On',
    subtitles: options.subtitles || 'Burn In',
    metadata: options.metadata || 'On',
    quality: options.quality || 'High',
    bitrate: options.bitrate || 'Auto',
    audioChannels: options.audioChannels || 'Stereo',
    sampleRate: options.sampleRate || '48 kHz',
    bitDepth: options.bitDepth || '24-bit',
    loudness: options.loudness || '-14 LUFS',
    normalizeAudio: options.normalizeAudio !== false,
    batchId: options.batchId || null,
    batchIndex: options.batchIndex || 0,
    useProxy: options.useProxy === true,
    includeAudio: options.includeAudio !== false,
    includeVideo: options.includeVideo !== false,
    hardware: options.hardware || 'Auto',
    error: options.error || '',
    attempts: Math.max(0, Number(options.attempts) || 0),
    maxAttempts: Math.max(1, Number(options.maxAttempts) || 2),
    createdAt: options.createdAt || new Date().toISOString(),
    startedAt: options.startedAt || null,
    completedAt: options.completedAt || null,
    submittedAt: options.submittedAt || null,
    desktopJobId: options.desktopJobId || null,
  };
}

export function createBatchRenderJobDescriptors(project, options = {}) {
  const mode = options.mode === 'all' ? 'all' : 'current';
  const batchId = options.batchId || `batch_${cryptoId()}`;
  const timelines = mode === 'all'
    ? [...new Map((project.timelineLibrary || []).map((timeline) => [timeline.id, timeline])).values()]
        .filter((timeline) => Array.isArray(timeline?.tracks) && timeline.tracks.some((track) => (track.clips || []).length))
    : [timelineById(project, options.timelineId || project.timeline?.id || null)];

  return timelines.map((timeline, index) => createRenderJobDescriptor(project, {
    ...options,
    timelineId: timeline?.id || project.timeline?.id || null,
    name: `${timeline?.name || 'Timeline'} - ${options.format || options.preset || 'Export'}`,
    batchId,
    batchIndex: index + 1,
    priority: index + 1,
  }));
}

function timelineLengthFromTracks(tracks = []) {
  return tracks.reduce((max, track) => (
    Math.max(max, ...(Array.isArray(track.clips) ? track.clips : []).map((clip) => clip.startFrame + clip.durationFrames), 0)
  ), 0);
}

function ensureTimelineCollections(project) {
  if (!Array.isArray(project.timelineLibrary)) project.timelineLibrary = [];
  if (!Array.isArray(project.timelineNavigation)) project.timelineNavigation = [];
  if (!project.activeTimelineId) project.activeTimelineId = project.timeline?.id || null;
  ensureTimelineAudioState(project);
  return project;
}

function syncTimelineRegistry(project) {
  ensureTimelineCollections(project);
  if (!project.timeline?.id) return project;
  const timelineCopy = cloneProject(project.timeline);
  const existingIndex = project.timelineLibrary.findIndex((timeline) => timeline.id === timelineCopy.id);
  if (existingIndex >= 0) project.timelineLibrary[existingIndex] = timelineCopy;
  else project.timelineLibrary.push(timelineCopy);
  project.activeTimelineId = timelineCopy.id;
  return project;
}

function invalidateTimelineCache(project, status = 'dirty') {
  if (!project.timeline) return project;
  const previous = project.timeline.cache || {};
  project.timeline.cache = {
    enabled: previous.enabled !== false,
    status,
    dirty: status !== 'ready',
    frameCount: timelineLengthFromTracks(project.timeline.tracks || []),
    generatedAt: previous.generatedAt || null,
    updatedAt: new Date().toISOString(),
    version: (previous.version || 0) + 1,
    previewFrames: Array.isArray(previous.previewFrames) ? previous.previewFrames : [],
    segments: Array.isArray(previous.segments) ? previous.segments : [],
  };
  return project;
}

function propagateNestedTimelineDuration(project, nestedTimelineId) {
  if (!nestedTimelineId) return project;
  ensureTimelineCollections(project);
  const nestedTimeline = project.timeline.id === nestedTimelineId
    ? project.timeline
    : project.timelineLibrary.find((timeline) => timeline.id === nestedTimelineId);
  if (!nestedTimeline) return project;

  const nestedDuration = Math.max(1, timelineLengthFromTracks(nestedTimeline.tracks || []));
  const updateTimeline = (timeline) => {
    if (!timeline) return;
    (timeline.tracks || []).forEach((track) => {
      (track.clips || []).forEach((clip) => {
        if (clip.metadata?.nestedTimelineId === nestedTimelineId) {
          clip.durationFrames = nestedDuration;
          clip.metadata = {
            ...(clip.metadata || {}),
            compoundDurationFrames: nestedDuration,
          };
        }
      });
    });
    if (Array.isArray(timeline.compoundClips)) {
      timeline.compoundClips = timeline.compoundClips.map((item) => (
        item.nestedTimelineId === nestedTimelineId
          ? { ...item, durationFrames: nestedDuration, updatedAt: new Date().toISOString() }
          : item
      ));
    }
  };

  updateTimeline(project.timeline);
  project.timelineLibrary.forEach(updateTimeline);
  return project;
}

function buildTimelineCacheState(project) {
  const assets = new Map(getGlobalAssets(project).map((asset) => [asset.id, asset]));
  const soloTrackIds = new Set(project.timeline.tracks.filter((track) => track.solo).map((track) => track.id));
  const segments = project.timeline.tracks.flatMap((track) => (
    (track.clips || [])
      .filter((clip) => clip.enabled !== false)
      .filter(() => !track.muted)
      .filter(() => !soloTrackIds.size || soloTrackIds.has(track.id))
      .map((clip) => {
        const asset = clip.assetId ? assets.get(clip.assetId) : null;
        return {
          clipId: clip.id,
          trackId: track.id,
          trackType: track.type,
          startFrame: clip.startFrame,
          endFrame: clip.startFrame + clip.durationFrames,
          durationFrames: clip.durationFrames,
          assetId: clip.assetId || null,
          assetName: asset?.name || clip.name,
          hasThumbnail: Boolean(asset?.thumbnail || asset?.thumbnailPath),
          hasWaveform: Boolean(asset?.waveformPath),
          hasProxy: Boolean(asset?.proxyPath),
          nestedTimelineId: clip.metadata?.nestedTimelineId || null,
          cached: Boolean(asset?.proxyPath || clip.metadata?.nestedTimelineId),
        };
      })
  )).sort((left, right) => left.startFrame - right.startFrame || left.trackId.localeCompare(right.trackId));

  return {
    enabled: true,
    status: 'ready',
    dirty: false,
    frameCount: timelineLength(project),
    generatedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    version: (project.timeline.cache?.version || 0) + 1,
    previewFrames: [...new Set(segments.flatMap((segment) => [segment.startFrame, segment.endFrame]))].slice(0, 240),
    segments,
  };
}

function registerGeneratedAsset(project, item, kind, durationFrames, sequenceOffset = 0) {
  if (!project.globalMediaPool) {
    project.globalMediaPool = createGlobalMediaPool({ projectName: project.name, media: [], fps: project.settings.frameRate });
  }
  const sequence = (project.globalMediaPool.nextMediaSequence || getGlobalAssets(project).length + 1) + sequenceOffset;
  const asset = normalizeMediaAsset({
    name: item.name,
    type: kind,
    path: item.path,
    duration: durationFrames / (project.timeline.frameRate || project.settings.frameRate || 24),
    tags: item.tags || [],
    metadata: item.metadata || {},
  }, project.settings.frameRate, project.name, sequence);
  project.globalMediaPool.assets.push(asset);
  project.globalMediaPool.nextMediaSequence = sequence + 1;
  return asset;
}

function selectedClipRefs(project, clipIds = []) {
  const selectedIds = new Set((Array.isArray(clipIds) ? clipIds : [clipIds]).filter(Boolean));
  return project.timeline.tracks.flatMap((track) => (
    (track.clips || [])
      .filter((clip) => selectedIds.has(clip.id))
      .map((clip) => ({ track, clip }))
  ));
}

function linkedClipRefs(project, clipId) {
  const { clip } = findClip(project, clipId);
  if (!clip?.linkedGroupId || project.timeline.linkedSelection === false) {
    const single = findClip(project, clipId);
    return single.clip ? [single] : [];
  }

  const refs = [];
  project.timeline.tracks.forEach((track) => {
    track.clips.forEach((item) => {
      if (item.linkedGroupId === clip.linkedGroupId) refs.push({ track, clip: item });
    });
  });
  return refs.length ? refs : [findClip(project, clipId)].filter((ref) => ref.clip);
}

function clipEnd(clip) {
  return clip.startFrame + clip.durationFrames;
}

function clampClipStart(project, refs, delta) {
  const minStart = refs.reduce((min, { clip }) => Math.min(min, clip.startFrame), Number.POSITIVE_INFINITY);
  const safeDelta = Math.max(delta, -minStart);
  return Number.isFinite(safeDelta) ? safeDelta : 0;
}

function snapDeltaForMove(project, refs, delta) {
  if (!project.timeline.snapping || !refs.length) return delta;
  const primary = refs[0];
  const nextStart = primary.clip.startFrame + delta;
  const nextEnd = clipEnd(primary.clip) + delta;
  const snapPoints = [
    0,
    project.timeline.playheadFrame || 0,
    timelineLength(project),
    ...(project.timeline.markers || []).map((marker) => marker.frame),
    ...project.timeline.tracks.flatMap((track) => (
      track.clips
        .filter((clip) => !refs.some((ref) => ref.clip.id === clip.id))
        .flatMap((clip) => [clip.startFrame, clipEnd(clip)])
    )),
  ];
  const corrections = snapPoints.flatMap((point) => [point - nextStart, point - nextEnd]);
  const nearestCorrection = corrections.reduce((best, correction) => (
    Math.abs(correction) < Math.abs(best) ? correction : best
  ), Number.POSITIVE_INFINITY);
  const zoom = Math.max(0.5, Number(project.timeline.view?.zoom) || 1);
  const thresholdFrames = Math.max(6, Math.ceil(12 / (0.92 * zoom)));
  return Math.abs(nearestCorrection) <= thresholdFrames ? delta + nearestCorrection : delta;
}

function snapFrame(project, frame, excludeIds = new Set()) {
  if (!project.timeline.snapping) return frame;
  const snapPoints = [
    0,
    project.timeline.playheadFrame || 0,
    timelineLength(project),
    ...(project.timeline.markers || []).map((marker) => marker.frame),
    ...project.timeline.tracks.flatMap((track) => (
      track.clips
        .filter((clip) => !excludeIds.has(clip.id))
        .flatMap((clip) => [clip.startFrame, clipEnd(clip)])
    )),
  ];
  const nearest = snapPoints.reduce((best, point) => (
    Math.abs(point - frame) < Math.abs(best - frame) ? point : best
  ), snapPoints[0] ?? frame);
  return Math.abs(nearest - frame) <= 6 ? nearest : frame;
}

function shiftAfter(track, frame, deltaFrames, excludeIds = new Set()) {
  track.clips.forEach((clip) => {
    if (!excludeIds.has(clip.id) && clip.startFrame >= frame) {
      clip.startFrame = Math.max(0, clip.startFrame + deltaFrames);
    }
  });
}

function resolveOverwriteOverlaps(track, activeIds) {
  const created = [];
  const removeIds = new Set();
  const activeClips = track.clips.filter((clip) => activeIds.has(clip.id));

  activeClips.forEach((activeClip) => {
    const activeStart = activeClip.startFrame;
    const activeEnd = clipEnd(activeClip);

    track.clips.forEach((clip) => {
      if (activeIds.has(clip.id) || removeIds.has(clip.id)) return;
      const otherStart = clip.startFrame;
      const otherEnd = clipEnd(clip);
      if (otherEnd <= activeStart || otherStart >= activeEnd) return;

      if (otherStart < activeStart && otherEnd > activeEnd) {
        const leftDuration = activeStart - otherStart;
        const rightDuration = otherEnd - activeEnd;
        if (leftDuration > 0) {
          clip.durationFrames = leftDuration;
        } else {
          removeIds.add(clip.id);
        }
        if (rightDuration > 0) {
          created.push({
            ...cloneProject(clip),
            id: `clip_${cryptoId()}`,
            startFrame: activeEnd,
            durationFrames: rightDuration,
            inFrame: clip.inFrame + (activeEnd - otherStart),
            linkedGroupId: clip.linkedGroupId ? `link_${cryptoId()}` : clip.linkedGroupId,
          });
        }
        return;
      }

      if (otherStart < activeStart && otherEnd > activeStart) {
        const nextDuration = activeStart - otherStart;
        if (nextDuration > 0) {
          clip.durationFrames = nextDuration;
        } else {
          removeIds.add(clip.id);
        }
        return;
      }

      if (otherStart < activeEnd && otherEnd > activeEnd) {
        const trimAmount = activeEnd - otherStart;
        const nextDuration = otherEnd - activeEnd;
        if (nextDuration > 0) {
          clip.startFrame = activeEnd;
          clip.inFrame += trimAmount;
          clip.durationFrames = nextDuration;
        } else {
          removeIds.add(clip.id);
        }
        return;
      }

      removeIds.add(clip.id);
    });
  });

  if (removeIds.size) {
    track.clips = track.clips.filter((clip) => !removeIds.has(clip.id));
  }
  if (created.length) {
    track.clips.push(...created);
  }
}

function markDirty(project) {
  ensureTimelineAudioState(project);
  repairLegacyShortSourceClips(project);
  invalidateTimelineCache(project);
  syncTimelineRegistry(project);
  propagateNestedTimelineDuration(project, project.timeline?.id);
  project.dirty = true;
  project.version += 1;
  project.autosaveAt = Date.now();
  return syncLegacyMediaAlias(project);
}

export function importMedia(project, items) {
  const next = cloneProject(project);
  if (!next.globalMediaPool) {
    next.globalMediaPool = createGlobalMediaPool({ projectName: next.name, media: next.mediaPool || [], fps: next.settings.frameRate });
  }
  const incoming = Array.isArray(items) ? items : [items];
  const assets = getGlobalAssets(next);
  const knownPaths = new Map(assets.map((asset) => [normalizeLookupPath(asset.sourceKey || asset.path || asset.filePath || asset.name), asset]));
  let sequence = next.globalMediaPool.nextMediaSequence || assets.length + 1;
  let importedCount = 0;
  incoming.forEach((item) => {
    const asset = normalizeMediaAsset(item, next.settings.frameRate, next.name, sequence);
    const key = normalizeLookupPath(asset.sourceKey || asset.path || asset.name);
    const existing = knownPaths.get(key);
    if (existing) {
      const mergedTags = [...new Set([...(existing.tags || []), ...(asset.tags || [])])];
      Object.assign(existing, {
        ...asset,
        id: existing.id,
        tags: mergedTags,
        linkedModules: [...new Set([...(existing.linkedModules || []), ...(asset.linkedModules || [])])],
        sourceKey: existing.sourceKey || asset.sourceKey,
        sourcePath: existing.sourcePath || asset.sourcePath,
        creationDate: existing.creationDate || asset.creationDate,
        modificationDate: asset.modificationDate,
        thumbnailPath: asset.thumbnailPath || existing.thumbnailPath,
        waveformPath: asset.waveformPath || existing.waveformPath,
        proxyPath: asset.proxyPath || existing.proxyPath,
        metadata: {
          ...(existing.metadata || {}),
          ...(asset.metadata || {}),
          json: {
            ...(existing.metadata?.json || {}),
            ...(asset.metadata?.json || {}),
          },
          ai: {
            ...(existing.metadata?.ai || {}),
            ...(asset.metadata?.ai || {}),
          },
        },
      });
    } else {
      next.globalMediaPool.assets.push(asset);
      knownPaths.set(key, asset);
      sequence += 1;
      importedCount += 1;
    }
  });
  next.globalMediaPool.nextMediaSequence = sequence;
  next.globalMediaPool.lastImportCount = importedCount;
  return markDirty(next);
}

export function toggleMediaFavorite(project, assetId) {
  const next = cloneProject(project);
  const assets = getGlobalAssets(next);
  const asset = assets.find((item) => item.id === assetId);
  if (!asset) return next;
  asset.favorite = !asset.favorite;
  asset.modificationDate = new Date().toISOString();
  return markDirty(next);
}

export function updateMediaAsset(project, assetId, updates = {}) {
  const next = cloneProject(project);
  const asset = getGlobalAssets(next).find((item) => item.id === assetId);
  if (!asset) return next;
  const previousDurationFrames = Math.max(1, Number(asset.durationFrames) || 1);
  Object.assign(asset, updates, { modificationDate: new Date().toISOString() });
  const nextDurationFrames = Math.max(1, Number(asset.durationFrames) || previousDurationFrames);
  if (nextDurationFrames !== previousDurationFrames) {
    next.timeline.tracks.forEach((track) => {
      track.clips.forEach((clip) => {
        const sourceDurationAtInsert = Number(clip.metadata?.sourceDurationFramesAtInsert) || 0;
        const wasCreatedAsFullSource = clip.metadata?.sourceFullDuration === true
          || (sourceDurationAtInsert > 0 && Math.abs((Number(clip.durationFrames) || 0) - sourceDurationAtInsert) <= 1)
          || (clip.metadata?.sourceFullDuration !== false && (Number(clip.durationFrames) || 0) <= previousDurationFrames);
        const isWholeSourceClip = clip.assetId === assetId
          && (Number(clip.inFrame) || 0) === 0
          && wasCreatedAsFullSource;
        if (isWholeSourceClip) {
          clip.durationFrames = nextDurationFrames;
          clip.metadata = {
            ...(clip.metadata || {}),
            sourceDurationFramesAtInsert: nextDurationFrames,
            sourceFullDuration: true,
          };
        }
      });
    });
  }
  repairLegacyShortSourceClips(next, assetId);
  return markDirty(next);
}

export function removeMediaAsset(project, assetId) {
  const next = cloneProject(project);
  const isInTimeline = next.timeline.tracks.some((track) => track.clips.some((clip) => clip.assetId === assetId));
  if (isInTimeline) return next;
  next.globalMediaPool.assets = getGlobalAssets(next).filter((asset) => asset.id !== assetId);
  return markDirty(next);
}

export function buildSmartBins(mediaPool) {
  return [
    { id: 'video', name: 'Video', count: mediaPool.filter((asset) => asset.kind === 'video').length },
    { id: 'audio', name: 'Audio', count: mediaPool.filter((asset) => asset.kind === 'audio').length },
    { id: 'image', name: 'Images', count: mediaPool.filter((asset) => asset.kind === 'image').length },
    { id: 'raw', name: 'RAW', count: mediaPool.filter((asset) => asset.kind === 'raw').length },
    { id: 'lut', name: 'LUTs', count: mediaPool.filter((asset) => asset.kind === 'lut').length },
    { id: 'vfx', name: 'VFX Assets', count: mediaPool.filter((asset) => asset.category === 'VFX Assets').length },
    { id: '3d', name: '3D Assets', count: mediaPool.filter((asset) => asset.kind === '3d').length },
    { id: 'subtitle', name: 'Subtitles', count: mediaPool.filter((asset) => asset.kind === 'subtitle').length },
    { id: 'offline', name: 'Offline', count: mediaPool.filter((asset) => asset.offline).length },
    { id: 'favorites', name: 'Favorites', count: mediaPool.filter((asset) => asset.favorite).length },
  ];
}

export function createMediaPoolBin(project, name, options = {}) {
  const trimmedName = String(name || '').trim();
  if (!trimmedName) return project;
  const next = cloneProject(project);
  if (!next.globalMediaPool) {
    next.globalMediaPool = createGlobalMediaPool({ projectName: next.name, media: next.mediaPool || [], fps: next.settings.frameRate });
  }
  const bins = mediaPoolBins(next);
  const requestedId = String(options.id || '').trim();
  const existing = bins.find((bin) => (
    (requestedId && bin.id === requestedId)
    || (
      String(bin.name || '').toLowerCase() === trimmedName.toLowerCase()
      && normalizeBinParentId(bin.parentId) === normalizeBinParentId(options.parentId)
    )
  ));
  if (existing) return next;
  const parentId = normalizeBinParentId(options.parentId);
  const siblings = siblingBins(bins, parentId)
    .sort((left, right) => (Number(left.order) || 0) - (Number(right.order) || 0));
  const insertionIndex = Number.isFinite(Number(options.index))
    ? Math.max(0, Math.min(siblings.length, Math.round(Number(options.index))))
    : siblings.length;
  siblings.forEach((bin, index) => {
    if (index >= insertionIndex) bin.order = index + 1;
  });
  bins.push({
    id: requestedId || `bin_${cryptoId()}`,
    name: trimmedName,
    parentId,
    order: insertionIndex,
    createdAt: new Date().toISOString(),
  });
  next.globalMediaPool.bins = normalizeAllBinOrdering(bins);
  return markDirty(next);
}

export function renameMediaPoolBin(project, binId, name) {
  if (!binId) return project;
  const trimmedName = String(name || '').trim();
  if (!trimmedName) return project;
  const next = cloneProject(project);
  const bins = Array.isArray(next.globalMediaPool?.bins) ? next.globalMediaPool.bins : [];
  const target = bins.find((bin) => bin.id === binId);
  if (!target) return next;
  target.name = trimmedName;
  return markDirty(next);
}

export function deleteMediaPoolBin(project, binId) {
  if (!binId) return project;
  const next = cloneProject(project);
  const bins = mediaPoolBins(next);
  const target = bins.find((bin) => bin.id === binId);
  if (!target) return next;
  const parentId = normalizeBinParentId(target.parentId);
  bins.forEach((bin) => {
    if (normalizeBinParentId(bin.parentId) === binId) {
      bin.parentId = parentId;
    }
  });
  getGlobalAssets(next).forEach((asset) => {
    if (asset.binId === binId) {
      asset.binId = '';
      asset.modificationDate = new Date().toISOString();
    }
  });
  next.globalMediaPool.bins = normalizeAllBinOrdering(bins.filter((bin) => bin.id !== binId));
  return markDirty(next);
}

export function moveMediaPoolBin(project, binId, parentId = '', index = null) {
  if (!binId) return project;
  const next = cloneProject(project);
  const bins = mediaPoolBins(next);
  const target = bins.find((bin) => bin.id === binId);
  if (!target) return next;
  const normalizedParentId = normalizeBinParentId(parentId);
  const descendants = mediaPoolBinDescendants(bins, binId);
  if (normalizedParentId === binId || descendants.has(normalizedParentId)) return next;
  const previousParentId = normalizeBinParentId(target.parentId);
  target.parentId = normalizedParentId;
  const siblings = siblingBins(bins.filter((bin) => bin.id !== binId), normalizedParentId)
    .sort((left, right) => (Number(left.order) || 0) - (Number(right.order) || 0));
  const insertionIndex = Number.isFinite(Number(index))
    ? Math.max(0, Math.min(siblings.length, Math.round(Number(index))))
    : siblings.length;
  siblings.forEach((bin, siblingIndex) => {
    if (siblingIndex >= insertionIndex) bin.order = siblingIndex + 1;
  });
  target.order = insertionIndex;
  normalizeBinOrdering(bins, previousParentId);
  next.globalMediaPool.bins = normalizeAllBinOrdering(bins);
  return markDirty(next);
}

export function assignMediaToBin(project, assetId, binId = '') {
  if (!assetId) return project;
  const next = cloneProject(project);
  const asset = getGlobalAssets(next).find((item) => item.id === assetId);
  if (!asset) return next;
  asset.binId = binId || '';
  asset.modificationDate = new Date().toISOString();
  return markDirty(next);
}

export function appendClip(project, assetId, trackId) {
  const next = cloneProject(project);
  const assets = getGlobalAssets(next);
  const asset = assets.find((item) => item.id === assetId) || assets[0];
  const track = createTimelineTrackIfMissing(next, asset?.kind === 'audio' ? 'audio' : 'video', trackId);
  if (!asset || !track || track.locked) return next;
  const lastEnd = sortedClips(track).reduce((max, clip) => Math.max(max, clip.startFrame + clip.durationFrames), 0);
  const durationFrames = sourceDurationFrames(asset);
  const linkedGroupId = isVideoLikeKind(asset.kind) && assetHasEmbeddedAudio(asset) && track.type === 'video' ? `link_${cryptoId()}` : null;
  insertSingleClip(track, createClip({ asset, trackId: track.id, startFrame: lastEnd, durationFrames, linkedGroupId }));

  if (linkedGroupId) {
    const audioTrack = createTimelineTrackIfMissing(next, 'audio', pairedTrackId(next, track.id, 'audio'));
    if (audioTrack && !audioTrack.locked) {
      insertSingleClip(
        audioTrack,
        createClip({
          asset: linkedAudioShadowAsset(asset),
          trackId: audioTrack.id,
          startFrame: lastEnd,
          durationFrames,
          type: 'audio',
          linkedGroupId,
        }),
      );
    }
  }
  return markDirty(next);
}

export function insertClip(project, assetId, trackId, startFrame) {
  const next = cloneProject(project);
  const assets = getGlobalAssets(next);
  const asset = assets.find((item) => item.id === assetId) || assets[0];
  const track = createTimelineTrackIfMissing(next, asset?.kind === 'audio' ? 'audio' : 'video', trackId);
  if (!asset || !track || track.locked) return next;
  const insertAt = snapFrame(next, Math.max(0, Math.round(Number(startFrame) || 0)));
  const durationFrames = sourceDurationFrames(asset);
  const linkedGroupId = isVideoLikeKind(asset.kind) && assetHasEmbeddedAudio(asset) && track.type === 'video' ? `link_${cryptoId()}` : null;
  shiftTrackClipsFromFrame(track, insertAt, durationFrames);
  insertSingleClip(track, createClip({ asset, trackId: track.id, startFrame: insertAt, durationFrames, linkedGroupId }));

  if (linkedGroupId) {
    const audioTrack = createTimelineTrackIfMissing(next, 'audio', pairedTrackId(next, track.id, 'audio'));
    if (audioTrack && !audioTrack.locked) {
      shiftTrackClipsFromFrame(audioTrack, insertAt, durationFrames);
      insertSingleClip(
        audioTrack,
        createClip({
          asset: linkedAudioShadowAsset(asset),
          trackId: audioTrack.id,
          startFrame: insertAt,
          durationFrames,
          type: 'audio',
          linkedGroupId,
        }),
      );
    }
  }
  return markDirty(next);
}

export function placeClip(project, assetId, trackId, startFrame, options = {}) {
  const next = cloneProject(project);
  const assets = getGlobalAssets(next);
  const asset = assets.find((item) => item.id === assetId) || assets[0];
  if (!asset) return next;

  const insertAt = snapFrame(next, Math.max(0, Math.round(Number(startFrame) || 0)));
  const durationFrames = Math.max(1, Math.round(Number(options.durationFrames) || sourceDurationFrames(asset)));
  const endFrame = insertAt + durationFrames;
  const avMode = options.avMode || (asset.kind === 'audio' ? 'audio-only' : assetHasEmbeddedAudio(asset) ? 'video+audio' : 'video-only');
  const wantsVideo = isVideoLikeKind(asset.kind) && !['audio-only', 'left-audio', 'right-audio', 'mono-mix'].includes(avMode);
  const wantsAudio = asset.kind === 'audio' || (assetHasEmbeddedAudio(asset) && avMode !== 'video-only');
  const audioOnly = asset.kind === 'audio' || (!wantsVideo && wantsAudio);
  const requestedVideoTrackId = audioOnly ? null : (options.videoTrackId || trackId || 'V1');
  const requestedAudioTrackId = options.audioTrackId || (audioOnly ? trackId : pairedTrackId(next, requestedVideoTrackId, 'audio')) || 'A1';
  const targetVideoTrack = wantsVideo ? findOpenTrackForRange(next, 'video', requestedVideoTrackId, insertAt, endFrame) : null;
  const targetAudioTrack = wantsAudio
    ? findOpenTrackForRange(
      next,
      'audio',
      audioOnly ? requestedAudioTrackId : (pairedTrackId(next, targetVideoTrack?.id, 'audio') || requestedAudioTrackId),
      insertAt,
      endFrame,
    )
    : null;
  const linkedGroupId = wantsVideo && wantsAudio && targetVideoTrack && targetAudioTrack ? `link_${cryptoId()}` : null;

  if (wantsVideo && targetVideoTrack && !targetVideoTrack.locked) {
    insertSingleClip(targetVideoTrack, createClip({
      asset,
      trackId: targetVideoTrack.id,
      startFrame: insertAt,
      durationFrames,
      linkedGroupId,
      metadata: {
        ...(options.metadata || {}),
        sourceFullDuration: true,
        avMode,
        placementMode: 'drop-place',
      },
    }));
  }

  if (wantsAudio && targetAudioTrack && !targetAudioTrack.locked) {
    const audioAsset = asset.kind === 'audio' ? asset : linkedAudioShadowAsset(asset);
    insertSingleClip(targetAudioTrack, createClip({
      asset: audioAsset,
      trackId: targetAudioTrack.id,
      startFrame: insertAt,
      durationFrames,
      type: 'audio',
      linkedGroupId,
      metadata: {
        ...(options.metadata || {}),
        sourceFullDuration: true,
        avMode,
        placementMode: 'drop-place',
      },
    }));
  }

  next.timeline.playheadFrame = insertAt;
  return markDirty(next);
}

export function overwriteClip(project, assetId, trackId, startFrame) {
  const next = cloneProject(project);
  const assets = getGlobalAssets(next);
  const asset = assets.find((item) => item.id === assetId) || assets[0];
  const track = createTimelineTrackIfMissing(next, asset?.kind === 'audio' ? 'audio' : 'video', trackId);
  if (!asset || !track || track.locked) return next;
  const overwriteAt = snapFrame(next, Math.max(0, Math.round(Number(startFrame) || 0)));
  const durationFrames = sourceDurationFrames(asset);
  const endFrame = overwriteAt + durationFrames;
  const linkedGroupId = isVideoLikeKind(asset.kind) && assetHasEmbeddedAudio(asset) && track.type === 'video' ? `link_${cryptoId()}` : null;
  filterOverlaps(track, overwriteAt, endFrame);
  insertSingleClip(track, createClip({ asset, trackId: track.id, startFrame: overwriteAt, durationFrames, linkedGroupId }));

  if (linkedGroupId) {
    const audioTrack = createTimelineTrackIfMissing(next, 'audio', pairedTrackId(next, track.id, 'audio'));
    if (audioTrack && !audioTrack.locked) {
      filterOverlaps(audioTrack, overwriteAt, endFrame);
      insertSingleClip(
        audioTrack,
        createClip({
          asset: linkedAudioShadowAsset(asset),
          trackId: audioTrack.id,
          startFrame: overwriteAt,
          durationFrames,
          type: 'audio',
          linkedGroupId,
        }),
      );
    }
  }
  return markDirty(next);
}

export function sourceEditClip(project, options = {}) {
  const next = cloneProject(project);
  const assets = getGlobalAssets(next);
  const asset = assets.find((item) => item.id === options.assetId) || assets[0];
  if (!asset) return next;

  const timelineFps = Math.max(1, Number(next.timeline?.frameRate || next.settings?.frameRate || 24) || 24);
  const range = sourceEditRange(asset, options, timelineFps);
  const editMode = options.editMode || 'insert';
  const avMode = options.avMode || (asset.kind === 'audio' ? 'audio-only' : assetHasEmbeddedAudio(asset) ? 'video+audio' : 'video-only');
  const wantsVideo = isVideoLikeKind(asset.kind) && !['audio-only', 'left-audio', 'right-audio', 'mono-mix'].includes(avMode);
  const wantsAudio = asset.kind === 'audio' || (assetHasEmbeddedAudio(asset) && avMode !== 'video-only');
  const audioOnly = asset.kind === 'audio' || (!wantsVideo && wantsAudio);
  const targetVideoTrack = wantsVideo ? createTimelineTrackIfMissing(next, 'video', options.trackId || options.videoTrackId) : null;
  const targetAudioTrack = wantsAudio ? createTimelineTrackIfMissing(next, 'audio', options.audioTrackId || (audioOnly ? options.trackId : null) || pairedTrackId(next, targetVideoTrack?.id, 'audio')) : null;
  const primaryTrack = audioOnly ? targetAudioTrack : targetVideoTrack;
  if (!primaryTrack) return next;

  const timelineIn = Number.isFinite(Number(options.timelineInFrame)) ? Math.max(0, Math.round(Number(options.timelineInFrame))) : null;
  const timelineOut = Number.isFinite(Number(options.timelineOutFrame)) ? Math.max(0, Math.round(Number(options.timelineOutFrame))) : null;
  const selectedClipId = options.targetClipId || options.replaceClipId || null;
  const selectedRef = selectedClipId ? findClip(next, selectedClipId) : { track: null, clip: null };
  const startFrame = editMode === 'append'
    ? sortedClips(primaryTrack).reduce((max, clip) => Math.max(max, clip.startFrame + clip.durationFrames), 0)
    : editMode === 'replace' && selectedRef.clip
      ? selectedRef.clip.startFrame
      : timelineIn !== null
        ? timelineIn
        : Math.max(0, Math.round(Number(options.startFrame ?? next.timeline.playheadFrame ?? 0) || 0));
  const requestedTimelineDuration = editMode === 'fit-to-fill' && timelineIn !== null && timelineOut !== null && timelineOut > timelineIn
    ? timelineOut - timelineIn
    : editMode === 'replace' && selectedRef.clip
      ? Math.max(1, selectedRef.clip.durationFrames)
      : range.timelineDurationFrames;
  const speed = Math.max(0.05, range.timelineDurationFrames / Math.max(1, requestedTimelineDuration));
  const durationFrames = Math.max(1, requestedTimelineDuration);
  const endFrame = startFrame + durationFrames;
  const linkedGroupId = wantsVideo && wantsAudio && targetAudioTrack ? `link_${cryptoId()}` : null;
  const sharedMetadata = {
    sourceInFrame: range.sourceInFrame,
    sourceOutFrame: range.sourceOutFrame,
    sourceEditMode: editMode,
    avMode,
    audioChannelMode: ['left-audio', 'right-audio', 'mono-mix'].includes(avMode) ? avMode : 'stereo',
    separateAudioTracks: avMode === 'separate-audio',
    fitToFill: editMode === 'fit-to-fill',
  };

  if (editMode === 'replace' && selectedRef.clip) {
    const groupId = selectedRef.clip.linkedGroupId;
    const replaceRefs = groupId ? linkedClipRefs(next, selectedRef.clip.id) : [selectedRef];
    replaceRefs.forEach(({ track, clip }) => {
      if (!track || !clip || track.locked) return;
      const clipWantsAudio = track.type === 'audio';
      const clipWantsVideo = track.type === 'video';
      if ((clipWantsVideo && !wantsVideo) || (clipWantsAudio && !wantsAudio)) {
        track.clips = track.clips.filter((item) => item.id !== clip.id);
        return;
      }
      const replacementAsset = clipWantsAudio && asset.kind !== 'audio' ? linkedAudioShadowAsset(asset) : asset;
      clip.assetId = replacementAsset.id;
      clip.name = clipWantsAudio && asset.kind !== 'audio'
        ? String(asset.name || 'Audio').replace(/\.[^.]+$/, '.wav')
        : asset.name;
      clip.type = clipWantsAudio ? 'audio' : asset.kind;
      clip.inFrame = range.sourceInFrame;
      clip.durationFrames = durationFrames;
      clip.speed = speed;
      clip.metadata = {
        ...(clip.metadata || {}),
        ...sharedMetadata,
        sourceDurationFramesAtInsert: range.sourceFrames,
        sourceOutFrameAtInsert: range.sourceOutFrame,
        sourceFullDuration: range.sourceInFrame === 0 && range.sourceOutFrame >= range.sourceFrames,
      };
    });
    next.timeline.playheadFrame = startFrame;
    return markDirty(next);
  }

  if (wantsVideo && targetVideoTrack) {
    applyEditPlacement(
      targetVideoTrack,
      createClip({
        asset,
        trackId: targetVideoTrack.id,
        startFrame,
        durationFrames,
        linkedGroupId,
        inFrame: range.sourceInFrame,
        speed,
        metadata: sharedMetadata,
      }),
      startFrame,
      endFrame,
      editMode,
      durationFrames,
    );
  }

  if (wantsAudio && targetAudioTrack) {
    const audioAsset = asset.kind === 'audio' ? asset : linkedAudioShadowAsset(asset);
    applyEditPlacement(
      targetAudioTrack,
      createClip({
        asset: audioAsset,
        trackId: targetAudioTrack.id,
        startFrame,
        durationFrames,
        type: 'audio',
        linkedGroupId,
        inFrame: range.sourceInFrame,
        speed,
        metadata: sharedMetadata,
      }),
      startFrame,
      endFrame,
      editMode,
      durationFrames,
    );
  }

  next.timeline.playheadFrame = startFrame;
  return markDirty(next);
}

export function replaceClip(project, clipId, assetId) {
  const next = cloneProject(project);
  const assets = getGlobalAssets(next);
  const asset = assets.find((item) => item.id === assetId) || assets[0];
  const { clip } = findClip(next, clipId);
  if (!asset || !clip) return next;
  clip.assetId = asset.id;
  clip.name = asset.name;
  clip.type = asset.kind;
  clip.durationFrames = Math.min(clip.durationFrames, asset.durationFrames);
  return markDirty(next);
}

export function splitClip(project, clipId, frame) {
  const next = cloneProject(project);
  const refs = linkedClipRefs(next, clipId);
  const primary = refs[0]?.clip;
  if (!primary) return next;
  const splitAt = Math.round(frame ?? primary.startFrame + Math.floor(primary.durationFrames / 2));
  let didSplit = false;
  const leftGroupId = primary.linkedGroupId ? `link_${cryptoId()}` : primary.linkedGroupId;
  const rightGroupId = primary.linkedGroupId ? `link_${cryptoId()}` : primary.linkedGroupId;

  refs.forEach(({ track, clip }) => {
    if (!track || !clip || track.locked) return;
    if (splitAt <= clip.startFrame || splitAt >= clipEnd(clip)) return;
    const originalEnd = clipEnd(clip);
    const leftDuration = splitAt - clip.startFrame;
    const rightDuration = originalEnd - splitAt;
    const rightClip = {
      ...cloneProject(clip),
      id: `clip_${cryptoId()}`,
      startFrame: splitAt,
      durationFrames: rightDuration,
      inFrame: clip.inFrame + leftDuration,
      name: `${clip.name} split`,
      linkedGroupId: rightGroupId,
      metadata: {
        ...(clip.metadata || {}),
        sourceFullDuration: false,
        sourceOutFrameAtInsert: clip.inFrame + leftDuration + rightDuration,
        userTrimmed: true,
        splitFromClipId: clip.id,
      },
    };
    if (leftGroupId) clip.linkedGroupId = leftGroupId;
    clip.durationFrames = leftDuration;
    clip.metadata = {
      ...(clip.metadata || {}),
      sourceFullDuration: false,
      sourceOutFrameAtInsert: clip.inFrame + leftDuration,
      userTrimmed: true,
    };
    track.clips.push(rightClip);
    didSplit = true;
  });

  if (!didSplit) return next;
  next.timeline.playheadFrame = splitAt;
  return markDirty(next);
}

export function splitClipAtFrames(project, clipId, frames = []) {
  const { track, clip } = findClip(project, clipId);
  if (!track || !clip) return project;
  const targetFrames = [...new Set((Array.isArray(frames) ? frames : [frames]).map((value) => Math.round(Number(value) || 0)))]
    .filter((value) => value > clip.startFrame && value < clip.startFrame + clip.durationFrames)
    .sort((left, right) => left - right);

  let next = project;
  targetFrames.forEach((targetFrame) => {
    const currentTrack = next.timeline.tracks.find((item) => item.id === track.id);
    const currentClip = (currentTrack?.clips || []).find((item) => (
      item.enabled !== false
      && targetFrame > item.startFrame
      && targetFrame < item.startFrame + item.durationFrames
      && item.assetId === clip.assetId
    )) || (currentTrack?.clips || []).find((item) => (
      targetFrame > item.startFrame
      && targetFrame < item.startFrame + item.durationFrames
    ));
    if (currentClip) {
      next = splitClip(next, currentClip.id, targetFrame);
    }
  });
  return next;
}

export function rippleDeleteClip(project, clipId) {
  const next = cloneProject(project);
  const refs = linkedClipRefs(next, clipId).filter(({ track }) => track && !track.locked);
  if (!refs.length) return next;
  const removeIds = new Set(refs.map(({ clip }) => clip.id));
  const byTrack = new Map();
  refs.forEach(({ track, clip }) => {
    const current = byTrack.get(track.id) || { track, start: clip.startFrame, duration: clip.durationFrames };
    current.start = Math.min(current.start, clip.startFrame);
    current.duration = Math.max(current.duration, clip.durationFrames);
    byTrack.set(track.id, current);
  });

  next.timeline.tracks.forEach((track) => {
    const affected = byTrack.get(track.id);
    if (!affected) return;
    track.clips = track.clips.filter((item) => !removeIds.has(item.id));
    shiftAfter(track, affected.start + affected.duration, -affected.duration, removeIds);
  });
  next.timeline.playheadFrame = Math.min(...refs.map(({ clip }) => clip.startFrame));
  return markDirty(next);
}

export function deleteClip(project, clipId) {
  const next = cloneProject(project);
  const refs = linkedClipRefs(next, clipId).filter(({ track }) => track && !track.locked);
  if (!refs.length) return next;
  const removeIds = new Set(refs.map(({ clip }) => clip.id));
  next.timeline.tracks.forEach((track) => {
    track.clips = track.clips.filter((clip) => !removeIds.has(clip.id));
  });
  return markDirty(next);
}

export function deleteClipSelection(project, clipIds = [], ripple = false) {
  const next = cloneProject(project);
  const requestedIds = new Set((Array.isArray(clipIds) ? clipIds : [clipIds]).filter(Boolean));
  if (!requestedIds.size) return next;

  const refsById = new Map();
  requestedIds.forEach((clipId) => {
    linkedClipRefs(next, clipId)
      .filter(({ track }) => track && !track.locked)
      .forEach((ref) => refsById.set(ref.clip.id, ref));
  });
  const refs = [...refsById.values()];
  if (!refs.length) return next;
  const removeIds = new Set(refs.map(({ clip }) => clip.id));
  const intervalsByTrack = new Map();

  refs.forEach(({ track, clip }) => {
    const intervals = intervalsByTrack.get(track.id) || [];
    intervals.push({ start: clip.startFrame, end: clipEnd(clip) });
    intervalsByTrack.set(track.id, intervals);
  });

  next.timeline.tracks.forEach((track) => {
    const intervals = (intervalsByTrack.get(track.id) || [])
      .sort((left, right) => left.start - right.start)
      .reduce((merged, interval) => {
        const previous = merged[merged.length - 1];
        if (previous && interval.start <= previous.end) previous.end = Math.max(previous.end, interval.end);
        else merged.push({ ...interval });
        return merged;
      }, []);
    if (!intervals.length) return;
    track.clips = track.clips.filter((clip) => !removeIds.has(clip.id));
    if (!ripple) return;
    track.clips.forEach((clip) => {
      const shift = intervals
        .filter((interval) => interval.end <= clip.startFrame)
        .reduce((total, interval) => total + (interval.end - interval.start), 0);
      if (shift) clip.startFrame = Math.max(0, clip.startFrame - shift);
    });
  });

  next.timeline.playheadFrame = Math.min(...refs.map(({ clip }) => clip.startFrame));
  return markDirty(next);
}

export function duplicateClip(project, clipId, frameOffset = 12) {
  const next = cloneProject(project);
  const refs = linkedClipRefs(next, clipId).filter(({ track }) => track && !track.locked);
  if (!refs.length) return next;
  const nextGroupId = refs[0].clip.linkedGroupId ? `link_${cryptoId()}` : null;
  refs.forEach(({ track, clip }) => {
    const copy = cloneProject(clip);
    copy.id = `clip_${cryptoId()}`;
    copy.startFrame = Math.max(0, clipEnd(clip) + Math.max(0, Math.round(frameOffset)));
    copy.linkedGroupId = nextGroupId;
    copy.name = `${clip.name} copy`;
    track.clips.push(copy);
  });
  next.timeline.playheadFrame = clipEnd(refs[0].clip) + Math.max(0, Math.round(frameOffset));
  return markDirty(next);
}

export function duplicateClipTo(project, clipId, deltaFrames = 0, targetTrackId = null) {
  const next = cloneProject(project);
  const refs = linkedClipRefs(next, clipId).filter(({ track }) => track && !track.locked);
  if (!refs.length) return next;

  let delta = Math.round(deltaFrames || 0);
  delta = clampClipStart(next, refs, delta);
  delta = snapDeltaForMove(next, refs, delta);

  const primaryTargetTrack = targetTrackId ? findTrack(next, targetTrackId) : null;
  const canChangeTrack = primaryTargetTrack
    && !primaryTargetTrack.locked
    && primaryTargetTrack.type === refs[0].track.type;
  const nextGroupId = refs[0].clip.linkedGroupId ? `link_${cryptoId()}` : null;
  const createdIdsByTrack = new Map();

  refs.forEach(({ track, clip }) => {
    let destinationTrack = track;
    if (canChangeTrack && clip.id === clipId) {
      destinationTrack = primaryTargetTrack;
    } else if (canChangeTrack && primaryTargetTrack.type === 'video' && clip.type === 'audio') {
      const audioTrackId = pairedTrackId(next, primaryTargetTrack.id, 'audio');
      const pairedTrack = audioTrackId ? findTrack(next, audioTrackId) : null;
      if (pairedTrack && !pairedTrack.locked) destinationTrack = pairedTrack;
    }
    if (!destinationTrack || destinationTrack.type !== track.type) destinationTrack = track;

    const copy = cloneProject(clip);
    copy.id = `clip_${cryptoId()}`;
    copy.startFrame = Math.max(0, clip.startFrame + delta);
    copy.trackId = destinationTrack.id;
    copy.linkedGroupId = nextGroupId;
    copy.name = `${clip.name} copy`;
    destinationTrack.clips.push(copy);

    const ids = createdIdsByTrack.get(destinationTrack.id) || new Set();
    ids.add(copy.id);
    createdIdsByTrack.set(destinationTrack.id, ids);
  });

  next.timeline.tracks.forEach((track) => {
    const activeIds = createdIdsByTrack.get(track.id);
    if (activeIds?.size) resolveOverwriteOverlaps(track, activeIds);
  });
  next.timeline.playheadFrame = Math.max(0, refs[0].clip.startFrame + delta);
  return markDirty(next);
}

export function pasteClipSnapshot(project, snapshots, startFrame = null) {
  const next = cloneProject(project);
  const clips = Array.isArray(snapshots) ? snapshots : [];
  if (!clips.length) return next;
  const earliestStart = Math.min(...clips.map((item) => Number(item.clip?.startFrame || 0)));
  const pasteAt = Math.max(0, Math.round(startFrame ?? next.timeline.playheadFrame ?? 0));
  const groupMap = new Map();

  clips.forEach((item) => {
    const track = findTrack(next, item.trackId);
    if (!track || track.locked || !item.clip) return;
    const copy = cloneProject(item.clip);
    copy.id = `clip_${cryptoId()}`;
    copy.startFrame = pasteAt + (copy.startFrame - earliestStart);
    if (copy.linkedGroupId) {
      if (!groupMap.has(copy.linkedGroupId)) groupMap.set(copy.linkedGroupId, `link_${cryptoId()}`);
      copy.linkedGroupId = groupMap.get(copy.linkedGroupId);
    }
    track.clips.push(copy);
  });
  next.timeline.playheadFrame = pasteAt;
  return markDirty(next);
}

export function renameClip(project, clipId, name) {
  const next = cloneProject(project);
  const { clip } = findClip(next, clipId);
  const safeName = String(name || '').trim();
  if (!clip || !safeName) return next;
  clip.name = safeName;
  return markDirty(next);
}

export function toggleClipEnabled(project, clipId) {
  const next = cloneProject(project);
  const refs = linkedClipRefs(next, clipId);
  if (!refs.length) return next;
  const enabled = refs[0].clip.enabled === false;
  refs.forEach(({ clip }) => {
    clip.enabled = enabled;
  });
  return markDirty(next);
}

export function freezeFrameClip(project, clipId) {
  const next = cloneProject(project);
  const refs = linkedClipRefs(next, clipId);
  if (!refs.length) return next;
  refs.forEach(({ clip }) => {
    clip.freezeFrame = Math.max(0, clip.inFrame || 0);
    clip.speed = 0;
  });
  return markDirty(next);
}

export function reverseClip(project, clipId) {
  const next = cloneProject(project);
  const refs = linkedClipRefs(next, clipId).filter(({ track }) => track && !track.locked);
  if (!refs.length) return next;
  refs.forEach(({ clip }) => {
    clip.reversed = clip.reversed !== true;
    clip.metadata = {
      ...(clip.metadata || {}),
      playbackDirection: clip.reversed ? 'reverse' : 'forward',
    };
  });
  next.timeline.playheadFrame = refs[0].clip.startFrame;
  return markDirty(next);
}

export function setClipSpeed(project, clipId, speedPercent = 100) {
  const next = cloneProject(project);
  const refs = linkedClipRefs(next, clipId).filter(({ track }) => track && !track.locked);
  const nextSpeed = Math.max(0.05, Math.min(32, (Number(speedPercent) || 100) / 100));
  if (!refs.length) return next;
  refs.forEach(({ clip }) => {
    const sourceSegmentFrames = Math.max(1, Math.round((clip.durationFrames || 1) * Math.max(0.05, Number(clip.speed) || 1)));
    clip.speed = Number(nextSpeed.toFixed(4));
    clip.durationFrames = Math.max(1, Math.round(sourceSegmentFrames / nextSpeed));
  });
  next.timeline.playheadFrame = refs[0].clip.startFrame;
  return markDirty(next);
}

export function setClipAppearance(project, clipId, updates = {}) {
  const next = cloneProject(project);
  const { clip } = findClip(next, clipId);
  if (!clip) return next;

  const currentAppearance = clip.appearance || {};
  const currentTransform = currentAppearance.transform || clip.transform || {};
  const currentCrop = currentAppearance.crop || clip.crop || {};

  const nextTransform = {
    positionX: Math.max(-1, Math.min(1, Number(updates.transform?.positionX ?? updates.positionX ?? currentTransform.positionX ?? 0) || 0)),
    positionY: Math.max(-1, Math.min(1, Number(updates.transform?.positionY ?? updates.positionY ?? currentTransform.positionY ?? 0) || 0)),
    scaleX: Math.max(0.2, Math.min(3, Number(updates.transform?.scaleX ?? updates.scaleX ?? currentTransform.scaleX ?? 1) || 1)),
    scaleY: Math.max(0.2, Math.min(3, Number(updates.transform?.scaleY ?? updates.scaleY ?? currentTransform.scaleY ?? 1) || 1)),
    rotate: Math.max(-180, Math.min(180, Number(updates.transform?.rotate ?? updates.rotate ?? currentTransform.rotate ?? 0) || 0)),
  };
  const nextCrop = {
    left: Math.max(0, Math.min(0.45, Number(updates.crop?.left ?? updates.left ?? currentCrop.left ?? 0) || 0)),
    right: Math.max(0, Math.min(0.45, Number(updates.crop?.right ?? updates.right ?? currentCrop.right ?? 0) || 0)),
    top: Math.max(0, Math.min(0.45, Number(updates.crop?.top ?? updates.top ?? currentCrop.top ?? 0) || 0)),
    bottom: Math.max(0, Math.min(0.45, Number(updates.crop?.bottom ?? updates.bottom ?? currentCrop.bottom ?? 0) || 0)),
  };
  const nextOpacity = Math.max(0, Math.min(1, Number(updates.opacity ?? currentAppearance.opacity ?? clip.opacity ?? 1) || 0));
  const nextColor = String(updates.color ?? currentAppearance.color ?? clip.color ?? '').match(/#[0-9a-f]{6}/i)?.[0] || '';

  clip.transform = nextTransform;
  clip.crop = nextCrop;
  clip.opacity = nextOpacity;
  clip.color = nextColor;
  clip.appearance = {
    ...currentAppearance,
    transform: nextTransform,
    crop: nextCrop,
    opacity: nextOpacity,
    color: nextColor,
  };
  return markDirty(next);
}

export function toggleClipFlag(project, clipId, color = '#f0d06a', label = 'Flagged') {
  const next = cloneProject(project);
  const refs = linkedClipRefs(next, clipId);
  if (!refs.length) return next;
  const hasSameFlag = refs.every(({ clip }) => clip.flag?.color === color);
  refs.forEach(({ clip }) => {
    clip.flag = hasSameFlag ? null : {
      color,
      label,
      updatedAt: new Date().toISOString(),
    };
  });
  return markDirty(next);
}

export function addTimelineTrack(project, type = 'video') {
  const next = cloneProject(project);
  const safeType = type === 'audio' ? 'audio' : 'video';
  const sameTypeTracks = next.timeline.tracks.filter((track) => track.type === safeType);
  const track = createTrack(
    nextTrackId(next, safeType),
    safeType,
    `${safeType === 'video' ? 'Video' : 'Audio'} ${sameTypeTracks.length + 1}`,
    next.timeline.tracks.length,
    TRACK_COLOR_PALETTE[sameTypeTracks.length % TRACK_COLOR_PALETTE.length],
  );
  const firstAudioIndex = next.timeline.tracks.findIndex((item) => item.type === 'audio');
  if (safeType === 'video' && firstAudioIndex >= 0) next.timeline.tracks.splice(firstAudioIndex, 0, track);
  else next.timeline.tracks.push(track);
  next.timeline.tracks.forEach((item, index) => {
    item.order = index;
  });
  return markDirty(next);
}

export function deleteEmptyTimelineTracks(project) {
  const next = cloneProject(project);
  const typeCounts = {
    video: next.timeline.tracks.filter((track) => track.type === 'video').length,
    audio: next.timeline.tracks.filter((track) => track.type === 'audio').length,
  };
  next.timeline.tracks = next.timeline.tracks.filter((track) => {
    if (track.clips.length || typeCounts[track.type] <= 1) return true;
    typeCounts[track.type] -= 1;
    return false;
  });
  next.timeline.tracks.forEach((track, index) => {
    track.order = index;
  });
  return markDirty(next);
}

export function deleteTimelineTrack(project, trackId) {
  const next = cloneProject(project);
  const track = findTrack(next, trackId);
  if (!track) return next;
  const sameTypeTracks = next.timeline.tracks.filter((item) => item.type === track.type);
  if (sameTypeTracks.length <= 1) return next;
  next.timeline.tracks = next.timeline.tracks.filter((item) => item.id !== trackId);
  next.timeline.tracks.forEach((item, index) => {
    item.order = index;
  });
  return markDirty(next);
}

export function addEffect(project, clipId, effectName, params = {}) {
  const next = cloneProject(project);
  const { clip } = findClip(next, clipId);
  if (clip) {
    if (clip.type === 'audio') {
      const descriptor = normalizeAudioEffectDescriptor({
        ...createAudioEffectDescriptor(effectName),
        params: {
          ...createAudioEffectDescriptor(effectName).params,
          ...(params || {}),
        },
      }, effectName || 'EQ');
      clip.audioEffects = [...normalizeAudioEffectStack(clip.audioEffects), descriptor];
    } else {
      const descriptor = normalizeVideoEffectDescriptor({
        ...createVideoEffectDescriptor(effectName),
        params: {
          ...createVideoEffectDescriptor(effectName).params,
          ...(params || {}),
        },
      }, effectName || 'Transform');
      clip.effects = [...normalizeVideoEffectStack(clip.effects), descriptor];
    }
  }
  return markDirty(next);
}

function moveEffectInStack(effects = [], effectId, direction = 'down') {
  const list = Array.isArray(effects) ? [...effects] : [];
  const index = list.findIndex((effect) => effect.id === effectId);
  if (index < 0) return list;
  const targetIndex = direction === 'up' ? index - 1 : index + 1;
  if (targetIndex < 0 || targetIndex >= list.length) return list;
  const [moved] = list.splice(index, 1);
  list.splice(targetIndex, 0, moved);
  return list;
}

export function updateVideoEffect(project, clipId, effectId, updates = {}) {
  const next = cloneProject(project);
  const { clip } = findClip(next, clipId);
  if (clip) {
    clip.effects = normalizeVideoEffectStack(clip.effects).map((effect) => (
      effect.id === effectId
        ? normalizeVideoEffectDescriptor({
          ...effect,
          ...updates,
          params: {
            ...(effect.params || {}),
            ...(updates?.params || {}),
          },
        }, effect.name || 'Transform')
        : effect
    ));
  }
  return markDirty(next);
}

export function moveVideoEffect(project, clipId, effectId, direction = 'down') {
  const next = cloneProject(project);
  const { clip } = findClip(next, clipId);
  if (clip) clip.effects = moveEffectInStack(normalizeVideoEffectStack(clip.effects), effectId, direction);
  return markDirty(next);
}

export function updateAudioEffect(project, clipId, effectId, updates = {}) {
  const next = cloneProject(project);
  const { clip } = findClip(next, clipId);
  if (clip) {
    clip.audioEffects = normalizeAudioEffectStack(clip.audioEffects).map((effect) => (
      effect.id === effectId
        ? normalizeAudioEffectDescriptor({
          ...effect,
          ...updates,
          params: {
            ...(effect.params || {}),
            ...(updates?.params || {}),
          },
        }, effect.name || 'EQ')
        : effect
    ));
  }
  return markDirty(next);
}

export function moveAudioEffect(project, clipId, effectId, direction = 'down') {
  const next = cloneProject(project);
  const { clip } = findClip(next, clipId);
  if (clip) clip.audioEffects = moveEffectInStack(normalizeAudioEffectStack(clip.audioEffects), effectId, direction);
  return markDirty(next);
}

export function removeVideoEffect(project, clipId, effectId) {
  const next = cloneProject(project);
  const { clip } = findClip(next, clipId);
  if (clip) clip.effects = normalizeVideoEffectStack(clip.effects).filter((effect) => effect.id !== effectId);
  return markDirty(next);
}

export function removeAudioEffect(project, clipId, effectId) {
  const next = cloneProject(project);
  const { clip } = findClip(next, clipId);
  if (clip) clip.audioEffects = normalizeAudioEffectStack(clip.audioEffects).filter((effect) => effect.id !== effectId);
  return markDirty(next);
}

export function addMarker(project, frame, message, color = '#d63b3b') {
  const next = cloneProject(project);
  next.timeline.markers.push({
    id: `marker_${cryptoId()}`,
    frame: Math.max(0, Math.round(frame)),
    color,
    message,
    status: 'pending',
  });
  return markDirty(next);
}

export function updateMarker(project, markerId, updates = {}) {
  const next = cloneProject(project);
  const marker = (next.timeline.markers || []).find((item) => item.id === markerId);
  if (!marker) return next;
  if (Object.prototype.hasOwnProperty.call(updates, 'frame')) marker.frame = Math.max(0, Math.round(Number(updates.frame) || 0));
  if (Object.prototype.hasOwnProperty.call(updates, 'message')) marker.message = String(updates.message || '').trim() || marker.message || 'Timeline marker';
  if (Object.prototype.hasOwnProperty.call(updates, 'color')) marker.color = String(updates.color || '').match(/#[0-9a-f]{6}/i)?.[0] || marker.color || '#d63b3b';
  if (Object.prototype.hasOwnProperty.call(updates, 'type')) marker.type = updates.type || marker.type || 'timeline';
  return markDirty(next);
}

export function deleteMarker(project, markerId) {
  const next = cloneProject(project);
  next.timeline.markers = (next.timeline.markers || []).filter((marker) => marker.id !== markerId);
  return markDirty(next);
}

export function addClipMarker(project, clipId, frameOffset = 0, message = 'Clip marker', color = '#ff7a45') {
  const next = cloneProject(project);
  const { clip } = findClip(next, clipId);
  if (!clip) return next;
  const offset = Math.max(0, Math.min(Math.max(0, Number(clip.durationFrames) || 1), Math.round(Number(frameOffset) || 0)));
  clip.markers = [
    ...(Array.isArray(clip.markers) ? clip.markers : []),
    {
      id: `clip_marker_${cryptoId()}`,
      frameOffset: offset,
      color,
      message: String(message || '').trim() || 'Clip marker',
    },
  ];
  return markDirty(next);
}

export function updateClipMarker(project, clipId, markerId, updates = {}) {
  const next = cloneProject(project);
  const { clip } = findClip(next, clipId);
  const marker = (clip?.markers || []).find((item) => item.id === markerId);
  if (!clip || !marker) return next;
  if (Object.prototype.hasOwnProperty.call(updates, 'frameOffset')) {
    marker.frameOffset = Math.max(0, Math.min(Math.max(0, Number(clip.durationFrames) || 1), Math.round(Number(updates.frameOffset) || 0)));
  }
  if (Object.prototype.hasOwnProperty.call(updates, 'message')) marker.message = String(updates.message || '').trim() || marker.message || 'Clip marker';
  if (Object.prototype.hasOwnProperty.call(updates, 'color')) marker.color = String(updates.color || '').match(/#[0-9a-f]{6}/i)?.[0] || marker.color || '#ff7a45';
  return markDirty(next);
}

export function deleteClipMarker(project, clipId, markerId) {
  const next = cloneProject(project);
  const { clip } = findClip(next, clipId);
  if (!clip) return next;
  clip.markers = (clip.markers || []).filter((marker) => marker.id !== markerId);
  return markDirty(next);
}

export function setPlayheadFrame(project, frame) {
  const next = cloneProject(project);
  next.timeline.playheadFrame = Math.max(0, Math.round(Number(frame) || 0));
  syncTimelineRegistry(next);
  return syncLegacyMediaAlias(next);
}

export function nudgePlayhead(project, delta) {
  return setPlayheadFrame(project, (project.timeline.playheadFrame || 0) + delta);
}

export function setTimelineRangeMark(project, edge, frame) {
  const next = cloneProject(project);
  const safeFrame = Math.max(0, Math.round(frame ?? next.timeline.playheadFrame ?? 0));
  if (edge === 'in') next.timeline.inFrame = safeFrame;
  if (edge === 'out') next.timeline.outFrame = safeFrame;
  if (
    Number.isFinite(next.timeline.inFrame)
    && Number.isFinite(next.timeline.outFrame)
    && next.timeline.outFrame < next.timeline.inFrame
  ) {
    if (edge === 'in') next.timeline.outFrame = safeFrame;
    else next.timeline.inFrame = safeFrame;
  }
  return markDirty(next);
}

export function setTimelineRange(project, inFrame, outFrame) {
  const next = cloneProject(project);
  const safeIn = Math.max(0, Math.round(Math.min(inFrame, outFrame)));
  const safeOut = Math.max(safeIn, Math.round(Math.max(inFrame, outFrame)));
  next.timeline.inFrame = safeIn;
  next.timeline.outFrame = safeOut;
  return markDirty(next);
}

export function clearTimelineRange(project) {
  const next = cloneProject(project);
  next.timeline.inFrame = null;
  next.timeline.outFrame = null;
  return markDirty(next);
}

export function toggleClipKeyframe(project, clipId, frame, lane = null, value = null) {
  const next = cloneProject(project);
  const { clip } = findClip(next, clipId);
  if (!clip) return next;
  const safeTimelineFrame = Math.max(clip.startFrame, Math.min(Math.round(frame ?? clip.startFrame), clipEnd(clip)));
  const safeLane = lane || (clip.type === 'audio' ? 'volume' : 'opacity');
  const clipFrame = Math.max(0, safeTimelineFrame - clip.startFrame + (clip.inFrame || 0));
  const nextValue = value ?? (safeLane === 'pan' ? 0 : safeLane === 'volume' ? 0.75 : 1);
  const keyframes = Array.isArray(clip.keyframes) ? clip.keyframes : [];
  const existingIndex = keyframes.findIndex((keyframe) => (
    keyframe.lane === safeLane && Math.abs((keyframe.frame ?? 0) - clipFrame) <= 1
  ));

  if (existingIndex >= 0) {
    clip.keyframes.splice(existingIndex, 1);
  } else {
    clip.keyframes.push({
      id: `kf_${cryptoId()}`,
      lane: safeLane,
      frame: clipFrame,
      timelineFrame: safeTimelineFrame,
      value: nextValue,
    });
    clip.keyframes.sort((left, right) => (left.frame ?? 0) - (right.frame ?? 0));
  }

  return markDirty(next);
}

function interpolateClipLane(clip, lane, clipFrame, fallbackValue) {
  const safeLane = lane || 'volume';
  const keyframes = (clip?.keyframes || [])
    .filter((keyframe) => keyframe.lane === safeLane)
    .sort((left, right) => (left.frame ?? 0) - (right.frame ?? 0));
  if (!keyframes.length) return fallbackValue;
  const safeFrame = Math.max(0, Number(clipFrame) || 0);
  if (safeFrame <= (keyframes[0].frame ?? 0)) return Number(keyframes[0].value ?? fallbackValue);
  const last = keyframes[keyframes.length - 1];
  if (safeFrame >= (last.frame ?? 0)) return Number(last.value ?? fallbackValue);
  for (let index = 0; index < keyframes.length - 1; index += 1) {
    const start = keyframes[index];
    const end = keyframes[index + 1];
    if (safeFrame < (start.frame ?? 0) || safeFrame > (end.frame ?? 0)) continue;
    const frameSpan = Math.max(1, (end.frame ?? 0) - (start.frame ?? 0));
    const progress = (safeFrame - (start.frame ?? 0)) / frameSpan;
    const startValue = Number(start.value ?? fallbackValue);
    const endValue = Number(end.value ?? startValue);
    return startValue + ((endValue - startValue) * progress);
  }
  return fallbackValue;
}

function stereoFromPan(level, pan) {
  const normalizedPan = sanitizePan(pan, 0) / 100;
  const left = level * (normalizedPan <= 0 ? 1 : 1 - normalizedPan);
  const right = level * (normalizedPan >= 0 ? 1 : 1 + normalizedPan);
  return {
    left: Math.max(0, left),
    right: Math.max(0, right),
  };
}

function fallbackSourceLevel(clip, frame) {
  const duration = Math.max(1, Number(clip?.durationFrames) || 1);
  const relative = Math.max(0, (Number(frame) || 0) - (Number(clip?.startFrame) || 0));
  const cycle = ((relative % Math.max(12, Math.min(duration, 36))) / Math.max(12, Math.min(duration, 36))) * Math.PI * 2;
  const pulse = 0.22 + (Math.abs(Math.sin(cycle)) * 0.58);
  const fadeEdge = Math.min(1, Math.max(0.2, Math.min(relative / Math.max(1, duration * 0.08), (duration - relative) / Math.max(1, duration * 0.08))));
  return Math.max(0.08, pulse * fadeEdge);
}

function effectiveClipWindow(clip) {
  const fadeInFrames = Math.max(0, Number(clip?.audio?.fades?.inFrames) || 0);
  const fadeOutFrames = Math.max(0, Number(clip?.audio?.fades?.outFrames) || 0);
  const crossfade = clip?.audio?.crossfade || null;
  const leadIn = crossfade?.position === 'before' ? fadeInFrames : 0;
  const tailOut = crossfade?.position === 'after' ? fadeOutFrames : 0;
  return {
    startFrame: Math.max(0, clip.startFrame - leadIn),
    endFrame: clipEnd(clip) + tailOut,
  };
}

function clipFadeGain(clip, timelineFrame) {
  const fadeInFrames = Math.max(0, Number(clip?.audio?.fades?.inFrames) || 0);
  const fadeOutFrames = Math.max(0, Number(clip?.audio?.fades?.outFrames) || 0);
  const crossfade = clip?.audio?.crossfade || null;
  let gain = 1;

  if (fadeInFrames > 0) {
    const fadeInStart = clip.startFrame - (crossfade?.position === 'before' ? fadeInFrames : 0);
    const fadeInProgress = (timelineFrame - fadeInStart) / fadeInFrames;
    if (fadeInProgress >= 0 && fadeInProgress <= 1) gain *= Math.max(0, Math.min(1, fadeInProgress));
  }

  if (fadeOutFrames > 0) {
    const fadeOutStart = clipEnd(clip) - (crossfade?.position === 'after' ? 0 : fadeOutFrames);
    const fadeOutEnd = clipEnd(clip) + (crossfade?.position === 'after' ? fadeOutFrames : 0);
    if (timelineFrame >= fadeOutStart && timelineFrame <= fadeOutEnd) {
      const fadeOutProgress = 1 - ((timelineFrame - fadeOutStart) / Math.max(1, fadeOutEnd - fadeOutStart));
      gain *= Math.max(0, Math.min(1, fadeOutProgress));
    }
  }

  return Math.max(0, Math.min(1, gain));
}

function formatDb(level) {
  if (!level || level <= 0.0001) return '-inf';
  return `${(20 * Math.log10(level)).toFixed(1)} dB`;
}

export function evaluateTimelineAudio(project, frame = null, options = {}) {
  const next = cloneProject(project);
  ensureTimelineAudioState(next);

  const playheadFrame = Math.max(0, Math.round(frame ?? next.timeline.playheadFrame ?? 0));
  const assetLevels = options.assetLevels || {};
  const activeTrackSolos = new Set(next.timeline.tracks.filter((track) => track.type === 'audio' && track.solo).map((track) => track.id));
  const activeBusSolos = new Set((next.timeline.audio?.buses || []).filter((bus) => bus.solo).map((bus) => bus.id));
  const busMap = new Map((next.timeline.audio?.buses || []).map((bus) => [bus.id, {
    ...bus,
    left: 0,
    right: 0,
    clipIds: [],
  }]));
  const trackMix = [];

  next.timeline.tracks
    .filter((track) => track.type === 'audio')
    .forEach((track) => {
      ensureAudioTrackState(track, next.timeline.audio?.masterBusId || 'bus_master');
      const busId = track.audio?.outputBusId || next.timeline.audio?.masterBusId || 'bus_master';
      const bus = busMap.get(busId) || busMap.get(next.timeline.audio?.masterBusId);
      const audible = !track.muted
        && (!activeTrackSolos.size || activeTrackSolos.has(track.id))
        && (!activeBusSolos.size || activeBusSolos.has(bus?.id));
      const activeClips = (track.clips || []).filter((clip) => {
        const window = effectiveClipWindow(clip);
        return clip.enabled !== false && playheadFrame >= window.startFrame && playheadFrame < window.endFrame;
      });

      let left = 0;
      let right = 0;
      const clipIds = [];

      activeClips.forEach((clip) => {
        ensureClipAudioState(clip);
        const window = effectiveClipWindow(clip);
        const clipFrame = Math.max(0, Math.min((clip.inFrame || 0) + (playheadFrame - window.startFrame), (clip.inFrame || 0) + clip.durationFrames));
        const sourceLevel = clampNumber(assetLevels[clip.assetId], 0, 1, fallbackSourceLevel(clip, playheadFrame));
        const clipVolume = sanitizeAudioGain(clip.audio?.volume, 1) * sanitizeAudioGain(interpolateClipLane(clip, 'volume', clipFrame, 1), 1);
        const clipPan = sanitizePan((clip.audio?.pan || 0) + interpolateClipLane(clip, 'pan', clipFrame, 0), 0);
        const fadeGain = clipFadeGain(clip, playheadFrame);
        const trackLevel = sanitizeAudioGain(track.audio?.volume, 1);
        const stereo = stereoFromPan(sourceLevel * clipVolume * fadeGain * trackLevel, clipPan + sanitizePan(track.audio?.pan, 0));
        left += stereo.left;
        right += stereo.right;
        clipIds.push(clip.id);
      });

      if (!audible) {
        left = 0;
        right = 0;
      }

      if (bus) {
        bus.left += left;
        bus.right += right;
        bus.clipIds.push(...clipIds);
      }

      trackMix.push({
        trackId: track.id,
        busId: bus?.id || next.timeline.audio?.masterBusId || 'bus_master',
        left: Math.max(0, left),
        right: Math.max(0, right),
        dbLeft: formatDb(left),
        dbRight: formatDb(right),
        clipIds,
      });
    });

  const busMix = [...busMap.values()].map((bus) => {
    const gain = sanitizeAudioGain(bus.volume, 1);
    const muted = Boolean(bus.muted);
    const stereo = stereoFromPan((muted ? 0 : Math.max(bus.left, bus.right)) * gain, bus.pan);
    return {
      busId: bus.id,
      name: bus.name,
      type: bus.type,
      muted,
      solo: Boolean(bus.solo),
      left: stereo.left,
      right: stereo.right,
      dbLeft: formatDb(stereo.left),
      dbRight: formatDb(stereo.right),
      sourceTrackIds: bus.sourceTrackIds || [],
      clipIds: bus.clipIds || [],
    };
  });

  const masterBusId = next.timeline.audio?.masterBusId || 'bus_master';
  const masterBus = busMix.find((bus) => bus.busId === masterBusId) || {
    busId: masterBusId,
    name: 'Master',
    type: 'master',
    muted: false,
    solo: false,
    left: 0,
    right: 0,
    dbLeft: '-inf',
    dbRight: '-inf',
    sourceTrackIds: [],
    clipIds: [],
  };
  const nonMasterBusSum = busMix
    .filter((bus) => bus.busId !== masterBusId)
    .reduce((sum, bus) => ({
      left: sum.left + bus.left,
      right: sum.right + bus.right,
    }), { left: 0, right: 0 });
  const monitoringGain = sanitizeAudioGain(next.timeline.audio?.monitoring?.level, 1) * (next.timeline.audio?.monitoring?.dim ? 0.5 : 1);
  const monitoringMuted = next.timeline.audio?.monitoring?.enabled === false || next.timeline.audio?.monitoring?.muted || masterBus.muted;
  const master = {
    ...masterBus,
    left: Math.max(masterBus.left, nonMasterBusSum.left) * (monitoringMuted ? 0 : monitoringGain),
    right: Math.max(masterBus.right, nonMasterBusSum.right) * (monitoringMuted ? 0 : monitoringGain),
  };
  master.dbLeft = formatDb(master.left);
  master.dbRight = formatDb(master.right);

  return {
    frame: playheadFrame,
    monitoring: next.timeline.audio?.monitoring || defaultTimelineAudioState().monitoring,
    selectedLane: next.timeline.audio?.ui?.activeAutomationLane || 'volume',
    tracks: trackMix,
    buses: busMix,
    master,
  };
}

export function setClipKeyframeValue(project, clipId, frame, lane = 'volume', value = 1) {
  const next = cloneProject(project);
  const { clip } = findClip(next, clipId);
  if (!clip) return next;
  const safeLane = lane === 'pan' ? 'pan' : lane === 'volume' ? 'volume' : lane;
  const safeTimelineFrame = Math.max(clip.startFrame, Math.min(Math.round(frame ?? clip.startFrame), clipEnd(clip)));
  const clipFrame = Math.max(0, safeTimelineFrame - clip.startFrame + (clip.inFrame || 0));
  const safeValue = safeLane === 'pan' ? sanitizePan(value, 0) : sanitizeAudioGain(value, 1);
  const keyframes = Array.isArray(clip.keyframes) ? clip.keyframes : [];
  const existing = keyframes.find((keyframe) => keyframe.lane === safeLane && Math.abs((keyframe.frame ?? 0) - clipFrame) <= 1);
  if (existing) {
    existing.value = safeValue;
    existing.timelineFrame = safeTimelineFrame;
  } else {
    keyframes.push({
      id: `kf_${cryptoId()}`,
      lane: safeLane,
      frame: clipFrame,
      timelineFrame: safeTimelineFrame,
      value: safeValue,
    });
  }
  keyframes.sort((left, right) => (left.frame ?? 0) - (right.frame ?? 0));
  clip.keyframes = keyframes;
  return markDirty(next);
}

export function setClipAudioMix(project, clipId, updates = {}) {
  const next = cloneProject(project);
  const { clip } = findClip(next, clipId);
  if (!clip) return next;
  ensureClipAudioState(clip);
  clip.audio = {
    ...clip.audio,
    volume: sanitizeAudioGain(updates.volume ?? clip.audio.volume, clip.audio.volume),
    pan: sanitizePan(updates.pan ?? clip.audio.pan, clip.audio.pan),
    fades: {
      inFrames: Math.max(0, Math.round(updates.fades?.inFrames ?? clip.audio.fades.inFrames)),
      outFrames: Math.max(0, Math.round(updates.fades?.outFrames ?? clip.audio.fades.outFrames)),
    },
    crossfade: updates.crossfade ?? clip.audio.crossfade,
    sync: {
      ...(clip.audio.sync || {}),
      ...(updates.sync || {}),
      offsetFrames: Math.round(Number(updates.sync?.offsetFrames ?? clip.audio.sync?.offsetFrames) || 0),
    },
  };
  return markDirty(next);
}

export function setTrackAudioMix(project, trackId, updates = {}) {
  const next = cloneProject(project);
  ensureTimelineAudioState(next);
  const track = findTrack(next, trackId);
  if (!track || track.type !== 'audio') return next;
  ensureAudioTrackState(track, next.timeline.audio?.masterBusId || 'bus_master');
  track.audio = {
    ...track.audio,
    volume: sanitizeAudioGain(updates.volume ?? track.audio.volume, track.audio.volume),
    pan: sanitizePan(updates.pan ?? track.audio.pan, track.audio.pan),
    monitoringEnabled: updates.monitoringEnabled ?? track.audio.monitoringEnabled,
  };
  return markDirty(next);
}

export function assignTrackAudioBus(project, trackId, busId) {
  const next = cloneProject(project);
  ensureTimelineAudioState(next);
  const track = findTrack(next, trackId);
  const bus = (next.timeline.audio?.buses || []).find((item) => item.id === busId);
  if (!track || track.type !== 'audio' || !bus) return next;
  track.audio.outputBusId = bus.id;
  next.timeline.audio.ui.selectedBusId = bus.id;
  return markDirty(next);
}

export function createAudioBus(project, requestedName = 'New Bus') {
  const next = cloneProject(project);
  ensureTimelineAudioState(next);
  const safeName = String(requestedName || '').trim() || `Bus ${next.timeline.audio.buses.length}`;
  const busId = `bus_${cryptoId()}`;
  const insertionIndex = Math.max(0, next.timeline.audio.buses.findIndex((bus) => bus.id === next.timeline.audio.masterBusId));
  const descriptor = createAudioBusDescriptor(
    busId,
    safeName,
    'submix',
    insertionIndex,
    TRACK_COLOR_PALETTE[next.timeline.audio.buses.length % TRACK_COLOR_PALETTE.length],
  );
  next.timeline.audio.buses = [
    ...next.timeline.audio.buses.slice(0, insertionIndex),
    descriptor,
    ...next.timeline.audio.buses.slice(insertionIndex).map((bus, index) => ({ ...bus, order: insertionIndex + index + 1 })),
  ];
  next.timeline.audio.ui.selectedBusId = busId;
  return markDirty(next);
}

export function setAudioBusMix(project, busId, updates = {}) {
  const next = cloneProject(project);
  ensureTimelineAudioState(next);
  const bus = (next.timeline.audio?.buses || []).find((item) => item.id === busId);
  if (!bus) return next;
  bus.volume = sanitizeAudioGain(updates.volume ?? bus.volume, bus.volume);
  bus.pan = sanitizePan(updates.pan ?? bus.pan, bus.pan);
  if (updates.name) bus.name = String(updates.name).trim() || bus.name;
  if ('muted' in updates) bus.muted = Boolean(updates.muted);
  if ('solo' in updates) bus.solo = Boolean(updates.solo);
  return markDirty(next);
}

export function setAudioMonitoring(project, updates = {}) {
  const next = cloneProject(project);
  ensureTimelineAudioState(next);
  next.timeline.audio.monitoring = {
    ...next.timeline.audio.monitoring,
    ...updates,
    enabled: updates.enabled ?? next.timeline.audio.monitoring.enabled,
    mono: updates.mono ?? next.timeline.audio.monitoring.mono,
    dim: updates.dim ?? next.timeline.audio.monitoring.dim,
    muted: updates.muted ?? next.timeline.audio.monitoring.muted,
    level: sanitizeAudioGain(updates.level ?? next.timeline.audio.monitoring.level, next.timeline.audio.monitoring.level),
  };
  return markDirty(next);
}

export function setAudioAutomationLane(project, lane = 'volume') {
  const next = cloneProject(project);
  ensureTimelineAudioState(next);
  next.timeline.audio.ui.activeAutomationLane = lane === 'pan' ? 'pan' : 'volume';
  syncTimelineRegistry(next);
  return syncLegacyMediaAlias(next);
}

export function syncAudioClip(project, clipId, referenceClipId = null, targetFrame = null) {
  const next = cloneProject(project);
  ensureTimelineAudioState(next);
  const { track, clip } = findClip(next, clipId);
  if (!track || track.locked || !clip || clip.type !== 'audio') return next;
  const reference = referenceClipId ? findClip(next, referenceClipId).clip : null;
  const linkedReference = !reference && clip.linkedGroupId
    ? linkedClipRefs(next, clipId).find((item) => item.clip.type === 'video')?.clip
    : null;
  const target = reference || linkedReference;
  const nextStart = Number.isFinite(targetFrame)
    ? Math.max(0, Math.round(targetFrame))
    : target
      ? target.startFrame
      : Math.max(0, Math.round(next.timeline.playheadFrame || clip.startFrame));
  clip.startFrame = nextStart;
  clip.audio.sync = {
    ...(clip.audio.sync || {}),
    mode: target ? 'reference' : 'playhead',
    status: 'aligned',
    offsetFrames: target ? nextStart - target.startFrame : 0,
    referenceClipId: target?.id || null,
    lastAlignedAt: new Date().toISOString(),
  };
  next.timeline.audio.sync.lastSyncAt = clip.audio.sync.lastAlignedAt;
  next.timeline.playheadFrame = nextStart;
  return markDirty(next);
}

export function applyAudioCrossfade(project, clipId, durationFrames = 12) {
  const next = cloneProject(project);
  const { track, clip } = findClip(next, clipId);
  if (!track || track.locked || !clip || track.type !== 'audio') return next;
  const clips = sortedClips(track);
  const index = clips.findIndex((item) => item.id === clip.id);
  const previous = clips[index - 1] || null;
  const following = clips[index + 1] || null;
  const partner = following || previous;
  if (!partner) return next;
  const applied = Math.max(1, Math.min(Math.round(durationFrames || 12), clip.durationFrames - 1, partner.durationFrames - 1));

  ensureClipAudioState(clip);
  ensureClipAudioState(partner);

  if (following) {
    clip.audio.fades.outFrames = Math.max(clip.audio.fades.outFrames, applied);
    following.audio.fades.inFrames = Math.max(following.audio.fades.inFrames, applied);
    clip.audio.crossfade = { withClipId: following.id, position: 'after', durationFrames: applied };
    following.audio.crossfade = { withClipId: clip.id, position: 'before', durationFrames: applied };
  } else if (previous) {
    previous.audio.fades.outFrames = Math.max(previous.audio.fades.outFrames, applied);
    clip.audio.fades.inFrames = Math.max(clip.audio.fades.inFrames, applied);
    previous.audio.crossfade = { withClipId: clip.id, position: 'after', durationFrames: applied };
    clip.audio.crossfade = { withClipId: previous.id, position: 'before', durationFrames: applied };
  }

  next.timeline.playheadFrame = clip.startFrame;
  return markDirty(next);
}

export function setTimelineZoom(project, zoom) {
  const next = cloneProject(project);
  next.timeline.view = next.timeline.view || { zoom: 1 };
  next.timeline.view.zoom = Math.max(0.5, Math.min(3, Number(zoom) || 1));
  syncTimelineRegistry(next);
  return syncLegacyMediaAlias(next);
}

export function updateTimelineSettings(project, updates = {}) {
  const next = cloneProject(project);
  const safeName = String(updates.name || '').trim();
  const safeFrameRate = Number(updates.frameRate);
  if (safeName) next.timeline.name = safeName;
  if (Number.isFinite(safeFrameRate) && safeFrameRate > 0) {
    next.timeline.frameRate = safeFrameRate;
    next.settings.frameRate = safeFrameRate;
  }
  if (updates.resolution && typeof updates.resolution === 'object') {
    next.settings.resolution = updates.resolution;
  }
  return markDirty(next);
}

export function toggleTimelineOption(project, option) {
  const next = cloneProject(project);
  if (!['snapping', 'linkedSelection', 'magneticTimeline'].includes(option)) return next;
  next.timeline[option] = !next.timeline[option];
  syncTimelineRegistry(next);
  return syncLegacyMediaAlias(next);
}

export function toggleTrackState(project, trackId, stateKey) {
  const next = cloneProject(project);
  const track = findTrack(next, trackId);
  if (!track) return next;
  if (!['muted', 'solo', 'locked'].includes(stateKey)) return next;
  track[stateKey] = !track[stateKey];
  return markDirty(next);
}

export function renameTimelineTrack(project, trackId, name) {
  const next = cloneProject(project);
  const track = findTrack(next, trackId);
  const safeName = String(name || '').trim();
  if (!track || !safeName) return next;
  track.name = safeName;
  return markDirty(next);
}

export function renameTimeline(project, timelineId, name) {
  const next = cloneProject(project);
  syncTimelineRegistry(next);
  const safeName = String(name || '').trim();
  if (!safeName) return next;
  const timeline = timelineById(next, timelineId);
  if (!timeline?.id) return next;
  timeline.name = safeName;
  if (next.timeline?.id === timeline.id) next.timeline.name = safeName;
  const libraryTimeline = (next.timelineLibrary || []).find((item) => item.id === timeline.id);
  if (libraryTimeline) libraryTimeline.name = safeName;
  return markDirty(next);
}

export function setTimelineTrackColor(project, trackId, color) {
  const next = cloneProject(project);
  const track = findTrack(next, trackId);
  const safeColor = String(color || '').trim();
  if (!track || !/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(safeColor)) return next;
  track.color = safeColor;
  return markDirty(next);
}

export function resizeTimelineTrackPair(project, upperTrackId, upperHeight, lowerTrackId, lowerHeight) {
  const next = cloneProject(project);
  const upperTrack = findTrack(next, upperTrackId);
  const lowerTrack = findTrack(next, lowerTrackId);
  if (!upperTrack || !lowerTrack) return next;
  upperTrack.height = Math.max(50, Math.min(180, Math.round(Number(upperHeight) || upperTrack.height || 56)));
  lowerTrack.height = Math.max(50, Math.min(180, Math.round(Number(lowerHeight) || lowerTrack.height || 56)));
  return markDirty(next);
}

export function setTimelineTrackHeight(project, trackId, height) {
  const next = cloneProject(project);
  const track = findTrack(next, trackId);
  if (!track) return next;
  track.height = Math.max(40, Math.min(180, Math.round(Number(height) || 56)));
  return markDirty(next);
}

export function reorderTimelineTrack(project, trackId, targetTrackId) {
  const next = cloneProject(project);
  const sourceIndex = next.timeline.tracks.findIndex((track) => track.id === trackId);
  const targetIndex = next.timeline.tracks.findIndex((track) => track.id === targetTrackId);
  if (sourceIndex < 0 || targetIndex < 0 || sourceIndex === targetIndex) return next;
  const sourceTrack = next.timeline.tracks[sourceIndex];
  const targetTrack = next.timeline.tracks[targetIndex];
  if (!sourceTrack || !targetTrack || sourceTrack.type !== targetTrack.type) return next;
  const [movedTrack] = next.timeline.tracks.splice(sourceIndex, 1);
  next.timeline.tracks.splice(targetIndex, 0, movedTrack);
  next.timeline.tracks = next.timeline.tracks.map((track, index) => ({
    ...track,
    order: index,
  }));
  return markDirty(next);
}

export function rebuildTimelineCache(project) {
  const next = cloneProject(project);
  next.timeline.cache = buildTimelineCacheState(next);
  syncTimelineRegistry(next);
  propagateNestedTimelineDuration(next, next.timeline?.id);
  next.dirty = true;
  next.version += 1;
  next.autosaveAt = Date.now();
  return syncLegacyMediaAlias(next);
}

export function repairTimelineTrackLayout(project) {
  const next = cloneProject(project);
  const tracks = Array.isArray(next.timeline?.tracks) ? next.timeline.tracks : [];
  if (!tracks.length) return next;

  const assets = new Map(getGlobalAssets(next).map((asset) => [asset.id, asset]));
  let changed = false;

  tracks.forEach((track) => {
    const inferredType = inferTrackTypeFromId(track);
    if (track.type !== inferredType) {
      track.type = inferredType;
      changed = true;
    }

    const defaultName = inferTrackDefaultName(track);
    const safeName = String(track.name || '').trim();
    if (!safeName || /^(video|audio)\s+\d+$/i.test(safeName)) {
      if (safeName !== defaultName) {
        track.name = defaultName;
        changed = true;
      }
    }

    if (!Array.isArray(track.clips)) {
      track.clips = [];
      changed = true;
    }
  });

  const videoTracks = tracks.filter((track) => track.type === 'video');
  const audioTracks = tracks.filter((track) => track.type === 'audio');

  const resolveTargetTrack = (sourceTrack, desiredType) => {
    if (desiredType === 'audio') {
      return findTrack(next, pairedTrackId(next, sourceTrack?.id, 'audio')) || audioTracks[0] || null;
    }
    return findTrack(next, pairedTrackId(next, sourceTrack?.id, 'video')) || videoTracks[0] || null;
  };

  const moves = [];
  tracks.forEach((track) => {
    track.clips.forEach((clip) => {
      const asset = assets.get(clip.assetId) || null;
      const prefersAudio = clipPrefersAudioLane(clip, asset);
      if (prefersAudio && track.type !== 'audio') {
        const targetTrack = resolveTargetTrack(track, 'audio');
        if (targetTrack && targetTrack.id !== track.id) {
          moves.push({ clipId: clip.id, fromTrackId: track.id, targetTrackId: targetTrack.id, nextType: 'audio' });
        }
      } else if (!prefersAudio && track.type !== 'video') {
        const targetTrack = resolveTargetTrack(track, 'video');
        if (targetTrack && targetTrack.id !== track.id) {
          moves.push({ clipId: clip.id, fromTrackId: track.id, targetTrackId: targetTrack.id, nextType: 'video' });
        }
      }
    });
  });

  moves.forEach(({ clipId, fromTrackId, targetTrackId, nextType }) => {
    const fromTrack = findTrack(next, fromTrackId);
    const targetTrack = findTrack(next, targetTrackId);
    if (!fromTrack || !targetTrack || fromTrack.id === targetTrack.id) return;
    const clipIndex = fromTrack.clips.findIndex((clip) => clip.id === clipId);
    if (clipIndex < 0) return;
    const [clip] = fromTrack.clips.splice(clipIndex, 1);
    clip.type = nextType;
    clip.trackId = targetTrack.id;
    targetTrack.clips.push(clip);
    changed = true;
  });

  tracks.forEach((track) => {
    track.clips.sort((left, right) => {
      const startDelta = (left.startFrame || 0) - (right.startFrame || 0);
      if (startDelta !== 0) return startDelta;
      return String(left.id || '').localeCompare(String(right.id || ''));
    });
  });

  const orderedTracks = [
    ...tracks.filter((track) => track.type === 'video'),
    ...tracks.filter((track) => track.type === 'audio'),
  ].map((track, index) => ({ ...track, order: index }));

  if (orderedTracks.some((track, index) => tracks[index]?.id !== track.id)) {
    next.timeline.tracks = orderedTracks;
    changed = true;
  } else {
    next.timeline.tracks.forEach((track, index) => {
      if (track.order !== index) {
        track.order = index;
        changed = true;
      }
    });
  }

  return changed ? markDirty(next) : next;
}

export function createCompoundTimelineClip(project, clipIds = [], requestedName = 'Compound Clip') {
  const next = cloneProject(project);
  const refs = selectedClipRefs(next, clipIds).filter(({ track }) => track && !track.locked);
  if (!refs.length) return next;

  const startFrame = Math.min(...refs.map(({ clip }) => clip.startFrame));
  const endFrame = Math.max(...refs.map(({ clip }) => clipEnd(clip)));
  const durationFrames = Math.max(1, endFrame - startFrame);
  const safeName = String(requestedName || 'Compound Clip').trim() || 'Compound Clip';
  const selectedIds = new Set(refs.map(({ clip }) => clip.id));
  const containsVideo = refs.some(({ track }) => track.type === 'video');
  const containsAudio = refs.some(({ track }) => track.type === 'audio');
  const linkedGroupId = containsVideo && containsAudio ? `link_${cryptoId()}` : null;
  const nestedTimelineId = `timeline_${cryptoId()}`;

  const nestedTracks = next.timeline.tracks
    .filter((track) => refs.some((ref) => ref.track.id === track.id))
    .map((track) => ({
      ...cloneProject(track),
      clips: track.clips
        .filter((clip) => selectedIds.has(clip.id))
        .map((clip) => ({
          ...cloneProject(clip),
          startFrame: clip.startFrame - startFrame,
        })),
    }));

  const nestedTimeline = {
    id: nestedTimelineId,
    name: safeName,
    frameRate: next.timeline.frameRate,
    playheadFrame: 0,
    snapping: next.timeline.snapping,
    linkedSelection: next.timeline.linkedSelection,
    magneticTimeline: next.timeline.magneticTimeline,
    view: { zoom: 1 },
    rootTimelineId: next.timeline.rootTimelineId || next.timeline.id,
    parentTimelineId: next.timeline.id,
    sourceClipId: null,
    tracks: nestedTracks,
    markers: (next.timeline.markers || [])
      .filter((marker) => marker.frame >= startFrame && marker.frame <= endFrame)
      .map((marker) => ({ ...marker, frame: marker.frame - startFrame })),
    compoundClips: [],
    nestedTimelines: [],
    cache: {
      enabled: true,
      status: 'dirty',
      dirty: true,
      previewFrames: [],
      segments: [],
      version: 1,
      frameCount: durationFrames,
      generatedAt: null,
      updatedAt: new Date().toISOString(),
    },
  };

  const videoAsset = containsVideo ? registerGeneratedAsset(next, {
    name: `${safeName}.compound.mov`,
    path: `/Compound/${safeName.replace(/[^a-z0-9_-]+/gi, '_')}.compound.mov`,
    tags: ['compound', 'nested-timeline'],
    metadata: {
      json: {
        nestedTimelineId,
        compound: true,
      },
    },
  }, 'video', durationFrames, 0) : null;

  const audioAsset = containsAudio ? registerGeneratedAsset(next, {
    name: `${safeName}.compound.wav`,
    path: `/Compound/${safeName.replace(/[^a-z0-9_-]+/gi, '_')}.compound.wav`,
    tags: ['compound', 'nested-timeline', 'audio'],
    metadata: {
      json: {
        nestedTimelineId,
        compound: true,
      },
    },
  }, 'audio', durationFrames, 0) : null;

  next.timeline.tracks.forEach((track) => {
    track.clips = (track.clips || []).filter((clip) => !selectedIds.has(clip.id));
  });

  const descriptor = {
    id: `compound_${cryptoId()}`,
    name: safeName,
    nestedTimelineId,
    durationFrames,
    createdAt: new Date().toISOString(),
    sourceClipIds: [...selectedIds],
  };

  if (containsVideo) {
    const videoTrack = refs
      .filter(({ track }) => track.type === 'video')
      .sort((left, right) => (left.track.order || 0) - (right.track.order || 0))[0]?.track;
    if (videoTrack && videoAsset) {
      const compoundVideoClip = createClip({
        asset: videoAsset,
        trackId: videoTrack.id,
        startFrame,
        durationFrames,
        linkedGroupId,
        name: safeName,
      });
      compoundVideoClip.metadata = {
        ...(compoundVideoClip.metadata || {}),
        nestedTimelineId,
        compoundClipId: descriptor.id,
        compoundDurationFrames: durationFrames,
      };
      nestedTimeline.sourceClipId = compoundVideoClip.id;
      videoTrack.clips.push(compoundVideoClip);
    }
  }

  if (containsAudio) {
    const audioTrack = containsVideo
      ? findTrack(next, pairedTrackId(next, refs.find(({ track }) => track.type === 'video')?.track.id, 'audio'))
      : refs.filter(({ track }) => track.type === 'audio').sort((left, right) => (left.track.order || 0) - (right.track.order || 0))[0]?.track;
    if (audioTrack && audioAsset) {
      const compoundAudioClip = createClip({
        asset: audioAsset,
        trackId: audioTrack.id,
        startFrame,
        durationFrames,
        linkedGroupId,
        type: 'audio',
        name: containsVideo ? `${safeName} audio` : safeName,
      });
      compoundAudioClip.metadata = {
        ...(compoundAudioClip.metadata || {}),
        nestedTimelineId,
        compoundClipId: descriptor.id,
        compoundDurationFrames: durationFrames,
      };
      if (!nestedTimeline.sourceClipId) nestedTimeline.sourceClipId = compoundAudioClip.id;
      audioTrack.clips.push(compoundAudioClip);
    }
  }

  next.timeline.compoundClips = [...(next.timeline.compoundClips || []), descriptor];
  next.timeline.nestedTimelines = [...(next.timeline.nestedTimelines || []), { id: nestedTimelineId, name: safeName, durationFrames }];
  next.timeline.playheadFrame = startFrame;
  next.timelineLibrary = [...(next.timelineLibrary || []), nestedTimeline];
  return markDirty(next);
}

export function openNestedTimeline(project, clipId) {
  const next = cloneProject(project);
  const { clip } = findClip(next, clipId);
  const nestedTimelineId = clip?.metadata?.nestedTimelineId;
  if (!nestedTimelineId) return next;
  syncTimelineRegistry(next);
  const nestedTimeline = next.timelineLibrary.find((timeline) => timeline.id === nestedTimelineId);
  if (!nestedTimeline) return next;
  next.timelineNavigation = [
    ...(next.timelineNavigation || []),
    {
      timelineId: next.timeline.id,
      clipId,
      playheadFrame: next.timeline.playheadFrame || 0,
    },
  ];
  next.timeline = cloneProject(nestedTimeline);
  next.activeTimelineId = nestedTimeline.id;
  syncTimelineRegistry(next);
  return syncLegacyMediaAlias(next);
}

export function closeNestedTimeline(project) {
  const next = cloneProject(project);
  const navigation = Array.isArray(next.timelineNavigation) ? next.timelineNavigation : [];
  const lastEntry = navigation[navigation.length - 1];
  if (!lastEntry?.timelineId) return next;
  syncTimelineRegistry(next);
  const parentTimeline = next.timelineLibrary.find((timeline) => timeline.id === lastEntry.timelineId);
  if (!parentTimeline) return next;
  next.timelineNavigation = navigation.slice(0, -1);
  next.timeline = cloneProject(parentTimeline);
  next.timeline.playheadFrame = lastEntry.playheadFrame || next.timeline.playheadFrame || 0;
  next.activeTimelineId = next.timeline.id;
  syncTimelineRegistry(next);
  return syncLegacyMediaAlias(next);
}

export function moveClip(project, clipId, deltaFrames, targetTrackId = null) {
  const next = cloneProject(project);
  const refs = linkedClipRefs(next, clipId).filter(({ track }) => track && !track.locked);
  if (!refs.length) return next;

  let delta = Math.round(deltaFrames || 0);
  const primaryTargetTrack = targetTrackId
    ? (findTrack(next, targetTrackId) || createTimelineTrackIfMissing(next, refs[0].track.type, targetTrackId))
    : null;
  const canChangeTrack = Boolean(primaryTargetTrack && !primaryTargetTrack.locked);
  if (!delta && !canChangeTrack) return next;
  delta = clampClipStart(next, refs, delta);
  delta = snapDeltaForMove(next, refs, delta);
  refs.forEach(({ clip }) => {
    clip.startFrame = Math.max(0, clip.startFrame + delta);
  });

  if (canChangeTrack) {
    const primaryTypeTracks = next.timeline.tracks.filter((track) => track.type === refs[0].track.type);
    const primarySourceIndex = primaryTypeTracks.findIndex((track) => track.id === refs[0].track.id);
    const primaryTargetIndex = primaryTypeTracks.findIndex((track) => track.id === primaryTargetTrack.id);
    const typeOffset = primaryTargetIndex >= 0 && primarySourceIndex >= 0 ? primaryTargetIndex - primarySourceIndex : 0;

    refs.forEach(({ track, clip }) => {
      const sameTypeTracks = next.timeline.tracks.filter((item) => item.type === track.type);
      if (!sameTypeTracks.length) return;
      const sourceIndex = sameTypeTracks.findIndex((item) => item.id === track.id);
      const rawDestinationIndex = sourceIndex + typeOffset;
      const destinationTrack = rawDestinationIndex >= 0 && rawDestinationIndex < sameTypeTracks.length
        ? sameTypeTracks[rawDestinationIndex]
        : createTimelineTrackIfMissing(next, track.type, `${track.type === 'audio' ? 'A' : 'V'}${Math.max(1, rawDestinationIndex + 1)}`);
      if (!destinationTrack || destinationTrack.id === track.id || destinationTrack.locked) return;
      track.clips = track.clips.filter((item) => item.id !== clip.id);
      clip.trackId = destinationTrack.id;
      destinationTrack.clips.push(clip);
    });
  }

  const activeIdsByTrack = new Map();
  refs.forEach(({ clip }) => {
    const { track } = findClip(next, clip.id);
    if (!track) return;
    const ids = activeIdsByTrack.get(track.id) || new Set();
    ids.add(clip.id);
    activeIdsByTrack.set(track.id, ids);
  });
  next.timeline.tracks.forEach((track) => {
    const activeIds = activeIdsByTrack.get(track.id);
    if (activeIds?.size) resolveOverwriteOverlaps(track, activeIds);
  });

  next.timeline.playheadFrame = refs[0].clip.startFrame;
  return markDirty(next);
}

export function moveClipSelection(project, clipIds = [], deltaFrames = 0, primaryClipId = null, targetTrackId = null) {
  const next = cloneProject(project);
  const selectedIds = new Set((Array.isArray(clipIds) ? clipIds : [clipIds]).filter(Boolean));
  if (!selectedIds.size) return next;

  const refsById = new Map();
  selectedIds.forEach((clipId) => {
    linkedClipRefs(next, clipId)
      .filter(({ track }) => track && !track.locked)
      .forEach((ref) => refsById.set(ref.clip.id, ref));
  });
  const refs = [...refsById.values()];
  if (!refs.length) return next;

  const primaryRef = refs.find((ref) => ref.clip.id === primaryClipId)
    || refs.find((ref) => selectedIds.has(ref.clip.id))
    || refs[0];
  let delta = Math.round(deltaFrames || 0);
  const primaryTargetTrack = targetTrackId
    ? (findTrack(next, targetTrackId) || createTimelineTrackIfMissing(next, primaryRef?.track?.type || 'video', targetTrackId))
    : null;
  const canChangeTrack = primaryTargetTrack
    && !primaryTargetTrack.locked
    && primaryRef?.track
    && primaryTargetTrack.type === primaryRef.track.type;
  if (!delta && !canChangeTrack) return next;

  delta = clampClipStart(next, refs, delta);
  delta = snapDeltaForMove(next, refs, delta);
  refs.forEach(({ clip }) => {
    clip.startFrame = Math.max(0, clip.startFrame + delta);
  });

  if (canChangeTrack) {
    const offsetByType = new Map();
    const primaryTypeTracks = next.timeline.tracks.filter((track) => track.type === primaryRef.track.type);
    const primarySourceIndex = primaryTypeTracks.findIndex((track) => track.id === primaryRef.track.id);
    const primaryTargetIndex = primaryTypeTracks.findIndex((track) => track.id === primaryTargetTrack.id);
    offsetByType.set(primaryRef.track.type, primaryTargetIndex - primarySourceIndex);

    refs.forEach(({ track, clip }) => {
      const sameTypeTracks = next.timeline.tracks.filter((item) => item.type === track.type);
      if (!sameTypeTracks.length) return;
      const sourceIndex = sameTypeTracks.findIndex((item) => item.id === track.id);
      const typeOffset = offsetByType.has(track.type)
        ? offsetByType.get(track.type)
        : (offsetByType.get(primaryRef.track.type) || 0);
      const rawDestinationIndex = sourceIndex + typeOffset;
      const destinationTrack = rawDestinationIndex >= 0 && rawDestinationIndex < sameTypeTracks.length
        ? sameTypeTracks[rawDestinationIndex]
        : createTimelineTrackIfMissing(next, track.type, `${track.type === 'audio' ? 'A' : 'V'}${Math.max(1, rawDestinationIndex + 1)}`);
      if (!destinationTrack || destinationTrack.id === track.id || destinationTrack.locked) return;
      track.clips = track.clips.filter((item) => item.id !== clip.id);
      clip.trackId = destinationTrack.id;
      destinationTrack.clips.push(clip);
    });
  }

  const activeIdsByTrack = new Map();
  refs.forEach(({ clip }) => {
    const { track } = findClip(next, clip.id);
    if (!track) return;
    const ids = activeIdsByTrack.get(track.id) || new Set();
    ids.add(clip.id);
    activeIdsByTrack.set(track.id, ids);
  });
  next.timeline.tracks.forEach((track) => {
    const activeIds = activeIdsByTrack.get(track.id);
    if (activeIds?.size) resolveOverwriteOverlaps(track, activeIds);
  });

  next.timeline.playheadFrame = primaryRef.clip.startFrame;
  return markDirty(next);
}

export function trimClip(project, clipId, edge = 'end', deltaFrames = 0, ripple = false) {
  const next = cloneProject(project);
  const refs = linkedClipRefs(next, clipId).filter(({ track }) => track && !track.locked);
  if (!refs.length) return next;

  const delta = Math.round(deltaFrames || 0);
  if (!delta) return next;

  const changedIds = new Set(refs.map(({ clip }) => clip.id));
  const originalEnds = new Map(refs.map(({ clip }) => [clip.id, clipEnd(clip)]));
  const assets = getGlobalAssets(next);
  refs.forEach(({ clip }) => {
    const asset = assets.find((item) => item.id === clip.assetId);
    const sourceUnavailable = asset?.offline === true || asset?.missing === true;
    const sourceFrames = Math.max(1, Number(asset?.durationFrames) || Number(clip.metadata?.sourceDurationFramesAtInsert) || clip.durationFrames);
    const speed = Math.max(0.05, Number(clip.speed) || 1);
    const originalEnd = clipEnd(clip);
    if (edge === 'start') {
      if (sourceUnavailable && delta < 0) return;
      const earliestStart = Math.max(0, clip.startFrame - Math.floor((Number(clip.inFrame) || 0) / speed));
      const requestedStart = snapFrame(next, clip.startFrame + delta, changedIds);
      const nextStart = Math.max(earliestStart, Math.min(originalEnd - 1, requestedStart));
      const nextDuration = originalEnd - nextStart;
      if (nextDuration < 1) return;
      clip.inFrame = Math.max(0, (Number(clip.inFrame) || 0) + Math.round((nextStart - clip.startFrame) * speed));
      clip.startFrame = nextStart;
      clip.durationFrames = nextDuration;
    } else {
      if (sourceUnavailable && delta > 0) return;
      const maximumDuration = Math.max(1, Math.floor((sourceFrames - (Number(clip.inFrame) || 0)) / speed));
      const maximumEnd = clip.startFrame + maximumDuration;
      const requestedEnd = snapFrame(next, originalEnd + delta, changedIds);
      const nextEnd = Math.max(clip.startFrame + 1, Math.min(maximumEnd, requestedEnd));
      clip.durationFrames = Math.max(1, nextEnd - clip.startFrame);
    }
    clip.metadata = {
      ...(clip.metadata || {}),
      sourceDurationFramesAtInsert: sourceFrames,
      sourceFullDuration: (Number(clip.inFrame) || 0) === 0 && clip.durationFrames >= Math.floor(sourceFrames / speed),
      userTrimmed: true,
    };
  });

  if (ripple) {
    refs.forEach(({ track, clip }) => {
      const originalEnd = originalEnds.get(clip.id);
      const deltaChange = clipEnd(clip) - originalEnd;
      if (deltaChange) shiftAfter(track, originalEnd, deltaChange, changedIds);
    });
  } else {
    const activeIdsByTrack = new Map();
    refs.forEach(({ track, clip }) => {
      const ids = activeIdsByTrack.get(track.id) || new Set();
      ids.add(clip.id);
      activeIdsByTrack.set(track.id, ids);
    });
    next.timeline.tracks.forEach((track) => {
      const activeIds = activeIdsByTrack.get(track.id);
      if (activeIds?.size) resolveOverwriteOverlaps(track, activeIds);
    });
  }

  next.timeline.playheadFrame = clipEnd(refs[0].clip);
  return markDirty(next);
}

export function rollEditClip(project, clipId, deltaFrames = 0) {
  const next = cloneProject(project);
  const { track, clip } = findClip(next, clipId);
  if (!track || !clip || track.locked) return next;
  const delta = Math.round(deltaFrames || 0);
  if (!delta) return next;
  const clips = sortedClips(track);
  const index = clips.findIndex((item) => item.id === clip.id);
  const previous = clips[index - 1];
  const nextClip = clips[index + 1];

  if (previous && Math.abs(clip.startFrame - clipEnd(previous)) <= 1) {
    const applied = Math.max(-previous.durationFrames + 1, Math.min(delta, clip.durationFrames - 1));
    previous.durationFrames += applied;
    clip.startFrame += applied;
    clip.inFrame += applied;
    clip.durationFrames -= applied;
    next.timeline.playheadFrame = clip.startFrame;
    return markDirty(next);
  }

  if (nextClip && Math.abs(clipEnd(clip) - nextClip.startFrame) <= 1) {
    const applied = Math.max(-clip.durationFrames + 1, Math.min(delta, nextClip.durationFrames - 1));
    clip.durationFrames += applied;
    nextClip.startFrame += applied;
    nextClip.inFrame += applied;
    nextClip.durationFrames -= applied;
    next.timeline.playheadFrame = clipEnd(clip);
    return markDirty(next);
  }

  return next;
}

export function slipClip(project, clipId, deltaFrames = 0) {
  const next = cloneProject(project);
  const refs = linkedClipRefs(next, clipId).filter(({ track }) => track && !track.locked);
  const delta = Math.round(deltaFrames || 0);
  if (!refs.length || !delta) return next;
  const assets = getGlobalAssets(next);
  refs.forEach(({ clip }) => {
    const asset = assets.find((item) => item.id === clip.assetId);
    const sourceFrames = asset?.durationFrames || clip.durationFrames;
    const maxIn = Math.max(0, sourceFrames - clip.durationFrames);
    clip.inFrame = Math.max(0, Math.min(maxIn, clip.inFrame + delta));
  });
  next.timeline.playheadFrame = refs[0].clip.startFrame;
  return markDirty(next);
}

export function slideClip(project, clipId, deltaFrames = 0) {
  const next = cloneProject(project);
  const { track, clip } = findClip(next, clipId);
  if (!track || !clip || track.locked) return next;
  const delta = Math.round(deltaFrames || 0);
  if (!delta) return next;
  const clips = sortedClips(track);
  const index = clips.findIndex((item) => item.id === clip.id);
  const previous = clips[index - 1];
  const nextClip = clips[index + 1];
  const maxLeft = previous ? clip.startFrame - previous.startFrame - 1 : clip.startFrame;
  const maxRight = nextClip ? clipEnd(nextClip) - clipEnd(clip) - 1 : Number.POSITIVE_INFINITY;
  const applied = Math.max(-maxLeft, Math.min(delta, maxRight));
  if (!Number.isFinite(applied) || !applied) return next;

  if (previous && applied < 0) previous.durationFrames += applied;
  if (previous && applied > 0) previous.durationFrames += applied;
  clip.startFrame += applied;
  if (nextClip) {
    nextClip.startFrame += applied;
    nextClip.inFrame += applied;
    nextClip.durationFrames -= applied;
  }
  next.timeline.playheadFrame = clip.startFrame;
  return markDirty(next);
}

export function rateStretchClip(project, clipId, deltaFrames = 0) {
  const next = cloneProject(project);
  const refs = linkedClipRefs(next, clipId).filter(({ track }) => track && !track.locked);
  const delta = Math.round(deltaFrames || 0);
  if (!refs.length || !delta) return next;
  refs.forEach(({ clip }) => {
    const originalDuration = clip.durationFrames;
    const nextDuration = Math.max(1, originalDuration + delta);
    clip.durationFrames = nextDuration;
    clip.speed = Math.max(0.05, Number(((originalDuration / nextDuration) * (clip.speed || 1)).toFixed(4)));
  });
  next.timeline.playheadFrame = clipEnd(refs[0].clip);
  return markDirty(next);
}

export function deleteGapAtFrame(project, frame = 0) {
  const next = cloneProject(project);
  const cursor = Math.max(0, Math.round(frame || 0));
  let changed = false;

  next.timeline.tracks.forEach((track) => {
    if (track.locked) return;
    const clips = sortedClips(track);
    const previous = clips.filter((clip) => clipEnd(clip) <= cursor).pop();
    const nextClip = clips.find((clip) => clip.startFrame > cursor);
    if (!previous || !nextClip) return;
    const gap = nextClip.startFrame - clipEnd(previous);
    if (gap <= 0) return;
    shiftAfter(track, nextClip.startFrame, -gap);
    changed = true;
  });

  if (!changed) return next;
  next.timeline.playheadFrame = cursor;
  return markDirty(next);
}

function removeTrackRange(track, inFrame, outFrame, closeGap = false) {
  const rangeIn = Math.max(0, Math.min(inFrame, outFrame));
  const rangeOut = Math.max(rangeIn + 1, Math.max(inFrame, outFrame));
  const rangeDuration = rangeOut - rangeIn;
  const created = [];
  let changed = false;

  track.clips = (track.clips || []).flatMap((clip) => {
    const start = clip.startFrame;
    const end = clipEnd(clip);
    if (end <= rangeIn) return [clip];
    if (start >= rangeOut) {
      if (closeGap) {
        clip.startFrame = Math.max(0, start - rangeDuration);
        changed = true;
      }
      return [clip];
    }
    if (start >= rangeIn && end <= rangeOut) {
      changed = true;
      return [];
    }

    const speed = Math.max(0.05, Number(clip.speed) || 1);
    if (start < rangeIn && end > rangeOut) {
      const leftDuration = Math.max(1, rangeIn - start);
      const rightDuration = Math.max(1, end - rangeOut);
      const rightClip = {
        ...cloneProject(clip),
        id: `clip_${cryptoId()}`,
        startFrame: closeGap ? rangeIn : rangeOut,
        durationFrames: rightDuration,
        inFrame: Math.max(0, (Number(clip.inFrame) || 0) + Math.round((rangeOut - start) * speed)),
        linkedGroupId: clip.linkedGroupId ? `link_${cryptoId()}` : clip.linkedGroupId,
      };
      clip.durationFrames = leftDuration;
      clip.metadata = {
        ...(clip.metadata || {}),
        userTrimmed: true,
        rangeEdited: true,
      };
      created.push(rightClip);
      changed = true;
      return [clip];
    }

    if (start < rangeIn && end > rangeIn) {
      clip.durationFrames = Math.max(1, rangeIn - start);
      clip.metadata = {
        ...(clip.metadata || {}),
        userTrimmed: true,
        rangeEdited: true,
      };
      changed = true;
      return [clip];
    }

    if (start < rangeOut && end > rangeOut) {
      const trimmedFrames = rangeOut - start;
      clip.startFrame = closeGap ? rangeIn : rangeOut;
      clip.durationFrames = Math.max(1, end - rangeOut);
      clip.inFrame = Math.max(0, (Number(clip.inFrame) || 0) + Math.round(trimmedFrames * speed));
      clip.metadata = {
        ...(clip.metadata || {}),
        userTrimmed: true,
        rangeEdited: true,
      };
      changed = true;
      return [clip];
    }

    return [clip];
  });

  if (created.length) {
    track.clips.push(...created);
  }
  return changed;
}

export function liftTimelineRange(project, inFrame = null, outFrame = null) {
  const next = cloneProject(project);
  const rangeIn = Number.isFinite(Number(inFrame)) ? Math.round(Number(inFrame)) : Number(next.timeline.inFrame);
  const rangeOut = Number.isFinite(Number(outFrame)) ? Math.round(Number(outFrame)) : Number(next.timeline.outFrame);
  if (!Number.isFinite(rangeIn) || !Number.isFinite(rangeOut) || rangeOut <= rangeIn) return next;

  let changed = false;
  next.timeline.tracks.forEach((track) => {
    if (track.locked) return;
    changed = removeTrackRange(track, rangeIn, rangeOut, false) || changed;
  });
  if (!changed) return next;
  next.timeline.playheadFrame = rangeIn;
  return markDirty(next);
}

export function extractTimelineRange(project, inFrame = null, outFrame = null) {
  const next = cloneProject(project);
  const rangeIn = Number.isFinite(Number(inFrame)) ? Math.round(Number(inFrame)) : Number(next.timeline.inFrame);
  const rangeOut = Number.isFinite(Number(outFrame)) ? Math.round(Number(outFrame)) : Number(next.timeline.outFrame);
  if (!Number.isFinite(rangeIn) || !Number.isFinite(rangeOut) || rangeOut <= rangeIn) return next;

  let changed = false;
  next.timeline.tracks.forEach((track) => {
    if (track.locked) return;
    changed = removeTrackRange(track, rangeIn, rangeOut, true) || changed;
  });
  if (!changed) return next;
  next.timeline.playheadFrame = rangeIn;
  return markDirty(next);
}

export function closeGapAtFrame(project, frame = 0) {
  return deleteGapAtFrame(project, frame);
}

function sameSourceAdjacent(leftClip, rightClip) {
  if (!leftClip || !rightClip) return false;
  if (leftClip.assetId !== rightClip.assetId) return false;
  if (leftClip.type !== rightClip.type) return false;
  if (Math.abs(clipEnd(leftClip) - rightClip.startFrame) > 1) return false;
  const leftSpeed = Math.max(0.05, Number(leftClip.speed) || 1);
  const rightSpeed = Math.max(0.05, Number(rightClip.speed) || 1);
  if (Math.abs(leftSpeed - rightSpeed) > 0.001) return false;
  if (Boolean(leftClip.reversed) !== Boolean(rightClip.reversed)) return false;
  const expectedRightIn = (Number(leftClip.inFrame) || 0) + Math.round(leftClip.durationFrames * leftSpeed);
  return Math.abs(expectedRightIn - (Number(rightClip.inFrame) || 0)) <= 1;
}

export function joinThroughEdit(project, clipId) {
  const next = cloneProject(project);
  const refs = linkedClipRefs(next, clipId).filter(({ track }) => track && !track.locked);
  if (!refs.length) return next;
  let changed = false;

  refs.forEach(({ track, clip }) => {
    if (!track || !clip || !track.clips.some((item) => item.id === clip.id)) return;
    const clips = sortedClips(track);
    const index = clips.findIndex((item) => item.id === clip.id);
    const previous = clips[index - 1];
    const nextClip = clips[index + 1];
    if (sameSourceAdjacent(clip, nextClip)) {
      clip.durationFrames += nextClip.durationFrames;
      clip.metadata = {
        ...(clip.metadata || {}),
        throughEditJoinedAt: new Date().toISOString(),
      };
      track.clips = track.clips.filter((item) => item.id !== nextClip.id);
      changed = true;
      return;
    }
    if (sameSourceAdjacent(previous, clip)) {
      previous.durationFrames += clip.durationFrames;
      previous.metadata = {
        ...(previous.metadata || {}),
        throughEditJoinedAt: new Date().toISOString(),
      };
      track.clips = track.clips.filter((item) => item.id !== clip.id);
      changed = true;
    }
  });

  if (!changed) return next;
  next.timeline.playheadFrame = refs[0].clip.startFrame;
  return markDirty(next);
}

export function detachClipAudio(project, clipId) {
  const next = cloneProject(project);
  const { clip } = findClip(next, clipId);
  const groupId = clip?.linkedGroupId;
  if (!groupId) return next;
  let changed = false;
  next.timeline.tracks.forEach((track) => {
    (track.clips || []).forEach((item) => {
      if (item.linkedGroupId !== groupId) return;
      item.linkedGroupId = null;
      item.metadata = {
        ...(item.metadata || {}),
        detachedAt: new Date().toISOString(),
      };
      changed = true;
    });
  });
  return changed ? markDirty(next) : next;
}

export function attachClipAudio(project, clipIds = []) {
  const next = cloneProject(project);
  const refs = selectedClipRefs(next, clipIds);
  const hasVideo = refs.some(({ track, clip }) => track?.type === 'video' || clip?.type === 'video' || clip?.type === 'raw');
  const hasAudio = refs.some(({ track, clip }) => track?.type === 'audio' || clip?.type === 'audio');
  if (!hasVideo || !hasAudio) return next;
  const linkedGroupId = `link_${cryptoId()}`;
  refs.forEach(({ clip }) => {
    clip.linkedGroupId = linkedGroupId;
    clip.metadata = {
      ...(clip.metadata || {}),
      attachedAt: new Date().toISOString(),
    };
  });
  return markDirty(next);
}

export function mergeAudioClips(project, clipIds = []) {
  const next = cloneProject(project);
  const refs = selectedClipRefs(next, clipIds)
    .filter(({ track, clip }) => track?.type === 'audio' || clip?.type === 'audio');
  if (refs.length < 2) return next;
  const linkedGroupId = `link_audio_${cryptoId()}`;
  refs.forEach(({ clip }) => {
    clip.linkedGroupId = linkedGroupId;
    clip.metadata = {
      ...(clip.metadata || {}),
      mergedAudioGroup: linkedGroupId,
    };
  });
  return markDirty(next);
}

export function replaceClipAudio(project, clipId, audioAssetId = null) {
  const next = cloneProject(project);
  const assets = getGlobalAssets(next);
  const asset = assets.find((item) => item.id === audioAssetId && item.kind === 'audio')
    || assets.find((item) => item.kind === 'audio');
  const { track, clip } = findClip(next, clipId);
  if (!asset || !clip) return next;
  const linkedRefs = linkedClipRefs(next, clipId);
  let audioRef = linkedRefs.find((ref) => ref.track?.type === 'audio' || ref.clip?.type === 'audio');

  if (!audioRef?.clip) {
    const audioTrackId = track?.type === 'video' ? pairedTrackId(next, track.id, 'audio') : track?.id;
    const audioTrack = audioTrackId ? findTrack(next, audioTrackId) : firstEditableTrack(next, 'audio');
    if (!audioTrack || audioTrack.locked) return next;
    const linkedGroupId = clip.linkedGroupId || `link_${cryptoId()}`;
    clip.linkedGroupId = linkedGroupId;
    const audioClip = createClip({
      asset,
      trackId: audioTrack.id,
      startFrame: clip.startFrame,
      durationFrames: clip.durationFrames,
      type: 'audio',
      linkedGroupId,
      name: asset.name,
    });
    audioTrack.clips.push(audioClip);
    audioRef = { track: audioTrack, clip: audioClip };
  }

  if (audioRef.track?.locked) return next;
  audioRef.clip.assetId = asset.id;
  audioRef.clip.name = asset.name;
  audioRef.clip.type = 'audio';
  audioRef.clip.inFrame = 0;
  audioRef.clip.durationFrames = clip.durationFrames;
  audioRef.clip.metadata = {
    ...(audioRef.clip.metadata || {}),
    replacedAudioAt: new Date().toISOString(),
    sourceDurationFramesAtInsert: sourceDurationFrames(asset),
  };
  return markDirty(next);
}

export function duplicateTimeline(project, requestedName = null) {
  const next = cloneProject(project);
  syncTimelineRegistry(next);
  const sourceTimeline = cloneProject(next.timeline);
  const groupMap = new Map();
  const duplicatedTimeline = {
    ...sourceTimeline,
    id: `timeline_${cryptoId()}`,
    name: requestedName || `${sourceTimeline.name || 'Timeline'} copy`,
    playheadFrame: sourceTimeline.playheadFrame || 0,
    parentTimelineId: null,
    rootTimelineId: null,
    sourceClipId: null,
    markers: (sourceTimeline.markers || []).map((marker) => ({ ...marker, id: `mark_${cryptoId()}` })),
    tracks: (sourceTimeline.tracks || []).map((track) => ({
      ...track,
      clips: (track.clips || []).map((clip) => {
        const nextClip = cloneProject(clip);
        nextClip.id = `clip_${cryptoId()}`;
        if (nextClip.linkedGroupId) {
          if (!groupMap.has(nextClip.linkedGroupId)) groupMap.set(nextClip.linkedGroupId, `link_${cryptoId()}`);
          nextClip.linkedGroupId = groupMap.get(nextClip.linkedGroupId);
        }
        return nextClip;
      }),
    })),
    cache: {
      enabled: true,
      status: 'dirty',
      dirty: true,
      previewFrames: [],
      segments: [],
      version: 1,
      frameCount: timelineLengthFromTracks(sourceTimeline.tracks || []),
      generatedAt: null,
      updatedAt: new Date().toISOString(),
    },
  };
  duplicatedTimeline.rootTimelineId = duplicatedTimeline.id;
  next.timeline = duplicatedTimeline;
  next.activeTimelineId = duplicatedTimeline.id;
  next.timelineNavigation = [];
  return markDirty(next);
}

export function createTimeline(project, requestedName = null) {
  const next = cloneProject(project);
  syncTimelineRegistry(next);
  const baseName = String(requestedName || '').trim();
  const timelineNames = new Set(
    [next.timeline, ...(next.timelineLibrary || [])]
      .map((timeline) => String(timeline?.name || '').trim().toLowerCase())
      .filter(Boolean),
  );
  let sequence = 1;
  let safeName = baseName || `Timeline ${Math.max(1, (next.timelineLibrary || []).filter((timeline) => !timeline?.parentTimelineId).length + 1)}`;
  while (timelineNames.has(safeName.toLowerCase())) {
    sequence += 1;
    safeName = `${baseName || 'Timeline'} ${sequence}`;
  }
  const fps = Math.max(1, Number(next.timeline?.frameRate || next.settings?.frameRate || 24) || 24);
  const defaultVideoTrack = createTrack('V1', 'video', 'Video 1', 0, TRACK_COLOR_PALETTE[0]);
  const defaultAudioTrack = createTrack('A1', 'audio', 'Audio 1', 1, TRACK_COLOR_PALETTE[1]);
  next.timeline = {
    id: `timeline_${cryptoId()}`,
    name: safeName,
    frameRate: fps,
    playheadFrame: 0,
    snapping: true,
    linkedSelection: true,
    magneticTimeline: true,
    view: {
      zoom: 1,
    },
    rootTimelineId: null,
    parentTimelineId: null,
    tracks: [defaultVideoTrack, defaultAudioTrack],
    markers: [],
    compoundClips: [],
    nestedTimelines: [],
    audio: defaultTimelineAudioState(),
    cache: {
      enabled: true,
      status: 'dirty',
      dirty: true,
      previewFrames: [],
      segments: [],
      version: 1,
      frameCount: 0,
      generatedAt: null,
      updatedAt: new Date().toISOString(),
    },
  };
  next.timeline.rootTimelineId = next.timeline.id;
  next.activeTimelineId = next.timeline.id;
  next.timelineNavigation = [];
  return markDirty(next);
}

export function openTimeline(project, timelineId = null) {
  const next = cloneProject(project);
  if (!timelineId) return next;
  syncTimelineRegistry(next);
  const targetTimeline = timelineById(next, timelineId);
  if (!targetTimeline?.id) return next;
  next.timeline = cloneProject(targetTimeline);
  next.activeTimelineId = targetTimeline.id;
  next.timelineNavigation = [];
  return syncLegacyMediaAlias(next);
}

export function deleteTimeline(project, timelineId = null) {
  const next = cloneProject(project);
  syncTimelineRegistry(next);
  const targetId = timelineId || next.activeTimelineId || next.timeline?.id;
  const timelines = (next.timelineLibrary || []).filter((timeline) => timeline?.id && !timeline.parentTimelineId);
  if (!targetId || timelines.length <= 1) return next;
  const targetIndex = timelines.findIndex((timeline) => timeline.id === targetId);
  if (targetIndex < 0) return next;
  const remaining = timelines.filter((timeline) => timeline.id !== targetId);
  next.timelineLibrary = (next.timelineLibrary || []).filter((timeline) => timeline.id !== targetId);
  if (next.timeline?.id === targetId || next.activeTimelineId === targetId) {
    const fallback = remaining[Math.max(0, Math.min(targetIndex, remaining.length - 1))] || remaining[0];
    if (fallback) {
      next.timeline = cloneProject(fallback);
      next.activeTimelineId = fallback.id;
      next.timelineNavigation = [];
    }
  }
  return markDirty(syncLegacyMediaAlias(next));
}

export function flattenCompoundClip(project, clipId) {
  const next = cloneProject(project);
  const { track, clip } = findClip(next, clipId);
  const nestedTimelineId = clip?.metadata?.nestedTimelineId;
  if (!track || !clip || !nestedTimelineId || track.locked) return next;
  syncTimelineRegistry(next);
  const nestedTimeline = next.timelineLibrary.find((timeline) => timeline.id === nestedTimelineId);
  if (!nestedTimeline) return next;
  const startFrame = clip.startFrame;
  const compoundClipId = clip.metadata?.compoundClipId || null;
  const linkedGroupId = clip.linkedGroupId || null;
  const linkMap = new Map();
  const clonesByTrack = [];

  (nestedTimeline.tracks || []).forEach((nestedTrack) => {
    const targetTrack = findTrack(next, nestedTrack.id)
      || firstEditableTrack(next, nestedTrack.type || 'video');
    if (!targetTrack || targetTrack.locked) return;
    (nestedTrack.clips || []).forEach((nestedClip) => {
      const restoredClip = cloneProject(nestedClip);
      restoredClip.id = `clip_${cryptoId()}`;
      restoredClip.trackId = targetTrack.id;
      restoredClip.startFrame = startFrame + (Number(nestedClip.startFrame) || 0);
      if (restoredClip.linkedGroupId) {
        if (!linkMap.has(restoredClip.linkedGroupId)) linkMap.set(restoredClip.linkedGroupId, `link_${cryptoId()}`);
        restoredClip.linkedGroupId = linkMap.get(restoredClip.linkedGroupId);
      }
      restoredClip.metadata = {
        ...(restoredClip.metadata || {}),
        flattenedFromNestedTimelineId: nestedTimelineId,
      };
      clonesByTrack.push({ targetTrack, restoredClip });
    });
  });

  if (!clonesByTrack.length) return next;
  const removeCompoundClip = (item) => (
    item.id === clip.id
    || (compoundClipId && item.metadata?.compoundClipId === compoundClipId)
    || (linkedGroupId && item.linkedGroupId === linkedGroupId && item.metadata?.nestedTimelineId === nestedTimelineId)
  );
  next.timeline.tracks.forEach((timelineTrack) => {
    timelineTrack.clips = (timelineTrack.clips || []).filter((item) => !removeCompoundClip(item));
  });
  clonesByTrack.forEach(({ targetTrack, restoredClip }) => {
    targetTrack.clips.push(restoredClip);
  });
  next.timeline.compoundClips = (next.timeline.compoundClips || []).filter((item) => item.nestedTimelineId !== nestedTimelineId);
  next.timeline.nestedTimelines = (next.timeline.nestedTimelines || []).filter((item) => item.id !== nestedTimelineId);
  next.timeline.playheadFrame = startFrame;
  return markDirty(next);
}

export function addTransition(project, clipId, name = 'Cross Dissolve', durationFrames = 24) {
  const next = cloneProject(project);
  const { track, clip } = findClip(next, clipId);
  if (!track || !clip || track.locked) return next;
  const clips = sortedClips(track);
  const index = clips.findIndex((item) => item.id === clip.id);
  const nextClip = clips[index + 1];
  const definition = createTransitionDescriptor(name, durationFrames);
  const alignedBetween = nextClip && Math.abs(clipEnd(clip) - nextClip.startFrame) <= 1;
  const transitionId = `transition_${cryptoId()}`;

  next.timeline.tracks.forEach((timelineTrack) => {
    timelineTrack.clips.forEach((timelineClip) => {
      timelineClip.transitions = (timelineClip.transitions || []).filter((item) => item.sourceClipId !== clip.id);
    });
  });

  const transition = {
    id: transitionId,
    ...definition,
    alignment: alignedBetween ? 'between' : 'end',
    sourceClipId: clip.id,
    targetClipId: alignedBetween ? nextClip.id : null,
    role: 'source',
  };
  clip.transitions = (clip.transitions || []).filter((item) => item.role !== 'source');
  clip.transitions.push(transition);
  if (nextClip && transition.alignment === 'between') {
    nextClip.transitions = (nextClip.transitions || []).filter((item) => item.id !== transitionId && item.role !== 'target');
    nextClip.transitions.push({
      ...transition,
      role: 'target',
      alignment: 'start',
    });
  }
  return markDirty(next);
}

export function updateTransition(project, clipId, transitionId, updates = {}) {
  const next = cloneProject(project);
  const { clip } = findClip(next, clipId);
  if (!clip) return next;
  const transition = (clip.transitions || []).find((item) => (
    transitionId ? item.id === transitionId : item.role === 'source'
  ));
  if (!transition) return next;
  const name = TIMELINE_TRANSITION_DEFINITIONS[updates.name] ? updates.name : transition.name;
  const definition = createTransitionDescriptor(name, updates.durationFrames ?? transition.durationFrames, updates.params || transition.params);
  next.timeline.tracks.forEach((track) => {
    track.clips.forEach((item) => {
      item.transitions = (item.transitions || []).map((entry) => (
        entry.id === transition.id
          ? {
            ...entry,
            name: definition.name,
            durationFrames: definition.durationFrames,
            mode: definition.mode,
            params: definition.params,
          }
          : entry
      ));
    });
  });
  return markDirty(next);
}

export function removeTransition(project, clipId, transitionId = null) {
  const next = cloneProject(project);
  const { clip } = findClip(next, clipId);
  if (!clip) return next;
  const targetTransition = (clip.transitions || []).find((item) => (
    transitionId ? item.id === transitionId : (item.role === 'source' || item.role === 'target')
  ));
  if (!targetTransition) return next;
  next.timeline.tracks.forEach((track) => {
    track.clips.forEach((item) => {
      item.transitions = (item.transitions || []).filter((transition) => transition.id !== targetTransition.id);
    });
  });
  return markDirty(next);
}

export function evaluateTimelineTransition(project, frame = null) {
  const safeFrame = Math.max(0, Math.round(frame ?? project.timeline?.playheadFrame ?? 0));
  const soloVideoIds = new Set((project.timeline?.tracks || []).filter((track) => track.type === 'video' && track.solo).map((track) => track.id));
  const videoTracks = (project.timeline?.tracks || []).filter((track) => (
    track.type === 'video' && !track.muted && (!soloVideoIds.size || soloVideoIds.has(track.id))
  ));

  for (const track of videoTracks) {
    const clips = sortedClips(track);
    for (let index = 0; index < clips.length; index += 1) {
      const clip = clips[index];
      const sourceTransition = (clip.transitions || []).find((transition) => transition.role === 'source');
      if (!sourceTransition) continue;
      const duration = Math.max(1, Math.round(sourceTransition.durationFrames || 1));
      const transitionStart = Math.max(clip.startFrame, clipEnd(clip) - duration);
      const transitionEnd = clipEnd(clip);
      if (safeFrame < transitionStart || safeFrame > transitionEnd) continue;
      const nextClip = sourceTransition.targetClipId
        ? clips.find((item) => item.id === sourceTransition.targetClipId)
        : clips[index + 1] || null;
      const progress = Math.max(0, Math.min(1, (safeFrame - transitionStart) / duration));
      return {
        id: sourceTransition.id,
        name: sourceTransition.name,
        mode: sourceTransition.mode,
        durationFrames: duration,
        progress,
        transitionStart,
        transitionEnd,
        sourceClip: clip,
        targetClip: nextClip,
        params: sourceTransition.params || {},
        trackId: track.id,
      };
    }
  }

  return null;
}

export function createTextClip(project, trackId, startFrame, text = 'CutX Title', options = {}) {
  const next = cloneProject(project);
  const track = createTimelineTrackIfMissing(next, 'video', trackId);
  if (!track || track.type !== 'video' || track.locked) return next;
  const durationFrames = Math.max(1, Math.round(Number(options.durationFrames) || 120));
  const variant = options.variant || 'title';
  track.clips.push(createClip({
    asset: { id: null, kind: 'video', name: text, durationFrames },
    trackId: track.id,
    startFrame,
    durationFrames,
    name: text,
    inFrame: Math.max(0, Math.round(Number(options.inFrame) || 0)),
    speed: Math.max(0.05, Number(options.speed) || 1),
    metadata: {
      ...options.metadata,
      generatedOverlay: true,
      overlayVariant: variant,
    },
  }));
  const created = track.clips[track.clips.length - 1];
  created.metadata.text = {
    value: text,
    variant,
    font: variant === 'credits' ? 'CiNENOX Mono' : 'CiNENOX Sans',
    size: variant === 'subtitle' ? 42 : variant === 'lower-third' ? 56 : variant === 'credits' ? 40 : 64,
    color: '#ffffff',
    shadow: true,
    opacity: 1,
    position: variant === 'subtitle'
      ? { x: 0.5, y: 0.88, anchor: 'bottom-center' }
      : variant === 'lower-third'
        ? { x: 0.18, y: 0.82, anchor: 'bottom-left' }
        : variant === 'credits'
          ? { x: 0.5, y: 0.7, anchor: 'center' }
          : { x: 0.5, y: 0.5, anchor: 'center' },
    align: variant === 'lower-third' ? 'left' : 'center',
    background: variant === 'subtitle' ? 'rgba(0,0,0,0.32)' : 'transparent',
  };
  return markDirty(next);
}

function detectSubtitleFormat(asset = {}, subtitleText = '') {
  const extension = extensionOf(asset?.name || asset?.path || '');
  if (extension === 'vtt') return 'vtt';
  if (extension === 'ass' || extension === 'ssa') return 'ass';
  if (extension === 'sbv') return 'sbv';
  if (extension === 'ttml' || extension === 'dfxp') return 'ttml';
  if (extension === 'scc') return 'scc';
  if (extension === 'stl') return 'stl';
  const safeText = String(subtitleText || '').trimStart();
  if (safeText.startsWith('WEBVTT')) return 'vtt';
  if (/\[Script Info\]|\[Events\]/i.test(safeText)) return 'ass';
  if (/<tt[\s>]|<p\b[^>]*begin=/i.test(safeText)) return 'ttml';
  if (/^\d+:\d+:\d+\.\d+\s*,\s*\d+:\d+:\d+\.\d+/m.test(safeText)) return 'sbv';
  return 'srt';
}

function parseSubtitleTimestamp(value, format = 'srt') {
  const safe = String(value || '').trim();
  if (!safe) return null;
  const normalized = format === 'srt'
    ? safe.replace(',', '.')
    : safe;
  const parts = normalized.split(':');
  if (parts.length < 3) return null;
  const hours = Number(parts[0]) || 0;
  const minutes = Number(parts[1]) || 0;
  const seconds = Number(parts[2]) || 0;
  if (![hours, minutes, seconds].every((item) => Number.isFinite(item))) return null;
  return Math.max(0, (hours * 3600) + (minutes * 60) + seconds);
}

function subtitleFrameFromSeconds(seconds, fps = 24) {
  return Math.max(0, Math.round(Math.max(0, Number(seconds) || 0) * Math.max(1, Number(fps) || 24)));
}

function formatSubtitleTimestamp(seconds, format = 'srt') {
  const safeSeconds = Math.max(0, Number(seconds) || 0);
  const totalMilliseconds = Math.round(safeSeconds * 1000);
  const hours = Math.floor(totalMilliseconds / 3600000);
  const minutes = Math.floor((totalMilliseconds % 3600000) / 60000);
  const secs = Math.floor((totalMilliseconds % 60000) / 1000);
  const milliseconds = totalMilliseconds % 1000;
  const separator = format === 'vtt' ? '.' : ',';
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}${separator}${String(milliseconds).padStart(3, '0')}`;
}

export function parseSubtitleText(subtitleText, asset = {}) {
  const text = String(subtitleText || '').replace(/\r/g, '').trim();
  if (!text) return [];
  const format = detectSubtitleFormat(asset, text);

  if (format === 'vtt') {
    return text
      .split(/\n\s*\n+/)
      .map((block) => block.trim())
      .filter(Boolean)
      .map((block, index) => {
        const lines = block.split('\n').filter(Boolean);
        const timingLine = lines.find((line) => line.includes('-->'));
        if (!timingLine) return null;
        const [startRaw, endRaw] = timingLine.split('-->').map((value) => value.trim().split(/\s+/)[0]);
        const startSeconds = parseSubtitleTimestamp(startRaw, 'vtt');
        const endSeconds = parseSubtitleTimestamp(endRaw, 'vtt');
        if (!Number.isFinite(startSeconds) || !Number.isFinite(endSeconds) || endSeconds <= startSeconds) return null;
        const textLines = lines.slice(lines.indexOf(timingLine) + 1);
        return {
          id: `subtitle_${index + 1}`,
          index: index + 1,
          startSeconds,
          endSeconds,
          text: textLines.join('\n').trim(),
        };
      })
      .filter((item) => item?.text);
  }

  if (format === 'sbv') {
    return text
      .split(/\n\s*\n+/)
      .map((block) => block.trim())
      .filter(Boolean)
      .map((block, index) => {
        const lines = block.split('\n').filter(Boolean);
        const timingLine = lines[0];
        if (!timingLine?.includes(',')) return null;
        const [startRaw, endRaw] = timingLine.split(',').map((value) => value.trim());
        const startSeconds = parseSubtitleTimestamp(startRaw, 'vtt');
        const endSeconds = parseSubtitleTimestamp(endRaw, 'vtt');
        if (!Number.isFinite(startSeconds) || !Number.isFinite(endSeconds) || endSeconds <= startSeconds) return null;
        return {
          id: `subtitle_${index + 1}`,
          index: index + 1,
          startSeconds,
          endSeconds,
          text: lines.slice(1).join('\n').trim(),
        };
      })
      .filter((item) => item?.text);
  }

  if (format === 'ttml') {
    return [...text.matchAll(/<p\b[^>]*begin="([^"]+)"[^>]*end="([^"]+)"[^>]*>([\s\S]*?)<\/p>/gi)]
      .map((match, index) => {
        const startSeconds = parseSubtitleTimestamp(match[1], 'vtt');
        const endSeconds = parseSubtitleTimestamp(match[2], 'vtt');
        if (!Number.isFinite(startSeconds) || !Number.isFinite(endSeconds) || endSeconds <= startSeconds) return null;
        const cueText = String(match[3] || '')
          .replace(/<br\s*\/?>/gi, '\n')
          .replace(/<[^>]+>/g, '')
          .trim();
        return cueText
          ? {
            id: `subtitle_${index + 1}`,
            index: index + 1,
            startSeconds,
            endSeconds,
            text: cueText,
          }
          : null;
      })
      .filter((item) => item?.text);
  }

  if (format === 'scc' || format === 'stl') {
    return [];
  }

  if (format === 'ass') {
    return text
      .split('\n')
      .filter((line) => /^Dialogue:/i.test(line))
      .map((line, index) => {
        const payload = line.replace(/^Dialogue:\s*/i, '');
        const parts = payload.split(',');
        if (parts.length < 10) return null;
        const startSeconds = parseSubtitleTimestamp(parts[1], 'ass');
        const endSeconds = parseSubtitleTimestamp(parts[2], 'ass');
        if (!Number.isFinite(startSeconds) || !Number.isFinite(endSeconds) || endSeconds <= startSeconds) return null;
        const textValue = parts.slice(9).join(',').replace(/\\N/g, '\n').replace(/\{[^}]+\}/g, '').trim();
        return {
          id: `subtitle_${index + 1}`,
          index: index + 1,
          startSeconds,
          endSeconds,
          text: textValue,
        };
      })
      .filter((item) => item?.text);
  }

  return text
    .split(/\n\s*\n+/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block, index) => {
      const lines = block.split('\n').map((line) => line.trimEnd());
      const timingLineIndex = lines.findIndex((line) => line.includes('-->'));
      if (timingLineIndex < 0) return null;
      const timingLine = lines[timingLineIndex];
      const [startRaw, endRaw] = timingLine.split('-->').map((value) => value.trim().split(/\s+/)[0]);
      const startSeconds = parseSubtitleTimestamp(startRaw, 'srt');
      const endSeconds = parseSubtitleTimestamp(endRaw, 'srt');
      if (!Number.isFinite(startSeconds) || !Number.isFinite(endSeconds) || endSeconds <= startSeconds) return null;
      const cueIndex = Number(lines[0]);
      const textLines = lines.slice(timingLineIndex + 1);
      return {
        id: `subtitle_${index + 1}`,
        index: Number.isFinite(cueIndex) ? cueIndex : index + 1,
        startSeconds,
        endSeconds,
        text: textLines.join('\n').trim(),
      };
    })
    .filter((item) => item?.text);
}

function subtitleOverlayTrack(project, preferredTrackId = null) {
  const preferred = preferredTrackId ? findTrack(project, preferredTrackId) : null;
  if (preferred && preferred.type === 'video' && !preferred.locked) return preferred;
  const videoTracks = (project.timeline?.tracks || []).filter((track) => track.type === 'video' && !track.locked);
  return videoTracks.find((track) => ['titles', 'subtitles', 'graphics'].some((keyword) => String(track.name || '').toLowerCase().includes(keyword)))
    || videoTracks[0]
    || createTimelineTrackIfMissing(project, 'video', preferredTrackId || 'V1');
}

export function insertSubtitleAssetClips(project, assetId, subtitleText, options = {}) {
  const next = cloneProject(project);
  const asset = getGlobalAssets(next).find((item) => item.id === assetId);
  if (!asset) return next;
  const cues = parseSubtitleText(subtitleText, asset);
  if (!cues.length) return next;
  const fps = Math.max(1, Number(next.timeline?.frameRate || next.settings?.frameRate || asset.frameRate || 24) || 24);
  const track = subtitleOverlayTrack(next, options.trackId || options.videoTrackId || 'V1');
  if (!track) return next;

  const baseFrame = Math.max(0, Math.round(Number(options.startFrame ?? next.timeline.playheadFrame ?? 0) || 0));
  const replaceExisting = options.replaceExisting === true;
  const cueWindowStart = baseFrame + subtitleFrameFromSeconds(cues[0].startSeconds, fps);
  const cueWindowEnd = baseFrame + subtitleFrameFromSeconds(cues[cues.length - 1].endSeconds, fps);
  if (replaceExisting) filterOverlaps(track, cueWindowStart, cueWindowEnd);

  cues.forEach((cue) => {
    const startFrame = baseFrame + subtitleFrameFromSeconds(cue.startSeconds, fps);
    const endFrame = baseFrame + subtitleFrameFromSeconds(cue.endSeconds, fps);
    const durationFrames = Math.max(1, endFrame - startFrame);
    const label = cue.text.replace(/\s+/g, ' ').trim().slice(0, 48) || `Subtitle ${cue.index}`;
    const clip = createClip({
      asset: {
        id: asset.id,
        kind: 'video',
        name: label,
        durationFrames,
      },
      trackId: track.id,
      startFrame,
      durationFrames,
      name: label,
      metadata: {
        generatedOverlay: true,
        overlayVariant: 'subtitle',
        subtitle: {
          assetId: asset.id,
          index: cue.index,
          startSeconds: cue.startSeconds,
          endSeconds: cue.endSeconds,
          text: cue.text,
        },
      },
    });
    clip.metadata.text = {
      value: cue.text,
      variant: 'subtitle',
      font: 'CiNENOX Sans',
      size: 42,
      color: '#ffffff',
      shadow: true,
      opacity: 1,
      align: 'center',
      background: 'rgba(0,0,0,0.32)',
      position: { x: 0.5, y: 0.88, anchor: 'bottom-center' },
    };
    insertSingleClip(track, clip);
  });

  track.clips.sort((left, right) => left.startFrame - right.startFrame);
  next.timeline.playheadFrame = cueWindowStart;
  return markDirty(next);
}

export function exportTimelineSubtitles(project, options = {}) {
  const fps = Math.max(1, Number(project?.timeline?.frameRate || project?.settings?.frameRate || 24) || 24);
  const targetTrackId = options.trackId || null;
  const targetAssetId = options.assetId || null;
  const cues = (project?.timeline?.tracks || [])
    .filter((track) => track.type === 'video' && (!targetTrackId || track.id === targetTrackId))
    .flatMap((track) => (track.clips || [])
      .filter((clip) => (
        (clip.metadata?.text?.variant === 'subtitle' || clip.metadata?.overlayVariant === 'subtitle')
        && (!targetAssetId || clip.assetId === targetAssetId || clip.metadata?.subtitle?.assetId === targetAssetId)
      ))
      .map((clip) => {
        const startSeconds = Number.isFinite(Number(clip.metadata?.subtitle?.startSeconds))
          ? Number(clip.metadata.subtitle.startSeconds)
          : Math.max(0, Number(clip.startFrame || 0) / fps);
        const endSeconds = Number.isFinite(Number(clip.metadata?.subtitle?.endSeconds))
          ? Number(clip.metadata.subtitle.endSeconds)
          : Math.max(startSeconds + (1 / fps), Number((clip.startFrame || 0) + (clip.durationFrames || 1)) / fps);
        const text = String(clip.metadata?.subtitle?.text || clip.metadata?.text?.value || clip.name || '').trim();
        return {
          index: Number(clip.metadata?.subtitle?.index) || 0,
          startSeconds,
          endSeconds,
          text,
        };
      }))
    .filter((cue) => cue.text)
    .sort((left, right) => left.startSeconds - right.startSeconds)
    .map((cue, index) => ({ ...cue, index: index + 1 }));

  return cues
    .map((cue) => [
      String(cue.index),
      `${formatSubtitleTimestamp(cue.startSeconds, options.format || 'srt')} --> ${formatSubtitleTimestamp(cue.endSeconds, options.format || 'srt')}`,
      cue.text,
      '',
    ].join('\n'))
    .join('\n')
    .trim();
}

function normalizeRenderQueuePriorities(queue = []) {
  return queue
    .sort((left, right) => {
      const leftPriority = Number(left.priority) || 0;
      const rightPriority = Number(right.priority) || 0;
      if (leftPriority !== rightPriority) return leftPriority - rightPriority;
      return String(left.createdAt || '').localeCompare(String(right.createdAt || ''));
    })
    .map((job, index) => ({
      ...job,
      priority: index + 1,
    }));
}

function finishRenderJobHistory(next, job) {
  if (!job?.id) return;
  next.exportHistory = [
    {
      ...job,
      completedAt: job.completedAt || new Date().toISOString(),
    },
    ...(next.exportHistory || []).filter((entry) => entry.id !== job.id),
  ].slice(0, 40);
}

export function createRenderJob(project, preset = 'YouTube') {
  const next = cloneProject(project);
  const descriptor = typeof preset === 'object' && preset !== null
    ? createRenderJobDescriptor(next, preset)
    : createRenderJobDescriptor(next, { preset });
  next.renderQueue = normalizeRenderQueuePriorities([
    ...(next.renderQueue || []),
    descriptor,
  ]);
  return markDirty(next);
}

export function queueBatchRenderJobs(project, options = {}) {
  const next = cloneProject(project);
  const jobs = createBatchRenderJobDescriptors(next, options);
  const existingCount = (next.renderQueue || []).length;
  next.renderQueue = normalizeRenderQueuePriorities([
    ...(next.renderQueue || []),
    ...jobs.map((job, index) => ({
      ...job,
      priority: existingCount + index + 1,
    })),
  ]);
  return markDirty(next);
}

export function updateRenderJob(project, jobId, updates = {}) {
  const next = cloneProject(project);
  const queue = Array.isArray(next.renderQueue) ? next.renderQueue : [];
  const job = queue.find((entry) => entry.id === jobId || entry.desktopJobId === jobId);
  if (!job) return next;

  Object.assign(job, updates || {});
  if ('progress' in updates) job.progress = Math.max(0, Math.min(100, Number(updates.progress) || 0));
  if ('etaSeconds' in updates) job.etaSeconds = Math.max(0, Number(updates.etaSeconds) || 0);
  if ('priority' in updates) job.priority = Math.max(1, Number(updates.priority) || job.priority || 1);
  if (updates.status === 'Rendering' && !job.startedAt) job.startedAt = new Date().toISOString();
  if (['Complete', 'Failed', 'Canceled'].includes(job.status)) {
    if (!job.completedAt) job.completedAt = new Date().toISOString();
    finishRenderJobHistory(next, job);
  }
  next.renderQueue = normalizeRenderQueuePriorities(queue);
  return markDirty(next);
}

export function removeRenderJob(project, jobId) {
  const next = cloneProject(project);
  next.renderQueue = normalizeRenderQueuePriorities((next.renderQueue || []).filter((job) => job.id !== jobId && job.desktopJobId !== jobId));
  next.exportHistory = (next.exportHistory || []).filter((job) => job.id !== jobId && job.desktopJobId !== jobId);
  return markDirty(next);
}

export function tickRenderQueue(project) {
  const next = cloneProject(project);
  const job = (next.renderQueue || []).find((item) => ['Queued', 'Rendering', 'Retrying'].includes(item.status));
  if (!job) return next;
  job.status = 'Rendering';
  job.startedAt = job.startedAt || new Date().toISOString();
  job.progress = Math.min(100, (Number(job.progress) || 0) + 18);
  job.etaSeconds = Math.max(0, (Number(job.etaSeconds) || 0) - 3);
  if (job.progress >= 100) {
    job.status = 'Complete';
    job.completedAt = new Date().toISOString();
    finishRenderJobHistory(next, job);
  }
  next.renderQueue = normalizeRenderQueuePriorities(next.renderQueue || []);
  return markDirty(next);
}

export function serializeCutXProject(project) {
  return JSON.stringify({
    schema: 'com.cinenox.cnx.project',
    version: 1,
    extension: CNX_PROJECT_EXTENSION,
    generatedBy: 'CiNENOX Studio Pro - CutX module powered by rCreateX Media Engine',
    globalMediaPool: project.globalMediaPool,
    project: {
      ...project,
      mediaPool: undefined,
    },
  }, null, 2);
}

export function createOtioLikeTimeline(project) {
  return {
    OTIO_SCHEMA: 'Timeline.1',
    name: project.timeline.name,
    tracks: project.timeline.tracks.map((track) => ({
      OTIO_SCHEMA: 'Track.1',
      name: track.name,
      kind: track.type === 'audio' ? 'Audio' : 'Video',
      children: sortedClips(track).map((clip) => ({
        OTIO_SCHEMA: 'Clip.2',
        name: clip.name,
        source_range: {
          start_time: { value: clip.inFrame, rate: project.timeline.frameRate },
          duration: { value: clip.durationFrames, rate: project.timeline.frameRate },
        },
        metadata: clip.metadata,
      })),
    })),
  };
}

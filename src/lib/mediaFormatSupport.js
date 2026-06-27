const mediaFormats = {
  videoFormats: [
    'mp4', 'mov', 'm4v', 'mpeg', 'mpg', 'm2v', 'ts', 'mts', 'm2ts', 'vob', 'm3u8', 'mpd',
    'mkv', 'avi', 'webm', 'mxf', 'mp2', 'wmv', 'asf', 'flv', 'f4v', 'ogv', '3gp', '3g2', 'dv', 'qt',
  ],
  rawFormats: ['cinemadng', 'dng', 'braw', 'r3d', 'cin', 'j2c', 'j2k', 'jp2', 'crm', 'ari', 'arri'],
  audioFormats: ['wav', 'pcm', 'bwf', 'mp3', 'aac', 'flac', 'alac', 'm4a', 'ogg', 'opus', 'aif', 'aiff', 'wma', 'ac3', 'eac3'],
  imageFormats: ['png', 'jpg', 'jpeg', 'tif', 'tiff', 'webp', 'avif', 'gif', 'bmp', 'heic', 'heif'],
  vfxFormats: ['exr', 'psd', 'dpx', 'tga'],
  lutFormats: ['cube'],
  subtitleFormats: ['srt', 'vtt', 'ass', 'ssa', 'sbv', 'ttml', 'dfxp', 'scc', 'stl', 'txt'],
  threeDFormats: ['fbx', 'obj', 'abc', 'usd', 'usdz'],
  exportFormats: [
    'MP4',
    'MOV',
    'MXF',
    'MKV',
    'AVI',
    'WEBM',
    'Image Sequence',
    'DPX',
    'EXR',
    'PNG Sequence',
    'TIFF Sequence',
    'JPEG Sequence',
    'DCP',
    'Audio Only',
    'WAV',
    'MP3',
    'AAC',
  ],
  exportCodecMap: {
    MP4: ['H264', 'H265', 'AV1'],
    MOV: ['ProRes 422', 'ProRes HQ', 'ProRes 4444', 'DNxHD', 'DNxHR', 'H264', 'H265'],
    MXF: ['DNxHD', 'DNxHR', 'H264', 'H265', 'JPEG2000'],
    MKV: ['H264', 'H265', 'AV1', 'VP9'],
    AVI: ['H264', 'MJPEG'],
    WEBM: ['AV1', 'VP9'],
    'Image Sequence': ['PNG', 'TIFF', 'JPEG', 'EXR', 'DPX'],
    DPX: ['DPX'],
    EXR: ['EXR'],
    'PNG Sequence': ['PNG'],
    'TIFF Sequence': ['TIFF'],
    'JPEG Sequence': ['JPEG'],
    DCP: ['JPEG2000'],
    'Audio Only': ['PCM', 'WAV', 'AIFF', 'FLAC', 'MP3', 'AAC', 'ALAC'],
    WAV: ['PCM', 'WAV'],
    MP3: ['MP3'],
    AAC: ['AAC'],
  },
  mimeTypes: {
    mp4: 'video/mp4',
    mov: 'video/quicktime',
    m4v: 'video/x-m4v',
    mpeg: 'video/mpeg',
    mpg: 'video/mpeg',
    m2v: 'video/mpeg',
    ts: 'video/mp2t',
    mts: 'video/mp2t',
    m2ts: 'video/mp2t',
    vob: 'video/dvd',
    m3u8: 'application/vnd.apple.mpegurl',
    mpd: 'application/dash+xml',
    mkv: 'video/x-matroska',
    avi: 'video/x-msvideo',
    webm: 'video/webm',
    mxf: 'application/mxf',
    mp2: 'video/mpeg',
    wmv: 'video/x-ms-wmv',
    asf: 'video/x-ms-asf',
    flv: 'video/x-flv',
    f4v: 'video/x-f4v',
    ogv: 'video/ogg',
    '3gp': 'video/3gpp',
    '3g2': 'video/3gpp2',
    dv: 'video/x-dv',
    qt: 'video/quicktime',
    mp3: 'audio/mpeg',
    wav: 'audio/wav',
    pcm: 'audio/wav',
    bwf: 'audio/wav',
    aac: 'audio/aac',
    flac: 'audio/flac',
    alac: 'audio/mp4',
    m4a: 'audio/mp4',
    ogg: 'audio/ogg',
    opus: 'audio/opus',
    aif: 'audio/aiff',
    aiff: 'audio/aiff',
    wma: 'audio/x-ms-wma',
    ac3: 'audio/ac3',
    eac3: 'audio/eac3',
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    tif: 'image/tiff',
    tiff: 'image/tiff',
    webp: 'image/webp',
    avif: 'image/avif',
    gif: 'image/gif',
    bmp: 'image/bmp',
    heic: 'image/heic',
    heif: 'image/heif',
    exr: 'image/x-exr',
    psd: 'image/vnd.adobe.photoshop',
    dpx: 'image/x-dpx',
    tga: 'image/x-tga',
    cin: 'image/x-cineon',
    j2c: 'image/j2c',
    j2k: 'image/jp2',
    jp2: 'image/jp2',
    srt: 'application/x-subrip',
    vtt: 'text/vtt',
    ass: 'text/x-ssa',
    ssa: 'text/x-ssa',
    sbv: 'text/plain',
    ttml: 'application/ttml+xml',
    dfxp: 'application/ttml+xml',
    scc: 'text/plain',
    stl: 'application/octet-stream',
    txt: 'text/plain',
  },
};

export const VIDEO_FORMATS = [...mediaFormats.videoFormats];
export const RAW_FORMATS = [...mediaFormats.rawFormats];
export const AUDIO_FORMATS = [...mediaFormats.audioFormats];
export const IMAGE_FORMATS = [...mediaFormats.imageFormats];
export const VFX_FORMATS = [...mediaFormats.vfxFormats];
export const LUT_FORMATS = [...mediaFormats.lutFormats];
export const SUBTITLE_FORMATS = [...mediaFormats.subtitleFormats];
export const THREE_D_FORMATS = [...mediaFormats.threeDFormats];
export const EXPORT_FORMATS = [...mediaFormats.exportFormats];
export const EXPORT_CODEC_OPTIONS_BY_FORMAT = { ...(mediaFormats.exportCodecMap || {}) };
export const EXPORT_CODECS = [...new Set(Object.values(EXPORT_CODEC_OPTIONS_BY_FORMAT).flat())];
export const MIME_TYPES = { ...(mediaFormats.mimeTypes || {}) };

export const VIDEO_FORMATS_DOTTED = VIDEO_FORMATS.map((extension) => `.${extension}`);
export const RAW_FORMATS_DOTTED = RAW_FORMATS.map((extension) => `.${extension}`);
export const PREVIEW_VIDEO_FORMATS = [...new Set([...VIDEO_FORMATS, ...RAW_FORMATS])];
export const PREVIEW_VIDEO_FORMATS_DOTTED = PREVIEW_VIDEO_FORMATS.map((extension) => `.${extension}`);

const videoSet = new Set(VIDEO_FORMATS);
const rawSet = new Set(RAW_FORMATS);
const audioSet = new Set(AUDIO_FORMATS);
const imageSet = new Set(IMAGE_FORMATS);
const vfxSet = new Set(VFX_FORMATS);
const lutSet = new Set(LUT_FORMATS);
const subtitleSet = new Set(SUBTITLE_FORMATS);
const threeDSet = new Set(THREE_D_FORMATS);

export function mediaExtension(value = '') {
  const normalized = String(value || '').trim().toLowerCase();
  if (!normalized) return '';
  const dotIndex = normalized.lastIndexOf('.');
  if (dotIndex >= 0 && dotIndex < normalized.length - 1) return normalized.slice(dotIndex + 1);
  return normalized.replace(/^\./, '');
}

export function classifyMediaKind(value = '') {
  const extension = mediaExtension(value);
  if (!extension) return 'unknown';
  if (audioSet.has(extension)) return 'audio';
  if (imageSet.has(extension)) return 'image';
  if (vfxSet.has(extension)) return 'vfx';
  if (lutSet.has(extension)) return 'lut';
  if (subtitleSet.has(extension)) return 'subtitle';
  if (rawSet.has(extension)) return 'raw';
  if (threeDSet.has(extension)) return '3d';
  if (videoSet.has(extension)) return 'video';
  return 'unknown';
}

export function isImagePath(targetPath = '') {
  return classifyMediaKind(targetPath) === 'image';
}

export function isVideoPath(targetPath = '') {
  const kind = classifyMediaKind(targetPath);
  return kind === 'video' || kind === 'raw';
}

export function isAudioPath(targetPath = '') {
  return classifyMediaKind(targetPath) === 'audio';
}

export function isSubtitlePath(targetPath = '') {
  return classifyMediaKind(targetPath) === 'subtitle';
}

export function mediaMimeType(targetPath = '') {
  const extension = mediaExtension(targetPath);
  return MIME_TYPES[extension] || 'application/octet-stream';
}

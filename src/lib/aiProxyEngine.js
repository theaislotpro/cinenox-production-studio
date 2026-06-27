import { PREVIEW_VIDEO_FORMATS_DOTTED } from './mediaFormatSupport.js';

export const proxyVideoExtensions = [...PREVIEW_VIDEO_FORMATS_DOTTED];

export const proxyCodecs = ['H264', 'H265', 'ProRes Proxy', 'DNxHD Proxy'];
export const proxyResolutions = ['Original', '2160p', '1080p', '720p'];
export const proxyLuts = ['Midnight Teal', 'Neo Blue', 'Film Look', 'Neutral', 'None'];

const lutFilters = {
  'Midnight Teal': 'eq=contrast=1.04:saturation=1.06:gamma=1.0',
  'Neo Blue': 'eq=contrast=1.06:saturation=1.08:gamma=0.98',
  'Film Look': 'eq=contrast=1.08:saturation=1.02:gamma=1.0',
  Neutral: '',
  None: '',
};

export function normalizePath(value = '') {
  return String(value).replace(/\\/g, '/').replace(/\/+$/g, '');
}

export function basename(filePath = '') {
  const normalized = normalizePath(filePath);
  const parts = normalized.split('/').filter(Boolean);
  return parts.length ? parts[parts.length - 1] : normalized;
}

export function extension(filePath = '') {
  const name = basename(filePath);
  const dot = name.lastIndexOf('.');
  if (dot <= 0 || dot === name.length - 1) return '';
  return name.slice(dot).toLowerCase();
}

export function stem(filePath = '') {
  const name = basename(filePath);
  const dot = name.lastIndexOf('.');
  return dot <= 0 ? name : name.slice(0, dot);
}

export function dirname(filePath = '') {
  const normalized = normalizePath(filePath);
  const slash = normalized.lastIndexOf('/');
  return slash <= 0 ? '' : normalized.slice(0, slash);
}

export function joinPath(parts = [], separator = '/') {
  const cleaned = parts
    .filter((part) => part !== undefined && part !== null && String(part).trim() !== '')
    .map((part, index) => {
      const value = String(part);
      return index === 0
        ? value.replace(/[\\/]+$/g, '')
        : value.replace(/^[\\/]+|[\\/]+$/g, '');
    });
  return cleaned.join(separator);
}

export function relativeFolder(root, filePath) {
  const rootPath = normalizePath(root);
  const mediaPath = normalizePath(filePath);
  const rootPrefix = rootPath.endsWith('/') ? rootPath : `${rootPath}/`;
  const lowerRoot = rootPrefix.toLowerCase();
  const lowerMedia = mediaPath.toLowerCase();

  if (!lowerMedia.startsWith(lowerRoot)) return '';

  const relative = mediaPath.slice(rootPrefix.length);
  const parts = relative.split('/').filter(Boolean);
  if (parts.length <= 1) return '';
  return parts.slice(0, -1).join('/');
}

export function isSupportedProxyVideo(filePath) {
  return proxyVideoExtensions.includes(extension(filePath));
}

export function cameraFormatLabel(filePath) {
  switch (extension(filePath).replace('.', '')) {
    case 'r3d':
      return 'RED RAW';
    case 'braw':
      return 'Blackmagic RAW';
    case 'ari':
    case 'arri':
      return 'ARRI';
    case 'crm':
      return 'Canon Cinema RAW';
    case 'mxf':
      return 'MXF';
    default:
      return '';
  }
}

export function outputExtensionForCodec(codec) {
  return codec === 'ProRes Proxy' || codec === 'DNxHD Proxy' ? '.mov' : '.mp4';
}

export function outputCodecArgs(codec, bitrate = '8M') {
  switch (codec) {
    case 'H265':
      return ['-c:v', 'libx265', '-b:v', bitrate];
    case 'ProRes Proxy':
      return ['-c:v', 'prores_ks', '-profile:v', '0'];
    case 'DNxHD Proxy':
      return ['-c:v', 'dnxhd', '-b:v', bitrate];
    case 'H264':
    default:
      return ['-c:v', 'libx264', '-b:v', bitrate];
  }
}

export function scaleFilterForResolution(resolution) {
  switch (resolution) {
    case '2160p':
      return 'scale=-2:2160';
    case '1080p':
      return 'scale=-2:1080';
    case '720p':
      return 'scale=-2:720';
    default:
      return '';
  }
}

export function escapeFilterText(value = '') {
  return String(value)
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/:/g, '\\:')
    .replace(/,/g, '\\,');
}

export function overlayLabel(sourceName, overlay = {}) {
  const parts = [];
  if (overlay.includeFileName) parts.push(sourceName);
  if (overlay.includeExtension) {
    const ext = extension(sourceName).replace('.', '').toUpperCase();
    if (ext) parts.push(ext);
  }
  if (overlay.includeCameraFormat) {
    const label = cameraFormatLabel(sourceName);
    if (label) parts.push(label);
  }
  if (overlay.customText?.trim()) parts.push(overlay.customText.trim());
  return parts.length ? parts.join(' | ') : sourceName;
}

export function videoFilters({ sourceName, resolution = 'Original', overlay = {}, lut = 'None' }) {
  const filters = [];
  const scale = scaleFilterForResolution(resolution);
  const lutFilter = lutFilters[lut] || '';

  if (scale) filters.push(scale);
  if (lutFilter) filters.push(lutFilter);

  if (overlay.enabled) {
    const text = escapeFilterText(overlayLabel(sourceName, overlay));
    filters.push(
      `drawtext=text='${text}':x=24:y=h-th-24:fontsize=24:fontcolor=white:box=1:boxcolor=black@0.65:boxborderw=12`,
    );
  }

  if (overlay.includeTimecode) {
    filters.push(
      "drawtext=text='%{pts\\:hms}':x=w-tw-24:y=h-th-24:fontsize=24:fontcolor=white:box=1:boxcolor=black@0.65:boxborderw=12",
    );
  }

  if (overlay.includeLetterbox) {
    filters.push('drawbox=x=0:y=0:w=iw:h=ih*0.08:color=black@0.78:t=fill');
    filters.push('drawbox=x=0:y=ih-ih*0.08:w=iw:h=ih*0.08:color=black@0.78:t=fill');
  }

  return filters;
}

export function createProxyArgs({
  inputPath,
  outputPath,
  sourceName = basename(inputPath),
  codec = 'H264',
  bitrate = '8M',
  resolution = 'Original',
  overlay = {},
  lut = 'None',
}) {
  const filters = videoFilters({ sourceName, resolution, overlay, lut });

  return [
    '-y',
    '-i',
    inputPath,
    '-map',
    '0:v:0',
    '-map',
    '0:a?',
    ...(filters.length ? ['-vf', filters.join(',')] : []),
    ...outputCodecArgs(codec, bitrate),
    '-c:a',
    'aac',
    '-b:a',
    '192k',
    '-map_metadata',
    '0',
    '-movflags',
    '+faststart',
    outputPath,
  ];
}

export function createProxyPlan({
  sources,
  destinationRoot,
  sourceRoot = '',
  codec = 'H264',
  bitrate = '8M',
  resolution = 'Original',
  overlay = {},
  lut = 'None',
  separator = '/',
}) {
  return sources
    .filter((source) => isSupportedProxyVideo(source.path || source.filePath || source.name))
    .map((source) => {
      const inputPath = source.path || source.filePath || source.name;
      const originalName = source.originalName || basename(inputPath);
      const folder = source.relativeFolder ?? relativeFolder(sourceRoot, inputPath);
      const outputName = `${stem(originalName)}${outputExtensionForCodec(codec)}`;
      const outputPath = joinPath([destinationRoot, folder, outputName], separator);

      return {
        id: source.id || inputPath,
        source,
        inputPath,
        outputPath,
        outputName,
        relativeFolder: folder,
        codec,
        bitrate,
        resolution,
        lut,
        cameraFormat: cameraFormatLabel(originalName),
        args: createProxyArgs({
          inputPath,
          outputPath,
          sourceName: originalName,
          codec,
          bitrate,
          resolution,
          overlay,
          lut,
        }),
      };
    });
}

export function createDemoProxySources(mediaItems, sourceRoot = '/Master') {
  return mediaItems
    .filter((item) => item.type === 'video')
    .map((item, index) => ({
      id: item.id,
      path: `${sourceRoot}/Card_${index < 2 ? 'A' : 'B'}/${item.name}`,
      relativeFolder: `Card_${index < 2 ? 'A' : 'B'}`,
      originalName: item.name,
      metadata: item,
    }));
}

export function planProgress(plan, completedCount = 0) {
  if (!plan.length) return 0;
  return Math.round((completedCount / plan.length) * 100);
}

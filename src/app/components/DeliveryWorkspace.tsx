import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock3,
  Copy,
  Crop,
  ExternalLink,
  FileText,
  Film,
  FolderOpen,
  Layers3,
  Maximize2,
  Monitor,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { PreviewPanel } from './PreviewPanel';
import { AUDIO_EFFECT_DEFINITIONS } from '../../lib/audioEffects';
import { EXPORT_CODEC_OPTIONS_BY_FORMAT, EXPORT_FORMATS } from '../../lib/cutxEngine';
import { VIDEO_EFFECT_DEFINITIONS } from '../../lib/videoEffects';

const FIRST_COPY_PROFILES = [
  'First Copy',
  'Master Copy',
  'Review Copy',
  'Client Copy',
  'Archive Copy',
];

const DELIVERY_PRESETS = [
  'YouTube',
  'Instagram',
  'TikTok',
  'Facebook',
  'WhatsApp',
  'Cinema DCP',
  'OTT',
  'Broadcast',
  'Custom',
];

const VIDEO_CODEC_OPTIONS = [
  'H264',
  'H265',
  'ProRes 422',
  'ProRes HQ',
  'ProRes 4444',
  'DNxHD',
  'DNxHR',
  'AV1',
  'VP9',
  'JPEG2000',
  'PNG',
  'TIFF',
  'JPEG',
  'EXR',
  'DPX',
];

const AUDIO_CODEC_OPTIONS = ['AAC', 'PCM', 'WAV', 'AIFF', 'FLAC', 'MP3', 'ALAC'];

const RESOLUTION_OPTIONS = ['Auto', '720p', '1080p', '1440p', '2160p', '4096', 'Custom'];
const FRAME_RATE_OPTIONS = ['Auto', '23.976', '24', '25', '29.97', '30', '50', '59.94', '60', 'Custom'];
const ASPECT_RATIO_OPTIONS = ['Auto', '16:9', '9:16', '1:1', '4:3', '2.39:1', '2.35:1', '2.76:1', 'Custom'];
const QUALITY_OPTIONS = ['Low', 'Medium', 'High', 'Maximum', 'Custom Bitrate'];
const COLOR_SPACE_OPTIONS = ['Rec709', 'Rec2020', 'DCI-P3', 'ACES', 'HDR10', 'HLG'];
const RENDER_RANGE_OPTIONS = [
  'Entire Timeline',
  'In To Out',
  'Selected Clips',
  'Selected Tracks',
  'Selected Timeline',
];
const RENDER_MODE_OPTIONS = ['Background', 'Foreground'];
const SUBTITLE_OPTIONS = ['Off', 'Burn In', 'Separate File', 'SRT', 'VTT', 'ASS'];
const AUDIO_CHANNEL_OPTIONS = ['Mono', 'Stereo', '2.1', '5.1', '7.1'];
const SAMPLE_RATE_OPTIONS = ['44.1 kHz', '48 kHz', '96 kHz'];
const BIT_DEPTH_OPTIONS = ['16-bit', '24-bit', '32-bit float'];
const LOUDNESS_OPTIONS = ['-23 LUFS', '-16 LUFS', '-14 LUFS', '-12 LUFS'];

const RENDER_RANGE_MAP = {
  'Entire Timeline': 'current',
  'In To Out': 'in-out',
  'Selected Clips': 'selected-clips',
  'Selected Tracks': 'selected-range',
  'Selected Timeline': 'current',
};

function frameTimecode(frame = 0, fps = 24) {
  const rate = Math.max(1, Number(fps) || 24);
  const value = Math.max(0, Math.round(Number(frame) || 0));
  const totalSeconds = Math.floor(value / rate);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const frames = value % Math.round(rate);
  return [hours, minutes, seconds, frames].map((part) => String(part).padStart(2, '0')).join(':');
}

function formatDuration(seconds = 0) {
  const value = Math.max(0, Number(seconds) || 0);
  const hours = Math.floor(value / 3600);
  const minutes = Math.floor((value % 3600) / 60);
  const secs = Math.floor(value % 60);
  if (hours) return `${hours}h ${minutes}m`;
  if (minutes) return `${minutes}m ${secs}s`;
  return `${secs}s`;
}

function formatBytes(value = 0) {
  const bytes = Math.max(0, Number(value) || 0);
  if (bytes < 1024) return `${bytes.toFixed(0)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function statusLabel(status = 'Queued') {
  if (status === 'Complete') return 'Completed';
  if (status === 'Canceled') return 'Cancelled';
  return status || 'Queued';
}

function statusTone(status = '') {
  if (status === 'Complete') return 'text-[#8fe1ab] border-[#314f3e] bg-[#132118]';
  if (status === 'Failed') return 'text-[#ef9a9f] border-[#523038] bg-[#231519]';
  if (status === 'Canceled') return 'text-[#a6acb7] border-[#343842] bg-[#181b20]';
  if (status === 'Paused') return 'text-[#f0c87a] border-[#4b4128] bg-[#241f15]';
  if (status === 'Rendering') return 'text-[#7fd0ff] border-[#29415f] bg-[#101a27]';
  return 'text-[#d4dae6] border-[#313743] bg-[#171b22]';
}

function settingKey(project = {}) {
  const scopeKey = project?.timeline?.id || project?.id || project?.name || 'default';
  return `cutx.delivery.settings.${scopeKey}`;
}

function safeJsonParse(value, fallback) {
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

function clonePreviewElement(preview, extraProps = {}) {
  if (!React.isValidElement(preview)) return preview;
  return React.cloneElement(preview, extraProps);
}

function buildTimelineDurationFrames(timeline = {}) {
  const tracks = Array.isArray(timeline.tracks) ? timeline.tracks : [];
  const trackEnd = tracks.flatMap((track) => (track.clips || []).map((clip) => Number(clip.startFrame || 0) + Number(clip.durationFrames || 1)));
  const markerEnd = Array.isArray(timeline.markers) ? timeline.markers.map((marker) => Number(marker.frame || 0) + 1) : [];
  return Math.max(1, timeline.playheadFrame || 0, ...trackEnd, ...markerEnd);
}

function defaultVideoCodecForFormat(format = 'MP4') {
  const normalized = String(format || 'MP4');
  if (normalized === 'MOV') return 'ProRes HQ';
  if (normalized === 'MXF') return 'DNxHR';
  if (normalized === 'WEBM') return 'AV1';
  if (normalized === 'DCP') return 'JPEG2000';
  if (normalized === 'Image Sequence') return 'PNG';
  if (normalized === 'DPX') return 'DPX';
  if (normalized === 'EXR') return 'EXR';
  if (normalized === 'PNG Sequence') return 'PNG';
  if (normalized === 'TIFF Sequence') return 'TIFF';
  if (normalized === 'JPEG Sequence') return 'JPEG';
  if (normalized === 'WAV') return 'PCM';
  if (normalized === 'MP3') return 'MP3';
  if (normalized === 'AAC') return 'AAC';
  if (normalized === 'Audio Only') return 'PCM';
  return 'H264';
}

function defaultDeliveryBundle(preset = 'Custom') {
  switch (preset) {
    case 'YouTube':
      return { format: 'MP4', videoCodec: 'H264', resolution: '1080p', frameRate: 'Auto', aspectRatio: '16:9', bitrate: 'High', colorSpace: 'Rec709', subtitles: 'Burn In', proxy: 'On', quality: 'High' };
    case 'Instagram':
      return { format: 'MP4', videoCodec: 'H264', resolution: '1080p', frameRate: '30', aspectRatio: '9:16', bitrate: 'High', colorSpace: 'Rec709', subtitles: 'Burn In', proxy: 'On', quality: 'High' };
    case 'TikTok':
      return { format: 'MP4', videoCodec: 'H264', resolution: '1080p', frameRate: '30', aspectRatio: '9:16', bitrate: 'High', colorSpace: 'Rec709', subtitles: 'Burn In', proxy: 'On', quality: 'High' };
    case 'Facebook':
      return { format: 'MP4', videoCodec: 'H264', resolution: '1080p', frameRate: 'Auto', aspectRatio: '16:9', bitrate: 'High', colorSpace: 'Rec709', subtitles: 'Burn In', proxy: 'On', quality: 'High' };
    case 'WhatsApp':
      return { format: 'MP4', videoCodec: 'H264', resolution: '720p', frameRate: 'Auto', aspectRatio: 'Auto', bitrate: 'Medium', colorSpace: 'Rec709', subtitles: 'Burn In', proxy: 'On', quality: 'Medium' };
    case 'Cinema DCP':
      return { format: 'DCP', videoCodec: 'JPEG2000', resolution: '4096', frameRate: '24', aspectRatio: '2.39:1', bitrate: 'Maximum', colorSpace: 'DCI-P3', subtitles: 'Separate File', proxy: 'Off', quality: 'Maximum' };
    case 'OTT':
      return { format: 'MOV', videoCodec: 'H265', resolution: '2160p', frameRate: 'Auto', aspectRatio: '16:9', bitrate: 'High', colorSpace: 'Rec2020', subtitles: 'Separate File', proxy: 'Off', quality: 'Maximum' };
    case 'Broadcast':
      return { format: 'MXF', videoCodec: 'DNxHR', resolution: '1080p', frameRate: 'Auto', aspectRatio: '16:9', bitrate: 'High', colorSpace: 'Rec709', subtitles: 'Separate File', proxy: 'Off', quality: 'High' };
    case 'Custom':
    default:
      return {};
  }
}

function firstCopyBundle(preset = 'First Copy') {
  switch (preset) {
    case 'Master Copy':
      return { format: 'MOV', videoCodec: 'ProRes HQ', audioCodec: 'PCM', resolution: '2160p', frameRate: 'Auto', aspectRatio: 'Auto', quality: 'Maximum', colorSpace: 'Rec709', subtitles: 'Separate File', proxy: 'Off', metadata: 'On', normalizeAudio: true };
    case 'Review Copy':
      return { format: 'MP4', videoCodec: 'H264', audioCodec: 'AAC', resolution: '1080p', frameRate: 'Auto', aspectRatio: 'Auto', quality: 'High', bitrate: 'High', subtitles: 'Burn In', proxy: 'On', metadata: 'On', normalizeAudio: true };
    case 'Client Copy':
      return { format: 'MP4', videoCodec: 'H265', audioCodec: 'AAC', resolution: '1080p', frameRate: 'Auto', aspectRatio: '16:9', quality: 'High', bitrate: 'High', subtitles: 'Separate File', proxy: 'On', metadata: 'On', normalizeAudio: true };
    case 'Archive Copy':
      return { format: 'MOV', videoCodec: 'ProRes 4444', audioCodec: 'PCM', resolution: '2160p', frameRate: 'Auto', aspectRatio: 'Auto', quality: 'Maximum', colorSpace: 'Rec709', subtitles: 'Separate File', proxy: 'Off', metadata: 'On', alpha: 'On', normalizeAudio: true };
    case 'First Copy':
    default:
      return { format: 'MP4', videoCodec: 'H264', audioCodec: 'AAC', resolution: 'Auto', frameRate: 'Auto', aspectRatio: 'Auto', quality: 'High', bitrate: 'High', subtitles: 'Burn In', proxy: 'On', metadata: 'On', normalizeAudio: true };
  }
}

function collectVerification(project = {}) {
  const timeline = project.timeline || {};
  const tracks = Array.isArray(timeline.tracks) ? timeline.tracks : [];
  const assets = Array.isArray(project?.globalMediaPool?.assets) ? project.globalMediaPool.assets : [];
  const assetById = new Map(assets.map((asset) => [asset.id, asset]));

  const allClips = tracks.flatMap((track) => (track.clips || []).map((clip) => ({ clip, track })));
  const offlineAssets = assets.filter((asset) => asset.offline || asset.missing);
  const missingClipAssets = allClips
    .filter(({ clip }) => {
      const asset = assetById.get(clip.assetId);
      return asset?.offline || asset?.missing || clip.offline === true || clip.missing === true;
    })
    .map(({ clip }) => clip.id);

  const fontFamilies = new Set();
  allClips.forEach(({ clip }) => {
    const candidates = [
      clip?.metadata?.fontFamily,
      clip?.metadata?.subtitle?.fontFamily,
      clip?.metadata?.text?.fontFamily,
      clip?.style?.fontFamily,
    ].filter(Boolean);
    candidates.forEach((font) => fontFamilies.add(String(font)));
  });

  const missingFonts = new Set();
  if (typeof document !== 'undefined' && document.fonts?.check) {
    fontFamilies.forEach((font) => {
      if (!document.fonts.check(`12px "${font}"`)) missingFonts.add(font);
    });
  }

  const unsupportedEffectNames = [];
  allClips.forEach(({ clip }) => {
    (clip.effects || []).forEach((effect) => {
      if (!VIDEO_EFFECT_DEFINITIONS[effect?.name]) unsupportedEffectNames.push(effect?.name || 'Unknown Video Effect');
    });
    (clip.audioEffects || []).forEach((effect) => {
      if (!AUDIO_EFFECT_DEFINITIONS[effect?.name]) unsupportedEffectNames.push(effect?.name || 'Unknown Audio Effect');
    });
  });

  const missingAudio = allClips.filter(({ clip }) => {
    if (clip.type !== 'audio') return false;
    const asset = assetById.get(clip.assetId);
    return asset?.offline || asset?.missing || clip.offline === true || clip.missing === true;
  }).length;

  return {
    missingMedia: offlineAssets.length || missingClipAssets.length,
    offlineMedia: offlineAssets.length,
    missingFonts: missingFonts.size,
    missingAudio,
    unsupportedEffects: new Set(unsupportedEffectNames).size,
  };
}

function buildJobOutputEstimate(job = {}) {
  const bitrateLabel = String(job.bitrate || '').toLowerCase();
  const baseRate =
    bitrateLabel.includes('maximum') ? 180_000_000 :
    bitrateLabel.includes('high') ? 90_000_000 :
    bitrateLabel.includes('medium') ? 38_000_000 :
    bitrateLabel.includes('low') ? 16_000_000 :
    Number(job.bitrate) || 28_000_000;
  const seconds = Math.max(1, Number(job.durationSeconds) || Number(job.etaSeconds) || 1);
  return formatBytes((baseRate / 8) * seconds);
}

function SectionTitle({ eyebrow, title, meta, icon: Icon }) {
  return (
    <div className="flex items-center justify-between gap-3 pb-2">
      <div className="min-w-0">
        <div className="flex items-center gap-2 text-[9px] uppercase tracking-[0.22em] text-[#8590a3]">
          {Icon ? <Icon size={11} /> : null}
          <span>{eyebrow}</span>
        </div>
        <div className="mt-1 text-[12px] font-semibold text-[#edf4ff]">{title}</div>
      </div>
      {meta ? <div className="text-[10px] text-[#a8b1c1]">{meta}</div> : null}
    </div>
  );
}

function SettingRow({ label, children, hint = '' }) {
  return (
    <label className="grid grid-cols-[124px_minmax(0,1fr)] items-center gap-3">
      <div className="min-w-0">
        <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#8f97a6]">{label}</div>
        {hint ? <div className="mt-1 text-[9px] text-[#666f7f]">{hint}</div> : null}
      </div>
      {children}
    </label>
  );
}

function SelectField({ value, onChange, options, disabled = false, className = '' }) {
  return (
    <select
      value={value}
      onChange={onChange}
      disabled={disabled}
      className={`h-7 w-full rounded-[4px] border border-[#4c4f57] bg-[#23242a] px-2.5 text-[10px] text-[#edf4ff] outline-none transition hover:border-[#6a6d77] disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
    >
      {options.map((option) => (
        <option key={option} value={option}>{option}</option>
      ))}
    </select>
  );
}

function ChipButton({ active, children, onClick, title = '', compact = false }) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      className={`inline-flex items-center justify-center rounded-[4px] border px-2.5 transition cutx-chip ${
        compact ? 'h-7 text-[10px]' : 'h-8 text-[10px]'
      } ${
        active
          ? 'cutx-chip-active'
          : 'border-[#5b5f67] bg-[#303138] text-[#d8dde6] hover:border-[#70747e] hover:text-white'
      }`}
    >
      {children}
    </button>
  );
}

function StatTile({ label, value, tone = 'neutral', sublabel = '' }) {
  const toneClass = tone === 'good'
    ? 'border-[#314f3e] bg-[#132118] text-[#8fe1ab]'
    : tone === 'warn'
      ? 'border-[#4b4128] bg-[#241f15] text-[#f0c87a]'
      : tone === 'bad'
        ? 'border-[#523038] bg-[#231519] text-[#ef9a9f]'
        : 'border-[#313743] bg-[#171b22] text-[#edf4ff]';
  return (
    <div className={`rounded-[6px] border px-2.5 py-2 ${toneClass}`}>
      <div className="text-[8px] uppercase tracking-[0.18em] opacity-75">{label}</div>
      <div className="mt-1 text-[13px] font-semibold text-[#edf4ff]">{value}</div>
      {sublabel ? <div className="mt-1 text-[8px] text-[#aab2c0]">{sublabel}</div> : null}
    </div>
  );
}

function TrackPreview({ timeline, fps, playheadFrame, onSeek, onTogglePlay, isPlaying, mediaAssets = [], selectedClipId = null, onSelectClip }) {
  const tracks = Array.isArray(timeline.tracks) ? timeline.tracks : [];
  const markers = Array.isArray(timeline.markers) ? timeline.markers : [];
  const durationFrames = buildTimelineDurationFrames(timeline);
  const playbackLabel = `${frameTimecode(playheadFrame, fps)} / ${frameTimecode(durationFrames, fps)}`;
  const assetById = useMemo(() => new Map(mediaAssets.map((asset) => [asset.id, asset])), [mediaAssets]);
  const timelineClips = useMemo(() => (
    tracks.flatMap((track) => (
      (track.clips || []).map((clip) => {
        const asset = assetById.get(clip.assetId) || null;
        const startFrame = Number(clip.startFrame || 0);
        const duration = Math.max(1, Number(clip.durationFrames || 1));
        return {
          track,
          clip,
          asset,
          startFrame,
          durationFrames: duration,
          endFrame: startFrame + duration,
          label: clip.name || asset?.name || 'Clip',
        };
      })
    )).sort((left, right) => left.startFrame - right.startFrame || String(left.track.id || '').localeCompare(String(right.track.id || '')))
  ), [assetById, tracks]);
  const activeClip = timelineClips.find((item) => item.clip.id === selectedClipId) || timelineClips[0] || null;
  const seekFromPointer = (event) => {
    if (!onSeek) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const ratio = rect.width ? (event.clientX - rect.left) / rect.width : 0;
    const nextFrame = Math.max(0, Math.min(durationFrames, Math.round(durationFrames * Math.max(0, Math.min(1, ratio)))));
    onSeek(nextFrame);
  };

  const clipSummary = (item) => {
    const codec = item.asset?.metadata?.codec || (item.track.type === 'audio' ? 'PCM' : 'H.264');
    const resolution = item.asset?.resolution || item.asset?.metadata?.resolution || (item.track.type === 'audio' ? 'Audio' : 'Timeline');
    const audioChannels = item.asset?.metadata?.audioChannels ? (
      item.asset.metadata.audioChannels >= 6 ? '5.1'
        : item.asset.metadata.audioChannels === 8 ? '7.1'
          : item.asset.metadata.audioChannels === 2 ? 'Stereo'
            : `${item.asset.metadata.audioChannels}ch`
    ) : '';
    return [codec, resolution, audioChannels].filter(Boolean).join(' · ');
  };

  return (
    <section className="min-h-0 overflow-hidden rounded-[6px] border border-[#42464f] bg-[#2a2c32]">
      <div className="flex items-center justify-between border-b border-[#3b3f47] px-3 py-2">
        <SectionTitle eyebrow="Timeline Viewer" title={timeline.name || 'Timeline 1'} meta={playbackLabel} icon={Layers3} />
        <div className="flex items-center gap-2">
          <ChipButton compact active={false} onClick={() => onSeek?.(0)} title="Jump to start">
            <Monitor size={11} className="mr-1" />
            Start
          </ChipButton>
          <ChipButton compact active={isPlaying} onClick={onTogglePlay} title="Play or pause timeline">
            {isPlaying ? <Pause size={11} className="mr-1" /> : <Play size={11} className="mr-1" />}
            {isPlaying ? 'Pause' : 'Play'}
          </ChipButton>
        </div>
      </div>
      <div className="space-y-3 p-3">
        <div className="rounded-[6px] border border-[#3a3e46] bg-[#22252b] p-3">
          <div className="flex items-center justify-between text-[8px] uppercase tracking-[0.2em] text-[#8290a2]">
            <span>Timeline Clips</span>
            <span>{timelineClips.length} clips</span>
          </div>
          <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
            {timelineClips.slice(0, 10).map((item) => {
              const isActive = item.clip.id === selectedClipId;
              const thumbnailSrc = item.asset?.thumbnail || item.asset?.thumbnailPath || '';
              return (
                <button
                  key={item.clip.id}
                  type="button"
                  onClick={() => onSelectClip?.(item.clip.id)}
                  className={`flex min-w-[148px] shrink-0 flex-col overflow-hidden rounded-[4px] border text-left transition ${
                    isActive ? 'border-[#74c7f0] bg-[#1c2c39] text-white' : 'border-[#4a4f59] bg-[#2b2d33] text-[#d8dde6] hover:border-[#707886] hover:bg-[#30333b]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 border-b border-white/5 px-2 py-1 text-[8px] uppercase tracking-[0.14em] text-[#8c96a7]">
                    <span>{item.track.id}</span>
                    <span>{frameTimecode(item.startFrame, fps)}</span>
                  </div>
                  <div
                    className="relative h-[56px] border-b border-white/5 bg-[linear-gradient(180deg,#3d434b_0%,#252a31_100%)]"
                    style={thumbnailSrc ? { backgroundImage: `url(${thumbnailSrc})`, backgroundSize: 'cover', backgroundPosition: 'center' } : undefined}
                  >
                    {!thumbnailSrc ? (
                      <div className="absolute inset-0 flex items-center justify-center text-[9px] uppercase tracking-[0.18em] text-[#dbe2ee]">
                        {item.track.type === 'audio' ? 'Audio' : 'Video'}
                      </div>
                    ) : null}
                  </div>
                  <div className="px-2 py-2">
                    <div className="truncate text-[10px] font-semibold">{item.label}</div>
                    <div className="mt-1 truncate text-[8px] uppercase tracking-[0.14em] text-[#8d96a6]">
                      {clipSummary(item)}
                    </div>
                    <div className="mt-1 truncate text-[8px] text-[#8e98a8]">
                      {item.track.type.toUpperCase()} · {frameTimecode(item.startFrame, fps)} - {frameTimecode(item.endFrame, fps)}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
          {activeClip ? (
            <div className="mt-3 flex items-center justify-between gap-3 rounded-[4px] border border-[#3b3f47] bg-[#242830] px-3 py-2 text-[10px] text-[#c9d0dc]">
              <div className="min-w-0">
                <div className="truncate font-semibold text-[#edf4ff]">{activeClip.label}</div>
                <div className="mt-0.5 truncate text-[#9ea7b7]">
                  {activeClip.track.id} · {clipSummary(activeClip)} · {frameTimecode(activeClip.startFrame, fps)} - {frameTimecode(activeClip.endFrame, fps)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onSeek?.(activeClip.startFrame)}
                className="rounded-[4px] border border-[#4c4f57] bg-[#303138] px-3 py-1.5 text-[9px] font-semibold text-[#edf4ff] transition hover:border-[#6a6d77] hover:bg-[#34363d]"
              >
                Open Clip
              </button>
            </div>
          ) : null}
        </div>
        <div className="rounded-[6px] border border-[#3a3e46] bg-[#22252b] px-3 py-2">
          <div className="flex items-center justify-between text-[8px] uppercase tracking-[0.2em] text-[#8290a2]">
            <span>Timeline Ruler</span>
            <span>{markers.length} markers</span>
          </div>
          <div className="mt-2 h-10 rounded-[4px] border border-[#3d424a] bg-[#23272e] px-2 py-2">
            <div className="relative h-full" onPointerDown={seekFromPointer}>
              {[0, 0.25, 0.5, 0.75, 1].map((mark) => (
                <div
                  key={mark}
                  className="absolute top-0 h-full border-l border-white/10 text-[8px] text-[#758093]"
                  style={{ left: `${mark * 100}%` }}
                >
                  <span className="absolute -top-1 -translate-x-1/2">{frameTimecode(durationFrames * mark, fps)}</span>
                </div>
              ))}
              <div
                className="absolute inset-y-0 w-[2px] rounded-full bg-[#7fd1ff] shadow-[0_0_16px_rgba(127,209,255,0.5)]"
                style={{ left: `${Math.min(100, (playheadFrame / Math.max(1, durationFrames)) * 100)}%` }}
              />
            </div>
          </div>
        </div>
        <div className="space-y-2">
          {tracks.map((track) => (
            <div key={track.id} className="grid min-h-[42px] grid-cols-[72px_minmax(0,1fr)] overflow-hidden rounded-[4px] border border-[#3a3e46] bg-[#22252b]">
              <div className="flex items-center justify-between border-r border-[#3a3e46] px-2 py-1.5 text-[9px] text-[#cdd4e0]">
                <div className="min-w-0">
                  <div className="font-semibold">{track.id}</div>
                  <div className="truncate text-[#8f98a8]">{track.name}</div>
                </div>
                <span className={`rounded-[4px] border px-1.5 py-0.5 text-[8px] uppercase tracking-[0.12em] ${track.type === 'audio' ? 'border-[#33504c] bg-[#11211d] text-[#92d5c2]' : 'border-[#31415b] bg-[#111a28] text-[#8fc2ff]'}`}>
                  {track.type}
                </span>
              </div>
              <div className="relative min-h-[42px] bg-[#23272e]">
                {(track.clips || []).map((clip) => (
                  <button
                    key={clip.id}
                    type="button"
                    onClick={() => onSelectClip?.(clip.id) || onSeek?.(clip.startFrame || 0)}
                    className={`absolute top-1.5 bottom-1.5 overflow-hidden rounded-[4px] border px-2 text-left text-[9px] font-medium text-white ${
                      track.type === 'audio'
                        ? 'border-[#3f6f66] bg-[linear-gradient(180deg,#2f685b_0%,#21463f_100%)]'
                        : 'border-[#53789d] bg-[linear-gradient(180deg,#35617d_0%,#21455e_100%)]'
                    }`}
                    style={{
                      left: `${Math.max(0, (Number(clip.startFrame || 0) / Math.max(1, durationFrames)) * 100)}%`,
                      width: `${Math.max(3, (Number(clip.durationFrames || 1) / Math.max(1, durationFrames)) * 100)}%`,
                    }}
                    title={`${clip.name || 'Clip'} · ${frameTimecode(clip.startFrame || 0, fps)}`}
                  >
                    <div className="truncate">{clip.name || 'Clip'}</div>
                    <div className="mt-0.5 truncate text-[8px] text-[#d7ebff] opacity-80">
                      {frameTimecode(clip.startFrame || 0, fps)} - {frameTimecode((clip.startFrame || 0) + (clip.durationFrames || 1), fps)}
                    </div>
                  </button>
                ))}
                <div
                  className="absolute inset-y-0 w-px bg-[#ff7861] shadow-[0_0_14px_rgba(255,120,97,0.65)]"
                  style={{ left: `${Math.min(100, (playheadFrame / Math.max(1, durationFrames)) * 100)}%` }}
                />
              </div>
            </div>
          ))}
          {!tracks.length ? (
            <div className="rounded-[4px] border border-dashed border-[#444952] bg-[#22252b] px-4 py-8 text-center text-[10px] text-[#93a0b2]">
              No timeline tracks found.
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}

function DeliveryWorkspace({
  project,
  jobs = [],
  format,
  codec,
  codecOptions = [],
  formats = [],
  scope,
  outputFolder,
  preview,
  onFormatChange,
  onCodecChange,
  onScopeChange,
  onChooseFolder,
  onAddJob,
  onCancelJob,
  onPauseJob,
  onResumeJob,
  onRemoveJob,
  onDuplicateJob,
  onMoveJob,
  onRevealJob,
  onRenderAll,
  playheadFrame = 0,
  frameRate = 24,
  isPlaying = false,
  onTogglePlay,
  onSetPlayhead,
  onStepFrame,
}) {
  const currentTimeline = project?.timeline || {};
  const timelineLibrary = Array.isArray(project?.timelineLibrary) ? project.timelineLibrary : [];
  const timelineEntries = useMemo(() => {
    const map = new Map();
    [currentTimeline, ...timelineLibrary].forEach((item) => {
      if (item?.id && !map.has(item.id)) map.set(item.id, item);
    });
    return [...map.values()];
  }, [currentTimeline, timelineLibrary]);
  const [selectedTimelineId, setSelectedTimelineId] = useState(currentTimeline?.id || null);
  const activeTimeline = useMemo(() => (
    timelineEntries.find((item) => item.id === selectedTimelineId)
      || timelineEntries[0]
      || currentTimeline
  ), [currentTimeline, selectedTimelineId, timelineEntries]);
  const fps = Math.max(1, Number(frameRate || activeTimeline?.frameRate || currentTimeline?.frameRate || project?.settings?.frameRate) || 24);
  const tracks = Array.isArray(activeTimeline?.tracks) ? activeTimeline.tracks : [];
  const mediaAssets = Array.isArray(project?.globalMediaPool?.assets) ? project.globalMediaPool.assets : [];
  const assetById = useMemo(() => new Map(mediaAssets.map((asset) => [asset.id, asset])), [mediaAssets]);
  const timelineClips = useMemo(() => (
    tracks.flatMap((track) => (
      (track.clips || []).map((clip) => {
        const asset = assetById.get(clip.assetId) || null;
        const startFrame = Number(clip.startFrame || 0);
        const duration = Math.max(1, Number(clip.durationFrames || 1));
        return {
          track,
          clip,
          asset,
          startFrame,
          durationFrames: duration,
          endFrame: startFrame + duration,
          label: clip.name || asset?.name || 'Clip',
        };
      })
    )).sort((left, right) => left.startFrame - right.startFrame || String(left.track.id || '').localeCompare(String(right.track.id || '')))
  ), [assetById, tracks]);
  const queueJobs = useMemo(() => [...jobs].sort((left, right) => (Number(left.priority) || 0) - (Number(right.priority) || 0)), [jobs]);
  const exportHistory = useMemo(() => [...(project?.exportHistory || [])].slice(0, 8), [project?.exportHistory]);
  const verification = useMemo(() => collectVerification(project), [project]);
  const [selectedJobId, setSelectedJobId] = useState(null);
  const [selectedTimelineClipId, setSelectedTimelineClipId] = useState(null);
  const [previewMode, setPreviewMode] = useState('fit');
  const previewHostRef = useRef(null);
  const [settings, setSettings] = useState(() => {
    const saved = typeof window !== 'undefined' ? safeJsonParse(window.localStorage?.getItem(settingKey(project)), null) : null;
    const deliveryBundle = defaultDeliveryBundle(saved?.deliveryPreset || 'Custom');
    const copyBundle = firstCopyBundle(saved?.copyPreset || 'First Copy');
    return {
      deliveryPreset: saved?.deliveryPreset || 'Custom',
      copyPreset: saved?.copyPreset || 'First Copy',
      renderRange: saved?.renderRange || 'Entire Timeline',
      renderMode: saved?.renderMode || 'Background',
      resolution: saved?.resolution || 'Auto',
      frameRate: saved?.frameRate || 'Auto',
      bitrate: saved?.bitrate || 'Auto',
      quality: saved?.quality || 'High',
      colorSpace: saved?.colorSpace || 'Rec709',
      alpha: saved?.alpha || 'Off',
      proxy: saved?.proxy || 'On',
      subtitles: saved?.subtitles || 'Burn In',
      metadata: saved?.metadata || 'On',
      aspectRatio: saved?.aspectRatio || 'Auto',
      audioChannels: saved?.audioChannels || 'Stereo',
      sampleRate: saved?.sampleRate || '48 kHz',
      bitDepth: saved?.bitDepth || '24-bit',
      loudness: saved?.loudness || '-14 LUFS',
      normalizeAudio: saved?.normalizeAudio ?? true,
      backgroundRendering: saved?.backgroundRendering ?? true,
      ...deliveryBundle,
      ...copyBundle,
      ...(saved || {}),
      saveLocation: outputFolder || saved?.saveLocation || '',
      fileName: saved?.fileName || activeTimeline?.name || currentTimeline.name || project?.name || 'Timeline 1',
      format: saved?.format || format || deliveryBundle.format || copyBundle.format || 'MP4',
      videoCodec: saved?.videoCodec || codec || deliveryBundle.videoCodec || copyBundle.videoCodec || defaultVideoCodecForFormat(format || 'MP4'),
      audioCodec: saved?.audioCodec || deliveryBundle.audioCodec || copyBundle.audioCodec || 'AAC',
    };
  });
  const selectedJob = queueJobs.find((job) => job.id === selectedJobId) || queueJobs[0] || null;
  const selectedTimelineClip = timelineClips.find((item) => item.clip.id === selectedTimelineClipId) || timelineClips[0] || null;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage?.setItem(settingKey(project), JSON.stringify(settings));
    } catch {
      // Ignore persistence failures.
    }
  }, [project, settings]);

  useEffect(() => {
    setSettings((current) => ({
      ...current,
      fileName: current.fileName || activeTimeline?.name || currentTimeline.name || project?.name || 'Timeline 1',
      saveLocation: outputFolder || current.saveLocation || '',
      format: format || current.format,
      videoCodec: codec || current.videoCodec || defaultVideoCodecForFormat(format || current.format),
    }));
  }, [activeTimeline?.name, codec, currentTimeline.name, format, outputFolder, project?.name]);

  useEffect(() => {
    if (!selectedJob && queueJobs.length) setSelectedJobId(queueJobs[0].id);
  }, [queueJobs, selectedJob]);

  useEffect(() => {
    if (!timelineEntries.length) {
      setSelectedTimelineId(null);
      return;
    }
    if (!timelineEntries.some((item) => item.id === selectedTimelineId)) {
      setSelectedTimelineId(currentTimeline?.id || timelineEntries[0].id || null);
    }
  }, [currentTimeline?.id, selectedTimelineId, timelineEntries]);

  useEffect(() => {
    if (!timelineClips.length) {
      setSelectedTimelineClipId(null);
      return;
    }
    if (!timelineClips.some((item) => item.clip.id === selectedTimelineClipId)) {
      setSelectedTimelineClipId(timelineClips[0].clip.id);
    }
  }, [selectedTimelineClipId, timelineClips]);

  const updateSetting = (key, value, sideEffect = null) => {
    setSettings((current) => {
      const next = { ...current, [key]: value };
      if (!['deliveryPreset', 'copyPreset', 'renderRange', 'renderMode'].includes(key)) {
        next.deliveryPreset = key === 'format' || key === 'videoCodec' || key === 'audioCodec' ? 'Custom' : next.deliveryPreset;
      }
      sideEffect?.(next);
      return next;
    });
  };

  const applyDeliveryPreset = (preset) => {
    const bundle = defaultDeliveryBundle(preset);
    setSettings((current) => ({
      ...current,
      deliveryPreset: preset,
      ...bundle,
      format: bundle.format || current.format,
      videoCodec: bundle.videoCodec || current.videoCodec || defaultVideoCodecForFormat(bundle.format || current.format),
      audioCodec: bundle.audioCodec || current.audioCodec || 'AAC',
    }));
    onFormatChange?.(bundle.format || settings.format);
    onCodecChange?.(bundle.videoCodec || settings.videoCodec);
  };

  const applyCopyPreset = (preset) => {
    const bundle = firstCopyBundle(preset);
    setSettings((current) => ({
      ...current,
      copyPreset: preset,
      ...bundle,
      format: bundle.format || current.format,
      videoCodec: bundle.videoCodec || current.videoCodec || defaultVideoCodecForFormat(bundle.format || current.format),
      audioCodec: bundle.audioCodec || current.audioCodec || 'AAC',
    }));
    onFormatChange?.(bundle.format || settings.format);
    onCodecChange?.(bundle.videoCodec || settings.videoCodec);
  };

  const queueCurrentJob = async (overrides = {}) => {
    const request = {
      ...settings,
      ...overrides,
      timelineId: overrides.timelineId || activeTimeline?.id || currentTimeline?.id || null,
      timelineName: overrides.timelineName || activeTimeline?.name || currentTimeline?.name || 'Timeline 1',
      mode: RENDER_RANGE_MAP[overrides.renderRange || settings.renderRange] || RENDER_RANGE_MAP[settings.renderRange] || 'current',
      renderRange: overrides.renderRange || settings.renderRange,
      renderMode: overrides.renderMode || settings.renderMode,
      outputFolder: overrides.outputFolder || settings.saveLocation || outputFolder || '',
      preset: overrides.preset || settings.copyPreset || 'Custom',
      deliveryPreset: overrides.deliveryPreset || settings.deliveryPreset || 'Custom',
      background: overrides.background ?? settings.backgroundRendering ?? true,
      backgroundRendering: overrides.backgroundRendering ?? settings.backgroundRendering ?? true,
      videoCodec: overrides.videoCodec || settings.videoCodec,
      audioCodec: overrides.audioCodec || settings.audioCodec,
      format: overrides.format || settings.format,
      codec: overrides.codec || settings.videoCodec || settings.audioCodec,
      resolution: overrides.resolution || settings.resolution,
      frameRate: overrides.frameRate || settings.frameRate,
      bitrate: overrides.bitrate || settings.bitrate,
      colorSpace: overrides.colorSpace || settings.colorSpace,
      alpha: overrides.alpha || settings.alpha,
      proxy: overrides.proxy || settings.proxy,
      subtitles: overrides.subtitles || settings.subtitles,
      metadata: overrides.metadata || settings.metadata,
      quality: overrides.quality || settings.quality,
      aspectRatio: overrides.aspectRatio || settings.aspectRatio,
      audioChannels: overrides.audioChannels || settings.audioChannels,
      sampleRate: overrides.sampleRate || settings.sampleRate,
      bitDepth: overrides.bitDepth || settings.bitDepth,
      loudness: overrides.loudness || settings.loudness,
      normalizeAudio: overrides.normalizeAudio ?? settings.normalizeAudio,
      selectedClipId: overrides.selectedClipId || selectedTimelineClip?.clip?.id || null,
      selectedClipIds: overrides.selectedClipIds || (selectedTimelineClip?.clip?.id ? [selectedTimelineClip.clip.id] : []),
    };
    await onAddJob?.(request);
  };

  const visibleFormatOptions = (formats.length ? formats : EXPORT_FORMATS).filter(Boolean);
  const visibleCodecOptions = (codecOptions.length ? codecOptions : EXPORT_CODEC_OPTIONS_BY_FORMAT[settings.format] || []).filter(Boolean);
  const timelinePlayhead = Number.isFinite(Number(playheadFrame)) ? Number(playheadFrame) : Number(activeTimeline?.playheadFrame || currentTimeline.playheadFrame || 0);
  const previewElement = clonePreviewElement(preview, {
    viewerPresentationMode: previewMode,
    displayMode: previewMode,
  });

  const queueStats = {
    total: queueJobs.length,
    queued: queueJobs.filter((job) => ['Queued', 'Retrying'].includes(job.status)).length,
    rendering: queueJobs.filter((job) => job.status === 'Rendering').length,
    paused: queueJobs.filter((job) => job.status === 'Paused').length,
    failed: queueJobs.filter((job) => job.status === 'Failed').length,
    complete: queueJobs.filter((job) => job.status === 'Complete').length,
  };

  const logs = useMemo(() => {
    const historyRows = exportHistory.map((job) => ({
      id: `history-${job.id}`,
      tone: statusTone(job.status || 'Complete'),
      label: job.name || job.timelineName || 'Export',
      meta: `${statusLabel(job.status || 'Complete')} · ${formatDuration(job.durationSeconds || 0)}`,
      detail: `${job.format || 'MP4'} · ${job.codec || job.videoCodec || 'H264'} · ${job.outputPath || job.outputRoot || ''}`,
    }));
    const queueRows = queueJobs.slice(0, 6).map((job) => ({
      id: `queue-${job.id}`,
      tone: statusTone(job.status),
      label: job.name || job.timelineName || 'Queued Job',
      meta: `${statusLabel(job.status)} · ${job.progress || 0}% · ETA ${formatDuration(job.etaSeconds || 0)}`,
      detail: `${job.format || 'MP4'} · ${job.codec || job.videoCodec || 'H264'} · ${job.outputPath || job.outputRoot || ''}`,
    }));
    const verificationRows = [
      verification.missingMedia ? { id: 'verify-media', tone: 'text-[#ef9a9f] border-[#523038] bg-[#231519]', label: 'Missing media detected', meta: `${verification.missingMedia} item(s)`, detail: 'Resolve offline clips before export.' } : null,
      verification.missingFonts ? { id: 'verify-fonts', tone: 'text-[#f0c87a] border-[#4b4128] bg-[#241f15]', label: 'Missing fonts detected', meta: `${verification.missingFonts} font(s)`, detail: 'Subtitles or text overlays may rasterize differently.' } : null,
      verification.missingAudio ? { id: 'verify-audio', tone: 'text-[#f0c87a] border-[#4b4128] bg-[#241f15]', label: 'Missing audio detected', meta: `${verification.missingAudio} clip(s)`, detail: 'Linked audio should be relinked before delivery.' } : null,
      verification.unsupportedEffects ? { id: 'verify-effects', tone: 'text-[#f0c87a] border-[#4b4128] bg-[#241f15]', label: 'Unsupported effects detected', meta: `${verification.unsupportedEffects} effect(s)`, detail: 'Consider baking or replacing unsupported effects.' } : null,
    ].filter(Boolean);
    return [...verificationRows, ...queueRows, ...historyRows];
  }, [exportHistory, queueJobs, verification]);

  const renderJobCount = queueStats.total || 0;
  const toggleFullscreen = async () => {
    const target = previewHostRef.current;
    if (!target) return;
    if (typeof document !== 'undefined' && document.fullscreenElement) {
      await document.exitFullscreen?.();
      return;
    }
    await target.requestFullscreen?.();
  };

  return (
    <div className="resolve-surface cutx-surface cutx-footage-skin flex min-h-0 flex-1 flex-col overflow-hidden bg-[#2e2f36] text-[#edf4ff]">
      <div className="flex h-10 items-center justify-between border-b border-[#3c3f47] bg-[#2f3036] px-4 text-[10px]">
        <div className="flex min-w-0 items-center gap-3">
          <div className="font-semibold tracking-[0.02em] text-[#f4f6fb]">Render Settings - Custom Export</div>
          <div className="text-[#aeb5c2]">{settings.copyPreset} · {settings.deliveryPreset}</div>
        </div>
        <div className="flex items-center gap-3 text-[#c0c7d3]">
          <span>{activeTimeline?.name || currentTimeline.name || 'Timeline 1'}</span>
          <span>{frameTimecode(timelinePlayhead, fps)}</span>
          <span>{queueStats.total} jobs</span>
        </div>
      </div>

      {timelineEntries.length > 1 ? (
        <div className="flex items-center gap-3 border-b border-[#3c3f47] bg-[#2a2c32] px-4 py-2">
          <div className="text-[8px] uppercase tracking-[0.2em] text-[#8e98a8]">Open Timelines</div>
          <div className="custom-scrollbar flex min-w-0 flex-1 gap-2 overflow-x-auto pb-1">
            {timelineEntries.map((entry) => {
              const isActive = entry.id === activeTimeline?.id;
              const entryDurationFrames = buildTimelineDurationFrames(entry);
              const entryClipCount = Array.isArray(entry.tracks)
                ? entry.tracks.reduce((count, track) => count + (track.clips || []).length, 0)
                : 0;
              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => setSelectedTimelineId(entry.id)}
                  className={`flex min-w-[180px] items-center justify-between gap-3 rounded-[4px] border px-3 py-1.5 text-left text-[10px] transition ${
                    isActive
                      ? 'border-[#74c7f0] bg-[#1f2d39] text-[#f7fbff]'
                      : 'border-[#4c4f57] bg-[#2f3138] text-[#d6dbe5] hover:border-[#6a6d77] hover:bg-[#343740]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="truncate font-semibold">{entry.name || 'Timeline'}</div>
                    <div className="mt-0.5 text-[8px] uppercase tracking-[0.16em] text-[#8d96a6]">
                      {entryClipCount} clips · {frameTimecode(entryDurationFrames, fps)}
                    </div>
                  </div>
                  <div className={`shrink-0 rounded-[4px] border px-2 py-0.5 text-[8px] uppercase tracking-[0.14em] ${isActive ? 'border-[#74c7f0] text-[#8dd7ff]' : 'border-[#4c4f57] text-[#aab2c0]'}`}>
                    Job
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      <div className="grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)] lg:grid-cols-[332px_minmax(0,1fr)_336px]">
        <aside className="min-h-0 border-r border-[#3c3f47] bg-[#2b2d33]">
          <div className="flex h-10 items-center justify-between border-b border-[#3c3f47] px-4">
            <SectionTitle eyebrow="Export Settings" title="First Copy System" meta={settings.deliveryPreset || 'Custom'} icon={Sparkles} />
            <ChipButton compact title="More options">
              <SlidersHorizontal size={11} className="mr-1" />
              Options
            </ChipButton>
          </div>
          <div className="custom-scrollbar min-h-0 overflow-y-auto px-4 py-3">
            <div className="space-y-4">
              <section className="space-y-2 border-b border-[#3c3f47] pb-4">
                <div className="flex items-center justify-between">
                  <div className="text-[8px] uppercase tracking-[0.22em] text-[#8490a2]">First Copy System</div>
                  <div className="text-[10px] text-[#a7b0bf]">{settings.copyPreset}</div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {FIRST_COPY_PROFILES.map((preset) => (
                    <ChipButton key={preset} active={settings.copyPreset === preset} onClick={() => applyCopyPreset(preset)} title={preset}>
                      {preset}
                    </ChipButton>
                  ))}
                </div>
              </section>

              <section className="space-y-2 border-b border-[#3c3f47] pb-4">
                <div className="flex items-center justify-between">
                  <div className="text-[8px] uppercase tracking-[0.22em] text-[#8490a2]">Delivery Presets</div>
                  <div className="text-[10px] text-[#a7b0bf]">{settings.deliveryPreset}</div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {DELIVERY_PRESETS.map((preset) => (
                    <ChipButton key={preset} active={settings.deliveryPreset === preset} onClick={() => applyDeliveryPreset(preset)} title={preset}>
                      {preset}
                    </ChipButton>
                  ))}
                </div>
              </section>

              <section className="space-y-3 border-b border-[#3c3f47] pb-4">
                <SettingRow label="File Name" hint="Render filename, without folder">
                  <input
                    value={settings.fileName}
                    onChange={(event) => updateSetting('fileName', event.target.value)}
                    className="h-7 w-full rounded-[4px] border border-[#4c4f57] bg-[#23242a] px-2.5 text-[10px] text-[#edf4ff] outline-none transition hover:border-[#6a6d77]"
                  />
                </SettingRow>
                <SettingRow label="Save Location" hint="Delivery output folder">
                  <button
                    type="button"
                    onClick={async () => {
                      const folder = await onChooseFolder?.();
                      if (!folder) return;
                      updateSetting('saveLocation', folder);
                    }}
                    className="flex h-7 w-full items-center gap-2 rounded-[4px] border border-[#4c4f57] bg-[#23242a] px-2.5 text-left text-[10px] text-[#edf4ff] transition hover:border-[#6a6d77]"
                  >
                    <FolderOpen size={12} className="shrink-0 text-[#8cc9ff]" />
                    <span className="min-w-0 truncate">{settings.saveLocation || outputFolder || 'Browse export location'}</span>
                  </button>
                </SettingRow>
              </section>

              <section className="space-y-3 border-b border-[#3c3f47] pb-4">
                <SettingRow label="Format" hint="Container or delivery package">
                  <SelectField
                    value={settings.format}
                    options={visibleFormatOptions}
                    onChange={(event) => {
                      const next = event.target.value;
                      const nextCodec = defaultVideoCodecForFormat(next);
                      updateSetting('format', next);
                      updateSetting('videoCodec', nextCodec);
                      onFormatChange?.(next);
                      onCodecChange?.(nextCodec);
                    }}
                  />
                </SettingRow>
                <SettingRow label="Render Mode" hint="Foreground or background delivery">
                  <SelectField
                    value={settings.renderMode}
                    options={RENDER_MODE_OPTIONS}
                    onChange={(event) => updateSetting('renderMode', event.target.value)}
                  />
                </SettingRow>
                <SettingRow label="Render Range" hint="What portion of the timeline is exported">
                  <SelectField
                    value={settings.renderRange}
                    options={RENDER_RANGE_OPTIONS}
                    onChange={(event) => {
                      const next = event.target.value;
                      updateSetting('renderRange', next);
                      onScopeChange?.(RENDER_RANGE_MAP[next] || 'current');
                    }}
                  />
                </SettingRow>
              </section>

              <section className="space-y-3 border-b border-[#3c3f47] pb-4">
                <SettingRow label="Video Codec" hint="Main image codec">
                  <SelectField
                    value={settings.videoCodec}
                    options={visibleCodecOptions.length ? visibleCodecOptions : VIDEO_CODEC_OPTIONS}
                    onChange={(event) => {
                      const next = event.target.value;
                      updateSetting('videoCodec', next);
                      onCodecChange?.(next);
                    }}
                  />
                </SettingRow>
                <SettingRow label="Audio Codec" hint="Delivery audio codec">
                  <SelectField
                    value={settings.audioCodec}
                    options={AUDIO_CODEC_OPTIONS}
                    onChange={(event) => updateSetting('audioCodec', event.target.value)}
                  />
                </SettingRow>
                <div className="grid grid-cols-2 gap-3">
                  <SettingRow label="Resolution">
                    <SelectField value={settings.resolution} options={RESOLUTION_OPTIONS} onChange={(event) => updateSetting('resolution', event.target.value)} />
                  </SettingRow>
                  <SettingRow label="Frame Rate">
                    <SelectField value={settings.frameRate} options={FRAME_RATE_OPTIONS} onChange={(event) => updateSetting('frameRate', event.target.value)} />
                  </SettingRow>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <SettingRow label="Bitrate">
                    <SelectField value={settings.bitrate} options={QUALITY_OPTIONS} onChange={(event) => updateSetting('bitrate', event.target.value)} />
                  </SettingRow>
                  <SettingRow label="Color Space">
                    <SelectField value={settings.colorSpace} options={COLOR_SPACE_OPTIONS} onChange={(event) => updateSetting('colorSpace', event.target.value)} />
                  </SettingRow>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <SettingRow label="Aspect Ratio">
                    <SelectField value={settings.aspectRatio} options={ASPECT_RATIO_OPTIONS} onChange={(event) => updateSetting('aspectRatio', event.target.value)} />
                  </SettingRow>
                  <SettingRow label="Subtitles">
                    <SelectField value={settings.subtitles} options={SUBTITLE_OPTIONS} onChange={(event) => updateSetting('subtitles', event.target.value)} />
                  </SettingRow>
                </div>
              </section>

              <section className="space-y-3 border-b border-[#3c3f47] pb-4">
                <div className="grid grid-cols-2 gap-3">
                  <SettingRow label="Alpha">
                    <SelectField value={settings.alpha} options={['Off', 'On']} onChange={(event) => updateSetting('alpha', event.target.value)} />
                  </SettingRow>
                  <SettingRow label="Proxy">
                    <SelectField value={settings.proxy} options={['On', 'Off']} onChange={(event) => updateSetting('proxy', event.target.value)} />
                  </SettingRow>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <SettingRow label="Audio Channels">
                    <SelectField value={settings.audioChannels} options={AUDIO_CHANNEL_OPTIONS} onChange={(event) => updateSetting('audioChannels', event.target.value)} />
                  </SettingRow>
                  <SettingRow label="Sample Rate">
                    <SelectField value={settings.sampleRate} options={SAMPLE_RATE_OPTIONS} onChange={(event) => updateSetting('sampleRate', event.target.value)} />
                  </SettingRow>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <SettingRow label="Bit Depth">
                    <SelectField value={settings.bitDepth} options={BIT_DEPTH_OPTIONS} onChange={(event) => updateSetting('bitDepth', event.target.value)} />
                  </SettingRow>
                  <SettingRow label="Loudness">
                    <SelectField value={settings.loudness} options={LOUDNESS_OPTIONS} onChange={(event) => updateSetting('loudness', event.target.value)} />
                  </SettingRow>
                </div>
                <SettingRow label="Metadata" hint="Embed title, markers, and render info">
                  <SelectField value={settings.metadata} options={['On', 'Off']} onChange={(event) => updateSetting('metadata', event.target.value)} />
                </SettingRow>
                <SettingRow label="Normalize" hint="Bring audio into target loudness">
                  <SelectField value={settings.normalizeAudio ? 'On' : 'Off'} options={['On', 'Off']} onChange={(event) => updateSetting('normalizeAudio', event.target.value === 'On')} />
                </SettingRow>
                <div className="grid grid-cols-2 gap-3">
                  <SettingRow label="Background Render">
                    <SelectField value={settings.backgroundRendering ? 'On' : 'Off'} options={['On', 'Off']} onChange={(event) => updateSetting('backgroundRendering', event.target.value === 'On')} />
                  </SettingRow>
                  <SettingRow label="Quality">
                    <SelectField value={settings.quality} options={QUALITY_OPTIONS} onChange={(event) => updateSetting('quality', event.target.value)} />
                  </SettingRow>
                </div>
              </section>

              <section className="space-y-3 border-b border-[#3c3f47] pb-4">
                <SectionTitle eyebrow="Verify Before Export" title="Delivery audit" meta={`${verification.missingMedia + verification.missingFonts + verification.unsupportedEffects + verification.missingAudio} issue(s)`} icon={ShieldCheck} />
                <div className="grid grid-cols-2 gap-3">
                  <StatTile label="Missing Media" value={String(verification.missingMedia)} tone={verification.missingMedia ? 'bad' : 'good'} />
                  <StatTile label="Offline Media" value={String(verification.offlineMedia)} tone={verification.offlineMedia ? 'bad' : 'good'} />
                  <StatTile label="Missing Fonts" value={String(verification.missingFonts)} tone={verification.missingFonts ? 'warn' : 'good'} />
                  <StatTile label="Missing Audio" value={String(verification.missingAudio)} tone={verification.missingAudio ? 'warn' : 'good'} />
                </div>
                <div className="rounded-[6px] border border-[#3b3f47] bg-[#242830] p-3 text-[10px] text-[#b4bccb]">
                  <div className="flex items-center gap-2 text-[#edf4ff]">
                    <AlertTriangle size={12} className="text-[#f0c87a]" />
                    <span className="font-semibold">Unsupported Effects</span>
                  </div>
                  <div className="mt-2 text-[#9da6b6]">
                    {verification.unsupportedEffects ? `${verification.unsupportedEffects} effect(s) should be baked or replaced before delivery.` : 'No unsupported effects detected.'}
                  </div>
                </div>
              </section>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => queueCurrentJob({ preset: settings.copyPreset, deliveryPreset: settings.deliveryPreset })}
                  className="cutx-primary flex h-10 w-full items-center justify-center gap-2 rounded-[4px] border text-[10px] font-semibold transition"
                >
                  <Plus size={14} />
                  Add to Render Queue
                </button>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                  onClick={() => onRenderAll?.({
                    ...settings,
                    timelineId: activeTimeline?.id || currentTimeline.id || null,
                    timelineName: activeTimeline?.name || currentTimeline.name || 'Timeline 1',
                    mode: RENDER_RANGE_MAP[settings.renderRange] || 'current',
                    renderRange: settings.renderRange,
                    renderMode: settings.renderMode,
                    preset: settings.copyPreset,
                    deliveryPreset: settings.deliveryPreset,
                  format: settings.format,
                  codec: settings.videoCodec,
                  selectedClipId: selectedTimelineClip?.clip?.id || null,
                  selectedClipIds: selectedTimelineClip?.clip?.id ? [selectedTimelineClip.clip.id] : [],
                })}
                    className="flex h-8 items-center justify-center gap-2 rounded-[4px] border border-[#4c4f57] bg-[#303138] text-[10px] font-semibold text-[#edf4ff] transition hover:border-[#6a6d77] hover:bg-[#34363d]"
                  >
                    <RotateCcw size={12} />
                    Render All
                  </button>
                  <button
                    type="button"
                    onClick={() => queueCurrentJob({ preset: settings.copyPreset, deliveryPreset: settings.deliveryPreset })}
                    className="flex h-8 items-center justify-center gap-2 rounded-[4px] border border-[#4c4f57] bg-[#303138] text-[10px] font-semibold text-[#edf4ff] transition hover:border-[#6a6d77] hover:bg-[#34363d]"
                  >
                    <Sparkles size={12} />
                    Queue Current
                  </button>
                </div>
              </div>
            </div>
          </div>
        </aside>

        <main className="min-w-0 min-h-0 border-r border-[#3c3f47] bg-[#2a2c32]">
          <div className="grid h-full min-h-0 grid-rows-[minmax(0,0.98fr)_minmax(0,1.02fr)]">
            <section className="min-h-0 border-b border-[#3c3f47] p-4">
              <div ref={previewHostRef} className="cutx-panel flex h-full min-h-0 flex-col overflow-hidden rounded-[6px]">
                <div className="flex items-center justify-between border-b border-[#3b3f47] px-3 py-2">
                  <SectionTitle eyebrow="Video Preview" title={activeTimeline?.name || currentTimeline.name || 'Export Preview'} meta={`${settings.aspectRatio || 'Auto'} · ${previewMode === 'crop' ? 'Crop' : 'Fit'}`} icon={Film} />
                  <div className="flex items-center gap-2">
                    <ChipButton compact active={previewMode === 'fit'} onClick={() => setPreviewMode('fit')}>
                      Fit
                    </ChipButton>
                    <ChipButton compact active={previewMode === 'crop'} onClick={() => setPreviewMode('crop')}>
                      Crop
                    </ChipButton>
                  </div>
                </div>
                <div className="min-h-0 flex-1 p-3">
                  <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-[4px] border border-[#4c4f57] bg-[#20242b]">
                    <div className="min-h-0 flex-1 p-2">
                      <div className="h-full overflow-hidden rounded-[4px] border border-[#3b3f47] bg-[#11151a]">
                        {previewElement}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 border-t border-[#3b3f47] px-3 py-2">
                      <ChipButton compact active={false} onClick={() => onStepFrame?.(-1)} title="Frame back">
                        <SkipBack size={11} className="mr-1" />
                        Step
                      </ChipButton>
                      <ChipButton compact active={isPlaying} onClick={onTogglePlay} title="Play or pause preview">
                        {isPlaying ? <Pause size={11} className="mr-1" /> : <Play size={11} className="mr-1" />}
                        {isPlaying ? 'Pause' : 'Play'}
                      </ChipButton>
                      <ChipButton compact active={false} onClick={() => onStepFrame?.(1)} title="Frame forward">
                        <SkipForward size={11} className="mr-1" />
                        Step
                      </ChipButton>
                      <ChipButton compact active={false} onClick={() => onSetPlayhead?.(timelinePlayhead)} title="Sync preview to the current timeline playhead">
                        <RefreshCw size={11} className="mr-1" />
                        Sync
                      </ChipButton>
                      <ChipButton compact active={false} onClick={toggleFullscreen} title="Fullscreen">
                        <Maximize2 size={11} className="mr-1" />
                        Fullscreen
                      </ChipButton>
                      <div className="ml-auto flex items-center gap-2">
                        <span className="text-[9px] uppercase tracking-[0.18em] text-[#8b95a6]">Aspect</span>
                        <div className="w-[140px]">
                          <SelectField
                            value={settings.aspectRatio}
                            options={ASPECT_RATIO_OPTIONS}
                            onChange={(event) => updateSetting('aspectRatio', event.target.value)}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </section>
            <section className="min-h-0 p-4 pt-0">
              <TrackPreview
                timeline={activeTimeline}
                fps={fps}
                playheadFrame={timelinePlayhead}
                onSeek={onSetPlayhead}
                onTogglePlay={onTogglePlay}
                isPlaying={isPlaying}
                mediaAssets={mediaAssets}
                selectedClipId={selectedTimelineClip?.clip.id || selectedTimelineClipId}
                onSelectClip={setSelectedTimelineClipId}
              />
            </section>
          </div>
        </main>

        <aside className="min-h-0 bg-[#2b2d33]">
          <div className="flex h-10 items-center justify-between border-b border-[#3c3f47] px-4">
            <SectionTitle eyebrow="Render Queue" title={`${queueStats.total} Jobs`} meta={`${queueStats.rendering} rendering`} icon={Layers3} />
            <ChipButton compact title="Refresh queue">
              <RefreshCw size={11} className="mr-1" />
              Refresh
            </ChipButton>
          </div>
          <div className="custom-scrollbar min-h-0 overflow-y-auto px-3 py-3">
            <div className="space-y-2">
              {!queueJobs.length ? (
                <div className="rounded-[6px] border border-dashed border-[#474c56] bg-[#242830] px-4 py-8 text-center text-[10px] text-[#96a0b2]">
                  No delivery jobs in queue.
                </div>
              ) : null}
              {queueJobs.map((job, index) => {
                const isSelected = selectedJob?.id === job.id;
                return (
                  <button
                    key={job.id}
                    type="button"
                    onClick={() => setSelectedJobId(job.id)}
                    className={`w-full overflow-hidden rounded-[6px] border text-left transition ${
                      isSelected ? 'border-[#74c7f0] bg-[#242f39]' : 'border-[#4c4f57] bg-[#242830] hover:border-[#6a6d77] hover:bg-[#272c34]'
                    }`}
                  >
                    <div className="flex items-center justify-between border-b border-white/5 px-3 py-2">
                      <div className="min-w-0">
                        <div className="truncate text-[10px] font-semibold text-[#edf4ff]">{job.name || `Job ${index + 1}`}</div>
                        <div className="mt-0.5 text-[8px] uppercase tracking-[0.16em] text-[#8992a2]">{job.timelineName || activeTimeline?.name || currentTimeline.name || 'Timeline'}</div>
                      </div>
                      <span className={`rounded-[4px] border px-2 py-0.5 text-[8px] uppercase tracking-[0.14em] ${statusTone(job.status)}`}>
                        {statusLabel(job.status)}
                      </span>
                    </div>
                    <div className="space-y-2 px-3 py-3">
                      <div className="flex items-center justify-between text-[9px] text-[#a7afbf]">
                        <span>{job.format || 'MP4'} · {job.codec || job.videoCodec || 'H264'}</span>
                        <span>{job.progress || 0}%</span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-[#2d3138]">
                        <div className="h-full rounded-full bg-[#70b9dd]" style={{ width: `${Math.max(0, Math.min(100, job.progress || 0))}%` }} />
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-[8px] text-[#8f98a8]">
                        <span>ETA {formatDuration(job.etaSeconds || 0)}</span>
                        <span className="text-right">{job.outputPath || job.outputRoot || outputFolder || '—'}</span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="shrink-0 border-t border-[#3c3f47] p-3">
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                disabled={!selectedJob}
                onClick={() => onMoveJob?.(selectedJob, -1)}
                className="flex h-8 items-center justify-center gap-2 rounded-[4px] border border-[#4c4f57] bg-[#303138] text-[10px] font-semibold text-[#edf4ff] transition hover:border-[#6a6d77] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronUp size={12} />
                Up
              </button>
              <button
                type="button"
                disabled={!selectedJob}
                onClick={() => onMoveJob?.(selectedJob, 1)}
                className="flex h-8 items-center justify-center gap-2 rounded-[4px] border border-[#4c4f57] bg-[#303138] text-[10px] font-semibold text-[#edf4ff] transition hover:border-[#6a6d77] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronDown size={12} />
                Down
              </button>
              <button
                type="button"
                disabled={!selectedJob}
                onClick={() => onDuplicateJob?.(selectedJob)}
                className="flex h-8 items-center justify-center gap-2 rounded-[4px] border border-[#4c4f57] bg-[#303138] text-[10px] font-semibold text-[#edf4ff] transition hover:border-[#6a6d77] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Copy size={12} />
                Duplicate
              </button>
            </div>
            <div className="mt-2 grid grid-cols-3 gap-2">
              <button
                type="button"
                disabled={!selectedJob || !['Rendering', 'Paused'].includes(selectedJob.status)}
                onClick={() => (selectedJob?.status === 'Paused' ? onResumeJob?.(selectedJob.id) : onPauseJob?.(selectedJob.id))}
                className="flex h-8 items-center justify-center gap-2 rounded-[4px] border border-[#4c4f57] bg-[#303138] text-[10px] font-semibold text-[#edf4ff] transition hover:border-[#6a6d77] disabled:cursor-not-allowed disabled:opacity-40"
              >
                {selectedJob?.status === 'Paused' ? <Play size={12} /> : <Pause size={12} />}
                {selectedJob?.status === 'Paused' ? 'Resume' : 'Pause'}
              </button>
              <button
                type="button"
                disabled={!selectedJob?.outputPath}
                onClick={() => onRevealJob?.(selectedJob.outputPath)}
                className="flex h-8 items-center justify-center gap-2 rounded-[4px] border border-[#4c4f57] bg-[#303138] text-[10px] font-semibold text-[#edf4ff] transition hover:border-[#6a6d77] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ExternalLink size={12} />
                Reveal
              </button>
              <button
                type="button"
                disabled={!selectedJob}
                onClick={() => onRemoveJob?.(selectedJob.id)}
                className="flex h-8 items-center justify-center gap-2 rounded-[4px] border border-[#4c4f57] bg-[#303138] text-[10px] font-semibold text-[#edf4ff] transition hover:border-[#6a6d77] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Trash2 size={12} />
                Remove
              </button>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onRenderAll?.({
                  ...settings,
                  timelineId: activeTimeline?.id || currentTimeline.id || null,
                  timelineName: activeTimeline?.name || currentTimeline.name || 'Timeline 1',
                  mode: RENDER_RANGE_MAP[settings.renderRange] || 'current',
                  renderRange: settings.renderRange,
                  preset: settings.copyPreset,
                  deliveryPreset: settings.deliveryPreset,
                  format: settings.format,
                  codec: settings.videoCodec,
                })}
                className="cutx-primary flex h-9 items-center justify-center gap-2 rounded-[4px] border text-[10px] font-semibold transition"
              >
                <RotateCcw size={12} />
                Render / Retry
              </button>
              <button
                type="button"
                onClick={() => queueCurrentJob({ preset: settings.copyPreset, deliveryPreset: settings.deliveryPreset })}
                className="flex h-9 items-center justify-center gap-2 rounded-[4px] border border-[#4c4f57] bg-[#303138] text-[10px] font-semibold text-[#edf4ff] transition hover:border-[#6a6d77]"
              >
                <Plus size={12} />
                Add Job
              </button>
            </div>
          </div>
        </aside>
      </div>

      <section className="shrink-0 border-t border-[#3c3f47] bg-[#24262c]">
        <div className="flex items-center justify-between border-b border-[#343942] px-4 py-3">
          <SectionTitle eyebrow="Export Logs" title="Progress, FPS, ETA, Output Size" meta={`${renderJobCount} jobs`} icon={FileText} />
          <div className="flex items-center gap-2 text-[10px] text-[#9aa3b2]">
            <span className="rounded-[4px] border border-[#3b3f47] bg-[#23242a] px-2 py-1">Queued {queueStats.queued}</span>
            <span className="rounded-[4px] border border-[#3b3f47] bg-[#23242a] px-2 py-1">Rendering {queueStats.rendering}</span>
            <span className="rounded-[4px] border border-[#3b3f47] bg-[#23242a] px-2 py-1">Failed {queueStats.failed}</span>
          </div>
        </div>
        <div className="custom-scrollbar max-h-[240px] overflow-y-auto px-4 py-3">
          <div className="grid gap-2">
            {logs.length ? logs.map((entry) => (
              <div key={entry.id} className={`grid grid-cols-[220px_minmax(0,1fr)] gap-3 rounded-[6px] border px-3 py-2 text-[11px] ${entry.tone}`}>
                <div className="min-w-0">
                  <div className="truncate font-semibold text-[#edf4ff]">{entry.label}</div>
                  <div className="mt-1 text-[9px] uppercase tracking-[0.16em] text-[#93a0b2]">{entry.meta}</div>
                </div>
                <div className="min-w-0 text-[#c7cfdd]">
                  <div className="truncate">{entry.detail}</div>
                </div>
              </div>
            )) : (
              <div className="rounded-[6px] border border-dashed border-[#474c56] bg-[#242830] px-4 py-8 text-center text-[11px] text-[#96a0b2]">
                No export logs yet.
              </div>
            )}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 border-t border-[#343942] px-4 py-3 lg:grid-cols-5">
          <StatTile label="Progress" value={selectedJob ? `${selectedJob.progress || 0}%` : '0%'} tone={selectedJob?.status === 'Failed' ? 'bad' : selectedJob?.status === 'Paused' ? 'warn' : 'neutral'} sublabel={selectedJob?.name || 'Selected job'} />
          <StatTile label="FPS" value={`${fps.toFixed(2)}`} sublabel={`Timeline ${frameTimecode(timelinePlayhead, fps)}`} />
          <StatTile label="ETA" value={selectedJob ? formatDuration(selectedJob.etaSeconds || 0) : '—'} sublabel="Selected queue item" />
          <StatTile label="Output Size" value={selectedJob ? buildJobOutputEstimate(selectedJob) : '—'} sublabel={selectedJob?.format || 'Delivery target'} />
          <StatTile label="Warnings" value={String(verification.missingMedia + verification.missingFonts + verification.missingAudio + verification.unsupportedEffects)} tone={verification.missingMedia || verification.missingFonts || verification.missingAudio || verification.unsupportedEffects ? 'warn' : 'good'} sublabel="Verify before export" />
        </div>
      </section>
    </div>
  );
}

export { DeliveryWorkspace };
export default DeliveryWorkspace;

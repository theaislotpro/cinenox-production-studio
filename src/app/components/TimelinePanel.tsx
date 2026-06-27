import React, { useEffect, useMemo, useRef, useState } from 'react';
import { MousePointer2, Scissors, Magnet, Link, Flag, ZoomIn, ZoomOut, GripHorizontal, StretchHorizontal, ArrowRightLeft, MoveHorizontal, Move, MoveDiagonal2, Hand, Pencil, BetweenHorizontalStart, Rows3, Gauge, Film, Volume2, ChevronDown, PanelLeft, Search, Maximize2, Eye, Lock, Plus } from 'lucide-react';
import { ImageWithFallback } from './figma/ImageWithFallback';
import { isImagePath as isSupportedImagePath } from '../../lib/mediaFormatSupport';
import { displayShortcutBinding } from '../../lib/cutxShortcuts';
import { Tooltip, TooltipContent, TooltipTrigger } from './ui/tooltip';

const VIDEO_THUMBS = {
  'A001_C001_1024_SL.mov': 'https://images.unsplash.com/photo-1492691527719-9d1e07e534b4?w=800&q=80',
  'A001_C002_1024_SL.mov': 'https://images.unsplash.com/photo-1449824913935-59a10b8d2000?w=800&q=80',
  'Drone_Pass_01.mp4': 'https://images.unsplash.com/photo-1508614589041-895b88991e3e?w=800&q=80',
};

const EDITING_TOOLS = [
  { name: 'Selection Tool', icon: MousePointer2, active: true, accent: '#4f97ff' },
  { name: 'Hover Scrub Tool', icon: Eye, accent: '#8cc9ff' },
  { name: 'Blade Tool', icon: Scissors, accent: '#7ab8ff' },
  { name: 'Trim Tool', icon: StretchHorizontal, accent: '#5aa8ff' },
  { name: 'Ripple Tool', icon: ArrowRightLeft, accent: '#4fa0ff' },
  { name: 'Roll Tool', icon: MoveHorizontal, accent: '#76b0ff' },
  { name: 'Slip Tool', icon: Move, accent: '#8abaff' },
  { name: 'Slide Tool', icon: MoveDiagonal2, accent: '#5fb7ff' },
  { name: 'Rate Stretch Tool', icon: Gauge, accent: '#7aa7ff' },
  { name: 'Hand Tool', icon: Hand, accent: '#94a9c8' },
  { name: 'Zoom Tool', icon: ZoomIn, accent: '#8cc9ff' },
  { name: 'Range Tool', icon: BetweenHorizontalStart, accent: '#63b8ff' },
  { name: 'Pen Tool', icon: Pencil, accent: '#68a7ff' },
  { name: 'Track Select Tool', icon: Rows3, accent: '#7bc0ff' },
];
const TOOL_COMMAND_IDS = {
  'Selection Tool': 'tool.selection',
  'Blade Tool': 'tool.blade',
  'Trim Tool': 'tool.trim',
  'Ripple Tool': 'tool.ripple',
  'Hand Tool': 'tool.hand',
  'Zoom Tool': 'tool.zoom',
};

const TRACK_COLOR_PRESETS = ['#4aa8d8', '#5577d9', '#5e8fe3', '#68a7ff', '#3fb0d9', '#4aa8b1', '#48a982', '#3d8c98'];
const CLIP_COLOR_PRESETS = ['#ff7a45', '#f2b85b', '#79d6ff', '#82f4da', '#b994ff', '#f47aa3', '#3b82f6'];
const CONTEXT_WHEEL_HOLD_MS = 300;
const CONTEXT_WHEEL_AI_HOVER_MS = 500;
const CONTEXT_WHEEL_MOVE_THRESHOLD = 8;
const CONTEXT_WHEEL_TOOL_RADIUS = 108;
const CONTEXT_WHEEL_AI_RADIUS = 122;
const CONTEXT_WHEEL_CORE_RADIUS = 44;
const TRACK_HEADER_WIDTH = 212;
const RULER_HEIGHT = 28;
const MIN_TRACK_HEIGHT = 50;
const CLIP_MIN_HEIGHT = 34;

const TECH_GREEN = '#9cff32';
const TECH_GREEN_SOFT = '#7fe421';
const CONTEXT_WHEEL_TOOLS = [
  { id: 'blade', label: 'Blade', angle: -90, icon: Scissors, type: 'tool', toolName: 'Blade Tool' },
  { id: 'trim', label: 'Trim', angle: -60, icon: StretchHorizontal, type: 'tool', toolName: 'Trim Tool' },
  { id: 'rippleDelete', label: 'Ripple', angle: -30, icon: ArrowRightLeft, type: 'operation', operation: 'rippleDelete' },
  { id: 'slip', label: 'Slip', angle: 0, icon: Move, type: 'tool', toolName: 'Slip Tool' },
  { id: 'slide', label: 'Slide', angle: 30, icon: MoveDiagonal2, type: 'tool', toolName: 'Slide Tool' },
  { id: 'merge', label: 'Merge', angle: 60, icon: Link, type: 'operation', operation: 'joinThroughEdit' },
  { id: 'split', label: 'Split', angle: 90, icon: Scissors, type: 'operation', operation: 'splitAt' },
  { id: 'speed', label: 'Speed', angle: 120, icon: Gauge, type: 'operation', operation: 'speedChange' },
  { id: 'audio', label: 'Audio', angle: 150, icon: Volume2, type: 'operation', operation: 'properties' },
  { id: 'marker', label: 'Marker', angle: 180, icon: Flag, type: 'operation', operation: 'marker' },
  { id: 'compound', label: 'Compound', angle: 210, icon: Film, type: 'operation', operation: 'compound' },
  { id: 'link', label: 'Link', angle: 240, icon: Link, type: 'operation', operation: 'attachAudio' },
  { id: 'unlink', label: 'Unlink', angle: 270, icon: Link, type: 'operation', operation: 'detachAudio' },
];

const CONTEXT_WHEEL_AI_ACTIONS = [
  { id: 'generative-edit', label: 'Generative Edit', angle: -90, icon: Pencil, summary: 'Prompt based edit plan' },
  { id: 'object-removal', label: 'Object Removal', angle: -45, icon: Scissors, summary: 'Mask and remove scene objects' },
  { id: 'background-replace', label: 'Background Replace', angle: 0, icon: Film, summary: 'Replace image or video background' },
  { id: 'image-to-video', label: 'Image To Video', angle: 45, icon: MoveDiagonal2, summary: 'Animate still image into video' },
  { id: 'voice-cleanup', label: 'Voice Cleanup', angle: 90, icon: Volume2, audioOnly: true, summary: 'Clean noise and enhance voice' },
  { id: 'voice-clone', label: 'Voice Clone', angle: 135, icon: Volume2, summary: 'Dummy voice conversion setup' },
  { id: 'subtitle-ai', label: 'Subtitle AI', angle: 180, icon: Rows3, summary: 'Create multilingual subtitles' },
  { id: 'enhancement', label: 'Enhancement', angle: 225, icon: Gauge, summary: 'Quality, detail, and repair pass' },
  { id: 'video-to-video', label: 'Video To Video', angle: 270, icon: Film, summary: 'Future style and motion transform' },
  { id: 'more-ai-tools', label: 'More AI Tools', angle: 315, icon: Flag, summary: 'Future RealDepth modules' },
];

const AI_TECHNICIAN_MODULES = {
  'generative-edit': {
    title: 'Generative Edit',
    eyebrow: 'Timeline Technician',
    prompt: 'Describe the edit you want...',
    controls: ['Timeline Preview', 'Selected Clip', 'Selected Range', 'Preview Before Execute'],
    estimate: { rCore: '00:00:45', rCloud: '00:00:18', credits: 12, usage: 'CPU 42% / GPU 18%' },
  },
  'object-removal': {
    title: 'Object Removal',
    eyebrow: 'Mask Technician',
    prompt: 'Remove microphone, person, logo, wire...',
    controls: ['Mask Tool', 'Brush Tool', 'Polygon Tool', 'Feather', 'Expand', 'Track Forward', 'Track Backward', 'Preview'],
    estimate: { rCore: '00:01:20', rCloud: '00:00:32', credits: 18, usage: 'CPU 48% / GPU 34%' },
  },
  'background-replace': {
    title: 'Background Replace',
    eyebrow: 'Scene Technician',
    prompt: 'Replace background with...',
    controls: ['Background Selection', 'Replace Image', 'Replace Video', 'Prompt Field', 'Preview Window'],
    estimate: { rCore: '00:01:05', rCloud: '00:00:26', credits: 16, usage: 'CPU 38% / GPU 29%' },
  },
  'image-to-video': {
    title: 'Image To Video',
    eyebrow: 'Motion Technician',
    prompt: 'Camera push in, parallax, rain, cinematic movement...',
    controls: ['Image Preview', 'Motion Amount', 'Camera Movement', 'Duration', 'Aspect Ratio'],
    estimate: { rCore: '00:02:10', rCloud: '00:00:54', credits: 24, usage: 'CPU 36% / GPU 52%' },
  },
  'voice-cleanup': {
    title: 'Voice Cleanup',
    eyebrow: 'Audio Technician',
    prompt: 'Clean dialogue and improve clarity...',
    controls: ['Noise Removal', 'Voice Enhance', 'Normalize', 'De-Reverb', 'Preview'],
    estimate: { rCore: '00:00:28', rCloud: '00:00:12', credits: 8, usage: 'CPU 28% / GPU 0%' },
  },
  'voice-clone': {
    title: 'Voice Clone',
    eyebrow: 'Voice Technician',
    prompt: 'Describe target voice conversion...',
    controls: ['Source Voice', 'Target Voice', 'Voice Library', 'Clone Preview'],
    estimate: { rCore: '00:01:35', rCloud: '00:00:38', credits: 20, usage: 'CPU 46% / GPU 12%' },
  },
  'subtitle-ai': {
    title: 'Subtitle AI',
    eyebrow: 'Caption Technician',
    prompt: 'Tamil subtitles, speaker labels, clean timing...',
    controls: ['Language', 'Speaker Detection', 'Subtitle Style', 'Preview'],
    estimate: { rCore: '00:00:38', rCloud: '00:00:16', credits: 10, usage: 'CPU 32% / GPU 0%' },
  },
  enhancement: {
    title: 'Enhancement',
    eyebrow: 'Image Quality Technician',
    prompt: 'Sharpen face, improve detail, reduce noise...',
    controls: ['Preview Window', 'Detail Amount', 'Face Enhance', 'Noise Control', 'Compare'],
    estimate: { rCore: '00:01:12', rCloud: '00:00:28', credits: 14, usage: 'CPU 34% / GPU 38%' },
  },
  'video-to-video': {
    title: 'Video To Video',
    eyebrow: 'Style Technician',
    prompt: 'Transform the clip style...',
    controls: ['Style Reference', 'Motion Lock', 'Strength', 'Preview Window'],
    estimate: { rCore: '00:02:30', rCloud: '00:01:04', credits: 28, usage: 'CPU 40% / GPU 56%' },
  },
  'more-ai-tools': {
    title: 'More AI Tools',
    eyebrow: 'Future Modules',
    prompt: 'Describe the future AI module workflow...',
    controls: ['Shot Extension', 'Weather Effects', 'Style Transfer', 'Face Repair', 'Future Model Slot'],
    estimate: { rCore: '00:00:50', rCloud: '00:00:22', credits: 10, usage: 'CPU 30% / GPU 20%' },
  },
};

function toLocalFileSrc(targetPath = '') {
  if (!targetPath) return '';
  return window.cinenoxDesktop?.getMediaUrl?.(targetPath) || targetPath;
}

function isImagePath(targetPath = '') {
  return isSupportedImagePath(targetPath);
}

function getTrackClipMetrics(trackHeight = MIN_TRACK_HEIGHT) {
  const safeTrackHeight = Math.max(MIN_TRACK_HEIGHT, Number(trackHeight) || MIN_TRACK_HEIGHT);
  const verticalInset = Math.max(4, Math.round(safeTrackHeight * 0.08));
  const clipHeight = Math.max(CLIP_MIN_HEIGHT, safeTrackHeight - (verticalInset * 2));
  const labelHeight = Math.max(18, Math.min(22, Math.round(clipHeight * 0.32)));
  return {
    top: verticalInset,
    height: clipHeight,
    labelHeight,
    mediaHeight: Math.max(8, clipHeight - labelHeight),
  };
}

function useNearViewport(rootMargin = '220px') {
  const ref = useRef(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element) return undefined;
    if (typeof IntersectionObserver === 'undefined') {
      setIsVisible(true);
      return undefined;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) {
        setIsVisible(true);
        observer.disconnect();
      }
    }, { rootMargin });
    observer.observe(element);
    return () => observer.disconnect();
  }, [rootMargin]);

  return [ref, isVisible];
}

function TimelineClipThumb({ assetPath = '', thumbnailPath = '', alt = 'clip', onRequestThumbnail }) {
  const [thumbRef, isVisible] = useNearViewport();
  const [isOffline, setIsOffline] = useState(false);
  const thumbSrc = thumbnailPath
    ? toLocalFileSrc(thumbnailPath)
    : assetPath && isImagePath(assetPath)
      ? toLocalFileSrc(assetPath)
      : '';

  useEffect(() => {
    if (!isVisible || thumbSrc || !assetPath || !onRequestThumbnail) return;
    onRequestThumbnail(assetPath).catch(() => {});
  }, [assetPath, isVisible, onRequestThumbnail, thumbSrc]);

  useEffect(() => {
    let active = true;
    if (!isVisible || !assetPath || !window.cinenoxDesktop?.getMediaStatus) return undefined;
    window.cinenoxDesktop.getMediaStatus(assetPath).then((result) => {
      if (!active) return;
      setIsOffline(result?.status === 'missing' || result?.exists === false);
    }).catch(() => {});
    return () => {
      active = false;
    };
  }, [assetPath, isVisible]);

  return (
    <div ref={thumbRef} className="h-full w-full">
      {isOffline ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[linear-gradient(180deg,#1a1111_0%,#100b0b_100%)] text-[#f2c5c5]">
          <Film size={14} className="mb-1 opacity-80" />
          <div className="text-[7px] font-semibold tracking-[0.16em]">MEDIA OFFLINE</div>
        </div>
      ) : null}
      {thumbSrc && !isOffline ? <img src={thumbSrc} alt={alt} className="h-full w-full object-cover opacity-78 saturate-90 contrast-105" loading="lazy" decoding="async" /> : null}
    </div>
  );
}

function AudioWaveform({ assetPath = '', label = '', width = 120, peaks = null, onRequestWaveform }) {
  const [waveformRef, isVisible] = useNearViewport();
  const resolvedPeaks = useMemo(() => (
    Array.isArray(peaks) && peaks.length ? peaks : []
  ), [peaks]);

  useEffect(() => {
    if (!isVisible || (Array.isArray(peaks) && peaks.length) || !assetPath || !onRequestWaveform) return;
    onRequestWaveform(assetPath).catch(() => {});
  }, [assetPath, isVisible, onRequestWaveform, peaks]);

  const targetSamples = Math.max(96, Math.min(1400, Math.floor((Number(width) || 120) / 0.75)));
  const displayPeaks = useMemo(() => {
    if (!resolvedPeaks.length) return [];
    return Array.from({ length: targetSamples }, (_, index) => {
      const start = Math.floor((index / targetSamples) * resolvedPeaks.length);
      const end = Math.max(start + 1, Math.floor(((index + 1) / targetSamples) * resolvedPeaks.length));
      let max = 0;
      for (let peakIndex = start; peakIndex < end; peakIndex += 1) {
        max = Math.max(max, Number(resolvedPeaks[peakIndex]) || 0);
      }
      return max;
    });
  }, [resolvedPeaks, targetSamples]);

  const upper = [];
  const lower = [];
  displayPeaks.forEach((peak, index) => {
    const x = displayPeaks.length <= 1 ? 0 : (index / (displayPeaks.length - 1)) * 100;
    const shaped = Math.max(0.004, Math.min(1, peak));
    const spike = 0.25 + shaped * 7.35;
    upper.push(`${x.toFixed(2)},${(8 - spike).toFixed(2)}`);
    lower.push(`${x.toFixed(2)},${(8 + spike).toFixed(2)}`);
  });

  const lowerReverse = [...lower].reverse();
  if (displayPeaks.length > 2) {
    upper[0] = `0.00,${upper[1]?.split(',')[1] || '8.00'}`;
    lower[0] = `0.00,${lower[1]?.split(',')[1] || '8.00'}`;
    upper[upper.length - 1] = `100.00,${upper[upper.length - 2]?.split(',')[1] || '8.00'}`;
    lower[lower.length - 1] = `100.00,${lower[lower.length - 2]?.split(',')[1] || '8.00'}`;
  }
  const polygonPoints = `${upper.join(' ')} ${lowerReverse.join(' ')}`;

  if (!displayPeaks.length) return null;

  return (
    <svg ref={waveformRef} viewBox="0 0 100 16" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible">
      <polygon points={polygonPoints} fill="rgba(238,248,255,0.82)" />
      <line x1="0" x2="100" y1="8" y2="8" stroke="rgba(255,255,255,0.26)" strokeWidth="0.16" />
      <polyline points={upper.join(' ')} fill="none" stroke="rgba(255,255,255,0.98)" strokeWidth="0.55" strokeLinejoin="miter" strokeLinecap="square" />
      <polyline points={lowerReverse.join(' ')} fill="none" stroke="rgba(188,222,245,0.9)" strokeWidth="0.45" strokeLinejoin="miter" strokeLinecap="square" />
    </svg>
  );
}

function ToolbarButton({ tool, active = false, onClick, shortcutLabel = '' }) {
  const Icon = tool.icon;
  const accent = tool.accent || '#79d6ff';

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          title={`${tool.name}${shortcutLabel ? ` (${shortcutLabel})` : ''}`}
          onClick={onClick}
          className={`timeline-tool-button timeline-flat-control flex h-8 w-8 flex-none items-center justify-center transition-[color,filter,transform] ${active ? 'is-active text-white' : ''}`}
          style={{
            '--timeline-control-color': active ? accent : '#cfd7e3',
            '--timeline-control-bg': 'transparent',
            '--timeline-control-hover-bg': 'transparent',
            '--timeline-tool-accent': accent,
          }}
        >
          <Icon size={14} />
        </button>
      </TooltipTrigger>
      <TooltipContent side="top" sideOffset={8} className="border border-[#26303b] bg-[#11151b] text-[#eef3fa] shadow-[0_12px_30px_rgba(0,0,0,0.45)]">
        {tool.name}{shortcutLabel ? ` · ${shortcutLabel}` : ''}
      </TooltipContent>
    </Tooltip>
  );
}

function nextTrackColor(color = '') {
  const normalized = String(color || '').match(/#[0-9a-f]{6}/i)?.[0] || '';
  const currentIndex = TRACK_COLOR_PRESETS.findIndex((item) => item.toLowerCase() === normalized.toLowerCase());
  return TRACK_COLOR_PRESETS[(currentIndex + 1 + TRACK_COLOR_PRESETS.length) % TRACK_COLOR_PRESETS.length];
}

function trackAccent(color = '', type = 'video') {
  return String(color || '').match(/#[0-9a-f]{6}/i)?.[0] || (type === 'audio' ? '#5577d9' : '#4aa8d8');
}

function polarPosition(angle = 0, radius = 100) {
  const radians = (angle - 90) * (Math.PI / 180);
  return {
    x: Math.cos(radians) * radius,
    y: Math.sin(radians) * radius,
  };
}

function normalizeAngle(angle = 0) {
  let next = angle;
  while (next < -180) next += 360;
  while (next > 180) next -= 360;
  return next;
}

function TrackHeader({ track, audioMixTrack = null, onToggleTrackState, onTrackAction, onTrackReorderStart }) {
  const accent = trackAccent(track.color, track.type);
  const isAudio = track.type === 'audio';
  const clipCount = Array.isArray(track.clips) ? track.clips.length : 0;
  const clipCountLabel = `${clipCount} Clip${clipCount === 1 ? '' : 's'}`;
  const laneLabel = isAudio ? 'Audios' : 'Videos';

  return (
    <div
      className={`timeline-track-header relative flex items-center gap-2.5 px-2.5 shrink-0 sticky left-0 z-20 overflow-hidden ${
        isAudio ? 'bg-[linear-gradient(180deg,#14181d_0%,#11161b_100%)]' : 'bg-[linear-gradient(180deg,#171b21_0%,#12161c_100%)]'
      }`}
      style={{ height: track.height, width: `${TRACK_HEADER_WIDTH}px` }}
    >
      <span className="absolute left-0 top-0 bottom-0 w-px" style={{ backgroundColor: accent, opacity: 0.72 }} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 min-w-0">
          <div
            className="timeline-track-id flex h-[28px] min-w-[32px] items-center justify-center text-[12px] font-semibold tracking-[0.02em]"
            style={{ color: '#f6f8fb' }}
          >
            {track.id}
          </div>
          <button
            type="button"
            onDoubleClick={() => onTrackAction?.('renameTrack', { trackId: track.id })}
            className="timeline-flat-control min-w-0 flex-1 truncate bg-transparent px-1 text-left text-[12px] font-semibold tracking-[-0.02em] text-[#eef3fb]"
            title="Double click to rename track"
          >
            {laneLabel}
          </button>
        </div>
        <div className="mt-1 ml-[42px] text-[9px] font-semibold uppercase tracking-[0.14em] text-[#8f9aaa]">
          {clipCountLabel}
        </div>
        {isAudio && (
          <div className="mt-1 ml-[42px] flex items-center gap-1 text-[7px] text-[#93a0b0]">
            <span>2.0</span>
            <span className="tabular-nums">{audioMixTrack?.dbLeft || '-inf'}</span>
            <span className="tabular-nums">{audioMixTrack?.dbRight || '-inf'}</span>
          </div>
        )}
      </div>
      <div className="flex flex-col items-end gap-1">
        <div className="flex items-center gap-1">
          <label
            className="timeline-flat-control relative flex h-5 w-5 cursor-pointer items-center justify-center"
            title="Track color"
          >
            <span className="h-2.5 w-2.5 rounded-full shadow-[0_0_0_1px_rgba(255,255,255,0.16)]" style={{ backgroundColor: accent }} />
            <input
              type="color"
              value={accent}
              onChange={(event) => onTrackAction?.('trackColor', { trackId: track.id, color: event.target.value })}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              aria-label={`Set ${track.name} color`}
            />
          </label>
          {isAudio ? (
            <>
              <button
                type="button"
                aria-label={`Mute ${track.name}`}
                title="Mute"
                className={`timeline-track-toggle timeline-flat-control flex h-5 w-5 items-center justify-center text-[9px] font-bold text-[#dce4ee] ${track.muted ? 'is-active' : ''}`}
                onClick={() => onToggleTrackState?.(track.id, 'muted')}
                style={{
                  '--timeline-control-bg': 'transparent',
                  '--timeline-control-hover-bg': 'transparent',
                  '--timeline-control-color': track.muted ? '#ff7a45' : '#d9e1ea',
                }}
              >
                M
              </button>
              <button
                type="button"
                aria-label={`Solo ${track.name}`}
                title="Solo"
                className={`timeline-track-toggle timeline-flat-control flex h-5 w-5 items-center justify-center text-[9px] font-bold text-[#dce4ee] ${track.solo ? 'is-active' : ''}`}
                onClick={() => onToggleTrackState?.(track.id, 'solo')}
                style={{
                  '--timeline-control-bg': 'transparent',
                  '--timeline-control-hover-bg': 'transparent',
                  '--timeline-control-color': track.solo ? '#f2b85b' : '#d9e1ea',
                }}
              >
                S
              </button>
            </>
          ) : (
            <button
              type="button"
              aria-label={`Toggle ${track.name} visibility`}
              title="Visibility"
              className={`timeline-track-toggle timeline-flat-control flex h-5 w-5 items-center justify-center text-[#dce4ee] ${track.muted ? 'is-active' : ''}`}
              onClick={() => onToggleTrackState?.(track.id, 'muted')}
              style={{
                '--timeline-control-bg': 'transparent',
                '--timeline-control-hover-bg': 'transparent',
                '--timeline-control-color': track.muted ? accent : '#d9e1ea',
              }}
            >
              <Eye size={12} />
            </button>
          )}
          <button
            type="button"
            aria-label={`Toggle ${track.name} lock`}
            title="Lock"
            className={`timeline-track-toggle timeline-flat-control flex h-5 w-5 items-center justify-center text-[#dce4ee] ${track.locked ? 'is-active' : ''}`}
            onClick={() => onToggleTrackState?.(track.id, 'locked')}
            style={{
              '--timeline-control-bg': 'transparent',
              '--timeline-control-hover-bg': 'transparent',
              '--timeline-control-color': track.locked ? accent : '#d9e1ea',
            }}
          >
            <Lock size={12} />
          </button>
        </div>
        <button
          type="button"
          aria-label={`Reorder ${track.name}`}
          title="Drag to reorder track"
          className="timeline-flat-control flex h-5 w-5 items-center justify-center text-[#98a6b6] hover:text-[#79d6ff]"
          onPointerDown={(event) => onTrackReorderStart?.(event, track)}
        >
          <GripHorizontal size={12} className="text-inherit" />
        </button>
      </div>
    </div>
  );
}

function Clip({
  track,
  trackHeight = MIN_TRACK_HEIGHT,
  start,
  width,
  label,
  assetPath = '',
  asset = null,
  keyframes = [],
  clipMarkers = [],
  clipDurationFrames = 1,
  clipFlag = null,
  clipColor = '',
  selected = false,
  disabled = false,
  onClick,
  getThumbnailPath,
  onRequestThumbnail,
  getWaveformPeaks,
  onRequestWaveform,
  onDropEffect,
}) {
  const isVideo = track.type === 'video';
  const numericWidth = typeof width === 'string' ? parseFloat(width) : width;
  const thumb = VIDEO_THUMBS[label];
  const clipMetrics = useMemo(() => getTrackClipMetrics(trackHeight), [trackHeight]);
  const keyframeTop = track.type === 'audio'
    ? '50%'
    : `${Math.max(8, Math.round((clipMetrics.mediaHeight || 8) * 0.55))}px`;

  return (
    <div 
      onClick={(event) => {
        event.stopPropagation();
        onClick?.();
      }}
      className={`absolute overflow-hidden cursor-pointer group transition-[transform,box-shadow,filter,border-color] ${selected ? 'ring-[1.5px] ring-[#ff7a45] shadow-[0_0_0_1px_rgba(255,122,69,0.24),0_12px_28px_rgba(0,0,0,0.32)] z-10 brightness-110' : 'ring-1 ring-[#0f1116] hover:brightness-[1.04]'} ${disabled ? 'opacity-45 saturate-0' : ''}`}
      style={{
        left: start,
        width,
        top: `${clipMetrics.top}px`,
        height: `${clipMetrics.height}px`,
        backgroundColor: clipColor || (isVideo ? '#182331' : '#173324'),
        borderRadius: isVideo ? '8px' : '6px',
      }}
    >
      <div
        className="w-full h-full flex flex-col justify-between relative overflow-hidden border border-white/[0.06] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.04)]"
        style={{
          background: isVideo
            ? `linear-gradient(180deg, ${clipColor || '#223247'} 0%, #172334 100%)`
            : `linear-gradient(180deg, ${clipColor || '#183521'} 0%, #122a1a 100%)`,
        }}
      >
        {isVideo && thumb && (
          <div className="absolute inset-0">
            <ImageWithFallback src={thumb} alt={label} className="h-full w-full object-cover opacity-82 saturate-90 contrast-105" />
            <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(4,7,11,0.18)_0%,rgba(4,7,11,0.28)_36%,rgba(4,7,11,0.62)_100%)]"></div>
          </div>
        )}
        {isVideo && !thumb && assetPath && (
          <div className="absolute inset-0">
            <TimelineClipThumb
              assetPath={assetPath}
              thumbnailPath={getThumbnailPath?.(assetPath, asset) || asset?.thumbnailPath || asset?.thumbnail || ''}
              alt={label}
              onRequestThumbnail={onRequestThumbnail}
            />
            <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(4,7,11,0.18)_0%,rgba(4,7,11,0.28)_36%,rgba(4,7,11,0.62)_100%)]"></div>
          </div>
        )}
        {!isVideo && <div className="absolute inset-x-0 top-0 h-[1px] bg-[#c6efd0] opacity-28"></div>}
        {isVideo && !thumb && !assetPath && <div className="absolute inset-0 bg-[linear-gradient(135deg,#233646_0%,#1b2734_55%,#31455b_100%)]"></div>}
        <span
          className="absolute left-0 bottom-0 z-[3] flex w-full items-center px-2 text-[10px] text-[#f4f7fb] font-medium truncate pointer-events-none drop-shadow-md leading-none"
          style={{
            height: `${clipMetrics.labelHeight}px`,
            backgroundColor: isVideo ? 'rgba(29, 56, 87, 0.92)' : 'rgba(25, 66, 40, 0.94)',
          }}
        >
          {label}
        </span>
        {isVideo && (
          <div
            className="absolute inset-x-0 bottom-0 bg-[linear-gradient(180deg,transparent_0%,rgba(0,0,0,0.42)_100%)]"
            style={{ height: `${Math.max(10, Math.round(clipMetrics.labelHeight * 0.72))}px` }}
          />
        )}
        
        {!isVideo && (
            <div
              className="absolute left-0 right-0 top-0 opacity-95 pointer-events-none bg-[#dff4dd]/16 overflow-hidden"
              style={{ bottom: `${clipMetrics.labelHeight}px` }}
            >
              <div className="absolute left-0 right-0 top-1/2 h-px -translate-y-1/2 bg-[#2c704f]/18"></div>
              <AudioWaveform
                assetPath={assetPath}
              label={label}
              width={numericWidth}
              peaks={getWaveformPeaks?.(assetPath, asset) || null}
              onRequestWaveform={onRequestWaveform}
            />
          </div>
        )}
        {Array.isArray(keyframes) && keyframes.length > 0 && (
          <div className="absolute inset-x-1 bottom-2 top-1 pointer-events-none">
            {keyframes.map((keyframe) => {
              const duration = Math.max(1, clipDurationFrames || 1);
              const left = `${Math.max(0, Math.min(100, ((keyframe.frame || 0) / duration) * 100))}%`;
              return (
                <span
                  key={keyframe.id}
                  className="absolute -translate-x-1/2 w-2 h-2 rotate-45 border border-white/70 bg-[#101315] shadow-[0_0_0_1px_rgba(0,0,0,0.26)]"
                  style={{ left, top: keyframeTop }}
                />
              );
            })}
          </div>
        )}
        {Array.isArray(clipMarkers) && clipMarkers.length > 0 && (
          <div className="absolute inset-x-1 top-0 z-[9] pointer-events-none">
            {clipMarkers.map((marker) => {
              const duration = Math.max(1, clipDurationFrames || 1);
              const offset = Math.max(0, Math.min(duration, Number(marker.frameOffset) || 0));
              return (
                <span
                  key={marker.id}
                  className="absolute -top-px h-2.5 w-px -translate-x-1/2 shadow-[0_0_8px_rgba(255,122,69,0.32)]"
                  title={marker.message || 'Clip marker'}
                  style={{
                    left: `${(offset / duration) * 100}%`,
                    backgroundColor: marker.color || '#ff7a45',
                  }}
                />
              );
            })}
          </div>
        )}
        {clipFlag && (
          <div className="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full border border-black/30 shadow-[0_0_10px_rgba(121,214,255,0.28)]" style={{ backgroundColor: clipFlag.color || '#79d6ff' }} />
        )}
        <div className="absolute inset-y-0 left-0 z-[8] w-3 cursor-ew-resize bg-[linear-gradient(90deg,rgba(255,255,255,0.14)_0%,rgba(255,255,255,0)_100%)] opacity-0 transition-opacity group-hover:opacity-100" />
        <div className="absolute inset-y-0 right-0 z-[8] w-3 cursor-ew-resize bg-[linear-gradient(270deg,rgba(255,255,255,0.14)_0%,rgba(255,255,255,0)_100%)] opacity-0 transition-opacity group-hover:opacity-100" />
      </div>
    </div>
  );
}

function TransitionBadge({ name = 'Cross Dissolve', width = 28 }) {
  const badgeWidth = Math.max(22, Number(width) || 22);
  return (
    <div
      className="absolute right-0 top-0 bottom-0 z-[12] flex items-center justify-end pointer-events-none"
      style={{ width: `${badgeWidth}px` }}
    >
      <div className="h-full w-full bg-[linear-gradient(90deg,rgba(255,255,255,0)_0%,rgba(222,232,229,0.14)_42%,rgba(222,232,229,0.28)_100%)] border-l border-white/25" />
      <div className="absolute right-1 top-1 rounded-[2px] border border-[rgba(121,214,255,0.35)] bg-[rgba(8,14,22,0.82)] px-1 py-0.5 text-[8px] leading-none text-[#edf4ff] shadow-[0_4px_10px_rgba(0,0,0,0.25)]">
        {name}
      </div>
    </div>
  );
}

function MonitorStrip({ monitoringState = {}, onAudioAction }) {
  const toggleMonitoring = (updates) => onAudioAction?.('monitoring', { updates });
  const active = Boolean(monitoringState.dim);

  return (
    <button
      type="button"
      className="timeline-dim-button timeline-flat-control h-7 min-w-[44px] px-2 text-[12px] font-semibold tracking-[0.08em]"
      onClick={() => toggleMonitoring({ dim: !monitoringState.dim })}
      style={{
        '--timeline-control-bg': active ? '#25304a' : '#1a1e26',
        '--timeline-control-hover-bg': active ? '#314065' : '#242a35',
        '--timeline-control-color': active ? '#f1f7ff' : '#d0d7e2',
      }}
    >
      DIM
    </button>
  );
}

function TimelineDbMeter({ left = 0, right = 0 }) {
  const meterLeft = Math.max(0, Math.min(1, Number(left) || 0));
  const meterRight = Math.max(0, Math.min(1, Number(right) || 0));
  const valueToPercent = (value) => {
    if (!(value > 0.0001)) return 0;
    const db = Math.max(-60, Math.min(0, 20 * Math.log10(value)));
    return ((db + 60) / 60) * 100;
  };

  return (
      <div className="timeline-db-meter relative z-20 flex h-full min-h-0 w-[84px] shrink-0 flex-col items-stretch border-l border-[#27303c] bg-[linear-gradient(180deg,#141922_0%,#0a0d13_100%)] px-2 py-2.5 shadow-[-16px_0_26px_rgba(0,0,0,0.28)]">
      <div className="mb-2 flex items-center justify-between pr-0.5 text-[8px] uppercase tracking-[0.22em] text-[#8590a0]">
        <span className="text-[#7f8d9f]">dB</span>
        <span className="text-[#dbe6f4]">0</span>
      </div>
      <div className="relative flex-1 rounded-[12px] border border-[#1e2630] bg-[#090b0f] px-1.5 py-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]">
        <div className="absolute inset-y-2.5 left-[4px] flex flex-col justify-between text-[8px] leading-none text-[#596272]">
          {['', '-5', '-10', '-15', '-20', '-30', '-40', '-50', '-60'].map((mark) => (
            <span key={`mark-${mark}`}>{mark}</span>
          ))}
        </div>
        <div className="absolute left-[22px] right-[8px] top-2.5 bottom-5">
          {['0', '-5', '-10', '-15', '-20', '-30', '-40', '-50', '-60'].map((mark, index, marks) => (
            <div
              key={`line-${mark}`}
              className="absolute left-0 right-0 border-t border-[#1b212a]"
              style={{ top: `${(index / Math.max(1, marks.length - 1)) * 100}%` }}
            />
          ))}
        </div>
        <div className="absolute inset-x-1/2 top-2.5 bottom-5 w-px -translate-x-1/2 bg-[#24303d]" />
        <div className="ml-[22px] mr-[4px] flex h-full items-end justify-between gap-[7px]">
          {[meterLeft, meterRight].map((value, index) => (
            <div key={index} className="relative h-full w-[12px] overflow-hidden rounded-[4px] bg-[#13171d] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.03)]">
              <div
                className="absolute inset-x-0 bottom-0 rounded-[3px] bg-[linear-gradient(180deg,#ff4848_0%,#f4cf3c_28%,#1ecf5a_100%)] shadow-[0_0_16px_rgba(45,231,111,0.34)]"
                style={{ height: `${valueToPercent(value)}%` }}
              />
            </div>
          ))}
        </div>
      </div>
      <div className="mt-2 flex items-center justify-center gap-5 text-[9px] text-[#8a93a0]">
        <span>L</span>
        <span>R</span>
      </div>
    </div>
  );
}

export function TimelinePanel({
  timeline,
  timelines = [],
  activeTimelineId = '',
  viewerMode = 'timeline',
  onViewerModeChange,
  mediaAssets = [],
  selectedClipId,
  selectedClipIds = [],
  selectedTool = 'Selection Tool',
  onSelectClip,
  onSelectTool,
  onOperation,
  onToggleTrackState,
  onToggleTimelineOption,
  onSetTimelineZoom,
  onSetPlayhead,
  onMoveClip,
  onTrimClip,
  onSetTimelineRange,
  onToggleClipKeyframe,
  onHoverPlayhead,
  audioAutomationLane = 'volume',
  audioMix = null,
  audioMonitoring = null,
  onAudioAction,
  onAIAction,
  onDropAsset,
  onTrackAction,
  onSelectClipIds,
  onOpenClipInSource,
  hoverScrubEnabled = false,
  onDropEffect,
  getThumbnailPath,
  onRequestThumbnail,
  getWaveformPeaks,
  onRequestWaveform,
  onCanvasFrameChange,
  onCreateTimeline,
  onOpenTimeline,
  onRenameTimeline,
  onDeleteTimeline,
  shortcutBindings = {},
  playbackActive = false,
}) {
  const [dragState, setDragState] = useState(null);
  const [contextMenu, setContextMenu] = useState(null);
  const [timelineTabMenu, setTimelineTabMenu] = useState(null);
  const [contextWheel, setContextWheel] = useState(null);
  const [timelineMenuOpen, setTimelineMenuOpen] = useState(false);
  const [pendingWheelHold, setPendingWheelHold] = useState(null);
  const [aiConfigState, setAiConfigState] = useState(null);
  const [aiQueueNotice, setAiQueueNotice] = useState(null);
  const [rangePreview, setRangePreview] = useState(null);
  const [marqueeBox, setMarqueeBox] = useState(null);
  const [dropPreview, setDropPreview] = useState(null);
  const [timelineViewport, setTimelineViewport] = useState({ left: 0, width: 1800 });
  const scrollRef = useRef(null);
  const timelineCanvasRef = useRef(null);
  const timelineMenuRef = useRef(null);
  const pointerAnchorRef = useRef({ frame: 0, localX: 0, active: false });
  const handPanRef = useRef(null);
  const holdTimerRef = useRef(null);
  const aiHoverTimerRef = useRef(null);
  const aiProcessTimerRef = useRef(null);
  const mediaAssetMap = useMemo(() => new Map((mediaAssets || []).map((asset) => [asset.id, asset])), [mediaAssets]);
  const audioTrackMixMap = useMemo(() => new Map((audioMix?.tracks || []).map((track) => [track.trackId, track])), [audioMix]);
  const masterMeterLeft = playbackActive ? Math.max(0, Math.min(1, audioMix?.master?.left || 0)) : 0;
  const masterMeterRight = playbackActive ? Math.max(0, Math.min(1, audioMix?.master?.right || 0)) : 0;
  const shortcutLabel = (commandId = '') => (
    commandId ? displayShortcutBinding(shortcutBindings?.[commandId] || '') : ''
  );
  const zoom = timeline?.view?.zoom || 1;
  const pixelPerFrame = 0.92 * zoom;
  const minimumClipPixelWidth = Math.max(2, Math.min(42, 42 * zoom));
  const frameRate = Math.max(1, Number(timeline?.frameRate) || 24);
  const tracks = (Array.isArray(timeline?.tracks) ? timeline.tracks : []).map((track) => ({
    ...track,
    height: Math.max(MIN_TRACK_HEIGHT, Number(track.height) || MIN_TRACK_HEIGHT),
    color: track.color || (track.type === 'video' ? 'bg-[#4f6f72]' : 'bg-[#1d3544]'),
    clips: Array.isArray(track.clips) ? track.clips : [],
  }));
  const renderTracks = useMemo(() => {
    if (dragState?.mode !== 'track-divider-resize') return tracks;
    const upperIndex = tracks.findIndex((track) => track.id === dragState.upperTrackId);
    const lowerIndex = tracks.findIndex((track) => track.id === dragState.lowerTrackId);
    if (upperIndex < 0 || lowerIndex !== upperIndex + 1) return tracks;
    const upperStartHeight = Math.max(MIN_TRACK_HEIGHT, Number(dragState.upperStartHeight) || tracks[upperIndex].height || MIN_TRACK_HEIGHT);
    const lowerStartHeight = Math.max(MIN_TRACK_HEIGHT, Number(dragState.lowerStartHeight) || tracks[lowerIndex].height || MIN_TRACK_HEIGHT);
    const rawDelta = Number(dragState.deltaY) || 0;
    const maxGrowUpper = Math.max(0, lowerStartHeight - MIN_TRACK_HEIGHT);
    const maxShrinkUpper = Math.max(0, upperStartHeight - MIN_TRACK_HEIGHT);
    const delta = Math.max(-maxShrinkUpper, Math.min(maxGrowUpper, rawDelta));
    return tracks.map((track, index) => {
      if (index === upperIndex) return { ...track, height: upperStartHeight + delta };
      if (index === lowerIndex) return { ...track, height: lowerStartHeight - delta };
      return track;
    });
  }, [dragState, tracks]);
  const dynamicTimeline = Boolean(timeline?.tracks);
  const playheadLeft = `${(timeline?.playheadFrame || 0) * pixelPerFrame}px`;
  const timelineSnapping = timeline?.snapping !== false;
  const linkedSelection = timeline?.linkedSelection !== false;
  const soloTrackIds = new Set(tracks.filter((track) => track.solo).map((track) => track.id));
  const rangeIn = Number.isFinite(timeline?.inFrame) ? timeline.inFrame : null;
  const rangeOut = Number.isFinite(timeline?.outFrame) ? timeline.outFrame : null;
  const timelineEndFrames = tracks.reduce((max, track) => (
    Math.max(max, ...track.clips.map((clip) => clip.startFrame + clip.durationFrames), 0)
  ), 0);
  const visibleTimelineEndFrames = Math.max(timelineEndFrames, Number(timeline?.playheadFrame) || 0);
  const rulerStepSeconds = [1, 2, 5, 10, 15, 30, 60, 120].find((seconds) => (
    seconds * frameRate * pixelPerFrame >= 92
  )) || 120;
  const rulerStepFrames = Math.max(1, Math.round(rulerStepSeconds * frameRate));
  const rulerMinorDivisions = rulerStepSeconds >= 60 ? 12 : rulerStepSeconds >= 15 ? 8 : 6;
  const timelineContentFrames = Math.max(
    frameRate * 60 * 60,
    visibleTimelineEndFrames + frameRate * 60 * 10,
  );
  const timelineContentWidth = Math.max(2000, Math.ceil(timelineContentFrames * pixelPerFrame));
  const rulerTicks = Math.min(1000, Math.ceil(timelineContentFrames / rulerStepFrames) + 1);
  const zoomPercent = Math.round(Math.max(0, Math.min(100, ((zoom - 0.05) / 3.95) * 100)));
  const visibleStartFrame = Math.max(0, Math.floor((timelineViewport.left - timelineViewport.width) / pixelPerFrame));
  const visibleEndFrame = Math.ceil((timelineViewport.left + timelineViewport.width * 2) / pixelPerFrame);
  const trackOffsets = useMemo(() => {
    let cursor = 0;
    return renderTracks.map((track) => {
      const offset = cursor;
      cursor += track.height || 48;
      return { trackId: track.id, top: offset, bottom: cursor };
    });
  }, [renderTracks]);

  const clipMatchesTrack = (clip, track) => {
    const asset = mediaAssetMap.get(clip?.assetId) || null;
    const clipType = String(clip?.type || '').toLowerCase();
    const assetKind = String(asset?.kind || asset?.type || '').toLowerCase();
    const isAudioClip = clipType === 'audio' || assetKind === 'audio';
    return track.type === 'audio' ? isAudioClip : !isAudioClip;
  };

  const pointerFrameFromClientX = (clientX) => {
    const bounds = timelineCanvasRef.current?.getBoundingClientRect()
      || scrollRef.current?.getBoundingClientRect();
    const x = clientX - (bounds?.left || 0) + (scrollRef.current?.scrollLeft || 0);
    return Math.max(0, Math.round(x / pixelPerFrame));
  };

  const pointerFrameFromEvent = (event) => pointerFrameFromClientX(event.clientX);

  const pointerOffsetYFromClientY = (clientY) => (
    clientY - (timelineCanvasRef.current?.getBoundingClientRect()?.top || 0)
      + (scrollRef.current?.scrollTop || 0)
      - RULER_HEIGHT
  );

  const updateZoomAnchorFromPointer = (event) => {
    const viewport = scrollRef.current;
    if (!viewport) return;
    const bounds = viewport.getBoundingClientRect();
    const localX = event.clientX - bounds.left - TRACK_HEADER_WIDTH;
    if (localX < 0) return;
    pointerAnchorRef.current = {
      frame: Math.max(0, (viewport.scrollLeft + localX) / pixelPerFrame),
      localX: Math.max(0, Math.min(localX, viewport.clientWidth - TRACK_HEADER_WIDTH)),
      active: true,
    };
  };

  const previewPlayheadFromPointer = (event) => {
    if (!onHoverPlayhead) return;
    if (event.buttons && event.buttons !== 0) return;
    if (event.pointerType && event.pointerType !== 'mouse') return;
    if (!hoverScrubEnabled) return;
    if (dragState) return;
    const viewport = scrollRef.current;
    if (!viewport) return;
    const bounds = viewport.getBoundingClientRect();
    const localX = event.clientX - bounds.left - TRACK_HEADER_WIDTH + (viewport.scrollLeft || 0);
    if (localX < 0) return;
    const frame = Math.max(0, Math.round(localX / pixelPerFrame));
    onHoverPlayhead(frame);
  };

  const resolveZoomAnchor = () => {
    const viewport = scrollRef.current;
    if (!viewport) return { frame: 0, localX: 0 };
    if (pointerAnchorRef.current.active) {
      return pointerAnchorRef.current;
    }
    const localX = Math.max(0, (viewport.clientWidth - TRACK_HEADER_WIDTH) / 2);
    return {
      frame: Math.max(0, (viewport.scrollLeft + localX) / pixelPerFrame),
      localX,
    };
  };

  const snapTimelineFrame = (frame) => {
    if (!timelineSnapping) return frame;
    const points = [
      0,
      ...(timeline?.markers || []).map((marker) => marker.frame),
      ...tracks.flatMap((track) => track.clips.flatMap((clip) => [clip.startFrame, clip.startFrame + clip.durationFrames])),
    ];
    const nearest = points.reduce((best, point) => (
      Math.abs(point - frame) < Math.abs(best - frame) ? point : best
    ), points[0] ?? frame);
    const thresholdFrames = Math.min(3, Math.max(1, Math.round(6 / Math.max(pixelPerFrame, 1))));
    return Math.abs(nearest - frame) <= thresholdFrames ? nearest : frame;
  };

  const zoomAroundFrame = (targetFrame, nextZoom, anchorLocalX = null) => {
    const viewport = scrollRef.current;
    onSetTimelineZoom?.(nextZoom);
    if (!viewport) return;
    const anchor = anchorLocalX ?? Math.max(0, (viewport.clientWidth - TRACK_HEADER_WIDTH) / 2);
    window.requestAnimationFrame(() => {
      viewport.scrollLeft = Math.max(0, targetFrame * (0.92 * nextZoom) - anchor);
      updateTimelineViewport();
    });
  };

  const setZoomPercent = (nextPercent) => {
    const normalized = Math.max(0, Math.min(100, Number(nextPercent) || 0));
    const anchor = resolveZoomAnchor();
    zoomAroundFrame(anchor.frame, 0.05 + (normalized / 100) * 3.95, anchor.localX);
  };

  const updateTimelineViewport = () => {
    const viewport = scrollRef.current;
    if (!viewport) return;
    const next = {
      left: Math.max(0, Number(viewport.scrollLeft) || 0),
      width: Math.max(320, Number(viewport.clientWidth) || 1800),
    };
    setTimelineViewport((current) => {
      if (Math.abs(current.left - next.left) < 32 && Math.abs(current.width - next.width) < 8) return current;
      return next;
    });
  };

  const shouldRenderClip = (clip) => {
    if (!clip) return false;
    if (selectedClipId === clip.id || selectedClipIds.includes(clip.id) || dragState?.clipId === clip.id) return true;
    const startFrame = Number(clip.startFrame) || 0;
    const endFrame = startFrame + Math.max(1, Number(clip.durationFrames) || 1);
    return endFrame >= visibleStartFrame && startFrame <= visibleEndFrame;
  };

  const formatRulerTime = (frame) => {
    const safeFrame = Math.max(0, Math.round(frame));
    const totalSeconds = Math.floor(safeFrame / frameRate);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    const frames = Math.floor(safeFrame % frameRate);
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}:${String(frames).padStart(2, '0')}`;
  };

  const trackSelectIdsFromFrame = (track, frame, direction = 'forward') => {
    const clips = Array.isArray(track?.clips) ? track.clips : [];
    return clips
      .filter((clip) => direction === 'backward'
        ? clip.startFrame < frame || (clip.startFrame <= frame && clip.startFrame + clip.durationFrames >= frame)
        : clip.startFrame + clip.durationFrames > frame)
      .map((clip) => clip.id);
  };

  const trackIdFromOffsetY = (offsetY) => {
    for (const trackOffset of trackOffsets) {
      if (offsetY >= trackOffset.top && offsetY <= trackOffset.bottom) return trackOffset.trackId;
    }
    return null;
  };

  const preferredTrackIdFromOffsetY = (trackType = 'video', offsetY = null) => {
    const prefix = trackType === 'audio' ? 'A' : 'V';
    const sameTypeTracks = renderTracks.filter((track) => track.type === trackType);
    if (!sameTypeTracks.length) return `${prefix}1`;
    const sameTypeOffsets = sameTypeTracks
      .map((track) => ({
        track,
        offset: trackOffsets.find((item) => item.trackId === track.id) || null,
      }))
      .filter((item) => item.offset);
    if (!sameTypeOffsets.length || !Number.isFinite(Number(offsetY))) {
      return sameTypeTracks[0]?.id || `${prefix}1`;
    }
    const hovered = sameTypeOffsets.find(({ offset }) => offsetY >= offset.top && offsetY <= offset.bottom);
    if (hovered?.track?.id) return hovered.track.id;

    const firstTop = sameTypeOffsets[0]?.offset?.top ?? 0;
    const lastBottom = sameTypeOffsets[sameTypeOffsets.length - 1]?.offset?.bottom ?? firstTop;
    if (offsetY <= firstTop) return `${prefix}1`;
    if (offsetY >= lastBottom) {
      const extraTracks = Math.max(1, Math.floor((offsetY - lastBottom) / MIN_TRACK_HEIGHT) + 1);
      return `${prefix}${sameTypeTracks.length + extraTracks}`;
    }

    const closest = sameTypeOffsets.reduce((best, current) => {
      const currentMid = (current.offset.top + current.offset.bottom) / 2;
      if (!best) return current;
      const bestMid = (best.offset.top + best.offset.bottom) / 2;
      return Math.abs(offsetY - currentMid) < Math.abs(offsetY - bestMid) ? current : best;
    }, null);
    return closest?.track?.id || sameTypeTracks[0]?.id || `${prefix}1`;
  };

  const trackTypeForPayload = (mediaKind = 'video', avMode = 'video+audio') => {
    const prefersAudioTrack = mediaKind === 'audio'
      || ['audio-only', 'left-audio', 'right-audio', 'mono-mix', 'separate-audio'].includes(avMode);
    return prefersAudioTrack ? 'audio' : 'video';
  };

  const nextLocalTrackId = (trackType = 'video') => {
    const prefix = trackType === 'audio' ? 'A' : 'V';
    const maxNumber = tracks
      .filter((track) => track.type === trackType)
      .reduce((max, track) => Math.max(max, Number(String(track.id || '').match(/\d+/)?.[0] || 0)), 0);
    return `${prefix}${maxNumber + 1}`;
  };

  const trackHasOverlap = (track, startFrame, durationFrames) => {
    const endFrame = startFrame + Math.max(1, durationFrames);
    return (track?.clips || []).some((clip) => (
      (Number(clip.startFrame) || 0) < endFrame
      && ((Number(clip.startFrame) || 0) + Math.max(1, Number(clip.durationFrames) || 1)) > startFrame
    ));
  };

  const resolveDropTarget = (payload = {}, frame = 0, offsetY = null) => {
    const mediaKind = payload?.kind || 'video';
    const trackType = trackTypeForPayload(mediaKind, payload?.avMode || 'video+audio');
    const asset = mediaAssetMap.get(payload?.assetId) || null;
    const durationFrames = Math.max(1, Math.round(Number(payload?.durationFrames || asset?.durationFrames) || frameRate * 8));
    const preferredTrackId = preferredTrackIdFromOffsetY(trackType, offsetY);
    const preferredTrack = tracks.find((track) => track.id === preferredTrackId && track.type === trackType) || null;
    if (!preferredTrack) {
      return {
        trackId: preferredTrackId,
        trackType,
        durationFrames,
        isNewTrack: true,
      };
    }
    const sameTypeTracks = tracks.filter((track) => track.type === trackType);
    const preferredIndex = sameTypeTracks.findIndex((track) => track.id === preferredTrack.id);
    const candidates = [
      preferredTrack,
      ...sameTypeTracks.slice(preferredIndex + 1),
      ...sameTypeTracks.slice(0, preferredIndex),
    ];
    const preferredTrackOpen = !preferredTrack.locked && !trackHasOverlap(preferredTrack, frame, durationFrames);
    const openTrack = preferredTrackOpen
      ? preferredTrack
      : candidates.find((track) => track.id !== preferredTrack.id && !track.locked && !trackHasOverlap(track, frame, durationFrames));
    return {
      trackId: openTrack?.id || nextLocalTrackId(trackType),
      trackType,
      durationFrames,
      isNewTrack: !openTrack,
    };
  };

  useEffect(() => {
    if (!timelineMenuOpen) return undefined;
    const dismiss = (event) => {
      if (timelineMenuRef.current?.contains(event.target)) return;
      setTimelineMenuOpen(false);
    };
    window.addEventListener('pointerdown', dismiss);
    window.addEventListener('blur', dismiss);
    return () => {
      window.removeEventListener('pointerdown', dismiss);
      window.removeEventListener('blur', dismiss);
    };
  }, [timelineMenuOpen]);

  useEffect(() => {
    setTimelineMenuOpen(false);
  }, [activeTimelineId]);

  const collectClipsInMarquee = (selectionBox) => {
    if (!selectionBox) return [];
    const selectionLeft = Math.min(selectionBox.startX, selectionBox.endX);
    const selectionRight = Math.max(selectionBox.startX, selectionBox.endX);
    const selectionTop = Math.min(selectionBox.startY, selectionBox.endY);
    const selectionBottom = Math.max(selectionBox.startY, selectionBox.endY);
    return tracks.flatMap((track) => {
      const trackOffset = trackOffsets.find((item) => item.trackId === track.id);
      if (!trackOffset) return [];
      const clipMetrics = getTrackClipMetrics(track.height);
      return track.clips
        .filter((clip) => {
          const clipLeft = clip.startFrame * pixelPerFrame;
          const clipRight = clipLeft + Math.max(minimumClipPixelWidth, clip.durationFrames * pixelPerFrame);
          const clipTop = trackOffset.top + clipMetrics.top;
          const clipBottom = clipTop + clipMetrics.height;
          const intersectsHorizontally = clipRight >= selectionLeft && clipLeft <= selectionRight;
          const intersectsVertically = clipBottom >= selectionTop && clipTop <= selectionBottom;
          return intersectsHorizontally && intersectsVertically;
        })
        .map((clip) => clip.id);
    });
  };

  const clearContextWheelTimers = () => {
    if (holdTimerRef.current) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    if (aiHoverTimerRef.current) {
      window.clearTimeout(aiHoverTimerRef.current);
      aiHoverTimerRef.current = null;
    }
  };

  const clearAiProcessTimer = () => {
    if (aiProcessTimerRef.current) {
      window.clearInterval(aiProcessTimerRef.current);
      aiProcessTimerRef.current = null;
    }
  };

  const resolveContextWheelHover = (clientX, clientY, wheelState) => {
    if (!wheelState) return null;
    const dx = clientX - wheelState.x;
    const dy = clientY - wheelState.y;
    const distance = Math.sqrt((dx ** 2) + (dy ** 2));
    if (distance <= CONTEXT_WHEEL_CORE_RADIUS) return 'ai-core';
    const items = wheelState.layer === 'ai' ? CONTEXT_WHEEL_AI_ACTIONS : CONTEXT_WHEEL_TOOLS;
    const targetRadius = wheelState.layer === 'ai' ? CONTEXT_WHEEL_AI_RADIUS : CONTEXT_WHEEL_TOOL_RADIUS;
    if (distance < CONTEXT_WHEEL_CORE_RADIUS + 8 || distance > targetRadius + 32) return null;
    const angle = normalizeAngle((Math.atan2(dy, dx) * 180) / Math.PI + 90);
    let bestItem = null;
    let bestDelta = Number.POSITIVE_INFINITY;
    items.forEach((item) => {
      const delta = Math.abs(normalizeAngle(angle - item.angle));
      if (delta < bestDelta) {
        bestDelta = delta;
        bestItem = item.id;
      }
    });
    return bestDelta <= 22 ? bestItem : null;
  };

  const openAiConfiguration = (actionId, wheelState) => {
    const action = CONTEXT_WHEEL_AI_ACTIONS.find((item) => item.id === actionId);
    if (!action || !wheelState?.clip) return;
    const isAudioClip = wheelState.track?.type === 'audio' || wheelState.clip?.type === 'audio';
    if (action.audioOnly && !isAudioClip) {
      setAiQueueNotice('Voice Cleanup works only on audio clips');
      setContextWheel(null);
      return;
    }
    const module = AI_TECHNICIAN_MODULES[actionId] || AI_TECHNICIAN_MODULES['generative-edit'];
    clearAiProcessTimer();
    setContextWheel(null);
    setAiConfigState({
      actionId,
      actionLabel: module.title || action.label,
      actionSummary: action.summary,
      module,
      clip: wheelState.clip,
      track: wheelState.track,
      frame: wheelState.frame,
      applyTo: 'selected-range',
      startFrame: wheelState.clip.startFrame,
      endFrame: wheelState.clip.startFrame + wheelState.clip.durationFrames,
      prompt: '',
      engine: null,
      backgroundMode: 'transparent',
      backgroundColor: '#16a34a',
      backgroundSourcePath: '',
      segmentationModel: 'RMBG',
      quality: 'balanced',
      feather: 0.18,
      phase: 'Ready',
      progress: 0,
      isProcessing: false,
      isRecording: false,
      voiceWaveform: [18, 32, 22, 44, 28, 52, 36, 24, 40, 30, 46, 20],
    });
  };

  const openContextWheelForClip = (event, clip, track) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    const offsetX = event.clientX - bounds.left;
    const frame = snapTimelineFrame(clip.startFrame + Math.max(0, Math.round(offsetX / pixelPerFrame)));
    clearContextWheelTimers();
    setPendingWheelHold(null);
    setContextWheel({
      x: event.clientX,
      y: event.clientY,
      clip: { ...clip, trackId: track.id },
      track,
      frame,
      layer: 'tools',
      hoverId: null,
      held: false,
    });
  };

  const submitAiTechnicianTask = async () => {
    if (!aiConfigState?.engine || aiConfigState.isProcessing) return;
    if (aiConfigState.actionId !== 'background-replace') {
      setAiQueueNotice(`${aiConfigState.actionLabel} is not connected to a production AI task yet`);
      return;
    }
    setAiConfigState((current) => current ? {
      ...current,
      isProcessing: true,
      phase: 'Submitting',
      progress: 0,
    } : current);
    try {
      const route = aiConfigState.engine === 'rCloud' ? 'cloud' : 'local';
      await onAIAction?.('backgroundReplace', {
        clip: aiConfigState.clip,
        track: aiConfigState.track,
        frame: aiConfigState.frame,
        options: {
          applyTo: aiConfigState.applyTo,
          startFrame: aiConfigState.startFrame,
          endFrame: aiConfigState.endFrame,
          prompt: aiConfigState.prompt,
          preferredRoute: route,
          backgroundMode: aiConfigState.backgroundMode,
          backgroundColor: aiConfigState.backgroundColor,
          backgroundSourcePath: aiConfigState.backgroundSourcePath,
          segmentationModel: aiConfigState.segmentationModel,
          quality: aiConfigState.quality,
          feather: aiConfigState.feather,
        },
      });
      setAiConfigState((current) => current ? {
        ...current,
        isProcessing: false,
        phase: 'Submitted',
      } : current);
      setAiQueueNotice('Background Replace sent to RealDepth pipeline');
    } catch (error) {
      setAiConfigState((current) => current ? {
        ...current,
        isProcessing: false,
        phase: 'Failed',
      } : current);
      setAiQueueNotice(error?.message || 'Background Replace task failed');
    }
  };

  const executeContextWheelTool = (toolId, wheelState) => {
    const tool = CONTEXT_WHEEL_TOOLS.find((item) => item.id === toolId);
    if (!tool || !wheelState?.clip) {
      setContextWheel(null);
      return;
    }
    if (tool.type === 'tool') {
      onSelectTool?.(tool.toolName);
      setContextWheel(null);
      return;
    }
    if (tool.operation === 'splitAt') {
      onOperation?.('splitAt', {
        clipId: wheelState.clip.id,
        frame: wheelState.frame,
      });
      setContextWheel(null);
      return;
    }
    onOperation?.(tool.operation, {
      clip: wheelState.clip,
      frame: wheelState.frame,
      trackId: wheelState.track?.id || null,
    });
    setContextWheel(null);
  };

  const beginSelectionMoveDrag = (holdState) => {
    if (!holdState) return;
    setPendingWheelHold(null);
    setDragState({
      clipId: holdState.clip.id,
      trackId: holdState.track.id,
      trackType: holdState.track.type,
      trackHeight: holdState.track.height || 48,
      startX: holdState.clientX,
      startY: holdState.clientY,
      deltaFrames: 0,
      deltaY: 0,
      mode: 'move',
      duplicate: holdState.duplicate,
      constrainMovement: holdState.constrainMovement,
      groupClipIds: holdState.groupClipIds,
    });
  };

  useEffect(() => {
    if (!dragState) return undefined;

    const onPointerMove = (event) => {
      if (dragState.mode === 'hand-pan' && scrollRef.current) {
        const viewport = scrollRef.current;
        viewport.scrollLeft = Math.max(0, dragState.initialScrollLeft - (event.clientX - dragState.startX));
        viewport.scrollTop = Math.max(0, dragState.initialScrollTop - (event.clientY - dragState.startY));
        return;
      }
      if (dragState.mode === 'marquee') {
        const bounds = dragState.bounds;
        const scrollLeft = scrollRef.current?.scrollLeft || 0;
        const scrollTop = scrollRef.current?.scrollTop || 0;
        const nextX = Math.max(0, event.clientX - bounds.left + scrollLeft);
        const nextY = Math.max(0, event.clientY - bounds.top + scrollTop - RULER_HEIGHT);
        setMarqueeBox({
          startX: dragState.startLocalX,
          startY: dragState.startLocalY,
          endX: nextX,
          endY: nextY,
        });
        return;
      }
      if (dragState.mode === 'range') {
        const bounds = dragState.bounds;
        const scrollLeft = scrollRef.current?.scrollLeft || 0;
        const frame = Math.max(0, Math.round((event.clientX - bounds.left + scrollLeft) / pixelPerFrame));
        const nextStart = Math.min(dragState.startFrame, frame);
        const nextEnd = Math.max(dragState.startFrame, frame);
        setRangePreview({ startFrame: nextStart, endFrame: nextEnd });
        return;
      }
      if (dragState.mode === 'track-divider-resize') {
        setDragState((current) => current ? { ...current, deltaY: event.clientY - current.startY } : current);
        return;
      }
      if (dragState.mode === 'track-height-resize') {
        setDragState((current) => current ? { ...current, deltaY: event.clientY - current.startY } : current);
        return;
      }
      const deltaFrames = Math.round((event.clientX - dragState.startX) / pixelPerFrame);
      const deltaY = dragState.constrainMovement ? 0 : event.clientY - dragState.startY;
      setDragState((current) => current ? { ...current, deltaFrames, deltaY } : current);
    };

    const onPointerUp = () => {
      if (dragState.mode === 'marquee') {
        const box = marqueeBox || {
          startX: dragState.startLocalX,
          startY: dragState.startLocalY,
          endX: dragState.startLocalX,
          endY: dragState.startLocalY,
        };
        const width = Math.abs(box.endX - box.startX);
        const height = Math.abs(box.endY - box.startY);
        const clipIds = collectClipsInMarquee(box);
        if (width >= 4 || height >= 4) {
          const mergedIds = dragState.additive
            ? [...new Set([...(selectedClipIds || []), ...clipIds])]
            : clipIds;
          onSelectClipIds?.(mergedIds, mergedIds[0] || null, mergedIds.length ? `${mergedIds.length} clips marquee selected` : 'Selection cleared');
        } else if (!dragState.additive) {
          onSelectClip?.(null);
          onSetPlayhead?.(dragState.startFrame);
        }
        setMarqueeBox(null);
      }
      if (dragState.mode === 'range' && rangePreview) {
        onSetTimelineRange?.(rangePreview.startFrame, rangePreview.endFrame);
        setRangePreview(null);
      }
      if (dragState.mode === 'move' && (dragState.deltaFrames || dragState.deltaY)) {
        const sameTypeTracks = tracks.filter((track) => track.type === dragState.trackType);
        const sourceTypeIndex = sameTypeTracks.findIndex((track) => track.id === dragState.trackId);
        const trackStep = dragState.constrainMovement ? 0 : Math.round((dragState.deltaY || 0) / Math.max(1, dragState.trackHeight || 48));
        const rawTargetTypeIndex = sourceTypeIndex + trackStep;
        const targetTypeIndex = Math.max(0, Math.min(sameTypeTracks.length - 1, rawTargetTypeIndex));
        const targetTrackId = rawTargetTypeIndex < 0 || rawTargetTypeIndex >= sameTypeTracks.length
          ? nextLocalTrackId(dragState.trackType)
          : (sameTypeTracks[targetTypeIndex]?.id || dragState.trackId);
        if (dragState.groupClipIds?.length > 1 && !dragState.duplicate) {
          onOperation?.('moveSelection', {
            clipIds: dragState.groupClipIds,
            primaryClipId: dragState.clipId,
            deltaFrames: dragState.deltaFrames || 0,
            targetTrackId,
          });
        } else if (dragState.duplicate) {
          onOperation?.('duplicateTo', {
            clipId: dragState.clipId,
            deltaFrames: dragState.deltaFrames || 0,
            targetTrackId,
          });
        } else {
          onMoveClip?.(dragState.clipId, dragState.deltaFrames || 0, targetTrackId);
        }
      }
      if ((dragState.mode === 'trim-start' || dragState.mode === 'trim-end') && dragState.deltaFrames) {
        onTrimClip?.(
          dragState.clipId,
          dragState.mode === 'trim-start' ? 'start' : 'end',
          dragState.deltaFrames,
          selectedTool === 'Ripple Tool',
        );
      }
      if (dragState.mode === 'roll' && dragState.deltaFrames) {
        onOperation?.('roll', { clipId: dragState.clipId, deltaFrames: dragState.deltaFrames });
      }
      if (dragState.mode === 'slip' && dragState.deltaFrames) {
        onOperation?.('slip', { clipId: dragState.clipId, deltaFrames: dragState.deltaFrames });
      }
      if (dragState.mode === 'slide' && dragState.deltaFrames) {
        onOperation?.('slide', { clipId: dragState.clipId, deltaFrames: dragState.deltaFrames });
      }
      if (dragState.mode === 'rate-stretch' && dragState.deltaFrames) {
        onOperation?.('rateStretch', { clipId: dragState.clipId, deltaFrames: dragState.deltaFrames });
      }
      if (dragState.mode === 'track-reorder') {
        const sameTypeTracks = tracks.filter((track) => track.type === dragState.trackType);
        const sourceIndex = sameTypeTracks.findIndex((track) => track.id === dragState.trackId);
        const trackStep = Math.round((dragState.deltaY || 0) / Math.max(1, dragState.trackHeight || 48));
        const targetIndex = Math.max(0, Math.min(sameTypeTracks.length - 1, sourceIndex + trackStep));
        const targetTrackId = sameTypeTracks[targetIndex]?.id || dragState.trackId;
        if (targetTrackId !== dragState.trackId) {
          onTrackAction?.('reorderTrack', { trackId: dragState.trackId, targetTrackId });
        }
      }
      if (dragState.mode === 'track-divider-resize') {
        const upperTrack = tracks.find((track) => track.id === dragState.upperTrackId);
        const lowerTrack = tracks.find((track) => track.id === dragState.lowerTrackId);
        if (upperTrack && lowerTrack) {
          const rawDelta = Number(dragState.deltaY) || 0;
          const upperStartHeight = Math.max(MIN_TRACK_HEIGHT, Number(dragState.upperStartHeight) || upperTrack.height || MIN_TRACK_HEIGHT);
          const lowerStartHeight = Math.max(MIN_TRACK_HEIGHT, Number(dragState.lowerStartHeight) || lowerTrack.height || MIN_TRACK_HEIGHT);
          const maxGrowUpper = Math.max(0, lowerStartHeight - MIN_TRACK_HEIGHT);
          const maxShrinkUpper = Math.max(0, upperStartHeight - MIN_TRACK_HEIGHT);
          const delta = Math.max(-maxShrinkUpper, Math.min(maxGrowUpper, rawDelta));
          onTrackAction?.('resizeTrackPair', {
            upperTrackId: upperTrack.id,
            lowerTrackId: lowerTrack.id,
            upperHeight: upperStartHeight + delta,
            lowerHeight: lowerStartHeight - delta,
          });
        }
      }
      if (dragState.mode === 'track-height-resize') {
        const track = tracks.find((item) => item.id === dragState.trackId);
        if (track) {
          const startHeight = Math.max(MIN_TRACK_HEIGHT, Number(dragState.startHeight) || track.height || MIN_TRACK_HEIGHT);
          onTrackAction?.('setTrackHeight', {
            trackId: track.id,
            height: startHeight + (Number(dragState.deltaY) || 0),
          });
        }
      }
      setDragState(null);
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [collectClipsInMarquee, dragState, marqueeBox, onMoveClip, onOperation, onSelectClip, onSelectClipIds, onSetPlayhead, onSetTimelineRange, onTrackAction, onTrimClip, pixelPerFrame, rangePreview, selectedClipIds, selectedTool, tracks]);

  useEffect(() => {
    if (!pendingWheelHold && !(contextWheel && contextWheel.held)) return undefined;

    const onPointerMove = (event) => {
      if (contextWheel?.held) {
        const hoverId = resolveContextWheelHover(event.clientX, event.clientY, contextWheel);
        setContextWheel((current) => (current && current.held ? { ...current, hoverId } : current));
        if (contextWheel.layer === 'tools' && hoverId === 'ai-core') {
          if (!aiHoverTimerRef.current) {
            aiHoverTimerRef.current = window.setTimeout(() => {
              setContextWheel((current) => (current ? { ...current, layer: 'ai', hoverId: null, held: true } : current));
              aiHoverTimerRef.current = null;
            }, CONTEXT_WHEEL_AI_HOVER_MS);
          }
        } else if (aiHoverTimerRef.current) {
          window.clearTimeout(aiHoverTimerRef.current);
          aiHoverTimerRef.current = null;
        }
        return;
      }

      if (!pendingWheelHold) return;
      const dx = event.clientX - pendingWheelHold.clientX;
      const dy = event.clientY - pendingWheelHold.clientY;
      if (Math.hypot(dx, dy) >= CONTEXT_WHEEL_MOVE_THRESHOLD) {
        clearContextWheelTimers();
        beginSelectionMoveDrag(pendingWheelHold);
      }
    };

    const onPointerUp = (event) => {
      if (contextWheel?.held) {
        const hoverId = resolveContextWheelHover(event.clientX, event.clientY, contextWheel);
        clearContextWheelTimers();
        if (contextWheel.layer === 'tools') {
          if (hoverId === 'ai-core') {
            setContextWheel((current) => (current ? { ...current, layer: 'ai', held: false, hoverId: null } : current));
            return;
          }
          if (hoverId) {
            executeContextWheelTool(hoverId, contextWheel);
            return;
          }
          setContextWheel(null);
          return;
        }
        if (hoverId && hoverId !== 'ai-core') {
          openAiConfiguration(hoverId, contextWheel);
          return;
        }
        setContextWheel(null);
        return;
      }

      if (pendingWheelHold) {
        clearContextWheelTimers();
        setPendingWheelHold(null);
      }
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [contextWheel, pendingWheelHold, onOperation, onSelectTool]);

  useEffect(() => () => {
    clearContextWheelTimers();
    clearAiProcessTimer();
  }, []);

  useEffect(() => {
    if (!aiQueueNotice) return undefined;
    const timeout = window.setTimeout(() => setAiQueueNotice(null), 2600);
    return () => window.clearTimeout(timeout);
  }, [aiQueueNotice]);

  useEffect(() => {
    updateTimelineViewport();
    window.addEventListener('resize', updateTimelineViewport);
    return () => window.removeEventListener('resize', updateTimelineViewport);
  }, [pixelPerFrame, timelineContentWidth]);

  useEffect(() => {
    if (!contextMenu) return undefined;
    const close = () => setContextMenu(null);
    window.addEventListener('pointerdown', close);
    window.addEventListener('blur', close);
    return () => {
      window.removeEventListener('pointerdown', close);
      window.removeEventListener('blur', close);
    };
  }, [contextMenu]);

  useEffect(() => {
    if (!timelineTabMenu) return undefined;
    const close = () => setTimelineTabMenu(null);
    window.addEventListener('pointerdown', close);
    window.addEventListener('blur', close);
    return () => {
      window.removeEventListener('pointerdown', close);
      window.removeEventListener('blur', close);
    };
  }, [timelineTabMenu]);

  const handleClipPointerDown = (event, clip, track) => {
    event.stopPropagation();
    const clipBounds = event.currentTarget.getBoundingClientRect();
    const offsetX = event.clientX - clipBounds.left;
    const clickedFrameOffset = Math.max(0, Math.round(offsetX / pixelPerFrame));
    const timelineFrame = snapTimelineFrame(clip.startFrame + clickedFrameOffset);

    if (selectedTool === 'Pen Tool') {
      if (track.locked) return;
      onSelectClip?.({ ...clip, trackId: track.id });
      const nextLane = track.type === 'audio'
        ? (event.altKey ? (audioAutomationLane === 'volume' ? 'pan' : 'volume') : audioAutomationLane)
        : 'opacity';
      onToggleClipKeyframe?.(clip.id, timelineFrame, nextLane);
      return;
    }

    if (selectedTool === 'Range Tool') {
      setRangePreview({ startFrame: timelineFrame, endFrame: timelineFrame });
      setDragState({
        mode: 'range',
        startX: event.clientX,
        startY: event.clientY,
        startFrame: timelineFrame,
        bounds: event.currentTarget.closest('[data-timeline-canvas]')?.getBoundingClientRect() || event.currentTarget.getBoundingClientRect(),
      });
      return;
    }

    if (selectedTool === 'Track Select Tool') {
      const direction = event.altKey ? 'backward' : 'forward';
      const clipIds = trackSelectIdsFromFrame(track, clip.startFrame, direction);
      onSelectClipIds?.(clipIds, clip.id, `${track.name} ${direction === 'backward' ? 'backward' : 'forward'} track selection`);
      return;
    }

    if (selectedTool === 'Hand Tool') {
      handleTimelineViewportPointerDown(event);
      return;
    }

    if (selectedTool === 'Zoom Tool') {
      const nextZoom = event.altKey ? Math.max(0.05, zoom - 0.25) : Math.min(4, zoom + 0.25);
      zoomAroundFrame(timelineFrame, nextZoom);
      return;
    }

    if (selectedTool === 'Selection Tool' && event.button === 0) {
      onSetPlayhead?.(timelineFrame);
    }

    onSelectClip?.(
      { ...clip, trackId: track.id },
      { multi: event.metaKey || event.ctrlKey, range: event.shiftKey },
    );

    if (track.locked) return;
    const trimHitZone = Math.max(10, Math.min(22, clipBounds.width * 0.18));
    const nearLeftEdge = offsetX <= trimHitZone;
    const nearRightEdge = clipBounds.width - offsetX <= trimHitZone;

    if (selectedTool === 'Blade Tool') {
      onOperation?.('splitAt', { clipId: clip.id, frame: timelineFrame });
      return;
    }

    if (
      selectedTool === 'Trim Tool'
      || selectedTool === 'Ripple Tool'
      || (selectedTool === 'Selection Tool' && (nearLeftEdge || nearRightEdge))
    ) {
      if (nearLeftEdge || nearRightEdge) {
        setDragState({
          clipId: clip.id,
          trackId: track.id,
          trackType: track.type,
          trackHeight: track.height || 48,
          startX: event.clientX,
          startY: event.clientY,
          deltaFrames: 0,
          deltaY: 0,
          mode: nearLeftEdge ? 'trim-start' : 'trim-end',
        });
        return;
      }
      if (selectedTool === 'Trim Tool' || selectedTool === 'Ripple Tool') return;
    }

    if (selectedTool === 'Roll Tool' || selectedTool === 'Roll Edit Tool') {
      if (nearLeftEdge || nearRightEdge) {
        setDragState({
          clipId: clip.id,
          trackId: track.id,
          trackType: track.type,
          trackHeight: track.height || 48,
          startX: event.clientX,
          startY: event.clientY,
          deltaFrames: 0,
          deltaY: 0,
          mode: 'roll',
        });
      }
      return;
    }

    if (selectedTool === 'Rate Stretch Tool') {
      if (nearRightEdge || nearLeftEdge) {
        setDragState({
          clipId: clip.id,
          trackId: track.id,
          trackType: track.type,
          trackHeight: track.height || 48,
          startX: event.clientX,
          startY: event.clientY,
          deltaFrames: 0,
          deltaY: 0,
          mode: 'rate-stretch',
        });
      }
      return;
    }

    if (selectedTool === 'Slip Tool') {
      setDragState({
        clipId: clip.id,
        trackId: track.id,
        trackType: track.type,
        trackHeight: track.height || 48,
        startX: event.clientX,
        startY: event.clientY,
        deltaFrames: 0,
        deltaY: 0,
        mode: 'slip',
      });
      return;
    }

    if (selectedTool === 'Slide Tool') {
      setDragState({
        clipId: clip.id,
        trackId: track.id,
        trackType: track.type,
        trackHeight: track.height || 48,
        startX: event.clientX,
        startY: event.clientY,
        deltaFrames: 0,
        deltaY: 0,
        mode: 'slide',
      });
      return;
    }

    if (selectedTool === 'Selection Tool') {
      const groupedClipIds = selectedClipIds.includes(clip.id)
        ? (selectedClipIds.length ? selectedClipIds : [clip.id])
        : [clip.id];
      setDragState({
        clipId: clip.id,
        trackId: track.id,
        trackType: track.type,
        trackHeight: track.height || 48,
        startX: event.clientX,
        startY: event.clientY,
        deltaFrames: 0,
        deltaY: 0,
        mode: 'move',
        duplicate: event.altKey,
        constrainMovement: event.shiftKey,
        groupClipIds: groupedClipIds,
      });
    }
  };

  const handleTimelineViewportPointerDown = (event) => {
    if (selectedTool !== 'Hand Tool') return;
    if (event.button !== 0) return;
    event.preventDefault();
    const viewport = scrollRef.current;
    if (!viewport) return;
    setDragState({
      mode: 'hand-pan',
      startX: event.clientX,
      startY: event.clientY,
      initialScrollLeft: viewport.scrollLeft,
      initialScrollTop: viewport.scrollTop,
    });
  };

  const handleTimelineViewportWheel = (event) => {
    if (!(event.metaKey || event.ctrlKey)) return;
    event.preventDefault();
    updateZoomAnchorFromPointer(event);
    const anchor = resolveZoomAnchor();
    const nextZoom = Math.max(0.05, Math.min(4, zoom + (event.deltaY < 0 ? 0.12 : -0.12)));
    zoomAroundFrame(anchor.frame, nextZoom, anchor.localX);
  };

  const handleRulerClick = (event) => {
    const frame = snapTimelineFrame(pointerFrameFromEvent(event));
    onCanvasFrameChange?.(frame);
    if (selectedTool === 'Zoom Tool') {
      const nextZoom = event.altKey ? Math.max(0.05, zoom - 0.25) : Math.min(4, zoom + 0.25);
      zoomAroundFrame(frame, nextZoom);
      return;
    }
    if (selectedTool === 'Range Tool') {
      setRangePreview({ startFrame: frame, endFrame: frame });
      setDragState({
        mode: 'range',
        startX: event.clientX,
        startY: event.clientY,
        startFrame: frame,
        bounds: event.currentTarget.closest('[data-timeline-canvas]')?.getBoundingClientRect() || event.currentTarget.getBoundingClientRect(),
      });
      return;
    }
    onSetPlayhead?.(frame);
  };

  const handleTrackLanePointerDown = (event, track) => {
    event.stopPropagation();
    const frame = snapTimelineFrame(pointerFrameFromEvent(event));
    onCanvasFrameChange?.(frame);

    if (selectedTool === 'Hand Tool') {
      handleTimelineViewportPointerDown(event);
      return;
    }

    if (selectedTool === 'Zoom Tool') {
      const nextZoom = event.altKey ? Math.max(0.05, zoom - 0.25) : Math.min(4, zoom + 0.25);
      zoomAroundFrame(frame, nextZoom);
      return;
    }

    if (selectedTool === 'Range Tool') {
      setRangePreview({ startFrame: frame, endFrame: frame });
      setDragState({
        mode: 'range',
        startX: event.clientX,
        startY: event.clientY,
        startFrame: frame,
        bounds: event.currentTarget.closest('[data-timeline-canvas]')?.getBoundingClientRect() || event.currentTarget.getBoundingClientRect(),
      });
      return;
    }

    if (selectedTool === 'Track Select Tool') {
      const direction = event.altKey ? 'backward' : 'forward';
      const clipIds = trackSelectIdsFromFrame(track, frame, direction);
      onSelectClipIds?.(clipIds, clipIds[0] || null, `${track.name} ${direction === 'backward' ? 'backward' : 'forward'} track selection`);
      return;
    }

    if (selectedTool === 'Selection Tool' && event.button === 0) {
      const canvasBounds = event.currentTarget.closest('[data-timeline-canvas]')?.getBoundingClientRect() || event.currentTarget.getBoundingClientRect();
      const scrollLeft = scrollRef.current?.scrollLeft || 0;
      const scrollTop = scrollRef.current?.scrollTop || 0;
      const localX = Math.max(0, event.clientX - canvasBounds.left + scrollLeft);
      const localY = Math.max(0, event.clientY - canvasBounds.top + scrollTop - RULER_HEIGHT);
      setMarqueeBox({
        startX: localX,
        startY: localY,
        endX: localX,
        endY: localY,
      });
      setDragState({
        mode: 'marquee',
        startX: event.clientX,
        startY: event.clientY,
        startFrame: frame,
        startLocalX: localX,
        startLocalY: localY,
        bounds: canvasBounds,
        additive: event.metaKey || event.ctrlKey || event.shiftKey,
      });
      return;
    }

    onSetPlayhead?.(frame);
  };

  const handleTrackReorderStart = (event, track) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    setDragState({
      mode: 'track-reorder',
      trackId: track.id,
      trackType: track.type,
      trackHeight: track.height || 48,
      startX: event.clientX,
      startY: event.clientY,
      deltaFrames: 0,
      deltaY: 0,
    });
  };

  const previewGeometryForClip = (clip) => {
    const isGroupedMove = dragState?.mode === 'move' && Array.isArray(dragState.groupClipIds) && dragState.groupClipIds.includes(clip.id);
    if (!dragState || (!isGroupedMove && dragState.clipId !== clip.id)) {
      return {
        left: clip.startFrame * pixelPerFrame,
        width: Math.max(minimumClipPixelWidth, clip.durationFrames * pixelPerFrame),
      };
    }

    const delta = dragState.deltaFrames || 0;
    if (dragState.mode === 'move' || dragState.mode === 'slide') {
      return {
        left: Math.max(0, clip.startFrame + delta) * pixelPerFrame,
        width: Math.max(minimumClipPixelWidth, clip.durationFrames * pixelPerFrame),
      };
    }

    if (dragState.mode === 'trim-start') {
      const nextStart = Math.max(0, clip.startFrame + delta);
      const nextDuration = Math.max(1, clip.startFrame + clip.durationFrames - nextStart);
      return {
        left: nextStart * pixelPerFrame,
        width: Math.max(minimumClipPixelWidth, nextDuration * pixelPerFrame),
      };
    }

    const nextDuration = Math.max(1, clip.durationFrames + delta);
    return {
      left: clip.startFrame * pixelPerFrame,
      width: Math.max(minimumClipPixelWidth, nextDuration * pixelPerFrame),
    };
  };

  const readDragMediaPayload = (event) => {
    const rawData = event.dataTransfer.getData('application/x-cinenox-media');
    try {
      if (rawData) return JSON.parse(rawData);
      const collectionData = event.dataTransfer.getData('application/x-cutx-media-assets');
      if (!collectionData) return null;
      const parsed = JSON.parse(collectionData);
      const assetId = Array.isArray(parsed?.assetIds) ? parsed.assetIds.find(Boolean) : parsed?.assetId;
      if (!assetId) return null;
      const asset = mediaAssetMap.get(assetId) || null;
      return {
        assetId,
        kind: asset?.kind || asset?.type || 'video',
        name: asset?.name || '',
        durationFrames: asset?.durationFrames || null,
      };
    } catch {
      return null;
    }
  };

  const updateDropPreviewFromEvent = (event) => {
    const payload = readDragMediaPayload(event);
    if (!payload?.assetId) return false;
    const frame = pointerFrameFromEvent(event);
    const offsetY = pointerOffsetYFromClientY(event.clientY);
    const target = resolveDropTarget(payload, frame, offsetY);
    setDropPreview((current) => {
      const next = { ...target, frame, assetId: payload.assetId, name: payload.name || '' };
      if (
        current
        && current.frame === next.frame
        && current.trackId === next.trackId
        && current.durationFrames === next.durationFrames
        && current.assetId === next.assetId
      ) return current;
      return next;
    });
    return true;
  };

  const handleDragEnter = (event) => {
    if (!updateDropPreviewFromEvent(event)) return;
    event.preventDefault();
  };

  const handleDragOver = (event) => {
    if (!updateDropPreviewFromEvent(event)) return;
    event.preventDefault();
    const effectAllowed = String(event.dataTransfer.effectAllowed || '').toLowerCase();
    event.dataTransfer.dropEffect = effectAllowed.includes('move') ? 'move' : 'copy';
  };

  const handleDragLeave = (event) => {
    if (event.currentTarget.contains(event.relatedTarget)) return;
    setDropPreview(null);
  };

  const handleDrop = (event) => {
    event.preventDefault();
    const payload = readDragMediaPayload(event);
    setDropPreview(null);
    const assetId = payload?.assetId;
    if (!assetId) return;
    const frame = pointerFrameFromEvent(event);
    const offsetY = pointerOffsetYFromClientY(event.clientY);
    onCanvasFrameChange?.(frame);
    const target = resolveDropTarget(payload, frame, offsetY);
    if (!target.trackId) return;
    onDropAsset?.(assetId, target.trackId, frame, { ...payload, dropTarget: target });
  };

  const openClipContextMenu = (event, clip, track) => {
    event.preventDefault();
    event.stopPropagation();
    onSelectClip?.({ ...clip, trackId: track.id });
    setContextMenu({
      type: 'clip',
      x: event.clientX,
      y: event.clientY,
      clip: { ...clip, trackId: track.id },
      asset: mediaAssetMap.get(clip.assetId) || null,
    });
  };

  const openTimelineContextMenu = (event) => {
    event.preventDefault();
    const frame = pointerFrameFromEvent(event);
    onCanvasFrameChange?.(frame);
    const canvasBounds = event.currentTarget.getBoundingClientRect();
    const offsetY = event.clientY - canvasBounds.top + (scrollRef.current?.scrollTop || 0) - RULER_HEIGHT;
    const trackId = offsetY >= 0 ? trackIdFromOffsetY(offsetY) : null;
    setContextMenu({ type: 'timeline', x: event.clientX, y: event.clientY, frame, trackId });
  };

  const runContextAction = (operation, payload = {}) => {
    setContextMenu(null);
    setTimelineTabMenu(null);
    onOperation?.(operation, payload);
  };

  const clipContextItems = contextMenu?.type === 'clip' ? [
    ['Open In Viewer', 'openInViewer'],
    ['Match Frame', 'matchFrame'],
    ['Reveal In Media Pool', 'revealInMediaPool'],
    ['Cut', 'cut'],
    ['Copy', 'copy'],
    ['Paste', 'paste'],
    ['Split at Playhead', 'split'],
    ['Duplicate', 'duplicate'],
    ['Join Through Edit', 'joinThroughEdit'],
    [contextMenu.clip?.transitions?.some((item) => item.role === 'source' || item.role === 'target') ? 'Edit Transition' : 'Add Transition', 'transition'],
    ['Replace', 'replace'],
    ['Relink', 'relink'],
    ['Freeze Frame', 'freeze'],
    ['Speed Change', 'speedChange'],
    ['Reverse Clip', 'reverse'],
    ['Detach Audio', 'detachAudio'],
    ['Attach Audio', 'attachAudio'],
    ['Merge Audio', 'mergeAudio'],
    ['Replace Audio', 'replaceAudio'],
    ['Add Clip Marker', 'marker'],
    ['Add Flag', 'flag'],
    ['Clip Color', 'clipColor'],
    ['Properties', 'properties'],
    ['Create Compound Clip', 'compound'],
    ...(contextMenu.clip?.metadata?.nestedTimelineId ? [['Flatten Compound Clip', 'flattenCompound']] : []),
    ...(contextMenu.clip?.metadata?.nestedTimelineId ? [['Open Nested Timeline', 'openNested']] : []),
    ['Reveal In Explorer', 'reveal'],
    ['Add To Favorites', 'favorite'],
    [contextMenu.clip?.enabled === false ? 'Enable Clip' : 'Disable Clip', 'toggleEnabled'],
    ['Delete', 'delete'],
    ['Ripple Delete', 'rippleDelete'],
  ] : [];

  const timelineContextItems = contextMenu?.type === 'timeline' ? [
    ['Add Video Track', 'addVideoTrack'],
    ['Add Audio Track', 'addAudioTrack'],
    ...(contextMenu.trackId ? [['Delete Track', 'deleteTrack']] : []),
    ['Timeline Settings', 'timelineSettings'],
    ['Duplicate Timeline', 'duplicateTimeline'],
    ['Render Cache', 'renderCache'],
    ['Zoom To Fit', 'zoomToFit'],
    ['Lift Range', 'lift'],
    ['Extract Range', 'extract'],
    ['Close Gap', 'closeGap'],
    ['Paste', 'paste'],
    ['Select All', 'selectAll'],
    ['Add Marker', 'marker'],
    ['Delete Empty Tracks', 'deleteEmptyTracks'],
    ...(timeline?.parentTimelineId ? [['Return To Parent Timeline', 'closeNested']] : []),
  ] : [];
  const markerContextItems = contextMenu?.type === 'marker' ? [
    ['Edit Marker', 'editMarker'],
    ['Delete Marker', 'deleteMarker'],
  ] : [];

  const contextWheelItems = contextWheel?.layer === 'ai' ? CONTEXT_WHEEL_AI_ACTIONS : CONTEXT_WHEEL_TOOLS;
  const trackDividerDrag = dragState?.mode === 'track-divider-resize' ? dragState : null;

  return (
    <div className="cutx-panel cutx-timeline-skin relative z-10 flex h-full min-h-0 w-full flex-1 shrink-0 flex-col select-none border-t border-[#1f232b] bg-[#171a20] text-[11px]">
      {/* Edit Toolbar */}
      <div className="timeline-topbar h-[44px] border-b border-[#20252e] bg-[linear-gradient(180deg,#12161c_0%,#0d1015_100%)] flex items-center justify-between px-3 shrink-0 gap-3">
        <div className="flex items-center gap-3 min-w-0 overflow-x-auto custom-scrollbar pr-1">
          <div ref={timelineMenuRef} className="relative hidden shrink-0">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                className="timeline-flat-control flex h-9 min-w-[122px] items-center justify-between gap-2 px-1 text-left text-[13px] font-medium text-[#f1f4f9]"
                title="Timeline selector"
                onClick={() => setTimelineMenuOpen((current) => !current)}
              >
                <span className="truncate">{timeline?.name || 'Timeline 1'}</span>
                <ChevronDown size={14} className={`shrink-0 text-[#9facbd] transition ${timelineMenuOpen ? 'rotate-180' : ''}`} />
              </button>
            </div>
            {timelineMenuOpen && (
              <div className="absolute left-0 top-full z-40 mt-2 min-w-[260px] overflow-hidden rounded-[14px] border border-[#26303b] bg-[#0f141b]/96 shadow-[0_18px_42px_rgba(0,0,0,0.48)] backdrop-blur-md">
                <div className="border-b border-[#1f2833] px-3 py-2 text-[9px] font-semibold uppercase tracking-[0.22em] text-[#7e8896]">
                  Timelines
                </div>
                <div className="max-h-[280px] overflow-y-auto custom-scrollbar py-1">
                  {(timelines || []).map((item) => {
                    const active = item.id === activeTimelineId;
                    return (
                      <div key={item.id} className="flex items-center gap-1 px-1.5">
                        <button
                          type="button"
                          className={`flex min-w-0 flex-1 items-center gap-2 rounded-[10px] px-2.5 py-2 text-left text-[12px] transition ${
                            active ? 'bg-[#1b2430] text-[#f4f8ff]' : 'text-[#ccd5e0] hover:bg-[#151c24] hover:text-[#f4f8ff]'
                          }`}
                          onClick={() => {
                            setTimelineMenuOpen(false);
                            onOpenTimeline?.(item.id);
                          }}
                        >
                          <span className="truncate">{item.name}</span>
                          {active ? <span className="ml-auto text-[9px] font-semibold uppercase tracking-[0.18em] text-[#79d6ff]">Active</span> : null}
                        </button>
                        {onRenameTimeline ? (
                          <button
                            type="button"
                            className="flex h-8 w-8 items-center justify-center rounded-[10px] text-[#8da0b5] transition hover:bg-[#151c24] hover:text-[#eef5ff]"
                            aria-label={`Rename ${item.name}`}
                            title="Rename timeline"
                            onClick={() => {
                              setTimelineMenuOpen(false);
                              onRenameTimeline(item.id);
                            }}
                          >
                            <Pencil size={12} />
                          </button>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
          {timeline?.parentTimelineId && (
            <button
              type="button"
              className="timeline-flat-control ml-1 h-9 px-2 text-[10px] text-[#d7e8f8]"
              style={{ '--timeline-control-bg': 'transparent', '--timeline-control-hover-bg': 'transparent', '--timeline-control-color': '#d7e8f8' }}
              onClick={() => onOperation?.('closeNested')}
            >
              Back
            </button>
          )}
          <div className="flex items-center gap-1">
            {EDITING_TOOLS.map((tool, index) => (
              <ToolbarButton
                key={tool.name + index}
                tool={tool}
                active={selectedTool === tool.name || (!selectedTool && tool.active)}
                shortcutLabel={shortcutLabel(TOOL_COMMAND_IDS[tool.name] || '')}
                onClick={() => onSelectTool?.(tool.name)}
              />
            ))}
          </div>
          <div className="mx-1 h-5 w-px bg-[#232a35]" />
          <ToolbarButton tool={{ name: 'Snapping', icon: Magnet, accent: '#5ea7ff' }} active={timelineSnapping} shortcutLabel={shortcutLabel('timeline.snap')} onClick={() => onToggleTimelineOption?.('snapping')} />
          <ToolbarButton tool={{ name: 'Linked Selection', icon: Link, accent: '#6cb8ff' }} active={linkedSelection} onClick={() => onToggleTimelineOption?.('linkedSelection')} />
          <ToolbarButton tool={{ name: 'Marker', icon: Flag, accent: '#5da0ff' }} shortcutLabel={shortcutLabel('marker.add')} onClick={() => onOperation?.('marker')} />
        </div>
      </div>

      <div className="flex h-8 shrink-0 items-center gap-2 border-b border-[#1e242d] bg-[linear-gradient(180deg,#171b22_0%,#12161c_100%)] px-3">
        <div className="hidden min-w-0 flex-1 items-center gap-2 overflow-x-auto custom-scrollbar">
          {(timelines || []).map((item) => {
            const active = item.id === activeTimelineId;
            return (
              <React.Fragment key={item.id}>
                <button
                  type="button"
                  onClick={() => onOpenTimeline?.(item.id)}
                  onDoubleClick={() => onRenameTimeline?.(item.id)}
                  onContextMenu={(event) => {
                    event.preventDefault();
                    setTimelineTabMenu({
                      x: event.clientX,
                      y: event.clientY,
                      timelineId: item.id,
                      timelineName: item.name,
                    });
                  }}
                  className={`timeline-tab shrink-0 text-[11px] font-semibold uppercase tracking-[0.12em] transition ${active ? 'is-active' : ''}`}
                  title={`${item.name}${active ? ' · Active' : ''}${onRenameTimeline ? ' · Double click to rename' : ''}`}
                >
                  <span className="min-w-0 truncate">{item.name}</span>
                  <span
                    role="button"
                    tabIndex={0}
                    className="inline-flex h-5 w-5 items-center justify-center text-[#9cacbf] hover:text-[#f2b85b]"
                    title="Timeline options"
                    onClick={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      const rect = event.currentTarget.getBoundingClientRect();
                      setTimelineTabMenu({
                        x: rect.left,
                        y: rect.bottom + 6,
                        timelineId: item.id,
                        timelineName: item.name,
                      });
                    }}
                    onKeyDown={(event) => {
                      if (event.key !== 'Enter' && event.key !== ' ') return;
                      event.preventDefault();
                      event.stopPropagation();
                      const rect = event.currentTarget.getBoundingClientRect();
                      setTimelineTabMenu({
                        x: rect.left,
                        y: rect.bottom + 6,
                        timelineId: item.id,
                        timelineName: item.name,
                      });
                    }}
                  >
                    {active ? <Pencil size={10} className="shrink-0 text-[#dce9fb]" /> : <ChevronDown size={11} className="shrink-0" />}
                  </span>
                </button>
              </React.Fragment>
            );
          })}
          <button
            type="button"
            className="timeline-tab-add shrink-0"
            aria-label="Create timeline"
            title={`Create timeline${shortcutLabel('timeline.new') ? ` (${shortcutLabel('timeline.new')})` : ''}`}
            onClick={() => onCreateTimeline?.({ promptForName: true })}
          >
            <Plus size={13} />
          </button>
        </div>
        <div className="timeline-zoom-strip ml-auto flex shrink-0 items-center gap-2 px-2 py-1">
          <button
            type="button"
            className="timeline-flat-control flex h-7 w-7 items-center justify-center text-[#97a5b7] hover:text-[#eef4fb]"
            aria-label="Zoom out timeline"
            title="Zoom out timeline"
            onClick={() => setZoomPercent(zoomPercent - 8)}
          >
            <ZoomOut size={14} />
          </button>
          <input
            type="range"
            min="0"
            max="100"
            value={zoomPercent}
            onChange={(event) => setZoomPercent(Number(event.target.value))}
            className="timeline-zoom-range h-2 w-[168px] cursor-pointer appearance-none bg-transparent"
            aria-label="Timeline zoom"
          />
          <div className="min-w-[40px] text-right text-[10px] font-semibold uppercase tracking-[0.12em] text-[#9cacbf]">
            {zoomPercent}%
          </div>
          <button
            type="button"
            className="timeline-flat-control flex h-7 w-7 items-center justify-center text-[#97a5b7] hover:text-[#eef4fb]"
            aria-label="Zoom in timeline"
            title="Zoom in timeline"
            onClick={() => setZoomPercent(zoomPercent + 8)}
          >
            <ZoomIn size={14} />
          </button>
        </div>
      </div>

      {/* Canvas */}
      <div
        className="flex-1 min-h-0 flex overflow-hidden relative"
        onClick={() => {
          if (!['Hand Tool', 'Zoom Tool', 'Range Tool', 'Pen Tool', 'Track Select Tool', 'Blade Tool'].includes(selectedTool)) {
            onSelectClip(null);
          }
        }}
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <div
          ref={scrollRef}
          className={`flex-1 min-h-0 overflow-auto relative flex custom-scrollbar ${
            selectedTool === 'Hand Tool' ? 'cursor-grab active:cursor-grabbing' : ''
          }`}
          onScroll={updateTimelineViewport}
          onPointerDown={handleTimelineViewportPointerDown}
          onPointerMove={(event) => {
            onCanvasFrameChange?.(pointerFrameFromEvent(event));
            updateZoomAnchorFromPointer(event);
            previewPlayheadFromPointer(event);
          }}
          onPointerLeave={() => {
            pointerAnchorRef.current = { frame: 0, localX: 0, active: false };
          }}
          onWheel={handleTimelineViewportWheel}
        >
          
          {/* Left Track Headers */}
          <div className="sticky left-0 z-20 flex shrink-0 flex-col border-r border-[#232a35] bg-[#13161b]" style={{ width: `${TRACK_HEADER_WIDTH}px` }}>
              <div
                className="border-b border-[#232a35] bg-[linear-gradient(180deg,#181c23_0%,#11151b_100%)] flex items-center px-3"
                style={{ height: RULER_HEIGHT }}
              >
                <div className="font-mono text-[18px] font-semibold leading-none tabular-nums text-[#f3f6fb]">
                  {formatRulerTime(timeline?.playheadFrame || 0)}
                </div>
              </div>
              {renderTracks.map((track) => (
                <TrackHeader
                  key={track.id}
                  track={track}
                  audioMixTrack={audioTrackMixMap.get(track.id) || null}
                  onToggleTrackState={onToggleTrackState}
                  onTrackAction={onTrackAction}
                  onTrackReorderStart={handleTrackReorderStart}
                />
              ))}
            </div>

          {/* Right Timeline Canvas */}
          <div
            ref={timelineCanvasRef}
            data-timeline-canvas="true"
            className="relative bg-[#101216] flex flex-col shrink-0"
            style={{ width: `${timelineContentWidth}px` }}
            onContextMenu={openTimelineContextMenu}
          >
            {/* Ruler */}
            <div className="border-b border-[#222833] sticky top-0 z-10 bg-[linear-gradient(180deg,#151922_0%,#101318_100%)] flex items-end cursor-crosshair relative" style={{ height: RULER_HEIGHT }} onPointerDown={handleRulerClick}>
              {rangeIn !== null && rangeOut !== null && (
                <div
                  className="absolute top-0 bottom-0 bg-[rgba(79,151,255,0.10)] border-x border-[rgba(79,151,255,0.28)] pointer-events-none"
                  style={{
                    left: `${rangeIn * pixelPerFrame}px`,
                    width: `${Math.max(1, (rangeOut - rangeIn) * pixelPerFrame)}px`,
                  }}
                />
              )}
              {Array.from({ length: rulerTicks }).map((_, i) => {
                const frame = i * rulerStepFrames;
                const left = frame * pixelPerFrame;
                const stepWidth = rulerStepFrames * pixelPerFrame;
                return (
                  <div key={frame} className="absolute inset-y-0 border-l border-[#2b313b]" style={{ left: `${left}px` }}>
                    <span className="absolute top-[3px] left-[4px] whitespace-nowrap font-mono text-[10px] tabular-nums text-[#cad3df]">
                      {formatRulerTime(frame)}
                    </span>
                    {Array.from({ length: Math.max(0, rulerMinorDivisions - 1) }).map((_, minorIndex) => {
                      const minor = minorIndex + 1;
                      const isHalf = minor === Math.ceil(rulerMinorDivisions / 2);
                      const isQuarter = minor % Math.max(1, Math.round(rulerMinorDivisions / 4)) === 0;
                      return (
                        <span
                          key={minor}
                          className={`absolute bottom-0 border-l ${isHalf ? 'h-4 border-[#3a424e]' : isQuarter ? 'h-3 border-[#313845]' : 'h-2 border-[#252b33]'}`}
                          style={{ left: `${(stepWidth / rulerMinorDivisions) * minor}px` }}
                        />
                      );
                    })}
                  </div>
                );
              })}
            </div>

            {/* Tracks Container */}
            <div className="relative flex-1 min-h-0">
              {marqueeBox && (
                <div
                  className="absolute z-[4] border border-[rgba(210,77,63,0.65)] bg-[rgba(210,77,63,0.12)] pointer-events-none"
                  style={{
                    left: `${Math.min(marqueeBox.startX, marqueeBox.endX)}px`,
                    top: `${Math.min(marqueeBox.startY, marqueeBox.endY)}px`,
                    width: `${Math.max(1, Math.abs(marqueeBox.endX - marqueeBox.startX))}px`,
                    height: `${Math.max(1, Math.abs(marqueeBox.endY - marqueeBox.startY))}px`,
                  }}
                />
              )}
              {((rangeIn !== null && rangeOut !== null) || rangePreview) && (
                <div
                  className="absolute top-0 bottom-0 z-[1] bg-[rgba(210,77,63,0.08)] border-x border-[rgba(210,77,63,0.22)] pointer-events-none"
                  style={{
                    left: `${((rangePreview?.startFrame ?? rangeIn ?? 0) * pixelPerFrame)}px`,
                    width: `${Math.max(1, (((rangePreview?.endFrame ?? rangeOut ?? rangeIn ?? 0) - (rangePreview?.startFrame ?? rangeIn ?? 0)) * pixelPerFrame))}px`,
                  }}
                />
              )}
              {/* Grid */}
              <div className="absolute inset-0 pointer-events-none">
                {Array.from({ length: rulerTicks }).map((_, i) => (
                  <div key={i} className="absolute inset-y-0 border-l border-[#1f2430]" style={{ left: `${i * rulerStepFrames * pixelPerFrame}px` }} />
                ))}
              </div>

              {/* Individual Tracks */}
              {renderTracks.map((track, trackIndex) => (
                <div
                  key={track.id}
                  className={`w-full border-b border-transparent relative ${
                    trackIndex > 0 && tracks[trackIndex - 1]?.type !== track.type ? 'border-t border-t-[rgba(242,184,91,0.42)]' : ''
                  } ${track.locked ? 'opacity-80' : ''} ${
                    track.muted || (soloTrackIds.size && !soloTrackIds.has(track.id))
                      ? track.type === 'audio'
                        ? 'bg-[#121822]/82'
                        : 'bg-[#141820]/85'
                      : track.type === 'audio'
                        ? 'bg-[#101820]'
                        : 'bg-[#10141a]'
                  }`}
                  style={{ height: track.height }}
                  onWheel={(event) => {
                    if (!event.altKey) return;
                    event.preventDefault();
                    onTrackAction?.('setTrackHeight', {
                      trackId: track.id,
                      height: track.height + (event.deltaY < 0 ? 8 : -8),
                    });
                  }}
                  onDoubleClick={(event) => {
                    if (event.target !== event.currentTarget) return;
                    event.preventDefault();
                    event.stopPropagation();
                    onOperation?.('closeGap', { frame: snapTimelineFrame(pointerFrameFromEvent(event)) });
                  }}
                  onPointerDown={(event) => handleTrackLanePointerDown(event, track)}
                >
                  {dynamicTimeline ? (
                    track.clips.filter((clip) => clipMatchesTrack(clip, track) && shouldRenderClip(clip)).map((clip) => (
                      (() => {
                        const geometry = previewGeometryForClip(clip);
                        const clipMetrics = getTrackClipMetrics(track.height);
                        const sourceTransition = Array.isArray(clip.transitions)
                          ? clip.transitions.find((item) => item.role === 'source') || null
                          : null;
                        const transitionBadgeWidth = sourceTransition
                          ? Math.max(22, Math.min(geometry.width, (sourceTransition.durationFrames || 18) * pixelPerFrame))
                          : 0;
                        return (
                          <div
                            key={clip.id}
                            className={`absolute ${
                              ['Trim Tool', 'Ripple Tool', 'Roll Tool', 'Roll Edit Tool', 'Rate Stretch Tool'].includes(selectedTool)
                                ? 'cursor-ew-resize'
                                : selectedTool === 'Blade Tool'
                                  ? 'cursor-crosshair'
                                  : selectedTool === 'Hand Tool'
                                    ? 'cursor-grab'
                                    : selectedTool === 'Pen Tool'
                                      ? 'cursor-copy'
                                      : selectedTool === 'Zoom Tool'
                                        ? 'cursor-zoom-in'
                                        : selectedTool === 'Range Tool'
                                          ? 'cursor-col-resize'
                                          : selectedTool === 'Track Select Tool'
                                            ? 'cursor-pointer'
                                            : 'cursor-pointer hover:cursor-ew-resize'
                            }`}
                            style={{
                              left: `${geometry.left}px`,
                              width: `${geometry.width}px`,
                              top: `${clipMetrics.top}px`,
                              height: `${clipMetrics.height}px`,
                            }}
                            onPointerDown={(event) => handleClipPointerDown(event, clip, track)}
                            onDoubleClick={(event) => {
                              event.preventDefault();
                              event.stopPropagation();
                              openContextWheelForClip(event, clip, track);
                            }}
                            onContextMenu={(event) => openClipContextMenu(event, clip, track)}
                          >
                            <Clip
                              track={track}
                              trackHeight={track.height}
                              start="0px"
                              width="100%"
                              label={clip.name}
                              assetPath={mediaAssetMap.get(clip.assetId)?.path || ''}
                              asset={mediaAssetMap.get(clip.assetId) || null}
                              keyframes={clip.keyframes || []}
                              clipMarkers={clip.markers || []}
                              clipDurationFrames={clip.durationFrames}
                              clipFlag={clip.flag}
                              clipColor={clip.appearance?.color || clip.color || ''}
                              selected={selectedClipId === clip.id || selectedClipIds.includes(clip.id)}
                              disabled={clip.enabled === false || track.muted || (soloTrackIds.size && !soloTrackIds.has(track.id))}
                              getThumbnailPath={getThumbnailPath}
                              onRequestThumbnail={onRequestThumbnail}
                              getWaveformPeaks={getWaveformPeaks}
                              onRequestWaveform={onRequestWaveform}
                              onDropEffect={onDropEffect}
                            />
                            {sourceTransition && (
                              <TransitionBadge
                                name={sourceTransition.name}
                                width={transitionBadgeWidth}
                              />
                            )}
                            {(['Trim Tool', 'Ripple Tool', 'Roll Tool', 'Roll Edit Tool', 'Rate Stretch Tool'].includes(selectedTool)) && (
                              <>
                                <div className="absolute inset-y-0 left-0 w-2 bg-white/0 hover:bg-white/10"></div>
                                <div className="absolute inset-y-0 right-0 w-2 bg-white/0 hover:bg-white/10"></div>
                              </>
                            )}
                          </div>
                        );
                      })()
                    ))
                  ) : null}
                </div>
              ))}

              {renderTracks.slice(0, -1).map((track, index) => {
                const nextTrack = renderTracks[index + 1];
                const dividerTop = trackOffsets[index]?.bottom ?? 0;
                const isDragging = trackDividerDrag?.upperTrackId === track.id && trackDividerDrag?.lowerTrackId === nextTrack?.id;
                if (!nextTrack) return null;
                return (
                  <button
                    key={`divider-${track.id}-${nextTrack.id}`}
                    type="button"
                    aria-label={`Resize ${track.name} and ${nextTrack.name}`}
                    title="Drag to resize lane heights"
                    className={`timeline-divider-handle ${isDragging ? 'is-dragging' : ''}`}
                    style={{ top: `${dividerTop + (isDragging ? Number(trackDividerDrag.deltaY) || 0 : 0)}px` }}
                    onPointerDown={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      setDragState({
                        mode: 'track-divider-resize',
                        startX: event.clientX,
                        startY: event.clientY,
                        deltaY: 0,
                        upperTrackId: track.id,
                        lowerTrackId: nextTrack.id,
                        upperStartHeight: track.height,
                        lowerStartHeight: nextTrack.height,
                      });
                    }}
                  />
                );
              })}

              {renderTracks.length > 0 && (() => {
                const lastTrack = renderTracks[renderTracks.length - 1];
                const lastOffset = trackOffsets[trackOffsets.length - 1];
                const isDragging = dragState?.mode === 'track-height-resize' && dragState.trackId === lastTrack?.id;
                if (!lastTrack || !lastOffset) return null;
                return (
                  <button
                    key={`track-edge-${lastTrack.id}`}
                    type="button"
                    aria-label={`Resize ${lastTrack.name}`}
                    title="Drag to resize lane height"
                    className={`timeline-track-edge-handle ${isDragging ? 'is-dragging' : ''}`}
                    style={{ top: `${lastOffset.bottom + (isDragging ? Number(dragState.deltaY) || 0 : 0)}px` }}
                    onPointerDown={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      setDragState({
                        mode: 'track-height-resize',
                        startX: event.clientX,
                        startY: event.clientY,
                        deltaY: 0,
                        trackId: lastTrack.id,
                        startHeight: lastTrack.height,
                      });
                    }}
                  />
                );
              })()}

              {dropPreview && (() => {
                const targetOffset = trackOffsets.find((item) => item.trackId === dropPreview.trackId);
                const sameTypeOffsets = tracks
                  .filter((track) => track.type === dropPreview.trackType)
                  .map((track) => trackOffsets.find((item) => item.trackId === track.id))
                  .filter(Boolean);
                const fallbackTop = sameTypeOffsets.length
                  ? Math.max(...sameTypeOffsets.map((item) => item.bottom))
                  : 0;
                const top = targetOffset?.top ?? fallbackTop;
                const targetTrackHeight = (targetOffset?.bottom ?? top + MIN_TRACK_HEIGHT) - top;
                const ghostMetrics = getTrackClipMetrics(targetTrackHeight);
                return (
                  <div
                    className={`pointer-events-none absolute z-[26] overflow-hidden rounded-[7px] border border-[#79d6ff]/80 bg-[#79d6ff]/16 shadow-[0_0_0_1px_rgba(121,214,255,0.18),0_12px_32px_rgba(0,0,0,0.28)] ${
                      dropPreview.trackType === 'audio' ? 'bg-[#59c783]/18 border-[#86e9a7]/75' : ''
                    }`}
                    style={{
                      left: `${dropPreview.frame * pixelPerFrame}px`,
                      top: `${top + ghostMetrics.top}px`,
                      width: `${Math.max(56, dropPreview.durationFrames * pixelPerFrame)}px`,
                      height: `${ghostMetrics.height}px`,
                    }}
                  >
                    <div className="absolute inset-0 bg-[repeating-linear-gradient(135deg,rgba(255,255,255,0.16)_0,rgba(255,255,255,0.16)_1px,transparent_1px,transparent_8px)] opacity-45" />
                    <div className="absolute left-2 top-1/2 -translate-y-1/2 text-[9px] font-semibold uppercase tracking-[0.12em] text-[#eaf7ff]">
                      {dropPreview.isNewTrack ? `New ${dropPreview.trackType === 'audio' ? 'Audio' : 'Video'} Track` : dropPreview.trackId}
                    </div>
                  </div>
                );
              })()}

              {/* Playhead */}
              <div className="absolute top-0 bottom-0 w-px bg-[#4f97ff] z-30 pointer-events-none shadow-[0_0_0_1px_rgba(79,151,255,0.18),0_0_12px_rgba(79,151,255,0.4)]" style={{ left: playheadLeft }}>
                <div className="absolute -top-[7px] -translate-x-1/2 w-[12px] h-[7px] bg-[#4f97ff]" style={{ clipPath: 'polygon(0 0, 100% 0, 50% 100%)' }}></div>
              </div>

              {(timeline?.markers || []).map((marker) => (
                <button
                  key={marker.id}
                  type="button"
                  className="absolute top-0 bottom-0 z-20 w-4 -translate-x-1/2 cursor-pointer bg-transparent"
                  style={{ left: `${marker.frame * pixelPerFrame}px` }}
                  title={marker.message || 'Timeline marker'}
                  onDoubleClick={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    runContextAction('editMarker', { marker });
                  }}
                  onContextMenu={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    setContextMenu({
                      type: 'marker',
                      x: event.clientX,
                      y: event.clientY,
                      marker,
                    });
                  }}
                >
                  <span
                    className="absolute top-0 left-1/2 h-[9px] w-[9px] -translate-x-1/2 rotate-45 rounded-[1px] shadow-[0_0_10px_rgba(79,151,255,0.24)]"
                    style={{ backgroundColor: marker.color || '#4f97ff' }}
                  />
                </button>
              ))}
              {dragState?.mode === 'track-reorder' && (() => {
                const sameTypeTracks = tracks.filter((track) => track.type === dragState.trackType);
                const sourceIndex = sameTypeTracks.findIndex((track) => track.id === dragState.trackId);
                const trackStep = Math.round((dragState.deltaY || 0) / Math.max(1, dragState.trackHeight || 48));
                const targetIndex = Math.max(0, Math.min(sameTypeTracks.length - 1, sourceIndex + trackStep));
                const targetTrackId = sameTypeTracks[targetIndex]?.id;
                const targetOffset = trackOffsets.find((item) => item.trackId === targetTrackId);
                return targetOffset ? (
                  <div
                    className="absolute left-0 right-0 z-[5] h-px bg-[#79d6ff] shadow-[0_0_10px_rgba(121,214,255,0.55)] pointer-events-none"
                    style={{ top: `${targetOffset.top}px` }}
                  />
                ) : null;
              })()}
            </div>
          </div>
        </div>
        <div className="pointer-events-none absolute right-0 top-0 bottom-0 z-40">
          <TimelineDbMeter left={masterMeterLeft} right={masterMeterRight} />
        </div>
      </div>

      {contextWheel && (
        <div
          className={`fixed inset-0 z-[220] ${contextWheel.held ? 'pointer-events-none' : 'pointer-events-auto'}`}
          onPointerDown={() => {
            if (!contextWheel.held) setContextWheel(null);
          }}
        >
          {!contextWheel.held && <div className="absolute inset-0 bg-[rgba(0,0,0,0.18)] backdrop-blur-[1px]" />}
          <div
            data-context-ai-layer="true"
            className="absolute"
            style={{ left: contextWheel.x, top: contextWheel.y, transform: 'translate(-50%, -50%)' }}
            onPointerDown={(event) => event.stopPropagation()}
          >
            <div className="absolute left-1/2 top-1/2 h-[300px] w-[300px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle_at_center,rgba(124,255,45,0.10)_0%,rgba(8,12,8,0.78)_46%,rgba(0,0,0,0)_76%)]" />
            {contextWheelItems.map((item) => {
              const position = polarPosition(item.angle, contextWheel.layer === 'ai' ? CONTEXT_WHEEL_AI_RADIUS : CONTEXT_WHEEL_TOOL_RADIUS);
              const isActive = contextWheel.hoverId === item.id;
              const isAudioOnlyBlocked = contextWheel.layer === 'ai' && item.audioOnly && contextWheel.track?.type !== 'audio' && contextWheel.clip?.type !== 'audio';
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  title={item.label}
                  className={`absolute flex h-[56px] w-[56px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full transition-all duration-150 ${
                    isActive ? 'scale-[1.08]' : ''
                  } ${isAudioOnlyBlocked ? 'opacity-35 grayscale' : ''} ${contextWheel.held ? 'pointer-events-none' : 'pointer-events-auto'}`}
                  style={{
                    left: `calc(50% + ${position.x}px)`,
                    top: `calc(50% + ${position.y}px)`,
                    background: isActive ? 'rgba(156,255,50,0.16)' : 'rgba(9,12,9,0.22)',
                    boxShadow: isActive ? '0 0 18px rgba(156,255,50,0.22)' : 'none',
                  }}
                  onMouseEnter={() => {
                    if (!contextWheel.held) setContextWheel((current) => current ? { ...current, hoverId: item.id } : current);
                  }}
                  onMouseLeave={() => {
                    if (!contextWheel.held) setContextWheel((current) => current ? { ...current, hoverId: null } : current);
                  }}
                  onClick={() => {
                    if (contextWheel.held) return;
                    if (isAudioOnlyBlocked) return;
                    if (contextWheel.layer === 'ai') openAiConfiguration(item.id, contextWheel);
                    else executeContextWheelTool(item.id, contextWheel);
                  }}
                >
                  <div className="pointer-events-none absolute top-[calc(100%+8px)] left-1/2 min-w-[68px] -translate-x-1/2 rounded-[10px] bg-[rgba(8,10,8,0.92)] px-2 py-1 text-center text-[10px] font-medium leading-none text-[#dff5c2] shadow-[0_10px_24px_rgba(0,0,0,0.34)]">
                    {item.label}
                  </div>
                  <Icon size={18} style={{ color: TECH_GREEN }} />
                </button>
              );
            })}
            <button
              type="button"
              title={contextWheel.layer === 'ai' ? 'Back To Edit Tools' : 'Open AI Tools'}
              className={`absolute left-1/2 top-1/2 flex h-[72px] w-[72px] -translate-x-1/2 -translate-y-1/2 items-center justify-center overflow-hidden rounded-full transition-all duration-200 ${contextWheel.hoverId === 'ai-core' ? 'scale-[1.05]' : ''} ${contextWheel.held ? 'pointer-events-none' : 'pointer-events-auto'}`}
              style={{
                background: contextWheel.hoverId === 'ai-core' ? 'rgba(156,255,50,0.18)' : 'rgba(9,12,9,0.28)',
                boxShadow: contextWheel.hoverId === 'ai-core' ? '0 0 20px rgba(156,255,50,0.22)' : 'none',
              }}
              onMouseEnter={() => {
                if (!contextWheel.held) setContextWheel((current) => current ? { ...current, hoverId: 'ai-core' } : current);
              }}
              onMouseLeave={() => {
                if (!contextWheel.held) setContextWheel((current) => current ? { ...current, hoverId: null } : current);
              }}
              onClick={() => {
                if (contextWheel.held) return;
                if (contextWheel.layer === 'ai') setContextWheel((current) => current ? { ...current, layer: 'tools', held: false, hoverId: null } : current);
                else setContextWheel((current) => current ? { ...current, layer: 'ai', held: false, hoverId: null } : current);
              }}
            >
              <div className="flex items-center justify-center rounded-full">
                <Eye size={20} style={{ color: TECH_GREEN }} />
              </div>
            </button>
            <div className="pointer-events-none absolute left-1/2 top-[calc(50%+58px)] -translate-x-1/2 rounded-[12px] bg-[rgba(8,10,8,0.92)] px-3 py-1.5 text-[11px] font-semibold tracking-[0.04em] text-[#eef8dc] shadow-[0_12px_24px_rgba(0,0,0,0.34)]">
              {contextWheel.layer === 'ai' ? 'AI Tools' : 'Edit Tools'}
            </div>
          </div>
        </div>
      )}

      {aiConfigState && (
        <div className="fixed inset-0 z-[240] flex items-center justify-center bg-[rgba(0,0,0,0.42)] backdrop-blur-[3px] px-6" onPointerDown={() => !aiConfigState.isProcessing && setAiConfigState(null)}>
          <div
            className="w-full max-w-[860px] overflow-hidden rounded-[24px] bg-[linear-gradient(180deg,rgba(8,10,8,0.99)_0%,rgba(2,3,2,0.99)_100%)] shadow-[0_34px_100px_rgba(0,0,0,0.62)]"
            onPointerDown={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between px-6 py-5">
              <div>
                <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.30em] text-[#9cff32]">
                  <span className="h-2 w-2 rounded-full bg-[#9cff32] shadow-[0_0_16px_rgba(156,255,50,0.75)]" />
                  RealDepth AI Technician
                </div>
                <h3 className="mt-2 text-[25px] font-semibold text-white">{aiConfigState.actionLabel}</h3>
                <p className="mt-1 text-[12px] text-[#a7afa1]">{aiConfigState.module?.eyebrow || 'AI Technician'} · RealDepth production pipeline</p>
              </div>
              <button
                type="button"
                className="rounded-[12px] border border-[rgba(255,255,255,0.12)] px-3 py-2 text-[11px] text-[#dce5d4] transition-colors hover:border-[rgba(156,255,50,0.48)] hover:text-white disabled:opacity-40"
                disabled={aiConfigState.isProcessing}
                onClick={() => setAiConfigState(null)}
              >
                Close
              </button>
            </div>

            <div className="grid gap-0 lg:grid-cols-[1.05fr_0.95fr]">
              <div className="space-y-4 border-r border-[rgba(255,255,255,0.09)] p-5">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-[16px] border border-[rgba(255,255,255,0.10)] bg-[rgba(255,255,255,0.035)] p-3">
                    <div className="text-[9px] uppercase tracking-[0.22em] text-[#9cff32]">Selected Item</div>
                    <div className="mt-2 truncate text-[14px] font-semibold text-white">{aiConfigState.clip.name}</div>
                    <div className="mt-1 text-[11px] text-[#aab2a4]">{aiConfigState.track?.name || 'Timeline Track'} · Frame {aiConfigState.frame}</div>
                  </div>
                  <div className="rounded-[16px] border border-[rgba(255,255,255,0.10)] bg-[rgba(255,255,255,0.035)] p-3">
                    <div className="text-[9px] uppercase tracking-[0.22em] text-[#9cff32]">Technician Tools</div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {(aiConfigState.module?.controls || []).map((control) => (
                        <span key={control} className="rounded-full border border-[rgba(255,255,255,0.10)] bg-[#090b08] px-2 py-1 text-[9px] text-[#dbe4d4]">{control}</span>
                      ))}
                    </div>
                  </div>
                </div>

                <div>
                  <div className="text-[9px] uppercase tracking-[0.22em] text-[#9cff32]">Apply To</div>
                  <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {[
                      ['current-frame', 'Current Frame'],
                      ['selected-range', 'Selected Range'],
                      ['entire-clip', 'Entire Clip'],
                      ['multi-clips', 'Multiple Clips'],
                      ['sequence', 'Entire Sequence'],
                    ].map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        className={`rounded-[12px] border px-3 py-2 text-left text-[11px] transition-colors ${
                          aiConfigState.applyTo === id
                            ? 'border-[#9cff32] bg-[rgba(156,255,50,0.13)] text-white'
                            : 'border-[rgba(255,255,255,0.10)] bg-[#080a07] text-[#b7c0b0] hover:border-[rgba(156,255,50,0.34)]'
                        }`}
                        onClick={() => setAiConfigState((current) => current ? { ...current, applyTo: id } : current)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="rounded-[16px] border border-[rgba(255,255,255,0.10)] bg-[#080a07] p-3">
                    <div className="text-[9px] uppercase tracking-[0.22em] text-[#9cff32]">Start Frame</div>
                    <input
                      type="number"
                      value={aiConfigState.startFrame}
                      onChange={(event) => setAiConfigState((current) => current ? { ...current, startFrame: Number(event.target.value) || 0 } : current)}
                      className="mt-2 w-full rounded-[10px] border border-[rgba(255,255,255,0.10)] bg-black px-3 py-2 text-[12px] text-white outline-none focus:border-[#9cff32]"
                    />
                  </label>
                  <label className="rounded-[16px] border border-[rgba(255,255,255,0.10)] bg-[#080a07] p-3">
                    <div className="text-[9px] uppercase tracking-[0.22em] text-[#9cff32]">End Frame</div>
                    <input
                      type="number"
                      value={aiConfigState.endFrame}
                      onChange={(event) => setAiConfigState((current) => current ? { ...current, endFrame: Number(event.target.value) || 0 } : current)}
                      className="mt-2 w-full rounded-[10px] border border-[rgba(255,255,255,0.10)] bg-black px-3 py-2 text-[12px] text-white outline-none focus:border-[#9cff32]"
                    />
                  </label>
                </div>

                <label className="block rounded-[16px] border border-[rgba(255,255,255,0.10)] bg-[#080a07] p-3">
                  <div className="text-[9px] uppercase tracking-[0.22em] text-[#9cff32]">Prompt</div>
                  <textarea
                    rows={4}
                    value={aiConfigState.prompt}
                    onChange={(event) => setAiConfigState((current) => current ? { ...current, prompt: event.target.value } : current)}
                    placeholder={aiConfigState.module?.prompt || 'What would you like to change?'}
                    className="mt-2 w-full resize-none rounded-[12px] border border-[rgba(255,255,255,0.10)] bg-black px-3 py-2 text-[12px] text-white outline-none placeholder:text-[#687060] focus:border-[#9cff32]"
                  />
                  <div className="mt-3 flex items-center gap-2">
                    <button
                      type="button"
                      className={`rounded-[12px] border px-3 py-2 text-[11px] transition-colors ${
                        aiConfigState.isRecording
                          ? 'border-[#9cff32] bg-[rgba(156,255,50,0.16)] text-white'
                          : 'border-[rgba(255,255,255,0.10)] bg-black text-[#dce5d4] hover:border-[rgba(156,255,50,0.38)]'
                      }`}
                      onClick={() => setAiConfigState((current) => current ? { ...current, isRecording: !current.isRecording } : current)}
                    >
                      Voice Input
                    </button>
                    <div className="flex h-8 flex-1 items-end gap-1 rounded-[12px] border border-[rgba(255,255,255,0.10)] bg-black px-3 py-1.5">
                      {aiConfigState.voiceWaveform.map((height, index) => (
                        <span
                          key={`${height}-${index}`}
                          className="w-1 rounded-full bg-[#9cff32]"
                          style={{ height: `${aiConfigState.isRecording ? Math.max(5, height) : Math.max(4, height * 0.45)}%`, opacity: aiConfigState.isRecording ? 0.95 : 0.35 }}
                        />
                      ))}
                    </div>
                  </div>
                </label>

                {aiConfigState.actionId === 'background-replace' && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="rounded-[16px] border border-[rgba(255,255,255,0.10)] bg-[#080a07] p-3">
                      <div className="text-[9px] uppercase tracking-[0.22em] text-[#9cff32]">Output</div>
                      <select
                        value={aiConfigState.backgroundMode}
                        onChange={(event) => setAiConfigState((current) => current ? { ...current, backgroundMode: event.target.value } : current)}
                        className="mt-2 w-full rounded-[10px] border border-[rgba(255,255,255,0.10)] bg-black px-3 py-2 text-[12px] text-white outline-none focus:border-[#9cff32]"
                      >
                        <option value="transparent">Transparent video</option>
                        <option value="color">Green / color background</option>
                        <option value="image">Replace with image</option>
                        <option value="video">Replace with video</option>
                        <option value="blur">Blur background</option>
                      </select>
                    </label>
                    <label className="rounded-[16px] border border-[rgba(255,255,255,0.10)] bg-[#080a07] p-3">
                      <div className="text-[9px] uppercase tracking-[0.22em] text-[#9cff32]">Model</div>
                      <select
                        value={aiConfigState.segmentationModel}
                        onChange={(event) => setAiConfigState((current) => current ? { ...current, segmentationModel: event.target.value } : current)}
                        className="mt-2 w-full rounded-[10px] border border-[rgba(255,255,255,0.10)] bg-black px-3 py-2 text-[12px] text-white outline-none focus:border-[#9cff32]"
                      >
                        <option value="RMBG">RMBG</option>
                        <option value="U2Net">U2Net</option>
                      </select>
                    </label>
                    <label className="rounded-[16px] border border-[rgba(255,255,255,0.10)] bg-[#080a07] p-3">
                      <div className="text-[9px] uppercase tracking-[0.22em] text-[#9cff32]">Background Path</div>
                      <input
                        type="text"
                        value={aiConfigState.backgroundSourcePath}
                        onChange={(event) => setAiConfigState((current) => current ? { ...current, backgroundSourcePath: event.target.value } : current)}
                        placeholder="Image or video path for replacement"
                        className="mt-2 w-full rounded-[10px] border border-[rgba(255,255,255,0.10)] bg-black px-3 py-2 text-[12px] text-white outline-none placeholder:text-[#687060] focus:border-[#9cff32]"
                      />
                    </label>
                    <label className="rounded-[16px] border border-[rgba(255,255,255,0.10)] bg-[#080a07] p-3">
                      <div className="text-[9px] uppercase tracking-[0.22em] text-[#9cff32]">Quality</div>
                      <select
                        value={aiConfigState.quality}
                        onChange={(event) => setAiConfigState((current) => current ? { ...current, quality: event.target.value } : current)}
                        className="mt-2 w-full rounded-[10px] border border-[rgba(255,255,255,0.10)] bg-black px-3 py-2 text-[12px] text-white outline-none focus:border-[#9cff32]"
                      >
                        <option value="preview">Low resolution preview</option>
                        <option value="balanced">Balanced</option>
                        <option value="high">Full resolution final</option>
                      </select>
                    </label>
                    <label className="rounded-[16px] border border-[rgba(255,255,255,0.10)] bg-[#080a07] p-3">
                      <div className="text-[9px] uppercase tracking-[0.22em] text-[#9cff32]">Feather</div>
                      <input
                        type="range"
                        min="0"
                        max="1"
                        step="0.01"
                        value={aiConfigState.feather}
                        onChange={(event) => setAiConfigState((current) => current ? { ...current, feather: Number(event.target.value) || 0 } : current)}
                        className="mt-3 w-full accent-[#9cff32]"
                      />
                    </label>
                    <label className="rounded-[16px] border border-[rgba(255,255,255,0.10)] bg-[#080a07] p-3">
                      <div className="text-[9px] uppercase tracking-[0.22em] text-[#9cff32]">Color</div>
                      <input
                        type="color"
                        value={aiConfigState.backgroundColor}
                        onChange={(event) => setAiConfigState((current) => current ? { ...current, backgroundColor: event.target.value } : current)}
                        className="mt-2 h-10 w-full rounded-[10px] border border-[rgba(255,255,255,0.10)] bg-black p-1"
                      />
                    </label>
                  </div>
                )}
              </div>

              <div className="space-y-4 p-5">
                <div className="rounded-[18px] border border-[rgba(255,255,255,0.10)] bg-[radial-gradient(circle_at_top,rgba(156,255,50,0.11)_0%,rgba(4,5,4,0.98)_48%,#000_100%)] p-4">
                  <div className="text-[9px] uppercase tracking-[0.22em] text-[#9cff32]">Preview</div>
                  <div className="mt-3 flex h-[146px] items-center justify-center rounded-[15px] border border-[rgba(255,255,255,0.10)] bg-black">
                    <div className="text-center">
                      <div className="mx-auto h-14 w-14 rounded-full border border-[#9cff32] bg-[radial-gradient(circle,rgba(156,255,50,0.24),rgba(0,0,0,0.96))] shadow-[0_0_34px_rgba(156,255,50,0.22)]" />
                      <div className="mt-3 text-[11px] text-[#dce5d4]">Preview artifact will be generated by RealDepth</div>
                    </div>
                  </div>
                </div>

                <div>
                  <div className="text-[9px] uppercase tracking-[0.22em] text-[#9cff32]">Processing Engine</div>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    {[
                      ['rCore', 'rCore', 'Local · Private', '0 Credits', 'CPU fallback · GPU ready route'],
                      ['rCloud', 'rCloud', 'Server Queue', `${aiConfigState.module?.estimate?.credits || 12} Credits`, 'REST route when configured'],
                    ].map(([id, label, desc, cost, usage]) => (
                      <button
                        key={id}
                        type="button"
                        className={`rounded-[15px] border p-3 text-left transition-colors ${
                          aiConfigState.engine === id
                            ? 'border-[#9cff32] bg-[rgba(156,255,50,0.13)]'
                            : 'border-[rgba(255,255,255,0.10)] bg-[#080a07] hover:border-[rgba(156,255,50,0.34)]'
                        }`}
                        onClick={() => setAiConfigState((current) => current ? { ...current, engine: id } : current)}
                      >
                        <div className="text-[14px] font-semibold text-white">{label}</div>
                        <div className="mt-1 text-[10px] text-[#aab2a4]">{desc}</div>
                        <div className="mt-2 text-[11px] font-semibold text-[#9cff32]">{cost}</div>
                        <div className="mt-1 text-[9px] text-[#7f8878]">{usage}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-[16px] border border-[rgba(255,255,255,0.10)] bg-[#080a07] p-3">
                  <div className="text-[10px] uppercase tracking-[0.18em] text-[#aab2a4]">{aiConfigState.phase}</div>
                  <div className="mt-2 text-[11px] leading-5 text-[#dce5d4]">
                    Real progress is reported in the RealDepth task queue after submission.
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 border-t border-[rgba(255,255,255,0.10)] pt-4">
                  <div className="text-[10px] text-[#aab2a4]">
                    {aiConfigState.engine === 'rCloud' ? 'Cloud route' : 'Local rCore route'}
                  </div>
                  <button
                    type="button"
                    className="rounded-[14px] border border-[rgba(255,255,255,0.10)] px-4 py-2 text-[12px] text-[#dce5d4] hover:border-[rgba(156,255,50,0.38)]"
                    disabled={aiConfigState.isProcessing}
                    onClick={() => setAiConfigState(null)}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="rounded-[14px] bg-[#9cff32] px-5 py-2 text-[12px] font-semibold text-black shadow-[0_12px_32px_rgba(156,255,50,0.20)] disabled:cursor-not-allowed disabled:bg-[#28321f] disabled:text-[#6f7968] disabled:shadow-none"
                    disabled={!aiConfigState.engine || aiConfigState.isProcessing || aiConfigState.phase === 'Submitted'}
                    onClick={submitAiTechnicianTask}
                  >
                    {aiConfigState.phase === 'Submitted' ? 'Submitted' : aiConfigState.isProcessing ? aiConfigState.phase : 'Generate'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {aiQueueNotice && (
        <div className="fixed right-6 top-6 z-[250] rounded-[14px] border border-[rgba(156,255,50,0.34)] bg-[rgba(4,6,3,0.96)] px-4 py-3 text-[12px] text-[#e7ffdc] shadow-[0_18px_44px_rgba(0,0,0,0.34)]">
          {aiQueueNotice}
        </div>
      )}

      {contextMenu && (
        <div
          className="timeline-context-menu fixed z-[200] max-h-[70vh] min-w-[184px] overflow-y-auto border border-[#1e3147] bg-[#0b121b] py-1 shadow-[0_14px_40px_rgba(0,0,0,0.58)] custom-scrollbar"
          style={{
            left: Math.min(contextMenu.x, window.innerWidth - 200),
            top: Math.min(contextMenu.y, window.innerHeight - 340),
          }}
          onPointerDown={(event) => event.stopPropagation()}
        >
          {(contextMenu.type === 'clip' ? clipContextItems : contextMenu.type === 'marker' ? markerContextItems : timelineContextItems).map(([label, operation]) => {
            if (operation === 'clipColor') {
              return (
                <div key={operation} className="border-y border-[#1f2833] px-3 py-2">
                  <div className="mb-2 text-[8px] font-semibold uppercase tracking-[0.18em] text-[#8f9aaa]">{label}</div>
                  <div className="flex items-center gap-1.5">
                    {CLIP_COLOR_PRESETS.map((color) => (
                      <button
                        key={color}
                        type="button"
                        className="h-4 w-4 rounded-full shadow-[0_0_0_1px_rgba(255,255,255,0.18),0_0_0_2px_rgba(0,0,0,0.25)] transition hover:scale-110"
                        style={{ backgroundColor: color }}
                        onClick={() => runContextAction('clipColor', {
                          clip: contextMenu.clip,
                          color,
                        })}
                      />
                    ))}
                    <button
                      type="button"
                      className="ml-1 text-[9px] font-semibold uppercase tracking-[0.1em] text-[#aeb4bf] transition hover:text-white"
                      onClick={() => runContextAction('clipColor', {
                        clip: contextMenu.clip,
                        color: '',
                      })}
                    >
                      Clear
                    </button>
                  </div>
                </div>
              );
            }
            return (
              <button
                key={operation}
                type="button"
                className={`timeline-context-item block w-full px-3 py-1.5 text-left text-[11px] hover:bg-[rgba(18,31,47,0.98)] ${
                  operation === 'delete' || operation === 'rippleDelete' ? 'is-danger text-[#f3a1a1]' : 'text-[#edf4ff]'
                }`}
                onClick={() => runContextAction(operation, {
                  clip: contextMenu.clip,
                  asset: contextMenu.asset,
                  frame: contextMenu.frame,
                  trackId: contextMenu.trackId,
                  marker: contextMenu.marker,
                })}
              >
                <span className="flex items-center justify-between gap-5">
                  <span>{label}</span>
                  <span className="text-[9px] text-[#858b95]">{{
                    cut: '⌘X',
                    copy: '⌘C',
                    paste: '⌘V',
                    split: '⌘B',
                    delete: 'Delete',
                    rippleDelete: 'Shift+Delete',
                    marker: 'M',
                  }[operation] || ''}</span>
                </span>
              </button>
            );
          })}
        </div>
      )}
      {timelineTabMenu && (
        <div
          className="timeline-context-menu fixed z-[210] min-w-[166px] overflow-hidden border border-[#2a3440] bg-[#11151b] py-1 shadow-[0_16px_44px_rgba(0,0,0,0.52)]"
          style={{
            left: Math.min(timelineTabMenu.x, window.innerWidth - 190),
            top: Math.min(timelineTabMenu.y, window.innerHeight - 150),
          }}
          onPointerDown={(event) => event.stopPropagation()}
        >
          <button
            type="button"
            className="timeline-context-item block w-full px-3 py-1.5 text-left text-[11px] text-[#edf4ff]"
            onClick={() => {
              const id = timelineTabMenu.timelineId;
              setTimelineTabMenu(null);
              onRenameTimeline?.(id);
            }}
          >
            Rename Timeline
          </button>
          <button
            type="button"
            className="timeline-context-item block w-full px-3 py-1.5 text-left text-[11px] text-[#f3a1a1]"
            onClick={() => {
              const id = timelineTabMenu.timelineId;
              setTimelineTabMenu(null);
              onDeleteTimeline?.(id);
            }}
          >
            Delete Timeline
          </button>
        </div>
      )}

    </div>
  );
}

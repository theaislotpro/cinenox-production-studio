import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Crop,
  Grid2X2,
  Monitor,
  Pause,
  Play,
  Ratio,
  Repeat,
  ChevronLeft,
  ChevronRight,
  SkipBack,
  SkipForward,
  Square,
  ZoomIn,
  ZoomOut,
  RotateCcw,
} from 'lucide-react';
import { PreviewPanel } from './PreviewPanel';

const ASPECT_RATIO_PRESETS = [
  { id: 'auto', label: 'Auto' },
  { id: '16:9', label: '16:9' },
  { id: '9:16', label: '9:16' },
  { id: '1:1', label: '1:1' },
  { id: '4:3', label: '4:3' },
  { id: '3:2', label: '3:2' },
  { id: '2:1', label: '2:1' },
  { id: '2.39:1', label: '2.39:1' },
  { id: '2.35:1', label: '2.35:1' },
  { id: '2.76:1', label: '2.76:1' },
  { id: 'custom', label: 'Custom' },
];

const GUIDE_TOGGLES = [
  { id: 'safeArea', label: 'Safe Area' },
  { id: 'guides', label: 'Thirds' },
  { id: 'center', label: 'Center Guide' },
  { id: 'grid', label: 'Grid' },
];

const VIEWER_PLAIN_BUTTON_STYLE = {
  appearance: 'none',
  WebkitAppearance: 'none',
  background: 'transparent',
  border: '0',
  borderRadius: '0',
  boxShadow: 'none',
  outline: 'none',
};
const VIEWER_MIN_ZOOM = 0.25;
const VIEWER_MAX_ZOOM = 4;
const VIEWER_MENU_ITEM_STYLE = {
  appearance: 'none',
  WebkitAppearance: 'none',
  background: 'transparent',
  border: '0',
  borderRadius: '0',
  boxShadow: 'none',
  outline: 'none',
};

function clampViewerZoom(value) {
  return Math.max(VIEWER_MIN_ZOOM, Math.min(VIEWER_MAX_ZOOM, Math.round(value * 100) / 100));
}

function fitViewportToRatio(width = 0, height = 0, ratio = 16 / 9) {
  const safeWidth = Math.max(0, Number(width) || 0);
  const safeHeight = Math.max(0, Number(height) || 0);
  const safeRatio = Math.max(0.1, Number(ratio) || (16 / 9));
  if (!safeWidth || !safeHeight) {
    return { width: safeWidth, height: safeHeight };
  }
  if ((safeWidth / safeHeight) > safeRatio) {
    return {
      width: Math.round(safeHeight * safeRatio),
      height: Math.round(safeHeight),
    };
  }
  return {
    width: Math.round(safeWidth),
    height: Math.round(safeWidth / safeRatio),
  };
}

function parseAspectRatio(value = '') {
  if (value && typeof value === 'object') {
    const width = Number(value.width);
    const height = Number(value.height);
    if (Number.isFinite(width) && Number.isFinite(height) && height > 0) return width / height;
  }

  const raw = String(value || '').trim().toLowerCase();
  if (!raw) return null;
  const normalized = raw.replace(/\s+/g, '');
  const resolutionMatch = normalized.match(/^(\d+(?:\.\d+)?)x(\d+(?:\.\d+)?)$/);
  if (resolutionMatch) {
    const width = Number(resolutionMatch[1]);
    const height = Number(resolutionMatch[2]);
    if (Number.isFinite(width) && Number.isFinite(height) && height > 0) return width / height;
  }
  const ratioMatch = normalized.match(/^(\d+(?:\.\d+)?):(\d+(?:\.\d+)?)$/);
  if (ratioMatch) {
    const width = Number(ratioMatch[1]);
    const height = Number(ratioMatch[2]);
    if (Number.isFinite(width) && Number.isFinite(height) && height > 0) return width / height;
  }
  return null;
}

function formatResolutionLabel(value = '') {
  if (value && typeof value === 'object') {
    const width = Number(value.width);
    const height = Number(value.height);
    if (Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0) {
      return `${width} x ${height}`;
    }
  }

  const raw = String(value || '').trim();
  if (!raw) return '';
  const resolutionMatch = raw.match(/(\d{3,5})\s*[x×]\s*(\d{3,5})/i);
  if (resolutionMatch) return `${resolutionMatch[1]} x ${resolutionMatch[2]}`;
  return raw;
}

function formatProxyLabel(value = 'none') {
  const normalized = String(value || 'none').trim().toLowerCase();
  if (normalized === 'ready') return 'Proxy On';
  if (normalized === 'generating') return 'Proxy Building';
  if (normalized === 'failed') return 'Proxy Failed';
  if (normalized === 'none' || normalized === 'idle') return 'Proxy None';
  return normalized ? normalized.toUpperCase() : 'Proxy None';
}

function formatTimecode(frame = 0, fps = 24) {
  const safeFps = Math.max(1, Number(fps) || 24);
  const safeFrame = Math.max(0, Math.round(Number(frame) || 0));
  const totalSeconds = safeFrame / safeFps;
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = Math.floor(totalSeconds % 60);
  const frames = Math.floor(safeFrame % safeFps);
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${String(frames).padStart(2, '0')}`;
}

function ToolbarButton({ title = '', onClick, active = false, children, className = '' }) {
  return (
    <button
      type="button"
      title={title}
      aria-pressed={active}
      onClick={onClick}
      className={`appearance-none inline-flex h-7 w-7 items-center justify-center border-0 bg-transparent p-0 text-[#dfe5f0] opacity-85 shadow-none ring-0 transition duration-150 hover:text-[#86d7ff] hover:opacity-100 hover:[filter:drop-shadow(0_0_8px_rgba(134,215,255,0.32))] active:text-[#86d7ff] active:opacity-100 active:[filter:drop-shadow(0_0_8px_rgba(134,215,255,0.3))] focus:outline-none focus:ring-0 focus-visible:outline-none focus-visible:ring-0 ${
        active ? 'text-[#86d7ff] opacity-100 [filter:drop-shadow(0_0_8px_rgba(134,215,255,0.3))]' : ''
      } ${className}`}
      style={VIEWER_PLAIN_BUTTON_STYLE}
    >
      {children}
    </button>
  );
}

function PopupTrigger({ active = false, onClick, icon = null }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`appearance-none inline-flex h-7 w-7 items-center justify-center border-0 bg-transparent p-0 text-[#dfe5f0] opacity-85 shadow-none ring-0 transition duration-150 hover:text-[#86d7ff] hover:opacity-100 hover:[filter:drop-shadow(0_0_8px_rgba(134,215,255,0.32))] active:text-[#86d7ff] active:opacity-100 active:[filter:drop-shadow(0_0_8px_rgba(134,215,255,0.3))] focus:outline-none focus:ring-0 focus-visible:outline-none focus-visible:ring-0 ${
        active ? 'text-[#86d7ff] opacity-100 [filter:drop-shadow(0_0_8px_rgba(134,215,255,0.3))]' : ''
      }`}
      style={VIEWER_PLAIN_BUTTON_STYLE}
    >
      {icon || <Ratio size={14} />}
    </button>
  );
}

function ViewerOverlay({ overlays }) {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {overlays.grid ? (
        <div
          className="absolute inset-0 opacity-[0.12]"
          style={{
            backgroundImage: 'linear-gradient(rgba(255,255,255,0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.08) 1px, transparent 1px)',
            backgroundSize: '100% 33.333%, 33.333% 100%',
          }}
        />
      ) : null}
      {overlays.guides ? (
        <>
          <div className="absolute left-0 right-0 top-1/3 h-px bg-white/14" />
          <div className="absolute left-0 right-0 top-2/3 h-px bg-white/14" />
          <div className="absolute left-1/3 top-0 bottom-0 w-px bg-white/14" />
          <div className="absolute left-2/3 top-0 bottom-0 w-px bg-white/14" />
        </>
      ) : null}
      {overlays.center ? (
        <>
          <div className="absolute left-1/2 top-0 bottom-0 w-px -translate-x-1/2 bg-white/12" />
          <div className="absolute top-1/2 left-0 right-0 h-px -translate-y-1/2 bg-white/12" />
        </>
      ) : null}
      {overlays.safeArea ? (
        <>
          <div className="absolute inset-[8%] border border-[#7dd7ff]/45" />
          <div className="absolute inset-[14%] border border-[#ffd776]/35" />
        </>
      ) : null}
    </div>
  );
}

export function ViewerFoundation({
  primaryPanelProps,
  secondaryPanelProps = null,
  primaryResolution = '',
  primaryProxyStatus = 'none',
  primaryFrame = 0,
  primaryFps = 24,
  primaryDuration = 0,
  primaryTimecode = '',
  dualMode = false,
  onTogglePlay,
  onStopPlayback,
  onPreviousFrame,
  onNextFrame,
  onPreviousEdit,
  onNextEdit,
  onToggleLoop,
  onToggleMute,
  onVolumeChange,
  onSeekFrame,
  initialMuted = false,
  initialVolume = 1,
  initialLooping = false,
}) {
  const rootRef = useRef(null);
  const stageFrameRef = useRef(null);
  const [fitMode, setFitMode] = useState('fit');
  const [aspectPreset, setAspectPreset] = useState('auto');
  const [aspectMenuOpen, setAspectMenuOpen] = useState(false);
  const [aspectMenuVisible, setAspectMenuVisible] = useState(false);
  const [guidesMenuOpen, setGuidesMenuOpen] = useState(false);
  const [guidesMenuVisible, setGuidesMenuVisible] = useState(false);
  const [looping, setLooping] = useState(Boolean(initialLooping));
  const [muted, setMuted] = useState(Boolean(initialMuted));
  const [volume, setVolume] = useState(Math.max(0, Math.min(1, Number(initialVolume) || 1)));
  const [viewerZoom, setViewerZoom] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [stageViewport, setStageViewport] = useState({ width: 0, height: 0 });
  const [overlays, setOverlays] = useState({
    safeArea: false,
    guides: false,
    center: false,
    grid: false,
  });

  useEffect(() => {
    if (typeof initialMuted === 'boolean') setMuted(initialMuted);
  }, [initialMuted]);

  useEffect(() => {
    if (Number.isFinite(Number(initialVolume))) setVolume(Math.max(0, Math.min(1, Number(initialVolume))));
  }, [initialVolume]);

  useEffect(() => {
    if (typeof initialLooping === 'boolean') setLooping(initialLooping);
  }, [initialLooping]);

  useEffect(() => {
    if (aspectMenuOpen) {
      setAspectMenuVisible(true);
      return undefined;
    }
    const timer = window.setTimeout(() => setAspectMenuVisible(false), 160);
    return () => window.clearTimeout(timer);
  }, [aspectMenuOpen]);

  useEffect(() => {
    if (guidesMenuOpen) {
      setGuidesMenuVisible(true);
      return undefined;
    }
    const timer = window.setTimeout(() => setGuidesMenuVisible(false), 160);
    return () => window.clearTimeout(timer);
  }, [guidesMenuOpen]);

  useEffect(() => {
    const handlePointerDown = (event) => {
      if (!rootRef.current?.contains(event.target)) {
        setAspectMenuOpen(false);
        setGuidesMenuOpen(false);
      }
    };

    window.addEventListener('pointerdown', handlePointerDown);
    return () => window.removeEventListener('pointerdown', handlePointerDown);
  }, []);

  useEffect(() => {
    const syncFullscreen = () => {
      setIsFullscreen(document.fullscreenElement === rootRef.current);
    };
    syncFullscreen();
    document.addEventListener('fullscreenchange', syncFullscreen);
    return () => document.removeEventListener('fullscreenchange', syncFullscreen);
  }, []);

  const resolvedAspectRatio = useMemo(() => {
    if (aspectPreset !== 'auto' && aspectPreset !== 'custom') {
      return parseAspectRatio(aspectPreset) || (16 / 9);
    }
    return parseAspectRatio(primaryResolution) || (16 / 9);
  }, [aspectPreset, primaryResolution]);
  const shouldConstrainStageToRatio = aspectPreset !== 'auto';

  useEffect(() => {
    const node = stageFrameRef.current;
    if (!node) return undefined;

    const updateViewport = () => {
      const rect = node.getBoundingClientRect();
      if (!shouldConstrainStageToRatio) {
        setStageViewport({
          width: Math.round(rect.width),
          height: Math.round(rect.height),
        });
        return;
      }
      setStageViewport(fitViewportToRatio(rect.width, rect.height, resolvedAspectRatio));
    };

    updateViewport();
    const observer = new ResizeObserver(updateViewport);
    observer.observe(node);
    window.addEventListener('resize', updateViewport);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', updateViewport);
    };
  }, [resolvedAspectRatio, dualMode, isFullscreen, shouldConstrainStageToRatio]);

  const stageStyle = useMemo(() => ({
    width: shouldConstrainStageToRatio
      ? (stageViewport.width ? `${stageViewport.width}px` : '100%')
      : '100%',
    height: shouldConstrainStageToRatio
      ? (stageViewport.height ? `${stageViewport.height}px` : '100%')
      : '100%',
    maxWidth: '100%',
    maxHeight: '100%',
  }), [shouldConstrainStageToRatio, stageViewport.height, stageViewport.width]);

  const currentFrame = Math.max(0, Math.round(Number(primaryFrame) || 0));
  const durationSeconds = Math.max(0, Number(primaryDuration) || 0);
  const durationFrames = Math.max(0, Math.round(durationSeconds * Math.max(1, Number(primaryFps) || 24)));
  const playbackPercent = durationFrames > 0 ? Math.max(0, Math.min(100, (currentFrame / durationFrames) * 100)) : 0;
  const durationLabel = durationSeconds > 0 ? formatTimecode(durationSeconds, primaryFps) : '';
  const primaryMediaKey = String(
    [
      primaryPanelProps?.activeClipId || '',
      primaryPanelProps?.selectedMedia?.id || '',
      primaryPanelProps?.selectedMedia?.path || '',
      primaryPanelProps?.selectedMedia?.name || '',
      primaryResolution || '',
    ].join(':') || 'viewer'
  );
  const handleSeekPercent = (event) => {
    if (typeof onSeekFrame !== 'function' || !durationFrames) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    if (!bounds.width) return;
    const ratio = Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width));
    onSeekFrame(Math.max(0, Math.round(ratio * durationFrames)));
  };

  const nudgeViewerZoom = (delta) => {
    setViewerZoom((value) => clampViewerZoom(value + delta));
  };

  const handleViewerWheel = (event) => {
    event.preventDefault();
    const delta = Number(event.deltaY) || 0;
    if (!delta) return;
    const direction = delta < 0 ? 1 : -1;
    const magnitude = Math.min(0.22, Math.max(0.05, Math.abs(delta) / 480));
    nudgeViewerZoom(direction * magnitude);
  };

  const viewerMenuItemClass = (active = false) => (
    `flex w-full items-center justify-between px-3 py-1.5 text-left text-[11px] uppercase tracking-[0.12em] transition-all duration-150 ${
      active ? 'translate-x-1 text-[#86d7ff]' : 'text-[#d9e2ee] hover:translate-x-1 hover:text-[#86d7ff]'
    }`
  );

  useEffect(() => {
    setViewerZoom(1);
    setFitMode('fit');
  }, [primaryMediaKey]);

  const viewerPanelProps = {
    ...primaryPanelProps,
    showChrome: false,
    surfaceVariant: 'bare',
    viewerPresentationMode: fitMode,
    muted,
    volume,
    isLooping: looping,
    onMutedChange: (next) => {
      setMuted(next);
      onToggleMute?.(next);
    },
    onVolumeChange: (next) => {
      setVolume(next);
      onVolumeChange?.(next);
    },
    onLoopChange: (next) => {
      setLooping(next);
      onToggleLoop?.(next);
    },
  };

  const altPanelProps = secondaryPanelProps ? {
    ...secondaryPanelProps,
    showChrome: false,
    surfaceVariant: 'bare',
    viewerPresentationMode: fitMode,
    muted,
    volume,
    isLooping: looping,
    onMutedChange: (next) => {
      setMuted(next);
      onToggleMute?.(next);
    },
    onVolumeChange: (next) => {
      setVolume(next);
      onVolumeChange?.(next);
    },
    onLoopChange: (next) => {
      setLooping(next);
      onToggleLoop?.(next);
    },
  } : null;

  const isPlaying = Boolean(primaryPanelProps?.isPlaying);
  const zoomLabel = `${Math.round(viewerZoom * 100)}%`;

  return (
    <div
      ref={rootRef}
      data-cutx-viewer-host="true"
      className="relative flex h-full min-h-0 flex-col overflow-hidden bg-[linear-gradient(180deg,#0d1116_0%,#080b0f_100%)] text-[#e8eef6]"
    >
      <div className={`min-h-0 flex-1 ${isFullscreen ? 'px-0 py-0' : 'px-6 py-4'}`}>
        <div ref={stageFrameRef} className="flex h-full w-full items-center justify-center overflow-hidden">
          <div
            className="relative shrink-0 overflow-hidden bg-transparent"
            onWheel={handleViewerWheel}
            style={{ ...stageStyle, transform: `scale(${viewerZoom})`, transformOrigin: 'center center' }}
          >
            {dualMode && altPanelProps ? (
              <div className={`grid h-full w-full grid-cols-2 ${isFullscreen ? 'gap-0 bg-transparent' : 'gap-px bg-white/6'}`}>
                <div className="relative h-full w-full overflow-hidden bg-transparent">
                  <div className="absolute inset-0 overflow-hidden">
                    <div className="absolute inset-0 origin-center">
                      <PreviewPanel {...viewerPanelProps} />
                    </div>
                  </div>
                {!isFullscreen ? <ViewerOverlay overlays={overlays} /> : null}
              </div>
              <div className="relative h-full w-full overflow-hidden bg-transparent">
                  <div className="absolute inset-0 overflow-hidden">
                    <div className="absolute inset-0 origin-center">
                      <PreviewPanel {...altPanelProps} />
                    </div>
                  </div>
                  {!isFullscreen ? <ViewerOverlay overlays={overlays} /> : null}
                </div>
              </div>
            ) : (
              <div className="relative h-full w-full overflow-hidden bg-transparent">
                <div className="absolute inset-0 overflow-hidden">
                  <div className="absolute inset-0 origin-center">
                    <PreviewPanel {...viewerPanelProps} />
                  </div>
                </div>
                {!isFullscreen ? <ViewerOverlay overlays={overlays} /> : null}
              </div>
            )}
          </div>
        </div>
      </div>

      {!isFullscreen ? (
        <div className="shrink-0 px-6 pb-2 pt-0">
          <div className="flex items-center gap-3 text-[10px] font-mono text-[#99a7ba]">
          <span className="shrink-0 tabular-nums text-[#d9e2ee]">{primaryTimecode || formatTimecode(currentFrame / Math.max(1, primaryFps), primaryFps)}</span>
            <button
              type="button"
              className="group relative h-4 flex-1 cursor-pointer appearance-none overflow-visible border-0 bg-transparent p-0 shadow-none ring-0 focus:outline-none focus:ring-0 focus-visible:outline-none focus-visible:ring-0"
              onClick={handleSeekPercent}
              aria-label="Seek viewer"
              style={VIEWER_PLAIN_BUTTON_STYLE}
            >
              <div className="absolute left-0 right-0 top-1/2 h-px -translate-y-1/2 bg-white/10" />
              <div
                className="absolute top-[1px] h-[8px] w-[10px] -translate-x-1/2 bg-[#eef4ff] transition-transform group-hover:scale-110"
                style={{ left: `${playbackPercent}%`, clipPath: 'polygon(50% 100%, 0 0, 100% 0)' }}
              />
              <div
                className="absolute top-[8px] h-[11px] w-px -translate-x-1/2 bg-[#eef4ff]/85"
                style={{ left: `${playbackPercent}%` }}
              />
            </button>
            <span className="shrink-0 tabular-nums text-[#8f9eb2]">{durationLabel}</span>
          </div>
        </div>
      ) : null}

      {!isFullscreen ? (
        <div className="shrink-0 px-6 pb-4 pt-2">
          <div className="flex flex-wrap items-center justify-center gap-1">
            <ToolbarButton title="Previous Edit" onClick={onPreviousEdit}>
              <SkipBack size={16} />
            </ToolbarButton>
            <ToolbarButton title="Previous Frame" onClick={onPreviousFrame}>
              <ChevronLeft size={16} />
            </ToolbarButton>
            <ToolbarButton title="Play / Pause" onClick={onTogglePlay} active={isPlaying} className="text-white">
              {isPlaying ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" className="ml-0.5" />}
            </ToolbarButton>
            <ToolbarButton title="Stop" onClick={onStopPlayback}>
              <Square size={13} fill="currentColor" />
            </ToolbarButton>
            <ToolbarButton title="Next Frame" onClick={onNextFrame}>
              <ChevronRight size={16} />
            </ToolbarButton>
            <ToolbarButton title="Next Edit" onClick={onNextEdit}>
              <SkipForward size={16} />
            </ToolbarButton>
            <div className="mx-1 h-6 w-px bg-[linear-gradient(180deg,rgba(79,151,255,0),rgba(79,151,255,0.85),rgba(79,151,255,0))]" />
            <ToolbarButton
              title="Loop Playback"
              active={looping}
              onClick={() => {
                const next = !looping;
                setLooping(next);
                onToggleLoop?.(next);
              }}
            >
              <Repeat size={15} />
            </ToolbarButton>
            <ToolbarButton
              title="Zoom Out"
              onClick={() => nudgeViewerZoom(-0.1)}
            >
              <ZoomOut size={15} />
            </ToolbarButton>
            <ToolbarButton
              title={zoomLabel}
              onClick={() => setViewerZoom(1)}
            >
              <RotateCcw size={15} />
            </ToolbarButton>
            <ToolbarButton
              title="Zoom In"
              onClick={() => nudgeViewerZoom(0.1)}
            >
              <ZoomIn size={15} />
            </ToolbarButton>
            <div className="relative">
              <PopupTrigger
                active={aspectMenuOpen}
                onClick={() => {
                  setAspectMenuOpen((current) => !current);
                  setGuidesMenuOpen(false);
                }}
                icon={<Ratio size={15} />}
              />
              {aspectMenuVisible ? (
                <div
                  className={`absolute bottom-[calc(100%+10px)] left-0 z-30 min-w-[168px] origin-bottom-left backdrop-blur-xl transition-[opacity,transform,filter] duration-[160ms] ease-out ${
                    aspectMenuOpen ? 'pointer-events-auto translate-y-0 scale-100 opacity-100' : 'pointer-events-none translate-y-2 scale-[0.98] opacity-0'
                  }`}
                  style={{
                    background: 'rgba(13, 17, 23, 0.36)',
                    animation: aspectMenuOpen
                      ? 'cutx-viewer-pop-in 160ms cubic-bezier(0.2, 0.9, 0.25, 1) both'
                      : 'cutx-viewer-pop-out 120ms cubic-bezier(0.4, 0, 0.2, 1) both',
                  }}
                >
                  {ASPECT_RATIO_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        setAspectPreset(preset.id);
                        setAspectMenuOpen(false);
                      }}
                      className={viewerMenuItemClass(aspectPreset === preset.id)}
                      style={VIEWER_MENU_ITEM_STYLE}
                    >
                      <span>{preset.label}</span>
                      {aspectPreset === preset.id ? <Check size={13} className="text-[#86d7ff]" /> : null}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
            <ToolbarButton title="Fit" active={fitMode === 'fit'} onClick={() => setFitMode('fit')}>
              <Monitor size={15} />
            </ToolbarButton>
            <ToolbarButton title="Crop" active={fitMode === 'crop'} onClick={() => setFitMode('crop')}>
              <Crop size={15} />
            </ToolbarButton>
            <div className="relative">
              <PopupTrigger
                active={guidesMenuOpen}
                onClick={() => {
                  setGuidesMenuOpen((current) => !current);
                  setAspectMenuOpen(false);
                }}
                icon={<Grid2X2 size={13} />}
              />
              {guidesMenuVisible ? (
                <div
                  className={`absolute bottom-[calc(100%+10px)] right-0 z-30 min-w-[178px] origin-bottom-right backdrop-blur-xl transition-[opacity,transform,filter] duration-[160ms] ease-out ${
                    guidesMenuOpen ? 'pointer-events-auto translate-y-0 scale-100 opacity-100' : 'pointer-events-none translate-y-2 scale-[0.98] opacity-0'
                  }`}
                  style={{
                    background: 'rgba(13, 17, 23, 0.36)',
                    animation: guidesMenuOpen
                      ? 'cutx-viewer-pop-in 160ms cubic-bezier(0.2, 0.9, 0.25, 1) both'
                      : 'cutx-viewer-pop-out 120ms cubic-bezier(0.4, 0, 0.2, 1) both',
                  }}
                >
                  {GUIDE_TOGGLES.map((toggle) => (
                    <button
                      key={toggle.id}
                      type="button"
                      onClick={() => setOverlays((current) => ({ ...current, [toggle.id]: !current[toggle.id] }))}
                      className={viewerMenuItemClass(overlays[toggle.id])}
                      style={VIEWER_MENU_ITEM_STYLE}
                    >
                      <span>{toggle.label}</span>
                      {overlays[toggle.id] ? <Check size={13} className="text-[#86d7ff]" /> : null}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

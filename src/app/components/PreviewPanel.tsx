import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  FileText,
  Image as ImageIcon,
  ListVideo,
  Maximize,
  Monitor,
  MousePointer2,
  Music2,
  Pause,
  Play,
  Repeat,
  SkipBack,
  SkipForward,
  Volume2,
} from 'lucide-react';
import { ImageWithFallback } from './figma/ImageWithFallback';
import { createRealtimeAudioGraph } from '../../lib/audioRealtime';
import {
  isAudioPath as isSupportedAudioPath,
  isImagePath as isSupportedImagePath,
  isSubtitlePath as isSupportedSubtitlePath,
  isVideoPath as isSupportedVideoPath,
} from '../../lib/mediaFormatSupport';
import { createTimelineTransitionRenderer } from '../../lib/timelineTransitions';
import { createGpuVideoRenderer } from '../../lib/videoRealtime';

function toLocalFileSrc(targetPath = '') {
  if (!targetPath) return '';
  return window.cinenoxDesktop?.getMediaUrl?.(targetPath) || targetPath;
}

function isImagePath(targetPath = '') {
  return isSupportedImagePath(targetPath);
}

function isVideoPath(targetPath = '') {
  return isSupportedVideoPath(targetPath);
}

function isAudioPath(targetPath = '') {
  return isSupportedAudioPath(targetPath);
}

function isSubtitlePath(targetPath = '') {
  return isSupportedSubtitlePath(targetPath);
}

function buildAppearanceEffects(appearance = null) {
  const transform = appearance?.transform || {};
  const crop = appearance?.crop || {};
  const opacity = Number(appearance?.opacity ?? 1);
  const effects = [];

  if (
    Math.abs(Number(transform.positionX) || 0) > 0.0001
    || Math.abs(Number(transform.positionY) || 0) > 0.0001
    || Math.abs((Number(transform.scaleX) || 1) - 1) > 0.0001
    || Math.abs((Number(transform.scaleY) || 1) - 1) > 0.0001
  ) {
    effects.push({
      name: 'Transform',
      enabled: true,
      params: {
        positionX: Number(transform.positionX) || 0,
        positionY: Number(transform.positionY) || 0,
        scaleX: Number(transform.scaleX) || 1,
        scaleY: Number(transform.scaleY) || 1,
      },
    });
  }

  if (Math.abs(Number(transform.rotate) || 0) > 0.0001) {
    effects.push({
      name: 'Rotate',
      enabled: true,
      params: { angle: Number(transform.rotate) || 0 },
    });
  }

  if (
    Math.abs(Number(crop.left) || 0) > 0.0001
    || Math.abs(Number(crop.right) || 0) > 0.0001
    || Math.abs(Number(crop.top) || 0) > 0.0001
    || Math.abs(Number(crop.bottom) || 0) > 0.0001
  ) {
    effects.push({
      name: 'Crop',
      enabled: true,
      params: {
        left: Number(crop.left) || 0,
        right: Number(crop.right) || 0,
        top: Number(crop.top) || 0,
        bottom: Number(crop.bottom) || 0,
      },
    });
  }

  if (opacity < 0.999) {
    effects.push({
      name: 'Opacity',
      enabled: true,
      params: { amount: opacity },
    });
  }

  return effects;
}

function absoluteElementBounds(element) {
  if (!element) return null;
  const rect = element.getBoundingClientRect();
  return {
    x: rect.left,
    y: rect.top,
    width: rect.width,
    height: rect.height,
  };
}

function ViewerToolButton({ children, onClick, title = '', active = false, accent = '#63d7d0', className = '', flat = false }) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      className={`viewer-tool-button appearance-none ${flat ? 'resolve-flat-button' : ''} ${active ? 'is-active' : ''} ${className}`}
      style={{ '--viewer-tool-accent': accent }}
    >
      {children}
    </button>
  );
}

export function PreviewPanel({
  isPlaying,
  onTogglePlay,
  onPlayStateChange,
  onTimelineClipEnded,
  selectedMedia,
  preloadMedia = null,
  playheadFrame = 0,
  seekRevision = 0,
  frameRate = 24,
  clipStartFrame = 0,
  activeClipId = null,
  linkedAudioMedia = null,
  audioMix = null,
  audioMonitoring = null,
  audioClip = null,
  videoClip = null,
  activeTransition = null,
  transitionTargetMedia = null,
  previewTime = null,
  playbackRate = 1,
  transportRate = 0,
  posterThumbnailPath = '',
  viewerRole = 'timeline',
  sourceMarks = null,
  onViewerStateChange,
  onRequestThumbnail,
  onAudioAction,
  onVideoAction,
  hoverScrubEnabled = false,
  onToggleHoverScrub,
  chromeVariant = 'default',
  showChrome = true,
  surfaceVariant = 'panel',
  viewerPresentationMode = 'fit',
  muted: controlledMuted,
  volume: controlledVolume,
  isLooping: controlledLooping,
  onMutedChange,
  onVolumeChange,
  onLoopChange,
  showDiagnostics = false,
  bottleneckMode = 'normal',
  onPlaybackDiagnostics,
}) {
  const reactRenderCountRef = useRef(0);
  reactRenderCountRef.current += 1;
  const [viewerTime, setViewerTime] = useState(0);
  const [viewerDuration, setViewerDuration] = useState(0);
  const [isLooping, setIsLooping] = useState(Boolean(controlledLooping ?? false));
  const [muted, setMuted] = useState(Boolean(controlledMuted ?? false));
  const [volume, setVolume] = useState(Number.isFinite(Number(controlledVolume)) ? Number(controlledVolume) : 1);
  const [isBuffering, setIsBuffering] = useState(false);
  const [showBufferingNotice, setShowBufferingNotice] = useState(false);
  const [playbackError, setPlaybackError] = useState('');
  const [mediaOffline, setMediaOffline] = useState(false);
  const [proxyStatus, setProxyStatus] = useState('idle');
  const [posterSrc, setPosterSrc] = useState('');
  const [preferredVideoPath, setPreferredVideoPath] = useState('');
  const [preferredTransitionPath, setPreferredTransitionPath] = useState('');
  const [playbackProfile, setPlaybackProfile] = useState(null);
  const [cacheQueuedCount, setCacheQueuedCount] = useState(0);
  const [playbackBackend, setPlaybackBackend] = useState(null);
  const [forceBrowserFallback, setForceBrowserFallback] = useState(false);
  const [forceProxyPlayback, setForceProxyPlayback] = useState(false);
  const [observedPlaybackFps, setObservedPlaybackFps] = useState(0);
  const handleMediaEnded = useCallback(() => {
    if (viewerRole === 'timeline' && activeClipId) {
      onTimelineClipEnded?.({ activeClipId });
      return;
    }
    onPlayStateChange?.(false);
  }, [activeClipId, onPlayStateChange, onTimelineClipEnded, viewerRole]);
  const viewerHostRef = useRef(null);
  const gpuCanvasRef = useRef(null);
  const imageRef = useRef(null);
  const browserVideoRef = useRef(null);
  const nextImageRef = useRef(null);
  const nextVideoRef = useRef(null);
  const audioRef = useRef(null);
  const linkedAudioRef = useRef(null);
  const progressPointerRef = useRef(null);
  const hoverSeekFrameRef = useRef(0);
  const audioContextRef = useRef(null);
  const audioGraphRef = useRef(null);
  const gpuRendererRef = useRef(null);
  const transitionRendererRef = useRef(null);
  const lastMpvPauseStateRef = useRef(null);
  const suppressMpvPauseSyncUntilRef = useRef(0);
  const lastMpvTimelineSyncRef = useRef({ at: 0, time: -1 });
  const playbackSessionRef = useRef({ playing: false, key: '' });
  const timelineClipEndGuardRef = useRef({ key: '', handled: false });
  const playRequestAtRef = useRef(0);
  const seekRequestAtRef = useRef(0);
  const lastFrameSampleRef = useRef({ at: 0, time: 0 });
  const diagnosticsFrameSampleRef = useRef({ at: 0, mediaTime: 0, presentedFrames: 0 });
  const diagnosticsRenderSampleRef = useRef({ at: 0, frames: 0, renderFps: 0 });
  const timelineFrameOrderRef = useRef({ lastAcceptedFrame: -1, staleFrames: 0 });
  const lastAppliedSeekRevisionRef = useRef(0);
  const videoFrameCallbackRef = useRef(0);
  const selectedPath = selectedMedia?.path || '';
  const selectedProxyPath = selectedMedia?.proxyPath || '';
  const preloadPath = preloadMedia?.path || '';
  const preloadProxyPath = preloadMedia?.proxyPath || '';
  const linkedAudioPath = linkedAudioMedia?.path || '';
  const transitionTargetPath = transitionTargetMedia?.path || '';
  const transitionTargetProxyPath = transitionTargetMedia?.proxyPath || '';
  const viewerIsImage = isImagePath(selectedPath);
  const viewerIsVideo = isVideoPath(selectedPath);
  const viewerIsAudio = isAudioPath(selectedPath);
  const viewerIsSubtitle = isSubtitlePath(selectedPath);
  const viewerSupportsPlayback = viewerIsVideo || viewerIsAudio;
  const normalizeTimelineFrameOrder = useCallback((frame) => {
    const safeFrame = Math.max(0, Math.round(Number(frame) || 0));
    if (viewerRole !== 'timeline') return { frame: safeFrame, staleFrames: 0, isStale: false };
    const orderState = timelineFrameOrderRef.current;
    const forwardPlayback = Number(transportRate || 0) >= 0;
    if (orderState.lastAcceptedFrame < 0) {
      orderState.lastAcceptedFrame = safeFrame;
      return { frame: safeFrame, staleFrames: orderState.staleFrames, isStale: false };
    }
    const isStale = forwardPlayback
      ? safeFrame < orderState.lastAcceptedFrame
      : safeFrame > orderState.lastAcceptedFrame;
    if (isStale) {
      orderState.staleFrames += 1;
      return { frame: orderState.lastAcceptedFrame, staleFrames: orderState.staleFrames, isStale: true };
    }
    orderState.lastAcceptedFrame = safeFrame;
    return { frame: safeFrame, staleFrames: orderState.staleFrames, isStale: false };
  }, [transportRate, viewerRole]);
  const sourceTimeForFrame = (timelineFrame = playheadFrame) => {
    const fps = Math.max(1, Number(frameRate) || 24);
    const relativeFrames = Math.max(0, Number(timelineFrame || 0) - Number(clipStartFrame || 0));
    const speed = Math.max(0.05, Number(videoClip?.speed || audioClip?.speed || 1) || 1);
    const inFrame = Math.max(0, Number(videoClip?.inFrame ?? audioClip?.inFrame ?? 0) || 0);
    const durationFrames = Math.max(1, Number(videoClip?.durationFrames ?? audioClip?.durationFrames ?? relativeFrames) || 1);
    if (videoClip?.reversed === true || audioClip?.reversed === true) {
      return Math.max(0, (inFrame + Math.max(0, durationFrames * speed - relativeFrames * speed)) / fps);
    }
    return Math.max(0, (inFrame + relativeFrames * speed) / fps);
  };
  const timelineFrameForMediaTime = (mediaTime = 0) => {
    if (viewerRole !== 'timeline' || !activeClipId) return null;
    const fps = Math.max(1, Number(frameRate) || 24);
    const speed = Math.max(0.05, Number(videoClip?.speed || audioClip?.speed || 1) || 1);
    const inFrame = Math.max(0, Number(videoClip?.inFrame ?? audioClip?.inFrame ?? 0) || 0);
    const durationFrames = Math.max(1, Number(videoClip?.durationFrames ?? audioClip?.durationFrames ?? 1) || 1);
    const sourceFrame = Math.max(0, Number(mediaTime) || 0) * fps;
    const sourceOffset = Math.max(0, (sourceFrame - inFrame) / speed);
    const relativeFrame = videoClip?.reversed === true || audioClip?.reversed === true
      ? durationFrames - sourceOffset
      : sourceOffset;
    return Math.max(
      Number(clipStartFrame) || 0,
      (Number(clipStartFrame) || 0) + Math.max(0, relativeFrame),
    );
  };
  const initialClipTime = activeClipId && frameRate ? sourceTimeForFrame(playheadFrame) : 0;
  useEffect(() => {
    timelineFrameOrderRef.current = { lastAcceptedFrame: -1, staleFrames: 0 };
  }, [activeClipId, isPlaying, viewerRole]);
  const monitoringState = audioMonitoring || {};
  const masterMeterLeft = Math.max(0, Math.min(1, audioMix?.master?.left || 0));
  const masterMeterRight = Math.max(0, Math.min(1, audioMix?.master?.right || 0));
  const playbackVolume = muted ? 0 : volume * (monitoringState.dim ? 0.5 : 1);
  const realtimeEffects = [];
  const timelineBottleneckMode = viewerRole === 'timeline' ? bottleneckMode : 'normal';
  const diagnosticsDisableTimelineLayers = timelineBottleneckMode === 'clean'
    || timelineBottleneckMode === 'raw';
  const diagnosticsRawRenderer = timelineBottleneckMode === 'raw';
  const appearanceEffects = useMemo(() => buildAppearanceEffects(videoClip?.appearance || videoClip || null), [videoClip]);
  const realtimeVideoEffects = useMemo(
    () => (diagnosticsDisableTimelineLayers ? [] : appearanceEffects),
    [appearanceEffects, diagnosticsDisableTimelineLayers],
  );
  const transitionTargetIsImage = isImagePath(transitionTargetPath);
  const transitionTargetIsVideo = isVideoPath(transitionTargetPath);
  const hasActiveTransition = !diagnosticsDisableTimelineLayers && Boolean(activeTransition?.name);
  const wantsGpuVideoPreview = (viewerIsImage || viewerIsVideo) && (realtimeVideoEffects.length > 0 || hasActiveTransition);
  const embeddedFallbackAvailable = Boolean(
    playbackBackend?.backends?.fallbackViewer?.available
    && playbackBackend?.backends?.fallbackViewer?.nativeEmbedded,
  );
  // Keep playback on the in-app browser video path until the native preview
  // bridge is verified stable for source, footage, and timeline viewers.
  const useInternalMpvPreview = false;
  const shouldUseBrowserPreview = viewerIsVideo && !useInternalMpvPreview;
  const selectedProxyReady = proxyStatus === 'ready' && Boolean(selectedProxyPath);
  const resolvedProxyPath = preferredVideoPath || (selectedProxyReady ? selectedProxyPath : '') || '';
  const proxyPlaybackReady = viewerRole === 'timeline'
    && Boolean(preferredVideoPath || selectedProxyReady)
    && Boolean(resolvedProxyPath)
    && resolvedProxyPath !== selectedPath;
  const preferProxyPlayback = forceProxyPlayback || proxyPlaybackReady;
  const useLinkedRealtimeAudio = viewerIsVideo
    && Boolean(linkedAudioPath)
    && viewerRole !== 'timeline'
    && !preferProxyPlayback;
  const resolvedSelectedVideoPath = preferProxyPlayback
    ? (resolvedProxyPath || selectedPath)
    : selectedPath;
  const resolvedTransitionVideoPath = preferredTransitionPath || transitionTargetProxyPath || transitionTargetPath;
  const resolvedPreloadVideoPath = preloadProxyPath || preloadPath;
  const playbackBackendLabel = forceBrowserFallback
    ? 'Browser Viewer'
    : (useInternalMpvPreview ? (playbackBackend?.backends?.fallbackViewer?.label || 'Fallback Viewer') : 'Browser Viewer');
  const useGpuVideoPreview = wantsGpuVideoPreview && !useInternalMpvPreview;
  const transportLabel = transportRate > 1
    ? `${transportRate}x`
    : transportRate < 0
      ? `${Math.abs(transportRate)}x Rev`
      : isPlaying
        ? `${Math.max(1, Number(playbackRate) || 1)}x`
        : 'Still';
  const profileLabel = playbackProfile?.tier ? `${playbackProfile.tier} ${playbackProfile.preferProxy ? 'Proxy' : 'Realtime'}` : '';
  const isResolveFootageChrome = chromeVariant === 'resolveFootage';
  const isBareSurface = surfaceVariant === 'bare';
  const viewerMediaShapeClass = isBareSurface ? 'rounded-none' : 'rounded-[8px]';
  const viewerMediaFitClass = viewerPresentationMode === 'crop'
    ? `block h-full w-full max-h-full max-w-full ${viewerMediaShapeClass} bg-transparent object-cover object-center`
    : `block h-full w-full max-h-full max-w-full ${viewerMediaShapeClass} bg-transparent object-contain object-center`;
  const markInSeconds = Number(sourceMarks?.inSeconds);
  const markOutSeconds = Number(sourceMarks?.outSeconds);
  const hasMarkIn = Number.isFinite(markInSeconds);
  const hasMarkOut = Number.isFinite(markOutSeconds);
  const rangeStartPercent = viewerDuration && hasMarkIn ? Math.max(0, Math.min(100, (markInSeconds / viewerDuration) * 100)) : 0;
  const rangeEndPercent = viewerDuration && hasMarkOut ? Math.max(0, Math.min(100, (markOutSeconds / viewerDuration) * 100)) : 100;
  const rangeWidthPercent = Math.max(0, rangeEndPercent - rangeStartPercent);
  const fallbackMeterMotion = viewerSupportsPlayback
    ? Math.max(0, Math.sin((viewerTime || 0) * 7.4) * 0.18 + Math.cos((viewerTime || 0) * 3.1) * 0.08 + (isPlaying ? 0.24 : 0))
    : 0;
  const fallbackMeterLevel = Math.max(0, Math.min(1, (muted ? 0 : volume) * fallbackMeterMotion));
  const displayMeterLeft = audioMix?.master
    ? masterMeterLeft
    : (viewerRole === 'timeline' ? 0 : fallbackMeterLevel);
  const displayMeterRight = audioMix?.master
    ? masterMeterRight
    : (viewerRole === 'timeline' ? 0 : Math.max(0, Math.min(1, fallbackMeterLevel * 0.88)));
  const displayDbLabel = (() => {
    const explicit = audioMix?.master?.dbRight || audioMix?.master?.dbLeft;
    if (explicit !== undefined && explicit !== null && explicit !== '') return explicit;
    const peak = Math.max(displayMeterLeft, displayMeterRight);
    if (peak <= 0.0001) return '-inf';
    return `${(20 * Math.log10(peak)).toFixed(1)} dB`;
  })();
  const viewerProgressPercent = viewerDuration
    ? Math.max(0, Math.min(100, (viewerTime / viewerDuration) * 100))
    : 0;
  const recordPlaybackMetric = (metric, value) => {
    window.cinenoxDesktop?.recordPlaybackMetric?.({
      metric,
      value,
      mediaPath: selectedPath,
      viewerRole,
      backend: playbackBackend?.currentBackend || 'fallback-viewer',
    }).catch(() => {});
  };
  const finishPlayLatencySample = () => {
    if (!playRequestAtRef.current) return;
    recordPlaybackMetric('playbackLatencyMs', performance.now() - playRequestAtRef.current);
    playRequestAtRef.current = 0;
  };
  const finishSeekLatencySample = () => {
    if (!seekRequestAtRef.current) return;
    recordPlaybackMetric('seekLatencyMs', performance.now() - seekRequestAtRef.current);
    seekRequestAtRef.current = 0;
  };
  const resumeElementPlayback = (element, fallbackError) => {
    if (!element || !isPlaying) return;
    element.play().catch(() => {
      if (element.error) setPlaybackError(fallbackError);
    });
  };

  useEffect(() => {
    setPreferredVideoPath('');
    setPreferredTransitionPath('');
    setPlaybackProfile(null);
    setCacheQueuedCount(0);
    setIsBuffering(false);
    setShowBufferingNotice(false);
    setPlaybackError('');
    setMediaOffline(false);
    setForceProxyPlayback(false);
    lastMpvPauseStateRef.current = null;
    suppressMpvPauseSyncUntilRef.current = 0;
    lastMpvTimelineSyncRef.current = { at: 0, time: -1 };
    playbackSessionRef.current = { playing: false, key: '' };
    playRequestAtRef.current = 0;
    seekRequestAtRef.current = 0;
    lastFrameSampleRef.current = { at: 0, time: 0 };
  }, [selectedPath, transitionTargetPath]);

  useEffect(() => {
    let active = true;
    const refreshBackendStatus = () => {
      window.cinenoxDesktop?.getPlaybackBackendStatus?.().then((result) => {
        if (active && result?.status === 'ready') setPlaybackBackend(result);
      }).catch(() => {});
    };
    refreshBackendStatus();
    const timer = window.setInterval(refreshBackendStatus, 5000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (!viewerIsVideo || !selectedPath || !window.cinenoxDesktop?.onPlaybackCacheEvent) return undefined;
    return window.cinenoxDesktop.onPlaybackCacheEvent((event) => {
      if (event?.type !== 'proxy') return;
      const eventSource = String(event.sourcePath || '');
      if (eventSource && eventSource !== selectedPath && eventSource !== selectedMedia?.path) return;
      if (event.status === 'ready' && event.previewPath) {
        setPreferredVideoPath(event.previewPath);
        setProxyStatus('ready');
        if (event.profile) setPlaybackProfile(event.profile);
        return;
      }
      if (event.status === 'generating') {
        setProxyStatus('generating');
        if (event.profile) setPlaybackProfile(event.profile);
        return;
      }
      if (event.status === 'failed') setProxyStatus('failed');
    });
  }, [selectedMedia?.path, selectedPath, viewerIsVideo]);

  useEffect(() => {
    let active = true;
    const statusApi = window.cinenoxDesktop?.getMediaStatus;
    const candidatePaths = [...new Set([resolvedSelectedVideoPath, selectedPath, selectedProxyPath].filter(Boolean))];
    if (!candidatePaths.length || !statusApi) return undefined;
    Promise.all(candidatePaths.map((targetPath) => statusApi(targetPath).catch(() => ({ status: 'missing', exists: false })))).then((results) => {
      if (!active) return;
      const offline = !results.some((result) => result?.status === 'ready' || result?.exists === true);
      setMediaOffline(offline);
      setPlaybackError((current) => {
        if (offline) return 'Media offline';
        return current === 'Media offline' ? '' : current;
      });
    }).catch(() => {});
    return () => {
      active = false;
    };
  }, [resolvedSelectedVideoPath, selectedPath, selectedProxyPath]);

  useEffect(() => {
    onViewerStateChange?.({
      time: viewerTime,
      duration: viewerDuration,
      role: viewerRole,
      media: selectedMedia || null,
      meterLeft: displayMeterLeft,
      meterRight: displayMeterRight,
      dbLabel: displayDbLabel,
    });
  }, [displayDbLabel, displayMeterLeft, displayMeterRight, onViewerStateChange, selectedMedia, viewerDuration, viewerRole, viewerTime]);

  useEffect(() => {
    const video = browserVideoRef.current;
    if (!video || !viewerIsVideo || !isPlaying || typeof video.requestVideoFrameCallback !== 'function') {
      return undefined;
    }

    let active = true;
    const sampleFrame = (_now, metadata = {}) => {
      if (!active) return;
      const mediaTime = Number(metadata.mediaTime ?? video.currentTime) || 0;
      setViewerTime(mediaTime);
      const previous = lastFrameSampleRef.current;
      if (previous.at && mediaTime >= previous.time) {
        const elapsedSeconds = Math.max(0.001, (performance.now() - previous.at) / 1000);
        const measuredFps = (mediaTime - previous.time) * Math.max(1, Number(frameRate) || 24) / elapsedSeconds;
        setObservedPlaybackFps((current) => current ? (current * 0.75) + (measuredFps * 0.25) : measuredFps);
      }
      lastFrameSampleRef.current = { at: performance.now(), time: mediaTime };
      finishPlayLatencySample();
      finishSeekLatencySample();
      const orderedFrame = normalizeTimelineFrameOrder(timelineFrameForMediaTime(mediaTime));
      onViewerStateChange?.({
        time: mediaTime,
        duration: video.duration || viewerDuration || 0,
        role: viewerRole,
        timelineFrame: orderedFrame.frame,
        activeClipId,
        media: selectedMedia || null,
        meterLeft: displayMeterLeft,
        meterRight: displayMeterRight,
        dbLabel: displayDbLabel,
        presentedFrames: Number(metadata.presentedFrames) || 0,
        expectedDisplayTime: Number(metadata.expectedDisplayTime) || 0,
        staleFrames: orderedFrame.staleFrames,
        displayedFrame: orderedFrame.frame,
        decodedFrame: Math.max(0, Math.round(mediaTime * Math.max(1, Number(frameRate) || 24))),
      });
      videoFrameCallbackRef.current = video.requestVideoFrameCallback(sampleFrame);
    };
    videoFrameCallbackRef.current = video.requestVideoFrameCallback(sampleFrame);

    return () => {
      active = false;
      if (videoFrameCallbackRef.current && typeof video.cancelVideoFrameCallback === 'function') {
        video.cancelVideoFrameCallback(videoFrameCallbackRef.current);
      }
      videoFrameCallbackRef.current = 0;
    };
  }, [
    activeClipId,
    audioClip,
    clipStartFrame,
    displayDbLabel,
    displayMeterLeft,
    displayMeterRight,
    frameRate,
    isPlaying,
    onViewerStateChange,
    selectedMedia,
    videoClip,
    viewerDuration,
    viewerIsVideo,
    viewerRole,
    normalizeTimelineFrameOrder,
  ]);

  useEffect(() => {
    if (viewerRole !== 'timeline' || !onPlaybackDiagnostics) return undefined;
    let active = true;
    const tick = () => {
      if (!active) return;
      const sample = diagnosticsRenderSampleRef.current;
      sample.frames += 1;
      const now = performance.now();
      if (!sample.at) sample.at = now;
      if (now - sample.at >= 1000) {
        sample.renderFps = (sample.frames * 1000) / Math.max(1, now - sample.at);
        sample.frames = 0;
        sample.at = now;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    return () => {
      active = false;
    };
  }, [onPlaybackDiagnostics, viewerRole]);

  useEffect(() => {
    const video = browserVideoRef.current;
    if (viewerRole !== 'timeline' || !viewerIsVideo || !video || !onPlaybackDiagnostics) return undefined;

    let active = true;
    let frameRequest = 0;
    const publishDiagnostics = (metadata = {}) => {
      if (!active) return;
      const now = performance.now();
      const mediaTime = Number(metadata.mediaTime ?? video.currentTime) || 0;
      const presentedFrames = Number(metadata.presentedFrames) || 0;
      const fps = Math.max(1, Number(frameRate) || 24);
      const currentFrame = Math.max(0, Math.round(mediaTime * fps));
      const orderedFrame = normalizeTimelineFrameOrder(timelineFrameForMediaTime(mediaTime) ?? currentFrame);
      const displayedFrame = orderedFrame.frame;
      const requestedFrame = Math.max(0, Math.round(Number(playheadFrame) || 0));
      const previous = diagnosticsFrameSampleRef.current;
      const elapsedSeconds = previous.at ? Math.max(0.001, (now - previous.at) / 1000) : 0;
      const timelineFps = elapsedSeconds
        ? Math.max(0, ((mediaTime - previous.mediaTime) * Math.max(1, Number(frameRate) || 24)) / elapsedSeconds)
        : 0;
      const decodeFps = elapsedSeconds && presentedFrames >= previous.presentedFrames
        ? (presentedFrames - previous.presentedFrames) / elapsedSeconds
        : 0;
      const playbackQuality = typeof video.getVideoPlaybackQuality === 'function'
        ? video.getVideoPlaybackQuality()
        : null;
      diagnosticsFrameSampleRef.current = { at: now, mediaTime, presentedFrames };
      onPlaybackDiagnostics({
        mode: timelineBottleneckMode,
        backend: diagnosticsRawRenderer ? 'raw-html-video' : 'timeline-html-video',
        timelineFps,
        decodeFps,
        renderFps: diagnosticsRenderSampleRef.current.renderFps || 0,
        reactRenderCount: reactRenderCountRef.current,
        frameQueueSize: null,
        droppedFrames: Number(playbackQuality?.droppedVideoFrames) || 0,
        totalFrames: Number(playbackQuality?.totalVideoFrames) || presentedFrames || 0,
        readyState: video.readyState,
        networkState: video.networkState,
        paused: video.paused,
        currentTime: mediaTime,
        duration: Number(video.duration) || 0,
        path: resolvedSelectedVideoPath || selectedPath,
        requestedFrame,
        currentFrame,
        decodedFrame: currentFrame,
        renderedFrame: displayedFrame,
        displayedFrame,
        playheadFrame: requestedFrame,
        playbackTime: mediaTime,
        playheadTime: requestedFrame / fps,
        staleFrames: orderedFrame.staleFrames,
      });
    };

    if (typeof video.requestVideoFrameCallback === 'function') {
      const onFrame = (_now, metadata = {}) => {
        publishDiagnostics(metadata);
        if (active) frameRequest = video.requestVideoFrameCallback(onFrame);
      };
      frameRequest = video.requestVideoFrameCallback(onFrame);
    }
    const interval = window.setInterval(() => publishDiagnostics(), 500);
    return () => {
      active = false;
      window.clearInterval(interval);
      if (frameRequest && typeof video.cancelVideoFrameCallback === 'function') {
        video.cancelVideoFrameCallback(frameRequest);
      }
    };
  }, [
    diagnosticsRawRenderer,
    frameRate,
    onPlaybackDiagnostics,
    resolvedSelectedVideoPath,
    selectedPath,
    timelineBottleneckMode,
    normalizeTimelineFrameOrder,
    viewerIsVideo,
    viewerRole,
  ]);

  useEffect(() => {
    if (!isBuffering || !isPlaying) {
      setShowBufferingNotice(false);
      return undefined;
    }
    const timer = window.setTimeout(() => {
      setShowBufferingNotice(true);
    }, 1600);
    return () => window.clearTimeout(timer);
  }, [isBuffering, isPlaying]);

  useEffect(() => {
    if (!viewerIsVideo || !window.cinenoxDesktop?.preparePlayback || !selectedPath) return undefined;
    let active = true;
    window.cinenoxDesktop.preparePlayback({
      path: selectedPath,
      audioPath: linkedAudioPath,
      preloadPaths: [preloadPath, transitionTargetPath].filter(Boolean),
    }).then((result) => {
      if (!active || !result) return;
      if (result.profile) setPlaybackProfile(result.profile);
      setCacheQueuedCount(Number(result.queued) || 0);
      if (result.profile?.preferProxy) setProxyStatus('generating');
    }).catch(() => {});
    return () => {
      active = false;
    };
  }, [viewerIsVideo, selectedPath, linkedAudioPath, preloadPath, transitionTargetPath]);

  useEffect(() => {
    let active = true;
    if (!viewerIsVideo || !selectedPath || !window.cinenoxDesktop?.getPlayablePreview) {
      setPreferredVideoPath('');
      return undefined;
    }
    window.cinenoxDesktop.getPlayablePreview(selectedPath).then((result) => {
      if (!active) return;
      if (result?.status === 'ready' && result.previewPath) {
        setPreferredVideoPath(result.previewPath);
        if (result.profile) setPlaybackProfile(result.profile);
        setProxyStatus('ready');
        if (viewerRole === 'timeline' || result.profile?.preferProxy) setForceProxyPlayback(true);
        return;
      }
      setPreferredVideoPath('');
      if (result?.status === 'failed') setProxyStatus('failed');
    }).catch(() => {});
    return () => {
      active = false;
    };
  }, [viewerIsVideo, selectedPath, selectedProxyPath, shouldUseBrowserPreview, viewerRole]);

  useEffect(() => {
    let active = true;
    if (!transitionTargetIsVideo || !transitionTargetPath || !window.cinenoxDesktop?.getPlayablePreview) {
      setPreferredTransitionPath('');
      return undefined;
    }
    window.cinenoxDesktop.getPlayablePreview(transitionTargetPath).then((result) => {
      if (!active) return;
      if (result?.status === 'ready' && result.previewPath) {
        setPreferredTransitionPath(result.previewPath);
      }
    }).catch(() => {});
    return () => {
      active = false;
    };
  }, [transitionTargetIsVideo, transitionTargetPath]);

  useEffect(() => {
    let active = true;
    setPosterSrc('');
    if (!selectedPath || viewerIsImage) return undefined;
    const resolvedPosterPath = posterThumbnailPath || selectedMedia?.thumbnailPath || selectedMedia?.thumbnail || '';
    if (resolvedPosterPath) {
      setPosterSrc(toLocalFileSrc(resolvedPosterPath));
      return undefined;
    }
    if (!onRequestThumbnail) return undefined;

    onRequestThumbnail(selectedPath).then((thumbnailPath) => {
      if (active && thumbnailPath) setPosterSrc(toLocalFileSrc(thumbnailPath));
    }).catch(() => {});

    return () => {
      active = false;
    };
  }, [onRequestThumbnail, posterThumbnailPath, selectedMedia?.thumbnail, selectedMedia?.thumbnailPath, selectedPath, viewerIsImage]);

  useEffect(() => {
    if (!useInternalMpvPreview || !window.cinenoxDesktop?.onMpvEvent) return undefined;
    return window.cinenoxDesktop.onMpvEvent((event) => {
      if (event?.sourcePath && selectedPath && event.sourcePath !== selectedPath) return;
      if (event?.type === 'ready' && event.available === false) {
        setForceBrowserFallback(true);
        setPlaybackError('');
        setIsBuffering(false);
        return;
      }
      if (event?.type === 'proxy') {
        setProxyStatus(event.status || 'idle');
        return;
      }
      if (event?.type === 'profile') {
        setPlaybackProfile(event.profile || null);
        if (event.proxyPath && event.proxyPath !== selectedPath) setPreferredVideoPath(event.proxyPath);
        return;
      }
      if (event?.type !== 'property') return;
      if (event.name === 'time-pos') {
        const nextTime = Number(event.value) || 0;
        setViewerTime(nextTime);
        finishPlayLatencySample();
        finishSeekLatencySample();
        const previous = lastFrameSampleRef.current;
        if (previous.at && isPlaying) {
          const elapsedSeconds = Math.max(0.001, (performance.now() - previous.at) / 1000);
          const mediaDelta = Math.max(0, nextTime - previous.time);
          if (mediaDelta > 0 && mediaDelta < elapsedSeconds * 0.45) recordPlaybackMetric('frameDrops', 1);
        }
        lastFrameSampleRef.current = { at: performance.now(), time: nextTime };
      }
      if (event.name === 'duration') setViewerDuration(Number(event.value) || 0);
      if (event.name === 'pause' && typeof event.value === 'boolean') {
        const previousPauseState = lastMpvPauseStateRef.current;
        lastMpvPauseStateRef.current = event.value;
        if (Date.now() < suppressMpvPauseSyncUntilRef.current || previousPauseState === event.value) return;
        if (event.value === false) onPlayStateChange?.(true);
      }
      if (event.name === 'paused-for-cache') {
        const buffering = Boolean(event.value);
        setIsBuffering(buffering);
        if (buffering) recordPlaybackMetric('bufferingEvents', 1);
      }
      if (event.name === 'cache-buffering-state') {
        const buffering = Number(event.value) < 100;
        setIsBuffering(buffering);
        if (buffering) recordPlaybackMetric('bufferingEvents', 1);
      }
      if (event.name === 'eof-reached' && event.value) handleMediaEnded();
    });
  }, [handleMediaEnded, onPlayStateChange, selectedPath, useInternalMpvPreview]);

  useEffect(() => {
    if (!useInternalMpvPreview || !viewerIsVideo || !selectedPath || !window.cinenoxDesktop?.mpvLoad || useGpuVideoPreview) {
      window.cinenoxDesktop?.mpvSetVisible?.(false);
      return undefined;
    }

    let active = true;
    setPlaybackError('');
    setIsBuffering(true);
    setProxyStatus('checking');
    lastMpvPauseStateRef.current = null;
    suppressMpvPauseSyncUntilRef.current = Date.now() + 1000;
    window.cinenoxDesktop.mpvSetVisible?.(true);
    window.cinenoxDesktop.mpvLoad({
      path: resolvedSelectedVideoPath,
      proxyPath: preferProxyPlayback ? resolvedProxyPath : '',
      preferProxy: preferProxyPlayback,
      audioPath: useLinkedRealtimeAudio ? '' : (linkedAudioPath && linkedAudioPath !== selectedPath ? linkedAudioPath : ''),
      startSeconds: initialClipTime,
      pause: !isPlaying,
      volume: useLinkedRealtimeAudio ? 0 : volume,
      muted: muted || useLinkedRealtimeAudio,
      loop: isLooping,
      speed: Math.max(0.25, Number(playbackRate) || 1),
      preloadPaths: [preloadPath, transitionTargetPath].filter(Boolean),
    }).then((result) => {
      if (!active) return;
      if (result?.status === 'proxy-generating') {
        setPlaybackError('');
        setProxyStatus('generating');
        setIsBuffering(true);
        return;
      }
      if (result?.status === 'proxy-failed') {
        setProxyStatus('failed');
        setPlaybackError('Proxy generation failed');
        setIsBuffering(false);
        return;
      }
      if (result?.status !== 'ready') {
        setForceBrowserFallback(true);
        setPlaybackError('');
        setIsBuffering(false);
        return;
      }
      setProxyStatus(result.proxyStatus || 'idle');
      if (result.profile) setPlaybackProfile(result.profile);
      setIsBuffering(false);
    }).catch(() => {
      if (!active) return;
      setForceBrowserFallback(true);
      setPlaybackError('');
      setIsBuffering(false);
    });

    return () => {
      active = false;
    };
  }, [selectedPath, selectedProxyPath, resolvedProxyPath, resolvedSelectedVideoPath, proxyPlaybackReady, preferredVideoPath, activeClipId, useLinkedRealtimeAudio, useGpuVideoPreview, useInternalMpvPreview]);

  useEffect(() => {
    if (!useInternalMpvPreview || !viewerIsVideo || !window.cinenoxDesktop?.mpvSetBounds) return undefined;
    if (useGpuVideoPreview) {
      window.cinenoxDesktop?.mpvSetVisible?.(false);
      return undefined;
    }
    const updateBounds = () => {
      const bounds = absoluteElementBounds(viewerHostRef.current);
      if (bounds) window.cinenoxDesktop.mpvSetBounds(bounds).catch(() => {});
    };
    const observer = new ResizeObserver(updateBounds);
    if (viewerHostRef.current) observer.observe(viewerHostRef.current);
    updateBounds();
    window.addEventListener('resize', updateBounds);
    window.addEventListener('scroll', updateBounds, true);
    const timer = window.setInterval(updateBounds, 500);

    return () => {
      observer.disconnect();
      window.clearInterval(timer);
      window.removeEventListener('resize', updateBounds);
      window.removeEventListener('scroll', updateBounds, true);
      window.cinenoxDesktop?.mpvSetVisible?.(false);
    };
  }, [viewerIsVideo, selectedPath, useGpuVideoPreview, useInternalMpvPreview]);

  useEffect(() => {
    const playbackKey = [
      selectedPath,
      resolvedSelectedVideoPath,
      activeClipId || 'source',
      clipStartFrame || 0,
      videoClip?.inFrame ?? audioClip?.inFrame ?? 0,
      videoClip?.speed ?? audioClip?.speed ?? 1,
      videoClip?.reversed === true || audioClip?.reversed === true ? 'reverse' : 'forward',
    ].join(':');
    const previousSession = playbackSessionRef.current;
    const shouldPrimePlayback = isPlaying && (
      previousSession.playing !== true
      || previousSession.key !== playbackKey
    );
    const shouldPausePlayback = !isPlaying && previousSession.playing === true;

    if (viewerIsVideo) {
      const browserVideo = browserVideoRef.current;
      if (browserVideo) {
        if (shouldPrimePlayback && activeClipId) {
          const relativeTime = sourceTimeForFrame(playheadFrame);
          if (Math.abs((browserVideo.currentTime || 0) - relativeTime) > 0.08) {
            browserVideo.currentTime = relativeTime;
          }
          if (useLinkedRealtimeAudio && linkedAudioRef.current && Math.abs((linkedAudioRef.current.currentTime || 0) - relativeTime) > 0.08) {
            linkedAudioRef.current.currentTime = relativeTime;
          }
        }
        if (shouldPrimePlayback) {
          playRequestAtRef.current = performance.now();
          browserVideo.play().catch(() => {
            if (browserVideo.error) setPlaybackError('Video preview unavailable');
          });
        }
        else if (shouldPausePlayback) browserVideo.pause();
      } else if (useInternalMpvPreview) {
        if (shouldPrimePlayback && activeClipId) {
          const relativeTime = sourceTimeForFrame(playheadFrame);
          setViewerTime(relativeTime);
          lastMpvTimelineSyncRef.current = { at: performance.now(), time: relativeTime };
          seekRequestAtRef.current = performance.now();
          window.cinenoxDesktop?.mpvCommand?.('seekExact', relativeTime).catch(() => {});
        }
        if (shouldPrimePlayback) {
          playRequestAtRef.current = performance.now();
          window.cinenoxDesktop?.mpvCommand?.('play').catch(() => {});
        }
        else if (shouldPausePlayback) window.cinenoxDesktop?.mpvCommand?.('pause').catch(() => {});
      }
      const linkedAudio = linkedAudioRef.current;
      if (useLinkedRealtimeAudio && linkedAudio) {
        if (shouldPrimePlayback) linkedAudio.play().catch(() => {
          if (linkedAudio.error) setPlaybackError('Linked audio preview unavailable');
        });
        else if (shouldPausePlayback) linkedAudio.pause();
      }
      playbackSessionRef.current = { playing: Boolean(isPlaying), key: playbackKey };
      return;
    }
    const audio = audioRef.current;
    if (!audio || !viewerIsAudio) return;
    if (shouldPrimePlayback) audio.play().catch(() => {
      if (audio.error) setPlaybackError('Audio preview unavailable');
    });
    else if (shouldPausePlayback) audio.pause();
    playbackSessionRef.current = { playing: Boolean(isPlaying), key: playbackKey };
  }, [isPlaying, viewerIsVideo, viewerIsAudio, useLinkedRealtimeAudio, useInternalMpvPreview, selectedPath, resolvedSelectedVideoPath, linkedAudioPath, activeClipId, clipStartFrame, videoClip, audioClip]);

  useEffect(() => {
    if (!isPlaying || !viewerIsVideo) return undefined;
    const keepAlive = window.setInterval(() => {
      const browserVideo = browserVideoRef.current;
      if (browserVideo) {
        if (browserVideo.paused && !browserVideo.ended) {
          browserVideo.play().catch(() => {});
        }
        return;
      }
      if (useInternalMpvPreview) {
        window.cinenoxDesktop?.mpvCommand?.('play').catch(() => {});
      }
    }, 900);
    return () => window.clearInterval(keepAlive);
  }, [isPlaying, viewerIsVideo, useInternalMpvPreview]);

  useEffect(() => {
    const nextMuted = monitoringState.enabled === false || monitoringState.muted === true;
    const nextVolume = Math.max(0, Math.min(1, Number(monitoringState.level ?? 1) || 1));
    setMuted(nextMuted);
    setVolume(nextVolume);
  }, [monitoringState.enabled, monitoringState.level, monitoringState.muted]);

  useEffect(() => {
    if (viewerIsVideo) {
      if (useInternalMpvPreview && !browserVideoRef.current) {
        window.cinenoxDesktop?.mpvCommand?.('volume', useLinkedRealtimeAudio ? 0 : playbackVolume).catch(() => {});
        window.cinenoxDesktop?.mpvCommand?.('mute', muted || useLinkedRealtimeAudio).catch(() => {});
      }
      if (browserVideoRef.current) {
        browserVideoRef.current.volume = useLinkedRealtimeAudio ? 0 : playbackVolume;
        browserVideoRef.current.muted = muted || useLinkedRealtimeAudio;
        browserVideoRef.current.playbackRate = Math.max(0.25, Math.min(8, Number(playbackRate) || 1));
      }
      if (useLinkedRealtimeAudio && linkedAudioRef.current) {
        linkedAudioRef.current.volume = playbackVolume;
        linkedAudioRef.current.muted = muted;
        linkedAudioRef.current.playbackRate = Math.max(0.25, Math.min(8, Number(playbackRate) || 1));
      }
      return;
    }
    if (audioRef.current) {
      audioRef.current.volume = playbackVolume;
      audioRef.current.muted = muted;
    }
  }, [playbackVolume, volume, muted, viewerIsVideo, useLinkedRealtimeAudio, useInternalMpvPreview, playbackRate]);

  useEffect(() => {
    if (!viewerIsVideo) return;
    if (browserVideoRef.current) {
      browserVideoRef.current.playbackRate = Math.max(0.25, Math.min(8, Number(playbackRate) || 1));
      return;
    }
    if (!useInternalMpvPreview || !window.cinenoxDesktop?.mpvCommand) return;
    window.cinenoxDesktop.mpvCommand('speed', Math.max(0.25, Math.min(8, Number(playbackRate) || 1))).catch(() => {});
  }, [viewerIsVideo, useInternalMpvPreview, playbackRate]);

  useEffect(() => {
    if (viewerIsVideo) {
      if (browserVideoRef.current) browserVideoRef.current.loop = isLooping;
      else if (useInternalMpvPreview) window.cinenoxDesktop?.mpvCommand?.('loop', isLooping).catch(() => {});
      if (useLinkedRealtimeAudio && linkedAudioRef.current) linkedAudioRef.current.loop = isLooping;
    } else if (audioRef.current) {
      audioRef.current.loop = isLooping;
    }
  }, [isLooping, viewerIsVideo, useLinkedRealtimeAudio, useInternalMpvPreview]);

  useEffect(() => {
    if (isPlaying || !activeClipId || !frameRate) return;
    const relativeTime = sourceTimeForFrame(playheadFrame);
    setViewerTime(relativeTime);
    lastMpvTimelineSyncRef.current = { at: 0, time: relativeTime };
    if (viewerIsVideo) {
      if (browserVideoRef.current) browserVideoRef.current.currentTime = relativeTime;
      else if (useInternalMpvPreview) window.cinenoxDesktop?.mpvCommand?.('seekExact', relativeTime).catch(() => {});
      if (useLinkedRealtimeAudio && linkedAudioRef.current) linkedAudioRef.current.currentTime = relativeTime;
    } else if (audioRef.current && viewerIsAudio) {
      audioRef.current.currentTime = relativeTime;
    }
  }, [playheadFrame, clipStartFrame, frameRate, activeClipId, isPlaying, viewerIsVideo, viewerIsAudio, useLinkedRealtimeAudio, useInternalMpvPreview, videoClip, audioClip]);

  useEffect(() => {
    if (!seekRevision || !activeClipId || !frameRate) return;
    if (lastAppliedSeekRevisionRef.current === seekRevision) return;
    lastAppliedSeekRevisionRef.current = seekRevision;
    const expectedTime = sourceTimeForFrame(playheadFrame);
    const browserVideo = browserVideoRef.current;
    const audio = viewerIsAudio ? audioRef.current : null;

    seekRequestAtRef.current = performance.now();
    setViewerTime(expectedTime);
    if (browserVideo) browserVideo.currentTime = expectedTime;
    else if (audio) audio.currentTime = expectedTime;
    else if (useInternalMpvPreview) {
      lastMpvTimelineSyncRef.current = { at: performance.now(), time: expectedTime };
      window.cinenoxDesktop?.mpvCommand?.('seekExact', expectedTime).catch(() => {});
    }
    if (useLinkedRealtimeAudio && linkedAudioRef.current) {
      linkedAudioRef.current.currentTime = expectedTime;
    }
    if (isPlaying) {
      if (browserVideo?.paused) browserVideo.play().catch(() => {});
      if (audio?.paused) audio.play().catch(() => {});
      if (useInternalMpvPreview) window.cinenoxDesktop?.mpvCommand?.('play').catch(() => {});
    }
  }, [activeClipId, frameRate, isPlaying, seekRevision, viewerIsAudio, useInternalMpvPreview, useLinkedRealtimeAudio, videoClip, audioClip]);

  useEffect(() => {
    if (!useLinkedRealtimeAudio || !linkedAudioRef.current || !isPlaying) return;
    const linkedAudio = linkedAudioRef.current;
    if (Math.abs((linkedAudio.currentTime || 0) - viewerTime) > 0.06) {
      linkedAudio.currentTime = viewerTime;
    }
  }, [viewerTime, isPlaying, useLinkedRealtimeAudio]);

  useEffect(() => {
    if (!hasActiveTransition || !nextVideoRef.current || !frameRate) return;
    const transitionStart = Number(activeTransition?.transitionStart ?? 0);
    const transitionDuration = Math.max(1, Number(activeTransition?.durationFrames) || 1);
    const transitionSeconds = transitionDuration / frameRate;
    const nextTime = Math.min(
      Math.max(0, (playheadFrame - transitionStart) / frameRate),
      transitionSeconds,
    );

    if (browserVideoRef.current) {
      const currentTime = sourceTimeForFrame(playheadFrame);
      browserVideoRef.current.currentTime = currentTime;
    }
    if (nextVideoRef.current) {
      nextVideoRef.current.currentTime = nextTime;
    }
  }, [hasActiveTransition, activeTransition, playheadFrame, clipStartFrame, frameRate, videoClip, audioClip]);

  useEffect(() => {
    const element = viewerIsAudio ? audioRef.current : (useLinkedRealtimeAudio ? linkedAudioRef.current : null);
    if (!element || (viewerIsVideo && !linkedAudioPath)) return undefined;
    if (typeof window === 'undefined' || !window.AudioContext) return undefined;
    const context = audioContextRef.current || new window.AudioContext();
    audioContextRef.current = context;
    if (context.state === 'suspended') context.resume().catch(() => {});
    audioGraphRef.current?.cleanup?.();
    audioGraphRef.current = createRealtimeAudioGraph({
      context,
      element,
      effects: realtimeEffects,
      outputGain: playbackVolume || 1,
    });
    return () => {
      audioGraphRef.current?.cleanup?.();
      audioGraphRef.current = null;
    };
  }, [viewerIsAudio, viewerIsVideo, useLinkedRealtimeAudio, linkedAudioPath, realtimeEffects, playbackVolume]);

  useEffect(() => {
    if (viewerRole !== 'timeline' || !viewerIsVideo || !activeClipId || !isPlaying || !frameRate) {
      timelineClipEndGuardRef.current = { key: '', handled: false };
      return undefined;
    }

    const currentKey = playbackSessionRef.current.key || '';
    if (timelineClipEndGuardRef.current.key !== currentKey) {
      timelineClipEndGuardRef.current = { key: currentKey, handled: false };
    }

    const durationFrames = Math.max(1, Number(videoClip?.durationFrames ?? audioClip?.durationFrames ?? 1) || 1);
    const clipEndTime = sourceTimeForFrame((Number(clipStartFrame) || 0) + durationFrames);
    const guardWindow = 1 / Math.max(1, Number(frameRate) || 24);
    if (Number.isFinite(clipEndTime) && viewerTime >= Math.max(0, clipEndTime - guardWindow)) {
      if (!timelineClipEndGuardRef.current.handled) {
        timelineClipEndGuardRef.current.handled = true;
        onTimelineClipEnded?.({ activeClipId });
      }
      return undefined;
    }

    timelineClipEndGuardRef.current.handled = false;
    return undefined;
  }, [activeClipId, audioClip?.durationFrames, clipStartFrame, frameRate, isPlaying, onTimelineClipEnded, sourceTimeForFrame, videoClip?.durationFrames, viewerIsVideo, viewerRole, viewerTime]);

  useEffect(() => {
    const source = viewerIsImage ? imageRef.current : (useGpuVideoPreview ? browserVideoRef.current : null);
    const canvas = gpuCanvasRef.current;
    if (!useGpuVideoPreview || !canvas || !source || hasActiveTransition) return undefined;
    gpuRendererRef.current?.dispose?.();
    gpuRendererRef.current = createGpuVideoRenderer(canvas, source, realtimeVideoEffects);
    return () => {
      gpuRendererRef.current?.dispose?.();
      gpuRendererRef.current = null;
    };
  }, [useGpuVideoPreview, viewerIsImage, realtimeVideoEffects, selectedPath, posterSrc, hasActiveTransition]);

  useEffect(() => {
    const canvas = gpuCanvasRef.current;
    const fromSource = viewerIsImage ? imageRef.current : browserVideoRef.current;
    const toSource = transitionTargetIsImage ? nextImageRef.current : (transitionTargetIsVideo ? nextVideoRef.current : null);
    if (!hasActiveTransition || !canvas || !fromSource) return undefined;
    transitionRendererRef.current?.dispose?.();
    transitionRendererRef.current = createTimelineTransitionRenderer(canvas, {
      fromSource,
      toSource,
      transition: activeTransition,
      getProgress: () => activeTransition?.progress || 0,
    });
    return () => {
      transitionRendererRef.current?.dispose?.();
      transitionRendererRef.current = null;
    };
  }, [hasActiveTransition, activeTransition, viewerIsImage, transitionTargetIsImage, transitionTargetIsVideo, selectedPath, transitionTargetPath]);

  const formatTimecode = (seconds) => {
    const safe = Math.max(0, Number(seconds) || 0);
    const fps = Math.max(1, Number(frameRate) || 24);
    const totalFrames = Math.round(safe * fps);
    const s = Math.floor(totalFrames / fps);
    const m = Math.floor(s / 60);
    const h = Math.floor(m / 60);
    const f = totalFrames % fps;
    return `${String(h + 1).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}:${String(f).padStart(2, '0')}`;
  };
  const displayTimecode = viewerRole === 'timeline'
    ? formatTimecode((Math.max(0, Number(playheadFrame) || 0)) / Math.max(1, Number(frameRate) || 24))
    : formatTimecode(viewerTime);

  const seekViewer = (value) => {
    const nextTime = Math.max(0, Number(value) || 0);
    seekRequestAtRef.current = performance.now();
    setViewerTime(nextTime);
    if (viewerIsVideo) {
      if (browserVideoRef.current) {
        browserVideoRef.current.currentTime = nextTime;
        if (useLinkedRealtimeAudio && linkedAudioRef.current) linkedAudioRef.current.currentTime = nextTime;
      } else if (useInternalMpvPreview) {
        window.cinenoxDesktop?.mpvCommand?.('seekExact', nextTime).catch(() => {});
      }
    } else if (audioRef.current) {
      audioRef.current.currentTime = nextTime;
    }
  };

  const stepViewer = (direction) => {
    if (viewerIsVideo) {
      if (browserVideoRef.current) {
        seekViewer(viewerTime + (direction / Math.max(1, frameRate)));
      } else if (useInternalMpvPreview) {
        window.cinenoxDesktop?.mpvCommand?.(direction > 0 ? 'frameStep' : 'frameBackStep').catch(() => {});
      }
      return;
    }
    seekViewer(viewerTime + (direction / Math.max(1, frameRate)));
  };

  const openFullscreen = () => {
    viewerHostRef.current?.requestFullscreen?.().catch(() => {});
  };

  const seekFromProgressPointer = (event) => {
    if (!viewerSupportsPlayback || !viewerDuration) return;
    const bounds = absoluteElementBounds(event.currentTarget);
    if (!bounds?.width) return;
    const ratio = Math.max(0, Math.min(1, (event.clientX - bounds.x) / bounds.width));
    seekViewer(ratio * viewerDuration);
  };

  const scheduleHoverSeek = (event) => {
    if (event.pointerType && event.pointerType !== 'mouse') return;
    if (event.buttons && event.buttons !== 0) return;
    if (!hoverScrubEnabled) return;
    if (!viewerSupportsPlayback || !viewerDuration) return;
    if (hoverSeekFrameRef.current) return;
    const target = event.currentTarget;
    const clientX = event.clientX;
    hoverSeekFrameRef.current = window.requestAnimationFrame(() => {
      hoverSeekFrameRef.current = 0;
      seekFromProgressPointer({ currentTarget: target, clientX });
    });
  };

  const handleProgressPointerDown = (event) => {
    if (event.button !== 0) return;
    progressPointerRef.current = event.pointerId;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    seekFromProgressPointer(event);
  };

  const handleProgressPointerMove = (event) => {
    if (progressPointerRef.current !== event.pointerId) return;
    seekFromProgressPointer(event);
  };

  const handleProgressPointerEnd = (event) => {
    if (progressPointerRef.current !== event.pointerId) return;
    progressPointerRef.current = null;
    event.currentTarget.releasePointerCapture?.(event.pointerId);
  };

  useEffect(() => {
    if (viewerRole !== 'source') return;
    const nextTime = Number(previewTime);
    if (!Number.isFinite(nextTime) || nextTime < 0) return;
    seekRequestAtRef.current = performance.now();
    setViewerTime(nextTime);
    if (browserVideoRef.current) {
      browserVideoRef.current.currentTime = nextTime;
    } else if (audioRef.current && viewerIsAudio) {
      audioRef.current.currentTime = nextTime;
    } else if (useInternalMpvPreview) {
      lastMpvTimelineSyncRef.current = { at: performance.now(), time: nextTime };
      window.cinenoxDesktop?.mpvCommand?.('seekExact', nextTime).catch(() => {});
    }
    if (useLinkedRealtimeAudio && linkedAudioRef.current) {
      linkedAudioRef.current.currentTime = nextTime;
    }
  }, [previewTime, useInternalMpvPreview, useLinkedRealtimeAudio, viewerIsAudio, viewerRole]);

  useEffect(() => () => {
    if (hoverSeekFrameRef.current) {
      window.cancelAnimationFrame(hoverSeekFrameRef.current);
    }
  }, []);

  const handleBrowserVideoError = (fallbackError) => {
    if (!forceProxyPlayback && (preferredVideoPath || selectedProxyPath)) {
      setForceProxyPlayback(true);
      setIsBuffering(true);
      setPlaybackError('');
      return;
    }
    setPlaybackError(fallbackError);
  };

  useEffect(() => {
    if (typeof controlledLooping === 'boolean') setIsLooping(controlledLooping);
  }, [controlledLooping]);

  useEffect(() => {
    if (typeof controlledMuted === 'boolean') setMuted(controlledMuted);
  }, [controlledMuted]);

  useEffect(() => {
    if (Number.isFinite(Number(controlledVolume))) setVolume(Math.max(0, Math.min(1, Number(controlledVolume))));
  }, [controlledVolume]);

  return (
    <div className={`${isBareSurface ? 'w-full h-full min-w-0 bg-transparent flex flex-col overflow-hidden' : 'cutx-panel w-full h-full min-w-0 bg-[#25262b] flex flex-col overflow-hidden'}`}>
      {showChrome && !isResolveFootageChrome && (
        <div className="h-9 border-b border-[#3b3d44] bg-[linear-gradient(180deg,#303138_0%,#26272d_100%)] flex items-center justify-center relative px-3">
          <div className="absolute left-3 text-[11px] tracking-[0.12em] text-[#c4c8cf] uppercase">{viewerRole === 'source' ? 'Source Viewer' : 'Timeline Viewer'}</div>
          <div className="text-[11px] text-[#edf4ff] truncate max-w-[50%] font-medium">
            {selectedMedia ? selectedMedia.name : 'Timeline 1'}
          </div>
        <div className="absolute right-2 flex items-center gap-2">
            {viewerIsVideo && proxyStatus === 'generating' && (
              <span className="text-[9px] text-[#89a0bc]">720p proxy</span>
            )}
            <ViewerToolButton
              title={hoverScrubEnabled ? 'Hover scrub enabled' : 'Hover scrub disabled'}
              accent="#4da5ff"
              className="h-6 w-6"
              active={hoverScrubEnabled}
              onClick={onToggleHoverScrub}
            >
              <MousePointer2 size={12} />
            </ViewerToolButton>
            <ViewerToolButton title="Fit viewer" accent="#63d7d0" className="h-6 px-2 text-[10px] font-semibold">
              Fit
            </ViewerToolButton>
            <ViewerToolButton title="Viewer playlist" accent="#8aa4ff" className="h-6 w-6">
              <ListVideo size={12} />
            </ViewerToolButton>
          </div>
        </div>
      )}

      <div className={`flex-1 min-h-0 flex ${showChrome ? (isResolveFootageChrome ? 'mx-0 mt-0' : 'mx-3 mt-3 gap-2') : 'mx-0 mt-0'}`}>
      <div
        ref={viewerHostRef}
        data-cutx-viewer-host="true"
        className={`flex-1 relative bg-transparent flex items-center justify-center overflow-hidden ${
          isResolveFootageChrome
            ? 'rounded-[8px] shadow-none'
            : showChrome
              ? 'rounded-[10px] border border-[#3c3d44] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.04),0_14px_34px_rgba(0,0,0,0.28)]'
              : (isBareSurface ? 'rounded-none shadow-none' : 'rounded-[10px] shadow-none')
        }`}
        onDoubleClick={openFullscreen}
        onPointerMove={scheduleHoverSeek}
        onPointerEnter={scheduleHoverSeek}
      >
        {selectedMedia ? (
          mediaOffline ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-[linear-gradient(180deg,#130d0d_0%,#090b0c_100%)]">
              <div className="w-16 h-16 rounded-full border border-[#4a2c2c] bg-[#1b1111] flex items-center justify-center text-[#f1b5b5]">
                <AlertTriangle size={28} />
              </div>
              <div className="mt-4 text-[13px] font-semibold tracking-[0.18em] text-[#ffb6b6] uppercase">Media Offline</div>
              <div className="mt-2 text-[11px] text-[#d4b0b0]">{selectedMedia.name}</div>
            </div>
          ) : (
          viewerIsImage ? (
            useGpuVideoPreview ? (
              <>
                <img
                  ref={imageRef}
                  src={toLocalFileSrc(selectedPath) || selectedMedia?.img}
                  alt="Preview"
                  className="hidden"
                  onLoad={() => gpuRendererRef.current?.dispose?.()}
                />
                {transitionTargetIsImage && (
                  <img
                    ref={nextImageRef}
                    src={toLocalFileSrc(transitionTargetPath)}
                    alt=""
                    className="hidden"
                  />
                )}
                {transitionTargetIsVideo && (
                  <video
                    ref={nextVideoRef}
                    src={toLocalFileSrc(transitionTargetPath)}
                    preload="none"
                    className="hidden"
                    playsInline
                    muted
                    onError={() => setPlaybackError('Transition target preview unavailable')}
                  />
                )}
                <canvas ref={gpuCanvasRef} className="absolute inset-0 h-full w-full" />
              </>
            ) : (
              <ImageWithFallback
                src={toLocalFileSrc(selectedPath) || selectedMedia?.img}
                alt="Preview"
                className={viewerMediaFitClass}
              />
            )
          ) : viewerIsVideo ? (
            useInternalMpvPreview ? (
              <div className="absolute inset-0 bg-transparent" aria-hidden="true" />
            ) : useGpuVideoPreview ? (
              <>
                <video
                  ref={browserVideoRef}
                  src={toLocalFileSrc(resolvedSelectedVideoPath)}
                  preload="metadata"
                  className="hidden"
                  playsInline
                  muted={muted || useLinkedRealtimeAudio}
                  onLoadedMetadata={(event) => setViewerDuration(event.currentTarget.duration || 0)}
                  onLoadedData={() => {
                    setIsBuffering(false);
                    setPlaybackError('');
                    resumeElementPlayback(browserVideoRef.current, 'GPU video preview unavailable');
                  }}
                  onCanPlay={() => {
                    setIsBuffering(false);
                    setPlaybackError('');
                    resumeElementPlayback(browserVideoRef.current, 'GPU video preview unavailable');
                  }}
                  onTimeUpdate={(event) => {
                    setViewerTime(event.currentTarget.currentTime || 0);
                    finishSeekLatencySample();
                  }}
                  onWaiting={() => {
                    if (isPlaying) {
                      setIsBuffering(true);
                      recordPlaybackMetric('bufferingEvents', 1);
                    }
                  }}
                  onPlaying={() => {
                    setIsBuffering(false);
                    finishPlayLatencySample();
                  }}
                  onEnded={handleMediaEnded}
                  onError={() => handleBrowserVideoError('GPU video preview unavailable')}
                />
                {transitionTargetIsVideo && (
                  <video
                    ref={nextVideoRef}
                    src={toLocalFileSrc(resolvedTransitionVideoPath)}
                    preload="none"
                    className="hidden"
                    playsInline
                    muted
                    onError={() => setPlaybackError('Transition target preview unavailable')}
                  />
                )}
                {transitionTargetIsImage && (
                  <img
                    ref={nextImageRef}
                    src={toLocalFileSrc(transitionTargetPath)}
                    alt=""
                    className="hidden"
                  />
                )}
                <canvas ref={gpuCanvasRef} className="absolute inset-0 h-full w-full" />
              </>
            ) : (
              <video
                ref={browserVideoRef}
                src={toLocalFileSrc(resolvedSelectedVideoPath)}
                poster={posterSrc || undefined}
                preload="auto"
                className={viewerMediaFitClass}
                playsInline
                muted={muted || useLinkedRealtimeAudio}
                onLoadedMetadata={(event) => setViewerDuration(event.currentTarget.duration || 0)}
                onLoadedData={() => {
                  setIsBuffering(false);
                  setPlaybackError('');
                  resumeElementPlayback(browserVideoRef.current, 'Video preview unavailable');
                }}
                onCanPlay={() => {
                  setIsBuffering(false);
                  setPlaybackError('');
                  resumeElementPlayback(browserVideoRef.current, 'Video preview unavailable');
                }}
                onTimeUpdate={(event) => {
                  setViewerTime(event.currentTarget.currentTime || 0);
                  finishSeekLatencySample();
                }}
                onWaiting={() => {
                  if (isPlaying) {
                    setIsBuffering(true);
                    recordPlaybackMetric('bufferingEvents', 1);
                  }
                }}
                onPlaying={() => {
                  setIsBuffering(false);
                  finishPlayLatencySample();
                }}
                onEnded={handleMediaEnded}
                onError={() => handleBrowserVideoError('Video preview unavailable')}
              />
            )
          ) : viewerIsAudio ? (
            <div className="w-full h-full flex flex-col items-center justify-center gap-4 bg-[linear-gradient(180deg,#101315_0%,#090b0c_100%)]">
              <audio
                ref={audioRef}
                src={toLocalFileSrc(selectedPath)}
                preload="auto"
                onLoadedData={() => {
                  setIsBuffering(false);
                  resumeElementPlayback(audioRef.current, 'Audio preview unavailable');
                }}
                onCanPlay={() => {
                  setIsBuffering(false);
                  resumeElementPlayback(audioRef.current, 'Audio preview unavailable');
                }}
                onLoadedMetadata={(event) => setViewerDuration(event.currentTarget.duration || 0)}
                onTimeUpdate={(event) => {
                  setViewerTime(event.currentTarget.currentTime || 0);
                  finishSeekLatencySample();
                }}
                onWaiting={() => {
                  if (isPlaying) {
                    setIsBuffering(true);
                    recordPlaybackMetric('bufferingEvents', 1);
                  }
                }}
                onPlaying={() => {
                  setIsBuffering(false);
                  finishPlayLatencySample();
                }}
                onEnded={handleMediaEnded}
                onError={() => setPlaybackError('Audio preview unavailable')}
              />
              <div className="w-16 h-16 rounded-full border border-[#2a3234] bg-[#171a1c] flex items-center justify-center text-[#e4ebea]">
                <Music2 size={26} />
              </div>
              <div className="text-center">
                <div className="text-[#e4ebea] text-[14px] font-medium">{selectedMedia.name}</div>
                <div className="text-[#8a9494] text-[10px]">Audio preview</div>
              </div>
            </div>
          ) : viewerIsSubtitle ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[linear-gradient(180deg,#101315_0%,#090b0c_100%)] text-center">
              <div className="w-16 h-16 rounded-full border border-[#2a3234] bg-[#171a1c] flex items-center justify-center text-[#e4ebea]">
                <FileText size={24} />
              </div>
              <div>
                <div className="text-[#e4ebea] text-[14px] font-medium">{selectedMedia.name}</div>
                <div className="text-[#8a9494] text-[10px]">Subtitle source loaded</div>
              </div>
            </div>
          ) : (
            <div className="absolute inset-0 flex items-center justify-center bg-[#101315]">
              <ImageIcon size={52} strokeWidth={1.5} className="text-[#a1a6a7]" />
            </div>
          ))
        ) : (
          <div className="absolute inset-0 flex items-center justify-center">
            <ImageIcon size={52} strokeWidth={1.5} className="text-[#a1a6a7]" />
          </div>
        )}

        {useLinkedRealtimeAudio && (
          <audio
            ref={linkedAudioRef}
            src={toLocalFileSrc(linkedAudioPath)}
            preload="metadata"
            className="hidden"
            onLoadedData={() => resumeElementPlayback(linkedAudioRef.current, 'Linked audio preview unavailable')}
            onCanPlay={() => resumeElementPlayback(linkedAudioRef.current, 'Linked audio preview unavailable')}
            onError={() => setPlaybackError('Linked audio preview unavailable')}
          />
        )}

        {!useInternalMpvPreview && viewerIsVideo && resolvedPreloadVideoPath && resolvedPreloadVideoPath !== preloadPath && isVideoPath(resolvedPreloadVideoPath) && (
          <video
            src={toLocalFileSrc(resolvedPreloadVideoPath)}
            preload="metadata"
            className="hidden"
            playsInline
            muted
            aria-hidden="true"
          />
        )}

        {(showBufferingNotice || playbackError) && viewerSupportsPlayback && (
          <div className="absolute left-3 top-3 rounded-sm border border-[#2a3234] bg-black/72 px-2 py-1 text-[10px] text-[#dfe7e5]">
            {playbackError || 'Buffering preview...'}
          </div>
        )}
        {useGpuVideoPreview && (
          <div className="absolute left-3 top-3 rounded-sm border border-[#2a3234] bg-black/72 px-2 py-1 text-[10px] text-[#dfe7e5]">
            {hasActiveTransition ? `${activeTransition?.name || 'Transition'} Preview` : 'GPU FX Preview'}
          </div>
        )}
        {viewerRole === 'timeline' && timelineBottleneckMode !== 'normal' && (
          <div className="absolute right-3 top-3 rounded-sm border border-[#30434a] bg-black/72 px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#86f0d1]">
            Bottleneck {timelineBottleneckMode}
          </div>
        )}
        {showChrome && !isResolveFootageChrome && (
          <div className="absolute inset-0 pointer-events-none rounded-[10px] ring-1 ring-inset ring-white/5" />
        )}
      </div>
      </div>

      {showChrome && (
        <div
          className={`${viewerSupportsPlayback ? 'cursor-pointer' : ''} ${isResolveFootageChrome ? 'mx-0 mt-0 h-4' : 'mx-3 mt-2 h-5'}`}
          onPointerDown={handleProgressPointerDown}
          onPointerMove={(event) => {
            handleProgressPointerMove(event);
            scheduleHoverSeek(event);
          }}
          onPointerEnter={scheduleHoverSeek}
          onPointerUp={handleProgressPointerEnd}
          onPointerCancel={handleProgressPointerEnd}
        >
          <div className="relative top-1/2 h-[4px] -translate-y-1/2 overflow-visible rounded-full bg-[#3a3b42]">
          {viewerRole === 'source' && (hasMarkIn || hasMarkOut) && (
            <div
              className="absolute top-0 h-full rounded-full bg-[#7fd8de]/28"
              style={{ left: `${rangeStartPercent}%`, width: `${rangeWidthPercent}%` }}
            />
          )}
          {viewerRole === 'source' && hasMarkIn && (
            <div className="absolute -top-[5px] h-[14px] w-[2px] -translate-x-1/2 bg-[#7dff9c]" style={{ left: `${rangeStartPercent}%` }} />
          )}
          {viewerRole === 'source' && hasMarkOut && (
            <div className="absolute -top-[5px] h-[14px] w-[2px] -translate-x-1/2 bg-[#f0d06a]" style={{ left: `${rangeEndPercent}%` }} />
          )}
          {viewerSupportsPlayback && (
            <div
              className="absolute top-1/2 z-10 h-[18px] w-[12px] -translate-x-1/2 -translate-y-1/2 pointer-events-none"
              style={{ left: `${viewerProgressPercent}%` }}
            >
              <div className={`absolute left-1/2 top-0 h-[6px] w-[12px] -translate-x-1/2 ${viewerRole === 'timeline' ? 'bg-[#4f97ff]' : 'bg-[#d9dee7]'}`} style={{ clipPath: 'polygon(0 0, 100% 0, 50% 100%)' }} />
              <div className={`absolute left-1/2 top-[5px] h-[13px] w-[2px] -translate-x-1/2 rounded-full ${viewerRole === 'timeline' ? 'bg-[#4f97ff] shadow-[0_0_8px_rgba(79,151,255,0.55)]' : 'bg-[#d9dee7] shadow-[0_0_6px_rgba(217,222,231,0.35)]'}`} />
            </div>
          )}
          </div>
        </div>
      )}

      {showChrome && (
        <div className={`flex shrink-0 items-center ${isResolveFootageChrome ? 'h-10 px-0 bg-transparent' : 'h-12 justify-between border-t border-[#45464d] bg-[#2a2a30] px-4'}`}>
        <div className={`${isResolveFootageChrome ? 'hidden' : 'w-[140px] text-[12px]'} text-[#e4ebea] font-mono`}>
          {isResolveFootageChrome ? (
            <>
              <div className="flex h-3 items-end gap-[2px]">
                {[displayMeterLeft, displayMeterRight].map((level, index) => (
                  <div key={index} className="flex h-3 w-[3px] items-end overflow-hidden rounded-[1px] bg-[#17181c]">
                    <div
                      className="w-full bg-[linear-gradient(180deg,#ff644a_0%,#e3ca56_28%,#7ed37a_100%)] transition-[height] duration-150"
                      style={{ height: `${Math.max(level <= 0.001 ? 0 : 2, level * 100)}%` }}
                    />
                  </div>
                ))}
              </div>
              <span className="text-[#9196a0]">▾</span>
              <span>{displayTimecode}</span>
            </>
          ) : (
            displayTimecode
          )}
        </div>

        <div className={`flex flex-1 items-center justify-center ${isResolveFootageChrome ? 'gap-2' : 'gap-3'}`}>
          <ViewerToolButton title="Previous frame" accent="#8aa4ff" flat={isResolveFootageChrome} className={isResolveFootageChrome ? 'h-6 w-6 text-[#aeb4bd]' : 'h-7 w-7'} onClick={() => stepViewer(-1)}>
            <SkipBack size={16} fill="currentColor" />
          </ViewerToolButton>
          <ViewerToolButton title="Step back" accent="#8aa4ff" flat={isResolveFootageChrome} className={isResolveFootageChrome ? 'h-6 w-6 text-[#aeb4bd]' : 'h-7 w-7'} onClick={() => seekViewer(Math.max(0, viewerTime - 1))}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><polygon points="24,12 0,24 0,0" /></svg>
          </ViewerToolButton>
          <ViewerToolButton title={isPlaying ? 'Pause' : 'Play'} accent="#ff5a4d" flat={isResolveFootageChrome} className={isResolveFootageChrome ? 'h-7 w-7 text-[#cfd3d9]' : 'h-8 w-8'} onClick={onTogglePlay}>
            {isPlaying ? <Pause size={14} fill="currentColor" /> : <Play size={14} fill="currentColor" className="ml-0.5" />}
          </ViewerToolButton>
          <ViewerToolButton title="Step forward" accent="#8aa4ff" flat={isResolveFootageChrome} className={isResolveFootageChrome ? 'h-6 w-6 text-[#aeb4bd]' : 'h-7 w-7'} onClick={() => seekViewer(viewerTime + 1)}>
            <SkipForward size={16} fill="currentColor" />
          </ViewerToolButton>
          <ViewerToolButton title="Loop playback" accent="#63d7d0" flat={isResolveFootageChrome} active={isLooping} className={isResolveFootageChrome ? 'h-6 w-6 text-[#aeb4bd]' : 'h-7 w-7'} onClick={() => {
            const nextLoop = !isLooping;
            setIsLooping(nextLoop);
            onLoopChange?.(nextLoop);
          }}>
            <Repeat size={14} />
          </ViewerToolButton>
        </div>

        <div className={`${isResolveFootageChrome ? 'hidden' : 'flex items-center justify-end gap-3 w-[272px]'}`}>
          {!isResolveFootageChrome && (
            <>
              <div className="flex h-7 items-end gap-[3px]">
                {[displayMeterLeft, displayMeterRight].map((level, index) => (
                  <div key={index} className="flex h-7 w-[5px] items-end rounded-[2px] bg-[#111215] border border-[#3a3b42] overflow-hidden">
                    <div
                      className="w-full rounded-[1px] bg-[linear-gradient(180deg,#ff644a_0%,#e3ca56_28%,#7ed37a_100%)] transition-[height] duration-150"
                      style={{ height: `${Math.max(level <= 0.001 ? 0 : 6, level * 100)}%` }}
                    />
                  </div>
                ))}
              </div>
              <div className="w-[48px] text-right text-[10px] font-mono text-[#babec7]">{displayDbLabel}</div>
            </>
          )}
          {!isResolveFootageChrome && viewerSupportsPlayback && (
            <input
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={muted ? 0 : volume}
              onChange={(event) => {
                const nextVolume = Number(event.target.value);
                setVolume(nextVolume);
                setMuted(nextVolume <= 0.01);
                onVolumeChange?.(nextVolume);
                onMutedChange?.(nextVolume <= 0.01);
                onAudioAction?.('monitoring', {
                  updates: {
                    level: nextVolume,
                    muted: nextVolume <= 0.01,
                    enabled: true,
                  },
                });
              }}
              className={`${isResolveFootageChrome ? 'w-[58px]' : 'w-[72px]'} accent-[#d4d7da]`}
            />
          )}
          <ViewerToolButton
            title="Mute monitor"
            active={muted}
            accent="#63d7d0"
            flat={isResolveFootageChrome}
            className={isResolveFootageChrome ? 'h-6 w-6' : 'h-7 w-7'}
            onClick={() => {
              const nextMuted = !muted;
              setMuted(nextMuted);
              onMutedChange?.(nextMuted);
              onAudioAction?.('monitoring', {
                updates: {
                  muted: nextMuted,
                  enabled: !nextMuted,
                },
              });
            }}
          >
            <Volume2 size={14} />
          </ViewerToolButton>
          {!isResolveFootageChrome && viewerSupportsPlayback && (
            <input
              type="range"
              min="0"
              max={viewerDuration || 0}
              step="0.01"
              value={Math.min(viewerTime, viewerDuration || 0)}
              onChange={(event) => seekViewer(event.target.value)}
              className={`${isResolveFootageChrome ? 'w-[64px]' : 'w-[84px]'} accent-[#d4d7da]`}
            />
          )}
          {!isResolveFootageChrome && (
            <ViewerToolButton title="Reset viewer" accent="#8aa4ff" className={isResolveFootageChrome ? 'h-6 w-6' : 'h-7 w-7'} onClick={() => seekViewer(0)}>
              <Monitor size={14} />
            </ViewerToolButton>
          )}
          {!isResolveFootageChrome && (
            <ViewerToolButton title="Fullscreen viewer" accent="#63d7d0" className={isResolveFootageChrome ? 'h-6 w-6' : 'h-7 w-7'} onClick={openFullscreen}>
              <Maximize size={14} />
            </ViewerToolButton>
          )}
        </div>
        </div>
      )}

      {showChrome && (!isResolveFootageChrome || showDiagnostics) && (
        <div className={`${showDiagnostics ? 'h-6' : 'h-8'} border-t border-[#3b3d44] bg-[#232328] flex items-center justify-between px-4 text-[9px] text-[#aeb3bc] shrink-0`}>
          <div className="flex items-center gap-2">
            {profileLabel && <span className="text-[#6f7b7d]">{profileLabel}</span>}
            <span className="text-[#6f7b7d]">{transportLabel}</span>
            {showDiagnostics ? <span className="text-[#8f969f]">FPS {isPlaying ? observedPlaybackFps.toFixed(1) : '0.0'}</span> : null}
            {showDiagnostics ? <span className="text-[#8f969f]">Dropped {Number(playbackBackend?.metrics?.frameDrops) || 0}</span> : null}
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[#6f7b7d]">
              {proxyStatus === 'ready'
                ? 'Proxy Ready'
                : proxyStatus === 'generating'
                  ? 'Background Cache'
                  : 'GPU Decode'}
            </span>
            <span className="text-[#6f7b7d]">{playbackBackendLabel}</span>
            {!!cacheQueuedCount && <span className="text-[#6f7b7d]">{cacheQueuedCount} queued</span>}
            <span className="text-[#b3b7bf]">{displayDbLabel}</span>
          </div>
        </div>
      )}
    </div>
  );
}

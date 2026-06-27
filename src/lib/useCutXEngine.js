import { useCallback, useMemo, useState } from 'react';
import {
  addEffect,
  addMarker,
  addTimelineTrack,
  addTransition,
  applyAudioCrossfade,
  assignTrackAudioBus,
  appendClip,
  attachClipAudio,
  closeNestedTimeline,
  closeGapAtFrame,
  createMediaPoolBin,
  createAudioBus,
  createBatchRenderJobDescriptors,
  createCompoundTimelineClip,
  createCutXProject,
  createTimeline,
  createOtioLikeTimeline,
  createRenderJob,
  createTextClip,
  clearTimelineRange,
  addClipMarker,
  deleteGapAtFrame,
  deleteClip,
  deleteClipMarker,
  deleteClipSelection,
  deleteEmptyTimelineTracks,
  deleteMarker,
  deleteTimeline,
  deleteTimelineTrack,
  detachClipAudio,
  duplicateClip,
  duplicateClipTo,
  duplicateTimeline,
  extractTimelineRange,
  flattenCompoundClip,
  freezeFrameClip,
  hydrateCutXProject,
  importMedia,
  insertSubtitleAssetClips,
  insertClip,
  joinThroughEdit,
  liftTimelineRange,
  mergeAudioClips,
  moveClip,
  moveClipSelection,
  moveAudioEffect,
  moveVideoEffect,
  nudgePlayhead,
  overwriteClip,
  placeClip,
  pasteClipSnapshot,
  rebuildTimelineCache,
  removeMediaAsset,
  removeAudioEffect,
  removeRenderJob,
  removeTransition,
  removeVideoEffect,
  renameTimelineTrack,
  renameTimeline,
  replaceClip,
  replaceClipAudio,
  reverseClip,
  rippleDeleteClip,
  rollEditClip,
  serializeCutXProject,
  setAudioAutomationLane,
  setAudioBusMix,
  setAudioMonitoring,
  setPlayheadFrame,
  setClipAppearance,
  setClipAudioMix,
  setClipKeyframeValue,
  setTimelineTrackColor,
  setTimelineTrackHeight,
  resizeTimelineTrackPair,
  setTimelineRange,
  setTimelineRangeMark,
  reorderTimelineTrack,
  setClipSpeed,
  setTimelineZoom,
  sourceEditClip,
  exportTimelineSubtitles,
  setTrackAudioMix,
  slideClip,
  slipClip,
  splitClip,
  splitClipAtFrames,
  rateStretchClip,
  renameClip,
  syncAudioClip,
  tickRenderQueue,
  toggleTimelineOption,
  toggleTrackState,
  toggleMediaFavorite,
  toggleClipKeyframe,
  toggleClipFlag,
  toggleClipEnabled,
  trimClip,
  updateRenderJob,
  updateAudioEffect,
  updateTransition,
  updateVideoEffect,
  updateTimelineSettings,
  updateMediaAsset,
  updateClipMarker,
  updateMarker,
  queueBatchRenderJobs,
  repairTimelineTrackLayout,
  renameMediaPoolBin,
  deleteMediaPoolBin,
  openNestedTimeline,
  openTimeline,
  assignMediaToBin,
  moveMediaPoolBin,
} from './cutxEngine';

function withHistory(current, setState, recipe) {
  setState((state) => {
    const project = recipe(state.project);
    return {
      ...state,
      project,
      past: [...state.past.slice(-80), current(state)],
      future: [],
    };
  });
}

function snapshot(state) {
  return {
    project: state.project,
    selectedClipId: state.selectedClipId,
    selectedClipIds: state.selectedClipIds,
    selectedTool: state.selectedTool,
    lastAction: state.lastAction,
  };
}

export function useCutXEngine(initialMedia) {
  const [state, setState] = useState(() => ({
    project: createCutXProject({ name: 'CiNENOX Feature Cut', preset: 'Cinema', media: initialMedia }),
    selectedClipId: null,
    selectedClipIds: [],
    selectedTool: 'Selection Tool',
    lastAction: 'Project ready',
    past: [],
    future: [],
    clipboard: [],
  }));

  const selectedClip = useMemo(() => {
    for (const track of state.project.timeline.tracks) {
      const clip = track.clips.find((item) => item.id === state.selectedClipId);
      if (clip) return clip;
    }
    return null;
  }, [state.project, state.selectedClipId]);

  const selectedAsset = useMemo(() => {
    if (!selectedClip?.assetId) return null;
    return (state.project.globalMediaPool?.assets || []).find((asset) => asset.id === selectedClip.assetId) || null;
  }, [selectedClip, state.project.globalMediaPool?.assets]);

  const timelineLength = useMemo(() => (
    state.project.timeline.tracks.reduce((max, track) => (
      Math.max(max, ...(Array.isArray(track.clips) ? track.clips : []).map((clip) => clip.startFrame + clip.durationFrames), 0)
    ), 0)
  ), [state.project]);

  const selectClip = useCallback((clip, mode = {}) => {
    setState((current) => {
      if (!clip?.id) {
        return {
          ...current,
          selectedClipId: null,
          selectedClipIds: [],
          lastAction: 'Selection cleared',
        };
      }

      let selectedClipIds = [clip.id];
      if (mode.multi) {
        selectedClipIds = current.selectedClipIds.includes(clip.id)
          ? current.selectedClipIds.filter((id) => id !== clip.id)
          : [...current.selectedClipIds, clip.id];
      }

      return {
        ...current,
        selectedClipId: clip.id,
        selectedClipIds,
        lastAction: `Selected ${clip.name}`,
      };
    });
  }, []);

  const selectAllClips = useCallback(() => {
    setState((current) => {
      const clipIds = current.project.timeline.tracks.flatMap((track) => track.clips.map((clip) => clip.id));
      return {
        ...current,
        selectedClipId: clipIds[0] || null,
        selectedClipIds: clipIds,
        lastAction: clipIds.length ? `Selected ${clipIds.length} clips` : 'Selection cleared',
      };
    });
  }, []);

  const deselectAll = useCallback(() => {
    setState((current) => ({
      ...current,
      selectedClipId: null,
      selectedClipIds: [],
      lastAction: 'Selection cleared',
    }));
  }, []);

  const selectClipIds = useCallback((clipIds = [], primaryId = null, label = 'Selection updated') => {
    setState((current) => {
      const nextIds = Array.from(new Set((clipIds || []).filter(Boolean)));
      return {
        ...current,
        selectedClipId: primaryId || nextIds[0] || null,
        selectedClipIds: nextIds,
        lastAction: label,
      };
    });
  }, []);

  const setTool = useCallback((toolName) => {
    setState((current) => ({ ...current, selectedTool: toolName, lastAction: `${toolName} armed` }));
  }, []);

  const runProjectAction = useCallback((label, recipe) => {
    setState((current) => {
      const project = recipe(current.project);
      return {
        ...current,
        project,
        lastAction: label,
        past: [...current.past.slice(-80), snapshot(current)],
        future: [],
      };
    });
  }, []);

  const runProjectViewAction = useCallback((label, recipe) => {
    setState((current) => ({
      ...current,
      project: recipe(current.project),
      lastAction: label,
    }));
  }, []);

  const actions = useMemo(() => ({
    importMedia: (items) => runProjectAction('Media imported', (project) => importMedia(project, items)),
    createMediaBin: (name, options = {}) => runProjectAction('Media bin created', (project) => createMediaPoolBin(project, name, options)),
    renameMediaBin: (binId, name) => runProjectAction('Media bin renamed', (project) => renameMediaPoolBin(project, binId, name)),
    deleteMediaBin: (binId) => runProjectAction('Media bin deleted', (project) => deleteMediaPoolBin(project, binId)),
    moveMediaBin: (binId, parentId = '', index = null) => runProjectAction('Media bin moved', (project) => moveMediaPoolBin(project, binId, parentId, index)),
    moveMediaToBin: (assetId, binId = '') => runProjectAction('Media bin updated', (project) => assignMediaToBin(project, assetId, binId)),
    insert: (assetId, trackId = 'V1', frame = 120) => runProjectAction('Insert edit complete', (project) => insertClip(project, assetId, trackId, frame)),
    place: (assetId, trackId = 'V1', frame = 120, options = {}) => runProjectAction('Clip placed', (project) => placeClip(project, assetId, trackId, frame, options)),
    overwrite: (assetId, trackId = 'V1', frame = 120) => runProjectAction('Overwrite edit complete', (project) => overwriteClip(project, assetId, trackId, frame)),
    append: (assetId, trackId = 'V1') => runProjectAction('Append edit complete', (project) => appendClip(project, assetId, trackId)),
    repairTrackLayout: () => runProjectAction('Timeline track layout repaired', (project) => repairTimelineTrackLayout(project)),
    sourceEdit: (options = {}) => runProjectAction('Source edit complete', (project) => sourceEditClip(project, options)),
    replace: (assetId) => {
      if (!state.selectedClipId) return;
      runProjectAction('Replace edit complete', (project) => replaceClip(project, state.selectedClipId, assetId));
    },
    split: (frame = undefined, clipIdOverride = null) => {
      const targetClipId = clipIdOverride || state.selectedClipId;
      if (!targetClipId) return;
      runProjectAction('Split clip complete', (project) => splitClip(project, targetClipId, frame));
    },
    splitAtFrames: (clipId, frames = []) => {
      if (!clipId || !Array.isArray(frames) || !frames.length) return;
      runProjectAction('AI clip split complete', (project) => splitClipAtFrames(project, clipId, frames));
    },
    rippleDelete: () => {
      const targetIds = state.selectedClipIds.length ? state.selectedClipIds : [state.selectedClipId].filter(Boolean);
      if (!targetIds.length) return;
      runProjectAction('Ripple delete complete', (project) => deleteClipSelection(project, targetIds, true));
      setState((current) => ({ ...current, selectedClipId: null, selectedClipIds: [] }));
    },
    deleteSelected: () => {
      const targetIds = state.selectedClipIds.length ? state.selectedClipIds : [state.selectedClipId].filter(Boolean);
      if (!targetIds.length) return;
      runProjectAction('Clip deleted', (project) => deleteClipSelection(project, targetIds, false));
      setState((current) => ({ ...current, selectedClipId: null, selectedClipIds: [] }));
    },
    duplicateSelected: () => {
      if (!state.selectedClipId) return;
      runProjectAction('Clip duplicated', (project) => duplicateClip(project, state.selectedClipId));
    },
    duplicateClipTo: (clipId, deltaFrames = 0, targetTrackId = null) => {
      if (!clipId) return;
      runProjectAction('Clip duplicated', (project) => duplicateClipTo(project, clipId, deltaFrames, targetTrackId));
    },
    renameSelected: (name) => {
      if (!state.selectedClipId || !name) return;
      runProjectAction('Clip renamed', (project) => renameClip(project, state.selectedClipId, name));
    },
    toggleSelectedEnabled: () => {
      if (!state.selectedClipId) return;
      runProjectAction('Clip enabled state changed', (project) => toggleClipEnabled(project, state.selectedClipId));
    },
    freezeSelected: () => {
      if (!state.selectedClipId) return;
      runProjectAction('Freeze frame created', (project) => freezeFrameClip(project, state.selectedClipId));
    },
    reverseSelected: () => {
      if (!state.selectedClipId) return;
      runProjectAction('Clip direction changed', (project) => reverseClip(project, state.selectedClipId));
    },
    setSelectedSpeed: (speedPercent) => {
      if (!state.selectedClipId) return;
      runProjectAction('Clip speed changed', (project) => setClipSpeed(project, state.selectedClipId, speedPercent));
    },
    setClipSpeed: (clipId, speedPercent) => {
      if (!clipId) return;
      runProjectAction('Clip speed changed', (project) => setClipSpeed(project, clipId, speedPercent));
    },
    setSelectedClipAppearance: (updates = {}) => {
      if (!state.selectedClipId) return;
      runProjectAction('Clip appearance updated', (project) => setClipAppearance(project, state.selectedClipId, updates));
    },
    setClipAppearance: (clipId, updates = {}) => {
      if (!clipId) return;
      runProjectAction('Clip appearance updated', (project) => setClipAppearance(project, clipId, updates));
    },
    setSelectedClipAudio: (updates) => {
      if (!state.selectedClipId) return;
      runProjectAction('Clip audio updated', (project) => setClipAudioMix(project, state.selectedClipId, updates));
    },
    setClipAudio: (clipId, updates) => {
      if (!clipId) return;
      runProjectAction('Clip audio updated', (project) => setClipAudioMix(project, clipId, updates));
    },
    setSelectedAutomationKeyframe: (lane = 'volume', value = 1, frame = state.project.timeline.playheadFrame || 0) => {
      if (!state.selectedClipId) return;
      runProjectAction('Automation keyframe updated', (project) => setClipKeyframeValue(project, state.selectedClipId, frame, lane, value));
    },
    setClipAutomationKeyframe: (clipId, lane = 'volume', value = 1, frame = state.project.timeline.playheadFrame || 0) => {
      if (!clipId) return;
      runProjectAction('Automation keyframe updated', (project) => setClipKeyframeValue(project, clipId, frame, lane, value));
    },
    toggleSelectedFlag: (color = '#f0d06a', label = 'Flagged') => {
      if (!state.selectedClipId) return;
      runProjectAction('Clip flag updated', (project) => toggleClipFlag(project, state.selectedClipId, color, label));
    },
    syncSelectedAudio: (referenceClipId = null, frame = null) => {
      if (!state.selectedClipId) return;
      runProjectAction('Audio synced', (project) => syncAudioClip(project, state.selectedClipId, referenceClipId, frame));
    },
    syncAudioClip: (clipId, referenceClipId = null, frame = null) => {
      if (!clipId) return;
      runProjectAction('Audio synced', (project) => syncAudioClip(project, clipId, referenceClipId, frame));
    },
    applySelectedCrossfade: (durationFrames = 12) => {
      if (!state.selectedClipId) return;
      runProjectAction('Audio crossfade applied', (project) => applyAudioCrossfade(project, state.selectedClipId, durationFrames));
    },
    applyClipCrossfade: (clipId, durationFrames = 12) => {
      if (!clipId) return;
      runProjectAction('Audio crossfade applied', (project) => applyAudioCrossfade(project, clipId, durationFrames));
    },
    copySelected: () => {
      setState((current) => {
        const selectedIds = new Set(current.selectedClipIds.length ? current.selectedClipIds : [current.selectedClipId].filter(Boolean));
        const clipboard = current.project.timeline.tracks.flatMap((track) => (
          track.clips
            .filter((clip) => selectedIds.has(clip.id))
            .map((clip) => ({ trackId: track.id, clip: JSON.parse(JSON.stringify(clip)) }))
        ));
        return {
          ...current,
          clipboard,
          lastAction: clipboard.length ? `${clipboard.length} clip${clipboard.length === 1 ? '' : 's'} copied` : 'Nothing to copy',
        };
      });
    },
    cutSelected: () => {
      if (!state.selectedClipId) return;
      setState((current) => {
        const selectedIds = new Set(current.selectedClipIds.length ? current.selectedClipIds : [current.selectedClipId].filter(Boolean));
        const clipboard = current.project.timeline.tracks.flatMap((track) => (
          track.clips
            .filter((clip) => selectedIds.has(clip.id))
            .map((clip) => ({ trackId: track.id, clip: JSON.parse(JSON.stringify(clip)) }))
        ));
        let nextProject = current.project;
        [...selectedIds].forEach((clipId) => {
          nextProject = deleteClip(nextProject, clipId);
        });
        return {
          ...current,
          project: nextProject,
          clipboard,
          selectedClipId: null,
          selectedClipIds: [],
          past: [...current.past.slice(-80), snapshot(current)],
          future: [],
          lastAction: `${clipboard.length} clip${clipboard.length === 1 ? '' : 's'} cut`,
        };
      });
    },
    paste: (frame) => {
      if (!state.clipboard.length) return;
      runProjectAction('Clips pasted', (project) => pasteClipSnapshot(project, state.clipboard, frame));
    },
    addTitle: () => runProjectAction('Title clip created', (project) => createTextClip(project, 'V1', Math.max(0, timelineLength - 120), 'CutX Title')),
    addTitleVariant: (variant = 'title', text = 'CutX Title', trackId = 'V1', startFrame = Math.max(0, timelineLength - 120), options = {}) => (
      runProjectAction(`${variant} clip created`, (project) => createTextClip(project, trackId, startFrame, text, { ...options, variant }))
    ),
    insertSubtitleAsset: (assetId, subtitleText, options = {}) => {
      if (!assetId || !subtitleText) return;
      runProjectAction('Subtitle clips created', (project) => insertSubtitleAssetClips(project, assetId, subtitleText, options));
    },
    exportSubtitles: (options = {}) => exportTimelineSubtitles(state.project, options),
    addMarker: (frame = state.project.timeline.playheadFrame ?? Math.max(24, timelineLength - 72), message = 'Review this edit point') => (
      runProjectAction('Timeline marker added', (project) => addMarker(project, frame, message))
    ),
    updateMarker: (markerId, updates = {}) => {
      if (!markerId) return;
      runProjectAction('Timeline marker updated', (project) => updateMarker(project, markerId, updates));
    },
    deleteMarker: (markerId) => {
      if (!markerId) return;
      runProjectAction('Timeline marker deleted', (project) => deleteMarker(project, markerId));
    },
    addClipMarker: (clipId, frameOffset = 0, message = 'Clip marker') => {
      if (!clipId) return;
      runProjectAction('Clip marker added', (project) => addClipMarker(project, clipId, frameOffset, message));
    },
    updateClipMarker: (clipId, markerId, updates = {}) => {
      if (!clipId || !markerId) return;
      runProjectAction('Clip marker updated', (project) => updateClipMarker(project, clipId, markerId, updates));
    },
    deleteClipMarker: (clipId, markerId) => {
      if (!clipId || !markerId) return;
      runProjectAction('Clip marker deleted', (project) => deleteClipMarker(project, clipId, markerId));
    },
    addEffect: (name = 'Transform', params = {}) => {
      if (!state.selectedClipId) return;
      runProjectAction(`${name} applied`, (project) => addEffect(project, state.selectedClipId, name, params));
    },
    addClipEffect: (clipId, name = 'Transform', params = {}) => {
      if (!clipId) return;
      runProjectAction(`${name} applied`, (project) => addEffect(project, clipId, name, params));
    },
    addAudioEffect: (name = 'Compressor', params = {}) => {
      if (!state.selectedClipId) return;
      runProjectAction(`${name} applied`, (project) => addEffect(project, state.selectedClipId, name, params));
    },
    addClipAudioEffect: (clipId, name = 'Compressor', params = {}) => {
      if (!clipId) return;
      runProjectAction(`${name} applied`, (project) => addEffect(project, clipId, name, params));
    },
    updateSelectedAudioEffect: (effectId, updates) => {
      if (!state.selectedClipId || !effectId) return;
      runProjectAction('Audio effect updated', (project) => updateAudioEffect(project, state.selectedClipId, effectId, updates));
    },
    moveSelectedAudioEffect: (effectId, direction = 'down') => {
      if (!state.selectedClipId || !effectId) return;
      runProjectAction('Audio effect reordered', (project) => moveAudioEffect(project, state.selectedClipId, effectId, direction));
    },
    updateClipAudioEffect: (clipId, effectId, updates) => {
      if (!clipId || !effectId) return;
      runProjectAction('Audio effect updated', (project) => updateAudioEffect(project, clipId, effectId, updates));
    },
    moveClipAudioEffect: (clipId, effectId, direction = 'down') => {
      if (!clipId || !effectId) return;
      runProjectAction('Audio effect reordered', (project) => moveAudioEffect(project, clipId, effectId, direction));
    },
    removeSelectedAudioEffect: (effectId) => {
      if (!state.selectedClipId || !effectId) return;
      runProjectAction('Audio effect removed', (project) => removeAudioEffect(project, state.selectedClipId, effectId));
    },
    removeClipAudioEffect: (clipId, effectId) => {
      if (!clipId || !effectId) return;
      runProjectAction('Audio effect removed', (project) => removeAudioEffect(project, clipId, effectId));
    },
    updateSelectedVideoEffect: (effectId, updates) => {
      if (!state.selectedClipId || !effectId) return;
      runProjectAction('Video effect updated', (project) => updateVideoEffect(project, state.selectedClipId, effectId, updates));
    },
    moveSelectedVideoEffect: (effectId, direction = 'down') => {
      if (!state.selectedClipId || !effectId) return;
      runProjectAction('Video effect reordered', (project) => moveVideoEffect(project, state.selectedClipId, effectId, direction));
    },
    updateClipVideoEffect: (clipId, effectId, updates) => {
      if (!clipId || !effectId) return;
      runProjectAction('Video effect updated', (project) => updateVideoEffect(project, clipId, effectId, updates));
    },
    moveClipVideoEffect: (clipId, effectId, direction = 'down') => {
      if (!clipId || !effectId) return;
      runProjectAction('Video effect reordered', (project) => moveVideoEffect(project, clipId, effectId, direction));
    },
    removeSelectedVideoEffect: (effectId) => {
      if (!state.selectedClipId || !effectId) return;
      runProjectAction('Video effect removed', (project) => removeVideoEffect(project, state.selectedClipId, effectId));
    },
    removeClipVideoEffect: (clipId, effectId) => {
      if (!clipId || !effectId) return;
      runProjectAction('Video effect removed', (project) => removeVideoEffect(project, clipId, effectId));
    },
    moveSelectedClip: (deltaFrames, targetTrackId = null) => {
      if (!state.selectedClipId) return;
      runProjectAction('Clip moved', (project) => (
        state.selectedClipIds.length > 1
          ? moveClipSelection(project, state.selectedClipIds, deltaFrames, state.selectedClipId, targetTrackId)
          : moveClip(project, state.selectedClipId, deltaFrames, targetTrackId)
      ));
    },
    moveClip: (clipId, deltaFrames, targetTrackId = null) => {
      if (!clipId) return;
      runProjectAction('Clip moved', (project) => moveClip(project, clipId, deltaFrames, targetTrackId));
    },
    moveSelection: (clipIds = [], deltaFrames = 0, primaryClipId = null, targetTrackId = null) => {
      const targetClipIds = clipIds.length ? clipIds : (state.selectedClipIds.length ? state.selectedClipIds : [state.selectedClipId].filter(Boolean));
      if (!targetClipIds.length) return;
      runProjectAction('Selection moved', (project) => moveClipSelection(project, targetClipIds, deltaFrames, primaryClipId || state.selectedClipId, targetTrackId));
    },
    trimSelectedClipStart: (deltaFrames, ripple = false) => {
      if (!state.selectedClipId) return;
      runProjectAction('Clip trimmed', (project) => trimClip(project, state.selectedClipId, 'start', deltaFrames, ripple));
    },
    trimSelectedClipEnd: (deltaFrames, ripple = false) => {
      if (!state.selectedClipId) return;
      runProjectAction('Clip trimmed', (project) => trimClip(project, state.selectedClipId, 'end', deltaFrames, ripple));
    },
    trimClip: (clipId, edge, deltaFrames, ripple = false) => {
      if (!clipId) return;
      runProjectAction('Clip trimmed', (project) => trimClip(project, clipId, edge, deltaFrames, ripple));
    },
    rollSelectedClip: (deltaFrames) => {
      if (!state.selectedClipId) return;
      runProjectAction('Roll edit complete', (project) => rollEditClip(project, state.selectedClipId, deltaFrames));
    },
    rollClip: (clipId, deltaFrames) => {
      if (!clipId) return;
      runProjectAction('Roll edit complete', (project) => rollEditClip(project, clipId, deltaFrames));
    },
    slipSelectedClip: (deltaFrames) => {
      if (!state.selectedClipId) return;
      runProjectAction('Slip edit complete', (project) => slipClip(project, state.selectedClipId, deltaFrames));
    },
    slipClip: (clipId, deltaFrames) => {
      if (!clipId) return;
      runProjectAction('Slip edit complete', (project) => slipClip(project, clipId, deltaFrames));
    },
    slideSelectedClip: (deltaFrames) => {
      if (!state.selectedClipId) return;
      runProjectAction('Slide edit complete', (project) => slideClip(project, state.selectedClipId, deltaFrames));
    },
    slideClip: (clipId, deltaFrames) => {
      if (!clipId) return;
      runProjectAction('Slide edit complete', (project) => slideClip(project, clipId, deltaFrames));
    },
    rateStretchSelectedClip: (deltaFrames) => {
      if (!state.selectedClipId) return;
      runProjectAction('Rate stretch complete', (project) => rateStretchClip(project, state.selectedClipId, deltaFrames));
    },
    rateStretchClip: (clipId, deltaFrames) => {
      if (!clipId) return;
      runProjectAction('Rate stretch complete', (project) => rateStretchClip(project, clipId, deltaFrames));
    },
    deleteGap: (frame) => runProjectAction('Gap deleted', (project) => deleteGapAtFrame(project, frame ?? project.timeline.playheadFrame ?? 0)),
    closeGap: (frame) => runProjectAction('Gap closed', (project) => closeGapAtFrame(project, frame ?? project.timeline.playheadFrame ?? 0)),
    liftRange: (inFrame = null, outFrame = null) => runProjectAction('Timeline range lifted', (project) => liftTimelineRange(project, inFrame, outFrame)),
    extractRange: (inFrame = null, outFrame = null) => runProjectAction('Timeline range extracted', (project) => extractTimelineRange(project, inFrame, outFrame)),
    joinThroughEdit: (clipId = null) => {
      const targetClipId = clipId || state.selectedClipId;
      if (!targetClipId) return;
      runProjectAction('Through edit joined', (project) => joinThroughEdit(project, targetClipId));
    },
    detachAudio: (clipId = null) => {
      const targetClipId = clipId || state.selectedClipId;
      if (!targetClipId) return;
      runProjectAction('Audio detached', (project) => detachClipAudio(project, targetClipId));
    },
    attachAudio: (clipIds = null) => {
      const targetClipIds = clipIds || (state.selectedClipIds.length ? state.selectedClipIds : [state.selectedClipId].filter(Boolean));
      if (targetClipIds.length < 2) return;
      runProjectAction('Audio attached', (project) => attachClipAudio(project, targetClipIds));
    },
    mergeAudio: (clipIds = null) => {
      const targetClipIds = clipIds || (state.selectedClipIds.length ? state.selectedClipIds : [state.selectedClipId].filter(Boolean));
      if (targetClipIds.length < 2) return;
      runProjectAction('Audio merged', (project) => mergeAudioClips(project, targetClipIds));
    },
    replaceAudio: (clipId = null, audioAssetId = null) => {
      const targetClipId = clipId || state.selectedClipId;
      if (!targetClipId) return;
      runProjectAction('Audio replaced', (project) => replaceClipAudio(project, targetClipId, audioAssetId));
    },
    addTransition: (name = 'Cross Dissolve') => {
      if (!state.selectedClipId) return;
      runProjectAction(`${name} transition applied`, (project) => addTransition(project, state.selectedClipId, name));
    },
    addClipTransition: (clipId, name = 'Cross Dissolve', durationFrames = 24) => {
      if (!clipId) return;
      runProjectAction(`${name} transition applied`, (project) => addTransition(project, clipId, name, durationFrames));
    },
    updateSelectedTransition: (transitionId, updates) => {
      if (!state.selectedClipId) return;
      runProjectAction('Transition updated', (project) => updateTransition(project, state.selectedClipId, transitionId, updates));
    },
    updateClipTransition: (clipId, transitionId, updates) => {
      if (!clipId || !transitionId) return;
      runProjectAction('Transition updated', (project) => updateTransition(project, clipId, transitionId, updates));
    },
    removeSelectedTransition: (transitionId = null) => {
      if (!state.selectedClipId) return;
      runProjectAction('Transition removed', (project) => removeTransition(project, state.selectedClipId, transitionId));
    },
    removeClipTransition: (clipId, transitionId = null) => {
      if (!clipId) return;
      runProjectAction('Transition removed', (project) => removeTransition(project, clipId, transitionId));
    },
    setPlayhead: (frame) => runProjectViewAction('Playhead moved', (project) => setPlayheadFrame(project, frame)),
    setRange: (inFrame, outFrame) => runProjectAction('Timeline range updated', (project) => setTimelineRange(project, inFrame, outFrame)),
    clearRange: () => runProjectAction('Timeline range cleared', (project) => clearTimelineRange(project)),
    setRangeMark: (edge, frame) => runProjectAction(`Mark ${edge} set`, (project) => setTimelineRangeMark(project, edge, frame)),
    nudgePlayhead: (deltaFrames) => runProjectAction('Playhead nudged', (project) => nudgePlayhead(project, deltaFrames)),
    setZoom: (zoom) => runProjectViewAction('Timeline zoom updated', (project) => setTimelineZoom(project, zoom)),
    toggleTimelineOption: (option) => runProjectViewAction(`${option} toggled`, (project) => toggleTimelineOption(project, option)),
    toggleTrackState: (trackId, stateKey) => runProjectAction(`${trackId} ${stateKey} toggled`, (project) => toggleTrackState(project, trackId, stateKey)),
    addTrack: (type) => runProjectAction(`${type === 'audio' ? 'Audio' : 'Video'} track added`, (project) => addTimelineTrack(project, type)),
    setTrackAudioMix: (trackId, updates) => runProjectAction(`${trackId} audio mix updated`, (project) => setTrackAudioMix(project, trackId, updates)),
    assignTrackAudioBus: (trackId, busId) => runProjectAction(`${trackId} routed to ${busId}`, (project) => assignTrackAudioBus(project, trackId, busId)),
    createAudioBus: (name = 'New Bus') => runProjectAction('Audio bus created', (project) => createAudioBus(project, name)),
    setAudioBusMix: (busId, updates) => runProjectAction(`${busId} mix updated`, (project) => setAudioBusMix(project, busId, updates)),
    setAudioMonitoring: (updates) => runProjectAction('Monitoring updated', (project) => setAudioMonitoring(project, updates)),
    setAudioAutomationLane: (lane) => runProjectViewAction('Automation lane changed', (project) => setAudioAutomationLane(project, lane)),
    deleteEmptyTracks: () => runProjectAction('Empty tracks deleted', (project) => deleteEmptyTimelineTracks(project)),
    deleteTrack: (trackId) => setState((current) => {
      const removedClipIds = new Set(
        current.project.timeline.tracks.find((track) => track.id === trackId)?.clips?.map((clip) => clip.id) || [],
      );
      const nextProject = deleteTimelineTrack(current.project, trackId);
      const remainingSelectedIds = current.selectedClipIds.filter((clipId) => !removedClipIds.has(clipId));
      return {
        ...current,
        project: nextProject,
        selectedClipId: removedClipIds.has(current.selectedClipId) ? (remainingSelectedIds[0] || null) : current.selectedClipId,
        selectedClipIds: remainingSelectedIds,
        lastAction: `${trackId} deleted`,
        past: [...current.past.slice(-80), snapshot(current)],
        future: [],
      };
    }),
    renameTrack: (trackId, name) => runProjectAction(`${trackId} renamed`, (project) => renameTimelineTrack(project, trackId, name)),
    renameTimeline: (timelineId, name) => runProjectAction(`${timelineId} renamed`, (project) => renameTimeline(project, timelineId, name)),
    reorderTrack: (trackId, targetTrackId) => {
      if (!trackId || !targetTrackId || trackId === targetTrackId) return;
      runProjectAction(`${trackId} reordered`, (project) => reorderTimelineTrack(project, trackId, targetTrackId));
    },
    setTrackColor: (trackId, color) => runProjectAction(`${trackId} color updated`, (project) => setTimelineTrackColor(project, trackId, color)),
    setTrackHeight: (trackId, height) => runProjectAction(`${trackId} height updated`, (project) => setTimelineTrackHeight(project, trackId, height)),
    resizeTrackPair: (upperTrackId, upperHeight, lowerTrackId, lowerHeight) => runProjectAction(
      `${upperTrackId}/${lowerTrackId} resized`,
      (project) => resizeTimelineTrackPair(project, upperTrackId, upperHeight, lowerTrackId, lowerHeight),
    ),
    updateTimelineSettings: (updates) => runProjectAction('Timeline settings updated', (project) => updateTimelineSettings(project, updates)),
    rebuildCache: () => runProjectAction('Timeline cache rebuilt', (project) => rebuildTimelineCache(project)),
    createCompound: (clipIds, name = 'Compound Clip') => runProjectAction('Compound clip created', (project) => createCompoundTimelineClip(project, clipIds, name)),
    flattenCompound: (clipId = null) => {
      const targetClipId = clipId || state.selectedClipId;
      if (!targetClipId) return;
      runProjectAction('Compound clip flattened', (project) => flattenCompoundClip(project, targetClipId));
    },
    duplicateTimeline: (name = null) => runProjectAction('Timeline duplicated', (project) => duplicateTimeline(project, name)),
    createTimeline: (name = null) => runProjectAction('Timeline created', (project) => createTimeline(project, name)),
    deleteTimeline: (timelineId = null) => runProjectAction('Timeline deleted', (project) => deleteTimeline(project, timelineId)),
    openTimeline: (timelineId) => runProjectViewAction('Timeline opened', (project) => openTimeline(project, timelineId)),
    openNestedTimeline: (clipId) => runProjectViewAction('Nested timeline opened', (project) => openNestedTimeline(project, clipId)),
    closeNestedTimeline: () => runProjectViewAction('Returned to parent timeline', (project) => closeNestedTimeline(project)),
    toggleKeyframe: (clipId, frame, lane = null, value = null) => runProjectAction('Keyframe toggled', (project) => toggleClipKeyframe(project, clipId, frame, lane, value)),
    toggleFavorite: (assetId) => runProjectAction('Media favorite toggled', (project) => toggleMediaFavorite(project, assetId)),
    updateAsset: (assetId, updates) => runProjectAction('Media metadata updated', (project) => updateMediaAsset(project, assetId, updates)),
    removeAsset: (assetId) => runProjectAction('Media removed from project', (project) => removeMediaAsset(project, assetId)),
    queueRender: (preset = 'YouTube') => runProjectAction('Render queued', (project) => createRenderJob(project, preset)),
    queueBatchRender: (options = {}) => runProjectAction('Batch render queued', (project) => queueBatchRenderJobs(project, options)),
    createBatchRenderDescriptors: (options = {}) => createBatchRenderJobDescriptors(state.project, options),
    updateRenderJob: (jobId, updates) => runProjectAction('Render queue updated', (project) => updateRenderJob(project, jobId, updates)),
    removeRenderJob: (jobId) => runProjectAction('Render removed', (project) => removeRenderJob(project, jobId)),
    tickRender: () => runProjectAction('Render queue updated', (project) => tickRenderQueue(project)),
    scrubPlayhead: (frame) => setState((current) => {
      return {
        ...current,
        project: {
          ...current.project,
          timeline: {
            ...current.project.timeline,
            playheadFrame: Math.max(0, Math.round(Number(frame) || 0)),
          },
        },
      };
    }),
  }), [runProjectAction, runProjectViewAction, state.selectedClipId, state.selectedClipIds, state.clipboard, state.project, state.project.timeline.playheadFrame, timelineLength]);

  const undo = useCallback(() => {
    setState((current) => {
      const previous = current.past[current.past.length - 1];
      if (!previous) return current;
      return {
        ...current,
        ...previous,
        past: current.past.slice(0, -1),
        future: [snapshot(current), ...current.future.slice(0, 80)],
        lastAction: 'Undo',
      };
    });
  }, []);

  const redo = useCallback(() => {
    setState((current) => {
      const next = current.future[0];
      if (!next) return current;
      return {
        ...current,
        ...next,
        past: [...current.past.slice(-80), snapshot(current)],
        future: current.future.slice(1),
        lastAction: 'Redo',
      };
    });
  }, []);

  const saveProject = useCallback(() => {
    const serialized = serializeCutXProject(state.project);
    try {
      localStorage.setItem('cinenox.autosave.project.cnx', serialized);
      setState((current) => ({ ...current, lastAction: '.cnx project autosaved' }));
    } catch {
      setState((current) => ({ ...current, lastAction: 'Autosave blocked by browser storage' }));
    }
    return serialized;
  }, [state.project]);

  const serializeProject = useCallback(() => serializeCutXProject(state.project), [state.project]);

  const restoreProject = useCallback((source, label = 'Project restored') => {
    setState((current) => {
      try {
        const project = hydrateCutXProject(source);
        return {
          ...current,
          project,
          selectedClipId: null,
          selectedClipIds: [],
          clipboard: [],
          past: [],
          future: [],
          lastAction: label,
        };
      } catch {
        return {
          ...current,
          lastAction: 'Project recovery failed',
        };
      }
    });
  }, []);

  const downloadProjectFile = useCallback(async () => {
    const serialized = saveProject();
    if (typeof window !== 'undefined' && window.cinenoxDesktop?.saveProject) {
      const result = await window.cinenoxDesktop.saveProject({
        name: state.project.name,
        data: serialized,
      });
      setState((current) => ({
        ...current,
        lastAction: result?.canceled ? '.cnx save canceled' : `.cnx saved${result?.path ? ` · ${result.path}` : ''}`,
      }));
      return serialized;
    }
    if (typeof document === 'undefined' || typeof URL === 'undefined' || typeof Blob === 'undefined') {
      return serialized;
    }
    const safeName = state.project.name.replace(/[^a-z0-9_-]+/gi, '_');
    const blob = new Blob([serialized], { type: 'application/vnd.cinenox.project+json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${safeName}.cnx`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setState((current) => ({ ...current, lastAction: '.cnx project file exported' }));
    return serialized;
  }, [saveProject, state.project.name]);

  const interchange = useMemo(() => createOtioLikeTimeline(state.project), [state.project]);

  return {
    ...state,
    selectedClip,
    selectedAsset,
    timelineLength,
    interchange,
    canUndo: state.past.length > 0,
    canRedo: state.future.length > 0,
    selectClip,
    selectAllClips,
    selectClipIds,
    deselectAll,
    setTool,
    actions,
    undo,
    redo,
    saveProject,
    serializeProject,
    restoreProject,
    downloadProjectFile,
  };
}

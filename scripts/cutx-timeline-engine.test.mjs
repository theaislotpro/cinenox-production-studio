import assert from 'node:assert/strict';
import {
  addEffect,
  addTimelineTrack,
  addTransition,
  applyAudioCrossfade,
  attachClipAudio,
  assignTrackAudioBus,
  appendClip,
  createMediaPoolBin,
  deleteMediaPoolBin,
  closeNestedTimeline,
  closeGapAtFrame,
  createAudioBus,
  createBatchRenderJobDescriptors,
  createCompoundTimelineClip,
  createCutXProject,
  createTimeline,
  createRenderJob,
  createRenderJobDescriptor,
  createTextClip,
  deleteTimelineTrack,
  deleteClipSelection,
  detachClipAudio,
  evaluateTimelineAudio,
  evaluateTimelineTransition,
  duplicateTimeline,
  duplicateClipTo,
  extractTimelineRange,
  flattenCompoundClip,
  GLOBAL_MEDIA_MODULES,
  hydrateCutXProject,
  importMedia,
  joinThroughEdit,
  liftTimelineRange,
  mergeAudioClips,
  moveClip,
  moveClipSelection,
  openNestedTimeline,
  rebuildTimelineCache,
  removeAudioEffect,
  removeTransition,
  renameTimelineTrack,
  renameMediaPoolBin,
  reorderTimelineTrack,
  removeRenderJob,
  replaceClipAudio,
  reverseClip,
  exportTimelineSubtitles,
  insertSubtitleAssetClips,
  parseSubtitleText,
  setAudioAutomationLane,
  setAudioBusMix,
  setAudioMonitoring,
  setClipAudioMix,
  setClipKeyframeValue,
  setClipSpeed,
  sourceEditClip,
  serializeCutXProject,
  setPlayheadFrame,
  setTrackAudioMix,
  setTimelineRange,
  setTimelineTrackColor,
  setTimelineZoom,
  splitClip,
  moveMediaPoolBin,
  syncAudioClip,
  toggleClipKeyframe,
  toggleClipFlag,
  trimClip,
  updateRenderJob,
  updateTransition,
  updateAudioEffect,
  updateMediaAsset,
  updateTimelineSettings,
  updateVideoEffect,
  removeVideoEffect,
} from '../src/lib/cutxEngine.js';

const sampleMedia = [
  { name: 'Scene_A_01.mov', type: 'video', path: '/media/Scene_A_01.mov', duration: '00:00:12:00', hasAudio: true },
  { name: 'Scene_A_02.mov', type: 'video', path: '/media/Scene_A_02.mov', duration: '00:00:08:00', hasAudio: true },
  { name: 'Scene_A_03.mov', type: 'video', path: '/media/Scene_A_03.mov', duration: '00:00:06:00', hasAudio: true },
  { name: 'VO_Main.wav', type: 'audio', path: '/media/VO_Main.wav', duration: '00:00:20:00' },
];

let project = createCutXProject({ name: 'Timeline Engine Test', media: sampleMedia });
project = createTimeline(project, 'Timeline 1');
project = appendClip(project, project.globalMediaPool.assets.find((asset) => asset.kind === 'video').id, 'V1');
project = addTimelineTrack(project, 'video');
project = addTimelineTrack(project, 'audio');
const initialVersion = project.version;

let seededFullDurationProject = createCutXProject({
  name: 'Seed Full Duration Test',
  media: [{ name: 'Full_Length_Source.mp4', type: 'video', path: '/media/Full_Length_Source.mp4', durationSeconds: 51 }],
});
const seededFullDurationAsset = seededFullDurationProject.globalMediaPool.assets[0];
seededFullDurationProject = appendClip(seededFullDurationProject, seededFullDurationAsset.id, 'V1');
assert.equal(
  seededFullDurationProject.timeline.tracks.find((track) => track.id === 'V1')?.clips[0]?.durationFrames,
  seededFullDurationAsset.durationFrames,
  'timeline append should import the full original source duration instead of demo-shortening it',
);

let binProject = createCutXProject({ name: 'Media Bin Test', media: sampleMedia });
binProject = createMediaPoolBin(binProject, 'Day 01');
const day01Bin = binProject.globalMediaPool.bins.find((bin) => bin.name === 'Day 01');
assert.ok(day01Bin, 'manual media bin should be created');
binProject = createMediaPoolBin(binProject, 'Camera A', { parentId: day01Bin.id });
let cameraABin = binProject.globalMediaPool.bins.find((bin) => bin.name === 'Camera A');
assert.equal(cameraABin.parentId, day01Bin.id, 'child media bin should keep parent reference');
binProject = renameMediaPoolBin(binProject, day01Bin.id, 'Day 01 Updated');
assert.equal(binProject.globalMediaPool.bins.find((bin) => bin.id === day01Bin.id)?.name, 'Day 01 Updated', 'manual bin rename should update the bin name');
binProject = moveMediaPoolBin(binProject, cameraABin.id, '');
cameraABin = binProject.globalMediaPool.bins.find((bin) => bin.id === cameraABin.id);
assert.equal(cameraABin.parentId || '', '', 'moving a media bin to Master should clear parent reference');
binProject = deleteMediaPoolBin(binProject, day01Bin.id);
assert.equal(binProject.globalMediaPool.bins.some((bin) => bin.id === day01Bin.id), false, 'deleting a media bin should remove it');

project = addTimelineTrack(project, 'video');
project = addTimelineTrack(project, 'audio');
assert.ok(project.timeline.tracks.some((track) => track.id === 'V3'), 'V3 should be created');
assert.ok(project.timeline.tracks.some((track) => track.id === 'A3'), 'A3 should be created');

const sourceVideoAsset = project.globalMediaPool.assets.find((asset) => asset.kind === 'video');
project = appendClip(project, sourceVideoAsset.id, 'V3');
const secondVideoAsset = project.globalMediaPool.assets.find((asset) => asset.kind === 'video' && asset.id !== sourceVideoAsset.id);
project = appendClip(project, secondVideoAsset.id, 'V3');
const v3Track = project.timeline.tracks.find((track) => track.id === 'V3');
const a3Track = project.timeline.tracks.find((track) => track.id === 'A3');
assert.equal(v3Track.clips.length, 2, 'append to V3 should create video clips in sequence');
assert.equal(a3Track.clips.length, 2, 'append to V3 should create linked audio clips on A3');
assert.equal(v3Track.clips[0].linkedGroupId, a3Track.clips[0].linkedGroupId, 'linked video/audio clips should stay paired');
assert.equal(v3Track.clips[0].durationFrames, sourceVideoAsset.durationFrames, 'appended video clips should use the full source duration');

const magneticFirstClip = v3Track.clips[0];
const magneticSecondClip = v3Track.clips[1];
project = moveClip(project, magneticSecondClip.id, 30);
project = moveClip(project, magneticSecondClip.id, -22);
const magnetizedTrack = project.timeline.tracks.find((track) => track.id === 'V3');
const magnetizedFirstClip = magnetizedTrack.clips.find((clip) => clip.id === magneticFirstClip.id);
const magnetizedSecondClip = magnetizedTrack.clips.find((clip) => clip.id === magneticSecondClip.id);
assert.equal(
  magnetizedSecondClip.startFrame,
  magnetizedFirstClip.startFrame + magnetizedFirstClip.durationFrames,
  'magnetic timeline should snap a nearby clip edge flush to the previous clip',
);

let rippleSelectionProject = createCutXProject({ name: 'Multi Selection Ripple', media: [] });
rippleSelectionProject = importMedia(rippleSelectionProject, sampleMedia.slice(0, 3));
const rippleAssets = rippleSelectionProject.globalMediaPool.assets.filter((asset) => asset.kind === 'video');
rippleSelectionProject = appendClip(rippleSelectionProject, rippleAssets[0].id, 'V2');
rippleSelectionProject = appendClip(rippleSelectionProject, rippleAssets[1].id, 'V2');
rippleSelectionProject = appendClip(rippleSelectionProject, rippleAssets[2].id, 'V2');
let rippleTrack = rippleSelectionProject.timeline.tracks.find((track) => track.id === 'V2');
const [rippleFirst, rippleMiddle, rippleLast] = rippleTrack.clips;
rippleSelectionProject = deleteClipSelection(rippleSelectionProject, [rippleMiddle.id], true);
rippleTrack = rippleSelectionProject.timeline.tracks.find((track) => track.id === 'V2');
assert.equal(rippleTrack.clips.length, 2, 'multi-selection ripple delete should remove selected clips');
assert.equal(
  rippleTrack.clips.find((clip) => clip.id === rippleLast.id).startFrame,
  rippleFirst.startFrame + rippleFirst.durationFrames,
  'ripple delete should close the selected clip duration without corrupting adjacent clips',
);

let gapProject = createCutXProject({ name: 'Gap Delete Test', media: [] });
gapProject = importMedia(gapProject, sampleMedia.slice(0, 2));
const gapAssets = gapProject.globalMediaPool.assets.filter((asset) => asset.kind === 'video');
gapProject = appendClip(gapProject, gapAssets[0].id, 'V2');
gapProject = appendClip(gapProject, gapAssets[1].id, 'V2');
let gapTrack = gapProject.timeline.tracks.find((track) => track.id === 'V2');
const gapFirst = gapTrack.clips[0];
const gapSecond = gapTrack.clips[1];
gapProject = moveClip(gapProject, gapSecond.id, 30);
gapProject = closeGapAtFrame(gapProject, gapFirst.startFrame + gapFirst.durationFrames + 10);
gapTrack = gapProject.timeline.tracks.find((track) => track.id === 'V2');
assert.equal(
  gapTrack.clips.find((clip) => clip.id === gapSecond.id).startFrame,
  gapFirst.startFrame + gapFirst.durationFrames,
  'double-click gap operation should close the gap exactly',
);

const sourceEditAsset = project.globalMediaPool.assets.find((asset) => asset.name === 'Scene_A_01.mov');
const sourceEditStartCount = project.timeline.tracks.find((track) => track.id === 'V2').clips.length;
project = sourceEditClip(project, {
  assetId: sourceEditAsset.id,
  editMode: 'insert',
  avMode: 'video+audio',
  trackId: 'V2',
  startFrame: 300,
  sourceInFrame: 24,
  sourceOutFrame: 120,
});
const sourceEditedClip = project.timeline.tracks.find((track) => track.id === 'V2').clips.find((clip) => clip.startFrame === 300);
assert.ok(sourceEditedClip, 'source insert should create a video subclip at the requested timeline frame');
assert.equal(sourceEditedClip.inFrame, 24, 'source insert should preserve source in frame');
assert.equal(sourceEditedClip.durationFrames, 96, 'source insert should use selected source range duration');
assert.equal(project.timeline.tracks.find((track) => track.id === 'V2').clips.length, sourceEditStartCount + 1, 'source insert should add one video clip');
project = sourceEditClip(project, {
  assetId: sourceEditAsset.id,
  editMode: 'overwrite',
  avMode: 'video-only',
  trackId: 'V2',
  startFrame: 500,
  sourceInFrame: 48,
  sourceOutFrame: 96,
});
assert.ok(project.timeline.tracks.find((track) => track.id === 'V2').clips.find((clip) => clip.startFrame === 500), 'video-only overwrite should create a video clip');
assert.equal(
  project.timeline.tracks.find((track) => track.id === 'A2').clips.some((clip) => clip.startFrame === 500),
  false,
  'video-only source edit should not create linked audio',
);
project = sourceEditClip(project, {
  assetId: sourceEditAsset.id,
  editMode: 'fit-to-fill',
  avMode: 'video+audio',
  trackId: 'V2',
  timelineInFrame: 700,
  timelineOutFrame: 820,
  sourceInFrame: 0,
  sourceOutFrame: 240,
});
const fitToFillClip = project.timeline.tracks.find((track) => track.id === 'V2').clips.find((clip) => clip.startFrame === 700);
assert.equal(fitToFillClip.durationFrames, 120, 'fit-to-fill should honor timeline in/out duration');
assert.equal(fitToFillClip.speed, 2, 'fit-to-fill should retime the selected source range to the timeline range');

const parsedSrt = parseSubtitleText(`1
00:00:00,000 --> 00:00:02,000
Hello CutX

2
00:00:02,500 --> 00:00:05,000
Timeline ready
`, { name: 'test.srt' });
assert.equal(parsedSrt.length, 2, 'subtitle parser should read SRT cue count');
assert.equal(parsedSrt[0].text, 'Hello CutX', 'subtitle parser should preserve cue text');

project = addTimelineTrack(project, 'video');
project = renameTimelineTrack(project, 'V4', 'Subtitles');
const subtitleAssetProject = createCutXProject({
  name: 'Subtitle Test',
  media: [
    { name: 'Dialog.srt', type: 'subtitle', path: '/media/Dialog.srt', durationSeconds: 5 },
  ],
});
const subtitleAsset = subtitleAssetProject.globalMediaPool.assets[0];
let subtitleTimelineProject = createCutXProject({ name: 'Subtitle Timeline', media: [] });
subtitleTimelineProject = importMedia(subtitleTimelineProject, [subtitleAsset]);
subtitleTimelineProject = createTimeline(subtitleTimelineProject, 'Timeline 1');
subtitleTimelineProject = addTimelineTrack(subtitleTimelineProject, 'video');
subtitleTimelineProject = addTimelineTrack(subtitleTimelineProject, 'video');
subtitleTimelineProject = renameTimelineTrack(subtitleTimelineProject, 'V3', 'Subtitles');
subtitleTimelineProject = insertSubtitleAssetClips(subtitleTimelineProject, subtitleAsset.id, `1
00:00:01,000 --> 00:00:02,000
One line

2
00:00:02,000 --> 00:00:04,500
Second line
`, { trackId: 'V3', startFrame: 100 });
const subtitleTrack = subtitleTimelineProject.timeline.tracks.find((track) => track.id === 'V3');
assert.equal(subtitleTrack.clips.length, 2, 'subtitle insert should create one timeline clip per cue');
assert.equal(subtitleTrack.clips[0].startFrame, 124, 'subtitle cue timing should offset from requested start frame');
assert.equal(subtitleTrack.clips[0].metadata.text.variant, 'subtitle', 'subtitle clips should carry subtitle overlay metadata');
const subtitleExport = exportTimelineSubtitles(subtitleTimelineProject, { assetId: subtitleAsset.id });
assert.match(subtitleExport, /00:00:01,000 --> 00:00:02,000/, 'subtitle export should preserve cue timing');
assert.match(subtitleExport, /Second line/, 'subtitle export should include cue text');

subtitleTimelineProject = createTextClip(subtitleTimelineProject, 'V2', 220, 'Directed by\nCiNENOX Studio', {
  variant: 'credits',
  durationFrames: 240,
});
const creditsClip = subtitleTimelineProject.timeline.tracks.find((track) => track.id === 'V2').clips.find((clip) => clip.metadata?.text?.variant === 'credits');
assert.ok(creditsClip, 'title variants should create timeline text clips');
assert.equal(creditsClip.metadata.text.font, 'CiNENOX Mono', 'credits variant should use credits text styling');

project = renameTimelineTrack(project, 'V3', 'Primary Inserts');
project = setTimelineTrackColor(project, 'V3', '#53779d');
const renamedTrack = project.timeline.tracks.find((track) => track.id === 'V3');
assert.equal(renamedTrack.name, 'Primary Inserts');
assert.equal(renamedTrack.color, '#53779d');
project = updateTimelineSettings(project, { name: 'Main Timeline', frameRate: 25 });
assert.equal(project.timeline.name, 'Main Timeline');
assert.equal(project.timeline.frameRate, 25);

const playheadProject = setPlayheadFrame(project, 48);
assert.equal(playheadProject.version, project.version, 'playhead movement should not dirty the project');
const zoomProject = setTimelineZoom(playheadProject, 1.8);
assert.equal(zoomProject.version, playheadProject.version, 'timeline zoom should not dirty the project');

project = setTimelineRange(project, 24, 96);
assert.equal(project.timeline.inFrame, 24);
assert.equal(project.timeline.outFrame, 96);

const firstVideoClip = project.timeline.tracks.find((track) => track.id === 'V1').clips[0];
const firstAudioClip = project.timeline.tracks.find((track) => track.id === 'A1').clips[0];
project = setClipSpeed(project, firstVideoClip.id, 200);
assert.equal(project.timeline.tracks.find((track) => track.id === 'V1').clips[0].speed, 2);
project = addEffect(project, firstVideoClip.id, 'Transform');
let transformEffect = project.timeline.tracks.find((track) => track.id === 'V1').clips[0].effects[0];
assert.equal(transformEffect.name, 'Transform', 'video effects should be created with requested name');
project = updateVideoEffect(project, firstVideoClip.id, transformEffect.id, { params: { scaleX: 1.4, positionY: 0.12 } });
transformEffect = project.timeline.tracks.find((track) => track.id === 'V1').clips[0].effects[0];
assert.equal(transformEffect.params.scaleX, 1.4, 'video effect params should update');
project = removeVideoEffect(project, firstVideoClip.id, transformEffect.id);
assert.equal(project.timeline.tracks.find((track) => track.id === 'V1').clips[0].effects.length, 0, 'video effects should be removable');
project = toggleClipFlag(project, firstVideoClip.id, '#f0d06a', 'Needs Review');
assert.equal(project.timeline.tracks.find((track) => track.id === 'V1').clips[0].flag.label, 'Needs Review');
project = reverseClip(project, firstVideoClip.id);
assert.equal(project.timeline.tracks.find((track) => track.id === 'V1').clips[0].reversed, true, 'reverse clip should toggle playback direction metadata');
project = toggleClipKeyframe(project, firstVideoClip.id, firstVideoClip.startFrame + 12, 'opacity', 1);
assert.equal(project.timeline.tracks.find((track) => track.id === 'V1').clips[0].keyframes.length, 1, 'video clip should accept timeline keyframes');
const transitionSourceClip = project.timeline.tracks.find((track) => track.id === 'V3').clips[0];
project = addTransition(project, transitionSourceClip.id, 'Cross Dissolve', 18);
let updatedFirstVideoClip = project.timeline.tracks.find((track) => track.id === 'V3').clips[0];
let secondVideoClip = project.timeline.tracks.find((track) => track.id === 'V3').clips[1];
let timelineTransition = updatedFirstVideoClip.transitions.find((item) => item.role === 'source');
assert.equal(timelineTransition.name, 'Cross Dissolve', 'video clips should store outgoing transitions');
assert.equal(secondVideoClip.transitions.find((item) => item.role === 'target')?.id, timelineTransition.id, 'target clip should mirror the same transition id');
project = updateTransition(project, transitionSourceClip.id, timelineTransition.id, { name: 'Glitch', durationFrames: 12 });
updatedFirstVideoClip = project.timeline.tracks.find((track) => track.id === 'V3').clips[0];
secondVideoClip = project.timeline.tracks.find((track) => track.id === 'V3').clips[1];
timelineTransition = updatedFirstVideoClip.transitions.find((item) => item.role === 'source');
assert.equal(timelineTransition.name, 'Glitch', 'transition name should update');
assert.equal(secondVideoClip.transitions.find((item) => item.id === timelineTransition.id)?.name, 'Glitch', 'target-side transition should stay in sync');
const evaluatedTransition = evaluateTimelineTransition(project, updatedFirstVideoClip.startFrame + updatedFirstVideoClip.durationFrames - 6);
assert.equal(evaluatedTransition?.name, 'Glitch', 'timeline transition evaluation should expose the active transition');
project = removeTransition(project, secondVideoClip.id, timelineTransition.id);
updatedFirstVideoClip = project.timeline.tracks.find((track) => track.id === 'V3').clips[0];
secondVideoClip = project.timeline.tracks.find((track) => track.id === 'V3').clips[1];
assert.equal((updatedFirstVideoClip.transitions || []).length, 0, 'removing from the target clip should clear the source transition');
assert.equal((secondVideoClip.transitions || []).length, 0, 'removing from the target clip should clear the target transition');
project = duplicateClipTo(project, updatedFirstVideoClip.id, 48, 'V3');
const duplicatedV3Clip = project.timeline.tracks.find((track) => track.id === 'V3').clips.find((clip) => clip.name.endsWith(' copy'));
assert.ok(duplicatedV3Clip, 'alt-drag duplicate should create a copied clip');
assert.equal(duplicatedV3Clip.startFrame, updatedFirstVideoClip.startFrame + 48, 'alt-drag duplicate should land at the requested frame offset');
project = toggleClipKeyframe(project, firstAudioClip.id, firstAudioClip.startFrame + 8, 'volume', 0.75);
assert.equal(project.timeline.tracks.find((track) => track.id === 'A1').clips[0].keyframes.length, 1, 'audio clip should accept timeline keyframes');
project = setClipKeyframeValue(project, firstAudioClip.id, firstAudioClip.startFrame + 10, 'pan', -18);
project = setClipAudioMix(project, firstAudioClip.id, { volume: 1.2, pan: -14, fades: { inFrames: 8, outFrames: 10 } });
assert.equal(project.timeline.tracks.find((track) => track.id === 'A1').clips[0].audio.pan, -14, 'audio clip pan should update');
assert.equal(project.timeline.tracks.find((track) => track.id === 'A1').clips[0].audio.fades.outFrames, 10, 'audio fades should update');
project = addEffect(project, firstAudioClip.id, 'Compressor');
let compressorEffect = project.timeline.tracks.find((track) => track.id === 'A1').clips[0].audioEffects[0];
assert.equal(compressorEffect.name, 'Compressor', 'audio effects should be created with the requested name');
project = updateAudioEffect(project, firstAudioClip.id, compressorEffect.id, { params: { threshold: -14 } });
compressorEffect = project.timeline.tracks.find((track) => track.id === 'A1').clips[0].audioEffects[0];
assert.equal(compressorEffect.params.threshold, -14, 'audio effect params should be editable');
project = removeAudioEffect(project, firstAudioClip.id, compressorEffect.id);
assert.equal(project.timeline.tracks.find((track) => track.id === 'A1').clips[0].audioEffects.length, 0, 'audio effects should be removable');
project = setTrackAudioMix(project, 'A1', { volume: 0.9, pan: 12 });
assert.equal(project.timeline.tracks.find((track) => track.id === 'A1').audio.pan, 12, 'audio track mixer pan should update');
project = createAudioBus(project, 'Dialogue Stem');
const createdBus = project.timeline.audio.buses.find((bus) => bus.name === 'Dialogue Stem');
assert.ok(createdBus, 'custom audio bus should be created');
project = assignTrackAudioBus(project, 'A1', createdBus.id);
assert.equal(project.timeline.tracks.find((track) => track.id === 'A1').audio.outputBusId, createdBus.id, 'audio tracks should route to selected bus');
project = setAudioBusMix(project, createdBus.id, { volume: 0.82, solo: true });
assert.equal(project.timeline.audio.buses.find((bus) => bus.id === createdBus.id).solo, true, 'audio bus solo should update');
project = setAudioMonitoring(project, { level: 0.7, dim: true, mono: true });
assert.equal(project.timeline.audio.monitoring.level, 0.7, 'monitoring level should update');
project = setAudioAutomationLane(project, 'pan');
assert.equal(project.timeline.audio.ui.activeAutomationLane, 'pan', 'active automation lane should be stored');
const crossfadeAudioAsset = project.globalMediaPool.assets.find((asset) => asset.kind === 'audio');
project = appendClip(project, crossfadeAudioAsset.id, 'A1');
project = applyAudioCrossfade(project, firstAudioClip.id, 12);
assert.ok(project.timeline.tracks.find((track) => track.id === 'A1').clips[0].audio.crossfade, 'audio crossfade metadata should be stored');
project = syncAudioClip(project, firstAudioClip.id, firstVideoClip.id);
assert.equal(project.timeline.tracks.find((track) => track.id === 'A1').clips[0].audio.sync.referenceClipId, firstVideoClip.id, 'audio sync should record reference clip');
const audioMix = evaluateTimelineAudio(project, project.timeline.playheadFrame, { assetLevels: { [firstAudioClip.assetId]: 0.6 } });
assert.ok(audioMix.master.left >= 0, 'audio mix evaluation should return master levels');
assert.ok(audioMix.tracks.some((track) => track.trackId === 'A1'), 'audio mix should include audio track meters');

const singleRenderJob = createRenderJobDescriptor(project, {
  format: 'WEBM',
  codec: 'H264',
  outputRoot: '/tmp/cinenox-export-tests',
});
assert.equal(singleRenderJob.format, 'WEBM', 'render job should store selected container');
assert.equal(singleRenderJob.codec, 'AV1', 'WEBM exports should normalize to AV1');
assert.ok(singleRenderJob.outputPath.endsWith('.webm'), 'WEBM jobs should produce .webm output paths');

const rangeRenderJob = createRenderJobDescriptor(project, {
  format: 'MOV',
  codec: 'H265',
  outputRoot: '/tmp/cinenox-export-tests',
  rangeMode: 'in-out',
  inFrame: 24,
  outFrame: 120,
});
assert.equal(rangeRenderJob.rangeMode, 'in-out', 'First Copy jobs should store the selected export range mode');
assert.equal(rangeRenderJob.inFrame, 24, 'First Copy jobs should preserve the export in point');
assert.equal(rangeRenderJob.outFrame, 120, 'First Copy jobs should preserve the export out point');
assert.equal(rangeRenderJob.durationFrames, 96, 'First Copy jobs should calculate exact range duration');
assert.ok(GLOBAL_MEDIA_MODULES.includes('First Copy'), 'First Copy should reference the shared Global Media Pool');

const batchRenderJobs = createBatchRenderJobDescriptors(project, {
  mode: 'all',
  format: 'MOV',
  codec: 'H265',
  outputRoot: '/tmp/cinenox-export-tests',
});
assert.ok(batchRenderJobs.length >= 1, 'batch exports should create at least one render job');
assert.ok(batchRenderJobs.every((job) => job.outputPath.includes('/tmp/cinenox-export-tests')), 'batch jobs should inherit output root');

project = createRenderJob(project, singleRenderJob);
assert.equal(project.renderQueue.length >= 1, true, 'render queue should accept explicit job descriptors');
project = updateRenderJob(project, singleRenderJob.id, { status: 'Rendering', progress: 46 });
assert.equal(project.renderQueue.find((job) => job.id === singleRenderJob.id)?.status, 'Rendering', 'render job updates should be applied');
project = updateRenderJob(project, singleRenderJob.id, { status: 'Complete', progress: 100 });
assert.ok(project.exportHistory.some((job) => job.id === singleRenderJob.id), 'completed exports should be mirrored into export history');
project = removeRenderJob(project, singleRenderJob.id);
assert.equal(project.renderQueue.some((job) => job.id === singleRenderJob.id), false, 'render queue jobs should be removable');

project = deleteTimelineTrack(project, 'A3');
assert.equal(project.timeline.tracks.some((track) => track.id === 'A3'), false, 'deleting a non-primary track should work');

project = createCompoundTimelineClip(project, [firstVideoClip.id, firstAudioClip.id], 'Opening Compound');

const compoundVideoClip = project.timeline.tracks
  .find((track) => track.id === 'V1')
  .clips.find((clip) => clip.metadata?.nestedTimelineId);
assert.ok(compoundVideoClip, 'compound video clip should be created on V1');
assert.ok(project.timelineLibrary.some((timeline) => timeline.id === compoundVideoClip.metadata.nestedTimelineId), 'nested timeline should be registered');
assert.ok(project.timeline.compoundClips.some((item) => item.nestedTimelineId === compoundVideoClip.metadata.nestedTimelineId), 'compound descriptor should be tracked');

project = openNestedTimeline(project, compoundVideoClip.id);
assert.equal(project.timeline.id, compoundVideoClip.metadata.nestedTimelineId, 'opening a compound clip should enter its nested timeline');
assert.equal(project.timeline.parentTimelineId !== null, true, 'nested timeline should know its parent');

project = rebuildTimelineCache(project);
assert.equal(project.timeline.cache.status, 'ready', 'cache rebuild should mark the active timeline cache ready');
assert.ok(project.timeline.cache.segments.length > 0, 'cache rebuild should produce cache segments');

project = closeNestedTimeline(project);
assert.equal(project.timeline.id !== compoundVideoClip.metadata.nestedTimelineId, true, 'closing nested timeline should return to parent timeline');
assert.ok(project.version > initialVersion, 'timeline edits should advance project history');

let durationRepairProject = createCutXProject({
  name: 'Duration Repair Test',
  media: [{ name: 'C0001.mp4', type: 'video', path: '/media/C0001.mp4', duration: '00:00:04:00', hasAudio: true }],
});
const durationRepairAsset = durationRepairProject.globalMediaPool.assets[0];
durationRepairProject = appendClip(durationRepairProject, durationRepairAsset.id, 'V1');
durationRepairProject.timeline.tracks.find((track) => track.id === 'V1').clips[0].durationFrames = Math.round(4 * durationRepairProject.timeline.frameRate);
durationRepairProject.timeline.tracks.find((track) => track.id === 'V1').clips[0].metadata = {};
durationRepairProject.timeline.tracks.find((track) => track.id === 'A1').clips[0].durationFrames = Math.round(4 * durationRepairProject.timeline.frameRate);
durationRepairProject.timeline.tracks.find((track) => track.id === 'A1').clips[0].metadata = {};
const fullDurationFrames = Math.round(51 * durationRepairProject.timeline.frameRate);
durationRepairProject = updateMediaAsset(durationRepairProject, durationRepairAsset.id, {
  durationSeconds: 51,
  durationFrames: fullDurationFrames,
});
assert.equal(durationRepairProject.timeline.tracks.find((track) => track.id === 'V1').clips[0].durationFrames, fullDurationFrames, 'metadata probe should expand an untrimmed video clip to its full source duration');
assert.equal(durationRepairProject.timeline.tracks.find((track) => track.id === 'A1').clips[0].durationFrames, fullDurationFrames, 'metadata probe should keep linked audio at the full source duration');

const repairVideoClip = durationRepairProject.timeline.tracks.find((track) => track.id === 'V1').clips[0];
durationRepairProject = trimClip(durationRepairProject, repairVideoClip.id, 'end', -120, false);
assert.equal(durationRepairProject.timeline.tracks.find((track) => track.id === 'V1').clips[0].durationFrames, fullDurationFrames - 120, 'right trim should shorten linked clips');
durationRepairProject = trimClip(durationRepairProject, repairVideoClip.id, 'end', 10000, false);
assert.equal(durationRepairProject.timeline.tracks.find((track) => track.id === 'V1').clips[0].durationFrames, fullDurationFrames, 'right trim should extend back to the source end but not beyond it');
durationRepairProject = trimClip(durationRepairProject, repairVideoClip.id, 'start', 96, false);
const leftTrimmedClip = durationRepairProject.timeline.tracks.find((track) => track.id === 'V1').clips[0];
assert.equal(leftTrimmedClip.inFrame, 96, 'left trim should advance the source in point');
durationRepairProject = trimClip(durationRepairProject, repairVideoClip.id, 'start', -10000, false);
const leftExtendedClip = durationRepairProject.timeline.tracks.find((track) => track.id === 'V1').clips[0];
assert.equal(leftExtendedClip.startFrame, 0, 'left trim should extend back to the source start');
assert.equal(leftExtendedClip.inFrame, 0, 'left extension should restore source in point');
assert.equal(leftExtendedClip.durationFrames, fullDurationFrames, 'left extension should restore full source duration');

let legacyShortProject = createCutXProject({
  name: 'Legacy Short Repair Test',
  media: [{ name: 'Legacy_51s.mp4', type: 'video', path: '/media/Legacy_51s.mp4', durationSeconds: 51, hasAudio: true }],
});
legacyShortProject = appendClip(legacyShortProject, legacyShortProject.globalMediaPool.assets[0].id, 'V1');
const legacyShortFrames = Math.round(15 * legacyShortProject.timeline.frameRate);
legacyShortProject.timeline.tracks.find((track) => track.id === 'V1').clips[0].durationFrames = legacyShortFrames;
legacyShortProject.timeline.tracks.find((track) => track.id === 'V1').clips[0].metadata = {
  sourceDurationFramesAtInsert: legacyShortProject.globalMediaPool.assets[0].durationFrames,
  sourceFullDuration: false,
};
const repairedLegacyProject = hydrateCutXProject(serializeCutXProject(legacyShortProject));
assert.equal(
  repairedLegacyProject.timeline.tracks.find((track) => track.id === 'V1').clips[0].durationFrames,
  legacyShortProject.globalMediaPool.assets[0].durationFrames,
  'hydrating a legacy 15 second fallback clip should restore the original source duration',
);

let toolsetProject = createCutXProject({
  name: 'Professional Toolset Test',
  media: [
    { name: 'Toolset_Video.mov', type: 'video', path: '/media/Toolset_Video.mov', durationSeconds: 10, hasAudio: true },
    { name: 'Replacement_Dialog.wav', type: 'audio', path: '/media/Replacement_Dialog.wav', durationSeconds: 10 },
    { name: 'Room_Tone.wav', type: 'audio', path: '/media/Room_Tone.wav', durationSeconds: 8 },
  ],
});
toolsetProject = appendClip(toolsetProject, toolsetProject.globalMediaPool.assets.find((asset) => asset.kind === 'video').id, 'V1');
let toolsetVideoClip = toolsetProject.timeline.tracks.find((track) => track.id === 'V1').clips[0];
toolsetProject = splitClip(toolsetProject, toolsetVideoClip.id, toolsetVideoClip.startFrame + 96);
toolsetVideoClip = toolsetProject.timeline.tracks.find((track) => track.id === 'V1').clips[0];
assert.equal(toolsetProject.timeline.tracks.find((track) => track.id === 'V1').clips.length, 2, 'split should create a through edit');
toolsetProject = joinThroughEdit(toolsetProject, toolsetVideoClip.id);
assert.equal(toolsetProject.timeline.tracks.find((track) => track.id === 'V1').clips.length, 1, 'join through edit should merge adjacent same-source clips');

toolsetVideoClip = toolsetProject.timeline.tracks.find((track) => track.id === 'V1').clips[0];
let toolsetAudioClip = toolsetProject.timeline.tracks.find((track) => track.id === 'A1').clips[0];
assert.ok(toolsetVideoClip.linkedGroupId && toolsetAudioClip.linkedGroupId, 'seeded video and audio should start linked');
toolsetProject = detachClipAudio(toolsetProject, toolsetVideoClip.id);
toolsetVideoClip = toolsetProject.timeline.tracks.find((track) => track.id === 'V1').clips[0];
toolsetAudioClip = toolsetProject.timeline.tracks.find((track) => track.id === 'A1').clips[0];
assert.equal(toolsetVideoClip.linkedGroupId, null, 'detach audio should unlink the video clip');
assert.equal(toolsetAudioClip.linkedGroupId, null, 'detach audio should unlink the audio clip');
toolsetProject = attachClipAudio(toolsetProject, [toolsetVideoClip.id, toolsetAudioClip.id]);
toolsetVideoClip = toolsetProject.timeline.tracks.find((track) => track.id === 'V1').clips[0];
toolsetAudioClip = toolsetProject.timeline.tracks.find((track) => track.id === 'A1').clips[0];
assert.equal(toolsetVideoClip.linkedGroupId, toolsetAudioClip.linkedGroupId, 'attach audio should create a shared link group');

const replacementAudioAsset = toolsetProject.globalMediaPool.assets.find((asset) => asset.name === 'Replacement_Dialog.wav');
toolsetProject = replaceClipAudio(toolsetProject, toolsetVideoClip.id, replacementAudioAsset.id);
toolsetAudioClip = toolsetProject.timeline.tracks.find((track) => track.id === 'A1').clips[0];
assert.equal(toolsetAudioClip.assetId, replacementAudioAsset.id, 'replace audio should retarget the linked audio clip');

const roomToneAsset = toolsetProject.globalMediaPool.assets.find((asset) => asset.name === 'Room_Tone.wav');
toolsetProject = appendClip(toolsetProject, roomToneAsset.id, 'A2');
const mergeAudioIds = [
  toolsetProject.timeline.tracks.find((track) => track.id === 'A1').clips[0].id,
  toolsetProject.timeline.tracks.find((track) => track.id === 'A2').clips[0].id,
];
toolsetProject = mergeAudioClips(toolsetProject, mergeAudioIds);
const mergedAudioGroups = mergeAudioIds.map((clipId) => (
  toolsetProject.timeline.tracks.flatMap((track) => track.clips).find((clip) => clip.id === clipId)?.linkedGroupId
));
assert.equal(mergedAudioGroups[0], mergedAudioGroups[1], 'merge audio should link selected audio clips as one group');

let liftProject = createCutXProject({
  name: 'Lift Extract Test',
  media: [{ name: 'Lift_Source.mp4', type: 'video', path: '/media/Lift_Source.mp4', durationSeconds: 10, hasAudio: true }],
});
liftProject = appendClip(liftProject, liftProject.globalMediaPool.assets[0].id, 'V1');
liftProject = liftTimelineRange(liftProject, 24, 72);
const liftedVideoClips = liftProject.timeline.tracks.find((track) => track.id === 'V1').clips;
assert.equal(liftedVideoClips.length, 2, 'lift range should split a spanning clip and leave a timeline gap');
assert.equal(liftedVideoClips[1].startFrame, 72, 'lift range should preserve the gap position');

let extractProject = createCutXProject({
  name: 'Extract Test',
  media: [{ name: 'Extract_Source.mp4', type: 'video', path: '/media/Extract_Source.mp4', durationSeconds: 10, hasAudio: true }],
});
extractProject = appendClip(extractProject, extractProject.globalMediaPool.assets[0].id, 'V1');
extractProject = extractTimelineRange(extractProject, 24, 72);
const extractedVideoClips = extractProject.timeline.tracks.find((track) => track.id === 'V1').clips;
assert.equal(extractedVideoClips.length, 2, 'extract range should split a spanning clip');
assert.equal(extractedVideoClips[1].startFrame, 24, 'extract range should close the removed duration');
extractProject = closeGapAtFrame(extractProject, extractedVideoClips[0].startFrame + extractedVideoClips[0].durationFrames);
assert.equal(extractProject.timeline.tracks.find((track) => track.id === 'V1').clips[1].startFrame, 24, 'close gap should keep an already closed edit stable');

const timelineDuplicateSourceId = toolsetProject.timeline.id;
toolsetProject = duplicateTimeline(toolsetProject, 'Toolset Copy');
assert.notEqual(toolsetProject.timeline.id, timelineDuplicateSourceId, 'duplicate timeline should create a new active timeline id');
assert.equal(toolsetProject.timeline.name, 'Toolset Copy', 'duplicate timeline should use the requested name');
assert.ok(toolsetProject.timelineLibrary.some((timeline) => timeline.id === timelineDuplicateSourceId), 'duplicate timeline should preserve the source timeline in the library');

let flattenProject = createCutXProject({
  name: 'Flatten Compound Test',
  media: [{ name: 'Flatten_Source.mp4', type: 'video', path: '/media/Flatten_Source.mp4', durationSeconds: 6, hasAudio: true }],
});
flattenProject = appendClip(flattenProject, flattenProject.globalMediaPool.assets[0].id, 'V1');
const flattenIds = [
  flattenProject.timeline.tracks.find((track) => track.id === 'V1').clips[0].id,
  flattenProject.timeline.tracks.find((track) => track.id === 'A1').clips[0].id,
];
flattenProject = createCompoundTimelineClip(flattenProject, flattenIds, 'Flatten Me');
const compoundClip = flattenProject.timeline.tracks.find((track) => track.id === 'V1').clips.find((clip) => clip.metadata?.nestedTimelineId);
assert.ok(compoundClip, 'compound clip should exist before flattening');
flattenProject = flattenCompoundClip(flattenProject, compoundClip.id);
assert.equal(
  flattenProject.timeline.tracks.find((track) => track.id === 'V1').clips.some((clip) => clip.metadata?.nestedTimelineId),
  false,
  'flatten compound should remove the compound wrapper clip',
);
assert.ok(
  flattenProject.timeline.tracks.find((track) => track.id === 'V1').clips.some((clip) => clip.name === 'Flatten_Source.mp4'),
  'flatten compound should restore the nested video clip',
);

let reorderProject = createCutXProject({
  name: 'Track Reorder Test',
  media: [
    { name: 'Track_A.mov', type: 'video', path: '/media/Track_A.mov', durationSeconds: 5 },
    { name: 'Track_B.mov', type: 'video', path: '/media/Track_B.mov', durationSeconds: 5 },
  ],
});
reorderProject = createTimeline(reorderProject, 'Timeline 1');
reorderProject = addTimelineTrack(reorderProject, 'video');
reorderProject = addTimelineTrack(reorderProject, 'video');
assert.deepEqual(
  reorderProject.timeline.tracks.filter((track) => track.type === 'video').map((track) => track.id),
  ['V1', 'V2', 'V3'],
  'video track order should start in timeline order',
);
reorderProject = reorderTimelineTrack(reorderProject, 'V3', 'V1');
assert.deepEqual(
  reorderProject.timeline.tracks.filter((track) => track.type === 'video').map((track) => track.id),
  ['V3', 'V1', 'V2'],
  'reorder track should move the requested track to the new position',
);

let moveSelectionProject = createCutXProject({
  name: 'Move Selection Test',
  media: [
    { name: 'Selection_A.mov', type: 'video', path: '/media/Selection_A.mov', durationSeconds: 5 },
    { name: 'Selection_B.mov', type: 'video', path: '/media/Selection_B.mov', durationSeconds: 5 },
  ],
});
moveSelectionProject = addTimelineTrack(moveSelectionProject, 'video');
const selectionAssetA = moveSelectionProject.globalMediaPool.assets.find((asset) => asset.name === 'Selection_A.mov');
const selectionAssetB = moveSelectionProject.globalMediaPool.assets.find((asset) => asset.name === 'Selection_B.mov');
moveSelectionProject = appendClip(moveSelectionProject, selectionAssetA.id, 'V1');
moveSelectionProject = appendClip(moveSelectionProject, selectionAssetB.id, 'V2');
const selectionClipA = moveSelectionProject.timeline.tracks.find((track) => track.id === 'V1').clips.at(-1);
const selectionClipB = moveSelectionProject.timeline.tracks.find((track) => track.id === 'V2').clips.at(-1);
moveSelectionProject = moveClipSelection(
  moveSelectionProject,
  [selectionClipA.id, selectionClipB.id],
  24,
  selectionClipA.id,
  'V3',
);
const movedClipA = moveSelectionProject.timeline.tracks.find((track) => track.id === 'V3').clips.find((clip) => clip.id === selectionClipA.id);
const movedClipB = moveSelectionProject.timeline.tracks.find((track) => track.id === 'V4').clips.find((clip) => clip.id === selectionClipB.id);
assert.ok(movedClipA, 'group move should move the primary selected clip to the target track');
assert.ok(movedClipB, 'group move should preserve relative track offsets for selected clips of the same type');
assert.equal(movedClipA.startFrame, selectionClipA.startFrame + 24, 'group move should shift the primary clip in time');
assert.equal(movedClipB.startFrame, selectionClipB.startFrame + 24, 'group move should shift every selected clip in time');

console.log('CutX timeline engine tests passed');

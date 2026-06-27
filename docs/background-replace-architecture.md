# Background Replace Architecture Report

## Scope

This report covers only the active `Background Replace` module and the files directly connected to it:

- `src/app/components/TimelinePanel.tsx`
- `src/app/App.tsx`
- `src/lib/videoEffects.js`
- `src/lib/useCutXEngine.js`
- `src/lib/realDepthConfig.js`
- `desktop/realdepth.cjs`
- `scripts/realdepth_ai_worker.py`

No unrelated workspace-wide indexing or recursive module audit was performed.

## Phase 1 Audit

### Dummy behavior found

1. `src/app/components/TimelinePanel.tsx`
   - `runAiTechnicianDummy()` simulates progress with a timer.
   - Modal header explicitly labels the feature as `Dummy mode`.
   - Preview area is fake and not bound to rendered media.
   - Processing engine cards use hardcoded estimates and credit labels.
   - Progress bar and phase chips are simulated only.
   - Voice waveform is synthetic and not connected to microphone input.

2. `src/app/App.tsx`
   - Video effect actions `addEffect`, `updateEffect`, `removeEffect`, and `moveEffect` are currently no-ops in `handleCutXVideoAction`.

3. `src/lib/videoEffects.js`
   - No `Background Replace` effect definition exists, so the timeline cannot represent the feature as a non-destructive video effect.

4. `src/lib/realDepthConfig.js`
   - No local model profile or task definition exists for background replacement.

5. `desktop/realdepth.cjs`
   - No task routing exists for a real background replacement worker task.

6. `scripts/realdepth_ai_worker.py`
   - No real segmentation/compositing pipeline exists for background replacement.

## Required Production Architecture

### Runtime flow

1. User opens `Background Replace` from the timeline wheel.
2. Modal captures:
   - target range
   - route (`rCore` / `rCloud`)
   - output mode
   - model
   - prompt/background source data
3. UI submits a real `backgroundReplace` task through `window.cinenoxDesktop.realDepthRunTask(...)`.
4. Electron routes the task to the RealDepth worker.
5. Worker performs:
   - decode
   - frame extraction
   - segmentation
   - matte refinement
   - compositing
   - preview artifact generation
   - final output generation
6. App imports task artifacts and applies a non-destructive `Background Replace` effect to the clip.
7. The effect stores task metadata for later inspector editing, re-render, disable, and removal.

### Local processing design

#### Inputs

- `MP4`
- `MOV`
- `PNG`
- `JPG`
- frame-sequence capable sources after expansion

#### Real local backend

- Segmentation backend: `rembg` session-based foreground extraction
- Image ops: `Pillow`
- Numeric/mask ops: `numpy`
- Decode/encode: `ffmpeg`
- Inference runtime: `onnxruntime`
- CPU fallback: always available

#### Output modes implemented in the local path

- transparent foreground video (`.mov` with alpha)
- solid color replacement
- image replacement
- video replacement
- blur background replacement
- mask PNG sequence

### Effect model

`Background Replace` must be stored as a standard clip video effect with persisted parameters:

- `mode`
- `model`
- `route`
- `quality`
- `feather`
- `spill`
- `shadow`
- `backgroundPath`
- `backgroundColor`
- `prompt`
- `taskId`
- `previewPath`
- `maskPath`
- `outputPath`
- `startFrame`
- `endFrame`

### Current implementation target

This iteration is intended to establish a real working foundation:

1. remove dummy modal execution
2. register a real task + model
3. build a real local CPU segmentation/composite pipeline
4. attach a non-destructive effect to the timeline
5. keep the architecture open for:
   - better local models
   - GPU acceleration
   - cloud inference
   - inspector-level editing

## Not Yet Claimed As Complete

The following items still require dedicated implementation and verification before they can be honestly called production-complete:

- realtime GPU preview in viewer shaders
- inspector-native full control surface for every matte/refinement parameter
- cloud REST inference backend
- model hot-swap across SAM2 / BiRefNet / MODNet / RVM
- tracker-assisted temporal propagation
- true 8K performance validation
- Metal / CUDA accelerated local inference backends

## Implementation Order

1. Remove dummy UI execution path.
2. Add `Background Replace` effect schema.
3. Fix video effect action plumbing.
4. Register `backgroundReplace` RealDepth model/task.
5. Implement worker-based segmentation/compositing pipeline.
6. Apply the task result back into the timeline as a non-destructive effect.
7. Validate build and local Electron launch.

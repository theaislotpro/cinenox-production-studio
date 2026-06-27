# CutX Core

CutX Core is the cross-platform editing engine foundation for CiNENOX Studio Pro.

This module is intentionally pure C++20 at the boundary so it can be embedded from:

- macOS desktop shell
- Windows desktop shell
- Linux desktop shell
- future rDOS runtime
- Flutter Desktop bridge
- React prototype bridge

The current implementation includes deterministic project, media, timeline, effects, audio, render queue, export-plan, playback-plan, and platform capability logic. Heavy native integrations such as FFmpeg, GStreamer, OpenTimelineIO, OpenColorIO, SQLite, ONNX Runtime, CUDA, NVENC, NVDEC, ROCm, AMF, Quick Sync, and rCreateX runtime are represented as adapter boundaries so they can be linked without changing timeline logic.

Current production architecture coverage:

- FFmpeg boundary: import, export, transcode, thumbnail jobs, waveform jobs, proxy jobs
- GStreamer boundary: source viewer playback, timeline viewer playback, frame seeking, A/V sync, low-latency proxy playback
- OpenTimelineIO boundary: timeline JSON, nested timeline metadata, compound clip references
- OpenColorIO boundary: Rec709, DCI-P3, Rec2020, HDR10, ACES-style color pipeline planning
- SQLite boundary: `.cnx` project database plan with recent projects, global media assets, LUT library, metadata, cache, undo, render, proxy and plugin tables
- GPU boundary: CUDA/NVENC/NVDEC, ROCm/AMF, Intel Quick Sync, Apple Metal and CPU fallback device planning
- Playback boundary: GStreamer pipeline plans, JKL shuttle controls, frame stepping, loop state and GPU preview flags
- Audio boundary: waveform, mixer, EQ, noise reduction and sync pipeline flags
- Render boundary: smart render, background render state, cluster render / Power Up-ready jobs
- Plugin boundary: effects, transitions, AI and export plugin manifests
- Performance boundary: memory, disk and GPU cache policy
- Project format: `.cnx`

Global Media Pool rule:

- Media, CutX, CineColor, AI VFX, Audio Production, AI Studio, Delivery and rDrive share one media database.
- Native project state stores media in `project.globalMediaPool.assets`.
- No duplicate import by file path.
- LUTs live in `project.globalMediaPool.lutLibrary` and are shared by CutX, CineColor and AI VFX.
- Thumbnail, waveform, proxy, GPU, disk and memory cache paths are under the same `.cnx` project package.

Build with CMake when available:

```bash
cmake -S native/cutx_core -B native/cutx_core/build
cmake --build native/cutx_core/build
native/cutx_core/build/cutx_core_smoke
```

Optional adapter switches for native dependency builds:

```bash
cmake -S native/cutx_core -B native/cutx_core/build \
  -DCUTX_ENABLE_FFMPEG=ON \
  -DCUTX_ENABLE_OPENTIMELINEIO=ON \
  -DCUTX_ENABLE_OPENCOLORIO=ON \
  -DCUTX_ENABLE_SQLITE=ON \
  -DCUTX_ENABLE_GPU_ACCELERATION=ON
```

One command debug check from the app root:

```bash
npm run debug:cutx
```

This command is cross-platform:

- uses CMake when it is installed
- falls back to `c++`, `clang++`, or `g++` on macOS/Linux
- supports MSVC `cl`, `clang++`, or `g++` on Windows
- writes a debug report to `native/cutx_core/build/debug/cutx_core_debug_report.json`

Direct compile smoke test on macOS/Linux:

```bash
c++ -std=c++20 -I native/cutx_core/include native/cutx_core/src/cutx_core.cpp native/cutx_core/tests/cutx_core_smoke.cpp -o /tmp/cutx_core_smoke
/tmp/cutx_core_smoke
```

Architecture ownership rule:

- React presents UI, dispatches user intent, and renders returned state only.
- CutX Core owns timeline frame math, clip insertion, trimming, playback planning, cache policy, media classification, and project/export planning.
- FFmpeg remains the media engine for ingest, export, transcode, proxy generation, thumbnail generation, and waveform generation.
- GStreamer is the playback engine boundary for source viewer, timeline viewer, preview, frame seeking, and audio/video synchronization.
- SQLite is the project/global-media persistence boundary.
- ONNX Runtime is the AI execution boundary.
- OpenColorIO is the color-management boundary.

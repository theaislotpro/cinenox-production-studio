# Cinenox Media Engine

CME is the native C++20 timeline playback core for CiNENOX Studio Pro.

It uses FFmpeg libraries for demuxing and decoding, keeps audio and video in
independent bounded queues, maintains a RAM frame cache, and uses an audio-aware
master playback clock. The renderer boundary selects Metal on macOS, DirectX 12
on Windows, and Vulkan on Linux.

The UI thread is not used for demuxing, decoding, frame conversion, cache
management, or audio processing.

## Thread ownership

- Media Reader: packet demux and stream routing
- Video Decoder: multithreaded FFmpeg video decode and BGRA frame production
- Audio Decoder: FFmpeg audio decode and float stereo resampling
- Frame Cache: bounded RAM frame cache with LRU eviction
- GPU Renderer: platform render backend boundary
- Timeline Processing: frame selection and compositing boundary
- UI: presentation and input only

## Local verification

```sh
cmake -S native/cinenox_media_engine -B native/cinenox_media_engine/build/release -DCMAKE_BUILD_TYPE=Release
cmake --build native/cinenox_media_engine/build/release --config Release
native/cinenox_media_engine/build/release/cme_smoke /path/to/media.mp4
```

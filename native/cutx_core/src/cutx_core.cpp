#include "cutx/cutx_core.hpp"

#include <algorithm>
#include <atomic>
#include <cctype>
#include <ctime>
#include <sstream>
#include <utility>

namespace cutx {
namespace {

std::atomic<std::uint64_t> g_idCounter{1};

std::string lower(std::string value) {
  std::transform(value.begin(), value.end(), value.begin(), [](unsigned char ch) {
    return static_cast<char>(std::tolower(ch));
  });
  return value;
}

std::string fileNameOf(const std::string& path) {
  const auto slash = path.find_last_of("/\\");
  return slash == std::string::npos ? path : path.substr(slash + 1);
}

std::string extensionOf(const std::string& path) {
  const auto dot = path.find_last_of('.');
  if (dot == std::string::npos) return "";
  return lower(path.substr(dot + 1));
}

std::string renderStatusName(RenderStatus status) {
  switch (status) {
    case RenderStatus::Queued: return "Queued";
    case RenderStatus::Rendering: return "Rendering";
    case RenderStatus::Paused: return "Paused";
    case RenderStatus::Complete: return "Complete";
    case RenderStatus::Failed: return "Failed";
    case RenderStatus::Canceled: return "Canceled";
  }
  return "Unknown";
}

std::string jsonEscape(const std::string& value) {
  std::ostringstream out;
  for (const char ch : value) {
    if (ch == '\\') out << "\\\\";
    else if (ch == '"') out << "\\\"";
    else if (ch == '\n') out << "\\n";
    else out << ch;
  }
  return out.str();
}

std::string hardwareBackendName(HardwareBackend backend) {
  switch (backend) {
    case HardwareBackend::Auto: return "Auto";
    case HardwareBackend::CPU: return "CPU";
    case HardwareBackend::CUDA: return "CUDA";
    case HardwareBackend::NVENC: return "NVENC";
    case HardwareBackend::NVDEC: return "NVDEC";
    case HardwareBackend::ROCm: return "ROCm";
    case HardwareBackend::AMF: return "AMF";
    case HardwareBackend::QuickSync: return "QuickSync";
    case HardwareBackend::Metal: return "Metal";
    case HardwareBackend::Vulkan: return "Vulkan";
  }
  return "Auto";
}

std::string pluginKindName(PluginKind kind) {
  switch (kind) {
    case PluginKind::Effect: return "Effect";
    case PluginKind::Transition: return "Transition";
    case PluginKind::AI: return "AI";
    case PluginKind::Export: return "Export";
  }
  return "Effect";
}

bool isRawCameraExtension(const std::string& ext) {
  return ext == "r3d" || ext == "braw" || ext == "crm" || ext == "ari" || ext == "arri" || ext == "dng";
}

std::string isoNow() {
  const auto now = std::time(nullptr);
  std::tm tm{};
#if defined(_WIN32)
  gmtime_s(&tm, &now);
#else
  gmtime_r(&now, &tm);
#endif
  char buffer[32];
  std::strftime(buffer, sizeof(buffer), "%Y-%m-%dT%H:%M:%SZ", &tm);
  return buffer;
}

std::string mediaKindName(MediaKind kind) {
  switch (kind) {
    case MediaKind::Video: return "Video Assets";
    case MediaKind::Audio: return "Audio Assets";
    case MediaKind::Image: return "Images";
    case MediaKind::Raw: return "RAW Files";
    case MediaKind::Lut: return "LUTs";
    case MediaKind::VfxAsset: return "VFX Assets";
    case MediaKind::ThreeDAsset: return "3D Assets";
    case MediaKind::Subtitle: return "Subtitles";
    case MediaKind::Unknown: return "Metadata";
  }
  return "Metadata";
}

PlatformCapabilities detectPlatform() {
  PlatformCapabilities caps;
#if defined(_WIN32)
  caps.os = "Windows";
  caps.nvencReady = true;
  caps.nvdecReady = true;
  caps.amfReady = true;
  caps.quickSyncReady = true;
#elif defined(__APPLE__)
  caps.os = "macOS";
  caps.quickSyncReady = true;
  caps.metalReady = true;
#elif defined(__linux__)
  caps.os = "Linux";
  caps.cudaReady = true;
  caps.nvencReady = true;
  caps.nvdecReady = true;
  caps.rocmReady = true;
  caps.vulkanReady = true;
#else
  caps.os = "rDOS-ready";
#endif
  return caps;
}

} // namespace

CutXEngine::CutXEngine()
  : platform_(detectPlatform()) {}

Project CutXEngine::createProject(std::string name, std::string preset) const {
  Project project;
  project.id = makeId("project");
  project.name = std::move(name);
  project.preset = std::move(preset);
  project.platform = platform_;
  project.extension = ".cnx";
  project.globalMediaPool = createGlobalMediaPool(project.name + ".cnx");
  project.databasePath = project.globalMediaPool.databasePath;
  project.timeline.id = makeId("timeline");
  project.timeline.frameRate = project.settings.frameRate;
  project.timeline.tracks = {
    {"V2", "Video 2", TrackKind::Video, false, false, false, 48, "#4f6f72", {}},
    {"V1", "Video 1", TrackKind::Video, false, false, false, 48, "#456466", {}},
    {"A1", "Audio 1", TrackKind::Audio, false, false, false, 48, "#1d3544", {}},
    {"A2", "Audio 2", TrackKind::Audio, false, false, false, 48, "#1d3544", {}},
  };
  return project;
}

MediaAsset CutXEngine::importMedia(Project& project, const std::string& path, std::int64_t durationFrames, double frameRate) {
  auto duplicate = std::find_if(project.globalMediaPool.assets.begin(), project.globalMediaPool.assets.end(), [&](const MediaAsset& item) {
    return item.path == path;
  });
  if (duplicate != project.globalMediaPool.assets.end()) return *duplicate;

  MediaAsset asset;
  asset.id = makeId("media");
  asset.name = fileNameOf(path);
  asset.path = path;
  asset.kind = detectMediaKind(path);
  asset.category = mediaKindName(asset.kind);
  asset.durationFrames = std::max<std::int64_t>(1, durationFrames);
  asset.frameRate = frameRate > 0 ? frameRate : project.settings.frameRate;
  const auto ext = extensionOf(path);
  if (asset.kind == MediaKind::Audio) asset.codec = "PCM/AAC/FLAC-ready";
  else if (isRawCameraExtension(ext)) asset.codec = "Camera RAW";
  else asset.codec = "H264/H265/ProRes/DNxHR-ready";
  if (asset.kind == MediaKind::Audio) {
    asset.resolution = "48000Hz";
    asset.audioChannels = 2;
  }
  if (isRawCameraExtension(ext)) asset.colorSpace = "Camera Log";
  asset.thumbnailPath = project.name + ".cnx/cache/thumbnails/" + asset.id + ".jpg";
  asset.waveformPath = asset.kind == MediaKind::Audio || asset.kind == MediaKind::Video
    ? project.name + ".cnx/cache/waveforms/" + asset.id + ".peaks"
    : "";
  asset.creationDate = isoNow();
  asset.modificationDate = asset.creationDate;
  asset.linkedModules = project.globalMediaPool.modules;
  project.globalMediaPool.assets.push_back(asset);
  markDirty(project);
  return asset;
}

std::optional<Clip> CutXEngine::appendClip(Project& project, const std::string& assetId, const std::string& trackId) {
  Track* track = findTrack(project, trackId);
  MediaAsset* asset = findAsset(project, assetId);
  if (!track || !asset || track->locked) return std::nullopt;

  std::int64_t start = 0;
  for (const auto& clip : track->clips) {
    start = std::max(start, clip.startFrame + clip.durationFrames);
  }
  return insertClip(project, assetId, trackId, start);
}

std::optional<Clip> CutXEngine::insertClip(Project& project, const std::string& assetId, const std::string& trackId, std::int64_t frame) {
  Track* track = findTrack(project, trackId);
  MediaAsset* asset = findAsset(project, assetId);
  if (!track || !asset || track->locked) return std::nullopt;

  const auto duration = std::max<std::int64_t>(1, asset->durationFrames);
  for (auto& clip : track->clips) {
    if (clip.startFrame >= frame) clip.startFrame += duration;
  }

  Clip clip;
  clip.id = makeId("clip");
  clip.assetId = asset->id;
  clip.name = asset->name;
  clip.kind = track->kind;
  clip.startFrame = std::max<std::int64_t>(0, frame);
  clip.durationFrames = std::max<std::int64_t>(1, duration);
  track->clips.push_back(clip);
  markDirty(project);
  return clip;
}

std::optional<Clip> CutXEngine::overwriteClip(Project& project, const std::string& assetId, const std::string& trackId, std::int64_t frame) {
  Track* track = findTrack(project, trackId);
  MediaAsset* asset = findAsset(project, assetId);
  if (!track || !asset || track->locked) return std::nullopt;

  const auto duration = std::max<std::int64_t>(1, asset->durationFrames);
  const auto endFrame = frame + duration;
  track->clips.erase(std::remove_if(track->clips.begin(), track->clips.end(), [&](const Clip& clip) {
    return !(clip.startFrame + clip.durationFrames <= frame || clip.startFrame >= endFrame);
  }), track->clips.end());

  Clip clip;
  clip.id = makeId("clip");
  clip.assetId = asset->id;
  clip.name = asset->name;
  clip.kind = track->kind;
  clip.startFrame = std::max<std::int64_t>(0, frame);
  clip.durationFrames = std::max<std::int64_t>(1, duration);
  track->clips.push_back(clip);
  markDirty(project);
  return clip;
}

bool CutXEngine::splitClip(Project& project, const std::string& clipId, std::int64_t frame) {
  Track* owner = nullptr;
  Clip* clip = findClip(project, clipId, &owner);
  if (!owner || !clip || owner->locked) return false;
  if (frame <= clip->startFrame || frame >= clip->startFrame + clip->durationFrames) return false;

  Clip right = *clip;
  right.id = makeId("clip");
  right.name = clip->name + " split";
  right.startFrame = frame;
  right.durationFrames = clip->startFrame + clip->durationFrames - frame;
  right.inFrame = clip->inFrame + (frame - clip->startFrame);
  clip->durationFrames = frame - clip->startFrame;
  owner->clips.push_back(right);
  markDirty(project);
  return true;
}

bool CutXEngine::rippleDelete(Project& project, const std::string& clipId) {
  Track* owner = nullptr;
  Clip* clip = findClip(project, clipId, &owner);
  if (!owner || !clip || owner->locked) return false;
  const auto start = clip->startFrame;
  const auto duration = clip->durationFrames;

  owner->clips.erase(std::remove_if(owner->clips.begin(), owner->clips.end(), [&](const Clip& item) {
    return item.id == clipId;
  }), owner->clips.end());

  for (auto& item : owner->clips) {
    if (item.startFrame > start) item.startFrame = std::max<std::int64_t>(0, item.startFrame - duration);
  }
  markDirty(project);
  return true;
}

bool CutXEngine::addEffect(Project& project, const std::string& clipId, const std::string& effectName) {
  Clip* clip = findClip(project, clipId);
  if (!clip) return false;
  Effect effect;
  effect.id = makeId("fx");
  effect.name = effectName;
  clip->effects.push_back(effect);
  markDirty(project);
  return true;
}

Marker CutXEngine::addMarker(Project& project, std::int64_t frame, std::string message) {
  Marker marker;
  marker.id = makeId("marker");
  marker.frame = std::max<std::int64_t>(0, frame);
  marker.message = std::move(message);
  project.timeline.markers.push_back(marker);
  markDirty(project);
  return marker;
}

RenderJob CutXEngine::queueRender(Project& project, std::string preset) {
  RenderJob job;
  job.id = makeId("render");
  job.name = project.timeline.name + " - " + preset;
  job.preset = preset;
  job.format = preset == "Cinema" ? "MOV" : "MP4";
  job.codec = preset == "Cinema" ? "ProRes" : "H265";
  job.priority = static_cast<int>(project.renderQueue.size()) + 1;
  job.outputPath = "/Exports/" + project.name + "_" + preset + "." + lower(job.format);
  job.etaSeconds = 30;
  job.hardware = HardwareBackend::Auto;
  project.renderQueue.push_back(job);
  markDirty(project);
  return job;
}

bool CutXEngine::tickRenderQueue(Project& project) {
  auto it = std::find_if(project.renderQueue.begin(), project.renderQueue.end(), [](const RenderJob& job) {
    return job.status == RenderStatus::Queued || job.status == RenderStatus::Rendering;
  });
  if (it == project.renderQueue.end()) return false;
  it->status = RenderStatus::Rendering;
  it->progress = std::min(100, it->progress + 20);
  it->etaSeconds = std::max(0, it->etaSeconds - 6);
  if (it->progress >= 100) it->status = RenderStatus::Complete;
  markDirty(project);
  return true;
}

DecodePlan CutXEngine::createDecodePlan(const Project& project, const DecodeRequest& request) const {
  DecodePlan plan;
  const MediaAsset* asset = findAsset(project, request.assetId);
  if (!asset) return plan;

  plan.inputPath = asset->path;
  plan.streamType = request.audio || asset->kind == MediaKind::Audio ? "audio" : "video";
  plan.valid = true;
  plan.zeroCopyPreview = !request.audio;

  HardwareBackend backend = request.hardware;
  if (backend == HardwareBackend::Auto) {
    if (platform_.metalReady) backend = HardwareBackend::Metal;
    else if (platform_.nvdecReady) backend = HardwareBackend::NVDEC;
    else if (platform_.quickSyncReady) backend = HardwareBackend::QuickSync;
    else if (platform_.rocmReady) backend = HardwareBackend::ROCm;
    else backend = HardwareBackend::CPU;
  }

  plan.hardwarePath = hardwareBackendName(backend);
  if (plan.streamType == "audio") {
    plan.sampleFormat = "f32-planar";
    plan.zeroCopyPreview = false;
  } else if (asset->colorSpace == "Camera Log") {
    plan.pixelFormat = "p010le";
  }
  return plan;
}

PlaybackPipelinePlan CutXEngine::createPlaybackPipelinePlan(
  const Project& project,
  const std::string& assetId,
  bool timelinePlayback,
  bool preferProxy
) const {
  PlaybackPipelinePlan plan;
  const MediaAsset* asset = findAsset(project, assetId);
  if (!asset || asset->offline || asset->path.empty()) {
    plan.engine = PlaybackEngine::Unavailable;
    plan.valid = false;
    return plan;
  }

  const bool proxyAvailable = asset->proxyLinked && !asset->proxyPath.empty();
  plan.sourcePath = asset->path;
  plan.useProxy = preferProxy || (timelinePlayback && proxyAvailable);
  plan.playbackPath = plan.useProxy && proxyAvailable ? asset->proxyPath : asset->path;
  plan.lowLatency = true;
  plan.frameAccurateSeek = true;
  plan.valid = true;

  if (platform_.metalReady) {
    plan.hardwareDecoder = "videotoolbox";
    plan.videoSink = "glimagesink";
  } else if (platform_.nvdecReady || platform_.cudaReady) {
    plan.hardwareDecoder = "nvdec";
    plan.videoSink = "glimagesink";
  } else if (platform_.quickSyncReady) {
    plan.hardwareDecoder = "qsv";
    plan.videoSink = "glimagesink";
  } else if (platform_.vulkanReady) {
    plan.hardwareDecoder = "vulkan";
    plan.videoSink = "gtkglsink";
  } else {
    plan.hardwareDecoder = "software";
    plan.videoSink = "autovideosink";
  }

  plan.audioSink = "autoaudiosink";
  plan.pipelineDescription =
    "uridecodebin uri=file://" + plan.playbackPath +
    " name=src src. ! queue max-size-time=200000000 leaky=downstream ! videoconvert ! " + plan.videoSink +
    " src. ! queue max-size-time=200000000 leaky=downstream ! audioconvert ! audioresample ! " + plan.audioSink;
  return plan;
}

ThumbnailJob CutXEngine::createThumbnailJob(const Project& project, const std::string& assetId, std::int64_t frame) const {
  ThumbnailJob job;
  const MediaAsset* asset = findAsset(project, assetId);
  job.id = makeId("thumb");
  job.assetId = assetId;
  job.frame = std::max<std::int64_t>(0, frame);
  job.width = 320;
  job.height = 180;
  job.outputPath = asset ? (project.name + ".cnx/cache/thumbnails/" + asset->id + "_" + std::to_string(job.frame) + ".jpg") : "";
  return job;
}

WaveformJob CutXEngine::createWaveformJob(const Project& project, const std::string& assetId) const {
  WaveformJob job;
  const MediaAsset* asset = findAsset(project, assetId);
  job.id = makeId("wave");
  job.assetId = assetId;
  job.sampleRate = 48000;
  job.peaksPerSecond = 120;
  job.outputPath = asset ? (project.name + ".cnx/cache/waveforms/" + asset->id + ".peaks") : "";
  return job;
}

ProxyJob CutXEngine::createProxyJob(Project& project, const std::string& assetId, std::string outputRoot, std::string codec, std::string resolution) {
  ProxyJob job;
  MediaAsset* asset = findAsset(project, assetId);
  job.id = makeId("proxy");
  job.assetId = assetId;
  job.codec = std::move(codec);
  job.resolution = std::move(resolution);
  if (!outputRoot.empty() && outputRoot.back() != '/' && outputRoot.back() != '\\') outputRoot += "/";
  if (asset) {
    const bool movFamily = job.codec == "ProRes Proxy" || job.codec == "DNxHD Proxy";
    job.sourcePath = asset->path;
    job.outputPath = outputRoot + asset->name + (movFamily ? ".mov" : ".mp4");
    job.hardware = platform_.nvencReady ? HardwareBackend::NVENC : (platform_.quickSyncReady ? HardwareBackend::QuickSync : HardwareBackend::CPU);
  }
  markDirty(project);
  return job;
}

bool CutXEngine::tickProxyJob(Project& project, ProxyJob& job) {
  if (job.status == RenderStatus::Complete || job.status == RenderStatus::Canceled || job.status == RenderStatus::Failed) return false;
  job.status = RenderStatus::Rendering;
  job.progress = std::min(100, job.progress + 25);
  if (job.progress >= 100) {
    job.status = RenderStatus::Complete;
    MediaAsset* asset = findAsset(project, job.assetId);
    if (asset) {
      asset->proxyLinked = true;
      asset->proxyPath = job.outputPath;
    }
  }
  markDirty(project);
  return true;
}

ColorPipeline CutXEngine::createColorPipeline(std::string inputSpace, std::string displaySpace) const {
  ColorPipeline pipeline;
  pipeline.inputColorSpace = std::move(inputSpace);
  pipeline.displaySpace = std::move(displaySpace);
  pipeline.acesEnabled = pipeline.inputColorSpace == "ACES" || pipeline.workingSpace == "ACEScg";
  pipeline.hdrEnabled = pipeline.displaySpace == "HDR10" || pipeline.displaySpace == "Rec2020";
  if (pipeline.displaySpace == "DCI-P3") pipeline.viewTransform = "P3 Cinema";
  if (pipeline.displaySpace == "HDR10") pipeline.viewTransform = "PQ HDR";
  if (pipeline.displaySpace == "Rec2020") pipeline.viewTransform = "Wide Gamut";
  return pipeline;
}

ProjectDatabasePlan CutXEngine::createProjectDatabasePlan(const Project& project, std::string projectRoot) const {
  if (!projectRoot.empty() && projectRoot.back() != '/' && projectRoot.back() != '\\') projectRoot += "/";
  ProjectDatabasePlan plan;
  plan.path = projectRoot + project.name + ".cnx/project.sqlite";
  plan.tables = {
    "recent_projects",
    "global_media_assets",
    "media_metadata",
    "global_lut_library",
    "module_media_links",
    "timeline_cache",
    "undo_history",
    "render_history",
    "proxy_links",
    "thumbnail_cache",
    "waveform_cache",
    "gpu_cache",
    "plugin_state"
  };
  return plan;
}

std::vector<GpuDevice> CutXEngine::enumerateGpuDevices() const {
  std::vector<GpuDevice> devices;
  if (platform_.metalReady) {
    devices.push_back({"gpu_metal_0", "Apple Metal GPU", HardwareBackend::Metal, 8192, true, true, true});
  }
  if (platform_.nvencReady || platform_.nvdecReady || platform_.cudaReady) {
    devices.push_back({"gpu_nvidia_0", "NVIDIA CUDA/NVENC/NVDEC", HardwareBackend::CUDA, 12288, platform_.nvdecReady, platform_.nvencReady, true});
  }
  if (platform_.rocmReady || platform_.amfReady) {
    devices.push_back({"gpu_amd_0", "AMD ROCm/AMF", HardwareBackend::ROCm, 12288, true, platform_.amfReady, true});
  }
  if (platform_.quickSyncReady) {
    devices.push_back({"gpu_intel_0", "Intel Quick Sync", HardwareBackend::QuickSync, 4096, true, true, true});
  }
  if (devices.empty()) {
    devices.push_back({"cpu_0", "CPU fallback", HardwareBackend::CPU, 0, true, true, false});
  }
  return devices;
}

PlaybackController CutXEngine::playbackCommand(PlaybackController controller, std::string command, std::int64_t timelineEndFrame) const {
  if (command == "space") {
    controller.state = controller.state == PlaybackState::PlayingForward ? PlaybackState::Paused : PlaybackState::PlayingForward;
    controller.speed = 1.0;
  } else if (command == "j") {
    controller.state = PlaybackState::PlayingReverse;
    controller.speed = controller.speed < 0 ? controller.speed * 2.0 : -1.0;
  } else if (command == "k") {
    controller.state = PlaybackState::Paused;
    controller.speed = 0.0;
  } else if (command == "l") {
    controller.state = PlaybackState::PlayingForward;
    controller.speed = controller.speed > 0 ? controller.speed * 2.0 : 1.0;
  } else if (command == "left") {
    controller.state = PlaybackState::Paused;
    controller.playheadFrame = std::max<std::int64_t>(0, controller.playheadFrame - 1);
  } else if (command == "right") {
    controller.state = PlaybackState::Paused;
    controller.playheadFrame = std::min(timelineEndFrame, controller.playheadFrame + 1);
  } else if (command == "loop") {
    controller.loop = !controller.loop;
    if (controller.loop) controller.state = PlaybackState::Looping;
  }
  if (controller.playheadFrame >= timelineEndFrame && controller.loop) controller.playheadFrame = 0;
  return controller;
}

AudioPipeline CutXEngine::createAudioPipeline() const {
  AudioPipeline pipeline;
  pipeline.sampleRate = 48000;
  pipeline.buses = 8;
  return pipeline;
}

RenderJob CutXEngine::queueSmartRender(Project& project, std::string preset, bool clusterRender) {
  RenderJob job = queueRender(project, std::move(preset));
  project.renderQueue.pop_back();
  job.smartRender = true;
  job.clusterRender = clusterRender;
  job.hardware = platform_.nvencReady ? HardwareBackend::NVENC : (platform_.metalReady ? HardwareBackend::Metal : HardwareBackend::Auto);
  job.etaSeconds = clusterRender ? 12 : 24;
  project.renderQueue.push_back(job);
  markDirty(project);
  return job;
}

std::vector<PluginManifest> CutXEngine::defaultPlugins() const {
  return {
    {"cutx.fx.transform", "Transform", PluginKind::Effect, "1.0", {"video"}, true},
    {"cutx.fx.gaussian_blur", "Gaussian Blur", PluginKind::Effect, "1.0", {"video"}, true},
    {"cutx.transition.cross_dissolve", "Cross Dissolve", PluginKind::Transition, "1.0", {"video"}, true},
    {"cutx.ai.scene_detect", "AI Scene Detection", PluginKind::AI, "1.0", {"video"}, true},
    {"cutx.ai.voice_isolation", "AI Voice Isolation", PluginKind::AI, "1.0", {"audio"}, true},
    {"cutx.export.youtube", "YouTube Export", PluginKind::Export, "1.0", {"mp4"}, true},
    {"cutx.export.cinema", "Cinema Master Export", PluginKind::Export, "1.0", {"mov", "mxf"}, true},
  };
}

std::vector<CachePolicy> CutXEngine::defaultCachePolicy(std::string projectRoot) const {
  if (!projectRoot.empty() && projectRoot.back() != '/' && projectRoot.back() != '\\') projectRoot += "/";
  return {
    {CacheKind::Memory, "", 4096, true},
    {CacheKind::Disk, projectRoot + ".cnx/cache/disk", 65536, true},
    {CacheKind::GPU, "", platform_.metalReady || platform_.cudaReady || platform_.quickSyncReady ? 6144u : 0u, platform_.metalReady || platform_.cudaReady || platform_.quickSyncReady},
  };
}

Timeline CutXEngine::createNestedTimeline(Project& project, std::string name) {
  Timeline nested;
  nested.id = makeId("timeline");
  nested.name = std::move(name);
  nested.frameRate = project.timeline.frameRate;
  nested.tracks = {
    {makeId("V"), "Nested Video 1", TrackKind::Video, false, false, false, 48, "#456466", {}},
    {makeId("A"), "Nested Audio 1", TrackKind::Audio, false, false, false, 48, "#1d3544", {}},
  };
  project.timeline.nestedTimelines.push_back(nested);
  markDirty(project);
  return nested;
}

std::optional<Clip> CutXEngine::createCompoundClip(Project& project, const std::vector<std::string>& clipIds, std::string name) {
  if (clipIds.empty()) return std::nullopt;
  Track* owner = nullptr;
  Clip* first = findClip(project, clipIds.front(), &owner);
  if (!first || !owner || owner->locked) return std::nullopt;

  std::int64_t start = first->startFrame;
  std::int64_t end = first->startFrame + first->durationFrames;
  for (const auto& id : clipIds) {
    Clip* clip = findClip(project, id);
    if (!clip) continue;
    start = std::min(start, clip->startFrame);
    end = std::max(end, clip->startFrame + clip->durationFrames);
  }

  Timeline nested = createNestedTimeline(project, name + " Timeline");
  Clip compound;
  compound.id = makeId("compound");
  compound.name = std::move(name);
  compound.assetId = "compound";
  compound.kind = owner->kind;
  compound.startFrame = start;
  compound.durationFrames = std::max<std::int64_t>(1, end - start);
  compound.compound = true;
  compound.nestedTimelineId = nested.id;

  owner->clips.erase(std::remove_if(owner->clips.begin(), owner->clips.end(), [&](const Clip& clip) {
    return std::find(clipIds.begin(), clipIds.end(), clip.id) != clipIds.end();
  }), owner->clips.end());
  owner->clips.push_back(compound);
  markDirty(project);
  return compound;
}

GlobalMediaPool CutXEngine::createGlobalMediaPool(std::string projectRoot) const {
  if (!projectRoot.empty() && projectRoot.back() != '/' && projectRoot.back() != '\\') projectRoot += "/";
  GlobalMediaPool pool;
  pool.id = makeId("global_media_pool");
  pool.databasePath = projectRoot + "global_media_pool.sqlite";
  pool.lutLibrary = {
    {makeId("lut"), "CNX Rec709 Clean", "/CiNENOX/LUTs/CNX_Rec709_Clean.cube", "CNX LUTs", true, {"CutX", "CineColor", "AI VFX"}},
    {makeId("lut"), "CNX Midnight Teal", "/CiNENOX/LUTs/CNX_Midnight_Teal.cube", "CNX LUTs", true, {"CutX", "CineColor", "AI VFX"}},
  };
  return pool;
}

std::string CutXEngine::globalMediaPoolSchemaSql() const {
  return
    "CREATE TABLE IF NOT EXISTS global_media_assets ("
    "id TEXT PRIMARY KEY,"
    "file_path TEXT UNIQUE NOT NULL,"
    "proxy_path TEXT,"
    "thumbnail_path TEXT,"
    "waveform_path TEXT,"
    "duration_frames INTEGER,"
    "resolution TEXT,"
    "fps REAL,"
    "codec TEXT,"
    "color_space TEXT,"
    "audio_channels INTEGER,"
    "metadata_json TEXT,"
    "tags_json TEXT,"
    "favorite INTEGER DEFAULT 0,"
    "creation_date TEXT,"
    "modification_date TEXT,"
    "category TEXT"
    ");"
    "CREATE TABLE IF NOT EXISTS global_lut_library ("
    "id TEXT PRIMARY KEY,"
    "name TEXT,"
    "file_path TEXT UNIQUE,"
    "library TEXT,"
    "cube INTEGER DEFAULT 1"
    ");"
    "CREATE TABLE IF NOT EXISTS module_media_links ("
    "asset_id TEXT NOT NULL,"
    "module_name TEXT NOT NULL,"
    "PRIMARY KEY(asset_id,module_name)"
    ");"
    "CREATE TABLE IF NOT EXISTS thumbnail_cache (asset_id TEXT PRIMARY KEY,path TEXT,status TEXT);"
    "CREATE TABLE IF NOT EXISTS waveform_cache (asset_id TEXT PRIMARY KEY,path TEXT,status TEXT);"
    "CREATE TABLE IF NOT EXISTS proxy_links (asset_id TEXT PRIMARY KEY,proxy_path TEXT,status TEXT);";
}

std::vector<MediaAsset> CutXEngine::assetsForModule(const Project& project, std::string moduleName) const {
  std::vector<MediaAsset> result;
  for (const auto& asset : project.globalMediaPool.assets) {
    if (std::find(asset.linkedModules.begin(), asset.linkedModules.end(), moduleName) != asset.linkedModules.end()) {
      result.push_back(asset);
    }
  }
  return result;
}

bool CutXEngine::updateGlobalMetadata(Project& project, const std::string& assetId, std::string metadataJson) {
  MediaAsset* asset = findAsset(project, assetId);
  if (!asset) return false;
  asset->metadataJson = std::move(metadataJson);
  asset->modificationDate = isoNow();
  markDirty(project);
  return true;
}

bool CutXEngine::addGlobalTag(Project& project, const std::string& assetId, std::string tag) {
  MediaAsset* asset = findAsset(project, assetId);
  if (!asset) return false;
  if (std::find(asset->tags.begin(), asset->tags.end(), tag) == asset->tags.end()) {
    asset->tags.push_back(std::move(tag));
    asset->modificationDate = isoNow();
    markDirty(project);
  }
  return true;
}

LutAsset CutXEngine::addLut(Project& project, std::string path, std::string library) {
  LutAsset lut;
  lut.id = makeId("lut");
  lut.name = fileNameOf(path);
  lut.path = std::move(path);
  lut.library = std::move(library);
  lut.cube = extensionOf(lut.path) == "cube";
  lut.sharedWith = {"CutX", "CineColor", "AI VFX"};
  project.globalMediaPool.lutLibrary.push_back(lut);
  markDirty(project);
  return lut;
}

std::string CutXEngine::serializeCutxProject(const Project& project) const {
  std::ostringstream out;
  out << "{";
  out << "\"schema\":\"com.cinenox.project\",";
  out << "\"extension\":\".cnx\",";
  out << "\"projectId\":\"" << jsonEscape(project.id) << "\",";
  out << "\"name\":\"" << jsonEscape(project.name) << "\",";
  out << "\"version\":" << project.version << ",";
  out << "\"settings\":{\"frameRate\":" << project.settings.frameRate << ",\"width\":" << project.settings.width
      << ",\"height\":" << project.settings.height << ",\"colorSpace\":\"" << jsonEscape(project.settings.colorSpace) << "\"},";
  out << "\"database\":\"" << jsonEscape(project.databasePath) << "\",";
  out << "\"globalMediaPool\":{\"id\":\"" << jsonEscape(project.globalMediaPool.id) << "\",";
  out << "\"database\":\"" << jsonEscape(project.globalMediaPool.databasePath) << "\",";
  out << "\"modules\":[";
  for (std::size_t i = 0; i < project.globalMediaPool.modules.size(); ++i) {
    if (i) out << ",";
    out << "\"" << jsonEscape(project.globalMediaPool.modules[i]) << "\"";
  }
  out << "]},";
  out << "\"timeline\":" << otioLikeJson(project) << ",";
  out << "\"media\":[";
  for (std::size_t i = 0; i < project.globalMediaPool.assets.size(); ++i) {
    const auto& asset = project.globalMediaPool.assets[i];
    if (i) out << ",";
    out << "{\"id\":\"" << jsonEscape(asset.id) << "\",\"name\":\"" << jsonEscape(asset.name) << "\",";
    out << "\"category\":\"" << jsonEscape(asset.category) << "\",";
    out << "\"path\":\"" << jsonEscape(asset.path) << "\",\"proxy\":\"" << jsonEscape(asset.proxyPath) << "\",";
    out << "\"thumbnail\":\"" << jsonEscape(asset.thumbnailPath) << "\",\"waveform\":\"" << jsonEscape(asset.waveformPath) << "\"}";
  }
  out << "]}";
  return out.str();
}

std::string CutXEngine::exportPlanJson(const Project& project) const {
  std::ostringstream out;
  out << "{";
  out << "\"schema\":\"com.cinenox.cnx.project\",";
  out << "\"name\":\"" << jsonEscape(project.name) << "\",";
  out << "\"platform\":\"" << jsonEscape(project.platform.os) << "\",";
  out << "\"extension\":\"" << jsonEscape(project.extension) << "\",";
  out << "\"globalMedia\":" << project.globalMediaPool.assets.size() << ",";
  out << "\"tracks\":" << project.timeline.tracks.size() << ",";
  out << "\"renderJobs\":[";
  for (std::size_t i = 0; i < project.renderQueue.size(); ++i) {
    const auto& job = project.renderQueue[i];
    if (i) out << ",";
    out << "{";
    out << "\"name\":\"" << jsonEscape(job.name) << "\",";
    out << "\"preset\":\"" << jsonEscape(job.preset) << "\",";
    out << "\"format\":\"" << jsonEscape(job.format) << "\",";
    out << "\"codec\":\"" << jsonEscape(job.codec) << "\",";
    out << "\"hardware\":\"" << jsonEscape(hardwareBackendName(job.hardware)) << "\",";
    out << "\"smartRender\":" << (job.smartRender ? "true" : "false") << ",";
    out << "\"clusterRender\":" << (job.clusterRender ? "true" : "false") << ",";
    out << "\"status\":\"" << renderStatusName(job.status) << "\",";
    out << "\"progress\":" << job.progress;
    out << "}";
  }
  out << "]}";
  return out.str();
}

std::string CutXEngine::otioLikeJson(const Project& project) const {
  auto writeTimeline = [&](const Timeline& timeline) {
    std::ostringstream out;
    out << "{\"OTIO_SCHEMA\":\"Timeline.1\",\"name\":\"" << jsonEscape(timeline.name) << "\",\"tracks\":[";
    for (std::size_t t = 0; t < timeline.tracks.size(); ++t) {
      const auto& track = timeline.tracks[t];
      if (t) out << ",";
      out << "{\"OTIO_SCHEMA\":\"Track.1\",\"name\":\"" << jsonEscape(track.name) << "\",\"children\":[";
      for (std::size_t c = 0; c < track.clips.size(); ++c) {
        const auto& clip = track.clips[c];
        if (c) out << ",";
        out << "{\"OTIO_SCHEMA\":\"Clip.2\",\"name\":\"" << jsonEscape(clip.name) << "\",";
        out << "\"start\":" << clip.startFrame << ",\"duration\":" << clip.durationFrames;
        if (clip.compound && clip.nestedTimelineId.has_value()) {
          out << ",\"compound\":true,\"nestedTimeline\":\"" << jsonEscape(*clip.nestedTimelineId) << "\"";
        }
        out << "}";
      }
      out << "]}";
    }
    out << "],\"nestedTimelines\":[";
    for (std::size_t n = 0; n < timeline.nestedTimelines.size(); ++n) {
      if (n) out << ",";
      out << "{\"OTIO_SCHEMA\":\"Timeline.1\",\"name\":\"" << jsonEscape(timeline.nestedTimelines[n].name) << "\",\"id\":\""
          << jsonEscape(timeline.nestedTimelines[n].id) << "\"}";
    }
    out << "]}";
    return out.str();
  };
  return writeTimeline(project.timeline);
}

const PlatformCapabilities& CutXEngine::platform() const {
  return platform_;
}

std::string CutXEngine::makeId(const std::string& prefix) {
  return prefix + "_" + std::to_string(g_idCounter.fetch_add(1));
}

MediaKind CutXEngine::detectMediaKind(const std::string& path) {
  const auto ext = extensionOf(path);
  if (isRawCameraExtension(ext)) return MediaKind::Raw;
  if (ext == "mp4" || ext == "mov" || ext == "mkv" || ext == "avi" || ext == "webm" || ext == "mxf" || ext == "m4v" || ext == "mts" || ext == "m2ts") return MediaKind::Video;
  if (ext == "wav" || ext == "mp3" || ext == "aac" || ext == "flac") return MediaKind::Audio;
  if (ext == "png" || ext == "jpg" || ext == "jpeg" || ext == "tiff" || ext == "exr" || ext == "psd") return MediaKind::Image;
  if (ext == "cube") return MediaKind::Lut;
  if (ext == "srt" || ext == "vtt" || ext == "ass") return MediaKind::Subtitle;
  if (ext == "fbx" || ext == "obj" || ext == "abc" || ext == "usd" || ext == "usdz") return MediaKind::ThreeDAsset;
  return MediaKind::Unknown;
}

Track* CutXEngine::findTrack(Project& project, const std::string& trackId) {
  auto it = std::find_if(project.timeline.tracks.begin(), project.timeline.tracks.end(), [&](const Track& track) {
    return track.id == trackId;
  });
  return it == project.timeline.tracks.end() ? nullptr : &(*it);
}

Clip* CutXEngine::findClip(Project& project, const std::string& clipId, Track** owner) {
  for (auto& track : project.timeline.tracks) {
    auto it = std::find_if(track.clips.begin(), track.clips.end(), [&](const Clip& clip) {
      return clip.id == clipId;
    });
    if (it != track.clips.end()) {
      if (owner) *owner = &track;
      return &(*it);
    }
  }
  return nullptr;
}

MediaAsset* CutXEngine::findAsset(Project& project, const std::string& assetId) {
  auto it = std::find_if(project.globalMediaPool.assets.begin(), project.globalMediaPool.assets.end(), [&](const MediaAsset& asset) {
    return asset.id == assetId;
  });
  return it == project.globalMediaPool.assets.end() ? nullptr : &(*it);
}

const MediaAsset* CutXEngine::findAsset(const Project& project, const std::string& assetId) {
  auto it = std::find_if(project.globalMediaPool.assets.begin(), project.globalMediaPool.assets.end(), [&](const MediaAsset& asset) {
    return asset.id == assetId;
  });
  return it == project.globalMediaPool.assets.end() ? nullptr : &(*it);
}

void CutXEngine::markDirty(Project& project) {
  project.dirty = true;
  ++project.version;
}

} // namespace cutx

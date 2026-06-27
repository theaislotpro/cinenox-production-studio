#pragma once

#include <cstdint>
#include <optional>
#include <string>
#include <vector>

namespace cutx {

enum class MediaKind {
  Unknown,
  Video,
  Audio,
  Image,
  Raw,
  Lut,
  VfxAsset,
  ThreeDAsset,
  Subtitle
};

enum class TrackKind {
  Video,
  Audio,
  Bus
};

enum class RenderStatus {
  Queued,
  Rendering,
  Paused,
  Complete,
  Failed,
  Canceled
};

enum class HardwareBackend {
  Auto,
  CPU,
  CUDA,
  NVENC,
  NVDEC,
  ROCm,
  AMF,
  QuickSync,
  Metal,
  Vulkan
};

enum class PlaybackState {
  Stopped,
  PlayingForward,
  PlayingReverse,
  Paused,
  Looping
};

enum class PlaybackEngine {
  GStreamer,
  TestPattern,
  Unavailable
};

enum class CacheKind {
  Memory,
  Disk,
  GPU
};

enum class PluginKind {
  Effect,
  Transition,
  AI,
  Export
};

struct PlatformCapabilities {
  std::string os;
  bool ffmpegAdapterReady = true;
  bool openTimelineIoAdapterReady = true;
  bool openColorIoAdapterReady = true;
  bool sqliteAdapterReady = true;
  bool rCreateXAdapterReady = true;
  bool cudaReady = false;
  bool nvencReady = false;
  bool nvdecReady = false;
  bool rocmReady = false;
  bool amfReady = false;
  bool quickSyncReady = false;
  bool metalReady = false;
  bool vulkanReady = false;
};

struct MediaAsset {
  std::string id;
  std::string name;
  std::string path;
  std::string category = "Metadata";
  MediaKind kind = MediaKind::Unknown;
  std::int64_t durationFrames = 1;
  double frameRate = 24.0;
  std::string resolution = "1920x1080";
  std::string codec = "unknown";
  int audioChannels = 0;
  bool offline = false;
  bool favorite = false;
  bool proxyLinked = false;
  std::string proxyPath;
  std::string thumbnailPath;
  std::string waveformPath;
  std::string colorSpace = "Rec709";
  std::string timecodeStart = "01:00:00:00";
  std::string metadataJson = "{}";
  std::vector<std::string> tags;
  std::string creationDate;
  std::string modificationDate;
  std::vector<std::string> linkedModules;
};

struct LutAsset {
  std::string id;
  std::string name;
  std::string path;
  std::string library = "CNX LUTs";
  bool cube = true;
  std::vector<std::string> sharedWith;
};

struct GlobalMediaPool {
  std::string id;
  std::string databasePath;
  std::vector<MediaAsset> assets;
  std::vector<LutAsset> lutLibrary;
  std::vector<std::string> modules = {
    "Media",
    "CutX",
    "CineColor",
    "AI VFX",
    "Audio Production",
    "AI Studio",
    "Delivery",
    "rDrive"
  };
};

struct Keyframe {
  std::string property;
  std::int64_t frame = 0;
  double value = 0.0;
  std::string interpolation = "Linear";
};

struct Effect {
  std::string id;
  std::string name;
  bool enabled = true;
  std::vector<Keyframe> keyframes;
};

struct Clip {
  std::string id;
  std::string assetId;
  std::string name;
  TrackKind kind = TrackKind::Video;
  std::int64_t startFrame = 0;
  std::int64_t durationFrames = 1;
  std::int64_t inFrame = 0;
  double speed = 1.0;
  std::vector<Effect> effects;
  std::optional<std::string> nestedTimelineId;
  bool compound = false;
};

struct Track {
  std::string id;
  std::string name;
  TrackKind kind = TrackKind::Video;
  bool locked = false;
  bool muted = false;
  bool solo = false;
  int height = 48;
  std::string color = "#4f6f72";
  std::vector<Clip> clips;
};

struct Marker {
  std::string id;
  std::int64_t frame = 0;
  std::string color = "#d63b3b";
  std::string message;
  std::string status = "pending";
};

struct Timeline {
  std::string id;
  std::string name = "Timeline 1";
  double frameRate = 24.0;
  std::vector<Track> tracks;
  std::vector<Marker> markers;
  std::vector<Timeline> nestedTimelines;
};

struct RenderJob {
  std::string id;
  std::string name;
  std::string preset;
  std::string format;
  std::string codec;
  std::string outputPath;
  RenderStatus status = RenderStatus::Queued;
  int priority = 0;
  int progress = 0;
  int etaSeconds = 0;
  bool smartRender = false;
  bool clusterRender = false;
  HardwareBackend hardware = HardwareBackend::Auto;
};

struct ProjectSettings {
  double frameRate = 24.0;
  int width = 3840;
  int height = 2160;
  std::string aspectRatio = "16:9";
  std::string colorSpace = "Rec709";
};

struct Project {
  std::string id;
  std::string name;
  int version = 1;
  bool dirty = false;
  std::string preset = "Cinema";
  ProjectSettings settings;
  GlobalMediaPool globalMediaPool;
  Timeline timeline;
  std::vector<RenderJob> renderQueue;
  PlatformCapabilities platform;
  std::string extension = ".cnx";
  std::string databasePath;
};

struct DecodeRequest {
  std::string assetId;
  std::int64_t frame = 0;
  HardwareBackend hardware = HardwareBackend::Auto;
  bool audio = false;
};

struct DecodePlan {
  std::string engine = "FFmpeg";
  std::string inputPath;
  std::string streamType = "video";
  std::string pixelFormat = "yuv420p";
  std::string sampleFormat = "fltp";
  std::string hardwarePath;
  bool zeroCopyPreview = false;
  bool valid = false;
};

struct PlaybackPipelinePlan {
  PlaybackEngine engine = PlaybackEngine::GStreamer;
  std::string sourcePath;
  std::string playbackPath;
  std::string audioPath;
  std::string videoSink = "auto";
  std::string audioSink = "auto";
  std::string hardwareDecoder = "auto";
  std::string pipelineDescription;
  bool useProxy = true;
  bool lowLatency = true;
  bool frameAccurateSeek = true;
  bool valid = false;
};

struct ThumbnailJob {
  std::string id;
  std::string assetId;
  std::string outputPath;
  int width = 320;
  int height = 180;
  std::int64_t frame = 0;
};

struct WaveformJob {
  std::string id;
  std::string assetId;
  std::string outputPath;
  int sampleRate = 48000;
  int peaksPerSecond = 120;
};

struct ProxyJob {
  std::string id;
  std::string assetId;
  std::string sourcePath;
  std::string outputPath;
  std::string codec = "H264";
  std::string resolution = "1080p";
  std::string bitrate = "8M";
  HardwareBackend hardware = HardwareBackend::Auto;
  RenderStatus status = RenderStatus::Queued;
  int progress = 0;
};

struct ColorPipeline {
  std::string inputColorSpace = "Rec709";
  std::string workingSpace = "ACEScg";
  std::string displaySpace = "Rec709";
  std::string viewTransform = "Filmic";
  bool hdrEnabled = false;
  bool acesEnabled = false;
};

struct ProjectDatabasePlan {
  std::string path;
  std::vector<std::string> tables;
  bool walMode = true;
  bool timelineCacheEnabled = true;
  bool undoHistoryEnabled = true;
};

struct GpuDevice {
  std::string id;
  std::string name;
  HardwareBackend backend = HardwareBackend::CPU;
  int memoryMb = 0;
  bool decode = false;
  bool encode = false;
  bool preview = false;
};

struct PlaybackController {
  PlaybackState state = PlaybackState::Stopped;
  std::int64_t playheadFrame = 0;
  double speed = 1.0;
  bool loop = false;
  bool gpuPreview = true;
};

struct AudioPipeline {
  bool waveform = true;
  bool mixer = true;
  bool eq = true;
  bool noiseReduction = true;
  bool audioSync = true;
  int sampleRate = 48000;
  int buses = 4;
};

struct PluginManifest {
  std::string id;
  std::string name;
  PluginKind kind = PluginKind::Effect;
  std::string apiVersion = "1.0";
  std::vector<std::string> supportedFormats;
  bool sandboxed = true;
};

struct CachePolicy {
  CacheKind kind = CacheKind::Memory;
  std::string path;
  std::uint64_t budgetMb = 1024;
  bool enabled = true;
};

class CutXEngine {
public:
  CutXEngine();

  Project createProject(std::string name, std::string preset = "Cinema") const;
  MediaAsset importMedia(Project& project, const std::string& path, std::int64_t durationFrames, double frameRate);

  std::optional<Clip> appendClip(Project& project, const std::string& assetId, const std::string& trackId);
  std::optional<Clip> insertClip(Project& project, const std::string& assetId, const std::string& trackId, std::int64_t frame);
  std::optional<Clip> overwriteClip(Project& project, const std::string& assetId, const std::string& trackId, std::int64_t frame);
  bool splitClip(Project& project, const std::string& clipId, std::int64_t frame);
  bool rippleDelete(Project& project, const std::string& clipId);
  bool addEffect(Project& project, const std::string& clipId, const std::string& effectName);
  Marker addMarker(Project& project, std::int64_t frame, std::string message);

  RenderJob queueRender(Project& project, std::string preset);
  bool tickRenderQueue(Project& project);

  DecodePlan createDecodePlan(const Project& project, const DecodeRequest& request) const;
  PlaybackPipelinePlan createPlaybackPipelinePlan(
    const Project& project,
    const std::string& assetId,
    bool timelinePlayback,
    bool preferProxy
  ) const;
  ThumbnailJob createThumbnailJob(const Project& project, const std::string& assetId, std::int64_t frame) const;
  WaveformJob createWaveformJob(const Project& project, const std::string& assetId) const;
  ProxyJob createProxyJob(Project& project, const std::string& assetId, std::string outputRoot, std::string codec, std::string resolution);
  bool tickProxyJob(Project& project, ProxyJob& job);
  ColorPipeline createColorPipeline(std::string inputSpace, std::string displaySpace) const;
  ProjectDatabasePlan createProjectDatabasePlan(const Project& project, std::string projectRoot) const;
  std::vector<GpuDevice> enumerateGpuDevices() const;
  PlaybackController playbackCommand(PlaybackController controller, std::string command, std::int64_t timelineEndFrame) const;
  AudioPipeline createAudioPipeline() const;
  RenderJob queueSmartRender(Project& project, std::string preset, bool clusterRender);
  std::vector<PluginManifest> defaultPlugins() const;
  std::vector<CachePolicy> defaultCachePolicy(std::string projectRoot) const;
  Timeline createNestedTimeline(Project& project, std::string name);
  std::optional<Clip> createCompoundClip(Project& project, const std::vector<std::string>& clipIds, std::string name);
  GlobalMediaPool createGlobalMediaPool(std::string projectRoot) const;
  std::string globalMediaPoolSchemaSql() const;
  std::vector<MediaAsset> assetsForModule(const Project& project, std::string moduleName) const;
  bool updateGlobalMetadata(Project& project, const std::string& assetId, std::string metadataJson);
  bool addGlobalTag(Project& project, const std::string& assetId, std::string tag);
  LutAsset addLut(Project& project, std::string path, std::string library);
  std::string serializeCutxProject(const Project& project) const;
  std::string exportPlanJson(const Project& project) const;
  std::string otioLikeJson(const Project& project) const;
  const PlatformCapabilities& platform() const;

private:
  PlatformCapabilities platform_;

  static std::string makeId(const std::string& prefix);
  static MediaKind detectMediaKind(const std::string& path);
  static Track* findTrack(Project& project, const std::string& trackId);
  static Clip* findClip(Project& project, const std::string& clipId, Track** owner = nullptr);
  static MediaAsset* findAsset(Project& project, const std::string& assetId);
  static const MediaAsset* findAsset(const Project& project, const std::string& assetId);
  static void markDirty(Project& project);
};

} // namespace cutx

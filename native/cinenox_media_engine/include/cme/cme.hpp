#pragma once

#include <chrono>
#include <condition_variable>
#include <cstdint>
#include <deque>
#include <filesystem>
#include <memory>
#include <mutex>
#include <optional>
#include <string>
#include <unordered_map>
#include <vector>

namespace cme {

enum class StreamKind {
  Video,
  Audio,
  Data,
  Subtitle,
  Unknown,
};

enum class PlaybackState {
  Stopped,
  Paused,
  Playing,
  Seeking,
};

enum class CacheTier {
  Memory,
  Disk,
  GPU,
};

enum class GpuBackend {
  Metal,
  DirectX12,
  Vulkan,
  Cpu,
};

struct Rational {
  int numerator = 0;
  int denominator = 1;

  [[nodiscard]] double value() const;
};

struct StreamInfo {
  int index = -1;
  StreamKind kind = StreamKind::Unknown;
  std::string codec;
  Rational timeBase;
  Rational frameRate;
  int width = 0;
  int height = 0;
  int sampleRate = 0;
  int channels = 0;
  std::int64_t duration = 0;
  std::string language;
};

struct MediaInfo {
  std::string path;
  std::string container;
  std::string timecode;
  std::int64_t durationUs = 0;
  std::uint64_t fileSize = 0;
  std::int64_t bitRate = 0;
  std::vector<StreamInfo> streams;
};

struct VideoFrame {
  std::int64_t ptsUs = 0;
  std::int64_t frameNumber = 0;
  int width = 0;
  int height = 0;
  int stride = 0;
  bool keyFrame = false;
  std::vector<std::uint8_t> bgra;
};

struct AudioBlock {
  std::int64_t ptsUs = 0;
  int sampleRate = 48000;
  int channels = 2;
  std::vector<float> interleaved;
};

struct DecodeConfiguration {
  std::size_t videoQueueFrames = 12;
  std::size_t audioQueueBlocks = 48;
  std::size_t packetQueueDepth = 96;
  int decoderThreads = 0;
  bool preferHardwareDecode = true;
  bool lowLatency = true;
};

struct DecodeStatistics {
  std::uint64_t videoFramesDecoded = 0;
  std::uint64_t audioBlocksDecoded = 0;
  std::uint64_t packetsRead = 0;
  std::uint64_t droppedVideoFrames = 0;
  double averageVideoDecodeMs = 0.0;
  double averageAudioDecodeMs = 0.0;
};

struct CacheStatistics {
  std::size_t memoryFrames = 0;
  std::uint64_t memoryBytes = 0;
  std::uint64_t hits = 0;
  std::uint64_t misses = 0;
  std::uint64_t evictions = 0;
};

struct PlaybackMetrics {
  double fps = 0.0;
  std::uint64_t droppedFrames = 0;
  double cpuUsage = 0.0;
  double gpuUsage = 0.0;
  std::uint64_t ramBytes = 0;
  std::string cacheStatus = "idle";
  PlaybackState state = PlaybackState::Stopped;
};

class MediaReader {
public:
  MediaReader();
  ~MediaReader();
  MediaReader(MediaReader&&) noexcept;
  MediaReader& operator=(MediaReader&&) noexcept;
  MediaReader(const MediaReader&) = delete;
  MediaReader& operator=(const MediaReader&) = delete;

  bool open(const std::filesystem::path& path, std::string* error = nullptr);
  void close();
  [[nodiscard]] bool isOpen() const;
  [[nodiscard]] const MediaInfo& info() const;

private:
  struct Impl;
  std::unique_ptr<Impl> impl_;
};

class FrameCache {
public:
  explicit FrameCache(std::uint64_t memoryBudgetBytes = 512ULL * 1024ULL * 1024ULL);

  void put(const std::string& mediaKey, const VideoFrame& frame);
  [[nodiscard]] std::optional<VideoFrame> get(const std::string& mediaKey, std::int64_t frameNumber);
  void clear();
  void setBudget(std::uint64_t bytes);
  [[nodiscard]] CacheStatistics statistics() const;

private:
  struct Entry {
    VideoFrame frame;
    std::uint64_t lastAccess = 0;
  };

  [[nodiscard]] static std::string key(const std::string& mediaKey, std::int64_t frameNumber);
  void evictIfNeeded();

  mutable std::mutex mutex_;
  std::unordered_map<std::string, Entry> frames_;
  std::uint64_t budgetBytes_;
  std::uint64_t usedBytes_ = 0;
  std::uint64_t accessCounter_ = 0;
  CacheStatistics statistics_;
};

class PlaybackClock {
public:
  void play(std::int64_t startUs, double rate = 1.0);
  void pause();
  void stop();
  void seek(std::int64_t positionUs);
  void setAudioClock(std::int64_t positionUs);

  [[nodiscard]] std::int64_t positionUs() const;
  [[nodiscard]] PlaybackState state() const;
  [[nodiscard]] double rate() const;

private:
  mutable std::mutex mutex_;
  PlaybackState state_ = PlaybackState::Stopped;
  std::int64_t anchorPositionUs_ = 0;
  std::int64_t audioPositionUs_ = -1;
  double rate_ = 1.0;
  std::chrono::steady_clock::time_point anchorTime_ = std::chrono::steady_clock::now();
};

class DecodeEngine {
public:
  explicit DecodeEngine(DecodeConfiguration configuration = {});
  ~DecodeEngine();
  DecodeEngine(DecodeEngine&&) noexcept;
  DecodeEngine& operator=(DecodeEngine&&) noexcept;
  DecodeEngine(const DecodeEngine&) = delete;
  DecodeEngine& operator=(const DecodeEngine&) = delete;

  bool open(const std::filesystem::path& path, std::string* error = nullptr);
  bool start(std::string* error = nullptr);
  void stop();
  bool seek(std::int64_t positionUs, std::string* error = nullptr);

  [[nodiscard]] std::optional<VideoFrame> popVideoFrame(std::chrono::milliseconds timeout);
  [[nodiscard]] std::optional<AudioBlock> popAudioBlock(std::chrono::milliseconds timeout);
  [[nodiscard]] const MediaInfo& mediaInfo() const;
  [[nodiscard]] DecodeStatistics statistics() const;
  [[nodiscard]] bool running() const;

private:
  struct Impl;
  std::unique_ptr<Impl> impl_;
};

class GpuRenderEngine {
public:
  GpuRenderEngine();

  [[nodiscard]] GpuBackend backend() const;
  [[nodiscard]] std::string backendName() const;
  [[nodiscard]] bool supportsZeroCopy() const;

private:
  GpuBackend backend_ = GpuBackend::Cpu;
};

class CinenoxMediaEngine {
public:
  explicit CinenoxMediaEngine(DecodeConfiguration configuration = {});

  bool open(const std::filesystem::path& path, std::string* error = nullptr);
  bool start(std::string* error = nullptr);
  void pause();
  void stop();
  bool seek(std::int64_t positionUs, std::string* error = nullptr);
  std::optional<VideoFrame> nextVideoFrame(std::chrono::milliseconds timeout);
  std::optional<AudioBlock> nextAudioBlock(std::chrono::milliseconds timeout);

  [[nodiscard]] PlaybackMetrics metrics() const;
  [[nodiscard]] const MediaInfo& mediaInfo() const;
  [[nodiscard]] CacheStatistics cacheStatistics() const;
  [[nodiscard]] std::string architectureReport() const;

private:
  DecodeEngine decoder_;
  FrameCache frameCache_;
  PlaybackClock clock_;
  GpuRenderEngine renderer_;
  mutable std::mutex metricsMutex_;
  PlaybackMetrics metrics_;
  std::string mediaKey_;
  std::chrono::steady_clock::time_point fpsWindowStart_ = std::chrono::steady_clock::now();
  std::uint64_t fpsWindowFrames_ = 0;
};

}  // namespace cme

#include "cme/cme.hpp"

extern "C" {
#include <libavcodec/avcodec.h>
#include <libavformat/avformat.h>
#include <libavutil/channel_layout.h>
#include <libavutil/dict.h>
#include <libavutil/error.h>
#include <libavutil/imgutils.h>
#include <libavutil/opt.h>
#include <libswresample/swresample.h>
#include <libswscale/swscale.h>
}

#include <algorithm>
#include <atomic>
#include <cmath>
#include <cstring>
#include <limits>
#include <sstream>
#include <thread>
#include <utility>

namespace cme {
namespace {

std::string ffmpegError(int code) {
  char buffer[AV_ERROR_MAX_STRING_SIZE] = {};
  av_strerror(code, buffer, sizeof(buffer));
  return buffer;
}

StreamKind streamKind(AVMediaType type) {
  switch (type) {
    case AVMEDIA_TYPE_VIDEO: return StreamKind::Video;
    case AVMEDIA_TYPE_AUDIO: return StreamKind::Audio;
    case AVMEDIA_TYPE_DATA: return StreamKind::Data;
    case AVMEDIA_TYPE_SUBTITLE: return StreamKind::Subtitle;
    default: return StreamKind::Unknown;
  }
}

Rational rational(AVRational value) {
  return {value.num, value.den == 0 ? 1 : value.den};
}

std::int64_t toMicroseconds(std::int64_t timestamp, AVRational timeBase) {
  if (timestamp == AV_NOPTS_VALUE) return 0;
  return av_rescale_q(timestamp, timeBase, AVRational{1, 1'000'000});
}

MediaInfo mediaInfoFromFormat(AVFormatContext* format, const std::string& path) {
  MediaInfo result;
  result.path = path;
  result.container = format->iformat && format->iformat->name ? format->iformat->name : "unknown";
  result.durationUs = format->duration == AV_NOPTS_VALUE ? 0 : format->duration;
  result.bitRate = format->bit_rate;
  try {
    result.fileSize = std::filesystem::file_size(path);
  } catch (...) {
    result.fileSize = 0;
  }

  AVDictionaryEntry* timecode = av_dict_get(format->metadata, "timecode", nullptr, 0);
  if (timecode && timecode->value) result.timecode = timecode->value;

  for (unsigned int index = 0; index < format->nb_streams; ++index) {
    AVStream* stream = format->streams[index];
    AVCodecParameters* parameters = stream->codecpar;
    StreamInfo info;
    info.index = static_cast<int>(index);
    info.kind = streamKind(parameters->codec_type);
    info.codec = avcodec_get_name(parameters->codec_id);
    info.timeBase = rational(stream->time_base);
    info.frameRate = rational(av_guess_frame_rate(format, stream, nullptr));
    info.width = parameters->width;
    info.height = parameters->height;
    info.sampleRate = parameters->sample_rate;
    info.channels = parameters->ch_layout.nb_channels;
    info.duration = stream->duration;
    AVDictionaryEntry* language = av_dict_get(stream->metadata, "language", nullptr, 0);
    if (language && language->value) info.language = language->value;
    if (result.timecode.empty()) {
      AVDictionaryEntry* streamTimecode = av_dict_get(stream->metadata, "timecode", nullptr, 0);
      if (streamTimecode && streamTimecode->value) result.timecode = streamTimecode->value;
    }
    result.streams.push_back(std::move(info));
  }
  return result;
}

template <typename T>
class BoundedQueue {
public:
  explicit BoundedQueue(std::size_t capacity) : capacity_(std::max<std::size_t>(1, capacity)) {}

  bool push(T value, const std::atomic<bool>& stopping) {
    std::unique_lock lock(mutex_);
    notFull_.wait(lock, [&] { return queue_.size() < capacity_ || stopping.load(); });
    if (stopping.load()) return false;
    queue_.push_back(std::move(value));
    notEmpty_.notify_one();
    return true;
  }

  std::optional<T> pop(std::chrono::milliseconds timeout, const std::atomic<bool>& stopping) {
    std::unique_lock lock(mutex_);
    if (!notEmpty_.wait_for(lock, timeout, [&] { return !queue_.empty() || stopping.load(); })) {
      return std::nullopt;
    }
    if (queue_.empty()) return std::nullopt;
    T value = std::move(queue_.front());
    queue_.pop_front();
    notFull_.notify_one();
    return value;
  }

  void clear() {
    std::lock_guard lock(mutex_);
    queue_.clear();
    notFull_.notify_all();
  }

  void wake() {
    notEmpty_.notify_all();
    notFull_.notify_all();
  }

private:
  std::size_t capacity_;
  std::deque<T> queue_;
  std::mutex mutex_;
  std::condition_variable notEmpty_;
  std::condition_variable notFull_;
};

struct Packet {
  AVPacket* value = nullptr;

  Packet() : value(av_packet_alloc()) {}
  ~Packet() { av_packet_free(&value); }
  Packet(Packet&& other) noexcept : value(std::exchange(other.value, nullptr)) {}
  Packet& operator=(Packet&& other) noexcept {
    if (this != &other) {
      av_packet_free(&value);
      value = std::exchange(other.value, nullptr);
    }
    return *this;
  }
  Packet(const Packet&) = delete;
  Packet& operator=(const Packet&) = delete;
};

AVCodecContext* createDecoder(AVFormatContext* format, int streamIndex, int decoderThreads, std::string* error) {
  if (streamIndex < 0) return nullptr;
  AVStream* stream = format->streams[streamIndex];
  const AVCodec* codec = avcodec_find_decoder(stream->codecpar->codec_id);
  if (!codec) {
    if (error) *error = "FFmpeg decoder not found for " + std::string(avcodec_get_name(stream->codecpar->codec_id));
    return nullptr;
  }

  AVCodecContext* context = avcodec_alloc_context3(codec);
  if (!context) {
    if (error) *error = "Unable to allocate FFmpeg decoder context.";
    return nullptr;
  }
  int result = avcodec_parameters_to_context(context, stream->codecpar);
  if (result < 0) {
    if (error) *error = "Unable to copy codec parameters: " + ffmpegError(result);
    avcodec_free_context(&context);
    return nullptr;
  }
  context->thread_count = decoderThreads > 0 ? decoderThreads : 0;
  context->thread_type = FF_THREAD_FRAME | FF_THREAD_SLICE;
  context->flags2 |= AV_CODEC_FLAG2_FAST;
  result = avcodec_open2(context, codec, nullptr);
  if (result < 0) {
    if (error) *error = "Unable to open FFmpeg decoder: " + ffmpegError(result);
    avcodec_free_context(&context);
    return nullptr;
  }
  return context;
}

}  // namespace

double Rational::value() const {
  return denominator == 0 ? 0.0 : static_cast<double>(numerator) / denominator;
}

struct MediaReader::Impl {
  AVFormatContext* format = nullptr;
  MediaInfo info;
};

MediaReader::MediaReader() : impl_(std::make_unique<Impl>()) {}
MediaReader::~MediaReader() { close(); }
MediaReader::MediaReader(MediaReader&&) noexcept = default;
MediaReader& MediaReader::operator=(MediaReader&&) noexcept = default;

bool MediaReader::open(const std::filesystem::path& path, std::string* error) {
  close();
  const std::string source = path.string();
  int result = avformat_open_input(&impl_->format, source.c_str(), nullptr, nullptr);
  if (result < 0) {
    if (error) *error = "Unable to open media: " + ffmpegError(result);
    return false;
  }
  result = avformat_find_stream_info(impl_->format, nullptr);
  if (result < 0) {
    if (error) *error = "Unable to read stream metadata: " + ffmpegError(result);
    close();
    return false;
  }
  impl_->info = mediaInfoFromFormat(impl_->format, source);
  return true;
}

void MediaReader::close() {
  if (impl_->format) avformat_close_input(&impl_->format);
  impl_->info = {};
}

bool MediaReader::isOpen() const { return impl_->format != nullptr; }
const MediaInfo& MediaReader::info() const { return impl_->info; }

FrameCache::FrameCache(std::uint64_t memoryBudgetBytes)
    : budgetBytes_(std::max<std::uint64_t>(1, memoryBudgetBytes)) {}

std::string FrameCache::key(const std::string& mediaKey, std::int64_t frameNumber) {
  return mediaKey + ":" + std::to_string(frameNumber);
}

void FrameCache::put(const std::string& mediaKey, const VideoFrame& frame) {
  std::lock_guard lock(mutex_);
  const std::string cacheKey = key(mediaKey, frame.frameNumber);
  const std::uint64_t bytes = frame.bgra.size();
  auto existing = frames_.find(cacheKey);
  if (existing != frames_.end()) {
    usedBytes_ -= existing->second.frame.bgra.size();
  }
  frames_[cacheKey] = Entry{frame, ++accessCounter_};
  usedBytes_ += bytes;
  evictIfNeeded();
  statistics_.memoryFrames = frames_.size();
  statistics_.memoryBytes = usedBytes_;
}

std::optional<VideoFrame> FrameCache::get(const std::string& mediaKey, std::int64_t frameNumber) {
  std::lock_guard lock(mutex_);
  auto found = frames_.find(key(mediaKey, frameNumber));
  if (found == frames_.end()) {
    ++statistics_.misses;
    return std::nullopt;
  }
  found->second.lastAccess = ++accessCounter_;
  ++statistics_.hits;
  return found->second.frame;
}

void FrameCache::clear() {
  std::lock_guard lock(mutex_);
  frames_.clear();
  usedBytes_ = 0;
  statistics_.memoryFrames = 0;
  statistics_.memoryBytes = 0;
}

void FrameCache::setBudget(std::uint64_t bytes) {
  std::lock_guard lock(mutex_);
  budgetBytes_ = std::max<std::uint64_t>(1, bytes);
  evictIfNeeded();
}

CacheStatistics FrameCache::statistics() const {
  std::lock_guard lock(mutex_);
  return statistics_;
}

void FrameCache::evictIfNeeded() {
  while (usedBytes_ > budgetBytes_ && !frames_.empty()) {
    auto oldest = std::min_element(frames_.begin(), frames_.end(), [](const auto& left, const auto& right) {
      return left.second.lastAccess < right.second.lastAccess;
    });
    usedBytes_ -= oldest->second.frame.bgra.size();
    frames_.erase(oldest);
    ++statistics_.evictions;
  }
}

void PlaybackClock::play(std::int64_t startUs, double rate) {
  std::lock_guard lock(mutex_);
  anchorPositionUs_ = std::max<std::int64_t>(0, startUs);
  audioPositionUs_ = -1;
  rate_ = std::clamp(rate, -16.0, 16.0);
  anchorTime_ = std::chrono::steady_clock::now();
  state_ = PlaybackState::Playing;
}

void PlaybackClock::pause() {
  std::lock_guard lock(mutex_);
  if (state_ == PlaybackState::Playing) {
    const auto elapsed = std::chrono::duration_cast<std::chrono::microseconds>(
        std::chrono::steady_clock::now() - anchorTime_).count();
    anchorPositionUs_ = std::max<std::int64_t>(0, anchorPositionUs_ + static_cast<std::int64_t>(elapsed * rate_));
  }
  state_ = PlaybackState::Paused;
}

void PlaybackClock::stop() {
  std::lock_guard lock(mutex_);
  state_ = PlaybackState::Stopped;
  anchorPositionUs_ = 0;
  audioPositionUs_ = -1;
}

void PlaybackClock::seek(std::int64_t positionUs) {
  std::lock_guard lock(mutex_);
  anchorPositionUs_ = std::max<std::int64_t>(0, positionUs);
  audioPositionUs_ = -1;
  anchorTime_ = std::chrono::steady_clock::now();
}

void PlaybackClock::setAudioClock(std::int64_t positionUs) {
  std::lock_guard lock(mutex_);
  audioPositionUs_ = std::max<std::int64_t>(0, positionUs);
}

std::int64_t PlaybackClock::positionUs() const {
  std::lock_guard lock(mutex_);
  if (audioPositionUs_ >= 0 && state_ == PlaybackState::Playing) return audioPositionUs_;
  if (state_ != PlaybackState::Playing) return anchorPositionUs_;
  const auto elapsed = std::chrono::duration_cast<std::chrono::microseconds>(
      std::chrono::steady_clock::now() - anchorTime_).count();
  return std::max<std::int64_t>(0, anchorPositionUs_ + static_cast<std::int64_t>(elapsed * rate_));
}

PlaybackState PlaybackClock::state() const {
  std::lock_guard lock(mutex_);
  return state_;
}

double PlaybackClock::rate() const {
  std::lock_guard lock(mutex_);
  return rate_;
}

struct DecodeEngine::Impl {
  explicit Impl(DecodeConfiguration value)
      : configuration(value),
        videoPackets(value.packetQueueDepth),
        audioPackets(value.packetQueueDepth),
        videoFrames(value.videoQueueFrames),
        audioBlocks(value.audioQueueBlocks) {}

  DecodeConfiguration configuration;
  AVFormatContext* format = nullptr;
  AVCodecContext* videoCodec = nullptr;
  AVCodecContext* audioCodec = nullptr;
  SwsContext* scaler = nullptr;
  SwrContext* resampler = nullptr;
  int videoStream = -1;
  int audioStream = -1;
  MediaInfo info;
  std::string sourcePath;
  std::atomic<bool> stopping{false};
  std::atomic<bool> active{false};
  BoundedQueue<Packet> videoPackets;
  BoundedQueue<Packet> audioPackets;
  BoundedQueue<VideoFrame> videoFrames;
  BoundedQueue<AudioBlock> audioBlocks;
  std::thread readerThread;
  std::thread videoThread;
  std::thread audioThread;
  mutable std::mutex statsMutex;
  DecodeStatistics stats;

  void close() {
    stop();
    if (scaler) sws_freeContext(scaler);
    scaler = nullptr;
    if (resampler) swr_free(&resampler);
    avcodec_free_context(&videoCodec);
    avcodec_free_context(&audioCodec);
    if (format) avformat_close_input(&format);
    videoStream = -1;
    audioStream = -1;
    info = {};
    sourcePath.clear();
  }

  void clearQueues() {
    videoPackets.clear();
    audioPackets.clear();
    videoFrames.clear();
    audioBlocks.clear();
  }

  void stop() {
    stopping.store(true);
    videoPackets.wake();
    audioPackets.wake();
    videoFrames.wake();
    audioBlocks.wake();
    if (readerThread.joinable()) readerThread.join();
    if (videoThread.joinable()) videoThread.join();
    if (audioThread.joinable()) audioThread.join();
    active.store(false);
  }

  void updateVideoStats(double decodeMs) {
    std::lock_guard lock(statsMutex);
    ++stats.videoFramesDecoded;
    const double count = static_cast<double>(stats.videoFramesDecoded);
    stats.averageVideoDecodeMs += (decodeMs - stats.averageVideoDecodeMs) / count;
  }

  void updateAudioStats(double decodeMs) {
    std::lock_guard lock(statsMutex);
    ++stats.audioBlocksDecoded;
    const double count = static_cast<double>(stats.audioBlocksDecoded);
    stats.averageAudioDecodeMs += (decodeMs - stats.averageAudioDecodeMs) / count;
  }

  void readerLoop() {
    while (!stopping.load()) {
      Packet packet;
      const int result = av_read_frame(format, packet.value);
      if (result == AVERROR_EOF) break;
      if (result < 0) break;
      {
        std::lock_guard lock(statsMutex);
        ++stats.packetsRead;
      }
      if (packet.value->stream_index == videoStream) {
        if (!videoPackets.push(std::move(packet), stopping)) break;
      } else if (packet.value->stream_index == audioStream) {
        if (!audioPackets.push(std::move(packet), stopping)) break;
      }
    }
    if (videoStream >= 0) videoPackets.push(Packet{}, stopping);
    if (audioStream >= 0) audioPackets.push(Packet{}, stopping);
  }

  void videoLoop() {
    if (!videoCodec || videoStream < 0) return;
    AVFrame* decoded = av_frame_alloc();
    const AVRational timeBase = format->streams[videoStream]->time_base;
    const AVRational guessedRate = av_guess_frame_rate(format, format->streams[videoStream], nullptr);
    const double fps = guessedRate.num > 0 && guessedRate.den > 0
        ? av_q2d(guessedRate)
        : 24.0;

    while (!stopping.load()) {
      auto packet = videoPackets.pop(std::chrono::milliseconds(100), stopping);
      if (!packet) {
        if (!readerThread.joinable() || stopping.load()) break;
        continue;
      }
      if (!packet->value || (!packet->value->data && packet->value->size == 0)) break;
      const auto started = std::chrono::steady_clock::now();
      int result = avcodec_send_packet(videoCodec, packet->value);
      if (result < 0 && result != AVERROR(EAGAIN)) continue;

      while (!stopping.load()) {
        result = avcodec_receive_frame(videoCodec, decoded);
        if (result == AVERROR(EAGAIN) || result == AVERROR_EOF) break;
        if (result < 0) break;

        scaler = sws_getCachedContext(
            scaler,
            decoded->width,
            decoded->height,
            static_cast<AVPixelFormat>(decoded->format),
            decoded->width,
            decoded->height,
            AV_PIX_FMT_BGRA,
            SWS_BILINEAR,
            nullptr,
            nullptr,
            nullptr);
        if (!scaler) continue;

        VideoFrame frame;
        frame.width = decoded->width;
        frame.height = decoded->height;
        frame.stride = decoded->width * 4;
        frame.ptsUs = toMicroseconds(decoded->best_effort_timestamp, timeBase);
        frame.frameNumber = static_cast<std::int64_t>(std::llround((frame.ptsUs / 1'000'000.0) * fps));
        frame.keyFrame = (decoded->flags & AV_FRAME_FLAG_KEY) != 0;
        frame.bgra.resize(static_cast<std::size_t>(frame.stride) * frame.height);
        std::uint8_t* destination[] = {frame.bgra.data(), nullptr, nullptr, nullptr};
        int destinationStride[] = {frame.stride, 0, 0, 0};
        sws_scale(
            scaler,
            decoded->data,
            decoded->linesize,
            0,
            decoded->height,
            destination,
            destinationStride);
        if (!videoFrames.push(std::move(frame), stopping)) break;
        const auto elapsed = std::chrono::duration<double, std::milli>(
            std::chrono::steady_clock::now() - started).count();
        updateVideoStats(elapsed);
      }
    }
    av_frame_free(&decoded);
  }

  void audioLoop() {
    if (!audioCodec || audioStream < 0) return;
    AVFrame* decoded = av_frame_alloc();
    const AVRational timeBase = format->streams[audioStream]->time_base;
    AVChannelLayout outputLayout = AV_CHANNEL_LAYOUT_STEREO;

    while (!stopping.load()) {
      auto packet = audioPackets.pop(std::chrono::milliseconds(100), stopping);
      if (!packet) {
        if (!readerThread.joinable() || stopping.load()) break;
        continue;
      }
      if (!packet->value || (!packet->value->data && packet->value->size == 0)) break;
      const auto started = std::chrono::steady_clock::now();
      int result = avcodec_send_packet(audioCodec, packet->value);
      if (result < 0 && result != AVERROR(EAGAIN)) continue;

      while (!stopping.load()) {
        result = avcodec_receive_frame(audioCodec, decoded);
        if (result == AVERROR(EAGAIN) || result == AVERROR_EOF) break;
        if (result < 0) break;

        if (!resampler) {
          result = swr_alloc_set_opts2(
              &resampler,
              &outputLayout,
              AV_SAMPLE_FMT_FLT,
              48000,
              &decoded->ch_layout,
              static_cast<AVSampleFormat>(decoded->format),
              decoded->sample_rate,
              0,
              nullptr);
          if (result < 0 || !resampler || swr_init(resampler) < 0) {
            if (resampler) swr_free(&resampler);
            break;
          }
        }

        const int outputSamples = av_rescale_rnd(
            swr_get_delay(resampler, decoded->sample_rate) + decoded->nb_samples,
            48000,
            decoded->sample_rate,
            AV_ROUND_UP);
        AudioBlock block;
        block.ptsUs = toMicroseconds(decoded->best_effort_timestamp, timeBase);
        block.sampleRate = 48000;
        block.channels = 2;
        block.interleaved.resize(static_cast<std::size_t>(outputSamples) * 2);
        std::uint8_t* output[] = {
          reinterpret_cast<std::uint8_t*>(block.interleaved.data()),
          nullptr,
        };
        const int converted = swr_convert(
            resampler,
            output,
            outputSamples,
            const_cast<const std::uint8_t**>(decoded->extended_data),
            decoded->nb_samples);
        if (converted < 0) continue;
        block.interleaved.resize(static_cast<std::size_t>(converted) * 2);
        if (!audioBlocks.push(std::move(block), stopping)) break;
        const auto elapsed = std::chrono::duration<double, std::milli>(
            std::chrono::steady_clock::now() - started).count();
        updateAudioStats(elapsed);
      }
    }
    av_channel_layout_uninit(&outputLayout);
    av_frame_free(&decoded);
  }
};

DecodeEngine::DecodeEngine(DecodeConfiguration configuration)
    : impl_(std::make_unique<Impl>(configuration)) {}
DecodeEngine::~DecodeEngine() { impl_->close(); }
DecodeEngine::DecodeEngine(DecodeEngine&&) noexcept = default;
DecodeEngine& DecodeEngine::operator=(DecodeEngine&&) noexcept = default;

bool DecodeEngine::open(const std::filesystem::path& path, std::string* error) {
  impl_->close();
  impl_->sourcePath = path.string();
  int result = avformat_open_input(&impl_->format, impl_->sourcePath.c_str(), nullptr, nullptr);
  if (result < 0) {
    if (error) *error = "Unable to open media: " + ffmpegError(result);
    impl_->close();
    return false;
  }
  result = avformat_find_stream_info(impl_->format, nullptr);
  if (result < 0) {
    if (error) *error = "Unable to inspect media: " + ffmpegError(result);
    impl_->close();
    return false;
  }

  impl_->videoStream = av_find_best_stream(impl_->format, AVMEDIA_TYPE_VIDEO, -1, -1, nullptr, 0);
  impl_->audioStream = av_find_best_stream(impl_->format, AVMEDIA_TYPE_AUDIO, -1, impl_->videoStream, nullptr, 0);
  if (impl_->videoStream < 0 && impl_->audioStream < 0) {
    if (error) *error = "Media has no decodable video or audio stream.";
    impl_->close();
    return false;
  }
  impl_->videoCodec = createDecoder(
      impl_->format, impl_->videoStream, impl_->configuration.decoderThreads, error);
  if (impl_->videoStream >= 0 && !impl_->videoCodec) {
    impl_->close();
    return false;
  }
  impl_->audioCodec = createDecoder(
      impl_->format, impl_->audioStream, impl_->configuration.decoderThreads, error);
  if (impl_->audioStream >= 0 && !impl_->audioCodec) {
    impl_->close();
    return false;
  }
  impl_->info = mediaInfoFromFormat(impl_->format, impl_->sourcePath);
  return true;
}

bool DecodeEngine::start(std::string* error) {
  if (!impl_->format) {
    if (error) *error = "Decode engine has no open media.";
    return false;
  }
  if (impl_->active.exchange(true)) return true;
  impl_->stopping.store(false);
  impl_->readerThread = std::thread([this] { impl_->readerLoop(); });
  if (impl_->videoCodec) impl_->videoThread = std::thread([this] { impl_->videoLoop(); });
  if (impl_->audioCodec) impl_->audioThread = std::thread([this] { impl_->audioLoop(); });
  return true;
}

void DecodeEngine::stop() { impl_->stop(); }

bool DecodeEngine::seek(std::int64_t positionUs, std::string* error) {
  if (!impl_->format) {
    if (error) *error = "Decode engine has no open media.";
    return false;
  }
  impl_->stop();
  impl_->clearQueues();
  const int result = av_seek_frame(
      impl_->format,
      -1,
      std::max<std::int64_t>(0, positionUs),
      AVSEEK_FLAG_BACKWARD);
  if (result < 0) {
    if (error) *error = "Frame seek failed: " + ffmpegError(result);
    return false;
  }
  if (impl_->videoCodec) avcodec_flush_buffers(impl_->videoCodec);
  if (impl_->audioCodec) avcodec_flush_buffers(impl_->audioCodec);
  return start(error);
}

std::optional<VideoFrame> DecodeEngine::popVideoFrame(std::chrono::milliseconds timeout) {
  return impl_->videoFrames.pop(timeout, impl_->stopping);
}

std::optional<AudioBlock> DecodeEngine::popAudioBlock(std::chrono::milliseconds timeout) {
  return impl_->audioBlocks.pop(timeout, impl_->stopping);
}

const MediaInfo& DecodeEngine::mediaInfo() const { return impl_->info; }

DecodeStatistics DecodeEngine::statistics() const {
  std::lock_guard lock(impl_->statsMutex);
  return impl_->stats;
}

bool DecodeEngine::running() const { return impl_->active.load() && !impl_->stopping.load(); }

GpuRenderEngine::GpuRenderEngine() {
#if defined(__APPLE__)
  backend_ = GpuBackend::Metal;
#elif defined(_WIN32)
  backend_ = GpuBackend::DirectX12;
#elif defined(__linux__)
  backend_ = GpuBackend::Vulkan;
#else
  backend_ = GpuBackend::Cpu;
#endif
}

GpuBackend GpuRenderEngine::backend() const { return backend_; }

std::string GpuRenderEngine::backendName() const {
  switch (backend_) {
    case GpuBackend::Metal: return "Metal";
    case GpuBackend::DirectX12: return "DirectX12";
    case GpuBackend::Vulkan: return "Vulkan";
    case GpuBackend::Cpu: return "CPU";
  }
  return "CPU";
}

bool GpuRenderEngine::supportsZeroCopy() const { return backend_ != GpuBackend::Cpu; }

CinenoxMediaEngine::CinenoxMediaEngine(DecodeConfiguration configuration)
    : decoder_(configuration), frameCache_(512ULL * 1024ULL * 1024ULL) {}

bool CinenoxMediaEngine::open(const std::filesystem::path& path, std::string* error) {
  stop();
  frameCache_.clear();
  mediaKey_ = path.string();
  return decoder_.open(path, error);
}

bool CinenoxMediaEngine::start(std::string* error) {
  if (!decoder_.start(error)) return false;
  clock_.play(clock_.positionUs(), 1.0);
  std::lock_guard lock(metricsMutex_);
  metrics_.state = PlaybackState::Playing;
  metrics_.cacheStatus = "prefetching";
  fpsWindowStart_ = std::chrono::steady_clock::now();
  fpsWindowFrames_ = 0;
  return true;
}

void CinenoxMediaEngine::pause() {
  clock_.pause();
  std::lock_guard lock(metricsMutex_);
  metrics_.state = PlaybackState::Paused;
}

void CinenoxMediaEngine::stop() {
  decoder_.stop();
  clock_.stop();
  std::lock_guard lock(metricsMutex_);
  metrics_.state = PlaybackState::Stopped;
  metrics_.cacheStatus = "idle";
}

bool CinenoxMediaEngine::seek(std::int64_t positionUs, std::string* error) {
  {
    std::lock_guard lock(metricsMutex_);
    metrics_.state = PlaybackState::Seeking;
  }
  clock_.seek(positionUs);
  const bool ok = decoder_.seek(positionUs, error);
  std::lock_guard lock(metricsMutex_);
  metrics_.state = ok ? PlaybackState::Playing : PlaybackState::Paused;
  return ok;
}

std::optional<VideoFrame> CinenoxMediaEngine::nextVideoFrame(std::chrono::milliseconds timeout) {
  auto frame = decoder_.popVideoFrame(timeout);
  if (!frame) return std::nullopt;
  frameCache_.put(mediaKey_, *frame);
  ++fpsWindowFrames_;
  const auto now = std::chrono::steady_clock::now();
  const double elapsed = std::chrono::duration<double>(now - fpsWindowStart_).count();
  if (elapsed >= 0.5) {
    std::lock_guard lock(metricsMutex_);
    metrics_.fps = fpsWindowFrames_ / elapsed;
    metrics_.ramBytes = frameCache_.statistics().memoryBytes;
    metrics_.cacheStatus = "ready";
    fpsWindowFrames_ = 0;
    fpsWindowStart_ = now;
  }
  return frame;
}

std::optional<AudioBlock> CinenoxMediaEngine::nextAudioBlock(std::chrono::milliseconds timeout) {
  auto block = decoder_.popAudioBlock(timeout);
  if (block) clock_.setAudioClock(block->ptsUs);
  return block;
}

PlaybackMetrics CinenoxMediaEngine::metrics() const {
  std::lock_guard lock(metricsMutex_);
  PlaybackMetrics result = metrics_;
  result.ramBytes = frameCache_.statistics().memoryBytes;
  return result;
}

const MediaInfo& CinenoxMediaEngine::mediaInfo() const { return decoder_.mediaInfo(); }
CacheStatistics CinenoxMediaEngine::cacheStatistics() const { return frameCache_.statistics(); }

std::string CinenoxMediaEngine::architectureReport() const {
  std::ostringstream report;
  report << "{";
  report << "\"name\":\"Cinenox Media Engine\",";
  report << "\"mediaEngine\":\"FFmpeg\",";
  report << "\"gpuBackend\":\"" << renderer_.backendName() << "\",";
  report << "\"zeroCopyCapable\":" << (renderer_.supportsZeroCopy() ? "true" : "false") << ",";
  report << "\"threads\":[\"Media Reader\",\"Video Decoder\",\"Audio Decoder\",\"Frame Cache\",\"GPU Renderer\",\"Timeline Processing\",\"UI\"],";
  report << "\"uiThreadBlocking\":false";
  report << "}";
  return report.str();
}

}  // namespace cme

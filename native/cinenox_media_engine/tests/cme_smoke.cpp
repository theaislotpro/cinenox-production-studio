#include "cme/cme.hpp"

#include <chrono>
#include <cstdlib>
#include <filesystem>
#include <iostream>
#include <string>

int main(int argc, char** argv) {
  if (argc < 2) {
    std::cerr << "usage: cme_smoke <media-file>\n";
    return EXIT_FAILURE;
  }

  const std::filesystem::path source = argv[1];
  if (!std::filesystem::exists(source)) {
    std::cerr << "media file not found: " << source << "\n";
    return EXIT_FAILURE;
  }

  cme::MediaReader reader;
  std::string error;
  if (!reader.open(source, &error)) {
    std::cerr << error << "\n";
    return EXIT_FAILURE;
  }
  if (reader.info().streams.empty()) {
    std::cerr << "media metadata has no streams\n";
    return EXIT_FAILURE;
  }

  cme::DecodeConfiguration configuration;
  configuration.videoQueueFrames = 16;
  configuration.audioQueueBlocks = 64;
  configuration.packetQueueDepth = 128;
  cme::CinenoxMediaEngine engine(configuration);
  if (!engine.open(source, &error) || !engine.start(&error)) {
    std::cerr << error << "\n";
    return EXIT_FAILURE;
  }

  const auto decodeStart = std::chrono::steady_clock::now();
  std::size_t videoFrames = 0;
  std::size_t audioBlocks = 0;
  while (videoFrames < 48) {
    auto frame = engine.nextVideoFrame(std::chrono::milliseconds(500));
    if (!frame) break;
    if (frame->bgra.empty() || frame->width <= 0 || frame->height <= 0) {
      std::cerr << "decoded video frame is invalid\n";
      return EXIT_FAILURE;
    }
    ++videoFrames;
    if (auto audio = engine.nextAudioBlock(std::chrono::milliseconds(5))) {
      if (audio->interleaved.empty()) {
        std::cerr << "decoded audio block is invalid\n";
        return EXIT_FAILURE;
      }
      ++audioBlocks;
    }
  }
  const double decodeSeconds = std::chrono::duration<double>(
      std::chrono::steady_clock::now() - decodeStart).count();

  if (videoFrames < 24) {
    std::cerr << "video decode did not produce enough frames: " << videoFrames << "\n";
    return EXIT_FAILURE;
  }

  const std::int64_t seekTargetUs = std::min<std::int64_t>(
      120'000'000,
      std::max<std::int64_t>(1'000'000, reader.info().durationUs / 2));
  const auto seekStart = std::chrono::steady_clock::now();
  if (!engine.seek(seekTargetUs, &error)) {
    std::cerr << error << "\n";
    return EXIT_FAILURE;
  }
  auto seekFrame = engine.nextVideoFrame(std::chrono::milliseconds(2000));
  const double seekMs = std::chrono::duration<double, std::milli>(
      std::chrono::steady_clock::now() - seekStart).count();
  if (!seekFrame || seekFrame->ptsUs + 2'000'000 < seekTargetUs) {
    std::cerr << "frame accurate seek failed\n";
    return EXIT_FAILURE;
  }

  const auto cache = engine.cacheStatistics();
  const auto metrics = engine.metrics();
  engine.stop();

  std::cout << "CME production smoke PASS\n";
  std::cout << "Source: " << reader.info().path << "\n";
  std::cout << "Container: " << reader.info().container << "\n";
  std::cout << "Duration us: " << reader.info().durationUs << "\n";
  std::cout << "Timecode: " << reader.info().timecode << "\n";
  std::cout << "Streams: " << reader.info().streams.size() << "\n";
  std::cout << "Decoded video frames: " << videoFrames << "\n";
  std::cout << "Decoded audio blocks sampled: " << audioBlocks << "\n";
  std::cout << "Decode throughput fps: " << (videoFrames / std::max(0.001, decodeSeconds)) << "\n";
  std::cout << "Seek latency ms: " << seekMs << "\n";
  std::cout << "Seek frame pts us: " << seekFrame->ptsUs << "\n";
  std::cout << "RAM cache frames: " << cache.memoryFrames << "\n";
  std::cout << "RAM cache bytes: " << cache.memoryBytes << "\n";
  std::cout << "Playback fps sample: " << metrics.fps << "\n";
  std::cout << engine.architectureReport() << "\n";
  return EXIT_SUCCESS;
}

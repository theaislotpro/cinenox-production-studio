#include "cutx/cutx_core.hpp"

#include <cassert>
#include <iostream>

int main() {
  cutx::CutXEngine engine;
  auto project = engine.createProject("CiNENOX Feature Cut", "Cinema");

  const auto video = engine.importMedia(project, "/Master/Card_A/A001_C001_1024_SL.mov", 2400, 23.976);
  const auto audio = engine.importMedia(project, "/Master/Audio/VO_Take01.wav", 1200, 23.976);
  const auto raw = engine.importMedia(project, "/Master/Card_B/A002.R3D", 4800, 23.976);

  auto firstClip = engine.appendClip(project, video.id, "V1");
  assert(firstClip.has_value());

  auto voiceClip = engine.insertClip(project, audio.id, "A1", 120);
  assert(voiceClip.has_value());

  const auto splitFrame = firstClip->startFrame + (firstClip->durationFrames / 2);
  assert(engine.splitClip(project, firstClip->id, splitFrame));
  assert(engine.addEffect(project, firstClip->id, "Transform"));
  auto secondClip = engine.insertClip(project, raw.id, "V2", 48);
  assert(secondClip.has_value());
  auto compound = engine.createCompoundClip(project, {secondClip->id}, "Opening Compound");
  assert(compound.has_value());

  engine.addMarker(project, 240, "Review this edit point");
  const auto job = engine.queueSmartRender(project, "YouTube", true);
  assert(job.status == cutx::RenderStatus::Queued);

  const auto decode = engine.createDecodePlan(project, {video.id, 10, cutx::HardwareBackend::Auto, false});
  assert(decode.valid);
  const auto playbackPlan = engine.createPlaybackPipelinePlan(project, video.id, true, true);
  assert(playbackPlan.valid);
  assert(playbackPlan.pipelineDescription.find("uridecodebin") != std::string::npos);
  assert(playbackPlan.pipelineDescription.find("audioresample") != std::string::npos);
  const auto thumb = engine.createThumbnailJob(project, video.id, 120);
  assert(!thumb.outputPath.empty());
  const auto wave = engine.createWaveformJob(project, audio.id);
  assert(!wave.outputPath.empty());
  auto proxy = engine.createProxyJob(project, video.id, "/Proxy/Card_A", "H264", "1080p");
  for (int i = 0; i < 4; ++i) engine.tickProxyJob(project, proxy);
  assert(proxy.status == cutx::RenderStatus::Complete);

  const auto color = engine.createColorPipeline("ACES", "HDR10");
  assert(color.acesEnabled);
  assert(color.hdrEnabled);
  const auto db = engine.createProjectDatabasePlan(project, "/Projects");
  assert(!db.tables.empty());
  const auto gpus = engine.enumerateGpuDevices();
  assert(!gpus.empty());
  auto playback = engine.playbackCommand({}, "l", 2400);
  assert(playback.speed > 0);
  playback = engine.playbackCommand(playback, "right", 2400);
  assert(playback.playheadFrame >= 1);
  const auto audioPipeline = engine.createAudioPipeline();
  assert(audioPipeline.mixer);
  const auto plugins = engine.defaultPlugins();
  assert(plugins.size() >= 4);
  const auto caches = engine.defaultCachePolicy("/Projects/CiNENOX");
  assert(caches.size() == 3);
  const auto cutxProject = engine.serializeCutxProject(project);
  assert(cutxProject.find(".cnx") != std::string::npos);
  assert(cutxProject.find("globalMediaPool") != std::string::npos);
  const auto otio = engine.otioLikeJson(project);
  assert(otio.find("nestedTimelines") != std::string::npos);
  const auto schema = engine.globalMediaPoolSchemaSql();
  assert(schema.find("global_media_assets") != std::string::npos);
  assert(schema.find("global_lut_library") != std::string::npos);
  const auto cutxAssets = engine.assetsForModule(project, "CutX");
  const auto colorAssets = engine.assetsForModule(project, "CineColor");
  assert(cutxAssets.size() == colorAssets.size());
  assert(engine.addGlobalTag(project, video.id, "hero-shot"));
  assert(engine.updateGlobalMetadata(project, video.id, "{\"scene\":\"opening\"}"));
  const auto userLut = engine.addLut(project, "/Users/Studio/LUTs/UserLook.cube", "User LUTs");
  assert(userLut.cube);

  for (int i = 0; i < 5; ++i) {
    engine.tickRenderQueue(project);
  }

  assert(!project.globalMediaPool.assets.empty());
  assert(!project.renderQueue.empty());
  assert(project.renderQueue.front().status == cutx::RenderStatus::Complete);

  std::cout << "CutX Core smoke test passed on " << engine.platform().os << "\n";
  std::cout << engine.exportPlanJson(project) << "\n";
  return 0;
}

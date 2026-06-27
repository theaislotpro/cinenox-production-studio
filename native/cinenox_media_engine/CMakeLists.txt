cmake_minimum_required(VERSION 3.20)
project(CinenoxMediaEngine VERSION 0.1.0 LANGUAGES CXX)

find_package(PkgConfig REQUIRED)
pkg_check_modules(FFMPEG REQUIRED IMPORTED_TARGET
  libavformat
  libavcodec
  libavutil
  libswscale
  libswresample
)

add_library(cinenox_media_engine STATIC
  src/cme.cpp
)

target_include_directories(cinenox_media_engine
  PUBLIC
    ${CMAKE_CURRENT_SOURCE_DIR}/include
)

target_compile_features(cinenox_media_engine PUBLIC cxx_std_20)
target_link_libraries(cinenox_media_engine PUBLIC PkgConfig::FFMPEG)

if(APPLE)
  target_compile_definitions(cinenox_media_engine PUBLIC CME_GPU_METAL=1)
elseif(WIN32)
  target_compile_definitions(cinenox_media_engine PUBLIC CME_GPU_DIRECTX12=1)
elseif(UNIX)
  target_compile_definitions(cinenox_media_engine PUBLIC CME_GPU_VULKAN=1)
endif()

if(MSVC)
  target_compile_options(cinenox_media_engine PRIVATE /W4)
else()
  target_compile_options(cinenox_media_engine PRIVATE -Wall -Wextra -Wpedantic)
endif()

add_executable(cme_smoke tests/cme_smoke.cpp)
target_link_libraries(cme_smoke PRIVATE cinenox_media_engine)

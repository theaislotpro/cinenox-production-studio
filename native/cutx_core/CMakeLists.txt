cmake_minimum_required(VERSION 3.20)
project(CutXCore VERSION 0.1.0 LANGUAGES CXX)

option(CUTX_ENABLE_FFMPEG "Enable FFmpeg adapter binding" OFF)
option(CUTX_ENABLE_OPENTIMELINEIO "Enable OpenTimelineIO adapter binding" OFF)
option(CUTX_ENABLE_OPENCOLORIO "Enable OpenColorIO adapter binding" OFF)
option(CUTX_ENABLE_SQLITE "Enable SQLite adapter binding" OFF)
option(CUTX_ENABLE_GPU_ACCELERATION "Enable platform GPU adapter binding" ON)

add_library(cutx_core STATIC
  src/cutx_core.cpp
)

target_include_directories(cutx_core
  PUBLIC
    ${CMAKE_CURRENT_SOURCE_DIR}/include
)

target_compile_features(cutx_core PUBLIC cxx_std_20)

target_compile_definitions(cutx_core
  PUBLIC
    CUTX_PROJECT_EXTENSION=".cnx"
    $<$<BOOL:${CUTX_ENABLE_FFMPEG}>:CUTX_ENABLE_FFMPEG=1>
    $<$<BOOL:${CUTX_ENABLE_OPENTIMELINEIO}>:CUTX_ENABLE_OPENTIMELINEIO=1>
    $<$<BOOL:${CUTX_ENABLE_OPENCOLORIO}>:CUTX_ENABLE_OPENCOLORIO=1>
    $<$<BOOL:${CUTX_ENABLE_SQLITE}>:CUTX_ENABLE_SQLITE=1>
    $<$<BOOL:${CUTX_ENABLE_GPU_ACCELERATION}>:CUTX_ENABLE_GPU_ACCELERATION=1>
)

if(MSVC)
  target_compile_options(cutx_core PRIVATE /W4)
else()
  target_compile_options(cutx_core PRIVATE -Wall -Wextra -Wpedantic)
endif()

add_executable(cutx_core_smoke
  tests/cutx_core_smoke.cpp
)

target_link_libraries(cutx_core_smoke PRIVATE cutx_core)

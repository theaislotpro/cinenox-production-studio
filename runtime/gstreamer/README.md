CutX bundles GStreamer as an optional playback runtime.

Expected installer layout:

- macOS: runtime/gstreamer/macos/bin/gst-launch-1.0
- Windows: runtime/gstreamer/windows/bin/gst-launch-1.0.exe
- Linux: runtime/gstreamer/linux/bin/gst-launch-1.0

If the runtime is present and the native playback bridge is enabled, CutX can switch to GStreamer automatically.
If it is missing, CutX keeps using the embedded fallback viewer so playback never breaks.

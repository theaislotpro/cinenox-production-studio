{
  "targets": [
    {
      "target_name": "cinenox_mpv_host",
      "sources": ["mpv_host_mac.mm"],
      "conditions": [
        ["OS=='mac'", {
          "xcode_settings": {
            "CLANG_ENABLE_OBJC_ARC": "YES",
            "MACOSX_DEPLOYMENT_TARGET": "11.0",
            "OTHER_CPLUSPLUSFLAGS": ["-std=c++17"]
          },
          "include_dirs": ["/usr/local/include"],
          "link_settings": {
            "libraries": ["-L/usr/local/lib", "-lmpv", "-framework Cocoa", "-framework QuartzCore", "-framework OpenGL"]
          }
        }]
      ]
    }
  ]
}

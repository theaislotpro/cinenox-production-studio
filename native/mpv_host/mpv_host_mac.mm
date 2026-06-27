#include <node_api.h>
#include <stdint.h>
#include <string>
#include <vector>
#include <dlfcn.h>

#import <Cocoa/Cocoa.h>
#import <QuartzCore/QuartzCore.h>
#import <OpenGL/OpenGL.h>

#include <mpv/client.h>
#include <mpv/render.h>
#include <mpv/render_gl.h>

static mpv_handle *gMpv = nullptr;
static mpv_render_context *gRenderContext = nullptr;

@interface CnxMpvHostView : NSOpenGLView
@end

@implementation CnxMpvHostView
- (NSView *)hitTest:(NSPoint)point {
  return nil;
}
- (BOOL)acceptsFirstResponder {
  return NO;
}
- (void)prepareOpenGL {
  [super prepareOpenGL];
  GLint swapInterval = 1;
  [[self openGLContext] setValues:&swapInterval forParameter:NSOpenGLCPSwapInterval];
}
- (void)drawRect:(NSRect)dirtyRect {
  if (!gRenderContext) return;
  NSOpenGLContext *context = self.openGLContext;
  [context makeCurrentContext];
  const CGFloat scale = self.window.backingScaleFactor ?: 1.0;
  const int width = MAX(1, (int)llround(NSWidth(self.bounds) * scale));
  const int height = MAX(1, (int)llround(NSHeight(self.bounds) * scale));
  mpv_opengl_fbo fbo = {0, width, height, 0};
  int flip = 1;
  mpv_render_param params[] = {
    {MPV_RENDER_PARAM_OPENGL_FBO, &fbo},
    {MPV_RENDER_PARAM_FLIP_Y, &flip},
    {MPV_RENDER_PARAM_INVALID, nullptr},
  };
  mpv_render_context_render(gRenderContext, params);
  [context flushBuffer];
}
- (void)reshape {
  [super reshape];
  [self setNeedsDisplay:YES];
}
@end

static CnxMpvHostView *gHostView = nil;
static NSView *gParentView = nil;

static void RunOnMainSync(dispatch_block_t block);
static void RunOnMainAsync(dispatch_block_t block);

static void *GetOpenGlProcAddress(void *, const char *name) {
  return dlsym(RTLD_DEFAULT, name);
}

static void RequestMpvRender(void *) {
  RunOnMainAsync(^{
    [gHostView setNeedsDisplay:YES];
  });
}

static void RunOnMainSync(dispatch_block_t block) {
  if (NSThread.isMainThread) block();
  else dispatch_sync(dispatch_get_main_queue(), block);
}

static void RunOnMainAsync(dispatch_block_t block) {
  if (NSThread.isMainThread) block();
  else dispatch_async(dispatch_get_main_queue(), block);
}

static napi_value Undefined(napi_env env) {
  napi_value value;
  napi_get_undefined(env, &value);
  return value;
}

static NSView *ResolveParentView(void *nativeHandle) {
  if (!nativeHandle) return nil;
  id candidate = (__bridge id)nativeHandle;
  if ([candidate isKindOfClass:[NSView class]]) return (NSView *)candidate;
  if ([candidate isKindOfClass:[NSWindow class]]) return [(NSWindow *)candidate contentView];
  return nil;
}

static bool EnsureMpvEngine() {
  if (gMpv && gRenderContext) return true;
  if (!gHostView) return false;

  gMpv = mpv_create();
  if (!gMpv) return false;
  mpv_set_option_string(gMpv, "terminal", "no");
  mpv_set_option_string(gMpv, "config", "no");
  mpv_set_option_string(gMpv, "osc", "no");
  mpv_set_option_string(gMpv, "input-default-bindings", "no");
  mpv_set_option_string(gMpv, "input-cursor", "no");
  mpv_set_option_string(gMpv, "vo", "libmpv");
  mpv_set_option_string(gMpv, "hwdec", "videotoolbox");
  mpv_set_option_string(gMpv, "gpu-api", "opengl");
  mpv_set_option_string(gMpv, "video-sync", "display-resample");
  mpv_set_option_string(gMpv, "profile", "low-latency");
  mpv_set_option_string(gMpv, "keep-open", "yes");
  mpv_set_option_string(gMpv, "pause", "yes");
  mpv_set_option_string(gMpv, "keepaspect", "yes");
  mpv_set_option_string(gMpv, "panscan", "0");
  mpv_set_option_string(gMpv, "video-unscaled", "no");
  mpv_set_option_string(gMpv, "video-align-x", "0");
  mpv_set_option_string(gMpv, "video-align-y", "0");
  if (mpv_initialize(gMpv) < 0) return false;

  [gHostView.openGLContext makeCurrentContext];
  mpv_opengl_init_params glInit = {GetOpenGlProcAddress, nullptr};
  mpv_render_param params[] = {
    {MPV_RENDER_PARAM_API_TYPE, (void *)MPV_RENDER_API_TYPE_OPENGL},
    {MPV_RENDER_PARAM_OPENGL_INIT_PARAMS, &glInit},
    {MPV_RENDER_PARAM_INVALID, nullptr},
  };
  if (mpv_render_context_create(&gRenderContext, gMpv, params) < 0) return false;
  mpv_render_context_set_update_callback(gRenderContext, RequestMpvRender, nullptr);
  return true;
}

static napi_value CreateHost(napi_env env, napi_callback_info info) {
  size_t argc = 1;
  napi_value args[1];
  napi_get_cb_info(env, info, &argc, args, nullptr, nullptr);
  if (argc < 1) return Undefined(env);

  void *bufferData = nullptr;
  size_t bufferLength = 0;
  bool isBuffer = false;
  napi_is_buffer(env, args[0], &isBuffer);
  if (!isBuffer || napi_get_buffer_info(env, args[0], &bufferData, &bufferLength) != napi_ok || bufferLength < sizeof(void *)) {
    napi_throw_type_error(env, nullptr, "A native Electron window handle is required");
    return Undefined(env);
  }

  uintptr_t pointerValue = 0;
  memcpy(&pointerValue, bufferData, sizeof(void *));
  NSView *parent = ResolveParentView((void *)pointerValue);
  if (!parent) {
    napi_throw_error(env, nullptr, "Unable to resolve the Electron content view");
    return Undefined(env);
  }

  RunOnMainSync(^{
    if (gHostView && gParentView != parent) {
      [gHostView removeFromSuperview];
      gHostView = nil;
    }
    gParentView = parent;
    if (!gHostView) {
      NSOpenGLPixelFormatAttribute attributes[] = {
        NSOpenGLPFAOpenGLProfile, NSOpenGLProfileVersion3_2Core,
        NSOpenGLPFAColorSize, 24,
        NSOpenGLPFAAlphaSize, 8,
        NSOpenGLPFADoubleBuffer,
        NSOpenGLPFAAccelerated,
        0,
      };
      NSOpenGLPixelFormat *format = [[NSOpenGLPixelFormat alloc] initWithAttributes:attributes];
      gHostView = [[CnxMpvHostView alloc] initWithFrame:NSZeroRect pixelFormat:format];
      gHostView.autoresizingMask = NSViewNotSizable;
      [parent addSubview:gHostView positioned:NSWindowAbove relativeTo:nil];
    }
    gHostView.hidden = NO;
    EnsureMpvEngine();
  });

  char pointerText[32];
  snprintf(pointerText, sizeof(pointerText), "%llu", (unsigned long long)(uintptr_t)(__bridge void *)gHostView);
  napi_value result;
  napi_create_string_utf8(env, pointerText, NAPI_AUTO_LENGTH, &result);
  return result;
}

static double NumberProperty(napi_env env, napi_value object, const char *name) {
  napi_value value;
  double number = 0;
  if (napi_get_named_property(env, object, name, &value) == napi_ok) napi_get_value_double(env, value, &number);
  return number;
}

static napi_value SetBounds(napi_env env, napi_callback_info info) {
  size_t argc = 1;
  napi_value args[1];
  napi_get_cb_info(env, info, &argc, args, nullptr, nullptr);
  if (argc < 1 || !gHostView || !gParentView) return Undefined(env);

  const CGFloat x = (CGFloat)NumberProperty(env, args[0], "x");
  const CGFloat y = (CGFloat)NumberProperty(env, args[0], "y");
  const CGFloat width = MAX(1, (CGFloat)NumberProperty(env, args[0], "width"));
  const CGFloat height = MAX(1, (CGFloat)NumberProperty(env, args[0], "height"));

  RunOnMainAsync(^{
    if (!gHostView || !gParentView) return;
    const CGFloat nativeY = NSHeight(gParentView.bounds) - y - height;
    gHostView.frame = NSMakeRect(x, nativeY, width, height);
    [gParentView addSubview:gHostView positioned:NSWindowAbove relativeTo:nil];
  });
  return Undefined(env);
}

static napi_value SetVisible(napi_env env, napi_callback_info info) {
  size_t argc = 1;
  napi_value args[1];
  napi_get_cb_info(env, info, &argc, args, nullptr, nullptr);
  bool visible = false;
  if (argc > 0) napi_get_value_bool(env, args[0], &visible);
  RunOnMainAsync(^{
    if (gHostView) gHostView.hidden = !visible;
  });
  return Undefined(env);
}

static std::string JsString(napi_env env, napi_value value) {
  napi_value stringValue;
  napi_coerce_to_string(env, value, &stringValue);
  size_t length = 0;
  napi_get_value_string_utf8(env, stringValue, nullptr, 0, &length);
  std::string result(length, '\0');
  napi_get_value_string_utf8(env, stringValue, result.data(), length + 1, &length);
  return result;
}

static napi_value Command(napi_env env, napi_callback_info info) {
  size_t argc = 1;
  napi_value args[1];
  napi_get_cb_info(env, info, &argc, args, nullptr, nullptr);
  bool isArray = false;
  if (argc < 1 || !EnsureMpvEngine() || napi_is_array(env, args[0], &isArray) != napi_ok || !isArray) {
    napi_value result;
    napi_get_boolean(env, false, &result);
    return result;
  }
  uint32_t length = 0;
  napi_get_array_length(env, args[0], &length);
  std::vector<std::string> values;
  values.reserve(length);
  for (uint32_t index = 0; index < length; index += 1) {
    napi_value item;
    napi_get_element(env, args[0], index, &item);
    values.push_back(JsString(env, item));
  }
  std::vector<const char *> command;
  command.reserve(values.size() + 1);
  for (const auto &value : values) command.push_back(value.c_str());
  command.push_back(nullptr);
  const int status = mpv_command(gMpv, command.data());
  napi_value result;
  napi_get_boolean(env, status >= 0, &result);
  return result;
}

static napi_value GetProperty(napi_env env, napi_callback_info info) {
  size_t argc = 1;
  napi_value args[1];
  napi_get_cb_info(env, info, &argc, args, nullptr, nullptr);
  if (argc < 1 || !gMpv) return Undefined(env);
  const std::string name = JsString(env, args[0]);
  if (name == "pause" || name == "paused-for-cache" || name == "eof-reached" || name == "core-idle" || name == "mute") {
    int flag = 0;
    if (mpv_get_property(gMpv, name.c_str(), MPV_FORMAT_FLAG, &flag) < 0) return Undefined(env);
    napi_value result;
    napi_get_boolean(env, flag != 0, &result);
    return result;
  }
  if (name == "path") {
    char *value = nullptr;
    if (mpv_get_property(gMpv, name.c_str(), MPV_FORMAT_STRING, &value) < 0 || !value) return Undefined(env);
    napi_value result;
    napi_create_string_utf8(env, value, NAPI_AUTO_LENGTH, &result);
    mpv_free(value);
    return result;
  }
  double value = 0;
  if (mpv_get_property(gMpv, name.c_str(), MPV_FORMAT_DOUBLE, &value) < 0) return Undefined(env);
  napi_value result;
  napi_create_double(env, value, &result);
  return result;
}

static napi_value Destroy(napi_env env, napi_callback_info info) {
  RunOnMainSync(^{
    if (gRenderContext) {
      mpv_render_context_set_update_callback(gRenderContext, nullptr, nullptr);
      mpv_render_context_free(gRenderContext);
      gRenderContext = nullptr;
    }
    if (gMpv) {
      mpv_terminate_destroy(gMpv);
      gMpv = nullptr;
    }
    [gHostView removeFromSuperview];
    gHostView = nil;
    gParentView = nil;
  });
  return Undefined(env);
}

static napi_value Init(napi_env env, napi_value exports) {
  napi_property_descriptor properties[] = {
    {"createHost", nullptr, CreateHost, nullptr, nullptr, nullptr, napi_default, nullptr},
    {"setBounds", nullptr, SetBounds, nullptr, nullptr, nullptr, napi_default, nullptr},
    {"setVisible", nullptr, SetVisible, nullptr, nullptr, nullptr, napi_default, nullptr},
    {"command", nullptr, Command, nullptr, nullptr, nullptr, napi_default, nullptr},
    {"getProperty", nullptr, GetProperty, nullptr, nullptr, nullptr, napi_default, nullptr},
    {"destroy", nullptr, Destroy, nullptr, nullptr, nullptr, napi_default, nullptr},
  };
  napi_define_properties(env, exports, sizeof(properties) / sizeof(properties[0]), properties);
  return exports;
}

NAPI_MODULE(NODE_GYP_MODULE_NAME, Init)

const VERTEX_SHADER = `
attribute vec2 a_position;
varying vec2 v_uv;
void main() {
  v_uv = (a_position + 1.0) * 0.5;
  gl_Position = vec4(a_position, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER = `
precision mediump float;

varying vec2 v_uv;
uniform sampler2D u_texture;
uniform vec2 u_resolution;
uniform vec2 u_sourceResolution;
uniform float u_time;

uniform vec2 u_transformPosition;
uniform vec2 u_transformScale;
uniform vec4 u_crop;
uniform float u_blur;
uniform float u_sharpen;
uniform float u_glowIntensity;
uniform float u_glowThreshold;
uniform float u_exposure;
uniform float u_brightness;
uniform float u_contrast;
uniform float u_saturation;
uniform float u_temperature;
uniform float u_tint;
uniform vec3 u_curves;
uniform vec3 u_levels;
uniform vec2 u_filmGrain;
uniform vec2 u_vignette;
uniform float u_lensDistortion;
uniform vec2 u_motionBlur;
uniform vec2 u_cameraShake;
uniform float u_mirror;
uniform vec2 u_flip;
uniform float u_rotate;
uniform vec2 u_perspective;
uniform vec2 u_warp;
uniform float u_opacity;

vec3 luminance(vec3 color) {
  float luma = dot(color, vec3(0.2126, 0.7152, 0.0722));
  return vec3(luma);
}

float random(vec2 st) {
  return fract(sin(dot(st.xy, vec2(12.9898, 78.233))) * 43758.5453123);
}

vec2 transformUv(vec2 uv) {
  vec2 centered = uv - 0.5;
  centered.x *= (1.0 + centered.y * u_perspective.x);
  centered.y *= (1.0 + centered.x * u_perspective.y);
  float radius = max(0.001, u_warp.y);
  float dist = length(centered);
  centered += normalize(centered + 0.0001) * (u_warp.x * smoothstep(0.0, radius, dist) * (1.0 - smoothstep(radius, 1.2, dist)));
  centered *= u_transformScale;
  float angle = radians(u_rotate);
  mat2 rotation = mat2(cos(angle), -sin(angle), sin(angle), cos(angle));
  centered = rotation * centered;
  centered += u_transformPosition;
  if (u_mirror > 0.5) centered.x = abs(centered.x);
  if (u_flip.x > 0.5) centered.x *= -1.0;
  if (u_flip.y > 0.5) centered.y *= -1.0;
  float shakeX = sin((u_time * (2.0 + u_cameraShake.y)) * 37.0) * u_cameraShake.x;
  float shakeY = cos((u_time * (1.5 + u_cameraShake.y)) * 29.0) * u_cameraShake.x;
  centered += vec2(shakeX, shakeY);
  centered += centered * dot(centered, centered) * u_lensDistortion;
  vec2 transformed = centered + 0.5;
  transformed.x = mix(u_crop.x, 1.0 - u_crop.y, transformed.x);
  transformed.y = mix(u_crop.z, 1.0 - u_crop.w, transformed.y);
  return transformed;
}

vec4 sampleTexture(vec2 uv) {
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
    return vec4(0.0, 0.0, 0.0, 1.0);
  }
  return texture2D(u_texture, uv);
}

vec2 containedSourceUv(vec2 canvasUv) {
  float canvasAspect = u_resolution.x / max(u_resolution.y, 1.0);
  float sourceAspect = u_sourceResolution.x / max(u_sourceResolution.y, 1.0);
  vec2 fittedUv = canvasUv;

  if (canvasAspect > sourceAspect) {
    float fittedWidth = sourceAspect / canvasAspect;
    fittedUv.x = (canvasUv.x - ((1.0 - fittedWidth) * 0.5)) / fittedWidth;
  } else {
    float fittedHeight = canvasAspect / sourceAspect;
    fittedUv.y = (canvasUv.y - ((1.0 - fittedHeight) * 0.5)) / fittedHeight;
  }

  return fittedUv;
}

void main() {
  vec2 uv = transformUv(containedSourceUv(v_uv));
  vec2 texel = 1.0 / max(u_sourceResolution, vec2(1.0));
  float blurRadius = u_blur * 8.0;
  vec4 color = sampleTexture(uv);

  if (blurRadius > 0.001) {
    vec4 blurred = vec4(0.0);
    float total = 0.0;
    for (int x = -2; x <= 2; x++) {
      for (int y = -2; y <= 2; y++) {
        vec2 offset = vec2(float(x), float(y)) * texel * blurRadius;
        float weight = 1.0 / (1.0 + length(vec2(float(x), float(y))));
        blurred += sampleTexture(uv + offset) * weight;
        total += weight;
      }
    }
    color = mix(color, blurred / max(total, 0.0001), clamp(u_blur * 2.4, 0.0, 1.0));
  }

  if (u_motionBlur.x > 0.001) {
    vec4 trail = vec4(0.0);
    vec2 direction = vec2(cos(radians(u_motionBlur.y)), sin(radians(u_motionBlur.y))) * texel * u_motionBlur.x * 12.0;
    for (int index = -3; index <= 3; index++) {
      trail += sampleTexture(uv + direction * float(index));
    }
    color = mix(color, trail / 7.0, clamp(u_motionBlur.x * 2.0, 0.0, 1.0));
  }

  if (u_sharpen > 0.001) {
    vec4 north = sampleTexture(uv + vec2(0.0, texel.y));
    vec4 south = sampleTexture(uv - vec2(0.0, texel.y));
    vec4 east = sampleTexture(uv + vec2(texel.x, 0.0));
    vec4 west = sampleTexture(uv - vec2(texel.x, 0.0));
    vec4 sharpened = color * (1.0 + 4.0 * u_sharpen) - (north + south + east + west) * u_sharpen;
    color = mix(color, sharpened, clamp(u_sharpen, 0.0, 1.0));
  }

  if (u_glowIntensity > 0.001) {
    vec4 bloom = vec4(0.0);
    for (int x = -1; x <= 1; x++) {
      for (int y = -1; y <= 1; y++) {
        bloom += sampleTexture(uv + vec2(float(x), float(y)) * texel * 4.0);
      }
    }
    bloom /= 9.0;
    float highlight = smoothstep(u_glowThreshold, 1.0, dot(bloom.rgb, vec3(0.3333)));
    color.rgb += bloom.rgb * u_glowIntensity * highlight;
  }

  color.rgb *= pow(2.0, u_exposure);
  color.rgb += u_brightness;
  color.rgb = (color.rgb - 0.5) * max(u_contrast, 0.0) + 0.5;
  color.rgb = mix(luminance(color.rgb), color.rgb, max(u_saturation, 0.0));
  color.r += u_temperature * 0.12;
  color.b -= u_temperature * 0.12;
  color.g += u_tint * 0.1;
  color.r -= u_tint * 0.06;

  color.rgb = pow(max(color.rgb, 0.0), vec3(max(0.1, u_levels.z)));
  color.rgb = clamp((color.rgb - u_levels.x) / max(0.001, u_levels.y - u_levels.x), 0.0, 1.0);
  color.rgb += vec3(u_curves.x) * (1.0 - color.rgb) * 0.35;
  color.rgb += vec3(u_curves.y) * color.rgb * (1.0 - color.rgb);
  color.rgb += vec3(u_curves.z) * color.rgb * 0.35;

  float grain = (random(gl_FragCoord.xy * u_filmGrain.y + u_time) - 0.5) * u_filmGrain.x;
  color.rgb += grain;

  float vignette = smoothstep(0.95, u_vignette.y, distance(v_uv, vec2(0.5)));
  color.rgb *= 1.0 - (vignette * u_vignette.x);

  color.rgb = clamp(color.rgb, 0.0, 1.0);
  color.rgb *= clamp(u_opacity, 0.0, 1.0);
  gl_FragColor = color;
}
`;

function clamp(value, min, max, fallback = min) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return fallback;
  return Math.max(min, Math.min(max, numeric));
}

function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const error = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(error || 'Shader compile failed');
  }
  return shader;
}

function createProgram(gl) {
  const vertexShader = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
  const fragmentShader = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
  const program = gl.createProgram();
  gl.attachShader(program, vertexShader);
  gl.attachShader(program, fragmentShader);
  gl.linkProgram(program);
  gl.deleteShader(vertexShader);
  gl.deleteShader(fragmentShader);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const error = gl.getProgramInfoLog(program);
    gl.deleteProgram(program);
    throw new Error(error || 'Program link failed');
  }
  return program;
}

function aggregateVideoEffects(effects = []) {
  return (effects || [])
    .filter((effect) => effect && effect.enabled !== false)
    .reduce((state, effect) => {
      const params = effect.params || {};
      if (effect.name === 'Transform') {
        state.positionX += clamp(params.positionX, -1, 1, 0);
        state.positionY += clamp(params.positionY, -1, 1, 0);
        state.scaleX *= clamp(params.scaleX, 0.2, 3, 1);
        state.scaleY *= clamp(params.scaleY, 0.2, 3, 1);
      }
      if (effect.name === 'Crop') {
        state.cropLeft = clamp(state.cropLeft + clamp(params.left, 0, 0.45, 0), 0, 0.48, 0);
        state.cropRight = clamp(state.cropRight + clamp(params.right, 0, 0.45, 0), 0, 0.48, 0);
        state.cropTop = clamp(state.cropTop + clamp(params.top, 0, 0.45, 0), 0, 0.48, 0);
        state.cropBottom = clamp(state.cropBottom + clamp(params.bottom, 0, 0.45, 0), 0, 0.48, 0);
      }
      if (effect.name === 'Blur') state.blur += clamp(params.amount, 0, 0.35, 0);
      if (effect.name === 'Sharpen') state.sharpen += clamp(params.amount, 0, 2, 0);
      if (effect.name === 'Glow') {
        state.glowIntensity += clamp(params.intensity, 0, 1, 0);
        state.glowThreshold = clamp(params.threshold, 0.1, 1, 0.65);
      }
      if (effect.name === 'Exposure') state.exposure += clamp(params.exposure, -2, 2, 0);
      if (effect.name === 'Brightness') state.brightness += clamp(params.brightness, -1, 1, 0);
      if (effect.name === 'Contrast') state.contrast *= clamp(params.contrast, 0, 2, 1);
      if (effect.name === 'Saturation') state.saturation *= clamp(params.saturation, 0, 2.5, 1);
      if (effect.name === 'Temperature') state.temperature += clamp(params.temperature, -1, 1, 0);
      if (effect.name === 'Tint') state.tint += clamp(params.tint, -1, 1, 0);
      if (effect.name === 'Curves') {
        state.curvesShadows += clamp(params.shadows, -0.5, 0.5, 0);
        state.curvesMids += clamp(params.mids, -0.5, 0.5, 0);
        state.curvesHighs += clamp(params.highs, -0.5, 0.5, 0);
      }
      if (effect.name === 'Levels') {
        state.levelsBlack = clamp(params.inputBlack, 0, 0.35, 0);
        state.levelsWhite = clamp(params.inputWhite, 0.65, 1, 1);
        state.levelsGamma = clamp(params.gamma, 0.4, 2.2, 1);
      }
      if (effect.name === 'Film Grain') {
        state.filmGrain += clamp(params.amount, 0, 0.4, 0);
        state.filmGrainSize = clamp(params.size, 0.5, 3, 1);
      }
      if (effect.name === 'Vignette') {
        state.vignette += clamp(params.amount, 0, 1, 0);
        state.vignetteSoftness = clamp(params.softness, 0.1, 1, 0.55);
      }
      if (effect.name === 'Lens Distortion') state.lensDistortion += clamp(params.amount, -0.5, 0.5, 0);
      if (effect.name === 'Motion Blur') {
        state.motionBlur += clamp(params.amount, 0, 0.4, 0);
        state.motionBlurAngle = clamp(params.angle, -180, 180, 0);
      }
      if (effect.name === 'Camera Shake') {
        state.cameraShake += clamp(params.amount, 0, 0.12, 0);
        state.cameraShakeSpeed = clamp(params.speed, 0.2, 4, 1.2);
      }
      if (effect.name === 'Mirror') state.mirror = Math.max(state.mirror, clamp(params.amount, 0, 1, 1));
      if (effect.name === 'Flip') {
        state.flipX = Math.max(state.flipX, clamp(params.horizontal, 0, 1, 0));
        state.flipY = Math.max(state.flipY, clamp(params.vertical, 0, 1, 0));
      }
      if (effect.name === 'Rotate') state.rotate += clamp(params.angle, -180, 180, 0);
      if (effect.name === 'Perspective') {
        state.perspectiveX += clamp(params.skewX, -0.6, 0.6, 0);
        state.perspectiveY += clamp(params.skewY, -0.6, 0.6, 0);
      }
      if (effect.name === 'Warp') {
        state.warpAmount += clamp(params.amount, -0.5, 0.5, 0);
        state.warpRadius = clamp(params.radius, 0.05, 1, 0.38);
      }
      if (effect.name === 'Opacity') state.opacity *= clamp(params.amount, 0, 1, 1);
      return state;
    }, {
      positionX: 0,
      positionY: 0,
      scaleX: 1,
      scaleY: 1,
      cropLeft: 0,
      cropRight: 0,
      cropTop: 0,
      cropBottom: 0,
      blur: 0,
      sharpen: 0,
      glowIntensity: 0,
      glowThreshold: 0.65,
      exposure: 0,
      brightness: 0,
      contrast: 1,
      saturation: 1,
      temperature: 0,
      tint: 0,
      curvesShadows: 0,
      curvesMids: 0,
      curvesHighs: 0,
      levelsBlack: 0,
      levelsWhite: 1,
      levelsGamma: 1,
      filmGrain: 0,
      filmGrainSize: 1,
      vignette: 0,
      vignetteSoftness: 0.55,
      lensDistortion: 0,
      motionBlur: 0,
      motionBlurAngle: 0,
      cameraShake: 0,
      cameraShakeSpeed: 1.2,
      mirror: 0,
      flipX: 0,
      flipY: 0,
      rotate: 0,
      perspectiveX: 0,
      perspectiveY: 0,
      warpAmount: 0,
      warpRadius: 0.38,
      opacity: 1,
    });
}

export function createGpuVideoRenderer(canvas, source, effects = []) {
  if (!canvas || !source) return null;
  const gl = canvas.getContext('webgl', { premultipliedAlpha: false, antialias: true });
  if (!gl) return null;
  const program = createProgram(gl);
  gl.useProgram(program);

  const positionLocation = gl.getAttribLocation(program, 'a_position');
  const positionBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
    -1, -1,
    1, -1,
    -1, 1,
    -1, 1,
    1, -1,
    1, 1,
  ]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(positionLocation);
  gl.vertexAttribPointer(positionLocation, 2, gl.FLOAT, false, 0, 0);

  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

  const uniform = (name) => gl.getUniformLocation(program, name);
  const uniforms = {
    resolution: uniform('u_resolution'),
    sourceResolution: uniform('u_sourceResolution'),
    time: uniform('u_time'),
    transformPosition: uniform('u_transformPosition'),
    transformScale: uniform('u_transformScale'),
    crop: uniform('u_crop'),
    blur: uniform('u_blur'),
    sharpen: uniform('u_sharpen'),
    glowIntensity: uniform('u_glowIntensity'),
    glowThreshold: uniform('u_glowThreshold'),
    exposure: uniform('u_exposure'),
    brightness: uniform('u_brightness'),
    contrast: uniform('u_contrast'),
    saturation: uniform('u_saturation'),
    temperature: uniform('u_temperature'),
    tint: uniform('u_tint'),
    curves: uniform('u_curves'),
    levels: uniform('u_levels'),
    filmGrain: uniform('u_filmGrain'),
    vignette: uniform('u_vignette'),
    lensDistortion: uniform('u_lensDistortion'),
    motionBlur: uniform('u_motionBlur'),
    cameraShake: uniform('u_cameraShake'),
    mirror: uniform('u_mirror'),
    flip: uniform('u_flip'),
    rotate: uniform('u_rotate'),
    perspective: uniform('u_perspective'),
    warp: uniform('u_warp'),
    opacity: uniform('u_opacity'),
  };

  let frameHandle = 0;
  let disposed = false;

  const render = (timeMs = 0) => {
    if (disposed) return;
    const readyState = Number(source?.readyState || 0);
    const hasVideoFrame = Boolean(
      source
      && (source.videoWidth || source.naturalWidth || 0) > 0
      && (
        !('readyState' in source)
        || readyState >= 2
      ),
    );
    if (!hasVideoFrame) {
      frameHandle = window.requestAnimationFrame(render);
      return;
    }
    const width = canvas.clientWidth || source.videoWidth || source.naturalWidth || 1;
    const height = canvas.clientHeight || source.videoHeight || source.naturalHeight || 1;
    canvas.width = width;
    canvas.height = height;
    gl.viewport(0, 0, width, height);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    try {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    } catch {
      frameHandle = window.requestAnimationFrame(render);
      return;
    }
    const state = aggregateVideoEffects(effects);
    gl.uniform2f(uniforms.resolution, width, height);
    gl.uniform2f(uniforms.sourceResolution, source.videoWidth || source.naturalWidth || width, source.videoHeight || source.naturalHeight || height);
    gl.uniform1f(uniforms.time, timeMs * 0.001);
    gl.uniform2f(uniforms.transformPosition, state.positionX, state.positionY);
    gl.uniform2f(uniforms.transformScale, state.scaleX, state.scaleY);
    gl.uniform4f(uniforms.crop, state.cropLeft, state.cropRight, state.cropTop, state.cropBottom);
    gl.uniform1f(uniforms.blur, state.blur);
    gl.uniform1f(uniforms.sharpen, state.sharpen);
    gl.uniform1f(uniforms.glowIntensity, state.glowIntensity);
    gl.uniform1f(uniforms.glowThreshold, state.glowThreshold);
    gl.uniform1f(uniforms.exposure, state.exposure);
    gl.uniform1f(uniforms.brightness, state.brightness);
    gl.uniform1f(uniforms.contrast, state.contrast);
    gl.uniform1f(uniforms.saturation, state.saturation);
    gl.uniform1f(uniforms.temperature, state.temperature);
    gl.uniform1f(uniforms.tint, state.tint);
    gl.uniform3f(uniforms.curves, state.curvesShadows, state.curvesMids, state.curvesHighs);
    gl.uniform3f(uniforms.levels, state.levelsBlack, state.levelsWhite, state.levelsGamma);
    gl.uniform2f(uniforms.filmGrain, state.filmGrain, state.filmGrainSize);
    gl.uniform2f(uniforms.vignette, state.vignette, state.vignetteSoftness);
    gl.uniform1f(uniforms.lensDistortion, state.lensDistortion);
    gl.uniform2f(uniforms.motionBlur, state.motionBlur, state.motionBlurAngle);
    gl.uniform2f(uniforms.cameraShake, state.cameraShake, state.cameraShakeSpeed);
    gl.uniform1f(uniforms.mirror, state.mirror);
    gl.uniform2f(uniforms.flip, state.flipX, state.flipY);
    gl.uniform1f(uniforms.rotate, state.rotate);
    gl.uniform2f(uniforms.perspective, state.perspectiveX, state.perspectiveY);
    gl.uniform2f(uniforms.warp, state.warpAmount, state.warpRadius);
    gl.uniform1f(uniforms.opacity, state.opacity);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    frameHandle = window.requestAnimationFrame(render);
  };

  frameHandle = window.requestAnimationFrame(render);

  return {
    dispose() {
      disposed = true;
      window.cancelAnimationFrame(frameHandle);
      try { gl.deleteTexture(texture); } catch {}
      try { gl.deleteBuffer(positionBuffer); } catch {}
      try { gl.deleteProgram(program); } catch {}
    },
  };
}

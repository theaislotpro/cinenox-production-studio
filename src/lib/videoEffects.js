export const VIDEO_EFFECT_DEFINITIONS = {
  Transform: {
    params: {
      positionX: { value: 0, min: -1, max: 1, step: 0.01, unit: '' },
      positionY: { value: 0, min: -1, max: 1, step: 0.01, unit: '' },
      scaleX: { value: 1, min: 0.2, max: 3, step: 0.01, unit: 'x' },
      scaleY: { value: 1, min: 0.2, max: 3, step: 0.01, unit: 'x' },
    },
  },
  Crop: {
    params: {
      left: { value: 0, min: 0, max: 0.45, step: 0.005, unit: '' },
      right: { value: 0, min: 0, max: 0.45, step: 0.005, unit: '' },
      top: { value: 0, min: 0, max: 0.45, step: 0.005, unit: '' },
      bottom: { value: 0, min: 0, max: 0.45, step: 0.005, unit: '' },
    },
  },
  Blur: {
    params: {
      amount: { value: 0.08, min: 0, max: 0.35, step: 0.005, unit: '' },
    },
  },
  Sharpen: {
    params: {
      amount: { value: 0.2, min: 0, max: 2, step: 0.01, unit: '' },
    },
  },
  Glow: {
    params: {
      intensity: { value: 0.18, min: 0, max: 1, step: 0.01, unit: '' },
      threshold: { value: 0.65, min: 0.1, max: 1, step: 0.01, unit: '' },
    },
  },
  Exposure: {
    params: {
      exposure: { value: 0, min: -2, max: 2, step: 0.01, unit: 'ev' },
    },
  },
  Brightness: {
    params: {
      brightness: { value: 0, min: -1, max: 1, step: 0.01, unit: '' },
    },
  },
  Contrast: {
    params: {
      contrast: { value: 1, min: 0, max: 2, step: 0.01, unit: 'x' },
    },
  },
  Saturation: {
    params: {
      saturation: { value: 1, min: 0, max: 2.5, step: 0.01, unit: 'x' },
    },
  },
  Temperature: {
    params: {
      temperature: { value: 0, min: -1, max: 1, step: 0.01, unit: '' },
    },
  },
  Tint: {
    params: {
      tint: { value: 0, min: -1, max: 1, step: 0.01, unit: '' },
    },
  },
  Curves: {
    params: {
      shadows: { value: 0, min: -0.5, max: 0.5, step: 0.01, unit: '' },
      mids: { value: 0, min: -0.5, max: 0.5, step: 0.01, unit: '' },
      highs: { value: 0, min: -0.5, max: 0.5, step: 0.01, unit: '' },
    },
  },
  Levels: {
    params: {
      inputBlack: { value: 0, min: 0, max: 0.35, step: 0.005, unit: '' },
      inputWhite: { value: 1, min: 0.65, max: 1, step: 0.005, unit: '' },
      gamma: { value: 1, min: 0.4, max: 2.2, step: 0.01, unit: '' },
    },
  },
  'Film Grain': {
    params: {
      amount: { value: 0.08, min: 0, max: 0.4, step: 0.005, unit: '' },
      size: { value: 1, min: 0.5, max: 3, step: 0.01, unit: '' },
    },
  },
  Vignette: {
    params: {
      amount: { value: 0.18, min: 0, max: 1, step: 0.01, unit: '' },
      softness: { value: 0.55, min: 0.1, max: 1, step: 0.01, unit: '' },
    },
  },
  'Lens Distortion': {
    params: {
      amount: { value: 0.08, min: -0.5, max: 0.5, step: 0.01, unit: '' },
    },
  },
  'Motion Blur': {
    params: {
      amount: { value: 0.12, min: 0, max: 0.4, step: 0.005, unit: '' },
      angle: { value: 0, min: -180, max: 180, step: 1, unit: 'deg' },
    },
  },
  'Camera Shake': {
    params: {
      amount: { value: 0.02, min: 0, max: 0.12, step: 0.001, unit: '' },
      speed: { value: 1.2, min: 0.2, max: 4, step: 0.01, unit: '' },
    },
  },
  Mirror: {
    params: {
      amount: { value: 1, min: 0, max: 1, step: 1, unit: '' },
    },
  },
  Flip: {
    params: {
      horizontal: { value: 0, min: 0, max: 1, step: 1, unit: '' },
      vertical: { value: 0, min: 0, max: 1, step: 1, unit: '' },
    },
  },
  Rotate: {
    params: {
      angle: { value: 0, min: -180, max: 180, step: 1, unit: 'deg' },
    },
  },
  Perspective: {
    params: {
      skewX: { value: 0, min: -0.6, max: 0.6, step: 0.01, unit: '' },
      skewY: { value: 0, min: -0.6, max: 0.6, step: 0.01, unit: '' },
    },
  },
  Warp: {
    params: {
      amount: { value: 0.08, min: -0.5, max: 0.5, step: 0.01, unit: '' },
      radius: { value: 0.38, min: 0.05, max: 1, step: 0.01, unit: '' },
    },
  },
  'Background Replace': {
    params: {
      mode: { value: 'transparent', unit: '' },
      model: { value: 'RMBG', unit: '' },
      route: { value: 'local', unit: '' },
      quality: { value: 'balanced', unit: '' },
      feather: { value: 0.18, min: 0, max: 1, step: 0.01, unit: '' },
      spill: { value: 0.12, min: 0, max: 1, step: 0.01, unit: '' },
      shadow: { value: 0.22, min: 0, max: 1, step: 0.01, unit: '' },
      backgroundPath: { value: '', unit: '' },
      backgroundColor: { value: '#16a34a', unit: '' },
      prompt: { value: '', unit: '' },
      taskId: { value: '', unit: '' },
      previewPath: { value: '', unit: '' },
      maskPath: { value: '', unit: '' },
      outputPath: { value: '', unit: '' },
      startFrame: { value: 0, min: 0, max: 999999, step: 1, unit: '' },
      endFrame: { value: 0, min: 0, max: 999999, step: 1, unit: '' },
    },
  },
};

export const VIDEO_EFFECT_ORDER = Object.keys(VIDEO_EFFECT_DEFINITIONS);

export function createVideoEffectDescriptor(name = 'Transform') {
  const definition = VIDEO_EFFECT_DEFINITIONS[name] || VIDEO_EFFECT_DEFINITIONS.Transform;
  return {
    id: `vfx_${Math.random().toString(36).slice(2, 10)}`,
    name: VIDEO_EFFECT_DEFINITIONS[name] ? name : 'Transform',
    enabled: true,
    params: Object.fromEntries(
      Object.entries(definition.params || {}).map(([key, config]) => [key, config.value]),
    ),
    keyframes: [],
  };
}

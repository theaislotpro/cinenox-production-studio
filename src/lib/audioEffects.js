const EFFECT_ALIASES = {
  Equalizer: 'EQ',
  'Noise Gate': 'Gate',
  'Stereo Widener': 'Stereo Width',
  Normalize: 'Loudness Normalize',
};

export const AUDIO_EFFECT_DEFINITIONS = {
  EQ: {
    params: {
      lowGain: { value: 0, min: -18, max: 18, step: 0.5, unit: 'dB' },
      midGain: { value: 0, min: -18, max: 18, step: 0.5, unit: 'dB' },
      highGain: { value: 0, min: -18, max: 18, step: 0.5, unit: 'dB' },
      highPass: { value: 40, min: 20, max: 240, step: 1, unit: 'Hz' },
      lowPass: { value: 18000, min: 4000, max: 22000, step: 10, unit: 'Hz' },
    },
  },
  Compressor: {
    params: {
      threshold: { value: -18, min: -60, max: 0, step: 1, unit: 'dB' },
      ratio: { value: 3, min: 1, max: 20, step: 0.1, unit: ':1' },
      attack: { value: 0.01, min: 0.001, max: 0.2, step: 0.001, unit: 's' },
      release: { value: 0.18, min: 0.02, max: 1.2, step: 0.01, unit: 's' },
      makeupGain: { value: 0, min: -6, max: 18, step: 0.5, unit: 'dB' },
    },
  },
  Limiter: {
    params: {
      ceiling: { value: -1, min: -6, max: 0, step: 0.1, unit: 'dB' },
      release: { value: 0.08, min: 0.01, max: 0.5, step: 0.01, unit: 's' },
    },
  },
  Gate: {
    params: {
      threshold: { value: -42, min: -80, max: -6, step: 1, unit: 'dB' },
      attack: { value: 0.01, min: 0.001, max: 0.1, step: 0.001, unit: 's' },
      release: { value: 0.18, min: 0.01, max: 1.5, step: 0.01, unit: 's' },
      floor: { value: -24, min: -60, max: 0, step: 1, unit: 'dB' },
    },
  },
  Expander: {
    params: {
      threshold: { value: -38, min: -80, max: -6, step: 1, unit: 'dB' },
      ratio: { value: 1.8, min: 1, max: 8, step: 0.1, unit: ':1' },
      attack: { value: 0.02, min: 0.001, max: 0.15, step: 0.001, unit: 's' },
      release: { value: 0.24, min: 0.01, max: 1.5, step: 0.01, unit: 's' },
    },
  },
  Reverb: {
    params: {
      mix: { value: 0.24, min: 0, max: 1, step: 0.01, unit: '' },
      decay: { value: 2.6, min: 0.2, max: 8, step: 0.1, unit: 's' },
      preDelay: { value: 0.02, min: 0, max: 0.2, step: 0.001, unit: 's' },
      tone: { value: 9200, min: 1200, max: 18000, step: 50, unit: 'Hz' },
    },
  },
  Delay: {
    params: {
      time: { value: 0.18, min: 0.01, max: 1.2, step: 0.001, unit: 's' },
      feedback: { value: 0.32, min: 0, max: 0.95, step: 0.01, unit: '' },
      mix: { value: 0.18, min: 0, max: 1, step: 0.01, unit: '' },
      tone: { value: 6400, min: 800, max: 18000, step: 50, unit: 'Hz' },
    },
  },
  Echo: {
    params: {
      time: { value: 0.28, min: 0.02, max: 1.4, step: 0.001, unit: 's' },
      feedback: { value: 0.48, min: 0, max: 0.98, step: 0.01, unit: '' },
      mix: { value: 0.24, min: 0, max: 1, step: 0.01, unit: '' },
      spread: { value: 0.18, min: 0, max: 0.5, step: 0.01, unit: 's' },
    },
  },
  'Pitch Shift': {
    params: {
      semitones: { value: 0, min: -12, max: 12, step: 1, unit: 'st' },
      mix: { value: 0.5, min: 0, max: 1, step: 0.01, unit: '' },
    },
  },
  'Noise Reduction': {
    params: {
      threshold: { value: -48, min: -80, max: -12, step: 1, unit: 'dB' },
      reduction: { value: 0.55, min: 0, max: 1, step: 0.01, unit: '' },
      tone: { value: 12000, min: 3000, max: 18000, step: 50, unit: 'Hz' },
    },
  },
  'Voice Enhance': {
    params: {
      presence: { value: 4, min: -6, max: 12, step: 0.5, unit: 'dB' },
      body: { value: 2, min: -6, max: 12, step: 0.5, unit: 'dB' },
      deEss: { value: 0.35, min: 0, max: 1, step: 0.01, unit: '' },
    },
  },
  'Stereo Width': {
    params: {
      width: { value: 1.2, min: 0, max: 2, step: 0.01, unit: 'x' },
    },
  },
  'Audio Ducking': {
    params: {
      threshold: { value: -24, min: -60, max: 0, step: 1, unit: 'dB' },
      amount: { value: 0.4, min: 0, max: 1, step: 0.01, unit: '' },
      release: { value: 0.26, min: 0.01, max: 1.5, step: 0.01, unit: 's' },
    },
  },
  'Loudness Normalize': {
    params: {
      target: { value: -14, min: -24, max: -6, step: 0.5, unit: 'LUFS' },
      speed: { value: 0.08, min: 0.01, max: 0.3, step: 0.01, unit: '' },
    },
  },
};

export function normalizeAudioEffectName(name = '') {
  const safeName = String(name || '').trim();
  return EFFECT_ALIASES[safeName] || safeName;
}

function cloneParams(definition = {}) {
  return Object.fromEntries(
    Object.entries(definition.params || {}).map(([key, config]) => [key, config.value]),
  );
}

export function createAudioEffectDescriptor(name = 'EQ') {
  const normalizedName = normalizeAudioEffectName(name);
  const definition = AUDIO_EFFECT_DEFINITIONS[normalizedName] || AUDIO_EFFECT_DEFINITIONS.EQ;
  return {
    id: `afx_${Math.random().toString(36).slice(2, 10)}`,
    name: normalizedName,
    enabled: true,
    params: cloneParams(definition),
    keyframes: [],
  };
}

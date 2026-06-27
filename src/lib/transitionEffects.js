export const TIMELINE_TRANSITION_DEFINITIONS = {
  'Cross Dissolve': {
    durationFrames: 18,
    mode: 'between',
    params: {},
  },
  Fade: {
    durationFrames: 18,
    mode: 'between',
    params: {
      fadeCurve: 0.5,
    },
  },
  'Dip To Black': {
    durationFrames: 20,
    mode: 'dip',
    params: {
      color: '#000000',
    },
  },
  'Dip To White': {
    durationFrames: 20,
    mode: 'dip',
    params: {
      color: '#ffffff',
    },
  },
  Slide: {
    durationFrames: 16,
    mode: 'between',
    params: {
      direction: 'left',
    },
  },
  Push: {
    durationFrames: 16,
    mode: 'between',
    params: {
      direction: 'left',
    },
  },
  Zoom: {
    durationFrames: 18,
    mode: 'between',
    params: {
      amount: 0.22,
    },
  },
  Spin: {
    durationFrames: 16,
    mode: 'between',
    params: {
      angle: 90,
    },
  },
  Wipe: {
    durationFrames: 16,
    mode: 'between',
    params: {
      direction: 'left',
    },
  },
  'Film Burn': {
    durationFrames: 20,
    mode: 'stylized',
    params: {
      warmth: 0.7,
    },
  },
  'Light Leak': {
    durationFrames: 18,
    mode: 'stylized',
    params: {
      warmth: 0.5,
    },
  },
  Glitch: {
    durationFrames: 12,
    mode: 'stylized',
    params: {
      intensity: 0.5,
    },
  },
  'Whip Pan': {
    durationFrames: 10,
    mode: 'between',
    params: {
      direction: 'left',
      blur: 0.85,
    },
  },
  Morph: {
    durationFrames: 20,
    mode: 'between',
    params: {
      blur: 0.18,
      zoom: 0.08,
    },
  },
  'Smooth Zoom': {
    durationFrames: 18,
    mode: 'between',
    params: {
      amount: 0.16,
      blur: 0.1,
    },
  },
};

export const TIMELINE_TRANSITION_ORDER = Object.keys(TIMELINE_TRANSITION_DEFINITIONS);

export function createTransitionDescriptor(name = 'Cross Dissolve', durationFrames = null, params = {}) {
  const definition = TIMELINE_TRANSITION_DEFINITIONS[name] || TIMELINE_TRANSITION_DEFINITIONS['Cross Dissolve'];
  return {
    name: TIMELINE_TRANSITION_DEFINITIONS[name] ? name : 'Cross Dissolve',
    durationFrames: Math.max(1, Math.round(durationFrames ?? definition.durationFrames)),
    mode: definition.mode,
    params: {
      ...(definition.params || {}),
      ...(params || {}),
    },
  };
}

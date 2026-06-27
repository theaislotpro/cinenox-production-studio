export const REALDEPTH_MODEL_DEFINITIONS = {
  chat: {
    id: 'chat',
    displayName: 'Dowan Mini',
    sizeLabel: '1.1 GB',
    tagline: 'Fast • Lightweight • Smart',
    description: 'Fast local assistant for everyday editing and voice workflows.',
    strengths: ['Fast Response', 'Low RAM', 'Low GPU', 'Offline Friendly'],
    recommendedHardware: '8 GB RAM • Integrated GPU or better',
    useCases: ['Voice Assistant', 'Basic Timeline Analysis', 'Quick Project Questions'],
    exampleTasks: ['Explain a selected clip issue', 'Suggest a basic edit workflow'],
    features: ['Multilingual Chat', 'Smart Search', 'Project Awareness', 'Voice Assistant'],
  },
  'chat-pro': {
    id: 'chat-pro',
    displayName: 'Dowan Pro',
    sizeLabel: '2.8 GB',
    tagline: 'Creative • Intelligent • Professional',
    description: 'Professional creative assistant with stronger editing and project reasoning.',
    strengths: ['Creative Assistance', 'Timeline Analysis', 'Color and Audio Guidance', 'Better Reasoning'],
    recommendedHardware: '16 GB RAM • Apple Silicon or 6 GB GPU',
    useCases: ['Editing Assistance', 'Color Assistance', 'Audio Assistance', 'Project Research'],
    exampleTasks: ['Diagnose playback lag', 'Review a timeline structure'],
    features: ['Professional Chat', 'Deep Project Awareness', 'Creative Reasoning', 'Web Intelligence'],
  },
  'chat-max': {
    id: 'chat-max',
    displayName: 'Dowan Max',
    sizeLabel: 'Future Model',
    tagline: 'Studio • Powerful • Unlimited',
    description: 'Reserved high-end model profile for future studio automation workflows.',
    strengths: ['Deep Project Analysis', 'Complex Automation', 'Advanced Reasoning'],
    recommendedHardware: 'High-end workstation or Power Up cluster',
    useCases: ['Studio Workflows', 'Multi-Step Tasks', 'Large Knowledge Base'],
    exampleTasks: ['Plan a multi-sequence edit', 'Coordinate advanced studio automation'],
    features: ['Future Studio Model', 'Multi-Step Automation', 'Large Context'],
    available: false,
  },
  scene: {
    id: 'scene',
    displayName: 'RealDepth Scene AI',
    sizeLabel: '96 MB',
    features: ['Scene Detection', 'Shot Detection', 'Timeline Markers', 'Auto Clip Split'],
  },
  subtitle: {
    id: 'subtitle',
    displayName: 'RealDepth Subtitle AI',
    sizeLabel: '1.6 GB',
    features: ['Speech To Text', 'Subtitle Generation', 'Multi Language Support', 'Speaker Detection'],
  },
  audio: {
    id: 'audio',
    displayName: 'RealDepth Audio AI',
    sizeLabel: '410 MB',
    features: ['Noise Removal', 'Dialogue Cleanup', 'Voice Isolation', 'Music Separation'],
  },
  director: {
    id: 'director',
    displayName: 'RealDepth Edit Director AI',
    sizeLabel: '4.7 GB',
    features: ['Prompt Understanding', 'Auto Rough Cut', 'Best Take Selection', 'Timeline Suggestions', 'Auto Timeline Build'],
  },
  background: {
    id: 'background',
    displayName: 'RealDepth Background AI',
    sizeLabel: '~180 MB + runtime',
    features: ['Foreground Segmentation', 'Transparent Output', 'Image / Video Replacement', 'Mask Sequence Export', 'CPU Fallback'],
  },
};

export const REALDEPTH_TASK_DEFINITIONS = {
  sceneDetect: {
    id: 'sceneDetect',
    label: 'Scene Detection',
    modelId: 'scene',
    description: 'Detect cuts, place markers, and split the active edit.',
  },
  subtitleGenerate: {
    id: 'subtitleGenerate',
    label: 'Generate Subtitles',
    modelId: 'subtitle',
    description: 'Transcribe speech and create subtitle files for the media pool.',
  },
  dialogueCleanup: {
    id: 'dialogueCleanup',
    label: 'Dialogue Cleanup',
    modelId: 'audio',
    description: 'Reduce noise and create cleaned dialogue stems.',
  },
  voiceIsolation: {
    id: 'voiceIsolation',
    label: 'Voice Isolation',
    modelId: 'audio',
    description: 'Separate voice from music and ambience.',
  },
  musicSeparation: {
    id: 'musicSeparation',
    label: 'Music Separation',
    modelId: 'audio',
    description: 'Extract stems for voice, drums, bass, and accompaniment.',
  },
  directorSuggest: {
    id: 'directorSuggest',
    label: 'Timeline Suggestions',
    modelId: 'director',
    description: 'Review the current project and suggest edit moves.',
  },
  autoRoughCut: {
    id: 'autoRoughCut',
    label: 'Auto Rough Cut',
    modelId: 'director',
    description: 'Select takes and build a first-pass timeline automatically.',
  },
  backgroundReplace: {
    id: 'backgroundReplace',
    label: 'Background Replace',
    modelId: 'background',
    description: 'Extract the foreground and render transparent or replaced backgrounds.',
  },
};

export const REALDEPTH_ROUTE_DEFINITIONS = {
  local: {
    id: 'local',
    label: 'Continue Local',
    description: 'Run on this workstation only.',
  },
  powerUp: {
    id: 'powerUp',
    label: 'Use Power Up',
    description: 'Send the task to your Power Up cluster after approval.',
  },
  cloud: {
    id: 'cloud',
    label: 'Use RealDepth Cloud',
    description: 'Send the task to RealDepth Cloud after approval.',
  },
};

export function realDepthModelById(modelId = '') {
  return REALDEPTH_MODEL_DEFINITIONS[modelId] || null;
}

export function realDepthTaskById(taskId = '') {
  return REALDEPTH_TASK_DEFINITIONS[taskId] || null;
}

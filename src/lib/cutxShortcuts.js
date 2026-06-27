export const CUTX_SHORTCUT_STORAGE_KEY = 'cinenox.cutx.shortcuts.v1';

function makeCommand(id, label, category, binding, scope = 'cutx') {
  return { id, label, category, binding, scope };
}

export const CUTX_SHORTCUT_COMMANDS = [
  makeCommand('project.new', 'New Project', 'General', 'Mod+N'),
  makeCommand('project.open', 'Open Project', 'General', 'Mod+O'),
  makeCommand('project.save', 'Save Project', 'General', 'Mod+S'),
  makeCommand('project.saveAs', 'Save As', 'General', 'Mod+Shift+S'),
  makeCommand('edit.undo', 'Undo', 'General', 'Mod+Z'),
  makeCommand('edit.redo', 'Redo', 'General', 'Mod+Shift+Z'),
  makeCommand('edit.copy', 'Copy', 'Timeline Actions', 'Mod+C'),
  makeCommand('edit.cut', 'Cut', 'Timeline Actions', 'Mod+X'),
  makeCommand('edit.paste', 'Paste', 'Timeline Actions', 'Mod+V'),
  makeCommand('edit.selectAll', 'Select All', 'Timeline Actions', 'Mod+A'),
  makeCommand('edit.deselectAll', 'Deselect All', 'Timeline Actions', 'Mod+Shift+A'),
  makeCommand('media.search', 'Search Media', 'Media Pool', 'Mod+F'),
  makeCommand('app.preferences', 'Preferences', 'General', 'Mod+Comma'),

  makeCommand('playback.toggle', 'Play / Pause', 'Timeline Navigation', 'Space'),
  makeCommand('playback.reverse', 'Reverse Playback', 'Timeline Navigation', 'J'),
  makeCommand('playback.stop', 'Stop Playback', 'Timeline Navigation', 'K'),
  makeCommand('playback.forward', 'Forward Playback', 'Timeline Navigation', 'L'),
  makeCommand('playback.previousFrame', 'Previous Frame', 'Timeline Navigation', 'ArrowLeft'),
  makeCommand('playback.nextFrame', 'Next Frame', 'Timeline Navigation', 'ArrowRight'),
  makeCommand('playback.previousEdit', 'Previous Edit Point', 'Timeline Navigation', 'ArrowUp'),
  makeCommand('playback.nextEdit', 'Next Edit Point', 'Timeline Navigation', 'ArrowDown'),
  makeCommand('timeline.zoomToFit', 'Fit Entire Timeline', 'Timeline Navigation', 'Shift+Z'),
  makeCommand('playback.start', 'Timeline Start', 'Timeline Navigation', 'Home'),
  makeCommand('playback.end', 'Timeline End', 'Timeline Navigation', 'End'),

  makeCommand('tool.selection', 'Selection Tool', 'Editing Tools', 'A'),
  makeCommand('tool.blade', 'Blade Tool', 'Editing Tools', 'B'),
  makeCommand('tool.trim', 'Trim Tool', 'Editing Tools', 'T'),
  makeCommand('tool.hand', 'Hand Tool', 'Editing Tools', 'H'),
  makeCommand('tool.zoom', 'Zoom Tool', 'Editing Tools', 'Z'),

  makeCommand('timeline.splitAtPlayhead', 'Cut / Split at Playhead', 'Clip Editing', 'Mod+B'),
  makeCommand('timeline.delete', 'Delete Clip', 'Clip Editing', 'Delete'),
  makeCommand('timeline.rippleDelete', 'Ripple Delete', 'Clip Editing', 'Shift+Delete'),
  makeCommand('trim.start', 'Trim Start To Playhead', 'Clip Editing', 'Q'),
  makeCommand('trim.end', 'Trim End To Playhead', 'Clip Editing', 'W'),
  makeCommand('trim.extend', 'Extend Edit', 'Clip Editing', 'E'),
  makeCommand('clip.disableToggle', 'Disable / Enable Clip', 'Clip Editing', 'D'),
  makeCommand('timeline.defaultTransition', 'Add Default Transition', 'Clip Editing', 'Mod+D'),
  makeCommand('timeline.audioTransition', 'Add Audio Transition', 'Clip Editing', 'Mod+Shift+D'),

  makeCommand('insert.clip', 'Insert Clip', 'Insert & Append', 'F9'),
  makeCommand('overwrite.clip', 'Overwrite Clip', 'Insert & Append', 'F10'),
  makeCommand('replace.clip', 'Replace Clip', 'Insert & Append', 'F11'),
  makeCommand('append.clip', 'Append to End', 'Insert & Append', 'Shift+F12'),
  makeCommand('timeline.new', 'New Timeline', 'Timeline Actions', 'Mod+Alt+N'),

  makeCommand('marker.add', 'Add Marker', 'Markers', 'M'),
  makeCommand('marker.next', 'Next Marker', 'Markers', 'Shift+M'),
  makeCommand('marker.previous', 'Previous Marker', 'Markers', 'Mod+Shift+M'),

  makeCommand('timeline.zoomIn', 'Zoom In Timeline', 'Zoom', 'Mod+Plus'),
  makeCommand('timeline.zoomOut', 'Zoom Out Timeline', 'Zoom', 'Mod+Minus'),
  makeCommand('timeline.horizontalScroll', 'Horizontal Timeline Scroll', 'Zoom', 'Shift+MouseWheel', 'gesture'),
  makeCommand('audio.waveformHeight', 'Audio Waveform Height', 'Audio', 'Alt+MouseWheel', 'gesture'),

  makeCommand('audio.linkUnlink', 'Link / Unlink Audio', 'Audio', 'Mod+L'),
  makeCommand('track.solo', 'Solo Track', 'Audio', 'Shift+S'),
  makeCommand('track.mute', 'Mute Track', 'Audio', 'Shift+M'),

  makeCommand('view.mediaPool', 'Media Pool', 'Panels', 'Shift+1'),
  makeCommand('view.effectsLibrary', 'Effects Library', 'Panels', 'Shift+2'),
  makeCommand('view.inspector', 'Inspector', 'Panels', 'Shift+3'),
  makeCommand('view.audioMixer', 'Audio Mixer', 'Panels', 'Shift+4'),
  makeCommand('view.metadata', 'Metadata Panel', 'Panels', 'Shift+5'),
  makeCommand('view.export', 'Export Panel', 'Panels', 'Shift+6'),

  makeCommand('media.import', 'Import Media', 'Media Pool', 'Mod+I'),
  makeCommand('media.importFolder', 'Import Folder', 'Media Pool', 'Mod+Shift+I'),
  makeCommand('media.rename', 'Rename', 'Media Pool', 'F2', 'media'),
  makeCommand('media.remove', 'Remove From Bin', 'Media Pool', 'Delete', 'media'),
  makeCommand('media.createBin', 'Create Bin', 'Media Pool', 'Mod+Shift+B', 'media'),

  makeCommand('viewer.fullscreen', 'Full Screen Viewer', 'Viewer', 'F'),
  makeCommand('viewer.sourceFullscreen', 'Source Viewer Full Screen', 'Viewer', 'Shift+F'),
  makeCommand('viewer.zoomIn', 'Zoom In', 'Viewer', 'Mod+Plus'),
  makeCommand('viewer.zoomOut', 'Zoom Out', 'Viewer', 'Mod+Minus'),

  makeCommand('audio.normalize', 'Normalize Audio', 'Audio', 'Mod+Shift+A'),
  makeCommand('export.quick', 'Quick Export', 'Export', 'Mod+E'),
  makeCommand('export.firstCopy', 'Open First Copy Page', 'Export', 'Mod+Shift+E'),
  makeCommand('export.renderQueue', 'Render Queue', 'Export', 'F5'),

  makeCommand('page.dashboard', 'Dashboard', 'Page Navigation', 'F1'),
  makeCommand('page.footage', 'Footages', 'Page Navigation', 'F2'),
  makeCommand('page.proxy', 'Proxy', 'Page Navigation', 'F3'),
  makeCommand('page.cutx', 'CutX Editor', 'Page Navigation', 'F4'),
  makeCommand('page.color', 'CineColor', 'Page Navigation', 'F5', 'global'),
  makeCommand('page.audio', 'AroundBlast', 'Page Navigation', 'F6'),
  makeCommand('page.aiStudio', 'AI Studio', 'Page Navigation', 'F7'),
  makeCommand('page.firstCopy', 'First Copy', 'Page Navigation', 'F8'),
  makeCommand('page.realdepth', 'RealDepth AI', 'Page Navigation', 'F9'),
  makeCommand('powerup.toggle', 'PowerUp Mode', 'Page Navigation', 'F10'),
  makeCommand('realdepth.open', 'Open RealDepth AI', 'RealDepth AI', 'Mod+Shift+R'),
  makeCommand('realdepth.send', 'Send Prompt', 'RealDepth AI', 'Mod+Enter', 'ai'),
  makeCommand('realdepth.voice', 'Voice Chat', 'RealDepth AI', 'Mod+Shift+V', 'ai'),
].map((command) => ({ ...command }));

function bindingsFromEntries(entries = []) {
  return Object.fromEntries(
    CUTX_SHORTCUT_COMMANDS.map((command) => [command.id, entries[command.id] || command.binding]),
  );
}

const CUTX_DEFAULT_BINDINGS = bindingsFromEntries();

export const CUTX_SHORTCUT_PRESETS = [
  {
    id: 'cutx-default',
    name: 'CutX Default',
    description: 'CutX Studio keyboard map tuned for this editor.',
    bindings: CUTX_DEFAULT_BINDINGS,
  },
  {
    id: 'davinci-resolve',
    name: 'DaVinci Resolve',
    description: 'Resolve-inspired layout for fast trimming and timeline work.',
    bindings: {
      ...CUTX_DEFAULT_BINDINGS,
      'tool.selection': 'A',
      'tool.blade': 'B',
      'timeline.splitAtPlayhead': 'Mod+B',
      'timeline.zoomToFit': 'Shift+Z',
      'timeline.zoomIn': 'Mod+Plus',
      'timeline.zoomOut': 'Mod+Minus',
      'track.solo': 'Shift+S',
      'track.mute': 'Shift+M',
    },
  },
  {
    id: 'adobe-premiere-pro',
    name: 'Adobe Premiere Pro',
    description: 'Premiere-style selection and razor workflow.',
    bindings: {
      ...CUTX_DEFAULT_BINDINGS,
      'tool.selection': 'V',
      'tool.blade': 'C',
      'tool.trim': 'T',
      'tool.hand': 'H',
      'tool.zoom': 'Z',
      'timeline.splitAtPlayhead': 'Mod+K',
      'timeline.zoomToFit': 'Shift+Z',
      'view.mediaPool': 'Shift+1',
      'view.inspector': 'Shift+3',
    },
  },
  {
    id: 'final-cut-pro',
    name: 'Final Cut Pro',
    description: 'FCP-friendly editing layout with timeline-first controls.',
    bindings: {
      ...CUTX_DEFAULT_BINDINGS,
      'tool.selection': 'A',
      'tool.blade': 'B',
      'tool.trim': 'T',
      'tool.hand': 'H',
      'tool.zoom': 'Z',
      'timeline.splitAtPlayhead': 'Mod+B',
      'view.mediaPool': 'Shift+1',
      'view.inspector': 'Shift+3',
    },
  },
  {
    id: 'avid-media-composer',
    name: 'Avid Media Composer',
    description: 'Avid-style command set for keyboard-heavy editors.',
    bindings: {
      ...CUTX_DEFAULT_BINDINGS,
      'tool.selection': 'A',
      'tool.blade': 'B',
      'timeline.splitAtPlayhead': 'Mod+B',
      'timeline.delete': 'Delete',
      'timeline.rippleDelete': 'Shift+Delete',
      'marker.add': 'M',
      'marker.next': 'Shift+M',
      'marker.previous': 'Mod+Shift+M',
    },
  },
];

export function getCutXShortcutPreset(presetId = 'cutx-default') {
  return CUTX_SHORTCUT_PRESETS.find((preset) => preset.id === presetId) || CUTX_SHORTCUT_PRESETS[0];
}

export function createCutXShortcutProfile(presetId = 'cutx-default') {
  const preset = getCutXShortcutPreset(presetId);
  return {
    id: preset.id,
    name: preset.name,
    version: 1,
    presetId: preset.id,
    bindings: { ...CUTX_DEFAULT_BINDINGS, ...(preset.bindings || {}) },
  };
}

export function defaultCutXShortcutProfile() {
  return createCutXShortcutProfile('cutx-default');
}

export function hydrateCutXShortcutProfile(value) {
  const fallback = defaultCutXShortcutProfile();
  if (!value || typeof value !== 'object') return fallback;
  const preset = value.presetId ? getCutXShortcutPreset(value.presetId) : null;
  return {
    ...fallback,
    ...value,
    name: value.name || preset?.name || fallback.name,
    presetId: value.presetId || preset?.id || fallback.presetId,
    bindings: {
      ...fallback.bindings,
      ...(preset?.bindings || {}),
      ...(value.bindings || {}),
    },
  };
}

export function loadCutXShortcutProfile() {
  if (typeof window === 'undefined') return defaultCutXShortcutProfile();
  try {
    return hydrateCutXShortcutProfile(JSON.parse(localStorage.getItem(CUTX_SHORTCUT_STORAGE_KEY) || 'null'));
  } catch {
    return defaultCutXShortcutProfile();
  }
}

export function saveCutXShortcutProfile(profile) {
  const hydrated = hydrateCutXShortcutProfile(profile);
  if (typeof window !== 'undefined') localStorage.setItem(CUTX_SHORTCUT_STORAGE_KEY, JSON.stringify(hydrated));
  return hydrated;
}

function normalizedKey(key = '') {
  if (key === ' ') return 'Space';
  if (key === '+') return 'Plus';
  if (key === '=') return 'Plus';
  if (key === '-') return 'Minus';
  if (key === '_') return 'Minus';
  if (key === ',') return 'Comma';
  if (key === 'Esc') return 'Escape';
  if (key === 'Backspace') return 'Delete';
  if (key === 'Delete' || key === 'Enter' || key === 'Tab' || key === 'Home' || key === 'End') return key;
  if (/^Arrow/.test(key) || /^F\d{1,2}$/.test(key)) return key;
  if (key.length === 1) return key.toUpperCase();
  return key.charAt(0).toUpperCase() + key.slice(1);
}

function isMacPlatform() {
  if (typeof navigator === 'undefined') return false;
  return /Mac|iPhone|iPad/.test(`${navigator.platform || ''} ${navigator.userAgent || ''}`);
}

export function shortcutChordFromEvent(event) {
  const key = normalizedKey(event.key);
  const modifiers = [];
  if ((isMacPlatform() && event.metaKey) || (!isMacPlatform() && event.ctrlKey)) modifiers.push('Mod');
  if (event.altKey) modifiers.push('Alt');
  if (event.shiftKey && key !== 'Plus' && key !== 'Minus') modifiers.push('Shift');
  return [...modifiers, key].filter(Boolean).join('+');
}

export function resolveCutXShortcut(event, profile, scope = 'cutx') {
  const chord = shortcutChordFromEvent(event);
  const hydrated = hydrateCutXShortcutProfile(profile);
  const scopeOrder = [scope, 'cutx', 'global', 'media', 'ai', 'color', 'gesture'];
  return CUTX_SHORTCUT_COMMANDS
    .filter((command) => hydrated.bindings[command.id] === chord)
    .sort((left, right) => scopeOrder.indexOf(left.scope) - scopeOrder.indexOf(right.scope))
    .find((command) => scopeOrder.includes(command.scope)) || null;
}

export function shortcutConflicts(profile) {
  const hydrated = hydrateCutXShortcutProfile(profile);
  const grouped = new Map();
  CUTX_SHORTCUT_COMMANDS.forEach((command) => {
    const binding = hydrated.bindings[command.id];
    if (!binding) return;
    const entries = grouped.get(binding) || [];
    entries.push(command.id);
    grouped.set(binding, entries);
  });
  return new Map([...grouped.entries()].filter(([, ids]) => ids.length > 1));
}

export function displayShortcutBinding(binding = '') {
  const mac = isMacPlatform();
  if (!mac) return binding.replaceAll('Mod', 'Ctrl');
  return binding
    .replaceAll('Mod', '⌘')
    .replaceAll('Shift', '⇧')
    .replaceAll('Alt', '⌥')
    .replaceAll('+', ' ');
}

export function formatShortcutGestureLabel(binding = '') {
  return binding
    .replaceAll('MouseWheel', 'Mouse Wheel')
    .replaceAll('Mod', 'Cmd')
    .replaceAll('Shift', 'Shift')
    .replaceAll('Alt', 'Alt')
    .replaceAll('+', ' + ');
}

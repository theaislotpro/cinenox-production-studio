import assert from 'node:assert/strict';
import {
  defaultCutXShortcutProfile,
  hydrateCutXShortcutProfile,
  resolveCutXShortcut,
  shortcutChordFromEvent,
  shortcutConflicts,
} from '../src/lib/cutxShortcuts.js';

const profile = defaultCutXShortcutProfile();

assert.equal(shortcutChordFromEvent({ key: ' ', metaKey: false, ctrlKey: false, altKey: false, shiftKey: false }), 'Space');
assert.equal(shortcutChordFromEvent({ key: 's', metaKey: true, ctrlKey: false, altKey: false, shiftKey: false }), 'Mod+S');
assert.equal(shortcutChordFromEvent({ key: '+', metaKey: true, ctrlKey: false, altKey: false, shiftKey: true }), 'Mod+Plus');
assert.equal(resolveCutXShortcut({ key: ' ', metaKey: false, ctrlKey: false, altKey: false, shiftKey: false }, profile, 'cutx')?.id, 'playback.toggle');
assert.equal(resolveCutXShortcut({ key: 'Delete', metaKey: false, ctrlKey: false, altKey: false, shiftKey: false }, profile, 'media')?.id, 'media.remove');
assert.equal(resolveCutXShortcut({ key: 'Delete', metaKey: false, ctrlKey: false, altKey: false, shiftKey: false }, profile, 'cutx')?.id, 'timeline.delete');

const customized = hydrateCutXShortcutProfile({ bindings: { 'playback.toggle': 'P' } });
assert.equal(resolveCutXShortcut({ key: 'p', metaKey: false, ctrlKey: false, altKey: false, shiftKey: false }, customized, 'cutx')?.id, 'playback.toggle');
assert.ok(shortcutConflicts(profile).has('F5'), 'default scoped F5 overlap should be reported for customization');

console.log('CutX shortcut system tests passed');

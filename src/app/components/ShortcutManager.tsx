import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Download,
  Keyboard,
  Layers3,
  MousePointer2,
  Palette,
  PanelLeft,
  RotateCcw,
  Scissors,
  Search,
  Upload,
  X,
  Hand,
  MoveHorizontal,
  Sparkles,
  Type,
} from 'lucide-react';
import {
  CUTX_SHORTCUT_COMMANDS,
  CUTX_SHORTCUT_PRESETS,
  createCutXShortcutProfile,
  defaultCutXShortcutProfile,
  displayShortcutBinding,
  formatShortcutGestureLabel,
  hydrateCutXShortcutProfile,
  shortcutChordFromEvent,
  shortcutConflicts,
} from '../../lib/cutxShortcuts';

const CATEGORY_META = {
  General: { icon: Keyboard, accent: 'text-[#9db4ff]' },
  'Timeline Navigation': { icon: MousePointer2, accent: 'text-[#7dc4ff]' },
  'Editing Tools': { icon: Scissors, accent: 'text-[#9ef0b4]' },
  'Clip Editing': { icon: Layers3, accent: 'text-[#f3cc87]' },
  'Timeline Actions': { icon: Sparkles, accent: 'text-[#9ee6ff]' },
  'Insert & Append': { icon: PanelLeft, accent: 'text-[#c7a8ff]' },
  Markers: { icon: Type, accent: 'text-[#ffcf8a]' },
  Zoom: { icon: MoveHorizontal, accent: 'text-[#96d7ff]' },
  Audio: { icon: Hand, accent: 'text-[#8fe7c0]' },
  Panels: { icon: Palette, accent: 'text-[#f0a2d0]' },
  'Media Pool': { icon: Keyboard, accent: 'text-[#b2c0ff]' },
  Viewer: { icon: MousePointer2, accent: 'text-[#d2d6ff]' },
  'Page Navigation': { icon: Keyboard, accent: 'text-[#a1d2ff]' },
  'RealDepth AI': { icon: Sparkles, accent: 'text-[#a9efbf]' },
};

function groupCommandsByCategory(commands) {
  return commands.reduce((result, command) => {
    if (!result[command.category]) result[command.category] = [];
    result[command.category].push(command);
    return result;
  }, {});
}

function ShortcutPill({ binding, active = false, onClick, title = '' }) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      className={`inline-flex h-8 items-center justify-center rounded-[8px] border px-2.5 text-[10px] font-mono transition ${
        active
          ? 'border-[#4a7dff]/70 bg-[#1d2c49] text-[#d8e8ff]'
          : 'border-[#2b323c] bg-[#13161b] text-[#c8ced8] hover:border-[#3b4654] hover:bg-[#181c22]'
      }`}
    >
      {binding}
    </button>
  );
}

function CommandRow({ command, active, conflict, binding, onSelect }) {
  const meta = CATEGORY_META[command.category] || CATEGORY_META.General;
  const Icon = meta.icon;
  return (
    <button
      type="button"
      onClick={() => onSelect(command.id)}
      className={`grid w-full grid-cols-[minmax(0,1fr)_150px_88px] items-center gap-3 border-b border-[#21262e] px-4 py-3 text-left transition ${
        active ? 'bg-[#162238]' : 'bg-transparent hover:bg-[#12161c]'
      } ${conflict ? 'shadow-[inset_2px_0_0_0_rgba(255,117,117,0.8)]' : ''}`}
    >
      <div className="flex min-w-0 items-center gap-3">
        <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border ${active ? 'border-[#4f82ff]/70 bg-[#1b2845]' : 'border-[#242a32] bg-[#14181d]'}`}>
          <Icon size={16} className={meta.accent} />
        </div>
        <div className="min-w-0">
          <div className="truncate text-[13px] font-medium text-[#edf2f8]">{command.label}</div>
          <div className="mt-1 truncate text-[10px] uppercase tracking-[0.16em] text-[#7f8996]">{command.category}</div>
        </div>
      </div>
      <div className="min-w-0 text-right">
        <div className="truncate text-[10px] text-[#b7c0cc]">{command.scope || 'cutx'}</div>
        <div className="mt-1 truncate text-[11px] text-[#7c8795]">{formatShortcutGestureLabel(binding || '')}</div>
      </div>
      <div className="flex justify-end">
        <div className={`inline-flex h-8 items-center rounded-[8px] px-3 text-[11px] font-mono ${conflict ? 'bg-[#402a2a] text-[#ffb1b1]' : 'bg-[#151a20] text-[#e8edf3]'}`}>
          {displayShortcutBinding(binding || 'Unassigned')}
        </div>
      </div>
    </button>
  );
}

export function ShortcutManager({ profile, onChange, onClose }) {
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedCommandId, setSelectedCommandId] = useState('');
  const [capturingId, setCapturingId] = useState('');
  const importRef = useRef<HTMLInputElement | null>(null);
  const captureButtonRef = useRef<HTMLButtonElement | null>(null);
  const hydrated = useMemo(() => hydrateCutXShortcutProfile(profile), [profile]);
  const conflicts = useMemo(() => shortcutConflicts(hydrated), [hydrated]);
  const conflictingIds = useMemo(() => new Set([...conflicts.values()].flat()), [conflicts]);

  const categories = useMemo(() => {
    const unique = [...new Set(CUTX_SHORTCUT_COMMANDS.map((command) => command.category))];
    return ['All', ...unique];
  }, []);

  const visibleCommands = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return CUTX_SHORTCUT_COMMANDS.filter((command) => {
      if (selectedCategory !== 'All' && command.category !== selectedCategory) return false;
      if (!needle) return true;
      const binding = hydrated.bindings[command.id] || '';
      return `${command.label} ${command.category} ${command.scope || ''} ${binding}`.toLowerCase().includes(needle);
    });
  }, [hydrated.bindings, query, selectedCategory]);

  const selectedCommand = useMemo(() => {
    return CUTX_SHORTCUT_COMMANDS.find((command) => command.id === selectedCommandId) || visibleCommands[0] || null;
  }, [selectedCommandId, visibleCommands]);

  useEffect(() => {
    if (!selectedCommandId && visibleCommands[0]) {
      setSelectedCommandId(visibleCommands[0].id);
      return;
    }
    if (selectedCommandId && !CUTX_SHORTCUT_COMMANDS.some((command) => command.id === selectedCommandId)) {
      setSelectedCommandId(visibleCommands[0]?.id || '');
    }
  }, [selectedCommandId, visibleCommands]);

  useEffect(() => {
    if (!capturingId || !captureButtonRef.current) return;
    captureButtonRef.current.focus();
  }, [capturingId]);

  const updateProfile = (nextProfile) => {
    onChange?.(nextProfile);
  };

  const updateBinding = (commandId, binding) => {
    const nextProfile = hydrateCutXShortcutProfile({
      ...hydrated,
      bindings: { ...hydrated.bindings, [commandId]: binding },
    });
    updateProfile(nextProfile);
  };

  const clearBinding = (commandId) => updateBinding(commandId, '');

  const applyPreset = (presetId) => {
    updateProfile(createCutXShortcutProfile(presetId));
    setSelectedCategory('All');
    setSelectedCommandId('');
  };

  const exportProfile = () => {
    const blob = new Blob([JSON.stringify(hydrated, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${hydrated.name || 'CutX-Shortcuts'}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const importProfile = async (file) => {
    if (!file) return;
    try {
      const imported = JSON.parse(await file.text());
      updateProfile(hydrateCutXShortcutProfile(imported));
      setSelectedCategory('All');
      setSelectedCommandId('');
    } catch {
      window.alert('Shortcut profile could not be imported.');
    }
  };

  const currentBinding = hydrated.bindings[selectedCommand?.id || ''] || '';
  const selectedConflicts = selectedCommand ? (conflicts.get(currentBinding) || []).filter((id) => id !== selectedCommand.id) : [];

  return (
    <div className="fixed inset-0 z-[170] bg-[rgba(7,9,12,0.82)] backdrop-blur-[18px]" data-rd-interactive="true">
      <div className="mx-auto flex h-[calc(100vh-24px)] w-[calc(100vw-24px)] max-w-[1580px] flex-col overflow-hidden rounded-[18px] border border-[#242a33] bg-[linear-gradient(180deg,#11151b_0%,#0d1015_100%)] text-[#e8ebf0] shadow-[0_28px_100px_rgba(0,0,0,0.65)]">
        <div className="flex h-16 shrink-0 items-center gap-4 border-b border-[#20262f] bg-[linear-gradient(180deg,#161b22_0%,#11151a_100%)] px-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-[12px] border border-[#2d3642] bg-[#11161d]">
              <Keyboard size={18} className="text-[#97d7ff]" />
            </div>
            <div>
              <div className="text-[17px] font-semibold tracking-[0.02em] text-[#f1f4f9]">Keyboard Shortcuts</div>
              <div className="mt-1 text-[11px] text-[#8f98a5]">{hydrated.name} · {CUTX_SHORTCUT_PRESETS.find((preset) => preset.id === hydrated.presetId)?.description || 'Professional editor shortcuts'}</div>
            </div>
          </div>

          <div className="ml-auto flex items-center gap-2">
            <div className="flex h-10 min-w-[340px] items-center gap-2 rounded-[12px] border border-[#27303a] bg-[#0f1318] px-3">
              <Search size={15} className="text-[#8390a0]" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search commands, categories, or shortcuts"
                className="min-w-0 flex-1 bg-transparent text-[12px] text-[#e7edf6] outline-none placeholder:text-[#6f7a86]"
              />
            </div>
            <button
              type="button"
              onClick={() => updateProfile(defaultCutXShortcutProfile())}
              className="inline-flex h-10 items-center gap-2 rounded-[12px] border border-[#2c3440] bg-[#11161d] px-4 text-[12px] text-[#d9e0ea] transition hover:bg-[#171d25]"
              title="Reset all shortcuts to the default CutX profile"
            >
              <RotateCcw size={14} />
              Reset to Default
            </button>
            <button
              type="button"
              onClick={() => importRef.current?.click()}
              className="inline-flex h-10 items-center gap-2 rounded-[12px] border border-[#2c3440] bg-[#11161d] px-4 text-[12px] text-[#d9e0ea] transition hover:bg-[#171d25]"
              title="Import shortcut preset or profile"
            >
              <Upload size={14} />
              Import Preset
            </button>
            <button
              type="button"
              onClick={exportProfile}
              className="inline-flex h-10 items-center gap-2 rounded-[12px] border border-[#2c3440] bg-[#11161d] px-4 text-[12px] text-[#d9e0ea] transition hover:bg-[#171d25]"
              title="Export shortcut preset"
            >
              <Download size={14} />
              Export Preset
            </button>
            <button
              type="button"
              onClick={onClose}
              className="ml-1 flex h-10 w-10 items-center justify-center rounded-[12px] border border-[#2c3440] bg-[#11161d] text-[#b3bcc7] transition hover:bg-[#171d25] hover:text-white"
              title="Close"
            >
              <X size={16} />
            </button>
            <input ref={importRef} type="file" accept="application/json,.json" className="hidden" onChange={(event) => importProfile(event.target.files?.[0])} />
          </div>
        </div>

        <div className="grid min-h-0 flex-1 grid-cols-[260px_minmax(0,1fr)_390px]">
          <aside className="flex min-h-0 flex-col border-r border-[#1f252f] bg-[#0f1318]">
            <div className="border-b border-[#1f252f] px-4 py-4">
              <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#748090]">Categories</div>
              <div className="mt-3 space-y-1.5">
                {categories.map((category) => {
                  const count = category === 'All' ? visibleCommands.length : visibleCommands.filter((command) => command.category === category).length;
                  const meta = CATEGORY_META[category] || CATEGORY_META.General;
                  const Icon = meta.icon;
                  const active = selectedCategory === category;
                  return (
                    <button
                      key={category}
                      type="button"
                      onClick={() => setSelectedCategory(category)}
                      className={`flex h-11 w-full items-center justify-between rounded-[12px] border px-3 text-left transition ${
                        active
                          ? 'border-[#4f82ff]/60 bg-[#17233a] text-[#edf4ff]'
                          : 'border-[#242c36] bg-[#12161c] text-[#dbe2ec] hover:border-[#2f3844] hover:bg-[#161b22]'
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <Icon size={14} className={meta.accent} />
                        <span className="truncate text-[12px]">{category}</span>
                      </span>
                      <span className="text-[10px] text-[#8792a1]">{count}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
              <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#748090]">Presets</div>
              <div className="mt-3 space-y-2">
                {CUTX_SHORTCUT_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyPreset(preset.id)}
                    className={`w-full rounded-[12px] border px-3 py-3 text-left transition ${
                      hydrated.presetId === preset.id
                        ? 'border-[#4f82ff]/60 bg-[#17233a]'
                        : 'border-[#242c36] bg-[#12161c] hover:border-[#2f3844] hover:bg-[#161b22]'
                    }`}
                  >
                    <div className="text-[12px] font-medium text-[#edf3fb]">{preset.name}</div>
                    <div className="mt-1 text-[10px] leading-5 text-[#8892a1]">{preset.description}</div>
                  </button>
                ))}
              </div>
            </div>
          </aside>

          <main className="min-h-0 overflow-hidden bg-[#11151a]">
            <div className="flex h-14 items-center justify-between border-b border-[#20262f] px-5">
              <div>
                <div className="text-[10px] uppercase tracking-[0.22em] text-[#7f8897]">Command List</div>
                <div className="mt-1 text-[12px] text-[#aeb7c4]">
                  {selectedCategory === 'All' ? 'All categories' : selectedCategory} · {visibleCommands.length} command{visibleCommands.length === 1 ? '' : 's'}
                </div>
              </div>
              <div className="flex items-center gap-2 text-[11px] text-[#8b96a5]">
                {conflicts.size ? (
                  <span className="inline-flex items-center gap-2 rounded-full border border-[#5a3b3b] bg-[#2a1c1c] px-3 py-1 text-[#ffbbbb]">
                    <AlertTriangle size={12} />
                    {conflicts.size} conflict{conflicts.size === 1 ? '' : 's'} detected
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-2 rounded-full border border-[#24303a] bg-[#121820] px-3 py-1 text-[#b4c2d3]">
                    <Keyboard size={12} />
                    No conflicts
                  </span>
                )}
              </div>
            </div>

            <div className="custom-scrollbar h-[calc(100%-3.5rem)] overflow-y-auto">
              {selectedCategory === 'All' ? (
                Object.entries(groupCommandsByCategory(visibleCommands)).map(([category, commands]) => (
                  <section key={category} className="border-b border-[#1d232c] last:border-b-0">
                    <div className="sticky top-0 z-[1] flex h-11 items-center border-b border-[#1f2630] bg-[#11151a]/95 px-5 backdrop-blur">
                      <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#7c8794]">{category}</div>
                    </div>
                    {commands.map((command) => {
                      const binding = hydrated.bindings[command.id] || '';
                      const active = command.id === selectedCommand?.id;
                      const conflict = conflictingIds.has(command.id);
                      return (
                        <CommandRow
                          key={command.id}
                          command={command}
                          active={active}
                          conflict={conflict}
                          binding={binding}
                          onSelect={setSelectedCommandId}
                        />
                      );
                    })}
                  </section>
                ))
              ) : (
                <section>
                  {visibleCommands.map((command) => {
                    const binding = hydrated.bindings[command.id] || '';
                    const active = command.id === selectedCommand?.id;
                    const conflict = conflictingIds.has(command.id);
                    return (
                      <CommandRow
                        key={command.id}
                        command={command}
                        active={active}
                        conflict={conflict}
                        binding={binding}
                        onSelect={setSelectedCommandId}
                      />
                    );
                  })}
                </section>
              )}
            </div>
          </main>

          <aside className="flex min-h-0 flex-col border-l border-[#1f252f] bg-[#0f1318]">
            <div className="border-b border-[#1f252f] px-5 py-4">
              <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#748090]">Assigned Key Editor</div>
              <div className="mt-2 text-[18px] font-semibold text-[#f1f4f9]">{selectedCommand?.label || 'No command selected'}</div>
              <div className="mt-1 text-[11px] text-[#8d97a5]">{selectedCommand?.category || '—'} · {selectedCommand?.scope || 'cutx'}</div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">
              {selectedCommand ? (
                <div className="space-y-5">
                  <div className="rounded-[16px] border border-[#232b35] bg-[#11161c] p-4">
                    <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#7f8897]">Shortcut</div>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <button
                        ref={captureButtonRef}
                        type="button"
                        onClick={() => setCapturingId(selectedCommand.id)}
                        onKeyDown={(event) => {
                          if (capturingId !== selectedCommand.id) return;
                          event.preventDefault();
                          event.stopPropagation();
                          if (event.key === 'Escape') {
                            setCapturingId('');
                            return;
                          }
                          if (event.key === 'Backspace') {
                            clearBinding(selectedCommand.id);
                            setCapturingId('');
                            return;
                          }
                          if (event.repeat) return;
                          const chord = shortcutChordFromEvent(event);
                          if (!chord) return;
                          updateBinding(selectedCommand.id, chord);
                          setCapturingId('');
                        }}
                        className={`min-h-12 min-w-[220px] rounded-[12px] border px-4 text-left text-[12px] font-mono transition ${
                          capturingId === selectedCommand.id
                            ? 'border-[#4f82ff]/80 bg-[#152645] text-[#d9e8ff]'
                            : 'border-[#24303a] bg-[#0e1318] text-[#ecf2f9] hover:border-[#35506d]'
                        }`}
                      >
                        {capturingId === selectedCommand.id ? 'Press a new shortcut…' : displayShortcutBinding(currentBinding || 'Unassigned')}
                      </button>
                      <button
                        type="button"
                        onClick={() => clearBinding(selectedCommand.id)}
                        className="inline-flex h-11 items-center gap-2 rounded-[12px] border border-[#28303b] bg-[#11161c] px-3 text-[12px] text-[#d8dde6] transition hover:bg-[#171d24]"
                      >
                        <RotateCcw size={13} />
                        Clear
                      </button>
                      <button
                        type="button"
                        onClick={() => setCapturingId(selectedCommand.id)}
                        className="inline-flex h-11 items-center gap-2 rounded-[12px] border border-[#2b4b7c] bg-[#172338] px-3 text-[12px] text-[#dbe9ff] transition hover:bg-[#1b2b46]"
                      >
                        <Keyboard size={13} />
                        Reassign
                      </button>
                    </div>
                    <div className="mt-3 text-[10px] leading-5 text-[#7f8897]">
                      Press <span className="text-[#d9e1ea]">Backspace</span> to clear while capturing, or <span className="text-[#d9e1ea]">Esc</span> to cancel.
                    </div>
                  </div>

                  <div className="rounded-[16px] border border-[#232b35] bg-[#11161c] p-4">
                    <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#7f8897]">Details</div>
                    <div className="mt-3 grid grid-cols-2 gap-3 text-[11px]">
                      <div className="rounded-[12px] border border-[#222a33] bg-[#0e1318] px-3 py-3">
                        <div className="text-[#7f8897]">Category</div>
                        <div className="mt-1 text-[#e8edf3]">{selectedCommand.category}</div>
                      </div>
                      <div className="rounded-[12px] border border-[#222a33] bg-[#0e1318] px-3 py-3">
                        <div className="text-[#7f8897]">Scope</div>
                        <div className="mt-1 text-[#e8edf3]">{selectedCommand.scope || 'cutx'}</div>
                      </div>
                      <div className="rounded-[12px] border border-[#222a33] bg-[#0e1318] px-3 py-3">
                        <div className="text-[#7f8897]">Current Binding</div>
                        <div className="mt-1 font-mono text-[#e8edf3]">{displayShortcutBinding(currentBinding || 'Unassigned')}</div>
                      </div>
                      <div className="rounded-[12px] border border-[#222a33] bg-[#0e1318] px-3 py-3">
                        <div className="text-[#7f8897]">Preset</div>
                        <div className="mt-1 text-[#e8edf3]">{CUTX_SHORTCUT_PRESETS.find((preset) => preset.id === hydrated.presetId)?.name || hydrated.name}</div>
                      </div>
                    </div>
                  </div>

                  <div className={`rounded-[16px] border p-4 ${selectedConflicts.length ? 'border-[#684343] bg-[#251818]' : 'border-[#232b35] bg-[#11161c]'}`}>
                    <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.22em] text-[#7f8897]">
                      <AlertTriangle size={12} className={selectedConflicts.length ? 'text-[#ffafaf]' : 'text-[#7f8897]'} />
                      Conflict Detection
                    </div>
                    <div className="mt-3 text-[12px] leading-6 text-[#dbe2ec]">
                      {selectedConflicts.length ? (
                        <>
                          <div className="text-[#ffb4b4]">
                            {displayShortcutBinding(currentBinding)} is also assigned to:
                          </div>
                          <ul className="mt-2 list-disc space-y-1 pl-5 text-[#f2d2d2]">
                            {selectedConflicts.map((id) => {
                              const command = CUTX_SHORTCUT_COMMANDS.find((item) => item.id === id);
                              return <li key={id}>{command?.label || id}</li>;
                            })}
                          </ul>
                        </>
                      ) : (
                        <div className="text-[#9fb0c1]">No conflict for this shortcut.</div>
                      )}
                    </div>
                  </div>

                  <div className="rounded-[16px] border border-[#232b35] bg-[#11161c] p-4">
                    <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#7f8897]">Preset Actions</div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {CUTX_SHORTCUT_PRESETS.map((preset) => (
                        <ShortcutPill
                          key={preset.id}
                          binding={preset.name}
                          active={preset.id === hydrated.presetId}
                          onClick={() => applyPreset(preset.id)}
                          title={preset.description}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-[16px] border border-dashed border-[#2b313a] bg-[#101419] p-5 text-[12px] leading-6 text-[#93a0ae]">
                  Select a command in the center list to edit its shortcut, inspect conflicts, or reassign a new binding.
                </div>
              )}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}

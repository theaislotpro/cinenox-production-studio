import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Music, Video } from 'lucide-react';

function ToggleDot({ active = true }) {
  return (
    <div
      className={`relative h-[14px] w-[24px] rounded-full border ${active ? 'border-[#d4d7da] bg-[#15181a]' : 'border-[#4c5557] bg-[#121616]'}`}
    >
      <div
        className={`absolute top-[1px] h-[10px] w-[10px] rounded-full transition-all ${active ? 'left-[12px] bg-[#d4d7da]' : 'left-[1px] bg-[#8a9494]'}`}
      />
    </div>
  );
}

function InspectorSection({ title, active = true, children }) {
  return (
    <div className="border-b border-[#2a3234]">
      <div className="flex items-center justify-between px-2 py-1.5 bg-[#1a1e20] text-[#e4ebea]">
        <div className="flex items-center gap-2">
          <ToggleDot active={active} />
          <span className="text-[11px] font-medium">{title}</span>
        </div>
        <div className="h-3 w-3 rounded-[2px] border border-[#60686a] rotate-45 opacity-75" />
      </div>
      <div className="px-2 py-2 bg-[#171b1d]">{children}</div>
    </div>
  );
}

function FieldRow({ label, children }) {
  return (
    <div className="grid grid-cols-[46px_1fr] items-center gap-2 mb-2">
      <span className="text-[10px] text-[#9aa6a7]">{label}</span>
      {children}
    </div>
  );
}

function ValueInput({ value, className = '' }) {
  return (
    <input
      type="text"
      value={value}
      readOnly
      className={`h-6 w-full bg-[#101415] border border-[#262d2f] rounded-[3px] text-[#e4ebea] text-[10px] text-right px-2 outline-none font-mono ${className}`}
    />
  );
}

function SliderField({ label, value = 0, min = 0, max = 1, step = 0.01, suffix = '', onChange }) {
  const numericValue = Number(value) || 0;
  return (
    <FieldRow label={label}>
      <div className="flex items-center gap-2">
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={numericValue}
          onChange={(event) => onChange?.(Number(event.target.value))}
          className="flex-1 accent-[#d4d7da]"
        />
        <ValueInput value={`${numericValue}${suffix}`} className="w-[62px]" />
      </div>
    </FieldRow>
  );
}

export function InspectorPanel({
  selectedMedia,
  selectedClip = null,
  selectedVideoClip = null,
  selectedAudioClip = null,
  selectedTrack = null,
  timeline = null,
  audioMix = null,
  audioState = null,
  collapsed = false,
  onToggleCollapsed,
  onAudioAction,
  onVideoAction,
  cleanMode = false,
}) {
  const [activeTab, setActiveTab] = useState('Clip');
  const activeVideoClip = selectedVideoClip || (selectedClip?.type !== 'audio' ? selectedClip : null);
  const activeAudioClip = selectedAudioClip || (selectedClip?.type === 'audio' ? selectedClip : null);
  const activeClip = activeAudioClip || activeVideoClip || selectedClip || null;
  const selectedClipVolume = Number(activeAudioClip?.audio?.volume ?? 1);
  const selectedClipPan = Number(activeAudioClip?.audio?.pan ?? 0);
  const fadeInFrames = Number(activeAudioClip?.audio?.fades?.inFrames ?? 0);
  const fadeOutFrames = Number(activeAudioClip?.audio?.fades?.outFrames ?? 0);
  const videoAppearance = activeVideoClip?.appearance || {};
  const videoTransform = videoAppearance.transform || activeVideoClip?.transform || {};
  const videoCrop = videoAppearance.crop || activeVideoClip?.crop || {};
  const clipOpacity = Math.round(Math.max(0, Math.min(1, Number(videoAppearance.opacity ?? activeVideoClip?.opacity ?? 1))) * 100);
  const clipSpeed = Math.round(Math.max(0.05, Number(activeClip?.speed || 1)) * 100);
  const clipTitle = activeClip?.name || selectedMedia?.name || 'No Clip Selected';
  const clipTypeLabel = activeClip?.type === 'audio' ? 'Audio Clip' : activeClip ? 'Video Clip' : 'No Selection';
  const tabs = [
    { id: 'Clip', icon: Video },
    { id: 'Audio', icon: Music },
  ];

  const updateVideoAppearance = (updates = {}) => {
    if (!activeVideoClip?.id) return;
    onVideoAction?.('setAppearance', { clipId: activeVideoClip.id, updates });
  };

  return (
    <div className="cutx-panel w-full h-full bg-[#111315] border-l border-[#202728] flex flex-col shrink-0 text-[11px] select-none transition-all duration-200">
      <div className="h-9 flex border-b border-[rgba(30,49,71,0.92)] bg-[linear-gradient(180deg,rgba(18,29,42,0.98)_0%,rgba(11,18,28,0.98)_100%)]">
        {collapsed ? (
          <button
            onClick={onToggleCollapsed}
            className="w-full flex items-center justify-center text-[#8a9494] hover:text-[#e4ebea]"
            title="Open Inspector"
          >
            <ChevronLeft size={14} />
          </button>
        ) : (
          <>
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex-1 flex justify-center items-center gap-1 transition-colors relative ${
                  activeTab === tab.id
                    ? 'bg-[#111824] text-[#edf4ff]'
                    : 'text-[#89a0bc] hover:text-[#d7e5f7] border-t-2 border-t-transparent'
                }`}
              >
                <span className="font-medium text-[10px]">{tab.id}</span>
                {activeTab === tab.id && <span className="absolute top-0 left-0 right-0 h-[2px] bg-[#79d6ff]" />}
              </button>
            ))}
            <button
              onClick={onToggleCollapsed}
              className="w-8 border-l border-[#202728] text-[#8a9494] hover:text-[#e4ebea]"
              title="Minimize Inspector"
            >
              <ChevronRight size={12} className="mx-auto" />
            </button>
          </>
        )}
      </div>

      <div className="flex-1 overflow-y-auto overflow-x-hidden custom-scrollbar">
        {cleanMode ? (
          <div className="p-4">
            <div className="rounded-[6px] border border-[#273339] bg-[#121618] px-3 py-3">
              <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#86f0d1]">Clean Mode</div>
              <div className="mt-2 text-[11px] leading-6 text-[#a8b3ba]">
                FX, transform, audio controls, and transitions are temporarily disabled for the bottleneck test.
              </div>
            </div>
          </div>
        ) : (
        <>
        {collapsed ? (
          <div className="h-full flex flex-col items-center gap-2 py-2 bg-[#0f1112]">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`w-8 h-8 rounded-lg border flex items-center justify-center ${
                  activeTab === tab.id ? 'bg-[#1a1e20] border-[#2c3133] text-[#e4ebea]' : 'bg-[#101214] border-[#262d2f] text-[#8a9494]'
                }`}
                title={tab.id}
              >
                <span className="text-[10px] font-medium">{tab.id[0]}</span>
              </button>
            ))}
          </div>
        ) : (
          <>
            <div className="px-2 py-2 border-b border-[#202728] bg-[#101214]">
              <div className="text-[11px] font-semibold text-[#e4ebea] truncate leading-tight">{clipTitle}</div>
              <div className="mt-1 flex items-center justify-between text-[9px] text-[#8a9494]">
                <span>{clipTypeLabel}</span>
                <span>{activeClip ? 'Clean' : 'Idle'}</span>
              </div>
            </div>

            {!activeClip ? (
              <div className="p-4 text-[#8a9494] text-[11px] leading-6">
                Select a clip to edit transform, crop, opacity, speed, and audio controls.
              </div>
            ) : null}

            {activeTab === 'Clip' && (
              <div className="flex flex-col">
                {activeVideoClip ? (
                  <>
                    <InspectorSection title="Transform" active={true}>
                      <div className="space-y-2">
                        <SliderField
                          label="Pos X"
                          value={Number(videoTransform.positionX ?? 0).toFixed(2)}
                          min={-1}
                          max={1}
                          step={0.01}
                          onChange={(value) => updateVideoAppearance({ transform: { ...videoTransform, positionX: value } })}
                        />
                        <SliderField
                          label="Pos Y"
                          value={Number(videoTransform.positionY ?? 0).toFixed(2)}
                          min={-1}
                          max={1}
                          step={0.01}
                          onChange={(value) => updateVideoAppearance({ transform: { ...videoTransform, positionY: value } })}
                        />
                        <SliderField
                          label="Scale X"
                          value={Number(videoTransform.scaleX ?? 1).toFixed(2)}
                          min={0.2}
                          max={3}
                          step={0.01}
                          suffix="x"
                          onChange={(value) => updateVideoAppearance({ transform: { ...videoTransform, scaleX: value } })}
                        />
                        <SliderField
                          label="Scale Y"
                          value={Number(videoTransform.scaleY ?? 1).toFixed(2)}
                          min={0.2}
                          max={3}
                          step={0.01}
                          suffix="x"
                          onChange={(value) => updateVideoAppearance({ transform: { ...videoTransform, scaleY: value } })}
                        />
                        <SliderField
                          label="Rotate"
                          value={Number(videoTransform.rotate ?? 0).toFixed(0)}
                          min={-180}
                          max={180}
                          step={1}
                          suffix="°"
                          onChange={(value) => updateVideoAppearance({ transform: { ...videoTransform, rotate: value } })}
                        />
                      </div>
                    </InspectorSection>

                    <InspectorSection title="Crop" active={true}>
                      <div className="space-y-2">
                        <SliderField label="Left" value={Number(videoCrop.left ?? 0).toFixed(3)} min={0} max={0.45} step={0.005} onChange={(value) => updateVideoAppearance({ crop: { ...videoCrop, left: value } })} />
                        <SliderField label="Right" value={Number(videoCrop.right ?? 0).toFixed(3)} min={0} max={0.45} step={0.005} onChange={(value) => updateVideoAppearance({ crop: { ...videoCrop, right: value } })} />
                        <SliderField label="Top" value={Number(videoCrop.top ?? 0).toFixed(3)} min={0} max={0.45} step={0.005} onChange={(value) => updateVideoAppearance({ crop: { ...videoCrop, top: value } })} />
                        <SliderField label="Bottom" value={Number(videoCrop.bottom ?? 0).toFixed(3)} min={0} max={0.45} step={0.005} onChange={(value) => updateVideoAppearance({ crop: { ...videoCrop, bottom: value } })} />
                      </div>
                    </InspectorSection>

                    <InspectorSection title="Opacity" active={true}>
                      <SliderField
                        label="Mix"
                        value={clipOpacity.toFixed(0)}
                        min={0}
                        max={100}
                        step={1}
                        suffix="%"
                        onChange={(value) => updateVideoAppearance({ opacity: Math.max(0, Math.min(1, value / 100)) })}
                      />
                    </InspectorSection>

                    <InspectorSection title="Speed" active={true}>
                      <SliderField
                        label="Rate"
                        value={clipSpeed.toFixed(0)}
                        min={5}
                        max={300}
                        step={1}
                        suffix="%"
                        onChange={(value) => onVideoAction?.('setSpeed', { clipId: activeClip.id, speedPercent: value })}
                      />
                    </InspectorSection>
                  </>
                ) : (
                  <div className="p-4 text-[#8a9494] text-[11px] leading-6">
                    Select a video clip to adjust transform, crop, opacity, and speed.
                  </div>
                )}
              </div>
            )}

            {activeTab === 'Audio' && (
              <div className="flex flex-col">
                {activeAudioClip ? (
                  <>
                    <InspectorSection title="Audio Controls" active={true}>
                      <div className="space-y-2">
                        <SliderField
                          label="Vol"
                          value={selectedClipVolume.toFixed(2)}
                          min={0}
                          max={2}
                          step={0.01}
                          onChange={(value) => onAudioAction?.('clipMix', { clipId: activeAudioClip.id, updates: { volume: value, pan: selectedClipPan, fades: { inFrames: fadeInFrames, outFrames: fadeOutFrames } } })}
                        />
                        <SliderField
                          label="Pan"
                          value={selectedClipPan.toFixed(0)}
                          min={-100}
                          max={100}
                          step={1}
                          onChange={(value) => onAudioAction?.('clipMix', { clipId: activeAudioClip.id, updates: { volume: selectedClipVolume, pan: value, fades: { inFrames: fadeInFrames, outFrames: fadeOutFrames } } })}
                        />
                        <SliderField
                          label="Fade In"
                          value={fadeInFrames}
                          min={0}
                          max={120}
                          step={1}
                          suffix="f"
                          onChange={(value) => onAudioAction?.('clipMix', { clipId: activeAudioClip.id, updates: { volume: selectedClipVolume, pan: selectedClipPan, fades: { inFrames: value, outFrames: fadeOutFrames } } })}
                        />
                        <SliderField
                          label="Fade Out"
                          value={fadeOutFrames}
                          min={0}
                          max={120}
                          step={1}
                          suffix="f"
                          onChange={(value) => onAudioAction?.('clipMix', { clipId: activeAudioClip.id, updates: { volume: selectedClipVolume, pan: selectedClipPan, fades: { inFrames: fadeInFrames, outFrames: value } } })}
                        />
                        <div className="grid grid-cols-2 gap-1">
                          <button
                            type="button"
                            onClick={() => onAudioAction?.('sync', { clipId: activeAudioClip.id })}
                            className="h-6 rounded-[3px] border border-[#2a3234] bg-[#171a1c] text-[#d4d7da] text-[10px]"
                          >
                            Sync To Picture
                          </button>
                          <button
                            type="button"
                            onClick={() => onAudioAction?.('crossfade', { clipId: activeAudioClip.id, durationFrames: Math.max(8, fadeOutFrames || fadeInFrames || 12) })}
                            className="h-6 rounded-[3px] border border-[#2a3234] bg-[#171a1c] text-[#d4d7da] text-[10px]"
                          >
                            Apply Crossfade
                          </button>
                        </div>
                      </div>
                    </InspectorSection>
                  </>
                ) : (
                  <div className="p-4 text-[#8a9494] text-[11px] leading-6">
                    Select an audio clip to adjust volume, pan, fades, and sync controls.
                  </div>
                )}
              </div>
            )}
          </>
        )}
        </>
        )}
      </div>
    </div>
  );
}

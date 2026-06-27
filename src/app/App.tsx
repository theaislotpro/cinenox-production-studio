import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MediaPanel } from './components/MediaPanel';
import { PreviewPanel } from './components/PreviewPanel';
import { ViewerFoundation } from './components/ViewerFoundation';
import { InspectorPanel } from './components/InspectorPanel';
import { TimelinePanel } from './components/TimelinePanel';
import { DeliveryWorkspace } from './components/DeliveryWorkspace';
import { CloudAccessPanel } from './components/CloudAccessPanel';
import { RealDepthAssistantPanel } from './components/RealDepthAssistantPanel';
import { ProjectManager } from './components/ProjectManager';
import { ShortcutManager } from './components/ShortcutManager';
import { RCreateXAIWorkspace } from './components/RCreateXAIWorkspace';
import {
  Film,
  Clapperboard,
  Columns3,
  MonitorPlay,
  ScanSearch,
  Edit3,
  Wand2,
  Palette,
  Sparkles,
  Copy,
  X,
  Folder,
  FolderOpen,
  Search,
  Globe2,
  ChevronLeft,
  ChevronRight,
  MoreVertical,
  LayoutGrid,
  List,
  ChevronDown,
  Settings2,
  Power,
  Plus,
  HardDrive,
  RefreshCw,
  Star,
  ExternalLink,
  AlertTriangle,
  Database,
  History,
  Info,
  SlidersHorizontal,
  Music2,
  Eye,
  Layers3,
  FileText,
  Image as ImageIcon,
  ZoomIn,
  ZoomOut,
  Download,
  Maximize2,
  Minimize2,
  ShieldCheck,
  Gift,
  Grid3X3,
  UserRound,
  Mic,
  Home,
  Wrench,
  Cloud,
  Bot,
} from 'lucide-react';
import cinenoxAppLogo from '../assets/cinenox-production-studio-pro-26.png';
import dowanAiLogo from '../assets/dowan-ai.png';
import {
  createDemoProxySources,
  createProxyPlan,
  planProgress,
  proxyCodecs,
  proxyLuts,
  proxyResolutions,
  proxyVideoExtensions,
} from '../lib/aiProxyEngine';
import {
  createBatchRenderJobDescriptors,
  createRenderJobDescriptor,
  evaluateTimelineAudio,
  evaluateTimelineTransition,
  EXPORT_CODEC_OPTIONS_BY_FORMAT,
  EXPORT_CODECS,
  EXPORT_FORMATS,
  normalizeExportFormat,
  timelineById,
} from '../lib/cutxEngine';
import {
  REALDEPTH_ROUTE_DEFINITIONS,
  realDepthModelById,
  realDepthTaskById,
} from '../lib/realDepthConfig';
import { TIMELINE_TRANSITION_ORDER } from '../lib/transitionEffects';
import { useCutXEngine } from '../lib/useCutXEngine';
import {
  loadCutXShortcutProfile,
  resolveCutXShortcut,
  saveCutXShortcutProfile,
} from '../lib/cutxShortcuts';
import {
  classifyMediaKind as classifySharedMediaKind,
  isAudioPath as isSupportedAudioPath,
  isImagePath as isSupportedImagePath,
  isVideoPath as isSupportedVideoPath,
} from '../lib/mediaFormatSupport';

function isKeyboardEditableTarget(target) {
  if (!(target instanceof HTMLElement)) return false;
  if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) return true;
  return Boolean(target.closest('[data-cnx-text-input="true"], [data-rd-interactive="true"]'));
}

const CUTX_GLOBAL_SHORTCUTS_ENABLED = true;
const VIEWER_CHROME_BUTTON_STYLE = {
  appearance: 'none',
  WebkitAppearance: 'none',
  background: 'transparent',
  border: '0',
  borderRadius: '0',
  boxShadow: 'none',
  outline: 'none',
};
const FOOTAGE_COLOR_PRESETS = ['#f2b85b', '#ff7a45', '#79d6ff', '#82f4da', '#b994ff', '#f47aa3', '#dfe6ef'];

function SettingsModal({ onClose, onOpenShortcuts }) {
  return (
    <div className="fixed inset-0 bg-black/60 z-[100] flex items-center justify-center">
      <div className="w-[600px] h-[400px] bg-[#131517] border border-[#23272a] shadow-2xl flex flex-col font-sans text-[11px] text-[#e4ebea]">
        {/* Header */}
        <div className="h-8 border-b border-[#23272a] flex items-center justify-between px-3 bg-[#111315]">
          <span className="font-semibold">Project Settings - Master_Project_v2</span>
          <button onClick={onClose} className="p-1 hover:bg-[#d1d5d8] hover:text-[#091312] rounded transition-colors text-[#8a9494]">
            <X size={12} />
          </button>
        </div>
        {/* Body */}
        <div className="flex-1 flex overflow-hidden">
          {/* Sidebar */}
          <div className="w-[150px] border-r border-[#23272a] bg-[#101214] py-2 flex flex-col gap-1">
            <div className="px-3 py-1.5 bg-[#1a1e20] text-[#e4ebea] cursor-pointer">Master Settings</div>
            <div className="px-3 py-1.5 text-[#8a9494] hover:text-[#e4ebea] cursor-pointer">Image Scaling</div>
            <div className="px-3 py-1.5 text-[#8a9494] hover:text-[#e4ebea] cursor-pointer">Color Management</div>
            <div className="px-3 py-1.5 text-[#8a9494] hover:text-[#e4ebea] cursor-pointer">Camera RAW</div>
            <div className="px-3 py-1.5 text-[#8a9494] hover:text-[#e4ebea] cursor-pointer">Capture and Playback</div>
            <button type="button" onClick={onOpenShortcuts} className="px-3 py-1.5 text-left text-[#8a9494] hover:bg-[#1a1e20] hover:text-[#e4ebea]">Keyboard Shortcuts</button>
          </div>
          {/* Content */}
          <div className="flex-1 bg-[#111315] p-4 overflow-y-auto">
            <div className="mb-4">
              <h3 className="text-[12px] font-semibold text-[#e4ebea] mb-2 border-b border-[#23272a] pb-1">Timeline Format</h3>
              <div className="grid grid-cols-3 items-center gap-2 mb-2">
                <span className="text-[#8a9494] text-right">Timeline resolution</span>
                <select className="col-span-2 bg-[#101214] border border-[#23272a] text-[#e4ebea] px-2 py-1 outline-none">
                  <option>3840 x 2160 Ultra HD</option>
                  <option>1920 x 1080 HD</option>
                </select>
              </div>
              <div className="grid grid-cols-3 items-center gap-2 mb-2">
                <span className="text-[#8a9494] text-right">Pixel aspect ratio</span>
                <select className="col-span-2 bg-[#101214] border border-[#23272a] text-[#e4ebea] px-2 py-1 outline-none">
                  <option>Square</option>
                  <option>Cinemascope</option>
                </select>
              </div>
              <div className="grid grid-cols-3 items-center gap-2 mb-2">
                <span className="text-[#8a9494] text-right">Timeline frame rate</span>
                <select className="col-span-2 bg-[#101214] border border-[#23272a] text-[#e4ebea] px-2 py-1 outline-none">
                  <option>24</option>
                  <option>23.976</option>
                  <option>25</option>
                  <option>30</option>
                </select>
              </div>
            </div>
          </div>
        </div>
        {/* Footer */}
        <div className="h-12 border-t border-[#23272a] flex items-center justify-end px-4 gap-2 bg-[#111315]">
          <button onClick={onClose} className="px-4 py-1.5 border border-[#23272a] hover:bg-[#1a1e20] text-[#e4ebea] rounded-[2px]">Cancel</button>
          <button onClick={onClose} className="px-4 py-1.5 bg-[#d4d7da] hover:bg-[#e5e7e8] text-[#091312] rounded-[2px]">Save</button>
        </div>
      </div>
    </div>
  );
}

function RealDepthBrowserPanel({ onDownload, onSaveAnswer, projectContext = {} }) {
  const readBrowserMemory = (key, fallback = '') => {
    try {
      return window.sessionStorage?.getItem(`cinenox.rbrowser.${key}`) || fallback;
    } catch {
      return fallback;
    }
  };
  const [query, setQuery] = useState(() => readBrowserMemory('query'));
  const [address, setAddress] = useState(() => readBrowserMemory('address'));
  const [frameUrl, setFrameUrl] = useState(() => readBrowserMemory('frameUrl'));
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [contextMenu, setContextMenu] = useState(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const [showDownloadSettings, setShowDownloadSettings] = useState(false);
  const [downloadLocations, setDownloadLocations] = useState(null);
  const [activeMode, setActiveMode] = useState('chat');

  const browserTarget = String(frameUrl || address || query || '').trim();
  const quickLinks = [
    { label: 'Behance', tone: 'bg-[#142753] text-[#4a8dff]' },
    { label: 'Dribbble', tone: 'bg-[#3a1830] text-[#ff5ea9]' },
    { label: 'Figma', tone: 'bg-[#1a2430] text-[#ff7659]' },
    { label: 'Instagram', tone: 'bg-[#2d1d3a] text-[#ff7bc4]' },
    { label: 'Pinterest', tone: 'bg-[#36191d] text-[#ff4b57]' },
    { label: 'Add', tone: 'bg-[#202630] text-[#cfd6e2]' },
  ];

  const resolveBrowserUrl = (rawValue) => {
    const raw = String(rawValue || '').trim();
    if (!raw) return '';
    if (/^https?:\/\//i.test(raw)) return raw;
    if (/^[\w.-]+\.[a-z]{2,}(\/.*)?$/i.test(raw)) return `https://${raw}`;
    return `https://www.google.com/search?igu=1&q=${encodeURIComponent(raw)}`;
  };

  const submitSearch = (event) => {
    event?.preventDefault?.();
    const nextUrl = resolveBrowserUrl(query || address);
    if (!nextUrl) return;
    setAddress(nextUrl);
    setFrameUrl(nextUrl);
  };

  useEffect(() => {
    try {
      window.sessionStorage?.setItem('cinenox.rbrowser.query', query);
      window.sessionStorage?.setItem('cinenox.rbrowser.address', address);
      window.sessionStorage?.setItem('cinenox.rbrowser.frameUrl', frameUrl);
    } catch {
      // Browser memory is best-effort.
    }
  }, [query, address, frameUrl]);

  useEffect(() => {
    if (!window.cinenoxDesktop?.getDownloadLocations) return undefined;
    let active = true;
    window.cinenoxDesktop.getDownloadLocations().then((result) => {
      if (active && !result?.canceled) setDownloadLocations(result);
    }).catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const clearBrowserTab = () => {
    setQuery('');
    setAddress('');
    setFrameUrl('');
    try {
      window.sessionStorage?.removeItem('cinenox.rbrowser.query');
      window.sessionStorage?.removeItem('cinenox.rbrowser.address');
      window.sessionStorage?.removeItem('cinenox.rbrowser.frameUrl');
    } catch {
      // Ignore storage failures.
    }
  };

  const openExternal = () => {
    if (!browserTarget) return;
    window.cinenoxDesktop?.openExternalUrl?.(resolveBrowserUrl(browserTarget));
  };

  const downloadTargetUrl = useCallback(async (rawTarget = '') => {
    const nextUrl = resolveBrowserUrl(rawTarget || browserTarget);
    if (!nextUrl || !onDownload || isDownloading) return;
    setContextMenu(null);
    setIsDownloading(true);
    try {
      await onDownload(nextUrl);
    } catch (error) {
      window.alert?.(String(error?.message || error || 'rBrowser download failed.'));
    } finally {
      setIsDownloading(false);
    }
  }, [browserTarget, isDownloading, onDownload]);

  const downloadCurrentTarget = () => downloadTargetUrl(browserTarget);

  const openWebSearch = (rawTarget = '') => {
    const nextUrl = resolveBrowserUrl(rawTarget);
    setActiveMode('web');
    setQuery(rawTarget);
    setAddress(nextUrl);
    setFrameUrl(nextUrl);
  };

  const chooseDownloadLocation = async (kind) => {
    if (!window.cinenoxDesktop?.chooseDownloadLocation) return;
    const result = await window.cinenoxDesktop.chooseDownloadLocation(kind);
    if (!result?.canceled) setDownloadLocations(result);
  };

  useEffect(() => {
    if (!window.cinenoxDesktop?.onBrowserContextCommand) return undefined;
    return window.cinenoxDesktop.onBrowserContextCommand((payload) => {
      if (payload?.command !== 'download') return;
      downloadTargetUrl(payload.url || payload.frameUrl || payload.pageUrl || browserTarget);
    });
  }, [browserTarget, downloadTargetUrl]);

  const openContextMenu = (event) => {
    event.preventDefault();
    setContextMenu({
      x: Math.min(event.clientX, window.innerWidth - 220),
      y: Math.min(event.clientY, window.innerHeight - 120),
    });
  };

  const containerClass = isFullscreen
    ? 'fixed inset-0 z-[220] flex min-h-0 flex-col overflow-hidden bg-[#0b0c10] text-[#eef2f8]'
    : 'relative flex h-full min-h-0 flex-col overflow-hidden rounded-[10px] bg-[#0b0c10] text-[#eef2f8]';

  return (
    <div className={containerClass} onContextMenu={openContextMenu} onClick={() => setContextMenu(null)}>
      {activeMode === 'web' ? (
        <>
      <div className="flex h-[42px] shrink-0 items-center justify-center gap-2 border-b border-[#20242d] bg-[#11141a] px-3">
        {[
          { id: 'chat', label: 'AI Chat', icon: Bot },
          { id: 'web', label: 'Web Search', icon: Globe2 },
          { id: 'voice', label: 'Voice', icon: Mic },
        ].map((item) => {
          const Icon = item.icon;
          const active = activeMode === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveMode(item.id)}
              className={`inline-flex h-7 items-center gap-2 rounded-[8px] px-4 text-[10px] font-semibold transition duration-150 ${
                active
                  ? 'bg-[linear-gradient(135deg,rgba(45,123,139,0.42),rgba(73,66,145,0.42))] text-white shadow-[inset_0_0_0_1px_rgba(116,226,213,0.26),0_8px_24px_rgba(0,0,0,0.22)]'
                  : 'text-[#8f98a6] hover:-translate-y-px hover:bg-white/5 hover:text-[#dffaf5]'
              }`}
            >
              <Icon size={13} className={active ? 'text-[#79e2d4]' : ''} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      <div className="flex h-[36px] shrink-0 items-center gap-2 border-b border-[#17191f] bg-[#0e1015] px-3">
        <div className="flex h-7 min-w-[220px] max-w-[300px] items-center gap-2 rounded-t-[10px] bg-[#181b22] px-3 text-[10px] font-semibold text-[#f4f6fb] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
          <img src={cinenoxAppLogo} alt="" className="h-5 w-5 rounded-full object-cover" />
          <span className="min-w-0 truncate">New Tab Page</span>
          <button type="button" onClick={clearBrowserTab} className="ml-auto flex h-5 w-5 items-center justify-center rounded-full text-[#9aa1ad] hover:bg-[#2c313d] hover:text-white" title="Close tab and clear browser memory">
            <X size={11} />
          </button>
        </div>
        <button type="button" onClick={clearBrowserTab} className="flex h-6 w-6 items-center justify-center rounded-full text-[#9aa1ad] hover:bg-[#242832] hover:text-white" title="New tab">
          <Plus size={12} />
        </button>
        <div className="ml-auto flex items-center gap-2 text-[10px] text-[#7e8795]">
          <span>CiNENOX Secure rBrowser</span>
        </div>
      </div>

      <div className="flex h-[40px] shrink-0 items-center gap-2 border-b border-[#1d2028] bg-[#151821] px-3">
        <button type="button" className="flex h-7 w-7 items-center justify-center rounded-full text-[#a9b0bd] hover:bg-[#242935] hover:text-white">
          <ChevronLeft size={14} />
        </button>
        <button type="button" className="flex h-7 w-7 items-center justify-center rounded-full text-[#a9b0bd] hover:bg-[#242935] hover:text-white">
          <ChevronRight size={14} />
        </button>
        <button type="button" className="flex h-7 w-7 items-center justify-center rounded-full text-[#a9b0bd] hover:bg-[#242935] hover:text-white">
          <RefreshCw size={13} />
        </button>
        <button type="button" onClick={clearBrowserTab} className="flex h-7 w-7 items-center justify-center rounded-full text-[#a9b0bd] hover:bg-[#242935] hover:text-white">
          <Home size={13} />
        </button>
        <form onSubmit={submitSearch} className="mx-2 flex min-w-0 flex-1 items-center rounded-full bg-[#20242d] px-4 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.06)]">
          <Search size={14} className="mr-3 shrink-0 text-[#8c94a3]" />
          <input
            value={query || address}
            onChange={(event) => {
              setQuery(event.target.value);
              setAddress(event.target.value);
            }}
            onKeyDown={(event) => event.stopPropagation()}
            data-cnx-text-input="true"
            placeholder="Search with RealDepth or enter address"
            className="h-7 min-w-0 flex-1 border-0 bg-transparent text-[12px] font-medium text-[#e8edf6] outline-none placeholder:text-[#7c8594]"
          />
          <button type="submit" className="ml-2 rounded-full bg-[#d94b4b] px-3 py-1 text-[10px] font-semibold text-white">
            Go
          </button>
        </form>
        <button type="button" onClick={downloadCurrentTarget} className="flex h-7 w-7 items-center justify-center rounded-full text-[#a9b0bd] hover:bg-[#242935] hover:text-white" title="Download current page/file">
          <Download size={13} />
        </button>
        <button type="button" className="flex h-7 w-7 items-center justify-center rounded-full text-[#75df80] hover:bg-[#242935] hover:text-white">
          <ShieldCheck size={13} />
        </button>
        <button type="button" className="flex h-7 w-7 items-center justify-center rounded-full text-[#a9b0bd] hover:bg-[#242935] hover:text-white">
          <Gift size={13} />
        </button>
        <button type="button" className="flex h-7 w-7 items-center justify-center rounded-full text-[#a9b0bd] hover:bg-[#242935] hover:text-white">
          <Grid3X3 size={13} />
        </button>
        <button type="button" className="flex h-7 w-7 items-center justify-center rounded-full bg-[#242935] text-[#dfe5f0]">
          <UserRound size={13} />
        </button>
        <button type="button" onClick={openExternal} className="flex h-7 w-7 items-center justify-center rounded-full text-[#a9b0bd] hover:bg-[#242935] hover:text-white" title="Open external">
          <ExternalLink size={13} />
        </button>
        <button type="button" onClick={() => setShowDownloadSettings(true)} className="flex h-7 w-7 items-center justify-center rounded-full text-[#a9b0bd] hover:bg-[#242935] hover:text-white" title="Download locations">
          <Settings2 size={13} />
        </button>
        <button
          type="button"
          onClick={() => setIsFullscreen((value) => !value)}
          className="flex h-7 w-7 items-center justify-center rounded-full text-[#a9b0bd] hover:bg-[#242935] hover:text-white"
          title="Fullscreen browser mode"
        >
          {isFullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
        </button>
      </div>

      <div className="flex min-h-0 flex-1 bg-[#07080b]">
        <div className="relative min-w-0 flex-1 overflow-hidden">
          {frameUrl ? (
            <>
              <iframe
                key={frameUrl}
                title="rBrowser"
                src={frameUrl}
                className="h-full w-full border-0 bg-white"
                sandbox="allow-forms allow-modals allow-popups allow-popups-to-escape-sandbox allow-same-origin allow-scripts"
              />
              <button
                type="button"
                onClick={downloadCurrentTarget}
                className="absolute bottom-4 right-4 z-20 inline-flex items-center gap-2 rounded-full border border-white/12 bg-[#121820]/88 px-4 py-2 text-[11px] font-semibold text-[#edf3fb] shadow-[0_12px_34px_rgba(0,0,0,0.45)] backdrop-blur-md transition hover:-translate-y-0.5 hover:border-[#79e29a]/50 hover:bg-[#1d2a24]/92 hover:text-[#a9efbf]"
                title="Download current browser media/page"
              >
                <Download size={14} />
                <span>{isDownloading ? 'Downloading...' : 'Download'}</span>
              </button>
            </>
          ) : (
            <div className="flex h-full min-h-0 items-center justify-center overflow-y-auto bg-[radial-gradient(circle_at_50%_22%,rgba(120,46,46,0.22),transparent_28%),linear-gradient(180deg,#151821_0%,#10131b_100%)] px-8 py-8">
              <div className="w-full max-w-[900px]">
                <div className="mb-5 flex justify-center">
                  <img src={cinenoxAppLogo} alt="CiNENOX" className="h-[74px] w-[74px] rounded-[22px] object-cover shadow-[0_0_70px_rgba(210,67,67,0.2)]" />
                </div>
                <div className="mb-8 flex items-center justify-center gap-8 text-[11px] text-[#8e96a4]">
                  <span className="inline-flex items-center gap-2"><Eye size={13} className="text-[#f0f3f8]" /> Confidential Search</span>
                  <span className="inline-flex items-center gap-2"><ShieldCheck size={13} className="text-[#f0f3f8]" /> Tracker Blocking</span>
                  <span className="inline-flex items-center gap-2"><HardDrive size={13} className="text-[#f0f3f8]" /> Web site encryption</span>
                </div>
                <form onSubmit={submitSearch} className="mx-auto mb-7 flex max-w-[760px] items-center gap-3 rounded-full bg-[#12151d] px-5 py-3 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08),0_22px_70px_rgba(0,0,0,0.42)]">
                  <Search size={18} className="shrink-0 text-[#e9edf5]" />
                  <input
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="What are you looking for today?"
                    className="h-9 min-w-0 flex-1 bg-transparent text-[15px] font-medium text-[#edf1f8] outline-none placeholder:text-[#6f7785]"
                  />
                  <button type="button" className="flex h-8 w-8 items-center justify-center rounded-full text-[#aeb6c4]">
                    <Mic size={16} />
                  </button>
                  <button type="submit" className="rounded-full bg-[#d84848] px-5 py-2 text-[11px] font-semibold text-white">
                    RealDepth Search
                  </button>
                </form>
                <div className="mx-auto grid max-w-[640px] grid-cols-3 gap-4">
                  {quickLinks.map((item) => (
                    <button key={item.label} type="button" className="flex h-[86px] flex-col items-center justify-center gap-3 rounded-[18px] bg-[#111722]/85 text-[#dce2ec] shadow-[0_14px_35px_rgba(0,0,0,0.28)] transition hover:-translate-y-0.5 hover:bg-[#17202d]">
                      <span className={`flex h-9 w-9 items-center justify-center rounded-[12px] text-[13px] font-black ${item.tone}`}>{item.label.slice(0, 1)}</span>
                      <span className="text-[11px] font-semibold">{item.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
        </>
      ) : (
        <div className="min-h-0 flex-1">
          <RealDepthAssistantPanel
            mode={activeMode}
            currentMode={activeMode}
            projectContext={projectContext}
            onOpenWebSearch={openWebSearch}
            onSaveAnswer={onSaveAnswer}
            onSwitchMode={setActiveMode}
          />
        </div>
      )}

      {activeMode === 'web' && contextMenu ? (
        <div
          className="fixed z-[240] w-[210px] overflow-hidden rounded-[8px] border border-[#343946] bg-[#191d26] py-1 text-[11px] font-semibold text-[#e8edf6] shadow-[0_18px_48px_rgba(0,0,0,0.55)]"
          style={{ left: contextMenu.x, top: contextMenu.y }}
          onClick={(event) => event.stopPropagation()}
        >
          <button type="button" onClick={downloadCurrentTarget} className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-[#273041] disabled:opacity-50" disabled={!browserTarget || isDownloading}>
            <Download size={13} />
            <span>{isDownloading ? 'Downloading...' : 'Download'}</span>
          </button>
          <button type="button" onClick={openExternal} className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-[#273041]" disabled={!browserTarget}>
            <ExternalLink size={13} />
            <span>Open in system browser</span>
          </button>
        </div>
      ) : null}
      {showDownloadSettings ? (
        <div className="fixed inset-0 z-[245] flex items-center justify-center bg-black/55" onClick={() => setShowDownloadSettings(false)}>
          <div className="w-[560px] overflow-hidden rounded-[12px] border border-[#343946] bg-[#191d26] text-[#eef2f8] shadow-[0_24px_70px_rgba(0,0,0,0.58)]" onClick={(event) => event.stopPropagation()}>
            <div className="flex h-11 items-center justify-between border-b border-[#2a2f3b] px-4">
              <div>
                <div className="text-[12px] font-semibold">Download Locations</div>
                <div className="text-[9px] text-[#8f98a8]">Browser and cloud downloads path control</div>
              </div>
              <button type="button" onClick={() => setShowDownloadSettings(false)} className="flex h-7 w-7 items-center justify-center rounded-full text-[#aeb6c4] hover:bg-[#252b36] hover:text-white">
                <X size={13} />
              </button>
            </div>
            <div className="space-y-3 p-4">
              {[
                ['browser', 'Internet / rBrowser downloads', downloadLocations?.browserDownloadFolder || 'Loading...'],
                ['cloud', 'Cloud downloads', downloadLocations?.cloudDownloadFolder || 'Loading...'],
              ].map(([kind, label, folder]) => (
                <div key={kind} className="rounded-[8px] bg-[#11161f] p-3 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.06)]">
                  <div className="mb-2 flex items-center justify-between gap-3">
                    <span className="text-[11px] font-semibold text-[#dfe5ef]">{label}</span>
                    <button type="button" onClick={() => chooseDownloadLocation(kind)} className="rounded-[6px] bg-[#2a3140] px-3 py-1.5 text-[10px] font-semibold text-[#dfe5ef] hover:bg-[#343c4d]">
                      Change
                    </button>
                  </div>
                  <div className="break-all rounded-[6px] bg-[#0d1016] px-3 py-2 font-mono text-[10px] text-[#9ba5b4]">{folder}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function WorkspaceLoader({ label = 'Loading workspace...' }) {
  return (
    <div className="flex-1 flex items-center justify-center bg-[radial-gradient(circle_at_top,rgba(73,214,182,0.12),transparent_24%),linear-gradient(180deg,#060a0d,#090b0c_58%,#07090c)] px-6">
      <div className="w-full max-w-[620px] overflow-hidden rounded-[18px] border border-[#24303a] bg-[#0f141a]/95 shadow-[0_18px_60px_rgba(0,0,0,0.42)]">
        <div className="flex items-center gap-4 px-6 py-5">
          <div className="flex h-16 w-16 items-center justify-center rounded-[16px] bg-[radial-gradient(circle_at_30%_30%,rgba(111,231,255,0.22),transparent_60%),linear-gradient(145deg,#101924,#0b1117)] shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
            <img src={cinenoxAppLogo} alt="CiNENOX" className="h-11 w-11 object-contain drop-shadow-[0_10px_18px_rgba(0,0,0,0.42)]" />
          </div>
          <div className="min-w-0 flex-1 text-left">
            <div className="text-[10px] uppercase tracking-[0.28em] text-[#69d7d0]">Workspace Loading</div>
            <div className="mt-2 text-[17px] font-semibold text-[#eef4f8]">{label}</div>
            <div className="mt-1 text-[11px] text-[#8a9494]">Opening the workspace after background preparation finishes.</div>
          </div>
        </div>
        <div className="h-[4px] w-full overflow-hidden bg-[#111b22]">
          <div className="h-full w-[38%] animate-pulse rounded-r-full bg-[linear-gradient(90deg,#39d8ff_0%,#4da5ff_46%,#8762ff_100%)] shadow-[0_0_22px_rgba(57,216,255,0.45)]" />
        </div>
      </div>
    </div>
  );
}

function mediaKind(item) {
  if (item?.kind) return item.kind;
  if (item?.type) return item.type;
  if (item?.category === 'VFX Assets' || item?.metadata?.ai?.category === 'vfx') return 'vfx';
  if (item?.category === '3D Assets') return '3d';
  return 'video';
}

function mediaCategory(item) {
  return item?.category || item?.metadata?.category || (mediaKind(item) === 'vfx' ? 'VFX Assets' : '');
}

function isVfxAsset(item) {
  return mediaCategory(item) === 'VFX Assets';
}

function isThreeDAsset(item) {
  return mediaKind(item) === '3d' || mediaCategory(item) === '3D Assets';
}

function normalizeLookupPath(value = '') {
  return String(value || '')
    .replace(/\\/g, '/')
    .replace(/\/+/g, '/')
    .replace(/\/+$/g, '')
    .toLowerCase();
}

function buildAiMetadata(item, kind, category) {
  const text = [
    item.name,
    item.path,
    item.folderPath,
    item.relativePath,
    ...(item.tags || []),
  ]
    .flat()
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  const keywords = new Set(item.tags || []);
  const moduleHints = new Set(['CutX', 'CineColor', 'AroundBlast', 'rCreateX VFX', 'AI Studio']);

  if (category === 'VFX Assets') {
    ['vfx', 'plate', 'compositing', 'cleanup', 'matte', 'roto'].forEach((tag) => keywords.add(tag));
  }
  if (kind === '3d') {
    ['3d', 'model', 'asset'].forEach((tag) => keywords.add(tag));
  }
  if (kind === 'audio') {
    ['audio', 'dialogue', 'sound'].forEach((tag) => keywords.add(tag));
  }
  if (kind === 'subtitle') {
    ['subtitles', 'dialogue', 'text'].forEach((tag) => keywords.add(tag));
  }

  const subject = (() => {
    if (/interview|dialogue|voice|vocals/.test(text)) return 'Dialogue';
    if (/music|score|song|track/.test(text)) return 'Music';
    if (/vfx|plate|comp|composite|roto|matte/.test(text)) return 'VFX Plate';
    if (/texture|asset|model|3d/.test(text)) return '3D Asset';
    if (kind === 'audio') return 'Audio Clip';
    if (kind === 'subtitle') return 'Subtitle File';
    return kind === 'raw' ? 'Camera RAW' : 'Video Clip';
  })();

  return {
    subject,
    category: category === 'VFX Assets' ? 'vfx' : kind,
    confidence: category === 'VFX Assets' ? 0.88 : 0.74,
    keywords: [...keywords],
    moduleHints: [...moduleHints],
    summary: `${subject} classified for ${category}`,
  };
}

function inferMediaCategory(kind, item = {}) {
  const text = [
    item.name,
    item.path,
    item.folderPath,
    item.relativePath,
    item.metadata?.codec,
    item.metadata?.colorSpace,
    item.metadata?.json?.shot,
    item.metadata?.json?.scene,
    ...(item.tags || []),
  ]
    .flat()
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  const vfxHints = ['vfx', 'plate', 'plates', 'roto', 'matte', 'mograph', 'composite', 'compositing', 'cleanup', 'keying', 'screen', 'fx'];

  if (vfxHints.some((hint) => text.includes(hint))) return 'VFX Assets';
  if (kind === 'video') return 'Video Assets';
  if (kind === 'audio') return 'Audio Assets';
  if (kind === 'image') return 'Images';
  if (kind === 'raw') return 'RAW Files';
  if (kind === 'lut') return 'LUTs';
  if (kind === '3d') return '3D Assets';
  if (kind === 'subtitle') return 'Subtitles';
  return 'Metadata';
}

function exportCodecOptionsForFormat(format) {
  return EXPORT_CODEC_OPTIONS_BY_FORMAT[normalizeExportFormat(format)] || EXPORT_CODECS;
}

function binCountsFromAssets(assets) {
  return {
    all: assets.length,
    video: assets.filter((item) => mediaKind(item) === 'video').length,
    audio: assets.filter((item) => mediaKind(item) === 'audio').length,
    image: assets.filter((item) => mediaKind(item) === 'image').length,
    raw: assets.filter((item) => mediaKind(item) === 'raw').length,
    lut: assets.filter((item) => mediaKind(item) === 'lut').length,
    vfx: assets.filter((item) => isVfxAsset(item)).length,
    threeD: assets.filter((item) => isThreeDAsset(item)).length,
    subtitle: assets.filter((item) => mediaKind(item) === 'subtitle').length,
    favorites: assets.filter((item) => item.favorite).length,
    missing: assets.filter((item) => item.offline).length,
    proxy: assets.filter((item) => item.proxyPath).length,
  };
}

function filterAssetsByBin(assets, binId) {
  if (binId === 'favorites') return assets.filter((item) => item.favorite);
  if (binId === 'missing') return assets.filter((item) => item.offline);
  if (binId === 'proxy') return assets.filter((item) => item.proxyPath);
  if (binId === 'vfx') return assets.filter((item) => isVfxAsset(item));
  if (binId === 'threeD') return assets.filter((item) => isThreeDAsset(item));
  if (binId === 'all') return assets;
  if (binId === 'master') return assets;
  if (typeof binId === 'string' && (binId.includes('/') || /^[A-Za-z]:\\/.test(binId))) {
    return assets.filter((item) => String(item.path || item.folderPath || '').startsWith(binId));
  }
  return assets.filter((item) => mediaKind(item) === binId);
}

function buildManualMediaPoolBins(bins = [], assets = []) {
  const safeBins = Array.isArray(bins) ? bins : [];
  const childrenByParent = safeBins.reduce((map, bin) => {
    const parentId = String(bin.parentId || '');
    if (!map.has(parentId)) map.set(parentId, []);
    map.get(parentId).push(bin);
    return map;
  }, new Map());

  const sortBins = (entries = []) => (
    [...entries].sort((left, right) => {
      const orderDelta = (Number(left.order) || 0) - (Number(right.order) || 0);
      if (orderDelta !== 0) return orderDelta;
      return String(left.name || '').localeCompare(String(right.name || ''));
    })
  );

  const flatten = (parentId = '', depth = 1) => (
    sortBins(childrenByParent.get(parentId) || []).flatMap((bin) => ([
      {
        id: bin.id,
        label: bin.name,
        count: assets.filter((asset) => asset.binId === bin.id).length,
        system: false,
        parentId: bin.parentId || '',
        depth,
      },
      ...flatten(bin.id, depth + 1),
    ]))
  );

  return [
    { id: 'master', label: 'Master', count: assets.length, system: true, parentId: '', depth: 0 },
    ...flatten('', 1),
  ];
}

const CLOUD_BIN_ID = 'bin_cloud';
const GOOGLE_DRIVE_BIN_ID = 'bin_cloud_google_drive';
const RBROWSER_BIN_ID = 'bin_rbrowser';
const RBROWSER_DOWNLOADS_BIN_ID = 'bin_rbrowser_downloads';
const DOWNLOAD_POOL_BIN_IDS = new Set([CLOUD_BIN_ID, GOOGLE_DRIVE_BIN_ID, RBROWSER_BIN_ID, RBROWSER_DOWNLOADS_BIN_ID]);

function modelDownloadBinDescriptor(modelName = '') {
  const cleanName = String(modelName || 'Dowan Mini')
    .replace(/\s*[·|].*$/g, '')
    .replace(/\s+/g, ' ')
    .trim() || 'Dowan Mini';
  const normalized = cleanName.toLowerCase();
  if (normalized === 'dowan mini' || normalized === 'dowan' || normalized === 'realdepth ai') {
    return { id: RBROWSER_DOWNLOADS_BIN_ID, label: 'Dowan Downloads', modelName: cleanName };
  }
  const slug = normalized.replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 42) || 'model';
  return {
    id: `bin_ai_${slug}_downloads`,
    label: `${cleanName} Downloads`,
    modelName: cleanName,
  };
}

function DownloadPoolBinIcon({ binId, size = 11 }) {
  if (binId === CLOUD_BIN_ID) return <Cloud size={size} />;
  if (binId === GOOGLE_DRIVE_BIN_ID) {
    return (
      <span className="relative inline-block h-[11px] w-[12px] shrink-0" aria-hidden="true">
        <span className="absolute left-[4px] top-0 h-[9px] w-[4px] -skew-x-[28deg] rounded-[1px] bg-[#4f8df7]" />
        <span className="absolute bottom-0 left-[1px] h-[4px] w-[9px] -skew-x-[28deg] rounded-[1px] bg-[#f4c542]" />
        <span className="absolute left-0 top-[3px] h-[8px] w-[4px] skew-x-[28deg] rounded-[1px] bg-[#44b86a]" />
      </span>
    );
  }
  if (binId === RBROWSER_BIN_ID) return <Globe2 size={size} />;
  return <Download size={size} />;
}

function formatTransferBytes(value = 0) {
  const bytes = Number(value) || 0;
  if (bytes >= 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${Math.max(0, Math.round(bytes))} B`;
}

function formatTransferEta(seconds) {
  const total = Number(seconds);
  if (!Number.isFinite(total) || total <= 0) return 'now';
  if (total >= 60) return `${Math.floor(total / 60)}m ${Math.ceil(total % 60)}s`;
  return `${Math.ceil(total)}s`;
}

function formatTransferElapsed(milliseconds = 0) {
  const value = Math.max(0, Number(milliseconds) || 0);
  const seconds = Math.floor(value / 1000);
  const millis = Math.floor(value % 1000);
  return `${seconds}.${String(millis).padStart(3, '0')}s`;
}

function sampleWaveformPeak(peaks = [], clip = null, playheadFrame = 0) {
  if (!Array.isArray(peaks) || !peaks.length || !clip) return null;
  const relativeFrame = Math.max(0, Math.min(clip.durationFrames, (playheadFrame - clip.startFrame) + (clip.inFrame || 0)));
  const ratio = clip.durationFrames > 0 ? relativeFrame / clip.durationFrames : 0;
  const index = Math.max(0, Math.min(peaks.length - 1, Math.round(ratio * (peaks.length - 1))));
  return Number(peaks[index]) || 0;
}

function assetTone(kind) {
  if (kind === 'audio') return 'from-[#2ea6ff] to-[#7fd4ff]';
  if (kind === 'image') return 'from-[#a18cff] to-[#d6b6ff]';
  if (kind === 'raw') return 'from-[#ecab6a] to-[#ffd49b]';
  if (kind === 'lut') return 'from-[#f0b74f] to-[#ffd89a]';
  if (kind === 'vfx') return 'from-[#63d7d0] to-[#b1f0ff]';
  if (kind === '3d') return 'from-[#89d6ff] to-[#dff4ff]';
  if (kind === 'subtitle') return 'from-[#9bc6ff] to-[#d4e6ff]';
  return 'from-[#5ed8d0] to-[#7dff9c]';
}

function browserEntryKind(entry = {}) {
  if (entry?.isDirectory) return 'folder';
  return entry?.kind || inferBrowserMediaKind(entry?.name, entry?.path);
}

function BrowserEntryIcon({ entry, size = 14, className = '' }) {
  const kind = browserEntryKind(entry);
  if (kind === 'folder') return <Folder size={size} className={className} />;
  if (kind === 'audio') return <Music2 size={size} className={className} />;
  if (kind === 'image') return <ImageIcon size={size} className={className} />;
  if (kind === 'raw') return <Layers3 size={size} className={className} />;
  if (kind === 'subtitle') return <FileText size={size} className={className} />;
  return <Film size={size} className={className} />;
}

function assetSymbol(kind) {
  if (kind === 'audio') return '♪';
  if (kind === 'image') return '◫';
  if (kind === 'raw') return 'RAW';
  if (kind === 'lut') return 'LUT';
  if (kind === 'vfx') return 'VFX';
  if (kind === '3d') return '3D';
  if (kind === 'subtitle') return 'TXT';
  return 'VID';
}

function isImagePath(targetPath = '') {
  return isSupportedImagePath(targetPath);
}

function isVideoPath(targetPath = '') {
  return isSupportedVideoPath(targetPath);
}

function isAudioPath(targetPath = '') {
  return isSupportedAudioPath(targetPath);
}

const MAX_BROWSER_RENDER_ITEMS = 140;

function toLocalFileSrc(targetPath = '') {
  if (!targetPath) return '';
  return window.cinenoxDesktop?.getMediaUrl?.(targetPath) || targetPath;
}

function isProjectCachePlaceholderPath(targetPath = '') {
  return /\.cnx\/cache\/(thumbnails|waveforms)\//i.test(String(targetPath || ''));
}

function VideoThumbnail({ item, label = 'VIDEO', className = '', iconSize = 22 }) {
  const hostRef = useRef(null);
  const [thumbnailSrc, setThumbnailSrc] = useState('');
  const mediaPath = item?.path || '';

  useEffect(() => {
    let active = true;
    setThumbnailSrc('');

    if (!mediaPath || !window.cinenoxDesktop?.getMediaThumbnail) {
      return undefined;
    }

    const loadThumbnail = async () => {
      const result = await window.cinenoxDesktop.getMediaThumbnail(mediaPath);
      if (!active) return;
      if (result?.status === 'ready' && result.thumbnailPath) {
        setThumbnailSrc(toLocalFileSrc(result.thumbnailPath));
      }
    };

    const host = hostRef.current;
    if (!host || typeof IntersectionObserver === 'undefined') {
      loadThumbnail();
      return () => {
        active = false;
      };
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          observer.disconnect();
          loadThumbnail();
        }
      },
      { rootMargin: '160px', threshold: 0.01 },
    );

    observer.observe(host);
    return () => {
      active = false;
      observer.disconnect();
    };
  }, [mediaPath]);

  return (
    <div ref={hostRef} className={`w-full h-full bg-[linear-gradient(145deg,#26446c_0%,#15243d_48%,#0e1625_100%)] flex flex-col items-center justify-center text-[#e8edf7] ${className}`}>
      {thumbnailSrc ? (
        <img
          src={thumbnailSrc}
          alt={item?.name || label}
          className="w-full h-full object-cover"
          loading="lazy"
          decoding="async"
          onError={() => setThumbnailSrc('')}
        />
      ) : (
        <>
          <Film size={Math.max(iconSize, 18)} />
          {label ? <span className="mt-1 text-[9px] tracking-[0.14em]">{label}</span> : null}
        </>
      )}
    </div>
  );
}

function SafeMediaImage({ src, alt = '', className = '', fallback = null }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) return fallback;
  return (
    <img
      src={src}
      alt={alt}
      className={className}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
    />
  );
}

function MediaVisualThumb({ item, label = '', className = '', iconSize = 22 }) {
  if (item?.isDirectory) {
    return (
      <div className={`w-full h-full bg-[#182437] flex flex-col items-center justify-center text-[#c6d0e0] ${className}`}>
        <Folder size={Math.max(iconSize, 20)} />
      </div>
    );
  }

  if (item?.kind === 'image' && item?.path) {
    return (
      <img
        src={toLocalFileSrc(item.path)}
        alt={item?.name || label || 'image'}
        className={`w-full h-full object-cover ${className}`}
        loading="lazy"
        decoding="async"
      />
    );
  }

  if (item?.path && isVideoPath(item.path)) {
    return <VideoThumbnail item={item} label={label || 'VIDEO'} className={className} iconSize={iconSize} />;
  }

  return (
    <div className={`w-full h-full bg-[#16181c] flex flex-col items-center justify-center text-[#d8dde5] ${className}`}>
      <span className="text-[16px] font-semibold">{assetSymbol(item?.kind)}</span>
      {label ? <span className="mt-1 text-[9px] tracking-[0.14em]">{label}</span> : null}
    </div>
  );
}

function fileExtension(fileName = '') {
  return String(fileName).split('.').pop()?.toLowerCase() || '';
}

function commonFolderPath(files = []) {
  const paths = files
    .map((file) => String(file.path || file.webkitRelativePath || file.name || '').replace(/\\/g, '/'))
    .filter(Boolean);
  if (!paths.length) return '';
  const segments = paths.map((value) => value.split('/').filter(Boolean));
  const prefix = [];
  const shortest = Math.min(...segments.map((value) => value.length));
  for (let index = 0; index < shortest; index += 1) {
    const candidate = segments[0][index];
    if (!segments.every((parts) => parts[index] === candidate)) break;
    prefix.push(candidate);
  }
  if (!prefix.length) return paths[0].includes('/') ? paths[0].split('/').slice(0, -1).join('/') : '';
  return `/${prefix.join('/')}`.replace(/\/+/g, '/');
}

function inferBrowserMediaKind(name = '', path = '') {
  return classifySharedMediaKind(path || name || fileExtension(name || path));
}

function aiMetadataFromBrowserFile(item, kind, category) {
  return buildAiMetadata({
    name: item.name,
    path: item.path,
    folderPath: item.folderPath,
    relativePath: item.relativePath,
    tags: item.tags || [],
  }, kind, category);
}

function normalizeDroppedFiles(files = []) {
  const folderPath = commonFolderPath(files) || '/Dropped Files';
  return files
    .filter((file) => Boolean(file?.name || file?.path))
    .map((file, index) => {
      const path = String(file.path || `${folderPath}/${file.name}`).replace(/\/+/g, '/');
      const kind = inferBrowserMediaKind(file.name, path);
      const category = inferMediaCategory(kind, {
        name: file.name,
        path,
        folderPath,
        relativePath: file.webkitRelativePath || file.relativePath || file.name,
        tags: [],
      });
      const aiMetadata = aiMetadataFromBrowserFile({
        name: file.name,
        path,
        folderPath,
        relativePath: file.webkitRelativePath || file.relativePath || file.name,
        tags: [],
      }, kind, category);
      return {
        id: `drop_${index}_${path.replace(/[^a-z0-9]+/gi, '_').slice(-24)}`,
        name: file.name,
        kind,
        type: kind,
        path,
        folderPath,
        relativePath: file.webkitRelativePath || file.relativePath || file.name,
        sourceKey: normalizeLookupPath(path),
        category,
        aiMetadata,
        fps: kind === 'audio' ? '' : '23.976',
        res: kind === 'audio' ? '48000Hz' : 'Dropped Files',
        favorite: false,
        tags: [],
        creationDate: new Date().toISOString(),
        modificationDate: new Date().toISOString(),
        metadata: {
          codec: kind === 'audio' ? 'PCM' : category === 'VFX Assets' ? 'Compositing-ready' : 'Dropped File',
          colorSpace: 'Rec709',
          audioChannels: kind === 'audio' ? 2 : 0,
          ai: aiMetadata,
        },
      };
    });
}

function normalizeImportedFiles(folderPath, files = []) {
  const now = new Date().toISOString();
  return files.map((file) => {
    const kind = inferBrowserMediaKind(file.name, file.path);
    const category = inferMediaCategory(kind, {
      name: file.name,
      path: file.path,
      folderPath,
      relativePath: file.relativePath,
      tags: file.tags || [],
    });
    const aiMetadata = aiMetadataFromBrowserFile({
      name: file.name,
      path: file.path,
      folderPath,
      relativePath: file.relativePath,
      tags: file.tags || [],
    }, kind, category);

    return {
      id: `local_${String(file.path).replace(/[^a-z0-9]+/gi, '_').slice(-24)}`,
      name: file.name,
      kind,
      type: kind,
      path: file.path,
      folderPath,
      relativePath: file.relativePath,
      sourceKey: normalizeLookupPath(file.path),
      category,
      aiMetadata,
      fps: kind === 'audio' ? '' : '23.976',
      res: kind === 'audio' ? '48000Hz' : 'Local HDD',
      favorite: false,
      tags: [],
      creationDate: now,
      modificationDate: now,
      metadata: {
        codec: kind === 'audio' ? 'PCM' : category === 'VFX Assets' ? 'Compositing-ready' : 'Local HDD Source',
        colorSpace: 'Rec709',
        audioChannels: kind === 'audio' ? 2 : 0,
        ai: aiMetadata,
      },
    };
  });
}

async function hydrateImportedMediaMetadata(items = []) {
  if (!window.cinenoxDesktop?.getMediaMetadata) return items;
  return Promise.all(items.map(async (item) => {
    if (!item?.path || !['video', 'audio', 'raw'].includes(item.kind || item.type)) return item;
    try {
      const probe = await window.cinenoxDesktop.getMediaMetadata(item.path);
      if (probe?.status !== 'ready' || !(Number(probe.duration) > 0)) return item;
      const hasAudio = probe.hasAudio === true;
      const durationSeconds = Number(probe.duration);
      const timelineFps = Number(probe.fps) || Number(item.fps) || Number(item.frameRate) || 23.976;
      return {
        ...item,
        hasAudio,
        duration: durationSeconds,
        durationSeconds,
        durationFrames: Math.max(1, Math.round(durationSeconds * timelineFps)),
        fps: Number(probe.fps) || item.fps,
        frameRate: timelineFps,
        res: probe.width && probe.height ? `${probe.width}x${probe.height}` : item.res,
        metadata: {
          ...(item.metadata || {}),
          codec: probe.codec || item.metadata?.codec,
          pixelFormat: probe.pixelFormat || item.metadata?.pixelFormat,
          hasAudio,
          audioChannels: hasAudio ? Number(item.metadata?.audioChannels || 2) : 0,
          audioSampleRate: hasAudio ? Number(item.metadata?.audioSampleRate || 48000) : null,
        },
      };
    } catch {
      return item;
    }
  }));
}

function normalizeBrowserDirectoryFiles(files = []) {
  const rootPath = commonFolderPath(files) || `/${files[0]?.webkitRelativePath?.split('/')?.[0] || 'Browser Folder'}`;
  const now = new Date().toISOString();
  return {
    folderPath: rootPath,
    files: files.map((file, index) => {
      const relativePath = file.webkitRelativePath || file.name;
      const safePath = `${rootPath}/${relativePath}`.replace(/\/+/g, '/');
      const kind = inferBrowserMediaKind(file.name, safePath);
      const category = inferMediaCategory(kind, {
        name: file.name,
        path: safePath,
        folderPath: rootPath,
        relativePath,
        tags: [],
      });
      const aiMetadata = aiMetadataFromBrowserFile({
        name: file.name,
        path: safePath,
        folderPath: rootPath,
        relativePath,
        tags: [],
      }, kind, category);
      return {
        id: `browser_${index}_${safePath.replace(/[^a-z0-9]+/gi, '_').slice(-24)}`,
        name: file.name,
        kind,
        type: kind,
        path: safePath,
        folderPath: rootPath,
        relativePath,
        sourceKey: normalizeLookupPath(safePath),
        extension: fileExtension(file.name),
        category,
        aiMetadata,
        fps: kind === 'audio' ? '' : '23.976',
        res: kind === 'audio' ? '48000Hz' : 'Local HDD',
        favorite: false,
        tags: [],
        creationDate: now,
        modificationDate: now,
        metadata: {
          codec: kind === 'audio' ? 'PCM' : category === 'VFX Assets' ? 'Compositing-ready' : 'Browser Imported',
          colorSpace: 'Rec709',
          audioChannels: kind === 'audio' ? 2 : 0,
          ai: aiMetadata,
        },
      };
    }),
    entries: files.map((file, index) => {
      const relativePath = file.webkitRelativePath || file.name;
      const safePath = `${rootPath}/${relativePath}`.replace(/\/+/g, '/');
      const extension = fileExtension(file.name);
      return {
        id: `browser_entry_${index}_${safePath.replace(/[^a-z0-9]+/gi, '_').slice(-20)}`,
        path: safePath,
        name: file.name,
        label: file.name,
        isDirectory: false,
        kind: inferBrowserMediaKind(file.name, safePath),
        extension,
      };
    }),
  };
}

function resolveMediaSearchText(item) {
  return [
    item?.id,
    item?.name,
    item?.path,
    item?.kind,
    item?.category,
    item?.resolution,
    item?.metadata?.codec,
    item?.metadata?.colorSpace,
    item?.aiMetadata?.subject,
    item?.aiMetadata?.summary,
    ...(item?.aiMetadata?.keywords || []),
    ...(item?.tags || []),
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
}

function storageLabelFromPath(targetPath) {
  if (!targetPath) return 'Select a drive';
  const normalized = String(targetPath).replace(/[\\/]+$/, '');
  if (!normalized || normalized === '/') return 'Root';
  const parts = normalized.split(/[\\/]/).filter(Boolean);
  return parts[parts.length - 1] || normalized;
}

function storageParentPath(targetPath) {
  if (!targetPath) return '';
  const normalized = String(targetPath).replace(/[\\/]+$/, '');
  if (!normalized || normalized === '/') return '';
  const isWindowsPath = /^[A-Za-z]:$/.test(normalized) || /^[A-Za-z]:\\/.test(normalized);
  if (isWindowsPath) {
    const drive = normalized.slice(0, 2);
    return `${drive}\\`;
  }
  const index = normalized.lastIndexOf('/');
  if (index <= 0) return '/';
  return normalized.slice(0, index) || '/';
}

function normalizeStorageKey(value) {
  return String(value || '').replace(/[\\/]+$/, '') || '';
}

function createStorageRootEntry(root) {
  const path = root?.path || '';
  const label = root?.label || root?.name || storageLabelFromPath(path);
  return {
    id: path || label,
    path,
    name: label,
    label,
    isDirectory: true,
    kind: 'folder',
    extension: '',
  };
}

function normalizeFootageStorageRoots(roots = []) {
  const normalizedRoots = (Array.isArray(roots) ? roots : [])
    .filter((item) => item?.path)
    .map(createStorageRootEntry);
  const systemRoot = normalizedRoots.find((item) => normalizeStorageKey(item.path) === '/');
  return systemRoot ? [systemRoot] : normalizedRoots.slice(0, 1);
}

function isHiddenStorageEntry(entry = {}) {
  const entryName = String(entry?.name || entry?.label || storageLabelFromPath(entry?.path || '') || '').trim();
  return entryName.startsWith('.');
}

function deriveFolderEntries(folderPath, sourceEntries = []) {
  const normalizedFolder = normalizeStorageKey(folderPath);
  const directoryMap = new Map();
  const files = [];

  sourceEntries.forEach((entry, index) => {
    const rawPath = String(entry?.path || entry?.folderPath || '').replace(/\\/g, '/');
    if (!rawPath) return;
    const normalizedPath = normalizeStorageKey(rawPath);
    if (isHiddenStorageEntry(entry)) return;
    if (
      normalizedFolder
      && normalizedPath !== normalizedFolder
      && !normalizedPath.startsWith(`${normalizedFolder}/`)
    ) {
      return;
    }

    const relativePath = normalizedFolder
      ? normalizedPath.slice(normalizedFolder.length).replace(/^\/+/, '')
      : normalizedPath.replace(/^\/+/, '');
    if (!relativePath) return;
    const parts = relativePath.split('/').filter(Boolean);
    if (!parts.length) return;

    if (entry?.isDirectory || parts.length > 1) {
      const folderName = parts[0];
      const folderEntryPath = `${normalizedFolder || ''}/${folderName}`.replace(/\/+/g, '/').replace(/^$/, '/');
      if (!directoryMap.has(folderEntryPath)) {
        directoryMap.set(folderEntryPath, {
          id: folderEntryPath || `folder_${index}`,
          path: folderEntryPath,
          name: folderName,
          label: folderName,
          isDirectory: true,
          kind: 'folder',
          extension: '',
        });
      }
      return;
    }

    files.push({
      ...entry,
      id: entry.id || normalizedPath || `storage_${index}`,
      path: normalizedPath || rawPath,
      label: entry.label || entry.name || storageLabelFromPath(normalizedPath || rawPath),
      name: entry.name || entry.label || storageLabelFromPath(normalizedPath || rawPath),
      isDirectory: false,
      kind: entry.kind || inferBrowserMediaKind(entry.name, normalizedPath || rawPath),
    });
  });

  return [
    ...Array.from(directoryMap.values()).sort((left, right) => String(left.label || left.name || '').localeCompare(String(right.label || right.name || ''))),
    ...files.sort((left, right) => String(left.label || left.name || '').localeCompare(String(right.label || right.name || ''))),
  ];
}

function storageBreadcrumbs(targetPath) {
  if (!targetPath) return [];
  const normalized = String(targetPath).replace(/[\\/]+$/, '') || '/';
  if (normalized === '/') return [{ label: 'Root', path: '/' }];
  if (/^[A-Za-z]:\\?/.test(normalized)) {
    const drive = normalized.slice(0, 2);
    const rest = normalized.slice(2).replace(/^\\+/, '').split('\\').filter(Boolean);
    return [
      { label: drive, path: `${drive}\\` },
      ...rest.map((part, index) => ({
        label: part,
        path: `${drive}\\${rest.slice(0, index + 1).join('\\')}`,
      })),
    ];
  }
  const parts = normalized.split('/').filter(Boolean);
  return [
    { label: 'Root', path: '/' },
    ...parts.map((part, index) => ({
      label: part,
      path: `/${parts.slice(0, index + 1).join('/')}`,
    })),
  ];
}

function MediaStorageTree({
  mediaAssets,
  selectedBin,
  onSelectBin,
  onImportLocalHdd,
  onImportAssets,
  onSelectMedia,
  storageRoots = [],
  onRefreshRoots,
  onRevealPath,
  currentStoragePath = '',
  storageEntries = [],
  storageLoading = false,
  onOpenStoragePath,
  onBackStoragePath,
  onForwardStoragePath,
  onPinStorageEntry,
  onGoUpStoragePath,
  onCreateBin,
  storageHint = null,
  canGoBack = false,
  canGoForward = false,
  pinnedBins = [],
  collapsed = false,
  onToggleCollapsed,
}) {
  const counts = binCountsFromAssets(mediaAssets);
  const localRoots = storageRoots.filter((item) => item.kind !== 'network' && item.kind !== 'cloud');
  const externalRoots = storageRoots.filter((item) => item.kind === 'external' || /volumes|mount|usb/i.test(item.label || ''));
  const smartBins = [
    { id: 'master', label: 'Master', count: counts.all, icon: Database },
    { id: 'all', label: 'All Media', count: counts.all, icon: FolderOpen },
    { id: 'video', label: 'Video', count: counts.video, icon: Film },
    { id: 'audio', label: 'Audio', count: counts.audio, icon: Music2 },
    { id: 'image', label: 'Images', count: counts.image, icon: ImageIcon },
    { id: 'raw', label: 'RAW', count: counts.raw, icon: Layers3 },
    { id: 'lut', label: 'LUTs', count: counts.lut, icon: Palette },
    { id: 'vfx', label: 'VFX Assets', count: counts.vfx, icon: Sparkles },
    { id: 'threeD', label: '3D Assets', count: counts.threeD, icon: FileText },
    { id: 'subtitle', label: 'Subtitles', count: counts.subtitle, icon: FileText },
    { id: 'favorites', label: 'Favorites', count: counts.favorites, icon: Star },
    { id: 'missing', label: 'Missing Media', count: mediaAssets.filter((item) => item.offline).length, icon: AlertTriangle },
    { id: 'proxy', label: 'Proxy Media', count: mediaAssets.filter((item) => item.proxyPath).length, icon: RefreshCw },
  ];

  const explorerRoots = [...localRoots, ...externalRoots.filter((item) => !localRoots.some((root) => root.path === item.path))];
  const matchingRoots = explorerRoots
    .filter((item) => currentStoragePath && currentStoragePath.startsWith(item.path))
    .sort((a, b) => b.path.length - a.path.length);
  const activeRoot = matchingRoots[0] || explorerRoots[0] || null;
  const childDirectories = storageEntries.filter((entry) => entry.isDirectory);
  const branchParts = activeRoot && currentStoragePath.startsWith(activeRoot.path)
    ? currentStoragePath.slice(activeRoot.path.length).split('/').filter(Boolean)
    : [];

  const renderTreeRow = (item, level = 0, active = false, isFolder = true, onOpen) => (
    <button
      key={`${item.path || item.id}_${level}`}
      type="button"
      onClick={onOpen}
      onDoubleClick={onOpen}
      onContextMenu={(event) => {
        event.preventDefault();
        if (item.path && onRevealPath) onRevealPath(item.path);
      }}
      className={`w-full h-7 px-2 text-left flex items-center gap-2 text-[10px] ${
        active ? 'bg-[#23242a] text-[#f5f6fa]' : 'text-[#c6cad1] hover:bg-[#2a2b31] hover:text-[#ffffff]'
      }`}
      style={{ paddingLeft: `${10 + level * 18}px` }}
    >
      <span className="w-3 flex items-center justify-center text-[#aeb3bc]">
        {isFolder ? <ChevronRight size={10} className={active ? 'rotate-90' : ''} /> : null}
      </span>
      <span className="text-[#b8bcc4]">{isFolder ? <Folder size={13} /> : <Film size={12} />}</span>
      <span className="truncate flex-1">{item.label || item.name}</span>
    </button>
  );

  if (collapsed) {
    return (
      <div className="h-full bg-[#0e1012] border-r border-[#202728] flex flex-col items-center py-2 gap-2 overflow-hidden">
        <button type="button" onClick={onToggleCollapsed} className="w-7 h-7 flex items-center justify-center text-[#e4ebea]" title="Expand storage explorer">
          <ChevronRight size={12} />
        </button>
        <div className="w-8 h-8 rounded-[8px] border border-[#262d2f] bg-[#111315] flex items-center justify-center text-[#7dff9c]">
          <HardDrive size={12} />
        </div>
        <div className="w-8 h-8 rounded-[8px] border border-[#262d2f] bg-[#111315] flex items-center justify-center text-[#63d7d0]">
          <Database size={12} />
        </div>
        <button type="button" onClick={onImportLocalHdd} className="w-8 h-8 rounded-[8px] border border-[#7ee0a2] bg-[linear-gradient(180deg,#dffff0_0%,#b8f0cc_100%)] flex items-center justify-center text-[#082017]" title="Import folder">
          <FolderOpen size={12} />
        </button>
      </div>
    );
  }

  return (
    <div className="h-full bg-[#2f3037] border-r border-[#1f2025] flex flex-col overflow-hidden">
      <div className="h-10 border-b border-[#1f2025] flex items-center justify-between px-3 bg-[#2b2c31]">
        <div>
          <div className="text-[#f0f2f6] font-semibold text-[12px]">Media Storage</div>
          <div className="text-[9px] text-[#969ba5] uppercase tracking-[0.18em]">Explorer</div>
        </div>
        <div className="flex items-center gap-1">
          <button type="button" onClick={onRefreshRoots} className="w-7 h-7 flex items-center justify-center text-[#9aa0aa] hover:text-[#f0f2f6]" title="Refresh">
            <RefreshCw size={12} />
          </button>
          <button type="button" onClick={onImportLocalHdd} className="w-7 h-7 flex items-center justify-center text-[#9aa0aa] hover:text-[#f0f2f6]" title="Import folder">
            <FolderOpen size={12} />
          </button>
          <button type="button" onClick={onCreateBin} className="w-7 h-7 flex items-center justify-center text-[#f0f2f6] border border-[#474952] bg-[#35363d]" title="Create Bin">
            <Plus size={12} />
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar flex flex-col">
        <div className="border-b border-[#1f2025] bg-[#31323a]">
          <div className="px-3 py-1.5 text-[10px] font-semibold text-[#f0f2f6] truncate">
            {storageLabelFromPath(currentStoragePath) || 'Storage'}
          </div>
          <div className="px-2 py-1 border-t border-[#444751] flex items-center gap-1.5 bg-[#2c2d33]">
            <button
              type="button"
              onClick={() => onBackStoragePath?.()}
              disabled={!canGoBack}
              className="h-6 px-2 text-[9px] text-[#e4ebea] disabled:opacity-35"
              title="Back"
            >
              <ChevronLeft size={11} />
            </button>
            <button
              type="button"
              onClick={() => onForwardStoragePath?.()}
              disabled={!canGoForward}
              className="h-6 px-2 text-[9px] text-[#e4ebea] disabled:opacity-35"
              title="Forward"
            >
              <ChevronRight size={11} />
            </button>
            <button
              type="button"
              onClick={() => onGoUpStoragePath?.()}
              disabled={!currentStoragePath || currentStoragePath === '/'}
              className="h-6 px-2 text-[9px] text-[#e4ebea] disabled:opacity-40"
            >
              Up
            </button>
          </div>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar bg-[#33333a]">
          {explorerRoots.map((root) => {
            const rootActive = currentStoragePath.startsWith(root.path);
            const isPrimaryActiveRoot = activeRoot?.path === root.path;
            return (
              <div key={root.path}>
                {renderTreeRow(root, 0, rootActive || selectedBin === root.path, true, () => {
                  onSelectBin(root.path);
                  onOpenStoragePath?.(root.path);
                })}
                {isPrimaryActiveRoot && branchParts.map((part, index) => {
                  const partPath = `${activeRoot.path}/${branchParts.slice(0, index + 1).join('/')}`.replace(/\/+/g, '/');
                  const isActivePart = normalizeStorageKey(currentStoragePath) === normalizeStorageKey(partPath);
                  return renderTreeRow(
                    { id: partPath, label: part, path: partPath },
                    index + 1,
                    isActivePart,
                    true,
                    () => {
                      onSelectBin(partPath);
                      onOpenStoragePath?.(partPath);
                    },
                  );
                })}
                {isPrimaryActiveRoot && childDirectories.map((entry) => renderTreeRow(
                  { id: entry.id, label: entry.label, path: entry.path },
                  branchParts.length + 1,
                  selectedBin === entry.path,
                  true,
                  () => {
                    onSelectBin(entry.path);
                    onOpenStoragePath?.(entry.path);
                  },
                ))}
              </div>
            );
          })}

          {storageLoading && (
            <div className="px-3 py-2 text-[10px] text-[#9aa0aa]">Loading...</div>
          )}
        </div>

        <div className="border-t border-[#1f2025] bg-[#2b2c31]">
          <div className="h-8 px-3 flex items-center border-b border-[#1f2025] text-[10px] font-semibold text-[#e7e8ec]">
            Master
          </div>
          <div className="py-1">
            {smartBins.slice(0, 1).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectBin(item.id)}
                className={`w-full h-7 px-3 text-left text-[10px] ${
                  selectedBin === item.id ? 'bg-[#23242a] text-[#f5f6fa]' : 'text-[#c6cad1] hover:bg-[#2a2b31] hover:text-[#ffffff]'
                }`}
              >
                {item.label}
              </button>
            ))}
            <div className="w-full h-7 px-3 text-left text-[10px] text-[#9aa0aa] flex items-center">Reference</div>
          </div>
        </div>
      </div>
    </div>
  );
}

function MediaBrowserGrid({
  selectedMedia,
  mediaAssets,
  selectedBin,
  onSelectMedia,
  onOpenContextMenu,
  onImportLocalHdd,
  onImportDroppedFiles,
  onRefreshRoots,
  onToggleFavorite,
  storageEntries = [],
  currentStoragePath = '',
  onOpenStoragePath,
  storageError = '',
}) {
  const [query, setQuery] = useState('');
  const [viewMode, setViewMode] = useState('grid');
  const [zoom, setZoom] = useState(140);
  const [viewerPlaying, setViewerPlaying] = useState(false);
  const [viewerDuration, setViewerDuration] = useState(0);
  const [viewerTime, setViewerTime] = useState(0);
  const [viewerMuted, setViewerMuted] = useState(false);
  const [viewerVolume, setViewerVolume] = useState(1);
  const [viewerBuffering, setViewerBuffering] = useState(false);
  const [viewerError, setViewerError] = useState('');
  const viewerHostRef = useRef(null);
  const viewerRef = useRef(null);
  const pendingViewerPlayRef = useRef(false);
  const visibleAssets = useMemo(() => {
    const filtered = filterAssetsByBin(mediaAssets, selectedBin);
    if (!query.trim()) return filtered;
    const needle = query.trim().toLowerCase();
    return filtered.filter((item) => resolveMediaSearchText(item).includes(needle));
  }, [mediaAssets, query, selectedBin]);
  const activeAsset = selectedMedia || visibleAssets[0] || mediaAssets[0] || null;
  const title = selectedBin === 'master' ? 'Master' : selectedBin === 'all' ? 'All Media' : selectedBin.charAt(0).toUpperCase() + selectedBin.slice(1);
  const gridTemplateColumns = viewMode === 'grid'
    ? `repeat(auto-fill, minmax(${zoom}px, 1fr))`
    : '1fr';

  const browserItemsAll = useMemo(() => {
    if (storageEntries.length) {
      return storageEntries
        .filter((entry) => {
          if (!query.trim()) return true;
          return `${entry.label || entry.name || ''} ${entry.path || ''}`.toLowerCase().includes(query.trim().toLowerCase());
        })
        .map((entry, index) => ({
          id: entry.id || entry.path || `browser_${index}`,
          name: entry.label || entry.name || 'Untitled',
          kind: entry.isDirectory ? 'folder' : entry.kind || 'video',
          type: entry.isDirectory ? 'folder' : entry.kind || 'video',
          path: entry.path || '',
          folderPath: storageParentPath(entry.path || currentStoragePath) || currentStoragePath,
          resolution: entry.isDirectory ? 'Folder' : '3840 x 2160',
          frameRate: entry.isDirectory ? '' : 24,
          duration: entry.isDirectory ? '' : '00:00:45:08',
          isDirectory: Boolean(entry.isDirectory),
          metadata: {
            codec: entry.isDirectory ? 'Directory' : entry.kind === 'audio' ? 'PCM' : 'H264',
            colorSpace: 'Rec709',
            audioChannels: entry.kind === 'audio' ? 2 : 0,
          },
        }));
    }
    return visibleAssets.map((item) => ({ ...item, isDirectory: false }));
  }, [storageEntries, visibleAssets, query, currentStoragePath]);
  const browserItems = useMemo(
    () => browserItemsAll.slice(0, MAX_BROWSER_RENDER_ITEMS),
    [browserItemsAll],
  );
  const browserItemsHiddenCount = Math.max(0, browserItemsAll.length - browserItems.length);
  const selectedBrowserEntry = browserItems.find(
    (item) => item.id === selectedMedia?.id || (item.path && item.path === selectedMedia?.path),
  );
  const firstPlayableEntry = browserItems.find((item) => !item.isDirectory) || browserItems[0] || null;
  const selectedEntry = storageEntries.length
    ? (selectedBrowserEntry || firstPlayableEntry || null)
    : (activeAsset || browserItems[0] || null);
  const viewerPath = selectedEntry?.path;
  const viewerIsImage = Boolean(viewerPath && isImagePath(viewerPath));
  const viewerIsVideo = Boolean(viewerPath && isVideoPath(viewerPath));
  const viewerIsAudio = Boolean(viewerPath && isAudioPath(viewerPath));
  const viewerSupportsPlayback = viewerIsVideo || viewerIsAudio;
  const viewerSrc = toLocalFileSrc(viewerPath);
  const filmstripItems = visibleAssets.slice(0, 8);

  useEffect(() => {
    const viewer = viewerRef.current;
    setViewerPlaying(false);
    setViewerDuration(0);
    setViewerTime(0);
    setViewerBuffering(false);
    setViewerError('');
    pendingViewerPlayRef.current = false;
    if (!viewer || !viewerSupportsPlayback) return;
    viewer.load();
  }, [viewerSrc, viewerSupportsPlayback]);

  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer || !viewerSupportsPlayback) return;
    viewer.muted = viewerMuted;
    viewer.volume = viewerMuted ? 0 : viewerVolume;
  }, [viewerMuted, viewerVolume, viewerSupportsPlayback]);

  const playViewer = async () => {
    const viewer = viewerRef.current;
    if (!viewer || !viewerSupportsPlayback) return;
    try {
      pendingViewerPlayRef.current = true;
      await viewer.play();
      setViewerPlaying(true);
      setViewerBuffering(false);
    } catch {
      setViewerPlaying(false);
      setViewerBuffering(true);
    }
  };

  const pauseViewer = () => {
    const viewer = viewerRef.current;
    if (!viewer || !viewerSupportsPlayback) return;
    pendingViewerPlayRef.current = false;
    viewer.pause();
    setViewerPlaying(false);
  };

  const stopViewer = () => {
    const viewer = viewerRef.current;
    if (!viewer || !viewerSupportsPlayback) return;
    pendingViewerPlayRef.current = false;
    viewer.pause();
    try {
      viewer.currentTime = 0;
    } catch {
      // ignore
    }
    setViewerPlaying(false);
  };

  const stepViewer = (amount) => {
    const viewer = viewerRef.current;
    if (!viewer || !viewerIsVideo) return;
    pendingViewerPlayRef.current = false;
    viewer.pause();
    const nextTime = Math.max(0, (viewer.currentTime || 0) + amount);
    try {
      viewer.currentTime = nextTime;
    } catch {
      // ignore
    }
    setViewerPlaying(false);
  };

  const seekViewer = (nextTime) => {
    const viewer = viewerRef.current;
    if (!viewer || !viewerSupportsPlayback) return;
    try {
      viewer.currentTime = Number(nextTime);
      setViewerTime(Number(nextTime));
    } catch {
      // ignore
    }
  };

  const formatViewerTime = (seconds) => {
    const safe = Math.max(0, Number(seconds) || 0);
    const hrs = Math.floor(safe / 3600);
    const mins = Math.floor((safe % 3600) / 60);
    const secs = Math.floor(safe % 60);
    return [hrs, mins, secs].map((value) => String(value).padStart(2, '0')).join(':');
  };

  const openViewerFullscreen = async () => {
    if (!viewerHostRef.current?.requestFullscreen) return;
    try {
      await viewerHostRef.current.requestFullscreen();
    } catch {
      // Ignore fullscreen failures in embedded browsers.
    }
  };

  return (
    <div
      className="h-full bg-[#2f3037] flex flex-col overflow-hidden"
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        const files = Array.from(event.dataTransfer?.files || []);
        if (files.length) onImportDroppedFiles?.(files);
      }}
    >
      <div className="h-10 border-b border-[#1f2025] bg-[#2f3037] flex items-center justify-between px-3 text-[10px] text-[#d9dbe1]">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex items-center gap-2">
            <button type="button" className="w-6 h-6 flex items-center justify-center border border-[#494b53] bg-[#2b2c31] text-[#d9dbe1]">
              <ChevronLeft size={11} />
            </button>
            <button type="button" className="w-6 h-6 flex items-center justify-center border border-[#494b53] bg-[#2b2c31] text-[#d9dbe1]">
              <ChevronRight size={11} />
            </button>
          </div>
          <div className="min-w-0 font-semibold truncate">{storageLabelFromPath(currentStoragePath) || title}</div>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-[120px] hidden xl:flex items-center">
            <input
              type="range"
              min="110"
              max="210"
              step="10"
              value={zoom}
              onChange={(event) => setZoom(Number(event.target.value))}
              className="w-full accent-[#aeb0b8]"
            />
          </div>
          <button type="button" onClick={() => setViewMode((value) => (value === 'grid' ? 'list' : 'grid'))} className="w-7 h-7 flex items-center justify-center border border-[#494b53] bg-[#2b2c31] text-[#d9dbe1]">
            {viewMode === 'grid' ? <List size={11} /> : <LayoutGrid size={11} />}
          </button>
          <div className="relative w-[150px]">
            <Search size={10} className="absolute left-2 top-1/2 -translate-y-1/2 text-[#8d9099]" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search"
              className="w-full h-7 pl-6 pr-2 border border-[#494b53] bg-[#24252b] text-[#e4e6eb] outline-none"
            />
          </div>
          <button type="button" onClick={onRefreshRoots} className="h-7 px-3 border border-[#494b53] bg-[#2b2c31] text-[#e4e6eb]">Fit</button>
        </div>
      </div>

      <div className="flex-1 min-h-0 grid grid-rows-[minmax(0,1fr)_118px]">
        <div className="min-h-0 grid grid-cols-[320px_minmax(0,1fr)]">
          <div className="border-r border-[#1f2025] bg-[#2f3037] min-h-0 flex flex-col">
            <div className="px-3 py-2 border-b border-[#1f2025] text-[10px] uppercase tracking-[0.16em] text-[#b4b7bf]">
              Media Browser
            </div>
            {(browserItemsHiddenCount > 0 || storageError) && (
              <div className="px-3 py-2 border-b border-[#1f2025] bg-[#282a31] text-[9px] text-[#b5bac4]">
                {storageError
                  ? `Folder read issue: ${storageError}`
                  : `Showing first ${browserItems.length} items of ${browserItemsAll.length} for smooth browsing`}
              </div>
            )}
            <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-4">
              {browserItems.length === 0 ? (
                <div className="text-[11px] text-[#8d9099]">
                  {currentStoragePath ? 'No supported media in this folder.' : 'No items'}
                </div>
              ) : viewMode === 'list' ? (
                <div className="space-y-1.5">
                  {browserItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        if (item.isDirectory) {
                          onOpenStoragePath?.(item.path);
                          return;
                        }
                        onSelectMedia(item);
                      }}
                      onDoubleClick={() => item.isDirectory && onOpenStoragePath?.(item.path)}
                      onContextMenu={(event) => onOpenContextMenu?.(event, item)}
                      className={`w-full flex items-center gap-2 px-2 py-2 text-left border ${
                        selectedEntry?.id === item.id ? 'bg-[#1f2026] border-[#c86f4b] text-white' : 'bg-[#303038] border-[#3d4048] text-[#d5d8de]'
                      }`}
                    >
                      <div className="w-10 h-10 border border-[#4b4e57] bg-[#24252b] overflow-hidden text-[#d8dce4]">
                        <MediaVisualThumb item={item} iconSize={18} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] truncate">{item.name}</div>
                        <div className="text-[9px] text-[#9397a0] truncate">{item.isDirectory ? 'Folder' : item.path}</div>
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="grid gap-4" style={{ gridTemplateColumns }}>
                  {browserItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        if (item.isDirectory) {
                          onOpenStoragePath?.(item.path);
                          return;
                        }
                        onSelectMedia(item);
                      }}
                      onDoubleClick={() => item.isDirectory && onOpenStoragePath?.(item.path)}
                      onContextMenu={(event) => onOpenContextMenu?.(event, item)}
                      className={`text-left ${selectedEntry?.id === item.id ? 'text-white' : 'text-[#d7dae0]'}`}
                    >
                      <div className={`aspect-[16/10] border ${selectedEntry?.id === item.id ? 'border-[#d2744e] bg-[#24252b]' : 'border-[#4a4d56] bg-[#2c2d33]'} flex items-center justify-center overflow-hidden`}>
                        <MediaVisualThumb
                          item={item}
                          label={item.kind === 'image' ? 'IMAGE' : item.path && isVideoPath(item.path) ? 'VIDEO' : ''}
                          iconSize={24}
                        />
                      </div>
                      <div className="mt-2 text-[10px] truncate">{item.name}</div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="min-h-0 flex flex-col bg-[#2f3037]">
            <div className="h-8 border-b border-[#1f2025] bg-[#2b2c31] flex items-center justify-between px-3 text-[10px] text-[#eceef3]">
              <div className="truncate">{selectedEntry?.name || 'Viewer'}</div>
              <div className="font-semibold">{selectedEntry?.duration || '00:00:00:06'}</div>
            </div>
            <div className="flex-1 min-h-0 bg-[#2f3037] p-4">
              <div ref={viewerHostRef} className="w-full h-full border border-[#3b3d43] bg-black relative overflow-hidden flex items-center justify-center">
                {selectedEntry ? (
                  viewerIsImage ? (
                    <img src={viewerSrc} alt={selectedEntry.name} className="w-full h-full object-contain bg-black" />
                  ) : viewerIsVideo ? (
                    <video
                      ref={viewerRef}
                      src={viewerSrc}
                      className="w-full h-full object-contain bg-black"
                      playsInline
                      preload="auto"
                      controls={false}
                      muted={viewerMuted}
                      onCanPlay={() => {
                        setViewerError('');
                        setViewerBuffering(false);
                        if (pendingViewerPlayRef.current) {
                          playViewer();
                        }
                      }}
                      onPlay={() => setViewerPlaying(true)}
                      onPause={() => setViewerPlaying(false)}
                      onEnded={() => setViewerPlaying(false)}
                      onWaiting={() => setViewerBuffering(true)}
                      onError={() => {
                        setViewerError('Preview unavailable');
                        setViewerBuffering(false);
                        setViewerPlaying(false);
                      }}
                      onLoadedMetadata={(event) => {
                        setViewerDuration(event.currentTarget.duration || 0);
                        setViewerTime(event.currentTarget.currentTime || 0);
                      }}
                      onTimeUpdate={(event) => {
                        setViewerTime(event.currentTarget.currentTime || 0);
                      }}
                      onDoubleClick={() => {
                        if (viewerPlaying) {
                          pauseViewer();
                        } else {
                          playViewer();
                        }
                      }}
                    />
                  ) : viewerIsAudio ? (
                    <div className="w-full h-full flex flex-col items-center justify-center gap-5 bg-[linear-gradient(180deg,#0c0f12_0%,#171b20_100%)] px-6">
                      <audio
                        ref={viewerRef}
                        src={viewerSrc}
                        preload="auto"
                        muted={viewerMuted}
                        className="hidden"
                        onCanPlay={() => {
                          setViewerError('');
                          setViewerBuffering(false);
                          if (pendingViewerPlayRef.current) {
                            playViewer();
                          }
                        }}
                        onPlay={() => setViewerPlaying(true)}
                        onPause={() => setViewerPlaying(false)}
                        onEnded={() => setViewerPlaying(false)}
                        onWaiting={() => setViewerBuffering(true)}
                        onError={() => {
                          setViewerError('Audio preview unavailable');
                          setViewerBuffering(false);
                          setViewerPlaying(false);
                        }}
                        onLoadedMetadata={(event) => {
                          setViewerDuration(event.currentTarget.duration || 0);
                          setViewerTime(event.currentTarget.currentTime || 0);
                        }}
                        onTimeUpdate={(event) => {
                          setViewerTime(event.currentTarget.currentTime || 0);
                        }}
                      />
                      <div className="w-[88px] h-[88px] rounded-full border border-[#39404c] bg-[#202631] flex items-center justify-center text-[#d8dfeb]">
                        <Music2 size={34} />
                      </div>
                      <div className="text-center">
                        <div className="text-[#f1f4fa] text-[18px] font-semibold">{selectedEntry.name}</div>
                        <div className="text-[#8f97a4] text-[11px] mt-1">Audio Preview</div>
                      </div>
                    </div>
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[#aeb3ba] text-[18px] tracking-[0.2em]">
                      {selectedEntry.name}
                    </div>
                  )
                ) : (
                  <div className="text-[#888c96] text-[12px]">No clip selected</div>
                )}
                {(viewerBuffering || viewerError) && viewerSupportsPlayback && (
                  <div className="absolute left-3 top-3 rounded-sm border border-[#4a4d56] bg-black/72 px-2 py-1 text-[10px] text-[#e4e6eb]">
                    {viewerError || 'Buffering preview...'}
                  </div>
                )}
              </div>
            </div>
            <div className="h-[86px] border-t border-[#1f2025] bg-[#2b2c31] px-4 py-3">
              {viewerSupportsPlayback && (
                <input
                  type="range"
                  min="0"
                  max={viewerDuration || 0}
                  step="0.01"
                  value={Math.min(viewerTime, viewerDuration || 0)}
                  onChange={(event) => seekViewer(event.target.value)}
                  className="w-full mb-3 accent-[#cfd4de]"
                />
              )}
              <div className="flex items-center justify-between text-[#d8dbe1]">
                <div className="flex items-center gap-3 text-[10px]">
                  <button type="button" onClick={() => stepViewer(-1 / 24)} className="w-6 h-6 flex items-center justify-center">◀</button>
                  <button type="button" onClick={stopViewer} className="w-6 h-6 flex items-center justify-center">■</button>
                  <button type="button" onClick={() => (viewerPlaying ? pauseViewer() : playViewer())} className="w-6 h-6 flex items-center justify-center">{viewerPlaying ? '❚❚' : '▶'}</button>
                  <button type="button" onClick={() => stepViewer(1 / 24)} className="w-6 h-6 flex items-center justify-center">▶|</button>
                </div>
                <div className="flex items-center gap-2 text-[10px]">
                  {viewerSupportsPlayback && (
                    <div className="px-2 text-[#cfd4de]">{formatViewerTime(viewerTime)} / {formatViewerTime(viewerDuration)}</div>
                  )}
                  {viewerSupportsPlayback && (
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.01"
                      value={viewerMuted ? 0 : viewerVolume}
                      onChange={(event) => {
                        const nextVolume = Number(event.target.value);
                        setViewerVolume(nextVolume);
                        setViewerMuted(nextVolume <= 0.01);
                      }}
                      className="w-20 accent-[#cfd4de]"
                    />
                  )}
                  <button type="button" onClick={() => setViewerMuted((value) => !value)} className="h-6 px-2 border border-[#4a4d56] bg-[#2f3036]">
                    {viewerMuted ? 'Muted' : 'Audio'}
                  </button>
                  <button type="button" className="w-6 h-6 border border-[#4a4d56] bg-[#2f3036] flex items-center justify-center">
                    <LayoutGrid size={10} />
                  </button>
                  <button type="button" className="w-6 h-6 border border-[#4a4d56] bg-[#2f3036] flex items-center justify-center">
                    <List size={10} />
                  </button>
                  <button type="button" onClick={openViewerFullscreen} className="h-6 px-2 border border-[#4a4d56] bg-[#2f3036]">Full</button>
                  <button type="button" onClick={onImportLocalHdd} className="h-6 px-2 border border-[#4a4d56] bg-[#2f3036]">Import</button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="border-t border-[#1f2025] bg-[#2f3037] grid grid-cols-[280px_minmax(0,1fr)]">
          <div className="border-r border-[#1f2025]">
            <div className="h-8 px-3 flex items-center border-b border-[#1f2025] text-[10px] font-semibold text-[#e7e8ec]">Master</div>
            <div className="p-3 text-[10px] text-[#d2d4da] space-y-2">
              <div className="font-semibold">Master</div>
              <div className="text-[#959aa3]">Reference</div>
            </div>
          </div>
          <div className="p-3 overflow-x-auto custom-scrollbar">
            <div className="flex items-start gap-3 min-w-max">
              {filmstripItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectMedia(item)}
                  className={`w-[86px] text-left ${selectedEntry?.id === item.id ? 'text-white' : 'text-[#d0d4dc]'}`}
                >
                  <div className={`aspect-[16/9] border ${selectedEntry?.id === item.id ? 'border-[#d2744e] bg-[#24252b]' : 'border-[#4b4e57] bg-[#2c2d33]'} overflow-hidden`}>
                    <MediaVisualThumb item={item} iconSize={18} />
                  </div>
                  <div className="mt-1 text-[10px] truncate">{item.name}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function MediaInfoPanel({ selectedMedia, onRevealPath, collapsed = false, onToggleCollapsed }) {
  const media = selectedMedia || null;
  const [tab, setTab] = useState('Metadata');
  const tabs = ['Audio', 'Metadata', 'Inspector', 'Capture'];
  const fieldRows = [
    ['Media ID', media?.id || '—'],
    ['Name', media?.name || 'No clip selected'],
    ['Kind', media ? mediaKind(media) : '—'],
    ['Category', media?.category || media?.aiMetadata?.category || '—'],
    ['Path', media?.path || media?.folderPath || 'Linked media'],
    ['Resolution', media?.resolution || media?.res || '—'],
    ['FPS', media?.frameRate || media?.fps ? `${media.frameRate || media.fps} fps` : '—'],
    ['Codec', media?.metadata?.codec || '—'],
    ['Color Space', media?.metadata?.colorSpace || 'Rec709'],
    ['Audio Channels', media?.metadata?.audioChannels ?? '—'],
    ['Duration', media?.duration || '00:00:10:00'],
    ['AI Tags', media?.aiMetadata?.keywords?.slice(0, 5)?.join(', ') || media?.tags?.slice(0, 5)?.join(', ') || '—'],
    ['Shared With', media?.linkedModules?.slice(0, 5)?.join(', ') || '—'],
  ];

  if (collapsed) {
    return (
      <div className="h-full bg-[#0f1112] border-l border-[#202728] flex flex-col items-center py-2 gap-2 overflow-hidden">
        <button type="button" onClick={onToggleCollapsed} className="w-7 h-7 flex items-center justify-center text-[#e4ebea]" title="Expand inspector">
          <ChevronLeft size={12} />
        </button>
        <div className="w-8 h-8 rounded-[8px] border border-[#262d2f] bg-[#111315] flex items-center justify-center text-[#63d7d0]">
          <Info size={12} />
        </div>
        <div className="w-8 h-8 rounded-[8px] border border-[#262d2f] bg-[#111315] flex items-center justify-center text-[#7dff9c]">
          <Database size={12} />
        </div>
      </div>
    );
  }

  return (
    <div className="h-full bg-[#2f3037] border-l border-[#1f2025] flex flex-col overflow-hidden">
      <div className="h-10 border-b border-[#1f2025] flex items-center gap-0 bg-[#26272d]">
        {tabs.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setTab(item)}
            className={`flex-1 h-full text-[10px] border-r border-[#1f2025] ${
              tab === item ? 'bg-[#33343b] text-[#f0f2f6]' : 'text-[#a7adb7] hover:text-[#f0f2f6]'
            }`}
          >
            {item}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar">
        <div className="px-3 py-2 border-b border-[#1f2025] text-[11px] font-semibold text-[#f0f2f6]">
          {media?.name || 'No clip selected'}
        </div>

        {tab === 'Audio' && (
          <div className="p-3 space-y-3 text-[10px]">
            <div className="text-[#f0f2f6] font-medium">Embedded Audio</div>
            <div className="space-y-2">
              <div className="flex items-center justify-between border border-[#474952] bg-[#35363d] px-2 py-2">
                <span className="text-[#aeb4be]">Audio Channels</span>
                <span className="text-[#f0f2f6]">{media?.metadata?.audioChannels ?? 0}</span>
              </div>
              <div className="flex items-center justify-between border border-[#474952] bg-[#35363d] px-2 py-2">
                <span className="text-[#aeb4be]">Status</span>
                <span className="text-[#f0f2f6]">{media?.metadata?.audioChannels ? 'Embedded' : 'No Audio'}</span>
              </div>
            </div>
          </div>
        )}

        {tab === 'Metadata' && (
          <div className="p-0">
            <div className="h-8 px-3 border-b border-[#1f2025] flex items-center justify-between text-[10px] text-[#f0f2f6]">
              <span>Metadata</span>
              <span>Media Pool</span>
            </div>
            <div className="p-3 space-y-2 text-[10px]">
              {fieldRows.map(([label, value]) => (
                <div key={label} className="flex items-center justify-between gap-3 border border-[#474952] bg-[#35363d] px-2 py-2">
                  <span className="text-[#aeb4be]">{label}</span>
                  <span className="text-[#f0f2f6] truncate text-right">{value}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'Inspector' && (
          <div className="p-3 space-y-2 text-[10px]">
            <div className="text-[#f0f2f6] font-medium">Clip Details</div>
            {[
              ['Start TC', '00:00:00:00'],
              ['End TC', media?.duration || '00:00:45:08'],
              ['Start Frame', '0'],
              ['End Frame', '1087'],
              ['Frames', '1088'],
              ['Shot Frame Rate', `${media?.frameRate || media?.fps || 24}.000`],
              ['Bit Depth', '8'],
              ['Field Dominance', 'Progressive'],
            ].map(([label, value]) => (
              <div key={label} className="flex items-center justify-between gap-3 border border-[#474952] bg-[#35363d] px-2 py-2">
                <span className="text-[#aeb4be]">{label}</span>
                <span className="text-[#f0f2f6]">{value}</span>
              </div>
            ))}
          </div>
        )}

        {tab === 'Capture' && (
          <div className="p-3 space-y-3 text-[10px]">
            <div className="text-[#f0f2f6] font-medium">Storage</div>
            <div className="space-y-2">
              <div className="flex items-center justify-between border border-[#474952] bg-[#35363d] px-2 py-2">
                <span className="text-[#aeb4be]">Folder</span>
                <span className="text-[#f0f2f6] truncate">{media?.folderPath || media?.path || 'Local Storage'}</span>
              </div>
              <div className="flex items-center justify-between border border-[#474952] bg-[#35363d] px-2 py-2">
                <span className="text-[#aeb4be]">Codec</span>
                <span className="text-[#f0f2f6]">{media?.metadata?.codec || 'VP9'}</span>
              </div>
              <div className="flex items-center justify-between border border-[#474952] bg-[#35363d] px-2 py-2">
                <span className="text-[#aeb4be]">Color Space</span>
                <span className="text-[#f0f2f6]">{media?.metadata?.colorSpace || 'Rec709'}</span>
              </div>
            </div>
            {media?.path && (
              <button type="button" onClick={() => onRevealPath?.(media.path)} className="w-full h-8 border border-[#474952] bg-[#35363d] text-[#f0f2f6]">
                Reveal in Explorer
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function FootageWorkspace({
  selectedMedia,
  onSelectMedia,
  onImportAssets,
  onImportDroppedFiles,
  mediaWidth,
  inspectorWidth,
  isMediaCollapsed,
  isInspectorCollapsed,
  onToggleMediaCollapsed,
  onToggleInspectorCollapsed,
  onResizeMedia,
  onResizeInspector,
  mediaAssets = [],
  onImportLocalHdd,
  onRefreshRoots,
  onRevealPath,
  onToggleFavorite,
  storageHint = null,
}) {
  const [contextMenu, setContextMenu] = useState(null);
  const [selectedBin, setSelectedBin] = useState('master');
  const [storageRoots, setStorageRoots] = useState([]);
  const [currentStoragePath, setCurrentStoragePath] = useState('');
  const [storageEntries, setStorageEntries] = useState([]);
  const [storageLoading, setStorageLoading] = useState(false);
  const [storageError, setStorageError] = useState('');
  const [storageHistory, setStorageHistory] = useState([]);
  const [storageHistoryIndex, setStorageHistoryIndex] = useState(-1);
  const [pinnedBins, setPinnedBins] = useState([]);
  const [rebootToken, setRebootToken] = useState(0);

  const visibleAssets = useMemo(() => filterAssetsByBin(mediaAssets, selectedBin), [mediaAssets, selectedBin]);
  const activeMedia = selectedMedia || visibleAssets[0] || mediaAssets[0] || null;

  const openContextMenu = (event, item) => {
    event.preventDefault();
    setContextMenu({ x: event.clientX, y: event.clientY, item });
  };

  const closeContextMenu = () => setContextMenu(null);

  const buildBrowserFallbackEntries = (folderPath) => {
    const normalizedFolder = normalizeStorageKey(folderPath);
    const hintPath = normalizeStorageKey(storageHint?.path);

    const sourceEntries = Array.isArray(storageHint?.entries) && storageHint.entries.length
      ? storageHint.entries
      : mediaAssets.map((asset) => ({
          id: asset.id,
          path: asset.path || asset.folderPath || asset.name,
          name: asset.name,
          label: asset.label || asset.name,
          isDirectory: false,
          kind: mediaKind(asset),
          extension: asset.extension || String(asset.path || '').split('.').pop() || '',
        }));

    if (!normalizedFolder || normalizedFolder === '/' || normalizedFolder === '/Volumes') {
      const rootEntries = Array.isArray(storageRoots) && storageRoots.length
        ? storageRoots
            .filter((entry) => entry?.path)
            .map((entry) => ({
              id: entry.id || entry.path,
              path: entry.path,
              name: entry.label || entry.name || storageLabelFromPath(entry.path),
              label: entry.label || entry.name || storageLabelFromPath(entry.path),
              isDirectory: true,
              kind: 'folder',
              extension: '',
              detail: entry.detail || 'Mounted storage',
            }))
        : [];
      if (rootEntries.length) {
        return rootEntries;
      }
      if (normalizedFolder === '/Volumes') {
        return [{
          id: 'browser_external_folder_picker',
          path: 'browser://pick-folder',
          name: 'Open External Folder',
          label: 'Open External Folder',
          isDirectory: false,
          requiresPicker: true,
          kind: 'folder',
          extension: '',
        }];
      }
      if (!normalizedFolder || normalizedFolder === '/') {
        return [
          { id: '/Volumes', path: '/Volumes', name: 'External SSD', label: 'External SSD', isDirectory: true, kind: 'folder', extension: '' },
          { id: '/Users', path: '/Users', name: 'Users', label: 'Users', isDirectory: true, kind: 'folder', extension: '' },
        ];
      }
      return sourceEntries;
    }

    if (hintPath && (hintPath === normalizedFolder || hintPath.startsWith(normalizedFolder) || normalizedFolder.startsWith(hintPath))) {
      return sourceEntries.filter((entry) => normalizeStorageKey(entry.path || entry.folderPath || '').startsWith(normalizedFolder));
    }

    return sourceEntries.filter((entry) => normalizeStorageKey(entry.path || entry.folderPath || '').startsWith(normalizedFolder));
  };

  const refreshStorageRoots = async () => {
    const roots = await onRefreshRoots?.();
    if (Array.isArray(roots)) {
      setStorageRoots(roots);
      return roots;
    }
    if (storageHint?.path) {
      const browserRoots = [{
        id: storageHint.path,
        path: storageHint.path,
        label: storageLabelFromPath(storageHint.path),
        name: storageLabelFromPath(storageHint.path),
        detail: 'Browser imported folder',
        icon: FolderOpen,
      }];
      setStorageRoots(browserRoots);
      return browserRoots;
    }
    return [];
  };

  const loadStorageEntries = async (folderPath, options = {}) => {
    const resolvedPath = folderPath || '';
    if (!resolvedPath) {
      setCurrentStoragePath('');
      setStorageEntries([]);
      return [];
    }

    setStorageLoading(true);
    try {
      let entries = [];
      if (window.cinenoxDesktop?.listFolderEntries) {
        const result = await window.cinenoxDesktop.listFolderEntries(resolvedPath);
        entries = Array.isArray(result?.entries) ? result.entries : [];
        setStorageError(result?.error || '');
        if (!entries.length && result?.error) {
          entries = buildBrowserFallbackEntries(resolvedPath);
        }
      } else {
        entries = buildBrowserFallbackEntries(resolvedPath);
        setStorageError('');
      }
      if (!options.silent) {
        setCurrentStoragePath(resolvedPath);
        setStorageEntries(entries);
      }
      return entries;
    } finally {
      setStorageLoading(false);
    }
  };

  const openStoragePath = async (folderPath) => {
    if (!folderPath) return [];
    setSelectedBin(folderPath);
    const entries = await loadStorageEntries(folderPath);
    setStorageHistory((prev) => {
      const current = prev[storageHistoryIndex];
      if (current === folderPath) return prev;
      const next = [...prev.slice(0, storageHistoryIndex + 1), folderPath];
      setStorageHistoryIndex(next.length - 1);
      return next;
    });
    return entries;
  };

  const goBackStoragePath = () => {
    if (storageHistoryIndex <= 0) return;
    const nextIndex = storageHistoryIndex - 1;
    const nextPath = storageHistory[nextIndex];
    if (!nextPath) return;
    setStorageHistoryIndex(nextIndex);
    setSelectedBin(nextPath);
    loadStorageEntries(nextPath);
  };

  const goForwardStoragePath = () => {
    if (storageHistoryIndex >= storageHistory.length - 1) return;
    const nextIndex = storageHistoryIndex + 1;
    const nextPath = storageHistory[nextIndex];
    if (!nextPath) return;
    setStorageHistoryIndex(nextIndex);
    setSelectedBin(nextPath);
    loadStorageEntries(nextPath);
  };

  const pinStorageEntry = async (entry) => {
    if (!entry?.path) return [];
    const pinId = entry.path;
    const pinLabel = storageLabelFromPath(entry.path);
    const alreadyPinned = pinnedBins.some((item) => item.id === pinId);

    let importedAssets = [];
    if (entry.isDirectory) {
      const result = await window.cinenoxDesktop?.scanMediaFolder?.(entry.path);
      importedAssets = normalizeImportedFiles(result?.folderPath || entry.path, result?.files || []);
    } else {
      importedAssets = normalizeImportedFiles(storageParentPath(entry.path), [
        {
          path: entry.path,
          name: entry.name || storageLabelFromPath(entry.path),
          kind: entry.kind === 'unknown' ? 'video' : entry.kind,
          relativePath: entry.name || storageLabelFromPath(entry.path),
        },
      ]);
    }

    if (importedAssets.length) {
      onSelectMedia?.(importedAssets[0]);
      onImportAssets?.(importedAssets);
    }

    if (!alreadyPinned) {
      setPinnedBins((prev) => [...prev, { id: pinId, label: pinLabel, path: entry.path, count: 0 }]);
    }

    setSelectedBin(pinId);
    return importedAssets;
  };

  useEffect(() => {
    let mounted = true;
    const loadRoots = async () => {
      const roots = await refreshStorageRoots();
      if (!mounted) return;
      setStorageRoots(Array.isArray(roots) ? roots : []);
      const firstRoot = Array.isArray(roots)
        ? roots.find((item) => item?.kind === 'external' && item?.path)
          || roots.find((item) => item?.path === '/Users/umstevansathish')
          || roots.find((item) => item?.path)
        : null;
      if (firstRoot?.path && !currentStoragePath) {
        await loadStorageEntries(firstRoot.path);
        setSelectedBin(firstRoot.path);
        setStorageHistory([firstRoot.path]);
        setStorageHistoryIndex(0);
      }
    };
    loadRoots();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!storageHint?.path) return;
    setCurrentStoragePath(storageHint.path);
    setStorageEntries(Array.isArray(storageHint.entries) ? storageHint.entries : []);
    setSelectedBin(storageHint.path);
    setStorageHistory([storageHint.path]);
    setStorageHistoryIndex(0);
  }, [storageHint]);

  useEffect(() => {
    if (!currentStoragePath || !storageRoots.length) return;
    const knownRoot = storageRoots.find((item) => currentStoragePath.startsWith(item.path));
    if (!knownRoot && storageRoots[0]?.path) {
      loadStorageEntries(storageRoots[0].path);
    }
  }, [currentStoragePath, storageRoots]);

  useEffect(() => {
    const close = () => setContextMenu(null);
    window.addEventListener('click', close);
    window.addEventListener('scroll', close, true);
    window.addEventListener('keydown', close);
    return () => {
      window.removeEventListener('click', close);
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('keydown', close);
    };
  }, []);

  const storageAction = async (item, action) => {
    if (!item) return;
    if (action === 'favorite') {
      onToggleFavorite?.(item.id);
    }
    if (action === 'reveal') {
      await onRevealPath?.(item.path || item.folderPath);
    }
    if (action === 'refresh' || action === 'rescan') {
      await refreshStorageRoots();
    }
    if (action === 'import') {
      if (item.isDirectory) {
        await pinStorageEntry(item);
      } else {
        await pinStorageEntry(item);
      }
    }
    closeContextMenu();
  };

  const createBinFromCurrentStorage = async () => {
    if (currentStoragePath) {
      await pinStorageEntry({
        id: currentStoragePath,
        path: currentStoragePath,
        name: storageLabelFromPath(currentStoragePath),
        label: storageLabelFromPath(currentStoragePath),
        isDirectory: true,
        kind: 'folder',
      });
      return;
    }

    if (storageHint?.path) {
      await pinStorageEntry({
        id: storageHint.path,
        path: storageHint.path,
        name: storageLabelFromPath(storageHint.path),
        label: storageLabelFromPath(storageHint.path),
        isDirectory: true,
        kind: 'folder',
      });
      return;
    }

    onImportLocalHdd?.();
  };

  useEffect(() => {
    if (!pinnedBins.length) return;
    setPinnedBins((prev) => prev.map((item) => ({
      ...item,
      count: filterAssetsByBin(mediaAssets, item.id).length,
    })));
  }, [mediaAssets, pinnedBins.length]);

  const selectedCount = visibleAssets.length;

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-[#090b0c]">
      <div className="h-10 border-b border-[#22272a] bg-[#0f1213] flex items-center justify-between px-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button type="button" className="w-7 h-7 flex items-center justify-center rounded-[4px] text-[#8a9494] hover:text-[#e4ebea]" onClick={onToggleMediaCollapsed} title="Toggle Storage Explorer">
            <ChevronDown size={14} />
          </button>
          <div className="flex items-center gap-2 border-r border-[#2a2e30] pr-4 min-w-0">
            <span className="text-[#e4ebea] font-semibold">Media</span>
          </div>
          <div className="text-[10px] text-[#8a9494] truncate">{mediaAssets.length} assets · {selectedCount} in view</div>
        </div>
      </div>

      <div className="flex-1 min-h-0 grid overflow-hidden" style={{ gridTemplateColumns: `${isMediaCollapsed ? 48 : mediaWidth}px minmax(0, 1fr) ${isInspectorCollapsed ? 0 : inspectorWidth}px` }}>
        <div className="min-h-0 min-w-0" style={{ gridColumn: '1', gridRow: '1' }}>
          <MediaStorageTree
            mediaAssets={mediaAssets}
            selectedBin={selectedBin}
            onSelectBin={setSelectedBin}
            onImportLocalHdd={onImportLocalHdd}
            onImportAssets={onImportAssets}
            onSelectMedia={onSelectMedia}
            storageRoots={storageRoots}
            onRefreshRoots={refreshStorageRoots}
            onOpenStoragePath={openStoragePath}
            onBackStoragePath={goBackStoragePath}
            onForwardStoragePath={goForwardStoragePath}
            onRevealPath={onRevealPath}
            currentStoragePath={currentStoragePath}
            storageEntries={storageEntries}
            storageLoading={storageLoading}
            onPinStorageEntry={pinStorageEntry}
            onGoUpStoragePath={() => {
              const parentPath = storageParentPath(currentStoragePath);
              if (parentPath) openStoragePath(parentPath);
            }}
            onCreateBin={createBinFromCurrentStorage}
            storageHint={storageHint}
            canGoBack={storageHistoryIndex > 0}
            canGoForward={storageHistoryIndex >= 0 && storageHistoryIndex < storageHistory.length - 1}
            pinnedBins={pinnedBins.map((item) => ({
              ...item,
              count: filterAssetsByBin(mediaAssets, item.id).length,
            }))}
            collapsed={isMediaCollapsed}
            onToggleCollapsed={onToggleMediaCollapsed}
          />
        </div>

        <button
          type="button"
          aria-label="Resize storage panel"
          onPointerDown={onResizeMedia}
          className="relative w-[12px] -mx-[5px] shrink-0 cursor-col-resize bg-transparent opacity-0"
        />

        <div className="min-w-0 min-h-0 flex flex-col overflow-hidden border-l border-r border-[#202728]" style={{ gridColumn: '2', gridRow: '1' }}>
          <MediaBrowserGrid
            selectedMedia={activeMedia}
            mediaAssets={mediaAssets}
            selectedBin={selectedBin}
            onSelectMedia={onSelectMedia}
            onOpenContextMenu={openContextMenu}
            onImportLocalHdd={onImportLocalHdd}
            onImportDroppedFiles={onImportDroppedFiles}
            onRefreshRoots={refreshStorageRoots}
            onToggleFavorite={onToggleFavorite}
            storageEntries={storageEntries}
            currentStoragePath={currentStoragePath}
            onOpenStoragePath={openStoragePath}
            storageError={storageError}
          />
          {contextMenu && (
            <div
              className="fixed z-[220] w-[260px] overflow-hidden rounded-[6px] border border-[#24282b] bg-[#101214] text-[10px] text-[#d7dcde] shadow-none"
              style={{ left: contextMenu.x, top: contextMenu.y }}
            >
              {[
                { label: 'Add into Media Pool', action: 'import', active: true },
                { label: 'Add Favorite', action: 'favorite', active: true },
                { label: 'Rescan', action: 'rescan', active: false },
                { label: 'Refresh', action: 'refresh', active: false },
                { label: 'Reveal in Explorer', action: 'reveal', active: false },
              ].map((option) => (
                <button
                  key={option.label}
                  type="button"
                  onClick={() => storageAction(contextMenu.item, option.action)}
                  className={`w-full border-b border-[#202428] px-3 py-1.5 text-left tracking-[0.02em] last:border-b-0 ${
                    option.active
                      ? 'bg-[#15191a] text-[#edf1f1]'
                      : 'text-[#bfc5c8] hover:bg-[#14171a] hover:text-[#edf1f1]'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {!isInspectorCollapsed && (
          <>
            <button
              type="button"
              aria-label="Resize inspector panel"
              onPointerDown={onResizeInspector}
              className="relative w-[12px] -mx-[5px] shrink-0 cursor-col-resize bg-transparent opacity-0"
            />

            <div className="min-h-0 min-w-0" style={{ gridColumn: '3', gridRow: '1' }}>
              <MediaInfoPanel
                selectedMedia={activeMedia}
                onRevealPath={onRevealPath}
                collapsed={isInspectorCollapsed}
                onToggleCollapsed={onToggleInspectorCollapsed}
              />
            </div>
          </>
        )}
      </div>

    </div>
  );
}

const AI_PROXY_FORMATS = proxyVideoExtensions;
const AI_PROXY_CODECS = proxyCodecs;
const AI_PROXY_RESOLUTIONS = proxyResolutions;
const AI_PROXY_LUTS = proxyLuts;
const AI_PROXY_BIN_FOLDERS = [
  { id: 'all', label: 'All', types: ['video', 'audio', 'image'], level: 1 },
  { id: 'video', label: 'Video', types: ['video'], level: 1 },
  { id: 'audio', label: 'Audio', types: ['audio'], level: 1 },
  { id: 'image', label: 'Image', types: ['image'], level: 1 },
  { id: 'favorites', label: 'Favorites', types: ['video', 'audio', 'image'], level: 1 },
];

function AIProxyWorkspace({ selectedMedia, mediaAssets = [] }) {
  const sourceMedia = selectedMedia || mediaAssets[0] || null;
  const [poolSelection, setPoolSelection] = useState(sourceMedia);
  const [selectedBin, setSelectedBin] = useState('all');
  const [isBinOpen, setIsBinOpen] = useState(true);
  const [codec, setCodec] = useState('H264');
  const [resolution, setResolution] = useState('Original');
  const [bitrate, setBitrate] = useState('8M');
  const [lut, setLut] = useState('Midnight Teal');
  const [parallel, setParallel] = useState(3);
  const [renderState, setRenderState] = useState('Ready');
  const [completedCount, setCompletedCount] = useState(0);
  const [burnIn, setBurnIn] = useState({
    fileName: true,
    extension: true,
    cameraLabel: true,
    customText: true,
    timecode: false,
    letterbox: false,
  });

  const sourcePath = '/Master';
  const outputPath = '/Proxy';
  const demoSources = useMemo(() => createDemoProxySources(mediaAssets, sourcePath), [mediaAssets]);
  const mediaPoolItems = useMemo(() => {
    const bin = AI_PROXY_BIN_FOLDERS.find((item) => item.id === selectedBin) || AI_PROXY_BIN_FOLDERS[0];
    return mediaAssets.filter((item) => bin.types.includes(mediaKind(item)));
  }, [mediaAssets, selectedBin]);
  const binCounts = useMemo(() => ({
    all: mediaAssets.length,
    video: mediaAssets.filter((item) => mediaKind(item) === 'video').length,
    audio: mediaAssets.filter((item) => mediaKind(item) === 'audio').length,
    image: mediaAssets.filter((item) => mediaKind(item) === 'image').length,
    favorites: mediaAssets.filter((item) => item.favorite).length,
  }), [mediaAssets]);
  const overlayOptions = useMemo(() => ({
    enabled: burnIn.fileName || burnIn.extension || burnIn.cameraLabel || burnIn.customText || burnIn.timecode || burnIn.letterbox,
    includeFileName: burnIn.fileName,
    includeExtension: burnIn.extension,
    includeCameraFormat: burnIn.cameraLabel,
    includeTimecode: burnIn.timecode,
    includeLetterbox: burnIn.letterbox,
    customText: burnIn.customText ? 'CiNENOX Proxy' : '',
  }), [burnIn]);

  const proxyPlan = useMemo(() => createProxyPlan({
    sources: demoSources,
    sourceRoot: sourcePath,
    destinationRoot: outputPath,
    codec,
    bitrate,
    resolution,
    overlay: overlayOptions,
    lut,
  }), [bitrate, codec, demoSources, lut, overlayOptions, resolution]);

  useEffect(() => {
    const nextSelection = mediaPoolItems.find((item) => item.id === sourceMedia?.id) || mediaPoolItems[0] || sourceMedia || null;
    setPoolSelection(nextSelection);
  }, [mediaPoolItems, sourceMedia]);

  const progressValue = planProgress(proxyPlan, completedCount);
  const queueItems = proxyPlan.map((item, index) => ({
    name: item.outputName,
    sourceName: item.source.originalName,
    outputPath: item.outputPath,
    status: index < completedCount ? 'Done' : renderState === 'Rendering' && index === completedCount ? 'Rendering' : 'Queued',
    progress: index < completedCount ? 100 : renderState === 'Rendering' && index === completedCount ? 63 : 0,
  }));

  const supportedFolders = [
    { label: 'Master Media Folder', value: sourcePath },
    { label: 'Proxy Output Folder', value: outputPath },
    { label: 'Folder Structure', value: 'Preserve hierarchy exactly' },
  ];

  const activeBin = AI_PROXY_BIN_FOLDERS.find((bin) => bin.id === selectedBin) || AI_PROXY_BIN_FOLDERS[0];

  const buildProxyPlan = () => {
    setCompletedCount(0);
    setRenderState(`Plan ready: ${proxyPlan.length} clips`);
  };

  const simulateProxyRender = () => {
    setRenderState('Rendering');
    setCompletedCount(0);
    proxyPlan.forEach((_, index) => {
      window.setTimeout(() => {
        setCompletedCount(index + 1);
        if (index + 1 === proxyPlan.length) {
          setRenderState('Complete');
        }
      }, 520 * (index + 1));
    });
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-[#090b0c]">
      <div className="h-10 border-b border-[#202728] bg-[#111315] flex items-center justify-between px-3 shrink-0">
        <div className="flex items-center gap-3">
          <div className="font-semibold text-[#e4ebea]">AI Proxy</div>
          <div className="text-[10px] text-[#8a9494]">Workflow</div>
          <div className="flex items-center gap-1 rounded-full border border-[#2a3234] bg-[#0f1112] px-2 py-0.5 text-[9px] text-[#8a9494]">
            <span className={`h-1.5 w-1.5 rounded-full ${renderState === 'Complete' ? 'bg-[#7dff9c]' : renderState === 'Rendering' ? 'bg-[#f3d56a]' : 'bg-[#63d7d0]'}`}></span>
            {renderState}
          </div>
        </div>
        <div className="text-[11px] text-[#e4ebea] font-medium truncate max-w-[44%]">{poolSelection?.name || 'No media imported'}</div>
        <div className="flex items-center gap-2">
          <button onClick={buildProxyPlan} className="px-3 h-7 inline-flex items-center gap-1.5 whitespace-nowrap text-[10px] text-[#e4ebea] rounded-[6px] border border-[#2a3234] bg-[#111315]">
            <Folder size={11} />
            Build Proxy Plan
          </button>
          <button onClick={simulateProxyRender} className="px-3 h-7 inline-flex items-center gap-1.5 whitespace-nowrap text-[10px] text-[#082017] rounded-[6px] border border-[#7ee0a2] bg-[linear-gradient(180deg,#dffff0_0%,#b8f0cc_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.6)]">
            <Sparkles size={11} />
            AI Proxy Now
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0 grid overflow-hidden" style={{ gridTemplateColumns: '290px minmax(0, 1fr) 360px', gridTemplateRows: 'minmax(0, 1fr) 250px' }}>
        <div className="min-h-0 min-w-0 bg-[#101214] border-r border-[#202728]" style={{ gridColumn: '1', gridRow: '1 / span 2' }}>
          <div className="h-9 border-b border-[#202728] bg-[#111315] flex items-center px-3">
            <span className="text-[#e4ebea] font-medium">Source & Output</span>
          </div>
          <div className="p-3 space-y-3 overflow-y-auto custom-scrollbar h-[calc(100%-2.25rem)]">
            <div className="rounded-[10px] border border-[#202728] bg-[#0f1112] p-3">
              <div className="flex items-center justify-between gap-3 mb-2">
                <div>
                  <div className="text-[10px] text-[#8a9494] uppercase tracking-[0.18em]">Media Pool</div>
                  <div className="text-[9px] text-[#8a9494]">Choose source clips • {activeBin.label}</div>
                </div>
                <span className="text-[9px] text-[#8a9494]">{mediaPoolItems.length} items</span>
              </div>
              <div className="rounded-[8px] border border-[#202728] bg-[#101214] p-2 mb-3">
                <button
                  type="button"
                  onClick={() => setIsBinOpen((value) => !value)}
                  className="w-full flex items-center gap-1.5 px-1.5 py-1.5 rounded-[6px] text-[#e4ebea] hover:bg-[#15191a]"
                >
                  {isBinOpen ? <ChevronDown size={10} className="text-[#8a9494]" /> : <ChevronRight size={10} className="text-[#8a9494]" />}
                  <Folder size={12} fill="#8a9494" className="text-[#8a9494]" />
                  <span className="text-[10px] font-medium">Master</span>
                  <span className="ml-auto text-[9px] text-[#8a9494]">{binCounts.all}</span>
                </button>
                {isBinOpen && (
                  <div className="mt-1.5 space-y-1">
                    {AI_PROXY_BIN_FOLDERS.map((bin) => {
                      const active = selectedBin === bin.id;
                      const count = binCounts[bin.id] ?? 0;
                      return (
                        <button
                          key={bin.id}
                          type="button"
                          onClick={() => setSelectedBin(bin.id)}
                          className={`w-full rounded-[6px] px-2 py-1.5 text-left flex items-center gap-1.5 transition-all ${
                            active
                              ? 'bg-[#1a1e20] text-[#e4ebea]'
                              : 'text-[#8a9494] hover:text-[#e4ebea] hover:bg-[#15191a]'
                          }`}
                          style={{ marginLeft: `${bin.level * 10}px` }}
                        >
                          <Folder size={11} fill={active ? '#e4ebea' : '#8a9494'} className="shrink-0" />
                          <span className="text-[10px]">{bin.label}</span>
                          <span className="ml-auto text-[9px]">{count}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="rounded-[10px] border border-dashed border-[#2f373a] bg-[linear-gradient(180deg,rgba(17,19,21,0.95)_0%,rgba(12,14,15,0.95)_100%)] p-3 mb-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-[10px] text-[#8a9494] uppercase tracking-[0.18em]">Drop Media</div>
                    <div className="text-[9px] text-[#8a9494]">Drag clips into the pool</div>
                  </div>
                  <div className="w-9 h-9 rounded-[8px] border border-[#2d3437] bg-[#0f1112] flex items-center justify-center text-[#63d7d0]">
                    <Folder size={15} />
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                {mediaPoolItems.map((item) => {
                  const active = poolSelection.id === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setPoolSelection(item)}
                      className={`w-full rounded-[8px] border px-2 py-2 text-left transition-all ${
                        active
                          ? 'bg-[linear-gradient(180deg,rgba(29,35,36,0.98)_0%,rgba(17,20,21,0.98)_100%)] border-[#63d7d0] text-[#e4ebea] shadow-[inset_0_0_0_1px_rgba(99,215,208,0.12)]'
                          : 'bg-[#101214] border-[#262d2f] text-[#8a9494] hover:text-[#e4ebea] hover:border-[#383f41]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-medium truncate">{item.name}</span>
                        <span className="text-[9px] uppercase tracking-[0.08em]">{item.type}</span>
                      </div>
                      <div className="mt-0.5 text-[9px] truncate">
                        {item.res} {item.fps ? `• ${item.fps} fps` : ''} {item.duration ? `• ${item.duration}` : ''}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-[10px] border border-[#202728] bg-[#0f1112] p-3 space-y-2">
              <div className="text-[10px] text-[#8a9494] uppercase tracking-[0.18em]">Linked Folder</div>
              {supportedFolders.map((item) => (
                <div key={item.label} className="flex items-center justify-between gap-3 text-[10px]">
                  <span className="text-[#8a9494]">{item.label}</span>
                  <span className="text-[#e4ebea] truncate text-right">{item.value}</span>
                </div>
              ))}
            </div>

            <div className="rounded-[10px] border border-[#202728] bg-[#0f1112] p-3">
              <div className="text-[10px] text-[#8a9494] uppercase tracking-[0.18em] mb-2">Supported Source Formats</div>
              <div className="flex flex-wrap gap-1.5">
                {AI_PROXY_FORMATS.map((format) => (
                  <span key={format} className="px-2 py-1 rounded-full bg-[#15191a] border border-[#262d2f] text-[9px] text-[#dfe5e7]">
                    {format}
                  </span>
                ))}
              </div>
            </div>

            <div className="rounded-[10px] border border-[#202728] bg-[#0f1112] p-3">
              <div className="text-[10px] text-[#8a9494] uppercase tracking-[0.18em] mb-2">Folder Logic</div>
              <div className="rounded-[8px] border border-[#262d2f] bg-[#101214] p-2 text-[10px] text-[#e4ebea] font-mono leading-5">
                <div>/Master/Card_A/A001.mov</div>
                <div className="text-[#8a9494]">↓</div>
                <div>/Proxy/Card_A/A001.mp4</div>
              </div>
              <div className="mt-2 text-[9px] text-[#8a9494] leading-4">
                Same tree, same stem, proxy extension mattum change aagum.
              </div>
            </div>

            <div className="rounded-[10px] border border-[#202728] bg-[#0f1112] p-3">
              <div className="text-[10px] text-[#8a9494] uppercase tracking-[0.18em] mb-2">Camera Format Labels</div>
              <div className="grid grid-cols-2 gap-1.5">
                {['RED RAW', 'Blackmagic RAW', 'ARRI', 'Canon Cinema RAW', 'MXF'].map((label) => (
                  <div key={label} className="rounded-[6px] border border-[#262d2f] bg-[#101214] px-2 py-1.5 text-[9px] text-[#e4ebea]">
                    {label}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="min-w-0 min-h-0 flex flex-col overflow-hidden" style={{ gridColumn: '2', gridRow: '1' }}>
          <div className="flex-1 min-h-0 border-b border-[#202728]">
            <PreviewPanel isPlaying={true} onTogglePlay={() => {}} selectedMedia={poolSelection} />
          </div>
        </div>

        <div className="min-h-0 min-w-0 bg-[#111315] border-l border-[#202728]" style={{ gridColumn: '3', gridRow: '1 / span 2' }}>
          <div className="h-9 border-b border-[#202728] bg-[#121517] flex items-center px-3">
            <span className="text-[#e4ebea] font-medium">Proxy Settings</span>
          </div>
          <div className="p-3 space-y-3 overflow-y-auto custom-scrollbar h-[calc(100%-2.25rem)]">
            <div className="rounded-[10px] border border-[#202728] bg-[#0e1112] p-3 space-y-3">
              <div className="text-[10px] text-[#8a9494] uppercase tracking-[0.18em]">Output Options</div>
              <div>
                <div className="text-[9px] text-[#8a9494] mb-1">Codec</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {AI_PROXY_CODECS.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setCodec(item)}
                      className={`h-8 rounded-[6px] text-[10px] ${
                        codec === item ? 'bg-[#1a1e20] text-[#e4ebea] border-[#d4d7da]' : 'text-[#8a9494] hover:text-[#e4ebea]'
                      }`}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <div className="text-[9px] text-[#8a9494] mb-1">Resolution</div>
                  <select className="w-full h-8 bg-[#101214] border border-[#262d2f] rounded-[6px] text-[#e4ebea] px-2 text-[10px]" value={resolution} onChange={(e) => setResolution(e.target.value)}>
                    {AI_PROXY_RESOLUTIONS.map((item) => <option key={item}>{item}</option>)}
                  </select>
                </div>
                <div>
                  <div className="text-[9px] text-[#8a9494] mb-1">Bitrate</div>
                  <input
                    value={bitrate}
                    onChange={(e) => setBitrate(e.target.value)}
                    className="w-full h-8 bg-[#101214] border border-[#262d2f] rounded-[6px] text-[#e4ebea] px-2 text-[10px] outline-none"
                  />
                </div>
              </div>

              <div>
                <div className="text-[9px] text-[#8a9494] mb-1">Parallel Render</div>
                <div className="grid grid-cols-5 gap-1">
                  {[1, 2, 3, 4, 5].map((count) => (
                    <button
                      key={count}
                      type="button"
                      onClick={() => setParallel(count)}
                      className={`h-8 rounded-[6px] text-[10px] ${
                        parallel === count ? 'bg-[#1a1e20] text-[#e4ebea]' : 'text-[#8a9494] hover:text-[#e4ebea]'
                      }`}
                    >
                      {count}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="rounded-[10px] border border-[#202728] bg-[#0e1112] p-3 space-y-2">
              <div className="text-[10px] text-[#8a9494] uppercase tracking-[0.18em]">Burn-in Overlay</div>
              {[
                ['fileName', 'File Name'],
                ['extension', 'Extension'],
                ['cameraLabel', 'Camera Label'],
                ['customText', 'Custom Text'],
                ['timecode', 'Timecode'],
                ['letterbox', 'Custom Letterbox'],
              ].map(([key, label]) => (
                <label key={key} className="flex items-center justify-between gap-3 text-[10px] text-[#e4ebea]">
                  <span>{label}</span>
                  <input
                    type="checkbox"
                    checked={burnIn[key]}
                    onChange={(e) => setBurnIn((prev) => ({ ...prev, [key]: e.target.checked }))}
                    className="h-4 w-4 accent-[#7dff9c]"
                  />
                </label>
              ))}
            </div>

            <div className="rounded-[10px] border border-[#202728] bg-[#0e1112] p-3 space-y-2">
              <div className="text-[10px] text-[#8a9494] uppercase tracking-[0.18em]">LUT / Color</div>
              <select className="w-full h-8 bg-[#101214] border border-[#262d2f] rounded-[6px] text-[#e4ebea] px-2 text-[10px]" value={lut} onChange={(e) => setLut(e.target.value)}>
                {AI_PROXY_LUTS.map((item) => <option key={item}>{item}</option>)}
              </select>
              <div className="text-[9px] text-[#8a9494] leading-4">
                Selected preset drives preview, queue, and render target.
              </div>
            </div>

            <div className="rounded-[10px] border border-[#202728] bg-[#0e1112] p-3">
              <div className="text-[10px] text-[#8a9494] uppercase tracking-[0.18em] mb-2">Render Summary</div>
              <div className="space-y-2 text-[10px]">
                <div className="flex items-center justify-between"><span className="text-[#8a9494]">Codec</span><span className="text-[#e4ebea]">{codec}</span></div>
                <div className="flex items-center justify-between"><span className="text-[#8a9494]">Resolution</span><span className="text-[#e4ebea]">{resolution}</span></div>
                <div className="flex items-center justify-between"><span className="text-[#8a9494]">Bitrate</span><span className="text-[#e4ebea]">{bitrate}</span></div>
                <div className="flex items-center justify-between"><span className="text-[#8a9494]">Parallel</span><span className="text-[#e4ebea]">{parallel}</span></div>
                <div className="flex items-center justify-between"><span className="text-[#8a9494]">LUT</span><span className="text-[#e4ebea]">{lut}</span></div>
              </div>
            </div>
          </div>
        </div>

        <div className="min-h-0 min-w-0 bg-[#101214] border-t border-[#202728]" style={{ gridColumn: '2', gridRow: '2' }}>
          <div className="h-9 border-b border-[#202728] bg-[#111315] flex items-center justify-between px-3">
            <div className="flex items-center gap-3">
              <span className="text-[#e4ebea] font-medium">Proxy Queue</span>
              <span className="text-[9px] text-[#8a9494]">{completedCount}/{proxyPlan.length} completed</span>
            </div>
            <div className="w-[180px] h-[4px] rounded-full bg-[#191c1d] overflow-hidden">
              <div className="h-full rounded-full bg-[linear-gradient(90deg,#7dff9c_0%,#5ed8d0_100%)]" style={{ width: `${progressValue}%` }}></div>
            </div>
          </div>
          <div className="grid grid-cols-[1.2fr_0.9fr] h-[calc(100%-2.25rem)] min-h-0">
            <div className="border-r border-[#202728] p-3 overflow-y-auto custom-scrollbar">
              <div className="space-y-2">
                {queueItems.map((item, index) => (
                  <div key={item.name} className="rounded-[8px] border border-[#202728] bg-[#0f1112] p-2">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <div className="text-[10px] text-[#e4ebea] font-medium">{index + 1}. {item.name}</div>
                        <div className="text-[9px] text-[#8a9494] truncate">{item.status} • {item.outputPath}</div>
                      </div>
                      <div className="text-[9px] text-[#8a9494]">{item.progress}%</div>
                    </div>
                    <div className="mt-2 h-[4px] rounded-full bg-[#181b1c] overflow-hidden">
                      <div className="h-full rounded-full bg-[linear-gradient(90deg,#7dff9c_0%,#5ed8d0_100%)]" style={{ width: `${Math.max(item.progress, 10)}%` }}></div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="p-3 overflow-y-auto custom-scrollbar">
              <div className="rounded-[10px] border border-[#202728] bg-[#0f1112] p-3">
                <div className="text-[10px] text-[#8a9494] uppercase tracking-[0.18em] mb-2">Render History</div>
                <div className="space-y-2 text-[10px]">
                  <div className="flex items-center justify-between"><span className="text-[#8a9494]">Card_A / A001</span><span className="text-[#7dff9c]">Done</span></div>
                  <div className="flex items-center justify-between"><span className="text-[#8a9494]">Card_A / A002</span><span className="text-[#8a9494]">Queued</span></div>
                  <div className="flex items-center justify-between"><span className="text-[#8a9494]">Card_B / B010</span><span className="text-[#8a9494]">Waiting</span></div>
                </div>
              </div>
              <div className="mt-3 rounded-[10px] border border-[#202728] bg-[#0f1112] p-3">
                <div className="text-[10px] text-[#8a9494] uppercase tracking-[0.18em] mb-2">Global Media Pool Link</div>
                <div className="text-[10px] text-[#e4ebea] leading-5">
                  Media page-la load aanadhum source folder sync aagum.
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const CONTROL_MODULES = [
  {
    id: 'ai-studio',
    title: 'AI Studio',
    subtitle: 'Generate · Upscale · Voice · Vision',
    tone: 'teal',
    badge: 'AI',
    icon: Sparkles,
    hover: {
      border: 'hover:border-[#42f0d0]',
      shadow: 'hover:shadow-[0_0_0_1px_rgba(66,240,208,0.24),0_16px_36px_rgba(0,0,0,0.24)]',
      tint: 'bg-[#103c42]',
    },
  },
  {
    id: 'director-ai',
    title: 'Director AI',
    subtitle: 'Script · Storyboard · Auto edit',
    tone: 'blue',
    badge: 'AI',
    icon: Edit3,
    hover: {
      border: 'hover:border-[#5d84ff]',
      shadow: 'hover:shadow-[0_0_0_1px_rgba(93,132,255,0.20),0_16px_34px_rgba(0,0,0,0.22)]',
      tint: 'bg-[#132343]',
    },
  },
  {
    id: 'character-studio',
    title: 'Character Studio',
    subtitle: 'Digital humans · Lip sync',
    tone: 'cyan',
    badge: 'AI',
    icon: Copy,
    hover: {
      border: 'hover:border-[#3bc9f0]',
      shadow: 'hover:shadow-[0_0_0_1px_rgba(59,201,240,0.20),0_16px_34px_rgba(0,0,0,0.22)]',
      tint: 'bg-[#10384e]',
    },
  },
  {
    id: 'vfx-studio',
    title: 'VFX Studio',
    subtitle: 'Compositing · Crowd sim',
    tone: 'amber',
    badge: 'Live',
    icon: Wand2,
    hover: {
      border: 'hover:border-[#e2ae49]',
      shadow: 'hover:shadow-[0_0_0_1px_rgba(226,174,73,0.20),0_16px_34px_rgba(0,0,0,0.22)]',
      tint: 'bg-[#4a3512]',
    },
  },
  {
    id: 'deliver',
    title: 'Deliver',
    subtitle: 'Netflix · DCP · YouTube · Archive',
    tone: 'green',
    badge: 'Ship',
    icon: Film,
    hover: {
      border: 'hover:border-[#38e490]',
      shadow: 'hover:shadow-[0_0_0_1px_rgba(56,228,144,0.20),0_16px_34px_rgba(0,0,0,0.22)]',
      tint: 'bg-[#103525]',
    },
  },
];

const CONTROL_STATS = [
  { label: 'GPU Load', value: '68%', accent: 'from-[#2f7dff] to-[#4ba1ff]' },
  { label: 'Inferences', value: '5,295', accent: 'from-[#9154ff] to-[#bb84ff]' },
  { label: 'Render Hours', value: '84.2', accent: 'from-[#34d9f0] to-[#7ae7ff]' },
  { label: 'AI Jobs Done', value: '2,841', accent: 'from-[#27d47c] to-[#52f0a6]' },
];

function ControlPanelWorkspace() {
  const quickActions = [
    { label: 'Local GPU', value: 'system monitored', accent: 'text-[#2ddc8f]' },
    { label: 'Jobs Running', value: '3 active', accent: 'text-[#2f7dff]' },
  ];

  const projects = [
    { name: 'Inception_Director_Cut_v22', time: '01:54:12:08', state: 'active' },
    { name: 'Neon_District_Trailer_v4', time: '00:02:30:00', state: 'graded' },
    { name: 'Coastal_Documentary_S1E01', time: '00:48:22:12', state: 'delivered' },
    { name: 'Brand_Hero_Campaign_v7', time: '00:00:45:00', state: 'review' },
    { name: 'VFX_Composite_Reel_2024', time: '00:05:12:00', state: 'graded' },
  ];

  const news = [
    { title: 'Digital After Life', tag: 'New', color: 'bg-[#ff4aa6]' },
    { title: 'AI Director v2', tag: 'Beta', color: 'bg-[#3b7cff]' },
    { title: 'Crowd Generation', tag: 'Pro', color: 'bg-[#34c9f0]' },
    { title: 'Real-time VFX', tag: 'Live', color: 'bg-[#24d88a]' },
    { title: 'Voice Cosmos', tag: 'New', color: 'bg-[#9154ff]' },
  ];

  return (
    <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar bg-[#090b0c]">
      <div className="max-w-[1640px] mx-auto px-8 py-8 space-y-8">
        <div className="flex items-start justify-between gap-6">
          <div>
            <div className="text-[10px] uppercase tracking-[0.3em] text-[#2f7dff] font-semibold">Digital CineColor · rCreateX Engine · v1.4.2</div>
            <div className="mt-3 text-[34px] leading-none font-semibold text-[#e8edf0]">Welcome back, Studio</div>
            <div className="mt-2 text-[12px] text-[#5f6a6d]">Active: Inception_Director_Cut_v22 · Saved 2 min ago</div>
          </div>
          <div className="flex items-center gap-3">
            {quickActions.map((item) => (
              <button
                key={item.label}
                type="button"
                className={`h-10 px-4 rounded-[8px] border border-[#1b2124] bg-[#0e1012] flex items-center gap-2 text-[12px] shadow-none ${item.solid ? 'bg-[#35dcc5] border-[#35dcc5] text-[#071314]' : 'text-[#e4ebea]'}`}
              >
                <span className={`h-2 w-2 rounded-full ${item.solid ? 'bg-[#071314]' : 'bg-[#24d88a]'}`}></span>
                <span className={`font-medium ${item.solid ? 'text-[#071314]' : item.accent}`}>{item.label}</span>
                <span className={`text-[#4b5658] ${item.solid ? 'hidden' : ''}`}>· {item.value}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between">
          <div>
            <div className="text-[14px] font-semibold text-[#e8edf0]">Quick Launch</div>
            <div className="text-[10px] text-[#566166] uppercase tracking-[0.28em] mt-1">Click to open</div>
          </div>
          <div className="text-[10px] text-[#566166] uppercase tracking-[0.28em]">8 Modules</div>
        </div>

        <div className="grid grid-cols-4 gap-3">
          {CONTROL_MODULES.map((module) => {
            return (
              <button
                key={module.id}
                type="button"
                data-tone={module.tone}
                className="control-launch-card group relative min-h-[170px] rounded-[10px] overflow-hidden text-left"
              >
                <div className="relative h-full p-5 flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <div className="w-12 h-12 rounded-[10px] border border-[#232a2f] bg-[#121517] flex items-center justify-center text-[#808a8d] transition-colors">
                      <module.icon size={20} strokeWidth={1.7} />
                    </div>
                    <span className={`px-2 py-1 rounded-full text-[9px] font-semibold uppercase tracking-[0.16em] ${
                      module.badge === 'Live'
                        ? 'bg-[#2e2413] text-[#f1c14f]'
                        : module.badge === 'Beta'
                          ? 'bg-[#132135] text-[#5e99ff]'
                          : module.badge === 'Pro'
                            ? 'bg-[#112530] text-[#31bce3]'
                            : module.badge === 'New'
                              ? 'bg-[#2c1632] text-[#ff4aa6]'
                              : 'bg-[#112a22] text-[#39e38b]'
                    }`}>{module.badge}</span>
                  </div>
                  <div>
                    <div className="text-[18px] font-semibold text-[#e8edf0] transition-colors">{module.title}</div>
                    <div className="mt-1 text-[11px] text-[#6b7578] transition-colors">{module.subtitle}</div>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-[#465154] transition-colors">
                    <span>Open module</span>
                    <span>→</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-[1.3fr_0.9fr] gap-4">
          <div className="rounded-[12px] border border-[#161b1d] bg-[#0d1011] overflow-hidden">
            <div className="px-4 py-3 border-b border-[#171c1e] text-[11px] uppercase tracking-[0.22em] text-[#4d5659]">Recent Projects</div>
            <div className="divide-y divide-[#15191b]">
              {projects.map((project) => (
                <div key={project.name} className="px-4 py-3 flex items-center justify-between">
                  <div>
                    <div className="text-[13px] font-medium text-[#dfe5e7]">{project.name}</div>
                    <div className="text-[10px] text-[#515c5f] mt-1">{project.time}</div>
                  </div>
                  <span className={`text-[10px] px-2 py-1 rounded-full uppercase tracking-[0.14em] ${
                    project.state === 'active' ? 'bg-[#102335] text-[#2f7dff]' :
                    project.state === 'graded' ? 'bg-[#10261c] text-[#27d47c]' :
                    project.state === 'delivered' ? 'bg-[#0d2a31] text-[#29c4de]' :
                    'bg-[#2a1d12] text-[#f0b74f]'
                  }`}>{project.state}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-[12px] border border-[#161b1d] bg-[#0d1011] overflow-hidden">
            <div className="px-4 py-3 border-b border-[#171c1e] text-[11px] uppercase tracking-[0.22em] text-[#4d5659]">What&apos;s New</div>
            <div className="px-4 py-2 space-y-3">
              {news.map((item) => (
                <div key={item.title} className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <span className={`mt-1 h-2.5 w-2.5 rounded-full ${item.color}`}></span>
                    <div>
                      <div className="text-[13px] text-[#dfe5e7] font-medium">{item.title}</div>
                      <div className="text-[10px] text-[#515c5f] mt-1">Short update card for the control room</div>
                    </div>
                  </div>
                  <span className="text-[10px] px-2 py-1 rounded-full bg-[#15191a] text-[#8a9494]">{item.tag}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-4">
          {CONTROL_STATS.map((stat) => (
            <div key={stat.label} className="rounded-[12px] border border-[#161b1d] bg-[#0d1011] p-4">
              <div className="text-[11px] text-[#566166]">{stat.label}</div>
              <div className={`mt-3 text-[28px] font-semibold bg-gradient-to-r ${stat.accent} bg-clip-text text-transparent`}>{stat.value}</div>
              <div className="mt-4 h-[3px] rounded-full bg-[#15191a] overflow-hidden">
                <div className={`h-full rounded-full bg-gradient-to-r ${stat.accent}`}></div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function formatSourceDuration(seconds = 0) {
  const totalSeconds = Math.max(0, Number(seconds) || 0);
  const minutes = Math.floor(totalSeconds / 60);
  const wholeSeconds = Math.floor(totalSeconds % 60);
  const hundredths = Math.floor((totalSeconds % 1) * 100);
  return `${String(minutes).padStart(2, '0')}:${String(wholeSeconds).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}

function formatResolutionLabel(value = '') {
  if (value && typeof value === 'object') {
    const width = Number(value.width);
    const height = Number(value.height);
    if (Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0) {
      return `${width} x ${height}`;
    }
  }

  const raw = String(value || '').trim();
  if (!raw) return '';
  const resolutionMatch = raw.match(/(\d{3,5})\s*[x×]\s*(\d{3,5})/i);
  if (resolutionMatch) return `${resolutionMatch[1]} x ${resolutionMatch[2]}`;
  return raw;
}

function formatFrameTimecode(frame = 0, fps = 24) {
  const rate = Math.max(1, Number(fps) || 24);
  const value = Math.max(0, Math.round(Number(frame) || 0));
  const totalSeconds = Math.floor(value / rate);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const frames = value % Math.round(rate);
  return [hours, minutes, seconds, frames].map((part) => String(part).padStart(2, '0')).join(':');
}

class WorkspaceErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error) {
    console.error('Workspace render failure:', error);
  }

  componentDidUpdate(prevProps) {
    if (prevProps.workspaceKey !== this.props.workspaceKey && this.state.error) {
      this.setState({ error: null });
    }
  }

  render() {
    if (this.state.error) {
      return (
        <div className="flex-1 min-h-0 flex items-center justify-center bg-[#090b0c] px-6">
          <div className="w-full max-w-[760px] rounded-[10px] border border-[#3a2323] bg-[#120d0d] p-5 text-[#f2d7d7]">
            <div className="text-[12px] font-semibold tracking-[0.18em] text-[#ff9f9f] uppercase">Workspace Error</div>
            <div className="mt-3 text-[18px] font-semibold text-[#fff1f1]">
              {this.props.workspaceKey} failed to open
            </div>
            <div className="mt-3 text-[12px] text-[#d8b8b8] break-words">
              {String(this.state.error?.message || this.state.error || 'Unknown render error')}
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default function App() {
  const developmentWorkspacePreview = import.meta.env.DEV && typeof window !== 'undefined'
    ? new URLSearchParams(window.location.search).get('workspace')
    : '';
  const [projectManagerOpen, setProjectManagerOpen] = useState(!developmentWorkspacePreview);
  const [activeManagedProject, setActiveManagedProject] = useState(null);
  const [activeWorkspace, setActiveWorkspace] = useState(
    String(developmentWorkspacePreview || '').toLowerCase() === 'cutx' ? 'CutX' : 'FOOTAGE',
  );
  const [isPlaying, setIsPlaying] = useState(false);
  const [transportRate, setTransportRate] = useState(0);
  const [timelineSeekRevision, setTimelineSeekRevision] = useState(0);
  const [cutxWorkspaceMode, setCutxWorkspaceMode] = useState('editor');
  const [selectedMedia, setSelectedMedia] = useState(null); // Used by Inspector & Preview
  const [selectedClip, setSelectedClip] = useState(null); // From Timeline
  const [viewerMode, setViewerMode] = useState('timeline');
  const [viewerDualMode, setViewerDualMode] = useState(false);
  const [hoverScrubEnabled, setHoverScrubEnabled] = useState(false);
  const [timelineBottleneckMode, setTimelineBottleneckMode] = useState('normal');
  const [rebootToken, setRebootToken] = useState(0);
  const [timelineBottleneckMetrics, setTimelineBottleneckMetrics] = useState({
    mode: 'normal',
    backend: 'timeline-html-video',
    timelineFps: 0,
    decodeFps: 0,
    renderFps: 0,
    reactRenderCount: 0,
    frameQueueSize: null,
    droppedFrames: 0,
    totalFrames: 0,
    readyState: 0,
    networkState: 0,
    requestedFrame: 0,
    currentFrame: 0,
    decodedFrame: 0,
    renderedFrame: 0,
    displayedFrame: 0,
    playheadFrame: 0,
    playbackTime: 0,
    playheadTime: 0,
    staleFrames: 0,
  });
  const timelineBottleneckMetricUpdateRef = useRef(0);
  const [sourceTabs, setSourceTabs] = useState([]);
  const [activeSourceAssetId, setActiveSourceAssetId] = useState(null);
  const [sourceMarksByAsset, setSourceMarksByAsset] = useState({});
  const [sourceViewerState, setSourceViewerState] = useState({ time: 0, duration: 0 });
  const [sourceAvMode, setSourceAvMode] = useState('video+audio');
  const [showSettings, setShowSettings] = useState(false);
  const [shortcutManagerOpen, setShortcutManagerOpen] = useState(false);
  const [shortcutProfile, setShortcutProfile] = useState(() => loadCutXShortcutProfile());
  const [mediaSearchRevision, setMediaSearchRevision] = useState(0);
  const [mediaRenameRevision, setMediaRenameRevision] = useState(0);
  const [mediaCreateBinRevision, setMediaCreateBinRevision] = useState(0);

  const handleShortcutProfileChange = useCallback((nextProfile) => {
    setShortcutProfile(saveCutXShortcutProfile(nextProfile));
  }, []);
  const [browserStorageHint, setBrowserStorageHint] = useState({ path: '', entries: [] });
  const [cutxStorageRoots, setCutxStorageRoots] = useState([]);
  const [cutxRootTreeEntries, setCutxRootTreeEntries] = useState([]);
  const [cutxStorageTreeEntriesByPath, setCutxStorageTreeEntriesByPath] = useState({});
  const [cutxCurrentStoragePath, setCutxCurrentStoragePath] = useState('');
  const [cutxStorageEntries, setCutxStorageEntries] = useState([]);
  const [cutxStorageLoading, setCutxStorageLoading] = useState(false);
  const [cutxStorageError, setCutxStorageError] = useState('');
  const [cutxStorageHistory, setCutxStorageHistory] = useState([]);
  const [cutxStorageHistoryIndex, setCutxStorageHistoryIndex] = useState(-1);
  const [cutxExpandedStorageRoots, setCutxExpandedStorageRoots] = useState([]);
  const [cutxHasExplicitStorageSelection, setCutxHasExplicitStorageSelection] = useState(false);
  const [cutxSelectedStoragePaths, setCutxSelectedStoragePaths] = useState([]);
  const [cutxStorageSelectionAnchorPath, setCutxStorageSelectionAnchorPath] = useState('');
  const [isMediaCollapsed, setIsMediaCollapsed] = useState(false);
  const [isInspectorCollapsed, setIsInspectorCollapsed] = useState(true);
  const [cutxSelectedPoolBin, setCutxSelectedPoolBin] = useState('master');
  const [cutxHoveredPoolAssetId, setCutxHoveredPoolAssetId] = useState('');
  const [cutxDraggingPoolAssetId, setCutxDraggingPoolAssetId] = useState('');
  const [cutxHoveredPoolPreview, setCutxHoveredPoolPreview] = useState({ assetId: '', time: 0 });
  const [cutxHoveredPoolBinId, setCutxHoveredPoolBinId] = useState('');
  const [cutxSelectedPoolAssetIds, setCutxSelectedPoolAssetIds] = useState([]);
  const [cutxPoolClipboard, setCutxPoolClipboard] = useState([]);
  const [cutxPoolSelectionAnchorId, setCutxPoolSelectionAnchorId] = useState('');
  const [cutxPoolSelectionRect, setCutxPoolSelectionRect] = useState(null);
  const [cutxStorageSelectionRect, setCutxStorageSelectionRect] = useState(null);
  const [cutxDragPreview, setCutxDragPreview] = useState(null);
  const [cutxPoolZoom, setCutxPoolZoom] = useState(56);
  const [cloudTransferEvents, setCloudTransferEvents] = useState({});
  const [cloudTransferPlaceholders, setCloudTransferPlaceholders] = useState({});
  const [pendingDowanVideoImport, setPendingDowanVideoImport] = useState(null);
  const [dowanMediaDownloading, setDowanMediaDownloading] = useState(false);
  const [cutxEditingPoolBinId, setCutxEditingPoolBinId] = useState('');
  const [cutxEditingPoolBinName, setCutxEditingPoolBinName] = useState('');
  const [footageViewerMeter, setFootageViewerMeter] = useState({ left: 0, right: 0, dbLabel: '-inf' });
  const [footageViewerPanel, setFootageViewerPanel] = useState('preview');
  const [footagePoolContextMenu, setFootagePoolContextMenu] = useState(null);
  const [footageDownloadSettingsOpen, setFootageDownloadSettingsOpen] = useState(false);
  const [footageDownloadLocations, setFootageDownloadLocations] = useState(null);
  const [pendingFootageBinName, setPendingFootageBinName] = useState('');
  const [footageStorageWidth, setFootageStorageWidth] = useState(820);
  const [footageCloudWidth, setFootageCloudWidth] = useState(740);
  const [footageCloudOpen, setFootageCloudOpen] = useState(true);
  const [layout, setLayout] = useState({
    mediaWidth: 480,
    inspectorWidth: 248,
    topSplit: 66,
  });
  const [exportFormat, setExportFormat] = useState('MP4');
  const [exportCodec, setExportCodec] = useState('H264');
  const [exportFolder, setExportFolder] = useState('');
  const [exportScope, setExportScope] = useState('current');
  const [realDepthModels, setRealDepthModels] = useState([]);
  const [realDepthRoutes, setRealDepthRoutes] = useState({ local: true, powerUp: false, cloud: false });
  const [realDepthSystem, setRealDepthSystem] = useState(null);
  const [realDepthTasks, setRealDepthTasks] = useState([]);
  const [realDepthPreferredRoute, setRealDepthPreferredRoute] = useState('local');
  const [realDepthRememberChoice, setRealDepthRememberChoice] = useState(false);
  const [realDepthLastDirectorResult, setRealDepthLastDirectorResult] = useState(null);
  const [realDepthPendingAction, setRealDepthPendingAction] = useState(null);
  const [realDepthModal, setRealDepthModal] = useState(null);
  const [, setMediaServerBaseUrl] = useState(() => window.cinenoxDesktop?.getMediaBaseUrl?.() || 'http://127.0.0.1:45123');
  const workspaceRef = useRef(null);
  const layoutRef = useRef(layout);
  const resizeRef = useRef(null);
  const footageStorageGridRef = useRef(null);
  const footagePoolScrollRef = useRef(null);
  const cutxNativeDragImageRef = useRef(null);
  const footagePoolMarqueeRef = useRef({
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    currentX: 0,
    currentY: 0,
    additive: false,
  });
  const footageStorageMarqueeRef = useRef({
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    currentX: 0,
    currentY: 0,
    additive: false,
  });
  const cutxPlayheadRef = useRef(0);
  const cutxFrameRateRef = useRef(24);
  const cutxTimelineLengthRef = useRef(0);
  const cutxTransportRemainderRef = useRef(0);
  const timelineCursorFrameRef = useRef(0);
  const startupWarmupStartedRef = useRef(false);
  const timelineViewerSyncRef = useRef({ at: 0, frame: -1 });
  const timelinePlaybackClockRef = useRef({
    startedAt: 0,
    baseFrame: 0,
    lastFrame: 0,
  });
  const projectRecoveryLoadedRef = useRef(false);
  const cutx = useCutXEngine([]);
  const globalMediaAssets = cutx.project.globalMediaPool?.assets || [];
  const formatWorkspaceResolutionLabel = (value = '') => {
    if (value && typeof value === 'object') {
      const width = Number(value.width);
      const height = Number(value.height);
      if (Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0) {
        return `${width} x ${height}`;
      }
    }

    const raw = String(value || '').trim();
    if (!raw) return '';
    const resolutionMatch = raw.match(/(\d{3,5})\s*[x×]\s*(\d{3,5})/i);
    if (resolutionMatch) return `${resolutionMatch[1]} x ${resolutionMatch[2]}`;
    return raw;
  };
  const formatWorkspaceProxyLabel = (value = 'none') => {
    const normalized = String(value || 'none').trim().toLowerCase();
    if (normalized === 'ready') return 'Proxy On';
    if (normalized === 'generating') return 'Proxy Building';
    if (normalized === 'failed') return 'Proxy Failed';
    if (normalized === 'none' || normalized === 'idle') return 'Proxy None';
    return normalized ? normalized.toUpperCase() : 'Proxy None';
  };

  useEffect(() => {
    if (startupWarmupStartedRef.current) return undefined;
    if (!window.cinenoxDesktop?.startupStage) return undefined;
    startupWarmupStartedRef.current = true;
    let cancelled = false;
    const emitStage = (stage, payload = {}) => {
      try {
        window.cinenoxDesktop?.startupStage?.(stage, payload);
      } catch {
        // Ignore startup sync failures.
      }
    };
    const waitForPaint = () => new Promise((resolve) => {
      window.requestAnimationFrame(() => window.requestAnimationFrame(resolve));
    });
    const runWarmup = async () => {
      emitStage('shell-ready', { label: 'Workspace Shell' });
      await waitForPaint();
      const preloadTasks = [
        () => window.cinenoxDesktop?.getMediaServerInfo?.(),
        () => window.cinenoxDesktop?.getDownloadLocations?.(),
        () => window.cinenoxDesktop?.listStorageRoots?.(),
        () => window.cinenoxDesktop?.projectManagerList?.(),
        () => window.cinenoxDesktop?.realDepthStatus?.(),
        () => window.cinenoxDesktop?.realDepthEcosystemStatus?.(),
      ].filter(Boolean);
      await Promise.allSettled(preloadTasks.map((task) => Promise.resolve().then(() => task())));
      if (cancelled) return;
      emitStage('warmup-complete', { label: 'Workspace Ready' });
      window.setTimeout(() => {
        if (cancelled) return;
        const assetPaths = globalMediaAssets
          .map((asset) => asset?.path || '')
          .filter(Boolean)
          .slice(0, 10);
        if (assetPaths.length) {
          window.cinenoxDesktop?.warmMediaCaches?.({
            paths: assetPaths,
            priority: 'normal',
          }).catch(() => {});
        }
      }, 900);
    };
    runWarmup().catch(() => {
      emitStage('warmup-complete', { label: 'Workspace Ready', degraded: true });
    });
    return () => {
      cancelled = true;
    };
  }, [globalMediaAssets]);
  const pendingThumbnailRequestsRef = useRef(new Map());
  const pendingWaveformRequestsRef = useRef(new Map());
  const mediaStatusSyncRef = useRef(new Map());
  const probedMediaPathsRef = useRef(new Set());
  const [audioWaveformCache, setAudioWaveformCache] = useState({});
  const [mediaThumbnailCache, setMediaThumbnailCache] = useState({});
  const openWebSearch = useCallback((rawTarget = '') => {
    const raw = String(rawTarget || '').trim();
    if (!raw) return;
    const resolved = /^https?:\/\//i.test(raw)
      ? raw
      : (/^[\w.-]+\.[a-z]{2,}(\/.*)?$/i.test(raw)
        ? `https://${raw}`
        : `https://www.google.com/search?q=${encodeURIComponent(raw)}`);
    try {
      window.cinenoxDesktop?.openExternalUrl?.(resolved);
    } catch {
      window.open?.(resolved, '_blank', 'noopener,noreferrer');
    }
  }, []);
  const cutxMediaPoolBins = useMemo(() => {
    const manualBins = Array.isArray(cutx.project.globalMediaPool?.bins) ? cutx.project.globalMediaPool.bins : [];
    return buildManualMediaPoolBins(manualBins, globalMediaAssets);
  }, [cutx.project.globalMediaPool?.bins, globalMediaAssets]);
  const cutxPrimaryMediaPoolBins = useMemo(() => (
    cutxMediaPoolBins.filter((bin) => (
      !DOWNLOAD_POOL_BIN_IDS.has(bin.id)
      && bin.parentId !== RBROWSER_BIN_ID
      && bin.parentId !== CLOUD_BIN_ID
    ))
  ), [cutxMediaPoolBins]);
  const cutxDownloadMediaPoolBins = useMemo(() => (
    [
      ...[CLOUD_BIN_ID, GOOGLE_DRIVE_BIN_ID, RBROWSER_BIN_ID, RBROWSER_DOWNLOADS_BIN_ID]
        .map((binId) => cutxMediaPoolBins.find((item) => item.id === binId)),
      ...cutxMediaPoolBins.filter((bin) => (
        bin.parentId === RBROWSER_BIN_ID
        && bin.id !== RBROWSER_DOWNLOADS_BIN_ID
      )),
    ]
      .filter(Boolean)
      .map((bin) => {
        if (!bin) return null;
        return {
          ...bin,
          label: bin.id === RBROWSER_BIN_ID
            ? 'RealDepth AI'
            : bin.id === RBROWSER_DOWNLOADS_BIN_ID
              ? 'Dowan Downloads'
              : bin.label,
        };
      })
      .filter(Boolean)
  ), [cutxMediaPoolBins]);
  useEffect(() => {
    if (projectManagerOpen || !activeManagedProject?.id || !window.cinenoxDesktop?.projectManagerSaveProject) return undefined;
    const timer = window.setTimeout(() => {
      window.cinenoxDesktop.projectManagerSaveProject(activeManagedProject.id, cutx.serializeProject()).catch(() => {});
    }, 1400);
    return () => window.clearTimeout(timer);
  }, [activeManagedProject?.id, cutx.project, cutx.serializeProject, projectManagerOpen]);

  useEffect(() => {
    const manualBins = Array.isArray(cutx.project.globalMediaPool?.bins) ? cutx.project.globalMediaPool.bins : [];
    const cloudBin = manualBins.find((bin) => bin.id === CLOUD_BIN_ID || String(bin.name || '').toLowerCase() === 'cloud');
    const googleDriveBin = manualBins.find((bin) => bin.id === GOOGLE_DRIVE_BIN_ID || (
      String(bin.name || '').toLowerCase() === 'google drive'
      && (bin.parentId === CLOUD_BIN_ID || bin.parentId === cloudBin?.id)
    ));
    const rBrowserBin = manualBins.find((bin) => bin.id === RBROWSER_BIN_ID || String(bin.name || '').toLowerCase() === 'rbrowser');
    const rBrowserDownloadsBin = manualBins.find((bin) => bin.id === RBROWSER_DOWNLOADS_BIN_ID || (
      String(bin.name || '').toLowerCase() === 'downloads'
      && (bin.parentId === RBROWSER_BIN_ID || bin.parentId === rBrowserBin?.id)
    ));
    if (!cloudBin) {
      cutx.actions.createMediaBin('Cloud', { id: CLOUD_BIN_ID });
      return;
    }
    if (!googleDriveBin) {
      cutx.actions.createMediaBin('Google Drive', { id: GOOGLE_DRIVE_BIN_ID, parentId: cloudBin.id || CLOUD_BIN_ID });
      return;
    }
    if (!rBrowserBin) {
      cutx.actions.createMediaBin('Dowan', { id: RBROWSER_BIN_ID });
      return;
    }
    if (!rBrowserDownloadsBin) {
      cutx.actions.createMediaBin('Dowan Downloads', { id: RBROWSER_DOWNLOADS_BIN_ID, parentId: rBrowserBin.id || RBROWSER_BIN_ID });
      return;
    }
    if (String(rBrowserBin.name || '').trim() !== 'Dowan') {
      cutx.actions.renameMediaBin(rBrowserBin.id || RBROWSER_BIN_ID, 'Dowan');
      return;
    }
    if (String(rBrowserDownloadsBin.name || '').trim() !== 'Dowan Downloads') {
      cutx.actions.renameMediaBin(rBrowserDownloadsBin.id || RBROWSER_DOWNLOADS_BIN_ID, 'Dowan Downloads');
    }
  }, [cutx.actions, cutx.project.globalMediaPool?.bins]);
  useEffect(() => {
    if (cutxMediaPoolBins.some((bin) => bin.id === cutxSelectedPoolBin)) return;
    setCutxSelectedPoolBin('master');
  }, [cutxMediaPoolBins, cutxSelectedPoolBin]);
  useEffect(() => {
    if (!window.cinenoxDesktop?.onCloudTransferEvent) return undefined;
    return window.cinenoxDesktop.onCloudTransferEvent((event) => {
      if (!event?.id) return;
      setCloudTransferEvents((current) => ({
        ...current,
        [event.id]: event,
      }));
      if (event.status === 'completed' || event.status === 'error') {
        window.setTimeout(() => {
          setCloudTransferPlaceholders((current) => {
            if (!current[event.id]) return current;
            const next = { ...current };
            delete next[event.id];
            return next;
          });
        }, event.status === 'completed' ? 1800 : 5000);
      }
    });
  }, []);
  useEffect(() => {
    if (!footageDownloadSettingsOpen || !window.cinenoxDesktop?.getDownloadLocations) return undefined;
    let active = true;
    window.cinenoxDesktop.getDownloadLocations().then((result) => {
      if (active && !result?.canceled) setFootageDownloadLocations(result);
    }).catch(() => {});
    return () => {
      active = false;
    };
  }, [footageDownloadSettingsOpen]);

  const chooseFootageDownloadLocation = useCallback(async (kind) => {
    if (!window.cinenoxDesktop?.chooseDownloadLocation) return;
    const result = await window.cinenoxDesktop.chooseDownloadLocation(kind);
    if (!result?.canceled) setFootageDownloadLocations(result);
  }, []);
  const mediaAssetById = useMemo(
    () => new Map(globalMediaAssets.map((asset) => [asset.id, asset])),
    [globalMediaAssets],
  );
  const mediaAssetByPath = useMemo(
    () => new Map(globalMediaAssets.map((asset) => [asset.path, asset]).filter(([assetPath]) => Boolean(assetPath))),
    [globalMediaAssets],
  );
  const buildCutXStorageFallbackEntries = useCallback((folderPath) => {
    const normalizedFolder = normalizeStorageKey(folderPath);
    const folderKey = normalizedFolder || (String(folderPath || '') === '/' ? '/' : '');
    const hintPath = normalizeStorageKey(browserStorageHint?.path);
    const sourceEntries = Array.isArray(browserStorageHint?.entries) ? browserStorageHint.entries : [];
    const rootEntries = (Array.isArray(cutxStorageRoots) ? cutxStorageRoots : [])
      .filter((item) => item?.path)
      .map(createStorageRootEntry);
    const staticChildren = {
      '/': ['Applications', 'Library', 'System', 'Users'],
      '/Applications': ['Utilities', 'Creative Apps', 'System Tools'],
      '/Library': ['Application Support', 'Audio', 'Fonts', 'Preferences'],
      '/System': ['Library', 'Volumes'],
      '/Users': ['umstevansathish', 'Shared'],
      '/Users/umstevansathish': ['Desktop', 'Documents', 'Downloads', 'Movies', 'Music', 'Pictures'],
    };
    if (staticChildren[folderKey]) {
      return staticChildren[folderKey].map((name, index) => ({
        id: `${folderKey || 'root'}_${index}_${name}`,
        path: `${folderKey === '/' ? '' : folderKey}/${name}`.replace(/\/+/g, '/') || '/',
        name,
        label: name,
        isDirectory: true,
        kind: 'folder',
        extension: '',
      }));
    }

    if (normalizedFolder === '/Volumes') {
      return [{
        id: 'cutx_storage_open_folder',
        path: 'browser://pick-folder',
        name: 'Open External Folder',
        label: 'Open External Folder',
        isDirectory: false,
        requiresPicker: true,
        kind: 'folder',
        extension: '',
      }];
    }

    if (!normalizedFolder || normalizedFolder === '/') {
      if (rootEntries.length) return rootEntries;
      if (hintPath) return deriveFolderEntries(hintPath, sourceEntries);
      return sourceEntries;
    }

    if (hintPath && (hintPath === normalizedFolder || hintPath.startsWith(`${normalizedFolder}/`) || normalizedFolder.startsWith(`${hintPath}/`))) {
      const derivedEntries = deriveFolderEntries(normalizedFolder, sourceEntries);
      if (derivedEntries.length) return derivedEntries;
    }

    return [];
  }, [browserStorageHint, cutxStorageRoots]);

  const loadCutXStorageEntries = useCallback(async (folderPath, options = {}) => {
    const resolvedPath = folderPath || '';
    if (!resolvedPath) {
      setCutxCurrentStoragePath('');
      setCutxStorageEntries([]);
      setCutxStorageError('');
      return [];
    }

    setCutxStorageLoading(true);
    try {
      let entries = [];
      if (window.cinenoxDesktop?.listFolderEntries) {
        const result = await window.cinenoxDesktop.listFolderEntries(resolvedPath);
        entries = (Array.isArray(result?.entries) ? result.entries : []).filter((entry) => !isHiddenStorageEntry(entry));
        setCutxStorageError(result?.error || '');
        if (!entries.length) entries = buildCutXStorageFallbackEntries(resolvedPath);
      } else {
        entries = buildCutXStorageFallbackEntries(resolvedPath).filter((entry) => !isHiddenStorageEntry(entry));
        setCutxStorageError('');
      }
      if (normalizeStorageKey(resolvedPath) === '/') {
        setCutxRootTreeEntries(entries);
      }
      setCutxStorageTreeEntriesByPath((current) => ({
        ...current,
        [resolvedPath]: entries,
      }));
      if (!options.silent) {
        setCutxCurrentStoragePath(resolvedPath);
        setCutxStorageEntries(entries);
      }
      return entries;
    } finally {
      setCutxStorageLoading(false);
    }
  }, [buildCutXStorageFallbackEntries]);

  const openCutXStoragePath = useCallback(async (folderPath, options = {}) => {
    if (!folderPath) return [];
    const entries = await loadCutXStorageEntries(folderPath);
    setCutxStorageHistory((previous) => {
      const current = previous[cutxStorageHistoryIndex];
      if (current === folderPath && !options.forceHistory) return previous;
      const nextHistory = [...previous.slice(0, cutxStorageHistoryIndex + 1), folderPath];
      setCutxStorageHistoryIndex(nextHistory.length - 1);
      return nextHistory;
    });
    return entries;
  }, [cutxStorageHistoryIndex, loadCutXStorageEntries]);

  const goBackCutXStoragePath = useCallback(() => {
    if (cutxStorageHistoryIndex <= 0) return;
    const nextIndex = cutxStorageHistoryIndex - 1;
    const nextPath = cutxStorageHistory[nextIndex];
    if (!nextPath) return;
    setCutxStorageHistoryIndex(nextIndex);
    loadCutXStorageEntries(nextPath);
  }, [cutxStorageHistory, cutxStorageHistoryIndex, loadCutXStorageEntries]);

  const goForwardCutXStoragePath = useCallback(() => {
    if (cutxStorageHistoryIndex >= cutxStorageHistory.length - 1) return;
    const nextIndex = cutxStorageHistoryIndex + 1;
    const nextPath = cutxStorageHistory[nextIndex];
    if (!nextPath) return;
    setCutxStorageHistoryIndex(nextIndex);
    loadCutXStorageEntries(nextPath);
  }, [cutxStorageHistory, cutxStorageHistoryIndex, loadCutXStorageEntries]);
  const cutxActiveTimelineClip = useMemo(() => {
    const playhead = cutx.project.timeline.playheadFrame || 0;
    const tracks = Array.isArray(cutx.project.timeline.tracks) ? cutx.project.timeline.tracks : [];
    const soloVideoIds = new Set(tracks.filter((track) => track.type === 'video' && track.solo).map((track) => track.id));
    const videoTracks = tracks.filter((track) => track.type === 'video' && !track.muted && (!soloVideoIds.size || soloVideoIds.has(track.id)));
    for (const track of videoTracks) {
      const clip = (track.clips || []).find((item) => item.enabled !== false && playhead >= item.startFrame && playhead < item.startFrame + item.durationFrames);
      if (clip) return { ...clip, trackId: track.id };
    }
    return null;
  }, [cutx.project.timeline.playheadFrame, cutx.project.timeline.tracks]);
  const cutxActiveAudioTimelineClip = useMemo(() => {
    const playhead = cutx.project.timeline.playheadFrame || 0;
    const tracks = Array.isArray(cutx.project.timeline.tracks) ? cutx.project.timeline.tracks : [];
    const soloAudioIds = new Set(tracks.filter((track) => track.type === 'audio' && track.solo).map((track) => track.id));
    const audioTracks = tracks.filter((track) => track.type === 'audio' && !track.muted && (!soloAudioIds.size || soloAudioIds.has(track.id)));
    for (const track of audioTracks) {
      const clip = (track.clips || []).find((item) => item.enabled !== false && playhead >= item.startFrame && playhead < item.startFrame + item.durationFrames);
      if (clip) return { ...clip, trackId: track.id };
    }
    return null;
  }, [cutx.project.timeline.playheadFrame, cutx.project.timeline.tracks]);
  const cutxActiveAudioClips = useMemo(() => {
    const playhead = cutx.project.timeline.playheadFrame || 0;
    const tracks = Array.isArray(cutx.project.timeline.tracks) ? cutx.project.timeline.tracks : [];
    const soloAudioIds = new Set(tracks.filter((track) => track.type === 'audio' && track.solo).map((track) => track.id));
    return tracks
      .filter((track) => track.type === 'audio' && !track.muted && (!soloAudioIds.size || soloAudioIds.has(track.id)))
      .flatMap((track) => (
        (track.clips || [])
          .filter((clip) => clip.enabled !== false && playhead >= clip.startFrame && playhead < clip.startFrame + clip.durationFrames)
          .map((clip) => ({ ...clip, trackId: track.id }))
      ));
  }, [cutx.project.timeline.playheadFrame, cutx.project.timeline.tracks]);
  const cutxSelectedAudioClip = useMemo(() => (
    cutx.selectedClip?.type === 'audio' ? cutx.selectedClip : cutxActiveAudioTimelineClip
  ), [cutx.selectedClip, cutxActiveAudioTimelineClip]);
  const cutxSelectedVideoClip = useMemo(() => (
    cutx.selectedClip?.type !== 'audio' ? cutx.selectedClip : cutxActiveTimelineClip
  ), [cutx.selectedClip, cutxActiveTimelineClip]);
  const cutxSelectedAudioTrack = useMemo(() => {
    const tracks = Array.isArray(cutx.project.timeline.tracks) ? cutx.project.timeline.tracks : [];
    if (cutxSelectedAudioClip?.trackId) {
      return tracks.find((track) => track.id === cutxSelectedAudioClip.trackId) || null;
    }
    if (cutxActiveAudioTimelineClip?.trackId) {
      return tracks.find((track) => track.id === cutxActiveAudioTimelineClip.trackId) || null;
    }
    return tracks.find((track) => track.type === 'audio') || null;
  }, [cutx.project.timeline.tracks, cutxSelectedAudioClip, cutxActiveAudioTimelineClip]);
  const cutxAudioAssetIdsForMeters = useMemo(() => (
    [...new Set(
      cutxActiveAudioClips
        .map((clip) => clip.assetId)
        .concat(cutxSelectedAudioClip?.assetId ? [cutxSelectedAudioClip.assetId] : [])
        .filter(Boolean),
    )]
  ), [cutxActiveAudioClips, cutxSelectedAudioClip]);
  const cutxPreviewMedia = useMemo(() => {
    if (cutxActiveTimelineClip?.assetId) {
      const clipAsset = mediaAssetById.get(cutxActiveTimelineClip.assetId);
      if (clipAsset) return clipAsset;
    }
    if (activeWorkspace === 'CutX' || viewerMode === 'timeline') return null;
    if (cutx.selectedAsset) return cutx.selectedAsset;
    return globalMediaAssets[0] || null;
  }, [activeWorkspace, viewerMode, cutx.selectedAsset, globalMediaAssets, mediaAssetById, selectedMedia, cutxActiveTimelineClip, isPlaying]);
  const cutxPreviewAudioMedia = useMemo(() => {
    if (activeWorkspace !== 'CutX' || !cutxActiveAudioTimelineClip?.assetId) return null;
    return mediaAssetById.get(cutxActiveAudioTimelineClip.assetId) || null;
  }, [activeWorkspace, cutxActiveAudioTimelineClip, mediaAssetById]);
  const cutxNextPreviewMedia = useMemo(() => {
    if (activeWorkspace !== 'CutX') return null;
    const playhead = cutx.project.timeline.playheadFrame || 0;
    const tracks = Array.isArray(cutx.project.timeline.tracks) ? cutx.project.timeline.tracks : [];
    const soloVideoIds = new Set(tracks.filter((track) => track.type === 'video' && track.solo).map((track) => track.id));
    const nextClip = tracks
      .filter((track) => track.type === 'video' && !track.muted && (!soloVideoIds.size || soloVideoIds.has(track.id)))
      .flatMap((track) => track.clips || [])
      .filter((clip) => clip.enabled !== false && clip.startFrame > playhead)
      .sort((a, b) => a.startFrame - b.startFrame)[0];
    if (!nextClip?.assetId) return null;
    return globalMediaAssets.find((asset) => asset.id === nextClip.assetId) || null;
  }, [activeWorkspace, cutx.project.timeline.playheadFrame, cutx.project.timeline.tracks, globalMediaAssets]);
  const cutxActiveTransition = useMemo(() => (
    evaluateTimelineTransition(cutx.project, cutx.project.timeline.playheadFrame || 0)
  ), [cutx.project]);
  const cutxTransitionTargetMedia = useMemo(() => {
    if (!cutxActiveTransition?.targetClip?.assetId) return null;
    return globalMediaAssets.find((asset) => asset.id === cutxActiveTransition.targetClip.assetId) || null;
  }, [cutxActiveTransition, globalMediaAssets]);
  const sourceActiveMedia = useMemo(() => {
    if (activeSourceAssetId) {
      const poolAsset = mediaAssetById.get(activeSourceAssetId);
      if (poolAsset) return poolAsset;
      if (selectedMedia?.id === activeSourceAssetId) return selectedMedia;
      return null;
    }
    return selectedMedia || globalMediaAssets[0] || null;
  }, [activeSourceAssetId, globalMediaAssets, mediaAssetById, selectedMedia]);
  const sourceActiveMarks = sourceActiveMedia?.id ? (sourceMarksByAsset[sourceActiveMedia.id] || {}) : {};
  const sourceFps = Math.max(1, Number(sourceActiveMedia?.frameRate || sourceActiveMedia?.fps || cutx.project.timeline.frameRate || 24) || 24);
  const sourceDurationFrames = Math.max(1, Math.round(Number(sourceActiveMedia?.durationFrames) || Number(sourceActiveMedia?.durationSeconds || 0) * sourceFps || sourceFps));
  const hasSourceInMark = Number.isFinite(Number(sourceActiveMarks.inFrame));
  const hasSourceOutMark = Number.isFinite(Number(sourceActiveMarks.outFrame));
  const normalizedSourceInFrame = Math.max(0, Math.min(sourceDurationFrames - 1, Math.round(hasSourceInMark ? Number(sourceActiveMarks.inFrame) : 0)));
  const normalizedSourceOutFrame = Math.max(
    normalizedSourceInFrame + 1,
    Math.min(sourceDurationFrames, Math.round(hasSourceOutMark ? Number(sourceActiveMarks.outFrame) : sourceDurationFrames)),
  );
  const sourceSelectedDurationSeconds = hasSourceInMark || hasSourceOutMark
    ? Math.max(0, (normalizedSourceOutFrame - normalizedSourceInFrame) / sourceFps)
    : Math.max(0, Number(sourceActiveMedia?.durationSeconds || 0) || (sourceDurationFrames / sourceFps));
  const sourceMarksForPreview = sourceActiveMedia ? {
    inSeconds: hasSourceInMark ? normalizedSourceInFrame / sourceFps : undefined,
    outSeconds: hasSourceOutMark ? normalizedSourceOutFrame / sourceFps : undefined,
    inFrame: normalizedSourceInFrame,
    outFrame: normalizedSourceOutFrame,
  } : null;
  const activePreviewVideoClip = viewerMode === 'source'
    ? null
    : (cutxActiveTimelineClip || null);
  const activePreviewAudioClip = viewerMode === 'source'
    ? null
    : (cutxActiveAudioTimelineClip || null);
  const activePreviewMedia = viewerMode === 'source'
    ? sourceActiveMedia
    : (activePreviewVideoClip?.assetId ? (mediaAssetById.get(activePreviewVideoClip.assetId) || null) : null);
  const activePreviewAudioMedia = viewerMode === 'source'
    ? null
    : (activePreviewAudioClip?.assetId ? (mediaAssetById.get(activePreviewAudioClip.assetId) || null) : null);
  const cutxTimelineTabs = useMemo(() => {
    const uniqueTimelines = new Map();
    [...(cutx.project.timelineLibrary || []), cutx.project.timeline].forEach((timeline) => {
      if (!timeline?.id || timeline.parentTimelineId) return;
      if (!uniqueTimelines.has(timeline.id)) uniqueTimelines.set(timeline.id, timeline);
    });
    return [...uniqueTimelines.values()];
  }, [cutx.project.timeline, cutx.project.timelineLibrary]);
  const cutxActiveMarkerNote = useMemo(() => {
    const playhead = Math.max(0, Math.round(Number(cutx.project.timeline.playheadFrame) || 0));
    const frameRate = Math.max(1, Number(cutx.project.timeline.frameRate || 24) || 24);
    const tolerance = Math.max(2, Math.round(frameRate / 10));
    const timelineMarker = (cutx.project.timeline.markers || [])
      .find((marker) => Math.abs((Number(marker.frame) || 0) - playhead) <= tolerance);
    if (timelineMarker?.message) return timelineMarker.message;
    const activeClips = [activePreviewVideoClip, activePreviewAudioClip].filter(Boolean);
    for (const clip of activeClips) {
      const marker = (clip.markers || []).find((item) => (
        Math.abs((Number(clip.startFrame) || 0) + (Number(item.frameOffset) || 0) - playhead) <= tolerance
      ));
      if (marker?.message) return marker.message;
    }
    return '';
  }, [activePreviewAudioClip, activePreviewVideoClip, cutx.project.timeline.frameRate, cutx.project.timeline.markers, cutx.project.timeline.playheadFrame]);
  const timelineBottleneckActive = viewerMode === 'timeline' && timelineBottleneckMode !== 'normal';
  const timelineBottleneckOptions = [
    { id: 'normal', label: 'Normal', icon: Clapperboard },
    { id: 'clean', label: 'Test 1 Clean', icon: Grid3X3 },
    { id: 'raw', label: 'Test 3 Raw', icon: Layers3 },
  ];
  const cutxAssetMeterLevels = useMemo(() => {
    const playhead = cutx.project.timeline.playheadFrame || 0;
    return cutxActiveAudioClips.reduce((levels, clip) => {
      const peaks = audioWaveformCache[clip.assetId] || audioWaveformCache[mediaAssetById.get(clip.assetId)?.path || ''];
      const sampled = sampleWaveformPeak(peaks, clip, playhead);
      if (sampled !== null) levels[clip.assetId] = sampled;
      return levels;
    }, {});
  }, [audioWaveformCache, cutx.project.timeline.playheadFrame, cutxActiveAudioClips, mediaAssetById]);
  const cutxAudioMix = useMemo(() => (
    evaluateTimelineAudio(cutx.project, cutx.project.timeline.playheadFrame || 0, {
      assetLevels: cutxAssetMeterLevels,
    })
  ), [cutx.project, cutxAssetMeterLevels]);
  useEffect(() => {
    const tracks = Array.isArray(cutx.project.timeline?.tracks) ? cutx.project.timeline.tracks : [];
    if (!tracks.length) return;

    const mismatch = tracks.some((track) => {
      const trackId = String(track?.id || '').toUpperCase();
      const inferredType = trackId.startsWith('A') ? 'audio' : trackId.startsWith('V') ? 'video' : track?.type;
      if (inferredType && track.type !== inferredType) return true;
      return (track.clips || []).some((clip) => {
        const clipType = String(clip?.type || '').toLowerCase();
        if (track.type === 'video' && clipType === 'audio') return true;
        if (track.type === 'audio' && clipType && clipType !== 'audio') return true;
        return false;
      });
    });

    if (mismatch) {
      cutx.actions.repairTrackLayout();
    }
  }, [cutx.actions, cutx.project.timeline?.tracks]);
  const cutxRenderJobs = useMemo(() => (
    [...(cutx.project.renderQueue || [])].sort((left, right) => (left.priority || 0) - (right.priority || 0))
  ), [cutx.project.renderQueue]);
  const cutxActiveRenderCount = useMemo(() => (
    cutxRenderJobs.filter((job) => ['Queued', 'Rendering', 'Retrying'].includes(job.status)).length
  ), [cutxRenderJobs]);
  const cutxRecentExportHistory = useMemo(() => (
    [...(cutx.project.exportHistory || [])].slice(0, 4)
  ), [cutx.project.exportHistory]);
  const realDepthTaskEntries = useMemo(() => (
    [...realDepthTasks].sort((left, right) => (right.updatedAt || 0) - (left.updatedAt || 0))
  ), [realDepthTasks]);
  const realDepthSourceMedia = useMemo(() => (
    selectedMedia || cutx.selectedAsset || cutxPreviewMedia || cutxPreviewAudioMedia || globalMediaAssets[0] || null
  ), [selectedMedia, cutx.selectedAsset, cutxPreviewMedia, cutxPreviewAudioMedia, globalMediaAssets]);
  const dowanProjectContext = useMemo(() => {
    const timeline = cutx.project?.timeline || {};
    const tracks = Array.isArray(timeline.tracks) ? timeline.tracks : [];
    const selectedClip = cutx.selectedClip || null;
    const selectedTrack = selectedClip?.trackId
      ? tracks.find((track) => track.id === selectedClip.trackId) || null
      : null;
    const mediaSummary = globalMediaAssets.slice(0, 80).map((asset) => ({
      id: asset.id,
      name: asset.name,
      kind: mediaKind(asset),
      codec: asset.codec || asset.videoCodec || asset.audioCodec || '',
      resolution: asset.resolution || asset.res || '',
      frameRate: asset.frameRate || asset.fps || null,
      durationSeconds: asset.durationSeconds || asset.duration || null,
      proxyStatus: asset.proxyStatus || asset.cacheStatus || (asset.proxyPath ? 'ready' : 'none'),
      offline: asset.offline === true || asset.missing === true,
      binId: asset.binId || '',
    }));
    return {
      project: {
        id: cutx.project?.id,
        name: cutx.project?.name || 'Untitled Project',
        preset: cutx.project?.preset || '',
        dirty: Boolean(cutx.project?.dirty),
        settings: cutx.project?.settings || {},
      },
      timeline: {
        id: timeline.id,
        name: timeline.name || 'Timeline 1',
        frameRate: timeline.frameRate || 24,
        playheadFrame: timeline.playheadFrame || 0,
        inFrame: timeline.inFrame ?? null,
        outFrame: timeline.outFrame ?? null,
        snapping: timeline.snapping !== false,
        cache: timeline.cache || {},
        markerCount: Array.isArray(timeline.markers) ? timeline.markers.length : 0,
        tracks: tracks.map((track) => ({
          id: track.id,
          name: track.name,
          type: track.type,
          locked: Boolean(track.locked),
          muted: Boolean(track.muted),
          solo: Boolean(track.solo),
          clipCount: Array.isArray(track.clips) ? track.clips.length : 0,
        })),
      },
      selectedClip: selectedClip ? {
        id: selectedClip.id,
        name: selectedClip.name,
        type: selectedClip.type,
        trackId: selectedClip.trackId,
        assetId: selectedClip.assetId,
        startFrame: selectedClip.startFrame,
        durationFrames: selectedClip.durationFrames,
        inFrame: selectedClip.inFrame || 0,
        speed: selectedClip.speed || 1,
        enabled: selectedClip.enabled !== false,
        effects: (selectedClip.effects || []).map((effect) => effect.name || effect.type || effect.id),
        audioEffects: (selectedClip.audioEffects || []).map((effect) => effect.name || effect.type || effect.id),
        transitions: (selectedClip.transitions || []).map((transition) => transition.name || transition.type || transition.id),
      } : null,
      selectedTrack: selectedTrack ? {
        id: selectedTrack.id,
        name: selectedTrack.name,
        type: selectedTrack.type,
        locked: Boolean(selectedTrack.locked),
        muted: Boolean(selectedTrack.muted),
        solo: Boolean(selectedTrack.solo),
      } : null,
      selectedSequence: {
        id: timeline.id,
        name: timeline.name || 'Timeline 1',
      },
      selectedMedia: selectedMedia ? {
        id: selectedMedia.id,
        name: selectedMedia.name,
        kind: mediaKind(selectedMedia),
        codec: selectedMedia.codec || selectedMedia.videoCodec || '',
        resolution: selectedMedia.resolution || selectedMedia.res || '',
        duration: selectedMedia.duration || selectedMedia.durationSeconds || '',
        proxyStatus: selectedMedia.proxyStatus || selectedMedia.cacheStatus || (selectedMedia.proxyPath ? 'ready' : 'none'),
      } : null,
      mediaPool: {
        assetCount: globalMediaAssets.length,
        binCount: cutxMediaPoolBins.length,
        selectedBin: cutxSelectedPoolBin,
        selectedAssetIds: cutxSelectedPoolAssetIds,
        assets: mediaSummary,
      },
      playback: {
        isPlaying: Boolean(isPlaying || transportRate !== 0),
        transportRate,
        viewerMode,
        activeVideoClipId: activePreviewVideoClip?.id || null,
        activeAudioClipId: activePreviewAudioClip?.id || null,
      },
      renderQueue: cutxRenderJobs.slice(0, 20).map((job) => ({
        id: job.id,
        name: job.name || job.outputName,
        status: job.status,
        progress: job.progress || 0,
        format: job.format,
        codec: job.codec,
      })),
      exportSettings: {
        format: exportFormat,
        codec: exportCodec,
        folder: exportFolder,
        scope: exportScope,
      },
    };
  }, [
    activePreviewAudioClip?.id,
    activePreviewVideoClip?.id,
    cutx.project,
    cutx.selectedClip,
    cutxMediaPoolBins.length,
    cutxRenderJobs,
    cutxSelectedPoolAssetIds,
    cutxSelectedPoolBin,
    exportCodec,
    exportFolder,
    exportFormat,
    exportScope,
    globalMediaAssets,
    isPlaying,
    selectedMedia,
    transportRate,
    viewerMode,
  ]);
  const footageActivePoolBin = useMemo(() => (
    cutxMediaPoolBins.find((bin) => bin.id === cutxSelectedPoolBin) || cutxMediaPoolBins[0] || { id: 'master', label: 'Master', count: globalMediaAssets.length }
  ), [cutxMediaPoolBins, cutxSelectedPoolBin, globalMediaAssets.length]);
  const footageActiveStorageRoot = useMemo(() => {
    const roots = Array.isArray(cutxStorageRoots) ? cutxStorageRoots : [];
    return [...roots]
      .filter((item) => item?.path && cutxCurrentStoragePath && normalizeStorageKey(cutxCurrentStoragePath).startsWith(normalizeStorageKey(item.path)))
      .sort((left, right) => String(right.path || '').length - String(left.path || '').length)[0] || roots[0] || null;
  }, [cutxCurrentStoragePath, cutxStorageRoots]);
  const footageStorageDirectories = useMemo(() => (
    (Array.isArray(cutxStorageEntries) ? cutxStorageEntries : [])
      .filter((entry) => entry?.isDirectory)
      .sort((left, right) => String(left.label || left.name || '').localeCompare(String(right.label || right.name || '')))
  ), [cutxStorageEntries]);
  const footageTreeDirectoriesForPath = useCallback((targetPath = '') => (
    (Array.isArray(cutxStorageTreeEntriesByPath[targetPath]) ? cutxStorageTreeEntriesByPath[targetPath] : [])
      .filter((entry) => entry?.isDirectory)
      .sort((left, right) => String(left.label || left.name || '').localeCompare(String(right.label || right.name || '')))
  ), [cutxStorageTreeEntriesByPath]);
  const footageRootTreeDirectories = useMemo(() => (
    (Array.isArray(cutxRootTreeEntries) ? cutxRootTreeEntries : [])
      .filter((entry) => entry?.isDirectory)
      .sort((left, right) => String(left.label || left.name || '').localeCompare(String(right.label || right.name || '')))
  ), [cutxRootTreeEntries]);
  const footageStorageFiles = useMemo(() => (
    (Array.isArray(cutxStorageEntries) ? cutxStorageEntries : [])
      .filter((entry) => !entry?.isDirectory)
      .sort((left, right) => String(left.label || left.name || '').localeCompare(String(right.label || right.name || '')))
  ), [cutxStorageEntries]);
  const footageBrowserEntries = useMemo(() => (
    footageStorageDirectories.length ? footageStorageDirectories : footageStorageFiles
  ), [footageStorageDirectories, footageStorageFiles]);
  const footageStorageBreadcrumbItems = useMemo(() => (
    storageBreadcrumbs(cutxCurrentStoragePath)
  ), [cutxCurrentStoragePath]);
  const footageSelectedStorageEntry = useMemo(() => {
    const selectedPath = String(selectedMedia?.path || '');
    if (!selectedPath) return null;
    return (Array.isArray(cutxStorageEntries) ? cutxStorageEntries : []).find((entry) => String(entry?.path || '') === selectedPath) || null;
  }, [cutxStorageEntries, selectedMedia?.path]);
  const footageSelectedStorageEntries = useMemo(() => {
    const selectedPaths = new Set(cutxSelectedStoragePaths.map((itemPath) => String(itemPath || '')));
    return (Array.isArray(cutxStorageEntries) ? cutxStorageEntries : []).filter((entry) => selectedPaths.has(String(entry?.path || '')));
  }, [cutxSelectedStoragePaths, cutxStorageEntries]);
  const footageVisiblePoolBins = useMemo(() => {
    const manualBins = Array.isArray(cutx.project.globalMediaPool?.bins) ? cutx.project.globalMediaPool.bins : [];
    const selectedParentId = cutxSelectedPoolBin === 'master' ? '' : cutxSelectedPoolBin;
    return [...manualBins]
      .filter((bin) => String(bin.parentId || '') === selectedParentId)
      .sort((left, right) => {
        const orderDelta = (Number(left.order) || 0) - (Number(right.order) || 0);
        if (orderDelta !== 0) return orderDelta;
        return String(left.name || '').localeCompare(String(right.name || ''));
      });
  }, [cutx.project.globalMediaPool?.bins, cutxSelectedPoolBin]);
  const footageVisiblePoolAssets = useMemo(() => {
    if (!cutxSelectedPoolBin || cutxSelectedPoolBin === 'all') return globalMediaAssets;
    if (cutxSelectedPoolBin === 'master') return globalMediaAssets.filter((asset) => !asset.binId);
    return globalMediaAssets.filter((asset) => asset.binId === cutxSelectedPoolBin);
  }, [cutxSelectedPoolBin, globalMediaAssets]);
  const footageVisibleCloudPlaceholders = useMemo(() => (
    Object.values(cloudTransferPlaceholders).filter((item) => {
      const binId = cutxSelectedPoolBin === 'master' ? 'master' : cutxSelectedPoolBin;
      return Array.isArray(item.binIds) && item.binIds.includes(binId);
    })
  ), [cloudTransferPlaceholders, cutxSelectedPoolBin]);
  const footageVisiblePoolAssetIdSet = useMemo(() => (
    new Set(footageVisiblePoolAssets.map((asset) => asset.id))
  ), [footageVisiblePoolAssets]);
  const cutxSelectedPoolAssetIdSet = useMemo(() => (
    new Set(cutxSelectedPoolAssetIds)
  ), [cutxSelectedPoolAssetIds]);
  const cutxSelectedPoolAssetCount = cutxSelectedPoolAssetIds.length;
  const cutxProjectFootageCount = globalMediaAssets.length;
  const cutxCurrentBinFootageCount = footageVisiblePoolAssets.length;
  const cutxPoolListMode = cutxPoolZoom <= 4;
  const cutxPoolCardWidth = Math.round(72 + (cutxPoolZoom * 0.78));
  const footagePreviewMedia = useMemo(() => {
    const hoveredPreviewAsset = cutxHoveredPoolPreview.assetId
      ? mediaAssetById.get(cutxHoveredPoolPreview.assetId) || null
      : null;
    if (footageViewerPanel === 'preview' && hoveredPreviewAsset && !hoveredPreviewAsset.isDirectory) {
      return hoveredPreviewAsset;
    }
    if (selectedMedia?.isDirectory) return null;
    return selectedMedia || globalMediaAssets[0] || null;
  }, [cutxHoveredPoolPreview.assetId, footageViewerPanel, globalMediaAssets, mediaAssetById, selectedMedia]);
  const footagePreviewHoverTime = footageViewerPanel === 'preview' ? cutxHoveredPoolPreview.time : null;

  const updateFootagePoolHoverPreview = useCallback((asset, event) => {
    if (!asset || asset.isDirectory) return;
    if (footageViewerPanel !== 'preview') return;
    const duration = Math.max(0, Number(asset.durationSeconds || asset.duration || 0) || 0);
    if (!duration) {
      setCutxHoveredPoolPreview({ assetId: asset.id, time: 0 });
      return;
    }
    const bounds = event.currentTarget?.getBoundingClientRect?.();
    if (!bounds?.width) return;
    const ratio = Math.max(0, Math.min(1, (Number(event.clientX) - bounds.left) / bounds.width));
    setCutxHoveredPoolPreview({
      assetId: asset.id,
      time: Math.max(0, Math.min(duration, ratio * duration)),
    });
  }, [footageViewerPanel]);

  const clearFootagePoolHoverPreview = useCallback((assetId = '') => {
    setCutxHoveredPoolPreview((current) => {
      if (assetId && current.assetId && current.assetId !== assetId) return current;
      return { assetId: '', time: 0 };
    });
  }, []);

  useEffect(() => {
    const visibleAssetIds = new Set(footageVisiblePoolAssets.map((asset) => asset.id));
    setCutxSelectedPoolAssetIds((current) => current.filter((assetId) => visibleAssetIds.has(assetId)));
    setCutxPoolSelectionAnchorId((current) => (visibleAssetIds.has(current) ? current : ''));
  }, [footageVisiblePoolAssets]);

  const getFootagePoolPoint = useCallback((event) => {
    const container = footagePoolScrollRef.current;
    if (!container) return null;
    const bounds = container.getBoundingClientRect();
    return {
      x: event.clientX - bounds.left + container.scrollLeft,
      y: event.clientY - bounds.top + container.scrollTop,
    };
  }, []);

  const normalizePoolRect = useCallback((startX, startY, endX, endY) => ({
    left: Math.min(startX, endX),
    top: Math.min(startY, endY),
    right: Math.max(startX, endX),
    bottom: Math.max(startY, endY),
  }), []);

  const intersectsPoolRect = useCallback((leftRect, rightRect) => !(
    leftRect.right < rightRect.left
    || leftRect.left > rightRect.right
    || leftRect.bottom < rightRect.top
    || leftRect.top > rightRect.bottom
  ), []);

  const syncFootagePoolSelection = useCallback((selectionRect, additive = false) => {
    const container = footagePoolScrollRef.current;
    if (!container || !selectionRect) return [];
    const bounds = container.getBoundingClientRect();
    const selectedIds = [];
    const nodes = container.querySelectorAll('[data-cutx-pool-asset-id]');
    nodes.forEach((node) => {
      const assetId = node.dataset.cutxPoolAssetId;
      if (!assetId) return;
      const rect = node.getBoundingClientRect();
      const nodeRect = {
        left: rect.left - bounds.left + container.scrollLeft,
        top: rect.top - bounds.top + container.scrollTop,
        right: rect.right - bounds.left + container.scrollLeft,
        bottom: rect.bottom - bounds.top + container.scrollTop,
      };
      if (intersectsPoolRect(selectionRect, nodeRect)) selectedIds.push(assetId);
    });
    const nextSelectedIds = additive
      ? [...new Set([...cutxSelectedPoolAssetIds.filter((assetId) => footageVisiblePoolAssets.some((asset) => asset.id === assetId)), ...selectedIds])]
      : selectedIds;
    setCutxSelectedPoolAssetIds(nextSelectedIds);
    if (nextSelectedIds.length) {
      const previewAsset = mediaAssetById.get(nextSelectedIds[0]) || null;
      if (nextSelectedIds.length === 1 || !selectedMedia?.id || !nextSelectedIds.includes(selectedMedia.id)) {
        setSelectedMedia(previewAsset);
      }
      setIsPlaying(false);
    }
    return nextSelectedIds;
  }, [cutxSelectedPoolAssetIds, footageVisiblePoolAssets, intersectsPoolRect, mediaAssetById, selectedMedia?.id]);

  const beginFootagePoolMarqueeSelect = useCallback((event) => {
    if (event.button !== 0) return;
    if (event.target?.closest?.('button[data-cutx-pool-item]')) return;
    const point = getFootagePoolPoint(event);
    if (!point) return;
    event.preventDefault();
    event.stopPropagation();
    const additive = Boolean(event.metaKey || event.ctrlKey);
    if (!additive) setCutxSelectedPoolAssetIds([]);
    setCutxPoolSelectionRect({
      left: point.x,
      top: point.y,
      right: point.x,
      bottom: point.y,
    });
    footagePoolMarqueeRef.current = {
      active: true,
      pointerId: event.pointerId,
      startX: point.x,
      startY: point.y,
      currentX: point.x,
      currentY: point.y,
      additive,
    };

    const onMove = (moveEvent) => {
      if (!footagePoolMarqueeRef.current.active || moveEvent.pointerId !== footagePoolMarqueeRef.current.pointerId) return;
      const movePoint = getFootagePoolPoint(moveEvent);
      if (!movePoint) return;
      footagePoolMarqueeRef.current.currentX = movePoint.x;
      footagePoolMarqueeRef.current.currentY = movePoint.y;
      const nextRect = normalizePoolRect(
        footagePoolMarqueeRef.current.startX,
        footagePoolMarqueeRef.current.startY,
        movePoint.x,
        movePoint.y,
      );
      setCutxPoolSelectionRect(nextRect);
      syncFootagePoolSelection(nextRect, footagePoolMarqueeRef.current.additive);
    };

    const onUp = (upEvent) => {
      if (upEvent.pointerId !== footagePoolMarqueeRef.current.pointerId) return;
      const finalPoint = getFootagePoolPoint(upEvent) || { x: footagePoolMarqueeRef.current.currentX, y: footagePoolMarqueeRef.current.currentY };
      const nextRect = normalizePoolRect(
        footagePoolMarqueeRef.current.startX,
        footagePoolMarqueeRef.current.startY,
        finalPoint.x,
        finalPoint.y,
      );
      const selectedIds = syncFootagePoolSelection(nextRect, footagePoolMarqueeRef.current.additive);
      if (!selectedIds.length && !footagePoolMarqueeRef.current.additive) {
        setCutxSelectedPoolAssetIds([]);
      }
      footagePoolMarqueeRef.current.active = false;
      footagePoolMarqueeRef.current.pointerId = null;
      setCutxPoolSelectionRect(null);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  }, [getFootagePoolPoint, normalizePoolRect, syncFootagePoolSelection]);

  useEffect(() => {
    const currentAssetIds = new Set(globalMediaAssets.map((asset) => asset.id));
    setCutxSelectedPoolAssetIds((current) => current.filter((assetId) => currentAssetIds.has(assetId)));
    setCutxPoolSelectionAnchorId((current) => (currentAssetIds.has(current) ? current : ''));
  }, [globalMediaAssets]);

  const nextFootageBinName = useCallback((parentBinId = 'master') => {
    const normalizedParentId = parentBinId === 'master' ? '' : String(parentBinId || '');
    const siblingNames = new Set(
      cutxMediaPoolBins
        .filter((bin) => !bin.system && String(bin.parentId || '') === normalizedParentId)
        .map((bin) => String(bin.label || bin.name || '').trim().toLowerCase()),
    );
    let index = 1;
    while (siblingNames.has(`bin ${index}`.toLowerCase())) index += 1;
    return `Bin ${index}`;
  }, [cutxMediaPoolBins]);

  const ensureFootageTreePathLoaded = useCallback(async (targetPath = '') => {
    if (!targetPath) return [];
    if (Object.prototype.hasOwnProperty.call(cutxStorageTreeEntriesByPath, targetPath)) {
      return cutxStorageTreeEntriesByPath[targetPath] || [];
    }
    return loadCutXStorageEntries(targetPath, { silent: true });
  }, [cutxStorageTreeEntriesByPath, loadCutXStorageEntries]);

  const initializeFootageStoragePath = useCallback(async (targetPath = '') => {
    if (!targetPath) return;
    const breadcrumbPaths = storageBreadcrumbs(targetPath)
      .map((crumb) => crumb.path)
      .filter(Boolean);
    for (const path of breadcrumbPaths) {
      await loadCutXStorageEntries(path, { silent: path !== targetPath });
    }
    setCutxCurrentStoragePath(targetPath);
    setCutxStorageHistory([targetPath]);
    setCutxStorageHistoryIndex(0);
    setCutxHasExplicitStorageSelection(false);
    setCutxSelectedStoragePaths([]);
    setCutxStorageSelectionAnchorPath('');
    setCutxExpandedStorageRoots([]);
  }, [loadCutXStorageEntries]);

  const renderFootageStorageTreeNodes = (parentPath = '/', depth = 1) => (
    footageTreeDirectoriesForPath(parentPath).map((entry) => {
      const entryKey = normalizeStorageKey(entry.path) || entry.path;
      const currentStorageKey = normalizeStorageKey(cutxCurrentStoragePath) || cutxCurrentStoragePath;
      const entryExpanded = cutxExpandedStorageRoots.includes(entryKey);
      const entryIsActive = currentStorageKey === entryKey;
      const entryIsBranch = entryKey && currentStorageKey && currentStorageKey.startsWith(`${entryKey}/`);
      return (
        <div key={entry.id || entry.path}>
          <div
            className={`flex h-7 items-center pr-2 text-left leading-none ${
              entryIsActive
                ? 'bg-[#202126] text-[#f5f6fa]'
                : entryIsBranch
                  ? 'bg-[#292a31] text-[#eceff5]'
                  : 'text-[#c6cad1] hover:bg-[#2a2b31] hover:text-white'
            }`}
            style={{ fontSize: '12px' }}
          >
            <button
              type="button"
              onClick={async () => {
                const nextExpanded = !entryExpanded;
                setCutxExpandedStorageRoots((current) => (
                  nextExpanded
                    ? [...new Set([...current.filter((item) => item !== entryKey), entryKey])]
                    : current.filter((item) => item !== entryKey)
                ));
                if (nextExpanded) {
                  await ensureFootageTreePathLoaded(entry.path);
                }
              }}
              className="resolve-tree-flat h-7 w-5 shrink-0 px-0 text-[#aeb3bc]"
              style={{ marginLeft: `${Math.max(0, depth - 1) * 14}px` }}
            >
              <ChevronRight size={9} className={entryExpanded ? 'rotate-90' : ''} />
            </button>
            <button
              type="button"
              onClick={() => handleFootageStorageEntrySelect(entry)}
              className="resolve-tree-flat flex min-w-0 flex-1 items-center gap-[2px] px-0 text-left font-light tracking-[-0.02em]"
              style={{ fontSize: '12px', lineHeight: '1' }}
            >
              <span className="truncate">{entry.label || entry.name || storageLabelFromPath(entry.path)}</span>
            </button>
          </div>
          {entryExpanded ? renderFootageStorageTreeNodes(entry.path, depth + 1) : null}
        </div>
      );
    })
  );

  useEffect(() => {
    let mounted = true;
    const loadRoots = async () => {
      const preferredPath = browserStorageHint?.path || '/Users/umstevansathish';
      if (!window.cinenoxDesktop?.listStorageRoots) {
        if (!mounted) return;
        if (browserStorageHint?.path) {
          setCutxStorageRoots((current) => (
            current.length
              ? current
              : [createStorageRootEntry({ path: '/', label: 'Macintosh HD' })]
          ));
        } else {
          setCutxStorageRoots((current) => (
            current.length
              ? current
              : [createStorageRootEntry({ path: '/', label: 'Macintosh HD' })]
          ));
          if (!cutxCurrentStoragePath) {
            await initializeFootageStoragePath(preferredPath);
          }
        }
        return;
      }
      const result = await window.cinenoxDesktop.listStorageRoots();
      if (!mounted) return;
      const roots = normalizeFootageStorageRoots(result?.roots || []);
      setCutxStorageRoots((current) => {
        const currentKeys = current.map((item) => `${item.path}|${item.label}|${item.kind}`).join('\n');
        const nextKeys = roots.map((item) => `${item.path}|${item.label}|${item.kind}`).join('\n');
        return currentKeys === nextKeys ? current : roots;
      });
      if (cutxCurrentStoragePath || browserStorageHint?.path) return;
      const firstRoot = roots.find((item) => item?.path === '/Users/umstevansathish')
        || roots.find((item) => item?.path === '/')
        || roots.find((item) => item?.kind === 'external' && item?.path)
        || roots.find((item) => item?.path);
      if (!firstRoot?.path && !preferredPath) return;
      await initializeFootageStoragePath(preferredPath || firstRoot.path);
      if (!mounted) return;
    };
    loadRoots();
    return () => {
      mounted = false;
    };
  }, [browserStorageHint?.path, cutxCurrentStoragePath, initializeFootageStoragePath]);

  useEffect(() => {
    if (!browserStorageHint?.path) return;
    const derivedEntries = deriveFolderEntries(browserStorageHint.path, browserStorageHint.entries || []);
    setCutxCurrentStoragePath(browserStorageHint.path);
    setCutxStorageEntries(derivedEntries.length ? derivedEntries : (browserStorageHint.entries || []));
    setCutxStorageTreeEntriesByPath((current) => ({
      ...current,
      [browserStorageHint.path]: derivedEntries.length ? derivedEntries : (browserStorageHint.entries || []),
    }));
    setCutxStorageHistory([browserStorageHint.path]);
    setCutxStorageHistoryIndex(0);
    setCutxStorageError('');
    setCutxHasExplicitStorageSelection(false);
    setCutxSelectedStoragePaths([]);
    setCutxStorageSelectionAnchorPath('');
    setCutxExpandedStorageRoots([]);
    setCutxStorageRoots((current) => {
      return current.length ? current : [createStorageRootEntry({ path: '/', label: 'Macintosh HD' })];
    });
  }, [browserStorageHint]);


  const refreshRealDepthStatus = async () => {
    if (!window.cinenoxDesktop?.realDepthStatus) return;
    const result = await window.cinenoxDesktop.realDepthStatus();
    if (result?.canceled) return;
    setRealDepthModels(Array.isArray(result.models) ? result.models : []);
    setRealDepthRoutes(result.routes || { local: true, powerUp: false, cloud: false });
  };

  const analyzeRealDepthSystem = async (taskType = 'sceneDetect') => {
    if (!window.cinenoxDesktop?.realDepthAnalyze) return null;
    const result = await window.cinenoxDesktop.realDepthAnalyze({
      taskType,
      project: cutx.project,
    });
    if (result?.canceled) return null;
    setRealDepthSystem(result);
    return result;
  };

  const getThumbnailPath = useCallback((assetPath = '', asset = null) => {
    if (!assetPath && !asset) return '';
    const assetThumbnailPath = isProjectCachePlaceholderPath(asset?.thumbnailPath) ? '' : asset?.thumbnailPath;
    const assetThumbnail = isProjectCachePlaceholderPath(asset?.thumbnail) ? '' : asset?.thumbnail;
    return mediaThumbnailCache[assetPath]
      || assetThumbnailPath
      || assetThumbnail
      || '';
  }, [mediaThumbnailCache]);

  const requestMediaThumbnail = useCallback(async (assetPath = '') => {
    if (!assetPath) return '';
    if (mediaThumbnailCache[assetPath]) return mediaThumbnailCache[assetPath];
    if (!window.cinenoxDesktop?.getMediaThumbnail) return '';
    const pendingRequest = pendingThumbnailRequestsRef.current.get(assetPath);
    if (pendingRequest) return pendingRequest;

    const request = (async () => {
      try {
        const asset = mediaAssetByPath.get(assetPath);
        const existingPath = isProjectCachePlaceholderPath(asset?.thumbnailPath) ? '' : asset?.thumbnailPath;
        const existingThumb = isProjectCachePlaceholderPath(asset?.thumbnail) ? '' : asset?.thumbnail;
        const existing = existingPath || existingThumb || '';
        if (existing) {
          setMediaThumbnailCache((current) => (current[assetPath] === existing ? current : { ...current, [assetPath]: existing }));
          return existing;
        }
        const result = await window.cinenoxDesktop.getMediaThumbnail(assetPath);
        if (result?.status === 'ready' && result.thumbnailPath) {
          setMediaThumbnailCache((current) => (current[assetPath] === result.thumbnailPath ? current : { ...current, [assetPath]: result.thumbnailPath }));
          if (asset?.id) {
            cutx.actions.updateAsset(asset.id, {
              thumbnail: result.thumbnailPath,
              thumbnailPath: result.thumbnailPath,
            });
          }
          return result.thumbnailPath;
        }
      } catch {
        // Ignore thumbnail warmup failures.
      } finally {
        pendingThumbnailRequestsRef.current.delete(assetPath);
      }
      return '';
    })();

    pendingThumbnailRequestsRef.current.set(assetPath, request);
    return request;
  }, [cutx.actions, mediaAssetByPath, mediaThumbnailCache]);

  const getWaveformPeaks = useCallback((assetPath = '', asset = null) => {
    if (asset?.id && audioWaveformCache[asset.id]) return audioWaveformCache[asset.id];
    if (assetPath && audioWaveformCache[assetPath]) return audioWaveformCache[assetPath];
    return null;
  }, [audioWaveformCache]);

  const requestMediaWaveform = useCallback(async (assetPath = '') => {
    if (!assetPath) return [];
    const asset = mediaAssetByPath.get(assetPath);
    const cacheKeys = [asset?.id, assetPath].filter(Boolean);
    const cached = cacheKeys.map((key) => audioWaveformCache[key]).find((value) => Array.isArray(value) && value.length);
    if (cached) return cached;
    if (!window.cinenoxDesktop?.getMediaWaveform) return [];
    const pendingRequest = pendingWaveformRequestsRef.current.get(assetPath);
    if (pendingRequest) return pendingRequest;

    const request = (async () => {
      try {
        const result = await window.cinenoxDesktop.getMediaWaveform(assetPath);
        if (Array.isArray(result?.peaks) && result.peaks.length) {
          setAudioWaveformCache((current) => {
            const next = { ...current };
            cacheKeys.forEach((key) => {
              next[key] = result.peaks;
            });
            return next;
          });
          return result.peaks;
        }
      } catch {
        // Ignore waveform warmup failures.
      } finally {
        pendingWaveformRequestsRef.current.delete(assetPath);
      }
      return [];
    })();

    pendingWaveformRequestsRef.current.set(assetPath, request);
    return request;
  }, [audioWaveformCache, mediaAssetByPath]);

  useEffect(() => {
    setMediaThumbnailCache((current) => {
      let changed = false;
      const next = { ...current };
      globalMediaAssets.forEach((asset) => {
        if (!asset?.path) return;
        const thumbnailPath = isProjectCachePlaceholderPath(asset.thumbnailPath)
          ? ''
          : asset.thumbnailPath || (isProjectCachePlaceholderPath(asset.thumbnail) ? '' : asset.thumbnail) || '';
        if (!thumbnailPath || next[asset.path] === thumbnailPath) return;
        next[asset.path] = thumbnailPath;
        changed = true;
      });
      return changed ? next : current;
    });
  }, [globalMediaAssets]);

  useEffect(() => {
    if (!window.cinenoxDesktop?.getMediaMetadata) return undefined;
    const timelineFps = Math.max(1, Number(cutx.project.timeline.frameRate || cutx.project.settings.frameRate) || 23.976);
    const candidates = globalMediaAssets.filter((asset) => (
      asset?.path
      && ['video', 'audio', 'raw'].includes(asset.kind || asset.type)
      && !probedMediaPathsRef.current.has(asset.path)
    ));
    if (!candidates.length) return undefined;
    candidates.forEach((asset) => probedMediaPathsRef.current.add(asset.path));

    Promise.all(candidates.map(async (asset) => {
      try {
        const probe = await window.cinenoxDesktop.getMediaMetadata(asset.path);
        if (probe?.status !== 'ready' || !(Number(probe.duration) > 0)) return;
        const durationSeconds = Number(probe.duration);
        cutx.actions.updateAsset(asset.id, {
          durationSeconds,
          durationFrames: Math.max(1, Math.round(durationSeconds * timelineFps)),
          frameRate: Number(probe.fps) || asset.frameRate || timelineFps,
          resolution: probe.width && probe.height ? `${probe.width}x${probe.height}` : asset.resolution,
          metadata: {
            ...(asset.metadata || {}),
            codec: probe.codec || asset.metadata?.codec,
            pixelFormat: probe.pixelFormat || asset.metadata?.pixelFormat,
          },
        });
      } catch {
        probedMediaPathsRef.current.delete(asset.path);
      }
    }));

    return undefined;
  }, [globalMediaAssets, cutx.actions, cutx.project.settings.frameRate, cutx.project.timeline.frameRate]);

  useEffect(() => {
    const thumbnailPaths = [];
    const waveformPaths = [];
    const pushUnique = (bucket, value) => {
      if (!value || bucket.includes(value)) return;
      bucket.push(value);
    };

    pushUnique(thumbnailPaths, selectedMedia?.path);
    pushUnique(thumbnailPaths, cutxPreviewMedia?.path);
    pushUnique(thumbnailPaths, cutxNextPreviewMedia?.path);

    globalMediaAssets.forEach((asset) => {
      const kind = asset?.kind || asset?.type || '';
      if (['video', 'image', 'raw', 'vfx'].includes(kind) && thumbnailPaths.length < 18) {
        pushUnique(thumbnailPaths, asset.path);
      }
      if (['audio', 'video', 'raw'].includes(kind) && waveformPaths.length < 10) {
        pushUnique(waveformPaths, asset.path);
      }
    });

    cutx.project.timeline?.tracks?.forEach((track) => {
      track?.clips?.forEach((clip) => {
        const asset = mediaAssetById.get(clip.assetId);
        const kind = asset?.kind || asset?.type || '';
        if (['video', 'image', 'raw', 'vfx'].includes(kind) && thumbnailPaths.length < 28) {
          pushUnique(thumbnailPaths, asset?.path);
        }
        if (['audio', 'video', 'raw'].includes(kind) && waveformPaths.length < 18) {
          pushUnique(waveformPaths, asset?.path);
        }
      });
    });

    if (!thumbnailPaths.length && !waveformPaths.length) return undefined;

    const timer = window.setTimeout(() => {
      thumbnailPaths.forEach((assetPath) => {
        requestMediaThumbnail(assetPath).catch(() => {});
      });
      waveformPaths.forEach((assetPath) => {
        requestMediaWaveform(assetPath).catch(() => {});
      });
    }, 80);

    return () => window.clearTimeout(timer);
  }, [
    cutx.project.timeline,
    cutxNextPreviewMedia?.path,
    cutxPreviewMedia?.path,
    globalMediaAssets,
    mediaAssetById,
    requestMediaThumbnail,
    requestMediaWaveform,
    selectedMedia?.path,
  ]);

  useEffect(() => {
    if (!cutxAudioAssetIdsForMeters.length) return undefined;
    let active = true;
    cutxAudioAssetIdsForMeters.forEach((assetId) => {
      const asset = mediaAssetById.get(assetId);
      if (audioWaveformCache[assetId] || (asset?.path && audioWaveformCache[asset.path])) return;
      if (!asset?.path) return;
      requestMediaWaveform(asset.path).then((peaks) => {
        if (!active || !Array.isArray(peaks) || !peaks.length) return;
        setAudioWaveformCache((current) => {
          if (current[assetId] && current[asset.path]) return current;
          return {
            ...current,
            [assetId]: peaks,
            [asset.path]: peaks,
          };
        });
      }).catch(() => {});
    });
    return () => {
      active = false;
    };
  }, [audioWaveformCache, cutxAudioAssetIdsForMeters, mediaAssetById, requestMediaWaveform]);

  useEffect(() => {
    if (selectedMedia?.isStoragePreview || selectedMedia?.browserEntry || selectedMedia?.browserPending) return;
    if (selectedMedia && globalMediaAssets.some((asset) => asset.id === selectedMedia.id)) return;
    if (globalMediaAssets.length) {
      setSelectedMedia(globalMediaAssets[0]);
    }
  }, [globalMediaAssets, selectedMedia]);

  useEffect(() => {
    if (!selectedMedia?.id) return;
    if (selectedMedia?.isStoragePreview || selectedMedia?.browserEntry || selectedMedia?.browserPending) return;
    const freshSelectedMedia = globalMediaAssets.find((asset) => asset.id === selectedMedia.id);
    if (freshSelectedMedia && freshSelectedMedia !== selectedMedia) {
      setSelectedMedia(freshSelectedMedia);
    }
  }, [globalMediaAssets, selectedMedia]);

  useEffect(() => {
    if (!window.cinenoxDesktop?.getMediaStatus || !globalMediaAssets.length) return undefined;
    let active = true;

    const syncMediaStatus = async () => {
      const assetsToCheck = globalMediaAssets.filter((asset) => asset?.id && asset.path);
      await Promise.all(assetsToCheck.map(async (asset) => {
        try {
          const result = await window.cinenoxDesktop.getMediaStatus(asset.path);
          if (!active) return;
          const nextOffline = result?.status === 'missing' || result?.exists === false;
          const currentSignature = `${asset.path}::${nextOffline ? 'offline' : 'ready'}`;
          if (mediaStatusSyncRef.current.get(asset.id) === currentSignature) return;
          mediaStatusSyncRef.current.set(asset.id, currentSignature);
          if (asset.offline !== nextOffline) {
            cutx.actions.updateAsset(asset.id, { offline: nextOffline });
          }
        } catch {
          // Ignore transient status probe failures.
        }
      }));
    };

    syncMediaStatus().catch(() => {});
    return () => {
      active = false;
    };
  }, [globalMediaAssets, cutx.actions]);

  useEffect(() => {
    if (!window.cinenoxDesktop?.warmMediaCaches) return undefined;
    const playhead = cutx.project.timeline.playheadFrame || 0;
    const tracks = Array.isArray(cutx.project.timeline.tracks) ? cutx.project.timeline.tracks : [];
    const visibleVideoPaths = tracks
      .filter((track) => track.type === 'video' && !track.muted)
      .flatMap((track) => (track.clips || []))
      .filter((clip) => clip?.assetId)
      .map((clip) => ({
        distance: Math.min(
          Math.abs((clip.startFrame || 0) - playhead),
          Math.abs(((clip.startFrame || 0) + (clip.durationFrames || 0)) - playhead),
        ),
        path: mediaAssetById.get(clip.assetId)?.path || '',
      }))
      .filter((entry) => entry.path)
      .sort((left, right) => left.distance - right.distance)
      .slice(0, 6)
      .map((entry) => entry.path);
    const paths = [
      selectedMedia?.path,
      cutxPreviewMedia?.path,
      cutxNextPreviewMedia?.path,
      cutxPreviewAudioMedia?.path,
      ...visibleVideoPaths,
      ...cutxActiveAudioClips.map((clip) => mediaAssetById.get(clip.assetId)?.path || ''),
    ].filter(Boolean);
    const prioritizedPaths = [...new Set(paths)].slice(0, 12);
    if (!prioritizedPaths.length) return undefined;
    const timer = window.setTimeout(() => {
      window.cinenoxDesktop.warmMediaCaches({
        paths: prioritizedPaths,
        priority: 'high',
      }).catch(() => {});
    }, 180);
    return () => window.clearTimeout(timer);
  }, [cutx.project.timeline.playheadFrame, cutx.project.timeline.tracks, cutxActiveAudioClips, cutxNextPreviewMedia?.path, cutxPreviewAudioMedia?.path, cutxPreviewMedia?.path, mediaAssetById, selectedMedia?.path]);

  useEffect(() => {
    if (!window.cinenoxDesktop?.writeTimelineCache) return undefined;
    const timer = window.setTimeout(() => {
      window.cinenoxDesktop.writeTimelineCache({
        projectId: cutx.project.id || 'active-project',
        timeline: cutx.project.timeline,
      }).catch(() => {});
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [cutx.project.id, cutx.project.timeline]);

  useEffect(() => {
    if (projectRecoveryLoadedRef.current) return;
    projectRecoveryLoadedRef.current = true;
    let active = true;

    const restoreProjectSnapshot = async () => {
      try {
        const desktopSnapshot = await window.cinenoxDesktop?.readProjectSnapshot?.('active-project');
        if (active && desktopSnapshot?.status === 'ready' && desktopSnapshot.project) {
          cutx.restoreProject(desktopSnapshot.project, 'Crash recovery restored');
          return;
        }
      } catch {
        // Ignore desktop recovery read failures.
      }

      try {
        const savedProject = localStorage.getItem('cinenox.recovery.project.cnx');
        if (active && savedProject) {
          cutx.restoreProject(savedProject, 'Autosave restored');
        }
      } catch {
        // Ignore browser storage recovery failures.
      }
    };

    restoreProjectSnapshot().catch(() => {});
    return () => {
      active = false;
    };
  }, [cutx.restoreProject]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem('cinenox.recovery.project.cnx', cutx.serializeProject());
      } catch {
        // Ignore browser storage autosave failures.
      }
      window.cinenoxDesktop?.writeProjectSnapshot?.({
        key: 'active-project',
        project: cutx.project,
      }).catch(() => {});
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [cutx.project, cutx.serializeProject]);

  useEffect(() => {
    const allowedCodecs = exportCodecOptionsForFormat(exportFormat);
    if (!allowedCodecs.includes(exportCodec)) {
      setExportCodec(allowedCodecs[0] || 'H264');
    }
  }, [exportCodec, exportFormat]);

  useEffect(() => {
    if (!window.cinenoxDesktop?.onMediaServerInfo) return undefined;
    const unsubscribe = window.cinenoxDesktop.onMediaServerInfo((payload) => {
      if (payload?.baseUrl) setMediaServerBaseUrl(String(payload.baseUrl));
    });
    window.cinenoxDesktop.getMediaServerInfo?.().then((payload) => {
      if (payload?.baseUrl) setMediaServerBaseUrl(String(payload.baseUrl));
    }).catch(() => {});
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!window.cinenoxDesktop?.onExportEvent) return undefined;
    return window.cinenoxDesktop.onExportEvent((event) => {
      const job = event?.job;
      const jobId = job?.id || event?.jobId;
      if (!jobId || !job) return;
      cutx.actions.updateRenderJob(jobId, job);
    });
  }, [cutx.actions]);

  useEffect(() => {
    try {
      const savedRoute = localStorage.getItem('realdepth.route.preference');
      if (savedRoute && REALDEPTH_ROUTE_DEFINITIONS[savedRoute]) {
        setRealDepthPreferredRoute(savedRoute);
      }
      const remember = localStorage.getItem('realdepth.route.remember');
      if (remember === '1') setRealDepthRememberChoice(true);
    } catch {
      // Ignore browser storage failures.
    }
    refreshRealDepthStatus().catch(() => {});
  }, []);

  useEffect(() => {
    if (!window.cinenoxDesktop?.onRealDepthEvent) return undefined;
    return window.cinenoxDesktop.onRealDepthEvent((event) => {
      if (event?.type === 'model' && event?.modelId) {
        setRealDepthModels((current) => current.map((model) => (
          model.id === event.modelId
            ? {
              ...model,
              status: event.status || model.status,
              error: event.error || '',
            }
            : model
        )));
      }
      if (event?.type === 'runtime') {
        setRealDepthTasks((current) => [
          {
            id: 'runtime',
            taskType: 'runtime',
            label: 'RealDepth Runtime',
            message: event.message || event.error || 'Preparing runtime',
            progress: event.progress || 0,
            route: 'local',
            updatedAt: Date.now(),
          },
          ...current.filter((item) => item.id !== 'runtime'),
        ]);
      }
      if (event?.type === 'task') {
        const taskId = `${event.taskType || 'task'}_${event.route || 'local'}`;
        setRealDepthTasks((current) => {
          const existing = current.find((item) => item.id === taskId) || {};
          const nextTask = {
            ...existing,
            id: taskId,
            taskType: event.taskType || existing.taskType || 'task',
            label: realDepthTaskById(event.taskType || existing.taskType || '')?.label || event.taskType || existing.label || 'RealDepth Task',
            message: event.message || existing.message || '',
            progress: Number(event.progress ?? existing.progress) || 0,
            route: event.route || existing.route || 'local',
            result: event.result || existing.result || null,
            updatedAt: Date.now(),
          };
          return [nextTask, ...current.filter((item) => item.id !== taskId)].slice(0, 12);
        });
        if (event.status === 'complete' && ['directorSuggest', 'autoRoughCut'].includes(event.taskType || '')) {
          setRealDepthLastDirectorResult(event.result || null);
        }
      }
    });
  }, []);

  useEffect(() => {
    try {
      if (realDepthRememberChoice) {
        localStorage.setItem('realdepth.route.preference', realDepthPreferredRoute);
        localStorage.setItem('realdepth.route.remember', '1');
      } else {
        localStorage.removeItem('realdepth.route.remember');
      }
    } catch {
      // Ignore browser storage failures.
    }
  }, [realDepthPreferredRoute, realDepthRememberChoice]);

  useEffect(() => {
    layoutRef.current = layout;
  }, [layout]);

  useEffect(() => {
    cutxPlayheadRef.current = cutx.project.timeline.playheadFrame || 0;
    cutxFrameRateRef.current = cutx.project.timeline.frameRate || 24;
    cutxTimelineLengthRef.current = cutx.timelineLength || 0;
  }, [cutx.project.timeline.playheadFrame, cutx.project.timeline.frameRate, cutx.timelineLength]);

  const resetCutXPlaybackClock = useCallback((frame = cutxPlayheadRef.current) => {
    const safeFrame = Math.max(0, Math.round(Number(frame) || 0));
    timelinePlaybackClockRef.current = {
      startedAt: 0,
      baseFrame: safeFrame,
      lastFrame: safeFrame,
    };
  }, []);

  const stopCutXTransport = useCallback(() => {
    cutxTransportRemainderRef.current = 0;
    resetCutXPlaybackClock(cutxPlayheadRef.current);
    setTransportRate(0);
    setIsPlaying(false);
  }, [resetCutXPlaybackClock]);

  const startCutXPlayback = useCallback((rate = 1) => {
    resetCutXPlaybackClock(cutxPlayheadRef.current);
    cutxTransportRemainderRef.current = 0;
    setTransportRate(Math.max(1, Number(rate) || 1));
    setIsPlaying(true);
  }, [resetCutXPlaybackClock]);

  const seekCutXPlayhead = useCallback((frame) => {
    const nextFrame = Math.max(0, Math.round(Number(frame) || 0));
    cutxPlayheadRef.current = nextFrame;
    cutxTransportRemainderRef.current = 0;
    resetCutXPlaybackClock(nextFrame);
    cutx.actions.setPlayhead(nextFrame);
    setTimelineSeekRevision((current) => current + 1);
  }, [cutx.actions, resetCutXPlaybackClock]);

  const handleTimelineClipEnded = useCallback(() => {
    const activeClip = cutxActiveTimelineClip || cutxActiveAudioTimelineClip;
    const timelineLength = Math.max(0, cutxTimelineLengthRef.current || cutx.timelineLength || 0);
    const nextFrame = activeClip
      ? Math.max(0, (Number(activeClip.startFrame) || 0) + Math.max(1, Number(activeClip.durationFrames) || 1))
      : Math.max(0, (cutxPlayheadRef.current || 0) + 1);

    if (nextFrame >= timelineLength) {
      resetCutXPlaybackClock(timelineLength);
      cutx.actions.scrubPlayhead(timelineLength);
      stopCutXTransport();
      return;
    }

    resetCutXPlaybackClock(nextFrame);
    cutxPlayheadRef.current = nextFrame;
    cutx.actions.scrubPlayhead(nextFrame);
    setTransportRate((current) => (current > 0 ? current : 1));
    setIsPlaying(true);
  }, [cutx.actions, cutx.timelineLength, cutxActiveAudioTimelineClip, cutxActiveTimelineClip, resetCutXPlaybackClock, stopCutXTransport]);

  const shuttleCutXPlayback = (direction = 1) => {
    if (Math.abs(direction) < 1) {
      cutxTransportRemainderRef.current = 0;
      setTransportRate(direction);
      setIsPlaying(direction > 0);
      return;
    }
    const ladder = [1, 2, 4, 8];
    const minimumMagnitude = Math.abs(direction) > 1 ? 2 : 1;
    const currentMagnitude = transportRate && Math.sign(transportRate) === Math.sign(direction)
      ? Math.abs(transportRate)
      : 0;
    const nextMagnitude = ladder.find((item) => item > currentMagnitude && item >= minimumMagnitude) || ladder[ladder.length - 1];
    cutxTransportRemainderRef.current = 0;
    resetCutXPlaybackClock(cutxPlayheadRef.current);
    setTransportRate(nextMagnitude * Math.sign(direction));
    setIsPlaying(direction > 0);
  };

  const openSourceMedia = useCallback((media, clip = null) => {
    if (!media?.id) return;
    setSelectedMedia(media);
    setViewerMode('source');
    setCutxWorkspaceMode('editor');
    setActiveSourceAssetId(media.id);
    setIsPlaying(false);
    setTransportRate(0);
    setSourceTabs((current) => {
      if (current.some((item) => item.id === media.id)) return current;
      return [...current, { id: media.id, name: media.name || 'Source' }].slice(-8);
    });
    if (clip) {
      const fps = Math.max(1, Number(media.frameRate || media.fps || cutx.project.timeline.frameRate || 24) || 24);
      const inFrame = Math.max(0, Math.round(Number(clip.inFrame) || 0));
      const outFrame = Math.max(inFrame + 1, Math.round(inFrame + (Number(clip.durationFrames) || 1) * Math.max(0.05, Number(clip.speed) || 1)));
      setSourceMarksByAsset((current) => ({
        ...current,
        [media.id]: {
          ...(current[media.id] || {}),
          inFrame,
          outFrame,
          lastClipId: clip.id,
          lastTrackId: clip.trackId,
          lastViewerFrame: inFrame,
          sourceFps: fps,
        },
      }));
      setSourceViewerState({ time: inFrame / fps, duration: Number(media.durationSeconds) || 0 });
      setSourceAvMode(clip.type === 'audio' ? 'audio-only' : 'video+audio');
    }
  }, [cutx.project.timeline.frameRate]);

  const handleViewerStateChange = useCallback((state) => {
    if (state?.role === 'source') {
      setFootageViewerMeter((current) => {
        const nextLeft = Math.max(0, Math.min(1, Number(state?.meterLeft) || 0));
        const nextRight = Math.max(0, Math.min(1, Number(state?.meterRight) || 0));
        const nextDbLabel = String(state?.dbLabel || '-inf');
        if (
          Math.abs((current.left || 0) - nextLeft) < 0.01
          && Math.abs((current.right || 0) - nextRight) < 0.01
          && String(current.dbLabel || '-inf') === nextDbLabel
        ) {
          return current;
        }
        return { left: nextLeft, right: nextRight, dbLabel: nextDbLabel };
      });
      setSourceViewerState((current) => {
        const nextTime = Number(state.time) || 0;
        const nextDuration = Number(state.duration) || 0;
        if (Math.abs((current.time || 0) - nextTime) < 0.01 && Math.abs((current.duration || 0) - nextDuration) < 0.01) return current;
        return { time: nextTime, duration: nextDuration };
      });
      return;
    }
    if (state?.role !== 'timeline' || !Number.isFinite(Number(state?.timelineFrame))) return;
    const nextFrame = Math.max(0, Math.round(Number(state.timelineFrame) || 0));
    timelineViewerSyncRef.current = {
      at: performance.now(),
      frame: nextFrame,
    };
  }, []);

  useEffect(() => {
    if (activeWorkspace !== 'CutX' || !isPlaying || transportRate <= 0) return undefined;
    let frameHandle = 0;
    const tick = (now) => {
      const fps = Math.max(1, Number(cutxFrameRateRef.current) || 24);
      const timelineLength = Math.max(0, Number(cutxTimelineLengthRef.current) || 0);
      const clock = timelinePlaybackClockRef.current;
      if (!clock.startedAt) {
        clock.startedAt = now;
        clock.baseFrame = Math.max(0, Math.round(Number(cutxPlayheadRef.current) || 0));
        clock.lastFrame = clock.baseFrame;
      }
      const elapsedFrames = ((now - clock.startedAt) / 1000) * fps * Math.max(0, Number(transportRate) || 0);
      const unclampedFrame = Math.max(clock.baseFrame, Math.round(clock.baseFrame + elapsedFrames));
      const nextFrame = timelineLength > 0
        ? Math.max(0, Math.min(timelineLength, unclampedFrame))
        : unclampedFrame;

      if (nextFrame > clock.lastFrame) {
        clock.lastFrame = nextFrame;
        cutxPlayheadRef.current = nextFrame;
        cutx.actions.scrubPlayhead(nextFrame);
      }

      if (timelineLength > 0 && nextFrame >= timelineLength) {
        stopCutXTransport();
        return;
      }
      frameHandle = window.requestAnimationFrame(tick);
    };
    frameHandle = window.requestAnimationFrame(tick);
    return () => {
      if (frameHandle) window.cancelAnimationFrame(frameHandle);
    };
  }, [activeWorkspace, cutx.actions, isPlaying, stopCutXTransport, transportRate]);

  const handleTimelinePlaybackDiagnostics = useCallback((metrics) => {
    const now = performance.now();
    if (now - timelineBottleneckMetricUpdateRef.current < 250) return;
    timelineBottleneckMetricUpdateRef.current = now;
    setTimelineBottleneckMetrics((current) => ({
      ...current,
      ...(metrics || {}),
    }));
  }, []);

  const currentSourceFrame = useCallback(() => (
    Math.max(0, Math.min(sourceDurationFrames - 1, Math.round((Number(sourceViewerState.time) || 0) * sourceFps)))
  ), [sourceDurationFrames, sourceFps, sourceViewerState.time]);

  const markSourcePoint = useCallback((edge) => {
    if (!sourceActiveMedia?.id) return;
    const frame = currentSourceFrame();
    setSourceMarksByAsset((current) => {
      const existing = current[sourceActiveMedia.id] || {};
      const next = { ...existing, lastViewerFrame: frame, sourceFps };
      if (edge === 'in') {
        next.inFrame = frame;
        if (Number.isFinite(Number(next.outFrame)) && next.outFrame <= frame) next.outFrame = Math.min(sourceDurationFrames, frame + 1);
      }
      if (edge === 'out') {
        next.outFrame = Math.max(1, frame);
        if (Number.isFinite(Number(next.inFrame)) && next.inFrame >= next.outFrame) next.inFrame = Math.max(0, next.outFrame - 1);
      }
      return { ...current, [sourceActiveMedia.id]: next };
    });
  }, [currentSourceFrame, sourceActiveMedia?.id, sourceDurationFrames, sourceFps]);

  const clearSourceMarks = useCallback((mode = 'both') => {
    if (!sourceActiveMedia?.id) return;
    setSourceMarksByAsset((current) => {
      const existing = { ...(current[sourceActiveMedia.id] || {}) };
      if (mode === 'in' || mode === 'both') delete existing.inFrame;
      if (mode === 'out' || mode === 'both') delete existing.outFrame;
      return { ...current, [sourceActiveMedia.id]: existing };
    });
  }, [sourceActiveMedia?.id]);

  const sourceEditOptions = useCallback((editMode, overrides = {}) => {
    if (!sourceActiveMedia?.id) return null;
    if (!mediaAssetById.has(sourceActiveMedia.id)) return null;
    const selectedTimelineTrackId = selectedClip?.trackId || cutx.selectedClip?.trackId || null;
    const timelineHasRange = Number.isFinite(Number(cutx.project.timeline.inFrame))
      && Number.isFinite(Number(cutx.project.timeline.outFrame))
      && cutx.project.timeline.outFrame > cutx.project.timeline.inFrame;
    const audioOnlyModes = ['audio-only', 'left-audio', 'right-audio', 'mono-mix', 'separate-audio'];
    const isAudioOnly = audioOnlyModes.includes(overrides.avMode || sourceAvMode);
    const defaultTrackId = isAudioOnly ? 'A1' : 'V1';
    const resolvedTrackId = overrides.trackId || (editMode === 'replace' ? (selectedTimelineTrackId || defaultTrackId) : defaultTrackId);
    return {
      assetId: sourceActiveMedia.id,
      editMode,
      avMode: overrides.avMode || sourceAvMode,
      trackId: resolvedTrackId,
      audioTrackId: overrides.audioTrackId || (isAudioOnly ? 'A1' : 'A1'),
      videoTrackId: overrides.videoTrackId || (isAudioOnly ? null : 'V1'),
      startFrame: overrides.startFrame ?? cutx.project.timeline.playheadFrame ?? 0,
      sourceInFrame: overrides.sourceInFrame ?? normalizedSourceInFrame,
      sourceOutFrame: overrides.sourceOutFrame ?? normalizedSourceOutFrame,
      timelineInFrame: timelineHasRange ? cutx.project.timeline.inFrame : undefined,
      timelineOutFrame: timelineHasRange ? cutx.project.timeline.outFrame : undefined,
      targetClipId: overrides.targetClipId || cutx.selectedClipId || selectedClip?.id || null,
    };
  }, [
    cutx.project.timeline.inFrame,
    cutx.project.timeline.outFrame,
    cutx.project.timeline.playheadFrame,
    cutx.selectedClip?.trackId,
    cutx.selectedClipId,
    normalizedSourceInFrame,
    normalizedSourceOutFrame,
    selectedClip?.id,
    selectedClip?.trackId,
    mediaAssetById,
    sourceActiveMedia?.id,
    sourceAvMode,
  ]);

  const runSourceEdit = useCallback((editMode, overrides = {}) => {
    const options = sourceEditOptions(editMode, overrides);
    if (!options) return;
    cutx.actions.sourceEdit(options);
    setViewerMode('timeline');
    setCutxWorkspaceMode('editor');
    setIsPlaying(false);
  }, [cutx.actions, sourceEditOptions]);

  const matchFrameToSource = useCallback((clipOverride = null) => {
    const clip = clipOverride || selectedClip || cutx.selectedClip || cutxActiveTimelineClip || cutxActiveAudioTimelineClip;
    if (!clip?.assetId) return;
    const media = mediaAssetById.get(clip.assetId);
    if (!media) return;
    openSourceMedia(media, clip);
  }, [cutx.selectedClip, cutxActiveAudioTimelineClip, cutxActiveTimelineClip, mediaAssetById, openSourceMedia, selectedClip]);

  const sourceDragPayloadForMedia = useCallback((media) => {
    if (!media?.id || viewerMode !== 'source' || media.id !== sourceActiveMedia?.id) return {};
    return {
      sourceInFrame: normalizedSourceInFrame,
      sourceOutFrame: normalizedSourceOutFrame,
      avMode: sourceAvMode,
      sourceSelected: true,
    };
  }, [normalizedSourceInFrame, normalizedSourceOutFrame, sourceActiveMedia?.id, sourceAvMode, viewerMode]);

  useEffect(() => {
    const onPointerMove = (event) => {
      const resizeTarget = resizeRef.current;
      const workspace = workspaceRef.current;
      if (!resizeTarget || !workspace) return;

      const bounds = workspace.getBoundingClientRect();
      const handleWidth = 6;
      const minPreviewWidth = activeWorkspace === 'FOOTAGE' ? 640 : 360;
      const minPanelWidth = 220;
      const current = layoutRef.current;
      const leftWidth = isMediaCollapsed ? 48 : current.mediaWidth;
      const rightWidth = activeWorkspace === 'CutX'
        ? (isInspectorCollapsed ? 48 : current.inspectorWidth)
        : activeWorkspace === 'FOOTAGE'
          ? (isInspectorCollapsed ? 0 : current.inspectorWidth)
          : 0;

      if (resizeTarget === 'media') {
        const maxWidth = Math.max(minPanelWidth, bounds.width - rightWidth - minPreviewWidth - handleWidth * 2);
        const nextWidth = Math.max(minPanelWidth, Math.min(event.clientX - bounds.left, maxWidth));
        setLayout((prev) => ({ ...prev, mediaWidth: nextWidth }));
      }

      if (resizeTarget === 'footageMedia') {
        const maxWidth = Math.max(380, bounds.width - minPreviewWidth - handleWidth);
        const nextWidth = Math.max(380, Math.min(event.clientX - bounds.left, maxWidth));
        setFootageStorageWidth(nextWidth);
      }

      if (resizeTarget === 'footageCloud') {
        const maxWidth = Math.max(300, Math.min(780, bounds.width - minPreviewWidth - handleWidth));
        const nextWidth = Math.max(300, Math.min(bounds.right - event.clientX, maxWidth));
        setFootageCloudWidth(nextWidth);
      }

      if (resizeTarget === 'inspector') {
        const maxWidth = Math.max(minPanelWidth, bounds.width - leftWidth - minPreviewWidth - handleWidth * 2);
        const nextWidth = Math.max(minPanelWidth, Math.min(bounds.right - event.clientX, maxWidth));
        setLayout((prev) => ({ ...prev, inspectorWidth: nextWidth }));
      }

      if (resizeTarget === 'timeline') {
        const minTopHeight = 320;
        const minBottomHeight = 260;
        const nextTopHeight = Math.max(
          minTopHeight,
          Math.min(event.clientY - bounds.top, bounds.height - minBottomHeight)
        );
        const nextSplit = Math.max(40, Math.min(72, (nextTopHeight / bounds.height) * 100));
        setLayout((prev) => ({ ...prev, topSplit: nextSplit }));
      }
    };

    const onPointerUp = () => {
      resizeRef.current = null;
      document.body.style.userSelect = '';
      document.body.style.cursor = '';
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [activeWorkspace, isMediaCollapsed, isInspectorCollapsed]);

  useEffect(() => {
    if (activeWorkspace === 'FOOTAGE') {
      setIsInspectorCollapsed(true);
    }
  }, [activeWorkspace]);

  useEffect(() => {
    if (activeWorkspace !== 'CutX' && transportRate !== 0) {
      stopCutXTransport();
    }
  }, [activeWorkspace, transportRate]);

  const handleCreateTimeline = useCallback((options = {}) => {
    const promptForName = options.promptForName === true;
    const defaultName = `Timeline ${Math.max(1, cutxTimelineTabs.length + 1)}`;
    const requestedName = promptForName
      ? window.prompt('New timeline name', defaultName)
      : defaultName;
    if (requestedName === null) return;
    cutx.actions.createTimeline(String(requestedName || '').trim() || defaultName);
    setSelectedClip(null);
    setViewerMode('timeline');
    setCutxWorkspaceMode('editor');
    setIsPlaying(false);
  }, [cutx.actions, cutxTimelineTabs.length]);

  const handleOpenTimelineTab = useCallback((timelineId) => {
    if (!timelineId) return;
    cutx.actions.openTimeline(timelineId);
    setSelectedClip(null);
    setViewerMode('timeline');
    setCutxWorkspaceMode('editor');
    setIsPlaying(false);
  }, [cutx.actions]);

  const handleRenameTimeline = useCallback((timelineId = cutx.project.timeline?.id || '') => {
    const currentTimeline = cutxTimelineTabs.find((item) => item.id === timelineId) || cutx.project.timeline || null;
    if (!currentTimeline?.id) return;
    const currentName = String(currentTimeline.name || 'Timeline 1').trim() || 'Timeline 1';
    const requestedName = window.prompt('Rename timeline', currentName);
    if (requestedName === null) return;
    const nextName = String(requestedName || '').trim() || currentName;
    cutx.actions.renameTimeline(currentTimeline.id, nextName);
  }, [cutx.actions, cutx.project.timeline, cutxTimelineTabs]);

  const handleDeleteTimeline = useCallback((timelineId = '') => {
    const targetTimeline = cutxTimelineTabs.find((item) => item.id === timelineId) || null;
    if (!targetTimeline?.id || cutxTimelineTabs.length <= 1) return;
    const confirmed = window.confirm(`Delete timeline "${targetTimeline.name || 'Timeline'}"?`);
    if (!confirmed) return;
    cutx.actions.deleteTimeline(targetTimeline.id);
    setSelectedClip(null);
    setViewerMode('timeline');
    setCutxWorkspaceMode('editor');
    setIsPlaying(false);
  }, [cutx.actions, cutxTimelineTabs]);

  useEffect(() => {
    if (activeWorkspace !== 'CutX' || !CUTX_GLOBAL_SHORTCUTS_ENABLED) return undefined;

    const onKeyDown = (event) => {
      if (isKeyboardEditableTarget(event.target)) return;
      if (event.key === 'Escape') {
        cutx.deselectAll();
        return;
      }
      if ((event.metaKey || event.ctrlKey) && String(event.key || '').toLowerCase() === 'f') {
        event.preventDefault();
        document.querySelector('[data-cutx-viewer-host="true"]')?.requestFullscreen?.();
        return;
      }

      const scope = event.target instanceof HTMLElement
        ? (event.target.closest('[data-cutx-shortcut-scope]')?.getAttribute('data-cutx-shortcut-scope') || 'cutx')
        : 'cutx';
      const command = resolveCutXShortcut(event, shortcutProfile, scope);
      if (!command) return;
      event.preventDefault();

      const playhead = cutx.project.timeline.playheadFrame || 0;
      const selectedClip = cutx.selectedClip || cutxActiveTimelineClip || cutxActiveAudioTimelineClip;
      const editPoints = [...new Set(cutx.project.timeline.tracks.flatMap((track) => (
        (track.clips || []).flatMap((clip) => [clip.startFrame, clip.startFrame + clip.durationFrames])
      )))].sort((left, right) => left - right);
      const markers = [...(cutx.project.timeline.markers || [])].map((marker) => marker.frame).sort((left, right) => left - right);
      const seekRelativePoint = (points, direction) => {
        const target = direction < 0
          ? [...points].reverse().find((frame) => frame < playhead)
          : points.find((frame) => frame > playhead);
        if (Number.isFinite(target)) seekCutXPlayhead(target);
      };
      const toggleFirstTrack = (type) => {
        const track = cutx.project.timeline.tracks.find((item) => item.type === type);
        if (track) cutx.actions.toggleTrackState(track.id, 'muted');
      };
      const toggleAudioTrackState = (stateKey) => {
        const track = cutxSelectedAudioTrack || cutx.project.timeline.tracks.find((item) => item.type === 'audio');
        if (track) cutx.actions.toggleTrackState(track.id, stateKey);
      };
      const saveProject = async () => {
        if (activeManagedProject?.id) {
          await window.cinenoxDesktop?.projectManagerSaveProject?.(activeManagedProject.id, cutx.serializeProject());
        } else {
          await window.cinenoxDesktop?.writeProjectSnapshot?.({ key: 'active-project', project: cutx.project });
        }
      };

      const actions = {
        'project.new': () => setProjectManagerOpen(true),
        'project.open': () => setProjectManagerOpen(true),
        'project.save': () => saveProject().catch(() => {}),
        'project.saveAs': () => cutx.downloadProjectFile(),
        'edit.undo': () => cutx.undo(),
        'edit.redo': () => cutx.redo(),
        'edit.copy': () => cutx.actions.copySelected(),
        'edit.paste': () => cutx.actions.paste(playhead),
        'edit.cut': () => cutx.actions.cutSelected(),
        'edit.selectAll': () => cutx.selectAllClips(),
        'edit.deselectAll': () => cutx.deselectAll(),
        'media.search': () => setMediaSearchRevision((current) => current + 1),
        'app.preferences': () => setShowSettings(true),
        'playback.toggle': () => {
          if (viewerMode === 'source') {
            setTransportRate(0);
            setIsPlaying((value) => !value);
          } else if (isPlaying || transportRate !== 0) stopCutXTransport();
          else startCutXPlayback(1);
        },
        'playback.reverse': () => shuttleCutXPlayback(-1),
        'playback.stop': () => stopCutXTransport(),
        'playback.forward': () => shuttleCutXPlayback(1),
        'playback.previousFrame': () => cutx.actions.nudgePlayhead(-1),
        'playback.nextFrame': () => cutx.actions.nudgePlayhead(1),
        'playback.slowReverse': () => shuttleCutXPlayback(-0.5),
        'playback.slowForward': () => shuttleCutXPlayback(0.5),
        'playback.start': () => seekCutXPlayhead(0),
        'playback.end': () => seekCutXPlayhead(cutx.timelineLength || 0),
        'playback.previousEdit': () => seekRelativePoint(editPoints, -1),
        'playback.nextEdit': () => seekRelativePoint(editPoints, 1),
        'timeline.zoomToFit': () => runCutXOperation('zoomToFit'),
        'timeline.new': () => handleCreateTimeline({ promptForName: true }),
        'marker.add': () => cutx.actions.addMarker(playhead),
        'marker.next': () => seekRelativePoint(markers, 1),
        'marker.previous': () => seekRelativePoint(markers, -1),
        'range.in': () => viewerMode === 'source' ? markSourcePoint('in') : cutx.actions.setRangeMark('in', playhead),
        'range.out': () => viewerMode === 'source' ? markSourcePoint('out') : cutx.actions.setRangeMark('out', playhead),
        'range.clear': () => viewerMode === 'source' ? clearSourceMarks('both') : cutx.actions.clearRange(),
        'tool.selection': () => cutx.setTool('Selection Tool'),
        'tool.blade': () => cutx.setTool('Blade Tool'),
        'tool.trim': () => cutx.setTool('Trim Tool'),
        'timeline.snap': () => cutx.actions.toggleTimelineOption('snapping'),
        'tool.zoom': () => cutx.setTool('Zoom Tool'),
        'tool.hand': () => cutx.setTool('Hand Tool'),
        'tool.ripple': () => cutx.setTool('Ripple Tool'),
        'timeline.splitAtPlayhead': () => runCutXOperation('splitAt', {
          clipId: cutx.selectedClip?.id || cutxActiveTimelineClip?.id || cutxActiveAudioTimelineClip?.id || null,
          frame: cutx.project.timeline.playheadFrame || playhead,
        }),
        'trim.start': () => selectedClip && cutx.actions.trimClip(selectedClip.id, 'start', playhead - selectedClip.startFrame, true),
        'trim.end': () => selectedClip && cutx.actions.trimClip(selectedClip.id, 'end', playhead - (selectedClip.startFrame + selectedClip.durationFrames), true),
        'trim.extend': () => selectedClip && cutx.actions.trimClip(selectedClip.id, 'end', playhead - (selectedClip.startFrame + selectedClip.durationFrames), false),
        'timeline.delete': () => cutx.actions.deleteSelected(),
        'timeline.rippleDelete': () => cutx.actions.rippleDelete(),
        'timeline.defaultTransition': () => cutx.actions.addTransition('Cross Dissolve'),
        'timeline.audioTransition': () => selectedClip?.type === 'audio' && cutx.actions.addAudioCrossfade?.(selectedClip.id),
        'clip.disableToggle': () => cutx.actions.toggleSelectedEnabled(),
        'insert.clip': () => runSourceEdit('insert'),
        'overwrite.clip': () => runSourceEdit('overwrite'),
        'replace.clip': () => runSourceEdit('replace'),
        'append.clip': () => runSourceEdit('append'),
        'audio.linkUnlink': () => {
          const clip = cutx.selectedClip || cutxActiveTimelineClip || cutxActiveAudioTimelineClip || null;
          if (!clip?.id) return;
          if (clip.linkedGroupId) cutx.actions.detachAudio(clip.id);
          else cutx.actions.attachAudio([clip.id]);
        },
        'track.solo': () => toggleAudioTrackState('solo'),
        'track.mute': () => toggleAudioTrackState('muted'),
        'track.videoToggle': () => toggleFirstTrack('video'),
        'track.audioToggle': () => toggleFirstTrack('audio'),
        'media.import': () => handleImportFiles(),
        'media.importFolder': () => handleImportLocalHdd(),
        'media.rename': () => selectedMedia && setMediaRenameRevision((current) => current + 1),
        'media.remove': () => selectedMedia && handleCutXMediaAction('remove', selectedMedia),
        'media.createBin': () => setMediaCreateBinRevision((current) => current + 1),
        'viewer.fullscreen': () => document.querySelector('[data-cutx-viewer-host="true"]')?.requestFullscreen?.(),
        'viewer.sourceFullscreen': () => {
          setViewerMode('source');
          setCutxWorkspaceMode('editor');
          window.requestAnimationFrame(() => document.querySelector('[data-cutx-viewer-host="true"]')?.requestFullscreen?.());
        },
        'viewer.zoomIn': () => cutx.actions.setZoom((cutx.project.timeline.view?.zoom || 1) + 0.2),
        'viewer.zoomOut': () => cutx.actions.setZoom((cutx.project.timeline.view?.zoom || 1) - 0.2),
        'audio.normalize': () => selectedClip?.type === 'audio' && cutx.actions.setClipAudioMix(selectedClip.id, { volume: 1 }),
        'view.mediaPool': () => setIsMediaCollapsed((value) => !value),
        'view.effectsLibrary': () => {
          setActiveWorkspace('CutX');
          setCutxWorkspaceMode('editor');
          setIsInspectorCollapsed(false);
        },
        'view.inspector': () => setIsInspectorCollapsed((value) => !value),
        'view.audioMixer': () => {
          setActiveWorkspace('AroundBlast');
        },
        'view.metadata': () => {
          setActiveWorkspace('FOOTAGE');
          setFootageViewerPanel('browser');
        },
        'view.export': () => {
          setActiveWorkspace('FIRST COPY');
        },
        'export.quick': () => runCutXOperation('render', { mode: 'current' }),
        'export.firstCopy': () => setActiveWorkspace('FIRST COPY'),
        'export.renderQueue': () => runCutXOperation('render', { mode: 'current' }),
        'page.dashboard': () => setProjectManagerOpen(true),
        'page.footage': () => setActiveWorkspace('FOOTAGE'),
        'page.proxy': () => setActiveWorkspace('CONTROL PANEL'),
        'page.cutx': () => {
          setCutxWorkspaceMode('editor');
          setActiveWorkspace('CutX');
        },
        'page.color': () => setActiveWorkspace('CineColor'),
        'page.audio': () => setActiveWorkspace('AroundBlast'),
        'page.aiStudio': () => setActiveWorkspace('rCreatex Ai'),
        'page.firstCopy': () => setActiveWorkspace('FIRST COPY'),
        'page.realdepth': () => {
          setFootageViewerPanel('browser');
          setActiveWorkspace('FOOTAGE');
        },
        'powerup.toggle': () => setRealDepthPreferredRoute((current) => current === 'powerUp' ? 'local' : 'powerUp'),
        'realdepth.open': () => {
          setFootageViewerPanel('browser');
          setActiveWorkspace('FOOTAGE');
        },
      };
      actions[command.id]?.();
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeManagedProject?.id, activeWorkspace, clearSourceMarks, cutx, cutxActiveAudioTimelineClip, cutxActiveTimelineClip, handleCreateTimeline, isPlaying, markSourcePoint, seekCutXPlayhead, selectedMedia, shortcutProfile, transportRate, viewerMode]);

  const beginResize = (target) => (event) => {
    event.preventDefault();
    resizeRef.current = target;
    document.body.style.userSelect = 'none';
    document.body.style.cursor = target === 'timeline' ? 'row-resize' : 'col-resize';
  };

  const handleImportLocalHdd = async () => {
    if (typeof window !== 'undefined' && window.cinenoxDesktop?.pickMediaFolder) {
      const result = await window.cinenoxDesktop.pickMediaFolder();
      if (result?.canceled || !result.folderPath) {
        return;
      }
      setBrowserStorageHint({
        path: result.folderPath,
        entries: (Array.isArray(result.files) ? result.files : []).map((file, index) => ({
          id: `${result.folderPath}_${index}_${file.name.replace(/[^a-z0-9]+/gi, '_').slice(-20)}`,
          path: `${result.folderPath}/${file.relativePath || file.name}`.replace(/\/+/g, '/'),
          name: file.name,
          label: file.name,
          isDirectory: false,
          kind: file.kind,
          extension: file.extension,
        })),
      });
      setCutxHasExplicitStorageSelection(true);
      await openCutXStoragePath(result.folderPath, { forceHistory: true });
      return;
    }

    const input = document.createElement('input');
    input.type = 'file';
    input.multiple = true;
    input.setAttribute('webkitdirectory', 'true');
    input.setAttribute('directory', 'true');
    input.style.display = 'none';
    input.onchange = async () => {
      const browserFiles = Array.from(input.files || []);
      if (!browserFiles.length) return;
      const normalized = normalizeBrowserDirectoryFiles(browserFiles);
      setBrowserStorageHint({ path: normalized.folderPath, entries: normalized.entries });
      setCutxHasExplicitStorageSelection(true);
      await openCutXStoragePath(normalized.folderPath, { forceHistory: true });
      input.remove();
    };
    document.body.appendChild(input);
    input.click();
  };

  const handleImportFiles = async () => {
    if (typeof window !== 'undefined' && window.cinenoxDesktop?.pickMediaFiles) {
      const result = await window.cinenoxDesktop.pickMediaFiles();
      if (result?.canceled || !Array.isArray(result.files) || result.files.length === 0) return;
      const importedAssets = await hydrateImportedMediaMetadata(normalizeImportedFiles(result.folderPath, result.files));
      cutx.actions.importMedia(importedAssets);
      setSelectedMedia(importedAssets[0] || null);
      if (result.folderPath) {
        setBrowserStorageHint({
          path: result.folderPath,
          entries: result.files.map((file, index) => ({
            id: `${result.folderPath}_${index}_${file.name.replace(/[^a-z0-9]+/gi, '_').slice(-20)}`,
            path: `${result.folderPath}/${file.relativePath || file.name}`.replace(/\/+/g, '/'),
            name: file.name,
            label: file.name,
            isDirectory: false,
            kind: file.kind || inferBrowserMediaKind(file.name, file.path),
            extension: file.extension || fileExtension(file.name),
          })),
        });
      }
      setIsPlaying(false);
      window.cinenoxDesktop?.warmMediaCaches?.({
        paths: importedAssets.map((asset) => asset.path).filter(Boolean).slice(0, 24),
        priority: 'high',
      }).catch(() => {});
      return;
    }

    const input = document.createElement('input');
    input.type = 'file';
    input.multiple = true;
    input.style.display = 'none';
    input.onchange = async () => {
      const browserFiles = Array.from(input.files || []);
      const importedAssets = await hydrateImportedMediaMetadata(normalizeDroppedFiles(browserFiles));
      if (!importedAssets.length) {
        input.remove();
        return;
      }
      cutx.actions.importMedia(importedAssets);
      setSelectedMedia(importedAssets[0] || null);
      const rootPath = commonFolderPath(browserFiles);
      if (rootPath) {
        setBrowserStorageHint({
          path: rootPath,
          entries: browserFiles.map((file, index) => ({
            id: `${rootPath}_${index}_${file.name.replace(/[^a-z0-9]+/gi, '_').slice(-20)}`,
            path: String(file.path || `${rootPath}/${file.name}`).replace(/\/+/g, '/'),
            name: file.name,
            label: file.name,
            isDirectory: false,
            kind: inferBrowserMediaKind(file.name, file.path),
            extension: fileExtension(file.name),
          })),
        });
      }
      setIsPlaying(false);
      input.remove();
    };
    document.body.appendChild(input);
    input.click();
  };

  const handleImportAssets = async (items) => {
    if (!Array.isArray(items) || items.length === 0) return;
    const importedAssets = await hydrateImportedMediaMetadata(items);
    cutx.actions.importMedia(importedAssets);
    setSelectedMedia(importedAssets[0] || null);
    setIsPlaying(true);
    window.cinenoxDesktop?.warmMediaCaches?.({
      paths: importedAssets.map((asset) => asset.path).filter(Boolean).slice(0, 24),
      priority: 'high',
    }).catch(() => {});
  };

  const handleImportDroppedFiles = async (files) => {
    if (!Array.isArray(files) || files.length === 0) return;
    const importedAssets = await hydrateImportedMediaMetadata(normalizeDroppedFiles(files));
    if (!importedAssets.length) return;
    cutx.actions.importMedia(importedAssets);
    setSelectedMedia(importedAssets[0] || null);
    const rootPath = commonFolderPath(files);
    if (rootPath) {
      setBrowserStorageHint({
        path: rootPath,
        entries: files.map((file, index) => ({
          id: `${rootPath}_${index}_${String(file.name || 'media').replace(/[^a-z0-9]+/gi, '_').slice(-20)}`,
          path: String(file.path || `${rootPath}/${file.name}`).replace(/\/+/g, '/'),
          name: file.name || storageLabelFromPath(String(file.path || '')),
          label: file.name || storageLabelFromPath(String(file.path || '')),
          isDirectory: false,
          kind: inferBrowserMediaKind(file.name, file.path),
          extension: fileExtension(file.name),
        })),
      });
    }
    setIsPlaying(true);
    window.cinenoxDesktop?.warmMediaCaches?.({
      paths: importedAssets.map((asset) => asset.path).filter(Boolean).slice(0, 24),
      priority: 'high',
    }).catch(() => {});
  };

  const createCutXStoragePreviewMedia = useCallback((entry) => {
    if (!entry?.path) return null;
    const existingAsset = mediaAssetByPath.get(entry.path);
    if (existingAsset) return existingAsset;
    const inferredKind = entry.kind || inferBrowserMediaKind(entry.name, entry.path);
    return {
      id: `storage-preview:${entry.path}`,
      name: entry.name || entry.label || storageLabelFromPath(entry.path),
      label: entry.label || entry.name || storageLabelFromPath(entry.path),
      path: entry.path,
      folderPath: storageParentPath(entry.path) || cutxCurrentStoragePath || '/',
      kind: inferredKind,
      type: inferredKind,
      browserEntry: entry,
      browserPending: true,
      isStoragePreview: true,
      duration: inferredKind === 'audio' ? 'Audio' : 'Storage Browser',
      durationSeconds: 0,
      res: inferredKind === 'audio' ? '48kHz' : 'Storage Browser',
      fps: '',
    };
  }, [cutxCurrentStoragePath, mediaAssetByPath]);

  const importCutXStorageEntry = useCallback(async (entry, targetBinId = 'master') => {
    if (!entry?.path) return [];
    if (entry.requiresPicker) {
      await handleImportLocalHdd();
      return [];
    }

    const normalizedTargetBinId = !targetBinId || ['master', 'favorites', 'proxy', 'missing'].includes(targetBinId)
      ? ''
      : targetBinId;

    if (entry.isDirectory) {
      if (window.cinenoxDesktop?.scanMediaFolder) {
        const result = await window.cinenoxDesktop.scanMediaFolder(entry.path);
        const scannedFiles = Array.isArray(result?.files) ? result.files : [];
        if (scannedFiles.length) {
          const importedAssets = await hydrateImportedMediaMetadata(normalizeImportedFiles(result?.folderPath || entry.path, scannedFiles));
          cutx.actions.importMedia(importedAssets);
          if (normalizedTargetBinId) {
            importedAssets.forEach((asset) => cutx.actions.moveMediaToBin(asset.id, normalizedTargetBinId));
          }
          if (importedAssets.length) {
            const firstImportedAsset = normalizedTargetBinId
              ? { ...importedAssets[0], binId: normalizedTargetBinId }
              : importedAssets[0];
            setSelectedMedia(firstImportedAsset);
            window.cinenoxDesktop?.warmMediaCaches?.({
              paths: importedAssets.map((asset) => asset.path).filter(Boolean).slice(0, 24),
              priority: 'high',
            }).catch(() => {});
          }
          return importedAssets;
        }
      }
      await openCutXStoragePath(entry.path);
      return [];
    }

    const existingAsset = mediaAssetByPath.get(entry.path);
    if (existingAsset) {
      if (normalizedTargetBinId !== (existingAsset.binId || '')) {
        cutx.actions.moveMediaToBin(existingAsset.id, normalizedTargetBinId);
      }
      setSelectedMedia(normalizedTargetBinId ? { ...existingAsset, binId: normalizedTargetBinId } : existingAsset);
      return [normalizedTargetBinId ? { ...existingAsset, binId: normalizedTargetBinId } : existingAsset];
    }

    const parentPath = storageParentPath(entry.path) || cutxCurrentStoragePath || '/';
    const normalizedItems = normalizeImportedFiles(parentPath, [{
      path: entry.path,
      name: entry.name || entry.label || storageLabelFromPath(entry.path),
      relativePath: entry.name || entry.label || storageLabelFromPath(entry.path),
      kind: entry.kind,
      extension: entry.extension || fileExtension(entry.name),
    }]);
    const importedAssets = await hydrateImportedMediaMetadata(normalizedItems);
    cutx.actions.importMedia(importedAssets);
    if (importedAssets.length) {
      if (normalizedTargetBinId) {
        importedAssets.forEach((asset) => cutx.actions.moveMediaToBin(asset.id, normalizedTargetBinId));
      }
      const firstImportedAsset = normalizedTargetBinId
        ? { ...importedAssets[0], binId: normalizedTargetBinId }
        : importedAssets[0];
      setSelectedMedia(firstImportedAsset);
      window.cinenoxDesktop?.warmMediaCaches?.({
        paths: importedAssets.map((asset) => asset.path).filter(Boolean).slice(0, 24),
        priority: 'high',
      }).catch(() => {});
    }
    return importedAssets;
  }, [cutx.actions, cutxCurrentStoragePath, handleImportLocalHdd, mediaAssetByPath, openCutXStoragePath]);

  const handleCutXBrowserItemOpen = useCallback(async (entry) => {
    if (!entry) return;
    if (entry.requiresPicker) {
      await handleImportLocalHdd();
      return;
    }
    if (entry.isDirectory) {
      await openCutXStoragePath(entry.path);
      return;
    }
    const previewMedia = createCutXStoragePreviewMedia(entry);
    if (previewMedia) openSourceMedia(previewMedia);
  }, [createCutXStoragePreviewMedia, handleImportLocalHdd, openCutXStoragePath, openSourceMedia]);

  const handleCutXBrowserItemImport = useCallback(async (entry, targetBinId = 'master') => {
    if (!entry) return;
    if (entry.requiresPicker) {
      await handleImportLocalHdd();
      return;
    }
    if (entry.isDirectory) {
      const importedAssets = await importCutXStorageEntry(entry, targetBinId);
      if (importedAssets.length) {
        await openCutXStoragePath(entry.path);
      }
      return;
    }
    await importCutXStorageEntry(entry, targetBinId);
  }, [handleImportLocalHdd, importCutXStorageEntry, openCutXStoragePath]);

  useEffect(() => {
    setCutxSelectedStoragePaths((current) => {
      const availablePaths = new Set((Array.isArray(cutxStorageEntries) ? cutxStorageEntries : []).map((entry) => String(entry?.path || '')));
      const nextSelection = current.filter((itemPath) => availablePaths.has(String(itemPath || '')));
      return nextSelection.length === current.length ? current : nextSelection;
    });
  }, [cutxStorageEntries]);

  useEffect(() => {
    if (!cutxCurrentStoragePath) return;
    const parentPaths = storageBreadcrumbs(cutxCurrentStoragePath)
      .map((crumb) => crumb.path)
      .filter((crumbPath) => crumbPath && crumbPath !== cutxCurrentStoragePath);
    parentPaths.forEach((parentPath) => {
      ensureFootageTreePathLoaded(parentPath).catch(() => {});
    });
  }, [cutxCurrentStoragePath, ensureFootageTreePathLoaded]);

  const handleFootageStorageEntrySelect = useCallback(async (entry, event = {}) => {
    if (!entry?.path) return;
    setCutxHasExplicitStorageSelection(true);

    if (entry.isDirectory) {
      setCutxSelectedStoragePaths([]);
      setCutxStorageSelectionAnchorPath('');
      await ensureFootageTreePathLoaded(storageParentPath(entry.path) || '/');
      await openCutXStoragePath(entry.path, { forceHistory: true });
      return;
    }

    const selectableEntries = footageBrowserEntries.filter((item) => !item?.isDirectory);
    const selectablePaths = selectableEntries.map((item) => String(item?.path || ''));
    const entryPath = String(entry.path || '');
    const hasShiftSelect = Boolean(event?.shiftKey);
    const hasMetaSelect = Boolean(event?.metaKey || event?.ctrlKey);

    if (hasShiftSelect && cutxStorageSelectionAnchorPath && selectablePaths.includes(cutxStorageSelectionAnchorPath)) {
      const anchorIndex = selectablePaths.indexOf(cutxStorageSelectionAnchorPath);
      const targetIndex = selectablePaths.indexOf(entryPath);
      if (anchorIndex >= 0 && targetIndex >= 0) {
        const [startIndex, endIndex] = anchorIndex < targetIndex
          ? [anchorIndex, targetIndex]
          : [targetIndex, anchorIndex];
        setCutxSelectedStoragePaths(selectablePaths.slice(startIndex, endIndex + 1));
      }
    } else if (hasMetaSelect) {
      setCutxSelectedStoragePaths((current) => (
        current.includes(entryPath)
          ? current.filter((itemPath) => itemPath !== entryPath)
          : [...current, entryPath]
      ));
      setCutxStorageSelectionAnchorPath(entryPath);
    } else {
      setCutxSelectedStoragePaths([entryPath]);
      setCutxStorageSelectionAnchorPath(entryPath);
    }

    const previewMedia = createCutXStoragePreviewMedia(entry);
    if (previewMedia) {
      setSelectedMedia(previewMedia);
      setIsPlaying(false);
    }
  }, [
    createCutXStoragePreviewMedia,
    cutxStorageSelectionAnchorPath,
    ensureFootageTreePathLoaded,
    footageBrowserEntries,
    openCutXStoragePath,
  ]);

  const handleFootageSelectAllStorageEntries = useCallback(() => {
    const selectableEntries = footageBrowserEntries.filter((entry) => !entry?.isDirectory);
    const selectablePaths = selectableEntries.map((entry) => String(entry?.path || '')).filter(Boolean);
    setCutxHasExplicitStorageSelection(true);
    setCutxSelectedStoragePaths(selectablePaths);
    setCutxStorageSelectionAnchorPath(selectablePaths[0] || '');
    const firstEntry = selectableEntries[0] || null;
    if (firstEntry) {
      const previewMedia = createCutXStoragePreviewMedia(firstEntry);
      if (previewMedia) {
        setSelectedMedia(previewMedia);
        setIsPlaying(false);
      }
    }
  }, [createCutXStoragePreviewMedia, footageBrowserEntries]);

  const getFootageStoragePoint = useCallback((event) => {
    const container = footageStorageGridRef.current;
    if (!container) return null;
    const bounds = container.getBoundingClientRect();
    return {
      x: event.clientX - bounds.left + container.scrollLeft,
      y: event.clientY - bounds.top + container.scrollTop,
    };
  }, []);

  const normalizeSelectionRect = useCallback((startX, startY, endX, endY) => ({
    left: Math.min(startX, endX),
    top: Math.min(startY, endY),
    right: Math.max(startX, endX),
    bottom: Math.max(startY, endY),
  }), []);

  const intersectsSelectionRect = useCallback((leftRect, rightRect) => !(
    leftRect.right < rightRect.left
    || leftRect.left > rightRect.right
    || leftRect.bottom < rightRect.top
    || leftRect.top > rightRect.bottom
  ), []);

  const createPoolDragImage = useCallback((sourceElement, options = {}) => {
    const {
      title = '',
      count = 1,
      kind = 'media',
    } = options;
    const canvas = document.createElement('canvas');
    canvas.width = 220;
    canvas.height = 156;
    const ctx = canvas.getContext('2d');
    if (!ctx) return canvas;

    const radius = 14;
    const cardWidth = 142;
    const cardHeight = 94;
    const startX = 24;
    const startY = 20;
    const offsets = [
      { x: 24, y: 16, alpha: 0.14, scale: 0.955 },
      { x: 12, y: 8, alpha: 0.24, scale: 0.98 },
      { x: 0, y: 0, alpha: 1, scale: 1 },
    ];

    const roundRect = (x, y, w, h, r) => {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    };

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = 'rgba(0,0,0,0)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const thumb = sourceElement?.querySelector?.('img');
    const image = thumb && thumb.complete && thumb.naturalWidth > 0 ? thumb : null;

    offsets.forEach((layer, index) => {
      const x = startX + layer.x;
      const y = startY + layer.y;
      const w = cardWidth * layer.scale;
      const h = cardHeight * layer.scale;
      ctx.save();
      ctx.globalAlpha = layer.alpha;
      ctx.shadowColor = index === 2 ? 'rgba(0,0,0,0.42)' : 'rgba(0,0,0,0.22)';
      ctx.shadowBlur = index === 2 ? 24 : 14;
      ctx.shadowOffsetY = index === 2 ? 10 : 6;
      roundRect(x, y, w, h, radius);
      ctx.fillStyle = index === 2 ? '#2a2d34' : '#1f2228';
      ctx.fill();
      ctx.restore();

      ctx.save();
      roundRect(x, y, w, h, radius);
      ctx.clip();
      if (image && index === 2) {
        ctx.drawImage(image, x, y, w, h);
        ctx.fillStyle = 'rgba(0,0,0,0.14)';
        ctx.fillRect(x, y, w, h);
      } else {
        ctx.fillStyle = index === 2 ? '#30333b' : '#20232a';
        ctx.fillRect(x, y, w, h);
        ctx.fillStyle = index === 2 ? '#8d919c' : '#666b75';
        if (kind === 'folder') {
          ctx.fillRect(x + 16, y + 12, 44, 12);
          ctx.fillRect(x + 14, y + 22, 78, 42);
        } else {
          ctx.fillRect(x + 10, y + 10, w - 20, h - 20);
        }
      }
      ctx.restore();
    });

    ctx.save();
    ctx.fillStyle = 'rgba(13,16,20,0.88)';
    roundRect(136, 100, 60, 32, 16);
    ctx.fill();
    ctx.fillStyle = '#effaf2';
    ctx.font = '600 16px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(Math.max(1, Number(count) || 1)), 166, 116);
    ctx.restore();

    if (title) {
      ctx.save();
      ctx.fillStyle = 'rgba(18,21,26,0.85)';
      roundRect(22, 118, 126, 28, 12);
      ctx.fill();
      ctx.fillStyle = '#f3f5f8';
      ctx.font = '500 11px Inter, system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(title.slice(0, 22), 32, 132);
      ctx.restore();
    }

    return canvas;
  }, []);

  const clearDragPreview = useCallback(() => {
    cutxNativeDragImageRef.current?.remove?.();
    cutxNativeDragImageRef.current = null;
    setCutxDragPreview(null);
  }, []);

  const setTransparentNativeDragImage = useCallback((dataTransfer) => {
    if (!dataTransfer?.setDragImage) return;
    cutxNativeDragImageRef.current?.remove?.();
    const dragImage = document.createElement('canvas');
    dragImage.width = 2;
    dragImage.height = 2;
    dragImage.style.position = 'fixed';
    dragImage.style.left = '0';
    dragImage.style.top = '0';
    dragImage.style.width = '2px';
    dragImage.style.height = '2px';
    dragImage.style.opacity = '0.001';
    dragImage.style.pointerEvents = 'none';
    dragImage.style.zIndex = '-1';
    document.body.appendChild(dragImage);
    cutxNativeDragImageRef.current = dragImage;
    dataTransfer.setDragImage(dragImage, 1, 1);
  }, []);

  useEffect(() => {
    if (!cutxDragPreview) return undefined;
    const onDragOver = (event) => {
      if (typeof event.clientX !== 'number' || typeof event.clientY !== 'number') return;
      setCutxDragPreview((current) => (current ? {
        ...current,
        x: event.clientX,
        y: event.clientY,
      } : current));
    };
    const onDragEnd = () => clearDragPreview();
    window.addEventListener('dragover', onDragOver, true);
    window.addEventListener('dragend', onDragEnd, true);
    window.addEventListener('drop', onDragEnd, true);
    return () => {
      window.removeEventListener('dragover', onDragOver, true);
      window.removeEventListener('dragend', onDragEnd, true);
      window.removeEventListener('drop', onDragEnd, true);
    };
  }, [clearDragPreview, cutxDragPreview]);

  const syncStorageMarqueeSelection = useCallback((selectionRect, additive = false) => {
    const container = footageStorageGridRef.current;
    if (!container || !selectionRect) return [];
    const bounds = container.getBoundingClientRect();
    const selectedPaths = [];
    container.querySelectorAll('[data-cutx-storage-asset-id]').forEach((node) => {
      const assetPath = node.dataset.cutxStorageAssetId;
      if (!assetPath) return;
      const rect = node.getBoundingClientRect();
      const nodeRect = {
        left: rect.left - bounds.left + container.scrollLeft,
        top: rect.top - bounds.top + container.scrollTop,
        right: rect.right - bounds.left + container.scrollLeft,
        bottom: rect.bottom - bounds.top + container.scrollTop,
      };
      if (intersectsSelectionRect(selectionRect, nodeRect)) selectedPaths.push(assetPath);
    });
    const nextSelectedPaths = additive
      ? [...new Set([...cutxSelectedStoragePaths, ...selectedPaths])]
      : selectedPaths;
    setCutxSelectedStoragePaths(nextSelectedPaths);
    setCutxHasExplicitStorageSelection(true);
    if (nextSelectedPaths.length) {
      const previewEntry = (Array.isArray(cutxStorageEntries) ? cutxStorageEntries : []).find((entry) => String(entry?.path || '') === nextSelectedPaths[0]) || null;
      if (previewEntry) {
        const previewMedia = createCutXStoragePreviewMedia(previewEntry);
        if (previewMedia) {
          setSelectedMedia(previewMedia);
          setIsPlaying(false);
        }
      }
    }
    return nextSelectedPaths;
  }, [createCutXStoragePreviewMedia, cutxSelectedStoragePaths, cutxStorageEntries, intersectsSelectionRect]);

  const beginFootageStorageMarqueeSelect = useCallback((event) => {
    if (event.button !== 0) return;
    if (event.target?.closest?.('button[data-cutx-storage-item]')) return;
    const point = getFootageStoragePoint(event);
    if (!point) return;
    event.preventDefault();
    event.stopPropagation();
    const additive = Boolean(event.metaKey || event.ctrlKey);
    if (!additive) setCutxSelectedStoragePaths([]);
    setCutxStorageSelectionRect({
      left: point.x,
      top: point.y,
      right: point.x,
      bottom: point.y,
    });
    footageStorageMarqueeRef.current = {
      active: true,
      pointerId: event.pointerId,
      startX: point.x,
      startY: point.y,
      currentX: point.x,
      currentY: point.y,
      additive,
    };

    const onMove = (moveEvent) => {
      if (!footageStorageMarqueeRef.current.active || moveEvent.pointerId !== footageStorageMarqueeRef.current.pointerId) return;
      const movePoint = getFootageStoragePoint(moveEvent);
      if (!movePoint) return;
      footageStorageMarqueeRef.current.currentX = movePoint.x;
      footageStorageMarqueeRef.current.currentY = movePoint.y;
      const nextRect = normalizeSelectionRect(
        footageStorageMarqueeRef.current.startX,
        footageStorageMarqueeRef.current.startY,
        movePoint.x,
        movePoint.y,
      );
      setCutxStorageSelectionRect(nextRect);
      syncStorageMarqueeSelection(nextRect, footageStorageMarqueeRef.current.additive);
    };

    const onUp = (upEvent) => {
      if (upEvent.pointerId !== footageStorageMarqueeRef.current.pointerId) return;
      const finalPoint = getFootageStoragePoint(upEvent) || { x: footageStorageMarqueeRef.current.currentX, y: footageStorageMarqueeRef.current.currentY };
      const nextRect = normalizeSelectionRect(
        footageStorageMarqueeRef.current.startX,
        footageStorageMarqueeRef.current.startY,
        finalPoint.x,
        finalPoint.y,
      );
      const selectedPaths = syncStorageMarqueeSelection(nextRect, footageStorageMarqueeRef.current.additive);
      if (!selectedPaths.length && !footageStorageMarqueeRef.current.additive) setCutxSelectedStoragePaths([]);
      footageStorageMarqueeRef.current.active = false;
      footageStorageMarqueeRef.current.pointerId = null;
      setCutxStorageSelectionRect(null);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  }, [getFootageStoragePoint, normalizeSelectionRect, syncStorageMarqueeSelection]);

  const handleFootageImportStorageEntries = useCallback(async (entries, targetBinId = 'master') => {
    const normalizedEntries = Array.isArray(entries) ? entries.filter((entry) => entry?.path) : [];
    for (const entry of normalizedEntries) {
      // Sequential import preserves bin ordering and avoids racing selection state.
      await handleCutXBrowserItemImport(entry, targetBinId);
    }
  }, [handleCutXBrowserItemImport]);

  const ensureModelDownloadBin = useCallback((modelName = 'Dowan Mini') => {
    const descriptor = modelDownloadBinDescriptor(modelName);
    const existing = cutxMediaPoolBins.find((bin) => bin.id === descriptor.id);
    if (!existing) {
      cutx.actions.createMediaBin(descriptor.label, {
        id: descriptor.id,
        parentId: RBROWSER_BIN_ID,
      });
    } else if (String(existing.name || existing.label || '').trim() !== descriptor.label) {
      cutx.actions.renameMediaBin(descriptor.id, descriptor.label);
    }
    return descriptor;
  }, [cutx.actions, cutxMediaPoolBins]);

  const handleCloudEntryImport = useCallback(async (connectionId, entry, targetBinId = 'master', options = {}) => {
    if (!connectionId || !entry || entry.isDirectory || !window.cinenoxDesktop?.downloadCloudEntry) return [];
    const normalizedOptions = typeof targetBinId === 'object' && targetBinId !== null ? targetBinId : options;
    const transferId = normalizedOptions.transferId || `download_${Date.now()}_${Math.random().toString(16).slice(2)}`;
    const providerBinId = String(entry.provider || normalizedOptions.provider || 'google-drive') === 'google-drive'
      ? GOOGLE_DRIVE_BIN_ID
      : CLOUD_BIN_ID;
    setCutxSelectedPoolBin(providerBinId);
    const placeholderBinIds = [providerBinId];
    setCloudTransferPlaceholders((current) => ({
      ...current,
      [transferId]: {
        id: transferId,
        name: entry.name || 'Cloud media',
        kind: inferBrowserMediaKind(entry.name, entry.name),
        binIds: placeholderBinIds,
        provider: normalizedOptions.provider || 'google-drive',
      },
    }));
    const result = await window.cinenoxDesktop.downloadCloudEntry(connectionId, entry, { ...normalizedOptions, transferId });
    if (result?.canceled || !result?.file?.path) {
      throw new Error(result?.error || 'Cloud footage download failed.');
    }
    const importedAssets = await hydrateImportedMediaMetadata(normalizeImportedFiles(result.folderPath, [result.file]));
    const taggedAssets = importedAssets.map((asset) => ({
      ...asset,
      binId: providerBinId,
      cloudProvider: result.file.cloudProvider,
      cloudConnectionId: result.file.cloudConnectionId,
      cloudRemotePath: result.file.cloudRemotePath,
      cloudLocalPath: result.file.path,
      thumbnail: mediaKind(asset) === 'image' ? asset.path : asset.thumbnail,
      thumbnailPath: mediaKind(asset) === 'image' ? asset.path : asset.thumbnailPath,
      metadata: {
        ...(asset.metadata || {}),
        cloudProvider: result.file.cloudProvider,
        cloudRemotePath: result.file.cloudRemotePath,
        cloudLocalPath: result.file.path,
      },
    }));
    cutx.actions.importMedia(taggedAssets);
    setCutxSelectedPoolBin(providerBinId);
    if (importedAssets.length) {
      setSelectedMedia(taggedAssets[0]);
      setIsPlaying(false);
      window.cinenoxDesktop?.warmMediaCaches?.({
        paths: importedAssets.map((asset) => asset.path).filter(Boolean),
        priority: 'high',
      }).catch(() => {});
    }
    return taggedAssets;
  }, [cutx.actions]);

  const handleRBrowserDownload = useCallback(async (targetUrl = '') => {
    const url = String(targetUrl || '').trim();
    if (!url || !window.cinenoxDesktop?.downloadBrowserUrl) return [];
    const transferId = `rbrowser_${Date.now()}_${Math.random().toString(16).slice(2)}`;
    setCloudTransferPlaceholders((current) => ({
      ...current,
      [transferId]: {
        id: transferId,
        name: url,
        kind: 'unknown',
        binIds: [RBROWSER_DOWNLOADS_BIN_ID],
        provider: 'rbrowser',
      },
    }));
    const result = await window.cinenoxDesktop.downloadBrowserUrl({ url, transferId });
    if (result?.canceled || !result?.file?.path) {
      throw new Error(result?.error || 'rBrowser download failed.');
    }
    const importedAssets = await hydrateImportedMediaMetadata(normalizeImportedFiles(result.folderPath, [result.file]));
    const taggedAssets = importedAssets.map((asset) => ({
      ...asset,
      kind: result.file.kind || asset.kind,
      type: result.file.kind || asset.type,
      binId: RBROWSER_DOWNLOADS_BIN_ID,
      browserUrl: result.file.browserUrl || url,
      thumbnail: (result.file.kind || mediaKind(asset)) === 'image' ? asset.path : asset.thumbnail,
      thumbnailPath: (result.file.kind || mediaKind(asset)) === 'image' ? asset.path : asset.thumbnailPath,
      metadata: {
        ...(asset.metadata || {}),
        browserUrl: result.file.browserUrl || url,
        mimeType: result.file.mimeType || '',
        downloadedBy: 'rBrowser',
        downloadLocalPath: result.file.path,
      },
    }));
    cutx.actions.importMedia(taggedAssets);
    setCutxSelectedPoolBin(RBROWSER_DOWNLOADS_BIN_ID);
    if (taggedAssets[0]) {
      setSelectedMedia(taggedAssets[0]);
      setIsPlaying(false);
      window.cinenoxDesktop?.warmMediaCaches?.({
        paths: taggedAssets.map((asset) => asset.path).filter(Boolean),
        priority: 'high',
      }).catch(() => {});
    }
    return taggedAssets;
  }, [cutx.actions]);

  const handleDowanMediaImport = useCallback(async (media = {}, targetBinId = 'master', quality = '1080', downloadMode = 'full') => {
    const url = String(media?.url || '').trim();
    if (!url || !window.cinenoxDesktop?.downloadDowanMedia) return [];
    const mediaType = media?.type === 'audio' ? 'audio' : media?.type === 'video' ? 'video' : 'image';
    const requestedMediaKind = mediaType === 'video' && downloadMode === 'audio' ? 'audio' : mediaType;
    const modelBin = ensureModelDownloadBin(media?.modelName || media?.model || 'Dowan Mini');
    const normalizedTargetBinId = modelBin.id;
    setCutxSelectedPoolBin(normalizedTargetBinId);
    const sequence = String(media?.sequence || Date.now()).replace(/\D/g, '').slice(-6);
    const originalTitle = String(media?.title || '')
      .replace(/[^\p{L}\p{N}._ -]+/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 96);
    const displayName = `Dowan_${originalTitle || (requestedMediaKind === 'video' ? 'Video' : requestedMediaKind === 'audio' ? 'Audio' : 'Image')}_${sequence}`;
    const transferId = `dowan_${Date.now()}_${Math.random().toString(16).slice(2)}`;
    setCloudTransferPlaceholders((current) => ({
      ...current,
      [transferId]: {
        id: transferId,
        name: displayName,
        kind: requestedMediaKind,
        binIds: [normalizedTargetBinId],
        provider: 'dowan',
      },
    }));
    setDowanMediaDownloading(true);
    try {
      const result = await window.cinenoxDesktop.downloadDowanMedia({
        type: mediaType,
        url,
        quality,
        downloadMode,
        channelName: media?.channelName || '',
        title: originalTitle,
        sequence,
        transferId,
      });
      if (result?.canceled || !result?.file?.path) {
        throw new Error(result?.error || 'Dowan media download failed.');
      }
      const importedAssets = await hydrateImportedMediaMetadata(normalizeImportedFiles(result.folderPath, [result.file]));
      const taggedAssets = importedAssets.map((asset) => ({
        ...asset,
        name: result.file.name || displayName,
        kind: result.file.kind || requestedMediaKind,
        type: result.file.kind || requestedMediaKind,
        binId: normalizedTargetBinId,
        thumbnail: requestedMediaKind === 'image' ? asset.path : asset.thumbnail,
        thumbnailPath: requestedMediaKind === 'image' ? asset.path : asset.thumbnailPath,
        metadata: {
          ...(asset.metadata || {}),
          downloadedBy: 'Dowan AI',
          sourceModel: modelBin.modelName,
          downloadLocalPath: result.file.path,
          requestedQuality: mediaType === 'video' ? quality : '',
          downloadMode,
          originalTitle: media?.title || '',
        },
      }));
      cutx.actions.importMedia(taggedAssets);
      setCutxSelectedPoolBin(normalizedTargetBinId);
      if (taggedAssets[0]) {
        setSelectedMedia(taggedAssets[0]);
        setIsPlaying(false);
        window.cinenoxDesktop?.warmMediaCaches?.({
          paths: taggedAssets.map((asset) => asset.path).filter(Boolean),
          priority: 'high',
        }).catch(() => {});
      }
      return taggedAssets;
    } finally {
      setDowanMediaDownloading(false);
    }
  }, [cutx.actions, ensureModelDownloadBin]);

  const getDowanFallbackVideoQualities = useCallback(() => ([
    { value: '4320', label: '8K', height: 4320, fullAvailable: true, videoAvailable: true, audioAvailable: true, muxedAvailable: false, fallback: true },
    { value: '2160', label: '4K', height: 2160, fullAvailable: true, videoAvailable: true, audioAvailable: true, muxedAvailable: false, fallback: true },
    { value: '1440', label: '2K', height: 1440, fullAvailable: true, videoAvailable: true, audioAvailable: true, muxedAvailable: false, fallback: true },
    { value: '1080', label: '1080p', height: 1080, fullAvailable: true, videoAvailable: true, audioAvailable: true, muxedAvailable: false, fallback: true },
    { value: '720', label: '720p', height: 720, fullAvailable: true, videoAvailable: true, audioAvailable: true, muxedAvailable: false, fallback: true },
    { value: '480', label: '480p', height: 480, fullAvailable: true, videoAvailable: true, audioAvailable: true, muxedAvailable: false, fallback: true },
    { value: '360', label: '360p', height: 360, fullAvailable: true, videoAvailable: true, audioAvailable: true, muxedAvailable: false, fallback: true },
  ]), []);

  const openDowanVideoQualityPicker = useCallback((media = {}, targetBinId = 'master') => {
    const url = String(media?.url || '').trim();
    if (!url) return;
    const modelBin = ensureModelDownloadBin(media?.modelName || media?.model || 'Dowan Mini');
    setCutxSelectedPoolBin(modelBin.id);
    setPendingDowanVideoImport({
      ...media,
      type: 'video',
      targetBinId: modelBin.id,
      loadingQualities: true,
      availableQualities: [],
      qualityError: '',
    });
    window.cinenoxDesktop?.probeDowanVideoFormats?.(url).then((probe) => {
      setPendingDowanVideoImport((current) => {
        if (!current || current.url !== url) return current;
        const qualities = Array.isArray(probe?.qualities) ? probe.qualities : [];
        return {
          ...current,
          title: probe?.title || current.title,
          channelName: probe?.channelName || current.channelName,
          loadingQualities: false,
          availableQualities: qualities.length ? qualities : (probe?.timedOut ? getDowanFallbackVideoQualities() : []),
          qualityError: probe?.timedOut
            ? (probe.error || 'Video quality check timed out. Showing fallback quality options.')
            : (probe?.canceled ? (probe.error || 'Available qualities could not be loaded.') : ''),
        };
      });
    }).catch((error) => {
      setPendingDowanVideoImport((current) => current?.url === url ? {
        ...current,
        loadingQualities: false,
        availableQualities: getDowanFallbackVideoQualities(),
        qualityError: String(error?.message || error || 'Video quality check failed. Showing fallback quality options.'),
      } : current);
    });
  }, [ensureModelDownloadBin, getDowanFallbackVideoQualities]);

  const handleRealDepthAnswerDownload = useCallback(async (message = {}) => {
    if (!window.cinenoxDesktop?.realDepthSaveAnswer) return [];
    const result = await window.cinenoxDesktop.realDepthSaveAnswer({
      name: `RealDepth-AI-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.txt`,
      content: [
        'CiNENOX Production Studio 26',
        'RealDepth AI',
        '',
        String(message.content || ''),
        '',
        ...(message.results || []).map((item) => `${item.title}\n${item.url}`),
      ].join('\n'),
    });
    if (result?.canceled || !result?.file?.path) {
      window.alert?.(result?.error || 'RealDepth AI download failed.');
      return [];
    }
    const importedAssets = await hydrateImportedMediaMetadata(normalizeImportedFiles(result.folderPath, [result.file]));
    const modelBin = ensureModelDownloadBin(message.model || 'Dowan Mini');
    const taggedAssets = importedAssets.map((asset) => ({
      ...asset,
      kind: 'text',
      type: 'text',
      binId: modelBin.id,
      metadata: {
        ...(asset.metadata || {}),
        downloadedBy: 'RealDepth AI',
        source: message.source || 'local',
        model: message.model || 'Dowan 1.5B',
        sourceModel: modelBin.modelName,
      },
    }));
    cutx.actions.importMedia(taggedAssets);
    setCutxSelectedPoolBin(modelBin.id);
    if (taggedAssets[0]) setSelectedMedia(taggedAssets[0]);
    return taggedAssets;
  }, [cutx.actions, ensureModelDownloadBin]);

  const handleFootagePoolDrop = useCallback(async (event, targetBinId = 'master') => {
    event.preventDefault();
    const dowanPayload = event.dataTransfer.getData('application/x-cinenox-dowan-media');
    if (dowanPayload) {
      try {
        const parsed = JSON.parse(dowanPayload);
        if (parsed?.type === 'video' && parsed?.url) {
          openDowanVideoQualityPicker(parsed, targetBinId);
          return;
        }
        if (parsed?.type === 'image' && parsed?.url) {
          await handleDowanMediaImport(parsed, targetBinId);
          return;
        }
      } catch (error) {
        window.alert?.(String(error?.message || error));
        return;
      }
    }
    const cloudPayload = event.dataTransfer.getData('application/x-cinenox-cloud-entry');
    if (cloudPayload) {
      try {
        const parsed = JSON.parse(cloudPayload);
        if (parsed?.connectionId && parsed?.entry) {
          await handleCloudEntryImport(parsed.connectionId, parsed.entry, targetBinId);
          return;
        }
      } catch {
        // Ignore malformed cloud payloads.
      }
    }

    const storagePayload = event.dataTransfer.getData('application/x-cutx-storage-entries');
    if (storagePayload) {
      try {
        const parsed = JSON.parse(storagePayload);
        const entries = Array.isArray(parsed?.entries) ? parsed.entries : [];
        if (entries.length) {
          await handleFootageImportStorageEntries(entries, targetBinId);
          return;
        }
      } catch {
        // Ignore malformed storage payloads.
      }
    }

    const browserUrl = String(
      event.dataTransfer.getData('text/uri-list')
      || event.dataTransfer.getData('text/x-moz-url')
      || '',
    )
      .split(/\r?\n/)[0]
      .trim();
    if (/^https?:\/\//i.test(browserUrl)) {
      await handleRBrowserDownload(browserUrl);
      return;
    }

    const browserHtml = event.dataTransfer.getData('text/html');
    if (browserHtml) {
      const imageMatch = browserHtml.match(/<img[^>]+src=["']([^"']+)["']/i);
      const linkMatch = browserHtml.match(/<a[^>]+href=["']([^"']+)["']/i);
      const droppedUrl = imageMatch?.[1] || linkMatch?.[1] || '';
      if (/^https?:\/\//i.test(droppedUrl)) {
        await handleRBrowserDownload(droppedUrl);
        return;
      }
    }

    const mediaPayload = event.dataTransfer.getData('application/x-cutx-media-assets')
      || event.dataTransfer.getData('application/x-cinenox-media');
    if (!mediaPayload) return;
    try {
      const parsed = JSON.parse(mediaPayload);
      const assetIds = Array.isArray(parsed?.assetIds)
        ? parsed.assetIds.filter(Boolean)
        : [parsed?.assetId].filter(Boolean);
      const normalizedTargetBinId = !targetBinId || targetBinId === 'master' ? '' : targetBinId;
      assetIds.forEach((assetId) => cutx.actions.moveMediaToBin(assetId, normalizedTargetBinId));
    } catch {
      // Ignore malformed media payloads.
    }
  }, [cutx.actions, handleCloudEntryImport, handleDowanMediaImport, handleFootageImportStorageEntries, handleRBrowserDownload, openDowanVideoQualityPicker]);

  const handleFootagePoolAssetSelect = useCallback((asset, event = {}) => {
    if (!asset?.id) return;
    const visibleAssetIds = footageVisiblePoolAssets.map((item) => item.id);
    const currentIndex = visibleAssetIds.indexOf(asset.id);
    const isMetaSelect = Boolean(event.metaKey || event.ctrlKey);
    const isRangeSelect = Boolean(event.shiftKey);
    const nextSelectedIds = new Set(cutxSelectedPoolAssetIds);

    if (isRangeSelect && cutxPoolSelectionAnchorId && visibleAssetIds.includes(cutxPoolSelectionAnchorId)) {
      const anchorIndex = visibleAssetIds.indexOf(cutxPoolSelectionAnchorId);
      const [startIndex, endIndex] = anchorIndex < currentIndex
        ? [anchorIndex, currentIndex]
        : [currentIndex, anchorIndex];
      const rangeIds = visibleAssetIds.slice(startIndex, endIndex + 1);
      setCutxSelectedPoolAssetIds(rangeIds);
    } else if (isMetaSelect) {
      if (nextSelectedIds.has(asset.id) && cutxSelectedPoolAssetIds.length > 1) {
        nextSelectedIds.delete(asset.id);
      } else {
        nextSelectedIds.add(asset.id);
      }
      setCutxSelectedPoolAssetIds([...nextSelectedIds]);
    } else {
      setCutxSelectedPoolAssetIds([asset.id]);
    }

    setCutxPoolSelectionAnchorId(asset.id);
    setSelectedMedia(asset);
    setIsPlaying(false);
    setFootageViewerPanel('preview');
  }, [cutxPoolSelectionAnchorId, cutxSelectedPoolAssetIds, footageVisiblePoolAssets]);

  const copyFootagePoolAssets = useCallback((assetIds = cutxSelectedPoolAssetIds) => {
    const ids = [...new Set((Array.isArray(assetIds) ? assetIds : []).filter(Boolean))];
    const copiedAssets = ids.map((assetId) => mediaAssetById.get(assetId)).filter(Boolean);
    if (!copiedAssets.length) return false;
    setCutxPoolClipboard(copiedAssets.map((asset) => ({
      ...asset,
      metadata: {
        ...(asset.metadata || {}),
        json: { ...(asset.metadata?.json || {}) },
        ai: { ...(asset.metadata?.ai || {}) },
      },
    })));
    return true;
  }, [cutxSelectedPoolAssetIds, mediaAssetById]);

  const pasteFootagePoolAssets = useCallback(() => {
    if (!cutxPoolClipboard.length) return;
    const targetBinId = cutxSelectedPoolBin === 'master' ? '' : cutxSelectedPoolBin;
    const stamp = Date.now();
    const nextSequence = Math.max(
      Number(cutx.project.globalMediaPool?.nextMediaSequence) || 1,
      globalMediaAssets.length + 1,
    );
    const copies = cutxPoolClipboard.map((asset, index) => ({
      ...asset,
      id: `CNX-${String(nextSequence + index).padStart(6, '0')}`,
      name: `${String(asset.name || 'Media').replace(/\s+copy(?:\s+\d+)?$/i, '')} copy`,
      binId: targetBinId,
      sourceKey: `${asset.sourceKey || asset.path || asset.name}::pool-copy::${stamp}_${index}`,
      creationDate: new Date().toISOString(),
      modificationDate: new Date().toISOString(),
      metadata: {
        ...(asset.metadata || {}),
        copiedFromAssetId: asset.id,
        json: { ...(asset.metadata?.json || {}) },
        ai: { ...(asset.metadata?.ai || {}) },
      },
    }));
    cutx.actions.importMedia(copies);
    setSelectedMedia(copies[0]);
    setCutxSelectedPoolAssetIds(copies.map((asset) => asset.id));
    setFootageViewerPanel('preview');
  }, [cutx.actions, cutx.project.globalMediaPool?.nextMediaSequence, cutxPoolClipboard, cutxSelectedPoolBin, globalMediaAssets.length]);

  const deleteFootagePoolAssets = useCallback((assetIds = cutxSelectedPoolAssetIds) => {
    const ids = [...new Set((Array.isArray(assetIds) ? assetIds : []).filter(Boolean))];
    const assets = ids.map((assetId) => mediaAssetById.get(assetId)).filter(Boolean);
    if (!assets.length) return;
    const timelineAssetIds = new Set(
      (cutx.project.timeline.tracks || []).flatMap((track) => (track.clips || []).map((clip) => clip.assetId)),
    );
    const removable = assets.filter((asset) => !timelineAssetIds.has(asset.id));
    const protectedCount = assets.length - removable.length;
    if (!removable.length) {
      window.alert('Selected media timeline-la use ஆகுது. Timeline clips-ஐ remove பண்ணிய பிறகு Media Pool-ல் delete பண்ணலாம்.');
      return;
    }
    const confirmed = window.confirm(`Delete ${removable.length} selected media item${removable.length === 1 ? '' : 's'} from Media Pool?`);
    if (!confirmed) return;
    removable.forEach((asset) => cutx.actions.removeAsset(asset.id));
    const removedIds = new Set(removable.map((asset) => asset.id));
    setCutxSelectedPoolAssetIds((current) => current.filter((assetId) => !removedIds.has(assetId)));
    if (selectedMedia?.id && removedIds.has(selectedMedia.id)) {
      setSelectedMedia(globalMediaAssets.find((asset) => !removedIds.has(asset.id)) || null);
    }
    if (protectedCount) {
      window.alert(`${protectedCount} timeline-used item${protectedCount === 1 ? '' : 's'} delete செய்யப்படவில்லை.`);
    }
  }, [cutx.actions, cutx.project.timeline.tracks, cutxSelectedPoolAssetIds, globalMediaAssets, mediaAssetById, selectedMedia?.id]);

  useEffect(() => {
    if (activeWorkspace !== 'FOOTAGE') return undefined;
    const onKeyDown = (event) => {
      if (isKeyboardEditableTarget(event.target)) return;
      const key = String(event.key || '').toLowerCase();
      if ((event.metaKey || event.ctrlKey) && key === 'c' && cutxSelectedPoolAssetIds.length) {
        event.preventDefault();
        copyFootagePoolAssets();
        return;
      }
      if ((event.metaKey || event.ctrlKey) && key === 'v' && cutxPoolClipboard.length) {
        event.preventDefault();
        pasteFootagePoolAssets();
        return;
      }
      if (!(event.metaKey || event.ctrlKey) || key !== 'a') return;
      if (!cutxHasExplicitStorageSelection || footageStorageDirectories.length || !footageBrowserEntries.length) return;
      event.preventDefault();
      handleFootageSelectAllStorageEntries();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeWorkspace,
    copyFootagePoolAssets,
    cutxHasExplicitStorageSelection,
    cutxPoolClipboard.length,
    cutxSelectedPoolAssetIds.length,
    footageBrowserEntries,
    footageStorageDirectories.length,
    handleFootageSelectAllStorageEntries,
    pasteFootagePoolAssets,
  ]);

  const handleRefreshRoots = async () => {
    if (typeof window === 'undefined' || !window.cinenoxDesktop?.listStorageRoots) return;
    const result = await window.cinenoxDesktop.listStorageRoots();
    return result?.roots || [];
  };

  const handleRevealPath = async (targetPath) => {
    if (typeof window === 'undefined' || !window.cinenoxDesktop?.revealPath || !targetPath) return;
    return window.cinenoxDesktop.revealPath(targetPath);
  };

  const refreshCutXStorageRoots = useCallback(async () => {
    if (typeof window === 'undefined' || !window.cinenoxDesktop?.listStorageRoots) return [];
    const result = await window.cinenoxDesktop.listStorageRoots();
    const roots = normalizeFootageStorageRoots(result?.roots || []);
    setCutxStorageRoots(roots);
    return roots;
  }, []);

  const refreshCutXCurrentFolder = useCallback(async (nextFolderPath = '') => {
    const folderPath = nextFolderPath || cutxCurrentStoragePath || '';
    if (!folderPath) return [];
    return loadCutXStorageEntries(folderPath);
  }, [cutxCurrentStoragePath, loadCutXStorageEntries]);

  const renameCutXStorageEntry = useCallback(async (entry) => {
    if (!entry?.path || typeof window === 'undefined' || !window.cinenoxDesktop?.renameStorageEntry) return false;
    const currentName = entry.label || entry.name || storageLabelFromPath(entry.path);
    const nextName = window.prompt(entry.isDirectory ? 'Rename folder' : 'Rename file', currentName);
    if (nextName === null) return false;
    const trimmedName = nextName.trim();
    if (!trimmedName || trimmedName === currentName) return false;

    const result = await window.cinenoxDesktop.renameStorageEntry(entry.path, trimmedName);
    if (result?.canceled) {
      if (result?.error) window.alert(result.error);
      return false;
    }

    const previousPath = String(entry.path || '');
    const nextPath = String(result?.nextPath || previousPath);
    const normalizedPrevious = normalizeStorageKey(previousPath);
    const normalizedNext = normalizeStorageKey(nextPath);
    const selectedPath = normalizeStorageKey(selectedMedia?.path);

    if (entry.isDirectory) {
      globalMediaAssets.forEach((asset) => {
        const assetPath = normalizeStorageKey(asset?.path);
        if (!asset?.id || !assetPath || (assetPath !== normalizedPrevious && !assetPath.startsWith(`${normalizedPrevious}/`))) return;
        const rewrittenPath = assetPath.replace(normalizedPrevious, normalizedNext);
        cutx.actions.updateAsset(asset.id, {
          path: rewrittenPath,
          sourcePath: rewrittenPath,
          sourceKey: normalizeLookupPath(rewrittenPath),
          folderPath: storageParentPath(rewrittenPath) || nextPath,
          relativePath: storageLabelFromPath(rewrittenPath),
          offline: false,
        });
      });

      if (selectedMedia?.id && selectedPath && (selectedPath === normalizedPrevious || selectedPath.startsWith(`${normalizedPrevious}/`))) {
        const rewrittenSelectedPath = selectedPath.replace(normalizedPrevious, normalizedNext);
        setSelectedMedia((current) => current ? {
          ...current,
          path: rewrittenSelectedPath,
          sourcePath: rewrittenSelectedPath,
          sourceKey: normalizeLookupPath(rewrittenSelectedPath),
          folderPath: storageParentPath(rewrittenSelectedPath) || nextPath,
          relativePath: storageLabelFromPath(rewrittenSelectedPath),
          offline: false,
        } : current);
      }

      setCutxStorageHistory((previous) => previous.map((itemPath) => {
        const normalizedItem = normalizeStorageKey(itemPath);
        if (normalizedItem === normalizedPrevious || normalizedItem.startsWith(`${normalizedPrevious}/`)) {
          return normalizedItem.replace(normalizedPrevious, normalizedNext);
        }
        return itemPath;
      }));

      if (normalizeStorageKey(cutxCurrentStoragePath) === normalizedPrevious || normalizeStorageKey(cutxCurrentStoragePath).startsWith(`${normalizedPrevious}/`)) {
        const nextFolderPath = normalizeStorageKey(cutxCurrentStoragePath).replace(normalizedPrevious, normalizedNext);
        setCutxCurrentStoragePath(nextFolderPath);
        await refreshCutXCurrentFolder(nextFolderPath);
      } else {
        await refreshCutXCurrentFolder();
      }
    } else {
      const existingAsset = mediaAssetByPath.get(previousPath);
      if (existingAsset?.id) {
        const updatedAsset = {
          name: result?.name || trimmedName,
          path: nextPath,
          sourcePath: nextPath,
          sourceKey: normalizeLookupPath(nextPath),
          folderPath: storageParentPath(nextPath) || cutxCurrentStoragePath || existingAsset.folderPath,
          relativePath: storageLabelFromPath(nextPath),
          offline: false,
        };
        cutx.actions.updateAsset(existingAsset.id, updatedAsset);
        if (selectedMedia?.id === existingAsset.id) {
          setSelectedMedia((current) => current ? { ...current, ...updatedAsset } : current);
        }
      }
      await refreshCutXCurrentFolder();
    }

    await refreshCutXStorageRoots();
    return true;
  }, [cutx.actions, cutxCurrentStoragePath, globalMediaAssets, mediaAssetByPath, refreshCutXCurrentFolder, refreshCutXStorageRoots, selectedMedia?.id, selectedMedia?.path]);

  const deleteCutXStorageEntry = useCallback(async (entry) => {
    if (!entry?.path || typeof window === 'undefined' || !window.cinenoxDesktop?.trashStorageEntry) return false;
    const label = entry.label || entry.name || storageLabelFromPath(entry.path);
    const confirmed = window.confirm(`Move ${label} to Trash?`);
    if (!confirmed) return false;

    const result = await window.cinenoxDesktop.trashStorageEntry(entry.path);
    if (result?.canceled) {
      if (result?.error) window.alert(result.error);
      return false;
    }

    const deletedPath = normalizeStorageKey(entry.path);
    const selectedPath = normalizeStorageKey(selectedMedia?.path);
    globalMediaAssets.forEach((asset) => {
      const assetPath = normalizeStorageKey(asset?.path);
      if (!asset?.id || !assetPath || (assetPath !== deletedPath && !assetPath.startsWith(`${deletedPath}/`))) return;
      cutx.actions.updateAsset(asset.id, { offline: true });
    });

    if (selectedMedia?.id && selectedPath && (selectedPath === deletedPath || selectedPath.startsWith(`${deletedPath}/`))) {
      setSelectedMedia((current) => current ? { ...current, offline: true } : current);
    }

    const currentFolder = normalizeStorageKey(cutxCurrentStoragePath);
    if (entry.isDirectory && (currentFolder === deletedPath || currentFolder.startsWith(`${deletedPath}/`))) {
      const fallbackPath = storageParentPath(entry.path) || '';
      if (fallbackPath) {
        setCutxCurrentStoragePath(fallbackPath);
        await refreshCutXCurrentFolder(fallbackPath);
      } else {
        setCutxCurrentStoragePath('');
        setCutxStorageEntries([]);
      }
    } else {
      await refreshCutXCurrentFolder();
    }

    await refreshCutXStorageRoots();
    return true;
  }, [cutx.actions, cutxCurrentStoragePath, globalMediaAssets, refreshCutXCurrentFolder, refreshCutXStorageRoots, selectedMedia?.id, selectedMedia?.path]);

  const readLocalTextAsset = async (asset) => {
    const targetPath = asset?.path || '';
    if (!targetPath || typeof window === 'undefined' || !window.cinenoxDesktop?.getMediaUrl) return '';
    try {
      const response = await fetch(window.cinenoxDesktop.getMediaUrl(targetPath));
      if (!response.ok) return '';
      return await response.text();
    } catch {
      return '';
    }
  };

  const handleSubtitleAssetToTimeline = async (asset, mode = 'append', overrides = {}) => {
    if (!asset?.id || mediaKind(asset) !== 'subtitle') return false;
    const subtitleText = await readLocalTextAsset(asset);
    if (!subtitleText.trim()) {
      window.alert(`${asset.name || 'Subtitle file'} text load ஆகவில்லை.`);
      return false;
    }
    const baseFrame = mode === 'append'
      ? Math.max(0, cutx.timelineLength || cutx.project.timeline.playheadFrame || 0)
      : Math.max(0, cutx.project.timeline.playheadFrame || 0);
    cutx.actions.insertSubtitleAsset(asset.id, subtitleText, {
      trackId: overrides.trackId || 'V1',
      startFrame: overrides.startFrame ?? baseFrame,
      replaceExisting: mode === 'replace',
    });
    setSelectedMedia(asset);
    setViewerMode('timeline');
    setCutxWorkspaceMode('editor');
    setIsPlaying(false);
    return true;
  };

  const handleExportTimelineSubtitles = async (asset = null) => {
    const subtitleText = cutx.actions.exportSubtitles({
      assetId: asset?.id || null,
      format: 'srt',
    });
    if (!subtitleText.trim()) {
      window.alert('Timeline subtitle clips கிடைக்கவில்லை.');
      return false;
    }
    const defaultName = `${String(cutx.project.timeline?.name || cutx.project.name || 'CutX_Timeline').replace(/[^a-z0-9_-]+/gi, '_')}.srt`;
    if (typeof window !== 'undefined' && window.cinenoxDesktop?.saveTextFile) {
      const result = await window.cinenoxDesktop.saveTextFile({
        title: 'Export Subtitles',
        defaultName,
        data: subtitleText,
        filters: [{ name: 'SRT Subtitle', extensions: ['srt'] }],
      });
      if (!result?.canceled) return true;
    }
    if (typeof document === 'undefined' || typeof URL === 'undefined' || typeof Blob === 'undefined') return false;
    const blob = new Blob([subtitleText], { type: 'application/x-subrip' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = defaultName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    return true;
  };

  const handlePickExportFolder = async () => {
    if (typeof window === 'undefined' || !window.cinenoxDesktop?.pickExportFolder) return '';
    const result = await window.cinenoxDesktop.pickExportFolder();
    if (result?.canceled || !result?.folderPath) return '';
    setExportFolder(result.folderPath);
    return result.folderPath;
  };

  const handleQueueExport = async (request = exportScope) => {
    if (typeof window === 'undefined' || !window.cinenoxDesktop?.enqueueExportJobs) return;
    const requested = typeof request === 'object' && request !== null ? request : { mode: request };
    const mode = requested.mode || requested.scope || exportScope;
    const format = requested.format || exportFormat;
    const codec = requested.codec || requested.videoCodec || exportCodec;
    const outputRoot = requested.outputRoot || requested.outputFolder || exportFolder || await handlePickExportFolder();
    if (!outputRoot) return;

    const timeline = requested.timelineId
      ? timelineById(cutx.project, requested.timelineId) || cutx.project.timeline
      : cutx.project.timeline;
    const timelineEnd = Math.max(
      1,
      ...(timeline?.tracks || []).flatMap((track) => (track.clips || []).map((clip) => Number(clip.startFrame || 0) + Number(clip.durationFrames || 1))),
    );
    const selectedIds = new Set(
      Array.isArray(requested.selectedClipIds)
        ? requested.selectedClipIds
        : requested.selectedClipId
          ? [requested.selectedClipId]
          : cutx.selectedClipIds || [],
    );
    const selectedClips = (timeline.tracks || []).flatMap((track) => track.clips || []).filter((clip) => selectedIds.has(clip.id));
    const markerPool = (timeline.markers || []).filter((marker) => mode !== 'chapters' || marker.type === 'chapter');
    const markedIn = Number.isFinite(Number(timeline.inFrame)) ? Number(timeline.inFrame) : 0;
    const markedOut = Number.isFinite(Number(timeline.outFrame)) ? Number(timeline.outFrame) : timelineEnd;
    let rangeInFrame = 0;
    let rangeOutFrame = timelineEnd;
    if (['in-out', 'selected-range'].includes(mode)) {
      rangeInFrame = Math.max(0, Math.min(markedIn, markedOut));
      rangeOutFrame = Math.max(rangeInFrame + 1, Math.max(markedIn, markedOut));
    } else if (mode === 'selected-clips' && selectedClips.length) {
      rangeInFrame = Math.min(...selectedClips.map((clip) => clip.startFrame));
      rangeOutFrame = Math.max(...selectedClips.map((clip) => clip.startFrame + clip.durationFrames));
    } else if (['markers', 'chapters'].includes(mode) && markerPool.length >= 2) {
      rangeInFrame = Math.min(...markerPool.map((marker) => marker.frame));
      rangeOutFrame = Math.max(...markerPool.map((marker) => marker.frame));
    }

    const options = {
      format,
      codec,
      outputRoot,
      background: requested.background !== false,
      backgroundRendering: requested.backgroundRendering !== false,
      timelineId: cutx.project.timeline?.id || null,
      mode,
      rangeMode: mode,
      inFrame: rangeInFrame,
      outFrame: rangeOutFrame,
      preset: requested.firstCopy || requested.deliveryPreset || requested.preset || 'Custom',
      deliveryPreset: requested.deliveryPreset || requested.firstCopy || requested.preset || 'Custom',
      renderMode: requested.renderMode || (requested.background === false ? 'Foreground' : 'Background'),
      resolution: requested.resolution || cutx.project.settings?.resolution || undefined,
      frameRate: requested.frameRate || cutx.project.timeline?.frameRate || undefined,
      bitrate: requested.bitrate || 'Auto',
      colorSpace: requested.colorSpace || 'Rec709',
      alpha: requested.alpha || 'Off',
      proxy: requested.proxy || 'On',
      subtitles: requested.subtitles || 'Burn In',
      metadata: requested.metadata || 'On',
      quality: requested.quality || 'High',
      aspectRatio: requested.aspectRatio || 'Auto',
      audioCodec: requested.audioCodec || requested.codec || 'AAC',
      videoCodec: requested.videoCodec || codec,
      audioChannels: requested.audioChannels || 'Stereo',
      sampleRate: requested.sampleRate || '48 kHz',
      bitDepth: requested.bitDepth || '24-bit',
      loudness: requested.loudness || '-14 LUFS',
      normalizeAudio: requested.normalizeAudio !== false,
      includeAudio: requested.includeAudio !== false,
      includeVideo: requested.includeVideo !== false,
    };

    const jobs = mode === 'all'
      ? createBatchRenderJobDescriptors(cutx.project, options)
      : [createRenderJobDescriptor(cutx.project, options)];

    if (!jobs.length) {
      window.alert('Exportக்கு timeline content கிடைக்கவில்லை.');
      return;
    }

    jobs.forEach((job) => {
      cutx.actions.queueRender(job);
    });

    const result = await window.cinenoxDesktop.enqueueExportJobs({
      project: cutx.project,
      jobs,
    });

    if (result?.canceled) {
      jobs.forEach((job) => cutx.actions.removeRenderJob(job.id));
      window.alert('Export queue start ஆகவில்லை.');
      return;
    }
  };

  const handleDuplicateExportJob = async (job) => {
    if (!job || !window.cinenoxDesktop?.enqueueExportJobs) return;
    const duplicate = createRenderJobDescriptor(cutx.project, {
      ...job,
      id: undefined,
      name: `${job.name || job.timelineName || 'Export'} Copy`,
      status: 'Queued',
      progress: 0,
      outputRoot: job.outputRoot || exportFolder,
      outputPath: undefined,
      createdAt: undefined,
      startedAt: null,
      completedAt: null,
      submittedAt: null,
      desktopJobId: null,
    });
    cutx.actions.queueRender(duplicate);
    const result = await window.cinenoxDesktop.enqueueExportJobs({ project: cutx.project, jobs: [duplicate] });
    if (result?.canceled) cutx.actions.removeRenderJob(duplicate.id);
  };

  const handleRenderAllQueuedJobs = useCallback(async (request = exportScope) => {
    if (typeof window === 'undefined') return;

    if (!cutxRenderJobs.length) {
      await handleQueueExport(request);
      return;
    }

    const pausedJobs = cutxRenderJobs.filter((job) => job.status === 'Paused');
    if (pausedJobs.length) {
      await Promise.all(pausedJobs.map((job) => (
        window.cinenoxDesktop?.pauseExportJob
          ? window.cinenoxDesktop.pauseExportJob(job.id, false).then((result) => {
            if (!result?.canceled) cutx.actions.updateRenderJob(job.id, { status: 'Queued' });
          }).catch(() => {})
          : Promise.resolve()
      )));
      return;
    }

    const pendingJobs = cutxRenderJobs.filter((job) => ['Queued', 'Rendering', 'Retrying'].includes(job.status));
    if (pendingJobs.length) return;

    const recoverableJobs = cutxRenderJobs.filter((job) => ['Failed', 'Canceled'].includes(job.status));
    if (recoverableJobs.length) {
      await Promise.all(recoverableJobs.map((job) => handleDuplicateExportJob(job)));
      return;
    }

    await handleQueueExport(request);
  }, [cutx.actions, cutxRenderJobs, exportScope, handleDuplicateExportJob, handleQueueExport]);

  const handleMoveExportJob = (job, direction) => {
    const index = cutxRenderJobs.findIndex((entry) => entry.id === job?.id);
    const targetIndex = index + Number(direction || 0);
    if (index < 0 || targetIndex < 0 || targetIndex >= cutxRenderJobs.length) return;
    const target = cutxRenderJobs[targetIndex];
    const currentPriority = Number(job.priority) || index + 1;
    const targetPriority = Number(target.priority) || targetIndex + 1;
    cutx.actions.updateRenderJob(job.id, { priority: targetPriority });
    cutx.actions.updateRenderJob(target.id, { priority: currentPriority });
  };

  const handlePauseExportJob = async (jobId, paused) => {
    if (!jobId || !window.cinenoxDesktop?.pauseExportJob) return;
    const result = await window.cinenoxDesktop.pauseExportJob(jobId, paused);
    if (!result?.canceled) cutx.actions.updateRenderJob(jobId, { status: paused ? 'Paused' : 'Rendering' });
  };

  const handleCancelExportJob = async (jobId) => {
    if (!jobId || !window.cinenoxDesktop?.cancelExportJob) return;
    await window.cinenoxDesktop.cancelExportJob(jobId);
  };

  const handleRelinkAsset = async (asset) => {
    if (!asset?.id || typeof window === 'undefined' || !window.cinenoxDesktop?.pickMediaFolder) return false;
    const result = await window.cinenoxDesktop.pickMediaFolder();
    if (result?.canceled || !result?.folderPath) return false;
    const scan = await window.cinenoxDesktop.scanMediaFolder?.(result.folderPath);
    const targetName = String(asset.name || '').toLowerCase();
    const targetRelativePath = String(asset.relativePath || '').replace(/^\.?\//, '').toLowerCase();
    const matchedFile = (scan?.files || []).find((file) => String(file.relativePath || '').replace(/^\.?\//, '').toLowerCase() === targetRelativePath)
      || (scan?.files || []).find((file) => String(file.name || '').toLowerCase() === targetName)
      || (scan?.files || []).find((file) => String(file.relativePath || '').toLowerCase().endsWith(targetName));
    if (!matchedFile?.path) {
      window.alert(`Unable to find ${asset.name || 'the selected media'} in ${result.folderPath}.`);
      return false;
    }
    cutx.actions.updateAsset(asset.id, {
      path: matchedFile.path,
      folderPath: result.folderPath,
      relativePath: matchedFile.relativePath || matchedFile.name,
      sourceKey: normalizeLookupPath(matchedFile.path),
      sourcePath: matchedFile.path,
      offline: false,
      thumbnail: '',
      thumbnailPath: asset.thumbnailPath,
      waveformPath: asset.waveformPath,
      proxyPath: asset.proxyPath,
    });
    if (selectedMedia?.id === asset.id) {
      setSelectedMedia((current) => current ? ({
        ...current,
        path: matchedFile.path,
        folderPath: result.folderPath,
        relativePath: matchedFile.relativePath || matchedFile.name,
        sourceKey: normalizeLookupPath(matchedFile.path),
        sourcePath: matchedFile.path,
        offline: false,
      }) : current);
    }
    return true;
  };

  const handleInstallRealDepthModel = async (modelId) => {
    if (!window.cinenoxDesktop?.realDepthInstallModel) return false;
    const result = await window.cinenoxDesktop.realDepthInstallModel({ modelId });
    await refreshRealDepthStatus();
    if (result?.canceled) {
      window.alert(result?.error || 'Model download failed.');
      return false;
    }
    return true;
  };

  const handleVerifyRealDepthModel = async (modelId) => {
    if (!window.cinenoxDesktop?.realDepthVerifyModel) return;
    const result = await window.cinenoxDesktop.realDepthVerifyModel({ modelId });
    await refreshRealDepthStatus();
    if (result?.canceled) window.alert(result?.error || 'Model verification failed.');
  };

  const handleUpdateRealDepthModel = async (modelId) => {
    if (!window.cinenoxDesktop?.realDepthUpdateModel) return;
    const result = await window.cinenoxDesktop.realDepthUpdateModel({ modelId });
    await refreshRealDepthStatus();
    if (result?.canceled) window.alert(result?.error || 'Model update failed.');
  };

  const handleRemoveRealDepthModel = async (modelId) => {
    if (!window.cinenoxDesktop?.realDepthRemoveModel) return;
    const result = await window.cinenoxDesktop.realDepthRemoveModel({ modelId });
    await refreshRealDepthStatus();
    if (result?.canceled) window.alert(result?.error || 'Model removal failed.');
  };

  const realDepthTimelineFrameForSeconds = (clip, seconds, sourceFps = 24) => {
    const timelineFps = cutx.project.timeline.frameRate || cutx.project.settings.frameRate || 24;
    if (!clip) return Math.max(0, Math.round(seconds * timelineFps));
    const sourceOffsetSeconds = (Number(clip.inFrame) || 0) / Math.max(1, sourceFps);
    const relativeSeconds = Math.max(0, Number(seconds || 0) - sourceOffsetSeconds);
    return Math.max(0, Math.round((clip.startFrame || 0) + ((relativeSeconds * timelineFps) / Math.max(0.05, Number(clip.speed) || 1))));
  };

  const handleImportGeneratedAssets = (paths = [], kind = 'audio') => {
    const files = paths.filter(Boolean).map((targetPath) => ({
      name: targetPath.split('/').pop() || `RealDepth_${kind}`,
      path: targetPath,
      type: kind,
      duration: '00:00:10:00',
    }));
    if (!files.length) return;
    cutx.actions.importMedia(files);
    setSelectedMedia(files[0] || null);
  };

  const applyBackgroundReplaceEffect = (result, context = {}) => {
    const clip = context.clip || cutxSelectedVideoClip || cutxActiveTimelineClip || null;
    if (!clip?.id) return;
    const options = context.options || {};
    cutx.actions.addClipEffect(clip.id, 'Background Replace', {
      mode: result.mode || options.backgroundMode || 'transparent',
      model: result.model || options.segmentationModel || 'RMBG',
      route: result.route || options.preferredRoute || 'local',
      quality: result.quality || options.quality || 'balanced',
      feather: Number(options.feather ?? 0.18),
      spill: Number(options.spill ?? 0.12),
      shadow: Number(options.shadow ?? 0.22),
      backgroundPath: result.backgroundSourcePath || options.backgroundSourcePath || '',
      backgroundColor: result.backgroundColor || options.backgroundColor || '#16a34a',
      prompt: result.prompt || options.prompt || '',
      taskId: result.taskId || '',
      previewPath: result.previewPath || '',
      maskPath: result.maskPath || '',
      outputPath: result.outputPath || '',
      startFrame: Number(result.startFrame ?? options.startFrame ?? clip.startFrame ?? 0),
      endFrame: Number(result.endFrame ?? options.endFrame ?? ((clip.startFrame || 0) + (clip.durationFrames || 0))),
    });
    handleImportGeneratedAssets(result.outputs || (result.outputPath ? [result.outputPath] : []), 'video');
  };

  const applyRealDepthResult = (taskType, result, context = {}) => {
    if (!result) return;
    if (taskType === 'backgroundReplace') {
      applyBackgroundReplaceEffect(result, context);
      return;
    }
    if (taskType === 'sceneDetect') {
      const clip = context.clip || cutxSelectedVideoClip || cutxActiveTimelineClip || null;
      const splitFrames = (result.markers || []).map((marker) => realDepthTimelineFrameForSeconds(clip, marker.seconds, result.frameRate));
      (result.markers || []).forEach((marker) => {
        const frame = realDepthTimelineFrameForSeconds(clip, marker.seconds, result.frameRate);
        cutx.actions.addMarker(frame, marker.message || 'AI Scene Marker');
      });
      if (clip?.id && splitFrames.length) {
        cutx.actions.splitAtFrames(clip.id, splitFrames);
      }
      return;
    }
    if (taskType === 'subtitleGenerate') {
      if (result.subtitlePath) {
        const subtitleAsset = {
          name: result.subtitlePath.split('/').pop() || 'RealDepth_Subtitles.srt',
          path: result.subtitlePath,
          type: 'subtitle',
          duration: '00:00:00:00',
        };
        cutx.actions.importMedia([subtitleAsset]);
        setSelectedMedia(subtitleAsset);
      }
      return;
    }
    if (['dialogueCleanup', 'voiceIsolation', 'musicSeparation'].includes(taskType)) {
      handleImportGeneratedAssets(result.outputs || (result.primaryOutput ? [result.primaryOutput] : []), 'audio');
      return;
    }
    if (['directorSuggest', 'autoRoughCut'].includes(taskType)) {
      setRealDepthLastDirectorResult(result);
      (result.suggested_markers || []).forEach((marker) => {
        cutx.actions.addMarker(Math.max(0, Math.round(Number(marker.frame) || 0)), marker.message || 'AI Suggestion');
      });
      if (taskType === 'autoRoughCut') {
        const roughCutIds = (result.rough_cut_asset_ids || []).filter(Boolean);
        if (roughCutIds.length) {
          const nextVideoIndex = cutx.project.timeline.tracks.filter((track) => track.type === 'video').length + 1;
          const nextAudioIndex = cutx.project.timeline.tracks.filter((track) => track.type === 'audio').length + 1;
          const videoTrackId = `V${nextVideoIndex}`;
          const audioTrackId = `A${nextAudioIndex}`;
          cutx.actions.addTrack('video');
          cutx.actions.addTrack('audio');
          roughCutIds.forEach((assetId) => {
            const asset = globalMediaAssets.find((item) => item.id === assetId);
            if (!asset) return;
            cutx.actions.append(assetId, mediaKind(asset) === 'audio' ? audioTrackId : videoTrackId);
          });
        }
      }
    }
  };

  const executeRealDepthTask = async (taskType, routeId, context = {}) => {
    if (!window.cinenoxDesktop?.realDepthRunTask) return;
    const taskDefinition = realDepthTaskById(taskType);
    if (!taskDefinition) return;
    const sourceMedia = context.media || realDepthSourceMedia;
    const sourceClip = context.clip || cutxSelectedVideoClip || cutxSelectedAudioClip || cutxActiveTimelineClip || cutxActiveAudioTimelineClip || null;
    const inputPath = sourceMedia?.path || (sourceClip?.assetId ? (globalMediaAssets.find((asset) => asset.id === sourceClip.assetId)?.path || '') : '');
    const requestedOptions = context.options || {};
    const timelineStartFrame = Number(requestedOptions.startFrame ?? sourceClip?.startFrame ?? 0);
    const timelineEndFrame = Number(requestedOptions.endFrame ?? ((sourceClip?.startFrame || 0) + (sourceClip?.durationFrames || 0)));
    const clipStartFrame = Number(sourceClip?.startFrame || 0);
    const clipInFrame = Number(sourceClip?.inFrame || 0);
    const clipSpeed = Math.max(0.05, Number(sourceClip?.speed || 1));
    const sourceStartFrame = Math.max(0, Math.round(clipInFrame + Math.max(0, timelineStartFrame - clipStartFrame) * clipSpeed));
    const sourceEndFrame = Math.max(sourceStartFrame, Math.round(sourceStartFrame + Math.max(0, timelineEndFrame - timelineStartFrame) * clipSpeed));

    const response = await window.cinenoxDesktop.realDepthRunTask({
      taskType,
      taskLabel: taskDefinition.label,
      route: routeId,
      modelId: taskDefinition.modelId,
      inputPath,
      inputPaths: inputPath ? [inputPath] : [],
      project: cutx.project,
      options: {
        ...requestedOptions,
        sourceStartFrame,
        sourceEndFrame,
        activeClipId: sourceClip?.id || null,
        preferredRoute: routeId,
      },
    });

    if (response?.requiresModel) {
      setRealDepthPendingAction({ taskType, context });
      setRealDepthModal({
        type: 'install',
        taskType,
        modelId: taskDefinition.modelId,
        context,
      });
      return;
    }

    if (response?.canceled) {
      setRealDepthPendingAction(null);
      window.alert(response?.error || 'RealDepth AI task failed.');
      return;
    }

    setRealDepthTasks((current) => {
      const taskId = `${taskType}_${routeId}`;
      const definition = realDepthTaskById(taskType);
      return [
        {
          id: taskId,
          taskType,
          label: definition?.label || taskType,
          message: 'Completed',
          progress: 100,
          route: routeId,
          result: response.result || response,
          updatedAt: Date.now(),
        },
        ...current.filter((item) => item.id !== taskId),
      ].slice(0, 12);
    });
    applyRealDepthResult(taskType, response.result || response, context);
    setRealDepthPendingAction(null);
    await refreshRealDepthStatus();
  };

  const beginRealDepthAction = async (taskType, context = {}) => {
    const taskDefinition = realDepthTaskById(taskType);
    if (!taskDefinition) return;
    const model = realDepthModels.find((item) => item.id === taskDefinition.modelId) || realDepthModelById(taskDefinition.modelId);
    if (!model?.installed) {
      setRealDepthPendingAction({ taskType, context });
      setRealDepthModal({
        type: 'install',
        taskType,
        modelId: taskDefinition.modelId,
        context,
      });
      return;
    }

    const analysis = await analyzeRealDepthSystem(taskType);
    const requestedRoute = context.options?.preferredRoute || null;
    const requestedRouteAvailable = requestedRoute === 'local'
      || (requestedRoute === 'powerUp' && realDepthRoutes.powerUp)
      || (requestedRoute === 'cloud' && realDepthRoutes.cloud);
    if (requestedRoute && requestedRouteAvailable) {
      await executeRealDepthTask(taskType, requestedRoute, context);
      return;
    }
    const preferredRouteAvailable = realDepthPreferredRoute === 'local'
      || (realDepthPreferredRoute === 'powerUp' && realDepthRoutes.powerUp)
      || (realDepthPreferredRoute === 'cloud' && realDepthRoutes.cloud);
    if (realDepthRememberChoice && preferredRouteAvailable) {
      await executeRealDepthTask(taskType, realDepthPreferredRoute, context);
      return;
    }
    setRealDepthPendingAction({ taskType, context });
    setRealDepthModal({
      type: 'advisor',
      taskType,
      modelId: taskDefinition.modelId,
      context,
      analysis,
    });
  };

  const handleCutXAudioAction = (action, payload = {}) => {
    const targetAudioClipId = payload.clipId || cutxSelectedAudioClip?.id || cutx.selectedClipId || null;
    if (['addEffect', 'updateEffect', 'removeEffect', 'moveEffect'].includes(action)) {
      return;
    }
    if (action === 'setAppearance') {
      if (!targetAudioClipId) return;
      cutx.actions.setClipAppearance(targetAudioClipId, payload.updates || {});
      return;
    }
    if (action === 'automationLane') {
      cutx.actions.setAudioAutomationLane(payload.lane || 'volume');
      return;
    }
    if (action === 'clipMix') {
      if (!targetAudioClipId) return;
      cutx.actions.setClipAudio(targetAudioClipId, payload.updates || {});
      return;
    }
    if (action === 'keyframe') {
      if (!targetAudioClipId) return;
      cutx.actions.setClipAutomationKeyframe(
        targetAudioClipId,
        payload.lane || cutx.project.timeline.audio?.ui?.activeAutomationLane || 'volume',
        payload.value,
        payload.frame ?? cutx.project.timeline.playheadFrame ?? 0,
      );
      return;
    }
    if (action === 'trackMix' && payload.trackId) {
      cutx.actions.setTrackAudioMix(payload.trackId, payload.updates || {});
      return;
    }
    if (action === 'routeBus' && payload.trackId && payload.busId) {
      cutx.actions.assignTrackAudioBus(payload.trackId, payload.busId);
      return;
    }
    if (action === 'busMix' && payload.busId) {
      cutx.actions.setAudioBusMix(payload.busId, payload.updates || {});
      return;
    }
    if (action === 'createBus') {
      const nextName = payload.name || window.prompt('Audio bus name', 'New Bus');
      if (nextName?.trim()) cutx.actions.createAudioBus(nextName.trim());
      return;
    }
    if (action === 'monitoring') {
      cutx.actions.setAudioMonitoring(payload.updates || {});
      return;
    }
    if (action === 'sync') {
      if (!targetAudioClipId) return;
      cutx.actions.syncAudioClip(targetAudioClipId, payload.referenceClipId || cutxActiveTimelineClip?.id || null, payload.frame ?? null);
      return;
    }
    if (action === 'crossfade') {
      if (!targetAudioClipId) return;
      cutx.actions.applyClipCrossfade(targetAudioClipId, payload.durationFrames || 12);
    }
  };

  const handleCutXVideoAction = (action, payload = {}) => {
    const targetVideoClipId = payload.clipId || cutxSelectedVideoClip?.id || cutx.selectedClipId || null;
    if (action === 'addEffect') {
      if (!targetVideoClipId || !payload.name) return;
      cutx.actions.addClipEffect(targetVideoClipId, payload.name, payload.params || {});
      return;
    }
    if (action === 'updateEffect') {
      if (!targetVideoClipId || !payload.effectId) return;
      cutx.actions.updateClipVideoEffect(targetVideoClipId, payload.effectId, payload.updates || {});
      return;
    }
    if (action === 'removeEffect') {
      if (!targetVideoClipId || !payload.effectId) return;
      cutx.actions.removeClipVideoEffect(targetVideoClipId, payload.effectId);
      return;
    }
    if (action === 'moveEffect') {
      if (!targetVideoClipId || !payload.effectId) return;
      cutx.actions.moveClipVideoEffect(targetVideoClipId, payload.effectId, payload.direction || 'down');
      return;
    }
    if (action === 'setAppearance') {
      if (!targetVideoClipId) return;
      cutx.actions.setClipAppearance(targetVideoClipId, payload.updates || {});
      return;
    }
    if (action === 'setSpeed') {
      const speedPercent = Number(payload.speedPercent);
      if (!targetVideoClipId || Number.isNaN(speedPercent)) return;
      cutx.actions.setClipSpeed(targetVideoClipId, speedPercent);
      return;
    }
    if (action === 'addTransition') {
      if (!targetVideoClipId || !payload.name) return;
      cutx.actions.addClipTransition(targetVideoClipId, payload.name, payload.durationFrames || 24);
      return;
    }
    if (action === 'updateTransition') {
      if (!targetVideoClipId || !payload.transitionId) return;
      cutx.actions.updateClipTransition(targetVideoClipId, payload.transitionId, payload.updates || {});
      return;
    }
    if (action === 'removeTransition') {
      if (!targetVideoClipId) return;
      cutx.actions.removeClipTransition(targetVideoClipId, payload.transitionId || null);
    }
  };

  const handleCutXEffectDrop = (payload = {}, context = {}) => {
    return;
  };

  const handleRealDepthAction = (taskType, context = {}) => {
    beginRealDepthAction(taskType, context);
  };

  const runCutXOperation = (operation, payload = {}) => {
    const globalAssets = globalMediaAssets;
    const editSourceMedia = selectedMedia || cutx.selectedAsset || globalAssets[0] || null;
    const firstAssetId = editSourceMedia?.id;
    if (operation === 'split') cutx.actions.split(payload.frame ?? timelineCursorFrameRef.current ?? cutx.project.timeline.playheadFrame ?? 0);
    if (operation === 'splitAt' && payload?.clipId) {
      cutx.actions.split(payload.frame, payload.clipId);
    }
    if (operation === 'rippleDelete') cutx.actions.rippleDelete();
    if (operation === 'delete') cutx.actions.deleteSelected();
    if (operation === 'duplicate') cutx.actions.duplicateSelected();
    if (operation === 'copy') cutx.actions.copySelected();
    if (operation === 'cut') cutx.actions.cutSelected();
    if (operation === 'paste') cutx.actions.paste(payload.frame ?? cutx.project.timeline.playheadFrame ?? 0);
    if (operation === 'rename') {
      const nextName = window.prompt('Rename clip', payload.clip?.name || cutx.selectedClip?.name || '');
      if (nextName?.trim()) cutx.actions.renameSelected(nextName.trim());
    }
    if (operation === 'toggleEnabled') cutx.actions.toggleSelectedEnabled();
    if (operation === 'freeze') cutx.actions.freezeSelected();
    if (operation === 'reverse') cutx.actions.reverseSelected();
    if (operation === 'speedChange') {
      const currentSpeed = Math.round((Number(payload.clip?.speed || cutx.selectedClip?.speed || 1) * 100));
      const nextSpeed = window.prompt('Clip speed (%)', String(currentSpeed));
      if (nextSpeed?.trim()) cutx.actions.setSelectedSpeed(Number(nextSpeed));
    }
    if (operation === 'flag') {
      const nextLabel = window.prompt('Flag label', payload.clip?.flag?.label || 'Needs Review');
      if (nextLabel !== null) cutx.actions.toggleSelectedFlag('#f0d06a', nextLabel.trim() || 'Needs Review');
    }
    if (operation === 'clipColor' && payload.clip?.id) {
      cutx.actions.setClipAppearance(payload.clip.id, { color: payload.color || '' });
    }
    if (operation === 'favorite' && payload.asset?.id) cutx.actions.toggleFavorite(payload.asset.id);
    if (operation === 'revealInMediaPool' && payload.asset) {
      setSelectedMedia(payload.asset);
      setCutxWorkspaceMode('editor');
      setActiveWorkspace('CutX');
    }
    if (operation === 'reveal' && payload.asset?.path) handleRevealPath(payload.asset.path);
    if (operation === 'relink' && payload.asset?.id) handleRelinkAsset(payload.asset);
    if (operation === 'openInViewer' && payload.asset) {
      openSourceMedia(payload.asset, payload.clip || null);
    }
    if (operation === 'properties') {
      if (payload.asset) setSelectedMedia(payload.asset);
      if (payload.clip) setSelectedClip(payload.clip);
      setIsInspectorCollapsed(false);
    }
    if (operation === 'addVideoTrack') cutx.actions.addTrack('video');
    if (operation === 'addAudioTrack') cutx.actions.addTrack('audio');
    if (operation === 'deleteEmptyTracks') cutx.actions.deleteEmptyTracks();
    if (operation === 'deleteTrack' && payload.trackId) {
      const targetTrack = cutx.project.timeline.tracks.find((track) => track.id === payload.trackId);
      if (!targetTrack) return;
      const clipCount = targetTrack.clips?.length || 0;
      const sameTypeCount = cutx.project.timeline.tracks.filter((track) => track.type === targetTrack.type).length;
      if (sameTypeCount <= 1) {
        window.alert(`Cannot delete the last ${targetTrack.type} track.`);
      } else if (!clipCount || window.confirm(`Delete ${targetTrack.name} and its ${clipCount} clip${clipCount === 1 ? '' : 's'}?`)) {
        cutx.actions.deleteTrack(payload.trackId);
        setSelectedClip(null);
      }
    }
    if (operation === 'timelineSettings') {
      const currentName = cutx.project.timeline.name || 'Timeline 1';
      const currentFrameRate = cutx.project.timeline.frameRate || cutx.project.settings.frameRate || 24;
      const nextName = window.prompt('Timeline name', currentName);
      if (nextName === null) return;
      const nextFrameRate = window.prompt('Timeline frame rate', String(currentFrameRate));
      if (nextFrameRate === null) return;
      cutx.actions.updateTimelineSettings({
        name: nextName.trim() || currentName,
        frameRate: Number(nextFrameRate) || currentFrameRate,
      });
    }
    if (operation === 'selectAll') cutx.selectAllClips();
    if (operation === 'zoomToFit') cutx.actions.setZoom(0.72);
    if (operation === 'renderCache') {
      const paths = globalMediaAssets.map((asset) => asset.path).filter(Boolean);
      window.cinenoxDesktop?.warmMediaCaches?.(paths).catch(() => {});
      cutx.actions.rebuildCache();
    }
    if (operation === 'audioSync') handleCutXAudioAction('sync', payload);
    if (operation === 'audioCrossfade') handleCutXAudioAction('crossfade', payload);
    if (operation === 'duplicateTo' && payload.clipId) cutx.actions.duplicateClipTo(payload.clipId, payload.deltaFrames || 0, payload.targetTrackId || null);
    if (operation === 'moveSelection') {
      cutx.actions.moveSelection(payload.clipIds || [], payload.deltaFrames || 0, payload.primaryClipId || null, payload.targetTrackId || null);
    }
    if (operation === 'roll') {
      if (payload.clipId) cutx.actions.rollClip(payload.clipId, payload.deltaFrames || 0);
      else cutx.actions.rollSelectedClip(payload.deltaFrames || 0);
    }
    if (operation === 'slip') {
      if (payload.clipId) cutx.actions.slipClip(payload.clipId, payload.deltaFrames || 0);
      else cutx.actions.slipSelectedClip(payload.deltaFrames || 0);
    }
    if (operation === 'slide') {
      if (payload.clipId) cutx.actions.slideClip(payload.clipId, payload.deltaFrames || 0);
      else cutx.actions.slideSelectedClip(payload.deltaFrames || 0);
    }
    if (operation === 'rateStretch') {
      if (payload.clipId) cutx.actions.rateStretchClip(payload.clipId, payload.deltaFrames || 0);
      else cutx.actions.rateStretchSelectedClip(payload.deltaFrames || 0);
    }
    if (operation === 'deleteGap') cutx.actions.deleteGap(payload.frame ?? cutx.project.timeline.playheadFrame ?? 0);
    if (operation === 'closeGap') cutx.actions.closeGap(payload.frame ?? cutx.project.timeline.playheadFrame ?? 0);
    if (operation === 'lift') cutx.actions.liftRange(cutx.project.timeline.inFrame, cutx.project.timeline.outFrame);
    if (operation === 'extract') cutx.actions.extractRange(cutx.project.timeline.inFrame, cutx.project.timeline.outFrame);
    if (operation === 'joinThroughEdit') cutx.actions.joinThroughEdit(payload.clip?.id || cutx.selectedClipId);
    if (operation === 'detachAudio') cutx.actions.detachAudio(payload.clip?.id || cutx.selectedClipId);
    if (operation === 'attachAudio') {
      const selectedIds = cutx.selectedClipIds.length ? cutx.selectedClipIds : [payload.clip?.id || cutx.selectedClipId].filter(Boolean);
      cutx.actions.attachAudio(selectedIds);
    }
    if (operation === 'mergeAudio') {
      const selectedIds = cutx.selectedClipIds.length ? cutx.selectedClipIds : [payload.clip?.id || cutx.selectedClipId].filter(Boolean);
      cutx.actions.mergeAudio(selectedIds);
    }
    if (operation === 'replaceAudio') {
      const audioAsset = mediaKind(selectedMedia) === 'audio'
        ? selectedMedia
        : globalAssets.find((asset) => mediaKind(asset) === 'audio');
      cutx.actions.replaceAudio(payload.clip?.id || cutx.selectedClipId, audioAsset?.id || null);
    }
    if (operation === 'transition') {
      const existingTransition = payload.transition
        || payload.clip?.transitions?.find((item) => item.role === 'source' || item.role === 'target')
        || null;
      const targetClipId = existingTransition?.sourceClipId || payload.clip?.id || cutxSelectedVideoClip?.id || cutx.selectedClipId || null;
      if (!targetClipId) return;
      const currentName = existingTransition?.name || 'Cross Dissolve';
      const nextName = window.prompt(
        `Transition type:\n${TIMELINE_TRANSITION_ORDER.join('\n')}`,
        currentName,
      );
      if (nextName === null) return;
      const matchedName = TIMELINE_TRANSITION_ORDER.find((item) => item.toLowerCase() === nextName.trim().toLowerCase()) || currentName;
      const nextDuration = window.prompt('Transition duration (frames)', String(existingTransition?.durationFrames || 18));
      if (nextDuration === null) return;
      const durationFrames = Number(nextDuration) || 18;
      if (existingTransition?.id) {
        handleCutXVideoAction('updateTransition', {
          clipId: targetClipId,
          transitionId: existingTransition.id,
          updates: {
            name: matchedName,
            durationFrames,
          },
        });
      } else {
        handleCutXVideoAction('addTransition', {
          clipId: targetClipId,
          name: matchedName,
          durationFrames,
        });
      }
    }
    if (operation === 'title') {
      const selectedVariant = window.prompt(
        'Title type:\ntitle\nlower-third\ncredits\nsubtitle',
        'title',
      );
      if (selectedVariant === null) return;
      const normalizedVariant = ['title', 'lower-third', 'credits', 'subtitle']
        .find((item) => item === selectedVariant.trim().toLowerCase()) || 'title';
      const nextText = window.prompt(
        'Text content',
        normalizedVariant === 'lower-third'
          ? 'Artist Name\nRole / Location'
          : normalizedVariant === 'credits'
            ? 'Directed by\nCiNENOX Studio'
            : normalizedVariant === 'subtitle'
              ? 'Dialogue subtitle'
              : 'CutX Title',
      );
      if (nextText === null) return;
      cutx.actions.addTitleVariant(
        normalizedVariant,
        nextText,
        'V1',
        Math.max(0, cutx.project.timeline.playheadFrame || cutx.timelineLength || 0),
      );
    }
    if (operation === 'marker') {
      if (payload.clip?.id) {
        const markerFrame = payload.frame ?? cutx.project.timeline.playheadFrame ?? payload.clip.startFrame ?? 0;
        const frameOffset = Math.max(0, Math.round(Number(markerFrame) - Number(payload.clip.startFrame || 0)));
        const message = window.prompt('Clip marker note', payload.clip?.name ? `Marker: ${payload.clip.name}` : 'Clip marker');
        if (message !== null) cutx.actions.addClipMarker(payload.clip.id, frameOffset, message.trim() || 'Clip marker');
      } else {
        const frame = payload.frame ?? cutx.project.timeline.playheadFrame ?? 0;
        const message = window.prompt('Timeline marker note', payload.message || 'Review this edit point');
        if (message !== null) cutx.actions.addMarker(frame, message.trim() || 'Timeline marker');
      }
    }
    if (operation === 'editMarker' && payload.marker?.id) {
      const nextMessage = window.prompt('Edit marker note', payload.marker.message || 'Timeline marker');
      if (nextMessage !== null) cutx.actions.updateMarker(payload.marker.id, { message: nextMessage.trim() || 'Timeline marker' });
    }
    if (operation === 'deleteMarker' && payload.marker?.id) {
      cutx.actions.deleteMarker(payload.marker.id);
    }
    if (operation === 'compound') {
      const selectedIds = cutx.selectedClipIds.length ? cutx.selectedClipIds : [payload.clip?.id || cutx.selectedClipId].filter(Boolean);
      if (selectedIds.length) {
        const nextName = window.prompt('Compound clip name', payload.clip?.name ? `${payload.clip.name} Compound` : 'Compound Clip');
        cutx.actions.createCompound(selectedIds, nextName || 'Compound Clip');
      }
    }
    if (operation === 'flattenCompound') {
      cutx.actions.flattenCompound(payload.clip?.id || cutx.selectedClipId);
    }
    if (operation === 'duplicateTimeline') {
      const nextName = window.prompt('Duplicate timeline name', `${cutx.project.timeline.name || 'Timeline'} copy`);
      if (nextName !== null) cutx.actions.duplicateTimeline(nextName.trim() || null);
    }
    if (operation === 'createTimeline') handleCreateTimeline({ promptForName: payload.promptForName === true });
    if (operation === 'openTimeline' && payload.timelineId) handleOpenTimelineTab(payload.timelineId);
    if (operation === 'openNested' && payload.clip?.id) {
      cutx.actions.openNestedTimeline(payload.clip.id);
      setSelectedClip(null);
      setSelectedMedia(null);
    }
    if (operation === 'closeNested') {
      cutx.actions.closeNestedTimeline();
      setSelectedClip(null);
    }
    if (operation === 'renameTrack' && payload.trackId) {
      const track = cutx.project.timeline.tracks.find((item) => item.id === payload.trackId);
      const nextName = window.prompt('Rename track', track?.name || payload.trackId);
      if (nextName?.trim()) cutx.actions.renameTrack(payload.trackId, nextName.trim());
    }
    if (operation === 'renameTimeline') {
      const targetTimelineId = payload.timelineId || cutx.project.activeTimelineId || cutx.project.timeline?.id || '';
      const targetTimeline = cutxTimelineTabs.find((item) => item.id === targetTimelineId) || cutx.project.timeline;
      if (targetTimeline?.id) {
        const nextName = window.prompt('Rename timeline', targetTimeline.name || 'Timeline 1');
        if (nextName !== null) {
          cutx.actions.renameTimeline(targetTimeline.id, String(nextName || '').trim() || targetTimeline.name || 'Timeline 1');
        }
      }
    }
    if (operation === 'reorderTrack' && payload.trackId && payload.targetTrackId) {
      cutx.actions.reorderTrack(payload.trackId, payload.targetTrackId);
    }
    if (operation === 'trackColor' && payload.trackId && payload.color) {
      cutx.actions.setTrackColor(payload.trackId, payload.color);
    }
    if (operation === 'setTrackHeight' && payload.trackId) {
      cutx.actions.setTrackHeight(payload.trackId, payload.height);
    }
    if (operation === 'resizeTrackPair' && payload.upperTrackId && payload.lowerTrackId) {
      cutx.actions.resizeTrackPair(payload.upperTrackId, payload.upperHeight, payload.lowerTrackId, payload.lowerHeight);
    }
    if (operation === 'append' && firstAssetId) cutx.actions.append(firstAssetId, mediaKind(editSourceMedia) === 'audio' ? 'A1' : 'V1');
    if (operation === 'insert' && firstAssetId) cutx.actions.insert(firstAssetId, mediaKind(editSourceMedia) === 'audio' ? 'A1' : 'V1', cutx.project.timeline.playheadFrame || 120);
    if (operation === 'overwrite' && firstAssetId) cutx.actions.overwrite(firstAssetId, mediaKind(editSourceMedia) === 'audio' ? 'A1' : 'V1', cutx.project.timeline.playheadFrame || 120);
    if (operation === 'sourceAppend') runSourceEdit('append');
    if (operation === 'sourceInsert') runSourceEdit('insert');
    if (operation === 'sourceOverwrite') runSourceEdit('overwrite');
    if (operation === 'sourceReplace') runSourceEdit('replace');
    if (operation === 'sourceFitToFill') runSourceEdit('fit-to-fill');
    if (operation === 'matchFrame') matchFrameToSource(payload.clip || null);
    if (operation === 'replace') {
      if (viewerMode === 'source' && sourceActiveMedia?.id) runSourceEdit('replace');
      else cutx.actions.replace(firstAssetId);
    }
    if (operation === 'effect') return;
    if (operation === 'audioFx') return;
    if (operation === 'render') handleQueueExport(payload.mode || exportScope);
    if (operation === 'renderBatch') handleQueueExport('all');
  };

  const handleCutXMediaAction = async (action, asset) => {
    if (!asset) return;
    if (action === 'append') {
      if (mediaKind(asset) === 'subtitle') {
        await handleSubtitleAssetToTimeline(asset, 'append');
        return;
      }
      handleCutXAppendAsset(asset);
      return;
    }
    if (action === 'import') {
      await handleImportLocalHdd();
      return;
    }
    if (action === 'favorite') {
      cutx.actions.toggleFavorite(asset.id);
      return;
    }
    if (action === 'reveal') {
      await handleRevealPath(asset.path);
      return;
    }
    if (action === 'relink') {
      await handleRelinkAsset(asset);
      return;
    }
    if (action === 'properties') {
      setSelectedMedia(asset);
      setIsInspectorCollapsed(false);
      return;
    }
    if (action === 'exportSubtitles') {
      await handleExportTimelineSubtitles(asset);
      return;
    }
    if (action === 'rename') {
      const nextName = window.prompt('Rename media', asset.name || '');
      if (nextName?.trim()) {
        cutx.actions.updateAsset(asset.id, { name: nextName.trim() });
        if (selectedMedia?.id === asset.id) setSelectedMedia({ ...asset, name: nextName.trim() });
      }
      return;
    }
    if (action === 'renameTo') {
      const nextName = String(asset.nextName || '').trim();
      if (nextName) {
        cutx.actions.updateAsset(asset.id, { name: nextName });
        if (selectedMedia?.id === asset.id) setSelectedMedia({ ...asset, name: nextName });
      }
      return;
    }
    if (action === 'moveToBin') {
      const manualBins = Array.isArray(cutx.project.globalMediaPool?.bins) ? cutx.project.globalMediaPool.bins : [];
      const promptLines = [
        'Move clip to which bin?',
        'Type: master',
        ...manualBins.map((bin) => `Type: ${bin.name}`),
      ];
      const nextBinName = window.prompt(promptLines.join('\n'), asset.binId ? (manualBins.find((bin) => bin.id === asset.binId)?.name || 'master') : 'master');
      if (!nextBinName?.trim()) return;
      const normalizedName = nextBinName.trim().toLowerCase();
      if (normalizedName === 'master') {
        cutx.actions.moveMediaToBin(asset.id, '');
        if (selectedMedia?.id === asset.id) setSelectedMedia({ ...asset, binId: '' });
        return;
      }
      const existingBin = manualBins.find((bin) => bin.name.toLowerCase() === normalizedName);
      if (existingBin) {
        cutx.actions.moveMediaToBin(asset.id, existingBin.id);
        if (selectedMedia?.id === asset.id) setSelectedMedia({ ...asset, binId: existingBin.id });
        return;
      }
      window.alert('That bin does not exist yet. Create it from the Media Pool first, then move the clip.');
      return;
    }
    if (action === 'remove') {
      const inUse = cutx.project.timeline.tracks.some((track) => (
        (track.clips || []).some((clip) => clip.assetId === asset.id)
      ));
      if (inUse) {
        window.alert('இந்த media timeline-la use ஆகுது. முதலில் அந்த clips-ஐ remove pannunga, பிறகு media pool-ல delete pannalaam.');
        return;
      }
      cutx.actions.removeAsset(asset.id);
      if (selectedMedia?.id === asset.id) {
        setSelectedMedia(globalMediaAssets.find((item) => item.id !== asset.id) || null);
      }
      return;
    }
    if (action === 'thumbnail') {
      const result = await window.cinenoxDesktop?.getMediaThumbnail?.(asset.path);
      if (result?.thumbnailPath) cutx.actions.updateAsset(asset.id, { thumbnail: result.thumbnailPath, thumbnailPath: result.thumbnailPath });
      return;
    }
    if (action === 'waveform') {
      const result = await window.cinenoxDesktop?.getMediaWaveform?.(asset.path);
      if (result?.waveformPath) cutx.actions.updateAsset(asset.id, { waveformPath: result.waveformPath });
      return;
    }
    if (action === 'proxy') {
      const result = await window.cinenoxDesktop?.getPlayablePreview?.(asset.path);
      if (result?.previewPath) cutx.actions.updateAsset(asset.id, { proxyPath: result.previewPath });
      return;
    }
    if (action === 'analyze') {
      const [thumbnailResult, waveformResult, proxyResult] = await Promise.all([
        window.cinenoxDesktop?.getMediaThumbnail?.(asset.path),
        window.cinenoxDesktop?.getMediaWaveform?.(asset.path),
        window.cinenoxDesktop?.getPlayablePreview?.(asset.path),
      ]);
      const nextMetadata = {
        ...(asset.metadata || {}),
        ai: buildAiMetadata(asset, mediaKind(asset), mediaCategory(asset) || (mediaKind(asset) === 'vfx' ? 'VFX Assets' : 'Metadata')),
      };
      cutx.actions.updateAsset(asset.id, {
        tags: [...new Set([...(asset.tags || []), asset.kind || 'media', 'analyzed'])],
        aiAnalyzed: true,
        thumbnail: thumbnailResult?.thumbnailPath || asset.thumbnail,
        thumbnailPath: thumbnailResult?.thumbnailPath || asset.thumbnailPath,
        waveformPath: waveformResult?.waveformPath || asset.waveformPath,
        proxyPath: proxyResult?.previewPath || asset.proxyPath,
        aiMetadata: nextMetadata.ai,
        metadata: nextMetadata,
      });
    }
  };

  const handleCreateMediaPoolBin = useCallback((name, options = {}) => {
    cutx.actions.createMediaBin(name, options);
  }, [cutx.actions]);

  const handleRenameMediaPoolBin = useCallback((binId, name) => {
    cutx.actions.renameMediaBin(binId, name);
  }, [cutx.actions]);

  const handleDeleteMediaPoolBin = useCallback((binId) => {
    if (cutxSelectedPoolBin === binId) setCutxSelectedPoolBin('master');
    cutx.actions.deleteMediaBin(binId);
  }, [cutx.actions, cutxSelectedPoolBin]);

  const handleMoveMediaPoolBin = useCallback((binId, parentId = '', index = null) => {
    cutx.actions.moveMediaBin(binId, parentId, index);
  }, [cutx.actions]);

  const promptCreateFootageBin = useCallback((parentBinId = 'master') => {
    const nextName = nextFootageBinName(parentBinId);
    setPendingFootageBinName(nextName);
    handleCreateMediaPoolBin(nextName, { parentId: parentBinId === 'master' ? '' : parentBinId });
  }, [handleCreateMediaPoolBin, nextFootageBinName]);

  const beginRenameFootageBin = useCallback((binId) => {
    if (!binId || binId === 'master') return;
    const targetBin = cutxMediaPoolBins.find((bin) => bin.id === binId);
    if (!targetBin) return;
    setCutxSelectedPoolBin(binId);
    setCutxEditingPoolBinId(binId);
    setCutxEditingPoolBinName(targetBin.label || '');
  }, [cutxMediaPoolBins]);

  const commitRenameFootageBin = useCallback(() => {
    const binId = cutxEditingPoolBinId;
    const nextName = String(cutxEditingPoolBinName || '').trim();
    if (binId && binId !== 'master' && nextName) {
      const currentBin = cutxMediaPoolBins.find((bin) => bin.id === binId);
      if (currentBin && nextName !== String(currentBin.label || '').trim()) {
        handleRenameMediaPoolBin(binId, nextName);
      }
    }
    setCutxEditingPoolBinId('');
    setCutxEditingPoolBinName('');
  }, [cutxEditingPoolBinId, cutxEditingPoolBinName, cutxMediaPoolBins, handleRenameMediaPoolBin]);

  const cancelRenameFootageBin = useCallback(() => {
    setCutxEditingPoolBinId('');
    setCutxEditingPoolBinName('');
  }, []);

  const promptDeleteFootageBin = useCallback((binId) => {
    if (!binId || binId === 'master') return;
    const targetBin = cutxMediaPoolBins.find((bin) => bin.id === binId);
    const confirmed = window.confirm(`Delete bin "${targetBin?.label || 'Bin'}"?`);
    if (!confirmed) return;
    handleDeleteMediaPoolBin(binId);
  }, [cutxMediaPoolBins, handleDeleteMediaPoolBin]);

  const openFootagePoolContextMenu = useCallback((event, targetBinId = 'master') => {
    event.preventDefault();
    event.stopPropagation();
    setCutxSelectedPoolBin(targetBinId || 'master');
    setFootagePoolContextMenu({
      x: event.clientX,
      y: event.clientY,
      targetBinId: targetBinId || 'master',
    });
  }, []);

  useEffect(() => {
    if (!footagePoolContextMenu) return undefined;
    const dismiss = (event) => {
      if (event?.target?.closest?.('[data-footage-pool-menu="true"]')) return;
      setFootagePoolContextMenu(null);
    };
    window.addEventListener('pointerdown', dismiss);
    window.addEventListener('blur', dismiss);
    return () => {
      window.removeEventListener('pointerdown', dismiss);
      window.removeEventListener('blur', dismiss);
    };
  }, [footagePoolContextMenu]);

  useEffect(() => {
    if (!pendingFootageBinName) return;
    const createdBin = cutxMediaPoolBins.find((bin) => !bin.system && String(bin.label || '').trim() === pendingFootageBinName);
    if (!createdBin?.id) return;
    setCutxSelectedPoolBin(createdBin.id);
    setPendingFootageBinName('');
  }, [cutxMediaPoolBins, pendingFootageBinName]);

  const handleCutXAssetDrop = (assetId, trackId, frame, payload = {}) => {
    if (!assetId || !trackId) return;
    const asset = globalMediaAssets.find((item) => item.id === assetId) || null;
    const assetType = mediaKind(asset) || payload?.kind || 'video';
    const prefersAudioTrack = assetType === 'audio'
      || ['audio-only', 'left-audio', 'right-audio', 'mono-mix', 'separate-audio'].includes(payload?.avMode);
    const firstVideoTrackId = cutx.project.timeline.tracks.find((track) => track.id === 'V1' && track.type === 'video' && !track.locked)?.id
      || cutx.project.timeline.tracks.find((track) => track.type === 'video' && !track.locked)?.id
      || 'V1';
    const firstAudioTrackId = cutx.project.timeline.tracks.find((track) => track.id === 'A1' && track.type === 'audio' && !track.locked)?.id
      || cutx.project.timeline.tracks.find((track) => track.type === 'audio' && !track.locked)?.id
      || 'A1';
    const requestedTrackId = typeof trackId === 'string' && trackId.trim() ? trackId : '';
    const normalizedTrackId = requestedTrackId || (prefersAudioTrack ? firstAudioTrackId : firstVideoTrackId);
    const normalizedTrackNumber = Number(String(normalizedTrackId || '').match(/\d+/)?.[0] || 1);
    const pairedAudioTrackId = prefersAudioTrack
      ? normalizedTrackId
      : `A${Math.max(1, normalizedTrackNumber)}`;
    const pairedVideoTrackId = prefersAudioTrack
      ? null
      : normalizedTrackId;
    if (payload?.sourceSelected || Number.isFinite(Number(payload?.sourceInFrame)) || Number.isFinite(Number(payload?.sourceOutFrame))) {
      cutx.actions.sourceEdit({
        assetId,
        editMode: 'insert',
        avMode: payload.avMode || (prefersAudioTrack ? 'audio-only' : 'video+audio'),
        trackId: normalizedTrackId,
        videoTrackId: pairedVideoTrackId,
        audioTrackId: pairedAudioTrackId,
        startFrame: frame,
        sourceInFrame: payload.sourceInFrame,
        sourceOutFrame: payload.sourceOutFrame,
      });
    } else {
      cutx.actions.place(assetId, normalizedTrackId, frame, {
        avMode: payload?.avMode || (prefersAudioTrack ? 'audio-only' : 'video+audio'),
        durationFrames: payload?.dropTarget?.durationFrames || asset?.durationFrames,
        videoTrackId: pairedVideoTrackId,
        audioTrackId: pairedAudioTrackId,
      });
    }
    if (asset) {
      setSelectedMedia(asset);
      setIsPlaying(false);
    }
  };

  const handleCutXAppendAsset = (asset) => {
    if (!asset?.id) return;
    if (mediaKind(asset) === 'subtitle') {
      handleSubtitleAssetToTimeline(asset, 'append').catch(() => {});
      return;
    }
    const targetTrackId = mediaKind(asset) === 'audio' ? 'A1' : 'V1';
    cutx.actions.append(asset.id, targetTrackId);
    setSelectedMedia(asset);
  };

  useEffect(() => {
    const tracks = Array.isArray(cutx.project.timeline?.tracks) ? cutx.project.timeline.tracks : [];
    if (!tracks.length) return;
    const assets = new Map(globalMediaAssets.map((asset) => [asset.id, asset]));
    const needsRepair = tracks.some((track, index) => {
      if (track.type === 'audio' && tracks.slice(index + 1).some((item) => item.type === 'video')) return true;
      return (track.clips || []).some((clip) => {
        const asset = assets.get(clip.assetId);
        const clipIsAudio = clip.type === 'audio' || mediaKind(asset) === 'audio';
        return clipIsAudio !== (track.type === 'audio');
      });
    });
    if (needsRepair) cutx.actions.repairTrackLayout();
  }, [cutx.project.timeline?.id, cutx.project.timeline?.tracks, cutx.actions, globalMediaAssets]);

  useEffect(() => {
    if (!window.cinenoxDesktop?.onNativeMenuAction) return undefined;

    const unsubscribe = window.cinenoxDesktop.onNativeMenuAction(async (action) => {
      if (action === 'app.settings') setShowSettings(true);
      if (action === 'file.save') {
        if (activeManagedProject?.id) {
          await window.cinenoxDesktop?.projectManagerSaveProject?.(activeManagedProject.id, cutx.serializeProject());
        } else {
          await cutx.downloadProjectFile();
        }
      }
      if (action === 'file.open') {
        setProjectManagerOpen(true);
      }
      if (action === 'timeline.new') handleCreateTimeline({ promptForName: true });
      if (action === 'file.importFiles') await handleImportFiles();
      if (action === 'file.importFolder') await handleImportLocalHdd();
      if (action === 'export.folder') await handlePickExportFolder();
      if (action.startsWith('export.format:')) setExportFormat(action.slice('export.format:'.length));
      if (action.startsWith('export.codec:')) setExportCodec(action.slice('export.codec:'.length));
      if (action === 'export.queue') runCutXOperation('render', { mode: 'current' });
      if (action === 'export.batch') runCutXOperation('renderBatch');
      if (action === 'edit.undo') cutx.undo();
      if (action === 'edit.redo') cutx.redo();
      if (action === 'edit.cut') runCutXOperation('cut');
      if (action === 'edit.copy') runCutXOperation('copy');
      if (action === 'edit.paste') runCutXOperation('paste');
      if (action === 'edit.delete') runCutXOperation('delete');
      if (action === 'edit.selectAll') runCutXOperation('selectAll');
      if (action.startsWith('tool:')) {
        setActiveWorkspace('CutX');
        cutx.setTool(action.slice('tool:'.length));
      }
      if (action === 'timeline.split') runCutXOperation('split', {
        frame: timelineCursorFrameRef.current || cutx.project.timeline.playheadFrame || 0,
      });
      if (action === 'timeline.rippleDelete') runCutXOperation('rippleDelete');
      if (action === 'timeline.addVideoTrack') runCutXOperation('addVideoTrack');
      if (action === 'timeline.addAudioTrack') runCutXOperation('addAudioTrack');
      if (action === 'timeline.settings') runCutXOperation('timelineSettings');
      if (action === 'timeline.zoomToFit') runCutXOperation('zoomToFit');
      if (action === 'timeline.renderCache') runCutXOperation('renderCache');
      if (action === 'clip.duplicate') runCutXOperation('duplicate');
      if (action === 'clip.freeze') runCutXOperation('freeze');
      if (action === 'clip.speed') runCutXOperation('speedChange');
      if (action === 'clip.reverse') runCutXOperation('reverse');
      if (action === 'clip.detachAudio') runCutXOperation('detachAudio');
      if (action === 'clip.properties') runCutXOperation('properties', { clip: cutx.selectedClip });
      if (action === 'source.insert') runSourceEdit('insert');
      if (action === 'source.overwrite') runSourceEdit('overwrite');
      if (action === 'source.append') runSourceEdit('append');
      if (action === 'source.replace') runSourceEdit('replace');
      if (action === 'source.fitToFill') runSourceEdit('fit-to-fill');
      if (action.startsWith('source.mode:')) setSourceAvMode(action.slice('source.mode:'.length));
      if (action === 'mark.in') markSourcePoint('in');
      if (action === 'mark.out') markSourcePoint('out');
      if (action === 'mark.clearIn') clearSourceMarks('in');
      if (action === 'mark.clearOut') clearSourceMarks('out');
      if (action === 'mark.clear') clearSourceMarks('both');
      if (action === 'mark.marker') runCutXOperation('marker');
      if (action === 'timeline.splitAtPlayhead') runCutXOperation('splitAt', {
        clipId: cutx.selectedClip?.id || cutxActiveTimelineClip?.id || cutxActiveAudioTimelineClip?.id || null,
        frame: cutx.project.timeline.playheadFrame || timelineCursorFrameRef.current || 0,
      });
      if (action === 'view.source') {
        setViewerMode('source');
        setCutxWorkspaceMode('editor');
      }
      if (action === 'view.timeline') {
        setViewerMode('timeline');
        setCutxWorkspaceMode('editor');
      }
      if (action === 'view.mediaPool') setIsMediaCollapsed((value) => !value);
      if (action === 'view.inspector') setIsInspectorCollapsed((value) => !value);
      if (action === 'view.effectsLibrary') {
        setActiveWorkspace('CutX');
        setCutxWorkspaceMode('editor');
        setIsInspectorCollapsed(false);
      }
      if (action === 'view.audioMixer') setActiveWorkspace('AroundBlast');
      if (action === 'view.metadata') {
        setActiveWorkspace('FOOTAGE');
        setFootageViewerPanel('browser');
      }
      if (action === 'view.export') setActiveWorkspace('FIRST COPY');
      if (action === 'track.solo') {
        const track = cutxSelectedAudioTrack || cutx.project.timeline.tracks.find((item) => item.type === 'audio');
        if (track) cutx.actions.toggleTrackState(track.id, 'solo');
      }
      if (action === 'track.mute') {
        const track = cutxSelectedAudioTrack || cutx.project.timeline.tracks.find((item) => item.type === 'audio');
        if (track) cutx.actions.toggleTrackState(track.id, 'muted');
      }
      if (action === 'playback.toggle') {
        if (isPlaying || transportRate !== 0) stopCutXTransport();
        else startCutXPlayback(1);
      }
      if (action === 'playback.reverse') shuttleCutXPlayback(-1);
      if (action === 'playback.stop') stopCutXTransport();
      if (action === 'playback.forward') shuttleCutXPlayback(1);
      if (action === 'playback.previousFrame') cutx.actions.nudgePlayhead(-1);
      if (action === 'playback.nextFrame') cutx.actions.nudgePlayhead(1);
      if (action === 'clip.disableToggle') cutx.actions.toggleSelectedEnabled();
      if (action === 'audio.linkUnlink') {
        const clip = cutx.selectedClip || cutxActiveTimelineClip || cutxActiveAudioTimelineClip || null;
        if (clip?.id) {
          if (clip.linkedGroupId) cutx.actions.detachAudio(clip.id);
          else cutx.actions.attachAudio([clip.id]);
        }
      }
      if (action.startsWith('workspace:')) {
        const nextWorkspace = action.slice('workspace:'.length);
        if (nextWorkspace === 'CutX') setCutxWorkspaceMode('editor');
        setActiveWorkspace(nextWorkspace);
      }
    });

    return typeof unsubscribe === 'function' ? unsubscribe : undefined;
  });

  const workspaces = [
    { id: 'CONTROL PANEL', label: 'Control Panel', icon: Settings2 },
    { id: 'FOOTAGE', label: 'Footage', icon: Film },
    { id: 'CutX', label: 'CutX', icon: Edit3 },
    { id: 'rCreatex Ai', label: 'rCreatex Ai', icon: Wand2 },
    { id: 'FIRST COPY', label: 'First Copy', icon: Copy },
  ];

  const handleManagedProjectOpen = (data, projectRecord = null) => {
    cutx.restoreProject(data, projectRecord?.name ? `${projectRecord.name} opened` : 'Project opened');
    setSelectedMedia(null);
    setSelectedClip(null);
    setViewerMode('timeline');
    setCutxWorkspaceMode('editor');
    setActiveWorkspace('FOOTAGE');
    setActiveManagedProject(projectRecord);
    setProjectManagerOpen(false);
  };

  if (projectManagerOpen) {
    return (
      <div className="studio-pro-shell h-screen w-screen overflow-hidden bg-[#2e2f36] font-sans text-[#e8edf7] selection:bg-[#79e29a]/20">
        <ProjectManager
          onOpenProjectData={handleManagedProjectOpen}
          onOpenSettings={() => setShowSettings(true)}
        />
        {showSettings ? <SettingsModal onClose={() => setShowSettings(false)} onOpenShortcuts={() => setShortcutManagerOpen(true)} /> : null}
        {shortcutManagerOpen ? <ShortcutManager profile={shortcutProfile} onChange={handleShortcutProfileChange} onClose={() => setShortcutManagerOpen(false)} /> : null}
      </div>
    );
  }

  return (
    <div className="studio-pro-shell w-screen h-screen flex flex-col bg-[#070b12] text-[#e8edf7] overflow-hidden font-sans selection:bg-[#6d5cff]/20 select-none">
      <style>{`
        .studio-pro-shell {
          --studio-bg: #070b12;
          --studio-surface-0: #080c13;
          --studio-surface-1: #0d141e;
          --studio-surface-2: #101722;
          --studio-surface-3: #141d29;
          --studio-border: #182232;
          --studio-border-strong: #243248;
          --studio-text: #e8edf7;
          --studio-muted: #93a0b2;
          --studio-accent: #6f59ff;
          --studio-accent-soft: #243cff;
          --cutx-surface-0: #071018;
          --cutx-surface-1: #0b141d;
          --cutx-surface-2: #101b27;
          --cutx-surface-3: #152232;
          --cutx-border: #1e3147;
          --cutx-border-strong: #2c4562;
          --cutx-text: #edf4ff;
          --cutx-muted: #89a0bc;
          --cutx-accent: #79d6ff;
          --cutx-accent-soft: rgba(121, 214, 255, 0.18);
          --cutx-success: #9ef0b2;
          --cutx-warning: #f0d06a;
        }
        .custom-scrollbar::-webkit-scrollbar {
          width: 8px;
          height: 8px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: #09101a;
          border-left: 1px solid #152131;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #293647;
          border-radius: 4px;
          border: 2px solid #09101a;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: #415269;
        }
        .studio-pro-shell input,
        .studio-pro-shell select,
        .studio-pro-shell textarea,
        .studio-pro-shell [contenteditable="true"] {
          font-family: inherit;
          user-select: text;
          color: var(--studio-text);
          background: #0f1620;
          border: 1px solid var(--studio-border-strong);
        }
        .studio-pro-shell select option {
          background: #0f1620;
          color: var(--studio-text);
        }
        .studio-pro-shell button {
          border-radius: 8px;
          border: 1px solid rgba(36, 50, 72, 0.96);
          background: #101722;
          box-shadow: none;
          transition: background-color 160ms ease, border-color 160ms ease, color 160ms ease;
        }
        .studio-pro-shell button:hover {
          border-color: rgba(83, 102, 133, 0.94);
          background: #131c29;
          box-shadow: none;
        }
        .studio-pro-shell button:active {
          transform: none;
          background: #0d141d;
        }
        .studio-pro-shell button:focus-visible {
          outline: 1px solid rgba(111, 89, 255, 0.72);
          outline-offset: 1px;
        }
        .studio-pro-shell .resolve-surface button,
        .studio-pro-shell .cutx-surface button {
          border-radius: 6px;
          border: 1px solid #243248;
          background: #101722;
          color: #dbe6f7;
          box-shadow: none;
        }
        .studio-pro-shell .resolve-surface button:hover,
        .studio-pro-shell .cutx-surface button:hover {
          border-color: #31425d;
          background: #131c29;
          box-shadow: none;
        }
        .studio-pro-shell .resolve-surface button:active,
        .studio-pro-shell .cutx-surface button:active {
          transform: none;
          background: #0d141d;
        }
        .studio-pro-shell .resolve-surface input,
        .studio-pro-shell .resolve-surface select,
        .studio-pro-shell .cutx-surface input,
        .studio-pro-shell .cutx-surface select,
        .studio-pro-shell .cutx-surface textarea {
          background: #0f1620;
          border: 1px solid #243248;
          color: #dbe6f7;
        }
        .studio-pro-shell .resolve-surface input::placeholder,
        .studio-pro-shell .resolve-surface textarea::placeholder,
        .studio-pro-shell .cutx-surface input::placeholder,
        .studio-pro-shell .cutx-surface textarea::placeholder {
          color: #6f7f95;
        }
        .studio-pro-shell .resolve-surface,
        .studio-pro-shell .cutx-surface {
          background: #1f2025;
        }
        .studio-pro-shell .resolve-surface {
          background: #2e2f36;
        }
        .studio-pro-shell .cutx-surface {
          background:
            radial-gradient(circle at top left, rgba(121, 214, 255, 0.12), transparent 26%),
            radial-gradient(circle at top right, rgba(110, 89, 255, 0.09), transparent 22%),
            linear-gradient(180deg, #08111a 0%, #070c13 48%, #060a10 100%);
        }
        .studio-pro-shell .resolve-surface .custom-scrollbar::-webkit-scrollbar-track {
          background: #1d1e23;
          border-left: 1px solid #2a2b31;
        }
        .studio-pro-shell .resolve-surface .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #555861;
          border: 2px solid #1d1e23;
        }
        .studio-pro-shell .resolve-surface .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: #6a6d77;
        }
        .studio-pro-shell .resolve-surface button {
          border-color: #4b4d55;
          background: #32333a;
          color: #dde1e8;
        }
        .studio-pro-shell .resolve-surface button:hover {
          border-color: #676b73;
          background: #383a42;
          color: #ffffff;
        }
        .studio-pro-shell .resolve-surface .resolve-tree-flat {
          border: 0 !important;
          border-radius: 0 !important;
          background: transparent !important;
          color: inherit !important;
          box-shadow: none !important;
        }
        .studio-pro-shell .resolve-surface .resolve-tree-flat:hover,
        .studio-pro-shell .resolve-surface .resolve-tree-flat:active {
          border: 0 !important;
          background: transparent !important;
          color: inherit !important;
          box-shadow: none !important;
        }
        .studio-pro-shell .resolve-surface .resolve-tree-flat:focus-visible {
          outline: none !important;
        }
        .studio-pro-shell .resolve-surface .resolve-pool-plain {
          border: 0 !important;
          border-radius: 0 !important;
          background: transparent !important;
          box-shadow: none !important;
          outline: none !important;
        }
        .studio-pro-shell .resolve-surface .resolve-pool-plain:hover,
        .studio-pro-shell .resolve-surface .resolve-pool-plain:active,
        .studio-pro-shell .resolve-surface .resolve-pool-plain:focus-visible {
          border: 0 !important;
          background: transparent !important;
          box-shadow: none !important;
          outline: none !important;
        }
        .studio-pro-shell .resolve-surface .resolve-pool-card {
          border: 0 !important;
          border-radius: 0 !important;
          background: transparent !important;
          box-shadow: none !important;
          outline: none !important;
        }
        .studio-pro-shell .resolve-surface .resolve-pool-card:hover,
        .studio-pro-shell .resolve-surface .resolve-pool-card:active,
        .studio-pro-shell .resolve-surface .resolve-pool-card:focus-visible {
          border: 0 !important;
          box-shadow: none !important;
          outline: none !important;
        }
        .studio-pro-shell .resolve-surface .resolve-splitter-flat {
          border: 0 !important;
          border-radius: 0 !important;
          outline: none !important;
          box-shadow: none !important;
        }
        .studio-pro-shell .resolve-surface .resolve-splitter-flat:hover,
        .studio-pro-shell .resolve-surface .resolve-splitter-flat:active,
        .studio-pro-shell .resolve-surface .resolve-splitter-flat:focus-visible {
          border: 0 !important;
          outline: none !important;
          box-shadow: none !important;
        }
        .studio-pro-shell .resolve-surface input,
        .studio-pro-shell .resolve-surface select,
        .studio-pro-shell .resolve-surface textarea {
          background: #23242a;
          border-color: #4c4f57;
          color: #e1e4ea;
        }
        .studio-pro-shell .resolve-surface input::placeholder,
        .studio-pro-shell .resolve-surface textarea::placeholder {
          color: #8f949f;
        }
        .studio-pro-shell .resolve-toolbar {
          background: #23242a;
          border-bottom: 1px solid #3b3c43;
          box-shadow: none;
        }
        .studio-pro-shell .resolve-panel {
          background: #34353c;
          border: 1px solid #25262c;
          box-shadow: none;
        }
        .studio-pro-shell .resolve-app-tab {
          border: 1px solid #4f5158 !important;
          background: #34353b !important;
          color: #e5e8ee !important;
          border-radius: 4px !important;
          box-shadow: none !important;
        }
        .studio-pro-shell .resolve-app-tab.is-active {
          border-color: #686b73 !important;
          background: #3b3d44 !important;
        }
        .studio-pro-shell .footage-feature-nav {
          scrollbar-width: none;
        }
        .studio-pro-shell .footage-feature-nav::-webkit-scrollbar {
          display: none;
        }
        .studio-pro-shell .footage-feature-tab {
          position: relative;
          border: 0 !important;
          outline: 0 !important;
          background: transparent !important;
          box-shadow: none !important;
          border-radius: 9px !important;
          color: #8e98a7 !important;
          transition: transform 170ms ease, color 170ms ease, background-color 170ms ease, filter 170ms ease !important;
        }
        .studio-pro-shell .footage-feature-tab:hover {
          border: 0 !important;
          background: rgba(255,255,255,0.035) !important;
          color: var(--feature-accent, #ffffff) !important;
          transform: translateY(-2px) scale(1.08);
          filter: drop-shadow(0 7px 9px color-mix(in srgb, var(--feature-accent, #ffffff) 32%, transparent));
        }
        .studio-pro-shell .footage-feature-tab.is-active {
          border: 0 !important;
          background: color-mix(in srgb, var(--feature-accent, #ffffff) 9%, transparent) !important;
          color: var(--feature-accent, #ffffff) !important;
          transform: translateY(-1px) scale(1.04);
          filter: drop-shadow(0 6px 8px color-mix(in srgb, var(--feature-accent, #ffffff) 26%, transparent));
        }
        .studio-pro-shell .footage-feature-tab.is-active::after {
          content: "";
          position: absolute;
          left: 13px;
          right: 13px;
          bottom: 1px;
          height: 2px;
          border-radius: 999px;
          background: var(--feature-accent, #ffffff);
          opacity: 0.9;
        }
        .studio-pro-shell .resolve-tool-strip {
          background: #2f3036;
          border-bottom: 1px solid #1f2025;
        }
        .studio-pro-shell .resolve-subtool-strip {
          background: #2f3036;
          border-bottom: 1px solid #1e1f25;
        }
        .studio-pro-shell .resolve-footer-nav {
          background: #1b1c20;
          border-top: 1px solid #2a2b31;
        }
        .studio-pro-shell .resolve-footer-button {
          border: 0 !important;
          background: transparent !important;
          color: #979ba4 !important;
          box-shadow: none !important;
          border-radius: 0 !important;
        }
        .studio-pro-shell .resolve-footer-button:hover {
          color: #f0f2f6 !important;
          background: transparent !important;
        }
        .studio-pro-shell .resolve-footer-button.is-active {
          color: #f0f2f6 !important;
        }
        .studio-pro-shell .resolve-footer-button.is-active::after {
          content: "";
          position: absolute;
          left: 50%;
          bottom: -7px;
          width: 44px;
          height: 3px;
          transform: translateX(-50%);
          border-radius: 999px;
          background: #d98553;
        }
        .studio-pro-shell .resolve-chip {
          border: 1px solid #5d6068 !important;
          background: linear-gradient(180deg, #3d3e45 0%, #313239 100%) !important;
          color: #dde2ea !important;
          border-radius: 6px !important;
        }
        .studio-pro-shell .resolve-chip-active {
          border-color: #d16e40 !important;
          background: linear-gradient(180deg, #5a2517 0%, #431a11 100%) !important;
          color: #fff5ef !important;
          box-shadow: inset 0 0 0 1px rgba(255,255,255,0.05);
        }
        .studio-pro-shell .viewer-tool-button {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          appearance: none !important;
          -webkit-appearance: none !important;
          border: 0 !important;
          border-radius: 0 !important;
          background: transparent !important;
          color: #e3e6ec !important;
          padding: 0 !important;
          margin: 0 !important;
          box-shadow: none !important;
          outline: none !important;
          transition: color 140ms ease, filter 140ms ease;
        }
        .studio-pro-shell .viewer-tool-button:hover,
        .studio-pro-shell .viewer-tool-button.is-active {
          color: #fff3ec !important;
        }
        .studio-pro-shell .cutx-panel {
          background: linear-gradient(180deg, rgba(17, 27, 39, 0.96) 0%, rgba(10, 16, 25, 0.98) 100%);
          border: 1px solid rgba(30, 49, 71, 0.95);
          box-shadow:
            inset 0 1px 0 rgba(255,255,255,0.03),
            0 14px 34px rgba(0,0,0,0.24);
        }
        .studio-pro-shell .resolve-surface .cutx-panel {
          background: linear-gradient(180deg, rgba(54, 55, 63, 0.98) 0%, rgba(45, 46, 53, 0.98) 100%);
          border: 1px solid #222328;
          box-shadow: inset 0 1px 0 rgba(255,255,255,0.03);
        }
        .studio-pro-shell .cutx-toolbar {
          background:
            linear-gradient(180deg, rgba(19, 30, 43, 0.98) 0%, rgba(11, 19, 28, 0.98) 100%);
          border-bottom: 1px solid rgba(30, 49, 71, 0.95);
          box-shadow: inset 0 -1px 0 rgba(255,255,255,0.02);
        }
        .studio-pro-shell .cutx-chip {
          border: 1px solid rgba(44, 69, 98, 0.92) !important;
          background: linear-gradient(180deg, rgba(14, 24, 36, 0.96) 0%, rgba(11, 18, 28, 0.96) 100%) !important;
          color: var(--cutx-text) !important;
        }
        .studio-pro-shell .cutx-chip:hover {
          border-color: rgba(68, 99, 133, 0.95) !important;
          background: linear-gradient(180deg, rgba(18, 31, 47, 0.98) 0%, rgba(13, 22, 34, 0.98) 100%) !important;
        }
        .studio-pro-shell .cutx-chip-active {
          border-color: rgba(121, 214, 255, 0.55) !important;
          background: linear-gradient(180deg, rgba(19, 43, 59, 0.98) 0%, rgba(12, 27, 41, 0.98) 100%) !important;
          box-shadow: inset 0 0 0 1px rgba(121, 214, 255, 0.12), 0 0 0 1px rgba(121, 214, 255, 0.05);
        }
        .studio-pro-shell .cutx-primary {
          border-color: rgba(110, 89, 255, 0.66) !important;
          background: linear-gradient(180deg, rgba(73, 58, 156, 0.96) 0%, rgba(47, 37, 99, 0.98) 100%) !important;
          color: #ffffff !important;
        }
        .studio-pro-shell .cutx-primary:hover {
          border-color: rgba(141, 125, 255, 0.88) !important;
          background: linear-gradient(180deg, rgba(84, 68, 178, 0.98) 0%, rgba(56, 44, 118, 0.98) 100%) !important;
        }
        .studio-pro-shell .cutx-surface .timeline-flat-control {
          border: 0 !important;
          border-radius: 0 !important;
          background: var(--timeline-control-bg, transparent) !important;
          color: var(--timeline-control-color, inherit) !important;
          box-shadow: none !important;
        }
        .studio-pro-shell .cutx-surface .timeline-flat-control:hover {
          border: 0 !important;
          background: var(--timeline-control-hover-bg, var(--timeline-control-bg, transparent)) !important;
          color: var(--timeline-control-hover-color, var(--timeline-control-color, inherit)) !important;
          filter: brightness(1.18);
          box-shadow: none !important;
        }
        .studio-pro-shell .cutx-surface .timeline-tool-button {
          position: relative;
          overflow: visible;
          isolation: isolate;
          border: 0 !important;
          background: transparent !important;
        }
        .studio-pro-shell .cutx-surface .timeline-tool-button:hover {
          background: transparent !important;
          color: var(--timeline-tool-accent, #79d6ff) !important;
          filter: brightness(1.12) drop-shadow(0 0 8px rgba(121,214,255,0.18));
        }
        .studio-pro-shell .cutx-surface .timeline-tool-button.is-active {
          background: transparent !important;
          color: var(--timeline-tool-accent, #79d6ff) !important;
          filter: brightness(1.16) drop-shadow(0 0 10px rgba(121,214,255,0.24));
        }
        .studio-pro-shell .cutx-surface .timeline-track-toggle {
          min-width: 0 !important;
          letter-spacing: 0.02em;
          background: transparent !important;
        }
        .studio-pro-shell .cutx-surface .timeline-track-toggle:hover {
          background: transparent !important;
        }
        .studio-pro-shell .cutx-surface .timeline-track-header {
          border-bottom: 1px solid #3b3d44;
        }
        .studio-pro-shell .cutx-surface .timeline-track-id {
          background: transparent !important;
          border: 0 !important;
          box-shadow: none !important;
        }
        .studio-pro-shell .cutx-surface .timeline-monitor-strip {
          background: #25262b;
          padding: 2px;
        }
        .studio-pro-shell .cutx-surface .timeline-dim-button {
          border: 1px solid #585b64 !important;
          border-radius: 7px !important;
          box-shadow: inset 0 0 0 1px rgba(255,255,255,0.03) !important;
        }
        .studio-pro-shell .cutx-surface .timeline-db-meter {
          box-sizing: content-box;
        }
        .studio-pro-shell .cutx-surface .cutx-monitor-volume {
          appearance: none;
          -webkit-appearance: none;
          border: 0 !important;
          background: transparent !important;
        }
        .studio-pro-shell .cutx-surface .cutx-monitor-volume::-webkit-slider-runnable-track {
          height: 4px;
          border-radius: 999px;
          background: linear-gradient(90deg, #24c33e 0%, #24c33e var(--monitor-volume, 60%), #191a1f var(--monitor-volume, 60%), #191a1f 100%);
        }
        .studio-pro-shell .cutx-surface .cutx-monitor-volume::-webkit-slider-thumb {
          -webkit-appearance: none;
          width: 14px;
          height: 14px;
          margin-top: -5px;
          border-radius: 999px;
          border: 1px solid #767a83;
          background: #a7a9ad;
        }
        .studio-pro-shell .cutx-surface .timeline-zoom-arrow svg {
          stroke-width: 2.4;
        }
        .studio-pro-shell .viewer-tool-button {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          appearance: none !important;
          -webkit-appearance: none !important;
          border: 0 !important;
          border-radius: 0 !important;
          background: transparent !important;
          color: #d9dce2 !important;
          padding: 0 !important;
          margin: 0 !important;
          box-shadow: none !important;
          outline: none !important;
          transition: color 140ms ease, filter 140ms ease;
        }
        .studio-pro-shell .viewer-tool-button:hover,
        .studio-pro-shell .viewer-tool-button.is-active {
          color: var(--viewer-tool-accent, #63d7d0) !important;
          background: transparent !important;
          filter: brightness(1.12);
        }
        .studio-pro-shell .cutx-timeline-zoom {
          border: 0 !important;
          background: transparent !important;
        }
        .studio-pro-shell .studio-flat-button {
          border-color: transparent !important;
          background: transparent !important;
          box-shadow: none;
        }
        .studio-pro-shell .viewer-tool-button.resolve-flat-button {
          appearance: none !important;
          -webkit-appearance: none !important;
          border-color: transparent !important;
          background: transparent !important;
          box-shadow: none !important;
          color: #aeb3bc !important;
        }
        .studio-pro-shell .viewer-tool-button.resolve-flat-button:hover,
        .studio-pro-shell .viewer-tool-button.resolve-flat-button.is-active {
          border-color: transparent !important;
          background: transparent !important;
          color: #f1f3f7 !important;
          filter: none !important;
        }
        @keyframes cutx-viewer-pop-in {
          0% {
            opacity: 0;
            transform: translateY(10px) scale(0.96);
            filter: blur(4px);
          }
          100% {
            opacity: 1;
            transform: translateY(0) scale(1);
            filter: blur(0);
          }
        }
        @keyframes cutx-viewer-pop-out {
          0% {
            opacity: 1;
            transform: translateY(0) scale(1);
            filter: blur(0);
          }
          100% {
            opacity: 0;
            transform: translateY(6px) scale(0.98);
            filter: blur(2px);
          }
        }
        .studio-pro-shell .cutx-footage-skin {
          --cutx-text: #d7dbe2;
          background: #2e2f36 !important;
          color: #d7dbe2;
        }
        .studio-pro-shell .cutx-footage-skin .cutx-toolbar,
        .studio-pro-shell .cutx-footage-skin .cutx-viewer-tabs,
        .studio-pro-shell .cutx-footage-skin .cutx-source-tools {
          background: #2f3036 !important;
          border-color: #1f2025 !important;
          box-shadow: none !important;
        }
        .studio-pro-shell .cutx-footage-skin .cutx-render-queue {
          background: #292a30 !important;
          border-color: #3b3c43 !important;
        }
        .studio-pro-shell .cutx-footage-skin .cutx-panel,
        .studio-pro-shell .cutx-footage-skin .cutx-viewer-shell {
          background: #34353c !important;
          border-color: #25262c !important;
          box-shadow: none !important;
        }
        .studio-pro-shell .cutx-footage-skin .cutx-chip {
          border-color: #4f5158 !important;
          background: #34353b !important;
          color: #d7dbe2 !important;
          box-shadow: none !important;
        }
        .studio-pro-shell .cutx-footage-skin .cutx-chip:hover,
        .studio-pro-shell .cutx-footage-skin .cutx-chip-active {
          border-color: #686b73 !important;
          background: #3b3d44 !important;
          color: #f0f2f6 !important;
          box-shadow: none !important;
        }
        .studio-pro-shell .cutx-footage-skin input,
        .studio-pro-shell .cutx-footage-skin select,
        .studio-pro-shell .cutx-footage-skin textarea {
          background: #23242a !important;
          border-color: #4c4f57 !important;
          color: #e1e4ea !important;
        }
        .studio-pro-shell .cutx-footage-skin .timeline-track-header,
        .studio-pro-shell .cutx-footage-skin [data-timeline-canvas="true"],
        .studio-pro-shell .cutx-footage-skin .timeline-monitor-strip {
          background: #2b2c32 !important;
          border-color: #3b3d44 !important;
        }
        .studio-pro-shell .cutx-footage-skin .timeline-track-id {
          background: #25262b !important;
        }
        .studio-pro-shell .cutx-footage-skin .timeline-tool-button {
          background: #34363d !important;
          color: #aeb4bd !important;
        }
        .studio-pro-shell .cutx-footage-skin .timeline-tool-button:hover {
          background: #3d4048 !important;
          color: #f0f2f6 !important;
        }
        .studio-pro-shell .cutx-footage-skin .timeline-tool-button.is-active {
          background: #454850 !important;
          color: var(--timeline-tool-accent, #82f4da) !important;
        }
        .studio-pro-shell .cutx-footage-skin .timeline-context-menu {
          border-color: #4a4c54 !important;
          background: #2d2f36 !important;
          border-radius: 6px;
          box-shadow: 0 12px 32px rgba(0,0,0,0.45) !important;
        }
        .studio-pro-shell .cutx-footage-skin .timeline-context-item {
          border: 0 !important;
          border-radius: 0 !important;
          background: transparent !important;
          color: #d7dbe2 !important;
        }
        .studio-pro-shell .cutx-footage-skin .timeline-context-item:hover {
          background: #25312a !important;
          color: #a9efbf !important;
        }
        .studio-pro-shell .cutx-footage-skin .timeline-context-item.is-danger {
          color: #f0b7b7 !important;
        }
        .studio-pro-shell .cutx-footage-skin .custom-scrollbar::-webkit-scrollbar-track {
          background: #1d1e23;
          border-color: #2a2b31;
        }
        .studio-pro-shell .cutx-footage-skin .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #555861;
          border-color: #1d1e23;
        }
        .studio-pro-shell .cutx-timeline-skin {
          --cutx-text: #dbe3ef;
          background: #171a20 !important;
          color: #dbe3ef;
          border-top: 0 !important;
        }
        .studio-pro-shell .cutx-timeline-skin .cutx-panel,
        .studio-pro-shell .cutx-timeline-skin .cutx-panel > * {
          color: #dbe3ef;
        }
        .studio-pro-shell .cutx-timeline-skin .timeline-topbar {
          box-shadow: inset 0 -1px 0 rgba(255,255,255,0.03);
        }
        .studio-pro-shell .cutx-timeline-skin .timeline-flat-control {
          border: 0 !important;
          border-radius: 0 !important;
          background: transparent !important;
          color: var(--timeline-control-color, #dbe3ef) !important;
          box-shadow: none !important;
        }
        .studio-pro-shell .cutx-timeline-skin .timeline-flat-control:hover {
          background: transparent !important;
          color: var(--timeline-control-hover-color, var(--timeline-control-color, #eef4fb)) !important;
          filter: brightness(1.08);
        }
        .studio-pro-shell .cutx-timeline-skin .timeline-tool-button {
          position: relative;
          overflow: visible;
          isolation: isolate;
          background: transparent !important;
          border: 0 !important;
          color: #d2d9e3 !important;
        }
        .studio-pro-shell .cutx-timeline-skin .timeline-tool-button:hover {
          background: transparent !important;
          color: var(--timeline-tool-accent, #79d6ff) !important;
          filter: brightness(1.12) drop-shadow(0 0 8px rgba(121,214,255,0.18));
        }
        .studio-pro-shell .cutx-timeline-skin .timeline-tool-button.is-active {
          background: transparent !important;
          color: var(--timeline-tool-accent, #4f97ff) !important;
          box-shadow: none !important;
          filter: brightness(1.16) drop-shadow(0 0 10px rgba(79,151,255,0.24));
        }
        .studio-pro-shell .cutx-timeline-skin .timeline-tab {
          position: relative;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          min-height: 30px;
          padding: 0 13px;
          border: 0 !important;
          border-radius: 0 !important;
          background: transparent !important;
          color: #aab6c6 !important;
          box-shadow: none !important;
          transition: transform 170ms ease, color 170ms ease, border-color 170ms ease, background-color 170ms ease, box-shadow 170ms ease;
        }
        .studio-pro-shell .cutx-timeline-skin .timeline-tab:hover {
          transform: translateY(-1px);
          border-color: transparent !important;
          background: transparent !important;
          color: #ecf4ff !important;
        }
        .studio-pro-shell .cutx-timeline-skin .timeline-tab.is-active {
          border-color: transparent !important;
          background: transparent !important;
          color: #f4f9ff !important;
          box-shadow: none !important;
        }
        .studio-pro-shell .cutx-timeline-skin .timeline-tab.is-active::after {
          content: "";
          position: absolute;
          left: 12px;
          right: 12px;
          bottom: -1px;
          height: 2px;
          border-radius: 999px;
          background: linear-gradient(90deg, rgba(121,214,255,0.0), rgba(121,214,255,0.95), rgba(121,214,255,0.0));
        }
        .studio-pro-shell .cutx-timeline-skin .timeline-tab-add {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 28px;
          height: 28px;
          border: 0 !important;
          background: transparent !important;
          color: #9cacbf;
          transition: transform 160ms ease, color 160ms ease, filter 160ms ease;
        }
        .studio-pro-shell .cutx-timeline-skin .timeline-tab-add:hover {
          transform: translateY(-1px);
          color: #f2b85b;
          filter: drop-shadow(0 0 8px rgba(242,184,91,0.28));
        }
        .studio-pro-shell .cutx-timeline-skin .timeline-zoom-strip {
          background: transparent !important;
          border: 0 !important;
          box-shadow: none !important;
        }
        .studio-pro-shell .cutx-timeline-skin .timeline-divider-handle {
          position: absolute;
          left: 0;
          right: 0;
          z-index: 24;
          height: 10px;
          transform: translateY(-50%);
          cursor: row-resize;
          background: transparent;
          color: #e6cf72;
        }
        .studio-pro-shell .cutx-timeline-skin .timeline-divider-handle::before {
          content: "";
          position: absolute;
          left: calc(50% - 34px);
          width: 68px;
          top: 50%;
          height: 1px;
          transform: translateY(-50%);
          opacity: 0;
          background: linear-gradient(90deg, rgba(230, 207, 114, 0.0), rgba(230, 207, 114, 0.9), rgba(230, 207, 114, 0.0));
          box-shadow: 0 0 8px rgba(230, 207, 114, 0.14);
        }
        .studio-pro-shell .cutx-timeline-skin .timeline-divider-handle:hover::before,
        .studio-pro-shell .cutx-timeline-skin .timeline-divider-handle.is-dragging::before {
          opacity: 1;
          background: linear-gradient(90deg, rgba(241, 219, 128, 0.0), rgba(241, 219, 128, 1), rgba(241, 219, 128, 0.0));
          box-shadow: 0 0 10px rgba(241, 219, 128, 0.24);
        }
        .studio-pro-shell .cutx-timeline-skin .timeline-track-edge-handle {
          position: absolute;
          left: 0;
          right: 0;
          z-index: 24;
          height: 12px;
          transform: translateY(-50%);
          cursor: row-resize;
          background: transparent;
        }
        .studio-pro-shell .cutx-timeline-skin .timeline-track-edge-handle::before {
          content: "";
          position: absolute;
          left: calc(50% - 34px);
          width: 68px;
          top: 50%;
          height: 1px;
          transform: translateY(-50%);
          opacity: 0;
          background: rgba(241, 219, 128, 0.86);
          box-shadow: 0 0 8px rgba(241,219,128,0.12);
        }
        .studio-pro-shell .cutx-timeline-skin .timeline-track-edge-handle:hover::before,
        .studio-pro-shell .cutx-timeline-skin .timeline-track-edge-handle.is-dragging::before {
          opacity: 1;
          background: linear-gradient(90deg, rgba(241, 219, 128, 0.0), rgba(241, 219, 128, 0.94), rgba(241, 219, 128, 0.0));
          box-shadow: 0 0 10px rgba(241, 219, 128, 0.22);
        }
        .studio-pro-shell .cutx-timeline-skin .timeline-zoom-range::-webkit-slider-runnable-track {
          height: 2px;
          border-radius: 999px;
          background: linear-gradient(90deg, rgba(255,255,255,0.08), rgba(142,168,201,0.52), rgba(255,255,255,0.08));
        }
        .studio-pro-shell .cutx-timeline-skin .timeline-zoom-range::-webkit-slider-thumb {
          -webkit-appearance: none;
          appearance: none;
          width: 10px;
          height: 10px;
          margin-top: -4px;
          border: 0;
          border-radius: 999px;
          clip-path: none;
          background: linear-gradient(180deg, #f7d584 0%, #c6943f 100%);
          box-shadow: 0 0 0 1px rgba(0,0,0,0.24), 0 0 8px rgba(242,184,91,0.20);
        }
        .studio-pro-shell .cutx-timeline-skin .timeline-zoom-range::-moz-range-track {
          height: 2px;
          border: 0;
          border-radius: 999px;
          background: linear-gradient(90deg, rgba(255,255,255,0.08), rgba(142,168,201,0.52), rgba(255,255,255,0.08));
        }
        .studio-pro-shell .cutx-timeline-skin .timeline-zoom-range::-moz-range-thumb {
          width: 10px;
          height: 10px;
          border: 0;
          border-radius: 999px;
          clip-path: none;
          background: linear-gradient(180deg, #f7d584 0%, #c6943f 100%);
          box-shadow: 0 0 0 1px rgba(0,0,0,0.24), 0 0 8px rgba(242,184,91,0.20);
        }
        .studio-pro-shell .cutx-timeline-skin .timeline-track-header,
        .studio-pro-shell .cutx-timeline-skin [data-timeline-canvas="true"] {
          background: #171a20 !important;
          border-color: transparent !important;
        }
        .studio-pro-shell .cutx-timeline-skin .timeline-track-toggle {
          background: transparent !important;
          border: 0 !important;
          box-shadow: none !important;
        }
        .studio-pro-shell .cutx-timeline-skin .timeline-track-header {
          border-right: 1px solid #232a35;
        }
        .studio-pro-shell .cutx-timeline-skin .timeline-track-id {
          border: 1px solid rgba(242,184,91,0.44) !important;
          border-radius: 7px !important;
          background: linear-gradient(180deg, rgba(61,66,78,0.92) 0%, rgba(28,32,40,0.96) 100%) !important;
          box-shadow: inset 0 1px 0 rgba(255,255,255,0.08), 0 0 0 1px rgba(0,0,0,0.22) !important;
        }
        .studio-pro-shell .cutx-timeline-skin .timeline-track-toggle {
          min-width: 0 !important;
          letter-spacing: 0.02em;
          background: transparent !important;
        }
        .studio-pro-shell .cutx-timeline-skin .timeline-track-toggle:hover {
          background: transparent !important;
          color: var(--timeline-control-hover-color, var(--timeline-control-color, #f2b85b)) !important;
          filter: brightness(1.16) drop-shadow(0 0 6px rgba(242,184,91,0.2));
        }
        .studio-pro-shell .cutx-timeline-skin .timeline-dim-button {
          border: 1px solid #232a35 !important;
          border-radius: 8px !important;
          box-shadow: none !important;
        }
        .studio-pro-shell .cutx-timeline-skin .cutx-timeline-zoom {
          border: 0 !important;
          background: transparent !important;
        }
        .studio-pro-shell .cutx-timeline-skin .cutx-timeline-zoom::-webkit-slider-runnable-track {
          height: 4px;
          border-radius: 999px;
          background: linear-gradient(90deg, #5d97ff 0%, #5d97ff var(--monitor-volume, 60%), #1b2330 var(--monitor-volume, 60%), #1b2330 100%);
        }
        .studio-pro-shell .cutx-timeline-skin .cutx-timeline-zoom::-webkit-slider-thumb {
          -webkit-appearance: none;
          width: 14px;
          height: 14px;
          margin-top: -5px;
          border-radius: 999px;
          border: 1px solid #86afff;
          background: #b9c9de;
        }
        .studio-pro-shell .cutx-timeline-skin .timeline-context-menu {
          border-color: #2a3440 !important;
          background: #11151b !important;
          border-radius: 10px;
          box-shadow: 0 16px 44px rgba(0,0,0,0.52) !important;
        }
        .studio-pro-shell .cutx-timeline-skin .timeline-context-item {
          border: 0 !important;
          border-radius: 0 !important;
          background: transparent !important;
          color: #dbe3ef !important;
        }
        .studio-pro-shell .cutx-timeline-skin .timeline-context-item:hover {
          background: #182430 !important;
          color: #ffffff !important;
        }
        .studio-pro-shell .cutx-timeline-skin .timeline-context-item.is-danger {
          color: #f0b7b7 !important;
        }
        .studio-pro-shell .cutx-timeline-skin .timeline-db-meter {
          color: #dbe3ef;
          width: 92px !important;
          border-left-color: rgba(242,184,91,0.28) !important;
          background: linear-gradient(180deg,#191d24 0%,#0f1218 100%) !important;
          box-shadow: -18px 0 28px rgba(0,0,0,0.42) !important;
        }
        .studio-pro-shell .cutx-timeline-skin .custom-scrollbar::-webkit-scrollbar-track {
          background: #101216;
          border-color: #22262f;
        }
        .studio-pro-shell .cutx-timeline-skin .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #4a5160;
          border-color: #101216;
        }
      `}</style>
      {/* Main Workspace Area */}
      <div className="flex-1 flex flex-col overflow-hidden min-h-0">
        <WorkspaceErrorBoundary workspaceKey={activeWorkspace}>
        {activeWorkspace === 'CONTROL PANEL' ? (
          <ControlPanelWorkspace />
        ) : activeWorkspace === 'FOOTAGE' ? (
          <div
            ref={workspaceRef}
            className="resolve-surface flex-1 min-h-0 flex overflow-hidden bg-[#0f1013]"
          >
            <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
              <div className="resolve-tool-strip h-10 shrink-0 relative flex items-center justify-between px-2 text-[10px] text-[#d7dbe2]">
                <div className="min-w-0" />
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div className="flex items-center gap-3 text-[11px]">
                    <span className="font-semibold text-[#f0f2f6]">{cutx.project?.name || 'Untitled Project 19'}</span>
                    <span className="text-[#df4d35]">Edited</span>
                  </div>
                </div>
                <div />
              </div>
              <div
                className="flex-1 min-h-0 grid overflow-hidden border border-[#23242a] border-t-0"
                style={{
                  gridTemplateColumns: `${footageStorageWidth}px 6px minmax(0, 1fr)`,
                  gridTemplateRows: `${layout.topSplit}fr 6px ${100 - layout.topSplit}fr`,
                }}
              >
                <div className="contents">
                  <div
                    className="min-h-0 h-full shrink-0 overflow-hidden flex border-r border-[#27282d]"
                    style={{
                      gridColumn: '1',
                      gridRow: '3',
                      width: isMediaCollapsed ? 48 : '100%',
                    }}
                  >
                    <div
                      className="min-h-0 shrink-0 flex flex-col bg-[#33343a] border-r border-[#23242a]"
                      style={{ width: `${Math.max(190, Math.min(232, footageStorageWidth * 0.44))}px` }}
                    >
                      <div className="h-6 shrink-0 flex items-center px-2 text-[11px] text-[#9ea3ac] border-b border-[#2a2b31]">
                        <span className="truncate">{cutxCurrentStoragePath || '/Users/umstevansathish/Movies'}</span>
                      </div>
                      <div className="min-h-0 flex-1 overflow-y-auto custom-scrollbar px-1 py-1">
                        {(Array.isArray(cutxStorageRoots) ? cutxStorageRoots : []).map((root) => {
                          const currentStorageKey = normalizeStorageKey(cutxCurrentStoragePath) || (cutxCurrentStoragePath === '/' ? '/' : '');
                          const rootStorageKey = normalizeStorageKey(root.path) || (root.path === '/' ? '/' : '');
                          const rootActive = currentStorageKey
                            ? (rootStorageKey === '/'
                              ? currentStorageKey.startsWith('/')
                              : currentStorageKey === rootStorageKey || currentStorageKey.startsWith(`${rootStorageKey}/`))
                            : false;
                          const rootExpanded = cutxExpandedStorageRoots.includes(rootStorageKey);
                          return (
                            <div key={root.path || root.id}>
                              <div className={`w-full h-7 pr-2 text-left flex items-center gap-[2px] leading-none ${rootActive ? 'bg-[#27282d] text-[#f4f6fb]' : 'text-[#c6cad1] hover:bg-[#2a2b31] hover:text-[#ffffff]'}`} style={{ fontSize: '12px' }}>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const nextExpanded = !rootExpanded;
                                    setCutxExpandedStorageRoots((current) => (
                                      nextExpanded
                                        ? [...new Set([...current.filter((item) => item !== rootStorageKey), rootStorageKey])]
                                        : current.filter((item) => item !== rootStorageKey)
                                    ));
                                    if (nextExpanded && root.path) {
                                      await ensureFootageTreePathLoaded(root.path);
                                    }
                                  }}
                                  className="resolve-tree-flat h-7 w-5 inline-flex items-center justify-center px-0 text-[#aeb3bc]"
                                >
                                  <ChevronRight size={9} className={rootExpanded ? 'rotate-90' : ''} />
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    if (!root.path) return;
                                    setCutxHasExplicitStorageSelection(true);
                                    setCutxSelectedStoragePaths([]);
                                    await openCutXStoragePath(root.path, { forceHistory: true });
                                  }}
                                  className="resolve-tree-flat flex min-w-0 flex-1 items-center gap-[2px] px-0 text-left font-light tracking-[-0.02em]"
                                  style={{ fontSize: '12px', lineHeight: '1' }}
                                >
                                  <HardDrive size={10} className="text-[#b9bec7]" />
                                  <span className="truncate flex-1">{root.label || root.name || storageLabelFromPath(root.path)}</span>
                                </button>
                              </div>
                              {rootExpanded ? renderFootageStorageTreeNodes(root.path, 1) : null}
                            </div>
                          );
                        })}
                        {cutxStorageLoading && <div className="px-3 py-2 text-[10px] text-[#9aa0aa]">Loading storage...</div>}
                        {!cutxStorageLoading && !cutxStorageRoots.length && (
                          <div className="px-3 py-3 text-[10px] text-[#9aa0aa]">No storage roots detected yet.</div>
                        )}
                      </div>
                    </div>
                    <div className="min-w-0 flex-1 min-h-0 flex flex-col bg-[#383940]">
                      <div
                        ref={footageStorageGridRef}
                        className="relative flex-1 min-h-0 overflow-y-auto custom-scrollbar px-8 py-5"
                        onDragOver={(event) => {
                          if (!cutxHasExplicitStorageSelection) return;
                          event.preventDefault();
                        }}
                        onPointerDown={beginFootageStorageMarqueeSelect}
                      >
                        {cutxStorageSelectionRect ? (
                          <div
                            className="pointer-events-none absolute z-20 rounded-[6px] border border-[#86a3ff]/70 bg-[#86a3ff]/12 shadow-[0_0_0_1px_rgba(134,163,255,0.16)]"
                            style={{
                              left: `${cutxStorageSelectionRect.left}px`,
                              top: `${cutxStorageSelectionRect.top}px`,
                              width: `${Math.max(0, cutxStorageSelectionRect.right - cutxStorageSelectionRect.left)}px`,
                              height: `${Math.max(0, cutxStorageSelectionRect.bottom - cutxStorageSelectionRect.top)}px`,
                            }}
                          />
                        ) : null}
                        {cutxHasExplicitStorageSelection && footageBrowserEntries.slice(0, 56).length ? (
                          <div className="grid gap-x-7 gap-y-7" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(118px, 1fr))' }}>
                            {footageBrowserEntries.slice(0, 56).map((entry) => {
                              const selected = cutxSelectedStoragePaths.includes(String(entry.path || ''))
                                || (!cutxSelectedStoragePaths.length && String(selectedMedia?.path || '') === String(entry.path || ''));
                              const entryLabel = entry.label || entry.name || storageLabelFromPath(entry.path);
                              const thumbPath = !entry?.isDirectory ? (getThumbnailPath(entry.path, entry) || '') : '';
                              return (
                                <button
                                  key={entry.id || entry.path}
                                  type="button"
                                  data-cutx-storage-item="entry"
                                  data-cutx-storage-asset-id={String(entry.path || '')}
                                  className={`resolve-pool-plain group relative flex min-h-[126px] origin-center flex-col items-center justify-start rounded-[2px] px-1.5 pt-2.5 text-center will-change-transform transition-[transform,background-color,box-shadow,color] duration-150 ease-out ${
                                    selected
                                      ? 'z-10 scale-[1.03] -translate-y-[1px] text-[#9ef0b4]'
                                      : 'z-0 text-[#d4d7dd] hover:z-10 hover:scale-[1.02] hover:-translate-y-[1px] hover:text-[#ffffff]'
                                  }`}
                                  draggable
                                  onClick={(event) => handleFootageStorageEntrySelect(entry, event)}
                                  onDoubleClick={() => {
                                    if (entry?.isDirectory) handleFootageStorageEntrySelect(entry);
                                  }}
                                  onDragStart={(event) => {
                                    const selectedEntries = footageSelectedStorageEntries.length && selected
                                      ? footageSelectedStorageEntries
                                      : [entry];
                                    const previewItems = selectedEntries.slice(0, 3).map((item) => ({
                                      name: item.name || item.label || storageLabelFromPath(item.path),
                                      path: item.path,
                                      kind: item.kind || inferBrowserMediaKind(item.name, item.path),
                                      isDirectory: Boolean(item.isDirectory),
                                      thumbPath: !item.isDirectory ? (getThumbnailPath(item.path, item) || '') : '',
                                    }));
                                    const uploadFiles = selectedEntries
                                      .filter((item) => item?.path && !item.isDirectory)
                                      .map((item) => ({
                                        path: item.path,
                                        name: item.name || item.label || storageLabelFromPath(item.path),
                                        extension: item.extension,
                                        kind: item.kind || inferBrowserMediaKind(item.name, item.path),
                                      }));
                                    setCutxDragPreview({
                                      kind: entry?.isDirectory ? 'folder' : 'media',
                                      count: selectedEntries.length,
                                      title: selectedEntries.length > 1 ? `${selectedEntries.length} items` : (selectedEntries[0]?.name || selectedEntries[0]?.label || 'Item'),
                                      x: event.clientX,
                                      y: event.clientY,
                                      items: previewItems,
                                    });
                                    event.dataTransfer.effectAllowed = 'copy';
                                    event.dataTransfer.setData('application/x-cutx-storage-entries', JSON.stringify({ entries: selectedEntries }));
                                    event.dataTransfer.setData('application/x-cinenox-local-media-files', JSON.stringify({ files: uploadFiles }));
                                    event.dataTransfer.setData('text/plain', selectedEntries.map((item) => item.name || item.label || storageLabelFromPath(item.path)).join(', '));
                                    setTransparentNativeDragImage(event.dataTransfer);
                                  }}
                                  onDrag={(event) => {
                                    if (typeof event.clientX !== 'number' || typeof event.clientY !== 'number') return;
                                    setCutxDragPreview((current) => (current ? {
                                      ...current,
                                      x: event.clientX,
                                      y: event.clientY,
                                    } : current));
                                  }}
                                  onDragEnd={clearDragPreview}
                                >
                                  <div className={`mb-3 origin-center transition-[transform,background-color,box-shadow] duration-150 ease-out ${
                                    selected ? 'scale-[1.03]' : 'group-hover:scale-[1.02]'
                                  }`}>
                                    {entry?.isDirectory ? (
                                      <div className={`pointer-events-none flex w-[96px] flex-col items-start rounded-[6px] transition-colors duration-150 ${
                                        selected ? 'bg-[#25312a] shadow-[0_8px_18px_rgba(0,0,0,0.18)] ring-1 ring-[#79e29a]/55' : 'group-hover:bg-[#30323a] group-hover:shadow-[0_8px_18px_rgba(0,0,0,0.14)] group-hover:ring-1 group-hover:ring-[#666d78]/25'
                                      }`}>
                                        <div className="ml-2 h-[10px] w-[34px] rounded-t-[4px] bg-gradient-to-b from-[#a9aaad] to-[#8f9094]" />
                                        <div className="relative -mt-[1px] h-[53px] w-full rounded-[6px] bg-gradient-to-b from-[#a5a6aa] via-[#94959a] to-[#73747a]" />
                                      </div>
                                    ) : (
                                      <div className={`flex h-[62px] w-[96px] items-center justify-center overflow-hidden rounded-[6px] transition-colors duration-150 ${
                                        selected ? 'bg-[#25312a] shadow-[0_8px_18px_rgba(0,0,0,0.18)] ring-1 ring-[#79e29a]/55' : 'bg-[#2c2d33] group-hover:bg-[#30323a] group-hover:shadow-[0_8px_18px_rgba(0,0,0,0.14)] group-hover:ring-1 group-hover:ring-[#666d78]/25'
                                      }`}>
                                        {thumbPath ? (
                                          <img src={window.cinenoxDesktop?.getMediaUrl?.(thumbPath) || thumbPath} alt="" className="h-full w-full object-cover" loading="lazy" decoding="async" />
                                        ) : (
                                          <BrowserEntryIcon entry={entry} size={22} className="text-[#d8dce4]" />
                                        )}
                                      </div>
                                    )}
                                  </div>
                                  <div className="w-full px-1 text-[11px] leading-[1.2] text-[#d9dde4]">
                                    <div className="line-clamp-2 break-words">{entryLabel}</div>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        ) : cutxHasExplicitStorageSelection ? (
                          <div className="flex h-full items-center justify-center text-[11px] text-[#a1a6af]">
                            This folder is empty.
                          </div>
                        ) : (
                          <div className="flex h-full items-center justify-center text-[11px] text-[#a1a6af]">
                            Select a folder in the left tree to open its list.
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="Resize media panel"
                    onPointerDown={beginResize('footageMedia')}
                    className="resolve-splitter-flat relative w-[6px] shrink-0 cursor-col-resize bg-[#2e2f35] hover:bg-[#383941]"
                    style={{ gridColumn: '2', gridRow: '3' }}
                  />
                  <div
                    className="min-w-0 min-h-0 flex overflow-hidden bg-[#25262b]"
                    style={{ gridColumn: '1 / 4', gridRow: '1' }}
                  >
                    <div className="min-w-0 h-full min-h-0 flex-1 flex flex-col bg-[#2f3036]">
                      <div className="h-[46px] shrink-0 border-b border-[#4a4c54] bg-[#2f3036] flex items-center justify-between px-2 text-[10px] text-[#d5d9e0]">
                        <div className="footage-feature-nav flex h-full min-w-0 items-end gap-1 overflow-x-auto px-1 pb-1 pr-3">
                          <button
                            type="button"
                            onClick={() => setFootageViewerPanel('preview')}
                            aria-pressed={footageViewerPanel === 'preview'}
                            className={`footage-feature-tab group flex h-[39px] w-[62px] shrink-0 origin-bottom flex-col items-center justify-center gap-0.5 ${footageViewerPanel === 'preview' ? 'is-active' : ''}`}
                            style={{ '--feature-accent': '#82f4da' }}
                            title="Footage preview"
                          >
                            <Film size={17} className="transition-transform duration-200 group-hover:scale-110" />
                            <span className="text-[8px] font-medium tracking-[0.04em]">Footage</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setFootageViewerPanel('browser')}
                            aria-pressed={footageViewerPanel === 'browser'}
                            className={`footage-feature-tab group flex h-[39px] w-[72px] shrink-0 origin-bottom flex-col items-center justify-center gap-0.5 ${footageViewerPanel === 'browser' ? 'is-active' : ''}`}
                            style={{ '--feature-accent': '#c9b7ff' }}
                            title="Open RealDepth AI"
                          >
                            <img src={dowanAiLogo} alt="" className="h-[19px] w-[19px] rounded-[6px] object-cover transition-transform duration-200 group-hover:scale-110" />
                            <span className="text-[8px] font-medium tracking-[0.02em]">RealDepth AI</span>
                          </button>
                        </div>
                        <div className="flex items-center gap-2 text-[#a2a7b0]">
                          <button
                            type="button"
                            onClick={() => {
                              setFootageViewerPanel('preview');
                              window.setTimeout(() => {
                                setRebootToken((value) => value + 1);
                                setFootageViewerPanel('browser');
                              }, 40);
                            }}
                            className="inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[9px] font-medium text-[#9ba2ad] transition-colors hover:bg-white/[0.04] hover:text-[#dce5e2]"
                            style={{ border: 0, boxShadow: 'none' }}
                            title="Reboot RealDepth AI"
                          >
                            <RefreshCw size={12} />
                            <span>Reboot</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setFootageCloudOpen((current) => !current)}
                            className={`group inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[9px] font-medium transition-colors ${footageCloudOpen ? 'bg-[#293a35] text-[#8ee6c4]' : 'bg-transparent text-[#9ba2ad] hover:bg-white/[0.04] hover:text-[#dce5e2]'}`}
                            style={{ border: 0, boxShadow: 'none' }}
                            title={footageCloudOpen ? 'Close Cloud Access' : 'Open Cloud Access'}
                            aria-expanded={footageCloudOpen}
                          >
                            <Cloud size={12} />
                            <span>Cloud Access</span>
                            {footageCloudOpen ? <ChevronRight size={11} /> : <ChevronLeft size={11} className="transition-transform group-hover:-translate-x-0.5" />}
                          </button>
                        </div>
                      </div>
                      <div className="flex-1 min-h-0">
                        {footageViewerPanel === 'browser' ? (
                          <div className="h-full min-h-0 bg-[#1f2025]">
                            <div className="h-full min-h-0 overflow-hidden">
                            <RealDepthAssistantPanel
                              projectContext={dowanProjectContext}
                              onOpenWebSearch={openWebSearch}
                              onSaveAnswer={handleRealDepthAnswerDownload}
                              onDownloadMedia={(media) => {
                                if (media?.type === 'video' && media?.url) {
                                  openDowanVideoQualityPicker(media, '');
                                  return Promise.resolve([]);
                                }
                                return handleDowanMediaImport(media, '', media?.type === 'video' ? 'best' : '');
                              }}
                            />
                            </div>
                          </div>
                        ) : (
                              <PreviewPanel
                                key={rebootToken}
                                isPlaying={isPlaying}
                                onTogglePlay={() => setIsPlaying((value) => !value)}
                                onPlayStateChange={(nextPlaying) => setIsPlaying(nextPlaying)}
                                selectedMedia={footagePreviewMedia}
                                previewTime={footagePreviewHoverTime}
                                posterThumbnailPath={getThumbnailPath(footagePreviewMedia?.path, footagePreviewMedia)}
                                viewerRole="source"
                                onRequestThumbnail={requestMediaThumbnail}
                                chromeVariant="resolveFootage"
                              />
                        )}
                      </div>
                    </div>
                    {footageCloudOpen ? (
                      <>
                        <button
                          type="button"
                          aria-label="Resize cloud panel"
                          onPointerDown={beginResize('footageCloud')}
                          className="resolve-splitter-flat relative w-[5px] shrink-0 cursor-col-resize bg-[#24262b] hover:bg-[#383941]"
                        />
                        <CloudAccessPanel
                          width={footageCloudWidth}
                          onClose={() => setFootageCloudOpen(false)}
                          onImportCloudEntry={(connectionId, entry, options) => handleCloudEntryImport(connectionId, entry, cutxSelectedPoolBin, options)}
                        />
                      </>
                    ) : null}
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Resize footage lower panel"
                  onPointerDown={beginResize('timeline')}
                  className="resolve-splitter-flat h-[5px] w-full cursor-row-resize bg-[#2e2f35] hover:bg-[#383941]"
                  style={{ gridColumn: '1 / 4', gridRow: '2' }}
                />
                <div
                  className="min-h-0 flex bg-[#32333a]"
                  style={{ gridColumn: '3', gridRow: '3' }}
                >
                  <div
                    className="shrink-0 flex flex-col bg-[#2f3037]"
                    style={{ width: `${Math.max(190, Math.min(232, footageStorageWidth * 0.44))}px` }}
                    onContextMenu={(event) => openFootagePoolContextMenu(event, 'master')}
                  >
                    <div className="h-8 px-2 flex items-center justify-between text-[10px] font-semibold text-[#e7e8ec]">
                      <span>Footages</span>
                      <div className="flex items-center gap-1">
                        <span className="rounded-full border border-[#f2b85b]/45 bg-[#3a2f20] px-2 py-0.5 text-[9px] font-semibold tracking-[0.08em] text-[#ffd78a]">
                          {cutxProjectFootageCount}
                        </span>
                        {cutxSelectedPoolBin !== 'master' ? (
                          <button
                            type="button"
                            className="h-6 w-6 inline-flex items-center justify-center text-[#bcc1ca] hover:text-[#9ef0b4]"
                            title="Rename Bin"
                            onClick={() => beginRenameFootageBin(cutxSelectedPoolBin)}
                          >
                            <Edit3 size={11} />
                          </button>
                        ) : null}
                        <button
                          type="button"
                          className="h-6 w-6 inline-flex items-center justify-center text-[#bcc1ca] hover:text-white"
                          title="New Bin"
                          onClick={() => promptCreateFootageBin(cutxSelectedPoolBin)}
                        >
                          <Plus size={12} />
                        </button>
                      </div>
                    </div>
                    <div className="min-h-0 flex-1 overflow-y-auto custom-scrollbar py-1">
                        {cutxPrimaryMediaPoolBins.map((bin) => (
                          <div
                            key={bin.id}
                            role="button"
                            tabIndex={0}
                            data-cutx-pool-item="bin"
                            onClick={() => setCutxSelectedPoolBin(bin.id)}
                            onKeyDown={(event) => {
                              if (event.key === 'Enter' || event.key === ' ') {
                                event.preventDefault();
                                setCutxSelectedPoolBin(bin.id);
                              }
                            }}
                            onContextMenu={(event) => openFootagePoolContextMenu(event, bin.id)}
                            onDragOver={(event) => event.preventDefault()}
                            onDrop={(event) => handleFootagePoolDrop(event, bin.id)}
                            className={`resolve-pool-plain group relative w-full h-7 pr-3 text-left text-[10px] flex cursor-default items-center justify-between transition-[transform,background-color,box-shadow,color] duration-150 ${
                              cutxSelectedPoolBin === bin.id
                                ? 'bg-[#342d22] text-[#fff7e8] ring-1 ring-[#f2b85b]/60 shadow-[inset_0_0_0_1px_rgba(242,184,91,0.16)] after:content-[""] after:absolute after:left-0 after:top-0 after:h-full after:w-[2px] after:bg-[#f2b85b]'
                                : 'text-[#c6cad1] hover:bg-[#2a2b31] hover:text-[#ffffff]'
                            }`}
                            style={{ paddingLeft: `${12 + (Number(bin.depth) || 0) * 16}px` }}
                          >
                          {cutxEditingPoolBinId === bin.id ? (
                            <input
                              className="min-w-0 flex-1 rounded-[3px] border border-[#f2b85b]/65 bg-[#2a241c] px-1 py-0.5 text-[10px] font-medium text-[#fff7e8] outline-none"
                              value={cutxEditingPoolBinName}
                              autoFocus
                              onChange={(event) => setCutxEditingPoolBinName(event.target.value)}
                              onClick={(event) => event.stopPropagation()}
                              onPointerDown={(event) => event.stopPropagation()}
                              onBlur={commitRenameFootageBin}
                              onKeyDown={(event) => {
                                if (event.key === 'Enter') commitRenameFootageBin();
                                if (event.key === 'Escape') cancelRenameFootageBin();
                              }}
                            />
                          ) : (
                            <span className="min-w-0 flex-1 truncate font-medium">{bin.label}</span>
                          )}
                          {!bin.system ? (
                            <button
                              type="button"
                              className="ml-1 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-[4px] text-[#9aa0aa] transition-colors hover:bg-[#394047] hover:text-[#fff7e8] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#f2b85b]/55"
                              title="Rename Bin"
                              onClick={(event) => {
                                event.stopPropagation();
                                beginRenameFootageBin(bin.id);
                              }}
                            >
                              <Edit3 size={9} />
                            </button>
                          ) : null}
                          <span className="text-[#8d929c]">{bin.count}</span>
                          </div>
                      ))}
                    </div>
                    <div className="bg-[#2b2c31] py-1">
                      <div className="px-3 py-0.5 text-[11px] font-semibold text-[#d4d9e2]">Downloads</div>
                      <div className="mt-0.5 py-0.5 text-[7px] text-[#aeb4bf]">
                        {cutxDownloadMediaPoolBins.map((bin) => (
                          <button
                            key={bin.id}
                            type="button"
                            onClick={() => setCutxSelectedPoolBin(bin.id)}
                            onContextMenu={(event) => openFootagePoolContextMenu(event, bin.id)}
                            onDragOver={(event) => event.preventDefault()}
                            onDrop={(event) => handleFootagePoolDrop(event, bin.id)}
                            className={`resolve-pool-plain group relative flex w-full items-center justify-between pr-2 text-left font-medium transition-colors ${
                              bin.id === CLOUD_BIN_ID
                                ? 'h-6'
                                : bin.id === RBROWSER_BIN_ID || bin.id === GOOGLE_DRIVE_BIN_ID || bin.id === RBROWSER_DOWNLOADS_BIN_ID
                                  ? 'h-[22px]'
                                  : 'h-[21px]'
                            } ${
                              cutxSelectedPoolBin === bin.id
                                ? 'bg-[#342d22] text-[#fff7e8] after:absolute after:left-0 after:top-0 after:h-full after:w-[2px] after:bg-[#f2b85b]'
                                : 'text-[#c6cad1] hover:bg-[#2a2b31] hover:text-white'
                            }`}
                            style={{
                              paddingLeft: `${8 + Math.max(0, (Number(bin.depth) || 1) - 1) * 11}px`,
                              fontSize: bin.id === CLOUD_BIN_ID
                                ? '10px'
                                : bin.id === RBROWSER_BIN_ID || bin.id === GOOGLE_DRIVE_BIN_ID || bin.id === RBROWSER_DOWNLOADS_BIN_ID
                                  ? '9px'
                                  : '8px',
                              lineHeight: '1',
                            }}
                          >
                            <span className="flex min-w-0 items-center gap-1.5">
                              <span className={cutxSelectedPoolBin === bin.id ? 'text-[#ffd78a]' : 'text-[#aeb4bf]'}>
                                <DownloadPoolBinIcon
                                  binId={bin.id}
                                  size={bin.id === CLOUD_BIN_ID ? 11 : bin.id === RBROWSER_BIN_ID || bin.id === RBROWSER_DOWNLOADS_BIN_ID ? 10 : 9}
                                />
                              </span>
                              <span className="truncate">{bin.label}</span>
                            </span>
                            <span className={`ml-1.5 text-[#8d929c] ${bin.id === CLOUD_BIN_ID ? 'text-[9px]' : 'text-[8px]'}`}>{bin.count}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                  <div
                    className="min-w-0 flex-1 flex flex-col bg-[#34353c]"
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={(event) => handleFootagePoolDrop(event, cutxSelectedPoolBin)}
                  >
                    <div className="h-8 shrink-0 flex items-center justify-between px-3 text-[10px] text-[#d3d7de]">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-semibold text-[#f0f2f6]">{footageActivePoolBin.label || 'Master'}</span>
                        <span className="rounded-full border border-white/12 bg-[#2a2c33] px-2 py-0.5 text-[9px] font-semibold tracking-[0.08em] text-[#d7dbe2]">
                          {cutxCurrentBinFootageCount}
                        </span>
                        {cutxSelectedPoolAssetCount > 0 ? (
                          <span className="rounded-full border border-[#f2b85b]/45 bg-[#3a2f20] px-2 py-0.5 text-[9px] font-semibold tracking-[0.08em] text-[#ffd78a]">
                            {cutxSelectedPoolAssetCount} selected
                          </span>
                        ) : null}
                      </div>
                      <div className="flex items-center gap-1">
                        <button type="button" onClick={() => setCutxPoolZoom((value) => Math.max(0, value - 12))} className="resolve-tree-flat h-6 w-6 inline-flex items-center justify-center text-[#b9bec7] hover:text-white" title="Zoom Out">
                          <ZoomOut size={12} />
                        </button>
                        <input
                          type="range"
                          min="0"
                          max="100"
                          value={cutxPoolZoom}
                          onChange={(event) => setCutxPoolZoom(Number(event.target.value))}
                          className="h-1 w-[86px] accent-[#9da2aa]"
                          title="Media Pool Zoom"
                        />
                        <button type="button" onClick={() => setCutxPoolZoom((value) => Math.min(100, value + 12))} className="resolve-tree-flat h-6 w-6 inline-flex items-center justify-center text-[#b9bec7] hover:text-white" title="Zoom In">
                          <ZoomIn size={12} />
                        </button>
                        <span className="w-7 text-right font-mono text-[9px] text-[#9ca1aa]">{cutxPoolZoom}</span>
                        <button type="button" onClick={() => setCutxPoolZoom(56)} className="resolve-tree-flat h-6 w-6 inline-flex items-center justify-center" title="Grid View">
                          <LayoutGrid size={11} />
                        </button>
                        <button type="button" onClick={() => setCutxPoolZoom(0)} className="resolve-tree-flat h-6 w-6 inline-flex items-center justify-center" title="List View">
                          <List size={11} />
                        </button>
                        <button type="button" className="h-6 w-6 inline-flex items-center justify-center" title="Search">
                          <Search size={11} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setFootageDownloadSettingsOpen(true)}
                          className="group ml-1 inline-flex h-7 min-w-[96px] items-center justify-center gap-1.5 rounded-[9px] border border-white/10 bg-white/[0.055] px-2 text-[9px] font-semibold tracking-[0.02em] text-[#dfe6ef] shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_8px_18px_rgba(0,0,0,0.22)] backdrop-blur-md transition hover:scale-[1.03] hover:border-[#79e29a]/45 hover:bg-[#25312a]/75 hover:text-[#a9efbf]"
                          title="Download Path"
                        >
                          <Wrench size={12} className="transition-transform duration-150 group-hover:rotate-[-12deg]" />
                          <span>Download Path</span>
                        </button>
                        <button type="button" className="h-6 w-6 inline-flex items-center justify-center" title="Options">
                          <MoreVertical size={11} />
                        </button>
                      </div>
                    </div>
                    <div
                      ref={footagePoolScrollRef}
                      className="relative flex-1 overflow-x-hidden overflow-y-auto custom-scrollbar px-4 py-4"
                      onPointerDown={beginFootagePoolMarqueeSelect}
                    >
                      {cutxPoolSelectionRect ? (
                        <div
                          className="pointer-events-none absolute z-20 rounded-[6px] border border-[#86a3ff]/70 bg-[#86a3ff]/12 shadow-[0_0_0_1px_rgba(134,163,255,0.16)]"
                          style={{
                            left: `${cutxPoolSelectionRect.left}px`,
                            top: `${cutxPoolSelectionRect.top}px`,
                            width: `${Math.max(0, cutxPoolSelectionRect.right - cutxPoolSelectionRect.left)}px`,
                            height: `${Math.max(0, cutxPoolSelectionRect.bottom - cutxPoolSelectionRect.top)}px`,
                          }}
                        />
                      ) : null}
                      <div
                        className={cutxPoolListMode ? 'flex min-w-0 flex-col gap-1' : 'grid min-w-0 gap-4'}
                        style={cutxPoolListMode ? undefined : { gridTemplateColumns: `repeat(auto-fill, minmax(${cutxPoolCardWidth}px, ${cutxPoolCardWidth}px))` }}
                      >
                        {footageVisiblePoolBins.map((bin) => (
                          <button
                            key={bin.id}
                            type="button"
                            data-cutx-pool-item="bin"
                            onClick={() => setCutxSelectedPoolBin(bin.id)}
                            onContextMenu={(event) => openFootagePoolContextMenu(event, bin.id)}
                            onDragOver={(event) => event.preventDefault()}
                            onDrop={(event) => {
                              setCutxHoveredPoolBinId('');
                              handleFootagePoolDrop(event, bin.id);
                            }}
                            onDragEnter={() => setCutxHoveredPoolBinId(bin.id)}
                            onDragLeave={() => setCutxHoveredPoolBinId((current) => (current === bin.id ? '' : current))}
                            className={`resolve-pool-card text-center transition-colors ${
                              cutxSelectedPoolBin === bin.id
                                ? 'text-[#effaf2]'
                                : cutxHoveredPoolBinId === bin.id
                                  ? 'text-[#ffffff]'
                                  : 'text-[#d0d4dc]'
                            }`}
                            style={cutxPoolListMode ? { width: '100%' } : { width: `${cutxPoolCardWidth}px` }}
                          >
                              <div className={`${cutxPoolListMode ? 'float-left mr-2 h-7 w-10 px-1 pt-1' : 'aspect-[16/10] px-2 pt-1.5'} overflow-hidden rounded-[6px] transition-colors ${
                              cutxSelectedPoolBin === bin.id || cutxHoveredPoolBinId === bin.id
                                ? cutxSelectedPoolBin === bin.id
                                  ? 'bg-[#342d22] ring-1 ring-[#f2b85b]/60 shadow-[0_8px_18px_rgba(0,0,0,0.18)]'
                                  : 'bg-[#30323a]'
                                : 'bg-transparent'
                            }`}>
                              <div className={`${cutxPoolListMode ? 'w-[28px]' : 'mx-auto w-[76px]'} flex flex-col items-start`}>
                                <div className={`${cutxPoolListMode ? 'h-[4px] w-[14px]' : 'h-[10px] w-[28px]'} ml-1 rounded-t-[3px] bg-gradient-to-b from-[#a9aaad] to-[#8f9094]`} />
                                <div className={`${cutxPoolListMode ? 'h-[17px]' : 'h-[42px]'} relative -mt-[1px] w-full rounded-[7px] bg-gradient-to-b from-[#a5a6aa] via-[#94959a] to-[#73747a]`} />
                              </div>
                            </div>
                            <div className={`${cutxPoolListMode ? 'flex h-7 items-center' : 'mt-1.5 w-full text-center'} text-[10px] truncate ${
                              cutxSelectedPoolBin === bin.id || cutxHoveredPoolBinId === bin.id
                                ? cutxSelectedPoolBin === bin.id
                                  ? 'text-[#ffd78a]'
                                  : 'text-[#f5f6fa]'
                                : 'text-[#cfd3da]'
                            }`}>{bin.name || bin.label}</div>
                          </button>
                        ))}
                        {footageVisibleCloudPlaceholders.map((placeholder) => {
                          const transfer = cloudTransferEvents[placeholder.id] || {};
                          const percent = Math.max(0, Math.min(100, Number(transfer.percent) || 0));
                          const isAudio = placeholder.kind === 'audio';
                          return (
                            <div
                              key={placeholder.id}
                              className="resolve-pool-card relative text-left text-[#d0d4dc]"
                              style={cutxPoolListMode ? { width: '100%' } : { width: `${cutxPoolCardWidth}px` }}
                            >
                              <div className={`${cutxPoolListMode ? 'float-left mr-2 h-7 w-12' : 'aspect-[16/10]'} overflow-hidden rounded-[6px] bg-[#252a30] ring-1 ring-[#79e29a]/45 shadow-[0_8px_18px_rgba(0,0,0,0.18)]`}>
                                <div className="flex h-full w-full items-center justify-center text-[#9ef0b4]">
                                  {isAudio ? <Music2 size={18} /> : <Film size={18} />}
                                </div>
                              </div>
                              <div className={`${cutxPoolListMode ? 'pt-0' : 'mt-2'} min-w-0`}>
                                <div className="truncate text-[10px] text-[#f0f2f6]">{placeholder.name}</div>
                                <div className="mt-1 h-1 overflow-hidden rounded-full bg-[#1f2127]">
                                  <div className="h-full bg-[#79e29a]" style={{ width: `${percent}%` }} />
                                </div>
                                <div className="mt-1 font-mono text-[8px] text-[#9fa5ae]">
                                  <div className="truncate text-[#b8efc6]">
                                    {percent.toFixed(percent < 10 ? 2 : 1)}% · {formatTransferBytes(transfer.bytesPerSecond)}/s
                                  </div>
                                  <div className="mt-0.5 truncate text-[#858d97]">
                                    {formatTransferBytes(transfer.bytesTransferred)} / {transfer.totalBytes ? formatTransferBytes(transfer.totalBytes) : 'calculating'} · ETA {formatTransferEta(transfer.etaSeconds)} · {formatTransferElapsed(transfer.elapsedMilliseconds)}
                                  </div>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                        {footageVisiblePoolAssets.length ? footageVisiblePoolAssets.map((asset) => {
                          const active = selectedMedia?.id === asset.id;
                          const hovered = cutxHoveredPoolAssetId === asset.id;
                          const dragging = cutxDraggingPoolAssetId === asset.id;
                          const selected = cutxSelectedPoolAssetIdSet.has(asset.id);
                          const highlighted = active || hovered || dragging || selected;
                          const dragAssetIds = selected && cutxSelectedPoolAssetIds.length > 1
                            ? cutxSelectedPoolAssetIds.filter((assetId) => footageVisiblePoolAssetIdSet.has(assetId))
                            : [asset.id];
                          const assetKind = mediaKind(asset);
                          const isAudio = assetKind === 'audio';
                          const isImage = assetKind === 'image';
                          const isVideo = assetKind === 'video';
                          const thumbPath = getThumbnailPath(asset.path, asset) || asset.thumbnailPath || asset.thumbnail || (isImage ? asset.path : '');
                          return (
                            <button
                              key={asset.id}
                              type="button"
                              data-cutx-pool-item="asset"
                              data-cutx-pool-asset-id={asset.id}
                              onClick={(event) => handleFootagePoolAssetSelect(asset, event)}
                              onContextMenu={(event) => {
                                event.preventDefault();
                                event.stopPropagation();
                                handleFootagePoolAssetSelect(asset, event);
                                setFootagePoolContextMenu({
                                  x: Math.min(event.clientX, window.innerWidth - 230),
                                  y: Math.min(event.clientY, window.innerHeight - 210),
                                  targetBinId: cutxSelectedPoolBin || 'master',
                                  asset,
                                });
                              }}
                              draggable
                              onDragStart={(event) => {
                                setCutxDraggingPoolAssetId(asset.id);
                                const previewAssets = dragAssetIds
                                  .map((assetId) => mediaAssetById.get(assetId))
                                  .filter(Boolean)
                                  .slice(0, 3);
                                const uploadFiles = dragAssetIds
                                  .map((assetId) => mediaAssetById.get(assetId))
                                  .filter((item) => item?.path)
                                  .map((item) => ({
                                    path: item.path,
                                    name: item.name,
                                    extension: item.extension,
                                    kind: item.kind || item.type || 'video',
                                  }));
                                setCutxDragPreview({
                                  kind: isAudio ? 'audio' : 'media',
                                  count: dragAssetIds.length,
                                  title: dragAssetIds.length > 1 ? `${dragAssetIds.length} items` : (asset.name || 'Media'),
                                  x: event.clientX,
                                  y: event.clientY,
                                  items: previewAssets.map((item) => ({
                                    name: item.name,
                                    path: item.path,
                                    kind: item.kind || item.type || 'video',
                                    isDirectory: false,
                                    thumbPath: getThumbnailPath(item.path, item) || item.thumbnailPath || item.thumbnail || '',
                                  })),
                                });
                                event.dataTransfer.effectAllowed = 'copyMove';
                                event.dataTransfer.setData('application/x-cutx-media-assets', JSON.stringify({ assetIds: dragAssetIds }));
                                event.dataTransfer.setData('application/x-cinenox-local-media-files', JSON.stringify({ files: uploadFiles }));
                                event.dataTransfer.setData('application/x-cinenox-media', JSON.stringify({ assetId: asset.id, kind: asset.kind || asset.type || 'video', name: asset.name }));
                                event.dataTransfer.setData('text/plain', asset.name || asset.id || 'media');
                                setTransparentNativeDragImage(event.dataTransfer);
                              }}
                              onDrag={(event) => {
                                if (typeof event.clientX !== 'number' || typeof event.clientY !== 'number') return;
                                setCutxDragPreview((current) => (current ? {
                                  ...current,
                                  x: event.clientX,
                                  y: event.clientY,
                                } : current));
                              }}
                              onDragEnd={() => {
                                setCutxDraggingPoolAssetId('');
                                clearDragPreview();
                                clearFootagePoolHoverPreview(asset.id);
                              }}
                              onPointerEnter={(event) => {
                                setCutxHoveredPoolAssetId(asset.id);
                                updateFootagePoolHoverPreview(asset, event);
                              }}
                              onPointerMove={(event) => {
                                if (event.pointerType && event.pointerType !== 'mouse') return;
                                updateFootagePoolHoverPreview(asset, event);
                              }}
                              onPointerLeave={() => {
                                setCutxHoveredPoolAssetId((current) => (current === asset.id ? '' : current));
                                clearFootagePoolHoverPreview(asset.id);
                              }}
                              className={`resolve-pool-card relative text-left origin-center will-change-transform transition-[transform,background-color,box-shadow,color] duration-150 ease-out ${
                                highlighted
                                  ? selected
                                    ? 'z-10 scale-[1.03] -translate-y-[1px] text-[#ffd78a]'
                                    : 'z-10 scale-[1.03] -translate-y-[1px] text-white'
                                  : 'z-0 text-[#d0d4dc] hover:z-10 hover:scale-[1.02] hover:-translate-y-[1px] hover:text-[#ffffff]'
                              }`}
                              style={cutxPoolListMode ? { width: '100%' } : { width: `${cutxPoolCardWidth}px` }}
                            >
                              <div className={`${cutxPoolListMode ? 'float-left mr-2 h-7 w-12' : 'aspect-[16/10]'} relative overflow-hidden rounded-[6px] transition-[background-color,box-shadow,ring-color] duration-150 ${
                                active
                                  ? 'bg-[#342d22] shadow-[0_8px_18px_rgba(0,0,0,0.24)] ring-1 ring-[#f2b85b]/70'
                                  : hovered || dragging
                                    ? 'bg-[#30323a] shadow-[0_8px_18px_rgba(0,0,0,0.18)] ring-1 ring-[#666d78]/35'
                                    : selected
                                      ? 'bg-[#342d22] shadow-[0_6px_14px_rgba(0,0,0,0.14)] ring-1 ring-[#f2b85b]/70'
                                      : 'bg-transparent ring-1 ring-transparent'
                              }`}>
                                {asset.color ? (
                                  <span
                                    className="pointer-events-none absolute left-1 top-1 z-10 h-2.5 w-2.5 rounded-full shadow-[0_0_0_1px_rgba(0,0,0,0.55),0_0_8px_rgba(0,0,0,0.25)]"
                                    style={{ backgroundColor: asset.color }}
                                  />
                                ) : null}
                                {thumbPath ? (
                                  <SafeMediaImage
                                    src={window.cinenoxDesktop?.getMediaUrl?.(thumbPath) || thumbPath}
                                    alt={asset.name || ''}
                                    className="h-full w-full object-cover"
                                    fallback={(
                                      <div className="flex h-full w-full items-center justify-center bg-[#30323a] text-[#d9dde5]">
                                        {isImage ? <ImageIcon size={18} /> : isVideo ? <Film size={18} /> : <FileText size={18} />}
                                      </div>
                                    )}
                                  />
                                ) : isVideo ? (
                                  <VideoThumbnail item={asset} label="" iconSize={18} />
                                ) : (
                                  <div className={`h-full w-full flex items-center justify-center ${isAudio ? 'bg-[#5a2718] text-[#ffd5c7]' : 'bg-[#3d3f45] text-[#e4e7ed]'}`}>
                                    {isAudio ? <Music2 size={18} /> : isImage ? <ImageIcon size={18} /> : <FileText size={18} />}
                                  </div>
                                )}
                              </div>
                              <div className={`${cutxPoolListMode ? 'flex h-7 items-center' : 'mt-2'} text-[10px] truncate transition-colors duration-150 ${
                                highlighted
                                  ? selected
                                    ? 'text-[#ffd78a]'
                                    : 'text-[#f5f6fa]'
                                  : 'text-[#cfd3da]'
                              }`}>
                                <span className="min-w-0 flex-1 truncate">{asset.name}</span>
                              </div>
                              {asset.cloudLocalPath || asset.metadata?.cloudLocalPath ? (
                                <span
                                  role="button"
                                  tabIndex={0}
                                  className="mt-1 inline-flex text-[8px] font-semibold text-[#8fd0ad] hover:text-[#c8ffd6]"
                                  onClick={(event) => {
                                    event.stopPropagation();
                                    window.cinenoxDesktop?.revealInFinder?.(asset.cloudLocalPath || asset.metadata?.cloudLocalPath || asset.path);
                                  }}
                                  onKeyDown={(event) => {
                                    if (event.key !== 'Enter' && event.key !== ' ') return;
                                    event.preventDefault();
                                    event.stopPropagation();
                                    window.cinenoxDesktop?.revealInFinder?.(asset.cloudLocalPath || asset.metadata?.cloudLocalPath || asset.path);
                                  }}
                                >
                                  Reveal in Finder
                                </span>
                              ) : null}
                            </button>
                          );
                        }) : !footageVisiblePoolBins.length && !footageVisibleCloudPlaceholders.length ? (
                          <div className="h-full min-w-[260px] flex items-center justify-center text-[11px] text-[#9ca1aa]">
                            Media Pool is empty. Add clips from Storage Browser.
                          </div>
                        ) : null}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            {footagePoolContextMenu ? (
              <div
                data-footage-pool-menu="true"
                className="fixed z-[140] min-w-[180px] overflow-hidden rounded-[6px] border border-[#4a4c54] bg-[#2d2f36] py-1 shadow-[0_12px_32px_rgba(0,0,0,0.45)]"
                style={{ left: footagePoolContextMenu.x, top: footagePoolContextMenu.y }}
              >
                {footagePoolContextMenu.asset ? (
                  <>
                    <button
                      type="button"
                      className="resolve-tree-flat flex h-8 w-full items-center px-3 text-left text-[10px] text-[#d7dbe2] transition-colors hover:bg-[#25312a] hover:text-[#a9efbf] focus-visible:bg-[#25312a] focus-visible:text-[#a9efbf] focus-visible:outline-none"
                      onClick={() => {
                        const assetId = footagePoolContextMenu.asset.id;
                        const copyIds = cutxSelectedPoolAssetIds.includes(assetId)
                          ? cutxSelectedPoolAssetIds
                          : [assetId];
                        copyFootagePoolAssets(copyIds);
                        setFootagePoolContextMenu(null);
                      }}
                    >
                      Copy
                    </button>
                    <button
                      type="button"
                      disabled={!cutxPoolClipboard.length}
                      className="resolve-tree-flat flex h-8 w-full items-center px-3 text-left text-[10px] text-[#d7dbe2] transition-colors hover:bg-[#25312a] hover:text-[#a9efbf] focus-visible:bg-[#25312a] focus-visible:text-[#a9efbf] focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-35"
                      onClick={() => {
                        pasteFootagePoolAssets();
                        setFootagePoolContextMenu(null);
                      }}
                    >
                      Paste
                    </button>
                    <button
                      type="button"
                      className="resolve-tree-flat flex h-8 w-full items-center px-3 text-left text-[10px] text-[#d7dbe2] transition-colors hover:bg-[#25312a] hover:text-[#a9efbf] focus-visible:bg-[#25312a] focus-visible:text-[#a9efbf] focus-visible:outline-none"
                      onClick={() => {
                        window.cinenoxDesktop?.revealInFinder?.(footagePoolContextMenu.asset.path);
                        setFootagePoolContextMenu(null);
                      }}
                    >
                      Reveal in Finder
                    </button>
                    <button
                      type="button"
                      className="resolve-tree-flat flex h-8 w-full items-center px-3 text-left text-[10px] text-[#d7dbe2] transition-colors hover:bg-[#25312a] hover:text-[#a9efbf] focus-visible:bg-[#25312a] focus-visible:text-[#a9efbf] focus-visible:outline-none"
                      onClick={() => {
                        navigator.clipboard?.writeText?.(footagePoolContextMenu.asset.path || '');
                        setFootagePoolContextMenu(null);
                      }}
                    >
                      Copy Path
                    </button>
                    <div className="border-t border-[#424650] px-3 py-2">
                      <div className="mb-2 text-[8px] font-semibold uppercase tracking-[0.18em] text-[#aeb4bf]">Color</div>
                      <div className="flex items-center gap-1.5">
                        {FOOTAGE_COLOR_PRESETS.map((color) => (
                          <button
                            key={color}
                            type="button"
                            className="h-4 w-4 rounded-full shadow-[0_0_0_1px_rgba(255,255,255,0.18),0_0_0_2px_rgba(0,0,0,0.25)] transition hover:scale-110 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#f2b85b]"
                            style={{ backgroundColor: color }}
                            title={`Set color ${color}`}
                            onClick={() => {
                              const assetId = footagePoolContextMenu.asset.id;
                              const colorIds = cutxSelectedPoolAssetIds.includes(assetId)
                                ? cutxSelectedPoolAssetIds
                                : [assetId];
                              colorIds.forEach((id) => cutx.actions.updateAsset(id, { color }));
                              setFootagePoolContextMenu(null);
                            }}
                          />
                        ))}
                        <button
                          type="button"
                          className="ml-1 text-[9px] font-semibold uppercase tracking-[0.1em] text-[#aeb4bf] transition hover:text-white"
                          onClick={() => {
                            const assetId = footagePoolContextMenu.asset.id;
                            const colorIds = cutxSelectedPoolAssetIds.includes(assetId)
                              ? cutxSelectedPoolAssetIds
                              : [assetId];
                            colorIds.forEach((id) => cutx.actions.updateAsset(id, { color: '' }));
                            setFootagePoolContextMenu(null);
                          }}
                        >
                          Clear
                        </button>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="resolve-tree-flat flex h-8 w-full items-center px-3 text-left text-[10px] text-[#f0b7b7] transition-colors hover:bg-[#432a2a] hover:text-white focus-visible:bg-[#432a2a] focus-visible:text-white focus-visible:outline-none"
                      onClick={() => {
                        const assetId = footagePoolContextMenu.asset.id;
                        const deleteIds = cutxSelectedPoolAssetIds.includes(assetId)
                          ? cutxSelectedPoolAssetIds
                          : [assetId];
                        setFootagePoolContextMenu(null);
                        deleteFootagePoolAssets(deleteIds);
                      }}
                    >
                      Delete from Media Pool
                    </button>
                    <div className="max-w-[270px] break-all border-t border-[#424650] px-3 py-2 font-mono text-[9px] leading-4 text-[#9fa6b1]">
                      {footagePoolContextMenu.asset.path || 'No local path'}
                    </div>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      className="resolve-tree-flat flex h-8 w-full items-center px-3 text-left text-[10px] text-[#d7dbe2] transition-colors hover:bg-[#25312a] hover:text-[#a9efbf] focus-visible:bg-[#25312a] focus-visible:text-[#a9efbf] focus-visible:outline-none"
                      onClick={() => {
                        promptCreateFootageBin(footagePoolContextMenu.targetBinId);
                        setFootagePoolContextMenu(null);
                      }}
                    >
                      New Bin
                    </button>
                    <button
                      type="button"
                      disabled={!cutxPoolClipboard.length}
                      className="resolve-tree-flat flex h-8 w-full items-center px-3 text-left text-[10px] text-[#d7dbe2] transition-colors hover:bg-[#25312a] hover:text-[#a9efbf] focus-visible:bg-[#25312a] focus-visible:text-[#a9efbf] focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-35"
                      onClick={() => {
                        pasteFootagePoolAssets();
                        setFootagePoolContextMenu(null);
                      }}
                    >
                      Paste
                    </button>
                    {footagePoolContextMenu.targetBinId !== 'master' ? (
                      <button
                        type="button"
                        className="resolve-tree-flat flex h-8 w-full items-center px-3 text-left text-[10px] text-[#d7dbe2] transition-colors hover:bg-[#25312a] hover:text-[#a9efbf] focus-visible:bg-[#25312a] focus-visible:text-[#a9efbf] focus-visible:outline-none"
                        onClick={() => {
                          beginRenameFootageBin(footagePoolContextMenu.targetBinId);
                          setFootagePoolContextMenu(null);
                        }}
                      >
                        Rename Bin
                      </button>
                    ) : null}
                    {footagePoolContextMenu.targetBinId !== 'master' ? (
                      <button
                        type="button"
                        className="resolve-tree-flat flex h-8 w-full items-center px-3 text-left text-[10px] text-[#f0b7b7] transition-colors hover:bg-[#432a2a] hover:text-white focus-visible:bg-[#432a2a] focus-visible:text-white focus-visible:outline-none"
                        onClick={() => {
                          promptDeleteFootageBin(footagePoolContextMenu.targetBinId);
                          setFootagePoolContextMenu(null);
                        }}
                      >
                        Delete Bin
                      </button>
                    ) : null}
                  </>
                )}
              </div>
            ) : null}
          </div>
        ) : activeWorkspace === 'CutX' ? (
          <div ref={workspaceRef} className="resolve-surface cutx-surface cutx-footage-skin flex-1 min-h-0 flex flex-col overflow-hidden bg-[#2e2f36]">
            <div className="resolve-tool-strip cutx-toolbar h-[46px] shrink-0 relative flex items-center justify-between px-2 text-[10px] gap-3">
              <div className="footage-feature-nav relative z-10 flex h-full min-w-0 items-center gap-1 overflow-x-auto px-1 pr-3">
                <button
                  type="button"
                  onClick={() => {
                    setFootageViewerPanel('preview');
                    setActiveWorkspace('FOOTAGE');
                  }}
                  className="footage-feature-tab group flex h-[34px] min-w-[70px] shrink-0 items-center justify-center gap-1.5 px-2"
                  style={{ '--feature-accent': '#82f4da' }}
                  title="Open Footage"
                >
                  <Film size={14} className="transition-transform duration-200 group-hover:scale-110" />
                  <span className="text-[10px] font-semibold tracking-[0.02em]">Footage</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCutxWorkspaceMode((current) => (current === 'ai' ? 'editor' : 'ai'));
                    setActiveWorkspace('CutX');
                  }}
                  className="footage-feature-tab group flex h-[34px] min-w-[92px] shrink-0 items-center justify-center gap-1.5 px-2"
                  style={{ '--feature-accent': '#c9b7ff' }}
                  title="Open CutX RealDepth AI"
                >
                  <img src={dowanAiLogo} alt="" className="h-[15px] w-[15px] rounded-[4px] object-cover transition-transform duration-200 group-hover:scale-110" />
                  <span className="text-[10px] font-semibold tracking-[0.01em]">RealDepth AI</span>
                </button>
                {[
                  ['Effects', Wand2],
                  ['Index', List],
                  ['Sound Library', Music2],
                  ['Keyframes', Layers3],
                  ['AI Studio', Bot],
                ].map(([label, Icon]) => (
                  <button
                    key={label}
                    type="button"
                    className="footage-feature-tab group flex h-[34px] min-w-[72px] shrink-0 items-center justify-center gap-1.5 px-2"
                    style={{ '--feature-accent': '#86d7ff' }}
                    title={label}
                  >
                    <Icon size={13} className="transition-transform duration-200 group-hover:scale-110" />
                    <span className="text-[10px] font-semibold tracking-[0.01em]">{label}</span>
                  </button>
                ))}
              </div>
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="pointer-events-auto flex flex-col items-center gap-0.5">
                  <div className="flex items-center gap-3 text-[11px] leading-none">
                    <span className="font-semibold text-[#f0f2f6]">{cutx.project.name}</span>
                    <span className="text-[#df4d35]">Edited</span>
                  </div>
                  <div className="flex max-w-[520px] items-center gap-1 overflow-hidden text-[9px] uppercase tracking-[0.12em]">
                    {cutxTimelineTabs.slice(0, 5).map((item) => {
                      const active = item.id === (cutx.project.activeTimelineId || cutx.project.timeline?.id);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          className={`max-w-[92px] truncate px-1.5 leading-4 transition ${active ? 'text-[#86d7ff]' : 'text-[#8e99a8] hover:text-[#dce7f4]'}`}
                          onClick={() => handleOpenTimelineTab(item.id)}
                          onDoubleClick={() => handleRenameTimeline(item.id)}
                          onContextMenu={(event) => {
                            event.preventDefault();
                            const action = window.prompt(`Timeline "${item.name}" action`, 'rename');
                            if (String(action || '').toLowerCase().startsWith('d')) handleDeleteTimeline(item.id);
                            else if (action !== null) handleRenameTimeline(item.id);
                          }}
                          title={`${item.name} · Double click rename`}
                        >
                          {item.name}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      className="px-1 leading-4 text-[#f2b85b] transition hover:text-white"
                      onClick={() => handleCreateTimeline({ promptForName: true })}
                      title="New timeline"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>
              <div className="relative z-10 ml-auto flex h-full shrink-0 items-center gap-1">
                <button type="button" className="footage-feature-tab flex h-[34px] items-center gap-1.5 px-2 text-[#cbd3df]" title="Quick Export">
                  <Download size={13} />
                  <span className="text-[10px] font-semibold">Export</span>
                </button>
                <button type="button" className="footage-feature-tab flex h-[34px] items-center gap-1.5 px-2 text-[#cbd3df]" title="Metadata">
                  <Info size={13} />
                  <span className="text-[10px] font-semibold">Metadata</span>
                </button>
                <button
                  type="button"
                  className="footage-feature-tab flex h-[34px] items-center gap-1.5 px-2 text-[#cbd3df]"
                  title="Inspector"
                  onClick={() => setIsInspectorCollapsed((value) => !value)}
                >
                  <SlidersHorizontal size={13} />
                  <span className="text-[10px] font-semibold">Inspector</span>
                </button>
                {cutxActiveRenderCount ? (
                  <span className="ml-2 text-[#d7dcde]">{cutxActiveRenderCount} rendering</span>
                ) : null}
                </div>
            </div>
            {(cutxRenderJobs.length > 0 || cutxRecentExportHistory.length > 0 || exportFolder) ? (
              <div className="cutx-render-queue shrink-0 border-b border-[rgba(30,49,71,0.9)] bg-[linear-gradient(180deg,rgba(10,16,24,0.98)_0%,rgba(8,13,20,0.98)_100%)] px-3 py-2 flex items-start gap-3 text-[10px]">
                <div className="min-w-0 flex-1 flex flex-col gap-1">
                  <div className="flex items-center gap-2 text-[#7f8a8c]">
                    <span className="uppercase tracking-[0.18em] text-[#aeb6b8]">Render Queue</span>
                    <span>{exportFolder || 'Choose export folder'}</span>
                  </div>
                  {cutxRenderJobs.slice(0, 4).map((job) => (
                    <div key={job.id} className="flex items-center gap-2 min-w-0">
                      <span className="w-16 shrink-0 text-[#d8dddd]">{job.status}</span>
                      <span className="truncate text-[#c5cccd]">{job.name}</span>
                      <div className="w-20 h-1.5 bg-[#1d2325] border border-[#252c2e]">
                        <div className="h-full bg-[#d7dcde]" style={{ width: `${Math.max(0, Math.min(100, Number(job.progress) || 0))}%` }} />
                      </div>
                      <span className="w-10 shrink-0 text-right text-[#8a9494]">{Math.round(Number(job.progress) || 0)}%</span>
                      {job.outputPath ? (
                        <button onClick={() => handleRevealPath(job.outputPath)} className="h-5 px-2 text-[#d8dddd]">Reveal</button>
                      ) : null}
                      {['Queued', 'Rendering', 'Retrying'].includes(job.status) ? (
                        <button onClick={() => handleCancelExportJob(job.id)} className="h-5 px-2 text-[#d8dddd]">Cancel</button>
                      ) : (
                        <button onClick={() => cutx.actions.removeRenderJob(job.id)} className="h-5 px-2 text-[#d8dddd]">Clear</button>
                      )}
                    </div>
                  ))}
                </div>
                {cutxRecentExportHistory.length ? (
                  <div className="w-[260px] shrink-0 flex flex-col gap-1">
                    <div className="uppercase tracking-[0.18em] text-[#aeb6b8]">Recent Exports</div>
                    {cutxRecentExportHistory.map((job) => (
                      <div key={`${job.id}_${job.completedAt || job.outputPath}`} className="flex items-center gap-2">
                        <span className="w-14 shrink-0 text-[#d8dddd]">{job.status}</span>
                        <span className="truncate text-[#8a9494]">{job.name}</span>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : null}
            <div
              className="flex-1 min-h-0 grid overflow-hidden"
              style={{ gridTemplateRows: `${layout.topSplit}fr 6px ${100 - layout.topSplit}fr` }}
            >
              <div className="min-h-0 flex overflow-hidden">
                <div
                  className="min-h-0 h-full shrink-0 overflow-hidden"
                  style={{ width: isMediaCollapsed ? 48 : `clamp(184px, 24vw, ${layout.mediaWidth}px)` }}
                >
                <MediaPanel
                    appearance="footage"
                    searchRevision={mediaSearchRevision}
                    renameRevision={mediaRenameRevision}
                    createBinRevision={mediaCreateBinRevision}
                    items={globalMediaAssets}
                    storageRoots={cutxStorageRoots}
                    poolBins={cutxMediaPoolBins}
                    allowStorageBrowser={false}
                    selectedPoolBin={cutxSelectedPoolBin}
                    selectedMediaId={selectedMedia?.id}
                    selectedMediaPath={selectedMedia?.path || ''}
                    collapsed={isMediaCollapsed}
                    onToggleCollapsed={() => setIsMediaCollapsed((value) => !value)}
                    onSelectPoolBin={setCutxSelectedPoolBin}
                    onCreatePoolBin={handleCreateMediaPoolBin}
                    onRenamePoolBin={handleRenameMediaPoolBin}
                    onDeletePoolBin={handleDeleteMediaPoolBin}
                    onMovePoolBin={handleMoveMediaPoolBin}
                    onMoveMediaToBin={(assetId, binId) => cutx.actions.moveMediaToBin(assetId, binId)}
                    onSelectMedia={(media) => {
                      setSelectedMedia(media);
                    }}
                    onAppendMedia={handleCutXAppendAsset}
                    onOpenMedia={(media) => {
                      openSourceMedia(media);
                    }}
                    onImportLocalHdd={handleImportLocalHdd}
                    onImportDroppedFiles={handleImportDroppedFiles}
                    onImportMedia={handleImportFiles}
                    onMediaAction={handleCutXMediaAction}
                    getDragPayload={sourceDragPayloadForMedia}
                    getThumbnailPath={getThumbnailPath}
                    onRequestThumbnail={requestMediaThumbnail}
                    browserEntries={cutxStorageEntries}
                    currentFolderPath={cutxCurrentStoragePath}
                    storageLoading={cutxStorageLoading}
                    storageError={cutxStorageError}
                    canGoBack={cutxStorageHistoryIndex > 0}
                    canGoForward={cutxStorageHistoryIndex >= 0 && cutxStorageHistoryIndex < cutxStorageHistory.length - 1}
                    onOpenFolder={openCutXStoragePath}
                    onBackFolder={goBackCutXStoragePath}
                    onForwardFolder={goForwardCutXStoragePath}
                    onUpFolder={() => {
                      const parentPath = storageParentPath(cutxCurrentStoragePath);
                      if (parentPath && parentPath !== cutxCurrentStoragePath) openCutXStoragePath(parentPath);
                    }}
                    onOpenBrowserItem={handleCutXBrowserItemOpen}
                    onImportBrowserItem={handleCutXBrowserItemImport}
                    onRenameBrowserItem={renameCutXStorageEntry}
                    onDeleteBrowserItem={deleteCutXStorageEntry}
                  />
                </div>
                <button
                  type="button"
                  aria-label="Resize media panel"
                  onPointerDown={beginResize('media')}
                  className="relative w-[12px] -mx-[5px] shrink-0 cursor-col-resize bg-transparent opacity-0"
                />
                <div className="min-w-0 min-h-0 flex-1 overflow-hidden">
                  <div className="cutx-viewer-shell h-full min-h-0 flex flex-col bg-[#25262b]">
                    <div className="cutx-viewer-tabs h-10 shrink-0 bg-[linear-gradient(180deg,#303138_0%,#26272d_100%)] flex items-center gap-2 px-3 text-[10px] text-[#c4c8cf] overflow-x-auto custom-scrollbar">
                      <button
                        type="button"
                        className="appearance-none inline-flex h-7 w-7 items-center justify-center border-0 bg-transparent p-0 text-[#6f829b] shadow-none ring-0 transition duration-150 hover:text-[#86d7ff] hover:[filter:drop-shadow(0_0_8px_rgba(134,215,255,0.32))] focus:outline-none focus:ring-0 focus-visible:outline-none focus-visible:ring-0"
                        aria-label={viewerMode === 'source' ? 'Source viewer' : 'Timeline viewer'}
                        title={viewerMode === 'source' ? 'Source viewer' : 'Timeline viewer'}
                        style={VIEWER_CHROME_BUTTON_STYLE}
                      >
                        {viewerMode === 'source' ? <Film size={12} strokeWidth={2.1} /> : <MonitorPlay size={12} strokeWidth={2.1} />}
                      </button>
                      {viewerMode === 'timeline' && (
                        <div className="ml-2 flex min-w-0 items-center gap-1">
                          {timelineBottleneckOptions.map((option) => {
                            const Icon = option.icon;
                            const active = timelineBottleneckMode === option.id;
                            return (
                              <button
                                key={option.id}
                                type="button"
                                onClick={() => {
                                  setTimelineBottleneckMode(option.id);
                                  setTimelineBottleneckMetrics((current) => ({ ...current, mode: option.id }));
                                }}
                                className={`appearance-none inline-flex h-7 w-7 items-center justify-center border-0 bg-transparent p-0 text-[#7f8997] shadow-none ring-0 transition duration-150 hover:text-[#86d7ff] hover:[filter:drop-shadow(0_0_8px_rgba(134,215,255,0.32))] focus:outline-none focus:ring-0 focus-visible:outline-none focus-visible:ring-0 ${
                                  active ? 'text-[#86d7ff] [filter:drop-shadow(0_0_8px_rgba(134,215,255,0.3))]' : ''
                                }`}
                                title={option.label}
                                aria-label={option.label}
                                style={VIEWER_CHROME_BUTTON_STYLE}
                              >
                                <Icon size={12} strokeWidth={2.2} />
                              </button>
                            );
                          })}
                        </div>
                      )}
                      <div className="ml-3 flex shrink-0 items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em]">
                        <button
                          type="button"
                          onClick={() => {
                            setViewerMode('source');
                            setCutxWorkspaceMode('editor');
                          }}
                          className={`appearance-none inline-flex h-7 w-7 items-center justify-center border-0 bg-transparent p-0 text-[#7f8997] shadow-none ring-0 transition duration-150 hover:text-[#86d7ff] hover:[filter:drop-shadow(0_0_8px_rgba(134,215,255,0.32))] focus:outline-none focus:ring-0 focus-visible:outline-none focus-visible:ring-0 ${
                            viewerMode === 'source'
                              ? 'text-[#86d7ff] [filter:drop-shadow(0_0_8px_rgba(134,215,255,0.3))]'
                              : ''
                          }`}
                          title="Source"
                          aria-label="Source"
                          style={VIEWER_CHROME_BUTTON_STYLE}
                        >
                          <Film size={12} strokeWidth={2.1} />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setViewerMode('timeline');
                            setCutxWorkspaceMode('editor');
                          }}
                          className={`appearance-none inline-flex h-7 w-7 items-center justify-center border-0 bg-transparent p-0 text-[#7f8997] shadow-none ring-0 transition duration-150 hover:text-[#86d7ff] hover:[filter:drop-shadow(0_0_8px_rgba(134,215,255,0.32))] focus:outline-none focus:ring-0 focus-visible:outline-none focus-visible:ring-0 ${
                            viewerMode === 'timeline'
                              ? 'text-[#86d7ff] [filter:drop-shadow(0_0_8px_rgba(134,215,255,0.3))]'
                              : ''
                          }`}
                          title="Timeline"
                          aria-label="Timeline"
                          style={VIEWER_CHROME_BUTTON_STYLE}
                        >
                          <MonitorPlay size={12} strokeWidth={2.1} />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setViewerDualMode((current) => !current);
                            setCutxWorkspaceMode('editor');
                          }}
                          className={`appearance-none inline-flex h-7 w-7 items-center justify-center border-0 bg-transparent p-0 text-[#7f8997] shadow-none ring-0 transition duration-150 hover:text-[#86d7ff] hover:[filter:drop-shadow(0_0_8px_rgba(134,215,255,0.32))] focus:outline-none focus:ring-0 focus-visible:outline-none focus-visible:ring-0 ${
                            viewerDualMode
                              ? 'text-[#86d7ff] [filter:drop-shadow(0_0_8px_rgba(134,215,255,0.3))]'
                              : ''
                          }`}
                          title="Dual Viewer"
                          aria-label="Dual Viewer"
                          style={VIEWER_CHROME_BUTTON_STYLE}
                        >
                          <Columns3 size={12} strokeWidth={2.1} />
                        </button>
                      </div>
                      {sourceTabs.length > 0 && <div className="h-5 w-px bg-[#25364d] mx-1 shrink-0" />}
                      {sourceTabs.map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
      onClick={() => {
        setActiveSourceAssetId(tab.id);
        setViewerMode('source');
        setCutxWorkspaceMode('editor');
      }}
                          className={`h-7 max-w-[132px] truncate px-1 text-[10px] font-semibold uppercase tracking-[0.12em] transition ${
                            activeSourceAssetId === tab.id && viewerMode === 'source'
                              ? 'text-[#edf4ff]'
                              : 'text-[#89a0bc] hover:text-[#d9e3f0]'
                          }`}
                        >
                          {tab.name}
                        </button>
                      ))}
                      <div className="ml-auto flex items-center gap-3 text-[9px] font-semibold uppercase tracking-[0.16em] text-[#8c97a7]">
                        {viewerMode === 'timeline' && cutxActiveMarkerNote ? (
                          <span className="max-w-[260px] truncate rounded-[999px] bg-[rgba(255,122,69,0.10)] px-2 py-1 text-[9px] tracking-[0.12em] text-[#ffb38f]">
                            MARK · {cutxActiveMarkerNote}
                          </span>
                        ) : null}
                        <span className="hidden whitespace-nowrap 2xl:inline">
                          {viewerMode === 'source' && sourceActiveMedia ? (
                            `${formatFrameTimecode(Math.max(0, Math.round((Number(sourceViewerState.time) || 0) * sourceFps)), sourceFps)} / ${formatFrameTimecode(Math.max(0, Math.round((Number(sourceViewerState.duration) || sourceSelectedDurationSeconds || 0) * sourceFps)), sourceFps)} • ${Number(sourceFps || 24).toFixed(2)} FPS • ${formatWorkspaceResolutionLabel(sourceActiveMedia.resolution || sourceActiveMedia.res || '') || 'Source'} • ${formatWorkspaceProxyLabel(sourceActiveMedia.proxyStatus || sourceActiveMedia.cacheStatus || (sourceActiveMedia.proxyPath ? 'ready' : 'none'))}`
                          ) : (
                            `${formatFrameTimecode(cutx.project.timeline.playheadFrame || 0, cutx.project.timeline.frameRate || 24)} / ${formatFrameTimecode(Math.max(0, cutx.timelineLength || 0), cutx.project.timeline.frameRate || 24)} • ${Number(cutx.project.timeline.frameRate || 24).toFixed(2)} FPS • ${formatWorkspaceResolutionLabel(cutx.project.settings?.resolution || activePreviewMedia?.resolution || activePreviewMedia?.res || '') || 'Timeline'} • ${formatWorkspaceProxyLabel(activePreviewMedia?.proxyStatus || activePreviewMedia?.cacheStatus || (activePreviewMedia?.proxyPath ? 'ready' : 'none'))}`
                          )}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setCutxWorkspaceMode('editor');
                            document.querySelector('[data-cutx-viewer-host="true"]')?.requestFullscreen?.();
                          }}
                          className="appearance-none ml-2 inline-flex h-7 w-7 items-center justify-center text-[#edf4ff] transition duration-150 hover:text-[#86d7ff] hover:[filter:drop-shadow(0_0_8px_rgba(134,215,255,0.32))]"
                          title="Fullscreen"
                          style={VIEWER_CHROME_BUTTON_STYLE}
                        >
                          <Maximize2 size={14} />
                        </button>
                      </div>
                    </div>
                    {viewerMode === 'source' && sourceActiveMedia ? (
                      <div className="cutx-source-tools h-10 shrink-0 bg-[#2b2c32] flex items-center gap-2 px-3 overflow-x-auto custom-scrollbar">
                        <button type="button" onClick={() => markSourcePoint('in')} className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#d7e5f7] transition hover:text-white">Mark In</button>
                        <button type="button" onClick={() => markSourcePoint('out')} className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#d7e5f7] transition hover:text-white">Mark Out</button>
                        <button type="button" onClick={() => clearSourceMarks('in')} className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#aebbd0] transition hover:text-white">Clear In</button>
                        <button type="button" onClick={() => clearSourceMarks('out')} className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#aebbd0] transition hover:text-white">Clear Out</button>
                        <button type="button" onClick={() => clearSourceMarks('both')} className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#aebbd0] transition hover:text-white">Clear Both</button>
                        <div className="h-4 w-px bg-[#4b4d55] mx-1 shrink-0" />
                        <div className="flex items-center gap-2 shrink-0 text-[10px] text-[#9fb2c8]">
                          <span>IN {formatFrameTimecode(normalizedSourceInFrame, sourceFps)}</span>
                          <span>OUT {formatFrameTimecode(normalizedSourceOutFrame, sourceFps)}</span>
                        </div>
                        <div className="ml-auto flex items-center gap-1.5 shrink-0">
                          {[
                            { id: 'video+audio', label: 'A/V', title: 'Video + Audio', icon: Film },
                            { id: 'video-only', label: 'V', title: 'Video only', icon: Film },
                            { id: 'audio-only', label: 'A', title: 'Audio only', icon: Music2 },
                            { id: 'separate-audio', label: 'Sep', title: 'Separate audio', icon: Layers3 },
                          ].map((option) => {
                            const Icon = option.icon;
                            const active = sourceAvMode === option.id;
                            return (
                              <button
                                key={option.id}
                                type="button"
                                title={option.title}
                                aria-pressed={active}
                                onClick={() => setSourceAvMode(option.id)}
                                className={`inline-flex h-7 min-w-[56px] items-center gap-1 px-1 text-[10px] font-semibold uppercase tracking-[0.12em] transition ${
                                  active ? 'text-white' : 'text-[#8fa0b8] hover:text-white'
                                }`}
                              >
                                <Icon size={11} strokeWidth={2.1} />
                                <span>{option.label}</span>
                              </button>
                            );
                          })}
                          <button type="button" onClick={() => runSourceEdit('insert')} className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#d7e5f7] transition hover:text-white">Insert</button>
                          <button type="button" onClick={() => runSourceEdit('overwrite')} className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#d7e5f7] transition hover:text-white">Overwrite</button>
                          <button type="button" onClick={() => runSourceEdit('append')} className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#d7e5f7] transition hover:text-white">Append</button>
                          <button type="button" onClick={() => runSourceEdit('replace')} className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#d7e5f7] transition hover:text-white">Replace</button>
                          <button type="button" onClick={() => runSourceEdit('fit-to-fill')} className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#d7e5f7] transition hover:text-white">Fit</button>
                        </div>
                      </div>
                    ) : null}
                    <div className="flex-1 min-h-0 relative">
                      <ViewerFoundation
                        primaryResolution={viewerMode === 'source'
                          ? (sourceActiveMedia?.resolution || sourceActiveMedia?.res || '')
                          : (activePreviewMedia?.resolution || activePreviewMedia?.res || cutx.project.settings?.resolution || '')}
                        primaryProxyStatus={viewerMode === 'source'
                          ? (sourceActiveMedia?.proxyStatus || sourceActiveMedia?.cacheStatus || (sourceActiveMedia?.proxyPath ? 'ready' : 'none'))
                          : (activePreviewMedia?.proxyStatus || activePreviewMedia?.cacheStatus || (activePreviewMedia?.proxyPath ? 'ready' : 'none'))}
                        primaryFrame={viewerMode === 'source'
                          ? Math.max(0, Math.round((Number(sourceViewerState.time) || 0) * sourceFps))
                          : (cutx.project.timeline.playheadFrame || 0)}
                        primaryFps={viewerMode === 'source'
                          ? sourceFps
                          : (cutx.project.timeline.frameRate || 24)}
                        primaryDuration={viewerMode === 'source'
                          ? (Number(sourceViewerState.duration) || sourceSelectedDurationSeconds || 0)
                          : ((cutx.timelineLength || 0) / Math.max(1, cutx.project.timeline.frameRate || 24))}
                        primaryTimecode={viewerMode === 'source'
                          ? formatFrameTimecode(Math.max(0, Math.round((Number(sourceViewerState.time) || 0) * sourceFps)), sourceFps)
                          : formatFrameTimecode(cutx.project.timeline.playheadFrame || 0, cutx.project.timeline.frameRate || 24)}
                        secondaryResolution={viewerMode === 'source'
                          ? (activePreviewMedia?.resolution || activePreviewMedia?.res || cutx.project.settings?.resolution || '')
                          : (sourceActiveMedia?.resolution || sourceActiveMedia?.res || '')}
                        secondaryProxyStatus={viewerMode === 'source'
                          ? (activePreviewMedia?.proxyStatus || activePreviewMedia?.cacheStatus || (activePreviewMedia?.proxyPath ? 'ready' : 'none'))
                          : (sourceActiveMedia?.proxyStatus || sourceActiveMedia?.cacheStatus || (sourceActiveMedia?.proxyPath ? 'ready' : 'none'))}
                        secondaryFrame={viewerMode === 'source'
                          ? (cutx.project.timeline.playheadFrame || 0)
                          : Math.max(0, Math.round((Number(sourceViewerState.time) || 0) * sourceFps))}
                        secondaryFps={viewerMode === 'source'
                          ? (cutx.project.timeline.frameRate || 24)
                          : sourceFps}
                        secondaryDuration={viewerMode === 'source'
                          ? ((cutx.timelineLength || 0) / Math.max(1, cutx.project.timeline.frameRate || 24))
                          : (Number(sourceViewerState.duration) || sourceSelectedDurationSeconds || 0)}
                        secondaryTimecode={viewerMode === 'source'
                          ? formatFrameTimecode(cutx.project.timeline.playheadFrame || 0, cutx.project.timeline.frameRate || 24)
                          : formatFrameTimecode(Math.max(0, Math.round((Number(sourceViewerState.time) || 0) * sourceFps)), sourceFps)}
                        dualMode={viewerDualMode}
                        onTogglePlay={() => {
                          if (viewerMode === 'source') {
                            setTransportRate(0);
                            setIsPlaying((value) => !value);
                            return;
                          }
                          if (isPlaying || transportRate !== 0) stopCutXTransport();
                          else startCutXPlayback(1);
                        }}
                        onStopPlayback={() => {
                          if (viewerMode === 'source') {
                            setTransportRate(0);
                            setIsPlaying(false);
                            return;
                          }
                          stopCutXTransport();
                        }}
                        onPreviousFrame={() => {
                          if (viewerMode === 'source') {
                            setSourceViewerState((current) => ({
                              ...current,
                              time: Math.max(0, (Number(current.time) || 0) - (1 / Math.max(1, sourceFps))),
                            }));
                            return;
                          }
                          seekCutXPlayhead(Math.max(0, (cutx.project.timeline.playheadFrame || 0) - 1));
                        }}
                        onNextFrame={() => {
                          if (viewerMode === 'source') {
                            setSourceViewerState((current) => ({
                              ...current,
                              time: Math.max(0, (Number(current.time) || 0) + (1 / Math.max(1, sourceFps))),
                            }));
                            return;
                          }
                          seekCutXPlayhead((cutx.project.timeline.playheadFrame || 0) + 1);
                        }}
                        onPreviousEdit={() => {
                          if (viewerMode === 'source') {
                            const previousMark = hasSourceInMark ? normalizedSourceInFrame : 0;
                            setSourceViewerState((current) => ({
                              ...current,
                              time: previousMark / Math.max(1, sourceFps),
                            }));
                            return;
                          }
                          const playhead = cutx.project.timeline.playheadFrame || 0;
                          const editPoints = [...new Set(cutx.project.timeline.tracks.flatMap((track) => (
                            (track.clips || []).flatMap((clip) => [clip.startFrame, clip.startFrame + clip.durationFrames])
                          )))].sort((left, right) => left - right);
                          const target = [...editPoints].reverse().find((frame) => frame < playhead);
                          if (Number.isFinite(target)) seekCutXPlayhead(target);
                        }}
                        onNextEdit={() => {
                          if (viewerMode === 'source') {
                            const nextMark = hasSourceOutMark ? normalizedSourceOutFrame : sourceDurationFrames;
                            setSourceViewerState((current) => ({
                              ...current,
                              time: nextMark / Math.max(1, sourceFps),
                            }));
                            return;
                          }
                          const playhead = cutx.project.timeline.playheadFrame || 0;
                          const editPoints = [...new Set(cutx.project.timeline.tracks.flatMap((track) => (
                            (track.clips || []).flatMap((clip) => [clip.startFrame, clip.startFrame + clip.durationFrames])
                          )))].sort((left, right) => left - right);
                          const target = editPoints.find((frame) => frame > playhead);
                          if (Number.isFinite(target)) seekCutXPlayhead(target);
                        }}
                        onToggleLoop={() => {}}
                        onToggleMute={() => {}}
                        onVolumeChange={() => {}}
                        onSeekFrame={(frame) => {
                          if (viewerMode === 'source') {
                            setSourceViewerState((current) => ({
                              ...current,
                              time: Math.max(0, Number(frame) || 0) / Math.max(1, sourceFps),
                            }));
                            return;
                          }
                          seekCutXPlayhead(Math.max(0, Number(frame) || 0));
                        }}
                        primaryPanelProps={{
                          isPlaying,
                          onTogglePlay: () => {
                            if (viewerMode === 'source') {
                              setTransportRate(0);
                              setIsPlaying((value) => !value);
                              return;
                            }
                            if (isPlaying || transportRate !== 0) stopCutXTransport();
                            else startCutXPlayback(1);
                          },
                          onPlayStateChange: (nextPlaying) => {
                            if (viewerMode === 'source') {
                              setTransportRate(0);
                              setIsPlaying(nextPlaying);
                              return;
                            }
                            if (nextPlaying) startCutXPlayback(Math.max(1, transportRate || 1));
                            else if (transportRate >= 0) stopCutXTransport();
                          },
                          onTimelineClipEnded: handleTimelineClipEnded,
                          selectedMedia: activePreviewMedia,
                          preloadMedia: viewerMode === 'source' || timelineBottleneckActive ? null : cutxNextPreviewMedia,
                          previewTime: viewerMode === 'source' ? (sourceViewerState.time || 0) : undefined,
                          playheadFrame: cutx.project.timeline.playheadFrame || 0,
                          seekRevision: timelineSeekRevision,
                          frameRate: cutx.project.timeline.frameRate || 24,
                          clipStartFrame: viewerMode === 'source' ? 0 : (activePreviewVideoClip?.startFrame || 0),
                          activeClipId: viewerMode === 'source' ? null : (activePreviewVideoClip?.id || null),
                          linkedAudioMedia: activePreviewAudioMedia,
                          audioClipStartFrame: activePreviewAudioClip?.startFrame || 0,
                          activeAudioClipId: viewerMode === 'source' ? null : (activePreviewAudioClip?.id || null),
                          audioMix: cutxAudioMix,
                          audioMonitoring: cutx.project.timeline.audio?.monitoring,
                          audioClip: activePreviewAudioClip,
                          videoClip: activePreviewVideoClip,
                          activeTransition: viewerMode === 'source' || timelineBottleneckActive ? null : cutxActiveTransition,
                          transitionTargetMedia: viewerMode === 'source' || timelineBottleneckActive ? null : cutxTransitionTargetMedia,
                          playbackRate: Math.max(0.25, transportRate > 0 ? transportRate : 1),
                          transportRate,
                          posterThumbnailPath: getThumbnailPath(activePreviewMedia?.path, activePreviewMedia),
                          viewerRole: viewerMode,
                          sourceMarks: viewerMode === 'source' ? sourceMarksForPreview : null,
                          onViewerStateChange: handleViewerStateChange,
                          onRequestThumbnail: requestMediaThumbnail,
                          onAudioAction: handleCutXAudioAction,
                          onVideoAction: handleCutXVideoAction,
                          hoverScrubEnabled,
                          onToggleHoverScrub: () => setHoverScrubEnabled((value) => !value),
                          chromeVariant: 'resolveFootage',
                          showDiagnostics: false,
                          bottleneckMode: viewerMode === 'timeline' ? timelineBottleneckMode : 'normal',
                          onPlaybackDiagnostics: handleTimelinePlaybackDiagnostics,
                        }}
                        secondaryPanelProps={{
                          isPlaying,
                          onTogglePlay: () => {
                            if (viewerMode === 'source') {
                              if (isPlaying || transportRate !== 0) stopCutXTransport();
                              else startCutXPlayback(1);
                              return;
                            }
                            setTransportRate(0);
                            setIsPlaying((value) => !value);
                          },
                          onPlayStateChange: (nextPlaying) => {
                            if (viewerMode === 'source') {
                              if (nextPlaying) startCutXPlayback(Math.max(1, transportRate || 1));
                              else if (transportRate >= 0) stopCutXTransport();
                              return;
                            }
                            setTransportRate(0);
                            setIsPlaying(nextPlaying);
                          },
                          onTimelineClipEnded: handleTimelineClipEnded,
                          selectedMedia: viewerMode === 'source' ? (activePreviewMedia || cutxPreviewMedia) : sourceActiveMedia,
                          preloadMedia: null,
                          previewTime: viewerMode === 'source' ? undefined : (sourceViewerState.time || 0),
                          playheadFrame: cutx.project.timeline.playheadFrame || 0,
                          seekRevision: timelineSeekRevision,
                          frameRate: viewerMode === 'source' ? (cutx.project.timeline.frameRate || 24) : sourceFps,
                          clipStartFrame: viewerMode === 'source' ? (activePreviewVideoClip?.startFrame || 0) : 0,
                          activeClipId: viewerMode === 'source' ? (activePreviewVideoClip?.id || null) : null,
                          linkedAudioMedia: null,
                          audioClipStartFrame: 0,
                          activeAudioClipId: null,
                          audioMix: null,
                          audioMonitoring: null,
                          audioClip: null,
                          videoClip: viewerMode === 'source' ? activePreviewVideoClip : null,
                          activeTransition: null,
                          transitionTargetMedia: null,
                          playbackRate: Math.max(0.25, transportRate > 0 ? transportRate : 1),
                          transportRate,
                          posterThumbnailPath: viewerMode === 'source'
                            ? getThumbnailPath(activePreviewMedia?.path, activePreviewMedia)
                            : getThumbnailPath(sourceActiveMedia?.path, sourceActiveMedia),
                          viewerRole: viewerMode === 'source' ? 'timeline' : 'source',
                          sourceMarks: viewerMode === 'source' ? null : sourceMarksForPreview,
                          onViewerStateChange: handleViewerStateChange,
                          onRequestThumbnail: requestMediaThumbnail,
                          onAudioAction: handleCutXAudioAction,
                          onVideoAction: handleCutXVideoAction,
                          hoverScrubEnabled,
                          onToggleHoverScrub: () => setHoverScrubEnabled((value) => !value),
                          chromeVariant: 'resolveFootage',
                          showDiagnostics: false,
                          bottleneckMode: 'normal',
                          onPlaybackDiagnostics: handleTimelinePlaybackDiagnostics,
                        }}
                      />
                      {cutxWorkspaceMode === 'ai' ? (
                        <div className="absolute inset-0 z-20 flex flex-col bg-[rgba(10,12,18,0.94)] backdrop-blur-[8px]">
                          <div className="flex items-center justify-between border-b border-[#2e3440] bg-[rgba(11,15,24,0.88)] px-4 py-2 text-[10px] uppercase tracking-[0.2em] text-[#bfc7d4]">
                            <span>RealDepth AI</span>
                            <button
                              type="button"
                              onClick={() => setCutxWorkspaceMode('editor')}
                              className="rounded-[6px] border border-[#3b4250] bg-[#151a22] px-3 py-1 text-[#e4ebea] transition hover:bg-[#1c2430]"
                            >
                              Close
                            </button>
                          </div>
                          <div className="min-h-0 flex-1 overflow-hidden">
                            <WorkspaceErrorBoundary workspaceKey="CutX RealDepth AI">
                              <RCreateXAIWorkspace key={rebootToken} mediaAssets={globalMediaAssets} />
                            </WorkspaceErrorBoundary>
                          </div>
                        </div>
                      ) : null}
                    </div>
                  </div>
                </div>
                {!timelineBottleneckActive && !isInspectorCollapsed && (
                  <>
                    <button
                      type="button"
                      aria-label="Resize inspector panel"
                      onPointerDown={beginResize('inspector')}
                      className="relative w-[12px] -mx-[5px] shrink-0 cursor-col-resize bg-transparent opacity-0"
                    />
                    <div
                      className="min-h-0 h-full shrink-0 overflow-hidden"
                      style={{ width: isInspectorCollapsed ? 48 : `clamp(220px, 22vw, ${layout.inspectorWidth}px)` }}
                    >
                      <InspectorPanel
                        collapsed={isInspectorCollapsed}
                        onToggleCollapsed={() => setIsInspectorCollapsed((value) => !value)}
                        cleanMode={timelineBottleneckMode === 'clean'}
                        selectedMedia={cutx.selectedAsset || cutx.selectedClip || selectedClip || selectedMedia}
                        selectedClip={cutx.selectedClip || cutxActiveTimelineClip || cutxActiveAudioTimelineClip}
                        selectedVideoClip={cutxSelectedVideoClip}
                        selectedAudioClip={cutxSelectedAudioClip}
                        selectedTrack={cutxSelectedAudioTrack}
                        timeline={cutx.project.timeline}
                        audioMix={cutxAudioMix}
                        audioState={cutx.project.timeline.audio}
                        onAudioAction={handleCutXAudioAction}
                        onVideoAction={handleCutXVideoAction}
                        onAIAction={handleRealDepthAction}
                        activeTransition={cutxActiveTransition}
                        onApplyEffect={(effectName) => {
                          const selected = cutx.selectedClip;
                          if (selected?.type === 'audio') handleCutXAudioAction('addEffect', { name: effectName, clipId: selected.id });
                          else if (selected?.id) handleCutXVideoAction('addEffect', { name: effectName, clipId: selected.id });
                          else cutx.actions.addEffect(effectName);
                        }}
                      />
                    </div>
                  </>
                )}
              </div>

              <button
                type="button"
                aria-label="Resize timeline area"
                onPointerDown={beginResize('timeline')}
                className="relative h-[12px] -my-[5px] cursor-row-resize bg-transparent opacity-0"
              />

              <div className="min-h-0 flex-1 overflow-hidden">
                <TimelinePanel 
                  timeline={cutx.project.timeline}
                  timelines={cutxTimelineTabs}
                  activeTimelineId={cutx.project.activeTimelineId || cutx.project.timeline?.id || ''}
                  viewerMode={viewerMode}
                  onViewerModeChange={(mode) => {
                    setViewerMode(mode);
                    setCutxWorkspaceMode('editor');
                  }}
                  mediaAssets={globalMediaAssets}
                  selectedClipId={cutx.selectedClipId}
                  selectedClipIds={cutx.selectedClipIds}
                  selectedTool={cutx.selectedTool}
                  onSelectTool={cutx.setTool}
                  onOperation={runCutXOperation}
                  onToggleTrackState={(trackId, stateKey) => cutx.actions.toggleTrackState(trackId, stateKey)}
                  onToggleTimelineOption={(option) => cutx.actions.toggleTimelineOption(option)}
                  onSetTimelineZoom={(zoom) => cutx.actions.setZoom(zoom)}
                  onSetPlayhead={seekCutXPlayhead}
                  onHoverPlayhead={(frame) => {
                    if (viewerMode !== 'timeline' || !hoverScrubEnabled) return;
                    if (isPlaying || transportRate !== 0) return;
                    seekCutXPlayhead(frame);
                  }}
                  onCanvasFrameChange={(frame) => {
                    if (!Number.isFinite(Number(frame))) return;
                    timelineCursorFrameRef.current = Math.max(0, Math.round(Number(frame) || 0));
                  }}
                  onMoveClip={(clipId, deltaFrames, targetTrackId) => cutx.actions.moveClip(clipId, deltaFrames, targetTrackId)}
                  onTrimClip={(clipId, edge, deltaFrames, ripple) => {
                    cutx.actions.trimClip(clipId, edge, deltaFrames, ripple);
                  }}
                  onSetTimelineRange={(inFrame, outFrame) => cutx.actions.setRange(inFrame, outFrame)}
                  onToggleClipKeyframe={(clipId, frame, lane) => cutx.actions.toggleKeyframe(clipId, frame, lane)}
                  audioAutomationLane={cutx.project.timeline.audio?.ui?.activeAutomationLane || 'volume'}
                  audioMix={cutxAudioMix}
                  audioMonitoring={cutx.project.timeline.audio?.monitoring}
                  onAudioAction={handleCutXAudioAction}
                  onAIAction={handleRealDepthAction}
                  onTrackAction={(operation, payload) => runCutXOperation(operation, payload)}
                  onDropAsset={handleCutXAssetDrop}
                  onDropEffect={handleCutXEffectDrop}
                  onSelectClipIds={(clipIds, primaryId, label) => cutx.selectClipIds(clipIds, primaryId, label)}
                  onOpenClipInSource={(clip, asset) => {
                    if (asset) openSourceMedia(asset, clip);
                  }}
                  hoverScrubEnabled={hoverScrubEnabled}
                  getThumbnailPath={getThumbnailPath}
                  onRequestThumbnail={requestMediaThumbnail}
                  getWaveformPeaks={getWaveformPeaks}
                  onRequestWaveform={requestMediaWaveform}
                  onCreateTimeline={() => handleCreateTimeline({ promptForName: true })}
                  onOpenTimeline={handleOpenTimelineTab}
                  onRenameTimeline={handleRenameTimeline}
                  onDeleteTimeline={handleDeleteTimeline}
                  playbackActive={isPlaying || transportRate !== 0}
                  shortcutBindings={shortcutProfile.bindings || {}}
                  onSelectClip={(clip, mode) => {
                    cutx.selectClip(clip, mode);
                    setSelectedClip(clip);
                  }}
                />
              </div>
            </div>
          </div>
        ) : activeWorkspace === 'FIRST COPY' ? (
          <DeliveryWorkspace
            project={cutx.project}
            jobs={cutxRenderJobs}
            format={exportFormat}
            codec={exportCodec}
            formats={EXPORT_FORMATS}
            codecOptions={exportCodecOptionsForFormat(exportFormat)}
            scope={exportScope}
            outputFolder={exportFolder}
            onFormatChange={setExportFormat}
            onCodecChange={setExportCodec}
            onScopeChange={setExportScope}
            onChooseFolder={handlePickExportFolder}
            onAddJob={handleQueueExport}
            onCancelJob={handleCancelExportJob}
            onPauseJob={(jobId) => handlePauseExportJob(jobId, true)}
            onResumeJob={(jobId) => handlePauseExportJob(jobId, false)}
            onRemoveJob={(jobId) => cutx.actions.removeRenderJob(jobId)}
            onDuplicateJob={handleDuplicateExportJob}
            onMoveJob={handleMoveExportJob}
            onRevealJob={handleRevealPath}
            onRenderAll={handleRenderAllQueuedJobs}
            playheadFrame={cutx.project.timeline.playheadFrame || 0}
            frameRate={cutx.project.timeline.frameRate || 24}
            isPlaying={isPlaying}
            onTogglePlay={() => {
              if (isPlaying || transportRate !== 0) stopCutXTransport();
              else startCutXPlayback(1);
            }}
            onSetPlayhead={seekCutXPlayhead}
            onStepFrame={(delta) => cutx.actions.nudgePlayhead(delta)}
            preview={(
              <PreviewPanel
                isPlaying={isPlaying}
                onTogglePlay={() => {
                  if (isPlaying || transportRate !== 0) stopCutXTransport();
                  else startCutXPlayback(1);
                }}
                onPlayStateChange={(nextPlaying) => {
                  if (nextPlaying) startCutXPlayback(1);
                  else stopCutXTransport();
                }}
                selectedMedia={cutxPreviewMedia}
                preloadMedia={cutxNextPreviewMedia}
                playheadFrame={cutx.project.timeline.playheadFrame || 0}
                frameRate={cutx.project.timeline.frameRate || 24}
                clipStartFrame={cutxActiveTimelineClip?.startFrame || 0}
                activeClipId={cutxActiveTimelineClip?.id || null}
                linkedAudioMedia={cutxPreviewAudioMedia}
                audioMix={cutxAudioMix}
                audioMonitoring={cutx.project.timeline.audio?.monitoring}
                audioClip={cutxActiveAudioTimelineClip}
                videoClip={cutxActiveTimelineClip}
                activeTransition={cutxActiveTransition}
                transitionTargetMedia={cutxTransitionTargetMedia}
                playbackRate={Math.max(0.25, transportRate > 0 ? transportRate : 1)}
                transportRate={transportRate}
                posterThumbnailPath={getThumbnailPath(cutxPreviewMedia?.path, cutxPreviewMedia)}
                viewerRole="timeline"
                onViewerStateChange={handleViewerStateChange}
                onRequestThumbnail={requestMediaThumbnail}
                onAudioAction={handleCutXAudioAction}
                onVideoAction={handleCutXVideoAction}
                hoverScrubEnabled={hoverScrubEnabled}
                onToggleHoverScrub={() => setHoverScrubEnabled((value) => !value)}
              />
            )}
          />
        ) : activeWorkspace === 'rCreatex Ai' ? (
          <WorkspaceErrorBoundary workspaceKey="RealDepth AI">
            <RCreateXAIWorkspace mediaAssets={globalMediaAssets} />
          </WorkspaceErrorBoundary>
        ) : (
          <div className="flex-1 flex items-center justify-center text-[#93a0b2] text-sm bg-[#070b12]">
            {activeWorkspace} Page - Interface Simulated
          </div>
        )}
        </WorkspaceErrorBoundary>
      </div>

      {/* Bottom Workspace Navigation (Resolve Style) */}
      <div className="resolve-footer-nav h-11 flex items-center shrink-0 z-50 px-4 relative">
        <div className="absolute left-4 flex items-center gap-2 min-w-0 text-[#e3e7ee]">
          <img src={cinenoxAppLogo} alt="CiNENOX Production Studio Pro 26" className="h-6 w-6 shrink-0 object-contain" />
          <span className="font-semibold text-[11px] whitespace-nowrap">CiNENOX Production Studio Pro 26</span>
        </div>
        <div className="mx-auto flex justify-center items-center gap-7">
          {workspaces.map((ws) => (
            <button
              key={ws.id}
              onClick={() => setActiveWorkspace(ws.id)}
              className={`resolve-footer-button relative flex h-7 w-10 items-center justify-center ${activeWorkspace === ws.id ? 'is-active' : ''}`}
              title={ws.label}
              aria-label={ws.label}
            >
              <ws.icon size={15} strokeWidth={activeWorkspace === ws.id ? 2.1 : 1.7} />
            </button>
          ))}
        </div>
      </div>
      {realDepthModal?.type === 'install' ? (
        <div className="fixed inset-0 z-[140] bg-black/70 flex items-center justify-center px-4">
          <div className="w-full max-w-[520px] rounded-[10px] border border-[#262d2f] bg-[#111315] text-[#e4ebea] shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#202728]">
              <div className="text-[10px] uppercase tracking-[0.24em] text-[#55ffd0]">Required Model Not Installed</div>
              <div className="mt-2 text-[20px] font-semibold">RealDepth AI needs a model download</div>
            </div>
            <div className="px-5 py-4 space-y-4">
              <div className="rounded-[8px] border border-[#202728] bg-[#0f1214] p-4">
                <div className="text-[10px] text-[#7f8a8c] uppercase tracking-[0.18em]">Model</div>
                <div className="mt-2 text-[14px] font-medium">{realDepthModelById(realDepthModal.modelId)?.displayName || 'RealDepth Model'}</div>
                <div className="mt-3 text-[10px] text-[#7f8a8c] uppercase tracking-[0.18em]">Download Size</div>
                <div className="mt-1 text-[13px]">{realDepthModelById(realDepthModal.modelId)?.sizeLabel || 'Unknown'}</div>
              </div>
            </div>
            <div className="px-5 py-4 border-t border-[#202728] flex items-center justify-end gap-2">
              <button onClick={() => { setRealDepthModal(null); setRealDepthPendingAction(null); }} className="h-8 px-4 text-[#d8dddd]">Cancel</button>
              <button
                onClick={async () => {
                  const pending = realDepthPendingAction;
                  const installed = await handleInstallRealDepthModel(realDepthModal.modelId);
                  if (!installed) return;
                  setRealDepthModal(null);
                  if (pending) {
                    await beginRealDepthAction(pending.taskType, pending.context || {});
                  }
                }}
                className="h-8 px-4 text-[#0b1211] bg-[#d7dcde]"
              >
                Download
              </button>
            </div>
          </div>
        </div>
      ) : null}
      {realDepthModal?.type === 'advisor' ? (
        <div className="fixed inset-0 z-[140] bg-black/70 flex items-center justify-center px-4">
          <div className="w-full max-w-[760px] rounded-[10px] border border-[#262d2f] bg-[#111315] text-[#e4ebea] shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#202728]">
              <div className="text-[10px] uppercase tracking-[0.24em] text-[#55ffd0]">RealDepth AI Advisor</div>
              <div className="mt-2 text-[20px] font-semibold">
                {(realDepthModal.analysis?.warnings || []).length ? 'Your workstation may be too slow for this task.' : 'Choose where this AI task should run.'}
              </div>
            </div>
            <div className="px-5 py-4 grid grid-cols-[1fr_1fr] gap-4">
              <div className="space-y-3">
                <div className="rounded-[8px] border border-[#202728] bg-[#0f1214] p-4">
                  <div className="text-[10px] uppercase tracking-[0.18em] text-[#7f8a8c]">Estimated Local Time</div>
                  <div className="mt-2 text-[18px] font-semibold">{realDepthModal.analysis?.estimates?.localMinutes || '—'} Minutes</div>
                </div>
                <div className="rounded-[8px] border border-[#202728] bg-[#0f1214] p-4">
                  <div className="text-[10px] uppercase tracking-[0.18em] text-[#7f8a8c]">Power Up Time</div>
                  <div className="mt-2 text-[18px] font-semibold">{realDepthModal.analysis?.estimates?.powerUpMinutes || '—'} Minutes</div>
                  <div className="mt-2 text-[10px] text-[#7f8a8c]">Estimated Speed Gain: {Math.max(1, Math.round((Number(realDepthModal.analysis?.estimates?.localMinutes || 1) / Math.max(1, Number(realDepthModal.analysis?.estimates?.powerUpMinutes || 1))) * 10) / 10)}x</div>
                  <div className="mt-1 text-[10px] text-[#7f8a8c]">Node Availability: {realDepthRoutes.powerUp ? 'Ready' : 'Unavailable'}</div>
                </div>
                <div className="rounded-[8px] border border-[#202728] bg-[#0f1214] p-4">
                  <div className="text-[10px] uppercase tracking-[0.18em] text-[#7f8a8c]">Cloud Time</div>
                  <div className="mt-2 text-[18px] font-semibold">{realDepthModal.analysis?.estimates?.cloudMinutes || '—'} Minutes</div>
                  <div className="mt-2 text-[10px] text-[#7f8a8c]">Upload Size: {realDepthSourceMedia?.path ? (realDepthSourceMedia.sizeLabel || realDepthSourceMedia.size || 'Source media') : 'Project dependent'}</div>
                  <div className="mt-1 text-[10px] text-[#7f8a8c]">Estimated Cost: {realDepthRoutes.cloud ? 'Check cloud policy' : 'Unavailable'}</div>
                  <div className="mt-1 text-[10px] text-[#d7c08a]">Privacy Notice: media is never uploaded automatically.</div>
                </div>
              </div>
              <div className="space-y-3">
                {(realDepthModal.analysis?.warnings || []).length ? (
                  <div className="rounded-[8px] border border-[#3a2f1d] bg-[#16120d] p-4 text-[11px] text-[#d7c08a] leading-5">
                    {(realDepthModal.analysis?.warnings || []).join(' ')}
                  </div>
                ) : null}
                <div className="rounded-[8px] border border-[#202728] bg-[#0f1214] p-4 space-y-3">
                  <label className="flex items-start gap-3 text-[11px] text-[#d8dddd]">
                    <input
                      type="checkbox"
                      checked={realDepthRememberChoice}
                      onChange={(event) => setRealDepthRememberChoice(event.target.checked)}
                      className="mt-0.5 accent-[#d7dcde]"
                    />
                    <span>Remember My Choice</span>
                  </label>
                  <div className="grid grid-cols-1 gap-2">
                    <button
                      onClick={async () => {
                        const pending = realDepthPendingAction;
                        const route = 'local';
                        setRealDepthPreferredRoute(route);
                        setRealDepthModal(null);
                        if (pending) await executeRealDepthTask(pending.taskType, route, pending.context || {});
                      }}
                      className="h-9 px-4 text-[#0b1211] bg-[#d7dcde]"
                    >
                      Continue Local
                    </button>
                    <button
                      disabled={!realDepthRoutes.powerUp}
                      onClick={async () => {
                        const pending = realDepthPendingAction;
                        const route = 'powerUp';
                        setRealDepthPreferredRoute(route);
                        setRealDepthModal(null);
                        if (pending) await executeRealDepthTask(pending.taskType, route, pending.context || {});
                      }}
                      className="h-9 px-4 text-[#d8dddd] disabled:opacity-40"
                    >
                      Use Power Up
                    </button>
                    <button
                      disabled={!realDepthRoutes.cloud}
                      onClick={async () => {
                        const pending = realDepthPendingAction;
                        const route = 'cloud';
                        setRealDepthPreferredRoute(route);
                        setRealDepthModal(null);
                        if (pending) await executeRealDepthTask(pending.taskType, route, pending.context || {});
                      }}
                      className="h-9 px-4 text-[#d8dddd] disabled:opacity-40"
                    >
                      Use RealDepth Cloud
                    </button>
                  </div>
                </div>
              </div>
            </div>
            <div className="px-5 py-4 border-t border-[#202728] flex items-center justify-end gap-2">
              <button onClick={() => { setRealDepthModal(null); setRealDepthPendingAction(null); }} className="h-8 px-4 text-[#d8dddd]">Cancel</button>
            </div>
          </div>
        </div>
      ) : null}
      {cutxDragPreview ? (
        <div
          className="pointer-events-none fixed z-[220] select-none"
          style={{
            left: `${cutxDragPreview.x - 88}px`,
            top: `${cutxDragPreview.y - 54}px`,
          }}
        >
          <div className="relative h-[124px] w-[182px]">
            {cutxDragPreview.items.slice(0, 3).map((item, index) => (
              <div
                key={`${item.path || item.name || index}-${index}`}
                className="absolute rounded-[14px] border border-white/10 bg-[#12171f]/95 shadow-[0_14px_32px_rgba(0,0,0,0.44)]"
                style={{
                  left: `${18 + (2 - index) * 10}px`,
                  top: `${14 + (2 - index) * 7}px`,
                  width: `${132 - (2 - index) * 6}px`,
                  height: `${86 - (2 - index) * 5}px`,
                  opacity: index === 2 ? 1 : (index === 1 ? 0.42 : 0.22),
                  transform: `scale(${index === 2 ? 1 : (index === 1 ? 0.965 : 0.93)})`,
                  filter: index === 2 ? 'none' : 'blur(0.15px)',
                }}
              >
                <div className="h-full w-full overflow-hidden rounded-[14px] bg-[#1b222d]">
                  {item.thumbPath ? (
                    <img src={window.cinenoxDesktop?.getMediaUrl?.(item.thumbPath) || item.thumbPath} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <div className={`h-full w-full flex items-center justify-center ${item.isDirectory ? 'bg-[#2e3138] text-[#d7dbe1]' : 'bg-[#27313a] text-[#d7dbe1]'}`}>
                      {item.isDirectory ? <Folder size={28} /> : <Film size={26} />}
                    </div>
                  )}
                </div>
              </div>
            ))}
            <div className="absolute left-[108px] top-[-6px] rounded-full border border-[#79e29a]/50 bg-[#223126]/95 px-3 py-1 text-[10px] font-semibold tracking-[0.08em] text-[#c6f9d3] shadow-[0_10px_24px_rgba(0,0,0,0.35)]">
              {cutxDragPreview.count}
            </div>
            <div className="absolute left-[18px] bottom-[4px] rounded-full border border-white/10 bg-[#11161d]/92 px-3 py-1 text-[10px] font-medium text-[#eef3f6] shadow-[0_8px_20px_rgba(0,0,0,0.32)]">
              {cutxDragPreview.title}
            </div>
          </div>
        </div>
      ) : null}
      {footageDownloadSettingsOpen ? (
        <div className="fixed inset-0 z-[245] flex items-center justify-center bg-black/55" onClick={() => setFootageDownloadSettingsOpen(false)}>
          <div className="w-[560px] overflow-hidden rounded-[12px] border border-[#343946] bg-[#191d26] text-[#eef2f8] shadow-[0_24px_70px_rgba(0,0,0,0.58)]" onClick={(event) => event.stopPropagation()}>
            <div className="flex h-11 items-center justify-between border-b border-[#2a2f3b] px-4">
              <div>
                <div className="text-[12px] font-semibold">Download Path</div>
                <div className="text-[9px] text-[#8f98a8]">Set where browser and cloud downloads are saved</div>
              </div>
              <button
                type="button"
                onClick={() => setFootageDownloadSettingsOpen(false)}
                className="flex h-7 w-7 items-center justify-center rounded-full text-[#aeb6c4] hover:bg-[#252b36] hover:text-white"
              >
                <X size={13} />
              </button>
            </div>
            <div className="space-y-3 p-4">
              {[
                ['browser', 'Internet / rBrowser downloads', footageDownloadLocations?.browserDownloadFolder || 'Loading...'],
                ['cloud', 'Cloud downloads', footageDownloadLocations?.cloudDownloadFolder || 'Loading...'],
              ].map(([kind, label, folder]) => (
                <div key={kind} className="rounded-[8px] bg-[#11161f] p-3 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.06)]">
                  <div className="mb-2 flex items-center justify-between gap-3">
                    <span className="text-[11px] font-semibold text-[#dfe5ef]">{label}</span>
                    <button
                      type="button"
                      onClick={() => chooseFootageDownloadLocation(kind)}
                      className="rounded-[6px] bg-[#2a3140] px-3 py-1.5 text-[10px] font-semibold text-[#dfe5ef] hover:bg-[#343c4d]"
                    >
                      Change
                    </button>
                  </div>
                  <div className="break-all rounded-[6px] bg-[#0d1016] px-3 py-2 font-mono text-[10px] text-[#9ba5b4]">{folder}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}
      {pendingDowanVideoImport ? (
        <div className="fixed inset-0 z-[250] flex items-center justify-center bg-black/65 backdrop-blur-sm" onClick={() => setPendingDowanVideoImport(null)}>
          <div className="w-[430px] overflow-hidden rounded-[16px] border border-white/[0.09] bg-[#202226] text-[#eef2f6] shadow-[0_28px_80px_rgba(0,0,0,0.6)]" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-4">
              <div>
                <div className="text-[13px] font-semibold">Choose video quality</div>
                <div className="mt-0.5 max-w-[330px] truncate text-[10px] text-[#858e99]">{pendingDowanVideoImport.title || 'Dowan video'}</div>
              </div>
              <button
                type="button"
                onClick={() => setPendingDowanVideoImport(null)}
                className="flex h-8 w-8 items-center justify-center rounded-full text-[#9aa2ad] hover:bg-white/[0.06] hover:text-white"
              >
                <X size={15} />
              </button>
            </div>
            <div className="p-5">
              {pendingDowanVideoImport.loadingQualities ? (
                <div className="flex h-[112px] items-center justify-center gap-2 text-[11px] text-[#aeb5bf]">
                  <RefreshCw size={13} className="animate-spin text-[#70d338]" />
                  Checking available video qualities…
                </div>
              ) : pendingDowanVideoImport.availableQualities?.length ? (
                <div className="max-h-[360px] space-y-2 overflow-y-auto pr-1 custom-scrollbar">
                  {pendingDowanVideoImport.qualityError ? (
                    <div className="rounded-[10px] border border-[#f1b24a]/20 bg-[#3a2e18] px-3 py-2 text-[10px] leading-4 text-[#f7d9a0]">
                      {pendingDowanVideoImport.qualityError}
                    </div>
                  ) : null}
                  {pendingDowanVideoImport.availableQualities.map((quality, index) => {
                    const { value, label, height, fallback } = quality;
                    const downloadChoice = async (downloadMode = 'full') => {
                      const downloadRequest = pendingDowanVideoImport;
                      setPendingDowanVideoImport(null);
                      try {
                        await handleDowanMediaImport(
                          downloadRequest,
                          downloadRequest.targetBinId,
                          value,
                          downloadMode,
                        );
                      } catch (error) {
                        window.alert?.(String(error?.message || error));
                      }
                    };
                    const detail = fallback
                      ? 'Fallback resolution option while scan completes'
                      : index === 0
                        ? 'Highest available quality'
                        : height
                          ? `${height}p available`
                          : 'Best available stream';
                    return (
                      <div
                        key={value}
                        className="rounded-[12px] border border-white/[0.06] bg-[#292b30] p-2.5"
                      >
                        <div className="mb-2 flex items-center justify-between gap-2 px-1">
                          <div className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#96a0aa]">Multi options</div>
                          <div className="rounded-full border border-[#70d338]/20 bg-[#70d338]/10 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.14em] text-[#d8f5cb]">
                            {label}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={dowanMediaDownloading || quality.fullAvailable === false}
                          onClick={() => downloadChoice('full')}
                          className="flex w-full items-center justify-between rounded-[9px] border border-[#70d338]/25 bg-[#263024] px-3 py-2.5 text-left transition hover:border-[#70d338]/45 hover:bg-[#2d3829] disabled:cursor-not-allowed disabled:border-white/[0.06] disabled:bg-[#25272c] disabled:opacity-50"
                        >
                          <span>
                            <span className="block text-[13px] font-semibold text-white">Full download</span>
                            <span className="mt-0.5 block text-[9px] text-[#96a0aa]">{detail}</span>
                          </span>
                          <span className="rounded-[7px] bg-[#70d338]/15 px-2 py-1 text-[9px] font-semibold text-[#d8f5cb]">A/V</span>
                        </button>
                        <div className="mt-2 grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            disabled={dowanMediaDownloading || quality.audioAvailable === false}
                            onClick={() => downloadChoice('audio')}
                            className="rounded-[8px] border border-white/[0.07] bg-[#22252b] px-3 py-2 text-[10px] font-semibold text-[#d7dce3] transition hover:border-[#70d338]/35 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            Audio only
                          </button>
                          <button
                            type="button"
                            disabled={dowanMediaDownloading || quality.videoAvailable === false}
                            onClick={() => downloadChoice('video')}
                            className="rounded-[8px] border border-white/[0.07] bg-[#22252b] px-3 py-2 text-[10px] font-semibold text-[#d7dce3] transition hover:border-[#70d338]/35 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            Video only
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="flex min-h-[112px] flex-col items-center justify-center rounded-[10px] bg-[#292b30] px-5 text-center">
                  <div className="text-[11px] font-medium text-[#d7dce3]">No downloadable resolution was detected.</div>
                  <div className="mt-1 text-[9px] leading-4 text-[#858e99]">{pendingDowanVideoImport.qualityError || 'This video may be private, restricted, or unavailable.'}</div>
                  <button
                    type="button"
                    disabled={dowanMediaDownloading}
                    onClick={async () => {
                      const downloadRequest = pendingDowanVideoImport;
                      setPendingDowanVideoImport(null);
                      try {
                        await handleDowanMediaImport(
                          downloadRequest,
                          downloadRequest.targetBinId,
                          'best',
                        );
                      } catch (error) {
                        window.alert?.(String(error?.message || error));
                      }
                    }}
                    className="mt-4 rounded-[10px] border border-[#70d338]/30 bg-[#273124] px-4 py-2 text-[10px] font-semibold text-[#d8f5cb] transition hover:border-[#70d338]/45 hover:bg-[#2f3a2a] disabled:opacity-50"
                  >
                    Download Best
                  </button>
                </div>
              )}
            </div>
            <div className="px-5 pb-4 text-[9px] leading-4 text-[#737c87]">
              Download only media you own or have permission to use.
            </div>
          </div>
        </div>
      ) : null}
      {showSettings && <SettingsModal onClose={() => setShowSettings(false)} onOpenShortcuts={() => setShortcutManagerOpen(true)} />}
      {shortcutManagerOpen ? <ShortcutManager profile={shortcutProfile} onChange={handleShortcutProfileChange} onClose={() => setShortcutManagerOpen(false)} /> : null}
    </div>
  );
}

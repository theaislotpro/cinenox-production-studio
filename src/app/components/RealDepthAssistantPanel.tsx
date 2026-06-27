import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Bot,
  BookOpen,
  Captions,
  Check,
  ChevronDown,
  Cloud,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clapperboard,
  Copy,
  Download,
  ExternalLink,
  LoaderCircle,
  MessageSquarePlus,
  Mic,
  MoreHorizontal,
  Play,
  Plus,
  Puzzle,
  Search,
  Send,
  Upload,
  Square,
  SlidersHorizontal,
  ShoppingBasket,
  Volume2,
  Code2,
  FileVideo2,
  HardDrive,
  ImageIcon,
  Layers3,
  Paperclip,
  Palette,
  RefreshCw,
  Scissors,
  ShieldCheck,
  Wand2,
  Workflow,
  X,
} from 'lucide-react';
import dowanAiLogo from '../../assets/dowan-ai.png';
import { realDepthModelById } from '../../lib/realDepthConfig';
import {
  REALDEPTH_ECOSYSTEM_GROUPS,
  REALDEPTH_ECOSYSTEM_MODULES,
  REALDEPTH_UPDATE_CHANNELS,
  realDepthEcosystemModule,
} from '../../lib/realDepthIndustryEcosystem';

const CHAT_MEMORY_KEY = 'cinenox.realdepth.chat';
const CHAT_ACTIVE_SESSION_KEY = 'cinenox.realdepth.chat.active';
const CHAT_SIDEBAR_WIDTH_KEY = 'cinenox.realdepth.sidebar.width.v2';
const CHAT_SYSTEM_METRICS_KEY = 'cinenox.realdepth.system.metrics';
const DEFAULT_SIDEBAR_WIDTH = 210;
const MIN_SIDEBAR_WIDTH = 150;
const MAX_SIDEBAR_WIDTH = 360;
const DOWAN_MODEL_OPTIONS = [
  { id: 'chat', name: 'Dowan Mini' },
  { id: 'chat-pro', name: 'Dowan Pro' },
  { id: 'chat-max', name: 'Dowan Max' },
];

function projectMemoryKey(baseKey, projectName = 'New Project') {
  const projectId = String(projectName || 'New Project').trim().toLowerCase().replace(/[^a-z0-9\u0B80-\u0BFF]+/g, '-');
  return `${baseKey}.${projectId || 'new-project'}`;
}

function dowanModelIdByName(modelName = '') {
  return DOWAN_MODEL_OPTIONS.find((model) => model.name === modelName)?.id || 'chat';
}

function createSession(projectName = 'New Project') {
  return {
    id: `session_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    title: projectName || 'New Project',
    updatedAt: Date.now(),
    messages: [],
  };
}

function readChatMemory(projectName = 'New Project') {
  try {
    const memoryKey = projectMemoryKey(CHAT_MEMORY_KEY, projectName);
    const activeKey = projectMemoryKey(CHAT_ACTIVE_SESSION_KEY, projectName);
    const rawSessions = window.localStorage?.getItem(memoryKey) || '[]';
    const parsedSessions = JSON.parse(rawSessions);
    const sessions = Array.isArray(parsedSessions)
      ? parsedSessions.filter((session) => session && Array.isArray(session.messages))
      : [];
    if (!sessions.length) {
      const initialSession = createSession(projectName);
      return {
        sessions: [initialSession],
        activeSessionId: initialSession.id,
      };
    }
    const activeSessionId = window.localStorage?.getItem(activeKey) || sessions[0]?.id;
    return {
      sessions,
      activeSessionId,
    };
  } catch {
    const initialSession = createSession(projectName);
    return {
      sessions: [initialSession],
      activeSessionId: initialSession.id,
    };
  }
}

function welcomeMessage() {
  return {
    id: 'welcome',
    role: 'assistant',
    content: 'RealDepth AI ready. Ask about your project, footage, edit, research, or any general question.',
    source: 'system',
  };
}

function buildSessionTitle(messages = [], fallback = 'New Project') {
  const firstUserMessage = messages.find((message) => message.role === 'user')?.content || '';
  const cleaned = String(firstUserMessage).replace(/\s+/g, ' ').trim();
  if (!cleaned) return fallback;
  return cleaned.length > 34 ? `${cleaned.slice(0, 34)}...` : cleaned;
}

function isAssistantInteractiveTarget(eventTarget) {
  if (!(eventTarget instanceof HTMLElement)) return false;
  return Boolean(eventTarget.closest('[data-cnx-text-input="true"], [data-rd-interactive="true"]'));
}

function SystemLoadMeter({ label, value, color, detail = '', active }) {
  const normalizedValue = active ? Math.max(0, Math.min(100, Number(value) || 0)) : 0;
  const needleRotation = -90 + (normalizedValue * 1.8);
  return (
    <div className="flex min-w-0 flex-1 flex-col items-center">
      <svg viewBox="0 0 64 42" className="h-[38px] w-[54px] overflow-visible" aria-label={`${label} ${Math.round(normalizedValue)} percent`}>
        <path d="M8 34 A24 24 0 0 1 56 34" pathLength="100" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="5" strokeLinecap="round" />
        <path
          d="M8 34 A24 24 0 0 1 56 34"
          pathLength="100"
          fill="none"
          stroke={color}
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={`${normalizedValue} 100`}
          style={{ filter: `drop-shadow(0 0 5px ${color})` }}
        />
        <g transform={`rotate(${needleRotation} 32 34)`}>
          <line x1="32" y1="34" x2="32" y2="15" stroke="#eef2f5" strokeWidth="1.5" strokeLinecap="round" />
        </g>
        <circle cx="32" cy="34" r="3" fill={color} />
      </svg>
      <div className="-mt-1 text-[8px] font-semibold tracking-[0.12em] text-[#7f8790]">{label}</div>
      <div className="font-mono text-[11px] font-semibold text-[#eef2f5]">{active ? `${Math.round(normalizedValue)}%` : '--'}</div>
      {active && detail ? <div className="font-mono text-[7px] text-[#737b85]">{detail}</div> : null}
    </div>
  );
}

function SystemLoadWidget({
  metrics,
  busy,
  monitoring,
  onToggleMonitoring,
  externalDisk,
  benchmarkingDisk,
  onBenchmarkDisk,
  aiReady,
  aiAvailable,
  optimizingAi,
  onOptimizeAi,
  height,
  processingMs,
}) {
  const formatMetric = (value, suffix, digits = 1) => monitoring ? `${Number(value || 0).toFixed(digits)}${suffix}` : '--';
  return (
    <div
      className={`w-[336px] rounded-[20px] border bg-[#202226]/95 p-3 shadow-[0_18px_44px_rgba(0,0,0,0.3)] backdrop-blur-xl transition ${
      busy ? 'border-[#70d338]/35 shadow-[0_18px_48px_rgba(63,145,39,0.16)]' : 'border-white/[0.07]'
      }`}
      style={{ height: `${Math.max(122, Number(height) || 122)}px` }}
    >
      <div className="mb-2 flex items-center justify-between">
        <span className="text-[8px] font-semibold tracking-[0.16em] text-[#8a929c]">SYSTEM LOAD</span>
        <button
          type="button"
          onClick={aiReady ? undefined : onOptimizeAi}
          disabled={busy || aiReady || optimizingAi || !aiAvailable}
          className={`rounded-full px-2 py-0.5 text-[7px] font-semibold tracking-[0.08em] ${
            aiReady ? 'bg-[#25372a] text-[#80db91]' : 'bg-[#3a3023] text-[#efbd6c] hover:bg-[#4a3a27] disabled:opacity-60'
          }`}
          title={aiReady ? 'Local AI model connected' : 'Optimize local AI model'}
        >
          {busy ? 'PROCESSING' : aiReady ? 'AI CONNECTED' : !aiAvailable ? 'COMING SOON' : optimizingAi ? 'OPTIMIZING' : 'OPTIMIZE AI'}
        </button>
        <button
          type="button"
          onClick={onToggleMonitoring}
          className={`flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[8px] font-semibold transition ${
            monitoring ? 'bg-[#263728] text-[#70d338]' : 'bg-[#2d2f34] text-[#8c939d] hover:text-white'
          }`}
          title={monitoring ? 'Stop live monitoring' : 'Start live monitoring'}
        >
          <span className={`h-1.5 w-1.5 rounded-full ${monitoring ? 'bg-[#70d338] animate-pulse' : 'bg-[#6f7680]'}`} />
          {monitoring ? 'LIVE' : 'START'}
        </button>
      </div>
      <div className="flex items-stretch">
        <div className="flex w-[174px] items-start gap-1 pr-2">
          <SystemLoadMeter active={monitoring} label="CPU" value={metrics.cpu} color="#70d338" detail={metrics.cpuGHz ? `${metrics.cpuGHz}GHz` : ''} />
          <SystemLoadMeter active={monitoring} label="GPU" value={metrics.gpu} color="#4ed9ff" />
          <SystemLoadMeter active={monitoring} label="RAM" value={metrics.ram} color="#ae7cff" />
        </div>
        <div className="flex min-w-0 flex-1 flex-col justify-center gap-1 border-l border-white/[0.07] pl-3 text-[8px]">
          <div className="flex items-center justify-between gap-2">
            <span className="tracking-[0.1em] text-[#7f8790]">INTERNET</span>
            <span className="font-mono text-[#dfe7ef]">{monitoring ? `↓${metrics.network.downMbps.toFixed(1)} ↑${metrics.network.upMbps.toFixed(1)} Mbps` : '--'}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="tracking-[0.1em] text-[#7f8790]">INT DISK</span>
            <span className="font-mono text-[#dfe7ef]">{formatMetric(metrics.disk.internalMBps, ' MB/s')}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="tracking-[0.1em] text-[#7f8790]">TEMP</span>
            <span className="font-mono text-[#dfe7ef]">{!monitoring ? '--' : metrics.temperatureC == null ? 'N/A' : `${metrics.temperatureC.toFixed(1)}°C`}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="tracking-[0.1em] text-[#7f8790]">AI TIME</span>
            <span className="font-mono text-[#dfe7ef]">{monitoring ? `${(processingMs / 1000).toFixed(1)}s` : '--'}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="tracking-[0.1em] text-[#7f8790]">EXT DISK</span>
            {externalDisk?.readMBps != null ? (
              <button type="button" onClick={onBenchmarkDisk} className="flex max-w-[98px] items-center gap-1 truncate font-mono text-[#a9efbf] hover:text-white" title={externalDisk.path || 'Retest external disk'}>
                <HardDrive size={9} /> R{externalDisk.readMBps} W{externalDisk.writeMBps}
              </button>
            ) : (
              <button
                type="button"
                onClick={onBenchmarkDisk}
                disabled={benchmarkingDisk}
                className="flex h-5 min-h-0 items-center gap-1 rounded-full border border-[#4ed9ff]/25 bg-[#243139] px-2 py-0 text-[8px] font-semibold leading-none text-[#72ddf7] hover:border-[#4ed9ff]/55 hover:text-white disabled:opacity-50"
                style={{ height: 20, minHeight: 20, padding: '0 8px', borderRadius: 9999 }}
              >
                <HardDrive size={9} />
                {benchmarkingDisk ? 'Testing' : 'Test'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function TypewriterReply({ text = '', active = false, onComplete }) {
  const normalizedText = String(text || '');
  const [visibleLength, setVisibleLength] = useState(active ? 0 : normalizedText.length);
  const onCompleteRef = useRef(onComplete);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    if (!active) {
      setVisibleLength(normalizedText.length);
      return undefined;
    }

    let timer = 0;
    let nextLength = 0;
    const charactersPerTick = Math.max(1, Math.ceil(normalizedText.length / 240));

    setVisibleLength(0);
    const typeNextChunk = () => {
      nextLength = Math.min(normalizedText.length, nextLength + charactersPerTick);
      setVisibleLength(nextLength);
      if (nextLength >= normalizedText.length) {
        onCompleteRef.current?.();
        return;
      }
      timer = window.setTimeout(typeNextChunk, 14);
    };

    timer = window.setTimeout(typeNextChunk, 90);
    return () => window.clearTimeout(timer);
  }, [active, normalizedText]);

  return (
    <span>
      {normalizedText.slice(0, visibleLength)}
      {active && visibleLength < normalizedText.length ? (
        <span className="ml-0.5 inline-block h-[1em] w-[2px] animate-pulse bg-[#70d338] align-[-0.12em]" />
      ) : null}
    </span>
  );
}

function youtubeVideoId(video = {}) {
  if (video.videoId) return String(video.videoId);
  try {
    const parsed = new URL(String(video.url || ''));
    if (parsed.hostname.includes('youtu.be')) return parsed.pathname.split('/').filter(Boolean)[0] || '';
    return parsed.searchParams.get('v') || parsed.pathname.match(/\/(?:shorts|embed)\/([^/?]+)/)?.[1] || '';
  } catch {
    return '';
  }
}

function CinenoxVideoPlayer({ video }) {
  const videoId = youtubeVideoId(video);
  const previewUrl = window.cinenoxDesktop?.getVideoPreviewUrl?.(videoId) || '';
  return (
    <div className="aspect-video w-full overflow-hidden bg-black">
      {previewUrl ? (
        <iframe
          key={previewUrl}
          src={previewUrl}
          title={video.title || 'Video preview'}
          className="h-full w-full border-0"
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          referrerPolicy="origin"
        />
      ) : (
        <div className="flex h-full items-center justify-center text-[11px] text-[#7f8790]">Preview unavailable</div>
      )}
    </div>
  );
}

const ECOSYSTEM_ICON_MAP = {
  bot: Bot,
  mic: Mic,
  book: BookOpen,
  search: Search,
  image: ImageIcon,
  clapperboard: Clapperboard,
  scissors: Scissors,
  palette: Palette,
  audio: Volume2,
  captions: Captions,
  workflow: Workflow,
  cloud: Cloud,
  chart: BarChart3,
};

function EcosystemModuleWorkspace({ module, runtimeStatus, onAction }) {
  const Icon = ECOSYSTEM_ICON_MAP[module.icon] || Layers3;
  const isFutureIntegration = module.status === 'Integration Ready';
  const isDisabled = module.status === 'Disabled';
  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-10 pb-10 pt-3 custom-scrollbar">
      <div className="mx-auto w-full max-w-[980px]">
        <div className="overflow-hidden rounded-[24px] bg-[#25262a] shadow-[0_22px_60px_rgba(0,0,0,0.18)]">
          <div className="relative px-8 pb-8 pt-7">
            <div className="absolute inset-x-0 top-0 h-[2px]" style={{ background: `linear-gradient(90deg, transparent, ${module.accent}, transparent)` }} />
            <div className="flex items-start justify-between gap-6">
              <div className="flex min-w-0 items-start gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[15px] bg-white/[0.045]" style={{ color: module.accent }}>
                  <Icon size={23} strokeWidth={1.8} />
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#78808a]">RealDepth Industry AI</div>
                  <h1 className="mt-1 text-[27px] font-semibold tracking-[-0.03em] text-[#f0f2f4]">{module.name}</h1>
                  <p className="mt-2 max-w-[650px] text-[12px] leading-5 text-[#a7adb6]">{module.description}</p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2 rounded-full bg-white/[0.04] px-3 py-1.5 text-[9px] font-semibold uppercase tracking-[0.1em]" style={{ color: isDisabled ? '#9299a2' : module.accent }}>
                <span className="h-1.5 w-1.5 rounded-full" style={{ background: isDisabled ? '#6d737b' : module.accent }} />
                {module.status}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-px bg-white/[0.045] sm:grid-cols-4">
            {module.capabilities.map((capability, index) => (
              <div key={capability} className="min-h-[92px] bg-[#222327] px-5 py-4 transition hover:bg-[#282a2e]">
                <div className="text-[9px] font-medium" style={{ color: module.accent }}>{String(index + 1).padStart(2, '0')}</div>
                <div className="mt-3 text-[11px] font-medium leading-4 text-[#dfe2e6]">{capability}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
          <section className="rounded-[20px] bg-[#242529] p-6">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[9px] font-semibold uppercase tracking-[0.15em] text-[#757d87]">Workspace</div>
                <h2 className="mt-1 text-[16px] font-semibold text-[#e8eaed]">Available actions</h2>
              </div>
              <Icon size={18} style={{ color: module.accent }} />
            </div>
            <div className="mt-5 grid gap-2 sm:grid-cols-2">
              {module.actions.map((action) => (
                <button
                  key={action}
                  type="button"
                  onClick={() => onAction(action)}
                  className="group flex min-h-[48px] items-center justify-between rounded-[12px] bg-[#2b2c30] px-4 text-left text-[11px] font-medium text-[#dfe2e6] transition hover:-translate-y-px hover:bg-[#303237]"
                  style={{ border: 0 }}
                >
                  <span>{action}</span>
                  <ChevronRight size={14} className="text-[#707780] transition group-hover:translate-x-0.5" style={{ color: module.accent }} />
                </button>
              ))}
            </div>
            {isFutureIntegration ? (
              <div className="mt-5 flex items-center gap-3 rounded-[12px] bg-[#202125] px-4 py-3">
                <ShieldCheck size={17} style={{ color: module.accent }} />
                <div>
                  <div className="text-[10px] font-medium text-[#dfe2e6]">Admin publishing connection prepared</div>
                  <div className="mt-0.5 text-[9px] text-[#777f89]">Training workflow remains safely outside the studio app.</div>
                </div>
              </div>
            ) : null}
          </section>

          <section className="rounded-[20px] bg-[#242529] p-6">
            <div className="flex items-center gap-2">
              <RefreshCw size={14} className="text-[#70d338]" />
              <h2 className="text-[13px] font-semibold text-[#e8eaed]">Update Manager</h2>
            </div>
            <div className="mt-4 space-y-3">
              {REALDEPTH_UPDATE_CHANNELS.map((channel) => (
                <div key={channel.id} className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="truncate text-[10px] font-medium text-[#cfd3d8]">{channel.name}</div>
                    <div className="mt-0.5 truncate text-[8px] text-[#686f78]">{channel.status}</div>
                  </div>
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#70d338]" />
                </div>
              ))}
            </div>
            <div className="mt-5 border-t border-white/[0.055] pt-4 text-[9px] leading-4 text-[#777f89]">
              {runtimeStatus?.platforms?.join(' • ') || 'Windows • macOS • Linux'}<br />
              Low-memory startup profile enabled.
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

export function RealDepthAssistantPanel({
  mode = 'chat',
  projectContext = {},
  onOpenWebSearch,
  onSaveAnswer,
  onDownloadMedia,
}) {
  const projectName = projectContext?.project?.name || projectContext?.projectName || 'New Project';
  const initialMemory = useMemo(() => readChatMemory(projectName), [projectName]);
  const [sessions, setSessions] = useState(initialMemory.sessions);
  const [activeSessionId, setActiveSessionId] = useState(initialMemory.activeSessionId);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [session, setSession] = useState(null);
  const [voiceActive, setVoiceActive] = useState(false);
  const [voiceError, setVoiceError] = useState('');
  const [whisperModel, setWhisperModel] = useState('tiny');
  const [continuousVoice, setContinuousVoice] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [installProgress, setInstallProgress] = useState(0);
  const [installStatus, setInstallStatus] = useState('');
  const [landingMode, setLandingMode] = useState('chat');
  const [activeComposerMode, setActiveComposerMode] = useState('Flash');
  const [selectedModel, setSelectedModel] = useState('Dowan Mini');
  const [modelMenuOpen, setModelMenuOpen] = useState(false);
  const [selectedEcosystemModuleId, setSelectedEcosystemModuleId] = useState('ai-core');
  const [expandedEcosystemGroupId, setExpandedEcosystemGroupId] = useState('core');
  const [ecosystemRuntimeStatus, setEcosystemRuntimeStatus] = useState(null);
  const [systemDisplayName, setSystemDisplayName] = useState('User');
  const selectedModelId = dowanModelIdByName(selectedModel);
  const selectedModelDefinition = realDepthModelById(selectedModelId);
  const selectedEcosystemModule = realDepthEcosystemModule(selectedEcosystemModuleId);
  const [sidebarWidth, setSidebarWidth] = useState(() => {
    const storedWidth = Number(window.localStorage?.getItem(CHAT_SIDEBAR_WIDTH_KEY));
    return Number.isFinite(storedWidth)
      ? Math.max(MIN_SIDEBAR_WIDTH, Math.min(MAX_SIDEBAR_WIDTH, storedWidth))
      : DEFAULT_SIDEBAR_WIDTH;
  });
  const [attachments, setAttachments] = useState([]);
  const [isAttachmentDragActive, setIsAttachmentDragActive] = useState(false);
  const [systemMetrics, setSystemMetrics] = useState(() => {
    const fallback = {
      cpu: 0,
      cpuGHz: 0,
      gpu: 0,
      ram: 0,
      temperatureC: null,
      network: { downMbps: 0, upMbps: 0 },
      disk: { internalMBps: 0 },
    };
    try {
      const stored = JSON.parse(window.localStorage?.getItem(CHAT_SYSTEM_METRICS_KEY) || 'null');
      return stored ? { ...fallback, ...stored } : fallback;
    } catch {
      return fallback;
    }
  });
  const [monitoringSystem, setMonitoringSystem] = useState(false);
  const [externalDiskResult, setExternalDiskResult] = useState(null);
  const [benchmarkingDisk, setBenchmarkingDisk] = useState(false);
  const [composerHeight, setComposerHeight] = useState(122);
  const [processingMs, setProcessingMs] = useState(0);
  const [copiedMessageId, setCopiedMessageId] = useState('');
  const [selectedImage, setSelectedImage] = useState(null);
  const [selectedVideo, setSelectedVideo] = useState(null);
  const [videoDownloadMode, setVideoDownloadMode] = useState('');
  const [mediaGallery, setMediaGallery] = useState(null);
  const [quickWidgetOpen, setQuickWidgetOpen] = useState(false);
  const scrollRef = useRef(null);
  const recognitionRef = useRef(null);
  const voiceRecorderRef = useRef(null);
  const voiceStreamRef = useRef(null);
  const attachmentInputRef = useRef(null);
  const composerFormRef = useRef(null);
  const processingStartedAtRef = useRef(0);
  const modelMenuRef = useRef(null);
  const continuousVoiceRef = useRef(false);

  const activeSession = useMemo(
    () => sessions.find((item) => item.id === activeSessionId) || sessions[0] || createSession(projectName),
    [activeSessionId, projectName, sessions],
  );
  const messages = activeSession?.messages?.length ? activeSession.messages : [];
  const visibleMessages = messages.length ? messages : [welcomeMessage()];
  const hasConversation = visibleMessages.some((message) => message.role === 'user');

  useEffect(() => {
    if (!sessions.length) {
      const nextSession = createSession(projectName);
      setSessions([nextSession]);
      setActiveSessionId(nextSession.id);
    }
  }, [projectName, sessions]);

  useEffect(() => {
    continuousVoiceRef.current = continuousVoice;
  }, [continuousVoice]);

  useEffect(() => {
    let active = true;
    window.cinenoxDesktop?.realDepthEcosystemStatus?.().then((result) => {
      if (active && !result?.canceled) setEcosystemRuntimeStatus(result);
    }).catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    window.cinenoxDesktop?.getSystemProfile?.().then((result) => {
      if (active && !result?.canceled && result?.displayName) {
        setSystemDisplayName(String(result.displayName));
      }
    }).catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedImage && !selectedVideo && !mediaGallery) return undefined;
    const closeOnEscape = (event) => {
      if (event.key !== 'Escape') return;
      setSelectedImage(null);
      setSelectedVideo(null);
      setMediaGallery(null);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [mediaGallery, selectedImage, selectedVideo]);

  useEffect(() => {
    let active = true;
    window.cinenoxDesktop?.realDepthSession?.({ open: true, modelId: selectedModelId }).then((result) => {
      if (active && !result?.canceled) setSession(result);
    }).catch(() => {});
    return () => {
      active = false;
    };
  }, [selectedModelId]);

  useEffect(() => () => {
    recognitionRef.current?.stop?.();
    if (voiceRecorderRef.current?.state === 'recording') voiceRecorderRef.current.stop();
    voiceStreamRef.current?.getTracks?.().forEach((track) => track.stop());
    window.speechSynthesis?.cancel?.();
    window.cinenoxDesktop?.realDepthSession?.({ open: false, modelId: selectedModelId }).catch(() => {});
  }, [selectedModelId]);

  useEffect(() => {
    if (!window.cinenoxDesktop?.onRealDepthEvent) return undefined;
    return window.cinenoxDesktop.onRealDepthEvent((event) => {
      if (!installing || (event?.eventType !== 'model' && event?.type !== 'model' && event?.type !== 'progress')) return;
      if (Number.isFinite(Number(event?.progress))) {
        setInstallProgress(Math.max(1, Math.min(100, Math.round(Number(event.progress)))));
      } else {
        setInstallProgress((current) => Math.min(92, Math.max(4, current + 2)));
      }
      setInstallStatus(event?.message || event?.status || 'Optimizing your AI');
    });
  }, [installing]);

  useEffect(() => {
    try {
      const memoryKey = projectMemoryKey(CHAT_MEMORY_KEY, projectName);
      const activeKey = projectMemoryKey(CHAT_ACTIVE_SESSION_KEY, projectName);
      window.localStorage?.setItem(memoryKey, JSON.stringify(sessions.slice(-18)));
      if (activeSessionId) window.localStorage?.setItem(activeKey, activeSessionId);
    } catch {
      // Chat memory is best-effort.
    }
  }, [activeSessionId, projectName, sessions]);

  useEffect(() => {
    window.requestAnimationFrame(() => {
      if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    });
  }, [visibleMessages]);

  useEffect(() => {
    try {
      window.localStorage?.setItem(CHAT_SIDEBAR_WIDTH_KEY, String(sidebarWidth));
    } catch {
      // Sidebar width memory is best-effort.
    }
  }, [sidebarWidth]);

  useEffect(() => {
    let active = true;
    let timer = 0;
    const refreshMetrics = async () => {
      try {
        const nextMetrics = await window.cinenoxDesktop?.getLiveSystemMetrics?.();
        if (active && nextMetrics && !nextMetrics.canceled) {
          setSystemMetrics({
            cpu: Number(nextMetrics.cpu) || 0,
            cpuGHz: Number(nextMetrics.cpuGHz) || 0,
            gpu: Number(nextMetrics.gpu) || 0,
            ram: Number(nextMetrics.ram) || 0,
            temperatureC: Number.isFinite(Number(nextMetrics.temperature?.celsius))
              ? Number(nextMetrics.temperature.celsius)
              : null,
            network: {
              downMbps: Number(nextMetrics.network?.downMbps) || 0,
              upMbps: Number(nextMetrics.network?.upMbps) || 0,
            },
            disk: {
              internalMBps: Number(nextMetrics.disk?.internalMBps) || 0,
            },
          });
        }
      } catch {
        // Keep the last valid sample when a system probe is unavailable.
      }
      if (active) timer = window.setTimeout(refreshMetrics, busy ? 900 : 1500);
    };
    refreshMetrics();
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [busy, monitoringSystem]);

  useEffect(() => {
    try {
      window.localStorage?.setItem(CHAT_SYSTEM_METRICS_KEY, JSON.stringify(systemMetrics));
    } catch {
      // Last metrics memory is best-effort.
    }
  }, [systemMetrics]);

  useEffect(() => {
    if (!modelMenuOpen) return undefined;
    const closeMenu = (event) => {
      if (!modelMenuRef.current?.contains(event.target)) setModelMenuOpen(false);
    };
    window.addEventListener('pointerdown', closeMenu);
    return () => window.removeEventListener('pointerdown', closeMenu);
  }, [modelMenuOpen]);

  useEffect(() => {
    if (!busy || !processingStartedAtRef.current) return undefined;
    const updateElapsed = () => setProcessingMs(performance.now() - processingStartedAtRef.current);
    const timer = window.setInterval(updateElapsed, 100);
    updateElapsed();
    return () => window.clearInterval(timer);
  }, [busy]);

  useEffect(() => {
    const form = composerFormRef.current;
    if (!form || typeof ResizeObserver === 'undefined') return undefined;
    const syncHeight = () => setComposerHeight(Math.round(form.getBoundingClientRect().height));
    const observer = new ResizeObserver(syncHeight);
    observer.observe(form);
    syncHeight();
    return () => observer.disconnect();
  }, []);

  const benchmarkExternalDisk = async () => {
    if (benchmarkingDisk || !window.cinenoxDesktop?.pickDiskBenchmarkFolder) return;
    const selection = await window.cinenoxDesktop.pickDiskBenchmarkFolder();
    if (selection?.canceled || !selection?.folderPath) return;
    setBenchmarkingDisk(true);
    try {
      const result = await window.cinenoxDesktop.benchmarkDiskSpeed(selection.folderPath);
      if (!result?.canceled) setExternalDiskResult(result);
      else setExternalDiskResult({ path: selection.folderPath, error: result?.error || 'Disk test failed' });
    } finally {
      setBenchmarkingDisk(false);
    }
  };

  const beginSidebarResize = (event) => {
    event.preventDefault();
    const startX = event.clientX;
    const startWidth = sidebarWidth;
    const onPointerMove = (moveEvent) => {
      const nextWidth = startWidth + (moveEvent.clientX - startX);
      setSidebarWidth(Math.max(MIN_SIDEBAR_WIDTH, Math.min(MAX_SIDEBAR_WIDTH, nextWidth)));
    };
    const stopResize = () => {
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', stopResize);
      window.removeEventListener('pointercancel', stopResize);
    };
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', stopResize);
    window.addEventListener('pointercancel', stopResize);
  };

  const appendAttachments = (items = []) => {
    const normalized = items
      .filter(Boolean)
      .map((item, index) => ({
        id: item.id || item.path || `${item.name || 'footage'}_${Date.now()}_${index}`,
        name: item.name || String(item.path || '').split('/').pop() || 'Footage',
        path: item.path || '',
        kind: item.kind || item.type || 'media',
        size: Number(item.size) || 0,
        previewUrl: item.previewUrl || '',
      }));
    setAttachments((current) => {
      const seen = new Set(current.map((item) => item.path || item.name));
      return [...current, ...normalized.filter((item) => {
        const key = item.path || item.name;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })].slice(0, 12);
    });
  };

  const handleAttachmentFiles = (files = []) => {
    appendAttachments(Array.from(files).map((file) => ({
      name: file.name,
      path: window.cinenoxDesktop?.getPathForFile?.(file) || file.path || '',
      kind: file.type || 'media',
      size: file.size,
      previewUrl: URL.createObjectURL(file),
    })));
  };

  const readDragPayload = (dataTransfer) => {
    const files = Array.from(dataTransfer?.files || []);
    if (files.length) {
      handleAttachmentFiles(files);
      return;
    }
    const payloadTypes = [
      'application/x-cinenox-local-media-files',
      'application/x-cutx-storage-entries',
    ];
    for (const payloadType of payloadTypes) {
      try {
        const payload = JSON.parse(dataTransfer?.getData(payloadType) || '{}');
        const items = payload.files || payload.entries || [];
        if (items.length) {
          appendAttachments(items);
          return;
        }
      } catch {
        // Try the next supported drag payload.
      }
    }
    try {
      const media = JSON.parse(dataTransfer?.getData('application/x-cinenox-media') || '{}');
      if (media?.assetId || media?.name) appendAttachments([{ ...media, id: media.assetId }]);
    } catch {
      // Unsupported drops are ignored.
    }
  };

  const patchActiveSession = (updater) => {
    setSessions((current) => current.map((entry) => {
      if (entry.id !== activeSession.id) return entry;
      const nextEntry = typeof updater === 'function' ? updater(entry) : updater;
      const normalizedMessages = Array.isArray(nextEntry.messages) ? nextEntry.messages : [];
      return {
        ...entry,
        ...nextEntry,
        messages: normalizedMessages,
        title: buildSessionTitle(normalizedMessages, nextEntry.title || entry.title || projectName),
        updatedAt: Date.now(),
      };
    }));
  };

  const createNewSession = () => {
    const nextSession = createSession(projectName);
    setSessions((current) => [nextSession, ...current].slice(0, 18));
    setActiveSessionId(nextSession.id);
    setInput('');
    setBusy(false);
  };

  const speak = async (text) => {
    if (!text) return;
    try {
      const result = await window.cinenoxDesktop?.realDepthSpeak?.({ text });
      if (!result?.canceled && result?.audioBytes) {
        const blob = new Blob([new Uint8Array(result.audioBytes)], { type: result.mimeType || 'audio/wav' });
        const audioUrl = URL.createObjectURL(blob);
        const audio = new Audio(audioUrl);
        audio.onended = () => URL.revokeObjectURL(audioUrl);
        await audio.play();
        return;
      }
    } catch {
      // Fall through to the system voice when Piper is unavailable.
    }
    if (!window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.96;
    window.speechSynthesis.speak(utterance);
  };

  const copyReply = async (message) => {
    const text = String(message?.content || '');
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      textarea.remove();
    }
    setCopiedMessageId(message.id);
    window.setTimeout(() => {
      setCopiedMessageId((current) => current === message.id ? '' : current);
    }, 1600);
  };

  const finishReplyTyping = (messageId) => {
    patchActiveSession((entry) => ({
      ...entry,
      messages: entry.messages.map((message) => (
        message.id === messageId ? { ...message, typing: false } : message
      )),
    }));
  };

  const submitQuestion = async (rawQuestion = input) => {
    const question = String(rawQuestion || '').trim();
    if (!question || busy || !activeSession?.id) return;
    const submittedAttachments = attachments.map((item) => ({ ...item }));
    const userMessage = {
      id: `user_${Date.now()}`,
      role: 'user',
      content: question,
      attachments: submittedAttachments,
    };
    const nextMessages = [...messages, userMessage];
    patchActiveSession({ ...activeSession, messages: nextMessages });
    setInput('');
    setAttachments([]);
    processingStartedAtRef.current = performance.now();
    setProcessingMs(0);
    setMonitoringSystem(true);
    setBusy(true);
    try {
      const result = await window.cinenoxDesktop?.realDepthChat?.({
        question,
        modelId: selectedModelId,
        messages: nextMessages.map(({ role, content }) => ({ role, content })),
        context: {
          ...projectContext,
          attachments: submittedAttachments,
          selectedModel,
        },
      });
      const answer = result?.canceled
        ? (result?.error || 'RealDepth AI could not complete this request.')
        : (result?.answer || 'No answer was returned.');
      const assistantMessage = {
        id: `assistant_${Date.now()}`,
        role: 'assistant',
        content: answer,
        source: result?.source || 'local',
        model: result?.model || selectedModel,
        searchUrl: result?.searchUrl || '',
        results: result?.results || [],
        images: result?.images || [],
        videos: result?.videos || [],
        query: question,
        requiresModel: Boolean(result?.requiresModel),
        typing: true,
      };
      patchActiveSession((entry) => ({
        ...entry,
        messages: [...nextMessages, assistantMessage],
      }));
      if ((mode === 'voice' || continuousVoiceRef.current) && !result?.canceled) await speak(answer);
    } catch (error) {
      patchActiveSession((entry) => ({
        ...entry,
        messages: [...nextMessages, {
          id: `error_${Date.now()}`,
          role: 'assistant',
          content: `RealDepth AI is temporarily unavailable. ${String(error?.message || error)}`,
          source: 'error',
          typing: true,
        }],
      }));
    } finally {
      if (processingStartedAtRef.current) {
        setProcessingMs(performance.now() - processingStartedAtRef.current);
      }
      setBusy(false);
    }
  };

  const handleVoiceCommand = (transcript = '') => {
    const command = String(transcript || '').trim().toLowerCase();
    if (!command) return false;
    if (/(stop listening|stop voice|கேட்பதை நிறுத்து|குரலை நிறுத்து|सुनना बंद|آواز بند)/i.test(command)) {
      continuousVoiceRef.current = false;
      setContinuousVoice(false);
      setVoiceActive(false);
      return true;
    }
    if (/(new chat|புதிய chat|புதிய சேட்|नया चैट|نئی چیٹ)/i.test(command)) {
      createNewSession();
      return true;
    }
    if (/(start monitoring|start live|லைவ் தொடங்கு|மானிட்டரிங் தொடங்கு|लाइव शुरू)/i.test(command)) {
      setMonitoringSystem(true);
      return true;
    }
    if (/(stop monitoring|stop live|லைவ் நிறுத்து|மானிட்டரிங் நிறுத்து|लाइव बंद)/i.test(command)) {
      setMonitoringSystem(false);
      return true;
    }
    return false;
  };

  const startVoice = async () => {
    setVoiceError('');
    if (window.cinenoxDesktop?.realDepthTranscribeVoice && navigator.mediaDevices?.getUserMedia && window.MediaRecorder) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const preferredMimeType = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus']
          .find((mimeType) => MediaRecorder.isTypeSupported(mimeType)) || '';
        const recorder = new MediaRecorder(stream, preferredMimeType ? { mimeType: preferredMimeType } : undefined);
        const chunks = [];
        voiceStreamRef.current = stream;
        voiceRecorderRef.current = recorder;
        recorder.ondataavailable = (event) => {
          if (event.data?.size) chunks.push(event.data);
        };
        recorder.onerror = (event) => {
          setVoiceError(event?.error?.message || 'Voice recording failed.');
          setVoiceActive(false);
        };
        recorder.onstop = async () => {
          setVoiceActive(false);
          stream.getTracks().forEach((track) => track.stop());
          voiceStreamRef.current = null;
          voiceRecorderRef.current = null;
          if (!chunks.length) return;
          try {
            const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
            const audioBytes = new Uint8Array(await blob.arrayBuffer());
            const result = await window.cinenoxDesktop.realDepthTranscribeVoice({
              audioBytes,
              mimeType: blob.type,
              whisperModel,
            });
            if (result?.canceled || !result?.text) {
              setVoiceError(result?.error || 'Voice recognition did not return speech text.');
              return;
            }
            setInput(result.text);
            const commandHandled = handleVoiceCommand(result.text);
            if (!commandHandled) await submitQuestion(result.text);
            if (continuousVoiceRef.current) {
              window.setTimeout(() => startVoice(), 450);
            }
          } catch (error) {
            setVoiceError(String(error?.message || error || 'Voice transcription failed.'));
          }
        };
        recorder.start(250);
        setVoiceActive(true);
        return;
      } catch (error) {
        setVoiceError(String(error?.message || error || 'Microphone access failed.'));
      }
    }
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) {
      setVoiceError('Voice recognition is unavailable on this system.');
      return;
    }
    const recognition = new Recognition();
    recognition.continuous = continuousVoiceRef.current;
    recognition.interimResults = true;
    recognition.lang = navigator.language || 'en-US';
    recognition.onstart = () => setVoiceActive(true);
    recognition.onend = () => {
      setVoiceActive(false);
      if (continuousVoiceRef.current) window.setTimeout(() => startVoice(), 450);
    };
    recognition.onerror = (event) => {
      setVoiceActive(false);
      setVoiceError(event?.error || 'Voice input failed.');
    };
    recognition.onresult = (event) => {
      const transcript = Array.from(event.results || [])
        .map((result) => result[0]?.transcript || '')
        .join(' ')
        .trim();
      setInput(transcript);
      const finalResult = Array.from(event.results || []).some((result) => result.isFinal);
      if (finalResult && transcript && !handleVoiceCommand(transcript)) submitQuestion(transcript);
    };
    recognitionRef.current = recognition;
    recognition.start();
  };

  const stopVoice = () => {
    continuousVoiceRef.current = false;
    setContinuousVoice(false);
    if (voiceRecorderRef.current?.state === 'recording') {
      voiceRecorderRef.current.stop();
      return;
    }
    recognitionRef.current?.stop?.();
    setVoiceActive(false);
  };

  const installLocalModel = async (targetModelId = selectedModelId) => {
    if (!window.cinenoxDesktop?.realDepthInstallModel || installing) return;
    setInstalling(true);
    setInstallProgress(2);
    setInstallStatus('Preparing optimized AI system');
    setVoiceError('');
    try {
      const result = await window.cinenoxDesktop.realDepthInstallModel({ modelId: targetModelId });
      if (result?.canceled) {
        setVoiceError(result?.error || 'AI optimization failed.');
      } else {
        setInstallProgress(100);
        setInstallStatus('AI optimization complete');
        const nextSession = await window.cinenoxDesktop.realDepthSession?.({ open: true, modelId: targetModelId });
        if (!nextSession?.canceled) setSession(nextSession);
      }
    } finally {
      window.setTimeout(() => setInstalling(false), 700);
    }
  };

  const openEcosystemActionInAssistant = (action = '') => {
    const prompt = `${selectedEcosystemModule.name}: ${action}`;
    setSelectedEcosystemModuleId('ai-core');
    setExpandedEcosystemGroupId('core');
    setLandingMode('chat');
    setInput(prompt);
    window.setTimeout(() => composerFormRef.current?.querySelector('textarea')?.focus(), 0);
  };

  const downloadSelectedVideoMedia = async (downloadType = 'video') => {
    if (!selectedVideo?.url || videoDownloadMode) return;
    setVideoDownloadMode(downloadType);
    try {
      if (onDownloadMedia) {
        const downloadPromise = onDownloadMedia({
          ...selectedVideo,
          type: downloadType,
          modelName: selectedVideo.modelName || selectedModel,
          sequence: `${Date.now()}`,
        });
        setSelectedVideo(null);
        await downloadPromise;
      } else {
        const downloadPromise = window.cinenoxDesktop?.downloadDowanMedia?.({
          type: downloadType,
          url: selectedVideo.url,
          title: selectedVideo.title || '',
          sequence: `${Date.now()}`,
          quality: 'best',
          transferId: `dowan_${downloadType}_${Date.now()}`,
        });
        setSelectedVideo(null);
        const result = await downloadPromise;
        if (result?.canceled) throw new Error(result?.error || 'Download failed.');
      }
    } catch (error) {
      setVoiceError(String(error?.message || error || 'Download failed.'));
    } finally {
      setVideoDownloadMode('');
    }
  };

  const promptSuggestions = [
    'Why is playback lagging?',
    "Why can't I trim the selected clip?",
    'Review the current project',
  ];

  const composerModes = ['Flash', 'Code Master', 'Story Teller', 'Idea Machine'];
  const controlItems = [
    { name: 'Premium Plans', icon: Wand2 },
    { name: 'API Access', icon: Code2 },
    { name: 'Settings', icon: SlidersHorizontal },
  ];
  const composer = (
    <div className="relative w-full max-w-[752px]" data-rd-interactive="true">
      <form
        ref={composerFormRef}
        onSubmit={(event) => {
          event.preventDefault();
          submitQuestion();
        }}
        onDragEnter={(event) => {
          event.preventDefault();
          setIsAttachmentDragActive(true);
        }}
        onDragOver={(event) => {
          event.preventDefault();
          event.dataTransfer.dropEffect = String(event.dataTransfer.effectAllowed || '').toLowerCase().includes('move') ? 'move' : 'copy';
          setIsAttachmentDragActive(true);
        }}
        onDragLeave={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setIsAttachmentDragActive(false);
        }}
        onDrop={(event) => {
          event.preventDefault();
          event.stopPropagation();
          setIsAttachmentDragActive(false);
          readDragPayload(event.dataTransfer);
        }}
        className={`min-h-[122px] overflow-visible rounded-[27px] border-0 bg-[#25262a] shadow-[0_18px_44px_rgba(0,0,0,0.18)] transition-colors ${
          isAttachmentDragActive ? 'bg-[#293027]' : ''
        }`}
      >
        <input
          ref={attachmentInputRef}
          type="file"
          multiple
          accept="video/*,audio/*,image/*"
          className="hidden"
          onChange={(event) => {
            handleAttachmentFiles(event.target.files || []);
            event.target.value = '';
          }}
        />
        <div className="flex items-center gap-2.5 px-7 pb-3 pt-5">
          <button
            type="button"
            onClick={() => attachmentInputRef.current?.click()}
            className="flex h-7 w-7 shrink-0 items-center justify-center text-[#d8dde5] transition hover:text-[#70d338]"
            style={{ border: 0, borderRadius: 0, background: 'transparent' }}
            title="Attach footage"
          >
            <Paperclip size={18} strokeWidth={1.8} />
          </button>
          <textarea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              event.stopPropagation();
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                submitQuestion();
              }
            }}
            onFocus={(event) => event.stopPropagation()}
            data-cnx-text-input="true"
            placeholder={mode === 'voice' ? 'Chat with the AI assistant...' : 'Chat with the AI assistant...'}
            rows={1}
            className="min-h-7 max-h-16 flex-1 resize-none bg-transparent py-1 text-[13px] font-normal leading-5 text-[#eef2f7] outline-none placeholder:text-[#888d96]"
            style={{ border: 0, background: 'transparent', boxShadow: 'none' }}
          />
          <button
            type="button"
            onClick={() => (voiceActive ? stopVoice() : startVoice())}
            className={`flex h-8 w-8 shrink-0 items-center justify-center transition ${
              voiceActive ? 'text-[#ef7474]' : 'text-[#c3c6cb] hover:text-white'
            }`}
            style={{ border: 0, borderRadius: 0, background: 'transparent' }}
            title={continuousVoice ? 'Continuous listening' : `Push to talk • ${whisperModel === 'base' ? 'Quality' : 'Fast'}`}
          >
            {voiceActive ? <Square size={12} /> : <Mic size={17} strokeWidth={1.8} />}
          </button>
          <button
            type="button"
            onClick={() => onOpenWebSearch?.('https://www.google.com/search?q=AI+reference+ideas')}
            className="flex h-8 w-8 shrink-0 items-center justify-center text-[#c3c6cb] transition hover:text-white"
            style={{ border: 0, borderRadius: 0, background: 'transparent' }}
            title="Search references"
          >
            <Upload size={17} strokeWidth={1.8} />
          </button>
          <button
            type="submit"
            disabled={!input.trim() || busy}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#314827] text-[#6bd43d] transition hover:bg-[#39562c] hover:text-[#7be54a] disabled:opacity-45"
            style={{ border: 0, borderRadius: 9999, background: '#314827', color: '#6bd43d' }}
            title="Send"
          >
            {busy ? <LoaderCircle size={15} className="animate-spin" /> : <Send size={19} strokeWidth={1.8} />}
          </button>
        </div>
        <div className="px-7">
          {attachments.length ? (
            <div className="mb-1 flex max-h-[64px] flex-wrap gap-1.5 overflow-y-auto px-1 custom-scrollbar">
              {attachments.map((attachment) => (
                <div key={attachment.id} className="group relative h-10 w-14 overflow-hidden rounded-[7px] bg-[#1b1c1f]">
                  {attachment.previewUrl || attachment.path ? (
                    String(attachment.kind || '').startsWith('video') || String(attachment.kind || '').includes('video') ? (
                      <video
                        src={attachment.previewUrl || window.cinenoxDesktop?.getMediaUrl?.(attachment.path) || attachment.path}
                        className="h-full w-full bg-black object-cover"
                        muted
                        preload="metadata"
                      />
                    ) : (
                      <img
                        src={attachment.previewUrl || window.cinenoxDesktop?.getMediaUrl?.(attachment.path) || attachment.path}
                        alt=""
                        className="h-full w-full bg-black object-cover"
                      />
                    )
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-[#70d338]"><FileVideo2 size={15} /></div>
                  )}
                  <button
                    type="button"
                    onClick={() => setAttachments((current) => current.filter((item) => item.id !== attachment.id))}
                    className="absolute right-0.5 top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-black/65 text-white opacity-0 transition group-hover:opacity-100"
                    title="Remove footage"
                  >
                    <X size={10} />
                  </button>
                </div>
              ))}
            </div>
          ) : null}
        </div>
        <div className="flex items-center gap-6 px-7 pb-5 pt-0.5 text-[11px] text-[#d5dbe5]">
          {composerModes.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => {
                setActiveComposerMode(item);
                setLandingMode(item === 'Story Teller' || item === 'Idea Machine' ? 'content' : 'chat');
              }}
              className={`rounded-full font-medium transition ${
                activeComposerMode === item
                  ? 'bg-[#304624] px-4 py-2 text-[#77dc43]'
                  : 'px-0 py-2 text-[#e0e1e4] hover:text-white'
              }`}
              style={{
                border: 0,
                borderRadius: 9999,
                background: activeComposerMode === item ? '#304624' : 'transparent',
                color: activeComposerMode === item ? '#77dc43' : '#e0e1e4',
              }}
            >
              {item}
            </button>
          ))}
          <div ref={modelMenuRef} className="relative ml-auto">
            <button
              type="button"
              onClick={() => setModelMenuOpen((current) => !current)}
              className="flex h-7 min-h-0 items-center gap-1.5 rounded-full bg-[#303136] px-3 text-[9px] font-medium text-[#d7d9dd] transition hover:bg-[#383a3f] hover:text-white"
              style={{ height: 28, minHeight: 28, borderRadius: 9999 }}
              title="Choose Dowan model"
            >
              <span>{selectedModel}</span>
              <ChevronUp size={11} className={`transition-transform ${modelMenuOpen ? 'rotate-180' : ''}`} />
            </button>
            {modelMenuOpen ? (
              <div className="absolute bottom-[calc(100%+8px)] right-0 z-30 w-[224px] rounded-[12px] border border-white/10 bg-[#2c2d30]/98 p-2.5 shadow-[0_18px_48px_rgba(0,0,0,0.5)] backdrop-blur-xl">
                <div className="px-1 pb-1.5 text-[8px] font-semibold tracking-[0.14em] text-[#858b94]">DOWAN MODELS</div>
                <div>
                  {DOWAN_MODEL_OPTIONS.map((model) => (
                    <button
                      key={model.id}
                      type="button"
                      onClick={() => {
                        setSelectedModel(model.name);
                        setModelMenuOpen(false);
                        const modelStatus = session?.models?.find((item) => item.id === model.id);
                        if (modelStatus?.available !== false && !modelStatus?.installed) {
                          window.setTimeout(() => installLocalModel(model.id), 0);
                        }
                      }}
                      className={`flex h-7 w-full items-center justify-between rounded-[7px] px-2 text-left text-[10px] transition ${
                        selectedModel === model.name ? 'text-[#83dc58]' : 'text-[#c8cbd0] hover:text-white'
                      }`}
                      style={{ border: 0, background: 'transparent', boxShadow: 'none', borderRadius: 7 }}
                    >
                      <span>{model.name}</span>
                      <span className="flex items-center gap-1.5">
                        {session?.models?.find((item) => item.id === model.id)?.installed ? (
                          <span className="text-[7px] uppercase tracking-[0.08em] text-[#70d338]">Ready</span>
                        ) : session?.models?.find((item) => item.id === model.id)?.available === false ? (
                          <span className="text-[7px] uppercase tracking-[0.08em] text-[#777d86]">Soon</span>
                        ) : (
                          <span className="text-[7px] uppercase tracking-[0.08em] text-[#efbd6c]">Install</span>
                        )}
                        {selectedModel === model.name ? <Check size={11} /> : null}
                      </span>
                    </button>
                  ))}
                </div>
                <div className="px-2 pb-1 pt-2 text-[9px] leading-4 text-[#9ca2aa]">
                  <div className="text-[#75cc50]">{selectedModelDefinition?.tagline}</div>
                  <div className="mt-1">{selectedModelDefinition?.description}</div>
                  <div className="mt-1 text-[#7f8790]">{selectedModelDefinition?.recommendedHardware}</div>
                  <div className="mt-1 text-[#b5bac1]">{selectedModelDefinition?.useCases?.slice(0, 3).join(' • ')}</div>
                </div>
                <div className="mt-2 border-t border-white/10 px-1 pt-2">
                  <div className="mb-1 text-[8px] font-semibold tracking-[0.14em] text-[#858b94]">VOICE</div>
                  <div className="flex items-center gap-3 text-[9px]">
                    {['tiny', 'base'].map((voiceModel) => (
                      <button
                        key={voiceModel}
                        type="button"
                        onClick={() => setWhisperModel(voiceModel)}
                        className={whisperModel === voiceModel ? 'text-[#7edb58]' : 'text-[#b8bdc4] hover:text-white'}
                        style={{ border: 0, background: 'transparent', boxShadow: 'none', padding: 0 }}
                      >
                        Voice {voiceModel === 'base' ? 'Quality' : 'Fast'}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => {
                        const nextValue = !continuousVoice;
                        continuousVoiceRef.current = nextValue;
                        setContinuousVoice(nextValue);
                        if (nextValue && !voiceActive) window.setTimeout(() => startVoice(), 0);
                      }}
                      className={continuousVoice ? 'ml-auto text-[#7edb58]' : 'ml-auto text-[#b8bdc4] hover:text-white'}
                      style={{ border: 0, background: 'transparent', boxShadow: 'none', padding: 0 }}
                    >
                      Continuous {continuousVoice ? 'On' : 'Off'}
                    </button>
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </div>
        {installing ? (
          <div className="border-t border-white/[0.06] px-4 pb-4 pt-2">
            <div className="mb-1 flex items-center justify-between text-[10px] text-[#828a96]">
              <span>{installStatus || 'Optimizing your AI'}</span>
              <span>{installProgress}%</span>
            </div>
            <div className="h-[3px] overflow-hidden rounded-full bg-white/[0.06]">
              <div className="h-full rounded-full bg-[linear-gradient(90deg,#36e6ff,#5c79ff,#b45cff)] transition-[width] duration-300" style={{ width: `${installProgress}%` }} />
            </div>
          </div>
        ) : null}
      </form>
      <div className="ml-auto mt-2 w-fit 2xl:absolute 2xl:bottom-0 2xl:left-[calc(100%+12px)] 2xl:mt-0">
        <SystemLoadWidget
          metrics={systemMetrics}
          busy={busy}
          monitoring={monitoringSystem}
          onToggleMonitoring={() => setMonitoringSystem((current) => !current)}
          externalDisk={externalDiskResult}
          benchmarkingDisk={benchmarkingDisk}
          onBenchmarkDisk={benchmarkExternalDisk}
          aiReady={Boolean(session?.model?.installed)}
          aiAvailable={session?.model?.available !== false}
          optimizingAi={installing}
          onOptimizeAi={installLocalModel}
          height={composerHeight}
        />
      </div>
    </div>
  );

  return (
    <div
      className="relative h-full min-h-0 w-full overflow-hidden bg-[#1f2022] text-[#eef2f6]"
      data-rd-interactive="true"
    >
      <div className="relative flex h-full min-h-0 overflow-hidden bg-[#1f2022] text-[#eef2f6]" data-rd-interactive="true">
      <aside
        className="relative z-[3] m-3 mr-0 flex h-[calc(100%-24px)] shrink-0 flex-col overflow-hidden rounded-[16px] border-0 bg-[#242529] shadow-none"
        style={{ width: `${sidebarWidth}px`, maxWidth: '32vw' }}
      >
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[18px] bg-[#242529]" />
        <button
          type="button"
          aria-label="Resize AI Chat sidebar"
          title="Drag to resize sidebar. Double-click to reset."
          onPointerDown={beginSidebarResize}
          onDoubleClick={() => setSidebarWidth(DEFAULT_SIDEBAR_WIDTH)}
          className="absolute inset-y-4 right-0 z-20 w-2 cursor-col-resize bg-transparent after:absolute after:inset-y-0 after:right-0 after:w-px after:bg-white/10 hover:after:bg-[#70d338]/70"
        />
        <div className="relative flex min-h-0 flex-1 flex-col overflow-y-auto rounded-tr-[16px] bg-[#25262a] px-[10px] pb-3 pt-3 custom-scrollbar">
        <div className="mb-4 flex items-center gap-2">
          <button
            type="button"
            onClick={createNewSession}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#2b2c30] text-[#d9d9dd] transition hover:bg-[#303136]"
            style={{ border: 0, borderRadius: 9999, background: '#2b2c30', color: '#d9d9dd', boxShadow: 'none' }}
            title="Back"
          >
            <ChevronLeft size={14} strokeWidth={2.6} />
          </button>
          <div className="text-[12px] font-semibold tracking-[-0.01em] text-[#61c33d]">RealDepth AI</div>
        </div>
        <button
          type="button"
          onClick={() => {
            setSelectedEcosystemModuleId('ai-core');
            setExpandedEcosystemGroupId('core');
            createNewSession();
          }}
          className="mb-3 flex h-[30px] items-center gap-2 rounded-full bg-[#2b2c30] px-3 text-[12px] font-medium text-[#61c33d] transition hover:bg-[#303136]"
          style={{ border: 0, borderRadius: 9999, background: '#2b2c30', color: '#61c33d', boxShadow: 'none' }}
        >
          <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#61c33d] text-[#25262a]">
            <MessageSquarePlus size={10} strokeWidth={2.6} />
          </span>
          New Chat
        </button>
        <button
          type="button"
          onClick={() => setExpandedEcosystemGroupId((current) => current ? '' : 'core')}
          className="mb-2 flex h-[24px] w-full items-center gap-2 px-1 text-[12px] font-medium text-[#d9d9dd] transition hover:text-white"
          style={{ border: 0, borderRadius: 0, background: 'transparent', color: '#d9d9dd', boxShadow: 'none' }}
        >
          <Puzzle size={14} strokeWidth={2.2} />
          <span className="min-w-0 flex-1 text-left">Industry AI</span>
          <ChevronDown size={12} className={`transition-transform ${expandedEcosystemGroupId ? 'rotate-180' : ''}`} />
        </button>
        <div className="space-y-0.5">
          {REALDEPTH_ECOSYSTEM_GROUPS.map((group) => {
            const expanded = expandedEcosystemGroupId === group.id;
            return (
              <div key={group.id}>
                <button
                  type="button"
                  onClick={() => setExpandedEcosystemGroupId(expanded ? '' : group.id)}
                  className="flex h-[23px] w-full items-center gap-1.5 px-1 text-left text-[9px] font-semibold uppercase tracking-[0.06em] text-[#727981] transition hover:text-[#aeb4bb]"
                  style={{ border: 0, background: 'transparent' }}
                >
                  <ChevronRight size={10} className={`shrink-0 transition-transform ${expanded ? 'rotate-90' : ''}`} />
                  <span className="truncate">{group.label}</span>
                </button>
                {expanded ? (
                  <div className="mb-1 ml-2 pl-1">
                    {group.modules.map((moduleId) => {
                      const module = REALDEPTH_ECOSYSTEM_MODULES[moduleId];
                      const ModuleIcon = ECOSYSTEM_ICON_MAP[module.icon] || Layers3;
                      const selected = selectedEcosystemModuleId === module.id;
                      return (
                        <button
                          key={module.id}
                          type="button"
                          onClick={() => {
                            setSelectedEcosystemModuleId(module.id);
                            setLandingMode('chat');
                          }}
                          className={`group relative flex h-[24px] w-full items-center gap-2 px-1.5 text-left text-[10px] font-medium transition ${selected ? 'text-white' : 'text-[#aeb4bc] hover:bg-white/[0.018] hover:text-[#e6e8eb]'}`}
                          style={{
                            border: 0,
                            borderRadius: 0,
                            background: selected
                              ? `linear-gradient(90deg, ${module.accent}18, transparent 72%)`
                              : 'transparent',
                          }}
                        >
                          {selected ? <span className="absolute inset-y-[5px] left-0 w-[2px] rounded-full" style={{ background: module.accent }} /> : null}
                          <ModuleIcon size={12} strokeWidth={1.9} style={{ color: selected ? module.accent : '#818891' }} />
                          <span className="min-w-0 flex-1 truncate">{module.name}</span>
                        </button>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
          <div className="mt-5">
          <div className="mb-2 text-[10px] font-medium text-white/15">Controls</div>
          <div className="space-y-1.5">
            {controlItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.name}
                  type="button"
                  className="flex h-[24px] items-center gap-2 px-1 text-[11px] font-medium text-[#d9d9dd] transition hover:text-white"
                  style={{ border: 0, borderRadius: 0, background: 'transparent', color: '#d9d9dd', boxShadow: 'none' }}
                >
                  <Icon size={item.name === 'API Access' ? 13 : 12} strokeWidth={2.2} className="text-[#d9dbde]" />
                  <span>{item.name}</span>
                </button>
              );
            })}
          </div>
        </div>
        <div className="mt-5">
          <div className="mb-2.5 flex items-center justify-between text-[10px] font-medium text-white/15">
            <span>Recent Chats</span>
            <Search size={12} strokeWidth={2.1} className="text-[#aaaab0]" />
          </div>
          <div className="space-y-2.5">
            {sessions.filter((entry) => entry.messages?.some((message) => message.role === 'user')).slice(0, 5).map((entry) => (
              <button
                key={entry.id}
                type="button"
                onClick={() => setActiveSessionId(entry.id)}
                className={`block w-full truncate text-left text-[11px] font-medium leading-none transition ${
                  entry.id === activeSession.id
                    ? 'text-[#f0f1f3]'
                    : 'text-[#d9d9dd] hover:text-white'
                }`}
                style={{ border: 0, borderRadius: 0, background: 'transparent', boxShadow: 'none' }}
              >
                {entry.title || 'New conversation'}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-auto px-1 pb-1 pt-5 text-center">
          <div className="text-[11px] font-medium leading-snug text-[#d9d9dd]">
            Go premium to get all the<br />cool features!
          </div>
          <button
            type="button"
            className="mt-3 text-[12px] font-medium text-[#61c33d] transition hover:text-[#74d64f]"
            style={{ border: 0, borderRadius: 0, background: 'transparent', color: '#61c33d', boxShadow: 'none' }}
          >
            View Plans
          </button>
        </div>
        </div>
      </aside>

      <div className="relative z-[2] flex min-w-0 flex-1 flex-col overflow-hidden bg-transparent">
        <div className="flex h-[82px] shrink-0 items-start justify-between px-11 pt-6">
          <div>
            <div className="flex items-center gap-3">
              <h2 className="text-[25px] font-semibold leading-none tracking-[-0.03em] text-[#f1f2f4]">{selectedEcosystemModule.name}</h2>
              <span className="rounded-full border border-[#4a4c50] px-3 py-1 text-[10px] font-medium" style={{ color: selectedEcosystemModule.accent }}>{selectedEcosystemModule.status}</span>
            </div>
            <div className="mt-1.5 text-[10px] font-medium text-[#81848b]">
              {selectedModel} · v{session?.model?.version && session.model.version !== 'not-installed' ? session.model.version : '1.0'}
            </div>
          </div>
          <button
            type="button"
            className="rounded-[16px] border border-white/[0.05] bg-[#70d338] px-7 py-3 text-[14px] font-semibold text-white shadow-none transition hover:-translate-y-px hover:bg-[#7ce141]"
            style={{ backgroundColor: '#69d233', color: '#ffffff' }}
          >
            Upgrade
          </button>
        </div>
        {selectedEcosystemModuleId !== 'ai-core' ? (
          <EcosystemModuleWorkspace
            module={selectedEcosystemModule}
            runtimeStatus={ecosystemRuntimeStatus}
            onAction={openEcosystemActionInAssistant}
          />
        ) : !hasConversation ? (
          <div className="relative flex min-h-0 flex-1 overflow-hidden px-8 pb-6">
            <div className="absolute right-6 top-1/2 z-10 -translate-y-1/2">
              {quickWidgetOpen ? (
              <div className="flex w-[62px] flex-col items-center gap-2 rounded-[22px] border border-white/[0.04] bg-[#292b2f]/95 px-2.5 py-3 shadow-[0_14px_34px_rgba(0,0,0,0.28)]">
                <button
                  type="button"
                  onClick={() => setQuickWidgetOpen(false)}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-[#303a31] text-[#67c83f] hover:bg-[#354336]"
                  title="Hide cloud tools"
                  aria-label="Hide cloud tools"
                >
                  <Cloud size={18} />
                </button>
                <button
                  type="button"
                  className="flex h-9 w-9 items-center justify-center rounded-[11px] text-[#67c83f] transition hover:bg-white/[0.035]"
                  style={{ border: 0, background: 'transparent', color: '#67c83f' }}
                >
                  <SlidersHorizontal size={20} />
                </button>
                <button
                  type="button"
                  className="flex h-9 w-9 items-center justify-center rounded-[11px] text-[#67c83f] transition hover:bg-white/[0.035]"
                  style={{ border: 0, background: 'transparent', color: '#67c83f' }}
                >
                  <ShoppingBasket size={20} />
                </button>
              </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setQuickWidgetOpen(true)}
                  className="flex h-11 w-11 items-center justify-center rounded-full border border-white/[0.05] bg-[#292b2f]/95 text-[#67c83f] shadow-[0_12px_28px_rgba(0,0,0,0.28)] transition hover:bg-[#303a31] hover:text-[#7bdd51]"
                  title="Open cloud tools"
                  aria-label="Open cloud tools"
                >
                  <Cloud size={20} />
                </button>
              )}
            </div>
            <div className="flex w-full flex-1 flex-col">
              <div className="flex min-h-0 flex-1 items-start justify-center pt-4">
                <div className="flex w-full max-w-[900px] flex-col items-center">
                  <h1 className="text-center text-[32px] font-semibold leading-tight tracking-[-0.03em] text-[#67c83f]">
                    Welcome {systemDisplayName}, how can I help?
                  </h1>
                  <div className="mt-5 flex w-full flex-col items-center gap-2">
                    {promptSuggestions.map((prompt, index) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => submitQuestion(prompt)}
                        className={`rounded-full border border-[#44464a] bg-transparent px-8 py-2.5 text-[15px] font-normal text-[#e4e4e6] transition hover:border-[#67c83f] hover:text-[#78d749] ${
                          index === 0 ? 'w-[390px]' : index === 1 ? 'w-[272px]' : 'w-[372px]'
                        } max-w-full`}
                        style={{
                          border: '1px solid #44464a',
                          borderRadius: 9999,
                          background: 'transparent',
                          color: '#e4e4e6',
                        }}
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <div className="mt-auto flex w-full justify-center pb-5 pt-5">{composer}</div>
            </div>
          </div>
        ) : (
          <>
            <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto px-[clamp(24px,4vw,64px)] py-5 custom-scrollbar">
              <div className="mx-auto flex w-full max-w-[920px] flex-col gap-4">
                {visibleMessages.map((message) => (
                  message.source === 'system' ? null : (
                    <div key={message.id} className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                      <div className={`text-[13px] leading-7 ${
                        message.role === 'user'
                          ? 'max-w-[78%] rounded-[24px] border border-cyan-200/[0.12] bg-[linear-gradient(145deg,rgba(31,80,100,0.42),rgba(47,42,93,0.42))] px-4 py-3.5 text-[#eefcff] shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_22px_48px_rgba(0,0,0,0.26),0_0_34px_rgba(43,187,219,0.08)] backdrop-blur-2xl'
                          : 'w-full max-w-[86%] px-1 py-2 text-white'
                      }`}>
                        {message.role === 'assistant' ? (
                            <div className="mb-2.5 flex items-center gap-2 text-[10px] uppercase text-[#7a838f]">
                              <Bot size={12} />
                              <span>Powered by RealDepth AI</span>
                            </div>
                          ) : null}
                        <div
                          className="cursor-text whitespace-pre-wrap select-text"
                          style={{ userSelect: 'text', WebkitUserSelect: 'text' }}
                        >
                          {message.role === 'assistant' ? (
                            <TypewriterReply
                              text={message.content}
                              active={message.typing === true}
                              onComplete={() => finishReplyTyping(message.id)}
                            />
                          ) : message.content}
                        </div>
                        {message.typing !== true && message.images?.length ? (
                          <div className="mt-3 grid grid-cols-4 gap-1.5">
                            {message.images.slice(0, 8).map((image, index) => (
                              <button
                                key={`${message.id}_image_${image.imageUrl || image.thumbnailUrl || index}`}
                                type="button"
                                draggable
                                onClick={() => setSelectedImage({ ...image, query: message.query || '' })}
                                onDragStart={(event) => {
                                  event.dataTransfer.effectAllowed = 'copy';
                                  event.dataTransfer.setData('application/x-cinenox-dowan-media', JSON.stringify({
                                    type: 'image',
                                    url: image.imageUrl || image.thumbnailUrl,
                                    title: image.title || '',
                                    modelName: message.model || selectedModel,
                                    sequence: `${Date.now()}${index}`,
                                  }));
                                  event.dataTransfer.setData('text/plain', `Dowan_Image_${String(index + 1).padStart(4, '0')}`);
                                }}
                                className="group relative aspect-[4/3] overflow-hidden rounded-[9px] bg-black/25 text-left transition duration-200 hover:z-10 hover:-translate-y-1 hover:scale-[1.035] hover:shadow-[0_14px_28px_rgba(0,0,0,0.38)]"
                                style={{ border: 0, padding: 0 }}
                                title={image.title || 'View image details'}
                              >
                                <img
                                  src={window.cinenoxDesktop?.getRemoteImageUrl?.(image.thumbnailUrl || image.imageUrl) || image.thumbnailUrl || image.imageUrl}
                                  alt={image.title || ''}
                                  loading="lazy"
                                  referrerPolicy="no-referrer"
                                  className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                                />
                                <span className="pointer-events-none absolute inset-x-0 bottom-0 translate-y-full bg-gradient-to-t from-black/90 via-black/65 to-transparent px-2 pb-1.5 pt-5 text-[9px] leading-3 text-white opacity-0 transition duration-200 group-hover:translate-y-0 group-hover:opacity-100">
                                  <span className="block truncate">{image.title || 'View details'}</span>
                                </span>
                              </button>
                            ))}
                          </div>
                        ) : null}
                        {message.typing !== true && message.videos?.length ? (
                          <div className="mt-4">
                            <div className="mb-2 flex items-center justify-between">
                              <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#7f8790]">Video suggestions</span>
                              {(message.images?.length > 8 || message.videos.length > 4) ? (
                                <button
                                  type="button"
                                  onClick={() => setMediaGallery({
                                    query: message.query || '',
                                    images: message.images || [],
                                    videos: message.videos || [],
                                    modelName: message.model || selectedModel,
                                  })}
                                  className="flex items-center gap-1 text-[10px] text-[#70d338] transition hover:text-white"
                                  style={{ border: 0, background: 'transparent', padding: 0 }}
                                >
                                  <MoreHorizontal size={13} />
                                  More
                                </button>
                              ) : null}
                            </div>
                            <div className="grid grid-cols-4 gap-1.5">
                              {message.videos.slice(0, 4).map((video, index) => (
                                <button
                                  key={`${message.id}_video_${video.videoId || video.url || index}`}
                                  type="button"
                                  draggable
                                  onClick={() => setSelectedVideo({
                                    ...video,
                                    query: message.query || '',
                                    modelName: message.model || selectedModel,
                                  })}
                                  onDragStart={(event) => {
                                    event.dataTransfer.effectAllowed = 'copy';
                                    event.dataTransfer.setData('application/x-cinenox-dowan-media', JSON.stringify({
                                      type: 'video',
                                      url: video.url,
                                      title: video.title || '',
                                      channelName: video.channelName || '',
                                      thumbnailUrl: video.thumbnailUrl || '',
                                      modelName: message.model || selectedModel,
                                      sequence: `${Date.now()}${index}`,
                                    }));
                                    event.dataTransfer.setData('text/plain', `Dowan_Video_${String(index + 1).padStart(4, '0')}`);
                                  }}
                                  className="group relative overflow-hidden rounded-[9px] bg-black/25 text-left transition duration-200 hover:-translate-y-1 hover:shadow-[0_14px_28px_rgba(0,0,0,0.38)]"
                                  style={{ border: 0, padding: 0 }}
                                  title={video.title || 'Play video'}
                                >
                                  <div className="relative aspect-video overflow-hidden">
                                    <img
                                      src={window.cinenoxDesktop?.getRemoteImageUrl?.(video.thumbnailUrl) || video.thumbnailUrl}
                                      alt={video.title || ''}
                                      loading="lazy"
                                      referrerPolicy="no-referrer"
                                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                                    />
                                    <span className="absolute inset-0 flex items-center justify-center bg-black/10 transition group-hover:bg-black/30">
                                      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-black/70 text-white backdrop-blur-sm">
                                        <Play size={13} fill="currentColor" />
                                      </span>
                                    </span>
                                  </div>
                                  <span className="block truncate px-2 py-1.5 text-[9px] leading-3 text-[#e7e9ed]">
                                    {video.title || 'Related video'}
                                  </span>
                                </button>
                              ))}
                            </div>
                          </div>
                        ) : null}
                        {message.typing !== true && !message.videos?.length && message.images?.length > 8 ? (
                          <button
                            type="button"
                            onClick={() => setMediaGallery({
                              query: message.query || '',
                              images: message.images || [],
                              videos: [],
                              modelName: message.model || selectedModel,
                            })}
                            className="mt-2 flex items-center gap-1 text-[10px] text-[#70d338] transition hover:text-white"
                            style={{ border: 0, background: 'transparent', padding: 0 }}
                          >
                            <MoreHorizontal size={13} />
                            More images
                          </button>
                        ) : null}
                        {message.typing !== true && message.attachments?.length ? (
                          <div className="mt-3 flex flex-wrap gap-1.5 border-t border-white/[0.06] pt-3">
                            {message.attachments.map((attachment) => (
                              <div key={attachment.id || attachment.path || attachment.name} className="flex max-w-[220px] items-center gap-1.5 rounded-full bg-black/20 px-2.5 py-1 text-[10px] text-[#dce4d8]">
                                <FileVideo2 size={11} className="shrink-0 text-[#70d338]" />
                                <span className="truncate">{attachment.name}</span>
                              </div>
                            ))}
                          </div>
                        ) : null}
                        {message.typing !== true && message.results?.length ? (
                          <div className="mt-3.5 grid gap-2 border-t border-white/[0.06] pt-3.5">
                            {message.results.slice(0, 4).map((result) => (
                              <button
                                key={`${message.id}_${result.url}`}
                                type="button"
                                onClick={() => onOpenWebSearch?.(result.url)}
                                className="flex items-center gap-2 rounded-[12px] border border-white/[0.05] bg-white/[0.02] px-3 py-2 text-left text-[11px] text-[#9ab6e1] transition hover:border-white/[0.08] hover:bg-white/[0.04] hover:text-white"
                              >
                                <ExternalLink size={12} />
                                <span className="truncate">{result.title}</span>
                              </button>
                            ))}
                          </div>
                        ) : null}
                        {message.role === 'assistant' && message.source !== 'system' && message.typing !== true ? (
                          <div className="mt-3 flex items-center gap-3 text-[#88929f]">
                            <button
                              type="button"
                              onClick={() => copyReply(message)}
                              className="flex items-center gap-1.5 transition hover:text-white"
                              style={{ border: 0, background: 'transparent', padding: 0 }}
                              title="Copy response"
                            >
                              {copiedMessageId === message.id ? <Check size={13} /> : <Copy size={13} />}
                              <span className="text-[10px]">{copiedMessageId === message.id ? 'Copied' : 'Copy'}</span>
                            </button>
                            <button type="button" onClick={() => speak(message.content)} className="transition hover:text-white" style={{ border: 0, background: 'transparent', padding: 0 }} title="Read response">
                              <Volume2 size={13} />
                            </button>
                            <button type="button" onClick={() => onSaveAnswer?.(message)} className="transition hover:text-white" style={{ border: 0, background: 'transparent', padding: 0 }} title="Save to Downloads">
                              <Download size={13} />
                            </button>
                          </div>
                        ) : null}
                      </div>
                    </div>
                  )
                ))}
                {busy ? (
                  <div className="flex items-center gap-3 text-[11px] text-[#aeb7c4]">
                    <div className="relative flex h-9 w-[58px] items-center justify-center gap-[3px] overflow-hidden rounded-full border border-white/[0.08] bg-white/[0.04] shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_0_28px_rgba(78,125,255,0.2)] backdrop-blur-xl">
                      {['#26e7ff', '#5585ff', '#a45cff', '#ff69bd', '#67ffd1'].map((color, index) => (
                        <span
                          key={color}
                          className="w-[4px] animate-pulse rounded-full"
                          style={{
                            height: `${12 + ((index % 3) * 5)}px`,
                            backgroundColor: color,
                            boxShadow: `0 0 10px ${color}`,
                            animationDelay: `${index * 110}ms`,
                            animationDuration: '760ms',
                          }}
                        />
                      ))}
                    </div>
                    <span className="bg-[linear-gradient(90deg,#7beeff,#9fa7ff,#e88bff)] bg-clip-text font-medium text-transparent">RealDepth is thinking...</span>
                  </div>
                ) : null}
              </div>
            </div>

            <div className="shrink-0 px-5 pb-5 pt-2">
              <div className="mx-auto flex max-w-[960px] justify-center">{composer}</div>
              {voiceError ? <div className="mx-auto mt-2 max-w-[980px] text-[10px] text-[#e79a9a]">{voiceError}</div> : null}
            </div>
          </>
        )}

        {installing ? (
          <div className="pointer-events-none absolute bottom-7 right-7">
            <button
              type="button"
              onClick={installLocalModel}
              disabled
              className="pointer-events-auto rounded-[15px] border border-white/[0.07] bg-[linear-gradient(180deg,rgba(32,34,40,0.96),rgba(22,24,29,0.96))] px-4 py-3 text-[12px] font-medium text-[#e4e8ef] shadow-[0_22px_45px_rgba(0,0,0,0.28)] transition hover:-translate-y-px hover:bg-[#23262d] disabled:opacity-60"
            >
              Optimizing {installProgress}%
            </button>
          </div>
        ) : null}
      </div>
      {selectedImage ? (
        <div
          className="absolute inset-0 z-[90] flex items-center justify-center bg-black/70 p-8 backdrop-blur-md"
          onClick={() => setSelectedImage(null)}
        >
          <div
            className="relative grid max-h-[82%] w-full max-w-[820px] grid-cols-[minmax(0,1.35fr)_minmax(250px,0.65fr)] overflow-hidden rounded-[22px] border border-white/[0.09] bg-[#202226] shadow-[0_32px_90px_rgba(0,0,0,0.58)]"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex min-h-[360px] items-center justify-center bg-black/35 p-3">
              <img
                src={window.cinenoxDesktop?.getRemoteImageUrl?.(selectedImage.imageUrl || selectedImage.thumbnailUrl) || selectedImage.imageUrl || selectedImage.thumbnailUrl}
                alt={selectedImage.title || ''}
                referrerPolicy="no-referrer"
                className="max-h-[66vh] w-full rounded-[14px] object-contain"
              />
            </div>
            <div className="flex min-w-0 flex-col p-5">
              <button
                type="button"
                onClick={() => setSelectedImage(null)}
                className="ml-auto flex h-8 w-8 items-center justify-center rounded-full text-[#9aa2ad] transition hover:bg-white/[0.06] hover:text-white"
                style={{ border: 0, background: 'transparent', padding: 0 }}
                title="Close"
              >
                <X size={17} />
              </button>
              <div className="mt-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#70d338]">Image details</div>
              <h3 className="mt-2 text-[17px] font-semibold leading-6 text-white">{selectedImage.title || 'Related web image'}</h3>
              {selectedImage.query ? (
                <div className="mt-4">
                  <div className="text-[9px] uppercase tracking-[0.12em] text-[#707985]">Related content</div>
                  <p className="mt-1 text-[11px] leading-5 text-[#c8ced6]">This image appeared while researching “{selectedImage.query}”.</p>
                </div>
              ) : null}
              <div className="mt-4 grid gap-3 text-[11px]">
                {selectedImage.width && selectedImage.height ? (
                  <div>
                    <div className="text-[9px] uppercase tracking-[0.12em] text-[#707985]">Resolution</div>
                    <div className="mt-1 text-[#dbe1e8]">{selectedImage.width} × {selectedImage.height}</div>
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      ) : null}
      {selectedVideo ? (
        <div
          className="absolute inset-0 z-[95] flex items-center justify-center bg-black/78 p-8 backdrop-blur-md"
          onClick={() => setSelectedVideo(null)}
        >
          <div
            className="w-full max-w-[820px] overflow-hidden rounded-[18px] border border-white/[0.09] bg-[#1d1f22] shadow-[0_34px_100px_rgba(0,0,0,0.68)]"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex h-[52px] items-center justify-between gap-4 px-4">
              <div className="min-w-0">
                <div className="text-[9px] font-semibold uppercase tracking-[0.14em] text-[#70d338]">Video preview</div>
                <h3 className="mt-1 truncate text-[13px] font-semibold text-[#f0f2f4]">{selectedVideo.title || 'Related video'}</h3>
                {selectedVideo.channelName ? <div className="mt-0.5 truncate text-[9px] text-[#777f89]">{selectedVideo.channelName}</div> : null}
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => downloadSelectedVideoMedia('video')}
                  disabled={Boolean(videoDownloadMode)}
                  className="flex h-7 items-center gap-1.5 rounded-[7px] bg-[#2a3427] px-2.5 text-[9px] font-medium text-[#80dc57] transition hover:bg-[#32422d] disabled:opacity-50"
                  style={{ border: 0 }}
                >
                  {videoDownloadMode === 'video' ? <LoaderCircle size={11} className="animate-spin" /> : <Download size={11} />}
                  Video
                </button>
                <button
                  type="button"
                  onClick={() => downloadSelectedVideoMedia('audio')}
                  disabled={Boolean(videoDownloadMode)}
                  className="flex h-7 items-center gap-1.5 rounded-[7px] bg-[#292b30] px-2.5 text-[9px] font-medium text-[#d3d7dc] transition hover:bg-[#33363c] disabled:opacity-50"
                  style={{ border: 0 }}
                >
                  {videoDownloadMode === 'audio' ? <LoaderCircle size={11} className="animate-spin" /> : <Volume2 size={11} />}
                  Audio
                </button>
                {selectedVideo.url ? (
                  <button
                    type="button"
                    onClick={() => onOpenWebSearch?.(selectedVideo.url)}
                    className="flex h-8 w-8 items-center justify-center rounded-full text-[#929aa4] transition hover:bg-white/[0.06] hover:text-white"
                    style={{ border: 0, background: 'transparent' }}
                    title="Open source"
                  >
                    <ExternalLink size={15} />
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => setSelectedVideo(null)}
                  className="flex h-8 w-8 items-center justify-center rounded-full text-[#929aa4] transition hover:bg-white/[0.06] hover:text-white"
                  style={{ border: 0, background: 'transparent' }}
                  title="Close video"
                >
                  <X size={17} />
                </button>
              </div>
            </div>
            <CinenoxVideoPlayer video={selectedVideo} />
          </div>
        </div>
      ) : null}
      {mediaGallery ? (
        <div
          className="absolute inset-0 z-[85] flex items-center justify-center bg-black/70 p-8 backdrop-blur-md"
          onClick={() => setMediaGallery(null)}
        >
          <div
            className="flex max-h-[84%] w-full max-w-[920px] flex-col overflow-hidden rounded-[22px] border border-white/[0.09] bg-[#202226] shadow-[0_32px_90px_rgba(0,0,0,0.58)]"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-4">
              <div>
                <div className="text-[13px] font-semibold text-white">More related media</div>
                {mediaGallery.query ? <div className="mt-0.5 text-[10px] text-[#7f8790]">{mediaGallery.query}</div> : null}
              </div>
              <button
                type="button"
                onClick={() => setMediaGallery(null)}
                className="flex h-8 w-8 items-center justify-center rounded-full text-[#9aa2ad] transition hover:bg-white/[0.06] hover:text-white"
                style={{ border: 0, background: 'transparent', padding: 0 }}
                title="Close"
              >
                <X size={17} />
              </button>
            </div>
            <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto p-5">
              {mediaGallery.images?.length ? (
                <>
                  <div className="mb-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#7f8790]">Images</div>
                  <div className="grid grid-cols-4 gap-2">
                    {mediaGallery.images.map((image, index) => (
                      <button
                        key={`gallery_image_${image.imageUrl || image.thumbnailUrl || index}`}
                        type="button"
                        draggable
                        onClick={() => {
                          setSelectedImage({ ...image, query: mediaGallery.query || '' });
                          setMediaGallery(null);
                        }}
                        onDragStart={(event) => {
                          event.dataTransfer.effectAllowed = 'copy';
                          event.dataTransfer.setData('application/x-cinenox-dowan-media', JSON.stringify({
                            type: 'image',
                            url: image.imageUrl || image.thumbnailUrl,
                            title: image.title || '',
                            modelName: mediaGallery.modelName || selectedModel,
                            sequence: `${Date.now()}${index}`,
                          }));
                          event.dataTransfer.setData('text/plain', `Dowan_Image_${String(index + 1).padStart(4, '0')}`);
                        }}
                        className="group aspect-[4/3] overflow-hidden rounded-[10px] bg-black/25 transition duration-200 hover:-translate-y-1 hover:scale-[1.02] hover:shadow-[0_14px_28px_rgba(0,0,0,0.38)]"
                        style={{ border: 0, padding: 0 }}
                      >
                        <img
                          src={window.cinenoxDesktop?.getRemoteImageUrl?.(image.thumbnailUrl || image.imageUrl) || image.thumbnailUrl || image.imageUrl}
                          alt={image.title || ''}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                        />
                      </button>
                    ))}
                  </div>
                </>
              ) : null}
              {mediaGallery.videos?.length ? (
                <>
                  <div className="mb-2 mt-6 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#7f8790]">Videos</div>
                  <div className="grid grid-cols-4 gap-2">
                    {mediaGallery.videos.map((video, index) => (
                      <button
                        key={`gallery_video_${video.videoId || video.url || index}`}
                        type="button"
                        draggable
                        onClick={() => {
                          setSelectedVideo({
                            ...video,
                            query: mediaGallery.query || '',
                            modelName: mediaGallery.modelName || selectedModel,
                          });
                          setMediaGallery(null);
                        }}
                        onDragStart={(event) => {
                          event.dataTransfer.effectAllowed = 'copy';
                          event.dataTransfer.setData('application/x-cinenox-dowan-media', JSON.stringify({
                            type: 'video',
                            url: video.url,
                            title: video.title || '',
                            channelName: video.channelName || '',
                            thumbnailUrl: video.thumbnailUrl || '',
                            modelName: mediaGallery.modelName || selectedModel,
                            sequence: `${Date.now()}${index}`,
                          }));
                          event.dataTransfer.setData('text/plain', `Dowan_Video_${String(index + 1).padStart(4, '0')}`);
                        }}
                        className="group overflow-hidden rounded-[10px] bg-[#292b30] text-left transition duration-200 hover:-translate-y-1 hover:shadow-[0_14px_28px_rgba(0,0,0,0.38)]"
                        style={{ border: 0, padding: 0 }}
                      >
                        <div className="relative aspect-video overflow-hidden">
                          <img
                            src={window.cinenoxDesktop?.getRemoteImageUrl?.(video.thumbnailUrl) || video.thumbnailUrl}
                            alt={video.title || ''}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                          />
                          <span className="absolute inset-0 flex items-center justify-center bg-black/15">
                            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-black/70 text-white">
                              <Play size={14} fill="currentColor" />
                            </span>
                          </span>
                        </div>
                        <span className="block truncate px-2 py-2 text-[10px] text-[#e7e9ed]">{video.title || 'Video'}</span>
                      </button>
                    ))}
                  </div>
                </>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
      </div>
    </div>
  );
}

import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Cloud,
  Database,
  Folder,
  HardDriveDownload,
  LayoutGrid,
  List,
  Plus,
  RefreshCw,
  Server,
  Trash2,
  UploadCloud,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

const PROVIDERS = [
  { id: 'google-drive', label: 'Google Drive', icon: Cloud },
  { id: 'wasabi', label: 'Wasabi S3', icon: Database },
  { id: 'ftp', label: 'FTP', icon: Server },
  { id: 'sftp', label: 'SFTP', icon: Server },
];

function providerLabel(provider = '') {
  return PROVIDERS.find((item) => item.id === provider)?.label || provider;
}

function GoogleDriveIcon({ size = 12 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#0F9D58" d="M8.1 3.2 1.2 15.2l3.5 6.1 6.9-12z" />
      <path fill="#F4B400" d="M8.1 3.2h7l6.9 12h-7z" />
      <path fill="#4285F4" d="M4.7 21.3h14l3.3-6.1H8.1z" />
      <path fill="#E9F1FF" opacity="0.45" d="M8.1 3.2 11.6 9.3 8.1 15.2H1.2z" />
    </svg>
  );
}

function ProviderIcon({ provider, size = 12 }) {
  if (provider === 'google-drive') return <GoogleDriveIcon size={size} />;
  const Icon = PROVIDERS.find((item) => item.id === provider)?.icon || Cloud;
  return <Icon size={size} />;
}

function initialConfig(provider = 'google-drive') {
  if (provider === 'google-drive') return {};
  if (provider === 'wasabi') {
    return {
      accessKey: '',
      secretKey: '',
      bucket: '',
      region: 'us-east-1',
      endpoint: '',
    };
  }
  return {
    host: '',
    port: provider === 'sftp' ? '22' : '21',
    username: '',
    password: '',
    rootPath: '/',
    protocol: provider,
  };
}

function makeTransferId(prefix = 'cloud') {
  return `${prefix}_${globalThis.crypto?.randomUUID?.() || `${Date.now()}_${Math.random().toString(16).slice(2)}`}`;
}

function formatBytes(value = 0) {
  const bytes = Number(value) || 0;
  if (bytes >= 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${Math.max(0, Math.round(bytes))} B`;
}

function formatEta(seconds) {
  if (!Number.isFinite(Number(seconds)) || Number(seconds) <= 0) return 'now';
  const total = Math.ceil(Number(seconds));
  if (total >= 60) return `${Math.floor(total / 60)}m ${total % 60}s`;
  return `${total}s`;
}

function ConnectionForm({ onClose, onSaved }) {
  const [provider, setProvider] = useState('google-drive');
  const [label, setLabel] = useState('Google Drive');
  const [config, setConfig] = useState(initialConfig('google-drive'));
  const [status, setStatus] = useState('');
  const [saving, setSaving] = useState(false);

  const updateProvider = (nextProvider) => {
    setProvider(nextProvider);
    setLabel(providerLabel(nextProvider));
    setConfig(initialConfig(nextProvider));
    setStatus('');
  };

  const updateConfig = (key, value) => setConfig((current) => ({ ...current, [key]: value }));

  const save = async () => {
    if (saving) return;
    setSaving(true);
    setStatus(provider === 'google-drive' ? 'Opening Google account login...' : 'Testing connection...');
    const result = provider === 'google-drive'
      ? await window.cinenoxDesktop?.startGoogleDriveLogin?.({
        label,
      })
      : await window.cinenoxDesktop?.saveCloudConnection?.({ provider, label, config });
    setSaving(false);
    if (result?.canceled) {
      setStatus(result.error || 'Connection failed.');
      return;
    }
    onSaved(result.connection);
  };

  return (
    <div className="absolute inset-0 z-30 flex flex-col bg-[#292a30]">
      <div className="flex h-9 shrink-0 items-center justify-between border-b border-[#44464e] px-3">
        <span className="text-[10px] font-semibold text-[#eef1f5]">Add Cloud Connection</span>
        <button type="button" onClick={onClose} className="text-[#aeb3bc] hover:text-white"><X size={13} /></button>
      </div>
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3 text-[10px]">
        <label className="block">
          <span className="mb-1 block text-[#9ea4ae]">Service</span>
          <select
            value={provider}
            onChange={(event) => updateProvider(event.target.value)}
            className="h-8 w-full rounded-[4px] border border-[#50525b] bg-[#222329] px-2 text-[#edf0f5] outline-none"
          >
            {PROVIDERS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block text-[#9ea4ae]">Connection Name</span>
          <input value={label} onChange={(event) => setLabel(event.target.value)} className="h-8 w-full rounded-[4px] border border-[#50525b] bg-[#222329] px-2 text-[#edf0f5] outline-none" />
        </label>
        {provider === 'google-drive' ? (
          <div className="rounded-[6px] border border-[#43505e] bg-[#22282f] p-3 leading-5 text-[#c4cfdb]">
            Click <span className="font-semibold text-white">Sign in with Google</span>. Your browser will open so you can choose a Gmail account and approve Google Drive read/write access. CiNENOX never receives your Google password.
          </div>
        ) : null}
        {provider === 'wasabi' ? (
          <>
            {[
              ['accessKey', 'Access Key'],
              ['secretKey', 'Secret Key'],
              ['bucket', 'Bucket'],
              ['region', 'Region'],
              ['endpoint', 'Custom Endpoint (optional)'],
            ].map(([key, title]) => (
              <label key={key} className="block">
                <span className="mb-1 block text-[#9ea4ae]">{title}</span>
                <input type={key === 'secretKey' ? 'password' : 'text'} value={config[key] || ''} onChange={(event) => updateConfig(key, event.target.value)} className="h-8 w-full rounded-[4px] border border-[#50525b] bg-[#222329] px-2 text-[#edf0f5] outline-none" />
              </label>
            ))}
          </>
        ) : null}
        {provider === 'ftp' || provider === 'sftp' ? (
          <>
            {[
              ['host', 'Server'],
              ['port', 'Port'],
              ['username', 'Username'],
              ['password', 'Password'],
              ['rootPath', 'Start Folder'],
            ].map(([key, title]) => (
              <label key={key} className="block">
                <span className="mb-1 block text-[#9ea4ae]">{title}</span>
                <input type={key === 'password' ? 'password' : 'text'} value={config[key] || ''} onChange={(event) => updateConfig(key, event.target.value)} className="h-8 w-full rounded-[4px] border border-[#50525b] bg-[#222329] px-2 text-[#edf0f5] outline-none" />
              </label>
            ))}
          </>
        ) : null}
        {status ? <div className="rounded-[4px] bg-[#202127] px-2 py-2 text-[#c8cdd5]">{status}</div> : null}
      </div>
      <div className="flex h-11 shrink-0 items-center justify-end gap-2 border-t border-[#44464e] px-3">
        <button type="button" onClick={onClose} className="h-7 px-3 text-[10px] text-[#c1c6ce]">Cancel</button>
        <button type="button" onClick={save} disabled={saving} className="h-7 rounded-[4px] border border-[#5a7a64] bg-[#294333] px-3 text-[10px] font-semibold text-[#aff0c0] disabled:opacity-50">
          {saving ? 'Connecting...' : provider === 'google-drive' ? 'Sign in with Google' : 'Connect'}
        </button>
      </div>
    </div>
  );
}

export function CloudAccessPanel({ onImportCloudEntry, onClose, width = 520 }) {
  const [connections, setConnections] = useState([]);
  const [activeConnectionId, setActiveConnectionId] = useState('');
  const [entries, setEntries] = useState([]);
  const [pathStack, setPathStack] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showConnectionForm, setShowConnectionForm] = useState(false);
  const [importingId, setImportingId] = useState('');
  const [uploading, setUploading] = useState(false);
  const [status, setStatus] = useState('');
  const [focusedEntry, setFocusedEntry] = useState(null);
  const [childEntries, setChildEntries] = useState([]);
  const [childLoading, setChildLoading] = useState(false);
  const [transfers, setTransfers] = useState({});
  const [cloudZoom, setCloudZoom] = useState(0);
  const needsGoogleReconnect = error.includes('GOOGLE_DRIVE_RECONNECT_REQUIRED')
    || error.includes('insufficient authentication scopes')
    || error.includes('ACCESS_TOKEN_SCOPE_INSUFFICIENT');
  const driveApiDisabled = error.includes('GOOGLE_DRIVE_API_DISABLED')
    || error.includes('SERVICE_DISABLED')
    || error.includes('accessNotConfigured');
  const driveActivationUrl = error.includes('GOOGLE_DRIVE_API_DISABLED|')
    ? error.split('GOOGLE_DRIVE_API_DISABLED|')[1]
    : 'https://console.developers.google.com/apis/api/drive.googleapis.com/overview';

  const activeConnection = useMemo(
    () => connections.find((item) => item.id === activeConnectionId) || null,
    [activeConnectionId, connections],
  );
  const currentPath = pathStack[pathStack.length - 1] || (activeConnection?.provider === 'google-drive' ? 'root' : '');
  const sortedTransferItems = useMemo(
    () => Object.values(transfers)
      .filter((item) => !activeConnectionId || item.connectionId === activeConnectionId)
      .sort((left, right) => Number(right.updatedAt || 0) - Number(left.updatedAt || 0)),
    [activeConnectionId, transfers],
  );
  const transferItems = useMemo(
    () => sortedTransferItems,
    [sortedTransferItems],
  );
  const visibleUploadTransfers = useMemo(
    () => sortedTransferItems.filter((item) => item.direction === 'upload' && item.status !== 'completed').slice(0, 2),
    [sortedTransferItems],
  );
  const cloudListMode = cloudZoom <= 4;
  const cloudCardWidth = Math.round(72 + (cloudZoom * 0.9));

  const refreshConnections = async () => {
    const result = await window.cinenoxDesktop?.listCloudConnections?.();
    const nextConnections = Array.isArray(result?.connections) ? result.connections : [];
    setConnections(nextConnections);
    setActiveConnectionId((current) => current || nextConnections[0]?.id || '');
  };

  const loadEntries = async (connectionId = activeConnectionId, remotePath = currentPath) => {
    if (!connectionId) {
      setEntries([]);
      return;
    }
    setLoading(true);
    setError('');
    const result = await window.cinenoxDesktop?.listCloudEntries?.(connectionId, remotePath);
    setLoading(false);
    if (result?.canceled) {
      setEntries([]);
      setError(result.error || 'Unable to open cloud storage.');
      return;
    }
    setEntries(Array.isArray(result?.entries) ? result.entries : []);
  };

  const loadChildEntries = async (entry) => {
    if (!activeConnectionId || !entry?.isDirectory) {
      setChildEntries([]);
      return;
    }
    setChildLoading(true);
    const result = await window.cinenoxDesktop?.listCloudEntries?.(activeConnectionId, entry.remotePath);
    setChildLoading(false);
    if (result?.canceled) {
      setChildEntries([]);
      setError(result.error || 'Unable to open cloud folder.');
      return;
    }
    setChildEntries(Array.isArray(result?.entries) ? result.entries : []);
  };

  useEffect(() => {
    refreshConnections();
  }, []);

  useEffect(() => {
    setPathStack([]);
    setFocusedEntry(null);
    setChildEntries([]);
    loadEntries(activeConnectionId, connections.find((item) => item.id === activeConnectionId)?.provider === 'google-drive' ? 'root' : '');
  }, [activeConnectionId]);

  useEffect(() => {
    if (!window.cinenoxDesktop?.onCloudTransferEvent) return undefined;
    return window.cinenoxDesktop.onCloudTransferEvent((event) => {
      if (!event?.id) return;
      setTransfers((current) => ({
        ...current,
        [event.id]: event,
      }));
    });
  }, []);

  const openEntry = (entry) => {
    if (!entry?.isDirectory) return;
    const nextPath = entry.remotePath;
    setFocusedEntry(null);
    setChildEntries([]);
    setPathStack((current) => [...current, nextPath]);
    loadEntries(activeConnectionId, nextPath);
  };

  const focusEntry = (entry) => {
    setFocusedEntry(entry);
    if (entry?.isDirectory) loadChildEntries(entry);
    else setChildEntries([]);
  };

  const goBack = () => {
    const nextStack = pathStack.slice(0, -1);
    setPathStack(nextStack);
    setFocusedEntry(null);
    setChildEntries([]);
    const rootPath = activeConnection?.provider === 'google-drive' ? 'root' : '';
    loadEntries(activeConnectionId, nextStack[nextStack.length - 1] || rootPath);
  };

  const importEntry = async (entry) => {
    if (!entry || entry.isDirectory || !activeConnectionId || importingId) return;
    setImportingId(entry.id);
    setError('');
    const transferId = makeTransferId('download');
    try {
      await onImportCloudEntry?.(activeConnectionId, entry, 'master', {
        transferId,
        provider: activeConnection?.provider || 'google-drive',
      });
    } catch (importError) {
      setError(String(importError?.message || importError));
    } finally {
      setImportingId('');
    }
  };

  const uploadFiles = async (files = []) => {
    const uploadItems = Array.isArray(files) ? files.filter((file) => file?.path) : [];
    if (!activeConnectionId || !uploadItems.length || uploading) return;
    setUploading(true);
    setError('');
    setStatus(`Uploading ${uploadItems.length} file${uploadItems.length === 1 ? '' : 's'} to Google Drive...`);
    const transferIds = uploadItems.map(() => makeTransferId('upload'));
    const result = await window.cinenoxDesktop?.uploadCloudFiles?.(activeConnectionId, currentPath, uploadItems, { transferIds });
    setUploading(false);
    if (result?.canceled) {
      setStatus('');
      setError(result.error || 'Cloud upload failed.');
      return;
    }
    setStatus(`Uploaded ${result.entries?.length || uploadItems.length} file${(result.entries?.length || uploadItems.length) === 1 ? '' : 's'} to Google Drive.`);
    await loadEntries(activeConnectionId, currentPath);
  };

  const chooseAndUploadFiles = async () => {
    if (!activeConnectionId || uploading) return;
    const result = await window.cinenoxDesktop?.pickMediaFiles?.();
    if (result?.canceled || !Array.isArray(result?.files) || !result.files.length) return;
    await uploadFiles(result.files);
  };

  const handleCloudDrop = async (event) => {
    event.preventDefault();
    if (!activeConnectionId || uploading) return;
    const mediaPayload = event.dataTransfer.getData('application/x-cinenox-local-media-files')
      || event.dataTransfer.getData('application/x-cutx-media-assets-local');
    if (mediaPayload) {
      try {
        const parsed = JSON.parse(mediaPayload);
        const files = Array.isArray(parsed?.files) ? parsed.files : [];
        if (files.length) {
          await uploadFiles(files);
          return;
        }
      } catch {
        // Fall back to native file drops below.
      }
    }
    const nativeFiles = Array.from(event.dataTransfer.files || [])
      .map((file) => ({ path: file.path, name: file.name }))
      .filter((file) => file.path);
    if (nativeFiles.length) await uploadFiles(nativeFiles);
  };

  const handleCloudDragOver = (event) => {
    if (!activeConnectionId) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
  };

  const reconnectGoogleDrive = async () => {
    if (!activeConnection || activeConnection.provider !== 'google-drive' || loading) return;
    setLoading(true);
    setError('');
    const baseLabel = String(activeConnection.label || 'Google Drive').split(' - ')[0] || 'Google Drive';
    const result = await window.cinenoxDesktop?.startGoogleDriveLogin?.({ label: baseLabel });
    setLoading(false);
    if (result?.canceled) {
      setError(result.error || 'Google Drive reconnect failed.');
      return;
    }
    await refreshConnections();
    setActiveConnectionId(result.connection.id);
    setPathStack([]);
    await loadEntries(result.connection.id, 'root');
  };

  const renderEntryButton = (entry, pane = 'main') => {
    const Icon = entry.isDirectory ? Folder : HardDriveDownload;
    const active = focusedEntry && (focusedEntry.id || focusedEntry.remotePath) === (entry.id || entry.remotePath);
    if (!cloudListMode) {
      return (
        <button
          key={`${pane}-${entry.id || entry.remotePath}`}
          type="button"
          draggable={!entry.isDirectory}
          onClick={() => focusEntry(entry)}
          onDoubleClick={() => (entry.isDirectory ? openEntry(entry) : importEntry(entry))}
          onDragStart={(event) => {
            if (entry.isDirectory) return;
            event.dataTransfer.effectAllowed = 'copy';
            event.dataTransfer.setData('application/x-cinenox-cloud-entry', JSON.stringify({
              connectionId: activeConnectionId,
              entry,
            }));
          }}
          className={`resolve-tree-flat group min-w-0 text-center text-[9px] transition-[transform,color] duration-150 hover:-translate-y-[1px] ${
            active ? 'text-[#9ef0b4]' : 'text-[#cdd1d8] hover:text-white'
          }`}
          style={{ width: `${cloudCardWidth}px` }}
        >
          <div className="mx-auto mb-2 flex h-[52px] items-center justify-center">
            {entry.isDirectory ? (
              <div className="flex w-[58px] flex-col items-start">
                <div className="ml-1 h-[8px] w-[22px] rounded-t-[3px] bg-gradient-to-b from-[#a9aaad] to-[#8f9094]" />
                <div className="relative -mt-[1px] h-[32px] w-full rounded-[6px] bg-gradient-to-b from-[#a5a6aa] via-[#94959a] to-[#73747a]" />
              </div>
            ) : (
              <div className="flex h-[42px] w-[64px] items-center justify-center rounded-[6px] bg-transparent text-[#8fd0ad]">
                <HardDriveDownload size={18} />
              </div>
            )}
          </div>
          <div className="truncate">{entry.name}</div>
          {importingId === entry.id ? <RefreshCw size={10} className="mx-auto mt-1 animate-spin text-[#9fe7b6]" /> : null}
        </button>
      );
    }
    return (
      <button
        key={`${pane}-${entry.id || entry.remotePath}`}
        type="button"
        draggable={!entry.isDirectory}
        onClick={() => focusEntry(entry)}
        onDoubleClick={() => (entry.isDirectory ? openEntry(entry) : importEntry(entry))}
        onDragStart={(event) => {
          if (entry.isDirectory) return;
          event.dataTransfer.effectAllowed = 'copy';
          event.dataTransfer.setData('application/x-cinenox-cloud-entry', JSON.stringify({
            connectionId: activeConnectionId,
            entry,
          }));
        }}
        className={`resolve-tree-flat group flex h-8 w-full items-center gap-2 px-2 text-left text-[9px] transition-colors ${
          active
            ? 'bg-[#202b24] text-[#9ef0b4]'
            : 'text-[#cdd1d8] hover:bg-[#272a2f] hover:text-white'
        }`}
      >
        <Icon size={12} className={entry.isDirectory ? 'text-[#b8bcc4]' : 'text-[#8fd0ad]'} />
        <span className="min-w-0 flex-1 truncate">{entry.name}</span>
        {entry.isDirectory ? <ChevronRight size={10} className="text-[#8f949d]" /> : null}
        {importingId === entry.id ? <RefreshCw size={10} className="animate-spin text-[#9fe7b6]" /> : null}
      </button>
    );
  };

  const renderTransferCard = (transfer) => {
    const percent = Math.max(0, Math.min(100, Number(transfer.percent) || 0));
    if (!cloudListMode) {
      return (
        <div key={transfer.id} className="min-w-0 text-center text-[9px] text-[#cdd1d8]" style={{ width: `${cloudCardWidth}px` }}>
          <div className="mx-auto mb-2 flex h-[52px] items-center justify-center">
            <div className="flex h-[42px] w-[64px] items-center justify-center rounded-[6px] bg-[#202b24] text-[#9ef0b4]">
              <UploadCloud size={18} />
            </div>
          </div>
          <div className="truncate text-[#f0f2f6]">{transfer.name || 'Uploading'}</div>
          <div className="mt-1 h-1 overflow-hidden rounded-full bg-[#1f2127]">
            <div className="h-full bg-[#79e29a]" style={{ width: `${percent}%` }} />
          </div>
          <div className="mt-1 truncate text-[8px] text-[#9fa5ae]">
            {Math.round(percent)}% · {formatBytes(transfer.bytesPerSecond)}/s · ETA {formatEta(transfer.etaSeconds)}
          </div>
        </div>
      );
    }
    return (
      <div key={transfer.id} className="px-2 py-1 text-[9px] text-[#cdd1d8]">
        <div className="flex items-center gap-2">
          <UploadCloud size={12} className="text-[#9ef0b4]" />
          <span className="min-w-0 flex-1 truncate">{transfer.name || 'Uploading'}</span>
          <span>{Math.round(percent)}%</span>
        </div>
        <div className="mt-1 h-1 overflow-hidden rounded-full bg-[#1f2127]">
          <div className="h-full bg-[#79e29a]" style={{ width: `${percent}%` }} />
        </div>
        <div className="mt-1 truncate text-[8px] text-[#9fa5ae]">{formatBytes(transfer.bytesPerSecond)}/s · ETA {formatEta(transfer.etaSeconds)}</div>
      </div>
    );
  };

  return (
    <aside
      className="relative flex h-full shrink-0 flex-col border-l border-[#222328] bg-[#303138]"
      style={{ width: `${Math.max(300, Math.min(780, Number(width) || 520))}px` }}
      onDragOver={handleCloudDragOver}
      onDrop={handleCloudDrop}
    >
      {showConnectionForm ? (
        <ConnectionForm
          onClose={() => setShowConnectionForm(false)}
          onSaved={async (connection) => {
            setShowConnectionForm(false);
            await refreshConnections();
            setActiveConnectionId(connection.id);
          }}
        />
      ) : null}
      <div className="flex h-8 shrink-0 items-center gap-2 border-b border-[#464850] px-2">
        <Cloud size={12} className="text-[#aeb5c0]" />
        <span className="min-w-0 flex-1 truncate text-[10px] font-semibold text-[#edf0f5]">Cloud Access</span>
        <button type="button" onClick={() => setCloudZoom((value) => Math.max(0, value - 12))} className="resolve-tree-flat text-[#aeb3bc] hover:text-white" title="Zoom Out"><ZoomOut size={12} /></button>
        <input
          type="range"
          min="0"
          max="100"
          value={cloudZoom}
          onChange={(event) => setCloudZoom(Number(event.target.value))}
          className="h-1 w-[58px] accent-[#9da2aa]"
          title="Cloud Zoom"
        />
        <button type="button" onClick={() => setCloudZoom((value) => Math.min(100, value + 12))} className="resolve-tree-flat text-[#aeb3bc] hover:text-white" title="Zoom In"><ZoomIn size={12} /></button>
        <button type="button" onClick={() => setCloudZoom(56)} className="resolve-tree-flat text-[#aeb3bc] hover:text-white" title="Grid View"><LayoutGrid size={12} /></button>
        <button type="button" onClick={() => setCloudZoom(0)} className="resolve-tree-flat text-[#aeb3bc] hover:text-white" title="List View"><List size={12} /></button>
        <button
          type="button"
          title="Upload Local Media To Current Drive Folder"
          disabled={!activeConnectionId || uploading}
          onClick={chooseAndUploadFiles}
          className="resolve-tree-flat text-[#aeb3bc] hover:text-white disabled:opacity-35"
        >
          <UploadCloud size={12} />
        </button>
        <button type="button" title="Add Connection" onClick={() => setShowConnectionForm(true)} className="text-[#aeb3bc] hover:text-white"><Plus size={12} /></button>
        <button type="button" title="Close Cloud Access" onClick={onClose} className="text-[#aeb3bc] hover:text-white"><ChevronRight size={12} /></button>
      </div>
      <div className="flex h-9 shrink-0 items-center gap-1 border-b border-[#40424a] px-2">
        <button type="button" title="Back" disabled={!pathStack.length} onClick={goBack} className="h-6 w-6 text-[#aeb3bc] disabled:opacity-30"><ChevronLeft size={12} className="mx-auto" /></button>
        <select
          value={activeConnectionId}
          onChange={(event) => setActiveConnectionId(event.target.value)}
          className="h-6 min-w-0 flex-1 border-0 bg-[#28292f] px-1 text-[9px] text-[#e4e7ec] outline-none"
        >
          <option value="">No Connection</option>
          {connections.map((connection) => <option key={connection.id} value={connection.id}>{connection.label}</option>)}
        </select>
        <button type="button" title="Refresh" onClick={() => loadEntries()} className="h-6 w-6 text-[#aeb3bc] hover:text-white"><RefreshCw size={11} className="mx-auto" /></button>
      </div>
      {activeConnection ? (
        <div className="flex h-7 shrink-0 items-center gap-2 border-b border-[#3d3f47] px-2 text-[9px] text-[#9fa5ae]">
          <span className="truncate">{providerLabel(activeConnection.provider)}</span>
          <span className="ml-auto truncate">{currentPath === 'root' ? 'My Drive' : currentPath || '/'}</span>
          <button
            type="button"
            title="Remove Connection"
            onClick={async () => {
              await window.cinenoxDesktop?.removeCloudConnection?.(activeConnection.id);
              setActiveConnectionId('');
              await refreshConnections();
            }}
            className="text-[#8f949d] hover:text-[#f0aaaa]"
          >
            <Trash2 size={10} />
          </button>
        </div>
      ) : null}
      <div className="min-h-0 flex-1 grid grid-cols-[110px_minmax(0,1fr)_minmax(0,1fr)] overflow-hidden">
        <div className="min-h-0 border-r border-[#26282f] bg-[#292a30]">
          <div className="h-7 border-b border-[#393b43] px-2 pt-2 text-[8px] font-semibold uppercase tracking-[0.12em] text-[#888f9b]">Services</div>
          <div className="custom-scrollbar min-h-0 overflow-y-auto p-1">
            {connections.map((connection) => {
              const active = connection.id === activeConnectionId;
              return (
                <button
                  key={connection.id}
                  type="button"
                  onClick={() => setActiveConnectionId(connection.id)}
                  className={`resolve-tree-flat mb-1 flex h-9 w-full items-center gap-2 px-2 text-left text-[9px] transition-colors ${
                    active ? 'bg-[#202b24] text-[#9ef0b4]' : 'text-[#c6cbd3] hover:bg-[#30323a] hover:text-white'
                  }`}
                >
                  <ProviderIcon provider={connection.provider} size={12} />
                  <span className="min-w-0 flex-1 truncate">{providerLabel(connection.provider)}</span>
                </button>
              );
            })}
            <button type="button" onClick={() => setShowConnectionForm(true)} className="mt-1 flex h-8 w-full items-center gap-2 px-2 text-left text-[9px] text-[#aeb4be] hover:bg-[#30323a] hover:text-white">
              <Plus size={12} />
              Add
            </button>
          </div>
        </div>
        <div className="min-h-0 border-r border-[#26282f]">
          <div className="flex h-7 items-center gap-2 border-b border-[#393b43] px-2 text-[9px] font-semibold text-[#d7dbe2]">
            <span className="min-w-0 flex-1 truncate">{currentPath === 'root' ? 'My Drive' : focusedEntry?.isDirectory ? focusedEntry.name : currentPath || '/'}</span>
            {loading ? <RefreshCw size={10} className="animate-spin text-[#9fe7b6]" /> : null}
          </div>
          <div className="custom-scrollbar min-h-0 h-[calc(100%-28px)] overflow-y-auto p-1">
            {status ? <div className="m-1 rounded-[4px] bg-[#233128] p-2 text-[9px] leading-4 text-[#b8efc6]">{status}</div> : null}
            {!loading && error ? (
              <div className="m-1 rounded-[4px] bg-[#3c2929] p-2 text-[9px] leading-4 text-[#f0b4b4]">
                <div>
                  {needsGoogleReconnect
                    ? 'Google Drive write permission is missing. Sign in again and approve Drive read/write access.'
                    : driveApiDisabled
                      ? 'Google Drive API is disabled for this Google Cloud project. Enable it once, wait a minute, then retry.'
                    : error}
                </div>
                {needsGoogleReconnect ? (
                  <button type="button" onClick={reconnectGoogleDrive} className="mt-2 h-7 rounded-[4px] border border-[#7d8fa3] bg-[#293542] px-3 font-semibold text-[#dcecff] hover:bg-[#314253]">
                    Reconnect Google Drive
                  </button>
                ) : null}
                {driveApiDisabled ? (
                  <div className="mt-2 flex gap-2">
                    <button type="button" onClick={() => window.cinenoxDesktop?.openExternalUrl?.(driveActivationUrl)} className="h-7 rounded-[4px] border border-[#7d8fa3] bg-[#293542] px-3 font-semibold text-[#dcecff] hover:bg-[#314253]">
                      Enable API
                    </button>
                    <button type="button" onClick={() => loadEntries()} className="h-7 rounded-[4px] border border-[#5f665f] bg-[#303630] px-3 font-semibold text-[#d7e3d7] hover:bg-[#394139]">
                      Retry
                    </button>
                  </div>
                ) : null}
              </div>
            ) : null}
            {!loading && !error && !activeConnection ? (
              <button type="button" onClick={() => setShowConnectionForm(true)} className="flex h-full min-h-[160px] w-full flex-col items-center justify-center gap-3 text-[#9ea4ad] hover:text-white">
                <Plus size={18} />
                <span className="text-[9px]">Connect cloud storage</span>
              </button>
            ) : null}
            {!loading && activeConnection ? (
              <div
                className={cloudListMode ? 'flex flex-col gap-1' : 'grid gap-4 p-2'}
                style={cloudListMode ? undefined : { gridTemplateColumns: `repeat(auto-fill, minmax(${cloudCardWidth}px, ${cloudCardWidth}px))` }}
              >
                {visibleUploadTransfers.map(renderTransferCard)}
                {entries.map((entry) => renderEntryButton(entry, 'main'))}
              </div>
            ) : null}
          </div>
        </div>
        <div className="min-h-0">
          <div className="flex h-7 items-center gap-2 border-b border-[#393b43] px-2 text-[9px] font-semibold text-[#d7dbe2]">
            <span className="min-w-0 flex-1 truncate">{focusedEntry?.name || 'Preview'}</span>
            {childLoading ? <RefreshCw size={10} className="animate-spin text-[#9fe7b6]" /> : null}
          </div>
          <div className="custom-scrollbar h-[calc(100%-28px)] overflow-y-auto p-1">
            {!focusedEntry ? (
              <div className="flex h-full min-h-[150px] items-center justify-center px-5 text-center text-[9px] leading-4 text-[#8f959f]">
                Click a folder to view its contents here.
              </div>
            ) : focusedEntry.isDirectory ? (
              childEntries.length || childLoading
                ? (
                  <div
                    className={cloudListMode ? 'flex flex-col gap-1' : 'grid gap-4 p-2'}
                    style={cloudListMode ? undefined : { gridTemplateColumns: `repeat(auto-fill, minmax(${cloudCardWidth}px, ${cloudCardWidth}px))` }}
                  >
                    {childEntries.map((entry) => renderEntryButton(entry, 'child'))}
                  </div>
                )
                : <div className="p-3 text-center text-[9px] text-[#8f959f]">Empty folder</div>
            ) : (
              <div className="space-y-2 p-2 text-[9px] leading-4 text-[#aeb4bd]">
                <div className="text-[#edf0f5]">{focusedEntry.name}</div>
                <div>{formatBytes(focusedEntry.size)}</div>
                <button type="button" onClick={() => importEntry(focusedEntry)} className="h-7 rounded-[4px] border border-[#5a7a64] bg-[#294333] px-3 font-semibold text-[#aff0c0] hover:bg-[#31513d]">
                  Import To Media Pool
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
      <div className="shrink-0 border-t border-[#42444c] px-2 py-2 text-[8px] leading-3 text-[#8f959f]">
        <div>Double-click or drag cloud footage into Media Pool. Drop local media here to upload to Drive.</div>
        {transferItems.length ? (
          <div className="custom-scrollbar mt-2 max-h-[112px] space-y-1 overflow-y-auto pr-1">
            {transferItems.map((item) => (
              <div key={item.id} className="rounded-[4px] bg-[#25272e] px-2 py-1">
                <div className="flex items-center gap-2 text-[#cdd3dc]">
                  {item.status === 'completed' ? <CheckCircle2 size={10} className="text-[#75b8ff]" /> : null}
                  <span className={`uppercase ${item.status === 'completed' ? 'text-[#75b8ff]' : 'text-[#8fd0ad]'}`}>
                    {item.status === 'completed' ? 'Completed' : item.direction}
                  </span>
                  <span className="min-w-0 flex-1 truncate">{item.name}</span>
                  <span>{Math.round(item.percent || 0)}%</span>
                </div>
                <div className="mt-1 h-1 overflow-hidden rounded-full bg-[#191b20]">
                  <div className={`h-full ${item.status === 'error' ? 'bg-[#d46a6a]' : item.status === 'completed' ? 'bg-[#4da3ff]' : 'bg-[#79e29a]'}`} style={{ width: `${Math.max(0, Math.min(100, Number(item.percent) || 0))}%` }} />
                </div>
                <div className="mt-1 flex gap-2 text-[#8f959f]">
                  <span>{item.status === 'completed' ? `${item.direction === 'upload' ? 'Upload' : 'Download'} completed` : `${formatBytes(item.bytesPerSecond)}/s`}</span>
                  <span>{formatBytes(item.bytesTransferred)} / {formatBytes(item.totalBytes)}</span>
                  {item.status === 'completed' ? null : <span>ETA {formatEta(item.etaSeconds)}</span>}
                </div>
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </aside>
  );
}

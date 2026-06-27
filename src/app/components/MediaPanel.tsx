import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search, ChevronDown, ChevronLeft, ChevronRight, Folder, Film, Music, Image as ImageIcon, Plus, ZoomIn, ZoomOut, Layers3, FileText, Cloud, Bot, Download, Pencil } from 'lucide-react';

export const DEFAULT_MEDIA_ITEM = null;

function mediaIconForKind(kind) {
  if (kind === 'audio') return Music;
  if (kind === 'image') return ImageIcon;
  if (kind === 'vfx') return Layers3;
  if (kind === 'raw') return FileText;
  if (kind === 'lut') return FileText;
  if (kind === 'subtitle') return FileText;
  if (kind === '3d') return Layers3;
  return Film;
}

function mediaAccentForKind(kind) {
  if (kind === 'audio') return 'from-[#5f82a6] to-[#87a6c2]';
  if (kind === 'image') return 'from-[#7c7e88] to-[#b2b3b8]';
  if (kind === 'raw') return 'from-[#9c7657] to-[#c3a482]';
  if (kind === 'subtitle') return 'from-[#788596] to-[#b6bec9]';
  if (kind === 'vfx') return 'from-[#6f8590] to-[#a7bac2]';
  if (kind === '3d') return 'from-[#707d8a] to-[#b3bdc8]';
  return 'from-[#6f7f8b] to-[#b3bcc3]';
}

function assetLabel(item) {
  if (item?.kind) return item.kind.toUpperCase();
  if (item?.type) return String(item.type).toUpperCase();
  return 'MEDIA';
}

function splitFileDisplayName(name = '') {
  const value = String(name || '').trim();
  if (!value) return { stem: '', ext: '' };
  const lastDot = value.lastIndexOf('.');
  if (lastDot <= 0 || lastDot === value.length - 1) {
    return { stem: value, ext: '' };
  }
  return {
    stem: value.slice(0, lastDot),
    ext: value.slice(lastDot),
  };
}

function formatMediaDetail(item = {}) {
  const seconds = Number(item.durationSeconds);
  const fps = Number(item.fps);
  const parts = [];
  if (Number.isFinite(seconds) && seconds > 0) {
    parts.push(`${seconds >= 10 ? seconds.toFixed(0) : seconds.toFixed(1)}s`);
  }
  if (Number.isFinite(seconds) && Number.isFinite(fps) && fps > 0) {
    parts.push(`${Math.max(1, Math.round(seconds * fps))}f`);
  } else if (item.res) {
    parts.push(String(item.res));
  }
  if (!parts.length && item.kind === 'audio') parts.push('Audio');
  return parts.join(' · ');
}

function PoolBinIcon({ bin, active = false }) {
  const signature = `${bin?.id || ''} ${bin?.label || ''}`.toLowerCase();
  if (signature.includes('google') || signature.includes('drive')) {
    return (
      <span className="relative inline-block h-[11px] w-[12px] shrink-0" aria-label="Google Drive">
        <span className="absolute left-[4px] top-0 h-[9px] w-[4px] -skew-x-[28deg] rounded-[1px] bg-[#4f8df7]" />
        <span className="absolute bottom-0 left-[1px] h-[4px] w-[9px] -skew-x-[28deg] rounded-[1px] bg-[#f4c542]" />
        <span className="absolute left-0 top-[3px] h-[8px] w-[4px] skew-x-[28deg] rounded-[1px] bg-[#44b86a]" />
      </span>
    );
  }
  const className = active ? 'text-[#9fc4ff]' : 'text-[#a8abb1]';
  if (signature.includes('dowan') || signature.includes('realdepth') || signature.includes('ai')) return <Bot size={12} className={className} />;
  if (signature.includes('download')) return <Download size={12} className={className} />;
  if (signature.includes('cloud')) return <Cloud size={12} className={className} />;
  return <Folder size={12} className={className} />;
}

function toLocalFileSrc(targetPath = '') {
  if (!targetPath) return '';
  return window.cinenoxDesktop?.getMediaUrl?.(targetPath) || targetPath;
}

function useNearViewport(rootMargin = '260px') {
  const ref = useRef(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element) return undefined;
    if (typeof IntersectionObserver === 'undefined') {
      setIsVisible(true);
      return undefined;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) {
        setIsVisible(true);
        observer.disconnect();
      }
    }, { rootMargin });
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, [rootMargin]);

  return [ref, isVisible];
}

function MediaThumbnail({ item, thumbnailPath = '', onRequestThumbnail }) {
  const [thumbnailRef, isVisible] = useNearViewport();
  const [isOffline, setIsOffline] = useState(false);
  const src = thumbnailPath
    ? toLocalFileSrc(thumbnailPath)
    : (item?.kind === 'image' || item?.type === 'image')
      ? toLocalFileSrc(item?.path || '')
      : '';

  useEffect(() => {
    if (!isVisible || src || !item?.path || !onRequestThumbnail) return;
    onRequestThumbnail(item.path).catch(() => {});
  }, [isVisible, item?.path, onRequestThumbnail, src]);

  useEffect(() => {
    let active = true;
    if (!isVisible || !item?.path || !window.cinenoxDesktop?.getMediaStatus) return undefined;
    window.cinenoxDesktop.getMediaStatus(item.path).then((result) => {
      if (!active) return;
      setIsOffline(result?.status === 'missing' || result?.exists === false);
    }).catch(() => {});
    return () => {
      active = false;
    };
  }, [isVisible, item?.path]);

  return (
    <div ref={thumbnailRef} className="absolute inset-0">
      {isOffline ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[linear-gradient(180deg,#1a1111_0%,#100b0b_100%)] text-[#f2c5c5]">
          <Film size={20} className="mb-2 opacity-80" />
          <div className="text-[10px] font-semibold tracking-[0.18em]">MEDIA OFFLINE</div>
        </div>
      ) : null}
      {src && !isOffline ? <img src={src} alt="" className="absolute inset-0 h-full w-full object-cover" loading="lazy" decoding="async" /> : null}
    </div>
  );
}

export function MediaPanel({
  items = [],
  storageRoots = [],
  poolBins = [],
  allowStorageBrowser = true,
  selectedPoolBin = 'master',
  selectedMediaId = null,
  selectedMediaPath = '',
  onSelectMedia,
  onImportMedia,
  onImportLocalHdd,
  onImportDroppedFiles,
  onAppendMedia,
  onOpenMedia,
  onMediaAction,
  getDragPayload,
  getThumbnailPath,
  onRequestThumbnail,
  browserEntries = [],
  currentFolderPath = '',
  storageLoading = false,
  storageError = '',
  canGoBack = false,
  canGoForward = false,
  onOpenFolder,
  onBackFolder,
  onForwardFolder,
  onUpFolder,
  onOpenBrowserItem,
  onImportBrowserItem,
  onRenameBrowserItem,
  onDeleteBrowserItem,
  onSelectPoolBin,
  onCreatePoolBin,
  onRenamePoolBin,
  onDeletePoolBin,
  onMovePoolBin,
  onMoveMediaToBin,
  collapsed = false,
  onToggleCollapsed,
  appearance = 'default',
  searchRevision = 0,
  renameRevision = 0,
  createBinRevision = 0,
}) {
  const footageAppearance = appearance === 'footage';
  const [activePane, setActivePane] = useState('pool');
  const [thumbZoomIndex, setThumbZoomIndex] = useState(() => (footageAppearance ? 1 : 0));
  const [query, setQuery] = useState('');
  const [showSearch, setShowSearch] = useState(false);
  const [contextMenu, setContextMenu] = useState(null);
  const [renamingItemId, setRenamingItemId] = useState('');
  const [renamingValue, setRenamingValue] = useState('');
  const [creatingBin, setCreatingBin] = useState(false);
  const [newBinName, setNewBinName] = useState('');
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(0);
  const [viewportWidth, setViewportWidth] = useState(0);
  const scrollRef = useRef(null);
  const lastStoragePathRef = useRef('');

  useEffect(() => {
    if (!searchRevision) return;
    setShowSearch(true);
  }, [searchRevision]);

  useEffect(() => {
    if (!createBinRevision) return;
    setCreatingBin(true);
    setNewBinName('');
  }, [createBinRevision]);
  const activeFolderLabel = useMemo(() => {
    if (!currentFolderPath) return 'Storage Browser';
    return currentFolderPath.replace(/[\\/]+$/, '').split(/[\\/]/).filter(Boolean).pop() || currentFolderPath;
  }, [currentFolderPath]);
  const zoomStops = footageAppearance ? [0, 104, 120, 136, 152, 172] : [0, 88, 104, 120, 140, 164, 188];
  const gridMinWidth = zoomStops[Math.min(thumbZoomIndex, zoomStops.length - 1)] || 120;
  const gridColumns = `repeat(auto-fill, minmax(${gridMinWidth}px, 1fr))`;
  const effectiveViewMode = thumbZoomIndex === 0 ? 'list' : 'grid';
  const showThumbnails = effectiveViewMode === 'grid';
  const showMediaDetailLine = effectiveViewMode === 'grid';
  const activePoolBin = useMemo(() => (
    poolBins.find((bin) => bin.id === selectedPoolBin) || poolBins[0] || { id: 'master', label: 'Master', count: items.length }
  ), [items.length, poolBins, selectedPoolBin]);
  const poolItems = useMemo(() => {
    if (!selectedPoolBin || selectedPoolBin === 'master' || selectedPoolBin === 'all') return items;
    return items.filter((item) => item.binId === selectedPoolBin);
  }, [items, selectedPoolBin]);
  const visibleBrowserItems = useMemo(() => {
    if (!Array.isArray(browserEntries) || !browserEntries.length) return [];
    const importedByPath = new Map(items.map((item) => [item.path, item]).filter(([itemPath]) => Boolean(itemPath)));
    return browserEntries.map((entry, index) => {
      if (entry.isDirectory) {
        return {
          id: entry.id || entry.path || `browser_dir_${index}`,
          name: entry.label || entry.name || 'Folder',
          label: entry.label || entry.name || 'Folder',
          kind: 'folder',
          type: 'folder',
          path: entry.path || '',
          isDirectory: true,
          browserEntry: entry,
          imported: false,
          duration: 'Folder',
        };
      }
      const importedAsset = importedByPath.get(entry.path);
      if (importedAsset) {
        return {
          ...importedAsset,
          browserEntry: entry,
          imported: true,
        };
      }
      return {
        id: entry.id || entry.path || `browser_file_${index}`,
        name: entry.label || entry.name || 'Media',
        label: entry.label || entry.name || 'Media',
        kind: entry.kind || 'video',
        type: entry.kind || 'video',
        path: entry.path || '',
        folderPath: currentFolderPath,
        isDirectory: false,
        browserEntry: entry,
        browserPending: true,
        imported: false,
        duration: entry.kind === 'audio' ? 'Audio' : 'Ready to import',
        durationSeconds: 0,
        res: entry.kind === 'audio' ? '48kHz' : 'Storage Browser',
        fps: entry.kind === 'audio' ? '' : '',
      };
    });
  }, [browserEntries, currentFolderPath, items]);
  const mediaItems = allowStorageBrowser && activePane === 'storage' ? visibleBrowserItems : poolItems;

  const selectedMediaItem = useMemo(() => {
    return mediaItems.find((item) => item.id === selectedMediaId)
      || mediaItems.find((item) => item.path && item.path === selectedMediaPath)
      || null;
  }, [mediaItems, selectedMediaId, selectedMediaPath]);

  useEffect(() => {
    if (!renameRevision || !selectedMediaItem?.id || selectedMediaItem.isDirectory) return;
    setRenamingItemId(selectedMediaItem.id);
    setRenamingValue(selectedMediaItem.name || '');
  }, [renameRevision]);

  const commitMediaRename = (item) => {
    const nextName = renamingValue.trim();
    if (nextName && item?.id) onMediaAction?.('renameTo', { ...item, nextName });
    setRenamingItemId('');
    setRenamingValue('');
  };

  const commitNewBin = () => {
    const name = newBinName.trim();
    if (name) onCreatePoolBin?.(name);
    setCreatingBin(false);
    setNewBinName('');
  };
  const projectMediaLabel = mediaItems.length ? `${mediaItems.length} item${mediaItems.length === 1 ? '' : 's'}` : 'No items';
  const filteredItems = useMemo(() => mediaItems.filter((item) => {
    if (!query) return true;
    const searchHaystack = [item.name, item.label, item.path].filter(Boolean).join(' ').toLowerCase();
    return searchHaystack.includes(query.toLowerCase());
  }), [mediaItems, query]);
  const storageFolders = useMemo(() => (
    browserEntries.filter((entry) => entry.isDirectory)
  ), [browserEntries]);

  useEffect(() => {
    if (!allowStorageBrowser && activePane !== 'pool') {
      setActivePane('pool');
      return;
    }
    if (!currentFolderPath || currentFolderPath === lastStoragePathRef.current) return;
    lastStoragePathRef.current = currentFolderPath;
    if (allowStorageBrowser) setActivePane('storage');
  }, [activePane, allowStorageBrowser, currentFolderPath]);

  useEffect(() => {
    const element = scrollRef.current;
    if (!element) return undefined;
    const measure = () => {
      setViewportHeight(element.clientHeight || 0);
      setViewportWidth(element.clientWidth || 0);
    };
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(element);
    window.addEventListener('resize', measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);

  const virtualization = useMemo(() => {
    const gap = 8;
    const overscanRows = 3;
    const listRowHeight = 54;
    const gridColumnCount = effectiveViewMode === 'grid'
      ? Math.max(1, Math.floor((Math.max(viewportWidth, gridMinWidth) + gap) / (gridMinWidth + gap)))
      : 1;
    const gridRowHeight = Math.max(108, Math.round((gridMinWidth * (10 / 16)) + 48));
    const rowHeight = effectiveViewMode === 'grid' ? gridRowHeight : listRowHeight;
    const totalRows = effectiveViewMode === 'grid'
      ? Math.ceil(filteredItems.length / gridColumnCount)
      : filteredItems.length;
    const viewportBottom = scrollTop + Math.max(viewportHeight, rowHeight);
    const startRow = Math.max(0, Math.floor(scrollTop / rowHeight) - overscanRows);
    const endRow = Math.min(totalRows, Math.ceil(viewportBottom / rowHeight) + overscanRows);
    const startIndex = effectiveViewMode === 'grid' ? startRow * gridColumnCount : startRow;
    const endIndex = effectiveViewMode === 'grid' ? endRow * gridColumnCount : endRow;
    return {
      items: filteredItems.slice(startIndex, endIndex),
      topSpacer: startRow * rowHeight,
      bottomSpacer: Math.max(0, (totalRows - endRow) * rowHeight),
    };
  }, [effectiveViewMode, filteredItems, gridMinWidth, scrollTop, viewportHeight, viewportWidth]);

  useEffect(() => {
    if (!contextMenu) return undefined;
    const close = () => setContextMenu(null);
    window.addEventListener('pointerdown', close);
    window.addEventListener('blur', close);
    return () => {
      window.removeEventListener('pointerdown', close);
      window.removeEventListener('blur', close);
    };
  }, [contextMenu]);

  useEffect(() => {
    setScrollTop(0);
  }, [activePane, query, selectedPoolBin]);

  const handleStorageDrop = (event, targetBinId = 'master') => {
    const raw = event.dataTransfer?.getData('application/x-cutx-storage-entry');
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw);
      const normalizedBinId = !targetBinId || targetBinId === 'master' ? 'master' : targetBinId;
      onImportBrowserItem?.(parsed, normalizedBinId);
    } catch {
      // Ignore malformed drag payloads.
    }
  };

  const handlePoolBinDrop = (event, bin) => {
    if (bin && !isMoveableBin(bin)) return;
    const mediaRaw = event.dataTransfer?.getData('application/x-cinenox-media');
    if (mediaRaw) {
      try {
        const parsed = JSON.parse(mediaRaw);
        if (parsed?.assetId) {
          const targetBinId = !bin || bin.id === 'master' ? '' : bin.id;
          onMoveMediaToBin?.(parsed.assetId, targetBinId);
          return;
        }
      } catch {
        // Ignore malformed pool drag payloads.
      }
    }
    handleStorageDrop(event, bin?.id || 'master');
  };

  const createPoolBin = (parentId = '') => {
    const nextName = window.prompt('Create media bin', '');
    if (nextName?.trim()) {
      onCreatePoolBin?.(nextName.trim(), { parentId: parentId === 'master' ? '' : parentId });
    }
  };

  const openStoragePicker = () => {
    setActivePane('storage');
    onImportLocalHdd?.();
  };

  const isMoveableBin = (bin) => !bin?.system || bin?.id === 'master';
  const manualBins = poolBins.filter((bin) => !bin.system);
  const footageMasterBin = poolBins.find((bin) => bin.id === 'master' || String(bin.label || '').toLowerCase() === 'master') || { id: 'master', label: 'Master', count: items.length, system: true };
  const footageDownloadBins = poolBins.filter((bin) => {
    const signature = `${bin?.id || ''} ${bin?.label || ''}`.toLowerCase();
    return signature.includes('cloud') || signature.includes('google drive') || signature.includes('realdepth ai') || signature.includes('downloads');
  }).filter((bin) => bin.id !== footageMasterBin.id);
  const footageOtherBins = manualBins.filter((bin) => {
    const signature = `${bin?.id || ''} ${bin?.label || ''}`.toLowerCase();
    return !signature.includes('cloud') && !signature.includes('google drive') && !signature.includes('realdepth ai') && !signature.includes('downloads');
  });

  const movePoolBin = (bin) => {
    if (!bin || bin.system) return;
    const choices = ['master', ...manualBins.filter((item) => item.id !== bin.id).map((item) => item.label)];
    const nextParentLabel = window.prompt(`Move "${bin.label}" under which parent bin?\n${choices.join('\n')}`, bin.parentId ? (manualBins.find((item) => item.id === bin.parentId)?.label || 'master') : 'master');
    if (!nextParentLabel?.trim()) return;
    const normalized = nextParentLabel.trim().toLowerCase();
    if (normalized === 'master') {
      onMovePoolBin?.(bin.id, '');
      return;
    }
    const target = manualBins.find((item) => item.label.toLowerCase() === normalized);
    if (target) onMovePoolBin?.(bin.id, target.id);
  };

  const renamePoolBin = (bin) => {
    if (!bin || bin.system) return;
    const nextName = window.prompt('Rename media bin', bin.label || '');
    if (nextName?.trim()) onRenamePoolBin?.(bin.id, nextName.trim());
  };

  const deletePoolBin = (bin) => {
    if (!bin || bin.system) return;
    if (window.confirm(`Delete bin "${bin.label}"? Clips inside it will move back to Master.`)) {
      onDeletePoolBin?.(bin.id);
    }
  };

  return (
    <div
      className={`cutx-panel media-panel-${appearance} w-full h-full ${footageAppearance ? 'bg-[#2a2f36]' : 'bg-[#303138]'} ${footageAppearance ? 'border-r-0' : 'border-r border-[#1f2025]'} flex flex-col shrink-0 text-[11px] transition-all duration-200`}
      data-cutx-shortcut-scope="media"
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        const files = Array.from(event.dataTransfer?.files || []);
        if (files.length) onImportDroppedFiles?.(files);
      }}
    >
      <div className={`${footageAppearance && !collapsed ? 'hidden' : 'flex'} h-9 items-center justify-between px-2 border-b border-[#1f2025] ${footageAppearance ? 'bg-[#22272e]' : 'bg-[linear-gradient(180deg,#34353b_0%,#2a2b31_100%)]'}`}>
        {collapsed ? (
          <button
            onClick={onToggleCollapsed}
            className="w-full flex items-center justify-center text-[#8a9494] hover:text-[#e4ebea] rounded-lg"
            title="Open media panel"
          >
            <ChevronRight size={14} />
          </button>
        ) : (
          <>
            <div className="flex flex-col min-w-0">
              <span className="text-[10px] font-semibold text-[#eeeeee] leading-none tracking-[0.05em]">Media Pool</span>
              {!footageAppearance ? <span className="text-[9px] text-[#a8abb1] mt-0.5">Storage Browser separate from Media Pool</span> : null}
            </div>
            <div className="flex items-center gap-1">
              {!footageAppearance && allowStorageBrowser ? (
                <div className="flex items-center gap-1 rounded-lg bg-transparent p-0">
                  <button
                    type="button"
                    onClick={() => setActivePane('pool')}
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={(event) => {
                      event.preventDefault();
                      handleStorageDrop(event, 'master');
                      setActivePane('pool');
                    }}
                    className={`px-2.5 h-6 text-[10px] ${activePane === 'pool' ? 'text-[#eef4ff]' : 'text-[#c5c8ce] hover:text-[#ffffff]'}`}
                    title="Media Pool"
                  >
                    Pool
                  </button>
                  <button
                    type="button"
                    onClick={() => setActivePane('storage')}
                    className={`px-2.5 h-6 text-[10px] ${activePane === 'storage' ? 'text-[#eef4ff]' : 'text-[#c5c8ce] hover:text-[#ffffff]'}`}
                    title="Storage Browser"
                  >
                    Storage
                  </button>
                </div>
              ) : null}
              {!footageAppearance && allowStorageBrowser && activePane === 'storage' ? (
                <>
                  <button
                    className="w-6 h-6 flex items-center justify-center text-[#b7bac0] hover:text-[#ffffff]"
                    title="Back"
                    disabled={!canGoBack}
                    onClick={() => onBackFolder?.()}
                  >
                    <ChevronLeft size={12} />
                  </button>
                  <button
                    className="w-6 h-6 flex items-center justify-center text-[#b7bac0] hover:text-[#ffffff]"
                    title="Forward"
                    disabled={!canGoForward}
                    onClick={() => onForwardFolder?.()}
                  >
                    <ChevronRight size={12} />
                  </button>
                  <button
                    className="w-6 h-6 flex items-center justify-center text-[#b7bac0] hover:text-[#ffffff]"
                    title="Up one folder"
                    disabled={!currentFolderPath}
                    onClick={() => onUpFolder?.()}
                  >
                    <ChevronDown size={12} className="-rotate-90" />
                  </button>
                  <button
                    className="w-6 h-6 flex items-center justify-center text-[#b7bac0] hover:text-[#ffffff]"
                    title="Open storage folder"
                    onClick={openStoragePicker}
                  >
                    <Folder size={12} />
                  </button>
                </>
              ) : (
                <>
                  {!footageAppearance && allowStorageBrowser ? (
                    <button
                      className="w-6 h-6 flex items-center justify-center text-[#b7bac0] hover:text-[#ffffff]"
                      title="Browse storage"
                      onClick={openStoragePicker}
                    >
                      <Folder size={12} />
                    </button>
                  ) : null}
                  <button
                    className="w-7 h-7 flex items-center justify-center text-[#b7bac0] hover:text-[#ffffff] hover:bg-[#3b3d44]"
                    title="Import files"
                    onClick={() => onImportMedia?.()}
                  >
                    <Plus size={12} />
                  </button>
                </>
              )}
                <button
                  onClick={() => setShowSearch((value) => !value)}
                  className="w-6 h-6 flex items-center justify-center text-[#b7bac0] hover:text-[#ffffff]"
                  title="Search"
                >
                  <Search size={12} />
                </button>
              {!footageAppearance && activePane === 'pool' ? (
                  <button
                    className="w-6 h-6 flex items-center justify-center text-[#b7bac0] hover:text-[#ffffff]"
                    title="Create media bin"
                    onClick={createPoolBin}
                  >
                    <Plus size={12} />
                  </button>
                ) : null}
              <button
                onClick={onToggleCollapsed}
                className="w-6 h-6 flex items-center justify-center text-[#b7bac0] hover:text-[#ffffff]"
                title="Minimize media panel"
              >
                <ChevronLeft size={12} />
              </button>
            </div>
          </>
        )}
      </div>

      {collapsed ? (
        <div className="flex-1 flex flex-col items-center justify-start gap-2 py-2 bg-[#2b2c32]">
          <button className="w-7 h-7 bg-[#3b3d44] text-[#eeeeee] flex items-center justify-center" title="Video">
            <Film size={14} />
          </button>
          <button className="w-7 h-7 bg-[#2e3036] text-[#a8abb1] flex items-center justify-center border border-[#44464d]" title="Audio">
            <Music size={14} />
          </button>
          <button className="w-7 h-7 bg-[#2e3036] text-[#a8abb1] flex items-center justify-center border border-[#44464d]" title="Images">
            <ImageIcon size={14} />
          </button>
        </div>
      ) : (
        <div className="flex flex-1 overflow-hidden">
          <div className={`${footageAppearance ? 'w-[116px] bg-[#2a2f36]' : 'w-[136px] bg-[#303138] border-r border-[#1f2025]'} overflow-y-auto py-1 flex flex-col gap-1 shrink-0`}>
            {activePane === 'pool' ? (
              footageAppearance ? (
                <div className="flex h-full flex-col bg-[#2a2f36]">
                  <div
                    className="px-2 pt-1.5 pb-1"
                    onContextMenu={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      setContextMenu({ x: event.clientX, y: event.clientY, item: footageMasterBin, kind: 'bin' });
                    }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 pt-[1px] text-[10px] font-semibold leading-none text-[#f0f2f6]">Master</div>
                      <div className="flex items-center gap-1 shrink-0">
                        <div className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#223229] px-1 text-[9px] font-semibold text-[#9ae49f]">
                          {activePoolBin.count ?? items.length}
                        </div>
                        <button
                          type="button"
                          onClick={() => setCreatingBin(true)}
                          className="flex h-5 w-5 items-center justify-center rounded-none border-0 bg-transparent text-[#dbe0e6] transition hover:text-[#ffffff]"
                          style={{ background: 'transparent', border: 'none', boxShadow: 'none', borderRadius: 0, outline: 'none', WebkitAppearance: 'none', appearance: 'none' }}
                          title="Rename / Edit"
                        >
                          <Pencil size={9} />
                        </button>
                        <button
                          type="button"
                          onClick={() => createPoolBin('master')}
                          className="flex h-5 w-5 items-center justify-center rounded-none border-0 bg-transparent text-[#dbe0e6] transition hover:text-[#ffffff]"
                          style={{ background: 'transparent', border: 'none', boxShadow: 'none', borderRadius: 0, outline: 'none', WebkitAppearance: 'none', appearance: 'none' }}
                          title="Create Bin"
                        >
                          <Plus size={10} />
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="px-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setActivePane('pool');
                        onSelectPoolBin?.(footageMasterBin.id);
                      }}
                      onContextMenu={(event) => {
                        event.preventDefault();
                        event.stopPropagation();
                        setContextMenu({ x: event.clientX, y: event.clientY, item: footageMasterBin, kind: 'bin' });
                      }}
                      className={`relative flex h-5 w-full items-center justify-between text-left transition ${
                        selectedPoolBin === footageMasterBin.id ? 'text-[#eef4ff]' : 'text-[#d8dbe2] hover:text-[#eef4ff]'
                      }`}
                      style={{ background: 'transparent', border: 'none', boxShadow: 'none', borderRadius: 0, outline: 'none', WebkitAppearance: 'none', appearance: 'none' }}
                    >
                      <div className="flex items-center gap-1 min-w-0">
                        <PoolBinIcon bin={footageMasterBin} active={selectedPoolBin === footageMasterBin.id} />
                        <span className="truncate text-[10px] font-semibold leading-none">Master</span>
                      </div>
                      <span className="text-[9px] text-[#b8bcc4]">{footageMasterBin.count}</span>
                    </button>
                  </div>

                  <div className="flex-1 min-h-[72px]" />

                  <div className="bg-[#1f2328] px-2 pb-2 pt-2">
                    <div className="mb-1 px-1 text-[7px] font-semibold uppercase tracking-[0.26em] text-[#8e939d]">Downloads</div>
                    <div className="flex flex-col gap-0.5">
                      {footageDownloadBins.map((bin) => {
                        const active = selectedPoolBin === bin.id;
                        return (
                          <button
                            key={bin.id}
                            type="button"
                            onClick={() => {
                              setActivePane('pool');
                              onSelectPoolBin?.(bin.id);
                            }}
                            onDragOver={(event) => {
                              if (isMoveableBin(bin)) event.preventDefault();
                            }}
                            onDrop={(event) => {
                              event.preventDefault();
                              handlePoolBinDrop(event, bin);
                              setActivePane('pool');
                            }}
                            onContextMenu={(event) => {
                              event.preventDefault();
                              event.stopPropagation();
                              setContextMenu({ x: event.clientX, y: event.clientY, item: bin, kind: 'bin' });
                            }}
                            className={`relative flex h-5 items-center justify-between px-0.5 text-left transition ${
                              active ? 'text-[#eef4ff]' : 'text-[#d8dbe2] hover:text-[#eef4ff]'
                            }`}
                            style={{ background: 'transparent', border: 'none', boxShadow: 'none', borderRadius: 0, outline: 'none', WebkitAppearance: 'none', appearance: 'none' }}
                          >
                            <div className={`flex items-center min-w-0 ${String(bin.label || '').toLowerCase() === 'google drive' ? 'gap-0.5 pl-2.5' : 'gap-1'}`}>
                              <PoolBinIcon bin={bin} active={active} />
                              <span className={`truncate leading-none ${String(bin.label || '').toLowerCase() === 'google drive' ? 'text-[10px] font-medium' : 'text-[10px] font-semibold'}`}>
                                {bin.label}
                              </span>
                            </div>
                            <span className="text-[9px] text-[#b8bcc4]">{bin.count}</span>
                          </button>
                        );
                      })}
                    </div>

                    {footageOtherBins.length ? (
                      <>
                        <div className="mt-2 mb-1 px-1 text-[7px] font-semibold uppercase tracking-[0.26em] text-[#8e939d]">Other</div>
                        <div className="flex flex-col gap-0.5">
                          {footageOtherBins.map((bin) => {
                            const active = selectedPoolBin === bin.id;
                            return (
                              <button
                                key={bin.id}
                                type="button"
                                onClick={() => {
                                  setActivePane('pool');
                                  onSelectPoolBin?.(bin.id);
                                }}
                                onDragOver={(event) => {
                                  if (isMoveableBin(bin)) event.preventDefault();
                                }}
                                onDrop={(event) => {
                                  event.preventDefault();
                                  handlePoolBinDrop(event, bin);
                                  setActivePane('pool');
                                }}
                                onContextMenu={(event) => {
                                  event.preventDefault();
                                  event.stopPropagation();
                                  setContextMenu({ x: event.clientX, y: event.clientY, item: bin, kind: 'bin' });
                                }}
                                className={`relative flex h-5 items-center justify-between px-0.5 text-left transition ${
                                  active ? 'text-[#eef4ff]' : 'text-[#d8dbe2] hover:text-[#eef4ff]'
                                }`}
                                style={{ background: 'transparent', border: 'none', boxShadow: 'none', borderRadius: 0, outline: 'none', WebkitAppearance: 'none', appearance: 'none' }}
                              >
                                <div className="flex items-center gap-1 min-w-0">
                                  <PoolBinIcon bin={bin} active={active} />
                                  <span className="truncate text-[10px] font-medium leading-none">{bin.label}</span>
                                </div>
                                <span className="text-[9px] text-[#b8bcc4]">{bin.count}</span>
                              </button>
                            );
                          })}
                        </div>
                      </>
                    ) : null}

                    {creatingBin ? (
                      <div className="mt-1.5">
                        <input
                          autoFocus
                          value={newBinName}
                          onChange={(event) => setNewBinName(event.target.value)}
                          onKeyDown={(event) => {
                            event.stopPropagation();
                            if (event.key === 'Enter') commitNewBin();
                            if (event.key === 'Escape') setCreatingBin(false);
                          }}
                          onBlur={commitNewBin}
                          placeholder="New bin"
                          className="h-[24px] w-full rounded-[6px] border border-[#4c515d] bg-[#2f323b] px-2 text-[9px] text-[#eef2f6] outline-none ring-1 ring-[#5d97ff]/55 placeholder:text-[#6f7680]"
                        />
                      </div>
                    ) : null}
                  </div>
                </div>
              ) : (
                <div className="flex h-full flex-col">
                  <div className="px-2">
                    <div className="border-0 bg-transparent px-2 py-1.5 text-[#eeeeee] flex items-center justify-between">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <Folder size={12} fill="#b7bac0" className="text-[#b7bac0] shrink-0" />
                        <span className="truncate text-[11px] font-medium">Media Pool</span>
                      </div>
                      <span className="text-[9px] text-[#b7bac0]">{items.length}</span>
                    </div>
                  </div>
                  <div className="px-2 pt-1">
                    <div className="text-[9px] uppercase tracking-[0.12em] text-[#8f959e] px-1 pb-1">Bins</div>
                    <div className="pl-1 pr-0.5 flex flex-col gap-1">
                      {poolBins.map((bin) => {
                        const active = selectedPoolBin === bin.id;
                        return (
                          <button
                            key={bin.id}
                            type="button"
                            onClick={() => {
                              setActivePane('pool');
                              onSelectPoolBin?.(bin.id);
                            }}
                            onDragOver={(event) => {
                              if (isMoveableBin(bin)) event.preventDefault();
                            }}
                            onDrop={(event) => {
                              event.preventDefault();
                              handlePoolBinDrop(event, bin);
                              setActivePane('pool');
                            }}
                            onContextMenu={(event) => {
                              event.preventDefault();
                              event.stopPropagation();
                              setContextMenu({ x: event.clientX, y: event.clientY, item: bin, kind: 'bin' });
                            }}
                            className={`relative w-full px-2 py-1.5 text-[#b7bac0] flex items-center gap-1.5 text-[10px] text-left border-0 bg-transparent rounded-none shadow-none outline-none ${
                              active
                                ? 'text-[#eef4ff] after:absolute after:left-0 after:top-0 after:h-full after:w-[2px] after:bg-[#5d97ff]'
                                : 'hover:text-[#eef4ff]'
                            }`}
                            style={{
                              paddingLeft: `${8 + (Number(bin.depth) || 0) * 12}px`,
                              background: 'transparent',
                              border: 'none',
                              boxShadow: 'none',
                              borderRadius: 0,
                              WebkitAppearance: 'none',
                              appearance: 'none',
                            }}
                          >
                            <PoolBinIcon bin={bin} active={active} />
                            <span className="truncate">{bin.label}</span>
                            <span className="ml-auto text-[9px]">{bin.count}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  {creatingBin ? (
                    <div className="px-3 pt-1">
                      <input
                        autoFocus
                        value={newBinName}
                        onChange={(event) => setNewBinName(event.target.value)}
                        onKeyDown={(event) => {
                          event.stopPropagation();
                          if (event.key === 'Enter') commitNewBin();
                          if (event.key === 'Escape') setCreatingBin(false);
                        }}
                        onBlur={commitNewBin}
                        placeholder="New bin"
                        className="h-6 w-full rounded-[4px] bg-[#1f2025] px-2 text-[9px] text-[#eef2f6] outline-none ring-1 ring-[#5d97ff]/55 placeholder:text-[#6f7680]"
                      />
                    </div>
                  ) : null}
                  <div className="px-2 pt-2">
                    <button
                      type="button"
                      onClick={() => (footageAppearance ? setCreatingBin(true) : createPoolBin())}
                      className="w-full px-2 py-1.5 text-[#cfd3da] flex items-center justify-center gap-1.5 text-[10px] border-0 bg-transparent hover:text-[#eef4ff]"
                      style={{
                        background: 'transparent',
                        border: 'none',
                        boxShadow: 'none',
                        borderRadius: 0,
                        WebkitAppearance: 'none',
                        appearance: 'none',
                      }}
                    >
                      <Plus size={10} />
                      <span>Create Bin</span>
                    </button>
                  </div>
                </div>
              )
            ) : (
                <div className="flex flex-col flex-1 min-h-0">
                  <div className="px-2">
                    <div className="border-0 bg-transparent px-2 py-1.5 text-[#eeeeee] flex items-center justify-between">
                      <div className="flex items-center gap-1.5 min-w-0">
                      <ChevronDown size={10} className="text-[#b7bac0] shrink-0" />
                      <Folder size={12} fill="#b7bac0" className="text-[#b7bac0] shrink-0" />
                      <span className="truncate text-[11px] font-medium">{activeFolderLabel}</span>
                    </div>
                    <span className="text-[9px] text-[#b7bac0]">{visibleBrowserItems.length}</span>
                  </div>
                </div>
                <div className="px-2 pt-1">
                  <div className="text-[9px] uppercase tracking-[0.12em] text-[#8f959e] px-1 pb-1">Drives</div>
                  <div className="pl-1 pr-0.5 flex flex-col gap-1">
                    {storageRoots.length ? storageRoots.map((root) => (
                      <button
                        key={root.id || root.path}
                        type="button"
                        onClick={() => {
                          setActivePane('storage');
                          onOpenFolder?.(root.path);
                        }}
                        className={`relative px-2 py-1.5 text-[#b7bac0] flex items-center gap-1.5 text-[11px] border-0 bg-transparent rounded-none text-left outline-none ${
                          currentFolderPath === root.path
                            ? 'text-[#eef4ff] after:absolute after:left-0 after:top-0 after:h-full after:w-[2px] after:bg-[#5d97ff]'
                            : 'hover:text-[#eef4ff]'
                        }`}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          boxShadow: 'none',
                          borderRadius: 0,
                          WebkitAppearance: 'none',
                          appearance: 'none',
                        }}
                      >
                        <Folder size={12} fill={currentFolderPath === root.path ? '#ffffff' : '#a8abb1'} className={currentFolderPath === root.path ? 'text-[#ffffff]' : 'text-[#a8abb1]'} />
                        <span className="truncate">{root.label || root.name}</span>
                      </button>
                    )) : (
                      <div className="px-2 py-1.5 text-[10px] text-[#7f848d]">No mounted storage found</div>
                    )}
                  </div>
                </div>
                <div className="px-2 pt-2">
                  <div className="text-[9px] uppercase tracking-[0.12em] text-[#8f959e] px-1 pb-1">Folders</div>
                  <div className="pl-1 pr-0.5 flex flex-col gap-1">
                    {storageFolders.length ? storageFolders.map((entry) => (
                      <button
                        key={entry.id || entry.path}
                        type="button"
                        onClick={() => onSelectMedia?.({
                          id: entry.id || entry.path,
                          name: entry.label || entry.name || 'Folder',
                          path: entry.path || '',
                          kind: 'folder',
                          isDirectory: true,
                        })}
                        onDoubleClick={() => onOpenFolder?.(entry.path || entry.folderPath)}
                        className={`relative px-2 py-1.5 text-[#b7bac0] flex items-center gap-1.5 text-[11px] border-0 bg-transparent rounded-none text-left outline-none ${
                          selectedMediaItem?.path === (entry.path || entry.folderPath)
                            ? 'text-[#eef4ff] after:absolute after:left-0 after:top-0 after:h-full after:w-[2px] after:bg-[#5d97ff]'
                            : 'hover:text-[#eef4ff]'
                        }`}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          boxShadow: 'none',
                          borderRadius: 0,
                          WebkitAppearance: 'none',
                          appearance: 'none',
                        }}
                      >
                        <Folder size={12} fill={selectedMediaItem?.path === (entry.path || entry.folderPath) ? '#ffffff' : '#a8abb1'} className={selectedMediaItem?.path === (entry.path || entry.folderPath) ? 'text-[#ffffff]' : 'text-[#a8abb1]'} />
                        <span className="truncate">{entry.label || entry.name}</span>
                      </button>
                    )) : (
                      <div className="px-2 py-1.5 text-[10px] text-[#7f848d]">{storageLoading ? 'Loading folders...' : 'No subfolders'}</div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className={`flex-1 flex flex-col ${footageAppearance ? 'bg-[#2b3038]' : 'bg-[#35363d]'}`}>
            <div className={`h-9 border-b border-[#1f2025] flex items-center justify-start px-2 ${footageAppearance ? 'bg-[#20252d]' : 'bg-[#2b2c32]'}`}>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setThumbZoomIndex((value) => Math.max(0, value - 1))}
                  className="w-6 h-6 flex items-center justify-center !border-0 !bg-transparent !shadow-none text-[#b7bac0] hover:text-[#ffffff]"
                  title="Zoom out thumbnails"
                >
                  <ZoomOut size={10} />
                </button>
                <input
                  type="range"
                  min="0"
                  max={zoomStops.length - 1}
                  step="1"
                  value={thumbZoomIndex}
                  onChange={(event) => setThumbZoomIndex(Number(event.target.value))}
                  className="h-1 w-[74px] cursor-ew-resize accent-[#5d97ff]"
                  title="Media Pool zoom"
                />
                <button
                  onClick={() => setThumbZoomIndex((value) => Math.min(zoomStops.length - 1, value + 1))}
                  className="w-6 h-6 flex items-center justify-center !border-0 !bg-transparent !shadow-none text-[#b7bac0] hover:text-[#ffffff]"
                  title="Zoom in thumbnails"
                >
                  <ZoomIn size={10} />
                </button>
              </div>
              <div className="ml-auto flex items-center gap-2 text-[9px] text-[#b7bac0]">
                <span>{activePane === 'pool' ? (activePoolBin.label || 'Master') : activeFolderLabel}</span>
                {!footageAppearance ? <span>{projectMediaLabel}</span> : null}
              </div>
            </div>
            {showSearch && (
              <div className={`h-8 border-b border-[#1f2025] px-2 flex items-center gap-2 ${footageAppearance ? 'bg-[#232831]' : 'bg-[#303138]'}`}>
                <Search size={11} className="text-[#a8abb1]" />
                <input
                  autoFocus
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={activePane === 'pool' ? 'Search media pool' : 'Search storage browser'}
                  className="min-w-0 flex-1 bg-transparent text-[10px] text-[#eeeeee] outline-none placeholder:text-[#85888f]"
                />
              </div>
            )}

            <div
              ref={scrollRef}
              className={`flex-1 overflow-y-auto p-2 ${footageAppearance ? 'bg-[#2b3038]' : 'bg-[#35363d]'}`}
              onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
            >
              {filteredItems.length === 0 ? (
                <div className="h-full min-h-[260px] flex items-center justify-center">
                  <div className="max-w-[260px] border border-dashed border-[#55575f] bg-[#303138] px-5 py-6 text-center">
                    <div className="mx-auto w-10 h-10 bg-[#3b3d44] border border-[#55575f] flex items-center justify-center text-[#eeeeee]">
                      <Folder size={16} />
                    </div>
                    <div className="mt-3 text-[#eeeeee] font-medium text-[11px]">
                      {activePane === 'storage'
                        ? (storageError ? 'Folder read issue' : 'Browse storage')
                        : 'Media Pool is empty'}
                    </div>
                    <div className="mt-1 text-[#b7bac0] text-[9px] leading-4">
                      {activePane === 'storage'
                        ? (storageError || 'Browse drives, folders, and files here. Add only the clips you want into the Media Pool.')
                        : (allowStorageBrowser
                          ? 'Add clips from Storage Browser or import files directly. Only project media belongs here.'
                          : 'Import files into the Media Pool. Only user-added project media belongs here.')}
                    </div>
                    <button
                      type="button"
                      onClick={activePane === 'storage' ? openStoragePicker : () => onImportMedia?.()}
                      className="mt-4 px-3 py-1.5 text-[10px] text-[#202126] border border-[#f0f0f2] bg-[#d8d8da] hover:bg-[#ffffff]"
                    >
                      {activePane === 'storage' ? 'Open Storage' : 'Import Files'}
                    </button>
                  </div>
                </div>
              ) : (
                <div
                  className={effectiveViewMode === 'grid' ? 'grid gap-2' : 'flex flex-col gap-1'}
                  style={effectiveViewMode === 'grid' ? { gridTemplateColumns: gridColumns } : undefined}
                >
                  {virtualization.topSpacer > 0 && (
                    <div
                      aria-hidden="true"
                      style={{
                        height: `${virtualization.topSpacer}px`,
                        gridColumn: effectiveViewMode === 'grid' ? '1 / -1' : undefined,
                      }}
                    />
                  )}
                  {virtualization.items.map((item) => {
                    const active = selectedMediaItem?.id === item.id;
                    const accent = mediaAccentForKind(item.kind || item.type);
                    const ItemIcon = mediaIconForKind(item.kind || item.type);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onSelectMedia?.(item)}
                        onDoubleClick={() => {
                          if (item.isDirectory) {
                            onOpenFolder?.(item.path || item.folderPath);
                            return;
                          }
                          if (activePane === 'storage') {
                            onOpenBrowserItem?.(item.browserEntry || item);
                            return;
                          }
                          onOpenMedia?.(item);
                        }}
                        onContextMenu={(event) => {
                          event.preventDefault();
                          event.stopPropagation();
                          onSelectMedia?.(item);
                          setContextMenu({ x: event.clientX, y: event.clientY, item });
                        }}
                        draggable={!item.isDirectory}
                        onDragStart={(event) => {
                          if (item.isDirectory) return;
                          event.dataTransfer.effectAllowed = 'copy';
                          if (activePane === 'storage') {
                            event.dataTransfer.setData('application/x-cutx-storage-entry', JSON.stringify(item.browserEntry || item));
                            event.dataTransfer.setData('text/plain', item.name || item.id || 'storage');
                            return;
                          }
                          const extraPayload = getDragPayload?.(item) || {};
                          event.dataTransfer.setData(
                            'application/x-cinenox-media',
                            JSON.stringify({
                              assetId: item.id,
                              kind: item.kind || item.type || 'video',
                              name: item.name,
                              ...extraPayload,
                            }),
                          );
                          event.dataTransfer.setData('text/plain', item.name || item.id || 'media');
                        }}
                        className={`group text-left overflow-hidden transition-all ${footageAppearance ? 'border-0 rounded-none bg-transparent shadow-none ring-0 hover:bg-transparent' : 'border'} ${
                          effectiveViewMode === 'grid'
                            ? 'flex flex-col'
                            : 'flex items-center gap-2 px-0 py-1'
                        } ${
                          active
                            ? `${footageAppearance ? 'bg-transparent ring-0 shadow-none' : 'bg-[#2d2e34] border-[#f36b4f] ring-[#f36b4f]/45'} ring-1`
                            : `${footageAppearance ? 'bg-transparent' : 'bg-[#2f3036] border-[#45474f] hover:border-[#70727a] hover:bg-[#3a3b42]'}`
                        }`}
                        style={{
                          contentVisibility: 'auto',
                          containIntrinsicSize: effectiveViewMode === 'grid' ? '188px 168px' : '40px 320px',
                          background: footageAppearance ? 'transparent' : undefined,
                          border: footageAppearance ? 'none' : undefined,
                          boxShadow: footageAppearance ? 'none' : undefined,
                          borderRadius: footageAppearance ? 0 : undefined,
                        }}
                      >
                        {showThumbnails ? (
                          <div className={`relative aspect-[16/10] shrink-0 overflow-hidden ${footageAppearance ? 'rounded-[6px] bg-transparent' : 'w-14 h-10 bg-[#191a1f]'}`}>
                            {!footageAppearance ? <div className={`absolute inset-0 bg-gradient-to-br ${accent} opacity-20`}></div> : null}
                            {!item.isDirectory ? (
                              <div className="absolute left-1.5 top-1.5 z-[2] flex h-5 w-5 items-center justify-center rounded-[4px] bg-black/42 text-[#eef3f8] backdrop-blur-[2px]">
                                <ItemIcon size={12} />
                              </div>
                            ) : null}
                            {item.isDirectory ? (
                              <div className="absolute inset-0 flex items-center justify-center bg-[linear-gradient(180deg,#182437_0%,#101722_100%)]">
                                <Folder size={18} className="text-[#dce2e5]" />
                              </div>
                            ) : (
                              <MediaThumbnail
                                item={item}
                                thumbnailPath={getThumbnailPath?.(item.path, item) || item.thumbnailPath || item.thumbnail || ''}
                                onRequestThumbnail={onRequestThumbnail}
                              />
                            )}
                            <div className={`absolute inset-x-0 bottom-0 ${footageAppearance ? 'h-10' : 'h-8'} bg-[linear-gradient(180deg,transparent_0%,rgba(0,0,0,0.72)_100%)]`}></div>
                          </div>
                        ) : null}
                        <div className={`px-0 ${footageAppearance ? 'pt-1.5 pb-0.5' : 'py-2'} flex flex-col justify-center min-w-0 ${effectiveViewMode === 'list' ? 'flex-1' : ''}`}>
                          {renamingItemId === item.id ? (
                            <input
                              autoFocus
                              value={renamingValue}
                              onChange={(event) => setRenamingValue(event.target.value)}
                              onClick={(event) => event.stopPropagation()}
                              onKeyDown={(event) => {
                                event.stopPropagation();
                                if (event.key === 'Enter') commitMediaRename(item);
                                if (event.key === 'Escape') setRenamingItemId('');
                              }}
                              onBlur={() => commitMediaRename(item)}
                              className="h-6 w-full rounded-[4px] bg-[#1f2025] px-1.5 text-[10px] text-[#eef2f6] outline-none ring-1 ring-[#5d97ff]/55"
                            />
                          ) : footageAppearance ? (() => {
                            const { stem, ext } = splitFileDisplayName(item.name || item.path?.split('/').pop() || '');
                            return (
                              <div className="flex min-w-0 items-center gap-1 text-[10px] font-medium text-[#f1f4f8]">
                                {effectiveViewMode === 'list' ? <ItemIcon size={11} className="shrink-0 text-[#aeb8c6]" /> : null}
                                <span className="min-w-0 truncate">{stem || item.name || assetLabel(item)}</span>
                                {ext ? <span className="shrink-0 text-[#d5dbe5]">{ext}</span> : null}
                              </div>
                            );
                          })() : <span className="text-[#eeeeee] truncate text-[10px] font-medium">{item.name}</span>}
                          {showMediaDetailLine ? (
                            <div className="mt-0.5 text-[9px] text-[#9aa4b3] truncate">
                              {item.isDirectory ? 'Folder' : formatMediaDetail(item)}
                            </div>
                          ) : null}
                          {!footageAppearance ? <div className="flex items-center gap-2 text-[#b7bac0] text-[9px] mt-0.5 flex-wrap">
                            {item.path && <span className="truncate max-w-[140px]">{item.path}</span>}
                            {activePane === 'storage' ? (
                              <span className="text-[#d8d8da]">{item.imported ? 'Already in Media Pool' : 'Storage Browser'}</span>
                            ) : null}
                            {item.proxyPath && <span className="text-[#d8d8da]">Proxy</span>}
                            {Number(item.durationSeconds) > 0 && <span>{Number(item.durationSeconds).toFixed(1)}s</span>}
                            {effectiveViewMode === 'list' && item.res && <span>{item.res}</span>}
                            {effectiveViewMode === 'list' && item.fps && <span>{item.fps} fps</span>}
                          </div> : null}
                        </div>
                      </button>
                    );
                  })}
                  {virtualization.bottomSpacer > 0 && (
                    <div
                      aria-hidden="true"
                      style={{
                        height: `${virtualization.bottomSpacer}px`,
                        gridColumn: effectiveViewMode === 'grid' ? '1 / -1' : undefined,
                      }}
                    />
                  )}
                </div>
              )}
            </div>

            {!footageAppearance ? (
              <div className="h-10 border-t border-[#1f2025] px-2 flex items-center justify-between gap-2 bg-[#303138]">
                <div className="min-w-0">
                  <div className="text-[10px] text-[#eeeeee] font-medium truncate">
                    {selectedMediaItem?.name || (activePane === 'storage' ? 'Storage Browser ready' : 'Media Pool ready')}
                  </div>
                  <div className="text-[9px] text-[#b7bac0] truncate">
                    {selectedMediaItem?.path || (
                      activePane === 'storage'
                        ? 'Preview clips here, then add only the footage you want into the project.'
                        : 'Only user-added project media appears here.'
                    )}
                  </div>
                </div>
                {activePane === 'storage' ? (
                  <button
                    className="h-7 px-3 flex items-center justify-center bg-transparent border-0 text-[#b7bac0] hover:text-[#ffffff]"
                    title="Add to Media Pool"
                    onClick={() => {
                      if (selectedMediaItem && !selectedMediaItem.isDirectory) {
                        const targetBinId = activePoolBin?.system && activePoolBin?.id !== 'master' ? 'master' : selectedPoolBin;
                        onImportBrowserItem?.(selectedMediaItem.browserEntry || selectedMediaItem, targetBinId);
                      }
                    }}
                    disabled={!selectedMediaItem || selectedMediaItem.isDirectory}
                  >
                    Add To Pool
                  </button>
                ) : (
                  <button
                    className="h-7 px-3 flex items-center justify-center bg-transparent border-0 text-[#b7bac0] hover:text-[#ffffff]"
                    title={allowStorageBrowser ? 'Browse storage' : 'Import files'}
                    onClick={allowStorageBrowser ? openStoragePicker : () => onImportMedia?.()}
                  >
                    {allowStorageBrowser ? 'Browse Storage' : 'Import Files'}
                  </button>
                )}
              </div>
            ) : null}
          </div>
        </div>
      )}

          {contextMenu && (
        <div
          className="fixed z-[210] min-w-[190px] border border-[#4a4c54] bg-[#2f3036] py-1 shadow-[0_14px_40px_rgba(0,0,0,0.58)]"
          style={{
            left: Math.min(contextMenu.x, window.innerWidth - 206),
            top: Math.min(contextMenu.y, window.innerHeight - 350),
          }}
          onPointerDown={(event) => event.stopPropagation()}
        >
          {(
            contextMenu.kind === 'bin'
              ? (
              contextMenu.item.system
                  ? [['New Bin', 'createChildBin']]
                  : [
                      ['New Child Bin', 'createChildBin'],
                      ['Rename Bin', 'renamePoolBin'],
                      ['Move Bin', 'movePoolBin'],
                      ['Delete Bin', 'deletePoolBin'],
                    ]
              )
              : contextMenu.item.isDirectory
              ? [
                  ['Open Folder', 'openFolder'],
                  ['Add Folder To Media Pool', 'importFolder'],
                  ['Rename Folder', 'renameBrowser'],
                  ['Reveal In Explorer', 'revealFolder'],
                  ['Move To Trash', 'deleteBrowser'],
                ]
              : activePane === 'storage'
                ? [
                    ['Preview In Source Viewer', 'openBrowser'],
                    ['Add To Media Pool', 'importBrowser'],
                    ['Rename File', 'renameBrowser'],
                    ['Reveal In Explorer', 'revealBrowser'],
                    ['Move To Trash', 'deleteBrowser'],
                  ]
                : [
                    ['Open In Source Viewer', 'open'],
                    ['Add To Timeline', 'append'],
                    ['Move To Bin', 'moveToBin'],
                    ['Rename', 'rename'],
                    ['Generate Proxy', 'proxy'],
                    ['Analyze Media', 'analyze'],
                    ...((contextMenu.item.kind === 'subtitle' || contextMenu.item.type === 'subtitle') ? [['Export Subtitles', 'exportSubtitles']] : []),
                    [contextMenu.item.favorite ? 'Remove From Favorites' : 'Add To Favorites', 'favorite'],
                    ['Reveal In Explorer', 'reveal'],
                    ...(contextMenu.item.browserEntry ? [['Move To Trash', 'deleteBrowser']] : []),
                    ['Generate Thumbnail', 'thumbnail'],
                    ['Generate Waveform', 'waveform'],
                    ['Properties', 'properties'],
                    ['Relink', 'relink'],
                    ['Delete From Project', 'remove'],
                  ]
          ).map(([label, action]) => (
            <button
              key={action}
              type="button"
              className={`block w-full px-3 py-1.5 text-left text-[11px] hover:bg-[#3b3d44] ${
                action === 'remove' ? 'text-[#ffb3a8]' : 'text-[#eeeeee]'
              }`}
              onClick={() => {
                setContextMenu(null);
                const targetBinId = activePoolBin?.system && activePoolBin?.id !== 'master' ? 'master' : selectedPoolBin;
                if (action === 'createChildBin') createPoolBin(contextMenu.item.id);
                else if (action === 'renamePoolBin') renamePoolBin(contextMenu.item);
                else if (action === 'movePoolBin') movePoolBin(contextMenu.item);
                else if (action === 'deletePoolBin') deletePoolBin(contextMenu.item);
                else if (action === 'openFolder') onOpenFolder?.(contextMenu.item.path || contextMenu.item.folderPath);
                else if (action === 'importFolder') onImportBrowserItem?.(contextMenu.item.browserEntry || contextMenu.item, targetBinId);
                else if (action === 'renameBrowser') onRenameBrowserItem?.(contextMenu.item.browserEntry || contextMenu.item);
                else if (action === 'deleteBrowser') onDeleteBrowserItem?.(contextMenu.item.browserEntry || contextMenu.item);
                else if (action === 'revealFolder') onMediaAction?.('reveal', contextMenu.item);
                else if (action === 'importBrowser') onImportBrowserItem?.(contextMenu.item.browserEntry || contextMenu.item, targetBinId);
                else if (action === 'openBrowser') onOpenBrowserItem?.(contextMenu.item.browserEntry || contextMenu.item);
                else if (action === 'open') onOpenMedia?.(contextMenu.item);
                else if (action === 'revealBrowser') onMediaAction?.('reveal', contextMenu.item);
                else onMediaAction?.(action, contextMenu.item);
              }}
            >
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

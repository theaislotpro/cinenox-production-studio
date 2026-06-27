const { contextBridge, ipcRenderer, webUtils } = require('electron');

let mediaServerBaseUrl = 'http://127.0.0.1:45123';

ipcRenderer.on('cnx:mediaServerInfo', (_event, payload = {}) => {
  if (payload?.baseUrl) mediaServerBaseUrl = String(payload.baseUrl);
});

contextBridge.exposeInMainWorld('cinenoxDesktop', {
  getMediaBaseUrl: () => mediaServerBaseUrl,
  getPathForFile: (file) => {
    try {
      return webUtils.getPathForFile(file);
    } catch {
      return '';
    }
  },
  getMediaUrl: (targetPath = '') => {
    if (!targetPath) return '';
    if (/^(https?:|data:|blob:)/i.test(targetPath)) return targetPath;
    return `${mediaServerBaseUrl}/media?path=${encodeURIComponent(targetPath)}`;
  },
  getRemoteImageUrl: (targetUrl = '') => (
    targetUrl ? `${mediaServerBaseUrl}/remote-image?url=${encodeURIComponent(targetUrl)}` : ''
  ),
  getVideoPreviewUrl: (videoId = '') => (
    videoId ? `${mediaServerBaseUrl}/video-preview?id=${encodeURIComponent(videoId)}` : ''
  ),
  getMediaServerInfo: () => ipcRenderer.invoke('cnx:getMediaServerInfo'),
  getSystemProfile: () => ipcRenderer.invoke('cnx:getSystemProfile'),
  getLiveSystemMetrics: () => ipcRenderer.invoke('cnx:getLiveSystemMetrics'),
  pickDiskBenchmarkFolder: () => ipcRenderer.invoke('cnx:pickDiskBenchmarkFolder'),
  benchmarkDiskSpeed: (targetPath) => ipcRenderer.invoke('cnx:benchmarkDiskSpeed', targetPath),
  getArchitectureStatus: () => ipcRenderer.invoke('cnx:getArchitectureStatus'),
  getPlaybackBackendStatus: () => ipcRenderer.invoke('cnx:getPlaybackBackendStatus'),
  recordPlaybackMetric: (payload) => ipcRenderer.invoke('cnx:recordPlaybackMetric', payload),
  onMediaServerInfo: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on('cnx:mediaServerInfo', listener);
    return () => ipcRenderer.removeListener('cnx:mediaServerInfo', listener);
  },
  onNativeMenuAction: (callback) => {
    const listener = (_event, action) => callback(action);
    ipcRenderer.on('cnx:nativeMenuAction', listener);
    return () => ipcRenderer.removeListener('cnx:nativeMenuAction', listener);
  },
  saveProject: (payload) => ipcRenderer.invoke('cnx:saveProject', payload),
  openProject: () => ipcRenderer.invoke('cnx:openProject'),
  projectManagerList: () => ipcRenderer.invoke('cnx:projectManagerList'),
  projectManagerPickLocation: () => ipcRenderer.invoke('cnx:projectManagerPickLocation'),
  projectManagerCreateFolder: (payload) => ipcRenderer.invoke('cnx:projectManagerCreateFolder', payload),
  projectManagerCreateProject: (payload) => ipcRenderer.invoke('cnx:projectManagerCreateProject', payload),
  projectManagerOpenProject: (projectId) => ipcRenderer.invoke('cnx:projectManagerOpenProject', projectId),
  projectManagerSaveProject: (projectId, data) => ipcRenderer.invoke('cnx:projectManagerSaveProject', projectId, data),
  projectManagerUpdateProject: (projectId, updates) => ipcRenderer.invoke('cnx:projectManagerUpdateProject', projectId, updates),
  projectManagerImportProject: () => ipcRenderer.invoke('cnx:projectManagerImportProject'),
  projectManagerExportProject: (projectId) => ipcRenderer.invoke('cnx:projectManagerExportProject', projectId),
  projectManagerBackupProject: (projectId) => ipcRenderer.invoke('cnx:projectManagerBackupProject', projectId),
  openTextFile: (payload) => ipcRenderer.invoke('cnx:openTextFile', payload),
  saveTextFile: (payload) => ipcRenderer.invoke('cnx:saveTextFile', payload),
  pickMediaFolder: () => ipcRenderer.invoke('cnx:pickMediaFolder'),
  pickMediaFiles: () => ipcRenderer.invoke('cnx:pickMediaFiles'),
  pickExportFolder: () => ipcRenderer.invoke('cnx:pickExportFolder'),
  listStorageRoots: () => ipcRenderer.invoke('cnx:listStorageRoots'),
  listFolderEntries: (targetPath) => ipcRenderer.invoke('cnx:listFolderEntries', targetPath),
  renameStorageEntry: (targetPath, nextName) => ipcRenderer.invoke('cnx:renameStorageEntry', targetPath, nextName),
  trashStorageEntry: (targetPath) => ipcRenderer.invoke('cnx:trashStorageEntry', targetPath),
  listCloudConnections: () => ipcRenderer.invoke('cnx:listCloudConnections'),
  startGoogleDriveLogin: (payload) => ipcRenderer.invoke('cnx:startGoogleDriveLogin', payload),
  saveCloudConnection: (payload) => ipcRenderer.invoke('cnx:saveCloudConnection', payload),
  removeCloudConnection: (connectionId) => ipcRenderer.invoke('cnx:removeCloudConnection', connectionId),
  listCloudEntries: (connectionId, remotePath) => ipcRenderer.invoke('cnx:listCloudEntries', connectionId, remotePath),
  downloadCloudEntry: (connectionId, entry, options) => ipcRenderer.invoke('cnx:downloadCloudEntry', connectionId, entry, options),
  downloadBrowserUrl: (payload) => ipcRenderer.invoke('cnx:downloadBrowserUrl', payload),
  downloadDowanMedia: (payload) => ipcRenderer.invoke('cnx:downloadDowanMedia', payload),
  probeDowanVideoFormats: (targetUrl) => ipcRenderer.invoke('cnx:probeDowanVideoFormats', targetUrl),
  getDownloadLocations: () => ipcRenderer.invoke('cnx:getDownloadLocations'),
  chooseDownloadLocation: (kind) => ipcRenderer.invoke('cnx:chooseDownloadLocation', kind),
  uploadCloudFiles: (connectionId, remotePath, files, options) => ipcRenderer.invoke('cnx:uploadCloudFiles', connectionId, remotePath, files, options),
  onCloudTransferEvent: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on('cnx:cloudTransferEvent', listener);
    return () => ipcRenderer.removeListener('cnx:cloudTransferEvent', listener);
  },
  onBrowserContextCommand: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on('cnx:browserContextCommand', listener);
    return () => ipcRenderer.removeListener('cnx:browserContextCommand', listener);
  },
  openExternalUrl: (targetUrl) => ipcRenderer.invoke('cnx:openExternalUrl', targetUrl),
  revealInFinder: (targetPath) => ipcRenderer.invoke('cnx:revealInFinder', targetPath),
  scanMediaFolder: (targetPath) => ipcRenderer.invoke('cnx:scanMediaFolder', targetPath),
  getMediaStatus: (targetPath) => ipcRenderer.invoke('cnx:getMediaStatus', targetPath),
  getMediaMetadata: (targetPath) => ipcRenderer.invoke('cnx:getMediaMetadata', targetPath),
  getMediaThumbnail: (targetPath) => ipcRenderer.invoke('cnx:getMediaThumbnail', targetPath),
  getMediaWaveform: (targetPath) => ipcRenderer.invoke('cnx:getMediaWaveform', targetPath),
  getPlayablePreview: (targetPath) => ipcRenderer.invoke('cnx:getPlayablePreview', targetPath),
  preparePlayback: (payload) => ipcRenderer.invoke('cnx:preparePlayback', payload),
  onPlaybackCacheEvent: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on('cnx:playbackCacheEvent', listener);
    return () => ipcRenderer.removeListener('cnx:playbackCacheEvent', listener);
  },
  mpvStatus: () => ipcRenderer.invoke('cnx:mpvStatus'),
  mpvLoad: (payload) => ipcRenderer.invoke('cnx:mpvLoad', payload),
  mpvCommand: (action, value) => ipcRenderer.invoke('cnx:mpvCommand', action, value),
  mpvSetBounds: (bounds) => ipcRenderer.invoke('cnx:mpvSetBounds', bounds),
  mpvSetVisible: (visible) => ipcRenderer.invoke('cnx:mpvSetVisible', visible),
  onMpvEvent: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on('cnx:mpvEvent', listener);
    return () => ipcRenderer.removeListener('cnx:mpvEvent', listener);
  },
  enqueueExportJobs: (payload) => ipcRenderer.invoke('cnx:enqueueExportJobs', payload),
  cancelExportJob: (jobId) => ipcRenderer.invoke('cnx:cancelExportJob', jobId),
  pauseExportJob: (jobId, paused) => ipcRenderer.invoke('cnx:pauseExportJob', jobId, paused),
  onExportEvent: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on('cnx:exportEvent', listener);
    return () => ipcRenderer.removeListener('cnx:exportEvent', listener);
  },
  realDepthStatus: () => ipcRenderer.invoke('cnx:realDepthStatus'),
  realDepthEcosystemStatus: () => ipcRenderer.invoke('cnx:realDepthEcosystemStatus'),
  realDepthAnalyze: (payload) => ipcRenderer.invoke('cnx:realDepthAnalyze', payload),
  realDepthInstallModel: (payload) => ipcRenderer.invoke('cnx:realDepthInstallModel', payload),
  realDepthVerifyModel: (payload) => ipcRenderer.invoke('cnx:realDepthVerifyModel', payload),
  realDepthUpdateModel: (payload) => ipcRenderer.invoke('cnx:realDepthUpdateModel', payload),
  realDepthRemoveModel: (payload) => ipcRenderer.invoke('cnx:realDepthRemoveModel', payload),
  realDepthRunTask: (payload) => ipcRenderer.invoke('cnx:realDepthRunTask', payload),
  realDepthSession: (payload) => ipcRenderer.invoke('cnx:realDepthSession', payload),
  realDepthChat: (payload) => ipcRenderer.invoke('cnx:realDepthChat', payload),
  realDepthTranscribeVoice: (payload) => ipcRenderer.invoke('cnx:realDepthTranscribeVoice', payload),
  realDepthSpeak: (payload) => ipcRenderer.invoke('cnx:realDepthSpeak', payload),
  realDepthSaveAnswer: (payload) => ipcRenderer.invoke('cnx:realDepthSaveAnswer', payload),
  onRealDepthEvent: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on('cnx:realDepthEvent', listener);
    return () => ipcRenderer.removeListener('cnx:realDepthEvent', listener);
  },
  warmMediaCaches: (targetPaths) => ipcRenderer.invoke('cnx:warmMediaCaches', targetPaths),
  writeTimelineCache: (payload) => ipcRenderer.invoke('cnx:writeTimelineCache', payload),
  readTimelineCache: (projectId) => ipcRenderer.invoke('cnx:readTimelineCache', projectId),
  writeProjectSnapshot: (payload) => ipcRenderer.invoke('cnx:writeProjectSnapshot', payload),
  readProjectSnapshot: (snapshotKey) => ipcRenderer.invoke('cnx:readProjectSnapshot', snapshotKey),
  revealPath: (targetPath) => ipcRenderer.invoke('cnx:revealPath', targetPath),
  windowAction: (action) => ipcRenderer.invoke('cnx:windowAction', action),
  startupStage: (stage, payload = {}) => ipcRenderer.send('cnx:startupStage', { stage, ...payload }),
  platform: process.platform,
});

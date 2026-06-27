const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('cinenoxSplash', {
  onProgress: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on('cnx:startupProgress', listener);
    return () => ipcRenderer.removeListener('cnx:startupProgress', listener);
  },
  retry: () => ipcRenderer.send('cnx:startupRetry'),
  safeMode: () => ipcRenderer.send('cnx:startupSafeMode'),
  ready: () => ipcRenderer.send('cnx:splashReady'),
});

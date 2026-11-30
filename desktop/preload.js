const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktop', {
  dbLoad: () => ipcRenderer.invoke('db:load'),
  dbSave: (bytes) => ipcRenderer.invoke('db:save', bytes),
  secretGet: () => ipcRenderer.invoke('secret:get'),
  secretSet: (v) => ipcRenderer.invoke('secret:set', v),
  http: (req) => ipcRenderer.invoke('http:request', req),
  info: () => ipcRenderer.invoke('app:info'),
  openDataDir: () => ipcRenderer.invoke('app:openDataDir'),
});

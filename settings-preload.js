const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('settingsApi', {
  get: () => ipcRenderer.invoke('settings:get'),
  save: data => ipcRenderer.invoke('settings:save', data),
  testVoice: () => ipcRenderer.invoke('settings:test-voice'),
  labs: () => ipcRenderer.invoke('settings:labs'),
  folder: () => ipcRenderer.invoke('settings:folder'),
  connectClaude: () => ipcRenderer.invoke('settings:connect-claude'),
});

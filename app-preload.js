const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('zentex', {
  history: () => ipcRenderer.invoke('chat:history'),
  send: text => ipcRenderer.invoke('chat:send', text),
  guide: command => ipcRenderer.invoke('guide:command', command),
  onGuide: fn => ipcRenderer.on('guide:state', (_e, state) => fn(state)),
  status: () => ipcRenderer.invoke('app:status'),
  openSettings: () => ipcRenderer.send('app:open-settings'),
  listen: () => ipcRenderer.send('app:listen'),
  onMessage: fn => ipcRenderer.on('chat:message', (_e, m) => fn(m)),
  onBusy: fn => ipcRenderer.on('chat:busy', (_e, b) => fn(b)),
  onChanged: fn => ipcRenderer.on('app:changed', () => fn()),
});

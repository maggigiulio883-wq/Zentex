const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('zentex', {
  history: () => ipcRenderer.invoke('chat:history'),
  send: text => ipcRenderer.invoke('chat:send', text),
  guide: command => ipcRenderer.invoke('guide:command', command),
  onGuide: fn => ipcRenderer.on('guide:state', (_e, state, hint, compact) => fn(state, hint, compact)),
  onGuidePrompt: fn => ipcRenderer.on('guide:prompt', () => fn()),
  status: () => ipcRenderer.invoke('app:status'),
  openSettings: () => ipcRenderer.send('app:open-settings'),
  liveStart: () => ipcRenderer.invoke('live:start'),
  liveStop: id => ipcRenderer.invoke('live:stop', id),
  liveTurn: (id, bytes) => ipcRenderer.invoke('live:turn', id, bytes),
  listen: () => ipcRenderer.send('app:listen'),
  onMessage: fn => ipcRenderer.on('chat:message', (_e, m) => fn(m)),
  onBusy: fn => ipcRenderer.on('chat:busy', (_e, b) => fn(b)),
  onChanged: fn => ipcRenderer.on('app:changed', () => fn()),
});

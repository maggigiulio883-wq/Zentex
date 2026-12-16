const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('zentexSnippet', {
  preview: () => ipcRenderer.invoke('snippet:preview'),
  submit: (rect, note) => ipcRenderer.invoke('snippet:submit', rect, note),
  cancel: () => ipcRenderer.send('snippet:cancel'),
});

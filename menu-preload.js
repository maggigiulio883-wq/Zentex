const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('zentexMenu', {
  select: id => ipcRenderer.send('mascot-menu:select', id),
});

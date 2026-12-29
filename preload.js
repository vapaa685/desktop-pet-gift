const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('petAPI', {
  on: (channel, fn) => { const allowed = ['pet:init','pet:gaze','pet:action','pet:sleep','pet:resume','pet:hidden','pet:character','pet:locked','pet:dragging','pet:notice','chat:history','chat:delta']; if (allowed.includes(channel)) ipcRenderer.on(channel, (_e, data) => fn(data)); },
  apiConfig: () => ipcRenderer.invoke('app:api-config'), persona: () => ipcRenderer.invoke('app:persona'),
  history: () => ipcRenderer.invoke('app:history'), chat: messages => ipcRenderer.invoke('app:chat', messages), clearHistory: () => ipcRenderer.invoke('app:clear-history'),
  contextMenu: () => ipcRenderer.send('pet:context-menu'), openChat: () => ipcRenderer.send('pet:open-chat'), activity: () => ipcRenderer.send('pet:activity'), mouseThrough: value => ipcRenderer.send('pet:mouse-through', value), dragging: value => ipcRenderer.send('pet:dragging', value), moveWindow: (dx,dy) => ipcRenderer.send('pet:move-window', dx,dy), setWindowPosition: (x,y) => ipcRenderer.send('pet:set-window-position', x,y), action: value => ipcRenderer.send('pet:action', value), selectCharacter: value => ipcRenderer.send('pet:select-character', value)
});


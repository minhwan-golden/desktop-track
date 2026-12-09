'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('pet', {
  setInteractive(interactive) {
    ipcRenderer.send('set-interactive', Boolean(interactive));
  },
  onCursor(callback) {
    const listener = (_event, point) => callback(point);
    ipcRenderer.on('cursor', listener);
    return () => ipcRenderer.removeListener('cursor', listener);
  },
  onReset(callback) {
    const listener = () => callback();
    ipcRenderer.on('reset-car', listener);
    return () => ipcRenderer.removeListener('reset-car', listener);
  },
  onNextCar(callback) {
    const listener = () => callback();
    ipcRenderer.on('next-car', listener);
    return () => ipcRenderer.removeListener('next-car', listener);
  },
  onSprites(callback) {
    const listener = (_event, urls) => callback(urls);
    ipcRenderer.on('sprites', listener);
    return () => ipcRenderer.removeListener('sprites', listener);
  },
});

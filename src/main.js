'use strict';

const { app, BrowserWindow, Tray, Menu, screen, ipcMain, nativeImage, globalShortcut } = require('electron');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

const smoke = process.argv.includes('--smoke');

if (process.argv.includes('--no-sandbox') || process.env.DESKTOP_TRACK_NO_SANDBOX === '1') {
  app.commandLine.appendSwitch('no-sandbox');
}
app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {});
}

let mainWindow = null;
let tray = null;
let cursorTimer = null;
let lastCursor = { x: null, y: null };

function assetPath(name) {
  return path.join(__dirname, '..', 'assets', name);
}

function carSpriteUrls() {
  const urls = [];
  for (let n = 1; n <= 5; n++) {
    const file = assetPath(path.join('cars', 'car-' + n + '.png'));
    urls.push(fs.existsSync(file) ? pathToFileURL(file).href : null);
  }
  return urls;
}

function workAreaBounds() {
  const display = screen.getPrimaryDisplay();
  const area = display.workArea;
  return {
    x: Math.round(area.x),
    y: Math.round(area.y),
    width: Math.max(320, Math.round(area.width)),
    height: Math.max(240, Math.round(area.height)),
  };
}

function placeWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const bounds = workAreaBounds();
  mainWindow.setBounds(bounds);
  return bounds;
}

function setInteractive(interactive) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (interactive) {
    mainWindow.setIgnoreMouseEvents(false);
  } else {
    mainWindow.setIgnoreMouseEvents(true, { forward: true });
  }
}

function createTray() {
  const image = nativeImage.createFromPath(assetPath('tray.png'));
  if (image.isEmpty()) {
    console.error('Tray icon missing:', assetPath('tray.png'));
    return;
  }
  try {
    tray = new Tray(image);
  } catch (err) {
    console.error('Tray unavailable:', err);
    return;
  }
  const menu = Menu.buildFromTemplate([
    {
      label: 'Reset car',
      click: () => {
        if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('reset-car');
      },
    },
    {
      label: 'Change car',
      click: () => {
        if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('next-car');
      },
    },
    { type: 'separator' },
    {
      label: 'Quit',
      click: () => app.quit(),
    },
  ]);
  tray.setToolTip('Desktop Track');
  tray.setContextMenu(menu);
}

function pollCursor() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const point = screen.getCursorScreenPoint();
  const bounds = mainWindow.getBounds();
  const x = Math.round(point.x - bounds.x);
  const y = Math.round(point.y - bounds.y);
  if (x === lastCursor.x && y === lastCursor.y) return;
  lastCursor = { x, y };
  if (mainWindow.webContents.isLoading()) return;
  mainWindow.webContents.send('cursor', { x, y });
}

function createWindow() {
  const bounds = workAreaBounds();
  const icon = nativeImage.createFromPath(assetPath('icon.png'));
  mainWindow = new BrowserWindow({
    x: bounds.x,
    y: bounds.y,
    width: bounds.width,
    height: bounds.height,
    show: false,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    focusable: false,
    hasShadow: false,
    thickFrame: false,
    roundedCorners: false,
    icon: icon.isEmpty() ? undefined : icon,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
      spellcheck: false,
    },
  });

  mainWindow.setMenuBarVisibility(false);
  mainWindow.setAlwaysOnTop(true, 'screen-saver');
  mainWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });

  mainWindow.once('ready-to-show', () => {
    placeWindow();
    mainWindow.show();
    setInteractive(false);
  });

  mainWindow.webContents.on('did-finish-load', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('sprites', carSpriteUrls());
    }
  });
  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  if (smoke) {
    mainWindow.webContents.once('did-finish-load', () => {
      setTimeout(async () => {
        try {
          const boundsNow = placeWindow();
          const stats = await mainWindow.webContents.executeJavaScript(
            'window.desktopTrack && window.desktopTrack.stats()'
          );
          const hasPet = await mainWindow.webContents.executeJavaScript('Boolean(window.pet)');
          const area = workAreaBounds();
          const ok = Boolean(stats && stats.length > 200 && hasPet)
            && Math.abs(boundsNow.width - area.width) <= 2
            && Math.abs(boundsNow.height - area.height) <= 2
            && Math.abs(boundsNow.x - area.x) <= 2
            && Math.abs(boundsNow.y - area.y) <= 2
            && mainWindow.isAlwaysOnTop();
          console.log(JSON.stringify({
            ok,
            hasPet,
            alwaysOnTop: mainWindow.isAlwaysOnTop(),
            bounds: boundsNow,
            area,
            length: stats && stats.length,
            models: stats && stats.models,
          }));
          app.exit(ok ? 0 : 1);
        } catch (err) {
          console.error(err);
          app.exit(1);
        }
      }, 250);
    });
  }
}

function attachDisplayListeners() {
  const relayout = () => placeWindow();
  screen.on('display-metrics-changed', relayout);
  screen.on('display-added', relayout);
  screen.on('display-removed', relayout);
}

app.setAppUserModelId('com.github.minhwan-golden.desktop-track');

ipcMain.on('set-interactive', (_event, interactive) => {
  setInteractive(Boolean(interactive));
});

if (gotLock) {
  app.whenReady().then(() => {
    createWindow();
    createTray();
    attachDisplayListeners();
    cursorTimer = setInterval(pollCursor, 50);
    if (!app.isPackaged) {
      globalShortcut.register('CommandOrControl+Shift+Q', () => app.quit());
    }
  });

  app.on('window-all-closed', () => {
    app.quit();
  });

  app.on('will-quit', () => {
    if (cursorTimer) clearInterval(cursorTimer);
    globalShortcut.unregisterAll();
    if (tray) tray.destroy();
  });
}

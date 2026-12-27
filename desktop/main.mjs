import { app, BrowserWindow, Menu, shell, dialog } from 'electron';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Single-instance lock: clicking the Council icon again focuses the open window
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
  process.exit(0);
}

let mainWindow = null;
let councilServer = null;

function resolveCouncilWebAppEntry() {
  if (app.isPackaged) {
    return path.join(process.resourcesPath, 'council', 'src', 'web-app.mjs');
  }
  return path.resolve(__dirname, '..', 'src', 'web-app.mjs');
}

// The same address every time, because the page remembers colors and the like per address
const PORT = 4177;

async function startEmbeddedCouncil() {
  // Where the app was started from (Downloads, say) is not a project. Only folders someone adds are read.
  process.chdir(path.dirname(process.execPath));
  const entryPath = resolveCouncilWebAppEntry();
  const { startStandaloneWebApp } = await import(pathToFileURL(entryPath).href);
  const start = (port) => startStandaloneWebApp({ port, openBrowser: false });
  const started = await start(PORT).catch(() => start(0)); // taken: any free one will do
  councilServer = started.server;
  return started.url;
}

async function createMainWindow() {
  const iconPath = path.join(__dirname, 'assets', 'icon.png');
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 920,
    minHeight: 620,
    title: 'Council',
    icon: iconPath,
    backgroundColor: '#003740',
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  // Open external http(s) links in the user's default browser instead of inside the app
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url) && !/^https?:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?\//i.test(url)) {
      shell.openExternal(url);
      return { action: 'deny' };
    }
    return { action: 'allow' };
  });

  // Council fills the screen; the size above is what the window goes back to when someone makes it smaller
  mainWindow.once('ready-to-show', () => {
    mainWindow?.maximize();
    mainWindow?.show();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  try {
    // Something to look at right away, while Council starts
    await mainWindow.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent('<title>Council</title><body style="margin:0;height:100vh;display:grid;place-items:center;background:#003740;color:#eef7f8;font:18px system-ui">Council is starting…'));
    const url = await startEmbeddedCouncil();
    await mainWindow.loadURL(url);
  } catch (err) {
    dialog.showErrorBox(
      'Council failed to start',
      String(err?.message || err || 'Unknown startup error')
    );
    app.quit();
  }
}

app.on('second-instance', () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  createMainWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('before-quit', () => {
  if (councilServer) {
    try { councilServer.close(); } catch {}
    councilServer = null;
  }
});

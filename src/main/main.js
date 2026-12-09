const path = require('path');
const { app, BrowserWindow } = require('electron');
const { ContactStorage } = require('./storage');
const { WindowManager } = require('./windowManager');
const { registerIpcHandlers } = require('./ipcHandlers');
const { buildAppMenu } = require('./menu');

let storage = null;
let windowManager = null;

function resolveDataFilePath() {
  if (process.env.CONTACTS_DATA_FILE) {
    return path.resolve(process.env.CONTACTS_DATA_FILE);
  }
  return app.isPackaged
    ? path.join(app.getPath('userData'), 'contacts.json')
    : path.join(__dirname, '..', '..', 'data', 'contacts.json');
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (windowManager && windowManager.dashboardWindow) {
      const win = windowManager.dashboardWindow;
      if (win.isMinimized()) win.restore();
      win.focus();
    }
  });

  app.whenReady().then(() => {
    storage = new ContactStorage(resolveDataFilePath(), { seedOnInit: true });
    windowManager = new WindowManager();

    registerIpcHandlers(storage, windowManager);
    buildAppMenu(windowManager, storage);
    windowManager.createDashboardWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        windowManager.createDashboardWindow();
      }
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}

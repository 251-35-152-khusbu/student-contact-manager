const path = require('path');
const { BrowserWindow } = require('electron');

const PRELOAD_PATH = path.join(__dirname, '..', 'preload', 'preload.js');
const RENDERER_DIR = path.join(__dirname, '..', 'renderer');

function createWebPreferences() {
  return {
    preload: PRELOAD_PATH,
    nodeIntegration: false,
    contextIsolation: true,
    sandbox: true
  };
}

function focusWindow(win) {
  if (!win || win.isDestroyed()) return;
  if (win.isMinimized()) win.restore();
  win.focus();
}

/**
 * Centralized BrowserWindow lifecycle and duplicate-window prevention.
 */
class WindowManager {
  constructor() {
    this.dashboardWindow = null;
    this.addWindow = null;
    this.detailsWindows = new Map();
    this.editWindows = new Map();
  }

  createDashboardWindow() {
    if (this.dashboardWindow && !this.dashboardWindow.isDestroyed()) {
      focusWindow(this.dashboardWindow);
      return this.dashboardWindow;
    }

    const win = new BrowserWindow({
      width: 1280,
      height: 820,
      minWidth: 360,
      minHeight: 540,
      title: 'Student Contact Manager — Dashboard',
      backgroundColor: '#0b1020',
      show: false,
      webPreferences: createWebPreferences()
    });

    win.loadFile(path.join(RENDERER_DIR, 'dashboard.html'));

    win.once('ready-to-show', () => {
      win.show();
    });

    win.on('closed', () => {
      this.dashboardWindow = null;
      this.closeAllChildWindows();
    });

    this.dashboardWindow = win;
    return win;
  }

  openAddWindow() {
    if (this.addWindow && !this.addWindow.isDestroyed()) {
      focusWindow(this.addWindow);
      return this.addWindow;
    }

    const win = new BrowserWindow({
      width: 560,
      height: 700,
      minWidth: 340,
      minHeight: 480,
      parent: this.dashboardWindow && !this.dashboardWindow.isDestroyed() ? this.dashboardWindow : undefined,
      title: 'Add New Contact',
      backgroundColor: '#0b1020',
      show: false,
      autoHideMenuBar: true,
      webPreferences: createWebPreferences()
    });

    win.loadFile(path.join(RENDERER_DIR, 'add-contact.html'));
    win.once('ready-to-show', () => win.show());
    win.on('closed', () => {
      this.addWindow = null;
    });

    this.addWindow = win;
    return win;
  }

  openDetailsWindow(contactId) {
    const key = String(contactId || '').trim().toLowerCase();
    const existing = this.detailsWindows.get(key);
    if (existing && !existing.isDestroyed()) {
      focusWindow(existing);
      return existing;
    }

    const win = new BrowserWindow({
      width: 560,
      height: 680,
      minWidth: 340,
      minHeight: 460,
      parent: this.dashboardWindow && !this.dashboardWindow.isDestroyed() ? this.dashboardWindow : undefined,
      title: `Contact Details — ${contactId}`,
      backgroundColor: '#0b1020',
      show: false,
      autoHideMenuBar: true,
      webPreferences: createWebPreferences()
    });

    win.loadFile(path.join(RENDERER_DIR, 'details-contact.html'), {
      query: { id: String(contactId) }
    });

    win.once('ready-to-show', () => win.show());
    win.on('closed', () => {
      this.detailsWindows.delete(key);
    });

    this.detailsWindows.set(key, win);
    return win;
  }

  openEditWindow(contactId) {
    const key = String(contactId || '').trim().toLowerCase();
    const existing = this.editWindows.get(key);
    if (existing && !existing.isDestroyed()) {
      focusWindow(existing);
      return existing;
    }

    const win = new BrowserWindow({
      width: 560,
      height: 700,
      minWidth: 340,
      minHeight: 480,
      parent: this.dashboardWindow && !this.dashboardWindow.isDestroyed() ? this.dashboardWindow : undefined,
      title: `Edit Contact — ${contactId}`,
      backgroundColor: '#0b1020',
      show: false,
      autoHideMenuBar: true,
      webPreferences: createWebPreferences()
    });

    win.loadFile(path.join(RENDERER_DIR, 'edit-contact.html'), {
      query: { id: String(contactId) }
    });

    win.once('ready-to-show', () => win.show());
    win.on('closed', () => {
      this.editWindows.delete(key);
    });

    this.editWindows.set(key, win);
    return win;
  }

  closeEditWindow(contactId) {
    const key = String(contactId || '').trim().toLowerCase();
    const win = this.editWindows.get(key);
    if (win && !win.isDestroyed()) {
      win.close();
    }
  }

  closeDetailsWindow(contactId) {
    const key = String(contactId || '').trim().toLowerCase();
    const win = this.detailsWindows.get(key);
    if (win && !win.isDestroyed()) {
      win.close();
    }
  }

  closeAllChildWindows() {
    if (this.addWindow && !this.addWindow.isDestroyed()) {
      this.addWindow.close();
    }
    for (const win of this.detailsWindows.values()) {
      if (win && !win.isDestroyed()) win.close();
    }
    for (const win of this.editWindows.values()) {
      if (win && !win.isDestroyed()) win.close();
    }
  }

  broadcastContactsChanged(payload = {}) {
    const allWindows = BrowserWindow.getAllWindows();
    for (const win of allWindows) {
      if (!win.isDestroyed()) {
        win.webContents.send('contacts:changed', payload);
      }
    }
  }

  sendToDashboard(channel, payload) {
    if (this.dashboardWindow && !this.dashboardWindow.isDestroyed()) {
      this.dashboardWindow.webContents.send(channel, payload);
    }
  }
}

module.exports = { WindowManager };

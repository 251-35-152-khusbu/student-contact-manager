const { ipcMain, BrowserWindow, dialog } = require('electron');
const fs = require('fs');

function registerIpcHandlers(storage, windowManager) {
  ipcMain.handle('contacts:getAll', async () => {
    try {
      return { ok: true, data: storage.getAll() };
    } catch (error) {
      return { ok: false, error: error.message };
    }
  });

  ipcMain.handle('contacts:getById', async (_event, id) => {
    try {
      const contact = storage.getById(id);
      if (!contact) {
        return { ok: false, error: `Contact "${id}" not found.` };
      }
      return { ok: true, data: contact };
    } catch (error) {
      return { ok: false, error: error.message };
    }
  });

  ipcMain.handle('contacts:generateId', async () => {
    try {
      return { ok: true, data: storage.generateNextId() };
    } catch (error) {
      return { ok: false, error: error.message };
    }
  });

  ipcMain.handle('contacts:add', async (_event, payload) => {
    try {
      const created = storage.add(payload);
      windowManager.broadcastContactsChanged({ action: 'add', contact: created });
      return { ok: true, data: created };
    } catch (error) {
      return { ok: false, error: error.message };
    }
  });

  ipcMain.handle('contacts:update', async (_event, { originalId, updates }) => {
    try {
      const updated = storage.update(originalId, updates);
      windowManager.broadcastContactsChanged({
        action: 'update',
        originalId,
        contact: updated
      });
      return { ok: true, data: updated };
    } catch (error) {
      return { ok: false, error: error.message };
    }
  });

  ipcMain.handle('contacts:delete', async (_event, id) => {
    try {
      const deleted = storage.delete(id);
      windowManager.closeDetailsWindow(id);
      windowManager.closeEditWindow(id);
      windowManager.broadcastContactsChanged({ action: 'delete', id: deleted.id });
      return { ok: true, data: deleted };
    } catch (error) {
      return { ok: false, error: error.message };
    }
  });

  ipcMain.handle('contacts:resetDemo', async () => {
    try {
      const data = storage.resetDemoData();
      windowManager.broadcastContactsChanged({ action: 'reset' });
      return { ok: true, data };
    } catch (error) {
      return { ok: false, error: error.message };
    }
  });

  ipcMain.handle('contacts:exportJson', async (event) => {
    try {
      const parentWin = BrowserWindow.fromWebContents(event.sender);
      const result = await dialog.showSaveDialog(parentWin, {
        title: 'Export Contacts as JSON',
        defaultPath: 'student-contacts-export.json',
        filters: [{ name: 'JSON Files', extensions: ['json'] }]
      });
      if (result.canceled || !result.filePath) {
        return { ok: true, canceled: true };
      }
      fs.writeFileSync(
        result.filePath,
        JSON.stringify(storage.getAll(), null, 2),
        'utf-8'
      );
      return { ok: true, filePath: result.filePath };
    } catch (error) {
      return { ok: false, error: error.message };
    }
  });

  // Window management IPC handlers
  ipcMain.handle('window:openAdd', async () => {
    windowManager.openAddWindow();
    return { ok: true };
  });

  ipcMain.handle('window:openDetails', async (_event, id) => {
    const contact = storage.getById(id);
    if (!contact) {
      return { ok: false, error: `Contact "${id}" not found.` };
    }
    windowManager.openDetailsWindow(contact.id);
    return { ok: true };
  });

  ipcMain.handle('window:openEdit', async (_event, id) => {
    const contact = storage.getById(id);
    if (!contact) {
      return { ok: false, error: `Contact "${id}" not found.` };
    }
    windowManager.openEditWindow(contact.id);
    return { ok: true };
  });

  ipcMain.handle('window:closeCurrent', async (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (win && !win.isDestroyed()) {
      win.close();
    }
    return { ok: true };
  });
}

module.exports = { registerIpcHandlers };

const { contextBridge, ipcRenderer } = require('electron');

/**
 * Expose a minimal, safe API to the renderer without leaking ipcRenderer.
 */
contextBridge.exposeInMainWorld('contactAPI', {
  // Contact CRUD operations via IPC
  getAllContacts: () => ipcRenderer.invoke('contacts:getAll'),
  getContactById: (id) => ipcRenderer.invoke('contacts:getById', id),
  generateContactId: () => ipcRenderer.invoke('contacts:generateId'),
  addContact: (contact) => ipcRenderer.invoke('contacts:add', contact),
  updateContact: (originalId, updates) =>
    ipcRenderer.invoke('contacts:update', { originalId, updates }),
  deleteContact: (id) => ipcRenderer.invoke('contacts:delete', id),
  resetDemoContacts: () => ipcRenderer.invoke('contacts:resetDemo'),
  exportContactsJson: () => ipcRenderer.invoke('contacts:exportJson'),

  // Window management actions
  openAddWindow: () => ipcRenderer.invoke('window:openAdd'),
  openDetailsWindow: (id) => ipcRenderer.invoke('window:openDetails', id),
  openEditWindow: (id) => ipcRenderer.invoke('window:openEdit', id),
  closeCurrentWindow: () => ipcRenderer.invoke('window:closeCurrent'),

  // Event listeners (strip IPC event object)
  onContactsChanged: (callback) => {
    if (typeof callback !== 'function') return () => {};
    const handler = (_event, payload) => callback(payload);
    ipcRenderer.on('contacts:changed', handler);
    return () => ipcRenderer.removeListener('contacts:changed', handler);
  },

  onMenuAction: (callback) => {
    if (typeof callback !== 'function') return () => {};
    const handler = (_event, action) => callback(action);
    ipcRenderer.on('menu:action', handler);
    return () => ipcRenderer.removeListener('menu:action', handler);
  }
});

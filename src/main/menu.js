const { Menu, dialog } = require('electron');

function buildAppMenu(windowManager, storage) {
  const isMac = process.platform === 'darwin';

  const template = [
    ...(isMac
      ? [
          {
            label: 'Student Contact Manager',
            submenu: [
              { role: 'about' },
              { type: 'separator' },
              { role: 'services' },
              { type: 'separator' },
              { role: 'hide' },
              { role: 'hideOthers' },
              { role: 'unhide' },
              { type: 'separator' },
              { role: 'quit' }
            ]
          }
        ]
      : []),
    {
      label: 'File',
      submenu: [
        {
          label: 'New Contact',
          accelerator: 'CmdOrCtrl+N',
          click: () => windowManager.openAddWindow()
        },
        {
          label: 'Refresh Dashboard',
          accelerator: 'CmdOrCtrl+R',
          click: () => windowManager.broadcastContactsChanged({ action: 'refresh' })
        },
        { type: 'separator' },
        {
          label: 'Restore Demo Contacts',
          click: async () => {
            const parent = windowManager.dashboardWindow;
            const { response } = await dialog.showMessageBox(parent, {
              type: 'question',
              buttons: ['Restore Demo Data', 'Cancel'],
              defaultId: 1,
              cancelId: 1,
              title: 'Restore Demo Contacts',
              message: 'Replace current contacts with the 6 default sample contacts?'
            });
            if (response === 0) {
              storage.resetDemoData();
              windowManager.broadcastContactsChanged({ action: 'reset' });
            }
          }
        },
        { type: 'separator' },
        isMac ? { role: 'close' } : { role: 'quit', label: 'Exit' }
      ]
    },
    {
      label: 'Contacts',
      submenu: [
        {
          label: 'Search Contacts',
          accelerator: 'CmdOrCtrl+F',
          click: () => windowManager.sendToDashboard('menu:action', { type: 'focus-search' })
        },
        { type: 'separator' },
        {
          label: 'Show All Categories',
          click: () => windowManager.sendToDashboard('menu:action', { type: 'filter-category', value: 'All' })
        },
        {
          label: 'Filter: Academic',
          click: () => windowManager.sendToDashboard('menu:action', { type: 'filter-category', value: 'Academic' })
        },
        {
          label: 'Filter: Personal',
          click: () => windowManager.sendToDashboard('menu:action', { type: 'filter-category', value: 'Personal' })
        },
        {
          label: 'Filter: Professional',
          click: () => windowManager.sendToDashboard('menu:action', { type: 'filter-category', value: 'Professional' })
        }
      ]
    },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'forceReload' },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' }
      ]
    },
    {
      label: 'Help',
      submenu: [
        {
          label: 'Electron Architecture Flow',
          click: () => {
            const parent = windowManager.dashboardWindow;
            dialog.showMessageBox(parent, {
              type: 'info',
              title: 'Architecture & IPC Flow',
              message: 'Student Contact Manager — Section A1',
              detail: [
                '1. Main Process (src/main/main.js): Manages app lifecycle, Menu, JSON storage, IPC handlers, and BrowserWindows.',
                '2. Preload Script (src/preload/preload.js): Uses contextBridge.exposeInMainWorld("contactAPI", ...) with nodeIntegration: false & contextIsolation: true.',
                '3. Renderer Process (src/renderer/*): Plain HTML, CSS, and JavaScript UI + interactive Canvas/SVG charts.',
                '4. Window Management: Reuses existing Add/Edit/Details windows so duplicate child windows are prevented.'
              ].join('\n\n')
            });
          }
        }
      ]
    }
  ];

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
}

module.exports = { buildAppMenu };

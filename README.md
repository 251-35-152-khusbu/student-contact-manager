# Student Contact Manager (Electron.js — Section A1)

A desktop contact management application built with **Electron.js**, **plain HTML, CSS, and vanilla JavaScript** (no frontend frameworks), featuring multi-window management, secure `contextBridge` IPC, persistent JSON storage, and interactive HTML5 Canvas graphical representations.

## Features
- **Dashboard (`dashboard.html`)**:
  - Search contacts in real time by name, phone, email, ID, or address (`Ctrl+F`).
  - Filter by category (`All`, `Academic`, `Personal`, `Professional`) and sort by newest, name, or ID.
  - **Graphical Representations** (pure Canvas/JS):
    1. **Category Distribution Donut Chart** — hover for breakdown, click slices to filter the table.
    2. **Directory Breakdown Bar Chart** — toggle between Email Domains and Addition Timeline.
    3. **Contact Network Constellation Graph** — interactive node-link graph connecting the central Hub -> Category Hubs -> Individual Contacts (click any contact node to open its Details window).
- **Add Contact Window (`add-contact.html`)**:
  - Separate child window with auto-generated unique Contact ID, required-field validation, and duplicate Contact ID prevention.
- **View Details Window (`details-contact.html`)**:
  - Separate child window displaying complete contact metadata, profile completeness bar, clipboard copy, and quick Edit launch.
- **Edit Contact Window (`edit-contact.html`)**:
  - Separate child window pre-populated with existing contact values; updates JSON storage and refreshes the dashboard immediately.
- **Delete Confirmation**:
  - Interactive confirmation modal before deleting any record, updating the dashboard and charts immediately.

## Mandatory Electron Architecture Flow
1. **Main Process (`src/main/`)**:
   - `main.js`: Handles Electron `app` lifecycle (`whenReady`, `window-all-closed`, `activate`, single-instance lock).
   - `windowManager.js`: Creates and tracks `BrowserWindow` instances with `nodeIntegration: false`, `contextIsolation: true`, and `sandbox: true`, reusing open Add/Edit/Details windows to prevent duplicates.
   - `ipcHandlers.js`: Registers `ipcMain.handle` operations (`contacts:getAll`, `contacts:add`, `contacts:getById`, `contacts:update`, `contacts:delete`, plus window controls) and broadcasts `contacts:changed`.
   - `storage.js`: Atomic JSON persistence in `data/contacts.json` (or `userData/contacts.json` when packaged).
   - `menu.js`: Builds the native Application Menu with keyboard shortcuts (`Ctrl+N`, `Ctrl+F`, category filters, architecture help).
2. **Preload Script (`src/preload/preload.js`)**:
   - Uses `contextBridge.exposeInMainWorld('contactAPI', ...)` to expose only safe, narrow IPC wrappers without exposing `ipcRenderer`.
3. **Renderer Process (`src/renderer/`)**:
   - Plain HTML, CSS, and JavaScript calling `window.contactAPI.*`.

## Run & Test
```bash
npm install
npm test
npm start
```

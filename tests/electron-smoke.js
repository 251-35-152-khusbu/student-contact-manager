const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const assert = require('node:assert/strict');
const { app } = require('electron');

const { ContactStorage } = require('../src/main/storage');
const { WindowManager } = require('../src/main/windowManager');
const { registerIpcHandlers } = require('../src/main/ipcHandlers');
const { buildAppMenu } = require('../src/main/menu');

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'scm-e2e-'));
const tempDb = path.join(tempDir, 'contacts.json');
const logFile = process.env.SMOKE_LOG_FILE || '';

function recordLog(msg) {
  console.log(msg);
  if (logFile) {
    fs.appendFileSync(logFile, `${msg}\n`, 'utf-8');
  }
}

process.on('uncaughtException', (err) => {
  recordLog(`UNCAUGHT: ${err.stack || err.message}`);
  app.exit(1);
});

app.whenReady().then(async () => {
  try {
    const storage = new ContactStorage(tempDb, { seedOnInit: true });
    const windowManager = new WindowManager();
    registerIpcHandlers(storage, windowManager);
    buildAppMenu(windowManager, storage);

    const dashboard = windowManager.createDashboardWindow();

    const consoleErrors = [];
    dashboard.webContents.on('console-message', (_e, level, message) => {
      if (level >= 3) consoleErrors.push(message);
    });

    await new Promise((resolve) => {
      dashboard.webContents.once('did-finish-load', resolve);
    });

    // 1. Verify contextIsolation + nodeIntegration:false + contactAPI
    const securityCheck = await dashboard.webContents.executeJavaScript(`
      ({
        hasRequire: typeof window.require !== 'undefined',
        hasProcess: typeof window.process !== 'undefined',
        hasContactAPI: typeof window.contactAPI === 'object' && window.contactAPI !== null,
        hasIpcRenderer: typeof window.ipcRenderer !== 'undefined',
        rowCount: document.querySelectorAll('#contactsTableBody tr').length
      })
    `);

    assert.equal(securityCheck.hasRequire, false, 'nodeIntegration must be false');
    assert.equal(securityCheck.hasProcess, false, 'process must not be exposed');
    assert.equal(securityCheck.hasIpcRenderer, false, 'ipcRenderer must not be exposed');
    assert.equal(securityCheck.hasContactAPI, true, 'contactAPI must be exposed');

    // Wait briefly for initial async loadContacts() render
    await new Promise((r) => setTimeout(r, 400));
    const initialRows = await dashboard.webContents.executeJavaScript(
      `document.querySelectorAll('#contactsTableBody tr').length`
    );
    assert.equal(initialRows, 6, 'Should render 6 seeded contacts');

    // 2. Verify duplicate child window prevention
    const addWin1 = windowManager.openAddWindow();
    const addWin2 = windowManager.openAddWindow();
    assert.equal(addWin1.id, addWin2.id, 'Add window must not duplicate');

    const detailsWin1 = windowManager.openDetailsWindow('SCM-1001');
    const detailsWin2 = windowManager.openDetailsWindow('SCM-1001');
    assert.equal(detailsWin1.id, detailsWin2.id, 'Details window must not duplicate');

    const editWin1 = windowManager.openEditWindow('SCM-1001');
    const editWin2 = windowManager.openEditWindow('SCM-1001');
    assert.equal(editWin1.id, editWin2.id, 'Edit window must not duplicate');

    // Wait for child windows to load and populate
    await new Promise((r) => setTimeout(r, 500));

    const addAutoId = await addWin1.webContents.executeJavaScript(
      `document.getElementById('contactId').value`
    );
    assert.equal(addAutoId, 'SCM-1007', 'Add window should auto-generate SCM-1007');

    const detailsName = await detailsWin1.webContents.executeJavaScript(
      `document.getElementById('detailFullName').textContent`
    );
    assert.equal(detailsName, 'Dr. Ananya Rahman', 'Details window should display contact name');

    const editName = await editWin1.webContents.executeJavaScript(
      `document.getElementById('fullName').value`
    );
    assert.equal(editName, 'Dr. Ananya Rahman', 'Edit window should prefill contact name');

    // Verify canvases are sized and rendered
    const canvasSizes = await dashboard.webContents.executeJavaScript(`
      ({
        donut: document.getElementById('categoryDonutChart').width,
        bar: document.getElementById('domainBarChart').width,
        network: document.getElementById('networkGraphCanvas').width
      })
    `);
    assert.ok(canvasSizes.donut > 0 && canvasSizes.bar > 0 && canvasSizes.network > 0, 'All 3 canvases must render');

    // Verify mobile viewport responsiveness (390x844)
    dashboard.setSize(390, 844);
    await new Promise((r) => setTimeout(r, 400));
    const mobileCheck = await dashboard.webContents.executeJavaScript(`
      (() => {
        const firstRow = document.querySelector('#contactsTableBody tr');
        const rowDisplay = firstRow ? getComputedStyle(firstRow).display : '';
        return {
          innerWidth: window.innerWidth,
          scrollWidth: document.documentElement.scrollWidth,
          rowDisplay,
          donutCssWidth: document.getElementById('categoryDonutChart').getBoundingClientRect().width
        };
      })()
    `);
    assert.ok(
      mobileCheck.scrollWidth <= mobileCheck.innerWidth,
      `Mobile horizontal overflow detected: scrollWidth=${mobileCheck.scrollWidth} > innerWidth=${mobileCheck.innerWidth}`
    );
    assert.equal(mobileCheck.rowDisplay, 'flex', 'Table rows should render as mobile cards at <= 640px');
    assert.ok(mobileCheck.donutCssWidth <= mobileCheck.innerWidth, 'Charts must fit inside mobile width');

    // 3. Verify IPC CRUD from renderer contextBridge
    const addRes = await dashboard.webContents.executeJavaScript(`
      window.contactAPI.addContact({
        id: 'SCM-9001',
        fullName: 'Smoke Test Student',
        phone: '+880-1700-900111',
        email: 'smoke@university.edu',
        address: 'Lab Room 101',
        category: 'Academic'
      })
    `);
    assert.equal(addRes.ok, true);

    await new Promise((r) => setTimeout(r, 300));
    const afterAddRows = await dashboard.webContents.executeJavaScript(
      `document.querySelectorAll('#contactsTableBody tr').length`
    );
    assert.equal(afterAddRows, 7, 'Dashboard should update immediately after add');

    const delRes = await dashboard.webContents.executeJavaScript(
      `window.contactAPI.deleteContact('SCM-9001')`
    );
    assert.equal(delRes.ok, true);

    assert.equal(consoleErrors.length, 0, `Unexpected console errors: ${consoleErrors.join('; ')}`);

    recordLog('ELECTRON_SMOKE_PASS');
    windowManager.closeAllChildWindows();
    dashboard.close();
    fs.rmSync(tempDir, { recursive: true, force: true });
    app.exit(0);
  } catch (err) {
    recordLog(`ELECTRON_SMOKE_FAIL: ${err.stack || err.message}`);
    try {
      fs.rmSync(tempDir, { recursive: true, force: true });
    } catch (_) {}
    app.exit(1);
  }
});

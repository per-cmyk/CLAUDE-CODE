const { app, BrowserWindow, Menu, shell, ipcMain, session } = require("electron");
const path = require("path");
const config = require("../app.config.json");

const OFFLINE_PAGE = path.join(__dirname, "..", "www", "index.html");

// Hosts that may open as an in-app popup (sign-in flows). Every other new-window
// request, such as a source link on the desk, goes to the default browser.
const POPUP_HOSTS = [/(^|\.)claude\.ai$/, /(^|\.)anthropic\.com$/, /^accounts\.google\.com$/, /^appleid\.apple\.com$/];

let win = null;

function hostOf(url) {
  try { return new URL(url).hostname; } catch { return ""; }
}

function loadDesk() {
  if (win) win.loadURL(config.url);
}

function createWindow() {
  win = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 380,
    minHeight: 520,
    title: config.name,
    backgroundColor: "#07101d",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    const host = hostOf(url);
    if (POPUP_HOSTS.some((re) => re.test(host))) return { action: "allow" };
    if (/^https:\/\//.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });

  // No connection (or the page failed outright): show the bundled offline page.
  win.webContents.on("did-fail-load", (_e, code, _desc, _url, isMainFrame) => {
    if (isMainFrame && code !== -3) win.loadFile(OFFLINE_PAGE); // -3 = aborted by a newer navigation
  });

  win.on("closed", () => { win = null; });
  loadDesk();
}

function buildMenu() {
  const isMac = process.platform === "darwin";
  const template = [
    ...(isMac ? [{ role: "appMenu" }] : []),
    {
      label: "Desk",
      submenu: [
        { label: "Go to Swarm Desk", accelerator: "CmdOrCtrl+Shift+H", click: loadDesk },
        { label: "Back", accelerator: "CmdOrCtrl+[", click: () => win && win.webContents.navigationHistory.goBack() },
        { label: "Reload", accelerator: "CmdOrCtrl+R", click: () => win && win.webContents.reload() },
        { type: "separator" },
        {
          label: "Sign Out and Clear Data",
          click: async () => { await session.defaultSession.clearStorageData(); loadDesk(); },
        },
        ...(isMac ? [] : [{ type: "separator" }, { role: "quit" }]),
      ],
    },
    { role: "editMenu" },
    {
      label: "View",
      submenu: [{ role: "resetZoom" }, { role: "zoomIn" }, { role: "zoomOut" }, { type: "separator" }, { role: "togglefullscreen" }],
    },
    { role: "windowMenu" },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (win) { if (win.isMinimized()) win.restore(); win.focus(); }
  });

  app.whenReady().then(() => {
    // Present as plain Chrome: sign-in providers turn away user agents that name an embedding app.
    app.userAgentFallback = app.userAgentFallback
      .replace(/\sElectron\/\S+/, "")
      .replace(new RegExp("\\s" + app.getName().replace(/[^\w]/g, ".") + "\\/\\S+"), "");

    ipcMain.on("swarm-desk:retry", loadDesk);
    buildMenu();
    createWindow();
    app.on("activate", () => { if (!win) createWindow(); });
  });

  app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
}

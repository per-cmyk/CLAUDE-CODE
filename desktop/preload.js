const { contextBridge, ipcRenderer } = require("electron");

// Only the bundled offline page uses this; it asks the main process to reload the desk.
contextBridge.exposeInMainWorld("swarmDesk", {
  retry: () => ipcRenderer.send("swarm-desk:retry"),
});

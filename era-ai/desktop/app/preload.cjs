// Only the app's own pages (loading and account tools) use these; Era's site never calls them.
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("eraDesktop", {
  codes: () => ipcRenderer.invoke("era:codes"),
  users: () => ipcRenderer.invoke("era:users"),
  credits: (email, amount) => ipcRenderer.invoke("era:credits", email, amount),
  unlock: (email) => ipcRenderer.invoke("era:unlock", email),
  retry: () => ipcRenderer.invoke("era:retry"),
});

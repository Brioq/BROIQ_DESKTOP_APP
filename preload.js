const { contextBridge, ipcRenderer } = require("electron");


ipcRenderer.send("preload-log", "Preload initialized");
function logToRenderer(...args) {
  ipcRenderer.send("preload-log", args.join(" "));
}


function logToMain(...args) {
  ipcRenderer.send("preload-log", args.join(" "));
}

contextBridge.exposeInMainWorld("electronAPI", {
  navigate: (route) => ipcRenderer.send("navigate", route),
  goBack: () => ipcRenderer.send("goBack"),
  openMail: (email) => ipcRenderer.send("open-mail", email),
  restoreLoginWindow: () => ipcRenderer.send("restore-login-window"),
  onShowLogoutToast: (callback) => ipcRenderer.on("show-logout-toast", callback),
  showMessage: (message, type = "info") =>
    ipcRenderer.invoke("show-message", { message, type }),
  checkAuth: () => ipcRenderer.send("check-auth"),
  onCheckAuth: (callback) => ipcRenderer.on("check-auth", callback),
  getUserId: () => {
    return localStorage.getItem("studentId");
  },
  sendUserIdToMain: () => {
    const id = localStorage.getItem("studentId");
    if (id) ipcRenderer.send("user-id", id);
  },
  closeWebSocket: () => ipcRenderer.send("close-websocket"),

  // ✅ Add this new method for network detection
  onNetworkChange: (callback) => {
    window.addEventListener("online", () => callback(true));
    window.addEventListener("offline", () => callback(false));
  },
});

logToMain("✅ Preload loaded successfully");

const { app, BrowserWindow, ipcMain, dialog, screen, Notification, shell } = require("electron");
const path = require("path");
const WebSocket = require("ws");

try {
  require("electron-reload")(path.join(__dirname), {
    electron: require(`${__dirname}/node_modules/electron`),
    ignored: /node_modules|[/\\]\./,
  });
} catch (_) {
  console.log("electron-reload not installed");
}

let mainWindow;
let ws;
let shouldReconnect = true;
let isQuitting = false; // ✅ ADDED

/* ================= SINGLE INSTANCE ================= */
let gotTheLock = true;

if (app.isPackaged) {
  gotTheLock = app.requestSingleInstanceLock();

  if (!gotTheLock) {
    app.quit();
    return;
  }

  // ✅ PUT THIS RIGHT HERE
  app.on("second-instance", () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });
}
/* ================================================== */

app.setAppUserModelId("BRIOQ");
app.name = "BRIOQ";

const APP_ICON = path.join(__dirname, "app/images/logoSmall.png");

// Log preload events
ipcMain.on("preload-log", (event, message) => {
  console.log("[PRELOAD]", message);
});

function createWindow() {
  const { width, height } = screen.getPrimaryDisplay().workAreaSize;
  const fixedWidth = Math.floor(width * 0.8);
  const fixedHeight = Math.floor(height * 0.9);

  mainWindow = new BrowserWindow({
    width: fixedWidth,
    height: fixedHeight,
    icon: APP_ICON,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: false,
    },
  });

  mainWindow.setResizable(true);
  mainWindow.setClosable(true);
  mainWindow.setSkipTaskbar(false);
  mainWindow.setMenuBarVisibility(false);
  mainWindow.center();

  mainWindow.loadFile("./app/loadingPage.html");

  mainWindow.webContents.on("did-finish-load", () => {
    const url = mainWindow.webContents.getURL();
    if (url.includes("loadingPage.html")) {
      mainWindow.webContents.send("check-auth");
    }
  });

  connectWebSocket();

  mainWindow.on("closed", () => {
    if (ws) ws.close();
    mainWindow = null;
  });
}

/* ================= WEBSOCKET ================= */
let currentUserId = null;

ipcMain.on("user-id", (event, studentId) => {
  currentUserId = studentId;
  shouldReconnect = true;

  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ type: "identify", userId: currentUserId }));
  } else {
    connectWebSocket();
  }
});

function connectWebSocket() {
  ws = new WebSocket("wss://brioq.rezumr.com");

  ws.on("open", () => {
    if (currentUserId) {
      ws.send(JSON.stringify({ type: "identify", userId: currentUserId }));
    }
  });

  ws.on("message", (data) => {
    try {
      const msg = JSON.parse(data);
      if (msg.type === "notification") {
        new Notification({
          title: msg.title,
          body: msg.body,
          icon: APP_ICON,
        }).show();
      }
    } catch (err) {
      console.error("Invalid WS message:", err);
    }
  });

  ws.on("close", () => {
    if (shouldReconnect) {
      setTimeout(connectWebSocket, 5000);
    }
  });

  ws.on("error", (err) => {
    console.error("WS error:", err.message);
  });
}
/* ============================================= */

/* ================= NAVIGATION ================= */
ipcMain.on("navigate", (event, route) => {
  const { width, height } = screen.getPrimaryDisplay().workAreaSize;
  const fixedWidth = Math.floor(width * 0.8);
  const fixedHeight = Math.floor(height * 0.9);

  const fullscreenRoutes = ["index", "gamePage", "classRoom", "mindRushGamePage"];

  if (fullscreenRoutes.includes(route)) {
    mainWindow.setFullScreen(true);
    mainWindow.setResizable(false);
    mainWindow.setClosable(false);
  } else {
    mainWindow.setFullScreen(false);
    mainWindow.setResizable(true);
    mainWindow.setClosable(true);
    mainWindow.setBounds({ width: fixedWidth, height: fixedHeight });
    mainWindow.center();
  }

  mainWindow.loadFile(`app/${route}.html`).catch(() => {
    mainWindow.loadFile("app/login.html");
  });
});
/* ============================================= */

ipcMain.on("restore-login-window", () => {
  const { width, height } = screen.getPrimaryDisplay().workAreaSize;
  const fixedWidth = Math.floor(width * 0.8);
  const fixedHeight = Math.floor(height * 0.9);

  if (mainWindow) {
    mainWindow.setFullScreen(false);
    mainWindow.setResizable(true);
    mainWindow.setClosable(true);
    mainWindow.setBounds({ width: fixedWidth, height: fixedHeight });
    mainWindow.center();
    mainWindow.loadFile("app/login.html");

    mainWindow.webContents.once("did-finish-load", () => {
      mainWindow.webContents.send("show-logout-toast");
    });
  }
});

ipcMain.on("close-websocket", () => {
  shouldReconnect = false;
  if (ws) ws.close();
  ws = null;
  currentUserId = null;
});

// Dialog popup
ipcMain.handle("show-message", async (event, { message, type }) => {
  await dialog.showMessageBox({
    type: type || "info",
    title: "Message",
    message,
    buttons: ["OK"],
  });
});

/* ================= APP LIFECYCLE ================= */
app.on("ready", createWindow);

app.on("before-quit", () => {
  isQuitting = true; // ✅ ADDED
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

app.on("activate", () => {
  if (mainWindow === null) {
    createWindow();
  } else {
    mainWindow.show();
    mainWindow.focus();
  }
});

/* ============ PREVENT TASKBAR CLOSE ============ */
app.on("browser-window-created", (_, window) => {
  window.on("close", (e) => {
    if (isQuitting) return; // allow real quit
    e.preventDefault();     // block ❌ close
    window.hide();          // hide instead
  });
});
/* ============================================== */

ipcMain.on("goBack", () => {
  const win = BrowserWindow.getFocusedWindow();
  if (win && win.webContents.canGoBack()) {
    win.webContents.goBack();
  }
});

ipcMain.on("open-mail", async (event, email) => {
  const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(email)}`;
  await shell.openExternal(gmailUrl);
});

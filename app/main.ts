import path from 'node:path';
import {
  app,
  BrowserWindow,
  globalShortcut,
  ipcMain,
  Menu,
  nativeImage,
  Notification,
  powerMonitor,
  screen,
  Tray,
  type MenuItemConstructorOptions,
} from 'electron';
import { ChatService } from '../src/core/chat';
import {
  APP_NAME,
  HOTKEY,
  PET_BEHAVIOR,
  type AppConfig,
  type ConfigPatch,
  type PublicConfig,
} from '../src/shared/config';
import { IPC, type ApiKeySetResult, type ChatSendResult } from '../src/shared/ipc';
import { describePomodoroStatus } from '../src/shared/pomodoro';
import { decryptKey, encryptKey, isKeyEncryptionAvailable, maskKey } from './crypto';
import { loadPack } from './packLoader';
import { PomodoroService } from './pomodoro';
import { ConfigStore } from './store';

let petWindow: BrowserWindow | null = null;
let settingsWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let cursorTimer: NodeJS.Timeout | null = null;
let store: ConfigStore;
let chat: ChatService;
let pomodoro: PomodoroService;
let hotkeyRegistered = false;

const preloadPath = () => path.join(__dirname, 'preload.js');
const pagePath = (name: string) => path.join(__dirname, `${name}.html`);

// 本地数据固定放 %APPDATA%/keqing-pet/（不跟随 package.json 的 productName）
app.setPath('userData', path.join(app.getPath('appData'), APP_NAME));

// ---------------------------------------------------------------- 配置视图

/** 发给渲染层的配置：去掉 Key 密文，只给掩码与状态 */
function toPublicConfig(cfg: AppConfig): PublicConfig {
  const { apiKeyEnc, ...rest } = cfg;
  const plain = decryptKey(apiKeyEnc);
  return {
    ...rest,
    hasKey: plain !== null,
    apiKeyMask: plain ? maskKey(plain) : '',
    keyEncryptionAvailable: isKeyEncryptionAvailable(),
    hotkeyRegistered,
  };
}

function broadcastConfig(cfg: AppConfig): PublicConfig {
  const pub = toPublicConfig(cfg);
  for (const win of BrowserWindow.getAllWindows()) {
    if (!win.isDestroyed()) win.webContents.send(IPC.ConfigChanged, pub);
  }
  return pub;
}

/** 渲染层只能改这些字段；apiKeyEnc 不允许经由 ConfigUpdate 写入 */
function pickConfigPatch(raw: unknown): ConfigPatch {
  const out: ConfigPatch = {};
  if (!raw || typeof raw !== 'object') return out;
  const r = raw as Record<string, unknown>;
  if (typeof r.packId === 'string') out.packId = r.packId;
  if (typeof r.petHeight === 'number') out.petHeight = r.petHeight;
  if (typeof r.wander === 'boolean') out.wander = r.wander;
  if (typeof r.quietMode === 'boolean') out.quietMode = r.quietMode;
  if (typeof r.focusMinutes === 'number') out.focusMinutes = r.focusMinutes;
  if (typeof r.shortBreakMinutes === 'number') out.shortBreakMinutes = r.shortBreakMinutes;
  if (typeof r.longBreakMinutes === 'number') out.longBreakMinutes = r.longBreakMinutes;
  if (r.provider === 'deepseek' || r.provider === 'openai') out.provider = r.provider;
  if (typeof r.baseUrl === 'string') out.baseUrl = r.baseUrl;
  if (typeof r.model === 'string') out.model = r.model;
  return out;
}

function applyConfig(rawPatch: unknown): PublicConfig {
  const cfg = store.update(pickConfigPatch(rawPatch));
  refreshMenus();
  return broadcastConfig(cfg);
}

// ---------------------------------------------------------------- 托盘与菜单

/** 番茄钟操作项：开始专注 / 暂停|继续 / 跳过 / 放弃 */
function pomodoroItems(): MenuItemConstructorOptions[] {
  const st = pomodoro.getState();
  const active = st.phase !== 'idle';
  return [
    {
      label: '开始专注',
      enabled: !active,
      click: () => pomodoro.command('start'),
    },
    {
      label: st.paused ? '继续番茄钟' : '暂停番茄钟',
      enabled: active,
      click: () => pomodoro.command(st.paused ? 'resume' : 'pause'),
    },
    {
      label: '跳过',
      enabled: active,
      click: () => pomodoro.command('skip'),
    },
    {
      label: '放弃',
      enabled: active,
      click: () => pomodoro.command('abandon'),
    },
  ];
}

function commonTailItems(cfg: AppConfig): MenuItemConstructorOptions[] {
  return [
    {
      label: '打开设置',
      click: () => openSettings(),
    },
    {
      label: '安静模式',
      type: 'checkbox',
      checked: cfg.quietMode,
      click: (item) => {
        applyConfig({ quietMode: item.checked });
      },
    },
    {
      label: '退出',
      click: () => app.quit(),
    },
  ];
}

/** 托盘 4 项：打开设置 / 暂停番茄钟（有进行中任务时可用）/ 安静模式 / 退出 */
function buildTrayMenu(): Electron.Menu {
  const cfg = store.get();
  const st = pomodoro.getState();
  const active = st.phase !== 'idle';
  const tail = commonTailItems(cfg);
  const template: MenuItemConstructorOptions[] = [
    tail[0],
    {
      label: st.paused ? '继续番茄钟' : '暂停番茄钟',
      enabled: active,
      click: () => pomodoro.command(st.paused ? 'resume' : 'pause'),
    },
    tail[1],
    tail[2],
  ];
  return Menu.buildFromTemplate(template);
}

/** 桌宠右键菜单：番茄钟控制组 + 与托盘相同的常用项 */
function buildPetMenu(): Electron.Menu {
  const cfg = store.get();
  const template: MenuItemConstructorOptions[] = [
    ...pomodoroItems(),
    { type: 'separator' },
    ...commonTailItems(cfg),
  ];
  return Menu.buildFromTemplate(template);
}

function refreshMenus(): void {
  if (tray && !tray.isDestroyed()) tray.setContextMenu(buildTrayMenu());
}

function createTray(): void {
  const iconPath = path.join(app.getAppPath(), 'assets', 'icons', 'tray.png');
  const icon = nativeImage.createFromPath(iconPath);
  if (icon.isEmpty()) console.error('[tray] 托盘图标加载失败：', iconPath);
  tray = new Tray(icon);
  tray.setToolTip('Q版刻晴');
  refreshMenus();
  // 左键单击托盘 = 打开设置
  tray.on('click', () => openSettings());
}

// ---------------------------------------------------------------- 窗口

function createPetWindow(): BrowserWindow {
  // 透明置顶无边框单窗，覆盖主显示器整个工作区；透明区穿透，只有桌宠/气泡/输入框区域接收事件
  const wa = screen.getPrimaryDisplay().workArea;
  const win = new BrowserWindow({
    x: wa.x,
    y: wa.y,
    width: wa.width,
    height: wa.height,
    show: false,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    hasShadow: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    title: 'Q版刻晴',
    webPreferences: {
      preload: preloadPath(),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
      spellcheck: false,
    },
  });
  win.setAlwaysOnTop(true, 'screen-saver');
  win.setIgnoreMouseEvents(true, { forward: true });

  win.once('ready-to-show', () => {
    if (win.isDestroyed()) return;
    win.showInactive();
    win.setIgnoreMouseEvents(true, { forward: true });
  });
  win.on('closed', () => {
    if (petWindow === win) petWindow = null;
  });
  void win.loadFile(pagePath('pet'));
  return win;
}

function openSettings(): void {
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    if (settingsWindow.isMinimized()) settingsWindow.restore();
    settingsWindow.show();
    settingsWindow.focus();
    return;
  }
  const win = new BrowserWindow({
    width: 600,
    height: 740,
    resizable: false,
    maximizable: false,
    fullscreenable: false,
    autoHideMenuBar: true,
    show: false,
    backgroundColor: '#f7f5fb',
    title: '设置 — Q版刻晴',
    webPreferences: {
      preload: preloadPath(),
      contextIsolation: true,
      nodeIntegration: false,
      spellcheck: false,
    },
  });
  settingsWindow = win;
  win.setMenuBarVisibility(false);
  win.once('ready-to-show', () => {
    if (!win.isDestroyed()) win.show();
  });
  win.on('closed', () => {
    if (settingsWindow === win) settingsWindow = null;
  });
  void win.loadFile(pagePath('settings'));
}

// ---------------------------------------------------------------- 热键与光标推送

function registerHotkey(): void {
  try {
    hotkeyRegistered = globalShortcut.register(HOTKEY, () => {
      if (petWindow && !petWindow.isDestroyed()) petWindow.webContents.send(IPC.InputToggle);
    });
  } catch (err) {
    console.error('[hotkey] 注册全局热键异常：', err);
    hotkeyRegistered = false;
  }
  if (!hotkeyRegistered) {
    console.warn(`[hotkey] 全局热键 ${HOTKEY} 注册失败（可能被其他程序占用），只能双击桌宠唤出输入框`);
  }
}

function startCursorPush(): void {
  if (cursorTimer) clearInterval(cursorTimer);
  cursorTimer = setInterval(() => {
    if (!petWindow || petWindow.isDestroyed() || !petWindow.isVisible()) return;
    const p = screen.getCursorScreenPoint();
    const b = petWindow.getBounds();
    petWindow.webContents.send(IPC.CursorMove, { x: p.x - b.x, y: p.y - b.y });
  }, PET_BEHAVIOR.cursorPushMs);
}

// ---------------------------------------------------------------- IPC

function sendToPet(channel: string, payload: unknown): void {
  if (petWindow && !petWindow.isDestroyed()) petWindow.webContents.send(channel, payload);
}

function registerIpc(): void {
  ipcMain.handle(IPC.PackLoad, () => loadPack(store.get().packId));

  ipcMain.on(IPC.SetInteractive, (event, active: unknown) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (!win || win.isDestroyed()) return;
    win.setIgnoreMouseEvents(active !== true, { forward: true });
  });

  ipcMain.on(IPC.PetContextMenu, (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (!win || win.isDestroyed()) return;
    buildPetMenu().popup({ window: win });
  });

  ipcMain.on(IPC.PetFocus, () => {
    if (petWindow && !petWindow.isDestroyed()) petWindow.focus();
  });
  ipcMain.on(IPC.PetBlur, () => {
    if (petWindow && !petWindow.isDestroyed()) petWindow.blur();
  });

  ipcMain.handle(IPC.ConfigGet, () => toPublicConfig(store.get()));
  ipcMain.handle(IPC.ConfigUpdate, (_event, patch: unknown) => applyConfig(patch));

  ipcMain.handle(IPC.ApiKeySet, (_event, key: unknown): ApiKeySetResult => {
    const current = toPublicConfig(store.get());
    if (typeof key !== 'string' || key.trim().length === 0) {
      return { ok: false, reason: 'invalid', config: current };
    }
    const enc = encryptKey(key);
    if (!enc) return { ok: false, reason: 'unavailable', config: current };
    const cfg = store.update({ apiKeyEnc: enc });
    return { ok: true, config: broadcastConfig(cfg) };
  });

  ipcMain.handle(IPC.ChatSend, (_event, text: unknown): ChatSendResult => {
    return chat.send(typeof text === 'string' ? text : '');
  });
  ipcMain.on(IPC.ChatAbort, () => chat.abort());

  ipcMain.handle(IPC.PomodoroGet, () => pomodoro.getState());

  ipcMain.on(IPC.OpenSettings, () => openSettings());
}

// ---------------------------------------------------------------- 系统通知

function showNotification(title: string, body: string): void {
  if (!Notification.isSupported()) return;
  try {
    // 默认提示音（silent: false），v1 不做自选音效
    new Notification({ title, body, silent: false }).show();
  } catch (err) {
    console.error('[notify] 系统通知发送失败：', err);
  }
}

// ---------------------------------------------------------------- 启动

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => openSettings());

  app.whenReady().then(() => {
    app.setAppUserModelId(APP_NAME);
    const userData = app.getPath('userData');
    store = new ConfigStore(path.join(userData, 'config.json'));
    pomodoro = new PomodoroService({
      getConfig: () => store.get(),
      statsFile: path.join(userData, 'stats.json'),
      onState: (state) => {
        sendToPet(IPC.PomodoroState, state);
        refreshMenus();
      },
      onBubble: (text) => sendToPet(IPC.PomodoroBubble, text),
      onAction: (pose) => sendToPet(IPC.PomodoroAction, pose),
      onNotify: (title, body) => showNotification(title, body),
      isQuiet: () => store.get().quietMode,
    });
    chat = new ChatService({
      getConfig: () => store.get(),
      getApiKey: () => decryptKey(store.get().apiKeyEnc),
      memoryFile: path.join(userData, 'memory.md'),
      getPomodoroStatus: () => describePomodoroStatus(pomodoro.getState(), Date.now()),
      emit: {
        delta: (text) => sendToPet(IPC.ChatDelta, text),
        action: (action) => sendToPet(IPC.ChatAction, action),
        finish: (payload) => sendToPet(IPC.ChatFinish, payload),
        error: (payload) => sendToPet(IPC.ChatError, payload),
      },
    });
    registerIpc();
    registerHotkey();
    petWindow = createPetWindow();
    createTray();
    startCursorPush();
    pomodoro.startClock();
    powerMonitor.on('resume', () => pomodoro.checkNow());
  });

  // 托盘常驻：关掉设置窗口不退出，只有托盘「退出」才真正退出
  app.on('window-all-closed', () => {
    /* 由托盘控制退出 */
  });

  app.on('will-quit', () => {
    globalShortcut.unregisterAll();
    hotkeyRegistered = false;
  });

  app.on('before-quit', () => {
    chat?.abort();
    pomodoro?.stopClock();
    if (cursorTimer) {
      clearInterval(cursorTimer);
      cursorTimer = null;
    }
    if (tray && !tray.isDestroyed()) {
      tray.destroy();
      tray = null;
    }
  });
}

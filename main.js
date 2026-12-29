const { app, BrowserWindow, ipcMain, screen, Tray, Menu, nativeImage, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const { autoUpdater } = require('electron-updater');
const defaults = require('./config.default');

let petWindow, chatWindow, tray, draggingWindow = false, saveStateTimer = null;
const singleInstanceLock = app.requestSingleInstanceLock();
if (!singleInstanceLock) {
  app.quit();
}
let state = { character: 'bear', alwaysOnTop: true, locked: false, visible: true, x: null, y: null };
let chatHistory = [];
let lastActivity = Date.now();
const dataDir = () => app.getPath('userData');
const configPath = () => path.join(dataDir(), 'config.json');
const historyPath = () => path.join(dataDir(), 'chat_history.json');
function writeJson(file, value) { fs.mkdirSync(dataDir(), { recursive: true }); fs.writeFileSync(file, JSON.stringify(value, null, 2), 'utf8'); }
function loadData() {
  try { state = { ...state, ...JSON.parse(fs.readFileSync(configPath(), 'utf8')) }; } catch {}
  delete state.activated;
  try { chatHistory = JSON.parse(fs.readFileSync(historyPath(), 'utf8')); if (!Array.isArray(chatHistory)) chatHistory = []; } catch {}
}
function saveState() { if (saveStateTimer) clearTimeout(saveStateTimer); saveStateTimer = setTimeout(() => { if (petWindow && !petWindow.isDestroyed()) { const b = petWindow.getBounds(); state.x = b.x; state.y = b.y; } writeJson(configPath(), state); saveStateTimer = null; }, 120); }
function characterDirs() {
  const root = path.join(__dirname, 'assets');
  return fs.existsSync(root) ? fs.readdirSync(root, { withFileTypes: true }).filter(x => x.isDirectory() && fs.existsSync(path.join(root, x.name, 'rig.json'))).map(x => x.name) : [];
}
function createPet() {
  const display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea;
  const safeX = state.x == null ? undefined : Math.max(display.x, Math.min(state.x, display.x + display.width - 260));
  const safeY = state.y == null ? undefined : Math.max(display.y, Math.min(state.y, display.y + display.height - 260));
  const bounds = safeX == null || safeY == null ? { x: undefined, y: undefined } : { x: safeX, y: safeY };
  petWindow = new BrowserWindow({ ...bounds, width: 260, height: 260, useContentSize: true, frame: false, transparent: true, resizable: false, alwaysOnTop: !!state.alwaysOnTop, skipTaskbar: true, hasShadow: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, backgroundThrottling: false } });
  petWindow.setAlwaysOnTop(!!state.alwaysOnTop, 'screen-saver');
  petWindow.loadFile(path.join(__dirname, 'renderer/index.html'));
  petWindow.webContents.on('did-finish-load', () => petWindow.webContents.send('pet:init', { character: state.character, characters: characterDirs(), locked: state.locked }));
  petWindow.on('move', () => { if (!draggingWindow) saveState(); });
  petWindow.on('closed', () => { petWindow = null; });
  petWindow.on('blur', () => {});
  petWindow.show(); state.visible = true;
  setInterval(() => {
    if (!petWindow || petWindow.isDestroyed() || !petWindow.isVisible()) return;
    const cursor = screen.getCursorScreenPoint(); const b = petWindow.getBounds();
    const nx = Math.max(-1, Math.min(1, (cursor.x - (b.x + b.width / 2)) / 180));
    const ny = Math.max(-1, Math.min(1, (cursor.y - (b.y + b.height / 2)) / 180));
    petWindow.webContents.send('pet:gaze', { nx, ny });
  }, 50);
  setInterval(() => { if (Date.now() - lastActivity > 5 * 60 * 1000) petWindow?.webContents.send('pet:sleep'); }, 15000);
}
function openChat() {
  if (chatWindow && !chatWindow.isDestroyed()) { chatWindow.show(); chatWindow.focus(); return; }
  chatWindow = new BrowserWindow({ width: 380, height: 560, minWidth: 330, minHeight: 430, title: '和小白熊聊天', backgroundColor: '#fffaf8', webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false } });
  chatWindow.loadFile(path.join(__dirname, 'renderer/chat.html'));
  chatWindow.webContents.on('did-finish-load', () => chatWindow.webContents.send('chat:history', chatHistory));
  chatWindow.on('closed', () => { chatWindow = null; });
}
function popupMenu() {
  const chars = characterDirs();
  const template = [
    { label: '打开聊天', click: openChat }, { label: '开心一下', click: () => petWindow?.webContents.send('pet:action', 'happy') },
    { label: '动作', submenu: [
      { label: '挥挥手', click: () => petWindow?.webContents.send('pet:action', 'wave') },
      { label: '跳舞', click: () => petWindow?.webContents.send('pet:action', 'dance') },
      { label: '抱抱自己', click: () => petWindow?.webContents.send('pet:action', 'hug') },
      { label: '转个圈', click: () => petWindow?.webContents.send('pet:action', 'spin') },
      { label: '蹦一下', click: () => petWindow?.webContents.send('pet:action', 'jump') },
      { label: '哄它睡觉', click: () => petWindow?.webContents.send('pet:action', 'sleep') }
    ] },
    { label: '切换角色', submenu: chars.length ? chars.map(id => ({ label: ({bear:'小白熊',pig:'小猪',rabbit:'小兔'}[id] || id), type: 'radio', checked: state.character === id, click: () => { state.character = id; saveState(); petWindow?.webContents.send('pet:character', id); } })) : [{ label: '没有找到角色素材', enabled: false }] },
    { type: 'checkbox', label: '始终置顶', checked: !!state.alwaysOnTop, click: item => { state.alwaysOnTop = item.checked; petWindow?.setAlwaysOnTop(item.checked, 'screen-saver'); saveState(); } },
    { type: 'checkbox', label: '锁定位置', checked: !!state.locked, click: item => { state.locked = item.checked; saveState(); petWindow?.webContents.send('pet:locked', state.locked); } },
    { label: state.visible ? '隐藏桌宠' : '显示桌宠', click: () => { if (state.visible) { petWindow?.webContents.send('pet:hidden'); petWindow?.hide(); } else { petWindow?.show(); petWindow?.webContents.send('pet:resume'); } state.visible = !state.visible; saveState(); } },
    { label: '检查更新', click: checkUpdates }, { type: 'separator' }, { label: '退出程序', click: () => app.quit() }
  ];
  return Menu.buildFromTemplate(template);
}
function makeTray() {
  const icon = nativeImage.createFromDataURL('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aJyoAAAAASUVORK5CYII=');
  tray = new Tray(icon); tray.setToolTip('桌面小伙伴'); tray.setContextMenu(popupMenu()); tray.on('double-click', () => { if (!petWindow) return; petWindow.show(); state.visible = true; });
}
function checkUpdates() {
  // The packaged app's package.json may omit electron-builder's build metadata.
  // Treat that as an unavailable update source instead of crashing the main process.
  const publish = require('./package.json').build?.publish;
  const pub = Array.isArray(publish) ? publish[0] : null;
  if (!pub) {
    petWindow?.webContents.send('pet:notice', '当前版本未配置更新源');
    return;
  }
  if (!pub.owner || pub.owner.startsWith('<') || !pub.repo || pub.repo.startsWith('<')) { if (petWindow) petWindow.webContents.send('pet:notice', '请先在 package.json 填写 GitHub owner 和 repo'); return; }
  autoUpdater.checkForUpdates().catch(err => petWindow?.webContents.send('pet:notice', `检查更新失败：${err.message}`));
}
app.on('second-instance', () => {
  if (petWindow && !petWindow.isDestroyed()) {
    petWindow.show();
    petWindow.focus();
  }
});
app.whenReady().then(() => {
  if (!singleInstanceLock) return;
  loadData();
  autoUpdater.autoDownload = true; autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on('update-downloaded', () => { autoUpdater.quitAndInstall(false, true); });
  autoUpdater.on('error', err => petWindow?.webContents.send('pet:notice', `更新失败：${err.message}`));
  createPet(); makeTray();
  setTimeout(checkUpdates, 5000);
  app.on('activate', () => petWindow?.show());
});
app.on('before-quit', saveState);

ipcMain.handle('app:api-config', () => defaults.BUILTIN_API_CONFIG);
ipcMain.handle('app:persona', () => defaults.PERSONAS[state.character] || defaults.PERSONAS.bear);
ipcMain.handle('app:history', () => chatHistory);
ipcMain.handle('app:clear-history', () => { chatHistory = []; writeJson(historyPath(), chatHistory); return true; });
ipcMain.handle('app:chat', async (_e, messages) => {
  lastActivity = Date.now();
  const cfg = defaults.BUILTIN_API_CONFIG;
  if (!cfg.apiKey || cfg.apiKey.startsWith('<')) throw new Error('请先在 config.default.js 配置 API Key');
  const response = await fetch(`${cfg.baseUrl.replace(/\/$/, '')}/chat/completions`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${cfg.apiKey}` }, body: JSON.stringify({ model: cfg.model, messages, stream: true }) });
  if (!response.ok) throw new Error(`API 请求失败 (${response.status})：${(await response.text()).slice(0, 300)}`);
  let answer = '';
  if (response.body?.getReader) {
    const reader = response.body.getReader(); const decoder = new TextDecoder(); let buffer = '';
    while (true) {
      const { value, done } = await reader.read(); if (done) break;
      buffer += decoder.decode(value, { stream: true }); const lines = buffer.split(/\r?\n/); buffer = lines.pop() || '';
      for (const line of lines) {
        if (!line.startsWith('data:')) continue; const payload = line.slice(5).trim(); if (payload === '[DONE]') continue;
        try { const delta = JSON.parse(payload).choices?.[0]?.delta?.content || ''; if (delta) { answer += delta; chatWindow?.webContents.send('chat:delta', delta); } } catch {}
      }
    }
  }
  if (!answer) { const data = await response.json().catch(() => ({})); answer = data.choices?.[0]?.message?.content || '我刚才走神啦，再说一次好吗？'; chatWindow?.webContents.send('chat:delta', answer); }
  chatHistory = [...chatHistory, ...messages.slice(-1), { role: 'assistant', content: answer }].slice(-100); writeJson(historyPath(), chatHistory);
  petWindow?.webContents.send('pet:action', 'happy'); return answer;});
ipcMain.on('pet:context-menu', () => { if (petWindow) popupMenu().popup({ window: petWindow }); });
ipcMain.on('pet:open-chat', openChat);
ipcMain.on('pet:activity', () => { lastActivity = Date.now(); });
ipcMain.on('pet:mouse-through', (_e, ignore) => { if (petWindow && !petWindow.isDestroyed()) petWindow.setIgnoreMouseEvents(!!ignore, { forward: true }); });
ipcMain.on('pet:dragging', (_e, dragging) => { draggingWindow = !!dragging; if (!draggingWindow) saveState(); if (petWindow) petWindow.webContents.send('pet:dragging', !!dragging); });
ipcMain.on('pet:move-window', (_e, dx, dy) => { if (!petWindow || state.locked) return; const b = petWindow.getBounds(); petWindow.setPosition(b.x + Math.round(dx), b.y + Math.round(dy)); });
ipcMain.on('pet:set-window-position', (_e, x, y) => { if (!petWindow || state.locked || !Number.isFinite(x) || !Number.isFinite(y)) return; petWindow.setPosition(Math.round(x), Math.round(y), false); });
ipcMain.on('pet:action', (_e, action) => { lastActivity = Date.now(); petWindow?.webContents.send('pet:action', action); });
ipcMain.on('pet:select-character', (_e, id) => { if (characterDirs().includes(id)) { state.character = id; saveState(); petWindow?.webContents.send('pet:character', id); } });


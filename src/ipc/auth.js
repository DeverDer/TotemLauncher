'use strict';
// Вход через Microsoft (закрыт, код сохранён)
// Вынесено из main.js: обработчики подключаются функцией register(C, G): C - общие помощники главного процесса, G - живые переменные (окна и т. п.).
module.exports = function register(C, G) {
  const { MS_LOCKED, auth, defaults, ipcMain, log, shell } = C;
  let loginAc = null;
  ipcMain.handle('auth:status', () => (MS_LOCKED ? { loggedIn: false, locked: true } : auth.status()));
  ipcMain.handle('auth:login', async () => {
    if (MS_LOCKED) return { ok: false, error: 'Вход через Microsoft временно закрыт' };
    const cid = defaults().msClientId;
    if (!cid) return { ok: false, error: 'Укажите Application (client) ID вашего приложения Azure' };
    if (loginAc) return { ok: false, error: 'Вход уже выполняется' };
    loginAc = new AbortController();
    try {
      return { ok: true, ...(await auth.login(cid, (c) => { G.mainWin?.webContents.send('auth:code', c); try { const vu = new URL(c.verification_uri); if (vu.protocol === 'https:' && /(^|\.)microsoft\.com$/.test(vu.hostname)) shell.openExternal(vu.href); } catch {} }, loginAc.signal)) };
    } catch (e) { log('auth: ' + e.message); return { ok: false, error: e.message === 'cancelled' ? 'Вход отменён' : e.message }; } finally { loginAc = null; }
  });
  ipcMain.on('auth:cancel', () => loginAc?.abort());
  ipcMain.handle('auth:logout', () => { auth.logout(); return auth.status(); });
};

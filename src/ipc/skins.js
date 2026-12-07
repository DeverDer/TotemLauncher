'use strict';
// Скины: список, редактор, импорт и экспорт
// Вынесено из main.js: обработчики подключаются функцией register(C, G): C - общие помощники главного процесса, G - живые переменные (окна и т. п.).
module.exports = function register(C, G) {
  const { Skins, dialog, ipcMain, path, skins, tryo } = C;
  ipcMain.handle('skins:list', () => skins.list());
  ipcMain.handle('skin:ely', async (_e, nick) => { try { return { ok: true, ...(await require('../ely').skin(nick)) }; } catch (e) { return { ok: false, error: e.message }; } });
  ipcMain.handle('skins:put', (_e, o) => tryo(() => ({ entry: skins.put(o) })));
  ipcMain.handle('skins:remove', (_e, id) => tryo(() => { skins.remove(String(id)); return {}; }));
  ipcMain.handle('skins:import', async () => {
    const r = await dialog.showOpenDialog(G.mainWin, { filters: [{ name: 'Изображения', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp'] }], properties: ['openFile'] }); if (r.canceled) return { ok: false };
    return tryo(() => ({ name: path.parse(r.filePaths[0]).name.slice(0, 40), ...Skins.readImage(r.filePaths[0]) }));
  });
  ipcMain.handle('skins:export', async (_e, name, data) => {
    try { const b = Buffer.from(String(data), 'base64'); Skins.check(b); const r = await dialog.showSaveDialog(G.mainWin, { defaultPath: String(name || 'skin').replace(/[\\/:*?"<>|]/g, '_') + '.png', filters: [{ name: 'PNG', extensions: ['png'] }] });
      if (!r.canceled) fs.writeFileSync(r.filePath, b); return { ok: true }; } catch (e) { return { ok: false, error: e.message }; }
  });
};

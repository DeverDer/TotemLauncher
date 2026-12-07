'use strict';
// Файлы сборок: добавление, удаление, архив, точки восстановления
// Вынесено из main.js: обработчики подключаются функцией register(C, G): C - общие помощники главного процесса, G - живые переменные (окна и т. п.).
module.exports = function register(C, G) {
  const { Game, VID, dialog, game, instances, ipcMain, wrap } = C;
  ipcMain.handle('files:add', async (_e, id, kind, paths, o = {}) => {
    if (!Array.isArray(paths) || !paths.length) { // диалог выбора: для ресурс-паков и шейдеров — .zip (папку выбирают отдельной кнопкой)
      const flt = kind === 'mods' ? [{ name: 'Моды (.jar)', extensions: ['jar'] }] : [{ name: 'Архивы (.zip)', extensions: ['zip'] }];
      const r = await dialog.showOpenDialog(G.mainWin, o.dirMode ? { properties: ['openDirectory', 'multiSelections'] } : { properties: ['openFile', 'multiSelections'], filters: flt }); if (r.canceled) return { ok: true }; paths = r.filePaths; }
    paths = paths.map(String);
    if (kind === 'shaderpacks' && instances.get(String(id))?.loader === 'vanilla') return { ok: false, error: 'В сборке Vanilla шейдеры не работают: нужен Iris или OptiFine.' };
    if (kind === 'mods' && instances.get(String(id))?.loader === 'vanilla') { const need = instances.neededLoader(paths); if (need) return { ok: true, needLoader: need, paths }; }
    if (!o.force) { try { const bad = instances.checkCompat(String(id), kind, paths); if (bad.length) return { ok: true, incompat: bad, paths }; } catch {} } // версия не подходит — сначала ошибка
    return wrap(() => instances.add(String(id), kind, paths));
  });
  ipcMain.handle('files:remove', (_e, id, kind, name) => wrap(() => { if (kind === 'mods') { try { instances.snapshot(String(id), 'Перед удалением ' + String(name).slice(0, 30)); } catch {} } instances.removeFile(String(id), kind, String(name)); }));
  ipcMain.handle('files:archive', (_e, id, n) => wrap(() => instances.archive(String(id), String(n))));
  ipcMain.handle('files:unarchive', (_e, id, n) => wrap(() => instances.unarchive(String(id), String(n))));
  ipcMain.handle('inst:snap', (_e, id, label) => wrap(() => instances.snapshot(String(id), String(label))));
  ipcMain.handle('inst:snaps', (_e, id) => { try { return instances.snapshots(String(id)); } catch { return []; } });
  ipcMain.handle('inst:restore', (_e, id, sid) => (game.active ? { ok: false, error: 'Идёт загрузка или игра' } : wrap(() => instances.restore(String(id), String(sid)))));
  ipcMain.handle('inst:snapdel', (_e, id, sid) => wrap(() => instances.delSnapshot(String(id), String(sid))));
  ipcMain.handle('files:toggle', (_e, id, name) => wrap(() => instances.toggle(String(id), String(name))));
  ipcMain.on('game:install', (_e, id) => { if (VID.test(String(id))) game.start(String(id), false); });
  ipcMain.on('game:cancel', () => { Game.setPaused(false); game.cancel(); });
  ipcMain.on('game:stop', () => game.stop());
};

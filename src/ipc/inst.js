'use strict';
// Сборки: список, создание, копия, удаление
// Вынесено из main.js: обработчики подключаются функцией register(C, G): C - общие помощники главного процесса, G - живые переменные (окна и т. п.).
module.exports = function register(C, G) {
  const { Game, VID, game, instances, ipcMain, shell, wrap } = C;
  ipcMain.handle('inst:list', () => instances.all());
  ipcMain.handle('inst:create', async (_e, o) => { try { o = { name: String(o?.name ?? ''), mc: String(o?.mc ?? ''), loader: String(o?.loader ?? '') }; if (!VID.test(o.mc)) throw new Error('Неверная версия Minecraft'); if (o.loader !== 'vanilla') o.loaderVersion = await Game.loaderLatest(String(o.loader), String(o.mc)); return { ok: true, inst: instances.create(o) }; } catch (e) { return { ok: false, error: e.message }; } });
  ipcMain.handle('inst:copy', (_e, id) => (game.active ? { ok: false, error: 'Идёт игра' } : wrap(() => instances.copy(String(id)))));
  ipcMain.handle('inst:remove', (_e, id) => (game.active ? { ok: false, error: 'Идёт загрузка или игра' } : wrap(() => instances.remove(String(id)))));
  ipcMain.on('inst:open', (_e, id, kind) => wrap(() => shell.openPath(instances.folder(instances.need(String(id)), kind))));
  ipcMain.handle('files:list', async (_e, id, kind) => { try { return await instances.listAsync(String(id), kind); } catch { return []; } }); // без блокировки интерфейса: в сборке может быть 300+ модов
  ipcMain.handle('inst:stats', (_e, id) => { try { return { ok: true, ...instances.stats(String(id)) }; } catch (e) { return { ok: false, error: e.message }; } });
  ipcMain.handle('inst:rename', (_e, id, name) => wrap(() => instances.rename(String(id), name)));
  ipcMain.handle('inst:fav', (_e, id, v) => wrap(() => instances.setFav(String(id), !!v)));
};

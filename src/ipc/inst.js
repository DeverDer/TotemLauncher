'use strict';
// Сборки: список, создание, копия, удаление
// Вынесено из main.js: обработчики подключаются функцией register(C, G): C - общие помощники главного процесса, G - живые переменные (окна и т. п.).
const fs = require('fs'), path = require('path');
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
  ipcMain.handle('inst:hide', (_e, id, v) => wrap(() => instances.setHidden(String(id), !!v)));
  // установленные версии Minecraft (папка versions/<id>): открыть в проводнике и удалить целиком; общие библиотеки и ресурсы других версий не трогаем
  const verDir = (id) => { id = String(id); if (!VID.test(id)) throw new Error('Неверная версия'); const root = path.resolve(game.dirs.versions), d = path.resolve(root, id); if (path.dirname(d) !== root) throw new Error('Неверная версия'); return d; };
  ipcMain.handle('ver:open', (_e, id) => wrap(() => { const d = verDir(id); if (!fs.existsSync(d)) throw new Error('Папки версии нет'); shell.openPath(d); }));
  ipcMain.handle('ver:remove', (_e, id) => (game.active ? { ok: false, error: 'Идёт загрузка или игра' } : wrap(() => { const d = verDir(id); if (!fs.existsSync(d)) throw new Error('Версия уже удалена'); fs.rmSync(d, { recursive: true, force: true }); })));
};

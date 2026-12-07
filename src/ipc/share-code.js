'use strict';
// Обмен сборкой по коду
// Вынесено из main.js: обработчики подключаются функцией register(C, G): C - общие помощники главного процесса, G - живые переменные (окна и т. п.).
module.exports = function register(C, G) {
  const { Cat, Game, VID, app, catErr, catJob, idleOnly, instInfo, instances, ipcMain, prog } = C;
  // ---- обмен сборкой по коду (src/share.js): код делает только сборка из каталога; по коду друг получает те же версии файлов ----
  const Share = require('../share');
  const shareLoader = (p) => (p.loader === 'vanilla' ? '' : !app.isPackaged && process.env.TOTEM_MR_BASE ? 'test' : Game.loaderLatest(p.loader, p.mc));
  ipcMain.handle('share:make', async (_e, id) => { try {
    const i = instInfo(id), r = await Cat.shareCollect(i), p = r.payload, n = Share.count(p);
    if (!n) return { ok: false, error: i.loader === 'vanilla' && !r.manual.length ? 'В этой сборке нет файлов из каталога.' : 'В этой сборке нет файлов из каталога. Поделиться можно только сборкой, собранной из каталога: добавьте моды, ресурс-паки или шейдеры через вкладку «Каталог».' };
    return { ok: true, code: Share.encode(p), stats: { mods: p.mods.length + p.modsOff.length, off: p.modsOff.length, resourcepacks: p.resourcepacks.length, shaders: p.shaders.length }, manual: r.manual.slice(0, 8), manualCount: r.manual.length };
  } catch (e) { return await catErr(e); } });
  ipcMain.handle('share:peek', (_e, code) => { try { const p = Share.decode(String(code ?? '')); return { ok: true, info: { name: p.name, mc: p.mc, loader: p.loader, mods: p.mods.length + p.modsOff.length, off: p.modsOff.length, resourcepacks: p.resourcepacks.length, shaders: p.shaders.length } }; } catch (e) { return { ok: false, error: e.message }; } });
  ipcMain.handle('share:import', async (_e, o) => { try { idleOnly(); const p = Share.decode(String(o?.code ?? '')); if (!VID.test(p.mc)) throw new Error('Неверная версия Minecraft'); const name = String(o?.name ?? '').replace(/[\u0000-\u001f\u202a-\u202e]/g, '').trim().slice(0, 40); const loaderVersion = await shareLoader(p);
    return { ok: true, ...(await catJob((sg) => Cat.shareInstall(p, { name, loaderVersion }, instances, prog, sg))) }; } catch (e) { return await catErr(e); } });
};

'use strict';
// ИИ-помощник «Бурмалдец»: чаты и установка предложенных сборок
// Вынесено из main.js: обработчики подключаются функцией register(C, G): C - общие помощники главного процесса, G - живые переменные (окна и т. п.).
module.exports = function register(C, G) {
  const { Cat, Game, app, catErr, catJob, dataDir, defaults, idleOnly, instances, ipcMain, log, prog } = C;
  // ---------- «Бурмалдец»: ИИ-помощник по сборкам (вкладки «Каталог» и «Сборки») ----------
  if (!app.isPackaged) Cat.setTestBase(process.env.TOTEM_MR_BASE); // тестовый «Modrinth» — только из исходников
  const ai = require('../ai').create({ dir: dataDir(), log, Cat, cfKey: () => defaults().curseforgeKey, base: app.isPackaged ? '' : undefined });
  const AID = /^c[0-9a-f]{10}$/, AMID = /^m[0-9a-f]{10}$/;
  ipcMain.handle('ai:list', () => ai.list());
  ipcMain.handle('ai:get', (_e, id) => (AID.test(String(id)) ? ai.get(String(id)) : null));
  ipcMain.handle('ai:del', (_e, id) => (AID.test(String(id)) ? ai.remove(String(id)) : { ok: false }));
  ipcMain.handle('ai:clear', () => ai.clearAll());
  ipcMain.handle('ai:send', (_e, o) => ai.send({ chat: o?.chat && AID.test(String(o.chat)) ? String(o.chat) : null, text: typeof o?.text === 'string' ? o.text : '', retry: !!o?.retry }, (t) => { try { G.mainWin?.webContents.send('ai:status', String(t).slice(0, 80)); } catch {} }));
  ipcMain.on('ai:cancel', () => ai.cancel());
  ipcMain.handle('ai:install', async (_e, o) => { // установка предложенной сборки: одно задание в окошке загрузок (пауза/отмена работают как у каталога)
    try { idleOnly(); if (!AID.test(String(o?.chat)) || !AMID.test(String(o?.msg))) throw new Error('Неверный запрос'); return { ok: true, ...(await catJob((sg) => ai.install(String(o.chat), String(o.msg), { instances, Game, prog, signal: sg, loaderLatest: !app.isPackaged && process.env.TOTEM_AI_BASE ? async () => 'test' : undefined }, Array.isArray(o.skip) ? o.skip.slice(0, 600).map(String).filter((x) => /^[\w.-]{1,64}$/.test(x)) : []))) }; }
    catch (e) { return await catErr(e); }
  });
};

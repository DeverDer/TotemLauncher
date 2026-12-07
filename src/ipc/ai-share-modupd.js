'use strict';
// «Поделиться с ИИ» и обновление модов сборки
// Вынесено из main.js: обработчики подключаются функцией register(C, G): C - общие помощники главного процесса, G - живые переменные (окна и т. п.).
module.exports = function register(C, G) {
  const { Diagnose, app, catErr, catJob, defaults, idleOnly, instInfo, instances, ipcMain, maxRamMb, prog, readSettings, vanillaGuard, writeSettings } = C;
  // «Поделиться с ИИ»: описание сборки для нейросети, разбор её ответа (блок totem-patch) и применение выбранных действий
  const AiShare = require('../aishare');
  const aiInst = (id) => { const i = instInfo(id); return { id: i.id, name: i.name, mc: i.mc, loader: i.loader, loaderVersion: i.loaderVersion || '', dir: i.dir }; };
  ipcMain.handle('aishare:report', async (_e, o) => { try { const i = aiInst(o?.id); let findings = []; try { findings = Diagnose.analyzeStatic(await instances.listAsync(i.id, 'mods'), instInfo(i.id), { ram: defaults().ram }); } catch {}
    const r = await catJob((sg) => AiShare.report(i, { request: String(o?.request || '').slice(0, 1500), launcher: app.getVersion(), ram: defaults().ram, findings }, sg)); return { ok: true, ...r }; } catch (e) { return await catErr(e); } });
  ipcMain.handle('aishare:parse', async (_e, o) => { try { const i = aiInst(o?.id), p = AiShare.parsePatch(String(o?.text || '')); if (!p.ok) return { ok: false, error: p.errors[0], errors: p.errors }; return { ok: true, items: await AiShare.plan(i, p.ops, maxRamMb()), errors: p.errors }; } catch (e) { return await catErr(e); } });
  ipcMain.handle('aishare:apply', async (_e, o) => { try { idleOnly(); const i = aiInst(o?.id), pick = (Array.isArray(o?.pick) ? o.pick : []).map((x) => x | 0).filter((x) => x >= 0 && x < 100).slice(0, AiShare.MAX_OPS);
    if (!pick.length) return { ok: false, error: 'Ничего не выбрано' }; try { instances.snapshot(i.id, 'Перед применением ответа ИИ'); } catch {} // откат одной кнопкой во вкладке «Резервные копии»
    const r = await catJob((sg) => AiShare.apply(i, pick, { cb: prog, signal: sg, setRam: (mb) => { if (mb > maxRamMb()) throw new Error('Больше доступной памяти'); writeSettings({ ...readSettings(), ram: mb }); } })); return { ok: true, ...r }; } catch (e) { return await catErr(e); } });
  // обновление модов сборки: проверка (ничего не меняет) и установка выбранного (список берётся из результата проверки в памяти)
  const ModUpd = require('../modupd');
  ipcMain.handle('modupd:check', async (_e, id) => { try { const i = instInfo(id); vanillaGuard(i, 'mod'); const r = await catJob((sg) => ModUpd.check({ id: i.id, dir: i.dir, mc: i.mc, loader: i.loader }, sg)); return { ok: true, name: i.name, ...r }; } catch (e) { return await catErr(e); } });
  ipcMain.handle('modupd:apply', async (_e, o) => { try { idleOnly(); const i = instInfo(o?.id); vanillaGuard(i, 'mod'); const ids = (Array.isArray(o?.ids) ? o.ids : []).map(String).filter((x) => /^[0-9A-Za-z]{6,12}$/.test(x)).slice(0, 400); const r = await catJob((sg) => ModUpd.apply({ id: i.id, dir: i.dir, mc: i.mc, loader: i.loader }, ids, prog, sg)); return { ok: true, ...r }; } catch (e) { return await catErr(e); } });
};

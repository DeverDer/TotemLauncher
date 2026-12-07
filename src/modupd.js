'use strict';
// Проверка обновлений модов сборки. Работает по хэшам файлов в mods/ (как «Поделиться»): любой мод, который есть на Modrinth,
// сравнивается с последней подходящей версией для Minecraft и загрузчика сборки; моды не с Modrinth просто пропускаются.
// check() ничего не меняет и запоминает найденное; apply() ставит только то, что нашла проверка (ids приходят из интерфейса, но список берётся из памяти).
// Старый файл не удаляется: уезжает в .totem-update-backup/<время>/ (хранятся последние 3 обновления), можно вернуть вручную.
const fs = require('fs'), path = require('path');
const C = () => require('./catalog');
const BACKUP = '.totem-update-backup', LOADERS = ['fabric', 'forge', 'neoforge', 'quilt'];
const LAST = new Map(); // inst.id -> { updates, pids:Set, mc, loader, dir }

const listMods = (dir) => { try { return fs.readdirSync(path.join(dir, 'mods')).filter((n) => /\.jar$/i.test(n) && !n.startsWith('.')).slice(0, 900).map((n) => path.join(dir, 'mods', n)); } catch { return []; } };

async function check(inst, signal) { // inst: { id, dir, mc, loader }
  const { jpost, MR, fileOf, projMeta, safeName } = C()._int, { sha1File } = require('./game')._t;
  if (!LOADERS.includes(inst.loader)) return { updates: [], total: 0, unknown: 0, note: 'В сборке без загрузчика нет модов' };
  const files = listMods(inst.dir), byHash = new Map();
  for (const f of files) { if (signal?.aborted) throw new Error('cancelled'); try { const h = await sha1File(f); if (!byHash.has(h)) byHash.set(h, f); } catch {} }
  const hashes = [...byHash.keys()], cur = {}, latest = {};
  for (let i = 0; i < hashes.length; i += 100) { if (signal?.aborted) throw new Error('cancelled'); const part = hashes.slice(i, i + 100);
    Object.assign(cur, await jpost(`${MR}/version_files`, { hashes: part, algorithm: 'sha1' }));
    Object.assign(latest, await jpost(`${MR}/version_files/update`, { hashes: part, algorithm: 'sha1', loaders: [inst.loader], game_versions: [inst.mc] })); }
  const updates = [], pids = new Set();
  for (const h of hashes) {
    const c = cur[h]; if (!c) continue; pids.add(String(c.project_id)); const l = latest[h]; if (!l || l.id === c.id) continue;
    const lf = fileOf(l); if (!lf || lf.hashes?.sha1 === h) continue;
    if (l.version_type === 'alpha' && c.version_type !== 'alpha') continue;                  // нестабильные сборки автору не предлагаем
    if (!(Date.parse(l.date_published) > Date.parse(c.date_published))) continue;             // «обновление» обязано быть новее
    if (!(l.game_versions || []).includes(inst.mc) || !(l.loaders || []).includes(inst.loader)) continue;
    let name; try { name = safeName(lf.filename); } catch { continue; } if (!/\.jar$/i.test(name) || !C()._int.okHost(lf.url)) continue;
    updates.push({ id: String(l.id), pid: String(l.project_id), file: path.basename(byHash.get(h)), from: c.version_number || c.name || '', to: l.version_number || l.name || '', type: l.version_type, name, url: lf.url, sha1: lf.hashes?.sha1 || '', size: lf.size | 0, deps: (l.dependencies || []).filter((d) => d.dependency_type === 'required' && d.project_id).map((d) => String(d.project_id)) });
  }
  let meta = {}; const ids = [...new Set(updates.map((u) => u.pid))]; for (let i = 0; i < ids.length; i += 80) { try { Object.assign(meta, await projMeta(ids.slice(i, i + 80))); } catch (e) { if (signal?.aborted) throw e; } }
  for (const u of updates) { u.title = meta[u.pid]?.title || u.file.replace(/\.jar$/i, ''); u.icon = meta[u.pid]?.icon || ''; }
  updates.sort((a, b) => a.title.localeCompare(b.title));
  LAST.set(inst.id, { updates, pids, mc: inst.mc, loader: inst.loader, dir: inst.dir });
  return { updates: updates.map(({ deps, url, sha1, ...pub }) => pub), total: files.length, unknown: files.length - byHash.size + hashes.filter((h) => !cur[h]).length };
}

// ids — id версий из результата check()
async function apply(inst, ids, cb = () => {}, signal) {
  const C1 = C(), { runJob, isCancel } = C1._t, st = LAST.get(inst.id); if (!st || st.dir !== inst.dir) throw new Error('Сначала проверьте обновления');
  const pick = st.updates.filter((u) => ids.includes(u.id)); if (!pick.length) return { updated: 0, warnings: [] };
  const modsDir = path.join(inst.dir, 'mods'), tasks = [], made = [], warnings = [];
  for (const u of pick) { const dest = path.join(modsDir, u.name); if (fs.existsSync(dest)) { warnings.push(`${u.title}: файл ${u.name} уже есть, пропущен`); continue; } tasks.push({ url: u.url, dest, sha1: u.sha1 || undefined, size: u.size || undefined, label: u.title, u }); }
  try { await runJob(tasks, cb, signal); for (const t of tasks) made.push(t.dest); }
  catch (e) { for (const t of tasks) { try { fs.rmSync(t.dest, { force: true }); } catch {} } throw e; } // недокачанное не оставляем: два файла одного мода роняют игру
  const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14), bdir = path.join(inst.dir, BACKUP, stamp); fs.mkdirSync(bdir, { recursive: true });
  const done = [];
  for (const t of tasks) { const old = path.join(modsDir, t.u.file); try { if (fs.existsSync(old) && old !== t.dest) fs.renameSync(old, path.join(bdir, t.u.file)); done.push(t.u); } catch (e) { warnings.push(`${t.u.title}: не удалось убрать старый файл (${e.message}); удалите ${t.u.file} вручную`); } }
  try { const dirs = fs.readdirSync(path.join(inst.dir, BACKUP)).sort(); for (const d of dirs.slice(0, Math.max(0, dirs.length - 3))) fs.rmSync(path.join(inst.dir, BACKUP, d), { recursive: true, force: true }); } catch {}
  // учёт скачанного: чтобы вкладка «Сборки» знала новое имя файла
  try { C1.record(inst.dir, done.map((u) => ({ key: 'mr:' + u.pid, folder: 'mods', file: u.name, title: u.title, icon: u.icon, mc: inst.mc, loader: inst.loader, src: 'mr' }))); } catch {}
  // новые обязательные зависимости новых версий
  const need = [...new Set(done.flatMap((u) => u.deps))].filter((p) => !st.pids.has(p));
  for (const p of need) { try { if (signal?.aborted) throw new Error('cancelled'); await C1.install({ src: 'mr', id: p, type: 'mod', mc: inst.mc, loader: inst.loader, deps: true }, inst.dir, cb, signal); st.pids.add(p); } catch (e) { if (isCancel(e, signal)) throw e; warnings.push(`Зависимость ${p}: ${e.message}`); } }
  LAST.set(inst.id, { ...st, updates: st.updates.filter((u) => !done.includes(u)) });
  return { updated: done.length, warnings, backup: path.join(BACKUP, stamp) };
}
module.exports = { check, apply, BACKUP, _last: LAST };

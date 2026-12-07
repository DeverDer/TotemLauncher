'use strict';
// Тяжёлая работа с zip-архивами (распаковка сборок, карт, нативных библиотек). Выполняется в отдельном потоке (zipw.js -> zipworker.js),
// чтобы окно лаунчера не зависало на время распаковки. Все функции синхронные и самодостаточные: так их проще проверять.
const fs = require('fs'), path = require('path');
const { badRel } = require('./pathsafe');
const MAX_FILES = 60000;

function readText(zipPath, name, maxBytes = 8 << 20) { // один файл из архива (например, modrinth.index.json)
  const AdmZip = require('adm-zip'), z = new AdmZip(zipPath), e = z.getEntry(name); if (!e) throw new Error('В архиве нет файла ' + name);
  if ((e.header?.size || 0) > maxBytes) throw new Error('Файл в архиве слишком большой'); return z.readAsText(name);
}
// overrides из .mrpack: файлы сборки поверх её папки (с проверкой путей и лимитов)
function extractOverrides(zipPath, dir, { maxFiles = 10000, maxBytes = 8e9, maxEntry = 1.5e9 } = {}) {
  const AdmZip = require('adm-zip'), z = new AdmZip(zipPath), root = path.resolve(dir); let total = 0, cnt = 0;
  for (const e of z.getEntries()) { const m = /^(client-)?overrides\/(.+)$/.exec(e.entryName); if (!m || e.isDirectory) continue; if (badRel(m[2])) continue; const t = path.join(root, m[2]); if (!path.resolve(t).startsWith(root + path.sep)) continue;
    if (++cnt > maxFiles || (e.header?.size || 0) > maxEntry) throw new Error('Сборка слишком большая'); const data = e.getData(); if ((total += data.length) > maxBytes) throw new Error('Сборка слишком большая'); fs.mkdirSync(path.dirname(t), { recursive: true }); fs.writeFileSync(t, data); }
  return cnt;
}
function extractWorld(zipPath, savesDir, hint) { // распаковка мира в saves/<имя> с защитой путей
  const AdmZip = require('adm-zip'), ents = new AdmZip(zipPath).getEntries().filter((e) => !e.entryName.includes('__MACOSX')), lv = ents.find((e) => /(^|\/)level\.dat$/.test(e.entryName) && e.entryName.split('/').length <= 3);
  if (!lv) throw new Error('В архиве нет мира (level.dat)'); if (ents.length > MAX_FILES || ents.reduce((s, e) => s + (e.header?.size || 0), 0) > 2e9) throw new Error('Архив слишком большой');
  const prefix = lv.entryName.slice(0, -'level.dat'.length), name = ((prefix ? prefix.replace(/\/$/, '').split('/').pop() : path.basename(hint, path.extname(hint))).replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').slice(0, 60)) || 'Карта';
  let dest = path.join(savesDir, name); for (let i = 2; fs.existsSync(dest); i++) dest = path.join(savesDir, `${name} (${i})`); const root = path.resolve(dest);
  let wrote = 0; try { for (const e of ents) { if (!e.entryName.startsWith(prefix) || e.isDirectory) continue; const rel = e.entryName.slice(prefix.length); if (badRel(rel)) continue; const t = path.join(dest, rel); if (!path.resolve(t).startsWith(root + path.sep)) continue; const data = e.getData(); if ((wrote += data.length) > 2e9) throw new Error('Архив слишком большой (после распаковки)'); fs.mkdirSync(path.dirname(t), { recursive: true }); fs.writeFileSync(t, data); } }
  catch (e) { fs.rmSync(dest, { recursive: true, force: true }); throw e; } // недоделанный мир не оставляем
  return dest;
}
function extractNatives(natives, ndir) { // нативные библиотеки LWJGL и т. п. в папку запуска
  const AdmZip = require('adm-zip'); fs.mkdirSync(ndir, { recursive: true });
  for (const n of natives) { const z = new AdmZip(n.jar); for (const e of z.getEntries()) if (!e.isDirectory && !n.exclude.some((x) => e.entryName.startsWith(x))) z.extractEntryTo(e, ndir, false, true); }
}
module.exports = { readText, extractOverrides, extractWorld, extractNatives };

'use strict';
// Режим «Высокая производительность» для Java лаунчера (Windows 10 1709+).
// Зачем: на ноутбуках/ПК с двумя видеокартами Windows запоминает выбор видеокарты ОТДЕЛЬНО для каждого exe. Новая Java лаунчера
// (у каждой версии Minecraft своя папка: java-runtime-delta, ...-epsilon и т. д.) запускается на слабой встроенной видеокарте, и
// на новых версиях игры её драйвер зависает: поток рендера вечно ждёт ответа (glClientWaitSync), окно «не отвечает».
// Тот же флажок ставит «Параметры → Система → Дисплей → Графика»: значение в HKCU\...\UserGpuPreferences, имя = полный путь к exe,
// данные = «GpuPreference=2;» (2 = высокая производительность). Права администратора не нужны.
const { execFile } = require('child_process'), path = require('path');
const W = path.win32;
const KEY = 'HKCU\\Software\\Microsoft\\DirectX\\UserGpuPreferences', DATA = 'GpuPreference=2;';
const JAVA = /^javaw?\.exe$/i;

// java.exe и javaw.exe из той же папки (игру запускает javaw, остальное - java); пусто, если путь не похож на Java
const targets = (javaBin) => {
  if (typeof javaBin !== 'string' || javaBin.length > 400 || /[\x00-\x1f"]/.test(javaBin) || !W.isAbsolute(javaBin) || !JAVA.test(W.basename(javaBin))) return [];
  const d = W.dirname(javaBin); return [W.join(d, 'java.exe'), W.join(d, 'javaw.exe')];
};
const regExe = (platform) => (platform === 'win32' ? W.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'reg.exe') : 'reg');
const run = (exec, platform, args) => new Promise((resolve) => {
  try { exec(regExe(platform), args, { windowsHide: true, timeout: 8000 }, (err, out) => resolve({ ok: !err, out: String(out || '') })); } catch { resolve({ ok: false, out: '' }); }
});

// включить (enable=true) или снять режим для java.exe/javaw.exe рядом с javaBin; true, если хотя бы одна запись изменена
async function apply(javaBin, enable, o = {}) {
  const platform = o.platform || process.platform, exec = o.exec || execFile;
  if (platform !== 'win32') return false;
  const t = targets(javaBin); if (!t.length) return false;
  const rs = await Promise.all(t.map((exe) => run(exec, platform, enable ? ['add', KEY, '/v', exe, '/t', 'REG_SZ', '/d', DATA, '/f'] : ['delete', KEY, '/v', exe, '/f'])));
  return rs.some((r) => r.ok);
}

// убрать наши записи (при выключении настройки): все java/javaw под указанными папками, у которых стоит наш флажок
async function clear(prefixes, o = {}) {
  const platform = o.platform || process.platform, exec = o.exec || execFile;
  if (platform !== 'win32') return 0;
  const pre = (prefixes || []).filter((x) => typeof x === 'string' && W.isAbsolute(x)).map((x) => W.resolve(x).toLowerCase().replace(/[\\/]+$/, '') + '\\');
  if (!pre.length) return 0;
  const q = await run(exec, platform, ['query', KEY]); if (!q.ok) return 0;
  let n = 0;
  for (const line of q.out.split(/\r?\n/)) {
    const m = /^\s+(.+?)\s{2,}REG_SZ\s+GpuPreference=2;\s*$/i.exec(line); if (!m) continue;
    const name = m[1]; if (!JAVA.test(W.basename(name)) || !pre.some((p) => name.toLowerCase().startsWith(p))) continue;
    if ((await run(exec, platform, ['delete', KEY, '/v', name, '/f'])).ok) n++;
  }
  return n;
}
module.exports = { apply, clear, targets, KEY, DATA };

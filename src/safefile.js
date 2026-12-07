'use strict';
// Безопасная запись файлов игры и лаунчера: сначала во временный файл рядом, потом переименование (при сбое питания/краше остаётся целый старый файл);
// перед первым изменением чужого файла за запуск лаунчера (options.txt) делается копия .totem-bak, чтобы настройки игрока нельзя было потерять.
const fs = require('fs'), path = require('path');
const BACKED = new Set();
function writeAtomic(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + '.' + process.pid + '.tmp';
  try { fs.writeFileSync(tmp, data); fs.renameSync(tmp, file); }
  catch (e) { try { fs.rmSync(tmp, { force: true }); } catch {} throw e; }
}
function backupOnce(file) { // одна копия на файл за запуск лаунчера; уже существующая .totem-bak старше суток обновляется
  try { if (BACKED.has(file) || !fs.existsSync(file)) return false; BACKED.add(file); const b = file + '.totem-bak';
    if (fs.existsSync(b) && Date.now() - fs.statSync(b).mtimeMs < 864e5) return false; fs.copyFileSync(file, b); return true; } catch { return false; }
}
// пишет только если содержимое изменилось; возвращает true, если файл переписан
function writeIfChanged(file, text, { backup = false } = {}) {
  let cur = null; try { cur = fs.readFileSync(file, 'utf8'); } catch {}
  if (cur === text) return false; if (backup && cur !== null) backupOnce(file); writeAtomic(file, text); return true;
}
// уборка временных файлов лаунчера в папке (старше maxAgeMs): *.tmp, *.part и лишние TotemSkin-N.zip
function sweep(dir, { maxAgeMs = 864e5, rx = /\.(tmp|part)$/ } = {}) {
  let n = 0; try { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { if (!e.isFile() || !rx.test(e.name)) continue; const f = path.join(dir, e.name); try { if (Date.now() - fs.statSync(f).mtimeMs > maxAgeMs) { fs.rmSync(f, { force: true }); n++; } } catch {} } } catch {} return n;
}
module.exports = { writeAtomic, backupOnce, writeIfChanged, sweep, _backed: BACKED };

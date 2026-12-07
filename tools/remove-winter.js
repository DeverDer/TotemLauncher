#!/usr/bin/env node
'use strict';
// Убирает новогоднее оформление Totem Launcher целиком: `node tools/remove-winter.js` (после праздников, по просьбе пользователя
// «убери новогодние декорации»). Что делает:
//   1. Удаляет папку src/ui/winter (скрипт, стили, картинки украшений и новогодний фон).
//   2. Вычищает из src/ui/*.html, bg.js, app.js, src/main.js все строки с пометкой WINTER и блок WINTER:begin ... WINTER:end.
//   3. Ставит вместо миграции одноразовое возвращение прежних настроек: фон и цвет темы, которые были до зимы, если пользователь
//      сам их не менял (winterPrev в settings.json), и удаляет ключи winterDecor/winterSnow/winterSeason.
//   4. Удаляет из окна «Что нового» упоминание зимы вручную НЕ нужно: окно переписывается при каждом обновлении (см. whatsnew.js).
// Скрипт можно запускать повторно: если зимы уже нет, ничего не делает. Принимает путь к корню проекта (по умолчанию - корень этого репозитория).
const fs = require('fs'), path = require('path');

function removeWinter(root) {
  const ui = path.join(root, 'src', 'ui'), rep = { removed: [], edited: [] };
  const dir = path.join(ui, 'winter'); if (fs.existsSync(dir)) { fs.rmSync(dir, { recursive: true, force: true }); rep.removed.push('src/ui/winter'); }
  const appParts = fs.existsSync(ui) ? fs.readdirSync(ui).filter((f) => /^app(-[a-z]+)?\.js$/.test(f)) : [];
  const files = ['main.html', 'loading.html', 'setup.html', 'bg.js', ...appParts].map((f) => path.join(ui, f)).concat(path.join(root, 'src', 'main.js')).concat(fs.existsSync(path.join(root, 'src', 'ipc')) ? fs.readdirSync(path.join(root, 'src', 'ipc')).filter((f) => f.endsWith('.js')).map((f) => path.join(root, 'src', 'ipc', f)) : []);
  const RESTORE = `// Одноразово после удаления новогоднего оформления: возвращаем фон и цвет темы, которые были до него (если пользователь их не менял)
function winterRestore() {
  const s = readSettings(); if (!('winterSeason' in s) && !('winterPrev' in s)) return;
  const { winterPrev, winterSeason, winterDecor, winterSnow, ...rest } = s, prev = winterPrev || { bgHome: 'portal', themeHue: 272, themeSat: 1 };
  if (rest.bgHome === 'winter') rest.bgHome = prev.bgHome; if (rest.themeHue === 355) { rest.themeHue = prev.themeHue; rest.themeSat = prev.themeSat; }
  writeSettings(rest);
}`;
  for (const f of files) {
    if (!fs.existsSync(f)) continue; let t = fs.readFileSync(f, 'utf8'), o = t;
    if (f.endsWith('main.js')) {
      t = t.replace(/\/\/ WINTER:begin[\s\S]*?\/\/ WINTER:end\n/, RESTORE + '\n').replace('winterMigrate(); /* WINTER */', 'winterRestore();');
    }
    t = t.split('\n').filter((l) => !/WINTER/.test(l)).join('\n'); // строки-метки (кроме тех, что уже заменены выше)
    if (t !== o) { fs.writeFileSync(f, t); rep.edited.push(path.relative(root, f)); }
  }
  return rep;
}
module.exports = { removeWinter };
if (require.main === module) { const r = removeWinter(process.argv[2] ? path.resolve(process.argv[2]) : path.join(__dirname, '..')); console.log('Готово.', JSON.stringify(r)); console.log('Дальше: поправьте окно «Что нового» (whatsnew.js) на текущий релиз, поднимите версию и запустите npm test.'); }

'use strict';
// Новогоднее оформление: все точки подключения помечены, а tools/remove-winter.js убирает их без следов (проверяем на копии проекта).
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
const root = path.join(__dirname, '..'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wint-'));
const APP = fs.readdirSync(path.join(root, 'src/ui')).filter((f) => /^app(-[a-z]+)?\.js$/.test(f)).map((f) => 'src/ui/' + f), FILES = ['src/ui/main.html', 'src/ui/loading.html', 'src/ui/setup.html', 'src/ui/bg.js', ...APP, 'src/main.js', ...fs.readdirSync(path.join(root, 'src/ipc')).filter((f) => f.endsWith('.js')).map((f) => 'src/ipc/' + f)];
for (const f of FILES) { fs.mkdirSync(path.dirname(path.join(tmp, f)), { recursive: true }); fs.copyFileSync(path.join(root, f), path.join(tmp, f)); }
fs.cpSync(path.join(root, 'src/ui/winter'), path.join(tmp, 'src/ui/winter'), { recursive: true });
for (const n of ['bg.png']) void n;
for (const f of ['winter.js', 'winter.css', 'winter.jpg']) assert(fs.existsSync(path.join(root, 'src/ui/winter', f)), 'нет ' + f);
for (const n of ['sock-r', 'sock-g', 'sock-b', 'cane', 'bauble-r', 'bauble-b', 'bauble-y', 'holly', 'wreath', 'gift-r', 'gift-b', 'star']) assert(fs.existsSync(path.join(root, 'src/ui/winter/art', n + '.png')), 'нет картинки ' + n);
const html = fs.readFileSync(path.join(root, 'src/ui/main.html'), 'utf8'); assert(/winter\/winter\.css/.test(html) && /winter\/winter\.js/.test(html) && /data-k=winterDecor/.test(html) && /data-k=winterSnow/.test(html));
const mainJs = fs.readFileSync(path.join(root, 'src/main.js'), 'utf8'); assert(/WINTER:begin/.test(mainJs) && /WINTER:end/.test(mainJs));
const { removeWinter } = require('../tools/remove-winter');
const rep = removeWinter(tmp); assert(rep.removed.includes('src/ui/winter') && rep.edited.length >= 5, JSON.stringify(rep));
assert(!fs.existsSync(path.join(tmp, 'src/ui/winter')));
for (const f of FILES) {
  const t = fs.readFileSync(path.join(tmp, f), 'utf8'); assert(!/winter/i.test(t.replace(/winterRestore|winterPrev|winterSeason|winterDecor|winterSnow|bgHome === 'winter'/g, '')), f + ': остались следы зимы');
  if (f.endsWith('.js')) cp.execFileSync(process.execPath, ['--check', path.join(tmp, f)]);
}
const m2 = fs.readFileSync(path.join(tmp, 'src/main.js'), 'utf8'); assert(/function winterRestore\(\)/.test(m2) && /winterRestore\(\);/.test(m2) && !/winterMigrate/.test(m2) && !/WINTER_DEFAULTS/.test(m2), 'миграция заменена на возврат настроек');
assert.deepEqual(removeWinter(tmp), { removed: [], edited: [] }, 'повторный запуск ничего не меняет');
// миграция в исходнике: один раз за сезон, прежние значения сохраняются
assert(/const WINTER_DEFAULTS = \{ bgHome: 'winter', themeHue: 355/.test(mainJs) && /winterPrev: prev/.test(mainJs));
console.log('winter-ok');

'use strict';
// Окно «Что нового»: версия совпадает с package.json, в тексте нет длинных тире, у каждого пункта есть иконка, лишних (старых) иконок в файле нет.
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const ui = path.join(__dirname, '..', 'src', 'ui'), pkg = require('../package.json');
const win = {}; vm.runInNewContext(fs.readFileSync(path.join(ui, 'whatsnew-icons.js'), 'utf8'), { window: win });
const src = fs.readFileSync(path.join(ui, 'whatsnew.js'), 'utf8'); const wn = {}; vm.runInNewContext(src.slice(0, src.indexOf('(() => {')), { window: wn });
const WN = wn.WN, PAL = win.WN_PAL, ICONS = win.WN_ICONS;
assert.strictEqual(WN.version, pkg.version, `WN.version (${WN.version}) должен совпадать с package.json (${pkg.version}): обновите окно «Что нового» при каждом релизе`);
assert(WN.title && WN.items.length >= 3 && WN.items.length <= 10, 'от 3 до 10 пунктов');
const texts = [WN.title, ...WN.items.flatMap((i) => [i.t, i.d])];
for (const s of texts) { assert(typeof s === 'string' && s.length > 2, 'пустой текст'); assert(!/[—–]/.test(s), 'длинное тире в тексте: ' + s); }
const used = new Set(WN.items.map((i) => i.icon)); assert.strictEqual(used.size, WN.items.length, 'у каждого пункта своя иконка');
for (const k of used) assert(ICONS[k], 'нет иконки ' + k);
for (const k of Object.keys(ICONS)) assert(used.has(k), `иконка «${k}» осталась от прошлого обновления: удалите её из whatsnew-icons.js`);
for (const [k, g] of Object.entries(ICONS)) { assert(g.length === 18 && g.every((r) => r.length === 18), k + ': картинка должна быть 18x18'); for (const r of g) for (const c of r) assert(c === '.' || PAL[c], k + ': неизвестный цвет ' + c); }
// иконки окна не используются в других местах интерфейса
for (const f of fs.readdirSync(ui).filter((x) => x.endsWith('.js') && !/^whatsnew/.test(x))) assert(!/WN_ICONS|WN_PAL/.test(fs.readFileSync(path.join(ui, f), 'utf8')), f + ' не должен использовать иконки окна «Что нового»');
// заметка для ИИ на месте
assert(/ДЛЯ ИИ/.test(src) && /ДЛЯ ИИ/.test(fs.readFileSync(path.join(ui, 'whatsnew-icons.js'), 'utf8')));
console.log('whatsnew-ok');

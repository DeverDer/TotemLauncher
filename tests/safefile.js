'use strict';
// Безопасная запись: атомарно, копия options.txt перед изменением, без лишних перезаписей и пересборки скин-пака
const assert = require('assert'), fs = require('fs'), path = require('path'), os = require('os');
const S = require('../src/safefile'), SP = require('../src/skinpack'), OS = require('../src/optsync');
const D = fs.mkdtempSync(path.join(os.tmpdir(), 'safef-')), f = path.join(D, 'options.txt');
fs.writeFileSync(f, 'fov:70\n');
assert.strictEqual(S.writeIfChanged(f, 'fov:70\n', { backup: true }), false, 'то же содержимое не пишем'); assert(!fs.existsSync(f + '.totem-bak'));
assert.strictEqual(S.writeIfChanged(f, 'fov:90\n', { backup: true }), true); assert.strictEqual(fs.readFileSync(f + '.totem-bak', 'utf8'), 'fov:70\n', 'копия старых настроек');
S.writeIfChanged(f, 'fov:100\n', { backup: true }); assert.strictEqual(fs.readFileSync(f + '.totem-bak', 'utf8'), 'fov:70\n', 'копия делается один раз за запуск');
assert.deepEqual(fs.readdirSync(D).filter((x) => /\.tmp$/.test(x)), [], 'временных файлов не остаётся');
// старые временные файлы убираются, свежие и чужие нет
fs.writeFileSync(path.join(D, 'a.tmp'), 'x'); fs.writeFileSync(path.join(D, 'b.part'), 'x'); fs.writeFileSync(path.join(D, 'keep.txt'), 'x'); const old = new Date(Date.now() - 3 * 864e5); fs.utimesSync(path.join(D, 'a.tmp'), old, old);
assert.strictEqual(S.sweep(D), 1); assert(!fs.existsSync(path.join(D, 'a.tmp')) && fs.existsSync(path.join(D, 'b.part')) && fs.existsSync(path.join(D, 'keep.txt')));
// скин-пак собирается один раз, пока скин не меняется
const G = path.join(D, 'game'), A = path.join(D, 'act'); fs.mkdirSync(A); fs.writeFileSync(path.join(A, 'wide.png'), Buffer.from('w1')); fs.writeFileSync(path.join(A, 'slim.png'), Buffer.from('s1'));
SP.applySkin(G, '1.20.1', A, true); const z = path.join(G, 'resourcepacks', 'TotemSkin.zip'), t1 = fs.statSync(z).mtimeMs, o1 = fs.readFileSync(path.join(G, 'options.txt'), 'utf8');
const past = new Date(Date.now() - 5000); fs.utimesSync(z, past, past); SP.applySkin(G, '1.20.1', A, true); assert(Math.abs(fs.statSync(z).mtimeMs - past.getTime()) < 1500, 'пак не пересобирается'); assert.strictEqual(fs.readFileSync(path.join(G, 'options.txt'), 'utf8'), o1);
fs.writeFileSync(path.join(A, 'wide.png'), Buffer.from('w2')); SP.applySkin(G, '1.20.1', A, true); assert(fs.statSync(z).mtimeMs > past.getTime() + 2000, 'смена скина - пак собран заново'); void t1;
// общие настройки: повторная запись без изменений не трогает файл
const dd = path.join(D, 'data'); fs.mkdirSync(path.join(G, 'x'), { recursive: true }); fs.writeFileSync(path.join(G, 'options.txt'), 'fov:80\nversion:3955\n'); OS.push(G, '1.21', dd); const sf = fs.readdirSync(dd)[0], m1 = fs.statSync(path.join(dd, sf)).mtimeMs; const p2 = new Date(Date.now() - 4000); fs.utimesSync(path.join(dd, sf), p2, p2); OS.push(G, '1.21', dd); assert(Math.abs(fs.statSync(path.join(dd, sf)).mtimeMs - p2.getTime()) < 1500, 'без изменений общий файл не переписывается'); void m1;
console.log('safefile-ok');

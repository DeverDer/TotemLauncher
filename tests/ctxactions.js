'use strict';
// Действия контекстного меню списка сборок/версий: скрытие сборки, папка сборки, удаление и открытие установленной версии (IPC без Electron).
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path');
const Instances = require('../src/instances.js'), register = require('../src/ipc/inst.js');
const R = fs.mkdtempSync(path.join(os.tmpdir(), 'ctx-'));
const I = new Instances(path.join(R, 'inst'), path.join(R, 'i.json'));
const a = I.create({ name: 'A', mc: '1.20.1', loader: 'vanilla' }), b = I.create({ name: 'B', mc: '1.21.4', loader: 'vanilla' });
// скрыть / вернуть: флаг сохраняется в файле, остальные поля и другие сборки не меняются
I.setHidden(a.id, true); let all = I.all(); assert.strictEqual(all.find((x) => x.id === a.id).hidden, true); assert(!all.find((x) => x.id === b.id).hidden);
assert.strictEqual(all.find((x) => x.id === a.id).name, 'A');
I.setHidden(a.id, false); all = I.all(); assert(!('hidden' in all.find((x) => x.id === a.id)), 'флаг hidden убирается');
assert.throws(() => I.setHidden('ffffffffffff', true), /не найдена/);
// «Открыть в проводнике»: root - папка самой сборки
assert.strictEqual(I.folder(I.need(a.id), 'root'), path.join(R, 'inst', a.id)); assert(fs.existsSync(I.folder(I.need(a.id), 'root')));
assert.throws(() => I.folder(I.need(a.id), '../x'), /Неизвестный раздел/);
// IPC версий
const H = {}, opened = [], vdir = path.join(R, 'versions'); fs.mkdirSync(path.join(vdir, '1.20.1'), { recursive: true }); fs.writeFileSync(path.join(vdir, '1.20.1', '.installed'), ''); fs.mkdirSync(path.join(vdir, '1.21.4'), { recursive: true });
const wrap = (f) => { try { return { ok: true, r: f() }; } catch (e) { return { ok: false, error: e.message }; } };
const game = { active: false, dirs: { versions: vdir } };
register({ Game: {}, VID: /^(?!\.)(?!.*\.\.)[\w.+ -]{1,60}$/, game, instances: I, ipcMain: { handle: (n, f) => { H[n] = f; }, on: (n, f) => { H[n] = f; } }, shell: { openPath: (p) => opened.push(p) }, wrap }, {});
(async () => {
  assert.strictEqual((await H['inst:hide']({}, b.id, true)).ok, true); assert.strictEqual(I.get(b.id).hidden, true);
  assert.strictEqual((await H['ver:open']({}, '1.20.1')).ok, true); assert.deepStrictEqual(opened, [path.join(vdir, '1.20.1')]);
  assert.strictEqual((await H['ver:open']({}, '9.9')).ok, false, 'нет папки - ошибка, а не открытие чужого пути');
  for (const bad of ['../x', '..', '.', 'a/b', 'a\\b', '', '../versions/1.20.1']) { assert.strictEqual((await H['ver:remove']({}, bad)).ok, false, 'отклонено: ' + bad); assert.strictEqual((await H['ver:open']({}, bad)).ok, false); }
  assert(fs.existsSync(path.join(vdir, '1.20.1')) && fs.existsSync(R), 'ничего лишнего не удалено');
  game.active = true; assert.strictEqual((await H['ver:remove']({}, '1.20.1')).ok, false, 'во время игры не удаляем'); assert(fs.existsSync(path.join(vdir, '1.20.1')));
  game.active = false; assert.strictEqual((await H['ver:remove']({}, '1.20.1')).ok, true); assert(!fs.existsSync(path.join(vdir, '1.20.1')), 'версия удалена целиком'); assert(fs.existsSync(path.join(vdir, '1.21.4')), 'соседняя версия на месте');
  assert.strictEqual((await H['ver:remove']({}, '1.20.1')).ok, false, 'повторно - сообщение, а не падение');
  fs.rmSync(R, { recursive: true, force: true }); console.log('ctxactions-ok');
})().catch((e) => { console.error(e); process.exit(1); });

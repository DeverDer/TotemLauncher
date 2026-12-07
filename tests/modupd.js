'use strict';
// Проверка и установка обновлений модов (Modrinth подменён): новее/старее, альфа-версии, моды не с Modrinth, зависимости, резервная копия, отмена
const assert = require('assert'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const MU = require('../src/modupd'), C = require('../src/catalog');
const sha = (b) => crypto.createHash('sha1').update(b).digest('hex'), D = '/tmp/tmodupd';
fs.rmSync(D, { recursive: true, force: true }); fs.mkdirSync(D + '/mods', { recursive: true });
const A1 = Buffer.from('mod-a-v1'), A2 = Buffer.from('mod-a-v2-new'), B1 = Buffer.from('mod-b'), U1 = Buffer.from('unknown'), AL1 = Buffer.from('alpha-old'), DEP = Buffer.from('dep-lib');
fs.writeFileSync(D + '/mods/a-1.jar', A1); fs.writeFileSync(D + '/mods/b.jar', B1); fs.writeFileSync(D + '/mods/manual.jar', U1); fs.writeFileSync(D + '/mods/al.jar', AL1); fs.writeFileSync(D + '/mods/readme.txt', 'x');
const file = (n, b) => ({ primary: true, filename: n, url: 'https://cdn.modrinth.com/d/' + n, hashes: { sha1: sha(b) }, size: b.length });
const V = (id, pid, num, date, type, files, deps = []) => ({ id, project_id: pid, version_number: num, name: num, version_type: type, date_published: date, game_versions: ['1.20.1'], loaders: ['fabric'], files, dependencies: deps });
const CUR = { [sha(A1)]: V('va1', 'PA', '1.0', '2024-01-01', 'release', [file('a-1.jar', A1)]), [sha(B1)]: V('vb1', 'PB', '2.0', '2024-02-01', 'release', [file('b.jar', B1)]), [sha(AL1)]: V('val1', 'PAL', '0.1', '2024-01-01', 'release', [file('al.jar', AL1)]) };
const LAT = { [sha(A1)]: V('va2', 'PA', '2.0', '2025-01-01', 'release', [file('a-2.jar', A2)], [{ dependency_type: 'required', project_id: 'DEP1' }, { dependency_type: 'optional', project_id: 'OPT' }]), [sha(B1)]: CUR[sha(B1)], [sha(AL1)]: V('val2', 'PAL', '0.2-alpha', '2025-01-01', 'alpha', [file('al-2.jar', Buffer.from('alpha-new'))]) };
let downloads = [], failDl = false;
global.fetch = async (u, o = {}) => {
  u = String(u);
  if (/\/version_files\/update$/.test(u)) { const b = JSON.parse(o.body); assert.deepEqual(b.loaders, ['fabric']); assert.deepEqual(b.game_versions, ['1.20.1']); return Response.json(Object.fromEntries(b.hashes.filter((h) => LAT[h]).map((h) => [h, LAT[h]]))); }
  if (/\/version_files$/.test(u)) { const b = JSON.parse(o.body); return Response.json(Object.fromEntries(b.hashes.filter((h) => CUR[h]).map((h) => [h, CUR[h]]))); }
  if (/\/projects\?ids=/.test(u)) return Response.json([{ id: 'PA', title: 'Alpha Mod', icon_url: 'https://cdn.modrinth.com/i.png' }, { id: 'DEP1', title: 'Dep lib', icon_url: '' }]);
  if (/\/project\/DEP1\/version/.test(u)) return Response.json([V('vd1', 'DEP1', '1', '2024-01-01', 'release', [file('dep.jar', DEP)])]);
  if (/cdn\.modrinth\.com\/d\//.test(u)) { downloads.push(path.basename(u)); if (failDl) throw new Error('boom'); return new Response({ 'a-2.jar': A2, 'dep.jar': DEP }[path.basename(u)] || Buffer.from('?')); }
  throw new Error('unexpected ' + u);
};
(async () => {
  const inst = { id: 'i1', dir: D, mc: '1.20.1', loader: 'fabric' };
  assert.deepEqual((await MU.check({ ...inst, loader: '' })).updates, [], 'без загрузчика проверять нечего');
  const r = await MU.check(inst); assert.strictEqual(r.total, 4, 'считаем только .jar');
  assert.strictEqual(r.updates.length, 1, 'обновление одно: B актуален, альфа-версия не предлагается, ручной мод пропущен'); const u = r.updates[0];
  assert(u.title === 'Alpha Mod' && u.from === '1.0' && u.to === '2.0' && u.file === 'a-1.jar' && u.id === 'va2' && !('url' in u), 'в интерфейс уходят только безопасные поля');
  assert.strictEqual(r.unknown, 1, 'ручной мод посчитан как неизвестный');
  // отмена скачивания: новых файлов не остаётся, старые на месте
  failDl = true; await assert.rejects(MU.apply(inst, ['va2']), /boom/); assert(!fs.existsSync(D + '/mods/a-2.jar') && fs.existsSync(D + '/mods/a-1.jar'), 'сбой: старый мод на месте, недокачанного нет'); failDl = false;
  // чужой id из интерфейса игнорируется
  assert.deepEqual((await MU.apply(inst, ['hack'])).updated, 0);
  const a = await MU.apply(inst, ['va2']); assert.strictEqual(a.updated, 1);
  assert(fs.existsSync(D + '/mods/a-2.jar') && !fs.existsSync(D + '/mods/a-1.jar'), 'новый файл вместо старого');
  assert.strictEqual(fs.readFileSync(D + '/mods/a-2.jar', 'utf8'), 'mod-a-v2-new'); assert(fs.existsSync(path.join(D, a.backup, 'a-1.jar')), 'старая версия сохранена в резервной папке');
  assert(fs.existsSync(D + '/mods/dep.jar'), 'новая обязательная зависимость поставилась, необязательная нет'); assert.deepEqual(C.installedKeys(D).includes('mr:PA'), true, 'учёт скачанного обновлён');
  assert.deepEqual(MU._last.get('i1').updates, [], 'обновлённое из списка пропало');
  await assert.rejects(MU.apply({ ...inst, id: 'zzz' }, ['va2']), /Сначала проверьте/);
  console.log('modupd-ok');
})().catch((e) => { console.error(e); process.exit(1); });

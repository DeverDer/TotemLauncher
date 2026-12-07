'use strict';
// «Поделиться с ИИ»: отчёт (без личного), разбор ответа нейросети (только белый список), план и применение
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto');
const AI = require('../src/aishare');
const sha = (b) => crypto.createHash('sha1').update(b).digest('hex'), D = '/tmp/taishare';
fs.rmSync(D, { recursive: true, force: true }); fs.mkdirSync(D + '/mods', { recursive: true }); fs.mkdirSync(D + '/logs', { recursive: true }); fs.mkdirSync(D + '/resourcepacks', { recursive: true });
const SOD = Buffer.from('sodium-jar'), OLD = Buffer.from('old-mod'), MAN = Buffer.from('manual');
fs.writeFileSync(D + '/mods/sodium-0.5.jar', SOD); fs.writeFileSync(D + '/mods/old.jar', OLD); fs.writeFileSync(D + '/mods/manual.jar', MAN); fs.writeFileSync(D + '/mods/off.jar.disabled', 'x'); fs.writeFileSync(D + '/resourcepacks/Faithful.zip', 'x');
fs.writeFileSync(D + '/logs/latest.log', ['[10:00:00] [main/INFO]: hello', `[10:00:01] [main/ERROR]: Failed to load C:\\Users\\Vasya\\AppData\\mod --accessToken eyJhbGciOiJIUzI1NiJ9.abcdefghij.klmnopqrstu mail me@x.ru 8.8.8.8`, 'java.lang.RuntimeException: boom', '\tat a.b.C(C.java:1)'].join('\n'));
const file = (n, b) => ({ primary: true, filename: n, url: 'https://cdn.modrinth.com/d/' + n, hashes: { sha1: sha(b) }, size: b.length });
global.fetch = async (u, o = {}) => {
  u = String(u);
  if (/\/version_files$/.test(u)) { const b = JSON.parse(o.body), m = { [sha(SOD)]: { id: 'v1', project_id: 'AANobbMI', version_number: '0.5.8' } }; return Response.json(Object.fromEntries(b.hashes.filter((h) => m[h]).map((h) => [h, m[h]]))); }
  if (/\/projects\?ids=/.test(u)) return Response.json([{ id: 'AANobbMI', title: 'Sodium', slug: 'sodium', icon_url: '' }, { id: 'LITH', title: 'Lithium', slug: 'lithium', icon_url: '' }]);
  if (/\/project\/lithium\/version/.test(u)) return Response.json([{ id: 'vl', project_id: 'LITH', version_type: 'release', game_versions: ['1.20.1'], loaders: ['fabric'], dependencies: [], name: 'l', version_number: '0.11', files: [file('lithium.jar', Buffer.from('lith'))] }]);
  if (/\/project\/nope\/version/.test(u)) { const e = new Response('{}', { status: 404 }); return e; }
  if (/cdn\.modrinth\.com\/d\/lithium\.jar/.test(u)) return new Response(Buffer.from('lith'));
  throw new Error('unexpected ' + u);
};
(async () => {
  // личное вырезается
  const red = AI.redact('C:\\Users\\Vasya\\x /home/ivan/y --accessToken abc123456789 mail a.b@mail.ru ip 192.168.1.5 local 127.0.0.1 jwt eyJhbGciOiJIUzI1NiJ9.abcdefghij.klmnopqrstu');
  assert(!/Vasya|ivan|abc123456789|mail\.ru|192\.168|eyJ/.test(red) && /127\.0\.0\.1/.test(red) && /<user>/.test(red), red);
  const inst = { id: 'i1', name: 'Моя сборка', mc: '1.20.1', loader: 'fabric', loaderVersion: '0.15.0', dir: D };
  const rep = await AI.report(inst, { request: 'Не запускается, исправь', launcher: '0.19.0', ram: 4096, findings: [{ level: 'warn', title: 'Мало памяти', detail: 'нужно больше', files: [] }] });
  const T = rep.text; assert(/Не запускается, исправь/.test(T) && /\| sodium-0\.5\.jar \| Sodium \| 0\.5\.8 \| sodium \| включён \|/.test(T), 'таблица модов с slug'); assert(/off\.jar\.disabled .*выключен/.test(T) && /manual\.jar \| \? /.test(T));
  assert(/Faithful\.zip/.test(T) && /Мало памяти/.test(T) && /totem-patch/.test(T) && /Failed to load/.test(T) && /java\.lang\.RuntimeException/.test(T), 'ресурс-паки, замечания, лог и инструкция на месте');
  assert(!/Vasya|eyJ|me@x\.ru|8\.8\.8\.8/.test(T), 'в отчёте нет личного'); assert.strictEqual(rep.mods, 4);
  // ответ нейросети
  const ans = 'Вот что я думаю...\n```totem-patch\n{"ops":[{"op":"add","type":"mod","slug":"lithium","why":"быстрее"},{"op":"remove","file":"old.jar"},{"op":"disable","file":"../evil.jar"},{"op":"remove","file":"sodium-0.5.jar"},{"op":"set_ram","mb":6144},{"op":"set_ram","mb":10},{"op":"exec","cmd":"calc"},{"op":"add","type":"mod","slug":"../x"},{"op":"enable","file":"off.jar.disabled"},{"op":"add","slug":"nope"}]}\n```\nУдачи!';
  const p = AI.parsePatch(ans); assert(p.ok); assert.deepEqual(p.ops.map((o) => o.op), ['add', 'remove', 'remove', 'set_ram', 'enable', 'add'], 'в список попало только допустимое'); assert(p.errors.length >= 4 && p.errors.some((e) => /exec/.test(e)), 'отброшенное названо');
  assert(!AI.parsePatch('просто текст').ok); assert(AI.parsePatch('[{"op":"set_ram","mb":4096}]').ok, 'голый JSON тоже принимается');
  assert.strictEqual(AI.parsePatch(JSON.stringify({ ops: Array.from({ length: 80 }, () => ({ op: 'set_ram', mb: 2048 })) })).ops.length, AI.MAX_OPS, 'не больше 40 действий');
  // план: проверяется наличие файлов и проектов
  const items = await AI.plan(inst, p.ops, 8192);
  assert(items[0].ok && /lithium 0\.11/i.test(items[0].label), 'add: найден проект и версия'); assert(items[1].ok && items[2].ok && items[3].ok && items[3].label.includes('6144'));
  assert(items[4].ok === false && /и так выключен|нет в папке/.test(items[4].warn + '') || items[4].ok, 'enable разобран'); assert(items[5].ok === false && /не найден/i.test(items[5].warn), 'несуществующий проект помечен');
  assert.strictEqual((await AI.plan(inst, [{ op: 'remove', file: 'ghost.jar' }]))[0].ok, false, 'нет такого файла');
  const items2 = await AI.plan(inst, p.ops, 8192);
  // применение: только выбранное, удалённое уезжает в резервную папку, память через колбэк
  let ram = 0; const r = await AI.apply(inst, [0, 1, 3, 5], { setRam: (mb) => { ram = mb; } });
  assert.strictEqual(r.applied, 3, 'пункт 5 нерабочий и пропущен'); assert(fs.existsSync(D + '/mods/lithium.jar'), 'мод добавлен'); assert(!fs.existsSync(D + '/mods/old.jar') && fs.existsSync(path.join(D, r.backup, 'old.jar')), 'удалённый мод в резервной папке'); assert.strictEqual(ram, 6144);
  assert(fs.existsSync(D + '/mods/sodium-0.5.jar'), 'не выбранное (пункт 2) не тронуто'); void items2;
  await assert.rejects(AI.apply(inst, [0], {}), /Сначала разберите/);
  const i3 = await AI.plan(inst, [{ op: 'disable', file: 'sodium-0.5.jar' }, { op: 'enable', file: 'off.jar.disabled' }]); await AI.apply(inst, [0, 1], {});
  assert(fs.existsSync(D + '/mods/sodium-0.5.jar.disabled') && fs.existsSync(D + '/mods/off.jar') && i3.length === 2, 'выключить/включить');
  await AI.plan({ ...inst, loader: 'vanilla' }, [{ op: 'add', type: 'mod', slug: 'sodium' }]).then((x) => assert.strictEqual(x[0].ok, false, 'в Vanilla моды нельзя'));
  console.log('aishare-ok');
})().catch((e) => { console.error(e); process.exit(1); });

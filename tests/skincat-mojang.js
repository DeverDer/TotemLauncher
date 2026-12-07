'use strict';
// Каталог скинов: источник «серверы Mojang» (поддельные серверы), при упавшем craftdex.net каталог всё равно есть; карточки без картинки не нужны
const assert = require('assert'), http = require('http'), fs = require('fs'), os = require('os'), path = require('path');
const Skins = require('../src/skins.js'), SC = require('../src/skincat.js'), MJ = require('../src/skincat-mojang.js');
const png = (w, h) => { const b = Buffer.alloc(60); b.writeUInt32BE(0x89504e47, 0); b.write('IHDR', 12, 'ascii'); b.writeUInt32BE(w, 16); b.writeUInt32BE(h, 20); return b; };
const U = { Notch: '069a79f444e94726a5befca90e38aaf5', jeb_: '853c80ef3c3749fdaa49938b674adae6', Dream: 'aaaaaaaabbbbccccddddeeeeeeeeeeee' };
assert(MJ.PLAYERS.length > 200 && MJ.PLAYERS.every((n) => /^[A-Za-z0-9_]{3,16}$/.test(n)) && new Set(MJ.PLAYERS.map((n) => n.toLowerCase())).size === MJ.PLAYERS.length, 'список ников без повторов и мусора');
let mjDown = false, bulkCalls = 0, sessCalls = 0, craf = 0;
const tex = (hash, model) => Buffer.from(JSON.stringify({ textures: { SKIN: { url: 'http://textures.minecraft.net/texture/' + hash, ...(model ? { metadata: { model } } : {}) } } })).toString('base64');
const srv = http.createServer((q, r) => {
  let body = ''; q.on('data', (c) => { body += c; }); q.on('end', () => {
    if (mjDown) { r.writeHead(503); return r.end('no'); }
    const j = (o) => { r.writeHead(200, { 'Content-Type': 'application/json' }); r.end(JSON.stringify(o)); };
    if (q.url === '/bulk' && q.method === 'POST') { bulkCalls++; const names = JSON.parse(body); assert(names.length <= 10, 'не больше 10 ников за запрос'); return j(names.filter((n) => U[n]).map((n) => ({ id: U[n], name: n }))); }
    let m = /^\/session\/([0-9a-f]{32})$/.exec(q.url); if (m) { sessCalls++; if (m[1] === U.jeb_) { r.writeHead(429); return r.end('slow'); }
      if (m[1] === U.Dream) return j({ properties: [{ name: 'textures', value: tex('ab'.repeat(16), 'slim') }] }); if (m[1] === U.Notch) return j({ properties: [{ name: 'textures', value: Buffer.from(JSON.stringify({ textures: { SKIN: { url: 'https://evil.example/x.png' } } })).toString('base64') }] }); }
    if (/^\/texture\/(ab)+$/.test(q.url)) { r.writeHead(200); return r.end(png(64, 64)); }
    m = /^\/crafatar\/([0-9a-f]{32})/.exec(q.url); if (m) { craf++; r.writeHead(200); return r.end(png(64, 64)); }
    r.writeHead(404); r.end();
  });
}).listen(0, '127.0.0.1', async () => {
  const dead = http.createServer((q, r) => { r.writeHead(503); r.end('no'); }); await new Promise((ok) => dead.listen(0, '127.0.0.1', ok));
  try {
    process.env.TOTEM_MOJANG_BASE = 'http://127.0.0.1:' + srv.address().port; process.env.TOTEM_CRAFTDEX_BASE = 'http://127.0.0.1:' + dead.address().port;
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'skm-')), skins = new Skins(path.join(tmp, 'skins')), C = SC.create({ dir: tmp, skins });
    let r = await C.list(true); assert(r.ok && r.source === 'site', JSON.stringify(r)); assert.strictEqual(r.skins.length, 3, 'craftdex упал, но скины Mojang есть');
    const dream = r.skins.find((s) => s.name === 'Dream'); assert(dream.id === 'mj_' + U.Dream && dream.author === 'Dream' && /Mojang/.test(dream.desc) && dream.created === 0 && dream.site === true);
    assert.strictEqual(bulkCalls, Math.ceil(MJ.PLAYERS.length / 10), 'ники превращаются в профили пачками по 10');
    const n0 = bulkCalls; await C.list(true); assert.strictEqual(bulkCalls, n0, 'профили игроков хранятся на диске (неделю), заново не запрашиваем');
    // картинки: нормальная; чужой адрес картинки отклоняется; при 429 сессионного сервера берётся запасной путь
    const p = await C.pngs(['mj_' + U.Dream, 'mj_' + U.Notch, 'mj_' + U.jeb_, 'mj_' + 'f'.repeat(32), 'mj_bad']);
    assert(p['mj_' + U.Dream], 'скин игрока загружен'); assert(p['mj_' + U.Notch] && p['mj_' + U.jeb_] && craf === 2, 'чужой адрес картинки не открывается (берётся запасной путь по uuid), при 429 тоже запасной путь'); assert.strictEqual(p['mj_bad'], null);
    // скачивание: модель slim берётся из профиля
    const d = await C.download('mj_' + U.Dream); assert.strictEqual(skins.all().length, 1); assert.strictEqual(skins.all()[0].model, 'slim'); assert.strictEqual(skins.all()[0].name, 'Dream'); assert.strictEqual(d.downloads, 1);
    const s0 = sessCalls; await C.pngs(['mj_' + U.Dream]); assert.strictEqual(sessCalls, s0, 'готовая картинка берётся с диска');
    // оба источника недоступны: понятная ошибка (если на диске есть прошлый список - он показывается)
    mjDown = true; r = await C.list(true); assert(r.ok && r.skins.length === 3, 'профили игроков хранятся на диске, список есть и без сети'); const C2 = SC.create({ dir: fs.mkdtempSync(path.join(os.tmpdir(), 'skm2-')), skins }); r = await C2.list(true); assert(!r.ok && /Mojang/.test(r.error));
    console.log('skincat-mojang ok');
  } catch (e) { console.error(e); process.exitCode = 1; } finally { srv.close(); dead.close(); }
});

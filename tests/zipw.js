'use strict';
// Распаковка в отдельном потоке: результат, защита путей, отмена, неизвестная операция
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), AdmZip = require('adm-zip'), Zipw = require('../src/zipw');
(async () => {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'zipw-')), z = new AdmZip();
  z.addFile('modrinth.index.json', Buffer.from('{"name":"P"}')); z.addFile('overrides/config/a.toml', Buffer.from('a=1')); z.addFile('client-overrides/options.txt', Buffer.from('fov:70')); z.addFile('overrides/../../evil.txt', Buffer.from('x')); z.addFile('overrides/mods/ok.jar', Buffer.from('jar'));
  const mp = path.join(D, 'p.mrpack'); z.writeZip(mp);
  assert.strictEqual(await Zipw.run('readText', [mp, 'modrinth.index.json']), '{"name":"P"}');
  await assert.rejects(Zipw.run('readText', [mp, 'нет.json']), /нет файла/);
  const inst = path.join(D, 'inst'); fs.mkdirSync(inst);
  const n = await Zipw.run('extractOverrides', [mp, inst, { maxFiles: 100 }]); assert(n >= 3 && fs.readFileSync(inst + '/config/a.toml', 'utf8') === 'a=1' && fs.existsSync(inst + '/options.txt') && fs.existsSync(inst + '/mods/ok.jar'));
  assert(!fs.existsSync(path.join(D, 'evil.txt')) && !fs.existsSync(path.join(D, '..', 'evil.txt')), 'путь вверх отклонён');
  await assert.rejects(Zipw.run('extractOverrides', [mp, inst, { maxFiles: 1 }]), /слишком большая/);
  // мир
  const w = new AdmZip(); w.addFile('MyWorld/level.dat', Buffer.from('l')); w.addFile('MyWorld/region/r.0.0.mca', Buffer.from('r')); w.addFile('MyWorld/../bad.txt', Buffer.from('b')); const wp = path.join(D, 'w.zip'); w.writeZip(wp);
  const sv = path.join(D, 'saves'); fs.mkdirSync(sv); const dest = await Zipw.run('extractWorld', [wp, sv, 'w.zip']); assert.strictEqual(path.basename(dest), 'MyWorld'); assert(fs.existsSync(dest + '/region/r.0.0.mca') && !fs.existsSync(path.join(sv, 'bad.txt')));
  // natives
  const nj = new AdmZip(); nj.addFile('lwjgl.dll', Buffer.from('d')); nj.addFile('META-INF/x', Buffer.from('m')); nj.writeZip(path.join(D, 'n.jar')); await Zipw.run('extractNatives', [[{ jar: path.join(D, 'n.jar'), exclude: ['META-INF/'] }], path.join(D, 'nat')]); assert(fs.existsSync(D + '/nat/lwjgl.dll') && !fs.existsSync(D + '/nat/META-INF'));
  await assert.rejects(Zipw.run('rm', ['/']), /Неизвестная/);
  // главный поток не блокируется: таймер срабатывает во время распаковки большого архива
  const big = new AdmZip(); for (let i = 0; i < 40; i++) big.addFile('overrides/f' + i + '.bin', Buffer.alloc(2e6, i)); const bp = path.join(D, 'big.mrpack'); big.writeZip(bp);
  let ticks = 0; const t = setInterval(() => ticks++, 5); await Zipw.run('extractOverrides', [bp, path.join(D, 'i2'), {}]); clearInterval(t); assert(ticks >= 2, 'таймеры основного потока работали во время распаковки: ' + ticks);
  // отмена
  const ac = new AbortController(); const pr = Zipw.run('extractOverrides', [bp, path.join(D, 'i3'), {}], ac.signal); ac.abort(); await assert.rejects(pr, /cancelled/); await assert.rejects(Zipw.run('readText', [mp, 'modrinth.index.json'], ac.signal), /cancelled/);
  console.log('zipw-ok');
})().catch((e) => { console.error(e); process.exit(1); });

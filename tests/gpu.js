'use strict';
// gpu.js: режим «Высокая производительность» для Java лаунчера (реестр Windows). reg.exe подменён, на Linux работает та же логика.
const assert = require('assert'), Gpu = require('../src/gpu');
(async () => {
  const calls = []; const ok = (reg) => (exe, args, opt, cb) => { calls.push(args); cb(null, reg ? reg(args) : ''); };
  const J = 'C:\\Users\\persi\\AppData\\Roaming\\totem-launcher\\minecraft\\runtime\\java-runtime-epsilon\\bin\\java.exe';
  // не Windows - ничего не делаем
  assert.strictEqual(await Gpu.apply(J, true, { platform: 'linux', exec: ok() }), false); assert.strictEqual(calls.length, 0);
  // включение: java.exe и javaw.exe, значение GpuPreference=2;
  assert.strictEqual(await Gpu.apply(J, true, { platform: 'win32', exec: ok() }), true);
  assert.strictEqual(calls.length, 2);
  const names = calls.map((a) => a[a.indexOf('/v') + 1]).sort();
  assert.deepStrictEqual(names, [J.replace(/java\.exe$/, 'java.exe'), J.replace(/java\.exe$/, 'javaw.exe')].sort());
  for (const a of calls) { assert.strictEqual(a[0], 'add'); assert.strictEqual(a[1], Gpu.KEY); assert.strictEqual(a[a.indexOf('/d') + 1], 'GpuPreference=2;'); assert(a.includes('/f')); }
  // javaw.exe тоже подходит; чужие файлы, относительные пути и кавычки отклоняются
  calls.length = 0; assert.strictEqual(await Gpu.apply(J.replace('java.exe', 'javaw.exe'), true, { platform: 'win32', exec: ok() }), true); assert.strictEqual(calls.length, 2);
  for (const bad of ['', null, 'java.exe', 'C:\\x\\cmd.exe', 'C:\\x"y\\java.exe', 'C:\\x\\java.exe\n']) { calls.length = 0; assert.strictEqual(await Gpu.apply(bad, true, { platform: 'win32', exec: ok() }), false, String(bad)); assert.strictEqual(calls.length, 0); }
  // ошибка reg.exe не роняет запуск
  assert.strictEqual(await Gpu.apply(J, true, { platform: 'win32', exec: (e, a, o, cb) => cb(new Error('denied'), '') }), false);
  assert.strictEqual(await Gpu.apply(J, true, { platform: 'win32', exec: () => { throw new Error('boom'); } }), false);
  // снятие режима
  calls.length = 0; await Gpu.apply(J, false, { platform: 'win32', exec: ok() }); assert(calls.every((a) => a[0] === 'delete' && a[1] === Gpu.KEY && a.includes('/f')) && calls.length === 2);
  // clear: удаляет только свои java/javaw под нужными папками и только с нашим значением
  const D = 'C:\\Users\\persi\\AppData\\Roaming\\totem-launcher';
  const listing = ['HKEY_CURRENT_USER\\Software\\Microsoft\\DirectX\\UserGpuPreferences',
    `    ${D}\\minecraft\\runtime\\java-runtime-delta\\bin\\javaw.exe    REG_SZ    GpuPreference=2;`,
    `    ${D}\\minecraft\\runtime\\java-runtime-epsilon\\bin\\java.exe    REG_SZ    GpuPreference=2;`,
    `    ${D}\\minecraft\\runtime\\java-runtime-epsilon\\bin\\java.exe.bak    REG_SZ    GpuPreference=2;`,
    '    C:\\Program Files\\Game\\game.exe    REG_SZ    GpuPreference=2;',
    '    C:\\Users\\persi\\.minecraft\\runtime\\java-runtime-delta\\bin\\javaw.exe    REG_SZ    GpuPreference=2;',
    `    ${D}\\minecraft\\runtime\\x\\bin\\javaw.exe    REG_SZ    GpuPreference=1;`, ''].join('\r\n');
  calls.length = 0; const n = await Gpu.clear([D, ''], { platform: 'win32', exec: ok((a) => (a[0] === 'query' ? listing : '')) });
  assert.strictEqual(n, 2); const del = calls.filter((a) => a[0] === 'delete').map((a) => a[a.indexOf('/v') + 1]);
  assert.deepStrictEqual(del, [`${D}\\minecraft\\runtime\\java-runtime-delta\\bin\\javaw.exe`, `${D}\\minecraft\\runtime\\java-runtime-epsilon\\bin\\java.exe`]);
  assert.strictEqual(await Gpu.clear([D], { platform: 'linux', exec: ok() }), 0);
  console.log('gpu-ok');
})().catch((e) => { console.error(e); process.exit(1); });

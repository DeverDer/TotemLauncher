'use strict';
// Хранилище лаунчера: размер, очистка
// Вынесено из main.js: обработчики подключаются функцией register(C, G): C - общие помощники главного процесса, G - живые переменные (окна и т. п.).
module.exports = function register(C, G) {
  const { dataDir, fs, game, ipcMain, path, shell } = C;
  // Размер папки данных считаем АСИНХРОННО и небольшими пачками: синхронный обход тысяч файлов (ассеты, библиотеки, Java) замораживал лаунчер при открытии «Настроек»
  async function dirSizeAsync(root) {
    let n = 0, level = [root];
    while (level.length) {
      const next = [];
      for (let i = 0; i < level.length; i += 16) await Promise.all(level.slice(i, i + 16).map(async (d) => {
        let ents; try { ents = await fs.promises.readdir(d, { withFileTypes: true }); } catch { return; }
        const files = []; for (const e of ents) { const p = path.join(d, e.name); if (e.isDirectory()) next.push(p); else if (e.isFile()) files.push(p); }
        for (let k = 0; k < files.length; k += 64) { const part = (await Promise.all(files.slice(k, k + 64).map((p) => fs.promises.stat(p).then((st) => st.size, () => 0)))).reduce((x, y) => x + y, 0); n += part; } // сначала дожидаемся суммы, потом прибавляем: «n += await …» теряет вклад параллельных задач
      }));
      level = next; await new Promise((r) => setImmediate(r)); // между уровнями папок отдаём управление интерфейсу
    }
    return n;
  }
  async function sweepAsync(root) { // удаляет недокачанные .part
    let n = 0; const walk = async (d) => { let ents; try { ents = await fs.promises.readdir(d, { withFileTypes: true }); } catch { return; }
      for (const e of ents) { const p = path.join(d, e.name); if (e.isDirectory()) await walk(p); else if (e.name.endsWith('.part')) { try { n += (await fs.promises.stat(p)).size; await fs.promises.unlink(p); } catch {} } } };
    await walk(root); return n;
  }
  let storageCache = null, storageJob = null;
  ipcMain.handle('storage:info', async () => {
    if (storageCache && Date.now() - storageCache.t < 30000) return { path: dataDir(), bytes: storageCache.bytes };
    storageJob = storageJob || dirSizeAsync(dataDir()).then((b) => { storageCache = { bytes: b, t: Date.now() }; return b; }).finally(() => { storageJob = null; });
    return { path: dataDir(), bytes: await storageJob };
  });
  ipcMain.on('storage:open', () => shell.openPath(dataDir()));
  ipcMain.handle('storage:clean', async () => {
    if (game.active) return { ok: false, error: 'Идёт загрузка или игра' };
    let n = await sweepAsync(path.join(dataDir(), 'minecraft'));
    try { const g = path.join(dataDir(), 'logs', 'game.log'); n += fs.statSync(g).size; fs.unlinkSync(g); } catch {}
    storageCache = null; return { ok: true, freed: n };
  });
};

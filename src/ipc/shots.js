'use strict';
// Скриншоты игры
// Вынесено из main.js: обработчики подключаются функцией register(C, G): C - общие помощники главного процесса, G - живые переменные (окна и т. п.).
module.exports = function register(C, G) {
  const { crypto, dataDir, dialog, fs, instances, ipcMain, nativeImage, path, pathToFileURL, shell, tryo } = C;
  const ShotsM = require('../shots'), shots = new ShotsM(dataDir(), instances);
  ipcMain.handle('shots:list', () => tryo(() => ({ r: shots.list() })));
  ipcMain.handle('shots:thumb', (_e, rel) => { try { const p = shots.abs(rel), st = fs.statSync(p), tf = path.join(dataDir(), 'thumbs', crypto.createHash('sha1').update(p + st.mtimeMs).digest('hex') + '.jpg');
    if (!fs.existsSync(tf)) { const img = nativeImage.createFromPath(p); if (img.isEmpty()) return null; fs.mkdirSync(path.dirname(tf), { recursive: true }); fs.writeFileSync(tf, img.resize({ width: 360, quality: 'good' }).toJPEG(80)); } return pathToFileURL(tf).href; } catch { return null; } });
  ipcMain.handle('shots:full', (_e, rel) => { try { return pathToFileURL(shots.abs(rel)).href; } catch { return null; } });
  ipcMain.handle('shots:rename', (_e, rel, n) => tryo(() => { shots.rename(rel, n); return {}; }));
  ipcMain.handle('shots:remove', async (_e, rel) => { try { const p = shots.abs(rel); try { await shell.trashItem(p); } catch { fs.unlinkSync(p); } return { ok: true }; } catch (e) { return { ok: false, error: e.message }; } });
  ipcMain.handle('shots:save', async (_e, rel) => { try { const p = shots.abs(rel), r = await dialog.showSaveDialog(G.mainWin, { defaultPath: path.basename(p) }); if (!r.canceled) fs.copyFileSync(p, r.filePath); return { ok: true }; } catch (e) { return { ok: false, error: e.message }; } });
  ipcMain.on('shots:reveal', (_e, rel) => { try { shell.showItemInFolder(shots.abs(rel)); } catch {} });
};

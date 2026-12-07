'use strict';
// Какие загрузчики есть для каких версий
// Вынесено из main.js: обработчики подключаются функцией register(C, G): C - общие помощники главного процесса, G - живые переменные (окна и т. п.).
module.exports = function register(C, G) {
  const { ipcMain, shell } = C;
  let availCache = null;
  ipcMain.handle('loaders:avail', async () => { // какие загрузчики есть для каких версий Minecraft
    if (availCache) return availCache;
    const j = async (u) => { try { const r = await fetch(u, { headers: { 'User-Agent': 'TotemLauncher' }, signal: AbortSignal.timeout(15000) }); return r.ok ? await r.json() : null; } catch { return null; } };
    const [fo, fa, ne] = await Promise.all([j('https://files.minecraftforge.net/net/minecraftforge/forge/promotions_slim.json'), j('https://meta.fabricmc.net/v2/versions/game'), j('https://maven.neoforged.net/api/maven/versions/releases/net/neoforged/neoforge')]);
    const neo = (ne?.versions || []).filter((v) => !/alpha|beta/.test(v)).map((v) => { const m = /^(\d+)\.(\d+)\./.exec(v); return !m ? null : +m[1] >= 26 ? `${m[1]}.${m[2]}` : m[2] === '0' ? `1.${m[1]}` : `1.${m[1]}.${m[2]}`; }).filter(Boolean);
    // ok = ответили все три сервера. Если нет интернета, список неполный и ok=false: интерфейс сам запросит его снова, когда сеть появится (раньше загрузчики возвращались только после перезапуска лаунчера)
    const r = { forge: [...new Set(Object.keys(fo?.promos || {}).map((k) => k.replace(/-(latest|recommended)$/, '')))], fabric: (fa || []).map((x) => x.version), neoforge: [...new Set(neo)], ok: !!(fo && fa && ne) };
    if (r.ok) availCache = r; return r;
  });
  ipcMain.on('ext:optifine', () => shell.openExternal('https://optifine.net/downloads')); // OptiFine скачивается вручную с сайта автора
};

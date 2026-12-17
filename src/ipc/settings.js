'use strict';
// Настройки, свой фон
// Вынесено из main.js: обработчики подключаются функцией register(C, G): C - общие помощники главного процесса, G - живые переменные (окна и т. п.).
module.exports = function register(C, G) {
  const { CAT_LOADERS, CAT_TYPES, Game, VID, app, dataDir, defaults, dialog, fs, ipcMain, maxRamMb, nativeImage, path, pathToFileURL, readSettings, writeSettings } = C;
  // свой фон: один файл в <данные>/backgrounds (png/jpg/webp), копия выбранного пользователем изображения
  const BG_KEYS = ['portal', 'village', 'cave', 'cabin', 'fireplace', 'sunset',
    'winter', // WINTER
  ];
  const bgDir = () => path.join(dataDir(), 'backgrounds');
  const bgFile = () => { try { const f = fs.readdirSync(bgDir()).find((n) => /^custom\.(png|jpg)$/.test(n)); return f ? path.join(bgDir(), f) : null; } catch { return null; } };
  const bgUrl = () => { const f = bgFile(); if (!f) return ''; try { return pathToFileURL(f).href + '?v=' + Math.round(fs.statSync(f).mtimeMs); } catch { return ''; } };
  ipcMain.handle('settings:get', () => ({ ...defaults(), bgCustomUrl: bgUrl() }));
  ipcMain.handle('bg:pick', async () => {
    try {
      const r = await dialog.showOpenDialog(G.mainWin, { title: 'Свой фон', filters: [{ name: 'Изображения', extensions: ['png', 'jpg', 'jpeg', 'webp'] }], properties: ['openFile'] }); if (r.canceled || !r.filePaths[0]) return { ok: false, cancelled: true };
      const src = r.filePaths[0], st = fs.statSync(src); if (!st.isFile() || st.size > 30 * 1048576) throw new Error('Файл слишком большой (до 30 МБ)');
      const head = Buffer.alloc(12); const fd = fs.openSync(src, 'r'); try { fs.readSync(fd, head, 0, 12, 0); } finally { fs.closeSync(fd); }
      const png = head.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47])), jpg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff, webp = head.subarray(0, 4).toString('latin1') === 'RIFF' && head.subarray(8, 12).toString('latin1') === 'WEBP';
      if (!png && !jpg && !webp) throw new Error('Это не изображение PNG, JPG или WEBP');
      let img = nativeImage.createFromPath(src); if (img.isEmpty()) throw new Error('Не удалось открыть изображение');
      const sz = img.getSize(); if (sz.width < 320 || sz.height < 180) throw new Error('Изображение слишком маленькое (от 320×180)');
      if (sz.width > 2560) img = img.resize({ width: 2560, quality: 'best' }); // огромные картинки уменьшаем: меньше памяти и быстрее
      fs.mkdirSync(bgDir(), { recursive: true }); for (const n of fs.readdirSync(bgDir())) if (/^custom\./.test(n)) try { fs.unlinkSync(path.join(bgDir(), n)); } catch {}
      const ext = png ? 'png' : 'jpg', out = path.join(bgDir(), 'custom.' + ext); fs.writeFileSync(out, png ? img.toPNG() : img.toJPEG(92));
      writeSettings({ ...readSettings(), bgHome: 'custom' }); return { ok: true, url: bgUrl() };
    } catch (e) { return { ok: false, error: e.message }; }
  });
  ipcMain.handle('bg:clear', () => { try { if (fs.existsSync(bgDir())) for (const n of fs.readdirSync(bgDir())) if (/^custom\./.test(n)) fs.unlinkSync(path.join(bgDir(), n)); const w = readSettings(); if (w.bgHome === 'custom') writeSettings({ ...w, bgHome: 'portal' }); return { ok: true }; } catch (e) { return { ok: false, error: e.message }; } });
  ipcMain.handle('settings:set', (_e, p) => {
    if (!p || typeof p !== 'object' || Array.isArray(p)) return { ok: false, error: 'Неверные настройки' };
    const c = {}, maxRam = maxRamMb();
    if ('ram' in p) { const r = Math.round(+p.ram); if (!(r >= 1024 && r <= maxRam)) return { ok: false, error: `Память: от 1024 до ${maxRam} МБ` }; c.ram = r; }
    if ('javaPath' in p) { const jp = p.javaPath; if (jp) { if (typeof jp !== 'string' || jp.length > 400 || !path.isAbsolute(jp) || !/^javaw?(\.exe)?$/i.test(path.basename(jp))) return { ok: false, error: 'Укажите файл java.exe или javaw.exe' }; let st; try { st = fs.statSync(jp); } catch {} if (!st?.isFile()) return { ok: false, error: 'Файл Java не найден' }; } c.javaPath = jp || ''; } // запуск произвольных программ через «путь к Java» запрещён
    for (const k of ['jvmArgs', 'gameArgs']) if (k in p) { if (typeof p[k] !== 'string' || p[k].length > 500 || /[\r\n]/.test(p[k])) return { ok: false, error: k + ': одна строка, до 500 символов' }; const bad = k === 'jvmArgs' ? Game.badJvm(p[k]) : ''; if (bad) return { ok: false, error: `Аргумент ${bad} запрещён: он позволяет подключать чужой код к игре` }; c[k] = p[k].trim(); }
    for (const k of ['width', 'height']) if (k in p) { const v = Math.round(+p[k] || 0); if (v && (v < 320 || v > 7680)) return { ok: false, error: 'Размер окна: 320–7680 или пусто' }; c[k] = v; }
    if ('curseforgeKey' in p) { const k = typeof p.curseforgeKey === 'string' ? require('../catalog').cleanKey(p.curseforgeKey) : null; if (k === null || !/^[\w$./+=-]{0,128}$/.test(k)) return { ok: false, error: 'Ключ CurseForge выглядит неверно: в нём лишние символы' }; c.curseforgeKey = k; }
    if ('bgHome' in p) { if (!BG_KEYS.includes(p.bgHome) && !(p.bgHome === 'custom' && bgFile())) return { ok: false, error: 'Неизвестный фон' }; c.bgHome = p.bgHome; }
    if ('skinCols' in p) { const n = Math.round(+p.skinCols); if (!(n >= 2 && n <= 8)) return { ok: false, error: 'Скинов в ряд: от 2 до 8' }; c.skinCols = n; }
    if ('bgBright' in p) { const b = Math.round(+p.bgBright); if (!(b >= 30 && b <= 130)) return { ok: false, error: 'Яркость фона: 30–130 %' }; c.bgBright = b; }
    if ('themeSat' in p) { const v = Number(p.themeSat); if (!Number.isFinite(v) || v < 0 || v > 1) return { ok: false, error: 'Неверный цвет темы' }; c.themeSat = Math.round(v * 100) / 100; }
    if ('themeHue' in p) { const h = Number(p.themeHue); if (!Number.isFinite(h) || h < 0 || h > 360) return { ok: false, error: 'Неверный цвет темы' }; c.themeHue = Math.round(h) % 360; }
    for (const k of ['fullscreen', 'anim', 'openAtLogin', 'minimizeOnPlay', 'showAfterExit', 'skinInGame', 'sharedOptions', 'gpuHigh', 'bgBlur', 'notify', 'hoverFx', 'transFx', 'playAura', 'newsRu', 'newsHide', 'onboardDone', 'modUpdCheck',
    'winterDecor', 'winterSnow', // WINTER
  ]) if (k in p) c[k] = !!p[k];
    if ('lastSeenVersion' in p) { if (!/^\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(String(p.lastSeenVersion))) return { ok: false, error: 'Неверная версия' }; c.lastSeenVersion = String(p.lastSeenVersion); }
    for (const [k, lo, hi] of [['newsW', 300, 3000], ['newsH', 200, 3000]]) if (k in p) { const v = Math.round(+p[k] || 0); if (v && (v < lo || v > hi)) return { ok: false, error: 'Неверный размер окна новостей' }; c[k] = v; } // 0 = размер по умолчанию
    if ('msClientId' in p) { if (p.msClientId && !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(p.msClientId)) return { ok: false, error: 'Client ID должен быть GUID' }; c.msClientId = p.msClientId; }
    if ('currentSkin' in p) { if (p.currentSkin && p.currentSkin !== 'steve' && !/^[0-9a-f]{12}$/.test(p.currentSkin)) return { ok: false, error: 'Неверный скин' }; c.currentSkin = p.currentSkin; }
    if ('catPrefs' in p) { const q = p.catPrefs || {}; // последний выбор в каталоге: тип, версия, загрузчик, сортировка, сборка
      const ok = (!q.type || CAT_TYPES.includes(q.type)) && (!q.mc || VID.test(String(q.mc))) && (!q.loader || CAT_LOADERS.includes(q.loader)) && (!q.sort || ['pop', 'new'].includes(q.sort)) && (!q.inst || /^[0-9a-f]{12}$/.test(String(q.inst)));
      if (!ok) return { ok: false, error: 'Неверные настройки каталога' }; c.catPrefs = { type: q.type || 'mod', mc: q.mc || '', loader: q.loader || '', sort: q.sort || 'pop', inst: q.inst || '' }; }
    if ('selected' in p) { const v = String(p.selected); if (v.length > 80) return { ok: false, error: 'Неверный выбор' }; c.selected = v; }
    writeSettings({ ...readSettings(), ...c });
    if (c.gpuHigh === false) require('../gpu').clear([dataDir(), path.dirname(readSettings().javaPath || '')]).catch(() => {}); // выключили: убираем свои записи Windows о видеокарте
    if ('openAtLogin' in c) app.setLoginItemSettings({ openAtLogin: c.openAtLogin, path: process.env.PORTABLE_EXECUTABLE_FILE || process.execPath });
    return { ok: true };
  });
};

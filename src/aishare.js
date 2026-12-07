'use strict';
// «Поделиться сборкой с ИИ». Две половины:
//   1) report(): собирает про сборку понятное нейросети описание (версия, загрузчик, моды с Modrinth-id, ошибки из логов, результаты проверки лаунчера)
//      и объясняет, как отвечать. Личное вырезается (имя пользователя в путях, токены, почта, IP).
//   2) parsePatch()/plan()/apply(): ответ нейросети может содержать блок ```totem-patch с JSON-списком действий. Выполняется ТОЛЬКО то, что есть в
//      белом списке (add / remove / disable / enable / set_ram); каждое действие игрок видит в списке и может отключить; перед применением лаунчер
//      делает точку восстановления. Файлы удаляются не навсегда, а уезжают в .totem-update-backup/.
const fs = require('fs'), path = require('path'), os = require('os');
const C = () => require('./catalog'), BACKUP = '.totem-update-backup', MAX_OPS = 40;
const SLUG = /^[A-Za-z0-9][A-Za-z0-9_.\-]{1,63}$/, TYPES = { mod: 'mods', resourcepack: 'resourcepacks', shader: 'shaderpacks' };
const LAST = new Map(); // id сборки -> { items }

// ---------- вырезаем личное ----------
function redact(s) {
  let t = String(s ?? '');
  const home = os.homedir(); if (home && home.length > 3) t = t.split(home).join('~').split(home.replace(/\\/g, '/')).join('~');
  return t.replace(/([A-Za-z]:[\\/]+Users[\\/]+)[^\\/\s"']+/gi, '$1<user>').replace(/(\/(?:home|Users)\/)[^/\s"']+/g, '$1<user>')
    .replace(/(--?accessToken|--uuid|--xuid|--clientId|accessToken|access_token|session|token)([=\s:]+)[^\s"',;]{6,}/gi, '$1$2<hidden>')
    .replace(/eyJ[\w-]{8,}\.[\w-]{8,}\.[\w-]{8,}/g, '<hidden>').replace(/Bearer\s+[\w.\-]{12,}/gi, 'Bearer <hidden>')
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '<email>').replace(/\b(?!127\.0\.0\.1\b)(?!0\.0\.0\.0\b)\d{1,3}(?:\.\d{1,3}){3}\b(?!\.\d)/g, '<ip>');
}
const readTail = (f, n = 400000) => { try { const fd = fs.openSync(f, 'r'), st = fs.fstatSync(fd), len = Math.min(st.size, n), b = Buffer.alloc(len); fs.readSync(fd, b, 0, len, st.size - len); fs.closeSync(fd); return b.toString('utf8'); } catch { return ''; } };
function errorLines(dir) { // самые важные строки последнего лога
  const txt = readTail(path.join(dir, 'logs', 'latest.log')); if (!txt) return '';
  const L = txt.split(/\r?\n/), keep = []; for (let i = 0; i < L.length; i++) if (/\/(ERROR|FATAL)\]|Exception\b|Caused by:|Failed to|Mixin apply failed|Missing or unsupported|Could not find required mod|Incompatible mod set/i.test(L[i])) { keep.push(L[i].slice(0, 300)); for (let k = 1; k <= 2 && /^\s+at /.test(L[i + k] || ''); k++) keep.push(L[i + k].slice(0, 200)); }
  return [...new Set(keep)].slice(-70).join('\n');
}
function crashHead(dir) {
  try { const cd = path.join(dir, 'crash-reports'), f = fs.readdirSync(cd).filter((x) => /^crash-.*\.txt$/.test(x)).map((x) => ({ x, t: fs.statSync(path.join(cd, x)).mtimeMs })).filter((x) => Date.now() - x.t < 14 * 864e5).sort((a, b) => b.t - a.t)[0];
    return f ? readTail(path.join(cd, f.x), 200000).split(/\r?\n/).slice(0, 60).map((l) => l.slice(0, 240)).join('\n') : ''; } catch { return ''; }
}
const folderFiles = (dir, sub, rx) => { try { return fs.readdirSync(path.join(dir, sub)).filter((n) => !n.startsWith('.') && rx.test(n) && !/^TotemSkin(-\d+)?\.zip$/.test(n)).sort(); } catch { return []; } };

// ---------- описание сборки ----------
async function report(inst, ctx = {}, signal) { // inst: { name, mc, loader, loaderVersion, dir }; ctx: { request, launcher, ram, findings }
  const { jpost, jget, MR } = C()._int, { sha1File } = require('./game')._t, dir = inst.dir;
  const mods = folderFiles(dir, 'mods', /\.jar(\.disabled)?$/i).slice(0, 400), info = new Map(); let online = true;
  try {
    const hs = new Map(); for (const n of mods) { if (signal?.aborted) throw new Error('cancelled'); try { hs.set(n, await sha1File(path.join(dir, 'mods', n))); } catch {} }
    const hashes = [...new Set(hs.values())], vers = {}; for (let i = 0; i < hashes.length; i += 100) Object.assign(vers, await jpost(`${MR}/version_files`, { hashes: hashes.slice(i, i + 100), algorithm: 'sha1' }));
    const pids = [...new Set(Object.values(vers).map((v) => v.project_id))], proj = {}; for (let i = 0; i < pids.length; i += 80) for (const p of await jget(`${MR}/projects?ids=${encodeURIComponent(JSON.stringify(pids.slice(i, i + 80)))}`)) proj[p.id] = p;
    for (const [n, h] of hs) { const v = vers[h]; if (v) info.set(n, { title: proj[v.project_id]?.title || '', slug: proj[v.project_id]?.slug || '', ver: v.version_number || '' }); }
  } catch (e) { if (signal?.aborted || e?.message === 'cancelled') throw e; online = false; }
  const on = mods.filter((n) => !/\.disabled$/i.test(n)), off = mods.filter((n) => /\.disabled$/i.test(n));
  const row = (n) => { const x = info.get(n); return `| ${n.replace(/\|/g, '/')} | ${x?.title || '?'} | ${x?.ver || ''} | ${x?.slug || ''} | ${/\.disabled$/i.test(n) ? 'выключен' : 'включён'} |`; };
  const R = (s) => redact(s), tm = Math.round(os.totalmem() / 1048576), req = String(ctx.request || '').trim().slice(0, 1500) || 'Посмотри сборку и скажи, что в ней не так и что можно улучшить.';
  const find = (ctx.findings || []).map((f) => `- [${f.level}] ${f.title}${f.detail ? ': ' + f.detail : ''}${f.files?.length ? ' (' + f.files.slice(0, 5).join(', ') + ')' : ''}`).join('\n');
  const err = errorLines(dir), crash = crashHead(dir), rp = folderFiles(dir, 'resourcepacks', /./), sp = folderFiles(dir, 'shaderpacks', /./);
  const out = [
    `# Сборка Minecraft «${inst.name}» (Totem Launcher)`, '',
    'Это автоматически собранное описание сборки Minecraft Java. Ты помогаешь её владельцу. Пиши по-русски, простыми словами, без лишней воды.', '',
    '## Задача', req, '',
    '## Как отвечать',
    'Сначала объясни своими словами, что происходит и что ты предлагаешь. Если сборку нужно ИЗМЕНИТЬ, в самом конце ответа добавь ровно один блок такого вида (лаунчер сам его прочитает и покажет игроку список действий с галочками):', '',
    '```totem-patch', '{"ops":[', '  {"op":"add","type":"mod","slug":"sodium","why":"ускоряет игру"},', '  {"op":"remove","file":"имя-файла.jar","why":"конфликтует с другим модом"},', '  {"op":"disable","file":"имя-файла.jar","why":"проверить, не он ли роняет игру"},', '  {"op":"enable","file":"имя-файла.jar.disabled","why":""},', '  {"op":"set_ram","mb":6144,"why":"сборка тяжёлая"}', ']}', '```', '',
    `Правила: до ${MAX_OPS} действий; add берёт проект с Modrinth (slug или id, type: mod, resourcepack или shader), лаунчер сам найдёт версию под Minecraft ${inst.mc} и загрузчик «${inst.loader}» и добавит нужные зависимости; remove, disable и enable принимают ТОЧНОЕ имя файла из таблицы модов ниже; set_ram задаёт память игры в МБ (от 1024). Других действий лаунчер не выполняет. Не выдумывай slug: если не уверен, что мод существует, скажи об этом словами. Если менять ничего не нужно, блок не добавляй.`, '',
    '## Сборка', `- Minecraft: ${inst.mc}`, `- Загрузчик: ${inst.loader}${inst.loaderVersion ? ' ' + inst.loaderVersion : ''}`, `- Лаунчер: Totem Launcher ${ctx.launcher || ''}`.trimEnd(), `- Компьютер: ${process.platform}, ОЗУ ${tm} МБ, игре выделено ${ctx.ram || '?'} МБ`, '',
    `## Моды (включено: ${on.length}, выключено: ${off.length})`, mods.length ? ['| Файл | Мод | Версия | Slug на Modrinth | Состояние |', '|---|---|---|---|---|', ...mods.map(row)].join('\n') : 'Модов нет.', online ? '' : '\n(Нет интернета: названия и slug модов определить не удалось, есть только имена файлов.)', '',
    `## Ресурс-паки: ${rp.length ? rp.join(', ') : 'нет'}`, `## Шейдеры: ${sp.length ? sp.join(', ') : 'нет'}`, '',
    '## Проверка сборки лаунчером', find || 'Замечаний нет.', '',
    '## Ошибки из последнего лога (latest.log)', err ? '```\n' + R(err) + '\n```' : 'Ошибок в логе не найдено (или игра ещё не запускалась).', '',
    '## Краш-репорт (начало, если был)', crash ? '```\n' + R(crash) + '\n```' : 'Свежих краш-репортов нет.', '',
  ];
  let text = R(out.join('\n')); if (text.length > 70000) text = text.slice(0, 70000) + '\n\n(описание обрезано)';
  return { text, mods: mods.length, chars: text.length };
}

// ---------- ответ нейросети ----------
function parsePatch(answer) {
  const s = String(answer ?? '').slice(0, 200000), errors = [];
  let raw = null; const fence = [...s.matchAll(/```[ \t]*(?:totem-patch|json)?[ \t]*\r?\n([\s\S]*?)```/gi)].map((m) => m[1]);
  for (const f of fence.reverse()) { try { const j = JSON.parse(f.trim()); if (j && Array.isArray(j.ops)) { raw = j.ops; break; } if (Array.isArray(j)) { raw = j; break; } } catch {} }
  if (!raw) { try { const j = JSON.parse(s.trim()); raw = Array.isArray(j) ? j : Array.isArray(j?.ops) ? j.ops : null; } catch {} }
  if (!raw) return { ok: false, ops: [], errors: ['В ответе не найден блок totem-patch. Попросите нейросеть добавить его в конце (формат описан в начале отчёта).'] };
  const ops = []; if (raw.length > MAX_OPS) errors.push(`Действий больше ${MAX_OPS}: взяты первые ${MAX_OPS}`);
  for (const o of raw.slice(0, MAX_OPS)) {
    const why = typeof o?.why === 'string' ? o.why.slice(0, 200) : '', op = String(o?.op || '');
    if (op === 'add') { const type = String(o.type || 'mod'), slug = String(o.slug || o.id || ''); if (!TYPES[type] || !SLUG.test(slug)) { errors.push('Пропущено add: ' + JSON.stringify(o).slice(0, 80)); continue; } ops.push({ op, type, slug, why }); }
    else if (['remove', 'disable', 'enable'].includes(op)) { const f = String(o.file || ''); if (!f || f !== path.basename(f) || f.startsWith('.') || !/\.jar(\.disabled)?$/i.test(f)) { errors.push(`Пропущено ${op}: недопустимое имя файла`); continue; } ops.push({ op, file: f, why }); }
    else if (op === 'set_ram') { const mb = Math.round(+o.mb); if (!(mb >= 1024 && mb <= 65536)) { errors.push('Пропущено set_ram: память от 1024 МБ'); continue; } ops.push({ op, mb, why }); }
    else errors.push('Неизвестное действие пропущено: ' + op.slice(0, 30));
  }
  return { ok: ops.length > 0, ops, errors };
}

// превращаем действия в понятный игроку список; ничего не меняет
async function plan(inst, ops, maxRam = 65536) {
  const Cat = C(), items = [];
  for (const o of ops) {
    const it = { ...o, ok: true, label: '', detail: o.why || '', warn: '' };
    if (o.op === 'add') {
      it.label = `Добавить ${{ mod: 'мод', resourcepack: 'ресурс-пак', shader: 'шейдер' }[o.type]}: ${o.slug}`;
      if (o.type !== 'resourcepack' && inst.loader === 'vanilla') { it.ok = false; it.warn = 'В сборке Vanilla нельзя ставить моды и шейдеры'; }
      else { try { const p = await Cat.plan({ src: 'mr', id: o.slug, type: o.type, mc: inst.mc, loader: inst.loader }); it.label = `Добавить ${{ mod: 'мод', resourcepack: 'ресурс-пак', shader: 'шейдер' }[o.type]}: ${p.title} ${p.version}`; if (p.warn) it.warn = p.warn; if (p.deps?.length) it.detail = (it.detail ? it.detail + '. ' : '') + 'Зависимости: ' + p.deps.map((d) => d.title).join(', '); } catch (e) { it.ok = false; it.warn = /404|not found/i.test(e.message) ? 'Проект не найден на Modrinth' : e.message; } }
    } else if (o.op === 'set_ram') { it.label = `Память для игры: ${o.mb} МБ (общая настройка лаунчера)`; if (o.mb > maxRam) { it.ok = false; it.warn = `Больше доступной памяти (${maxRam} МБ)`; } }
    else { const f = path.join(inst.dir, 'mods', o.file); const has = fs.existsSync(f); const verb = { remove: 'Удалить мод', disable: 'Выключить мод', enable: 'Включить мод' }[o.op]; it.label = `${verb}: ${o.file}`;
      if (!has) { it.ok = false; it.warn = 'Такого файла нет в папке модов'; } else if (o.op === 'enable' && !/\.disabled$/i.test(o.file)) { it.ok = false; it.warn = 'Мод и так включён'; } else if (o.op === 'disable' && /\.disabled$/i.test(o.file)) { it.ok = false; it.warn = 'Мод и так выключен'; } }
    items.push(it);
  }
  LAST.set(inst.id, { items, dir: inst.dir });
  return items.map(({ op, label, detail, warn, ok }, n) => ({ n, op, label, detail, warn, ok }));
}

// pick — номера пунктов, которые оставил игрок; setRam — функция лаунчера для настройки памяти
async function apply(inst, pick, { setRam, cb = () => {}, signal } = {}) {
  const st = LAST.get(inst.id); if (!st || st.dir !== inst.dir) throw new Error('Сначала разберите ответ нейросети');
  const items = pick.map((n) => st.items[n]).filter((x) => x && x.ok), done = [], warnings = [], bdir = path.join(inst.dir, BACKUP, 'ai-' + new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14));
  const moveAway = (rel) => { fs.mkdirSync(bdir, { recursive: true }); fs.renameSync(path.join(inst.dir, rel), path.join(bdir, path.basename(rel))); };
  for (const it of items) {
    if (signal?.aborted) throw new Error('cancelled');
    try {
      if (it.op === 'add') { await C().install({ src: 'mr', id: it.slug, type: it.type, mc: inst.mc, loader: inst.loader, deps: true }, inst.dir, cb, signal); }
      else if (it.op === 'remove') moveAway(path.join('mods', it.file));
      else if (it.op === 'disable') fs.renameSync(path.join(inst.dir, 'mods', it.file), path.join(inst.dir, 'mods', it.file + '.disabled'));
      else if (it.op === 'enable') fs.renameSync(path.join(inst.dir, 'mods', it.file), path.join(inst.dir, 'mods', it.file.replace(/\.disabled$/i, '')));
      else if (it.op === 'set_ram') { if (!setRam) throw new Error('недоступно'); setRam(it.mb); }
      done.push(it.label);
    } catch (e) { if (signal?.aborted || e?.message === 'cancelled') throw e; warnings.push(`${it.label}: ${e.message}`); }
  }
  LAST.delete(inst.id);
  return { applied: done.length, done, warnings, backup: fs.existsSync(bdir) ? path.relative(inst.dir, bdir) : '' };
}
module.exports = { redact, report, parsePatch, plan, apply, MAX_OPS, _last: LAST };

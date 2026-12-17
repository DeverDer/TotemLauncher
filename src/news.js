// Новости Minecraft для главной страницы.
// Источники: официальные данные лаунчера Mojang (те же, что показывает оригинальный лаунчер) и RSS-ленты сайтов о Minecraft (см. news-feeds.js):
//   /news.json            — новости с сайта minecraft.net (картинка, заголовок, текст, дата, ссылка)
//   /v2/javaPatchNotes.json — списки изменений Java Edition (релизы и свежие снапшоты), подробный текст по contentPath
// Все данные приводятся к одному виду, HTML очищается (оставляем только безопасные теги), картинки — только с известных хостов.
// Перевод на русский (необязательный, настройка newsRu): заголовки/описания и текст новости отправляются в Google Translate;
// если перевод не получился — остаётся оригинал, и позже перевод повторяется. Переведённое кэшируется на диске (news-translate-v2.json).
const crypto = require('crypto'), fs = require('fs'), path = require('path');
const Feeds = require('./news-feeds');

const BASE = 'https://launchercontent.mojang.com';
const UA = { 'User-Agent': 'TotemLauncher', Accept: 'application/json,text/html,*/*' };
const IMG_RE = /^(launchercontent\.mojang\.com|(www\.)?minecraft\.net|[\w-]+\.minecraft\.net)$/;
const NID = /^n[0-9a-f]{12}$/;
const MAX_ITEMS = 400, FIRST_PAGE = 15;
// картинки из RSS-лент приходят с разных CDN: хосты, замеченные в проверенных (https, не IP) записях, разрешаются для показа в окне лаунчера
const DYN = new Set();
const imageHostAllowed = (h) => IMG_RE.test(h) || DYN.has(String(h).toLowerCase());

// для автотестов и скриншотов: свой сервер вместо Mojang (только из исходников, только 127.0.0.1)
const testBase = () => { const b = process.env.TOTEM_NEWS_BASE; return b && !process.env.TOTEM_PACKAGED && /^http:\/\/127\.0\.0\.1:\d{2,5}$/.test(b) ? b : ''; };

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', laquo: '«', raquo: '»', ndash: '–', mdash: '—', hellip: '…', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”' };
const decode = (s) => String(s).replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
  if (e[0] === '#') { const n = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : ''; }
  return ENT[e.toLowerCase()] ?? m;
});
const escH = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const plain = (s) => decode(String(s ?? '').replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
const sha = (s) => crypto.createHash('sha1').update(String(s)).digest('hex');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function create({ dir, log = () => {}, online = async () => true, translateOn = () => true, base, trUrl, trWait, feeds } = {}) {
  const TB = base === undefined ? testBase() : base;          // тестовый сервер (если задан)
  const ROOT = TB || BASE;
  const FEEDS = (feeds !== undefined ? feeds : TB ? [] : Feeds.SOURCES); // в автотестах с подменой Mojang ленты сайтов не трогаем
  const TR_URL = trUrl || 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=ru&dt=t';
  const imgOk = (u) => { try { const x = new URL(u); if (TB && x.origin === new URL(TB).origin) return true; return x.protocol === 'https:' && !x.username && !x.password && !x.port && imageHostAllowed(x.hostname) && x.href.length < 800; } catch { return false; } };
  const dynImg = (u, from) => { const h = Feeds.publicHttps(u, from); if (!h) return ''; const host = new URL(h).hostname.toLowerCase(); if (!DYN.has(host)) { if (DYN.size >= 300) return ''; DYN.add(host); } return h; };
  const absUrl = (u, from = ROOT) => { try { u = String(u || '').trim(); if (!u) return ''; if (TB && /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(u) && u.length < 400000) return u; const x = new URL(u, from.endsWith('/') ? from : from + '/'); return imgOk(x.href) ? x.href : ''; } catch { return ''; } };
  const webOk = (u, hosts) => { try { const x = new URL(String(u)); if (TB && x.origin === new URL(TB).origin) return x.href; return x.protocol === 'https:' && (hosts || /(^|\.)(minecraft\.net|mojang\.com)$/).test(x.hostname) && !x.username && !x.port ? x.href : ''; } catch { return ''; } };

  // ---------- сеть ----------
  async function get(url, signal) {
    let last;
    for (let a = 1; a <= 2; a++) {
      try {
        const r = await fetch(url, { headers: UA, signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(15000)]) : AbortSignal.timeout(15000) });
        if (!r.ok) throw Object.assign(new Error('HTTP ' + r.status), { http: r.status });
        const t = await r.text(); if (t.length > 6e6) throw new Error('слишком большой ответ'); return t;
      } catch (e) { last = e; if (signal?.aborted) throw e; if (e.http && e.http < 500 && e.http !== 429) break; await sleep(400 * a); }
    }
    throw last;
  }
  const getJson = async (url) => JSON.parse(await get(url));

  // ---------- перевод ----------
  // Каждый запрос к Google возвращает пары [перевод, исходный фрагмент]. По исходным фрагментам мы точно знаем, какому из отправленных
  // текстов принадлежит каждый кусок перевода (раньше строки считались по числу «\n», и при слиянии/разбиении строк переводы
  // «съезжали» на соседние новости и навсегда оседали в кэше). Не сошлось - переводим тексты по одному. Лимиты Google (429) переждём.
  const trFile = dir ? path.join(dir, 'news-translate-v2.json') : null; // v2: старый кэш мог содержать перепутанные строки - не используем
  let trMem = null, trTimer = 0, trGate = Promise.resolve();
  const MINGAP = trUrl ? 0 : 300, TRWAIT = trWait || 900, MAXU = 3500;
  const trLoad = () => { if (trMem) return trMem; trMem = {}; try { const j = JSON.parse(fs.readFileSync(trFile, 'utf8')); if (j && typeof j === 'object') trMem = j; } catch {} if (dir) { try { fs.rmSync(path.join(dir, 'news-translate.json'), { force: true }); } catch {} } return trMem; };
  const trSave = () => { if (!trFile) return; clearTimeout(trTimer); trTimer = setTimeout(() => { try { const m = trLoad(), k = Object.keys(m); if (k.length > 4000) for (const x of k.slice(0, k.length - 3000)) delete m[x]; fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(trFile + '.tmp', JSON.stringify(m)); fs.renameSync(trFile + '.tmp', trFile); } catch {} }, 1000); trTimer.unref?.(); };
  const latin = (s) => /[A-Za-z]{3}/.test(s) && !/[А-Яа-яЁё]{3}/.test(s);
  const gap = () => { const p = trGate.then(() => sleep(MINGAP)); trGate = p.catch(() => {}); return p; }; // между запросами к Google пауза: так реже получаем 429
  // один запрос: массив пар [перевод, оригинал]; 429/5xx/сеть повторяем с нарастающей паузой
  async function gtxPairs(text) {
    let wait = TRWAIT;
    for (let a = 1; ; a++) {
      await gap();
      try {
        const r = await fetch(TR_URL, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': UA['User-Agent'] }, body: 'q=' + encodeURIComponent(text), signal: AbortSignal.timeout(12000) });
        if (r.status === 429 || r.status >= 500) { const ra = Number(r.headers.get('retry-after')); throw Object.assign(new Error('translate HTTP ' + r.status), { retry: true, after: ra > 0 ? Math.min(ra * 1000, 20000) : 0 }); }
        if (!r.ok) throw new Error('translate HTTP ' + r.status);
        const j = await r.json(); if (!Array.isArray(j) || !Array.isArray(j[0])) throw new Error('translate: неожиданный ответ');
        return j[0].filter((p) => Array.isArray(p) && (p[0] != null || p[1] != null)); // записи без текста (транслитерация и т. п.) пропускаем
      } catch (e) { if (a >= 4 || !(e.retry || e.name === 'TimeoutError' || e instanceof TypeError)) throw e; await sleep(e.after || wait); wait *= 2; }
    }
  }
  const tidyTr = (v) => String(v || '').replace(/\s+/g, ' ').trim();
  // раскладывает пары по отправленным текстам; null, если фрагменты не совпали с тем, что отправляли (тогда переводим по одному)
  function align(texts, pairs) {
    const text = texts.join('\n'), cmap = []; let comp = '';
    for (let k = 0; k < text.length; k++) if (!/\s/.test(text[k])) { cmap.push(k); comp += text[k]; }
    const starts = []; let o = 0; for (const t of texts) { starts.push(o); o += t.length + 1; }
    const lineOf = (k) => { let lo = 0, hi = starts.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (starts[m] <= k) lo = m; else hi = m - 1; } return lo; };
    const res = texts.map(() => ''); let pos = 0;
    for (const p of pairs) {
      if (typeof p[0] !== 'string' || typeof p[1] !== 'string') return null;
      const src = p[1].replace(/\s+/g, ''); if (!src) continue;
      if (comp.substr(pos, src.length) !== src) return null;
      const l = lineOf(cmap[pos]); if (l !== lineOf(cmap[pos + src.length - 1])) return null; // кусок захватил две строки - не знаем, как их разделить
      res[l] += ' ' + p[0]; pos += src.length;
    }
    if (pos !== comp.length) return null;
    const out = res.map(tidyTr); return out.every(Boolean) ? out : null;
  }
  async function trBatch(texts) {
    if (texts.length > 1) { const r = align(texts, await gtxPairs(texts.join('\n'))); if (r) return r; log('news translate: фрагменты не сопоставились, перевожу по одному'); }
    const out = []; for (const t of texts) { const r = tidyTr((await gtxPairs(t)).map((p) => p[0] || '').join(' ')); out.push(r || null); }
    return out;
  }
  const splitLong = (s) => { // слишком длинную строку режем по предложениям: Google принимает ограниченный объём
    if (s.length <= MAXU) return [s]; const out = []; let cur = '';
    for (const p of s.split(/(?<=[.!?…])\s+/)) { cur = cur ? cur + ' ' + p : p; if (cur.length > MAXU) { out.push(cur.slice(0, MAXU)); cur = cur.slice(MAXU); } else if (cur.length > MAXU * .7) { out.push(cur); cur = ''; } }
    if (cur) out.push(cur); return out;
  };
  // перевод списка строк (по одной на строку); не получилось - null на месте строки (в кэш попадают только целиком переведённые строки)
  async function trLines(lines, maxChars = 60000) {
    const mem = trLoad(), out = new Array(lines.length).fill(null), units = []; let chars = 0;
    lines.forEach((s, i) => { if (!latin(s)) { out[i] = s; return; } const k = sha(s); if (mem[k]) { out[i] = mem[k]; return; } if ((chars += s.length) <= maxChars) units.push({ i, parts: splitLong(s), res: [] }); });
    const flat = []; for (const u of units) u.parts.forEach((t, j) => flat.push({ u, j, t }));
    for (let p = 0; p < flat.length;) {
      let q = p, len = 0; while (q < flat.length && q - p < 40 && len + flat[q].t.length < 3800) { len += flat[q].t.length + 1; q++; } if (q === p) q = p + 1;
      const batch = flat.slice(p, q); p = q;
      try { const res = await trBatch(batch.map((b) => b.t)); batch.forEach((b, n) => { b.u.res[b.j] = res[n]; }); }
      catch (e) { log('news translate: ' + e.message); break; } // лимит или сеть: остальное переведём в следующий раз
    }
    for (const u of units) { if (u.parts.every((_, j) => u.res[j])) { const v = tidyTr(u.res.join(' ')); if (v) { out[u.i] = v; mem[sha(lines[u.i])] = v; } } }
    trSave(); return out;
  }

  // ---------- очистка HTML ----------
  const TAGMAP = { h1: 'h3', h2: 'h3', h3: 'h4', h4: 'h4', h5: 'h4', h6: 'h4', p: 'p', div: 'p', section: 'p', article: 'p', ul: 'ul', ol: 'ol', li: 'li', strong: 'b', b: 'b', em: 'i', i: 'i', code: 'code', blockquote: 'blockquote', pre: 'pre' };
  function sanitize(html, loose) { // loose — текст из RSS: картинки с любых проверенных https-адресов (хост запоминается)
    html = String(html || '').slice(0, 500000).replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style|iframe|object|svg|noscript|template)\b[\s\S]*?<\/\1\s*>/gi, '');
    const toks = [], imgs = [], stack = [], re = /<(\/?)([a-zA-Z][a-zA-Z0-9]*)\b([^>]*)>|([^<]+)|</g;
    let m;
    while ((m = re.exec(html))) {
      if (m[4] !== undefined) { const t = decode(m[4]).replace(/\s+/g, ' '); if (t.trim()) toks.push({ x: t }); continue; }
      if (!m[2]) continue;
      const name = m[2].toLowerCase(), close = m[1] === '/';
      if (name === 'img' && !close) { const s = /\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(m[3]), raw = decode(s ? s[1] ?? s[2] ?? s[3] ?? '' : ''), u = absUrl(raw) || (loose ? dynImg(raw) : ''); if (u && !imgs.includes(u)) imgs.push(u); continue; }
      if (name === 'br' || name === 'hr') { if (!close) toks.push({ v: name }); continue; }
      const tag = TAGMAP[name]; if (!tag) continue;
      if (!close) { stack.push(tag); toks.push({ o: tag }); }
      else { const k = stack.lastIndexOf(tag); if (k < 0) continue; while (stack.length > k) toks.push({ c: stack.pop() }); }
    }
    while (stack.length) toks.push({ c: stack.pop() });
    return { toks, imgs };
  }
  const serialize = (toks) => toks.map((t) => (t.x !== undefined ? escH(t.x) : t.o ? `<${t.o}>` : t.c ? `</${t.c}>` : `<${t.v}>`)).join('')
    .replace(/<(p|li|h3|h4|b|i|blockquote)>\s*<\/\1>/g, '').replace(/<(p|li|h3|h4|b|i|blockquote)>\s*<\/\1>/g, '');

  // ---------- список ----------
  let items = [], byId = new Map(), listAt = 0, inflight = null;
  const bodyCache = new Map();
  const mk = (key, o) => ({ id: 'n' + sha(key).slice(0, 12), images: [], url: '', desc: '', site: '', ...o });
  const slug = (u) => { try { return new URL(u).pathname.replace(/\/+$/, '').split('/').pop().toLowerCase(); } catch { return ''; } };

  function fromNews(j) {
    const out = [];
    for (const e of Array.isArray(j?.entries) ? j.entries : []) {
      try {
        const title = plain(e.title), date = Date.parse(e.date);
        if (!title || !Number.isFinite(date)) continue;
        if (/dungeons|legends|bedrock|education|marketplace|launcher/i.test(String(e.category || '') + ' ' + [].concat(e.tag || []).join(' '))) continue;
        const imgs = [e.newsPageImage?.url, e.playPageImage?.url].map((u) => absUrl(u)).filter(Boolean).filter((u, i, a) => a.indexOf(u) === i);
        out.push(mk('news:' + (e.id || title + date), { title, desc: plain(e.text).slice(0, 500), date, tag: 'news', src: 'news', images: imgs.slice(0, 1), url: webOk(e.readMoreLink), _text: plain(e.text) }));
      } catch {}
    }
    return out;
  }
  function fromPatch(j) {
    const rel = [], snap = [];
    for (const e of Array.isArray(j?.entries) ? j.entries : []) {
      try {
        const date = Date.parse(e.date), ver = plain(e.version), type = e.type === 'snapshot' ? 'snapshot' : e.type === 'release' ? 'release' : '';
        if (!type || !Number.isFinite(date)) continue;
        const title = plain(e.title) || `Minecraft: Java Edition ${ver}`;
        const img = absUrl(e.image?.url);
        const it = mk('patch:' + (e.id || ver || title), { title, desc: plain(e.shortText).slice(0, 500) || (type === 'release' ? `Список изменений Minecraft ${ver}.` : `Снапшот ${ver}: что нового и что исправлено.`), date, tag: type, src: 'patch', images: img ? [img] : [], _path: String(e.contentPath || ''), _body: typeof e.body === 'string' ? e.body : '', _ver: ver });
        (type === 'release' ? rel : snap).push(it);
      } catch {}
    }
    const last = rel.reduce((m, x) => Math.max(m, x.date), 0); // снапшоты показываем только новее последнего релиза: старые — шум
    return [...rel, ...snap.filter((x) => x.date > last)];
  }
  const tidy = (s) => String(s || '').replace(/\s*The (?:post|article) .{0,300}? appeared first on .{0,120}$/i, '').trim(); // хвост WordPress-лент: «The post … appeared first on …»
  function fromFeed(src, xml) {
    const out = [], now = Date.now(), maxAge = (src.days || 180) * 864e5;
    for (const e of Feeds.parseFeed(xml, 60)) {
      try {
        const title = plain(e.title), date = e.date;
        if (!title || !Number.isFinite(date) || date > now + 864e5 || now - date > maxAge || Feeds.SPAM.test(title)) continue;
        const url = webOk(TB && String(e.link).startsWith(TB + '/') ? e.link : Feeds.publicHttps(e.link), src.hosts); if (!url) continue;
        const desc = tidy(plain(e.summary || e.html)).slice(0, 500), img = e.image ? (absUrl(e.image) || dynImg(e.image, url)) : '';
        out.push(mk('feed:' + src.id + ':' + url, { title, desc, date, tag: src.tag, site: src.site, src: 'feed', images: img ? [img] : [], url, _html: tidy(e.html || e.summary || '') }));
        if (out.length >= (src.max || 20)) break;
      } catch {}
    }
    return out;
  }
  async function build() {
    const feedP = Promise.allSettled(FEEDS.map(async (s) => fromFeed(s, await get(s.url, AbortSignal.timeout(9000)))));
    const [a, b] = await Promise.allSettled([getJson(ROOT + '/news.json'), getJson(ROOT + '/v2/javaPatchNotes.json')]);
    if (a.status === 'rejected') log('news.json: ' + a.reason?.message);
    if (b.status === 'rejected') log('javaPatchNotes: ' + b.reason?.message);
    const fr = await feedP; fr.forEach((r, i) => { if (r.status === 'rejected') log(`news feed ${FEEDS[i].id}: ${r.reason?.message}`); });
    const feedItems = fr.flatMap((r) => (r.status === 'fulfilled' ? r.value : []));
    if (a.status === 'rejected' && b.status === 'rejected' && !feedItems.length) throw a.reason;
    let all = [...(a.status === 'fulfilled' ? fromNews(a.value) : []), ...(b.status === 'fulfilled' ? fromPatch(b.value) : []), ...feedItems];
    // одна и та же статья может быть и новостью, и списком изменений: оставляем запись с подробным текстом
    const seen = new Map(); all = all.sort((x, y) => y.date - x.date).filter((x) => { const k = x.src === 'news' && x.url ? slug(x.url) : ''; if (k && seen.has(k)) return false; if (k) seen.set(k, 1); return true; });
    const seenUrl = new Set(); all = all.filter((x) => { if (!x.url) return true; if (seenUrl.has(x.url)) return false; seenUrl.add(x.url); return true; });
    return Feeds.diversify(all).slice(0, MAX_ITEMS); // рубрики и сайты чередуются: не сплошные снапшоты
  }
  const pub = (x) => ({ id: x.id, title: x.title, desc: x.desc, date: x.date, tag: x.tag, site: x.site || '', images: x.images, url: x.url });

  async function list(force) {
    if (!force && items.length && Date.now() - listAt < 60000) return { ok: true, items: items.map(pub), at: listAt };
    if (inflight) return inflight;
    inflight = (async () => {
      try {
        const next = await build();
        if (!next.length) throw new Error('Новостей не найдено');
        const old = byId, keep = translateOn(); items = next.map((x) => { const o = old.get(x.id); if (o?._imgsDone) Object.assign(x, { images: o.images, _imgsDone: 1, _bp: o._bp }); return keep && o && o._tr ? Object.assign(x, { title: o.title, desc: o.desc, _tr: 1 }) : x; });
        byId = new Map(items.map((x) => [x.id, x])); listAt = Date.now();
        if (translateOn()) await Promise.race([tr(items.slice(0, FIRST_PAGE).map((x) => x.id)), sleep(6000)]).catch(() => {});
        return { ok: true, items: items.map(pub), at: listAt };
      } catch (e) {
        log('news list: ' + e.message);
        return { ok: false, offline: !(await online().catch(() => false)), error: e.message };
      } finally { inflight = null; }
    })();
    return inflight;
  }
  // перевод заголовков и описаний нужных новостей; возвращает {id: {title, desc}} для всех переведённых
  async function tr(ids) {
    if (!translateOn()) return {};
    const need = ids.map((id) => byId.get(id)).filter((x) => x && !x._tr);
    if (need.length) {
      const lines = need.flatMap((x) => [x.title, x.desc || '']), res = await trLines(lines.map((s) => s.replace(/\s+/g, ' ')), 30000);
      need.forEach((x, i) => { const t = res[i * 2], d = res[i * 2 + 1]; if (t) x.title = t; if (d) x.desc = d; if (t && (d || !x.desc)) x._tr = 1; }); // готовой считаем новость, у которой переведено и то и другое; иначе доберём при следующем запросе
    }
    const out = {}; for (const id of ids) { const x = byId.get(id); if (x?._tr) out[id] = { title: x.title, desc: x.desc }; } return out;
  }

  // ---------- подробности ----------
  // текст списка изменений: загружается один раз, дальше берётся из памяти (и для картинок ленты, и для окна подробностей)
  const bodyOf = (x) => x._bp || (x._bp = (async () => {
    let html = x._body;
    if (!html && x._path) {
      const p = x._path.replace(/^\/+/, ''), cand = [...new Set([ROOT + '/' + p, ROOT + '/v2/' + p])];
      for (const u of cand) { try { const t = await get(u); let j = null; try { j = JSON.parse(t); } catch {} html = j && typeof j === 'object' ? j.body || j.content || j.html || j.text || '' : t; if (html) break; } catch (e) { log('patch body: ' + e.message); } }
    }
    if (!html) throw new Error('Не удалось загрузить подробности');
    return sanitize(html);
  })().catch((e) => { x._bp = null; throw e; }));
  // фото из текста списков изменений для карусели в ленте (до 5 фото на новость), по 3 запроса одновременно
  async function imgs(ids) {
    const need = ids.map((id) => byId.get(id)).filter((x) => x && x.src === 'patch' && !x._imgsDone); let k = 0;
    await Promise.all(Array.from({ length: Math.min(3, need.length) }, async () => { while (k < need.length) { const x = need[k++]; try { const { imgs: im } = await bodyOf(x); x.images = [...x.images, ...im.filter((u) => !x.images.includes(u))].slice(0, 5); x._imgsDone = 1; } catch {} } }));
    const out = {}; for (const id of ids) { const x = byId.get(id); if (x && x.images.length > 1) out[id] = x.images; } return out;
  }
  async function item(id) {
    const x = byId.get(id); if (!x) return { ok: false, error: 'Новость не найдена: обновите список' };
    const key = id + (translateOn() ? ':ru' : ':en'); if (bodyCache.has(key)) return bodyCache.get(key);
    try {
      let toks = [], imgs = [];
      if (x.src === 'patch') {
        const b = await bodyOf(x); toks = JSON.parse(JSON.stringify(b.toks)); imgs = b.imgs; // копия: перевод меняет текст
      } else if (x.src === 'feed') {
        const s = sanitize(x._html, true); toks = s.toks; imgs = s.imgs;
        if (!toks.some((k) => k.x !== undefined && k.x.trim().length > 20)) toks = x.desc ? [{ o: 'p' }, { x: x.desc }, { c: 'p' }] : [];
      } else {
        toks = plain(x._text) ? [{ o: 'p' }, { x: plain(x._text) }, { c: 'p' }] : [];
      }
      let partial = false;
      if (translateOn()) {
        const at = []; toks.forEach((t, i) => { if (t.x !== undefined && latin(t.x)) at.push(i); });
        const res = await trLines(at.map((i) => toks[i].x)); at.forEach((i, n) => { if (res[n]) toks[i].x = res[n]; else partial = true; });
      }
      const r = { ok: true, html: serialize(toks), images: [...x.images, ...imgs.filter((u) => !x.images.includes(u))].slice(0, 12), url: x.url };
      if (!partial) bodyCache.set(key, r); if (bodyCache.size > 40) bodyCache.delete(bodyCache.keys().next().value);
      return r;
    } catch (e) { return { ok: false, error: e.message, offline: !(await online().catch(() => false)) }; }
  }

  return { list, tr, item, imgs };
}
module.exports = { create, testBase, sanitizeHost: (h) => IMG_RE.test(h), imageHostAllowed, NID, _t: { decode, plain, IMG_RE, Feeds } };

'use strict';
// Часть интерфейса (раньше всё лежало в одном app.js на 130 КБ). Цвет темы, Ely.by, каталог Modrinth/CurseForge, выбор сборки сверху.
// Скрипты подключаются по порядку в main.html и делят общую область видимости: порядок менять нельзя.
// ---------- цвет темы: пресеты + свой цвет, применяется сразу, сохраняется с задержкой ----------
const drawThm = () => { const h0 = Theme.clamp(window.THEME_H ?? SET.themeHue ?? Theme.DEF), s0 = window.THEME_S ?? SET.themeSat ?? 1; // только показывает текущий цвет, сам цвет применяют theme.js и setTheme
  const on = Theme.PRESETS.find(([, h, sv]) => (sv === 0 ? s0 < 0.05 : s0 >= 0.05 && h === h0));
  $('thm').innerHTML = Theme.PRESETS.map(([n, h, sv]) => `<button class="chip thp${on && on[0] === n ? ' on' : ''}" data-h=${h} data-s=${sv} style="--sh:${h};--ss:${sv}"><i></i>${n}</button>`).join(''); $('thc').value = Theme.hueToHex(h0); };
let thmT = 0, thmSeq = 0;
const saveTheme = (h, sv, now) => { clearTimeout(thmT); const seq = ++thmSeq; const go = async () => { const r = await totem.setSettings({ themeHue: h, themeSat: sv }); if (seq !== thmSeq) return; if (!r.ok) { toast(r.error || 'Не удалось сохранить тему', 1); Theme.apply(SET.themeHue ?? Theme.DEF, SET.themeSat ?? 1); drawThm(); return; } SET.themeHue = h; SET.themeSat = sv; }; if (now) go(); else thmT = setTimeout(go, 350); };
const setTheme = (h, sv = 1, now = true) => { h = Theme.clamp(h); Theme.apply(h, sv); drawThm(); saveTheme(h, sv, now); };
$('thm').onclick = (e) => { const b = e.target.closest('.thp'); if (!b) return; setTheme(+b.dataset.h, +b.dataset.s); };
$('thc').oninput = () => { const h = Theme.hexToHue($('thc').value); Theme.apply(h, 1); document.querySelectorAll('#thm .thp').forEach((b) => b.classList.remove('on')); saveTheme(h, 1, false); };
$('thc').onchange = () => setTheme(Theme.hexToHue($('thc').value), 1);
$('thr').onclick = () => { setTheme(Theme.DEF, 1); toast('Тема сброшена на фиолетовую'); };
$('bgp').onclick = async (e) => {
  if (e.target.closest('#bgadd')) { const r = await totem.bgPick(); if (r.cancelled) return; if (!r.ok) return toast(r.error || 'Не удалось выбрать фон', 1); SET.bgCustomUrl = r.url; SET.bgHome = 'custom'; applyUi(); drawBgp(); toast('Свой фон установлен'); return; }
  if (e.target.closest('[data-del]')) { if (!(await ask('Удалить свой фон?', 'Удалить'))) return; const r = await totem.bgClear(); if (!r.ok) return toast(r.error, 1); SET.bgCustomUrl = ''; if (SET.bgHome === 'custom') SET.bgHome = 'portal'; applyUi(); drawBgp(); return; }
  const b = e.target.closest('[data-b]'); if (!b) return; const r = await totem.setSettings({ bgHome: b.dataset.b }); if (!r.ok) return toast(r.error, 1); SET.bgHome = b.dataset.b; applyUi(); drawBgp(); toast('Фон главного меню изменён'); };
let SH = [], SHV = [], shq = '', shd = '', lbi = -1;
const fmtDate = (t) => new Date(t).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const localDay = (t) => { const d = new Date(t), p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
const io = new IntersectionObserver((es) => es.forEach(async (e) => { if (!e.isIntersecting) return; io.unobserve(e.target); const u = await totem.shotsThumb(e.target.dataset.r); if (u) e.target.src = u; }), { root: $('shbody'), rootMargin: '240px' });
const drawShots = () => { const q = shq.trim().toLowerCase(); SHV = SH.filter((s) => (!q || s.name.toLowerCase().includes(q) || fmtDate(s.mtime).toLowerCase().includes(q) || localDay(s.mtime).includes(q)) && (!shd || localDay(s.mtime) === shd));
  $('sg').innerHTML = SHV.map((s, i) => `<div class=shc style="animation-delay:${Math.min(i, 10) * 30}ms"><div class=sht data-a=view data-i=${i}><img data-r="${esc(s.rel)}" alt=""></div><div class=shn title="${esc(s.name)}">${esc(s.name)}</div><div class=mut style="font-size:12px">${fmtDate(s.mtime)} · ${esc(s.src)}</div>
    <div class=ska><button class="btn ghost sm" data-a=ren data-i=${i} title="Переименовать">${ic('pen')}</button><button class="btn ghost sm" data-a=sv data-i=${i} title="Скачать">${ic('dl')}</button><button class="btn ghost sm" data-a=fl data-i=${i} title="Показать в папке">${ic('folder')}</button><button class="btn red sm" data-a=rm data-i=${i} title="Удалить">${ic('trash')}</button></div></div>`).join('') || '<p class=empty>Скриншотов нет. В игре они делаются клавишей F2.</p>';
  $('sg').querySelectorAll('img[data-r]').forEach((im) => io.observe(im)); };
const loadShots = async () => { const r = await totem.shotsList(); SH = r.ok ? r.r : []; drawShots(); };
$('qshot').onclick = () => { $('shm').classList.add('on'); loadShots(); }; $('shx').onclick = () => $('shm').classList.remove('on');
$('shq').oninput = () => { shq = $('shq').value; drawShots(); }; $('shd').onchange = () => { shd = $('shd').value; drawShots(); };
const openLb = async (i) => { if (!SHV.length) return; lbi = (i + SHV.length) % SHV.length; const s = SHV[lbi], u = await totem.shotsFull(s.rel); if (!u) return toast('Не удалось открыть файл', 1); $('lbi').src = u; $('lbc').textContent = `${s.name} · ${fmtDate(s.mtime)}`; $('lb').classList.add('on'); };
$('lbp').onclick = () => openLb(lbi - 1); $('lbr').onclick = () => openLb(lbi + 1); $('lbx').onclick = () => $('lb').classList.remove('on'); $('lb').onclick = (e) => { if (e.target === $('lb')) $('lb').classList.remove('on'); };
$('sg').onclick = async (e) => { const b = e.target.closest('[data-a]'); if (!b) return; const s = SHV[+b.dataset.i], act = b.dataset.a; if (!s) return;
  if (act === 'view') return openLb(+b.dataset.i); if (act === 'fl') return totem.shotsReveal(s.rel);
  if (act === 'sv') { const r = await totem.shotsSave(s.rel); if (!r.ok) toast(r.error, 1); return; }
  if (act === 'rm') { if (await ask(`Удалить скриншот «${s.name}»? Файл будет перемещён в корзину.`, 'Удалить')) { const r = await totem.shotsRemove(s.rel); if (!r.ok) toast(r.error, 1); loadShots(); } return; }
  if (act === 'ren') { const el = b.closest('.shc').querySelector('.shn'); el.innerHTML = `<input class=in value="${esc(s.name.replace(/\.[^.]+$/, ''))}" style="width:100%">`; const inp = el.firstChild; inp.focus(); inp.select();
    inp.onkeydown = async (ev) => { if (ev.key === 'Enter') { const r = await totem.shotsRename(s.rel, inp.value); if (!r.ok) toast(r.error, 1); loadShots(); } else if (ev.key === 'Escape') drawShots(); }; } };
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { if ($('lb').classList.contains('on')) $('lb').classList.remove('on'); else if ($('askm').classList.contains('on')) $('askno').click(); else if ($('shm').classList.contains('on')) $('shm').classList.remove('on'); }
  else if ($('lb').classList.contains('on')) { if (e.key === 'ArrowLeft') openLb(lbi - 1); if (e.key === 'ArrowRight') openLb(lbi + 1); } });

// ---------- Ely.by ----------
const elyOpen = () => { $('elym').classList.add('on'); $('elyt').hidden = true; $('elyt').value = ''; $('elye').textContent = ''; $('elyu').focus(); };
$('lely').onclick = elyOpen; $('elyx').onclick = () => $('elym').classList.remove('on');
$('elygo').onclick = async () => { $('elygo').disabled = true; const r = await totem.elyLogin($('elyu').value.trim(), $('elyp').value, $('elyt').hidden ? '' : $('elyt').value.trim()); $('elygo').disabled = false;
  if (r.ok) { $('elym').classList.remove('on'); $('elyp').value = ''; await loadAcc(); go('home'); toast('Аккаунт Ely.by добавлен'); }
  else if (r.need2fa) { $('elyt').hidden = false; $('elyt').focus(); $('elye').textContent = 'Введите код двухфакторной защиты'; } else $('elye').textContent = r.error; };
$('elysk').onclick = () => { totem.openUrl('https://ely.by/skins'); toast('Скин, загруженный на Ely.by, видят все игроки на серверах с поддержкой Ely.by. Войдите в лаунчере аккаунтом Ely.by, чтобы играть с ним.'); };
$('cfget').onclick = () => totem.openUrl('https://console.curseforge.com/');

// ---------- каталог (Modrinth + CurseForge) ----------
const CTYPES = [['mod', 'Моды'], ['resourcepack', 'Ресурс-паки'], ['shader', 'Шейдеры'], ['datapack', 'Датапаки'], ['modpack', 'Сборки'], ['map', 'Карты']];
const MAPCATS = [['', 'Все'], ['adventure', 'Приключения'], ['survival', 'Выживание'], ['parkour', 'Паркур'], ['puzzle', 'Головоломки'], ['minigame', 'Мини-игры'], ['building', 'Постройки'], ['horror', 'Хоррор']];
const CT = { type: 'mod', q: '', mc: '', loader: '', sort: 'pop', mapCat: '', off: 0, items: [], total: 0, busy: false, inst: '' };
const CICON = { mod: 'puzzle', resourcepack: 'image', shader: 'sun', datapack: 'scroll', modpack: 'crate', map: 'mapi' };
const fmtNum = (n) => (n >= 1e6 ? (n / 1e6).toFixed(1).replace('.', ',') + ' млн' : n >= 1e3 ? (n / 1e3).toFixed(1).replace('.', ',') + ' тыс.' : String(n || 0));
const cssUrl = (u) => `url("${encodeURI(String(u)).replace(/["']/g, '%22')}")`;
const mdText = (s) => String(s || '').replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/<[^>]+>/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/[#*_`>~]/g, '').replace(/\n{3,}/g, '\n\n').trim();
const catOv = (k, t = '') => { const o = $('catov'); o.classList.toggle('on', !!k); if (!k) return; if (k !== 'load') $('catmore').hidden = true; // кнопка «Показать ещё» просвечивала сквозь окно ошибки/ключа
  o.innerHTML = k === 'load' ? '<div class=bigspin></div><b>Загрузка каталога…</b>' : k === 'off' ? `<div class=empty style="padding:0"></div><b>Нет подключения к интернету</b><span class=mut>Каталог работает только онлайн.</span><button class=btn id=catrf2>${ic('refresh')}Обновить</button>`
    : k === 'key' ? `<b>${t ? 'Ключ CurseForge не подошёл' : 'Нужен API-ключ CurseForge'}</b><span class="${t ? 'err' : 'mut'}" style="max-width:520px">${esc(t || 'Карты скачиваются с CurseForge. Получите бесплатный ключ на console.curseforge.com и вставьте сюда.')}</span><div class=f style="justify-content:center"><input id=catkey type=password class=in placeholder="API-ключ" size=40><button class=btn id=catkeyok>${ic('check')}Сохранить</button></div><button class="btn ghost sm" id=catkeyget>Получить ключ</button>`
    : `<b class=err>Не удалось загрузить каталог</b><span class=mut>${esc(t)}</span><button class=btn id=catrf2>${ic('refresh')}Повторить</button>`;
  const rf = $('catrf2'); if (rf) rf.onclick = () => catLoad(true, true); const ok = $('catkeyok'); if (ok) ok.onclick = async () => { ok.disabled = true; const r = await totem.setSettings({ curseforgeKey: $('catkey').value }); if (!r.ok) { ok.disabled = false; return toast(r.error, 1); } const c = await totem.cfCheck($('catkey').value); ok.disabled = false; if (!c.ok) { if (c.offline) return toast('Нет подключения к интернету', 1); return catOv('key', c.error); } SET.curseforgeKey = (await totem.getSettings()).curseforgeKey; toast('Ключ принят'); catLoad(true); };
  const kg = $('catkeyget'); if (kg) kg.onclick = () => totem.openUrl('https://console.curseforge.com/'); };
const card = (it, i) => `<div class="cc glass" data-i=${i} style="animation-delay:${Math.min(i % 20, 10) * 25}ms"><div class=cbn style='${it.images?.[0] || it.icon ? 'background-image:' + cssUrl(it.images?.[0] || it.icon) : ''}'></div><div class=cbd><div class=ch><img class=cic src="${esc(it.icon || '')}" alt=""><div><b>${esc(it.title)}</b><span class=mut>${esc(it.author || '')}</span></div></div>
  <p class=cds>${esc(it.desc || '')}</p><div class=cm>${(it.loaders || []).map((l) => `<span class=tag>${esc(l)}</span>`).join('')}${it.mcs?.length ? `<span class=tag>${esc(it.mcs.join(', '))}</span>` : ''}</div>
  <div class=cf><span class=mut style="display:flex;gap:6px;align-items:center">${ic('dl')}${fmtNum(it.downloads)}</span>${dlBtn(it, i)}</div></div></div>`;
let HAVE = {}; // id сборки -> ключи проектов, уже лежащих в ней
const keyOf = (it) => `${it.src === 'cf' ? 'cf' : 'mr'}:${it.id}`;
const inWhere = (it) => (it.type === 'modpack' ? [] : INST.filter((i) => (HAVE[i.id] || []).includes(keyOf(it))));
const haveHere = (it) => !!CT.inst && it.type !== 'modpack' && it.type !== 'datapack' && (HAVE[CT.inst] || []).includes(keyOf(it)); // уже лежит в ВЫБРАННОЙ сборке — кнопка блокируется
const dlBtn = (it, i) => (haveHere(it) ? `<button class="btn sm ghost" disabled data-have=1>${ic('check')}Уже скачан</button>` : `<button class="btn sm" data-d=${i}>${ic('dl')}Скачать</button>`);
const refreshHave = async () => { const r = await totem.catInstalled().catch(() => null); if (r?.ok) HAVE = r.r; };
const drawCat = () => { $('catg').innerHTML = CT.items.map(card).join('') || '<p class=empty>Ничего не найдено</p>'; $('catmore').hidden = CT.items.length >= CT.total; };
// ---- запоминание последнего выбора и положения в списке ----
const CACHE = new Map(), ckey = () => [CT.type, CT.q, CT.mc, CT.loader, CT.sort, CT.mapCat].join('|');
const catSave = () => { CACHE.set(ckey(), { items: CT.items, total: CT.total, off: CT.off, scroll: $('catb').scrollTop }); };
let prefT = 0; const savePrefs = () => { clearTimeout(prefT); prefT = setTimeout(() => totem.setSettings({ catPrefs: { type: CT.type, mc: CT.mc, loader: CT.loader, sort: CT.sort, inst: CT.inst || '' } }).catch(() => {}), 400); };
const catLoad = async (reset = true, force = false) => { if (CT.busy) return;
  if (reset) { const c = !force && CACHE.get(ckey()); if (c) { CT.items = c.items; CT.total = c.total; CT.off = c.off; catOv(''); drawCat(); $('catb').scrollTop = c.scroll; return; } CT.off = 0; CT.items = []; $('catg').innerHTML = ''; $('catb').scrollTop = 0; catOv('load'); }
  CT.busy = true; const k = ckey(); const r = await totem.catSearch({ type: CT.type, q: CT.q, mc: CT.mc, loader: CT.loader, sort: CT.sort, mapCat: CT.mapCat, offset: CT.off }); CT.busy = false; if (k !== ckey()) return; // за время загрузки фильтры сменили
  if (!r.ok) { if (r.needKey) catOv('key'); else if (r.cfAuth) catOv('key', r.error); else if (r.offline) catOv('off'); else catOv('err', r.error); return; }
  catOv(''); CT.total = r.total || 0; CT.items.push(...r.hits); CT.off = CT.items.length; drawCat(); catSave(); };
$('catb').addEventListener('scroll', () => { const c = CACHE.get(ckey()); if (c) c.scroll = $('catb').scrollTop; }, { passive: true });
const catUi = () => { $('catl').hidden = !['mod', 'modpack'].includes(CT.type); $('catl').value = CT.loader; $('cats').value = CT.sort; $('catq').value = CT.q;
  $('catmc').hidden = CT.type !== 'map'; $('catmc').innerHTML = MAPCATS.map(([k, n]) => `<span class="chip${CT.mapCat === k ? ' on' : ''}" data-m="${k}">${n}</span>`).join(''); };
const catVers = () => { $('catv').innerHTML = '<option value="">Любая версия</option>' + V.filter((v) => v.type === 'release').slice(0, 120).map((v) => `<option${CT.mc === v.id ? ' selected' : ''}>${esc(v.id)}</option>`).join('') + (CT.mc && !V.some((v) => v.id === CT.mc) ? `<option selected>${esc(CT.mc)}</option>` : ''); $('catv').value = CT.mc; };
// категории внизу: «пилюля» переезжает к выбранной, список появляется с анимацией
segBuild($('ctabs'), CTYPES.map(([k, n]) => [k, n, CICON[k] || 'puzzle']), CT.type, (k) => { CT.type = k; CT.mapCat = ''; catUi(); savePrefs(); $('catg').classList.remove('swapin'); void $('catg').offsetWidth; $('catg').classList.add('swapin'); catLoad(); });
$('catmc').onclick = (e) => { const b = e.target.closest('[data-m]'); if (!b) return; CT.mapCat = b.dataset.m; catUi(); catLoad(); };
let ctt = 0; $('catq').oninput = () => { clearTimeout(ctt); ctt = setTimeout(() => { CT.q = $('catq').value; catLoad(); }, 350); };
$('catv').onchange = () => { CT.mc = $('catv').value; savePrefs(); catLoad(); }; $('catl').onchange = () => { CT.loader = $('catl').value; savePrefs(); catLoad(); }; $('cats').onchange = () => { CT.sort = $('cats').value; savePrefs(); catLoad(); }; $('catmore').onclick = () => catLoad(false);
$('catrf').onclick = async () => { CACHE.clear(); await refreshHave(); catLoad(true, true); }; // «Обновить»: список заново и в самое начало
// ---- выбор сборки сверху ----
const catInst = () => INST.find((x) => x.id === CT.inst);
const drawCbs = () => { const i = catInst(); $('cbsi').innerHTML = i ? gIcon('i') : ic('grid'); $('cbsn').textContent = i ? i.name : (INST.length ? 'Выберите сборку' : 'Сначала создайте сборку');
  $('cbsb').querySelector('small').textContent = i ? `Скачивать в сборку · ${i.mc} · ${LN[i.loader] || i.loader}` : 'Скачивать в сборку';
  $('cbsm').innerHTML = INST.map((x) => `<button class="cbsr${x.id === CT.inst ? ' on' : ''}" data-i="${esc(x.id)}">${gIcon('i')}<span><b>${esc(x.name)}</b><small>Minecraft ${esc(x.mc)} · ${esc(LN[x.loader] || x.loader)}</small></span>${x.fav ? ic('star') : ''}${x.id === CT.inst ? ic('check') : ''}</button>`).join('') + `<button class="cbsr add" data-i="+">${ic('plus')}<span><b>Создать новую сборку</b></span></button>`; };
const catPickInst = (id, applyFilters = true) => { const i = INST.find((x) => x.id === id); if (!i) return; CT.inst = id; if (applyFilters) { CT.mc = i.mc; CT.loader = i.loader === 'vanilla' ? '' : i.loader; } drawCbs(); catVers(); catUi(); savePrefs(); catLoad(); };
$('cbsb').onclick = (e) => { e.stopPropagation(); $('cbs').classList.toggle('open'); };
$('cbsm').onclick = (e) => { const b = e.target.closest('[data-i]'); if (!b) return; $('cbs').classList.remove('open'); if (b.dataset.i === '+') { go('bl'); openCreate(0); return; } catPickInst(b.dataset.i); };
document.addEventListener('click', (e) => { if (!e.target.closest('#cbs')) $('cbs').classList.remove('open'); });
// каталог — отдельная вкладка; openCatalog({ inst, q }) открывает её сразу с нужной сборкой (кнопка «Каталог» в карточке сборки, «Найти в каталоге» в проверке)
let catInit = false, catReq = null;
const openCatalog = (o = {}) => { catReq = o; go('cat'); };
const catPage = async () => { const o = catReq || {}; catReq = null; await refreshHave();
  if (!catInit) { catInit = true; const p = SET.catPrefs || {}; CT.type = CTYPES.some(([k]) => k === p.type) ? p.type : CT.type; CT.mc = p.mc || ''; CT.loader = p.loader || ''; CT.sort = p.sort || 'pop'; CT.inst = INST.some((x) => x.id === p.inst) ? p.inst : ''; $('ctabs').dataset.cur = CT.type; }
  if (o.inst && INST.some((x) => x.id === o.inst)) { const i = INST.find((x) => x.id === o.inst); CT.inst = i.id; CT.mc = i.mc; CT.loader = i.loader === 'vanilla' ? '' : i.loader; } // открыли из «Сборок»: эта сборка и её версия/загрузчик
  else if (!CT.inst || !catInst()) { const s0 = SEL?.k === 'i' && INST.some((x) => x.id === SEL.id) ? SEL.id : INST[0]?.id; CT.inst = s0 || ''; if (s0 && !CT.mc && !CT.loader) { const i = INST.find((x) => x.id === s0); CT.mc = i.mc; CT.loader = i.loader === 'vanilla' ? '' : i.loader; } }
  if (typeof o.q === 'string') { CT.q = o.q; if (o.q && CT.type !== 'mod') { CT.type = 'mod'; $('ctabs').dataset.cur = 'mod'; } }
  savePrefs(); drawCbs(); catVers(); catUi(); requestAnimationFrame(() => segSet($('ctabs'), CT.type, false));
  if (!CT.items.length || typeof o.q === 'string' || o.inst) catLoad(); else { drawCat(); const c = CACHE.get(ckey()); if (c) $('catb').scrollTop = c.scroll; } };
$('catdx').onclick = () => $('catd').classList.remove('on');
const pickWorld = (inst, it, worlds) => new Promise((res) => { const done = (v) => { $('pickm').classList.remove('on'); $('pickt').textContent = 'Выберите сборку'; res(v); };
  $('pickt').textContent = 'В какой мир поставить датапак?';
  $('pickl').innerHTML = worlds.map((w) => { const has = (HAVE[inst.id] || []).includes(keyOf(it) + '@' + w.name); return `<button class=row data-w="${esc(w.name)}" ${has ? 'disabled' : ''} style="width:100%;border:0;background:transparent;color:inherit;font:inherit;cursor:${has ? 'not-allowed' : 'pointer'};text-align:left;opacity:${has ? .5 : 1}">${gIcon('i')}<span style="flex:1"><b>${esc(w.name)}</b><small class=mut style="display:block">${has ? 'уже скачан в этом мире' : 'мир'}</small></span></button>`; }).join('');
  $('pickl').onclick = (e) => { const b = e.target.closest('[data-w]:not([disabled])'); if (b) done(b.dataset.w); }; $('pickx').onclick = () => done(null); $('pickm').classList.add('on'); });
const catManual = async (r, it, inst) => { // автор карты разрешил скачивание только на сайте CurseForge: открываем страницу и ждём файл в «Загрузках»
  if (!inst) { if (await ask('Автор этой карты разрешил скачивать её только на сайте CurseForge. Откройте страницу карты и скачайте файл вручную.', 'Открыть страницу')) totem.openUrl(r.manual); return; }
  if (!(await ask(`Автор карты «${it.title}» разрешил скачивать её только на сайте CurseForge, поэтому лаунчер не может взять файл сам.\n\nЛаунчер откроет страницу карты. Нажмите там «Download» — скачанный .zip лаунчер сам найдёт в папке «Загрузки» и поставит карту в сборку «${inst.name}».`, 'Открыть страницу'))) return;
  const r2 = await dmRun(`Жду файл карты «${it.title}»`, () => totem.catManual({ inst: inst.id, id: it.id, url: r.manual, title: it.title })); if (r2.cancelled) return toast('Ожидание отменено');
  if (!r2.ok) return toast(r2.error || 'Не удалось установить карту', 1); toast(`Карта установлена в «${inst.name}»: ${r2.installed.join(', ')}`); await refreshHave(); drawCat(); if (cur === inst.id) { drawM(); drawCard(); } };
const catFail = async (r, it, inst) => { if (r.cancelled) return toast('Загрузка отменена'); if (r.manual) return catManual(r, it, inst); else if (r.needKey || r.cfAuth) toast(r.cfAuth ? r.error : 'Укажите API-ключ CurseForge в Настройках → Каталог', 1); else if (r.offline) toast('Нет подключения к интернету', 1); else toast(r.error || 'Ошибка', 1); };
const catPack = async (it) => { if (!(await ask(`Установить сборку «${it.title}» как новую сборку? Лаунчер скачает файлы сборки и нужную версию игры с загрузчиком.`, 'Установить'))) return;
  $('catd').classList.remove('on'); const r = await dmRun(`Сборка «${it.title}»`, () => totem.catPack({ id: it.id, title: it.title, mc: CT.mc, loader: CT.loader })); if (!r.ok) return catFail(r, it);
  INST = await totem.instList(); selectItem('i', r.inst.id); toast(`Сборка «${r.inst.name}» скачана, дальше установится игра`); installAndWait(r.inst.id); };
const catDownload = async (it) => { if (it.type === 'modpack') return catPack(it); const inst = catInst(); if (!inst) { toast(INST.length ? 'Сначала выберите сборку вверху каталога' : 'Сначала создайте сборку во вкладке «Сборки»', 1); if (INST.length) $('cbs').classList.add('open'); return; }
  if (inst.loader === 'vanilla' && !['resourcepack', 'datapack', 'map'].includes(it.type)) return toast('В сборку Vanilla можно ставить только ресурс-паки, датапаки и карты. Выберите другую сборку вверху каталога.', 1);
  let world = ''; if (it.type === 'datapack') { const worlds = (await totem.filesList(inst.id, 'saves')).filter((f) => f.isDir); if (!worlds.length) return toast('В сборке «' + inst.name + '» нет миров. Создайте мир в игре и повторите: датапак ставится внутрь мира.', 1); world = await pickWorld(inst, it, worlds); if (!world) return; }
  if (DM.tmp) return; DM.tmp = 'Проверяем совместимость…'; dmChanged(); let pl; try { pl = await totem.catPlan({ src: it.src, id: it.id, type: it.type, inst: inst.id, world }); } finally { DM.tmp = null; dmChanged(); } if (!pl.ok) return catFail(pl, it, inst);
  if (!pl.exact && !(await ask(`${pl.warn}\n\nВсё равно скачать?`, 'Всё равно скачать'))) return;
  let deps = false; if (pl.deps?.length) deps = await ask(`Для «${pl.title}» нужны дополнительные моды:\n• ${pl.deps.map((d) => d.title).join('\n• ')}`, 'Установить все зависимости автоматически', 'Понял');
  const r = await dmRun(pl.title || it.title, () => totem.catInstall({ src: it.src, id: it.id, type: it.type, inst: inst.id, deps, world, icon: it.icon || '', title: it.title || '' })); if (!r.ok) return catFail(r, it, inst);
  toast(`В «${inst.name}» установлено: ${r.installed.join(', ')}.${r.note ? ' ' + r.note : ''}`); await refreshHave(); drawCat(); if ($('catd').classList.contains('on') && CT.open) markDetail(CT.open); if (cur === inst.id) { drawM(); drawCard(); } };
$('catg').onclick = async (e) => { const d = e.target.closest('[data-d]'); if (d) return catDownload(CT.items[+d.dataset.d]); const c = e.target.closest('.cc'); if (c) openDetail(CT.items[+c.dataset.i]); };
const markDetail = (it) => { const b = $('catdd'); if (!b || it.type === 'modpack') return; const h = haveHere(it); b.disabled = h; b.classList.toggle('ghost', h); b.innerHTML = h ? ic('check') + 'Уже скачан' : ic('dl') + 'Скачать'; };
const openDetail = async (it, opt = {}) => { $('catd').classList.add('on'); $('catdb').innerHTML = '<div style="display:grid;place-items:center;height:100%"><div class=bigspin></div></div>';
  const r = await totem.catProject({ src: it.src, id: it.id }); if (!r.ok) { $('catdb').innerHTML = `<p class=empty>${r.offline ? 'Нет подключения к интернету' : esc(r.error)}</p>`; return; } const p = r.p, imgs = p.gallery.length ? p.gallery.map((g) => g.url) : (p.icon ? [p.icon] : []);
  $('catdb').innerHTML = `<div class=ch style="margin:0 0 8px"><img class=cic src="${esc(p.icon || '')}" alt="" style="width:64px;height:64px"><div><b style="font-size:22px">${esc(p.title)}</b><span class=mut>${esc(p.team.map((t) => t.name).join(', '))}</span></div></div>
  ${imgs.length ? `<img class=galm id=galm src="${esc(imgs[0])}" alt=""><div class=gal>${imgs.map((u) => `<img src="${esc(u)}" data-g="${esc(u)}" alt="">`).join('')}</div>` : ''}
  <p style="margin:6px 0">${esc(p.desc || '')}</p><div class=cm style="margin-bottom:8px">${p.loaders.map((l) => `<span class=tag>${esc(l)}</span>`).join('')}<span class=tag>Скачиваний: ${fmtNum(p.downloads)}</span>${p.license ? `<span class=tag>${esc(p.license)}</span>` : ''}</div>
  <div class=mut style="margin-bottom:4px">Версии Minecraft: ${esc(p.mcs.join(', ') || '—')}</div><div class=mut style="margin-bottom:8px">Авторы: ${esc(p.team.map((t) => `${t.name}${t.role ? ' (' + t.role + ')' : ''}`).join(', ') || '—')}</div>
  <div class=cbody>${esc(mdText(p.body))}</div><div class=f style="margin-top:12px">${opt.noDl ? '' : `<button class=btn id=catdd>${ic('dl')}Скачать</button>`}${Object.entries({ site: 'Страница', source: 'Исходный код', issues: 'Баги', wiki: 'Вики' }).filter(([k]) => p.links?.[k]).map(([k, n]) => `<button class="btn ghost sm" data-u="${esc(p.links[k])}">${n}</button>`).join('')}</div>`;
  CT.open = it; if (!opt.noDl) { markDetail(it); $('catdd').onclick = () => catDownload(it); } $('catdb').onclick = (e) => { const g = e.target.closest('[data-g]'); if (g) $('galm').src = g.dataset.g; const u = e.target.closest('[data-u]'); if (u) totem.openUrl(u.dataset.u); }; };
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('skcard').classList.contains('bsel')) bOpen(false); if (e.key === 'Escape' && !$('lb').classList.contains('on') && !$('askm').classList.contains('on')) { if ($('catd').classList.contains('on')) $('catd').classList.remove('on'); else if ($('cbs').classList.contains('open')) $('cbs').classList.remove('open'); } });


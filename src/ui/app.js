'use strict';
// Часть интерфейса (раньше всё лежало в одном app.js на 130 КБ). Ядро интерфейса: помощники, эффекты кнопок, вкладки, аккаунты, выбор версии, нижняя панель, окошко загрузок.
// Скрипты подключаются по порядку в main.html и делят общую область видимости: порядок менять нельзя.
const $ = (id) => document.getElementById(id), esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const mb = (n) => (n / 1048576).toFixed(1) + ' МБ', sz2 = (n) => (n > 1048576 ? mb(n) : Math.ceil(n / 1024) + ' КБ');
const ic = (n, c = '') => `<i class="pi ${c}${PIX.isImg(n) ? ' im' : ''}" style="background-image:url(${PIX.url(n)})"></i>`;
const NAME = { vanilla: 'Ванилла', forge: 'Forge', forgeopti: 'ForgeOptiFine', fabric: 'Fabric', neoforge: 'NeoForge' };
const LOAD = [['vanilla', 'grass'], ['forge', 'anvil'], ['forgeopti', 'anvil'], ['fabric', 'fabric'], ['neoforge', 'anvilo']];
const LCOL = { forge: '#b9b6e0', forgeopti: '#b9b6e0', fabric: '#e8d9bd', neoforge: '#ff7a2f' };
let SET = {}, SEL = null, V = [], AV = { forge: [], fabric: [], neoforge: [], ok: false }, INST = [], IV = [], GS = { state: 'idle' }, ACC = { accounts: [], current: null };
const isVan = (id) => !/forge|fabric/i.test(id);
// картинки каталога, которые не загрузились, просто скрываем (раньше это делал инлайновый onerror — он несовместим с CSP)
document.addEventListener('error', (e) => { if (e.target?.tagName === 'IMG' && !e.target.closest('#toast')) e.target.style.visibility = 'hidden'; }, true);
let tt = 0; const toast = (t, bad) => { if (!bad && SET.notify === false) return; const e = $('toast'); e.innerHTML = `<img src=assets/icons/${bad ? 'skeleton' : 'sword'}.png alt="">` + esc(t); e.className = 'toast show' + (bad ? ' bad' : ''); clearTimeout(tt); tt = setTimeout(() => (e.className = 'toast'), 5000); };

// ---------- эффекты кнопок: подсветка за курсором и волна при нажатии ----------
document.addEventListener('mousemove', (e) => { const t = e.target.closest?.('.btn,.fi,.ib'); if (t) { const r = t.getBoundingClientRect(); t.style.setProperty('--mx', e.clientX - r.left + 'px'); t.style.setProperty('--my', e.clientY - r.top + 'px'); } });
document.addEventListener('pointerdown', (e) => { const t = e.target.closest?.('.btn,.fi,.ib,.chip'); if (!t || t.disabled) return; const r = t.getBoundingClientRect(), d = Math.max(r.width, r.height) * 2.2, s = document.createElement('span'); s.className = 'ripple'; s.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`; t.append(s); setTimeout(() => s.remove(), 700); });
// в окне Electron без рамки поле ввода иногда не получает фокус с первого клика — подстраховка
document.addEventListener('pointerdown', (e) => { const t = e.target.closest?.('input:not([type=checkbox]):not([type=range]),textarea'); if (t) setTimeout(() => { if (document.activeElement !== t) t.focus(); }, 0); }, true);
$('wmin').onclick = () => totem.winMin(); $('wclose').onclick = () => totem.close();
// анимация сворачивания/разворачивания: главный процесс шлёт win:pre-min перед сворачиванием, win:minimized когда окно свернулось и win:restored при разворачивании.
// Пока окно свёрнуто, интерфейс остаётся спрятанным (wmin-hold): иначе при разворачивании окно на миг показывается целиком, и только потом начинается анимация.
let wOutT = 0; const bcl = document.body.classList;
const winIn = () => { if (!bcl.contains('wmin-hold') && !bcl.contains('wmin-out')) return; clearTimeout(wOutT); bcl.add('wmin-used'); bcl.remove('wmin-out', 'wmin-hold', 'wmin-in'); void document.body.offsetWidth; bcl.add('wmin-in'); setTimeout(() => bcl.remove('wmin-in'), 420); };
totem.onWinPreMin(() => { bcl.add('wmin-used'); bcl.remove('wmin-in', 'wmin-hold'); bcl.add('wmin-out'); clearTimeout(wOutT); wOutT = setTimeout(winIn, 1500); }); // 1500 мс - на случай, если окно так и не свернулось
totem.onWinMinimized(() => { clearTimeout(wOutT); bcl.remove('wmin-out', 'wmin-in'); bcl.add('wmin-used', 'wmin-hold'); });
totem.onWinRestored(winIn); document.addEventListener('visibilitychange', () => { if (!document.hidden) winIn(); });
// «на весь экран» ⇄ плавающее окно (главный процесс меняет границы окна, сюда приходит состояние)
const setMaxUi = (m) => { document.body.classList.toggle('wmax', !!m); $('wmax').title = m ? 'В окно' : 'На весь экран'; $('wmax').firstElementChild.dataset.i = m ? 'restore' : 'max'; PIX.hydrate(); };
$('wmax').onclick = () => totem.winMax(); totem.onWinState((st) => setMaxUi(st.max)); totem.winState().then((st) => setMaxUi(st.max)).catch(() => {});

// ---------- вкладки с плавающей подсветкой и слайд-переходом ----------
const PAGES = ['home', 'dl', 'bl', 'cat', 'sk', 'st'];
const moveInd = () => {}; // v0.18: подсветка у самой активной вкладки, ползунок не нужен
const hooks = { dl: () => { renderDL(); if (!AV.ok) loadAV(); if (!V.length) loadV(); }, bl: () => loadB(), cat: () => catPage(), sk: () => loadS(), st: () => { loadSettings(); fload(); } };
const go = (p) => { const i = PAGES.indexOf(p); PAGES.forEach((q, j) => { const el = $('p-' + q); el.classList.toggle('on', q === p); el.classList.toggle('left', j < i); });
  document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('on', t.dataset.p === p)); document.body.classList.toggle('nobar', p === 'sk' || p === 'st' || p === 'cat' || p === 'bl'); document.body.dataset.page = p; bOpen(false); window.setBg && setBg(p); if (typeof Vh !== 'undefined' && Vh) Vh.on = p === 'home'; if (typeof Vs !== 'undefined' && Vs) Vs.on = p === 'sk'; moveInd(); (hooks[p] || (() => {}))(); };
document.querySelectorAll('.tab').forEach((t) => (t.onclick = () => go(t.dataset.p))); window.addEventListener('resize', moveInd);

// ---------- аккаунты (только локальные) и первый вход ----------
const loadAcc = async () => { ACC = await totem.accList(); SET = await totem.getSettings(); drawAcc(); $('login').classList.toggle('off', ACC.accounts.length > 0);
  if (window.SKREADY) { loadSkins().catch(() => {}); if ($('p-sk').classList.contains('on')) loadS().catch(() => {}); } }; // SKREADY ставится, когда блок скинов инициализирован (до этого loadSkins недоступна)
const drawAcc = () => { const cur = ACC.accounts.find((a) => a.id === ACC.current); $('accn').textContent = cur ? cur.name : 'Аккаунт';
  $('accm').innerHTML = ACC.accounts.map((a) => `<button class="mi${a.id === ACC.current ? ' on' : ''}" data-a=sw data-i="${esc(a.id)}">${ic('user')}<span>${esc(a.name)}${a.type === 'ely' ? ' <small class=mut>Ely.by</small>' : ''}</span>${a.id === ACC.current ? ic('check') : ''}<span class=x data-a=rm data-i="${esc(a.id)}" title="Удалить">${ic('x')}</span></button>`).join('')
    + `<div class=f style="padding:6px 8px;flex-wrap:nowrap"><input id=nn class=in maxlength=15 placeholder="Новый ник" style="flex:1;min-width:0"><button class="btn sm" id=nadd>${ic('plus')}</button></div><button class=mi data-a=elyadd>${ic('user')}<span>Добавить аккаунт Ely.by</span></button><button class=mi disabled>${ic('lock')}<span>Microsoft — пока недоступно</span></button>`; };
$('accb').onclick = (e) => { e.stopPropagation(); $('acc').classList.toggle('open'); };
const addAcc = async () => { const r = await totem.accAdd($('nn').value); if (!r.ok) return toast(r.error, 1); await loadAcc(); $('acc').classList.remove('open'); };
$('accm').onclick = async (e) => { e.stopPropagation(); if (e.target.closest('#nadd')) return addAcc(); const b = e.target.closest('[data-a]'); if (!b) return;
  if (b.dataset.a === 'elyadd') { $('acc').classList.remove('open'); return elyOpen(); }
  if (b.dataset.a === 'rm') { if (!(await ask('Удалить этот аккаунт? Версии и настройки останутся.', 'Удалить'))) return; await totem.accRemove(b.dataset.i); } else await totem.accSwitch(b.dataset.i); await loadAcc(); };
$('accm').onkeydown = (e) => { if (e.key === 'Enter' && e.target.id === 'nn') addAcc(); };
$('lloc').onclick = () => { $('lc1').hidden = true; $('lc2').hidden = false; $('lnick').focus(); }; $('lbk').onclick = () => { $('lc2').hidden = true; $('lc1').hidden = false; };
const lgo = async () => { const r = await totem.accAdd($('lnick').value); if (!r.ok) { $('lerr').textContent = r.error; return; } $('lerr').textContent = ''; await loadAcc(); go('home'); };
$('lgo').onclick = lgo; $('lnick').onkeydown = (e) => { if (e.key === 'Enter') lgo(); };

// ---------- выбор версии/сборки (свой выпадающий список) ----------
const selInfoOf = (q) => { if (!q) return null; if (q.k === 'i') { const i = INST.find((x) => x.id === q.id); return i && { t: i.name, v: i.mc, b: `${i.name} (${i.loader})` }; } return IV.includes(q.id) ? { t: 'Minecraft — ' + q.id, v: q.id, b: 'Vanilla' } : null; }, selInfo = () => selInfoOf(SEL);
const gIcon = () => ic('grass', 'gim');
const rowHtml = (k, id, t, s, cur = SEL) => { const on = cur && cur.k === k && cur.id === id; return `<button class="ddi${on ? ' on' : ''}" data-k=${k} data-id="${esc(id)}">${gIcon(k)}<span><b>${esc(t)}</b><small>${esc(s)}</small></span><span class=st>${on ? ic('check') : ic('minus')}</span></button>`; };
const emptyInst = () => (INST.length ? '<p class=empty>Все сборки скрыты. Вернуть их можно во вкладке «Сборки».</p>' : '<p class=empty>Сборок модов нет. Создайте во вкладке «Сборки».</p>');
const drawDD = () => { $('l-inst').innerHTML = INST.filter((i) => !i.hidden).map((i) => rowHtml('i', i.id, i.name, `${i.mc} · ${i.loader}`)).join('') || emptyInst();
  $('l-ver').innerHTML = IV.filter(isVan).sort().reverse().map((v) => rowHtml('v', v, 'Minecraft — ' + v, 'Ванилла')).join('') || '<p class=empty>Нет установленных версий. Откройте «Загрузки».</p>';
  const s = selInfo(); $('ddt').textContent = s ? s.t : 'Выберите версию'; $('ddi').innerHTML = gIcon(SEL ? SEL.k : 'v'); renderBar(); };
// v0.18: выбор сборки не выезжает меню, а заменяет содержимое рамки со скином (всё движется внутри рамки)
const segTo = (s) => { document.querySelectorAll('#seg2 button').forEach((x) => x.classList.toggle('on', +x.dataset.s === s)); $('ind2').style.transform = `translateX(${s * 100}%)`; $('ddr').style.transform = `translateX(${-50 * s}%)`; };
const bOpen = (v) => { const on = v === undefined ? !$('skcard').classList.contains('bsel') : !!v; if (on === $('skcard').classList.contains('bsel')) return; if (on) segTo(SEL && SEL.k === 'v' ? 1 : 0); $('skcard').classList.toggle('bsel', on); $('dd').classList.toggle('open', on); };
$('ddb').onclick = (e) => { e.stopPropagation(); bOpen(); };
document.addEventListener('click', (e) => { if (!e.target.closest('.dd,#skcard')) bOpen(false); if (!e.target.closest('.acc')) $('acc').classList.remove('open'); });
$('seg2').onclick = (e) => { const b = e.target.closest('button'); if (b) segTo(+b.dataset.s); };
const selectItem = (k, id) => { SEL = { k, id }; totem.setSettings({ selected: k + ':' + id }); drawDD(); };
$('ddm').onclick = (e) => { const b = e.target.closest('.ddi'); if (b) { selectItem(b.dataset.k, b.dataset.id); bOpen(false); } };

// ---------- нижняя панель: прогресс, «Играть», «Отмена» ----------
const BUSY = ['preparing', 'downloading', 'installing', 'launching', 'playing'], LBL = { preparing: 'Подготовка', downloading: 'Загрузка', installing: 'Установка', launching: 'Запуск', playing: 'В игре' };
let doneUntil = 0;
const fmtTotal = (s) => (s < 360 ? '0 ч' : (s / 3600).toFixed(1).replace('.', ',') + ' ч');
const fmtSess = (s) => { const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), c = s % 60, p = (n) => String(n).padStart(2, '0'); return h ? `${h} ч ${p(m)} мин ${p(c)} с` : m ? `${m} мин ${p(c)} с` : `${c} с`; };
const tickTime = () => { const e = $('ptime'); if (e && GS.state === 'playing' && GS.since) e.textContent = fmtSess(Math.max(0, Math.floor((Date.now() - GS.since) / 1000))); };
setInterval(tickTime, 1000);
const setHtml = (el, key, html) => { if (el.dataset.k !== key) { el.dataset.k = key; el.innerHTML = html; } }; // не пересоздаём кнопку на каждый килобайт: иначе крутилка дёргается
const renderBar = () => { const s = GS.state, busy = BUSY.includes(s), jobBusy = !busy && dmBusy(), pl = $('play'), si = selInfo(), stopMode = ['launching', 'playing'].includes(s) || WINS.some((w) => ['launching', 'playing'].includes(w.state)), cancelMode = !stopMode && ['preparing', 'downloading', 'installing'].includes(s);
  $('another').hidden = !WINS.some((w) => w.state === 'playing');
  pl.disabled = busy || jobBusy; pl.classList.toggle('busy', busy || jobBusy); const tot = fmtTotal(SET.playSeconds || 0); setHtml(pl, jobBusy ? 'job' : busy ? s : 'idle:' + tot, jobBusy ? `<span class=spin></span>Загрузка` : busy ? (s === 'playing' ? `${ic('check')}<span class=pt><b>В игре</b><small id=ptime></small></span>` : `<span class=spin></span>${LBL[s]}`) : `${ic('play')}<span class=pt><b>Играть</b><small>Всего в игре: ${tot}</small></span>`); tickTime();
  $('cancel').hidden = !(stopMode || cancelMode); setHtml($('cancel'), stopMode ? 'stop' : 'cancel', stopMode ? `${ic('stop')}Остановить` : `${ic('x')}Отмена`); $('track').classList.toggle('ind', ['preparing', 'installing', 'launching'].includes(s) || (jobBusy && !!dmModel()?.ind));
  let pct = 0, txt = si ? `Версия: ${si.v}   |   Сборка: ${si.b}` : 'Выберите версию или сборку — кнопка под скином', bad = false;
  if (s === 'downloading') { pct = GS.percent || 0; txt = `${GS.op || 'Загрузка'} · ${mb(GS.speed || 0)}/с · ${mb(GS.done || 0)} из ${mb(GS.total || 0)}`; }
  else if (['preparing', 'installing', 'launching'].includes(s)) txt = GS.op || LBL[s]; else if (s === 'playing') txt = 'Minecraft запущен'; else if (s === 'error') { txt = GS.error || 'Ошибка'; bad = true; } else if (jobBusy) { const m = dmModel(); pct = m?.pct || 0; txt = `${DML[m?.kind] || 'Загрузка'}${m?.title ? ' · ' + m.title : ''}${m?.of ? ` · ${m.files}/${m.of} файлов` : ''}`; } else if (Date.now() < doneUntil) { pct = 100; txt = 'Готово к работе!'; }
  $('pct').textContent = pct + '%'; $('fill').style.width = pct + '%'; $('st-t').textContent = txt; $('st-t').className = bad ? 'err' : ''; dmRender(); };
// ---------- окошко загрузок: слева внизу поверх окон, работе с лаунчером не мешает ----------
// Сюда попадает всё, что качается: установка версий и загрузчиков (состояние игры) и скачивание из каталога (очередь заданий).
// Пока что-то качается, кнопка «Играть» заблокирована.
const DM = { q: [], job: null, tmp: null, paused: false, min: false, waitSince: 0, timer: 0, raf: 0, key: '' };
const DML = { dl: 'Скачивание', wait: 'Ожидание', inst: 'Установка', pause: 'Пауза' }, DMI = { dl: 'dl', wait: 'wait', inst: 'gear', pause: 'pause' };
const gameDl = () => ['preparing', 'downloading', 'installing'].includes(GS.state), dmBusy = () => !!(DM.job || DM.q.length || DM.tmp);
const dmSleep = (ms) => new Promise((r) => setTimeout(r, ms));
const dmModel = () => {
  let m = null;
  if (gameDl()) { const s = GS.state; m = { kind: s === 'installing' ? 'inst' : s === 'downloading' ? 'dl' : 'wait', title: GS.op || '', pct: GS.percent || 0, files: GS.files || 0, of: GS.filesTotal || 0, speed: s === 'downloading' ? GS.speed || 0 : 0, ind: s !== 'downloading' || !GS.total }; }
  else if (DM.job?.cancelling) m = { kind: 'wait', title: 'Отмена…', pct: 0, files: 0, of: 0, speed: 0, ind: true, noCancel: true };
  else if (DM.job) { const j = DM.job; m = { kind: j.st === 'wait' ? 'wait' : 'dl', title: j.title, pct: j.p.pct || 0, files: j.p.files || 0, of: j.p.of || 0, speed: j.p.speed || 0, ind: j.st === 'wait' || !j.p.pct }; }
  else if (DM.tmp) m = { kind: 'wait', title: DM.tmp, pct: 0, files: 0, of: 0, speed: 0, ind: true };
  if (m && DM.paused && m.kind !== 'inst') m = { ...m, kind: 'pause', ind: false };
  return m;
};
const dmChanged = () => { renderBar(); if ($('p-dl').classList.contains('on')) renderDL(); };
const dmReset = () => { if (DM.paused) { DM.paused = false; totem.dmPause(false); } DM.min = false; };
let dmUiKey = '';
const dmRender = () => { const m = dmModel(), el = $('dm');
  // обычный запуск уже установленной игры тоже на долю секунды «готовится»: окошко показываем, только если ожидание затянулось
  if (m && m.kind === 'wait' && !DM.job && !DM.tmp && GS.state === 'preparing') { if (!DM.waitSince) DM.waitSince = Date.now(); const left = 900 - (Date.now() - DM.waitSince); if (left > 0) { clearTimeout(DM.timer); DM.timer = setTimeout(dmRender, left + 20); el.hidden = true; document.body.classList.remove('dm-x', 'dm-m'); return; } } else DM.waitSince = 0;
  if (!m) { if (!el.hidden) { el.hidden = true; } document.body.classList.remove('dm-x', 'dm-m'); if (!dmBusy() && !gameDl()) dmReset(); return; }
  el.hidden = false; const k = m.kind, mini = DM.min; document.body.classList.toggle('dm-x', !mini); document.body.classList.toggle('dm-m', mini);
  $('dmp').hidden = mini; $('dmmini').hidden = !mini;
  const key = k + (mini ? 'm' : ''); if (key !== dmUiKey) { dmUiKey = key; const u = `url(${PIX.url(DMI[k])})`; $('dmi').style.backgroundImage = u; $('dmmi').style.backgroundImage = u; $('dmi').className = 'pi dmi k-' + k; $('dmmi').className = 'pi dmi k-' + k;
    $('dmpause').firstChild.style.backgroundImage = `url(${PIX.url(k === 'pause' ? 'play' : 'pause')})`; $('dmpause').dataset.tip = k === 'pause' ? 'Продолжить' : 'Пауза'; }
  $('dmcancel').hidden = !!m.noCancel || (!gameDl() && !DM.job); // отмена: загрузка игры или задание каталога (проверка совместимости — слишком короткая)
  $('dmpause').disabled = k === 'inst'; if (k === 'inst') $('dmpause').dataset.tip = 'Во время установки пауза недоступна';
  $('dmt').textContent = DML[k]; $('dmml').textContent = DML[k]; $('dmsub').textContent = m.title || '';
  $('dmpct').textContent = m.ind ? '' : m.pct + '%'; $('dmfill').style.width = m.pct + '%'; $('dmtrack').classList.toggle('ind', !!m.ind);
  $('dmfiles').textContent = m.of ? `${m.files}/${m.of} файлов` : ''; $('dmspeed').textContent = k === 'dl' && m.speed ? mb(m.speed) + '/с' : DM.q.length ? `в очереди: ${DM.q.length}` : ''; };
$('dmpause').onclick = () => { if (!dmModel() || dmModel().kind === 'inst') return; DM.paused = !DM.paused; totem.dmPause(DM.paused); dmChanged(); };
$('dmcancel').onclick = () => {
  if (gameDl()) return totem.cancel(); // загрузка игры отменяется так же, как кнопкой «Отмена» внизу
  const j = DM.job; if (!j || j.cancelling) return;
  j.cancelling = true; j.cancelled = true; if (DM.paused) { DM.paused = false; } // пауза снимается в главном процессе
  if (j.st === 'go') totem.catCancel(); // иначе задание ещё ждёт своей очереди и просто пропускается
  dmChanged(); };
$('dmmin').onclick = () => { DM.min = true; dmRender(); }; $('dmmini').onclick = () => { DM.min = false; dmRender(); };
// очередь заданий каталога: по одному; пока идёт загрузка/установка игры — «Ожидание»
const dmRun = (title, fn) => new Promise((res) => { DM.q.push({ title, fn, res, st: 'wait', p: { pct: 0, files: 0, of: 0, speed: 0, text: '' } }); dmPump(); dmChanged(); });
const dmPump = async () => { if (DM.job || !DM.q.length) return; const j = (DM.job = DM.q.shift()); dmChanged();
  while (gameDl() && !j.cancelled) await dmSleep(400);
  let r; if (j.cancelled && j.st !== 'go') r = { ok: false, cancelled: true, error: 'cancelled' }; else { j.st = 'go'; dmChanged(); try { r = await j.fn(); } catch (e) { r = { ok: false, error: e.message }; } }
  DM.job = null; if (!DM.q.length && !gameDl()) dmReset(); j.res(r); dmChanged(); dmPump(); };
totem.onCatProgress((p) => { const j = DM.job; if (!j) return; j.p = { text: p.text || '', pct: p.pct || 0, files: p.files || 0, of: p.of || 0, speed: p.speed || 0 }; if (!DM.raf) DM.raf = requestAnimationFrame(() => { DM.raf = 0; renderBar(); }); });
const refreshLists = async () => { SET = await totem.getSettings(); IV = await totem.installed(); INST = await totem.instList(); drawDD(); if ($('p-cat').classList.contains('on')) drawCbs(); if ($('p-dl').classList.contains('on')) renderDL(); if ($('p-bl').classList.contains('on')) drawB(); };
const waiters = [];
totem.onGame((s) => { const was = BUSY.includes(GS.state); GS = s; if (s.deps) setTimeout(() => window.DepsUI?.show(s.deps), 350); if (s.diag) setTimeout(() => window.DiagUI?.show(s.diag), 300); if (!BUSY.includes(s.state) && was) { if (s.state === 'idle') { doneUntil = Date.now() + 4000; setTimeout(renderBar, 4100); } refreshLists(); }
  if (s.state === 'error' && s.error) toast(s.diag ? s.diag.short || s.diag.title : s.error, 1); if (s.state === 'idle' || s.state === 'error') waiters.splice(0).forEach((f) => f(s)); renderBar(); });
$('play').onclick = () => { if (dmBusy()) return toast('Дождитесь окончания загрузки', 1); if (!SEL) return toast('Сначала выберите версию или сборку', 1); totem.play(SEL); };
$('cancel').onclick = (e) => { e.stopPropagation(); const L = stopList(), live = L.filter((w) => ['launching', 'playing'].includes(w.state));
  if (live.length) { if (L.length === 1) return totem.winStop(L[0].id); drawStop(); return $('stopm').classList.toggle('on'); } // несколько окон — контекстное меню выбора
  if (['launching', 'playing'].includes(GS.state)) totem.stop(); else totem.cancel(); };


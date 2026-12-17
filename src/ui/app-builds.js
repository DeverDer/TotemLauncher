'use strict';
// Часть интерфейса (раньше всё лежало в одном app.js на 130 КБ). Вкладка «Сборки»: карточка, таблица файлов, точки восстановления, проверка, создание, «Поделиться».
// Скрипты подключаются по порядку в main.html и делят общую область видимости: порядок менять нельзя.
// ---------- сборки (v0.16): боковая панель, карточка, таблица файлов, точки восстановления, проверка и ошибки ----------
let cur = null, kind = 'mods', BF = 'all', ROWS = [], SELF = new Set(), BQ = '', BFL = 'all', ERRS = [], drawSeq = 0;
const LN = { fabric: 'Fabric', forge: 'Forge', neoforge: 'NeoForge', quilt: 'Quilt', vanilla: 'Vanilla' }, PREV = ['cabin', 'cave', 'fireplace', 'sunset', 'village'];
const VK = ['resourcepacks', 'saves', 'snaps']; // в Vanilla нет модов и шейдеров
const prevOf = (id) => `assets/bg/${PREV[parseInt(String(id).slice(0, 4), 16) % PREV.length] || PREV[0]}.jpg`;
const BTABS = [['mods', 'Моды', 'puzzle'], ['resourcepacks', 'Ресурс-паки', 'image'], ['shaderpacks', 'Шейдеры', 'sun'], ['archive', 'Архив', 'chest'], ['saves', 'Карты', 'mapi'], ['-'], ['snaps', 'Точки восстановления', 'history']];
// анимированная панель переключателей: «пилюля» плавно переезжает к выбранной кнопке (используется и в каталоге)
const segSet = (el, key, anim = true) => { el.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.k === key)); const b = el.querySelector(`button[data-k="${key}"]`), p = el.querySelector('.spl'); if (!b || !p) return; const place = () => { p.style.width = b.offsetWidth + 'px'; p.style.transform = `translateX(${b.offsetLeft - el.clientLeft}px)`; p.style.top = b.offsetTop + 'px'; p.style.bottom = 'auto'; p.style.height = b.offsetHeight + 'px'; };
  if (!anim) { p.style.transition = 'none'; place(); void p.offsetWidth; p.style.transition = ''; } else place(); };
const segBuild = (el, items, active, onPick) => { el.innerHTML = '<i class=spl></i>' + items.map((x) => (x[0] === '-' ? '<i class=asep></i>' : `<button data-k="${x[0]}">${ic(x[2])}<span>${esc(x[1])}</span></button>`)).join(''); el.onclick = (e) => { const b = e.target.closest('button'); if (b && b.dataset.k !== el.dataset.cur) { el.dataset.cur = b.dataset.k; onPick(b.dataset.k); segSet(el, b.dataset.k, true); } }; el.dataset.cur = active; segSet(el, active, false); };
const segFix = () => { for (const id of ['btabs', 'ctabs']) { const el = $(id); if (el && el.dataset.cur) segSet(el, el.dataset.cur, false); } };
window.addEventListener('resize', segFix); document.fonts?.ready.then(segFix);
// плавающее меню «⋯»
const showMenu = (anchor, items) => { const m = $('fmenu'), w0 = $('win').getBoundingClientRect(), r = anchor.getBoundingClientRect();
  m.innerHTML = items.map((x, k) => `<button class="${x.d ? 'd' : ''}" data-k="${k}">${ic(x.i || 'dots')}${esc(x.t)}</button>`).join(''); m.classList.add('on'); const w = m.offsetWidth, h = m.offsetHeight;
  m.style.left = Math.min(w0.width - w - 16, Math.max(16, r.right - w0.left - w)) + 'px'; m.style.top = (r.bottom - w0.top + h + 18 > w0.height ? r.top - w0.top - h - 10 : r.bottom - w0.top + 8) + 'px';
  m.onclick = (e) => { const b = e.target.closest('button'); if (b) { m.classList.remove('on'); items[+b.dataset.k].f(); } }; };
document.addEventListener('mousedown', (e) => { if (!e.target.closest('#fmenu') && !e.target.closest('[data-a=more],[data-a=sm]')) $('fmenu').classList.remove('on'); });
// ввод текста (название точки восстановления)
const askText = (title, def = '') => new Promise((res) => { $('txtt').textContent = title; $('txti').value = def; $('txtm').classList.add('on'); setTimeout(() => { $('txti').focus(); $('txti').select(); }, 60); const fin = (v) => { $('txtm').classList.remove('on'); res(v); }; $('txtok').onclick = () => fin($('txti').value.trim() || null); $('txtno').onclick = () => fin(null); $('txti').onkeydown = (e) => { if (e.key === 'Enter') fin($('txti').value.trim() || null); if (e.key === 'Escape') fin(null); }; });
const busyOn = (t) => { $('busyt').textContent = t; $('busym').classList.add('on'); }, busyOff = () => $('busym').classList.remove('on');
const fmtWhen = (t) => { if (!t) return '—'; const d = new Date(t), n = new Date(), hm = d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }), day = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime(), diff = Math.round((day(n) - day(d)) / 864e5); return diff === 0 ? 'Сегодня, ' + hm : diff === 1 ? 'Вчера, ' + hm : d.toLocaleDateString('ru-RU') + ', ' + hm; };
const curInst = () => INST.find((x) => x.id === cur);
const isVanI = (i) => i?.loader === 'vanilla';

const bFilter = () => INST.filter((i) => (BF === 'fav' ? i.fav : BF === 'mine' ? i.origin !== 'modpack' : true));
const drawB = () => {
  document.querySelectorAll('#bnav button').forEach((b) => b.classList.toggle('on', b.dataset.f === BF));
  const L = bFilter(); if (!cur || !curInst()) cur = (L[0] || INST[0])?.id || null; if (BF !== 'snaps' && L.length && !L.find((x) => x.id === cur)) cur = L[0].id;
  $('bsl').innerHTML = L.map((i) => `<button class="bli${i.id === cur ? ' on' : ''}${i.hidden ? ' hid' : ''}" data-i="${esc(i.id)}">${gIcon('i')}<span><b>${esc(i.name)}</b><small>${esc(i.mc)} · ${esc(LN[i.loader] || i.loader)}</small></span>${i.fav ? ic('star') : ''}</button>`).join('') || `<p class=empty style="padding:10px;font-size:13px">${BF === 'fav' ? 'Нет избранных сборок. Нажмите звезду в карточке сборки.' : 'Сборок нет.'}</p>`;
  if (!INST.length) { $('bview').hidden = true; $('ball').hidden = false; $('ball').innerHTML = '<p class=empty>Сборок пока нет. Нажмите «Создать сборку» справа внизу: выберите версию Minecraft и загрузчик или введите код от друга.</p>'; return; }
  if (BF === 'snaps') { $('bview').hidden = true; $('ball').hidden = false; return drawAllSnaps(); }
  $('ball').hidden = true; $('bview').hidden = !cur; if (cur) { drawCard(); drawM(); }
};
const loadB = async () => { INST = await totem.instList(); ERRS = await totem.errList().catch(() => ERRS); $('bv').innerHTML = V.filter((v) => v.type === 'release').map((v) => `<option>${esc(v.id)}</option>`).join(''); drawDD(); drawB(); };
const drawCard = async () => {
  const i = curInst(); if (!i) return; const van = isVanI(i), st = await totem.instStats(i.id).catch(() => ({})); if (cur !== i.id) return; const ne = ERRS.filter((e) => e.build?.id === i.id).length;
  $('bcard').innerHTML = `<div class=bprev style="background-image:url(${prevOf(i.id)})"></div>
<div class=binfo><div class=bxn><span id=bnm>${esc(i.name)}</span><button class=ib data-a=ren title="Переименовать">${ic('pen')}</button><button class=ib data-a=fav title="${i.fav ? 'Убрать из избранного' : 'В избранное'}">${ic(i.fav ? 'star' : 'starO')}</button><button class=ib data-a=more title="Ещё">${ic('dots')}</button></div>
<div class=bmeta>${gIcon('i')}<span>Версия: <b>${esc(i.mc)}</b> &nbsp;•&nbsp; ${esc(LN[i.loader] || i.loader)}${i.loaderVersion ? ' ' + esc(i.loaderVersion) : ''}</span></div>
<div class=bmeta>${ic('puzzle')}<span>${van ? 'Vanilla: без модов' : `Модов: <b>${st.mods ?? '—'}</b>${st.off ? ` <span class=mut>(выключено: ${st.off})</span>` : ''}`}</span></div>
<div class=bmeta>${ic('history')}<span>Изменено: ${esc(fmtWhen(st.last))}</span></div></div>
<div class=bact><button class="btn bpri" data-a=play>${ic('play')}Запустить</button>${van ? '' : `<button class="btn ghost" id=boostb data-a=boost>${ic('bolt')}Буст FPS</button>`}<button class="btn ghost" data-a=cat>${ic('catalog')}Каталог</button><button class="btn ghost" data-a=errs>${ic('warn')}Ошибки${ne ? ` (${ne})` : ''}</button>
<button class="btn ghost" data-a=snap>${ic('history')}Создать точку</button><button class="btn ghost" data-a=open>${ic('folder')}Открыть папку</button><button class="btn ghost" data-a=share title="Код, по которому друг получит эту сборку из каталога">${ic('send')}Поделиться</button>${van ? '' : `<button class="btn ghost" data-a=aishare title="Описание сборки для нейросети и применение её ответа">${ic('ai')}Поделиться с ИИ</button>`}${van ? '' : `<button class="btn ghost" data-a=check title="Проверить зависимости и конфликты модов до запуска">${ic('check')}Проверить сборку</button><button class="btn ghost" data-a=modupd title="Найти новые версии модов этой сборки">${ic('refresh')}Проверить моды на обновление</button>`}</div>`;
};
const startRename = () => { const el = $('bnm'), i = curInst(); if (!el || !i) return; const inp = document.createElement('input'); inp.className = 'in'; inp.value = i.name; inp.maxLength = 40; el.replaceWith(inp); inp.focus(); inp.select(); let done = false;
  const fin = async (save) => { if (done) return; done = true; if (save && inp.value.trim() && inp.value.trim() !== i.name) { const r = await totem.instRename(i.id, inp.value); if (!r.ok) $('be').textContent = r.error; INST = await totem.instList(); drawDD(); } drawB(); };
  inp.onkeydown = (e) => { if (e.key === 'Enter') fin(true); if (e.key === 'Escape') fin(false); }; inp.onblur = () => fin(true); };
const doBoost = async () => { if (!cur) return; const i = curInst(); if (!(await ask(`Установить моды для оптимизации в «${i.name}» (${i.loader})? Лаунчер скачает подходящие моды с Modrinth.`, 'Установить'))) return;
  const bid = cur, r = await dmRun('Моды оптимизации', () => totem.catBoost(bid)); if (r.cancelled) return toast('Загрузка отменена'); if (!r.ok) return toast(r.error, 1);
  await ask(`Установлено: ${r.installed.join(', ') || 'ничего'}.${r.warnings.length ? '\n\nВнимание:\n• ' + r.warnings.join('\n• ') : ''}`, 'Понятно', null); drawM(); drawCard(); };
const makeSnap = async (id) => { const i = INST.find((x) => x.id === id), n = await askText('Название точки восстановления', 'Вручную'); if (!n) return; const r = await totem.instSnap(id, n); $('be').textContent = r.ok ? '' : r.error; if (r.ok) toast(`Точка «${n}» создана в «${i.name}»`); if (BF === 'snaps') drawAllSnaps(); else if (kind === 'snaps') drawSnapsMain(); };
$('bcard').onclick = async (e) => { const b = e.target.closest('[data-a]'); if (!b || !cur) return; const a = b.dataset.a, i = curInst();
  if (a === 'play') { selectItem('i', cur); totem.play(SEL); } else if (a === 'boost') doBoost(); else if (a === 'cat') openCatalog({ inst: cur }); else if (a === 'snap') makeSnap(cur);
  else if (a === 'open') totem.instOpen(cur, ['mods', 'resourcepacks', 'shaderpacks', 'saves'].includes(kind) ? kind : 'mods'); else if (a === 'check') runCheck(); else if (a === 'modupd') ModUpd.run(cur); else if (a === 'errs') openErrs(cur); else if (a === 'share') shareOpen(cur); else if (a === 'aishare') AiShare.open(cur); else if (a === 'ren') startRename();
  else if (a === 'fav') { await totem.instFav(cur, !i.fav); INST = await totem.instList(); drawB(); }
  else if (a === 'more') showMenu(b, [{ t: 'Выбрать для запуска', i: 'check', f: () => { selectItem('i', cur); toast('Сборка выбрана для запуска'); } }, { t: i.hidden ? 'Показать в списке' : 'Скрыть из списка', i: i.hidden ? 'eye' : 'eyeoff', f: async () => { const r = await totem.instHide(cur, !i.hidden); if (!r.ok) return toast(r.error || 'Не удалось', 1); await refreshLists(); drawNDD(); drawB(); toast(i.hidden ? `Сборка «${i.name}» снова в списке` : `Сборка «${i.name}» скрыта из списка выбора`); } }, { t: 'Создать копию', i: 'copy', f: async () => { const r = await totem.instCopy(cur); $('be').textContent = r.ok ? '' : r.error; await loadB(); } },
    { t: 'Удалить сборку', i: 'trash', d: 1, f: async () => { if (!(await ask('Удалить сборку вместе со всеми её файлами (моды, миры, настройки)?', 'Удалить'))) return; const r = await totem.instRemove(cur); $('be').textContent = r.ok ? '' : r.error; cur = null; await loadB(); } }]); };
$('bnav').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; BF = b.dataset.f; SELF.clear(); drawB(); };
$('bsl').onclick = (e) => { const b = e.target.closest('.bli'); if (!b) return; cur = b.dataset.i; SELF.clear(); BQ = ''; $('bq').value = ''; if (BF === 'snaps') BF = 'all'; drawB(); };

// ----- таблица файлов -----
const mfPass2 = (f) => (BFL === 'on' ? f.enabled : BFL === 'off' ? !f.enabled : BFL === 'warn' ? !!f.warn : ['fabric', 'forge', 'neoforge'].includes(BFL) ? f.loader === BFL : true);
const KICO = { resourcepacks: 'image', shaderpacks: 'sun', saves: 'mapi' };
const frowHtml = (f) => { const mod = kind === 'mods', arc = kind === 'archive', isJar = mod || arc, ico = f.icon ? `<img src="${esc(f.icon)}" alt="" loading=lazy>` : ic(KICO[kind] || 'java');
  const sub = f.warn ? `<small class="${/Дубликат|а в сборке|не загружает/.test(f.warn) ? 'e' : 'w'}">⚠ ${esc(f.warn)}</small>` : `<small>${esc([f.version && 'v' + f.version, f.modId, !f.enabled && 'выключен', f.cat && 'из каталога'].filter(Boolean).join(' · '))}</small>`;
  const acts = mod ? `<button class="btn ghost" data-a=ar>${ic('chest')}В архив</button><button class="btn red" data-a=rm>${ic('trash')}Удалить</button>` : arc ? `<button class="btn ghost" data-a=un>${ic('refresh')}Вернуть</button><button class="btn red" data-a=rm>${ic('trash')}Удалить</button>` : `<button class="btn red" data-a=rm>${ic('trash')}Удалить</button>`;
  return `<div class="btr${f.enabled ? '' : ' off'}${SELF.has(f.name) ? ' sel' : ''}" data-n="${esc(f.name)}"><input type=checkbox data-a=sel ${SELF.has(f.name) ? 'checked' : ''}><div class=bnm><span class=fic>${ico}</span><span><b>${esc(f.title || f.name)}</b>${sub}</span></div><span class=mut>${f.size != null ? sz2(f.size) : ''}</span><span>${mod ? `<label class=sw><input type=checkbox data-a=tg ${f.enabled ? 'checked' : ''}><i></i></label>` : ''}</span><div class=acts>${acts}</div></div>`; };
const visRows = () => { const q = BQ.trim().toLowerCase(); return ROWS.filter((f) => mfPass2(f) && (!q || (f.title || '').toLowerCase().includes(q) || f.name.toLowerCase().includes(q) || (f.modId || '').toLowerCase().includes(q))); };
const HINT = { mods: 'Перетащите файлы в это окно или нажмите «Добавить».', archive: 'Моды в архиве игра не загружает. «Вернуть» возвращает мод в сборку.', saves: 'Здесь миры сборки (папка saves). Перетащите .zip или папку с картой сюда или скачайте карту в «Каталог → Карты».', shaderpacks: 'Шейдеры работают только с Iris или OptiFine.', resourcepacks: 'Перетащите .zip с ресурс-паком в это окно.' };
const renderRows = () => { const L = visRows(); $('btrows').innerHTML = L.map(frowHtml).join('') || `<p class=empty>${ROWS.length ? 'Ничего не найдено.' : 'Пусто. ' + (HINT[kind] || '')}</p>`; const all = $('bth').querySelector('input'); if (all) all.checked = L.length > 0 && L.every((f) => SELF.has(f.name)); $('addb').title = $('addd').title = (isVanI(curInst()) && kind === 'resourcepacks' ? 'Сборка Vanilla: здесь только ресурс-паки, датапаки и карты. ' : '') + (HINT[kind] || ''); $('bq').placeholder = ROWS.length ? `Поиск по названию… (${L.length} из ${ROWS.length})` : 'Поиск по названию…'; updateBulk(); };
const updateBulk = () => { const n = SELF.size, bb = $('bbulk'); bb.hidden = !n; if (!n) return; const mod = kind === 'mods', arc = kind === 'archive';
  bb.innerHTML = `<b>Выбрано: ${n}</b><span class=grow></span>${mod ? `<button class="btn ghost sm" data-b=off>Выключить</button><button class="btn ghost sm" data-b=on>Включить</button><button class="btn ghost sm" data-b=ar>${ic('chest')}В архив</button>` : ''}${arc ? `<button class="btn ghost sm" data-b=un>${ic('refresh')}Вернуть</button>` : ''}<button class="btn red sm" data-b=rm>${ic('trash')}Удалить</button><button class="btn ghost sm" data-b=clr>Снять выделение</button>`; };
const drawM = async () => {
  if (!cur || BF === 'snaps' || !curInst()) return; const seq = ++drawSeq, van = isVanI(curInst());
  if (van && !VK.includes(kind)) kind = 'resourcepacks';
  $('btabs').querySelectorAll('button').forEach((b) => { b.hidden = van && !VK.includes(b.dataset.k); }); segSet($('btabs'), kind, true);
  const snaps = kind === 'snaps'; $('btable').hidden = snaps; $('bsm').hidden = !snaps;
  if (snaps) return drawSnapsMain();
  const mod = kind === 'mods'; $('bfl').hidden = !(mod || kind === 'archive'); $('addd').hidden = !['resourcepacks', 'shaderpacks', 'saves'].includes(kind); $('addb').hidden = kind === 'archive';
  $('bth').innerHTML = `<input type=checkbox><span>Название</span><span>Размер</span><span>${mod ? 'Статус' : ''}</span><span style="text-align:right">Действия</span>`; $('btrows').innerHTML = '<p class=empty>Загрузка…</p>';
  const L = await totem.filesList(cur, kind === 'archive' ? 'archive' : kind); if (seq !== drawSeq) return; ROWS = L; const names = new Set(L.map((f) => f.name)); for (const n of [...SELF]) if (!names.has(n)) SELF.delete(n); renderRows();
};
$('btrows').onchange = async (e) => { const t = e.target, r = t.closest('.btr'); if (!r) return; const n = r.dataset.n;
  if (t.dataset.a === 'sel') { t.checked ? SELF.add(n) : SELF.delete(n); r.classList.toggle('sel', t.checked); updateBulk(); const all = $('bth').querySelector('input'); if (all) all.checked = visRows().every((f) => SELF.has(f.name)); }
  else if (t.dataset.a === 'tg') { const x = await totem.filesToggle(cur, n); if (!x.ok) $('be').textContent = x.error; SELF.delete(n); drawM(); drawCard(); } };
$('btrows').onclick = async (e) => { const b = e.target.closest('button[data-a]'); if (!b) return; const n = b.closest('.btr').dataset.n, a = b.dataset.a; let r;
  if (a === 'ar') r = await totem.filesArchive(cur, n); else if (a === 'un') r = await totem.filesUnarchive(cur, n); else if (a === 'rm') { if (!(await ask('Удалить «' + n + '»?', 'Удалить'))) return; r = await totem.filesRemove(cur, kind === 'archive' ? 'archive' : kind, n); } else return;
  $('be').textContent = r.ok ? '' : r.error; SELF.delete(n); drawM(); drawCard(); };
$('bth').onchange = (e) => { if (e.target.type !== 'checkbox') return; const L = visRows(); if (e.target.checked) L.forEach((f) => SELF.add(f.name)); else L.forEach((f) => SELF.delete(f.name)); renderRows(); };
$('bbulk').onclick = async (e) => { const b = e.target.closest('[data-b]'); if (!b) return; const a = b.dataset.b, names = [...SELF]; if (a === 'clr') { SELF.clear(); return renderRows(); }
  if (a === 'rm' && !(await ask(`Удалить выбранное (${names.length})?`, 'Удалить'))) return; let bad = '';
  for (const n of names) { const f = ROWS.find((x) => x.name === n); if (!f) continue; let r = { ok: true };
    if (a === 'off' && f.enabled) r = await totem.filesToggle(cur, n); else if (a === 'on' && !f.enabled) r = await totem.filesToggle(cur, n); else if (a === 'ar') r = await totem.filesArchive(cur, n); else if (a === 'un') r = await totem.filesUnarchive(cur, n); else if (a === 'rm') r = await totem.filesRemove(cur, kind, n);
    if (!r.ok) bad = r.error; }
  $('be').textContent = bad; SELF.clear(); drawM(); drawCard(); };
$('bq').oninput = () => { BQ = $('bq').value; renderRows(); }; $('bfl').onchange = () => { BFL = $('bfl').value; renderRows(); };
const installAndWait = async (id) => { const w = new Promise((res) => waiters.push((s) => res(s.state === 'idle'))); const r = await totem.instInstall(id); if (!r.ok) { $('be').textContent = r.error; waiters.length = 0; return false; } return w; };
const addF = async (p, force = false, dirMode = false) => { let r = await totem.filesAdd(cur, kind === 'archive' ? 'mods' : kind, p, { force, dirMode });
  if (r.needLoader) { const N = { fabric: 'Fabric', forge: 'Forge', neoforge: 'NeoForge' }[r.needLoader];
    if (!(await ask(`Эти моды для ${N}, а в сборке загрузчик не установлен. Установить ${N}? Лаунчер не закроется, ход установки виден внизу.`, 'Установить'))) { $('be').textContent = 'Установка отклонена: моды не добавлены.'; return; }
    const s = await totem.instSetLoader(cur, r.needLoader); if (!s.ok) { $('be').textContent = s.error; return; }
    const id = cur, paths = r.paths; INST = await totem.instList(); selectItem('i', id); go('home'); const ok = await installAndWait(id); go('bl'); cur = id; kind = 'mods';
    if (!ok) { $('be').textContent = `Не удалось установить ${N}: моды не добавлены.`; drawM(); return; } return addF(paths, force); }
  if (r.incompat) { const go_ = await ask('Ошибка: версия не подходит этой сборке.\n• ' + r.incompat.map((x) => x.msg).join('\n• ') + '\n\nДобавить всё равно?', 'Всё равно добавить', 'Отмена');
    if (!go_) { $('be').textContent = 'Добавление отменено: версия не подходит сборке.'; return; } return addF(r.paths, true, dirMode); }
  $('be').textContent = r.ok ? '' : r.error; drawM(); drawCard(); };
$('addb').onclick = () => addF(); $('addd').onclick = () => addF(undefined, false, true);
$('bmain').ondragover = (e) => e.preventDefault(); $('bmain').ondrop = (e) => { e.preventDefault(); if (BF !== 'snaps' && cur) addF([...e.dataTransfer.files].map((f) => totem.pathFor(f))); };
segBuild($('btabs'), BTABS, 'mods', (k) => { kind = k; SELF.clear(); drawM(); });

// ----- точки восстановления -----
const snapRow = (s, i) => `<div class=bsr data-s="${esc(s.id)}">${ic(['history', 'puzzle', 'star'][i % 3])}<span><b>${esc(s.label)}</b><small>${esc(fmtWhen(s.time))} · модов: ${s.mods}</small></span><button class=ib data-a=sm title="Действия">${ic('dots')}</button></div>`;
const snapMenu = (btn, id, sid, after) => showMenu(btn, [{ t: 'Восстановить', i: 'refresh', f: async () => { if (!(await ask('Вернуть сборку (моды, ресурс-паки, шейдеры, конфиги) к этой точке? Текущее состояние сохранится в новую точку.', 'Вернуть'))) return; const r = await totem.instRestore(id, sid); $('be').textContent = r.ok ? '' : r.error; if (r.ok) toast('Сборка восстановлена'); after(); } },
  { t: 'Удалить точку', i: 'trash', d: 1, f: async () => { const r = await totem.instSnapDel(id, sid); $('be').textContent = r.ok ? '' : r.error; after(); } }]);
const drawSnapsMain = async () => { const id = cur, L = await totem.instSnaps(id); if (cur !== id) return;
  $('bsm').innerHTML = `<div class=btool><b>Точки восстановления: ${esc(curInst()?.name || '')}</b><span class=grow></span><button class="btn sm" data-a=snap>${ic('plus')}Создать точку</button></div><div class=btrows style="padding:10px;display:flex;flex-direction:column;gap:8px">${L.map(snapRow).join('') || '<p class=empty>Точек пока нет.</p>'}</div>`; };
$('bsm').onclick = (e) => { const b = e.target.closest('[data-a]'); if (!b) return; if (b.dataset.a === 'snap') makeSnap(cur); else if (b.dataset.a === 'sm') snapMenu(b, cur, b.closest('.bsr').dataset.s, () => { drawSnapsMain(); drawCard(); }); };
const drawAllSnaps = async () => { const parts = []; for (const i of INST) { const L = await totem.instSnaps(i.id); parts.push(`<div class=glass data-i="${esc(i.id)}"><h3>${gIcon('i')}${esc(i.name)} <span class=mut style="font-size:13px;font-weight:400">${esc(i.mc)} · ${esc(LN[i.loader] || i.loader)}</span><span class=grow></span><button class="btn ghost sm" data-a=snap>${ic('plus')}Создать точку</button></h3><div class=bsl2 style="gap:6px">${L.map(snapRow).join('') || '<p class=mut style="margin:0;font-size:13px">Точек нет.</p>'}</div></div>`); }
  if (BF === 'snaps') $('ball').innerHTML = parts.join('') || '<p class=empty>Сборок пока нет.</p>'; };
$('ball').onclick = (e) => { const b = e.target.closest('[data-a]'); if (!b) return; const id = b.closest('[data-i]')?.dataset.i; if (!id) return; if (b.dataset.a === 'snap') makeSnap(id); else if (b.dataset.a === 'sm') snapMenu(b, id, b.closest('.bsr').dataset.s, drawAllSnaps); };

// ----- проверка сборки и журнал ошибок -----
const findHtml = (L, bid) => L.map((f) => `<div class="fd ${esc(f.level)}" data-b="${esc(bid || '')}">${ic(f.level === 'info' ? 'info' : 'warn')}<div><b>${esc(f.title)}</b>${f.detail ? `<p>${esc(f.detail)}</p>` : ''}${f.files?.length ? `<div class=chips>${f.files.map((x) => `<span class=chip title="${esc(x)}">${esc(x)}</span>`).join('')}</div>` : ''}
<div class=fa>${(f.files || []).length && ['disable', 'update'].includes(f.fix) ? f.files.slice(0, 6).map((x) => `<button class="btn ghost" data-fa=off data-f="${esc(x)}">Выключить ${esc(x.length > 26 ? x.slice(0, 24) + '…' : x)}</button>`).join('') : ''}${f.search ? `<button class="btn ghost" data-fa=cat data-q="${esc(f.search)}">${ic('catalog')}Найти в каталоге</button>` : ''}${['ram', 'jvm', 'java'].includes(f.fix) ? `<button class="btn ghost" data-fa=set>${ic('gear')}Открыть настройки</button>` : ''}</div></div></div>`).join('');
const findClick = async (e) => { const b = e.target.closest('[data-fa]'); if (!b) return; const fd = b.closest('.fd'), bid = fd.dataset.b || cur, a = b.dataset.fa;
  if (a === 'off') { const r = await totem.filesToggle(bid, b.dataset.f); if (r.ok) { b.disabled = true; b.textContent = 'Выключено ✓'; toast('Мод выключен. Запустите сборку снова'); if (bid === cur) { drawM(); drawCard(); } } else toast(r.error, 1); }
  else if (a === 'cat') { $('chkm').classList.remove('on'); $('errm').classList.remove('on'); openCatalog({ inst: bid, q: b.dataset.q }); } else if (a === 'set') { $('chkm').classList.remove('on'); $('errm').classList.remove('on'); go('st'); } };
$('chkl').onclick = findClick; $('errl').onclick = findClick; $('chkx').onclick = () => $('chkm').classList.remove('on');
const runCheck = async () => { if (!cur) return; const i = curInst(); busyOn('Проверяем моды сборки…'); const r = await totem.instCheck(cur); busyOff(); if (!r.ok) return toast(r.error, 1);
  const er = r.findings.filter((f) => f.level === 'error').length, wr = r.findings.filter((f) => f.level === 'warn').length;
  $('chkt').textContent = `Проверка сборки «${i.name}»`; $('chksub').textContent = `Проверено модов: ${r.count}. Ошибок: ${er}, предупреждений: ${wr}.`;
  $('chkl').innerHTML = r.findings.length ? findHtml(r.findings, cur) : '<div class="fd info"><div><b>Проблем не найдено</b><p>Зависимости на месте, дубликатов и несовместимых пар не видно. Если игра всё равно не запускается — после попытки запуска лаунчер разберёт лог и покажет причину в «Ошибки».</p></div></div>'; $('chkm').classList.add('on'); };
const errHtml = (L) => L.map((e, k) => `<details class=eri ${k === 0 ? 'open' : ''} data-id="${esc(e.id)}"><summary>${ic('warn')}<span style="flex:1;min-width:0"><b>${esc(e.title)}</b><small>${esc(fmtWhen(e.time))}${e.build?.name ? ' · ' + esc(e.build.name) + ' (' + esc(e.build.mc) + ', ' + esc(LN[e.build.loader] || e.build.loader) + ')' : ''}</small></span><button class=ib data-a=edel title="Удалить запись">${ic('trash')}</button></summary>
<div class=eb>${e.message ? `<p class=mut style="margin:0">${esc(e.message)}</p>` : ''}${findHtml(e.findings || [], e.build?.id)}${e.raw ? `<details><summary class=mut style="cursor:pointer">Показать полный лог</summary><pre class=raw>${esc(e.raw)}</pre><div class=fa style="margin-top:6px;display:flex"><button class="btn ghost sm" data-a=ecopy>${ic('copy')}Копировать лог</button></div></details>` : ''}</div></details>`).join('');
const openErrs = async (bid) => { ERRS = await totem.errList(); const L = bid ? ERRS.filter((e) => e.build?.id === bid) : ERRS; $('errsub').textContent = bid ? `Последние ошибки сборки «${INST.find((x) => x.id === bid)?.name || ''}». Лаунчер разбирает лог и указывает, какие моды мешают запуску.` : 'Лаунчер разбирает лог неудачного запуска и указывает, какие моды мешают.';
  $('errl').innerHTML = L.length ? errHtml(L) : '<p class=empty>Ошибок нет. Если сборка не запустится, причина появится здесь.</p>'; $('errl').dataset.b = bid || ''; $('errm').classList.add('on'); };
$('errl').addEventListener('click', async (e) => { const b = e.target.closest('[data-a]'); if (!b) return; const id = b.closest('.eri')?.dataset.id; if (b.dataset.a === 'edel') { e.preventDefault(); ERRS = await totem.errRemove(id); openErrs($('errl').dataset.b || ''); drawCard(); } else if (b.dataset.a === 'ecopy') { const x = ERRS.find((y) => y.id === id); if (x) { await totem.copyText(x.raw); toast('Лог скопирован'); } } });
$('errclr').onclick = async () => { if (!(await ask('Удалить все записи об ошибках?', 'Удалить'))) return; ERRS = await totem.errClear(); openErrs($('errl').dataset.b || ''); drawCard(); }; $('errx').onclick = () => $('errm').classList.remove('on');
// игра завершилась с ошибкой: окно с быстрыми исправлениями показывает диагностика запуска, а подробный разбор «кто с кем конфликтует» ложится в журнал
totem.onErrNew((r) => { ERRS.unshift(r); if ($('p-bl').classList.contains('on')) drawCard(); });
totem.errList().then((l) => { ERRS = l; }).catch(() => {});

// ----- окно «Создать сборку» (поверх всего): новая сборка или получение сборки друга по коду -----
let CBM = 0, cbInfo = null, cbSeq = 0, cbNameTouched = false;
const fillBv = () => { const cv = $('bv').value; $('bv').innerHTML = V.filter((v) => v.type === 'release').map((v) => `<option>${esc(v.id)}</option>`).join(''); if (cv) $('bv').value = cv; };
const cbMode = (m) => { CBM = m; const sg = $('cbseg'); sg.querySelectorAll('button').forEach((b) => b.classList.toggle('on', +b.dataset.s === m)); sg.querySelector('.ind2').style.transform = `translateX(${m * 100}%)`;
  $('cbnew').hidden = m !== 0; $('cbcode').hidden = m !== 1; $('bc').innerHTML = ic(m ? 'dl' : 'plus') + (m ? 'Получить сборку' : 'Создать'); $('bc').disabled = m === 1 && !cbInfo; $('cbe').textContent = ''; };
const openCreate = (mode = 0) => { if (!$('bv').options.length) { fillBv(); if (!V.length) loadV().then(fillBv); } cbMode(mode); $('cbm').classList.add('on'); setTimeout(() => (mode ? $('bcode') : $('bn')).focus(), 80); };
const closeCreate = () => $('cbm').classList.remove('on');
$('cbseg').onclick = (e) => { const b = e.target.closest('button'); if (b) { cbMode(+b.dataset.s); setTimeout(() => (CBM ? $('bcode') : $('bn')).focus(), 60); } };
$('cbx').onclick = $('cbno').onclick = closeCreate; $('cbm').onmousedown = (e) => { if (e.target === $('cbm')) closeCreate(); };
const LNAME = { fabric: 'Fabric', forge: 'Forge', neoforge: 'NeoForge', vanilla: 'Vanilla' };
const infoChips = (s) => `<span class=chip>${ic('puzzle')}Модов: <b>${s.mods}</b>${s.off ? ` (выключено: ${s.off})` : ''}</span>${s.resourcepacks ? `<span class=chip>${ic('image')}Ресурс-паков: <b>${s.resourcepacks}</b></span>` : ''}${s.shaders ? `<span class=chip>${ic('sun')}Шейдеров: <b>${s.shaders}</b></span>` : ''}`;
let cbT = 0; $('bcode').oninput = () => { clearTimeout(cbT); const seq = ++cbSeq, v = $('bcode').value; cbInfo = null; $('bc').disabled = true; $('bcinfo').hidden = true; $('bcnl').hidden = true; $('cbe').textContent = '';
  if (!v.trim()) return; cbT = setTimeout(async () => { const r = await totem.sharePeek(v); if (seq !== cbSeq) return;
    if (!r.ok) { $('cbe').textContent = r.error; return; } cbInfo = r.info; $('bcinfo').innerHTML = `<span class=chip>${ic('grid')}Minecraft <b>${esc(r.info.mc)}</b></span><span class=chip>${ic('anvil')}${esc(LNAME[r.info.loader] || r.info.loader)}</span>` + infoChips(r.info);
    $('bcinfo').hidden = false; $('bcnl').hidden = false; if (!cbNameTouched || !$('bcn').value) { $('bcn').value = r.info.name || 'Сборка друга'; cbNameTouched = false; } $('bc').disabled = false; }, 160); };
$('bcn').oninput = () => { cbNameTouched = true; };
const importCode = async () => { const code = $('bcode').value, name = $('bcn').value.trim() || cbInfo?.name || 'Сборка друга'; if (!cbInfo) return;
  if (BUSY.includes(GS.state)) { $('cbe').textContent = 'Дождитесь окончания текущей загрузки или остановите игру.'; return; }
  closeCreate(); const r = await dmRun(`Сборка «${name}» по коду`, () => totem.shareImport({ code, name }));
  if (r.cancelled) return toast('Загрузка отменена'); if (!r.ok) return toast(r.error || 'Не удалось получить сборку', 1);
  $('bcode').value = ''; cbInfo = null; INST = await totem.instList(); cur = r.inst.id; BF = 'all'; selectItem('i', r.inst.id); if ($('p-bl').classList.contains('on')) drawB();
  toast(`Сборка «${r.inst.name}» скачана${r.missing ? `, но ${r.missing} файл(ов) не нашлось на Modrinth` : ''}. Дальше установится игра`); installAndWait(r.inst.id); };
$('bc').onclick = async () => { $('cbe').textContent = ''; if (CBM === 1) return importCode();
  if (!$('bv').value) { $('cbe').textContent = 'Список версий Minecraft не загружен: проверьте интернет и откройте вкладку «Загрузки».'; return; } $('bc').disabled = true; const r = await totem.instCreate({ name: $('bn').value, mc: $('bv').value, loader: $('bk').value }); $('bc').disabled = false;
  if (!r.ok) { $('cbe').textContent = r.error; return; } $('bn').value = ''; closeCreate(); await loadB(); cur = r.inst.id; selectItem('i', r.inst.id); go('home'); installAndWait(r.inst.id); };
$('bcreate').onclick = () => openCreate(0);
$('bn').onkeydown = (e) => { if (e.key === 'Enter') $('bc').click(); }; $('bcn').onkeydown = (e) => { if (e.key === 'Enter' && !$('bc').disabled) $('bc').click(); };

// ----- полный сброс данных лаунчера (Настройки → Игра, внизу) -----
$('rstall').onclick = async () => { if (!(await ask('ВНИМАНИЕ! Лаунчер будет ПОЛНОСТЬЮ очищен: удалятся все сборки, карты, миры, версии Minecraft, моды, аккаунты, скины и настройки. Запущенная игра закроется. Это нельзя отменить.\n\nЛаунчер закроется, останется маленькое окно с прогрессом, а после очистки лаунчер откроется заново, как будто вы его только что установили.', 'Да, удалить всё', 'Отмена'))) return;
  const r = await totem.resetAll(); if (!r.ok) toast(r.error || 'Не удалось начать сброс', 1); };

// ----- «Поделиться»: код сборки (только файлы из каталога) -----
let shrSeq = 0;
const shareOpen = async (id) => { const i = INST.find((x) => x.id === id); if (!i) return; const seq = ++shrSeq;
  $('shrt').textContent = `Поделиться сборкой «${i.name}»`; $('shrc').value = ''; $('shrc').placeholder = 'Готовлю код…'; $('shri').innerHTML = ''; $('shrw').hidden = true; $('shre').textContent = ''; $('shrcp').disabled = true; $('shrs').hidden = false; $('shrm').classList.add('on');
  const r = await totem.shareMake(id); if (seq !== shrSeq || !$('shrm').classList.contains('on')) return;
  if (!r.ok) { $('shrc').placeholder = ''; $('shrs').hidden = true; $('shre').textContent = r.offline ? 'Нет связи с Modrinth: код делается по данным каталога. Проверьте интернет и попробуйте ещё раз.' : r.error; return; }
  $('shrc').value = r.code; $('shrcp').disabled = false; $('shri').innerHTML = infoChips(r.stats) + `<span class=chip>${ic('scroll')}Длина кода: <b>${r.code.length}</b> симв.</span>`;
  if (r.manualCount) { $('shrw').hidden = false; $('shrw').textContent = `Не вошло в код (${r.manualCount}): ${r.manual.join(', ')}${r.manualCount > r.manual.length ? ' и др.' : ''}.\nЭто файлы, добавленные вручную: без сервера через код передаются только файлы из каталога, поэтому у друга их не будет.`; } };
$('shrcp').onclick = async () => { const t = $('shrc').value; if (!t) return; try { await navigator.clipboard.writeText(t); } catch { $('shrc').select(); document.execCommand('copy'); } toast('Код скопирован. Отправьте его другу'); };
const closeShare = () => { shrSeq++; $('shrm').classList.remove('on'); }; $('shrx').onclick = $('shrno').onclick = closeShare; $('shrm').onmousedown = (e) => { if (e.target === $('shrm')) closeShare(); };
document.addEventListener('keydown', (e) => { if (e.key !== 'Escape') return; if ($('cbm').classList.contains('on') && !$('askm').classList.contains('on')) closeCreate(); else if ($('shrm').classList.contains('on')) closeShare(); });


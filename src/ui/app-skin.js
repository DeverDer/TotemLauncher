'use strict';
// Часть интерфейса (раньше всё лежало в одном app.js на 130 КБ). Скин на главной, настройки, хранилище, файловый менеджер, подтверждения.
// Скрипты подключаются по порядку в main.html и делят общую область видимости: порядок менять нельзя.
// ---------- скины: карточка на главной, 3D-персонаж и редактор ----------
const Vh = Skin.makeViewer($('hv'), { follow: true, auto: true, lockPitch: true }), Vs = Skin.makeViewer($('sv'), { auto: true }), tc = $('ed').getContext('2d', { willReadFrequently: true });
if (Vh) Vh.set({ rx: 0.32, z: +(80 * 0.9 ** 3).toFixed(2), ry: 0 }); // по умолчанию приближено на 3 «крутки» колёсика if (Vs) Vs.set({ rx: 0.22, z: 72 }); if (Vs) Vs.on = false;
let SKL = [], skIdx = 0, tool = 'pen', curSkin = null, Us = [], Rs = [], down = false, last = null, zoom = 8;
const steveCv = (slim) => { const c = document.createElement('canvas'); c.width = c.height = 64; Skin.steve(c.getContext('2d'), slim); return c; };
const skinSrc = (s) => new Promise((ok) => { if (s.id === 'steve') return ok(steveCv(false)); const im = new Image(); im.onload = () => ok(im); im.src = 'data:image/png;base64,' + s.png; });
const skinPair = async (s) => { const src = await skinSrc(s), c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(src, 0, 0);
  const d = x.getImageData(0, 0, 64, 64).data, sl = s.model === 'slim', mk = (toSlim) => { const o = Skin.convertArms(d, sl, toSlim), cc = document.createElement('canvas'); cc.width = cc.height = 64; cc.getContext('2d').putImageData(new ImageData(o, 64, 64), 0, 0); return cc.toDataURL('image/png').split(',')[1]; };
  return { wide: mk(false), slim: mk(true) }; };
const applyActive = async () => { try { const s = SKL[skIdx]; if (!s) return; const p = await skinPair(s); totem.skinApply(p.wide, p.slim); } catch {} };
const showSkin = async (dir) => { const s = SKL[skIdx] || SKL[0]; $('skname').textContent = s.name; applyActive(); if (!Vh) return; const src = await skinSrc(s); if (dir) Vh.change(src, s.model === 'slim', dir); else Vh.set({ src, slim: s.model === 'slim' }); };
let ELYSK = null; // скин текущего аккаунта Ely.by (его меняют на сайте ely.by, у нас он только показывается)
const loadSkins = async () => { SET = await totem.getSettings(); const acc = ACC?.accounts?.find((a) => a.id === ACC.current); ELYSK = null;
  if (acc?.type === 'ely') { const r = await totem.elySkin(acc.name).catch(() => null); if (r?.ok && r.png) ELYSK = { id: 'ely', name: 'Скин Ely.by · ' + acc.name, model: r.model, png: r.png, ely: true }; }
  SKL = [...(ELYSK ? [ELYSK] : []), { id: 'steve', name: 'Steve (по умолчанию)', model: 'classic' }, ...(await totem.skinsList())];
  skIdx = ELYSK ? 0 : Math.max(0, SKL.findIndex((s) => s.id === SET.currentSkin)); await showSkin(); };
const stepSkin = (d) => { if (SKL.length < 2) return; skIdx = (skIdx + d + SKL.length) % SKL.length; if (SKL[skIdx].id !== 'ely') totem.setSettings({ currentSkin: SKL[skIdx].id }); showSkin(d); };
$('skp').onclick = () => stepSkin(-1); $('skn').onclick = () => stepSkin(1); $('skrf').onclick = loadSkins;
window.addEventListener('mousemove', (e) => { if (!Vh || !$('p-home').classList.contains('on')) return; const r = $('hv').getBoundingClientRect(), cl = (v) => Math.max(-1, Math.min(1, v));
  Vh.look(cl((e.clientX - (r.left + r.width / 2)) / (innerWidth * 0.45)), cl((e.clientY - (r.top + r.height * 0.25)) / (innerHeight * 0.45))); });
const snap = () => tc.getImageData(0, 0, 64, 64), sync = () => Vs && Vs.set({ src: $('ed') }), slim = () => $('sm').value === 'slim';
const px = (e) => { const r = $('ed').getBoundingClientRect(), c = (v) => Math.min(63, Math.max(0, v)); return [c(Math.floor((e.clientX - r.left) / r.width * 64)), c(Math.floor((e.clientY - r.top) / r.height * 64))]; };
const dot = (x, y) => { if (tool === 'er') tc.clearRect(x, y, 1, 1); else { tc.fillStyle = $('col').value; tc.fillRect(x, y, 1, 1); } };
const line = (a, b) => { let [x0, y0] = a; const [x1, y1] = b, dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy; for (;;) { dot(x0, y0); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } } };
const flood = (x, y) => { const im = snap(), d = im.data, i0 = (y * 64 + x) * 4, t = [d[i0], d[i0 + 1], d[i0 + 2], d[i0 + 3]], c = $('col').value, n = tool === 'er' ? [0, 0, 0, 0] : [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16), 255];
  if (t.every((v, k) => v === n[k])) return; const st = [[x, y]], eq = (i) => d[i] === t[0] && d[i + 1] === t[1] && d[i + 2] === t[2] && d[i + 3] === t[3];
  while (st.length) { const [a, b] = st.pop(); if (a < 0 || b < 0 || a > 63 || b > 63) continue; const i = (b * 64 + a) * 4; if (!eq(i)) continue; d.set(n, i); st.push([a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]); } tc.putImageData(im, 0, 0); };
const push = () => { Us.push(snap()); if (Us.length > 50) Us.shift(); Rs = []; };
$('ed').onpointerdown = (e) => { $('ed').setPointerCapture(e.pointerId); push(); const p = px(e); if (tool === 'fill') flood(...p); else { down = true; line(p, p); last = p; } sync(); };
$('ed').onpointermove = (e) => { if (!down) return; const p = px(e); line(last, p); last = p; sync(); }; $('ed').onpointerup = () => { down = false; };
$('undo').onclick = () => { if (!Us.length) return; Rs.push(snap()); tc.putImageData(Us.pop(), 0, 0); sync(); }; $('redo').onclick = () => { if (!Rs.length) return; Us.push(snap()); tc.putImageData(Rs.pop(), 0, 0); sync(); };
document.querySelectorAll('[data-tool]').forEach((b) => (b.onclick = () => { tool = b.dataset.tool; document.querySelectorAll('[data-tool]').forEach((x) => x.classList.toggle('on', x === b)); }));
$('wrapEd').onwheel = (e) => { e.preventDefault(); zoom = Math.min(16, Math.max(3, zoom + (e.deltaY < 0 ? 1 : -1))); $('ed').style.width = $('ed').style.height = 64 * zoom + 'px'; };
$('ov').onchange = () => Vs && Vs.set({ ov: $('ov').checked }); $('sm').onchange = () => Vs && Vs.set({ slim: slim() });
const baseSkin = () => { const b = $('sb').value; if (b === 'steve') Skin.steve(tc, slim()); else if (b === 'mannequin') Skin.blank(tc, slim()); else tc.clearRect(0, 0, 64, 64); };
const loadImg = (src) => new Promise((r) => { const im = new Image(); im.onload = () => { push(); tc.clearRect(0, 0, 64, 64); tc.drawImage(im, 0, 0); sync(); r(); }; im.src = src; });
// тонкие серые границы частей тела на картине редактора: рамка каждой части (голова, тело, руки, ноги, основной и внешний слой) и бледные линии между гранями
const drawGuides = () => { const g = $('edg'); if (!g || !window.Skin?._t) return; const { PARTS, faces } = Skin._t, sl = $('sm').value === 'slim', out = [];
  for (const [, , s, ub, uo] of PARTS(sl)) for (const [u, v] of [ub, uo]) { const [w, h, d] = s; for (const [x, y, fw, fh] of Object.values(faces(u, v, w, h, d))) out.push(`<rect class=fc x="${x}" y="${y}" width="${fw}" height="${fh}"/>`); out.push(`<rect class=pt x="${u}" y="${v}" width="${2 * d + 2 * w}" height="${d + h}"/>`); }
  g.innerHTML = out.join(''); };
const skTab = (i) => { if (i === 1) drawGuides(); document.querySelectorAll('#skt button').forEach((b, j) => b.classList.toggle('on', j === i)); $('skt').querySelector('.ind2').style.transform = `translateX(${i * 100}%)`; $('skr').style.transform = `translateX(${-100 / 3 * i}%)`; document.querySelector('.skg').classList.toggle('cat', i === 2); window.dispatchEvent(new CustomEvent('sktab', { detail: i })); };
$('skt').onclick = (e) => { const b = e.target.closest('button'); if (b) skTab(+b.dataset.s); };
$('newb').onclick = () => { push(); baseSkin(); curSkin = null; $('sn2').value = 'Новый скин'; sync(); };
$('imp').onclick = async () => { try { const r = await totem.skinImport(); if (!r.ok) { if (r.error) toast(r.error, 1); return; }
  const im = await new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = 'data:' + r.mime + ';base64,' + r.data; }); if (!im) return toast('Не удалось прочитать изображение', 1);
  const w = im.naturalWidth, hh = im.naturalHeight, cv = (W, H, f) => { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; f(x); return x.getImageData(0, 0, W, H).data; };
  let out = null, note = ''; if (w === 64 && hh === 64) out = cv(64, 64, (x) => x.drawImage(im, 0, 0)); else if (w === 64 && hh === 32) { out = Skin.legacy(cv(64, 32, (x) => x.drawImage(im, 0, 0))); note = 'Формат 64×32 преобразован в 64×64'; }
  else if (await ask(`Размер ${w}×${hh} не похож на скин. Преобразовать как фото? Оно будет «надето» на лицевую сторону модели, потом его можно дорисовать.`, 'Преобразовать')) { const k = Math.max(16 / w, 32 / hh); out = Skin.photo(cv(16, 32, (x) => x.drawImage(im, (16 - w * k) / 2, (32 - hh * k) / 2, w * k, hh * k))); note = 'Фото преобразовано в скин'; }
  if (!out) return; push(); tc.putImageData(new ImageData(out, 64, 64), 0, 0); const sl = Skin.isSlim(out); $('sm').value = sl ? 'slim' : 'classic'; if (Vs) Vs.set({ slim: sl }); sync(); curSkin = null; $('sn2').value = r.name;
  $('sw').textContent = note; toast(sl ? 'Скин импортирован: тонкие руки (Slim)' : 'Скин импортирован'); } catch (e) { toast('Ошибка импорта: ' + e.message, 1); } };
const b64 = () => $('ed').toDataURL('image/png').split(',')[1];
$('sav').onclick = async () => { const r = await totem.skinPut({ id: curSkin, name: $('sn2').value, model: $('sm').value, data: b64() }); if (!r.ok) return toast(r.error, 1); curSkin = r.entry.id; toast('Скин сохранён'); loadS(); skTab(0); };
$('exp').onclick = async () => { const r = await totem.skinExport($('sn2').value, b64()); if (!r.ok) toast(r.error, 1); };
$('tpl').onclick = () => { const c = document.createElement('canvas'); c.width = c.height = 64; Skin.blank(c.getContext('2d'), slim()); totem.skinExport('шаблон', c.toDataURL('image/png').split(',')[1]); };
const loadS = async () => { await loadSkins(); const cid = ELYSK ? 'ely' : (SET.currentSkin || 'steve');
  $('sl').innerHTML = `<div class="skc add" data-s=new><div class=skf>${ic('plus', 'big')}</div><div class=skn>Новый скин</div></div>` + SKL.map((s, i) => `<div class="skc${s.id === cid || (s.id === 'ely' && skIdx === 0 && ELYSK) ? ' cur' : ''}" style="animation-delay:${i * 40}ms"><div class=skf><canvas width=80 height=160 data-i="${esc(s.id)}"></canvas></div><div class=skn title="${esc(s.name)}">${esc(s.name)}</div><div class=ska><button class="btn sm" data-s=use data-i="${esc(s.id)}">${ic('check')}${s.id === 'ely' ? 'Ваш скин' : s.id === cid ? 'Применён' : 'Применить'}</button><button class="btn ghost sm" data-s=ed data-i="${esc(s.id)}">${ic('pen')}Править</button>${s.id === 'steve' || s.id === 'ely' ? '' : `<button class="btn red sm" data-s=del data-i="${esc(s.id)}">${ic('trash')}</button>`}</div></div>`).join('');
  for (const c of $('sl').querySelectorAll('canvas[data-i]')) { const s = SKL.find((x) => x.id === c.dataset.i); skinSrc(s).then((src) => Skin.drawFront(c.getContext('2d'), src, s.model === 'slim')); } };
$('sl').onclick = async (e) => { const b = e.target.closest('[data-s]'); if (!b) return; const id = b.dataset.i, act = b.dataset.s, s = SKL.find((x) => x.id === id);
  if (act === 'new') { push(); baseSkin(); curSkin = null; $('sn2').value = 'Новый скин'; sync(); skTab(1); }
  if (act === 'ed') { if (id === 'steve') { push(); Skin.steve(tc, false); sync(); curSkin = null; $('sn2').value = 'Steve (копия)'; $('sm').value = 'classic'; } else if (id === 'ely') { await loadImg('data:image/png;base64,' + s.png); curSkin = null; $('sn2').value = s.name.replace('Скин Ely.by · ', 'Ely.by ') + ' (копия)'; $('sm').value = s.model; toast('Это копия вашего скина с Ely.by: сохраните её как отдельный скин'); } else { await loadImg('data:image/png;base64,' + s.png); curSkin = id; $('sn2').value = s.name; $('sm').value = s.model; }
    if (Vs) Vs.set({ slim: slim() }); skTab(1); }
  if (act === 'use') { if (id === 'ely') { toast('Скин аккаунта Ely.by меняется на сайте ely.by и подтягивается автоматически'); return; } await totem.setSettings({ currentSkin: id }); loadS(); }
  if (act === 'del' && (await ask('Удалить скин «' + s.name + '»?', 'Удалить'))) { await totem.skinRemove(id); if (curSkin === id) curSkin = null; if (SET.currentSkin === id) await totem.setSettings({ currentSkin: '' }); loadS(); } };
window.SKREADY = true;

// ---------- настройки, хранилище, файловый менеджер ----------
const gbText = (m) => String(+(m / 1024).toFixed(2)).replace('.', ',') + ' ГБ';
const ramUp = () => { const r = $('ram'); r.style.setProperty('--p', ((r.value - r.min) / (r.max - r.min) * 100) + '%'); $('ramv').textContent = gbText(+r.value);
  const v = +r.value, mx = +r.max; $('ramw').textContent = v < 2048 ? 'Для модов лучше от 3 ГБ' : v > mx * 0.8 ? 'Много: системе может не хватить памяти' : ''; };
// внешний вид, зависящий от настроек: классы эффектов, яркость/размытие фона, свой фон
const applyUi = () => { const b = document.body.classList; b.toggle('noanim', SET.anim === false); b.toggle('nohover', SET.hoverFx === false); b.toggle('notrans', SET.transFx === false); b.toggle('noaura', SET.playAura === false);
  if (window.setCustomBg) setCustomBg(SET.bgCustomUrl || ''); if (window.setBgLook) setBgLook(SET.bgBright ?? 100, !!SET.bgBlur); if (window.setHomeBg) setHomeBg(SET.bgHome || 'portal');
  if (window.Winter) Winter.sync(SET); // WINTER
};
const cfState = (t, c) => { const e = $('cfst'); e.textContent = t; e.className = 'tag ' + (c || ''); };
const loadSettings = async () => { SET = await totem.getSettings(); document.querySelectorAll('[data-k]').forEach((e) => { const v = SET[e.dataset.k]; e.type === 'checkbox' ? (e.checked = !!v) : (e.value = v || ''); });
  const r = $('ram'); r.min = 1024; r.max = SET.maxRam; r.step = 256; r.value = Math.min(SET.ram, SET.maxRam); $('ramh').textContent = `Доступно для выделения: ${gbText(SET.maxRam)} (1 ГБ остаётся системе)`; ramUp();
  $('bgbr').value = SET.bgBright ?? 100; bgbUp(); $('skcols').value = SET.skinCols ?? 4; skcUp(); applyUi(); cfState(SET.curseforgeKey ? 'ключ сохранён' : 'ключ не задан', SET.curseforgeKey ? 'ok' : '');
  drawBgp(); drawThm(); const i = await totem.storageInfo(); $('pth').textContent = i.path; $('sz').textContent = mb(i.bytes); };
const skcUp = () => { const r = $('skcols'); r.style.setProperty('--p', ((r.value - r.min) / (r.max - r.min) * 100) + '%'); $('skcolsv').textContent = r.value; };
$('skcols').oninput = () => { skcUp(); window.SkinCat?.setCols($('skcols').value); };
$('skcols').onchange = async () => { const v = +$('skcols').value, r = await totem.setSettings({ skinCols: v }); if (r.ok) SET.skinCols = v; else $('se').textContent = r.error; };
const bgbUp = () => { const r = $('bgbr'); r.style.setProperty('--p', ((r.value - r.min) / (r.max - r.min) * 100) + '%'); $('bgbv').textContent = r.value + '%'; };
$('ram').oninput = ramUp; $('ram').onchange = async () => { const x = await totem.setSettings({ ram: +$('ram').value }); $('se').textContent = x.ok ? '' : x.error; };
const ramStep = async (d) => { const r = $('ram'), v = Math.max(+r.min, Math.min(+r.max, +r.value + d)); if (v === +r.value) return; r.value = v; ramUp(); const x = await totem.setSettings({ ram: v }); $('se').textContent = x.ok ? '' : x.error; };
$('ramup').onclick = () => ramStep(512); $('ramdn').onclick = () => ramStep(-512);
$('bgbr').oninput = () => { bgbUp(); if (window.setBgLook) setBgLook($('bgbr').value, SET.bgBlur); };
$('bgbr').onchange = async () => { const v = +$('bgbr').value, r = await totem.setSettings({ bgBright: v }); if (r.ok) SET.bgBright = v; else $('se').textContent = r.error; };
document.querySelectorAll('[data-k]').forEach((e) => (e.onchange = async () => { const v = e.type === 'checkbox' ? e.checked : e.type === 'number' ? (+e.value || 0) : e.value; const r = await totem.setSettings({ [e.dataset.k]: v }); $('se').textContent = r.ok ? '' : r.error; if (r.ok) loadSettings(); }));
// левое меню разделов настроек
document.querySelectorAll('.sti').forEach((b) => (b.onclick = () => { document.querySelectorAll('.sti').forEach((x) => x.classList.toggle('on', x === b)); document.querySelectorAll('.ss').forEach((x) => x.classList.toggle('on', x.id === 'ss-' + b.dataset.s)); $('stmain').scrollTop = 0; if (b.dataset.s === 'files') fload(); }));
// API-ключи
$('cfeye').onclick = () => { const k = $('cfkey'); k.type = k.type === 'password' ? 'text' : 'password'; };
$('cfchk').onclick = async () => { const k = $('cfkey').value; if (!k.trim()) { cfState('ключ пустой', 'bad'); return; } $('cfchk').disabled = true; cfState('проверяем…'); const r = await totem.cfCheck(k); $('cfchk').disabled = false;
  if (r.ok) { cfState('ключ работает', 'ok'); const s = await totem.setSettings({ curseforgeKey: k }); if (s.ok) SET.curseforgeKey = k; } else { cfState(r.offline ? 'нет интернета' : 'ключ не подошёл', 'bad'); toast(r.error || 'Не удалось проверить ключ', 1); } };
$('elyset').onclick = () => elyOpen();
$('opn').onclick = () => totem.storageOpen(); $('cln').onclick = async () => { const r = await totem.storageClean(); $('se').textContent = r.ok ? 'Освобождено ' + mb(r.freed) : r.error; loadSettings(); };
let fcur = '', fsel = null, clip = null; const J = (a, b) => (a ? a + '/' + b : b);
const fload = async () => { fsel = null; const r = await totem.fmList(fcur); if (!r.ok) { $('fe').textContent = r.error; return; } $('fp').textContent = '…/' + fcur;
  $('fl').innerHTML = r.r.map((f) => `<div class=row data-n="${esc(f.name)}" data-d=${f.dir ? 1 : 0}><span>${ic(f.dir ? 'folder' : 'info')} ${esc(f.name)}</span><span class=mut>${esc(f.type)}${f.size == null ? '' : ' · ' + sz2(f.size)} · ${new Date(f.mtime).toLocaleString()}</span></div>`).join('') || '<p class=empty>Папка пуста</p>'; };
const fdo = async (p) => { const r = await p; $('fe').textContent = r.ok ? '' : r.error; fload(); };
$('fl').onclick = (e) => { const r = e.target.closest('.row'); if (!r) return; $('fl').querySelectorAll('.row').forEach((x) => x.classList.remove('sel')); r.classList.add('sel'); fsel = r.dataset.n; $('fn').value = fsel; };
$('fl').ondblclick = (e) => { const r = e.target.closest('.row'); if (r && r.dataset.d === '1') { fcur = J(fcur, r.dataset.n); fload(); } };
document.querySelectorAll('[data-go]').forEach((c) => (c.onclick = () => { fcur = c.dataset.go; fload(); }));
$('fup').onclick = () => { fcur = fcur.split('/').slice(0, -1).join('/'); fload(); }; $('frf').onclick = fload;
const need = () => { if (!fsel) { $('fe').textContent = 'Выберите файл или папку'; return false; } return true; };
$('fmk').onclick = () => fdo(totem.fmMkdir(fcur, $('fn').value)); $('frn').onclick = () => need() && fdo(totem.fmRename(J(fcur, fsel), $('fn').value));
$('fcp').onclick = () => { if (need()) { clip = { m: 'cp', p: J(fcur, fsel) }; $('fcb').textContent = 'Буфер (копия): ' + fsel; } }; $('fct').onclick = () => { if (need()) { clip = { m: 'mv', p: J(fcur, fsel) }; $('fcb').textContent = 'Буфер (перенос): ' + fsel; } };
$('fps').onclick = () => { if (!clip) { $('fe').textContent = 'Буфер пуст'; return; } const c = clip; if (c.m === 'mv') { clip = null; $('fcb').textContent = ''; } fdo(c.m === 'cp' ? totem.fmCopy(c.p, fcur) : totem.fmMove(c.p, fcur)); };
$('fdl').onclick = async () => { if (need() && (await ask('Удалить «' + fsel + '» без возможности восстановления?', 'Удалить'))) fdo(totem.fmRemove(J(fcur, fsel))); };
$('faf').onclick = () => fdo(totem.fmAdd(fcur, null, false)); $('fad').onclick = () => fdo(totem.fmAdd(fcur, null, true)); $('fox').onclick = () => totem.fmOpen(fcur);
$('fmp').ondragover = (e) => e.preventDefault(); $('fmp').ondrop = (e) => { e.preventDefault(); fdo(totem.fmAdd(fcur, [...e.dataTransfer.files].map((f) => totem.pathFor(f)))); };

// ---------- подтверждение, Telegram, ярлык, фон главной, скриншоты ----------
const ask = (text, ok = 'Да', no = 'Отмена') => new Promise((res) => { $('askt').textContent = text; $('askok').innerHTML = ic('check') + ok; $('askno').innerHTML = ic('x') + (no || ''); $('askno').hidden = no === null; $('askm').classList.add('on');
  const done = (v) => { $('askm').classList.remove('on'); $('askok').onclick = $('askno').onclick = null; res(v); }; $('askok').onclick = () => done(true); $('askno').onclick = () => done(false); });
$('qtg').onclick = async () => { if (!(await ask('Вы уверены, что хотите перейти в официальный Telegram-канал лаунчера?', 'Перейти'))) return; const r = await totem.tgOpen(); if (!r.ok) toast('Не удалось открыть Telegram: ' + r.error, 1); };
$('mklnk').onclick = async () => { const r = await totem.shortcutCreate(); toast(r.ok ? 'Ярлык создан на рабочем столе' : 'Не удалось создать ярлык: ' + r.error, !r.ok); };
const BGN = { portal: 'Портал', village: 'Деревня на рассвете', cave: 'Пещера', cabin: 'Домик ночью', fireplace: 'Камин', sunset: 'Закат со Стивом',
  winter: 'Новый год', // WINTER
};
const drawBgp = () => { const cur = SET.bgHome || 'portal', cu = SET.bgCustomUrl;
  $('bgp').innerHTML = Object.entries(BGN).map(([k, n]) => `<button class="wtl${cur === k ? ' on' : ''}" data-b=${k} style="background-image:url(${bgUrl(k)})"><span>${n}</span><i class=ck>${ic('check')}</i></button>`).join('')
    + (cu ? `<button class="wtl${cur === 'custom' ? ' on' : ''}" data-b=custom style="background-image:url('${cu}')"><span>Свой фон</span><i class=ck>${ic('check')}</i><i class=wtdel data-del=1 title="Удалить свой фон">${ic('x')}</i></button>` : '')
    + `<button class="wtl add" id=bgadd>${ic('image')}${cu ? 'Заменить фон' : 'Свой фон'}</button>`; };

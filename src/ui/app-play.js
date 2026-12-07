'use strict';
// Часть интерфейса (раньше всё лежало в одном app.js на 130 КБ). Окна игры, обновления лаунчера, загрузка версий.
// Скрипты подключаются по порядку в main.html и делят общую область видимости: порядок менять нельзя.
// ---------- несколько окон игры: список окон, меню остановки, окно «Ещё одно окно» ----------
let WINS = []; const LIVE_UI = ['preparing', 'downloading', 'installing', 'launching', 'playing'], ERRSEEN = new Set();
const stopList = () => WINS.filter((w) => LIVE_UI.includes(w.state));
const winSub = (w) => { const mins = w.since ? Math.max(0, Math.floor((Date.now() - w.since) / 60000)) : 0;
  return [`Minecraft ${w.ver}`, w.ram ? `${w.ram} МБ` : '', w.primary ? 'основное окно' : '', w.state === 'playing' ? (mins ? `в игре ${mins} мин` : 'только что запущено') : w.state === 'launching' ? 'запускается…' : w.state === 'downloading' ? `загрузка ${w.percent}%` : 'подготовка…'].filter(Boolean).join(' · '); };
const drawStop = () => { const L = stopList(); if (L.length < 2) $('stopm').classList.remove('on');
  $('stopm').innerHTML = '<div class=ctxh>Какое окно закрыть?</div>' + L.map((w) => `<button class=ctxi data-id="${esc(w.id)}">${ic('user')}<span><b>${esc(w.name || 'Игрок')}</b><small>${esc(winSub(w))}</small></span><span class=ctxa>${['playing', 'launching'].includes(w.state) ? 'Закрыть' : 'Отменить'}</span></button>`).join('') + (L.length > 1 ? `<button class="ctxi all" data-id=all>${ic('x')}<span><b>Закрыть все окна</b></span></button>` : ''); };
$('stopm').onclick = (e) => { e.stopPropagation(); const b = e.target.closest('[data-id]'); if (!b) return; if (b.dataset.id === 'all') totem.winStopAll(); else totem.winStop(b.dataset.id); $('stopm').classList.remove('on'); };
document.addEventListener('click', (e) => { if (!e.target.closest('.stopw')) $('stopm').classList.remove('on'); });
const NW = { sel: null, id: null, seen: false, mode: 0, info: null, skins: [] };
const nwErr = (t) => { $('nwerr').textContent = t || ''; };
const nwBusy = (on) => { $('winm').querySelector('.winp').classList.toggle('busy', on); $('nwgo').disabled = on; $('nwx').innerHTML = ic('x') + (on ? 'Отмена' : 'Закрыть'); };
const nwShow = (pct, text, ind) => { $('nwpct').textContent = pct + '%'; $('nwfill').style.width = pct + '%'; $('nwtrack').classList.toggle('ind', !!ind); $('nwst').textContent = text || ''; };
const drawNDD = () => { $('nl-inst').innerHTML = INST.map((i) => rowHtml('i', i.id, i.name, `${i.mc} · ${i.loader}`, NW.sel)).join('') || '<p class=empty>Сборок модов нет. Создайте во вкладке «Сборки».</p>';
  $('nl-ver').innerHTML = IV.filter(isVan).sort().reverse().map((v) => rowHtml('v', v, 'Minecraft — ' + v, 'Ванилла', NW.sel)).join('') || '<p class=empty>Нет установленных версий. Откройте «Загрузки».</p>';
  const q = selInfoOf(NW.sel); $('nddt').textContent = q ? q.t : 'Выберите версию'; $('nddi').innerHTML = gIcon(NW.sel ? NW.sel.k : 'v'); };
const nwAccount = () => (NW.mode === 1 ? ACC.accounts.find((a) => a.id === $('nwa').value) : null);
const drawRam = () => { const r = NW.info; if (!r) return; const few = r.windows < 2;
  let t = few ? `Это окно будет единственным и получит всю память из настроек — <b>${r.share} МБ</b>.` : `Память, выделенная в лаунчере (<b>${r.total} МБ</b>), делится между окнами. Окон будет: <b>${r.windows}</b>, новое окно получит <b>${r.share} МБ</b>. Уже запущенные окна сохраняют свою память — изменить её на лету нельзя.`;
  if (r.low) t += `<span class=bad>Поровну выходит меньше 1024 МБ — выделено минимальное значение. Увеличьте память в Настройках или откройте меньше окон.</span>`;
  if (r.over) t += `<span class=bad>Все окна вместе займут около ${r.used + r.share} МБ, а на компьютере доступно ${r.sys} МБ: возможны лаги и вылеты.</span>`;
  $('nwram').innerHTML = t; };
const nwSkinUi = () => { const ely = nwAccount()?.type === 'ely', off = ely || NW.info?.skinOn === false; $('nwsk').disabled = off;
  $('nwskn').textContent = ely ? 'Скин берётся с Ely.by' : NW.info?.skinOn === false ? 'Показ скинов в игре выключен в настройках' : ''; const sk = NW.skins.find((x) => x.id === $('nwsk').value) || NW.skins[0];
  if (sk) skinSrc(sk).then((src) => Skin.drawFront($('nwsc').getContext('2d'), src, sk.model === 'slim')); $('nwsc').style.opacity = off ? .35 : 1; };
const nwDup = () => { const n = NW.mode === 0 ? $('nwn').value.trim() : nwAccount()?.name || ''; const d = n && WINS.some((w) => (w.name || '').toLowerCase() === n.toLowerCase() && LIVE_UI.includes(w.state));
  $('nwdup').hidden = !d; $('nwdup').textContent = d ? 'Такой ник уже играет в другом окне: на один сервер или в один мир по сети с одинаковыми никами зайти не получится.' : ''; };
const nwMode = (m) => { NW.mode = m; const sg = $('nws'); sg.querySelectorAll('button').forEach((b) => b.classList.toggle('on', +b.dataset.s === m)); sg.querySelector('.ind2').style.transform = `translateX(${m * 100}%)`; $('nwnick').hidden = m !== 0; $('nwacc').hidden = m !== 1; nwSkinUi(); nwDup(); };
$('nws').onclick = (e) => { const b = e.target.closest('button'); if (b) nwMode(+b.dataset.s); };
$('nwn').oninput = nwDup; $('nwa').onchange = () => { nwSkinUi(); nwDup(); }; $('nwsk').onchange = nwSkinUi;
$('nddb').onclick = (e) => { e.stopPropagation(); $('ndd').classList.toggle('open'); };
$('nseg2').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; const k = +b.dataset.s; document.querySelectorAll('#nseg2 button').forEach((x) => x.classList.toggle('on', x === b)); $('nind2').style.transform = `translateX(${k * 100}%)`; $('nddr').style.transform = `translateX(${-50 * k}%)`; };
$('nddm').onclick = (e) => { const b = e.target.closest('.ddi'); if (b) { NW.sel = { k: b.dataset.k, id: b.dataset.id }; drawNDD(); $('ndd').classList.remove('open'); } };
const nwOpen = async () => {
  if (NW.id) return; await refreshLists(); NW.info = await totem.winInfo(); WINS = NW.info.wins; NW.skins = [{ id: 'steve', name: 'Steve (по умолчанию)', model: 'classic' }, ...(await totem.skinsList())];
  NW.sel = SEL && selInfo() ? { ...SEL } : INST[0] ? { k: 'i', id: INST[0].id } : IV[0] ? { k: 'v', id: IV[0] } : null;
  $('nwa').innerHTML = ACC.accounts.map((a) => `<option value="${esc(a.id)}"${a.id === ACC.current ? ' selected' : ''}>${esc(a.name)}${a.type === 'ely' ? ' (Ely.by)' : ''}</option>`).join('');
  $('nwsk').innerHTML = NW.skins.map((x) => `<option value="${esc(x.id)}">${esc(x.name)}</option>`).join(''); $('nwsk').value = NW.skins.some((x) => x.id === SET.currentSkin) ? SET.currentSkin : 'steve';
  const cur = ACC.accounts.find((a) => a.id === ACC.current); $('nwn').value = [...(cur ? cur.name.replace(/_?\d*$/, '') || cur.name : 'Player')].slice(0, 13).join('') + '_2';
  $('ndd').classList.remove('open'); nwMode(0); drawNDD(); drawRam(); nwBusy(false); nwShow(0, '', false); nwErr(''); $('winm').classList.add('on'); };
const nwClose = () => { $('winm').classList.remove('on'); NW.id = null; nwBusy(false); };
$('another').onclick = nwOpen;
$('nwx').onclick = () => { if (NW.id) totem.winStop(NW.id); nwClose(); }; // во время загрузки кнопка отменяет запуск этого окна
$('nwgo').onclick = async () => {
  if (NW.id) return; nwErr(''); if (!NW.sel || !selInfoOf(NW.sel)) return nwErr('Выберите версию или сборку');
  const acc = nwAccount(), nick = $('nwn').value.trim(); if (NW.mode === 0 && !nick) return nwErr('Введите ник'); if (NW.mode === 1 && !acc) return nwErr('Выберите аккаунт');
  nwBusy(true); let skin = null;
  try { if (!(acc?.type === 'ely') && NW.info?.skinOn !== false) skin = await skinPair(NW.skins.find((x) => x.id === $('nwsk').value) || NW.skins[0]); } catch {}
  const r = await totem.winOpen({ sel: NW.sel, mode: NW.mode === 1 ? 'acc' : 'nick', nick, acc: acc?.id, skin });
  if (!r.ok) { nwBusy(false); return nwErr(r.error); } NW.id = r.id; NW.seen = false; nwShow(0, 'Подготовка…', true); nwUpdate(); };
const nwUpdate = async () => { // следим за запуском нашего окна: прогресс в меню, закрытие при старте, ошибка
  if (!NW.id) { if ($('winm').classList.contains('on')) { NW.info = await totem.winInfo(); drawRam(); nwDup(); } return; }
  const w = WINS.find((x) => x.id === NW.id);
  if (!w) { if (!NW.seen) return; nwBusy(false); NW.id = null; return nwShow(0, '', false); } // окно ещё не успело появиться в списке — ждём
  NW.seen = true;
  if (w.state === 'launching' || w.state === 'playing') return nwClose();
  if (w.state === 'error') { nwBusy(false); NW.id = null; nwShow(0, '', false); return nwErr(w.error || 'Не удалось запустить'); }
  nwShow(w.state === 'downloading' ? w.percent : 0, w.state === 'downloading' ? `${w.op || 'Загрузка'} · ${w.percent}%` : w.op || 'Подготовка…', w.state !== 'downloading'); };
totem.onWins((l) => { WINS = l; for (const w of l) if (w.state === 'error' && w.error && !ERRSEEN.has(w.id + w.error)) { ERRSEEN.add(w.id + w.error); if (w.id !== NW.id) toast(w.error, 1); }
  renderBar(); nwUpdate(); if ($('stopm').classList.contains('on')) drawStop(); });
totem.winInfo().then((r) => { WINS = r.wins; renderBar(); }).catch(() => {});
// ---------- обновления лаунчера ----------
const UPD = { s: null, manual: false, busy: false }, fmtUMb = (b) => (b / 1048576).toFixed(b >= 10485760 ? 0 : 1).replace('.', ',') + ' МБ';
const updRender = (s) => { UPD.s = s; $('updcur').textContent = s.current; $('updlast').textContent = s.latest ? s.latest : 'не проверялась';
  $('updmsg').textContent = s.error ? s.error : s.available ? 'Доступна новая версия — нажмите «Проверить на обновления», чтобы установить' : s.latest ? 'У вас установлена последняя версия' : s.supported ? '' : 'Обновления работают в установленной версии лаунчера'; $('updmsg').classList.toggle('err', !!s.error); $('updat').textContent = s.checkedAt ? 'Последняя проверка: ' + new Date(s.checkedAt).toLocaleString('ru-RU') : ''; };
const updBusy = (on) => { UPD.busy = on; $('updpr').hidden = !on; $('updgo').disabled = on; $('updlater').textContent = on ? 'Отмена' : $('updlater').dataset.t; $('updlater').hidden = !on && UPD.s?.mandatory; };
const updShow = (s, manual) => { UPD.s = s; UPD.manual = manual; $('upde').textContent = ''; $('updt').textContent = s.mandatory ? 'Требуется обновление' : 'Доступно обновление';
  $('updv').textContent = `Новая версия: ${s.latest} (у вас ${s.current})${s.size ? ' · ' + fmtUMb(s.size) : ''}. После установки лаунчер перезапустится.`;
  $('updn').hidden = !s.notes; $('updn').textContent = s.notes || '';
  const run = stopList().length > 0, w = [s.mandatory ? 'Вы уже откладывали это обновление ' + (3) + ' раза — теперь его нужно установить.' : !manual && s.skipsLeft === 1 ? 'Это последний раз, когда обновление можно отложить.' : '', run ? 'Окна Minecraft останутся открытыми, но лаунчер потеряет к ним доступ — закройте их сами.' : ''].filter(Boolean).join(' ');
  $('updw').hidden = !w; $('updw').textContent = w; $('updlater').dataset.t = s.mandatory ? '' : `Позже${!manual ? ` (осталось ${s.skipsLeft})` : ''}`; $('updgo').innerHTML = ic('dl') + 'Обновить'; updBusy(false); updNum(0, ''); $('updm').classList.add('on'); };
const updNum = (p, t) => { $('updpct').textContent = p + '%'; $('updfill').style.width = p + '%'; $('updst').textContent = t; };
$('updlater').onclick = async () => { if (UPD.busy) { totem.updCancel(); return; } if (!UPD.manual) { const s = await totem.updLater(); updRender(s); } $('updm').classList.remove('on'); };
$('updgo').onclick = async () => { $('upde').textContent = ''; updBusy(true); updNum(0, 'Подготовка…'); const r = await totem.updInstall(); if (r.ok) return updNum(100, 'Перезапуск…'); updBusy(false); if (!r.cancelled) { $('upde').textContent = r.error || 'Не удалось установить обновление'; $('updgo').innerHTML = ic('dl') + 'Повторить'; } };
totem.onUpdProgress((p) => { if (p.stage === 'download') updNum(p.percent, `Скачивание: ${fmtUMb(p.done)} из ${fmtUMb(p.total)}`); else if (p.stage === 'extract') updNum(p.percent, `Распаковка: ${p.percent}%`); else updNum(100, 'Завершение…'); });
totem.onUpdAvailable((s) => { updRender(s); updShow(s, false); });
totem.onUpdDone((d) => toast(`Лаунчер обновлён до версии ${d.version}`));
$('updchk').onclick = async () => { const b = $('updchk'); b.disabled = true; $('updmsg').textContent = 'Проверяем…'; $('updmsg').classList.remove('err'); const s = await totem.updCheck(); b.disabled = false; updRender(s); if (s.available) updShow(s, true); };
totem.updStatus().then(updRender).catch(() => {});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('updm').classList.contains('on') && !UPD.s?.mandatory && !UPD.busy) $('updlater').click(); });

document.addEventListener('keydown', (e) => { if (e.key !== 'Escape') return; if ($('winm').classList.contains('on')) $('nwx').click(); else $('stopm').classList.remove('on'); });

// ---------- загрузки ----------
let DF = 'all', DQ = '', SNAP = false; const DLopt = {};
let VERR = false, vT = 0, vBusy = false; const loadV = () => { if (vBusy) return Promise.resolve(); vBusy = true; clearTimeout(vT); VERR = false; return totem.versions().then((r) => { vBusy = false; V = (r?.versions || []).filter((v) => /^[\w.+ -]{1,60}$/.test(String(v.id))); if (!V.length) vT = setTimeout(loadV, 8000); if ($('p-dl').classList.contains('on')) renderDL(); }).catch(() => { vBusy = false; VERR = true; vT = setTimeout(loadV, 8000); if ($('p-dl').classList.contains('on')) renderDL(); }); };
// список загрузчиков (Forge/Fabric/NeoForge): если интернета не было при запуске, повторяем запрос сами — раньше без перезапуска лаунчера оставалась только Ванилла
let avT = 0, avBusy = false; const loadAV = async () => { if (avBusy) return; avBusy = true; clearTimeout(avT); try { const r = await totem.loadersAvail(); if (r && typeof r === 'object') AV = { forge: r.forge || [], fabric: r.fabric || [], neoforge: r.neoforge || [], ok: !!r.ok }; } catch { AV.ok = false; } avBusy = false; if (!AV.ok) avT = setTimeout(loadAV, 8000); if ($('p-dl').classList.contains('on')) renderDL(); };
window.addEventListener('online', () => { if (!AV.ok) loadAV(); if (!V.length) loadV(); });
const verList = () => V.filter((v) => SNAP || v.type === 'release'), instd = (id) => IV.includes(id) || INST.some((i) => i.mc === id);
const avail = (o, id) => o === 'vanilla' || (o === 'forge' || o === 'forgeopti' ? AV.forge : AV[o]).includes(id);
const isInstalled = (id, o) => (o === 'vanilla' ? IV.includes(id) : INST.some((i) => i.mc === id && i.loader === (o === 'forgeopti' ? 'forge' : o)));
const renderDL = () => { const L = verList(), n = L.filter((v) => instd(v.id)).length; $('c-all').textContent = L.length; $('c-in').textContent = n; $('c-not').textContent = L.length - n;
  if (!V.length) setTimeout(() => { const b = $('vretry'); if (b) b.onclick = () => { b.disabled = true; loadV(); renderDL(); }; }); const q = DQ.trim().toLowerCase(), busy = BUSY.includes(GS.state) || dmBusy(), R = L.filter((v) => (DF === 'all' || (DF === 'inst') === instd(v.id)) && (!q || v.id.toLowerCase().includes(q)));
  $('vl').innerHTML = !V.length ? `<p class=empty>${VERR ? 'Не удалось загрузить каталог Mojang. Проверьте интернет.' : 'Загружаем каталог версий…'}</p>${VERR ? '<p style="text-align:center"><button class="btn" id=vretry>Повторить</button></p>' : ''}` : R.slice(0, 150).map((v, i) => {
    const o = DLopt[v.id] && avail(DLopt[v.id], v.id) ? DLopt[v.id] : 'vanilla', ins = isInstalled(v.id, o);
    const opts = LOAD.filter(([k]) => avail(k, v.id)).map(([k, icn]) => `<button class="o${k === o ? ' on' : ''}" data-o=${k} data-v="${esc(v.id)}">${ic(icn)}${NAME[k]}</button>`).join('');
    return `<div class="vrow glass" style="animation-delay:${Math.min(i, 12) * 30}ms">${ic('grass', 'vi')}<div class=vn><b>${esc(v.id)}</b><small>Вышла: ${new Date(v.releaseTime).toLocaleDateString('ru-RU')}</small></div><div class=opts>${opts}</div>`
      + `<button class="btn${ins ? ' ghost' : ''}" data-i="${esc(v.id)}" ${busy ? 'disabled' : ''}>${ins ? ic('check') + 'Проверить' : ic('dl') + 'Установить'}</button></div>`; }).join('') || '<p class=empty>Ничего не найдено</p>'; };
document.querySelectorAll('.fi').forEach((b) => (b.onclick = () => { DF = b.dataset.f; document.querySelectorAll('.fi').forEach((x) => x.classList.toggle('on', x === b)); renderDL(); }));
$('q').oninput = () => { DQ = $('q').value; renderDL(); }; $('snap').onchange = () => { SNAP = $('snap').checked; renderDL(); };
const installVer = async (id, o) => {
  if (BUSY.includes(GS.state) || dmBusy()) return toast('Дождитесь окончания текущей загрузки', 1);
  if (o === 'vanilla') return totem.install(id);
  const ld = o === 'forgeopti' ? 'forge' : o; let inst = INST.find((i) => i.mc === id && i.loader === ld);
  if (!inst) { const r = await totem.instCreate({ name: `${id} ${NAME[o]}`, mc: id, loader: ld }); if (!r.ok) return toast(r.error, 1); inst = r.inst; INST = await totem.instList(); }
  selectItem('i', inst.id); const r = await totem.instInstall(inst.id); if (!r.ok) toast(r.error, 1);
  if (o === 'forgeopti') { toast('OptiFine скачивается вручную: открою сайт optifine.net. Скачайте .jar и перетащите его в «Сборки → Моды».'); totem.openOptifine(); } };
$('vl').onclick = (e) => { const c = e.target.closest('.o'); if (c) { DLopt[c.dataset.v] = c.dataset.o; return renderDL(); } const b = e.target.closest('[data-i]'); if (b) { const id = b.dataset.i; installVer(id, DLopt[id] && avail(DLopt[id], id) ? DLopt[id] : 'vanilla'); } };


'use strict';
// Часть интерфейса (раньше всё лежало в одном app.js на 130 КБ). Запуск игры и старт интерфейса (выполняется последним).
// Скрипты подключаются по порядку в main.html и делят общую область видимости: порядок менять нельзя.
// ---------- запуск ----------
(async () => {
  Skin.steve(tc, false); sync(); drawGuides(); $('sm').addEventListener('change', drawGuides);
  Object.entries({ newb: 'plus', imp: 'dl', sav: 'save', exp: 'up', tpl: 'shirt', undo: 'l', redo: 'r', addb: 'plus', addd: 'folder', snb: 'refresh', opnb: 'folder', fup: 'up', frf: 'refresh', fmk: 'plus', frn: 'pen', fcp: 'copy', fct: 'scissors', fps: 'paste', fdl: 'trash', faf: 'plus', fad: 'folder', fox: 'folder', opn: 'folder', cln: 'trash', bc: 'plus', lgo: 'check', lbk: 'l', mklnk: 'plus', cfget: 'catalog', askok: '' })
    .forEach(([id, n]) => { const e = $(id); if (e && n && !e.querySelector('.pi')) e.insertAdjacentHTML('afterbegin', ic(n)); });
  document.querySelectorAll('[data-tool]').forEach((e) => e.insertAdjacentHTML('afterbegin', ic({ pen: 'pen', er: 'er', fill: 'fill' }[e.dataset.tool])));
  const wait = (ms) => new Promise((r) => setTimeout(r, ms)), cap = (p, ms) => Promise.race([Promise.resolve(p).catch(() => {}), wait(ms)]);
  await loadAcc(); applyUi();
  const safe = (p, d) => p.catch(() => d);
  [IV, INST] = await Promise.all([safe(totem.installed(), []), safe(totem.instList(), [])]); loadAV();
  const sel = String(SET.selected || ''), m = /^([iv]):(.+)$/.exec(sel); SEL = m ? { k: m[1], id: m[2] } : INST.find((i) => i.id === sel) ? { k: 'i', id: sel } : null; // выбор последнего сеанса
  if (SEL && !selInfo()) SEL = null; drawDD(); moveInd(); setTimeout(moveInd, 120); setBg('home');
  loadV(); // список версий из сети — не ждём
  // экран загрузки не закрывается, пока не нарисован персонаж на главной, не декодирован фон и не готовы шрифты; потолок ожидания — чтобы лаунчер не завис без сети/видеокарты
  const bgImg = new Image(); bgImg.src = 'assets/bg/portal.jpg';
  await cap(Promise.all([loadSkins(), bgImg.decode?.(), document.fonts?.ready]), 12000);
  if (Vh) { try { Vh.frame(performance.now()); } catch {} await cap(Vh.ready, 4000); }
  totem.uiReady();
})();


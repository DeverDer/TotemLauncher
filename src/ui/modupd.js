'use strict';
// Обновление модов сборки: кнопка «Проверить моды на обновление» и автопроверка (раз в 12 часов для выбранной сборки).
// Окно со списком: у каждого мода галочка (по умолчанию все), кнопки «Обновить» и «Позже».
(() => {
  const el = (h) => { const d = document.createElement('div'); d.innerHTML = h.trim(); return d.firstChild; };
  const TYPE = { release: '', beta: 'бета' };
  let busy = false;
  const dialog = (id, name, list) => new Promise((resolve) => {
    const m = el(`<div class="modal mum" id=mum><div class="askp glass mup"><b class=muh>Можно обновить моды</b><div class=musub>Сборка «${esc(name)}»: ${list.length} ${list.length === 1 ? 'мод' : 'модов'}. Снимите галочки у тех, что обновлять не нужно.</div>
      <label class=muall><span class=pxck><input type=checkbox id=muall checked><i></i></span><b>Выбрать все</b></label><div class=mul></div>
      <div class=mubt><button class="btn ghost" id=mulater>${ic('x')} Позже</button><button class=btn id=muok>${ic('dl')} Обновить</button></div></div></div>`);
    const box = m.querySelector('.mul');
    list.forEach((u) => { const r = el(`<label class=mur><span class=pxck><input type=checkbox data-id="${esc(u.id)}" checked><i></i></span>${u.icon ? `<img class=muic src="${esc(u.icon)}" alt="">` : `<span class=muic>${ic('puzzle')}</span>`}<div class=mut2><b>${esc(u.title)}</b><small>${esc(u.from)} → ${esc(u.to)}${TYPE[u.type] ? ' · ' + TYPE[u.type] : ''}</small></div></label>`); box.appendChild(r); });
    ($('depm')?.parentNode || document.body).appendChild(m); requestAnimationFrame(() => requestAnimationFrame(() => m.classList.add('on')));
    const boxes = () => [...m.querySelectorAll('.mul input')], ok = m.querySelector('#muok'), all = m.querySelector('#muall');
    const sync = () => { const n = boxes().filter((b) => b.checked).length; ok.innerHTML = `${ic('dl')} Обновить${n ? ' (' + n + ')' : ''}`; ok.disabled = !n; all.checked = n === boxes().length; };
    m.addEventListener('change', (e) => { if (e.target === all) boxes().forEach((b) => { b.checked = all.checked; }); sync(); }); sync();
    const close = (v) => { m.classList.remove('on'); setTimeout(() => m.remove(), 300); resolve(v); };
    m.querySelector('#mulater').onclick = () => close(null); ok.onclick = () => close(boxes().filter((b) => b.checked).map((b) => b.dataset.id));
  });

  // auto: тихая проверка (без сообщений, если всё актуально или нет сети)
  async function run(id, auto, check = (x) => totem.modUpdCheck(x)) { // check подменяется только в автотестах интерфейса
    if (busy || !id) return; busy = true;
    try {
      if (!auto) toast('Проверяю моды…');
      const r = await check(id);
      if (!r.ok) { if (!auto) toast(r.offline ? 'Нет подключения к интернету' : r.error || 'Не удалось проверить', 1); return; }
      try { localStorage.setItem('modupd:' + id, String(Date.now())); } catch {}
      if (!r.updates.length) { if (!auto) toast(r.total ? `Все моды актуальны (проверено: ${r.total})` : 'В сборке нет модов'); return; }
      const pick = await dialog(id, r.name, r.updates); if (!pick) return;
      const res = await dmRun('Обновление модов', () => totem.modUpdApply({ id, ids: pick }));
      if (res.cancelled) return toast('Обновление отменено'); if (!res.ok) return toast(res.error, 1);
      toast(`Обновлено модов: ${res.updated}`);
      if (res.warnings?.length) await ask('Обновление завершено, но:\n• ' + res.warnings.join('\n• '), 'Понятно', null);
      try { if (typeof drawM === 'function') drawM(); if (typeof drawCard === 'function') drawCard(); } catch {}
    } finally { busy = false; }
  }
  window.ModUpd = { run };

  // автопроверка выбранной сборки: через ~20 с после запуска, не чаще раза в 12 часов, не поверх других окон и не во время игры
  const auto = () => {
    try {
      if (typeof SET !== 'object' || SET.modUpdCheck === false || typeof SEL !== 'object' || !SEL || SEL.k !== 'i') return;
      if (document.querySelector('.modal.on')) return setTimeout(auto, 30000);
      const last = +localStorage.getItem('modupd:' + SEL.id) || 0; if (Date.now() - last < 12 * 36e5) return;
      const i = typeof INST !== 'undefined' && INST.find((x) => x.id === SEL.id); if (!i || i.loader === 'vanilla') return;
      run(SEL.id, true);
    } catch {}
  };
  setTimeout(auto, 20000);
})();

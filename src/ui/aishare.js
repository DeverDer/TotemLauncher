'use strict';
// Окно «Поделиться с ИИ» в карточке сборки.
//   Вкладка 1 «Отправить ИИ»: пишете, что нужно («Не запускается, исправь», «Добавь больше модов»), лаунчер готовит описание сборки - копируете и вставляете в любую нейросеть.
//   Вкладка 2 «Применить ответ»: вставляете ответ нейросети, лаунчер показывает список действий с галочками и выполняет выбранное (перед этим делает точку восстановления).
(() => {
  const el = (h) => { const d = document.createElement('div'); d.innerHTML = h.trim(); return d.firstChild; };
  const SAMPLES = ['Не запускается, исправь', 'Добавь больше модов', 'Ускорь игру, чтобы не лагало', 'Что можно улучшить в этой сборке?'];
  async function open(id) {
    const i = (typeof INST !== 'undefined' ? INST : []).find((x) => x.id === id); if (!i) return;
    const m = el(`<div class="modal ashm" id=ashm><div class="askp glass ashp"><b class=muh>Поделиться сборкой с ИИ</b><div class=musub>Сборка «${esc(i.name)}». Любая нейросеть (ChatGPT, Claude, Gemini и другие) сможет посмотреть сборку и подсказать, что делать.</div>
      <div class=ashtabs><button class="btn ghost on" data-t=a>1. Отправить ИИ</button><button class="btn ghost" data-t=b>2. Применить ответ</button></div>
      <div id=asha><h3>Что вы хотите от ИИ?</h3><textarea id=ashreq maxlength=1500 placeholder="${esc(SAMPLES[0])}"></textarea><div class=ashbt>${SAMPLES.slice(1).map((s) => `<button class="btn ghost" data-s="${esc(s)}">${esc(s)}</button>`).join('')}</div>
        <div class=ashbt><button class=btn id=ashgo>${ic('copy')} Скопировать описание сборки</button></div><div class=musub id=ashst></div><div class=ashprev id=ashprev hidden></div></div>
      <div id=ashb hidden><h3>Ответ нейросети</h3><textarea id=ashans placeholder="Вставьте сюда ответ целиком (Ctrl+V). Лаунчер найдёт в нём блок с действиями."></textarea>
        <div class=ashbt><button class=btn id=ashpar>${ic('search')} Разобрать ответ</button></div><div class=musub id=ashst2></div><div class=ashops id=ashops></div><div class=ashbt id=ashapw hidden><button class=btn id=ashapply>${ic('check')} Применить выбранное</button></div></div>
      <div class=ashbt><button class="btn ghost" id=ashclose>${ic('x')} Закрыть</button></div></div></div>`);
    ($('depm')?.parentNode || document.body).appendChild(m); requestAnimationFrame(() => requestAnimationFrame(() => m.classList.add('on')));
    const q = (s) => m.querySelector(s), close = () => { m.classList.remove('on'); setTimeout(() => m.remove(), 300); };
    q('#ashclose').onclick = close;
    m.querySelectorAll('.ashtabs .btn').forEach((b) => { b.onclick = () => { m.querySelectorAll('.ashtabs .btn').forEach((x) => x.classList.toggle('on', x === b)); q('#asha').hidden = b.dataset.t !== 'a'; q('#ashb').hidden = b.dataset.t !== 'b'; }; });
    m.querySelectorAll('[data-s]').forEach((b) => { b.onclick = () => { q('#ashreq').value = b.dataset.s; }; });
    q('#ashgo').onclick = async () => {
      const btn = q('#ashgo'); btn.disabled = true; q('#ashst').textContent = 'Собираю описание сборки…';
      const r = await totem.aiShareReport({ id, request: q('#ashreq').value.trim() || SAMPLES[0] }); btn.disabled = false;
      if (!r.ok) { q('#ashst').textContent = r.offline ? 'Нет подключения к интернету' : r.error; return; }
      await totem.copyText(r.text); q('#ashst').innerHTML = `Скопировано (${r.mods} модов, ${Math.round(r.chars / 1000)} тыс. знаков). Вставьте в чат с нейросетью (Ctrl+V). Токены, почта, IP и имя пользователя в путях вырезаны. Потом откройте вкладку «2. Применить ответ».`;
      const pv = q('#ashprev'); pv.hidden = false; pv.textContent = r.text.slice(0, 1500) + (r.text.length > 1500 ? '\n…' : '');
    };
    let items = [];
    q('#ashpar').onclick = async () => {
      q('#ashst2').textContent = 'Разбираю…'; q('#ashops').textContent = ''; q('#ashapw').hidden = true;
      const r = await totem.aiShareParse({ id, text: q('#ashans').value }); if (!r.ok) { q('#ashst2').textContent = r.error || 'Не получилось разобрать'; return; }
      items = r.items; q('#ashst2').textContent = (r.errors?.length ? 'Пропущено лишнее: ' + r.errors.length + '. ' : '') + 'Снимите галочки у того, что делать не нужно.';
      const box = q('#ashops'); items.forEach((it) => { const row = el(`<label class=ashop><span class=pxck><input type=checkbox data-n=${it.n} ${it.ok ? 'checked' : 'disabled'}><i></i></span><div><b>${esc(it.label)}</b><small>${esc([it.detail, it.warn].filter(Boolean).join(' · '))}</small></div></label>`); box.appendChild(row); });
      q('#ashapw').hidden = !items.some((x) => x.ok);
    };
    q('#ashapply').onclick = async () => {
      const pick = [...m.querySelectorAll('.ashops input:checked')].map((b) => +b.dataset.n); if (!pick.length) return toast('Ничего не выбрано', 1);
      if (!(await ask(`Применить действий: ${pick.length}? Перед этим лаунчер создаст точку восстановления, удалённые моды сохранятся в папке .totem-update-backup.`, 'Применить'))) return;
      close(); const r = await dmRun('Изменение сборки по ответу ИИ', () => totem.aiShareApply({ id, pick }));
      if (r.cancelled) return toast('Отменено'); if (!r.ok) return toast(r.error, 1);
      await ask(`Готово: ${r.applied}.${r.warnings?.length ? '\n\nНе получилось:\n• ' + r.warnings.join('\n• ') : ''}`, 'Понятно', null);
      try { INST = await totem.instList(); if (typeof drawM === 'function') drawM(); if (typeof drawCard === 'function') drawCard(); } catch {}
    };
  }
  window.AiShare = { open };
})();

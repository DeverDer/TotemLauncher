'use strict';
// ====================================================================================================================
// ОКНО «ЧТО НОВОГО». Показывается один раз после каждого обновления, при первом запуске новой версии (снизу большая кнопка «Хорошо!»).
//
// ДЛЯ ИИ (ОБЯЗАТЕЛЬНО, без напоминаний от пользователя, при КАЖДОМ обновлении лаунчера):
//   1. Поднять version в package.json и поставить ТУ ЖЕ версию в WN.version ниже (tests/whatsnew.js сверяет их).
//   2. Полностью переписать title и items под ЭТО обновление: коротко, по-человечески, для игрока (что стало лучше), а не для программиста.
//      Каждый пункт: icon (имя из whatsnew-icons.js), t (заголовок), d (описание в 1-2 предложения).
//   3. В тексте НЕЛЬЗЯ длинное тире «—» (и «–»). Только обычный дефис «-». Тест это проверяет.
//   4. Нарисовать пиксельные иконки для новых пунктов в whatsnew-icons.js (18x18, формат описан в начале того файла)
//      и УДАЛИТЬ оттуда все иконки прошлых обновлений. Иконки нужны ТОЛЬКО этому окну, в других местах их не использовать.
//   5. Прошлый список items не оставлять и не дополнять: окно рассказывает только про текущую версию.
// ====================================================================================================================
window.WN = {
  version: '0.19.1',
  title: 'Исправление запуска и новые мелочи',
  items: [
    { icon: 'gpu', t: 'Игра на мощной видеокарте', d: 'На ноутбуках с двумя видеокартами Windows иногда запускала игру на слабой встроенной, и новые версии зависали на красном экране. Теперь лаунчер сам включает для Java режим «Высокая производительность». Выключить можно в настройках.' },
    { icon: 'anim', t: 'Плавное разворачивание окна', d: 'Окно больше не мелькает целиком перед анимацией. Новогодние украшения теперь разворачиваются вместе с окном, а не висят на месте.' },
    { icon: 'news', t: 'Исправлен перевод новостей', d: 'Переводы больше не путаются между новостями и не ломаются при прокрутке вниз. Если Google ответил отказом, лаунчер сам повторит перевод через несколько секунд.' },
    { icon: 'menu', t: 'Меню по правой кнопке мыши', d: 'В списке сборок и версий: открыть, редактировать, поделиться (в том числе с ИИ), открыть в проводнике, скрыть из списка и удалить. Скрытую сборку можно вернуть во вкладке «Сборки».' },
    { icon: 'skin', t: 'Скин в Minecraft 1.21.9 и новее', d: 'Ресурс-пак со скином больше не отклоняется новыми версиями игры.' },
  ],
};

(() => {
  const el = (h) => { const d = document.createElement('div'); d.innerHTML = h.trim(); return d.firstChild; };
  const icon = (k) => { const g = window.WN_ICONS[k]; const c = document.createElement('canvas'); if (!g) return c; c.width = g[0].length; c.height = g.length; c.className = 'wn-ic';
    const x = c.getContext('2d'); g.forEach((row, y) => [...row].forEach((ch, i) => { const col = window.WN_PAL[ch]; if (ch !== '.' && col) { x.fillStyle = col; x.fillRect(i, y, 1, 1); } })); return c; };
  let open = false;
  window.WhatsNew = {
    show() {
      if (open) return Promise.resolve(); open = true;
      const W = window.WN, m = el(`<div class="modal wnm" id=wnm><div class="askp glass wnp"><b class=wnh>Что нового в ${esc(W.version)}</b><div class=wnsub>${esc(W.title)}</div><div class=wnl></div><button class="btn wnok" id=wnok>Хорошо!</button></div></div>`);
      const list = m.querySelector('.wnl');
      W.items.forEach((it, i) => { const r = el(`<div class=wnr style="--i:${i}"><span class=wnic></span><div><b>${esc(it.t)}</b><p>${esc(it.d)}</p></div></div>`); r.querySelector('.wnic').appendChild(icon(it.icon)); list.appendChild(r); });
      ($('depm')?.parentNode || document.body).appendChild(m); requestAnimationFrame(() => requestAnimationFrame(() => m.classList.add('on')));
      return new Promise((res) => { m.querySelector('#wnok').onclick = () => { m.classList.remove('on'); setTimeout(() => { m.remove(); open = false; res(); }, 350); }; });
    },
  };
})();

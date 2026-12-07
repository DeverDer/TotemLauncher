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
  version: '0.19.0',
  title: 'Новогоднее обновление',
  items: [
    { icon: 'tree', t: 'Новый год в лаунчере', d: 'Гирлянды, носки, леденцы и снег на рамках. Новогодний фон и красная тема уже включены. Вернуть прежний вид можно в настройках, во вкладке «Кастомизация».' },
    { icon: 'skin', t: 'Каталог скинов с нуля', d: 'Скины теперь берутся с других сайтов: их намного больше, а карточки с вопросительным знаком больше не показываются.' },
    { icon: 'robot', t: 'Поделиться сборкой с ИИ', d: 'В сборке появилась кнопка: лаунчер готовит описание сборки для любой нейросети, а её ответ вроде «исправь вылет» или «добавь модов» можно применить в один клик.' },
    { icon: 'update', t: 'Обновление модов', d: 'Лаунчер сам проверяет, вышли ли новые версии модов, и показывает список с галочками. В сборке есть кнопка «Проверить моды на обновление».' },
    { icon: 'bolt', t: 'OptiFine больше не роняет игру', d: 'На Forge новее 1.12.2 вместо него ставятся Embeddium и Oculus. Старый OptiFine в такой сборке лаунчер сам выключает.' },
    { icon: 'news', t: 'Больше интересных новостей', d: 'Кроме Mojang в ленте теперь Modrinth, Xbox Wire, PCGamesN и другие сайты, а снапшоты не забивают всю ленту.' },
    { icon: 'chip', t: 'Меньше нагрузки', d: 'Пока лаунчер свёрнут или идёт игра, 3D-скин и анимации ставятся на паузу, а тяжёлая распаковка сборок больше не подвешивает окно.' },
    { icon: 'gift', t: 'Тур для новичков', d: 'Тем, кто запускает лаунчер впервые, теперь коротко показывают его главные возможности.' },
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

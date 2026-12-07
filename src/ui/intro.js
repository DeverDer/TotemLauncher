'use strict';
// Первый запуск и обновления: приветственный тур для новичков (7 слайдов) и окно «Что нового» (whatsnew.js) после обновления.
// Правила показа (настройки: onboardDone, lastSeenVersion):
//   - нет lastSeenVersion и аккаунтов нет            -> новая установка: запоминаем версию; после входа в аккаунт показываем тур
//   - нет lastSeenVersion, но аккаунты есть           -> обновление со старой версии: тур не нужен, показываем «Что нового»
//   - lastSeenVersion не совпадает с текущей версией -> «Что нового» (по кнопке «Хорошо!» версия запоминается)
//   - тур закрыть нельзя, пока не долистаешь до последнего слайда («Начать играть!»)
(() => {
  const SL = [
    { bg: 'portal', hero: 'totem', t: 'Добро пожаловать в Totem Launcher!', d: 'Быстрый и красивый лаунчер Minecraft Java: моды, шейдеры, карты и скины в одном месте. Покажем самое главное за минуту.',
      f: [['gamepad', 'Любая версия игры и любой загрузчик'], ['palette', 'Свой стиль: темы, фоны, пиксельные рамки'], ['heart', 'Без лишнего: всё работает прямо из лаунчера']] },
    { bg: 'cabin', hero: 'catalog', t: 'Моды, шейдеры и карты в один клик', d: 'Каталог Modrinth и CurseForge прямо в лаунчере. Нужные зависимости ставятся сами, а «Буст FPS» подбирает моды для скорости.',
      f: [['search', 'Поиск по каталогу с фильтрами'], ['dl', 'Установка и обновление одной кнопкой'], ['bolt', 'Буст FPS для слабых компьютеров']] },
    { bg: 'cave', hero: 'redstone-block', t: 'Бурмалдец: ИИ соберёт сборку за вас', d: 'Напишите, что хотите: «хоррор на Forge, 50 модов». Бурмалдец подберёт моды, версию и загрузчик, а вы нажмёте «Установить сборку».',
      f: [['sparkle', 'Сборка из одной фразы'], ['check', 'Галочками отключайте лишние моды'], ['refresh', 'Увеличить, уменьшить, оптимизировать']] },
    { bg: 'village', hero: 'steve', t: '3D-скин, каталог скинов и эмоции', d: 'Ваш скин крутится в 3D, а в каталоге тысячи готовых. Скачивайте, редактируйте и устраивайте персонажу танцы.',
      f: [['shirt', 'Каталог скинов с предпросмотром'], ['pen', 'Редактор скина прямо в лаунчере'], ['star', 'Эмоции и танцы персонажа']] },
    { bg: 'fireplace', hero: 'terminal', t: 'Ошибки исправляются сами', d: 'Если игра вылетела, лаунчер прочитает журнал, объяснит причину простыми словами и предложит исправление в один клик.',
      f: [['warn', 'Понятное объяснение вылетов'], ['layers', 'Недостающие моды ставятся сами'], ['restore', 'Точки восстановления сборки']] },
    { bg: 'sunset', hero: 'bookshelf', t: 'Сборки под контролем', d: 'Лаунчер сообщит, что моды можно обновить, и покажет список с галочками. Любую сборку можно отправить нейросети: «не запускается, исправь» или «добавь моды».',
      f: [['refresh', 'Проверка обновлений модов'], ['ai', 'Поделиться сборкой с ИИ'], ['news', 'Интересные новости Minecraft']] },
    { bg: 'winter', hero: 'sword', t: 'Всё готово!', d: 'Выберите сборку или версию, нажмите «Играть», и вперёд. Приятной игры и весёлых праздников!',
      f: [['home', 'Главная: новости, скин и кнопка «Играть»'], ['grid', 'Сборки и каталог в шапке'], ['gear', 'Настройки и кастомизация']] },
  ];
  const BG = (k) => (typeof bgUrl === 'function' ? bgUrl(k) : `assets/bg/${k}.jpg`);
  const HERO = (n) => (n === 'totem' ? 'assets/totem.png' : `assets/icons/${n}.png`);
  const el = (h) => { const d = document.createElement('div'); d.innerHTML = h.trim(); return d.firstChild; };
  let obOpen = false, busy = false, checking = false;

  const tour = () => new Promise((resolve) => {
    if (obOpen) return resolve(); obOpen = true;
    const N = SL.length; let cur = 0;
    const heroes = (s) => `<img class=obh src="${HERO(s.hero)}" alt="">`;
    const slides = SL.map((s, i) => `<div class="obs${i ? '' : ' cur'}" style="z-index:${N - i}" data-i=${i}><div class=obpic style="background-image:url(${BG(s.bg)})">${heroes(s)}<i class="obsn obsn1"></i><i class="obsn obsn2"></i><i class="obsn obsn3"></i></div>
      <div class=obtx><h2>${esc(s.t)}</h2><p>${esc(s.d)}</p><ul>${s.f.map(([i2, tx]) => `<li>${ic(i2)}<span>${esc(tx)}</span></li>`).join('')}</ul></div></div>`).join('');
    const m = el(`<div class="modal obm" id=obm><div class="obp glass"><div class=obbook>${slides}</div>
      <div class=obnav><button class="btn ghost obb" id=obback>${ic('l')} Назад</button><div class=obdots>${SL.map((_, i) => `<i class="obd${i ? '' : ' on'}"></i>`).join('')}</div><button class="btn obn" id=obnext>Далее ${ic('r')}</button></div></div></div>`);
    ($('depm')?.parentNode || document.body).appendChild(m);
    const S = [...m.querySelectorAll('.obs')], D = [...m.querySelectorAll('.obd')], back = m.querySelector('#obback'), next = m.querySelector('#obnext');
    const sync = () => { D.forEach((d, i) => d.classList.toggle('on', i === cur)); back.style.visibility = cur ? 'visible' : 'hidden';
      next.innerHTML = cur === N - 1 ? `${ic('play')} Начать играть!` : `Далее ${ic('r')}`; next.classList.toggle('obgo', cur === N - 1); };
    const to = (d) => { const n = cur + d; if (busy || n < 0 || n >= N) return; busy = true;
      if (d > 0) { S[cur].classList.add('past'); S[cur].classList.remove('cur'); S[n].classList.add('cur'); }   // перелистываем текущую страницу вперёд
      else { S[n].classList.remove('past'); S[n].classList.add('cur'); S[cur].classList.remove('cur'); }        // возвращаем прошлую страницу назад
      cur = n; sync(); setTimeout(() => { busy = false; }, 760); };
    back.onclick = () => to(-1);
    next.onclick = () => { if (cur < N - 1) return to(1); if (busy) return; m.classList.remove('on'); totem.setSettings({ onboardDone: true }); if (typeof SET === 'object') SET.onboardDone = true; setTimeout(() => { m.remove(); obOpen = false; resolve(); }, 400); };
    m.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') next.click(); else if (e.key === 'ArrowLeft') back.click(); else if (e.key === 'Escape') e.preventDefault(); }); m.tabIndex = -1;
    sync(); requestAnimationFrame(() => requestAnimationFrame(() => { m.classList.add('on'); m.focus(); }));
  });

  const check = async () => {
    if (checking || obOpen || document.querySelector('.wnm.on')) return; checking = true;
    try {
      if (typeof SET !== 'object' || !SET.appVersion || typeof ACC !== 'object' || !ACC) return;
      const v = SET.appVersion, has = ACC.accounts?.length > 0;
      if (!SET.lastSeenVersion && !has && !SET.onboardDone) { SET.lastSeenVersion = v; await totem.setSettings({ lastSeenVersion: v }); return; } // новая установка
      if (!SET.lastSeenVersion && has) { if (!SET.onboardDone) { SET.onboardDone = true; await totem.setSettings({ onboardDone: true }); } }          // старый пользователь
      if (!has) return;
      if (!SET.onboardDone) { await tour(); return; }
      if (SET.lastSeenVersion !== v) { SET.lastSeenVersion = v; await totem.setSettings({ lastSeenVersion: v }); if (window.WN && window.WN.version === v) await window.WhatsNew.show(); }
    } finally { checking = false; }
  };
  window.Intro = { check, tour };
  // вход в аккаунт скрывает окно #login: тогда и проверяем; плюс повтор при запуске, пока настройки не загрузились
  const lg = document.getElementById('login'); if (lg) new MutationObserver(() => setTimeout(check, 450)).observe(lg, { attributes: true, attributeFilter: ['class'] });
  let tries = 0; const poll = () => { if (typeof SET === 'object' && SET.appVersion && typeof ACC === 'object' && ACC) return setTimeout(check, 900); if (++tries < 60) setTimeout(poll, 300); }; poll();
})();

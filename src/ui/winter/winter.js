'use strict';
// ============ НОВОГОДНЕЕ ОФОРМЛЕНИЕ: гирлянды, носки, леденцы, шарики, венок, подарки и падающий снег ============
// Всё живёт в папке winter/ и подключено строками с пометкой WINTER. Убрать после праздников: `node tools/remove-winter.js`.
// Здесь только расстановка украшений поверх интерфейса (позиции считаются от реальных рамок и обновляются при смене вкладки/размера).
(() => {
  const ART = 'winter/art/', COLORS = ['#ff4a5a', '#ffd23f', '#4ade80', '#60a5fa'];
  const isMain = !!document.getElementById('p-home');
  let decor = null, canvas = null, S = { winterDecor: true, winterSnow: true }, raf = 0, flakes = [], tLayout = 0;
  const vis = (e) => { if (!e || !e.isConnected) return null; const pg = e.closest('.page'); if (pg && !pg.classList.contains('on')) return null; const r = e.getBoundingClientRect(); return r.width > 40 && r.height > 24 ? r : null; };
  const img = (n, w, o = {}) => { const i = document.createElement('img'); i.src = ART + n + '.png'; i.className = 'wd ' + (o.cls || ''); i.alt = ''; i.draggable = false; i.style.width = w + 'px'; i.style.left = o.x + 'px'; i.style.top = o.y + 'px';
    if (o.rot) i.style.transform = `rotate(${o.rot}deg)`; return i; };
  // гирлянда: провисающий шнур из дуг и лампочки, которые мигают по очереди
  const garland = (x, y, w, swag = 150, sag = 15) => {
    const n = Math.max(1, Math.round(w / swag)), sw = w / n, ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg');
    s.setAttribute('class', 'wg'); s.setAttribute('width', w); s.setAttribute('height', sag + 16); s.style.left = x + 'px'; s.style.top = y + 'px';
    let d = `M0,2`; for (let k = 0; k < n; k++) d += ` Q${k * sw + sw / 2},${2 + sag * 2} ${(k + 1) * sw},2`;
    const wire = document.createElementNS(ns, 'path'); wire.setAttribute('d', d); wire.setAttribute('class', 'wire'); s.append(wire);
    let c = 0; const per = Math.max(4, Math.round(sw / 26));
    for (let k = 0; k < n; k++) for (let j = 1; j < per; j++) { const t = j / per, px = k * sw + sw * t, py = 2 + 2 * sag * t * (1 - t) * 1 + 0, col = COLORS[c % 4];
      const g = document.createElementNS(ns, 'rect'), b = document.createElementNS(ns, 'rect');
      g.setAttribute('x', px - 5); g.setAttribute('y', py - 1); g.setAttribute('width', 10); g.setAttribute('height', 13); g.setAttribute('fill', col); g.setAttribute('class', 'glow g' + (c % 4));
      b.setAttribute('x', px - 2); b.setAttribute('y', py + 1); b.setAttribute('width', 5); b.setAttribute('height', 7); b.setAttribute('fill', col); b.setAttribute('class', 'bulb b' + (c % 4)); s.append(g, b); c++; }
    return s;
  };
  const clear = () => { if (decor) decor.textContent = ''; };
  const layout = () => {
    if (!isMain || !decor) return; clear(); if (!S.winterDecor) return;
    const add = (n) => decor.append(n), H = vis(document.querySelector('header')), VW = innerWidth;
    const E = (sel) => vis(document.querySelector(sel));
    if (H) { add(garland(10, H.bottom - 4, VW - 20, 170, 7));
      // свободное место в шапке между вкладками и аккаунтом: там висят шарики
      const tabs = E('#tabs'), acc = E('#acc'), a0 = (tabs ? tabs.right : 520) + 50, a1 = (acc ? acc.left : VW - 300) - 40;
      if (a1 - a0 > 90) [[.15, 'bauble-r', 34, 'sw1'], [.5, 'bauble-b', 28, 'sw2'], [.85, 'bauble-y', 32, 'sw3']].forEach(([f, n, h, c], i) => add(img(n, h, { x: a0 + (a1 - a0) * f - h / 2, y: H.bottom - 38 + (i % 2) * 6, cls: c })));
      if (tabs) add(img('holly', 30, { x: tabs.right + 40, y: H.bottom - 22, cls: 'fix' })); }
    const news = E('#news'), sk = E('#skcard'), quick = E('.quick'), dd = E('#dd'), nht = E('#news .nht');
    if (news) { const sx = nht ? Math.min(nht.right + 20, news.right - 175) : news.left + news.width * .6;   // носок висит правее заголовка, не закрывая его
      add(img('sock-r', 36, { x: sx, y: news.top - 6, cls: 'sw1' })); add(img('holly', 34, { x: news.right - 118, y: news.top - 12, cls: 'fix' }));
      add(img('cane', 38, { x: news.left - 22, y: news.top + news.height * .52, rot: -14, cls: 'fix' })); add(img('gift-r', 36, { x: news.right - 150, y: news.bottom - 30, cls: 'fix' })); }
    if (sk) { add(garland(sk.left - 4, sk.top - 4, sk.width + 8, 140, 7)); add(img('sock-g', 34, { x: sk.left + sk.width * .68, y: sk.top - 6, cls: 'sw2' })); add(img('wreath', 54, { x: sk.left - 12, y: sk.bottom - 44, cls: 'fix' }));
      add(img('cane', 44, { x: sk.right - 20, y: sk.bottom - 68, rot: 22, cls: 'fix' })); add(img('star', 26, { x: sk.left + sk.width * .5 - 13, y: sk.top - 28, cls: 'fix tw' })); }
    if (quick) { add(img('holly', 30, { x: quick.left - 8, y: quick.top - 12, cls: 'fix' })); add(img('gift-b', 32, { x: quick.right + 8, y: quick.bottom - 26, cls: 'fix' })); }
    if (dd) add(img('bauble-r', 24, { x: dd.left - 8, y: dd.top - 14, cls: 'sw3' }));
    // остальные вкладки: у каждой большой рамки на верхней грани — украшение (чередуются), у первой — гирлянда
    const kinds = ['sock-r', 'holly', 'sock-g', 'cane', 'sock-b', 'wreath', 'gift-r'], pg = document.querySelector('.page.on'); let i = 0;
    if (pg && pg.id !== 'p-home') [...pg.querySelectorAll('.glass')].map((e) => [e, vis(e)]).filter(([, r]) => r && r.width > 160 && r.height > 120).slice(0, 5).forEach(([e, r], k) => {
      const kind = kinds[(i++ + (pg.id.length * 3)) % kinds.length], sock = kind.startsWith('sock');
      if (k === 0) add(garland(r.left - 4, r.top - 3, r.width + 8, 150, 12));
      if (sock) add(img(kind, 36, { x: r.left + r.width * (.18 + .55 * (k % 2)), y: r.top - 8, cls: 'sw' + (1 + k % 3) }));
      else if (kind === 'cane') add(img('cane', 40, { x: r.right - 22, y: r.bottom - 58, rot: 22 - k * 9, cls: 'fix' }));
      else if (kind === 'wreath') add(img('wreath', 50, { x: r.right - 34, y: r.top - 16, cls: 'fix' }));
      else add(img(kind, 34, { x: r.left - 8, y: r.top - 14, cls: 'fix' })); });
  };
  const later = () => { clearTimeout(tLayout); tLayout = setTimeout(layout, 140); };
  // ---- падающий снег (маленькие пиксельные снежинки; на паузе, когда лаунчер свёрнут/не виден) ----
  const snowStop = () => { cancelAnimationFrame(raf); raf = 0; };
  const snowStart = () => {
    if (!canvas || raf || !S.winterSnow || !S.winterDecor || document.hidden || document.body.classList.contains('idle')) return;
    const cx = canvas.getContext('2d'); let last = 0;
    const fit = () => { canvas.width = Math.ceil(innerWidth / 2); canvas.height = Math.ceil(innerHeight / 2); }; fit(); // половина разрешения: дешевле для видеокарты
    if (!flakes.length) for (let i = 0; i < 70; i++) flakes.push({ x: Math.random() * canvas.width, y: Math.random() * canvas.height, s: Math.random() < .25 ? 2 : 1, v: .25 + Math.random() * .6, p: Math.random() * 6 });
    const step = (t) => { raf = requestAnimationFrame(step); if (t - last < 40) return; last = t; cx.clearRect(0, 0, canvas.width, canvas.height); cx.fillStyle = '#fff';
      for (const f of flakes) { f.y += f.v * 1.4; f.p += .03; f.x += Math.sin(f.p) * .35; if (f.y > canvas.height) { f.y = -2; f.x = Math.random() * canvas.width; } cx.globalAlpha = f.s > 1 ? .95 : .7; cx.fillRect(f.x | 0, f.y | 0, f.s, f.s); } };
    raf = requestAnimationFrame(step);
  };
  const setup = () => {
    if (!isMain) return; decor = document.getElementById('wdecor') || Object.assign(document.createElement('div'), { id: 'wdecor' }); document.body.append(decor);
    canvas = document.getElementById('wsnow') || Object.assign(document.createElement('canvas'), { id: 'wsnow' }); document.body.append(canvas);
    addEventListener('resize', () => { later(); if (raf) { snowStop(); snowStart(); } });
    const mo = new MutationObserver(later); document.querySelectorAll('.page').forEach((p) => mo.observe(p, { attributes: true, attributeFilter: ['class'] }));
    const n = document.getElementById('news'); if (n && window.ResizeObserver) new ResizeObserver(later).observe(n);
    document.addEventListener('visibilitychange', () => (document.hidden ? snowStop() : snowStart()));
    new MutationObserver(() => (document.body.classList.contains('idle') ? snowStop() : snowStart())).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  };
  window.Winter = { // вызывается из app.js при каждом обновлении настроек
    sync(s) { S = { winterDecor: s.winterDecor !== false, winterSnow: s.winterSnow !== false }; document.body.classList.toggle('winter', S.winterDecor);
      if (!isMain) return; if (!decor) setup(); canvas.style.display = S.winterSnow && S.winterDecor ? '' : 'none'; later(); S.winterSnow && S.winterDecor ? snowStart() : snowStop(); },
  };
  // при запуске настройки читаем сами (app.js мог вызвать applyUi раньше, чем загрузился этот файл); в окнах загрузки/настройки это только снежные рамки
  { try { window.totem?.getSettings?.().then((s) => window.Winter.sync(s || {})).catch(() => {}); } catch {} }
})();

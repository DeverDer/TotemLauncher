'use strict';
// Режим «простоя»: пока лаунчер свёрнут, скрыт или игра запущена, а окно лаунчера не в фокусе, рисовать анимации незачем.
// Все requestAnimationFrame (3D-скин на WebGL, аура у «Играть», снег, карточки скинов) откладываются до возвращения, CSS-анимации ставятся на паузу
// (body.idle), таймеры без рисования продолжают работать. Подключается ПЕРВЫМ среди скриптов интерфейса.
(() => {
  const raf = window.requestAnimationFrame.bind(window), caf = window.cancelAnimationFrame.bind(window), q = new Map();
  let n = 1 << 30, ext = false, idle = false;
  window.requestAnimationFrame = (cb) => { if (!idle) return raf(cb); const id = ++n; q.set(id, cb); return id; };
  window.cancelAnimationFrame = (id) => { if (!q.delete(id)) caf(id); };
  const apply = () => { const v = ext || document.hidden; if (v === idle) return; idle = v; document.body && document.body.classList.toggle('idle', v);
    if (!v) { const cbs = [...q.values()]; q.clear(); cbs.forEach((cb) => raf(cb)); document.dispatchEvent(new Event('totem:resume')); } };
  window.Idle = { get on() { return idle; }, set(v) { ext = !!v; apply(); } };
  document.addEventListener('visibilitychange', apply); document.addEventListener('DOMContentLoaded', () => document.body.classList.toggle('idle', idle));
  try { window.totem?.onIdle?.((v) => window.Idle.set(v)); } catch {}
})();

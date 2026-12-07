'use strict';
// Запуск тяжёлых операций с архивами в отдельном потоке: окно лаунчера не зависает при распаковке больших сборок и карт.
// run('extractWorld', [zip, saves, hint], signal) -> результат; отмена (signal) убивает поток. Если поток не удалось запустить, работа выполняется на месте.
const path = require('path'), core = require('./zipw-core');
const OPS = new Set(['readText', 'extractOverrides', 'extractWorld', 'extractNatives']);
function run(op, args, signal) {
  if (!OPS.has(op)) return Promise.reject(new Error('Неизвестная операция'));
  if (signal?.aborted) return Promise.reject(new Error('cancelled'));
  return new Promise((resolve, reject) => {
    let w, done = false; const fin = (f, v) => { if (done) return; done = true; signal?.removeEventListener?.('abort', onAbort); f(v); };
    const onAbort = () => { try { w?.terminate(); } catch {} fin(reject, new Error('cancelled')); };
    try { const { Worker } = require('worker_threads'); const wp = path.join(__dirname, 'zipworker.js').replace(/app\.asar([\\/])/, 'app.asar.unpacked$1'); w = new Worker(require('fs').existsSync(wp) ? wp : path.join(__dirname, 'zipworker.js'), { workerData: { op, args } }); } // в упакованной программе поток и adm-zip лежат вне asar (asarUnpack в package.json)
    catch { try { return fin(resolve, core[op](...args)); } catch (e) { return fin(reject, e); } }
    signal?.addEventListener?.('abort', onAbort, { once: true });
    w.once('message', (m) => { try { w.terminate(); } catch {} m.ok ? fin(resolve, m.r) : fin(reject, new Error(m.error)); });
    w.once('error', (e) => { // поток не стартовал (например, не нашёл файл в упакованной программе): выполняем в основном потоке, как раньше
      if (done) return; if (/Cannot find module|ERR_WORKER|MODULE_NOT_FOUND|ENOENT/.test(String(e && (e.code || e.message)))) { try { return fin(resolve, core[op](...args)); } catch (er) { return fin(reject, er); } } fin(reject, e); });
    w.once('exit', (code) => { if (!done && code !== 0) fin(reject, new Error('Распаковка прервана (код ' + code + ')')); });
  });
}
module.exports = { run, OPS };

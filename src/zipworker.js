'use strict';
// Поток для zipw.js: выполняет одну операцию из zipw-core.js и присылает результат.
const { parentPort, workerData } = require('worker_threads'), core = require('./zipw-core');
try { parentPort.postMessage({ ok: true, r: core[workerData.op](...workerData.args) }); } catch (e) { parentPort.postMessage({ ok: false, error: String(e && e.message || e) }); }

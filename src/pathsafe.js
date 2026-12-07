'use strict';
// Проверка относительных путей из недоверенных архивов и сборок (выход за папку, диск, служебные имена Windows).
const path = require('path');
const badRel = (r) => { const p = String(r); return !p || p.includes('\0') || /^[\\/]|^[A-Za-z]:|:/.test(p) || p.split(/[\\/]/).some((x) => x === '..' || /^(con|prn|aux|nul|com\d|lpt\d)(\..*)?$/i.test(x) || /[. ]$/.test(x)) || p.replace(/\\/g, '/') === '.totem-catalog.json'; }; // абсолютные пути, «..», C:, потоки NTFS, имена CON/NUL…
module.exports = { badRel };

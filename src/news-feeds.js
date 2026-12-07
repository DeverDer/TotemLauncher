// Источники новостей кроме Mojang: RSS/Atom-ленты сайтов о Minecraft.
// Разбор ленты терпимый (RSS 2.0 и Atom, CDATA, media:content, enclosure, картинка из текста); любая лента, которая не ответила
// или вернула не то, просто пропускается — остальные продолжают работать. Список можно менять здесь: одна строка = один сайт.
//   id    — короткое имя (для кэша и отладки)
//   site  — как подписываем новость в ленте лаунчера
//   tag   — рубрика (в интерфейсе: community «Сообщество», mods «Моды», xbox «Xbox», games «Игры»)
//   url   — адрес ленты (только https)
//   hosts — на какие сайты разрешено вести кнопку «Читать на сайте» (ссылка статьи обязана быть оттуда)
//   max   — сколько последних записей брать, days — не старше скольких дней
'use strict';

const SOURCES = [
  { id: 'mc-community', site: 'Minecraft.net', tag: 'community', url: 'https://www.minecraft.net/en-us/feeds/community-content/rss', hosts: /(^|\.)(minecraft\.net|mojang\.com)$/, max: 25, days: 120 },
  { id: 'modrinth', site: 'Modrinth', tag: 'mods', url: 'https://modrinth.com/news/feed/rss.xml', hosts: /(^|\.)modrinth\.com$/, max: 15, days: 365 },
  { id: 'xbox-wire', site: 'Xbox Wire', tag: 'xbox', url: 'https://news.xbox.com/en-us/tag/minecraft/feed/', hosts: /(^|\.)xbox\.com$/, max: 15, days: 365 },
  { id: 'pcgamesn', site: 'PCGamesN', tag: 'games', url: 'https://www.pcgamesn.com/minecraft/feed', hosts: /(^|\.)pcgamesn\.com$/, max: 20, days: 120 },
  { id: 'gamesradar', site: 'GamesRadar', tag: 'games', url: 'https://www.gamesradar.com/games/minecraft/rss/', hosts: /(^|\.)gamesradar\.com$/, max: 20, days: 120 },
  { id: 'dotesports', site: 'Dot Esports', tag: 'games', url: 'https://dotesports.com/minecraft/feed', hosts: /(^|\.)dotesports\.com$/, max: 20, days: 120 },
];
// мусор в лентах: акции, промокоды, раздачи — в новости лаунчера не берём
const SPAM = /\b(giveaway|coupon|promo code|discount|deal[s]?\b|black friday|cyber monday|sponsored|casino|betting|vpn)\b/i;

const cdata = (s) => String(s ?? '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
const esc = (n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const blockOf = (xml, name) => { const out = [], re = new RegExp(`<${esc(name)}(?:\\s[^>]*)?>([\\s\\S]*?)</${esc(name)}\\s*>`, 'gi'); let m; while ((m = re.exec(xml))) out.push(m[1]); return out; };
const textOf = (b, name) => { const re = new RegExp(`<${esc(name)}(?:\\s[^>]*)?>([\\s\\S]*?)</${esc(name)}\\s*>`, 'i'), m = re.exec(b); return m ? cdata(m[1]).trim() : ''; };
const attrOf = (tag, a) => { const m = new RegExp(`\\b${esc(a)}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i').exec(tag); return m ? m[1] ?? m[2] ?? '' : ''; };
const tagsOf = (b, name) => { const out = [], re = new RegExp(`<${esc(name)}\\b[^>]*?/?>`, 'gi'); let m; while ((m = re.exec(b))) out.push(m[0]); return out; };
const unent = (s) => String(s).replace(/&amp;/g, '&');

// возвращает [{ title, link, date (мс или NaN), summary, html, image }] — всё «как в ленте», без очистки
function parseFeed(xml, max = 40) {
  xml = String(xml || '').slice(0, 4e6);
  const atom = /<feed\b/i.test(xml) && !/<rss\b/i.test(xml), out = [];
  for (const b of blockOf(xml, atom ? 'entry' : 'item').slice(0, max)) {
    let link = '';
    if (atom) { const ls = tagsOf(b, 'link'), alt = ls.find((l) => !/rel\s*=/i.test(l) || /rel\s*=\s*["']alternate/i.test(l)) || ls[0]; link = alt ? unent(attrOf(alt, 'href')) : ''; }
    else { link = textOf(b, 'link'); if (!/^https?:/i.test(link)) link = textOf(b, 'guid'); }
    const html = textOf(b, 'content:encoded') || textOf(b, 'content') || '', summary = textOf(b, 'description') || textOf(b, 'summary') || '';
    let image = '';
    for (const t of [...tagsOf(b, 'media:content'), ...tagsOf(b, 'media:thumbnail'), ...tagsOf(b, 'enclosure')]) { const u = unent(attrOf(t, 'url')), ty = attrOf(t, 'type'), med = attrOf(t, 'medium'); if (u && (!ty || /^image\//i.test(ty)) && (!med || med === 'image')) { image = u; break; } }
    if (!image) { const m = /<img\b[^>]*?\bsrc\s*=\s*(?:"([^"]+)"|'([^']+)')/i.exec(cdata(html || summary)); if (m) image = unent(m[1] ?? m[2]); }
    out.push({ title: textOf(b, 'title'), link, date: Date.parse(textOf(b, 'pubDate') || textOf(b, 'published') || textOf(b, 'updated') || textOf(b, 'dc:date')), summary, html, image });
  }
  return out;
}

// адрес из ленты → безопасная ссылка/картинка: только https, без логина и порта, не IP и не localhost
function publicHttps(u, base) {
  try { const x = new URL(String(u || '').trim(), base); if (x.protocol !== 'https:' || x.username || x.password || x.port || x.href.length > 900) return ''; const h = x.hostname.toLowerCase(); if (!h.includes('.') || /^\d+(\.\d+){3}$/.test(h) || h.includes(':') || /(^|\.)(localhost|local|internal|lan)$/.test(h)) return ''; return x.href; } catch { return ''; }
}

// чередуем рубрики и сайты: подряд не больше двух записей одной рубрики/сайта (иначе лента — сплошные снапшоты Mojang)
function diversify(items) {
  const rest = items.slice().sort((a, b) => b.date - a.date), out = [], grp = (x) => (x.src === 'patch' ? 'patch' : x.site || x.tag);
  while (rest.length) {
    const g1 = out.length ? grp(out[out.length - 1]) : '', g2 = out.length > 1 ? grp(out[out.length - 2]) : '';
    let k = rest.findIndex((x) => !(grp(x) === g1 && grp(x) === g2));
    if (k < 0 || k > 12) k = 0; // дальше чем на 12 позиций ради разнообразия не уходим по времени
    out.push(rest.splice(k, 1)[0]);
  }
  return out;
}

module.exports = { SOURCES, SPAM, parseFeed, publicHttps, diversify };

// Новости: разбор источников, очистка HTML, перевод, ошибки сети — на поддельном сервере Mojang
const assert = require('assert'), http = require('http'), fs = require('fs'), os = require('os'), path = require('path');
const News = require('../src/news.js');
const IMG = 'data:image/png;base64,iVBORw0KGgo=';
let mode = 'ok', trCalls = 0;
const day = (n) => new Date(Date.UTC(2026, 10, 18) - n * 864e5).toISOString();
const NEWS = { version: 1, entries: [
  { title: 'Wolf <b>Avenger</b> arrives', category: 'Minecraft: Java Edition', date: day(8), text: 'Meet the new &amp; loyal companion.', newsPageImage: { url: IMG }, readMoreLink: 'https://www.minecraft.net/en-us/article/wolf-avenger' },
  { title: 'Dungeons news', category: 'Minecraft Dungeons', date: day(1), text: 'x', newsPageImage: { url: IMG } },
  { title: 'Bad date', category: 'Java', date: 'вчера', text: 'x' },
  { title: 'Evil image', category: 'Java', date: day(9), text: 'hi', newsPageImage: { url: 'https://evil.example/a.png' }, readMoreLink: 'https://evil.example/x' },
] };
const PATCH = { version: 1, entries: [
  { title: 'Minecraft: Java Edition 1.21.10', type: 'release', version: '1.21.10', date: day(4), shortText: 'A small update fixing bugs.', image: { url: IMG }, contentPath: '/v2/content/r.json', id: 'r1' },
  { title: 'Minecraft: Java Edition 1.21.9', type: 'release', version: '1.21.9', date: day(40), shortText: 'Older release.', id: 'r0', contentPath: 'content/r0.json' },
  { title: 'Snapshot 26w01a', type: 'snapshot', version: '26w01a', date: day(2), shortText: 'Newer snapshot.', id: 's1', body: '<p>inline body</p>' },
  { title: 'Snapshot 25w01a', type: 'snapshot', version: '25w01a', date: day(100), shortText: 'Old snapshot.', id: 's0' },
] };
const BODY = '<h1>Fixes</h1><script>alert(1)</script><p onclick="x()">Fixed <strong>crash</strong> &lt;when&gt; loading<img src="' + IMG + '"><img src="https://evil.example/p.png"></p><ul><li>Item one</li><li>Item two</li></ul><a href="javascript:alert(1)">link</a><style>p{}</style>';
const rssDay = (n) => new Date(Date.UTC(2026, 10, 18) - n * 864e5).toUTCString();
const RSS = `<?xml version="1.0"?><rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/" xmlns:content="http://purl.org/rss/1.0/modules/content/"><channel><title>T</title>
<item><title><![CDATA[Cool mod &amp; map pack]]></title><link>BASE/a/1</link><pubDate>${rssDay(3)}</pubDate><description><![CDATA[<p>Short <b>desc</b></p>The post Cool appeared first on Test Site.]]></description><content:encoded><![CDATA[<p>Full text of the cool article which is long enough to count.</p><img src="https://img.example.com/pic.png"><img src="http://plain.example/x.png"><script>alert(1)</script>]]></content:encoded><media:content url="https://cdn.example.org/cover.jpg" medium="image"/></item>
<item><title>Huge GIVEAWAY!</title><link>BASE/a/2</link><pubDate>${rssDay(1)}</pubDate><description>x</description></item>
<item><title>Very old</title><link>BASE/a/3</link><pubDate>${rssDay(900)}</pubDate></item>
<item><title>Evil link</title><link>https://evil.example/z</link><pubDate>${rssDay(2)}</pubDate></item>
<item><title>Enclosure image</title><link>BASE/a/4</link><pubDate>${rssDay(5)}</pubDate><enclosure url="https://media.example.net/e.png" type="image/png"/><description>d</description></item>
</channel></rss>`;
const ATOM = `<feed xmlns="http://www.w3.org/2005/Atom"><entry><title>Atom entry</title><link rel="alternate" href="BASE/b/1"/><updated>${new Date(Date.UTC(2026, 10, 17)).toISOString()}</updated><summary>Atom summary</summary></entry></feed>`;
const srv = http.createServer((q, r) => {
  const send = (o, c = 200) => { r.writeHead(c, { 'content-type': 'application/json' }); r.end(typeof o === 'string' ? o : JSON.stringify(o)); };
  if (mode === 'down') return send('x', 503);
  if (q.url === '/feed.xml') { r.writeHead(200, { 'content-type': 'application/rss+xml' }); return r.end(RSS.replace(/BASE/g, 'http://127.0.0.1:' + srv.address().port)); }
  if (q.url === '/atom.xml') { r.writeHead(200, { 'content-type': 'application/atom+xml' }); return r.end(ATOM.replace(/BASE/g, 'http://127.0.0.1:' + srv.address().port)); }
  if (q.url === '/broken.xml') { r.writeHead(200); return r.end('<html>not a feed</html>'); }
  if (q.url === '/news.json') return send(NEWS);
  if (q.url === '/v2/javaPatchNotes.json') return send(PATCH);
  if (q.url === '/v2/content/r.json') return send({ title: 'x', body: BODY });
  if (q.url === '/v2/content/r0.json') return send('<p>plain html body</p>');
  if (q.url.startsWith('/tr')) { let b = ''; q.on('data', (c) => (b += c)); q.on('end', () => { const t = decodeURIComponent(b.slice(2).replace(/\+/g, ' ')), L = t.split('\n'); trCalls++; if (mode === 'tr429' && trCalls <= 2) return send('slow down', 429); if (mode === 'tr429all') return send('slow down', 429); if (mode === 'trbad' && L.length > 1) return send([[['всё одной строкой', t]]]); send([L.map((l) => ['RU:' + l + '\n', l])]); }); return; }
  send({}, 404);
}).listen(0, '127.0.0.1', async () => {
  const base = 'http://127.0.0.1:' + srv.address().port, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'news-'));
  const mk = (o = {}) => News.create({ dir, base, trUrl: base + '/tr', trWait: 20, online: async () => true, translateOn: () => true, ...o });
  let n = mk(), r = await n.list(true);
  assert(r.ok); const ids = r.items.map((x) => x.title);
  assert(!ids.some((t) => /Dungeons|Bad date|Old snapshot|Older/.test(t.replace(/^RU:/, ''))) || ids.some((t) => /Older/.test(t)), 'отфильтрованы чужие игры, плохие даты, старые снапшоты');
  assert(!r.items.some((x) => /Dungeons/.test(x.title)) && !r.items.some((x) => /25w01a/.test(x.title)), 'фильтры');
  assert(r.items.some((x) => /26w01a/.test(x.title)), 'свежий снапшот есть');
  assert(r.items.every((x, i, a) => !i || a[i - 1].date >= x.date), 'новые сверху');
  assert(r.items[0].title.startsWith('RU:'), 'перевод применён: ' + r.items[0].title);
  const wolf = r.items.find((x) => /Wolf/.test(x.title)); assert(!/</.test(wolf.title) && /Wolf Avenger/.test(wolf.title), 'теги в заголовке убраны'); assert(/& loyal/.test(wolf.desc), 'сущности раскодированы'); assert(wolf.url.startsWith('https://www.minecraft.net/'));
  const evil = r.items.find((x) => /Evil/.test(x.title)); assert.deepEqual(evil.images, []); assert.equal(evil.url, '', 'чужая ссылка и картинка отброшены');
  // подробности: очистка HTML, картинки, перевод текста
  const rel = r.items.find((x) => /1\.21\.10/.test(x.title)), d = await n.item(rel.id);
  assert(d.ok); assert(!/script|onclick|style|href|javascript|evil/i.test(d.html), 'опасное вырезано: ' + d.html); assert(/<h3>/.test(d.html) && /<ul><li>/.test(d.html) && /<b>/.test(d.html));
  assert(/&lt;when&gt;/.test(d.html), 'угловые скобки в тексте экранированы'); assert(d.images.length === 1 && d.images[0] === IMG, 'только разрешённые картинки'); assert(/RU:/.test(d.html), 'текст переведён');
  const d0 = await n.item(r.items.find((x) => /1\.21\.9/.test(x.title)).id); assert(d0.ok && /plain html body/.test(d0.html), 'contentPath без слэша и сырой HTML');
  const d1 = await n.item(r.items.find((x) => /26w01a/.test(x.title)).id); assert(/inline body/.test(d1.html), 'встроенный body');
  assert.equal((await n.item('nffffffffffff')).ok, false);
  // перевод вернул не то число строк — остаётся оригинал
  // Google склеил строки в один фрагмент: строки переводятся по одной, переводы НЕ съезжают на соседние новости
  mode = 'trbad'; const n2 = mk({ dir: fs.mkdtempSync(path.join(os.tmpdir(), 'news2-')) }); const r2 = await n2.list(true);
  assert(r2.ok && r2.items.every((x) => !/всё одной/.test(x.title + x.desc)), 'склеенный ответ не попадает в новости');
  { const w2 = r2.items.find((x) => /Wolf/.test(x.title)); assert(/^RU:Wolf Avenger arrives$/.test(w2.title) && /^RU:Meet the new & loyal companion\.$/.test(w2.desc), 'заголовок и описание свои, не соседние: ' + w2.title + ' / ' + w2.desc); }
  // лимит Google (429): ждём и повторяем, перевод в итоге есть
  mode = 'tr429'; trCalls = 0; const n6 = mk({ dir: fs.mkdtempSync(path.join(os.tmpdir(), 'news6-')) }); const r6 = await n6.list(true);
  assert(trCalls >= 3 && r6.items[0].title.startsWith('RU:'), '429 пережидаем и повторяем: ' + trCalls + ' ' + r6.items[0].title);
  // лимит не снимается: оригинал остаётся, а когда сервер оживает - следующий запрос переводит недостающее
  mode = 'tr429all'; const n7 = mk({ dir: fs.mkdtempSync(path.join(os.tmpdir(), 'news7-')) }); const r7 = await n7.list(true);
  assert(r7.ok && !r7.items[0].title.startsWith('RU:'), 'пока лимит - оригинал'); mode = 'ok';
  const got = await n7.tr(r7.items.map((x) => x.id)); assert(Object.keys(got).length === r7.items.length && Object.values(got).every((v) => v.title.startsWith('RU:')), 'недопереведённое доводится при следующем запросе');
  // перевод выключен
  mode = 'ok'; const n3 = mk({ translateOn: () => false }); const r3 = await n3.list(true); assert(!r3.items.some((x) => x.title.startsWith('RU:')), 'без перевода');
  // кэш перевода живёт на диске
  await new Promise((q) => setTimeout(q, 1800)); assert(fs.existsSync(path.join(dir, 'news-translate-v2.json')), 'кэш перевода записан');
  // сервер лежит
  mode = 'down'; const r4 = await mk({ dir: fs.mkdtempSync(path.join(os.tmpdir(), 'news3-')) }).list(true); assert.equal(r4.ok, false); assert.equal(r4.offline, false, 'есть интернет, но сервер недоступен');
  const r5 = await mk({ online: async () => false }).list(true); assert.equal(r5.offline, true, 'нет интернета');
  // RSS/Atom-ленты сайтов: разбор, фильтры, безопасность, чередование
  mode = 'ok'; const F = [{ id: 't1', site: 'Test Site', tag: 'mods', url: base + '/feed.xml', hosts: /^127\.0\.0\.1$/, max: 20, days: 400 }, { id: 't2', site: 'Atom Site', tag: 'games', url: base + '/atom.xml', hosts: /^127\.0\.0\.1$/, max: 20, days: 400 }, { id: 't3', site: 'Broken', tag: 'games', url: base + '/broken.xml', hosts: /^127\.0\.0\.1$/ }, { id: 't4', site: 'Down', tag: 'games', url: base + '/nope.xml', hosts: /^127\.0\.0\.1$/ }];
  const nf = mk({ dir: fs.mkdtempSync(path.join(os.tmpdir(), 'newsf-')), feeds: F, translateOn: () => false }), rf = await nf.list(true); assert(rf.ok, 'часть лент сломана — остальные работают');
  const cool = rf.items.find((x) => /Cool mod/.test(x.title)); assert(cool && cool.title === 'Cool mod & map pack' && cool.tag === 'mods' && cool.site === 'Test Site', 'CDATA и сущности в заголовке, рубрика и сайт');
  assert(!/appeared first on/.test(cool.desc) && /Short desc/.test(cool.desc), 'хвост «appeared first on» убран'); assert.deepEqual(cool.images, ['https://cdn.example.org/cover.jpg'], 'картинка из media:content');
  assert(!rf.items.some((x) => /GIVEAWAY|Very old|Evil link/.test(x.title)), 'спам, старьё и чужая ссылка отброшены');
  assert(rf.items.find((x) => /Enclosure/.test(x.title)).images[0] === 'https://media.example.net/e.png', 'картинка из enclosure'); assert(rf.items.some((x) => x.site === 'Atom Site' && /Atom entry/.test(x.title)), 'Atom-лента');
  assert(News.imageHostAllowed('cdn.example.org') && News.imageHostAllowed('img.example.com') === false, 'хосты картинок из лент разрешаются, остальные нет (img.example.com — только из текста, пока не открыт)');
  const fd = await nf.item(cool.id); assert(fd.ok && /Full text of the cool article/.test(fd.html) && !/script|alert/.test(fd.html), 'полный текст из ленты очищен'); assert(fd.images.includes('https://img.example.com/pic.png') && !fd.images.some((u) => /^http:/.test(u)), 'https-картинки из текста берём, http — нет'); assert(News.imageHostAllowed('img.example.com'), 'после открытия новости хост картинки разрешён');
  assert(!News.imageHostAllowed('127.0.0.1') && !News.imageHostAllowed('evil.example'), 'IP и посторонние хосты по-прежнему закрыты');
  { const { diversify } = News._t.Feeds, mk2 = (i, site, src) => ({ date: 100 - i, site, src, tag: site }); const L = diversify([0, 1, 2, 3, 4, 5].map((i) => mk2(i, 'A')).concat([6, 7].map((i) => mk2(i, 'B')))); let run = 1, max = 1; for (let i = 1; i < L.length; i++) { run = L[i].site === L[i - 1].site ? run + 1 : 1; max = Math.max(max, run); } assert(max <= 3 && L[2].site !== 'A' || L[3].site !== 'A', 'сайты чередуются, а не идут подряд'); }
  const rfs = News._t.Feeds.parseFeed('<rss><channel><item><title>X</title><link>https://a.example/1</link></item></channel></rss>'); assert(rfs.length === 1 && Number.isNaN(rfs[0].date), 'запись без даты разбирается (дальше отбрасывается)');
  assert.deepEqual(News._t.Feeds.parseFeed('мусор'), [], 'не лента — пустой список');
  srv.close(); console.log('news-ok');
});

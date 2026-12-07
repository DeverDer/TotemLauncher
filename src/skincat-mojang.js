'use strict';
// Второй источник каталога скинов: скины известных игроков и стримеров прямо с официальных серверов Mojang.
// Работает без сторонних сайтов и ключей: ники из списка ниже превращаются в профили через api.minecraftservices.com (по 10 за запрос),
// а сам скин берётся из профиля (sessionserver.mojang.com) с textures.minecraft.net. Запасной путь для картинки - crafatar.com.
// Ник, которого нет (аккаунт сменил имя), просто не попадёт в список. Список профилей хранится на диске неделю.
// Всё из сети - недоверенные данные: id по маске, адрес картинки только textures.minecraft.net, PNG проверяет вызывающий код.
const fs = require('fs'), path = require('path');
const PLAYERS = 'Notch jeb_ Dinnerbone Grumm Searge Marc_IRL slicedlime Kingbdogz LadyAgnes Tommaso_ Technoblade Dream GeorgeNotFound Sapnap Skeppy BadBoyHalo TommyInnit Tubbo_ Ph1LzA WilburSoot Quackity Ranboo Fundy Punz Karl_Jacobs Antfrost Bdoubleo100 Grian MumboJumbo Etho Xisuma Iskall85 GoodTimesWithScar Cubfan135 ImpulseSV Docm77 Keralis TangoTek Zedaph Rendog Hypnotizd Stressmonster101 Ijevin PearlescentMoon GeminiTay VintageBeef Joehills FalseSymmetry Smallishbeans Skizzleman Welsknight ZombieCleo Pixlriffs Gizzy14gazza Dantdm Stampylonghead CaptainSparklez SkyDoesMinecraft Jerome TheDiamondMinecart PopularMMOs Preston Mrcrainer MrCrainer Aphmau SSundee Vikkstar123 Ssundee Lachlan LDShadowLady Ldshadowlady Technoboy Kwebbelkop JeromeASF Sky Dream_XD Nihachu Purpled Tapl Hbomb94 Foolish_Gamers Jschlatt CallMeCarson Ponk Eret Bad Skeppy Awesamdude Sneegsnag Philza Niki Wilbur Jack_Manifold Jacksepticeye Pewdiepie Markiplier Ninja Shroud Sodapoppin Xqc Pokimane Valkyrae Disguisedtoast Sykkuno Corpse Toast Lazarbeam Ali-A Fresh Fruitberries Moosecraft Gamingwithjen Strawburry17 Stacyplays Aureylian Ashleymarie Sparklez Mitch Slogoman Vechs Sethbling Mindcrack Pauseunpause Direwolf20 Soaryn Pahimar Vazkii Mikeemoo Notch_ Herobrine Steve Alex Zombie Creeper Enderman Skeleton Bacon Waffle Pancake Panda Fox Wolf Dragon Phoenix Knight Ninja_ Samurai Viking Pirate Wizard Witch Ghost Vampire Werewolf Alien Robot Cyborg Zeus Thor Odin Loki Anubis Ra Freya Hades Apollo Athena Ares Hermes Poseidon Artemis Hera Cupid Frost Blaze Storm Shadow Ember Ice Thunder Lightning Rain Snow Sunny Moon Star Comet Galaxy Nova Pixel Glitch Turbo Nitro Hyper Mega Ultra Super Epic Legend Hero Champion Master Pro Elite Royal Prince Princess King Queen Duke Baron Lord Lady Angel Demon Devil Saint Monk Nomad Hunter Ranger Rogue Assassin Bandit Outlaw Sheriff Cowboy Sailor Captain Pilot Racer Rider Drifter Wanderer Explorer Miner Builder Farmer Fisher Chef Baker Artist Painter Poet Bard Musician Dancer Gamer Coder Hacker Cat Dog Bunny Rabbit Tiger Lion Bear Shark Whale Dolphin Eagle Hawk Raven Owl Parrot Penguin Turtle Frog Snake Spider Bee Butterfly Dino Unicorn Pegasus Griffin Kraken Sphinx Yeti Goblin Troll Ogre Orc Elf Dwarf Giant Fairy Mermaid Genie'.split(/\s+/).filter((x, i, a) => /^[A-Za-z0-9_]{3,16}$/.test(x) && a.findIndex((y) => y.toLowerCase() === x.toLowerCase()) === i);
const HOSTS = /^(api\.minecraftservices\.com|sessionserver\.mojang\.com|textures\.minecraft\.net|crafatar\.com)$/;
const TTL = 7 * 864e5, UUID = /^[0-9a-f]{32}$/;
const ID = (uuid) => 'mj_' + uuid;
const toUuid = (id) => { const m = /^mj_([0-9a-f]{32})$/.exec(String(id)); return m ? m[1] : ''; };

function create({ dir, base, log = () => {} } = {}) {
  const T = base || '', api = T ? T + '/bulk' : 'https://api.minecraftservices.com/minecraft/profile/lookup/bulk/byname', sess = T ? T + '/session/' : 'https://sessionserver.mojang.com/session/minecraft/profile/', crafatar = T ? T + '/crafatar/' : 'https://crafatar.com/skins/';
  const file = path.join(dir, 'skincat', 'mojang-players.json');
  const read = () => { try { const j = JSON.parse(fs.readFileSync(file, 'utf8')); return j && Array.isArray(j.players) ? j : null; } catch { return null; } };
  const ok = (u) => { try { const x = new URL(u); return (T && u.startsWith(T + '/')) || (x.protocol === 'https:' && HOSTS.test(x.hostname) && !x.username && !x.port); } catch { return false; } };
  async function get(url, { max = 1 << 20, method = 'GET', body } = {}) {
    if (!ok(url)) throw new Error('Недопустимый адрес');
    const r = await fetch(url, { method, headers: { 'User-Agent': 'TotemLauncher', 'Content-Type': 'application/json', Accept: '*/*' }, body: body ? JSON.stringify(body) : undefined, redirect: 'error', signal: AbortSignal.timeout(12000) });
    if (!r.ok) throw Object.assign(new Error('HTTP ' + r.status), { http: r.status }); const b = Buffer.from(await r.arrayBuffer()); if (b.length > max) throw new Error('слишком большой ответ'); return b;
  }
  async function list(force) {
    const c = read(); if (c && !force && Date.now() - c.t < TTL) return c.players;
    const out = [], chunks = []; for (let i = 0; i < PLAYERS.length; i += 10) chunks.push(PLAYERS.slice(i, i + 10)); let i = 0, okN = 0;
    await Promise.all(Array.from({ length: 3 }, async () => { while (i < chunks.length) { const part = chunks[i++];
      try { const j = JSON.parse((await get(api, { method: 'POST', body: part, max: 1 << 16 })).toString('utf8')); okN++; for (const p of Array.isArray(j) ? j : []) if (p && UUID.test(String(p.id)) && /^[A-Za-z0-9_]{3,16}$/.test(String(p.name))) out.push({ uuid: p.id, name: p.name }); }
      catch (e) { log('skincat/mojang: ' + e.message); if (e.http === 429) await new Promise((r) => setTimeout(r, 1500)); } } }));
    if (!okN) { if (c) return c.players; throw new Error('серверы Mojang не ответили'); }
    out.sort((a, b) => a.name.localeCompare(b.name)); try { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file + '.part', JSON.stringify({ t: Date.now(), players: out })); fs.renameSync(file + '.part', file); } catch {}
    return out;
  }
  // PNG скина игрока: { buf, model }
  async function png(id) {
    const u = toUuid(id); if (!u) throw new Error('Неверный скин');
    try {
      const prof = JSON.parse((await get(sess + u, { max: 1 << 16 })).toString('utf8')), val = (prof.properties || []).find((p) => p.name === 'textures')?.value;
      const sk = JSON.parse(Buffer.from(String(val || ''), 'base64').toString('utf8'))?.textures?.SKIN; if (!sk?.url) throw new Error('У игрока нет своего скина');
      const url = T ? String(sk.url).replace(/^https?:\/\/textures\.minecraft\.net/, T) : String(sk.url).replace(/^http:\/\//, 'https://');
      if (!/^https:\/\/textures\.minecraft\.net\/texture\/[0-9a-f]{16,}$/.test(url) && !(T && url.startsWith(T + '/'))) throw new Error('Неожиданный адрес скина');
      return { buf: await get(url), model: sk.metadata?.model === 'slim' ? 'slim' : 'classic' };
    } catch (e) { if (e.http === 404 || /нет своего/.test(e.message)) throw e; return { buf: await get(crafatar + u + '?default=MHF_Steve'), model: 'classic' }; } // сессионный сервер ограничивает частоту запросов: берём запасной путь
  }
  return { list, png, toUuid, ID, count: PLAYERS.length };
}
module.exports = { create, PLAYERS, toUuid, ID };

// 隨機事件：菁英伏擊、煉獄裂隙。node tools/eventtest.mjs [截圖資料夾]
import { createRequire } from 'module';
const require = createRequire('C:/WulinBricks/package.json');
const puppeteer = require('puppeteer-core'); const fs = require('fs'), path = require('path');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '..');
const shots = process.argv[2];
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' });
const page = await b.newPage(); await page.setViewport({ width: 1200, height: 760 });
const errs = []; page.on('pageerror', e => errs.push(e.message));
await page.setRequestInterception(true);
page.on('request', r => { const u = new URL(r.url()); if (u.host !== 'local.test') return r.abort(); const f = path.join(root, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname));
  const ext = path.extname(f); r.respond({ status: fs.existsSync(f) ? 200 : 404, contentType: { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' }[ext] || 'application/octet-stream', body: fs.existsSync(f) ? fs.readFileSync(f) : '' }); });
const wait = ms => new Promise(r => setTimeout(r, ms));
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
await page.goto('http://local.test/'); await wait(400);
await page.evaluate(() => { for (let i = 0; i < 12; i++) localStorage.removeItem('abyss-slot-' + i); });
await page.click('[data-new="0"]'); await wait(200); await page.click('[data-cls="berserker"]'); await wait(500);
const hold = () => page.evaluate(() => { const G = Sango.G; G.me.hp = G.me.maxHp; });
// 先開一道裂隙
await page.evaluate(() => { const G = Sango.G; G.goFloor(2, 0); const L = G.L;
  L.ents.forEach(e => { if (e.kind === 'mon') e.dead = true; }); L.spawns = [];
  for (let i = 0; i < L.w * L.h; i++) L.seen[i] = 1; L.evT = 999; });
await wait(500);
const r0 = await page.evaluate(() => { const L = Sango.G.L; for (let i = 0; i < 10 && !(L.rifts || []).length; i++) Sango.Events.force(L, 'rift'); return { rifts: (L.rifts || []).length }; });
ok(r0.rifts === 1, 'rift opens ' + JSON.stringify(r0));
await page.evaluate(() => { const L = Sango.G.L; L.rifts[0].t = 2.0; });
await wait(700); await hold();
const r1 = await page.evaluate(() => { const L = Sango.G.L, lord = L.ents.find(e => e.inferno === 2), imps = L.ents.filter(e => e.inferno === 1);
  return lord ? { name: lord.name, hp: lord.maxHp, scale: lord.scale, aff: lord.affixes, imps: imps.length, awake: lord.awake, pal: lord.pal.a || Object.values(lord.pal)[3] } : null; });
ok(r1 && r1.name.startsWith('煉獄・') && r1.imps >= 2 && r1.aff.includes('fire'), 'inferno lord + imps ' + JSON.stringify(r1));
await page.evaluate(() => { const G = Sango.G, l = G.L.ents.find(e => e.inferno === 2); G.hover = l; G.me.x = l.x - 2.2; G.me.y = l.y; });
await wait(400); await hold(); if (shots) await page.screenshot({ path: path.join(shots, 'inferno.png') });
const r2 = await page.evaluate(async () => { const G = Sango.G, L = G.L, l = L.ents.find(e => e.inferno === 2);
  l.hp = l.maxHp * 0.45; await new Promise(r => setTimeout(r, 300));
  const enr = { enraged: l.enraged, imps: L.ents.filter(e => e.inferno === 1 && !e.dead).length };
  const n0 = L.items.length; Sango.hit(G.me, l, { phys: 1e9 }, {});
  const drops = L.items.slice(n0).filter(x => x.it && !x.it.potion).map(x => x.it.q);
  await new Promise(r => setTimeout(r, 1800));
  return Object.assign(enr, { drops, rifts: (L.rifts || []).length }); });
ok(r2.enraged && r2.imps >= 4, 'enrage at half HP summons more ' + JSON.stringify(r2));
ok(r2.drops.length >= 4 && r2.drops.some(q => q === 'rare' || q === 'unique'), 'loot: rare or unique guaranteed ' + JSON.stringify(r2.drops));
ok(r2.rifts === 0, 'rift closes after the lord dies');
// 菁英伏擊
const a = await page.evaluate(() => { const G = Sango.G, L = G.L; L.ents.forEach(e => { if (e.kind === 'mon') e.dead = true; });
  Sango.Events.force(L, 'ambush'); return 1; });
await hold();
const a1 = await page.evaluate(() => { const L = Sango.G.L, el = L.ents.filter(e => !e.dead && e.kind === 'mon');
  return { n: el.length, champ: el.filter(e => e.champion).length, uniq: el.filter(e => e.unique).length, awake: el.every(e => e.awake), d: Math.min(...el.map(e => Sango.dist(e, Sango.G.me))) }; });
ok(a1.n >= 3 && (a1.champ >= 3 || a1.uniq === 1) && a1.awake && a1.d > 5, 'elite ambush ' + JSON.stringify(a1));
await wait(1200); if (shots) await page.screenshot({ path: path.join(shots, 'ambush.png') });
// 魔物群：一般 / 菁英 / 煉獄，全部打倒會掉一大包
for (const kind of ['mob', 'elite', 'inferno']) {
  const h = await page.evaluate((kind) => { const G = Sango.G, L = G.L; L.ents.forEach(e => { if (e.kind === 'mon') e.dead = true; }); L.horde = null; L.hordeN = 0; L.infernoN = 0; L.rifts = [];
    let ok = false; for (let i = 0; i < 10 && !ok; i++) ok = Sango.Events.force(L, kind); return { ok, n: L.horde && L.horde.ents.length }; }, kind);
  await hold();
  if (kind === 'inferno') { for (let w = 0; w < 6; w++) { await page.evaluate(() => { const r = Sango.G.L.rifts.find(r => r.horde); r.t = r.open + r.wave * 2.5 + 0.01; }); await wait(150); await hold(); } }
  await wait(700); await hold(); if (shots) await page.screenshot({ path: path.join(shots, 'horde-' + kind + '.png') });
  const r = await page.evaluate(async () => { const G = Sango.G, L = G.L, H = L.horde; const n = H.ents.length, champ = H.ents.filter(e => e.champion).length, inf = H.ents.filter(e => e.inferno).length, lords = H.ents.filter(e => e.inferno === 2).length;
    const i0 = L.items.length, lv0 = G.hero.lvl, xp0 = G.hero.xp; H.ents.forEach(e => { if (!e.dead) Sango.hit(G.me, e, { phys: 1e12 }, {}); });
    await new Promise(r => setTimeout(r, 400)); return { n, champ, inf, lords, cleared: !L.horde, loot: L.items.length - i0, lvlUp: G.hero.lvl > lv0 || G.hero.xp > xp0 }; });
  const enough = kind === 'mob' ? r.n >= 20 : kind === 'elite' ? r.champ >= 12 : r.inf >= 15 && r.lords === 1;
  ok(h.ok && enough && r.cleared && r.loot >= 5 && r.lvlUp, 'horde ' + kind + ' ' + JSON.stringify(r));
}
// 城裡不會發生
const t = await page.evaluate(async () => { const G = Sango.G; G.enter(G.town, G.town.start.x, G.town.start.y); G.L.evT = 0.01; await new Promise(r => setTimeout(r, 300)); return G.L.ents.filter(e => e.kind === 'mon').length; });
ok(t === 0, 'nothing happens in town');
ok(!errs.length, 'no page errors ' + errs.slice(0, 3));
await b.close();

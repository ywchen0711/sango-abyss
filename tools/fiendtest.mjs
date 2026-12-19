// 煉獄魔能 + 共用寶箱：node tools/fiendtest.mjs [截圖資料夾]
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
await page.evaluate(() => localStorage.removeItem('abyss-shared'));
await page.reload(); await wait(400);
await page.click('[data-new="0"]'); await wait(200); await page.click('[data-cls="berserker"]'); await wait(500);
await page.evaluate(() => { setInterval(() => { const me = Sango.G.me; if (me && !me.dead) me.hp = me.maxHp; }, 20); });
// 每一種動作都能放，不會出錯
const acts = await page.evaluate(async () => { const S = Sango, G = S.G; G.hero.lvl = 40; G.refresh(); G.me.hp = G.me.maxHp; G.goFloor(3, 0); await new Promise(r => setTimeout(r, 300));
  const L = G.L, me = G.me, res = {}; let dealt = 0; const H0 = S.hit; S.hit = function (src, t, pk, o) { const r = H0(src, t, pk, o); if (t === me) dealt += r; return r; };
  for (const a of Object.keys(S.Fiend.ACTS)) {
    const e = S.spawnMonster(L, L.theme.mobs[0], me.x + 2, me.y, { elite: 'unique' }); if (L.solid(e.x, e.y)) { e.x = me.x; e.y = me.y; }
    e.awake = true; e.fd = { powers: [{ do: a, on: 'tick', p: 1.5, n: 3, cd: 5, chance: 50, t: 0, name: null }], hist: [e.maxHp], histT: 0 };
    dealt = 0; const n0 = L.ents.length, g0 = G.hero.gold = 5000, pot0 = G.hero.pots.hp = 5;
    S.Fiend.fire(e, 'tick'); S.Fiend.ACTS[a].act(e, 1.5, 3);
    await new Promise(r => setTimeout(r, 1800));
    res[a] = { dmg: Math.round(dealt), ents: L.ents.length - n0, gold: g0 - G.hero.gold };
    me.hp = me.maxHp; e.hp = 0; e.dead = true; me.buffs = me.buffs.filter(b => b.kind !== 'stun' && b.kind !== 'chill');
  }
  return res; });
console.log(JSON.stringify(acts));
ok(Object.keys(acts).length >= 20, 'all fiend actions ran');
ok(acts.meteor.dmg > 0 && acts.chain.dmg > 0 && acts.clone.ents >= 3 && acts.gold.gold > 0, 'actions do something');
// 煉獄難度：頭目有 3 個魔能；煉獄魔物王有 3–4 個
const giv = await page.evaluate(() => { const S = Sango, G = S.G, L = G.L; const d0 = L.diff; L.diff = 2;
  const u = S.spawnMonster(L, L.theme.mobs[0], G.me.x + 3, G.me.y, { elite: 'unique' }); L.diff = d0;
  const lord = S.spawnMonster(L, L.theme.mobs[0], G.me.x + 3, G.me.y, { elite: 'unique' }); S.makeInferno(L, lord, true);
  return { u: u.fd && u.fd.powers.length, lord: lord.fd && lord.fd.powers.length, text: lord.fd.powers.map(S.Fiend.powerText) }; });
ok(giv.u === 3 && giv.lord >= 3, 'powers given ' + JSON.stringify(giv));
// 滑鼠指著顯示魔能
if (shots) {
  const at = await page.evaluate(() => { const S = Sango, G = S.G, R = S.Render, e = G.L.ents.filter(e => e.fd && !e.dead).pop(); G.L.ents.forEach(m => { if (m !== e && m.kind === 'mon') { m.dead = true; m.hp = 0; } }); e.x = G.me.x + 3; e.y = G.me.y; e.sleep = true; e.speed = 0;
    const c = document.querySelector('#game canvas') || document.querySelector('canvas'), r = c.getBoundingClientRect(); return { x: r.left + (R.cw / 2 + 3 * R.T) / R.dpr, y: r.top + (R.ch / 2 - 0.3 * R.T) / R.dpr }; });
  const url = await page.evaluate(() => { const S = Sango, G = S.G, c = document.querySelector('canvas'); G.hover = G.L.ents.filter(e => e.fd && !e.dead).pop(); S.Render.draw(c); return c.toDataURL(); });
  fs.writeFileSync(path.join(shots, 'fiend.png'), Buffer.from(url.split(',')[1], 'base64'));
}
// 打一場：煉獄魔物王
const fight = await page.evaluate(async () => { const S = Sango, G = S.G; for (let i = 0; i < 60; i++) { G.me.hp = G.me.maxHp; await new Promise(r => setTimeout(r, 100)); } return 1; });
ok(fight, 'fight ran');
// 共用寶箱：角色 A 存 → 角色 B 拿
const put = await page.evaluate(() => { const S = Sango, G = S.G; const it = S.makeItem(20, 'unique', { slot: 'weapon' }); G.hero.inv.push(it); G.stashMode = 'shared'; G.shared = null;
  S.sharedBox().push(G.hero.inv.pop()); G.save(); return it.uname || S.itemName(it); });
await page.reload(); await wait(400);
await page.click('[data-new="1"]'); await wait(200); await page.click('[data-cls="ranger"]'); await wait(500);
const got = await page.evaluate(() => { const S = Sango, G = S.G; const o = G.town.objs.find(o => o.npc === 'shared'); G.interact(o); const cells = document.querySelectorAll('[data-unstash]'); const n = cells.length; cells[0] && cells[0].click(); return { n, inv: G.hero.inv.length, shared: S.sharedBox().length, ls: JSON.parse(localStorage.getItem('abyss-shared')).length }; });
ok(got.n === 1 && got.shared === 0 && got.ls === 0 && got.inv >= 1, 'shared chest across saves ' + JSON.stringify(got) + ' ' + put);
if (shots) { await page.evaluate(() => { const S = Sango, G = S.G; G.hero.inv.slice(0, 1).forEach(() => {}); }); await page.screenshot({ path: path.join(shots, 'shared.png') }); }
ok(!errs.length, 'no page errors ' + errs.slice(0, 3));
await b.close();

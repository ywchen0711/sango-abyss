// 支線區域截圖：node tools/sideshot.mjs 資料夾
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
await page.reload(); await wait(400);
await page.click('[data-new="0"]'); await wait(200); await page.click('[data-cls="berserker"]'); await wait(500);
// 走到第一個支線洞口旁
const door = await page.evaluate(() => { const G = Sango.G; G.goFloor(1, 0); const L = G.L, d = L.objs.find(o => o.kind === 'sidedoor');
  G.me.x = d.x; G.me.y = d.y + 1.5; L.ents.forEach(e => { if (e.kind === 'mon') e.dead = true; });
  for (let i = 0; i < L.w * L.h; i++) if (Math.hypot(i % L.w - d.x, ((i / L.w) | 0) - d.y) < 14) L.seen[i] = 1; return d.to; });
await wait(500); if (shots) await page.screenshot({ path: path.join(shots, 'side-door.png') });
// 進去
const inside = await page.evaluate(() => { const G = Sango.G, d = G.L.objs.find(o => o.kind === 'sidedoor'); G.interact(d); const L = G.L;
  return { side: L.side, name: L.areaName, theme: L.theme.name, up: !!L.objs.find(o => o.kind === 'up' && o.side), msgs: (G.msgs || []).slice(-2).map(m => m.text || m) }; });
ok(inside.side === door && inside.up, 'enter side area ' + JSON.stringify(inside));
await wait(600); if (shots) await page.screenshot({ path: path.join(shots, 'side-in.png') });
// 傳到區域之主旁邊打死
const boss = await page.evaluate(async () => { const G = Sango.G, L = G.L, b = L.sideBossAt; G.me.x = b.x - 3 + 0.5; G.me.y = b.y + 0.5;
  await new Promise(r => setTimeout(r, 700)); const e = L.ents.find(e => e.sideBoss);
  if (!e) return { found: false };
  const info = { found: true, name: e.name, hp: e.maxHp, scale: e.scale };
  return info; });
await wait(300); if (shots) await page.screenshot({ path: path.join(shots, 'side-boss.png') });
ok(boss.found, 'side boss spawns ' + JSON.stringify(boss));
const after = await page.evaluate(() => { const G = Sango.G, L = G.L, e = L.ents.find(e => e.sideBoss);
  const n0 = L.ents.filter(x => x.kind === 'item' || x.item).length; Sango.hit(G.me, e, { phys: 1e9 }, {});
  const up = L.objs.find(o => o.kind === 'up'); const items = (L.items || L.ents.filter(x => x.item)).length;
  G.interact(up); return { clear: L.sideClear, back: G.L.outdoor, floor: G.L.floor, nearDoor: Math.hypot(G.me.x - G.L.objs.find(o => o.kind === 'sidedoor' && o.to === L.side).x, G.me.y - G.L.objs.find(o => o.kind === 'sidedoor' && o.to === L.side).y) < 3, wp: G.hero.wp[0] }; });
ok(after.clear && after.back && after.nearDoor && after.wp < 100, 'kill side boss, walk back out next to the door ' + JSON.stringify(after));
ok(!errs.length, 'no page errors ' + errs.slice(0, 3));
await b.close();

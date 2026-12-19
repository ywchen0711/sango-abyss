// 瀏覽器測試：選角、進地城、戰鬥、打開各面板、截圖。node tools/browsertest.mjs [截圖資料夾]
import { createRequire } from 'module';
const require = createRequire('C:/WulinBricks/package.json');
const puppeteer = require('puppeteer-core'); const fs = require('fs'), path = require('path');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '..');
const shots = process.argv[2];
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' });
const page = await b.newPage(); await page.setViewport({ width: 1400, height: 860 });
const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await page.setRequestInterception(true);
page.on('request', r => { const u = new URL(r.url()); if (u.host !== 'local.test') return r.abort(); const f = path.join(root, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname));
  const ext = path.extname(f); r.respond({ status: fs.existsSync(f) ? 200 : 404, contentType: { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' }[ext] || 'application/octet-stream', body: fs.existsSync(f) ? fs.readFileSync(f) : '' }); });
const wait = ms => new Promise(r => setTimeout(r, ms));
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const shot = async n => { if (shots) await page.screenshot({ path: path.join(shots, n + '.png') }); };
await page.goto('http://local.test/'); await wait(500);
// 區域、洞穴、傳送點：node tools/areatest.mjs [截圖資料夾]
await page.goto('http://local.test/'); await wait(400);
await page.evaluate(() => { for (let i = 0; i < 12; i++) localStorage.removeItem('abyss-slot-' + i); });
await page.reload(); await wait(400);
await page.click('[data-new="0"]'); await wait(200); await page.click('[data-cls="guardian"]'); await wait(500);
const r = await page.evaluate(() => {
  const S = Sango, G = S.G, out = {};
  G.goFloor(3, 0); out.zone = G.L.floor; out.outdoor = !!G.L.outdoor; const out1 = G.L;
  const cave = G.L.objs.find(o => o.kind === 'exit' && o.cave); out.caveTo = cave && cave.to;
  G.interact(cave); out.inDungeon = G.L.floor; out.hasUp = G.L.objs.some(o => o.kind === 'up');
  out.wpInDungeon = G.L.objs.some(o => o.kind === 'waypoint');
  const up = G.L.objs.find(o => o.kind === 'up'); G.interact(up);
  out.backSame = G.L === out1; out.nearCave = Math.hypot(G.me.x - cave.x, G.me.y - cave.y) < 3; out.backZone = G.L.floor;
  // 走到第 2 區：直接把英雄放到第 2 區的入口
  const g = G.L.gates[1]; G.me.x = g.x; G.me.y = g.y; G.update(0.05); out.zone2 = G.L.floor + ' ' + S.areaName(G.L.floor);
  G.goFloor(5, 0); out.lair = S.areaName(G.L.floor) + ' wp:' + G.L.objs.some(o => o.kind === 'waypoint');
  out.wps = (G.hero.wps[0] || []).join(',');
  return out;
});
console.log(JSON.stringify(r));
ok(r.caveTo === 4 && r.inDungeon === 4 && r.hasUp && r.backSame && r.nearCave && r.zone2.startsWith('2'), 'cave → dungeon → back up to the same outdoor map');
await page.evaluate(() => { Sango.G.goFloor(1, 0); });
await page.evaluate(() => { const G = Sango.G; G.interact(G.L.objs.find(o => o.kind === 'waypoint')); }); await wait(300);
ok(await page.$$eval('[data-wp]', l => l.length) >= 2, 'waypoint panel lists activated waypoints');
if (shots) await page.screenshot({ path: path.join(shots, 'area-wp.png') });
// 舊存檔：wp 數字 → 傳送點清單
const mig = await page.evaluate(() => { localStorage.setItem('abyss-slot-1', JSON.stringify(Object.assign(Sango.G.hero, { wps: undefined, wp: [12, 0, 0], _st: undefined }))); return true; });
await page.evaluate(() => Sango.G.goFloor(4, 0)); await wait(300);
if (shots) await page.screenshot({ path: path.join(shots, 'area-dungeon.png') });
ok(!errs.length, 'no page errors ' + errs.slice(0, 3));
await b.close();

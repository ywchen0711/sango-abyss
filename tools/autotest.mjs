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
// 自動練功測試：每個職業從 1 級開始，加速跑 N 秒，看能不能自己升級、撿寶、下樓、回城
const SECS = +(process.argv[3] || 240), CLS = (process.argv[4] || 'berserker,elementalist,ranger,necro,engineer').split(',');
await page.goto('http://local.test/'); await wait(500);
for (const cls of CLS) {
  await page.evaluate(() => { for (let i = 0; i < 12; i++) localStorage.removeItem('abyss-slot-' + i); });
  await page.reload(); await wait(400);
  await page.click('[data-new="0"]'); await wait(200);
  await page.click('[data-cls="' + cls + '"]'); await wait(400);
  await page.keyboard.press('a'); await wait(100);
  let towns = 0, wasTown = true;
  for (let s = 0; s < SECS; s += 10) {
    const r = await page.evaluate(() => { const S = Sango, G = S.G; let town = 0;
      window.ST = window.ST || {}; for (let i = 0; i < 300; i++) { S.Auto.tick(1 / 30); G.update(1 / 30); if (G.L.town) town = 1; ST[S.Auto.state] = (ST[S.Auto.state] || 0) + 1; }
      return { town, on: S.Auto.on, dead: !!G.dead }; });
    if (r.town && !wasTown) towns++; wasTown = r.town;
    if (r.dead) await wait(2200);
    if (!r.on) break;
  }
  const res = await page.evaluate(() => { const G = Sango.G, h = G.hero; return { area: G.L.town ? 'town' : Sango.areaName(G.L.floor), wps: (h.wps[0] || []).join(','), lvl: h.lvl, floor: G.L.floor || 'town', best: h.wp[0], gold: h.gold, inv: h.inv.length, kills: G.kills || 0, pts: h.skillPts,
    foe: (() => { const me = G.me, f = Sango.Auto.foe; if (!f) return null; const d = G.L.dist(me.x, me.y); return { n: f.name, d: +Sango.dist(me, f).toFixed(1), reach: d[Math.floor(f.y) * G.L.w + Math.floor(f.x)], hp: f.hp, mhp: f.maxHp, me: [me.x.toFixed(1), me.y.toFixed(1)], f: [f.x.toFixed(1), f.y.toFixed(1)], mp: Math.round(me.mp), pend: !!G.pending, path: me.path ? me.path.length : 0, tile: G.L.tiles[Math.floor(f.y) * G.L.w + Math.floor(f.x)], mt: G.L.tiles[Math.floor(me.y) * G.L.w + Math.floor(me.x)], nreach: Array.from(d).filter(v => v >= 0).length, los: G.L.los(me.x, me.y, f.x, f.y), ranged: !!G.st.ranged, range: G.st.range, busy: me.busy, pendT: G.pending && G.pending.target === f, hgts: [G.L.hgt[Math.floor(me.y) * G.L.w + Math.floor(me.x)], G.L.hgt[Math.floor(f.y) * G.L.w + Math.floor(f.x)]] }; })(),
    skills: Object.keys(h.skills).length, equipped: Object.values(h.equip).filter(Boolean).length, on: Sango.Auto.on, state: Sango.Auto.state, pots: h.pots.hp }; });
  console.log(cls, JSON.stringify(res), 'townTrips', towns, JSON.stringify(await page.evaluate(() => { const r = window.ST; window.ST = {}; return r; })));
  if (shots) await page.screenshot({ path: path.join(shots, 'auto-' + cls + '.png') });
}
ok(!errs.length, 'no page errors ' + errs.slice(0, 3));
await b.close();

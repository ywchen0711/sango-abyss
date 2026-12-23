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
// 巨獸會移動 + 每一招身體大招：放招、截圖、檢查主角不會卡在身體裡。node tools/titanmove.mjs [截圖資料夾] [只測某隻]
const only = process.argv[3];
const shot = async n => { if (shots) await page.screenshot({ path: path.join(shots, n + '.png') }); };
await page.goto('http://local.test/'); await wait(400);
await page.evaluate(() => { for (let i = 0; i < 12; i++) localStorage['removeItem']('abyss-slot-' + i); }); await page.reload(); await wait(400);
await page.click('[data-new="0"]'); await wait(200); await page.click('[data-cls="guardian"]'); await wait(500);
await page.evaluate(() => { const G = Sango.G; G.onHeroDeath = () => { G.me.dead = false; G.me.hp = G.me.maxHp; }; setInterval(() => { if (G.me) { G.me.hp = G.me.maxHp; G.me.dead = false; } }, 50); });
for (const [i, k] of ['turtle', 'bones', 'worm', 'kraken', 'dragon'].entries()) {
  if (only && only !== k) continue;
  await page.evaluate((act) => { const S = Sango, G = S.G; G.hero.lvl = 60; G.refresh(); G.goFloor(120 + act, 0, { at: 'start' }); const Ti = G.L.titan;
    G.me.x = Ti.cx + 6; G.me.y = Ti.cy + 9; G.me.path = null; }, i + 1);
  await wait(1500);
  // 走路：主角站遠一點，看身體有沒有靠過來
  const w = await page.evaluate(async () => { const G = Sango.G, Ti = G.L.titan; Ti.cd = 99; const x0 = Ti.bx, y0 = Ti.by; await new Promise(r => setTimeout(r, 2500)); return { moved: Math.hypot(Ti.bx - x0, Ti.by - y0).toFixed(2), awake: Ti.awake }; });
  ok(w.awake && (k === 'worm' || +w.moved > 0.3), k + ' 會走路 ' + JSON.stringify(w));
  await shot(k + '_walk');
  for (const act of await page.evaluate(() => Sango.G.L.titan.def.acts)) {
    const r = await page.evaluate(async (act) => { const S = Sango, G = S.G, L = G.L, Ti = L.titan, me = G.me;
      // 等上一招結束
      for (let n = 0; n < 60 && (Ti.mv || Ti.pull); n++) await new Promise(r => setTimeout(r, 100));
      const live = Ti.parts.filter(e => !e.dead); Ti.cd = 99;
      const x0 = Ti.bx, y0 = Ti.by;
      const res = S.Titan.BODY[act](L, Ti, live, me);
      let stuck = 0, maxMv = 0, mvKind = Ti.mv && Ti.mv.kind;
      for (let n = 0; n < 50; n++) { await new Promise(r => setTimeout(r, 100));
        if (L.tiles[Math.floor(me.y) * L.w + Math.floor(me.x)] === 6) stuck++;
        maxMv = Math.max(maxMv, Math.hypot(Ti.bx - x0, Ti.by - y0)); if (n === 14) window.__snap = 1; }
      return { res, mvKind, moved: maxMv.toFixed(1), stuck, hidden: Ti.hidden.length, inEnts: Ti.parts.filter(e => L.ents.indexOf(e) >= 0).length, cells: Ti.cells.length }; }, act);
    ok(r.res !== false && r.stuck === 0 && r.cells > 60, k + ' ' + act + ' ' + JSON.stringify(r));
  }
  // 截圖：每一招放出來後 1.2 秒
  if (shots) for (const act of await page.evaluate(() => Sango.G.L.titan.def.acts.slice(1))) {
    await page.evaluate(async (act) => { const S = Sango, G = S.G, L = G.L, Ti = L.titan; for (let n = 0; n < 60 && (Ti.mv || Ti.pull); n++) await new Promise(r => setTimeout(r, 100));
      L.seen.fill(1); let best = null;
      for (let r = 4; r < 14 && !best; r += 0.5) for (const sg of [1, -1]) { const x = Ti.bx + 2, y = Ti.by + sg * (Ti.def.body[1] + r);
        if (!best && !L.solid(x, y) && Math.pow((x - Ti.cx) / 19, 2) + Math.pow((y - Ti.cy) / 13, 2) < 1) best = { x, y }; }
      if (best) { G.me.x = best.x; G.me.y = best.y; } G.me.path = null; Ti.cd = 99;
      window.__r = S.Titan.BODY[act](L, Ti, Ti.parts.filter(e => !e.dead), G.me); }, act);
    await wait(act === 'flight' ? 1600 : act === 'dive' ? 2200 : 1000); await shot(k + '_' + act);
    if (act === 'dive' || act === 'flight' || act === 'shellCharge') { await wait(1100); await shot(k + '_' + act + '2'); }
  }
}
ok(!errs.length, '沒有錯誤 ' + errs.slice(0, 3).join(' | '));
await b.close();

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
// 自動練功撿符石的診斷：每隻怪死時 30% 多掉一顆符石，記錄每顆最後有沒有撿到、沒撿的原因
const SECS = +(process.argv[3] || 300), CLS = (process.argv[4] || 'berserker,elementalist,ranger').split(',');
await page.goto('http://local.test/'); await wait(500);
let tot = { drop: 0, got: 0 }, why = {};
for (const cls of CLS) {
  await page.evaluate(() => { for (let i = 0; i < 12; i++) Sango.storeDel('abyss-slot-' + i); });
  await page.reload(); await wait(400);
  await page.click('[data-new="0"]'); await wait(200);
  await page.click('[data-cls="' + cls + '"]'); await wait(400);
  await page.evaluate(() => { const h = Sango.G.hero; h.lvl = 20; h.skillPts = 40; h.statPts = 95; Sango.G.refresh(); });
  await page.keyboard.press('a'); await wait(100);
  await page.evaluate(() => { window.RP = { list: [], seenDead: new WeakSet() }; });
  for (let s = 0; s < SECS; s += 10) {
    const r = await page.evaluate(() => { const S = Sango, G = S.G, RP = window.RP;
      const note = (L) => { RP.list.forEach(R => { if (R.done || R.L !== L) return; if (!L.items.includes(R.g)) { R.done = 1; R.got = G.hero.inv.some(x => x === R.g.it) || 1; } }); };
      const classify = (L) => { const me = G.me; RP.list.forEach(R => { if (R.done || R.L !== L) return; R.done = 1; R.got = 0; const g = R.g;
          const i = Math.floor(g.y) * L.w + Math.floor(g.x), p = S.findPath(L, me.x, me.y, g.x, g.y, 8000), d = Math.hypot(g.x - me.x, g.y - me.y);
          R.why = (g.skip || g.skipT > G.time) ? 'skip(' + (p ? 'path' + p.length + '/d' + d.toFixed(0) : 'nopath') + ')' : !L.seen[i] ? 'unseen' : d >= 45 ? 'far' : !S.canPut(G.hero.inv, g.it, G.api.INV_MAX) ? 'invfull' : 'other(d' + d.toFixed(0) + ')'; }); };
      for (let k = 0; k < 300; k++) {
        const L = G.L;
        if (!L.town) L.ents.forEach(e => { if (e.kind === 'mon' && e.dead && !RP.seenDead.has(e)) { RP.seenDead.add(e); if (Math.random() < 0.3) { const n0 = L.items.length; S.dropItem(L, e.x, e.y, S.makeRune(S.rollRune(e.lvl))); const g = L.items[L.items.length - 1]; if (L.items.length > n0) RP.list.push({ g, L, t: G.time }); else RP.list.push({ g: null, L, done: 1, got: 0, why: 'notdropped' }); } } });
        S.Auto.tick(1 / 30); G.update(1 / 30);
        if (G.L !== L) classify(L); else note(L);
      }
      return { on: S.Auto.on, dead: !!G.dead }; });
    if (r.dead) await wait(2200);
  }
  const res = await page.evaluate(() => { const S = Sango, G = S.G, RP = window.RP; const L = G.L; RP.list.forEach(R => { if (!R.done && R.L === L) { R.why = 'pending-end'; } });
    const out = { drop: RP.list.length, got: RP.list.filter(R => R.got).length, why: {} }; RP.list.forEach(R => { if (!R.got && R.why) out.why[R.why.replace(/\d+/g, 'N')] = (out.why[R.why.replace(/\d+/g, 'N')] || 0) + 1; });
    out.samples = RP.list.filter(R => !R.got && R.why && R.why !== 'pending-end').slice(0, 8).map(R => R.why); out.lvl = G.hero.lvl; out.state = S.Auto.state; out.town = !!L.town; out.left = RP.list.filter(R => R.why === 'pending-end').map(R => [Math.round(Math.hypot(R.g.x - G.me.x, R.g.y - G.me.y)), !!L.seen[Math.floor(R.g.y) * L.w + Math.floor(R.g.x)], R.g.tries || 0, !!R.g.skip, Math.round(G.time - R.t)]); out.inv = G.hero.inv.length; return out; });
  console.log(cls, JSON.stringify(res));
  tot.drop += res.drop; tot.got += res.got; tot.lost = (tot.lost || 0) + Object.keys(res.why).filter(k => k !== 'pending-end').reduce((a, k) => a + res.why[k], 0);
}
console.log('total', JSON.stringify(tot));
ok(tot.lost <= Math.max(1, tot.drop * 0.02), '漏撿的符石 ' + tot.lost + ' / ' + tot.drop + '（不算最後還在地上、剛掉的）');
ok(!errs.length, 'no page errors ' + errs.slice(0, 3));
await b.close();

// 背包放大＋同物品堆疊：node tools/stacktest.mjs [截圖資料夾]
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
await page.evaluate(() => { for (let i = 0; i < 12; i++) localStorage.removeItem('abyss-slot-' + i); localStorage.removeItem('abyss-shared'); });
await page.reload(); await wait(400);
await page.click('[data-new="0"]'); await wait(200); await page.click('[data-cls="berserker"]'); await wait(500);
const cap = await page.evaluate(() => ({ inv: Sango.G.api.INV_MAX, st: Sango.G.api.STASH_MAX }));
ok(cap.inv === 200 && cap.st === 2000, 'capacity x5 ' + JSON.stringify(cap));
// 撿 3 顆同樣符石 + 2 顆別的 + 2 瓶同種稀有藥水
const pk = await page.evaluate(() => { const S = Sango, G = S.G, h = G.hero; h.inv = []; h.lvl = 70;
  [3, 3, 3, 5, 5].forEach(r => G.pickup({ it: S.makeRune(r) })); [0, 1].forEach(() => G.pickup({ it: S.makeElixir('skill') }));
  return h.inv.map(it => (it.rune != null ? 'r' + it.rune : it.elixir) + 'x' + (it.n || 1)); });
ok(pk.join() === 'r3x3,r5x2,skillx2', 'pickup stacks ' + pk.join());
// 背包滿了也能疊到已有的那一疊
const full = await page.evaluate(() => { const S = Sango, G = S.G, h = G.hero; while (h.inv.length < 200) h.inv.push(S.makeItem(10, 'magic', {})); G.pickup({ it: S.makeRune(3) }); G.pickup({ it: S.makeRune(9) }); return { len: h.inv.length, n: h.inv[0].n, has9: h.inv.some(x => x.rune === 9) }; });
ok(full.len === 200 && full.n === 4 && !full.has9, 'full bag still stacks ' + JSON.stringify(full));
// 鑲符石：只用掉一顆，剩下的還選著
const so = await page.evaluate(() => { const S = Sango, G = S.G, h = G.hero; h.inv = h.inv.slice(0, 3);
  const w = S.makeItem(60, 'normal', { slot: 'armor', plain: 1 }); w.sockets = 3; w.runes = []; h.inv.push(w); return h.inv.length - 1; });
await page.keyboard.press('i'); await wait(300);
const qty = await page.$$eval('.bag .qty', els => els.map(e => e.textContent));
ok(qty.join() === '×4,×2,×2', 'qty badges ' + qty.join());
if (shots) await page.screenshot({ path: path.join(shots, 'stack-bag.png') });
let cells = await page.$$('[data-inv]'); await cells[0].click(); await wait(80);
cells = await page.$$('[data-inv]'); await cells[so].click(); await wait(80);
cells = await page.$$('[data-inv]'); await cells[so].click(); await wait(80);
const sk = await page.evaluate(() => { const h = Sango.G.hero; return { n: h.inv[0].n, runes: h.inv[3].runes.length, sel: !!Sango.G.runeSel }; });
ok(sk.n === 2 && sk.runes === 2 && sk.sel, 'socket takes one from the stack ' + JSON.stringify(sk));
// 喝稀有藥水：只少一瓶
const dr = await page.evaluate(() => { const G = Sango.G, h = G.hero; G.runeSel = null; G.drinkElixir(2); G.drinkElixir(2); return h.inv[2].n || 1; });
ok(dr === 1, 'drink one elixir from stack ' + dr);
// 存倉庫：疊在一起
const stv = await page.evaluate(() => { const S = Sango, G = S.G, h = G.hero; h.stash = [Object.assign(S.makeRune(3), { n: 5 })];
  const r = S.putItem(h.stash, h.inv[0], 2000); if (r) h.inv.splice(0, 1); return { st: h.stash.length, n: h.stash[0].n, inv: h.inv.length }; });
ok(stv.st === 1 && stv.n === 7 && stv.inv === 3, 'stash merges stacks ' + JSON.stringify(stv));
// 舊存檔：分散的符石載入時併成一疊
await page.evaluate(() => { const S = Sango, G = S.G, h = G.hero; h.inv = [S.makeRune(7), S.makeRune(7), S.makeItem(5, 'rare', {}), S.makeRune(7)]; G.save(); });
await page.reload(); await wait(400);
await page.click('[data-load="0"]'); await wait(500);
const ld = await page.evaluate(() => { const h = Sango.G.hero; return h ? h.inv.map(it => (it.rune != null ? 'r' + it.rune + 'x' + (it.n || 1) : it.q)).join() : 'nohero'; });
ok(ld === 'r7x3,rare', 'old saves compact on load ' + ld);
ok(!errs.length, 'no page errors ' + errs.join(' | '));
await b.close();

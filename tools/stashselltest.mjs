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
// 倉庫 / 共用寶箱的快速賣出。node tools/stashselltest.mjs [截圖資料夾]
page.on('dialog', d => d.accept());
await page.goto('http://local.test/'); await wait(500);
await page.evaluate(() => { for (let i = 0; i < 12; i++) Sango.storeDel('abyss-slot-' + i); Sango.storeDel('abyss-shared'); });
await page.reload(); await wait(500);
await page.click('[data-new="0"]'); await wait(300);
await page.click('[data-cls="berserker"]'); await wait(600);
const fill = () => page.evaluate(() => { const S = Sango, G = S.G, h = G.hero, L = [];
  for (let i = 0; i < 6; i++) L.push(S.makeItem(30, 'normal', { slot: 'helm', plain: 1 }));
  for (let i = 0; i < 6; i++) { const it = S.makeItem(30, 'magic', { slot: i % 2 ? 'weapon' : 'ring1' }); it.lk = 0; it.aff.forEach(a => { a.god = 0; a.top = 0; }); L.push(it); }
  for (let i = 0; i < 4; i++) L.push(S.makeItem(30, 'rare', { slot: 'armor' }));
  L.push(S.makeRune(2)); L.push(S.makeSetItem(30, { set: 'ironwall', piece: 0 }));
  const sk = S.makeItem(30, 'normal', { slot: 'armor', plain: 1 }); sk.sockets = 3; sk.runes = []; L.push(sk);
  G.stashMode === 'shared' ? (S.sharedBox().length = 0, L.forEach(x => S.sharedBox().push(x))) : (h.stash = L);
  G.open('stash'); return L.length; });
const box = () => page.evaluate(() => { const S = Sango, G = S.G, B = G.stashMode === 'shared' ? S.sharedBox() : G.hero.stash;
  return { n: B.length, normal: B.filter(i => i.q === 'normal' && !i.sockets && i.rune == null).length, magic: B.filter(i => i.q === 'magic').length, rune: B.filter(i => i.rune != null).length, set: B.filter(i => i.q === 'set').length, sock: B.filter(i => i.sockets).length, gold: G.hero.gold }; });
const n0 = await fill(); await wait(200);
ok(!!(await page.$('[data-sellq="stash:normal"]')), '倉庫有快速賣出按鈕');
let b0 = await box();
await page.click('[data-sellq="stash:normal"]'); await wait(200);
let b1 = await box();
ok(b1.normal === 0 && b1.n === b0.n - b0.normal && b1.gold > b0.gold && b1.sock === 1, `賣掉白色：${b0.normal} 件，有孔的留著，金幣 ${b0.gold}→${b1.gold}`);
await page.click('[data-sellq="stash:sock"]'); await wait(200);
let b2 = await box(); ok(b2.sock === 0, '賣掉有孔的白裝');
// 篩選：只看武器 → 賣掉目前篩選
await page.select('select[data-vf="stash:cat"]', 'weapon'); await wait(200);
const btn = await page.$eval('[data-sellview="stash"]', e => e.textContent);
await shot('stash-sell');
await page.click('[data-sellview="stash"]'); await wait(200);
let b3 = await box();
const weapons = await page.evaluate(() => Sango.G.hero.stash.filter(i => i.slot === 'weapon').length);
ok(weapons === 0 && b3.rune === 1 && b3.set === 1 && b3.magic === 3, '依篩選賣掉全部武器：' + btn + '；符石、套裝、戒指還在');
await page.select('select[data-vf="stash:cat"]', 'all'); await wait(200);
// 共用寶箱
await page.evaluate(() => { Sango.G.stashMode = 'shared'; }); await fill(); await wait(200);
let s0 = await box(); await page.click('[data-sellq="stash:magic"]'); await wait(200); let s1 = await box();
const saved = await page.evaluate(() => JSON.parse(Sango.storeGet('abyss-shared') || '[]'));
ok(s1.magic === 0 && s1.n === s0.n - s0.magic && (saved.length === s1.n || (saved.items || []).length === s1.n || JSON.stringify(saved).length > 2), `共用寶箱賣掉藍色 ${s0.magic} 件，寶箱有存檔`);
// 背包也有「賣掉目前篩選」
await page.evaluate(() => { const S = Sango, G = S.G; G.hero.inv = [S.makeItem(20, 'normal', { slot: 'boots', plain: 1 }), S.makeItem(20, 'normal', { slot: 'boots', plain: 1 }), S.makeRune(1)]; G.open('inv'); }); await wait(200);
await page.select('select[data-vf="inv:cat"]', 'armor'); await wait(200);
await page.click('[data-sellview="inv"]'); await wait(200);
const inv = await page.evaluate(() => Sango.G.hero.inv.map(i => i.rune != null ? 'rune' : i.slot));
ok(inv.length === 1 && inv[0] === 'rune', '背包依篩選賣掉防具，符石留著');
// 倉庫很滿時，賣出按鈕還是一打開就看得到 (不用往下捲)
const vis = await page.evaluate(() => { const S = Sango, G = S.G; G.stashMode = 'own'; G.hero.stash = []; for (let i = 0; i < 300; i++) G.hero.stash.push(S.makeItem(20, 'magic')); G.open('stash');
  const P = document.getElementById('panel').getBoundingClientRect(), r = id => { const e = document.querySelector(id); if (!e) return null; const b = e.getBoundingClientRect(); return b.bottom <= P.bottom && b.top >= P.top; };
  return { stash: r('[data-sellq="stash:magic"]'), inv: (G.open('inv'), r('[data-sellq="magic"]')) }; });
await page.evaluate(() => Sango.G.open('stash')); await wait(200); await shot('stash-sell-full');
ok(vis.stash && vis.inv, '倉庫 300 件時，倉庫和背包的賣出按鈕一打開就看得到');
ok(!errs.length, '沒有錯誤 ' + errs.join(' | '));
await b.close();

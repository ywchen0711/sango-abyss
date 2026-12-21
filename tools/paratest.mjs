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
// 巔峰等級
await page.evaluate(() => { for (let i = 0; i < 12; i++) localStorage['removeItem']('abyss-slot-' + i); });
await page.reload(); await wait(400);
await page.click('[data-new="0"]'); await wait(200);
await page.click('[data-cls="guardian"]'); await wait(500);
const r = await page.evaluate(() => { const S = Sango, G = S.G, h = G.hero, P = S.Para, out = {};
  h.lvl = 98; h.xp = 0; S.gainXp(S.xpNeed(98) + P.need() * 3.5);
  out.lvl = h.lvl; out.p = Object.assign({}, h.para);
  S.gainXp(P.need() * 0.6); out.p2 = h.para.lvl;
  h.para.pts = 200;
  const st0 = S.heroStats(h);
  P.add(h, 'dmg', 10); P.add(h, 'trait', 50); P.add(h, 'avoid', 60);
  const st1 = S.heroStats(h);
  out.dmg = st1.dmgPct - st0.dmgPct; out.defMul = st1.def / st0.def; out.avoid = h.para.alloc.avoid; out.left = h.para.pts;
  // 自動分配
  const n = P.autoSpend(h, 'bal'); out.auto = n; out.left2 = h.para.pts; out.alloc = Object.assign({}, h.para.alloc);
  P.reset(h); out.reset = h.para.pts; out.spent = P.spent(h);
  // 刺客：閃避上限
  const a = S.newHero('assassin'); a.lvl = 99; a.attr[1] = 0; a.para = { lvl: 50, pts: 0, xp: 0, alloc: { trait: 50, avoid: 50 } };
  a.equip.ring1 = { slot: 'ring1', aff: [{ k: 'dodge', v: 80 }], q: 'magic' };
  out.dodge = S.heroStats(a).dodge;
  // 滅天機率
  S.Legend.MIE_P = 0.01; let m0 = 0, m1 = 0; const A = { p: 0.015 };
  h.para.alloc = {}; for (let i = 0; i < 20000; i++) if (S.Legend.power(10, A).mie) m0++;
  h.para.alloc = { mie: 50 }; for (let i = 0; i < 20000; i++) if (S.Legend.power(10, A).mie) m1++;
  S.Legend.MIE_P = 0.003; h.para.alloc = {}; h.para.pts = 5;
  out.mie = [m0, m1];
  G.refresh(); G.save();
  return out; });
console.log(JSON.stringify(r));
ok(r.lvl === 99 && r.p.lvl === 3 && r.p.pts === 3 && r.p2 === 4, '99 級後經驗轉成巔峰等級');
ok(Math.abs(r.dmg - 20) < 0.01 && r.defMul > 1.15 && r.avoid === 50, '巔峰點加到能力，每項上限 50 (' + r.defMul.toFixed(2) + ')');
ok(r.auto === r.left && r.left2 === 0, '自動分配全部用完');
ok(r.reset === 200 && r.spent === 0, '重置退回全部');
ok(Math.abs(r.dodge - 65) < 0.01, '刺客閃避上限 55 + 巔峰天性 10 = 65 (' + r.dodge + ')');
ok(r.mie[1] > r.mie[0] * 1.3, '巔峰提高滅天機率 ' + r.mie);
await page.keyboard.press('p'); await wait(200);
ok(await page.$$eval('[data-para="add"]', l => l.length) === 16, '巔峰面板 16 項');
await page.click('[data-para="add"][data-k="life"]'); await wait(100);
await page.keyboard.down('Shift'); await page.click('[data-para="add"][data-k="res"]'); await page.keyboard.up('Shift'); await wait(100);
const al = await page.evaluate(() => Sango.G.hero.para.alloc);
ok(al.life === 1 && al.res === 4, '點擊 +1、Shift +10（剩 4 點）' + JSON.stringify(al));
if (shots) await page.screenshot({ path: path.join(shots, 'para.png') });
// 存檔
await page.evaluate(() => Sango.G.save()); await page.reload(); await wait(400);
await page.click('[data-load="0"]'); await wait(500);
const sv = await page.evaluate(() => Sango.G.hero.para);
ok(sv.lvl === 4 && sv.alloc.life === 1, '存檔保留巔峰');
await page.keyboard.press('c'); await wait(200);
ok(/巔峰 4 級/.test(await page.$eval('#panel', e => e.innerText)), '角色面板顯示巔峰');
ok(!errs.length, '沒有錯誤 ' + errs.join(' | '));
await b.close();

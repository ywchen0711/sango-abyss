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
// 批次賣 / 自動練功回城賣：保留有特殊數值的藍、黃裝
await page.goto('http://local.test/'); await wait(400);
await page.evaluate(() => { for (let i = 0; i < 12; i++) localStorage.removeItem('abyss-slot-' + i); }); await page.reload(); await wait(400);
await page.click('[data-new="0"]'); await wait(200); await page.click('[data-cls="ranger"]'); await wait(400);
const fill = () => page.evaluate(() => { const S = Sango, G = S.G, h = G.hero;
  const mk = (q, lk, god) => { const it = S.makeItem(20, q, { area: null }); it.aff.forEach((a) => { delete a.god; }); delete it.godBase; if (lk) it.lk = lk; else delete it.lk; if (god) it.aff[0].god = 1; it.tag = q + ':' + (god ? 'god' : lk || 0); return it; };
  h.inv = [mk('magic'), mk('magic', 0.1), mk('magic', 0.3), mk('rare'), mk('rare', 0.6), mk('rare', 0, 1), mk('normal')]; });
const left = () => page.evaluate(() => Sango.G.hero.inv.map((it) => it.tag).sort().join(' '));
await page.evaluate(() => { const G = Sango.G; G.enter(G.town, 18, 14); });
const res = {};
for (const lvl of ['off', '0.08', '0.25', '0.8']) {
  await fill(); await page.evaluate((lvl) => { Sango.Auto.cfg().keep = lvl; }, lvl);
  await page.keyboard.press('i'); await wait(150);
  for (const q of ['magic', 'rare']) { const b2 = await page.$('[data-sellq="' + q + '"]'); if (b2) await b2.click(); await wait(80); }
  res['batch ' + lvl] = await left();
  await page.keyboard.press('Escape'); await wait(80);
  await fill(); await page.evaluate((lvl) => { const c = Sango.Auto.cfg(); c.keep = lvl; c.sell = 'rare'; Sango.Auto.townService(); }, lvl);
  res['auto ' + lvl] = await left();
}
const ui = await page.evaluate(() => { Sango.Auto.cfg().keep = '0.25'; return !!document.querySelector('[data-aset="keep"]'); });
console.log(JSON.stringify(res, null, 1));
const has = (s, t) => s.split(' ').includes(t);
for (const m of ['batch', 'auto']) {
  ok(!/magic|rare/.test(res[m + ' off']), m + '：不保留 → 藍黃全賣 「' + res[m + ' off'] + '」');
  ok(has(res[m + ' 0.08'], 'magic:0.1') && has(res[m + ' 0.08'], 'magic:0.3') && has(res[m + ' 0.08'], 'rare:0.6') && has(res[m + ' 0.08'], 'rare:god') && !has(res[m + ' 0.08'], 'magic:0') && !has(res[m + ' 0.08'], 'rare:0'), m + '：精品以上 「' + res[m + ' 0.08'] + '」');
  ok(!has(res[m + ' 0.25'], 'magic:0.1') && has(res[m + ' 0.25'], 'magic:0.3') && has(res[m + ' 0.25'], 'rare:god'), m + '：極品以上 「' + res[m + ' 0.25'] + '」');
  ok(res[m + ' 0.8'].split(' ').filter((t) => /magic|rare/.test(t)).join() === 'rare:god', m + '：只留逆天 「' + res[m + ' 0.8'] + '」');
}
ok(ui, '背包有「特殊數值不賣」的選單');
ok(!errs.length, '沒有錯誤 ' + errs.slice(0, 3).join(' | '));
await b.close();

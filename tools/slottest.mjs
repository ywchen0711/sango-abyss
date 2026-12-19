// 存檔欄測試：12 個存檔欄，建立、讀取。node tools/slottest.mjs [截圖資料夾]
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
await page.evaluate(() => { for (let i = 0; i < 12; i++) localStorage['removeItem']('abyss-slot-' + i); });
await page.reload(); await wait(400);
for (const [s, c] of [[0, 'berserker'], [5, 'qinshi'], [11, 'jianxian']]) {
  await page.click('[data-new="' + s + '"]'); await wait(200);
  await page.click('[data-cls="' + c + '"]'); await wait(500);
  await page.evaluate(() => Sango.G.save()); await page.reload(); await wait(400);
}
const n = await page.evaluate(() => [document.querySelectorAll('.slot').length, document.querySelectorAll('[data-load]').length, Object.keys(localStorage).filter(k => k.startsWith('abyss-slot-')).sort().join(',')]);
ok(n[0] === 12 && n[1] === 3, 'slots ' + JSON.stringify(n));
await page.click('[data-load="11"]'); await wait(400);
ok(await page.evaluate(() => Sango.G.slot === 11 && Sango.G.hero.cls === 'jianxian'), 'load slot 12');
await page.reload(); await wait(400);
await page.screenshot({ path: path.join(shots, 'slots.png') });
ok(!errs.length, 'no page errors ' + errs.slice(0, 3));
await b.close();

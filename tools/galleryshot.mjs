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
// 圖鑑每個分頁截圖：node tools/galleryshot.mjs 資料夾
for (const tab of ['doll', 'classes', 'monsters', 'gear', 'affixes', 'items', 'regions']) {
  await page.goto('http://local.test/gallery.html'); await wait(200); await page.click('[data-tab="' + tab + '"]'); await wait(tab === 'regions' ? 2500 : 900);
  await page.screenshot({ path: path.join(shots, 'gal-' + tab + '.png'), fullPage: tab !== 'affixes' });
  if (tab === 'affixes') { const hs = await page.evaluate(() => [...document.querySelectorAll('main h2')].map(h => h.textContent.split('　')[0])); console.log((hs.includes('中綴（材質）') && hs.includes('特殊底材') ? 'ok   ' : 'FAIL ') + 'affix sections ' + hs.join(',')); }
}
ok(!errs.length, 'no page errors ' + errs.slice(0, 3));
await b.close();

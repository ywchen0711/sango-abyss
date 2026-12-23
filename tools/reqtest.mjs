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
// 裝備需求等級不超過 99：高等物品、傳奇、符文之語、舊存檔
await page.goto('http://local.test/'); await wait(400);
await page.evaluate(() => { localStorage.setItem('abyss-slot-9', JSON.stringify({ hero: { inv: [{ id: 1, q: 'rare', req: 140, slot: 'helm' }] } })); });
const r = await page.evaluate(() => { const S = Sango; let mx = 0;
  for (let i = 0; i < 400; i++) { const lv = 100 + (i % 60) * 3; for (const q of ['normal', 'magic', 'rare', 'unique', 'set']) { const it = S.makeItem(lv, q, {}); mx = Math.max(mx, it.req || 0); } }
  for (let i = 0; i < S.RUNES.length; i++) mx = Math.max(mx, S.makeRune(i).req);
  const old = S.loadSlot(9); localStorage.removeItem('abyss-slot-9');
  return { mx, old: old.hero.inv[0].req }; });
ok(r.mx <= 99 && r.mx >= 90, '新物品需求等級最高 ' + r.mx);
ok(r.old === 99, '舊存檔的 140 級需求變成 ' + r.old);
ok(!errs.length, '沒有錯誤 ' + errs.slice(0, 3).join(' | '));
await b.close();

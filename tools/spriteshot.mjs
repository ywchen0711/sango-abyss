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
// 怪物點陣圖放大截圖：node tools/spriteshot.mjs 輸出.png 怪,怪,...
const out = process.argv[2], TYPES = (process.argv[3] || 'mantisRed').split(',');
await page.goto('http://local.test/'); await wait(600);
const data = await page.evaluate((types) => { const S = Sango, c = document.createElement('canvas'), Z = 8, W = 64 * Z;
  c.width = W * types.length; c.height = W * 2; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.fillStyle = '#3a4a3a'; g.fillRect(0, 0, c.width, c.height);
  types.forEach((t, i) => { const M = S.MONSTERS[t]; for (let f = 0; f < 2; f++) { const img = S.spriteImgFor ? null : null; const im = S.spriteImg(M.sprite, M.pal, f, false); if (im) g.drawImage(im, i * W, f * W, W, W); } });
  return c.toDataURL(); }, TYPES);
fs.writeFileSync(out, Buffer.from(data.split(',')[1], 'base64'));
console.log(errs.length ? 'errors ' + errs.join(' | ') : 'saved');
await b.close();

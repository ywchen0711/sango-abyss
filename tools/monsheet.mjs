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
// 所有怪物點陣圖一覽 (每種 sprite 一個，標上來源)：node tools/monsheet.mjs out.png
const out = process.argv[2];
await page.goto('http://local.test/'); await wait(600);
const data = await page.evaluate(() => { const S = Sango, seen = {}, list = [];
  Object.keys(S.MONSTERS).forEach((k) => { const M = S.MONSTERS[k]; if (!M.sprite || seen[M.sprite]) return; seen[M.sprite] = 1; list.push({ k, sp: M.sprite, pal: M.pal, n: M.name }); });
  const Z = 4, C = 12, cw = 130, ch = 150, c = document.createElement('canvas'); c.width = C * cw; c.height = Math.ceil(list.length / C) * ch;
  const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.fillStyle = '#4a5a48'; g.fillRect(0, 0, c.width, c.height);
  list.forEach((m, i) => { const x = (i % C) * cw, y = Math.floor(i / C) * ch, im = S.spriteImg(m.sp, m.pal, 0, false);
    const s = Math.min(120, im.width * Z); g.drawImage(im, x + 5, y + 2, s, s * im.height / im.width);
    g.fillStyle = '#fff'; g.font = '12px sans-serif'; g.fillText(m.sp + ' ' + (m.n || ''), x + 3, y + ch - 6); });
  return { url: c.toDataURL(), n: list.length, ids: list.map((m) => m.sp) }; });
fs.writeFileSync(out, Buffer.from(data.url.split(',')[1], 'base64'));
console.log(data.n, data.ids.join(' '));
await b.close();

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
// 傳送門截圖：node tools/portalshot.mjs 資料夾
const dir = process.argv[2];
await page.goto('http://local.test/'); await wait(400);
await page.evaluate(() => { for (let i = 0; i < 12; i++) localStorage.removeItem('abyss-slot-' + i); }); await page.reload(); await wait(400);
await page.click('[data-new="0"]'); await wait(200); await page.click('[data-cls="monk"]'); await wait(400);
await page.evaluate(() => { const S = Sango, G = S.G; G.goFloor(1); const L = G.L, me = G.me; L.objs.push({ kind: 'portal', town: 1, x: me.x + 1.5, y: me.y - 0.5 }); L.ents = L.ents.filter((e) => e === me); S.Render.zoom = 5; S.Render.resize && S.Render.resize(document.getElementById('view')); });
await wait(900); await page.screenshot({ path: path.join(dir, 'portal_a.png'), clip: { x: 500, y: 250, width: 400, height: 330 } });
await wait(350); await page.screenshot({ path: path.join(dir, 'portal_b.png'), clip: { x: 500, y: 250, width: 400, height: 330 } });
console.log(errs.length ? 'errors ' + errs.slice(0, 3).join(' | ') : 'no errors');
await b.close();

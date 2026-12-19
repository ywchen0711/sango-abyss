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
await page.goto('http://local.test/'); await wait(500);
await page.evaluate(() => { for (let i = 0; i < 12; i++) localStorage.removeItem('abyss-slot-' + i); });
await page.reload(); await wait(500);
await page.click('[data-new="0"]'); await wait(300);
await page.click('[data-cls="berserker"]'); await wait(600);
await page.evaluate(() => Sango.G.goFloor(1, 0)); await wait(300);
await page.evaluate(() => { const S = Sango, G = S.G; S.Render.zoom = 6; G.me.hp = 9999; G.me.maxHp = 9999;
  const m = S.spawnMonster(G.L, S.THEMES[0].mobs[0], G.me.x + 1.1, G.me.y, {}); m.awake = true; m.hp = m.maxHp = 99999; G.tgt = m; });
for (let i = 0; i < 6; i++) { await page.evaluate(() => { const G = Sango.G; G.me.busy = 0; Sango.attack(G.tgt); }); await wait(40 + i * 25); await page.screenshot({ path: path.join(shots, 'atk' + i + '.png'), clip: { x: 500, y: 280, width: 400, height: 260 } }); }
await b.close();

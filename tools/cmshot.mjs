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
// 職業絕學截圖：node tools/cmshot.mjs 資料夾 [職業,...]
const dir = process.argv[2], LIST = (process.argv[3] || 'jianxian,necro,ranger,monk').split(',');
await page.goto('http://local.test/'); await wait(400);
for (const cls of LIST) {
  await page.evaluate(() => { for (let i = 0; i < 12; i++) localStorage.removeItem('abyss-slot-' + i); }); await page.reload(); await wait(400);
  await page.click('[data-new="0"]'); await wait(200); await page.click('[data-cls="' + cls + '"]'); await wait(400);
  await page.evaluate(() => { const S = Sango, G = S.G, h = G.hero; while (h.lvl < 30) S.gainXp(S.xpNeed(h.lvl) - h.xp + 1); G.onHeroDeath = () => { G.me.dead = false; G.me.hp = G.me.maxHp; }; G.refresh(); G.goFloor(4); S.Auto.toggle(true);
    setInterval(() => { if (G.me.hp < G.me.maxHp * 0.3) G.me.hp = G.me.maxHp * 0.7; }, 200); });
  // 加速一下再實時跑，等有怪在畫面上
  await page.evaluate(() => { const S = Sango, G = S.G; for (let i = 0; i < 900; i++) { S.Auto.tick(1 / 30); G.update(1 / 30); } });
  for (let k = 0; k < 12; k++) { await wait(1000); const n = await page.evaluate(() => Sango.G.L.ents.filter((e) => e.kind === 'mon' && !e.dead && Math.hypot(e.x - Sango.G.me.x, e.y - Sango.G.me.y) < 5).length); if (n >= 2) break; }
  await page.screenshot({ path: path.join(dir, 'cm_' + cls + '.png') });
}
console.log(errs.length ? 'errors ' + errs.slice(0, 3).join(' | ') : 'no errors');
await b.close();

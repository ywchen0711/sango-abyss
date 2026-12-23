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
// 天下行世界奇景：站到每個地標旁邊截圖。node tools/wondershot.mjs 資料夾 [起] [迄]
await page.goto('http://local.test/'); await wait(400);
await page.evaluate(() => { for (let i = 0; i < 12; i++) localStorage.removeItem('abyss-slot-' + i); }); await page.reload(); await wait(400);
await page.click('[data-new="0"]'); await wait(200); await page.click('[data-cls="ranger"]'); await wait(500);
await page.evaluate(() => { setInterval(() => { const me = Sango.G.me; if (me) { me.hp = me.maxHp; me.dead = false; } }, 30); });
const a = +(process.argv[3] || 12), z = +(process.argv[4] || 18);
for (let ri = a; ri < z; ri++) {
  const marks = await page.evaluate((ri) => { const S = Sango, G = S.G; S.Relief.go(ri, 0, 'wp'); const L = G.L; L.spawns = []; L.ents = L.ents.filter((e) => e.kind !== 'mon');
    for (let i = 0; i < L.seen.length; i++) L.seen[i] = 1;
    return L.objs.filter((o) => o.kind === 'mark').map((o) => ({ x: o.x, y: o.y, n: o.name })); }, ri);
  for (let k = 0; k < marks.length; k++) {
    await page.evaluate((m) => { const G = Sango.G; G.me.x = m.x; G.me.y = m.y + 3; G.me.path = null; }, marks[k]);
    await wait(500); await page.screenshot({ path: path.join(shots, 'w' + ri + '_' + k + '.png') });
  }
  console.log(ri, marks.map((m) => m.n).join(','));
}
ok(!errs.length, 'no errors ' + errs.slice(0, 3).join(' | '));
await b.close();

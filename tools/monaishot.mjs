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
// 怪物行為截圖：node tools/monaishot.mjs 資料夾 [怪,怪,...]
const dir = process.argv[2], TYPES = (process.argv[3] || 'bear,fireTiger,iceWitch,xbowman,scorpion,warElephant').split(',');
await page.goto('http://local.test/'); await wait(400);
await page.evaluate(() => { for (let i = 0; i < 12; i++) localStorage.removeItem('abyss-slot-' + i); }); await page.reload(); await wait(400);
await page.click('[data-new="0"]'); await wait(200); await page.click('[data-cls="guardian"]'); await wait(400);
await page.evaluate((types) => { const S = Sango, G = S.G, h = G.hero; while (h.lvl < 20) S.gainXp(S.xpNeed(h.lvl) - h.xp + 1); G.refresh(); G.onHeroDeath = () => { G.me.dead = false; G.me.hp = G.me.maxHp; };
  G.goFloor(4); const L = G.L, me = G.me; L.ents = L.ents.filter((e) => e === me);
  let cx, cy; for (let k = 0; k < 3000; k++) { const x = 6 + Math.random() * (L.w - 12), y = 6 + Math.random() * (L.h - 12); let ok = true; for (let dx = -5; dx <= 5 && ok; dx++) for (let dy = -4; dy <= 4; dy++) if (L.solid(x + dx, y + dy)) { ok = false; break; } if (ok) { cx = x; cy = y; break; } }
  me.x = cx; me.y = cy; for (let i = 0; i < 4; i++) G.update(0.01);
  types.forEach((t, i) => { const a = i / types.length * 6.28; const e = S.spawnMonster(L, t, cx + Math.cos(a) * 3.5, cy + Math.sin(a) * 2.5, {}); e.awake = true; });
  setInterval(() => { me.hp = me.maxHp; me.busy = 0.5; }, 100); }, TYPES);
for (const t of [1200, 2200, 3400]) { await wait(t === 1200 ? 1200 : 1000); await page.screenshot({ path: path.join(dir, 'mon_' + t + '.png') }); }
console.log(errs.length ? 'errors ' + errs.slice(0, 3).join(' | ') : 'no errors');
await b.close();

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
// 召喚物走在主角前面探路
await page.goto('http://local.test/'); await wait(400);
await page.evaluate(() => { for (let i = 0; i < 12; i++) localStorage.removeItem('abyss-slot-' + i); }); await page.reload(); await wait(400);
await page.click('[data-new="0"]'); await wait(200); await page.click('[data-cls="necro"]'); await wait(400);
const r = await page.evaluate(() => { const S = Sango, G = S.G, out = { runs: [] };
  G.onHeroDeath = () => { G.me.dead = false; G.me.hp = G.me.maxHp; };
  for (const f of [4, 1, 2]) {
    G.goFloor(f); const L = G.L, me = G.me; L.ents = L.ents.filter((e) => e === me); L.spawns = [];
    // 找一條 25 格以上的路
    let path = null;
    for (let k = 0; k < 400 && !path; k++) { const x = 3 + Math.random() * (L.w - 6), y = 3 + Math.random() * (L.h - 6); if (L.solid(x, y)) continue;
      const p = S.findPath(L, me.x, me.y, x, y, 8000); if (p && p.length > 25 && p.length < 60) path = p; }
    if (!path) continue;
    const ms = [S.summon({ id: 't.a', minion: 'skeleton', dur: 99 }, 1, me.x, me.y + 0.5), S.summon({ id: 't.b', minion: 'wolf', dur: 99 }, 1, me.x + 0.4, me.y + 0.5), S.summon({ id: 't.c', minion: 'skelMage', dur: 99 }, 1, me.x - 0.4, me.y + 0.5)].filter(Boolean);
    ms.forEach((m) => { m.life = 99; m.dur = 99; });
    const goal = path[path.length - 1]; me.path = path;
    let ahead = 0, n = 0, maxD = 0, frames = 0, px = me.x, py = me.y;
    while (me.path && frames < 2400) { G.update(1 / 60); frames++;
      const vx = me.x - px, vy = me.y - py, vl = Math.hypot(vx, vy); px = me.x; py = me.y;
      if (frames > 90 && vl > 0.001) ms.forEach((m) => { if (m.dead) return; n++; if ((m.x - me.x) * vx + (m.y - me.y) * vy > 0) ahead++; maxD = Math.max(maxD, Math.hypot(m.x - me.x, m.y - me.y)); });
    }
    // 停下來之後：散開在前方
    for (let i = 0; i < 120; i++) G.update(1 / 60);
    const ds = ms.filter((m) => !m.dead).map((m) => +Math.hypot(m.x - me.x, m.y - me.y).toFixed(1)), sep = Math.min(...ms.map((a, i) => ms.filter((b, j) => j > i).map((b) => Math.hypot(a.x - b.x, a.y - b.y))).flat());
    out.runs.push({ f, len: path.length, frames, aheadPct: Math.round(ahead / Math.max(1, n) * 100), maxD: +maxD.toFixed(1), stopD: ds, sep: +sep.toFixed(2), kinds: ms.map((m) => m.ai), alive: ms.filter((m) => !m.dead).length });
    ms.forEach((m) => { m.dead = true; }); G.update(1 / 60);
  }
  return out; });
for (const x of r.runs) {
  console.log(JSON.stringify(x));
  ok(x.aheadPct >= 75, '樓層 ' + x.f + ' 走路時召喚物在前面的比例 ' + x.aheadPct + '%');
  ok(x.maxD < 7, '不會跑太遠也不會落後 (最遠 ' + x.maxD + ' 格)');
  ok(x.stopD.every((d) => d < 4.5) && x.sep > 0.5, '停下來在身邊散開 ' + x.stopD + ' 最近彼此 ' + x.sep);
}
ok(r.runs.length >= 2, '測了 ' + r.runs.length + ' 張地圖');
ok(!errs.length, '沒有錯誤 ' + errs.slice(0, 3).join(' | '));
await b.close();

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
// 召喚物 vs 怪物隔著牆：不能兩邊都貼在牆上不動
await page.goto('http://local.test/'); await wait(400);
await page.evaluate(() => { for (let i = 0; i < 12; i++) localStorage.removeItem('abyss-slot-' + i); }); await page.reload(); await wait(400);
await page.click('[data-new="0"]'); await wait(200); await page.click('[data-cls="necro"]'); await wait(400);
const floors = (process.argv[3] || '1,2,3,4').split(',').map(Number);
let stuck = 0, total = 0;
for (const f of floors) {
  const sites = await page.evaluate(async (f) => {
    const S = Sango, G = S.G; G.goFloor(f, 0); await new Promise((r) => setTimeout(r, 300));
    const L = G.L, me = G.me; G.onHeroDeath = () => {};
    const out = [];
    for (let y = 3; y < L.h - 3 && out.length < 4; y += 3) for (let x = 3; x < L.w - 3 && out.length < 4; x += 2) {
      // 一道直牆 (上下各 2 格) 兩邊是空地
      if (![-2, -1, 0, 1, 2].every((k) => L.solid(x + 0.5, y + k + 0.5))) continue;
      if (L.solid(x - 0.5, y + 0.5) || L.solid(x + 1.5, y + 0.5) || L.solid(x - 1.5, y + 0.5) || L.solid(x + 2.5, y + 0.5)) continue;
      if (out.some((o) => Math.abs(o.x - x) + Math.abs(o.y - y) < 20)) continue;
      out.push({ x, y });
    }
    return out;
  }, f);
  for (const s of sites) {
    const r = await page.evaluate(async (s) => {
      const S = Sango, G = S.G, L = G.L, me = G.me;
      L.ents = L.ents.filter((e) => e === me || (e.kind !== 'mon' && e.kind !== 'minion'));
      me.x = s.x - 3.5; me.y = s.y + 0.5; me.path = null;
      const m = S.summon({ id: 't.a', minion: 'skeleton', dur: 99 }, 1, s.x - 0.5, s.y + 0.5);
      const proto = Object.keys(S.MONSTERS).find((k) => S.MONSTERS[k].ai === 'melee' || !S.MONSTERS[k].ai);
      const mon = S.spawnMonster ? S.spawnMonster(L, proto, s.x + 1.5, s.y + 0.5) : null;
      if (!mon || !m) return { skip: 1, why: !mon ? 'nomon' : 'nominion' };
      mon.awake = true; mon.hp = mon.maxHp = 1e6; m.hp = m.maxHp = 1e6;
      const p0 = { m: [m.x, m.y], o: [mon.x, mon.y] };
      const hist = [];
      for (let t = 0; t < 16; t++) { await new Promise((r) => setTimeout(r, 500)); me.hp = me.maxHp; hist.push([m.x, m.y, mon.x, mon.y, mon.hp, m.hp]); }
      const last = hist.slice(-8), mv = (i) => Math.max(...last.map((h) => Math.hypot(h[i] - last[0][i], h[i + 1] - last[0][i + 1])));
      const fought = hist[hist.length - 1][4] < 1e6 || hist[hist.length - 1][5] < 1e6;
      const nearWall = Math.abs(m.x - (s.x + 0.5)) < 1.3 && Math.abs(mon.x - (s.x + 0.5)) < 1.3 && Math.abs(m.y - mon.y) < 2;
      return { stuck: !fought && nearWall && mv(0) < 0.3 && mv(2) < 0.3, fought, mMove: mv(0).toFixed(2), oMove: mv(2).toFixed(2), d: Math.hypot(m.x - mon.x, m.y - mon.y).toFixed(1) };
    }, s);
    if (r.skip) { console.log('skip', JSON.stringify(r)); continue; }
    total++; if (r.stuck) stuck++;
    console.log(f, JSON.stringify(s), JSON.stringify(r));
  }
}
ok(total > 0, '找到 ' + total + ' 個隔牆的位置');
ok(stuck === 0, '召喚物和怪物沒有隔著牆卡住不動（卡住 ' + stuck + ' / ' + total + '）');
ok(!errs.length, '沒有錯誤 ' + errs.slice(0, 3).join(' | '));
await b.close();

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
// 怪物行為模式測試：每一種模式找一種怪，放兩隻在主角旁邊跑 12 秒，看有沒有做出自己的動作
await page.goto('http://local.test/'); await wait(400);
await page.evaluate(() => { for (let i = 0; i < 12; i++) localStorage.removeItem('abyss-slot-' + i); }); await page.reload(); await wait(400);
await page.click('[data-new="0"]'); await wait(200); await page.click('[data-cls="guardian"]'); await wait(400);
const res = await page.evaluate(() => { const S = Sango, G = S.G, MA = S.MonAI, out = {};
  G.onHeroDeath = () => { G.me.dead = false; G.me.hp = G.me.maxHp; };
  G.goFloor(4);
  const types = Object.keys(S.MONSTERS), byPat = {};
  types.forEach((k) => { const p = MA.PAT[MA.baseOf(k)]; if (p && !byPat[p]) byPat[p] = k; });
  const unassigned = types.filter((k) => !MA.PAT[MA.baseOf(k)] && k !== 'boss');
  const L = G.L, me = G.me;
  for (const [pat, type] of Object.entries(byPat)) {
    L.ents = L.ents.filter((e) => e === me); L.areas = []; L.projs = []; L._under = [];
    // 找一塊空地
    let cx = me.x, cy = me.y;
    for (let k = 0; k < 2000; k++) { const x = 5 + Math.random() * (L.w - 10), y = 5 + Math.random() * (L.h - 10); let ok = true; for (let dx = -4; dx <= 4 && ok; dx++) for (let dy = -4; dy <= 4; dy++) if (L.solid(x + dx, y + dy)) { ok = false; break; } if (ok) { cx = x; cy = y; break; } }
    me.x = cx; me.y = cy; me.path = null;
    const ms = [0, 1].map((i) => { const e = S.spawnMonster(L, type, cx + 3.5 + i, cy + 0.5 * i, {}); e.awake = true; e.hp = Math.round(e.maxHp * 0.5); return e; });
    const seen = {}; const t0 = S.text; S.text = function (e, txt) { if (ms.includes(e)) seen['t:' + txt] = 1; return t0.apply(this, arguments); };
    let hpLost = 0;
    for (let i = 0; i < 360; i++) {
      const h0 = me.hp; G.update(1 / 30); hpLost += Math.max(0, h0 - me.hp); me.hp = me.maxHp; me.busy = 1;   // 主角不出手
      ms.forEach((e) => { if (e.windT > 0) seen.wind = 1; if (e.dash) seen.dash = 1; if (e.hop) seen.hop = 1; if (e.retreat > 0) seen.retreat = 1; if (e.sneak) seen.sneak = 1; if (e.mAlpha != null && e.mAlpha < 0.5) seen.fade = 1; if ((L._under || []).includes(e)) seen.under = 1; if (e._did) seen['did:' + e._did] = 1; });
      if (L.areas.some((a) => a.warn && a.side === 1)) seen.tele = 1;
    }
    if (pat === 'duelist') for (let i = 0; i < 20; i++) S.hit(me, ms[1], { phys: 1 }, { melee: 1 });
    S.text = t0;
    // 分裂/自爆：直接打死一隻看看
    if (pat === 'slime') { ms[0].hp = 1; S.hit(me, ms[0], { phys: 99999 }, {}); G.update(1 / 30); seen.split = L.ents.filter((e) => e.mini && !e.dead).length; }
    out[pat] = { type, seen: Object.keys(seen).join(','), dmg: Math.round(hpLost) };
  }
  return { out, unassigned };
});
for (const [p, r] of Object.entries(res.out)) ok(r.seen.length > 0 && r.dmg > 0, p.padEnd(9) + ' ' + r.type.padEnd(14) + ' 動作：' + r.seen + '　造成傷害 ' + r.dmg);
ok(!res.unassigned.length, '每種怪都有模式 ' + res.unassigned.join(','));
ok(!errs.length, '沒有錯誤 ' + errs.slice(0, 3).join(' | '));
await b.close();

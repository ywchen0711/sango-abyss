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
// 地形規則測試：峭壁上下射擊 (直射/拋射/穿牆)、穿牆、地波、居高臨下
await page.goto('http://local.test/'); await wait(400);
await page.evaluate(() => { for (let i = 0; i < 12; i++) localStorage.removeItem('abyss-slot-' + i); }); await page.reload(); await wait(400);
await page.click('[data-new="0"]'); await wait(200); await page.click('[data-cls="ranger"]'); await wait(400);
const r = await page.evaluate(() => { const S = Sango, G = S.G, TR = S.Terrain, out = {};
  G.onHeroDeath = () => { G.me.dead = false; G.me.hp = G.me.maxHp; };
  let L = null, lo = null, hi = null;
  for (const f of [1, 2, 3, 6, 7, 8, 11, 12, 13]) { if (!S.AREAS[f]) continue; G.goFloor(f); L = G.L; if (!L.hgt) continue;
    // 低處一格，往右 (或往下) 隔一格峭壁後是高 1 層的地
    for (let y = 3; y < L.h - 3 && !hi; y++) for (let x = 3; x < L.w - 6 && !hi; x++) {
      const i = y * L.w + x; if (L.solid(x, y) || L.hgt[i] !== 0) continue;
      for (let k = 2; k <= 3; k++) { const j = y * L.w + x + k; if (!L.solid(x + k, y) && L.hgt[j] >= 1 && L.tiles[y * L.w + x + 1] === 2 && !L.opaque(x + 1.5, y + 0.5)) { lo = { x: x + 0.5, y: y + 0.5 }; hi = { x: x + k + 0.5, y: y + 0.5 }; break; } }
    }
    if (hi) { out.area = S.areaName(f); break; }
  }
  if (!hi) return { err: 'no cliff found' };
  const me = G.me;
  function fire(from, to, terr) {
    L.ents = L.ents.filter((e) => e === me); L.projs = [];
    me.x = from.x; me.y = from.y;
    const t = S.spawnMonster(L, 'bandit', to.x, to.y, {}); t.hp = t.maxHp = 1e6; t.awake = false; t.pat = null;
    S.shoot(me, to.x, to.y, { speed: 10, terr, packetFn: () => ({ phys: 10 }), o: { ranged: 1 } });
    for (let i = 0; i < 60; i++) { G.update(1 / 60); t.x = to.x; t.y = to.y; }
    return t.hp < 1e6;
  }
  out.h = [TR.h(L, lo.x, lo.y), TR.h(L, hi.x, hi.y)];
  out.lineUp = fire(lo, hi, 'line'); out.lineDown = fire(hi, lo, 'line');
  out.arcUp = fire(lo, hi, 'arc'); out.ghostUp = fire(lo, hi, 'ghost');
  // 穿牆：找一道牆兩邊的空地
  let w = null;
  for (let y = 3; y < L.h - 3 && !w; y++) for (let x = 3; x < L.w - 5 && !w; x++) if (!L.solid(x, y) && L.tiles[y * L.w + x + 1] === 1 && !L.solid(x + 2, y) && L.hgt[y * L.w + x] === L.hgt[y * L.w + x + 2]) w = [{ x: x + 0.5, y: y + 0.5 }, { x: x + 2.5, y: y + 0.5 }];
  if (w) { out.lineWall = fire(w[0], w[1], 'line'); out.arcWall = fire(w[0], w[1], 'arc'); out.ghostWall = fire(w[0], w[1], 'ghost'); }
  // 居高臨下
  L.ents = L.ents.filter((e) => e === me);
  const t1 = S.spawnMonster(L, 'bandit', lo.x, lo.y, {}); t1.pat = null; t1.hp = t1.maxHp = 1e6; me.x = hi.x; me.y = hi.y;
  const d1 = S.hit(me, t1, { phys: 1000 }, { proc: 0 }); me.x = lo.x + 0.3; me.y = lo.y; const d2 = S.hit(me, t1, { phys: 1000 }, {});
  out.highBonus = +(d1 / d2).toFixed(2);
  // 地波：高台上的怪不會被低處的震波打到
  out.skills = Object.values(S.SKILLS).reduce((m, s) => { const k = TR.ofSkill(s); if (k) m[k] = (m[k] || 0) + 1; return m; }, {});
  out.tip = S.skillDesc(Object.keys(S.SKILLS).find((k) => S.SKILLS[k].type === 'bolt'), 1).slice(-1)[0];
  return out; });
console.log(JSON.stringify(r));
ok(!r.err, '找到峭壁 ' + (r.area || r.err) + ' 高度 ' + r.h);
ok(r.lineUp === false && r.lineDown === true, '直射：由低往高被峭壁擋 (' + r.lineUp + ')、由高往低打得到 (' + r.lineDown + ')');
ok(r.arcUp === true && r.ghostUp === true, '拋射、穿牆都打得上高台');
ok(r.lineWall === false && r.arcWall === false && r.ghostWall === true, '牆：直射、拋射被擋，穿牆穿過去 ' + [r.lineWall, r.arcWall, r.ghostWall]);
ok(r.highBonus > 1.15, '居高臨下 vs 平地 傷害比 ' + r.highBonus);
ok(Object.keys(r.skills || {}).length === 5 && /地形/.test(r.tip || ''), '每類技能都有地形規則 ' + JSON.stringify(r.skills) + ' 提示：' + (r.tip || '').replace(/<[^>]+>/g, ''));
ok(!errs.length, '沒有錯誤 ' + errs.slice(0, 3).join(' | '));
await b.close();

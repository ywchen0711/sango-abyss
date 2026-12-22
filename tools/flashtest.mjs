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
// 閃現飛越牆壁 / 高低差；不會落在封閉的空洞；刺客走路閃現抄近路
await page.goto('http://local.test/'); await wait(400);
async function hero(cls) {
  await page.evaluate(() => { for (let i = 0; i < 12; i++) localStorage.removeItem('abyss-slot-' + i); }); await page.reload(); await wait(400);
  await page.click('[data-new="0"]'); await wait(200); await page.click('[data-cls="' + cls + '"]'); await wait(400);
}
const bl = await page.evaluate(() => { const S = Sango; const id = Object.keys(S.SKILLS).find((k) => S.SKILLS[k].blink && S.SKILLS[k].type === 'dash'); return { id, cls: S.SKILLS[id].cls }; });
await hero(bl.cls);
const r = await page.evaluate((id) => { const S = Sango, G = S.G, out = {};
  G.onHeroDeath = () => { G.me.dead = false; G.me.hp = G.me.maxHp; };
  const h = G.hero; h.skills[id] = 5; G.refresh();
  function cast(from, to) { const me = G.me; me.x = from.x; me.y = from.y; me.mp = me.maxMp; me.busy = 0; me.path = null; Object.keys(me.cds || {}).forEach((k) => me.cds[k] = 0);
    const okc = S.cast(id, to.x, to.y, null); return { ok: okc !== false, x: +me.x.toFixed(2), y: +me.y.toFixed(2), d: +Math.hypot(me.x - to.x, me.y - to.y).toFixed(2), h: S.Terrain ? S.Terrain.h(G.L, me.x, me.y) : 0, walk: !!S.findPath(G.L, me.x, me.y, from.x, from.y, 6000) }; }
  // 1. 峭壁：低處 → 高台
  let L, lo, hi;
  for (const f of [1, 2, 3, 6, 7, 8, 11, 12, 13]) { if (!S.AREAS[f]) continue; G.goFloor(f); L = G.L; if (!L.hgt) continue;
    for (let y = 3; y < L.h - 3 && !hi; y++) for (let x = 3; x < L.w - 6 && !hi; x++) { const i = y * L.w + x; if (L.solid(x, y) || L.hgt[i] !== 0) continue;
      for (let k = 2; k <= 3; k++) if (!L.solid(x + k, y) && L.hgt[y * L.w + x + k] >= 1 && L.tiles[y * L.w + x + 1] === 2 && S.findPath(L, x + k + 0.5, y + 0.5, x + 0.5, y + 0.5, 6000)) { lo = { x: x + 0.5, y: y + 0.5 }; hi = { x: x + k + 0.5, y: y + 0.5 }; break; } }
    if (hi) break; }
  L.ents = L.ents.filter((e) => e === G.me);
  out.cliffUp = cast(lo, hi); out.cliffDown = cast(hi, lo);
  // 2. 牆：牆兩邊的空地
  let w = null;
  for (let y = 3; y < L.h - 3 && !w; y++) for (let x = 3; x < L.w - 5 && !w; x++) if (!L.solid(x, y) && L.tiles[y * L.w + x + 1] === 1 && L.tiles[y * L.w + x + 2] === 1 && !L.solid(x + 3, y) && S.findPath(L, x + 3.5, y + 0.5, x + 0.5, y + 0.5, 6000)) w = [{ x: x + 0.5, y: y + 0.5 }, { x: x + 3.5, y: y + 0.5 }];
  out.wall = w ? cast(w[0], w[1]) : null;
  // 3. 封閉空洞：在目標四周蓋一圈牆
  const c = { x: w[1].x + 3, y: w[1].y }, cx = Math.floor(c.x), cy = Math.floor(c.y), saved = [];
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const i = (cy + dy) * L.w + cx + dx; saved.push([i, L.tiles[i]]); L.tiles[i] = dx || dy ? 1 : 0; }
  out.pocket = cast(w[1], c); out.pocketTarget = c;
  saved.forEach(([i, t]) => { L.tiles[i] = t; });
  return out; }, bl.id);
console.log(JSON.stringify(r));
ok(r.cliffUp.ok && r.cliffUp.d < 0.5 && r.cliffUp.h >= 1 && r.cliffUp.walk, '閃現由低處飛上高台 ' + JSON.stringify(r.cliffUp));
ok(r.cliffDown.ok && r.cliffDown.d < 0.5 && r.cliffDown.h === 0, '閃現由高台跳下 ' + JSON.stringify(r.cliffDown));
ok(r.wall && r.wall.ok && r.wall.d < 0.5, '閃現穿過牆 ' + JSON.stringify(r.wall));
ok(r.pocket.walk && Math.hypot(r.pocket.x - r.pocketTarget.x, r.pocket.y - r.pocketTarget.y) > 1, '不會落在封閉的空洞裡 (改落在 ' + r.pocket.x + ',' + r.pocket.y + ')');
// 4. 刺客走路閃現：要繞路的時候直接飛過牆
await hero('assassin');
const a = await page.evaluate(() => { const S = Sango, G = S.G; G.goFloor(4); const L = G.L, me = G.me; L.ents = L.ents.filter((e) => e === me);
  for (let y = 3; y < L.h - 3; y++) for (let x = 3; x < L.w - 5; x++) {
    if (L.solid(x, y) || L.tiles[y * L.w + x + 1] !== 1 || L.solid(x + 2, y)) continue;
    const p = S.findPath(L, x + 0.5, y + 0.5, x + 2.5, y + 0.5, 6000); if (!p || p.length < 8) continue;
    me.x = x + 0.5; me.y = y + 0.5; me.path = p; me.hopCd = 0; me.busy = 0;
    let t = 0; while (me.path && t < 300) { G.update(1 / 60); t++; }
    return { detour: p.length, frames: t, d: +Math.hypot(me.x - x - 2.5, me.y - y - 0.5).toFixed(2) };
  } return null; });
ok(a && a.d < 0.8 && a.frames < 60, '刺客走路閃現飛過牆抄近路 ' + JSON.stringify(a));
ok(!errs.length, '沒有錯誤 ' + errs.slice(0, 3).join(' | '));
await b.close();

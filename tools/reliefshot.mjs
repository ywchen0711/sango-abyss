// 天下行 (大地圖、高低差)：node tools/reliefshot.mjs [截圖資料夾]
import { createRequire } from 'module';
const require = createRequire('C:/WulinBricks/package.json');
const puppeteer = require('puppeteer-core'); const fs = require('fs'), path = require('path');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '..');
const shots = process.argv[2];
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' });
const page = await b.newPage(); await page.setViewport({ width: 1200, height: 760 });
const errs = []; page.on('pageerror', e => errs.push(e.message));
await page.setRequestInterception(true);
page.on('request', r => { const u = new URL(r.url()); if (u.host !== 'local.test') return r.abort(); const f = path.join(root, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname));
  const ext = path.extname(f); r.respond({ status: fs.existsSync(f) ? 200 : 404, contentType: { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' }[ext] || 'application/octet-stream', body: fs.existsSync(f) ? fs.readFileSync(f) : '' }); });
const wait = ms => new Promise(r => setTimeout(r, ms));
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
await page.goto('http://local.test/'); await wait(400);
await page.evaluate(() => { for (let i = 0; i < 12; i++) localStorage.removeItem('abyss-slot-' + i); });
await page.reload(); await wait(400);
await page.click('[data-new="0"]'); await wait(200); await page.click('[data-cls="ranger"]'); await wait(500);
await page.evaluate(() => { setInterval(() => { const me = Sango.G.me; if (me && !me.dead) { me.hp = me.maxHp; } }, 30); });
// 從營地東門走出去
await page.evaluate(() => { const G = Sango.G; G.me.x = 31.5; G.me.y = 13.5; G.roadArm = true; G.me.path = Sango.findPath(G.L, G.me.x, G.me.y, 33.5, 13.5, 8000); });
await wait(2500);
const out = await page.evaluate(() => { const L = Sango.G.L; return { relief: !!L.relief, region: L.region, name: L.areaName }; });
ok(out.relief && out.region === 0, 'walk out of camp east gate -> ' + JSON.stringify(out));
const Sango_N = await page.evaluate(() => Sango.Relief.WORLD.length);
// 地區：生成、連通 (西入口 → 東出口)、地標高度
for (let ri = +(process.argv[3] || 0); ri < (process.argv[4] ? +process.argv[4] : Sango_N); ri++) {
  const r = await page.evaluate((ri) => { const S = Sango, G = S.G; G.me.hp = G.me.maxHp = 1e9;
    const t0 = performance.now(); S.Relief.go(ri, 0, 'wp'); const gen = performance.now() - t0; const L = G.L;
    const d = L.dist(L.westIn.x, L.westIn.y), e = L.eastIn, roads = L.objs.filter(o => o.kind === 'road');
    const reachE = roads.every(o => d[Math.floor(o.y) * L.w + Math.floor(o.x - (o.x > L.w / 2 ? 1 : -1))] >= 0 || d[Math.floor(o.y) * L.w + Math.floor(o.x)] >= 0);
    const lordOk = !L.lordAt || d[L.lordAt.y * L.w + L.lordAt.x] >= 0;
    let maxStep = 0; for (let i = 0; i < L.w * L.h; i++) { if (d[i] < 0) continue; for (const j of [i + 1, i + L.w]) if (j < L.w * L.h && d[j] >= 0) maxStep = Math.max(maxStep, Math.abs(L.z[i] - L.z[j])); }
    let reachZ = 0; for (let i = 0; i < L.w * L.h; i++) if (d[i] >= 0) reachZ = Math.max(reachZ, L.z[i]);
    return { name: L.areaName, gen: Math.round(gen), zmax: L.zmax, reachZ, maxStep, reachE, lordOk, packs: L.spawns.length, chests: L.objs.filter(o => o.kind === 'chest').length }; }, ri);
  ok(r.reachE && r.lordOk && r.maxStep <= 1 && r.packs > 20, 'region ' + ri + ' ' + JSON.stringify(r));
  await page.evaluate(() => { const L = Sango.G.L; L.spawns = []; L.ents = L.ents.filter(e => e.kind !== 'mon'); });   // 1 級的測試角色打不過後面的地區
  // 站到地標最高處截圖
  if (shots) {
    await page.evaluate(() => { const G = Sango.G, L = G.L; const p = L.lordAt || L.wpAt; G.me.x = p.x + 0.5; G.me.y = p.y + 3.5; if (L.solid(G.me.x, G.me.y)) { G.me.x = p.x + 0.5; G.me.y = p.y + 0.5; } L.ents.forEach(e => { if (e.kind === 'mon') e.sleep = true; }); });
    await wait(700); await page.screenshot({ path: path.join(shots, 'relief' + ri + '.png') });
  }
}
// 走路爬坡：金字塔石階 → 塔頂
const climb = await page.evaluate(async () => { const S = Sango, G = S.G; G.dead = 0; G.me.dead = false; S.Relief.go(1, 0, 'wp'); const L = G.L, me = G.me;
  L.spawns = []; L.ents = L.ents.filter(e => e.kind !== 'mon'); const t = L.lordAt; me.path = S.findPath(L, me.x, me.y, t.x + 0.5, t.y + 0.5, 20000); return { path: me.path ? me.path.length : 0 }; });
ok(climb.path > 20, 'path up the pyramid ' + JSON.stringify(climb));
await wait(30000);
const top = await page.evaluate(() => { const G = Sango.G; return { z: Sango.Relief.zAt(G.L, G.me.x, G.me.y), x: G.me.x, y: G.me.y, path: G.me.path && G.me.path.length, reg: G.L.region, dead: G.me.dead }; });
ok(top.z >= 25, 'hero climbed pyramid ' + JSON.stringify(top));
if (shots) await page.screenshot({ path: path.join(shots, 'relief-top.png') });
// 效能：大地圖每幀繪製時間
const perf = await page.evaluate(() => { const S = Sango, c = document.querySelector('canvas'); const t0 = performance.now(); for (let i = 0; i < 30; i++) S.Render.draw(c); return (performance.now() - t0) / 30; });
ok(perf < 25, 'draw ms/frame ' + perf.toFixed(1));
// 點地圖 (高處) 會走過去：pick 回傳格子
const pk = await page.evaluate(() => { const S = Sango, G = S.G, R = S.Render; const w = R.toWorld(600, 300); return { ok: Number.isFinite(w.x) && Number.isFinite(w.y) }; });
ok(pk.ok, 'mouse pick');
// 傳送點面板有天下行
const wp = await page.evaluate(() => { Sango.G.api && 0; return (Sango.G.hero.wwp[0] || []).length; });
ok(wp >= 1, 'world waypoints activated ' + wp);
// 艱難難度：怪物變很強
const df = await page.evaluate(() => { const S = Sango, L0 = { diff: 0, mlvl: 40, ents: [] }, L2 = { diff: 2, mlvl: 40, ents: [] }; const a = S.spawnMonster(L0, 'wolf', 1, 1), b = S.spawnMonster(L2, 'wolf', 1, 1); return { hp: b.maxHp / a.maxHp, dmg: b.dmg / a.dmg }; });
ok(df.hp > 4 && df.dmg > 3, 'hell monsters much stronger ' + JSON.stringify(df));
ok(!errs.length, 'no page errors ' + errs.slice(0, 3));
await b.close();

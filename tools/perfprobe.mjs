// 瀏覽器測試：選角、進地城、戰鬥、打開各面板、截圖。node tools/browsertest.mjs [截圖資料夾]
import { createRequire } from 'module';
const require = createRequire('C:/WulinBricks/package.json');
const puppeteer = require('puppeteer-core'); const fs = require('fs'), path = require('path');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '..');
const shots = process.argv[2];
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: "new", args: ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist", "--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--disable-gpu-vsync", "--disable-frame-rate-limit"] });
const page = await b.newPage(); await page.setViewport({ width: 1400, height: 860 });
const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await page.setRequestInterception(true);
page.on('request', r => { const u = new URL(r.url()); if (u.host !== 'local.test') return r.abort(); const f = path.join(root, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname));
  const ext = path.extname(f); r.respond({ status: fs.existsSync(f) ? 200 : 404, contentType: { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' }[ext] || 'application/octet-stream', body: fs.existsSync(f) ? fs.readFileSync(f) : '' }); });
const wait = ms => new Promise(r => setTimeout(r, ms));
// 效能探測：實際時間跑自動練功，量每一格畫面花多少時間、花在哪裡 (AI / 遊戲邏輯 / 繪圖 / 存檔 / 其他)
// node tools/perfprobe.mjs [秒數/場景] [職業]
const SECS = +(process.argv[2] || 12), CLS = process.argv[3] || 'necro';
await page.goto('http://local.test/'); await wait(500);
await page.evaluate(() => { for (let i = 0; i < 12; i++) localStorage.removeItem('abyss-slot-' + i); });
await page.reload(); await wait(400);
await page.click('[data-new="0"]'); await wait(200);
await page.click('[data-cls="' + CLS + '"]'); await wait(600);
await page.evaluate(() => {
  const S = Sango, G = S.G, P = window.PERF = { frames: [], cur: null, long: [] };
  const wrap = (o, k, tag) => { const f = o[k]; o[k] = function () { const t0 = performance.now(); try { return f.apply(this, arguments); } finally { if (P.cur) P.cur[tag] = (P.cur[tag] || 0) + performance.now() - t0; } }; };
  wrap(S.Auto, 'tick', 'ai'); wrap(G, 'update', 'logic'); wrap(S.Render, 'draw', 'draw'); wrap(G, 'save', 'save');
  // 每一格的開始：排在遊戲的 frame 之前
  let last = 0; const tick = (t) => { if (P.cur && P.on) { P.cur.dt = t - last; P.frames.push(P.cur); } last = t; P.cur = { t }; requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) if (P.on) P.long.push(Math.round(e.duration)); }).observe({ type: 'longtask', buffered: false }); } catch (e) {}
  G.onHeroDeath = () => { G.me.dead = false; G.me.hp = G.me.maxHp; };
  setInterval(() => { if (G.me) { G.me.hp = G.me.maxHp; G.dead = 0; G.me.dead = false; } }, 100);
});
async function run(name, setup, auto) {
  // 換地圖本身花多久 (產生地圖 + 第一次畫)
  const tr = await page.evaluate(async (src) => { Sango.Auto.toggle(false); const t0 = performance.now(); (0, eval)('(' + src + ')')(); const t1 = performance.now(); Sango.Render.draw(document.getElementById('view')); return { gen: Math.round(t1 - t0), firstDraw: Math.round(performance.now() - t1) }; }, setup);
  await wait(500);
  // 沒開自動：把主角放到最近一群怪旁邊，讓怪圍上來
  await page.evaluate((auto) => { const G = Sango.G, L = G.L, me = G.me; if (!auto && L.spawns && L.spawns.length) { const sp = L.spawns.slice().sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y))[Math.min(3, L.spawns.length - 1)]; me.x = sp.x + 0.5; me.y = sp.y + 1.5; me.path = null; } }, !!auto);
  await wait(1200);
  await page.evaluate((auto) => { const P = window.PERF; P.frames = []; P.long = []; P.on = true; if (auto) Sango.Auto.toggle(true); }, !!auto);
  await wait(SECS * 1000);
  const r = await page.evaluate(() => { const P = window.PERF; P.on = false; const F = P.frames.slice(1), G = Sango.G;
    const dts = F.map((f) => f.dt).sort((a, b) => a - b), q = (p) => dts[Math.min(dts.length - 1, Math.floor(p * dts.length))] || 0;
    const sum = (k) => F.reduce((s, f) => s + (f[k] || 0), 0), n = F.length || 1;
    const worst = F.slice().sort((a, b) => b.dt - a.dt).slice(0, 5).map((f) => ({ dt: Math.round(f.dt), ai: +(f.ai || 0).toFixed(1), logic: +(f.logic || 0).toFixed(1), draw: +(f.draw || 0).toFixed(1), save: +(f.save || 0).toFixed(1) }));
    return { fps: Math.round(1000 * n / sum('dt')), p50: +q(0.5).toFixed(1), p95: +q(0.95).toFixed(1), p99: +q(0.99).toFixed(1), max: Math.round(q(1)), hitch50: dts.filter((d) => d > 50).length, hitch100: dts.filter((d) => d > 100).length,
      avg: { ai: +(sum('ai') / n).toFixed(2), logic: +(sum('logic') / n).toFixed(2), draw: +(sum('draw') / n).toFixed(2), save: +(sum('save') / n).toFixed(2) },
      worst, long: P.long.length, ents: G.L.ents.length, mons: G.L.ents.filter((e) => e.kind === 'mon' && !e.dead).length, projs: (G.L.projs || []).length, size: G.L.w + 'x' + G.L.h, where: G.L.town ? '營地' : Sango.areaName(G.L.floor), lvl: G.hero.lvl };
  });
  console.log('\n== ' + name + ' ==  換地圖 ' + JSON.stringify(tr) + '\n' + JSON.stringify(r));
}
const lv = (n) => `const G = Sango.G; G.hero.lvl = ${n}; G.refresh && G.refresh();`;
await run('營地', `() => {}`, false);
await run('第一幕野外 (自動練功)', `() => { Sango.G.goFloor(1); }`, true);
await run('第三幕地城', `() => { ${lv(40)} const A = Sango.AREAS; const f = Object.keys(A).map(Number).find((k) => A[k].act === 3 && A[k].kind === 'cave') || 14; Sango.G.goFloor(f); }`);
await run('第六幕野外', `() => { ${lv(80)} const A = Sango.AREAS; const f = Object.keys(A).map(Number).find((k) => A[k].act === 6 && A[k].kind === 'out') || 26; Sango.G.goFloor(f); }`);
await run('死亡迷宮 50 層', `() => { ${lv(95)} Sango.Maze.go(50); }`);
// 存檔大小：塞滿倉庫和共用箱，量一次存檔多久
const sv = await page.evaluate(() => { const S = Sango, G = S.G, h = G.hero; const base = h.inv[0] || (S.makeItem ? null : null);
  const mk = () => (S.rollItem ? S.rollItem(80, 1) : S.makeDrop ? S.makeDrop(80) : null);
  let made = 0; for (let i = 0; i < 2000; i++) { const it = S.makeItem(80, ['magic', 'rare', 'unique', 'set'][i % 4]); if (!it) break; h.stash.push(it); made++; }
  const t0 = performance.now(); G.save(); const t1 = performance.now();
  return { made, ms: +(t1 - t0).toFixed(1), kb: Math.round((localStorage.getItem('abyss-slot-' + G.slot) || '').length / 1024), shared: Math.round((localStorage.getItem('abyss-shared') || '').length / 1024) }; });
console.log('\n== 存檔 ==\n' + JSON.stringify(sv));
// 長時間自動練功 + CPU 剖析：卡頓 (>50ms) 的那幾格，時間花在哪些函式
{
  const cdp = await page.createCDPSession(); await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
  await page.evaluate(() => { const G = Sango.G; G.goFloor(1); Sango.Auto.toggle(true); const P = window.PERF; P.frames = []; P.long = []; P.on = true; P.t0 = performance.now(); });
  await cdp.send('Profiler.start');
  await wait(+(process.argv[4] || 40) * 1000);
  const { profile } = await cdp.send('Profiler.stop');
  const fr = await page.evaluate(() => { const P = window.PERF; P.on = false; return { t0: P.timeOrigin, hitches: P.frames.filter((f) => f.dt > 50).map((f) => ({ end: f.t + f.dt, dt: Math.round(f.dt), work: +((f.ai || 0) + (f.logic || 0) + (f.draw || 0) + (f.save || 0)).toFixed(1) })), n: P.frames.length, towns: 0, area: Sango.areaName(Sango.G.L.floor), lvl: Sango.G.hero.lvl }; });
  // 樣本時間 → 跟 performance.now 對齊：用 profile 的 startTime(µs, 單調時鐘)；兩者同源 (monotonic)，只差一個常數，以第一個與最後一個樣本估
  const nodes = new Map(profile.nodes.map((n) => [n.id, n])); const parent = new Map(); for (const n of profile.nodes) for (const c of n.children || []) parent.set(c, n.id);
  const name = (id) => { const n = nodes.get(id), cf = n.callFrame; return (cf.functionName || '(anon)') + ' ' + (cf.url.split('/').pop() || '') + ':' + (cf.lineNumber + 1); };
  const self = new Map(), total = new Map(); let t = profile.startTime;
  const all = new Map();
  profile.samples.forEach((id, i) => { const dt = (profile.timeDeltas[i] || 0) / 1000; t += profile.timeDeltas[i] || 0; const k = name(id); all.set(k, (all.get(k) || 0) + dt); });
  const top = [...all.entries()].sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, v]) => v.toFixed(0).padStart(6) + 'ms  ' + k);
  const secs = +(process.argv[4] || 40);
  console.log('\n== 自動練功 ' + secs + ' 秒 CPU 自身時間前 25 名 ==  (' + fr.area + ' Lv' + fr.lvl + ', 畫面 ' + fr.n + ' 格, 卡頓 >50ms: ' + fr.hitches.length + ')');
  console.log(top.join('\n'));
  console.log('卡頓的格：' + JSON.stringify(fr.hitches.slice(0, 20)));
}
console.log(errs.length ? 'errors: ' + errs.slice(0, 3).join(' | ') : 'no errors');
await b.close();

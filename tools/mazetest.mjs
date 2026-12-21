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
await page.goto('http://local.test/'); await wait(500);
await page.goto('http://local.test/'); await wait(500);
// 死亡迷宮
await page.evaluate(() => { for (let i = 0; i < 12; i++) localStorage['removeItem']('abyss-slot-' + i); });
await page.reload(); await wait(400);
await page.click('[data-new="0"]'); await wait(200);
await page.click('[data-cls="guardian"]'); await wait(500);
await page.evaluate(() => { const G = Sango.G; window._heal0 = setInterval(() => { if (G.L && G.L.maze && G.me) { G.me.hp = G.me.maxHp; } }, 50); G.onHeroDeath = () => { G.me.dead = false; G.me.hp = G.me.maxHp; }; });
const g0 = await page.evaluate(() => { const S = Sango, G = S.G; return { gate: G.town.objs.some(o => o.kind === 'mazegate'), und: Object.keys(S.MONSTERS).filter(k => S.MONSTERS[k].undead).length, pool: S.Maze.pool(100).length }; });
ok(g0.gate && g0.und >= 18 && g0.pool >= 18, '營地有冥門、亡靈 ' + g0.und + ' 種、第 100 層可出現 ' + g0.pool + ' 種');
// 每一層：連通、有出口或首領、怪全是亡靈
const gen = await page.evaluate(() => { const S = Sango, bad = [];
  for (let n = 1; n <= 100; n++) { const L = S.Maze.make(n, 555 + n), d = L.dist(L.start.x, L.start.y);
    const ex = L.objs.find(o => o.kind === 'exit'), tgt = ex || L.bossAt;
    if (!tgt || d[Math.floor(tgt.y) * L.w + Math.floor(tgt.x)] < 0) bad.push(n + ':noexit');
    if (L.spawns.some(s => !s.boss && !S.MONSTERS[s.type].undead)) bad.push(n + ':living');
    if ((n % 10 === 0) !== !!L.bossFloor) bad.push(n + ':boss');
    if (L.curses.length !== S.Maze.info(n).nCurse) bad.push(n + ':curse'); }
  return bad; });
ok(!gen.length, '100 層地圖都連通、只有亡靈、每 10 層首領 ' + gen.slice(0, 5));
// 從冥門進去
await page.evaluate(() => { const G = Sango.G; G.hero.lvl = 90; G.refresh(); G.interact(G.town.objs.find(o => o.kind === 'mazegate')); });
await wait(200);
const pan = await page.evaluate(() => { const p = document.getElementById('panel'); return !p.hidden && p.innerText.indexOf('死亡迷宮') >= 0 && !!p.querySelector('[data-maze="1"]'); });
ok(pan, '冥門面板');
await page.click('[data-maze="1"]'); await wait(300);
const r1 = await page.evaluate(() => { const S = Sango, G = S.G, L = G.L; G.me.maxHp = G.me.hp = 1e9;
  return { maze: L.maze, where: document.getElementById('where').textContent, res: G.st.resFire, theme: L.theme.name, label: S.areaName(L.objs.find(o => o.kind === 'exit').to) }; });
ok(r1.maze === 1 && r1.where.indexOf('死亡迷宮') >= 0 && r1.res <= -40, '進入第 1 層：' + JSON.stringify(r1));
await shot('maze1');
// 靠近怪：生成後套用迷宮倍率
await page.evaluate(() => { const G = Sango.G, L = G.L, sp = L.spawns[0]; G.me.x = sp.x + 3.5; G.me.y = sp.y + 0.5; });
await wait(800);
const r2 = await page.evaluate(() => { const S = Sango, G = S.G, L = G.L; const ms = L.ents.filter(e => e.kind === 'mon'); return { n: ms.length, mz: ms.every(e => e._mz), lv: ms[0] && ms[0].lvl, hp: ms[0] && ms[0].maxHp, und: ms.every(e => S.MONSTERS[e.type].undead) }; });
ok(r2.n > 0 && r2.mz && r2.und && r2.lv >= 60, '亡靈出現並套用迷宮倍率 ' + JSON.stringify(r2));
await shot('maze1fight');
// 走階梯到第 2 層
await page.evaluate(() => { const G = Sango.G; G.interact(G.L.objs.find(o => o.kind === 'exit')); });
const r3 = await page.evaluate(() => { const G = Sango.G; return { maze: G.L.maze, best: G.hero.maze.best }; });
ok(r3.maze === 2 && r3.best === 1, '往下到第 2 層 ' + JSON.stringify(r3));
// 第 10 層首領
await page.evaluate(() => { Sango.Maze.go(10); const G = Sango.G, L = G.L; G.me.x = L.bossAt.x + 3.5; G.me.y = L.bossAt.y + 0.5; G.me.maxHp = G.me.hp = 1e9; });
await wait(800);
const b1 = await page.evaluate(() => { const G = Sango.G; const b = G.L.ents.find(e => e.boss); return b && { name: b.name, hp: b.maxHp, mz: b._mz }; });
ok(b1 && b1.name.indexOf('屍將 腐骨') >= 0 && b1.mz, '第 10 層首領 ' + JSON.stringify(b1));
await shot('maze10');
await page.evaluate(() => { const S = Sango, G = S.G; const b = G.L.ents.find(e => e.boss); S.hit(G.me, b, { magic: 1e13 }, {}); });
await wait(400);
const b2 = await page.evaluate(() => { const S = Sango, G = S.G, L = G.L; return { best: G.hero.maze.best, exit: L.objs.some(o => o.kind === 'exit' && o.to === 1011), cps: S.Maze.checkpoints(G.hero), uniq: L.items.filter(i => i.it && (i.it.q === 'unique' || i.it.q === 'set')).length }; });
ok(b2.best === 10 && b2.exit && b2.cps.indexOf(11) >= 0 && b2.uniq >= 1, '打倒首領：可從第 11 層開始、掉傳奇 ' + JSON.stringify(b2));
// 不死冥咒：倒下的亡靈會爬起來
const rv = await page.evaluate(async () => { const S = Sango, G = S.G; let n = 1; while (S.Maze.curses(n).indexOf('revive') < 0) n++; S.Maze.go(n);
  const L = G.L; L.curses = ['revive']; G.me.maxHp = G.me.hp = 1e9; const sp = L.spawns[0]; G.me.x = sp.x + 3.5; G.me.y = sp.y + 0.5; return n; });
await wait(700);
await page.evaluate(() => { const S = Sango, G = S.G; G.L.ents.filter(e => e.kind === 'mon').forEach(e => S.hit(G.me, e, { magic: 1e12 }, {})); });
await wait(5500);
const rv2 = await page.evaluate(() => Sango.G.L.ents.filter(e => e.risen).length);
ok(rv2 > 0, '不死冥咒 (第 ' + rv + ' 層)：爬起來 ' + rv2 + ' 隻');
// 第 100 層：冥王、通關
await page.evaluate(() => { Sango.Maze.go(100); const G = Sango.G, L = G.L; G.me.x = L.bossAt.x + 3.5; G.me.y = L.bossAt.y + 0.5; G.me.maxHp = G.me.hp = 1e9; });
await wait(800);
const z = await page.evaluate(() => { const S = Sango, G = S.G; const b = G.L.ents.find(e => e.boss); const o = { name: b.name, hp: b.maxHp, dmg: Math.round(b.dmg), curses: G.L.curses.length }; S.hit(G.me, b, { magic: 1e15 }, {}); return o; });
await wait(400);
const z2 = await page.evaluate(() => { const G = Sango.G; return { done: G.hero.maze.done, portal: G.L.objs.some(o => o.kind === 'portal' && o.town) }; });
ok(z.name.indexOf('冥王 九幽') >= 0 && z.curses === 5 && z2.done === 1 && z2.portal, '第 100 層冥王 ' + JSON.stringify(z) + ' 通關 ' + JSON.stringify(z2));
await shot('maze100');
// 離開：抗性恢復
await page.evaluate(() => { const G = Sango.G; G.interact(G.L.objs.find(o => o.kind === 'portal' && o.town)); });
const out = await page.evaluate(() => ({ town: Sango.G.L.town, res: Sango.G.st.resFire }));
ok(out.town && out.res > -40, '回營地、抗性恢復 ' + JSON.stringify(out));
await page.evaluate(() => { const G = Sango.G; G.me.x = 6.5; G.me.y = 13.5; }); await wait(400); await shot('mazetown');
// 自動練功在迷宮裡會往下走
await page.evaluate(() => { const S = Sango, G = S.G; S.Maze.go(3); G.hero.lvl = 99; window._heal = setInterval(() => { G.me.hp = G.me.maxHp; G.me.dead = false; }, 100); S.Auto.toggle(true); });
await wait(20000);
const au = await page.evaluate(() => { const S = Sango, G = S.G; const r = { maze: G.L.maze, state: S.Auto.state }; S.Auto.toggle(false); return r; });
ok(au.maze >= 3, '自動練功在迷宮：' + JSON.stringify(au));
ok(!errs.length, '沒有錯誤 ' + errs.slice(0, 3).join(' | '));
await b.close();

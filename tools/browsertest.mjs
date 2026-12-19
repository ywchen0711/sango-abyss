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
await page.evaluate(() => { for (let i = 0; i < 12; i++) localStorage.removeItem('abyss-slot-' + i); });
await page.reload(); await wait(500);
await page.click('[data-new="0"]'); await wait(300);
await shot('01-classes');
const nCls = await page.$$eval('.cls', l => l.length); ok(nCls === 12, '12 class cards');
await page.click('[data-cls="elementalist"]'); await wait(600);
ok(await page.$eval('#game', e => !e.hidden), 'game screen shown');
await shot('02-town');
// 學技能
await page.keyboard.press('k'); await wait(200);
ok(await page.$$eval('.tree-list [data-tree]:not([data-tree="style"])', l => l.length) === 20, '20 trees listed');
await page.click('[data-skill="elementalist.0.0"]'); await wait(100);
ok(await page.evaluate(() => Sango.G.hero.skills['elementalist.0.0'] === 1 && Sango.G.hero.bar[0] === 'elementalist.0.0'), 'learn skill and auto-bind to bar');
await page.click('[data-tree="4"]'); await wait(100);
ok(await page.$$eval('.tree [data-skill]', l => l.length) === 5, 'tree shows 5 skills');
await shot('03-skills');
await page.keyboard.press('Escape');
// 傳送到第 1 層
await page.evaluate(() => Sango.G.goFloor(1, 0)); await wait(300);
ok(await page.evaluate(() => Sango.G.L.floor === 1 && !Sango.G.L.town), 'entered floor 1');
// 讓角色變強一點，打一陣子
await page.evaluate(() => { const G = Sango.G; G.hero.lvl = 8; G.hero.skillPts = 0; G.hero.skills['elementalist.0.0'] = 6; G.hero.skills['elementalist.2.0'] = 1; G.hero.skills['elementalist.2.1'] = 3; G.hero.bar[1] = 'elementalist.2.1'; G.refresh(); G.me.hp = G.me.maxHp; G.me.mp = G.me.maxMp;
  // 野外起點離怪物比較遠：直接站到最近的怪群旁邊
  const sp = G.L.spawns.slice().sort((a, b) => Math.hypot(a.x - G.me.x, a.y - G.me.y) - Math.hypot(b.x - G.me.x, b.y - G.me.y))[0];
  if (sp) for (const [dx, dy] of [[0, 4], [4, 0], [-4, 0], [0, -4], [0, 0]]) if (!G.L.solid(sp.x + dx, sp.y + dy)) { G.me.x = sp.x + dx + 0.5; G.me.y = sp.y + dy + 0.5; G.me.path = null; break; } });
// 自動：找最近的怪，滑鼠移過去按 1
const box = await page.$eval('#view', e => { const r = e.getBoundingClientRect(); return { w: r.width, h: r.height }; });
let kills0 = await page.evaluate(() => Sango.G.kills || 0);
for (let i = 0; i < 160; i++) {
  const tgt = await page.evaluate(() => {
    const G = Sango.G, me = G.me, R = Sango.Render;
    let best = null, bd = 9; G.L.ents.forEach(e => { if (e.kind === 'mon' && !e.dead) { const d = Sango.dist(e, me); if (d < bd && G.L.los(me.x, me.y, e.x, e.y)) { bd = d; best = e; } } });
    if (me.hp < me.maxHp * 0.5) { me.hp = me.maxHp; } me.mp = me.maxMp;
    if (!best) { if (!me.path) { let sp = null, sd = 1e9; (G.L.spawns || []).forEach(s => { const d = Math.hypot(s.x - me.x, s.y - me.y); if (d < sd) { sd = d; sp = s; } }); G.L.ents.forEach(e => { if (e.kind === 'mon' && !e.dead) { const d = Sango.dist(e, me); if (d < sd) { sd = d; sp = e; } } }); if (sp) me.path = Sango.findPath(G.L, me.x, me.y, sp.x, sp.y, 20000); } return null; }
    const T = R.T / R.dpr; return { x: (best.x - R.camX) * T + R.cw / R.dpr / 2, y: (best.y - R.camY) * T + R.ch / R.dpr / 2 };
  });
  if (tgt) { await page.mouse.move(tgt.x, tgt.y); await page.keyboard.press(i % 5 === 4 ? '2' : '1'); }
  await wait(120);
  if (i === 60) await shot('04-fight');
}
const kills = await page.evaluate(() => Sango.G.kills || 0);
ok(kills > kills0, 'killed monsters with skills: ' + (kills - kills0));
await page.evaluate(() => { const G = Sango.G; for (let i = 0; i < 6; i++) Sango.dropItem(G.L, G.me.x + 1, G.me.y, Sango.makeItem(8, ['magic', 'rare', 'unique'][i % 3], { cls: 'elementalist' })); });
await wait(300); await shot('05-loot');
// 撿起來、看背包
await page.evaluate(() => { const G = Sango.G; G.L.items.filter(g => g.it && !g.it.potion).forEach(g => G.pickup(g)); });
await page.keyboard.press('i'); await wait(200);
const cells = await page.$$('[data-inv]'); ok(cells.length >= 6, 'items in bag: ' + cells.length);
if (cells[0]) { await cells[0].hover(); await wait(150); }
await shot('06-inventory');
await page.keyboard.press('c'); await wait(200); await shot('07-character');
await page.keyboard.press('Escape');
await page.keyboard.press('Tab'); await wait(200); await shot('08-map'); await page.keyboard.press('Tab');
// 回城傳送門
await page.keyboard.press('r'); await wait(200);
ok(await page.evaluate(() => Sango.G.L.objs.some(o => o.kind === 'portal')), 'town portal opened');
await page.evaluate(() => { const G = Sango.G, p = G.L.objs.find(o => o.kind === 'portal'); G.interact(p); }); await wait(300);
ok(await page.evaluate(() => Sango.G.L.town && Sango.G.L.objs.some(o => o.kind === 'portal')), 'in town with portal back');
await page.evaluate(() => { const G = Sango.G; G.interact(G.L.objs.find(o => o.npc === 'shop')); }); await wait(200);
await shot('09-shop');
await page.evaluate(() => { const G = Sango.G; G.interact(G.L.objs.find(o => o.kind === 'portal')); }); await wait(300);
ok(await page.evaluate(() => !Sango.G.L.town && Sango.G.L === Sango.G.dungeon), 'portal back to the same map');
// 每個職業都能建立並施放所有主動技能
const res = await page.evaluate(() => {
  const S = Sango, G = S.G, out = [];
  S.CLASS_KEYS.forEach(cls => {
    const h = S.newHero(cls); h.lvl = 30; G.hero = h;
    S.CLASS_SKILLS[cls].forEach(id => h.skills[id] = 5);
    G.refresh(); G.me.hp = G.me.maxHp; G.me.mp = 9999; G.me.maxMp = 9999;
    S.CLASS_SKILLS[cls].forEach(id => {
      const sk = S.SKILLS[id]; if (sk.type === 'passive') return;
      G.me.busy = 0; G.me.cds = {}; G.me.mp = 9999;
      const foe = S.spawnMonster(G.L, 'wolf', G.me.x + 1, G.me.y);
      try { S.cast(id, foe.x, foe.y, foe); for (let k = 0; k < 30; k++) G.update(1 / 30); } catch (e) { out.push(id + ': ' + e.message); }
    });
    if (h.aura) S.cast(h.aura, 0, 0);
  });
  return out;
});
ok(!res.length, 'every active skill of every class casts without error ' + res.join(' | '));
await wait(300); await shot('10-casts');
ok(!errs.length, 'no page errors ' + JSON.stringify(errs.slice(0, 5)));
await b.close();

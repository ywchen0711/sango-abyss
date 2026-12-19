// 新角色只用普通攻擊打第一張地圖的真實怪群 25 秒：每個職業都要活下來、殺得了怪。node tools/packfight.mjs [職業,...]
import { createRequire } from 'module';
const require = createRequire('C:/WulinBricks/package.json');
const puppeteer = require('puppeteer-core'); const fs = require('fs'), path = require('path');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '..');
const shots = process.argv[3];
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
const classes = process.argv[2] ? process.argv[2].split(',') : ['berserker', 'guardian', 'ranger', 'elementalist', 'necro', 'assassin', 'beastmaster', 'monk', 'lancer', 'engineer'];
for (const cls of classes) {
await page.goto('http://local.test/'); await wait(300);
await page.evaluate(() => { for (let i = 0; i < 12; i++) localStorage.removeItem('abyss-slot-' + i); }); await page.reload(); await wait(300);
await page.click('[data-new="0"]'); await wait(200); await page.click('[data-cls="' + cls + '"]'); await wait(400);
const r = await page.evaluate(async () => {
  const G = Sango.G, S = Sango, h = G.hero;
  // 學第一級技能 (跟玩家一樣：把兩點點在第一個能學的技能)
  const first = S.CLASS_SKILLS[h.cls].filter(id => S.SKILLS[id].req === 1);
  const learned = []; for (const id of first) { if (h.skillPts <= 0) break; if (S.canLearn(h, id)) { h.skills[id] = 1; h.skillPts--; learned.push(id); const bi = h.bar.indexOf(null); if (bi >= 0) h.bar[bi] = id; } }
  G.goFloor(1, 0); const L = G.L, me = G.me;
  const log = []; const oh = S.hit; S.hit = function (src, t, pk, o) { const h0 = t.hp, r = oh.apply(this, arguments); if (t === me && h0 - t.hp > 0) log.push((src && src.name) + ':' + Math.round(h0 - t.hp)); return r; };
  const t0 = performance.now(); let kills0 = G.kills || 0;
  while (performance.now() - t0 < 25000 && !me.dead) {
    const f = S.nearestEnemy(me, 0, 14);
    if (me.hp < me.maxHp * 0.35 && G.hero.pots.hp > 0) window.dispatchEvent(new KeyboardEvent('keydown', { key: 'q' }));   // 跟玩家一樣喝水
    if (f) G.pending = { target: f, keep: true, melee: !G.st.ranged };
    else { const sp = L.spawns[0]; if (sp) { me.path = S.findPath(L, me.x, me.y, sp.x + 0.5, sp.y + 0.5, 6000); } }
    await new Promise(r => setTimeout(r, 100));
  }
  S.hit = oh;
  return { learned: learned.map(id => S.SKILLS[id].name + ':' + S.SKILLS[id].type), life: me.maxHp, hp: Math.round(me.hp), dead: me.dead, kills: (G.kills || 0) - kills0, pots: G.hero.pots.hp, hits: log.slice(0, 30), minions: L.ents.filter(e => e.kind === 'minion').map(e => e.name + '/' + e.side) };
});
const maxHit = Math.max(0, ...r.hits.map(x => +x.split(':').pop()));
ok(!r.dead && r.kills >= 5 && r.pots >= 0, cls + ' survives the first packs: life ' + r.life + ', left ' + r.hp + ', kills ' + r.kills + ', biggest hit ' + maxHit + ', potions left ' + r.pots);
}
ok(!errs.length, 'no page errors ' + errs.slice(0, 3));
await b.close();

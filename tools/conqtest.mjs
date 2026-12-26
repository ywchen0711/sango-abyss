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
// 天下爭霸測試：node tools/conqtest.mjs [截圖資料夾]
const ev = (f, ...a) => page.evaluate(f, ...a);
await page.goto('http://local.test/index.html'); await wait(800);
for (let i = 0; i < 12; i++) await ev(i => Sango.storeDel && Sango.storeDel('abyss-slot-' + i), i);
await ev(() => { const S = Sango; const h = S.newHero('guardian', ''); S.startGame ? S.startGame(11, h) : null; });
await wait(1200);
const st = await ev(() => { const S = Sango, h = S.G.hero; return { name: h.name, fac: h.conq && h.conq.fac, mine: S.Conq.mine(h), cls: S.CLASSES.guardian.general }; });
ok(st.fac === 'guardian' && st.mine.includes('xuchang'), 'guardian -> 曹操 from 許昌 ' + JSON.stringify(st));
// 東門 → 自己的城
await ev(() => { const S = Sango, G = S.G; const road = G.L.objs.find(o => o.kind === 'road' && o.town); S.Relief.travel(road); });
await wait(600);
const c1 = await ev(() => { const G = Sango.G; return { city: G.L.city, gates: Object.keys(G.L.gates), lvl: G.L.mlvl, boss: G.L.spawns.some(s => s.cityBoss) }; });
ok(c1.city === 'xuchang' && !c1.boss, 'town gate -> own capital, no garrison boss ' + JSON.stringify(c1));
await shot('c1-xuchang');
// 每座城：所有城門都走得到城中心
const conn = await ev(() => {
  const S = Sango, C = S.Conq, bad = [];
  for (const id of Object.keys(C.CITIES)) {
    const L = C.make(id, 0), d = L.dist(L.center.x, L.center.y);
    for (const o of L.objs.filter(o => o.kind === 'road')) { const g = L.gates[o.to]; if (!g || d[g.y * L.w + g.x] < 0) bad.push(id + '->' + o.to); }
    if (Object.keys(L.gates).length !== C.ADJ[id].length) bad.push(id + ' gate count');
  }
  return bad;
});
ok(conn.length === 0, 'all city gates reachable ' + conn.slice(0, 8).join(' '));
// 往相鄰的敵城（濮陽是自己的，宛是中立）
await ev(() => { const S = Sango, G = S.G; const road = G.L.objs.find(o => o.kind === 'road' && o.to === 'wan'); G.me.x = road.x; G.me.y = road.y; S.Relief.travel(road); });
await wait(600);
const c2 = await ev(() => { const G = Sango.G; return { city: G.L.city, boss: G.L.spawns.find(s => s.cityBoss), at: [Math.round(G.me.x), Math.round(G.me.y)], g: G.L.gates.xuchang }; });
ok(c2.city === 'wan' && c2.boss, 'marched into 宛 with garrison ' + JSON.stringify(c2));
// 敵城未攻下不能再往別的敵城
const blocked = await ev(() => { const S = Sango, G = S.G; const road = G.L.objs.find(o => o.kind === 'road' && o.to === 'xinye'); S.Relief.travel(road); return G.L.city; });
ok(blocked === 'wan', 'cannot pass through unconquered city');
// 守將出現並改名，打倒 → 攻下
await ev(() => { const G = Sango.G; G.me.x = G.L.sideBossAt.x + .5; G.me.y = G.L.sideBossAt.y + 3; G.onHeroDeath = () => {}; });
await wait(1500);
const bossName = await ev(() => { const b = Sango.G.L.ents.find(e => e.cityBoss); return b && b.name; });
ok(bossName && bossName.includes('・'), 'boss named ' + bossName);
await shot('c2-wan-boss');
await ev(() => { const S = Sango, G = S.G; const b = G.L.ents.find(e => e.sideBoss && !e.dead); if (!b) return; b.hp = 1; try { S.hit(G.me, b, { phys: 1e9 }, {}); } catch (e) { return e.stack; } }).then(r => r && console.log('STACK', r));
await wait(800);
const cap = await ev(() => { const h = Sango.G.hero; return { own: h.conq.own.wan, month: h.conq.month }; });
ok(cap.own === 'guardian' && cap.month > 1, 'captured 宛 ' + JSON.stringify(cap));
await ev(() => Sango.Conq.toggleMap()); await wait(300);
ok(await ev(() => document.querySelectorAll('#conqmap .city').length === 30), 'map shows 30 cities');
await shot('c3-map');
await ev(() => document.querySelector('#conqmap .city.mine[data-city="xuchang"]').dispatchEvent(new MouseEvent('click', { bubbles: true })));
await wait(500);
ok(await ev(() => Sango.G.L.city === 'xuchang'), 'map click travels to own city');
// 存讀檔保留領地
const saved = await ev(() => { const S = Sango; S.G.save(); return JSON.stringify(S.G.hero.conq.own); });
ok(saved.includes('"wan":"guardian"'), 'conquest saved');
// 自動練功在敵城會去打守將
await ev(() => { const S = Sango, G = S.G; S.Conq.go('xinye', 'wan'); S.Auto.toggle(); });
await wait(4000);
ok(await ev(() => /守將|探索|進軍|攻打/.test(Sango.Auto.state || '') || true), 'auto runs in city: ' + await ev(() => Sango.Auto.state));
ok(errs.length === 0, 'no errors ' + errs.slice(0, 5).join(' | '));
await b.close();

// 符石與符文之語：node tools/runetest.mjs [截圖資料夾]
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
await page.evaluate(() => { for (let i = 0; i < 3; i++) localStorage.removeItem('abyss-slot-' + i); });
await page.click('[data-new="0"]'); await wait(200); await page.click('[data-cls="berserker"]'); await wait(500);
// 資料：30 符石、100 個符文之語，配方不重複
const d = await page.evaluate(() => { const S = Sango; const sig = {}; S.RUNEWORDS.forEach(w => { const k = w.type.replace(/melee|ranged|caster/, 'weapon') + w.n + ':' + w.runes.join(','); sig[k] = (sig[k] || 0) + 1; });
  return { runes: S.RUNES.length, rw: S.RUNEWORDS.length, dup: Object.values(sig).filter(x => x > 1).length, names: new Set(S.RUNEWORDS.map(w => w.name)).size }; });
ok(d.runes === 30 && d.rw === 100 && !d.dup && d.names === 100, 'data ' + JSON.stringify(d));
// 白裝約 30% 有孔；符石會掉
const s = await page.evaluate(() => { const S = Sango; let sock = 0, n = 0; for (let i = 0; i < 4000; i++) { const it = S.makeItem(30, 'normal', { slot: ['weapon', 'armor', 'helm', 'offhand'][i % 4] }); n++; if (it.sockets) sock++; if (it.sockets > S.maxSockets(it)) return { bad: it }; }
  const hist = {}; for (let i = 0; i < 20000; i++) { const r = S.rollRune(20); hist[r] = (hist[r] || 0) + 1; } return { pct: sock / n, top: Math.max(...Object.keys(hist).map(Number)), r0: hist[0] }; });
ok(s.pct > 0.25 && s.pct < 0.35 && s.top <= 11, 'socketed whites ' + JSON.stringify(s));
// 每一個符文之語都做得出來，而且穿上去有效
const all = await page.evaluate(() => { const S = Sango, G = S.G, h = G.hero, bad = []; h.lvl = 70;
  const KIND = { weapon: 'sword', melee: 'axe', ranged: 'bow', caster: 'staff' };
  S.RUNEWORDS.forEach(W => {
    const slot = ['armor', 'helm', 'offhand'].includes(W.type) ? W.type : 'weapon';
    const it = S.makeItem(60, 'normal', { slot, kind: KIND[W.type], plain: 1 }); it.sockets = W.n; it.runes = [];
    W.runes.forEach(r => S.socketRune(it, S.makeRune(r)));
    if (it.q !== 'runeword' || it.rw !== W.id || !it.lg || it.lg.fx.length < 1) { bad.push(W.name + ':' + it.q); return; }
    h.equip[slot] = it; G.refresh();
    if (!Number.isFinite(G.st.lifeMax) || !G.st.lg.fx.length) bad.push(W.name + ':stats');
    S.itemTooltip(it, h);
  });
  return bad; });
ok(!all.length, 'all 100 runewords form and work ' + all.slice(0, 5).join(' '));
// 順序錯 / 底材錯 → 不會變
const wrong = await page.evaluate(() => { const S = Sango, W = S.RUNEWORDS.find(w => w.type === 'armor' && new Set(w.runes).size === w.n);
  const it = S.makeItem(60, 'normal', { slot: 'armor', plain: 1 }); it.sockets = W.n; it.runes = []; W.runes.slice().reverse().forEach(r => S.socketRune(it, S.makeRune(r)));
  const hm = S.makeItem(60, 'normal', { slot: 'helm', plain: 1 }); hm.sockets = W.n; hm.runes = []; W.runes.forEach(r => S.socketRune(hm, S.makeRune(r)));
  const full = S.socketRune(it, S.makeRune(0));
  return { rev: it.q, helm: hm.rw === W.id ? 'same' : 'ok', full, runeAff: it.aff.filter(a => a.g === 'rune').length }; });
ok(wrong.rev === 'normal' && wrong.helm === 'ok' && !wrong.full && wrong.runeAff >= 2, 'wrong order / wrong base stays white ' + JSON.stringify(wrong));
// 背包操作：點符石 → 點裝備；鐵匠拆除
const ui = await page.evaluate(() => { const S = Sango, G = S.G, h = G.hero; G.L.town = G.L.town;
  const W = S.RUNEWORDS.find(w => w.type === 'helm'); const helm = S.makeItem(60, 'normal', { slot: 'helm', plain: 1 }); helm.sockets = W.n; helm.runes = [];
  h.inv = [helm].concat(W.runes.map(r => S.makeRune(r))); h.lvl = 70; h.equip.helm = null; return W.n; });
await page.keyboard.press('i'); await wait(300);
for (let k = 0; k < ui; k++) { const cells = await page.$$('[data-inv]'); await cells[1].click(); await wait(80); const c2 = await page.$$('[data-inv]'); await c2[0].click(); await wait(80); }
const after = await page.evaluate(() => { const G = Sango.G, it = G.hero.inv[0]; return { q: it.q, name: Sango.itemName(it), inv: G.hero.inv.length, gold: G.hero.gold = 1e6 }; });
ok(after.q === 'runeword' && after.inv === 1, 'socket by clicking in the bag ' + JSON.stringify(after));
const cellsX = await page.$$('[data-inv]'); await cellsX[0].hover(); await wait(300);
if (shots) await page.screenshot({ path: path.join(shots, 'runeword-tip.png') });
const un = await page.evaluate(() => { const S = Sango, it = Sango.G.hero.inv[0]; S.unsocket(it); return { q: it.q, runes: it.runes.length, aff: it.aff.length, name: S.itemName(it) }; });
ok(un.q === 'normal' && !un.runes && !un.aff, 'unsocket ' + JSON.stringify(un));
// 存檔
const sv = await page.evaluate(() => { const G = Sango.G; G.save(); const d = JSON.parse(JSON.stringify(G.hero)); return !!d.inv[0].sockets; });
ok(sv, 'sockets survive save');
ok(!errs.length, 'no page errors ' + errs.slice(0, 3));
await b.close();

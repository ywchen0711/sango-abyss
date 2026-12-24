// 套裝與手工傳奇：node tools/settest.mjs [截圖資料夾]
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
await page.click('[data-new="0"]'); await wait(200); await page.click('[data-cls="ranger"]'); await wait(500);
// 每一件手工傳奇都做得出來，數值、特效都在
const u = await page.evaluate(() => { const S = Sango, bad = [];
  S.FIXED_UNIQUES.forEach(U => { const it = S.makeFixedUnique(40, { id: U.id });
    if (!it || it.uname !== U.name || it.aff.length < 3 || !it.lg || it.lg.fx.filter(f => !f.extra).length !== (U.effects || []).length || it.lg.rules.filter(f => !f.extra).length !== (U.rules || []).length) bad.push(U.id + ':' + JSON.stringify(it && { n: it.uname, a: it.aff.length, fx: it.lg && it.lg.fx.length, r: it.lg && it.lg.rules.length }));
    S.itemTooltip(it, S.G.hero); });
  const low = S.makeFixedUnique(1); return { n: S.FIXED_UNIQUES.length, bad, low: low && low.uname }; });
ok(u.n >= 20 && !u.bad.length, 'fixed uniques ' + u.n + ' ' + u.bad.join(' '));
// 套裝：每件都做得出來；穿上整套有加成跟特效
const s = await page.evaluate(() => { const S = Sango, G = S.G, h = G.hero, out = {};
  S.SET_KEYS.forEach(id => { S.SETS[id].pieces.forEach((p, i) => { const it = S.makeSetItem(Math.max(40, S.SETS[id].min), { set: id, piece: i }); if (!it || it.sname !== p.name || it.slot !== p.slot) out.bad = (out.bad || '') + id + i; }); });
  const D = S.SETS.snowhunter; h.lvl = 60; G.refresh(); const before = Object.assign({}, G.st); const fx0 = G.st.lg.fx.length;
  D.pieces.forEach((p, i) => { h.equip[p.slot] = S.makeSetItem(40, { set: 'snowhunter', piece: i }); });
  const own = () => S.SLOT_KEYS.reduce((n, k) => n + (h.equip[k] && h.equip[k].q === 'set' && h.equip[k].lg ? h.equip[k].lg.fx.length : 0), 0);   // 單件自己的特殊能力
  const ownMulti = () => S.SLOT_KEYS.reduce((n, k) => n + (h.equip[k] && h.equip[k].q === 'set' && h.equip[k].lg ? h.equip[k].lg.rules.filter(r => r.rule === 'multishot').reduce((a, r) => a + r.count, 0) : 0), 0);
  G.refresh(); out.n = S.setCounts(h).snowhunter.n; out.fx = G.st.lg.fx.length - fx0 - own(); out.multi = G.st.lg.rules.multishot; out.pierce = G.st.lg.rules.pierce;
  out.ias = G.st.ias - before.ias; out.cold = G.st.coldPct - before.coldPct;
  out.tt = S.itemTooltip(h.equip.helm, h).replace(/<[^>]+>/g, '|').replace(/\|+/g, '|');
  delete h.equip.boots; G.refresh(); out.n3fx = G.st.lg.fx.length - fx0 - own(); out.n3multi = G.st.lg.rules.multishot - ownMulti();
  return out; });
ok(!s.bad && s.n === 4 && s.fx >= 1 && s.multi >= 2 && s.pierce && s.ias > 0 && s.cold > 0, 'full set bonuses ' + JSON.stringify(s).slice(0, 300));
ok(s.n3fx === 0 && !s.n3multi, '3 pieces: no full-set effect');
// 掉落機率：傳奇是原本的 1/10
const r = await page.evaluate(() => { const S = Sango, c = { normal: 0, magic: 0, rare: 0, set: 0, unique: 0 }, N = 400000; for (let i = 0; i < N; i++) c[S.rollQuality(0, 1)]++; return { u: c.unique / N, s: c.set / N, r: c.rare / N }; });
ok(r.u > 0.0019 && r.u < 0.0029 && r.s > 0.001 && r.s < 0.002, 'drop rates ' + JSON.stringify(r));
// 存檔再讀回來，套裝還在
const sv = await page.evaluate(() => { const G = Sango.G; G.save(); const d = JSON.parse(JSON.stringify(G.hero)); return d.equip.helm && d.equip.helm.q + ':' + d.equip.helm.sname; });
ok(sv === 'set:雪原・狐皮帽', 'set item serializes ' + sv);
await page.evaluate(() => { const G = Sango.G, h = G.hero, S = Sango; h.inv.push(S.makeSetItem(40, { set: 'redcliff', piece: 0 }), S.makeFixedUnique(40, { id: 'u_wolfskull' })); G.refresh(); });
await page.keyboard.press('i'); await wait(400);
const cell = await page.$$('[data-inv]'); if (cell.length) { await cell[cell.length - 2].hover(); await wait(300); }
if (shots) await page.screenshot({ path: path.join(shots, 'set-tip.png') });
// 稀有藥水：點兩下洗點
const ex = await page.evaluate(() => { const G = Sango.G, h = G.hero, S = Sango; h.skills = {}; h.skillPts = 0; h.attr = [10, 5, 0, 3]; h.statPts = 1;
  const any = S.CLASS_SKILLS[h.cls].find(id => S.SKILLS[id].req === 1); h.skills[any] = 4; h.bar[0] = any;
  h.inv = [S.makeElixir('skill'), S.makeElixir('stat')];
  G.drinkElixir(0); const armed = h.inv.length === 2; G.drinkElixir(0);
  const r1 = { armed, pts: h.skillPts, skills: Object.keys(h.skills).length, bar: h.bar[0] };
  G.drinkElixir(0); G.drinkElixir(0);
  return Object.assign(r1, { stat: h.statPts, attr: h.attr.join(','), inv: h.inv.length, name: S.itemName(S.makeElixir('stat')), tip: S.itemTooltip(S.makeElixir('skill')).length > 20 }); });
ok(ex.armed && ex.pts === 4 && !ex.skills && !ex.bar && ex.stat === 19 && ex.attr === '0,0,0,0' && ex.inv === 0 && ex.tip, 'elixirs reset skills / stats ' + JSON.stringify(ex));
ok(!errs.length, 'no page errors ' + errs.slice(0, 3));
await b.close();

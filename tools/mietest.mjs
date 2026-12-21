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
// 傳奇 / 套裝 / 符文之語：大範圍隨機 + 滅天
const r = await page.evaluate(() => {
  const S = window.Sango, Lg = S.Legend, A = { p: 0.015 }, out = {};
  const val = (it, k) => it.aff.filter(a => a.k === k).reduce((s, a) => s + a.v, 0);
  // 固定傳奇：同一件在第一章 (ilvl 5) 骰 3000 次，看 dmgPct 類的分布
  const U = S.FIXED_UNIQUES[0], k0 = U.stats[0][0], vs = []; let mie = 0, extra = 0;
  for (let i = 0; i < 3000; i++) { const it = S.makeFixedUnique(Math.max(5, U.min), { id: U.id, area: A }); if (it.mie) mie++; else vs.push(val(it, k0)); if (it.lg.fx.concat(it.lg.rules).some(x => x.extra)) extra++; }
  vs.sort((a, b) => a - b);
  out.uniq = { k: k0, p10: vs[300], p50: vs[1500], p90: vs[2700], max: vs[vs.length - 1], mie, extra };
  // 強制滅天
  Lg.MIE_P = 1;
  const m = S.makeFixedUnique(Math.max(5, U.min), { id: U.id, area: A });
  Lg.MIE_P = 0; const his = []; for (let i = 0; i < 61; i++) his.push(val(S.makeFixedUnique(100, { id: U.id, area: { p: 0.0000001 } }), k0)); his.sort((a, b) => a - b); Lg.MIE_P = 1;
  out.mie = { name: S.itemName(m), v: val(m, k0), dmg: m.dmg, def: m.def, req: m.req, tt: /滅天/.test(S.itemTooltip(m)), plv: m.plv, end: his[30], nfx: m.lg.fx.length + m.lg.rules.length };
  const lg = Lg.create(3, { area: A, slot: 'weapon', ctx: { elem: 'fire' } });
  out.legMie = { mie: lg.mie, name: S.itemName(lg), dmg: lg.dmg, nx: lg.lg.fx.filter(f => f.extra).length + lg.lg.rules.filter(f => f.extra).length };
  const st = S.makeSetItem(4, { set: 'redcliff', piece: 1, area: A });
  out.setMie = { mie: st.mie, name: S.itemName(st), def: st.def, aff: st.aff.map(a => a.k + ':' + a.v).join(','), tt: S.itemTooltip(st).length > 0 };
  // 符文之語
  const W = S.RUNEWORDS.find(w => w.type === 'armor');
  const mk = () => { const it = S.makeItem(10, 'normal', { slot: 'armor', plain: 1, area: A }); it.sockets = W.n; it.runes = []; W.runes.forEach(x => S.socketRune(it, { rune: x })); return it; };
  const rw = mk(); out.rwMie = { q: rw.q, mie: rw.mie, name: S.itemName(rw), def: rw.def };
  const d0 = rw.def; S.unsocket(rw); out.rwUn = { q: rw.q, mie: !!rw.mie, defBack: rw.def < d0 };
  Lg.MIE_P = 0.003;
  const rws = []; for (let i = 0; i < 500; i++) { const it = mk(); rws.push(val(it, W.stats[0][0])); } rws.sort((a, b) => a - b);
  out.rw = { k: W.stats[0][0], p10: rws[50], p50: rws[250], p90: rws[450] };
  const ss = []; for (let i = 0; i < 1000; i++) { const it = S.makeSetItem(30, { set: 'redcliff', piece: 1, area: A }); ss.push(val(it, 'defPct')); } ss.sort((a, b) => a - b);
  out.set = { p10: ss[100], p50: ss[500], p90: ss[900], max: ss[999] };
  return out;
});
console.log(JSON.stringify(r, null, 1));
ok(r.uniq.p90 > r.uniq.p10 * 1.8, '傳奇數值範圍很大 (p10 ' + r.uniq.p10 + ' / p90 ' + r.uniq.p90 + ')');
ok(r.uniq.mie >= 0 && r.uniq.mie < 40, '滅天機率很低 (' + r.uniq.mie + '/3000)');
ok(r.uniq.extra > 600 && r.uniq.extra < 1500, '傳奇約 35% 多一個特殊能力 (' + r.uniq.extra + ')');
ok(/^滅天・/.test(r.mie.name) && r.mie.tt && r.mie.plv === 100, '滅天的名字 / 說明');
ok(r.mie.v >= r.mie.end * 0.9, '第一章的滅天 ≈ 終關數值 (' + r.mie.v + ' vs 終關中位數 ' + r.mie.end + ')');
ok(r.mie.req <= 10, '滅天需求等級仍看掉落區域 (' + r.mie.req + ')');
ok(r.legMie.mie && r.legMie.nx >= 2, 'AI/程式傳奇也能滅天，多兩個特殊能力');
ok(r.setMie.mie && /^滅天・/.test(r.setMie.name), '套裝滅天');
ok(r.rwMie.q === 'runeword' && r.rwMie.mie && /^滅天・/.test(r.rwMie.name), '符文之語滅天');
ok(r.rwUn.q === 'normal' && !r.rwUn.mie && r.rwUn.defBack, '拆掉符石變回白裝、底材還原');
ok(r.rw.p90 > r.rw.p10 * 1.6, '符文之語數值範圍很大');
ok(r.set.p90 > r.set.p10 * 1.6, '套裝數值範圍很大');
ok(!errs.length, '沒有錯誤 ' + errs.join(' | '));
await b.close();

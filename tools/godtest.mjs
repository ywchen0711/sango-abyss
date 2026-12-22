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
// 隨機數值 + 逆天：符文之語 / 套裝 / 傳奇 / 傳世名器 / 符石 / 一般詞綴
await page.goto('http://local.test/'); await wait(400);
await page.evaluate(() => { for (let i = 0; i < 12; i++) localStorage.removeItem('abyss-slot-' + i); }); await page.reload(); await wait(400);
await page.click('[data-new="0"]'); await wait(200); await page.click('[data-cls="ranger"]'); await wait(400);
const r = await page.evaluate(() => { const S = Sango, G = S.G, out = {};
  const spread = (arr) => { const v = arr.filter((x) => x != null); return v.length ? [Math.min(...v), Math.max(...v)] : null; };
  // 套裝：同一件骰 200 次，第一條屬性 + 套裝加成強度
  const sets = []; for (let i = 0; i < 200; i++) sets.push(S.makeSetItem(40, { set: 'redcliff', piece: 0, area: null }));
  out.setStat = spread(sets.map((it) => it.aff[0].v)); out.setSb = spread(sets.map((it) => it.sb));
  // 套裝加成實際有跟著強度變
  const h = G.hero, keep = Object.assign({}, h.equip);
  const wear = (sb) => { const D = S.SETS.redcliff; D.pieces.forEach((p, i) => { const it = S.makeSetItem(40, { set: 'redcliff', piece: i, area: null }); it.sb = sb; h.equip[p.slot] = it; }); const st = {}; S.setBonus(h, st, (a, o) => { for (const k in o) a[k] = (a[k] || 0) + o[k]; }); return st.fireDmg; };
  out.setBonusLowHigh = [wear(0.75), wear(1.3)]; Object.assign(h.equip, keep);
  // 傳世名器 / 傳奇 / 符文之語
  const fu = []; for (let i = 0; i < 200; i++) { const it = S.makeFixedUnique(40, { area: null }); fu.push(it.fixed === S.makeFixedUnique(40, { id: it.fixed, area: null }).fixed ? it : null); }
  const fid = S.FIXED_UNIQUES.find((U) => U.min <= 40).id; const fs = []; for (let i = 0; i < 200; i++) fs.push(S.makeFixedUnique(40, { id: fid, area: null }).lg.fx.map((f) => f.power || 0)[0]);
  out.fixedFxPower = spread(fs);
  const lgs = []; for (let i = 0; i < 100; i++) { const it = S.Legend.create(40, { area: null }); if (it.pw && !it.pwDone) S.Legend.luckify(it, it.pw, ['leg']); lgs.push(it.aff[0] && it.aff[0].v); }
  out.legendFirst = spread(lgs);
  const W = S.RUNEWORDS.find((w) => w.type === 'weapon' || w.type === 'melee');
  const rwv = []; for (let i = 0; i < 100; i++) { const b = S.makeItem(Math.max(30, W.lvl), 'normal', { slot: 'weapon', kind: 'sword', plain: 1 }); b.sockets = W.n; b.runes = []; b.aff = []; W.runes.forEach((rn) => S.socketRune(b, S.makeRune(rn))); rwv.push(b.q === 'runeword' ? b.aff.filter((a) => a.g === 'rw')[0].v : null); }
  out.runeword = spread(rwv);
  // 符石：同一顆鑲 300 次
  const rv = []; for (let i = 0; i < 300; i++) { const b = S.makeItem(30, 'normal', { slot: 'weapon', kind: 'sword', plain: 1 }); b.sockets = 1; b.runes = []; b.aff = []; S.socketRune(b, S.makeRune(5)); rv.push(b.aff.find((a) => a.g === 'rune').v); }
  out.rune = spread(rv); out.runeBase = S.RUNES[5].w.v;
  // 逆天機率 (正常)：一萬件稀有裡有幾件有逆天
  let god = 0; for (let i = 0; i < 10000; i++) { const it = S.makeItem(40, 'rare', { area: null }); if (it.godBase || it.aff.some((a) => a.god)) god++; }
  out.rareGodPer10k = god;
  // 強制逆天：每條都翻
  const P0 = S.GOD_P; S.GOD_P = 1;
  const g1 = S.makeItem(40, 'rare', { area: null }), g2 = S.makeSetItem(40, { set: 'redcliff', piece: 0, area: null }), g3 = S.Legend.create(40, { area: null });
  if (g3.pw && !g3.pwDone) S.Legend.luckify(g3, g3.pw, ['leg']);
  const b = S.makeItem(30, 'normal', { slot: 'weapon', kind: 'sword', plain: 1 }); b.sockets = 1; b.runes = []; b.aff = []; S.socketRune(b, S.makeRune(5));
  S.GOD_P = P0;
  out.forced = { rare: g1.aff.every((a) => a.god) && g1.godBase && S.itemName(g1).indexOf('逆天') === 0, set: !!g2.sbGod && g2.aff.every((a) => a.god), legend: g3.aff.some((a) => a.god), rune: b.aff[0].god && b.aff[0].v };
  out.tip = S.itemTooltip(g1, h).indexOf('‼逆天') > 0 && S.itemTooltip(g2, h).indexOf('套裝加成強度') > 0;
  out.name = S.itemName(g1);
  return out; });
console.log(JSON.stringify(r));
const wide = (s) => s && s[1] > s[0] * 1.3;
ok(wide(r.setStat) && r.setSb[0] < 0.85 && r.setSb[1] > 1.2, '套裝屬性隨機 ' + r.setStat + '、套裝加成強度 ' + r.setSb);
ok(r.setBonusLowHigh[1] > r.setBonusLowHigh[0] * 1.5, '套裝加成跟著強度變 ' + r.setBonusLowHigh);
ok(wide(r.fixedFxPower) && wide(r.legendFirst), '傳世名器特效威力 ' + r.fixedFxPower + '、傳奇屬性 ' + r.legendFirst);
ok(wide(r.runeword), '符文之語屬性 ' + r.runeword);
ok(r.rune[0] < r.runeBase && r.rune[1] > r.runeBase, '符石鑲入數值隨機 ' + r.rune + '（原本固定 ' + r.runeBase + '）');
ok(r.rareGodPer10k > 0 && r.rareGodPer10k < 120, '逆天很少見：一萬件稀有裡 ' + r.rareGodPer10k + ' 件');
ok(r.forced.rare && r.forced.set && r.forced.legend && r.forced.rune, '逆天機制每一種都會發生 ' + JSON.stringify(r.forced));
ok(r.tip, '說明顯示逆天、套裝加成強度　' + r.name);
ok(!errs.length, '沒有錯誤 ' + errs.slice(0, 3).join(' | '));
await b.close();

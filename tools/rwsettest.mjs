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
// 符文之語、套裝加強：配方不變、數值變強、新能力 (省力/迅捷心法/雙發/護體罡氣) 能用、舊存檔升級
const oldRunes = process.argv[3] ? fs.readFileSync(process.argv[3], 'utf8') : null;
await page.goto('http://local.test/'); await wait(500);
await page.evaluate(() => { for (let i = 0; i < 12; i++) localStorage.removeItem('abyss-slot-' + i); });
await page.reload(); await wait(500);
await page.click('[data-new="0"]'); await wait(300);
await page.click('[data-cls="berserker"]'); await wait(600);
await page.evaluate(() => Sango.G.goFloor(1, 0)); await wait(300);
if (oldRunes) {
  const same = await page.evaluate(src => { const S = Sango, now = S.RUNEWORDS.map(W => W.runes.join(',')).join('|');
    const keep = { RUNEWORDS: S.RUNEWORDS, RW_THEMES: S.RW_THEMES, runewordFor: S.runewordFor, socketRune: S.socketRune, rwTooltip: S.rwTooltip, upgradeItem: S.upgradeItem, unsocket: S.unsocket, makeRune: S.makeRune, RUNES: S.RUNES };
    new Function(src)(); const old = S.RUNEWORDS.map(W => W.runes.join(',')).join('|'); Object.assign(S, keep); return now === old; }, oldRunes);
  ok(same, '160 個符文之語的配方跟以前一樣');
}
const r = await page.evaluate(() => { const S = Sango, G = S.G, A = S.Advisor, h = G.hero, out = {};
  // 每個符文之語做一件：數幾條屬性 / 特效 / 規則
  let nAff = 0, nFx = 0, nRule = 0, nCond = 0, n = 0, bad = 0;
  S.RUNEWORDS.forEach(W => {
    const slot = W.type === 'armor' || W.type === 'helm' || W.type === 'offhand' ? W.type : 'weapon';
    const kind = { melee: 'sword', ranged: 'bow', caster: 'staff', weapon: 'axe' }[W.type];
    const it = S.makeItem(Math.max(W.lvl, 40), 'normal', { slot, kind, plain: 1 }); it.sockets = W.n; it.runes = []; it.aff = [];
    W.runes.forEach(ri => S.socketRune(it, S.makeRune(ri)));
    if (it.q !== 'runeword') { bad++; return; }
    n++; nAff += it.aff.filter(a => a.g === 'rw').length; nFx += it.lg.fx.length; nRule += it.lg.rules.length; nCond += it.lg.cond.length;
    S.itemTooltip(it); S.rwTooltip(W);
  });
  out.rw = { n, bad, aff: (nAff / n).toFixed(1), fx: (nFx / n).toFixed(1), rule: (nRule / n).toFixed(1), cond: (nCond / n).toFixed(1) };
  // 套裝：每套穿齊，比較跟沒穿的評分
  h.lvl = 60; h.cls = 'berserker'; h.equip = {};
  out.sets = S.SET_KEYS.map(id => { const D = S.SETS[id]; h.equip = {};
    D.pieces.forEach((p, i) => { const it = S.makeSetItem(Math.max(60, D.min), { set: id, piece: i }); h.equip[p.slot === 'ring1' && h.equip.ring1 ? 'ring2' : p.slot] = it; S.itemTooltip(it); });
    G.refresh(); const st = G.st; return id + ':' + st.lg.fx.length + 'fx/' + Object.keys(st.lg.rules).filter(k => st.lg.rules[k] && (st.lg.rules[k].length !== 0) && k !== 'size').length + 'r'; });
  // 新規則：省力、迅捷心法、雙發、護體罡氣
  h.equip = {}; h.lvl = 30; h.skills = {}; const id = S.CLASS_SKILLS.berserker.find(k => S.SKILLS[k].type === 'melee' && S.SKILLS[k].cd) || S.CLASS_SKILLS.berserker.find(k => S.SKILLS[k].type === 'melee');
  h.skills[id] = 5; const ring = S.makeItem(30, 'normal', { slot: 'ring1', plain: 1 });
  ring.q = 'unique'; ring.lg = { fx: [], rules: [{ rule: 'thrift', pct: 50 }, { rule: 'haste', pct: 40 }, { rule: 'twin', pct: 35 }, { rule: 'barrier', pct: 30 }, { rule: 'twin', pct: 35 }], cond: [] }; h.equip.ring1 = ring;
  G.refresh(); const me = G.me; out.rules = { thrift: G.st.lg.rules.thrift, haste: G.st.lg.rules.haste, twin: G.st.lg.rules.twin, barrier: G.st.lg.rules.barrier };
  return out; });
console.log(JSON.stringify(r));
ok(r.rw.n === 160 && !r.rw.bad, '160 個符文之語都能做出來');
ok(+r.rw.aff >= 4 && +r.rw.fx >= 2 && +r.rw.rule >= 1, `符文之語平均 ${r.rw.aff} 條屬性、${r.rw.fx} 個特效、${r.rw.rule} 條規則、${r.rw.cond} 條條件屬性`);
ok(r.rules.thrift === 50 && r.rules.haste === 40 && r.rules.twin === 60 && r.rules.barrier === 30, '新規則有算進能力');
// 實戰：護體罡氣吸收傷害、雙發、省力
const fight = await page.evaluate(async () => { const S = Sango, G = S.G, me = G.me, h = G.hero;
  await new Promise(r => setTimeout(r, 300));
  const W = S.Wild; const bar0 = W.bar;
  const mon = G.L.ents.find(e => e.kind === 'mon' && !e.dead && e.side !== 0);
  const hp0 = me.hp; S.hit(mon, me, { phys: 5 }, {}); const absorbed = me.hp === hp0 && W.bar < bar0;
  mon.x = me.x + 1; mon.y = me.y; mon.hp = mon.maxHp = 1e9;
  const id = Object.keys(h.skills)[0], sk = S.SKILLS[id]; me.mp = me.maxMp; me.busy = 0; me.cds = {};
  let twins = 0; const t0 = S.text; S.text = function (e, s) { if (s === '雙發') twins++; return t0.apply(this, arguments); };
  let casts = 0, mpUse = 0;
  for (let i = 0; i < 40; i++) { me.busy = 0; me.cds = {}; me.mp = me.maxMp; const m0 = me.mp; if (S.cast(id, mon.x, mon.y, mon)) { casts++; mpUse += m0 - me.mp; } await new Promise(r => setTimeout(r, 60)); }
  await new Promise(r => setTimeout(r, 500)); S.text = t0;
  return { bar0: Math.round(bar0), absorbed, casts, twins, mpPer: +(mpUse / Math.max(1, casts)).toFixed(1), base: Math.round((sk.mp || 0) + Math.floor(S.slvl(h, id) / 4)) }; });
console.log(JSON.stringify(fight));
ok(fight.bar0 > 0 && fight.absorbed, '護體罡氣吸收了傷害 (罡氣 ' + fight.bar0 + ')');
ok(fight.casts > 10 && fight.twins > 0, `雙發觸發 ${fight.twins} / ${fight.casts} 次`);
ok(fight.base === 0 || fight.mpPer <= fight.base * 0.55, `省力：每次 ${fight.mpPer} 法力 (原本 ${fight.base})`);
// 舊存檔升級
const up = await page.evaluate(() => { const S = Sango, W = S.RUNEWORDS.find(w => w.type === 'armor' && w.n === 4);
  const it = S.makeItem(50, 'normal', { slot: 'armor', plain: 1 }); it.sockets = 4; it.runes = []; it.aff = []; W.runes.forEach(ri => S.socketRune(it, S.makeRune(ri)));
  it.aff = it.aff.filter(a => a.g !== 'rw').concat([{ k: 'life', v: 5, g: 'rw' }]); it.lg = { fx: [], rules: [], cond: [] }; delete it.rwv; it.aff.forEach(a => delete a.res);
  const st = S.makeSetItem(40, { set: 'redcliff', piece: 1 }); delete st.setv; st.aff = st.aff.filter(a => a.k !== 'life'); const v0 = st.aff[0].v;
  localStorage.setItem('abyss-slot-9', JSON.stringify({ hero: { inv: [it, st] } }));
  const L = S.loadSlot(9); localStorage.removeItem('abyss-slot-9'); const a = L.hero.inv[0], b = L.hero.inv[1];
  return { rwAff: a.aff.filter(x => x.g === 'rw').length, rwFx: a.lg.fx.length, rwv: a.rwv, set: b.aff[0].v / v0, common: b.aff.length }; });
ok(up.rwv === 2 && up.rwAff >= 4 && up.rwFx >= 2, '舊符文之語升級：' + up.rwAff + ' 條屬性、' + up.rwFx + ' 個特效');
ok(up.set > 1.5 && up.common === 3, '舊套裝升級：數值 ×' + up.set.toFixed(2) + '，共 ' + up.common + ' 條');
ok(!errs.length, '沒有錯誤 ' + errs.slice(0, 3).join(' | '));
await b.close();

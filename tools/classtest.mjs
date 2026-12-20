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
// 職業特色：天性能力、技能樹不再什麼都有、移動方式、普攻方式、動畫
await page.evaluate(() => { for (let i = 0; i < 12; i++) localStorage['removeItem']('abyss-slot-' + i); });
await page.reload(); await wait(400);
const data = await page.evaluate(() => { const S = Sango, out = {};
  S.CLASS_KEYS.forEach(k => {
    const h = S.newHero(k); h.lvl = 30; const st = S.heroStats(h);
    const ids = S.CLASS_SKILLS[k], names = ids.map(id => S.SKILLS[id].name), types = {};
    ids.forEach(id => { const t = S.SKILLS[id].type; types[t] = (types[t] || 0) + 1; });
    out[k] = { def: st.def, life: st.lifeMax, speed: +st.speed.toFixed(2), dodge: st.dodge, block: st.block, ranged: st.ranged, reach: st.reach,
               dupNames: names.filter((n, i) => names.indexOf(n) !== i), types, n: ids.length, rework: (S.TREE_REWORK[k] || []).length };
  });
  return out; });
for (const k in data) console.log(k, JSON.stringify(data[k]));
const D = data;
ok(Object.values(D).every(d => d.n === 100 && !d.dupNames.length), '每職業 100 個技能、名字不重複');
ok(D.guardian.def > D.berserker.def * 2 && D.guardian.speed < D.berserker.speed * 0.8 && D.guardian.block >= 20, '鐵衛防禦超高、走路慢');
ok(D.jianxian.speed > D.guardian.speed * 1.8 && D.assassin.dodge >= 20, '劍仙飛得快、刺客閃避高');
ok(!D.berserker.types.summon && !D.berserker.types.trap && !D.monk.types.summon && !D.monk.types.trap && !D.guardian.types.summon && !D.lancer.types.heal && !D.ranger.types.summon, '物理職業沒有召喚 / 陷阱');
ok(!D.elementalist.types.melee && !D.elementalist.types.summon, '方士只有法術');
ok(D.necro.types.summon >= 12 && (D.necro.types.melee || 0) <= 1, '鬼師以召喚為主 (' + D.necro.types.summon + ')');
ok(D.elementalist.ranged && D.jianxian.ranged && D.qinshi.ranged && D.necro.ranged && D.lancer.reach > 2, '法系普攻變遠程、槍騎攻擊距離長');
// 舊存檔退點
const mig = await page.evaluate(() => { const S = Sango, h = S.newHero('berserker'); delete h.treeV; h.lvl = 10; h.skillPts = 0;
  const id = 'berserker.' + S.TREE_REWORK.berserker[0] + '.0'; h.skills[id] = 5; h.skills['berserker.0.0'] = 3; h.bar[0] = id;
  localStorage.setItem('abyss-slot-0', JSON.stringify(h)); return id; });
await page.reload(); await wait(400);
await page.click('[data-load="0"]'); await wait(600);
const m2 = await page.evaluate(id => { const h = Sango.G.hero; return { gone: !h.skills[id], kept: h.skills['berserker.0.0'], pts: h.skillPts, bar: h.bar[0], v: h.treeV }; }, mig);
ok(m2.gone && m2.kept === 3 && m2.pts >= 5 && m2.bar === null && m2.v === 2, '舊存檔：換掉的樹退回技能點 ' + JSON.stringify(m2));
// 每個職業實際打一下、走一段
const res = {};
for (let i = 0; i < 12; i++) {
  const k = Object.keys(D)[i];
  await page.evaluate(() => { for (let s = 0; s < 12; s++) localStorage['removeItem']('abyss-slot-' + s); }); await page.reload(); await wait(400);
  await page.click('[data-new="0"]'); await wait(200);
  await page.click('[data-cls="' + k + '"]'); await wait(500);
  res[k] = await page.evaluate(async () => { const S = Sango, G = S.G, me = G.me; G.goFloor(1, 0);
    const w = ms => new Promise(r => setTimeout(r, ms));
    await w(150); S.Render.zoom = 5; me.hp = me.maxHp = 99999; G.L.ents.filter(e => e.kind === 'mon').forEach(e => e.dead = true);
    // 找一條直的空地
    let fx = 0; for (let d = 1; d < 6; d++) if (!G.L.solid(me.x + d, me.y)) fx = d; else break;
    const m = S.spawnMonster(G.L, S.THEMES[0].mobs[0], me.x + Math.min(fx, 1.2), me.y, {}); m.awake = true; m.hp = m.maxHp = 99999; m.speed = 0; m.dmg = 0;
    const fx0 = G.L.fx.length, pj0 = G.L.projs.length;
    me.busy = 0; const ok1 = S.attack(m, m.x, m.y);
    const swing = G.L.fx.slice(fx0).filter(f => f.kind === 'swing').map(f => f.style)[0] || null;
    const proj = G.L.projs.slice(pj0).map(p => p.style)[0] || null;
    await w(120);
    const dmg = 99999 - m.hp;
    // 走一段路：看是不是閃現
    m.dead = true; G.L.projs = [];
    let tx = null; for (let d = 12; d >= 4; d--) { const p = S.findPath(G.L, me.x, me.y, me.x + d, me.y, 3000); if (p && p.length) { tx = d; me.path = p; break; } }
    const x0 = me.x, y0 = me.y; let maxJump = 0, px = me.x, py = me.y;
    for (let f = 0; f < 40 && me.path; f++) { G.update(1 / 60); const j = Math.hypot(me.x - px, me.y - py); maxJump = Math.max(maxJump, j); px = me.x; py = me.y; }
    return { ok: ok1, swing, proj, dmg: Math.round(dmg), maxJump: +maxJump.toFixed(2), moved: +Math.hypot(me.x - x0, me.y - y0).toFixed(2) };
  });
  if (['berserker', 'guardian', 'assassin', 'monk', 'lancer', 'jianxian', 'necro', 'qinshi', 'ranger', 'elementalist', 'beastmaster', 'engineer'].includes(k) && shots) {
    await page.evaluate(async () => { const S = Sango, G = S.G, me = G.me; const m = S.spawnMonster(G.L, S.THEMES[0].mobs[0], me.x + 1.3, me.y, {}); m.awake = true; m.hp = m.maxHp = 99999; m.speed = 0; m.dmg = 0;
      me.busy = 0; S.attack(m, m.x, m.y); });
    await wait(90);
    await page.screenshot({ path: path.join(shots, 'cls_' + k + '.png'), clip: { x: 450, y: 250, width: 500, height: 300 } });
  }
}
for (const k in res) console.log(k, JSON.stringify(res[k]));
ok(Object.values(res).every(r => r.ok && r.dmg > 0), '每個職業普攻都打得到');
ok(res.berserker.swing === 'cleave' && res.guardian.swing === 'bash' && res.assassin.swing === 'x' && res.lancer.swing === 'thrust' && res.beastmaster.swing === 'claw', '近戰職業各自的揮擊動畫');
ok(res.ranger.proj === 'arc' && res.elementalist.proj === 'orb' && res.necro.proj === 'bone' && res.qinshi.proj === 'note' && res.jianxian.proj === 'sword' && res.engineer.proj === 'smoke', '遠程職業各自的彈道');
ok(res.assassin.maxJump > 1.5, '刺客走路會閃現 (' + res.assassin.maxJump + ')');
ok(res.guardian.maxJump < 0.2, '鐵衛一步一步走');
ok(!errs.length, '沒有錯誤 ' + errs.join(' | '));
await b.close();

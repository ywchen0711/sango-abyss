// 無頭測試：資料完整、地圖可走、每個職業用機器人打幾層。node tools/sim.js [floors] [seconds-per-floor]
const fs = require('fs'), path = require('path'), vm = require('vm');
global.window = {};
for (const f of ['data.js', 'trees.js', 'items.js', 'world.js', 'game.js']) vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'), { filename: f });
const S = window.Sango, G = S.G;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
ok(S.CLASS_KEYS.length === 10, '10 classes');
ok(S.CLASS_KEYS.every(c => S.CLASSES[c].trees.length === 20 && S.CLASS_SKILLS[c].length === 100), 'every class has 20 trees / 100 skills: ' + S.CLASS_KEYS.map(c => S.CLASS_SKILLS[c].length).join(','));
ok(S.CLASS_KEYS.every(c => S.CLASSES[c].trees.map((x, i) => i).every(t => S.CLASS_SKILLS[c].some(id => S.SKILLS[id].tree === t && S.SKILLS[id].req === 1))), 'each tree has a level-1 skill');
const tn = []; S.CLASS_KEYS.forEach(c => { const seen = {}; S.CLASSES[c].trees.forEach(n => { if (seen[n]) tn.push(c + n); seen[n] = 1; }); }); ok(!tn.length, 'tree names unique ' + tn);
const names = {}; let dup = []; S.CLASS_KEYS.forEach(c => S.CLASS_SKILLS[c].forEach(id => { const n = S.SKILLS[id].name; if (names[c + n]) dup.push(n); names[c + n] = 1; }));
ok(!dup.length, 'skill names unique within class ' + dup);
ok(Object.values(S.SKILLS).every(sk => sk.type !== 'summon' || S.MINIONS[sk.minion]), 'summons exist');
ok(Object.values(S.SKILLS).every(sk => !sk.sprite), 'ok');
// items
let items = []; for (let i = 0; i < 3000; i++) items.push(S.makeItem(1 + (i % 60), ['normal', 'magic', 'rare', 'unique'][i % 4], { cls: S.CLASS_KEYS[i % 10] }));
ok(items.every(it => S.itemName(it) && !/undefined/.test(S.itemName(it)) && it.aff.every(a => Number.isFinite(a.v))), 'item names & affixes');
ok(items.every(it => it.slot !== 'weapon' || (it.dmg[0] > 0 && it.dmg[1] >= it.dmg[0])), 'weapon damage');
const q = {}; for (let i = 0; i < 20000; i++) { const r = S.rollQuality(0, 1); q[r] = (q[r] || 0) + 1; } console.log('     quality odds', JSON.stringify(q));
// maps
for (let f = 1; f <= 30; f++) {
  const L = S.makeFloor(f, 0, 1000 + f);
  const d = L.dist(L.start.x, L.start.y);
  const ex = L.objs.find(o => o.kind === 'exit');
  const target = ex || { x: L.bossAt.x + 0.5, y: L.bossAt.y + 0.5 };
  if (d[Math.floor(target.y) * L.w + Math.floor(target.x)] < 0) ok(false, 'floor ' + f + ' exit unreachable');
}
ok(true, '30 floors generate with reachable exits');
{ // 野外：每個地區產生 40 張，三個區域都要走得到，傳送點、通道、洞穴都要能到
  let bad = [], t0 = Date.now(), stairs = 0, props = 0;
  for (let act = 0; act < S.THEMES.length; act++) for (let seed = 1; seed <= 40; seed++) {
    let L;
    try { L = S.makeOutdoor(act, 0, seed * 7919 + act); } catch (e) { bad.push(act + '/' + seed + ' ' + e.message); continue; }
    const d = L.dist(L.start.x, L.start.y), at = p => d[Math.floor(p.y) * L.w + Math.floor(p.x)] >= 0;
    const z = [1, 2, 3].map(k => { let n = 0; for (let i = 0; i < L.w * L.h; i++) if (L.zoneId[i] === k && d[i] >= 0) n++; return n; });
    const cave = L.objs.find(o => o.cave);
    if (z.some(n => n < 300)) bad.push(act + '/' + seed + ' zone sizes ' + z);
    if (!cave || !at(cave)) bad.push(act + '/' + seed + ' cave');
    Object.values(L.gates).concat(Object.values(L.wps)).forEach(p => { if (!at(p)) bad.push(act + '/' + seed + ' gate/wp ' + JSON.stringify(p)); });
    let pocket = 0; for (let i = 0; i < L.w * L.h; i++) if (L.walk(i) && d[i] < 0) pocket++;
    if (pocket) bad.push(act + '/' + seed + ' unreachable tiles ' + pocket);
    stairs += L.stairs.length; props += (L.props || []).length;
  }
  console.log('     outdoor maps: 240 in ' + (Date.now() - t0) + ' ms, avg stairs ' + (stairs / 240).toFixed(1) + ', props ' + (props / 240).toFixed(0));
  ok(!bad.length, 'outdoor maps all connected ' + bad.slice(0, 5).join(' | '));
}

// ---- 機器人 ----
G.msg = () => {}; G.onBossKilled = b => { G.bossDead = true; }; G.onHeroDeath = () => { G.deaths++; };
G.refresh = function () {
  const me = G.me, h = G.hero; const hpR = me.maxHp > 1 ? me.hp / me.maxHp : 1;
  me.buffs = me.buffs.filter(b => b.id !== 'aura');
  if (h.aura && S.SKILLS[h.aura].stats) me.buffs.push({ id: 'aura', stats: S.buffVals(S.SKILLS[h.aura], S.slvl(h, h.aura)), t: 1e9 });
  G.st = S.heroStats(h, me); me.maxHp = G.st.lifeMax; me.maxMp = G.st.manaMax; me.hp = Math.max(1, me.maxHp * hpR); me.lvl = h.lvl;
};
G.interact = () => {};
const FLOORS = +process.argv[2] || 5, SECS = +process.argv[3] || 240;
function learnAll(h) {
  // 投點：優先主攻技能，再來其他
  while (h.skillPts > 0) {
    const ids = S.CLASS_SKILLS[h.cls].filter(id => S.canLearn(h, id));
    if (!ids.length) break;
    ids.sort((a, b) => score(b) - score(a));
    const id = ids[0]; h.skills[id] = (h.skills[id] || 0) + 1; h.skillPts--;
    if (S.SKILLS[id].type !== 'passive' && h.bar.indexOf(id) < 0) { const e = h.bar.indexOf(null); if (e >= 0) h.bar[e] = id; }
  }
  const C = S.CLASSES[h.cls];
  while (h.statPts > 0) { h.attr[C.main === 'dex' ? 1 : 0] += 2; h.attr[2] += 2; h.attr[3] += 1; h.statPts -= 5; }
  function score(id) { const sk = S.SKILLS[id]; return sk.req * 2 + (h.skills[id] || 0) * 3 + ({ bolt: 4, nova: 3, melee: 4, shot: 4, summon: 5, aura: 2, area: 3 }[sk.type] || 0); }
}
function equipBest(h) {
  h.inv.forEach(it => { if (it.potion || h.lvl < it.req) return; const slot = it.slot === 'ring1' ? (h.equip.ring1 ? 'ring2' : 'ring1') : it.slot; const old = h.equip[slot];
    const val = x => x ? S.itemValue(x) + (x.dmg ? (x.dmg[0] + x.dmg[1]) * 20 : 0) : -1; if (val(it) > val(old)) { h.equip[slot] = it; } });
  h.inv = [];
}
function runClass(cls) {
  G.hero = S.newHero(cls); G.deaths = 0;
  G.me = new S.Ent({ kind: 'hero', side: 0, x: 0, y: 0, hp: 1, maxHp: 1, mp: 1, maxMp: 1, scale: 1, lvl: 1 });
  const h = G.hero; learnAll(h); G.refresh(); G.me.hp = G.me.maxHp; G.me.mp = G.me.maxMp;
  let floor = 1, t = 0, log = [];
  for (; floor <= FLOORS; floor++) {
    const L = S.makeFloor(floor, 0, 77 + floor); G.L = L; G.bossDead = false; G.pending = null; G.me.path = null;
    L.ents.push(G.me); G.me.x = L.start.x + 0.5; G.me.y = L.start.y + 0.5; G.me.dead = false;
    const goal = L.objs.find(o => o.kind === 'exit') || { x: L.bossAt.x + 0.5, y: L.bossAt.y + 0.5 };
    let ft = 0, reached = false;
    for (; ft < SECS && !reached; ft += 1 / 30) {
      bot(L, goal);
      G.update(1 / 30);
      if (G.me.dead) { G.me.dead = false; G.me.hp = G.me.maxHp; G.me.x = L.start.x + 0.5; G.me.y = L.start.y + 0.5; }
      // 撿東西
      L.items.forEach(g => { if (g.it && !g.it.potion && Math.hypot(g.x - G.me.x, g.y - G.me.y) < 1.2) { h.inv.push(g.it); g.taken = 1; } });
      L.items = L.items.filter(g => !g.taken);
      if (h.skillPts || h.statPts || h.inv.length) { learnAll(h); equipBest(h); G.refresh(); }
      if (L.bossFloor ? G.bossDead : Math.hypot(goal.x - G.me.x, goal.y - G.me.y) < 1.2) reached = true;
    }
    t += ft;
    log.push(floor + (reached ? '' : 'x') + ':' + Math.round(ft) + 's');
    L.ents = L.ents.filter(e => e !== G.me && e.kind !== 'minion' && e.kind !== 'trap');
    if (!reached) { floor++; break; }
  }
  return { cls, lvl: h.lvl, deaths: G.deaths, floors: floor - 1, time: Math.round(t), log: log.join(' '), gold: h.gold, skills: Object.keys(h.skills).map(id => S.SKILLS[id].name + h.skills[id]).join(',') };
}
let pathT = 0;
function bot(L, goal) {
  const me = G.me, h = G.hero; if (me.dead || me.busy > 0) return;
  if (me.hp < me.maxHp * 0.35 && h.pots.hp) { h.pots.hp--; me.hp += me.maxHp * 0.4; }
  if (me.mp < me.maxMp * 0.15 && h.pots.mp) { h.pots.mp--; me.mp += me.maxMp * 0.4; }
  const foe = S.nearestEnemy(me, 0, 8);
  if (G.time % 20 < 1 / 30) { h.pots.hp = Math.max(h.pots.hp, 3); h.pots.mp = Math.max(h.pots.mp, 3); }   // 回城補藥 (簡化)
  // 開光環、補召喚、上增益
  const ids = h.bar.filter(Boolean);
  for (const id of ids) { const sk = S.SKILLS[id];
    if (sk.type === 'aura' && h.aura !== id && (!h.aura || S.slvl(h, id) > S.slvl(h, h.aura))) { S.cast(id, me.x, me.y); return; }
    if (sk.type === 'buff' && !me.buffs.some(b => b.id === id) && me.mp > me.maxMp * 0.5) { S.cast(id, me.x, me.y); return; }
    if (sk.type === 'summon' && !sk.dur && L.ents.filter(e => e.kind === 'minion' && e.skill === id && !e.dead).length < Math.min(sk.max || 1, (sk.count || 1) + (sk.per ? Math.floor((S.slvl(h, id) - 1) / sk.per) : 0)) && me.mp > sk.mp + 5) { S.cast(id, me.x + 1, me.y); return; }
  }
  if (foe && L.los(me.x, me.y, foe.x, foe.y)) {
    const atk = ids.filter(id => ['melee', 'shot', 'bolt', 'nova', 'area', 'spin', 'trap', 'curse', 'dash'].includes(S.SKILLS[id].type) && !S.SKILLS[id].blink).sort((a, b) => S.SKILLS[b].req - S.SKILLS[a].req);
    const d = S.dist(me, foe);
    for (const id of atk) {
      const sk = S.SKILLS[id], mp = (sk.mp || 0) + Math.floor(S.slvl(h, id) / 4);
      if (me.mp < mp || (sk.cd && me.cds[id] > 0)) continue;
      if (sk.type === 'nova' && d > sk.radius) continue;
      if ((sk.type === 'melee') && d > 1.6) { G.pending = { id, target: foe }; return; }
      if (sk.type === 'curse' && foe.buffs.some(b => b.id === 'curse')) continue;
      if (sk.type === 'trap' && L.ents.filter(e => e.kind === 'trap' && e.skill === id).length >= sk.max) continue;
      if (S.cast(id, foe.x, foe.y, foe)) return;
    }
    G.pending = { target: foe, keep: true, melee: !G.st.ranged }; return;
  }
  if (G.pending && G.pending.target && !G.pending.target.dead) return;
  G.pending = null;
  pathT -= 1 / 30;
  if (!me.path || pathT <= 0) {
    pathT = 1;
    // 先往最近的怪走，沒有就去出口
    let tgt = null, bd = 12;
    L.ents.forEach(e => { if (e.kind === 'mon' && !e.dead && (e.awake || e.boss)) { const dd = S.dist(e, me); if (dd < bd) { bd = dd; tgt = e; } } });
    const g = tgt || goal;
    me.path = S.findPath(L, me.x, me.y, g.x, g.y, 6000);
  }
}
const only = process.env.CLS ? process.env.CLS.split(',') : S.CLASS_KEYS;
only.forEach(c => { const r = runClass(c); console.log(JSON.stringify(r)); });

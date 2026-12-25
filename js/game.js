/*
 * 遊戲核心：英雄能力、技能施放、戰鬥結算、怪物 / 召喚物 AI、掉落、升級
 * 座標以「格」為單位 (浮點數)，格子中心為 x + 0.5
 */
(function (S) {
  'use strict';

  var G = S.G = {};            // 目前的遊戲狀態：G.hero (資料)、G.me (英雄實體)、G.L (目前地圖)
  var R = 0.32;                // 單位碰撞半徑
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function irnd(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
  function dist(a, b) { var dx = a.x - b.x, dy = a.y - b.y; return Math.sqrt(dx * dx + dy * dy); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  S.dist = dist;

  // ======================= 數值曲線 =======================
  S.SKILL_PER_LVL = 2;
  S.xpNeed = function (lvl) { return Math.round(80 * Math.pow(lvl, 2.4)); };
  S.monHp = function (L) { return 11 * (1 + 0.32 * L) * Math.pow(1.03, L); };
  S.monDmg = function (L) { return (1.6 + 1.0 * L) * Math.pow(1.022, L); };
  S.monXp = function (L) { return 10 + L * L * 1.2; };
  S.spellPower = function (clvl) { return (1 + 0.3 * clvl) * Math.pow(1.025, clvl); };

  // ======================= 英雄 =======================
  S.newHero = function (cls, name) {
    var C = S.CLASSES[cls];
    var h = { cls: cls, name: name || C.name, lvl: 1, xp: 0, attr: [0, 0, 0, 0], statPts: 0, skillPts: 2, skills: {}, wps: [[], [], []],
              bar: [null, null, null, null, null, null, null, null], inv: [], equip: {}, stash: [], gold: 80,
              pots: { hp: 4, mp: 4 }, wp: [1, 0, 0], diff: 0, aura: null, best: 0, v: 1, treeV: 2 };
    var w = S.makeItem(1, 'normal', { slot: 'weapon', kind: C.weapon });
    var caster = S.WEAPONS[C.weapon] && S.WEAPONS[C.weapon].caster;
    w.dmg = [w.dmg[0] + (caster ? 2 : 1), w.dmg[1] + (caster ? 4 : 2)];   // 起始武器稍微好一點 (法系職業普攻比較弱，多補一點)
    h.equip.weapon = w;
    return h;
  };

  // 技能等級 (含裝備加成)；沒學過就是 0
  S.slvl = function (h, id, st) {
    var p = h.skills[id] || 0;
    if (!p) return 0;
    st = st || h._st;
    return p + (st ? st.skillsAll + (st.skillsCls || 0) : 0);
  };
  S.canLearn = function (h, id) {
    var sk = S.SKILLS[id];
    if (sk.cls !== h.cls || h.skillPts <= 0 || h.lvl < sk.req) return false;
    if ((h.skills[id] || 0) >= S.SKILL_MAX) return false;
    if (sk.pre && !h.skills[sk.pre]) return false;
    return true;
  };
  // 連動加成 (build.js)
  function synergy(h, sk) { return S.synMul ? S.synMul(h, sk) : 1; }

  function addStats(st, src, mul) {
    for (var k in src) {
      var v = src[k] * (mul == null ? 1 : mul);
      if (k === 'resAll') { st.resFire += v; st.resCold += v; st.resLight += v; st.resPoison += v; }
      else if (st[k] != null) st[k] += v;
      else st[k] = v;
    }
  }
  // 增益 / 光環的數值：[1 級, 每級]
  S.buffVals = function (sk, lv, mul) {
    var out = {};
    var m = (mul || 1) * (G.hero && G.hero.cls === sk.cls ? synergy(G.hero, sk) : 1);
    for (var k in sk.stats) out[k] = (sk.stats[k][0] + sk.stats[k][1] * (lv - 1)) * m;
    return out;
  };

  // 計算英雄能力 (ent 給了就把身上的增益也算進去)
  S.heroStats = function (h, ent) {
    var C = S.CLASSES[h.cls];
    var st = { str: C.attr[0] + h.attr[0], dex: C.attr[1] + h.attr[1], vit: C.attr[2] + h.attr[2], ene: C.attr[3] + h.attr[3],
               life: 0, mana: 0, lifePct: 0, manaPct: 0, dmgPct: 0, wdmgPct: 0, spellPct: 0, firePct: 0, coldPct: 0, lightPct: 0, poisonPct: 0,
               def: 0, defPct: 0, ias: 0, fcr: 0, frw: 0, crit: 0, leech: 0, mleech: 0, regen: 0, mregen: 0,
               resFire: 0, resCold: 0, resLight: 0, resPoison: 0, block: 0, thorns: 0, dodge: 0, minionPct: 0, mf: 0, gf: 0,
               skillsAll: 0, skillsCls: 0, lifeOnKill: 0, manaOnKill: 0, xpPct: 0, minDmg: 0, maxDmg: 0,
               fireDmg: 0, coldDmg: 0, lightDmg: 0, poisonDmg: 0, auraPct: 0, pierce: 0, manaShield: 0, revive: 0, reviveCdr: 0 };
    var wpn = h.equip.weapon, baseDef = 0;
    S.SLOT_KEYS.forEach(function (slot) {
      var it = h.equip[slot];
      if (!it) return;
      if (it.def) baseDef += it.def;
      if (it.block) st.block += it.block;
      it.aff.forEach(function (a) {
        if (a.k === 'skillsClass') { if (a.cls === h.cls) st.skillsCls += a.v; }
        else addStats(st, { [a.k]: a.v });
      });
    });
    h._setLg = S.setBonus ? S.setBonus(h, st, addStats) : null;   // 套裝加成
    h._styleLg = S.styleBonus && S.Legend ? S.styleBonus(h, st, addStats) : null;   // 流派加成
    h._st = st;                                   // 讓 slvl 先吃到裝備的技能加成
    // 被動技能
    S.CLASS_SKILLS[h.cls].forEach(function (id) {
      var sk = S.SKILLS[id], lv = S.slvl(h, id, st);
      if (lv && sk.type === 'passive') addStats(st, sk.stats, lv);
      if (lv && sk.revive) { st.revive += S.reviveSkill(lv).pct; st.reviveCdr += S.reviveSkill(lv).cdr; }   // 職業的復活技能
    });
    // 身上的增益、光環
    if (ent) ent.buffs.forEach(function (b) { if (b.stats) addStats(st, b.stats); });
    if (S.Legend) S.Legend.collect(h, st);
    var TR = S.CLASS_TRAITS && S.CLASS_TRAITS[h.cls], CAP = Object.assign({}, (TR && TR.cap) || {});   // 職業天性 (classstyle.js)
    if (TR && TR.add) addStats(st, TR.add);
    var PX = S.Para ? S.Para.stats(h, st, addStats, CAP) : null;                                     // 巔峰點 (paragon.js)
    st.str = Math.round(st.str); st.dex = Math.round(st.dex); st.vit = Math.round(st.vit); st.ene = Math.round(st.ene);
    st.lifeMax = Math.round((90 + st.vit * 3 + h.lvl * 4 + st.life) * (1 + st.lifePct / 100) * (TR && TR.life || 1));
    st.manaMax = Math.round((20 + st.ene * 2 + h.lvl * 1.5 + st.mana) * (1 + st.manaPct / 100));
    var main = C.main === 'dex' ? st.dex : st.str;
    var wmul = 1 + (main + st.wdmgPct + st.dmgPct) / 100;
    var wmin = wpn ? wpn.dmg[0] : 1, wmax = wpn ? wpn.dmg[1] : 3;
    st.wmin = Math.max(1, Math.round((wmin + st.minDmg) * wmul));
    st.wmax = Math.max(st.wmin, Math.round((wmax + st.maxDmg) * wmul));
    st.ranged = !!(wpn && wpn.ranged) || !!(TR && TR.ranged);
    st.reach = st.ranged ? 9 : ((TR && TR.reach) || 1.3) + (PX ? PX.reach : 0);
    st.aps = 1.5 * (wpn ? wpn.spd : 1) * (1 + st.ias / 100);
    st.castTime = 0.55 / (1 + st.fcr / 100);
    st.def = Math.round((baseDef + st.dex / 4 + st.def) * (1 + st.defPct / 100) * (TR && TR.def || 1) * (PX ? PX.defMul : 1));
    var pen = G.L && G.L.maze && S.Maze && h === G.hero ? S.Maze.pen(G.L) : S.DIFFS[h.diff].res;
    ['Fire', 'Cold', 'Light', 'Poison'].forEach(function (e) { st['res' + e] = Math.min(75, st['res' + e] + pen); });
    st.block = Math.min(CAP.block || 60, st.block);
    st.dodge = Math.min(CAP.dodge || 40, st.dodge);
    st.crit = Math.min(75, st.crit);
    st.speed = 4.5 * (1 + st.frw / (100 + st.frw * 0.5)) * (TR && TR.speed || 1);
    return st;
  };

  // ======================= 實體 =======================
  var nextId = 1;
  function Ent(o) {
    this.id = nextId++;
    this.buffs = [];
    this.vx = 0; this.vy = 0;
    this.cd = 0; this.cds = {};
    this.facing = 1; this.flash = 0; this.anim = 0;
    for (var k in o) this[k] = o[k];
  }
  S.Ent = Ent;
  Ent.prototype.buffSum = function (k) {
    var s = 0;
    for (var i = 0; i < this.buffs.length; i++) { var b = this.buffs[i]; if (b.deb && b.deb[k]) s += b.deb[k]; }
    return s;
  };
  Ent.prototype.has = function (kind) { for (var i = 0; i < this.buffs.length; i++) if (this.buffs[i].kind === kind) return this.buffs[i]; return null; };
  Ent.prototype.slowMul = function () {
    var s = 0;
    for (var i = 0; i < this.buffs.length; i++) { var b = this.buffs[i]; if (b.kind === 'chill') s = Math.max(s, b.v); if (b.deb && b.deb.slow) s = Math.max(s, b.deb.slow); }
    return 1 - Math.min(0.75, s / 100);
  };

  S.spawnMonster = function (L, type, x, y, opts) {
    opts = opts || {};
    var M = opts.def || S.MONSTERS[type], lv = (opts.mlvl || L.mlvl) + (opts.lvBonus || 0);
    var hp = S.monHp(lv) * M.hp, dmg = S.monDmg(lv) * M.dmg;
    if (!L.diff && lv <= 3 && !opts.boss) { var soft = [0.6, 0.7, 0.85][Math.max(0, lv - 1)]; hp *= soft; dmg *= [0.5, 0.65, 0.85][Math.max(0, lv - 1)]; }   // 新手前幾級的怪弱一點
    var DF = S.DIFFS[L.diff || 0];
    hp *= DF.hp; dmg *= DF.dmg;
    var e = new Ent({ kind: 'mon', side: 1, type: type, name: M.name, x: x, y: y, lvl: lv, sprite: M.sprite, pal: M.pal, scale: M.scale || 1,
                      ai: M.ai, elem: M.elem, speed: M.speed || 3, poison: M.poison, def: 5 + lv * 4,
                      res: { fire: 0, cold: 0, light: 0, poison: 0, magic: 0, phys: 0 }, xp: S.monXp(lv) * (M.xp || 1), home: { x: x, y: y } });
    if (M.elem) e.res[M.elem] = 50;
    var dr = 15 * L.diff;
    ['fire', 'cold', 'light', 'poison'].forEach(function (k) { e.res[k] += Math.floor(Math.random() * 20) + dr; });
    if (opts.elite === 'champion') { hp *= lv <= 3 ? 2 : 3; dmg *= 1.5; e.xp *= 3; e.champion = 1; e.name = '勇猛的 ' + e.name; e.speed *= 1.15; }
    if (opts.elite === 'unique') {
      hp *= 4; dmg *= 1.7; e.xp *= 5; e.unique = 1;
      e.name = S.UNIQUE_PREFIX[irnd(0, S.UNIQUE_PREFIX.length - 1)] + S.UNIQUE_SUFFIX[irnd(0, S.UNIQUE_SUFFIX.length - 1)] + '・' + M.name;
      var keys = Object.keys(S.ELITE_AFFIXES), n = 2 + L.diff;
      e.affixes = [];
      while (e.affixes.length < n) { var k = keys[irnd(0, keys.length - 1)]; if (e.affixes.indexOf(k) < 0) e.affixes.push(k); }
    }
    if (opts.minionOf) { e.affixes = opts.minionOf.affixes && opts.minionOf.affixes.slice(0, 1); hp *= 1.5; e.xp *= 1.5; e.uMinion = 1; }
    e.xp *= DF.xp;
    if (opts.boss) { e.boss = 1; e.xp *= 30; e.def *= 1.5; e.affixes = ['strong']; e.speed = 3; }
    (e.affixes || []).forEach(function (a) {
      var A = S.ELITE_AFFIXES[a];
      if (A.dmg) dmg *= A.dmg;
      if (A.speed) e.speed *= A.speed;
      if (A.def) e.def *= A.def;
      if (A.hp) hp *= A.hp;
      if (A.elem) { e.elem = A.elem; e.res[A.elem] = 75; }
      if (A.multi) e.multi = 1;
      if (A.tele) e.tele = 1;
      if (A.mburn) e.mburn = 1;
      if (A.leech) e.vamp = 1;
    });
    e.hp = e.maxHp = Math.round(hp);
    e.dmg = dmg;
    e.atkRate = M.ai === 'melee' || M.ai === 'charger' ? 1.4 : 2.2;
    L.ents.push(e);
    if (S.MonAI && !opts.boss) S.MonAI.assign(e);           // 每種怪自己的行為模式
    return e;
  };

  // 地圖上的出怪點：英雄靠近時才生成 (省效能)
  function populate(L) {
    if (!L.spawns) return;
    var me = G.me;
    L.spawns = L.spawns.filter(function (sp) {
      if (Math.abs(sp.x - me.x) > 26 || Math.abs(sp.y - me.y) > 20) return true;
      if (sp.boss) {
        var B = L.theme.boss;
        var b = S.spawnMonster(L, 'boss', sp.x + 0.5, sp.y + 0.5, { def: { name: B.name, sprite: B.sprite, pal: B.pal, hp: B.hp, dmg: B.dmg, ai: B.ai, elem: B.elem, scale: B.scale || 1.6, speed: 3, xp: 1 }, boss: 1, lvBonus: 2 });
        b.sleep = false;
        for (var m = 0; m < 4; m++) spawnNear(L, L.theme.mobs[m % 4], sp.x, sp.y, { elite: 'champion' });
        return false;
      }
      var leader = null;
      if (sp.elite === 'unique') leader = spawnNear(L, sp.type, sp.x, sp.y, { elite: 'unique', mlvl: sp.mlvl, lvBonus: sp.sideBoss ? 2 : 0 });
      if (sp.sideBoss && leader) {           // 支線區域之主
        leader.sideBoss = 1; leader.name = (L.areaName || '') + '之主・' + S.MONSTERS[sp.type].name;
        leader.maxHp = leader.hp = Math.round(leader.maxHp * 3); leader.dmg *= 1.3; leader.xp *= 3; leader.scale = (leader.scale || 1) * 1.45; leader.sleep = false;
      }
      var pk = (S.MONSTERS[sp.type] || {}).pack, pn = pk ? Math.max(1, Math.round(sp.n * pk)) : sp.n;   // 巨大、大型的怪一群少幾隻
      for (var i = 0; i < pn; i++) spawnNear(L, sp.type, sp.x, sp.y, leader ? { minionOf: leader, mlvl: sp.mlvl } : { elite: sp.elite, mlvl: sp.mlvl });
      return false;
    });
  }
  function spawnNear(L, type, x, y, opts) {
    for (var t = 0; t < 30; t++) {
      var px = x + irnd(-2, 2), py = y + irnd(-2, 2);
      if (!L.solid(px, py)) return S.spawnMonster(L, type, px + 0.5, py + 0.5, opts);
    }
    return S.spawnMonster(L, type, x + 0.5, y + 0.5, opts);
  }

  // ======================= 移動 =======================
  function tryMove(L, e, dx, dy) {
    var r = e.r || R;
    var nx = e.x + dx;
    if (!L.solid(nx + (dx > 0 ? r : -r), e.y - r * 0.8) && !L.solid(nx + (dx > 0 ? r : -r), e.y + r * 0.8)) e.x = nx;
    var ny = e.y + dy;
    if (!L.solid(e.x - r * 0.8, ny + (dy > 0 ? r : -r)) && !L.solid(e.x + r * 0.8, ny + (dy > 0 ? r : -r))) e.y = ny;
    if (dx) e.facing = dx > 0 ? 1 : -1;
  }
  function moveToward(L, e, tx, ty, speed, dt) {
    var dx = tx - e.x, dy = ty - e.y, d = Math.sqrt(dx * dx + dy * dy);
    if (d < 0.05) return true;
    var step = Math.min(d, speed * dt);
    tryMove(L, e, dx / d * step, dy / d * step);
    e.anim += dt * speed;
    return d <= step + 0.02;
  }

  // A* (8 方向，不切牆角)；回傳格子中心的路徑
  S.findPath = function (L, sx, sy, tx, ty, maxN) {
    sx = Math.floor(sx); sy = Math.floor(sy); tx = Math.floor(tx); ty = Math.floor(ty);
    if (L.solid(tx, ty)) return null;
    var w = L.w, start = sy * w + sx, goal = ty * w + tx;
    var g = new Map(), from = new Map(), open = [start], f = new Map();
    g.set(start, 0); f.set(start, 0);
    var n = 0;
    while (open.length && n++ < (maxN || 4000)) {
      var bi = 0;
      for (var i = 1; i < open.length; i++) if (f.get(open[i]) < f.get(open[bi])) bi = i;
      var cur = open[bi]; open.splice(bi, 1);
      if (cur === goal) {
        var path = [], c = cur;
        while (c !== start) { path.push({ x: c % w + 0.5, y: ((c / w) | 0) + 0.5 }); c = from.get(c); }
        return path.reverse();
      }
      var cx = cur % w, cy = (cur / w) | 0;
      for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        var nx = cx + dx, ny = cy + dy;
        if (L.solid(nx, ny)) continue;
        if (dx && dy && (L.solid(cx + dx, cy) || L.solid(cx, cy + dy))) continue;
        var nid = ny * w + nx, ng = g.get(cur) + (dx && dy ? 1.414 : 1);
        if (g.has(nid) && g.get(nid) <= ng) continue;
        g.set(nid, ng); from.set(nid, cur);
        f.set(nid, ng + Math.max(Math.abs(tx - nx), Math.abs(ty - ny)));
        if (open.indexOf(nid) < 0) open.push(nid);
      }
    }
    return null;
  };

  // 追英雄用的距離場 (以英雄為中心 BFS，半徑有限)
  function flowField(L) {
    var me = G.me, w = L.w, R0 = 22;
    var ox = Math.floor(me.x) - R0, oy = Math.floor(me.y) - R0, size = R0 * 2 + 1;
    var d = new Int16Array(size * size).fill(-1), q = [];
    var s = (Math.floor(me.y) - oy) * size + (Math.floor(me.x) - ox);
    d[s] = 0; q.push(s);
    for (var qi = 0; qi < q.length; qi++) {
      var i = q[qi], x = i % size, y = (i / size) | 0;
      for (var k = 0; k < 8; k++) {
        var dx = [1, -1, 0, 0, 1, 1, -1, -1][k], dy = [0, 0, 1, -1, 1, -1, 1, -1][k], nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
        var j = ny * size + nx;
        if (d[j] >= 0 || L.solid(nx + ox, ny + oy)) continue;
        if (dx && dy && (L.solid(x + dx + ox, y + oy) || L.solid(x + ox, y + dy + oy))) continue;
        d[j] = d[i] + 1; q.push(j);
      }
    }
    L.flow = { d: d, ox: ox, oy: oy, size: size };
  }
  // 沿距離場往英雄走一步的方向
  function flowDir(L, e) {
    var F = L.flow;
    if (!F) return null;
    var x = Math.floor(e.x) - F.ox, y = Math.floor(e.y) - F.oy;
    if (x < 0 || y < 0 || x >= F.size || y >= F.size) return null;
    var cur = F.d[y * F.size + x], best = null, bv = cur < 0 ? 9999 : cur;
    for (var k = 0; k < 8; k++) {
      var dx = [1, -1, 0, 0, 1, 1, -1, -1][k], dy = [0, 0, 1, -1, 1, -1, 1, -1][k], nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= F.size || ny >= F.size) continue;
      var v = F.d[ny * F.size + nx];
      if (v >= 0 && v < bv) { bv = v; best = { x: nx + F.ox + 0.5, y: ny + F.oy + 0.5 }; }
    }
    return best;
  }

  // ======================= 傷害 =======================
  // pk: { phys, fire, cold, light, poison, magic }   o: { crit, stun, knock, slow, leech, bleed, melee, ranged, src }
  S.hit = function (src, t, pk, o) {
    if (t.dead || t.kind === 'trap') return 0;
    o = o || {};
    var L = G.L, total = 0, isHero = t === G.me;
    if (isHero && (o.melee || o.ranged)) {
      var st = G.st;
      if (Math.random() * 100 < st.dodge) { S.text(t, '閃避', '#c0c0ff'); if (S.Legend) S.Legend.fire('dodge', { target: src }); return 0; }
      if (Math.random() * 100 < st.block) { S.text(t, '格擋', '#c0c0c0'); t.blockT = 0.2; if (S.Legend) S.Legend.fire('block', { target: src }); return 0; }
    }
    var critHit = o.crit && Math.random() * 100 < o.crit;
    var mul = (critHit ? 2 : 1) * (1 + (src && src.buffSum ? src.buffSum('dmg') / 100 : 0));
    var LR = src === G.me && G.st && G.st.lg ? G.st.lg.rules : null;
    if (LR && LR.berserk && G.me.maxHp) mul *= 1 + LR.berserk / 100 * (1 - G.me.hp / G.me.maxHp);
    var defMul = 1 + t.buffSum('def') / 100, resAdd = t.buffSum('res');
    for (var k in pk) {
      var v = pk[k] * mul;
      if (!v) continue;
      if (k === 'phys') {
        var def = (isHero ? G.st.def : t.def) * Math.max(0, defMul);
        var alvl = src ? (src.lvl || (src === G.me ? G.hero.lvl : 1)) : 1;
        v *= 1 - Math.min(0.75, def / (def + 40 + alvl * 12));
      } else if (k === 'poison' && !o.instantPoison) {
        var res0 = isHero ? G.st.resPoison : t.res.poison + resAdd;
        var dps = v * (1 - Math.min(isHero ? 75 : 95, res0) / 100) / 3;
        var old = t.has('poison');
        if (!old || old.dps < dps) { t.buffs = t.buffs.filter(function (b) { return b.kind !== 'poison'; }); t.buffs.push({ kind: 'poison', dps: dps, t: 3, src: src }); }
        continue;
      } else {
        var res = isHero ? G.st['res' + k[0].toUpperCase() + k.slice(1)] || 0 : (t.res[k] || 0) + resAdd;
        v *= 1 - Math.min(isHero ? 75 : 95, res) / 100;
        if (k === 'cold') addBuff(t, { kind: 'chill', v: isHero ? 30 : 40, t: 2 });
      }
      total += v;
    }
    if (o.slow) addBuff(t, { kind: 'chill', v: o.slow, t: 2.5 });
    total = Math.max(total > 0 ? 1 : 0, Math.round(total));
    if (!total) return 0;
    if (isHero && G.st.manaShield && t.mp > 0) {         // 能量護盾：一部分由法力承受
      var absorb = Math.min(t.mp, total * G.st.manaShield / 100);
      t.mp -= absorb; total -= Math.round(absorb);
    }
    t.hp -= total;
    t.flash = 0.12;
    S.text(t, (critHit ? '致命 ' : '') + total, isHero ? '#ff6060' : critHit ? '#ffb020' : o.color || '#ffffff', critHit);
    if (o.stun && !t.boss && !t.titan) addBuff(t, { kind: 'stun', t: o.stun * (t.unique || t.champion ? 0.5 : 1) });
    if (o.knock && !t.boss && !t.titan && src) { var d = dist(src, t) || 1; tryMove(L, t, (t.x - src.x) / d * 0.8, (t.y - src.y) / d * 0.8); }
    if (o.bleed) addBuff(t, { kind: 'poison', dps: total * 0.25, t: 4, bleed: 1 });
    if (src && !src.dead) {
      var lifeSteal = (o.leech || 0) + (src === G.me && (o.melee || o.ranged) ? G.st.leech : 0) + t.buffSum('leech');
      if (lifeSteal) src.hp = Math.min(src.maxHp, src.hp + total * lifeSteal / 100);
      if (src === G.me && (o.melee || o.ranged) && G.st.mleech) src.mp = Math.min(src.maxMp, src.mp + total * G.st.mleech / 100);
      if (src.vamp) src.hp = Math.min(src.maxHp, src.hp + total * 0.2);
      if (src.mburn && isHero) t.mp = Math.max(0, t.mp - total * 0.5);
      if (o.melee && isHero && G.st.thorns && src.kind === 'mon') S.hit(t, src, { phys: G.st.thorns * (1 + G.hero.lvl * 0.1) }, { color: '#c0ff60' });
    }
    if (LR && LR.execute && t.hp > 0 && t.kind === 'mon' && !t.boss && !t.titan && t.hp < t.maxHp * LR.execute / 100) { t.hp = 0; S.text(t, '處決', '#ff5040', true); }
    if (S.Legend && !o.proc) {
      if (src === G.me && t.kind === 'mon') { S.Legend.fire('hit', { target: t }); if (critHit) S.Legend.fire('crit', { target: t }); }
      else if (isHero && src) S.Legend.fire('struck', { target: src.kind === 'mon' ? src : null });
    }
    if (t.hp <= 0) kill(t, src);
    return total;
  };

  function addBuff(e, b) {
    if (e === G.me && G.hero && S.CLASS_TRAITS) {                // 鐵衛：不會被緩速，暈眩減半
      var T0 = S.CLASS_TRAITS[G.hero.cls];
      if (T0 && T0.steady) { if (b.kind === 'chill' || (b.deb && b.deb.slow)) return; if (b.kind === 'stun') b.t *= 0.5; }
    }
    if (b.kind === 'chill' || b.kind === 'stun') {
      var old = e.has(b.kind);
      if (old) { old.t = Math.max(old.t, b.t); old.v = Math.max(old.v || 0, b.v || 0); return; }
    }
    if (b.id) e.buffs = e.buffs.filter(function (x) { return x.id !== b.id; });
    e.buffs.push(b);
  }
  S.addBuff = addBuff;

  S.text = function (e, txt, color, big) {
    G.L.fx.push({ kind: 'text', x: e.x + rnd(-0.2, 0.2), y: e.y - 0.6, txt: String(txt), color: color, t: 0, dur: 0.9, big: big });
  };
  S.fx = function (o) { o.t = 0; G.L.fx.push(o); };
  function sound(name, e) {
    if (!S.Sound) return;
    var v = 1;
    if (e && G.me) v = clamp(1 - dist(e, G.me) / 16, 0, 1);
    if (v > 0.05) S.Sound.play(name, v);
  }
  S.sound = sound;

  // 主角要倒下之前先判定：低血觸發 (補血、時光倒流…) 和快捷列上的補血技能，救回來就不算死
  function lastChance(me) {
    me.hp = 0;
    if (S.Legend) S.Legend.fire('lowhp', {});
    if (me.hp >= 1) { S.text(me, '絕處逢生', '#60ff90', true); return true; }
    var h = G.hero, ids = (h.bar || []).filter(Boolean);
    for (var i = 0; i < ids.length; i++) {
      var sk = S.SKILLS[ids[i]]; if (!sk || sk.type !== 'heal' || !S.slvl(h, ids[i])) continue;
      var b0 = me.busy; me.busy = 0;
      if (!S.cast(ids[i], me.x, me.y)) me.busy = b0;
      if (me.hp >= 1) { S.text(me, '絕處逢生', '#60ff90', true); return true; }
    }
    me.hp = 0;
    if (S.tryRevive && S.tryRevive(me)) return true;   // 涅槃：裝備、套裝、職業技能的復活
    return false;
  }
  S.lastChance = lastChance;
  S.reviveSkill = function (lv) { return { pct: 14 + 2 * lv, cdr: Math.min(25, lv) }; };
  function kill(t, src) {
    if (t.dead) return;
    if (t === G.me) { if (lastChance(t)) return; t.hp = 0; t.dead = true; G.onHeroDeath(); return; }
    t.dead = true; t.deathT = 0.6;
    if (t.kind === 'mon') {
      sound(t.boss ? 'generalDeath' : 'death', t);
      var h = G.hero, lv = h.lvl, gain = t.xp * (1 + G.st.xpPct / 100);
      if (t.lvl < lv - 5) gain *= Math.max(0.05, 1 - (lv - 5 - t.lvl) * 0.15);
      S.gainXp(gain);
      if (G.st.lifeOnKill) G.me.hp = Math.min(G.me.maxHp, G.me.hp + G.st.lifeOnKill);
      if (G.st.manaOnKill) G.me.mp = Math.min(G.me.maxMp, G.me.mp + G.st.manaOnKill);
      dropLoot(t);
      if (S.Legend) S.Legend.fire('kill', { at: { x: t.x, y: t.y }, victim: t, victimType: t.type });
      if (t.affixes && t.affixes.indexOf('fire') >= 0) {     // 火焰強化：死亡時爆炸
        S.fx({ kind: 'ring', x: t.x, y: t.y, r: 2, color: '#ff7020', dur: 0.4 });
        if (dist(t, G.me) < 2) S.hit(t, G.me, { fire: t.dmg * 1.2 }, {});
      }
      if (S.Events) S.Events.onKill(t);
      if (t.boss) G.onBossKilled(t);
      if (t.sideBoss) { G.L.sideClear = 1; G.msg('征服了 ' + (G.L.areaName || '支線區域') + '！', '#ffd070'); if (G.onSideClear) G.onSideClear(G.L); }
      G.kills = (G.kills || 0) + 1;
    }
  }

  // ======================= 掉落 =======================
  function dropLoot(t) {
    var L = G.L, mf = G.st.mf, n = 0, bonus = 1;
    if (t.boss) { n = irnd(4, 6); bonus = 3; }
    else if (t.inferno === 2) {              // 煉獄魔物：必掉稀有，小機率傳奇 / 套裝
      n = irnd(4, 6); bonus = 3.5;
      var ri = Math.random();
      dropItem(L, t.x, t.y, S.makeItem(Math.max(1, L.mlvl || t.lvl), ri < 0.05 + 0.01 * L.diff ? 'unique' : ri < 0.11 + 0.02 * L.diff ? 'set' : 'rare', { cls: G.hero.cls, src: t }));
    }
    else if (t.inferno) { n = irnd(1, 2); bonus = 2; }
    else if (t.sideBoss) {                   // 區域之主：必掉稀有，10% 傳奇、10% 套裝
      n = irnd(3, 5); bonus = 3;
      var rs = Math.random();
      dropItem(L, t.x, t.y, S.makeItem(Math.max(1, L.mlvl || t.lvl), rs < 0.1 ? 'unique' : rs < 0.2 ? 'set' : 'rare', { cls: G.hero.cls, src: t }));
    }
    else if (t.unique) { n = irnd(2, 3); bonus = 2.2; }
    else if (t.champion) { n = irnd(1, 2); bonus = 1.6; }
    else if (Math.random() < 0.22) n = 1;
    bonus = (bonus || 1) + S.DIFFS[L.diff || 0].loot;
    for (var i = 0; i < n; i++) dropItem(L, t.x, t.y, S.makeItem(Math.max(1, L.mlvl || t.lvl), S.rollQuality(mf, bonus), { cls: G.hero.cls, src: t }));
    if (Math.random() < (t.boss ? 1 : 0.35)) dropGold(L, t.x, t.y, Math.round(t.lvl * rnd(2, 7) * (1 + G.st.gf / 100) * (t.boss ? 10 : t.inferno === 2 ? 6 : t.unique ? 3 : 1)));
    var rp = t.boss ? 0.6 : t.inferno === 2 || t.sideBoss ? 0.4 : t.unique ? 0.12 : t.champion ? 0.05 : t.inferno ? 0.04 : 0.015;   // 符石
    if (S.makeRune && Math.random() < rp) { dropItem(L, t.x, t.y, S.makeRune(S.rollRune(t.lvl))); if (t.boss && Math.random() < 0.5) dropItem(L, t.x, t.y, S.makeRune(S.rollRune(t.lvl + 6))); }
    var ep = t.boss ? 0.1 : t.inferno === 2 ? 0.08 : t.sideBoss ? 0.05 : t.unique ? 0.006 : t.champion ? 0.003 : 0.0008;   // 稀有藥水
    if (Math.random() < ep) { dropItem(L, t.x, t.y, S.makeElixir(Math.random() < 0.5 ? 'skill' : 'stat')); sound('loot_set', G.me); }
    if (Math.random() < 0.1) dropItem(L, t.x, t.y, { id: S.newId(), potion: Math.random() < 0.6 ? 'hp' : 'mp', aff: [], q: 'normal' });
  }
  // 掉落位置：跟掉落點同一層高度、中間沒有牆或峭壁 (不然會掉到走不到的高台上)；找不到就放在原地或最近的空地
  function clearLine(L, x0, y0, x1, y1) {
    var n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 0.25);
    for (var i = 1; i <= n; i++) if (L.solid(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n)) return false;
    return true;
  }
  function dropItem(L, x, y, it) {
    var hg = L.hgt, hAt = function (px, py) { return hg ? hg[Math.floor(py) * L.w + Math.floor(px)] : 0; }, spot = null;
    if (L.solid(x, y)) {                                   // 掉落點本身在牆裡 (飛行怪、大型怪)：找最近的空地
      for (var r = 1; r <= 6 && !spot; r++) for (var dy = -r; dy <= r && !spot; dy++) for (var dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        if (!L.solid(x + dx, y + dy)) { spot = { x: Math.floor(x + dx) + 0.5, y: Math.floor(y + dy) + 0.5 }; break; }
      }
      if (spot) { x = spot.x; y = spot.y; spot = null; }
    }
    var h0 = hAt(x, y);
    for (var t = 0; t < 16; t++) {
      var px = x + rnd(-1.2, 1.2), py = y + rnd(-1.2, 1.2);
      if (!L.solid(px, py) && hAt(px, py) === h0 && clearLine(L, x, y, px, py)) { spot = { x: px, y: py }; break; }
    }
    if (!spot) spot = { x: x, y: y };
    L.items.push({ it: it, x: spot.x, y: spot.y });
    if (!it.potion && it.q !== 'normal') sound('loot_' + it.q, G.me);
  }
  function dropGold(L, x, y, n) { L.items.push({ gold: n, x: x + rnd(-0.8, 0.8), y: y + rnd(-0.8, 0.8) }); }
  S.dropItem = dropItem; S.dropGold = dropGold;

  // ======================= 經驗 / 升級 =======================
  S.gainXp = function (x) {
    var h = G.hero;
    if (h.lvl >= 99) { if (S.Para) { S.Para.gain(h, x); G.refresh(); } return; }
    h.xp += Math.round(x);
    while (h.xp >= S.xpNeed(h.lvl) && h.lvl < 99) {
      h.xp -= S.xpNeed(h.lvl);
      h.lvl++;
      h.statPts += 5; h.skillPts += S.SKILL_PER_LVL;
      G.refresh();
      G.me.hp = G.me.maxHp; G.me.mp = G.me.maxMp;
      sound('levelup');
      S.fx({ kind: 'ring', x: G.me.x, y: G.me.y, r: 2.5, color: '#f8e060', dur: 0.8 });
      G.msg('升到 ' + h.lvl + ' 級！獲得 5 能力點、' + S.SKILL_PER_LVL + ' 技能點', '#f8e060');
    }
    if (h.lvl >= 99 && h.xp > 0 && S.Para) { var rest = h.xp; h.xp = 0; S.Para.gain(h, rest); }   // 剛好升到 99：多的經驗算巔峰
  };

  // ======================= 技能施放 =======================
  // 武器傷害 (骰一次)
  function weaponRoll() { var st = G.st; return rnd(st.wmin, st.wmax); }
  function elemAdd(pk) {
    var st = G.st;
    if (st.fireDmg) pk.fire = (pk.fire || 0) + st.fireDmg;
    if (st.coldDmg) pk.cold = (pk.cold || 0) + st.coldDmg;
    if (st.lightDmg) pk.light = (pk.light || 0) + rnd(0, st.lightDmg * 2);
    if (st.poisonDmg) pk.poison = (pk.poison || 0) + st.poisonDmg;
    return pk;
  }
  function elemMul(elem) {
    var st = G.st;
    return 1 + (st.dmgPct + st.spellPct + (st[elem + 'Pct'] || 0)) / 100;
  }
  // 武器技能的封包
  function weaponPacket(sk, lv) {
    var h = G.hero, pct = sk ? (sk.pct || 0) + (lv - 1) * (sk.pct > 0 ? 12 : 8) : 0;
    var syn = sk ? synergy(h, sk) : 1;
    var pk = elemAdd({ phys: weaponRoll() * (1 + pct / 100) * syn });
    if (sk && sk.elem) for (var k in sk.elem) pk[k] = (pk[k] || 0) + sk.elem[k] * (1 + 0.15 * h.lvl) * (1 + 0.12 * (lv - 1)) * elemMul(k) * syn;
    return S.Legend ? S.Legend.packet(pk) : pk;
  }
  // 法術封包
  function spellPacket(sk, lv, base, elem, weapon) {
    var h = G.hero, syn = synergy(h, sk), pk = {};
    if (weapon) pk.phys = weaponRoll() * (base / 10) * (1 + 0.1 * (lv - 1)) * syn;
    else pk[elem] = base * S.spellPower(h.lvl) * (1 + 0.14 * (lv - 1)) * syn * elemMul(elem) * rnd(0.85, 1.15);
    if (weapon && elem !== 'phys') pk[elem] = pk.phys, delete pk.phys;
    return pk;
  }
  S.weaponPacket = weaponPacket;

  function enemiesOf(side) { return G.L.ents.filter(function (e) { return !e.dead && e.side !== side && e.kind !== 'trap' && e.kind !== 'npc'; }); }
  function nearestEnemy(from, side, maxD, x, y) {
    var best = null, bd = maxD || 99;
    var px = x != null ? x : from.x, py = y != null ? y : from.y;
    G.L.ents.forEach(function (e) {
      if (e.dead || e.side === side || e.kind === 'trap') return;
      var d = Math.hypot(e.x - px, e.y - py);
      if (d < bd) { bd = d; best = e; }
    });
    return best;
  }
  S.nearestEnemy = nearestEnemy;

  // 發射投射物
  function shoot(src, tx, ty, o) {
    var count = o.count || 1, spread = o.spread || 0.15;
    var base = Math.atan2(ty - src.y, tx - src.x);
    for (var i = 0; i < count; i++) {
      var a = base + (i - (count - 1) / 2) * spread, sp = o.speed || 11;
      G.L.projs.push({ x: src.x + Math.cos(a) * 0.3, y: src.y + Math.sin(a) * 0.3, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, side: src.side, src: src,
                       pk: o.pk, o: o.o || {}, pierce: o.pierce, explode: o.explode, chain: o.chain, homing: o.homing, life: o.life || 1.6,
                       color: o.color || '#f0f0f0', kind: o.kind || 'bolt', hitSet: [], packet: o.packetFn, life0: o.life || 1.6,
                       style: o.style || (src === G.me && S.CLASS_TRAITS ? (S.CLASS_TRAITS[G.hero.cls] || {}).proj : null), age: 0,
                       terr: S.Terrain ? S.Terrain.guess(src, o) : null, h0: S.Terrain ? S.Terrain.h(G.L, src.x, src.y) : 0 });   // 地形規則 (terrain.js)
    }
  }
  S.shoot = shoot;

  function areaAt(x, y, o) {
    G.L.areas.push({ x: x, y: y, r: o.r, side: o.side, src: o.src, pkFn: o.pkFn, o: o.o || {}, delay: o.delay || 0, dur: o.dur || 0, tick: 0,
                     color: o.color, t: 0, once: !o.dur, fire: o.fire, warn: o.warn });
  }
  S.areaAt = areaAt;
  S.moveToward = moveToward;
  // 閃現的落點：要是空地，而且從那裡走得回原本的地方 (不會被困在封閉的高台或牆裡的空洞)；不行就沿著來的方向往回找
  S.blinkLand = function (L, me, x, y, ang) {
    var a = ang != null ? ang : Math.atan2(y - me.y, x - me.x), d = Math.hypot(x - me.x, y - me.y);
    for (var back = 0; back <= d; back += 0.35) {
      var nx = x - Math.cos(a) * back, ny = y - Math.sin(a) * back;
      if (L.solid(nx, ny)) continue;
      if (Math.hypot(nx - me.x, ny - me.y) < 1.2) return { x: nx, y: ny };
      var p = S.findPath(L, nx, ny, me.x, me.y, 6000);
      if (p && p.length) return { x: nx, y: ny };
    }
    return null;
  }; S.tryMove = tryMove; S.baseMonAI = monsterAI;   // 怪物行為模式 (monai.js) 用
  function nova(src, r, pkFn, o, color) {
    S.fx({ kind: 'ring', x: src.x, y: src.y, r: r, color: color, dur: 0.35 });
    enemiesOf(src.side).forEach(function (e) { if (dist(e, src) <= r && G.L.los(src.x, src.y, e.x, e.y) && (!S.Terrain || S.Terrain.sameLevel(src, e))) S.hit(src, e, pkFn(), o); });   // 地波：不上下峭壁
  }

  // 主動技能：回傳 true 表示有施放
  S.cast = function (id, tx, ty, target) {
    var me = G.me, h = G.hero, st = G.st, sk = S.SKILLS[id];
    if (!sk || me.dead || me.busy > 0) return false;
    var lv = S.slvl(h, id);
    if (!lv) return false;
    if (sk.type === 'passive') return false;
    if (sk.type === 'aura') {                           // 光環：切換
      h.aura = h.aura === id ? null : id;
      G.msg(h.aura ? '啟動光環：' + sk.name : '關閉光環', S.ELEM_COLOR.magic);
      sound('rally', me);
      G.refresh();
      return true;
    }
    var mp = Math.round((sk.mp || 0) + Math.floor(lv / 4));
    if (me.mp < mp) { G.msg('法力不足', '#6080ff'); return false; }
    if (sk.cd && (me.cds[id] || 0) > 0) return false;
    var isMelee = sk.type === 'melee';
    if (isMelee) {                                      // 近戰：要先走到目標旁邊
      target = target || nearestEnemy(me, 0, 1.6, tx, ty);
      if (!target || dist(me, target) > (st.ranged ? 1.3 : st.reach) + 0.2 + (target.scale || 1) * 0.3) { G.pending = { id: id, target: target, x: tx, y: ty }; return false; }
    }
    me.mp -= mp;
    if (sk.cd) me.cds[id] = sk.cd;
    var dx = tx - me.x; if (Math.abs(dx) > 0.05) me.facing = dx > 0 ? 1 : -1;
    var color = S.ELEM_COLOR[sk.elem && typeof sk.elem === 'string' ? sk.elem : 'phys'];
    var crit = st.crit + (sk.crit || 0);
    switch (sk.type) {
      case 'melee': {
        me.busy = 1 / st.aps; me.atkAnim = 0.25; me.atkKind = 'melee';
        var tg = target, hits = sk.hits || 1;
        for (var i = 0; i < hits; i++) {
          var victims = sk.aoe ? enemiesOf(0).filter(function (e) { return dist(e, tg) <= sk.aoe; }) : [tg];
          victims.forEach(function (v) { S.hit(me, v, weaponPacket(sk, lv), { crit: crit, stun: sk.stun, knock: sk.knock && i === hits - 1, leech: sk.leech, bleed: sk.bleed, melee: 1 }); });
        }
        if (sk.debuff) addBuff(tg, { id: id, deb: sk.debuff, t: 6 });
        if (sk.aoe) S.fx({ kind: 'ring', x: tg.x, y: tg.y, r: sk.aoe, color: '#f0e0a0', dur: 0.25 });
        sound(hits > 1 ? 'skillPhys' : 'hit', me);
        break;
      }
      case 'spin': {
        me.busy = 1 / st.aps * 1.2; me.atkAnim = 0.3; me.atkKind = 'melee';
        for (var s2 = 0; s2 < (sk.hits || 1); s2++) nova(me, sk.radius, function () { return weaponPacket(sk, lv); }, { crit: crit, stun: sk.stun, melee: 1 }, '#f0f0d0');
        sound('skillPhys', me);
        break;
      }
      case 'shot': {
        me.busy = 1 / st.aps; me.atkAnim = 0.2; me.atkKind = 'ranged';
        var cnt = (sk.count || 1) + (sk.per ? Math.floor((lv - 1) / sk.per) : 0);
        var volley = sk.volley || 1, el = sk.elem ? Object.keys(sk.elem)[0] : 'phys';
        for (var vi = 0; vi < volley; vi++) {
          (function (delay) {
            G.later(delay, function () {
              shoot(me, tx + rnd(-0.2, 0.2) * vi, ty + rnd(-0.2, 0.2) * vi, {
                count: cnt, spread: sk.spread || 0.15, speed: sk.speed || 14, kind: 'arrow', color: S.ELEM_COLOR[el], terr: S.Terrain && S.Terrain.ofSkill(sk),
                pierce: sk.pierce || Math.random() * 100 < st.pierce, explode: sk.explode, chain: sk.chain, homing: sk.homing,
                packetFn: function () { return weaponPacket(sk, lv); },
                o: { crit: crit, slow: sk.slow, knock: sk.knock, ranged: 1 }
              });
            });
          })(vi * 0.12);
        }
        sound('arrow', me);
        break;
      }
      case 'bolt': {
        me.busy = st.castTime;
        var n2 = (sk.count || 1) + (sk.per ? Math.floor((lv - 1) / sk.per) : 0);
        shoot(me, tx, ty, { count: n2, spread: sk.spread || 0.15, speed: sk.speed || 10, color: color, pierce: sk.pierce, explode: sk.explode, terr: S.Terrain && S.Terrain.ofSkill(sk),
                            chain: sk.chain, homing: sk.homing, kind: sk.elem === 'light' ? 'spark' : 'bolt',
                            packetFn: function () { return spellPacket(sk, lv, sk.base, sk.elem); }, o: { slow: sk.slow, stun: sk.stun } });
        sound(sk.elem === 'fire' ? 'tac_fire' : 'magic', me);
        break;
      }
      case 'nova': {
        me.busy = st.castTime;
        nova(me, sk.radius, function () { return spellPacket(sk, lv, sk.base, sk.elem, sk.weapon); }, { stun: sk.stun, slow: sk.slow }, color);
        sound(sk.elem === 'light' ? 'tac_thunder' : 'skillMagic', me);
        break;
      }
      case 'area': {
        me.busy = st.castTime;
        if (Math.hypot(tx - me.x, ty - me.y) > 12) { var a0 = Math.atan2(ty - me.y, tx - me.x); tx = me.x + Math.cos(a0) * 12; ty = me.y + Math.sin(a0) * 12; }
        areaAt(tx, ty, { r: sk.radius, side: 0, src: me, delay: sk.delay, dur: sk.dur, color: color, fire: sk.burn,
                         pkFn: function () { var p = spellPacket(sk, lv, sk.base, sk.elem, sk.weapon); if (sk.dur) for (var k in p) p[k] *= 0.5; return p; },
                         o: { slow: sk.slow, stun: sk.stun } });
        sound('skillMagic', me);
        break;
      }
      case 'buff': {
        me.busy = st.castTime;
        var vals = sk.stats ? S.buffVals(sk, lv) : null, b = { id: id, name: sk.name, stats: vals, t: sk.dur, max: sk.dur, storm: sk.storm ? { lv: lv, sk: sk, cd: 0 } : null };
        addBuff(me, b);
        if (sk.party) G.L.ents.forEach(function (e) { if (e.kind === 'minion' && !e.dead) addBuff(e, { id: id, stats: vals, t: sk.dur }); });
        S.fx({ kind: 'ring', x: me.x, y: me.y, r: sk.party ? 5 : 1.2, color: '#f8d060', dur: 0.5 });
        sound('rally', me);
        G.refresh();
        break;
      }
      case 'curse': {
        me.busy = st.castTime;
        var deb = {};
        for (var dk in sk.debuff) deb[dk] = sk.debuff[dk] * (dk === 'stun' ? 1 : 1 + 0.04 * (lv - 1));
        if (deb.slow) deb.slow = Math.min(70, deb.slow);
        if (deb.res) deb.res = Math.max(-75, deb.res);
        S.fx({ kind: 'ring', x: tx, y: ty, r: sk.radius + 0.1 * lv, color: '#c060ff', dur: 0.5 });
        enemiesOf(0).forEach(function (e) {
          if (Math.hypot(e.x - tx, e.y - ty) > sk.radius + 0.1 * lv) return;
          if (deb.stun) addBuff(e, { kind: 'stun', t: e.boss || e.titan ? 0 : deb.stun });
          addBuff(e, { id: 'curse', curse: sk.name, deb: deb, t: sk.dur + lv * 0.5 });
        });
        sound('magic', me);
        break;
      }
      case 'heal': {
        me.busy = st.castTime;
        var amt = (sk.pct + sk.per * (lv - 1)) / 100;
        var party = [me].concat(sk.party ? G.L.ents.filter(function (e) { return e.kind === 'minion' && !e.dead && dist(e, me) < sk.party; }) : []);
        party.forEach(function (e) {
          var hv = Math.round(e.maxHp * amt);
          e.hp = Math.min(e.maxHp, e.hp + hv);
          if (sk.cleanse) e.buffs = e.buffs.filter(function (b) { return b.kind !== 'poison' && b.kind !== 'chill' && b.kind !== 'stun' && !b.deb; });
          S.text(e, '+' + hv, '#60ff90');
        });
        S.fx({ kind: 'ring', x: me.x, y: me.y, r: sk.party ? 4 : 1, color: '#60ff90', dur: 0.5 });
        sound('heal', me);
        break;
      }
      case 'summon': {
        me.busy = st.castTime;
        var max = Math.min(sk.max || 1, (sk.count || 1) + (sk.per ? Math.floor((lv - 1) / sk.per) : 0));
        var mine = G.L.ents.filter(function (e) { return e.kind === 'minion' && e.skill === id && !e.dead; });
        var nNew = sk.dur ? max : Math.max(1, max - mine.length);
        if (!sk.dur && mine.length >= max) { mine[0].dead = true; mine[0].deathT = 0.3; nNew = 1; }
        for (var si = 0; si < nNew; si++) S.summon(sk, lv, tx + rnd(-1, 1), ty + rnd(-1, 1));
        sound('summon', me);
        break;
      }
      case 'dash': {
        var range = sk.range || 8, ang = Math.atan2(ty - me.y, tx - me.x), d0 = Math.min(range, Math.hypot(tx - me.x, ty - me.y));
        var ex = me.x, ey = me.y;
        for (var step = 0; step < d0; step += 0.25) {
          var nx = me.x + Math.cos(ang) * step, ny = me.y + Math.sin(ang) * step;
          if (G.L.solid(nx, ny) || (!sk.blink && G.L.solid(nx + R, ny) ) || (!sk.blink && G.L.solid(nx, ny + R))) { if (!sk.blink) break; else continue; }
          ex = nx; ey = ny;
        }
        if (sk.blink && G.L.solid(tx, ty) && G.L.solid(ex, ey)) { me.mp += mp; return false; }
        if (sk.blink && !G.L.solid(tx, ty) && d0 <= range) { ex = tx; ey = ty; }
        if (sk.blink) {                         // 閃現：飛越牆壁和高低差，但不會落在走不出去的地方
          var land = S.blinkLand(G.L, me, ex, ey, ang);
          if (!land) { me.mp += mp; return false; }
          ex = land.x; ey = land.y;
        }
        S.fx({ kind: 'line', x: me.x, y: me.y, x2: ex, y2: ey, color: sk.blink ? '#a0c0ff' : '#f0e0a0', dur: 0.25 });
        me.x = ex; me.y = ey; me.path = null;
        me.busy = sk.blink ? st.castTime : 0.3;
        if (!sk.blink) {
          var r2 = sk.aoe || 1.4;
          enemiesOf(0).forEach(function (e) {
            if (dist(e, me) <= r2) S.hit(me, e, weaponPacket(sk, lv), { crit: crit, stun: sk.stun, knock: sk.knock, melee: 1 });
          });
          S.fx({ kind: 'ring', x: me.x, y: me.y, r: r2, color: '#f0e0a0', dur: 0.3 });
          sound('skillPhys', me);
        } else sound('magic', me);
        break;
      }
      case 'trap': {
        me.busy = st.castTime;
        var traps = G.L.ents.filter(function (e) { return e.kind === 'trap' && e.skill === id && !e.dead; });
        if (traps.length >= sk.max + ((S.CLASS_TRAITS[h.cls] || {}).trapMax || 0)) traps[0].dead = true;
        var px = tx, py = ty;
        if (G.L.solid(px, py) || Math.hypot(px - me.x, py - me.y) > 8) { px = me.x; py = me.y; }
        G.L.ents.push(new Ent({ kind: 'trap', side: 0, skill: id, sk: sk, lv: lv, x: px, y: py, t: sk.dur + lv * 0.3, cd: 0.3, hp: 1, maxHp: 1, mine: sk.mine }));
        sound('chest', me);
        break;
      }
    }
    if (sk.type !== 'melee' && sk.type !== 'shot' && sk.type !== 'spin') {
      me.atkAnim = 0.3; me.atkKind = sk.type === 'dash' ? 'melee' : 'cast';
      var ce = sk.elem && typeof sk.elem === 'string' ? sk.elem : sk.shot ? sk.shot.elem : sk.storm ? sk.storm.elem : null;
      me.castColor = ce ? S.ELEM_COLOR[ce] : sk.type === 'heal' ? '#80f080' : sk.type === 'curse' ? '#c060ff' : sk.type === 'summon' ? '#a0a0c0' : '#f0d070';
    }
    return true;
  };

  // 基本攻擊
  S.attack = function (target, tx, ty) {
    var me = G.me, st = G.st;
    if (me.busy > 0 || me.dead) return false;
    me.busy = 1 / st.aps; me.atkAnim = st.ranged ? 0.2 : 0.25; me.atkKind = st.ranged ? 'ranged' : 'melee';
    var dx = (target ? target.x : tx) - me.x; if (Math.abs(dx) > 0.05) me.facing = dx > 0 ? 1 : -1;
    if (st.ranged) {
      shoot(me, target ? target.x : tx, target ? target.y : ty, { speed: 14, kind: 'arrow', pierce: Math.random() * 100 < st.pierce,
        packetFn: function () { return weaponPacket(null, 1); }, o: { crit: st.crit, ranged: 1 } });
      sound('arrow', me);
    } else if (target) {
      S.hit(me, target, weaponPacket(null, 1), { crit: st.crit, melee: 1 });
      sound('hit', me);
    }
    return true;
  };

  S.summon = function (sk, lv, x, y) {
    var M = S.MINIONS[sk.minion], h = G.hero, st = G.st, me = G.me;
    if (G.L.solid(x, y)) { x = me.x; y = me.y; }
    var mul = (1 + st.minionPct / 100) * synergy(h, sk);
    var hp = 30 * (1 + 0.3 * h.lvl) * Math.pow(1.03, h.lvl) * M.hp * (sk.hp || 1) * (1 + 0.1 * (lv - 1)) * mul;
    var dmg = (3 + 1.3 * h.lvl) * Math.pow(1.025, h.lvl) * M.dmg * (sk.dmg || 1) * (1 + 0.12 * (lv - 1)) * mul;
    var e = new Ent({ kind: 'minion', side: 0, skill: sk.id, name: M.name, x: x, y: y, sprite: M.sprite, pal: M.pal, scale: M.scale || 1,
                      ai: M.ai, elem: M.elem, speed: M.fast ? 5 : 4, hp: hp, maxHp: hp, dmg: dmg, def: 10 + h.lvl * 5, lvl: h.lvl,
                      res: { fire: 20, cold: 20, light: 20, poison: 20, magic: 0, phys: 0 }, atkRate: M.ai === 'melee' ? 1.1 : 1.8,
                      taunt: M.taunt, poison: M.poison, leech: M.leech, life: sk.dur || 0 });
    G.L.ents.push(e);
    S.fx({ kind: 'ring', x: x, y: y, r: 0.8, color: '#c0a0ff', dur: 0.4 });
    return e;
  };

  // ======================= 每一幀 =======================
  G.later = function (t, fn) { (G.timers = G.timers || []).push({ t: t, fn: fn }); };

  G.update = function (dt) {
    var L = G.L, me = G.me, st = G.st;
    if (!L || !me) return;
    G.time = (G.time || 0) + dt;
    if (G.timers && G.timers.length) {
      G.timers = G.timers.filter(function (tm) { tm.t -= dt; if (tm.t <= 0) { tm.fn(); return false; } return true; });
    }
    if (!L.town) populate(L);
    if (S.Events) S.Events.update(L, dt);
    if (L.titan && S.Titan) S.Titan.update(L, dt);
    if (L.maze && S.Maze) S.Maze.update(L, dt);
    L.flowT = (L.flowT || 0) - dt;
    if (L.flowT <= 0) { L.flowT = 0.35; flowField(L); }
    updateHero(dt);
    var aura = G.hero.aura && S.SKILLS[G.hero.aura], auraLv = aura ? S.slvl(G.hero, aura.id) : 0;
    G.auraT = (G.auraT || 0) - dt;
    var auraTick = G.auraT <= 0;
    if (auraTick) G.auraT = 0.5;
    for (var i = 0; i < L.ents.length; i++) {
      var e = L.ents[i];
      if (e.dead) { e.deathT -= dt; continue; }
      updateBuffs(e, dt);
      if (e.dead || e === me) continue;
      if (e.kind === 'mon') { if (e.titan) S.Titan.ai(L, e, dt); else if (S.MonAI && e.pat) S.MonAI.ai(L, e, dt); else monsterAI(L, e, dt); }
      else if (e.kind === 'minion') minionAI(L, e, dt);
      else if (e.kind === 'trap') trapAI(L, e, dt);
      if (aura && auraTick && e.kind === 'mon' && aura.dps && dist(e, me) <= aura.radius) {
        var pk = {};
        for (var k in aura.dps) pk[k] = aura.dps[k] * S.spellPower(G.hero.lvl) * (1 + 0.16 * (auraLv - 1)) * 0.5 * elemMul(k) * (1 + st.auraPct / 100) * synergy(G.hero, aura);
        S.hit(me, e, pk, {});
      }
    }
    if (aura && auraTick && aura.dps) S.fx({ kind: 'ring', x: me.x, y: me.y, r: aura.radius, color: S.ELEM_COLOR[Object.keys(aura.dps)[0]], dur: 0.3, faint: 1 });
    // 光環與群體增益：套到身邊的召喚物
    if (auraTick && aura && aura.stats) {
      var vals = S.buffVals(aura, auraLv, 1 + st.auraPct / 100);
      L.ents.forEach(function (e) { if (e.kind === 'minion' && !e.dead && dist(e, me) <= aura.radius) addBuff(e, { id: 'aura', stats: vals, t: 0.8 }); });
    }
    separate(L);
    L.ents = L.ents.filter(function (e) { return !e.dead || e.deathT > 0 || e === me; });
    updateProjs(L, dt);
    updateAreas(L, dt);
    L.fx = L.fx.filter(function (f) { f.t += dt; return f.t < f.dur; });
    updateFog(L);
    pickupNearby(L);
  };

  function updateBuffs(e, dt) {
    var changed = false;
    for (var i = e.buffs.length - 1; i >= 0; i--) {
      var b = e.buffs[i];
      b.t -= dt;
      if (b.kind === 'poison') {
        e.hp -= b.dps * dt;
        b.acc = (b.acc || 0) + b.dps * dt;
        if (b.acc >= 1 && Math.random() < dt * 3) { S.text(e, Math.round(b.acc), b.bleed ? '#ff5050' : '#80e040'); b.acc = 0; }
        if (e.hp <= 0) { kill(e, b.src); return; }
      }
      if (b.storm && e === G.me) {
        b.storm.cd -= dt;
        if (b.storm.cd <= 0) {
          b.storm.cd = b.storm.sk.storm.rate;
          var tg = nearestEnemy(e, 0, b.storm.sk.storm.radius);
          if (tg) {
            var se = b.storm.sk.storm.elem || 'light';
            S.fx({ kind: 'line', x: tg.x, y: tg.y - 6, x2: tg.x, y2: tg.y, color: S.ELEM_COLOR[se], dur: 0.2, bolt: 1 });
            S.hit(e, tg, spellPacket(b.storm.sk, b.storm.lv, b.storm.sk.storm.base, se), {});
            sound(se === 'light' ? 'tac_thunder' : 'magic', tg);
          }
        }
      }
      if (b.t <= 0) { e.buffs.splice(i, 1); if (b.stats) changed = true; }
    }
    if (changed && e === G.me) G.refresh();
    if (e.kind === 'minion' && e.life) { e.life -= dt; if (e.life <= 0) { e.dead = true; e.deathT = 0.3; } }
    var regen = e.buffs.reduce(function (s, b) { return s + (b.stats && b.stats.regen || 0); }, 0);
    if (regen && e !== G.me) e.hp = Math.min(e.maxHp, e.hp + regen * dt * (1 + (e.lvl || 1) * 0.1));
  }

  function updateHero(dt) {
    var me = G.me, st = G.st, L = G.L;
    if (me.dead) return;
    me.flash = Math.max(0, me.flash - dt);
    me.atkAnim = Math.max(0, (me.atkAnim || 0) - dt);
    me.busy = Math.max(0, (me.busy || 0) - dt);
    for (var k in me.cds) me.cds[k] = Math.max(0, me.cds[k] - dt);
    // 回復：生命、法力
    me.hp = Math.min(me.maxHp, me.hp + (st.regen * (1 + G.hero.lvl * 0.1) + (L.town ? me.maxHp * 0.2 : 0)) * dt);
    me.mp = Math.min(me.maxMp, me.mp + (me.maxMp * 0.02 * (1 + st.mregen / 100) + (L.town ? me.maxMp * 0.2 : 0)) * dt);
    if (me.has('stun')) return;
    var spd = st.speed * me.slowMul();
    if (S.CS) spd = S.CS.move(me, spd, dt);                   // 職業移動方式：閃現、瞬移、衝鋒的速度
    // 等著要打的目標 / 施放的技能
    var P = G.pending;
    if (P && P.target && !P.target.dead) {
      var mr = S.CS ? S.CS.reach(me, st, P) : st.reach;
      var reach = (P.id ? (S.SKILLS[P.id].type === 'melee' ? (st.ranged ? 1.3 : st.reach) : 9) : P.melee ? mr : st.ranged ? 9 : mr) + (P.target.scale || 1) * 0.3;
      if (dist(me, P.target) <= reach && (st.ranged && !P.id ? L.los(me.x, me.y, P.target.x, P.target.y) : true)) {
        me.path = null;
        if (me.busy <= 0) {
          var ok = P.id ? S.cast(P.id, P.target.x, P.target.y, P.target) : S.attack(P.target);
          if (ok && !G.holding) G.pending = P.keep ? P : null;
        }
        return;
      }
      if (!me.path || (G.pathT = (G.pathT || 0) - dt) <= 0) { G.pathT = 0.25; me.path = S.findPath(L, me.x, me.y, P.target.x, P.target.y, 3000); }
    } else if (P && P.target) G.pending = null;
    if (P && P.obj) {
      if (dist(me, P.obj) <= 1.3) { me.path = null; G.pending = null; G.interact(P.obj); return; }
    }
    if (P && P.item) {
      if (dist(me, P.item) <= 1.0) { me.path = null; G.pending = null; G.pickup(P.item); return; }
    }
    if (me.path && me.path.length && me.busy <= 0) {
      var n = me.path[0];
      if (P && P.target && dist(me, P.target) < 1.6 && me.path.length <= 1) { me.path = null; return; }
      if (moveToward(L, me, n.x, n.y, spd, dt)) me.path.shift();
      if (me.path && !me.path.length) me.path = null;
    }
  }

  function targetsFor(side) {
    return G.L.ents.filter(function (e) { return !e.dead && e.side !== side && e.kind !== 'trap'; });
  }

  function monsterAI(L, e, dt) {
    e.flash = Math.max(0, e.flash - dt);
    e.cd = Math.max(0, e.cd - dt);
    e.atkAnim = Math.max(0, (e.atkAnim || 0) - dt);
    if (e.has('stun')) return;
    if (e.fearT > 0) {                       // 恐懼：往英雄的反方向逃
      e.fearT -= dt; e.awake = true;
      var fa = Math.atan2(e.y - G.me.y, e.x - G.me.x);
      moveToward(L, e, e.x + Math.cos(fa) * 3, e.y + Math.sin(fa) * 3, e.speed * e.slowMul() * 0.9, dt);
      return;
    }
    var me = G.me, spd = e.speed * e.slowMul();
    // 選目標：英雄或召喚物 (嘲諷的優先)
    var tgt = null, td = 99;
    if (!me.dead) { tgt = me; td = dist(e, me); }
    L.ents.forEach(function (o) {
      if (o.kind !== 'minion' || o.dead || unreach(e, o)) return;
      var d = dist(e, o) - (o.taunt ? 3 : 0);
      if (d < td) { td = d; tgt = o; }
    });
    if (!tgt) return;
    var dReal = dist(e, tgt);
    if (!e.awake) {
      if (dReal < (e.boss ? 9 : 8) && L.los(e.x, e.y, tgt.x, tgt.y)) {
        e.awake = true;
        if (e.boss) { G.msg(e.name + ' 出現了！', '#ff6040'); sound('bossAlert'); }
        L.ents.forEach(function (o) { if (o.kind === 'mon' && !o.awake && dist(o, e) < 5) o.awake = true; });   // 同群一起醒
      } else return;
    }
    if (dReal > 30) { e.awake = false; return; }
    if (e.tele && e.cd <= 0 && dReal > 5 && Math.random() < dt * 0.5) {   // 傳送到目標身邊
      var a = Math.random() * 6.28, nx = tgt.x + Math.cos(a) * 1.5, ny = tgt.y + Math.sin(a) * 1.5;
      if (!L.solid(nx, ny)) { S.fx({ kind: 'line', x: e.x, y: e.y, x2: nx, y2: ny, color: '#c080ff', dur: 0.2 }); e.x = nx; e.y = ny; }
    }
    var pk = function (mul) {
      var p = {}, d = e.dmg * (mul || 1) * rnd(0.8, 1.2);
      if (e.elem && e.elem !== 'phys') { p[e.elem] = d * 0.6; p.phys = d * 0.5; } else p.phys = d;
      if (e.poison) p.poison = d * 0.6;
      return p;
    };
    var see = dReal < 10 && L.los(e.x, e.y, tgt.x, tgt.y);
    if (e.ai === 'ranged' || e.ai === 'caster') {
      if (see && dReal < 8.5) {
        if (dReal < 3 && e.ai === 'caster' && !e.boss) {   // 太近就退開
          moveToward(L, e, e.x + (e.x - tgt.x), e.y + (e.y - tgt.y), spd * 0.8, dt);
        }
        if (e.cd <= 0) {
          e.cd = e.atkRate * rnd(0.8, 1.2) * (e.boss ? 0.6 : 1);
          e.atkAnim = 0.3;
          e.facing = tgt.x > e.x ? 1 : -1;
          var caster = e.ai === 'caster';
          e.atkKind = caster ? 'cast' : 'ranged'; e.castColor = S.ELEM_COLOR[e.elem || 'magic'];
          shoot(e, tgt.x, tgt.y, { count: e.multi || e.boss ? 3 : 1, spread: 0.25, speed: caster ? 7 : 11, kind: caster ? 'bolt' : 'arrow',
                                   color: S.ELEM_COLOR[e.elem || 'phys'], packetFn: function () { var p = pk(caster ? 1.1 : 0.9); return p; },
                                   o: { ranged: !caster }, explode: e.boss && caster ? 1.5 : 0 });
          sound(caster ? 'magic' : 'arrow', e);
        }
        return;
      }
    } else {
      var reach = 1.1 + (e.scale - 1) * 0.5 + (tgt.scale || 1) * 0.2;
      if (dReal <= reach) {
        if (e.cd <= 0) {
          e.cd = e.atkRate * rnd(0.85, 1.15);
          e.atkAnim = 0.25; e.atkKind = 'melee';
          e.facing = tgt.x > e.x ? 1 : -1;
          S.hit(e, tgt, pk(1), { melee: 1, stun: e.boss && Math.random() < 0.2 ? 0.6 : 0 });
          sound('hit', e);
          if (e.boss && Math.random() < 0.25) nova(e, 2.5, function () { return pk(0.8); }, {}, '#ff8040');
        }
        return;
      }
      if (e.ai === 'charger' && see && dReal < 6 && dReal > 2.5 && e.cd <= 0 && !e.charging) { e.charging = 0.5; e.cd = 3; }
      if (e.charging) { e.charging -= dt; spd *= 2.6; if (e.charging <= 0) e.charging = 0; }
    }
    // 移動：看得到就直走，看不到沿距離場
    chase(L, e, tgt, spd, dt, tgt === me);
  }

  // ---- 追擊：直線走不過去 (牆、峭壁、障礙物) 就尋路；走不到或一直卡住就把這個目標標成「暫時打不到」，換別的目標 ----
  function unreach(e, o) { if (!e.unr) return false; for (var i = 0; i < e.unr.length; i++) if (e.unr[i].o === o && e.unr[i].t > G.time) return true; return false; }
  function markUnreach(e, o, sec) { e.unr = (e.unr || []).filter(function (u) { return u.t > G.time && u.o !== o; }); e.unr.push({ o: o, t: G.time + (sec || 3) }); e.cpath = null; e.chTo = null; }
  function chase(L, e, tgt, spd, dt, flow) {
    if (e.chTo !== tgt || G.time - (e.chLast || 0) > 0.3) { e.chTo = tgt; e.chBest = dist(e, tgt); e.chT = 0; e.cpath = null; e.cpathT = 0; }
    e.chLast = G.time;
    var d = dist(e, tgt);
    if (d < e.chBest - 0.08) { e.chBest = d; e.chT = 0; } else e.chT += dt;
    if (e.chT > 1.5) { if (!flow) { markUnreach(e, tgt); return false; } e.chT = 0; e.chBest = d; e.cpath = null; }
    if (walkLine(L, e.x, e.y, tgt.x, tgt.y)) { e.cpath = null; moveToward(L, e, tgt.x, tgt.y, spd, dt); return true; }
    if (flow) { var fd = flowDir(L, e); if (fd) { moveToward(L, e, fd.x, fd.y, spd, dt); return true; } }
    if (!e.cpath || (e.cpathT -= dt) <= 0) {
      e.cpathT = 0.6 + Math.random() * 0.3;
      e.cpath = S.findPath(L, e.x, e.y, tgt.x, tgt.y, 1500);
      if (!e.cpath || e.cpath.length > d * 3 + 12) { e.cpath = null; if (!flow) { markUnreach(e, tgt); return false; } }
    }
    if (e.cpath && e.cpath.length) { if (moveToward(L, e, e.cpath[0].x, e.cpath[0].y, spd, dt)) e.cpath.shift(); }
    else moveToward(L, e, tgt.x, tgt.y, spd, dt);
    return true;
  }
  S.chase = chase; S.unreach = unreach;
  function minionAI(L, e, dt) {
    e.flash = Math.max(0, e.flash - dt);
    e.cd = Math.max(0, e.cd - dt);
    e.atkAnim = Math.max(0, (e.atkAnim || 0) - dt);
    if (e.has('stun')) return;
    var me = G.me;
    if (dist(e, me) > 16) { e.x = me.x + rnd(-1, 1); e.y = me.y + rnd(-1, 1); if (L.solid(e.x, e.y)) { e.x = me.x; e.y = me.y; } }
    var dmgMul = 1 + e.buffs.reduce(function (s, b) { return s + (b.stats && b.stats.dmgPct || 0); }, 0) / 100;
    var spd = e.speed * (1 + e.buffs.reduce(function (s, b) { return s + (b.stats && b.stats.frw || 0); }, 0) / 100);
    var foe = null, fd = 9;
    L.ents.forEach(function (o) {
      if (o.kind !== 'mon' || o.dead || !o.awake && dist(o, me) > 7 && dist(o, e) > 5 || unreach(e, o)) return;   // 走在前面的召喚物會主動打前方的怪
      var d = dist(o, e);
      if (d < fd && dist(o, me) < 11) { fd = d; foe = o; }
    });
    var pk = function () { var p = {}, d = e.dmg * dmgMul * rnd(0.85, 1.15); if (e.elem) p[e.elem] = d; else p.phys = d; if (e.poison) p.poison = d * 0.6; return p; };
    if (foe) {
      foe.awake = true; e.trav = false;
      var ranged = e.ai === 'ranged' || e.ai === 'caster';
      if (ranged ? fd < 7 && L.los(e.x, e.y, foe.x, foe.y) : fd <= 1.2 + (foe.scale - 1) * 0.5) {
        if (e.cd <= 0) {
          e.cd = e.atkRate * rnd(0.85, 1.15);
          e.atkAnim = 0.25; e.facing = foe.x > e.x ? 1 : -1;
          e.atkKind = ranged ? (e.ai === 'caster' ? 'cast' : 'ranged') : 'melee'; e.castColor = S.ELEM_COLOR[e.elem || 'magic'];
          if (ranged) shoot(e, foe.x, foe.y, { speed: 10, kind: e.ai === 'caster' ? 'bolt' : 'arrow', color: S.ELEM_COLOR[e.elem || 'phys'], packetFn: pk, o: {} });
          else { S.hit(e, foe, pk(), { melee: 1, leech: e.leech ? 30 : 0 }); }
        }
        return;
      }
      if (ranged && fd < 7 && !L.los(e.x, e.y, foe.x, foe.y) && fd < 2.5) { markUnreach(e, foe, 2); return; }
      if (chase(L, e, foe, spd, dt)) return;
    }
    // 沒有敵人：站到主角前方的隊形位置 (主角移動時沿著主角的路線往前探路)
    var slot = minionSlot(L, e, me, dt), sd = dist(e, slot); e.trav = sd > 1.2;
    if (sd > 0.45) {
      var H = heroMotion(me, dt), fast = sd > 1.8 ? Math.max(spd * 1.3, H.spd * 1.25) : Math.max(spd, H.spd * 1.05);
      // 卡住偵測：0.5 秒沒前進就改用尋路
      e.stuckT = (e.lastSd != null && sd > e.lastSd - fast * dt * 0.3) ? (e.stuckT || 0) + dt : 0; e.lastSd = sd;
      if (e.stuckT < 0.5 && !(e.path && e.path.length && e.pathT > 0) && walkLine(L, e.x, e.y, slot.x, slot.y)) { e.path = null; moveToward(L, e, slot.x, slot.y, fast, dt); }
      else {
        if (e.stuckT >= 0.5) { e.stuckT = 0; e.pathT = 0; }
        if (!e.path || !e.path.length || (e.pathT = (e.pathT || 0) - dt) <= 0) { e.pathT = 0.5; e.path = S.findPath(L, e.x, e.y, slot.x, slot.y, 1500); }
        if (e.path && e.path.length) { if (moveToward(L, e, e.path[0].x, e.path[0].y, fast, dt)) e.path.shift(); }
        else moveToward(L, e, me.x, me.y, fast, dt);
      }
    } else if (!e.atkAnim) e.facing = (heroMotion(me, dt).dx || e.facing) > 0 ? 1 : -1;
  }
  // 兩點之間能不能直直走過去：中間不能有牆、峭壁，也不能有一步上下超過一層的高低差 (天下行)
  function walkLine(L, x0, y0, x1, y1) {
    var d = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(d / 0.3), pz = L.z ? L.z[Math.floor(y0) * L.w + Math.floor(x0)] : 0;
    for (var i = 1; i <= n; i++) {
      var x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n;
      if (L.solid(x, y)) return false;
      if (L.z) { var z = L.z[Math.floor(y) * L.w + Math.floor(x)]; if (Math.abs(z - pz) > 1) return false; pz = z; }
    }
    return true;
  }
  S.walkLine = walkLine;
  // 主角的移動方向和速度 (每幀算一次)：有路徑就看路徑往哪走，不然看最近的位移
  var HM = { t: -1, x: 0, y: 0, dx: 1, dy: 0, spd: 0, moving: false, still: 0 };
  function heroMotion(me, dt) {
    var now = G.time || 0; if (HM.t === now && HM.me === me) return HM;
    if (HM.me !== me) { HM.me = me; HM.x = me.x; HM.y = me.y; }
    var vx = me.x - HM.x, vy = me.y - HM.y, step = Math.hypot(vx, vy);
    HM.x = me.x; HM.y = me.y; HM.t = now;
    if (step > 1.5) step = 0;                                  // 瞬移不算速度
    var v = dt > 0 ? step / dt : 0; HM.spd = HM.spd * 0.85 + v * 0.15;
    var tx = vx, ty = vy;
    if (me.path && me.path.length) { var q = me.path[Math.min(me.path.length - 1, 3)]; tx = q.x - me.x; ty = q.y - me.y; }
    var tl = Math.hypot(tx, ty);
    if (tl > 0.01 && (step > 0.001 || (me.path && me.path.length))) { HM.dx = HM.dx * 0.8 + tx / tl * 0.2; HM.dy = HM.dy * 0.8 + ty / tl * 0.2; var n = Math.hypot(HM.dx, HM.dy) || 1; HM.dx /= n; HM.dy /= n; HM.still = 0; }
    else HM.still += dt;
    HM.moving = HM.still < 0.35;
    // 這一幀的召喚物順序 (排隊形用)
    HM.mins = G.L.ents.filter(function (o) { return o.kind === 'minion' && !o.dead; });
    return HM;
  }
  // 隊形位置：近戰在最前面 (3.5 格)、遠程在主角前面一點 (2 格)，左右排開；
  // 主角有路徑就沿著路徑量前方的距離 (轉彎、繞牆都跟得上)；位置是牆或看不到就往主角縮
  function minionSlot(L, e, me, dt) {
    var H = heroMotion(me, dt), ranged = e.ai === 'ranged' || e.ai === 'caster';
    var group = H.mins.filter(function (o) { return (o.ai === 'ranged' || o.ai === 'caster') === ranged; });
    var i = Math.max(0, group.indexOf(e)), n = group.length;
    var lead = (ranged ? 1.9 : 3.4) * (H.moving ? 1 : 0.7) + (ranged ? 0 : Math.floor(i / 4) * -0.9);   // 超過 4 隻排第二排
    var col = i % 4, cols = Math.min(4, n - Math.floor(i / 4) * 4), lat = (col - (cols - 1) / 2) * (ranged ? 1.3 : 1.1);
    var bx = me.x, by = me.y, dx = H.dx, dy = H.dy;
    if (H.moving && me.path && me.path.length) {             // 沿著路徑往前走 lead 格
      var px = me.x, py = me.y, left = lead;
      for (var k = 0; k < me.path.length && left > 0; k++) {
        var q = me.path[k], sl = Math.hypot(q.x - px, q.y - py);
        if (sl >= left) { bx = px + (q.x - px) * left / sl; by = py + (q.y - py) * left / sl; dx = (q.x - px) / sl; dy = (q.y - py) / sl; left = 0; break; }
        left -= sl; px = q.x; py = q.y; bx = px; by = py;
      }
      if (left > 0) { bx += H.dx * left; by += H.dy * left; }
    } else { bx = me.x + dx * lead; by = me.y + dy * lead; }
    // 先把左右間距縮小 (窄走廊排成一列)，還不行再往主角拉近
    var C = [[1, 1], [1, 0.5], [1, 0.2], [0.6, 0.3], [0.35, 0.3]];
    for (var tries = 0; tries < C.length; tries++) {
      var f = C[tries][0], l = lat * C[tries][1] + (C[tries][1] < 1 ? (i % 2 ? 0.25 : -0.25) : 0);
      var sx = me.x + (bx - me.x) * f - dy * l, sy = me.y + (by - me.y) * f + dx * l;
      if (!L.solid(sx, sy) && walkLine(L, me.x, me.y, sx, sy)) return { x: sx, y: sy };
    }
    return { x: me.x - dx * 0.8 - dy * lat * 0.5, y: me.y - dy * 0.8 + dx * lat * 0.5 };
  }

  function trapAI(L, e, dt) {
    e.t -= dt; e.cd -= dt;
    if (e.t <= 0) { e.dead = true; e.deathT = 0.2; return; }
    if (e.cd > 0) return;
    var sk = e.sk, sh = sk.shot, foe = nearestEnemy(e, 0, e.mine ? 1.4 : 8.5);
    if (!foe || (!e.mine && !L.los(e.x, e.y, foe.x, foe.y))) return;
    e.cd = sh && e.mine ? 99 : sk.rate;
    var pkFn = function () { return spellPacket(sk, e.lv, sh.base, sh.elem, sh.weapon); };
    if (e.mine) {
      areaAt(e.x, e.y, { r: sh.explode || 2, side: 0, src: G.me, pkFn: pkFn, color: S.ELEM_COLOR[sh.elem] });
      sound('boom', e);
      e.dead = true; e.deathT = 0.1;
      return;
    }
    shoot(e, foe.x, foe.y, { count: sh.count || 1, spread: sh.spread || 0.2, speed: sh.speed || 11, color: S.ELEM_COLOR[sh.elem],
                             kind: sh.elem === 'light' ? 'spark' : sh.elem === 'phys' ? 'arrow' : 'bolt', pierce: sh.pierce, explode: sh.explode,
                             chain: sh.chain, packetFn: pkFn, o: {} });
    e.src = G.me;
  }

  // 單位之間互相推開
  function separate(L) {
    // 依 x 排序，只比 x 距離夠近的 (怪一多，原本兩兩全比會很慢)
    var list = L.ents.filter(function (e) { return !e.dead && e.kind !== 'trap'; }), big = 1;
    list.forEach(function (e) { if ((e.scale || 1) > big) big = e.scale || 1; });
    list.sort(function (p, q) { return p.x - q.x; });
    var reach = 0.55 * big;
    for (var i = 0; i < list.length; i++) for (var j = i + 1; j < list.length; j++) {
      var a = list[i], b = list[j], dx = b.x - a.x;
      if (dx > reach) break;
      var dy = b.y - a.y; if (dy > reach || dy < -reach) continue;
      // 召喚物可以穿過主角 (才能超到前面探路)；趕路中的召喚物彼此也不擠
      if (a.kind === 'minion' || b.kind === 'minion') { var o = a.kind === 'minion' ? b : a; if (o === G.me || (o.kind === 'minion' && (a.trav || b.trav))) continue; }
      var d = Math.sqrt(dx * dx + dy * dy), min = 0.55 * ((a.scale || 1) + (b.scale || 1)) / 2;
      if (d >= min || d < 0.0001) continue;
      var push = (min - d) / 2, nx = dx / d, ny = dy / d;
      var wa = a === G.me ? 0.3 : 1, wb = b === G.me ? 0.3 : 1;
      tryMove(L, a, -nx * push * wa, -ny * push * wa);
      tryMove(L, b, nx * push * wb, ny * push * wb);
    }
  }

  function updateProjs(L, dt) {
    var keep = [];
    L.projs.forEach(function (p) {
      p.life -= dt; p.age = (p.age || 0) + dt;
      if (p.homing) {
        var tg = nearestEnemy({ x: p.x, y: p.y }, p.side, 6, p.x, p.y);
        if (tg) {
          var sp = Math.hypot(p.vx, p.vy), a = Math.atan2(p.vy, p.vx), want = Math.atan2(tg.y - p.y, tg.x - p.x);
          var da = Math.atan2(Math.sin(want - a), Math.cos(want - a));
          a += clamp(da, -6 * dt, 6 * dt);
          p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp;
        }
      }
      var steps = Math.ceil(Math.hypot(p.vx, p.vy) * dt / 0.25), alive = true;
      for (var s = 0; s < steps && alive; s++) {
        var px0 = p.x, py0 = p.y;
        p.x += p.vx * dt / steps; p.y += p.vy * dt / steps;
        if (S.Terrain && p.terr ? S.Terrain.blocked(L, p, px0, py0, p.x, p.y) : L.segBlocked(px0, py0, p.x, p.y)) { if (p.explode) explodeAt(p); alive = false; break; }
        for (var i = 0; i < L.ents.length; i++) {
          var e = L.ents[i];
          if (e.dead || e.side === p.side || e.kind === 'trap' || p.hitSet.indexOf(e) >= 0) continue;
          if (Math.abs(e.x - p.x) > 0.5 * (e.scale || 1) || Math.abs(e.y - p.y) > 0.55 * (e.scale || 1)) continue;
          projHit(p, e);
          if (!p.pierce) { alive = false; break; }
        }
      }
      if (alive && p.life > 0) keep.push(p);
      else if (alive && p.explode) explodeAt(p);
    });
    L.projs = keep;
  }
  function projHit(p, e) {
    p.hitSet.push(e);
    S.hit(p.src, e, p.packet(), p.o);
    if (p.explode) explodeAt(p, e);
    if (p.chain > 0) {                                     // 連鎖：跳到附近另一個敵人
      var next = null, bd = 5;
      G.L.ents.forEach(function (o) {
        if (o.dead || o.side === p.side || o.kind === 'trap' || p.hitSet.indexOf(o) >= 0) return;
        var d = dist(o, e);
        if (d < bd) { bd = d; next = o; }
      });
      if (next) {
        S.fx({ kind: 'line', x: e.x, y: e.y, x2: next.x, y2: next.y, color: p.color, dur: 0.2, bolt: 1 });
        var c = { x: e.x, y: e.y, src: p.src, packet: p.packet, o: p.o, chain: p.chain - 1, hitSet: p.hitSet, side: p.side, color: p.color };
        projHit(c, next);
      }
    }
  }
  function explodeAt(p, direct) {
    if (p.exploded) return;
    p.exploded = true;
    S.fx({ kind: 'ring', x: p.x, y: p.y, r: p.explode, color: p.color, dur: 0.3, fill: 1 });
    sound('boom', p);
    G.L.ents.forEach(function (e) {
      if (e.dead || e.side === p.side || e === direct || e.kind === 'trap') return;
      if (Math.hypot(e.x - p.x, e.y - p.y) <= p.explode) S.hit(p.src, e, p.packet(), p.o);
    });
  }

  function updateAreas(L, dt) {
    L.areas = L.areas.filter(function (a) {
      a.t += dt;
      if (a.t < a.delay) return true;
      a.tick -= dt;
      if (a.tick <= 0) {
        a.tick = 0.5;
        var victims = L.ents.filter(function (e) { return !e.dead && e.side !== a.side && e.kind !== 'trap'; });
        victims.forEach(function (e) {
          if (Math.hypot(e.x - a.x, e.y - a.y) <= a.r) {
            S.hit(a.src, e, a.pkFn(), a.o);
            if (a.fire && e.kind === 'mon') addBuff(e, { kind: 'poison', dps: e.maxHp * 0.01, t: 3, bleed: 0, src: a.src });
          }
        });
        if (a.once) { S.fx({ kind: 'ring', x: a.x, y: a.y, r: a.r, color: a.color, dur: 0.35, fill: 1 }); sound('boom', a); return false; }
      }
      return a.t < a.delay + a.dur;
    });
  }

  function updateFog(L) {
    var me = G.me, r = L.outdoor ? 11 : 9, cx = Math.floor(me.x), cy = Math.floor(me.y);
    if (L.town) return;
    for (var dy = -r; dy <= r; dy++) for (var dx = -r; dx <= r; dx++) {
      var x = cx + dx, y = cy + dy;
      if (x < 0 || y < 0 || x >= L.w || y >= L.h || dx * dx + dy * dy > r * r) continue;
      var i = y * L.w + x;
      if (L.seen[i]) continue;
      if (L.los(me.x, me.y, x + 0.5, y + 0.5) || (L.tiles[i] === 1 && Math.abs(dx) + Math.abs(dy) < r)) L.seen[i] = 1;
    }
  }

  function pickupNearby(L) {
    var me = G.me;
    L.items = L.items.filter(function (g) {
      if (Math.abs(g.x - me.x) > 0.7 || Math.abs(g.y - me.y) > 0.7) return true;
      if (g.gold) { G.hero.gold += g.gold; S.text(me, '+' + g.gold + ' 金', '#f8d838'); sound('coin', me); return false; }
      if (g.it && g.it.potion) { G.hero.pots[g.it.potion]++; sound('click', me); return false; }
      return true;
    });
  }
})(window.Sango);

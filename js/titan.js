/*
 * 超巨型巨獸：身體就是地形 (擋路、畫在地圖上)，能打的是伸出來的部位 (頭、腳、手、觸手…)
 *   每一章野外第 3 區有一個「巨獸」支線洞口：
 *   洞窟 玄甲巨龜、古墓 萬骨巨像、沙漠 沙海巨蠕、冰原 冰淵巨蛸、煉獄 焚天三首龍
 *   部位全部打倒 (巨蛸要再打本體) 就算討伐成功，掉一大堆寶物。
 *   所有大招都會先在地上畫出範圍 (虛線圈)，看到就躲。
 */
(function (S) {
  'use strict';
  var G = S.G;
  var T = S.Titan = {};
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

  // ======================= 定義 =======================
  // acts: [動作, 距離, 權重, 冷卻秒]
  T.DEFS = {
    turtle: { name: '玄甲巨龜', area: '龜眠深湖', act: 1, body: [8.5, 4.6], bodyAct: 'rockfall', bodyCd: 7,
      desc: '背甲大得像一座島，睡在地底湖裡幾千年。龜首會咬、會吐寒氣，兩隻前足一踩地就震裂地面；甲殼一動，洞頂的落石就砸下來。',
      parts: [
        { k: 'head', name: '龜首', draw: 'turtleHead', at: [0, 5.6], neck: [0, 3.2], hp: 16, dmg: 1.5, scale: 2.4, elem: 'cold', acts: [['bite', 3.6, 3, 2.4], ['breath', 9, 2, 4]] },
        { k: 'legL', name: '左前足', draw: 'turtleLeg', at: [-7.6, 3.4], hp: 10, dmg: 1.4, scale: 2.2, acts: [['stomp', 4.6, 1, 3.2]] },
        { k: 'legR', name: '右前足', draw: 'turtleLeg', at: [7.6, 3.4], hp: 10, dmg: 1.4, scale: 2.2, acts: [['stomp', 4.6, 1, 3.2]] }
      ] },
    bones: { name: '萬骨巨像', area: '萬骨坑', act: 2, body: [8, 3.8], bodyAct: 'bonespikes', bodyCd: 8,
      desc: '古戰場上萬具屍骨堆成的巨人，半截身子埋在土裡。巨顱會放魂彈、叫骷髏出來；兩隻骨手會往前拍、往旁邊掃；地上還會冒出一排排骨刺。',
      parts: [
        { k: 'skull', name: '巨顱', draw: 'skull', at: [0, 4.8], hp: 16, dmg: 1.4, scale: 2.5, elem: 'magic', acts: [['bolts', 9, 3, 2.6], ['summon', 12, 1, 9]] },
        { k: 'handL', name: '左骨手', draw: 'boneHand', at: [-7.2, 3.4], shoulder: [-3.6, -0.6], hp: 10, dmg: 1.6, scale: 2.2, acts: [['slam', 7, 2, 3.4], ['sweep', 3.8, 2, 3]] },
        { k: 'handR', name: '右骨手', draw: 'boneHand', at: [7.2, 3.4], shoulder: [3.6, -0.6], hp: 10, dmg: 1.6, scale: 2.2, acts: [['slam', 7, 2, 3.4], ['sweep', 3.8, 2, 3]] }
      ] },
    worm: { name: '沙海巨蠕', area: '鳴沙巨坑', act: 3, body: [8.5, 3.5], bodyAct: 'sandspikes', bodyCd: 7,
      holes: [[-11.6, 1.8], [11.6, 1.8], [-5.5, 6.5], [5.5, 6.5], [0, 8.8]],
      desc: '整座沙丘其實是牠盤起來的身體。蠕首和尾刺會鑽進沙裡，從別的洞冒出來 (冒出來前地上會先畫出範圍)；鑽進去的時候打不到。',
      parts: [
        { k: 'maw', name: '蠕首', draw: 'wormHead', hole: 1, burrow: 1, hp: 18, dmg: 1.5, scale: 2.4, elem: 'poison', acts: [['bite', 3.6, 3, 2.4], ['spit', 9, 2, 4]] },
        { k: 'tail', name: '尾刺', draw: 'wormTail', hole: 1, burrow: 1, hp: 12, dmg: 1.6, scale: 2.2, acts: [['sweep', 4, 2, 3], ['slam', 7, 2, 3.4]] }
      ] },
    kraken: { name: '冰淵巨蛸', area: '碎冰淵', act: 4, body: [9, 4.5], bodyAct: 'iceshards', bodyCd: 7,
      holes: [[-11.8, 1.2], [11.8, 1.2], [-6.5, 6], [6.5, 6], [-2.5, 9], [2.5, 9]],
      desc: '結冰的湖面下藏著一隻巨蛸。先打掉從冰洞伸出來的 4 隻觸手 (會換洞)，巨蛸之首才會破冰而出，牠會吐寒流、射冰錐。',
      parts: [
        { k: 't1', name: '觸手', draw: 'tentacle', hole: 1, burrow: 1, hp: 7, dmg: 1.4, scale: 2.0, acts: [['slam', 7, 2, 3.2], ['sweep', 3.6, 2, 3]] },
        { k: 't2', name: '觸手', draw: 'tentacle', hole: 1, burrow: 1, hp: 7, dmg: 1.4, scale: 2.0, acts: [['slam', 7, 2, 3.2], ['sweep', 3.6, 2, 3]] },
        { k: 't3', name: '觸手', draw: 'tentacle', hole: 1, burrow: 1, hp: 7, dmg: 1.4, scale: 2.0, acts: [['slam', 7, 2, 3.2], ['sweep', 3.6, 2, 3]] },
        { k: 't4', name: '觸手', draw: 'tentacle', hole: 1, burrow: 1, hp: 7, dmg: 1.4, scale: 2.0, acts: [['slam', 7, 2, 3.2], ['sweep', 3.6, 2, 3]] },
        { k: 'mantle', name: '巨蛸之首', draw: 'mantle', phase: 1, at: [0, 5.6], hp: 20, dmg: 1.6, scale: 2.8, elem: 'cold', acts: [['breath', 9, 2, 3.6], ['bolts', 10, 2, 2.6], ['bite', 3.8, 2, 2.4]] }
      ] },
    dragon: { name: '焚天三首龍', area: '龍骸熔湖', act: 5, body: [8, 4], bodyAct: 'firerain', bodyCd: 8,
      desc: '盤在熔岩湖上的三首龍，三條長頸各自攻擊：炎首噴火、雷首招雷、毒首吐毒池。砍掉一顆頭，剩下的會更兇。',
      parts: [
        { k: 'fire', name: '炎首', draw: 'dragonHead', crest: '#a8442a', at: [-5.2, 5.2], neck: [-2.5, -1.4], hp: 14, dmg: 1.5, scale: 2.3, elem: 'fire', acts: [['breath', 9, 3, 3.4], ['bite', 3.6, 2, 2.4]] },
        { k: 'light', name: '雷首', draw: 'dragonHead', crest: '#9a8a48', at: [0, 6.2], neck: [0, -2], hp: 14, dmg: 1.5, scale: 2.3, elem: 'light', acts: [['storm', 11, 3, 3.6], ['bite', 3.6, 2, 2.4]] },
        { k: 'poison', name: '毒首', draw: 'dragonHead', crest: '#5a7a34', at: [5.2, 5.2], neck: [2.5, -1.4], hp: 14, dmg: 1.5, scale: 2.3, elem: 'poison', acts: [['spit', 10, 3, 3.6], ['bite', 3.6, 2, 2.4]] }
      ] }
  };
  T.ORDER = ['turtle', 'bones', 'worm', 'kraken', 'dragon'];
  // 範圍標示的顏色 (壓暗，不要發亮)
  var TC = { phys: '#a08060', fire: '#b85a30', cold: '#6a9ab8', light: '#b0a050', poison: '#6a8a3a', magic: '#8a6aa8' };

  // ======================= 地圖 =======================
  T.make = function (id, diff, seed) {
    var A = S.AREAS[id], D = T.DEFS[A.titan];
    var L = S.makeFloor(A.lvl, diff, seed || (id * 7919 + diff * 104729 + (Date.now() & 0xffff)), { w: 84, h: 66, kind: 'cave' });
    L.side = id; L.areaName = A.name; L.bakeSeed = id * 13 + diff;
    L.theme = Object.assign({}, L.theme, { name: L.theme.name });
    var ex = L.objs.filter(function (o) { return o.kind === 'exit'; })[0], far = ex ? { x: Math.floor(ex.x), y: Math.floor(ex.y) } : { x: L.w >> 1, y: L.h >> 1 };
    var wpo = L.objs.filter(function (o) { return o.kind === 'waypoint'; })[0];
    L.objs = L.objs.filter(function (o) { return o.kind !== 'exit' && o.kind !== 'waypoint' && o.kind !== 'up'; });
    var s0 = wpo ? { x: wpo.x, y: wpo.y } : { x: L.start.x - 0.5, y: L.start.y + 0.5 };
    L.objs.push({ kind: 'up', x: s0.x, y: s0.y, to: A.from, side: id });
    // 競技場：以最遠點為中心挖一個大橢圓
    var C = { x: Math.max(17, Math.min(L.w - 18, far.x)), y: Math.max(14, Math.min(L.h - 14, far.y)) };
    var RX = 15.5, RY = 11.5, i, x, y;
    for (y = 0; y < L.h; y++) for (x = 0; x < L.w; x++) {
      if (Math.pow((x + 0.5 - C.x - 0.5) / RX, 2) + Math.pow((y + 0.5 - C.y - 0.5) / RY, 2) <= 1) { L.tiles[y * L.w + x] = 0; if (L.hgt) L.hgt[y * L.w + x] = 0; }
    }
    // 通道：從競技場連到原本的最遠點 (保證走得到)
    var n = Math.ceil(Math.hypot(far.x - C.x, far.y - C.y));
    for (i = 0; i <= n; i++) {
      var px = Math.round(C.x + (far.x - C.x) * i / Math.max(1, n)), py = Math.round(C.y + (far.y - C.y) * i / Math.max(1, n));
      for (var yy = -1; yy <= 1; yy++) for (var xx = -1; xx <= 1; xx++) { var j = (py + yy) * L.w + px + xx; if (px + xx > 0 && py + yy > 0 && px + xx < L.w - 1 && py + yy < L.h - 1) { L.tiles[j] = 0; if (L.hgt) L.hgt[j] = 0; } }
    }
    // 身體：擋路但不擋視線、不擋投射物 (tile 6)
    var B = { x: C.x + 0.5, y: C.y + 0.5 - 4.5 };
    for (y = 0; y < L.h; y++) for (x = 0; x < L.w; x++) {
      if (Math.pow((x + 0.5 - B.x) / D.body[0], 2) + Math.pow((y + 0.5 - B.y) / D.body[1], 2) <= 1) L.tiles[y * L.w + x] = 6;
    }
    function inArena(o, m) { return Math.pow((o.x - C.x) / (RX + m), 2) + Math.pow((o.y - C.y) / (RY + m), 2) <= 1; }
    L.objs = L.objs.filter(function (o) { return o.kind === 'up' || !inArena(o, 2); });
    L.spawns = L.spawns.filter(function (s) { return !inArena(s, 4); });
    if (L.props) L.props = L.props.filter(function (p) { return !inArena(p, 1); });
    L.dmap = L.dist(Math.floor(L.start.x), Math.floor(L.start.y));
    L.bake = null;
    var holes = (D.holes || []).map(function (h) { return { x: B.x + h[0], y: B.y + h[1], used: null }; });
    L.titan = { k: A.titan, def: D, bx: B.x, by: B.y, cx: C.x + 0.5, cy: C.y + 0.5, parts: [], hidden: [], phase: 0, t: 0, cd: 5, awake: false, dead: false, holes: holes, summons: 0 };
    L.sideBossAt = { x: C.x, y: C.y + 3 };
    return L;
  };

  // ======================= 部位 =======================
  function spawnPart(L, Ti, P) {
    var x, y, hole = null;
    if (P.hole) { hole = freeHole(Ti, null); x = hole.x; y = hole.y; }
    else { x = Ti.bx + P.at[0]; y = Ti.by + P.at[1]; }
    var e = S.spawnMonster(L, 'titanPart', x, y, { def: { name: Ti.def.name + '・' + P.name, sprite: 'b_golem', hp: P.hp, dmg: P.dmg, ai: 'titan', elem: P.elem, scale: P.scale, speed: 0.01, xp: P.hp * 0.9 }, lvBonus: 3, titan: 1 });
    e.titan = Ti; e.part = P; e.unique = 1; e.awake = true; e.sleep = false; e.def *= 1.25; e.res.phys = 15;
    e.cd = rnd(1.2, 2.5); e.burrowT = P.burrow ? rnd(9, 13) : 0; e.hole = hole; if (hole) hole.used = e;
    e.emerge = 0.6;
    Ti.parts.push(e);
    return e;
  }
  function freeHole(Ti, near) {
    var free = Ti.holes.filter(function (h) { return !h.used; });
    if (!free.length) free = Ti.holes;
    if (near && Math.random() < 0.7) { free.sort(function (a, b) { return dist(a, near) - dist(b, near); }); return free[0]; }
    return pick(free);
  }
  function wake(L, Ti) {
    Ti.awake = true;
    Ti.def.parts.forEach(function (P) { if ((P.phase || 0) === Ti.phase) spawnPart(L, Ti, P); });
    G.msg(Ti.def.name + ' 甦醒了！', '#ff6040'); S.sound('bossAlert');
    if (S.Wild) S.Wild.shakeT = 0.6;
  }
  function alive(Ti) { return Ti.parts.filter(function (e) { return !e.dead; }); }

  T.update = function (L, dt) {
    var Ti = L.titan, me = G.me;
    if (!Ti || Ti.dead || !me) return;
    Ti.t += dt;
    if (!Ti.awake) { if (!me.dead && Math.hypot(me.x - Ti.cx, me.y - Ti.cy) < 16) wake(L, Ti); return; }
    // 鑽地的部位：時間到從別的洞冒出來 (先畫出範圍)
    Ti.hidden = Ti.hidden.filter(function (e) {
      e.hideT -= dt;
      if (e.hideT > 0) return true;
      if (!e.next) {
        var h = freeHole(Ti, me); h.used = e; e.next = h;
        zone(e, h.x, h.y, 2.0, 0.9, 1.3, 'phys', TC.phys);
        e.hideT = 0.9; return true;
      }
      e.x = e.next.x; e.y = e.next.y; e.hole = e.next; e.next = null; e.emerge = 0.6; e.cd = rnd(0.8, 1.6); e.burrowT = rnd(9, 13);
      L.ents.push(e); if (S.Wild) S.Wild.shakeT = 0.25;
      return false;
    });
    var live = alive(Ti);
    Ti.rage = 1 + 0.25 * (Ti.parts.length - live.length);
    // 身體的大招
    Ti.cd -= dt;
    if (Ti.cd <= 0 && !me.dead && Math.hypot(me.x - Ti.cx, me.y - Ti.cy) < 18 && live.length) {
      Ti.cd = Ti.def.bodyCd * rnd(0.85, 1.2) / Math.sqrt(Ti.rage);
      BODY[Ti.def.bodyAct](L, Ti, live, me);
    }
    // 這一階段的部位全倒：下一階段或討伐成功
    if (!live.length && !Ti.hidden.length) {
      var next = Ti.def.parts.filter(function (P) { return (P.phase || 0) === Ti.phase + 1; });
      if (next.length) {
        Ti.phase++; next.forEach(function (P) { spawnPart(L, Ti, P); });
        G.msg(Ti.def.name + ' 的本體破冰而出！', '#ff6040'); S.sound('bossAlert'); if (S.Wild) S.Wild.shakeT = 0.8;
      } else defeat(L, Ti);
    }
  };

  function defeat(L, Ti) {
    Ti.dead = true; L.sideClear = 1;
    var x = Ti.cx, y = Ti.cy + 1, lv = Math.max(1, L.mlvl + 3), h = G.hero, src = { name: Ti.def.name, type: 'titanPart', boss: 1, lvl: lv };
    G.msg('討伐了 ' + Ti.def.name + '！巨獸倒下，留下一大堆寶物。', '#ffd070'); S.sound('win');
    if (S.Wild) S.Wild.shakeT = 1;
    S.fx({ kind: 'ring', x: Ti.bx, y: Ti.by, r: 8, color: '#a08060', dur: 1.2 });
    var bonus = 3.5 + S.DIFFS[L.diff || 0].loot;
    S.dropItem(L, x, y, S.makeItem(lv, 'unique', { cls: h.cls, src: src }));
    S.dropItem(L, x, y, S.makeItem(lv, Math.random() < 0.5 ? 'unique' : 'set', { cls: h.cls, src: src }));
    S.dropItem(L, x, y, S.makeItem(lv, 'set', { cls: h.cls, src: src }));
    for (var i = 0; i < 5; i++) S.dropItem(L, x, y, S.makeItem(lv, S.rollQuality(G.st.mf, bonus), { cls: h.cls, src: src }));
    if (S.makeRune) for (i = 0; i < 3; i++) S.dropItem(L, x, y, S.makeRune(S.rollRune(lv + 4)));
    if (S.makeElixir) S.dropItem(L, x, y, S.makeElixir(Math.random() < 0.5 ? 'skill' : 'stat'));
    S.dropGold(L, x, y, Math.round(lv * 60 * (1 + G.st.gf / 100)));
    S.gainXp(S.monXp(lv) * 60 * S.DIFFS[L.diff || 0].xp);
    L.objs.push({ kind: 'chest', x: x + 2, y: y + 0.5, rare: true, big: 1 });
    h.titans = h.titans || {}; h.titans[Ti.k] = (h.titans[Ti.k] || 0) + 1;
    G.save();
  }

  // ======================= 攻擊 =======================
  function pk(e, mul, elem) {
    var p = {}, d = e.dmg * mul * rnd(0.85, 1.15) * (e.titan ? Math.sqrt(e.titan.rage || 1) : 1);
    elem = elem || e.elem || 'phys';
    if (elem === 'phys') p.phys = d; else { p[elem] = d * 0.75; p.phys = d * 0.35; }
    return p;
  }
  function zone(e, x, y, r, delay, mul, elem, color, extra) {
    extra = extra || {};
    if (G.L.solid(x, y) && !extra.any) return;
    S.areaAt(x, y, { r: r, side: 1, src: e, delay: delay, dur: extra.dur, color: color || TC[elem || 'phys'], fire: extra.fall, pkFn: function () { return pk(e, mul, elem); }, o: extra.o || {} });
  }
  function toward(e, me, d) { var a = Math.atan2(me.y - e.y, me.x - e.x); return { x: e.x + Math.cos(a) * d, y: e.y + Math.sin(a) * d, a: a }; }
  var ACT = {
    bite: function (L, e, me) { var p = toward(e, me, 1.7); zone(e, p.x, p.y, 1.7, 0.65, 1.6, 'phys'); e.lunge = { a: p.a, t: 0.9 }; },
    stomp: function (L, e) { zone(e, e.x, e.y, 3.2, 1.0, 1.4, 'phys'); G.later(1.0, function () { if (S.Wild) S.Wild.shakeT = 0.35; }); e.lift = 1.0; },
    breath: function (L, e, me) {
      var a = Math.atan2(me.y - e.y, me.x - e.x), el = e.elem || 'fire';
      for (var i = 1; i <= 7; i++) zone(e, e.x + Math.cos(a) * (0.8 + i * 1.1), e.y + Math.sin(a) * (0.8 + i * 1.1), 0.85 + i * 0.08, 0.7 + i * 0.06, 0.9, el);
      e.lunge = { a: a, t: 1.1 };
    },
    spit: function (L, e, me) {
      for (var i = 0; i < 3; i++) zone(e, me.x + (i ? rnd(-2, 2) : 0), me.y + (i ? rnd(-2, 2) : 0), 1.3, 0.7, 0.32, 'poison', TC.poison, { dur: 4 });
      e.lunge = { a: Math.atan2(me.y - e.y, me.x - e.x), t: 0.6 };
    },
    storm: function (L, e, me) {
      for (var i = 0; i < 5; i++) zone(e, me.x + (i ? rnd(-2.6, 2.6) : 0), me.y + (i ? rnd(-2.6, 2.6) : 0), 1.1, 0.9 + i * 0.1, 1.1, 'light');
      for (i = 0; i < 5; i++) G.later(0.9 + i * 0.1, function () { if (G.L === L) S.fx({ kind: 'line', x: me.x + rnd(-2, 2), y: me.y - 6, x2: me.x + rnd(-2, 2), y2: me.y + rnd(-2, 2), color: TC.light, dur: 0.2, bolt: 1 }); });
      e.lift = 0.8;
    },
    bolts: function (L, e, me) {
      var el = e.elem || 'magic';
      S.shoot(e, me.x, me.y, { count: 5, spread: 0.22, speed: 8, kind: 'bolt', color: TC[el], packetFn: function () { return pk(e, 0.7, el); }, o: {} });
      e.lift = 0.6;
    },
    slam: function (L, e, me) {
      var a = Math.atan2(me.y - e.y, me.x - e.x);
      for (var i = 0; i < 5; i++) zone(e, e.x + Math.cos(a) * (1.2 + i * 1.1), e.y + Math.sin(a) * (1.2 + i * 1.1), 1.1, 1.0, 1.8, 'phys');
      G.later(1.0, function () { if (S.Wild) S.Wild.shakeT = 0.3; });
      e.lunge = { a: a, t: 1.2 };
    },
    sweep: function (L, e) { zone(e, e.x, e.y, 3.6, 0.9, 1.2, 'phys'); e.lift = 0.9; },
    summon: function (L, e) {
      var Ti = e.titan, mobs = L.theme.mobs || [];
      if (Ti.summons >= 6 || !mobs.length) return;
      for (var i = 0; i < 2; i++) {
        var x = e.x + rnd(-2.5, 2.5), y = e.y + rnd(1, 3);
        if (L.solid(x, y)) continue;
        var m = S.spawnMonster(L, pick(mobs), x, y, { mlvl: L.mlvl });
        m.awake = true; m.titanMinion = 1; Ti.summons++;
        S.fx({ kind: 'ring', x: x, y: y, r: 0.8, color: TC.magic, dur: 0.4 });
      }
      e.lift = 0.6;
    }
  };
  // 身體的大招 (用還活著的部位當來源)
  var BODY = {
    rockfall: function (L, Ti, live, me) {
      for (var i = 0; i < 6; i++) zone(live[0], me.x + (i ? rnd(-3, 3) : 0), me.y + (i ? rnd(-3, 3) : 0), 1.2, 1.2 + i * 0.08, 1.2, 'phys', TC.phys, { fall: 1 });
      G.msg(Ti.def.name + '的甲殼一震，洞頂落石！', '#c0a080');
    },
    bonespikes: function (L, Ti, live, me) {
      var a0 = Math.atan2(me.y - Ti.by, me.x - Ti.bx);
      for (var r = 0; r < 3; r++) {
        var a = a0 + (r - 1) * 0.45;
        for (var i = 0; i < 7; i++) zone(live[0], Ti.bx + Math.cos(a) * (5 + i * 1.3), Ti.by + Math.sin(a) * (4 + i * 1.3), 0.9, 0.9 + i * 0.1, 1.1, 'phys');
      }
    },
    sandspikes: function (L, Ti, live, me) {
      for (var i = 0; i < 7; i++) zone(live[0], me.x + (i ? rnd(-3.5, 3.5) : 0), me.y + (i ? rnd(-3.5, 3.5) : 0), 1.2, 1.0 + i * 0.05, 1.1, 'phys');
    },
    iceshards: function (L, Ti, live, me) {
      for (var i = 0; i < 6; i++) zone(live[0], me.x + (i ? rnd(-3, 3) : 0), me.y + (i ? rnd(-3, 3) : 0), 1.1, 1.1 + i * 0.08, 1.1, 'cold', TC.cold, { fall: 1 });
    },
    firerain: function (L, Ti, live, me) {
      for (var i = 0; i < 8; i++) zone(live[0], me.x + (i ? rnd(-4, 4) : 0), me.y + (i ? rnd(-4, 4) : 0), 1.2, 1.2 + i * 0.1, 1.2, 'fire', TC.fire, { fall: 1 });
      G.msg(Ti.def.name + '振翅，火雨落下！', '#e08050');
    }
  };
  T.ACT = ACT; T.BODY = BODY;

  T.ai = function (L, e, dt) {
    e.flash = Math.max(0, e.flash - dt);
    e.cd -= dt; e.atkAnim = Math.max(0, (e.atkAnim || 0) - dt);
    if (e.lunge) { e.lunge.t -= dt; if (e.lunge.t <= 0) e.lunge = null; }
    e.lift = Math.max(0, (e.lift || 0) - dt); e.emerge = Math.max(0, (e.emerge || 0) - dt);
    var me = G.me, P = e.part, Ti = e.titan;
    if (!me || me.dead) return;
    e.facing = me.x > e.x ? 1 : -1;
    var d = dist(e, me);
    if (P.burrow) {                                   // 鑽地換洞
      e.burrowT -= dt;
      if (e.burrowT <= 0 && e.cd > 0.3) {
        if (e.hole) e.hole.used = null;
        S.fx({ kind: 'ring', x: e.x, y: e.y, r: 1.5, color: '#806848', dur: 0.4 });
        e.hideT = rnd(1.8, 3); L.ents.splice(L.ents.indexOf(e), 1); Ti.hidden.push(e);
        return;
      }
    }
    if (e.cd > 0 || d > 14) return;
    var opts = P.acts.filter(function (a) { return d <= a[1]; });
    if (!opts.length) { e.cd = 0.4; return; }
    var sum = opts.reduce(function (s, a) { return s + a[2]; }, 0), r = Math.random() * sum, A = opts[0];
    for (var i = 0; i < opts.length; i++) { r -= opts[i][2]; if (r <= 0) { A = opts[i]; break; } }
    ACT[A[0]](L, e, me);
    e.cd = A[3] * rnd(0.85, 1.2) / (Ti.rage || 1);
    e.atkAnim = 0.4; e.atkKind = 'cast';
    S.sound('magic', e);
  };

  // ======================= 點陣圖 =======================
  // 用 canvas 畫形狀，再把邊緣變硬、加深色外框 → 跟地圖一樣的像素風
  var cache = {};
  function hexRGB(h) { var v = parseInt(h.slice(1), 16); return [v >> 16 & 255, v >> 8 & 255, v & 255]; }
  function mk(key, w, h, fn, outline) {
    if (cache[key]) return cache[key];
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    var g = c.getContext('2d'); fn(g, w, h);
    var id = g.getImageData(0, 0, w, h), D = id.data, i, x, y;
    for (i = 3; i < D.length; i += 4) D[i] = D[i] < 110 ? 0 : 255;
    // 顆粒感：每個像素一點點明暗
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      i = (y * w + x) * 4; if (!D[i + 3]) continue;
      var hs = ((x * 374761393 + y * 668265263) ^ (x * y * 2246822519)) >>> 0, k = 1 + ((hs % 1000) / 1000 - 0.5) * 0.12;
      D[i] = Math.min(255, D[i] * k); D[i + 1] = Math.min(255, D[i + 1] * k); D[i + 2] = Math.min(255, D[i + 2] * k);
    }
    // 光影：光從左上來，形狀的上緣亮、下緣和右緣暗 (環境遮蔽)，大塊的面才有立體感
    var AL = new Uint8Array(w * h);
    for (i = 0; i < w * h; i++) AL[i] = D[i * 4 + 3];
    function op(xx, yy) { return xx >= 0 && yy >= 0 && xx < w && yy < h && AL[yy * w + xx]; }
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      if (!AL[y * w + x]) continue;
      var up = 0, dn = 0, rt = 0, n2;
      for (n2 = 1; n2 <= 3; n2++) { if (!up && !op(x - (n2 >> 1), y - n2)) up = n2; if (!dn && !op(x, y + n2)) dn = n2; if (!rt && !op(x + n2, y + (n2 >> 1))) rt = n2; }
      var m = 1;
      var lum = (D[(y * w + x) * 4] + D[(y * w + x) * 4 + 1] + D[(y * w + x) * 4 + 2]) / 3;
      if (up && lum < 160) m *= 1 + 0.2 * (4 - up) / 3;            // 已經很亮的 (冰、骨) 不再提亮，免得發白
      if (dn) m *= 1 - 0.24 * (4 - dn) / 3;
      if (rt) m *= 1 - 0.12 * (4 - rt) / 3;
      if (m !== 1) { i = (y * w + x) * 4; D[i] = Math.min(255, D[i] * m); D[i + 1] = Math.min(255, D[i + 1] * m); D[i + 2] = Math.min(255, D[i + 2] * m); }
    }
    if (outline !== false) {
      var O = hexRGB(outline || '#140e0a'), A = new Uint8Array(w * h);
      for (i = 0; i < w * h; i++) A[i] = D[i * 4 + 3];
      for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
        if (A[y * w + x]) continue;
        if ((x > 0 && A[y * w + x - 1]) || (x < w - 1 && A[y * w + x + 1]) || (y > 0 && A[(y - 1) * w + x]) || (y < h - 1 && A[(y + 1) * w + x])) {
          i = (y * w + x) * 4; D[i] = O[0]; D[i + 1] = O[1]; D[i + 2] = O[2]; D[i + 3] = 255;
        }
      }
    }
    g.putImageData(id, 0, 0);
    return (cache[key] = c);
  }
  function tint(img, key) {
    if (cache[key]) return cache[key];
    var c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    var g = c.getContext('2d'); g.drawImage(img, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(255,150,140,0.45)'; g.fillRect(0, 0, c.width, c.height);
    return (cache[key] = c);
  }
  function E(g, x, y, rx, ry, c, rot) { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, Math.max(0.5, rx), Math.max(0.5, ry), rot || 0, 0, 6.283); g.fill(); }
  function R(g, x, y, w, h, c) { g.fillStyle = c; g.fillRect(x, y, w, h); }
  function Pl(g, pts, c) { g.fillStyle = c; g.beginPath(); g.moveTo(pts[0], pts[1]); for (var i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.closePath(); g.fill(); }
  function Ln(g, pts, w, c) { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(pts[0], pts[1]); for (var i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.stroke(); }
  function arc(g, x, y, r, a0, a1, w, c) { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.arc(x, y, r, a0, a1); g.stroke(); }

  // 身體：回傳 {img, ax, ay} (ax, ay = 身體中心在圖上的位置)
  var BODYART = {
    turtle: function () {
      return { ax: 170, ay: 128, img: mk('b_turtle', 340, 200, function (g) {
        E(g, 170, 140, 160, 56, '#2e2820'); E(g, 170, 134, 154, 50, '#3e3428');              // 甲殼下緣
        for (var a = 0.15; a < 3.0; a += 0.19) Ln(g, [170 + Math.cos(a) * 128, 134 + Math.sin(a) * 40, 170 + Math.cos(a) * 154, 134 + Math.sin(a) * 50], 3, '#241e18');
        E(g, 170, 104, 146, 88, '#323c28'); E(g, 170, 98, 136, 80, '#46543a'); E(g, 158, 80, 100, 52, '#52623f');
        // 背甲的六角甲片
        [[170, 50, 30], [170, 104, 32], [104, 68, 28], [236, 68, 28], [96, 118, 26], [244, 118, 26], [42, 104, 20], [298, 104, 20]].forEach(function (s) {
          var x = s[0], y = s[1], r = s[2], pts = [];
          for (var k = 0; k < 6; k++) { var an = k / 6 * 6.283 + 0.52; pts.push(x + Math.cos(an) * r, y + Math.sin(an) * r * 0.62); }
          Pl(g, pts, '#2a3222'); var p2 = pts.map(function (v, i) { return i % 2 ? y + (v - y) * 0.8 - 2 : x + (v - x) * 0.82; }); Pl(g, p2, y < 80 ? '#5a6c44' : '#4c5c3a');
        });
        [[120, 40, 14, 6], [220, 36, 18, 7], [70, 84, 12, 5], [262, 90, 14, 6], [150, 128, 16, 5]].forEach(function (m) { E(g, m[0], m[1], m[2], m[3], '#5a7234'); E(g, m[0] - 2, m[1] - 1, m[2] * 0.6, m[3] * 0.5, '#6a843e'); });   // 青苔
        [[112, 30, 12, 34], [206, 18, 10, 30], [246, 50, 9, 24], [150, 22, 7, 18]].forEach(function (s) {        // 背上長出的石筍
          Pl(g, [s[0] - s[2], s[1] + 6, s[0], s[1] - s[3] + 6, s[0] + s[2], s[1] + 6], '#5e5850'); Pl(g, [s[0], s[1] - s[3] + 6, s[0] + s[2], s[1] + 6, s[0] + 2, s[1] + 6], '#46423a');
        });
      }) };
    },
    bones: function () {
      return { ax: 170, ay: 130, img: mk('b_bones', 340, 210, function (g) {
        E(g, 170, 158, 160, 48, '#2e2822'); E(g, 170, 152, 150, 40, '#3e3530');               // 土堆
        for (var i = 0; i < 6; i++) {                                                          // 肋骨
          var y0 = 40 + i * 17, w = 120 - i * 9;
          [-1, 1].forEach(function (s) {
            Ln(g, [170, y0, 170 + s * w * 0.6, y0 - 10, 170 + s * w, y0 + 22, 170 + s * (w - 8), y0 + 60], 15, '#6e6656');
            Ln(g, [170, y0 - 1, 170 + s * w * 0.6, y0 - 11, 170 + s * w, y0 + 21, 170 + s * (w - 8), y0 + 59], 9, '#c4bca4');
          });
        }
        for (i = 0; i < 9; i++) { E(g, 170, 22 + i * 14, 12, 7, '#8a8270'); E(g, 170, 21 + i * 14, 10, 5, '#d0c8b0'); }   // 脊椎
        [-1, 1].forEach(function (s) {                                                         // 肩胛骨、鎖骨
          Pl(g, [170 + s * 30, 18, 170 + s * 92, 8, 170 + s * 84, 52, 170 + s * 40, 44], '#8a8270'); Pl(g, [170 + s * 34, 20, 170 + s * 88, 12, 170 + s * 80, 46, 170 + s * 42, 40], '#bab29a');
        });
        [[60, 168], [110, 176], [236, 172], [290, 162], [190, 182]].forEach(function (b, k) {   // 散落的骨頭、小頭骨
          if (k % 2) { E(g, b[0], b[1], 9, 7, '#a8a088'); E(g, b[0] - 3, b[1], 2, 2, '#2a2420'); E(g, b[0] + 3, b[1], 2, 2, '#2a2420'); }
          else Ln(g, [b[0] - 12, b[1] + 3, b[0] + 12, b[1] - 3], 4, '#a8a088');
        });
      }) };
    },
    worm: function () {
      return { ax: 170, ay: 120, img: mk('b_worm', 340, 190, function (g) {
        E(g, 170, 140, 162, 46, '#8a6c3c'); E(g, 170, 134, 150, 40, '#b09058'); E(g, 160, 128, 120, 28, '#c0a066');
        for (var r = 0; r < 4; r++) arc(g, 170, 170 + r * 4, 70 + r * 26, 3.6, 5.8, 2, '#9a7c48');   // 沙紋
        // 露出沙面的身體 (三個拱起來的環節)
        [[40, 128, 50], [118, 230, 92], [232, 306, 46]].forEach(function (A) {
          var x0 = A[0], x1 = A[1], top = A[2], n = 18;
          for (var k = 0; k <= n; k++) {
            var t = k / n, x = x0 + (x1 - x0) * t, y = 136 - Math.sin(t * Math.PI) * (136 - top), rr = 15 + Math.sin(t * Math.PI) * 4;
            E(g, x, y + 2, rr, rr, '#4e3826'); E(g, x, y, rr - 1, rr - 2, k % 2 ? '#7a5a3e' : '#6a4e36'); E(g, x - 2, y - 5, rr * 0.55, rr * 0.35, '#8e6c4c');
            if (k % 3 === 1) Pl(g, [x - 4, y - rr + 2, x, y - rr - 7, x + 4, y - rr + 2], '#3e2c1e');
          }
        });
        E(g, 80, 138, 50, 7, '#b09058'); E(g, 174, 138, 64, 8, '#b09058'); E(g, 270, 138, 44, 7, '#b09058');   // 沙蓋住環節的底部
      }) };
    },
    kraken: function () {
      return { ax: 170, ay: 112, img: mk('b_kraken', 340, 190, function (g) {
        E(g, 170, 118, 166, 74, '#c8d6e0'); E(g, 170, 112, 158, 68, '#8ea8b8'); E(g, 170, 108, 148, 62, '#9cb6c4');
        g.globalAlpha = 0.36;                                                                  // 冰下的巨大身影
        E(g, 170, 100, 92, 46, '#283848');
        for (var k = 0; k < 6; k++) { var a = 0.4 + k * 0.45; Ln(g, [170 + Math.cos(a) * 70, 104 + Math.sin(a) * 24, 170 + Math.cos(a) * 130, 110 + Math.sin(a) * 50, 170 + Math.cos(a + 0.3) * 150, 104 + Math.sin(a + 0.3) * 56], 12, '#2c3c4c'); }
        E(g, 140, 96, 9, 5, '#7a7a5a'); E(g, 200, 96, 9, 5, '#7a7a5a');
        g.globalAlpha = 1;
        [[170, 108, 60, 40, 150, 70], [170, 108, 250, 60, 300, 90], [170, 108, 90, 150, 60, 160], [170, 108, 240, 150, 270, 165], [170, 108, 170, 40, 190, 50]].forEach(function (c) { Ln(g, c, 2, '#5a7888'); });   // 裂痕
        [[30, 120, 18, 10], [312, 112, 16, 9], [100, 170, 20, 8], [250, 172, 18, 8], [60, 70, 14, 8], [290, 62, 12, 7]].forEach(function (s) { E(g, s[0], s[1], s[2], s[3], '#dce6ee'); E(g, s[0], s[1] + 3, s[2], s[3] * 0.5, '#b0c4d0'); });   // 雪堆、碎冰
      }) };
    },
    dragon: function () {
      return { ax: 172, ay: 136, img: mk('b_dragon', 344, 220, function (g) {
        [-1, 1].forEach(function (s) {                                                          // 收起來的翅膀
          Pl(g, [172 + s * 50, 80, 172 + s * 150, 6, 172 + s * 168, 60, 172 + s * 150, 150, 172 + s * 70, 140], '#2e1614');
          Ln(g, [172 + s * 50, 80, 172 + s * 150, 6, 172 + s * 168, 60], 7, '#4e2620');
          Ln(g, [172 + s * 150, 6, 172 + s * 150, 150], 4, '#4e2620'); Ln(g, [172 + s * 150, 6, 172 + s * 110, 145], 4, '#4e2620');
        });
        Ln(g, [270, 160, 330, 188, 300, 212, 200, 206], 26, '#3e1c16'); Ln(g, [270, 160, 330, 186, 300, 208, 200, 204], 18, '#5a2a20');   // 尾巴
        for (var k = 0; k < 5; k++) Pl(g, [290 + k * 6 - (k > 2 ? 50 : 0), 196 + (k > 2 ? 10 : -18) - 4, 296 + k * 6 - (k > 2 ? 50 : 0), 184 + (k > 2 ? 10 : -18) - 4, 302 + k * 6 - (k > 2 ? 50 : 0), 196 + (k > 2 ? 10 : -18) - 4], '#2e1410');
        E(g, 172, 124, 116, 66, '#3e1c16'); E(g, 172, 118, 110, 60, '#5a2a20'); E(g, 160, 100, 70, 34, '#6a3426');   // 身體
        E(g, 172, 154, 74, 26, '#7a4e32'); for (k = 0; k < 5; k++) Ln(g, [118 + k * 6, 146 + k * 4, 226 - k * 6, 146 + k * 4], 2, '#5e3a26');   // 腹甲
        for (k = 0; k < 9; k++) { var x = 82 + k * 22, y = 66 - Math.sin(k / 8 * Math.PI) * 14; Pl(g, [x - 8, y + 10, x, y - 14, x + 8, y + 10], '#2a120e'); }   // 背棘
        [-1, 1].forEach(function (s) { E(g, 172 + s * 92, 170, 30, 24, '#4a221a'); for (var c = 0; c < 3; c++) Pl(g, [172 + s * 92 - 14 + c * 12, 188, 172 + s * 92 - 10 + c * 12, 200, 172 + s * 92 - 6 + c * 12, 188], '#8a8070'); });   // 後腳、爪
      }) };
    }
  };
  // 部位圖 (面向下方，左右對稱)
  var PARTART = {
    turtleHead: function (open) {
      return mk('p_th' + open, 72, 60, function (g) {
        E(g, 36, 26, 26, 20, '#434e36'); E(g, 36, 22, 22, 15, '#56624a'); E(g, 36, 42, 18, 12, '#4e5a40');
        for (var k = 0; k < 4; k++) E(g, 22 + k * 9, 14 + (k % 2) * 3, 5, 3, '#3e4832');
        Pl(g, [20, 44, 36, 58, 52, 44], '#2e2a22'); Pl(g, [24, 44, 36, 54, 48, 44], '#4a4232');   // 鳥喙
        if (open) { Pl(g, [24, 46, 36, 58, 48, 46], '#1a0e0a'); }
        R(g, 20, 26, 5, 4, '#b89c48'); R(g, 47, 26, 5, 4, '#b89c48'); R(g, 22, 27, 2, 3, '#1a1410'); R(g, 48, 27, 2, 3, '#1a1410');
      });
    },
    turtleLeg: function () {
      return mk('p_tl', 64, 66, function (g) {
        E(g, 32, 24, 22, 20, '#3e4832'); R(g, 14, 24, 36, 30, '#46523a'); E(g, 32, 54, 22, 10, '#3e4832');
        for (var y = 18; y < 52; y += 8) for (var x = 18; x < 48; x += 10) E(g, x + (y % 16 ? 5 : 0), y, 4, 3, '#56644a');
        for (var c = 0; c < 4; c++) Pl(g, [14 + c * 11, 56, 18 + c * 11, 66, 22 + c * 11, 56], '#a09478');
      });
    },
    skull: function (open) {
      return mk('p_sk' + open, 84, 78, function (g) {
        E(g, 42, 32, 36, 30, '#8a8270'); E(g, 42, 30, 34, 27, '#d0c8b0'); E(g, 36, 20, 20, 12, '#ddd6c0');
        E(g, 27, 36, 10, 11, '#1e1814'); E(g, 57, 36, 10, 11, '#1e1814'); R(g, 26, 38, 3, 3, '#8a3828'); R(g, 56, 38, 3, 3, '#8a3828');
        Pl(g, [38, 52, 42, 44, 46, 52], '#2a2420');
        var jy = open ? 66 : 60;
        R(g, 22, 56, 40, 6, '#bab29a'); for (var k = 0; k < 8; k++) R(g, 24 + k * 5, 56, 3, 5, '#e0d8c4');
        R(g, 20, jy, 44, 10, '#a8a088'); for (k = 0; k < 8; k++) R(g, 24 + k * 5, jy - 3, 3, 4, '#e0d8c4');
        Ln(g, [60, 12, 54, 22, 58, 28], 2, '#7a7260'); Ln(g, [20, 18, 26, 26], 2, '#7a7260');
      });
    },
    boneHand: function () {
      return mk('p_bh', 76, 60, function (g) {
        E(g, 38, 20, 22, 14, '#8a8270'); E(g, 38, 18, 20, 12, '#c4bca4');
        for (var f = 0; f < 4; f++) { var x = 18 + f * 13; Ln(g, [x, 24, x - 2, 40, x + 1, 54], 8, '#8a8270'); Ln(g, [x, 23, x - 2, 39, x + 1, 53], 5, '#d0c8b0'); E(g, x - 2, 40, 4, 3, '#e0d8c4'); }
      });
    },
    wormHead: function (open) {
      return mk('p_wh' + open, 72, 72, function (g) {
        E(g, 36, 38, 32, 30, '#4e3826'); E(g, 36, 36, 30, 28, '#7a5a3e');
        for (var k = 0; k < 8; k++) { var a = k / 8 * 6.283; E(g, 36 + Math.cos(a) * 24, 36 + Math.sin(a) * 22, 6, 5, '#6a4e36'); }
        E(g, 36, 38, open ? 20 : 14, open ? 18 : 12, '#1e100a');
        for (k = 0; k < 12; k++) { var b = k / 12 * 6.283, r = open ? 19 : 13; Pl(g, [36 + Math.cos(b - 0.15) * r, 38 + Math.sin(b - 0.15) * r * 0.9, 36 + Math.cos(b) * (r - 7), 38 + Math.sin(b) * (r - 7) * 0.9, 36 + Math.cos(b + 0.15) * r, 38 + Math.sin(b + 0.15) * r * 0.9], '#cfc2a4'); }
      });
    },
    wormSeg: function () { return mk('p_ws', 48, 30, function (g) { E(g, 24, 16, 22, 13, '#4e3826'); E(g, 24, 14, 21, 11, '#7a5a3e'); E(g, 20, 10, 12, 5, '#8e6c4c'); }); },
    wormTail: function () {
      return mk('p_wt', 40, 56, function (g) { Pl(g, [8, 56, 20, 0, 32, 56], '#4e3826'); Pl(g, [12, 56, 20, 8, 28, 56], '#7a5a3e'); Pl(g, [16, 22, 20, 0, 24, 22], '#cfc2a4'); for (var k = 0; k < 4; k++) R(g, 12 + k, 30 + k * 7, 16 - k * 2, 2, '#5e4430'); });
    },
    mantle: function (open) {
      return mk('p_mt' + open, 116, 92, function (g) {
        E(g, 58, 50, 54, 40, '#2e3c4a'); E(g, 58, 46, 50, 36, '#4a5a6a'); E(g, 50, 30, 30, 16, '#5a6a7a');
        [[30, 30, 6], [76, 24, 8], [86, 50, 5], [40, 58, 7], [62, 16, 4]].forEach(function (m) { E(g, m[0], m[1], m[2], m[2] * 0.7, '#3c4a5a'); });
        E(g, 36, 62, 11, 8, '#a89a58'); E(g, 80, 62, 11, 8, '#a89a58'); R(g, 28, 61, 16, 3, '#1a1410'); R(g, 72, 61, 16, 3, '#1a1410');   // 橫向的瞳孔
        if (open) { Pl(g, [50, 78, 58, 90, 66, 78], '#1a1410'); }
      });
    },
    dragonHead: function (open, crest) {
      return mk('p_dh' + open + crest, 76, 66, function (g) {
        Ln(g, [22, 22, 8, 4, 2, 10], 6, '#7a7060'); Ln(g, [54, 22, 68, 4, 74, 10], 6, '#7a7060');   // 角
        E(g, 38, 28, 24, 18, '#3e1c16'); E(g, 38, 26, 22, 15, '#5a2a20');
        Pl(g, [26, 16, 38, 6, 50, 16, 38, 20], crest);                                         // 頭冠 (各頭不同顏色)
        E(g, 38, 46, 16, 13, '#5a2a20'); E(g, 38, 44, 13, 9, '#6a3426');
        R(g, 22, 26, 7, 3, crest); R(g, 47, 26, 7, 3, crest); R(g, 24, 27, 3, 2, '#1a0c08'); R(g, 49, 27, 3, 2, '#1a0c08');
        E(g, 32, 52, 2, 2, '#1a0c08'); E(g, 44, 52, 2, 2, '#1a0c08');
        if (open) { E(g, 38, 58, 12, 7, '#1a0806'); for (var k = 0; k < 5; k++) R(g, 29 + k * 4, 53, 2, 3, '#c8bca0'); }
        else { R(g, 28, 57, 20, 2, '#2a100c'); }
      });
    }
  };
  T.bodyArt = function (k) { return BODYART[k](); };
  T.partArt = PARTART;

  // ======================= 繪圖 =======================
  // 地面：鑽洞、冰洞、身體的影子 (在單位之前畫)
  T.drawFloor = function (g, L, sx, sy, Tz, px) {
    var Ti = L.titan; if (!Ti) return;
    var k = Tz / 16;
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.ellipse(sx(Ti.bx), sy(Ti.by + Ti.def.body[1] * 0.7), (Ti.def.body[0] + 1) * Tz, Ti.def.body[1] * 0.5 * Tz, 0, 0, 6.283); g.fill();
    Ti.holes.forEach(function (h) {
      var X = sx(h.x), Y = sy(h.y);
      if (Ti.k === 'kraken') {
        g.fillStyle = '#c8d8e4'; g.beginPath(); g.ellipse(X, Y, Tz * 1.25, Tz * 0.7, 0, 0, 6.283); g.fill();
        g.fillStyle = '#1c2c3a'; g.beginPath(); g.ellipse(X, Y, Tz * 1.0, Tz * 0.52, 0, 0, 6.283); g.fill();
        g.fillStyle = '#2a4050'; g.fillRect(X - Tz * 0.5, Y - k * 2, Tz * 0.4, k * 2);
      } else {
        g.fillStyle = '#9a7c48'; g.beginPath(); g.ellipse(X, Y, Tz * 1.25, Tz * 0.68, 0, 0, 6.283); g.fill();
        g.fillStyle = '#2e2214'; g.beginPath(); g.ellipse(X, Y + k, Tz * 0.95, Tz * 0.48, 0, 0, 6.283); g.fill();
      }
    });
  };
  // 身體 (跟單位一起依 y 排序)
  T.drawBody = function (g, L, sx, sy, Tz) {
    var Ti = L.titan; if (!Ti) return;
    var art = Ti.art || (Ti.art = BODYART[Ti.k]()), k = Tz / 16, bob = Ti.dead ? 0 : Math.round(Math.sin(Ti.t * 1.4) * 1.2) * k;
    var cx0 = sx(Ti.bx), cy0 = sy(Ti.by), W0 = art.img.width * k, H0 = art.img.height * k;
    // 地上的大影子
    g.fillStyle = 'rgba(0,0,0,0.32)'; g.beginPath(); g.ellipse(cx0, cy0 - art.ay * k + H0 * 0.9, W0 * 0.42, H0 * 0.1, 0, 0, 6.283); g.fill();
    if (Ti.dead) g.globalAlpha = 0.75;
    var br = Ti.dead ? 0 : Math.sin(Ti.t * 1.4) * 0.012;      // 呼吸：身體微微脹縮
    g.drawImage(art.img, Math.round(cx0 - art.ax * k * (1 + br)), Math.round(cy0 - art.ay * k * (1 + br) + bob), W0 * (1 + br), H0 * (1 + br * 1.5));
    g.globalAlpha = 1;
    // 身邊飄的東西：龍是火星、巨蛸是氣泡、骨巨人是骨灰、其他是塵土
    if (!Ti.dead) {
      var PC = { dragon: ['#c85a20', '#e08a3a'], kraken: ['#5a8aa8', '#8ab0c8'], bones: ['#8a8474', '#a8a290'], turtle: ['#6a7a50', '#8a9a68'], worm: ['#7a6448', '#9a8060'] }[Ti.k] || ['#7a6a50', '#9a8a70'];
      for (var q = 0; q < 14; q++) {
        var ph = (Ti.t * 0.25 + q * 0.071) % 1, px0 = cx0 + (((q * 37) % 100) / 100 - 0.5) * W0 * 0.8 + Math.sin(Ti.t + q) * k * 3, py0 = cy0 - art.ay * k + H0 * (0.9 - ph * 0.9);
        g.globalAlpha = Math.sin(ph * Math.PI) * 0.7; g.fillStyle = PC[q % 2]; g.fillRect(Math.round(px0), Math.round(py0), Math.max(1, k * (q % 3 ? 1 : 2)), Math.max(1, k * (q % 3 ? 1 : 2)));
      }
      g.globalAlpha = 1;
    }
  };
  T.sortY = function (L) { return L.titan.by + L.titan.def.body[1] * 0.4; };
  function blit(g, img, X, Y, k, ax, ay, flash) {
    g.drawImage(flash ? tint(img, img.__k || (img.__k = 't' + Math.random())) : img, Math.round(X - ax * k), Math.round(Y - ay * k), img.width * k, img.height * k);
  }
  // 粗的管子 (脖子、觸手、手臂)：一串圓
  function tube(g, pts, r0, r1, c0, c1, Tz) {
    var n = pts.length;
    for (var i = 0; i < n; i++) {
      var t = i / Math.max(1, n - 1), r = (r0 + (r1 - r0) * t) * Tz;
      g.fillStyle = c0; g.beginPath(); g.ellipse(pts[i][0], pts[i][1] + r * 0.15, r, r * 0.9, 0, 0, 6.283); g.fill();
    }
    for (i = 0; i < n; i++) {
      var t2 = i / Math.max(1, n - 1), r2 = (r0 + (r1 - r0) * t2) * Tz;
      g.fillStyle = c1; g.beginPath(); g.ellipse(pts[i][0], pts[i][1] - r2 * 0.1, r2 * 0.82, r2 * 0.7, 0, 0, 6.283); g.fill();
    }
  }
  function bez(a, b, c, n) { var o = []; for (var i = 0; i <= n; i++) { var t = i / n, u = 1 - t; o.push([u * u * a[0] + 2 * u * t * b[0] + t * t * c[0], u * u * a[1] + 2 * u * t * b[1] + t * t * c[1]]); } return o; }

  // 部位：回傳 true 表示已經畫好 (render.js 就不畫一般的點陣圖)
  T.drawPart = function (g, e, X, Y, Tz, px, sx, sy) {
    var P = e.part, Ti = e.titan, k = Tz / 16, t = Ti.t + (e.id || 0) * 0.7, fl = e.flash > 0, open = e.atkAnim > 0 || (e.lunge && e.lunge.t > 0.3);
    var lx = e.lunge ? Math.cos(e.lunge.a) * Math.sin(Math.min(1, e.lunge.t) * Math.PI) * Tz * 0.6 : 0;
    var ly = e.lunge ? Math.sin(e.lunge.a) * Math.sin(Math.min(1, e.lunge.t) * Math.PI) * Tz * 0.4 : 0;
    var lift = (e.lift || 0) > 0 ? -Math.sin(Math.min(1, e.lift) * Math.PI) * Tz * 0.7 : 0;
    var em = e.emerge > 0 ? e.emerge / 0.6 : 0;           // 剛冒出來：從地底升上來
    var HX, HY, img;
    switch (P.draw) {
      case 'turtleHead':
        HX = X + lx + Math.sin(t * 0.9) * Tz * 0.25; HY = Y - Tz * 0.6 + ly + Math.cos(t * 1.1) * k * 2;
        var nb = [sx(Ti.bx + P.neck[0]), sy(Ti.by + P.neck[1])];
        tube(g, bez(nb, [(nb[0] + HX) / 2, nb[1] + Tz * 0.4], [HX, HY - Tz * 0.3], 10), 0.75, 0.6, '#2e3424', '#4a5640', Tz);
        img = PARTART.turtleHead(open ? 1 : 0); blit(g, img, HX, HY, k * 0.7, 36, 30, fl); break;
      case 'turtleLeg':
        img = PARTART.turtleLeg(); blit(g, img, X, Y + Tz * 0.3 + lift, k * 0.7, 32, 66, fl); break;
      case 'skull':
        img = PARTART.skull(open ? 1 : 0); blit(g, img, X + lx, Y - Tz * 0.2 + ly + Math.sin(t) * k * 2 + lift * 0.4, k * 0.75, 42, 60, fl); break;
      case 'boneHand':
        var sh = [sx(Ti.bx + P.shoulder[0]), sy(Ti.by + P.shoulder[1])], hx = X + lx, hy = Y - Tz * 0.2 + ly + lift;
        var el = [(sh[0] + hx) / 2 + (P.shoulder[0] < 0 ? -1 : 1) * Tz * 1.2, Math.min(sh[1], hy) - Tz * 1.6];
        [[sh, el], [el, [hx, hy - Tz * 0.5]]].forEach(function (s) {
          g.strokeStyle = '#6e6656'; g.lineWidth = Tz * 0.45; g.lineCap = 'round'; g.beginPath(); g.moveTo(s[0][0], s[0][1]); g.lineTo(s[1][0], s[1][1]); g.stroke();
          g.strokeStyle = '#c4bca4'; g.lineWidth = Tz * 0.28; g.beginPath(); g.moveTo(s[0][0], s[0][1] - k * 2); g.lineTo(s[1][0], s[1][1] - k * 2); g.stroke();
        });
        g.fillStyle = '#d0c8b0'; g.beginPath(); g.ellipse(el[0], el[1], Tz * 0.34, Tz * 0.3, 0, 0, 6.283); g.fill();
        img = PARTART.boneHand(); blit(g, img, hx, hy, k * 0.7, 38, 30, fl); break;
      case 'wormHead': case 'wormTail':
        var hgt = (P.draw === 'wormHead' ? 3.4 : 2.6) * (1 - em), seg = PARTART.wormSeg(), n = Math.max(1, Math.round(hgt * 2)), sw = Math.sin(t * 1.6) * Tz * 0.3;
        for (var i = 0; i < n; i++) { var f = i / n; blit(g, seg, X + sw * f * f + lx * f, Y - f * hgt * Tz + ly * f, k * 0.75, 24, 16, fl); }
        img = P.draw === 'wormHead' ? PARTART.wormHead(open ? 1 : 0) : PARTART.wormTail();
        blit(g, img, X + sw + lx, Y - hgt * Tz + ly + lift * 0.5, k * 0.7, P.draw === 'wormHead' ? 36 : 20, P.draw === 'wormHead' ? 40 : 50, fl); break;
      case 'tentacle':
        var H = 3.6 * (1 - em), sway = Math.sin(t * 1.7) * Tz * 0.9, curl = Math.cos(t * 1.1) * Tz * 0.6;
        var tip = [X + sway + lx * 1.5, Y - H * Tz + ly * 1.5 + lift], pts = bez([X, Y], [X - sway * 0.6 + curl, Y - H * Tz * 0.55], tip, 14);
        tube(g, pts, 0.45, 0.12, '#3a2c44', fl ? '#a07888' : '#6a5274', Tz);
        for (i = 2; i < pts.length - 2; i += 2) { g.fillStyle = '#b8a0a8'; g.fillRect(pts[i][0] - k * 1.5 + Tz * 0.2, pts[i][1] - k, k * 3, k * 2); }   // 吸盤
        break;
      case 'mantle':
        img = PARTART.mantle(open ? 1 : 0); blit(g, img, X + lx * 0.5, Y + Tz * 0.4 + em * Tz * 2 + ly * 0.5 + Math.sin(t) * k * 2, k * 0.8, 58, 80, fl); break;
      case 'dragonHead':
        var ix = Ti.def.parts.indexOf(P);
        HX = X + lx + Math.sin(t * 1.2 + ix * 2) * Tz * 0.5; HY = Y - Tz * 0.8 + ly + Math.cos(t * 0.9 + ix) * Tz * 0.25 + lift * 0.4;
        var a0 = [sx(Ti.bx + P.neck[0]), sy(Ti.by + P.neck[1])], mid = [(a0[0] + HX) / 2 + Math.sin(t + ix) * Tz * 0.8, Math.min(a0[1], HY) - Tz * 1.8];
        var np = bez(a0, mid, [HX, HY - Tz * 0.3], 16);
        tube(g, np, 0.62, 0.48, '#3e1c16', '#5a2a20', Tz);
        for (i = 1; i < np.length - 1; i += 2) { g.fillStyle = '#2a120e'; g.beginPath(); g.moveTo(np[i][0] - k * 3, np[i][1] - Tz * 0.35); g.lineTo(np[i][0], np[i][1] - Tz * 0.7); g.lineTo(np[i][0] + k * 3, np[i][1] - Tz * 0.35); g.fill(); }
        img = PARTART.dragonHead(open ? 1 : 0, P.crest); blit(g, img, HX, HY, k * 0.7, 38, 34, fl); break;
    }
    // 血條
    if (e.hp < e.maxHp) {
      var bw = Tz * 1.6, by = Y - Tz * (P.draw === 'tentacle' ? 4.0 : P.draw === 'wormHead' ? 4.4 : P.draw === 'dragonHead' ? 2.4 : 2.2);
      g.fillStyle = '#000'; g.fillRect(X - bw / 2, by, bw, px * 2);
      g.fillStyle = '#c02a2a'; g.fillRect(X - bw / 2, by, bw * Math.max(0, e.hp / e.maxHp), px * 2);
    }
    return true;
  };

  // 畫面上方：巨獸的總血量
  T.hud = function (g, L, W, H, dpr, top) {
    var Ti = L.titan; if (!Ti || !Ti.awake || Ti.dead) return;
    var all = Ti.parts, hp = 0, mx = 0;
    all.forEach(function (e) { hp += e.dead ? 0 : Math.max(0, e.hp); mx += e.maxHp; });
    var later = Ti.def.parts.filter(function (P) { return (P.phase || 0) > Ti.phase; }).length;
    var bw = Math.min(W * 0.5, 460 * dpr), bx = W / 2 - bw / 2, by = top;
    g.fillStyle = '#000'; g.fillRect(bx - 2, by - 2, bw + 4, 16 * dpr + 4);
    g.fillStyle = '#6a1a10'; g.fillRect(bx, by, bw * (mx ? hp / mx : 0), 16 * dpr);
    g.font = 'bold ' + Math.round(12 * dpr) + 'px "Microsoft JhengHei", sans-serif'; g.textAlign = 'center';
    g.fillStyle = '#e8c070';
    g.fillText(Ti.def.name + '　部位 ' + all.filter(function (e) { return !e.dead; }).length + '/' + all.length + (later ? '（還有本體）' : '') + (Ti.hidden.length ? '　鑽進地底：' + Ti.hidden.length : ''), W / 2, by + 12.5 * dpr);
  };
  // 圖鑑用：整隻巨獸的預覽 (身體 + 部位放在原位)
  T.preview = function (k) {
    var D = T.DEFS[k], art = BODYART[k](), sc = 2, Tz = 16 * sc / 2;
    var c = document.createElement('canvas'), M = 70; c.width = art.img.width + M * 2; c.height = art.img.height + 110;
    var g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    var B = { x: art.ax + M, y: art.ay };
    function sx(x) { return B.x + (x - 100) * 16; } function sy(y) { return B.y + (y - 100) * 16; }
    var Ti = { k: k, def: D, bx: 100, by: 100, t: 0, holes: (D.holes || []).map(function (h) { return { x: 100 + h[0], y: 100 + h[1] }; }), parts: [], hidden: [] };
    T.drawFloor(g, { titan: Ti }, sx, sy, 16, 1);
    g.drawImage(art.img, M, 0);
    var used = 0, hs = Ti.holes.slice().sort(function (a, b) { return b.y - a.y; });
    D.parts.forEach(function (P, i) {
      if (P.phase) return;
      var pos = P.hole ? hs[(used++) % hs.length] : { x: 100 + P.at[0], y: 100 + P.at[1] };
      T.drawPart(g, { part: P, titan: Ti, id: i, hp: 1, maxHp: 1, flash: 0, atkAnim: 0 }, sx(pos.x), sy(pos.y), 16, 1, sx, sy);
    });
    return c;
  };
})(window.Sango);

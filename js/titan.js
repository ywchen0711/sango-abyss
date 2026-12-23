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
    turtle: { name: '玄甲巨龜', area: '龜眠深湖', act: 1, body: [8.5, 4.6], acts: ['rockfall', 'shellCharge', 'quakeRings'], bodyCd: 6.5, move: { spd: 0.7, heavy: 1, stride: 1.2 },
      desc: '背甲大得像一座島，睡在地底湖裡幾千年。牠會一步一震地朝你走來；龜首會咬、會吐寒氣，前足一踩就震裂地面。大招：縮進甲殼整座衝撞過來 (地上會先畫出路線)、一腳踏出一圈圈有缺口的震波、甲殼一震洞頂落石。',
      parts: [
        { k: 'head', name: '龜首', draw: 'turtleHead', at: [0, 5.6], neck: [0, 3.2], hp: 16, dmg: 1.5, scale: 2.4, elem: 'cold', acts: [['bite', 3.6, 3, 2.4], ['breath', 9, 2, 4]] },
        { k: 'legL', name: '左前足', draw: 'turtleLeg', at: [-7.6, 3.4], hp: 10, dmg: 1.4, scale: 2.2, acts: [['stomp', 4.6, 1, 3.2]] },
        { k: 'legR', name: '右前足', draw: 'turtleLeg', at: [7.6, 3.4], hp: 10, dmg: 1.4, scale: 2.2, acts: [['stomp', 4.6, 1, 3.2]] }
      ] },
    bones: { name: '萬骨巨像', area: '萬骨坑', act: 2, body: [8, 3.8], acts: ['bonespikes', 'boneCage', 'crawlLunge'], bodyCd: 7, move: { spd: 0.9, lurch: 1, stride: 1.4 },
      desc: '古戰場上萬具屍骨堆成的巨人，半截身子埋在土裡，用兩隻骨手拖著身體爬過來。巨顱會放魂彈、叫骷髏出來；骨手會拍、會掃。大招：撐起雙手整個撲過來、在你身邊圍出一圈只有一個缺口的骨牢、地上冒出一排排骨刺。',
      parts: [
        { k: 'skull', name: '巨顱', draw: 'skull', at: [0, 4.8], hp: 16, dmg: 1.4, scale: 2.5, elem: 'magic', acts: [['bolts', 9, 3, 2.6], ['summon', 12, 1, 9]] },
        { k: 'handL', name: '左骨手', draw: 'boneHand', at: [-7.2, 3.4], shoulder: [-3.6, -0.6], hp: 10, dmg: 1.6, scale: 2.2, acts: [['slam', 7, 2, 3.4], ['sweep', 3.8, 2, 3]] },
        { k: 'handR', name: '右骨手', draw: 'boneHand', at: [7.2, 3.4], shoulder: [3.6, -0.6], hp: 10, dmg: 1.6, scale: 2.2, acts: [['slam', 7, 2, 3.4], ['sweep', 3.8, 2, 3]] }
      ] },
    worm: { name: '沙海巨蠕', area: '鳴沙巨坑', act: 3, body: [8.5, 3.5], acts: ['sandspikes', 'dive', 'quicksand'], bodyCd: 6.5, move: {},
      holes: [[-11.6, 1.8], [11.6, 1.8], [-5.5, 6.5], [5.5, 6.5], [0, 8.8]],
      desc: '整座沙丘其實是牠盤起來的身體。蠕首和尾刺會鑽進沙裡，從別的洞冒出來；鑽進去的時候打不到。大招：整座沙丘沉進地底，沙脊追著你跑，再從你腳下爆出來；流沙漩渦把你往牠身邊吸；滿地沙刺。',
      parts: [
        { k: 'maw', name: '蠕首', draw: 'wormHead', hole: 1, burrow: 1, hp: 18, dmg: 1.5, scale: 2.4, elem: 'poison', acts: [['bite', 3.6, 3, 2.4], ['spit', 9, 2, 4]] },
        { k: 'tail', name: '尾刺', draw: 'wormTail', hole: 1, burrow: 1, hp: 12, dmg: 1.6, scale: 2.2, acts: [['sweep', 4, 2, 3], ['slam', 7, 2, 3.4]] }
      ] },
    kraken: { name: '冰淵巨蛸', area: '碎冰淵', act: 4, body: [9, 4.5], acts: ['iceshards', 'iceCrack', 'whirl'], bodyCd: 6.5, move: { spd: 1.1, stride: 0.6 },
      holes: [[-11.8, 1.2], [11.8, 1.2], [-6.5, 6], [6.5, 6], [-2.5, 9], [2.5, 9]],
      desc: '結冰的湖面下藏著一隻巨蛸，整片冰丘會在湖面上滑動。先打掉從冰洞伸出來的 4 隻觸手 (會換洞)，巨蛸之首才會破冰而出，牠會吐寒流、射冰錐。大招：冰面放射狀裂開、捲起漩渦把你吸過去、冰錐雨。',
      parts: [
        { k: 't1', name: '觸手', draw: 'tentacle', hole: 1, burrow: 1, hp: 7, dmg: 1.4, scale: 2.0, acts: [['slam', 7, 2, 3.2], ['sweep', 3.6, 2, 3]] },
        { k: 't2', name: '觸手', draw: 'tentacle', hole: 1, burrow: 1, hp: 7, dmg: 1.4, scale: 2.0, acts: [['slam', 7, 2, 3.2], ['sweep', 3.6, 2, 3]] },
        { k: 't3', name: '觸手', draw: 'tentacle', hole: 1, burrow: 1, hp: 7, dmg: 1.4, scale: 2.0, acts: [['slam', 7, 2, 3.2], ['sweep', 3.6, 2, 3]] },
        { k: 't4', name: '觸手', draw: 'tentacle', hole: 1, burrow: 1, hp: 7, dmg: 1.4, scale: 2.0, acts: [['slam', 7, 2, 3.2], ['sweep', 3.6, 2, 3]] },
        { k: 'mantle', name: '巨蛸之首', draw: 'mantle', phase: 1, at: [0, 5.6], hp: 20, dmg: 1.6, scale: 2.8, elem: 'cold', acts: [['breath', 9, 2, 3.6], ['bolts', 10, 2, 2.6], ['bite', 3.8, 2, 2.4]] }
      ] },
    dragon: { name: '焚天三首龍', area: '龍骸熔湖', act: 5, body: [8, 4], acts: ['firerain', 'flight', 'lavaRing'], bodyCd: 7, move: { spd: 0.8, heavy: 1, stride: 1.1 },
      desc: '盤在熔岩湖上的三首龍，三條長頸各自攻擊：炎首噴火、雷首招雷、毒首吐毒池。砍掉一顆頭，剩下的會更兇。大招：展翅起飛越過你頭頂一路噴火再重重落地、拍擊熔岩捲起一圈圈火浪、振翅降下火雨。',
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
    var C = { x: Math.max(23, Math.min(L.w - 24, far.x)), y: Math.max(16, Math.min(L.h - 17, far.y)) };
    var RX = 21, RY = 14.5, i, x, y;
    for (y = 0; y < L.h; y++) for (x = 0; x < L.w; x++) {
      if (Math.pow((x + 0.5 - C.x - 0.5) / RX, 2) + Math.pow((y + 0.5 - C.y - 0.5) / RY, 2) <= 1) { L.tiles[y * L.w + x] = 0; if (L.hgt) L.hgt[y * L.w + x] = 0; }
    }
    // 通道：從競技場連到原本的最遠點 (保證走得到)
    var n = Math.ceil(Math.hypot(far.x - C.x, far.y - C.y));
    for (i = 0; i <= n; i++) {
      var px = Math.round(C.x + (far.x - C.x) * i / Math.max(1, n)), py = Math.round(C.y + (far.y - C.y) * i / Math.max(1, n));
      for (var yy = -1; yy <= 1; yy++) for (var xx = -1; xx <= 1; xx++) { var j = (py + yy) * L.w + px + xx; if (px + xx > 0 && py + yy > 0 && px + xx < L.w - 1 && py + yy < L.h - 1) { L.tiles[j] = 0; if (L.hgt) L.hgt[j] = 0; } }
    }
    // 身體：擋路但不擋視線、不擋投射物 (tile 6)；會移動，所以格子由 bodyCells 每次重新蓋
    var B = { x: C.x + 0.5, y: C.y + 0.5 - 5 };
    function inArena(o, m) { return Math.pow((o.x - C.x) / (RX + m), 2) + Math.pow((o.y - C.y) / (RY + m), 2) <= 1; }
    L.objs = L.objs.filter(function (o) { return o.kind === 'up' || !inArena(o, 2); });
    L.spawns = L.spawns.filter(function (s) { return !inArena(s, 4); });
    if (L.props) L.props = L.props.filter(function (p) { return !inArena(p, 1); });
    L.bake = null;
    var holes = (D.holes || []).map(function (h) { return { ox: h[0], oy: h[1], x: B.x + h[0], y: B.y + h[1], used: null }; });
    var Ti = L.titan = { k: A.titan, def: D, bx: B.x, by: B.y, cx: C.x + 0.5, cy: C.y + 0.5, parts: [], hidden: [], phase: 0, t: 0, cd: 5, awake: false, dead: false, holes: holes, summons: 0,
      ar: { cx: C.x + 0.5, cy: C.y + 0.5, rx: RX, ry: RY }, cells: [], valid: [], dust: [], stepPh: 0, alt: 0, sink: 0, ghost: 0, mv: null,
      dustC: { turtle: '#6a6050', bones: '#7a7464', worm: '#a08454', kraken: '#8a9aa6', dragon: '#4e3e34' }[A.titan] };
    for (y = C.y - RY; y <= C.y + RY; y += 0.5) for (x = C.x - RX; x <= C.x + RX; x += 0.5) if (canBody(Ti, x + 0.5, y + 0.5)) Ti.valid.push({ x: x + 0.5, y: y + 0.5 });
    bodyCells(L, Ti);
    L.dmap = L.dist(Math.floor(L.start.x), Math.floor(L.start.y));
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
    if (!Ti || !me) return;
    Ti.t += dt;
    Ti.dust = Ti.dust.filter(function (d) { d.t -= dt; d.x += d.vx * dt; d.y += d.vy * dt; d.vx *= 0.94; d.vy *= 0.94; d.z = Math.max(0, d.z + d.vz * dt); d.vz -= 2.5 * dt; return d.t > 0; });
    if (Ti.dust.length > 260) Ti.dust.splice(0, Ti.dust.length - 260);
    Ti.stomp = Math.max(0, (Ti.stomp || 0) - dt);
    if (Ti.dead) return;
    if (!Ti.awake) { if (!me.dead && Math.hypot(me.x - Ti.cx, me.y - Ti.cy) < 20) wake(L, Ti); return; }
    // 收起來 / 鑽地的部位：時間到再冒出來 (鑽地的先在地上畫出範圍)
    Ti.hidden = Ti.hidden.filter(function (e) {
      if (Ti.mv && ((e.tuck && Ti.mv.kind !== 'hold') || Ti.mv.kind === 'dive' || Ti.mv.kind === 'fly')) return true;
      e.hideT -= dt;
      if (e.hideT > 0) return true;
      if (!e.part.hole) {
        e.x = Ti.bx + e.part.at[0]; e.y = Ti.by + e.part.at[1]; e.tuck = 0; e.emerge = 0.4; e.cd = rnd(0.8, 1.6);
        L.ents.push(e); return false;
      }
      if (!e.next) {
        var h = freeHole(Ti, me); h.used = e; e.next = h;
        zone(e, h.x, h.y, 2.0, 0.9, 1.3, 'phys', TC.phys);
        e.hideT = 0.9; return true;
      }
      e.x = e.next.x; e.y = e.next.y; e.hole = e.next; e.next = null; e.tuck = 0; e.emerge = 0.6; e.cd = rnd(0.8, 1.6); e.burrowT = rnd(9, 13);
      L.ents.push(e); if (S.Wild) S.Wild.shakeT = 0.25;
      return false;
    });
    var live = alive(Ti);
    Ti.rage = 1 + 0.25 * (Ti.parts.length - live.length);
    // 漩渦：把主角和召喚物往身體吸，邊緣一直冒出尖刺
    if (Ti.pull) {
      var Pp = Ti.pull, src = srcOf(Ti), D = Ti.def;
      Pp.t -= dt; Pp.tick -= dt;
      L.ents.forEach(function (u) {
        if (u.dead || u.side === 1 || u.kind === 'npc' || u.kind === 'trap' || u.titan) return;
        var dx = Ti.bx - u.x, dy = Ti.by - u.y, d = Math.hypot(dx, dy) || 1;
        if (Math.hypot(dx / (D.body[0] + 1.2), dy / (D.body[1] + 1.2)) > 1) S.tryMove(L, u, dx / d * Pp.str * dt, dy / d * Pp.str * dt);
      });
      if (Pp.tick <= 0) {
        Pp.tick = 0.7;
        for (var q = 0; q < 4; q++) { var a = rnd(0, 6.283); zone(src, Ti.bx + Math.cos(a) * (D.body[0] + rnd(1, 3.5)), Ti.by + Math.sin(a) * (D.body[1] + rnd(1, 3)), 1.1, 0.7, 0.9, Pp.elem, TC[Pp.elem]); }
      }
      if (Math.random() < 0.6) { var a2 = rnd(0, 6.283), rr = rnd(1.5, 6); dust(Ti, Ti.bx + Math.cos(a2) * (D.body[0] + rr), Ti.by + Math.sin(a2) * (D.body[1] + rr * 0.8), 1, 0.6, Ti.dustC); }
      if (Pp.t <= 0) Ti.pull = null;
    }
    // 移動：正在放大招就照大招的路線走，不然慢慢逼近主角
    if (Ti.mv) MV[Ti.mv.kind](L, Ti, me, dt, Ti.mv);
    else if (!me.dead) walk(L, Ti, me, dt);
    // 身體的大招 (輪流放，不連續放同一招)
    Ti.cd -= dt;
    if (!Ti.mv && Ti.cd <= 0 && !me.dead && Math.hypot(me.x - Ti.bx, me.y - Ti.by) < 24 && live.length) {
      Ti.cd = Ti.def.bodyCd * rnd(0.85, 1.2) / Math.sqrt(Ti.rage);
      var acts = Ti.def.acts.filter(function (a) { return a !== Ti.lastAct; }), A = pick(acts);
      if (BODY[A](L, Ti, live, me) === false) { A = Ti.def.acts[0]; BODY[A](L, Ti, live, me); }
      Ti.lastAct = A;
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
    Ti.mv = null; Ti.pull = null; Ti.tele = null; Ti.ridge = null; Ti.alt = 0; Ti.sink = 0; Ti.moving = 0; Ti.windup = 0;
    if (Ti.ghost) { Ti.ghost = 0; moveBody(L, Ti, Ti.bx, Ti.by, 0); }
    var spot = { x: Ti.cx, y: Ti.cy + 1 };
    for (var rr = 0, fnd = 0; rr < 8 && !fnd; rr += 0.5) for (var aa = 0; aa < 6.283 && !fnd; aa += 0.5) {
      var qx = Ti.bx + Math.cos(aa + 1.571) * rr, qy = Ti.by + Ti.def.body[1] + 1.6 + Math.sin(aa + 1.571) * rr * 0.6;
      if (freeAt(L, qx, qy) && freeAt(L, qx + 2, qy + 0.5)) { spot = { x: qx, y: qy }; fnd = 1; }
    }
    var x = spot.x, y = spot.y, lv = Math.max(1, L.mlvl + 3), h = G.hero, src = { name: Ti.def.name, type: 'titanPart', boss: 1, lvl: lv };
    G.msg('討伐了 ' + Ti.def.name + '！巨獸倒下，留下一大堆寶物。', '#ffd070'); S.sound('win');
    if (S.Wild) S.Wild.shakeT = 1;
    S.fx({ kind: 'ring', x: Ti.bx, y: Ti.by, r: 8, color: '#a08060', dur: 1.2 }); dust(Ti, Ti.bx, Ti.by + 2, 50, 4, Ti.dustC);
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

  // ======================= 移動 =======================
  // 身體是一塊會動的「擋路格」(tile 6)：每次移動就把舊的格子清掉、在新位置重新蓋上，
  // 站在新格子上的單位被推到身體外面 (衝撞時還會受傷)。
  function inAr(Ti, x, y) { var A = Ti.ar; return Math.pow((x - A.cx) / A.rx, 2) + Math.pow((y - A.cy) / A.ry, 2) <= 1; }
  function canBody(Ti, x, y) {
    var D = Ti.def, a, i;
    for (a = 0; a < 16; a++) { var an = a / 16 * 6.283; if (!inAr(Ti, x + Math.cos(an) * (D.body[0] + 2.2), y + Math.sin(an) * (D.body[1] + 2.2))) return false; }
    for (i = 0; i < Ti.holes.length; i++) { var h = Ti.holes[i]; if (!inAr(Ti, x + h.ox + Math.sign(h.ox) * 1.3, y + h.oy + 1.3)) return false; }
    for (i = 0; i < D.parts.length; i++) { var P = D.parts[i]; if (P.at && !inAr(Ti, x + P.at[0] + Math.sign(P.at[0]) * 1.2, y + P.at[1] + 1.2)) return false; }
    return true;
  }
  function nearestValid(Ti, x, y) {
    var best = null, bd = 1e9;
    Ti.valid.forEach(function (p) { var d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y); if (d < bd) { bd = d; best = p; } });
    return best || { x: Ti.bx, y: Ti.by };
  }
  function bodyCells(L, Ti) {
    var D = Ti.def, i, x, y;
    for (i = 0; i < Ti.cells.length; i++) if (L.tiles[Ti.cells[i]] === 6) L.tiles[Ti.cells[i]] = 0;
    Ti.cells = [];
    if (Ti.ghost) return;
    for (y = Math.floor(Ti.by - D.body[1] - 1); y <= Math.ceil(Ti.by + D.body[1] + 1); y++) for (x = Math.floor(Ti.bx - D.body[0] - 1); x <= Math.ceil(Ti.bx + D.body[0] + 1); x++) {
      if (x < 1 || y < 1 || x >= L.w - 1 || y >= L.h - 1) continue;
      var j = y * L.w + x;
      if (L.tiles[j] !== 0) continue;
      if (Math.pow((x + 0.5 - Ti.bx) / D.body[0], 2) + Math.pow((y + 0.5 - Ti.by) / D.body[1], 2) <= 1) { L.tiles[j] = 6; Ti.cells.push(j); }
    }
  }
  function srcOf(Ti) { for (var i = 0; i < Ti.parts.length; i++) if (!Ti.parts[i].dead) return Ti.parts[i]; return Ti.parts[0]; }
  function freeAt(L, x, y) { return !L.solid(x - 0.3, y - 0.3) && !L.solid(x + 0.3, y - 0.3) && !L.solid(x - 0.3, y + 0.3) && !L.solid(x + 0.3, y + 0.3); }
  // 把壓在身體底下的單位推出去；crush = 傷害倍率 (衝撞、落地)
  function pushOut(L, Ti, crush) {
    var D = Ti.def, src = srcOf(Ti), mv = Ti.mv;
    L.ents.forEach(function (u) {
      if (u.titan || u.dead || u.kind === 'npc' || u.kind === 'trap') return;
      var under = L.tiles[Math.floor(u.y) * L.w + Math.floor(u.x)] === 6;
      var near = Math.pow((u.x - Ti.bx) / (D.body[0] + 0.7), 2) + Math.pow((u.y - Ti.by) / (D.body[1] + 0.7), 2) <= 1;
      if (!under && !(crush && near)) return;
      if (crush && src && u.side !== src.side && Ti.hitSet && Ti.hitSet.indexOf(u) < 0) {
        Ti.hitSet.push(u); S.hit(src, u, pk(src, crush, 'phys'), {});
        S.text && S.text(u, '輾壓', '#d08060', true); if (S.Wild) S.Wild.shakeT = 0.35;
      }
      if (!under) return;
      // 衝撞時往兩旁推開，其他時候沿著身體往外推
      var dx = (u.x - Ti.bx) / D.body[0], dy = (u.y - Ti.by) / D.body[1];
      if (mv && mv.dx != null) { var s = (u.x - Ti.bx) * -mv.dy + (u.y - Ti.by) * mv.dx >= 0 ? 1 : -1; dx = -mv.dy * s + mv.dx * 0.3; dy = mv.dx * s + mv.dy * 0.3; }
      var n = Math.hypot(dx, dy) || 1; dx /= n; dy /= n;
      for (var k = 0; k < 16; k++) {
        var a = Math.atan2(dy, dx) + (k ? (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.4 : 0);
        for (var st = 0.3; st < 16; st += 0.3) {
          var nx = u.x + Math.cos(a) * st, ny = u.y + Math.sin(a) * st;
          if (L.solid(nx, ny) && L.tiles[Math.floor(ny) * L.w + Math.floor(nx)] !== 6) break;
          if (freeAt(L, nx, ny)) { u.x = nx; u.y = ny; if (u === G.me) u.path = null; return; }
        }
      }
    });
  }
  function moveBody(L, Ti, x, y, crush) {
    Ti.bx = x; Ti.by = y;
    Ti.holes.forEach(function (h) { h.x = x + h.ox; h.y = y + h.oy; });
    bodyCells(L, Ti);
    Ti.parts.forEach(function (e) {
      if (e.dead) return;
      if (e.part.hole) { if (e.hole && !e.next) { e.x = e.hole.x; e.y = e.hole.y; } }
      else { e.x = x + e.part.at[0]; e.y = y + e.part.at[1]; }
    });
    if (!Ti.ghost) pushOut(L, Ti, crush);
  }
  // 收起部位 (縮進殼裡 / 鑽進沙裡 / 被帶上天)：打不到
  function tuck(L, Ti, carry) {
    Ti.parts.forEach(function (e) {
      if (e.dead || L.ents.indexOf(e) < 0) return;
      L.ents.splice(L.ents.indexOf(e), 1);
      if (e.hole) e.hole.used = null;
      e.tuck = 1; e.carry = carry ? 1 : 0; e.next = null; e.hideT = 0.5; Ti.hidden.push(e);
    });
  }
  function endMv(L, Ti) {
    Ti.mv = null; Ti.tele = null; Ti.hitSet = null; Ti.windup = 0;
    Ti.hidden.forEach(function (e) { e.carry = 0; e.tuck = 0; e.hideT = Math.min(e.hideT, rnd(0.4, 0.8)); });
  }
  function dust(Ti, x, y, n, sp, col) {
    for (var i = 0; i < n; i++) { var a = rnd(0, 6.283), v = rnd(0.3, 1) * (sp || 1.5); Ti.dust.push({ x: x + rnd(-0.6, 0.6), y: y + rnd(-0.3, 0.3), vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.5, z: 0, vz: rnd(0.5, 2), t: rnd(0.5, 1), t0: 1, c: col }); }
  }
  // 平常：慢慢朝主角走過去 (蟲不走路，牠用鑽地移動)
  function walk(L, Ti, me, dt) {
    var D = Ti.def, M = D.move || {};
    Ti.moving = 0;
    if (!M.spd) return;
    var dx = me.x - Ti.bx, dy = me.y - Ti.by;
    if (Math.hypot(dx / (D.body[0] + 3), dy / (D.body[1] + 3)) < 1.3) return;      // 夠近了
    var spd = M.spd * Math.sqrt(Ti.rage || 1);
    if (M.lurch) spd *= Math.max(0, Math.sin(Ti.t * 2.2)) * 2.4;                     // 骨巨人：雙手一撐一拖
    if (spd < 0.02) return;
    var n = Math.hypot(dx, dy) || 1, nx = Ti.bx + dx / n * spd * dt, ny = Ti.by + dy / n * spd * dt;
    if (!canBody(Ti, nx, ny)) { if (canBody(Ti, nx, Ti.by)) ny = Ti.by; else if (canBody(Ti, Ti.bx, ny)) nx = Ti.bx; else return; }
    var ph0 = Ti.stepPh;
    moveBody(L, Ti, nx, ny, 0);
    Ti.moving = 1; Ti.stepPh += spd * dt * (M.stride || 1);
    if (Math.floor(ph0) !== Math.floor(Ti.stepPh)) {                                  // 一步踩下去：地面一震、揚起塵土
      if (M.heavy && S.Wild) S.Wild.shakeT = Math.max(S.Wild.shakeT || 0, 0.12);
      var side = Math.floor(Ti.stepPh) % 2 ? 1 : -1;
      dust(Ti, Ti.bx + side * D.body[0] * 0.6, Ti.by + D.body[1] * 0.8, 6, 1.6, Ti.dustC);
      if (M.heavy) S.sound('hit', me);
    }
  }
  // 移動中的狀態機
  var MV = {
    hold: function (L, Ti, me, dt, m) { m.t -= dt; if (m.t <= 0) endMv(L, Ti); },
    // 衝撞：先蓄力 (地上畫出整條路線)，再沿直線衝過去
    charge: function (L, Ti, me, dt, m) {
      m.t += dt;
      if (Ti.tele) Ti.tele.t = Math.min(1, (m.t + m.wind) / m.wind);
      if (m.t < 0) { Ti.windup = 1; if (Math.random() < 0.3) dust(Ti, Ti.bx + rnd(-Ti.def.body[0], Ti.def.body[0]), Ti.by + Ti.def.body[1] * 0.8, 1, 1, Ti.dustC); return; }
      Ti.windup = 0; Ti.tele = null;
      var step = m.spd * dt, nx = Ti.bx + m.dx * step, ny = Ti.by + m.dy * step;
      if (m.go >= m.len || !canBody(Ti, nx, ny)) {
        if (S.Wild) S.Wild.shakeT = 0.7; S.sound('boom', me);
        if (m.end) m.end(L, Ti, me);
        endMv(L, Ti); return;
      }
      m.go += step; moveBody(L, Ti, nx, ny, m.mul); Ti.spin = (Ti.spin || 0) + dt * 14;
      if (Math.random() < 0.7) dust(Ti, Ti.bx - m.dx * Ti.def.body[0] * 0.8 + rnd(-1, 1), Ti.by + Ti.def.body[1] * 0.7, 2, 2, Ti.dustC);
    },
    // 鑽地：整座沙丘沉下去，沙脊在地底追著主角跑，最後從腳下爆出來
    dive: function (L, Ti, me, dt, m) {
      if (m.st === 'sink') {
        Ti.sink = Math.min(1, Ti.sink + dt / 1.0);
        if (Math.random() < 0.8) dust(Ti, Ti.bx + rnd(-Ti.def.body[0], Ti.def.body[0]), Ti.by + rnd(0, Ti.def.body[1]), 2, 2, Ti.dustC);
        if (Ti.sink >= 1) { Ti.ghost = 1; bodyCells(L, Ti); m.st = 'go'; Ti.ridge = { x: Ti.bx, y: Ti.by }; m.go = 0; }
        return;
      }
      if (m.st === 'go') {
        m.go += dt;
        var tg = nearestValid(Ti, me.x, me.y - Ti.def.body[1] * 0.2), R = Ti.ridge, dx = tg.x - R.x, dy = tg.y - R.y, d = Math.hypot(dx, dy), sp = 8 * dt;
        if (d > sp && m.go < 3.5) { R.x += dx / d * sp; R.y += dy / d * sp; if (Math.random() < 0.9) dust(Ti, R.x + rnd(-1.5, 1.5), R.y + rnd(-0.5, 0.5), 2, 1.4, Ti.dustC); if (S.Wild) S.Wild.shakeT = Math.max(S.Wild.shakeT || 0, 0.05); return; }
        m.tx = tg.x; m.ty = tg.y; m.st = 'warn'; m.w = 1.15;
        var src = srcOf(Ti), D = Ti.def;
        for (var k = -2; k <= 2; k++) zone(src, tg.x + k * D.body[0] * 0.38, tg.y + (k % 2 ? 0.6 : 0), D.body[1] + 0.9 - Math.abs(k) * 0.5, 1.15, 1.7, 'phys', TC.phys, { any: 1 });
        G.msg(D.name + '要從地底衝出來了！', '#c0a080');
        return;
      }
      if (m.st === 'warn') {
        m.w -= dt; Ti.ridge.x += (m.tx - Ti.ridge.x) * 0.2; Ti.ridge.y += (m.ty - Ti.ridge.y) * 0.2;
        if (Math.random() < 0.9) dust(Ti, m.tx + rnd(-4, 4), m.ty + rnd(-1, 1.5), 2, 1.8, Ti.dustC);
        if (m.w > 0) return;
        Ti.ghost = 0; Ti.ridge = null; moveBody(L, Ti, m.tx, m.ty, 0); m.st = 'rise';
        if (S.Wild) S.Wild.shakeT = 0.8; S.sound('boom', me);
        dust(Ti, m.tx, m.ty + 1, 40, 4, Ti.dustC);
        S.fx({ kind: 'ring', x: m.tx, y: m.ty, r: Ti.def.body[0] + 1, color: TC.phys, dur: 0.6 });
        return;
      }
      Ti.sink = Math.max(0, Ti.sink - dt / 0.45);
      if (!Ti.sink) endMv(L, Ti);
    },
    // 飛行：起飛 (腳下的格子空出來)，越過主角頭頂一路往下噴火，落地時砸出震波
    fly: function (L, Ti, me, dt, m) {
      var D = Ti.def, src = srcOf(Ti);
      if (m.st === 'up') {
        Ti.alt = Math.min(1, Ti.alt + dt / 0.8); Ti.flap = 1;
        if (Math.random() < 0.8) dust(Ti, Ti.bx + rnd(-D.body[0], D.body[0]), Ti.by + D.body[1] * 0.8, 2, 3, Ti.dustC);
        if (Ti.alt >= 1) { m.st = 'go'; var a = Math.atan2(me.y - Ti.by, me.x - Ti.bx), tg = nearestValid(Ti, me.x + Math.cos(a) * 7, me.y + Math.sin(a) * 5); m.tx = tg.x; m.ty = tg.y; m.drop = 0; m.go = 0; }
        return;
      }
      if (m.st === 'go') {
        var dx = m.tx - Ti.bx, dy = m.ty - Ti.by, d = Math.hypot(dx, dy), sp = 9 * dt;
        m.go += dt; m.drop -= dt;
        if (m.drop <= 0) { m.drop = 0.09; zone(src, Ti.bx + rnd(-1, 1), Ti.by + D.body[1] * 0.6 + rnd(-0.5, 0.5), 1.35, 0.35, 0.28, 'fire', TC.fire, { dur: 3 }); }
        if (d > sp && m.go < 4) { moveBody(L, Ti, Ti.bx + dx / d * sp, Ti.by + dy / d * sp, 0); return; }
        m.st = 'down'; zone(src, m.tx, m.ty + 0.5, D.body[0] * 0.75, 0.75, 1.6, 'phys', TC.fire, { any: 1 });
        return;
      }
      Ti.alt = Math.max(0, Ti.alt - dt / 0.75);
      if (!Ti.alt) {
        Ti.ghost = 0; moveBody(L, Ti, Ti.bx, Ti.by, 0); Ti.flap = 0;
        if (S.Wild) S.Wild.shakeT = 0.8; S.sound('boom', me);
        dust(Ti, Ti.bx, Ti.by + D.body[1] * 0.8, 36, 4, Ti.dustC);
        S.fx({ kind: 'ring', x: Ti.bx, y: Ti.by, r: D.body[0] + 2, color: TC.fire, dur: 0.6 });
        endMv(L, Ti);
      }
    }
  };
  // 一圈一圈往外擴散的震波，每圈留一個缺口 (缺口的位置每圈都不一樣)
  function rings(Ti, src, elem, radii, d0) {
    var D = Ti.def, gap = rnd(0, 6.283);
    radii.forEach(function (R, k) {
      var rx = D.body[0] + R, ry = D.body[1] + R * 0.8, n = Math.round(6.283 * Math.sqrt((rx * rx + ry * ry) / 2) / 1.55);
      for (var i = 0; i < n; i++) {
        var a = i / n * 6.283, da = Math.abs(((a - gap) % 6.283 + 9.425) % 6.283 - 3.1416);
        if (da < 0.5) continue;
        zone(src, Ti.bx + Math.cos(a) * rx, Ti.by + Math.sin(a) * ry, 1.0, d0 + k * 0.6, 1.3, elem, TC[elem]);
      }
      G.later(d0 + k * 0.6, function () { if (S.Wild) S.Wild.shakeT = Math.max(S.Wild.shakeT || 0, 0.25); });
      gap += rnd(1.6, 3.2) * (Math.random() < 0.5 ? 1 : -1);
    });
  }
  function edgeR(D, a) { return 1 / Math.sqrt(Math.pow(Math.cos(a) / D.body[0], 2) + Math.pow(Math.sin(a) / D.body[1], 2)); }
  function startCharge(L, Ti, me, o) {
    var D = Ti.def, dx = me.x - Ti.bx, dy = me.y - Ti.by, n = Math.hypot(dx, dy) || 1;
    dx /= n; dy /= n;
    var len = 0;
    while (len < o.max && canBody(Ti, Ti.bx + dx * (len + 0.5), Ti.by + dy * (len + 0.5))) len += 0.5;
    if (len < 4) return false;
    if (o.tuck) tuck(L, Ti, 0);
    Ti.hitSet = [];
    Ti.mv = { kind: 'charge', t: -o.wind, wind: o.wind, dx: dx, dy: dy, len: len, go: 0, spd: o.spd, mul: o.mul, end: o.end };
    Ti.tele = { x0: Ti.bx, y0: Ti.by, x1: Ti.bx + dx * len, y1: Ti.by + dy * len, t: 0 };
    return true;
  }
  function startPull(L, Ti, elem, dur, str) {
    Ti.pull = { t: dur, str: str, elem: elem, tick: 0.3 };
    Ti.mv = { kind: 'hold', t: dur };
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
    // ---- 特殊攻擊 (會移動的大招) ----
    shellCharge: function (L, Ti, live, me) {
      var ok = startCharge(L, Ti, me, { max: 26, wind: 1.2, spd: 10, mul: 2.0, tuck: 1, end: function (L, Ti, me) {
        var s = srcOf(Ti); for (var i = 0; i < 5; i++) zone(s, me.x + (i ? rnd(-3, 3) : 0), me.y + (i ? rnd(-3, 3) : 0), 1.2, 0.8 + i * 0.1, 1.1, 'phys', TC.phys, { fall: 1 });
      } });
      if (!ok) return false;
      G.msg(Ti.def.name + '縮進甲殼，整座龜殼要衝撞過來了！', '#c0a080');
    },
    quakeRings: function (L, Ti, live, me) {
      Ti.mv = { kind: 'hold', t: 1.3 }; Ti.stomp = 1.0;
      rings(Ti, live[0], 'phys', [1.5, 4.5, 7.5, 10.5], 1.0);
      G.msg(Ti.def.name + '用力一踏，震波一圈圈擴散！(找缺口)', '#c0a080');
    },
    boneCage: function (L, Ti, live, me) {
      var n = 16, gap = rnd(0, 6.283), cx = me.x, cy = me.y;
      for (var i = 0; i < n; i++) {
        var a = i / n * 6.283, da = Math.abs(((a - gap) % 6.283 + 9.425) % 6.283 - 3.1416);
        if (da < 0.45) continue;
        zone(live[0], cx + Math.cos(a) * 3.3, cy + Math.sin(a) * 3.3, 0.9, 1.4, 1.2, 'magic', TC.magic);
      }
      zone(live[0], cx, cy, 2.5, 2.1, 1.8, 'magic', TC.magic);
      G.msg('地上冒出一圈骨牢，從缺口逃出去！', '#b0a0c8');
    },
    crawlLunge: function (L, Ti, live, me) {
      if (!startCharge(L, Ti, me, { max: 9, wind: 0.8, spd: 7, mul: 1.4 })) return false;
      var m = Ti.mv, t = m.wind + m.len / m.spd, s = live[0];
      [-1, 1].forEach(function (sd) { zone(s, Ti.tele.x1 + sd * 7.2 + m.dx * 2, Ti.tele.y1 + 3.6 + m.dy * 2, 2.5, t + 0.1, 1.8, 'phys', TC.phys, { any: 1 }); });
      G.msg(Ti.def.name + '撐起雙手，整個身體撲過來！', '#c0b8a0');
    },
    dive: function (L, Ti, live, me) {
      tuck(L, Ti, 0); Ti.mv = { kind: 'dive', st: 'sink' };
      G.msg(Ti.def.name + '整座沙丘沉了下去……地底有東西在移動！', '#c0a080');
    },
    quicksand: function (L, Ti, live, me) {
      startPull(L, Ti, 'phys', 4, 2.1);
      G.msg('流沙漩渦！' + Ti.def.name + '把四周的沙往身邊吸！', '#c0a080');
    },
    iceCrack: function (L, Ti, live, me) {
      var D = Ti.def, a0 = Math.atan2(me.y - Ti.by, me.x - Ti.bx);
      for (var k = 0; k < 7; k++) {
        var a = a0 + (k - 3) * 0.5, r0 = edgeR(D, a) + 0.8;
        for (var i = 0; i < 10; i++) zone(live[0], Ti.bx + Math.cos(a) * (r0 + i * 1.3), Ti.by + Math.sin(a) * (r0 + i * 1.3), 0.95, 0.8 + i * 0.08 + Math.abs(k - 3) * 0.12, 1.1, 'cold', TC.cold);
      }
      Ti.mv = { kind: 'hold', t: 1.0 }; Ti.stomp = 0.8;
      G.msg('冰面一道道裂開！', '#a0c0d8');
    },
    whirl: function (L, Ti, live, me) {
      startPull(L, Ti, 'cold', 3.6, 1.9);
      G.msg('冰下的巨蛸捲起漩渦！', '#a0c0d8');
    },
    flight: function (L, Ti, live, me) {
      Ti.ghost = 1; bodyCells(L, Ti); tuck(L, Ti, 1);
      Ti.mv = { kind: 'fly', st: 'up' };
      G.msg(Ti.def.name + '展翅起飛，一路噴火掠過！', '#e08050');
    },
    lavaRing: function (L, Ti, live, me) {
      Ti.mv = { kind: 'hold', t: 1.3 }; Ti.stomp = 1.0;
      rings(Ti, live[0], 'fire', [1.5, 4.5, 7.5, 10.5], 1.1);
      G.msg(Ti.def.name + '拍擊熔岩，火浪一圈圈湧出！(找缺口)', '#e08050');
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
          [0.62, 0.42].forEach(function (f, n) {                                               // 年輪
            g.strokeStyle = n ? '#465636' : '#41502f'; g.lineWidth = 1.6; g.beginPath();
            for (var q = 0; q < 6; q++) { var X1 = x + (p2[q * 2] - x) * f, Y1 = y - 2 + (p2[q * 2 + 1] - y + 2) * f; g[q ? 'lineTo' : 'moveTo'](X1, Y1); }
            g.closePath(); g.stroke();
          });
          Pl(g, [x - r * 0.2, y - r * 0.24, x + r * 0.2, y - r * 0.24, x + r * 0.12, y - r * 0.1, x - r * 0.12, y - r * 0.1], y < 80 ? '#64784c' : '#566842');   // 甲片中央的亮面
          Ln(g, [x + r * 0.3, y - r * 0.05, x + r * 0.55, y + r * 0.2], 1.2, '#2e3826');                                     // 刮痕
        });
        for (var sc = 0; sc < 28; sc++) { var ax2 = 30 + (sc * 53) % 280, ay2 = 50 + (sc * 37) % 90; if (Math.pow((ax2 - 170) / 136, 2) + Math.pow((ay2 - 98) / 80, 2) < 0.9) R(g, ax2, ay2, 2, 1, '#3a4630'); }   // 細小的斑點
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
        E(g, 170, 118, 166, 74, '#a9b9c4'); E(g, 170, 112, 158, 68, '#7f97a6'); E(g, 170, 108, 148, 62, '#8ba3b2');
        g.globalAlpha = 0.36;                                                                  // 冰下的巨大身影
        E(g, 170, 100, 92, 46, '#283848');
        for (var k = 0; k < 6; k++) { var a = 0.4 + k * 0.45; Ln(g, [170 + Math.cos(a) * 70, 104 + Math.sin(a) * 24, 170 + Math.cos(a) * 130, 110 + Math.sin(a) * 50, 170 + Math.cos(a + 0.3) * 150, 104 + Math.sin(a + 0.3) * 56], 12, '#2c3c4c'); }
        E(g, 140, 96, 9, 5, '#7a7a5a'); E(g, 200, 96, 9, 5, '#7a7a5a');
        g.globalAlpha = 1;
        [[170, 108, 60, 40, 150, 70], [170, 108, 250, 60, 300, 90], [170, 108, 90, 150, 60, 160], [170, 108, 240, 150, 270, 165], [170, 108, 170, 40, 190, 50]].forEach(function (c) { Ln(g, c, 2, '#5a7888'); });   // 裂痕
        [[30, 120, 18, 10], [312, 112, 16, 9], [100, 170, 20, 8], [250, 172, 18, 8], [60, 70, 14, 8], [290, 62, 12, 7]].forEach(function (s) { E(g, s[0], s[1], s[2], s[3], '#b9c6cf'); E(g, s[0], s[1] + 3, s[2], s[3] * 0.5, '#97abb8'); });   // 雪堆、碎冰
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
    dragonWing: function () {
      return mk('p_dw', 196, 156, function (g) {
        var S0 = [8, 134], W = [84, 26], T = [[190, 10], [182, 66], [156, 116], [108, 146], [46, 152]];
        Pl(g, [S0[0], S0[1], W[0], W[1], T[0][0], T[0][1], T[1][0], T[1][1], T[2][0], T[2][1], T[3][0], T[3][1], T[4][0], T[4][1]], '#2e1614');
        g.globalCompositeOperation = 'destination-out';                                       // 翼膜邊緣的弧形缺口
        for (var i = 0; i < 4; i++) { var a = T[i], b = T[i + 1]; E(g, (a[0] + b[0]) / 2 + (a[0] > b[0] ? 10 : 0) + 6, (a[1] + b[1]) / 2 + 8, Math.hypot(a[0] - b[0], a[1] - b[1]) * 0.36, 12, '#000', Math.atan2(b[1] - a[1], b[0] - a[0])); }
        g.globalCompositeOperation = 'source-over';
        for (i = 0; i < 4; i++) Pl(g, [W[0], W[1], T[i][0] - 6, T[i][1] + 6, T[i + 1][0] - 10, T[i + 1][1] - 4], i % 2 ? '#3a1c18' : '#44221c');   // 翼膜的明暗
        T.slice(0, 4).forEach(function (t) { Ln(g, [W[0], W[1], (W[0] + t[0]) / 2, (W[1] + t[1]) / 2 - 6, t[0], t[1]], 5, '#3e1c16'); Ln(g, [W[0], W[1] - 1, (W[0] + t[0]) / 2, (W[1] + t[1]) / 2 - 7, t[0], t[1] - 1], 2, '#6a3426'); });
        Ln(g, [S0[0], S0[1], 40, 70, W[0], W[1]], 10, '#3e1c16'); Ln(g, [S0[0], S0[1] - 2, 40, 68, W[0], W[1] - 2], 5, '#5e2e22');   // 翼臂
        Pl(g, [W[0] - 6, W[1], W[0] - 2, W[1] - 16, W[0] + 4, W[1] - 2], '#8a8070');          // 翼爪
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
  // 地面：衝撞路線、地底的沙脊、漩渦、鑽洞、冰洞、身體的影子 (在單位之前畫)
  T.drawFloor = function (g, L, sx, sy, Tz, px) {
    var Ti = L.titan; if (!Ti) return;
    var k = Tz / 16, D = Ti.def, sunk = Ti.k === 'worm' && (Ti.ghost || Ti.sink > 0.5);
    if (!sunk) { g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.ellipse(sx(Ti.bx), sy(Ti.by + D.body[1] * 0.7), (D.body[0] + 1) * Tz * (1 - (Ti.alt || 0) * 0.25), D.body[1] * 0.5 * Tz * (1 - (Ti.alt || 0) * 0.25), 0, 0, 6.283); g.fill(); }
    if (Ti.tele) {                                                  // 衝撞路線：整條路都會被輾過
      var tl = Ti.tele, a = Math.atan2(tl.y1 - tl.y0, tl.x1 - tl.x0), rp = edgeR(D, a + Math.PI / 2) + 0.6, rf = edgeR(D, a) + 0.6;
      var ca = Math.cos(a), sa = Math.sin(a), qx = -sa * rp, qy = ca * rp;
      var pts = [[tl.x0 + qx, tl.y0 + qy], [tl.x1 + qx + ca * rf * 0.5, tl.y1 + qy + sa * rf * 0.5], [tl.x1 - qx + ca * rf * 0.5, tl.y1 - qy + sa * rf * 0.5], [tl.x0 - qx, tl.y0 - qy]];
      g.fillStyle = 'rgba(130,60,42,' + (0.08 + 0.12 * tl.t) + ')';
      g.beginPath(); pts.forEach(function (p, i) { g[i ? 'lineTo' : 'moveTo'](sx(p[0]), sy(p[1])); }); g.closePath(); g.fill();
      g.beginPath(); g.ellipse(sx(tl.x1 + ca * rf * 0.5), sy(tl.y1 + sa * rf * 0.5), rf * Tz * Math.abs(ca) + rp * Tz * Math.abs(sa), rp * Tz * Math.abs(ca) + rf * Tz * Math.abs(sa), 0, 0, 6.283); g.fill();
      g.strokeStyle = 'rgba(150,70,48,0.7)'; g.lineWidth = Math.max(1, k * 2); g.setLineDash([Tz * 0.5, Tz * 0.3]);
      [[pts[0], pts[1]], [pts[3], pts[2]]].forEach(function (s) { g.beginPath(); g.moveTo(sx(s[0][0]), sy(s[0][1])); g.lineTo(sx(s[1][0]), sy(s[1][1])); g.stroke(); });
      g.setLineDash([]);
      for (var ar = 0; ar < 4; ar++) {                               // 路線上的箭頭，跟著蓄力往前推
        var f = ((ar / 4 + Ti.t * 0.8) % 1), ax = tl.x0 + (tl.x1 - tl.x0) * f, ay = tl.y0 + (tl.y1 - tl.y0) * f, s2 = Tz * 0.9;
        g.fillStyle = 'rgba(160,80,54,' + (0.25 + 0.3 * tl.t) + ')'; g.beginPath();
        g.moveTo(sx(ax) + ca * s2, sy(ay) + sa * s2); g.lineTo(sx(ax) - sa * s2 - ca * s2 * 0.4, sy(ay) + ca * s2 - sa * s2 * 0.4); g.lineTo(sx(ax) + sa * s2 - ca * s2 * 0.4, sy(ay) - ca * s2 - sa * s2 * 0.4); g.fill();
      }
    }
    if (Ti.pull) {                                                  // 漩渦：繞著身體轉的弧線
      g.lineWidth = Math.max(1, k * 2);
      for (var i = 0; i < 7; i++) {
        var a0 = -Ti.t * (1.6 + i * 0.12) + i * 1.3, rx = (D.body[0] + 1.4 + i * 1.1) * Tz, ry = (D.body[1] + 1.2 + i * 0.9) * Tz;
        g.strokeStyle = Ti.pull.elem === 'cold' ? 'rgba(110,150,180,0.4)' : 'rgba(130,100,60,0.45)';
        g.beginPath(); g.ellipse(sx(Ti.bx), sy(Ti.by), rx, ry, 0, a0, a0 + 1.4); g.stroke();
      }
    }
    if (Ti.ridge) {                                                 // 地底移動的沙脊
      var RX0 = sx(Ti.ridge.x), RY0 = sy(Ti.ridge.y), w = Math.sin(Ti.t * 9) * k;
      g.fillStyle = '#6e5430'; g.beginPath(); g.ellipse(RX0, RY0 + k * 3, Tz * 3.2, Tz * 1.2, 0, 0, 6.283); g.fill();
      g.fillStyle = '#a08050'; g.beginPath(); g.ellipse(RX0, RY0 - k + w, Tz * 2.8, Tz * 0.95, 0, 0, 6.283); g.fill();
      g.fillStyle = '#b89a62'; g.beginPath(); g.ellipse(RX0 - Tz * 0.4, RY0 - k * 4 + w, Tz * 1.8, Tz * 0.5, 0, 0, 6.283); g.fill();
      g.strokeStyle = '#5a4428'; g.lineWidth = Math.max(1, k * 1.5);
      for (var c = 0; c < 5; c++) { var cxk = RX0 + (c - 2) * Tz * 0.9; g.beginPath(); g.moveTo(cxk, RY0 - k * 2); g.lineTo(cxk + k * 3, RY0 + k * 4); g.stroke(); }
    }
    if (sunk) return;
    Ti.holes.forEach(function (h) {
      var X = sx(h.x), Y = sy(h.y);
      if (Ti.k === 'kraken') {
        g.fillStyle = '#a9b9c4'; g.beginPath(); g.ellipse(X, Y, Tz * 1.25, Tz * 0.7, 0, 0, 6.283); g.fill();
        g.fillStyle = '#1c2c3a'; g.beginPath(); g.ellipse(X, Y, Tz * 1.0, Tz * 0.52, 0, 0, 6.283); g.fill();
        g.fillStyle = '#2a4050'; g.fillRect(X - Tz * 0.5, Y - k * 2, Tz * 0.4, k * 2);
      } else {
        g.fillStyle = '#9a7c48'; g.beginPath(); g.ellipse(X, Y, Tz * 1.25, Tz * 0.68, 0, 0, 6.283); g.fill();
        g.fillStyle = '#2e2214'; g.beginPath(); g.ellipse(X, Y + k, Tz * 0.95, Tz * 0.48, 0, 0, 6.283); g.fill();
      }
    });
  };
  // 身體 (跟單位一起依 y 排序)
  T.drawBody = function (g, L, sx, sy, Tz, px) {
    var Ti = L.titan; if (!Ti) return;
    var art = Ti.art || (Ti.art = BODYART[Ti.k]()), k = Tz / 16, D = Ti.def, alive0 = !Ti.dead;
    var bob = alive0 ? Math.round(Math.sin(Ti.t * 1.4) * 1.2) * k : 0;
    if (Ti.moving) bob -= Math.abs(Math.sin(Ti.stepPh * Math.PI)) * k * 3;            // 走路：每一步身體起伏
    if (Ti.stomp > 0) bob -= Math.sin(Math.min(1, Ti.stomp) * Math.PI) * Tz * 0.9;   // 踏地：先抬起再砸下
    var altPx = (Ti.alt || 0) * Tz * 3.2; Ti.altPx = altPx;
    var charging = Ti.mv && Ti.mv.kind === 'charge' && Ti.mv.t > 0;
    var jx = Ti.windup ? Math.round(Math.sin(Ti.t * 40) * 1.5) * k : 0;              // 蓄力：全身發抖
    var cx0 = sx(Ti.bx) + jx, gy = sy(Ti.by), cy0 = gy - altPx + bob, W0 = art.img.width * k, H0 = art.img.height * k;
    if (Ti.k === 'worm' && Ti.ghost && !Ti.sink) { drawDust(g, Ti, sx, sy, Tz); return; }
    // 地上的大影子 (飛起來就變小變淡)
    var sh = 1 - (Ti.alt || 0) * 0.35;
    g.fillStyle = 'rgba(0,0,0,' + (0.32 - (Ti.alt || 0) * 0.12) + ')'; g.beginPath(); g.ellipse(sx(Ti.bx), gy - art.ay * k + H0 * 0.9, W0 * 0.42 * sh, H0 * 0.1 * sh, 0, 0, 6.283); g.fill();
    // 龍：飛起來時張開的雙翼 (在身體後面)
    if (Ti.k === 'dragon' && Ti.alt > 0) {
      var wing = PARTART.dragonWing(), fl = 0.5 + 0.5 * Math.sin(Ti.t * 8), sp = 0.4 + 0.6 * Ti.alt;
      [-1, 1].forEach(function (s) {
        g.save(); g.translate(cx0 + s * 46 * k, cy0 - 60 * k); g.scale(s * k * 1.15 * sp, k * (0.35 + 0.8 * fl) * sp);
        g.drawImage(wing, -6, -wing.height + 22); g.restore();
      });
    }
    // 龜：後腳 (在甲殼後面，走路時左右交替抬起)
    if (Ti.k === 'turtle' && !(Ti.mv && Ti.mv.kind === 'charge')) {
      [-1, 1].forEach(function (s) {
        var lift = Ti.moving ? Math.max(0, Math.sin(Ti.stepPh * Math.PI + (s > 0 ? Math.PI : 0))) * Tz * 0.5 : 0;
        blit(g, PARTART.turtleLeg(), cx0 + s * Tz * 5.2, gy + Tz * 4.1 - lift, k * 0.62, 32, 66, false);
      });
    }
    var clip = Ti.sink > 0;
    if (clip) { g.save(); g.beginPath(); g.rect(cx0 - W0, gy - art.ay * k - H0 * 2, W0 * 2, H0 * 2 + H0 * 0.78); g.clip(); cy0 += Ti.sink * H0 * 0.9; }
    if (Ti.dead) g.globalAlpha = 0.75;
    var br = alive0 ? Math.sin(Ti.t * 1.4) * 0.012 : 0;      // 呼吸：身體微微脹縮
    function body(ox, oy, rot) {
      if (rot) { g.save(); g.translate(cx0 + ox, cy0 + oy); g.rotate(rot); g.drawImage(art.img, -art.ax * k, -art.ay * k, W0, H0); g.restore(); }
      else g.drawImage(art.img, Math.round(cx0 + ox - art.ax * k * (1 + br)), Math.round(cy0 + oy - art.ay * k * (1 + br)), W0 * (1 + br), H0 * (1 + br * 1.5));
    }
    if (charging) {                                           // 衝撞：殘影 + 左右搖晃
      for (var i = 3; i >= 1; i--) { g.globalAlpha = 0.16 / i * 2; body(-Ti.mv.dx * Tz * 0.9 * i, -Ti.mv.dy * Tz * 0.6 * i, 0); }
      g.globalAlpha = 1; body(0, 0, Math.sin(Ti.spin || 0) * 0.06);
    } else body(0, 0, 0);
    g.globalAlpha = 1;
    if (clip) {
      g.restore();
      var sl = gy - art.ay * k + H0 * 0.78;                    // 沙面：沉下去的地方翻起沙浪
      for (var ri = 0; ri < 5; ri++) {                         // 翻滾的沙浪：一圈圈轉動的弧
        var rw = W0 * (0.46 - ri * 0.07), rh = Tz * (1.1 - ri * 0.16), a1 = Ti.t * (2 + ri * 0.6) * (ri % 2 ? -1 : 1);
        g.strokeStyle = ri % 2 ? '#7e6238' : '#a8885a'; g.lineWidth = Math.max(1, k * 3);
        g.beginPath(); g.ellipse(cx0, sl, rw, rh, 0, a1, a1 + 2.2); g.stroke(); g.beginPath(); g.ellipse(cx0, sl, rw, rh, 0, a1 + 3.1, a1 + 5.0); g.stroke();
      }
    }
    // 被帶上天的部位 (龍頭) 跟著身體畫
    Ti.hidden.forEach(function (e) { if (e.carry && !e.dead) { var X = sx(Ti.bx + e.part.at[0]), Y = sy(Ti.by + e.part.at[1]) - altPx + bob; T.drawPart(g, e, X, Y, Tz, px || k, sx, sy); } });
    // 身邊飄的東西：龍是火星、巨蛸是氣泡、骨巨人是骨灰、其他是塵土
    if (alive0) {
      var PC = { dragon: ['#c85a20', '#e08a3a'], kraken: ['#5a8aa8', '#8ab0c8'], bones: ['#8a8474', '#a8a290'], turtle: ['#6a7a50', '#8a9a68'], worm: ['#7a6448', '#9a8060'] }[Ti.k] || ['#7a6a50', '#9a8a70'];
      for (var q = 0; q < 14; q++) {
        var ph = (Ti.t * 0.25 + q * 0.071) % 1, px0 = cx0 + (((q * 37) % 100) / 100 - 0.5) * W0 * 0.8 + Math.sin(Ti.t + q) * k * 3, py0 = cy0 - art.ay * k + H0 * (0.9 - ph * 0.9);
        g.globalAlpha = Math.sin(ph * Math.PI) * 0.7; g.fillStyle = PC[q % 2]; g.fillRect(Math.round(px0), Math.round(py0), Math.max(1, k * (q % 3 ? 1 : 2)), Math.max(1, k * (q % 3 ? 1 : 2)));
      }
      g.globalAlpha = 1;
    }
    drawDust(g, Ti, sx, sy, Tz);
  };
  // 腳步、衝撞、鑽地揚起的塵土 (小方塊，會往上飄再落下)
  function drawDust(g, Ti, sx, sy, Tz) {
    var k = Tz / 16;
    Ti.dust.forEach(function (d) {
      var a = Math.min(1, d.t * 2) * 0.75, s = Math.max(1, Math.round(k * (d.t > 0.5 ? 3 : 2)));
      g.globalAlpha = a; g.fillStyle = d.c || '#7a6a50';
      g.fillRect(Math.round(sx(d.x)), Math.round(sy(d.y) - d.z * Tz * 0.6), s, s);
    });
    g.globalAlpha = 1;
  }
  T.sortY = function (L) { return L.titan.by + L.titan.def.body[1] * 0.4 + (L.titan.alt ? 3 : 0); };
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
    var HX, HY, img, AY = Ti.altPx || 0;
    switch (P.draw) {
      case 'turtleHead':
        HX = X + lx + Math.sin(t * 0.9) * Tz * 0.25; HY = Y - Tz * 0.6 + ly + Math.cos(t * 1.1) * k * 2;
        var nb = [sx(Ti.bx + P.neck[0]), sy(Ti.by + P.neck[1]) - AY];
        tube(g, bez(nb, [(nb[0] + HX) / 2, nb[1] + Tz * 0.4], [HX, HY - Tz * 0.3], 10), 0.75, 0.6, '#2e3424', '#4a5640', Tz);
        img = PARTART.turtleHead(open ? 1 : 0); blit(g, img, HX, HY, k * 0.7, 36, 30, fl); break;
      case 'turtleLeg':
        if (Ti.moving) lift -= Math.max(0, Math.sin(Ti.stepPh * Math.PI + (P.at[0] < 0 ? 0 : Math.PI))) * Tz * 0.6;
        img = PARTART.turtleLeg(); blit(g, img, X, Y + Tz * 0.3 + lift, k * 0.7, 32, 66, fl); break;
      case 'skull':
        img = PARTART.skull(open ? 1 : 0); blit(g, img, X + lx, Y - Tz * 0.2 + ly + Math.sin(t) * k * 2 + lift * 0.4, k * 0.75, 42, 60, fl); break;
      case 'boneHand':
        if (Ti.moving) lift -= Math.max(0, Math.sin(Ti.t * 2.2 + (P.shoulder[0] < 0 ? 0 : 1.2))) * Tz * 0.9;
        if (Ti.windup) lift -= Tz * 0.8;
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
        var a0 = [sx(Ti.bx + P.neck[0]), sy(Ti.by + P.neck[1]) - AY], mid = [(a0[0] + HX) / 2 + Math.sin(t + ix) * Tz * 0.8, Math.min(a0[1], HY) - Tz * 1.8];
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
    g.fillText(Ti.def.name + '　部位 ' + all.filter(function (e) { return !e.dead; }).length + '/' + all.length + (later ? '（還有本體）' : '') + (Ti.hidden.length ? ((Ti.k === 'worm' || Ti.k === 'kraken') ? '　鑽進地底：' : Ti.k === 'dragon' ? '　飛在空中：' : '　縮進甲殼：') + Ti.hidden.length : ''), W / 2, by + 12.5 * dpr);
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

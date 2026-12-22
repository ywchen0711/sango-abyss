/*
 * 職業天性：讓 12 個職業玩起來、看起來都不一樣
 *   - 能力：生命、防禦、移動速度的倍率，加上各自的特長 (heroStats 讀 S.CLASS_TRAITS)
 *   - 移動：刺客走路就是一直閃現、方士遠距離自動瞬移、劍仙御劍飛行、槍騎越跑越快、鐵衛重裝慢步
 *   - 普通攻擊：狂戰士橫掃、鐵衛盾擊、刺客影襲、武僧連拳、槍騎長槍穿刺、獸王爪擊召狼、法系職業各自的遠程彈
 *   - 動畫：每個職業的揮擊軌跡、投射物的飛行路線 (拋物線、蛇行、旋轉、追蹤飛劍、煙尾…) 都不同
 */
(function (S) {
  'use strict';
  var G = S.G;

  // life/def/speed：倍率   add：加到能力   cap：提高上限   ranged：普攻變遠程   reach：近戰距離
  // move：移動方式   basic：普攻方式   swing：揮擊動畫   proj：投射物飛行樣式
  S.CLASS_TRAITS = {
    berserker:    { name: '狂血', life: 1.2, def: 0.9, add: { leech: 3 }, rage: 60, basic: 'cleave', swing: 'cleave',
                    desc: '生命 +20%，越殘血越痛（最多 +60% 傷害），普攻橫掃身邊的敵人' },
    guardian:     { name: '重甲', life: 1.3, def: 2.5, speed: 0.7, add: { block: 20 }, cap: { block: 75 }, steady: 1, basic: 'bash', swing: 'bash',
                    desc: '防禦 ×2.5、格擋上限 75%，不會被緩速、暈眩減半；但走路只有七成速度，普攻盾擊會把怪撞退' },
    ranger:       { name: '游擊', speed: 1.2, add: { dodge: 10 }, proj: 'arc',
                    desc: '移動 +20%、閃避 +10%，箭矢劃出高高的拋物線' },
    elementalist: { name: '遁術', life: 0.8, add: { spellPct: 25, fcr: 20 }, ranged: 1, move: 'teleport', basic: 'orb', proj: 'orb',
                    desc: '法術傷害 +25%、施法 +20%，但生命 −20%；長距離移動會自動瞬移，普攻是輪流火、冰、電的搖曳元素球' },
    necro:        { name: '亡者', life: 0.9, speed: 0.9, add: { minionPct: 40 }, ranged: 1, move: 'drift', basic: 'bone', proj: 'bone',
                    desc: '召喚物 +40%，走路拖著殘影；普攻射出旋轉的骨片' },
    assassin:     { name: '影步', life: 0.75, add: { dodge: 20, crit: 10, ias: 15 }, cap: { dodge: 55 }, move: 'blink', basic: 'shadow', swing: 'x',
                    desc: '閃避 +20%（上限 55%）、致命 +10%、攻速 +15%，生命 −25%；走路就是一直閃現，普攻會瞬移到敵人身後' },
    beastmaster:  { name: '獸群', life: 1.1, add: { minionPct: 25, regen: 3 }, basic: 'claw', swing: 'claw', wolf: 0.15,
                    desc: '召喚物 +25%、自然回血，普攻爪擊有 15% 機率喚來靈狼助戰' },
    monk:         { name: '連拳', speed: 1.1, add: { ias: 25, dodge: 10 }, basic: 'flurry', swing: 'fist',
                    desc: '攻速 +25%、閃避 +10%，普攻一次打兩拳，每第 4 擊震出掌風' },
    lancer:       { name: '鐵騎', speed: 1.15, reach: 2.4, move: 'charge', basic: 'thrust', swing: 'thrust',
                    desc: '長槍攻擊距離 2.4 格、一路穿刺；跑越久越快（最多 +45%），衝鋒後第一擊傷害最多 ×2 並撞退' },
    engineer:     { name: '機巧', def: 1.4, speed: 0.85, add: { pierce: 15 }, trapMax: 1, proj: 'smoke',
                    desc: '防禦 ×1.4、穿透 +15%、機關塔多放 1 座；走路比較慢，弩箭拖著煙尾' },
    qinshi:       { name: '樂律', speed: 1.05, add: { auraPct: 30 }, ranged: 1, basic: 'note', proj: 'note',
                    desc: '光環效果 +30%；普攻是蛇行前進、會彈跳的音符' },
    jianxian:     { name: '御劍', life: 0.85, speed: 1.35, add: { crit: 5 }, ranged: 1, move: 'glide', basic: 'flysword', proj: 'sword',
                    desc: '御劍飛行，移動 +35%、生命 −15%；普攻放出會轉彎追蹤的飛劍' }
  };
  var CS = S.CS = {};
  function TR() { return G.hero && S.CLASS_TRAITS[G.hero.cls]; }
  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

  // ======================= 移動 =======================
  // 每幀由 updateHero 呼叫：回傳這一幀的移動速度；需要時直接閃現 / 瞬移
  CS.move = function (me, spd, dt) {
    var T = TR(), L = G.L; if (!T || !L) return spd;
    var moved = me._px != null && Math.abs(me.x - me._px) + Math.abs(me.y - me._py) > 0.001;
    me._px = me.x; me._py = me.y;
    me.hopCd = Math.max(0, (me.hopCd || 0) - dt); me.shadowCd = Math.max(0, (me.shadowCd || 0) - dt);
    if (T.move === 'charge') {                                     // 槍騎：越跑越快
      me.mom = moved ? Math.min(1, (me.mom || 0) + dt / 1.2) : Math.max(0, (me.mom || 0) - dt * 2.5);
      spd *= 0.9 + 0.55 * me.mom;
      if (me.mom > 0.6 && moved && Math.random() < dt * 8) S.fx({ kind: 'dust', x: me.x, y: me.y + 0.3, dur: 0.4, color: '#8a7a60' });
    }
    if (T.move === 'drift' && moved && (me.ghostT = (me.ghostT || 0) - dt) <= 0) { me.ghostT = 0.18; CS.ghost(me, '#7a9a80', 0.3); }
    if (T.move === 'glide' && moved && (me.ghostT = (me.ghostT || 0) - dt) <= 0) { me.ghostT = 0.12; S.fx({ kind: 'dust', x: me.x, y: me.y + 0.35, dur: 0.35, color: '#6a8ab0' }); }
    // 閃現 / 瞬移：跳到路徑上直線距離內最遠的點 (可以飛越牆壁和高低差，抄掉繞路)
    var hop = T.move === 'blink' ? 3.2 : T.move === 'teleport' ? 5.5 : 0, pt = S.Para ? S.Para.trait() : 0;
    if (hop && me.path && me.path.length && me.busy <= 0 && me.hopCd <= 0 && !me.has('stun')) {
      var last = me.path[me.path.length - 1];
      if (dist(me, last) > (T.move === 'blink' ? 1.6 : 4)) {
        var k = -1;
        for (var i = 0; i < me.path.length; i++) { var n = me.path[i]; if (dist(me, n) <= hop) k = i; }
        if (k >= 0 && dist(me, me.path[k]) > 0.9) {
          var to = me.path[k];
          CS.ghost(me, T.move === 'blink' ? '#6a4a7a' : '#5a7ab0', 0.55);
          if (T.move === 'teleport') S.fx({ kind: 'ring', x: me.x, y: me.y, r: 0.7, color: '#6a8ad0', dur: 0.3 });
          me.x = to.x; me.y = to.y; me.path.splice(0, k + 1); if (!me.path.length) me.path = null;
          me.hopCd = (T.move === 'blink' ? 0.4 : 1.4) * (1 - pt / 100);
          if (T.move === 'teleport') S.fx({ kind: 'ring', x: me.x, y: me.y, r: 0.7, color: '#6a8ad0', dur: 0.3 });
          S.sound('magic', me);
        }
      }
    }
    return spd;
  };
  // 普攻要多近：刺客影襲可以從 4.5 格外瞬移過去
  CS.reach = function (me, st, P) {
    var T = TR(); if (!T) return st.reach;
    if (T.basic === 'shadow' && !P.id && (me.shadowCd || 0) <= 0) return 4.5;
    return st.reach;
  };
  // 殘影 (畫最後一次的主角圖)
  CS.ghost = function (me, color, a) { S.fx({ kind: 'ghost', x: me.x, y: me.y, dur: 0.35, color: color, a: a || 0.45, facing: me.facing }); };

  // ======================= 普通攻擊 =======================
  function enemies() { return G.L.ents.filter(function (e) { return !e.dead && e.kind === 'mon' && e.side !== 0; }); }
  function pk(mul, elem) {
    var p = S.weaponPacket(null, 1);
    for (var k in p) p[k] *= mul;
    if (elem && p.phys) { p[elem] = (p[elem] || 0) + p.phys; delete p.phys; }
    return p;
  }
  CS.swing = function (style, me, tx, ty) {
    if (!style) return;
    S.fx({ kind: 'swing', style: style, x: me.x, y: me.y, x2: tx, y2: ty, dur: style === 'cleave' ? 0.34 : 0.28, facing: me.facing, seed: Math.random() });
  };
  var baseAttack = S.attack;
  S.attack = function (target, tx, ty) {
    var me = G.me, st = G.st, T = TR();
    if (!T || !T.basic || me.busy > 0 || me.dead) return baseAttack(target, tx, ty);
    var X = target ? target.x : tx, Y = target ? target.y : ty, pt = S.Para ? S.Para.trait() : 0;   // pt：巔峰的天性強化點數
    if (Math.abs(X - me.x) > 0.05) me.facing = X > me.x ? 1 : -1;
    me.busy = 1 / st.aps;
    var crit = st.crit, o = { crit: crit, melee: 1 };
    switch (T.basic) {
      case 'orb': case 'bone': case 'note': case 'flysword': {
        me.atkAnim = 0.25; me.atkKind = 'cast'; me.castColor = { orb: '#7a8ad8', bone: '#a8a088', note: '#c86888', flysword: '#7aa0c8' }[T.basic];
        var ro = { crit: crit, ranged: 1 };
        if (T.basic === 'orb') {                                   // 方士：元素球輪流是火、冰、電 (方便打出元素反應)
          var OE = ['fire', 'cold', 'light'], oe = OE[me.orbEl = ((me.orbEl || 0) + 1) % 3];
          S.shoot(me, X, Y, { speed: 9, color: S.ELEM_COLOR[oe], packetFn: function () { return pk(1, oe); }, o: ro });
        }
        if (T.basic === 'bone') S.shoot(me, X, Y, { count: 2, spread: 0.22, speed: 12, color: '#b0a890', packetFn: function () { return pk(0.6); }, o: ro });
        if (T.basic === 'note') S.shoot(me, X, Y, { speed: 8, chain: 1, color: '#c86888', packetFn: function () { return pk(1, 'magic'); }, o: ro });
        if (T.basic === 'flysword') {                             // 飛劍：從側面繞出去再轉向目標
          me.swSide = -(me.swSide || 1);
          var a = Math.atan2(Y - me.y, X - me.x) + me.swSide * 0.8;
          S.shoot(me, me.x + Math.cos(a) * 3, me.y + Math.sin(a) * 3, { speed: 12, homing: 1, life: 1.4, color: '#7aa0c8', packetFn: function () { return pk(1); }, o: ro });
          if (Math.random() * 100 < pt) { var a3 = a - me.swSide * 1.6; S.shoot(me, me.x + Math.cos(a3) * 3, me.y + Math.sin(a3) * 3, { speed: 12, homing: 1, life: 1.4, color: '#7aa0c8', packetFn: function () { return pk(1); }, o: ro }); }
        }
        S.sound('magic', me);
        return true;
      }
    }
    if (st.ranged && !target) return baseAttack(target, tx, ty);
    if (!target) return false;
    me.atkAnim = 0.25; me.atkKind = 'melee';
    var mul = 1;
    if (T.move === 'charge' && (me.mom || 0) > 0.5) {               // 槍騎：衝鋒第一擊
      mul = 1 + me.mom * (1 + pt / 100); o.knock = 1; S.text(me, '衝鋒', '#d0b070'); me.mom = 0;
    }
    if (T.rage && me.maxHp) mul *= 1 + (T.rage + pt) / 100 * Math.max(0, 1 - me.hp / me.maxHp);
    switch (T.basic) {
      case 'cleave':                                                // 狂戰士：主目標 + 周圍 60%
        S.hit(me, target, pk(mul), o);
        enemies().forEach(function (e) { if (e !== target && dist(e, target) <= 1.5 && dist(e, me) <= 2.4) S.hit(me, e, pk(mul * 0.6), { crit: crit, melee: 1 }); });
        break;
      case 'bash':                                                  // 鐵衛：盾擊撞退
        o.knock = 1; if (Math.random() < 0.25) o.stun = 0.4;
        S.hit(me, target, pk(mul), o);
        break;
      case 'shadow':                                                // 刺客：太遠就瞬移到身後
        if (dist(me, target) > 1.7 && (me.shadowCd || 0) <= 0) {
          CS.ghost(me, '#6a4a7a', 0.55);
          var ang = Math.atan2(target.y - me.y, target.x - me.x), bx = target.x + Math.cos(ang) * 0.8, by = target.y + Math.sin(ang) * 0.8;
          if (!G.L.solid(bx, by)) { me.x = bx; me.y = by; } else { me.x = target.x - Math.cos(ang) * 0.8; me.y = target.y - Math.sin(ang) * 0.8; }
          me.facing = target.x > me.x ? 1 : -1; me.path = null; me.shadowCd = 1.2;
          o.crit = crit + 25;
        }
        S.hit(me, target, pk(mul), o);
        break;
      case 'claw':                                                  // 獸王：爪擊，機率喚靈狼
        S.hit(me, target, pk(mul), o);
        if (Math.random() < T.wolf + pt * 0.003) {
          var wolves = G.L.ents.filter(function (e) { return e.kind === 'minion' && e.skill === 'cs.wolf' && !e.dead; });
          if (wolves.length < (pt >= 50 ? 3 : 2)) { var w = S.summon({ id: 'cs.wolf', minion: 'wolf', dur: 8, dmg: 0.7 }, 1, target.x, target.y); w.spirit = 1; }
        }
        break;
      case 'flurry':                                                // 武僧：兩拳，每 4 擊掌風
        S.hit(me, target, pk(mul * 0.6), o);
        G.later(0.09, function () { if (!target.dead) S.hit(me, target, pk(mul * 0.6), { crit: crit, melee: 1 }); CS.swing('fist', me, target.x, target.y); });
        me.combo = ((me.combo || 0) + 1) % (pt >= 25 ? 3 : 4);
        if (!me.combo) {
          S.fx({ kind: 'ring', x: target.x, y: target.y, r: 2, color: '#c8a060', dur: 0.35 });
          enemies().forEach(function (e) { if (dist(e, target) <= 2) S.hit(me, e, pk(mul), { crit: crit, knock: 1 }); });
        }
        break;
      case 'thrust':                                                // 槍騎：一路穿刺
        var a2 = Math.atan2(target.y - me.y, target.x - me.x), len = st.reach + 0.4;
        enemies().forEach(function (e) {
          var dx = e.x - me.x, dy = e.y - me.y, along = dx * Math.cos(a2) + dy * Math.sin(a2), side = Math.abs(-dx * Math.sin(a2) + dy * Math.cos(a2));
          if (e === target || (along > 0 && along <= len && side < 0.55 * (e.scale || 1))) S.hit(me, e, pk(e === target ? mul : mul * 0.8), e === target ? o : { crit: crit, melee: 1, knock: o.knock });
        });
        X = me.x + Math.cos(a2) * len; Y = me.y + Math.sin(a2) * len;
        break;
      default: S.hit(me, target, pk(mul), o);
    }
    CS.swing(T.swing, me, X, Y);
    S.sound(T.basic === 'bash' ? 'skillPhys' : 'hit', me);
    return true;
  };
  // 技能也套用職業的揮擊動畫
  var baseCast = S.cast;
  S.cast = function (id, tx, ty, target) {
    var ok = baseCast.apply(this, arguments), T = TR(), sk = S.SKILLS[id];
    if (ok && T && T.swing && sk && (sk.type === 'melee' || sk.type === 'dash')) {
      var t = target && !target.dead ? target : { x: tx, y: ty };
      CS.swing(T.swing, G.me, t.x, t.y);
    }
    if (ok && T && T.move === 'blink' && sk && sk.type === 'dash') CS.ghost(G.me, '#6a4a7a', 0.5);
    return ok;
  };

  // ======================= 畫面 =======================
  // 投射物：回傳 true 表示畫好了；X,Y = 目前位置的螢幕座標
  CS.drawProj = function (g, p, X, Y, T, px) {
    var st = p.style; if (!st) return false;
    var a = Math.atan2(p.vy, p.vx), c = Math.cos(a), s = Math.sin(a), age = p.age || 0;
    var col = p.color === '#f0f0f0' ? null : p.color;
    if (st === 'arc') {                                             // 遊俠：拋物線 (地上有影子)
      var k = Math.min(1, age / Math.max(0.3, Math.min(p.life0, 0.7))), h = Math.sin(k * Math.PI) * T * 0.55;
      g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(X - px, Y - px * 0.5, px * 2, px);
      var dy = -h, tilt = Math.cos(k * Math.PI) * 0.7;               // 上升時箭頭朝上，下降時朝下
      var ax = c, ay = s - tilt, al = Math.hypot(ax, ay); ax /= al; ay /= al;
      g.strokeStyle = col || '#b8a478'; g.lineWidth = px;
      g.beginPath(); g.moveTo(X - ax * T * 0.38, Y + dy - ay * T * 0.38); g.lineTo(X, Y + dy); g.stroke();
      g.fillStyle = '#6a5a40'; g.fillRect(X - ax * T * 0.38 - px, Y + dy - ay * T * 0.38 - px, px * 2, px * 2);
      return true;
    }
    if (st === 'orb') {                                             // 方士：搖曳前進的元素球 + 拖尾
      var w = Math.sin(age * 16) * T * 0.14, ox = -s * w, oy = c * w;
      for (var i = 3; i >= 1; i--) {
        var bx = X - c * i * T * 0.16 - s * Math.sin((age - i * 0.03) * 16) * T * 0.14, by = Y - s * i * T * 0.16 + c * Math.sin((age - i * 0.03) * 16) * T * 0.14;
        g.globalAlpha = 0.25 * (4 - i) / 3; g.fillStyle = col || '#7a8ad8'; g.fillRect(bx - px, by - px, px * 2, px * 2);
      }
      g.globalAlpha = 1;
      g.fillStyle = '#20243a'; g.fillRect(X + ox - px * 3, Y + oy - px * 3, px * 6, px * 6);
      g.fillStyle = col || '#7a8ad8'; g.fillRect(X + ox - px * 2, Y + oy - px * 2, px * 4, px * 4);
      return true;
    }
    if (st === 'bone') {                                            // 鬼師：旋轉的骨片
      var r = age * 20, L2 = T * 0.2, bc = Math.cos(r) * L2, bs = Math.sin(r) * L2;
      g.strokeStyle = '#3a3428'; g.lineWidth = px * 3; g.beginPath(); g.moveTo(X - bc, Y - bs); g.lineTo(X + bc, Y + bs); g.stroke();
      g.strokeStyle = '#b8b098'; g.lineWidth = px * 1.5; g.beginPath(); g.moveTo(X - bc, Y - bs); g.lineTo(X + bc, Y + bs); g.stroke();
      return true;
    }
    if (st === 'smoke') {                                           // 機關師：粗弩箭 + 煙尾
      for (var j = 1; j <= 3; j++) {
        g.globalAlpha = 0.28 * (1 - j / 4); g.fillStyle = '#6a6a6a';
        var r2 = px * (1.5 + j);
        g.fillRect(X - c * T * 0.2 * j - r2 / 2 + Math.sin(age * 9 + j) * px, Y - s * T * 0.2 * j - r2 / 2, r2, r2);
      }
      g.globalAlpha = 1;
      g.strokeStyle = '#3a3a3a'; g.lineWidth = px * 2.5; g.beginPath(); g.moveTo(X - c * T * 0.4, Y - s * T * 0.4); g.lineTo(X, Y); g.stroke();
      g.strokeStyle = col || '#a08050'; g.lineWidth = px * 1.2; g.beginPath(); g.moveTo(X - c * T * 0.38, Y - s * T * 0.38); g.lineTo(X, Y); g.stroke();
      return true;
    }
    if (st === 'note') {                                            // 琴師：蛇行的音符
      var w2 = Math.sin(age * 11) * T * 0.3, nx = X - s * w2, ny = Y + c * w2;
      g.fillStyle = '#2a1a22'; g.fillRect(nx - px * 2.5, ny - px * 1.5, px * 5, px * 4);
      g.fillStyle = col || '#c86888'; g.fillRect(nx - px * 1.5, ny - px * 0.5, px * 3, px * 2);
      g.fillRect(nx + px * 1, ny - px * 5, px, px * 5); g.fillRect(nx + px * 1, ny - px * 5, px * 2.5, px);
      return true;
    }
    if (st === 'sword') {                                           // 劍仙：飛劍 + 殘影
      for (var q = 2; q >= 0; q--) {
        var sx0 = X - c * q * T * 0.18, sy0 = Y - s * q * T * 0.18;
        g.globalAlpha = q ? 0.22 / q : 1;
        g.strokeStyle = q ? '#7aa0c8' : '#9ab0c8'; g.lineWidth = px * 1.5;
        g.beginPath(); g.moveTo(sx0 - c * T * 0.4, sy0 - s * T * 0.4); g.lineTo(sx0, sy0); g.stroke();
      }
      g.globalAlpha = 1;
      g.strokeStyle = '#5a4a30'; g.lineWidth = px * 1.5;                 // 護手
      g.beginPath(); g.moveTo(X - c * T * 0.3 - s * T * 0.08, Y - s * T * 0.3 + c * T * 0.08); g.lineTo(X - c * T * 0.3 + s * T * 0.08, Y - s * T * 0.3 - c * T * 0.08); g.stroke();
      return true;
    }
    return false;
  };

  // 特效：swing (揮擊軌跡)、ghost (殘影)、dust (塵土)
  CS.drawFx = function (g, f, X, Y, T, px, scr) {
    var k = f.t / f.dur;
    if (f.kind === 'dust') {
      g.globalAlpha = 0.35 * (1 - k); g.fillStyle = f.color || '#8a7a60';
      var r = px * (2 + k * 4); g.fillRect(X - r / 2, Y - r / 2 - k * px * 3, r, r); g.globalAlpha = 1; return true;
    }
    if (f.kind === 'ghost') {
      var H = CS.heroImg; if (!H) return true;
      g.globalAlpha = (f.a || 0.45) * (1 - k);
      if (f.facing !== H.facing) { g.save(); g.translate(X, 0); g.scale(-1, 1); g.drawImage(H.img, -H.w / 2, Y - H.w * H.foot, H.w, H.w); g.restore(); }
      else g.drawImage(H.img, X - H.w / 2, Y - H.w * H.foot, H.w, H.w);
      g.globalAlpha = 1; return true;
    }
    if (f.kind !== 'swing') return false;
    var P2 = scr(f.x2, f.y2), TX = P2[0], TY = P2[1] - T * 0.35, HX = X, HY = Y - T * 0.45;
    var ang = Math.atan2(TY - HY, TX - HX), A = 1 - k;
    g.lineCap = 'round';
    switch (f.style) {
      case 'cleave': {                                              // 大弧橫掃
        var R = T * 1.15, a0 = ang - 1.9, a1 = a0 + 3.8 * Math.min(1, k * 2.2);
        g.globalAlpha = 0.75 * A; g.strokeStyle = '#8a2a20'; g.lineWidth = px * 5;
        g.beginPath(); g.arc(HX, HY, R, a0, a1); g.stroke();
        g.strokeStyle = '#d07850'; g.lineWidth = px * 2;
        g.beginPath(); g.arc(HX, HY, R * 0.96, Math.max(a0, a1 - 1.2), a1); g.stroke();
        break;
      }
      case 'bash': {                                                // 盾擊：往前的衝擊楔形
        g.globalAlpha = 0.9 * A; g.strokeStyle = '#c8a860'; g.lineWidth = px * 3;
        for (var i = -1; i <= 1; i++) {
          var aa = ang + i * 0.35, r0 = T * (0.3 + k * 0.4), r1 = T * (0.75 + k * 0.5);
          g.beginPath(); g.moveTo(HX + Math.cos(aa) * r0, HY + Math.sin(aa) * r0); g.lineTo(HX + Math.cos(aa) * r1, HY + Math.sin(aa) * r1); g.stroke();
        }
        g.beginPath(); g.arc(HX + Math.cos(ang) * T * 0.9, HY + Math.sin(ang) * T * 0.9, T * (0.2 + k * 0.35), ang - 1.2, ang + 1.2); g.stroke();
        break;
      }
      case 'x': {                                                   // 刺客：交叉雙斬
        var L = T * 0.45 * Math.min(1, k * 3);
        g.globalAlpha = 0.85 * A; g.strokeStyle = '#8a2848'; g.lineWidth = px * 2;
        g.beginPath(); g.moveTo(TX - L, TY - L); g.lineTo(TX + L, TY + L); g.stroke();
        if (k > 0.25) { var L3 = T * 0.45 * Math.min(1, (k - 0.25) * 3); g.beginPath(); g.moveTo(TX + L3, TY - L3); g.lineTo(TX - L3, TY + L3); g.stroke(); }
        break;
      }
      case 'claw': {                                                // 獸王：三道爪痕
        g.globalAlpha = 0.85 * A; g.strokeStyle = '#a06a30'; g.lineWidth = px * 1.8;
        var L4 = T * 0.5 * Math.min(1, k * 3);
        for (var j = -1; j <= 1; j++) { g.beginPath(); g.moveTo(TX - T * 0.25 + j * px * 4, TY - T * 0.3); g.lineTo(TX - T * 0.25 + j * px * 4 + L4, TY - T * 0.3 + L4 * 1.2); g.stroke(); }
        break;
      }
      case 'fist': {                                                // 武僧：拳勁的衝擊點
        g.globalAlpha = 0.8 * A; g.strokeStyle = '#b8904a'; g.lineWidth = px * 2;
        var ox = (f.seed - 0.5) * T * 0.5, oy = (f.seed * 7 % 1 - 0.5) * T * 0.4;
        g.beginPath(); g.arc(TX + ox, TY + oy, T * (0.12 + k * 0.3), 0, 6.283); g.stroke();
        for (var m = 0; m < 4; m++) { var am = m * 1.57 + f.seed; g.beginPath(); g.moveTo(TX + ox + Math.cos(am) * T * 0.2, TY + oy + Math.sin(am) * T * 0.2); g.lineTo(TX + ox + Math.cos(am) * T * (0.3 + k * 0.3), TY + oy + Math.sin(am) * T * (0.3 + k * 0.3)); g.stroke(); }
        break;
      }
      case 'thrust': {                                              // 槍騎：長槍直刺 + 風線
        var reach = Math.min(1, k * 3), ex = HX + (TX - HX) * reach, ey = HY + (TY - HY) * reach;
        g.globalAlpha = 0.85 * A; g.strokeStyle = '#6a7a98'; g.lineWidth = px * 2.5;
        g.beginPath(); g.moveTo(HX, HY); g.lineTo(ex, ey); g.stroke();
        g.strokeStyle = '#a8b4c8'; g.lineWidth = px;
        for (var n = -1; n <= 1; n += 2) { g.beginPath(); g.moveTo(HX + Math.sin(ang) * n * px * 4, HY - Math.cos(ang) * n * px * 4); g.lineTo(ex - Math.cos(ang) * T * 0.4 + Math.sin(ang) * n * px * 4, ey - Math.sin(ang) * T * 0.4 - Math.cos(ang) * n * px * 4); g.stroke(); }
        break;
      }
    }
    g.lineCap = 'butt'; g.globalAlpha = 1;
    return true;
  };
  // 主角的姿態：劍仙浮空 (腳下一把劍)、鐵衛重步
  CS.glides = function () { var T = TR(); return !!(T && T.move === 'glide'); };
  CS.heroPose = function (walking, frame, t) {
    var T = TR(); if (!T) return null;
    if (T.move === 'glide') return { dy: -3 - Math.sin(t * 4) * 1, noBob: 1, sword: 1 };
    if (T.steady && walking && frame === 1) return { dy: 0.5 };
    return null;
  };
})(window.Sango);

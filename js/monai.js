/*
 * 怪物行為模式：每一種怪有自己的打法 (22 種模式，依怪的種類分配)
 *   大部分招式都有預警 (地上的圈慢慢填滿、頭上的驚嘆號、蓄力發抖)，看得到就躲得掉
 *   狼群包抄、弓手邊退邊射、弩手瞄準、衝鋒撞牆會暈、巨獸蓄力重擊、蠍子鑽地、螳螂飛撲、
 *   巫師在腳下放法陣、巫妖起屍、女妖尖嘯、怨靈穿牆、刺客隱身繞背、泥魅分裂、焰靈自爆…
 */
(function (S) {
  'use strict';
  var G = S.G;
  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function now() { return G.time || 0; }

  // 種類 → 模式 (彩色巨獸用去掉顏色的名字)
  var PAT = {
    wolf: 'pack', snowWolf: 'pack', uGhoul: 'pack', raptor: 'pack',
    boar: 'charge', warElephant: 'stomp', ironRider: 'charge', demonRider: 'charge', uBoneRider: 'charge', uDeathKnight: 'charge',
    beetle: 'charge', mammoth: 'stomp', ogre: 'charge', hornbug: 'charge', urchin: 'roll',
    bandit: 'duelist', brigand: 'brute', desertRaider: 'stalker', uRevenant: 'stalker',
    banditBow: 'kite', skelBow: 'kite', demonArcher: 'kite', xbowman: 'sniper', uBoneXbow: 'sniper',
    bear: 'brute', iceBear: 'brute', uAbom: 'brute', ape: 'brute', golem: 'brute', uBoneGolem: 'brute',
    snake: 'lunge', scorpion: 'burrow', centipede: 'burrow',
    caveShaman: 'shaman', iceWitch: 'artillery', demonMage: 'artillery', treant: 'rooted', crystal: 'artillery', mushroom: 'spores',
    uSkelMage: 'artillery', uLich: 'summoner', uBanshee: 'wail',
    ghost: 'phase', wraith: 'phase', uWisp: 'phase',
    fireTiger: 'leap', mantis: 'leap', spider: 'webber',
    zombie: 'shamble', tombGuard: 'shield', uSkelWar: 'shield',
    toad: 'spitter', hydra: 'hydra', bat: 'swarm', jelly: 'healer', slime: 'slime', flame: 'bomber'
  };
  var NAME = { pack: '狼群包抄', charge: '衝鋒', stomp: '衝鋒踐地', roll: '滾撞', duelist: '閃身', brute: '蓄力重擊', stalker: '隱身繞背', kite: '邊退邊射', sniper: '瞄準狙擊',
    lunge: '突咬', burrow: '鑽地', shaman: '祝福同伴', artillery: '法陣', rooted: '扎根', spores: '孢子', summoner: '起屍', wail: '尖嘯', phase: '穿牆',
    leap: '飛撲', webber: '吐絲飛撲', shamble: '纏抱', shield: '舉盾', spitter: '毒沼', hydra: '雙首連射', swarm: '俯衝', healer: '治療', slime: '分裂', bomber: '自爆' };
  var MA = S.MonAI = { PAT: PAT, NAME: NAME };
  MA.baseOf = function (type) { return String(type || '').replace(/(Red|Blue|Green|Purple)$/, ''); };
  MA.assign = function (e) {
    var p = PAT[MA.baseOf(e.type)]; if (!p) return;
    e.pat = p; e.patId = Math.random() * 6.283;
    e.patK = Math.max(0.15, Math.min(1, ((e.lvl || 1) - 1) / 5));   // 第一張地圖的怪動作收斂一點，新角色才打得到
    if (e.ai === 'charger' && p !== 'charge' && p !== 'stomp' && p !== 'roll') e.ai = 'melee';
    if (p === 'charge' || p === 'stomp' || p === 'roll') e.ai = 'melee';   // 衝鋒改由這裡處理 (有預警、會撞牆)
    if (p === 'phase') e.mAlpha = 0.7;
    if (p === 'rooted') e.speed = 0;
    if (p === 'shamble') e.speed *= 0.75;
    if (p === 'swarm' || p === 'bomber') e.speed *= 1.3;
    if (p === 'bomber') e.ai = 'melee';
  };

  function mpk(e, mul) {
    var p = {}, d = e.dmg * (mul || 1) * rnd(0.85, 1.15);
    if (e.elem && e.elem !== 'phys') { p[e.elem] = d * 0.6; p.phys = d * 0.5; } else p.phys = d;
    if (e.poison) p.poison = d * 0.6;
    return p;
  }
  var COL = function (e) { return S.ELEM_COLOR[e.elem || 'phys'] || '#c0a080'; };
  // 預警圈：delay 秒後打下來
  function tele(e, x, y, r, delay, mul, o, dur) {
    S.areaAt(x, y, { r: r, side: e.side, src: e, delay: delay, dur: dur || 0, color: COL(e), warn: 1, pkFn: function () { var p = mpk(e, mul); if (dur) for (var k in p) p[k] *= 0.35; return p; }, o: o || {} });
  }
  function wind(e, t, fn) { e.windT = t; e.windFn = fn; }
  function away(L, e, me, spd, dt) { S.moveToward(L, e, e.x + (e.x - me.x) * 2, e.y + (e.y - me.y) * 2, spd, dt); }
  function face(e, me) { e.facing = me.x > e.x ? 1 : -1; }
  function allies(L, e, r) { return L.ents.filter(function (o) { return o !== e && !o.dead && o.kind === 'mon' && dist(o, e) <= r; }); }

  // ======================= 每隻怪每一幀 =======================
  MA.ai = function (L, e, dt) {
    var me = G.me;
    e.flash = Math.max(0, e.flash - dt);
    if (e.has('stun')) { e.windT = 0; e.dash = null; return; }
    e.cd2 = Math.max(0, (e.cd2 || 0) - dt);
    // 蓄力中：不動，時間到放招
    if (e.windT > 0) { e.windT -= dt; if (e.windT <= 0) { e.windT = 0; var f = e.windFn; e.windFn = null; if (f && !e.dead) f(); } e.cd = Math.max(0, e.cd - dt); return; }
    if (e.dash) { dashStep(L, e, dt, me); return; }
    if (e.hop) { hopStep(L, e, dt); return; }
    if (e.retreat > 0) { e.retreat -= dt; away(L, e, me, e.speed * 1.1, dt); e.cd = Math.max(0, e.cd - dt); return; }
    if (!e.awake || me.dead || e.fearT > 0) { S.baseMonAI(L, e, dt); return; }
    var d = dist(e, me), see = d < 10 && L.los(e.x, e.y, me.x, me.y), P = PRE[e.pat];
    if (P && P(L, e, dt, me, d, see)) { e._did = e.pat; e.cd = Math.max(0, e.cd - dt); e.atkAnim = Math.max(0, (e.atkAnim || 0) - dt); return; }
    var cd0 = e.cd;
    S.baseMonAI(L, e, dt);
    if (e.cd > cd0 + 0.05 && POST[e.pat]) POST[e.pat](L, e, me, d);     // 剛出手
  };

  // 衝鋒：直線衝，不會轉彎；撞到人打一下，撞牆自己暈
  function dashStep(L, e, dt, me) {
    var D = e.dash; D.t -= dt;
    var x0 = e.x, y0 = e.y, sp = e.speed * D.k;
    S.tryMove(L, e, D.vx * sp * dt, D.vy * sp * dt); e.anim += dt * sp;
    if (Math.random() < dt * 14) S.fx({ kind: 'dust', x: e.x, y: e.y + 0.3, dur: 0.4, color: '#8a7a60' });
    if (!D.hit && dist(e, me) < 0.8 + (e.scale - 1) * 0.4) { D.hit = 1; S.hit(e, me, mpk(e, 1.4), { melee: 1, stun: D.stun || 0 }); S.sound('hit', e); }
    var stuck = Math.abs(e.x - x0) + Math.abs(e.y - y0) < sp * dt * 0.3;
    if (stuck && e.pat === 'roll' && (D.bounce = (D.bounce || 0) + 1) <= 3) { var a = Math.atan2(me.y - e.y, me.x - e.x) + rnd(-0.6, 0.6); D.vx = Math.cos(a); D.vy = Math.sin(a); D.hit = 0; D.t = Math.max(D.t, 0.5); return; }
    if (stuck) { e.dash = null; S.addBuff(e, { kind: 'stun', t: 1.0 }); S.text(e, '撞牆', '#e0c080'); S.fx({ kind: 'ring', x: e.x, y: e.y, r: 0.7, color: '#c0a070', dur: 0.3 }); return; }
    if (D.t <= 0) { e.dash = null; if (e.pat === 'stomp') tele(e, e.x, e.y, 2, 0.5, 1.2, { knock: 1 }); }
  }
  function startDash(e, me, k, t, stun) { var a = Math.atan2(me.y - e.y, me.x - e.x); e.dash = { vx: Math.cos(a), vy: Math.sin(a), t: t, k: k, stun: stun }; face(e, me); }
  // 飛撲：拋物線跳到目標點
  function hopStep(L, e, dt) {
    var H = e.hop; H.t += dt; var k = Math.min(1, H.t / H.dur);
    e.x = H.x0 + (H.x1 - H.x0) * k; e.y = H.y0 + (H.y1 - H.y0) * k; e.hopH = Math.sin(k * Math.PI) * H.h;
    if (k >= 1) { e.hop = null; e.hopH = 0; if (L.solid(e.x, e.y)) { e.x = H.x0; e.y = H.y0; } S.fx({ kind: 'dust', x: e.x, y: e.y + 0.3, dur: 0.4, color: '#8a7a60' }); }
  }
  function startHop(L, e, x, y, dur, h) {
    if (L.solid(x, y)) return false;
    e.hop = { x0: e.x, y0: e.y, x1: x, y1: y, t: 0, dur: dur, h: h }; return true;
  }

  // ======================= 出手前 (回傳 true = 這幀自己處理完) =======================
  var PRE = {
    pack: function (L, e, dt, me, d, see) {             // 包抄：先繞到側面再咬
      if (!see || d < 1.5 || d > 7 || e.patK < 0.5) return false;
      var a = Math.atan2(e.y - me.y, e.x - me.x), want = e.patId, da = Math.atan2(Math.sin(want - a), Math.cos(want - a));
      if (Math.abs(da) < 0.4) return false;
      var na = a + Math.max(-0.9, Math.min(0.9, da)), r = Math.max(1.3, d - 0.6);
      S.moveToward(L, e, me.x + Math.cos(na) * r, me.y + Math.sin(na) * r, e.speed * 1.2, dt);
      return true;
    },
    swarm: function (L, e, dt, me, d, see) {            // 亂飛
      if (d < 1.3) return false;
      var a = Math.atan2(me.y - e.y, me.x - e.x) + Math.sin(now() * 6 + e.patId) * 1.1;
      S.tryMove(L, e, Math.cos(a) * e.speed * dt, Math.sin(a) * e.speed * dt); e.anim += dt * e.speed;
      return true;
    },
    charge: function (L, e, dt, me, d, see) {
      if (!see || d < 2.5 || d > 7 || e.cd2 > 0) return false;
      e.cd2 = 4.5; face(e, me); S.text(e, '！', '#ffd060');
      wind(e, 0.6, function () { startDash(e, me, 3.4, 0.75, 0); });
      return true;
    },
    stomp: function (L, e, dt, me, d, see) {
      if (see && d < 1.8 && e.cd2 <= 0) { e.cd2 = 5; wind(e, 0.2, function () { tele(e, e.x, e.y, 2.2, 0.75, 1.6, { knock: 1, stun: 0.6 }); }); return true; }
      if (!see || d < 2.5 || d > 7 || e.cd2 > 0) return false;
      e.cd2 = 5; face(e, me); S.text(e, '！', '#ffd060');
      wind(e, 0.7, function () { startDash(e, me, 3, 0.8, 0.5); });
      return true;
    },
    roll: function (L, e, dt, me, d, see) {
      if (!see || d < 2 || d > 8 || e.cd2 > 0) return false;
      e.cd2 = 5; wind(e, 0.45, function () { startDash(e, me, 3.6, 1.6, 0); });
      return true;
    },
    brute: function (L, e, dt, me, d, see) {            // 蓄力重擊：地上出現圈
      var reach = 1.3 + (e.scale - 1) * 0.5;
      if (d > reach + 0.4 || e.cd > 0 || e.cd2 > 0 || Math.random() > 0.45) return false;
      e.cd2 = 3.5; e.cd = e.atkRate * 1.5; face(e, me);
      var tx = e.x + (me.x - e.x) * 0.7, ty = e.y + (me.y - e.y) * 0.7;
      tele(e, tx, ty, 1.3 + (e.scale - 1) * 0.3, 0.8, 1.9, { knock: 1, stun: 0.4 });
      wind(e, 0.8, function () { e.atkAnim = 0.3; e.atkKind = 'melee'; S.sound('boom', e); });
      return true;
    },
    lunge: function (L, e, dt, me, d, see) {
      if (!see || d < 1.5 || d > 3.2 || e.cd2 > 0) return false;
      e.cd2 = 2.5; wind(e, 0.3, function () { startDash(e, me, 4.5, 0.35, 0); });
      return true;
    },
    leap: function (L, e, dt, me, d, see) {
      if (!see || d < 2.5 || d > 6.5 || e.cd2 > 0) return false;
      e.cd2 = 4.5; face(e, me);
      var tx = me.x, ty = me.y;
      tele(e, tx, ty, 1.1, 0.85, 1.5, { stun: 0.3 });
      wind(e, 0.4, function () { startHop(L, e, tx, ty, 0.45, 1.6); });
      return true;
    },
    webber: function (L, e, dt, me, d, see) {
      if (see && d > 2 && d < 7 && e.cd2 <= 0) {
        e.cd2 = 5; face(e, me); e.atkAnim = 0.3; e.atkKind = 'ranged';
        S.shoot(e, me.x, me.y, { speed: 8, kind: 'bolt', color: '#d8d8c8', packetFn: function () { return mpk(e, 0.4); }, o: { slow: 60 } });
        G.later(1.2, function () { if (!e.dead && e.awake && dist(e, me) < 6.5 && !e.windT) PRE.leap(L, e, 0, me, dist(e, me), true); });
        e.cd2 = 5; return true;
      }
      return false;
    },
    kite: function (L, e, dt, me, d, see) {             // 邊退邊射、左右閃
      if (!see || d > 8.5) return false;
      if (now() > (e.sdT || 0)) { e.sdT = now() + rnd(1, 2); e.sd = Math.random() < 0.5 ? -1 : 1; }
      var a = Math.atan2(e.y - me.y, e.x - me.x), mv = (d < 4.5 ? 0.9 : d > 7 ? -0.6 : 0) * e.patK;
      var vx = Math.cos(a) * mv - Math.sin(a) * e.sd * 0.6 * e.patK, vy = Math.sin(a) * mv + Math.cos(a) * e.sd * 0.6 * e.patK;
      S.tryMove(L, e, vx * e.speed * dt, vy * e.speed * dt); e.anim += dt * e.speed; e._did = 'kite';
      return false;                                     // 射箭交給原本的
    },
    sniper: function (L, e, dt, me, d, see) {
      if (!see || d > 9.5) return false;
      if (d < 3.5) { away(L, e, me, e.speed, dt); return true; }
      if (e.cd > 0) return true;
      e.cd = e.atkRate * 1.7; face(e, me);
      e.aimT = 0.9;
      wind(e, 0.9, function () {
        e.atkAnim = 0.3; e.atkKind = 'ranged';
        S.shoot(e, me.x, me.y, { speed: 19, kind: 'arrow', color: '#e0d0a0', packetFn: function () { return mpk(e, 1.8); }, o: { ranged: 1 } });
        S.sound('arrow', e);
      });
      return true;
    },
    stalker: function (L, e, dt, me, d, see) {          // 隱身繞到背後
      if (e.sneak) {
        var bx = me.x - (me.facing || 1) * 0.9, by = me.y;
        S.moveToward(L, e, bx, by, e.speed * 1.4, dt);
        if (dist(e, { x: bx, y: by }) < 0.5 || now() > e.sneak) {
          e.sneak = 0; e.mAlpha = null; face(e, me); e.atkAnim = 0.3; e.atkKind = 'melee';
          if (dist(e, me) < 1.6) { S.hit(e, me, mpk(e, 1.8), { melee: 1 }); S.text(e, '偷襲', '#c070ff'); }
          e.cd = e.atkRate;
        }
        return true;
      }
      if (see && d > 2.5 && d < 8 && e.cd2 <= 0) { e.cd2 = 7; e.sneak = now() + 3; e.mAlpha = 0.12; S.fx({ kind: 'ring', x: e.x, y: e.y, r: 0.6, color: '#503060', dur: 0.3 }); return true; }
      return false;
    },
    burrow: function (L, e, dt, me, d, see) {
      if (d > 3 && d < 10 && e.cd2 <= 0) { e.cd2 = 7; dig(L, e); return true; }
      return false;
    },
    artillery: function (L, e, dt, me, d, see) {       // 在腳下放法陣
      if (!see || d > 9) return false;
      if (d < 3.2 && e.pat !== 'rooted') away(L, e, me, e.speed * 0.8, dt);
      if (e.cd > 0) return true;
      e.cd = e.atkRate * 1.35; face(e, me); e.atkAnim = 0.35; e.atkKind = 'cast'; e.castColor = COL(e);
      var b = MA.baseOf(e.type);
      if (b === 'crystal') { var a = Math.atan2(me.y - e.y, me.x - e.x); for (var i = 1; i <= 3; i++) tele(e, e.x + Math.cos(a) * i * 1.6, e.y + Math.sin(a) * i * 1.6, 0.9, 0.6 + i * 0.15, 1.1); }
      else if (b === 'demonMage') tele(e, me.x, me.y, 1, 0.7, 2.0);
      else if (b === 'iceWitch' || b === 'uSkelMage') tele(e, me.x, me.y, 1.4, 1.0, 1.4, { slow: 50 });
      else tele(e, me.x, me.y, 1.3, 1.0, 1.6);
      S.sound('magic', e);
      return true;
    },
    spores: function (L, e, dt, me, d, see) {
      if (!see || d > 8) return false;
      if (d < 3) away(L, e, me, e.speed * 0.8, dt);
      if (e.cd > 0) return true;
      e.cd = e.atkRate * 1.6; e.atkAnim = 0.35; e.atkKind = 'cast'; e.castColor = COL(e);
      tele(e, me.x, me.y, 1.5, 0.7, 1, {}, 3);
      return true;
    },
    spitter: function (L, e, dt, me, d, see) {
      if (!see || d > 8) return false;
      if (e.cd > 0) return d > 2;
      e.cd = e.atkRate * 1.5; e.atkAnim = 0.35; e.atkKind = 'ranged'; face(e, me);
      tele(e, me.x, me.y, 1.2, 0.8, 1, {}, 3);
      return true;
    },
    hydra: function (L, e, dt, me, d, see) {            // 兩個頭輪流噴
      if (!see || d > 8.5) return false;
      if (e.cd > 0) return true;
      e.cd = e.atkRate * 1.6; face(e, me);
      for (var i = 0; i < 4; i++) (function (i) { G.later(i * 0.16, function () { if (e.dead) return; e.atkAnim = 0.15; e.atkKind = 'ranged'; var s = i % 2 ? 0.06 : -0.06, a = Math.atan2(me.y - e.y, me.x - e.x) + s, rr = dist(e, me);
        S.shoot(e, e.x + Math.cos(a) * rr, e.y + Math.sin(a) * rr, { speed: 9, kind: 'bolt', color: COL(e), packetFn: function () { return mpk(e, 0.55); }, o: {} }); }); })(i);
      return true;
    },
    shaman: function (L, e, dt, me, d, see) {
      if (e.cd2 <= 0) {
        var al = allies(L, e, 6).filter(function (o) { return o.hp < o.maxHp; });
        if (al.length) { e.cd2 = 7; e.atkAnim = 0.4; e.atkKind = 'cast'; e.castColor = '#80e080'; S.fx({ kind: 'ring', x: e.x, y: e.y, r: 6, color: '#60c060', dur: 0.5 }); al.forEach(function (o) { o.hp = Math.min(o.maxHp, o.hp + o.maxHp * 0.2); S.text(o, '+', '#80e080'); }); S.text(e, '祝福', '#80e080'); return true; }
      }
      if (see && d < 3.5) { away(L, e, me, e.speed, dt); return false; }
      return false;
    },
    summoner: function (L, e, dt, me, d, see) {
      if (e.cd2 <= 0 && see && d < 9) {
        e.cd2 = 10;
        var mine = L.ents.filter(function (o) { return !o.dead && o.raisedBy === e; }).length;
        if (mine < 3) {
          e.atkAnim = 0.5; e.atkKind = 'cast'; e.castColor = '#a0c0a0'; S.text(e, '起屍', '#a0c0a0');
          for (var i = 0; i < 2; i++) { var a = rnd(0, 6.28), x = e.x + Math.cos(a) * 1.2, y = e.y + Math.sin(a) * 1.2; if (L.solid(x, y)) { x = e.x; y = e.y; }
            var s = S.spawnMonster(L, 'uSkelWar', x, y, { mlvl: e.lvl }); s.raisedBy = e; s.xp = 0; s.awake = true; s.maxHp = s.hp = Math.round(s.maxHp * 0.5); S.fx({ kind: 'ring', x: x, y: y, r: 0.7, color: '#a0c0a0', dur: 0.4 }); }
          return true;
        }
      }
      return PRE.artillery(L, e, dt, me, d, see);
    },
    wail: function (L, e, dt, me, d, see) {
      if (see && d < 5 && e.cd2 <= 0) {
        e.cd2 = 7; face(e, me); S.text(e, '尖嘯', '#d0d0ff');
        wind(e, 0.6, function () { S.fx({ kind: 'ring', x: e.x, y: e.y, r: 5, color: '#b0b0e0', dur: 0.5 }); if (dist(e, me) < 5) { S.addBuff(me, { kind: 'chill', v: 45, t: 3 }); S.hit(e, me, mpk(e, 0.6), {}); } });
        return true;
      }
      if (see && d < 3) away(L, e, me, e.speed, dt);
      return false;
    },
    phase: function (L, e, dt, me, d, see) {            // 穿牆飄過來；偶爾閃到旁邊
      if (e.cd2 <= 0 && d < 7 && Math.random() < dt * 0.6) {
        var a = rnd(0, 6.28), x = me.x + Math.cos(a) * 3, y = me.y + Math.sin(a) * 3;
        if (!L.solid(x, y)) { e.cd2 = 4; S.fx({ kind: 'ring', x: e.x, y: e.y, r: 0.6, color: '#8090c0', dur: 0.3 }); e.x = x; e.y = y; return true; }
      }
      if (!see || d > 7) {
        var dx = me.x - e.x, dy = me.y - e.y, l = Math.hypot(dx, dy) || 1, sp = e.speed * 0.9 * dt;
        e.x += dx / l * sp; e.y += dy / l * sp; e.anim += dt * e.speed;
        e.mAlpha = L.solid(e.x, e.y) ? 0.35 : 0.7;
        return true;
      }
      e.mAlpha = 0.7;
      return false;
    },
    shamble: function () { return false; },
    shield: function (L, e, dt, me, d, see) {
      if (d < 1.5 && e.cd2 <= 0 && Math.random() < dt * 2) { e.cd2 = 4; face(e, me); wind(e, 0.45, function () { e.atkAnim = 0.3; e.atkKind = 'melee'; if (dist(e, me) < 1.7) { S.hit(e, me, mpk(e, 1.1), { melee: 1, knock: 1, stun: 0.4 }); S.text(e, '盾擊', '#c0c0c0'); } }); return true; }
      return false;
    },
    healer: function (L, e, dt, me, d, see) {
      if (e.cd2 <= 0) {
        var al = allies(L, e, 4).filter(function (o) { return o.hp < o.maxHp * 0.9; });
        if (al.length) { e.cd2 = 5; S.fx({ kind: 'ring', x: e.x, y: e.y, r: 4, color: '#80e0c0', dur: 0.5 }); al.forEach(function (o) { o.hp = Math.min(o.maxHp, o.hp + o.maxHp * 0.15); }); e._did = 'healer'; S.text(e, '治療', '#80e0c0'); }
      }
      var al2 = allies(L, e, 8)[0];
      if (al2 && dist(al2, e) > 2) { S.moveToward(L, e, al2.x + Math.sin(now() + e.patId), al2.y + Math.cos(now() + e.patId), e.speed * 0.7, dt); return !(see && d < 8.5 && e.cd <= 0); }
      if (see && d < 3) away(L, e, me, e.speed, dt);
      return false;
    },
    slime: function (L, e, dt, me, d, see) {            // 一跳一跳
      var ph = (now() * 1.6 + e.patId) % 1;
      e.hopH = ph < 0.4 ? Math.sin(ph / 0.4 * Math.PI) * 0.25 : 0;
      if (d > 1.2 && ph >= 0.4) return true;          // 落地時不動
      return false;
    },
    bomber: function (L, e, dt, me, d, see) {
      if (d < 1.3 && !e.fuse) {
        e.fuse = 1; S.text(e, '！', '#ff6040');
        tele(e, e.x, e.y, 1.9, 0.85, 2.6, { knock: 1 });
        wind(e, 0.85, function () { S.hit(e, e, { phys: e.maxHp * 10 }, { proc: 1 }); });
        return true;
      }
      return false;
    }
  };
  PRE.rooted = PRE.artillery;
  PRE.duelist = function () { return false; };

  // ======================= 出手後 =======================
  var POST = {
    pack: function (L, e) { e.retreat = 0.5 * e.patK; },
    swarm: function (L, e) { e.retreat = 0.7 * e.patK; },
    shamble: function (L, e, me, d) { if (d < 1.6) { S.addBuff(me, { kind: 'chill', v: 35, t: 1.5 }); e._did = 'shamble'; } }
  };

  // 鑽地：從地圖上拿掉，地面上一個土堆追過去，到了再冒出來
  function dig(L, e) {
    var i = L.ents.indexOf(e); if (i < 0) return;
    L.ents.splice(i, 1); e.underT = 0;
    var f = { kind: 'mMound', x: e.x, y: e.y, dur: 1e9, e: e };
    S.fx(f); e.mound = f;
    (L._under = L._under || []).push(e);
    S.fx({ kind: 'dust', x: e.x, y: e.y + 0.2, dur: 0.5, color: '#7a6a50' });
  }
  function undergroundTick(L, dt) {
    if (!L._under || !L._under.length) return;
    var me = G.me;
    L._under = L._under.filter(function (e) {
      e.underT += dt;
      var dx = me.x - e.x, dy = me.y - e.y, l = Math.hypot(dx, dy) || 1, sp = 5 * dt;
      if (l > 0.6) { var nx = e.x + dx / l * sp, ny = e.y + dy / l * sp; if (!L.solid(nx, ny)) { e.x = nx; e.y = ny; } }
      if (e.mound) { e.mound.x = e.x; e.mound.y = e.y; }
      if (Math.random() < dt * 8) S.fx({ kind: 'dust', x: e.x, y: e.y + 0.2, dur: 0.4, color: '#7a6a50' });
      if (l < 0.9 || e.underT > 3) {
        if (e.mound) e.mound.t = e.mound.dur;
        L.ents.push(e); e.mound = null;
        S.fx({ kind: 'ring', x: e.x, y: e.y, r: 1.3, color: '#a08060', dur: 0.35 });
        if (dist(e, me) < 1.3) S.hit(e, me, mpk(e, 1.3), { melee: 1, knock: 1 });
        e.atkAnim = 0.3; e.atkKind = 'melee'; S.text(e, '破土', '#c0a070');
        return false;
      }
      return true;
    });
  }

  // 被打：舉盾的怪正面擋、山賊會閃身
  var baseHit = S.hit;
  S.hit = function (src, t, pk, o) {
    if (t && t.pat && !t.dead && src && src.side !== t.side && !(o && o.proc)) {
      if (t.pat === 'shield' && !t.windT && Math.sign(src.x - t.x || 1) === t.facing && Math.random() < 0.6) {
        var p2 = {}; for (var k in pk) p2[k] = pk[k] * 0.3; pk = p2;
        if (Math.random() < 0.3) S.text(t, '盾擋', '#b0b0b0');
      } else if (t.pat === 'duelist' && !t.windT && Math.random() < 0.22 * (t.patK || 1) && G.L) {
        var a = Math.atan2(t.y - src.y, t.x - src.x) + (Math.random() < 0.5 ? 1.57 : -1.57);
        S.tryMove(G.L, t, Math.cos(a) * 0.9, Math.sin(a) * 0.9); S.text(t, '閃身', '#d0d0a0');
        return 0;
      }
    }
    return baseHit.apply(this, arguments);
  };

  // 每幀：鑽地的怪、泥魅分裂、屍潮狂暴、自動練功時會躲預警圈
  var baseUpdate = G.update;
  G.update = function (dt) {
    baseUpdate.apply(this, arguments);
    var L = G.L; if (!L || L.town) return;
    undergroundTick(L, dt);
    for (var i = 0; i < L.ents.length; i++) {
      var e = L.ents[i];
      if (!e.dead || e.kind !== 'mon' || e._split) continue;
      e._split = 1;
      if (e.pat === 'slime' && !e.mini) {
        for (var j = 0; j < 2; j++) {
          var x = e.x + rnd(-0.5, 0.5), y = e.y + rnd(-0.5, 0.5); if (L.solid(x, y)) { x = e.x; y = e.y; }
          var s = S.spawnMonster(L, e.type, x, y, { mlvl: e.lvl }); s.mini = 1; s.scale = (e.scale || 1) * 0.65; s.maxHp = s.hp = Math.round(e.maxHp * 0.3); s.xp = e.xp * 0.2; s.awake = true;
        }
        S.text(e, '分裂', '#80e080');
      }
      if (e.pat === 'shamble') L.ents.forEach(function (o) { if (o.pat === 'shamble' && !o.dead && dist(o, e) < 5 && (o.frenzy || 0) < 3) { o.frenzy = (o.frenzy || 0) + 1; o.speed *= 1.15; S.text(o, '屍潮', '#a0c080'); } });
    }
    // 自動練功：站在敵人的預警圈裡就往外跨一步
    var me = G.me;
    if (S.Auto && S.Auto.on && me && !me.dead && me.busy <= 0) {
      L.areas.forEach(function (a) {
        if (a.side === 0 || !a.warn || a.t >= a.delay) return;
        var dx = me.x - a.x, dy = me.y - a.y, l = Math.hypot(dx, dy);
        if (l < a.r + 0.3) { if (l < 0.01) { dx = 1; l = 1; } S.tryMove(L, me, dx / l * G.st.speed * dt, dy / l * G.st.speed * dt); }
      });
    }
  };

  // ======================= 畫面 =======================
  MA.drawOver = function (g, e, X, Y, T, px, sc, size) {
    if (e.windT > 0) {                                   // 蓄力：頭上的驚嘆號
      var hy = Y - size * 1.05 - px * 6, bl = Math.sin(now() * 20) > 0;
      g.fillStyle = '#201008'; g.fillRect(X - px * 2, hy - px, px * 4, px * 9);
      g.fillStyle = bl ? '#ffd040' : '#ff8030'; g.fillRect(X - px, hy, px * 2, px * 5); g.fillRect(X - px, hy + px * 6, px * 2, px * 2);
    }
    if (e.aimT > 0 && e.windT > 0 && G.me) {             // 弩手：瞄準線
      var me = G.me, P = S.Render.toScreen ? S.Render.toScreen(me.x, me.y) : null;
      if (P) { g.globalAlpha = 0.35 + 0.3 * Math.sin(now() * 25); g.strokeStyle = '#ff5030'; g.lineWidth = px; g.beginPath(); g.moveTo(X, Y - size * 0.5); g.lineTo(P[0], P[1] - T * 0.4); g.stroke(); g.globalAlpha = 1; }
    }
  };
  if (S.CS) {
    var baseFx = S.CS.drawFx;
    S.CS.drawFx = function (g, f, X, Y, T, px) {
      if (f.kind === 'mMound') {                         // 鑽地的土堆
        var w = T * 0.35 * ((f.e && f.e.scale) || 1);
        g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.ellipse(X, Y + px * 2, w, w * 0.35, 0, 0, 6.283); g.fill();
        g.fillStyle = '#6a5838'; g.beginPath(); g.ellipse(X, Y, w * 0.8, w * 0.4, 0, Math.PI, 0); g.fill();
        g.fillStyle = '#8a7450'; g.fillRect(X - w * 0.4, Y - w * 0.3, px * 2, px * 2); g.fillRect(X + w * 0.2, Y - w * 0.2, px * 2, px);
        return true;
      }
      return baseFx.apply(this, arguments);
    };
  }
})(window.Sango);

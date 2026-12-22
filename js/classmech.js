/*
 * 職業絕學：每個職業一種自己的資源和打法 (參考各種動作 RPG 的職業設計，規則和數值是自己的)
 *   狂戰士 怒氣→血怒        鐵衛 鐵壁層數→反震、不動如山   遊俠 獵印→破綻、連珠、定步專注
 *   方士 元素反應→元素潮汐   鬼師 屍骸→起屍、屍爆          刺客 殺意→絕命、背刺
 *   獸王 野性→熊形/狼形      武僧 氣珠→化勁、百裂          槍騎 戰意→無雙、踐踏
 *   機關師 熱能→臨界、過熱   琴師 節拍→合拍、終曲          劍仙 劍陣→萬劍歸宗
 * 全部自動觸發，自動練功也會用到。HUD 上有一條該職業的量表。
 */
(function (S) {
  'use strict';
  var G = S.G;
  var SIG = S.CLASS_SIG = {
    berserker:    { name: '怒氣', col: '#c03828', desc: '出手、挨打都會累積怒氣，滿了進入「血怒」8 秒：攻速 +30%、傷害 +40%、吸血 +5%、體型變大、不怕暈眩和緩速，擊殺延長時間。' },
    guardian:     { name: '鐵壁', col: '#c8a040', pips: 5, desc: '格擋或挨打疊「鐵壁」，3 層以上時下一次近戰放出「反震」：震退並暈眩周圍的怪，層數越多越痛。站著不動 1 秒進入「不動如山」：防禦 +40%、格擋 +10%。' },
    ranger:       { name: '動能', col: '#6a9a40', desc: '每一箭在怪身上留下獵印，5 印觸發「破綻」：受到的傷害 +25%，並分裂兩支箭射向旁邊的怪。殺掉有印的怪累積動能，滿了「連珠」6 秒每箭多射一支。站定 0.8 秒「定步專注」致命 +15%。' },
    elementalist: { name: '共鳴', col: '#5a78d8', desc: '每施放 2 次法術會順手甩出一顆下一個元素的伴生球 (火→冰→電)；用不同元素接連打同一隻怪會起「元素反應」：火＋冰蒸散 (爆發傷害)、冰＋電碎裂 (暈眩)、火＋電爆燃 (範圍爆炸)、毒＋任何腐蝕 (抗性 −20)。反應累積共鳴，滿了「元素潮汐」8 秒：法術 +40%、施法 +30%、反應傷害加倍。' },
    necro:        { name: '屍骸', col: '#7a9a80', desc: '怪死後留下屍骸 15 秒。每 1.2 秒自動用掉附近一具：召喚物沒滿就「起屍」成骷髏兵 (30 秒)，滿了就「屍爆」炸傷周圍的怪。' },
    assassin:     { name: '殺意', col: '#9a4ac0', pips: 5, desc: '每次命中累積 1 點殺意 (致命 2 點)，滿 5 點下一擊是「絕命」：傷害 ×2.5、必定致命，血量 30% 以下的非首領直接處決。從背後出手「背刺」傷害 +30%。' },
    beastmaster:  { name: '野性', col: '#a07040', desc: '自己和野獸出手都會累積野性，滿了「化身」12 秒：血量一半以下變熊 (防禦 ×2、生命 +30%、回血)，否則變狼 (攻速 +40%、移動 +25%、吸血、致命)。' },
    monk:         { name: '氣', col: '#d0a050', pips: 3, desc: '命中 6 次凝成 1 顆氣珠 (挨到重擊會倒退 2 次) (最多 3)。被重擊時自動花 1 顆「化勁」：卸掉這一擊並反打回去。3 顆時下一次近戰打出「百裂拳」連打 8 下。' },
    lancer:       { name: '戰意', col: '#7a8aa8', desc: '長槍每穿刺一隻怪累積戰意，滿了放出「無雙」：連轉三圈橫掃周圍。全速衝鋒時撞到的怪會被「踐踏」撞開。' },
    engineer:     { name: '熱能', col: '#d07030', desc: '出手和施法會加熱，70 以上「臨界」傷害 +30%；到 100「過熱爆發」炸傷周圍，接著散熱 3 秒攻速變慢。不出手會慢慢冷卻。' },
    qinshi:       { name: '樂章', col: '#c86888', desc: '身上有固定節拍 (每 0.6 秒一下)，踩在拍子上出手是「合拍」：傷害 +40%、樂章累積更快。樂章滿了演奏「終曲」：回復 30% 生命 (召喚物也回)、音波震傷周圍、6 秒傷害 +25%。' },
    jianxian:     { name: '劍陣', col: '#7aa0c8', pips: 6, desc: '致命一擊或擊殺多一把繞身飛劍 (最多 6 把)，飛劍會自己去砍附近的怪。6 把齊了而且附近有 3 隻以上 (或有首領) 就「萬劍歸宗」：全部化成追蹤巨劍射出。' }
  };
  // 角色選擇和角色面板上的說明
  Object.keys(SIG).forEach(function (k) { var T = S.CLASS_TRAITS && S.CLASS_TRAITS[k]; if (T && T.desc.indexOf('絕學') < 0) T.desc += '<br>絕學「' + SIG[k].name + '」：' + SIG[k].desc; });

  var CM = S.CM = {};
  function now() { return G.time || 0; }
  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
  function cls() { return G.hero && G.hero.cls; }
  function C() { var me = G.me; if (!me) return null; if (!me._cm || me._cm.cls !== cls()) me._cm = { cls: cls(), v: 0, n: 0, t0: 0, last: -9 }; return me._cm; }
  function foes(x, y, r) { return G.L.ents.filter(function (e) { return !e.dead && e.kind === 'mon' && Math.hypot(e.x - x, e.y - y) <= r; }); }
  function wp(mul, elem) {
    var p = S.weaponPacket(null, 1), o = {};
    for (var k in p) o[k] = p[k] * mul;
    if (elem) { var s = 0; for (k in o) s += o[k]; o = {}; o[elem] = s; }
    return o;
  }
  function hitX(t, pk, o) { o = o || {}; o.cm = 1; return S.hit(G.me, t, pk, o); }
  function buff(id, name, stats, t) {
    var me = G.me; me.buffs = me.buffs.filter(function (b) { return b.id !== id; });
    if (stats) { S.addBuff(me, { id: id, name: name, stats: stats, t: t, max: t }); }
    G.refresh();
  }
  function unbuff(id) { var me = G.me, n = me.buffs.length; me.buffs = me.buffs.filter(function (b) { return b.id !== id; }); if (me.buffs.length !== n) G.refresh(); }
  function has(id) { return G.me.buffs.some(function (b) { return b.id === id; }); }
  function ring(x, y, r, col, dur) { S.fx({ kind: 'ring', x: x, y: y, r: r, color: col, dur: dur || 0.4 }); }
  function say(e, txt, col) { S.text(e, txt, col, true); }
  function add(c, v) { c.v = Math.max(0, Math.min(100, c.v + v)); c.last = now(); }
  function mainElem(pk) { var b = null, bv = 0; for (var k in pk) if (k !== 'phys' && k !== 'magic' && pk[k] > bv) { bv = pk[k]; b = k; } return b; }

  // ======================= 出手前：傷害倍率 =======================
  function preDeal(c, t, pk, o) {
    var k = cls(), m = 1;
    if (k === 'ranger' && t._exposed > now()) m *= 1.25;
    if (k === 'assassin') {
      var me = G.me, behind = (me.x - t.x) * (t.facing || 1) < -0.1;
      if (behind && (o.melee || o.ranged)) { m *= 1.3; if (Math.random() < 0.3) S.text(t, '背刺', '#b070d0'); }
      if (c.n >= 5 && (o.melee || o.ranged)) { c.n = 0; m *= 2.5; o.crit = 100; c.finisher = t; say(t, '絕命', '#c060ff'); ring(t.x, t.y, 1, '#9a4ac0', 0.3); }
    }
    if (k === 'qinshi' && c.beatHit > now()) m *= 1.4;
    if (k === 'engineer' && c.v >= 70) m *= 1.3;
    return m;
  }

  // ======================= 打中之後 =======================
  function onDeal(c, t, dmg, crit, heroSrc, pk, o) {
    var k = cls(), me = G.me;
    switch (k) {
      case 'berserker': if (!o.cm) add(c, heroSrc ? 5 : 1); if (has('cm') && t.dead) extend('cm', 0.5); break;
      case 'guardian':
        if (heroSrc && o.melee && c.n >= 3) {
          var n = c.n; c.n = 0;
          ring(me.x, me.y, 2.6, '#e0c060', 0.45); ring(me.x, me.y, 1.6, '#a08030', 0.3); say(me, '反震 ×' + n, '#e0c060');
          foes(me.x, me.y, 2.6).forEach(function (e) { hitX(e, wp(0.8 + 0.5 * n), { knock: 1, stun: 0.8 }); });
          S.sound('skillPhys', me);
        }
        break;
      case 'ranger':
        if (!heroSrc) break;
        t._mk = Math.min(5, (t._mk || 0) + 1); markFx(t);
        if (t._mk >= 5 && !(t._exposed > now())) {
          t._exposed = now() + 5; t._mk = 0; say(t, '破綻', '#a0d060');
          foes(t.x, t.y, 6).filter(function (e) { return e !== t; }).slice(0, 2).forEach(function (e) {
            S.shoot({ x: t.x, y: t.y, side: 0 }, e.x, e.y, { speed: 12, color: '#a0c060', packetFn: function () { return wp(0.6); }, o: { cm: 1 } });
          });
        }
        if (has('cm') && o.ranged && !o.cm && !t.dead) S.shoot(me, t.x + 0.3, t.y - 0.3, { speed: 13, color: '#c0e080', packetFn: function () { return wp(0.7); }, o: { ranged: 1, cm: 1 } });
        break;
      case 'elementalist': {
        var el = mainElem(pk);
        if (!el || !heroSrc) break;
        var prev = t._el && t._el.t > now() ? t._el.k : null;
        t._el = { k: el, t: now() + 4 };
        if (prev && prev !== el) react(c, t, prev, el, dmg);
        break;
      }
      case 'assassin':
        if (!heroSrc || (o.cm && c.finisher !== t)) break;
        if (c.finisher === t) { c.finisher = null; if (!t.dead && !t.boss && !t.titan && t.hp < t.maxHp * 0.3) { t.hp = 0; hitX(t, { phys: 1 }); say(t, '處決', '#ff4060'); } break; }
        c.n = Math.min(5, c.n + (crit ? 2 : 1));
        break;
      case 'beastmaster': if (!has('cm')) add(c, heroSrc ? 4 : 1.5); break;
      case 'monk':
        if (!heroSrc) break;
        if (c.n >= 3 && o.melee && !o.cm) {
          c.n = 0; c.cnt = 0; say(me, '百裂拳', '#e0b060');
          for (var i = 0; i < 8; i++) G.later(0.07 * i, function () { if (!t.dead) { hitX(t, wp(0.45), { melee: 1, crit: G.st.crit }); S.fx({ kind: 'swing', style: 'fist', x: me.x, y: me.y, x2: t.x, y2: t.y, dur: 0.2, facing: me.facing, seed: Math.random() }); } });
          G.later(0.6, function () { ring(t.x, t.y, 1.6, '#d0a050', 0.35); foes(t.x, t.y, 1.6).forEach(function (e) { hitX(e, wp(1), { knock: 1 }); }); });
          break;
        }
        if (o.cm) break;
        c.cnt = (c.cnt || 0) + 1;
        if (c.cnt >= 6 && c.n < 3) { c.cnt = 0; c.n++; ring(me.x, me.y, 0.7, '#e0c070', 0.3); S.text(me, '氣 ' + c.n, '#e0c070'); }
        break;
      case 'lancer': if (heroSrc && o.melee && !o.cm) add(c, 6); break;
      case 'engineer': if (heroSrc && !o.cm && !c.vent) heat(c, 2.5); break;
      case 'qinshi': if (heroSrc && !o.cm) add(c, c.beatHit > now() ? 5 : 1.5); break;
      case 'jianxian': if (heroSrc && crit && !o.cm) sword(c); break;
    }
  }
  function onKill(c, t, heroSrc) {
    var k = cls();
    if (k === 'ranger' && (t._mk || t._exposed > now())) add(c, 20);
    if (k === 'jianxian' && heroSrc !== null) sword(c);
    if (k === 'berserker') add(c, 4);
  }
  function onTaken(c, dmg, src) {
    var k = cls(), me = G.me;
    if (k === 'berserker') add(c, 8 + 40 * dmg / Math.max(1, me.maxHp));
    if (k === 'guardian') c.n = Math.min(5, c.n + 1);
    if (k === 'beastmaster' && !has('cm')) add(c, 3);
    if (k === 'monk' && dmg > me.maxHp * 0.08) c.cnt = Math.max(0, (c.cnt || 0) - 2);
  }
  function onBlock(c) { if (cls() === 'guardian') { c.n = Math.min(5, c.n + 1); S.text(G.me, '鐵壁 ' + c.n, '#e0c060'); } }
  // 被打之前：武僧化勁
  function preTaken(c, src, o, pk) {
    var raw = 0; for (var k in pk || {}) raw += pk[k];
    if (cls() === 'monk' && c.n > 0 && src && src.kind === 'mon' && (o.melee || o.ranged) && raw > G.me.maxHp * 0.06) {   // 只卸重擊
      c.n--; var me = G.me; say(me, '化勁', '#e0c070'); ring(me.x, me.y, 0.9, '#e0c070', 0.25);
      if (dist(src, me) < 2.5) hitX(src, wp(1.5), { knock: 1, melee: 1 });
      return 0;
    }
    return 1;
  }
  function extend(id, s) { G.me.buffs.forEach(function (b) { if (b.id === id) b.t = Math.min(b.max || b.t, b.t + s); }); }

  // 方士：元素反應
  var REACT = { 'cold+fire': ['蒸散', '#f0a060'], 'cold+light': ['碎裂', '#a0e0ff'], 'fire+light': ['爆燃', '#ffc040'] };
  function react(c, t, a, b, dmg) {
    var key = [a, b].sort().join('+'), R = REACT[key], tide = has('cm') ? 2 : 1;
    if (a === 'poison' || b === 'poison') R = ['腐蝕', '#90d050'];
    if (!R) return;
    say(t, R[0], R[1]); add(c, 18);
    if (R[0] === '蒸散') hitX(t, { magic: dmg * 0.8 * tide });
    else if (R[0] === '碎裂') hitX(t, { magic: dmg * 0.5 * tide }, { stun: 0.7 });
    else if (R[0] === '爆燃') { ring(t.x, t.y, 1.8, '#ffb040', 0.4); foes(t.x, t.y, 1.8).forEach(function (e) { hitX(e, { fire: dmg * 0.5 * tide }); }); }
    else S.addBuff(t, { id: 'cmCorr', deb: { res: -20 * tide }, t: 5 });
    t._el = null;
  }
  // 遊俠：怪頭上的獵印
  function markFx(t) {
    if (t._mkFx && G.L.fx.indexOf(t._mkFx) >= 0) return;
    t._mkFx = { kind: 'cmMark', e: t, x: t.x, y: t.y, dur: 1e9 }; S.fx(t._mkFx);
  }
  // 機關師：加熱
  function heat(c, v) {
    add(c, v);
    if (c.v >= 100 && !c.vent) {
      var me = G.me; c.vent = now() + 3; say(me, '過熱爆發', '#ff7030');
      ring(me.x, me.y, 3, '#ff6020', 0.5); ring(me.x, me.y, 2, '#ffb040', 0.35);
      foes(me.x, me.y, 3).forEach(function (e) { hitX(e, wp(3, 'fire'), { knock: 1 }); });
      buff('cm', '散熱', { ias: -30 }, 3); S.sound('explode', me);
    }
  }
  // 劍仙：多一把飛劍
  function sword(c) {
    if (c.n >= 6) return;
    c.n++; var f = { kind: 'cmSword', i: c.n - 1, x: G.me.x, y: G.me.y, dur: 1e9, born: now() }; S.fx(f); (c.sw = c.sw || []).push(f);
  }

  // ======================= 每一幀 =======================
  var still = 0, px = null, py = null;
  CM.tick = function (dt) {
    var me = G.me, L = G.L, c = C(); if (!c || !L || me.dead || L.town) { if (c && L && L.town) clearSwords(c); return; }
    var k = cls(), moved = px != null && Math.abs(me.x - px) + Math.abs(me.y - py) > 0.002;
    px = me.x; py = me.y; still = moved ? 0 : still + dt;
    var idle = now() - c.last;
    switch (k) {
      case 'berserker':
        if (has('cm')) { c.v = Math.max(0, c.v - dt * 12.5); me.buffs = me.buffs.filter(function (b) { return b.kind !== 'stun' && b.kind !== 'chill'; }); if (Math.random() < dt * 6) S.fx({ kind: 'dust', x: me.x + (Math.random() - 0.5) * 0.6, y: me.y, dur: 0.4, color: '#a02818' }); }
        else if (c.v >= 100) { buff('cm', '血怒', { ias: 30, dmgPct: 40, leech: 5 }, 8); say(me, '血怒', '#ff4030'); ring(me.x, me.y, 1.5, '#c03020', 0.4); S.sound('rally', me); }
        else if (idle > 3) c.v = Math.max(0, c.v - dt * 4);
        me.scale = has('cm') ? 1.22 : 1;
        break;
      case 'guardian':
        if (still > 1 && !has('cm2')) { buff('cm2', '不動如山', { defPct: 40, block: 10 }, 1e9); ring(me.x, me.y, 0.8, '#c8a040', 0.3); }
        else if (still === 0 && has('cm2')) unbuff('cm2');
        c.v = c.n * 20;
        break;
      case 'ranger':
        if (still > 0.8 && !has('cm2')) buff('cm2', '定步專注', { crit: 15 }, 1e9);
        else if (still === 0 && has('cm2')) unbuff('cm2');
        if (c.v >= 100 && !has('cm')) { c.v = 0; buff('cm', '連珠', { ias: 10 }, 6); say(me, '連珠', '#a0d060'); }
        break;
      case 'elementalist':
        if (c.v >= 100 && !has('cm')) { c.v = 0; buff('cm', '元素潮汐', { spellPct: 40, fcr: 30 }, 8); say(me, '元素潮汐', '#8aa0ff'); ring(me.x, me.y, 2, '#6a8ad0', 0.5); }
        break;
      case 'necro': {
        L.ents.forEach(function (e) { if (e.kind === 'mon' && e.dead && !e._cmC && !e.part) { e._cmC = 1; var f = { kind: 'cmCorpse', x: e.x, y: e.y, dur: 15, sc: e.scale || 1 }; S.fx(f); (c.corpses = c.corpses || []).push(f); } });
        c.corpses = (c.corpses || []).filter(function (f) { return f.t < f.dur && L.fx.indexOf(f) >= 0; });
        c.v = Math.min(100, c.corpses.length * 12.5);
        if ((c.cd = (c.cd || 0) - dt) <= 0) {
          c.cd = 1.2;
          var near = c.corpses.filter(function (f) { return Math.hypot(f.x - me.x, f.y - me.y) < 7; });
          if (near.length && (foes(me.x, me.y, 9).length || near.length > 3)) {
            var f = near[0]; f.t = f.dur;
            var mine = L.ents.filter(function (e) { return e.kind === 'minion' && !e.dead && e.skill === 'cm.corpse'; }).length;
            if (mine < 2 + Math.floor(G.hero.lvl / 25)) { var m = S.summon({ id: 'cm.corpse', minion: 'skeleton', dur: 30, dmg: 0.8 }, 1, f.x, f.y); m.life = 30; S.text(m, '起屍', '#a0c0a0'); }
            else { ring(f.x, f.y, 2.2, '#a0d080', 0.4); S.text({ x: f.x, y: f.y }, '屍爆', '#c0e080'); foes(f.x, f.y, 2.2).forEach(function (e) { hitX(e, wp(2.5, 'poison'), { instantPoison: 1 }); }); S.sound('explode', f); }
          }
        }
        break;
      }
      case 'assassin': c.v = c.n * 20; break;
      case 'beastmaster':
        if (has('cm')) { c.v = Math.max(0, c.v - dt * 100 / 12); if (c.form === 'wolf' && Math.random() < dt * 8 && S.CS) S.CS.ghost(me, '#8a6a40', 0.3); }
        else {
          if (c.form) { c.form = null; me.scale = 1; }
          if (c.v >= 100) {
            c.form = me.hp < me.maxHp * 0.5 ? 'bear' : 'wolf';
            if (c.form === 'bear') { buff('cm', '熊形', { defPct: 100, lifePct: 30, regen: 4 + G.hero.lvl * 0.4 }, 12); me.scale = 1.35; say(me, '化身・熊', '#c09050'); }
            else { buff('cm', '狼形', { ias: 40, frw: 25, leech: 6, crit: 10 }, 12); me.scale = 1.1; say(me, '化身・狼', '#c09050'); }
            ring(me.x, me.y, 1.6, '#a07040', 0.45); S.sound('rally', me);
          }
        }
        break;
      case 'monk': c.v = c.n * 33.4 + (c.cnt || 0) / 6 * 33.3 * (c.n < 3 ? 1 : 0); orbs(c); break;
      case 'lancer':
        if (c.v >= 100 && !c.spin) {
          c.v = 0; c.spin = 1; say(me, '無雙', '#a0b0d0');
          for (var s = 0; s < 3; s++) G.later(s * 0.3, function () { ring(me.x, me.y, 3, '#8a9ab8', 0.3); S.fx({ kind: 'swing', style: 'cleave', x: me.x, y: me.y, x2: me.x + 1, y2: me.y, dur: 0.3, facing: me.facing }); foes(me.x, me.y, 3).forEach(function (e) { hitX(e, wp(1.2), { knock: 1, melee: 1 }); }); S.sound('hit', me); });
          G.later(1, function () { c.spin = 0; });
        }
        if ((me.mom || 0) > 0.95 && moved) foes(me.x, me.y, 0.9).forEach(function (e) { if ((e._tr || 0) < now()) { e._tr = now() + 0.6; hitX(e, wp(0.6), { knock: 1 }); S.text(e, '踐踏', '#a0b0d0'); } });
        break;
      case 'engineer':
        if (c.vent) { c.v = Math.max(0, c.v - dt * 34); if (now() > c.vent) c.vent = 0; if (Math.random() < dt * 10) S.fx({ kind: 'dust', x: me.x, y: me.y - 0.4, dur: 0.6, color: '#8a8a8a' }); }
        else if (idle > 1.5) c.v = Math.max(0, c.v - dt * 6);
        break;
      case 'qinshi': {
        var ph = now() / 0.6, b = Math.floor(ph);
        if (b !== c.beat) { c.beat = b; S.fx({ kind: 'ring', x: me.x, y: me.y, r: 0.45, color: c.v >= 70 ? '#e08aa8' : '#8a5868', dur: 0.22 }); }
        if (c.v >= 100) {
          c.v = 0; say(me, '終曲', '#f0a0c0'); ring(me.x, me.y, 4, '#e08aa8', 0.6); ring(me.x, me.y, 2.5, '#c86888', 0.45);
          me.hp = Math.min(me.maxHp, me.hp + me.maxHp * 0.3);
          L.ents.forEach(function (e) { if (e.kind === 'minion' && !e.dead) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.3); });
          foes(me.x, me.y, 4).forEach(function (e) { hitX(e, wp(2.5, 'magic'), { knock: 1 }); });
          buff('cm', '終曲', { dmgPct: 25, ias: 15 }, 6); S.sound('rally', me);
        }
        break;
      }
      case 'jianxian': {
        c.sw = (c.sw || []).filter(function (f) { return L.fx.indexOf(f) >= 0; });
        if (c.sw.length !== c.n) { clearSwords(c); for (var j = 0; j < c.n; j++) { var sf = { kind: 'cmSword', i: j, x: me.x, y: me.y, dur: 1e9, born: now() }; S.fx(sf); c.sw.push(sf); } }
        c.v = c.n / 6 * 100;
        var tt = now();
        c.sw.forEach(function (f, i) {
          var a = tt * 2.2 + i * 6.283 / Math.max(1, c.n);
          f.x = me.x + Math.cos(a) * 0.9; f.y = me.y + Math.sin(a) * 0.55; f.a = a;
          if ((f.cd = (f.cd || i * 0.17) - dt) <= 0) {
            f.cd = 1.0;
            var tg = foes(f.x, f.y, 3)[0];
            if (tg) { S.fx({ kind: 'line', x: f.x, y: f.y - 0.5, x2: tg.x, y2: tg.y - 0.3, color: '#9ab8d8', dur: 0.12 }); hitX(tg, wp(0.35)); }
          }
        });
        if (c.n >= 6) {
          var fs = foes(me.x, me.y, 6);
          if (fs.length >= 3 || fs.some(function (e) { return e.boss || e.titan; })) {
            say(me, '萬劍歸宗', '#b0d0f0'); ring(me.x, me.y, 1.4, '#9ab8d8', 0.4);
            c.sw.forEach(function (f, i) { var tg2 = fs[i % fs.length]; S.shoot({ x: f.x, y: f.y, side: 0 }, tg2.x, tg2.y, { speed: 13, homing: 1, life: 1.6, color: '#b0d0f0', packetFn: function () { return wp(1.5); }, o: { cm: 1, crit: G.st.crit }, style: 'sword' }); });
            clearSwords(c); c.n = 0; S.sound('magic', me);
          }
        }
        break;
      }
    }
  };
  function clearSwords(c) { (c.sw || []).forEach(function (f) { f.t = f.dur; }); c.sw = []; }
  function orbs(c) {
    var L = G.L; c.orbFx = (c.orbFx || []).filter(function (f) { return L.fx.indexOf(f) >= 0; });
    if (c.orbFx.length !== c.n) { c.orbFx.forEach(function (f) { f.t = f.dur; }); c.orbFx = []; for (var i = 0; i < c.n; i++) { var f = { kind: 'cmOrb', i: i, x: 0, y: 0, dur: 1e9 }; S.fx(f); c.orbFx.push(f); } }
    var me = G.me, t = now();
    c.orbFx.forEach(function (f, i) { var a = t * 3 + i * 2.094; f.x = me.x + Math.cos(a) * 0.55; f.y = me.y + Math.sin(a) * 0.3; });
  }

  // ======================= 接上遊戲 =======================
  var baseHit = S.hit;
  S.hit = function (src, t, pk, o) {
    var me = G.me, c = G.hero && C();
    if (!c || !t || t.dead) return baseHit.apply(this, arguments);
    o = o || {};
    var heroSrc = src === me, mine = heroSrc || (src && src.kind === 'minion');
    if (t === me && !preTaken(c, src, o, pk)) return 0;
    if (heroSrc && t.kind === 'mon' && !o.cm) {
      var m = preDeal(c, t, pk, o);
      if (m !== 1) { var p2 = {}; for (var k in pk) p2[k] = pk[k] * m; pk = p2; }
    } else if (heroSrc && cls() === 'ranger' && t._exposed > now()) { var p3 = {}; for (var k3 in pk) p3[k3] = pk[k3] * 1.25; pk = p3; }
    var n0 = G.L.fx.length;
    var r = baseHit.call(this, src, t, pk, o);
    var tx = G.L.fx[n0] && G.L.fx[n0].kind === 'text' ? G.L.fx[n0].txt : '';
    if (t === me) { if (r > 0) onTaken(c, r, src); else if (tx === '格擋') onBlock(c); }
    else if (mine && t.kind === 'mon' && r > 0) { onDeal(c, t, r, /^致命/.test(tx), heroSrc, pk, o); if (t.dead) onKill(c, t, heroSrc); }
    return r;
  };
  var baseCast = S.cast;
  S.cast = function () {
    var c = G.hero && C();
    if (c && cls() === 'qinshi') onBeat(c);
    var ok = baseCast.apply(this, arguments);
    if (ok && c && cls() === 'engineer' && !c.vent) heat(c, 7);
    // 方士：每施放 2 次法術，順手甩出一顆「下一個元素」的伴生球，單一元素的配點也打得出反應
    var sk = S.SKILLS[arguments[0]], NX = { fire: 'cold', cold: 'light', light: 'fire', poison: 'fire', magic: 'fire' };
    if (ok && c && cls() === 'elementalist' && sk && sk.type !== 'buff' && sk.type !== 'aura' && (c.echo = (c.echo || 0) + 1) % 2 === 0) {
      var tg = arguments[3] && !arguments[3].dead ? arguments[3] : foes(G.me.x, G.me.y, 9)[0], el2 = NX[sk.elem] || 'cold';
      if (tg) G.later(0.12, function () { S.shoot(G.me, tg.x, tg.y, { speed: 10, homing: 1, color: S.ELEM_COLOR[el2], packetFn: function () { return wp(0.5, el2); }, o: { cm: 1 }, style: 'orb' }); });
    }
    return ok;
  };
  var baseAttack = S.attack;
  S.attack = function () {
    var c = G.hero && C(), q = c && cls() === 'qinshi';
    if (q) onBeat(c);
    var ok = baseAttack.apply(this, arguments);
    if (ok && c && cls() === 'engineer' && !c.vent) heat(c, 1.5);
    return ok;
  };
  function onBeat(c) {
    var ph = now() / 0.6, d = Math.abs(ph - Math.round(ph)) * 0.6;
    if (d < 0.13 && G.me.busy <= 0) { c.beatHit = now() + 0.45; if (Math.random() < 0.5) S.text(G.me, '合拍', '#f0a0c0'); }
  }
  var baseUpdate = G.update;
  G.update = function (dt) { followBlink(); baseUpdate.apply(this, arguments); followBlink(); try { CM.tick(dt); } catch (e) { console.error(e); } };
  // 閃現、瞬移、換位：主角在同一張地圖裡一下子跳很遠，召喚物也照原本的隊形一起過去
  var lastL = null, lx = 0, ly = 0;
  function followBlink() {
    var me = G.me, L = G.L; if (!me || !L) return;
    if (L === lastL && !me.dead) {
      var dx = me.x - lx, dy = me.y - ly;
      if (dx * dx + dy * dy > 1.5 * 1.5) CM.bringMinions(L, me, dx, dy);
    }
    lastL = L; lx = me.x; ly = me.y;
  }
  CM.bringMinions = function (L, me, dx, dy) {
    L.ents.forEach(function (m, i) {
      if (m.kind !== 'minion' || m.dead) return;
      var x = m.x + dx, y = m.y + dy;
      if (L.solid(x, y) || Math.hypot(x - me.x, y - me.y) > 4) {          // 原本的位置過去會卡牆：改站到主角身邊
        x = me.x; y = me.y;
        for (var k = 0; k < 8; k++) { var a = i * 2.4 + k * 0.8, r = 0.8 + (k % 3) * 0.4, nx = me.x + Math.cos(a) * r, ny = me.y + Math.sin(a) * r; if (!L.solid(nx, ny)) { x = nx; y = ny; break; } }
      }
      if (S.CS) S.fx({ kind: 'ring', x: m.x, y: m.y, r: 0.45, color: '#7a6a9a', dur: 0.25 });
      m.x = x; m.y = y; m.path = null;
      S.fx({ kind: 'ring', x: x, y: y, r: 0.45, color: '#7a6a9a', dur: 0.25 });
    });
  };

  // ======================= 畫面 =======================
  if (S.CS) {
    var baseFx = S.CS.drawFx;
    S.CS.drawFx = function (g, f, X, Y, T, px) {
      if (f.kind === 'cmMark') {
        var e = f.e; if (!e || e.dead || !(e._mk || e._exposed > now())) { f.t = f.dur; return true; }
        f.x = e.x; f.y = e.y;
        var yy = Y - T * (0.95 + 0.25 * (e.scale || 1)), n = e._mk || 0, ex = e._exposed > now();
        for (var i = 0; i < 5; i++) { g.fillStyle = i < n ? '#a0d060' : 'rgba(40,50,30,0.6)'; g.fillRect(X - px * 7 + i * px * 3, yy, px * 2, px * 2); }
        if (ex) { g.strokeStyle = '#c0e070'; g.lineWidth = px; g.beginPath(); g.arc(X, Y - T * 0.4, T * 0.45 + Math.sin(now() * 8) * px, 0, 6.283); g.stroke(); }
        return true;
      }
      if (f.kind === 'cmCorpse') {
        var k = f.t / f.dur, s = px * (f.sc || 1);
        g.globalAlpha = k > 0.8 ? (1 - k) * 5 : 1;
        g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(X - s * 6, Y - s, s * 12, s * 3);
        g.fillStyle = '#5a5444'; g.fillRect(X - s * 5, Y - s * 2, s * 10, s * 2);
        g.fillStyle = '#a8a088'; g.fillRect(X - s * 4, Y - s * 3, s * 3, s * 2); g.fillRect(X + s, Y - s * 3, s * 4, s); g.fillRect(X - s, Y - s * 4, s * 2, s * 2);
        g.fillStyle = '#3a3428'; g.fillRect(X - s * 0.5, Y - s * 3.5, s, s);
        g.globalAlpha = 1;
        return true;
      }
      if (f.kind === 'cmSword') {
        var a = f.a || 0, len = T * 0.42, bob = Math.sin(now() * 5 + f.i) * px, yy2 = Y - T * 0.55 + bob;
        g.strokeStyle = 'rgba(40,60,90,0.5)'; g.lineWidth = px * 3; g.beginPath(); g.moveTo(X, yy2 + len * 0.5); g.lineTo(X, yy2 - len * 0.5); g.stroke();
        g.strokeStyle = '#a8c0d8'; g.lineWidth = px * 1.4; g.beginPath(); g.moveTo(X, yy2 + len * 0.3); g.lineTo(X, yy2 - len * 0.5); g.stroke();
        g.fillStyle = '#6a5030'; g.fillRect(X - px * 2, yy2 + len * 0.28, px * 4, px); g.fillRect(X - px * 0.5, yy2 + len * 0.3, px, len * 0.2);
        void a; return true;
      }
      if (f.kind === 'cmOrb') {
        var y3 = Y - T * 0.6;
        g.fillStyle = 'rgba(80,50,10,0.5)'; g.fillRect(X - px * 2, y3 - px * 2, px * 4, px * 4);
        g.fillStyle = '#e0b860'; g.fillRect(X - px * 1.5, y3 - px * 1.5, px * 3, px * 3);
        g.fillStyle = '#f8e0a0'; g.fillRect(X - px * 1.5, y3 - px * 1.5, px, px);
        return true;
      }
      return baseFx.apply(this, arguments);
    };
  }
  // HUD 量表
  var bar = null;
  function hud() {
    var c = G.me && G.hero && C(), sg = c && SIG[cls()];
    if (!bar) {
      var host = document.getElementById('buffs'); if (!host) return;
      bar = document.createElement('div'); bar.id = 'cmbar';
      bar.style.cssText = 'position:absolute;left:50%;transform:translateX(-50%);bottom:114px;width:240px;height:14px;background:rgba(10,8,6,0.75);border:1px solid #3a3428;font:11px/14px sans-serif;color:#e8dcc0;text-align:center;pointer-events:none;z-index:5';
      bar.innerHTML = '<i style="position:absolute;left:0;top:0;bottom:0;width:0"></i><b style="position:relative;font-weight:normal"></b>';
      host.parentNode.appendChild(bar);
    }
    if (!sg || G.L && G.L.town) { bar.style.display = 'none'; return; }
    bar.style.display = '';
    var fill = bar.firstChild, lab = bar.lastChild, v = Math.round(c.v);
    fill.style.width = v + '%'; fill.style.background = sg.col; fill.style.opacity = v >= 100 || has('cm') ? 1 : 0.7;
    var txt = sg.name + ' ';
    if (sg.pips) txt += (cls() === 'monk' ? c.n + ' / 3' : c.n + ' / ' + sg.pips);
    else if (cls() === 'necro') txt += (c.corpses || []).length + ' 具';
    else txt += v;
    var bf = G.me.buffs.filter(function (b) { return b.id === 'cm' || b.id === 'cm2'; }).map(function (b) { return b.name; });
    if (bf.length) txt += '　' + bf.join('・');
    if (lab.textContent !== txt) lab.textContent = txt;
  }
  setInterval(function () { try { hud(); } catch (e) { /* 還沒進遊戲 */ } }, 120);
})(window.Sango);

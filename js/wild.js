/* 瘋狂特效：給傳奇裝備 (AI 或程式設計) 用的出乎意料的能力
 * 變小豬、時間停止、黑洞、環刃、劍雨、螺旋彈幕、地震、換位、點石成金、巨大化、魅惑、恐懼、縮小、躍擊、末日印記、時光倒流、混沌
 * 規則：玻璃大砲、賭徒之手、屠魔、足跡、彈射
 * 不太管平衡，好玩就好 */
(function (S) {
  'use strict';
  var G = S.G, Lg = S.Legend;
  if (!Lg) return;
  function E(e) { return S.ELEMS[e] || e; }
  function col(e) { return e === 'phys' || !e ? '#c8a070' : e === 'light' ? '#e8c840' : S.ELEM_COLOR[e]; }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function enemies(x, y, r) { return G.L.ents.filter(function (e) { return !e.dead && e.side !== 0 && e.kind === 'mon' && Math.hypot(e.x - x, e.y - y) <= r; }); }
  function packet(f, ilvl, mul) {
    var st = G.st, pk = {};
    pk[f.elem] = Lg.base(ilvl) * f.power / 100 * (mul || 1) * (1 + ((st.dmgPct || 0) + (st[f.elem + 'Pct'] || 0)) / 100) * (0.85 + Math.random() * 0.3);
    return pk;
  }
  function hitList(list, f, ilvl, mul) { list.forEach(function (e) { S.hit(G.me, e, packet(f, ilvl, mul), { proc: 1, color: col(f.elem) }); }); }
  function big(e) { return e.boss || e.sideBoss || e.titan || e.inferno === 2; }
  var W = S.Wild = { holes: [], orbits: [], dooms: [], trail: [], hist: [], giantT: 0, stopT: 0 };
  var PIG = { o: '#402020', d: '#d88a8a', e: '#202020', n: '#f0b0a0', t: '#d88a8a' };

  // ---- 特效 ----  name 顯示名稱；nodmg 不吃威力限制；mult 威力限制的倍數；fix 額外整理數值；text 說明；act 執行
  Lg.WILD = {
    polymorph: { name: '變小豬', nodmg: 1, fix: function (f) { f.dur = Math.min(f.dur, 8); },
      text: function (f) { return '把半徑 ' + f.radius + ' 內的敵人變成小豬 ' + f.dur + ' 秒（首領無效）'; },
      act: function (f, ilvl, c, center) {
        enemies(center.x, center.y, f.radius).forEach(function (e) {
          if (big(e) || e.poly) return;
          e.poly = { t: f.dur, sprite: e.sprite, pal: e.pal, scale: e.scale, name: e.name, dmg: e.dmg, speed: e.speed, ai: e.ai };
          e.sprite = 'boar'; e.pal = PIG; e.scale = 0.55; e.name = '小豬（原本是' + e.name + '）'; e.dmg *= 0.02; e.speed *= 0.7; e.ai = 'melee';
          S.fx({ kind: 'ring', x: e.x, y: e.y, r: 0.7, color: '#e890a0', dur: 0.4 });
        });
        S.text(G.me, '噗嚕！', '#f0a0b0', 1);
      } },
    timestop: { name: '時間停止', nodmg: 1, fix: function (f) { f.dur = Math.min(f.dur, 4); if (f.on !== 'tick' && f.on !== 'lowhp') f.cd = Math.max(f.cd, 6); },
      text: function (f) { return '時間停止 ' + f.dur + ' 秒（附近敵人全部定住，首領只停一下）'; },
      act: function (f) {
        enemies(G.me.x, G.me.y, 14).forEach(function (e) { S.addBuff(e, { kind: 'stun', t: f.dur * (big(e) ? 0.3 : 1) }); });
        G.L.projs.forEach(function (p) { if (p.side !== 0) p.life = 0; });
        W.stopT = f.dur; S.text(G.me, '時間停止', '#a0b0f0', 1);
      } },
    blackhole: { name: '黑洞', mult: function (f) { return f.dur * 2; }, fix: function (f) { f.dur = Math.min(f.dur, 6); },
      text: function (f) { return '開啟 ' + f.dur + ' 秒的黑洞，把半徑 ' + f.radius + ' 內的敵人吸進去（' + E(f.elem) + '，威力 ' + f.power + '%）'; },
      act: function (f, ilvl, c, center) { W.holes.push({ x: center.x, y: center.y, t: 0, f: f, ilvl: ilvl, tick: 0 }); } },
    orbit: { name: '環刃', mult: function (f) { return f.count * f.dur; }, fix: function (f) { f.count = Math.min(f.count, 6); f.dur = Math.min(f.dur, 10); },
      text: function (f) { return f.count + ' 把' + E(f.elem) + '刀刃繞著身體轉 ' + f.dur + ' 秒（威力 ' + f.power + '%）'; },
      act: function (f, ilvl) { W.orbits.push({ t: 0, f: f, ilvl: ilvl, hit: {} }); } },
    rain: { name: '劍雨', mult: function (f) { return f.count * f.dur * 2; }, fix: function (f) { f.dur = Math.min(f.dur, 6); },
      text: function (f) { return '天降' + E(f.elem) + '劍雨 ' + f.dur + ' 秒（每半秒 ' + f.count + ' 把，威力 ' + f.power + '%）'; },
      act: function (f, ilvl) {
        var L = G.L;
        for (var k = 0; k < f.dur * 2; k++) G.later(k * 0.5, function () {
          if (G.L !== L || G.me.dead) return;
          var near = enemies(G.me.x, G.me.y, 7);
          for (var i = 0; i < f.count; i++) {
            var t = near.length && Math.random() < 0.7 ? pick(near) : null, x = t ? t.x + rnd(-0.4, 0.4) : G.me.x + rnd(-5, 5), y = t ? t.y + rnd(-0.4, 0.4) : G.me.y + rnd(-5, 5);
            S.fx({ kind: 'line', x: x, y: y - 3, x2: x, y2: y, color: col(f.elem), dur: 0.15 });
            S.fx({ kind: 'ring', x: x, y: y, r: 0.6, color: col(f.elem), dur: 0.25 });
            hitList(enemies(x, y, 0.8), f, ilvl);
          }
        });
      } },
    spiral: { name: '螺旋彈幕', mult: function (f) { return f.count * 2; },
      text: function (f) { return '向四周轉圈射出 ' + f.count * 4 + ' 發' + E(f.elem) + '彈幕（威力 ' + f.power + '%）'; },
      act: function (f, ilvl) {
        var L = G.L, n = f.count * 4, a0 = Math.random() * 6.28;
        for (var i = 0; i < n; i++) (function (i) {
          G.later(i * 0.04, function () {
            if (G.L !== L || G.me.dead) return;
            var a = a0 + i * 0.55;
            S.shoot(G.me, G.me.x + Math.cos(a) * 3, G.me.y + Math.sin(a) * 3, { count: 1, speed: 9, kind: 'bolt', color: col(f.elem), life: 1.2,
              packetFn: function () { return packet(f, ilvl); }, o: { proc: 1, color: col(f.elem) } });
          });
        })(i);
      } },
    quake: { name: '地震', mult: function () { return 1.5; },
      text: function (f) { return '大地震動：半徑 ' + Math.round(f.radius * 1.5 * 10) / 10 + ' 內的敵人受到' + E(f.elem) + '傷害並暈眩（威力 ' + f.power + '%）'; },
      act: function (f, ilvl) {
        var me = G.me, r = f.radius * 1.5, list = enemies(me.x, me.y, r);
        hitList(list, f, ilvl);
        list.forEach(function (e) { S.addBuff(e, { kind: 'stun', t: big(e) ? 0.3 : 1 }); });
        for (var i = 1; i <= 3; i++) S.fx({ kind: 'ring', x: me.x, y: me.y, r: r * i / 3, color: '#8a6a40', dur: 0.3 + i * 0.12 });
        W.shakeT = 0.4; S.sound('boom', me);
      } },
    swap: { name: '換位', nodmg: 1,
      text: function () { return '跟最遠的敵人交換位置，並讓牠暈眩'; },
      act: function () {
        var me = G.me, far = null, fd = 0;
        enemies(me.x, me.y, 10).forEach(function (e) { var d = Math.hypot(e.x - me.x, e.y - me.y); if (d > fd && G.L.los(me.x, me.y, e.x, e.y)) { fd = d; far = e; } });
        if (!far) return;
        S.fx({ kind: 'line', x: me.x, y: me.y, x2: far.x, y2: far.y, color: '#a080d0', dur: 0.3 });
        var x = me.x, y = me.y; me.x = far.x; me.y = far.y; far.x = x; far.y = y; me.path = null;
        S.addBuff(far, { kind: 'stun', t: big(far) ? 0.4 : 1.5 });
      } },
    midas: { name: '點石成金', nodmg: 1, fix: function (f) { if (f.on !== 'kill') f.chance = Math.min(f.chance, 10); if (f.on === 'tick') f.cd = Math.max(f.cd, 8); },
      text: function () { return '把敵人（非首領）直接變成一堆金幣'; },
      act: function (f, ilvl, c) {
        var t = c.target && !c.target.dead ? c.target : S.nearestEnemy(G.me, 0, 6);
        if (!t || big(t) || t.kind !== 'mon') return;
        S.fx({ kind: 'ring', x: t.x, y: t.y, r: 1, color: '#d8a838', dur: 0.5, fill: 1 });
        S.text(t, '點石成金', '#e0b040', 1);
        S.dropGold(G.L, t.x, t.y, Math.round(ilvl * rnd(8, 20) * (t.unique || t.champion ? 4 : 1)));
        S.hit(G.me, t, { magic: 1e12 }, { proc: 1 });
      } },
    giant: { name: '巨大化', nodmg: 1, fix: function (f, e, ilvl) { f.dur = Math.min(f.dur, 10); f.val = Math.round(Lg.cap('dmgPct', ilvl) * 0.8); },
      text: function (f) { return '變成巨人 ' + f.dur + ' 秒（體型 ×1.8，傷害 +' + f.val + '%）'; },
      act: function (f, ilvl, c, center, key) {
        S.addBuff(G.me, { id: 'giant' + key, stats: { dmgPct: f.val, def: 0 }, t: f.dur }); G.refresh();
        W.giantT = Math.max(W.giantT, f.dur); S.text(G.me, '巨大化！', '#e0a050', 1);
      } },
    charm: { name: '魅惑', nodmg: 1, fix: function (f) { f.dur = Math.min(f.dur, 15); },
      text: function (f) { return '魅惑敵人（非首領），讓牠替你作戰 ' + f.dur + ' 秒'; },
      act: function (f, ilvl, c) {
        var t = c.target && !c.target.dead ? c.target : S.nearestEnemy(G.me, 0, 7);
        if (!t || big(t) || t.kind !== 'mon' || t.poly) return;
        var have = G.L.ents.filter(function (e) { return e.charmed && !e.dead; }).length; if (have >= 4) return;
        t.kind = 'minion'; t.side = 0; t.skill = 'legend'; t.charmed = 1; t.life = f.dur; t.name = '被魅惑的' + t.name; t.buffs = [];
        S.fx({ kind: 'ring', x: t.x, y: t.y, r: 0.8, color: '#e070b0', dur: 0.5 }); S.text(t, '♥', '#e070b0', 1);
      } },
    fear: { name: '恐懼', nodmg: 1, fix: function (f) { f.dur = Math.min(f.dur, 5); },
      text: function (f) { return '半徑 ' + f.radius + ' 內的敵人嚇得逃跑 ' + f.dur + ' 秒'; },
      act: function (f, ilvl, c, center) {
        enemies(center.x, center.y, f.radius).forEach(function (e) { e.fearT = f.dur * (big(e) ? 0.3 : 1); });
        S.fx({ kind: 'ring', x: center.x, y: center.y, r: f.radius, color: '#6a4a8a', dur: 0.4 });
      } },
    shrink: { name: '縮小術', nodmg: 1, fix: function (f) { f.dur = Math.min(f.dur, 10); },
      text: function (f) { return '把半徑 ' + f.radius + ' 內的敵人縮小 ' + f.dur + ' 秒（傷害減半，受到的傷害 +50%）'; },
      act: function (f, ilvl, c, center) {
        enemies(center.x, center.y, f.radius).forEach(function (e) {
          if (e.shrinkT > 0) { e.shrinkT = f.dur; return; }
          e.shrinkT = f.dur * (big(e) ? 0.5 : 1); e.shrunk = { scale: e.scale, dmg: e.dmg }; e.scale *= 0.55; e.dmg *= 0.5;
        });
        S.fx({ kind: 'ring', x: center.x, y: center.y, r: f.radius, color: '#80a0c0', dur: 0.4 });
      } },
    leap: { name: '躍擊', mult: function () { return 1.3; },
      text: function (f) { return '跳到敵人身上砸地（半徑 ' + f.radius + '，' + E(f.elem) + '威力 ' + f.power + '%）'; },
      act: function (f, ilvl, c) {
        var me = G.me, t = c.target && !c.target.dead ? c.target : S.nearestEnemy(me, 0, 8); if (!t) return;
        var a = Math.atan2(me.y - t.y, me.x - t.x), nx = t.x + Math.cos(a) * 0.8, ny = t.y + Math.sin(a) * 0.8;
        if (!G.L.solid(nx, ny) && G.L.los(me.x, me.y, nx, ny)) { S.fx({ kind: 'line', x: me.x, y: me.y, x2: nx, y2: ny, color: col(f.elem), dur: 0.25 }); me.x = nx; me.y = ny; me.path = null; }
        S.fx({ kind: 'ring', x: t.x, y: t.y, r: f.radius, color: col(f.elem), dur: 0.35, fill: 1 });
        hitList(enemies(t.x, t.y, f.radius), f, ilvl * 1, 1.3); W.shakeT = 0.25; S.sound('boom', me);
      } },
    doom: { name: '末日印記', mult: function () { return 3; }, fix: function (f) { f.cd = Math.max(f.cd, 1); },
      text: function (f) { return '在敵人身上烙下印記，3 秒後爆炸（半徑 ' + f.radius + '，' + E(f.elem) + '威力 ' + f.power * 3 + '%）'; },
      act: function (f, ilvl, c) {
        var t = c.target && !c.target.dead ? c.target : S.nearestEnemy(G.me, 0, 8); if (!t || t.doomed) return;
        t.doomed = 1; W.dooms.push({ e: t, t: 3, f: f, ilvl: ilvl, x: t.x, y: t.y, L: G.L });
      } },
    rewind: { name: '時光倒流', nodmg: 1, fix: function (f) { f.cd = Math.max(f.cd, 15); },
      text: function () { return '時光倒流：回到 3 秒前的位置與生命'; },
      act: function () {
        var me = G.me, h = W.hist[0]; if (!h || h.L !== G.L) return;
        S.fx({ kind: 'line', x: me.x, y: me.y, x2: h.x, y2: h.y, color: '#80a0d0', dur: 0.4 });
        if (!G.L.solid(h.x, h.y)) { me.x = h.x; me.y = h.y; me.path = null; }
        me.hp = Math.max(me.hp, Math.min(me.maxHp, h.hp)); me.mp = Math.max(me.mp, Math.min(me.maxMp, h.mp));
        S.text(me, '時光倒流', '#80a0d0', 1);
      } },
    chaos: { name: '混沌', nodmg: 1,
      text: function () { return '隨機發動一種瘋狂的效果（每次都不一樣）'; },
      act: function (f, ilvl, c, center, key) {
        var k = pick(['polymorph', 'timestop', 'blackhole', 'orbit', 'rain', 'spiral', 'quake', 'swap', 'giant', 'fear', 'shrink', 'leap', 'doom', 'midas', 'nova', 'meteor', 'chain', 'storm']);
        var g = { on: f.on, do: k, elem: pick(['fire', 'cold', 'light', 'poison', 'magic', 'phys']), chance: 100, cd: 0, power: 120, radius: 3, count: 3, dur: 3, val: Math.round(Lg.cap('dmgPct', ilvl) * 0.6) };
        S.text(G.me, '混沌：' + (Lg.WILD[k] ? Lg.WILD[k].name : Lg.ACTIONS[k]), '#c080e0');
        Lg.act(g, ilvl, c, key + ':c');
      } }
  };
  Object.keys(Lg.WILD).forEach(function (k) { Lg.ACTIONS[k] = Lg.WILD[k].name; });

  // ---- 規則 ----
  Lg.WILD_RULES = {
    glass: { name: '玻璃大砲', parse: function (r, o) { o.pct = Math.round(Math.max(50, Math.min(200, +r.pct || 100))); },
      text: function (r) { return '玻璃大砲：造成的傷害 +' + r.pct + '%，但生命上限減半'; },
      add: function (R, r) { R.glass = (R.glass || 0) + r.pct; } },
    gamble: { name: '賭徒之手', parse: function () {},
      text: function () { return '賭徒之手：每次造成的傷害隨機 ×0 到 ×6'; },
      add: function (R) { R.gamble = 1; } },
    slayer: { name: '屠魔', parse: function (r, o) { o.pct = Math.round(Math.max(30, Math.min(250, +r.pct || 100))); },
      text: function (r) { return '對菁英、頭目、首領的傷害 +' + r.pct + '%'; },
      add: function (R, r) { R.slayer = (R.slayer || 0) + r.pct; } },
    trail: { name: '足跡', parse: function (r, o, defElem) { o.elem = ['fire', 'cold', 'light', 'poison', 'magic'].indexOf(r.elem) >= 0 ? r.elem : defElem === 'phys' ? 'fire' : defElem; o.pct = Math.round(Math.max(20, Math.min(150, +r.pct || 60))); },
      text: function (r) { return '走過的地方留下' + E(r.elem) + '足跡，傷害踩到的敵人（威力 ' + r.pct + '%）'; },
      add: function (R, r) { if (!R.trail || r.pct > R.trail.pct) R.trail = r; } },
    bounce: { name: '彈射', parse: function (r, o) { o.count = Math.round(Math.max(1, Math.min(5, +r.count || 2))); },
      text: function (r) { return '箭矢與飛彈打中後再彈到 ' + r.count + ' 個敵人'; },
      add: function (R, r) { R.bounce = (R.bounce || 0) + r.count; } },
    // ---- 符文之語 / 套裝的新能力 ----
    thrift: { name: '省力', parse: function (r, o) { o.pct = Math.round(Math.max(10, Math.min(50, +r.pct || 25))); },
      text: function (r) { return '技能消耗的法力 −' + r.pct + '%'; },
      add: function (R, r) { R.thrift = Math.min(70, (R.thrift || 0) + r.pct); } },
    haste: { name: '迅捷心法', parse: function (r, o) { o.pct = Math.round(Math.max(10, Math.min(40, +r.pct || 20))); },
      text: function (r) { return '技能冷卻時間 −' + r.pct + '%'; },
      add: function (R, r) { R.haste = Math.min(60, (R.haste || 0) + r.pct); } },
    twin: { name: '雙發', parse: function (r, o) { o.pct = Math.round(Math.max(5, Math.min(35, +r.pct || 15))); },
      text: function (r) { return '施放攻擊技能時 ' + r.pct + '% 機率免費再放一次'; },
      add: function (R, r) { R.twin = Math.min(60, (R.twin || 0) + r.pct); } },
    barrier: { name: '護體罡氣', parse: function (r, o) { o.pct = Math.round(Math.max(5, Math.min(35, +r.pct || 15))); },
      text: function (r) { return '每 8 秒凝聚護體罡氣，吸收 ' + r.pct + '% 最大生命的傷害'; },
      add: function (R, r) { R.barrier = Math.min(60, (R.barrier || 0) + r.pct); } },
    rebirth: { name: '涅槃', parse: function (r, o) { o.pct = Math.round(Math.max(20, Math.min(60, +r.pct || 30))); },
      text: function (r) { return '涅槃：倒下時原地復活，回復 ' + r.pct + '% 生命（冷卻 ' + W.REVIVE_CD + ' 秒，多個來源疊加冷卻更短）'; },
      add: function (R, r) { R.rebirth = Math.min(100, (R.rebirth || 0) + r.pct); R.rebirthN = (R.rebirthN || 0) + 1; } }
  };
  // 防具可以帶的規則 (跟武器無關的)
  Lg.ARMOR_RULES = { thrift: 1, haste: 1, twin: 1, barrier: 1, rebirth: 1, trail: 1, slayer: 1, berserk: 1, glass: 1 };
  Object.keys(Lg.WILD_RULES).forEach(function (k) { Lg.RULES[k] = Lg.WILD_RULES[k].name; });

  // ---- 傷害規則：包裝 S.hit ----
  var oHit = S.hit;
  if (oHit) S.hit = function (src, t, pk, o) {
    var R = G.st && G.st.lg && G.st.lg.rules;
    if (t && t === G.me && W.invT > 0 && src !== G.me) return 0;   // 剛復活的無敵時間
    // 護體罡氣：主角受到的傷害先扣罡氣 (以未減免的傷害計)
    if (t && t === G.me && W.bar > 0 && pk && src !== G.me) {
      var raw = 0; for (var kb in pk) raw += pk[kb] || 0;
      if (raw > 0) {
        var ab = Math.min(W.bar, raw); W.bar -= ab;
        var pb = {}; for (kb in pk) pb[kb] = pk[kb] * (1 - ab / raw); pk = pb;
        if (W.bar <= 0) S.text(G.me, '罡氣破碎', '#a0a8b8');
      }
    }
    if (t && t.shrinkT > 0 && t.side !== 0) { var p0 = {}; for (var k0 in pk) p0[k0] = pk[k0] * 1.5; pk = p0; }
    if (R && src === G.me && t && t.side !== 0 && pk) {
      var mul = 1;
      if (R.glass) mul *= 1 + R.glass / 100;
      if (R.slayer && (t.boss || t.unique || t.champion || t.inferno || t.sideBoss)) mul *= 1 + R.slayer / 100;
      if (R.gamble) {
        var g = pick([0, 0.2, 0.5, 1, 1, 1.5, 2, 3, 6]); mul *= g;
        if (g >= 3) S.text(t, '×' + g + '！', '#e0b040'); else if (g === 0) S.text(t, '落空', '#908070');
      }
      if (mul !== 1) { var p = {}; for (var k in pk) p[k] = pk[k] * mul; pk = p; }
    }
    return oHit.call(this, src, t, pk, o);
  };
  // 彈射：主角射出的東西加上連鎖
  var oShoot = S.shoot;
  if (oShoot) S.shoot = function (src, x, y, o) {
    var R = G.st && G.st.lg && G.st.lg.rules;
    if (R && R.bounce && src === G.me && o) { o = Object.assign({}, o); o.chain = (o.chain || 0) + R.bounce; }
    return oShoot.call(this, src, x, y, o);
  };

  // 省力、迅捷心法、雙發：包裝技能施放
  var oCast = S.cast, twinning = false;
  if (oCast) S.cast = function (id, tx, ty, target) {
    var R = G.st && G.st.lg && G.st.lg.rules, me = G.me, sk = S.SKILLS[id];
    if (!R || !me || !sk || (!R.thrift && !R.haste && !R.twin)) return oCast.apply(this, arguments);
    var mp0 = me.mp, cd0 = me.cds[id] || 0;
    var ok = oCast.apply(this, arguments);
    if (!ok) return ok;
    if (R.thrift && me.mp < mp0) me.mp += (mp0 - me.mp) * R.thrift / 100;
    if (R.haste && sk.cd && me.cds[id] > cd0) me.cds[id] *= 1 - R.haste / 100;
    var attack = ['melee', 'shot', 'spin', 'dash', 'bolt', 'nova', 'area'].indexOf(sk.type) >= 0;
    if (R.twin && attack && !twinning && Math.random() * 100 < R.twin) {
      var L0 = G.L, tg = target;
      G.later(0.22, function () {
        if (G.L !== L0 || me.dead) return;
        var b = me.busy, mp = me.mp, cd = me.cds[id];
        twinning = true; me.busy = 0; me.cds[id] = 0;
        var x = tg && !tg.dead ? tg.x : tx, y = tg && !tg.dead ? tg.y : ty;
        try { if (oCast(id, x, y, tg && !tg.dead ? tg : null)) S.text(me, '雙發', '#c8b070'); } finally { twinning = false; me.mp = mp; me.cds[id] = cd; me.busy = Math.max(b, me.busy * 0.5); }
      });
    }
    return ok;
  };

  // ---- 每幀 ----
  var histT = 0, trailT = 0, lastX = null, lastY = null;
  W.update = function (dt) {
    var me = G.me, L = G.L, st = G.st;
    if (!me || !L || !st || !st.lg) return;
    W.stopT = Math.max(0, W.stopT - dt); W.shakeT = Math.max(0, (W.shakeT || 0) - dt);
    if (W.giantT > 0) { W.giantT -= dt; me.scale = (st.lg.rules.size || 1) * 1.8; }
    // 怪物身上的變形、縮小
    L.ents.forEach(function (e) {
      if (e.poly) { e.poly.t -= dt; if (e.poly.t <= 0 || e.side === 0) { var p = e.poly; e.sprite = p.sprite; e.pal = p.pal; e.scale = p.scale; e.name = p.name; e.dmg = p.dmg; e.speed = p.speed; e.ai = p.ai; e.poly = null; } }
      if (e.shrinkT > 0) { e.shrinkT -= dt; if (e.shrinkT <= 0 && e.shrunk) { e.scale = e.shrunk.scale; e.dmg = e.shrunk.dmg; e.shrunk = null; } }
    });
    if (W.invT > 0) W.invT -= dt;
    if (W.reviveAt && (G.time || 0) >= W.reviveAt && !me.dead) { W.reviveAt = 0; if (S.reviveInfo().pct > 0) G.msg('涅槃之力恢復了，可以再復活一次。', '#c8b070'); }
    // 護體罡氣：每 8 秒補滿
    var bp = st.lg.rules.barrier;
    if (bp && !me.dead) { W.barT = (W.barT || 0) - dt; if (W.barT <= 0) { W.barT = 8; W.barMax = me.maxHp * bp / 100; W.bar = W.barMax; } }
    else { W.bar = 0; W.barT = 0; }
    if (L.town || me.dead) { W.holes = []; W.orbits = []; W.trail = []; return; }
    // 時光倒流的紀錄 (3 秒前)
    histT -= dt;
    if (histT <= 0) { histT = 0.25; W.hist.push({ x: me.x, y: me.y, hp: me.hp, mp: me.mp, L: L }); while (W.hist.length > 12) W.hist.shift(); }
    // 黑洞
    W.holes = W.holes.filter(function (h) {
      h.t += dt; h.tick -= dt;
      var r = h.f.radius * 1.3;
      enemies(h.x, h.y, r).forEach(function (e) {
        if (big(e)) return;
        var d = Math.hypot(h.x - e.x, h.y - e.y); if (d < 0.3) return;
        var s = Math.min(d, 2.8 * dt), nx = e.x + (h.x - e.x) / d * s, ny = e.y + (h.y - e.y) / d * s;
        if (!L.solid(nx, ny)) { e.x = nx; e.y = ny; }
      });
      if (h.tick <= 0) { h.tick = 0.5; hitList(enemies(h.x, h.y, r), h.f, h.ilvl); }
      return h.t < h.f.dur && G.L === L;
    });
    // 環刃
    W.orbits = W.orbits.filter(function (o) {
      o.t += dt;
      for (var i = 0; i < o.f.count; i++) {
        var a = o.t * 4 + i * 6.283 / o.f.count, bx = me.x + Math.cos(a) * 1.6, by = me.y + Math.sin(a) * 1.6;
        enemies(bx, by, 0.6).forEach(function (e) {
          if ((o.hit[e.id] || 0) > o.t) return; o.hit[e.id] = o.t + 0.4;
          S.hit(me, e, packet(o.f, o.ilvl), { proc: 1, color: col(o.f.elem) });
        });
      }
      return o.t < o.f.dur;
    });
    // 末日印記
    W.dooms = W.dooms.filter(function (d) {
      if (d.L !== G.L) return false;
      if (!d.e.dead) { d.x = d.e.x; d.y = d.e.y; }
      d.t -= dt; if (d.t > 0) return true;
      d.e.doomed = 0;
      S.fx({ kind: 'ring', x: d.x, y: d.y, r: d.f.radius, color: col(d.f.elem), dur: 0.45, fill: 1 });
      hitList(enemies(d.x, d.y, d.f.radius), d.f, d.ilvl, 3); W.shakeT = 0.3; S.sound('boom', me);
      return false;
    });
    // 足跡
    var tr = st.lg.rules.trail;
    if (tr) {
      trailT -= dt;
      if (trailT <= 0 && lastX != null && Math.hypot(me.x - lastX, me.y - lastY) > 0.6) { trailT = 0.15; W.trail.push({ x: me.x, y: me.y + 0.3, t: 2.5, tick: 0 }); lastX = me.x; lastY = me.y; }
      if (lastX == null) { lastX = me.x; lastY = me.y; }
      var f = { elem: tr.elem, power: tr.pct };
      W.trail = W.trail.filter(function (p) {
        p.t -= dt; p.tick -= dt;
        if (p.tick <= 0) { p.tick = 0.5; hitList(enemies(p.x, p.y, 0.7), f, G.hero.lvl); }
        return p.t > 0;
      });
    } else W.trail = [];
  };
  var oUpdate = G.update;
  if (oUpdate) G.update = function (dt) { oUpdate(dt); if (G.hero && G.L) W.update(dt); };

  // ---- 畫面 ----
  W.draw = function (g, L, sx, sy, T, px, Wd, Hd, time) {
    var me = G.me;
    W.trail.forEach(function (p) {
      g.globalAlpha = Math.min(1, p.t) * 0.6; g.fillStyle = col(G.st.lg.rules.trail ? G.st.lg.rules.trail.elem : 'fire');
      g.beginPath(); g.ellipse(sx(p.x), sy(p.y), T * 0.28, T * 0.1, 0, 0, 6.283); g.fill();
    });
    g.globalAlpha = 1;
    W.holes.forEach(function (h) {
      var X = sx(h.x), Y = sy(h.y), r = h.f.radius * 1.3 * T, k = Math.min(1, h.t * 3) * Math.min(1, (h.f.dur - h.t) * 3);
      g.fillStyle = 'rgba(40,10,60,' + 0.25 * k + ')'; g.beginPath(); g.arc(X, Y, r, 0, 6.283); g.fill();
      g.fillStyle = '#140818'; g.beginPath(); g.arc(X, Y, T * 0.5 * k, 0, 6.283); g.fill();
      g.fillStyle = '#7040a0';
      for (var i = 0; i < 14; i++) { var a = -h.t * 5 + i * 0.45, rr = (r * ((i * 0.37 + h.t * 0.8) % 1)); g.fillRect(X + Math.cos(a) * rr - px, Y + Math.sin(a) * rr * 0.6 - px, px * 2, px * 2); }
    });
    W.orbits.forEach(function (o) {
      for (var i = 0; i < o.f.count; i++) {
        var a = o.t * 4 + i * 6.283 / o.f.count, X = sx(me.x + Math.cos(a) * 1.6), Y = sy(me.y + Math.sin(a) * 1.6);
        g.save(); g.translate(X, Y - T * 0.3); g.rotate(a + 1.57);
        g.fillStyle = '#3a3a40'; g.fillRect(-px * 1.5, -T * 0.32, px * 3, T * 0.64);
        g.fillStyle = col(o.f.elem); g.fillRect(-px, -T * 0.3, px * 2, T * 0.5);
        g.restore();
      }
    });
    W.dooms.forEach(function (d) {
      if (d.L !== L) return;
      var X = sx(d.x), Y = sy(d.y) - T * 1.1 * ((d.e.scale || 1)), s = px * (2 + (3 - d.t));
      g.fillStyle = '#5a1a6a'; g.fillRect(X - s, Y - s, s * 2, s * 2);
      g.fillStyle = col(d.f.elem); g.fillRect(X - s * 0.5, Y - s * 0.5, s, s);
    });
    if (W.bar > 0 && me && W.barMax) {                 // 護體罡氣：淡淡的一圈
      var k = Math.min(1, W.bar / W.barMax), X0 = sx(me.x), Y0 = sy(me.y) - T * 0.35 * (me.scale || 1);
      g.strokeStyle = 'rgba(176,160,112,' + (0.18 + 0.25 * k) + ')'; g.lineWidth = px;
      g.beginPath(); g.ellipse(X0, Y0, T * 0.55 * (me.scale || 1), T * 0.7 * (me.scale || 1), 0, 0, 6.283); g.stroke();
    }
    if (W.invT > 0 && me) {                            // 剛復活：淡金色的光柱慢慢散去
      var a2 = Math.min(1, W.invT / 2.5), X1 = sx(me.x), Y1 = sy(me.y);
      g.fillStyle = 'rgba(170,150,100,' + (0.16 * a2) + ')'; g.fillRect(X1 - T * 0.45, Y1 - T * 2.4, T * 0.9, T * 2.4);
      g.strokeStyle = 'rgba(176,160,112,' + (0.4 * a2) + ')'; g.lineWidth = px;
      g.beginPath(); g.ellipse(X1, Y1, T * (0.6 + (1 - a2) * 0.8), T * (0.3 + (1 - a2) * 0.4), 0, 0, 6.283); g.stroke();
    }
    if (W.stopT > 0) { g.fillStyle = 'rgba(40,50,110,' + Math.min(0.22, W.stopT * 0.3) + ')'; g.fillRect(0, 0, Wd, Hd); }
  };
  // ---- 死而復生：裝備 (涅槃)、套裝、職業技能 ----
  W.REVIVE_CD = 120;
  S.reviveInfo = function () {
    var st = G.st || {}, R = (st.lg && st.lg.rules) || {}, n = (R.rebirthN || 0) + (st.revive > 0 ? 1 : 0);
    var pct = Math.min(100, Math.round((R.rebirth || 0) + (st.revive || 0)));
    var cd = Math.max(40, Math.round(W.REVIVE_CD * (1 - Math.min(50, st.reviveCdr || 0) / 100) - 15 * Math.max(0, n - 1)));
    return { pct: pct, cd: cd, left: W.reviveAt ? Math.max(0, Math.ceil(W.reviveAt - (G.time || 0))) : 0 };
  };
  S.tryRevive = function (me) {
    var I = S.reviveInfo();
    if (!(I.pct > 0) || I.left > 0 || !G.L) return false;
    me.hp = Math.max(1, Math.round(me.maxHp * I.pct / 100));
    me.mp = Math.max(me.mp, Math.round(me.maxMp * 0.4));
    W.reviveAt = (G.time || 0) + I.cd; W.invT = 2.5;
    S.text(me, '涅槃重生', '#d8c890', true);
    G.msg('涅槃重生！回復 ' + I.pct + '% 生命，' + I.cd + ' 秒後才能再復活。', '#d8c890');
    S.fx({ kind: 'ring', x: me.x, y: me.y, r: 3.5, color: '#b0a070', dur: 0.6, fill: 1 });
    G.L.ents.forEach(function (e) {                    // 復活時把身邊的敵人震開
      if (e.dead || e.kind !== 'mon' || e.side === 0) return;
      var d = Math.hypot(e.x - me.x, e.y - me.y); if (d > 3.5 || d < 0.01 || big(e)) return;
      var nx = e.x + (e.x - me.x) / d * 1.5, ny = e.y + (e.y - me.y) / d * 1.5;
      if (!G.L.solid(nx, ny)) { e.x = nx; e.y = ny; }
      if (S.addBuff) S.addBuff(e, { kind: 'stun', t: 1 });
    });
    if (S.sound) S.sound('levelup');
    return true;
  };
  W.reset = function () { W.bar = 0; W.barT = 0; W.holes = []; W.orbits = []; W.dooms = []; W.trail = []; W.hist = []; W.giantT = 0; W.stopT = 0; };
})(window.Sango);

/*
 * 地形規則：高低差和牆對每一種招式的影響都不一樣
 *   拋射 arc   ─ 弓箭、拋出的東西：飛得過峭壁 (不管高低)，但牆擋得住
 *   直射 line  ─ 法術彈、弩箭、飛斧：牆擋得住；由低往高射會打在峭壁上，只能「由高往低」
 *   穿牆 ghost ─ 靈體、音波、飛劍、追蹤彈：牆和高低差都擋不住
 *   天降 sky   ─ 從天上落下的範圍招式：不受地形影響
 *   地波 ground ─ 震地、旋風：只打得到跟自己同一個高度的敵人
 * 另外：站得比對方高，所有攻擊傷害 +20%；從低處往上打 −15%
 */
(function (S) {
  'use strict';
  var G = S.G;
  var TR = S.Terrain = {};
  TR.NAME = { arc: '拋射', line: '直射', ghost: '穿牆', sky: '天降', ground: '地波' };
  TR.DESC = {
    arc: '拋射：飛得過峭壁和高低差，但會被牆擋住',
    line: '直射：會被牆擋住；由低處射不上高台，只能由高往低打',
    ghost: '穿牆：不受牆壁和高低差影響',
    sky: '天降：從天上落下，不受地形影響',
    ground: '地波：只打得到和自己同一高度的敵人'
  };
  // 高度 (以「格」為單位)：天下行的 L.z 每層半格；其他地圖的 L.hgt 每層算一整格 (中間是峭壁)
  TR.h = function (L, x, y) {
    var xi = Math.floor(x), yi = Math.floor(y);
    if (!L || xi < 0 || yi < 0 || xi >= L.w || yi >= L.h) return 0;
    var i = yi * L.w + xi;
    if (L.z) return L.z[i] * 0.5;
    if (L.hgt) return L.hgt[i];
    return 0;
  };
  var GHOST_RE = /鬼|魂|靈|幽|冥|影|音|劍|魄|念|聲|琴|笛/;
  TR.ofSkill = function (sk) {
    if (!sk) return null;
    switch (sk.type) {
      case 'shot': return sk.cls === 'ranger' || /箭/.test(sk.name) ? 'arc' : 'line';
      case 'bolt': return sk.homing || GHOST_RE.test(sk.name) || sk.cls === 'qinshi' || sk.cls === 'jianxian' ? 'ghost' : 'line';
      case 'area': return 'sky';
      case 'nova': case 'spin': return 'ground';
      case 'trap': return 'line';
      default: return null;
    }
  };
  // 普攻的投射物依職業 (classstyle 的 proj 樣式)
  var BY_STYLE = { arc: 'arc', note: 'ghost', sword: 'ghost', orb: 'line', bone: 'line', smoke: 'line' };
  TR.guess = function (src, o) {
    if (o.terr) return o.terr;
    if (o.style && BY_STYLE[o.style]) return BY_STYLE[o.style];
    if (src && src.kind === 'mon') return src.pat === 'phase' ? 'ghost' : src.pat === 'kite' ? 'arc' : 'line';   // 弓手拋射，弩手和法術直射
    if (src === G.me && S.CLASS_TRAITS && G.hero) { var st = (S.CLASS_TRAITS[G.hero.cls] || {}).proj; if (st && BY_STYLE[st]) return BY_STYLE[st]; }
    return o.homing ? 'ghost' : 'line';
  };
  // 投射物這一步有沒有被擋
  TR.blocked = function (L, p, x0, y0, x1, y1) {
    if (p.terr === 'ghost') return x1 < 0 || y1 < 0 || x1 >= L.w || y1 >= L.h;
    if (L.segBlocked(x0, y0, x1, y1)) return true;
    if (p.terr === 'line' && p.h0 != null && TR.h(L, x1, y1) - p.h0 > 0.6) {      // 撞上峭壁
      if (Math.random() < 0.5) S.fx({ kind: 'dust', x: x1, y: y1, dur: 0.35, color: '#8a7a60' });
      return true;
    }
    return false;
  };
  // 直射從 a 打得到 b 嗎 (中間沒有比 a 高的地方)
  TR.lineClear = function (L, a, b) {
    var h0 = TR.h(L, a.x, a.y), n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) * 3);
    for (var i = 1; i <= n; i++) { var k = i / n; if (TR.h(L, a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k) - h0 > 0.6) return false; }
    return true;
  };
  TR.sameLevel = function (a, b) { var L = G.L; return Math.abs(TR.h(L, a.x, a.y) - TR.h(L, b.x, b.y)) <= 0.6; };
  // 主角的普攻是直射、而且怪在打不上去的高台上
  TR.heroBlocked = function (me, foe) {
    if (!G.st || !G.st.ranged) return false;
    var st = S.CLASS_TRAITS && G.hero && (S.CLASS_TRAITS[G.hero.cls] || {}).proj, terr = st && BY_STYLE[st] || 'line';
    return terr === 'line' && !TR.lineClear(G.L, me, foe);
  };

  // 居高臨下：高的打低的 +20%，低的往上打 −15%
  var baseHit = S.hit;
  S.hit = function (src, t, pk, o) {
    var L = G.L;
    if (L && src && t && src !== t && !(o && o.proc) && (L.z || L.hgt) && !t.dead) {
      var dh = TR.h(L, src.x, src.y) - TR.h(L, t.x, t.y), m = dh >= 0.6 ? 1.2 : dh <= -0.6 ? 0.85 : 1;
      if (m !== 1) {
        var p2 = {}; for (var k in pk) p2[k] = pk[k] * m; pk = p2;
        if (m > 1 && src === G.me && Math.random() < 0.15) S.text(t, '居高臨下', '#e0d090');
        return baseHit.call(this, src, t, pk, o);
      }
    }
    return baseHit.apply(this, arguments);
  };
})(window.Sango);

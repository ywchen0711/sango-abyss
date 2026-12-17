/*
 * 紙娃娃：主角的樣子跟著裝備變
 *   身體 = 職業點陣圖去掉原本手上的武器；盔甲換衣服顏色、頭盔換頭上的樣子、手套靴子換手腳顏色、盾牌畫在身前
 *   武器 = 9 種武器 × 4 階的小點陣圖，以「手」為軸心逐像素旋轉；攻擊時依武器種類做揮砍、突刺、拉弓、舉杖…
 *   全部畫在 40×40 的畫布上，身體的 16×16 放在 (12,16)，讓武器可以伸出身體外面
 */
(function (S) {
  'use strict';
  var CW = 40, CH = 40, BX = 12, BY = 16;

  // ---- 身體：去掉武器像素 ----
  var bodyCache = {};
  function bodyRows(sprite, frame) {
    var key = sprite + frame;
    if (bodyCache[key]) return bodyCache[key];
    var data = S.SPRITE_DATA[sprite] || S.SPRITE_DATA.spear;
    var src = data[Math.min(frame, data.length - 1)];
    var rows = src.map(function (r, y) {
      var out = '';
      for (var x = 0; x < r.length; x++) {
        var ch = r[x];
        if (ch === 'w' || ch === 'k' || ch === 't') ch = '.';
        else if (ch === 'y' && x >= 9) ch = '.';
        else if (sprite === 'shield' && x >= 9 && y >= 5 && y <= 12) ch = '.';
        out += ch;
      }
      return out;
    });
    // 手：身體下半部最右邊的皮膚像素
    var hand = null;
    for (var y = 4; y < 12 && !hand; y++) for (var x = 15; x >= 7; x--) if (rows[y][x] === 's' && (rows[y][x - 1] === 's' || rows[y][x - 1] === 'a' || rows[y][x - 1] === 'n')) { hand = { x: x, y: y }; break; }
    if (!hand) hand = { x: 10, y: 7 };
    // 頭頂：最上面一列有輪廓的地方
    var top = 0; while (top < 16 && !/[^.]/.test(rows[top])) top++;
    var tr = rows[top], hx0 = tr.search(/[^.]/), hx1 = tr.length - 1 - tr.split('').reverse().join('').search(/[^.]/);
    var bot = 15; while (bot > 0 && !/[^.]/.test(rows[bot])) bot--;
    return (bodyCache[key] = { rows: rows, hand: hand, top: top, hx: (hx0 + hx1) / 2, bot: bot });
  }

  // ---- 裝備外觀 ----
  var ARMOR_LOOK = [null, ['#8a5a30', '#5a3a1c'], ['#9aa0ac', '#5e6470'], ['#c8a040', '#7a5c20']];
  var HELM_LOOK = [['#a83a2a', '#6a2018'], ['#8a909c', '#545a66'], ['#c87830', '#6a3a14'], ['#d8b040', '#7a4ab0']];
  var GLOVE = ['#c8a878', '#7a5430', '#7a808c', '#b08a38'];
  var BOOT = ['#8a6a44', '#4a2e18', '#5e6470', '#8a6a2a'];
  var METAL = [['#a0a4ac', '#606670'], ['#c0c6d0', '#707888'], ['#a8c0dc', '#5a6e8c'], ['#c8bc98', '#7a6a40']];
  var WOOD = [['#a86a32', '#6a3e1a'], ['#9a5e2c', '#5e3616'], ['#8a6a48', '#54402a'], ['#a8502e', '#62281a']];
  var GEM = ['#6a7a8a', '#5a8ad8', '#8a5ad0', '#d05a4a'];

  function tierOf(it) { return it ? Math.min(3, S.itemTier(it)) : -1; }

  // ---- 武器點陣圖：尖端朝上，軸心 (握把) 位置 piv ----
  // m 亮金屬 M 暗金屬 e 刃口 k 木 K 暗木 g 金飾 r 穗 c 寶石 C 寶石亮
  var WGRID = {
    sword: { piv: [1, 10], g: ['.e.', '.em', '.em', '.em', '.em', '.em', '.em', '.em', 'gMg', '.k.', '.k.', '.g.'] },
    axe:   { piv: [1, 9],  g: ['.k.MM.', '.kMmmM', '.kMmme', '.kMmmM', '.k.MM.', '.k....', '.k....', '.k....', '.k....', '.k....', '.K....'] },
    mace:  { piv: [2, 9],  g: ['.M.M.', 'MmmmM', 'Mmemm', 'MmmmM', '.MgM.', '..k..', '..k..', '..k..', '..k..', '..k..', '..K..'] },
    spear: { piv: [2, 12], g: ['..e..', '.eme.', '.mmM.', '..M..', '.rgr.', '.r.r.', '..k..', '..k..', '..k..', '..k..', '..k..', '..k..', '..k..', '..k..', '..k..', '..K..'] },
    staff: { piv: [2, 9],  g: ['..c..', '.cCc.', '..c..', '.gkg.', '..k..', '..k..', '..k..', '..k..', '..k..', '..k..', '..k..', '..k..', '..K..'] },
    wand:  { piv: [1, 6],  g: ['.c.', 'cCc', '.c.', '.g.', '.k.', '.k.', '.k.', '.K.'] },
    claw:  { piv: [2, 5],  g: ['.e..e', '.m..m', 'em.em', 'mM.mM', 'MMMMM', '.kKk.'] },
    crossbow: { piv: [2, 6], g: ['..e..', 'KkMkK', 'k.k.k', '..k..', '..k..', '..k..', '..k..', '..K..'] }
  };
  function shade(hex, k) { var n = parseInt(hex.slice(1), 16), r = Math.round((n >> 16 & 255) * k), g = Math.round((n >> 8 & 255) * k), b = Math.round((n & 255) * k); return '#' + ((1 << 24) + (Math.min(255, r) << 16) + (Math.min(255, g) << 8) + Math.min(255, b)).toString(16).slice(1); }
  function weaponPix(kind, tier, q, pull, look) {
    var M = METAL[tier], Wd = WOOD[tier], gold = tier >= 2 ? '#d8b040' : M[1], gem = GEM[tier];
    if (look) { if (look.metal) M = [look.metal, shade(look.metal, 0.6)]; if (look.wood) Wd = [look.wood, shade(look.wood, 0.65)]; if (look.gem) { gem = look.gem; gold = look.gem; } }
    var col = { m: M[0], M: M[1], e: look && look.metal ? shade(M[0], 1.18) : tier >= 2 ? '#c4ccd8' : M[0], k: Wd[0], K: Wd[1], g: gold, r: q === 'unique' ? '#d8a040' : '#a83030', c: gem, C: '#c8d8f0' };
    var grid, piv;
    if (kind === 'bow') {                         // 弓：程式畫，pull = 拉弦距離
      var Hh = 13, mid = 6, wpx = [];
      for (var y = 0; y < Hh; y++) {
        var dy = Math.abs(y - mid), limb = dy >= 6 ? 0 : dy >= 5 ? 1 : dy >= 4 ? 2 : 3;
        wpx.push([limb + 4, y, y === mid ? gold : dy % 3 === 2 ? Wd[1] : Wd[0]]);
        var sx = 4 - Math.round(pull * (1 - dy / 6));
        if (dy < 6) wpx.push([sx, y, '#d8d0b8']);
      }
      if (pull > 0) for (var ax = 4 - Math.round(pull); ax <= 9; ax++) wpx.push([ax, mid, ax >= 8 ? M[0] : '#b89060']);
      return { px: wpx, piv: [7, mid] };
    }
    var W = WGRID[kind]; if (!W) return null;
    grid = W.g; piv = W.piv;
    var px = [];
    grid.forEach(function (row, y) { for (var x = 0; x < row.length; x++) if (row[x] !== '.') px.push([x, y, col[row[x]]]); });
    return { px: px, piv: piv };
  }

  // 各武器的姿勢：idle 角度、攻擊時 (角度, 位移)
  var SWING = { sword: 1, axe: 1, mace: 1 };
  function pose(kind, atk, p) {
    var a = 25, ox = 0, oy = 0, pull = 0;
    if (kind === 'spear') a = 12; else if (kind === 'staff' || kind === 'wand') a = 8; else if (kind === 'claw') a = 85; else if (kind === 'bow') a = 0; else if (kind === 'crossbow') a = 90;
    if (!atk) return { a: a, ox: 0, oy: 0, pull: 0 };
    var s = Math.sin(Math.PI * p);
    if (atk === 'melee' || (atk === 'ranged' && !(kind === 'bow' || kind === 'crossbow' || kind === 'staff' || kind === 'wand'))) {
      if (SWING[kind] || kind === 'staff' || kind === 'wand' || kind === 'bow' || kind === 'crossbow') {
        var big = SWING[kind] ? 1 : 0.6;
        if (p < 0.35) a = a + (-70 - a) * (p / 0.35) * big;
        else if (p < 0.65) a = -70 * big + (140 + 70 * big) * ((p - 0.35) / 0.3);
        else a = 140 - (140 - a) * ((p - 0.65) / 0.35);
        if (kind === 'crossbow' || kind === 'bow') a = Math.max(a, 0);
      } else if (kind === 'spear') {
        a = p < 0.25 ? 12 + 78 * p / 0.25 : p < 0.8 ? 90 : 90 - 78 * (p - 0.8) / 0.2;
        ox = p < 0.3 ? -2 * p / 0.3 : p < 0.55 ? -2 + 7 * (p - 0.3) / 0.25 : 5 * (1 - (p - 0.55) / 0.45);
      } else if (kind === 'claw') { ox = 4 * s; a = 90; }
    } else if (atk === 'ranged') {
      if (kind === 'bow') { pull = p < 0.6 ? 3 * p / 0.6 : 0; ox = p >= 0.6 ? -1 * (1 - (p - 0.6) / 0.4) : 0; }
      else if (kind === 'crossbow') { ox = p > 0.3 && p < 0.7 ? -2 : 0; a = 90 - (p > 0.3 && p < 0.6 ? 10 : 0); }
      else { a = a - 30 * s; oy = -2 * s; }
    } else {                                       // 施法：武器舉高
      a = kind === 'bow' ? 0 : kind === 'crossbow' ? 90 - 40 * s : a - 35 * s; oy = -3 * s;
    }
    return { a: a, ox: ox, oy: oy, pull: Math.round(pull) };
  }

  function hexRGB(h) { var n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }

  // ---- 合成 ----
  var cache = {}, cacheN = 0;
  S.dollSig = function (h) {
    var e = h.equip || {}, w = e.weapon;
    var lk = function (it) { return it && it.lg && it.lg.look ? (it.lg.look.metal || '') + (it.lg.look.wood || '') + (it.lg.look.gem || '') : ''; };
    return [h.cls, w ? w.kind + tierOf(w) + (w.q === 'unique' ? 'u' : '') + lk(w) : '-', lk(e.armor), lk(e.helm), tierOf(e.armor), tierOf(e.helm), tierOf(e.offhand), tierOf(e.gloves), tierOf(e.boots)].join(',');
  };
  // anim: { kind: 'melee'|'ranged'|'cast', p: 0..1 }；回傳 40×40 canvas (面向右)，c.foot = 腳底在畫布的比例
  S.dollImg = function (h, frame, anim, tint) {
    var sig = S.dollSig(h), step = anim ? Math.round(anim.p * 10) : -1;
    var key = sig + '|' + frame + '|' + (anim ? anim.kind : '') + step + '|' + (tint || '');
    if (cache[key]) return cache[key];
    if (cacheN > 1500) { cache = {}; cacheN = 0; }
    var C = S.CLASSES[h.cls], e = h.equip || {};
    var B = bodyRows(C.sprite, frame), rows = B.rows.slice();
    var pal = S.mergePal(S.SPRITE_COMMON, S.SIDE_PALETTES[0], C.pal);
    var at = tierOf(e.armor);
    var alk = e.armor && e.armor.lg && e.armor.lg.look && e.armor.lg.look.metal;
    if (alk) { pal.b = C.pal.a; pal.a = alk; pal.r = alk; pal.R = shade(alk, 0.6); pal.n = shade(alk, 0.6); pal.N = alk; }
    else if (at >= 1) { var AL = ARMOR_LOOK[at]; pal.b = C.pal.a; pal.a = AL[0]; pal.r = AL[0]; pal.R = AL[1]; pal.n = AL[1]; pal.N = AL[0]; }
    var gt = tierOf(e.gloves), bt = tierOf(e.boots), ht = tierOf(e.helm);
    if (gt >= 0) pal.G = GLOVE[gt];
    if (bt >= 0) pal.B = BOOT[bt];
    // 手套、靴子：改像素字元
    rows = rows.map(function (r, y) {
      var o = r.split('');
      if (gt >= 0 && y >= B.hand.y - 1 && y <= B.hand.y + 1) for (var x = 7; x < 16; x++) if (o[x] === 's' && Math.abs(x - B.hand.x) <= 2) o[x] = 'G';
      if (bt >= 0 && C.sprite !== 'cavalry' && y >= B.bot - 1) for (x = 0; x < 16; x++) if (o[x] === 'o') o[x] = 'B';
      return o.join('');
    });
    // 畫到像素陣列
    var buf = new Array(CW * CH).fill(null);
    function put(x, y, col) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < CW && y < CH && col) buf[y * CW + x] = col; }
    var p = anim ? anim.p : 0, wk = e.weapon ? e.weapon.kind : null;
    var P = wk ? pose(wk, anim && anim.kind, p) : null;
    var W = wk ? weaponPix(wk, tierOf(e.weapon), e.weapon.q, P.pull, e.weapon.lg && e.weapon.lg.look) : null;
    function drawWeapon() {
      if (!W) return;
      var hx = BX + B.hand.x + P.ox, hy = BY + B.hand.y + P.oy, r = P.a * Math.PI / 180, cs = Math.cos(r), sn = Math.sin(r);
      // 逐像素旋轉：目的地每一格反推回武器圖
      var map = {}; W.px.forEach(function (q) { map[q[0] + ',' + q[1]] = q[2]; });
      for (var dy = -18; dy <= 18; dy++) for (var dx = -18; dx <= 18; dx++) {
        var sx = Math.round(cs * dx + sn * dy) + W.piv[0], sy = Math.round(-sn * dx + cs * dy) + W.piv[1];
        var col = map[sx + ',' + sy]; if (col) put(hx + dx, hy + dy, col);
      }
    }
    var behind = P && P.a < -20;                     // 舉到身後時武器畫在身體後面
    if (behind) drawWeapon();
    for (var y = 0; y < 16; y++) for (var x = 0; x < 16; x++) { var ch = rows[y][x]; if (ch !== '.') put(BX + x, BY + y, pal[ch]); }
    // 頭盔
    if (ht >= 0) {
      var HL = e.helm.lg && e.helm.lg.look && e.helm.lg.look.metal ? [e.helm.lg.look.metal, e.helm.lg.look.gem || shade(e.helm.lg.look.metal, 0.6)] : HELM_LOOK[ht], ty = BY + B.top, cx = Math.round(BX + B.hx);
      for (y = 0; y < 2; y++) for (x = 0; x < 16; x++) { var c0 = rows[B.top + y][x]; if (c0 !== '.' && c0 !== 's' && c0 !== 'o') put(BX + x, ty + y, HL[0]); }
      if (ht === 0) { put(cx - 3, ty + 1, HL[0]); put(cx - 3, ty + 2, HL[1]); }
      else if (ht === 1) { put(cx, ty - 1, HL[1]); put(cx, ty - 2, HL[0]); put(cx + 2, ty + 2, HL[1]); }
      else if (ht === 2) { put(cx - 1, ty - 1, HL[0]); put(cx + 1, ty - 1, HL[0]); put(cx, ty, HL[1]); }
      else { put(cx - 1, ty - 1, HL[0]); put(cx + 1, ty - 1, HL[0]); put(cx, ty - 2, HL[0]); put(cx, ty, HL[1]); put(cx, ty - 1, HL[0]); }
    }
    // 盾牌
    var st = tierOf(e.offhand);
    if (st >= 0 && C.sprite !== 'cavalry') {
      var SC = [['#8a5a30', '#5a3a1c'], ['#8a909c', '#545a66'], ['#c87830', '#6a3a14'], ['#3a5a4a', '#d8b040']][st];
      var sx0 = BX + 2, sy0 = BY + B.hand.y;
      for (y = 0; y < 6; y++) for (x = 0; x < 4; x++) {
        var edge = x === 0 || x === 3 || y === 0 || y === 5;
        if ((x === 0 || x === 3) && (y === 0 || y === 5)) continue;
        put(sx0 + x, sy0 + y, edge ? '#2e1e12' : (st === 3 && (x === 1 || y === 1) ? SC[1] : SC[0]));
      }
      if (st >= 2) put(sx0 + 1 + (st === 2 ? 1 : 0), sy0 + 2, st === 2 ? '#2e1e12' : '#d8b040');
    }
    if (!behind) { drawWeapon(); if (W) { var hc = rows[B.hand.y][B.hand.x]; put(BX + B.hand.x + Math.round(P.ox), BY + B.hand.y + Math.round(P.oy), pal[hc] || pal.s); } }
    // 輸出
    var c = document.createElement('canvas'); c.width = CW; c.height = CH;
    var g = c.getContext('2d'), img = g.createImageData(CW, CH), tc = tint ? hexRGB(tint) : null;
    for (var i = 0; i < buf.length; i++) {
      if (!buf[i]) continue;
      var rgb = hexRGB(buf[i]);
      if (tc) rgb = [(rgb[0] + tc[0]) >> 1, (rgb[1] + tc[1]) >> 1, (rgb[2] + tc[2]) >> 1];
      img.data[i * 4] = rgb[0]; img.data[i * 4 + 1] = rgb[1]; img.data[i * 4 + 2] = rgb[2]; img.data[i * 4 + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    c.foot = (BY + B.bot + 1) / CH;
    c.hasWeapon = !!W;
    cacheN++;
    return (cache[key] = c);
  };
  S.DOLL = { CW: CW, CH: CH, BX: BX, BY: BY };
})(window.Sango);

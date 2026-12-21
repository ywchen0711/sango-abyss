/*
 * 地圖烘焙：把整張地圖預先畫成一張 16px/格 的像素圖 (L.bake)，每個地區有自己的地面紋理、牆面與裝飾
 * 地面：多層雜訊混色 + 斑塊 (泥土、冰面、沙紋…) + 小裝飾 (草、花、石頭、骨頭、裂縫…)
 * 牆：上方是牆頂紋理，面向下方地面的那一格畫出立面 (樹幹、岩層、磚牆、冰崖…)，地面靠牆處有陰影
 */
(function (S) {
  'use strict';
  var P = 16;

  function hex(c) { var n = parseInt(c.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function h3(x, y, k) { var h = (x * 374761393 + y * 668265263 + k * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  function sm(t) { return t * t * (3 - 2 * t); }
  function vnoise(x, y, s, k) {
    var gx = Math.floor(x / s), gy = Math.floor(y / s), fx = sm(x / s - gx), fy = sm(y / s - gy);
    var a = h3(gx, gy, k), b = h3(gx + 1, gy, k), c = h3(gx, gy + 1, k), d = h3(gx + 1, gy + 1, k);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  }

  // ---- 各地區的樣式 ----
  var STY = {
    forest: { floor: ['#4a7634', '#527f3a', '#5a8a40', '#62944a'], patch: ['#6e5638', '#7a6040', '#846a48'], patchT: 0.68,
              top: ['#1c3a1a', '#224220', '#2a4c26', '#325a2c'], face: 'trunks', cliffC: ['#4a3c2c', '#5a4a36', '#6a5840', '#54442f'] },
    cave:   { floor: ['#524a43', '#5a514a', '#625850', '#6a6058'], patch: ['#433c36', '#4a423b'], patchT: 0.7,
              top: ['#221d19', '#29231e', '#302923', '#372f28'], rocks: ['#16120f', '#3a322b', '#4e443a'], face: 'strata', faceC: ['#3e352e', '#4a4038', '#554a40', '#5e5246'] },
    tomb:   { floor: ['#4e4e58', '#55555f', '#5c5c66', '#63636d'], patch: ['#464650', '#4c4c55'], patchT: 0.74,
              top: ['#18181e', '#1d1d24', '#22222a', '#272730'], face: 'bricks', faceC: ['#34343e', '#3c3c46', '#44444f'], flag: 1 },
    desert: { floor: ['#c4a262', '#cbaa6a', '#d2b272', '#d9ba7a'], patch: ['#b8965a', '#bf9d60'], patchT: 0.72,
              top: ['#5a3e20', '#644626', '#6e4e2c', '#785632'], rocks: ['#3a2412', '#86623a', '#a07848'], face: 'strata', faceC: ['#8a6236', '#9a7040', '#a87a48', '#b4864f'] },
    ice:    { floor: ['#c6d4e2', '#ced9e6', '#d6e0eb', '#dee6ef'], patch: ['#9cc0dc', '#a8c8e2', '#b4d0e8'], patchT: 0.69,
              top: ['#243452', '#2a3c5c', '#314466', '#384c70'], rocks: ['#141c30', '#3a4c6e', '#56709a', '#e2eaf4'], face: 'ice', faceC: ['#4a6898', '#5a7aa8', '#6a8cb8', '#7c9cc4'] },
    hell:   { floor: ['#36201d', '#3e2420', '#462822', '#4e2c25'], patch: ['#2a1816', '#301a18'], patchT: 0.7,
              top: ['#140806', '#1a0a08', '#200c0a', '#260f0c'], face: 'bricks', faceC: ['#2a1210', '#341614', '#3e1a17'], flag: 1, lava: 1 },
    crypt:  { floor: ['#34303a', '#38343e', '#3c3842', '#403c46'], patch: ['#2c2832', '#302c36', '#4a4450'], patchT: 0.72,
              top: ['#0e0c12', '#121016', '#16141a', '#1a181e'], face: 'bricks', faceC: ['#26222c', '#2c2832', '#322e38'], flag: 1 },
    town:   { floor: ['#4e6c36', '#55743c', '#5c7c42', '#638448'], patch: ['#74603f', '#7e6845', '#88704b'], patchT: 2,
              top: ['#1c3a1a', '#224220', '#2a4c26', '#325a2c'], face: 'logs' }
  };
  var BY_NAME = { '荒野': 'forest', '洞窟': 'cave', '古墓': 'tomb', '沙漠': 'desert', '冰原': 'ice', '煉獄': 'hell', '營地': 'town', '死亡迷宮': 'crypt' };

  // ---- 高大物件：32×40 像素，底部中心在 (16, 37) 對齊格子底部 ----
  var propCache = {};
  S.propImg = function (kind, v) {
    var key = kind + v;
    if (propCache[key]) return propCache[key];
    var c = document.createElement('canvas'); c.width = 32; c.height = 40;
    var g = c.getContext('2d');
    function r(x, y, w, h, col) { g.fillStyle = col; g.fillRect(x, y, w, h); }
    function circ(x, y, rr, col) { g.fillStyle = col; g.beginPath(); g.arc(x, y, rr, 0, 6.283); g.fill(); }
    function tri(cx, top, bot, half, col) { g.fillStyle = col; g.beginPath(); g.moveTo(cx, top); g.lineTo(cx + half, bot); g.lineTo(cx - half, bot); g.closePath(); g.fill(); }
    var j = (v % 2) * 2 - 1;
    if (kind === 'oak') {
      r(14, 22, 5, 15, '#3a2414'); r(14, 22, 2, 15, '#5a3a20'); r(12, 35, 9, 2, '#2e1c10');
      circ(16 + j, 15, 13, '#14280f'); circ(10, 17, 8, '#14280f'); circ(23, 17, 8, '#14280f');
      circ(16 + j, 14, 12, '#2a4c22'); circ(10, 16, 7, '#2a4c22'); circ(23, 16, 7, '#2a4c22');
      circ(13 + j, 11, 7, '#3e6a30'); circ(21, 13, 5, '#3e6a30'); circ(11, 9, 3, '#5a8a44'); circ(19, 8, 2, '#5a8a44');
    } else if (kind === 'pine' || kind === 'snowpine') {
      r(14, 28, 4, 9, '#3a2414');
      var gc = ['#16301a', '#20402a', '#2c5236'];
      for (var k = 0; k < 3; k++) { tri(16, 2 + k * 8, 18 + k * 7, 7 + k * 3, '#0e2012'); tri(16, 3 + k * 8, 17 + k * 7, 6 + k * 3, gc[k]); tri(14, 5 + k * 8, 16 + k * 7, 3 + k, '#3a6a44'); }
      if (kind === 'snowpine') for (k = 0; k < 3; k++) { tri(16, 3 + k * 8, 9 + k * 8, 3 + k, '#e2eaf2'); r(16 - 6 - k * 3, 16 + k * 7, 5, 1, '#d0dcea'); r(16 + 2 + k * 3, 16 + k * 7, 5, 1, '#d0dcea'); }
    } else if (kind === 'stalag' || kind === 'icespike' || kind === 'spike') {
      var cols = kind === 'stalag' ? ['#2a241e', '#5a5048', '#7a7064'] : kind === 'icespike' ? ['#3a5a88', '#8ab0d8', '#c8dcf0'] : ['#0c0606', '#2a1414', '#4a2420'];
      tri(16 + j * 2, 2 + v, 37, 8, cols[0]); tri(16 + j * 2, 4 + v, 36, 7, cols[1]); tri(14 + j * 2, 8 + v, 34, 3, cols[2]);
      tri(9, 20, 37, 4, cols[0]); tri(9, 21, 36, 3, cols[1]); tri(24, 24, 37, 4, cols[0]); tri(24, 25, 36, 3, cols[1]);
      if (kind === 'spike') { r(16 + j * 2, 14, 1, 18, '#c04010'); r(17 + j * 2, 20, 1, 6, '#e06a18'); }
    } else if (kind === 'column' || kind === 'pillar') {
      var pc = kind === 'column' ? ['#3a322a', '#5e5246', '#7a6c5c'] : ['#3a3a44', '#6a6a76', '#8a8a96'];
      r(9, 33, 14, 4, pc[0]); r(10, 31, 12, 3, pc[1]);
      r(11, 7, 10, 25, pc[0]); r(12, 7, 8, 25, pc[1]); r(12, 7, 3, 25, pc[2]);
      r(9, 3, 14, 5, pc[0]); r(10, 4, 12, 3, pc[2]);
      if (kind === 'pillar') { r(15, 14, 1, 6, pc[0]); r(16, 19, 1, 4, pc[0]); if (v > 1) { r(9, 2, 6, 3, pc[1]); } }
      else for (k = 0; k < 3; k++) r(11, 12 + k * 7, 10, 1, pc[0]);
    } else if (kind === 'statue') {
      r(8, 30, 16, 7, '#3a3a44'); r(9, 31, 14, 5, '#6a6a76');
      r(12, 16, 8, 14, '#5a5a66'); r(13, 16, 3, 14, '#7a7a86'); circ(16, 12, 4, '#6a6a76'); circ(15, 11, 2, '#8a8a96');
      r(9, 17, 3, 9, '#5a5a66'); r(20, 17, 3, 9, '#5a5a66'); r(22, 8, 2, 20, '#4a4a56');
    } else if (kind === 'tomb') {
      r(10, 33, 13, 4, '#3a3a44'); r(11, 16, 11, 18, '#4a4a56'); circ(16.5, 17, 5.5, '#4a4a56'); r(12, 16, 9, 17, '#6a6a76'); circ(16.5, 17, 4.5, '#6a6a76');
      r(15, 19, 3, 1, '#3a3a44'); r(16, 17, 1, 6, '#3a3a44'); r(13, 26, 7, 1, '#4a4a56');
    } else if (kind === 'spire') {
      var sc2 = ['#5a3e20', '#8a6236', '#a87a48', '#c09058'];
      g.fillStyle = sc2[0]; g.beginPath(); g.moveTo(8, 37); g.lineTo(11 + j, 6); g.lineTo(21 + j, 4); g.lineTo(25, 37); g.fill();
      g.fillStyle = sc2[2]; g.beginPath(); g.moveTo(10, 36); g.lineTo(12 + j, 7); g.lineTo(19 + j, 6); g.lineTo(22, 36); g.fill();
      for (k = 0; k < 6; k++) r(10, 9 + k * 5, 13, 1, sc2[1]);
      r(12 + j, 7, 4, 28, sc2[3]);
    } else if (kind === 'cactus') {
      r(13, 6, 7, 31, '#2a5a24'); r(14, 7, 5, 30, '#4a8a3a'); r(15, 7, 2, 30, '#6aa850');
      r(6, 14, 4, 10, '#2a5a24'); r(7, 15, 2, 9, '#4a8a3a'); r(6, 22, 8, 3, '#2a5a24');
      r(23, 10, 4, 12, '#2a5a24'); r(24, 11, 2, 11, '#4a8a3a'); r(19, 20, 7, 3, '#2a5a24');
      r(16, 4, 2, 2, '#e8c040');
    } else if (kind === 'palm') {
      for (k = 0; k < 9; k++) r(15 + Math.round(Math.sin(k * 0.35) * 3 * j), 12 + k * 3, 4, 3, k % 2 ? '#6a4a24' : '#8a6234');
      var fr = [[-12, 4], [-8, -2], [0, -4], [8, -2], [12, 4]];
      fr.forEach(function (f) { g.strokeStyle = '#2a5a24'; g.lineWidth = 3; g.beginPath(); g.moveTo(16, 12); g.quadraticCurveTo(16 + f[0] * 0.6, 4 + f[1], 16 + f[0], 12 + f[1] + 4); g.stroke(); g.strokeStyle = '#4a8a3a'; g.lineWidth = 1; g.stroke(); });
    } else if (kind === 'bonepile') {
      circ(16, 32, 9, '#8a8270'); circ(16, 30, 7, '#b8b09c'); circ(16, 22, 5, '#c8c0ac'); r(14, 21, 2, 2, '#302010'); r(18, 21, 2, 2, '#302010'); r(15, 25, 3, 1, '#706858');
      r(7, 30, 18, 2, '#d8d0bc'); r(10, 26, 2, 8, '#d8d0bc'); r(21, 27, 2, 7, '#d8d0bc');
    } else if (kind === 'brazier') {
      r(15, 20, 3, 16, '#3a3a40'); r(11, 34, 11, 3, '#2a2a30'); r(9, 14, 15, 6, '#4a4a52'); r(10, 14, 13, 2, '#6a6a74');
      r(12, 10, 9, 4, '#c04010'); r(13, 7, 7, 4, '#e06a18'); r(15, 4, 3, 4, '#f0a030');
    }
    return (propCache[key] = c);
  };

  S.bakeLevel = function (L) {
    if (L.bake) return L.bake;
    var sty = STY[BY_NAME[L.theme.name]] || STY.cave, key = BY_NAME[L.theme.name] || 'cave';
    var W = L.w, H = L.h, cv = document.createElement('canvas');
    cv.width = W * P; cv.height = H * P;
    var g = cv.getContext('2d');
    var img = g.createImageData(cv.width, cv.height), D = img.data;
    var fl = sty.floor.map(hex), pa = sty.patch.map(hex), tp = sty.top.map(hex);
    var seed = L.bakeSeed || (L.floor || 0) * 13 + (L.diff || 0) * 7 + 3;
    var HG = L.hgt;
    function hgt(x, y) { return HG && x >= 0 && y >= 0 && x < W && y < H ? HG[y * W + x] : 0; }
    function wall(x, y) { return x < 0 || y < 0 || x >= W || y >= H || L.tiles[y * W + x] === 1; }
    // 營地：地面種類 (草地 / 泥土路 / 石板)
    function townG(x, y) { return key === 'town' && S.townGround ? S.townGround(x, y) : 0; }
    // 煉獄：遠離地面的牆格是岩漿
    var deep = new Uint8Array(W * H);
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
      if (!wall(x, y)) continue;
      var d = 1;
      for (var yy = -2; yy <= 2 && d; yy++) for (var xx = -2; xx <= 2; xx++) if (!wall(x + xx, y + yy)) { d = 0; break; }
      deep[y * W + x] = d;
    }

    // 雜訊查表：格點的雜湊值和每一欄/列的平滑係數先算好 (結果和 vnoise 完全一樣，快很多)
    var CW = cv.width, CH = cv.height, vnc = {};
    function VN(sc, k) {
      var id = sc + ':' + k; if (vnc[id]) return vnc[id];
      var gw = Math.floor((CW - 1) / sc) + 2, gh = Math.floor((CH - 1) / sc) + 2, tab = new Float64Array(gw * gh), i, j;
      for (j = 0; j < gh; j++) for (i = 0; i < gw; i++) tab[j * gw + i] = h3(i, j, k);
      var gxs = new Int32Array(CW), fxs = new Float64Array(CW), gys = new Int32Array(CH), fys = new Float64Array(CH);
      for (i = 0; i < CW; i++) { gxs[i] = Math.floor(i / sc); fxs[i] = sm(i / sc - gxs[i]); }
      for (j = 0; j < CH; j++) { gys[j] = Math.floor(j / sc); fys[j] = sm(j / sc - gys[j]); }
      return (vnc[id] = function (x, y) {
        var o = gys[y] * gw + gxs[x], fx = fxs[x], fy = fys[y], a = tab[o], b = tab[o + 1], c = tab[o + gw], d = tab[o + gw + 1];
        return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
      });
    }
    var n22 = VN(22, seed), n7 = VN(7, seed + 1), n40 = VN(40, seed + 3), n9 = VN(9, seed + 4);
    var n5 = sty.lava && VN(5, seed + 9), n10 = sty.lava && VN(10, seed + 5), n4 = sty.lava && VN(4, seed + 6);
    function nd(xx, yy) { return xx < 0 || yy < 0 || xx >= W || yy >= H || !deep[yy * W + xx]; }
    // ---- 1. 逐像素的底色 ----
    for (var py = 0; py < cv.height; py++) for (var px = 0; px < cv.width; px++) {
      var tx = px >> 4, ty = py >> 4, o = (py * cv.width + px) * 4, c;
      var n = n22(px, py) * 0.55 + n7(px, py) * 0.3 + h3(px, py, seed + 2) * 0.15;
      if (wall(tx, ty)) {
        var lavaHere = sty.lava && deep[ty * W + tx];
        if (lavaHere) {   // 岩岸：靠近一般牆的地方用雜訊切成不規則邊
          var u0 = px & 15, v0 = py & 15, ed = 99;
          if (nd(tx - 1, ty)) ed = Math.min(ed, u0); if (nd(tx + 1, ty)) ed = Math.min(ed, 15 - u0);
          if (nd(tx, ty - 1)) ed = Math.min(ed, v0); if (nd(tx, ty + 1)) ed = Math.min(ed, 15 - v0);
          if (ed < 3 + n5(px, py) * 12) lavaHere = false;
        }
        if (lavaHere) {
          var lv = n10(px, py) * 0.7 + n4(px, py) * 0.3;
          c = lv > 0.74 ? [230, 110, 30] : lv > 0.66 ? [176, 56, 16] : lv > 0.6 ? [110, 28, 12] : lv > 0.4 ? [44, 14, 10] : [32, 10, 8];
        } else c = tp[Math.min(tp.length - 1, Math.floor(n * tp.length))];
      } else {
        var pn = n40(px, py) + n9(px, py) * 0.15;
        var tg = key === 'town' ? townG(px / 16, py / 16) : 0;
        if (tg === 2) {                                         // 石板：錯開的小石塊，有縫
          var crow = Math.floor(py / 5), ccx = px + (crow % 2) * 3, cu = ccx % 6, cvv = py % 5;
          if (cu === 0 || cvv === 0) c = [84, 78, 70];
          else {
            c = [[138, 130, 116], [146, 138, 122], [128, 121, 108], [150, 141, 124]][Math.floor(h3(Math.floor(ccx / 6), crow, seed + 11) * 4)];
            if (cvv === 1 || cu === 1) c = [c[0] * 1.07, c[1] * 1.07, c[2] * 1.07]; else if (cvv === 4) c = [c[0] * 0.88, c[1] * 0.88, c[2] * 0.88];
          }
        } else if (tg === 1) pn = 9;
        if (tg === 2) { /* 已經決定 */ }
        else if (pn > sty.patchT) c = pa[Math.min(pa.length - 1, Math.floor(((n * 1.3) % 1) * pa.length))];
        else c = fl[Math.min(fl.length - 1, Math.floor(n * fl.length))];
      }
      // 高的地方亮、低的地方暗
      var shade = HG && !wall(tx, ty) ? 0.8 + HG[ty * W + tx] * 0.15 : 1;
      D[o] = c[0] * shade; D[o + 1] = c[1] * shade; D[o + 2] = c[2] * shade; D[o + 3] = 255;   // 這是 Uint8ClampedArray，超過 255 自動變 255
    }
    g.putImageData(img, 0, 0);

    function R(x, y, k) { return h3(x, y, seed * 31 + k); }
    function px1(X, Y, w, h, col, a) { if (a != null) g.globalAlpha = a; g.fillStyle = col; g.fillRect(X, Y, w, h); if (a != null) g.globalAlpha = 1; }

    // ---- 2. 地面細節 ----
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      if (wall(x, y)) continue;
      var X = x * P, Y = y * P, r = R(x, y, 1), r2 = R(x, y, 2), r3 = R(x, y, 3);
      var u = 2 + Math.floor(r2 * 11), v = 2 + Math.floor(r3 * 11);
      if (sty.flag) {                                          // 石板：每格分成大小石塊，有縫
        var grout = key === 'hell' ? '#1c0c0a' : '#3a3a44';
        px1(X, Y + 15, 16, 1, grout, 0.8); px1(X + 15, Y, 1, 16, grout, 0.8);
        if (r < 0.5) { px1(X, Y + 7, 16, 1, grout, 0.6); px1(X + (r2 < 0.5 ? 7 : 9), Y, 1, 7, grout, 0.6); }
        px1(X, Y, 15, 1, '#ffffff', 0.05);
        if (key === 'hell' && r3 < 0.35) {                    // 岩漿裂縫
          var cx = X + 2 + Math.floor(r * 10), cy = Y + 2 + Math.floor(r2 * 10);
          for (var s = 0; s < 6; s++) { px1(cx, cy, 1, 1, '#1a0806'); px1(cx, cy + 1, 1, 1, s % 2 ? '#c04010' : '#e06a18'); cx += R(x, y, 10 + s) < 0.5 ? 1 : 0; cy += 1; cx += R(x, y, 20 + s) < 0.3 ? -1 : 1; }
        }
        if (key === 'tomb' && r3 > 0.9) { px1(X + u, Y + v, 4, 1, '#2e2e36'); px1(X + u + 3, Y + v + 1, 1, 3, '#2e2e36'); }   // 裂縫
      }
      var tgt = townG(x + 0.5, y + 0.5);
      if (key === 'town' && tgt === 1) {                       // 泥土路：小石子、車轍
        for (var t = 0; t < 3; t++) if (R(x, y, 500 + t) < 0.5) { var qx = X + Math.floor(R(x, y, 510 + t) * 14), qy = Y + Math.floor(R(x, y, 520 + t) * 14); px1(qx, qy, 2, 1, '#9a8a6a'); px1(qx, qy + 1, 2, 1, '#5a4830'); }
        if (r2 > 0.7) px1(X + u, Y + v, 3, 1, '#62503a');
      }
      if ((key === 'forest' || key === 'town') && !tgt) {
        if (r < 0.55) for (t = 0; t < 3; t++) {        // 草叢
          var gx = X + Math.floor(R(x, y, 30 + t) * 13), gy = Y + 3 + Math.floor(R(x, y, 40 + t) * 11);
          if (key === 'town' && townG(gx / 16, gy / 16)) continue;
          px1(gx, gy, 1, 2, '#3e6a2c'); px1(gx + 1, gy - 1, 1, 3, key === 'town' ? '#6a9448' : '#76a852'); px1(gx + 2, gy, 1, 2, '#3e6a2c');
        }
        if (r2 > 0.86) { var fc = ['#e8d060', '#e07090', '#c090e0', '#f0a040'][Math.floor(r3 * 4)]; px1(X + u, Y + v, 1, 1, '#2e5a20'); px1(X + u - 1, Y + v - 1, 1, 1, fc); px1(X + u + 1, Y + v - 1, 1, 1, fc); px1(X + u, Y + v - 2, 1, 1, fc); px1(X + u, Y + v - 1, 1, 1, '#f8e8a0'); }
        if (r3 > 0.93 && key !== 'town') { px1(X + u, Y + v, 3, 2, '#8a8a80'); px1(X + u, Y + v + 2, 3, 1, '#4a4a40'); px1(X + u, Y + v, 1, 1, '#b0b0a4'); }
      }
      if (key === 'cave') {
        for (t = 0; t < 4; t++) px1(X + Math.floor(R(x, y, 50 + t) * 15), Y + Math.floor(R(x, y, 60 + t) * 15), 1, 1, R(x, y, 70 + t) < 0.5 ? '#3e3732' : '#7a7066');
        if (r > 0.9) { px1(X + u, Y + v - 4, 2, 5, '#6e6258'); px1(X + u - 1, Y + v - 1, 4, 2, '#5a5048'); px1(X + u, Y + v - 4, 1, 4, '#8a7e72'); px1(X + u - 1, Y + v + 1, 5, 1, '#2a2420', 0.6); }   // 石筍
        else if (r > 0.8) { px1(X + u, Y + v, 4, 3, '#4a423c'); px1(X + u, Y + v, 3, 1, '#7a7066'); px1(X + u, Y + v + 3, 4, 1, '#2a2420', 0.6); }
        if (r2 > 0.95) { px1(X + 3, Y + 6, 8, 4, '#3a4450'); px1(X + 4, Y + 7, 5, 1, '#5a6878'); }     // 積水
      }
      if (key === 'desert') {
        for (t = 0; t < 3; t++) { var ry = Y + 3 + t * 5 + Math.floor(R(x, y, 80) * 2); for (var k2 = 0; k2 < 16; k2++) if (Math.sin((X + k2) * 0.4 + y) > 0.55) px1(X + k2, ry + Math.round(Math.sin((X + k2) * 0.2) * 1), 1, 1, '#b08e52', 0.7); }
        if (r > 0.94) { px1(X + u, Y + v - 6, 2, 8, '#4a8a3a'); px1(X + u - 2, Y + v - 4, 2, 3, '#4a8a3a'); px1(X + u + 2, Y + v - 5, 2, 3, '#4a8a3a'); px1(X + u, Y + v - 6, 1, 8, '#6aa850'); px1(X + u - 2, Y + v + 2, 6, 1, '#8a6a3a', 0.6); }  // 仙人掌
        else if (r > 0.86) { px1(X + u, Y + v, 1, 3, '#7a5a30'); px1(X + u - 2, Y + v - 2, 1, 3, '#7a5a30'); px1(X + u + 2, Y + v - 1, 1, 3, '#7a5a30'); px1(X + u - 1, Y + v - 1, 3, 1, '#6a4a24'); }   // 枯枝
        else if (r > 0.82) { px1(X + u, Y + v, 5, 1, '#e0d4b8'); px1(X + u + 1, Y + v - 1, 1, 3, '#e0d4b8'); px1(X + u + 3, Y + v - 1, 1, 3, '#e0d4b8'); }   // 骨頭
        if (r2 > 0.9) { px1(X + u, Y + v, 3, 2, '#9a7a4a'); px1(X + u, Y + v + 2, 3, 1, '#6a5030'); }
      }
      if (key === 'ice') {
        if (r < 0.3) { var ix = X + u, iy = Y + v; for (t = 0; t < 5; t++) { px1(ix, iy, 1, 1, '#8aaccc'); ix += R(x, y, 90 + t) < 0.5 ? 1 : -1; iy += R(x, y, 95 + t) < 0.6 ? 1 : 0; ix += 1; } }   // 冰裂
        if (r2 > 0.8) px1(X + u, Y + v, 2, 1, '#f4f8fc');
        if (r3 > 0.93) { px1(X + u, Y + v, 4, 3, '#5a6a80'); px1(X + u, Y + v, 4, 1, '#eef4fa'); px1(X + u, Y + v + 3, 4, 1, '#8aa0bc', 0.6); }   // 雪中石頭
      }
      if (key === 'tomb') {
        if (r > 0.93) { px1(X + u, Y + v, 4, 3, '#c8c2ac'); px1(X + u + 1, Y + v + 1, 1, 1, '#2a2a30'); px1(X + u + 2, Y + v + 1, 1, 1, '#2a2a30'); px1(X + u + 1, Y + v + 3, 2, 1, '#a8a290'); }  // 頭骨
        else if (r > 0.86) { px1(X + u, Y + v, 6, 1, '#b8b29c'); px1(X + u + 1, Y + v + 2, 5, 1, '#a8a290'); }    // 骨頭
        else if (r > 0.82) { px1(X + u, Y + v - 3, 4, 5, '#6a4a30'); px1(X + u - 1, Y + v - 1, 6, 2, '#7a5838'); px1(X + u, Y + v - 4, 4, 1, '#4a3420'); px1(X + u - 1, Y + v + 2, 6, 1, '#1c1c22', 0.6); }  // 陶甕
      }
      if (key === 'hell') {
        if (r2 > 0.85) px1(X + u, Y + v, 1, 1, '#f08030');
        if (r > 0.94) { px1(X + u, Y + v, 4, 3, '#a89a88'); px1(X + u + 1, Y + v + 1, 1, 1, '#300a08'); px1(X + u + 2, Y + v + 1, 1, 1, '#300a08'); }
      }
    }

    // ---- 3. 牆：立面、邊緣，靠牆地面的陰影 ----
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      X = x * P; Y = y * P; r = R(x, y, 5);
      if (!wall(x, y)) {
        if (wall(x, y - 1)) { px1(X, Y, 16, 1, '#000', 0.4); px1(X, Y + 1, 16, 1, '#000', 0.28); px1(X, Y + 2, 16, 1, '#000', 0.16); px1(X, Y + 3, 16, 1, '#000', 0.07); }
        if (wall(x - 1, y)) { px1(X, Y, 1, 16, '#000', 0.3); px1(X + 1, Y, 1, 16, '#000', 0.12); }
        if (wall(x + 1, y)) { px1(X + 15, Y, 1, 16, '#000', 0.25); }
        continue;
      }
      if (sty.lava && deep[y * W + x]) continue;
      var faceDown = !wall(x, y + 1);
      // 牆頂紋理
      if (key === 'forest' || key === 'town') {
        for (t = 0; t < 3; t++) {                            // 樹冠：一團團葉子
          var bx = X + 3 + Math.floor(R(x, y, 100 + t) * 10), by = Y + 3 + Math.floor(R(x, y, 110 + t) * (faceDown ? 4 : 10)), br = 3 + Math.floor(R(x, y, 120 + t) * 3);
          g.fillStyle = '#1a3418'; g.beginPath(); g.arc(bx, by + 1, br, 0, 6.283); g.fill();
          g.fillStyle = '#2e5428'; g.beginPath(); g.arc(bx, by, br, 0, 6.283); g.fill();
          g.fillStyle = '#3e6a32'; g.beginPath(); g.arc(bx - 1, by - 1, br - 1.5, 0, 6.283); g.fill();
          px1(bx - 2, by - 2, 1, 1, '#5a8a44');
        }
      } else if (sty.rocks) {
        // 岩石堆：一顆顆石頭，有亮面和陰影 (冰原的石頭頂上有積雪)
        var rk = sty.rocks;
        for (t = 0; t < 3; t++) {
          var rx = X + 3 + Math.floor(R(x, y, 300 + t) * 10), ry2 = Y + 3 + Math.floor(R(x, y, 310 + t) * (faceDown ? 4 : 10)), rr = 2.5 + R(x, y, 320 + t) * 2.5;
          g.fillStyle = rk[0]; g.beginPath(); g.ellipse(rx + 1, ry2 + 1.5, rr + 0.5, rr * 0.8, 0, 0, 6.283); g.fill();
          g.fillStyle = rk[1]; g.beginPath(); g.ellipse(rx, ry2, rr, rr * 0.8, 0, 0, 6.283); g.fill();
          g.fillStyle = rk[2]; g.beginPath(); g.ellipse(rx - 0.8, ry2 - 0.8, rr * 0.6, rr * 0.45, 0, 0, 6.283); g.fill();
          if (rk[3]) { g.fillStyle = rk[3]; g.beginPath(); g.ellipse(rx - 0.5, ry2 - rr * 0.35, rr * 0.8, rr * 0.4, 0, 3.3, 6.1); g.fill(); }
          else px1(Math.round(rx - rr * 0.5), Math.round(ry2 - rr * 0.5), 1, 1, '#ffffff', 0.25);
        }
      } else {
        if (r < 0.5) { var cx2 = X + 2 + Math.floor(R(x, y, 7) * 10), cy2 = Y + 2 + Math.floor(R(x, y, 8) * 5); for (t = 0; t < 4; t++) { px1(cx2, cy2, 1, 1, '#000', 0.35); cx2 += 1; cy2 += R(x, y, 130 + t) < 0.5 ? 1 : 0; } }
        if (key === 'ice' && false) { px1(X + 2, Y + 1, 9, 2, '#dce6f0'); px1(X + 4, Y, 5, 1, '#eef4fa'); px1(X + 2, Y + 3, 9, 1, '#8aa0bc', 0.5); }   // 積雪
        if (key === 'desert' && false) px1(X + 3, Y + 2, 6, 1, '#a07a46', 0.7);
      }
      // 牆頂邊緣 (亮邊)
      if (!wall(x, y - 1)) { px1(X, Y, 16, 1, '#000', 0.5); px1(X, Y + 1, 16, 1, '#ffffff', 0.08); }
      if (!wall(x - 1, y)) { px1(X, Y, 1, 16, '#000', 0.5); px1(X + 1, Y, 1, 16, '#ffffff', 0.06); }
      if (!wall(x + 1, y)) { px1(X + 15, Y, 1, 16, '#000', 0.5); }
      if (!faceDown) continue;
      // 立面：牆格的下 10 像素
      var FY = Y + 6, fh = 10;
      if (sty.face === 'trunks') {
        px1(X, FY, 16, fh, '#16280f');
        for (var tr = 0; tr < 3; tr++) {
          var tx2 = X + 1 + tr * 5 + Math.floor(R(x, y, 140 + tr) * 2);
          px1(tx2, FY, 3, fh, '#4a3020'); px1(tx2, FY, 1, fh, '#6a4830'); px1(tx2 + 2, FY, 1, fh, '#2e1c12');
          px1(tx2 + 1, FY + 3 + Math.floor(R(x, y, 150 + tr) * 4), 1, 1, '#2e1c12');
        }
        px1(X, FY, 16, 2, '#1a3418', 0.85);
        for (t = 0; t < 5; t++) { var gx2 = X + Math.floor(R(x, y, 160 + t) * 15); px1(gx2, Y + 13, 1, 3, '#3e6a2c'); px1(gx2 + 1, Y + 14, 1, 2, '#5a8a40'); }
      } else if (sty.face === 'strata' || sty.face === 'ice') {
        var fc2 = sty.faceC.map(function (c) { return c; });
        for (var row = 0; row < fh; row++) {
          var band = Math.floor((row + Math.floor(R(x, y, 170) * 2)) / 3) % fc2.length;
          px1(X, FY + row, 16, 1, fc2[sty.face === 'ice' ? (fc2.length - 1 - Math.min(fc2.length - 1, row >> 2)) : band]);
        }
        if (sty.face === 'strata') {
          for (t = 0; t < 2; t++) { var fx2 = X + 2 + Math.floor(R(x, y, 180 + t) * 12); px1(fx2, FY + 1, 1, fh - 2, '#000', 0.3); px1(fx2 + 1, FY + 1, 1, fh - 3, '#ffffff', 0.08); }
          px1(X, FY, 16, 1, '#ffffff', 0.12);
        } else {
          for (t = 0; t < 3; t++) { var fx3 = X + 1 + Math.floor(R(x, y, 190 + t) * 14); px1(fx3, FY + 1, 1, fh - 3, '#a8c4e0', 0.6); }
          for (t = 0; t < 4; t++) px1(X + 1 + t * 4 + Math.floor(R(x, y, 200 + t) * 2), FY + fh - 1, 2, 2 + Math.floor(R(x, y, 210 + t) * 3), '#8aaccc');   // 冰柱
          px1(X, FY, 16, 2, '#dce6f0');
        }
      } else if (sty.face === 'bricks') {
        var bc = sty.faceC, mort = key === 'hell' ? '#0c0404' : '#16161c';
        px1(X, FY, 16, fh, mort);
        for (row = 0; row < 3; row++) {
          var off = (row + y) % 2 ? 4 : 0;
          for (var col = -1; col < 3; col++) {
            var bx2 = X + col * 8 + off, bw2 = 7;
            var x0 = Math.max(X, bx2), x1 = Math.min(X + 16, bx2 + bw2);
            if (x1 <= x0) continue;
            var bcol = bc[Math.floor(R(x * 3 + col, y * 3 + row, 220) * bc.length)];
            px1(x0, FY + row * 3 + 1, x1 - x0, 2, bcol);
            px1(x0, FY + row * 3 + 1, x1 - x0, 1, '#ffffff', 0.07);
          }
        }
        if (key === 'hell' && r < 0.25) { var lx = X + 3 + Math.floor(R(x, y, 230) * 10); px1(lx, FY + 2, 1, fh - 2, '#c04010'); px1(lx, FY + fh - 1, 2, 1, '#e06a18'); }   // 岩漿滲出
        if (key === 'tomb' && r < 0.08) { px1(X + 6, FY + 2, 4, 5, '#5a3a20'); px1(X + 7, FY, 2, 2, '#e0a040'); px1(X + 7, FY + 1, 2, 1, '#c06020'); }   // 燭台
        if (key === 'tomb' && r > 0.9) { px1(X + 5, FY + 1, 6, 8, '#5a2020'); px1(X + 6, FY + 2, 4, 1, '#c0a040'); px1(X + 7, FY + 4, 2, 2, '#c0a040'); }  // 布幔
        px1(X, FY, 16, 1, '#000', 0.5);
      } else if (sty.face === 'logs') {
        px1(X, FY - 2, 16, fh + 2, '#2a1a0c');
        for (var lg = 0; lg < 4; lg++) {
          var lx2 = X + lg * 4;
          px1(lx2, FY - 1, 3, fh + 1, '#7a5430'); px1(lx2, FY - 1, 1, fh + 1, '#9a6c40'); px1(lx2 + 2, FY - 1, 1, fh + 1, '#4a3018');
          px1(lx2 + 1, FY - 3, 1, 2, '#7a5430');                 // 尖頭
        }
        px1(X, FY + 3, 16, 1, '#3a2410'); px1(X, FY + 7, 16, 1, '#3a2410');
      }
      px1(X, Y + 15, 16, 1, '#000', 0.45);
    }

    // ---- 3b. 峭壁、石階、高大物件的影子 ----
    var CL = sty.cliffC || sty.faceC || ['#4a3c2c', '#5a4a36', '#6a5840', '#7a6848'];
    var brick = sty.face === 'bricks', icy = sty.face === 'ice';
    function lower(x, y, h) { return x >= 0 && y >= 0 && x < W && y < H && L.tiles[y * W + x] !== 1 && hgt(x, y) < h; }
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      var ti = L.tiles[y * W + x];
      X = x * P; Y = y * P;
      if (ti === 0 || ti === 3 || ti === 5) {      // 峭壁下方的陰影
        if (y > 0 && L.tiles[(y - 1) * W + x] === 2 && (hgt(x, y - 1) > hgt(x, y) || (L.faceLow && L.faceLow[(y - 1) * W + x]))) { px1(X, Y, 16, 1, '#000', 0.45); px1(X, Y + 1, 16, 1, '#000', 0.32); px1(X, Y + 2, 16, 2, '#000', 0.2); px1(X, Y + 4, 16, 2, '#000', 0.08); }
        if (x > 0 && L.tiles[y * W + x - 1] === 2 && hgt(x - 1, y) > hgt(x, y)) px1(X, Y, 3, 16, '#000', 0.22);
      }
      if (ti === 3 && !L.town) { g.fillStyle = 'rgba(0,0,0,0.32)'; g.beginPath(); g.ellipse(X + 9, Y + 13, 8, 3, 0, 0, 6.283); g.fill(); }
      if (ti === 2) {
        var hh = hgt(x, y), r5 = R(x, y, 400);
        if (L.faceLow && L.faceLow[y * W + x]) {        // 兩格高岩壁的下半部
          for (var row3 = 0; row3 < 16; row3++) {
            var col3 = icy ? CL[0] : CL[(Math.floor((row3 + 11 + Math.floor(R(x, y - 1, 400) * 3)) / 3)) % CL.length];
            px1(X, Y + row3, 16, 1, col3);
          }
          if (brick) { for (row3 = 1; row3 < 16; row3 += 3) { px1(X, Y + row3, 16, 1, '#000', 0.35); for (var bx4 = ((row3 / 3 + x + 1) % 2) * 4; bx4 < 16; bx4 += 8) px1(X + bx4, Y + row3, 1, 3, '#000', 0.35); } }
          else for (t = 0; t < 3; t++) { var fx6 = X + 1 + Math.floor(R(x, y - 1, 410 + t) * 14); px1(fx6, Y, 1, 12, '#000', 0.28); px1(fx6 + 1, Y, 1, 11, '#ffffff', 0.07); }
          px1(X, Y, 16, 16, '#000', 0.12);
          px1(X, Y + 14, 16, 2, '#000', 0.45);
          if (icy) for (t = 0; t < 4; t++) px1(X + 1 + t * 4, Y + 14, 2, 2, '#8aaccc');
          if (L.tiles[y * W + x - 1] !== 2 && x > 0) px1(X, Y, 1, 16, '#000', 0.4);
          if (L.tiles[y * W + x + 1] !== 2 && x < W - 1) px1(X + 15, Y, 1, 16, '#000', 0.4);
          continue;
        }
        var dS = lower(x, y + 1, hh), dN = lower(x, y - 1, hh), dW = lower(x - 1, y, hh), dE = lower(x + 1, y, hh);
        if (dS) {                                   // 朝南的峭壁：畫出岩壁立面
          var top = hh - hgt(x, y + 1) >= 2 ? 2 : 5, fh2 = 16 - top;
          for (var row2 = 0; row2 < fh2; row2++) {
            var col2 = icy ? CL[Math.max(0, CL.length - 1 - (row2 >> 2))] : CL[(Math.floor((row2 + Math.floor(r5 * 3)) / 3)) % CL.length];
            px1(X, Y + top + row2, 16, 1, col2);
          }
          if (brick) { for (row2 = 0; row2 < fh2; row2 += 3) { px1(X, Y + top + row2, 16, 1, '#000', 0.35); for (var bx3 = ((row2 / 3 + x) % 2) * 4; bx3 < 16; bx3 += 8) px1(X + bx3, Y + top + row2, 1, 3, '#000', 0.35); } }
          else {
            for (t = 0; t < 3; t++) { var fx5 = X + 1 + Math.floor(R(x, y, 410 + t) * 14); px1(fx5, Y + top + 1, 1, fh2 - 2, '#000', 0.28); px1(fx5 + 1, Y + top + 1, 1, fh2 - 3, '#ffffff', 0.07); }
            if (icy) for (t = 0; t < 4; t++) px1(X + 1 + t * 4, Y + 15, 2, 1 + Math.floor(R(x, y, 420 + t) * 2), '#8aaccc');
          }
          px1(X, Y + top, 16, 1, '#ffffff', 0.18);      // 台地邊緣的亮邊
          px1(X, Y + top - 1, 16, 1, '#000', 0.25);
          if (!(L.faceLow && L.faceLow[(y + 1) * W + x])) px1(X, Y + 15, 16, 1, '#000', 0.4);
          if (key === 'forest' || key === 'town') for (t = 0; t < 4; t++) { var gx5 = X + Math.floor(R(x, y, 430 + t) * 15); px1(gx5, Y + top, 1, 2 + Math.floor(R(x, y, 440 + t) * 2), '#3e6a2c'); }
        }
        if (dN) { px1(X, Y, 16, 2, '#000', 0.35); px1(X, Y + 2, 16, 1, '#ffffff', 0.12); for (t = 0; t < 3; t++) px1(X + Math.floor(R(x, y, 450 + t) * 13), Y, 3, 2, CL[1]); }
        if (dW) { px1(X, Y, 2, 16, '#000', 0.35); px1(X + 2, Y, 1, 16, '#ffffff', 0.1); for (t = 0; t < 2; t++) px1(X, Y + Math.floor(R(x, y, 460 + t) * 13), 2, 3, CL[1]); }
        if (dE) { px1(X + 14, Y, 2, 16, '#000', 0.35); px1(X + 13, Y, 1, 16, '#000', 0.15); for (t = 0; t < 2; t++) px1(X + 14, Y + Math.floor(R(x, y, 470 + t) * 13), 2, 3, CL[1]); }
        if (!dS && !dN && !dW && !dE) px1(X + 3, Y + 3, 10, 10, CL[1], 0.5);
      }
      if (ti === 5) {                                 // 石階
        var vert = L.stairDir ? L.stairDir[y * W + x] : 1;
        var sc = [CL[CL.length - 1], CL[Math.max(0, CL.length - 2)]];
        if (vert) {
          for (var st2 = 0; st2 < 4; st2++) { px1(X + 1, Y + st2 * 4, 14, 4, sc[st2 % 2]); px1(X + 1, Y + st2 * 4, 14, 1, '#ffffff', 0.18); px1(X + 1, Y + st2 * 4 + 3, 14, 1, '#000', 0.3); }
          px1(X, Y, 1, 16, '#000', 0.5); px1(X + 15, Y, 1, 16, '#000', 0.5);
        } else {
          for (st2 = 0; st2 < 4; st2++) { px1(X + st2 * 4, Y + 1, 4, 14, sc[st2 % 2]); px1(X + st2 * 4, Y + 1, 1, 14, '#ffffff', 0.18); px1(X + st2 * 4 + 3, Y + 1, 1, 14, '#000', 0.3); }
          px1(X, Y, 16, 1, '#000', 0.5); px1(X, Y + 15, 16, 1, '#000', 0.5);
        }
      }
    }

    // ---- 4. 營地：柵欄、大門 (建築與裝飾是 L.props) ----
    if (key === 'town' && S.townBake) S.townBake(g, L, px1);
    L.bake = cv;
    return cv;
  };
})(window.Sango);

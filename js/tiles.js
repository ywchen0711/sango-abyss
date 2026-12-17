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
              top: ['#1c3a1a', '#224220', '#2a4c26', '#325a2c'], face: 'trunks' },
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
    town:   { floor: ['#5a7e40', '#628644', '#6a8e4a', '#729650'], patch: ['#7a6444', '#846c4a', '#8e744e'], patchT: 2,
              top: ['#3a2a18', '#42301c', '#4a3620', '#523c24'], face: 'logs' }
  };
  var BY_NAME = { '荒野': 'forest', '洞窟': 'cave', '古墓': 'tomb', '沙漠': 'desert', '冰原': 'ice', '煉獄': 'hell', '營地': 'town' };

  S.bakeLevel = function (L) {
    if (L.bake) return L.bake;
    var sty = STY[BY_NAME[L.theme.name]] || STY.cave, key = BY_NAME[L.theme.name] || 'cave';
    var W = L.w, H = L.h, cv = document.createElement('canvas');
    cv.width = W * P; cv.height = H * P;
    var g = cv.getContext('2d');
    var img = g.createImageData(cv.width, cv.height), D = img.data;
    var fl = sty.floor.map(hex), pa = sty.patch.map(hex), tp = sty.top.map(hex);
    var seed = (L.floor || 0) * 13 + (L.diff || 0) * 7 + 3;
    function wall(x, y) { return x < 0 || y < 0 || x >= W || y >= H || L.tiles[y * W + x] === 1; }
    // 營地：泥土小路
    function townPath(x, y) { return (Math.abs(y - 14) < 1.2 && x > 3 && x < 32) || (Math.abs(x - 18) < 1.2 && y > 3 && y < 23); }
    // 煉獄：遠離地面的牆格是岩漿
    var deep = new Uint8Array(W * H);
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
      if (!wall(x, y)) continue;
      var d = 1;
      for (var yy = -2; yy <= 2 && d; yy++) for (var xx = -2; xx <= 2; xx++) if (!wall(x + xx, y + yy)) { d = 0; break; }
      deep[y * W + x] = d;
    }

    // ---- 1. 逐像素的底色 ----
    for (var py = 0; py < cv.height; py++) for (var px = 0; px < cv.width; px++) {
      var tx = px >> 4, ty = py >> 4, o = (py * cv.width + px) * 4, c;
      var n = vnoise(px, py, 22, seed) * 0.55 + vnoise(px, py, 7, seed + 1) * 0.3 + h3(px, py, seed + 2) * 0.15;
      if (wall(tx, ty)) {
        var lavaHere = sty.lava && deep[ty * W + tx];
        if (lavaHere) {   // 岩岸：靠近一般牆的地方用雜訊切成不規則邊
          var u0 = px & 15, v0 = py & 15, ed = 99;
          function nd(xx, yy) { return xx < 0 || yy < 0 || xx >= W || yy >= H || !deep[yy * W + xx]; }
          if (nd(tx - 1, ty)) ed = Math.min(ed, u0); if (nd(tx + 1, ty)) ed = Math.min(ed, 15 - u0);
          if (nd(tx, ty - 1)) ed = Math.min(ed, v0); if (nd(tx, ty + 1)) ed = Math.min(ed, 15 - v0);
          if (ed < 3 + vnoise(px, py, 5, seed + 9) * 12) lavaHere = false;
        }
        if (lavaHere) {
          var lv = vnoise(px, py, 10, seed + 5) * 0.7 + vnoise(px, py, 4, seed + 6) * 0.3;
          c = lv > 0.74 ? [230, 110, 30] : lv > 0.66 ? [176, 56, 16] : lv > 0.6 ? [110, 28, 12] : lv > 0.4 ? [44, 14, 10] : [32, 10, 8];
        } else c = tp[Math.min(tp.length - 1, Math.floor(n * tp.length))];
      } else {
        var pn = vnoise(px, py, 40, seed + 3) + vnoise(px, py, 9, seed + 4) * 0.15;
        if (key === 'town' && townPath(tx + (px % 16) / 16, ty + (py % 16) / 16)) pn = 9;
        if (pn > sty.patchT) c = pa[Math.min(pa.length - 1, Math.floor(((n * 1.3) % 1) * pa.length))];
        else c = fl[Math.min(fl.length - 1, Math.floor(n * fl.length))];
      }
      D[o] = c[0]; D[o + 1] = c[1]; D[o + 2] = c[2]; D[o + 3] = 255;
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
      if (key === 'forest' || key === 'town') {
        if (r < 0.55) for (var t = 0; t < 3; t++) {        // 草叢
          var gx = X + Math.floor(R(x, y, 30 + t) * 13), gy = Y + 3 + Math.floor(R(x, y, 40 + t) * 11);
          px1(gx, gy, 1, 2, '#3e6a2c'); px1(gx + 1, gy - 1, 1, 3, '#76a852'); px1(gx + 2, gy, 1, 2, '#3e6a2c');
        }
        if (r2 > 0.86) { var fc = ['#e8d060', '#e07090', '#c090e0', '#f0a040'][Math.floor(r3 * 4)]; px1(X + u, Y + v, 1, 1, '#2e5a20'); px1(X + u - 1, Y + v - 1, 1, 1, fc); px1(X + u + 1, Y + v - 1, 1, 1, fc); px1(X + u, Y + v - 2, 1, 1, fc); px1(X + u, Y + v - 1, 1, 1, '#f8e8a0'); }
        if (r3 > 0.93) { px1(X + u, Y + v, 3, 2, '#8a8a80'); px1(X + u, Y + v + 2, 3, 1, '#4a4a40'); px1(X + u, Y + v, 1, 1, '#b0b0a4'); }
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
      if (key === 'forest') {
        for (t = 0; t < 3; t++) {                            // 樹冠：一團團葉子
          var bx = X + 3 + Math.floor(R(x, y, 100 + t) * 10), by = Y + 3 + Math.floor(R(x, y, 110 + t) * (faceDown ? 4 : 10)), br = 3 + Math.floor(R(x, y, 120 + t) * 3);
          g.fillStyle = '#1a3418'; g.beginPath(); g.arc(bx, by + 1, br, 0, 6.283); g.fill();
          g.fillStyle = '#2e5428'; g.beginPath(); g.arc(bx, by, br, 0, 6.283); g.fill();
          g.fillStyle = '#3e6a32'; g.beginPath(); g.arc(bx - 1, by - 1, br - 1.5, 0, 6.283); g.fill();
          px1(bx - 2, by - 2, 1, 1, '#5a8a44');
        }
      } else if (key === 'town') {
        // 營地外圍是木柵欄頂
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

    // ---- 4. 營地：帳篷、營火、木箱 ----
    if (key === 'town') {
      for (y = 3; y < H - 3; y++) for (x = 3; x < W - 3; x++) {
        if (!wall(x, y)) continue;
        X = x * P; Y = y * P;
        var cloth = ['#b08850', '#a06040', '#8a7a5a'][(x + y) % 3];
        for (var ty2 = 0; ty2 < 16; ty2++) { var w2 = 2 + ty2; px1(X + 8 - w2 / 2, Y - 2 + ty2, w2, 1, cloth); px1(X + 8 - w2 / 2, Y - 2 + ty2, 1, 1, '#000', 0.3); }
        px1(X + 6, Y + 6, 4, 8, '#2a1a0c'); px1(X + 7, Y - 3, 2, 2, '#5a3a20'); px1(X + 1, Y + 14, 14, 1, '#000', 0.4);
      }
      // 營火
      var fx4 = 14 * P + 8, fy4 = 12 * P + 8;
      for (t = 0; t < 8; t++) { var a = t / 8 * 6.283; px1(Math.round(fx4 + Math.cos(a) * 6) - 1, Math.round(fy4 + Math.sin(a) * 4) - 1, 3, 2, '#7a7a70'); }
      px1(fx4 - 4, fy4, 8, 2, '#5a3a20'); px1(fx4 - 2, fy4 - 2, 4, 3, '#e06a18'); px1(fx4 - 1, fy4 - 4, 2, 3, '#f0a030'); px1(fx4, fy4 - 5, 1, 2, '#f8d050');
      // 木箱、木桶
      [[12, 9], [24, 9], [12, 20], [23, 20], [30, 12]].forEach(function (p, i) {
        var X2 = p[0] * P + 4, Y2 = p[1] * P + 4;
        if (i % 2) { px1(X2, Y2, 8, 9, '#6a4424'); px1(X2, Y2 + 2, 8, 1, '#3a2410'); px1(X2, Y2 + 6, 8, 1, '#3a2410'); px1(X2 + 1, Y2, 1, 9, '#8a5c34'); }
        else { px1(X2, Y2, 9, 8, '#8a6034'); px1(X2, Y2, 9, 1, '#a87a48'); px1(X2, Y2 + 7, 9, 1, '#4a3018'); px1(X2 + 4, Y2, 1, 8, '#4a3018'); }
      });
    }
    L.bake = cv;
    return cv;
  };
})(window.Sango);

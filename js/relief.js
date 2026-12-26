/*
 * 天下行：走出營地東門就到大地圖。一串相連的地區 (往東一直走就到下一區)：前六區之後是世界奇景，
 * 地圖裡有真正的高低差：每格有高度 L.z (每層 = 半格)，萬里長城、階梯金字塔、石像島、巨石陣、
 * 四十層高的螺旋雪峰、火山。畫的時候一排一排由北往南畫，人物跟著排序，被高的地形擋住。
 * 高度差超過 1 層的相鄰格會變成峭壁 (tile 2：擋路不擋視線)，只能走坡道、石階上下。
 */
(function (S) {
  'use strict';
  var G = S.G;
  var E = 0.5;                       // 一層高度 = 半格
  var R = S.Relief = { E: E };

  // ======================= 地面材質 =======================
  var M = { grass: 0, dirt: 1, sand: 2, rock: 3, brick: 4, sandstone: 5, water: 6, snow: 7, lava: 8, slab: 9, ash: 10, step: 11, ice: 12, moor: 13, gold: 14,
            redrock: 15, sinter: 16, algaeY: 17, algaeO: 18, spring: 19, marble: 20, karst: 21, desert: 22, granite: 23, board: 24, hedge: 25,
            terrace: 26, travertine: 27, redstone: 28, savanna: 29, falls: 30 };
  function wet(m) { return m === M.water || m === M.lava || m === M.spring || m === M.falls; }
  R.M = M;
  // top: [底色, 雜色, 亮點]   face: [底色, 暗, 亮]
  var MAT = [
    { top: ['#5a8a40', '#527e3a', '#6e9e4c'], face: ['#6a4a2c', '#4a321c', '#7e5a38'], pat: 'soil' },
    { top: ['#8a7048', '#7e663f', '#9a8058'], face: ['#6a4a2c', '#4a321c', '#7e5a38'], pat: 'soil' },
    { top: ['#d8b878', '#ceae70', '#e6c88a'], face: ['#b08848', '#8a6838', '#c8a060'], pat: 'soil' },
    { top: ['#7a7068', '#6e665e', '#8a8078'], face: ['#5a524a', '#3a342e', '#6e665e'], pat: 'rock' },
    { top: ['#8a8478', '#7e786c', '#9a9488'], face: ['#7a7266', '#4a443c', '#968e80'], pat: 'brick' },
    { top: ['#d4b47a', '#c8a870', '#e2c48c'], face: ['#c09858', '#8a6a3a', '#dab878'], pat: 'block' },
    { top: ['#2a5a8a', '#285080', '#4a7aaa'], face: ['#1a3a5a', '#102a44', '#2a4a6a'], pat: 'water' },
    { top: ['#e4ecf4', '#d8e2ee', '#f6f9fc'], face: ['#7a8898', '#4a5868', '#98a6b4'], pat: 'rock' },
    { top: ['#d84a10', '#b83808', '#ffa030'], face: ['#4a1a10', '#2a0a06', '#6a2a14'], pat: 'rock' },
    { top: ['#8a8a84', '#80807a', '#9a9a94'], face: ['#6a6a64', '#44443e', '#7e7e78'], pat: 'block' },
    { top: ['#4a3430', '#42302c', '#5a3e38'], face: ['#2a1a16', '#1a0e0c', '#3a2420'], pat: 'rock' },
    { top: ['#9a9080', '#8a8070', '#b0a694'], face: ['#7a7060', '#4a4438', '#8e8474'], pat: 'step' },
    { top: ['#a8d0e8', '#9cc6e0', '#d0e8f6'], face: ['#6890b0', '#46708e', '#88b0cc'], pat: 'rock' },
    { top: ['#4e6a3c', '#466236', '#5e7a48'], face: ['#4a3a2a', '#2e2418', '#5a4834'], pat: 'soil' },
    { top: ['#e0b840', '#c89a28', '#fff0a0'], face: ['#a07818', '#705008', '#c89a28'], pat: 'block' },
    { top: ['#c4703e', '#b8663a', '#d68a54'], face: ['#b05a32', '#7a3a1e', '#d08048'], pat: 'strata' },      // 紅岩 (大峽谷)
    { top: ['#d8d2c0', '#ccc6b2', '#e4e0d2'], face: ['#b8b0a0', '#8a8274', '#cfc8b8'], pat: 'rock' },        // 矽華 (溫泉白地)
    { top: ['#d8b03a', '#c8a030', '#e8c458'], face: ['#a88028', '#7a5a18', '#c09838'], pat: 'soil' },        // 黃色菌毯
    { top: ['#c8642a', '#b85a24', '#d87838'], face: ['#9a4a1c', '#6a3010', '#b05a28'], pat: 'soil' },        // 橘色菌毯
    { top: ['#2a8ab8', '#2280b0', '#58aed4'], face: ['#1a5a7a', '#104a66', '#2a6a8a'], pat: 'water' },       // 溫泉水
    { top: ['#d4d0c6', '#c8c4ba', '#e2ded4'], face: ['#b4aea2', '#88827a', '#c8c2b6'], pat: 'block' },       // 漢白玉
    { top: ['#4a7a3a', '#426e34', '#5e8e48'], face: ['#8a8c80', '#5e6058', '#a4a698'], pat: 'karst' },       // 喀斯特石灰岩
    { top: ['#cdb48a', '#c2a87e', '#dac29a'], face: ['#b09060', '#86683e', '#c4a474'], pat: 'soil' },        // 沙漠土
    { top: ['#c0a47c', '#b49870', '#d0b48c'], face: ['#a88a62', '#7a6244', '#bc9e76'], pat: 'rock' },        // 花崗岩
    { top: ['#8a6a44', '#7a5c3a', '#a07e54'], face: ['#5a4028', '#3a2818', '#6e4e30'], pat: 'plank' },       // 木棧道
    { top: ['#3a6a2a', '#325e24', '#4e8238'], face: ['#2e5420', '#1e3a14', '#3e6a2c'], pat: 'hedge' },       // 樹籬
    { top: ['#5e8a3e', '#557e38', '#6e9a4a'], face: ['#7a766c', '#4e4a44', '#948f84'], pat: 'terrace' },     // 梯田 (石砌邊)
    { top: ['#c8b898', '#bcac8c', '#d8caac'], face: ['#b4a282', '#6a5c46', '#cab898'], pat: 'arcade' },      // 石灰華 (競技場的拱廊)
    { top: ['#a85a40', '#9c5238', '#b8694c'], face: ['#8a4632', '#5e2e20', '#a45840'], pat: 'block' },       // 紅砂岩
    { top: ['#b0a058', '#a49450', '#c0b06a'], face: ['#8a6a44', '#5e462c', '#9e7c52'], pat: 'soil' },        // 乾草原
    { top: ['#4a7a9a', '#3e6e8e', '#6a96b0'], face: ['#7a98ac', '#5a7a90', '#9ab4c4'], pat: 'curtain' }      // 瀑布頂的水 (側面是水簾)
  ];
  function h2(x, y, k) { var h = (x * 374761393 + y * 668265263 + k * 1442695041) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  var tcache = {};
  function canvas(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  // 地面 16×16
  function topTex(m, v) {
    var k = 't' + m + ':' + v; if (tcache[k]) return tcache[k];
    var c = canvas(16, 16), g = c.getContext('2d'), P = MAT[m], x, y;
    g.fillStyle = P.top[0]; g.fillRect(0, 0, 16, 16);
    for (y = 0; y < 16; y++) for (x = 0; x < 16; x++) {
      var r = h2(x + v * 17, y, m);
      if (r < 0.12) { g.fillStyle = P.top[1]; g.fillRect(x, y, 1, 1); } else if (r > 0.95) { g.fillStyle = P.top[2]; g.fillRect(x, y, 1, 1); }
    }
    g.fillStyle = P.top[1];
    if (P.pat === 'brick') { for (y = 0; y < 16; y += 4) { g.fillRect(0, y, 16, 1); for (x = (y / 4 % 2) * 4; x < 16; x += 8) g.fillRect(x, y, 1, 4); } }
    else if (P.pat === 'block') { g.fillRect(0, 0, 16, 1); g.fillRect(0, 8, 16, 1); g.fillRect(v % 2 ? 5 : 11, 0, 1, 8); g.fillRect(v % 2 ? 12 : 3, 8, 1, 8); }
    else if (P.pat === 'step') { for (y = 0; y < 16; y += 4) { g.fillStyle = P.face[1]; g.fillRect(0, y + 3, 16, 1); g.fillStyle = P.top[2]; g.fillRect(0, y, 16, 1); } }
    else if (P.pat === 'plank') { g.fillStyle = P.face[1]; for (y = 3; y < 16; y += 4) g.fillRect(0, y, 16, 1); g.fillRect(v % 2 ? 6 : 10, 0, 1, 3); g.fillRect(v % 2 ? 2 : 13, 8, 1, 3); }
    else if (P.pat === 'hedge' || P.pat === 'karst') { for (var hl = 0; hl < 6; hl++) { var hx = Math.floor(h2(v, hl, 21 + m) * 14), hy = Math.floor(h2(hl, v, 23 + m) * 14); g.fillStyle = P.top[1]; g.fillRect(hx, hy + 1, 3, 2); g.fillStyle = P.top[2]; g.fillRect(hx, hy, 2, 1); } }
    else if (P.pat === 'water') { g.fillStyle = P.top[2]; for (var w = 0; w < 3; w++) { var wx = Math.floor(h2(v, w, 3) * 10), wy = 2 + w * 5; g.fillRect(wx, wy, 4, 1); g.fillRect(wx + 4, wy - 1, 2, 1); } }
    else if (m === M.grass || m === M.moor) { for (var t = 0; t < 5; t++) { var tx = Math.floor(h2(v, t, 7) * 15), ty = Math.floor(h2(t, v, 9) * 14) + 1; g.fillStyle = P.top[2]; g.fillRect(tx, ty, 1, 2); g.fillStyle = P.top[1]; g.fillRect(tx + 1, ty + 1, 1, 1); } }
    else if (m === M.lava) { g.fillStyle = '#ffd060'; for (t = 0; t < 4; t++) g.fillRect(Math.floor(h2(v, t, 5) * 14), Math.floor(h2(t, v, 6) * 15), 2, 1); }
    return (tcache[k] = c);
  }
  // 峭壁的一層 16×8
  function faceTex(m, lv) {
    var P0 = MAT[m], k = 'f' + m + ':' + (P0.pat === 'strata' ? lv % 6 : lv & 1); if (tcache[k]) return tcache[k];
    var c = canvas(16, 8), g = c.getContext('2d'), P = MAT[m], x, y;
    g.fillStyle = P.face[0]; g.fillRect(0, 0, 16, 8);
    if (P.pat === 'strata') {                      // 一層一層不同顏色的岩層
      var BND = ['#b05a32', '#c87a46', '#9a4a28', '#d89a5c', '#a85634', '#bf6a3c'], bc = BND[lv % 6];
      g.fillStyle = bc; g.fillRect(0, 0, 16, 8);
      for (y = 0; y < 8; y++) for (x = 0; x < 16; x++) { var rs = h2(x, y + lv * 8, 77); if (rs < 0.12) { g.fillStyle = P.face[1]; g.fillRect(x, y, 1, 1); } else if (rs > 0.93) { g.fillStyle = P.face[2]; g.fillRect(x, y, 1, 1); } }
      g.fillStyle = 'rgba(60,20,8,0.35)'; g.fillRect(0, 7, 16, 1);
      if (lv % 3 === 0) { g.fillStyle = P.face[1]; g.fillRect((lv * 5) % 13, 0, 1, 7); }
      return (tcache[k] = c);
    }
    if (P.pat === 'karst' || P.pat === 'plank' || P.pat === 'hedge') {
      for (y = 0; y < 8; y++) for (x = 0; x < 16; x++) { var rk = h2(x, y + (lv & 1) * 8, m + 60); if (rk < 0.14) { g.fillStyle = P.face[1]; g.fillRect(x, y, 1, 1); } else if (rk > 0.92) { g.fillStyle = P.face[2]; g.fillRect(x, y, 1, 1); } }
      if (P.pat === 'karst') { g.fillStyle = P.face[1]; for (x = 1 + (lv & 1) * 2; x < 16; x += 4) g.fillRect(x, 0, 1, 6 + (x & 1) * 2); if (h2(lv, 3, m) < 0.4) { g.fillStyle = '#4e7a3a'; g.fillRect((lv * 7) % 12, 0, 3, 2); } }
      if (P.pat === 'plank') { g.fillStyle = P.face[1]; g.fillRect(0, 3, 16, 1); g.fillRect(0, 7, 16, 1); }
      return (tcache[k] = c);
    }
    if (P.pat === 'terrace') {                     // 梯田：亂石砌的牆
      for (y = 0; y < 8; y += 4) for (x = ((y >> 2) + lv) & 1 ? -3 : 0; x < 16; x += 6) { g.fillStyle = P.face[2]; g.fillRect(x + 1, y, 4, 1); g.fillStyle = P.face[1]; g.fillRect(x, y + 3, 6, 1); g.fillRect(x, y, 1, 4); }
      return (tcache[k] = c);
    }
    if (P.pat === 'arcade') {                      // 一層拱、一層柱：疊起來像競技場的拱廊
      g.fillStyle = P.face[2]; g.fillRect(0, 0, 16, 1);
      g.fillStyle = P.face[1];
      if (lv & 1) { g.fillRect(4, 3, 8, 5); g.fillRect(5, 2, 6, 1); g.fillRect(6, 1, 4, 1); }
      else { g.fillRect(4, 0, 8, 6); g.fillStyle = P.face[2]; g.fillRect(0, 7, 16, 1); }
      return (tcache[k] = c);
    }
    if (P.pat === 'curtain') {                     // 水簾：一條一條往下的水
      for (x = 0; x < 16; x++) { var cv = h2(x, lv & 1, 91); g.fillStyle = cv < 0.3 ? P.face[1] : cv > 0.8 ? P.face[2] : P.face[0]; g.fillRect(x, 0, 1, 8); }
      g.fillStyle = 'rgba(200,214,222,0.3)'; g.fillRect((lv * 5) % 14, 0, 1, 8); g.fillRect((lv * 11 + 7) % 14, 2, 1, 6);
      return (tcache[k] = c);
    }
    if (P.pat === 'brick') { g.fillStyle = P.face[1]; g.fillRect(0, 3, 16, 1); g.fillRect(0, 7, 16, 1); for (x = (lv & 1) * 4; x < 16; x += 8) { g.fillRect(x, 0, 1, 3); g.fillRect(x + 4, 4, 1, 3); } g.fillStyle = P.face[2]; g.fillRect(0, 0, 16, 1); }
    else if (P.pat === 'block') { g.fillStyle = P.face[1]; g.fillRect(0, 7, 16, 1); g.fillRect((lv & 1) ? 5 : 11, 0, 1, 7); g.fillStyle = P.face[2]; g.fillRect(0, 0, 16, 1); }
    else if (P.pat === 'step') { g.fillStyle = P.face[1]; g.fillRect(0, 3, 16, 1); g.fillRect(0, 7, 16, 1); g.fillStyle = P.top[2]; g.fillRect(0, 0, 16, 1); g.fillRect(0, 4, 16, 1); }
    else {
      for (y = 0; y < 8; y++) for (x = 0; x < 16; x++) { var r = h2(x, y + (lv & 1) * 8, m + 40); if (r < 0.18) { g.fillStyle = P.face[1]; g.fillRect(x, y, 1, 1); } else if (r > 0.9) { g.fillStyle = P.face[2]; g.fillRect(x, y, 1, 1); } }
      if (P.pat === 'rock') { g.fillStyle = P.face[1]; for (x = 2; x < 16; x += 5) g.fillRect(x + (lv & 1), 0, 1, 8); }
      if (P.pat === 'soil' && m !== M.sand) { g.fillStyle = '#2e1e10'; if (lv & 1) g.fillRect(3, 2, 1, 3); else g.fillRect(11, 4, 1, 2); }
    }
    return (tcache[k] = c);
  }
  // 牆頂的城垛
  function merlon() {
    if (tcache.merlon) return tcache.merlon;
    var c = canvas(16, 16), g = c.getContext('2d');
    g.fillStyle = '#7a7266'; g.fillRect(0, 8, 16, 8); g.fillRect(1, 2, 5, 6); g.fillRect(10, 2, 5, 6);
    g.fillStyle = '#a49c8e'; g.fillRect(1, 2, 5, 1); g.fillRect(10, 2, 5, 1); g.fillRect(0, 8, 1, 1); g.fillRect(6, 8, 4, 1);
    g.fillStyle = '#4a443c'; g.fillRect(0, 15, 16, 1); g.fillRect(5, 3, 1, 5); g.fillRect(14, 3, 1, 5); g.fillRect(0, 11, 16, 1);
    return (tcache.merlon = c);
  }

  // ======================= 地標的像素畫 =======================
  var LM = {
    // 摩艾石像：長臉、深眉、長鼻；頭上紅色帽子 (v=1)
    moai: { w: 1.6, ih: 3.4, foot: 1, draw: function (g, v) {
      function r(x, y, w, h, c) { g.fillStyle = c; g.fillRect(x, y, w, h); }
      r(6, 14, 14, 40, '#5a5650'); r(7, 14, 3, 40, '#74706a'); r(17, 14, 3, 40, '#423e3a');
      r(5, 20, 16, 4, '#423e3a'); r(5, 18, 16, 2, '#6a665e');               // 眉
      r(11, 24, 4, 14, '#6a665e'); r(10, 36, 6, 3, '#423e3a');               // 鼻
      r(8, 24, 3, 3, '#2a2724'); r(15, 24, 3, 3, '#2a2724');                 // 眼窩
      r(9, 41, 8, 2, '#2a2724'); r(8, 44, 10, 4, '#4e4a44');                 // 嘴、下巴
      r(3, 30, 3, 14, '#4e4a44'); r(20, 30, 3, 14, '#4e4a44');               // 耳
      r(6, 50, 14, 4, '#4e4a44'); r(4, 54, 18, 2, '#3a3632');
      if (v) { r(8, 7, 10, 7, '#a04a30'); r(9, 7, 8, 2, '#c06a48'); r(8, 13, 10, 1, '#6a2a18'); }
    } },
    sarsen: { w: 1.2, ih: 2.8, foot: 1, draw: function (g, v) {
      g.fillStyle = '#7e7a70'; g.fillRect(4, 6 + v, 12, 38 - v); g.fillStyle = '#9a968a'; g.fillRect(4, 6 + v, 3, 38 - v); g.fillStyle = '#5a564e'; g.fillRect(13, 6 + v, 3, 38 - v);
      g.fillStyle = '#6a8a50'; g.fillRect(5, 40, 4, 2); g.fillStyle = '#4a4640'; g.fillRect(2, 44, 16, 1);
    } },
    trilith: { w: 2.6, ih: 3.2, foot: 1, draw: function (g) {
      function r(x, y, w, h, c) { g.fillStyle = c; g.fillRect(x, y, w, h); }
      r(4, 14, 10, 37, '#7e7a70'); r(4, 14, 3, 37, '#9a968a'); r(28, 14, 10, 37, '#7e7a70'); r(35, 14, 3, 37, '#5a564e');
      r(1, 6, 40, 9, '#8a867a'); r(1, 6, 40, 2, '#a8a498'); r(1, 13, 40, 2, '#5a564e');
      r(2, 51, 38, 1, '#4a4640');
    } },
    sphinx: { w: 5, ih: 3.4, foot: 2, draw: function (g) {
      function r(x, y, w, h, c) { g.fillStyle = c; g.fillRect(x, y, w, h); }
      r(6, 30, 68, 22, '#c8a468'); r(6, 30, 68, 3, '#dcbc80'); r(6, 48, 68, 4, '#a08048');      // 身體
      r(2, 44, 18, 8, '#c8a468'); r(60, 44, 18, 8, '#c8a468'); r(2, 44, 18, 2, '#dcbc80'); r(60, 44, 18, 2, '#dcbc80');   // 前爪
      r(28, 6, 24, 28, '#c8a468'); r(22, 10, 36, 20, '#b89458');                                // 頭巾
      for (var i = 0; i < 5; i++) r(22, 12 + i * 4, 36, 1, '#8a6a38');
      r(30, 8, 20, 24, '#d0ac70'); r(33, 15, 4, 2, '#3a2810'); r(43, 15, 4, 2, '#3a2810');        // 臉
      r(38, 18, 4, 7, '#b89458'); r(35, 27, 10, 2, '#8a6a38');
      r(36, 32, 8, 10, '#b89458');                                                               // 鬍子
    } },
    tower: { w: 3.2, ih: 4, foot: 1, draw: function (g) {        // 長城烽火台：磚台座 + 朱柱木樓 + 兩層青瓦飛簷
      function r(x, y, w, h, c) { g.fillStyle = c; g.fillRect(x, y, w, h); }
      var x, y, BR = '#8a8274', BRL = '#a39a8a', BRD = '#6a6356', MO = '#726b5f', DK = '#2a221c';
      // 磚砌台座 (右側暗面、磚縫交錯)
      r(5, 36, 41, 27, BR); r(42, 36, 4, 27, BRD); r(5, 62, 41, 2, '#4a443a');
      for (y = 39; y < 62; y += 4) { r(5, y, 37, 1, MO); for (x = 5 + ((y >> 2) & 1) * 4; x < 42; x += 8) r(x, y + 1, 1, 3, MO); }
      // 台座頂的城垛
      r(5, 33, 41, 3, '#5a5348');
      for (x = 5; x < 44; x += 6) { r(x, 32, 4, 4, BR); r(x, 32, 4, 1, BRL); r(x + 3, 33, 1, 3, BRD); }
      r(5, 35, 41, 1, BRL);
      // 拱門、兩側箭窗
      r(21, 48, 9, 15, DK); r(22, 46, 7, 2, DK); r(23, 45, 5, 1, DK);
      r(20, 47, 1, 16, '#5a5348'); r(30, 47, 1, 16, '#5a5348'); r(21, 45, 2, 1, '#5a5348'); r(28, 45, 2, 1, '#5a5348'); r(23, 44, 5, 1, '#5a5348');
      [10, 37].forEach(function (wx) { r(wx, 44, 4, 6, DK); r(wx + 1, 43, 2, 1, DK); r(wx - 1, 50, 6, 1, BRL); });
      // 下層木樓：暗色內部、四根朱柱、欄杆
      r(9, 21, 33, 11, '#3a2418');
      [9, 19, 30, 39].forEach(function (px) { r(px, 20, 3, 13, '#a8382a'); r(px, 20, 1, 13, '#c0523c'); r(px + 2, 20, 1, 13, '#7a2418'); });
      r(9, 28, 33, 1, '#7a4a28'); for (x = 12; x < 39; x += 3) if ([19, 20, 21, 30, 31, 32].indexOf(x) < 0) r(x, 29, 1, 3, '#7a4a28');
      r(9, 31, 33, 1, '#5a3418');
      // 下層屋簷：青瓦、瓦壟、兩端起翹
      r(3, 14, 45, 6, '#3e4652'); r(3, 14, 45, 1, '#58626f');
      for (x = 5; x < 47; x += 3) r(x, 15, 1, 4, '#323944');
      r(1, 19, 49, 2, '#2a3038'); r(0, 17, 2, 2, '#3e4652'); r(49, 17, 2, 2, '#3e4652'); r(0, 16, 1, 1, '#58626f'); r(50, 16, 1, 1, '#58626f');
      // 上層小樓
      r(15, 9, 21, 5, '#3a2418'); r(15, 9, 2, 5, '#a8382a'); r(34, 9, 2, 5, '#a8382a'); r(24, 10, 3, 3, '#5a3418');
      // 上層屋頂
      r(10, 4, 31, 5, '#3e4652'); r(10, 4, 31, 1, '#58626f');
      for (x = 12; x < 40; x += 3) r(x, 5, 1, 3, '#323944');
      r(8, 8, 35, 2, '#2a3038'); r(7, 6, 2, 2, '#3e4652'); r(42, 6, 2, 2, '#3e4652'); r(7, 5, 1, 1, '#58626f'); r(43, 5, 1, 1, '#58626f');
      // 屋脊、鴟吻、寶珠
      r(12, 3, 27, 1, '#2a3038'); r(10, 1, 3, 3, '#2a3038'); r(10, 0, 1, 1, '#2a3038'); r(38, 1, 3, 3, '#2a3038'); r(40, 0, 1, 1, '#2a3038');
      r(24, 1, 3, 2, '#b89038');
      // 旗
      r(46, 1, 1, 14, '#5a3a20'); r(47, 1, 4, 4, '#a83020'); r(47, 4, 3, 1, '#7a2014');
    } },
    summit: { w: 2.4, ih: 3.4, foot: 1, draw: function (g) {   // 山頂的小廟
      function r(x, y, w, h, c) { g.fillStyle = c; g.fillRect(x, y, w, h); }
      r(8, 30, 22, 24, '#8a3a2a'); r(8, 30, 22, 2, '#a85a44'); r(15, 38, 8, 16, '#2a1410');
      r(2, 22, 34, 8, '#3a3a48'); r(0, 28, 38, 3, '#2a2a34'); r(6, 12, 26, 10, '#4a4a58'); r(12, 4, 14, 8, '#3a3a48');
      r(2, 22, 34, 2, '#e8eef4'); r(6, 12, 26, 2, '#e8eef4'); r(12, 4, 14, 2, '#e8eef4'); r(18, 0, 2, 4, '#d0a040');
    } },
    obelisk: { w: 1, ih: 3.6, foot: 1, draw: function (g) {
      g.fillStyle = '#c8a870'; g.fillRect(4, 10, 8, 46); g.fillStyle = '#e0c088'; g.fillRect(4, 10, 2, 46); g.fillStyle = '#9a7a48'; g.fillRect(10, 10, 2, 46);
      g.fillStyle = '#e8c860'; g.beginPath(); g.moveTo(4, 10); g.lineTo(8, 4); g.lineTo(12, 10); g.fill();
      g.fillStyle = '#7a5a30'; for (var i = 0; i < 6; i++) g.fillRect(7, 16 + i * 6, 2, 3);
    } }
    ,
    // ---- 世界奇景的地標 ----
    watchtower: { w: 2.2, ih: 4.4, foot: 1, draw: function (g) {      // 峽谷邊的石砌圓塔
      function r(x, y, w, h, c) { g.fillStyle = c; g.fillRect(x, y, w, h); }
      var B = '#a88a64', D = '#7a6246', Lt = '#c8ac84', K = '#3a2c20';
      r(6, 16, 23, 52, B); r(6, 16, 4, 52, Lt); r(25, 16, 4, 52, D);
      for (var y = 19; y < 68; y += 4) { r(6, y, 23, 1, D); for (var x = 6 + ((y >> 2) & 1) * 3; x < 29; x += 6) r(x, y + 1, 1, 3, D); }
      r(4, 12, 27, 5, B); r(4, 12, 27, 1, Lt); r(4, 16, 27, 1, D);
      for (x = 4; x < 30; x += 5) { r(x, 8, 3, 4, B); r(x, 8, 3, 1, Lt); }
      r(15, 24, 5, 7, K); r(16, 23, 3, 1, K); r(11, 40, 3, 5, K); r(22, 46, 3, 5, K);
      r(14, 58, 7, 10, K); r(15, 57, 5, 1, K); r(3, 67, 29, 3, '#6a5238');
    } },
    geyser: { w: 3, ih: 5.2, foot: 1, draw: function (g) {            // 間歇泉：矽華小丘 + 噴起的水柱和蒸氣
      function r(x, y, w, h, c) { g.fillStyle = c; g.fillRect(x, y, w, h); }
      function e(x, y, rx, ry, c) { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 6.283); g.fill(); }
      e(24, 78, 22, 5, '#b8b0a0'); e(24, 76, 18, 4, '#d8d2c0'); e(24, 74, 10, 3, '#c8c0ae'); r(14, 75, 6, 1, '#c8742a'); r(30, 77, 7, 1, '#c8742a');
      g.fillStyle = 'rgba(150,200,226,0.85)'; g.beginPath(); g.moveTo(20, 74); g.lineTo(22, 20); g.lineTo(26, 20); g.lineTo(28, 74); g.fill();
      g.fillStyle = 'rgba(190,220,236,0.9)'; g.fillRect(23, 24, 2, 48);
      [[24, 18, 9, 7], [17, 13, 7, 6], [31, 12, 7, 6], [24, 7, 8, 6], [14, 26, 5, 5], [34, 28, 5, 5]].forEach(function (p, i) {
        e(p[0], p[1], p[2], p[3], i % 2 ? 'rgba(196,208,216,0.85)' : 'rgba(214,222,228,0.9)'); e(p[0] + 2, p[1] + 2, p[2] * 0.6, p[3] * 0.5, 'rgba(170,184,194,0.7)');
      });
    } },
    skullrock: { w: 3.4, ih: 3, foot: 2, draw: function (g) {         // 骷髏岩
      function e(x, y, rx, ry, c) { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 6.283); g.fill(); }
      e(27, 28, 25, 19, '#8a7050'); e(26, 27, 24, 18, '#c0a47c'); e(20, 20, 15, 10, '#d2b890'); e(36, 36, 14, 8, '#a8885e');
      e(18, 24, 6, 7, '#4a3a28'); e(35, 24, 6, 7, '#4a3a28'); e(18, 25, 4, 5, '#2e2418'); e(35, 25, 4, 5, '#2e2418');
      e(27, 35, 3, 3, '#5a4630'); g.fillStyle = '#8a7050'; g.fillRect(10, 44, 36, 2);
      e(8, 42, 6, 4, '#b49870'); e(48, 43, 5, 3, '#b49870');
    } },
    archrock: { w: 4, ih: 3, foot: 1, draw: function (g) {            // 拱門岩
      function e(x, y, rx, ry, c) { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 6.283); g.fill(); }
      e(32, 22, 30, 15, '#8a7050'); e(31, 21, 29, 14, '#c0a47c'); e(26, 15, 18, 7, '#d2b890');
      e(10, 36, 9, 12, '#b49870'); e(54, 36, 9, 12, '#a8885e');
      g.fillStyle = 'rgba(0,0,0,0)'; g.globalCompositeOperation = 'destination-out'; e(32, 34, 15, 11, '#000'); g.globalCompositeOperation = 'source-over';
      g.fillStyle = '#7a6244'; g.fillRect(17, 25, 30, 2);
    } },
    dashuifa: { w: 6, ih: 4.4, foot: 1, draw: function (g) {          // 大水法遺址：殘破的西洋石拱、斷柱、碎石
      function r(x, y, w, h, c) { g.fillStyle = c; g.fillRect(x, y, w, h); }
      var S0 = '#d8d2c6', S1 = '#aaa496', S2 = '#6e6a62', MS = '#7a8a5a';
      r(30, 14, 36, 54, S1); r(32, 16, 32, 52, S0);                                   // 中央石屏
      g.fillStyle = '#3a3630'; g.beginPath(); g.moveTo(38, 68); g.lineTo(38, 38); g.arc(48, 38, 10, 3.1416, 0); g.lineTo(58, 68); g.fill();   // 拱門
      r(36, 36, 2, 32, S1); r(58, 36, 2, 32, S1);
      g.strokeStyle = S1; g.lineWidth = 2; g.beginPath(); g.arc(48, 38, 12, 3.1416, 0); g.stroke();
      r(30, 10, 36, 5, S1); r(30, 10, 36, 1, S0);                                     // 簷
      g.fillStyle = S0; g.beginPath(); g.moveTo(34, 10); g.lineTo(48, 0); g.lineTo(62, 10); g.fill();   // 山牆 (缺了一角)
      g.fillStyle = 'rgba(0,0,0,0)'; g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.moveTo(54, 0); g.lineTo(66, 0); g.lineTo(66, 14); g.lineTo(58, 8); g.fill(); g.globalCompositeOperation = 'source-over';
      g.strokeStyle = S2; g.lineWidth = 1; g.beginPath(); g.arc(42, 22, 3, 0, 4.7); g.stroke(); g.beginPath(); g.arc(54, 22, 3, 3.14, 7.8); g.stroke();   // 卷草紋
      [[8, 28, 40], [20, 22, 46], [72, 30, 38], [84, 40, 28]].forEach(function (c) {   // 兩側的柱子 (有的斷了)
        r(c[0], c[1], 7, c[2], S1); r(c[0] + 1, c[1], 4, c[2], S0); r(c[0] - 1, c[1] - 3, 9, 3, S1); r(c[0] - 1, 66, 9, 3, S2);
        for (var k = 0; k < 3; k++) r(c[0] + 2, c[1] + 4 + k * 10, 1, 7, S1);
      });
      r(72, 26, 9, 2, '#9a9488');
      [[14, 64, 8, 5], [26, 66, 6, 3], [64, 65, 9, 4], [82, 66, 7, 3], [44, 67, 8, 2]].forEach(function (c) { r(c[0], c[1], c[2], c[3], S1); r(c[0], c[1], c[2], 1, S0); });
      r(31, 30, 3, 6, MS); r(60, 50, 4, 3, MS); r(20, 40, 2, 4, MS);
    } },
    pavilion: { w: 3, ih: 3.6, foot: 1, draw: function (g) {          // 中式涼亭
      function r(x, y, w, h, c) { g.fillStyle = c; g.fillRect(x, y, w, h); }
      r(4, 50, 40, 6, '#b4aea2'); r(4, 50, 40, 1, '#d4d0c6'); r(4, 55, 40, 1, '#88827a');
      [8, 20, 26, 37].forEach(function (x) { r(x, 24, 3, 26, '#a8382a'); r(x, 24, 1, 26, '#c0523c'); });
      r(8, 42, 32, 2, '#7a4a28');
      g.fillStyle = '#3e4652'; g.beginPath(); g.moveTo(24, 4); g.lineTo(42, 18); g.lineTo(46, 16); g.lineTo(44, 22); g.lineTo(4, 22); g.lineTo(2, 16); g.lineTo(6, 18); g.fill();
      g.fillStyle = '#58626f'; g.beginPath(); g.moveTo(24, 4); g.lineTo(10, 15); g.lineTo(14, 15); g.fill();
      for (var x = 8; x < 42; x += 3) r(x, 16, 1, 5, '#2e343e');
      r(2, 21, 44, 2, '#2a3038'); r(23, 0, 3, 5, '#b89038');
    } },
    trunkhill: { w: 5, ih: 4, foot: 1, draw: function (g) {           // 象鼻山：石灰岩山，鼻子伸進江裡，中間是水月洞
      function e(x, y, rx, ry, c) { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 6.283); g.fill(); }
      e(36, 36, 32, 26, '#6a6c62'); e(35, 35, 31, 25, '#9a9c90'); e(30, 26, 20, 14, '#b0b2a6');
      e(70, 44, 9, 18, '#8a8c80'); e(69, 44, 7, 17, '#9a9c90');                               // 象鼻
      g.globalCompositeOperation = 'destination-out'; e(56, 50, 10, 11, '#000'); g.globalCompositeOperation = 'source-over';
      g.fillStyle = 'rgba(60,110,140,0.85)'; g.fillRect(46, 56, 22, 8);
      e(30, 14, 22, 8, '#4a7a3a'); e(22, 18, 10, 5, '#5e8e48'); e(42, 16, 8, 4, '#3e6a30'); e(66, 28, 5, 3, '#4a7a3a');
      g.fillStyle = '#5e6058'; for (var x = 12; x < 50; x += 6) g.fillRect(x, 30, 1, 22);
      e(24, 30, 2, 2, '#3a3c36');
    } },
    raft: { w: 2, ih: 1.6, foot: 1, draw: function (g) {              // 竹筏和戴斗笠的船夫
      function r(x, y, w, h, c) { g.fillStyle = c; g.fillRect(x, y, w, h); }
      r(2, 19, 28, 5, '#9a8a3a'); for (var x = 2; x < 30; x += 4) r(x, 19, 1, 5, '#6a5a20'); r(2, 19, 28, 1, '#c0b050');
      r(14, 9, 4, 10, '#3a5a8a'); r(14, 7, 4, 3, '#e0b078'); r(10, 5, 12, 2, '#c8a858'); r(13, 3, 6, 2, '#c8a858');
      r(19, 4, 1, 16, '#5a3a20');
    } }
  };
  // ---- 第二批世界奇景的地標 ----
  function R2(g) { return function (x, y, w, h, c) { g.fillStyle = c; g.fillRect(x, y, w, h); }; }
  function E2(g) { return function (x, y, rx, ry, c) { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 6.283); g.fill(); }; }
  function lotus(r, cx, by, hgt, wid, C) {            // 吳哥的蓮花苞塔：一層一層往上收，頂端是尖苞
    var n = Math.floor(hgt / 6);
    for (var i = 0; i < n; i++) {
      var w = Math.round(wid * (1 - i / (n + 1.5))), y = by - (i + 1) * 6;
      r(cx - (w >> 1), y, w, 6, C[0]); r(cx - (w >> 1), y, w, 1, C[2]); r(cx + (w >> 1) - 2, y, 2, 6, C[1]); r(cx - (w >> 1) + 2, y + 3, w - 4, 1, C[1]);
    }
    var tw = Math.max(3, Math.round(wid * 0.25)); r(cx - (tw >> 1), by - n * 6 - 7, tw, 7, C[0]); r(cx - 1, by - n * 6 - 10, 2, 3, C[2]);
  }
  LM.angkor = { w: 7, ih: 5.6, foot: 2, draw: function (g) {          // 吳哥窟：五座蓮花塔、迴廊
    var r = R2(g), C = ['#8e8472', '#5e574a', '#aaa08a'], D = '#3a342c';
    r(4, 64, 104, 26, C[0]); r(4, 64, 104, 2, C[2]); r(102, 64, 6, 26, C[1]);
    for (var x = 8; x < 104; x += 8) { r(x, 72, 4, 14, D); r(x, 71, 4, 1, C[1]); }        // 迴廊的柱間
    r(46, 70, 20, 20, D); r(48, 68, 16, 2, D);
    lotus(r, 20, 64, 30, 18, C); lotus(r, 92, 64, 30, 18, C); lotus(r, 38, 62, 38, 20, C); lotus(r, 74, 62, 38, 20, C); lotus(r, 56, 64, 54, 26, C);
    r(52, 30, 8, 6, D); r(54, 28, 4, 2, D);
    r(0, 88, 112, 2, '#4a443a');
  } };
  LM.facetower = { w: 2.4, ih: 4, foot: 1, draw: function (g, v) {   // 巴戎寺的佛面塔
    var r = R2(g), C = ['#8a806c', '#5a5446', '#a69c86'];
    r(6, 40, 26, 24, C[0]); r(6, 40, 26, 1, C[2]); r(28, 40, 4, 24, C[1]); r(15, 50, 8, 14, '#3a342c');
    r(9, 18, 20, 22, C[0]); r(9, 18, 3, 22, C[2]); r(26, 18, 3, 22, C[1]);
    r(12, 24, 5, 2, C[1]); r(21, 24, 5, 2, C[1]); r(13, 27, 3, 1, '#3a342c'); r(22, 27, 3, 1, '#3a342c');   // 半閉的眼
    r(18, 26, 2, 6, C[1]); r(15, 34, 8, 2, C[1]); r(16, 34, 6, 1, '#6e4a3a');                                   // 鼻、微笑
    r(11, 12, 16, 6, C[0]); r(14, 7, 10, 5, C[0]); r(17, 3, 4, 4, C[2]);
    if (v % 2) { r(6, 30, 4, 10, '#4e6e36'); r(28, 20, 3, 8, '#4e6e36'); }                                     // 爬滿的樹根和苔
  } };
  LM.pagoda = { w: 2.6, ih: 5, foot: 1, draw: function (g) {          // 五重塔
    var r = R2(g), RED = '#9a3428', RL = '#b04a36', ROOF = '#3a3e46', RF = '#545a64';
    r(10, 70, 22, 8, '#7a7468'); r(10, 70, 22, 1, '#9a9488');
    for (var i = 0; i < 5; i++) {
      var y = 60 - i * 12, w = 22 - i * 2, x = 21 - (w >> 1);
      r(x, y, w, 10, RED); r(x, y, 2, 10, RL); r(x + w - 3, y, 3, 10, '#6e2018'); r(x + 4, y + 3, w - 8, 4, '#3a1a14');
      var rw = w + 12, rx = 21 - (rw >> 1); r(rx, y - 3, rw, 3, ROOF); r(rx, y - 3, rw, 1, RF); r(rx - 2, y - 5, 3, 2, ROOF); r(rx + rw - 1, y - 5, 3, 2, ROOF);
    }
    r(20, 0, 2, 10, '#8a7a4a'); for (var k = 0; k < 4; k++) r(18, 2 + k * 2, 6, 1, '#8a7a4a');
  } };
  LM.torii = { w: 2.6, ih: 3, foot: 1, draw: function (g) {           // 鳥居
    var r = R2(g), RED = '#9e3a2a', RL = '#b8523e', DK = '#2a2420';
    r(8, 12, 4, 36, RED); r(8, 12, 1, 36, RL); r(30, 12, 4, 36, RED); r(30, 12, 1, 36, RL);
    r(2, 4, 38, 4, DK); r(0, 2, 4, 3, DK); r(38, 2, 4, 3, DK); r(4, 8, 34, 3, RED); r(6, 15, 30, 3, RED); r(19, 11, 4, 5, RED);
    r(7, 46, 6, 2, DK); r(29, 46, 6, 2, DK);
  } };
  LM.stonehut = { w: 2.4, ih: 2.2, foot: 1, draw: function (g, v) {   // 馬丘比丘的石屋 (沒有屋頂的石牆，梯形門窗)
    var r = R2(g), S0 = '#8e8a7e', S1 = '#6a665c', S2 = '#a8a498', K = '#2e2c28';
    r(3, 12, 32, 22, S0); r(3, 12, 32, 1, S2); r(31, 12, 4, 22, S1);
    for (var y = 15; y < 34; y += 4) for (var x = 3 + ((y >> 2) & 1) * 3; x < 33; x += 6) { r(x, y, 5, 1, S1); r(x, y - 3, 1, 3, S1); }
    g.fillStyle = K; g.beginPath(); g.moveTo(14, 34); g.lineTo(16, 20); g.lineTo(22, 20); g.lineTo(24, 34); g.fill();
    g.beginPath(); g.moveTo(6, 24); g.lineTo(7, 17); g.lineTo(11, 17); g.lineTo(12, 24); g.fill();
    if (v % 2) { r(3, 4, 6, 8, S0); r(3, 4, 6, 1, S2); r(29, 6, 6, 6, S0); }
    else { r(12, 6, 14, 6, S0); r(12, 6, 14, 1, S2); }
  } };
  LM.arch = { w: 3.8, ih: 3.8, foot: 1, draw: function (g) {          // 凱旋門 (三個拱)
    var r = R2(g), S0 = '#c4b494', S1 = '#8e7e62', S2 = '#d8caac', K = '#3e362a';
    r(2, 14, 58, 46, S0); r(2, 14, 58, 1, S2); r(56, 14, 4, 46, S1); r(0, 8, 62, 7, S0); r(0, 8, 62, 1, S2); r(0, 14, 62, 1, S1);
    function arc(cx, by, w, h) { g.fillStyle = K; g.beginPath(); g.moveTo(cx - w / 2, by); g.lineTo(cx - w / 2, by - h + w / 2); g.arc(cx, by - h + w / 2, w / 2, 3.1416, 0); g.lineTo(cx + w / 2, by); g.fill(); }
    arc(31, 60, 16, 30); arc(12, 60, 8, 18); arc(50, 60, 8, 18);
    [6, 20, 40, 54].forEach(function (x) { r(x, 18, 3, 42, S2); r(x + 2, 18, 1, 42, S1); });
    r(10, 2, 42, 6, S0); r(10, 2, 42, 1, S2); r(20, 4, 22, 2, S1);
  } };
  LM.taj = { w: 7, ih: 6.6, foot: 2, draw: function (g) {             // 泰姬瑪哈陵：洋蔥頂、兩座小亭、四根宣禮塔
    var r = R2(g), e = E2(g), W0 = '#d2cec2', W1 = '#a8a294', W2 = '#e0dcd0', K = '#4a463e', IN = '#8a6a4a';
    r(4, 96, 104, 10, W1); r(4, 96, 104, 1, W2);
    [[8, 30], [104, 30], [22, 40], [90, 40]].forEach(function (m) {
      var x = m[0], top = m[1]; r(x - 3, top, 6, 96 - top, W0); r(x - 3, top, 2, 96 - top, W2); r(x + 2, top, 1, 96 - top, W1);
      for (var y = top + 14; y < 96; y += 18) r(x - 4, y, 8, 2, W1);
      r(x - 5, top - 2, 10, 3, W1); e(x, top - 5, 4, 4, W0); r(x, top - 12, 1, 4, '#9a8a5a');
    });
    r(30, 50, 52, 46, W0); r(30, 50, 52, 1, W2); r(78, 50, 4, 46, W1);
    g.fillStyle = K; g.beginPath(); g.moveTo(48, 96); g.lineTo(48, 66); g.quadraticCurveTo(56, 54, 64, 66); g.lineTo(64, 96); g.fill();
    r(50, 70, 12, 2, IN); r(36, 62, 6, 10, K); r(70, 62, 6, 10, K); r(36, 80, 6, 10, K); r(70, 80, 6, 10, K);
    r(44, 56, 24, 1, IN); r(44, 56, 1, 40, IN); r(67, 56, 1, 40, IN);
    r(42, 42, 28, 8, W0); r(42, 42, 28, 1, W2);
    e(56, 30, 16, 16, W0); e(52, 26, 9, 10, W2); e(62, 34, 6, 8, W1);
    g.fillStyle = W0; g.beginPath(); g.moveTo(48, 18); g.lineTo(56, 6); g.lineTo(64, 18); g.fill();
    r(55, 0, 2, 8, '#9a8a5a'); r(53, 3, 6, 1, '#9a8a5a');
    [[36, 46], [76, 46]].forEach(function (c) { r(c[0] - 5, c[1], 10, 6, W0); e(c[0], c[1] - 2, 5, 5, W0); e(c[0] - 1, c[1] - 3, 3, 3, W2); });
  } };
  LM.tajgate = { w: 4, ih: 3.6, foot: 1, draw: function (g) {         // 紅砂岩大門
    var r = R2(g), e = E2(g), R0 = '#a65a40', R1 = '#7a3e2a', R3 = '#c07258', W0 = '#d2cec2', K = '#3a2820';
    r(2, 16, 60, 42, R0); r(2, 16, 60, 1, R3); r(58, 16, 4, 42, R1);
    g.fillStyle = K; g.beginPath(); g.moveTo(24, 58); g.lineTo(24, 34); g.quadraticCurveTo(32, 24, 40, 34); g.lineTo(40, 58); g.fill();
    r(20, 26, 24, 1, W0); r(20, 26, 1, 32, W0); r(43, 26, 1, 32, W0);
    [8, 50].forEach(function (x) { r(x, 30, 6, 8, K); r(x, 44, 6, 8, K); });
    for (var x = 6; x < 60; x += 6) { e(x + 2, 13, 3, 3, W0); r(x, 13, 5, 3, R0); }
    [[4, 8], [60, 8]].forEach(function (c) { r(c[0] - 3, c[1], 6, 8, R0); e(c[0], c[1], 4, 4, W0); });
  } };
  R.LM = LM;
  // ---- 世界奇景用的景物 (32×40，底部中心 (16, 37))：第一次建地圖時接到 S.propImg 上 ----
  var NEWP = {
    joshua: function (r, e, v) {                     // 約書亞樹：歪扭的樹幹，分叉末端是刺刺的綠球
      var j = v % 2 ? 1 : -1, T = '#6e5e46', TD = '#4e4030';
      r(14, 18, 4, 19, T); r(14, 18, 1, 19, '#8a7858'); r(17, 18, 1, 19, TD);
      r(8 + j, 12, 3, 9, T); r(8 + j, 19, 8, 3, T); r(20, 8 - j, 3, 12, T); r(17, 18, 6, 3, T); r(14, 9, 3, 10, T);
      [[9 + j, 9], [21, 5 - j], [15, 6], [6, 17]].forEach(function (p, i) {
        if (i === 3 && v < 2) return;
        e(p[0] + 1, p[1] + 2, 4.5, 4, '#2e4a22'); e(p[0] + 1, p[1] + 1, 4, 3.5, '#5a7a3a');
        for (var k = 0; k < 6; k++) { var a = k / 6 * 6.283; r(Math.round(p[0] + 1 + Math.cos(a) * 5), Math.round(p[1] + 1 + Math.sin(a) * 4), 1, 1, '#7a9a4a'); }
        r(p[0], p[1], 2, 1, '#8aaa58');
      });
    },
    boulder: function (r, e, v) {                    // 花崗岩巨石堆
      e(16, 34, 13, 4, 'rgba(0,0,0,0.25)');
      e(11, 29, 8, 7, '#8a7050'); e(10, 28, 7, 6, '#c0a47c'); e(8, 26, 3, 2, '#d6bc94');
      e(22, 30, 7, 6, '#8a7050'); e(21, 29, 6, 5, '#b49870');
      if (v % 2) { e(16, 20, 6, 5, '#8a7050'); e(15, 19, 5, 4, '#c8ac84'); e(14, 17, 2, 1, '#dcc4a0'); }
    },
    willow: function (r, e, v) {                     // 垂柳
      r(14, 16, 4, 21, '#4a3a26'); r(14, 16, 1, 21, '#6a5236');
      e(16, 12, 13, 8, '#2e5a24'); e(16, 10, 11, 6, '#4a7e36');
      for (var k = 0; k < 9; k++) { var x = 4 + k * 3, len = 10 + ((k * 7 + v) % 5) * 3; r(x, 12, 1, len, k % 2 ? '#4a7e36' : '#6a9a48'); r(x + 1, 14, 1, len - 4, '#2e5a24'); }
    },
    bamboo: function (r, e, v) {                     // 竹叢
      [[8, 6], [13, 2], [18, 4], [23, 8]].forEach(function (p, i) {
        if (i === 3 && v % 2) return;
        r(p[0], p[1], 3, 37 - p[1], '#5a8a3a'); r(p[0], p[1], 1, 37 - p[1], '#7aaa50');
        for (var y = p[1] + 5; y < 36; y += 7) r(p[0] - 1, y, 5, 1, '#3a6a28');
        r(p[0] + 3, p[1] + 4, 5, 2, '#4e8a36'); r(p[0] - 5, p[1] + 10, 5, 2, '#4e8a36'); r(p[0] + 3, p[1] + 16, 4, 2, '#3a6a28');
      });
    },
    sakura: function (r, e, v) {                     // 櫻花 (淡粉，不刺眼)
      r(14, 18, 4, 19, '#4a3428'); r(14, 18, 1, 19, '#6a4c3a'); r(10, 20, 6, 2, '#4a3428'); r(18, 16, 6, 2, '#4a3428');
      e(16, 13, 13, 9, '#8a5e6a'); e(15, 11, 11, 7, '#a87e8a'); e(11, 9, 5, 4, '#b8909a'); e(21, 14, 5, 3, '#9a6e7a');
      for (var k = 0; k < 5; k++) r(6 + ((k * 7 + v * 3) % 20), 24 + (k % 3) * 4, 2, 1, '#a87e8a');
    },
    cypress: function (r, e, v) {                    // 絲柏
      r(15, 32, 2, 5, '#4a3a26');
      e(16, 20, 5, 14, '#24401e'); e(15, 18, 4, 12, '#365a2a'); e(14, 14, 2, 6, '#4a6e36');
    },
    baobab: function (r, e, v) {                     // 猴麵包樹：粗胖的樹幹，頂上短短的枝
      r(10, 14, 12, 23, '#8a7058'); r(10, 14, 3, 23, '#a48a70'); r(19, 14, 3, 23, '#6a5442');
      r(6, 10, 3, 6, '#7a624c'); r(12, 7, 2, 8, '#7a624c'); r(18, 8, 2, 7, '#7a624c'); r(23, 10, 3, 6, '#7a624c');
      e(7, 9, 4, 2, '#5a7a3a'); e(13, 6, 4, 2, '#4a6a30'); e(19, 7, 4, 2, '#5a7a3a'); e(25, 9, 4, 2, '#4a6a30');
    },
    acacia: function (r, e, v) {                     // 金合歡：平頂的傘狀樹冠
      r(15, 16, 2, 21, '#5a4632'); r(11, 14, 6, 2, '#5a4632'); r(16, 12, 7, 2, '#5a4632');
      e(16, 10, 14, 4, '#3e5a2a'); e(16, 9, 12, 3, '#5a7a3a');
    },
    ruincol: function (r, e, v) {                    // 斷掉的大理石柱
      var hgt = [24, 14, 30, 18][v % 4];
      r(9, 33, 14, 4, '#88827a'); r(9, 33, 14, 1, '#c8c2b6');
      r(11, 33 - hgt, 10, hgt, '#b4aea2'); r(12, 33 - hgt, 4, hgt, '#d4d0c6'); r(19, 33 - hgt, 2, hgt, '#88827a');
      for (var k = 0; k < 3; k++) r(14 + k * 2, 35 - hgt, 1, hgt - 3, '#a29c90');
      r(11, 32 - hgt, 3, 2, '#b4aea2'); r(16, 31 - hgt, 4, 2, '#b4aea2');
      r(22, 33, 6, 3, '#b4aea2'); r(22, 33, 6, 1, '#d4d0c6'); r(4, 34, 4, 2, '#a29c90');
      if (v % 2) r(12, 36 - hgt / 2, 3, 3, '#7a8a5a');
    }
  };
  function hookProps() {
    if (R._propHook) return; R._propHook = 1;
    var base = S.propImg, cache = {};
    S.propImg = function (kind, v) {
      if (!NEWP[kind]) return base(kind, v);
      var key = kind + v; if (cache[key]) return cache[key];
      var c = canvas(32, 40), g = c.getContext('2d');
      NEWP[kind](function (x, y, w, h, col) { g.fillStyle = col; g.fillRect(x, y, w, h); },
                 function (x, y, rx, ry, col) { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 6.283); g.fill(); }, v || 0);
      return (cache[key] = c);
    };
  }
  R.LM = LM;
  R.lmImg = function (kind, v) {
    var k = 'lm' + kind + (v || 0); if (tcache[k]) return tcache[k];
    var D = LM[kind], c = canvas(Math.round(D.w * 16), Math.round(D.ih * 16)); D.draw(c.getContext('2d'), v || 0);
    return (tcache[k] = c);
  };

  // ======================= 地區 =======================
  // lvl：普通難度的怪物等級 (艱難 +30、煉獄 +60)
  var WORLD = R.WORLD = [
    { name: '長城古道', lvl: 2, theme: 0, mark: '萬里長城', desc: '蜿蜒在丘陵上的長城，城牆上可以走，烽火台之間有石階。' },
    { name: '沙海金字塔', lvl: 8, theme: 3, mark: '大金字塔', desc: '三十多層高的階梯金字塔，正面石階直通塔頂，前面趴著人面獅身像。' },
    { name: '石像之島', lvl: 14, theme: 1, mark: '摩艾石像', desc: '海中的島，石台上整排巨大的石像，島上有火山口湖。', mobs: ['snake', 'caveShaman', 'bear', 'brigand'] },
    { name: '巨石荒原', lvl: 20, theme: 2, mark: '巨石陣', desc: '荒原土丘上的環狀巨石陣，四周是古代墳丘。' },
    { name: '天柱雪峰', lvl: 26, theme: 4, mark: '天柱峰', desc: '四十層高的螺旋雪山，沿著山路一圈一圈繞上山頂的古廟。' },
    { name: '焚天火山', lvl: 32, theme: 5, mark: '焚天火山口', desc: '熔岩河環繞的火山，山頂是沸騰的熔岩湖。' },
    // ---- 世界奇景 ----
    { name: '大峽谷', key: 'canyon', lvl: 38, theme: 3, mark: '大峽谷', base: 'desert', amp: 2, road: 'dirt', props: ['pine', 'boulder'], dens: 0.008,
      desc: '一階一階紅色岩層往下切的峽谷，谷底是科羅拉多河，谷中立著平頂的孤峰。',
      mobs: ['scorpion', 'desertRaider', 'golemRed', 'toadRed', 'batRed', 'spiderRed', 'ogreRed', 'xbowman'] },
    { name: '黃石公園', key: 'ys', lvl: 44, theme: 1, mark: '大稜鏡溫泉', base: 'moor', amp: 3, road: 'board', props: ['pine', 'boulder'], dens: 0.016,
      desc: '彩虹色的大稜鏡溫泉、定時噴發的老忠實間歇泉，木棧道穿過冒著熱氣的溫泉池。',
      mobs: ['bear', 'snowWolf', 'treantGreen', 'slimeBlue', 'toadGreen', 'iceBear', 'mushroomGreen', 'golemBlue'] },
    { name: '約書亞樹', key: 'jt', lvl: 50, theme: 3, mark: '骷髏岩', base: 'desert', amp: 2, road: 'sand', props: ['joshua', 'boulder'], dens: 0.016,
      desc: '沙漠裡長滿張牙舞爪的約書亞樹，到處是一堆一堆圓滾滾的花崗岩巨石。',
      mobs: ['scorpion', 'snake', 'spiderPurple', 'golemPurple', 'batPurple', 'apeRed', 'beetleRed', 'desertRaider'] },
    { name: '圓明園', key: 'ymy', lvl: 56, theme: 2, mark: '大水法遺址', base: 'grass', amp: 2, road: 'marble', props: ['willow', 'oak'], dens: 0.008,
      desc: '萬園之園的廢墟：福海中央的蓬島瑤台、西洋樓大水法的殘石、樹籬圍成的萬花陣迷宮。',
      mobs: ['ghost', 'tombGuard', 'skelBow', 'zombie', 'apePurple', 'mushroomPurple', 'golemBlue', 'demonMage'] },
    { name: '張家界', key: 'zjj', lvl: 62, theme: 1, mark: '南天一柱', base: 'moor', amp: 3, road: 'dirt', props: ['pine', 'bamboo'], dens: 0.01,
      desc: '上百根拔地而起的石柱，柱頂長著松樹；谷底的金鞭溪彎彎曲曲。',
      mobs: ['apeGreen', 'spiderGreen', 'batGreen', 'treantPurple', 'ogreGreen', 'snake', 'beetleGreen', 'mushroomRed'] },
    { name: '桂林山水', key: 'gl', lvl: 68, theme: 0, mark: '象鼻山', base: 'grass', amp: 2, road: 'dirt', props: ['bamboo', 'oak'], dens: 0.012,
      desc: '漓江兩岸一座座圓圓的石灰岩山，江上漂著竹筏，象鼻山把鼻子伸進江裡喝水。',
      mobs: ['toadBlue', 'slimeGreen', 'treantBlue', 'apeBlue', 'batBlue', 'ogreBlue', 'fireTiger', 'demonArcher'] },
    { name: '吳哥窟', key: 'angkor', lvl: 74, theme: 1, mark: '吳哥窟', base: 'grass', amp: 2, road: 'dirt', props: ['palm', 'oak'], dens: 0.02,
      desc: '叢林裡的石砌神殿：護城河圍著三層台基和五座蓮花塔，北邊叢林裡是刻著微笑佛面的巴戎寺。',
      mobs: ['apeGreen', 'hydraGreen', 'centipedeGreen', 'snake', 'spiderPurple', 'wraithGreen', 'raptorGreen', 'mantisGreen'] },
    { name: '富士山', key: 'fuji', lvl: 80, theme: 4, mark: '富士山頂', base: 'grass', amp: 2, road: 'dirt', props: ['sakura', 'pine'], dens: 0.012,
      desc: '山頂積雪的圓錐火山，登山道一圈圈繞到火山口的鳥居；山腳是河口湖和五重塔，櫻花開滿山坡。',
      mobs: ['snowWolf', 'iceWitch', 'raptorBlue', 'crystalBlue', 'wraithBlue', 'mantisBlue', 'jellyBlue', 'iceBear'] },
    { name: '馬丘比丘', key: 'machu', lvl: 86, theme: 1, mark: '天空之城', base: 'moor', amp: 3, road: 'dirt', props: ['pine', 'boulder'], dens: 0.01,
      desc: '山脊上的石城：一層層石砌梯田爬上山，山頂是沒有屋頂的石屋群，背後聳立著華納比丘峰。',
      mobs: ['raptorRed', 'apeRed', 'golemGreen', 'urchinGreen', 'batRed', 'centipedeRed', 'mantisRed', 'ogreGreen'] },
    { name: '羅馬競技場', key: 'colos', lvl: 92, theme: 2, mark: '競技場', base: 'grass', amp: 1, road: 'slab', props: ['cypress', 'oak'], dens: 0.008,
      desc: '拱廊外牆圍成的橢圓大競技場，看台一圈圈往上；旁邊的古羅馬廣場只剩斷柱，遠處立著凱旋門。',
      mobs: ['ironRider', 'ogreRed', 'mammothRed', 'tombGuard', 'demonRider', 'skelBow', 'ghost', 'scorpionRed'] },
    { name: '維多利亞瀑布', key: 'vic', lvl: 98, theme: 0, mark: '維多利亞瀑布', base: 'savanna', amp: 2, road: 'board', props: ['acacia', 'baobab'], dens: 0.01,
      desc: '尚比西河在草原高原上一整排掉進橫切的深谷，水簾綿延；峽谷上架著大橋，四周是猴麵包樹。',
      mobs: ['mammothGreen', 'hydraBlue', 'toadBlue', 'jellyBlue', 'raptorGreen', 'fireTiger', 'beetleBlue', 'urchinBlue'] },
    { name: '泰姬瑪哈陵', key: 'taj', lvl: 104, theme: 3, mark: '泰姬瑪哈陵', base: 'desert', amp: 1, road: 'redstone', props: ['cypress', 'palm'], dens: 0.006,
      desc: '白色大理石陵墓立在高台上，前面是長長的倒影水池和四分花園，北邊是亞穆納河。',
      mobs: ['demonMage', 'flamePurple', 'wraithPurple', 'crystalPurple', 'jellyPurple', 'mammothPurple', 'hornbugPurple', 'golemPurple'] }
  ];

  function RNG(seed) { var s = seed >>> 0 || 1; return function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return (s >>> 0) / 4294967296; }; }
  function vnoise(x, y, sc, k) {
    var fx = x / sc, fy = y / sc, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
    tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty);
    var a = h2(ix, iy, k), b = h2(ix + 1, iy, k), c = h2(ix, iy + 1, k), d = h2(ix + 1, iy + 1, k);
    return a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
  }
  function fbm(x, y, sc, k) { return vnoise(x, y, sc, k) * 0.65 + vnoise(x, y, sc / 2.3, k + 9) * 0.35; }

  R.make = function (ri, diff, seed) {
    var Wd = WORLD[ri], W = 150, H = 110;
    var rnd = RNG(seed || (ri * 9973 + diff * 7919 + (Date.now() & 0xffff)));
    var k0 = Math.floor(rnd() * 1000);
    var L = new S.Level(W, H);
    L.relief = 1; L.outdoor = true; L.region = ri; L.diff = diff; L.floor = 200 + ri;
    var th = S.THEMES[Wd.theme];
    L.theme = Wd.mobs ? Object.assign({}, th, { mobs: Wd.mobs }) : th; L.themeIdx = Wd.theme;
    L.mlvl = Wd.lvl + S.DIFFS[diff].mlvl; L.areaName = Wd.name;
    var Z = L.z = new Uint8Array(W * H), MT = L.mat = new Uint8Array(W * H), PR = new Uint8Array(W * H), LMK = new Uint8Array(W * H);
    L.tiles.fill(0); L.props = []; L.spawns = [];
    function I(x, y) { return y * W + x; }
    function inb(x, y) { return x >= 0 && y >= 0 && x < W && y < H; }
    function setZ(x, y, z, m, prot) { if (!inb(x, y)) return; var i = I(x, y); Z[i] = Math.max(0, Math.min(250, Math.round(z))); if (m != null) MT[i] = m; if (prot) PR[i] = 1; }
    var base = Wd.base != null ? M[Wd.base] : [M.grass, M.sand, M.grass, M.moor, M.snow, M.ash][ri];
    // ---- 底：起伏的地面 ----
    var amp = Wd.amp || [4, 3, 4, 6, 4, 4][ri];
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) { Z[I(x, y)] = 1 + Math.floor(fbm(x, y, 22, k0 + ri) * amp); MT[I(x, y)] = base; }
    function flat(cx, cy, r0, r1, z) {               // 中心半徑 r0 內壓平到 z，r1 以外不動
      for (var y = Math.floor(cy - r1); y <= cy + r1; y++) for (var x = Math.floor(cx - r1); x <= cx + r1; x++) {
        if (!inb(x, y)) continue; var d = Math.hypot(x - cx, y - cy), i = I(x, y);
        if (d <= r0) Z[i] = z; else if (d < r1) { var k = (d - r0) / (r1 - r0); Z[i] = Math.round(z + (Z[i] - z) * k); }
      }
    }
    function landmark(kind, x, y, v) {
      var D = LM[kind]; L.props.push({ kind: kind, lm: 1, x: x, y: y, w: D.w, ih: D.ih, v: v || 0 });
      for (var fy = 0; fy < D.foot; fy++) for (var fx = 0; fx < Math.max(1, Math.round(D.w) - (D.w > 2 ? 1 : 0)); fx++) {
        var tx = Math.round(x + 0.5 - D.w / 2) + fx, ty = y - fy;
        if (inb(tx, ty)) { L.tiles[I(tx, ty)] = 3; LMK[I(tx, ty)] = 1; }
      }
    }
    function reveal(cx, cy, r) { for (var y = cy - r; y <= cy + r; y++) for (var x = cx - r; x <= cx + r; x++) if (inb(x, y)) LMK[I(x, y)] = 1; }
    L.marks = [];
    function mark(name, x, y) { L.objs.push({ kind: 'mark', name: name, x: x + 0.5, y: y + 0.5 }); }
    function water(cx, cy, rx, ry, m) {
      for (var y = Math.floor(cy - ry); y <= cy + ry; y++) for (var x = Math.floor(cx - rx); x <= cx + rx; x++) {
        if (!inb(x, y)) continue; var e = Math.pow((x - cx) / rx, 2) + Math.pow((y - cy) / ry, 2);
        if (e < 1) { var i = I(x, y); MT[i] = m || M.water; Z[i] = m === M.lava ? Math.max(0, Z[i] - 1) : Math.max(0, Z[i] - 1); L.tiles[i] = 2; }
      }
    }
    // 階梯金字塔：N 層，每層 2 格寬、2 層高，南面中間一道石階
    function pyramid(cx, cy, N, b) {
      var Rr = 2 * N;
      flat(cx, cy, Rr + 2, Rr + 7, b);
      for (var y = cy - Rr; y <= cy + Rr; y++) for (var x = cx - Rr; x <= cx + Rr; x++) {
        if (!inb(x, y)) continue;
        var d = Math.max(Math.abs(x - cx), Math.abs(y - cy)), t = Math.min(N - 1, Math.floor((Rr - d) / 2));
        setZ(x, y, b + 2 * (t + 1), M.sandstone); LMK[I(x, y)] = 1;
        var dy = y - cy;
        if (Math.abs(x - cx) <= 1 && dy >= 2) setZ(x, y, Math.min(b + 2 * N, b + 1 + Rr - dy), M.step, 1);
      }
      for (y = cy + Rr + 1; y <= cy + Rr + 2; y++) for (x = cx - 1; x <= cx + 1; x++) setZ(x, y, b, null, 1);
      return { x: cx, y: cy, top: b + 2 * N };
    }
    // 螺旋山：半徑 Rr、每圈 w 格寬、最高 zmax；圈與圈之間是峭壁，山路一圈一圈往上
    function spiral(cx, cy, Rr, w, zmax, top, side) {
      var Q = Rr / w;
      for (var y = cy - Rr; y <= cy + Rr; y++) for (var x = cx - Rr; x <= cx + Rr; x++) {
        if (!inb(x, y)) continue;
        var d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy); if (d > Rr) continue;
        var th = Math.atan2(y + 0.5 - cy, x + 0.5 - cx); if (th < 0) th += 6.2832;
        var q = Math.floor(d / w - th / 6.2832) + th / 6.2832;
        var z = q <= 0 || d < 3 ? zmax : zmax * (1 - q / Q), i = I(x, y);
        if (z < Z[i]) continue;
        Z[i] = Math.round(z); MT[i] = d < 3.2 ? top : side; LMK[i] = 1;
      }
    }

    var road = [], i;   // 主路的轉折點
    var gyW = Math.floor(H * 0.62), gyE = Math.floor(H * 0.42), lord = null, chestsAt = [];
    var lmPts = [];
    if (ri === 0) {
      // ---- 萬里長城 ----
      var wy = function (x) { return Math.round(H * 0.45 + 7 * Math.sin(x / 17 + k0) + 3 * Math.sin(x / 7.3)); };
      for (var x2 = 0; x2 < W; x2++) {
        var cy = wy(x2);
        for (var yy = cy - 13; yy <= cy + 13; yy++) if (inb(x2, yy)) { var dd = Math.abs(yy - cy), ii = I(x2, yy); Z[ii] = dd <= 9 ? 2 : Math.round(2 + (Z[ii] - 2) * (dd - 9) / 4); }
      }
      var gx = Math.floor(W / 2);
      for (x2 = 3; x2 < W - 3; x2++) {
        if (Math.abs(x2 - gx) <= 1) continue;
        for (var o = -1; o <= 1; o++) { setZ(x2, wy(x2) + o, 8, M.brick); LMK[I(x2, wy(x2) + o)] = 1; }
      }
      var towers = [];
      for (var tx = 8; tx < W - 6; tx += 19) towers.push(tx);
      towers = towers.filter(function (t) { return Math.abs(t - gx) > 8; }).concat([gx - 4, gx + 4]);
      towers.forEach(function (tx, n) {
        var cy = wy(tx);
        for (var yy = cy - 2; yy <= cy + 2; yy++) for (var xx = tx - 2; xx <= tx + 2; xx++) { setZ(xx, yy, 9, M.brick); LMK[I(xx, yy)] = 1; }
        landmark('tower', tx, cy);
        // 石階：輪流在城牆北邊、南邊
        var s = n % 2 ? 1 : -1, sx0 = tx + 3;
        for (var k = 0; k < 6; k++) for (var c = 0; c < 2; c++) {
          var yy2 = s < 0 ? wy(sx0 + c) - 2 - k : wy(sx0 + c) + 2 + k;
          setZ(sx0 + c, yy2, 7 - k, M.step, 1);
        }
      });
      // 城門兩側的烽火台
      mark('萬里長城・雁門關', gx, wy(gx) - 4);
      // 東出口放在城牆北側 (固定高度的話有時候會剛好落在城牆上，走不出去)
      road = [[2, gyW], [gx - 10, wy(gx) + 12], [gx, wy(gx) + 6], [gx, wy(gx) - 6], [gx + 12, wy(gx) - 12], [W - 3, Math.min(wy(W - 3), wy(W - 4), wy(W - 5)) - 10]];
      lord = { x: towers[2] || gx - 23, y: wy(towers[2] || gx - 23) };
      chestsAt.push({ x: towers[1], y: wy(towers[1]) + 1 }, { x: towers[towers.length - 3] || towers[0], y: wy(towers[towers.length - 3] || towers[0]) - 1 });
      lmPts.push({ x: gx, y: wy(gx) });
    } else if (ri === 1) {
      // ---- 金字塔 ----
      var P1 = pyramid(Math.floor(W * 0.52), 44, 16, 1);
      var P2 = pyramid(Math.floor(W * 0.17), 30, 6, 1);
      var P3 = pyramid(Math.floor(W * 0.84), 70, 8, 1);
      setZ(P1.x, P1.y, P1.top, M.gold); setZ(P1.x - 1, P1.y, P1.top, M.gold); setZ(P1.x + 1, P1.y, P1.top, M.gold);
      landmark('sphinx', P1.x - 15, P1.y + 40);
      for (var ob = -1; ob <= 1; ob += 2) landmark('obelisk', P1.x + ob * 4, P1.y + 38);
      water(Math.floor(W * 0.22), Math.floor(H * 0.78), 7, 4);
      for (var pa = 0; pa < 9; pa++) { var an = pa / 9 * 6.283, px = Math.round(W * 0.22 + Math.cos(an) * 9), py = Math.round(H * 0.78 + Math.sin(an) * 6); if (inb(px, py)) { L.props.push({ kind: 'palm', x: px, y: py, v: pa }); L.tiles[I(px, py)] = 3; } }
      mark('大金字塔', P1.x, P1.y + 34); mark('人面獅身像', P1.x - 15, P1.y + 41);
      road = [[2, gyW], [Math.floor(W * 0.3), P1.y + 36], [P1.x, P1.y + 36], [P1.x + 18, P1.y + 36], [W - 3, gyE + 10]];
      lord = { x: P1.x, y: P1.y + 1 };
      chestsAt.push({ x: P1.x + 2, y: P1.y - 1 }, { x: P2.x, y: P2.y }, { x: P3.x, y: P3.y });
      lmPts.push(P1, P2, P3);
    } else if (ri === 2) {
      // ---- 石像之島：海、火山口湖、石台上的摩艾 ----
      var ecx = W / 2, ecy = H / 2;
      for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
        var e = Math.pow((x - ecx) / (W * 0.47), 2) + Math.pow((y - ecy) / (H * 0.45), 2) + (fbm(x, y, 12, k0 + 5) - 0.5) * 0.5;
        var i0 = I(x, y);
        if (e > 1) { Z[i0] = 0; MT[i0] = M.water; L.tiles[i0] = 2; }
        else if (e > 0.86) { Z[i0] = 1; MT[i0] = M.sand; }
      }
      var vx = Math.floor(W * 0.7), vy = Math.floor(H * 0.32);
      for (y = vy - 22; y <= vy + 22; y++) for (x = vx - 22; x <= vx + 22; x++) {
        if (!inb(x, y) || L.tiles[I(x, y)] === 2) continue;
        var dv = Math.hypot(x - vx, y - vy), zv = Math.round(15 - Math.abs(dv - 8));
        if (zv > Z[I(x, y)]) { Z[I(x, y)] = zv; MT[I(x, y)] = dv < 11 ? M.rock : M.grass; LMK[I(x, y)] = 1; }
      }
      water(vx, vy, 4.5, 4.5);
      for (var mo = 0; mo < 7; mo++) { var am = 1.9 + mo * 0.28, mx = Math.round(vx + Math.cos(am) * 13), my = Math.round(vy + Math.sin(am) * 13); if (inb(mx, my) && L.tiles[I(mx, my)] === 0) landmark('moai', mx, my, 0); }
      // 石台 (ahu)：一排摩艾
      [[Math.floor(W * 0.3), Math.floor(H * 0.78), 9], [Math.floor(W * 0.52), Math.floor(H * 0.8), 7], [Math.floor(W * 0.22), Math.floor(H * 0.3), 5]].forEach(function (A, n) {
        var ax = A[0], ay = A[1], len = A[2], zb = Z[I(ax, ay)];
        for (var yy = ay - 1; yy <= ay + 1; yy++) for (var xx = ax - 1; xx <= ax + len; xx++) { setZ(xx, yy, zb + 1, M.slab); if (inb(xx, yy)) { L.tiles[I(xx, yy)] = 0; LMK[I(xx, yy)] = 1; } }
        for (yy = ay - 3; yy <= ay + 4; yy++) for (xx = ax - 3; xx <= ax + len + 2; xx++) if (inb(xx, yy) && (yy < ay - 1 || yy > ay + 1 || xx < ax - 1 || xx > ax + len)) { Z[I(xx, yy)] = zb; if (L.tiles[I(xx, yy)] === 2) { L.tiles[I(xx, yy)] = 0; MT[I(xx, yy)] = M.sand; } }
        for (var k = 0; k < len; k++) landmark('moai', ax + k, ay - 1, n === 0 ? 1 : 0);
        mark(n === 0 ? '十五尊石像台' : '摩艾石像', ax + Math.floor(len / 2), ay + 2);
      });
      mark('火山口湖', vx, vy + 7);
      road = [[2, gyW], [Math.floor(W * 0.25), Math.floor(H * 0.62)], [Math.floor(W * 0.5), Math.floor(H * 0.6)], [Math.floor(W * 0.75), Math.floor(H * 0.55)], [W - 3, gyE + 12]];
      lord = { x: vx, y: vy + 8 };
      chestsAt.push({ x: vx + 6, y: vy - 6 }, { x: Math.floor(W * 0.3) + 4, y: Math.floor(H * 0.78) + 3 });
      lmPts.push({ x: vx, y: vy });
    } else if (ri === 3) {
      // ---- 巨石陣：土丘上的石環，四周的墳丘 ----
      var sx = Math.floor(W * 0.5), sy = Math.floor(H * 0.42);
      for (y = sy - 20; y <= sy + 20; y++) for (x = sx - 20; x <= sx + 20; x++) { if (!inb(x, y)) continue; var dm = Math.hypot(x - sx, y - sy); var zm = Math.round(Math.min(8, 8 - (dm - 11))); if (zm > Z[I(x, y)]) Z[I(x, y)] = zm; }
      for (y = sy - 10; y <= sy + 10; y++) for (x = sx - 10; x <= sx + 10; x++) if (inb(x, y) && Math.hypot(x - sx, y - sy) <= 10) { Z[I(x, y)] = 8; LMK[I(x, y)] = 1; }
      for (var st = 0; st < 16; st++) {
        var a3 = st / 16 * 6.283; if (Math.abs(a3 - 1.571) < 0.25) continue;   // 南邊留入口
        var qx = Math.round(sx + Math.cos(a3) * 8), qy = Math.round(sy + Math.sin(a3) * 7);
        landmark(st % 3 === 1 ? 'trilith' : 'sarsen', qx, qy, st % 4);
      }
      [[-3, -2], [0, -3], [3, -2], [-3, 2], [3, 2]].forEach(function (p, n) { if (n < 3) landmark('trilith', sx + p[0], sy + p[1]); else landmark('sarsen', sx + p[0], sy + p[1], 2); });
      setZ(sx, sy, 8, M.slab);
      for (var bm = 0; bm < 6; bm++) {
        var bx = Math.floor(W * (0.15 + 0.14 * bm)), by = bm % 2 ? Math.floor(H * 0.78) : Math.floor(H * 0.2);
        for (y = by - 6; y <= by + 6; y++) for (x = bx - 6; x <= bx + 6; x++) { if (!inb(x, y)) continue; var db = Math.hypot(x - bx, y - by), zb2 = Math.round(Z[I(bx, by)] + 4 - db * 0.8); if (zb2 > Z[I(x, y)]) Z[I(x, y)] = zb2; }
        if (bm % 2 === 0) chestsAt.push({ x: bx, y: by });
      }
      mark('巨石陣', sx, sy + 9);
      road = [[2, gyW], [Math.floor(W * 0.3), Math.floor(H * 0.6)], [sx, sy + 18], [Math.floor(W * 0.72), Math.floor(H * 0.55)], [W - 3, gyE]];
      lord = { x: sx, y: sy + 1 };
      chestsAt.push({ x: sx + 2, y: sy });
      lmPts.push({ x: sx, y: sy });
    } else if (ri === 4 || ri === 5) {
      // ---- 天柱雪峰 / 焚天火山：螺旋山 ----
      var hot = ri === 5;
      var mx2 = Math.floor(W * 0.5), my2 = Math.floor(H * 0.5), Rr = hot ? 30 : 36, zmax = hot ? 30 : 40;
      flat(mx2, my2, Rr + 1, Rr + 6, 1);
      spiral(mx2, my2, Rr, hot ? 7.5 : 9, zmax, hot ? M.ash : M.snow, hot ? M.ash : M.snow);
      if (hot) { water(mx2, my2, 2.6, 2.6, M.lava); for (y = my2 - 3; y <= my2 + 3; y++) for (x = mx2 - 3; x <= mx2 + 3; x++) if (L.tiles[I(x, y)] === 2) Z[I(x, y)] = zmax - 1; }
      else landmark('summit', mx2, my2 - 1);
      if (hot) {
        // 熔岩河
        for (var lr = 0; lr < 2; lr++) {
          var lyy = lr ? Math.floor(H * 0.12) : Math.floor(H * 0.9);
          for (x = 0; x < W; x++) { var ly = Math.round(lyy + 3 * Math.sin(x / 9 + lr * 2)); for (var o2 = -1; o2 <= 1; o2++) if (inb(x, ly + o2)) { var il = I(x, ly + o2); MT[il] = M.lava; Z[il] = 0; L.tiles[il] = 2; } }
        }
      } else {
        water(Math.floor(W * 0.15), Math.floor(H * 0.25), 9, 5, M.ice);
        for (y = 0; y < H; y++) for (x = 0; x < W; x++) if (MT[I(x, y)] === M.ice) L.tiles[I(x, y)] = 0;   // 冰湖可以走
      }
      mark(hot ? '焚天火山口' : '天柱峰・山頂古廟', mx2, my2 + 2);
      mark(hot ? '火山登山口' : '登山口', mx2 + Rr - 2, my2 - 2);
      road = [[2, gyW], [Math.floor(W * 0.25), my2 + Rr + 4], [mx2 + Rr + 4, my2 + Rr + 2], [mx2 + Rr + 4, my2 + 2], [W - 3, gyE]];
      lord = { x: mx2 + 1, y: my2 + (hot ? 4 : 1) };
      chestsAt.push({ x: mx2 - 1, y: my2 + (hot ? 4 : 1) }, { x: mx2 - Rr + 8, y: my2 });
      lmPts.push({ x: mx2, y: my2 });
    } else if (Wd.key) {
      // ---- 世界奇景 (第 7 區以後) ----
      var segD = function (x, y) {                       // 到主路的距離 (擺柱子、山丘時避開主路)
        var best = 1e9;
        for (var q = 0; q < road.length - 1; q++) {
          var ax = road[q][0], ay = road[q][1], bx = road[q + 1][0], by = road[q + 1][1], dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
          var t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2)); best = Math.min(best, Math.hypot(x - ax - t * dx, y - ay - t * dy));
        }
        return best;
      };
      var dome = function (cx, cy, r, h, m, steep) {    // 圓頂山丘 (只往上加)
        for (var y = Math.floor(cy - r); y <= cy + r; y++) for (var x = Math.floor(cx - r); x <= cx + r; x++) {
          if (!inb(x, y)) continue; var dd = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / r; if (dd > 1) continue;
          var z = Math.round(Z[I(x, y)] * 0 + 1 + h * (steep ? Math.pow(1 - Math.pow(dd, 3), 0.6) : Math.sqrt(1 - dd * dd))), i = I(x, y);
          if (z > Z[i]) { Z[i] = z; MT[i] = m; LMK[i] = 1; }
        }
      };
      if (Wd.key === 'canyon') {
        // ---- 大峽谷：一階一階的紅色岩層，谷底是河，谷中立著孤峰 ----
        var cyF = function (x) { return Math.round(H * 0.5 + 12 * Math.sin(x / 21 + k0) + 4 * Math.sin(x / 8.7)); };
        for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
          var i1 = I(x, y), dc = Math.abs(y - cyF(x)) + (fbm(x, y, 9, k0 + 3) - 0.5) * 5, rim = 22 + Math.floor(fbm(x, y, 18, k0 + 4) * 3);
          if (dc < 2.6) { Z[i1] = 0; MT[i1] = M.water; L.tiles[i1] = 2; continue; }
          var zc = Math.min(rim, 1 + Math.floor((dc - 2.6) / 3.1) * 3);
          Z[i1] = zc; MT[i1] = zc >= rim ? M.desert : M.redrock;
        }
        var tr1 = Math.floor(W * 0.14), tr2 = Math.floor(W * 0.68);
        L.trails = [[[tr1, cyF(tr1) - 24], [tr1 + 14, cyF(tr1 + 14) - 12], [tr1 + 4, cyF(tr1 + 4) - 4], [tr1 + 16, cyF(tr1 + 16) + 4]],   // 峽谷步道：一折一折下到河邊
                    [[tr2, cyF(tr2) + 24], [tr2 - 12, cyF(tr2 - 12) + 13], [tr2, cyF(tr2) + 5], [tr2 + 10, cyF(tr2 + 10) - 3]]];
        road = [[2, gyW], [Math.floor(W * 0.2), cyF(Math.floor(W * 0.2)) + 8], [Math.floor(W * 0.42), cyF(Math.floor(W * 0.42))], [Math.floor(W * 0.55), cyF(Math.floor(W * 0.55)) - 8], [Math.floor(W * 0.8), cyF(Math.floor(W * 0.8)) - 26], [W - 3, gyE]];
        // 孤峰 (像神殿一樣的平頂山)
        [0.3, 0.66, 0.9].forEach(function (fx, n) {
          var bx = Math.floor(W * fx), by = cyF(bx) + (n % 2 ? 11 : -11), br = 4 + (n === 1 ? 1.5 : 0);
          if (segD(bx, by) < br + 4) by += n % 2 ? 5 : -5;
          for (var y = by - 8; y <= by + 8; y++) for (var x = bx - 8; x <= bx + 8; x++) {
            if (!inb(x, y)) continue; var dd = Math.hypot(x - bx, y - by); if (dd > br + 6) continue;
            var zb = dd <= br ? 26 : Math.round(26 - (dd - br) * 3.2), ib = I(x, y);
            if (zb > Z[ib] && MT[ib] !== M.water) { Z[ib] = zb; MT[ib] = dd <= br ? M.desert : M.redrock; LMK[ib] = 1; }
          }
          if (n === 1) mark('毗濕奴神殿峰', bx, by + Math.round(br) + 2);
        });
        var tx6 = Math.floor(W * 0.86), ty6 = cyF(tx6) - 24;
        for (var t6 = 0; t6 < 8 && inb(tx6, ty6) && Z[I(tx6, ty6)] < 20; t6++) ty6--;
        if (inb(tx6, ty6)) { landmark('watchtower', tx6, ty6); reveal(tx6, ty6, 2); mark('沙漠瞭望塔', tx6, ty6 + 2); }
        mark('科羅拉多河', Math.floor(W * 0.36), cyF(Math.floor(W * 0.36)) + 3);
        mark('大峽谷', Math.floor(W * 0.6), cyF(Math.floor(W * 0.6)) - 6);
        lord = { x: Math.floor(W * 0.45), y: cyF(Math.floor(W * 0.45)) + 4 };
        chestsAt.push({ x: Math.floor(W * 0.12), y: cyF(Math.floor(W * 0.12)) - 6 }, { x: Math.floor(W * 0.7), y: cyF(Math.floor(W * 0.7)) + 7 });
        lmPts.push({ x: Math.floor(W * 0.5), y: cyF(Math.floor(W * 0.5)) });
      } else if (Wd.key === 'ys') {
        // ---- 黃石公園：大稜鏡溫泉、老忠實間歇泉、冒煙的溫泉池、黃石湖 ----
        var prism = function (cx, cy, Rr) {
          flat(cx, cy, Rr * 1.15, Rr * 1.15 + 4, 1);
          for (var y = Math.floor(cy - Rr * 1.15); y <= cy + Rr * 1.15; y++) for (var x = Math.floor(cx - Rr * 1.15); x <= cx + Rr * 1.15; x++) {
            if (!inb(x, y)) continue; var dd = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / Rr, a = Math.atan2(y - cy, x - cx), i = I(x, y);
            var streak = (Math.sin(a * 9 + k0) * 0.5 + 0.5) * 0.12 + (h2(x, y, 31) - 0.5) * 0.08;
            if (dd < 0.42) { MT[i] = M.spring; L.tiles[i] = 2; Z[i] = 0; }
            else if (dd < 0.58) MT[i] = M.algaeY;
            else if (dd < 0.82 + streak) MT[i] = M.algaeO;
            else if (dd < 1.15) MT[i] = M.sinter;
            else continue;
            LMK[i] = 1;
          }
        };
        var gp = { x: Math.floor(W * 0.3), y: Math.floor(H * 0.33) };
        prism(gp.x, gp.y, 12);
        mark('大稜鏡溫泉', gp.x, gp.y + 14);
        var of = { x: Math.floor(W * 0.62), y: Math.floor(H * 0.62) };
        flat(of.x, of.y, 8, 12, 1);
        for (y = of.y - 8; y <= of.y + 8; y++) for (x = of.x - 9; x <= of.x + 9; x++) if (inb(x, y) && Math.hypot((x - of.x) / 1.1, y - of.y) < 8 + (h2(x, y, 5) - 0.5) * 2) { MT[I(x, y)] = M.sinter; LMK[I(x, y)] = 1; }
        landmark('geyser', of.x, of.y);
        L.geyser = { x: of.x + 0.5, y: of.y - 0.5 };
        mark('老忠實間歇泉', of.x, of.y + 3);
        for (var hp = 0; hp < 7; hp++) {
          var px6 = Math.floor(W * (0.12 + hp * 0.12)), py6 = Math.floor(H * (hp % 2 ? 0.78 : 0.55)) + Math.floor((h2(hp, 1, k0) - 0.5) * 10), pr = 1.6 + h2(hp, 2, k0) * 1.4;
          if (Math.hypot(px6 - of.x, py6 - of.y) < 12 || Math.hypot(px6 - gp.x, py6 - gp.y) < 18) continue;
          for (y = py6 - 4; y <= py6 + 4; y++) for (x = px6 - 4; x <= px6 + 4; x++) {
            if (!inb(x, y)) continue; var dh = Math.hypot(x - px6, y - py6), ih = I(x, y);
            if (dh < pr) { MT[ih] = M.spring; L.tiles[ih] = 2; Z[ih] = 1; } else if (dh < pr + 1.6) { MT[ih] = hp % 3 ? M.sinter : M.algaeO; Z[ih] = 1; }
          }
        }
        water(Math.floor(W * 0.86), Math.floor(H * 0.2), 14, 9);
        mark('黃石湖', Math.floor(W * 0.86), Math.floor(H * 0.2) + 10);
        road = [[2, gyW], [Math.floor(W * 0.2), Math.floor(H * 0.6)], [gp.x + 4, gp.y + 15], [of.x - 4, of.y + 5], [Math.floor(W * 0.8), Math.floor(H * 0.5)], [W - 3, gyE]];
        lord = { x: of.x + 4, y: of.y + 2 };
        chestsAt.push({ x: gp.x - 12, y: gp.y + 9 }, { x: of.x - 7, y: of.y - 3 });
        lmPts.push(gp, of);
      } else if (Wd.key === 'jt') {
        // ---- 約書亞樹：沙漠裡一堆一堆的花崗岩巨石，約書亞樹到處都是 ----
        road = [[2, gyW], [Math.floor(W * 0.28), Math.floor(H * 0.55)], [Math.floor(W * 0.5), Math.floor(H * 0.62)], [Math.floor(W * 0.72), Math.floor(H * 0.45)], [W - 3, gyE]];
        for (var bc = 0; bc < 11; bc++) {
          var cx7 = Math.floor(W * (0.08 + h2(bc, 1, k0) * 0.86)), cy7 = Math.floor(H * (0.1 + h2(bc, 2, k0) * 0.8));
          if (segD(cx7, cy7) < 9) continue;
          for (var bb = 0; bb < 6; bb++) dome(cx7 + (h2(bc, bb + 3, k0) - 0.5) * 9, cy7 + (h2(bb, bc + 9, k0) - 0.5) * 6, 2 + h2(bc, bb, 17) * 2.6, 3 + h2(bb, bc, 19) * 6, M.granite);
        }
        var sk = { x: Math.floor(W * 0.36), y: Math.floor(H * 0.42) }, ar = { x: Math.floor(W * 0.62), y: Math.floor(H * 0.78) };
        flat(sk.x, sk.y, 4, 7, 1); flat(ar.x, ar.y, 4, 7, 1);
        landmark('skullrock', sk.x, sk.y); mark('骷髏岩', sk.x, sk.y + 2);
        landmark('archrock', ar.x, ar.y); mark('拱門岩', ar.x, ar.y + 2);
        lord = { x: sk.x + 3, y: sk.y + 3 };
        chestsAt.push({ x: ar.x + 4, y: ar.y + 1 }, { x: Math.floor(W * 0.15), y: Math.floor(H * 0.3) });
        lmPts.push(sk, ar);
      } else if (Wd.key === 'ymy') {
        // ---- 圓明園：福海與蓬島、西洋樓的大水法遺址、萬花陣迷宮 ----
        road = [[2, gyW], [Math.floor(W * 0.25), Math.floor(H * 0.62)], [Math.floor(W * 0.5), Math.floor(H * 0.55)], [Math.floor(W * 0.68), Math.floor(H * 0.5)], [W - 3, gyE]];
        var fh = { x: Math.floor(W * 0.27), y: Math.floor(H * 0.28) };
        water(fh.x, fh.y, 17, 11);
        for (y = fh.y - 3; y <= fh.y + 3; y++) for (x = fh.x - 4; x <= fh.x + 4; x++) if (Math.hypot((x - fh.x) / 1.3, y - fh.y) < 3.2) { var ii7 = I(x, y); MT[ii7] = M.marble; Z[ii7] = 2; L.tiles[ii7] = 0; LMK[ii7] = 1; }
        landmark('pavilion', fh.x, fh.y + 1);
        mark('福海・蓬島瑤台', fh.x, fh.y + 6);
        var xy = { x: Math.floor(W * 0.68), y: Math.floor(H * 0.3) };
        for (y = xy.y - 7; y <= xy.y + 7; y++) for (x = xy.x - 16; x <= xy.x + 16; x++) setZ(x, y, 2, M.marble), inb(x, y) && (LMK[I(x, y)] = 1);
        for (y = xy.y + 8; y <= xy.y + 10; y++) for (x = xy.x - 2; x <= xy.x + 2; x++) setZ(x, y, 1, M.step);
        water(xy.x, xy.y + 3, 4, 2);
        landmark('dashuifa', xy.x, xy.y - 2);
        [[-12, -4], [-9, 4], [10, -4], [13, 3], [-14, 1], [7, 5]].forEach(function (c, n) { var qx = xy.x + c[0], qy = xy.y + c[1]; L.props.push({ kind: 'ruincol', x: qx, y: qy, v: n }); L.tiles[I(qx, qy)] = 3; });
        mark('大水法遺址', xy.x, xy.y + 6);
        // 萬花陣：用樹籬圍成的迷宮 (深度優先挖出來，保證走得通)
        var mz = { x: Math.floor(W * 0.36), y: Math.floor(H * 0.8) }, MW = 9, MH = 5, ox = mz.x - MW, oy = mz.y - MH;
        for (y = oy; y <= oy + MH * 2; y++) for (x = ox; x <= ox + MW * 2; x++) if (inb(x, y)) { var im = I(x, y); Z[im] = 3; MT[im] = M.hedge; LMK[im] = 1; }
        var seenM = {}, stack = [[0, MH - 1]]; seenM[0 + ',' + (MH - 1)] = 1;
        var cell = function (cx, cy) { setZ(ox + cx * 2 + 1, oy + cy * 2 + 1, 1, M.marble); };
        cell(0, MH - 1);
        while (stack.length) {
          var top = stack[stack.length - 1], nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(function (d) { var nx = top[0] + d[0], ny = top[1] + d[1]; return nx >= 0 && ny >= 0 && nx < MW && ny < MH && !seenM[nx + ',' + ny]; });
          if (!nb.length) { stack.pop(); continue; }
          var dpick = nb[Math.floor(rnd() * nb.length)], nx2 = top[0] + dpick[0], ny2 = top[1] + dpick[1];
          setZ(ox + top[0] * 2 + 1 + dpick[0], oy + top[1] * 2 + 1 + dpick[1], 1, M.marble); cell(nx2, ny2);
          seenM[nx2 + ',' + ny2] = 1; stack.push([nx2, ny2]);
        }
        setZ(ox + 1, oy + MH * 2, 1, M.marble); setZ(ox + MW * 2 - 1, oy, 1, M.marble);   // 入口、出口
        for (x = ox - 1; x <= ox + MW * 2 + 1; x++) { setZ(x, oy + MH * 2 + 1, 1, M.dirt); setZ(x, oy - 1, 1, M.dirt); }
        mark('萬花陣', mz.x, oy + MH * 2 + 2);
        chestsAt.push({ x: ox + MW, y: oy + MH }, { x: xy.x + 14, y: xy.y + 5 });
        lord = { x: xy.x - 4, y: xy.y + 4 };
        lmPts.push(fh, xy, mz);
        L.shoreProps = 'willow';
      } else if (Wd.key === 'zjj') {
        // ---- 張家界：上百根石英砂岩柱，頂上長著松樹；谷底是金鞭溪 ----
        road = [[2, gyW], [Math.floor(W * 0.3), Math.floor(H * 0.68)], [Math.floor(W * 0.55), Math.floor(H * 0.55)], [Math.floor(W * 0.78), Math.floor(H * 0.42)], [W - 3, gyE]];
        for (x = 0; x < W; x++) { var sy8 = Math.round(H * 0.82 + 5 * Math.sin(x / 13 + k0)); for (var o8 = 0; o8 <= 1; o8++) if (inb(x, sy8 + o8)) { var is8 = I(x, sy8 + o8); MT[is8] = M.water; Z[is8] = 0; L.tiles[is8] = 2; } }
        var tallest = null, pillars = [];
        for (var pc = 0; pc < 160; pc++) {
          var px8 = 3 + Math.floor(rnd() * (W - 6)), py8 = 3 + Math.floor(rnd() * (H - 6)), pr8 = 1.4 + rnd() * 2.2, ph = 14 + Math.floor(rnd() * 22);
          if (segD(px8, py8) < pr8 + 3.5 || Math.hypot(px8 - 6, py8 - gyW) < 10) continue;
          if (pillars.some(function (q) { return Math.hypot(q[0] - px8, q[1] - py8) < q[2] + pr8 + 2; })) continue;
          pillars.push([px8, py8, pr8]);
          for (y = Math.floor(py8 - pr8 - 1); y <= py8 + pr8 + 1; y++) for (x = Math.floor(px8 - pr8 - 1); x <= px8 + pr8 + 1; x++) {
            if (!inb(x, y)) continue; var dp = Math.hypot(x + 0.5 - px8, y + 0.5 - py8) + (h2(x, y, pc) - 0.5) * 0.8, ip = I(x, y);
            if (dp <= pr8 && ph > Z[ip]) { Z[ip] = ph; MT[ip] = M.karst; LMK[ip] = 1; if (L.tiles[ip] === 2) L.tiles[ip] = 0; }
          }
          if (pr8 > 2 && rnd() < 0.8) { L.props.push({ kind: rnd() < 0.7 ? 'pine' : 'oak', x: px8, y: py8, v: pc % 4 }); L.tiles[I(px8, py8)] = 3; }
          if (!tallest || ph > tallest.h) tallest = { x: px8, y: py8, h: ph, r: pr8 };
        }
        if (tallest) mark('南天一柱', tallest.x, tallest.y + Math.ceil(tallest.r) + 1);
        mark('金鞭溪', Math.floor(W * 0.4), Math.round(H * 0.82 + 5 * Math.sin(W * 0.4 / 13 + k0)) + 3);
        lord = { x: Math.floor(W * 0.55), y: Math.floor(H * 0.55) + 2 };
        chestsAt.push({ x: Math.floor(W * 0.2), y: Math.floor(H * 0.72) }, { x: Math.floor(W * 0.68), y: Math.floor(H * 0.5) });
        lmPts.push({ x: Math.floor(W * 0.5), y: Math.floor(H * 0.4) });
      } else if (Wd.key === 'gl') {
        // ---- 桂林山水：漓江兩岸一座座圓圓的石灰岩山，江上有竹筏，象鼻山伸進江裡 ----
        var ryF = function (x) { return Math.round(H * 0.46 + 11 * Math.sin(x / 26 + k0) + 3 * Math.sin(x / 9)); };
        for (x = 0; x < W; x++) for (var o9 = -2; o9 <= 2; o9++) { var yy9 = ryF(x) + o9; if (inb(x, yy9)) { var iw = I(x, yy9); MT[iw] = M.water; Z[iw] = 0; L.tiles[iw] = 2; } }
        road = [[2, gyW], [Math.floor(W * 0.3), ryF(Math.floor(W * 0.3)) + 12], [Math.floor(W * 0.52), ryF(Math.floor(W * 0.52)) + 6], [Math.floor(W * 0.58), ryF(Math.floor(W * 0.58)) - 6], [Math.floor(W * 0.8), ryF(Math.floor(W * 0.8)) - 12], [W - 3, gyE]];
        for (var kc = 0; kc < 40; kc++) {
          var kx = 4 + Math.floor(rnd() * (W - 8)), ky = 4 + Math.floor(rnd() * (H - 8)), kr = 3.5 + rnd() * 4, kh = 10 + Math.floor(rnd() * 14);
          if (segD(kx, ky) < kr + 3 || Math.abs(ky - ryF(kx)) < kr + 3 || Math.hypot(kx - 6, ky - gyW) < 12) continue;
          dome(kx, ky, kr, kh, M.karst, true);
        }
        var eh = { x: Math.floor(W * 0.4) }; eh.y = ryF(eh.x) - 3;
        landmark('trunkhill', eh.x, eh.y); reveal(eh.x, eh.y, 3); mark('象鼻山', eh.x, eh.y - 4);
        [0.2, 0.7].forEach(function (fx) { var rx9 = Math.floor(W * fx); landmark('raft', rx9, ryF(rx9)); });
        mark('漓江', Math.floor(W * 0.62), ryF(Math.floor(W * 0.62)) + 4);
        lord = { x: Math.floor(W * 0.52), y: ryF(Math.floor(W * 0.52)) + 6 };
        chestsAt.push({ x: Math.floor(W * 0.15), y: ryF(Math.floor(W * 0.15)) + 5 }, { x: Math.floor(W * 0.85), y: ryF(Math.floor(W * 0.85)) - 6 });
        lmPts.push(eh);
      } else if (Wd.key === 'angkor') {
        // ---- 吳哥窟：方形護城河、西邊的參道、三層台基上的五座蓮花塔；北邊叢林裡是巴戎寺的佛面塔 ----
        var ak = { x: Math.floor(W * 0.56), y: Math.floor(H * 0.38) }, mrx = 30, mry = 22;
        road = [[2, gyW], [Math.floor(W * 0.3), Math.floor(H * 0.8)], [Math.floor(W * 0.75), Math.floor(H * 0.82)], [W - 3, gyE]];
        flat(ak.x, ak.y, mrx + 2, mrx + 8, 2);
        for (y = ak.y - mry; y <= ak.y + mry; y++) for (x = ak.x - mrx; x <= ak.x + mrx; x++) {
          if (!inb(x, y)) continue; var iak = I(x, y), exa = Math.abs(x - ak.x), eya = Math.abs(y - ak.y);
          if (exa > mrx - 4 || eya > mry - 4) {
            if (eya <= 1 && x < ak.x) { MT[iak] = M.sandstone; Z[iak] = 2; LMK[iak] = 1; }          // 西邊的參道
            else { MT[iak] = M.water; Z[iak] = 1; L.tiles[iak] = 2; }                              // 護城河
          } else { MT[iak] = M.grass; Z[iak] = 2; }
        }
        for (x = ak.x - mrx; x <= ak.x - 9; x++) for (var oak = -1; oak <= 1; oak++) { setZ(x, ak.y + oak, 2, M.sandstone, 1); LMK[I(x, ak.y + oak)] = 1; L.tiles[I(x, ak.y + oak)] = 0; }
        [[16, 11], [12, 8], [8, 5]].forEach(function (T, n) {                                       // 三層台基 (每層 3 高)
          for (var y = ak.y - T[1]; y <= ak.y + T[1]; y++) for (var x = ak.x - T[0]; x <= ak.x + T[0]; x++) { setZ(x, y, 2 + (n + 1) * 3, M.sandstone); LMK[I(x, y)] = 1; }
        });
        for (var sak = 0; sak <= 9; sak++) for (oak = -1; oak <= 1; oak++) setZ(ak.x - 17 + sak, ak.y + oak, Math.min(11, 2 + sak), M.step, 1);   // 西面的石階
        landmark('angkor', ak.x + 1, ak.y - 1);
        mark('吳哥窟', ak.x, ak.y + 7); mark('護城河', ak.x, ak.y + mry + 1);
        L.trails = [[[Math.floor(W * 0.3), Math.floor(H * 0.8)], [ak.x - mrx - 4, ak.y + 10], [ak.x - mrx - 4, ak.y], [ak.x - mrx, ak.y]]];
        var byk = Math.floor(H * 0.18);
        for (var ftk = 0; ftk < 5; ftk++) { var fxk = Math.floor(W * (0.08 + ftk * 0.05)), fyk = byk + (ftk % 2) * 6; flat(fxk, fyk, 2, 4, Z[I(fxk, fyk)]); landmark('facetower', fxk, fyk, ftk); }
        mark('巴戎寺・微笑佛面', Math.floor(W * 0.18), byk + 9);
        for (var rck = 0; rck < 7; rck++) { var qxk = Math.floor(W * (0.08 + rnd() * 0.25)), qyk = Math.floor(H * (0.32 + rnd() * 0.22)); if (inb(qxk, qyk) && L.tiles[I(qxk, qyk)] === 0) { L.props.push({ kind: 'ruincol', x: qxk, y: qyk, v: rck }); L.tiles[I(qxk, qyk)] = 3; } }
        lord = { x: ak.x - 6, y: ak.y + 2 };
        chestsAt.push({ x: ak.x + 6, y: ak.y + 3 }, { x: Math.floor(W * 0.14), y: byk + 4 });
        lmPts.push(ak);
      } else if (Wd.key === 'fuji') {
        // ---- 富士山：螺旋登山道繞到積雪的山頂火山口；山腳河口湖、五重塔 ----
        var fj = { x: Math.floor(W * 0.6), y: Math.floor(H * 0.4) }, FR = 34, FZ = 44;
        flat(fj.x, fj.y, FR + 1, FR + 6, 1);
        spiral(fj.x, fj.y, FR, 8.5, FZ, M.snow, M.rock);
        for (y = fj.y - FR; y <= fj.y + FR; y++) for (x = fj.x - FR; x <= fj.x + FR; x++) {
          if (!inb(x, y)) continue; var ifj = I(x, y); if (!LMK[ifj]) continue;
          MT[ifj] = Z[ifj] > FZ * 0.62 ? M.snow : Z[ifj] > FZ * 0.3 ? M.ash : M.rock;
        }
        landmark('torii', fj.x, fj.y - 1);
        mark('富士山頂', fj.x, fj.y + 2); mark('登山口', fj.x + FR - 2, fj.y - 2);
        var lkf = { x: Math.floor(W * 0.17), y: Math.floor(H * 0.3) };
        water(lkf.x, lkf.y, 13, 7); mark('河口湖', lkf.x, lkf.y + 8);
        var pgf = { x: Math.floor(W * 0.2), y: Math.floor(H * 0.86) };
        for (y = pgf.y - 5; y <= pgf.y + 3; y++) for (x = pgf.x - 6; x <= pgf.x + 6; x++) if (inb(x, y)) { var ipf = I(x, y), dpf = Math.hypot(x - pgf.x, (y - pgf.y) * 1.4); if (dpf < 6) { Z[ipf] = Math.max(Z[ipf], Math.round(5 - dpf * 0.7)); LMK[ipf] = 1; } }
        landmark('pagoda', pgf.x, pgf.y); mark('新倉山・五重塔', pgf.x, pgf.y + 2);
        road = [[2, gyW], [Math.floor(W * 0.3), fj.y + FR + 3], [fj.x + FR + 4, fj.y + FR + 2], [fj.x + FR + 4, fj.y + 2], [W - 3, gyE]];
        L.trails = [[[Math.floor(W * 0.3), fj.y + FR + 3], [pgf.x + 4, pgf.y + 2]]];
        lord = { x: fj.x + 1, y: fj.y + 2 };
        chestsAt.push({ x: fj.x - 1, y: fj.y + 2 }, { x: pgf.x - 3, y: pgf.y + 1 });
        lmPts.push(fj, pgf);
      } else if (Wd.key === 'machu') {
        // ---- 馬丘比丘：一層層梯田爬上山脊，山頂廣場上的石屋群；南面一道長石階；北邊的華納比丘峰 ----
        var mc = { x: Math.floor(W * 0.5), y: Math.floor(H * 0.46) }, TX = 30, TY = 16, NT = 9;
        flat(mc.x, mc.y, TX + 3, TX + 9, 2);
        for (y = mc.y - TY; y <= mc.y + TY; y++) for (x = mc.x - TX; x <= mc.x + TX; x++) {
          if (!inb(x, y)) continue; var tqm = Math.max(Math.abs(x - mc.x) / TX, Math.abs(y - mc.y) / TY);
          if (tqm > 1) continue; var tnm = Math.min(NT - 1, Math.floor((1 - tqm) * NT * 1.5)), itm = I(x, y);
          Z[itm] = 2 + (tnm + 1) * 2; MT[itm] = tnm === NT - 1 ? M.grass : M.terrace; LMK[itm] = 1;
        }
        for (var stm = 1; stm <= 18; stm++) for (var om = -1; om <= 1; om++) setZ(mc.x + om, mc.y + 6 + stm, Math.max(2, 20 - stm), M.step, 1);
        [[-9, -4, 0], [-5, -4, 1], [-1, -5, 0], [4, -4, 1], [8, -4, 0], [-8, 1, 1], [7, 1, 0], [10, -1, 1]].forEach(function (hq) { landmark('stonehut', mc.x + hq[0], mc.y + hq[1], hq[2]); });
        mark('天空之城・馬丘比丘', mc.x, mc.y + 4);
        var hpm = { x: mc.x + 22, y: Math.floor(H * 0.13) };
        dome(hpm.x, hpm.y, 11, 34, M.karst, true); mark('華納比丘峰', hpm.x, hpm.y + 12);
        road = [[2, gyW], [Math.floor(W * 0.3), mc.y + 28], [mc.x, mc.y + 27], [Math.floor(W * 0.75), mc.y + 27], [W - 3, gyE]];
        L.trails = [[[mc.x, mc.y + 27], [mc.x, mc.y + 25]]];
        lord = { x: mc.x, y: mc.y + 2 };
        chestsAt.push({ x: mc.x - 11, y: mc.y }, { x: mc.x + 11, y: mc.y + 3 });
        lmPts.push(mc, hpm);
      } else if (Wd.key === 'colos') {
        // ---- 羅馬競技場：橢圓形拱廊外牆、一圈圈的看台 (南北有石階)，路從東西兩個大門穿過競技場 ----
        var co = { x: Math.floor(W * 0.5), y: Math.floor(H * 0.44) }, CX = 24, CY = 17, AX = 11, AY = 7;
        var tierZ = function (x, y) {
          var eo = Math.hypot((x - co.x) / CX, (y - co.y) / CY), ei = Math.hypot((x - co.x) / AX, (y - co.y) / AY);
          if (eo > 1) return -1; if (ei <= 1) return 1; if (eo > 0.93) return 14;
          return 2 + 2 * Math.max(0, Math.min(5, Math.floor(Math.min(1, (eo - 0.44) / 0.5) * 6)));
        };
        flat(co.x, co.y, CX + 2, CX + 6, 1);
        for (y = co.y - CY - 1; y <= co.y + CY + 1; y++) for (x = co.x - CX - 1; x <= co.x + CX + 1; x++) {
          if (!inb(x, y)) continue; var zc2 = tierZ(x, y), ico = I(x, y); if (zc2 < 0) continue;
          Z[ico] = zc2; MT[ico] = zc2 === 1 ? M.sand : zc2 === 14 ? M.travertine : M.slab; LMK[ico] = 1;
        }
        for (x = co.x - CX - 1; x <= co.x + CX + 1; x++) for (var oco = -1; oco <= 1; oco++) { var igo = I(x, co.y + oco); if (Z[igo] > 1) { Z[igo] = 1; MT[igo] = M.slab; } }   // 東西大門的通道
        [-1, 1].forEach(function (sd) {                                                                // 南北的石階：從場邊往外一路爬上看台
          var prev = 1;
          for (var k = 0; k < CY; k++) { var yy = co.y + sd * (AY + 1 + k), tz = tierZ(co.x, yy); if (tz < 0 || tz === 14) break; prev = Math.min(prev + 1, Math.max(tz, prev)); for (var o = 0; o <= 1; o++) setZ(co.x + o, yy, prev, M.step, 1); }
        });
        mark('羅馬競技場', co.x, co.y + 2);
        var fo = { x: Math.floor(W * 0.18), y: Math.floor(H * 0.2) };
        flat(fo.x, fo.y, 10, 14, 1);
        for (y = fo.y - 6; y <= fo.y + 6; y++) for (x = fo.x - 11; x <= fo.x + 11; x++) if (inb(x, y)) { MT[I(x, y)] = M.slab; LMK[I(x, y)] = 1; }
        [[-9, -4], [-5, -4], [-1, -4], [3, -4], [7, -4], [-9, 3], [-4, 3], [6, 3], [9, 2]].forEach(function (c, n) { var qx = fo.x + c[0], qy = fo.y + c[1]; L.props.push({ kind: 'ruincol', x: qx, y: qy, v: n }); L.tiles[I(qx, qy)] = 3; });
        mark('古羅馬廣場', fo.x, fo.y + 7);
        var acr = { x: Math.floor(W * 0.8), y: Math.floor(H * 0.74) };
        flat(acr.x, acr.y, 3, 6, 1); landmark('arch', acr.x, acr.y); mark('凱旋門', acr.x, acr.y + 2);
        road = [[2, gyW], [co.x - CX - 6, co.y], [co.x + CX + 6, co.y], [W - 3, gyE]];
        L.trails = [[[co.x - CX - 6, co.y], [fo.x + 4, fo.y + 7]], [[co.x + CX + 6, co.y], [acr.x, acr.y + 3]]];
        lord = { x: co.x, y: co.y + 2 };
        chestsAt.push({ x: co.x - 5, y: co.y - 2 }, { x: fo.x, y: fo.y }, { x: co.x + 1, y: co.y - AY - 4 });
        lmPts.push(co, fo, acr);
      } else if (Wd.key === 'vic') {
        // ---- 維多利亞瀑布：高原上的尚比西河整排掉進橫切的深谷 (水簾)；路從大橋過谷、從上游的橋過河 ----
        var PZ = 14, gyv = function (x) { return Math.round(H * 0.5 + 3 * Math.sin(x / 19 + k0)); };
        var rv = function (y) { return Math.round(W * 0.55 + 6 * Math.sin(y / 14 + k0)); };
        for (y = 0; y < H; y++) for (x = 0; x < W; x++) Z[I(x, y)] = PZ + Math.floor(fbm(x, y, 20, k0) * 2);
        for (y = 0; y < H; y++) for (x = 0; x < W; x++) {                      // 河：上游窄，越接近谷口越寬
          var hw = 5 + Math.max(0, y - 22) * 0.9; if (y >= gyv(x) - 3 || Math.abs(x - rv(y)) > hw) continue;
          var irv = I(x, y); MT[irv] = M.water; Z[irv] = PZ - 1; L.tiles[irv] = 2;
        }
        for (x = 0; x < W; x++) {
          for (var ogv = -2; ogv <= 2; ogv++) { var ygv = gyv(x) + ogv; if (!inb(x, ygv)) continue; var igv = I(x, ygv); MT[igv] = M.water; Z[igv] = 0; L.tiles[igv] = 2; }
          var yt = gyv(x) - 3; if (inb(x, yt) && inb(x, yt - 1) && MT[I(x, yt - 1)] === M.water) { var itv = I(x, yt); MT[itv] = M.falls; Z[itv] = PZ - 1; L.tiles[itv] = 2; }   // 河水到谷緣：瀑布頂
        }
        var bxv = Math.floor(W * 0.22), rx0 = rv(gyv(rv(40)) - 4);
        mark('維多利亞瀑布', rx0, gyv(rx0) + 4); mark('尚比西河', rv(14) + 9, 14); mark('維多利亞瀑布大橋', bxv + 3, gyv(bxv) + 4);
        mark('魔鬼池', rx0 + 14, gyv(rx0 + 14) - 5);
        road = [[2, gyW], [bxv - 6, gyv(bxv) + 12], [bxv, gyv(bxv) + 6], [bxv, gyv(bxv) - 6], [bxv + 10, 18], [Math.floor(W * 0.88), 18], [W - 3, gyE]];
        lord = { x: Math.floor(W * 0.8), y: gyv(Math.floor(W * 0.8)) + 10 };
        chestsAt.push({ x: Math.floor(W * 0.12), y: Math.floor(H * 0.2) }, { x: Math.floor(W * 0.85), y: Math.floor(H * 0.85) });
        lmPts.push({ x: rx0, y: gyv(rx0) });
      } else if (Wd.key === 'taj') {
        // ---- 泰姬瑪哈陵：南邊紅砂岩大門 → 倒影水池與四分花園 → 北邊大理石高台上的陵墓，後面是亞穆納河 ----
        var tj = { x: Math.floor(W * 0.55), y: Math.floor(H * 0.2) }, GW = 22, gTop = tj.y + 8, gBot = Math.floor(H * 0.72);
        for (x = 0; x < W; x++) for (y = 0; y < Math.round(H * 0.06 + 2 * Math.sin(x / 15 + k0)); y++) { var iyt = I(x, y); MT[iyt] = M.water; Z[iyt] = 0; L.tiles[iyt] = 2; }
        flat(tj.x, (gTop + gBot) / 2, GW + 2, GW + 8, 1);
        for (y = gTop; y <= gBot; y++) for (x = tj.x - GW; x <= tj.x + GW; x++) { if (!inb(x, y)) continue; var itj = I(x, y); Z[itj] = 1; MT[itj] = M.grass; LMK[itj] = 1; }
        for (y = gTop; y <= gBot; y++) for (var owt = -2; owt <= 2; owt++) setZ(tj.x + owt, y, 1, M.marble);
        var midY = Math.round((gTop + gBot) / 2);
        for (x = tj.x - GW; x <= tj.x + GW; x++) for (owt = -1; owt <= 1; owt++) setZ(x, midY + owt, 1, M.marble);
        for (y = gTop + 5; y <= gBot - 3; y++) if (Math.abs(y - midY) > 3) { var ipw = I(tj.x, y); MT[ipw] = M.water; L.tiles[ipw] = 2; }     // 倒影水池
        for (y = midY - 2; y <= midY + 2; y++) for (x = tj.x - 2; x <= tj.x + 2; x++) if (Math.abs(x - tj.x) + Math.abs(y - midY) <= 2) setZ(x, y, 2, M.marble);
        for (y = gTop + 2; y < gBot - 1; y += 3) [-4, 4].forEach(function (dx) { var cx = tj.x + dx; if (Math.abs(y - midY) > 2 && inb(cx, y)) { L.props.push({ kind: 'cypress', x: cx, y: y, v: y }); L.tiles[I(cx, y)] = 3; } });
        for (y = tj.y - 5; y <= tj.y + 5; y++) for (x = tj.x - 10; x <= tj.x + 10; x++) { setZ(x, y, 5, M.marble); if (inb(x, y)) { LMK[I(x, y)] = 1; L.tiles[I(x, y)] = 0; } }
        for (var tst = 0; tst < 4; tst++) for (owt = -2; owt <= 2; owt++) setZ(tj.x + owt, tj.y + 6 + tst, 4 - tst, M.step, 1);
        landmark('taj', tj.x, tj.y);
        for (y = gBot + 1; y <= gBot + 2; y++) for (x = tj.x - GW - 1; x <= tj.x + GW + 1; x++) setZ(x, y, 1, M.redstone);
        landmark('tajgate', tj.x, gBot + 2); for (owt = -1; owt <= 1; owt++) for (y = gBot + 1; y <= gBot + 3; y++) L.tiles[I(tj.x + owt, y)] = 0;
        mark('泰姬瑪哈陵', tj.x, tj.y + 10); mark('倒影水池', tj.x + 4, midY + 6); mark('亞穆納河', Math.floor(W * 0.2), 8);
        road = [[2, gyW], [Math.floor(W * 0.3), gBot + 9], [Math.floor(W * 0.8), gBot + 9], [W - 3, gyE]];
        L.trails = [[[tj.x, gBot + 9], [tj.x, gBot + 4]]];
        lord = { x: tj.x - 4, y: tj.y + 3 };
        chestsAt.push({ x: tj.x + 7, y: tj.y + 3 }, { x: tj.x - GW + 2, y: gTop + 2 });
        lmPts.push(tj);
      }
    }

    // ---- 主路：從西邊入口一路接到東邊出口，坡度每格最多 1 層 ----
    // 世界奇景：路跟著「原本的」地形高低 (不然前一格壓平的高度會一路延續，變成一條高架橋)
    var Z0 = Wd.key ? Z.slice() : null;
    [road].concat(L.trails || []).forEach(function (road) {
    var prevZ = null, last = null;
    for (var s = 0; s < road.length - 1; s++) {
      var A0 = road[s], A1 = road[s + 1], n = Math.ceil(Math.hypot(A1[0] - A0[0], A1[1] - A0[1]) * 2);
      for (var j = 0; j <= n; j++) {
        var rx = Math.round(A0[0] + (A1[0] - A0[0]) * j / n), ry = Math.round(A0[1] + (A1[1] - A0[1]) * j / n);
        if (!inb(rx, ry) || (last && last[0] === rx && last[1] === ry)) continue;
        last = [rx, ry];
        var ri0 = I(rx, ry), zz = Z0 ? Z0[ri0] : Z[ri0];
        if (prevZ != null) zz = Math.max(prevZ - 1, Math.min(prevZ + 1, zz));
        prevZ = zz;
        for (var oy = -1; oy <= 1; oy++) for (var ox = -1; ox <= 1; ox++) {
          var qx2 = rx + ox, qy2 = ry + oy; if (!inb(qx2, qy2)) continue; var qi = I(qx2, qy2);
          if (PR[qi] && (ox || oy)) continue;
          if (MT[qi] === M.brick && (ox || oy)) continue;
          Z[qi] = zz; PR[qi] = 1; if (L.tiles[qi] === 2) L.tiles[qi] = 0;
          if (MT[qi] !== M.step && MT[qi] !== M.slab) MT[qi] = Wd.road ? M[Wd.road] : ri === 5 ? M.ash : ri === 4 ? M.rock : M.dirt;
          if (L.tiles[qi] === 3) { L.tiles[qi] = 0; L.props = L.props.filter(function (p) { return p.lm || p.y * W + p.x !== qi; }); }
        }
      }
    }
    });
    // 路面之間的高低差壓到每格最多 1 層 (不然交錯的路格會被當成峭壁，把路切斷)
    if (Z0) for (var pass = 0, chg = 1; pass < 60 && chg; pass++) {
      chg = 0;
      for (i = 0; i < W * H; i++) {
        if (!PR[i]) continue;
        var xi0 = i % W;
        [xi0 > 0 ? i - 1 : -1, xi0 < W - 1 ? i + 1 : -1, i - W, i + W].forEach(function (jj) {
          if (jj < 0 || jj >= W * H || !PR[jj]) return;
          if (Z[i] > Z[jj] + 1) { Z[i] = Z[jj] + 1; chg = 1; }
        });
      }
    }
    // 地圖邊緣
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) if (x === 0 || y === 0 || x === W - 1 || y === H - 1) { var bi = I(x, y); if (!(PR[bi] && (x === 0 || x === W - 1))) L.tiles[bi] = 2; }

    // ---- 高度差 > 1 的地方變峭壁 ----
    var mk = [];
    for (i = 0; i < W * H; i++) {
      if (L.tiles[i] !== 0) continue;
      var xi = i % W;
      [xi < W - 1 ? i + 1 : -1, i + W < W * H ? i + W : -1].forEach(function (jj) {
        if (jj < 0 || L.tiles[jj] !== 0 || Math.abs(Z[i] - Z[jj]) <= 1) return;
        var victim = PR[i] && !PR[jj] ? jj : PR[jj] && !PR[i] ? i : Z[i] > Z[jj] ? i : jj;
        mk.push(victim);
      });
    }
    mk.forEach(function (v) { L.tiles[v] = 2; });

    // ---- 入口、出口、傳送點 ----
    var west = { x: 1, y: road[0][1] }, east = { x: W - 2, y: road[road.length - 1][1] };
    L.tiles[I(0, west.y)] = 2; L.tiles[I(W - 1, east.y)] = 2;
    L.westIn = { x: 4, y: west.y }; L.eastIn = { x: W - 5, y: east.y };
    L.objs.push({ kind: 'road', x: 1.5, y: west.y + 0.5, to: ri === 0 ? 'town' : ri - 1, side: 'east' });
    if (ri < WORLD.length - 1) L.objs.push({ kind: 'road', x: W - 1.5, y: east.y + 0.5, to: ri + 1, side: 'west' });
    var d = L.dist(L.westIn.x, L.westIn.y);
    // 走不到的地方：封起來 (之後不會有怪或寶箱生在那裡)
    for (i = 0; i < W * H; i++) if (L.tiles[i] === 0 && d[i] < 0) L.tiles[i] = 2;
    L.wpAt = { x: 7, y: west.y };
    for (var t2 = 0; t2 < 40 && (L.solid(L.wpAt.x, L.wpAt.y) || L.solid(L.wpAt.x, L.wpAt.y + 1)); t2++) L.wpAt = { x: 6 + (t2 % 4), y: west.y - 2 + Math.floor(t2 / 4) % 5 };
    L.objs.push({ kind: 'waypoint', x: L.wpAt.x + 0.5, y: L.wpAt.y - 0.5, world: ri });
    L.wpAt = { x: L.wpAt.x, y: L.wpAt.y + 1 };
    if (L.solid(L.wpAt.x, L.wpAt.y)) L.wpAt = L.westIn;
    L.start = L.westIn;

    var cells = []; for (i = 0; i < W * H; i++) if (L.tiles[i] === 0 && d[i] >= 0) cells.push(i);
    function open1(x, y) { for (var a = -1; a <= 1; a++) for (var b = -1; b <= 1; b++) if (L.solid(x + a, y + b) || Math.abs(Z[I(x + a, y + b)] - Z[I(x, y)]) > 1) return false; return true; }
    function nearCell(p) {                         // 離 p 最近、可以站的格子
      var best = null, bd = 1e9;
      for (var y = p.y - 6; y <= p.y + 6; y++) for (var x = p.x - 6; x <= p.x + 6; x++) {
        if (!inb(x, y) || L.tiles[I(x, y)] !== 0 || d[I(x, y)] < 0) continue;
        var dd = Math.hypot(x - p.x, y - p.y); if (dd < bd) { bd = dd; best = { x: x, y: y }; }
      }
      return best;
    }
    function freeSpot(minD) {
      for (var k = 0; k < 300; k++) {
        var c = cells[Math.floor(rnd() * cells.length)], x = c % W, y = (c / W) | 0;
        if (d[c] < minD || !open1(x, y)) continue;
        if (L.objs.some(function (o) { return Math.abs(o.x - x) < 4 && Math.abs(o.y - y) < 4; })) continue;
        return { x: x, y: y };
      }
      return null;
    }
    // 樹、石頭
    var PROPS = Wd.props || [['oak', 'pine'], ['cactus', 'palm'], ['palm', 'oak'], ['pine', 'tomb'], ['snowpine', 'icespike'], ['spike', 'bonepile']][ri];
    for (var pp = 0; pp < W * H * (Wd.dens || 0.012); pp++) {
      var c3 = cells[Math.floor(rnd() * cells.length)];
      if (PR[c3] || LMK[c3] || MT[c3] === M.step || L.tiles[c3] !== 0) continue;
      var x3 = c3 % W, y3 = (c3 / W) | 0;
      if (Math.hypot(x3 - L.westIn.x, y3 - L.westIn.y) < 6 || Math.hypot(x3 - L.eastIn.x, y3 - L.eastIn.y) < 6) continue;
      if (!open1(x3, y3)) continue;
      L.tiles[c3] = 3; L.props.push({ kind: PROPS[rnd() < 0.7 ? 0 : 1], x: x3, y: y3, v: Math.floor(rnd() * 4) });
    }
    // 湖邊的垂柳 (圓明園)
    if (L.shoreProps) for (var sp2 = 0; sp2 < cells.length; sp2++) {
      var c4 = cells[sp2], x4 = c4 % W, y4 = (c4 / W) | 0;
      if (PR[c4] || LMK[c4] || L.tiles[c4] !== 0 || rnd() > 0.3) continue;
      if (![[1, 0], [-1, 0], [0, 1], [0, -1]].some(function (dd) { return inb(x4 + dd[0], y4 + dd[1]) && MT[I(x4 + dd[0], y4 + dd[1])] === M.water; })) continue;
      if (L.props.some(function (p) { return Math.abs(p.x - x4) < 3 && Math.abs(p.y - y4) < 2; })) continue;
      L.tiles[c4] = 3; L.props.push({ kind: L.shoreProps, x: x4, y: y4, v: sp2 % 4 });
    }
    // 走得到的格子重算 (樹會擋路)
    d = L.dist(L.westIn.x, L.westIn.y);
    cells = []; for (i = 0; i < W * H; i++) if (L.tiles[i] === 0 && d[i] >= 0) cells.push(i);
    // 寶箱、神龕
    chestsAt.forEach(function (p) { var q = nearCell(p); if (q) L.objs.push({ kind: 'chest', x: q.x + 0.5, y: q.y + 0.5, rare: true }); });
    for (var k = 0; k < 6; k++) { var p = freeSpot(10); if (p) L.objs.push({ kind: 'chest', x: p.x + 0.5, y: p.y + 0.5, rare: rnd() < 0.15 }); }
    var SHR = Object.keys(S.SHRINES);
    for (k = 0; k < 3; k++) { p = freeSpot(10); if (p) L.objs.push({ kind: 'shrine', shrine: SHR[Math.floor(rnd() * SHR.length)], x: p.x + 0.5, y: p.y + 0.5 }); }
    // 怪物
    var packs = 34 + Math.floor(rnd() * 8);
    for (k = 0; k < packs; k++) {
      var sp = freeSpot(14); if (!sp) continue;
      var r = rnd(), eo = S.eliteOdds(L.mlvl, diff), elite = r < eo[0] ? 'unique' : r < eo[1] ? 'champion' : null;
      L.spawns.push({ x: sp.x, y: sp.y, type: L.theme.mobs[Math.floor(rnd() * L.theme.mobs.length)], n: elite === 'champion' ? 3 + Math.floor(rnd() * 2) : 3 + Math.floor(rnd() * 4), elite: elite, mlvl: L.mlvl });
    }
    // 地標上的守護者 (地區之主)
    var lq = lord && nearCell(lord);
    if (lq) { L.spawns.push({ x: lq.x, y: lq.y, type: L.theme.mobs[Math.floor(rnd() * 4)], n: 4, elite: 'unique', sideBoss: 1, mlvl: L.mlvl }); L.lordAt = lq; }
    L.areaName = Wd.name;
    for (i = 0; i < W * H; i++) if (LMK[i]) L.seen[i] = 1;          // 地標老遠就看得到
    L.zmax = 0; for (i = 0; i < W * H; i++) if (Z[i] > L.zmax) L.zmax = Z[i];
    // 影子：西北方有比較高的地形擋住光 → 這格在影子裡 (0–3 級)
    var SH = L.shade = new Uint8Array(W * H);
    for (y = 1; y < H; y++) for (x = 1; x < W; x++) {
      var zc = Z[I(x, y)], s2 = 0;
      for (var kk = 1; kk <= 12 && x - kk >= 0 && y - kk >= 0; kk++) { var over = Z[I(x - kk, y - kk)] - zc - kk * 1.1; if (over > s2) s2 = over; }
      SH[I(x, y)] = Math.min(3, Math.ceil(s2 / 2));
    }
    L.rnd = rnd; L.reach = d;
    return L;
  };

  // ======================= 高度查詢 =======================
  R.zAt = function (L, x, y) {
    var xi = Math.floor(x), yi = Math.floor(y);
    if (!L.z || xi < 0 || yi < 0 || xi >= L.w || yi >= L.h) return 0;
    return L.z[yi * L.w + xi];
  };
  // 螢幕 (平面座標) → 實際格子：由前 (南) 往後找第一個蓋住這個點的格子頂面或峭壁
  R.pick = function (L, wx, wy) {
    var xi = Math.floor(wx); if (xi < 0 || xi >= L.w) return { x: wx, y: wy };
    var top = Math.min(L.h - 1, Math.floor(wy + L.zmax * E) + 1);
    for (var r = top; r >= Math.max(0, Math.floor(wy)); r--) {
      var z = L.z[r * L.w + xi] * E, zs = r + 1 < L.h ? L.z[(r + 1) * L.w + xi] * E : 0;
      if (wy >= r - z && wy < r + 1 - z) return { x: wx, y: wy + z };
      if (z > zs && wy >= r + 1 - z && wy < r + 1 - zs) return { x: wx, y: r + 0.9 };
    }
    return { x: wx, y: wy };
  };

  // ======================= 畫地形 (一排) =======================
  R.drawRow = function (g, L, r, x0, x1, sx, sy, T, me, view) {
    var W = L.w, Zz = L.z, MT = L.mat, ET = E * T, t = (G.time || 0);
    var Ya = Math.floor(sy(r)), Yb = Math.floor(sy(r + 1)), th = Yb - Ya;
    for (var x = x0; x <= x1; x++) {
      var i = r * W + x;
      if (!L.seen[i]) continue;
      var z = Zz[i], m = MT[i], X = Math.floor(sx(x)), tw = Math.floor(sx(x + 1)) - X;
      var lift = Math.round(z * ET), Y = Ya - lift;
      var v = (x * 7 + r * 13) & 3;
      if (wet(m)) v = (v + Math.floor(t * (m === M.lava ? 1.5 : 1) + x * 0.3)) & 3;
      g.drawImage(topTex(m, v), X, Y, tw, th);
      var zs = r + 1 < L.h ? Zz[i + W] : 0;
      if (z > zs) {
        var fm = m === M.grass || m === M.moor || m === M.dirt ? (z - zs > 2 ? M.rock : m) : m === M.snow ? M.snow : m === M.gold ? M.sandstone : m === M.water ? M.rock : m === M.falls ? M.falls : m === M.savanna && z - zs > 2 ? M.granite : m === M.spring || m === M.algaeY || m === M.algaeO ? M.sinter : m === M.desert && z - zs > 2 ? M.granite : m;
        var fh = Math.round(ET);
        for (var k = 0; k < z - zs; k++) g.drawImage(faceTex(fm, z - 1 - k), X, Y + th + k * fh, tw, fh + 1);
        g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(X, Y + th - 1, tw, Math.max(1, T / 16));
        g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(X, Y + th + (z - zs) * fh - Math.max(1, T / 8), tw, Math.max(1, T / 8));
      }
      // 側邊的高低差：西邊比較高 → 陰影；旁邊比較低 → 邊緣線
      var zw = x > 0 ? Zz[i - 1] : z, ze = x < W - 1 ? Zz[i + 1] : z, zn = r > 0 ? Zz[i - W] : z;
      if (zw > z) { g.fillStyle = 'rgba(0,0,0,' + Math.min(0.4, 0.12 * (zw - z)) + ')'; g.fillRect(X, Y, Math.max(2, T / 5), th); }
      if (zn > z + 1) { g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(X, Y, tw, Math.max(2, T / 6)); }
      if (ze < z - 1) { g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(X + tw - Math.max(1, T / 16), Y, Math.max(1, T / 16), th); }
      if (zw < z - 1) { g.fillStyle = 'rgba(255,255,255,0.15)'; g.fillRect(X, Y, Math.max(1, T / 16), th); }
      // 長城的城垛：牆頂外緣
      if (m === M.brick && z >= 8) {
        var zN = r > 0 ? Zz[i - W] : 0, zS = zs;
        if (zN < z - 1) g.drawImage(merlon(), X, Y - Math.round(th * 0.45), tw, th);
        if (zS < z - 1) g.drawImage(merlon(), X, Y + Math.round(th * 0.55), tw, th);
      }
      if (z > 1 && !wet(m)) { g.fillStyle = 'rgba(255,240,200,' + Math.min(0.2, z * 0.006) + ')'; g.fillRect(X, Y, tw, th); }
      if (L.shade && L.shade[i]) { g.fillStyle = 'rgba(10,10,40,' + (0.1 + L.shade[i] * 0.07) + ')'; g.fillRect(X, Y, tw, th); }
      // 視野外變暗
      var dx = x + 0.5 - me.x, dy = r + 0.5 - me.y, dd = dx * dx + dy * dy;
      if (dd > view * view) { g.fillStyle = 'rgba(0,0,0,0.42)'; g.fillRect(X, Y, tw, th + Math.max(0, z - zs) * Math.round(ET)); }
      else if (dd > (view - 2) * (view - 2)) { g.fillStyle = 'rgba(0,0,0,0.2)'; g.fillRect(X, Y, tw, th + Math.max(0, z - zs) * Math.round(ET)); }
    }
  };
  R.miniColor = function (L, i) {
    if (L.tiles[i] === 3) return '#2e4a24';
    var m = L.mat[i], z = L.z[i], c = MAT[m].top[0];
    var k = Math.min(1, z / 40), n = parseInt(c.slice(1), 16), rr = n >> 16, gg = (n >> 8) & 255, bb = n & 255;
    var f = 0.65 + k * 0.6; if (L.tiles[i] === 2 && !wet(m)) f *= 0.7;
    return 'rgb(' + Math.min(255, Math.round(rr * f)) + ',' + Math.min(255, Math.round(gg * f)) + ',' + Math.min(255, Math.round(bb * f)) + ')';
  };

  // ======================= 移動、傳送 =======================
  // 生成後檢查：西入口要走得到每個出口 (蜿蜒的城牆偶爾會把路擋死)，走不到就換種子重做
  var make0 = R.make;
  R.connected = function (L) {
    var d = L.dist(L.westIn.x, L.westIn.y);
    return L.objs.filter(function (o) { return o.kind === 'road'; }).every(function (o) {
      var x = Math.floor(o.x), y = Math.floor(o.y), x2 = Math.floor(o.x - (o.x > L.w / 2 ? 1 : -1));
      return d[y * L.w + x2] >= 0 || d[y * L.w + x] >= 0;
    });
  };
  R.make = function (ri, diff, seed) {
    if (S.propImg) hookProps();
    var s0 = seed || (ri * 9973 + diff * 7919 + (Date.now() & 0xffff)), L = null;
    for (var t = 0; t < 8; t++) { L = make0(ri, diff, s0 + t * 104729); if (R.connected(L)) return L; }
    return L;
  };
  R.go = function (ri, diff, at, fresh) {
    var h = G.hero;
    if (diff == null) diff = h.diff;
    h.diff = diff;
    var key = diff + ':W:' + ri;
    Object.keys(G.world).forEach(function (k) { var p = k.split(':'); if (p[1] !== 'W' || p[0] !== String(diff)) delete G.world[k]; });
    if (fresh || !G.world[key]) G.world[key] = R.make(ri, diff);
    var L = G.world[key];
    G.dungeon = L; G.portal = null;
    var p = at === 'east' ? L.eastIn : at === 'west' ? L.westIn : L.wpAt;
    G.enter(L, p.x, p.y);
    G.roadArm = false;
    h.wreach = h.wreach || [0, 0, 0]; h.wreach[diff] = Math.max(h.wreach[diff] || 0, ri);
    if (at === 'wp') activate(ri);
    G.refresh();
    G.msg('進入 ' + (diff ? S.DIFFS[diff].name + '・' : '') + WORLD[ri].name + '（怪物等級 ' + L.mlvl + '）', '#f0e0a0');
    G.save();
  };
  function activate(ri) {
    var h = G.hero; h.wwp = h.wwp || [[], [], []];
    var list = h.wwp[h.diff] = h.wwp[h.diff] || [];
    if (list.indexOf(ri) < 0) { list.push(ri); G.msg('啟動傳送點：' + WORLD[ri].name, '#a0c8ff'); S.sound('shrine', G.me); G.save(); }
  }
  R.travel = function (o) {
    if (o.to === 'town') { G.enter(G.town, 31, 13); G.roadArm = false; G.msg('回到營地', '#f0e0a0'); return; }
    R.go(o.to, null, o.side);
  };
  // 每一幀：靠近路口就走過去；靠近傳送點就啟動
  var _upd = G.update;
  G.update = function (dt) {
    _upd(dt);
    var L = G.L, me = G.me;
    if (!L || !me || me.dead || !G.hero) return;
    if (!L.relief && !L.town) return;
    var far = true, hit = null;
    L.objs.forEach(function (o) {
      if (o.kind === 'road') { var dd = Math.hypot(o.x - me.x, o.y - me.y); if (dd < 2.2) far = false; if (dd < 1.0) hit = o; }
      if (o.kind === 'waypoint' && o.world != null && Math.abs(o.x - me.x) < 2.5 && Math.abs(o.y - me.y) < 2.5) activate(o.world);
    });
    if (far) G.roadArm = true;
    else if (hit && G.roadArm !== false) { G.roadArm = false; R.travel(hit); }
  };
  // 傳送點面板的「天下行」
  R.wpHtml = function (h) {
    var html = '';
    S.DIFFS.forEach(function (D, di) {
      var on = ((h.wwp || [])[di] || []);
      if (!on.length || !(h.wp[di] || di === 0)) return;
      html += '<div class="wps"><b class="act">天下行・' + D.name + '</b>';
      WORLD.forEach(function (Wd, ri) {
        var ok = on.indexOf(ri) >= 0;
        html += '<button ' + (ok ? 'data-wwp="' + ri + '" data-diff="' + di + '"' : 'disabled') + '>' + (ok ? Wd.name : '？？？') + '<small>' + (Wd.lvl + D.mlvl) + ' 級</small></button>';
      });
      html += '</div>';
    });
    return html ? '<h3>天下行（大地圖）</h3>' + html : '';
  };
})(window.Sango);

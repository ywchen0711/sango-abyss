/*
 * 天下行：走出營地東門就到大地圖。六個相連的平面地區 (往東一直走就到下一區)，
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
  var M = { grass: 0, dirt: 1, sand: 2, rock: 3, brick: 4, sandstone: 5, water: 6, snow: 7, lava: 8, slab: 9, ash: 10, step: 11, ice: 12, moor: 13, gold: 14 };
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
    { top: ['#e0b840', '#c89a28', '#fff0a0'], face: ['#a07818', '#705008', '#c89a28'], pat: 'block' }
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
    else if (P.pat === 'water') { g.fillStyle = P.top[2]; for (var w = 0; w < 3; w++) { var wx = Math.floor(h2(v, w, 3) * 10), wy = 2 + w * 5; g.fillRect(wx, wy, 4, 1); g.fillRect(wx + 4, wy - 1, 2, 1); } }
    else if (m === M.grass || m === M.moor) { for (var t = 0; t < 5; t++) { var tx = Math.floor(h2(v, t, 7) * 15), ty = Math.floor(h2(t, v, 9) * 14) + 1; g.fillStyle = P.top[2]; g.fillRect(tx, ty, 1, 2); g.fillStyle = P.top[1]; g.fillRect(tx + 1, ty + 1, 1, 1); } }
    else if (m === M.lava) { g.fillStyle = '#ffd060'; for (t = 0; t < 4; t++) g.fillRect(Math.floor(h2(v, t, 5) * 14), Math.floor(h2(t, v, 6) * 15), 2, 1); }
    return (tcache[k] = c);
  }
  // 峭壁的一層 16×8
  function faceTex(m, lv) {
    var k = 'f' + m + ':' + (lv & 1); if (tcache[k]) return tcache[k];
    var c = canvas(16, 8), g = c.getContext('2d'), P = MAT[m], x, y;
    g.fillStyle = P.face[0]; g.fillRect(0, 0, 16, 8);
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
  };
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
    { name: '焚天火山', lvl: 32, theme: 5, mark: '焚天火山口', desc: '熔岩河環繞的火山，山頂是沸騰的熔岩湖。' }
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
    var base = [M.grass, M.sand, M.grass, M.moor, M.snow, M.ash][ri];
    // ---- 底：起伏的地面 ----
    var amp = [4, 3, 4, 6, 4, 4][ri];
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
    }

    // ---- 主路：從西邊入口一路接到東邊出口，坡度每格最多 1 層 ----
    var prevZ = null, last = null;
    for (var s = 0; s < road.length - 1; s++) {
      var A0 = road[s], A1 = road[s + 1], n = Math.ceil(Math.hypot(A1[0] - A0[0], A1[1] - A0[1]) * 2);
      for (var j = 0; j <= n; j++) {
        var rx = Math.round(A0[0] + (A1[0] - A0[0]) * j / n), ry = Math.round(A0[1] + (A1[1] - A0[1]) * j / n);
        if (!inb(rx, ry) || (last && last[0] === rx && last[1] === ry)) continue;
        last = [rx, ry];
        var ri0 = I(rx, ry), zz = PR[ri0] ? Z[ri0] : Z[ri0];
        if (prevZ != null) zz = Math.max(prevZ - 1, Math.min(prevZ + 1, zz));
        prevZ = zz;
        for (var oy = -1; oy <= 1; oy++) for (var ox = -1; ox <= 1; ox++) {
          var qx2 = rx + ox, qy2 = ry + oy; if (!inb(qx2, qy2)) continue; var qi = I(qx2, qy2);
          if (PR[qi] && (ox || oy)) continue;
          if (MT[qi] === M.brick && (ox || oy)) continue;
          Z[qi] = zz; PR[qi] = 1; if (L.tiles[qi] === 2) L.tiles[qi] = 0;
          if (MT[qi] !== M.step && MT[qi] !== M.slab) MT[qi] = ri === 5 ? M.ash : ri === 4 ? M.rock : M.dirt;
          if (L.tiles[qi] === 3) { L.tiles[qi] = 0; L.props = L.props.filter(function (p) { return p.lm || p.y * W + p.x !== qi; }); }
        }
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
    var PROPS = [['oak', 'pine'], ['cactus', 'palm'], ['palm', 'oak'], ['pine', 'tomb'], ['snowpine', 'icespike'], ['spike', 'bonepile']][ri];
    for (var pp = 0; pp < W * H * 0.012; pp++) {
      var c3 = cells[Math.floor(rnd() * cells.length)];
      if (PR[c3] || LMK[c3] || MT[c3] === M.step || L.tiles[c3] !== 0) continue;
      var x3 = c3 % W, y3 = (c3 / W) | 0;
      if (Math.hypot(x3 - L.westIn.x, y3 - L.westIn.y) < 6 || Math.hypot(x3 - L.eastIn.x, y3 - L.eastIn.y) < 6) continue;
      if (!open1(x3, y3)) continue;
      L.tiles[c3] = 3; L.props.push({ kind: PROPS[rnd() < 0.7 ? 0 : 1], x: x3, y: y3, v: Math.floor(rnd() * 4) });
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
      if (m === M.water || m === M.lava) v = (v + Math.floor(t * (m === M.lava ? 1.5 : 1) + x * 0.3)) & 3;
      g.drawImage(topTex(m, v), X, Y, tw, th);
      var zs = r + 1 < L.h ? Zz[i + W] : 0;
      if (z > zs) {
        var fm = m === M.grass || m === M.moor || m === M.dirt ? (z - zs > 2 ? M.rock : m) : m === M.snow ? M.snow : m === M.gold ? M.sandstone : m === M.water ? M.rock : m;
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
      if (z > 1 && m !== M.water && m !== M.lava) { g.fillStyle = 'rgba(255,240,200,' + Math.min(0.2, z * 0.006) + ')'; g.fillRect(X, Y, tw, th); }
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
    var f = 0.65 + k * 0.6; if (L.tiles[i] === 2 && m !== M.water && m !== M.lava) f *= 0.7;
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

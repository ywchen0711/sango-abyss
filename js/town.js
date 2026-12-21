/*
 * 營地：版面 (建築、樹、裝飾的位置)、地面種類 (草地 / 泥土路 / 石板廣場)、建築與小物件的像素畫
 * 建築是多格寬的高大物件 (L.props 裡 big: 1)，跟人物一起依前後排序
 */
(function (S) {
  'use strict';

  // ---- 地面：0 草地 / 1 泥土路 / 2 石板 (x, y 是格子座標，可以是小數) ----
  var YARDS = [[10.8, 8.6], [25.4, 8.6], [10.6, 18.6], [25.4, 18.6]];
  S.townGround = function (x, y) {
    var wob = 0.22 * Math.sin(x * 2.1 + y * 1.3) + 0.15 * Math.sin(y * 3.7 - x * 1.9) + 0.08 * Math.sin(x * 7.3 + y * 5.1);
    var ex = (x - 18.5) / 5.6, ey = (y - 13.5) / 3.9;
    if (ex * ex + ey * ey < 1 + wob * 0.25) return 2;                          // 中央廣場
    ex = (x - 18.5) / 2; ey = (y - 19.9) / 1.3;
    if (ex * ex + ey * ey < 1 + wob * 0.3) return 2;                           // 傳送點的石台
    var r = 0.95 + wob;
    if (Math.abs(y - 13.5) < r && x > 2.4 && x < 33.6) return 1;               // 東西大街
    if (Math.abs(x - 18.5) < r && y > 13 && y < 25) return 1;                  // 往南門
    if (Math.abs(x - 18.5) < r * 0.7 && y > 7.6 && y < 13) return 1;           // 往水井
    if (Math.abs(x - 10.8) < r * 0.85 && y > 8 && y < 19.5) return 1;
    if (Math.abs(x - 25.3) < r * 0.85 && y > 8 && y < 19.5) return 1;
    for (var i = 0; i < YARDS.length; i++) {                                   // 攤位前的空地
      ex = (x - YARDS[i][0]) / 3.2; ey = (y - YARDS[i][1]) / 1.5;
      if (ex * ex + ey * ey < 1 + wob * 0.3) return 1;
    }
    return 0;
  };

  // ---- 版面 ----
  S.makeTown = function () {
    var L = new S.Level(36, 26);
    for (var y = 2; y < 24; y++) for (var x = 2; x < 34; x++) L.set(x, y, 0);
    L.town = true;
    L.theme = { name: '營地', floor: '#5c7c42', floor2: '#55743c', wall: '#2a4c26', wallTop: '#325a2c', deco: '#90b060' };
    L.start = { x: 18, y: 14 };
    L.objs.push({ kind: 'npc', npc: 'shop', name: '商人 老陳', x: 10.5, y: 8.5, sprite: 'strategist', pal: { a: '#a06030', b: '#f0d080' } });
    L.objs.push({ kind: 'npc', npc: 'smith', name: '鐵匠 王五', x: 25.5, y: 8.5, sprite: 'halberd', pal: { a: '#505050', b: '#c0c0c0' } });
    L.objs.push({ kind: 'npc', npc: 'stash', name: '倉庫', x: 10.5, y: 18.5, chest: 1 });
    L.objs.push({ kind: 'npc', npc: 'shared', name: '共用寶箱', x: 14.5, y: 18.5, chest: 1, shared: 1 });
    L.objs.push({ kind: 'waypoint', x: 18.5, y: 19.5 });
    L.objs.push({ kind: 'npc', npc: 'gamble', name: '賭坊 阿九', x: 25.5, y: 18.5, sprite: 'assassin', pal: { a: '#702080', b: '#f0c0ff' } });
    L.objs.push({ kind: 'fire', x: 18.5, y: 12.5 }); L.set(18, 12, 3);
    L.objs.push({ kind: 'road', x: 33.5, y: 13.5, to: 0, side: 'west', town: 1 });   // 東門：天下行
    L.objs.push({ kind: 'mazegate', x: 3.5, y: 13.5 });                                // 西門：死亡迷宮
    L.props = [];
    // 建築：x 左邊那格、y 最下面那一排；w 格寬、ih 畫多高、foot 佔幾排
    function big(kind, x, y, w, ih, foot) {
      L.props.push({ kind: kind, x: x, y: y, w: w, ih: ih, big: 1, v: 0 });
      for (var fy = y - foot + 1; fy <= y; fy++) for (var fx = x; fx < x + w; fx++) L.set(fx, fy, 3);
    }
    big('shop', 9, 6, 4, 4, 2);
    big('smithy', 23, 6, 5, 4, 2);
    big('storehouse', 8, 16, 5, 4, 2);
    big('gambletent', 23, 16, 5, 4, 2);
    function small(kind, x, y, v, any) {
      if (L.tiles[y * L.w + x] !== 0 || (!any && S.townGround(x + 0.5, y + 0.5) !== 0)) return;
      L.props.push({ kind: kind, x: x, y: y, v: v || 0 }); L.set(x, y, 3);
    }
    [[3, 3], [14, 3], [32, 3], [3, 21], [32, 21], [14, 22], [23, 22]].forEach(function (p, i) { small('oak', p[0], p[1], i); });
    [[6, 3], [29, 3], [3, 9], [33, 9], [3, 17], [33, 16], [6, 22], [29, 22], [21, 3]].forEach(function (p, i) { small('pine', p[0], p[1], i); });
    small('well', 18, 6);
    [[13, 10], [23, 10], [16, 21], [21, 21]].forEach(function (p) { small('lantern', p[0], p[1]); });
    small('banner', 16, 23); small('banner', 21, 23, 1);
    small('crates', 13, 6); small('barrels', 7, 6); small('barrels', 28, 6); small('hay', 22, 5);
    small('crates', 13, 16); small('barrels', 7, 16); small('hay', 28, 16); small('barrels', 22, 16, 1);
    small('bench', 16, 12, 0, 1); small('bench', 20, 12, 1, 1); small('logpile', 21, 11, 0, 1);
    for (var i = 0; i < L.w * L.h; i++) L.seen[i] = 1;
    return L;
  };

  // ---- 像素畫工具 ----
  function canvas(w, h) {
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    var g = c.getContext('2d');
    return { c: c, g: g, r: function (x, y, ww, hh, col) { g.fillStyle = col; g.fillRect(x, y, ww, hh); } };
  }

  // ---- 建築 (每格 16 像素) ----
  var bigCache = {};
  S.townImg = function (kind) {
    if (bigCache[kind]) return bigCache[kind];
    var W = { shop: 64, smithy: 80, storehouse: 80, gambletent: 80 }[kind] || 64, H = 64;
    var C = canvas(W, H), r = C.r, i, yy, xx, half;
    r(2, H - 5, W - 4, 4, 'rgba(0,0,0,0.28)');                                 // 地上的影子
    if (kind === 'shop') {                                                      // 商人：條紋遮雨棚的攤位
      r(4, 22, 56, 30, '#6a4428');
      for (i = 0; i < 14; i++) { r(4 + i * 4, 22, 1, 30, '#4e3020'); r(5 + i * 4, 22, 1, 30, '#7a5232'); }
      r(8, 31, 48, 2, '#4e3020');
      ['#7a8a5a', '#6a7aa0', '#a0703a', '#8a5a7a', '#7a8a5a', '#a0703a', '#6a7aa0', '#8a5a7a'].forEach(function (c, k) { r(10 + k * 6, 26, 3, 5, c); r(10 + k * 6, 25, 3, 1, '#3a2818'); });
      r(2, 18, 4, 42, '#4e3020'); r(3, 18, 1, 42, '#7a5232'); r(58, 18, 4, 42, '#4e3020'); r(59, 18, 1, 42, '#7a5232');
      for (yy = 0; yy < 16; yy++) {
        half = 26 + yy * 0.4;
        for (xx = Math.round(32 - half); xx < Math.round(32 + half); xx++) r(xx, 6 + yy, 1, 1, Math.floor(xx / 6) % 2 ? '#c8b088' : '#a03e2a');
      }
      r(5, 6, 54, 2, 'rgba(0,0,0,0.25)'); r(6, 5, 52, 1, '#5a2a1c');
      for (i = 0; i < 11; i++) { var sc = i % 2 ? '#c8b088' : '#a03e2a'; r(i * 6 + 1, 22, 5, 2, sc); r(i * 6 + 2, 24, 3, 1, sc); }
      r(4, 25, 56, 2, 'rgba(0,0,0,0.25)');
      r(4, 44, 56, 14, '#7a4e2c');
      for (i = 0; i < 7; i++) r(4 + i * 8, 44, 1, 14, '#5a3820');
      r(2, 42, 60, 3, '#a8743e'); r(2, 45, 60, 1, '#4e3020');
      r(8, 36, 8, 7, '#a8925e'); r(9, 35, 6, 1, '#8a7448'); r(11, 34, 2, 2, '#6a5434');
      r(20, 37, 6, 6, '#8a5030'); r(21, 36, 4, 1, '#6a3820'); r(21, 38, 1, 3, '#a8683e');
      r(30, 35, 2, 8, '#4a8a6a'); r(30, 34, 2, 1, '#3a2a1a'); r(34, 36, 2, 7, '#5a6aa8'); r(34, 35, 2, 1, '#3a2a1a'); r(38, 35, 2, 8, '#a04a4a'); r(38, 34, 2, 1, '#3a2a1a');
      r(44, 39, 10, 3, '#a88436'); r(46, 38, 6, 1, '#c8a248');
      r(26, 0, 12, 7, '#5a3820'); r(27, 1, 10, 5, '#8a5a32'); r(30, 2, 4, 3, '#c8a040'); r(31, 3, 2, 1, '#8a6a20');
    } else if (kind === 'smithy') {                                             // 鐵匠鋪：石板屋頂、爐火、鐵砧、武器架
      r(4, 24, 72, 34, '#2e2620');
      for (i = 0; i < 5; i++) r(4, 28 + i * 6, 72, 1, '#241e1a');
      r(6, 30, 24, 26, '#5e5650');
      for (i = 0; i < 4; i++) { r(6, 30 + i * 6, 24, 1, '#46403a'); r(6 + ((i % 2) * 6) + 6, 30 + i * 6, 1, 6, '#46403a'); r(6 + ((i % 2) * 6) + 18, 30 + i * 6, 1, 6, '#46403a'); }
      r(11, 40, 14, 9, '#2a1a14'); r(12, 42, 12, 7, '#8e3a16'); r(14, 44, 8, 4, '#c8621f'); r(16, 45, 4, 2, '#e08a30');
      r(13, 47, 2, 1, '#e08a30'); r(20, 46, 2, 1, '#c8621f');
      for (yy = 0; yy < 16; yy++) for (xx = 0; xx < W; xx++) {
        var lo = Math.floor(yy / 4), gap = (xx + lo * 3) % 7 === 0;
        r(xx, 8 + yy, 1, 1, yy % 4 === 3 ? '#2e333c' : gap ? '#363c46' : lo % 2 ? '#4c5462' : '#434a56');
      }
      r(0, 8, W, 1, '#2a2e36'); r(0, 24, W, 2, '#22262c');
      r(10, 0, 12, 26, '#5a524a'); r(10, 0, 12, 2, '#2a2420'); r(10, 0, 1, 26, '#6e665c');
      for (i = 0; i < 4; i++) r(10, 5 + i * 5, 12, 1, '#433c36');
      r(4, 24, 28, 5, '#4a423c'); r(4, 24, 28, 1, '#5e564e');
      r(4, 24, 4, 34, '#4e3020'); r(5, 24, 1, 34, '#7a5232'); r(72, 24, 4, 34, '#4e3020'); r(73, 24, 1, 34, '#7a5232');
      r(44, 50, 8, 8, '#2e2e34'); r(41, 49, 14, 2, '#3a3a42'); r(38, 44, 20, 5, '#4a4a54'); r(34, 45, 4, 3, '#4a4a54'); r(40, 44, 16, 1, '#6a6a76');
      r(48, 41, 2, 3, '#6a4428'); r(46, 40, 6, 2, '#5a5a64');
      r(60, 30, 14, 2, '#5a3820'); r(60, 48, 14, 2, '#5a3820'); r(60, 30, 2, 26, '#4e3020'); r(72, 30, 2, 26, '#4e3020');
      r(63, 28, 2, 18, '#8a8a94'); r(63, 46, 2, 3, '#6a4428'); r(62, 45, 4, 1, '#6a4428');
      r(67, 32, 1, 22, '#6a4428'); r(65, 31, 5, 5, '#74747e'); r(65, 31, 5, 1, '#8a8a94');
      r(30, 48, 8, 10, '#5a3a20'); r(30, 50, 8, 1, '#3a3a40'); r(30, 55, 8, 1, '#3a3a40'); r(31, 48, 6, 1, '#2a3a4a');
    } else if (kind === 'storehouse') {                                         // 倉庫：茅草屋頂的木屋，門口堆著木箱
      r(8, 24, 64, 32, '#6a4a2a');
      for (i = 0; i < 8; i++) { r(8, 24 + i * 4, 64, 1, '#4e3420'); r(8, 25 + i * 4, 64, 1, '#7c5834'); }
      r(14, 32, 10, 8, '#2a2018'); r(18, 32, 1, 8, '#5a3a20'); r(14, 35, 10, 1, '#5a3a20'); r(13, 31, 12, 1, '#4e3420');
      r(56, 32, 10, 8, '#2a2018'); r(60, 32, 1, 8, '#5a3a20'); r(56, 35, 10, 1, '#5a3a20'); r(55, 31, 12, 1, '#4e3420');
      r(32, 34, 16, 22, '#3e2818'); r(36, 34, 1, 22, '#2e1c10'); r(40, 34, 1, 22, '#2e1c10'); r(44, 34, 1, 22, '#2e1c10');
      r(32, 38, 16, 2, '#3a3a40'); r(32, 50, 16, 2, '#3a3a40'); r(44, 44, 2, 2, '#8a7a4a'); r(31, 33, 18, 1, '#4e3420');
      r(50, 30, 1, 3, '#3a2a1a'); r(49, 33, 3, 4, '#c88a30'); r(50, 34, 1, 2, '#e0a840');
      for (yy = 0; yy < 22; yy++) {
        half = 12 + yy * 1.4;
        for (xx = Math.round(40 - half); xx < Math.round(40 + half); xx++) {
          var st = (xx * 7 + yy * 3) % 11;
          r(xx, 3 + yy, 1, 1, yy % 5 === 4 ? '#6e5a2e' : st < 2 ? '#7c6634' : st < 6 ? '#9a7e44' : '#a88a4c');
        }
      }
      r(28, 2, 24, 2, '#6e5a2e'); r(8, 25, 64, 2, 'rgba(0,0,0,0.3)');
      r(4, 46, 10, 12, '#5a3a20'); r(4, 48, 10, 1, '#3a3a40'); r(4, 54, 10, 1, '#3a3a40'); r(6, 46, 1, 12, '#7a5232'); r(4, 45, 10, 2, '#4e3020');
      r(58, 46, 14, 12, '#8a6034'); r(58, 46, 14, 1, '#a87a48'); r(58, 51, 14, 1, '#5a3a1e'); r(64, 46, 1, 12, '#5a3a1e');
      r(61, 38, 10, 8, '#7e5630'); r(61, 38, 10, 1, '#9a7040'); r(65, 38, 1, 8, '#5a3a1e');
    } else if (kind === 'gambletent') {                                         // 賭坊：紫色大帳篷，金色滾邊
      for (yy = 2; yy < 58; yy++) {
        half = yy < 26 ? 3 + (yy - 2) * 1.3 : 34;
        for (xx = Math.round(40 - half); xx < Math.round(40 + half); xx++) {
          var band = yy < 26 ? Math.floor(((xx - 40) / (half + 1)) * 3 + 3) % 2 : Math.floor((xx - 6) / 8) % 2;
          var col = band ? '#74365e' : '#5a2850';
          if (xx === Math.round(40 - half) || xx === Math.round(40 + half) - 1) col = '#3e1838';
          r(xx, yy, 1, 1, col);
        }
      }
      r(6, 26, 68, 3, '#a8843a'); r(6, 26, 68, 1, '#c09a48');
      for (i = 0; i < 17; i++) { r(6 + i * 4, 29, 3, 2, '#4a1e42'); r(7 + i * 4, 31, 1, 1, '#4a1e42'); }
      for (yy = 34; yy < 58; yy++) { half = Math.round((yy - 34) * 0.45); r(40 - half - 1, yy, half * 2 + 2, 1, '#8a4a72'); r(40 - half, yy, half * 2, 1, '#1e1018'); }
      r(38, 52, 4, 6, '#5a2a18'); r(39, 54, 2, 2, '#8a4a20');
      r(39, 0, 2, 6, '#4e3020'); r(41, 0, 7, 4, '#a8382a'); r(41, 3, 5, 1, '#7a2418');
      r(52, 33, 1, 4, '#3a2a1a'); r(51, 37, 5, 5, '#3a2a1a'); r(52, 38, 3, 3, '#d8962e');
      r(10, 48, 14, 3, '#6a4428'); r(11, 51, 2, 6, '#4e3020'); r(21, 51, 2, 6, '#4e3020');
      r(13, 45, 3, 3, '#c8bca0'); r(14, 46, 1, 1, '#3a2a2a'); r(18, 46, 3, 2, '#b04040');
    }
    return (bigCache[kind] = C.c);
  };

  // ---- 小物件 (32×40，底部中心 (16, 37))：接在原本的 propImg 後面 ----
  var baseProp = S.propImg, smallCache = {}, SMALL = { banner: 1, barrels: 1, bench: 1, crates: 1, hay: 1, lantern: 1, logpile: 1, well: 1 };
  S.propImg = function (kind, v) {
    var key = kind + v;
    if (smallCache[key]) return smallCache[key];
    // 不是營地的小物件就交給原本的 (先判斷，免得每一格畫面都白白開一張新畫布)
    if (!SMALL[kind]) return baseProp(kind, v);
    var C = canvas(32, 40), r = C.r, g = C.g;
    function shadow(w) { g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.ellipse(16, 36, w, 3, 0, 0, 6.283); g.fill(); }
    function barrel(x, y) { r(x, y, 10, 15, '#6a4424'); r(x, y - 1, 10, 2, '#4e3020'); r(x, y + 3, 10, 1, '#3a3a40'); r(x, y + 11, 10, 1, '#3a3a40'); r(x + 2, y, 1, 15, '#8a5c34'); r(x + 8, y, 1, 15, '#4e3020'); }
    function crate(x, y, s) { r(x, y, s, s, '#8a6034'); r(x, y, s, 1, '#a87a48'); r(x, y + s - 1, s, 1, '#4a3018'); r(x, y, 1, s, '#5a3a1e'); r(x + s - 1, y, 1, s, '#5a3a1e'); for (var k = 0; k < s; k++) r(x + k, y + k, 1, 1, '#5a3a1e'); }
    if (kind === 'barrels') { shadow(12); barrel(5, 22); barrel(16, 22); if (v) barrel(10, 8); }
    else if (kind === 'crates') { shadow(12); crate(5, 24, 12); crate(17, 26, 10); crate(9, 13, 11); }
    else if (kind === 'lantern') {
      shadow(5); r(15, 8, 3, 29, '#4e3020'); r(16, 8, 1, 29, '#6a4428'); r(15, 8, 9, 2, '#4e3020');
      r(21, 10, 1, 2, '#2a2018'); r(19, 12, 5, 7, '#2a2018'); r(20, 13, 3, 5, '#d8962e'); r(21, 14, 1, 2, '#e8b050'); r(18, 19, 7, 1, '#2a2018');
    } else if (kind === 'well') {
      shadow(12); r(6, 26, 20, 10, '#6a645c'); for (var k = 0; k < 3; k++) r(6, 28 + k * 3, 20, 1, '#524c46'); r(6, 24, 20, 4, '#8a8478'); r(9, 25, 14, 2, '#22303c');
      r(7, 8, 2, 18, '#5a3a20'); r(23, 8, 2, 18, '#5a3a20'); r(8, 10, 16, 1, '#4e3020');
      r(4, 4, 24, 5, '#7a3a28'); r(4, 4, 24, 1, '#5a2a1c'); for (k = 0; k < 6; k++) r(5 + k * 4, 5, 1, 4, '#5a2a1c');
      r(15, 14, 4, 4, '#6a4424'); r(15, 14, 4, 1, '#3a3a40'); r(16, 11, 1, 3, '#a08a5a');
    } else if (kind === 'banner') {
      shadow(4); r(15, 0, 2, 37, '#4e3020'); r(14, 0, 4, 2, '#b08a3a');
      for (var yy = 3; yy < 27; yy++) { var cut = yy > 22 ? (yy - 22) : 0; r(17, yy, 3 - Math.min(3, cut), 1, '#7a2418'); r(20 + cut, yy, 6 - cut * 2 > 0 ? 6 - cut * 2 : 0, 1, v ? '#2a4a7a' : '#9a3024'); }
      r(17, 3, 9, 1, '#4e3020'); r(20, 9, 5, 5, '#c09a3a'); r(21, 10, 3, 3, v ? '#2a4a7a' : '#9a3024'); r(22, 11, 1, 1, '#c09a3a');
    } else if (kind === 'hay') { shadow(12); r(5, 26, 22, 11, '#b0904a'); r(6, 24, 20, 3, '#c4a45a'); for (k = 0; k < 5; k++) r(7 + k * 4, 26, 1, 11, '#8a6e34'); r(5, 30, 22, 1, '#6a5428'); }
    else if (kind === 'bench') { shadow(12); r(3, 28, 26, 6, '#6a4424'); r(3, 28, 26, 2, '#8a5c34'); r(3, 28, 2, 6, '#a87a48'); r(4, 29, 1, 4, '#6a4424'); r(27, 28, 2, 6, '#4e3020'); r(10, 31, 4, 1, '#4e3020'); }
    else if (kind === 'logpile') {
      shadow(11); [[6, 28], [13, 28], [20, 28], [9, 22], [16, 22]].forEach(function (p) { r(p[0], p[1], 7, 7, '#6a4424'); r(p[0] + 1, p[1] + 1, 5, 5, '#a87a48'); r(p[0] + 3, p[1] + 3, 1, 1, '#6a4424'); });
    } else return baseProp(kind, v);
    return (smallCache[key] = C.c);
  };

  // ---- 烘焙地圖時：柵欄、大門 ----
  S.townBake = function (g, L, px1) {
    var P = 16, W = L.w, H = L.h, x, y;
    function stake(X, Y, h) { px1(X, Y + 2, 4, h - 2, '#7a5430'); px1(X, Y + 2, 1, h - 2, '#9a6c40'); px1(X + 3, Y + 2, 1, h - 2, '#4a3018'); px1(X + 1, Y, 2, 2, '#7a5430'); }
    // 南邊柵欄 (大門在 17–19)
    var gy = 24 * P - 6;
    for (x = 2 * P; x < 34 * P; x += 4) { if (x >= 17 * P - 2 && x < 20 * P + 2) continue; stake(x, gy, 16); }
    px1(2 * P, gy + 5, 32 * P, 1, '#3a2410'); px1(2 * P, gy + 11, 32 * P, 1, '#3a2410');
    var GX = 17 * P - 2, GW = 3 * P + 4;
    px1(GX, gy - 8, 6, 26, '#4a3018'); px1(GX + 1, gy - 8, 1, 26, '#6a4428'); px1(GX + GW - 6, gy - 8, 6, 26, '#4a3018'); px1(GX + GW - 5, gy - 8, 1, 26, '#6a4428');
    px1(GX - 2, gy - 10, GW + 4, 3, '#5a3a20'); px1(GX - 2, gy - 10, GW + 4, 1, '#7a5232');
    px1(GX + 6, gy - 4, GW - 12, 20, '#5a3a20');
    for (x = GX + 6; x < GX + GW - 6; x += 4) px1(x, gy - 4, 1, 20, '#3e2818');
    px1(GX + 6, gy, GW - 12, 2, '#3a3a40'); px1(GX + 6, gy + 10, GW - 12, 2, '#3a3a40'); px1(GX + GW / 2, gy - 4, 1, 20, '#2a1a0c');
    [GX + 1, GX + GW - 5].forEach(function (tx) { px1(tx, gy - 14, 4, 4, '#3a2a1a'); px1(tx + 1, gy - 16, 2, 3, '#e08a2a'); px1(tx + 1, gy - 15, 1, 1, '#f0b040'); });
    // 東西兩側：從上面看下去的木樁頂
    for (y = 2 * P; y < 24 * P; y += 4) {
      [P + 10, 34 * P + 1].forEach(function (X) { px1(X, y, 5, 3, '#6a4628'); px1(X, y, 5, 1, '#8a6038'); px1(X, y + 3, 5, 1, '#3a2410'); });
    }
    // 北邊柵欄已經是牆的立面；角落補木樁
    [[P + 10, 2 * P - 6], [34 * P + 1, 2 * P - 6]].forEach(function (p) { stake(p[0], p[1], 12); });
    void W; void H;
  };
})(window.Sango);

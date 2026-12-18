/*
 * 物品圖示：16×16 像素畫，程式繪製
 * 底材等級 (0–3) 換材質顏色 (木/銅 → 鐵 → 鋼 → 金)，品質換寶石顏色 (魔法藍、稀有黃、傳奇橘)
 */
(function (S) {
  'use strict';
  // o 外框  m/M/d 金屬 主色/亮/暗  w/W 木  c/C 布  l/L 皮  g 寶石  s 弓弦  r/R 藥水  y/Y 金幣  k 骨
  var ICONS = {
    sword: [
      '..............oo',
      '.............oMo',
      '............oMmo',
      '...........oMmo.',
      '..........oMmo..',
      '.........oMmo...',
      '........oMmo....',
      '.......oMmo.....',
      '..oo..oMmo......',
      '..odooMmo.......',
      '...odMmo........',
      '....oddo........',
      '...owoodo.......',
      '..oWwo.odo......',
      '.ogwo...oo......',
      '.ooo............'],
    axe: [
      '................',
      '......oooo......',
      '.....oMMmmo.....',
      '....oMmmmmdo....',
      '....oMmmmmmdo...',
      '....oMmmmmmwo...',
      '.....oddddowo...',
      '......oooowWo...',
      '........owWo....',
      '.......owWo.....',
      '......owWo......',
      '.....owWo.......',
      '....owWo........',
      '...owWo.........',
      '..ogWo..........',
      '..ooo...........'],
    mace: [
      '..........o.o...',
      '.........oMoMo..',
      '........oMMmmdo.',
      '.......oMmmmmmdo',
      '........omgmmdo.',
      '.......oodmmdo..',
      '.......owoddo...',
      '......owWoo.....',
      '.....owWo.......',
      '....owWo........',
      '...owWo.........',
      '..owWo..........',
      '.oddo...........',
      '.ooo............',
      '................',
      '................'],
    spear: [
      '.............ooo',
      '............oMmo',
      '...........oMmdo',
      '..........oMmdo.',
      '.........ogddo..',
      '.........ocoo...',
      '........owco....',
      '.......owWo.....',
      '......owWo......',
      '.....owWo.......',
      '....owWo........',
      '...owWo.........',
      '..owWo..........',
      '.owWo...........',
      '.odo............',
      '.oo.............'],
    staff: [
      '...........ooo..',
      '..........oMgdo.',
      '.........omggdo.',
      '.........odggdo.',
      '.........oowdo..',
      '........owWoo...',
      '.......owWo.....',
      '......owWo......',
      '.....owWo.......',
      '....owWo........',
      '...owWo.........',
      '..owWo..........',
      '.owWo...........',
      '.owo............',
      '.oo.............',
      '................'],
    wand: [
      '................',
      '..........oooo..',
      '.........okkkko.',
      '.........okokko.',
      '.........okkkko.',
      '..........okgo..',
      '.........owWoo..',
      '........owWo....',
      '.......owWo.....',
      '......owWo......',
      '.....owWo.......',
      '....owWo........',
      '...owWo.........',
      '...owo..........',
      '...oo...........',
      '................'],
    claw: [
      '................',
      '..o...o...o.....',
      '.oMo.oMo.oMo....',
      '.oMo.oMo.oMo....',
      '.oMdooMdooMdo...',
      '.oMdooMdooMdo...',
      '..oMdooMdooMdo..',
      '..oMmmmmmmmmdo..',
      '...odddgdddddo..',
      '...ollllllllo...',
      '...oLllllLllo...',
      '...ollllllllo...',
      '...oo......oo...',
      '................',
      '................',
      '................'],
    bow: [
      '.......ooo......',
      '......owWWo.....',
      '.....owo.os.....',
      '....owo..os.....',
      '....owo..os.....',
      '...owo...os.....',
      '...owo...os.....',
      '...ogo...os.....',
      '...owo...os.....',
      '...owo...os.....',
      '....owo..os.....',
      '....owo..os.....',
      '.....owo.os.....',
      '......owWWo.....',
      '.......ooo......',
      '................'],
    crossbow: [
      '................',
      '................',
      '..oo........oo..',
      '..owo......owo..',
      '...owo....owo...',
      '....osoooosoo...',
      '...oMmmmmmmmmo..',
      '..oMwwwwwwwwwwo.',
      '...owWWWWgWWwo..',
      '......owwo......',
      '......owwo......',
      '......owo.......',
      '.......oo.......',
      '................',
      '................',
      '................'],
    offhand: [
      '..oooooooooooo..',
      '.oMMMMMMMMMMmdo.',
      '.oMmmmmmmmmmmdo.',
      '.oMmwwwwwwwwmdo.',
      '.oMmwWWggWWwmdo.',
      '.oMmwWggggWwmdo.',
      '.oMmwWWggWWwmdo.',
      '.oMmwwwwwwwwmdo.',
      '..oMmwwwwwwmdo..',
      '..oMmwwwwwwmdo..',
      '...oMmwwwwmdo...',
      '....oMmwwmdo....',
      '.....oMmmdo.....',
      '......oddo......',
      '.......oo.......',
      '................'],
    helm: [
      '................',
      '.......oo.......',
      '......ocCo......',
      '.....ooccoo.....',
      '....oMMmmmmo....',
      '...oMmmmmmmdo...',
      '..oMmmmgmmmmdo..',
      '..oMmmmmmmmmdo..',
      '..oMmooooooodo..',
      '..oMo.......do..',
      '..oMo.......do..',
      '..oddo.....odo..',
      '...oo.......oo..',
      '................',
      '................',
      '................'],
    armor: [
      '................',
      '...ooo....ooo...',
      '..oMmmooooommdo.',
      '.oMmmmmmmmmmmmdo',
      '.oMmmmmmmmmmmmdo',
      '.oddoMmmmmmmdodo',
      '..oooMmmgmmmdoo.',
      '....oMmmmmmmdo..',
      '....oMmmmmmmdo..',
      '....olllLllllo..',
      '....oMmmmmmmdo..',
      '....oMmmmmmmdo..',
      '....oddddddddo..',
      '.....oooooooo...',
      '................',
      '................'],
    gloves: [
      '................',
      '....o.o.o.......',
      '...oMoMoMo......',
      '...oMoMoMo......',
      '...oMoMoMoo.....',
      '...oMmmmmoMo....',
      '...oMmmmmmMo....',
      '...oMmmmmmdo....',
      '...oMmmmmdo.....',
      '....oddddo......',
      '....ollLlo......',
      '....olllgo......',
      '....oooooo......',
      '................',
      '................',
      '................'],
    boots: [
      '................',
      '....oooooo......',
      '....oMmmmdo.....',
      '....oMmmmdo.....',
      '....oMmmmdo.....',
      '....oMmmmdo.....',
      '....oMmmmdo.....',
      '....ollgllo.....',
      '....oMmmmdo.....',
      '....oMmmmmoooo..',
      '....oMmmmmmmmdo.',
      '....oMmmmmmmmdo.',
      '....odddddddddo.',
      '.....ooooooooo..',
      '................',
      '................'],
    belt: [
      '................',
      '................',
      '................',
      '................',
      '.oooooooooooooo.',
      '.oLlllooooollLo.',
      '.ollllomMdolllo.',
      '.ollllomgdolllo.',
      '.ollllomddollo..',
      '.oooooooooooooo.',
      '......olo.......',
      '......olo.......',
      '......oo........',
      '................',
      '................',
      '................'],
    amulet: [
      '...oo......oo...',
      '..oMo......oMo..',
      '..oMo......oMo..',
      '...oMo....oMo...',
      '...oMo....oMo...',
      '....oMo..oMo....',
      '.....oMooMo.....',
      '......oMMo......',
      '.....oMmmdo.....',
      '....oMggggdo....',
      '....omggggdo....',
      '....omggggdo....',
      '.....odggdo.....',
      '......oddo......',
      '.......oo.......',
      '................'],
    ring1: [
      '................',
      '................',
      '.......oo.......',
      '......oggo......',
      '.....oggggo.....',
      '.....oMggdo.....',
      '....oMooooMo....',
      '...oMo....oMo...',
      '...oMo....odo...',
      '...oMo....odo...',
      '...oMo....odo...',
      '....oMo..odo....',
      '.....oddddo.....',
      '......oooo......',
      '................',
      '................'],
    potion: [
      '................',
      '......oooo......',
      '......owWo......',
      '......oooo......',
      '.......oo.......',
      '......oCCo......',
      '.....oCrrRo.....',
      '....oCrrrrRo....',
      '....oCrrrrro....',
      '....orrrrrro....',
      '....odrrrrdo....',
      '.....oddddo.....',
      '......oooo......',
      '................',
      '................',
      '................'],
    gold: [
      '................',
      '................',
      '................',
      '.......ooo......',
      '......oYyyo.....',
      '.....oYyyyyo....',
      '...oooyyyyyo....',
      '..oYyyooyyyo....',
      '.oYyyyyooyo.....',
      '.oyyyyyyoooo....',
      '.oyyyyyyoyyyo...',
      '..oyyyyooYyyyo..',
      '...ooooyyyyyyo..',
      '......oyyyyyo...',
      '.......ooooo....',
      '................']
  };
  // 地圖物件
  ICONS.chest = [
    '................', '................', '................', '...oooooooooo...', '..oWWWWWWWWWWo..', '..owwwwwwwwwwo..', '..owwwwwwwwwwo..',
    '..oddddddddddo..', '..oWWWWyyWWWWo..', '..owwwwYywwwwo..', '..owwwwwwwwwwo..', '..odwwwwwwwwdo..', '..oddddddddddo..', '...oooooooooo...', '................', '................'];
  ICONS.chestOpen = [
    '................', '...oooooooooo...', '..oWWWWWWWWWWo..', '..owwwwwwwwwwo..', '..oooooooooooo..', '..oxxxxxxxxxxo..', '..oxxxxxxxxxxo..',
    '..oddddddddddo..', '..oWWWWWWWWWWo..', '..owwwwwwwwwwo..', '..owwwwwwwwwwo..', '..odwwwwwwwwdo..', '..oddddddddddo..', '...oooooooooo...', '................', '................'];
  ICONS.shrine = [
    '......oooo......', '.....oGggo......', '....oGggggo.....', '....oggggdo.....', '.....oggdo......', '......oooo......', '.....oMMmmo.....',
    '......oMmo......', '......oMmo......', '......oMmo......', '......oMmo......', '......oMmo......', '.....oMmmdo.....', '....oMmmmmdo....', '....oddddddo....', '.....oooooo.....'];
  ICONS.waypoint = [
    '................', '................', '................', '................', '..oooooooooooo..', '.oMMMMMMMMMMMMo.', 'oMmmmmmmmmmmmmdo',
    'omdgggggggggggdo', 'omgGGgggggggGgdo', 'omggggGGGgggggdo', 'omdgggggggggggdo', 'oMmmmmmmmmmmmmdo', 'oddddddddddddddo', '.oooooooooooooo.', '................', '................'];
  ICONS.exit = [
    '................', '................', 'oooooooooooooooo', 'oMMMMMMMMMMMMMMo', 'odddddddddddddd.', 'oxMMMMMMMMMMMMxo', 'oxdddddddddddd.o',
    'oxxMMMMMMMMMMxxo', 'oxxddddddddddxxo', 'oxxxMMMMMMMMxxxo', 'oxxxddddddddxxxo', 'oxxxxMMMMMMxxxxo', 'oxxxxxxxxxxxxxxo', 'oooooooooooooooo', '................', '................'];
  ICONS.stash = [
    '................', '..oooooooooooo..', '.oWWWWWWWWWWWWo.', '.owwwwwwwwwwwwo.', '.oddddddddddddo.', '.oWWWWWyyWWWWWo.', '.owwwwwYywwwwwo.',
    '.owwwwwwwwwwwwo.', '.odwwwwwwwwwwdo.', '.owwwwwwwwwwwwo.', '.odwwwwwwwwwwdo.', '.oddddddddddddo.', '..oooooooooooo..', '................', '................', '................'];
  S.objIcon = function (key, pal) {
    var ck = 'obj:' + key + JSON.stringify(pal || {});
    return cache[ck] || (cache[ck] = draw(key, pal || {}));
  };

  // 底材等級的材質
  var METAL = [
    { m: '#a07040', M: '#c89a60', d: '#6a4424' },     // 青銅 / 木
    { m: '#8a9098', M: '#b8c0c8', d: '#5a6068' },     // 鐵
    { m: '#b8c4d0', M: '#e8eef4', d: '#7a8898' },     // 鋼
    { m: '#d8a838', M: '#f8e080', d: '#9a6a18' }      // 金
  ];
  var SOFT = [   // 防具的低階是布、皮
    { m: '#8a7a5a', M: '#aa9a78', d: '#5a4a34' },
    { m: '#8a5a30', M: '#b07a48', d: '#5a3818' },
    METAL[1], METAL[3]
  ];
  var GEM = { normal: '#5a5a60', magic: '#6080ff', rare: '#f0d030', unique: '#f08a28', set: '#4cb84c', runeword: '#c8a870' };
  var base = { x: '#0a0604', o: '#14100c', w: '#7a5030', W: '#a07040', c: '#8a2020', C: '#c04040', l: '#6a4424', L: '#8a6034', s: '#e0d8c0', k: '#d8d0b8', y: '#e8b830', Y: '#fff0a0' };

  var cache = {};
  function draw(key, pal) {
    var rows = (ICONS[key] || ICONS.ring1).map(function (r) { return (r + '................').slice(0, 16); });
    var c = document.createElement('canvas'); c.width = c.height = 16;
    var g = c.getContext('2d');
    rows.forEach(function (row, y) {
      for (var x = 0; x < 16; x++) {
        var ch = row[x], col = pal[ch] || base[ch];
        if (ch === '.' || !col) continue;
        g.fillStyle = col; g.fillRect(x, y, 1, 1);
      }
    });
    return c;
  }
  S.itemTier = function (it) {
    var t = it.kind ? S.WEAPONS[it.kind].names.indexOf(it.base) : S.ARMORS[it.slot] ? S.ARMORS[it.slot].names.indexOf(it.base) : 0;
    return Math.max(0, t);
  };
  // 回傳 16×16 canvas
  // 符石：灰褐色的小石板，上面刻著每顆不同的橘色紋路
  function runeIcon(i) {
    var ck = 'rune' + i; if (cache[ck]) return cache[ck];
    var c = document.createElement('canvas'); c.width = c.height = 16; var g = c.getContext('2d');
    var px = function (x, y, col) { g.fillStyle = col; g.fillRect(x, y, 1, 1); };
    for (var y = 2; y < 14; y++) for (var x = 3; x < 13; x++) {
      var edge = (y === 2 || y === 13) && (x === 3 || x === 12);
      if (edge) continue;
      px(x, y, (x === 3 || y === 2) ? '#8a8070' : (x === 12 || y === 13) ? '#3a3428' : '#5e5646');
    }
    var s = (i + 1) * 2654435761 >>> 0, bit = function () { s = (s * 1103515245 + 12345) >>> 0; return (s >>> 16) & 1; };
    for (y = 0; y < 7; y++) for (x = 0; x < 3; x++) if (bit()) { px(5 + x, 4 + y, '#e08a30'); px(10 - x, 4 + y, '#e08a30'); }
    return (cache[ck] = c);
  }
  function withSockets(base, it) {
    var ck = (base._ck || '') + '|s' + it.sockets + ':' + (it.runes || []).length + (it.q === 'runeword' ? 'rw' : '');
    if (cache[ck]) return cache[ck];
    var c = document.createElement('canvas'); c.width = c.height = 16; var g = c.getContext('2d'); g.drawImage(base, 0, 0);
    for (var k = 0; k < it.sockets; k++) {
      var x = 1 + k * 3, y = 13;
      g.fillStyle = '#101010'; g.fillRect(x, y, 2, 2);
      if (k < (it.runes || []).length) { g.fillStyle = it.q === 'runeword' ? '#c8a870' : '#d08030'; g.fillRect(x, y, 2, 2); }
    }
    return (cache[ck] = c);
  }
  S.itemIconCanvas = function (it) {
    var key, pal = {};
    if (it.rune != null) return runeIcon(it.rune);
    if (it.gold) key = 'gold';
    else if (it.elixir) { key = 'potion'; pal = it.elixir === 'skill' ? { r: '#7a30b0', R: '#b070e0', d: '#401860' } : { r: '#c07818', R: '#e8b050', d: '#704008' }; pal.C = '#d8c8a0'; }
    else if (it.potion) { key = 'potion'; pal = it.potion === 'hp' ? { r: '#d02828', R: '#ff8080', d: '#801010' } : { r: '#2840d0', R: '#8090ff', d: '#101880' }; pal.C = '#e8e0d8'; }
    else {
      key = it.kind || it.slot;
      var tier = S.itemTier(it), soft = !it.kind && ['helm', 'armor', 'gloves', 'boots'].indexOf(it.slot) >= 0;
      var M = (soft ? SOFT : METAL)[tier];
      if (it.slot === 'amulet' || it.slot === 'ring1') M = METAL[3];
      if (it.kind === 'bow' || it.kind === 'staff' || it.kind === 'wand') pal = { w: ['#7a5030', '#6a4020', '#4a3020', '#3a2010'][tier], W: ['#a07040', '#8a5a30', '#7a5030', '#c09040'][tier] };
      pal.m = M.m; pal.M = M.M; pal.d = M.d;
      pal.g = GEM[it.q] || GEM.normal;
      if ((it.slot === 'amulet' || it.slot === 'ring1') && it.q === 'normal') pal.g = '#40a070';
    }
    var ck = key + JSON.stringify(pal);
    var base = cache[ck] || (cache[ck] = draw(key, pal)); base._ck = ck;
    return it.sockets ? withSockets(base, it) : base;
  };
  S.itemIconURL = function (it) {
    var c = S.itemIconCanvas(it);
    return c._url || (c._url = c.toDataURL());
  };
  S.ICON_KEYS = Object.keys(ICONS);
})(window.Sango);

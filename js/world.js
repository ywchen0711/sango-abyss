/*
 * 地圖：城鎮、洞窟 (細胞自動機)、房間 (隨機房間 + 走廊)；放怪物、寶箱、神龕、出口、傳送點
 * tiles: 0 地面  1 牆
 */
(function (S) {
  'use strict';

  function RNG(seed) {
    var s = seed >>> 0 || 1;
    return function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return (s >>> 0) / 4294967296; };
  }
  S.RNG = RNG;

  function Level(w, h) {
    this.w = w; this.h = h;
    this.tiles = new Uint8Array(w * h).fill(1);
    this.seen = new Uint8Array(w * h);
    this.ents = []; this.items = []; this.objs = []; this.projs = []; this.areas = []; this.fx = [];
  }
  Level.prototype.idx = function (x, y) { return y * this.w + x; };
  Level.prototype.solid = function (x, y) {
    x = Math.floor(x); y = Math.floor(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return true;
    return this.tiles[y * this.w + x] === 1;
  };
  Level.prototype.set = function (x, y, v) { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.tiles[y * this.w + x] = v; };
  // 兩點之間是否看得到 (牆會擋)
  Level.prototype.los = function (x0, y0, x1, y1) {
    var dx = x1 - x0, dy = y1 - y0, n = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) * 2);
    for (var i = 1; i < n; i++) if (this.solid(x0 + dx * i / n, y0 + dy * i / n)) return false;
    return true;
  };
  // 從某格出發的步數 (BFS)
  Level.prototype.dist = function (sx, sy) {
    var d = new Int32Array(this.w * this.h).fill(-1), q = [this.idx(sx, sy)], w = this.w;
    d[q[0]] = 0;
    for (var qi = 0; qi < q.length; qi++) {
      var i = q[qi], x = i % w, y = (i / w) | 0;
      for (var k = 0; k < 4; k++) {
        var nx = x + [1, -1, 0, 0][k], ny = y + [0, 0, 1, -1][k];
        if (nx < 0 || ny < 0 || nx >= w || ny >= this.h) continue;
        var j = ny * w + nx;
        if (d[j] >= 0 || this.tiles[j] === 1) continue;
        d[j] = d[i] + 1; q.push(j);
      }
    }
    return d;
  };
  S.Level = Level;

  // ---- 洞窟 ----
  function genCave(L, rnd) {
    var w = L.w, h = L.h, t = new Uint8Array(w * h);
    for (var i = 0; i < w * h; i++) {
      var x = i % w, y = (i / w) | 0;
      t[i] = (x < 2 || y < 2 || x >= w - 2 || y >= h - 2) ? 1 : rnd() < 0.44 ? 1 : 0;
    }
    for (var it = 0; it < 5; it++) {
      var n = new Uint8Array(w * h);
      for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
        var c = 0;
        for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) {
          var xx = x + dx, yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= w || yy >= h || t[yy * w + xx]) c++;
        }
        n[y * w + x] = (x < 2 || y < 2 || x >= w - 2 || y >= h - 2) ? 1 : c >= 5 ? 1 : 0;
      }
      t = n;
    }
    L.tiles = t;
  }

  // ---- 房間 + 走廊 ----
  function genRooms(L, rnd) {
    var rooms = [], tries = 0;
    while (rooms.length < 22 && tries++ < 400) {
      var rw = 5 + Math.floor(rnd() * 9), rh = 4 + Math.floor(rnd() * 7);
      var rx = 2 + Math.floor(rnd() * (L.w - rw - 4)), ry = 2 + Math.floor(rnd() * (L.h - rh - 4));
      if (rooms.some(function (r) { return rx < r.x + r.w + 2 && rx + rw + 2 > r.x && ry < r.y + r.h + 2 && ry + rh + 2 > r.y; })) continue;
      rooms.push({ x: rx, y: ry, w: rw, h: rh });
    }
    rooms.forEach(function (r) { for (var y = r.y; y < r.y + r.h; y++) for (var x = r.x; x < r.x + r.w; x++) L.set(x, y, 0); });
    function cx(r) { return Math.floor(r.x + r.w / 2); }
    function cy(r) { return Math.floor(r.y + r.h / 2); }
    function carve(a, b) {
      var x = cx(a), y = cy(a), x2 = cx(b), y2 = cy(b), wide = rnd() < 0.5 ? 2 : 1;
      var horizFirst = rnd() < 0.5;
      function dig(px, py) { for (var o = 0; o < wide; o++) { L.set(px, py + o, 0); L.set(px + o, py, 0); } }
      if (horizFirst) { while (x !== x2) { dig(x, y); x += x < x2 ? 1 : -1; } while (y !== y2) { dig(x, y); y += y < y2 ? 1 : -1; } }
      else { while (y !== y2) { dig(x, y); y += y < y2 ? 1 : -1; } while (x !== x2) { dig(x, y); x += x < x2 ? 1 : -1; } }
    }
    rooms.sort(function (a, b) { return a.x - b.x; });
    for (var i = 1; i < rooms.length; i++) carve(rooms[i - 1], rooms[i]);
    for (var j = 0; j < 4; j++) carve(rooms[Math.floor(rnd() * rooms.length)], rooms[Math.floor(rnd() * rooms.length)]);
    L.rooms = rooms;
  }

  // 只留下最大的連通區域
  function keepLargest(L) {
    var seen = new Int32Array(L.w * L.h).fill(-1), best = -1, bestN = 0, id = 0;
    for (var i = 0; i < L.w * L.h; i++) {
      if (L.tiles[i] || seen[i] >= 0) continue;
      var q = [i], n = 0; seen[i] = id;
      for (var qi = 0; qi < q.length; qi++) {
        var c = q[qi], x = c % L.w, y = (c / L.w) | 0; n++;
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) {
          var nx = x + d[0], ny = y + d[1];
          if (nx < 0 || ny < 0 || nx >= L.w || ny >= L.h) return;
          var j = ny * L.w + nx;
          if (!L.tiles[j] && seen[j] < 0) { seen[j] = id; q.push(j); }
        });
      }
      if (n > bestN) { bestN = n; best = id; }
      id++;
    }
    for (var k = 0; k < L.w * L.h; k++) if (!L.tiles[k] && seen[k] !== best) L.tiles[k] = 1;
  }

  function floorTiles(L) { var out = []; for (var i = 0; i < L.w * L.h; i++) if (!L.tiles[i]) out.push(i); return out; }
  function openAround(L, x, y, r) {
    for (var dy = -r; dy <= r; dy++) for (var dx = -r; dx <= r; dx++) if (L.solid(x + dx, y + dy)) return false;
    return true;
  }

  // ---- 城鎮 ----
  S.makeTown = function () {
    var L = new Level(36, 26);
    for (var y = 2; y < 24; y++) for (var x = 2; x < 34; x++) L.set(x, y, 0);
    [[8, 6], [9, 6], [26, 6], [27, 6], [8, 19], [26, 19], [27, 19]].forEach(function (p) { L.set(p[0], p[1], 1); });   // 幾根柱子 / 帳篷
    L.town = true;
    L.theme = { name: '營地', floor: '#6a8a4a', floor2: '#628244', wall: '#5a3a20', wallTop: '#8a6a40', deco: '#90b060' };
    L.start = { x: 18, y: 14 };
    L.objs.push({ kind: 'npc', npc: 'shop', name: '商人 老陳', x: 10.5, y: 8.5, sprite: 'strategist', pal: { a: '#a06030', b: '#f0d080' } });
    L.objs.push({ kind: 'npc', npc: 'smith', name: '鐵匠 王五', x: 25.5, y: 8.5, sprite: 'halberd', pal: { a: '#505050', b: '#c0c0c0' } });
    L.objs.push({ kind: 'npc', npc: 'stash', name: '倉庫', x: 10.5, y: 18.5, chest: 1 });
    L.objs.push({ kind: 'waypoint', x: 18.5, y: 19.5 });
    L.objs.push({ kind: 'npc', npc: 'gamble', name: '賭坊 阿九', x: 25.5, y: 18.5, sprite: 'assassin', pal: { a: '#702080', b: '#f0c0ff' } });
    for (var i = 0; i < L.w * L.h; i++) L.seen[i] = 1;
    return L;
  };

  // ---- 地城 ----
  // floor: 1–30   diff: 0–2   seed
  S.makeFloor = function (floor, diff, seed) {
    var rnd = RNG(seed || (floor * 7919 + diff * 104729 + (Date.now() & 0xffff)));
    var themeIdx = Math.min(S.THEMES.length - 1, Math.floor((floor - 1) / S.FLOORS_PER_THEME));
    var theme = S.THEMES[themeIdx], boss = floor % S.FLOORS_PER_THEME === 0;
    var L = new Level(boss ? 70 : 96, boss ? 56 : 72);
    if (theme.kind === 'rooms') genRooms(L, rnd); else genCave(L, rnd);
    keepLargest(L);
    L.floor = floor; L.diff = diff; L.theme = theme; L.themeIdx = themeIdx; L.bossFloor = boss;
    L.mlvl = floor + S.DIFFS[diff].mlvl;
    var cells = floorTiles(L);
    // 起點：隨便一個開闊的地面；出口：最遠的地方
    var start = null;
    for (var t = 0; t < 400 && !start; t++) {
      var c = cells[Math.floor(rnd() * cells.length)], x = c % L.w, y = (c / L.w) | 0;
      if (openAround(L, x, y, 1)) start = { x: x, y: y };
    }
    if (!start) { var c0 = cells[0]; start = { x: c0 % L.w, y: (c0 / L.w) | 0 }; }
    var d = L.dist(start.x, start.y), far = 0, fx = start.x, fy = start.y;
    for (var i = 0; i < d.length; i++) if (d[i] > far && openAround(L, i % L.w, (i / L.w) | 0, 1)) { far = d[i]; fx = i % L.w; fy = (i / L.w) | 0; }
    L.start = start;
    L.objs.push({ kind: 'waypoint', x: start.x + 0.5, y: start.y + 0.5 });
    L.start = { x: start.x + 1, y: start.y };
    if (boss) L.bossAt = { x: fx, y: fy };
    else L.objs.push({ kind: 'exit', x: fx + 0.5, y: fy + 0.5 });
    L.dmap = d;

    // 寶箱、神龕
    function freeSpot(minD) {
      for (var k = 0; k < 200; k++) {
        var c = cells[Math.floor(rnd() * cells.length)], x = c % L.w, y = (c / L.w) | 0;
        if (d[c] < minD || !openAround(L, x, y, 1)) continue;
        if (L.objs.some(function (o) { return Math.abs(o.x - x) < 4 && Math.abs(o.y - y) < 4; })) continue;
        return { x: x, y: y };
      }
      return null;
    }
    var nChest = boss ? 2 : 5 + Math.floor(rnd() * 4);
    for (var k = 0; k < nChest; k++) { var p = freeSpot(8); if (p) L.objs.push({ kind: 'chest', x: p.x + 0.5, y: p.y + 0.5, rare: rnd() < 0.15 }); }
    var SHRINES = Object.keys(S.SHRINES);
    var nShrine = boss ? 1 : 2 + Math.floor(rnd() * 2);
    for (k = 0; k < nShrine; k++) { var ps = freeSpot(8); if (ps) L.objs.push({ kind: 'shrine', shrine: SHRINES[Math.floor(rnd() * SHRINES.length)], x: ps.x + 0.5, y: ps.y + 0.5 }); }

    // 怪物
    L.spawns = [];
    var packs = boss ? 10 : 24 + Math.floor(rnd() * 8);
    for (k = 0; k < packs; k++) {
      var pp = freeSpot(12);
      if (!pp) continue;
      var r = rnd(), elite = r < 0.08 ? 'unique' : r < 0.22 ? 'champion' : null;
      var type = theme.mobs[Math.floor(rnd() * theme.mobs.length)];
      var n = elite === 'champion' ? 3 + Math.floor(rnd() * 2) : 3 + Math.floor(rnd() * 4);
      L.spawns.push({ x: pp.x, y: pp.y, type: type, n: n, elite: elite });
    }
    if (boss) L.spawns.push({ x: fx, y: fy, boss: true, n: 1 });
    L.rnd = rnd;
    return L;
  };

  // 神龕
  S.SHRINES = {
    combat: { name: '戰鬥神龕', color: '#ff6040', buff: { dmgPct: 60 }, dur: 60, desc: '傷害 +60%' },
    armor:  { name: '護甲神龕', color: '#60a0ff', buff: { defPct: 100 }, dur: 60, desc: '防禦 +100%' },
    speed:  { name: '疾風神龕', color: '#80ffe0', buff: { frw: 40, ias: 25 }, dur: 60, desc: '移動、攻擊速度提升' },
    exp:    { name: '經驗神龕', color: '#f0e060', buff: { xpPct: 50 }, dur: 90, desc: '經驗 +50%' },
    refill: { name: '回復神龕', color: '#60ff90', refill: 1, desc: '生命、法力全滿' },
    gem:    { name: '寶藏神龕', color: '#ffd040', loot: 1, desc: '湧出寶物' }
  };
})(window.Sango);

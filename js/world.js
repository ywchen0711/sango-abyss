/*
 * 地圖：城鎮、洞窟 (細胞自動機)、房間 (隨機房間 + 走廊)；放怪物、寶箱、神龕、出口、傳送點
 * tiles: 0 地面  1 牆  2 峭壁 (擋路、不擋視線)  3 高大物件 (樹、石柱…)  5 石階
 * 野外：每個地區 3 個相連的區域拼成一張大地圖 (S.makeOutdoor)，有高低台地、峭壁與石階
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
    var t = this.tiles[y * this.w + x];
    return t !== 0 && t !== 5;
  };
  // 擋視線 / 擋投射物：只有牆
  Level.prototype.opaque = function (x, y) {
    x = Math.floor(x); y = Math.floor(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return true;
    return this.tiles[y * this.w + x] === 1;
  };
  Level.prototype.walk = function (i) { var t = this.tiles[i]; return t === 0 || t === 5; };
  Level.prototype.set = function (x, y, v) { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.tiles[y * this.w + x] = v; };
  // 兩點之間是否看得到 (牆會擋)
  // 線段經過的每一格 (精確的格子走訪)；視線和投射物用同一套，才不會「看得到卻射到牆角」
  Level.prototype.segBlocked = function (x0, y0, x1, y1, skipEnd) {
    var cx = Math.floor(x0), cy = Math.floor(y0), ex = Math.floor(x1), ey = Math.floor(y1);
    var dx = x1 - x0, dy = y1 - y0, sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1;
    var tdx = dx ? Math.abs(1 / dx) : 1e9, tdy = dy ? Math.abs(1 / dy) : 1e9;
    var tx = dx ? (dx > 0 ? cx + 1 - x0 : x0 - cx) * tdx : 1e9, ty = dy ? (dy > 0 ? cy + 1 - y0 : y0 - cy) * tdy : 1e9;
    for (var guard = 0; guard < 400; guard++) {
      if (cx === ex && cy === ey) return !skipEnd && this.opaque(cx + 0.5, cy + 0.5);
      if (tx < ty) { tx += tdx; cx += sx; } else { ty += tdy; cy += sy; }
      if ((cx !== ex || cy !== ey) && this.opaque(cx + 0.5, cy + 0.5)) return true;
    }
    return false;
  };
  Level.prototype.los = function (x0, y0, x1, y1) { return !this.segBlocked(x0, y0, x1, y1, true); };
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
        if (d[j] >= 0 || !this.walk(j)) continue;
        d[j] = d[i] + 1; q.push(j);
      }
    }
    return d;
  };
  S.Level = Level;

  // ---- 洞窟 ----
  function genCave(L, rnd, fill) {
    var w = L.w, h = L.h, t = new Uint8Array(w * h);
    for (var i = 0; i < w * h; i++) {
      var x = i % w, y = (i / w) | 0;
      t[i] = (x < 2 || y < 2 || x >= w - 2 || y >= h - 2) ? 1 : rnd() < (fill || 0.44) ? 1 : 0;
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
  function genRooms(L, rnd, maxRooms) {
    var rooms = [], tries = 0;
    while (rooms.length < (maxRooms || 22) && tries++ < 400) {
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
      if (!L.walk(i) || seen[i] >= 0) continue;
      var q = [i], n = 0; seen[i] = id;
      for (var qi = 0; qi < q.length; qi++) {
        var c = q[qi], x = c % L.w, y = (c / L.w) | 0; n++;
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) {
          var nx = x + d[0], ny = y + d[1];
          if (nx < 0 || ny < 0 || nx >= L.w || ny >= L.h) return;
          var j = ny * L.w + nx;
          if (L.walk(j) && seen[j] < 0) { seen[j] = id; q.push(j); }
        });
      }
      if (n > bestN) { bestN = n; best = id; }
      id++;
    }
    for (var k = 0; k < L.w * L.h; k++) if (L.walk(k) && seen[k] !== best) L.tiles[k] = 1;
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
  S.makeFloor = function (floor, diff, seed, opt) {
    opt = opt || {};
    var rnd = RNG(seed || (floor * 7919 + diff * 104729 + (Date.now() & 0xffff)));
    var themeIdx = Math.min(S.THEMES.length - 1, Math.floor((floor - 1) / S.FLOORS_PER_THEME));
    var theme = S.THEMES[themeIdx], boss = floor % S.FLOORS_PER_THEME === 0;
    var L = new Level(opt.w || (boss ? 70 : 96), opt.h || (boss ? 56 : 72));
    if ((opt.kind || theme.kind) === 'rooms') genRooms(L, rnd); else genCave(L, rnd);
    keepLargest(L);
    L.hgt = new Uint8Array(L.w * L.h);
    var AA = S.AREAS[floor];
    if (AA && AA.kind === 'dun') {          // 地下城第一層也有高台
      if (L.rooms) L.rooms.forEach(function (r) { if (rnd() < 0.35) for (var yy = r.y; yy < r.y + r.h; yy++) for (var xx = r.x; xx < r.x + r.w; xx++) L.hgt[yy * L.w + xx] = 1; });
      else noiseHeights(L, floor * 17 + diff, null, 2);
      cliffs(L, rnd); keepLargest(L);
    }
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
    var A = S.AREAS[floor], dun = A && A.kind !== 'out';
    if (!dun || A.wp) L.objs.push({ kind: 'waypoint', x: start.x + 0.5, y: start.y + 0.5, floor: floor });
    if (dun) L.objs.push({ kind: 'up', x: start.x + 0.5, y: start.y - 0.5 + (L.solid(start.x, start.y - 1) ? 1.6 : 0), to: floor - 1 });
    L.start = { x: start.x + 1, y: start.y };
    if (boss) L.bossAt = { x: fx, y: fy };
    else L.objs.push({ kind: 'exit', x: fx + 0.5, y: fy + 0.5, to: floor + 1 });
    L.dmap = d;
    if (A) L.areaName = A.name;
    if (!boss) addProps(L, rnd, 0.008, [start]);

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
      var r = rnd(), eo = S.eliteOdds(L.mlvl, diff), elite = r < eo[0] ? 'unique' : r < eo[1] ? 'champion' : null;
      var type = theme.mobs[Math.floor(rnd() * theme.mobs.length)];
      var n = elite === 'champion' ? 3 + Math.floor(rnd() * 2) : 3 + Math.floor(rnd() * 4);
      L.spawns.push({ x: pp.x, y: pp.y, type: type, n: n, elite: elite });
    }
    if (boss) L.spawns.push({ x: fx, y: fy, boss: true, n: 1 });
    L.rnd = rnd;
    return L;
  };

  // ======================= 高低差 =======================
  function h3(x, y, k) { var h = (x * 374761393 + y * 668265263 + k * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  function vnoise(x, y, s, k) {
    var gx = Math.floor(x / s), gy = Math.floor(y / s), fx = x / s - gx, fy = y / s - gy;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    var a = h3(gx, gy, k), b = h3(gx + 1, gy, k), c = h3(gx, gy + 1, k), d = h3(gx + 1, gy + 1, k);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  }
  // L.hgt 已填好高度 (0–2)：比旁邊高的邊緣變成峭壁，再在峭壁上開石階讓所有地方連通
  function cliffs(L, rnd) {
    var W = L.w, H = L.h, T = L.tiles, hg = L.hgt, mark = [];
    for (var i = 0; i < W * H; i++) {
      if (T[i] !== 0) continue;
      var x = i % W, y = (i / W) | 0;
      var nb = [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, y > 0 ? i - W : -1, y < H - 1 ? i + W : -1];
      for (var k = 0; k < 4; k++) { var j = nb[k]; if (j >= 0 && T[j] === 0 && hg[j] < hg[i]) { mark.push(i); break; } }
    }
    mark.forEach(function (i) { T[i] = 2; });
    // 朝南的峭壁做成兩格高 (下面那格是岩壁的下半部)
    L.faceLow = new Uint8Array(W * H);
    mark.forEach(function (i) {
      var j = i + W;
      if (j < W * H - W && T[j] === 0 && hg[j] < hg[i] && T[j + W] !== 1) { T[j] = 2; L.faceLow[j] = 1; }
    });
    // 連通元件
    var comp = new Int32Array(W * H).fill(-1), nc = 0;
    for (i = 0; i < W * H; i++) {
      if (!L.walk(i) || comp[i] >= 0) continue;
      var q = [i]; comp[i] = nc;
      for (var qi = 0; qi < q.length; qi++) {
        var c = q[qi], cx = c % W;
        [cx > 0 ? c - 1 : -1, cx < W - 1 ? c + 1 : -1, c - W, c + W].forEach(function (j) { if (j >= 0 && j < W * H && L.walk(j) && comp[j] < 0) { comp[j] = nc; q.push(j); } });
      }
      nc++;
    }
    var par = []; for (i = 0; i < nc; i++) par.push(i);
    function find(a) { while (par[a] !== a) a = par[a] = par[par[a]]; return a; }
    // 候選石階：上下 (或左右) 兩邊是不同的區塊
    var cand = [];
    for (i = 0; i < W * H; i++) {
      if (T[i] !== 2) continue;
      x = i % W; y = (i / W) | 0;
      if (L.faceLow[i]) continue;
      var dbl = y < H - 2 && L.faceLow[i + W];
      var below = dbl ? i + 2 * W : i + W;
      if (y > 0 && below < W * H && comp[i - W] >= 0 && comp[below] >= 0 && comp[i - W] !== comp[below]) cand.push([i, comp[i - W], comp[below], 1, dbl]);
      else if (x > 0 && x < W - 1 && comp[i - 1] >= 0 && comp[i + 1] >= 0 && comp[i - 1] !== comp[i + 1]) cand.push([i, comp[i - 1], comp[i + 1], 0]);
    }
    for (i = cand.length - 1; i > 0; i--) { var r = Math.floor(rnd() * (i + 1)), tmp = cand[i]; cand[i] = cand[r]; cand[r] = tmp; }
    L.stairs = [];
    cand.forEach(function (cd) {
      var a = find(cd[1]), b = find(cd[2]), extra = a === b && rnd() < 0.04 && L.stairs.length < 60;
      if (a === b && !extra) return;
      if (!extra) par[a] = b;
      var i0 = cd[0];
      if (T[i0] !== 2) return;
      T[i0] = 5; L.stairs.push(i0);
      if (cd[4]) { T[i0 + W] = 5; L.stairs.push(i0 + W); }
      // 石階做成兩格寬
      var side = cd[3] ? [i0 - 1, i0 + 1] : [i0 - W, i0 + W];
      for (var s2 = 0; s2 < 2; s2++) {
        var j = side[s2], below2 = cd[4] ? j + 2 * W : j + W;
        if (T[j] === 2 && !L.faceLow[j] && (cd[3] ? comp[j - W] >= 0 && below2 < W * H && comp[below2] >= 0 && (!cd[4] || T[j + W] === 2) : comp[j - 1] >= 0 && comp[j + 1] >= 0)) {
          T[j] = 5; L.stairs.push(j); if (cd[4]) { T[j + W] = 5; L.stairs.push(j + W); } break;
        }
      }
    });
    // 還是分開的區塊：穿過峭壁挖一條石階路接到主要區域
    for (var pass = 0; pass < 300; pass++) {
      var lab = new Int32Array(W * H).fill(-1), sizes = [], n2 = 0;
      for (i = 0; i < W * H; i++) {
        if (!L.walk(i) || lab[i] >= 0) continue;
        var q2 = [i]; lab[i] = n2;
        for (var k2 = 0; k2 < q2.length; k2++) {
          var c2 = q2[k2], x2 = c2 % W;
          [x2 > 0 ? c2 - 1 : -1, x2 < W - 1 ? c2 + 1 : -1, c2 - W, c2 + W].forEach(function (j) { if (j >= 0 && j < W * H && L.walk(j) && lab[j] < 0) { lab[j] = n2; q2.push(j); } });
        }
        sizes.push(q2.length); n2++;
      }
      var main = sizes.indexOf(Math.max.apply(null, sizes)), small = -1;
      for (i = 0; i < n2; i++) if (i !== main && sizes[i] >= 20) { small = i; break; }
      if (small < 0) break;
      var from = new Int32Array(W * H).fill(-2), q3 = [];
      for (i = 0; i < W * H; i++) if (lab[i] === small) { from[i] = -1; q3.push(i); }
      var hitT = -1;
      for (var k3 = 0; k3 < q3.length && hitT < 0; k3++) {
        var c3 = q3[k3], x3 = c3 % W;
        [x3 > 0 ? c3 - 1 : -1, x3 < W - 1 ? c3 + 1 : -1, c3 - W, c3 + W].forEach(function (j) {
          var jx = j % W, jy = (j / W) | 0;
          if (hitT >= 0 || j < 0 || j >= W * H || from[j] !== -2 || T[j] === 3 || jx < 2 || jy < 2 || jx > W - 3 || jy > H - 3) return;
          from[j] = c3;
          if (lab[j] === main) hitT = j; else q3.push(j);
        });
      }
      if (hitT < 0) break;
      for (var p3 = from[hitT]; p3 >= 0 && lab[p3] !== small; p3 = from[p3]) {
        if (T[p3] === 2) { T[p3] = 5; L.stairs.push(p3); }
        else if (T[p3] === 1) { T[p3] = 0; [p3 + 1, p3 + W].forEach(function (q) { if (T[q] === 1 && q % W < W - 2 && q < W * (H - 2)) T[q] = 0; }); }
      }
    }
    L.stairDir = {};
    L.stairs.forEach(function (i) { L.stairDir[i] = (i >= W && i < W * H - W && (L.walk(i - W) || T[i - W] === 5) && (L.walk(i + W) || T[i + W] === 5)) ? 1 : 0; });
  }
  function noiseHeights(L, seed, mask, levels) {
    for (var i = 0; i < L.w * L.h; i++) {
      if (mask && !mask[i]) continue;
      var x = i % L.w, y = (i / L.w) | 0, n = vnoise(x, y, 12, seed) * 0.75 + vnoise(x, y, 5, seed + 1) * 0.25;
      L.hgt[i] = n < 0.5 ? 0 : (n < 0.68 || levels < 3) ? 1 : 2;
    }
  }

  // 高大物件 (樹、石柱…)：放在四周都空曠的地面，不會擋住通路
  var PROPS = { '荒野': ['oak', 'pine', 'oak'], '洞窟': ['stalag', 'column'], '古墓': ['pillar', 'statue', 'tomb'], '沙漠': ['spire', 'cactus', 'palm'], '冰原': ['snowpine', 'icespike', 'snowpine'], '煉獄': ['spike', 'bonepile', 'brazier'] };
  function addProps(L, rnd, density, avoid) {
    var kinds = PROPS[L.theme.name]; if (!kinds) return;
    L.props = L.props || [];
    for (var i = 0; i < L.w * L.h; i++) {
      if (L.tiles[i] !== 0 || rnd() > density) continue;
      var x = i % L.w, y = (i / L.w) | 0;
      if (!openAround(L, x, y, 1)) continue;
      var nearStair = false;
      for (var dy = -2; dy <= 2 && !nearStair; dy++) for (var dx = -2; dx <= 2; dx++) if (L.tiles[i + dy * L.w + dx] === 5) { nearStair = true; break; }
      if (nearStair) continue;
      if (avoid.some(function (p) { return Math.abs(p.x - x) < 4 && Math.abs(p.y - y) < 4; })) continue;
      if (L.objs.some(function (o) { return Math.abs(o.x - x) < 3 && Math.abs(o.y - y) < 3; })) continue;
      L.tiles[i] = 3;
      L.props.push({ x: x, y: y, kind: kinds[Math.floor(rnd() * kinds.length)], v: Math.floor(rnd() * 4) });
    }
    // 保險：走不到的地面 → 拿掉旁邊的物件；還是走不到就填成牆，怪物生成點也移掉
    for (var pass = 0; pass < 3; pass++) {
      var d = L.dist(L.start.x, L.start.y), cut = false;
      for (i = 0; i < L.w * L.h; i++) {
        if (!L.walk(i) || d[i] >= 0) continue;
        [i - 1, i + 1, i - L.w, i + L.w].forEach(function (j) { if (L.tiles[j] === 3) { L.tiles[j] = 0; cut = true; L.props = L.props.filter(function (p) { return p.y * L.w + p.x !== j; }); } });
      }
      if (!cut) break;
    }
    d = L.dist(L.start.x, L.start.y);
    for (i = 0; i < L.w * L.h; i++) if (L.walk(i) && d[i] < 0) L.tiles[i] = 1;
    if (L.spawns) L.spawns = L.spawns.filter(function (s) { return d[Math.floor(s.y) * L.w + Math.floor(s.x)] >= 0; });
  }

  // ======================= 野外：一個地區 3 個相連區域 =======================
  var ZW = 64, ZH = 50;
  var LAYOUTS = [[[0, 0], [1, 0], [2, 0]], [[0, 0], [0, 1], [0, 2]],
    [[0, 0], [1, 0], [1, 1]], [[0, 0], [0, 1], [1, 1]], [[0, 1], [0, 0], [1, 0]], [[0, 1], [1, 1], [1, 0]],
    [[1, 0], [0, 0], [0, 1]], [[1, 1], [0, 1], [0, 0]], [[1, 0], [1, 1], [0, 1]], [[1, 1], [1, 0], [0, 0]]];
  S.areaName = function (f) { return S.AREAS[f] ? S.AREAS[f].name : '第 ' + f + ' 層'; };
  S.makeOutdoor = function (act, diff, seed) {
    var rnd = RNG(seed || (act * 9973 + diff * 104729 + (Date.now() & 0xffff)));
    var theme = S.THEMES[act], lay = LAYOUTS[Math.floor(rnd() * LAYOUTS.length)];
    var cw = 1 + Math.max.apply(null, lay.map(function (c) { return c[0]; })), ch = 1 + Math.max.apply(null, lay.map(function (c) { return c[1]; }));
    var L = new Level(cw * ZW, ch * ZH), W = L.w;
    L.theme = theme; L.themeIdx = act; L.diff = diff; L.outdoor = true; L.act = act;
    L.hgt = new Uint8Array(L.w * L.h); L.zoneId = new Uint8Array(L.w * L.h);
    L.bakeSeed = act * 31 + diff * 7 + 5;
    var base = act * S.FLOORS_PER_THEME;
    // 各區域地形
    lay.forEach(function (c, zi) {
      var Z = new Level(ZW, ZH);
      if (theme.kind === 'rooms') genRooms(Z, rnd, 14); else genCave(Z, rnd, 0.41);
      keepLargest(Z);
      var ox = c[0] * ZW, oy = c[1] * ZH;
      for (var y = 0; y < ZH; y++) for (var x = 0; x < ZW; x++) {
        var i = (oy + y) * W + ox + x;
        L.tiles[i] = Z.tiles[y * ZW + x]; L.zoneId[i] = zi + 1;
      }
      // 房間型：有些房間墊高成高台
      if (Z.rooms) Z.rooms.forEach(function (r) { if (rnd() < 0.35) for (var yy = r.y; yy < r.y + r.h; yy++) for (var xx = r.x; xx < r.x + r.w; xx++) L.hgt[(oy + yy) * W + ox + xx] = 1; });
    });
    if (theme.kind !== 'rooms') noiseHeights(L, L.bakeSeed, null, 3);
    // 區域之間的通道
    L.gates = {}; L.entry = {};
    function dig(x, y) { if (x > 1 && y > 1 && x < L.w - 2 && y < L.h - 2) L.tiles[y * W + x] = 0; }
    // 從 (px,py) 挖一條 3 格寬的路，接到第 z 區最近的地面
    function connect(px, py, z) {
      var best = null, bd = 1e9;
      for (var i = 0; i < W * L.h; i++) {
        if (L.tiles[i] !== 0 || L.zoneId[i] !== z) continue;
        var dd = Math.abs(i % W - px) + Math.abs(((i / W) | 0) - py);
        if (dd < bd && dd > 2) { bd = dd; best = i; }
      }
      if (best === null) return;
      var tx = best % W, ty = (best / W) | 0, x = px, y = py, hf = rnd() < 0.5;
      function d3(x, y) { for (var o = -1; o <= 1; o++) for (var o2 = -1; o2 <= 1; o2++) dig(x + o, y + o2); }
      while (x !== tx || y !== ty) {
        d3(x, y);
        if ((hf && x !== tx) || y === ty) x += x < tx ? 1 : -1; else y += y < ty ? 1 : -1;
      }
      d3(tx, ty);
    }
    for (var zi = 0; zi < 2; zi++) {
      var A = lay[zi], B = lay[zi + 1], horiz = A[1] === B[1];
      var g, dir;
      if (horiz) {
        var bx = Math.max(A[0], B[0]) * ZW, gy = A[1] * ZH + Math.floor(ZH * (0.3 + rnd() * 0.4));
        dir = B[0] > A[0] ? 1 : -1;
        for (var k = -3; k <= 2; k++) for (var o = -1; o <= 1; o++) dig(bx + k, gy + o);
        connect(bx - 4, gy, A[0] < B[0] ? zi + 1 : zi + 2); connect(bx + 3, gy, A[0] < B[0] ? zi + 2 : zi + 1);
        g = { x: bx + dir * 4 + (dir < 0 ? -1 : 0) + 0.5, y: gy + 0.5 };
      } else {
        var by = Math.max(A[1], B[1]) * ZH, gx = A[0] * ZW + Math.floor(ZW * (0.3 + rnd() * 0.4));
        dir = B[1] > A[1] ? 1 : -1;
        for (k = -3; k <= 2; k++) for (o = -1; o <= 1; o++) dig(gx + o, by + k);
        connect(gx, by - 4, A[1] < B[1] ? zi + 1 : zi + 2); connect(gx, by + 3, A[1] < B[1] ? zi + 2 : zi + 1);
        g = { x: gx + 0.5, y: by + dir * 4 + (dir < 0 ? -1 : 0) + 0.5 };
      }
      L.gates[base + zi + 1] = g;          // 從第 zi+1 區往下一區的入口 (在下一區裡)
      L.entry[base + zi + 2] = g;
    }
    // 通道附近同一個高度，避免出口一出來就是峭壁
    Object.keys(L.gates).forEach(function (f) {
      var g = L.gates[f];
      for (var y = -6; y <= 6; y++) for (var x = -6; x <= 6; x++) { var i = (Math.floor(g.y) + y) * W + Math.floor(g.x) + x; if (i >= 0 && i < W * L.h) L.hgt[i] = 0; }
    });
    cliffs(L, rnd);
    keepLargest(L);
    var cells = floorTiles(L);
    // 第 1 區的傳送點 (起點)
    function zoneCells(z) { return cells.filter(function (c) { return L.zoneId[c] === z; }); }
    function openSpot(list, far) {
      for (var t = 0; t < 600; t++) {
        var c = list[Math.floor(rnd() * list.length)], x = c % W, y = (c / W) | 0;
        if (openAround(L, x, y, 2) && (!far || far(x, y))) return { x: x, y: y };
      }
      var c0 = list[0]; return { x: c0 % W, y: (c0 / W) | 0 };
    }
    var z1 = zoneCells(1), start = openSpot(z1, function (x, y) { var g = L.gates[base + 1]; return Math.hypot(x - g.x, y - g.y) > 25; });
    L.start = { x: start.x + 1, y: start.y };
    L.wps = {};
    L.objs.push({ kind: 'waypoint', x: start.x + 0.5, y: start.y + 0.5, floor: base + 1 }); L.wps[base + 1] = { x: start.x + 1, y: start.y };
    L.entry[base + 1] = { x: start.x + 1.5, y: start.y + 0.5 };
    var d = L.dist(start.x, start.y);
    // 第 3 區：傳送點 + 洞穴入口 (最遠的地方)
    var z3 = zoneCells(3), g3 = L.gates[base + 2];
    var wp3 = openSpot(z3, function (x, y) { return Math.hypot(x - g3.x, y - g3.y) > 8 && Math.hypot(x - g3.x, y - g3.y) < 22; });
    L.objs.push({ kind: 'waypoint', x: wp3.x + 0.5, y: wp3.y + 0.5, floor: base + 3 }); L.wps[base + 3] = { x: wp3.x + 1, y: wp3.y };
    var far = -1, cave = null;
    if (!z3.length) z3 = zoneCells(2).length ? zoneCells(2) : z1;
    z3.forEach(function (c) { if (d[c] > far && openAround(L, c % W, (c / W) | 0, 1)) { far = d[c]; cave = { x: c % W, y: (c / W) | 0 }; } });
    L.objs.push({ kind: 'exit', cave: 1, x: cave.x + 0.5, y: cave.y + 0.5, to: base + 4 });
    L.caveAt = { x: cave.x + 0.5, y: cave.y + 1.5 };
    if (L.solid(L.caveAt.x, L.caveAt.y)) L.caveAt = { x: cave.x + 1.5, y: cave.y + 0.5 };
    L.dmap = d;
    // 支線洞口：第 1、2 區各一個，離傳送點、區域出口都遠一點
    var sideSpots = [];
    [1, 2, 3].forEach(function (z) {
      var sid = z < 3 ? 100 + act * 2 + z : 120 + act;      // 第 3 區：巨獸
      if (!S.AREAS[sid]) return;
      var zc = zoneCells(z); if (!zc.length) return;
      var gz = L.gates[base + z], best = null, bs = -1;
      for (var t = 0; t < 300; t++) {
        var c = zc[Math.floor(rnd() * zc.length)], x = c % W, y = (c / W) | 0;
        if (!openAround(L, x, y, 1) || L.solid(x, y + 1)) continue;
        var s = Math.min(Math.hypot(x - start.x, y - start.y), gz ? Math.hypot(x - gz.x, y - gz.y) : 99, Math.hypot(x - cave.x, y - cave.y), Math.hypot(x - wp3.x, y - wp3.y));
        if (s > bs) { bs = s; best = { x: x, y: y }; }
      }
      if (!best) return;
      L.objs.push({ kind: 'sidedoor', x: best.x + 0.5, y: best.y + 0.5, to: sid });
      sideSpots.push(best);
    });
    // 區域名稱、怪物等級
    L.zones = {}; [1, 2, 3].forEach(function (z) { L.zones[z] = base + z; });
    L.floor = base + 1; L.mlvl = L.floor + S.DIFFS[diff].mlvl; L.areaName = S.AREAS[L.floor].name;
    addProps(L, rnd, 0.022, [start, wp3, cave, L.gates[base + 1], L.gates[base + 2]].concat(sideSpots));
    // 寶箱、神龕、怪物 (每區)
    var SHR = Object.keys(S.SHRINES);
    L.spawns = [];
    [1, 2, 3].forEach(function (z) {
      var zc = zoneCells(z), f = base + z;
      function spot(minD) {
        for (var t = 0; t < 200; t++) {
          var c = zc[Math.floor(rnd() * zc.length)], x = c % W, y = (c / W) | 0;
          if (d[c] < minD || L.tiles[c] !== 0 || !openAround(L, x, y, 1)) continue;
          if (L.objs.some(function (o) { return Math.abs(o.x - x) < 4 && Math.abs(o.y - y) < 4; })) continue;
          return { x: x, y: y };
        }
        return null;
      }
      var n = 3 + Math.floor(rnd() * 3), p, k;
      for (k = 0; k < n; k++) { p = spot(8); if (p) L.objs.push({ kind: 'chest', x: p.x + 0.5, y: p.y + 0.5, rare: rnd() < 0.15 }); }
      n = 1 + Math.floor(rnd() * 2);
      for (k = 0; k < n; k++) { p = spot(8); if (p) L.objs.push({ kind: 'shrine', shrine: SHR[Math.floor(rnd() * SHR.length)], x: p.x + 0.5, y: p.y + 0.5 }); }
      n = 15 + Math.floor(rnd() * 6);
      for (k = 0; k < n; k++) {
        p = spot(12); if (!p) continue;
        var r = rnd(), eo = S.eliteOdds(f + S.DIFFS[diff].mlvl, diff), elite = r < eo[0] ? 'unique' : r < eo[1] ? 'champion' : null;
        L.spawns.push({ x: p.x, y: p.y, type: theme.mobs[Math.floor(rnd() * theme.mobs.length)], n: elite === 'champion' ? 3 + Math.floor(rnd() * 2) : 3 + Math.floor(rnd() * 4), elite: elite, mlvl: f + S.DIFFS[diff].mlvl });
      }
    });
    L.rnd = rnd;
    return L;
  };
  // ---- 支線區域 ----
  var SIDE_TINT = { nest: '#5a6a20', vault: '#b08020', shrine: '#4060c0' };
  function mixHex(a, b, t) {
    var x = parseInt(a.slice(1), 16), y = parseInt(b.slice(1), 16), o = '#';
    [16, 8, 0].forEach(function (s) { var v = Math.round((x >> s & 255) * (1 - t) + (y >> s & 255) * t); o += (v < 16 ? '0' : '') + v.toString(16); });
    return o;
  }
  S.makeSide = function (id, diff, seed) {
    var A = S.AREAS[id], type = A.side;
    if (type === 'titan' && S.Titan) return S.Titan.make(id, diff, seed);
    var L = S.makeFloor(A.lvl, diff, seed || (id * 7919 + diff * 104729 + (Date.now() & 0xffff)), { w: 74, h: 58, kind: type === 'vault' ? 'rooms' : type === 'nest' ? 'cave' : null });
    var rnd = L.rnd, th = L.theme, tint = SIDE_TINT[type];
    L.theme = {}; for (var k in th) L.theme[k] = th[k];
    ['floor', 'floor2', 'wall', 'wallTop', 'deco'].forEach(function (k) { L.theme[k] = mixHex(th[k], tint, k === 'deco' ? 0.45 : 0.22); });
    L.theme.name = th.name + '・' + S.SIDE_TYPES[type];
    L.side = id; L.areaName = A.name; L.bakeSeed = id * 13 + diff;
    var ex = L.objs.filter(function (o) { return o.kind === 'exit'; })[0], far = ex ? { x: Math.floor(ex.x), y: Math.floor(ex.y) } : L.start;
    var wpo = L.objs.filter(function (o) { return o.kind === 'waypoint'; })[0];
    L.objs = L.objs.filter(function (o) { return o.kind !== 'exit' && o.kind !== 'waypoint' && o.kind !== 'up'; });
    var s0 = wpo ? { x: wpo.x, y: wpo.y } : { x: L.start.x - 0.5, y: L.start.y + 0.5 };
    L.objs.push({ kind: 'up', x: s0.x, y: s0.y, to: A.from, side: id });
    var cells = [];
    for (var i = 0; i < L.w * L.h; i++) if (L.tiles[i] === 0 && L.dmap[i] > 10 && L.dmap[i] < 1e8 && openAround(L, i % L.w, (i / L.w) | 0, 1)) cells.push(i);
    function spot() {
      for (var t = 0; t < 200; t++) {
        var c = cells[Math.floor(rnd() * cells.length)], x = c % L.w, y = (c / L.w) | 0;
        if (L.objs.some(function (o) { return Math.abs(o.x - x) < 4 && Math.abs(o.y - y) < 4; })) continue;
        return { x: x, y: y };
      }
      return null;
    }
    var mobs = th.mobs, n, p, j;
    if (type === 'nest') {                    // 巢穴：只有一種怪，數量很多，最深處是巢穴之主
      var one = A.mob || mobs[(id * 3) % mobs.length];
      L.spawns.forEach(function (s) { s.type = one; s.n += 2; });
      for (j = 0; j < 8; j++) { p = spot(); if (p) L.spawns.push({ x: p.x, y: p.y, type: one, n: 4 + Math.floor(rnd() * 3) }); }
      L.nestType = one;
    } else if (type === 'vault') {           // 寶庫：怪少但都是菁英，寶箱多
      L.spawns = L.spawns.filter(function (s, idx) { return idx % 2 === 0; });
      L.spawns.forEach(function (s) { if (!s.elite) s.elite = 'champion'; });
      for (j = 0; j < 7; j++) { p = spot(); if (p) L.objs.push({ kind: 'chest', x: p.x + 0.5, y: p.y + 0.5, rare: rnd() < 0.5 }); }
    } else {                                  // 聖所：神龕很多，守衛是冠軍怪
      var SH = Object.keys(S.SHRINES);
      for (j = 0; j < 5; j++) { p = spot(); if (p) L.objs.push({ kind: 'shrine', shrine: SH[Math.floor(rnd() * SH.length)], x: p.x + 0.5, y: p.y + 0.5 }); }
      L.spawns.forEach(function (s) { if (!s.elite && rnd() < 0.4) s.elite = 'champion'; });
    }
    // 最深處：區域之主 (金色菁英) + 大寶箱
    L.spawns.push({ x: far.x, y: far.y, type: L.nestType || mobs[Math.floor(rnd() * mobs.length)], n: 1, elite: 'unique', sideBoss: 1 });
    L.objs.push({ kind: 'chest', x: far.x + 1.5, y: far.y + 0.5, rare: true, big: 1 });
    L.sideBossAt = far;
    return L;
  };
  // 地區 f 的地圖：野外區域回傳整張野外地圖
  S.makeArea = function (f, diff, seed) {
    var A = S.AREAS[f];
    return A.kind === 'out' ? S.makeOutdoor(A.act, diff, seed) : A.kind === 'side' ? S.makeSide(f, diff, seed) : S.makeFloor(f, diff, seed);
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

/*
 * 死亡迷宮：營地西邊的冥門進去，100 層，全部都是亡靈
 * 每層是一座真正的迷宮 (3 格寬的走道 + 幾間墓室)，找到往下的階梯；每 10 層是首領層，打倒首領才有階梯
 * 難度：一開始就是煉獄等級，越深怪物血量、傷害越高；每層有 1~5 個「冥咒」(越深越多)
 * 進度每個角色各自算：打倒第 10、20…層的首領後，下次可以從第 11、21…層開始
 */
(function (S) {
  'use strict';
  var G = S.G, M = S.Maze = {};
  M.FLOORS = 100; M.BASE = 1000;

  // ======================= 亡靈 =======================
  var BONE = '#c8c2ac', BONE2 = '#8a8676';
  var UND = {
    uSkelWar:   { name: '骷髏戰士', sprite: 'halberd', pal: { a: BONE, b: '#5e5a4c', s: BONE }, hp: 1.2, dmg: 1.2, speed: 3.0, ai: 'melee', xp: 1.3 },
    uSkelMage:  { name: '骷髏術士', sprite: 'sorcerer', pal: { a: '#b0aa94', b: '#4a6280', s: BONE }, hp: 0.9, dmg: 1.3, speed: 2.6, ai: 'caster', elem: 'cold', xp: 1.5 },
    uGhoul:     { name: '食屍鬼', sprite: 'wolf', pal: { f: '#7a8668', d: '#4a5640', o: '#181e12', e: '#8a3024', n: '#181e12' }, hp: 1.0, dmg: 1.1, speed: 4.4, ai: 'melee', xp: 1.2 },
    uBoneXbow:  { name: '骨弩手', sprite: 'crossbow', pal: { a: BONE, b: '#5e5a4c', s: BONE }, hp: 0.9, dmg: 1.2, speed: 2.8, ai: 'ranged', xp: 1.4 },
    uBanshee:   { name: '哭喪女妖', sprite: 'strategist', pal: { a: '#7a8098', b: '#a8b0c0', s: '#9aa2b2' }, hp: 1.0, dmg: 1.4, speed: 3.2, ai: 'caster', elem: 'light', xp: 1.6 },
    uBoneRider: { name: '白骨騎兵', sprite: 'cavalry', pal: { a: BONE, b: '#5e5a4c', s: BONE, h: '#9a9484', H: '#5e5a4c' }, hp: 2.0, dmg: 1.6, speed: 3.8, ai: 'charger', xp: 2.0 },
    uAbom:      { name: '腐屍巨魔', sprite: 'bear', pal: { d: '#5a6648', o: '#12180e', e: '#7a2a20', n: '#28321e' }, hp: 3.2, dmg: 1.8, speed: 2.2, ai: 'melee', poison: 1, xp: 2.6, scale: 1.5 },
    uRevenant:  { name: '怨魂刺客', sprite: 'assassin', pal: { a: '#2c2c36', b: '#4a6078', s: '#7a8696' }, hp: 1.2, dmg: 1.7, speed: 4.2, ai: 'melee', xp: 1.7 },
    uLich:      { name: '巫妖', sprite: 'sorcerer', pal: { a: '#34283e', b: '#6a5088', s: BONE }, hp: 1.5, dmg: 1.7, speed: 2.6, ai: 'caster', elem: 'cold', xp: 2.2 },
    uWisp:      { name: '冥火', sprite: 'snake', pal: { g: '#3e5a7a', G: '#26364e', o: '#0e1420', e: '#8aa0b8', t: '#5a7490' }, hp: 0.7, dmg: 1.3, speed: 4.0, ai: 'caster', elem: 'fire', xp: 1.3 },
    uDeathKnight: { name: '死亡騎士', sprite: 'heavycav', pal: { a: '#2a2a32', b: '#5e2028', s: '#7a8274', h: '#22222a', H: '#121216' }, hp: 2.8, dmg: 1.9, speed: 3.6, ai: 'charger', xp: 2.8, scale: 1.25 },
    uBoneGolem: { name: '骨魔像', sprite: 'b_golem', pal: { o: '#26221c', a: BONE, b: BONE2, c: '#d4cebc', d: '#6a6658', D: '#4a4840', e: '#7a3028' }, hp: 4.2, dmg: 1.9, speed: 1.9, ai: 'melee', xp: 3.4, scale: 2.1, pack: 0.3 }
  };
  Object.keys(UND).forEach(function (k) { UND[k].undead = 1; S.MONSTERS[k] = UND[k]; });
  ['zombie', 'skelBow', 'ghost', 'tombGuard', 'wraithBlue', 'wraithPurple'].forEach(function (k) { if (S.MONSTERS[k]) S.MONSTERS[k].undead = 1; });
  // 越深出現的種類越多
  var POOL = [
    [1, ['zombie', 'skelBow', 'uSkelWar', 'ghost', 'uGhoul', 'uSkelMage']],
    [21, ['tombGuard', 'uBoneXbow', 'uBanshee', 'uBoneRider', 'wraithBlue']],
    [41, ['uAbom', 'uRevenant', 'uLich', 'wraithPurple']],
    [61, ['uDeathKnight', 'uBoneGolem', 'uWisp']]
  ];
  M.pool = function (n) { var a = []; POOL.forEach(function (p) { if (n >= p[0]) a = a.concat(p[1].filter(function (k) { return S.MONSTERS[k]; })); }); return a; };

  // 每 10 層的首領
  M.BOSSES = [
    { name: '屍將 腐骨', sprite: 'general', pal: { a: '#3c4a30', b: '#8a8048', h: '#4a5840', H: '#2a3022' }, hp: 16, dmg: 2.1, ai: 'melee', elem: 'poison', scale: 1.7 },
    { name: '千棺墓守', sprite: 'shield', pal: { a: '#3a3a30', b: '#8a7a40', s: '#7a8668' }, hp: 20, dmg: 2.2, ai: 'melee', scale: 1.9 },
    { name: '鬼母 幽姬', sprite: 'strategist', pal: { a: '#5a6078', b: '#9aa2b8', s: '#9aa2b2' }, hp: 16, dmg: 2.4, ai: 'caster', elem: 'cold', scale: 1.8 },
    { name: '白骨騎將', sprite: 'cavalry', pal: { a: BONE, b: '#6a2a28', s: BONE, h: '#a8a290', H: '#5e5a4c' }, hp: 20, dmg: 2.5, ai: 'charger', scale: 1.8 },
    { name: '冥火巫妖', sprite: 'sorcerer', pal: { a: '#2a2034', b: '#8a4a30', s: BONE }, hp: 18, dmg: 2.7, ai: 'caster', elem: 'fire', scale: 1.9 },
    { name: '屍山巨魔', sprite: 'bear', pal: { d: '#4a5638', o: '#0e120a', e: '#8a2a20', n: '#222a18' }, hp: 28, dmg: 2.7, ai: 'melee', poison: 1, scale: 2.4 },
    { name: '黑無常', sprite: 'heavycav', pal: { a: '#1c1c22', b: '#3a3a48', s: '#6a7068', h: '#18181e', H: '#0c0c10' }, hp: 24, dmg: 2.9, ai: 'charger', elem: 'cold', scale: 1.9 },
    { name: '怨魂之王', sprite: 'b_wraith', pal: { o: '#0e0c16', a: '#4a4a66', b: '#2a2a40', c: '#6a6a88', d: '#5a4a78', D: '#3a2e52', e: '#8a7aa8' }, hp: 24, dmg: 3.0, ai: 'caster', elem: 'light', scale: 2.6 },
    { name: '不死將軍 鬼面', sprite: 'general', pal: { a: '#2a1c1c', b: '#7a2a22', h: '#3a2424', H: '#1a0e0e' }, hp: 30, dmg: 3.2, ai: 'melee', scale: 2.0 },
    { name: '冥王 九幽', sprite: 'general', pal: { a: '#1a1424', b: '#5a3a78', h: '#241c30', H: '#0e0a14' }, hp: 44, dmg: 3.0, ai: 'caster', elem: 'cold', scale: 2.3 }
  ];

  // ======================= 冥咒 (每層的詞綴) =======================
  M.CURSES = {
    swift:   { name: '迅屍', desc: '怪物移動、攻擊速度 +25%' },
    bone:    { name: '骨甲', desc: '怪物防禦 ×2.5' },
    frost:   { name: '寒魂', desc: '沒有元素的怪物改用冰冷攻擊' },
    vamp:    { name: '吸魂', desc: '怪物攻擊會吸血' },
    horde:   { name: '屍潮', desc: '怪物數量 +50%' },
    elite:   { name: '冥將', desc: '菁英怪大量出現' },
    revive:  { name: '不死', desc: '倒下的亡靈有 35% 會在 4 秒後爬起來' },
    miasma:  { name: '瘴氣', desc: '每秒失去 1% 最大生命 (不會致死)' },
    hex:     { name: '冥咒', desc: '你的所有抗性再 -25%' },
    berserk: { name: '狂屍', desc: '怪物傷害 +30%' }
  };
  var CK = Object.keys(M.CURSES);

  // 第 n 層的數值
  M.info = function (n) {
    return {
      mlvl: Math.min(99, 60 + Math.floor(n * 0.4)),
      hp: 1.5 * (1 + 0.05 * n), dmg: 1.0 + 0.012 * n, xp: 1.2 + 0.02 * n,
      nCurse: Math.min(5, 1 + Math.floor(n / 25)), boss: n % 10 === 0,
      res: -80 - Math.floor(n / 10) * 4
    };
  };
  M.curses = function (n) {                      // 同一層的冥咒固定 (每個角色都一樣)
    var r = S.RNG(n * 7349 + 11), I = M.info(n), out = [], keys = CK.slice();
    while (out.length < I.nCurse && keys.length) out.push(keys.splice(Math.floor(r() * keys.length), 1)[0]);
    return out;
  };
  M.of = function (h) { return h.maze || (h.maze = { best: 0, deep: 0, runs: 0 }); };
  M.resumeAt = function (h, n) { var cp = M.checkpoints(h).filter(function (f) { return f <= n; }); return cp[cp.length - 1] || 1; };
  M.checkpoints = function (h) { var m = M.of(h), a = [1]; for (var f = 11; f <= M.FLOORS; f += 10) if (m.best >= f - 1) a.push(f); return a; };

  // ======================= 地圖：真正的迷宮 =======================
  var THEME = { name: '死亡迷宮', kind: 'rooms', floor: '#3c3842', floor2: '#36323c', wall: '#0e0c12', wallTop: '#24202a', deco: '#6a6070' };
  function open3(L, x, y) { for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) if (L.solid(x + dx, y + dy)) return false; return true; }
  M.make = function (n, seed) {
    var rnd = S.RNG(seed || (n * 104729 + (Date.now() & 0xffff))), I = M.info(n), boss = I.boss;
    var CW = boss ? 15 : 19, CH = boss ? 11 : 13, P = 4, W = CW * P + 1, H = CH * P + 1;
    var L = new S.Level(W, H);
    function cell(cx, cy) { for (var y = 0; y < 3; y++) for (var x = 0; x < 3; x++) L.set(cx * P + 1 + x, cy * P + 1 + y, 0); }
    function knock(cx, cy, dx, dy) {              // 打掉兩格之間的牆
      for (var k = 0; k < 3; k++) {
        if (dx) L.set(cx * P + (dx > 0 ? P : 0), cy * P + 1 + k, 0);
        else L.set(cx * P + 1 + k, cy * P + (dy > 0 ? P : 0), 0);
      }
    }
    // 1. 深度優先挖出迷宮
    var vis = new Uint8Array(CW * CH), st = [[0, 0]], D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    var sc = [Math.floor(rnd() * 2) * (CW - 1), Math.floor(rnd() * 2) * (CH - 1)];
    st = [sc]; vis[sc[1] * CW + sc[0]] = 1; cell(sc[0], sc[1]);
    while (st.length) {
      var c = st[st.length - 1], nb = D4.filter(function (d) { var x = c[0] + d[0], y = c[1] + d[1]; return x >= 0 && y >= 0 && x < CW && y < CH && !vis[y * CW + x]; });
      if (!nb.length) { st.pop(); continue; }
      var d = nb[Math.floor(rnd() * nb.length)], nx = c[0] + d[0], ny = c[1] + d[1];
      knock(c[0], c[1], d[0], d[1]); cell(nx, ny); vis[ny * CW + nx] = 1; st.push([nx, ny]);
    }
    // 2. 打通一些牆 (有環路才不會一直走死路)
    for (var cy = 0; cy < CH; cy++) for (var cx = 0; cx < CW; cx++) {
      if (cx < CW - 1 && rnd() < 0.09) knock(cx, cy, 1, 0);
      if (cy < CH - 1 && rnd() < 0.09) knock(cx, cy, 0, 1);
    }
    // 3. 墓室：幾塊打通成大房間
    var rooms = [], nr = boss ? 3 : 5 + Math.floor(rnd() * 3);
    function room(rx, ry, rw, rh) {
      for (var y = ry * P + 1; y < (ry + rh) * P; y++) for (var x = rx * P + 1; x < (rx + rw) * P; x++) L.set(x, y, 0);
      rooms.push({ x: rx * P + 1, y: ry * P + 1, w: rw * P - 1, h: rh * P - 1 });
    }
    for (var t = 0; t < nr; t++) { var rw = 2 + Math.floor(rnd() * 2), rh = 2; room(Math.floor(rnd() * (CW - rw)), Math.floor(rnd() * (CH - rh)), rw, rh); }
    L.hgt = new Uint8Array(W * H); L.props = [];
    var sx = sc[0] * P + 2, sy = sc[1] * P + 2;
    var dm = L.dist(sx, sy), far = 0, fi = 0;
    for (var i = 0; i < W * H; i++) if (dm[i] > far && open3(L, i % W, (i / W) | 0)) { far = dm[i]; fi = i; }
    var fx = fi % W, fy = (fi / W) | 0;
    if (boss) {                                   // 首領層：最遠處開一個大廳
      var bx = Math.max(1, Math.min(CW - 5, Math.floor(fx / P) - 2)), by = Math.max(1, Math.min(CH - 4, Math.floor(fy / P) - 1));
      room(bx, by, 5, 4);
      fx = bx * P + 10; fy = by * P + 8;
    }
    // 4. 墓室裡的柱子、骨堆 (只放在房間中間，不擋路)
    rooms.forEach(function (r, ri) {
      if (boss && ri === rooms.length - 1) return;
      [[0.3, 0.3], [0.7, 0.7], [0.3, 0.7], [0.7, 0.3]].forEach(function (q, qi) {
        if (rnd() < 0.45) return;
        var x = Math.floor(r.x + r.w * q[0]), y = Math.floor(r.y + r.h * q[1]);
        if (!open3(L, x, y) || Math.abs(x - sx) + Math.abs(y - sy) < 5) return;
        L.set(x, y, 3); L.props.push({ x: x, y: y, kind: ['pillar', 'tomb', 'bonepile', 'statue'][(qi + ri) % 4], v: Math.floor(rnd() * 4) });
      });
    });
    L.maze = n; L.floor = M.BASE + n; L.diff = 2; L.mlvl = I.mlvl;
    L.theme = {}; for (var k in THEME) L.theme[k] = THEME[k];
    var pool = M.pool(n), pick = [];
    while (pick.length < Math.min(pool.length, 4 + Math.floor(rnd() * 3))) { var m = pool[Math.floor(rnd() * pool.length)]; if (pick.indexOf(m) < 0) pick.push(m); }
    L.theme.mobs = pick;
    if (boss) L.theme.boss = M.BOSSES[n / 10 - 1];
    L.themeIdx = 2; L.bossFloor = boss; L.areaName = '死亡迷宮 第 ' + n + ' 層'; L.bakeSeed = n * 31 + 7;
    L.curses = M.curses(n);
    L.start = { x: sx + 1, y: sy };
    L.objs.push({ kind: 'up', x: sx + 0.5, y: sy + 0.5, to: M.BASE, maze: 'out' });
    if (boss) L.bossAt = { x: fx, y: fy };
    else L.objs.push({ kind: 'exit', x: fx + 0.5, y: fy + 0.5, to: M.BASE + n + 1, maze: 'down' });
    L.dmap = L.dist(sx, sy);
    var cells = [];
    for (i = 0; i < W * H; i++) if (L.dmap[i] > 9 && open3(L, i % W, (i / W) | 0)) cells.push(i);
    function spot(minGap) {
      for (var t = 0; t < 200; t++) {
        var c = cells[Math.floor(rnd() * cells.length)], x = c % W, y = (c / W) | 0;
        if (L.objs.some(function (o) { return Math.abs(o.x - x) < minGap && Math.abs(o.y - y) < minGap; })) continue;
        if (boss && Math.abs(x - fx) < 9 && Math.abs(y - fy) < 7) continue;
        return { x: x, y: y };
      }
      return null;
    }
    var nChest = boss ? 2 : 3 + Math.floor(rnd() * 3), p;
    for (t = 0; t < nChest; t++) if ((p = spot(4))) L.objs.push({ kind: 'chest', x: p.x + 0.5, y: p.y + 0.5, rare: rnd() < 0.3 });
    var SH = Object.keys(S.SHRINES);
    for (t = 0; t < (boss ? 1 : 2); t++) if ((p = spot(4))) L.objs.push({ kind: 'shrine', shrine: SH[Math.floor(rnd() * SH.length)], x: p.x + 0.5, y: p.y + 0.5 });
    // 怪物：比一般地城密
    L.spawns = [];
    var horde = L.curses.indexOf('horde') >= 0, eliteC = L.curses.indexOf('elite') >= 0;
    var packs = boss ? 14 : 26 + Math.floor(rnd() * 6);
    for (t = 0; t < packs; t++) {
      if (!(p = spot(0))) continue;
      var r = rnd(), eu = 0.1 + n * 0.001 + (eliteC ? 0.12 : 0), ec = eu + 0.22 + (eliteC ? 0.2 : 0);
      var elite = r < eu ? 'unique' : r < ec ? 'champion' : null, nn = (elite === 'champion' ? 3 : 4) + Math.floor(rnd() * 3);
      if (horde) nn = Math.round(nn * 1.5);
      L.spawns.push({ x: p.x, y: p.y, type: pick[Math.floor(rnd() * pick.length)], n: nn, elite: elite });
    }
    if (boss) L.spawns.push({ x: fx, y: fy, boss: true, n: 1 });
    return L;
  };

  // ======================= 進出 =======================
  M.go = function (n, fresh) {
    var h = G.hero, m = M.of(h);
    n = Math.max(1, Math.min(M.FLOORS, n));
    var key = 'M:' + n;
    Object.keys(G.world).forEach(function (k) { if (k.indexOf('M:') !== 0) delete G.world[k]; else if (k !== key) delete G.world[k]; });
    if (fresh || !G.world[key]) G.world[key] = M.make(n);
    var L = G.world[key];
    G.dungeon = L; G.portal = null;
    G.enter(L, L.start.x, L.start.y);
    m.deep = Math.max(m.deep || 0, n);
    G.refresh();
    var I = M.info(n);
    G.msg('死亡迷宮 第 ' + n + ' 層（怪物等級 ' + I.mlvl + '，血量 ×' + I.hp.toFixed(1) + '、傷害 ×' + I.dmg.toFixed(1) + '）' + (I.boss ? '　首領：' + M.BOSSES[n / 10 - 1].name : ''), '#c8b0e8');
    G.msg('冥咒：' + L.curses.map(function (c) { return M.CURSES[c].name + '（' + M.CURSES[c].desc + '）'; }).join('、'), '#a890c8');
    G.save();
  };
  M.use = function (o) {
    if (o.maze === 'out') { G.enter(G.town, G.town.start.x, G.town.start.y); G.msg('離開死亡迷宮，回到營地', '#f0e0a0'); return; }
    if (o.maze === 'down') {
      var n = o.to - M.BASE, m = M.of(G.hero);
      m.best = Math.max(m.best, n - 1);
      if (n > M.FLOORS) return;
      M.go(n);
    }
  };
  M.onBoss = function (b) {
    var L = G.L, n = L.maze, h = G.hero, m = M.of(h);
    m.best = Math.max(m.best, n);
    G.msg('擊敗 ' + b.name + '！死亡迷宮第 ' + n + ' 層已征服', '#f8d040');
    S.sound('win');
    // 首領的額外獎勵：必掉傳奇 / 套裝，越深越多
    var k = 1 + Math.floor(n / 30), gl = S.dropItem;
    for (var i = 0; i < k; i++) if (gl) gl(L, b.x, b.y, S.makeItem(L.mlvl, Math.random() < 0.5 ? 'unique' : 'set', { cls: h.cls, src: b }));
    if (S.makeRune && gl) for (i = 0; i < 2; i++) gl(L, b.x, b.y, S.makeRune(S.rollRune(Math.min(99, b.lvl + 10))));
    L.objs.push({ kind: 'chest', x: Math.floor(b.x) + 1.5, y: Math.floor(b.y) + 0.5, rare: true, big: 1 });
    if (n >= M.FLOORS) {
      m.done = (m.done || 0) + 1;
      G.msg('你走出了死亡迷宮的最深處！冥王倒下，亡靈散去。', '#f8d040');
      L.objs.push({ kind: 'portal', x: b.x, y: b.y + 1, town: true });
    } else {
      L.objs.push({ kind: 'exit', x: Math.floor(b.x) + 0.5, y: Math.floor(b.y) + 0.5, to: M.BASE + n + 1, maze: 'down' });
      if (n % 10 === 0) G.msg('下次可以從死亡迷宮第 ' + (n + 1) + ' 層開始', '#c8b0e8');
    }
    G.save();
  };

  // ======================= 每一幀：套用難度與冥咒 =======================
  function has(L, c) { return L.curses && L.curses.indexOf(c) >= 0; }
  M.update = function (L, dt) {
    if (!L.maze) return;
    var I = M.info(L.maze), me = G.me;
    for (var i = 0; i < L.ents.length; i++) {
      var e = L.ents[i];
      if (e.kind !== 'mon') continue;
      if (!e._mz) {
        e._mz = 1;
        e.maxHp = e.hp = Math.round(e.maxHp * I.hp); e.dmg *= I.dmg * (has(L, 'berserk') ? 1.3 : 1); e.xp *= I.xp;
        if (has(L, 'swift')) { e.speed *= 1.25; e.atkRate /= 1.25; }
        if (has(L, 'bone')) e.def *= 2.5;
        if (has(L, 'frost') && !e.elem) { e.elem = 'cold'; e.res.cold = Math.max(e.res.cold, 50); }
        if (has(L, 'vamp')) e.vamp = 1;
        e.undead = 1;
      }
      if (e.dead && !e._dseen) {
        e._dseen = 1;
        if (has(L, 'revive') && !e.boss && !e.risen && Math.random() < 0.35) (L.rise = L.rise || []).push({ x: e.x, y: e.y, type: e.type, t: 4, name: e.name });
      }
    }
    if (L.rise) L.rise = L.rise.filter(function (r) {
      r.t -= dt;
      if (r.t > 0.8 && r.t - dt <= 0.8 && S.fx) S.fx({ kind: 'ring', x: r.x, y: r.y, r: 0.9, color: '#6a6078', dur: 0.8 });
      if (r.t > 0) return true;
      if (!S.MONSTERS[r.type] || L.solid(r.x, r.y)) return false;
      var e = S.spawnMonster(L, r.type, r.x, r.y, {});
      e.risen = 1; e.name = '復甦的 ' + S.MONSTERS[r.type].name; e.awake = true; e.sleep = false;
      e._mz = 0; e.xp *= 0.3;
      return false;
    });
    if (has(L, 'miasma') && me && !me.dead && me.hp > 1) me.hp = Math.max(1, me.hp - me.maxHp * 0.01 * dt);
  };
  // 英雄的抗性懲罰 (game.js heroStats 用)
  M.pen = function (L) { return M.info(L.maze).res - (has(L, 'hex') ? 25 : 0); };

  // ======================= 冥門面板 =======================
  M.panel = function (h) {
    var m = M.of(h), cps = M.checkpoints(h);
    var html = '<h2>死亡迷宮　<small>100 層・全部都是亡靈</small></h2>';
    html += '<p>每層是一座迷宮，找到往下的階梯；每 10 層有首領，打倒首領才能往下。越深的怪越強，每層還有 1~5 個冥咒。</p>';
    html += '<p>第 1 層就相當於煉獄難度，抗性 -80% 起跳，越深扣越多。死在裡面就回營地，要從檢查點重新走。</p>';
    html += '<p>最深到過：第 ' + (m.deep || 0) + ' 層　征服到：第 ' + (m.best || 0) + ' 層' + (m.done ? '　通關 ' + m.done + ' 次' : '') + '</p>';
    html += '<div class="wps"><b class="act">從哪一層開始</b>';
    cps.forEach(function (f) {
      var I = M.info(f);
      html += '<button data-maze="' + f + '">第 ' + f + ' 層<small>怪物 ' + I.mlvl + ' 級・血 ×' + I.hp.toFixed(1) + '</small></button>';
    });
    html += '</div>';
    var nx = cps[cps.length - 1], cs = M.curses(nx);
    html += '<p style="color:#a890c8">第 ' + nx + ' 層的冥咒：' + cs.map(function (c) { return M.CURSES[c].name + '（' + M.CURSES[c].desc + '）'; }).join('、') + '</p>';
    html += '<p style="color:#9a92a8">首領：' + M.BOSSES.map(function (B, i) { return (i + 1) * 10 + ' 層 ' + B.name; }).join('、') + '</p>';
    return html;
  };
  M.click = function (d) { if (d.maze) { M.go(+d.maze); return true; } };
  M.wpHtml = function (h) {
    var m = M.of(h);
    return '<h3>死亡迷宮</h3><div class="wps"><button data-mazeopen="1">冥門<small>' + (m.deep ? '最深 ' + m.deep + ' 層' : '100 層亡靈') + '</small></button></div>';
  };

  // 地區名稱：迷宮的層數
  var areaName0 = S.areaName;
  S.areaName = function (f) { if (f >= M.BASE) return f === M.BASE ? '營地' : '死亡迷宮 第 ' + (f - M.BASE) + ' 層'; return areaName0(f); };
})(window.Sango);

// 天下爭霸：每個職業 = 一個陣營的名將，從自己的城池出發，只能攻打相鄰的城，統一天下。
// 每座城是一張天下行式的立體地圖，城門通往相鄰的城；城中心有城牆與太守（守將），打倒就攻下。
(function (S) {
  var G = S.G, R = S.Relief, M = R.M;
  var C = S.Conq = {};

  // ---- 陣營：職業 → 名將、君主、起始城 ----
  C.FACTIONS = {
    berserker:    { lord: '董卓', hero: '呂布', cap: 'changan', color: '#a04a3a', gens: ['華雄', '李傕', '郭汜', '徐榮', '張濟', '牛輔'] },
    guardian:     { lord: '曹操', hero: '許褚', cap: 'xuchang', color: '#4a5a8a', gens: ['夏侯惇', '夏侯淵', '曹仁', '典韋', '于禁', '樂進', '李典'] },
    ranger:       { lord: '劉表', hero: '黃忠', cap: 'xiangyang', color: '#6a7a4a', gens: ['文聘', '蔡瑁', '黃祖', '劉磐', '張允', '王威'] },
    elementalist: { lord: '張角', hero: '張寶', cap: 'linzi', color: '#a8903c', gens: ['張梁', '管亥', '裴元紹', '周倉', '廖化', '程遠志'] },
    necro:        { lord: '張魯', hero: '張魯', cap: 'hanzhong', color: '#5a4a6a', gens: ['楊昂', '楊任', '楊松', '閻圃', '張衛'] },
    assassin:     { lord: '劉璋', hero: '張任', cap: 'chengdu', color: '#3a6a6a', gens: ['嚴顏', '冷苞', '鄧賢', '吳懿', '劉璝', '雷銅'] },
    beastmaster:  { lord: '孟獲', hero: '孟獲', cap: 'jianning', color: '#8a5a2a', gens: ['祝融', '孟優', '兀突骨', '帶來', '木鹿', '朵思'] },
    monk:         { lord: '公孫瓚', hero: '趙雲', cap: 'beiping', color: '#8a8a7a', gens: ['嚴綱', '田楷', '單經', '公孫越', '公孫範'] },
    lancer:       { lord: '馬騰', hero: '馬超', cap: 'wuwei', color: '#7a6a5a', gens: ['龐德', '馬岱', '韓遂', '馬休', '閻行', '成宜'] },
    engineer:     { lord: '袁紹', hero: '麴義', cap: 'ye', color: '#9a7a3a', gens: ['顏良', '文醜', '張郃', '高覽', '淳于瓊', '審配'] },
    qinshi:       { lord: '孫策', hero: '周瑜', cap: 'wu', color: '#8a3a3a', gens: ['程普', '黃蓋', '韓當', '太史慈', '蔣欽', '周泰'] },
    jianxian:     { lord: '劉備', hero: '劉備', cap: 'xiaopei', color: '#4a7a4a', gens: ['關羽', '張飛', '簡雍', '孫乾', '陳到', '糜芳'] },
  };
  C.NEUTRAL = { lord: '群雄', color: '#6a6458', gens: ['張繡', '紀靈', '陶謙', '劉繇', '張燕', '嚴白虎', '士燮', '韓玄'] };

  // ---- 城池：x 往東、y 往南（0–100），tpl = 天下行地形範本 ----
  // 範本：0 長城古道、4 天柱雪峰、5 焚天火山、6 大峽谷、9 圓明園、10 張家界、11 桂林山水
  C.CITIES = {
    beiping:  { name: '北平', x: 80, y: 8,  tpl: 0 },  jinyang:  { name: '晉陽', x: 58, y: 20, tpl: 0 },
    ye:       { name: '鄴',   x: 70, y: 24, tpl: 9 },  pingyuan: { name: '平原', x: 81, y: 24, tpl: 0 },
    linzi:    { name: '臨淄', x: 92, y: 27, tpl: 9 },  puyang:   { name: '濮陽', x: 74, y: 33, tpl: 9 },
    luoyang:  { name: '洛陽', x: 58, y: 35, tpl: 9 },  changan:  { name: '長安', x: 42, y: 35, tpl: 9 },
    tianshui: { name: '天水', x: 28, y: 33, tpl: 6 },  wuwei:    { name: '武威', x: 14, y: 20, tpl: 6 },
    xuchang:  { name: '許昌', x: 68, y: 42, tpl: 9 },  xiaopei:  { name: '小沛', x: 83, y: 37, tpl: 0 },
    xiapi:    { name: '下邳', x: 91, y: 42, tpl: 0 },  runan:    { name: '汝南', x: 72, y: 50, tpl: 10 },
    shouchun: { name: '壽春', x: 82, y: 51, tpl: 11 }, jianye:   { name: '建業', x: 90, y: 56, tpl: 11 },
    wu:       { name: '吳',   x: 94, y: 64, tpl: 11 }, kuaiji:   { name: '會稽', x: 96, y: 74, tpl: 10 },
    wan:      { name: '宛',   x: 58, y: 45, tpl: 0 },  xinye:    { name: '新野', x: 58, y: 52, tpl: 0 },
    xiangyang:{ name: '襄陽', x: 56, y: 58, tpl: 11 }, jiangling:{ name: '江陵', x: 52, y: 66, tpl: 11 },
    jiangxia: { name: '江夏', x: 67, y: 62, tpl: 11 }, chaisang: { name: '柴桑', x: 78, y: 67, tpl: 11 },
    changsha: { name: '長沙', x: 62, y: 76, tpl: 10 }, hanzhong: { name: '漢中', x: 38, y: 46, tpl: 10 },
    zitong:   { name: '梓潼', x: 30, y: 54, tpl: 4 },  chengdu:  { name: '成都', x: 25, y: 63, tpl: 10 },
    jiangzhou:{ name: '江州', x: 38, y: 66, tpl: 10 }, jianning: { name: '建寧', x: 28, y: 84, tpl: 5 },
  };
  C.ROADS = [
    ['beiping', 'pingyuan'], ['beiping', 'jinyang'], ['beiping', 'ye'], ['jinyang', 'ye'], ['jinyang', 'luoyang'], ['jinyang', 'changan'],
    ['ye', 'pingyuan'], ['ye', 'puyang'], ['pingyuan', 'linzi'], ['pingyuan', 'puyang'], ['linzi', 'xiapi'], ['linzi', 'xiaopei'],
    ['puyang', 'xiaopei'], ['puyang', 'xuchang'], ['puyang', 'luoyang'], ['luoyang', 'changan'], ['luoyang', 'xuchang'], ['luoyang', 'wan'],
    ['changan', 'tianshui'], ['changan', 'hanzhong'], ['changan', 'wan'], ['tianshui', 'wuwei'], ['tianshui', 'hanzhong'],
    ['xuchang', 'xiaopei'], ['xuchang', 'runan'], ['xuchang', 'wan'], ['xiaopei', 'xiapi'], ['xiapi', 'shouchun'], ['xiapi', 'jianye'],
    ['runan', 'shouchun'], ['runan', 'xinye'], ['runan', 'jiangxia'], ['shouchun', 'jianye'], ['shouchun', 'chaisang'], ['jianye', 'wu'],
    ['wu', 'kuaiji'], ['wu', 'chaisang'], ['kuaiji', 'chaisang'], ['wan', 'xinye'], ['xinye', 'xiangyang'], ['xiangyang', 'jiangling'],
    ['xiangyang', 'jiangxia'], ['xiangyang', 'hanzhong'], ['jiangling', 'jiangxia'], ['jiangling', 'changsha'], ['jiangling', 'jiangzhou'],
    ['jiangxia', 'chaisang'], ['chaisang', 'changsha'], ['hanzhong', 'zitong'], ['zitong', 'chengdu'], ['chengdu', 'jiangzhou'],
    ['jiangzhou', 'jianning'], ['chengdu', 'jianning'], ['changsha', 'jianning'],
  ];
  C.ADJ = {};
  Object.keys(C.CITIES).forEach(function (k) { C.ADJ[k] = []; });
  C.ROADS.forEach(function (r) { C.ADJ[r[0]].push(r[1]); C.ADJ[r[1]].push(r[0]); });
  // 開局領地（大致照公元 194 年前後）
  var START = {
    changan: 'berserker', luoyang: 'berserker', xuchang: 'guardian', puyang: 'guardian', xiangyang: 'ranger', jiangling: 'ranger', jiangxia: 'ranger', changsha: 'ranger',
    linzi: 'elementalist', hanzhong: 'necro', chengdu: 'assassin', zitong: 'assassin', jiangzhou: 'assassin', jianning: 'beastmaster', beiping: 'monk',
    wuwei: 'lancer', tianshui: 'lancer', ye: 'engineer', jinyang: 'engineer', pingyuan: 'engineer', wu: 'qinshi', kuaiji: 'qinshi', xiaopei: 'jianxian',
  };

  C.cityName = function (id) { return (C.CITIES[id] || {}).name || id; };
  C.facOf = function (k) { return k === 'neutral' || !C.FACTIONS[k] ? C.NEUTRAL : C.FACTIONS[k]; };
  C.facName = function (k) { return C.facOf(k).lord + (k === 'neutral' ? '' : '軍'); };

  C.ensure = function (h) {
    if (!h) return null;
    if (!h.conq || !h.conq.own) {
      var own = {};
      Object.keys(C.CITIES).forEach(function (k) { own[k] = START[k] || 'neutral'; });
      h.conq = { fac: h.cls, own: own, month: 1, unified: 0, last: null };
    }
    var cap = C.FACTIONS[h.conq.fac].cap, q0 = h.conq;
    if (!Object.keys(q0.own).some(function (k) { return q0.own[k] === q0.fac; })) q0.own[cap] = q0.fac;
    return h.conq;
  };
  C.mine = function (h) { var q = h.conq || C.ensure(h); return Object.keys(q.own).filter(function (k) { return q.own[k] === q.fac; }); };
  C.canEnter = function (h, id) {
    var q = C.ensure(h); if (q.own[id] === q.fac) return true;
    return C.ADJ[id].some(function (n) { return q.own[n] === q.fac; });
  };
  // 距離自己起始城幾步 → 怪物等級
  C.hops = function (h, id) {
    var cap = C.FACTIONS[h.conq.fac].cap, d = {}, qq = [cap]; d[cap] = 0;
    while (qq.length) { var c = qq.shift(); C.ADJ[c].forEach(function (n) { if (d[n] == null) { d[n] = d[c] + 1; qq.push(n); } }); }
    return d[id] || 0;
  };
  C.lvl = function (h, id) { return Math.min(95, 2 + C.hops(h, id) * 7) + S.DIFFS[h.diff || 0].mlvl; };
  // 守將名字：每座城固定
  C.general = function (owner, id) {
    var f = C.facOf(owner), n = 0; for (var i = 0; i < id.length; i++) n = (n * 31 + id.charCodeAt(i)) >>> 0;
    return id === (C.FACTIONS[owner] || {}).cap ? f.lord : f.gens[n % f.gens.length];
  };

  // ---- 生成城池地圖：天下行地形 + 相鄰城的城門 + 中央城牆 ----
  var dirTo = function (a, b) { var A = C.CITIES[a], B = C.CITIES[b]; return Math.atan2(B.y - A.y, B.x - A.x); };
  C.make = function (id, diff) {
    var h = G.hero, q = C.ensure(h), city = C.CITIES[id];
    var L = R.make(city.tpl, diff, (id.length * 7919 + id.charCodeAt(0) * 104729 + diff * 31 + (Date.now() & 0xfff)) >>> 0);
    var W = L.w, H = L.h, Z = L.z, MT = L.mat;
    var I = function (x, y) { return y * W + x; }, inb = function (x, y) { return x > 0 && y > 0 && x < W - 1 && y < H - 1; };
    L.objs = L.objs.filter(function (o) { return o.kind !== 'road' && o.kind !== 'waypoint'; });
    var cx = Math.floor(W / 2), cy = Math.floor(H / 2), HW = 8;
    // 中央壓平
    var cz = Math.max(1, Math.min(6, Z[I(cx, cy)]));
    var clearAt = function (x, y) { var i = I(x, y); if (L.tiles[i] === 3) L.props = L.props.filter(function (p) { return p.lm || p.y * W + p.x !== i; }); L.tiles[i] = 0; };
    for (var y = cy - HW - 4; y <= cy + HW + 4; y++) for (var x = cx - HW - 4; x <= cx + HW + 4; x++) {
      if (!inb(x, y)) continue; var i = I(x, y), dd = Math.max(Math.abs(x - cx), Math.abs(y - cy));
      if (dd <= HW + 1) { Z[i] = cz; MT[i] = M.slab; clearAt(x, y); }
      else { var t = (dd - HW - 1) / 3; Z[i] = Math.round(cz + (Z[i] - cz) * t); if (MT[i] === M.water || MT[i] === M.lava) MT[i] = M.dirt; clearAt(x, y); }
    }
    // 帶狀小路
    var carve = function (ax, ay, bx, by) {
      var n = Math.ceil(Math.hypot(bx - ax, by - ay) * 2), prev = null, last = null;
      for (var j = 0; j <= n; j++) {
        var rx = Math.round(ax + (bx - ax) * j / n), ry = Math.round(ay + (by - ay) * j / n);
        if (last && last[0] === rx && last[1] === ry) continue; last = [rx, ry];
        var zz = Z[I(Math.max(0, Math.min(W - 1, rx)), Math.max(0, Math.min(H - 1, ry)))];
        if (prev != null) zz = Math.max(prev - 1, Math.min(prev + 1, zz)); prev = zz;
        for (var oy = -1; oy <= 1; oy++) for (var ox = -1; ox <= 1; ox++) {
          var qx = rx + ox, qy = ry + oy; if (qx < 0 || qy < 0 || qx >= W || qy >= H) continue;
          var qi = I(qx, qy); Z[qi] = zz; clearAt(qx, qy);
          if (MT[qi] !== M.slab) MT[qi] = MT[qi] === M.water || MT[qi] === M.lava || MT[qi] === M.rock ? M.dirt : (MT[qi] === M.snow ? M.snow : M.dirt);
        }
      }
    };
    // 每個相鄰城一座城門：放在邊緣，方向跟地圖上一致
    L.gates = {};
    var used = [];
    C.ADJ[id].forEach(function (nb) {
      var a = dirTo(id, nb), dx = Math.cos(a), dy = Math.sin(a);
      var s = Math.min((W / 2 - 3) / Math.max(.001, Math.abs(dx)), (H / 2 - 3) / Math.max(.001, Math.abs(dy)));
      var gx = Math.round(cx + dx * s), gy = Math.round(cy + dy * s);
      gx = Math.max(2, Math.min(W - 3, gx)); gy = Math.max(2, Math.min(H - 3, gy));
      while (used.some(function (u) { return Math.hypot(u[0] - gx, u[1] - gy) < 10; })) { if (Math.abs(dx) > Math.abs(dy)) gy = Math.max(3, Math.min(H - 4, gy + 10)); else gx = Math.max(3, Math.min(W - 4, gx + 10)); }
      used.push([gx, gy]);
      // 從城門 → 城牆開口外 → 城中心
      var side = Math.abs(gx - cx) / (W / 2) > Math.abs(gy - cy) / (H / 2) ? (gx > cx ? 'e' : 'w') : (gy > cy ? 's' : 'n');
      var ox = side === 'e' ? cx + HW + 4 : side === 'w' ? cx - HW - 4 : cx, oy = side === 's' ? cy + HW + 4 : side === 'n' ? cy - HW - 4 : cy;
      carve(gx, gy, ox, oy); carve(ox, oy, cx, cy);
      var inx = gx + Math.sign(cx - gx) * 3 * (Math.abs(gx - cx) > 10 ? 1 : 0), iny = gy + Math.sign(cy - gy) * 3 * (Math.abs(gy - cy) > 10 ? 1 : 0);
      L.gates[nb] = { x: inx, y: iny };
      L.objs.push({ kind: 'road', x: gx + 0.5, y: gy + 0.5, to: nb, city: 1, side: id });
    });
    // 城牆：四面各留一個三格寬的城門口
    var wallZ = cz + 6;
    for (y = cy - HW; y <= cy + HW; y++) for (x = cx - HW; x <= cx + HW; x++) {
      var edge = Math.abs(x - cx) === HW || Math.abs(y - cy) === HW; if (!edge) continue;
      if (Math.abs(x - cx) <= 1 || Math.abs(y - cy) <= 1) continue;
      var wi = I(x, y); Z[wi] = wallZ; MT[wi] = M.brick; L.tiles[wi] = 2;
    }
    // 太守府
    L.props = L.props.filter(function (p) { return Math.abs(p.x - cx) > 3 || Math.abs(p.y - (cy - 3)) > 3; });
    var PD = R.LM && R.LM.pagoda;
    if (PD) {
      L.props.push({ kind: 'pagoda', lm: 1, x: cx, y: cy - 4, w: PD.w, ih: PD.ih, v: 0 });
      for (var fy = 0; fy < PD.foot; fy++) for (var fx = 0; fx < Math.max(1, Math.round(PD.w) - (PD.w > 2 ? 1 : 0)); fx++) { var tx = Math.round(cx + 0.5 - PD.w / 2) + fx, ty = cy - 4 - fy; L.tiles[I(tx, ty)] = 3; }
    }
    L.objs.push({ kind: 'mark', name: city.name + '城', x: cx + 0.5, y: cy - 6.5 });
    // 可走範圍重算，封住走不到的格子
    var d = L.dist(cx, cy + 2);
    for (var k = 0; k < W * H; k++) if (L.tiles[k] === 0 && d[k] < 0) L.tiles[k] = 2;
    L.reach = d;
    // 怪物等級、城中守軍、太守
    var lv = C.lvl(h, id), owner = q.own[id], mineCity = owner === q.fac;
    L.mlvl = lv;
    L.spawns.forEach(function (s) { s.mlvl = lv; if (s.sideBoss) { s.sideBoss = 0; s.elite = 'champion'; } });
    L.lordAt = null;
    if (!mineCity) {
      var SOL = ['brigand', 'xbowman', 'ironRider', 'desertRaider'];
      for (var g = 0; g < 6; g++) {
        var px = cx + [-5, 5, -5, 5, 0, 0][g], py = cy + [-5, -5, 5, 5, 5, -5][g] * .8 | 0;
        L.spawns.push({ x: px, y: py, type: SOL[g % 4], n: 4, elite: g < 2 ? 'champion' : null, mlvl: lv });
      }
      L.spawns.push({ x: cx, y: cy - 1, type: 'ironRider', n: 5, elite: 'unique', sideBoss: 1, cityBoss: 1, mlvl: lv, gname: C.general(owner, id) });
      L.sideBossAt = { x: cx, y: cy - 1 };
    }
    L.city = id; L.region = null;
    L.areaName = city.name + '（' + (mineCity ? '我軍' : C.facName(owner)) + '）';
    L.center = { x: cx, y: cy + 2 };
    L.westIn = L.wpAt = L.start = L.center;
    return L;
  };

  // ---- 進城 ----
  C.go = function (id, from, fresh) {
    var h = G.hero, q = C.ensure(h), diff = h.diff || 0;
    var key = diff + ':C:' + id;
    Object.keys(G.world).forEach(function (k) { var p = k.split(':'); if (p[1] === 'C' && k !== key) delete G.world[k]; if (p[1] === 'W') delete G.world[k]; });
    if (fresh || !G.world[key]) G.world[key] = C.make(id, diff);
    var L = G.world[key];
    G.dungeon = L; G.portal = null;
    var p = from && L.gates[from] ? L.gates[from] : L.center;
    G.enter(L, p.x, p.y);
    G.roadArm = false;
    q.last = id;
    G.refresh();
    var owner = q.own[id];
    G.msg('進入 ' + L.areaName + '　怪物等級 ' + L.mlvl + (owner !== q.fac ? '　守將：' + C.general(owner, id) : ''), '#f0e0a0');
    C.hud();
    G.save();
  };

  // 攻下城池
  C.capture = function (id) {
    var h = G.hero, q = C.ensure(h), prev = q.own[id];
    if (prev === q.fac) return;
    q.own[id] = q.fac;
    G.msg('★ 攻下了 ' + C.cityName(id) + '！（原屬 ' + C.facName(prev) + '）', '#ffd070');
    S.sound && S.sound('levelup', G.me);
    if (G.L && G.L.city === id) G.L.areaName = C.cityName(id) + '（我軍）';
    var gold = 200 + C.lvl(h, id) * 40; h.gold += gold; G.msg('獲得軍資 ' + gold + ' 金', '#e0c060');
    if (prev !== 'neutral' && !Object.keys(q.own).some(function (k) { return q.own[k] === prev; })) G.msg(C.facName(prev) + ' 滅亡了！', '#ff9060');
    C.aiTurn(h);
    C.checkWin(h);
    C.hud(); G.save();
  };

  // 其他陣營互相攻伐（每攻下一城，或每六分鐘一次）
  C.aiTurn = function (h) {
    var q = h.conq; q.month++;
    var facs = Object.keys(C.FACTIONS).filter(function (f) { return f !== q.fac && Object.keys(q.own).some(function (k) { return q.own[k] === f; }); });
    var size = function (f) { return Object.keys(q.own).filter(function (k) { return q.own[k] === f; }).length; };
    facs.forEach(function (f) {
      if (Math.random() > 0.55) return;
      var front = [];
      Object.keys(q.own).forEach(function (k) { if (q.own[k] === f) C.ADJ[k].forEach(function (n) { if (q.own[n] !== f) front.push(n); }); });
      if (!front.length) return;
      var tgt = front[Math.floor(Math.random() * front.length)], def = q.own[tgt];
      if (def === q.fac) {                                    // 打我軍：主城與玩家所在的城不會丟
        if (tgt === C.FACTIONS[q.fac].cap || (G.L && G.L.city === tgt) || Math.random() > 0.22) { G.msg(C.facName(f) + ' 進攻 ' + C.cityName(tgt) + '，被我軍擊退', '#a0c8a0'); return; }
      }
      var p = def === 'neutral' ? 0.55 : 0.4 + 0.06 * (size(f) - size(def));
      if (Math.random() < Math.max(0.15, Math.min(0.8, p))) {
        q.own[tgt] = f;
        G.msg(C.facName(f) + ' 攻下了 ' + C.cityName(tgt) + (def === q.fac ? '（我軍失守！）' : ''), def === q.fac ? '#ff7060' : '#c0b090');
        if (def !== 'neutral' && def !== q.fac && !size(def)) G.msg(C.facName(def) + ' 滅亡了', '#c09070');
      }
    });
  };
  C.checkWin = function (h) {
    var q = h.conq;
    if (C.mine(h).length < Object.keys(C.CITIES).length) return;
    q.unified++;
    G.msg('★★★ ' + C.facName(q.fac) + ' 統一天下！ ★★★', '#ffe080');
    setTimeout(function () {
      if (confirm(C.FACTIONS[q.fac].hero + ' 統一了天下！\n要重新開始爭霸嗎？（各陣營回到開局，你的角色與裝備保留）')) { delete h.conq; C.ensure(h); C.go(C.FACTIONS[h.cls].cap); }
    }, 1500);
  };

  // ---- HUD 小字與天下地圖 ----
  C.hud = function () {
    var h = G.hero; if (!h || !h.conq) return;
    var el = document.getElementById('conqhud');
    if (!el) { el = document.createElement('div'); el.id = 'conqhud'; el.title = '按 G 開啟天下地圖'; el.addEventListener('click', function () { C.toggleMap(); }); document.body.appendChild(el); }
    el.textContent = C.facName(h.conq.fac) + '　' + C.mine(h).length + '/' + Object.keys(C.CITIES).length + ' 城　（G 天下地圖）';
  };
  C.mapHtml = function () {
    var h = G.hero, q = C.ensure(h), svg = '<svg viewBox="-4 -4 108 96" class="conqsvg">';
    C.ROADS.forEach(function (r) { var a = C.CITIES[r[0]], b = C.CITIES[r[1]]; svg += '<line x1="' + a.x + '" y1="' + a.y + '" x2="' + b.x + '" y2="' + b.y + '"/>'; });
    Object.keys(C.CITIES).forEach(function (k) {
      var c = C.CITIES[k], o = q.own[k], f = C.facOf(o), mine = o === q.fac, can = C.canEnter(h, k), here = G.L && G.L.city === k;
      svg += '<g class="city' + (mine ? ' mine' : '') + (can ? ' can' : '') + '" data-city="' + k + '"><circle cx="' + c.x + '" cy="' + c.y + '" r="' + (mine ? 2.6 : 2.2) + '" fill="' + f.color + '"' + (here ? ' stroke="#ffe080" stroke-width="0.9"' : '') + '/>' +
        '<text x="' + c.x + '" y="' + (c.y - 3.2) + '">' + c.name + '</text><title>' + c.name + '：' + C.facName(o) + (o !== q.fac ? '・守將 ' + C.general(o, k) : '') + '・等級 ' + C.lvl(h, k) + '</title></g>';
    });
    svg += '</svg>';
    var facs = Object.keys(C.FACTIONS).concat(['neutral']).map(function (f) {
      var n = Object.keys(q.own).filter(function (k) { return q.own[k] === f; }).length; if (!n) return '';
      return '<span class="cf' + (f === q.fac ? ' me' : '') + '"><i style="background:' + C.facOf(f).color + '"></i>' + C.facName(f) + ' ' + n + '</span>';
    }).join('');
    return '<div class="conqbox"><h3>天下爭霸・第 ' + q.month + ' 月<button class="x" data-cx="1">✕</button></h3>' + svg +
      '<div class="cfacs">' + facs + '</div><p class="hint">點我軍的城（亮框）可以直接前往；相鄰的敵城要從我軍城池的城門走過去攻打。打倒城中的守將就能攻下。' + (G.L && !G.L.town ? '' : '') + '</p></div>';
  };
  C.toggleMap = function (force) {
    var el = document.getElementById('conqmap');
    if (el && !force) { el.remove(); return; }
    if (el) el.remove();
    el = document.createElement('div'); el.id = 'conqmap'; el.innerHTML = C.mapHtml(); document.body.appendChild(el);
    el.addEventListener('click', function (ev) {
      if (ev.target.closest('[data-cx]')) { el.remove(); return; }
      var g = ev.target.closest('[data-city]'); if (!g) return;
      var id = g.dataset.city, q = G.hero.conq;
      if (q.own[id] !== q.fac) { G.msg(C.cityName(id) + ' 不是我軍的城池：要從相鄰的我軍城門攻過去', '#e0a080'); return; }
      el.remove(); C.go(id);
    });
  };
  window.addEventListener('keydown', function (ev) {
    if (!G.hero || /^(INPUT|TEXTAREA|SELECT)$/.test(ev.target.tagName)) return;
    var gm = document.getElementById('game'); if (gm && gm.hidden) return;
    if (ev.key === 'g' || ev.key === 'G') C.toggleMap();
    else if (ev.key === 'Escape') { var el = document.getElementById('conqmap'); if (el) el.remove(); }
  });

  // ---- 掛到遊戲流程 ----
  var travel0 = R.travel;
  R.travel = function (o) {
    var h = G.hero;
    if (o.conq || o.town) { C.ensure(h); var t = h.conq.last && h.conq.own[h.conq.last] === h.conq.fac ? h.conq.last : C.FACTIONS[h.conq.fac].cap; if (h.conq.own[t] !== h.conq.fac) t = C.mine(h)[0]; return C.go(t); }
    if (o.city) {
      var q = C.ensure(h), cur = G.L && G.L.city;
      if (cur && q.own[cur] !== q.fac && q.own[o.to] !== q.fac) { G.msg('先攻下 ' + C.cityName(cur) + '，才能繼續往 ' + C.cityName(o.to) + ' 進軍', '#e0a080'); G.roadArm = false; return; }
      return C.go(o.to, cur);
    }
    return travel0(o);
  };
  // 營地東門改通往自己的城池
  var enter0 = G.enter;
  G.enter = function (L, x, y) {
    if (L && L.town && L.objs) L.objs.forEach(function (o) { if (o.kind === 'road' && o.town) { o.conq = 1; o.to = 'conq'; } });
    var r = enter0.apply(this, arguments);
    if (G.hero) { C.ensure(G.hero); C.hud(); }
    return r;
  };
  var upd0 = G.update;
  var aiT = 0;
  G.update = function (dt) {
    upd0(dt);
    var L = G.L; if (!L || !G.hero) return;
    if (!G.hero.conq) { C.ensure(G.hero); C.hud(); }
    if (L.city) {
      L.ents.forEach(function (e) {
        if (e.sideBoss && !e.cityNamed && !e.dead) {
          e.cityNamed = 1; e.cityBoss = 1;
          e.name = C.facName(G.hero.conq.own[L.city]) + '・' + C.general(G.hero.conq.own[L.city], L.city);
        }
      });
      aiT += dt;
      if (aiT > 360) { aiT = 0; C.aiTurn(G.hero); C.hud(); }
    }
  };
  var side0 = G.onSideClear;
  G.onSideClear = function (L) {
    if (L && L.city) { C.capture(L.city); return; }
    if (side0) side0(L);
  };

  // 職業選單顯示陣營與名將
  Object.keys(C.FACTIONS).forEach(function (k) {
    var c = S.CLASSES[k], f = C.FACTIONS[k]; if (!c) return;
    c.general = f.hero; c.faction = f.lord;
    c.desc = '【' + f.lord + '軍・' + f.hero + '】從' + C.cityName(f.cap) + '出發。' + c.desc;
  });
})(window.Sango);

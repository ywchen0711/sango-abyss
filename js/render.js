/*
 * 繪圖：地圖格子、物件、地上的物品、單位 (沿用霸王之路2 的 16×16 點陣圖)、投射物、特效、小地圖
 */
(function (S) {
  'use strict';
  var G = S.G;
  var Rd = S.Render = { zoom: 3, labels: [] };
  var cache = {};

  // 依點陣圖 + 調色盤產生 (並快取) 圖片；flip 左右翻轉；tint 受擊時的顏色
  function spriteImg(sprite, pal, frame, flip, tint) {
    var key = sprite + '|' + JSON.stringify(pal || {}) + '|' + frame + '|' + (flip ? 1 : 0) + '|' + (tint || '');
    if (cache[key]) return cache[key];
    var data = S.SPRITE_DATA[sprite] || S.SPRITE_DATA.spear;
    var rows = data[Math.min(frame, data.length - 1)];
    var base = S.ANIMAL_PALETTES[sprite]
      ? S.mergePal(S.ANIMAL_PALETTES[sprite], pal || {})
      : S.mergePal(S.SPRITE_COMMON, S.SIDE_PALETTES[1], sprite === 'general' ? { h: '#a07040', H: '#603010' } : {}, pal || {});
    var c = S.paintSprite(rows, base, tint || null);
    if (flip) {
      var f = document.createElement('canvas'); f.width = c.width; f.height = c.height;
      var g = f.getContext('2d'); g.translate(c.width, 0); g.scale(-1, 1); g.drawImage(c, 0, 0);
      c = f;
    }
    // 找出最下面一列有顏色的像素，讓腳踩在影子上
    var d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, foot = c.height;
    outer: for (var yy = c.height - 1; yy >= 0; yy--) for (var xx = 0; xx < c.width; xx++) if (d[(yy * c.width + xx) * 4 + 3] > 0) { foot = yy + 1; break outer; }
    c.foot = foot / c.height;
    return (cache[key] = c);
  }
  S.spriteImg = spriteImg;
  function dollFlip(c, flip) {
    if (!flip) return c;
    if (c.flipped) return c.flipped;
    var f = document.createElement('canvas'); f.width = c.width; f.height = c.height;
    var g = f.getContext('2d'); g.translate(c.width, 0); g.scale(-1, 1); g.drawImage(c, 0, 0);
    f.foot = c.foot; f.hasWeapon = c.hasWeapon;
    return (c.flipped = f);
  }
  S.dollFlip = dollFlip;

  function hash(x, y) { var h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }

  Rd.resize = function (canvas) {
    var r = canvas.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);
    Rd.dpr = dpr;
  };

  Rd.toWorld = function (sx, sy) {
    var L = G.L, T = 16 * Rd.zoom * (L && L.relief ? 0.8 : 1) * Rd.dpr;
    var w = { x: (sx * Rd.dpr - Rd.cw / 2) / T + Rd.camX, y: (sy * Rd.dpr - Rd.ch / 2) / T + Rd.camY };
    return L && L.relief && S.Relief ? S.Relief.pick(L, w.x, w.y) : w;
  };

  // 畫一個地圖物件 (傳送點、出口、寶箱、神殿、NPC…)；lab 為 null 時不畫名稱
  function drawObj(g, o, X, Y, T, px, lab) {
    var label = lab || function () {};
    function icon(key, pal, w, h, dy) { g.drawImage(S.objIcon(key, pal), X - T * w / 2, Y - T * h * (dy || 0.6), T * w, T * h); }
    if (o.kind === 'waypoint') {
      icon('waypoint', { m: '#6a6a74', M: '#9a9aa4', d: '#404048', g: '#3a70d0', G: '#90c0ff' }, 1.6, 1.6, 0.55);
      label(g, '傳送點', X, Y - T * 0.6, '#a0c8ff');
    } else if ((o.kind === 'exit' && o.cave) || o.kind === 'sidedoor') {         // 洞穴入口：岩石拱門
      g.fillStyle = '#2a2420'; g.beginPath(); g.ellipse(X, Y - T * 0.1, T * 0.95, T * 0.85, 0, Math.PI, 0); g.fill(); g.fillRect(X - T * 0.95, Y - T * 0.1, T * 1.9, T * 0.5);
      g.fillStyle = '#5a5048'; g.beginPath(); g.ellipse(X, Y - T * 0.1, T * 0.8, T * 0.7, 0, Math.PI, 0); g.fill();
      g.fillStyle = '#7a7064'; g.fillRect(X - T * 0.8, Y - T * 0.5, T * 0.25, T * 0.12); g.fillRect(X + T * 0.35, Y - T * 0.65, T * 0.3, T * 0.12);
      g.fillStyle = '#060404'; g.beginPath(); g.ellipse(X, Y + T * 0.05, T * 0.5, T * 0.55, 0, Math.PI, 0); g.fill(); g.fillRect(X - T * 0.5, Y + T * 0.05, T, T * 0.35);
      if (o.kind === 'sidedoor') {
        var SA = S.AREAS[o.to];
        g.fillStyle = SA.side === 'vault' ? '#b08020' : SA.side === 'nest' ? '#6a8a20' : SA.side === 'titan' ? '#8a3020' : '#4060c0';
        g.fillRect(X - T * 0.12, Y - T * 0.95, T * 0.24, T * 0.18);
        label(g, '支線・' + S.SIDE_TYPES[SA.side] + '：' + SA.name + (o.done ? '（已探索）' : ''), X, Y - T * 1.05, '#d0b0ff');
      } else label(g, '洞穴入口：' + S.areaName(o.to), X, Y - T * 1.05, '#f0d080');
    } else if (o.kind === 'mazegate') {             // 死亡迷宮的冥門：石拱門 + 骷髏，門內一片暗
      var mq = T / 16;
      function mp(x, y, w, h, c) { g.fillStyle = c; g.fillRect(X + x * mq, Y + y * mq, w * mq, h * mq); }
      mp(-11, -22, 22, 26, '#16141a'); mp(-10, -21, 20, 25, '#3a3640'); mp(-10, -21, 20, 3, '#4e4a54');
      mp(-7, -17, 14, 21, '#0a080c'); mp(-6, -15, 12, 19, '#18141e'); mp(-4, -12, 8, 16, '#221c2a');
      mp(-10, -9, 3, 1, '#26222c'); mp(7, -13, 3, 1, '#26222c'); mp(-10, -2, 3, 1, '#26222c'); mp(7, -5, 3, 1, '#26222c');
      mp(-3, -27, 6, 5, '#a8a290'); mp(-2, -28, 4, 1, '#a8a290'); mp(-2, -26, 1, 2, '#1a1418'); mp(1, -26, 1, 2, '#1a1418'); mp(-1, -23, 2, 1, '#6a6658');
      mp(-13, 2, 26, 2, '#26222c');
      var MZ = G.hero && S.Maze ? S.Maze.of(G.hero) : null;
      label(g, '冥門：死亡迷宮' + (MZ && MZ.deep ? '（最深 ' + MZ.deep + ' 層）' : ''), X, Y - T * 1.9, '#c8b0e8');
    } else if (o.kind === 'mark') {                 // 地標名稱
      label(g, o.name, X, Y, '#f0d8a0');
    } else if (o.kind === 'road') {                 // 路牌
      var qq = T / 16;
      g.fillStyle = '#4a3020'; g.fillRect(X - qq, Y - T * 0.9, qq * 2, T * 0.95);
      g.fillStyle = '#8a6a40'; g.fillRect(X - T * 0.45, Y - T * 0.85, T * 0.9, T * 0.3); g.fillStyle = '#5a4028'; g.fillRect(X - T * 0.45, Y - T * 0.58, T * 0.9, qq);
      var tgt = o.to === 'town' ? '營地' : o.city && S.Conq ? S.Conq.cityName(o.to) + (G.hero && G.hero.conq && G.hero.conq.own[o.to] !== G.hero.conq.fac ? '（' + S.Conq.facName(G.hero.conq.own[o.to]) + '）' : '（我軍）') : (o.conq || o.town) && S.Conq ? '我軍城池' : (S.Relief.WORLD[o.to] || {}).name;
      label(g, (o.to === 'town' ? '回 ' : '往 ') + tgt + (o.to !== 'town' && o.town ? '（天下爭霸）' : ''), X, Y - T * 1.0, '#f0d080');
    } else if (o.kind === 'exit' || o.kind === 'up') {
      icon('exit', { m: '#5a4a3a', M: '#8a7058', d: '#2a2018' }, 1.1, 1.1, 0.5);
      label(g, o.kind === 'up' && o.side ? '離開：回到' + S.areaName(o.to) : o.kind === 'up' ? '往上：' + S.areaName(o.to) : o.next ? '前往下一個地區：' + S.areaName(o.to) : '往下：' + S.areaName(o.to || 0), X, Y - T * 0.7, '#f0d080');
    } else if (o.kind === 'fire') {                  // 營火：石圈、木柴、跳動的火焰
      var tt = (typeof performance !== 'undefined' ? performance.now() : 0) / 1000, q = T / 16;
      function fp(x, y, w, h, c) { g.fillStyle = c; g.fillRect(X + x * q, Y + y * q, w * q, h * q); }
      for (var si = 0; si < 9; si++) { var sa = si / 9 * 6.283; fp(Math.round(Math.cos(sa) * 6) - 1.5, Math.round(Math.sin(sa) * 3.5) + 1, 3, 2, si % 2 ? '#6e6a62' : '#8a857a'); }
      fp(-5, 0, 10, 2, '#5a3a20'); fp(-3, -1, 6, 2, '#6a4424'); fp(-4, 1, 2, 1, '#a87a48');
      var fl = Math.floor(tt * 8) % 3, hgt = [6, 7, 5][fl];
      fp(-3, 1 - hgt * 0.5, 6, hgt * 0.5, '#b8461a'); fp(-2, 1 - hgt * 0.8, 4, hgt * 0.6, '#d8702a'); fp(-1 + (fl === 1 ? 1 : 0), 1 - hgt, 2, hgt * 0.5, '#e8a03a');
      if (fl !== 2) fp(fl ? 1 : -2, -hgt - 1, 1, 1, '#d8702a');
    } else if (o.kind === 'portal') {
      drawPortal(g, X, Y, T, o);
      label(g, o.town ? '回到營地' : '傳送門（' + S.areaName(o.floor) + '）', X, Y - T, '#a0c8ff');
    } else if (o.kind === 'chest') {
      var cp = o.rare ? { w: '#7a2a20', W: '#a04030', d: '#d8a838' } : { w: '#7a5030', W: '#a07040', d: '#5a5a60' };
      icon(o.open ? 'chestOpen' : 'chest', cp, 1, 1, 0.65);
    } else if (o.kind === 'shrine') {
      var sh = S.SHRINES[o.shrine], sc2 = o.used ? '#505058' : sh.color;
      icon('shrine', { m: '#7a7a84', M: '#a8a8b0', d: '#4a4a52', g: sc2, G: o.used ? '#606068' : sc2 }, 1, 1.3, 0.85);
      if (!o.used) label(g, sh.name, X, Y - T * 1.1, sh.color);
    } else if (o.kind === 'npc') {
      if (o.chest) {
        var cs = Math.round(T * 0.8);                  // 營地的倉庫、共用寶箱：小一點，底部貼地
        g.drawImage(S.objIcon('stash', { d: o.shared ? '#5078d8' : '#c09030' }), Math.round(X - cs / 2), Math.round(Y + T * 0.35 - cs * 13 / 16), cs, cs);
      } else {
        var img = spriteImg(o.sprite, o.pal, 0, false);
        g.drawImage(img, X - T / 2, Y - T * 0.85, T, T);
      }
      label(g, o.name, X, Y - (o.chest ? T * 0.55 : T), o.shared ? '#a0c0ff' : '#f0e0a0');
    }
  }
  S.drawObj = drawObj;
  // 回城傳送門：石框 + 旋轉的漩渦 + 往上飄的光點 + 地上的光暈 (顏色壓低，不刺眼)
  function drawPortal(g, X, Y, T, o) {
    var t = (typeof performance !== 'undefined' ? performance.now() : 0) / 1000, q = T / 16, cy = Y - T * 0.45;
    var C = o.town ? ['#16203a', '#24406e', '#3a64a0', '#5a86b8', '#7aa0c8'] : ['#1e1630', '#3a2860', '#58408a', '#7860a8', '#9a84c0'];
    function P(x, y, w, h, c) { g.fillStyle = c; g.fillRect(Math.round(X + x * q), Math.round(cy + y * q), Math.max(1, Math.round(w * q)), Math.max(1, Math.round(h * q))); }
    // 地上的光暈
    g.globalAlpha = 0.28 + 0.06 * Math.sin(t * 3); g.fillStyle = C[2]; g.beginPath(); g.ellipse(X, Y + T * 0.32, T * 0.62, T * 0.16, 0, 0, 6.283); g.fill(); g.globalAlpha = 1;
    // 門裡：一層層暗到亮的橢圓
    for (var r = 0; r < 4; r++) { g.fillStyle = C[r]; g.beginPath(); g.ellipse(X, cy, T * (0.36 - r * 0.07), T * (0.6 - r * 0.11), 0, 0, 6.283); g.fill(); }
    // 漩渦：三條螺旋臂的點，慢慢轉
    for (var arm = 0; arm < 3; arm++) for (var j = 0; j < 9; j++) {
      var a = t * 2.2 + arm * 2.094 + j * 0.55, rr = j / 9;
      g.fillStyle = j > 5 ? C[4] : C[3];
      P(Math.cos(a) * rr * 5.2 - 0.5, Math.sin(a) * rr * 8.6 - 0.5, 1, 1, g.fillStyle);
    }
    g.fillStyle = C[4]; g.globalAlpha = 0.6 + 0.3 * Math.sin(t * 5); g.beginPath(); g.ellipse(X, cy, T * 0.05, T * 0.09, 0, 0, 6.283); g.fill(); g.globalAlpha = 1;
    // 石框：一圈石塊，上面有慢慢亮起的符文
    for (var s2 = 0; s2 < 16; s2++) {
      var sa = s2 / 16 * 6.283, bx = Math.cos(sa) * 6.6, by = Math.sin(sa) * 10.4;
      if (by > 8) continue;                                   // 底部埋在地裡
      P(bx - 1.5, by - 1.5, 3, 3, '#2a2622'); P(bx - 1, by - 1, 2, 2, s2 % 2 ? '#6a6458' : '#7a7466'); P(bx - 1, by - 1, 1, 1, '#8a8474');
      var lit = (Math.floor(t * 2) + s2) % 5 === 0;
      if (lit) P(bx - 0.5, by - 0.5, 1, 1, C[4]);
    }
    P(-8, 9, 4, 2, '#3a3630'); P(4, 9, 4, 2, '#3a3630'); P(-7, 8, 2, 1, '#5a564c'); P(5, 8, 2, 1, '#5a564c');
    // 往上飄的光點
    for (var k = 0; k < 6; k++) { var ph = (t * 0.6 + k / 6) % 1; g.globalAlpha = Math.sin(ph * Math.PI) * 0.8; P(Math.sin(k * 2.3 + t) * 4, 7 - ph * 18, 1, 1, C[k % 2 ? 3 : 4]); }
    g.globalAlpha = 1;
  }

  Rd.draw = function (canvas) {
    var g = canvas.getContext('2d'), L = G.L, me = G.me;
    if (!L || !me) return;
    g.imageSmoothingEnabled = false;
    var W = canvas.width, H = canvas.height, T = 16 * Rd.zoom * (L.relief ? 0.8 : 1) * Rd.dpr;
    Rd.cw = W; Rd.ch = H; Rd.T = T;
    var RL = L.relief && S.Relief, E = RL ? S.Relief.E : 0;
    function LZ(x, y) { return RL ? S.Relief.zAt(L, x, y) * E * T : 0; }
    var camLift = RL ? (me._rz == null ? S.Relief.zAt(L, me.x, me.y) : me._rz) * E : 0;
    Rd.camX = me.x; Rd.camY = me.y - camLift;
    var ox = W / 2 - me.x * T, oy = H / 2 - (me.y - camLift) * T;
    if (S.Wild && S.Wild.shakeT > 0) { var sh = T * 0.12 * S.Wild.shakeT / 0.4; ox += Math.round((Math.random() - 0.5) * sh); oy += Math.round((Math.random() - 0.5) * sh); }
    function sx(x) { return x * T + ox; }
    Rd.toScreen = function (x, y) { return [sx(x), sy(y) - LZ(x, y)]; };      // 怪物瞄準線用
    function sy(y) { return y * T + oy; }
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    var th = L.theme;
    var x0 = Math.max(0, Math.floor(-ox / T)), y0 = Math.max(0, Math.floor(-oy / T));
    var x1 = Math.min(L.w - 1, Math.ceil((W - ox) / T)), y1 = Math.min(L.h - 1, Math.ceil((H - oy) / T));
    var px = Math.max(1, Math.round(T / 16));
    var view = L.outdoor ? 11 : 9;
    // ---- 地面與牆 (預先烘焙好的地圖) ----
    if (!RL) {
    var bake = S.bakeLevel(L);
    g.drawImage(bake, x0 * 16, y0 * 16, (x1 - x0 + 1) * 16, (y1 - y0 + 1) * 16, sx(x0), sy(y0), (x1 - x0 + 1) * T, (y1 - y0 + 1) * T);
    // 沒探索過的地方是黑的；視野外的稍微暗一點
    for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) {
      var i = y * L.w + x;
      var X = Math.floor(sx(x)), Y = Math.floor(sy(y)), sz = Math.floor(sx(x + 1)) - X, szh = Math.floor(sy(y + 1)) - Y;
      if (!L.seen[i]) { g.fillStyle = '#000'; g.fillRect(X, Y, sz, szh); continue; }
      if (!L.town) {
        var dx = x + 0.5 - me.x, dy = y + 0.5 - me.y, dd = dx * dx + dy * dy;
        if (dd > view * view) { g.fillStyle = 'rgba(0,0,0,0.42)'; g.fillRect(X, Y, sz, szh); }
        else if (dd > (view - 2) * (view - 2)) { g.fillStyle = 'rgba(0,0,0,0.2)'; g.fillRect(X, Y, sz, szh); }
      }
    }
    }
    function visible(o) { return L.town || L.seen[Math.floor(o.y) * L.w + Math.floor(o.x)]; }
    function inView(o) { var dx = o.x - me.x, dy = o.y - me.y; return L.town || dx * dx + dy * dy <= view * view + 4; }

    // ---- 範圍法術 ----
    function drawAreas() { L.areas.forEach(function (a) {
      g.strokeStyle = a.color; g.fillStyle = a.color;
      g.globalAlpha = a.t < a.delay ? 0.25 : 0.22;
      g.beginPath(); g.arc(sx(a.x), sy(a.y) - LZ(a.x, a.y), a.r * T, 0, 6.283);
      if (a.t < a.delay) {
        g.lineWidth = px; g.setLineDash([px * 3, px * 3]); g.stroke(); g.setLineDash([]);
        if (a.warn) { g.globalAlpha = 0.3; g.beginPath(); g.arc(sx(a.x), sy(a.y) - LZ(a.x, a.y), a.r * T * Math.min(1, a.t / a.delay), 0, 6.283); g.fill(); }   // 預警：內圈長滿就打下來
      }
      else g.fill();
      g.globalAlpha = 1;
      if (a.t < a.delay && a.fire) {                       // 隕石：從天上落下
        var k = a.t / a.delay;
        g.fillStyle = a.color; g.fillRect(sx(a.x) - px * 3, sy(a.y) - LZ(a.x, a.y) - (1 - k) * T * 6 - px * 3, px * 6, px * 6);
      }
    }); }
    if (L.titan && S.Titan) S.Titan.drawFloor(g, L, sx, sy, T, px);
    if (!RL) drawAreas();

    if (S.Events) S.Events.draw(g, L, sx, sy, T, px);

    // ---- 物件 ----
    function drawO(o) { drawObj(g, o, sx(o.x), sy(o.y) - LZ(o.x, o.y), T, px, label); }
    if (!RL) L.objs.forEach(function (o) { if (visible(o)) drawO(o); });

    // ---- 地上的物品 (名稱標籤，可點) ----
    Rd.labels = [];
    function drawItem(it) {
      var X = sx(it.x), Y = sy(it.y) - LZ(it.x, it.y);
      if (it.gold) {
        g.drawImage(S.itemIconCanvas({ gold: 1 }), X - T * 0.3, Y - T * 0.35, T * 0.6, T * 0.6);
        Rd.labels.push(label(g, it.gold + ' 金', X, Y - T * 0.35, '#f8d838', it));
        return;
      }
      var col = S.itemColor(it.it);
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.ellipse(X, Y + px * 3, px * 5, px * 1.5, 0, 0, 6.283); g.fill();
      g.drawImage(S.itemIconCanvas(it.it), X - T * 0.4, Y - T * 0.45, T * 0.8, T * 0.8);
      Rd.labels.push(label(g, S.itemName(it.it), X, Y - T * 0.4, col, it));
    }
    if (!RL) L.items.forEach(function (it) { if (visible(it)) drawItem(it); });

    // ---- 單位 ----
    var list = L.ents.filter(function (e) { return visible(e) && (e.kind !== 'mon' || e.titan || inView(e)); });
    // 畫面上的人物：判斷誰站在樹、建築後面時只看這些，不用每棵樹都掃整張地圖的怪
    var near = list.filter(function (u) { return !u.dead && (u === me || u.kind === 'mon' || u.kind === 'minion'); });
    // 高大物件 (樹、石柱…) 跟人物一起依前後排序；人走到後面時變半透明
    (L.props || []).forEach(function (p) {
      if (p.x + (p.w || 1) < x0 - 2 || p.x > x1 + 2 || p.y < y0 - 1 || p.y > y1 + (p.ih || 3) + (L.relief ? L.zmax * 0.5 + 2 : 0) || !L.seen[p.y * L.w + p.x]) return;
      list.push({ prop: p, y: p.y + 0.9 });
    });
    if (L.titan && S.Titan) list.push({ titanBody: 1, y: S.Titan.sortY(L) });
    if (RL) {                                          // 高低差地圖：地形一排一排跟人物、物件一起排序
      var rowEnd = Math.min(L.h - 1, y1 + Math.ceil(L.zmax * E) + 2);
      for (var rr = y0; rr <= rowEnd; rr++) list.push({ row: rr, y: rr + 0.02 });
      L.objs.forEach(function (o) { if (visible(o) && o.y < rowEnd + 2) list.push({ o: o, y: o.y + 0.3 }); });
      L.items.forEach(function (it) { if (visible(it) && it.y < rowEnd + 2) list.push({ it: it, y: it.y + 0.3 }); });
    }
    function key(a) { return RL && a.kind ? a.y + 0.3 : a.y; }
    list.sort(function (a, b) { return key(a) - key(b); });
    var heroDraw = null;
    list.forEach(function (e) {
      if (e.titanBody) { S.Titan.drawBody(g, L, sx, sy, T); return; }
      if (e.row != null) { S.Relief.drawRow(g, L, e.row, x0, x1, sx, sy, T, me, view); return; }
      if (e.o) { drawO(e.o); return; }
      if (e.it) { drawItem(e.it); return; }
      if (e.prop && e.prop.lm) {                       // 地標 (摩艾、巨石、人面獅身…)
        var lp = e.prop, lz = LZ(lp.x + 0.5, lp.y + 0.5);
        var hidL = Math.abs(me.x - lp.x - 0.5) < lp.w / 2 + 0.3 && me.y < lp.y + 0.8 && me.y > lp.y + 1 - lp.ih;
        g.globalAlpha = hidL ? 0.55 : 1;
        g.drawImage(S.Relief.lmImg(lp.kind, lp.v), sx(lp.x + 0.5) - T * lp.w / 2, sy(lp.y + 1) - lz - T * lp.ih, T * lp.w, T * lp.ih);
        g.globalAlpha = 1;
        return;
      }
      if (e.prop) {
        var p = e.prop;
        if (p.big) {                                   // 建築：多格寬
          var hid = near.some(function (u) { return !u.dead && (u === me || u.kind === 'mon' || u.kind === 'minion') && u.x > p.x - 0.2 && u.x < p.x + p.w + 0.2 && u.y < p.y + 0.8 && u.y > p.y + 1 - p.ih; });
          g.globalAlpha = hid ? 0.55 : 1;
          g.drawImage(S.townImg(p.kind), sx(p.x), sy(p.y + 1) - T * p.ih, T * p.w, T * p.ih);
          g.globalAlpha = 1;
          return;
        }
        var behind = near.some(function (u) { return (u === me || u.kind === 'mon' || u.kind === 'minion') && !u.dead && u.y < p.y + 0.8 && u.y > p.y - 1.6 && Math.abs(u.x - p.x - 0.5) < 1.1; });
        g.globalAlpha = behind ? 0.5 : 1;
        g.drawImage(S.propImg(p.kind, p.v), sx(p.x + 0.5) - T, sy(p.y + 1) - LZ(p.x, p.y) - T * 2.3, T * 2, T * 2.5);
        g.globalAlpha = 1;
        return;
      }
      if (RL) { var tz = S.Relief.zAt(L, e.x, e.y); e._rz = e._rz == null || Math.abs(e._rz - tz) > 3 ? tz : e._rz + (tz - e._rz) * 0.25; }
      var X = sx(e.x), Y = sy(e.y) - (RL ? e._rz * E * T : 0), sc = e.scale || 1;
      if (e.kind === 'trap') {
        var c = S.ELEM_COLOR[e.sk.shot.elem];
        g.fillStyle = '#303038'; g.fillRect(X - T * 0.25, Y - T * 0.3, T * 0.5, T * 0.5);
        g.fillStyle = c; g.fillRect(X - T * 0.15, Y - T * 0.2, T * 0.3, T * 0.2);
        return;
      }
      var alpha = e.dead ? Math.max(0, e.deathT / 0.6) : e.fd && S.Fiend ? S.Fiend.alpha(e) : 1;
      if (e.mAlpha != null && !e.dead) alpha = Math.min(alpha, e.mAlpha);               // 隱身、靈體
      if (e.titan) { g.globalAlpha = alpha; S.Titan.drawPart(g, e, X, Y, T, px, sx, sy); g.globalAlpha = 1; return; }
      g.globalAlpha = alpha;
      var GY = Y + T * 0.3 * sc;   // 地面 (腳的位置)
      var HOP = e.hopH ? e.hopH * T : 0;                         // 跳躍中：身體離地，影子留在地上
      g.fillStyle = 'rgba(0,0,0,0.38)';
      g.beginPath(); g.ellipse(X, GY, T * 0.3 * sc, T * 0.09 * sc, 0, 0, 6.283); g.fill();
      if (e.kind === 'mon' && S.Events) S.Events.drawAura(g, e, X, GY, T, px, sc, G.time || 0);
      var walking = !e.dead && (Math.abs(e.x - (e.lx == null ? e.x : e.lx)) + Math.abs(e.y - (e.ly == null ? e.y : e.ly)) > 0.0005 || (e.walkT || 0) > 0);
      if (Math.abs(e.x - (e.lx == null ? e.x : e.lx)) + Math.abs(e.y - (e.ly == null ? e.y : e.ly)) > 0.0005) e.walkT = 0.12; else e.walkT = Math.max(0, (e.walkT || 0) - 0.016);
      e.lx = e.x; e.ly = e.y;
      var frame = (e.atkAnim > 0 || !walking || Math.floor(e.anim * 1.5) % 2 === 0) ? 0 : 1;
      if (e === me && S.CS && S.CS.glides && S.CS.glides()) frame = 0;     // 御劍飛行：站在劍上不邁步
      var pal = e === me ? S.mergePal(S.SIDE_PALETTES[0], S.CLASSES[G.hero.cls].pal) : e.side === 0 && e.kind === 'minion' && !e.pal ? null : e.pal;
      var sprite = e === me ? S.CLASSES[G.hero.cls].sprite : e.sprite;
      var tint = e.flash > 0 ? '#ff9090' : e.has('chill') ? null : null;
      var doll = e === me && S.dollImg;
      if (e.atkAnim > 0) { if (!e.atkMax || e.atkAnim > e.atkMax) e.atkMax = e.atkAnim; } else e.atkMax = 0;
      var img = doll ? dollFlip(S.dollImg(G.hero, frame, e.atkAnim > 0 ? { kind: e.atkKind || 'melee', p: e.atkMax ? 1 - e.atkAnim / e.atkMax : 1 } : null, tint), e.facing < 0)
                     : spriteImg(sprite, pal, frame, e.facing < 0, tint);
      // 攻擊動作：蓄力往後 → 往前撲；遠程往後震；施法舉高
      var p = e.atkMax ? 1 - e.atkAnim / e.atkMax : 1, size = T * sc, dx = 0, dy = 0, kind = e.atkKind || 'melee';
      if (e.atkAnim > 0) {
        if (kind === 'melee') { dx = p < 0.35 ? -p / 0.35 * 1.5 : (1 - (p - 0.35) / 0.65) * 4; dy = p < 0.35 ? -p / 0.35 : 0; }
        else if (kind === 'ranged') { dx = p < 0.3 ? 0 : -(1 - (p - 0.3) / 0.7) * 2; }
        else { dy = -Math.sin(p * Math.PI) * 2.5; }
        dx *= e.facing * px * sc; dy *= px * sc;
      } else if (walking && frame === 1) dy = -px * sc;      // 走路的小跳步
      var pose = e === me && S.CS ? S.CS.heroPose(walking, frame, G.time || 0) : null;   // 職業姿態
      if (pose) { if (pose.noBob && e.atkAnim <= 0) dy = 0; dy += pose.dy * px * sc; }
      if (pose && pose.sword) {                               // 劍仙：腳下的飛劍
        g.strokeStyle = '#3a4a5a'; g.lineWidth = px * 2.5; g.beginPath(); g.moveTo(X - T * 0.42, GY - px * 2 + dy * 0.3); g.lineTo(X + T * 0.42, GY - px * 2 + dy * 0.3); g.stroke();
        g.strokeStyle = '#8aa0b8'; g.lineWidth = px; g.beginPath(); g.moveTo(X - T * 0.4, GY - px * 2 + dy * 0.3); g.lineTo(X + T * 0.38, GY - px * 2 + dy * 0.3); g.stroke();
        g.fillStyle = '#6a5030'; g.fillRect(X - T * 0.42 - px * 2, GY - px * 3.5 + dy * 0.3, px * 3, px * 3);
      }
      var foot = img.foot || 1;
      if (doll) { var dw = size * S.DOLL.CW / 16; g.drawImage(img, X - dw / 2 + dx, GY - dw * foot + dy, dw, dw); if (RL) heroDraw = [img, X - dw / 2 + dx, GY - dw * foot + dy, dw, dw]; }
      else {
        if (e.windT > 0) dx += Math.sin((G.time || 0) * 70) * px * 0.8 * sc;     // 蓄力時發抖
        // 動作細節：待機呼吸、出手前縮後伸、被打往後縮、死掉往後倒
        var tt2 = G.time || 0, ksx = 1, ksy = 1, rot = 0, sink = 0;
        if (e.dead) { var dk = 1 - Math.max(0, Math.min(1, e.deathT / 0.6)); rot = -e.facing * dk * dk * 1.35; sink = dk * size * 0.08; }
        else if (e.atkAnim > 0 && kind === 'melee') { if (p < 0.35) { ksx = 1.07; ksy = 0.93; } else { ksx = 0.94; ksy = 1.07; } }
        else if (e.atkAnim > 0) { ksy = 1 + Math.sin(p * Math.PI) * 0.06; ksx = 1 - Math.sin(p * Math.PI) * 0.03; }
        else if (!walking) { ksy = 1 + Math.sin(tt2 * 2.4 + (e.id || 0)) * 0.025; ksx = 1 - (ksy - 1) * 0.5; }
        if (e.flash > 0 && !e.dead) { ksx *= 1.07; ksy *= 0.92; dx -= e.facing * px * sc; }
        if (ksx === 1 && ksy === 1 && !rot) g.drawImage(img, X - size / 2 + dx, GY - size * foot + dy - HOP, size, size);
        else { g.save(); g.translate(X + dx, GY + dy - HOP + sink); if (rot) g.rotate(rot); g.scale(ksx, ksy); g.drawImage(img, -size / 2, -size * foot, size, size); g.restore(); }
        if (e.kind === 'mon' && S.MonAI) S.MonAI.drawOver(g, e, X, GY - HOP, T, px, sc, size);
      }
      if (e === me && S.CS && e.atkAnim <= 0) S.CS.heroImg = { img: img, w: doll ? dw : size, foot: foot, facing: e.facing };   // 殘影用
      // 近戰：武器揮砍的弧線 (主角拿著武器時武器本身會揮，不畫弧線)
      if (e.atkAnim > 0 && kind === 'melee' && p > 0.3 && !(doll && img.hasWeapon)) {
        var q = (p - 0.3) / 0.7, cx = X + e.facing * size * 0.25, cy = GY - size * 0.45, r = size * 0.55;
        var a0 = -1.3, a1 = -1.3 + 2.3 * Math.min(1, q * 1.6);
        g.globalAlpha = alpha * (1 - q * q) * 0.9;
        g.strokeStyle = e.side === 0 ? '#e8d8b0' : '#d89080'; g.lineWidth = px * 2.5 * Math.min(1.5, sc);
        g.beginPath();
        if (e.facing >= 0) g.arc(cx, cy, r, a0, a1); else g.arc(cx, cy, r, Math.PI - a1, Math.PI - a0);
        g.stroke(); g.globalAlpha = alpha;
      }
      // 施法：手上的元素光點
      if (e.atkAnim > 0 && kind === 'cast') {
        g.fillStyle = e.castColor || '#a080ff';
        for (var k = 0; k < 4; k++) {
          var ang = p * 6 + k * 1.57, rr = size * (0.2 + 0.15 * p);
          g.fillRect(X + e.facing * size * 0.25 + Math.cos(ang) * rr - px, GY - size * 0.75 + Math.sin(ang) * rr * 0.6 - px, px * 2, px * 2);
        }
      }
      if (e.has('chill')) { g.fillStyle = 'rgba(120,200,255,0.35)'; g.fillRect(X - size * 0.3, Y - size * 0.6, size * 0.6, size * 0.75); }
      if (e.has('poison')) { g.fillStyle = '#80e040'; g.fillRect(X + size * 0.3, Y - size * 0.7, px * 2, px * 2); }
      if (e.has('stun')) { g.fillStyle = '#f8e060'; g.fillRect(X - px * 3, Y - size * 0.95, px * 2, px * 2); g.fillRect(X + px, Y - size * 0.9, px * 2, px * 2); }
      if (e.buffs.some(function (b) { return b.id === 'curse'; })) { g.fillStyle = '#c060ff'; g.fillRect(X - px, Y - size * 1.0, px * 2, px * 3); }
      g.globalAlpha = 1;
      // 召喚物、菁英怪的血條
      if (!e.dead && (e.kind === 'minion' || e.champion || e.unique || e.boss || e.inferno) && e.hp < e.maxHp) {
        var bw = T * 0.8 * Math.min(1.6, sc);
        g.fillStyle = '#000'; g.fillRect(X - bw / 2, Y - size * 0.95, bw, px * 2);
        g.fillStyle = e.side === 0 ? '#40d060' : '#e03030'; g.fillRect(X - bw / 2, Y - size * 0.95, bw * Math.max(0, e.hp / e.maxHp), px * 2);
      }
    });

    // 被高的地形擋住時，主角半透明地畫在上面
    if (heroDraw && !me.dead) { g.globalAlpha = 0.35; g.drawImage.apply(g, heroDraw); g.globalAlpha = 1; }
    if (RL) drawAreas();

    // ---- 投射物 ----
    L.projs.forEach(function (p) {
      if (!visible(p)) return;
      var X = sx(p.x), Y = sy(p.y) - LZ(p.x, p.y), a = Math.atan2(p.vy, p.vx);
      if (S.CS && S.CS.drawProj(g, p, X, Y, T, px)) return;
      if (p.kind === 'arrow') {
        g.strokeStyle = p.color === '#f0f0f0' ? '#d8c8a0' : p.color; g.lineWidth = px;
        g.beginPath(); g.moveTo(X - Math.cos(a) * T * 0.35, Y - Math.sin(a) * T * 0.35); g.lineTo(X, Y); g.stroke();
      } else if (p.kind === 'spark') {
        g.fillStyle = p.color; g.fillRect(X - px, Y - px * 2, px * 2, px * 4); g.fillRect(X - px * 2, Y - px, px * 4, px * 2);
      } else {
        g.fillStyle = '#000'; g.fillRect(X - px * 3, Y - px * 3, px * 6, px * 6);
        g.fillStyle = p.color; g.fillRect(X - px * 2, Y - px * 2, px * 4, px * 4);
      }
    });

    // ---- 特效 ----
    L.fx.forEach(function (f) {
      var k = f.t / f.dur, X = sx(f.x), Y = sy(f.y) - LZ(f.x, f.y);
      if (S.CS && S.CS.drawFx(g, f, X, Y, T, px, function (x, y) { return [sx(x), sy(y) - LZ(x, y)]; })) return;
      if (f.kind === 'ring') {
        g.globalAlpha = (f.faint ? 0.35 : 0.8) * (1 - k);
        g.strokeStyle = f.color; g.lineWidth = px * 2;
        g.beginPath(); g.arc(X, Y, Math.max(1, f.r * T * (f.fill ? 1 : 0.4 + 0.6 * k)), 0, 6.283); g.stroke();
        if (f.fill) { g.fillStyle = f.color; g.globalAlpha = 0.3 * (1 - k); g.fill(); }
        g.globalAlpha = 1;
      } else if (f.kind === 'line') {
        g.strokeStyle = f.color; g.lineWidth = px * 2; g.globalAlpha = 1 - k;
        g.beginPath(); g.moveTo(X, Y);
        if (f.bolt) {
          var n = 6;
          for (var j = 1; j < n; j++) g.lineTo(X + (sx(f.x2) - X) * j / n + (Math.random() - 0.5) * T * 0.4, Y + (sy(f.y2) - LZ(f.x2, f.y2) - Y) * j / n + (Math.random() - 0.5) * T * 0.4);
        }
        g.lineTo(sx(f.x2), sy(f.y2) - LZ(f.x2, f.y2)); g.stroke(); g.globalAlpha = 1;
      } else if (f.kind === 'text') {
        if (!inView(f)) return;
        g.globalAlpha = 1 - k * k;
        g.font = 'bold ' + Math.round((f.big ? 16 : 12) * Rd.dpr * Rd.zoom / 3) + 'px "Microsoft JhengHei", sans-serif';
        g.textAlign = 'center';
        g.fillStyle = '#000'; g.fillText(f.txt, X + px, Y - k * T * 0.8 + px);
        g.fillStyle = f.color; g.fillText(f.txt, X, Y - k * T * 0.8);
        g.globalAlpha = 1;
      }
    });

    if (S.Wild) S.Wild.draw(g, L, sx, sy, T, px, W, H);
    if (S.Events && S.Events.hud) S.Events.hud(g, L, W, H, Rd.dpr);

    // ---- 滑鼠指著的怪物：上方顯示名字與血量 ----
    var hv2 = G.hover;
    if (hv2 && !hv2.dead && hv2.kind === 'mon') {
      var bw2 = Math.min(W * 0.4, 360 * Rd.dpr), bx = W / 2 - bw2 / 2, by = 10 * Rd.dpr;
      g.fillStyle = '#000'; g.fillRect(bx - 2, by - 2, bw2 + 4, 22 * Rd.dpr);
      g.fillStyle = '#801010'; g.fillRect(bx, by, bw2 * Math.max(0, hv2.hp / hv2.maxHp), 18 * Rd.dpr);
      g.font = 'bold ' + Math.round(13 * Rd.dpr) + 'px "Microsoft JhengHei", sans-serif'; g.textAlign = 'center';
      g.fillStyle = hv2.inferno ? '#ff6a30' : hv2.boss || hv2.unique ? '#d8a040' : hv2.champion ? '#8090ff' : '#ffffff';
      g.fillText(hv2.name + '（' + hv2.lvl + ' 級）', W / 2, by + 14 * Rd.dpr);
      if (hv2.affixes && (hv2.unique || hv2.boss)) {
        g.font = Math.round(11 * Rd.dpr) + 'px "Microsoft JhengHei", sans-serif'; g.fillStyle = '#c0c0ff';
        g.fillText((hv2.inferno ? ['煉獄之火'] : []).concat(hv2.affixes.map(function (a) { return S.ELITE_AFFIXES[a].name; })).join('、'), W / 2, by + 32 * Rd.dpr);
      }
    }

    if (L.titan && S.Titan) S.Titan.hud(g, L, W, H, Rd.dpr, (hv2 && !hv2.dead && hv2.kind === 'mon' ? 76 : 42) * Rd.dpr);
    if (hv2 && !hv2.dead && hv2.fd && S.Fiend) {        // 煉獄魔能
      g.font = Math.round(11 * Rd.dpr) + 'px "Microsoft JhengHei", sans-serif'; g.textAlign = 'center';
      hv2.fd.powers.forEach(function (w, i) {
        var tx = S.Fiend.powerText(w), yy = 10 * Rd.dpr + (hv2.affixes && (hv2.unique || hv2.boss) ? 48 : 34) * Rd.dpr + i * 15 * Rd.dpr;
        g.fillStyle = 'rgba(0,0,0,0.6)'; var tw2 = g.measureText(tx).width; g.fillRect(W / 2 - tw2 / 2 - 4, yy - 12 * Rd.dpr, tw2 + 8, 15 * Rd.dpr);
        g.fillStyle = '#ff9a50'; g.fillText(tx, W / 2, yy);
      });
    }
    if (G.showMap) drawMinimap(g, L, W, H);
  };

  function label(g, txt, X, Y, color, ref) {
    var fs = Math.round(11 * Rd.dpr * Math.max(1, Rd.zoom / 3));
    g.font = fs + 'px "Microsoft JhengHei", sans-serif';
    var w = g.measureText(txt).width + 6 * Rd.dpr, h = fs + 4 * Rd.dpr;
    if (ref) {                                    // 物品標籤疊在一起時往上排
      for (var tries = 0; tries < 12; tries++) {
        var hitL = Rd.labels.some(function (o) { return X - w / 2 < o.x + o.w && X + w / 2 > o.x && Y - h < o.y + o.h && Y > o.y; });
        if (!hitL) break;
        Y -= h + 1;
      }
    }
    g.fillStyle = 'rgba(0,0,0,0.7)'; g.fillRect(X - w / 2, Y - h, w, h);
    g.fillStyle = color; g.textAlign = 'center'; g.fillText(txt, X, Y - 3 * Rd.dpr);
    return { x: X - w / 2, y: Y - h, w: w, h: h, ref: ref };
  }

  function drawMinimap(g, L, W, H) {
    var s = Math.max(2, Math.floor(Math.min(W * 0.45 / L.w, H * 0.55 / L.h))), mw = L.w * s, mh = L.h * s;
    var X0 = W - mw - 12 * Rd.dpr, Y0 = 12 * Rd.dpr;
    g.globalAlpha = 0.75;
    g.fillStyle = '#000'; g.fillRect(X0 - 4, Y0 - 4, mw + 8, mh + 8);
    for (var y = 0; y < L.h; y++) for (var x = 0; x < L.w; x++) {
      var i = y * L.w + x;
      if (!L.seen[i]) continue;
      var tt = L.tiles[i];
      if (L.relief && S.Relief) { g.fillStyle = S.Relief.miniColor(L, i); g.fillRect(X0 + x * s, Y0 + y * s, s, s); continue; }
      g.fillStyle = tt === 1 ? '#706860' : tt === 2 ? '#4e463e' : tt === 5 ? '#6a6050' : '#2a2a30';
      g.fillRect(X0 + x * s, Y0 + y * s, s, s);
    }
    L.objs.forEach(function (o) {
      if (!L.seen[Math.floor(o.y) * L.w + Math.floor(o.x)]) return;
      g.fillStyle = o.kind === 'sidedoor' || o.kind === 'mazegate' ? '#c080ff' : o.kind === 'exit' ? '#f0d080' : o.kind === 'waypoint' ? '#60a0ff' : o.kind === 'shrine' ? '#60ff90' : o.kind === 'portal' ? '#80b0ff' : '#c08040';
      g.fillRect(X0 + o.x * s - s, Y0 + o.y * s - s, s * 2, s * 2);
    });
    L.ents.forEach(function (e) {
      if (e.dead || e.kind === 'trap' || !L.seen[Math.floor(e.y) * L.w + Math.floor(e.x)]) return;
      if (e.kind === 'mon' && S.dist(e, G.me) > 10) return;
      g.fillStyle = e === G.me ? '#ffffff' : e.side === 0 ? '#40d060' : e.inferno ? '#ff6a30' : e.boss || e.unique ? '#d8a040' : '#e03030';
      g.fillRect(X0 + e.x * s - s / 2, Y0 + e.y * s - s / 2, Math.max(2, s), Math.max(2, s));
    });
    g.globalAlpha = 1;
  }
})(window.Sango);

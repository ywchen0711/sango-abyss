/* 隨機事件：走在野外 / 地城時，不定時冒出
 *  ・菁英伏擊：一群勇猛怪，或帶跟班的頭目，從附近殺過來
 *  ・煉獄裂隙：地上裂開一道火紅的門，走出一隻「煉獄魔物」(全身燃燒、帶灼燒光環、半血時狂暴召喚)
 * 殺掉煉獄魔物，裂隙才會關閉，掉落大量好東西 */
(function (S) {
  'use strict';
  var G = S.G;
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function irnd(a, b) { return Math.floor(rnd(a, b + 1)); }
  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

  // 煉獄配色：把原本的顏色依亮度換成焦黑 → 暗紅 → 熔岩橘
  var RAMP = [[22, 8, 8], [70, 16, 12], [140, 30, 18], [210, 70, 24], [240, 140, 50]];
  function ramp(l) {
    var f = Math.max(0, Math.min(0.999, l)) * (RAMP.length - 1), i = Math.floor(f), k = f - i, a = RAMP[i], b = RAMP[i + 1];
    return [0, 1, 2].map(function (j) { return Math.round(a[j] + (b[j] - a[j]) * k); });
  }
  function hex(c) { return '#' + c.map(function (v) { return ('0' + v.toString(16)).slice(-2); }).join(''); }
  S.infernoPal = function (sprite, pal) {
    if (!S.mergePal) return pal;                                   // 沒有畫面 (模擬器)
    var base = S.ANIMAL_PALETTES[sprite] ? S.mergePal(S.ANIMAL_PALETTES[sprite], pal || {})
                                         : S.mergePal(S.SPRITE_COMMON, S.SIDE_PALETTES[1], pal || {});
    var out = {};
    Object.keys(base).forEach(function (k) {
      var c = base[k];
      if (typeof c !== 'string' || !/^#[0-9a-f]{6}$/i.test(c)) { out[k] = c; return; }
      var r = parseInt(c.substr(1, 2), 16), g = parseInt(c.substr(3, 2), 16), b = parseInt(c.substr(5, 2), 16);
      var l = (0.3 * r + 0.55 * g + 0.15 * b) / 255;
      if (l < 0.12) { out[k] = c; return; }                       // 輪廓線保持黑色
      var t = ramp(Math.pow(l, 0.9) * 0.95);
      out[k] = hex([0, 1, 2].map(function (j) { return Math.round(t[j] * 0.8 + [r, g, b][j] * 0.2); }));
    });
    return out;
  };

  // 把一隻怪變成煉獄魔物
  S.makeInferno = function (L, e, lord) {
    e.inferno = lord ? 2 : 1;
    e.pal = S.infernoPal(e.sprite, e.pal);
    e.res.fire = 90;
    e.elem = e.elem || 'fire';
    if (lord) {
      e.name = '煉獄・' + S.UNIQUE_PREFIX[irnd(0, S.UNIQUE_PREFIX.length - 1)] + S.UNIQUE_SUFFIX[irnd(0, S.UNIQUE_SUFFIX.length - 1)] + S.MONSTERS[e.type].name;
      e.maxHp = e.hp = Math.round(e.maxHp * 2.2);
      e.dmg *= 1.25; e.xp *= 2.5; e.def *= 1.3;
      e.scale = (e.scale || 1) * 1.3;
      if (e.affixes.indexOf('fire') < 0) e.affixes.push('fire');
    } else {
      e.name = '煉獄' + S.MONSTERS[e.type].name;
      e.maxHp = e.hp = Math.round(e.maxHp * 1.6);
      e.dmg *= 1.2; e.xp *= 2;
    }
    e.awake = true;
    return e;
  };

  // 找一個離英雄 lo~hi 格、走得到的空地
  function spotNear(L, lo, hi) {
    var me = G.me;
    for (var t = 0; t < 60; t++) {
      var a = Math.random() * 6.283, d = rnd(lo, hi), x = Math.floor(me.x + Math.cos(a) * d), y = Math.floor(me.y + Math.sin(a) * d);
      if (x < 2 || y < 2 || x >= L.w - 2 || y >= L.h - 2) continue;
      var ok = true;
      for (var dy = -1; dy <= 1 && ok; dy++) for (var dx = -1; dx <= 1; dx++) if (L.solid(x + dx, y + dy)) { ok = false; break; }
      if (!ok) continue;
      var F = L.flow, fx = x - (F ? F.ox : 0), fy = y - (F ? F.oy : 0);   // 走得到、而且不用繞太遠 (懸崖另一邊不算)
      if (!F || fx < 0 || fy < 0 || fx >= F.size || fy >= F.size) continue;
      var fd = F.d[fy * F.size + fx];
      if (fd < 0 || fd > hi * 1.8) continue;
      return { x: x + 0.5, y: y + 0.5 };
    }
    return null;
  }
  function mobType(L) { var m = L.theme.mobs; return m[irnd(0, m.length - 1)]; }
  function burst(p, color, r) { S.fx({ kind: 'ring', x: p.x, y: p.y, r: r || 1.4, color: color, dur: 0.6 }); }

  function ambush(L) {
    var p = spotNear(L, 7, 11);
    if (!p) return false;
    var type = mobType(L), uniq = Math.random() < 0.4;
    if (uniq) {
      var lead = S.spawnMonster(L, type, p.x, p.y, { elite: 'unique' });
      lead.awake = true;
      for (var i = 0; i < irnd(3, 4); i++) S.spawnMonster(L, type, p.x + rnd(-1, 1), p.y + rnd(-1, 1), { minionOf: lead }).awake = true;
      G.msg(lead.name + ' 帶著手下殺過來了！', '#d8a040');
    } else {
      var n = irnd(3, 5), name = '';
      for (var j = 0; j < n; j++) { var c = S.spawnMonster(L, type, p.x + rnd(-1, 1), p.y + rnd(-1, 1), { elite: 'champion' }); c.awake = true; name = c.name; }
      G.msg('一群' + name + '出現了！', '#8090ff');
    }
    burst(p, uniq ? '#d8a040' : '#8090ff', 1.6);
    S.sound('bossAlert', G.me);
    return true;
  }

  function openRift(L) {
    var p = spotNear(L, 6, 9);
    if (!p) return false;
    L.rifts = L.rifts || [];
    var rift = { x: p.x, y: p.y, t: 0, open: 2.2, lord: null, closing: 0 };
    L.rifts.push(rift);
    L.infernoN = (L.infernoN || 0) + 1;
    G.msg('大地裂開了…… 煉獄裂隙出現！', '#ff5030');
    S.sound('tac_thunder', G.me);
    return true;
  }
  function riftSpawn(L, rift) {
    var type = mobType(L);
    var lord = S.spawnMonster(L, type, rift.x, rift.y, { elite: 'unique', lvBonus: 2 });
    S.makeInferno(L, lord, true);
    rift.lord = lord;
    for (var i = 0; i < 2 + L.diff; i++) {
      var m = S.spawnMonster(L, mobType(L), rift.x + rnd(-1.2, 1.2), rift.y + rnd(-1.2, 1.2), {});
      if (L.solid(m.x, m.y)) { m.x = rift.x; m.y = rift.y; }
      S.makeInferno(L, m, false);
    }
    burst(rift, '#ff5020', 2.4);
    S.sound('bossAlert', G.me);
    G.msg(lord.name + ' 從煉獄爬了出來！', '#ff5030');
  }

  // 每一幀
  S.Events = {
    update: function (L, dt) {
      var me = G.me;
      if (L.town || !me || me.dead) return;
      if (L.evT == null) L.evT = rnd(45, 80);
      // 只有在移動或戰鬥時計時 (站著發呆不會一直冒)
      L.evT -= dt;
      if (L.evT <= 0) {
        var live = L.ents.filter(function (e) { return e.kind === 'mon' && !e.dead && (e.champion || e.unique || e.inferno) && e.awake; }).length;
        if (live >= 4 || G.hero.lvl < 5) L.evT = 10;
        else {
          var pInf = (L.infernoN || 0) >= 2 || L.mlvl < 3 || G.hero.lvl < 10 ? 0 : 0.3 + 0.1 * L.diff + (L.outdoor ? 0 : 0.05);
          var done = Math.random() < pInf ? openRift(L) : ambush(L);
          L.evT = done ? rnd(55, 100) : 8;
        }
      }
      // 裂隙
      (L.rifts || []).forEach(function (r) {
        r.t += dt;
        if (!r.lord && r.t >= r.open) riftSpawn(L, r);
        if (r.lord && r.lord.dead && !r.closing) { r.closing = r.t; G.msg('煉獄裂隙關閉了。', '#ffb070'); }
      });
      if (L.rifts) L.rifts = L.rifts.filter(function (r) { return !r.closing || r.t - r.closing < 1.5; });
      // 煉獄魔物：身邊的灼燒光環、半血狂暴
      L.infT = (L.infT || 0) - dt;
      var tick = L.infT <= 0;
      if (tick) L.infT = 0.5;
      for (var i = 0; i < L.ents.length; i++) {
        var e = L.ents[i];
        if (!e.inferno || e.dead || e.kind !== 'mon') continue;
        if (tick && e.inferno === 2 && dist(e, me) < 1.8) S.hit(e, me, { fire: e.dmg * 0.18 }, {});
        if (e.inferno === 2 && !e.enraged && e.hp < e.maxHp * 0.5) {
          e.enraged = 1; e.speed *= 1.3; e.dmg *= 1.2; e.atkRate *= 0.8;
          G.msg(e.name + ' 狂暴了！', '#ff5030');
          burst(e, '#ff7020', 2.2);
          for (var k = 0; k < 2; k++) {
            var m = S.spawnMonster(L, e.type, e.x + rnd(-1, 1), e.y + rnd(-1, 1), {});
            if (L.solid(m.x, m.y)) { m.x = e.x; m.y = e.y; }
            S.makeInferno(L, m, false);
          }
        }
      }
    },
    force: function (L, kind) { return kind === 'rift' ? openRift(L) : ambush(L); },   // 測試用
    // 煉獄魔物死亡：火焰爆發 + 掉寶
    onKill: function (t) {
      if (!t.inferno) return;
      burst(t, '#ff6020', t.inferno === 2 ? 2.6 : 1.4);
      if (t.inferno === 2) G.msg('擊敗了 ' + t.name + '！', '#ffb070');
    },
    // 畫裂隙 (在地面、人物底下)
    draw: function (g, L, sx, sy, T, px) {
      (L.rifts || []).forEach(function (r) {
        var X = sx(r.x), Y = sy(r.y + 0.3), k = Math.min(1, r.t / r.open), w = T * 1.6 * k, h = T * 0.55 * k;
        if (r.closing) { var c = 1 - (r.t - r.closing) / 1.5; w *= c; h *= c; }
        if (w < 1) return;
        var pul = 0.85 + 0.15 * Math.sin(r.t * 6);
        g.fillStyle = 'rgba(255,90,20,' + (0.25 * pul) + ')';
        g.beginPath(); g.ellipse(X, Y, w * 1.35, h * 1.5, 0, 0, 6.283); g.fill();
        g.fillStyle = '#b02810'; g.beginPath(); g.ellipse(X, Y, w, h, 0, 0, 6.283); g.fill();
        g.fillStyle = '#e06018'; g.beginPath(); g.ellipse(X, Y, w * 0.78, h * 0.72, 0, 0, 6.283); g.fill();
        g.fillStyle = '#2a0606'; g.beginPath(); g.ellipse(X, Y, w * 0.6, h * 0.5, 0, 0, 6.283); g.fill();
        // 地上的裂痕
        g.strokeStyle = '#c03810'; g.lineWidth = px;
        for (var i = 0; i < 6; i++) {
          var a = i * 1.047 + 0.3, x1 = X + Math.cos(a) * w, y1 = Y + Math.sin(a) * h, x2 = X + Math.cos(a + 0.2) * w * 1.6, y2 = Y + Math.sin(a + 0.2) * h * 1.8;
          g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
        }
        // 往上飄的火星 (橘紅色，不發白)
        for (var j = 0; j < 8; j++) {
          var s = (r.t * 0.7 + j / 8) % 1, ex = X + Math.sin(j * 2.3 + r.t * 2) * w * 0.6, ey = Y - s * T * 1.8;
          g.globalAlpha = 1 - s;
          g.fillStyle = j % 2 ? '#ff7020' : '#d03010';
          g.fillRect(ex - px, ey - px, px * 2, px * 2);
        }
        g.globalAlpha = 1;
      });
    },
    // 菁英 / 煉獄魔物腳下的光圈
    drawAura: function (g, e, X, GY, T, px, sc, time) {
      if (e.dead) return;
      if (e.inferno) {
        var pul = 0.8 + 0.2 * Math.sin(time * 5 + e.id);
        g.fillStyle = 'rgba(255,80,20,' + (e.inferno === 2 ? 0.32 : 0.2) * pul + ')';
        g.beginPath(); g.ellipse(X, GY, T * 0.55 * sc, T * 0.18 * sc, 0, 0, 6.283); g.fill();
        if (e.inferno === 2) {
          g.strokeStyle = 'rgba(255,110,30,' + 0.5 * pul + ')'; g.lineWidth = px;
          g.beginPath(); g.ellipse(X, GY, T * 1.8, T * 0.6, 0, 0, 6.283); g.stroke();   // 灼燒範圍
        }
        for (var j = 0; j < (e.inferno === 2 ? 6 : 3); j++) {
          var s = (time * 0.9 + j / 6 + e.id * 0.13) % 1, ex = X + Math.sin(j * 2.1 + time * 3 + e.id) * T * 0.3 * sc, ey = GY - s * T * 1.1 * sc;
          g.globalAlpha = (1 - s) * 0.9;
          g.fillStyle = j % 2 ? '#ff6a1a' : '#c82810';
          g.fillRect(ex - px * 0.75, ey - px * 0.75, px * 1.5, px * 1.5);
        }
        g.globalAlpha = 1;
      } else if (e.unique || e.champion) {
        g.strokeStyle = e.unique ? 'rgba(216,160,64,0.75)' : 'rgba(128,144,255,0.6)'; g.lineWidth = px;
        g.beginPath(); g.ellipse(X, GY, T * 0.42 * sc, T * 0.14 * sc, 0, 0, 6.283); g.stroke();
      }
    }
  };
})(window.Sango);

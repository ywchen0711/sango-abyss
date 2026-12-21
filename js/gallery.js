/*
 * 美術圖鑑：職業角色、召喚物、怪物 (依地區)、首領、菁英、裝備、詞綴、道具與地圖物件、地區
 * 圖都是遊戲裡真正用的 (sprites.js 的像素圖、icons.js 的物品圖示、tiles.js 烘焙的地圖)
 */
(function (S) {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var anims = [];          // 會動的角色卡
  var AI = { melee: '近戰', charger: '衝鋒', ranged: '射手', caster: '法師' };
  var ELEM = { phys: '物理', fire: '火焰', cold: '冰冷', light: '閃電', poison: '毒素', magic: '魔法' };

  function cv(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d'); g.imageSmoothingEnabled = false; return c; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  // ---- 會動的角色：走路 → 攻擊 → 站著 ----
  function actor(sprite, pal, opt) {
    opt = opt || {};
    var size = opt.size || 96, c = cv(size, size);
    anims.push({ c: c, sprite: sprite, pal: pal, hero: opt.hero, still: opt.still, kind: opt.kind || 'melee', color: opt.color || '#f0d070', scale: opt.scale || 1, off: Math.random() * 3 });
    return c;
  }
  function drawActor(a, t) {
    var c = a.c, g = c.getContext('2d'), W = c.width, H = c.height;
    g.clearRect(0, 0, W, H);
    var cyc = (t + a.off) % 3, unit = W / 24, sc = Math.min(1.5, a.scale), size = 16 * unit * sc * 0.9;
    var frame = 0, dx = 0, dy = 0, atk = -1;
    if (a.still) cyc = 2.5;
    if (cyc < 1.4) { frame = Math.floor(cyc * 4) % 2; dy = frame ? -unit : 0; }
    else if (cyc < 1.85) { atk = (cyc - 1.4) / 0.45; }
    var img = a.hero ? S.dollImg(a.hero, frame, atk >= 0 ? { kind: a.kind, p: atk } : null) : S.spriteImg(a.sprite, a.pal, frame, false);
    if (a.hero) size *= S.DOLL.CW / 16;
    var GY = H * 0.84, X = W / 2;
    if (atk >= 0) {
      if (a.kind === 'melee') { dx = atk < 0.35 ? -atk / 0.35 * 1.5 : (1 - (atk - 0.35) / 0.65) * 4; dy = atk < 0.35 ? -atk / 0.35 : 0; }
      else if (a.kind === 'ranged') dx = atk < 0.3 ? 0 : -(1 - (atk - 0.3) / 0.7) * 2;
      else dy = -Math.sin(atk * Math.PI) * 2.5;
      dx *= unit * sc; dy *= unit * sc;
    }
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.ellipse(X, GY, size * 0.3, size * 0.09, 0, 0, 6.283); g.fill();
    g.imageSmoothingEnabled = false;
    g.drawImage(img, X - size / 2 + dx, GY - size * (img.foot || 1) + dy, size, size);
    if (atk > 0.3 && a.kind === 'melee' && !(a.hero && img.hasWeapon)) {
      var q = (atk - 0.3) / 0.7;
      g.globalAlpha = (1 - q * q) * 0.9; g.strokeStyle = '#e8d8b0'; g.lineWidth = unit * 2.5;
      g.beginPath(); g.arc(X + size * 0.25, GY - size * 0.45, size * 0.55, -1.3, -1.3 + 2.3 * Math.min(1, q * 1.6)); g.stroke(); g.globalAlpha = 1;
    }
    if (atk >= 0 && a.kind === 'cast') {
      g.fillStyle = a.color;
      for (var k = 0; k < 4; k++) { var ang = atk * 6 + k * 1.57, rr = size * (0.2 + 0.15 * atk); g.fillRect(X + size * 0.25 + Math.cos(ang) * rr - unit, GY - size * 0.75 + Math.sin(ang) * rr * 0.6 - unit, unit * 2, unit * 2); }
    }
    if (atk >= 0 && a.kind === 'ranged') { g.fillStyle = '#d8c8a0'; var ax = X + size * 0.3 + atk * W * 0.5; g.fillRect(ax, GY - size * 0.5, unit * 5, unit); }
  }
  function loop(t) { anims.forEach(function (a) { if (a.c.isConnected) drawActor(a, t / 1000); }); requestAnimationFrame(loop); }

  // 假的主角：gear = { weapon: [kind, tier], armor, helm, offhand, gloves, boots: tier }
  function dollHero(cls, gear) {
    var eq = {};
    Object.keys(gear || {}).forEach(function (s) {
      var v = gear[s]; if (v == null || v < 0) return;
      if (s === 'weapon') eq.weapon = { slot: 'weapon', kind: v[0], base: S.WEAPONS[v[0]].names[v[1]], q: v[2] || 'normal' };
      else eq[s] = { slot: s, base: S.ARMORS[s].names[v], q: 'normal' };
    });
    return { cls: cls, equip: eq };
  }
  function dollActor(cls, gear, opt) { opt = opt || {}; opt.hero = dollHero(cls, gear); return actor(null, null, opt); }
  function heroPal(k) { return S.mergePal(S.SIDE_PALETTES[0], S.CLASSES[k].pal); }
  function weaponKind(w) { return S.WEAPONS[w] && S.WEAPONS[w].ranged ? 'ranged' : S.WEAPONS[w] && S.WEAPONS[w].caster ? 'cast' : 'melee'; }
  function card(canvas, html, cls) {
    var d = document.createElement('div'); d.className = 'card' + (cls ? ' ' + cls : '');
    d.appendChild(canvas); var t = document.createElement('div'); t.innerHTML = html; d.appendChild(t); return d;
  }
  function section(title, sub, grid) {
    var m = $('main'), h = document.createElement('h2'); h.innerHTML = title + (sub ? '　<small>' + sub + '</small>' : ''); m.appendChild(h);
    var gd = document.createElement('div'); gd.className = 'grid' + (grid ? ' ' + grid : ''); m.appendChild(gd); return gd;
  }

  // ======================= 分頁 =======================
  var TABS = {
    classes: ['職業角色', function () {
      var gd = section('十二種職業', '每個職業 20 棵技能樹、100 個技能。圖會循環播放走路與攻擊動作', 'cls');
      S.CLASS_KEYS.forEach(function (k) {
        var C = S.CLASSES[k], w = S.WEAPONS[C.weapon];
        var a = ['力量', '敏捷', '體力', '精力'].map(function (n, i) { return n + ' ' + C.attr[i]; }).join('　');
        gd.appendChild(card(dollActor(k, { weapon: [C.weapon, 0] }, { kind: weaponKind(C.weapon), size: 112 }),
          '<b>' + C.name + '</b><div class="t">' + a + '<br>慣用武器：' + w.names[0] + '類</div><div class="d">' + esc(C.desc) + '</div>' +
          '<div>' + C.trees.map(function (t) { return '<span class="tag">' + t + '</span>'; }).join('') + '</div>'));
      });
      var g2 = section('召喚物', '召喚、統御、機關類技能叫出來的夥伴');
      Object.keys(S.MINIONS).forEach(function (k) {
        var m = S.MINIONS[k];
        g2.appendChild(card(actor(m.sprite, m.pal || null, { kind: m.ai === 'caster' ? 'cast' : m.ai === 'ranged' ? 'ranged' : 'melee', color: S.ELEM_COLOR[m.elem || 'magic'], scale: m.scale }),
          '<b>' + m.name + '</b><div class="t">' + (AI[m.ai] || m.ai) + '　生命 ×' + m.hp + '　傷害 ×' + m.dmg + (m.elem ? '<br>' + ELEM[m.elem] : '') + '</div>'));
      });
    }],
    monsters: ['怪物', function () {
      var used = {};
      S.THEMES.forEach(function (th, i) {
        var gd = section(th.name, '第 ' + (i * 5 + 1) + '–' + (i * 5 + 5) + ' 層　每 5 層的最後一層有首領', 'wide');
        th.mobs.forEach(function (k) { used[k] = 1; gd.appendChild(monCard(k, S.MONSTERS[k])); });
        var b = th.boss;
        gd.appendChild(card(actor(b.sprite, b.pal, { kind: b.ai === 'caster' ? 'cast' : 'melee', color: S.ELEM_COLOR[b.elem || 'phys'], scale: b.scale || 1.4, size: 112 }),
          '<b style="color:#f0a040">' + b.name + '</b><div class="t">首領・第 ' + (i * 5 + 5) + ' 層<br>' + (AI[b.ai] || b.ai) + (b.elem ? '・' + ELEM[b.elem] : '') + '<br>生命 ×' + b.hp + '　傷害 ×' + b.dmg + '</div>', 'boss'));
      });
      var rest = Object.keys(S.MONSTERS).filter(function (k) { return !used[k]; });
      if (rest.length) { var g3 = section('其他怪物', '出現在各地區的混合怪群'); rest.forEach(function (k) { g3.appendChild(monCard(k, S.MONSTERS[k])); }); }
      if (S.Titan) {
        var gt = section('超巨型巨獸', '身體就是地形，能打的是伸出來的頭、腳、手、觸手；第 2–6 章野外第 3 區的「巨獸」洞口', 'wide');
        S.Titan.ORDER.forEach(function (k) {
          var D = S.Titan.DEFS[k], c = S.Titan.preview(k), v = document.createElement('canvas');
          v.width = 340; v.height = Math.round(340 * c.height / c.width); var vg = v.getContext('2d'); vg.imageSmoothingEnabled = false; vg.drawImage(c, 0, 0, v.width, v.height);
          v.style.width = '340px'; v.style.height = 'auto';
          var cd = card(v, '<b style="color:#f0a040">' + D.name + '</b><div class="t">' + S.AREAS[120 + D.act].name + '・' + S.THEMES[D.act].name + '<br>部位：' + D.parts.map(function (P) { return P.name; }).filter(function (n, i, a) { return a.indexOf(n) === i; }).join('、') + '</div><div class="d">' + D.desc + '</div>', 'boss');
          cd.style.flexDirection = 'column'; cd.style.maxWidth = '360px'; gt.appendChild(cd);
        });
      }
      var g4 = section('菁英怪', '藍色名字是勇猛怪 (一群)，金色名字是頭目 (帶 2–3 個詞綴與跟班)', 'wide');
      var ex = S.MONSTERS[S.THEMES[2].mobs[0]];
      g4.appendChild(card(actor(ex.sprite, ex.pal, { size: 96 }), '<b style="color:#7080ff">勇猛的 ' + ex.name + '</b><div class="t">生命、傷害提高，成群出現</div>'));
      g4.appendChild(card(actor(ex.sprite, ex.pal, { size: 96, scale: 1.2 }), '<b style="color:#d8a040">' + S.UNIQUE_PREFIX[0] + S.UNIQUE_SUFFIX[0] + ' ' + ex.name + '</b><div class="t">頭目・名字隨機組合</div>' +
        '<div>' + Object.keys(S.ELITE_AFFIXES).map(function (k) { return '<span class="tag">' + S.ELITE_AFFIXES[k].name + '</span>'; }).join('') + '</div>'));
      var g5 = section('隨機事件', '在野外與地城裡走動時不定時發生：菁英伏擊，或是煉獄裂隙打開', 'wide');
      g5.appendChild(card(actor(ex.sprite, S.infernoPal(ex.sprite, ex.pal), { size: 96 }), '<b style="color:#ff6a30">煉獄' + ex.name + '</b><div class="t">跟著煉獄魔物從裂隙爬出來</div>'));
      g5.appendChild(card(actor(ex.sprite, S.infernoPal(ex.sprite, ex.pal), { size: 112, scale: 1.4, kind: 'melee', color: '#ff6a20' }), '<b style="color:#ff6a30">煉獄・' + S.UNIQUE_PREFIX[9] + S.UNIQUE_SUFFIX[9] + ex.name + '</b><div class="t">全身燃燒，靠近會被灼燒<br>半血時狂暴，再叫出兩隻煉獄怪<br>必掉稀有，常掉傳奇；打倒後裂隙才關閉</div>'));
      var bs = S.THEMES[4] && S.MONSTERS[S.THEMES[4].mobs[1]];
      if (bs) g5.appendChild(card(actor(bs.sprite, S.infernoPal(bs.sprite, bs.pal), { size: 112, scale: 1.4, kind: 'melee', color: '#ff6a20' }), '<b style="color:#ff6a30">煉獄・' + S.UNIQUE_PREFIX[3] + S.UNIQUE_SUFFIX[4] + bs.name + '</b><div class="t">每種怪物都可能變成煉獄魔物</div>'));
    }],
    gear: ['裝備', function () {
      var gd = section('武器', '每種有 4 階底材：青銅/木 → 鐵 → 鋼 → 金。寶石顏色代表品質', 'wide');
      S.WEAPON_KEYS.forEach(function (k) {
        var W = S.WEAPONS[k];
        gd.appendChild(tierCard(W.names.map(function (n) { return { slot: 'weapon', kind: k, base: n, q: 'normal' }; }),
          '傷害 ×' + W.dmg + '　攻速 ×' + W.spd + (W.ranged ? '　遠程' : '') + (W.caster ? '　法杖' : '')));
      });
      var g2 = section('防具與飾品', '頭盔、鎧甲、手套、靴子的低階是布和皮', 'wide');
      Object.keys(S.ARMORS).forEach(function (s) {
        var A = S.ARMORS[s];
        g2.appendChild(tierCard(A.names.map(function (n) { return { slot: s, base: n, q: 'normal' }; }),
          S.SLOTS[s] + (A.def ? '　防禦 ×' + A.def : '') + (A.block ? '　格擋 ' + A.block + '%' : '')));
      });
      var g3 = section('品質', '五種品質 (實際掉落的例子，每次打開都不一樣)', 'cls');
      ['normal', 'magic', 'rare', 'set', 'unique'].forEach(function (q, i) {
        var it = S.makeItem(30, q, { slot: i % 2 ? 'armor' : 'weapon', kind: 'sword' });
        var c = cv(64, 64); c.getContext('2d').imageSmoothingEnabled = false; c.getContext('2d').drawImage(S.itemIconCanvas(it), 0, 0, 64, 64);
        g3.appendChild(card(c, '<div class="tt">' + S.itemTooltip(it) + '</div>'));
      });
      if (S.Legend) {
        var gl = section('暗金裝備範例', '每件暗金都依照掉落它的怪物產生（可以在遊戲裡開啟 AI 由 WebLLM 設計）。重新整理會看到不同的', 'wide');
        var mons = ['wolf', 'iceBear', 'ghost', 'scorpion', 'demonMage', 'warElephant', 'snake', 'fireTiger'];
        mons.forEach(function (type, i) {
          var M = S.MONSTERS[type], th = S.THEMES.filter(function (t) { return t.mobs.indexOf(type) >= 0; })[0] || S.THEMES[0];
          var it = S.Legend.create(10 + i * 9, { ctx: { mon: (i % 3 === 1 ? '勇猛的 ' : '') + M.name, type: type, elem: M.elem, ai: M.ai, poison: M.poison, area: th.name, theme: th.name, affixes: [] } });
          var c = cv(56, 56), g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(S.itemIconCanvas(it), 4, 4, 48, 48);
          gl.appendChild(card(c, '<div class="tt">' + S.itemTooltip(it) + '</div>'));
        });
      }
      function icon(it) { var c = cv(56, 56), g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(S.itemIconCanvas(it), 4, 4, 48, 48); return c; }
      if (S.FIXED_UNIQUES) {
        var gf = section('傳世名器 (' + S.FIXED_UNIQUES.length + ' 件)', '手工設計的傳奇，數值隨物品等級成長；掉落機率很低 (約 0.12%，傳奇的一半是名器)', 'wide');
        S.FIXED_UNIQUES.forEach(function (U) { var it = S.makeFixedUnique(Math.max(30, U.min), { id: U.id }); gf.appendChild(card(icon(it), '<div class="tt">' + S.itemTooltip(it) + '</div>')); });
      }
      if (S.SETS) S.SET_KEYS.forEach(function (id) {
        var D = S.SETS[id], gs = section('套裝：' + D.name, D.pieces.length + ' 件。最低物品等級 ' + D.min + '，掉落機率約 0.15%', 'wide');
        D.pieces.forEach(function (p, i) { var it = S.makeSetItem(30, { set: id, piece: i }); gs.appendChild(card(icon(it), '<div class="tt">' + S.itemTooltip(it) + '</div>')); });
      });
    }],
    runes: ['符文', function () {
      if (!S.RUNES) return;
      function icon(it) { var c = cv(48, 48), g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(S.itemIconCanvas(it), 0, 0, 48, 48); return c; }
      var gr = section('符石 (30 種)', '鑲在武器、防具各有不同效果。越後面越稀有，怪物等級太低不會掉', 'wide');
      S.RUNES.forEach(function (r) { var it = S.makeRune(r.i); gr.appendChild(card(icon(it), '<div class="tt">' + S.itemTooltip(it) + '</div>')); });
      var gb = section('有孔的白色底材', '白色裝備約 30% 帶孔 (武器、鎧甲最多 5 孔，盾 4 孔，頭盔 3 孔)；營地商人也會賣', 'wide');
      ['weapon', 'armor', 'helm', 'offhand'].forEach(function (slot, i) { var it = S.makeItem(30, 'normal', { slot: slot, plain: 1, kind: slot === 'weapon' ? 'sword' : undefined }); it.sockets = 2 + i % 3; it.runes = []; gb.appendChild(card(icon(it), '<div class="tt">' + S.itemTooltip(it) + '</div>')); });
      var byType = {};
      S.RUNEWORDS.forEach(function (W) { (byType[W.type] = byType[W.type] || []).push(W); });
      Object.keys(S.RW_TYPES).forEach(function (t) {
        if (!byType[t]) return;
        var g = section('符文之語：' + S.RW_TYPES[t] + '（' + byType[t].length + '）', '照順序把符石鑲滿剛好孔數的白色' + S.RW_TYPES[t], 'wide');
        byType[t].sort(function (a, b) { return a.lvl - b.lvl; }).forEach(function (W) { var d = document.createElement('div'); d.className = 'card'; d.innerHTML = '<div class="tt">' + S.rwTooltip(W) + '</div>'; g.appendChild(d); });
      });
    }],
    affixes: ['詞綴', function () {
      var m = $('main');
      [['前綴', S.PREFIXES], ['中綴（材質）', S.INFIXES], ['後綴', S.SUFFIXES]].forEach(function (p) {
        m.insertAdjacentHTML('beforeend', '<h2>' + p[0] + '　<small>名稱、需要的物品等級、數值範圍</small></h2>');
        var tb = '<table><tr><th>屬性</th><th>等級</th></tr>';
        Object.keys(p[1]).forEach(function (k) {
          var d = p[1][k];
          tb += '<tr><td>' + (S.STAT_NAMES[d.k || k] || (k === 'skillsClass' ? '職業技能等級' : k)) + '</td><td>' + d.tiers.map(function (t) { return '<span class="tag">' + t[0] + '　' + t[1] + ' 級　' + t[2] + '–' + t[3] + '</span>'; }).join('') + '</td></tr>';
        });
        m.insertAdjacentHTML('beforeend', tb + '</table>');
      });
      // 特殊底材：只在某些區域掉
      var AN = function (key) { return key[0] === 'w' ? (S.Relief ? S.Relief.WORLD[+key.slice(1)].name : key) : S.THEMES[+key.slice(1)].name; };
      var tb2 = '<h2>特殊底材　<small>只在指定區域掉落（那裡掉的裝備 12% 是它），更容易爆出高數值，自帶一條數值</small></h2><table><tr><th>底材</th><th>掉落區域</th><th>自帶</th></tr>';
      S.SPECIAL_BASES.forEach(function (b) {
        var nm = b.kind ? S.WEAPONS[b.kind].names[3] : S.ARMORS[b.slot].names[3];
        tb2 += '<tr><td>' + nm + '</td><td>' + b.at.map(AN).join('、') + '</td><td>' + (S.STAT_NAMES[b.imp[0]] || b.imp[0]) + ' ' + b.imp[1] + '–' + b.imp[2] + '</td></tr>';
      });
      m.insertAdjacentHTML('beforeend', tb2 + '</table><p class="hint">所有底材都一樣強：強弱只看掉落區域的難度（物品等級＝需求等級的依據）和骰出來的運氣。每一項數值（基礎傷害、防禦、前綴、中綴、後綴）都各自有很小的機率爆到終關的水準。</p>');
    }],
    items: ['道具', function () {
      var gd = section('消耗品', '');
      [[{ potion: 'hp' }, '生命藥水', '回復 40% 生命（Q）'], [{ potion: 'mp' }, '法力藥水', '回復 40% 法力（E）'], [{ gold: 1 }, '金幣', '撿起來自動收下']].forEach(function (p) {
        var c = cv(64, 64); c.getContext('2d').imageSmoothingEnabled = false; c.getContext('2d').drawImage(S.itemIconCanvas(p[0]), 0, 0, 64, 64);
        gd.appendChild(card(c, '<b>' + p[1] + '</b><div class="t">' + p[2] + '</div>'));
      });
      var g2 = section('地圖物件', '');
      [[{ kind: 'chest' }, '寶箱', '打開掉出 1–2 件物品與金幣'], [{ kind: 'chest', rare: 1 }, '華麗寶箱', '掉出 3 件，品質較好'], [{ kind: 'chest', open: 1 }, '打開的寶箱', ''],
       [{ kind: 'waypoint' }, '傳送點', '每層起點；可以傳送到去過的樓層'], [{ kind: 'portal', town: true }, '傳送門', '按 R 打開，回到營地再傳送回來'], [{ kind: 'exit' }, '往下一層', '每層最遠的地方'],
       [{ kind: 'npc', chest: 1 }, '倉庫', '營地裡存放物品']].forEach(function (p) { g2.appendChild(card(objCanvas(p[0]), '<b>' + p[1] + '</b><div class="t">' + p[2] + '</div>')); });
      var g3 = section('神殿', '每層隨機出現，碰一下獲得效果');
      Object.keys(S.SHRINES).forEach(function (k) { var sh = S.SHRINES[k]; g3.appendChild(card(objCanvas({ kind: 'shrine', shrine: k }), '<b style="color:' + sh.color + '">' + sh.name + '</b><div class="t">' + sh.desc + (sh.dur ? '（' + sh.dur + ' 秒）' : '') + '</div>')); });
    }],
    doll: ['紙娃娃', function () {
      var g1 = section('武器', '換武器時手上的武器跟攻擊動作會一起換（第 4 階）');
      var who = { sword: 'guardian', axe: 'berserker', mace: 'monk', spear: 'lancer', staff: 'elementalist', wand: 'necro', claw: 'assassin', bow: 'ranger', crossbow: 'engineer' };
      S.WEAPON_KEYS.forEach(function (k) {
        var W = S.WEAPONS[k], kinds = W.ranged ? ['ranged', 'melee'] : W.caster ? ['cast', 'melee'] : ['melee'];
        kinds.forEach(function (kd) {
          g1.appendChild(card(dollActor(who[k], { weapon: [k, 3], armor: 2, helm: 1, gloves: 1, boots: 1 }, { kind: kd }),
            '<b>' + W.names[3] + '</b><div class="t">' + { melee: '近戰揮擊', ranged: '射擊', cast: '施法' }[kd] + '</div>'));
        });
      });
      var g0 = section('武器的四個階級', '刀身、握柄的材質會隨階級改變', 'tier4');
      S.WEAPON_KEYS.forEach(function (k) {
        var d = document.createElement('div'); d.className = 'card'; d.style.flexDirection = 'column';
        var row = document.createElement('div'); row.className = 'tiers';
        [0, 1, 2, 3].forEach(function (t) { var cell = document.createElement('div'); cell.appendChild(dollActor(who[k], { weapon: [k, t] }, { still: 1, size: 72 })); cell.insertAdjacentHTML('beforeend', S.WEAPONS[k].names[t]); row.appendChild(cell); });
        d.appendChild(row); g0.appendChild(d);
      });
      [['armor', '鎧甲', '衣服的顏色'], ['helm', '頭盔', '頭上的樣子'], ['offhand', '盾牌', '拿在身前'], ['gloves', '手套', '手的顏色'], ['boots', '靴子', '腳的顏色']].forEach(function (s) {
        var g2 = section(s[1], s[2], 'tier4');
        var d = document.createElement('div'); d.className = 'card'; d.style.flexDirection = 'column';
        var row = document.createElement('div'); row.className = 'tiers';
        [-1, 0, 1, 2, 3].forEach(function (t) { var gear = { weapon: ['sword', 1] }; gear[s[0]] = t; var cell = document.createElement('div'); cell.appendChild(dollActor('guardian', gear, { still: 1, size: 72 })); cell.insertAdjacentHTML('beforeend', t < 0 ? '沒穿' : S.ARMORS[s[0]].names[t]); row.appendChild(cell); });
        d.appendChild(row); g2.appendChild(d);
      });
      var g4 = section('各職業穿同一套裝備', '明光鎧 + 紫金冠 + 金絲手套 + 踏雲靴');
      S.CLASS_KEYS.forEach(function (k) { g4.appendChild(card(dollActor(k, { weapon: [S.CLASSES[k].weapon, 2], armor: 3, helm: 3, gloves: 3, boots: 3 }, { kind: weaponKind(S.CLASSES[k].weapon) }), '<b>' + S.CLASSES[k].name + '</b>')); });
    }],
    regions: ['地區', function () {
      var gd = section('地區', '六個地區與營地 (每次產生的地圖都不一樣)', 'wide');
      var list = [['營地', null]].concat(S.THEMES.map(function (t, i) { return [t.name, i * 5 + 1]; }));
      list.forEach(function (r, n) {
        var div = document.createElement('div'); div.className = 'region';
        div.innerHTML = '<b>' + r[0] + '</b>' + (r[1] ? ' <small class="note">第 ' + r[1] + '–' + (r[1] + 4) + ' 層</small>' : '');
        gd.appendChild(div);
        setTimeout(function () {   // 一張一張烘焙，避免一次卡住
          var L = r[1] ? S.makeArea(r[1], 0, 1234 + n) : S.makeTown();
          var bake = S.bakeLevel(L), w = 28, h = 16;
          var x0 = Math.max(0, Math.min(L.w - w, Math.round(L.start.x - w / 2))), y0 = Math.max(0, Math.min(L.h - h, Math.round(L.start.y - h / 2)));
          var c = cv(w * 32, h * 32), g = c.getContext('2d'); g.imageSmoothingEnabled = false;
          g.drawImage(bake, x0 * 16, y0 * 16, w * 16, h * 16, 0, 0, c.width, c.height);
          L.objs.forEach(function (o) { var X = (o.x - x0) * 32, Y = (o.y - y0) * 32; if (X > -40 && Y > -40 && X < c.width + 40 && Y < c.height + 40) S.drawObj(g, o, X, Y, 32, 2, null); });
          div.appendChild(c);
        }, 60 * n);
      });
    }]
  };

  function monCard(k, m) {
    var spec = [];
    if (m.size) spec.push(m.size); if (m.poison && m.elem !== 'poison') spec.push('毒'); if (m.elem) spec.push(ELEM[m.elem]); if (m.leech) spec.push('吸血'); if (m.summon) spec.push('召喚');
    return card(actor(m.sprite, m.pal, { kind: m.ai === 'caster' ? 'cast' : m.ai === 'ranged' ? 'ranged' : 'melee', color: S.ELEM_COLOR[m.elem || 'magic'], scale: m.scale }),
      '<b>' + m.name + '</b><div class="t">' + (AI[m.ai] || m.ai) + '　速度 ' + m.speed + '<br>生命 ×' + m.hp + '　傷害 ×' + m.dmg + '</div>' + spec.map(function (s) { return '<span class="tag">' + s + '</span>'; }).join(''));
  }
  function tierCard(items, info) {
    var d = document.createElement('div'); d.className = 'card'; d.style.flexDirection = 'column';
    var row = document.createElement('div'); row.className = 'tiers';
    items.forEach(function (it, i) {
      var c = cv(56, 56), g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(S.itemIconCanvas(it), 4, 4, 48, 48);
      var cell = document.createElement('div'); cell.appendChild(c); cell.insertAdjacentHTML('beforeend', it.base + '<br><small class="note">' + ['第 1 階', '第 2 階', '第 3 階', '第 4 階'][i] + '</small>'); row.appendChild(cell);
    });
    d.appendChild(row); d.insertAdjacentHTML('beforeend', '<div class="t">' + info + '</div>');
    return d;
  }
  function objCanvas(o) {
    var c = cv(80, 80), g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    S.drawObj(g, o, 40, 52, 48, 3, null);
    return c;
  }

  function show(tab) {
    anims = [];
    $('main').innerHTML = '';
    [].forEach.call($('tabs').children, function (b) { b.classList.toggle('on', b.dataset.tab === tab); });
    TABS[tab][1]();
    history.replaceState(null, '', '#' + tab);
  }
  Object.keys(TABS).forEach(function (k) {
    var b = document.createElement('button'); b.dataset.tab = k; b.textContent = TABS[k][0];
    b.onclick = function () { show(k); }; $('tabs').appendChild(b);
  });
  show(TABS[location.hash.slice(1)] ? location.hash.slice(1) : 'classes');
  requestAnimationFrame(loop);
})(window.Sango);

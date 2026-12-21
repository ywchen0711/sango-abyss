/*
 * 巔峰等級：99 級之後經驗繼續累積，每一級所需經驗固定、等級沒有上限 (每個角色各自計算)
 *   每升一級 1 個巔峰點，分到四個分頁：攻擊、防禦、職業、尋寶；每項最多 50 點
 *   heroStats 會呼叫 Para.stats()，所以配裝顧問、配裝專家、自動練功都會算進去
 */
(function (S) {
  'use strict';
  var G = S.G;
  var P = S.Para = {};
  P.CAP = 50;
  P.need = function () { return Math.round(S.xpNeed(99) * 0.6); };

  // 職業分頁的「天性強化」：每點的效果 (n = 投入點數)
  P.CLASS = {
    berserker:    { name: '狂血強化', text: function (n) { return '殘血增傷上限 +' + n + '%'; } },
    guardian:     { name: '重甲強化', text: function (n) { return '防禦倍率 +' + (n / 100).toFixed(2) + '（×' + (2.5 + n / 100).toFixed(2) + '）'; } },
    ranger:       { name: '游擊強化', text: function (n) { return '閃避 +' + (n * 0.2).toFixed(1) + '%、移動 +' + (n * 0.4).toFixed(0) + '%'; } },
    elementalist: { name: '遁術強化', text: function (n) { return '瞬移冷卻 −' + n + '%、法術傷害 +' + (n * 0.5).toFixed(0) + '%'; } },
    necro:        { name: '亡者強化', text: function (n) { return '召喚物 +' + (n * 1.5).toFixed(0) + '%'; } },
    assassin:     { name: '影步強化', text: function (n) { return '閃現冷卻 −' + n + '%、閃避上限 +' + (n * 0.2).toFixed(0) + '%'; } },
    beastmaster:  { name: '獸群強化', text: function (n) { return '喚狼機率 +' + (n * 0.3).toFixed(0) + '%' + (n >= 50 ? '、靈狼最多 3 隻' : '（滿 50 點靈狼最多 3 隻）'); } },
    monk:         { name: '連拳強化', text: function (n) { return '攻速 +' + (n * 0.3).toFixed(0) + '%' + (n >= 25 ? '、掌風改成每第 3 擊' : '（25 點起掌風每第 3 擊）'); } },
    lancer:       { name: '鐵騎強化', text: function (n) { return '衝鋒加成 +' + n + '%、攻擊距離 +' + (n * 0.01).toFixed(2) + ' 格'; } },
    engineer:     { name: '機巧強化', text: function (n) { return '防禦倍率 +' + (n / 100).toFixed(2) + '、穿透 +' + (n * 0.3).toFixed(0) + '%'; } },
    qinshi:       { name: '樂律強化', text: function (n) { return '光環效果 +' + n + '%'; } },
    jianxian:     { name: '御劍強化', text: function (n) { return '移動 +' + (n * 0.5).toFixed(0) + '%、' + n + '% 機率一次放出兩把飛劍'; } }
  };
  function main(h) { return S.CLASSES[h.cls].main === 'dex' ? 'dex' : 'str'; }
  // [代碼, 名稱, 每點屬性]
  P.TABS = [
    { k: 'off', name: '攻擊', items: [['dmg', '傷害', { dmgPct: 2 }], ['crit', '致命一擊', { crit: 0.2 }], ['ias', '攻擊速度', { ias: 0.4 }], ['fcr', '施法速度', { fcr: 0.6 }]] },
    { k: 'def', name: '防禦', items: [['life', '生命', { lifePct: 0.5 }], ['armor', '防禦', { defPct: 2 }], ['res', '所有抗性', { resAll: 0.4 }], ['avoid', '格擋與閃避', { block: 0.15, dodge: 0.15 }]] },
    { k: 'cls', name: '職業', items: [['trait', null, null], ['main', '主屬性', null], ['vit', '體力', { vit: 1 }], ['minion', '召喚與光環', { minionPct: 1, auraPct: 0.6 }]] },
    { k: 'loot', name: '尋寶', items: [['mf', '找到魔法物品', { mf: 2 }], ['gf', '金幣掉落', { gf: 3 }], ['xp', '經驗', { xpPct: 0.4 }], ['mie', '滅天機率', null]] }
  ];
  P.ITEMS = {};
  P.TABS.forEach(function (t) { t.items.forEach(function (it) { P.ITEMS[it[0]] = { k: it[0], name: it[1], per: it[2], tab: t.k }; }); });
  P.itemName = function (h, k) { return k === 'trait' ? P.CLASS[h.cls].name : P.ITEMS[k].name; };

  P.of = function (h) {
    var p = h.para || (h.para = {});
    p.lvl = p.lvl || 0; p.xp = p.xp || 0; p.pts = p.pts || 0; p.alloc = p.alloc || {};
    return p;
  };
  P.n = function (h, k) { return h && h.para && h.para.alloc ? h.para.alloc[k] || 0 : 0; };
  P.spent = function (h) { var a = P.of(h).alloc, s = 0; for (var k in a) s += a[k]; return s; };

  // 經驗：99 級以後由 gainXp 轉過來
  P.gain = function (h, x) {
    var p = P.of(h), need = P.need(), up = 0;
    p.xp += Math.round(x);
    while (p.xp >= need) { p.xp -= need; p.lvl++; p.pts++; up++; }
    if (up && G.me) {
      S.fx({ kind: 'ring', x: G.me.x, y: G.me.y, r: 2.5, color: '#d0a0f0', dur: 0.8 });
      S.sound('levelup');
      G.msg('巔峰等級 ' + p.lvl + '！獲得 ' + up + ' 個巔峰點（P 打開巔峰）', '#d0a0f0');
    }
    return up;
  };

  // heroStats 呼叫：把巔峰點加進能力；回傳額外的倍率 / 上限
  P.stats = function (h, st, add, CAP) {
    var p = h.para; if (!p || !p.alloc) return null;
    var out = { defMul: 1, reach: 0 };
    Object.keys(p.alloc).forEach(function (k) {
      var n = Math.min(P.CAP, p.alloc[k] || 0), I = P.ITEMS[k]; if (!n || !I) return;
      if (I.per) { var o = {}; for (var s in I.per) o[s] = I.per[s] * n; add(st, o); }
      if (k === 'main') { var m = {}; m[main(h)] = n; add(st, m); }
    });
    var t = Math.min(P.CAP, p.alloc.trait || 0);
    if (t) switch (h.cls) {
      case 'guardian': out.defMul = (2.5 + t / 100) / 2.5; break;
      case 'ranger': add(st, { dodge: t * 0.2, frw: t * 0.4 }); break;
      case 'elementalist': add(st, { spellPct: t * 0.5 }); break;
      case 'necro': add(st, { minionPct: t * 1.5 }); break;
      case 'assassin': CAP.dodge = (CAP.dodge || 40) + t * 0.2; break;
      case 'monk': add(st, { ias: t * 0.3 }); break;
      case 'lancer': out.reach = t * 0.01; break;
      case 'engineer': out.defMul = (1.4 + t / 100) / 1.4; add(st, { pierce: t * 0.3 }); break;
      case 'qinshi': add(st, { auraPct: t }); break;
      case 'jianxian': add(st, { frw: t * 0.5 }); break;
    }
    return out;
  };
  P.trait = function () { return G.hero ? Math.min(P.CAP, P.n(G.hero, 'trait')) : 0; };

  P.add = function (h, k, n) {
    var p = P.of(h); if (!P.ITEMS[k]) return 0;
    n = Math.min(n || 1, p.pts, P.CAP - (p.alloc[k] || 0));
    if (n <= 0) return 0;
    p.alloc[k] = (p.alloc[k] || 0) + n; p.pts -= n;
    return n;
  };
  P.reset = function (h) { var p = P.of(h); p.pts += P.spent(h); p.alloc = {}; };

  // 自動分配：每一點都試一遍，挑讓配裝評分提升最多的 (尋寶模式也會考慮 MF)
  P.autoSpend = function (h, mode) {
    var p = P.of(h), A = S.Advisor, n = 0;
    if (!p.pts || !A) return 0;
    var keys = Object.keys(P.ITEMS);
    for (var guard = 0; p.pts > 0 && guard < 200; guard++) {
      var c0 = A.clone(h); c0.para = { lvl: p.lvl, xp: p.xp, pts: p.pts, alloc: Object.assign({}, p.alloc) };
      var base = A.evaluate(c0, mode).score, best = null, bv = -1;
      keys.forEach(function (k) {
        if ((p.alloc[k] || 0) >= P.CAP) return;
        var c = A.clone(h); c.para = { alloc: Object.assign({}, p.alloc) }; c.para.alloc[k] = (c.para.alloc[k] || 0) + 1;
        var v = A.evaluate(c, mode).score / base - 1;
        if (k === 'trait') v += 0.0004;                              // 評分算不到的天性效果 (閃現、衝鋒…) 稍微加分
        if (mode === 'mf' && (k === 'mf' || k === 'mie')) v += 0.002;
        if (v > bv) { bv = v; best = k; }
      });
      if (!best) break;
      P.add(h, best, 1); n++;
    }
    return n;
  };

  // ======================= 畫面 =======================
  function val(h, k) {
    var I = P.ITEMS[k], n = P.n(h, k);
    if (k === 'trait') return P.CLASS[h.cls].text(n);
    if (k === 'main') return (main(h) === 'dex' ? '敏捷' : '力量') + ' +' + n;
    if (k === 'mie') return '滅天機率 +' + n + '%（相對）';
    return Object.keys(I.per).map(function (s) { return S.statLine(s, Math.round(I.per[s] * n * 10) / 10, {}); }).join('、');
  }
  P.panel = function (h) {
    var p = P.of(h), on = h.lvl >= 99 || p.lvl > 0;
    var html = '<h2>巔峰等級　<small>' + (on ? '巔峰 ' + p.lvl + ' 級・剩餘 ' + p.pts + ' 點' : '99 級以後開啟') + '</small></h2>';
    if (!on) html += '<p class="hint">到 99 級之後經驗會繼續累積成巔峰等級：每一級需要的經驗固定（' + P.need().toLocaleString() + '），等級沒有上限，每升一級得到 1 個巔峰點。每項最多 ' + P.CAP + ' 點。</p>';
    else html += '<p class="para-xp">巔峰經驗 ' + p.xp.toLocaleString() + ' / ' + P.need().toLocaleString() + '</p>';
    html += '<div class="adv-act"><button data-para="auto"' + (p.pts ? '' : ' disabled') + '>自動分配（照配裝評分）</button><button data-para="reset"' + (P.spent(h) ? '' : ' disabled') + '>重置巔峰點</button><span class="hint">點一下 +1，Shift+點擊 +10</span></div>';
    html += '<div class="para-tabs">';
    P.TABS.forEach(function (t) {
      html += '<div class="para-tab"><h3>' + t.name + '</h3>';
      t.items.forEach(function (it) {
        var k = it[0], n = P.n(h, k), full = n >= P.CAP;
        html += '<div class="para-row' + (full ? ' full' : '') + '"><div><b>' + P.itemName(h, k) + '</b> <small>' + n + '/' + P.CAP + '</small><div class="para-val">' + val(h, k) + '</div></div>' +
                '<button class="small" data-para="add" data-k="' + k + '"' + (p.pts && !full ? '' : ' disabled') + '>+</button></div>';
      });
      html += '</div>';
    });
    return html + '</div>';
  };
  P.click = function (d, h, ev) {
    if (d.para === 'add') P.add(h, d.k, ev && ev.shiftKey ? 10 : 1);
    else if (d.para === 'auto') { var n = P.autoSpend(h, S.Advisor ? S.Advisor.mode : 'bal'); G.msg('自動分配了 ' + n + ' 個巔峰點', '#d0a0f0'); }
    else if (d.para === 'reset') { if (!confirm('把所有巔峰點退回來重新分配？')) return; P.reset(h); }
    G.refresh(); G.save();
  };
})(window.Sango);

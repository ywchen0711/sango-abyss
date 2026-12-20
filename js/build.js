/*
 * 連動加成 (像 D2 的 synergy) 與流派
 * ・連動：每個攻擊 / 召喚 / 光環技能都會從「指定的其他技能」拿到每點 +N% 的加成 (只算親手投的點數)
 *   同一棵樹的其他技能 +4%／點，另外再從別棵樹挑 1–2 個同元素、同類型的技能當連動來源
 * ・流派：兩棵樹各投到一定點數 → 開啟流派。入門 (兩樹各 ≥ 6、合計 ≥ 20)、大成 (各 ≥ 15、合計 ≥ 45)
 *   流派給屬性、觸發特效與特殊規則 (跟暗金裝備同一套效果系統)
 */
(function (S) {
  'use strict';
  var G = S.G;

  // ======================= 連動 =======================
  var FAM = { melee: 'weapon', spin: 'weapon', dash: 'weapon', shot: 'weapon', bolt: 'spell', nova: 'spell', area: 'spell', trap: 'trap',
              summon: 'summon', aura: 'aura', buff: 'buff', curse: 'curse', heal: 'heal', passive: 'passive' };
  function elemOf(sk) {
    if (typeof sk.elem === 'string') return sk.elem;
    if (sk.elem) return Object.keys(sk.elem)[0];
    if (sk.shot) return sk.shot.elem;
    if (sk.storm) return sk.storm.elem;
    if (sk.dps) return Object.keys(sk.dps)[0];
    return 'phys';
  }
  function fam(sk) {
    var f = FAM[sk.type];
    if (sk.type === 'buff' && sk.storm) f = 'spell';
    if (sk.type === 'dash' && sk.blink) f = 'move';
    if (sk.weapon && f === 'spell') f = 'weapon';
    return f;
  }
  S.skillElem = elemOf; S.skillFam = fam;
  function hash(s) { var x = 2166136261; for (var i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } return (x >>> 0) / 4294967296; }
  var DMG = { weapon: 1, spell: 1, trap: 1 };
  Object.keys(S.CLASS_SKILLS).forEach(function (cls) {
    var ids = S.CLASS_SKILLS[cls];
    ids.forEach(function (id) {
      var sk = S.SKILLS[id], f = fam(sk), e = elemOf(sk);
      sk.syn = [];
      if (!DMG[f] && f !== 'summon' && f !== 'aura' && f !== 'buff') return;
      // 同一棵樹
      ids.forEach(function (o) {
        var ok = S.SKILLS[o];
        if (o === id || ok.tree !== sk.tree || ok.type === 'passive') return;
        sk.syn.push({ id: o, pct: f === 'aura' || f === 'buff' ? 2 : 4 });
      });
      // 別棵樹：同元素、同類型的技能
      var cand = [];
      ids.forEach(function (o) {
        var ok = S.SKILLS[o], of = fam(ok), oe = elemOf(ok), sc = 0;
        if (ok.tree === sk.tree || ok.type === 'passive') return;
        if (DMG[f]) {
          if (!DMG[of]) return;
          if (e !== 'phys' && oe === e) sc += 3;
          else if (e === 'phys' && oe === 'phys' && of === f) sc += 2;
          else if (of === f) sc -= 2;            // 後備：同類型、不同元素
          else return;
          if (of === f) sc += 2;
        } else if (f === 'summon') {
          if (of === 'summon') sc += 3;
          else if (ok.stats && (ok.stats.minionPct || ok.party)) sc += 2;
          else return;
        } else {
          if (of !== f) return;
          sc += 2;
        }
        sc -= Math.abs(ok.tier - sk.tier) * 0.4;
        cand.push({ id: o, sc: sc + hash(id + o) * 0.9 });
      });
      cand.sort(function (a, b) { return b.sc - a.sc; });
      if (cand.length && cand[0].sc > 1.5) cand = cand.filter(function (c) { return c.sc > 1.5; });   // 有同元素的就不用後備
      var nCross = f === 'aura' || f === 'buff' ? 1 : 2, seenTree = {};
      cand.forEach(function (c) {
        var t = S.SKILLS[c.id].tree;
        if (nCross <= 0 || seenTree[t]) return;
        seenTree[t] = 1; nCross--;
        sk.syn.push({ id: c.id, pct: f === 'aura' || f === 'buff' ? 3 : c.sc >= 4.5 ? 8 : c.sc >= 1.5 ? 6 : 4 });
      });
    });
    // 反查：我會加成誰
    ids.forEach(function (id) { S.SKILLS[id].feeds = []; });
    ids.forEach(function (id) { S.SKILLS[id].syn.forEach(function (s) { S.SKILLS[s.id].feeds.push({ id: id, pct: s.pct }); }); });
  });
  // 連動倍率 (只算親手投的點數，像 D2)
  S.synMul = function (h, sk) {
    if (!h || !sk || !sk.syn) return 1;
    var m = 1;
    for (var i = 0; i < sk.syn.length; i++) m += sk.syn[i].pct / 100 * (h.skills[sk.syn[i].id] || 0);
    return m;
  };
  S.synText = function (h, sk) {
    var out = [];
    if (sk.syn && sk.syn.length) {
      out.push('<div class="tt-h">連動加成　目前 +' + Math.round((S.synMul(h, sk) - 1) * 100) + '%</div>');
      sk.syn.forEach(function (s) {
        var o = S.SKILLS[s.id], n = h.skills[s.id] || 0, cross = o.tree !== sk.tree;
        out.push('<div class="' + (n ? 'tt-syn' : 'tt-sub') + '">' + (cross ? '◆ ' : '・') + o.name + (cross ? '（' + S.CLASSES[o.cls].trees[o.tree] + '）' : '') + '：每點 +' + s.pct + '%' + (n ? '　→ +' + s.pct * n + '%' : '') + '</div>');
      });
    }
    var fd = (sk.feeds || []).filter(function (s) { return S.SKILLS[s.id].tree !== sk.tree; });
    if (fd.length) out.push('<div class="tt-sub">每投 1 點也會加成：' + fd.map(function (s) { return S.SKILLS[s.id].name + ' +' + s.pct + '%'; }).join('、') + '</div>');
    return out.join('');
  };

  // ======================= 流派 =======================
  // [名字, 樹A, 樹B, 主題, 一句話]
  var STYLES = {
    berserker: [['血戰八方', '亂舞', '狂化', 'life', '越砍越不會死'], ['焚天斧', '炎斧', '狂嘯', 'fire', '吼聲點燃斧刃'], ['雷霆戰神', '雷戟', '戰吼', 'light', '吼一聲，天雷落下'],
                ['霜雙斧', '霜刃', '雙斧', 'cold', '兩把冰斧輪流劈'], ['不動明王', '鍛體', '巨力', 'guard', '站著不動，讓敵人自己撞死'], ['飛斧流', '擲射', '殺意', 'crit', '斧頭會轉彎']],
    guardian: [['盾反', '聖盾', '鐵壁', 'guard', '格擋就是攻擊'], ['天雷審判', '審判', '聖光環', 'light', '罪人頭上永遠有雷'], ['聖火騎士', '聖焰', '光環', 'fire', '走到哪裡燒到哪裡'],
               ['鐵壁統帥', '堡壘', '號令', 'guard', '盾牆後面就是全軍'], ['光之使徒', '聖光', '治療', 'magic', '光既能殺人也能救人'], ['聖錘審判', '聖錘', '正義', 'crit', '一錘定罪']],
    ranger: [['萬箭穿雲', '速射', '弓術', 'phys', '天空被箭遮住'], ['冰封千里', '冰矢', '冰陷阱', 'cold', '一箭出去，一片雪原'], ['雷鳴箭', '雷矢', '鷹眼', 'light', '箭到雷到'],
             ['獵王', '追獵', '獵人陷阱', 'crit', '箭追著獵物跑，陷阱在前面等'], ['瘟疫射手', '毒矢', '毒陷阱', 'poison', '中箭的會傳染給旁邊的'], ['星辰射手', '靈矢', '遊獵', 'magic', '箭會自己找人']],
    elementalist: [['焚天', '火', '烈焰', 'fire', '把地圖燒成紅色'], ['永凍', '冰', '寒冰', 'cold', '時間也會被凍住'], ['九天雷', '雷', '風暴', 'light', '雷電會一直跳'],
                   ['星隕', '星辰', '奧術', 'magic', '流星不用錢'], ['冰火兩重天', '火', '冰', 'chaos', '冷熱交替，什麼都可能發生'], ['符籙宗', '雷符', '火陣', 'crit', '貼滿符就不用自己出手']],
    necro: [['白骨大軍', '白骨', '死域', 'summon', '骨頭越堆越多'], ['血祭', '血魂', '汲生', 'life', '用別人的血活下去'], ['骨矛', '骨術', '骨盾', 'magic', '骨頭是最好的武器'],
            ['萬毒', '瘟疫', '毒骨', 'poison', '毒會自己找下一個人'], ['亡軍統帥', '亡軍', '冥咒', 'summon', '詛咒倒下的都會站起來'], ['冥寒', '冥寒', '幽魂', 'cold', '冥界很冷']],
    assassin: [['機關大師', '雷陷', '火陷', 'light', '自己不用出手'], ['影武者', '影', '瞬殺', 'speed', '分不清哪個是本人'], ['龍尾', '龍尾', '爪擊', 'fire', '踢出火龍'],
               ['一擊必殺', '刺殺', '致命', 'crit', '只出一刀'], ['千鏢', '飛鏢', '袖箭', 'phys', '漫天鏢雨'], ['幻影', '鬼步', '迷魂', 'chaos', '敵人看到的都是假的']],
    beastmaster: [['百獸之王', '召獸', '獸吼', 'summon', '萬獸齊奔'], ['狼人', '化形', '獸魂', 'life', '咬一口回一口血'], ['火山', '火山', '大地', 'fire', '地底下都是岩漿'],
                  ['風暴之怒', '颶風', '雷雲', 'cold', '天氣聽你的'], ['森林守護', '林獸', '蔓藤', 'poison', '整座森林都在幫你'], ['樹人', '樹皮', '巨獸', 'guard', '像樹一樣砸不倒']],
    monk: [['七傷拳', '連擊', '拳法', 'phys', '每拳都有回音'], ['降龍', '掌法', '氣功', 'magic', '掌風化龍'], ['冰火掌', '烈陽掌', '寒冰掌', 'chaos', '一掌冰、一掌火'],
           ['金鐘罩', '金剛', '心法', 'guard', '刀槍不入'], ['少林連環', '連環', '羅漢陣', 'speed', '拳快到看不見'], ['一指', '點穴', '封穴', 'crit', '一指定生死']],
    lancer: [['七進七出', '槍法', '騎術', 'speed', '殺進去再殺出來'], ['萬軍統帥', '統御', '鐵騎營', 'summon', '兵越帶越多'], ['火龍', '火龍槍', '戰鼓', 'fire', '槍尖吐火'],
             ['一騎當千', '一騎', '快槍', 'crit', '一個人就是一支軍隊'], ['鐵壁軍', '鐵甲', '軍陣', 'guard', '陣型不破'], ['騎射', '騎射', '投槍', 'phys', '邊跑邊射']],
    engineer: [['炮台', '機關', '火器', 'fire', '蓋滿砲台'], ['連弩', '弩術', '弩箭', 'phys', '弩箭不停'], ['爆破', '火藥', '爆破', 'chaos', '爆炸會引起爆炸'],
               ['雷網', '雷器', '雷弩', 'light', '整片電網'], ['機關兵團', '木牛', '毒器', 'summon', '機關人帶著毒煙前進'], ['冷凍', '冷凍', '精準', 'cold', '先凍住再瞄準']],
    qinshi: [['十面埋伏', '琵琶', '琴弦陣', 'light', '四面八方都是弦'], ['霜天', '簫聲', '亂音', 'cold', '一曲讓敵人凍僵'], ['戰鼓雷鳴', '戰鼓', '高歌', 'fire', '鼓聲越響傷害越高'],
             ['寒音繞樑', '寒音', '曲境', 'cold', '音符一路結霜'], ['餘音繞樑', '迴響', '琴音', 'magic', '每個音都會彈好幾次'], ['天籟之音', '天籟', '清心', 'life', '聽見的人都會好起來']],
    jianxian: [['萬劍歸宗', '御劍', '劍意', 'crit', '天上都是劍'], ['天雷劍', '雷劍', '雷法', 'light', '劍引天雷'], ['冰心劍', '冰劍', '寒鋒', 'cold', '劍光一閃，萬物凍結'],
               ['三昧真火', '炎劍', '劍魄', 'fire', '劍火同修'], ['人劍合一', '劍心', '快劍', 'speed', '人就是劍'], ['誅仙劍陣', '劍樁', '毒劍', 'poison', '劍陣裡都是毒']]
  };
  // 主題的加成：s1 入門屬性、s2 大成屬性 ([屬性, 上限倍數])、f1 入門特效、f2 大成特效、r 大成規則
  var TH = {
    phys:   { s1: [['wdmgPct', 0.4]], s2: [['wdmgPct', 0.6], ['dmgPct', 0.5]], f1: { on: 'hit', do: 'echo', chance: 15, count: 2, power: 60 }, f2: { on: 'attack', do: 'leap', chance: 12, radius: 2.5, power: 140, cd: 3 }, r: { rule: 'cleave', radius: 2, pct: 60 } },
    fire:   { s1: [['firePct', 0.5]], s2: [['firePct', 0.6], ['resFire', 0.6]], f1: { on: 'kill', do: 'explode', chance: 30, radius: 2.5, power: 110, elem: 'fire' }, f2: { on: 'cast', do: 'meteor', chance: 20, radius: 2.5, power: 160, elem: 'fire' }, r: { rule: 'trail', elem: 'fire', pct: 60 } },
    cold:   { s1: [['coldPct', 0.5]], s2: [['coldPct', 0.6], ['resCold', 0.6]], f1: { on: 'hit', do: 'shrink', chance: 8, radius: 2.5, dur: 4, elem: 'cold' }, f2: { on: 'struck', do: 'timestop', chance: 8, dur: 2, cd: 15, elem: 'cold' }, r: { rule: 'convert', elem: 'cold', pct: 40 } },
    light:  { s1: [['lightPct', 0.5]], s2: [['lightPct', 0.6], ['resLight', 0.6]], f1: { on: 'hit', do: 'chain', chance: 15, count: 3, power: 70, elem: 'light' }, f2: { on: 'tick', do: 'storm', cd: 8, dur: 4, power: 60, elem: 'light' }, r: { rule: 'convert', elem: 'light', pct: 40 } },
    poison: { s1: [['poisonPct', 0.5]], s2: [['poisonPct', 0.6], ['resPoison', 0.6]], f1: { on: 'hit', do: 'curse', chance: 18, stat: 'slow', val: 35, radius: 2.5, dur: 4, elem: 'poison' }, f2: { on: 'kill', do: 'explode', chance: 40, radius: 3, power: 140, elem: 'poison' }, r: { rule: 'trail', elem: 'poison', pct: 70 } },
    magic:  { s1: [['spellPct', 0.4], ['fcr', 0.3]], s2: [['spellPct', 0.6], ['mana', 0.5]], f1: { on: 'cast', do: 'bolt', chance: 25, count: 3, power: 70, elem: 'magic' }, f2: { on: 'cast', do: 'spiral', chance: 20, count: 3, power: 70, cd: 3, elem: 'magic' } },
    life:   { s1: [['lifePct', 0.4], ['leech', 0.3]], s2: [['lifePct', 0.6], ['regen', 0.6]], f1: { on: 'lowhp', do: 'heal', power: 30, cd: 20 }, f2: { on: 'lowhp', do: 'rewind', cd: 30 }, r: { rule: 'berserk', pct: 100 } },
    speed:  { s1: [['ias', 0.4], ['frw', 0.4]], s2: [['ias', 0.6], ['dodge', 0.6]], f1: { on: 'struck', do: 'blink', chance: 12, cd: 4 }, f2: { on: 'kill', do: 'buff', chance: 40, stat: 'ias', val: 0.6, dur: 5 } },
    summon: { s1: [['minionPct', 0.5]], s2: [['minionPct', 0.7], ['lifePct', 0.3]], f1: { on: 'kill', do: 'buff', chance: 35, stat: 'minionPct', val: 0.6, dur: 6 }, f2: { on: 'hit', do: 'charm', chance: 6, dur: 10, cd: 4 } },
    guard:  { s1: [['defPct', 0.5], ['block', 0.4]], s2: [['resAll', 0.5], ['thorns', 0.6]], f1: { on: 'block', do: 'nova', chance: 100, radius: 2.5, power: 130, cd: 1 }, f2: { on: 'struck', do: 'stun', chance: 12, radius: 2.5, dur: 1, cd: 3 }, r: { rule: 'slayer', pct: 80 } },
    crit:   { s1: [['crit', 0.4]], s2: [['crit', 0.5], ['wdmgPct', 0.4]], f1: { on: 'crit', do: 'chain', count: 3, power: 80, chance: 60 }, f2: { on: 'crit', do: 'doom', chance: 30, radius: 2.5, power: 120, cd: 2 }, r: { rule: 'execute', pct: 10 } },
    chaos:  { s1: [['dmgPct', 0.4], ['mf', 0.3]], s2: [['dmgPct', 0.6], ['resAll', 0.4]], f1: { on: 'kill', do: 'chaos', chance: 15, cd: 3 }, f2: { on: 'kill', do: 'blackhole', chance: 15, radius: 3, dur: 4, power: 50, cd: 6 }, r: { rule: 'gamble' } }
  };
  S.STYLE_REQ = [{ each: 6, sum: 20, name: '入門' }, { each: 15, sum: 45, name: '大成' }];
  S.STYLES = {};
  Object.keys(STYLES).forEach(function (cls) {
    var C = S.CLASSES[cls];
    S.STYLES[cls] = STYLES[cls].map(function (s, i) {
      var a = C.trees.indexOf(s[1]), b = C.trees.indexOf(s[2]);
      if (a < 0 || b < 0) throw new Error('style ' + cls + ' ' + s[0] + ' tree?');
      return { id: cls + ':' + i, name: s[0], trees: [a, b], theme: s[3], desc: s[4] };
    });
  });
  function treePts(h, ti) { var n = 0; S.CLASS_SKILLS[h.cls].forEach(function (id) { if (S.SKILLS[id].tree === ti) n += h.skills[id] || 0; }); return n; }
  S.treePts = treePts;
  S.styleTier = function (h, sy) {
    var a = treePts(h, sy.trees[0]), b = treePts(h, sy.trees[1]), t = 0;
    S.STYLE_REQ.forEach(function (R, i) { if (a >= R.each && b >= R.each && a + b >= R.sum) t = i + 1; });
    return t;
  };
  // 第 tier 階的屬性、特效、規則 (已經過數值檢查)
  var cache = {};
  function perks(sy, tier, lvl) {
    var key = sy.id + ':' + tier + ':' + lvl;
    if (cache[key]) return cache[key];
    var T = TH[sy.theme], cap = S.Legend.cap, stats = [], eff = [], rules = [];
    var sum = {}, order = [];
    (tier >= 1 ? T.s1 : []).concat(tier >= 2 ? T.s2 : []).forEach(function (s) { if (sum[s[0]] == null) { sum[s[0]] = 0; order.push(s[0]); } sum[s[0]] += s[1]; });
    order.forEach(function (k) {
      var v = cap(k, lvl) * sum[k]; v = Math.abs(v) >= 10 || S.Legend.FLAT[k] ? Math.round(v) : Math.round(v * 10) / 10;
      stats.push({ k: k, v: v });
    });
    [tier >= 1 ? T.f1 : null, tier >= 2 ? T.f2 : null].forEach(function (f) {
      if (!f) return; var o = JSON.parse(JSON.stringify(f));
      if (o.do === 'buff' && o.val <= 1) o.val = cap(o.stat, lvl) * o.val;
      if (!o.elem) o.elem = sy.theme === 'phys' || sy.theme === 'crit' || sy.theme === 'guard' || sy.theme === 'speed' ? 'phys' : sy.theme === 'life' || sy.theme === 'summon' || sy.theme === 'chaos' ? 'magic' : sy.theme;
      eff.push(o);
    });
    if (tier >= 2 && T.r) rules.push(JSON.parse(JSON.stringify(T.r)));
    var out = S.Legend.sanitize({ name: sy.name + '流派', stats: [], effects: eff, rules: rules }, { ilvl: lvl, slot: 'amulet', ctx: {} });
    return (cache[key] = { stats: stats, fx: out.fx, rules: out.rules });
  }
  S.stylePerks = perks;
  // heroStats 呼叫：加屬性，回傳特效給 Legend.collect
  S.styleBonus = function (h, st, add) {
    var list = S.STYLES[h.cls] || [], fx = [], rules = [];
    h._styles = [];
    list.forEach(function (sy) {
      var t = S.styleTier(h, sy);
      if (!t) return;
      h._styles.push({ id: sy.id, tier: t });
      var P = perks(sy, t, h.lvl);
      P.stats.forEach(function (a) { var o = {}; o[a.k] = a.v; add(st, o); });
      P.fx.forEach(function (f, i) { fx.push({ fx: f, key: 'style:' + sy.id + ':' + i, ilvl: h.lvl, it: null }); });
      rules = rules.concat(P.rules);
    });
    return { fx: fx, rules: rules, cond: [] };
  };
  S.styleText = function (sy, tier, lvl) {
    var P = perks(sy, tier, lvl), lines = [];
    P.stats.forEach(function (a) { lines.push(S.statLine(a.k, a.v, a)); });
    P.fx.forEach(function (f) { lines.push(S.Legend.fxText(f, null)); });
    P.rules.forEach(function (r) { lines.push(S.Legend.ruleText(r)); });
    return lines;
  };
})(window.Sango);

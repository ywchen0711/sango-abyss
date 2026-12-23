/* 符石與符文之語
 * ・白色 (普通) 裝備有機會帶鑲孔：武器、鎧甲、頭盔、盾
 * ・30 種符石：鑲進武器一種效果，鑲進防具另一種效果
 * ・照順序把正確的符石鑲滿正確孔數的白裝 → 變成「符文之語」，多出整組屬性與特效
 * ・160 個符文之語：名字、底材、孔數、主題是手寫的；配方與數值用固定種子產生 (每次載入都一樣) */
(function (S) {
  'use strict';
  var G = S.G;

  // [名字, 等級, 主題, 武器屬性, 數值, 防具屬性, 數值]
  var R = [
    ['晨', 1, 'phys', 'maxDmg', 3, 'def', 15], ['露', 3, 'cold', 'coldDmg', 3, 'resCold', 15], ['炎', 5, 'fire', 'fireDmg', 4, 'resFire', 15],
    ['雷', 7, 'light', 'lightDmg', 6, 'resLight', 15], ['毒', 9, 'poison', 'poisonDmg', 8, 'resPoison', 15], ['風', 11, 'speed', 'ias', 10, 'frw', 10],
    ['石', 13, 'guard', 'wdmgPct', 15, 'defPct', 20], ['血', 15, 'life', 'leech', 3, 'life', 20], ['月', 17, 'magic', 'mleech', 2, 'mana', 25],
    ['星', 19, 'crit', 'crit', 4, 'mf', 12], ['金', 21, 'gold', 'gf', 35, 'gf', 45], ['骨', 23, 'summon', 'lifeOnKill', 4, 'thorns', 15],
    ['影', 25, 'chaos', 'dodge', 5, 'dodge', 6], ['虎', 27, 'phys', 'str', 10, 'str', 10], ['鶴', 29, 'speed', 'dex', 10, 'dex', 10],
    ['龜', 31, 'guard', 'vit', 10, 'vit', 12], ['蛇', 33, 'poison', 'poisonPct', 25, 'resPoison', 30], ['鷹', 35, 'crit', 'pierce', 20, 'crit', 5],
    ['魂', 37, 'magic', 'spellPct', 15, 'fcr', 15], ['鐵', 39, 'guard', 'minDmg', 8, 'defPct', 35], ['焚', 41, 'fire', 'firePct', 30, 'resFire', 35],
    ['寒', 43, 'cold', 'coldPct', 30, 'resCold', 35], ['霆', 45, 'light', 'lightPct', 30, 'resLight', 35], ['冥', 47, 'summon', 'minionPct', 35, 'minionPct', 35],
    ['龍', 49, 'phys', 'dmgPct', 35, 'lifePct', 12], ['鳳', 51, 'life', 'lifeOnKill', 10, 'regen', 10], ['麒', 53, 'gold', 'mf', 40, 'mf', 40],
    ['天', 55, 'speed', 'ias', 25, 'frw', 20], ['玄', 57, 'chaos', 'wdmgPct', 50, 'resAll', 18], ['神', 60, 'magic', 'skillsAll', 1, 'skillsAll', 1]
  ];
  S.RUNES = R.map(function (r, i) { return { i: i, name: r[0], lvl: r[1], theme: r[2], w: { k: r[3], v: r[4] }, a: { k: r[5], v: r[6] } }; });
  S.QUALITY.runeword = { name: '符文之語', color: '#c8a870' };
  var SOCK_SLOTS = { weapon: 1, armor: 1, helm: 1, offhand: 1 };
  S.maxSockets = function (it) {
    var t = S.itemTier ? S.itemTier(it) : 1;
    var top = it.slot === 'weapon' ? 5 : it.slot === 'armor' ? 5 : it.slot === 'helm' ? 3 : 4;
    return Math.max(2, Math.min(top, top - 2 + t));
  };
  // 白裝帶孔 (makeItem 呼叫)
  S.maybeSockets = function (it) {
    if (it.q !== 'normal' || !SOCK_SLOTS[it.slot] || Math.random() > 0.3) return;
    var mx = S.maxSockets(it), r = Math.random();
    it.sockets = Math.max(1, Math.min(mx, r < 0.3 ? 1 : r < 0.6 ? 2 : r < 0.82 ? 3 : r < 0.95 ? 4 : 5));
    it.runes = [];
  };
  S.makeRune = function (i) { return { id: S.newId(), rune: i, q: 'normal', aff: [], req: Math.min(S.REQ_MAX, S.RUNES[i].lvl) }; };
  // 掉落哪一種符石：越高級越稀有，而且不會掉超過怪物等級太多的
  S.rollRune = function (mlvl) {
    var top = 0; S.RUNES.forEach(function (r, i) { if (r.lvl <= mlvl + 4) top = i; });
    var w = [], sum = 0; for (var i = 0; i <= top; i++) { var x = Math.pow(0.8, i); w.push(x); sum += x; }
    var r = Math.random() * sum; for (i = 0; i <= top; i++) { r -= w[i]; if (r < 0) return i; }
    return 0;
  };

  // ======================= 符文之語 =======================
  // [名字, 底材, 孔數, 主題]  底材：weapon 任何武器 / melee 近戰 / ranged 弓弩 / caster 法杖 / armor / helm / offhand
  var NAMES = [
    ['破曉一刀', 'melee', 2, 'phys'], ['赤焰燎原', 'melee', 3, 'fire'], ['寒江獨釣', 'ranged', 2, 'cold'], ['驚蟄', 'melee', 2, 'light'], ['斷腸散', 'melee', 2, 'poison'],
    ['青鋒照膽', 'melee', 3, 'crit'], ['落雁', 'ranged', 3, 'speed'], ['百步穿楊', 'ranged', 3, 'crit'], ['焚城', 'weapon', 4, 'fire'], ['霜降', 'weapon', 3, 'cold'],
    ['雷鳴九霄', 'weapon', 4, 'light'], ['萬蠱噬心', 'weapon', 4, 'poison'], ['月下獨酌', 'caster', 2, 'magic'], ['星落如雨', 'caster', 3, 'chaos'], ['招魂引', 'caster', 3, 'summon'],
    ['血債血償', 'melee', 3, 'life'], ['長風破浪', 'weapon', 4, 'speed'], ['點金手', 'weapon', 2, 'gold'], ['屠龍', 'melee', 5, 'phys'], ['斬妖除魔', 'melee', 4, 'crit'],
    ['天降神火', 'caster', 4, 'fire'], ['北冥寒潭', 'caster', 4, 'cold'], ['紫電青霜', 'melee', 4, 'light'], ['五毒教主', 'weapon', 5, 'poison'], ['太虛幻境', 'caster', 5, 'chaos'],
    ['百鬼夜行', 'caster', 5, 'summon'], ['嗜血狂刀', 'melee', 4, 'life'], ['追星趕月', 'ranged', 4, 'speed'], ['一擲千金', 'weapon', 3, 'gold'], ['開天闢地', 'melee', 5, 'phys'],
    ['驚鴻一瞥', 'ranged', 4, 'crit'], ['烈日當空', 'weapon', 5, 'fire'], ['千里冰封', 'weapon', 5, 'cold'], ['天罰', 'caster', 5, 'light'], ['蝕骨銷魂', 'weapon', 3, 'poison'],
    ['黃粱一夢', 'caster', 4, 'chaos'], ['兵臨城下', 'melee', 5, 'summon'], ['浴血重生', 'melee', 5, 'life'], ['疾風知勁草', 'weapon', 5, 'speed'], ['富可敵國', 'weapon', 5, 'gold'],
    ['回馬槍', 'melee', 3, 'crit'], ['霸王卸甲', 'melee', 5, 'guard'], ['以彼之道', 'weapon', 4, 'chaos'], ['乾坤一擲', 'ranged', 5, 'chaos'], ['萬箭齊發', 'ranged', 5, 'phys'],
    ['夸父逐日', 'weapon', 5, 'fire'], ['江湖夜雨', 'ranged', 4, 'cold'], ['陰陽兩儀', 'caster', 4, 'magic'], ['狐假虎威', 'weapon', 3, 'chaos'], ['魚躍龍門', 'weapon', 4, 'speed'],
    ['布衣之盟', 'armor', 2, 'guard'], ['鐵衣寒光', 'armor', 3, 'cold'], ['不動如山', 'armor', 4, 'guard'], ['浴火', 'armor', 3, 'fire'], ['避毒珠衣', 'armor', 3, 'poison'],
    ['雷公護體', 'armor', 4, 'light'], ['金蟬脫殼', 'armor', 4, 'speed'], ['銅牆鐵壁', 'armor', 5, 'guard'], ['刀槍不入', 'armor', 5, 'phys'], ['招財進寶', 'armor', 3, 'gold'],
    ['生生不息', 'armor', 4, 'life'], ['萬法歸宗', 'armor', 5, 'magic'], ['百鬼護法', 'armor', 4, 'summon'], ['荊棘滿身', 'armor', 3, 'guard'], ['鏡花水月', 'armor', 5, 'chaos'],
    ['天衣無縫', 'armor', 5, 'crit'], ['披星戴月', 'armor', 4, 'speed'], ['赤膽忠心', 'armor', 4, 'life'], ['寒冰地獄', 'armor', 5, 'cold'], ['火雲邪神', 'armor', 5, 'fire'],
    ['鐵頭功', 'helm', 2, 'guard'], ['三花聚頂', 'helm', 3, 'magic'], ['千里眼', 'helm', 2, 'crit'], ['怒髮衝冠', 'helm', 3, 'phys'], ['金剛不壞', 'helm', 3, 'guard'],
    ['靈台清明', 'helm', 3, 'magic'], ['鬼面獠牙', 'helm', 3, 'summon'], ['福星高照', 'helm', 3, 'gold'], ['冰心玉壺', 'helm', 3, 'cold'], ['火眼金睛', 'helm', 3, 'fire'],
    ['雷霆萬鈞', 'helm', 3, 'light'], ['百毒不侵', 'helm', 3, 'poison'], ['返老還童', 'helm', 3, 'life'], ['南柯一夢', 'helm', 3, 'chaos'], ['踏雪無痕', 'helm', 2, 'speed'],
    ['以盾為矛', 'offhand', 3, 'phys'], ['固若金湯', 'offhand', 4, 'guard'], ['反彈琵琶', 'offhand', 3, 'chaos'], ['焚身以火', 'offhand', 3, 'fire'], ['冰封三尺', 'offhand', 3, 'cold'],
    ['雷池', 'offhand', 2, 'light'], ['毒龍潭', 'offhand', 3, 'poison'], ['回春', 'offhand', 2, 'life'], ['聚寶盆', 'offhand', 3, 'gold'], ['陰兵借道', 'offhand', 4, 'summon'],
    ['天下無雙', 'weapon', 5, 'crit'], ['滄海一粟', 'caster', 2, 'magic'], ['風捲殘雲', 'melee', 4, 'speed'], ['孤注一擲', 'weapon', 3, 'chaos'], ['萬象歸一', 'armor', 5, 'magic'],
    // ---- 追加：雙孔、三孔 ----
    ['初生之犢', 'melee', 2, 'phys'], ['星火', 'weapon', 2, 'fire'], ['薄霜', 'ranged', 2, 'cold'], ['電光石火', 'weapon', 2, 'light'], ['蛇信', 'ranged', 2, 'poison'],
    ['燈下黑', 'caster', 2, 'chaos'], ['杯弓蛇影', 'ranged', 2, 'crit'], ['小試牛刀', 'melee', 2, 'crit'], ['借刀', 'melee', 2, 'life'], ['順風', 'ranged', 2, 'speed'],
    ['招魂幡', 'caster', 2, 'summon'], ['螢火', 'caster', 2, 'light'], ['一葉知秋', 'caster', 2, 'cold'], ['銅錢劍', 'melee', 2, 'gold'], ['磐石', 'offhand', 2, 'guard'],
    ['藤甲', 'armor', 2, 'poison'], ['棉襖', 'armor', 2, 'cold'], ['火浣布', 'armor', 2, 'fire'], ['輕裘', 'armor', 2, 'speed'], ['護心鏡', 'armor', 2, 'life'],
    ['斗笠', 'helm', 2, 'cold'], ['頭巾', 'helm', 2, 'phys'], ['紫金箍', 'helm', 2, 'magic'], ['孔明巾', 'helm', 2, 'gold'], ['鬼面', 'helm', 2, 'summon'],
    ['藤牌', 'offhand', 2, 'speed'], ['火盾', 'offhand', 2, 'fire'], ['八卦鏡', 'offhand', 2, 'magic'], ['破釜沉舟', 'melee', 2, 'chaos'], ['烽火', 'weapon', 2, 'light'],
    ['過關斬將', 'melee', 3, 'phys'], ['火燒連營', 'weapon', 3, 'fire'], ['草船借箭', 'ranged', 3, 'gold'], ['空城計', 'caster', 3, 'chaos'], ['七星燈', 'caster', 3, 'life'],
    ['八陣圖', 'caster', 3, 'guard'], ['單騎救主', 'melee', 3, 'speed'], ['溫酒斬將', 'melee', 3, 'crit'], ['轅門射戟', 'ranged', 3, 'crit'], ['水淹七軍', 'weapon', 3, 'cold'],
    ['赤壁東風', 'ranged', 3, 'fire'], ['雷霆一擊', 'melee', 3, 'light'], ['毒箭穿心', 'ranged', 3, 'poison'], ['借屍還魂', 'caster', 3, 'summon'], ['舌戰群儒', 'caster', 3, 'magic'],
    ['青梅煮酒', 'weapon', 3, 'life'], ['苦肉計', 'armor', 3, 'life'], ['連環甲', 'armor', 3, 'guard'], ['白衣渡江', 'armor', 3, 'speed'], ['錦囊妙計', 'armor', 3, 'magic'],
    ['金縷玉衣', 'armor', 3, 'gold'], ['虎衛鎧', 'armor', 3, 'phys'], ['綸巾羽扇', 'helm', 3, 'crit'], ['鳳翅盔', 'helm', 3, 'speed'], ['兜鍪', 'helm', 3, 'light'],
    ['虎牢關', 'offhand', 3, 'guard'], ['長坂橋', 'offhand', 3, 'phys'], ['華容道', 'offhand', 3, 'chaos'], ['五丈原', 'offhand', 3, 'summon'], ['樊城', 'offhand', 3, 'cold']
  ];
  var TH = {
    phys:   { stats: ['wdmgPct', 'maxDmg', 'str', 'dmgPct', 'crit'], armor: ['defPct', 'str', 'thorns', 'life'], fx: [{ on: 'hit', do: 'echo', chance: 18, count: 2, power: 70 }, { on: 'attack', do: 'leap', chance: 12, radius: 2, power: 130, cd: 3 }, { on: 'struck', do: 'quake', chance: 10, radius: 3, power: 120, cd: 5 }], rules: [{ rule: 'cleave', radius: 2, pct: 60 }, { rule: 'execute', pct: 10 }] },
    fire:   { stats: ['fireDmg', 'firePct', 'dmgPct', 'str'], armor: ['resFire', 'firePct', 'life', 'resAll'], fx: [{ on: 'hit', do: 'nova', chance: 14, radius: 2.5, power: 120 }, { on: 'cast', do: 'meteor', chance: 25, radius: 2.5, power: 150 }, { on: 'kill', do: 'blackhole', chance: 12, radius: 3, dur: 3, power: 50, cd: 6 }], rules: [{ rule: 'convert', elem: 'fire', pct: 60 }, { rule: 'trail', elem: 'fire', pct: 60 }], elem: 'fire' },
    cold:   { stats: ['coldDmg', 'coldPct', 'dex', 'ias'], armor: ['resCold', 'coldPct', 'defPct', 'vit'], fx: [{ on: 'hit', do: 'nova', chance: 14, radius: 2.5, power: 110 }, { on: 'struck', do: 'timestop', chance: 8, dur: 2, cd: 15 }, { on: 'hit', do: 'shrink', chance: 10, radius: 2.5, dur: 5 }], rules: [{ rule: 'convert', elem: 'cold', pct: 60 }], elem: 'cold' },
    light:  { stats: ['lightDmg', 'lightPct', 'ias', 'dex'], armor: ['resLight', 'lightPct', 'fcr', 'mana'], fx: [{ on: 'hit', do: 'chain', chance: 20, count: 4, power: 80 }, { on: 'tick', do: 'storm', cd: 9, dur: 4, power: 60 }, { on: 'crit', do: 'chain', count: 5, power: 90 }], rules: [{ rule: 'convert', elem: 'light', pct: 60 }], elem: 'light' },
    poison: { stats: ['poisonDmg', 'poisonPct', 'dex', 'leech'], armor: ['resPoison', 'poisonPct', 'regen', 'dodge'], fx: [{ on: 'kill', do: 'explode', chance: 30, radius: 2.5, power: 120 }, { on: 'hit', do: 'curse', chance: 20, stat: 'slow', val: 40, radius: 2.5, dur: 4 }, { on: 'hit', do: 'polymorph', chance: 6, radius: 2.5, dur: 5 }], rules: [{ rule: 'convert', elem: 'poison', pct: 60 }, { rule: 'trail', elem: 'poison', pct: 70 }], elem: 'poison' },
    magic:  { stats: ['spellPct', 'fcr', 'ene', 'skillsAll', 'mana'], armor: ['skillsAll', 'fcr', 'mana', 'manaShield', 'ene'], fx: [{ on: 'cast', do: 'bolt', chance: 30, count: 3, power: 80 }, { on: 'crit', do: 'doom', chance: 35, radius: 2.5, power: 110, cd: 2 }, { on: 'cast', do: 'spiral', chance: 20, count: 3, power: 60, cd: 3 }], rules: [], elem: 'magic' },
    life:   { stats: ['leech', 'life', 'lifeOnKill', 'vit', 'regen'], armor: ['life', 'lifePct', 'regen', 'vit'], fx: [{ on: 'lowhp', do: 'heal', power: 35, cd: 25 }, { on: 'lowhp', do: 'rewind', cd: 30 }, { on: 'kill', do: 'buff', chance: 40, stat: 'leech', val: 999, dur: 5 }], rules: [{ rule: 'berserk', pct: 120 }] },
    speed:  { stats: ['ias', 'frw', 'dex', 'dodge'], armor: ['frw', 'dodge', 'dex', 'ias'], fx: [{ on: 'struck', do: 'blink', chance: 12, cd: 4 }, { on: 'kill', do: 'buff', chance: 40, stat: 'frw', val: 999, dur: 5 }, { on: 'struck', do: 'swap', chance: 10, cd: 5 }], rules: [] },
    gold:   { stats: ['gf', 'mf', 'dmgPct', 'lifeOnKill'], armor: ['gf', 'mf', 'resAll', 'life'], fx: [{ on: 'kill', do: 'gold', chance: 30 }, { on: 'hit', do: 'midas', chance: 3 }], rules: [] },
    summon: { stats: ['minionPct', 'lifeOnKill', 'ene', 'manaOnKill'], armor: ['minionPct', 'life', 'mana', 'resAll'], fx: [{ on: 'kill', do: 'summon', chance: 20, minion: 'skeleton', count: 1, dur: 20 }, { on: 'hit', do: 'charm', chance: 6, dur: 10, cd: 4 }], rules: [], elem: 'magic' },
    guard:  { stats: ['def', 'defPct', 'block', 'vit', 'thorns'], armor: ['defPct', 'block', 'resAll', 'vit', 'thorns'], fx: [{ on: 'block', do: 'nova', chance: 100, radius: 2.5, power: 140, cd: 1 }, { on: 'struck', do: 'stun', chance: 12, radius: 2, dur: 1, cd: 3 }, { on: 'struck', do: 'fear', chance: 12, radius: 3.5, dur: 3, cd: 6 }], rules: [{ rule: 'slayer', pct: 80 }] },
    crit:   { stats: ['crit', 'wdmgPct', 'dex', 'ias', 'pierce'], armor: ['crit', 'dodge', 'dex', 'mf'], fx: [{ on: 'crit', do: 'chain', count: 4, power: 90 }, { on: 'crit', do: 'spiral', chance: 30, count: 3, power: 60, cd: 3 }, { on: 'crit', do: 'doom', chance: 35, radius: 2.5, power: 110, cd: 2 }], rules: [{ rule: 'slayer', pct: 120 }, { rule: 'execute', pct: 12 }] },
    chaos:  { stats: ['dmgPct', 'crit', 'skillsAll', 'mf', 'dodge'], armor: ['resAll', 'dodge', 'skillsAll', 'mf'], fx: [{ on: 'kill', do: 'chaos', chance: 15, cd: 3 }, { on: 'hit', do: 'polymorph', chance: 8, radius: 2.5, dur: 5 }, { on: 'lowhp', do: 'giant', dur: 8, cd: 30 }, { on: 'struck', do: 'timestop', chance: 8, dur: 3, cd: 12 }, { on: 'kill', do: 'blackhole', chance: 15, radius: 3, dur: 4, power: 50, cd: 6 }], rules: [{ rule: 'gamble' }, { rule: 'glass', pct: 100 }] }
  };
  function seeded(seed) { var s = seed >>> 0; return function () { s = (s + 0x6D2B79F5) >>> 0; var t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  var used = {};
  S.RW_THEMES = TH;
  S.RUNEWORDS = NAMES.map(function (N, i) {
    var rnd = seeded(9001 + i * 7919), type = N[1], n = N[2], th = TH[N[3]];
    // 等級：孔數越多越高；同孔數裡再隨機分散
    var center = Math.max(2, Math.min(29, Math.round((n - 2) / 3 * 22 + rnd() * 9)));
    var themeRunes = S.RUNES.filter(function (r) { return r.theme === N[3] && r.i <= Math.min(29, center + 3); }).map(function (r) { return r.i; });
    if (!themeRunes.length) themeRunes = [center];
    var seq, key, tries = 0;
    do {
      var top = themeRunes[Math.floor(rnd() * themeRunes.length)];
      seq = [];
      for (var k = 0; k < n; k++) seq.push(Math.max(0, Math.min(29, top - Math.floor(rnd() * 8))));
      seq[Math.floor(rnd() * n)] = top;
      key = type.replace(/melee|ranged|caster/, 'weapon') + ':' + seq.join(',');
    } while ((used[key] || seq.every(function (x) { return x === seq[0]; })) && ++tries < 50);
    // 追加的 (第 100 個以後)：主題符石太少湊不出來時，改從所有低階符石裡挑 (前 100 個不受影響)
    tries = 0;
    while (i >= 100 && (used[key] || seq.every(function (x) { return x === seq[0]; })) && ++tries < 200) {
      var hi = Math.min(29, center + 4 + Math.floor(tries / 20));
      seq = []; for (k = 0; k < n; k++) seq.push(Math.floor(rnd() * (hi + 1)));
      key = type.replace(/melee|ranged|caster/, 'weapon') + ':' + seq.join(',');
    }
    used[key] = 1;
    var lvl = Math.max.apply(null, seq.map(function (x) { return S.RUNES[x].lvl; }));
    var armorLike = type === 'armor' || type === 'helm' || type === 'offhand';
    var pool = (armorLike ? th.armor : th.stats).slice(), stats = [];
    var ns = 2 + Math.min(3, Math.floor(n / 2) + (rnd() < 0.5 ? 1 : 0));
    while (stats.length < ns && pool.length) { var sk = pool.splice(Math.floor(rnd() * pool.length), 1)[0]; stats.push([sk, Math.round((0.35 + rnd() * 0.4 + n * 0.05) * 100) / 100]); }
    var fx = [], rules = [];
    var f = JSON.parse(JSON.stringify(th.fx[Math.floor(rnd() * th.fx.length)])); f.elem = f.elem || th.elem || 'phys'; fx.push(f);
    if (n >= 5 && th.fx.length > 1) { var f2 = JSON.parse(JSON.stringify(th.fx[Math.floor(rnd() * th.fx.length)])); f2.elem = f2.elem || th.elem || 'phys'; if (f2.do !== f.do || f2.on !== f.on) fx.push(f2); }
    if (!armorLike && th.rules.length && rnd() < 0.6) rules.push(JSON.parse(JSON.stringify(th.rules[Math.floor(rnd() * th.rules.length)])));
    if (type === 'ranged' && rnd() < 0.5) rules.push(rnd() < 0.5 ? { rule: 'multishot', count: 1 + Math.floor(rnd() * 2) } : { rule: 'bounce', count: 2 });
    return { id: i, name: N[0], type: type, n: n, theme: N[3], runes: seq, lvl: lvl, stats: stats, fx: fx, rules: rules };
  });
  S.RW_TYPES = { weapon: '任何武器', melee: '近戰武器', ranged: '弓、弩', caster: '法杖、短杖', armor: '鎧甲', helm: '頭盔', offhand: '盾' };
  S.rwTypeOk = typeOk;
  function typeOk(type, it) {
    if (type === 'armor' || type === 'helm' || type === 'offhand') return it.slot === type;
    if (it.slot !== 'weapon') return false;
    var W = S.WEAPONS[it.kind] || {};
    return type === 'weapon' || (type === 'ranged' && W.ranged) || (type === 'caster' && W.caster) || (type === 'melee' && !W.ranged && !W.caster);
  }
  S.runewordFor = function (it) {
    if (!it.runes || it.runes.length !== it.sockets) return null;
    var sig = it.runes.join(',');
    for (var i = 0; i < S.RUNEWORDS.length; i++) { var W = S.RUNEWORDS[i]; if (W.n === it.sockets && W.runes.join(',') === sig && typeOk(W.type, it)) return W; }
    return null;
  };
  // 鑲進去的時候才骰：70%~130%，極低機率逆天 (符石在背包裡照樣可以疊在一起)
  function runeAff(it, r) {
    var R0 = S.RUNES[r], s = it.slot === 'weapon' ? R0.w : R0.a, gm = S.godRoll(4), m = gm || 0.7 + Math.pow(S.rand(), 1.2) * 0.6;
    var v = s.v * m; v = s.k === 'skillsAll' ? Math.max(1, Math.round(v)) : Math.abs(v) >= 10 || (S.Legend && S.Legend.FLAT[s.k]) ? Math.max(1, Math.round(v)) : Math.max(0.1, Math.round(v * 10) / 10);
    var a = { k: s.k, v: v, g: 'rune', n: R0.name };
    if (gm) { a.god = 1; a.lk = 1; it.lk = 1; if (S.G && S.G.msg) S.G.msg('「' + R0.name + '」符石鑲入時爆出逆天數值！', S.GOD_COLOR); }
    return a;
  }

  // 鑲嵌：成功回傳 true；鑲滿而且順序對就變成符文之語
  S.socketRune = function (it, runeItem) {
    if (!it || !it.sockets || it.q !== 'normal' || (it.runes || []).length >= it.sockets) return false;
    it.runes = it.runes || [];
    it.runes.push(runeItem.rune);
    it.aff.push(runeAff(it, runeItem.rune));
    it.req = Math.min(S.REQ_MAX, Math.max(it.req || 1, S.RUNES[runeItem.rune].lvl));
    var W = S.runewordFor(it);
    if (W) {
      var ilvl = Math.max(W.lvl, it.ilvl || 1), cap = S.Legend.cap;
      it.q = 'runeword'; it.rw = W.id;
      W.stats.forEach(function (s) { var v = cap(s[0], ilvl) * s[1]; v = s[0] === 'skillsAll' ? Math.max(1, Math.round(v)) : Math.abs(v) >= 10 || S.Legend.FLAT[s[0]] ? Math.round(v) : Math.round(v * 10) / 10; it.aff.push({ k: s[0], v: v, g: 'rw' }); });
      var raw = { name: W.name, stats: [], effects: W.fx.map(function (f) { var o = JSON.parse(JSON.stringify(f)); if (o.val === 999) o.val = cap(o.stat, ilvl) * 0.7; return o; }), rules: W.rules };
      var out = S.Legend.sanitize(raw, { ilvl: ilvl, slot: it.slot, kind: it.kind, base: it.base, ctx: {} });
      it.lg = { fx: out.fx, rules: out.rules, cond: out.cond, lore: '', by: 'rw' };
      it.req = Math.min(S.REQ_MAX, Math.max(it.req, W.lvl));
      // 跟傳奇一樣：整件威力等級 + 每條大範圍隨機 + 可能多一個特殊能力；極低機率「滅天」
      var lv0 = it.ilvl; it.ilvl = ilvl; it.lk0 = it.lk;
      S.Legend.luckify(it, S.Legend.power(ilvl, { p: 0.015 * (it.ap || 1) }), ['rw']);
      it.ilvl = lv0;
    }
    return true;
  };
  // 拆掉所有符石 (符石碎掉)，符文之語變回白裝
  S.unsocket = function (it) {
    if (!it.sockets || !(it.runes || []).length) return false;
    it.aff = it.aff.filter(function (a) { return a.g !== 'rune' && a.g !== 'rw'; });
    it.runes = []; if (it.q === 'runeword') { it.q = 'normal'; delete it.rw; delete it.lg; delete it.plv; delete it.pwDone; if (it.mie) { delete it.mie; S.liftBase && S.liftBase(it, it.bl0 || it.bl); } delete it.bl0; delete it.lk; if (it.lk0) it.lk = it.lk0; delete it.lk0; }
    it.req = Math.min(S.REQ_MAX, Math.max(1, Math.floor((it.ilvl || 1) * 0.6)));
    if (it.lk === 1 && !it.godBase && !it.mie && !it.aff.some(function (a) { return a.god || a.lk === 1; })) delete it.lk;   // 逆天符石碎掉了
    return true;
  };

  // ---- 說明 ----
  S.runeTooltip = function (it) {
    var R0 = S.RUNES[it.rune], n = S.RUNEWORDS.filter(function (W) { return W.runes.indexOf(it.rune) >= 0; }).length;
    return '<div class="tt-sub">符石　第 ' + (it.rune + 1) + ' 級</div>' +
      '<div>鑲在武器：' + S.statLine(R0.w.k, R0.w.v, {}) + '</div><div>鑲在鎧甲、頭盔、盾：' + S.statLine(R0.a.k, R0.a.v, {}) + '</div>' +
      '<div class="tt-sub">鑲入時數值隨機 70%~130%，極低機率<span style="color:' + S.GOD_COLOR + '">逆天</span> (2~3 倍以上)</div>' +
      '<div class="tt-sub">用在 ' + n + ' 個符文之語</div><div class="tt-sub">點這顆符石，再點有孔的白色裝備就能鑲進去</div>';
  };
  S.socketTooltip = function (it) {
    var h = '';
    if (it.rw != null) {
      var W = S.RUNEWORDS[it.rw];
      h += '<div class="tt-rw">『' + W.runes.map(function (r) { return S.RUNES[r].name; }).join('・') + '』</div>';
      if (it.lg) { it.lg.fx.forEach(function (f) { h += '<div class="tt-fx">' + S.Legend.fxText(f, it) + '</div>'; }); it.lg.rules.forEach(function (r) { h += '<div class="tt-fx">' + S.Legend.ruleText(r) + '</div>'; }); }
    } else if (it.sockets) {
      h += '<div class="tt-sub">鑲孔 ' + (it.runes || []).length + ' / ' + it.sockets + (it.runes && it.runes.length ? '：' + it.runes.map(function (r) { return S.RUNES[r].name; }).join('・') : '') + '</div>';
    }
    return h;
  };
  S.rwTooltip = function (W) {
    var ilvl = W.lvl, cap = S.Legend.cap, lines = W.stats.map(function (s) { var v = cap(s[0], ilvl) * s[1]; return S.statLine(s[0], s[0] === 'skillsAll' ? Math.max(1, Math.round(v)) : Math.round(v), {}); });
    var raw = S.Legend.sanitize({ name: W.name, stats: [], effects: W.fx.map(function (f) { var o = JSON.parse(JSON.stringify(f)); if (o.val === 999) o.val = cap(o.stat, ilvl) * 0.7; return o; }), rules: W.rules }, { ilvl: ilvl, slot: 'weapon', base: '', ctx: {} });
    raw.fx.forEach(function (f) { lines.push(S.Legend.fxText(f, {})); }); raw.rules.forEach(function (r) { lines.push(S.Legend.ruleText(r)); });
    return '<div class="tt-name" style="color:' + S.QUALITY.runeword.color + '">' + W.name + '</div><div class="tt-sub">' + S.RW_TYPES[W.type] + '・' + W.n + ' 孔・需求等級 ' + W.lvl + '</div>' +
      '<div class="tt-rw">『' + W.runes.map(function (r) { return S.RUNES[r].name; }).join('・') + '』</div>' + lines.map(function (l) { return '<div class="tt-aff">' + l + '</div>'; }).join('') + '<div class="tt-sub">（加上每顆符石本身的屬性）</div>';
  };
})(window.Sango);

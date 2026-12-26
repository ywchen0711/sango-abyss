/*
 * 物品：底材、詞綴 (前綴 / 後綴)、品質 (普通 / 魔法 / 稀有 / 傳奇)、掉落、說明文字
 */
(function (S) {
  'use strict';

  S.SLOTS = { weapon: '武器', offhand: '副手', helm: '頭盔', armor: '鎧甲', gloves: '手套', boots: '靴子', belt: '腰帶', amulet: '項鍊', ring1: '戒指', ring2: '戒指' };
  S.SLOT_KEYS = Object.keys(S.SLOTS);
  S.QUALITY = {
    normal: { name: '普通', color: '#e8e8e8' },
    magic:  { name: '魔法', color: '#7080ff' },
    rare:   { name: '稀有', color: '#f8e040' },
    unique: { name: '傳奇', color: '#d8a040' }
  };

  // 武器：dmg 傷害倍率、spd 攻速倍率、ranged 遠程
  S.WEAPONS = {
    sword:    { names: ['短劍', '長劍', '青鋒劍', '龍泉劍'], dmg: 1.0, spd: 1.05 },
    axe:      { names: ['手斧', '戰斧', '開山斧', '宣花斧'], dmg: 1.2, spd: 0.9 },
    mace:     { names: ['木棒', '鐵錘', '狼牙棒', '雷公錘'], dmg: 1.1, spd: 0.95 },
    spear:    { names: ['木槍', '長槍', '點鋼槍', '龍膽槍'], dmg: 1.15, spd: 0.95 },
    staff:    { names: ['木杖', '鐵杖', '烏木杖', '玄冥杖'], dmg: 0.85, spd: 1.0, caster: 1 },
    wand:     { names: ['短杖', '骨杖', '幽冥杖', '招魂幡'], dmg: 0.7, spd: 1.1, caster: 1 },
    claw:     { names: ['拳刃', '鐵爪', '虎爪', '龍爪刃'], dmg: 0.9, spd: 1.2 },
    bow:      { names: ['短弓', '長弓', '鐵胎弓', '霸王弓'], dmg: 1.0, spd: 1.0, ranged: 1 },
    crossbow: { names: ['輕弩', '強弩', '連弩', '諸葛弩'], dmg: 1.15, spd: 0.85, ranged: 1 }
  };
  S.WEAPON_KEYS = Object.keys(S.WEAPONS);
  // 防具：def 防禦倍率；offhand 盾牌有格擋
  S.ARMORS = {
    offhand: { names: ['木盾', '鐵盾', '虎頭盾', '玄武盾'], def: 1.2, block: 20 },
    helm:    { names: ['頭巾', '鐵盔', '虎頭盔', '紫金冠'], def: 0.8 },
    armor:   { names: ['布衣', '皮甲', '鎖子甲', '明光鎧'], def: 1.6 },
    gloves:  { names: ['布手套', '皮手套', '鐵護手', '金絲手套'], def: 0.5 },
    boots:   { names: ['草鞋', '皮靴', '鐵靴', '踏雲靴'], def: 0.5 },
    belt:    { names: ['布帶', '皮帶', '鐵扣帶', '獅蠻帶'], def: 0.4 },
    amulet:  { names: ['護身符'], def: 0 },
    ring1:   { names: ['戒指'], def: 0 }
  };

  // 詞綴：[名稱, 最低物品等級, 最小值, 最大值]；on: 可出現的部位 (w 武器、a 防具、j 首飾、或部位名)
  S.PREFIXES = {
    wdmgPct:  { on: 'w', tiers: [['鋒利的', 1, 15, 30], ['殘暴的', 12, 31, 60], ['嗜血的', 26, 61, 100], ['滅世的', 45, 101, 150], ['弒神的', 62, 151, 210]] },
    dmgPct:   { on: 'w gloves amulet ring1', tiers: [['猛烈的', 6, 5, 10], ['凶悍的', 20, 11, 20], ['霸道的', 38, 21, 35], ['無雙的', 58, 36, 50]] },
    defPct:   { on: 'a', tiers: [['堅固的', 1, 15, 30], ['強化的', 12, 31, 60], ['神聖的', 26, 61, 100], ['不朽的', 45, 101, 140], ['金剛的', 62, 141, 190]] },
    life:     { on: 'aj', tiers: [['結實的', 1, 6, 15], ['強壯的', 10, 16, 30], ['巨人的', 24, 31, 50], ['泰坦的', 42, 51, 80], ['神話的', 60, 81, 115]] },
    lifePct:  { on: 'armor belt amulet helm', tiers: [['堅韌的', 10, 3, 6], ['不屈的', 28, 7, 12], ['永生的', 50, 13, 20]] },
    mana:     { on: 'aj w', tiers: [['靈動的', 1, 6, 15], ['睿智的', 10, 16, 30], ['玄妙的', 24, 31, 50], ['無量的', 44, 51, 80]] },
    manaPct:  { on: 'w helm amulet ring1', tiers: [['澄明的', 12, 5, 10], ['浩瀚的', 32, 11, 20], ['如海的', 52, 21, 32]] },
    resAll:   { on: 'aj', tiers: [['七彩的', 8, 4, 8], ['彩虹的', 22, 9, 15], ['稜鏡的', 40, 16, 22], ['天穹的', 58, 23, 30]] },
    resFire:  { on: 'aj', tiers: [['赤紅的', 1, 8, 15], ['烈陽的', 14, 16, 30], ['祝融的', 34, 31, 45]] },
    resCold:  { on: 'aj', tiers: [['天藍的', 1, 8, 15], ['冰川的', 14, 16, 30], ['玄冥的', 34, 31, 45]] },
    resLight: { on: 'aj', tiers: [['金黃的', 1, 8, 15], ['雷鳴的', 14, 16, 30], ['雷公的', 34, 31, 45]] },
    resPoison:{ on: 'aj', tiers: [['翠綠的', 1, 8, 15], ['碧玉的', 14, 16, 30], ['神農的', 34, 31, 45]] },
    fireDmg:  { on: 'wj', tiers: [['燃燒的', 1, 2, 5], ['烈焰的', 14, 6, 14], ['焚天的', 30, 15, 30], ['業火的', 52, 31, 55]] },
    coldDmg:  { on: 'wj', tiers: [['寒霜的', 1, 2, 5], ['冰封的', 14, 6, 14], ['極寒的', 30, 15, 30], ['絕對零度的', 52, 31, 55]] },
    lightDmg: { on: 'wj', tiers: [['電光的', 1, 1, 8], ['雷霆的', 14, 3, 20], ['天雷的', 30, 6, 40], ['九霄的', 52, 12, 75]] },
    poisonDmg:{ on: 'wj', tiers: [['有毒的', 1, 4, 8], ['劇毒的', 14, 10, 24], ['瘟疫的', 30, 26, 50], ['萬毒的', 52, 51, 95]] },
    firePct:  { on: 'w helm amulet', tiers: [['火紋的', 10, 6, 12], ['炎神的', 28, 13, 25], ['朱雀的', 48, 26, 40]] },
    coldPct:  { on: 'w helm amulet', tiers: [['霜紋的', 10, 6, 12], ['冰神的', 28, 13, 25], ['玄武的', 48, 26, 40]] },
    lightPct: { on: 'w helm amulet', tiers: [['雷紋的', 10, 6, 12], ['雷神的', 28, 13, 25], ['青龍的', 48, 26, 40]] },
    poisonPct:{ on: 'w helm amulet', tiers: [['毒紋的', 10, 6, 12], ['毒神的', 28, 13, 25], ['蠱王的', 48, 26, 40]] },
    spellPct: { on: 'w j', tiers: [['術士的', 6, 5, 12], ['大師的', 20, 13, 25], ['天師的', 38, 26, 40], ['仙人的', 56, 41, 58]] },
    skillsAll:{ on: 'w amulet helm', tiers: [['天選的', 36, 1, 1], ['神授的', 64, 2, 2]] },
    skillsClass: { on: 'w amulet helm gloves', tiers: [['', 10, 1, 1], ['', 30, 2, 2], ['', 55, 3, 3]], cls: 1 },
    pierce:   { on: 'w gloves', tiers: [['穿刺的', 12, 5, 10], ['破甲的', 30, 11, 20], ['貫日的', 50, 21, 32]] },
    auraPct:  { on: 'offhand helm amulet', tiers: [['號令的', 15, 5, 10], ['天威的', 35, 11, 20], ['神諭的', 55, 21, 32]] },
    block:    { on: 'offhand', tiers: [['格擋的', 6, 3, 6], ['銅牆的', 24, 7, 12], ['天盾的', 46, 13, 18]] },
    mf:       { on: 'aj', tiers: [['幸運的', 4, 5, 15], ['寶藏的', 20, 16, 30], ['天賜的', 40, 31, 50]] },
    minionPct:{ on: 'w helm amulet', tiers: [['統領的', 8, 10, 20], ['君王的', 25, 21, 40], ['帝王的', 45, 41, 65]] }
  };
  S.SUFFIXES = {
    str:   { on: 'wa j', tiers: [['之力', 1, 1, 5], ['之巨力', 12, 6, 12], ['之神力', 28, 13, 20], ['之霸王', 48, 21, 30]] },
    dex:   { on: 'wa j', tiers: [['之巧', 1, 1, 5], ['之靈巧', 12, 6, 12], ['之神巧', 28, 13, 20], ['之鬼手', 48, 21, 30]] },
    vit:   { on: 'a j', tiers: [['之壯', 1, 1, 5], ['之強健', 12, 6, 12], ['之不死', 28, 13, 20], ['之長生', 48, 21, 30]] },
    ene:   { on: 'w a j', tiers: [['之智', 1, 1, 5], ['之睿智', 12, 6, 12], ['之通神', 28, 13, 20], ['之天機', 48, 21, 30]] },
    ias:   { on: 'w gloves', tiers: [['之速', 4, 5, 10], ['之迅捷', 16, 11, 20], ['之神速', 32, 21, 30], ['之光陰', 54, 31, 40]] },
    fcr:   { on: 'w amulet ring1 gloves', tiers: [['之慧', 6, 5, 10], ['之奇才', 20, 11, 20], ['之天才', 38, 21, 30]] },
    frw:   { on: 'boots', tiers: [['之行', 1, 10, 15], ['之疾風', 14, 16, 25], ['之追風', 30, 26, 35], ['之縮地', 52, 36, 45]] },
    leech: { on: 'w ring1 amulet gloves', tiers: [['之蚊', 4, 2, 4], ['之蝙蝠', 16, 5, 8], ['之吸血鬼', 36, 9, 12]] },
    mleech:{ on: 'w ring1 amulet', tiers: [['之吸魔', 6, 2, 4], ['之噬魔', 18, 5, 7], ['之吞天', 40, 8, 10]] },
    regen: { on: 'a j', tiers: [['之再生', 1, 1, 3], ['之復甦', 16, 4, 8], ['之不滅', 36, 9, 15]] },
    mregen:{ on: 'helm amulet ring1 offhand', tiers: [['之冥想', 8, 20, 40], ['之入定', 26, 41, 80], ['之天人', 46, 81, 130]] },
    crit:  { on: 'w gloves amulet', tiers: [['之致命', 8, 3, 6], ['之殺戮', 24, 7, 12], ['之斬首', 44, 13, 18]] },
    lifeOnKill: { on: 'w a', tiers: [['之吞噬', 4, 2, 5], ['之饕餮', 18, 6, 12], ['之噬魂', 38, 13, 22]] },
    manaOnKill: { on: 'w helm ring1', tiers: [['之汲靈', 6, 1, 3], ['之奪魄', 22, 4, 8], ['之收魂', 42, 9, 15]] },
    gf:    { on: 'aj', tiers: [['之貪婪', 1, 20, 40], ['之財神', 16, 41, 80], ['之聚寶盆', 36, 81, 140]] },
    def:   { on: 'a', tiers: [['之守護', 1, 5, 15], ['之鐵壁', 16, 16, 40], ['之城牆', 36, 41, 90], ['之山岳', 56, 91, 140]] },
    dodge: { on: 'boots armor gloves', tiers: [['之輕盈', 6, 2, 4], ['之鬼魅', 24, 5, 8], ['之無影', 46, 9, 13]] },
    thorns:{ on: 'armor offhand', tiers: [['之荊棘', 4, 3, 8], ['之刺蝟', 18, 9, 24], ['之鐵蒺藜', 38, 25, 50]] },
    xpPct: { on: 'j helm', tiers: [['之學識', 10, 3, 6], ['之博學', 34, 7, 11]] },
    minDmg:{ on: 'w ring1 gloves', tiers: [['之沉', 4, 1, 3], ['之重', 20, 4, 9], ['之千鈞', 42, 10, 18]] },
    maxDmg:{ on: 'w ring1 gloves', tiers: [['之鋒', 1, 1, 4], ['之銳', 12, 5, 10], ['之破', 28, 11, 20], ['之滅', 48, 21, 35]] }
  };

  // 中綴：底材的材質 (夾在前綴和底材中間)。k 是實際加的數值
  S.INFIXES = {
    m_steel:  { k: 'maxDmg',  on: 'w', tiers: [['精鋼', 1, 2, 5], ['百煉鋼', 20, 6, 14], ['烏金', 45, 15, 30]] },
    m_cold:   { k: 'coldDmg', on: 'w', tiers: [['寒鐵', 1, 2, 6], ['玄冰鐵', 22, 8, 20], ['萬年寒鐵', 48, 22, 45]] },
    m_copper: { k: 'fireDmg', on: 'w', tiers: [['赤銅', 1, 2, 6], ['火精銅', 22, 8, 20], ['祝融銅', 48, 22, 45]] },
    m_meteor: { k: 'pierce',  on: 'w gloves', tiers: [['隕鐵', 8, 3, 6], ['天外隕鐵', 30, 7, 14], ['星辰鐵', 55, 15, 24]] },
    m_blood:  { k: 'leech',   on: 'w ring1 amulet', tiers: [['血玉', 6, 1, 3], ['赤血玉', 28, 4, 6]] },
    m_bronze: { k: 'def',     on: 'a', tiers: [['青銅', 1, 4, 10], ['玄鐵', 20, 12, 30], ['金剛', 45, 32, 70]] },
    m_silk:   { k: 'dodge',   on: 'armor gloves boots', tiers: [['天蠶', 8, 1, 3], ['冰蠶', 30, 4, 7]] },
    m_jade:   { k: 'resAll',  on: 'aj', tiers: [['白玉', 6, 2, 5], ['羊脂玉', 26, 6, 10], ['和闐玉', 50, 11, 16]] },
    m_gold:   { k: 'mf',      on: 'aj', tiers: [['鎏金', 4, 4, 10], ['赤金', 24, 11, 22]] },
    m_amber:  { k: 'mana',    on: 'w j helm', tiers: [['琥珀', 1, 4, 10], ['蜜蠟', 22, 12, 28], ['龍涎', 46, 30, 55]] }
  };

  // 特殊底材：每種武器 / 防具的第 4 個名字只在指定區域掉落 (t 地城主題、w 天下行地區)
  // 在那個區域掉的裝備有 12% 機會是特殊底材：爆率 ×3，還自帶一條數值
  S.SPECIAL_BASES = [
    { kind: 'sword',    at: ['t4', 'w4'],  imp: ['crit', 4, 10] },
    { kind: 'axe',      at: ['t0', 'w3'],  imp: ['wdmgPct', 20, 45] },
    { kind: 'mace',     at: ['t5', 'w5'],  imp: ['fireDmg', 6, 20] },
    { kind: 'spear',    at: ['w0', 'w9'],  imp: ['pierce', 6, 15] },
    { kind: 'staff',    at: ['t2', 'w10'], imp: ['spellPct', 10, 25] },
    { kind: 'wand',     at: ['t2', 'w9'],  imp: ['minionPct', 15, 35] },
    { kind: 'claw',     at: ['t1', 'w8'],  imp: ['ias', 8, 18] },
    { kind: 'bow',      at: ['t3', 'w6'],  imp: ['maxDmg', 5, 15] },
    { kind: 'crossbow', at: ['w11', 'w1'], imp: ['pierce', 8, 18] },
    { slot: 'offhand',  at: ['w11', 't1'], imp: ['block', 4, 10] },
    { slot: 'helm',     at: ['w2', 't5'],  imp: ['auraPct', 6, 15] },
    { slot: 'armor',    at: ['w4', 'w0'],  imp: ['lifePct', 5, 12] },
    { slot: 'gloves',   at: ['w7', 't3'],  imp: ['ias', 5, 12] },
    { slot: 'boots',    at: ['w10', 'w6'], imp: ['frw', 10, 20] },
    { slot: 'belt',     at: ['w1', 'w8'],  imp: ['life', 15, 40] }
  ];

  S.UNIQUE_NAMES = {
    weapon: ['青龍偃月', '方天畫戟', '倚天', '青釭', '丈八蛇矛', '雌雄雙股', '七星寶刀', '養由基弓', '古錠刀', '鐵脊蛇矛'],
    offhand: ['八卦盾', '藤牌', '玄武甲盾'], helm: ['紫金冠', '虎頭盔', '鳳翅盔'], armor: ['明光鎧', '獸面吞頭鎧', '黃金甲'],
    gloves: ['金絲手', '鐵臂'], boots: ['踏雪', '赤兔靴'], belt: ['獅蠻帶', '玉帶'], amulet: ['傳國玉璽', '八卦護心鏡', '和氏璧'],
    ring1: ['麒麟戒', '鳳凰環', '蟠龍戒']
  };

  function rnd(a, b) { return a + Math.floor(S.rand() * (b - a + 1)); }
  function pick(a) { return a[Math.floor(S.rand() * a.length)]; }
  S.rand = Math.random;
  var seq = 1;
  S.newId = function () { return Date.now().toString(36) + (seq++).toString(36); };

  // ---- 數值的隨機：固定部分 + 很大的隨機部分 ----
  // 大部分落在物品等級 ±20% 附近；但有很小的機率往上爆，最高可以爆到終關 (物品等級 100) 的水準。
  // 每一項 (基礎傷害、防禦、每條詞綴) 各自骰，所以同一把武器可以天差地別。
  var LUCK_END = 100, LUCK_P = 0.015, LUCK_POW = 5;
  S.luckLvl = function (ilvl, p) {
    var normal = ilvl * (0.7 + 0.6 * Math.pow(S.rand(), 1.4));
    var jump = S.rand() < (p || LUCK_P) ? Math.max(0, LUCK_END - ilvl) * Math.pow(S.rand(), LUCK_POW) : 0;   // 每一項：爆到一半距離約 0.15%、到 80% 約 0.05%
    var eff = Math.max(1, normal + jump);
    return { lv: eff, lk: Math.max(0, Math.min(1, (eff - ilvl * 1.3) / Math.max(1, LUCK_END - ilvl * 1.3))) };
  };
  // 掉落區域：決定物品等級以外的「數值分布」(越難的區域越容易爆，特殊區域更容易)
  S.dropArea = function () {
    var L = S.G && S.G.L; if (!L || L.town) return null;
    if (L.city && S.Conq) return { key: 'c' + L.city, name: S.Conq.cityName(L.city), p: LUCK_P * [1, 1.6, 2.4][L.diff || 0] * (1 + (L.mlvl || 1) / 80) };
    var key = L.maze ? 'maze' : L.relief ? 'w' + L.region : L.themeIdx != null ? 't' + L.themeIdx : null;
    var name = L.relief ? S.Relief.WORLD[L.region].name : L.theme && L.theme.name;
    var p = LUCK_P * [1, 1.6, 2.4][L.diff || 0] * (L.relief && L.region >= 6 ? 1.3 : 1) * (L.maze ? 1 + L.maze / 40 : 1);   // 死亡迷宮：越深越好
    return { key: key, name: name, p: p };
  };
  // 逆天：每一條數值 (詞綴、基礎傷害/防禦、傳奇/套裝/符文之語的屬性與特效、鑲入的符石、套裝加成) 都各自有極低機率
  // 直接翻 2.2~3.5 倍，超過正常上限。每條約 0.05% (越難的區域越容易)，一件裝備大概幾百到上千件才一次。
  S.GOD_P = 0.0005;
  S.godRoll = function (mul) { return S.rand() < S.GOD_P * (mul || 1) ? 2.2 + Math.pow(S.rand(), 2) * 1.3 : 0; };
  S.GOD_COLOR = '#ff4060';
  S.LUCK_GRADES = [[0.8, '逆天', '#ff4060'], [0.5, '神品', '#ff9030'], [0.25, '極品', '#e8c040'], [0.08, '精品', '#90d0ff']];
  // 賣東西時保留「有特殊數值」的藍、黃裝：品相 (精品/極品/神品/逆天) 達到門檻，或有任何一條逆天
  S.KEEP_LEVELS = [['off', '不保留，照樣賣'], ['0.08', '精品以上'], ['0.25', '極品以上'], ['0.5', '神品以上'], ['0.8', '只留逆天']];
  S.keepSpecial = function (it, lvl) {
    if (!it || !lvl || lvl === 'off' || (it.q !== 'magic' && it.q !== 'rare')) return false;
    return (it.lk || 0) >= parseFloat(lvl) || !!it.godBase || (it.aff || []).some(function (a) { return a.god; });
  };
  S.luckGrade = function (lk) { for (var i = 0; i < S.LUCK_GRADES.length; i++) if (lk >= S.LUCK_GRADES[i][0]) return S.LUCK_GRADES[i]; return null; };
  // 把底材 (傷害 / 防禦) 換算到另一個等級：滅天會整件拉到終關
  S.liftBase = function (it, lv) {
    var from = it.bl || it.ilvl; if (!from || lv === from) return;
    if (it.bl0 == null) it.bl0 = from;
    if (it.dmg) { var r = baseScale(lv, 1.5) / baseScale(from, 1.5); it.dmg = [Math.max(1, Math.round(it.dmg[0] * r)), Math.max(2, Math.round(it.dmg[1] * r))]; }
    if (it.def) { var df = function (d) { return (2 + d * 1.5) * Math.pow(1.02, d); }; it.def = Math.max(1, Math.round(it.def * df(lv) / df(from))); }
    it.bl = Math.round(lv);
  };
  function baseScale(lv, tier) { return (3 + lv * 1.6) * Math.pow(1.025, lv) * (0.75 + tier * 0.12); }

  function slotTag(slot) { return slot === 'weapon' ? 'w' : (slot === 'amulet' || slot === 'ring1') ? 'j' : 'a'; }
  function affixOk(def, slot) {
    var on = def.on, tag = slotTag(slot);
    return on.split(/\s+/).some(function (p) { return p === slot || (p.length <= 2 && p.indexOf(tag) >= 0); });
  }

  // ilvl：物品等級   q：品質 (不給就隨機)   opts: { slot, kind, cls (偏好職業), mf }
  S.makeItem = function (ilvl, q, opts) {
    opts = opts || {};
    if (q === 'set' && S.makeSetItem) { var si = S.makeSetItem(ilvl, opts); if (si) return si; q = 'rare'; }
    if (q === 'unique' && S.makeFixedUnique && !opts.plain && Math.random() < 0.5) { var fu = S.makeFixedUnique(ilvl, opts); if (fu) return fu; }
    if (q === 'unique' && S.Legend && !opts.plain) return S.Legend.create(ilvl, opts);
    var slot = opts.slot || pick(['weapon', 'weapon', 'offhand', 'helm', 'armor', 'armor', 'gloves', 'boots', 'belt', 'amulet', 'ring1', 'ring1']);
    if (slot === 'ring2') slot = 'ring1';
    // 底材不分高低：同一個區域掉的短劍和長劍一樣強；第 4 個名字是只在特定區域掉的特殊底材
    var tier = 1.5, AR = opts.area !== undefined ? opts.area : S.dropArea(), P0 = AR ? AR.p : LUCK_P, SP = null;
    var it = { id: S.newId(), slot: slot, ilvl: ilvl, q: q || 'normal', aff: [] };
    if (AR && AR.key && !opts.plain && S.rand() < 0.12) {
      var sps = S.SPECIAL_BASES.filter(function (b) { return b.at.indexOf(AR.key) >= 0 && (b.slot ? b.slot === slot : slot === 'weapon' && (!opts.kind || opts.kind === b.kind)); });
      if (sps.length) { SP = pick(sps); if (SP.kind) opts = Object.assign({}, opts, { kind: SP.kind }); P0 *= 3; it.special = AR.name; }
    }
    var nameIdx = SP ? 3 : Math.floor(S.rand() * 3);
    var BL = S.luckLvl(ilvl, P0), scale = baseScale(BL.lv, tier);
    it.bl = Math.round(BL.lv); it.lk = BL.lk;
    if (slot === 'weapon') {
      var kind = opts.kind || (opts.cls && S.rand() < 0.5 ? S.CLASSES[opts.cls].weapon : pick(S.WEAPON_KEYS));
      var W = S.WEAPONS[kind];
      it.kind = kind;
      it.base = W.names[Math.min(nameIdx, W.names.length - 1)];
      var avg = scale * W.dmg * (W.ranged ? 0.95 : 1);
      var lo = 0.5 + S.rand() * 0.3, hi = 1.15 + S.rand() * 0.35;                  // 上下限的差距也隨機
      it.dmg = [Math.max(1, Math.round(avg * lo)), Math.max(2, Math.round(avg * hi))];
      it.spd = W.spd;
      if (W.ranged) it.ranged = 1;
    } else {
      var A = S.ARMORS[slot];
      it.base = A.names[Math.min(nameIdx, A.names.length - 1)];
      var dl = BL.lv;
      if (A.def) it.def = Math.max(1, Math.round((2 + dl * 1.5) * Math.pow(1.02, dl) * A.def * (0.8 + tier * 0.15) * (0.9 + S.rand() * 0.2)));
      if (A.block) it.block = Math.round(A.block + tier * 3 + (S.rand() * 6 - 2) + BL.lk * 12);
    }
    var gb = S.godRoll(P0 / LUCK_P);
    if (gb && (it.dmg || it.def)) {
      if (it.dmg) it.dmg = [Math.round(it.dmg[0] * gb), Math.round(it.dmg[1] * gb)];
      if (it.def) it.def = Math.round(it.def * gb);
      it.godBase = 1;
    }
    var nPre = 0, nSuf = 0;
    if (it.q === 'magic') { nPre = S.rand() < 0.6 ? 1 : 0; nSuf = nPre && S.rand() < 0.5 ? 0 : 1; if (!nPre && !nSuf) nSuf = 1; }
    if (it.q === 'rare') { var n = rnd(3, 6); nPre = Math.min(3, rnd(1, n - 1)); nSuf = Math.min(3, n - nPre); }
    if (it.q === 'unique') { nPre = 3; nSuf = 3; }
    it.p0 = P0;
    if (SP) { var IL = S.luckLvl(ilvl, P0), iv = SP.imp[1] + S.rand() * (SP.imp[2] - SP.imp[1]); it.aff.push({ k: SP.imp[0], v: Math.max(1, Math.round(iv * IL.lv / Math.max(1, ilvl))), g: 'imp', lk: IL.lk }); }
    var nMid = it.q === 'magic' ? (S.rand() < 0.35 ? 1 : 0) : it.q === 'rare' || it.q === 'unique' ? (S.rand() < 0.6 ? 1 : 0) : 0;
    addAffixes(it, S.PREFIXES, nPre, 'pre', opts.cls);
    addAffixes(it, S.INFIXES, nMid, 'mid', opts.cls);
    addAffixes(it, S.SUFFIXES, nSuf, 'suf', opts.cls);
    delete it.p0;
    if (P0 !== LUCK_P) it.ap = Math.round(P0 / LUCK_P * 100) / 100;      // 掉落區域的爆率倍數 (之後做成符文之語時用)
    if (it.q === 'unique') {                     // 傳奇：詞綴都取最高等級，另外加一條所有技能 +1
      it.aff.forEach(function (a) { a.v = Math.round(a.v * 1.35); });
      if (ilvl >= 15) it.aff.push({ k: 'skillsAll', v: 1 });
      it.uname = pick(S.UNIQUE_NAMES[slot]);
      if (it.dmg) it.dmg = [Math.round(it.dmg[0] * 1.3), Math.round(it.dmg[1] * 1.3)];
      if (it.def) it.def = Math.round(it.def * 1.3);
    }
    if (it.q === 'normal' && !opts.plain && S.maybeSockets) S.maybeSockets(it);
    if (it.q === 'rare') it.rname = pick(['血', '魂', '影', '龍', '虎', '鳳', '鬼', '雷', '霜', '炎']) + pick(['之牙', '之刃', '之握', '之心', '之眼', '之魄', '之怒', '之誓']);
    it.req = Math.min(S.REQ_MAX, Math.max(1, Math.floor(ilvl * 0.9)));                    // 需求等級只看掉落區域的難度 (物品等級)
    it.aff.forEach(function (a) { if (a.lk > it.lk) it.lk = a.lk; });
    if (it.godBase) it.lk = 1;
    if (it.lk < 0.02) delete it.lk;
    return it;
  };

  function addAffixes(it, table, n, kind, cls) {
    var keys = Object.keys(table).filter(function (k) { return affixOk(table[k], it.slot) && table[k].tiers[0][1] <= it.ilvl; });
    for (var i = 0; i < n && keys.length; i++) {
      var k = keys.splice(Math.floor(S.rand() * keys.length), 1)[0], def = table[k];
      var AL = S.luckLvl(it.ilvl, it.p0), ok = def.tiers.filter(function (t) { return t[1] <= Math.max(AL.lv, def.tiers[0][1]); });   // 運氣好可以骰到物品等級還不該出現的高階
      // 階級：傳奇一定最高；藍裝 55%、黃裝 40% 出到目前物品等級的最高階 (頂級)，其餘往下一兩階
      var topP = it.q === 'magic' ? 0.55 : 0.4, ti = ok.length - 1;
      if (it.q !== 'unique' && S.rand() >= topP) ti = Math.max(0, ti - 1 - (S.rand() < 0.35 ? 1 : 0));
      var t = ok[ti];
      // 數值：藍裝詞綴少，數值偏高 (取上半段)；黃裝整段隨機
      var lo = it.q === 'magic' ? Math.ceil((t[2] + t[3]) / 2) : t[2];
      var a = { k: def.k || k, v: rnd(lo, t[3]), n: t[0], g: kind };
      if (t[1] > it.ilvl) { a.lk = AL.lk; a.over = 1; }
      var gm = S.godRoll(it.p0 / LUCK_P);
      if (gm) { a.v = a.k === 'skillsAll' ? a.v + 1 + (gm > 3 ? 1 : 0) : Math.max(a.v + 1, Math.round(a.v * gm)); a.god = 1; a.lk = 1; }                     // 越級的詞綴
      if (t === def.tiers[def.tiers.length - 1]) a.top = 1;            // 整張表的最高階：頂級詞綴
      if (def.cls) { a.cls = cls && S.rand() < 0.7 ? cls : pick(S.CLASS_KEYS); a.n = S.CLASSES[a.cls].name + '之'; }
      it.aff.push(a);
    }
  }

  // 稀有藥水：洗技能點 / 洗能力點
  S.ELIXIRS = {
    skill: { name: '忘川之水', color: '#b070e0', desc: '喝下後忘掉所有技能，退回全部技能點（技能列也會清空）' },
    stat:  { name: '易筋洗髓丹', color: '#e0a040', desc: '喝下後重新分配體質，退回全部能力點' }
  };
  S.makeElixir = function (kind) { return { id: S.newId(), elixir: kind, q: 'normal', aff: [] }; };
  S.itemName = function (it) {
    if (it.elixir) return S.ELIXIRS[it.elixir].name;
    if (it.rune != null) return '「' + S.RUNES[it.rune].name + '」符石';
    if (it.q === 'runeword') return S.RUNEWORDS[it.rw].name;
    if (it.sockets && it.q === 'normal') return it.base + '（' + it.sockets + ' 孔）';
    if (it.potion) return it.potion === 'hp' ? '生命藥水' : '法力藥水';
    if (it.q === 'unique') return it.uname;
    if (it.q === 'set') return it.sname;
    if (it.q === 'rare') return it.rname;
    var pre = it.aff.filter(function (a) { return a.g === 'pre'; })[0], suf = it.aff.filter(function (a) { return a.g === 'suf'; })[0];
    var mid = it.aff.filter(function (a) { return a.g === 'mid'; })[0];
    return (pre ? pre.n : '') + (mid ? mid.n : '') + it.base + (suf ? suf.n : '');
  };
  // 極品以上的名字前面加上品相
  var nameRaw = S.itemName;
  S.MIE_GRADE = ['滅天', '#ff2828'];
  S.itemName = function (it) { var g = it.mie ? S.MIE_GRADE : it.lk >= 0.25 && S.luckGrade(it.lk); return (g ? (it.mie ? g[0] : g[1]) + '・' : '') + nameRaw(it); };
  S.itemColor = function (it) { return it.rune != null ? '#e09040' : it.sockets && it.q === 'normal' ? '#a8a8a8' : it.elixir ? S.ELIXIRS[it.elixir].color : it.potion ? (it.potion === 'hp' ? '#ff6060' : '#6080ff') : S.QUALITY[it.q].color; };

  S.statLine = function (k, v, a) {
    if (k === 'skillsClass') return '+' + v + ' ' + S.CLASSES[a.cls].name + '技能等級';
    if (k === 'skillsAll') return '+' + v + ' 所有技能等級';
    var name = S.STAT_NAMES[k] || k, pct = / %$/.test(name);
    return (v >= 0 ? '+' : '') + (Math.round(v * 10) / 10) + (pct ? '% ' + name.replace(' %', '') : ' ' + name);
  };

  S.itemValue = function (it) {
    if (it.potion) return 10;
    if (it.elixir) return 2000;
    if (it.rune != null) return Math.round(40 * Math.pow(it.rune + 1, 1.7));
    var m = { normal: it.sockets ? 2 : 1, magic: 3, rare: 7, set: 12, unique: 15, runeword: 16 }[it.q];
    return Math.round((10 + it.ilvl * it.ilvl * 0.6 + it.ilvl * 5) * m * (1 + it.aff.length * 0.15) * (1 + (it.lk || 0) * 6) * (it.mie ? 5 : 1));
  };

  S.itemTooltip = function (it, hero) {
    var h = '<div class="tt-name" style="color:' + S.itemColor(it) + '">' + S.itemName(it) + '</div>';
    if (it.rune != null) return h + S.runeTooltip(it) + '<div class="' + (hero && hero.lvl < it.req ? 'tt-bad' : 'tt-sub') + '">需求等級 ' + it.req + '</div>';
    if (it.elixir) return h + '<div class="tt-sub">稀有藥水</div><div>' + S.ELIXIRS[it.elixir].desc + '</div><div class="tt-sub">在背包裡點兩下使用</div>';
    if (it.potion) return h + '<div>' + (it.potion === 'hp' ? '回復 40% 生命 (Q)' : '回復 40% 法力 (E)') + '</div>';
    if (it.q === 'unique' || it.q === 'rare' || it.q === 'set' || it.q === 'runeword') h += '<div style="color:' + S.itemColor(it) + '">' + it.base + '</div>';
    h += '<div class="tt-sub">' + S.SLOTS[it.slot] + '　' + S.QUALITY[it.q].name + '　物品等級 ' + it.ilvl + '</div>';
    if (it.special) h += '<div style="color:#c0a0ff">特殊底材・只在「' + it.special + '」掉落</div>';
    var gr = it.lk && S.luckGrade(it.lk);
    if (it.mie) h += '<div style="color:' + S.MIE_GRADE[1] + ';font-weight:bold">品相：滅天（整件都是終關頂級的數值）</div>';
    else if (gr) h += '<div style="color:' + gr[2] + '">品相：' + gr[1] + (it.bl > it.ilvl * 1.3 ? '（基礎數值相當於物品等級 ' + it.bl + '）' : '') + '</div>';
    if (it.plv && !it.mie && it.plv > it.ilvl * 1.3) h += '<div class="tt-sub">特效威力相當於物品等級 ' + it.plv + '</div>';
    var GB = it.godBase ? ' <span style="color:' + S.GOD_COLOR + ';font-weight:bold">‼逆天</span>' : '';
    if (it.dmg) h += '<div>傷害：' + it.dmg[0] + ' - ' + it.dmg[1] + (it.ranged ? '（遠程）' : '') + '　攻速 ×' + it.spd + GB + '</div>';
    if (it.def) h += '<div>防禦：' + it.def + (it.dmg ? '' : GB) + '</div>';
    if (it.block) h += '<div>格擋：' + it.block + '%</div>';
    it.aff.forEach(function (a) { h += '<div class="tt-aff' + (a.v < 0 ? ' tt-neg' : '') + (a.top ? ' tt-top' : '') + '"' + (a.god ? ' style="color:' + S.GOD_COLOR + ';font-weight:bold"' : a.over ? ' style="color:#ff9030"' : '') + '>' + S.statLine(a.k, a.v, a) + (a.god ? ' ‼逆天' : a.top ? ' ★' : '') + (a.over && !a.god ? ' ⇡越級' : '') + '</div>'; });
    if (it.gen && S.Legend) h += S.Legend.tooltip(it);
    if (it.sockets && S.socketTooltip) h += S.socketTooltip(it);
    if (it.q === 'set' && S.setTooltip) h += S.setTooltip(it, hero);
    if (S.fitClasses) {                                   // 適合哪些職業
      var fc = S.fitClasses(it), my = hero && hero.cls;
      h += '<div class="tt-sub">適合：' + (fc.length === S.CLASS_KEYS.length ? '所有職業' : fc.length ? fc.map(function (c) { return c === my ? '<b style="color:#d8c890">' + S.CLASSES[c].name + '</b>' : S.CLASSES[c].name; }).join('、') : '沒有職業特別適合') + '</div>';
    }
    it.req = Math.min(S.REQ_MAX, it.req || 1);
    var low = hero && hero.lvl < it.req;
    h += '<div class="' + (low ? 'tt-bad' : 'tt-sub') + '">需求等級 ' + it.req + '</div>';
    h += '<div class="tt-sub">價值 ' + S.itemValue(it) + ' 金</div>';
    return h;
  };
  // ---- 每個職業適合的裝備 ----
  // 武器：跟職業本來的武器同一類 (近戰 / 遠程 / 法杖)；詞綴：職業專屬的屬性 (力量/敏捷、武器/法術、召喚、光環) 用得到的比用不到的多
  var FIT = { str: 'STR', dex: 'DEX', wdmgPct: 'PHYS', ias: 'PHYS', minDmg: 'PHYS', maxDmg: 'PHYS', leech: 'PHYS', pierce: 'PIERCE',
    spellPct: 'SPELL', fcr: 'SPELL', ene: 'SPELL', mana: 'SPELL', manaPct: 'SPELL', mregen: 'SPELL', manaShield: 'SPELL', mleech: 'SPELL',
    minionPct: 'MINION', auraPct: 'AURA' };
  S.CLASS_FIT = { berserker: 'STR PHYS', guardian: 'STR PHYS AURA', ranger: 'DEX PHYS PIERCE', elementalist: 'SPELL', necro: 'SPELL MINION',
    assassin: 'DEX PHYS', beastmaster: 'STR PHYS MINION SPELL', monk: 'DEX PHYS AURA', lancer: 'STR PHYS MINION AURA PIERCE',
    engineer: 'DEX PHYS PIERCE MINION', qinshi: 'SPELL AURA MINION', jianxian: 'DEX PHYS SPELL' };
  function wcat(kind) { var W = S.WEAPONS[kind] || {}; return W.ranged ? 'r' : W.caster ? 'c' : 'm'; }
  S.classFit = function (it, cls) {
    if (!it || it.potion || it.elixir || it.rune != null || !S.CLASSES[cls]) return false;
    if (it.slot === 'weapon' && it.kind && wcat(it.kind) !== wcat(S.CLASSES[cls].weapon)) return false;
    var want = S.CLASS_FIT[cls] || '', good = 0, bad = 0, mine = false;
    (it.aff || []).forEach(function (a) {
      if (a.k === 'skillsClass') { if (a.cls === cls) mine = true; else bad += 3; return; }
      var tag = FIT[a.k]; if (!tag || a.v <= 0) return;
      if (want.indexOf(tag) >= 0) good++; else bad++;
    });
    return mine || good >= bad;
  };
  S.fitClasses = function (it) { return S.CLASS_KEYS.filter(function (c) { return S.classFit(it, c); }); };

  // 掉落品質：mf 越高越容易出稀有 (遞減)
  S.rollQuality = function (mf, bonus) {
    var r = S.rand(), b = bonus || 1;
    var eff = function (x) { return 1 + x * 2.5 / (x + 250); };
    // 傳奇 0.24%、套裝 0.15% (傳奇在 2026-12 加倍)
    if (r < 0.0024 * b * eff(mf)) return 'unique';
    if (r < 0.0039 * b * eff(mf)) return 'set';
    if (r < 0.07 * b * eff(mf * 1.2)) return 'rare';
    if (r < 0.36 * b * (1 + mf / 100)) return 'magic';
    return 'normal';
  };
})(window.Sango);

/*
 * 霸王之路・魔域 —— 資料：十個職業 × 二十個技能、怪物、主題
 * 技能類型 (type)：
 *   melee  近戰武器攻擊   pct: 武器傷害加成 %   hits / aoe(格) / stun / knock / bleed / leech / crit / elem
 *   shot   武器投射物     pct / count / spread / pierce / explode / chain / homing / elem / poison / slow
 *   spin   武器範圍攻擊   pct / radius
 *   bolt   法術投射物     elem / base / count / spread / pierce / explode / chain / homing / slow / speed
 *   nova   以自己為中心   elem / base / radius / slow / stun / weapon (以武器傷害計)
 *   area   指定地點       elem / base / radius / delay / dur (持續傷害，每 0.5 秒一次) / slow / stun
 *   buff   增益           stats: { 鍵: [1 級數值, 每級增加] } / dur / party
 *   aura   光環 (同時一個) stats 或 dps(elem) / radius
 *   summon 召喚           minion / count / per (每幾級多一隻) / hp / dmg
 *   passive 被動          stats: { 鍵: 每級數值 }
 *   dash   衝向目標再打   pct / range / aoe / stun / blink (瞬移，不攻擊)
 *   trap   放置機關       elem / base / rate / dur / shot(發射的投射物設定) / max
 *   curse  詛咒範圍內敵人 radius / dur / debuff: { def / dmg / slow / res / leech / stun }
 *   heal   治療           pct (最大生命 %) / per / party / cleanse
 */
window.Abyss = window.Sango = window.Sango || {};
(function (S) {
  'use strict';
  S.REQ_MAX = 99;   // 裝備需求等級上限 (等級上限也是 99)

  S.ELEMS = { phys: '物理', fire: '火焰', cold: '冰冷', light: '閃電', poison: '毒素', magic: '魔法' };
  S.ELEM_COLOR = { phys: '#f0f0f0', fire: '#ff7020', cold: '#80d8ff', light: '#fff060', poison: '#80e040', magic: '#d080ff' };

  // 能力名稱 (物品詞綴、被動、增益共用)
  S.STAT_NAMES = {
    str: '力量', dex: '敏捷', vit: '體力', ene: '精力', life: '生命', mana: '法力', lifePct: '生命 %', manaPct: '法力 %',
    dmgPct: '傷害 %', wdmgPct: '武器傷害 %', spellPct: '法術傷害 %', firePct: '火焰傷害 %', coldPct: '冰冷傷害 %',
    lightPct: '閃電傷害 %', poisonPct: '毒素傷害 %', def: '防禦', defPct: '防禦 %', ias: '攻擊速度 %', fcr: '施法速度 %',
    frw: '移動速度 %', crit: '致命一擊 %', leech: '生命吸取 %', mleech: '法力吸取 %', regen: '每秒回復生命', mregen: '法力回復 %',
    resAll: '所有抗性 %', resFire: '火焰抗性 %', resCold: '冰冷抗性 %', resLight: '閃電抗性 %', resPoison: '毒素抗性 %',
    block: '格擋 %', thorns: '反傷', dodge: '閃避 %', minionPct: '召喚物強度 %', mf: '找到魔法物品 %', gf: '金幣掉落 %',
    skillsAll: '所有技能等級', skillsClass: '職業技能等級', lifeOnKill: '殺敵回復生命', manaOnKill: '殺敵回復法力', xpPct: '經驗 %', revive: '復活回復生命 %', reviveCdr: '復活冷卻縮短 %',
    minDmg: '最小傷害', maxDmg: '最大傷害', fireDmg: '附加火焰傷害', coldDmg: '附加冰冷傷害', lightDmg: '附加閃電傷害',
    poisonDmg: '附加毒素傷害', auraPct: '光環效果 %', pierce: '穿透 %', manaShield: '法力護盾 %'
  };

  // ---- 職業 ----
  // sprite: 沿用霸王之路2 的點陣圖；pal: 盔甲顏色；attr: 起始能力；main: 武器傷害吃哪個能力
  S.CLASSES = {
    berserker: { name: '狂戰士', sprite: 'halberd',   pal: { a: '#c84028', b: '#f0b070' }, attr: [30, 20, 25, 10], main: 'str',
                 weapon: 'axe', desc: '揮舞巨戟衝進敵陣，靠戰吼強化自己與隊友。' },
    guardian:  { name: '鐵衛',   sprite: 'shield',    pal: { a: '#f0e8c0', b: '#d0a030' }, attr: [25, 20, 25, 15], main: 'str',
                 weapon: 'sword', desc: '舉盾守護，光環讓身邊的夥伴更強。' },
    ranger:    { name: '遊俠',   sprite: 'archer',    pal: { a: '#60a050', b: '#c0e080' }, attr: [20, 30, 20, 15], main: 'dex',
                 weapon: 'bow', desc: '遠距離放箭，火、冰、雷各種箭矢。' },
    elementalist: { name: '方士', sprite: 'sorcerer', pal: { a: '#5070e0', b: '#a0c0ff' }, attr: [10, 20, 15, 35], main: 'str',
                 weapon: 'staff', desc: '操縱火焰、寒冰與雷電的法術專家。' },
    necro:     { name: '鬼師',   sprite: 'strategist', pal: { a: '#403850', b: '#90e0a0' }, attr: [15, 20, 15, 30], main: 'str',
                 weapon: 'wand', desc: '召喚骷髏與屍魔作戰，用詛咒削弱敵人。' },
    assassin:  { name: '刺客',   sprite: 'assassin',  pal: { a: '#383040', b: '#e04060' }, attr: [20, 30, 20, 20], main: 'dex',
                 weapon: 'claw', desc: '連擊蓄勁，布置機關，化身為影。' },
    beastmaster: { name: '獸王', sprite: 'rattan',    pal: { a: '#a07040', b: '#e0c080' }, attr: [25, 20, 25, 20], main: 'str',
                 weapon: 'mace', desc: '帶著狼群與巨熊，呼喚風暴與火山。' },
    monk:      { name: '武僧',   sprite: 'spear',     pal: { a: '#e8a030', b: '#f8e0a0' }, attr: [25, 25, 20, 20], main: 'dex',
                 weapon: 'staff', desc: '拳腳連擊，以內氣治療與護身。' },
    lancer:    { name: '槍騎',   sprite: 'cavalry',   pal: { a: '#3060c0', b: '#f0f0f8' }, attr: [30, 25, 25, 10], main: 'str',
                 weapon: 'spear', desc: '策馬衝鋒，號令兵士與戰旗。' },
    engineer:  { name: '機關師', sprite: 'crossbow',  pal: { a: '#707880', b: '#f0c040' }, attr: [20, 25, 20, 25], main: 'dex',
                 weapon: 'crossbow', desc: '連弩與機關塔，火藥炸開一切。' },
    qinshi:    { name: '琴師',   sprite: 'strategist', pal: { a: '#f4eee0', b: '#c03850' }, attr: [10, 25, 20, 30], main: 'dex',
                 weapon: 'wand', desc: '以樂為兵：音波、迴響、曲境，琴弦也能殺人。' },
    jianxian:  { name: '劍仙',   sprite: 'assassin',  pal: { a: '#3a90e0', b: '#3a90e0', n: '#dce8f8', N: '#8aa8d0' }, attr: [20, 30, 15, 20], main: 'dex',
                 weapon: 'sword', desc: '御劍千里，飛劍、劍陣、劍心合一。' }
  };
  S.CLASS_KEYS = Object.keys(S.CLASSES);

  // ---- 召喚物 ----
  S.MINIONS = {
    skeleton: { name: '骷髏兵', sprite: 'spear',   pal: { a: '#c8c2ac', b: '#8a8676', s: '#c8c2ac' }, hp: 1.0, dmg: 1.0, ai: 'melee' },
    skelMage: { name: '骷髏術士', sprite: 'sorcerer', pal: { a: '#c8c2ac', b: '#60a0d0', s: '#c8c2ac' }, hp: 0.7, dmg: 1.0, ai: 'caster', elem: 'cold' },
    golem:    { name: '屍魔',   sprite: 'bear',    pal: { d: '#506040', o: '#102010', e: '#ff4040', n: '#203020' }, hp: 3.0, dmg: 1.2, ai: 'melee', scale: 1.3 },
    bloodGolem: { name: '血魔', sprite: 'bear',    pal: { d: '#a01818', o: '#300000', e: '#ffff60', n: '#400000' }, hp: 2.5, dmg: 1.4, ai: 'melee', scale: 1.3, leech: 1 },
    wisp:     { name: '鬼火',   sprite: 'snake',   pal: { g: '#60a0ff', G: '#3050c0', o: '#102040', e: '#ffffff', t: '#80ffff' }, hp: 0.6, dmg: 1.2, ai: 'caster', elem: 'fire', fly: 1 },
    decoy:    { name: '誘餌',   sprite: 'archer',  pal: { a: '#a0ffa0', b: '#60c060' }, hp: 2.0, dmg: 0.6, ai: 'ranged', taunt: 1 },
    shadow:   { name: '影子',   sprite: 'assassin', pal: { a: '#202028', b: '#6060a0', s: '#404050' }, hp: 1.5, dmg: 1.5, ai: 'melee' },
    shadowLord: { name: '影武者', sprite: 'assassin', pal: { a: '#101018', b: '#c040ff', s: '#303040' }, hp: 2.5, dmg: 2.2, ai: 'melee', scale: 1.2 },
    wolf:     { name: '戰狼',   sprite: 'wolf',    pal: null, hp: 0.9, dmg: 1.0, ai: 'melee', fast: 1 },
    bear:     { name: '巨熊',   sprite: 'bear',    pal: null, hp: 3.2, dmg: 1.6, ai: 'melee', scale: 1.3 },
    snake:    { name: '毒藤蛇', sprite: 'snake',   pal: null, hp: 0.8, dmg: 0.8, ai: 'melee', poison: 1 },
    tiger:    { name: '猛虎',   sprite: 'tiger',   pal: null, hp: 2.0, dmg: 2.0, ai: 'melee', fast: 1, scale: 1.1 },
    spearman: { name: '長槍兵', sprite: 'spear',   pal: { a: '#f0f0f8', b: '#6888e8' }, hp: 1.3, dmg: 1.0, ai: 'melee' },
    bowman:   { name: '弓兵',   sprite: 'archer',  pal: { a: '#f0f0f8', b: '#6888e8' }, hp: 0.9, dmg: 1.0, ai: 'ranged' },
    rider:    { name: '騎兵',   sprite: 'cavalry', pal: { a: '#f0f0f8', b: '#6888e8' }, hp: 2.0, dmg: 1.6, ai: 'melee', fast: 1 },
    ox:       { name: '木牛',   sprite: 'boar',    pal: { d: '#a07030', o: '#402010', e: '#ffd040', n: '#806040' }, hp: 4.0, dmg: 0.8, ai: 'melee', taunt: 1, scale: 1.2 },
    automaton: { name: '機關人', sprite: 'shield', pal: { a: '#909aa8', b: '#f0c040', s: '#b0b8c0' }, hp: 3.0, dmg: 1.8, ai: 'melee', scale: 1.2 }
  };

  // ---- 技能：見 trees.js (每個職業 20 棵技能樹 × 5 個技能) ----

  // ---- 怪物 ----
  // ai: melee / ranged / caster / charger   hp, dmg: 倍率   elem: 攻擊元素   speed: 移動速度 (格/秒)
  S.MONSTERS = {
    wolf:      { name: '野狼', sprite: 'wolf', hp: 0.8, dmg: 0.9, speed: 4.2, ai: 'melee', xp: 1 },
    boar:      { name: '野豬', sprite: 'boar', hp: 1.3, dmg: 1.0, speed: 3.2, ai: 'charger', xp: 1.2 },
    bandit:    { name: '山賊', sprite: 'spear', pal: { a: '#806040', b: '#c0a060' }, hp: 1.0, dmg: 1.0, speed: 3.0, ai: 'melee', xp: 1 },
    banditBow: { name: '弓賊', sprite: 'archer', pal: { a: '#806040', b: '#c0a060' }, hp: 0.7, dmg: 0.8, speed: 3.0, ai: 'ranged', xp: 1.1 },
    bear:      { name: '黑熊', sprite: 'bear', hp: 2.2, dmg: 1.4, speed: 2.6, ai: 'melee', xp: 1.8, scale: 1.2 },
    snake:     { name: '毒蛇', sprite: 'snake', hp: 0.7, dmg: 0.8, speed: 3.4, ai: 'melee', poison: 1, xp: 1 },
    caveShaman:{ name: '洞穴巫', sprite: 'sorcerer', pal: { a: '#604080', b: '#c080ff' }, hp: 0.8, dmg: 1.0, speed: 2.6, ai: 'caster', elem: 'fire', xp: 1.4 },
    brigand:   { name: '盜匪', sprite: 'halberd', pal: { a: '#504838', b: '#a09070' }, hp: 1.3, dmg: 1.2, speed: 3.0, ai: 'melee', xp: 1.3 },
    zombie:    { name: '殭屍', sprite: 'spear', pal: { a: '#607850', b: '#90a878', s: '#98b080' }, hp: 1.6, dmg: 1.1, speed: 1.8, ai: 'melee', xp: 1.1 },
    skelBow:   { name: '骷髏弓手', sprite: 'archer', pal: { a: '#c8c2ac', b: '#8a8676', s: '#c8c2ac' }, hp: 0.8, dmg: 0.9, speed: 2.8, ai: 'ranged', xp: 1.2 },
    ghost:     { name: '怨靈', sprite: 'sorcerer', pal: { a: '#a0b0d0', b: '#e0f0ff', s: '#c0d0e0' }, hp: 0.9, dmg: 1.1, speed: 3.2, ai: 'caster', elem: 'cold', xp: 1.4 },
    tombGuard: { name: '屍將', sprite: 'shield', pal: { a: '#506048', b: '#c0b060', s: '#98b080' }, hp: 2.0, dmg: 1.2, speed: 2.4, ai: 'melee', xp: 1.6 },
    scorpion:  { name: '沙蠍', sprite: 'snake', pal: { g: '#c09040', G: '#806020', o: '#302008', e: '#ff3020', t: '#ff6040' }, hp: 1.0, dmg: 1.0, speed: 3.6, ai: 'melee', poison: 1, xp: 1.1 },
    desertRaider: { name: '沙盜', sprite: 'assassin', pal: { a: '#c0a060', b: '#803020' }, hp: 1.0, dmg: 1.2, speed: 3.8, ai: 'melee', xp: 1.3 },
    warElephant: { name: '戰象', sprite: 'elephant', hp: 3.0, dmg: 1.6, speed: 2.2, ai: 'charger', xp: 2.2, scale: 1.2 },
    xbowman:   { name: '弩手', sprite: 'crossbow', pal: { a: '#a08050', b: '#604020' }, hp: 0.9, dmg: 1.1, speed: 2.8, ai: 'ranged', xp: 1.3 },
    snowWolf:  { name: '雪狼', sprite: 'wolf', pal: { f: '#e8f0f8', d: '#a0b0c8', o: '#304050', e: '#60c0ff', n: '#304050' }, hp: 1.0, dmg: 1.0, speed: 4.4, ai: 'melee', elem: 'cold', xp: 1.2 },
    iceBear:   { name: '冰熊', sprite: 'bear', pal: { d: '#d8e8f0', o: '#304050', e: '#2060c0', n: '#90a0b0' }, hp: 2.4, dmg: 1.5, speed: 2.6, ai: 'melee', elem: 'cold', xp: 2, scale: 1.2 },
    iceWitch:  { name: '冰巫', sprite: 'strategist', pal: { a: '#80b0e0', b: '#ffffff' }, hp: 0.9, dmg: 1.2, speed: 2.6, ai: 'caster', elem: 'cold', xp: 1.5 },
    ironRider: { name: '鐵騎', sprite: 'heavycav', pal: { a: '#708090', b: '#c0d0e0' }, hp: 2.2, dmg: 1.5, speed: 3.6, ai: 'charger', xp: 2 },
    fireTiger: { name: '火虎', sprite: 'tiger', pal: { f: '#ff5020', d: '#401000', o: '#200800', e: '#ffff60', w: '#ffd0a0' }, hp: 1.6, dmg: 1.5, speed: 4.0, ai: 'melee', elem: 'fire', xp: 1.7 },
    demonRider:{ name: '魔騎', sprite: 'cavalry', pal: { a: '#402020', b: '#ff4020', h: '#301818', H: '#100808' }, hp: 2.0, dmg: 1.6, speed: 3.8, ai: 'charger', xp: 2 },
    demonArcher: { name: '魔弓', sprite: 'horsearcher', pal: { a: '#402030', b: '#ff60a0', h: '#301818', H: '#100808' }, hp: 1.2, dmg: 1.3, speed: 3.4, ai: 'ranged', elem: 'fire', xp: 1.7 },
    demonMage: { name: '魔巫', sprite: 'sorcerer', pal: { a: '#300808', b: '#ff3010' }, hp: 1.1, dmg: 1.4, speed: 2.8, ai: 'caster', elem: 'light', xp: 1.8 }
  };

  // ---- 主題：每 5 層換一次，最後一層是首領 ----
  S.THEMES = [
    { name: '荒野', kind: 'cave', floor: '#5a8a40', floor2: '#54823c', wall: '#18301a', wallTop: '#2a4a24', deco: '#7aaa50',
      mobs: ['wolf', 'boar', 'bandit', 'banditBow'],
      boss: { name: '山賊王 黑風', sprite: 'general', pal: { a: '#403020', b: '#d0a040' }, hp: 14, dmg: 2.0, ai: 'melee', elem: 'phys' } },
    { name: '洞窟', kind: 'cave', floor: '#6a6058', floor2: '#625850', wall: '#1a1612', wallTop: '#3a322c', deco: '#807060',
      mobs: ['bear', 'snake', 'caveShaman', 'brigand'],
      boss: { name: '洞主 巨熊王', sprite: 'bear', pal: { d: '#301810', o: '#000000', e: '#ff2020', n: '#100800' }, hp: 16, dmg: 2.2, ai: 'melee', scale: 2 } },
    { name: '古墓', kind: 'rooms', floor: '#5a5a64', floor2: '#52525c', wall: '#121218', wallTop: '#2c2c36', deco: '#706070',
      mobs: ['zombie', 'skelBow', 'ghost', 'tombGuard'],
      boss: { name: '墓王 屍皇', sprite: 'general', pal: { a: '#304028', b: '#c0b060', h: '#506048', H: '#303828' }, hp: 18, dmg: 2.3, ai: 'caster', elem: 'poison' } },
    { name: '沙漠', kind: 'cave', floor: '#d0b070', floor2: '#c8a868', wall: '#4a3018', wallTop: '#7a5a30', deco: '#a08040',
      mobs: ['scorpion', 'desertRaider', 'warElephant', 'xbowman'],
      boss: { name: '象王 金甲', sprite: 'elephant', pal: null, hp: 22, dmg: 2.5, ai: 'charger', scale: 2 } },
    { name: '冰原', kind: 'cave', floor: '#d8e4ee', floor2: '#ccd8e4', wall: '#2a3a5a', wallTop: '#5a7098', deco: '#a0b8d0',
      mobs: ['snowWolf', 'iceBear', 'iceWitch', 'ironRider'],
      boss: { name: '冰魔將 寒川', sprite: 'heavycav', pal: { a: '#80b0e0', b: '#ffffff' }, hp: 24, dmg: 2.6, ai: 'caster', elem: 'cold', scale: 1.6 } },
    { name: '煉獄', kind: 'rooms', floor: '#5a2a24', floor2: '#52241e', wall: '#100404', wallTop: '#30100c', deco: '#e05018',
      mobs: ['fireTiger', 'demonRider', 'demonArcher', 'demonMage'],
      boss: { name: '魔王 焚天', sprite: 'general', pal: { a: '#300808', b: '#ff3010', h: '#200000', H: '#100000' }, hp: 30, dmg: 3.0, ai: 'caster', elem: 'fire', scale: 1.8 } }
  ];
  S.FLOORS_PER_THEME = 5;
  // 每個地區：3 個相連的野外區域 + 地下城 + 首領巢穴；傳送點在第 1、3 區與地下城
  var AREA_NAMES = [
    ['落日荒原', '寒風丘陵', '亂石坡', '狼穴', '黑風寨'],
    ['幽暗峽谷', '鐘乳石廳', '地底湖畔', '深淵坑道', '熊王巢穴'],
    ['荒涼墓園', '石像迴廊', '陪葬坑', '地宮', '屍皇墓室'],
    ['黃沙古道', '枯骨荒漠', '綠洲遺跡', '流沙地窟', '象王殿'],
    ['雪原', '冰封湖', '寒松林', '冰窟', '寒川冰宮'],
    ['焦土', '熔岩河', '白骨祭壇', '煉獄深淵', '焚天王座']
  ];
  S.AREAS = {};
  AREA_NAMES.forEach(function (names, act) {
    names.forEach(function (n, k) {
      var f = act * 5 + k + 1;
      S.AREAS[f] = { f: f, act: act, k: k + 1, name: n, kind: k < 3 ? 'out' : k === 3 ? 'dun' : 'lair', wp: k === 0 || k === 2 || k === 3 };
    });
  });
  // 支線區域：不在主線上，從野外第 1、2 區的洞口進去；nest 巢穴 / vault 寶庫 / shrine 聖所
  var SIDE_NAMES = [
    [['野豬林', 'nest', 'boar'], ['山賊藏寶洞', 'vault']],
    [['蛇窟', 'nest', 'snake'], ['蝙蝠迴廊', 'shrine']],
    [['無名塚', 'vault'], ['怨靈井', 'shrine']],
    [['蠍巢', 'nest', 'scorpion'], ['商隊遺骸', 'vault']],
    [['狼王雪洞', 'nest', 'snowWolf'], ['冰晶聖所', 'shrine']],
    [['熔岩金庫', 'vault'], ['魔火祭壇', 'shrine']]
  ];
  S.SIDE_TYPES = { nest: '巢穴', vault: '寶庫', shrine: '聖所' };
  SIDE_NAMES.forEach(function (list, act) {
    list.forEach(function (s, i) {
      var f = 100 + act * 2 + i + 1, from = act * 5 + i + 1;
      S.AREAS[f] = { f: f, act: act, k: i + 1, name: s[0], kind: 'side', side: s[1], mob: s[2], lvl: from + 1, from: from };
    });
  });
  // 巨獸：每章 (第 2~6 章) 野外第 3 區一個洞口，裡面是跟地形合在一起的超巨型怪物 (titan.js)
  S.SIDE_TYPES.titan = '巨獸';
  [['turtle', '龜眠深湖'], ['bones', '萬骨坑'], ['worm', '鳴沙巨坑'], ['kraken', '碎冰淵'], ['dragon', '龍骸熔湖']].forEach(function (t, i) {
    var act = i + 1, f = 120 + act, from = act * 5 + 3;
    S.AREAS[f] = { f: f, act: act, k: 3, name: t[1], kind: 'side', side: 'titan', titan: t[0], lvl: from + 1, from: from };
  });
  S.WP_AREAS = Object.keys(S.AREAS).map(Number).filter(function (f) { return S.AREAS[f].wp; });
  S.MAX_FLOOR = S.THEMES.length * S.FLOORS_PER_THEME;   // 30 層
  // 難度：怪物等級 +30 / +60，而且血量、傷害、菁英數量大幅提高；抗性懲罰；掉寶品質、經驗加成
  S.DIFFS = [
    { name: '普通', mlvl: 0, res: 0, hp: 1, dmg: 1, xp: 1, loot: 0, elite: 0 },
    { name: '艱難', mlvl: 30, res: -40, hp: 2.6, dmg: 2.0, xp: 1.6, loot: 0.6, elite: 1 },
    { name: '煉獄', mlvl: 60, res: -80, hp: 5.5, dmg: 3.6, xp: 2.6, loot: 1.3, elite: 2 }
  ];

  // 菁英出現率 [頭目, 頭目+勇猛]：第一張地圖幾乎沒有，之後慢慢增加到 8% / 22%
  S.eliteOdds = function (mlvl, diff) {
    var k = Math.max(0, Math.min(1, (mlvl - 1) / 5)), e = diff ? S.DIFFS[diff].elite : 0;
    return [0.08 * k + 0.05 * e, 0.05 + (0.22 - 0.05) * k + 0.12 * e];
  };
  // 菁英怪的詞綴
  S.ELITE_AFFIXES = {
    strong:  { name: '狂暴', dmg: 1.6 },
    fast:    { name: '迅捷', speed: 1.5 },
    stone:   { name: '石膚', def: 2.5, hp: 1.3 },
    fire:    { name: '火焰強化', elem: 'fire' },
    cold:    { name: '冰冷強化', elem: 'cold' },
    light:   { name: '電擊強化', elem: 'light' },
    manaBurn:{ name: '吸魔', mburn: 1 },
    multi:   { name: '多重射擊', multi: 1 },
    teleport:{ name: '傳送', tele: 1 },
    vamp:    { name: '吸血', leech: 1 }
  };
  S.UNIQUE_PREFIX = ['血', '屍', '鬼', '黑', '腐', '狂', '毒', '鐵', '暗', '赤', '寒', '雷', '魔', '凶'];
  S.UNIQUE_SUFFIX = ['牙', '爪', '刃', '眼', '心', '骨', '面', '手', '影', '魂'];
})(window.Sango);

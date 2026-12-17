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
    skillsAll: '所有技能等級', skillsClass: '職業技能等級', lifeOnKill: '殺敵回復生命', manaOnKill: '殺敵回復法力', xpPct: '經驗 %',
    minDmg: '最小傷害', maxDmg: '最大傷害', fireDmg: '附加火焰傷害', coldDmg: '附加冰冷傷害', lightDmg: '附加閃電傷害',
    poisonDmg: '附加毒素傷害', auraPct: '光環效果 %', pierce: '穿透 %'
  };

  // ---- 職業 ----
  // sprite: 沿用霸王之路2 的點陣圖；pal: 盔甲顏色；attr: 起始能力；main: 武器傷害吃哪個能力
  S.CLASSES = {
    berserker: { name: '狂戰士', sprite: 'halberd',   pal: { a: '#c84028', b: '#f0b070' }, attr: [30, 20, 25, 10], main: 'str',
                 weapon: 'axe', trees: ['武技', '戰吼', '鍛體'], desc: '揮舞巨戟衝進敵陣，靠戰吼強化自己與隊友。' },
    guardian:  { name: '鐵衛',   sprite: 'shield',    pal: { a: '#f0e8c0', b: '#d0a030' }, attr: [25, 20, 25, 15], main: 'str',
                 weapon: 'sword', trees: ['聖盾', '光環', '審判'], desc: '舉盾守護，光環讓身邊的夥伴更強。' },
    ranger:    { name: '遊俠',   sprite: 'archer',    pal: { a: '#60a050', b: '#c0e080' }, attr: [20, 30, 20, 15], main: 'dex',
                 weapon: 'bow', trees: ['弓術', '元素箭', '身法'], desc: '遠距離放箭，火、冰、雷各種箭矢。' },
    elementalist: { name: '方士', sprite: 'sorcerer', pal: { a: '#5070e0', b: '#a0c0ff' }, attr: [10, 20, 15, 35], main: 'str',
                 weapon: 'staff', trees: ['火', '冰', '雷'], desc: '操縱火焰、寒冰與雷電的法術專家。' },
    necro:     { name: '鬼師',   sprite: 'strategist', pal: { a: '#403850', b: '#90e0a0' }, attr: [15, 20, 15, 30], main: 'str',
                 weapon: 'wand', trees: ['召喚', '詛咒', '毒骨'], desc: '召喚骷髏與屍魔作戰，用詛咒削弱敵人。' },
    assassin:  { name: '刺客',   sprite: 'assassin',  pal: { a: '#383040', b: '#e04060' }, attr: [20, 30, 20, 20], main: 'dex',
                 weapon: 'claw', trees: ['武技', '機關', '影'], desc: '連擊蓄勁，布置機關，化身為影。' },
    beastmaster: { name: '獸王', sprite: 'rattan',    pal: { a: '#a07040', b: '#e0c080' }, attr: [25, 20, 25, 20], main: 'str',
                 weapon: 'mace', trees: ['召獸', '化形', '自然'], desc: '帶著狼群與巨熊，呼喚風暴與火山。' },
    monk:      { name: '武僧',   sprite: 'spear',     pal: { a: '#e8a030', b: '#f8e0a0' }, attr: [25, 25, 20, 20], main: 'dex',
                 weapon: 'staff', trees: ['拳法', '氣功', '心法'], desc: '拳腳連擊，以內氣治療與護身。' },
    lancer:    { name: '槍騎',   sprite: 'cavalry',   pal: { a: '#3060c0', b: '#f0f0f8' }, attr: [30, 25, 25, 10], main: 'str',
                 weapon: 'spear', trees: ['槍法', '騎術', '統御'], desc: '策馬衝鋒，號令兵士與戰旗。' },
    engineer:  { name: '機關師', sprite: 'crossbow',  pal: { a: '#707880', b: '#f0c040' }, attr: [20, 25, 20, 25], main: 'dex',
                 weapon: 'crossbow', trees: ['弩術', '機關', '火藥'], desc: '連弩與機關塔，火藥炸開一切。' }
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

  // ---- 技能 ----
  // 每列：[id, 名稱, 樹, 需求等級, 類型, 參數]
  var RAW = {
    berserker: [
      ['bash', '重擊', 0, 1, 'melee', { mp: 2, pct: 45, knock: 1 }],
      ['doubleCut', '連斬', 0, 6, 'melee', { mp: 3, pct: 15, hits: 2 }],
      ['groundSlash', '裂地斬', 0, 12, 'melee', { mp: 5, pct: 60, aoe: 1.5 }],
      ['armorBreak', '破甲擊', 0, 12, 'melee', { mp: 4, pct: 50, debuff: { def: -30 } }],
      ['whirlwind', '旋風', 0, 18, 'spin', { mp: 8, pct: 40, radius: 2.2, hits: 3 }],
      ['leapSlam', '跳斬', 0, 24, 'dash', { mp: 9, pct: 90, range: 7, aoe: 2, stun: 1 }],
      ['furySlash', '狂怒斬', 0, 30, 'melee', { mp: 10, pct: 220, crit: 30 }],
      ['warCry', '怒吼', 1, 1, 'buff', { mp: 6, dur: 30, party: 1, stats: { dmgPct: [20, 6] } }],
      ['rallyCall', '號令', 1, 1, 'buff', { mp: 5, dur: 30, party: 1, stats: { frw: [12, 2], ias: [5, 2] } }],
      ['intimidate', '威嚇', 1, 6, 'curse', { mp: 5, radius: 4, dur: 8, debuff: { dmg: -25, slow: 20 } }],
      ['battleSpirit', '戰意', 1, 12, 'buff', { mp: 8, dur: 40, party: 1, stats: { defPct: [40, 10], lifePct: [10, 2] } }],
      ['ironRoar', '鐵吼', 1, 18, 'nova', { mp: 10, cd: 4, elem: 'phys', base: 8, radius: 3.5, stun: 1.5, weapon: 1 }],
      ['bloodRoar', '血之吼', 1, 24, 'buff', { mp: 10, dur: 25, stats: { leech: [5, 0.5], dmgPct: [25, 5] } }],
      ['godRoar', '戰神之吼', 1, 30, 'buff', { mp: 14, dur: 30, party: 1, stats: { str: [10, 3], vit: [10, 3], resAll: [10, 2] } }],
      ['bladeMastery', '刀劍精通', 2, 1, 'passive', { stats: { wdmgPct: 8, crit: 1 } }],
      ['ironSkin', '鐵膚', 2, 6, 'passive', { stats: { defPct: 12 } }],
      ['naturalRes', '自然抗性', 2, 12, 'passive', { stats: { resAll: 4 } }],
      ['quickness', '迅捷', 2, 18, 'passive', { stats: { ias: 3, frw: 2 } }],
      ['frenzy', '狂暴', 2, 24, 'passive', { stats: { dmgPct: 5, leech: 0.5 } }],
      ['unbreakable', '不倒', 2, 30, 'passive', { stats: { lifePct: 4, regen: 1 } }]
    ],
    guardian: [
      ['shieldBash', '盾擊', 0, 1, 'melee', { mp: 2, pct: 30, stun: 1 }],
      ['holyShield', '祝福之盾', 0, 1, 'passive', { stats: { block: 2, defPct: 6 } }],
      ['charge', '衝鋒', 0, 6, 'dash', { mp: 6, pct: 70, range: 8, knock: 1 }],
      ['shieldWall', '盾牆', 0, 12, 'buff', { mp: 8, dur: 20, stats: { defPct: [80, 15], block: [15, 1] } }],
      ['zealStrike', '聖擊', 0, 18, 'melee', { mp: 6, pct: 40, hits: 2, elem: { light: 10 } }],
      ['vengeance', '復仇', 0, 24, 'melee', { mp: 8, pct: 30, elem: { fire: 12, cold: 12, light: 12 } }],
      ['hammer', '天罰之錘', 0, 30, 'nova', { mp: 12, elem: 'magic', base: 26, radius: 3 }],
      ['mightAura', '力量光環', 1, 1, 'aura', { radius: 6, stats: { dmgPct: [25, 8] } }],
      ['prayerAura', '祈禱光環', 1, 6, 'aura', { radius: 6, stats: { regen: [2, 1.2] } }],
      ['resistAura', '抗性光環', 1, 12, 'aura', { radius: 6, stats: { resAll: [20, 4] } }],
      ['focusAura', '專注光環', 1, 12, 'aura', { radius: 6, stats: { crit: [5, 1], wdmgPct: [15, 4] } }],
      ['swiftAura', '迅捷光環', 1, 18, 'aura', { radius: 6, stats: { frw: [12, 2], ias: [10, 2] } }],
      ['holyFireAura', '聖火光環', 1, 24, 'aura', { radius: 4, dps: { fire: 6 } }],
      ['thornAura', '荊棘光環', 1, 30, 'aura', { radius: 6, stats: { thorns: [40, 20] } }],
      ['healing', '治療術', 2, 1, 'heal', { mp: 6, pct: 15, per: 3, party: 6 }],
      ['cleanse', '淨化', 2, 6, 'heal', { mp: 8, pct: 8, per: 2, party: 6, cleanse: 1 }],
      ['holyBolt', '聖光彈', 2, 12, 'bolt', { mp: 6, elem: 'magic', base: 14, pierce: 1 }],
      ['holyShock', '神聖震擊', 2, 18, 'nova', { mp: 10, elem: 'light', base: 18, radius: 4 }],
      ['judgment', '審判', 2, 24, 'area', { mp: 14, elem: 'magic', base: 32, radius: 2.5, delay: 0.6 }],
      ['radiance', '復甦之光', 2, 30, 'passive', { stats: { lifePct: 3, resAll: 2 } }]
    ],
    ranger: [
      ['magicArrow', '魔法箭', 0, 1, 'shot', { mp: 1, pct: 15, elem: { magic: 3 } }],
      ['multiShot', '多重箭', 0, 6, 'shot', { mp: 5, pct: -25, count: 3, per: 2, spread: 0.18 }],
      ['pierceShot', '穿透箭', 0, 12, 'shot', { mp: 5, pct: 40, pierce: 1 }],
      ['guidedArrow', '引導箭', 0, 12, 'shot', { mp: 6, pct: 80, homing: 1 }],
      ['rapidFire', '速射', 0, 18, 'shot', { mp: 6, pct: 0, volley: 3 }],
      ['arrowRain', '箭雨', 0, 24, 'area', { mp: 12, elem: 'phys', base: 10, radius: 3, dur: 2.5, weapon: 1 }],
      ['deadeye', '狙殺', 0, 30, 'shot', { mp: 10, pct: 260, crit: 40, pierce: 1 }],
      ['fireArrow', '火箭', 1, 1, 'shot', { mp: 2, pct: 0, elem: { fire: 6 } }],
      ['coldArrow', '冰箭', 1, 6, 'shot', { mp: 3, pct: 0, elem: { cold: 6 }, slow: 30 }],
      ['poisonArrow', '毒箭', 1, 6, 'shot', { mp: 3, pct: 0, elem: { poison: 12 } }],
      ['explodeArrow', '爆裂箭', 1, 12, 'shot', { mp: 5, pct: 20, elem: { fire: 10 }, explode: 1.5 }],
      ['frostRain', '寒冰箭雨', 1, 18, 'area', { mp: 12, elem: 'cold', base: 9, radius: 3, dur: 3, slow: 40 }],
      ['thunderArrow', '雷電箭', 1, 24, 'shot', { mp: 8, pct: 20, elem: { light: 18 }, chain: 3 }],
      ['phoenixArrow', '鳳凰箭', 1, 30, 'shot', { mp: 12, pct: 50, elem: { fire: 26 }, explode: 2.2, pierce: 1 }],
      ['agility', '靈巧', 2, 1, 'passive', { stats: { dex: 3, dodge: 1 } }],
      ['bowMastery', '弓術精通', 2, 6, 'passive', { stats: { wdmgPct: 8, crit: 1 } }],
      ['evade', '閃避', 2, 12, 'passive', { stats: { dodge: 2 } }],
      ['dash', '疾行', 2, 18, 'buff', { mp: 6, dur: 20, stats: { frw: [30, 3], ias: [10, 2] } }],
      ['decoy', '誘餌', 2, 24, 'summon', { mp: 12, minion: 'decoy', count: 1, hp: 1, dmg: 1 }],
      ['eagleEye', '鷹眼', 2, 30, 'passive', { stats: { crit: 1.5, pierce: 2 } }]
    ],
    elementalist: [
      ['fireBolt', '火彈', 0, 1, 'bolt', { mp: 3, elem: 'fire', base: 9 }],
      ['fireWall', '炎牆', 0, 6, 'area', { mp: 9, elem: 'fire', base: 6, radius: 1.6, dur: 4 }],
      ['fireBall', '火球', 0, 12, 'bolt', { mp: 7, elem: 'fire', base: 18, explode: 1.8 }],
      ['flameNova', '烈焰新星', 0, 18, 'nova', { mp: 10, elem: 'fire', base: 20, radius: 4 }],
      ['meteor', '隕石', 0, 24, 'area', { mp: 16, elem: 'fire', base: 42, radius: 2.5, delay: 1.1, burn: 1 }],
      ['fireMastery', '火焰精通', 0, 30, 'passive', { stats: { firePct: 8 } }],
      ['iceBolt', '冰彈', 1, 1, 'bolt', { mp: 3, elem: 'cold', base: 7, slow: 40 }],
      ['frostArmor', '冰甲', 1, 1, 'buff', { mp: 6, dur: 120, stats: { defPct: [40, 8], thorns: [5, 3] } }],
      ['frostNova', '冰霜新星', 1, 6, 'nova', { mp: 8, elem: 'cold', base: 9, radius: 4, slow: 50 }],
      ['iceOrb', '冰球', 1, 12, 'bolt', { mp: 9, elem: 'cold', base: 16, pierce: 1, slow: 40, speed: 5 }],
      ['blizzard', '暴風雪', 1, 18, 'area', { mp: 16, elem: 'cold', base: 12, radius: 3, dur: 3.5, slow: 50 }],
      ['deepFreeze', '冰封', 1, 24, 'nova', { mp: 14, cd: 5, elem: 'cold', base: 26, radius: 5, stun: 2 }],
      ['coldMastery', '冰霜精通', 1, 30, 'passive', { stats: { coldPct: 8 } }],
      ['spark', '電擊', 2, 1, 'bolt', { mp: 3, elem: 'light', base: 5, count: 3, per: 4, spread: 0.35, speed: 9 }],
      ['staticField', '靜電', 2, 6, 'nova', { mp: 7, elem: 'light', base: 10, radius: 4.5 }],
      ['chainLightning', '連鎖閃電', 2, 12, 'bolt', { mp: 9, elem: 'light', base: 16, chain: 4, speed: 14 }],
      ['energyShield', '能量護盾', 2, 12, 'buff', { mp: 10, dur: 90, stats: { manaShield: [30, 3] } }],
      ['teleport', '瞬移', 2, 18, 'dash', { mp: 12, blink: 1, range: 9 }],
      ['thunderStorm', '雷暴', 2, 24, 'buff', { mp: 15, dur: 40, storm: { elem: 'light', base: 24, rate: 1.4, radius: 6 } }],
      ['lightMastery', '雷電精通', 2, 30, 'passive', { stats: { lightPct: 8 } }]
    ],
    necro: [
      ['raiseSkeleton', '骷髏兵', 0, 1, 'summon', { mp: 8, minion: 'skeleton', count: 1, per: 3, max: 8, hp: 1, dmg: 1 }],
      ['summonMastery', '召喚精通', 0, 1, 'passive', { stats: { minionPct: 8 } }],
      ['raiseMage', '骷髏術士', 0, 6, 'summon', { mp: 10, minion: 'skelMage', count: 1, per: 4, max: 6, hp: 1, dmg: 1 }],
      ['corpseGolem', '屍魔', 0, 12, 'summon', { mp: 15, minion: 'golem', count: 1, max: 1, hp: 1, dmg: 1 }],
      ['bloodGolem', '血魔', 0, 18, 'summon', { mp: 20, minion: 'bloodGolem', count: 1, max: 1, hp: 1, dmg: 1 }],
      ['wisps', '鬼火', 0, 24, 'summon', { mp: 18, minion: 'wisp', count: 2, per: 5, max: 5, hp: 1, dmg: 1 }],
      ['undeadArmy', '亡靈大軍', 0, 30, 'passive', { stats: { minionPct: 10, life: 4 } }],
      ['weaken', '弱化', 1, 1, 'curse', { mp: 4, radius: 3, dur: 10, debuff: { dmg: -25 } }],
      ['armorCurse', '破甲咒', 1, 6, 'curse', { mp: 5, radius: 3, dur: 10, debuff: { def: -40 } }],
      ['slowCurse', '遲緩', 1, 12, 'curse', { mp: 7, radius: 4, dur: 10, debuff: { slow: 40 } }],
      ['terror', '恐懼', 1, 12, 'curse', { mp: 8, cd: 4, radius: 3, dur: 3, debuff: { stun: 2 } }],
      ['decrepify', '衰老', 1, 18, 'curse', { mp: 10, radius: 3, dur: 8, debuff: { slow: 40, dmg: -30, def: -30 } }],
      ['lowerRes', '抗性降低', 1, 24, 'curse', { mp: 10, radius: 4, dur: 10, debuff: { res: -35 } }],
      ['bloodCurse', '血咒', 1, 30, 'curse', { mp: 12, radius: 4, dur: 10, debuff: { leech: 8, def: -30 } }],
      ['poisonDagger', '毒刃', 2, 1, 'melee', { mp: 3, pct: 0, elem: { poison: 14 } }],
      ['boneSpear', '骨矛', 2, 6, 'bolt', { mp: 6, elem: 'magic', base: 12, pierce: 1, speed: 12 }],
      ['poisonNova', '毒霧新星', 2, 12, 'nova', { mp: 12, elem: 'poison', base: 26, radius: 4.5 }],
      ['bonePrison', '骨牢', 2, 18, 'area', { mp: 10, cd: 3, elem: 'magic', base: 6, radius: 2, stun: 2.5 }],
      ['corpseBlast', '屍爆', 2, 24, 'area', { mp: 14, elem: 'fire', base: 36, radius: 2.6 }],
      ['boneSpirit', '骨魂', 2, 30, 'bolt', { mp: 14, elem: 'magic', base: 44, homing: 1, speed: 7 }]
    ],
    assassin: [
      ['tigerStrike', '虎擊', 0, 1, 'melee', { mp: 2, pct: 60 }],
      ['clawMastery', '爪術精通', 0, 1, 'passive', { stats: { wdmgPct: 8, ias: 1 } }],
      ['dragonClaw', '龍爪', 0, 6, 'melee', { mp: 3, pct: 20, hits: 2 }],
      ['phoenixStrike', '鳳凰擊', 0, 12, 'melee', { mp: 6, pct: 30, elem: { fire: 10, cold: 10, light: 10 } }],
      ['dragonTail', '龍尾', 0, 18, 'melee', { mp: 7, pct: 60, elem: { fire: 18 }, aoe: 1.6 }],
      ['flurry', '疾風連擊', 0, 24, 'melee', { mp: 8, pct: 0, hits: 4 }],
      ['lethality', '致命', 0, 30, 'passive', { stats: { crit: 2 } }],
      ['fireBlast', '火焰爆破', 1, 1, 'bolt', { mp: 3, elem: 'fire', base: 10, explode: 1.2, speed: 8 }],
      ['shockWeb', '電網陷阱', 1, 6, 'trap', { mp: 8, max: 3, dur: 12, rate: 1.4, shot: { elem: 'light', base: 7, count: 3, spread: 0.4 } }],
      ['bladeSentinel', '刀刃哨兵', 1, 12, 'trap', { mp: 9, max: 3, dur: 12, rate: 0.8, shot: { elem: 'phys', base: 9, pierce: 1 } }],
      ['bladeShield', '刃盾', 1, 12, 'buff', { mp: 10, dur: 60, stats: { thorns: [20, 10], defPct: [20, 5] } }],
      ['fireSentry', '火焰陷阱', 1, 18, 'trap', { mp: 11, max: 3, dur: 12, rate: 1.2, shot: { elem: 'fire', base: 14, explode: 1.2 } }],
      ['thunderSentry', '雷霆陷阱', 1, 24, 'trap', { mp: 13, max: 3, dur: 14, rate: 1.4, shot: { elem: 'light', base: 18, chain: 3 } }],
      ['deathSentry', '死亡哨兵', 1, 30, 'trap', { mp: 16, max: 3, dur: 14, rate: 1.6, shot: { elem: 'fire', base: 28, explode: 2.2 } }],
      ['burst', '爆發', 2, 1, 'buff', { mp: 6, dur: 30, stats: { ias: [12, 2], frw: [15, 2] } }],
      ['shadowStep', '迷蹤', 2, 6, 'passive', { stats: { dodge: 2 } }],
      ['mindBlast', '心靈震爆', 2, 12, 'nova', { mp: 9, cd: 3, elem: 'magic', base: 8, radius: 3.5, stun: 1.5 }],
      ['shadowClone', '影子分身', 2, 18, 'summon', { mp: 16, minion: 'shadow', count: 1, max: 1, hp: 1, dmg: 1 }],
      ['shadowWalk', '影步', 2, 24, 'dash', { mp: 9, pct: 120, range: 9, crit: 25 }],
      ['shadowLord', '影武者', 2, 30, 'summon', { mp: 24, minion: 'shadowLord', count: 1, max: 1, hp: 1, dmg: 1 }]
    ],
    beastmaster: [
      ['summonWolf', '召狼', 0, 1, 'summon', { mp: 8, minion: 'wolf', count: 1, per: 4, max: 5, hp: 1, dmg: 1 }],
      ['vineSnake', '毒藤蛇', 0, 1, 'summon', { mp: 8, minion: 'snake', count: 1, per: 6, max: 3, hp: 1, dmg: 1 }],
      ['ravens', '鴉群', 0, 6, 'bolt', { mp: 5, elem: 'phys', base: 5, count: 3, per: 4, spread: 0.5, homing: 1, speed: 7 }],
      ['summonBear', '召熊', 0, 12, 'summon', { mp: 15, minion: 'bear', count: 1, max: 1, hp: 1, dmg: 1 }],
      ['summonTiger', '召虎', 0, 18, 'summon', { mp: 18, minion: 'tiger', count: 1, per: 10, max: 2, hp: 1, dmg: 1 }],
      ['beastHeart', '獸王之心', 0, 24, 'passive', { stats: { minionPct: 10 } }],
      ['stampede', '百獸', 0, 30, 'summon', { mp: 30, cd: 20, minion: 'wolf', count: 4, per: 5, max: 10, hp: 1.2, dmg: 1.2, dur: 30 }],
      ['wolfForm', '狼化', 1, 1, 'buff', { mp: 8, dur: 60, stats: { ias: [20, 2], lifePct: [10, 2] } }],
      ['bearForm', '熊化', 1, 6, 'buff', { mp: 8, dur: 60, stats: { defPct: [50, 10], lifePct: [20, 3], dmgPct: [15, 3] } }],
      ['maul', '狂咬', 1, 12, 'melee', { mp: 4, pct: 50, leech: 6 }],
      ['rend', '撕裂', 1, 18, 'melee', { mp: 5, pct: 40, hits: 2, bleed: 1 }],
      ['shockwave', '震地', 1, 24, 'nova', { mp: 10, cd: 3, elem: 'phys', base: 10, radius: 3.5, stun: 1.5, weapon: 1 }],
      ['primalFury', '狂暴獸性', 1, 30, 'melee', { mp: 10, pct: 50, hits: 3, crit: 20 }],
      ['barkSkin', '樹皮', 2, 1, 'passive', { stats: { defPct: 8, regen: 0.6 } }],
      ['lavaBurst', '熔岩', 2, 1, 'bolt', { mp: 4, elem: 'fire', base: 8, explode: 1, speed: 7 }],
      ['twister', '旋風', 2, 6, 'bolt', { mp: 5, elem: 'phys', base: 6, count: 3, spread: 0.3, stun: 0.4 }],
      ['tornado', '龍捲風', 2, 12, 'bolt', { mp: 8, elem: 'phys', base: 16, pierce: 1, speed: 6 }],
      ['fissure', '地裂', 2, 18, 'area', { mp: 12, elem: 'fire', base: 10, radius: 2.5, dur: 3 }],
      ['hurricane', '颶風', 2, 24, 'aura', { radius: 4, dps: { cold: 8 } }],
      ['volcano', '火山爆發', 2, 30, 'area', { mp: 18, elem: 'fire', base: 50, radius: 3.2, delay: 0.9 }]
    ],
    monk: [
      ['ironFist', '鐵拳', 0, 1, 'melee', { mp: 2, pct: 50 }],
      ['comboPunch', '連環拳', 0, 6, 'melee', { mp: 3, pct: -10, hits: 3 }],
      ['palmWind', '掌風', 0, 12, 'shot', { mp: 5, pct: 40, pierce: 1, elem: { magic: 6 } }],
      ['diamondKick', '金剛腿', 0, 12, 'dash', { mp: 6, pct: 80, range: 6, knock: 1 }],
      ['mountainPalm', '震山掌', 0, 18, 'melee', { mp: 7, pct: 90, aoe: 1.8, knock: 1 }],
      ['sevenStars', '七星拳', 0, 24, 'melee', { mp: 9, pct: -25, hits: 7 }],
      ['buddhaWrath', '佛怒', 0, 30, 'spin', { mp: 14, pct: 160, radius: 3, hits: 1, stun: 1 }],
      ['chiBolt', '氣彈', 1, 1, 'bolt', { mp: 3, elem: 'magic', base: 8 }],
      ['chiHeal', '回春', 1, 1, 'heal', { mp: 6, pct: 18, per: 3 }],
      ['chiShield', '氣盾', 1, 6, 'buff', { mp: 8, dur: 60, stats: { defPct: [50, 10], resAll: [10, 2] } }],
      ['breath', '吐納', 1, 12, 'passive', { stats: { mregen: 15, mana: 4 } }],
      ['chiBurst', '氣爆', 1, 18, 'nova', { mp: 10, elem: 'magic', base: 20, radius: 3.5 }],
      ['greatMercy', '大悲咒', 1, 24, 'heal', { mp: 16, pct: 35, per: 3, party: 8, cleanse: 1 }],
      ['thunderPalm', '天雷掌', 1, 30, 'bolt', { mp: 12, elem: 'light', base: 30, chain: 5, speed: 14 }],
      ['vajraBody', '金剛不壞', 2, 1, 'passive', { stats: { defPct: 6, resAll: 2 } }],
      ['lightStep', '輕功', 2, 6, 'passive', { stats: { frw: 3, dodge: 1 } }],
      ['meditation', '禪定', 2, 12, 'passive', { stats: { manaPct: 4, ene: 2 } }],
      ['arhatAura', '羅漢陣', 2, 18, 'aura', { radius: 6, stats: { defPct: [40, 10], block: [5, 1] } }],
      ['angryGaze', '怒目', 2, 24, 'buff', { mp: 10, dur: 30, stats: { dmgPct: [35, 6], crit: [5, 1] } }],
      ['noSelf', '無我', 2, 30, 'passive', { stats: { crit: 1, ias: 2 } }]
    ],
    lancer: [
      ['thrust', '突刺', 0, 1, 'melee', { mp: 2, pct: 50 }],
      ['spearMastery', '槍術精通', 0, 1, 'passive', { stats: { wdmgPct: 8, crit: 1 } }],
      ['sweep', '橫掃', 0, 6, 'melee', { mp: 4, pct: 30, aoe: 1.6 }],
      ['turnback', '迴馬槍', 0, 12, 'melee', { mp: 5, pct: 90, crit: 25, knock: 1 }],
      ['hundredBirds', '百鳥朝鳳', 0, 18, 'melee', { mp: 8, pct: -20, hits: 5 }],
      ['sunPierce', '貫日', 0, 24, 'shot', { mp: 9, pct: 120, pierce: 1, speed: 16 }],
      ['dragonCourage', '龍膽', 0, 30, 'melee', { mp: 12, pct: 260, stun: 1.5 }],
      ['cavCharge', '衝鋒', 1, 1, 'dash', { mp: 5, pct: 60, range: 8, knock: 1 }],
      ['ironHoof', '鐵蹄', 1, 6, 'nova', { mp: 8, cd: 3, elem: 'phys', base: 8, radius: 2.8, stun: 1, weapon: 1 }],
      ['mountedShot', '騎射', 1, 12, 'shot', { mp: 4, pct: 10, count: 2, spread: 0.12 }],
      ['gallop', '馳騁', 1, 12, 'passive', { stats: { frw: 3, def: 6 } }],
      ['trample', '踐踏', 1, 18, 'dash', { mp: 10, pct: 80, range: 9, aoe: 2, stun: 1 }],
      ['thousandLi', '千里', 1, 24, 'buff', { mp: 10, dur: 30, stats: { frw: [35, 3], ias: [20, 2] } }],
      ['ironCavalry', '鐵騎', 1, 30, 'passive', { stats: { lifePct: 3, defPct: 5 } }],
      ['callSpear', '號令', 2, 1, 'summon', { mp: 8, minion: 'spearman', count: 1, per: 4, max: 5, hp: 1, dmg: 1 }],
      ['warBanner', '戰旗', 2, 6, 'aura', { radius: 7, stats: { dmgPct: [20, 6], minionPct: [10, 3] } }],
      ['callArcher', '召弓兵', 2, 12, 'summon', { mp: 10, minion: 'bowman', count: 1, per: 4, max: 4, hp: 1, dmg: 1 }],
      ['shieldFormation', '盾陣', 2, 18, 'aura', { radius: 7, stats: { defPct: [40, 10], resAll: [10, 2] } }],
      ['reinforce', '援軍', 2, 24, 'summon', { mp: 18, minion: 'rider', count: 1, per: 6, max: 3, hp: 1, dmg: 1 }],
      ['invincible', '萬夫莫敵', 2, 30, 'buff', { mp: 16, dur: 30, party: 1, stats: { dmgPct: [40, 6], lifePct: [15, 2] } }]
    ],
    engineer: [
      ['repeater', '連弩', 0, 1, 'shot', { mp: 2, pct: -10, volley: 2 }],
      ['xbowMastery', '弩術精通', 0, 1, 'passive', { stats: { wdmgPct: 8, pierce: 1 } }],
      ['armorBolt', '透甲弩', 0, 6, 'shot', { mp: 4, pct: 40, pierce: 1 }],
      ['scatter', '散射', 0, 12, 'shot', { mp: 6, pct: -20, count: 5, per: 4, spread: 0.2 }],
      ['heavyBolt', '重弩', 0, 18, 'shot', { mp: 7, pct: 180, knock: 1 }],
      ['venomBolt', '毒弩', 0, 24, 'shot', { mp: 7, pct: 30, elem: { poison: 30 }, pierce: 1 }],
      ['tenThousand', '萬箭', 0, 30, 'area', { mp: 16, elem: 'phys', base: 16, radius: 3.5, dur: 3, weapon: 1 }],
      ['xbowTower', '弩塔', 1, 1, 'trap', { mp: 7, max: 2, dur: 15, rate: 1.0, shot: { elem: 'phys', base: 6, weapon: 1 } }],
      ['woodenOx', '木牛', 1, 6, 'summon', { mp: 12, minion: 'ox', count: 1, max: 1, hp: 1, dmg: 1 }],
      ['repair', '修理', 1, 12, 'heal', { mp: 8, pct: 15, per: 3, party: 8, minions: 1 }],
      ['multiTower', '連弩塔', 1, 12, 'trap', { mp: 10, max: 3, dur: 15, rate: 1.2, shot: { elem: 'phys', base: 6, count: 3, spread: 0.25, weapon: 1 } }],
      ['thunderTower', '雷火塔', 1, 18, 'trap', { mp: 12, max: 3, dur: 15, rate: 1.4, shot: { elem: 'light', base: 16, chain: 3 } }],
      ['automaton', '機關人', 1, 24, 'summon', { mp: 20, minion: 'automaton', count: 1, per: 10, max: 2, hp: 1, dmg: 1 }],
      ['catapult', '霹靂車', 1, 30, 'trap', { mp: 18, max: 2, dur: 18, rate: 2.0, shot: { elem: 'fire', base: 36, explode: 2.5, speed: 6 } }],
      ['powderBag', '火藥包', 2, 1, 'bolt', { mp: 4, elem: 'fire', base: 10, explode: 1.5, speed: 6 }],
      ['smokeBomb', '煙霧彈', 2, 6, 'curse', { mp: 6, radius: 3, dur: 6, debuff: { slow: 35, dmg: -20 } }],
      ['fireThunder', '火雷', 2, 12, 'area', { mp: 10, elem: 'fire', base: 24, radius: 2.2, delay: 0.8 }],
      ['landmine', '地雷', 2, 18, 'trap', { mp: 9, max: 5, dur: 30, mine: 1, rate: 0.5, shot: { elem: 'fire', base: 40, explode: 2.2 } }],
      ['thunderFire', '霹靂火', 2, 24, 'nova', { mp: 14, elem: 'fire', base: 34, radius: 4 }],
      ['powderMastery', '火藥精通', 2, 30, 'passive', { stats: { firePct: 8 } }]
    ]
  };

  S.SKILLS = {};
  S.CLASS_SKILLS = {};
  Object.keys(RAW).forEach(function (cls) {
    S.CLASS_SKILLS[cls] = RAW[cls].map(function (r) {
      var sk = { id: cls + '.' + r[0], key: r[0], name: r[1], tree: r[2], req: r[3], type: r[4], cls: cls };
      for (var k in r[5]) sk[k] = r[5][k];
      S.SKILLS[sk.id] = sk;
      return sk.id;
    });
  });
  S.SKILL_MAX = 20;

  // 前置技能：同一棵樹中，需求等級較低的上一個技能 (至少 1 級)
  Object.keys(S.CLASS_SKILLS).forEach(function (cls) {
    var ids = S.CLASS_SKILLS[cls];
    ids.forEach(function (id) {
      var sk = S.SKILLS[id], best = null;
      ids.forEach(function (o) {
        var p = S.SKILLS[o];
        if (p.tree === sk.tree && p.req < sk.req && (!best || p.req > S.SKILLS[best].req)) best = o;
      });
      sk.pre = best;
    });
  });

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
  S.MAX_FLOOR = S.THEMES.length * S.FLOORS_PER_THEME;   // 30 層
  S.DIFFS = [{ name: '普通', mlvl: 0, res: 0 }, { name: '噩夢', mlvl: 30, res: -30 }, { name: '地獄', mlvl: 60, res: -60 }];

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

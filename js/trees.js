/*
 * 技能樹：每個職業 20 棵樹，每棵 5 個技能 (需求等級 1 / 6 / 12 / 18 / 26)，每職業 100 個技能
 * 樹由「樣板」產生數值 (近戰、弓術、元素法術、召喚、光環、詛咒、機關…)，名稱各職業自己取
 * 同一棵樹裡，要先學上一個技能才能學下一個
 */
(function (S) {
  'use strict';

  S.TREE_REQ = [1, 6, 12, 18, 26];
  function pctKey(e) { return e === 'magic' ? 'spellPct' : e === 'phys' ? 'wdmgPct' : e + 'Pct'; }
  // 大招的元素特色
  function big(e) {
    return { fire: { explode: 1.8 }, cold: { pierce: 1, slow: 40 }, light: { chain: 4, speed: 14 }, poison: { explode: 1.5 },
             magic: { homing: 1, pierce: 1 }, phys: { pierce: 1, stun: 0.4 } }[e];
  }
  function mix(a, b) { var o = {}; for (var k in a) o[k] = a[k]; for (k in b) o[k] = b[k]; return o; }
  function el(e, v) { var o = {}; o[e] = v; return o; }
  function st(k, v) { var o = {}; o[k] = v; return o; }
  function cold(e) { return e === 'cold' ? { slow: 40 } : {}; }

  // 樣板：回傳 5 個 [類型, 參數]
  var T = {
    melee: function () { return [
      ['melee', { mp: 2, pct: 50 }], ['melee', { mp: 4, pct: 15, hits: 2 }], ['melee', { mp: 6, pct: 60, aoe: 1.6 }],
      ['dash', { mp: 8, pct: 90, range: 7, aoe: 1.8, stun: 0.8 }], ['passive', { stats: { wdmgPct: 8, crit: 1 } }]]; },
    heavy: function () { return [
      ['melee', { mp: 3, pct: 45, knock: 1 }], ['melee', { mp: 4, pct: 50, debuff: { def: -30 } }], ['spin', { mp: 8, pct: 40, radius: 2.2, hits: 2 }],
      ['melee', { mp: 10, pct: 200, stun: 1.5 }], ['passive', { stats: { str: 3, wdmgPct: 4 } }]]; },
    blade: function () { return [
      ['melee', { mp: 3, pct: 15, hits: 2 }], ['melee', { mp: 5, pct: 0, hits: 3 }], ['melee', { mp: 8, pct: -10, hits: 4, crit: 15 }],
      ['spin', { mp: 9, pct: 10, radius: 2, hits: 3 }], ['passive', { stats: { ias: 3, wdmgPct: 3 } }]]; },
    elemMelee: function (e) { return [
      ['melee', mix({ mp: 3, pct: 10, elem: el(e, 8) }, cold(e))], ['melee', mix({ mp: 5, pct: 30, aoe: 1.6, elem: el(e, 12) }, cold(e))],
      ['spin', { mp: 9, pct: 20, radius: 2.2, elem: el(e, 14) }], ['nova', mix({ mp: 12, elem: e, base: 24, radius: 3.5 }, cold(e))],
      ['passive', { stats: st(pctKey(e), 8) }]]; },
    bow: function () { return [
      ['shot', { mp: 1, pct: 15 }], ['shot', { mp: 5, pct: -25, count: 3, per: 2, spread: 0.18 }], ['shot', { mp: 5, pct: 40, pierce: 1 }],
      ['area', { mp: 12, elem: 'phys', base: 10, radius: 3, dur: 2.5, weapon: 1 }], ['passive', { stats: { wdmgPct: 8, pierce: 1 } }]]; },
    bow2: function () { return [
      ['shot', { mp: 2, pct: -10, volley: 2 }], ['shot', { mp: 4, pct: -5, volley: 3 }], ['shot', { mp: 6, pct: -20, count: 5, per: 4, spread: 0.2 }],
      ['shot', { mp: 10, pct: 220, crit: 30, pierce: 1 }], ['passive', { stats: { ias: 3, crit: 1 } }]]; },
    elemBow: function (e) { return [
      ['shot', mix({ mp: 2, pct: 0, elem: el(e, 6) }, cold(e))], ['shot', { mp: 5, pct: 20, elem: el(e, 10), explode: 1.5 }],
      ['shot', mix({ mp: 7, pct: 20, elem: el(e, 16) }, big(e))], ['area', mix({ mp: 12, elem: e, base: 10, radius: 3, dur: 3 }, cold(e))],
      ['passive', { stats: st(pctKey(e), 8) }]]; },
    spell: function (e) { return [
      ['bolt', mix({ mp: 3, elem: e, base: 9 }, cold(e))], ['nova', mix({ mp: 8, elem: e, base: 12, radius: 4 }, cold(e))],
      ['area', mix({ mp: 12, elem: e, base: 9, radius: 2.5, dur: 3.5 }, cold(e))], ['bolt', mix({ mp: 12, elem: e, base: 30 }, big(e))],
      ['passive', { stats: st(pctKey(e), 8) }]]; },
    spell2: function (e) { return [
      ['bolt', { mp: 4, elem: e, base: 5, count: 3, per: 4, spread: 0.35, speed: 9 }], ['area', { mp: 12, elem: e, base: 34, radius: 2.5, delay: 1.0, burn: e === 'fire' ? 1 : 0 }],
      ['nova', { mp: 12, cd: 4, elem: e, base: 20, radius: 4.5, stun: 1.5 }], ['buff', { mp: 15, dur: 40, storm: { elem: e, base: 22, rate: 1.4, radius: 6 } }],
      ['passive', { stats: mix(st(pctKey(e), 6), { spellPct: 3 }) }]]; },
    summon: function (m1, m2, m3) { return [
      ['summon', { mp: 8, minion: m1, count: 1, per: 3, max: 6 }], ['summon', { mp: 12, minion: m2, count: 1, per: 5, max: 4 }],
      ['passive', { stats: { minionPct: 8 } }], ['summon', { mp: 18, minion: m3, count: 1, max: 1 }],
      ['buff', { mp: 12, dur: 30, party: 1, stats: { dmgPct: [30, 6], lifePct: [10, 2] } }]]; },
    army: function (m1, m2, m3) { return [
      ['summon', { mp: 8, minion: m1, count: 1, per: 4, max: 5 }], ['aura', { radius: 7, stats: { dmgPct: [20, 6], minionPct: [10, 3] } }],
      ['summon', { mp: 10, minion: m2, count: 1, per: 4, max: 4 }], ['aura', { radius: 7, stats: { defPct: [40, 10], resAll: [10, 2] } }],
      ['summon', { mp: 18, minion: m3, count: 1, per: 6, max: 3 }]]; },
    curse: function () { return [
      ['curse', { mp: 4, radius: 3, dur: 10, debuff: { dmg: -25 } }], ['curse', { mp: 5, radius: 3, dur: 10, debuff: { def: -40 } }],
      ['curse', { mp: 7, radius: 4, dur: 10, debuff: { slow: 40 } }], ['curse', { mp: 10, radius: 4, dur: 10, debuff: { res: -35 } }],
      ['curse', { mp: 10, cd: 4, radius: 3, dur: 3, debuff: { stun: 2 } }]]; },
    aura: function (e) { return [
      ['aura', { radius: 6, stats: { dmgPct: [25, 8] } }], ['aura', { radius: 6, stats: { defPct: [40, 10], block: [5, 1] } }],
      ['aura', { radius: 6, stats: { regen: [2, 1.2] } }], ['aura', { radius: 4, dps: el(e, 6) }], ['aura', { radius: 6, stats: { frw: [12, 2], ias: [10, 2] } }]]; },
    aura2: function (e) { return [
      ['aura', { radius: 6, stats: { resAll: [20, 4] } }], ['aura', { radius: 6, stats: { crit: [5, 1], wdmgPct: [15, 4] } }],
      ['aura', { radius: 6, stats: { thorns: [40, 20] } }], ['aura', { radius: 4, dps: el(e, 6) }], ['aura', { radius: 7, stats: { minionPct: [20, 5], lifePct: [5, 1] } }]]; },
    cry: function () { return [
      ['buff', { mp: 6, dur: 30, party: 1, stats: { dmgPct: [20, 6] } }], ['buff', { mp: 5, dur: 30, party: 1, stats: { frw: [12, 2], ias: [5, 2] } }],
      ['nova', { mp: 10, cd: 4, elem: 'phys', base: 8, radius: 3.5, stun: 1.5, weapon: 1 }], ['buff', { mp: 10, dur: 25, stats: { leech: [5, 0.5], dmgPct: [25, 5] } }],
      ['buff', { mp: 14, dur: 30, party: 1, stats: { str: [10, 3], vit: [10, 3], resAll: [10, 2] } }]]; },
    holy: function () { return [
      ['heal', { mp: 6, pct: 15, per: 3 }], ['bolt', { mp: 6, elem: 'magic', base: 14, pierce: 1 }], ['heal', { mp: 10, pct: 10, per: 2, party: 8, cleanse: 1 }],
      ['nova', { mp: 10, elem: 'magic', base: 20, radius: 4 }], ['passive', { stats: { lifePct: 3, resAll: 2 } }]]; },
    trap: function (e) { return [
      ['trap', { mp: 7, max: 2, dur: 15, rate: 1.0, shot: { elem: e, base: 7 } }], ['trap', { mp: 10, max: 3, dur: 15, rate: 1.2, shot: { elem: e, base: 6, count: 3, spread: 0.3 } }],
      ['trap', { mp: 9, max: 5, dur: 30, mine: 1, rate: 0.5, shot: { elem: e, base: 30, explode: 2 } }], ['trap', { mp: 14, max: 3, dur: 15, rate: 1.5, shot: mix({ elem: e, base: 22 }, big(e)) }],
      ['passive', { stats: st(pctKey(e), 8) }]]; },
    guard: function () { return [
      ['passive', { stats: { defPct: 12 } }], ['passive', { stats: { resAll: 4 } }], ['buff', { mp: 8, dur: 20, stats: { defPct: [80, 15], block: [15, 1] } }],
      ['passive', { stats: { block: 2, dodge: 1 } }], ['passive', { stats: { lifePct: 4, regen: 1 } }]]; },
    move: function () { return [
      ['dash', { mp: 5, pct: 50, range: 8, knock: 1 }], ['dash', { mp: 12, blink: 1, range: 9 }], ['buff', { mp: 6, dur: 20, stats: { frw: [30, 3], ias: [10, 2] } }],
      ['passive', { stats: { dodge: 2 } }], ['passive', { stats: { frw: 3, dex: 2 } }]]; },
    poison: function () { return [
      ['melee', { mp: 3, pct: 0, elem: { poison: 14 } }], ['bolt', { mp: 5, elem: 'poison', base: 18, speed: 9 }], ['nova', { mp: 12, elem: 'poison', base: 26, radius: 4.5 }],
      ['area', { mp: 14, elem: 'poison', base: 16, radius: 3, dur: 4 }], ['passive', { stats: { poisonPct: 8 } }]]; },
    beast: function () { return [
      ['buff', { mp: 8, dur: 60, stats: { ias: [20, 2], lifePct: [10, 2] } }], ['buff', { mp: 8, dur: 60, stats: { defPct: [50, 10], lifePct: [20, 3], dmgPct: [15, 3] } }],
      ['melee', { mp: 4, pct: 50, leech: 6 }], ['melee', { mp: 5, pct: 40, hits: 2, bleed: 1 }], ['melee', { mp: 10, pct: 50, hits: 3, crit: 20 }]]; },
    crit: function () { return [
      ['passive', { stats: { crit: 1.5 } }], ['melee', { mp: 6, pct: 120, crit: 30 }], ['shot', { mp: 6, pct: 80, crit: 25, pierce: 1 }],
      ['buff', { mp: 10, dur: 30, stats: { crit: [8, 1], dmgPct: [20, 4] } }], ['passive', { stats: { crit: 1, ias: 2 } }]]; },
    mind: function () { return [
      ['passive', { stats: { manaPct: 4, ene: 2 } }], ['passive', { stats: { mregen: 15, mana: 4 } }], ['buff', { mp: 10, dur: 90, stats: { manaShield: [30, 3] } }],
      ['nova', { mp: 9, cd: 3, elem: 'magic', base: 8, radius: 3.5, stun: 1.5 }], ['passive', { stats: { fcr: 3, spellPct: 3 } }]]; },
    // ---- 琴師：樂曲 (音波新星、群體增益、亂音、自動彈奏) ----
    song: function (e) { return [
      ['nova', mix({ mp: 4, elem: e, base: 9, radius: 3.5 }, cold(e))], ['buff', { mp: 8, dur: 30, party: 1, stats: { ias: [10, 2], frw: [10, 2] } }],
      ['curse', { mp: 8, radius: 4, dur: 8, debuff: { dmg: -30, slow: 30 } }], ['buff', { mp: 15, dur: 30, storm: { elem: e, base: 18, rate: 1.2, radius: 6 } }],
      ['passive', { stats: mix(st(pctKey(e), 6), { auraPct: 3 }) }]]; },
    // 迴響：會連鎖彈跳的音彈
    echo: function (e) { return [
      ['bolt', mix({ mp: 3, elem: e, base: 7, chain: 2 }, cold(e))], ['bolt', { mp: 6, elem: e, base: 6, count: 2, per: 5, spread: 0.3, chain: 2 }],
      ['nova', { mp: 9, elem: e, base: 14, radius: 3.5, slow: 25 }], ['bolt', { mp: 12, elem: e, base: 22, chain: 5, pierce: 1 }],
      ['passive', { stats: { spellPct: 4, fcr: 3 } }]]; },
    // ---- 劍仙：飛劍 (追蹤、分光、劍陣、萬劍) ----
    flysword: function (e) { return [
      ['bolt', mix({ mp: 3, elem: e, base: 8, homing: 1, speed: 12 }, cold(e))], ['bolt', { mp: 6, elem: e, base: 6, count: 3, per: 4, spread: 0.5, homing: 1, pierce: 1 }],
      ['trap', { mp: 9, max: 3, dur: 14, rate: 0.8, shot: { elem: e, base: 9, pierce: 1, speed: 14 } }], ['nova', { mp: 14, cd: 3, elem: e, base: 30, radius: 4.5 }],
      ['passive', { stats: mix(st(pctKey(e), 6), { crit: 1 }) }]]; },
    // 劍心：劍遁衝刺、劍氣、心劍、劍域 (身邊自動出劍)
    swordheart: function () { return [
      ['dash', { mp: 6, pct: 60, range: 8, aoe: 1.8 }], ['melee', { mp: 4, pct: 20, aoe: 1.8, elem: { magic: 10 } }],
      ['bolt', { mp: 6, elem: 'magic', base: 11, pierce: 1, speed: 15 }], ['buff', { mp: 14, dur: 20, storm: { elem: 'magic', base: 20, rate: 1.0, radius: 5 } }],
      ['passive', { stats: { crit: 1, ias: 2, spellPct: 2 } }]]; },
    // 職業特色 (2026-12)：每個職業不再什麼都有；這些樹換成符合職業個性的樹 (舊存檔會退回這些樹的技能點)
    rage: function () { return [
      ['buff', { mp: 6, dur: 30, stats: { dmgPct: [20, 5], leech: [3, 0.3] } }], ['melee', { mp: 4, pct: 70, leech: 8 }],
      ['passive', { stats: { lifePct: 3, leech: 0.5 } }], ['spin', { mp: 9, pct: 50, radius: 2.6, hits: 2 }],
      ['buff', { mp: 15, dur: 15, stats: { ias: [25, 2], dmgPct: [50, 8], defPct: [-30, 0] } }]]; },
    leap: function () { return [
      ['dash', { mp: 6, pct: 70, range: 7, aoe: 2.2, stun: 0.6 }], ['dash', { mp: 9, pct: 110, range: 9, aoe: 1.6, knock: 1 }],
      ['passive', { stats: { frw: 3, str: 2 } }], ['dash', { mp: 14, cd: 3, pct: 220, range: 8, aoe: 3, stun: 1.5 }], ['passive', { stats: { wdmgPct: 6 } }]]; },
    bulwark: function () { return [
      ['buff', { mp: 8, dur: 20, stats: { defPct: [120, 20], block: [15, 1], thorns: [30, 10] } }], ['melee', { mp: 4, pct: 60, knock: 1, stun: 0.8 }],
      ['passive', { stats: { defPct: 10, block: 1 } }], ['nova', { mp: 10, cd: 3, elem: 'phys', base: 10, radius: 3, stun: 1.5, weapon: 1 }],
      ['aura', { radius: 6, stats: { defPct: [60, 12], resAll: [8, 2], thorns: [20, 10] } }]]; },
    hunt: function () { return [
      ['shot', { mp: 3, pct: 20, homing: 1 }], ['shot', { mp: 5, pct: 10, chain: 3 }], ['dash', { mp: 6, blink: 1, range: 6 }],
      ['shot', { mp: 9, pct: -15, volley: 4, count: 2, spread: 0.25 }], ['passive', { stats: { dex: 3, ias: 2 } }]]; },
    meteor: function (e) { return [
      ['area', mix({ mp: 6, elem: e, base: 20, radius: 2, delay: 0.7 }, cold(e))], ['bolt', mix({ mp: 8, elem: e, base: 16, pierce: 1, speed: 7 }, cold(e))],
      ['area', { mp: 12, elem: e, base: 12, radius: 3.5, dur: 3 }], ['area', mix({ mp: 18, cd: 3, elem: e, base: 60, radius: 3.5, delay: 1.2 }, cold(e))],
      ['passive', { stats: mix(st(pctKey(e), 6), { fcr: 3 }) }]]; },
    shadowstep: function () { return [
      ['dash', { mp: 4, pct: 80, range: 6, crit: 20 }], ['dash', { mp: 3, pct: 40, range: 5, aoe: 1.6 }], ['passive', { stats: { dodge: 2, crit: 1 } }],
      ['dash', { mp: 12, cd: 2, pct: 160, range: 8, aoe: 2.6, crit: 25 }], ['buff', { mp: 10, dur: 12, stats: { crit: [15, 1], dodge: [15, 1], frw: [20, 2] } }]]; },
    combo: function () { return [
      ['melee', { mp: 3, pct: 0, hits: 3 }], ['melee', { mp: 5, pct: 120, knock: 1 }], ['spin', { mp: 8, pct: 20, radius: 2.2, hits: 3 }],
      ['nova', { mp: 10, cd: 3, elem: 'phys', base: 12, radius: 3.5, stun: 1.2, weapon: 1 }], ['passive', { stats: { ias: 3, dodge: 1 } }]]; },
    charge: function () { return [
      ['dash', { mp: 5, pct: 100, range: 9, knock: 1 }], ['dash', { mp: 8, pct: 60, range: 8, aoe: 2.4 }], ['passive', { stats: { frw: 4, wdmgPct: 3 } }],
      ['dash', { mp: 14, cd: 3, pct: 240, range: 11, aoe: 2.6, stun: 1.2 }], ['buff', { mp: 8, dur: 20, stats: { frw: [30, 3], ias: [15, 2] } }]]; },
    shadow: function () { return [
      ['summon', { mp: 16, minion: 'shadow', count: 1, max: 1 }], ['dash', { mp: 9, pct: 120, range: 9, crit: 25 }], ['nova', { mp: 9, cd: 3, elem: 'magic', base: 8, radius: 3.5, stun: 1.5 }],
      ['summon', { mp: 24, minion: 'shadowLord', count: 1, max: 1 }], ['passive', { stats: { dodge: 2 } }]]; }
  };

  // 每個職業的 20 棵樹：[樣板, 參數, 樹名, '技能1 技能2 技能3 技能4 技能5']
  var TREES = {
    berserker: [
      ['melee', [], '狂斬', '重擊 連斬 裂地斬 跳斬 刀劍精通'],
      ['heavy', [], '巨力', '碎骨擊 破甲擊 旋風 開山 蠻力'],
      ['blade', [], '亂舞', '雙斬 三連斬 亂舞 回旋舞 疾刃'],
      ['elemMelee', ['fire'], '炎斧', '火斧 爆炎斬 烈焰旋風 火山震 炎斧精通'],
      ['elemMelee', ['cold'], '霜刃', '寒鋒 冰裂斬 霜旋 寒冰震 霜刃精通'],
      ['elemMelee', ['light'], '雷戟', '雷擊 雷霆斬 雷旋 雷震 雷戟精通'],
      ['cry', [], '戰吼', '怒吼 號令 鐵吼 血之吼 戰神之吼'],
      ['curse', [], '威懾', '威嚇 破膽 遲滯 裂魂 震懾'],
      ['guard', [], '鍛體', '鐵膚 自然抗性 金剛身 不動如山 不倒'],
      ['move', [], '狂奔', '衝撞 躍進 狂奔 閃身 疾足'],
      ['crit', [], '殺意', '殺意 致命一擊 擲斧 嗜殺 血怒'],
      ['beast', [], '狂化', '狼魂 熊魂 嗜血 撕咬 野性連擊'],
      ['poison', [], '毒鋒', '毒斬 毒斧 瘴氣爆 腐沼 毒性精通'],
      ['aura', ['fire'], '戰魂', '戰意光環 鐵壁光環 再生光環 烈火光環 疾行光環'],
      ['holy', [], '戰癒', '包紮 震波 戰地急救 震地 頑強'],
      ['summon', ['wolf', 'bear', 'tiger'], '獸伴', '召狼 召熊 獸性 召虎 獸王怒'],
      ['bow', [], '擲射', '飛斧 多重飛斧 穿透飛斧 斧雨 投擲精通'],
      ['trap', ['fire'], '火油', '火油罐 火油陣 火油雷 爆裂油桶 火油精通'],
      ['spell', ['phys'], '震波', '衝擊波 震地波 崩山 天崩 震波精通'],
      ['mind', [], '戰心', '冷靜 調息 氣盾 怒喝 戰意凝聚']
    ],
    guardian: [
      ['heavy', [], '聖盾', '盾擊 破甲盾 盾旋 盾震 盾術精通'],
      ['melee', [], '劍術', '刺擊 連刺 橫斬 衝鋒 劍術精通'],
      ['elemMelee', ['light'], '聖擊', '聖擊 雷光斬 聖光旋 天雷震 聖擊精通'],
      ['elemMelee', ['fire'], '聖焰', '聖焰擊 炎劍 聖火旋 烈焰震 聖焰精通'],
      ['elemMelee', ['magic'], '審判', '審判擊 斷罪 天罰旋 天罰之錘 審判精通'],
      ['aura', ['fire'], '光環', '力量光環 守護光環 祈禱光環 聖火光環 迅捷光環'],
      ['aura2', ['cold'], '聖域', '抗性光環 專注光環 荊棘光環 聖冰光環 統率光環'],
      ['holy', [], '治療', '治療術 聖光彈 淨化 神聖震擊 復甦之光'],
      ['guard', [], '鐵壁', '祝福之盾 抗魔 盾牆 格擋精通 堅忍'],
      ['cry', [], '號令', '戰歌 進軍 震懾吼 復仇誓言 聖戰'],
      ['army', ['spearman', 'bowman', 'rider'], '騎士團', '侍從 軍旗 弓衛 盾陣 聖騎'],
      ['curse', [], '制裁', '衰弱 破甲 束縛 抗性削減 威壓'],
      ['move', [], '衝陣', '衝撞 聖光步 疾行 閃避 神速'],
      ['crit', [], '正義', '正義 斷罪擊 聖矢 正氣 天譴'],
      ['mind', [], '信仰', '虔誠 冥想 聖盾術 聖言 啟示'],
      ['spell', ['magic'], '聖光', '光彈 光環爆 光柱 光之矛 聖光精通'],
      ['spell2', ['light'], '天雷', '雷光 雷陣 雷柱 雷暴 天雷精通'],
      ['trap', ['magic'], '聖印', '聖印 聖印陣 封印 聖光柱 聖印精通'],
      ['summon', ['automaton', 'golem', 'ox'], '守衛', '石衛 聖像 統御 守護巨像 號召'],
      ['blade', [], '疾劍', '雙刺 三刺 劍舞 回旋劍 疾劍']
    ],
    ranger: [
      ['bow', [], '弓術', '魔法箭 多重箭 穿透箭 箭雨 弓術精通'],
      ['elemBow', ['fire'], '火矢', '火箭 爆裂箭 烈焰箭 火雨 火矢精通'],
      ['elemBow', ['cold'], '冰矢', '冰箭 冰爆箭 寒冰箭 冰雨 冰矢精通'],
      ['elemBow', ['light'], '雷矢', '電箭 雷爆箭 雷電箭 雷雨 雷矢精通'],
      ['elemBow', ['poison'], '毒矢', '毒箭 毒爆箭 瘟疫箭 毒雨 毒矢精通'],
      ['elemBow', ['magic'], '靈矢', '靈箭 靈爆箭 引導箭 星雨 靈矢精通'],
      ['crit', [], '鷹眼', '鷹眼 匕首刺 狙殺 專注 神射'],
      ['move', [], '身法', '翻滾 閃現 疾行 靈巧 輕身'],
      ['guard', [], '皮甲', '堅韌 抗性 隱蔽 閃避 強身'],
      ['trap', ['phys'], '獵人陷阱', '弩夾 連弩陷阱 地雷 爆炸陷阱 陷阱精通'],
      ['summon', ['decoy', 'wolf', 'bowman'], '同伴', '誘餌 獵犬 馴獸 弓手同伴 狩獵號角'],
      ['melee', [], '短刀', '刺擊 雙刺 迴刃 突襲 刀術精通'],
      ['bow2', [], '速射', '連珠箭 三連射 散射 狙殺一擊 速射精通'],
      ['curse', [], '標記', '獵人印記 破綻 緩足 弱點 威嚇'],
      ['aura', ['fire'], '營地', '鷹之光環 守望光環 營火光環 火堆光環 風行光環'],
      ['poison', [], '毒術', '毒刃 毒鏢 毒霧 毒沼 毒術精通'],
      ['holy', [], '草藥', '草藥 光矢 解毒 驅散 強健'],
      ['spell', ['cold'], '風雪', '冰錐 冰霜新星 冰霧 冰晶爆 風雪精通'],
      ['mind', [], '專注', '凝神 調息 氣罩 驚嚇 冷靜'],
      ['beast', [], '野性', '狼形 熊形 撲咬 撕裂 野性連擊']
    ],
    elementalist: [
      ['spell', ['fire'], '火', '火彈 火焰新星 炎牆 火球 火焰精通'],
      ['spell2', ['fire'], '烈焰', '火雨 隕石 炎爆 火暴 烈焰精通'],
      ['spell', ['cold'], '冰', '冰彈 冰霜新星 暴風雪 冰球 冰霜精通'],
      ['spell2', ['cold'], '寒冰', '冰刺 冰隕 冰封 寒潮 寒冰精通'],
      ['spell', ['light'], '雷', '電擊 靜電 雷域 連鎖閃電 雷電精通'],
      ['spell2', ['light'], '風暴', '電球 雷擊 雷爆 雷暴 風暴精通'],
      ['spell', ['poison'], '毒', '毒彈 毒霧新星 毒沼 瘟疫 毒術精通'],
      ['spell', ['magic'], '奧術', '魔彈 奧術新星 奧術場 魔光矛 奧術精通'],
      ['spell2', ['magic'], '星辰', '星屑 流星 星爆 星辰之怒 星辰精通'],
      ['spell', ['phys'], '岩', '石彈 地裂 落石 巨岩 岩石精通'],
      ['mind', [], '心法', '冥想 吐納 能量護盾 心靈震爆 法術精通'],
      ['move', [], '傳送', '推擠 瞬移 加速 閃避 輕身'],
      ['guard', [], '護法', '法衣 抗魔 冰甲 護盾術 長生'],
      ['curse', [], '咒術', '衰弱咒 破甲咒 遲緩咒 元素弱化 定身咒'],
      ['aura', ['fire'], '元素場', '熾熱場 護體場 回春場 火焰場 疾風場'],
      ['summon', ['wisp', 'automaton', 'golem'], '元素靈', '火靈 石像 元素親和 岩石巨人 元素號令'],
      ['trap', ['light'], '雷符', '雷符 雷符陣 爆雷符 天雷符 雷符精通'],
      ['trap', ['fire'], '火陣', '火符 火符陣 火雷 焚天符 火陣精通'],
      ['holy', [], '治癒', '治癒 光彈 淨化 光爆 生命精通'],
      ['elemMelee', ['cold'], '杖術', '冰杖擊 寒杖掃 冰旋 冰震 杖術精通']
    ],
    necro: [
      ['summon', ['skeleton', 'skelMage', 'golem'], '白骨', '骷髏兵 骷髏術士 召喚精通 屍魔 亡靈號令'],
      ['summon', ['bloodGolem', 'wisp', 'shadowLord'], '血魂', '血魔 鬼火 血契 屍王 血祭'],
      ['curse', [], '詛咒', '弱化 破甲咒 遲緩 抗性降低 恐懼'],
      ['curse', [], '衰敗', '衰老 腐蝕 枯萎 凋零 定魂'],
      ['poison', [], '毒骨', '毒刃 毒彈 毒霧新星 屍毒沼 毒術精通'],
      ['spell', ['magic'], '骨術', '骨矛 骨爆 骨牢 骨魂 骨術精通'],
      ['spell2', ['poison'], '瘟疫', '疫彈 毒隕 瘟疫爆 疫雲 瘟疫精通'],
      ['spell', ['fire'], '屍火', '鬼火彈 屍爆 冥火場 冥火球 冥火精通'],
      ['spell', ['cold'], '冥寒', '寒魂 冥霜 冥雪 冰魄 冥寒精通'],
      ['mind', [], '冥想', '死氣 吸魂 骨甲 尖嘯 冥思'],
      ['guard', [], '骨盾', '骨盾 抗咒 骨甲術 骨牆 不死身'],
      ['aura', ['poison'], '死域', '死亡光環 骨衛光環 汲取光環 毒雲光環 冥風光環'],
      ['trap', ['poison'], '屍陣', '屍瓶 屍瓶陣 屍雷 毒爆 屍陣精通'],
      ['melee', [], '鐮刀', '揮鐮 連鐮 橫鐮 鬼步 鐮術精通'],
      ['elemMelee', ['poison'], '毒鐮', '毒鐮 毒爆鐮 毒旋 毒震 毒鐮精通'],
      ['elemMelee', ['cold'], '冰鐮', '冰鐮 冰爆鐮 冰旋 冰震 冰鐮精通'],
      ['holy', [], '汲生', '汲生 魂彈 淨魂 魂爆 不朽'],
      ['move', [], '鬼行', '鬼衝 鬼影步 鬼速 鬼閃 鬼足'],
      ['crit', [], '死神', '死印 斬魂 魂箭 收割 死神'],
      ['shadow', [], '亡魂', '怨靈 鬼襲 嚎叫 冥王 鬼隱']
    ],
    assassin: [
      ['blade', [], '爪擊', '虎擊 龍爪 鳳凰擊 疾風連擊 爪術精通'],
      ['melee', [], '刺殺', '背刺 雙刺 暗殺 影突 匕首精通'],
      ['elemMelee', ['fire'], '龍尾', '火爪 龍尾 火輪 炎爆 火爪精通'],
      ['elemMelee', ['cold'], '冰爪', '冰爪 寒爆 冰輪 冰爆 冰爪精通'],
      ['elemMelee', ['light'], '雷爪', '雷爪 雷暴爪 雷輪 雷震 雷爪精通'],
      ['trap', ['light'], '雷陷', '電網陷阱 電網陣 雷地雷 雷霆陷阱 雷陷精通'],
      ['trap', ['fire'], '火陷', '火焰陷阱 火焰陣 火地雷 死亡哨兵 火陷精通'],
      ['trap', ['phys'], '刃陷', '刀刃哨兵 刃陣 刃雷 刃旋陷阱 刃陷精通'],
      ['shadow', [], '影', '影子分身 影步 心靈震爆 影武者 迷蹤'],
      ['move', [], '輕功', '突進 瞬身 爆發 迷步 飛簷'],
      ['crit', [], '致命', '致命 斷喉 飛刀 殺念 必殺'],
      ['poison', [], '毒術', '毒刃 毒鏢 毒煙 毒沼 毒術精通'],
      ['curse', [], '迷魂', '迷魂 破綻 纏足 洩勁 定身'],
      ['mind', [], '心法', '靜心 吐息 氣罩 震魂 冥心'],
      ['guard', [], '護體', '刃盾 抗毒 鐵布衫 格擋 堅韌'],
      ['bow', [], '飛鏢', '飛鏢 散鏢 穿心鏢 鏢雨 鏢術精通'],
      ['bow2', [], '袖箭', '袖箭 連發袖箭 散射 狙擊 袖箭精通'],
      ['spell', ['magic'], '幻術', '幻光 幻爆 幻域 幻刃 幻術精通'],
      ['summon', ['shadow', 'decoy', 'snake'], '影奴', '影奴 替身 影契 毒蛇 影令'],
      ['aura', ['poison'], '暗影', '殺氣場 暗幕 回息 毒霧場 疾影']
    ],
    beastmaster: [
      ['summon', ['wolf', 'bear', 'tiger'], '召獸', '召狼 召熊 獸王之心 召虎 百獸怒'],
      ['summon', ['snake', 'ox', 'golem'], '林獸', '毒藤蛇 野牛 馴養 樹人 自然召喚'],
      ['beast', [], '化形', '狼化 熊化 狂咬 撕裂 狂暴獸性'],
      ['spell', ['fire'], '火山', '熔岩 熔岩新星 地裂 火山爆發 熔岩精通'],
      ['spell2', ['cold'], '颶風', '冰風 冰雹 颶風爆 颶風 颶風精通'],
      ['spell', ['phys'], '大地', '旋風 震地 落石 龍捲風 大地精通'],
      ['spell2', ['light'], '雷雲', '雷雲彈 天雷 雷震 雷雲 雷雲精通'],
      ['spell', ['poison'], '毒林', '毒孢 孢子爆 毒沼 毒藤彈 毒林精通'],
      ['aura', ['cold'], '自然', '野性光環 樹皮光環 生長光環 寒風光環 風之光環'],
      ['guard', [], '樹皮', '樹皮 自然抗性 樹盾 苔蘚 長青'],
      ['heavy', [], '錘術', '重錘 碎甲錘 旋錘 震地錘 錘術精通'],
      ['melee', [], '獸爪', '爪擊 雙爪 橫掃 撲擊 爪擊精通'],
      ['cry', [], '獸吼', '狼嚎 狂奔令 熊吼 血吼 獸王吼'],
      ['move', [], '奔跑', '獸衝 林間步 奔騰 閃躲 迅足'],
      ['holy', [], '生命', '回春 自然之矛 淨化 生命爆 生機'],
      ['crit', [], '獵殺', '獵殺 致命咬 獵矛 獵殺本能 頂級掠食'],
      ['bow', [], '投矛', '標槍 多重標槍 穿刺標槍 槍雨 投矛精通'],
      ['curse', [], '野性威嚇', '低吼 撕甲 纏藤 腐葉 驚嚇'],
      ['mind', [], '靈性', '通靈 調息 靈盾 靈震 冥合'],
      ['trap', ['poison'], '蔓藤', '毒藤 藤陣 爆裂果 食人花 蔓藤精通']
    ],
    monk: [
      ['melee', [], '拳法', '鐵拳 連環拳 震山掌 金剛腿 拳法精通'],
      ['blade', [], '連擊', '雙拳 三連擊 七星拳 旋風腿 快拳'],
      ['heavy', [], '掌法', '推山掌 破甲掌 佛怒 千斤墜 掌力精通'],
      ['elemMelee', ['fire'], '烈陽掌', '火掌 烈陽掌 火輪腿 炎爆掌 烈陽精通'],
      ['elemMelee', ['cold'], '寒冰掌', '寒掌 冰魄掌 寒旋腿 冰震掌 寒冰精通'],
      ['elemMelee', ['light'], '雷霆掌', '雷掌 霹靂掌 雷旋腿 雷震掌 雷霆精通'],
      ['spell', ['magic'], '氣功', '氣彈 氣爆 氣場 氣龍 氣功精通'],
      ['spell2', ['light'], '天雷', '天雷彈 天雷落 雷音 雷暴體 天雷精通'],
      ['holy', [], '治癒', '回春 佛光彈 大悲咒 佛光爆 長生'],
      ['mind', [], '心法', '禪定 吐納 氣盾 獅子吼 無我'],
      ['guard', [], '金剛', '金剛不壞 百毒不侵 鐵布衫 沾衣十八跌 龜息'],
      ['move', [], '輕功', '飛踢 梯雲縱 輕身 凌波 草上飛'],
      ['aura', ['fire'], '羅漢陣', '降魔陣 羅漢陣 回春陣 烈火陣 疾風陣'],
      ['cry', [], '怒目', '喝 行軍 震天吼 怒目 金剛怒'],
      ['crit', [], '點穴', '點穴 一指禪 彈指神通 透勁 破綻'],
      ['curse', [], '封穴', '封力 破體 定身 散功 啞穴'],
      ['summon', ['spearman', 'bowman', 'golem'], '弟子', '武僧弟子 弓手弟子 傳功 銅人 武林令'],
      ['poison', [], '毒掌', '毒掌 毒彈 毒雲 毒沼 毒掌精通'],
      ['bow', [], '暗器', '飛石 散石 穿心石 石雨 暗器精通'],
      ['trap', ['magic'], '符陣', '金剛符 符陣 爆符 佛光陣 符陣精通']
    ],
    lancer: [
      ['melee', [], '槍法', '突刺 連刺 橫掃 衝鋒 槍術精通'],
      ['heavy', [], '重槍', '迴馬槍 破甲槍 旋槍 龍膽 槍勢'],
      ['blade', [], '快槍', '雙刺 三刺 百鳥朝鳳 梨花槍 快槍精通'],
      ['elemMelee', ['fire'], '火龍槍', '火槍 火龍刺 火龍旋 火龍震 火龍精通'],
      ['elemMelee', ['cold'], '寒槍', '寒刺 冰龍刺 冰龍旋 冰龍震 寒槍精通'],
      ['elemMelee', ['light'], '雷槍', '雷刺 雷龍刺 雷龍旋 雷龍震 雷槍精通'],
      ['move', [], '騎術', '衝陣 縱馬 千里 閃避 馳騁'],
      ['cry', [], '戰鼓', '擂鼓 進軍 鐵蹄 血戰 萬夫莫敵'],
      ['army', ['spearman', 'bowman', 'rider'], '統御', '號令 戰旗 召弓兵 盾陣 援軍'],
      ['army', ['spearman', 'bowman', 'rider'], '鐵騎營', '親兵 鐵騎旗 弩手 鐵壁陣 重騎援'],
      ['guard', [], '鐵甲', '鐵甲 抗性 鐵壁 格擋 鐵騎'],
      ['bow', [], '騎射', '騎射 連珠射 穿楊 箭雨 騎射精通'],
      ['bow2', [], '投槍', '投槍 連投 散槍 貫日 投槍精通'],
      ['crit', [], '一騎', '一騎當千 致命刺 穿心箭 銳氣 無雙'],
      ['aura', ['fire'], '軍陣', '鋒矢陣 方圓陣 補給陣 火攻陣 長蛇陣'],
      ['curse', [], '威震', '威震 破陣 絆馬 亂軍 震懾'],
      ['holy', [], '軍醫', '包紮 戰意彈 軍醫 振奮 強身'],
      ['spell', ['phys'], '槍罡', '槍氣 槍罡 震地 槍風 槍意'],
      ['mind', [], '兵法', '兵法 調息 護體 喝退 謀略'],
      ['summon', ['rider', 'ox', 'tiger'], '坐騎', '戰馬 戰牛 馴馬 猛虎 坐騎令']
    ],
    engineer: [
      ['bow2', [], '弩術', '連弩 雙發 散射 重弩 弩術精通'],
      ['bow', [], '弩箭', '弩箭 多重弩 透甲弩 萬箭 箭術精通'],
      ['elemBow', ['fire'], '火弩', '火弩 爆裂弩 烈焰弩 火雨 火弩精通'],
      ['elemBow', ['poison'], '毒弩', '毒弩 毒爆弩 瘟弩 毒雨 毒弩精通'],
      ['elemBow', ['light'], '雷弩', '雷弩 雷爆弩 連鎖弩 雷雨 雷弩精通'],
      ['trap', ['phys'], '機關', '弩塔 連弩塔 絆雷 投石車 機關精通'],
      ['trap', ['fire'], '火器', '火銃塔 火銃陣 地雷 霹靂車 火器精通'],
      ['trap', ['light'], '雷器', '雷火塔 雷網陣 電雷 天雷塔 雷器精通'],
      ['summon', ['ox', 'automaton', 'golem'], '木牛', '木牛 機關人 修繕 鋼鐵巨人 機關令'],
      ['spell', ['fire'], '火藥', '火藥包 霹靂火 火雷 大火藥桶 火藥精通'],
      ['spell2', ['fire'], '爆破', '碎片彈 轟天雷 震爆 連環爆 爆破精通'],
      ['curse', [], '煙霧', '煙霧彈 腐蝕粉 黏膠 破抗粉 閃光彈'],
      ['guard', [], '鐵甲', '鐵甲 抗性 鐵盾 格擋 堅固'],
      ['holy', [], '修理', '修理 鐵彈 大修 震盪 強化'],
      ['move', [], '機動', '彈射 鉤索 加速 閃避 疾步'],
      ['heavy', [], '鐵錘', '重錘 破甲錘 旋錘 震地錘 錘術精通'],
      ['aura', ['fire'], '工坊', '強化場 護甲場 修復場 熱焰場 齒輪場'],
      ['crit', [], '精準', '瞄準 致命擊 狙擊弩 專注 神準'],
      ['mind', [], '巧思', '巧思 調息 能量盾 震盪波 發明'],
      ['spell', ['cold'], '冷凍', '冷凍彈 冷凍新星 冷凍霧 冷凍砲 冷凍精通']
    ],
    qinshi: [
      ['song', ['magic'], '琴音', '清音 流水 斷弦 高山 琴心'],
      ['song', ['light'], '琵琶', '輪指 掃弦 十面埋伏 驚雷曲 琵琶精通'],
      ['song', ['cold'], '簫聲', '寒簫 簫聲咽 凝霜調 霜天曉角 簫藝精通'],
      ['song', ['fire'], '戰鼓', '鼓點 擂鼓 焚陣鼓 炎鼓陣 鼓藝精通'],
      ['song', ['poison'], '笛', '迷笛 引蛇調 瘴笛 百蟲曲 笛藝精通'],
      ['echo', ['magic'], '迴響', '回聲彈 雙聲 三疊 餘音 迴響精通'],
      ['echo', ['light'], '雷音', '雷音彈 雙雷 雷鳴 霹靂弦 雷音精通'],
      ['aura', ['magic'], '曲境', '激昂曲 安神曲 回春曲 魔音曲 輕快曲'],
      ['aura2', ['light'], '樂章', '和弦 凝神調 刺耳音 雷音場 合奏'],
      ['curse', [], '亂音', '靡靡之音 破陣曲 遲滯調 失諧 定魂曲'],
      ['holy', [], '清心', '清心曲 音彈 淨心曲 共鳴爆 長歌'],
      ['mind', [], '律', '調弦 吐納 音障 獅子吼 天籟'],
      ['summon', ['wisp', 'decoy', 'snake'], '聲靈', '音靈 回聲人 知音 蛇舞 群靈合唱'],
      ['spell2', ['magic'], '天籟', '碎音 天音 震魂 天籟之音 天籟精通'],
      ['move', [], '舞步', '旋步 飄移 輕舞 閃身 舞姿'],
      ['guard', [], '霓裳', '霓裳 抗音 羽衣 迴旋 長袖'],
      ['cry', [], '高歌', '高歌 進行曲 震音 血歌 凱歌'],
      ['trap', ['light'], '琴弦陣', '弦陣 雙弦陣 斷弦雷 七弦陣 弦陣精通'],
      ['crit', [], '絕響', '絕響 刺弦 弦箭 專注 絕唱'],
      ['bow', [], '飛弦', '弦刃 多弦 穿心弦 弦雨 飛弦精通']
    ],
    jianxian: [
      ['flysword', ['magic'], '御劍', '御劍術 分光劍 劍陣 萬劍歸宗 御劍精通'],
      ['flysword', ['light'], '雷劍', '雷劍 分雷劍 雷劍陣 天雷劍雨 雷劍精通'],
      ['flysword', ['cold'], '冰劍', '冰魄劍 分冰劍 冰劍陣 雪落千山 冰劍精通'],
      ['flysword', ['fire'], '炎劍', '赤霄 分炎劍 炎劍陣 焚天劍 炎劍精通'],
      ['swordheart', [], '劍心', '劍遁 劍氣斬 心劍 劍域 劍心通明'],
      ['blade', [], '快劍', '雙劍 三疊劍 劍舞 迴風劍 快劍精通'],
      ['melee', [], '劍法', '刺劍 連劍 橫劍 縮地 劍法精通'],
      ['elemMelee', ['magic'], '劍罡', '劍罡 罡氣斬 罡風旋 罡雷震 劍罡精通'],
      ['elemMelee', ['cold'], '寒鋒', '寒鋒 冰裂 寒旋 冰封劍 寒鋒精通'],
      ['move', [], '遁術', '飛遁 瞬身 御風 化影 縱地'],
      ['crit', [], '劍意', '劍意 一劍封喉 飛劍 凝劍 劍神'],
      ['guard', [], '道體', '道體 抗邪 金光咒 劍盾 長生'],
      ['mind', [], '丹田', '內丹 周天 護體罡 喝劍 歸元'],
      ['spell', ['light'], '雷法', '掌心雷 雷光陣 雷池 五雷正法 雷法精通'],
      ['spell2', ['fire'], '丹火', '丹火彈 三昧真火 火龍 天火 丹火精通'],
      ['summon', ['shadow', 'automaton', 'golem'], '劍靈', '劍靈 劍傀 靈契 劍魄巨人 劍靈令'],
      ['trap', ['magic'], '劍樁', '劍樁 四象劍陣 劍雷 誅仙陣 劍樁精通'],
      ['aura2', ['cold'], '道場', '抗邪場 凝神場 劍氣場 寒霜場 道心場'],
      ['curse', [], '符咒', '定身符 破甲符 縛足符 化元符 鎮魂符'],
      ['holy', [], '丹道', '服丹 丹光 淨體 丹爆 金丹']
    ]
  };

  // 換掉不符合職業個性的樹：{ 職業: { 舊樹名: 新樹 } }，位置不變 (技能代號 cls.樹.格 不變，舊存檔用 S.TREE_REWORK 退點)
  var REWORK = {
    berserker: { '毒鋒': ['elemMelee', ['poison'], '毒斧', '毒斧擊 腐蝕斬 毒旋 瘴震 毒斧精通'], '戰魂': ['rage', [], '血怒', '狂血 嗜血斬 血氣 血旋風 狂神降世'],
      '戰癒': ['leap', [], '躍擊', '躍擊 地裂衝 輕身 天墜 巨斧精通'], '獸伴': ['heavy', [], '戰錘', '錘擊 碎盾擊 錘旋 震天錘 錘術精通'],
      '火油': ['cry', [], '狂嘯', '狂嘯 衝鋒號 驚天吼 血嘯 不滅戰意'], '震波': ['blade', [], '雙斧', '雙斧斬 雙斧連 斧舞 斧輪 雙斧精通'],
      '戰心': ['guard', [], '蠻體', '蠻骨 抗打 石皮 不屈 鋼筋'] },
    guardian: { '騎士團': ['bulwark', [], '堡壘', '鐵盾牆 鎮盾擊 厚甲 盾震波 堅守光環'], '衝陣': ['guard', [], '重鎧', '重鎧 抗邪 鋼鐵意志 不退 磐石'],
      '天雷': ['aura', ['light'], '聖光環', '征戰光環 庇護光環 聖療光環 雷光光環 行軍光環'], '聖印': ['bulwark', [], '城壘', '城牆 撼城擊 城甲 鎮山 城主光環'],
      '守衛': ['holy', [], '神恩', '神恩 聖矛 神蹟 聖光震 神眷'], '疾劍': ['heavy', [], '聖錘', '聖錘擊 碎邪錘 錘旋 天錘 聖錘精通'] },
    ranger: { '同伴': ['hunt', [], '追獵', '追蹤箭 連鎖箭 後躍 箭幕 獵手本能'], '短刀': ['bow2', [], '疾射', '疾箭 二連射 扇射 穿雲箭 疾射精通'],
      '營地': ['hunt', [], '遊獵', '獵鷹箭 跳彈箭 翻身 萬箭齊發 遊獵本能'], '毒術': ['trap', ['poison'], '毒陷阱', '毒夾 毒霧陷阱 毒地雷 瘟疫陷阱 毒陷精通'],
      '草藥': ['move', [], '疾風', '躍步 風步 疾風 敏捷 風行'], '風雪': ['trap', ['cold'], '冰陷阱', '冰夾 冰霜陷阱 冰地雷 冰爆陷阱 冰陷精通'],
      '專注': ['bow', [], '長弓', '長弓射 多重長箭 貫穿箭 長箭雨 長弓精通'], '野性': ['elemBow', ['phys'], '破甲箭', '鈍箭 震爆箭 破甲重箭 碎石雨 破甲精通'] },
    elementalist: { '元素靈': ['meteor', ['fire'], '天火', '炎星 熔核彈 爆炎陣 天火降 天火精通'], '治癒': ['meteor', ['cold'], '冰星', '霜星 寒核彈 冰爆陣 冰河降 冰星精通'],
      '杖術': ['meteor', ['light'], '雷星', '雷星 電核彈 雷爆陣 雷霆降 雷星精通'] },
    necro: { '鐮刀': ['army', ['skeleton', 'skelMage', 'golem'], '亡軍', '骷髏衛 死靈光環 骷髏弓手 骨牆光環 亡軍再起'],
      '毒鐮': ['summon', ['bloodGolem', 'skeleton', 'golem'], '血肉', '血傀 骨僕 血肉精通 肉山 血肉祭'],
      '冰鐮': ['summon', ['wisp', 'skelMage', 'shadowLord'], '幽魂', '鬼火群 骨巫 幽冥精通 幽王 冥祭'], '死神': ['curse', [], '冥咒', '冥咒 蝕骨咒 縛魂咒 腐元咒 鎖魂咒'] },
    assassin: { '心法': ['shadowstep', [], '瞬殺', '瞬殺 連閃 影身 千影斬 隱匿'], '幻術': ['shadowstep', [], '鬼步', '鬼步殺 鬼閃 鬼身 百鬼斬 鬼隱術'],
      '影奴': ['blade', [], '雙刃', '雙刃擊 雙刃連 刃舞 刃輪 雙刃精通'], '暗影': ['trap', ['poison'], '毒陷', '毒針陷阱 毒網陣 毒雷 毒霧哨兵 毒陷精通'],
      '毒術': ['elemMelee', ['poison'], '毒爪', '毒爪 毒爆爪 毒輪 毒爆 毒爪精通'] },
    beastmaster: { '錘術': ['summon', ['wolf', 'snake', 'bear'], '狼群', '狼群 蛇群 群獸精通 巨熊王 狩獵令'],
      '獸爪': ['army', ['wolf', 'bear', 'tiger'], '獸群', '頭狼 狂野光環 熊伴 獸甲光環 虎嘯群'],
      '投矛': ['summon', ['tiger', 'ox', 'golem'], '巨獸', '劍齒虎 巨角牛 巨獸精通 古樹巨人 巨獸怒'], '獵殺': ['beast', [], '獸魂', '豹化 熊魂 獸咬 撕扯 獸魂連擊'] },
    monk: { '弟子': ['combo', [], '連環', '連環掌 寸勁 旋風踢 獅吼功 連環精通'], '毒掌': ['elemMelee', ['poison'], '毒砂掌', '毒砂 毒砂掌 毒旋腿 毒震掌 毒砂精通'],
      '暗器': ['combo', [], '腿法', '踢腿 寸拳 掃堂腿 震地拳 腿法精通'], '符陣': ['blade', [], '百裂', '百裂拳 千手 亂拳 旋拳 百裂精通'],
      '天雷': ['elemMelee', ['magic'], '佛掌', '佛掌 如來掌 佛光腿 大日掌 佛掌精通'] },
    lancer: { '槍罡': ['charge', [], '奔襲', '突騎 踏陣 驍騎 萬騎衝 奔襲令'], '軍醫': ['charge', [], '鐵騎衝', '鐵騎突 破陣衝 鐵騎魂 千騎踏 鐵騎令'],
      '兵法': ['heavy', [], '霸王槍', '霸王刺 斷槍 霸王旋 霸王震 霸王槍意'], '坐騎': ['blade', [], '連槍', '點槍 抖槍 槍花 迴旋槍 連槍精通'] },
    engineer: { '鐵錘': ['trap', ['cold'], '冰器', '冰砲塔 冰霧陣 冰雷 冰封塔 冰器精通'], '修理': ['trap', ['poison'], '毒器', '毒煙塔 毒霧陣 毒雷 毒氣車 毒器精通'],
      '巧思': ['bow2', [], '機弩', '機弩 雙機弩 散機弩 重機弩 機弩精通'] },
    qinshi: { '絕響': ['echo', ['fire'], '焚音', '焚音彈 雙焚 焚曲 烈弦 焚音精通'], '聲靈': ['echo', ['cold'], '寒音', '寒音彈 雙寒 寒曲 冰弦 寒音精通'],
      '飛弦': ['echo', ['poison'], '蠱音', '蠱音彈 雙蠱 蠱曲 毒弦 蠱音精通'] },
    jianxian: { '劍靈': ['flysword', ['poison'], '毒劍', '碧磷劍 分毒劍 毒劍陣 萬毒劍雨 毒劍精通'], '丹道': ['flysword', ['phys'], '鐵劍', '玄鐵劍 分鐵劍 鐵劍陣 劍山 鐵劍精通'],
      '丹火': ['swordheart', [], '劍魄', '劍魄遁 劍魄斬 魄劍 劍魄域 劍魄通明'] }
  };
  S.TREE_REWORK = {};
  Object.keys(REWORK).forEach(function (cls) {
    S.TREE_REWORK[cls] = [];
    TREES[cls].forEach(function (tr, i) { var R = REWORK[cls][tr[2]]; if (R) { TREES[cls][i] = R; S.TREE_REWORK[cls].push(i); } });
    if (S.TREE_REWORK[cls].length !== Object.keys(REWORK[cls]).length) throw new Error('rework ' + cls + ': tree name not found');
  });

  S.SKILLS = {};
  S.CLASS_SKILLS = {};
  S.SKILL_MAX = 20;
  Object.keys(TREES).forEach(function (cls) {
    var ids = S.CLASS_SKILLS[cls] = [];
    S.CLASSES[cls].trees = [];
    S.CLASSES[cls].treeKind = [];
    TREES[cls].forEach(function (tr, ti) {
      var made = T[tr[0]].apply(null, tr[1]), names = tr[3].split(' ');
      if (names.length !== 5) throw new Error(cls + ' ' + tr[2] + ' needs 5 names');
      S.CLASSES[cls].trees.push(tr[2]);
      S.CLASSES[cls].treeKind.push(tr[0]);
      var prev = null;
      made.forEach(function (m, k) {
        var sk = { id: cls + '.' + ti + '.' + k, name: names[k], tree: ti, tier: k, req: S.TREE_REQ[k], type: m[0], cls: cls, pre: prev };
        for (var key in m[1]) sk[key] = m[1][key];
        S.SKILLS[sk.id] = sk;
        ids.push(sk.id);
        prev = sk.id;
      });
    });
  });
  // 每個職業一個復活技能 (學會就有效：倒下時原地復活)
  S.REVIVE_SKILLS = { berserker: '不屈', guardian: '復甦之光', ranger: '強身', elementalist: '長生', necro: '不死身', assassin: '鬼隱術',
    beastmaster: '生機', monk: '龜息', lancer: '無雙', engineer: '堅固', qinshi: '長歌', jianxian: '歸元' };
  Object.keys(S.REVIVE_SKILLS).forEach(function (cls) {
    var id = S.CLASS_SKILLS[cls].filter(function (i) { return S.SKILLS[i].name === S.REVIVE_SKILLS[cls]; })[0];
    if (!id) throw new Error('revive skill ' + cls);
    S.SKILLS[id].revive = 1; S.REVIVE_SKILLS[cls] = id;
  });
  // 用名字找技能 (測試、說明用)
  S.findSkill = function (cls, name) {
    return S.CLASS_SKILLS[cls].filter(function (id) { return S.SKILLS[id].name === name; })[0] || null;
  };
})(window.Sango);

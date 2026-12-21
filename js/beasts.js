/*
 * 新怪物：22 種體型 (巨大 / 大型 / 中型) × 4 種顏色 (赤火、蒼冰、碧毒、紫電) = 88 種；第二批 12 種沒有五官，只看形體
 * 點陣圖在 beastart.js (tools/beastgen.py 產生)。巨大的怪一群只來 1~2 隻、大型的少一點。
 */
(function (S) {
  'use strict';
  var FORMS = [
    { k: 'golem',    name: '岩傀',   size: '巨大', scale: 2.1, hp: 4.0, dmg: 1.8, speed: 1.9, ai: 'melee',   xp: 3.2, pack: 0.3 },
    { k: 'ogre',     name: '蠻角魔', size: '巨大', scale: 2.1, hp: 3.6, dmg: 2.0, speed: 2.2, ai: 'charger', xp: 3.2, pack: 0.3 },
    { k: 'treant',   name: '樹妖',   size: '巨大', scale: 2.1, hp: 3.8, dmg: 1.6, speed: 1.7, ai: 'caster',  xp: 3.2, pack: 0.3 },
    { k: 'beetle',   name: '鐵甲蟹', size: '大型', scale: 1.5, hp: 2.4, dmg: 1.3, speed: 2.8, ai: 'charger', xp: 2.0, pack: 0.6 },
    { k: 'spider',   name: '巨蛛',   size: '大型', scale: 1.5, hp: 1.8, dmg: 1.4, speed: 3.8, ai: 'melee',   xp: 1.9, pack: 0.6 },
    { k: 'ape',      name: '山魈',   size: '大型', scale: 1.5, hp: 2.2, dmg: 1.5, speed: 3.4, ai: 'melee',   xp: 2.0, pack: 0.6 },
    { k: 'toad',     name: '巨蟾',   size: '大型', scale: 1.5, hp: 2.0, dmg: 1.3, speed: 2.4, ai: 'ranged',  xp: 1.9, pack: 0.6 },
    { k: 'bat',      name: '妖蝠',   size: '中型', scale: 1.2, hp: 0.8, dmg: 0.9, speed: 4.6, ai: 'melee',   xp: 1.1 },
    { k: 'mushroom', name: '菇妖',   size: '中型', scale: 1.2, hp: 1.0, dmg: 1.1, speed: 2.2, ai: 'caster',  xp: 1.3 },
    { k: 'slime',    name: '泥魅',   size: '中型', scale: 1.2, hp: 1.3, dmg: 0.9, speed: 2.0, ai: 'melee',   xp: 1.1 },
    // 第二批：沒有五官，只看形體
    { k: 'mammoth',  name: '巨象',   size: '巨大', scale: 2.1, hp: 4.2, dmg: 1.7, speed: 2.0, ai: 'charger', xp: 3.3, pack: 0.3 },
    { k: 'crystal',  name: '晶魔',   size: '巨大', scale: 2.0, hp: 3.4, dmg: 1.8, speed: 1.8, ai: 'caster',  xp: 3.2, pack: 0.3 },
    { k: 'hydra',    name: '雙首蛇', size: '巨大', scale: 2.1, hp: 3.6, dmg: 1.9, speed: 2.0, ai: 'ranged',  xp: 3.3, pack: 0.3 },
    { k: 'scorpion', name: '巨蠍',   size: '大型', scale: 1.5, hp: 2.2, dmg: 1.5, speed: 3.2, ai: 'melee',   xp: 2.0, pack: 0.6 },
    { k: 'centipede', name: '百足',  size: '大型', scale: 1.5, hp: 1.9, dmg: 1.4, speed: 4.0, ai: 'melee',   xp: 1.9, pack: 0.6 },
    { k: 'raptor',   name: '怪鳥',   size: '大型', scale: 1.5, hp: 1.6, dmg: 1.4, speed: 4.4, ai: 'melee',   xp: 1.9, pack: 0.6 },
    { k: 'wraith',   name: '怨靈',   size: '大型', scale: 1.5, hp: 1.6, dmg: 1.5, speed: 3.0, ai: 'caster',  xp: 2.0, pack: 0.6 },
    { k: 'mantis',   name: '刀螳',   size: '大型', scale: 1.5, hp: 1.8, dmg: 1.8, speed: 3.8, ai: 'melee',   xp: 2.0, pack: 0.6 },
    { k: 'jelly',    name: '浮游',   size: '中型', scale: 1.2, hp: 0.9, dmg: 1.0, speed: 2.4, ai: 'caster',  xp: 1.2 },
    { k: 'urchin',   name: '刺球',   size: '中型', scale: 1.2, hp: 1.2, dmg: 1.0, speed: 3.0, ai: 'charger', xp: 1.2 },
    { k: 'flame',    name: '焰靈',   size: '中型', scale: 1.2, hp: 0.8, dmg: 1.1, speed: 3.4, ai: 'caster',  xp: 1.2 },
    { k: 'hornbug',  name: '角甲蟲', size: '中型', scale: 1.2, hp: 1.4, dmg: 1.0, speed: 2.8, ai: 'charger', xp: 1.2 }
  ];
  // 每種顏色：調色盤、攻擊元素、常出現的地區 (THEMES 索引)
  var COLORS = [
    { k: 'Red',    name: '赤', elem: 'fire',  themes: [3, 5],
      pal: { o: '#2a0c08', a: '#c8482c', b: '#842418', c: '#f08050', d: '#ffb030', D: '#c06818', e: '#ffe060' } },
    { k: 'Blue',   name: '蒼', elem: 'cold',  themes: [4, 2],
      pal: { o: '#0c1630', a: '#3a78c8', b: '#1f437e', c: '#78b0ec', d: '#90e0f8', D: '#4898c0', e: '#e0f8ff' } },
    { k: 'Green',  name: '碧', elem: 'poison', poison: 1, themes: [0, 1],
      pal: { o: '#0e2008', a: '#4c9a38', b: '#2a5c20', c: '#88c858', d: '#d8e850', D: '#98a830', e: '#f8f070' } },
    { k: 'Purple', name: '紫', elem: 'light', themes: [1, 2, 5, 3, 4, 0],
      pal: { o: '#1c0c28', a: '#8048b8', b: '#48287a', c: '#b080e0', d: '#ff80d8', D: '#b04898', e: '#ffc8f0' } }
  ];
  S.BEAST_FORMS = FORMS; S.BEAST_COLORS = COLORS;
  S.BEAST_BASE = { f: '#e8d8b8', F: '#a89070', k: '#7a5028', K: '#4a2c14', w: '#f0ece2', p: '#1a1418', r: '#e02818', y: '#ffe040' };

  FORMS.forEach(function (F, fi) {
    COLORS.forEach(function (C) {
      var id = F.k + C.k;
      S.MONSTERS[id] = { name: C.name + F.name, sprite: 'b_' + F.k, pal: C.pal, hp: F.hp, dmg: F.dmg, speed: F.speed, ai: F.ai,
                         elem: C.elem, poison: C.poison, xp: F.xp, scale: F.scale, pack: F.pack, size: F.size, beast: 1 };
      var th = C.themes[fi % C.themes.length];
      if (F.size === '巨大' && th === 0) th = C.themes[(fi + 1) % C.themes.length];   // 新手區不出巨大的怪
      if (S.THEMES[th]) S.THEMES[th].mobs.push(id);
    });
  });
})(window.Sango);

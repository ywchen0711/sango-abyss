/* 手工設計的傳奇裝備與套裝
 * 數值寫成「該屬性在這個物品等級的上限 × 比例」，所以同一件裝備高等掉落會更強
 * 傳奇：沿用 Legend 的格式 (stats / effects / rules / cond)，跟 AI 設計的傳奇一起掉落
 * 套裝：綠色品質，穿越多件啟動越多套裝加成，湊齊整套再多一個特效 */
(function (S) {
  'use strict';
  var G = S.G;
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }

  // ======================= 傳奇 =======================
  // min：最低物品等級；stats: [屬性, 比例]
  S.FIXED_UNIQUES = [
    { id: 'u_ashfang', name: '燼牙', slot: 'weapon', kind: 'sword', min: 1, elem: 'fire',
      stats: [['fireDmg', 0.8], ['firePct', 0.6], ['ias', 0.4], ['str', 0.4]],
      effects: [{ on: 'hit', do: 'nova', chance: 12, radius: 2.2, power: 120, elem: 'fire' }],
      rules: [{ rule: 'convert', elem: 'fire', pct: 40 }],
      lore: '劍身裡封著一截不肯熄滅的炭火。', look: { metal: '#a04828', gem: '#d86018' } },
    { id: 'u_frostwhisper', name: '霜語長弓', slot: 'weapon', kind: 'bow', min: 6, elem: 'cold',
      stats: [['coldDmg', 0.9], ['dex', 0.5], ['crit', 0.5], ['frw', 0.3]],
      effects: [{ on: 'crit', do: 'chain', count: 4, power: 90, elem: 'cold' }],
      rules: [{ rule: 'multishot', count: 2 }],
      lore: '拉弦時會聽見北風在耳邊說話。', look: { metal: '#7aa0c8', wood: '#3a4a6a', gem: '#5a8ad8' } },
    { id: 'u_mountainsplitter', name: '斷嶽', slot: 'weapon', kind: 'axe', min: 10, elem: 'phys',
      stats: [['wdmgPct', 0.8], ['maxDmg', 0.7], ['str', 0.6], ['ias', -0.3]],
      rules: [{ rule: 'cleave', radius: 2, pct: 70 }, { rule: 'execute', pct: 10 }],
      effects: [{ on: 'crit', do: 'stun', chance: 40, radius: 1.8, dur: 1 }],
      lore: '傳說有人用它劈開過一座山，然後山就不見了。', look: { metal: '#8a8a94', wood: '#4a2a18', gem: '#b03028' } },
    { id: 'u_thunderhead', name: '雷首錘', slot: 'weapon', kind: 'mace', min: 14, elem: 'light',
      stats: [['lightDmg', 0.9], ['lightPct', 0.5], ['dmgPct', 0.4], ['resLight', 0.5]],
      effects: [{ on: 'hit', do: 'chain', chance: 25, count: 3, power: 80, elem: 'light' }, { on: 'tick', do: 'storm', cd: 10, dur: 4, power: 60, elem: 'light' }],
      lore: '每敲一下，遠方就響一聲悶雷。', look: { metal: '#c8b048', gem: '#d8c040' } },
    { id: 'u_ghostbanner', name: '百鬼幡', slot: 'weapon', kind: 'wand', min: 8, elem: 'magic',
      stats: [['minionPct', 0.8], ['spellPct', 0.4], ['ene', 0.5], ['mana', 0.5]],
      effects: [{ on: 'kill', do: 'summon', chance: 25, minion: 'skeleton', count: 1, dur: 20 }, { on: 'cast', do: 'curse', chance: 30, stat: 'res', val: 30, radius: 3, dur: 5 }],
      lore: '幡上的名字，每天都會多一個。', look: { metal: '#8a6ab0', wood: '#3a2a4a', gem: '#a050d0' } },
    { id: 'u_starfall', name: '墜星杖', slot: 'weapon', kind: 'staff', min: 18, elem: 'fire',
      stats: [['spellPct', 0.8], ['fcr', 0.6], ['firePct', 0.5], ['skillsAll', 0.7]],
      effects: [{ on: 'cast', do: 'meteor', chance: 30, radius: 2.5, power: 160, elem: 'fire' }],
      lore: '杖頭的石頭是從天上掉下來的，還是熱的。', look: { metal: '#6a4a3a', wood: '#3a2418', gem: '#e06a18' } },
    { id: 'u_vipercoil', name: '蛇蛻爪', slot: 'weapon', kind: 'claw', min: 12, elem: 'poison',
      stats: [['poisonDmg', 1], ['poisonPct', 0.6], ['ias', 0.6], ['dodge', 0.4]],
      effects: [{ on: 'dodge', do: 'buff', chance: 100, stat: 'crit', val: 0.8, dur: 3, cd: 2 }, { on: 'hit', do: 'echo', chance: 18, count: 2, power: 60 }],
      lore: '戴上之後，你會開始討厭冬天。', look: { metal: '#6a9a48', gem: '#5ab040' } },
    { id: 'u_heavenpiercer', name: '穿雲槍', slot: 'weapon', kind: 'spear', min: 22, elem: 'phys',
      stats: [['wdmgPct', 0.7], ['pierce', 0.8], ['crit', 0.6], ['frw', 0.4]],
      effects: [{ on: 'attack', do: 'bolt', chance: 30, count: 3, power: 70, elem: 'phys' }],
      lore: '槍尖指過的雲，到現在還破著一個洞。', look: { metal: '#b8b8c4', wood: '#5a3a22', gem: '#b04030' } },
    { id: 'u_ironwill', name: '不動盾', slot: 'offhand', min: 6,
      stats: [['defPct', 0.8], ['block', 0.7], ['vit', 0.5], ['resAll', 0.4]],
      effects: [{ on: 'block', do: 'nova', chance: 100, radius: 2.5, power: 140, cd: 1, elem: 'phys' }],
      lore: '它從來沒有後退過，主人倒是常常。', look: { metal: '#8a8a94', gem: '#5a8ad8' } },
    { id: 'u_mirrorward', name: '照妖鏡盾', slot: 'offhand', min: 16, elem: 'magic',
      stats: [['resAll', 0.7], ['manaShield', 0.6], ['ene', 0.4], ['block', 0.5]],
      effects: [{ on: 'struck', do: 'curse', chance: 20, stat: 'def', val: 40, radius: 3, dur: 5 }],
      lore: '照到它的妖怪，會先看見自己的樣子。', look: { metal: '#c8b048', gem: '#a050d0' } },
    { id: 'u_wolfskull', name: '狼首盔', slot: 'helm', min: 4,
      stats: [['life', 0.6], ['leech', 0.6], ['str', 0.4], ['crit', 0.3]],
      effects: [{ on: 'kill', do: 'summon', chance: 15, minion: 'wolf', count: 1, dur: 15 }],
      lore: '狼王的頭骨，裡面還留著牠的脾氣。', look: { metal: '#9a9284', gem: '#b03028' } },
    { id: 'u_sagecrown', name: '觀星冠', slot: 'helm', min: 14, elem: 'magic',
      stats: [['skillsAll', 0.7], ['mana', 0.6], ['mregen', 0.6], ['xpPct', 0.8]],
      cond: [{ when: 'still', k: 'spellPct', v: 0.8 }],
      lore: '戴著它看天，星星會排成字。', look: { metal: '#c8b048', gem: '#5a8ad8' } },
    { id: 'u_ashenrobe', name: '灰燼法袍', slot: 'armor', min: 10, elem: 'fire',
      stats: [['resFire', 0.9], ['firePct', 0.6], ['fcr', 0.5], ['lifePct', 0.4]],
      effects: [{ on: 'struck', do: 'nova', chance: 15, radius: 3, power: 110, elem: 'fire' }],
      lore: '這件袍子燒過三次，每次都比上一次更好看。', look: { metal: '#6a2a1a', gem: '#e06a18' } },
    { id: 'u_dragonscale', name: '龍鱗甲', slot: 'armor', min: 24,
      stats: [['defPct', 0.9], ['life', 0.8], ['resAll', 0.6], ['thorns', 0.6]],
      effects: [{ on: 'lowhp', do: 'heal', power: 35, cd: 25 }],
      rules: [{ rule: 'size', scale: 1.15 }],
      lore: '鱗片會在主人受傷時自己闔上。', look: { metal: '#4a7a5a', gem: '#c8b048' } },
    { id: 'u_ghoststep', name: '鬼步', slot: 'boots', min: 8,
      stats: [['frw', 0.9], ['dodge', 0.6], ['dex', 0.4], ['resPoison', 0.5]],
      effects: [{ on: 'struck', do: 'blink', chance: 12, cd: 4 }],
      cond: [{ when: 'moving', k: 'dodge', v: 0.6 }],
      lore: '走路沒有聲音，連影子都跟不太上。', look: { metal: '#3a3a4a', gem: '#8a6ab0' } },
    { id: 'u_magmatread', name: '熔岩履', slot: 'boots', min: 20, elem: 'fire',
      stats: [['frw', 0.6], ['resFire', 0.8], ['fireDmg', 0.5], ['vit', 0.4]],
      effects: [{ on: 'tick', do: 'nova', cd: 3, radius: 2, power: 70, elem: 'fire' }],
      lore: '走過的地方，草要過一個月才長得回來。', look: { metal: '#6a2a1a', gem: '#e06a18' } },
    { id: 'u_thiefhand', name: '妙手', slot: 'gloves', min: 3,
      stats: [['gf', 0.9], ['mf', 0.6], ['ias', 0.4], ['dex', 0.3]],
      effects: [{ on: 'kill', do: 'gold', chance: 30 }],
      lore: '戴著它握手，對方的錢包會少一點。', look: { metal: '#c8b048', gem: '#d8c040' } },
    { id: 'u_tigerclaw', name: '虎爪手', slot: 'gloves', min: 16,
      stats: [['ias', 0.7], ['crit', 0.6], ['str', 0.5], ['leech', 0.4]],
      effects: [{ on: 'kill', do: 'buff', chance: 40, stat: 'ias', val: 0.7, dur: 5 }],
      lore: '手套裡縫著真的虎爪，指甲剪不斷。', look: { metal: '#c87830', gem: '#b03028' } },
    { id: 'u_ninedragon', name: '九龍帶', slot: 'belt', min: 12,
      stats: [['life', 0.7], ['str', 0.4], ['vit', 0.5], ['regen', 0.6]],
      cond: [{ when: 'crowd', k: 'defPct', v: 1 }],
      lore: '九條龍繞成一圈，每一條都想咬自己的尾巴。', look: { metal: '#c8b048', gem: '#4a7a5a' } },
    { id: 'u_soulbead', name: '攝魂珠', slot: 'amulet', min: 10, elem: 'magic',
      stats: [['skillsAll', 0.7], ['manaOnKill', 0.8], ['spellPct', 0.5], ['resAll', 0.3]],
      effects: [{ on: 'kill', do: 'explode', chance: 30, radius: 2.5, power: 110, elem: 'magic' }],
      lore: '珠子裡關著的東西，偶爾會敲一敲玻璃。', look: { gem: '#a050d0' } },
    { id: 'u_suntalisman', name: '日輪墜', slot: 'amulet', min: 26, elem: 'fire',
      stats: [['skillsAll', 1], ['dmgPct', 0.5], ['lifePct', 0.4], ['resFire', 0.6]],
      effects: [{ on: 'tick', do: 'nova', cd: 6, radius: 3, power: 100, elem: 'fire' }],
      lore: '半夜拿出來，房間會亮得像中午。', look: { gem: '#e06a18' } },
    { id: 'u_bloodpact', name: '血契指環', slot: 'ring1', min: 6,
      stats: [['leech', 0.9], ['lifeOnKill', 0.7], ['dmgPct', 0.4], ['lifePct', -0.3]],
      rules: [{ rule: 'berserk', pct: 100 }],
      lore: '戴上時要先付一滴血，之後就一直在付。', look: { gem: '#b03028' } },
    { id: 'u_stormeye', name: '風暴之眼', slot: 'ring1', min: 18, elem: 'light',
      stats: [['lightPct', 0.7], ['fcr', 0.5], ['lightDmg', 0.6], ['mana', 0.4]],
      effects: [{ on: 'struck', do: 'chain', chance: 15, count: 4, power: 80, elem: 'light' }],
      lore: '戒指中間永遠是一片安靜，周圍永遠在打雷。', look: { gem: '#d8c040' } },
    { id: 'u_featherring', name: '羽化環', slot: 'ring1', min: 28,
      stats: [['frw', 0.6], ['dodge', 0.6], ['dex', 0.5], ['skillsAll', 0.7]],
      rules: [{ rule: 'size', scale: 0.8 }],
      cond: [{ when: 'alone', k: 'regen', v: 1 }],
      lore: '戴久了，人會變輕。', look: { gem: '#7aa0c8' } }
  ];

  function toRaw(U, ilvl) {
    var cap = S.Legend.cap;
    var fx = (U.effects || []).map(function (f) {
      var o = JSON.parse(JSON.stringify(f));
      if (o.stat && o.val <= 1 && o.do === 'buff') o.val = cap(o.stat, ilvl) * o.val;
      if (!o.elem) o.elem = U.elem || 'phys';
      return o;
    });
    return {
      name: U.name, lore: U.lore, look: U.look || {},
      stats: U.stats.map(function (s) { return { k: s[0], v: cap(s[0], ilvl) * s[1] }; }),
      effects: fx, rules: (U.rules || []).slice(),
      cond: (U.cond || []).map(function (c) { return { when: c.when, k: c.k, v: cap(c.k, ilvl) * c.v }; })
    };
  }
  // 依物品等級挑一件 (可指定部位)
  S.makeFixedUnique = function (ilvl, opts) {
    opts = opts || {};
    var pool = S.FIXED_UNIQUES.filter(function (U) { return U.min <= ilvl && (!opts.slot || U.slot === opts.slot || (opts.slot === 'ring2' && U.slot === 'ring1')) && (!opts.id || U.id === opts.id); });
    if (!pool.length) return null;
    var U = pick(pool);
    var it = S.makeItem(ilvl, 'normal', { slot: U.slot, kind: U.kind, plain: 1 });
    it.q = 'unique'; it.gen = 1; it.fixed = U.id; it.aff = []; it.req = Math.min(S.REQ_MAX, Math.max(1, Math.floor(ilvl * 0.85)));
    if (it.dmg) it.dmg = [Math.round(it.dmg[0] * 1.3), Math.round(it.dmg[1] * 1.3)];
    if (it.def) it.def = Math.round(it.def * 1.3);
    it.ctx = S.Legend.context(opts.src);
    it.pw = S.Legend.power(ilvl, opts.area !== undefined ? opts.area : S.dropArea());
    S.Legend.apply(it, toRaw(U, ilvl), 'fixed');
    it.uname = U.name;
    it.lg.from = '傳世名器' + (opts.src ? '・' + it.lg.from : '');
    return it;
  };

  // ======================= 套裝 =======================
  S.SETS = {
    redcliff: { name: '赤壁烽火', min: 4, lore: '那一夜江上的火，有一部分到現在還沒熄。',
      pieces: [
        { slot: 'helm', name: '赤壁・烽火盔', stats: [['resFire', 0.6], ['life', 0.4]] },
        { slot: 'armor', name: '赤壁・焚江甲', stats: [['defPct', 0.5], ['firePct', 0.4]] },
        { slot: 'gloves', name: '赤壁・借風手', stats: [['ias', 0.4], ['fireDmg', 0.5]] },
        { slot: 'amulet', name: '赤壁・東風符', stats: [['firePct', 0.5], ['fcr', 0.3]] }
      ],
      common: ['life', 0.4],
      bonus: [{ n: 2, stats: [['fireDmg', 0.6], ['lifePct', 0.3]] }, { n: 3, stats: [['firePct', 0.6], ['resFire', 0.5]], rules: [{ rule: 'trail', elem: 'fire', pct: 70 }] },
              { n: 4, stats: [['skillsAll', 0.7], ['dmgPct', 0.6]], effects: [{ on: 'hit', do: 'nova', chance: 15, radius: 2.5, power: 140, elem: 'fire' }, { on: 'cast', do: 'rain', chance: 25, count: 3, dur: 3, power: 90, cd: 5, elem: 'fire' }], rules: [{ rule: 'convert', elem: 'fire', pct: 50 }, { rule: 'thrift', pct: 20 }] }] },
    snowhunter: { name: '雪原獵人', min: 6, lore: '獵人說，雪地裡最安靜的那個才是獵物。',
      pieces: [
        { slot: 'weapon', kind: 'bow', name: '雪原・白羽弓', stats: [['coldDmg', 0.6], ['dex', 0.4]] },
        { slot: 'helm', name: '雪原・狐皮帽', stats: [['resCold', 0.6], ['crit', 0.3]] },
        { slot: 'boots', name: '雪原・踏雪靴', stats: [['frw', 0.5], ['dodge', 0.3]] },
        { slot: 'ring1', name: '雪原・冰晶戒', stats: [['coldPct', 0.5], ['dex', 0.3]] }
      ],
      common: ['dex', 0.4],
      bonus: [{ n: 2, stats: [['ias', 0.4], ['coldDmg', 0.5]] }, { n: 3, stats: [['coldPct', 0.6], ['crit', 0.4]], cond: [{ when: 'still', k: 'crit', v: 0.8 }] },
              { n: 4, stats: [['dex', 0.6], ['wdmgPct', 0.6]], effects: [{ on: 'crit', do: 'chain', count: 5, power: 90, elem: 'cold' }, { on: 'struck', do: 'timestop', chance: 10, dur: 3, cd: 12, elem: 'cold' }], rules: [{ rule: 'multishot', count: 2 }, { rule: 'pierce' }, { rule: 'haste', pct: 20 }] }] },
    ironwall: { name: '鐵壁營', min: 8, lore: '鐵壁營只剩一個人的那天，城還是沒破。',
      pieces: [
        { slot: 'offhand', name: '鐵壁・鎮營盾', stats: [['block', 0.6], ['defPct', 0.4]] },
        { slot: 'armor', name: '鐵壁・重鎧', stats: [['def', 0.6], ['vit', 0.4]] },
        { slot: 'helm', name: '鐵壁・兜鍪', stats: [['life', 0.5], ['resAll', 0.3]] },
        { slot: 'belt', name: '鐵壁・腰甲', stats: [['vit', 0.5], ['regen', 0.4]] },
        { slot: 'boots', name: '鐵壁・鐵脛', stats: [['def', 0.5], ['thorns', 0.5]] }
      ],
      common: ['vit', 0.4],
      bonus: [{ n: 2, stats: [['defPct', 0.6], ['life', 0.5]] }, { n: 3, stats: [['lifePct', 0.5], ['resAll', 0.4]] }, { n: 4, stats: [['block', 0.5]], rules: [{ rule: 'barrier', pct: 20 }] },
              { n: 5, stats: [['thorns', 1], ['dmgPct', 0.5]], effects: [{ on: 'block', do: 'stun', chance: 100, radius: 2.5, dur: 1.5, cd: 2 }, { on: 'lowhp', do: 'heal', power: 40, cd: 20 }, { on: 'struck', do: 'quake', chance: 12, radius: 3, power: 140, cd: 5 }], rules: [{ rule: 'rebirth', pct: 30 }], cond: [{ when: 'crowd', k: 'defPct', v: 1 }] }] },
    netherpriest: { name: '幽冥祭司', min: 10, lore: '祭司的信徒都很聽話，因為他們已經死了。',
      pieces: [
        { slot: 'amulet', name: '幽冥・招魂鈴', stats: [['minionPct', 0.6], ['mana', 0.4]] },
        { slot: 'ring1', name: '幽冥・骨戒', stats: [['minionPct', 0.4], ['manaOnKill', 0.5]] },
        { slot: 'armor', name: '幽冥・屍布袍', stats: [['ene', 0.5], ['resPoison', 0.5]] },
        { slot: 'gloves', name: '幽冥・枯手', stats: [['spellPct', 0.4], ['fcr', 0.4]] }
      ],
      common: ['ene', 0.4],
      bonus: [{ n: 2, stats: [['minionPct', 0.6], ['life', 0.4]] }, { n: 3, stats: [['skillsAll', 0.7], ['mregen', 0.5]], rules: [{ rule: 'thrift', pct: 30 }] },
              { n: 4, stats: [['minionPct', 0.6], ['resAll', 0.5]], effects: [{ on: 'kill', do: 'summon', chance: 30, minion: 'skeleton', count: 2, dur: 20 }, { on: 'kill', do: 'explode', chance: 25, radius: 2.5, power: 120, elem: 'magic' }, { on: 'hit', do: 'charm', chance: 8, dur: 10, cd: 4 }], rules: [{ rule: 'rebirth', pct: 30 }] }] },
    thunderlord: { name: '驚雷', min: 14, lore: '穿著整套的人，下雨天最好不要出門。',
      pieces: [
        { slot: 'weapon', kind: 'spear', name: '驚雷・霹靂槍', stats: [['lightDmg', 0.6], ['ias', 0.3]] },
        { slot: 'gloves', name: '驚雷・電掣手', stats: [['lightPct', 0.5], ['crit', 0.3]] },
        { slot: 'boots', name: '驚雷・奔雷靴', stats: [['frw', 0.6], ['resLight', 0.5]] },
        { slot: 'belt', name: '驚雷・雷紋帶', stats: [['lightDmg', 0.4], ['life', 0.4]] }
      ],
      common: ['ias', 0.3],
      bonus: [{ n: 2, stats: [['frw', 0.4], ['lightDmg', 0.5]] }, { n: 3, stats: [['lightPct', 0.6], ['ias', 0.4]], rules: [{ rule: 'haste', pct: 20 }] },
              { n: 4, stats: [['dmgPct', 0.7], ['crit', 0.5]], effects: [{ on: 'hit', do: 'chain', chance: 25, count: 4, power: 90, elem: 'light' }, { on: 'tick', do: 'storm', cd: 8, dur: 4, power: 70, elem: 'light' }, { on: 'tick', do: 'orbit', cd: 10, count: 4, dur: 6, power: 70, elem: 'light' }], rules: [{ rule: 'convert', elem: 'light', pct: 40 }] }] },
    miasma: { name: '毒沼行者', min: 18, lore: '他在沼澤裡住了二十年，沼澤也住進了他身體裡。',
      pieces: [
        { slot: 'helm', name: '毒沼・蛙皮面', stats: [['resPoison', 0.7], ['poisonPct', 0.3]] },
        { slot: 'gloves', name: '毒沼・蛇牙手', stats: [['poisonDmg', 0.6], ['ias', 0.3]] },
        { slot: 'belt', name: '毒沼・藥囊帶', stats: [['regen', 0.6], ['poisonPct', 0.4]] },
        { slot: 'ring1', name: '毒沼・蛇眼戒', stats: [['poisonDmg', 0.5], ['dodge', 0.3]] }
      ],
      common: ['resPoison', 0.4],
      bonus: [{ n: 2, stats: [['poisonPct', 0.6], ['life', 0.4]] }, { n: 3, stats: [['dodge', 0.5], ['frw', 0.3]], rules: [{ rule: 'trail', elem: 'poison', pct: 80 }] },
              { n: 4, stats: [['poisonDmg', 0.8], ['dmgPct', 0.5]], effects: [{ on: 'struck', do: 'curse', chance: 30, stat: 'slow', val: 40, radius: 3, dur: 4 }, { on: 'kill', do: 'explode', chance: 30, radius: 2.5, power: 130, elem: 'poison' }, { on: 'struck', do: 'fear', chance: 15, radius: 3.5, dur: 3, cd: 6 }] }] },
    wanderer: { name: '遊俠行裝', min: 1, lore: '樸素的行裝，但每一件都走過很遠的路。',
      pieces: [
        { slot: 'boots', name: '遊俠・草鞋', stats: [['frw', 0.5], ['vit', 0.3]] },
        { slot: 'belt', name: '遊俠・布腰帶', stats: [['life', 0.4], ['gf', 0.4]] },
        { slot: 'gloves', name: '遊俠・皮手套', stats: [['ias', 0.3], ['mf', 0.4]] }
      ],
      common: ['life', 0.3],
      bonus: [{ n: 2, stats: [['mf', 0.5], ['xpPct', 0.5]] },
              { n: 3, stats: [['resAll', 0.4], ['lifePct', 0.3]], effects: [{ on: 'kill', do: 'gold', chance: 20 }], rules: [{ rule: 'barrier', pct: 12 }] }] },
    // ---- 高等套裝 ----
    longdan: { name: '龍膽', min: 24, lore: '一身是膽的人，穿什麼都像在衝鋒。',
      pieces: [
        { slot: 'weapon', kind: 'spear', name: '龍膽・亮銀槍', stats: [['wdmgPct', 0.6], ['crit', 0.4]] },
        { slot: 'armor', name: '龍膽・白袍', stats: [['defPct', 0.5], ['lifePct', 0.3]] },
        { slot: 'gloves', name: '龍膽・纏槍手', stats: [['ias', 0.5], ['str', 0.4]] },
        { slot: 'boots', name: '龍膽・照夜靴', stats: [['frw', 0.6], ['dodge', 0.3]] },
        { slot: 'ring1', name: '龍膽・護心環', stats: [['leech', 0.5], ['crit', 0.3]] }
      ], common: ['str', 0.4],
      bonus: [{ n: 2, stats: [['wdmgPct', 0.6], ['life', 0.5]] }, { n: 3, stats: [['crit', 0.6], ['ias', 0.4]], rules: [{ rule: 'cleave', radius: 2, pct: 70 }] },
              { n: 4, stats: [['dmgPct', 0.6]], effects: [{ on: 'attack', do: 'leap', chance: 15, radius: 2.2, power: 150, cd: 3, elem: 'phys' }], rules: [{ rule: 'barrier', pct: 15 }] },
              { n: 5, stats: [['skillsAll', 0.7], ['wdmgPct', 0.8]], effects: [{ on: 'crit', do: 'doom', chance: 40, radius: 2.5, power: 140, cd: 2, elem: 'phys' }], rules: [{ rule: 'execute', pct: 12 }, { rule: 'slayer', pct: 100 }] }] },
    wolong: { name: '臥龍', min: 30, lore: '躺著的時候在想事情，站起來的時候事情就辦完了。',
      pieces: [
        { slot: 'weapon', kind: 'staff', name: '臥龍・羽扇杖', stats: [['spellPct', 0.6], ['fcr', 0.4]] },
        { slot: 'helm', name: '臥龍・綸巾', stats: [['skillsAll', 0.7], ['mana', 0.4]] },
        { slot: 'armor', name: '臥龍・鶴氅', stats: [['resAll', 0.5], ['ene', 0.4]] },
        { slot: 'amulet', name: '臥龍・八卦墜', stats: [['spellPct', 0.5], ['mregen', 0.5]] },
        { slot: 'ring1', name: '臥龍・七星戒', stats: [['fcr', 0.4], ['manaOnKill', 0.5]] }
      ], common: ['life', 0.4],
      bonus: [{ n: 2, stats: [['spellPct', 0.6], ['fcr', 0.3]] }, { n: 3, stats: [['skillsAll', 0.7], ['lifePct', 0.4]], rules: [{ rule: 'thrift', pct: 30 }] },
              { n: 4, stats: [['spellPct', 0.6]], effects: [{ on: 'cast', do: 'meteor', chance: 25, radius: 2.5, power: 160, elem: 'fire' }], rules: [{ rule: 'haste', pct: 20 }] },
              { n: 5, stats: [['skillsAll', 1], ['resAll', 0.6]], effects: [{ on: 'cast', do: 'spiral', chance: 30, count: 3, power: 80, cd: 3, elem: 'magic' }], rules: [{ rule: 'twin', pct: 20 }, { rule: 'rebirth', pct: 40 }], cond: [{ when: 'still', k: 'spellPct', v: 1 }] }] },
    yexing: { name: '夜行', min: 36, lore: '看見他的人都說是一陣風，風不會這樣回頭看你。',
      pieces: [
        { slot: 'weapon', kind: 'claw', name: '夜行・分影爪', stats: [['crit', 0.5], ['ias', 0.4]] },
        { slot: 'helm', name: '夜行・遮面巾', stats: [['dodge', 0.5], ['dex', 0.4]] },
        { slot: 'gloves', name: '夜行・無聲手', stats: [['crit', 0.4], ['wdmgPct', 0.5]] },
        { slot: 'boots', name: '夜行・踏影靴', stats: [['frw', 0.7], ['dodge', 0.3]] },
        { slot: 'belt', name: '夜行・暗器帶', stats: [['pierce', 0.5], ['life', 0.4]] }
      ], common: ['dex', 0.4],
      bonus: [{ n: 2, stats: [['crit', 0.5], ['dodge', 0.3]] }, { n: 3, stats: [['ias', 0.5], ['wdmgPct', 0.6]], rules: [{ rule: 'haste', pct: 25 }] },
              { n: 4, stats: [['dmgPct', 0.6]], effects: [{ on: 'struck', do: 'timestop', chance: 10, dur: 3, cd: 12 }, { on: 'struck', do: 'blink', chance: 15, cd: 4 }] },
              { n: 5, stats: [['crit', 0.8], ['skillsAll', 0.7]], effects: [{ on: 'crit', do: 'spiral', chance: 35, count: 3, power: 80, cd: 3, elem: 'poison' }], rules: [{ rule: 'twin', pct: 20 }], cond: [{ when: 'moving', k: 'dodge', v: 1 }] }] },
    baishou: { name: '百獸', min: 42, lore: '山裡的野獸都認得這身皮毛，也都怕它。',
      pieces: [
        { slot: 'amulet', name: '百獸・獸王牙', stats: [['minionPct', 0.6], ['life', 0.4]] },
        { slot: 'armor', name: '百獸・熊皮甲', stats: [['lifePct', 0.5], ['defPct', 0.4]] },
        { slot: 'gloves', name: '百獸・鷹爪手', stats: [['minionPct', 0.4], ['ias', 0.4]] },
        { slot: 'belt', name: '百獸・虎紋帶', stats: [['vit', 0.5], ['regen', 0.4]] },
        { slot: 'ring1', name: '百獸・狼眼戒', stats: [['minionPct', 0.4], ['lifeOnKill', 0.5]] }
      ], common: ['resAll', 0.3],
      bonus: [{ n: 2, stats: [['minionPct', 0.6], ['life', 0.4]] }, { n: 3, stats: [['skillsAll', 0.7], ['lifePct', 0.4]], rules: [{ rule: 'barrier', pct: 15 }] },
              { n: 4, stats: [['minionPct', 0.7]], effects: [{ on: 'kill', do: 'summon', chance: 25, minion: 'wolf', count: 2, dur: 15 }] },
              { n: 5, stats: [['minionPct', 0.8], ['resAll', 0.6]], effects: [{ on: 'hit', do: 'charm', chance: 8, dur: 10, cd: 4 }, { on: 'struck', do: 'fear', chance: 15, radius: 3.5, dur: 3, cd: 6 }], rules: [{ rule: 'thrift', pct: 25 }, { rule: 'rebirth', pct: 35 }], cond: [{ when: 'crowd', k: 'minionPct', v: 1 }] }] },
    jiaowei: { name: '焦尾', min: 26, lore: '琴尾燒焦了一塊，聲音反而更好聽。',
      pieces: [
        { slot: 'weapon', kind: 'wand', name: '焦尾・桐木琴', stats: [['auraPct', 0.6], ['spellPct', 0.4]] },
        { slot: 'helm', name: '焦尾・素冠', stats: [['skillsAll', 0.7], ['ene', 0.4]] },
        { slot: 'armor', name: '焦尾・青衫', stats: [['resAll', 0.5], ['lifePct', 0.3]] },
        { slot: 'amulet', name: '焦尾・玉軫', stats: [['auraPct', 0.5], ['fcr', 0.4]] }
      ], common: ['mana', 0.4],
      bonus: [{ n: 2, stats: [['auraPct', 0.6], ['life', 0.4]] }, { n: 3, stats: [['skillsAll', 0.7], ['fcr', 0.4]], rules: [{ rule: 'haste', pct: 20 }] },
              { n: 4, stats: [['auraPct', 0.8], ['resAll', 0.5]], effects: [{ on: 'tick', do: 'storm', cd: 8, dur: 4, power: 80, elem: 'magic' }, { on: 'struck', do: 'fear', chance: 15, radius: 3.5, dur: 3, cd: 6 }], rules: [{ rule: 'barrier', pct: 15 }] }] },
    wanjian: { name: '萬劍', min: 34, lore: '一把劍要練十年，一萬把劍只要一念。',
      pieces: [
        { slot: 'weapon', kind: 'sword', name: '萬劍・青冥劍', stats: [['wdmgPct', 0.6], ['crit', 0.4]] },
        { slot: 'gloves', name: '萬劍・御劍訣', stats: [['ias', 0.5], ['pierce', 0.4]] },
        { slot: 'boots', name: '萬劍・凌雲履', stats: [['frw', 0.6], ['dodge', 0.3]] },
        { slot: 'ring1', name: '萬劍・劍心戒', stats: [['crit', 0.4], ['dex', 0.4]] },
        { slot: 'amulet', name: '萬劍・劍匣墜', stats: [['skillsAll', 0.7], ['dmgPct', 0.4]] }
      ], common: ['life', 0.4],
      bonus: [{ n: 2, stats: [['wdmgPct', 0.6], ['pierce', 0.3]] }, { n: 3, stats: [['crit', 0.5], ['ias', 0.4]], rules: [{ rule: 'twin', pct: 15 }] },
              { n: 4, stats: [['dmgPct', 0.6]], effects: [{ on: 'tick', do: 'orbit', cd: 10, count: 5, dur: 6, power: 70, elem: 'phys' }] },
              { n: 5, stats: [['skillsAll', 0.7], ['wdmgPct', 0.8]], effects: [{ on: 'cast', do: 'rain', chance: 30, count: 4, dur: 3, power: 90, cd: 5, elem: 'phys' }], rules: [{ rule: 'haste', pct: 20 }, { rule: 'slayer', pct: 80 }] }] },
    tianji: { name: '天機', min: 50, lore: '天機不可洩漏，所以它全穿在身上了。',
      pieces: [
        { slot: 'helm', name: '天機・觀星冠', stats: [['skillsAll', 0.7], ['resAll', 0.4]] },
        { slot: 'armor', name: '天機・周天甲', stats: [['defPct', 0.6], ['lifePct', 0.4]] },
        { slot: 'gloves', name: '天機・推演手', stats: [['ias', 0.4], ['fcr', 0.4]] },
        { slot: 'boots', name: '天機・步罡靴', stats: [['frw', 0.6], ['resAll', 0.3]] },
        { slot: 'belt', name: '天機・璇璣帶', stats: [['life', 0.6], ['regen', 0.4]] },
        { slot: 'amulet', name: '天機・渾天儀', stats: [['skillsAll', 0.7], ['dmgPct', 0.5]] }
      ], common: ['vit', 0.4],
      bonus: [{ n: 2, stats: [['dmgPct', 0.5], ['life', 0.5]] }, { n: 3, stats: [['resAll', 0.5], ['skillsAll', 0.7]], rules: [{ rule: 'barrier', pct: 15 }] },
              { n: 4, stats: [['lifePct', 0.5], ['crit', 0.4]], rules: [{ rule: 'haste', pct: 20 }, { rule: 'thrift', pct: 25 }] },
              { n: 5, stats: [['dmgPct', 0.8]], effects: [{ on: 'tick', do: 'orbit', cd: 10, count: 4, dur: 6, power: 80, elem: 'magic' }, { on: 'lowhp', do: 'rewind', cd: 30 }] },
              { n: 6, stats: [['skillsAll', 1], ['resAll', 0.6]], effects: [{ on: 'crit', do: 'doom', chance: 40, radius: 2.5, power: 140, cd: 2, elem: 'magic' }], rules: [{ rule: 'twin', pct: 20 }, { rule: 'rebirth', pct: 60 }], cond: [{ when: 'boss', k: 'dmgPct', v: 1 }] }] }
  };
  S.SET_KEYS = Object.keys(S.SETS);
  var SET_MUL = 1.9;                // 套裝加成的屬性：上限 × 比例 × 1.9 × 套裝強度
  S.QUALITY.set = { name: '套裝', color: '#4cb84c' };

  S.makeSetItem = function (ilvl, opts) {
    opts = opts || {};
    var cand = [];
    S.SET_KEYS.forEach(function (id) {
      if (S.SETS[id].min > ilvl || (opts.set && opts.set !== id)) return;
      S.SETS[id].pieces.forEach(function (p, i) { if (!opts.slot || p.slot === opts.slot || (opts.slot === 'ring2' && p.slot === 'ring1')) cand.push([id, i]); });
    });
    if (!cand.length) return null;
    var c = opts.piece != null ? [opts.set, opts.piece] : pick(cand), P = S.SETS[c[0]].pieces[c[1]];
    var it = S.makeItem(ilvl, 'normal', { slot: P.slot, kind: P.kind, plain: 1 });
    it.q = 'set'; it.set = c[0]; it.piece = c[1]; it.sname = P.name;
    it.req = Math.min(S.REQ_MAX, Math.max(1, Math.floor(ilvl * 0.8)));
    if (it.dmg) it.dmg = [Math.round(it.dmg[0] * 1.2), Math.round(it.dmg[1] * 1.2)];
    if (it.def) it.def = Math.round(it.def * 1.2);
    it.aff = statAff(P.stats, ilvl, 'set', 1.6); it.setv = 2;
    if (S.SETS[c[0]].common) S.setPieceExtra(it, S.SETS[c[0]].common, ilvl);
    it.lg = { fx: [], rules: [], cond: [] }; it.gen = 1;      // 套裝也有自己的特殊能力 (Legend.luckify 會加)
    var PW = S.Legend.power(ilvl, opts.area !== undefined ? opts.area : S.dropArea());
    S.Legend.luckify(it, PW, ['set']);
    // 套裝加成強度：每件各自骰 (75%~130%)；穿著的幾件取平均。滅天 150%，極低機率逆天
    var sg = S.godRoll(PW.p / 0.015);
    it.sb = PW.mie ? 1.5 : sg ? Math.round(sg * 0.9 * 100) / 100 : Math.round((0.75 + Math.pow(S.rand(), 1.3) * 0.55) * 100) / 100;
    if (sg) { it.sbGod = 1; it.lk = 1; }
    if (!it.lg.fx.length && !it.lg.rules.length) { delete it.lg; delete it.gen; }
    return it;
  };
  function statAff(stats, ilvl, g, mul) {
    return stats.map(function (s) {
      var v = S.Legend.cap(s[0], ilvl) * s[1] * (s[0] === 'skillsAll' ? 1 : mul || 1);
      v = s[0] === 'skillsAll' ? Math.max(1, Math.round(v)) : Math.abs(v) >= 10 || S.Legend.FLAT[s[0]] ? Math.round(v) : Math.round(v * 10) / 10;
      return { k: s[0], v: v, g: g };
    });
  }

  // 套裝特效補上預設值 (機率、冷卻、半徑…)，瘋狂特效照它自己的上限修正
  function setFx(f, ilvl) {
    if (f.chance == null) f.chance = 100;
    if (f.cd == null) f.cd = f.on === 'tick' ? 4 : f.on === 'lowhp' ? 20 : 0;
    if (f.radius == null) f.radius = 2.5; if (f.count == null) f.count = f.do === 'summon' ? 1 : 3; if (f.dur == null) f.dur = 5;
    var WD = S.Legend.WILD && S.Legend.WILD[f.do]; if (WD && WD.fix) WD.fix(f, {}, ilvl);
    return f;
  }
  // 每件套裝都多一條這個套裝共通的屬性
  S.setPieceExtra = function (it, C, ilvl) { if (it.aff.some(function (a) { return a.k === C[0]; })) return; it.aff.push(statAff([C], ilvl || it.ilvl || 1, 'set', 1.6)[0]); };
  // 身上每個套裝穿了幾件 (同一件不重複算)
  S.setCounts = function (h) {
    var out = {};
    S.SLOT_KEYS.forEach(function (slot) {
      var it = h.equip[slot]; if (!it || it.q !== 'set' || !S.SETS[it.set]) return;
      var o = out[it.set] || (out[it.set] = { pieces: {}, n: 0, ilvl: 999, it: it });
      if (!o.pieces[it.piece]) { o.pieces[it.piece] = 1; o.n++; o.sbs = (o.sbs || 0) + (it.sb || 1); o.sb = Math.round(o.sbs / o.n * 100) / 100; }
      o.ilvl = Math.min(o.ilvl, Math.max(it.ilvl, it.plv || 0));      // 套裝加成跟著威力等級最低的那件
    });
    return out;
  };
  // 啟動中的套裝加成：屬性加到 st，特效交給 Legend.collect
  S.setBonus = function (h, st, add) {
    var C = S.setCounts(h), fx = [], rules = [], cond = [];
    Object.keys(C).forEach(function (id) {
      var c = C[id];
      S.SETS[id].bonus.forEach(function (b, bi) {
        if (c.n < b.n) return;
        statAff(b.stats || [], c.ilvl, 'set', SET_MUL * (c.sb || 1)).forEach(function (a) { var o = {}; o[a.k] = a.v; add(st, o); });
        var raw = toRaw({ name: '', stats: [], effects: b.effects, rules: b.rules, cond: b.cond }, c.ilvl);
        raw.effects.forEach(function (f) { setFx(f, c.ilvl); if (f.power && f.do !== 'heal' && f.do !== 'mana') f.power = Math.round(f.power * (c.sb || 1)); });
        raw.effects.forEach(function (f, i) { fx.push({ fx: f, key: 'set:' + id + ':' + bi + ':' + i, ilvl: c.ilvl, it: c.it }); });
        rules = rules.concat(raw.rules); cond = cond.concat(raw.cond);
      });
    });
    return { fx: fx, rules: rules, cond: cond };
  };

  S.setTooltip = function (it, hero) {
    var D = S.SETS[it.set]; if (!D) return '';
    var C = hero ? S.setCounts(hero)[it.set] : null, have = C ? C.pieces : {}, n = C ? C.n : 0;
    var SB = C ? C.sb || 1 : it.sb || 1;
    var h = '<div class="tt-set">' + D.name + '（' + n + '/' + D.pieces.length + '）</div>';
    if (it.sb) h += '<div' + (it.sbGod ? ' style="color:' + S.GOD_COLOR + ';font-weight:bold"' : ' class="tt-sub"') + '>這件的套裝加成強度 ' + Math.round(it.sb * 100) + '%' + (it.sbGod ? ' ‼逆天' : '') + (C && C.n > 1 ? '（穿著的平均 ' + Math.round(SB * 100) + '%）' : '') + '</div>';
    D.pieces.forEach(function (p, i) { h += '<div class="' + (have[i] ? 'tt-set' : 'tt-sub') + '">　' + p.name + '</div>'; });
    D.bonus.forEach(function (b) {
      var on = n >= b.n, cls = on ? 'tt-set' : 'tt-sub', lines = [];
      statAff(b.stats || [], C ? C.ilvl : Math.max(it.ilvl, it.plv || 0), 'set', SET_MUL * SB).forEach(function (a) { lines.push(S.statLine(a.k, a.v, a)); });
      var raw = toRaw({ name: '', stats: [], effects: b.effects, rules: b.rules, cond: b.cond }, C ? C.ilvl : Math.max(it.ilvl, it.plv || 0));
      raw.effects.forEach(function (f) { setFx(f, C ? C.ilvl : it.ilvl); if (f.power && f.do !== 'heal' && f.do !== 'mana') f.power = Math.round(f.power * SB); lines.push(S.Legend.fxText(f, it)); });
      raw.rules.forEach(function (r) { lines.push(S.Legend.ruleText(r)); });
      raw.cond.forEach(function (c) { lines.push(S.Legend.condText(c)); });
      h += '<div class="' + cls + '">' + (b.n === D.pieces.length ? '整套' : b.n + ' 件') + '：' + lines.join('；') + '</div>';
    });
    h += '<div class="tt-lore">「' + D.lore + '」</div>';
    return h;
  };
})(window.Sango);

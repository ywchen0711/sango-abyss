/*
 * 配裝專家 (問答)：讓 AI 以專家身分回答配裝問題
 *   1. 知識庫 E.kb()：遊戲真正使用的攻擊 / 防禦 / 掉落公式 (跟 game.js、items.js、legend.js 的程式一致)，
 *      加上從資料表自動產生的全部裝備知識：每個屬性、詞綴階級、底材、特殊底材、中綴、傳世名器、套裝、符文之語、菁英詞綴…
 *   2. 檢索 E.retrieve()：依問題挑出最相關的幾段 (小模型的上下文有限，不能整本塞進去)
 *   3. 角色資料 E.facts()：用遊戲公式實際算出目前的能力、減傷、輸出；問題提到的裝備 / 部位，程式先算好「換上去會怎樣」
 *   4. E.ask()：交給 WebLLM；沒開 AI 時改由程式直接回答 (相關公式 + 計算結果)
 */
(function (S) {
  'use strict';
  var G = S.G;
  var E = S.Expert = { chat: [], busy: false, draft: '' };

  function n1(v) { return Math.round(v * 10) / 10; }
  function pc(v) { return (v >= 0 ? '+' : '') + Math.round(v * 1000) / 10 + '%'; }
  function stat(k) { return (S.STAT_NAMES[k] || k).replace(' %', '%'); }

  // ======================= 公式 (手寫，跟程式碼一一對應) =======================
  var CORE = [
    ['角色能力公式', '生命 血量 法力 魔力 攻速 施法 防禦 抗性 上限 移動速度',
     '生命上限＝(90＋體力×3＋角色等級×4＋裝備生命)×(1＋生命%÷100)×職業天性倍率。' +
     '法力上限＝(20＋精力×2＋等級×1.5＋裝備法力)×(1＋法力%÷100)。' +
     '武器傷害＝(底材傷害＋最小/最大傷害)×(1＋(主屬性＋武器傷害%＋傷害%)÷100)，主屬性是力量或敏捷 (看職業)，每 1 點主屬性＝+1% 武器傷害。' +
     '每秒攻擊次數＝1.5×武器攻速×(1＋攻擊速度%÷100)。施法時間＝0.55÷(1＋施法速度%÷100) 秒。' +
     '防禦＝(所有裝備防禦＋敏捷÷4＋防禦)×(1＋防禦%÷100)×職業天性倍率 (鐵衛×2.5、機關師×1.4、狂戰士×0.9)。' +
     '抗性＝裝備抗性＋難度懲罰 (普通 0、艱難 −40、煉獄 −80)，上限 75%。格擋上限 60% (鐵衛 75%)、閃避上限 40% (刺客 55%)、致命一擊上限 75%。' +
     '移動速度＝4.5×(1＋移速%÷(100＋移速%×0.5))×職業天性倍率，越堆越不划算。'],
    ['受到傷害的結算', '減傷 減免 物理 元素 抗性 閃避 格擋 致命 爆擊 防禦 護盾 吸血 反傷 毒 冰 緩速',
     '順序：①近戰/遠程攻擊先判閃避，再判格擋 (法術、元素爆炸不能閃避格擋)。②致命一擊傷害×2。' +
     '③物理減免＝防禦÷(防禦＋40＋攻擊者等級×12)，最多 75%：同樣的防禦，對越高等的怪越沒用。' +
     '④元素傷害×(1－抗性÷100)；英雄抗性最高 75%，怪物最高 95%。⑤冰冷命中會緩速 (打英雄 30%、打怪 40%，2 秒)。' +
     '⑥毒素扣抗後分 3 秒造成，不會疊加，只保留最強的一個。⑦法力護盾：受到傷害的 X% 改扣法力。' +
     '⑧生命吸取：武器攻擊造成傷害×吸取%。⑨反傷：被近戰打到時回敬 反傷值×(1＋角色等級×0.1) 物理傷害。'],
    ['輸出傷害公式', '技能 傷害 法術 武器技能 連動 技能等級 元素 光環 召喚 附加 轉換 dps 輸出',
     '武器技能物理＝武器傷害骰×(1＋(技能%＋(技能等級−1)×12)÷100)×連動加成 (技能% 是負的時每級只 +8)。' +
     '武器技能附帶元素＝元素基礎×(1＋0.15×角色等級)×(1＋0.12×(技能等級−1))×元素加成×連動。' +
     '法術＝基礎×法術強度×(1＋0.14×(技能等級−1))×連動×元素加成×(0.85～1.15)，法術強度＝(1＋0.3×角色等級)×1.025^角色等級。' +
     '元素加成＝1＋(傷害%＋法術傷害%＋該元素傷害%)÷100。技能等級＝投入點數＋所有技能＋職業技能。連動加成＝1＋Σ(連動技能點數×每點%)。' +
     '附加火/冰/毒傷害每次武器攻擊都加上去，附加閃電是 0～2 倍隨機。元素轉換：武器物理的一部分變成元素 (改吃抗性，不吃防禦)。' +
     '召喚物傷害＝(3＋1.3×角色等級)×1.025^等級×召喚物倍率×(1＋0.12×(技能等級−1))×(1＋召喚物強度%÷100)×連動。'],
    ['怪物數值', '怪物 怪 生命 血量 傷害 防禦 抗性 難度 菁英 首領 勇猛 經驗 煉獄 艱難',
     '怪物生命＝11×(1＋0.32×等級)×1.03^等級×種類倍率×難度倍率；傷害＝(1.6＋等級)×1.022^等級×種類倍率×難度倍率；防禦＝5＋4×等級。' +
     '元素抗性：每種隨機 0～19＋15×難度，本身屬性 50，菁英強化的屬性 75。' +
     '難度：普通 (生命×1、傷害×1)、艱難 (怪＋30 級，生命×2.6、傷害×2、你的抗性−40)、煉獄 (怪＋60 級，生命×5.5、傷害×3.6、抗性−80)。' +
     '勇猛 (藍名)：生命×3、傷害×1.5；首領 (金名)：生命×4、傷害×1.7，帶 2＋難度 個菁英詞綴；地城魔王防禦×1.5。比你低 5 級以上的怪，每低 1 級經驗 −15%。'],
    ['掉落與品質', '掉落 掉寶 MF 尋寶 品質 傳奇 套裝 稀有 魔法 機率 物品等級 需求',
     '每次掉落：傳奇 0.24%、套裝 0.15%、稀有 7%、魔法 36%。MF 的效果會遞減：傳奇/套裝×(1＋MF×2.5÷(MF＋250))，所以 MF 250 才 ×2.25、最多接近 ×3.5；魔法×(1＋MF÷100)。' +
     '物品等級＝掉落區域的怪物等級；需求等級＝物品等級×0.9 (傳奇×0.85、套裝×0.8)。同一區域掉的底材 (短劍、長劍…) 一樣強，差別只在隨機數值。'],
    ['數值隨機與品相', '品相 精品 極品 神品 逆天 越級 隨機 爆 運氣 數值 範圍 區域',
     '每個數值 (底材傷害/防禦、每一條詞綴) 各自骰「有效等級」：大多是物品等級×0.7～1.3，另有約 1.5% 機率往上爆，最多爆到終關 (物品等級 100) 的水準，所以同一把武器可以天差地別。' +
     '爆率看掉落區域：艱難×1.6、煉獄×2.4、世界奇景區域再×1.3、特殊底材×3。爆出來的程度叫品相：精品、極品、神品、逆天 (名字前面會顯示)。' +
     '詞綴有階級 (★ 是整張表最高階)；運氣好會骰到物品等級還不該出現的高階 (⇡越級)。'],
    ['傳奇、套裝、符文之語、滅天', '傳奇 暗金 套裝 符文之語 滅天 畢業 特效 威力 特殊能力',
     '傳奇、套裝、符文之語每件先骰「威力等級」(約物品等級×0.7～1.3，偶爾往上爆)，每一條屬性再各自乘 0.55～1.45 的隨機倍率，整體再×1.2。' +
     '觸發特效的傷害＝(6＋2.4×威力等級)×1.03^威力等級×威力%×(1＋(傷害%＋該元素%)÷100)，所以威力等級高的特效特別痛；特效的威力、機率也各自隨機。' +
     '額外特殊能力：傳奇 35%、套裝單件 50%、符文之語 45% 會多一個特效或規則。' +
     '滅天：每件約 0.3% (難度、奇景區域會提高)，任何地圖都可能掉，整件屬性與底材都是終關頂級、特效威力 1.6～1.9 倍，必定多一個特效和一個規則；需求等級仍看掉落區域。' +
     '套裝加成跟著身上那套「威力等級最低的一件」走，整套加成×1.25。符文之語的威力在鑲完最後一顆符石的那一刻決定。'],
    ['配裝顧問的評分', '評分 分數 等效生命 ehp 輸出 生存 平衡 怎麼比 比較',
     '等效生命＝生命上限×法力護盾係數÷(受到傷害比例×未閃避比例)×續航係數。受到傷害比例＝0.6×(1－物理減免)＋0.4×(1－平均抗性)；' +
     '未閃避比例＝1－0.6×(1－(1－閃避)×(1－格擋))；續航看吸血、回血、殺敵回血。' +
     '分數＝輸出^a×等效生命^b：平衡 a 0.55 b 0.45、輸出優先 0.75/0.25、生存優先 0.35/0.65、尋寶再乘 (1＋MF÷200)。有負抗性每一種再×0.97。']
  ];

  // 每個能力：作用 + 別名 (讓問題比較容易找到)
  var STAT_INFO = {
    str: ['力量', '主屬性是力量的職業每點＋1% 武器傷害'], dex: ['敏捷 敏', '主屬性是敏捷的職業每點＋1% 武器傷害；每 4 點＋1 防禦'],
    vit: ['體力 體', '每點＋3 生命上限'], ene: ['精力 精', '每點＋2 法力上限'],
    life: ['生命 血量 hp', '直接加到生命上限 (在生命% 之前)'], lifePct: ['生命% 血量%', '生命上限×(1＋X%)'],
    mana: ['法力 魔力', '加法力上限'], manaPct: ['法力%', '法力上限×(1＋X%)'],
    dmgPct: ['傷害% 增傷', '同時加武器傷害和所有元素/法術傷害'], wdmgPct: ['武器傷害% 武傷', '只加武器傷害 (跟主屬性同一層相加)'],
    spellPct: ['法術傷害% 法傷', '加所有元素傷害 (含武器技能附帶的元素)'],
    firePct: ['火焰傷害% 火傷', '只加火焰'], coldPct: ['冰冷傷害% 冰傷', '只加冰冷'], lightPct: ['閃電傷害% 電傷', '只加閃電'], poisonPct: ['毒素傷害% 毒傷', '只加毒素'],
    def: ['防禦 護甲', '加到防禦 (在防禦% 之前)'], defPct: ['防禦% 護甲%', '整體防禦×(1＋X%)'],
    ias: ['攻擊速度 攻速 ias', '攻擊次數×(1＋X%)'], fcr: ['施法速度 施速 fcr', '施法時間÷(1＋X%)'], frw: ['移動速度 跑速 移速 frw', '遞減'],
    crit: ['致命一擊 暴擊 爆擊 會心 crit', '機率造成 2 倍傷害，上限 75%'],
    leech: ['生命吸取 吸血 偷血', '武器攻擊傷害的 X% 回血'], mleech: ['法力吸取 吸魔 偷魔', '武器攻擊傷害的 X% 回法力'],
    regen: ['每秒回復生命 回血', '每秒回復'], mregen: ['法力回復 回魔', '法力自然回復加快'],
    resAll: ['所有抗性 全抗', '四種抗性都加'], resFire: ['火焰抗性 火抗', '上限 75'], resCold: ['冰冷抗性 冰抗', '上限 75'], resLight: ['閃電抗性 電抗 雷抗', '上限 75'], resPoison: ['毒素抗性 毒抗', '上限 75'],
    block: ['格擋 擋', '有機率完全擋掉一次近戰/遠程攻擊，上限 60'], thorns: ['反傷 荊棘', '被近戰打到時回敬物理傷害×(1＋等級×0.1)'],
    dodge: ['閃避 躲避 迴避', '有機率完全躲掉一次近戰/遠程攻擊，上限 40'], minionPct: ['召喚物強度 召喚', '召喚物傷害×(1＋X%)'],
    mf: ['找到魔法物品 MF 尋寶 掉寶', '遞減，見掉落公式'], gf: ['金幣掉落 GF 金錢', '金幣變多'],
    skillsAll: ['所有技能 全技能 +技能', '每個學過的技能等級＋X (沒學過的不會變成 1)'], skillsClass: ['職業技能', '只加指定職業'],
    lifeOnKill: ['殺敵回復生命', '每殺一隻回血'], manaOnKill: ['殺敵回復法力', '每殺一隻回法力'], xpPct: ['經驗', '經驗×(1＋X%)'],
    minDmg: ['最小傷害', '加在武器底材最小傷害，再吃主屬性和武器傷害%'], maxDmg: ['最大傷害', '加在武器底材最大傷害'],
    fireDmg: ['附加火焰傷害', '每次武器攻擊多一段火焰傷害'], coldDmg: ['附加冰冷傷害', '每次武器攻擊多一段冰冷傷害，會緩速'],
    lightDmg: ['附加閃電傷害', '每次武器攻擊多 0～2 倍的閃電傷害'], poisonDmg: ['附加毒素傷害', '3 秒內造成，不疊加'],
    auraPct: ['光環效果', '光環的數值和傷害×(1＋X%)'], pierce: ['穿透', '箭矢、飛彈穿透的機率'], manaShield: ['法力護盾 能量護盾', '受到傷害的 X% 改扣法力']
  };
  var SLOT_WORDS = { weapon: '武器 劍 刀 斧 槍 弓 弩 杖 爪', offhand: '副手 盾', helm: '頭盔 頭 帽', armor: '鎧甲 盔甲 衣服 身體 甲', gloves: '手套', boots: '鞋 靴', belt: '腰帶 帶', amulet: '項鍊 護身符', ring1: '戒指 戒' };

  // ======================= 知識庫 (第一次用到才建，資料表都載入了) =======================
  E.kb = function () {
    if (E._kb) return E._kb;
    var K = [];
    function add(t, tags, text, w) { K.push({ t: t, tags: tags || '', text: text, w: w || 1 }); }
    CORE.forEach(function (c) { add(c[0], c[1], c[2], 1.3); });
    var Lg = S.Legend;
    Object.keys(STAT_INFO).forEach(function (k) {
      var I = STAT_INFO[k], capTxt = Lg && Lg.CAP[k] ? '傳奇上限約 ' + Lg.cap(k, 30) + '(物品等級 30)／' + Lg.cap(k, 60) + '(60)／' + Lg.cap(k, 100) + '(100)。' : '';
      add('能力：' + stat(k), I[0] + ' ' + k, stat(k) + '：' + I[1] + '。' + capTxt);
    });
    var SL = S.SLOTS || {};
    function affTable(T, kind) {
      Object.keys(T).forEach(function (k) {
        var D = T[k], key = D.k || k;
        var on = D.on.split(/\s+/).map(function (p) { return p === 'w' ? '武器' : p === 'a' ? '防具' : p === 'j' ? '首飾' : p === 'aj' ? '防具、首飾' : p === 'wj' ? '武器、首飾' : SL[p] || p; }).join('、');
        add(kind + '：' + stat(key), (STAT_INFO[key] || [''])[0] + ' 詞綴 ' + D.tiers.map(function (t) { return t[0]; }).join(' '),
          kind + '「' + stat(key) + '」出現在 ' + on + '。階級 (名稱/最低物品等級/數值)：' + D.tiers.map(function (t) { return t[0] + ' ' + t[1] + ' 級 ' + t[2] + '～' + t[3]; }).join('；') + '。');
      });
    }
    affTable(S.PREFIXES, '前綴'); affTable(S.SUFFIXES, '後綴'); if (S.INFIXES) affTable(S.INFIXES, '中綴');
    add('武器底材', '武器 底材 劍 斧 槍 弓 弩 杖 爪 錘 攻速',
      Object.keys(S.WEAPONS).map(function (k) { var W = S.WEAPONS[k]; return W.names.slice(0, 3).join('/') + ' 傷害×' + W.dmg + ' 攻速×' + W.spd + (W.ranged ? ' 遠程' : '') + (W.caster ? ' 法系' : ''); }).join('；') + '。同類的三個名字一樣強；第四個名字是特殊底材。');
    add('防具底材', '防具 底材 盾 頭盔 鎧甲 手套 靴 腰帶 防禦 格擋',
      Object.keys(S.ARMORS).map(function (k) { var A = S.ARMORS[k]; return (SL[k] || k) + ' 防禦×' + A.def + (A.block ? ' 格擋 ' + A.block + '%' : ''); }).join('；') + '。');
    var AN = function (key) { return key[0] === 'w' ? (S.Relief ? S.Relief.WORLD[+key.slice(1)].name : key) : S.THEMES[+key.slice(1)].name; };
    if (S.SPECIAL_BASES) S.SPECIAL_BASES.forEach(function (b) {
      var nm = b.kind ? S.WEAPONS[b.kind].names[3] : S.ARMORS[b.slot].names[3], at = b.at.map(AN).join('、');
      add('特殊底材：' + nm, '特殊底材 ' + nm + ' ' + at, nm + '：只在「' + at + '」掉落，自帶「' + stat(b.imp[0]) + ' ' + b.imp[1] + '～' + b.imp[2] + '」(隨物品等級放大)，所有數值的爆率×3。');
    });
    if (S.FIXED_UNIQUES) S.FIXED_UNIQUES.forEach(function (U) {
      var txt = U.name + '（傳世名器・' + (SL[U.slot] || U.slot) + '，物品等級 ' + U.min + ' 以上掉落）：' + U.stats.map(function (s) { return stat(s[0]) + (s[1] < 0 ? ' 負' : '') + ' 約上限的 ' + Math.round(Math.abs(s[1]) * 100) + '%'; }).join('、');
      (U.effects || []).forEach(function (f) { txt += '；' + Lg.fxText(Object.assign({ elem: U.elem || 'phys', chance: 100, cd: 1, power: 100, radius: 2.5, count: 3, dur: 5 }, f), null); });
      (U.rules || []).forEach(function (r) { txt += '；' + Lg.ruleText(r); });
      add('傳世名器：' + U.name, '傳奇 傳世 名器 ' + U.name, txt + '。「' + U.lore + '」');
    });
    if (S.SETS) S.SET_KEYS.forEach(function (id) {
      var D = S.SETS[id], txt = '套裝「' + D.name + '」(' + D.pieces.length + ' 件，物品等級 ' + D.min + ' 以上)：' + D.pieces.map(function (p) { return p.name + '(' + p.stats.map(function (s) { return stat(s[0]); }).join('、') + ')'; }).join('、') + '。加成：';
      txt += D.bonus.map(function (b) {
        var l = (b.stats || []).map(function (s) { return stat(s[0]); });
        (b.effects || []).forEach(function (f) { l.push(Lg.fxText(Object.assign({ elem: 'phys', chance: 100, cd: 1, power: 100, radius: 2.5, count: 3, dur: 5 }, f), null)); });
        (b.rules || []).forEach(function (r) { l.push(Lg.ruleText(r)); });
        return b.n + ' 件：' + l.join('、');
      }).join('；');
      add('套裝：' + D.name, '套裝 ' + D.name + ' ' + D.pieces.map(function (p) { return p.name; }).join(' '), txt);
    });
    if (S.RUNEWORDS) S.RUNEWORDS.forEach(function (W) {
      var raw = Lg.sanitize({ name: W.name, stats: [], effects: W.fx.map(function (f) { var o = JSON.parse(JSON.stringify(f)); if (o.val === 999) o.val = Lg.cap(o.stat, W.lvl) * 0.7; return o; }), rules: W.rules }, { ilvl: W.lvl, slot: 'weapon', base: '', ctx: {} });
      var l = W.stats.map(function (s) { return stat(s[0]); });
      raw.fx.forEach(function (f) { l.push(Lg.fxText(f, {})); }); raw.rules.forEach(function (r) { l.push(Lg.ruleText(r)); });
      add('符文之語：' + W.name, '符文之語 符文 符石 ' + W.name + ' ' + S.RW_TYPES[W.type],
        '符文之語「' + W.name + '」：' + S.RW_TYPES[W.type] + '、' + W.n + ' 孔，符石順序 ' + W.runes.map(function (r) { return S.RUNES[r].name; }).join('・') + '，需求等級 ' + W.lvl + '。效果：' + l.join('；') + '。', 0.8);
    });
    if (S.RUNES) add('符石', '符石 符文 鑲嵌 鑲孔 孔',
      '符石共 ' + S.RUNES.length + ' 級。鑲在有孔的白色裝備上；鑲滿、順序對、底材類型對就變成符文之語。拆掉符石會碎掉，裝備變回白裝。各符石單獨效果：' +
      S.RUNES.slice(0, 30).map(function (R0) { return R0.name + '(武器 ' + stat(R0.w.k) + ' ' + R0.w.v + '／防具 ' + stat(R0.a.k) + ' ' + R0.a.v + ')'; }).join('、') + '。', 0.9);
    add('菁英怪物詞綴', '菁英 詞綴 首領 狂暴 迅捷 石膚 強化 吸魔 多重 傳送 吸血',
      Object.keys(S.ELITE_AFFIXES).map(function (k) { var A = S.ELITE_AFFIXES[k]; return A.name + (A.dmg ? ' 傷害×' + A.dmg : '') + (A.speed ? ' 速度×' + A.speed : '') + (A.def ? ' 防禦×' + A.def : '') + (A.hp ? ' 生命×' + A.hp : '') + (A.elem ? ' 攻擊變' + S.ELEMS[A.elem] + '、該抗性 75' : '') + (A.mburn ? ' 打你會燒法力' : '') + (A.leech ? ' 打你會吸血' : ''); }).join('；') + '。火焰強化的怪死亡時會爆炸。');
    add('職業主屬性', '職業 主屬性 力量 敏捷 ' + Object.keys(S.CLASSES).map(function (k) { return S.CLASSES[k].name; }).join(' '),
      Object.keys(S.CLASSES).map(function (k) { var C = S.CLASSES[k]; return C.name + '：主屬性' + (C.main === 'dex' ? '敏捷' : '力量') + '，起始武器' + S.WEAPONS[C.weapon].names[0] + '，起始 ' + C.attr.join('/'); }).join('；') + '。');
    if (S.CLASS_TRAITS) Object.keys(S.CLASS_TRAITS).forEach(function (k) {
      var T = S.CLASS_TRAITS[k], C = S.CLASSES[k];
      add('職業天性：' + C.name, '職業 天性 ' + C.name + ' ' + T.name + ' 移動 閃現 瞬移 普攻',
        C.name + '的天性「' + T.name + '」：' + T.desc + '。（已經算進角色能力：生命×' + (T.life || 1) + '、防禦×' + (T.def || 1) + '、移動×' + (T.speed || 1) + '）');
    });
    if (S.Titan) add('超巨型巨獸', '巨獸 巨型 三頭龍 三首龍 巨龜 巨蠕 巨蛸 萬骨 titan 首領 部位',
      '第 2~6 章野外第 3 區各有一個「巨獸」洞口 (支線)：' + S.Titan.ORDER.map(function (k) { var D = S.Titan.DEFS[k]; return D.name + '（' + S.AREAS[120 + D.act].name + '，部位：' + D.parts.map(function (P) { return P.name; }).filter(function (n, i, a) { return a.indexOf(n) === i; }).join('、') + '）'; }).join('；') +
      '。身體是地形打不到，要打伸出來的部位；每倒一個部位，剩下的攻擊更快更痛 (每倒一個 +25%)。所有大招先在地上畫虛線圈，0.6~1.2 秒後才落下，看到就走出去。部位不會被暈眩、擊退、處決、拉走。討伐成功必掉 2 件傳奇/套裝以上 + 5 件高品質 + 3 顆符石 + 稀有藥水。');
    if (S.CLASS_SIG) Object.keys(S.CLASS_SIG).forEach(function (k) {
      var C = S.CLASSES[k], g = S.CLASS_SIG[k];
      if (C) add(C.name + '的絕學', C.name + ' 絕學 ' + g.name + ' 量表 資源 爆發', C.name + '的職業絕學「' + g.name + '」(畫面下方的量表)：' + g.desc + ' 全部自動觸發，自動練功也會用到。');
    });
    if (S.REVIVE_SKILLS) add('復活', '復活 涅槃 死亡 倒下 重生 不死 復活技能',
      '倒下時可以原地復活 (涅槃重生)：回復一定比例的生命，周圍的敵人被震開暈 1 秒，2.5 秒無敵。來源有三種：' +
      '一、裝備上的「涅槃」能力 (傳奇、符文之語的生命主題、隨機特殊能力)，每件 20~60%；' +
      '二、套裝：鐵壁營 5 件、幽冥祭司 4 件、臥龍 5 件、百獸 5 件、天機 6 件；' +
      '三、職業技能 (學會就有效，每級 +2% 生命、冷卻 -1%)：' + Object.keys(S.REVIVE_SKILLS).map(function (k) { return S.CLASSES[k].name + '「' + S.SKILLS[S.REVIVE_SKILLS[k]].name + '」'; }).join('、') + '。' +
      '回復量全部相加 (最多 100%)；基本冷卻 120 秒，每多一個來源 -15 秒，最短 40 秒。角色面板看得到復活的狀態與剩餘冷卻。');
    if (S.Maze) add('死亡迷宮', '死亡迷宮 迷宮 亡靈 不死 冥門 100 層 冥咒 冥王 檢查點',
      '營地西邊的「冥門」(傳送點面板也能開) 進入死亡迷宮，共 100 層，全部都是亡靈 (' + S.Maze.pool(100).map(function (k) { return S.MONSTERS[k].name; }).join('、') + ')。' +
      '每層是一座迷宮，找到往下的階梯；每 10 層是首領層：' + S.Maze.BOSSES.map(function (B, i) { return (i + 1) * 10 + ' 層 ' + B.name; }).join('、') + '。' +
      '難度：用煉獄難度的倍率，怪物等級 60 起 (最高 99)，第 n 層血量再 ×1.5×(1+0.05n)、傷害 ×(1+0.012n)，你的抗性 -80% 起，每 10 層再 -4%。' +
      '每層 1~5 個冥咒 (每 25 層多一個)：' + Object.keys(S.Maze.CURSES).map(function (k) { var C = S.Maze.CURSES[k]; return C.name + '＝' + C.desc; }).join('；') + '。' +
      '打倒第 10、20…層首領後，下次可從第 11、21…層開始；首領必掉傳奇/套裝 (每 30 層多一件)、2 顆符石、大寶箱。越深的層，極品與滅天的機率越高 (第 n 層 ×(1+n/40))。');
    if (S.Para) add('巔峰等級', '巔峰 巔峰點 99 級 paragon 滿級 升級',
      '99 級之後經驗繼續累積成巔峰等級，每級需要 ' + S.Para.need().toLocaleString() + ' 經驗 (固定)，等級沒有上限，每個角色各自計算。每級 1 點，每項最多 ' + S.Para.CAP + ' 點：' +
      S.Para.TABS.map(function (t) { return t.name + '（' + t.items.map(function (it) { var I = S.Para.ITEMS[it[0]]; return (I.name || '天性強化') + (I.per ? ' ' + Object.keys(I.per).map(function (k) { return stat(k) + '+' + I.per[k]; }).join('/') + '/點' : ''); }).join('、') + '）'; }).join('；') +
      '。天性強化各職業不同：' + Object.keys(S.Para.CLASS).map(function (k) { return S.CLASSES[k].name + ' 50 點時 ' + S.Para.CLASS[k].text(50); }).join('；') + '。');
    K.forEach(function (c) { c.grams = grams(c.t + ' ' + c.tags + ' ' + c.t); c.tgrams = grams(c.text); });
    return (E._kb = K);
  };

  // ======================= 檢索：中文用 1～2 字的片段比對 =======================
  var STOP = '的了是嗎嗎呢吧我你他要會在有和跟與及或怎麼什麼為何如何哪個這那一個比較還是應該可以可不可以什麼樣現在';
  function grams(s) {
    s = String(s).toLowerCase(); var g = {}, i;
    var parts = s.split(/[\s，。、；：:（）()「」『』／\/,.!?！？\-]+/);
    parts.forEach(function (p) {
      if (/^[a-z0-9]+$/.test(p)) { if (p.length > 1) g[p] = 1; return; }
      for (i = 0; i < p.length; i++) {
        var c = p[i]; if (STOP.indexOf(c) < 0 && /[一-鿿]/.test(c)) g[c] = (g[c] || 0) + 0.25;
        if (i + 1 < p.length) { var b = p.substr(i, 2); if (/^[一-鿿]{2}$/.test(b)) g[b] = (g[b] || 0) + 1; }
      }
      var m = p.match(/[a-z]{2,}/g); if (m) m.forEach(function (w) { g[w] = 1; });
    });
    return g;
  }
  E.retrieve = function (q, budget) {
    var K = E.kb(), qg = grams(q), out = [], used = 0;
    var scored = K.map(function (c) {
      var s = 0;
      for (var k in qg) { if (c.grams[k]) s += qg[k] * 3; if (c.tgrams[k]) s += qg[k] * Math.min(2, c.tgrams[k]) * 0.6; }
      return { c: c, s: s * c.w / Math.pow(c.text.length / 200 + 1, 0.3) };
    }).filter(function (x) { return x.s > 0.8; }).sort(function (a, b) { return b.s - a.s; });
    for (var i = 0; i < scored.length && out.length < 8; i++) {
      var c = scored[i].c; if (used + c.text.length > budget) continue;
      out.push(c); used += c.text.length;
    }
    return out;
  };

  // ======================= 角色資料 (程式實際計算) =======================
  function affShort(it) {
    var a = it.aff.filter(function (x) { return x.g !== 'rune'; }).slice(0, 6).map(function (x) { return S.statLine(x.k, x.v, x).replace(/ /g, ''); });
    var b = [];
    if (it.dmg) b.push('傷害' + it.dmg[0] + '-' + it.dmg[1]);
    if (it.def) b.push('防禦' + it.def);
    if (it.lg) it.lg.fx.concat(it.lg.rules).slice(0, 2).forEach(function (f) { b.push(f.do ? (S.Legend.ACTIONS[f.do] || f.do) + '特效' : S.Legend.ruleText(f)); });
    return b.concat(a).join('、');
  }
  function summary(R) {
    var st = R.st, d = R.def, o = R.off;
    return '生命 ' + st.lifeMax + '、法力 ' + st.manaMax + '、防禦 ' + st.def + '（對同級怪物理減免 ' + Math.round(d.red * 100) + '%）、抗性 火' + st.resFire + '/冰' + st.resCold + '/電' + st.resLight + '/毒' + st.resPoison +
      '、格擋 ' + Math.round(st.block) + '%、閃避 ' + Math.round(st.dodge) + '%、致命一擊 ' + Math.round(st.crit) + '%、武器傷害 ' + st.wmin + '-' + st.wmax + '、每秒攻擊 ' + n1(st.aps) + ' 次、施法 ' + n1(st.castTime) + ' 秒' +
      '、主力 ' + (o.main.id ? S.SKILLS[o.main.id].name + ' Lv' + o.main.lv : '普通攻擊') + ' 單體每秒約 ' + Math.round(o.single) + '、等效生命 ' + Math.round(d.ehp);
  }
  function tryItem(h, base, it, mode) {
    var A = S.Advisor, best = null;
    (it.slot === 'ring1' || it.slot === 'ring2' ? ['ring1', 'ring2'] : [it.slot]).forEach(function (s) {
      var c = A.clone(h); c.equip[s] = it;
      var R = A.evaluate(c, mode);
      if (!best || R.score > best.R.score) best = { s: s, R: R };
    });
    var R = best.R;
    return { it: it, slot: best.s, dmg: R.dmg / base.dmg - 1, ehp: R.def.ehp / base.def.ehp - 1, score: R.score / base.score - 1, low: (it.req || 1) > h.lvl };
  }
  function nameOf(it) { return S.itemName(it); }
  E.facts = function (h, q) {
    var A = S.Advisor, mode = A.mode || 'bal', C = S.CLASSES[h.cls];
    var base = A.evaluate(A.clone(h), mode), L = [];
    L.push('職業 ' + C.name + '（主屬性' + (C.main === 'dex' ? '敏捷' : '力量') + '）、' + h.lvl + ' 級、難度 ' + S.DIFFS[h.diff || 0].name + '、評分模式 ' + A.MODES[mode].name + '。');
    L.push('能力（遊戲公式實算）：' + summary(base) + '。');
    L.push('力量/敏捷/體力/精力 ' + base.st.str + '/' + base.st.dex + '/' + base.st.vit + '/' + base.st.ene + '，所有技能 +' + (base.st.skillsAll || 0) + '，未分配能力點 ' + (h.statPts || 0) + '、技能點 ' + (h.skillPts || 0) + '。');
    if (S.Para && h.para && (h.para.lvl || S.Para.spent(h))) L.push('巔峰 ' + h.para.lvl + ' 級，剩 ' + h.para.pts + ' 點，已分配：' + Object.keys(h.para.alloc).filter(function (k) { return h.para.alloc[k]; }).map(function (k) { return S.Para.itemName(h, k) + ' ' + h.para.alloc[k]; }).join('、') + '。');
    var eq = S.SLOT_KEYS.filter(function (s) { return h.equip[s]; }).map(function (s) { var it = h.equip[s]; return (S.SLOTS[s] || s) + '「' + nameOf(it) + '」' + affShort(it); });
    L.push('身上裝備：' + (eq.join('；') || '無') + '。');
    var sk = Object.keys(h.skills).filter(function (id) { return h.skills[id]; }).sort(function (a, b) { return h.skills[b] - h.skills[a]; }).slice(0, 8);
    if (sk.length) L.push('學過的技能：' + sk.map(function (id) { return S.SKILLS[id].name + ' ' + h.skills[id] + ' 點'; }).join('、') + '。');
    // 問題提到的裝備、部位：先替玩家算好
    var pool = h.inv.concat(h.stash || []).filter(function (it) { return it && it.slot && !it.pending && !it.potion && !it.elixir && it.rune == null; });
    var qs = String(q || ''), hits = [];
    pool.forEach(function (it) { var nm = nameOf(it).replace(/^[^・]+・/, ''); if (nm.length >= 2 && qs.indexOf(nm) >= 0) hits.push(it); });
    var slots = Object.keys(SLOT_WORDS).filter(function (s) { return SLOT_WORDS[s].split(' ').some(function (w) { return qs.indexOf(w) >= 0; }); });
    if (!hits.length && slots.length) {
      slots.forEach(function (s) { hits = hits.concat(pool.filter(function (it) { return it.slot === s || (s === 'ring1' && it.slot === 'ring2'); })); });
    }
    if (!hits.length && /背包|倉庫|換|裝備|配裝|哪件|哪把|升級/.test(qs)) hits = pool.slice();
    if (hits.length) {
      var tr = hits.slice(0, 60).map(function (it) { return tryItem(h, base, it, mode); }).sort(function (a, b) { return b.score - a.score; }).slice(0, 5);
      L.push('程式試穿（換掉同部位，' + A.MODES[mode].name + '評分）：' + tr.map(function (r) {
        return '「' + nameOf(r.it) + '」(' + (S.SLOTS[r.slot] || r.slot) + '，' + affShort(r.it) + ') 輸出 ' + pc(r.dmg) + '、等效生命 ' + pc(r.ehp) + '、總分 ' + pc(r.score) + (r.low ? '（需求等級 ' + r.it.req + '，現在還不能穿）' : '');
      }).join('；') + '。');
    }
    if (/最好|最佳|整套|配裝|全身|怎麼配/.test(qs)) {
      var bg = A.bestGear(h, mode);
      L.push('程式算出的最佳整套：' + (bg.changes.length ? bg.changes.map(function (c) { return (S.SLOTS[c.slot] || c.slot) + (c.to ? '換成「' + nameOf(c.to) + '」' : '卸下'); }).join('、') + '，總分 ' + pc(bg.gain || 0) : '目前身上已經是背包＋倉庫裡最好的組合') + '。');
    }
    // 下一點能力點加在哪裡最划算
    if (/能力點|屬性點|力量|敏捷|體力|精力|點數|加點/.test(qs)) {
      var names = ['力量', '敏捷', '體力', '精力'];
      L.push('每多 10 點的效果：' + names.map(function (nm, i) { var c = A.clone(h); c.attr[i] += 10; var R = A.evaluate(c, mode); return nm + ' 輸出 ' + pc(R.dmg / base.dmg - 1) + '/等效生命 ' + pc(R.def.ehp / base.def.ehp - 1); }).join('；') + '。');
    }
    return L.join('\n');
  };

  // ======================= 問 =======================
  var SYS = '你是 ARPG《霸王之路・魔域》的頂尖配裝專家，熟悉遊戲裡每一條攻擊、防禦、掉落公式和每一件裝備。' +
    '回答規則：①只根據下面【遊戲知識】和【角色資料】，數字照抄，不要編造不存在的裝備、技能或數字；資料裡沒有就說「資料裡沒有」。' +
    '②需要計算時，寫出用到的公式和代入的數字再給結論。③【角色資料】裡「程式試穿」「最佳整套」「每多 10 點」是遊戲用真實公式算好的，比較裝備時以它為準。' +
    '④用繁體中文，先一句話給結論，再條列理由，最後給下一步建議；300 字以內，口氣像熟練的老玩家。';
  E.build = function (h, q) {
    var kb = E.retrieve(q, 2600), facts = E.facts(h, q);
    var know = kb.map(function (c) { return '・' + c.t + '：' + c.text; }).join('\n');
    var user = '【遊戲知識】\n' + know + '\n\n【角色資料】\n' + facts + '\n\n【玩家的問題】\n' + q;
    return { system: SYS, user: user, kb: kb, facts: facts };
  };
  // 沒有 AI 時：程式直接回答
  E.offline = function (P) {
    var t = ['（AI 沒有開啟，以下是程式依你的問題找到的資料和實際計算；到「AI 暗金」開啟 WebLLM 後，會由 AI 專家整理成建議）', '', '■ 你的角色（程式實算）'];
    t = t.concat(P.facts.split('\n'));
    if (P.kb.length) { t.push('', '■ 相關公式與裝備知識'); P.kb.slice(0, 5).forEach(function (c) { t.push('【' + c.t + '】' + c.text); }); }
    return t.join('\n');
  };
  E.ask = function (h, q) {
    q = String(q || '').trim().slice(0, 300);
    if (!q) return Promise.reject(new Error('請先輸入問題'));
    var P = E.build(h, q), LLM = S.LLM;
    if (!LLM || !LLM.engine || LLM.state !== 'ready') return Promise.resolve({ q: q, a: E.offline(P), by: 'proc' });
    if (LLM.busy) return Promise.reject(new Error('AI 正在設計暗金裝備，等一下再問'));
    LLM.busy = true;
    var msgs = [{ role: 'system', content: P.system }];
    var last = E.chat[E.chat.length - 1];
    if (last && last.by === 'ai') { msgs.push({ role: 'user', content: last.q }); msgs.push({ role: 'assistant', content: last.a.slice(0, 500) }); }
    msgs.push({ role: 'user', content: P.user });
    return LLM.engine.chat.completions.create({ messages: msgs, temperature: 0.3, max_tokens: 900 })
      .then(function (r) { LLM.busy = false; return { q: q, a: (r.choices[0].message.content || '').trim(), by: 'ai' }; },
            function (e) { LLM.busy = false; throw e; });
  };

  // ======================= 畫面 (嵌在配裝顧問裡) =======================
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  E.EXAMPLES = ['我的物理減免怎麼算？要堆多少防禦？', '背包裡哪把武器最適合我？', '能力點該加力量還是體力？', '致命一擊和攻擊速度哪個划算？', '滅天裝備怎麼來的？', '煉獄的抗性要怎麼補？'];
  E.panel = function () {
    var on = S.LLM && S.LLM.state === 'ready';
    var html = '<div class="adv-chat"><h3>問配裝專家 <small>' + (on ? 'AI 已就緒・知道全部攻防公式和裝備資料' : 'AI 未開啟：先由程式回答 (可到「AI 暗金」開啟)') + '</small></h3>';
    E.chat.slice(-4).forEach(function (m, i, arr) {
      html += '<div class="chat-q">問：' + esc(m.q) + '</div><div class="chat-a' + (m.by === 'ai' ? ' ai' : '') + '">' + esc(m.a).replace(/\n/g, '<br>') +
        (i === arr.length - 1 ? '<div><button class="small" data-adv="asksave">存到筆記本</button></div>' : '') + '</div>';
    });
    if (E.err) html += '<p class="tt-bad">' + esc(E.err) + '</p>';
    html += '<div class="chat-in"><textarea id="adv-q" rows="2" maxlength="300" placeholder="例如：我該換背包裡的哪件頭盔？冰抗要堆到多少？（Enter 送出）">' + esc(E.draft) + '</textarea>' +
            '<button data-adv="ask"' + (E.busy ? ' disabled' : '') + '>' + (E.busy ? (on ? 'AI 思考中…' : '計算中…') : '發問') + '</button></div><div class="chat-ex">';
    E.EXAMPLES.forEach(function (x) { html += '<button class="small" data-adv="askex" data-q="' + esc(x) + '">' + esc(x) + '</button>'; });
    return html + '</div></div>';
  };
  E.send = function (h, q, refresh) {
    if (E.busy) return;
    E.busy = true; E.err = ''; refresh();
    setTimeout(function () {
      var p; try { p = E.ask(h, q); } catch (e) { p = Promise.reject(e); }
      p.then(function (m) { E.chat.push(m); if (E.chat.length > 10) E.chat.shift(); E.draft = ''; E.busy = false; refresh(); },
             function (e) { E.err = String(e && e.message || e); E.busy = false; refresh(); });
    }, 20);
  };
})(window.Sango);

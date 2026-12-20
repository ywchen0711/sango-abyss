/*
 * WebLLM：在瀏覽器裡跑一個小型語言模型，替掉落的暗金裝備做「設計」
 *   - 需要 WebGPU (Chrome / Edge)；第一次要下載模型，之後瀏覽器會快取
 *   - 玩家自己打開 (設定存在 localStorage)；沒開、不支援或出錯時，改用 legend.js 的程式隨機器
 *   - 模型只負責出點子 (JSON)，數值一律由 S.Legend.sanitize 檢查、夾住
 */
(function (S) {
  'use strict';
  var G = S.G;
  var KEY = 'abyss-llm', MKEY = 'abyss-llm-model';
  var LLM = S.LLM = { state: 'off', text: '', pct: 0, queue: [], busy: false, engine: null, made: 0, fails: 0 };
  LLM.MODELS = [
    { id: 'Qwen2.5-0.5B-Instruct', name: '小（約 0.5 GB，最快、比較隨便）' },
    { id: 'Qwen2.5-1.5B-Instruct', name: '中（約 1.2 GB，建議）' },
    { id: 'Qwen2.5-3B-Instruct', name: '大（約 2.3 GB，最有創意，需要好一點的顯卡）' },
    { id: 'Qwen2.5-7B-Instruct', name: '專家（約 5 GB，配裝問答最準，需要 8 GB 以上顯示記憶體）' }
  ];
  function store(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* 無痕模式 */ } }
  function load(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }

  LLM.wanted = function () { return load(KEY) === '1'; };
  LLM.model = function () { return load(MKEY) || LLM.MODELS[1].id; };
  LLM.hasGPU = function () { return typeof navigator !== 'undefined' && !!navigator.gpu; };
  LLM.usable = function () { return LLM.hasGPU() && LLM.state !== 'error'; };
  function notify() { if (G.onLLM) G.onLLM(); }

  LLM.enable = function (on, model) {
    store(KEY, on ? '1' : null);
    if (model) store(MKEY, model);
    if (on) LLM.start(); else { LLM.flush(); notify(); }
  };
  // 沒辦法用 AI 時：排隊中的裝備改用程式產生
  LLM.flush = function () {
    var q = LLM.queue; LLM.queue = [];
    q.forEach(function (it) { if (it.pending) S.Legend.apply(it, S.Legend.roll(it), 'proc'); });
    if (q.length && G.refreshUI) G.refreshUI();
  };

  LLM.start = function () {
    if (!LLM.wanted()) return;
    if (!LLM.hasGPU()) { LLM.state = 'error'; LLM.text = '這個瀏覽器不支援 WebGPU（請用新版 Chrome 或 Edge）'; LLM.flush(); notify(); return; }
    if (LLM.state === 'loading' || (LLM.state === 'ready' && LLM.loaded === LLM.model())) return;
    LLM.state = 'loading'; LLM.text = '載入 WebLLM…'; LLM.pct = 0; notify();
    var want = LLM.model();
    var old = LLM.engine; LLM.engine = null;
    (old && old.unload ? old.unload() : Promise.resolve()).catch(function () {}).then(function () {
      return import('https://esm.run/@mlc-ai/web-llm');
    }).then(function (webllm) {
      var list = webllm.prebuiltAppConfig.model_list.map(function (m) { return m.model_id; });
      var id = list.filter(function (x) { return x.indexOf(want) === 0 && /q4f16_1/.test(x); })[0] || list.filter(function (x) { return x.indexOf(want) === 0; })[0];
      if (!id) throw new Error('找不到模型 ' + want);
      return webllm.CreateMLCEngine(id, {
        initProgressCallback: function (r) { LLM.pct = r.progress || 0; LLM.text = '下載 / 載入模型 ' + Math.round(LLM.pct * 100) + '%'; notify(); }
      }, { context_window_size: 8192 });                     // 配裝專家要放進公式、裝備資料和角色資料
    }).then(function (engine) {
      LLM.engine = engine; LLM.state = 'ready'; LLM.loaded = want; LLM.text = '模型就緒'; LLM.fails = 0; notify();
      pump();
    }).catch(function (e) {
      LLM.state = 'error'; LLM.text = '載入失敗：' + String(e && e.message || e).slice(0, 120); notify();
      LLM.flush();
    });
  };

  LLM.enqueue = function (it) {
    it.pending = 1;
    if (LLM.queue.indexOf(it) < 0) LLM.queue.push(it);
    if (LLM.state === 'off') LLM.start();
    pump();
  };

  function pump() {
    if (LLM.busy || LLM.state !== 'ready' || !LLM.queue.length) return;
    var it = LLM.queue.shift();
    if (!it.pending) { pump(); return; }
    LLM.busy = true; LLM.text = '設計暗金裝備中…（還有 ' + LLM.queue.length + ' 件排隊）'; notify();
    var done = false, timer = setTimeout(function () { finish(null, 'timeout'); }, 120000);
    function finish(raw, err) {
      if (done) return; done = true; clearTimeout(timer);
      if (raw) { S.Legend.apply(it, raw, 'ai'); LLM.made++; LLM.fails = 0; }
      else {
        LLM.fails++;
        S.Legend.apply(it, S.Legend.roll(it), 'proc');
        if (LLM.fails >= 3) { LLM.state = 'error'; LLM.text = 'AI 連續失敗，先改用程式產生（' + (err || '') + '）'; LLM.flush(); }
      }
      LLM.busy = false;
      if (LLM.state === 'ready') LLM.text = '模型就緒（已設計 ' + LLM.made + ' 件）';
      if (G.msg) G.msg('鑑定完成：' + it.uname, S.QUALITY.unique.color);
      if (G.refreshUI) G.refreshUI();
      notify();
      pump();
    }
    generate(it).then(function (raw) { finish(raw); }, function (e) { finish(null, String(e && e.message || e).slice(0, 60)); });
  }

  // ======================= 提示詞 =======================
  function schema() {
    var E = ['phys', 'fire', 'cold', 'light', 'poison', 'magic'];
    var K = S.Legend.STAT_KEYS;
    return {
      type: 'object',
      properties: {
        name: { type: 'string' }, lore: { type: 'string' },
        look: { type: 'object', properties: { metal: { type: 'string' }, wood: { type: 'string' }, gem: { type: 'string' } }, required: ['metal', 'wood', 'gem'] },
        stats: { type: 'array', items: { type: 'object', properties: { k: { type: 'string', enum: K }, v: { type: 'number' } }, required: ['k', 'v'] } },
        effects: { type: 'array', items: { type: 'object', properties: {
          on: { type: 'string', enum: Object.keys(S.Legend.TRIGGERS) }, do: { type: 'string', enum: Object.keys(S.Legend.ACTIONS) },
          elem: { type: 'string', enum: E }, chance: { type: 'number' }, cd: { type: 'number' }, power: { type: 'number' },
          radius: { type: 'number' }, count: { type: 'number' }, dur: { type: 'number' }, stat: { type: 'string' }, val: { type: 'number' }, minion: { type: 'string' }
        }, required: ['on', 'do', 'elem', 'chance', 'power'] } },
        rules: { type: 'array', items: { type: 'object', properties: {
          rule: { type: 'string', enum: Object.keys(S.Legend.RULES) }, elem: { type: 'string', enum: E }, pct: { type: 'number' }, count: { type: 'number' }, radius: { type: 'number' }, scale: { type: 'number' }
        }, required: ['rule'] } },
        cond: { type: 'array', items: { type: 'object', properties: { when: { type: 'string', enum: Object.keys(S.Legend.CONDS) }, k: { type: 'string', enum: K }, v: { type: 'number' } }, required: ['when', 'k', 'v'] } }
      },
      required: ['name', 'lore', 'look', 'stats', 'effects', 'rules', 'cond']
    };
  }

  function system(ilvl) {
    var Lg = S.Legend;
    var stats = Lg.STAT_KEYS.map(function (k) { return k + '=' + (S.STAT_NAMES[k] || k).replace(' %', '%') + '(上限' + Lg.cap(k, ilvl) + ')'; }).join('、');
    return [
      '你是三國魔幻暗黑風 ARPG《霸王之路・魔域》的暗金（傳奇）裝備設計師。',
      '玩家剛殺死一隻怪物，掉出一件暗金裝備。請依照「這隻怪物」的種類、元素、詞綴、出沒地區，設計一件瘋狂、有創意、充滿這隻怪物特色的裝備。',
      '【命名】name 是這件裝備獨一無二的名字，請發揮創意，2～12 個中文字，要讓人一看就想到這隻怪物或牠的故事。',
      '命名風格可以自由選：詩意的意象（「月落無聲」）、典故或傳說（「刑天之怒」）、怪物遺物（「冰熊王的最後一口氣」）、',
      '前任主人的稱號（「斷腸客的破履」）、反差或幽默（「溫柔的屠夫」）、擬聲或氣味（「咯吱作響的骨冠」）、「稱號」加名字（「霜嚎」狼皮靴）。',
      '不要照抄範例的名字，不要只用「XX之YY」或「XX王的YY」這種套路，不要用裝備種類的通名當名字。',
      'lore 是一句 15～40 字的傳說，要跟名字呼應。名字和傳說只用繁體中文，不要夾英文。只輸出 JSON。',
      '',
      'stats：3～7 條屬性 {k, v}。可用的 k：' + stats + '。',
      '可以給負值當作代價（例如 lifePct 給 -20），代價越大，其他屬性可以越誇張。',
      '',
      'effects：1～3 個觸發特效 {on, do, elem, chance, cd, power, radius, count, dur, stat, val, minion}。',
      'on（觸發時機）：hit 擊中、crit 致命一擊、kill 殺敵、struck 被打、attack 普攻、cast 施法、tick 每隔 cd 秒、lowhp 低血、block 格擋、dodge 閃避。',
      'do（效果）：nova 新星（radius）、bolt 飛彈（count）、chain 連鎖閃電（count）、meteor 隕石（radius）、storm 風暴（dur）、',
      'summon 召喚（minion, count, dur；minion 用 victim 代表召喚剛被殺的那種怪物當隊友，或用怪物代碼）、heal 回血（power=回復%）、mana 回魔、',
      'buff 增益（stat=屬性代碼, val, dur）、curse 詛咒（stat=def/res/slow/leech, val, radius, dur）、stun 暈眩、explode 屍爆（只能配 kill）、',
      'blink 瞬移、gold 撒金幣、pull 把敵人吸過來、echo 追加打擊（count）。',
      '瘋狂效果（很推薦，越意外越好）：polymorph 把敵人變小豬（radius, dur）、timestop 時間停止（dur）、blackhole 黑洞吸怪（radius, dur）、',
      'orbit 刀刃繞身旋轉（count, dur）、rain 天降劍雨（count, dur）、spiral 螺旋彈幕（count）、quake 地震暈眩（radius）、swap 跟最遠的敵人換位、',
      'midas 把敵人變成金幣、giant 自己變巨人（dur）、charm 魅惑敵人替你打（dur）、fear 讓敵人逃跑（radius, dur）、shrink 把敵人縮小（radius, dur）、',
      'leap 跳到敵人身上砸地（radius）、doom 末日印記 3 秒後爆炸（radius）、rewind 時光倒流回到 3 秒前、chaos 每次隨機一種瘋狂效果。',
      'elem：phys 物理、fire 火、cold 冰、light 雷、poison 毒、magic 魔法。chance 是機率 1～100，cd 冷卻秒數，power 威力百分比 10～300。',
      '',
      'rules：0～2 個特殊規則 {rule, ...}：convert 物理轉元素（elem, pct）、multishot 多射（count，弓弩用）、cleave 揮砍波及（radius, pct）、',
      'execute 處決殘血敵人（pct）、berserk 越殘血越痛（pct）、size 角色體型（scale 0.6～1.6）、pierce 箭矢穿透、',
      'glass 玻璃大砲（pct，傷害大增但生命減半）、gamble 賭徒之手（每次傷害隨機 ×0～×6）、slayer 屠魔（pct，打菁英首領更痛）、trail 足跡（elem, pct，走過的地方會傷人）、bounce 彈射（count）。',
      'cond：0～2 個條件屬性 {when, k, v}；when：lowhp、fullhp、moving、still、crowd、alone、boss。',
      'look：裝備顏色 {metal, wood, gem}，用 #rrggbb，要配合怪物與元素，不要用白色。',
      '',
      '風格：要讓玩家嚇一跳、笑出來或大喊「這也太扯」。不用管平衡，破壞平衡也沒關係。效果要跟這隻怪物有點關聯，但可以用聯想、反差或幽默',
      '（例如野豬→把敵人變小豬；冰熊→時間停止，因為冬眠；蝙蝠→換位；守財的頭目→點石成金；毒蛇→縮小術；煉獄魔物→黑洞或混沌）。',
      '',
      '重要：不要用 summon 召喚，除非這隻怪物真的就是召喚系（例如死靈法師）。一件裝備最多一個 summon。至少要有一個上面的「瘋狂效果」或特殊規則。',
      '',
      '兩個範例（只示範格式，名字、效果都不要照抄）：',
      '殺死「火焰強化 野狼」掉的靴子：',
      '{"name":"焚嚎狼蹤","lore":"落日荒原的狼群追著火光奔跑，直到燒成灰燼。","look":{"metal":"#a04020","wood":"#5a2a14","gem":"#d06020"},' +
      '"stats":[{"k":"frw","v":30},{"k":"fireDmg","v":12},{"k":"resCold","v":-20},{"k":"ias","v":15}],' +
      '"effects":[{"on":"kill","do":"nova","elem":"fire","chance":25,"cd":1,"power":130,"radius":3},{"on":"crit","do":"leap","elem":"fire","chance":30,"cd":3,"power":140,"radius":2}],' +
      '"rules":[{"rule":"trail","elem":"fire","pct":60}],"cond":[{"when":"moving","k":"dodge","v":10}]}',
      '殺死「冰熊」掉的鎧甲：',
      '{"name":"冬眠未醒","lore":"穿上它的人會覺得很睏，但沒有人推得動他。","look":{"metal":"#7a90a8","wood":"#3a4050","gem":"#5a8ad8"},' +
      '"stats":[{"k":"defPct","v":150},{"k":"vit","v":20},{"k":"frw","v":-25},{"k":"resCold","v":40}],' +
      '"effects":[{"on":"struck","do":"stun","elem":"cold","chance":15,"cd":3,"power":100,"radius":2.5,"dur":2},' +
      '{"on":"lowhp","do":"timestop","elem":"cold","chance":100,"cd":30,"power":100,"dur":3}],' +
      '"rules":[{"rule":"size","scale":1.35}],"cond":[{"when":"still","k":"thorns","v":40}]}'
    ].join('\n');
  }
  function user(it) {
    var c = it.ctx || {}, C = c.cls && S.CLASSES[c.cls];
    var lines = [];
    lines.push('怪物：' + (c.mon || '（寶箱，沒有怪物）') + (c.boss ? '（首領）' : c.elite === 'inferno' ? '（煉獄魔物，從煉獄裂隙爬出、全身燃燒）' : c.elite === 'unique' ? '（頭目）' : c.elite === 'champion' ? '（勇猛怪）' : ''));
    if (c.type) lines.push('怪物代碼：' + c.type + '　行為：' + ({ melee: '近戰', charger: '衝撞', ranged: '遠程', caster: '法術' }[c.ai] || c.ai));
    if (c.elem) lines.push('怪物元素：' + (S.ELEMS[c.elem] || c.elem));
    if (c.poison) lines.push('怪物有毒');
    if (c.affixes && c.affixes.length) lines.push('怪物詞綴：' + c.affixes.join('、'));
    lines.push('地區：' + (c.area || '魔域') + '（' + (c.theme || '') + '）' + (c.diff ? '　難度：' + S.DIFFS[c.diff].name : ''));
    lines.push('裝備部位：' + S.SLOTS[it.slot] + '（' + it.base + (it.kind ? '，' + it.kind : '') + '）　物品等級 ' + it.ilvl);
    if (C) lines.push('撿到的人：' + C.name);
    lines.push('請設計這件暗金裝備。');
    return lines.join('\n');
  }
  function generate(it) {
    return LLM.engine.chat.completions.create({
      messages: [{ role: 'system', content: system(it.ilvl) }, { role: 'user', content: user(it) }],
      temperature: 1.05, top_p: 0.95, max_tokens: 900,
      response_format: { type: 'json_object', schema: JSON.stringify(schema()) }
    }).then(function (r) {
      var s = r.choices[0].message.content || '';
      var a = s.indexOf('{'), b = s.lastIndexOf('}');
      return JSON.parse(s.slice(a, b + 1));
    });
  }
  LLM._prompt = { system: system, user: user, schema: schema };   // 測試用
})(window.Sango);

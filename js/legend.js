/*
 * 暗金 (傳奇) 裝備引擎：讓一件裝備可以有「任何」屬性組合、觸發特效、特殊規則、條件屬性
 *
 *   it.aff  : [{ k, v, g:'leg' }]  任何能力代碼，可以是負值 (代價)
 *   it.lg   : { fx:[特效], rules:[規則], cond:[條件屬性], lore, look:{metal,wood,gem}, from, by:'ai'|'proc' }
 *
 * 產生方式：WebLLM (js/llm.js) 或本檔的程式隨機器 roll()；兩者都只產出「原始 JSON」，
 * 一律經過 sanitize() 檢查：不認得的丟掉、數值夾在範圍內、用點數預算防止強到破壞遊戲。
 */
(function (S) {
  'use strict';
  var G = S.G || (S.G = {});
  var Lg = S.Legend = { cd: {}, busy: 0 };
  var ELEMS = ['phys', 'fire', 'cold', 'light', 'poison', 'magic'];

  // 每個能力在物品等級 60 時的上限 (大約是普通詞綴最高值的 2 倍，夠瘋狂)
  var CAP = {
    str: 40, dex: 40, vit: 40, ene: 40, life: 140, mana: 110, lifePct: 45, manaPct: 60,
    dmgPct: 120, wdmgPct: 260, spellPct: 90, firePct: 110, coldPct: 110, lightPct: 110, poisonPct: 110,
    def: 150, defPct: 220, ias: 60, fcr: 60, frw: 60, crit: 30, leech: 15, mleech: 12, regen: 20, mregen: 160,
    resAll: 40, resFire: 60, resCold: 60, resLight: 60, resPoison: 60, block: 30, thorns: 70, dodge: 25,
    minionPct: 110, mf: 160, gf: 260, skillsAll: 3, lifeOnKill: 30, manaOnKill: 20, xpPct: 15,
    minDmg: 25, maxDmg: 55, fireDmg: 65, coldDmg: 65, lightDmg: 85, poisonDmg: 110, auraPct: 60, pierce: 50, manaShield: 40
  };
  var FLAT = { str: 1, dex: 1, vit: 1, ene: 1, life: 1, mana: 1, def: 1, regen: 1, thorns: 1, lifeOnKill: 1, manaOnKill: 1,
               minDmg: 1, maxDmg: 1, fireDmg: 1, coldDmg: 1, lightDmg: 1, poisonDmg: 1 };
  Lg.CAP = CAP; Lg.FLAT = FLAT;
  Lg.STAT_KEYS = Object.keys(CAP);
  Lg.TRIGGERS = { hit: '擊中敵人時', crit: '致命一擊時', kill: '殺死敵人時', struck: '被擊中時', attack: '普通攻擊時', cast: '施放技能時',
                  tick: '每隔一段時間', lowhp: '生命低於 35% 時', block: '格擋時', dodge: '閃避時' };
  Lg.ACTIONS = { nova: '新星', bolt: '飛彈', chain: '連鎖', meteor: '隕石', storm: '風暴', summon: '召喚', heal: '回復生命', mana: '回復法力',
                 buff: '增益', curse: '詛咒', stun: '暈眩', explode: '屍爆', blink: '瞬移', gold: '撒金幣', pull: '吸引', echo: '追加打擊' };
  Lg.RULES = { convert: '元素轉換', multishot: '多重射擊', cleave: '揮砍波及', execute: '處決', berserk: '越殘血越痛', size: '體型', pierce: '箭矢穿透' };
  Lg.CONDS = { lowhp: '生命低於 35% 時', fullhp: '生命全滿時', moving: '移動時', still: '站著不動時', crowd: '被 4 個以上敵人包圍時',
               alone: '附近沒有敵人時', boss: '首領在附近時' };
  Lg.CURSES = { def: '防禦降低', res: '抗性降低', slow: '緩速', leech: '攻擊它的人吸血' };

  // 物品等級 60 以後還會繼續長，到 100 (終關) 是 1.5 倍
  Lg.cap = function (k, ilvl) {
    if (k === 'skillsAll') return ilvl < 20 ? 1 : ilvl < 40 ? 2 : ilvl < 80 ? 3 : 4;
    var t = Math.min(1, ilvl / 60), f = FLAT[k] ? 0.25 + 0.75 * t : 0.5 + 0.5 * t;
    if (ilvl > 60) f += 0.5 * Math.min(1, (ilvl - 60) / 40);
    return Math.max(1, Math.round(CAP[k] * f));
  };
  // 觸發特效的基礎傷害 (威力 100% 時)
  Lg.base = function (ilvl) { return (6 + ilvl * 2.4) * Math.pow(1.03, ilvl); };

  // ======================= 檢查 =======================
  function num(v, a, b, d) { v = +v; if (!isFinite(v)) v = d; return Math.max(a, Math.min(b, v)); }
  function txt(s, n, d) { s = String(s == null ? '' : s).replace(/[<>&"'`\\\n\r\t]/g, '').trim(); return s ? s.slice(0, n) : d; }
  function oneOf(v, obj, d) { return Object.prototype.hasOwnProperty.call(obj, v) ? v : d; }
  function elemOf(v, d) { return ELEMS.indexOf(v) >= 0 ? v : d; }
  // 顏色：不要太亮 (不要白色、發光的感覺)
  function color(c, d) {
    if (!/^#[0-9a-fA-F]{6}$/.test(c || '')) return d;
    var n = parseInt(c.slice(1), 16), r = n >> 16 & 255, g = n >> 8 & 255, b = n & 255, m = Math.max(r, g, b);
    if (m > 210) { var k = 210 / m; r = Math.round(r * k); g = Math.round(g * k); b = Math.round(b * k); }
    return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
  }
  function list(x) { return Array.isArray(x) ? x : x && typeof x === 'object' ? Object.keys(x).map(function (k) { return { k: k, v: x[k] }; }) : []; }

  Lg.sanitize = function (raw, it) {
    raw = raw && typeof raw === 'object' ? raw : {};
    var ilvl = it.ilvl || 1, ctx = it.ctx || {}, defElem = ctx.elem && ELEMS.indexOf(ctx.elem) >= 0 ? ctx.elem : 'fire';
    var nm = String(raw.name == null ? '' : raw.name).trim().replace(/^["']+|["']+$/g, '').replace(/^「([^「」]*)」$/, '$1').replace(/^『([^『』]*)』$/, '$1');
    if (/^(name|名字|暗金|傳奇|未鑑定)/i.test(nm) || nm.replace(/[\s・「」『』]/g, '') === it.base) nm = '';
    nm = txt(nm, 14, '');
    if (nm.replace(/[「」『』・\s]/g, '').length < 2 || /[A-Za-z]/.test(nm)) nm = '';   // 夾英文的名字不要
    // 傳說：拿掉英文字、太長就在句號切
    var lore = txt(String(raw.lore == null ? '' : raw.lore).replace(/[A-Za-z][A-Za-z\s'-]*/g, '').replace(/\s+/g, ''), 200, '');
    if (lore.length > 48) { var cut = Math.max(lore.lastIndexOf('。', 48), lore.lastIndexOf('！', 48), lore.lastIndexOf('，', 48)); lore = lore.slice(0, cut > 12 ? cut : 48).replace(/[，,]$/, '') + '。'; }
    var out = { name: nm || Lg.roll(it).name, lore: lore, aff: [], fx: [], rules: [], cond: [] };
    var lk = raw.look || {};
    out.look = { metal: color(lk.metal, null), wood: color(lk.wood, null), gem: color(lk.gem, null) };
    // ---- 屬性 ----
    var sum = {};
    list(raw.stats).forEach(function (s) {
      var k = s && (s.k || s.key || s.stat);
      if (!CAP[k]) return;
      var v = +s.v || +s.value || 0;
      if (v) sum[k] = (sum[k] || 0) + v;
    });
    var keys = Object.keys(sum).slice(0, 8), pos = 0, neg = 0;
    keys.forEach(function (k) {
      var c = Lg.cap(k, ilvl), v = num(sum[k], -c, c, 0);
      if (k === 'skillsAll') v = Math.max(0, Math.round(v));
      sum[k] = v;
      if (v > 0) pos += v / c; else neg -= v / c;
    });
    var B = 3.5 + Math.min(3, ilvl / 20) + neg * 1.2, scale = pos > B ? B / pos : 1;
    // 太弱 (AI 只給一兩條小屬性)：放大到預算的一半左右，暗金不能比稀有還差
    var fxN = Array.isArray(raw.effects) ? Math.min(3, raw.effects.length) : 0, floor = Math.max(0.8, B * (0.5 - fxN * 0.06));
    if (pos > 0 && pos < floor) scale = floor / pos;
    keys.forEach(function (k) {
      var v = sum[k];
      if (v > 0 && scale !== 1) v *= scale;
      if (v > 0) v = Math.min(v, Lg.cap(k, ilvl));
      v = Math.abs(v) >= 10 || FLAT[k] || k === 'skillsAll' ? Math.round(v) : Math.round(v * 10) / 10;
      if (k === 'skillsAll' && v < 1) return;
      if (v) out.aff.push({ k: k, v: v, g: 'leg' });
    });
    // ---- 觸發特效 ----
    (Array.isArray(raw.effects) ? raw.effects : []).slice(0, 3).forEach(function (e) {
      if (!e || typeof e !== 'object') return;
      var f = { on: oneOf(e.on, Lg.TRIGGERS, 'hit'), do: oneOf(e.do || e.action, Lg.ACTIONS, 'nova') };
      if (f.do === 'explode' && f.on !== 'kill') f.on = 'kill';
      var auto = f.on === 'tick' || f.on === 'lowhp';
      f.chance = Math.round(num(e.chance, 1, 100, auto ? 100 : 15));
      f.cd = Math.round(num(e.cd, f.on === 'tick' ? 1 : f.on === 'lowhp' ? 8 : 0.25, 60, f.on === 'tick' ? 4 : f.on === 'lowhp' ? 20 : 1) * 10) / 10;
      f.elem = elemOf(e.elem, defElem);
      var heal = f.do === 'heal' || f.do === 'mana';
      f.power = Math.round(num(e.power, heal ? 1 : 10, heal ? 40 : 300, heal ? 15 : 100));
      f.radius = Math.round(num(e.radius, 1, 6, 2.5) * 10) / 10;
      f.count = Math.round(num(e.count, 1, f.do === 'summon' ? 4 : 8, f.do === 'summon' ? 2 : 3));
      f.dur = Math.round(num(e.dur, 1, 20, 5));
      if (f.do === 'buff') { f.stat = CAP[e.stat] && e.stat !== 'skillsAll' ? e.stat : 'dmgPct'; var c2 = Lg.cap(f.stat, ilvl); f.val = Math.round(num(e.val, -c2, c2, c2 / 2)); if (!f.val) f.val = Math.round(c2 / 2); }
      if (f.do === 'curse') { f.stat = oneOf(e.stat, Lg.CURSES, 'def'); f.val = Math.round(num(e.val, 5, 60, 25)); }
      if (f.do === 'summon') {
        var m = e.minion;
        var own = ctx.type && S.MONSTERS[ctx.type] ? ctx.type : 'skeleton';
        f.minion = m === 'victim' || S.MINIONS[m] || S.MONSTERS[m] ? m : f.on === 'kill' ? 'victim' : own;
        if (f.minion === 'victim' && f.on !== 'kill') f.minion = own;
      }
      // 強度限制：威力 × 機率 ÷ 冷卻 不能太高
      var WD = Lg.WILD && Lg.WILD[f.do];
      if (!heal && !(WD && WD.nodmg) && ['buff', 'curse', 'stun', 'blink', 'gold', 'pull'].indexOf(f.do) < 0) {
        var mult = WD && WD.mult ? WD.mult(f) : f.do === 'bolt' || f.do === 'chain' || f.do === 'echo' ? f.count : f.do === 'storm' ? f.dur * 2 : f.do === 'summon' ? f.count * 2 : 1;
        var eff = f.power * mult * f.chance / 100 / Math.max(f.cd, 0.5);
        if (eff > 260) f.power = Math.max(10, Math.round(f.power * 260 / eff));
      }
      if (Lg.WILD && Lg.WILD[f.do] && Lg.WILD[f.do].fix) Lg.WILD[f.do].fix(f, e, ilvl);
      f.text = txt(e.text, 30, '');
      out.fx.push(f);
    });
    // 召喚最多一個，而且常常換成別的瘋狂效果 (不要每件都在召喚)
    var nSum = 0, WK = Lg.WILD ? Object.keys(Lg.WILD) : [];
    out.fx.forEach(function (f) {
      if (f.do !== 'summon' || !WK.length) return;
      if (nSum++ === 0 && Math.random() < 0.4) return;
      f.do = WK[Math.floor(Math.random() * WK.length)]; f.power = Math.min(f.power, 150);
      if (Lg.WILD[f.do].fix) Lg.WILD[f.do].fix(f, {}, ilvl);
    });
    // ---- 特殊規則 ----
    var seen = {};
    (Array.isArray(raw.rules) ? raw.rules : []).slice(0, 3).forEach(function (r) {
      if (!r || typeof r !== 'object') return;
      var k = oneOf(r.rule || r.type, Lg.RULES, null);
      if (!k || seen[k]) return; seen[k] = 1;
      if (k === 'multishot' && it.slot === 'weapon' && !(S.WEAPONS[it.kind] || {}).ranged) return;   // 近戰武器多射沒有用
      var o = { rule: k };
      if (k === 'convert') { o.elem = elemOf(r.elem, defElem === 'phys' ? 'fire' : defElem); if (o.elem === 'phys') o.elem = 'fire'; o.pct = Math.round(num(r.pct, 10, 100, 50)); }
      if (k === 'multishot') o.count = Math.round(num(r.count, 1, 6, 2));
      if (k === 'cleave') { o.radius = Math.round(num(r.radius, 1, 3, 1.8) * 10) / 10; o.pct = Math.round(num(r.pct, 20, 100, 50)); }
      if (k === 'execute') o.pct = Math.round(num(r.pct, 3, 25, 10));
      if (k === 'berserk') o.pct = Math.round(num(r.pct, 20, 200, 80));
      if (k === 'size') o.scale = Math.round(num(r.scale, 0.6, 1.6, 1.3) * 100) / 100;
      if (Lg.WILD_RULES && Lg.WILD_RULES[k]) Lg.WILD_RULES[k].parse(r, o, defElem);
      out.rules.push(o);
    });
    // ---- 條件屬性 ----
    (Array.isArray(raw.cond) ? raw.cond : []).slice(0, 2).forEach(function (c) {
      if (!c || typeof c !== 'object') return;
      var w = oneOf(c.when, Lg.CONDS, null), k = c.k || c.stat;
      if (!w || !CAP[k] || k === 'skillsAll') return;
      var cp = Lg.cap(k, ilvl), v = num(c.v != null ? c.v : c.val, -cp, cp * 1.5, cp);
      v = Math.abs(v) >= 10 || FLAT[k] ? Math.round(v) : Math.round(v * 10) / 10;
      if (v) out.cond.push({ when: w, k: k, v: v });
    });
    if (!out.aff.length && !out.fx.length) out.aff.push({ k: 'dmgPct', v: Lg.cap('dmgPct', ilvl) / 2, g: 'leg' });
    return out;
  };

  // ======================= 說明文字 =======================
  function E(e) { return S.ELEMS[e] || e; }
  function minionName(m, it) {
    if (m === 'victim') return (it && it.ctx && it.ctx.mon ? it.ctx.mon.replace(/^.*・/, '').replace(/^勇猛的 /, '') : '被殺的怪物') + '的同類';
    return (S.MINIONS[m] || S.MONSTERS[m] || { name: m }).name;
  }
  Lg.fxText = function (f, it) {
    var a;
    switch (f.do) {
      case 'nova': a = '釋放' + E(f.elem) + '新星（半徑 ' + f.radius + '，威力 ' + f.power + '%）'; break;
      case 'bolt': a = '射出 ' + f.count + ' 枚' + E(f.elem) + '飛彈（威力 ' + f.power + '%）'; break;
      case 'chain': a = E(f.elem) + '連鎖打中 ' + f.count + ' 個敵人（威力 ' + f.power + '%）'; break;
      case 'meteor': a = '召喚' + E(f.elem) + '隕石砸向目標（範圍 ' + f.radius + '，威力 ' + f.power + '%）'; break;
      case 'storm': a = '颳起 ' + f.dur + ' 秒的' + E(f.elem) + '風暴（威力 ' + f.power + '%）'; break;
      case 'summon': a = '召喚 ' + f.count + ' 隻' + minionName(f.minion, it) + '（' + f.dur + ' 秒）'; break;
      case 'heal': a = '回復 ' + f.power + '% 生命'; break;
      case 'mana': a = '回復 ' + f.power + '% 法力'; break;
      case 'buff': a = S.statLine(f.stat, f.val, {}) + '，持續 ' + f.dur + ' 秒'; break;
      case 'curse': a = '詛咒半徑 ' + f.radius + ' 內的敵人：' + Lg.CURSES[f.stat] + ' ' + f.val + '%（' + f.dur + ' 秒）'; break;
      case 'stun': a = '暈眩半徑 ' + f.radius + ' 內的敵人 ' + Math.min(3, f.dur) + ' 秒'; break;
      case 'explode': a = '屍體爆炸，造成' + E(f.elem) + '傷害（範圍 ' + f.radius + '，威力 ' + f.power + '%）'; break;
      case 'blink': a = '瞬間移動到附近'; break;
      case 'gold': a = '撒出金幣'; break;
      case 'pull': a = '把半徑 ' + f.radius + ' 內的敵人拉過來'; break;
      case 'echo': a = '追加 ' + f.count + ' 次打擊（威力 ' + f.power + '%）'; break;
      default: a = Lg.WILD && Lg.WILD[f.do] ? Lg.WILD[f.do].text(f) : f.do;
    }
    var when = f.on === 'tick' ? '每 ' + f.cd + ' 秒' : Lg.TRIGGERS[f.on];
    return when + (f.chance < 100 ? ' ' + f.chance + '% 機率' : '') + '：' + a + (f.on !== 'tick' && f.cd >= 1 ? '（冷卻 ' + f.cd + ' 秒）' : '');
  };
  Lg.ruleText = function (r) {
    switch (r.rule) {
      case 'convert': return '武器 ' + r.pct + '% 物理傷害轉成' + E(r.elem);
      case 'multishot': return '普通射擊多射出 ' + r.count + ' 支箭';
      case 'cleave': return '近戰攻擊波及半徑 ' + r.radius + ' 內的敵人（' + r.pct + '% 傷害）';
      case 'execute': return '生命低於 ' + r.pct + '% 的非首領敵人直接處決';
      case 'berserk': return '生命越少傷害越高（最多 +' + r.pct + '%）';
      case 'size': return r.scale > 1 ? '角色變大 ' + Math.round((r.scale - 1) * 100) + '%' : '角色縮小 ' + Math.round((1 - r.scale) * 100) + '%';
      case 'pierce': return '箭矢與飛彈全部穿透';
    }
    if (Lg.WILD_RULES && Lg.WILD_RULES[r.rule]) return Lg.WILD_RULES[r.rule].text(r);
    return r.rule;
  };
  Lg.condText = function (c) { return Lg.CONDS[c.when] + '：' + S.statLine(c.k, c.v, {}); };
  Lg.tooltip = function (it) {
    if (it.pending) return '<div class="tt-lg">' + (S.LLM && S.LLM.wanted() ? 'AI 鑑定中…' : '鑑定中…') + '</div>';
    var g = it.lg; if (!g) return '';
    var h = '';
    g.fx.forEach(function (f) { h += '<div class="tt-fx"' + (f.god ? ' style="color:' + S.GOD_COLOR + '"' : '') + '>' + Lg.fxText(f, it) + (f.god ? ' ‼逆天' : '') + '</div>'; });
    g.rules.forEach(function (r) { h += '<div class="tt-fx">' + Lg.ruleText(r) + '</div>'; });
    g.cond.forEach(function (c) { h += '<div class="tt-cond">' + Lg.condText(c) + '</div>'; });
    if (g.lore) h += '<div class="tt-lore">「' + g.lore + '」</div>';
    if (g.from) h += '<div class="tt-sub">' + g.from + (g.by === 'ai' ? '　・AI 設計' : '') + '</div>';
    return h;
  };

  // ======================= 產生 =======================
  Lg.context = function (src) {
    var L = G.L, A = L && S.AREAS[L.floor];
    var c = { area: L && L.areaName ? L.areaName : A ? A.name : '魔域', theme: L && L.theme ? L.theme.name : '荒野', diff: L ? L.diff || 0 : 0, cls: G.hero ? G.hero.cls : null };
    if (src) {
      c.mon = src.name; c.type = src.type; c.elem = src.elem || null; c.boss = !!src.boss; c.lvl = src.lvl; c.ai = src.ai; c.poison = !!src.poison;
      c.elite = src.inferno === 2 ? 'inferno' : src.unique ? 'unique' : src.champion ? 'champion' : '';
      c.affixes = (src.affixes || []).map(function (a) { return S.ELITE_AFFIXES[a] ? S.ELITE_AFFIXES[a].name : a; });
    }
    return c;
  };
  Lg.create = function (ilvl, opts) {
    opts = opts || {};
    var it = S.makeItem(ilvl, 'normal', { slot: opts.slot, kind: opts.kind, cls: opts.cls, plain: 1 });
    it.q = 'unique'; it.gen = 1; it.aff = []; it.req = Math.min(S.REQ_MAX, Math.max(1, Math.floor(ilvl * 0.85)));
    if (it.dmg) it.dmg = [Math.round(it.dmg[0] * 1.25), Math.round(it.dmg[1] * 1.25)];
    if (it.def) it.def = Math.round(it.def * 1.25);
    it.ctx = opts.ctx || Lg.context(opts.src);
    it.pw = Lg.power(ilvl, opts.area !== undefined ? opts.area : S.dropArea());
    it.pending = 1; it.uname = '未鑑定的' + it.base;
    Lg.identify(it);
    return it;
  };
  Lg.identify = function (it) {
    if (S.LLM && S.LLM.wanted() && S.LLM.usable()) { S.LLM.enqueue(it); return; }
    Lg.apply(it, Lg.roll(it), 'proc');
  };
  Lg.apply = function (it, raw, by) {
    var s = Lg.sanitize(raw, it), c = it.ctx || {};
    it.uname = s.name; it.aff = s.aff;
    it.lg = { fx: s.fx, rules: s.rules, cond: s.cond, lore: s.lore, look: s.look, by: by,
              from: '掉落自：' + (c.mon ? (c.area || '魔域') + '的' + c.mon : c.area || '魔域') };
    delete it.pending;
    if (it.pw && !it.pwDone) Lg.luckify(it, it.pw, ['leg']);
    return it;
  };

  // ======================= 傳奇 / 套裝 / 符文之語的大範圍隨機 =======================
  // 整件先骰一個「威力等級」：大多在物品等級附近，偶爾往上爆；
  // 極低機率整件變成「滅天」：所有數值都是終關 (物品等級 100) 的頂級，第一章也掉得出來。
  Lg.MIE_P = 0.003;                                         // 每件傳奇 / 套裝 / 符文之語：約 0.3% (難度越高、特殊區域越多)
  Lg.power = function (ilvl, area) {
    var p = area && area.p || 0.015, ratio = p / 0.015;
    var pm = S.Para && G.hero ? 1 + S.Para.n(G.hero, 'mie') / 100 : 1;          // 巔峰：滅天機率
    if (S.rand() < Lg.MIE_P * ratio * pm) return { lv: 100, p: p, mie: 1 };
    return { lv: Math.round(S.luckLvl(ilvl, p * 2).lv), p: p };
  };
  function rnd1(k, v) { return k === 'skillsAll' ? Math.max(1, Math.round(v)) : Math.abs(v) >= 10 || FLAT[k] ? Math.round(v) : Math.round(v * 10) / 10; }
  // 每一條各自骰：等級 (可越級) × 很寬的倍率 (0.55 ~ 1.45)，再整體加強 1.2 倍
  Lg.statLuck = function (k, v, ilvl, P) {
    if (v <= 0) return { v: v };
    var L = P.mie ? { lv: 92 + S.rand() * 8, lk: 1 } : S.luckLvl(ilvl, P.p * 2);
    var sp = P.mie ? 1.3 + S.rand() * 0.15 : 0.55 + Math.pow(S.rand(), 1.3) * 0.9;
    var r = Lg.cap(k, L.lv) / Math.max(1, Lg.cap(k, ilvl));
    var gm = S.godRoll(P.p / 0.015);
    if (k === 'skillsAll') { var sv = Math.max(1, Math.round(v * r * Math.min(1.1, sp))); return gm ? { v: sv + 1 + (gm > 3 ? 1 : 0), lk: 1, god: 1 } : { v: sv, lk: L.lk }; }
    if (gm) return { v: rnd1(k, v * r * sp * 1.2 * gm), lk: 1, god: 1 };
    return { v: rnd1(k, v * r * sp * 1.2), lk: L.lk };
  };
  // 觸發特效也一樣：威力、機率有大範圍隨機
  Lg.fxLuck = function (f, ilvl, P) {
    var heal = f.do === 'heal' || f.do === 'mana';
    var m = P.mie ? 1.6 + S.rand() * 0.3 : (0.7 + Math.pow(S.rand(), 1.6) * 1.0) * 1.15;
    if (f.power) f.power = Math.round(Math.min(heal ? 70 : 600, f.power * m));
    if (f.chance && f.chance < 100 && f.on !== 'tick' && f.on !== 'lowhp') f.chance = Math.min(100, Math.round(f.chance * (P.mie ? 1.4 : 0.8 + S.rand() * 0.5)));
    if (f.cd && P.mie) f.cd = Math.max(0.5, Math.round(f.cd * 0.7 * 10) / 10);
    if (f.do === 'buff' && f.val > 0) f.val = Lg.statLuck(f.stat, f.val, ilvl, P).v;
    if (f.do === 'curse') f.val = Math.min(80, Math.round(f.val * (P.mie ? 1.5 : 0.8 + S.rand() * 0.6)));
    if (f.count && (f.do === 'chain' || f.do === 'bolt') && (P.mie || S.rand() < 0.2)) f.count = Math.min(10, f.count + 1 + (P.mie ? 1 : 0));
    var gm = S.godRoll(P.p / 0.015);                   // 逆天特效：威力翻倍以上、更常觸發
    if (gm && (f.power || f.chance || f.val)) {
      if (f.power) f.power = Math.round(f.power * (heal ? Math.min(1.6, gm) : gm));
      if (f.chance && f.chance < 100) f.chance = Math.min(100, Math.round(f.chance * 1.6));
      if (f.do === 'curse' && f.val) f.val = Math.min(95, Math.round(f.val * 1.4));
      f.god = 1;
    }
    return f;
  };
  // 額外的特殊能力：從符文之語的主題裡挑一個特效或規則
  Lg.extra = function (it, elem, wantRule) {
    var TH = S.RW_THEMES; if (!TH) return null;
    var keys = Object.keys(TH), th = TH[pick(keys)];
    if (elem) { var m = keys.filter(function (k) { return TH[k].elem === elem; }); if (m.length) th = TH[pick(m)]; }
    var rules = th.rules.filter(function (r) { return (r.rule !== 'multishot' || (S.WEAPONS[it.kind] || {}).ranged) && (it.slot === 'weapon' || !Lg.ARMOR_RULES || Lg.ARMOR_RULES[r.rule]); });
    var raw = wantRule && rules.length ? { rules: [JSON.parse(JSON.stringify(pick(rules)))] } : { effects: [JSON.parse(JSON.stringify(pick(th.fx)))] };
    if (raw.effects) { var f = raw.effects[0]; f.elem = f.elem || th.elem || elem || 'phys'; if (f.val === 999) f.val = Lg.cap(f.stat, it.ilvl) * 0.7; }
    var out = Lg.sanitize({ name: '-', stats: [{ k: 'dmgPct', v: 1 }], effects: raw.effects || [], rules: raw.rules || [] }, { ilvl: it.ilvl, slot: it.slot, kind: it.kind, base: it.base, ctx: it.ctx || {} });
    return out.fx[0] || out.rules[0] || null;
  };
  Lg.addExtra = function (it, x) { if (!x) return; it.lg = it.lg || { fx: [], rules: [], cond: [] }; (x.rule ? it.lg.rules : it.lg.fx).push(x); x.extra = 1; };
  // 套用到一件裝備：gs = 要骰的詞綴群組
  Lg.luckify = function (it, P, gs) {
    it.pwDone = 1; it.plv = P.lv; delete it.pw;
    var top = 0;
    it.aff.forEach(function (a) {
      if (gs.indexOf(a.g) < 0 || !(a.v > 0)) return;
      var r = Lg.statLuck(a.k, a.v, it.ilvl, P); a.v = r.v; if (r.god) a.god = 1;
      if (r.lk > 0.02) { a.lk = r.lk; top = Math.max(top, r.lk); }
    });
    if (it.lg) {
      it.lg.fx.forEach(function (f) { Lg.fxLuck(f, it.ilvl, P); });
      it.lg.cond.forEach(function (c) { if (c.v > 0) c.v = Lg.statLuck(c.k, c.v, it.ilvl, P).v; });
      it.lg.rules.forEach(function (r) {
        var m = P.mie ? 1.5 : 0.8 + S.rand() * 0.5;
        if (r.pct) r.pct = Math.round(Math.min(r.rule === 'execute' ? 30 : r.rule === 'convert' ? 100 : 300, r.pct * m));
        if (r.count) r.count = Math.min(6, Math.max(1, Math.round(r.count * m)));
      });
    }
    // 額外特殊能力：傳奇 35%、套裝 50%、符文之語 45%；滅天一定多一個特效 + 一個規則
    var ch = { leg: 0.35, set: 0.75, rw: 0.75 }[gs[0]] || 0.3, elem = it.ctx && it.ctx.elem;
    if (P.mie) { Lg.addExtra(it, Lg.extra(it, elem, false)); Lg.addExtra(it, Lg.extra(it, elem, true)); }
    else if (S.rand() < ch) Lg.addExtra(it, Lg.extra(it, elem, S.rand() < 0.3));
    if (it.lg) it.lg.fx.forEach(function (f) { if (f.extra && !f.lucked) { f.lucked = 1; Lg.fxLuck(f, it.ilvl, P); } });
    if (it.lg && it.lg.fx.some(function (f) { return f.god; })) top = 1;
    if (P.mie) { it.mie = 1; it.lk = 1; if (S.liftBase) S.liftBase(it, 100); }
    else if (top > (it.lk || 0)) it.lk = top;
    if (it.lk < 0.02) delete it.lk;
    return it;
  };

  // ---- 程式隨機器：依怪物特性組出跟 AI 相同格式的原始 JSON ----
  var ADJ = { fire: ['焚', '熾', '炎', '燼', '赤焰'], cold: ['霜', '凜', '寒', '冰魄', '雪'], light: ['雷', '霆', '電', '驚雷', '天罰'],
              poison: ['瘴', '腐', '蝕', '毒', '疫'], magic: ['幽', '冥', '魅', '虛', '鬼'], phys: ['裂', '碎', '斷', '鐵血', '狂'] };
  var NOUN = { offhand: ['盾', '壁'], helm: ['盔', '冠', '面'], armor: ['鎧', '甲', '袍'], gloves: ['手', '爪套'], boots: ['靴', '履'],
               belt: ['帶', '腰環'], amulet: ['墜', '符', '玉'], ring1: ['戒', '環'] };
  var LORE = [
    '{area}的{mon}倒下時，{e}從牠的傷口滲進了這件{base}。',
    '據說擁有者會在夢裡聽見{mon}的嚎叫。',
    '{mon}守護它多年，直到今天。',
    '打造它的鐵匠把{e}封在裡面，自己卻再也沒醒來。',
    '{area}的老人說，這東西會自己找主人。',
    '它還記得{mon}最後的憤怒。'
  ];
  var THEME_ELEM = { 荒野: 'phys', 洞窟: 'poison', 古墓: 'magic', 沙漠: 'fire', 冰原: 'cold', 煉獄: 'fire' };
  var ELEM_STATS = { fire: ['fireDmg', 'firePct', 'resFire'], cold: ['coldDmg', 'coldPct', 'resCold'], light: ['lightDmg', 'lightPct', 'resLight'],
                     poison: ['poisonDmg', 'poisonPct', 'resPoison'], magic: ['spellPct', 'mleech', 'manaPct'], phys: ['wdmgPct', 'maxDmg', 'crit'] };
  var LOOK = { fire: ['#c05828', '#6a2a1a', '#e06a18'], cold: ['#7aa0c8', '#3a4a6a', '#5a8ad8'], light: ['#c8b048', '#4a3a20', '#d8c040'],
               poison: ['#6a9a48', '#3a4a24', '#5ab040'], magic: ['#8a6ab0', '#3a2a4a', '#a050d0'], phys: ['#9a9aa4', '#5a3a22', '#b04030'] };
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function r01(a, b) { return a + Math.random() * (b - a); }

  Lg.roll = function (it) {
    var c = it.ctx || {}, ilvl = it.ilvl;
    var elem = c.elem && ELEMS.indexOf(c.elem) >= 0 ? c.elem : c.poison ? 'poison' : THEME_ELEM[c.theme] || pick(ELEMS);
    (c.affixes || []).forEach(function (a) { if (a === '火焰強化') elem = 'fire'; if (a === '冰冷強化') elem = 'cold'; if (a === '電擊強化') elem = 'light'; });
    if (Math.random() < 0.15) elem = pick(ELEMS);                 // 偶爾完全不搭，更瘋
    var pool = ELEM_STATS[elem].slice(), fx = [], rules = [], cond = [];
    var ai = c.ai || 'melee', aff = c.affixes || [];
    if (ai === 'melee' || ai === 'charger') pool.push('str', 'wdmgPct', 'leech', 'life', 'def');
    if (ai === 'ranged') pool.push('dex', 'ias', 'pierce', 'crit');
    if (ai === 'caster') pool.push('ene', 'spellPct', 'fcr', 'mana');
    if (ai === 'charger') pool.push('frw');
    if (aff.indexOf('狂暴') >= 0) pool.push('dmgPct');
    if (aff.indexOf('迅捷') >= 0) pool.push('frw', 'ias');
    if (aff.indexOf('石膚') >= 0) pool.push('defPct', 'vit');
    if (aff.indexOf('吸魔') >= 0) pool.push('mleech', 'manaOnKill');
    if (aff.indexOf('吸血') >= 0) pool.push('leech', 'lifeOnKill');
    if (it.slot === 'boots') pool.push('frw');
    if (it.slot === 'gloves') pool.push('ias', 'crit');
    if (it.slot === 'armor' || it.slot === 'offhand') pool.push('defPct', 'thorns', 'block');
    var wild = Lg.STAT_KEYS.filter(function (k) { return k !== 'skillsAll'; });
    pool.push(pick(wild), pick(wild));
    if (Math.random() < 0.25) pool.push('skillsAll');
    var stats = [], used = {}, n = 3 + Math.floor(Math.random() * 4);
    for (var i = 0; i < 20 && stats.length < n; i++) {
      var k = pick(pool); if (used[k]) continue; used[k] = 1;
      stats.push({ k: k, v: Lg.cap(k, ilvl) * r01(0.45, 1) });
    }
    if (Math.random() < 0.4) {                                      // 代價：換更高的正面數值
      var bad = pick(['lifePct', 'resAll', 'def', 'frw', 'manaPct', 'ias', 'regen']);
      if (!used[bad]) { stats.push({ k: bad, v: -Lg.cap(bad, ilvl) * r01(0.3, 0.8) }); stats.forEach(function (s) { if (s.v > 0) s.v *= 1.25; }); }
    }
    // 特效
    var animal = /wolf|bear|boar|snake|tiger|elephant|scorpion/i.test(c.type || '');
    var opts = [
      { on: 'hit', do: 'nova', chance: 12, radius: 2.5, power: 120 },
      { on: 'kill', do: 'explode', chance: 30, radius: 2.5, power: 100 },
      { on: 'struck', do: 'nova', chance: 15, radius: 3, power: 90 },
      { on: 'crit', do: 'chain', count: 4, power: 80 },
      { on: 'tick', do: 'storm', cd: 9, dur: 4, power: 60 },
      { on: 'hit', do: 'curse', chance: 20, stat: pick(['def', 'res', 'slow', 'leech']), val: 30, radius: 2.5, dur: 5 },
      { on: 'attack', do: 'bolt', chance: 25, count: 3, power: 70 },
      { on: 'cast', do: 'meteor', chance: 25, radius: 2.5, power: 150 },
      { on: 'lowhp', do: 'heal', power: 30, cd: 25 },
      { on: 'kill', do: 'buff', chance: 40, stat: pick(['ias', 'frw', 'dmgPct', 'crit']), val: 999, dur: 5 },
      { on: 'struck', do: 'blink', chance: 10, cd: 4 },
      { on: 'hit', do: 'stun', chance: 8, radius: 1.5, dur: 1 },
      { on: 'hit', do: 'echo', chance: 15, count: 2, power: 60 },
      { on: 'kill', do: 'gold', chance: 25 },
      { on: 'struck', do: 'pull', chance: 10, radius: 4, cd: 6 },
      { on: 'block', do: 'nova', chance: 100, radius: 2.5, power: 140, cd: 1 },
      { on: 'dodge', do: 'buff', chance: 100, stat: 'crit', val: 999, dur: 3, cd: 2 }
    ];
    if (animal || c.boss) opts.push({ on: 'kill', do: 'summon', chance: 20, minion: 'victim', count: c.boss ? 2 : 1, dur: 15 }, { on: 'hit', do: 'summon', chance: 6, minion: c.type, count: 1, dur: 10 });
    if (ai === 'caster') opts.push({ on: 'cast', do: 'nova', chance: 30, radius: 3, power: 130 }, { on: 'tick', do: 'bolt', cd: 2, count: 2, power: 70 });
    var nfx = c.boss ? 2 + (Math.random() < 0.5 ? 1 : 0) : 1 + (Math.random() < 0.45 ? 1 : 0);
    var wildOpts = [
      { on: 'hit', do: 'polymorph', chance: 8, radius: 2.5, dur: 5 }, { on: 'struck', do: 'timestop', chance: 8, dur: 3, cd: 12 },
      { on: 'kill', do: 'blackhole', chance: 15, radius: 3, dur: 4, power: 50, cd: 6 }, { on: 'tick', do: 'orbit', cd: 12, count: 3, dur: 6, power: 60 },
      { on: 'cast', do: 'rain', chance: 25, count: 3, dur: 3, power: 70, cd: 5 }, { on: 'crit', do: 'spiral', chance: 30, count: 3, power: 60, cd: 3 },
      { on: 'struck', do: 'quake', chance: 10, radius: 3, power: 120, cd: 5 }, { on: 'struck', do: 'swap', chance: 10, cd: 5 },
      { on: 'hit', do: 'midas', chance: 3 }, { on: 'lowhp', do: 'giant', dur: 8, cd: 30 }, { on: 'hit', do: 'charm', chance: 6, dur: 10, cd: 4 },
      { on: 'struck', do: 'fear', chance: 12, radius: 3.5, dur: 3, cd: 6 }, { on: 'hit', do: 'shrink', chance: 10, radius: 2.5, dur: 6 },
      { on: 'attack', do: 'leap', chance: 12, radius: 2, power: 130, cd: 3 }, { on: 'crit', do: 'doom', chance: 40, radius: 2.5, power: 120, cd: 2 },
      { on: 'lowhp', do: 'rewind', cd: 30 }, { on: 'kill', do: 'chaos', chance: 15, cd: 3 }
    ];
    if (Lg.WILD && Math.random() < 0.65) {                         // 大多數傳奇帶一個瘋狂效果
      var wo = JSON.parse(JSON.stringify(pick(wildOpts))); wo.elem = elem; wo.power = (wo.power || 100) * r01(0.8, 1.5); fx.push(wo); nfx = Math.max(0, nfx - 1);
    }
    for (i = 0; i < nfx; i++) { var oi = Math.floor(Math.random() * opts.length), o = JSON.parse(JSON.stringify(opts.splice(oi, 1)[0])); o.elem = Math.random() < 0.8 ? elem : pick(ELEMS); o.power = (o.power || 100) * r01(0.8, 1.6); fx.push(o); }
    // 規則
    if (it.slot === 'weapon' && Math.random() < 0.45) {
      var W = S.WEAPONS[it.kind] || {};
      var rl = W.ranged ? [{ rule: 'multishot', count: 1 + Math.floor(Math.random() * 3) }, { rule: 'pierce' }] : [{ rule: 'cleave', radius: 1.8, pct: 60 }, { rule: 'execute', pct: 8 }];
      rl.push({ rule: 'convert', elem: elem === 'phys' ? pick(['fire', 'cold', 'light', 'poison']) : elem, pct: 30 + Math.floor(Math.random() * 70) }, { rule: 'berserk', pct: 120 });
      if (Lg.WILD_RULES) rl.push({ rule: 'gamble' }, { rule: 'glass', pct: 100 }, W.ranged ? { rule: 'bounce', count: 2 } : { rule: 'slayer', pct: 120 });
      rules.push(pick(rl));
    }
    if (Lg.WILD_RULES && Math.random() < 0.15) rules.push(pick([{ rule: 'slayer', pct: 100 }, { rule: 'trail', elem: elem, pct: 60 }, { rule: 'glass', pct: 80 }, { rule: 'gamble' }, { rule: 'rebirth', pct: 25 }]));
    if (c.boss || Math.random() < 0.06) rules.push({ rule: 'size', scale: Math.random() < 0.7 ? r01(1.2, 1.5) : r01(0.65, 0.85) });
    if (Math.random() < 0.35) cond.push({ when: pick(Object.keys(Lg.CONDS)), k: pick(['dmgPct', 'ias', 'frw', 'crit', 'leech', 'defPct', 'regen']), v: 999 });
    cond.forEach(function (cc) { cc.v = Lg.cap(cc.k, ilvl) * r01(0.8, 1.4); });
    fx.forEach(function (f) { if (f.val === 999) f.val = Lg.cap(f.stat, ilvl) * r01(0.6, 1); });
    // 名稱、傳說、顏色
    var mon = (c.mon || '魔物').replace(/^.*・/, '').replace(/^勇猛的 /, '');
    var noun = it.slot === 'weapon' ? it.base.slice(-1) : pick(NOUN[it.slot] || ['寶']);
    var adj = pick(ADJ[elem]), monF = mon.length > 2 ? mon.slice(-2) : mon;
    var name = pick([adj + monF + noun, monF + '王的' + adj + noun, adj + '・' + monF + noun, monF + '之' + adj + noun]);
    var lore = pick(LORE).replace('{area}', c.area || '魔域').replace(/\{mon\}/g, mon).replace('{e}', E(elem) + '之力').replace('{base}', it.base);
    var lk = LOOK[elem];
    return { name: name, lore: lore, look: { metal: lk[0], wood: lk[1], gem: lk[2] }, stats: stats, effects: fx, rules: rules, cond: cond };
  };

  // ======================= 戰鬥中 =======================
  // heroStats 呼叫：把身上裝備的特效、規則整理到 st.lg
  function addRule(R, r) {
    if (r.rule === 'convert') R.convert.push(r);
    else if (r.rule === 'multishot') R.multishot += r.count;
    else if (r.rule === 'cleave') R.cleave = !R.cleave || r.pct > R.cleave.pct ? r : R.cleave;
    else if (r.rule === 'execute') R.execute = Math.max(R.execute, r.pct);
    else if (r.rule === 'berserk') R.berserk += r.pct;
    else if (r.rule === 'size') R.size *= r.scale;
    else if (r.rule === 'pierce') R.pierce = 1;
    else if (Lg.WILD_RULES && Lg.WILD_RULES[r.rule]) Lg.WILD_RULES[r.rule].add(R, r);
  }
  Lg.collect = function (h, st) {
    var R = { convert: [], multishot: 0, cleave: null, execute: 0, berserk: 0, size: 1, pierce: 0 }, fx = [], cond = [];
    S.SLOT_KEYS.forEach(function (slot) {
      var it = h.equip[slot]; if (!it || !it.lg) return;
      it.lg.fx.forEach(function (f, i) { fx.push({ fx: f, key: it.id + ':' + i, ilvl: Math.max(it.ilvl, it.plv || 0), it: it }); });
      it.lg.rules.forEach(function (r) { addRule(R, r); });
      it.lg.cond.forEach(function (c) { cond.push(c); });
    });
    var SB = h._setLg;                                       // 套裝加成的特效 / 規則
    if (SB) { fx = fx.concat(SB.fx); cond = cond.concat(SB.cond); SB.rules.forEach(function (r) { addRule(R, r); }); }
    var SY = h._styleLg;                                     // 流派的特效 / 規則
    if (SY) { fx = fx.concat(SY.fx); SY.rules.forEach(function (r) { addRule(R, r); }); }
    R.size = Math.max(0.55, Math.min(1.8, R.size));
    if (R.glass) st.lifePct = (st.lifePct + 100) / 2 - 100;    // 玻璃大砲：生命上限減半
    st.lg = { fx: fx, rules: R, cond: cond };
  };
  // 武器封包：物理轉元素
  Lg.packet = function (pk) {
    var R = G.st && G.st.lg && G.st.lg.rules; if (!R || !R.convert.length || !pk.phys) return pk;
    var total = pk.phys;
    R.convert.forEach(function (r) { var v = Math.min(pk.phys, total * r.pct / 100); pk.phys -= v; pk[r.elem] = (pk[r.elem] || 0) + v; });
    return pk;
  };
  Lg.rule = function (k) { var R = G.st && G.st.lg && G.st.lg.rules; return R ? R[k] : null; };

  function enemies(x, y, r) { return G.L.ents.filter(function (e) { return !e.dead && e.side !== 0 && e.kind === 'mon' && Math.hypot(e.x - x, e.y - y) <= r; }); }
  function packet(f, ilvl, mul) {
    var st = G.st, pk = {};
    pk[f.elem] = Lg.base(ilvl) * f.power / 100 * (mul || 1) * (1 + ((st.dmgPct || 0) + (st[f.elem + 'Pct'] || 0)) / 100) * (0.85 + Math.random() * 0.3);
    return pk;
  }
  function hitAll(list, f, ilvl, mul) { list.forEach(function (e) { S.hit(G.me, e, packet(f, ilvl, mul), { proc: 1, color: S.ELEM_COLOR[f.elem] }); }); }
  function spawnAlly(type, x, y, ilvl, dur) {
    var M = S.MINIONS[type] || S.MONSTERS[type]; if (!M) return;
    var h = G.hero, L = G.L, mul = 1 + (G.st.minionPct || 0) / 100;
    if (L.solid(x, y)) { x = G.me.x; y = G.me.y; }
    var hp = 30 * (1 + 0.3 * h.lvl) * Math.pow(1.03, h.lvl) * (M.hp || 1) * mul, dmg = (3 + 1.3 * h.lvl) * Math.pow(1.025, h.lvl) * (M.dmg || 1) * mul;
    var ai = M.ai === 'ranged' || M.ai === 'caster' ? M.ai : 'melee';
    L.ents.push(new S.Ent({ kind: 'minion', side: 0, skill: 'legend', name: M.name, x: x + (Math.random() - 0.5), y: y + (Math.random() - 0.5), sprite: M.sprite, pal: M.pal,
      scale: M.scale || 1, ai: ai, elem: M.elem, speed: 4.2, hp: hp, maxHp: hp, dmg: dmg, def: 10 + h.lvl * 5, lvl: h.lvl, poison: M.poison,
      res: { fire: 20, cold: 20, light: 20, poison: 20, magic: 0, phys: 0 }, atkRate: ai === 'melee' ? 1.1 : 1.8, life: dur }));
  }

  function act(f, ilvl, c, key) {
    var me = G.me, L = G.L, tgt = c.target && !c.target.dead ? c.target : null;
    var at = c.at || (tgt ? { x: tgt.x, y: tgt.y } : { x: me.x, y: me.y });
    var col = S.ELEM_COLOR[f.elem];
    var center = f.on === 'hit' || f.on === 'crit' || f.on === 'kill' || f.on === 'cast' ? at : me;
    switch (f.do) {
      case 'nova': case 'explode':
        var mul = 1;
        if (f.do === 'explode' && c.victim) mul = Math.min(3, 0.6 + c.victim.maxHp / Lg.base(ilvl) * 0.25);
        S.fx({ kind: 'ring', x: center.x, y: center.y, r: f.radius, color: col, dur: 0.35 });
        hitAll(enemies(center.x, center.y, f.radius), f, ilvl, mul);
        S.sound('magic', me); break;
      case 'bolt': {
        var bt = tgt || S.nearestEnemy(me, 0, 10); if (!bt) return;
        S.shoot(me, bt.x, bt.y, { count: f.count, spread: 0.22, speed: 12, kind: f.elem === 'phys' ? 'arrow' : 'bolt', color: col,
          pierce: Lg.rule('pierce'), packetFn: function () { return packet(f, ilvl); }, o: { proc: 1, color: col } });
        break;
      }
      case 'chain': {
        var cur = tgt || S.nearestEnemy(me, 0, 8), from = me, hitSet = [];
        for (var i = 0; i < f.count && cur; i++) {
          S.fx({ kind: 'line', x: from.x, y: from.y, x2: cur.x, y2: cur.y, color: col, dur: 0.2, bolt: 1 });
          S.hit(me, cur, packet(f, ilvl), { proc: 1, color: col }); hitSet.push(cur); from = cur;
          cur = enemies(from.x, from.y, 4.5).filter(function (e) { return hitSet.indexOf(e) < 0; })[0];
        }
        S.sound('tac_thunder', me); break;
      }
      case 'meteor':
        S.fx({ kind: 'ring', x: at.x, y: at.y, r: f.radius, color: col, dur: 0.6, faint: 1 });
        G.later(0.6, function () { if (G.L !== L) return; S.fx({ kind: 'ring', x: at.x, y: at.y, r: f.radius, color: col, dur: 0.4, fill: 1 }); hitAll(enemies(at.x, at.y, f.radius), f, ilvl); S.sound('magic', me); });
        break;
      case 'storm':
        for (var k = 0; k < f.dur * 2; k++) G.later(k * 0.5, function () {
          if (G.L !== L || me.dead) return;
          var list = enemies(me.x, me.y, f.radius * 2.5); if (!list.length) return;
          var e = list[Math.floor(Math.random() * list.length)];
          S.fx({ kind: 'line', x: e.x, y: e.y - 6, x2: e.x, y2: e.y, color: col, dur: 0.2, bolt: 1 });
          S.hit(me, e, packet(f, ilvl), { proc: 1, color: col });
        });
        break;
      case 'summon': {
        var type = f.minion === 'victim' ? c.victimType || (it0(key) && it0(key).ctx && it0(key).ctx.type) || 'wolf' : f.minion;
        var have = L.ents.filter(function (e) { return e.skill === 'legend' && !e.dead; }).length;
        for (var s = 0; s < f.count && have < 8; s++, have++) spawnAlly(type, at.x, at.y, ilvl, f.dur);
        S.fx({ kind: 'ring', x: at.x, y: at.y, r: 0.9, color: '#c0a0ff', dur: 0.4 });
        break;
      }
      case 'heal': me.hp = Math.min(me.maxHp, me.hp + me.maxHp * f.power / 100); S.text(me, '+' + Math.round(me.maxHp * f.power / 100), '#60e060'); break;
      case 'mana': me.mp = Math.min(me.maxMp, me.mp + me.maxMp * f.power / 100); S.text(me, '+' + Math.round(me.maxMp * f.power / 100), '#6080ff'); break;
      case 'buff': { var st = {}; st[f.stat] = f.val; S.addBuff(me, { id: 'lgb' + key, stats: st, t: f.dur }); G.refresh(); S.text(me, S.STAT_NAMES[f.stat].replace(' %', '') + '↑', '#f0c060'); break; }
      case 'curse':
        enemies(center.x, center.y, f.radius).forEach(function (e) {
          var deb = {}; deb[f.stat] = f.stat === 'slow' ? f.val : f.stat === 'leech' ? Math.round(f.val / 4) : -f.val;
          S.addBuff(e, { id: 'curse', deb: deb, t: f.dur });
        });
        S.fx({ kind: 'ring', x: center.x, y: center.y, r: f.radius, color: '#a060d0', dur: 0.4, faint: 1 }); break;
      case 'stun':
        enemies(center.x, center.y, f.radius).forEach(function (e) { S.addBuff(e, { kind: 'stun', t: Math.min(3, f.dur) * (e.boss ? 0.3 : 1) }); });
        S.fx({ kind: 'ring', x: center.x, y: center.y, r: f.radius, color: '#f8e060', dur: 0.3 }); break;
      case 'blink':
        for (var t = 0; t < 20; t++) {
          var nx = me.x + (Math.random() - 0.5) * 8, ny = me.y + (Math.random() - 0.5) * 8;
          if (!L.solid(nx, ny) && (L.los(me.x, me.y, nx, ny) || S.blinkLand(L, me, nx, ny))) { S.fx({ kind: 'ring', x: me.x, y: me.y, r: 0.8, color: '#a080ff', dur: 0.3 }); me.x = nx; me.y = ny; me.path = null; break; }
        }
        break;
      case 'gold': S.dropGold(L, at.x, at.y, Math.max(1, Math.round(ilvl * (2 + Math.random() * 6)))); break;
      case 'pull':
        enemies(center.x, center.y, f.radius * 1.5).forEach(function (e) {
          if (e.boss || e.titan) return;
          var px = e.x + (center.x - e.x) * 0.6, py = e.y + (center.y - e.y) * 0.6;
          if (!L.solid(px, py)) { e.x = px; e.y = py; }
        });
        S.fx({ kind: 'ring', x: center.x, y: center.y, r: f.radius, color: '#8060c0', dur: 0.35 }); break;
      case 'echo':
        if (!tgt) return;
        for (var j = 0; j < f.count; j++) G.later(0.12 * (j + 1), function () {
          if (tgt.dead || G.L !== L) return;
          var pk = S.weaponPacket(null, 1); for (var q in pk) pk[q] *= f.power / 100;
          S.hit(me, tgt, pk, { proc: 1, color: '#e0c080' });
        });
        break;
      default:
        if (Lg.WILD && Lg.WILD[f.do]) Lg.WILD[f.do].act(f, ilvl, c, center, key);
    }
  }
  Lg.act = act;
  function it0(key) { var list = G.st && G.st.lg ? G.st.lg.fx : []; for (var i = 0; i < list.length; i++) if (list[i].key === key) return list[i].it; return null; }

  // 觸發：evt 是 TRIGGERS 的代碼
  Lg.fire = function (evt, c) {
    var st = G.st, me = G.me;
    if (!st || !st.lg || !st.lg.fx.length || !me || me.dead || !G.L || G.L.town || Lg.busy > 2) return;
    Lg.busy++;
    try {
      st.lg.fx.forEach(function (e) {
        var f = e.fx; if (f.on !== evt) return;
        if ((Lg.cd[e.key] || 0) > G.time) return;
        if (Math.random() * 100 >= f.chance) return;
        Lg.cd[e.key] = G.time + f.cd;
        act(f, e.ilvl, c || {}, e.key);
      });
    } finally { Lg.busy--; }
  };

  // 每幀：定時特效、低血、條件屬性
  var condT = 0, condSig = '', lastPos = null, moveT = 0;
  Lg.update = function (dt) {
    var st = G.st, me = G.me; if (!st || !st.lg || !me || !G.L) return;
    if (G.me.scale !== st.lg.rules.size) G.me.scale = st.lg.rules.size;
    if (me.dead || G.L.town) return;
    Lg.fire('tick', {});
    if (me.hp < me.maxHp * 0.35) Lg.fire('lowhp', {});
    if (lastPos) { if (Math.hypot(me.x - lastPos.x, me.y - lastPos.y) > 0.001) moveT = 0.3; else moveT -= dt; }
    lastPos = { x: me.x, y: me.y };
    condT -= dt; if (condT > 0) return; condT = 0.25;
    var on = [];
    st.lg.cond.forEach(function (c, i) {
      var ok = false, n;
      if (c.when === 'lowhp') ok = me.hp < me.maxHp * 0.35;
      else if (c.when === 'fullhp') ok = me.hp >= me.maxHp * 0.98;
      else if (c.when === 'moving') ok = moveT > 0;
      else if (c.when === 'still') ok = moveT <= 0;
      else if (c.when === 'crowd') ok = enemies(me.x, me.y, 4).length >= 4;
      else if (c.when === 'alone') ok = !enemies(me.x, me.y, 7).length;
      else if (c.when === 'boss') ok = G.L.ents.some(function (e) { return e.boss && !e.dead && Math.hypot(e.x - me.x, e.y - me.y) < 12; });
      if (ok) on.push(i + ':' + c.k + ':' + c.v);
    });
    var sig = on.join('|');
    if (sig === condSig) return;
    condSig = sig;
    me.buffs = me.buffs.filter(function (b) { return !(b.id && String(b.id).indexOf('lgcond') === 0); });
    on.forEach(function (s, i) { var p = s.split(':'), o = {}; o[p[1]] = +p[2]; me.buffs.push({ id: 'lgcond' + i, stats: o, t: 1e9 }); });
    G.refresh();
  };
  Lg.reset = function () { condSig = ''; Lg.cd = {}; lastPos = null; if (S.Wild) S.Wild.reset(); };

  // 包裝攻擊、施法 (S.attack / S.cast 都是外部呼叫)
  if (S.attack) {
    var oAttack = S.attack;
    S.attack = function (target, tx, ty) {
      var R = G.st && G.st.lg && G.st.lg.rules, ok;
      if (R && R.multishot && G.st.ranged && !G.me.busy && !G.me.dead) {
        ok = oAttack.apply(this, arguments);
        if (ok) {
          var x = target ? target.x : tx, y = target ? target.y : ty;
          S.shoot(G.me, x, y, { count: R.multishot + 1, spread: 0.16, speed: 14, kind: 'arrow', pierce: R.pierce || Math.random() * 100 < G.st.pierce,
            packetFn: function () { return S.weaponPacket(null, 1); }, o: { crit: G.st.crit, ranged: 1 } });
          // 中間那一支跟原本的重疊：把原本的移掉
          G.L.projs.splice(G.L.projs.length - R.multishot - 2, 1);
        }
      } else ok = oAttack.apply(this, arguments);
      if (ok) {
        if (R && R.cleave && !G.st.ranged && target) {
          enemies(target.x, target.y, R.cleave.radius).forEach(function (e) {
            if (e === target) return;
            var pk = S.weaponPacket(null, 1); for (var q in pk) pk[q] *= R.cleave.pct / 100;
            S.hit(G.me, e, pk, { melee: 1, proc: 1 });
          });
        }
        Lg.fire('attack', { target: target, at: target ? null : { x: tx, y: ty } });
      }
      return ok;
    };
  }
  if (S.cast) {
    var oCast = S.cast;
    S.cast = function (id, tx, ty, target) {
      var ok = oCast.apply(this, arguments);
      if (ok && S.SKILLS[id] && S.SKILLS[id].type !== 'passive') Lg.fire('cast', { target: target, at: { x: tx, y: ty } });
      return ok;
    };
  }
  if (G && G.update) {
    var oUpdate = G.update;
    G.update = function (dt) { oUpdate(dt); if (G.hero && G.L) Lg.update(dt); };
  }
})(window.Sango);

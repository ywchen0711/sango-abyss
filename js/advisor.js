/*
 * 配裝顧問：用遊戲本身的公式 (S.heroStats、技能傷害、怪物防禦 / 抗性) 算出
 *   - 現在背包＋倉庫裡最好的一套裝備 (可以一鍵換上)
 *   - 以後要追求的詞綴、符文之語
 *   - 技能點、屬性點接下來怎麼點，長期的流派走向
 * 數字一律由程式算；AI (WebLLM) 只負責把結果講成白話。結果可以存進每個角色自己的筆記本。
 */
(function (S) {
  'use strict';
  var G = S.G;
  var A = S.Advisor = { mode: 'bal' };
  A.MODES = {
    bal: { name: '平衡', o: 0.55, d: 0.45 },
    off: { name: '輸出優先', o: 0.75, d: 0.25 },
    def: { name: '生存優先', o: 0.35, d: 0.65 },
    mf:  { name: '尋寶 (MF)', o: 0.5, d: 0.4, mf: 1 }
  };
  var ATTACK = { melee: 1, shot: 1, spin: 1, dash: 1, bolt: 1, nova: 1, area: 1, trap: 1, summon: 1 };

  function clone(h) {
    return Object.assign({}, h, { equip: Object.assign({}, h.equip), skills: Object.assign({}, h.skills), attr: h.attr.slice() });
  }
  // 計算時暫時把 G.hero 換成模擬的角色 (連動加成、增益數值都讀 G.hero)
  function withHero(c, fn) {
    var oh = G.hero, os = G.st;
    G.hero = c;
    try { return fn(); } finally { G.hero = oh; G.st = os; }
  }
  A.clone = clone;

  // ---- 能力：裝備＋被動＋流派＋套裝，再加上學會的增益技能和最好的光環 ----
  function statsOf(c) {
    var st0 = S.heroStats(c), buffs = [];
    var ids = S.CLASS_SKILLS[c.cls].filter(function (id) { return c.skills[id]; });
    ids.forEach(function (id) {
      var sk = S.SKILLS[id];
      if (sk.type === 'buff' && sk.stats) buffs.push({ stats: S.buffVals(sk, S.slvl(c, id, st0)) });
    });
    var aura = c.aura && c.skills[c.aura] ? c.aura : null;
    if (aura && S.SKILLS[aura].stats) buffs.push({ stats: S.buffVals(S.SKILLS[aura], S.slvl(c, aura, st0), 1 + (st0.auraPct || 0) / 100) });
    var st = buffs.length ? S.heroStats(c, { buffs: buffs }) : st0;
    G.st = st;
    return st;
  }

  // ---- 輸出：對同等級的怪 (防禦 5+4L，抗性 10+15×難度) 每秒傷害 ----
  function mit(c) {
    var L = c.lvl, d = 5 + L * 4;
    return { phys: 1 - Math.min(0.75, d / (d + 40 + L * 12)), elem: 1 - Math.min(95, 10 + 15 * (c.diff || 0)) / 100 };
  }
  function skillDps(c, st, id) {
    var sk = S.SKILLS[id], lv = S.slvl(c, id, st), L = c.lvl, M = mit(c);
    if (!lv || !ATTACK[sk.type] || sk.blink) return null;
    var syn = S.synMul ? S.synMul(c, sk) : 1;
    var em = function (k) { return 1 + (st.dmgPct + st.spellPct + (st[k + 'Pct'] || 0)) / 100; };
    var W = (st.wmin + st.wmax) / 2, adds = (st.fireDmg + st.coldDmg + st.lightDmg + st.poisonDmg) * M.elem;
    var crit = 1 + Math.min(75, st.crit + (sk.crit || 0)) / 100;
    function wHit() {
      var pct = (sk.pct || 0) + (lv - 1) * (sk.pct > 0 ? 12 : 8), v = W * (1 + pct / 100) * syn * M.phys + adds;
      if (sk.elem && typeof sk.elem === 'object') for (var k in sk.elem) v += sk.elem[k] * (1 + 0.15 * L) * (1 + 0.12 * (lv - 1)) * em(k) * syn * M.elem;
      return v;
    }
    function spell(base, elem, weapon) {
      if (weapon) return W * (base / 10) * (1 + 0.1 * (lv - 1)) * syn * (elem && elem !== 'phys' ? M.elem : M.phys);
      return base * S.spellPower(L) * (1 + 0.14 * (lv - 1)) * syn * em(elem) * M.elem;
    }
    var n = (sk.count || 1) + (sk.per ? Math.floor((lv - 1) / sk.per) : 0);
    var rate = 1 / st.castTime, one = 0, tg = 1, kind = sk.type;
    switch (sk.type) {
      case 'melee': one = wHit() * (sk.hits || 1) * crit; rate = st.aps; tg = sk.aoe ? 1 + sk.aoe : 1; break;
      case 'spin': one = wHit() * (sk.hits || 1) * crit; rate = st.aps / 1.2; tg = 3; break;
      case 'shot': one = wHit() * crit * (sk.volley || 1) * (1 + (n - 1) * 0.25); rate = st.aps; tg = Math.min(4, n * (sk.pierce ? 1.5 : 1) + (sk.explode ? 1.5 : 0) + (sk.chain ? sk.chain * 0.5 : 0)); break;
      case 'dash': one = wHit() * crit; rate = 1 / Math.max(sk.cd || 0, 0.3 + 1 / st.aps); tg = 1.5; break;
      case 'bolt': one = spell(sk.base, sk.elem, sk.weapon) * (1 + (n - 1) * 0.3); tg = Math.min(4, 1 + (n - 1) * 0.5 + (sk.chain || 0) * 0.5 + (sk.explode ? 1.5 : 0) + (sk.pierce ? 0.5 : 0)); break;
      case 'nova': one = spell(sk.base, sk.elem, sk.weapon); tg = 3; break;
      case 'area': one = spell(sk.base, sk.elem, sk.weapon) * (sk.dur ? Math.min(sk.dur, 3) * 0.5 : 1); tg = 3; break;
      case 'trap':
        var sh = sk.shot || {}, d1 = sh.weapon ? W * (sh.base / 10) * (1 + 0.1 * (lv - 1)) * syn * M.phys : sh.base * S.spellPower(L) * (1 + 0.14 * (lv - 1)) * syn * em(sh.elem) * M.elem;
        return { id: id, kind: kind, dps: d1 * (sh.count || 1) * sk.max / (sk.mine ? 3 : sk.rate || 1) * 0.7, tg: sh.explode || sh.chain ? 2.5 : 1.3, mpps: 0, lv: lv };
      case 'summon':
        var MN = S.MINIONS[sk.minion] || { dmg: 1, hp: 1 }, cnt = Math.min(sk.max || 1, n), mul = 1 + st.minionPct / 100;
        var md = (3 + 1.3 * L) * Math.pow(1.025, L) * MN.dmg * (sk.dmg || 1) * (1 + 0.12 * (lv - 1)) * mul * syn;
        return { id: id, kind: kind, dps: md * cnt / 1.4 * M.phys, tg: 1.5, mpps: 0, lv: lv, pet: 1, n: cnt };
    }
    if (sk.cd) rate = Math.min(rate, 1 / sk.cd);
    var mp = Math.round((sk.mp || 0) + Math.floor(lv / 4));
    return { id: id, kind: kind, dps: one * rate, tg: tg, mpps: mp * rate, lv: lv };
  }
  function offense(c, st) {
    var list = [];
    S.CLASS_SKILLS[c.cls].forEach(function (id) { var r = c.skills[id] && skillDps(c, st, id); if (r) list.push(r); });
    var M = mit(c), crit = 1 + st.crit / 100;
    var basic = { id: null, kind: 'basic', dps: ((st.wmin + st.wmax) / 2 * M.phys + (st.fireDmg + st.coldDmg + st.lightDmg + st.poisonDmg) * M.elem) * crit * st.aps, tg: 1, mpps: 0 };
    var main = basic;
    list.forEach(function (r) { if (!r.pet && r.dps * (0.6 + 0.4 * r.tg) > main.dps * (0.6 + 0.4 * main.tg)) main = r; });
    var pets = list.filter(function (r) { return r.pet; }).reduce(function (s, r) { return s + r.dps; }, 0);
    var aura = 0;
    if (c.aura && S.SKILLS[c.aura].dps) { var ask = S.SKILLS[c.aura], alv = S.slvl(c, c.aura, st); for (var k in ask.dps) aura += ask.dps[k] * S.spellPower(c.lvl) * (1 + 0.16 * (alv - 1)) * M.elem; }
    var single = main.dps + pets + aura;
    return { main: main, list: list, single: single, aoe: main.dps * Math.min(4, main.tg) + pets + aura * 3, pets: pets, aura: aura };
  }
  // ---- 生存：等效生命 (物理 60%、元素 40%；格擋 / 閃避只擋得到攻擊) ----
  function defense(c, st) {
    var L = c.lvl, red = Math.min(0.75, st.def / (st.def + 40 + L * 12));
    var res = (st.resFire + st.resCold + st.resLight + st.resPoison) / 4;
    var taken = 0.6 * (1 - red) + 0.4 * (1 - res / 100);
    var avoid = 1 - 0.6 * (1 - (1 - st.dodge / 100) * (1 - st.block / 100));
    var shield = st.manaShield ? 1 + Math.min(1, st.manaShield / 100) * Math.min(1, st.manaMax / Math.max(1, st.lifeMax)) : 1;
    var sustain = 1 + Math.min(0.35, st.leech / 30) + Math.min(0.2, st.regen / Math.max(1, st.lifeMax) * 20) + Math.min(0.1, st.lifeOnKill / Math.max(1, st.lifeMax) * 5);
    return { ehp: st.lifeMax * shield / Math.max(0.05, taken * avoid) * sustain, red: red, res: res, taken: taken, avoid: avoid };
  }
  function evalHero(c, mode) {
    return withHero(c, function () {
      var st = statsOf(c), o = offense(c, st), d = defense(c, st), M = A.MODES[mode || A.mode];
      var dmg = Math.max(1, o.single * 0.6 + o.aoe * 0.4);
      var score = Math.pow(dmg, M.o) * Math.pow(Math.max(1, d.ehp), M.d) * (M.mf ? 1 + st.mf / 200 + st.gf / 1000 : 1);
      var low = ['resFire', 'resCold', 'resLight', 'resPoison'].filter(function (k) { return st[k] < 0; }).length;
      score *= Math.pow(0.97, low);
      return { st: st, off: o, def: d, dmg: dmg, score: score };
    });
  }
  A.evaluate = evalHero;

  // ---- 裝備：從身上、背包、倉庫找最好的一套 ----
  function usable(it, c) {
    return it && it.slot && !it.pending && !it.potion && !it.elixir && it.rune == null && (it.req || 1) <= c.lvl;
  }
  function slotsFor(it) { return it.slot === 'ring1' ? ['ring1', 'ring2'] : [it.slot]; }
  A.bestGear = function (h, mode, opt) {
    var c = clone(h), pool = [];
    // keepKind：武器只挑職業本來的類型 (近戰 / 遠程 / 法杖)
    var wcat = function (it) { var W = S.WEAPONS[it.kind] || {}; return W.ranged ? 'r' : W.caster ? 'c' : 'm'; };
    var want = opt && opt.keepKind && S.CLASSES[h.cls] ? wcat({ kind: S.CLASSES[h.cls].weapon }) : null;
    var ok = function (it) { return usable(it, c) && (!want || it.slot !== 'weapon' || wcat(it) === want); };
    S.SLOT_KEYS.forEach(function (s) { if (h.equip[s]) pool.push({ it: h.equip[s], src: 'equip' }); });
    h.inv.forEach(function (it) { if (ok(it)) pool.push({ it: it, src: 'inv' }); });
    (opt && opt.noStash ? [] : h.stash || []).forEach(function (it) { if (ok(it)) pool.push({ it: it, src: 'stash' }); });
    var base = evalHero(c, mode).score;
    // 先單件替換比一比，每個部位只留前 10 名
    var cand = {};
    S.SLOT_KEYS.forEach(function (s) { cand[s] = [null]; });
    var scored = {};
    pool.forEach(function (p) {
      slotsFor(p.it).forEach(function (s) {
        var t = clone(h); t.equip[s] = p.it; if (s === 'ring2' && t.equip.ring1 === p.it) return; if (s === 'ring1' && t.equip.ring2 === p.it) return;
        (scored[s] = scored[s] || []).push({ p: p, v: evalHero(t, mode).score });
      });
    });
    Object.keys(scored).forEach(function (s) { scored[s].sort(function (a, b) { return b.v - a.v; }); cand[s] = cand[s].concat(scored[s].slice(0, 10).map(function (x) { return x.p; })); });
    // 逐部位輪流換，直到沒有進步 (套裝、符文之語、流派的加成都會一起算進去)
    // 從兩個起點各爬一次 (身上這套、每部位單換最好的那件拼成的一套)，取分數高的，比較不會卡在局部最好
    function climb(cur) {
      var best = evalHero(cur, mode).score;
      for (var pass = 0; pass < 5; pass++) {
        var improved = false;
        S.SLOT_KEYS.forEach(function (s) {
          cand[s].forEach(function (p) {
            var it = p ? p.it : null;
            if (it === cur.equip[s]) return;
            if (it && S.SLOT_KEYS.some(function (o) { return o !== s && cur.equip[o] === it; })) return;
            if (!it && !cur.equip[s]) return;
            var t = clone(cur); t.equip[s] = it;
            var v = evalHero(t, mode).score;
            if (v > best * 1.0005) { best = v; cur = t; improved = true; }
          });
        });
        if (!improved) break;
      }
      return { cur: cur, best: best };
    }
    var seed = clone(h);
    S.SLOT_KEYS.forEach(function (s) {
      var top = (scored[s] || []).filter(function (x) { return !S.SLOT_KEYS.some(function (o) { return o !== s && seed.equip[o] === x.p.it; }); })[0];
      if (top) seed.equip[s] = top.p.it;
    });
    // 第三個起點：每部位挑價值最高的 (套裝、符文之語常常要一起穿才看得出好)
    var seed3 = clone(h);
    S.SLOT_KEYS.forEach(function (s) {
      var best3 = null, bv3 = -1;
      cand[s].forEach(function (p) { if (!p) return; var v = S.itemValue(p.it); if (v > bv3 && !S.SLOT_KEYS.some(function (o) { return o !== s && seed3.equip[o] === p.it; })) { bv3 = v; best3 = p.it; } });
      if (best3) seed3.equip[s] = best3;
    });
    var R = climb(clone(h));
    [seed, seed3].forEach(function (sd) { var r = climb(sd); if (r.best > R.best * 1.0005) R = r; });
    var cur = R.cur, best = R.best;
    var srcOf = function (it) { return pool.filter(function (p) { return p.it === it; })[0] || { src: 'equip' }; };
    var changes = S.SLOT_KEYS.filter(function (s) { return cur.equip[s] !== h.equip[s]; }).map(function (s) {
      return { slot: s, from: h.equip[s] || null, to: cur.equip[s] || null, src: cur.equip[s] ? srcOf(cur.equip[s]).src : null };
    });
    return { hero: cur, changes: changes, gain: best / base - 1, before: evalHero(clone(h), mode), after: evalHero(cur, mode) };
  };
  // 套用建議：新裝備從背包 / 倉庫拿出來，換下來的放回背包 (滿了放倉庫)
  A.applyGear = function (plan) {
    var h = G.hero, api = G.api, moved = 0;
    plan.changes.forEach(function (ch) {
      var old = h.equip[ch.slot], nw = ch.to;
      if (nw) {
        var i = h.inv.indexOf(nw), j = (h.stash || []).indexOf(nw);
        if (i >= 0) h.inv.splice(i, 1); else if (j >= 0) h.stash.splice(j, 1);
        else if (!S.SLOT_KEYS.some(function (o) { return h.equip[o] === nw; })) return;
        S.SLOT_KEYS.forEach(function (o) { if (o !== ch.slot && h.equip[o] === nw) h.equip[o] = null; });
      }
      h.equip[ch.slot] = nw || null;
      if (!nw) delete h.equip[ch.slot];
      if (old && !S.SLOT_KEYS.some(function (o) { return h.equip[o] === old; })) {
        if (!api.putItem(h.inv, old, api.INV_MAX)) api.putItem(h.stash, old, api.STASH_MAX);
      }
      moved++;
    });
    return moved;
  };

  // ---- 以後的目標：每個部位最值得追的詞綴 ----
  function affixOk(on, slot) {
    var parts = on.split(/\s+/);
    return parts.some(function (p) {
      if (S.SLOTS[p]) return p === slot;
      return p.split('').some(function (ch) {
        return (ch === 'w' && slot === 'weapon') || (ch === 'j' && (slot === 'amulet' || slot === 'ring1')) ||
               (ch === 'a' && ['offhand', 'helm', 'armor', 'gloves', 'boots', 'belt'].indexOf(slot) >= 0);
      });
    });
  }
  function tierAt(def, ilvl) {
    var t = null; def.tiers.forEach(function (x) { if (x[1] <= ilvl) t = x; });
    return t;
  }
  A.wishlist = function (h, mode) {
    var c = clone(h), ilvl = h.lvl + 10, base = evalHero(c, mode).score, out = [];
    S.SLOT_KEYS.forEach(function (slot) {
      if (slot === 'ring2') return;
      var cur = h.equip[slot] || { slot: slot, aff: [], def: 0 }, rows = { pre: [], mid: [], suf: [] };
      [['pre', S.PREFIXES], ['mid', S.INFIXES], ['suf', S.SUFFIXES]].forEach(function (P) {
        Object.keys(P[1]).forEach(function (k) {
          var D = P[1][k], t = tierAt(D, ilvl);
          if (!t || !affixOk(D.on, slot) || k === 'mf' && !A.MODES[mode || A.mode].mf || k === 'gf' || k === 'xpPct') return;
          var v = (t[2] + t[3]) / 2, a = { k: D.k || k, v: v };
          if (D.cls) a.cls = h.cls;
          var x = clone(h); x.equip[slot] = Object.assign({}, cur, { aff: (cur.aff || []).concat([a]) });
          var g = evalHero(x, mode).score / base - 1;
          if (g > 0.002) rows[P[0]].push({ k: D.k || k, v: v, cls: a.cls, name: t[0] || (D.cls ? S.CLASSES[h.cls].name + '技能' : ''), gain: g });
        });
        rows[P[0]].sort(function (a, b) { return b.gain - a.gain; });
      });
      var pre = rows.pre.slice(0, 3), suf = rows.suf.slice(0, 3).concat(rows.mid.slice(0, 2));
      out.push({ slot: slot, cur: h.equip[slot] || null, pre: pre, suf: suf, pot: pre.concat(suf).reduce(function (s, r) { return s + r.gain; }, 0) });
    });
    out.sort(function (a, b) { return b.pot - a.pot; });
    return out;
  };
  // 符文之語：用現在身上那件的底材，換成這個符文之語會變多強；也列出缺哪些符石
  A.runewords = function (h, mode) {
    if (!S.RUNEWORDS) return [];
    var base = evalHero(clone(h), mode).score, own = {}, res = [];
    (h.inv || []).concat(h.stash || []).forEach(function (it) { if (it.rune != null) own[it.rune] = (own[it.rune] || 0) + (it.n || 1); });
    var W0 = h.equip.weapon, WK = W0 && S.WEAPONS[W0.kind] || {};
    S.RUNEWORDS.forEach(function (W) {
      if (W.lvl > h.lvl + 12) return;
      var slot = /armor|helm|offhand/.test(W.type) ? W.type : 'weapon';
      if (slot === 'weapon' && ((W.type === 'ranged' && !WK.ranged) || (W.type === 'caster' && !WK.caster) || (W.type === 'melee' && (WK.ranged || WK.caster)))) return;
      var cur = h.equip[slot] || { slot: slot, def: 0, aff: [] }, ilvl = Math.max(W.lvl, h.lvl), cap = S.Legend.cap;
      var aff = W.runes.map(function (r) { var R0 = S.RUNES[r], s = slot === 'weapon' ? R0.w : R0.a; return { k: s.k, v: s.v }; })
        .concat(W.stats.map(function (s) { return { k: s[0], v: s[0] === 'skillsAll' ? Math.max(1, Math.round(cap(s[0], ilvl) * s[1])) : cap(s[0], ilvl) * s[1] }; }));
      var it = { slot: slot, kind: cur.kind, dmg: cur.dmg, spd: cur.spd, ranged: cur.ranged, def: cur.def, block: cur.block, aff: aff, q: 'runeword' };
      var x = clone(h); x.equip[slot] = it;
      var g = evalHero(x, mode).score / base - 1;
      var need = {}, miss = [];
      W.runes.forEach(function (r) { need[r] = (need[r] || 0) + 1; });
      Object.keys(need).forEach(function (r) { var m = need[r] - (own[r] || 0); if (m > 0) miss.push(S.RUNES[r].name + (m > 1 ? '×' + m : '')); });
      res.push({ W: W, slot: slot, gain: g, miss: miss });
    });
    res.sort(function (a, b) { return b.gain - a.gain; });
    return res.slice(0, 4);
  };

  // ---- 技能點：一步一步模擬升級，每一點都選讓分數漲最多的 ----
  function learnable(c, id) {
    var sk = S.SKILLS[id];
    return c.lvl >= sk.req && (c.skills[id] || 0) < S.SKILL_MAX && (!sk.pre || c.skills[sk.pre]);
  }
  A.planSkills = function (h, levels, mode) {
    var c = clone(h), ids = S.CLASS_SKILLS[h.cls], steps = [];
    var pts = h.skillPts, lvl = h.lvl, endLvl = h.lvl + levels;
    var deps = {};
    ids.forEach(function (id) { var p = S.SKILLS[id].pre; if (p) (deps[p] = deps[p] || []).push(id); });
    // 沒有攻擊技能的話，先決定主力 (不然每一點的價值都一樣)
    while (lvl <= endLvl) {
      while (pts > 0) {
        c.skillPts = pts;
        var base = evalHero(c, mode).score, best = null, bv = -1;
        ids.forEach(function (id) {
          if (!learnable(c, id)) return;
          c.skills[id] = (c.skills[id] || 0) + 1;
          var v = evalHero(c, mode).score / base - 1;
          // 前置技能：算上它解鎖的下一個技能的一半價值
          (deps[id] || []).forEach(function (d) {
            if (c.skills[d] || c.lvl < S.SKILLS[d].req) return;
            c.skills[d] = 1; v = Math.max(v, (evalHero(c, mode).score / base - 1) / 2); delete c.skills[d];
          });
          c.skills[id]--; if (!c.skills[id]) delete c.skills[id];
          if (v > bv) { bv = v; best = id; }
        });
        if (!best) break;
        c.skills[best] = (c.skills[best] || 0) + 1;
        if (S.SKILLS[best].type === 'aura' && !c.aura) c.aura = best;
        if (S.SKILLS[best].type === 'aura' && c.aura !== best) {
          var a0 = c.aura; var s1 = evalHero(c, mode).score; c.aura = best; if (evalHero(c, mode).score < s1) c.aura = a0;
        }
        steps.push({ lvl: lvl, id: best, gain: bv, to: c.skills[best] });
        pts--;
      }
      lvl++; c.lvl = lvl; pts += S.SKILL_PER_LVL;
      if (lvl > endLvl) break;
    }
    c.lvl = h.lvl;
    return { hero: c, steps: steps };
  };
  // ---- 屬性點：每 5 點選最划算的一項 ----
  A.planStats = function (h, levels, mode) {
    var c = clone(h), total = h.statPts + levels * 5, add = [0, 0, 0, 0];
    for (var n = 0; n < total; n += 5) {
      var chunk = Math.min(5, total - n), base = evalHero(c, mode).score, best = 0, bv = -1;
      for (var i = 0; i < 4; i++) { c.attr[i] += chunk; var v = evalHero(c, mode).score; c.attr[i] -= chunk; if (v > bv) { bv = v; best = i; } }
      c.attr[best] += chunk; add[best] += chunk;
    }
    return { add: add, total: total };
  };

  // ---- 報告 ----
  var ATTR = ['力量', '敏捷', '體力', '精力'];
  function fmt(n) { return n >= 10000 ? (n / 10000).toFixed(1) + ' 萬' : Math.round(n).toLocaleString(); }
  function pct(g) { return (g >= 0 ? '+' : '') + (g * 100).toFixed(g < 0.1 ? 1 : 0) + '%'; }
  function skName(id) { return id ? S.SKILLS[id].name : '普通攻擊'; }
  function itName(it) { return it ? S.itemName(it) : '（空）'; }
  A.SRC = { equip: '身上', inv: '背包', stash: '倉庫' };

  A.analyze = function (h, mode) {
    mode = mode || A.mode;
    var t0 = Date.now();
    var now = evalHero(clone(h), mode), gear = A.bestGear(h, mode);
    var wish = A.wishlist(gear.hero, mode), rws = A.runewords(gear.hero, mode);
    var lv = Math.max(5, Math.min(10, 60 - h.lvl));
    var sp = A.planSkills(gear.hero, lv, mode), stp = A.planStats(gear.hero, lv, mode);
    var far = A.planSkills(gear.hero, 30, mode);
    var R = { mode: mode, at: Date.now(), lvl: h.lvl, now: now, gear: gear, wish: wish, rws: rws, sp: sp, stp: stp, far: far, levels: lv, ms: Date.now() - t0 };
    R.text = A.report(h, R);
    return R;
  };

  function summarizeSteps(steps) {
    var groups = [], cur = null;
    steps.forEach(function (s) {
      if (!cur || cur.lvl !== s.lvl) { cur = { lvl: s.lvl, ids: {} }; groups.push(cur); }
      cur.ids[s.id] = (cur.ids[s.id] || 0) + 1;
    });
    return groups.map(function (g) { return (g.lvl === steps[0].lvl ? '現在' : g.lvl + ' 級') + '：' + Object.keys(g.ids).map(function (id) { return skName(id) + ' +' + g.ids[id]; }).join('、'); });
  }
  function treeTotals(h, c) {
    var C = S.CLASSES[h.cls], t = {};
    S.CLASS_SKILLS[h.cls].forEach(function (id) { var n = c.skills[id] || 0; if (n) t[S.SKILLS[id].tree] = (t[S.SKILLS[id].tree] || 0) + n; });
    return Object.keys(t).sort(function (a, b) { return t[b] - t[a]; }).map(function (k) { return C.trees[k] + ' ' + t[k]; });
  }
  function stylesOf(c) {
    return (S.STYLES[c.cls] || []).map(function (sy) { var tr = S.styleTier(c, sy); return tr ? sy.name + '（' + S.STYLE_REQ[tr - 1].name + '）' : null; }).filter(Boolean);
  }

  A.report = function (h, R) {
    var L = [], n = R.now, g = R.gear, st = n.st, C = S.CLASSES[h.cls];
    L.push('【配裝顧問】' + h.name + '　' + C.name + ' ' + h.lvl + ' 級　' + S.DIFFS[h.diff].name + '　目標：' + A.MODES[R.mode].name);
    L.push('');
    L.push('■ 現況');
    L.push('主力技能：' + skName(n.off.main.id) + (n.off.main.lv ? '（' + n.off.main.lv + ' 級）' : '') + '，單體每秒約 ' + fmt(n.off.single) + '，群體約 ' + fmt(n.off.aoe));
    if (n.off.pets) L.push('召喚物每秒約 ' + fmt(n.off.pets));
    L.push('生命 ' + st.lifeMax + '，防禦減傷 ' + Math.round(n.def.red * 100) + '%，平均抗性 ' + Math.round(n.def.res) + '%，格擋 ' + st.block + '% / 閃避 ' + st.dodge + '%');
    L.push('等效生命約 ' + fmt(n.def.ehp));
    var warn = [];
    ['Fire', 'Cold', 'Light', 'Poison'].forEach(function (e, i) { if (st['res' + e] < 30) warn.push(['火焰', '冰冷', '閃電', '毒素'][i] + '抗性只有 ' + st['res' + e] + '%'); });
    if (n.off.main.mpps && n.off.main.mpps > st.manaMax / 6) warn.push('主力技能每秒耗魔 ' + n.off.main.mpps.toFixed(1) + '，法力上限 ' + st.manaMax + '，連續施放撐不久，建議加精力、吸魔或回魔');
    if (st.leech < 1 && n.off.main.kind !== 'summon' && /melee|spin|shot|dash/.test(n.off.main.kind)) warn.push('沒有生命吸取，打久了要靠喝水');
    if (warn.length) L.push('注意：' + warn.join('；'));
    var others = n.off.list.filter(function (r) { return r.id !== n.off.main.id; }).sort(function (a, b) { return b.dps - a.dps; }).slice(0, 3);
    if (others.length) L.push('其他攻擊技能：' + others.map(function (r) { return skName(r.id) + ' ' + fmt(r.dps); }).join('、'));
    L.push('');
    L.push('■ 現在最好的配裝（從身上、背包、倉庫挑）');
    if (!g.changes.length) L.push('現在穿的就是最好的組合。');
    else {
      g.changes.forEach(function (ch) { L.push(S.SLOTS[ch.slot] + '：' + itName(ch.from) + ' → ' + itName(ch.to) + (ch.src && ch.src !== 'equip' ? '（在' + A.SRC[ch.src] + '）' : '')); });
      L.push('換完：輸出 ' + pct(g.after.dmg / n.dmg - 1) + '，等效生命 ' + pct(g.after.def.ehp / n.def.ehp - 1) + '，綜合 ' + pct(g.gain));
    }
    L.push('');
    L.push('■ 以後要追的裝備（物品等級 ' + (h.lvl + 10) + ' 以內，越上面越值得）');
    R.wish.slice(0, 6).forEach(function (w) {
      var a = w.pre.concat(w.suf).sort(function (x, y) { return y.gain - x.gain; }).slice(0, 4);
      if (!a.length) return;
      L.push(S.SLOTS[w.slot] + '：' + a.map(function (r) { return S.statLine(r.k, Math.round(r.v * 10) / 10, r) + '（' + pct(r.gain) + '）'; }).join('、'));
    });
    if (R.rws.length) {
      L.push('值得做的符文之語：');
      R.rws.slice(0, 3).forEach(function (r) {
        L.push('　' + r.W.name + '（' + S.RW_TYPES[r.W.type] + ' ' + r.W.n + ' 孔，需求 ' + r.W.lvl + ' 級）『' + r.W.runes.map(function (x) { return S.RUNES[x].name; }).join('・') + '』' + pct(r.gain) +
               (r.miss.length ? '，還缺 ' + r.miss.join('、') : '，符石都有了！'));
      });
    }
    L.push('');
    L.push('■ 技能點（接下來 ' + R.levels + ' 級，共 ' + R.sp.steps.length + ' 點）');
    if (!R.sp.steps.length) L.push('目前沒有可以學的技能。');
    summarizeSteps(R.sp.steps).slice(0, 8).forEach(function (s) { L.push(s); });
    L.push('');
    L.push('■ 屬性點（' + R.stp.total + ' 點）：' + R.stp.add.map(function (v, i) { return v ? ATTR[i] + ' +' + v : null; }).filter(Boolean).join('、'));
    L.push('');
    var f = R.far.hero, fe = evalHero(Object.assign(clone(f), { lvl: h.lvl + 30 }), R.mode);
    L.push('■ 長期走向（到 ' + (h.lvl + 30) + ' 級）');
    L.push('主力：' + skName(fe.off.main.id) + '；技能樹：' + treeTotals(h, f).slice(0, 4).join('、'));
    var sy = stylesOf(f);
    if (sy.length) L.push('會開啟的流派：' + sy.join('、'));
    return L.join('\n');
  };

  // ---- AI 白話說明 (WebLLM)：只能根據上面算好的數字 ----
  A.askAI = function (R) {
    var LLM = S.LLM;
    if (!LLM || !LLM.engine || LLM.state !== 'ready') return Promise.reject(new Error('AI 還沒準備好：請先在上方「AI 暗金」開啟 WebLLM 並等模型載入完成'));
    if (LLM.busy) return Promise.reject(new Error('AI 正在設計暗金裝備，等一下再試'));
    LLM.busy = true;
    var sys = '你是 ARPG《霸王之路・魔域》的配裝教練。下面是遊戲程式用真實公式算出來的分析，數字都正確。' +
              '請用繁體中文，寫 250～450 字給玩家的建議：先一句話總結這個角色現在的強弱，再說「現在馬上做什麼」（換哪些裝備、點哪些技能、屬性），' +
              '最後說「接下來要追求什麼」（詞綴、符文之語、流派）。只能引用分析裡的數字和名稱，不要編新的裝備、技能或數字。用條列，口氣像朋友。';
    return LLM.engine.chat.completions.create({
      messages: [{ role: 'system', content: sys }, { role: 'user', content: R.text }], temperature: 0.6, max_tokens: 700
    }).then(function (r) { LLM.busy = false; return (r.choices[0].message.content || '').trim(); },
            function (e) { LLM.busy = false; throw e; });
  };

  // ---- 存成「計畫」：自動練功可以照著點技能、點屬性、換裝 ----
  A.makePlan = function (h, R) {
    var add = R.stp.add, tot = add.reduce(function (a, b) { return a + b; }, 0) || 1;
    return { mode: R.mode, from: h.lvl, until: h.lvl + 30,
             order: R.far.steps.map(function (s) { return [s.id, s.to]; }),
             aura: R.far.hero.aura || null, stat: add.map(function (v) { return v / tot; }), spent: [0, 0, 0, 0] };
  };
  A.planNote = function (h) {
    var id = h.auto && h.auto.plan; if (!id) return null;
    return A.notes(h).filter(function (n) { return String(n.id) === String(id) && n.plan; })[0] || null;
  };
  // 計畫用完了 (超過 30 級)：用同一個模式重算，寫回同一則筆記
  A.renewPlan = function (h, n) {
    var R = A.analyze(h, n.plan.mode);
    n.plan = A.makePlan(h, R); n.body = R.text; n.lvl = h.lvl; n.at = Date.now();
    n.title = n.title.replace(/（[^（]*級[^）]*）$/, '') + '（' + h.lvl + ' 級・' + A.MODES[R.mode].name + '）';
    G.msg('自動練功：筆記「' + n.title + '」的計畫用完了，已經重算到 ' + n.plan.until + ' 級', '#a0e0ff');
    return n.plan;
  };

  // ---- 筆記本 (存在角色存檔裡) ----
  A.notes = function (h) { return (h.notes = h.notes || []); };
  A.addNote = function (h, title, body, kind) {
    var n = { id: S.newId(), at: Date.now(), lvl: h.lvl, title: title, body: body, memo: '', pin: false, kind: kind || 'user' };
    A.notes(h).unshift(n);
    if (h.notes.length > 60) { var keep = h.notes.filter(function (x) { return x.pin; }), rest = h.notes.filter(function (x) { return !x.pin; }); h.notes = keep.concat(rest).slice(0, 60); }
    return n;
  };
})(window.Sango);

/* ---- 畫面：配裝顧問、筆記本 ---- */
(function (S) {
  'use strict';
  var G = S.G, A = S.Advisor;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function textHtml(t) {
    return t.split('\n').map(function (l) {
      if (!l) return '<div class="gap"></div>';
      if (/^■/.test(l)) return '<h3>' + esc(l.slice(1).trim()) + '</h3>';
      if (/^【/.test(l)) return '<div class="adv-title">' + esc(l) + '</div>';
      return '<div>' + esc(l).replace(/(\+[\d.]+%)/g, '<b class="up">$1</b>').replace(/(注意：)/, '<b class="warn">$1</b>') + '</div>';
    }).join('');
  }
  function date(t) { var d = new Date(t); return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }

  A.panel = function (h) {
    var R = A.last && A.last.hero === h && A.last.mode === A.mode && A.last.R;
    var html = '<h2>配裝顧問　<small>用遊戲的傷害、防禦公式實際計算</small></h2><div class="adv-bar">';
    Object.keys(A.MODES).forEach(function (k) { html += '<button data-advmode="' + k + '"' + (A.mode === k ? ' class="on"' : '') + '>' + A.MODES[k].name + '</button>'; });
    html += '<span class="sp"></span><button data-adv="run">重新分析</button></div>';
    if (S.Expert) html += S.Expert.panel();
    if (!R) return html + '<p class="hint" id="adv-wait">分析中…（會試遍背包和倉庫的每件裝備，模擬接下來每一個技能點）</p>';
    html += '<div class="adv-act">';
    if (R.gear.changes.length) html += '<button data-adv="apply">一鍵換上建議配裝（' + R.gear.changes.length + ' 件）</button>';
    var nowSteps = R.sp.steps.filter(function (s) { return s.lvl === h.lvl; });
    if (h.skillPts && nowSteps.length) html += '<button data-adv="learn">照建議點技能（' + nowSteps.length + ' 點）</button>';
    if (h.statPts >= 1) html += '<button data-adv="stats">照建議點屬性（' + h.statPts + ' 點）</button>';
    html += '<button data-adv="save">存到筆記本</button><button data-adv="ai">' + (A.aiBusy ? 'AI 撰寫中…' : '請 AI 白話說明') + '</button></div>';
    if (A.aiErr) html += '<p class="tt-bad">' + esc(A.aiErr) + '</p>';
    if (A.aiText && A.last.R === R) html += '<div class="adv-ai"><h3>AI 教練說</h3>' + textHtml(A.aiText) + '</div>';
    html += '<div class="adv-body">' + textHtml(R.text) + '</div><p class="hint">算了 ' + R.ms + ' 毫秒。特效、觸發效果、怪物的特殊詞綴沒有算進分數；分數＝輸出與等效生命的加權。</p>';
    return html;
  };
  A.run = function (h, done) {
    if (A.running) { A.again = { h: h, done: done }; return; }    // 算到一半又改了東西：算完再重算一次
    A.running = true;
    setTimeout(function () {
      try { var R = A.analyze(h, A.mode); A.last = { hero: h, mode: A.mode, R: R }; A.aiText = ''; A.aiErr = ''; }
      finally { A.running = false; }
      if (A.again) { var a = A.again; A.again = null; A.last = null; A.run(a.h, a.done); return; }
      if (done) done();
    }, 30);
  };
  A.click = function (d, h, refresh) {
    if (d.advmode) { A.mode = d.advmode; A.run(h, refresh); refresh(); return; }
    var R = A.last && A.last.R;
    if (d.adv === 'run') { A.last = null; A.run(h, refresh); refresh(); return; }
    var X = S.Expert;
    if (X && d.adv === 'ask') { var qe = document.getElementById('adv-q'); X.send(h, qe ? qe.value : X.draft, refresh); return; }
    if (X && d.adv === 'askex') { X.draft = d.q; X.send(h, d.q, refresh); return; }
    if (X && d.adv === 'asksave') {
      var m = X.chat[X.chat.length - 1]; if (!m) return;
      A.addNote(h, '問專家：' + m.q.slice(0, 24), '■ 問題\n' + m.q + '\n\n■ ' + (m.by === 'ai' ? 'AI 專家' : '程式') + '的回答\n' + m.a, 'advice');
      G.save(); G.msg('已存到筆記本（N 打開）', '#80e080'); return;
    }
    if (!R) return;
    if (d.adv === 'apply') { var n = A.applyGear(R.gear); G.msg('換上了 ' + n + ' 件建議的裝備', '#80e080'); S.sound('equip'); G.refresh(); G.save(); A.last = null; A.run(h, refresh); }
    if (d.adv === 'learn') {
      var n2 = 0;
      R.sp.steps.forEach(function (s) { if (s.lvl === h.lvl && h.skillPts > 0 && S.canLearn(h, s.id)) { var first = !h.skills[s.id]; h.skills[s.id] = (h.skills[s.id] || 0) + 1; h.skillPts--; n2++;
        var sk = S.SKILLS[s.id]; if (first && sk.type !== 'passive' && h.bar.indexOf(s.id) < 0 && h.bar.indexOf(null) >= 0) h.bar[h.bar.indexOf(null)] = s.id; } });
      G.msg('照建議點了 ' + n2 + ' 個技能點', '#80e080'); G.refresh(); G.save(); A.last = null; A.run(h, refresh);
    }
    if (d.adv === 'stats') {
      var tot = R.stp.add.reduce(function (a, b) { return a + b; }, 0) || 1, pts = Math.floor(h.statPts), give = R.stp.add.map(function (v) { return Math.floor(pts * v / tot); });
      var rest = pts - give.reduce(function (a, b) { return a + b; }, 0), bi = R.stp.add.indexOf(Math.max.apply(null, R.stp.add)); give[bi] += rest;
      give.forEach(function (v, i) { h.attr[i] += v; }); h.statPts -= pts;
      G.msg('屬性點：' + give.map(function (v, i) { return v ? ['力量', '敏捷', '體力', '精力'][i] + ' +' + v : ''; }).filter(Boolean).join('、'), '#80e080'); G.refresh(); G.save(); A.last = null; A.run(h, refresh);
    }
    if (d.adv === 'save') {
      var nn = A.addNote(h, '配裝建議（' + h.lvl + ' 級・' + A.MODES[R.mode].name + '）', R.text + (A.aiText ? '\n\n■ AI 教練說\n' + A.aiText : ''), 'advice');
      nn.plan = A.makePlan(h, R);
      G.save(); G.msg('已存到筆記本（N 打開）；可以在筆記本或自動練功面板指定自動練功照這套走', '#80e080');
    }
    if (d.adv === 'ai' && !A.aiBusy) {
      A.aiBusy = true; A.aiErr = '';
      A.askAI(R).then(function (t) { A.aiText = t; A.aiBusy = false; refresh(); }, function (e) { A.aiErr = String(e && e.message || e); A.aiBusy = false; refresh(); });
    }
    refresh();
  };

  A.notesPanel = function (h) {
    var list = A.notes(h).slice().sort(function (a, b) { return (b.pin ? 1 : 0) - (a.pin ? 1 : 0) || b.at - a.at; });
    var html = '<h2>筆記本　<small>' + esc(h.name) + ' 專用，跟著存檔走</small></h2><div class="adv-act"><button data-note="new">新增筆記</button><button data-note="advice">打開配裝顧問</button></div>';
    if (!list.length) html += '<p class="hint">還沒有筆記。在配裝顧問按「存到筆記本」，或自己新增一則。</p>';
    list.forEach(function (n) {
      html += '<div class="note' + (n.pin ? ' pin' : '') + '"><div class="nh"><button class="star" data-note="pin" data-id="' + n.id + '" title="釘選">' + (n.pin ? '★' : '☆') + '</button>' +
              '<input data-nf="title" data-id="' + n.id + '" value="' + esc(n.title) + '" maxlength="40"><small>' + date(n.at) + '・' + n.lvl + ' 級</small>' +
              '<button class="small" data-note="del" data-id="' + n.id + '">刪除</button></div>';
      if (n.plan) {
        var using = h.auto && String(h.auto.plan) === String(n.id);
        html += '<div class="note-plan' + (using ? ' on' : '') + '">' + (using ? '✔ 自動練功正在照這套配裝走' : '自動練功可以照這套走') +
                '（' + A.MODES[n.plan.mode].name + '・技能點規劃到 ' + n.plan.until + ' 級，用完會自動重算）' +
                '<button class="small" data-note="useplan" data-id="' + n.id + '">' + (using ? '取消' : '自動練功用這套') + '</button></div>';
      }
      if (n.kind === 'advice') html += '<details' + (n.pin ? ' open' : '') + '><summary>建議內容</summary><div class="adv-body">' + textHtml(n.body) + '</div></details>';
      else html += '<textarea data-nf="body" data-id="' + n.id + '" rows="4" placeholder="寫點什麼…">' + esc(n.body) + '</textarea>';
      html += '<textarea class="memo" data-nf="memo" data-id="' + n.id + '" rows="2" placeholder="我的註記（例如：已經換好、等撿到某符石再做）">' + esc(n.memo) + '</textarea></div>';
    });
    return html;
  };
  A.noteClick = function (d, h, refresh, open) {
    var notes = A.notes(h), n = notes.filter(function (x) { return x.id === d.id; })[0];
    if (d.note === 'new') { A.addNote(h, '筆記 ' + (notes.length + 1), '', 'user'); G.save(); }
    else if (d.note === 'advice') { open('advisor'); return; }
    else if (d.note === 'pin' && n) { n.pin = !n.pin; G.save(); }
    else if (d.note === 'useplan' && n) {
      var c = S.Auto.cfg(); c.plan = String(c.plan) === String(n.id) ? '' : n.id;
      G.msg(c.plan ? '自動練功改照「' + n.title + '」配裝' : '自動練功改回內建的配裝方式', '#80e080'); G.save();
    }
    else if (d.note === 'del' && n) { if (!confirm('刪除「' + n.title + '」？')) return; h.notes = notes.filter(function (x) { return x !== n; }); G.save(); }
    refresh();
  };
  var saveT = null;
  A.noteInput = function (el, h) {
    var n = A.notes(h).filter(function (x) { return x.id === el.dataset.id; })[0];
    if (!n) return;
    n[el.dataset.nf] = el.value;
    clearTimeout(saveT); saveT = setTimeout(function () { G.save(); }, 600);
  };
})(window.Sango);

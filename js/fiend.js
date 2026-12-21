/*
 * 煉獄魔能：煉獄魔物 (隨機事件) 與煉獄難度的菁英、首領，會帶著誇張的特殊能力。
 * 能力 = 觸發時機 × 動作 × 威力 / 次數；平常由程式隨機組合，有開「AI 暗金」(WebLLM) 時改由 AI 設計名字與組合。
 * 動作都是怪物對英雄做的事：隕石雨、彈幕、黑洞、換位、分身、分裂、時光倒流、偷金幣、鏡盾、炸彈標記…
 */
(function (S) {
  'use strict';
  var G = S.G;
  var F = S.Fiend = {};
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function irnd(a, b) { return Math.floor(rnd(a, b + 1)); }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function d2(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
  function pk(e, mul, elem) { var o = {}; o[elem || e.elem || 'fire'] = Math.max(1, e.dmg * mul); return o; }
  function col(elem) { return S.ELEM_COLOR[elem] || '#ff6020'; }
  function free(L, x, y) { return !L.solid(x, y); }
  var timers = [];      // 延遲動作 [{t, fn}]
  function later(t, fn) { timers.push({ t: t, fn: fn }); }

  // ======================= 動作 =======================
  // p: 威力倍率 (1–3)，n: 次數
  var A = F.ACTS = {
    meteor: { name: '隕石雨', text: function (p, n) { return '在你身邊砸下 ' + n + ' 顆隕石'; }, act: function (e, p, n) {
      var me = G.me;
      for (var i = 0; i < n; i++) (function (i) {
        var x = me.x + rnd(-2.5, 2.5) * (i ? 1 : 0), y = me.y + rnd(-2.5, 2.5) * (i ? 1 : 0);
        S.areaAt(x, y, { r: 1.4, side: 1, src: e, delay: 0.8 + i * 0.18, color: '#ff6020', fire: 1, pkFn: function () { return pk(e, 1.3 * p, 'fire'); }, o: { proc: 1 } });
      })(i);
    } },
    bullet: { name: '彈幕', text: function (p, n) { return '朝四面八方射出 ' + n * 8 + ' 發魔彈'; }, act: function (e, p, n) {
      var el = e.elem || 'fire';
      for (var w = 0; w < n; w++) later(w * 0.35, function (w) { return function () {
        if (e.dead) return;
        for (var k = 0; k < 8; k++) { var a = k / 8 * 6.283 + w * 0.39; S.shoot(e, e.x + Math.cos(a), e.y + Math.sin(a), { packetFn: function () { return pk(e, 0.55 * p, el); }, o: { proc: 1 }, color: col(el), speed: 6, life: 2.4 }); }
      }; }(w));
    } },
    blackhole: { name: '黑洞', text: function () { return '把你吸到牠身邊'; }, act: function (e, p) {
      var me = G.me, L = G.L, dx = e.x - me.x, dy = e.y - me.y, d = Math.hypot(dx, dy) || 1;
      for (var s = 0.9; s > 0; s -= 0.1) { var nx = me.x + dx * s - dx / d * 0.9, ny = me.y + dy * s - dy / d * 0.9; if (free(L, nx, ny) && L.los(me.x, me.y, nx, ny)) { S.fx({ kind: 'line', x: me.x, y: me.y, x2: nx, y2: ny, color: '#a040ff', dur: 0.4 }); me.x = nx; me.y = ny; me.path = null; break; } }
      S.fx({ kind: 'ring', x: e.x, y: e.y, r: 2.5, color: '#6020a0', dur: 0.6, fill: 1 });
    } },
    swap: { name: '乾坤挪移', text: function () { return '跟你交換位置'; }, act: function (e) {
      var me = G.me, x = me.x, y = me.y; me.x = e.x; me.y = e.y; e.x = x; e.y = y; me.path = null;
      S.fx({ kind: 'line', x: me.x, y: me.y, x2: e.x, y2: e.y, color: '#c080ff', dur: 0.4 });
    } },
    blink: { name: '鬼影閃', text: function (p, n) { return '瞬間移動到你背後連砍 ' + n + ' 刀'; }, act: function (e, p, n) {
      var me = G.me, L = G.L, a = Math.random() * 6.283, x = me.x + Math.cos(a) * 1.1, y = me.y + Math.sin(a) * 1.1;
      if (!free(L, x, y)) return;
      S.fx({ kind: 'line', x: e.x, y: e.y, x2: x, y2: y, color: '#ff40a0', dur: 0.25 }); e.x = x; e.y = y;
      for (var i = 0; i < n; i++) later(0.15 * i, function () { if (!e.dead && d2(e, G.me) < 2) S.hit(e, G.me, pk(e, 0.7 * p, 'phys'), { proc: 1 }); });
    } },
    clone: { name: '分身', text: function (p, n) { return '召出 ' + n + ' 個幻影分身'; }, act: function (e, p, n) {
      var L = G.L;
      for (var i = 0; i < n; i++) {
        var m = S.spawnMonster(L, e.type, e.x + rnd(-1.5, 1.5), e.y + rnd(-1.5, 1.5), { mlvl: e.lvl });
        if (L.solid(m.x, m.y)) { m.x = e.x; m.y = e.y; }
        m.name = '幻影・' + e.name; m.pal = e.pal; m.scale = e.scale; m.maxHp = m.hp = Math.round(e.maxHp * 0.12); m.dmg = e.dmg * 0.5; m.xp = 0; m.awake = true; m.illusion = 1; m.inferno = e.inferno ? 1 : 0;
      }
      S.fx({ kind: 'ring', x: e.x, y: e.y, r: 2, color: '#e0a0ff', dur: 0.5 });
    } },
    split: { name: '分裂', text: function (p, n) { return '分裂成 ' + n + ' 隻小的'; }, act: function (e, p, n) {
      var L = G.L;
      for (var i = 0; i < n; i++) {
        var m = S.spawnMonster(L, e.type, e.x + rnd(-1, 1), e.y + rnd(-1, 1), { mlvl: e.lvl });
        if (L.solid(m.x, m.y)) { m.x = e.x; m.y = e.y; }
        m.name = '分裂的' + e.name.replace(/^分裂的/, ''); m.pal = e.pal; m.scale = (e.scale || 1) * 0.75; m.maxHp = m.hp = Math.round(e.maxHp * 0.25); m.dmg = e.dmg * 0.6; m.xp = e.xp * 0.2; m.awake = true; m.inferno = e.inferno ? 1 : 0;
      }
    } },
    rewind: { name: '時光倒流', text: function () { return '血量倒回 4 秒前'; }, act: function (e) {
      var h = (e.fd.hist || [])[0]; if (h && h > e.hp) { e.hp = Math.min(e.maxHp, h); S.text(e, '時光倒流', '#80c0ff', true); S.fx({ kind: 'ring', x: e.x, y: e.y, r: 1.5, color: '#80c0ff', dur: 0.6 }); }
    } },
    heal: { name: '血祭', text: function (p) { return '回復 ' + Math.round(25 * p) + '% 生命'; }, act: function (e, p) { e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.25 * p); S.text(e, '血祭', '#ff4060', true); } },
    grow: { name: '巨化', text: function (p) { return '身體變大，傷害 +' + Math.round(30 * p) + '%'; }, act: function (e, p) {
      if ((e.scale || 1) > 3.2) return; e.scale = (e.scale || 1) * 1.18; e.dmg *= 1 + 0.3 * p; e.maxHp = Math.round(e.maxHp * 1.15); e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.15); S.text(e, '巨化！', '#ff8040', true);
    } },
    stun: { name: '時停', text: function (p) { return '讓你定住 ' + (1 + 0.3 * p).toFixed(1) + ' 秒'; }, act: function (e, p) {
      if (d2(e, G.me) > 9) return; S.addBuff(G.me, { kind: 'stun', t: 1 + 0.3 * p }); S.text(G.me, '時間停止', '#80c0ff', true);
    } },
    freeze: { name: '寒獄', text: function () { return '讓你大幅緩速 4 秒'; }, act: function (e) {
      if (d2(e, G.me) > 9) return; S.addBuff(G.me, { kind: 'chill', t: 4, v: 60 }); S.fx({ kind: 'ring', x: G.me.x, y: G.me.y, r: 1.5, color: '#80d8ff', dur: 0.5, fill: 1 });
    } },
    bomb: { name: '死亡標記', text: function (p) { return '在你身上放炸彈，3 秒後在原地爆炸'; }, act: function (e, p) {
      var me = G.me; S.text(me, '死亡標記！', '#ff4040', true);
      later(1.5, function () { S.areaAt(me.x, me.y, { r: 2.6, side: 1, src: e, delay: 1.5, color: '#ff2020', fire: 1, pkFn: function () { return pk(e, 3 * p, 'fire'); }, o: { proc: 1 } }); });
    } },
    quake: { name: '地裂', text: function (p, n) { return '一路裂開 ' + n + ' 道地火衝向你'; }, act: function (e, p, n) {
      var me = G.me, dx = me.x - e.x, dy = me.y - e.y, d = Math.hypot(dx, dy) || 1;
      for (var i = 1; i <= n * 3; i++) (function (i) { var x = e.x + dx / d * i * 0.9, y = e.y + dy / d * i * 0.9; if (G.L.solid(x, y)) return;
        S.areaAt(x, y, { r: 0.9, side: 1, src: e, delay: 0.15 * i, color: '#ff8020', fire: 1, pkFn: function () { return pk(e, 0.9 * p, 'fire'); }, o: { proc: 1 } }); })(i);
    } },
    chain: { name: '連鎖雷霆', text: function (p, n) { return '連續 ' + n + ' 道閃電打你'; }, act: function (e, p, n) {
      for (var i = 0; i < n; i++) later(i * 0.22, function () { if (e.dead || d2(e, G.me) > 10) return; S.fx({ kind: 'line', x: e.x, y: e.y, x2: G.me.x, y2: G.me.y, color: '#fff060', dur: 0.2, bolt: 1 }); S.hit(e, G.me, pk(e, 0.6 * p, 'light'), { proc: 1 }); });
    } },
    orbit: { name: '環身火球', text: function (p, n) { return n + ' 顆火球繞著牠轉 8 秒'; }, act: function (e, p, n) { e.fd.orbit = { t: 8, n: n, p: p, a: 0, hitT: 0 }; } },
    rally: { name: '魔化號令', text: function () { return '附近怪物傷害、速度大增'; }, act: function (e) {
      G.L.ents.forEach(function (m) { if (m.kind === 'mon' && !m.dead && d2(m, e) < 7 && !m.rallied) { m.rallied = 1; m.dmg *= 1.6; m.speed *= 1.3; S.text(m, '魔化', '#ff6040'); } });
      S.fx({ kind: 'ring', x: e.x, y: e.y, r: 7, color: '#ff4020', dur: 0.6 });
    } },
    raise: { name: '亡者召還', text: function (p, n) { return '從地底叫出 ' + n + ' 隻煉獄小鬼'; }, act: function (e, p, n) {
      var L = G.L;
      for (var i = 0; i < n; i++) { var m = S.spawnMonster(L, pick(L.theme.mobs || [e.type]), e.x + rnd(-2, 2), e.y + rnd(-2, 2), { mlvl: e.lvl }); if (L.solid(m.x, m.y)) { m.x = e.x; m.y = e.y; } m.awake = true; if (S.makeInferno) S.makeInferno(L, m, false); m.fd = null; }
    } },
    gold: { name: '吞金', text: function () { return '打中你會偷走金幣，越吃越強'; }, act: function (e) {
      var h = G.hero, take = Math.min(h.gold, Math.round(e.lvl * 6 + h.gold * 0.02)); if (!take) return;
      h.gold -= take; e.fd.stolen = (e.fd.stolen || 0) + take; e.dmg *= 1.04; S.text(G.me, '-' + take + ' 金', '#f8d838');
    } },
    potion: { name: '偷藥', text: function () { return '偷走你一瓶藥水'; }, act: function (e) {
      var h = G.hero, k = h.pots.hp ? 'hp' : h.pots.mp ? 'mp' : null; if (!k) return; h.pots[k]--; e.fd.pots = (e.fd.pots || 0) + 1; S.text(G.me, '藥水被偷了！', '#ff8080');
    } },
    mirror: { name: '鏡盾', text: function () { return '4 秒內把你的傷害反彈回去'; }, act: function (e) { e.fd.mirrorT = 4; S.text(e, '鏡盾', '#c0e0ff', true); } },
    nova: { name: '煉獄新星', text: function (p) { return '炸出半徑 3.5 格的' + '火焰新星'; }, act: function (e, p) {
      S.fx({ kind: 'ring', x: e.x, y: e.y, r: 3.5, color: col(e.elem), dur: 0.4 });
      if (d2(e, G.me) < 3.5) S.hit(e, G.me, pk(e, 1.6 * p), { proc: 1 });
    } },
    vanish: { name: '隱身', text: function () { return '隱形 3 秒，期間不會受傷'; }, act: function (e) { e.fd.ghostT = 3; } }
  };
  var TRIG = F.TRIG = { tick: '每隔幾秒', struck: '受傷時', half: '血量剩一半時', death: '死亡時', attack: '攻擊你時', near: '你靠近時' };
  var GOOD_ON = {   // 每個動作適合的觸發
    meteor: ['tick', 'half', 'death'], bullet: ['tick', 'death', 'struck'], blackhole: ['tick', 'struck'], swap: ['struck', 'tick'], blink: ['tick', 'near'],
    clone: ['half', 'tick'], split: ['half', 'death'], rewind: ['half'], heal: ['half', 'tick'], grow: ['struck', 'tick', 'half'], stun: ['attack', 'tick'],
    freeze: ['attack', 'tick', 'near'], bomb: ['tick', 'death'], quake: ['tick', 'struck'], chain: ['tick', 'attack'], orbit: ['tick', 'near'],
    rally: ['tick', 'half'], raise: ['death', 'half', 'tick'], gold: ['attack'], potion: ['attack'], mirror: ['struck', 'tick'], nova: ['tick', 'struck', 'death'], vanish: ['struck', 'half']
  };
  F.GOOD_ON = GOOD_ON;

  // ======================= 產生 =======================
  var PRE = ['焚', '狂', '冥', '魔', '血', '雷', '噬', '絕', '鬼', '天', '邪', '獄'];
  var TITLE_A = ['不死的', '千面', '吞天', '貪婪的', '時空', '瘋狂', '萬劫', '無盡'];
  function clean(w) {
    var a = A[w.do] ? w.do : null; if (!a) return null;
    var on = TRIG[w.on] ? w.on : GOOD_ON[a][0];
    return { do: a, on: on, p: Math.max(0.5, Math.min(3, +w.power || +w.p || 1.5)), n: Math.max(1, Math.min(a === 'meteor' ? 12 : a === 'clone' || a === 'split' || a === 'raise' ? 5 : 6, Math.round(+w.count || +w.n || 3))),
             cd: Math.max(a === 'heal' || a === 'clone' || a === 'raise' ? 10 : 3, Math.min(20, +w.cd || 7)), chance: Math.max(5, Math.min(100, +w.chance || 25)), name: String(w.name || '').slice(0, 8) || null, t: 0 };
  }
  F.roll = function (e, k) {
    var keys = Object.keys(A), out = [], used = {};
    while (out.length < k) {
      var a = pick(keys); if (used[a]) continue; used[a] = 1;
      out.push(clean({ do: a, on: pick(GOOD_ON[a]), power: rnd(1, 2.4), count: irnd(2, 6), cd: irnd(5, 11), chance: irnd(15, 40) }));
    }
    out.forEach(function (w) { w.name = pick(PRE) + A[w.do].name; });
    return out;
  };
  F.give = function (e, k) {
    if (!e || e.dead || e.illusion) return;
    e.fd = { powers: F.roll(e, k), hist: [], histT: 0 };
    if (k >= 3 && Math.random() < 0.5) retitle(e, pick(TITLE_A));
    if (k >= 2) F.askAI(e, k);
  };
  // 稱號放在「煉獄・」後面 (怪名本身不變)
  function retitle(e, t) {
    var base = e.baseName || (e.baseName = e.name), m = /^(煉獄・)?(.*)$/.exec(base);
    e.name = (m[1] || '') + t + m[2];
  }
  F.powerText = function (w) { return (w.name || A[w.do].name) + '：' + TRIG[w.on] + (w.on === 'struck' || w.on === 'attack' ? '（' + w.chance + '%）' : w.on === 'tick' ? '（' + w.cd + ' 秒）' : '') + A[w.do].text(w.p, w.n); };

  // ---- AI 設計 (有開 WebLLM 而且閒著才用) ----
  var aiBusy = false;
  F.askAI = function (e, k) {
    var LLM = S.LLM;
    if (!LLM || LLM.state !== 'ready' || LLM.busy || aiBusy || !LLM.engine) return;
    aiBusy = true; LLM.busy = true;
    var acts = Object.keys(A).map(function (a) { return a + '=' + A[a].name + '（' + A[a].text(1.5, 3) + '）'; }).join('\n');
    var sys = '你是一個暗黑風格動作遊戲的魔王設計師。幫一隻煉獄怪物設計誇張、出人意料、甚至不平衡的特殊能力。只能用下面的動作 do 與觸發 on。\n動作：\n' + acts +
      '\n觸發 on：tick=每隔 cd 秒、struck=受傷時(chance%)、half=血量剩一半、death=死亡時、attack=攻擊英雄時(chance%)、near=英雄靠近時。\npower 是威力倍率 0.5~3，count 是次數 1~12。每個能力取一個 2~6 字的中文名字，再給怪物一個誇張的稱號。輸出 JSON。';
    var usr = '怪物：' + e.name + '（' + e.lvl + ' 級，元素：' + (S.ELEMS[e.elem] || '火焰') + '）。設計 ' + k + ' 個能力，彼此要有搭配（例如先黑洞吸過來再放新星）。';
    var schema = { type: 'object', properties: { title: { type: 'string' }, powers: { type: 'array', items: { type: 'object', properties: { name: { type: 'string' }, do: { type: 'string', enum: Object.keys(A) }, on: { type: 'string', enum: Object.keys(TRIG) }, power: { type: 'number' }, count: { type: 'integer' }, cd: { type: 'number' }, chance: { type: 'number' } }, required: ['name', 'do', 'on'] } } }, required: ['title', 'powers'] };
    var done = function () { aiBusy = false; LLM.busy = false; };
    LLM.engine.chat.completions.create({
      messages: [{ role: 'system', content: sys }, { role: 'user', content: usr }], temperature: 1.1, max_tokens: 500,
      response_format: { type: 'json_object', schema: JSON.stringify(schema) }
    }).then(function (r) {
      done();
      var s = r.choices[0].message.content || '', raw = JSON.parse(s.slice(s.indexOf('{'), s.lastIndexOf('}') + 1));
      var list = (raw.powers || []).map(clean).filter(Boolean).slice(0, 5);
      if (!list.length || e.dead || !e.fd) return;
      e.fd.powers = list; e.fd.ai = 1;
      if (raw.title) retitle(e, String(raw.title).slice(0, 8) + '・');
      G.msg('AI 為「' + e.name + '」設計了魔能：' + list.map(function (w) { return w.name || A[w.do].name; }).join('、'), '#ff8040');
    }, function () { done(); });
  };

  // ======================= 觸發 =======================
  function fire(e, on) {
    if (!e.fd || e.dead) return;
    e.fd.powers.forEach(function (w) {
      if (w.on !== on) return;
      if (on === 'struck' || on === 'attack') { if ((w.t || 0) > 0 || Math.random() * 100 > w.chance) return; w.t = 1.5; }
      if (on === 'half') { if (w.used) return; w.used = 1; }
      S.text(e, w.name || A[w.do].name, '#ff9040', true);
      try { A[w.do].act(e, w.p, w.n); } catch (err) { /* 地圖切換時可能找不到東西 */ }
    });
  }
  F.fire = fire;
  // 攻擊 / 受傷
  var _hit = S.hit;
  S.hit = function (src, t, pkt, o) {
    if (t && t.fd && t.fd.ghostT > 0) { S.text(t, '無形', '#a0a0c0'); return 0; }
    if (t && t.fd && t.fd.mirrorT > 0 && src === G.me) { var r = _hit(src, t, pkt, o); if (r > 0 && !(o && o.mirrored)) _hit(t, G.me, { magic: r * 0.6 }, { proc: 1, mirrored: 1 }); return r; }
    var res = _hit(src, t, pkt, o);
    if (o && o.proc) return res;
    if (src && src.fd && t === G.me && res > 0) fire(src, 'attack');
    if (t && t.fd && src === G.me && res > 0 && !t.dead) { fire(t, 'struck'); if (t.hp < t.maxHp * 0.5) fire(t, 'half'); }
    return res;
  };
  // 死亡
  if (S.Events) {
    var _kill = S.Events.onKill;
    S.Events.onKill = function (t) {
      if (_kill) _kill(t);
      if (t.fd) {
        fire(t, 'death');
        if (t.fd.stolen) { S.dropGold(G.L, t.x, t.y, t.fd.stolen * 2); S.text(t, '吐出 ' + t.fd.stolen * 2 + ' 金', '#f8d838'); }
        if (t.fd.pots) for (var i = 0; i < t.fd.pots; i++) S.dropItem(G.L, t.x, t.y, { id: S.newId(), potion: 'hp', aff: [], q: 'normal' });
      }
    };
  }
  // 每幀
  var _upd = G.update;
  G.update = function (dt) {
    _upd(dt);
    var L = G.L, me = G.me; if (!L || !me || L.town) { timers = []; return; }
    timers = timers.filter(function (x) { x.t -= dt; if (x.t <= 0) { try { x.fn(); } catch (err) { /* */ } return false; } return true; });
    L.ents.forEach(function (e) {
      if (!e.fd || e.dead || e.kind !== 'mon') return;
      var fd = e.fd;
      fd.histT -= dt; if (fd.histT <= 0) { fd.histT = 0.5; fd.hist.push(e.hp); if (fd.hist.length > 8) fd.hist.shift(); }
      if (fd.mirrorT > 0) fd.mirrorT -= dt;
      if (fd.ghostT > 0) fd.ghostT -= dt;
      if (fd.orbit) {
        var O = fd.orbit; O.t -= dt; O.a += dt * 3; O.hitT -= dt;
        for (var k = 0; k < O.n; k++) { var a = O.a + k / O.n * 6.283, ox = e.x + Math.cos(a) * 1.8, oy = e.y + Math.sin(a) * 1.8;
          if (Math.random() < 0.5) S.fx({ kind: 'ring', x: ox, y: oy, r: 0.25, color: '#ff7020', dur: 0.12, fill: 1 });
          if (O.hitT <= 0 && Math.hypot(ox - me.x, oy - me.y) < 0.7) { O.hitT = 0.4; S.hit(e, me, pk(e, 0.5 * O.p, 'fire'), { proc: 1 }); } }
        if (O.t <= 0) fd.orbit = null;
      }
      var dd = d2(e, me);
      if (!e.awake || dd > 13) return;
      fd.powers.forEach(function (w) {
        if (w.t > 0) w.t -= dt;
        if (w.on === 'tick' && w.t <= 0 && L.los(e.x, e.y, me.x, me.y)) { w.t = w.cd; fire1(e, w); }
        if (w.on === 'near' && w.t <= 0 && dd < 3) { w.t = w.cd; fire1(e, w); }
      });
    });
  };
  function fire1(e, w) { S.text(e, w.name || A[w.do].name, '#ff9040', true); try { A[w.do].act(e, w.p, w.n); } catch (err) { /* */ } }

  // ======================= 誰有魔能 =======================
  if (S.makeInferno) {
    var _mi = S.makeInferno;
    S.makeInferno = function (L, e, lord) { var r = _mi(L, e, lord); if (!e.illusion) F.give(e, lord ? irnd(3, 4) : Math.random() < 0.5 ? 1 : 0); return r; };
  }
  var _spawn = S.spawnMonster;
  S.spawnMonster = function (L, type, x, y, opts) {
    var e = _spawn(L, type, x, y, opts);
    opts = opts || {};
    if (opts.titan) return e;
    if (L.diff === 2 && !e.fd) {                      // 煉獄難度：首領 4、頭目 3、勇猛 1、一般怪 12% 一個
      var k = opts.boss ? 4 : opts.elite === 'unique' ? 3 : opts.elite === 'champion' ? (Math.random() < 0.5 ? 1 : 0) : Math.random() < 0.12 ? 1 : 0;
      if (k) F.give(e, k);
    } else if (L.diff === 1 && (opts.boss || opts.elite === 'unique') && Math.random() < 0.5) F.give(e, opts.boss ? 2 : 1);
    return e;
  };
  // ghost：隱身時畫成半透明
  F.alpha = function (e) { return e.fd && e.fd.ghostT > 0 ? 0.25 : 1; };
})(window.Sango);

/*
 * 主程式：選角 / 存檔、地圖切換 (城鎮 / 地城 / 傳送門 / 傳送點)、輸入、介面 (角色、背包、技能、商店、倉庫、傳送點)
 */
(function (S) {
  'use strict';
  var G = S.G, Rd = S.Render;
  var $ = function (id) { return document.getElementById(id); };
  var canvas = $('view');
  var INV_MAX = 200, STASH_MAX = 2000, STASH_PAGE = 80, SLOTS = 12;

  // ======================= 存檔 =======================
  function key(slot) { return 'abyss-slot-' + slot; }
  // 裝備需求等級最高 99 (舊存檔裡超過的，讀檔時壓回 99)
  function capReq(o) {
    if (!o || typeof o !== 'object') return o;
    if (Array.isArray(o)) { o.forEach(capReq); return o; }
    if (typeof o.req === 'number' && o.req > S.REQ_MAX && 'q' in o) o.req = S.REQ_MAX;
    if ('q' in o && (o.q === 'runeword' || o.q === 'set') && S.upgradeItem) S.upgradeItem(o);
    for (var k in o) if (o[k] && typeof o[k] === 'object') capReq(o[k]);
    return o;
  }
  // ---- 存檔放在 IndexedDB (空間比 localStorage 的 5MB 大很多；同一個網域的其他遊戲也不會互相擠)
  // 讀：開頭一次全部讀進記憶體，之後同步取用；寫：先改記憶體，再排進 IndexedDB。
  // IndexedDB 不能用 (舊瀏覽器、某些無痕模式) 時退回 localStorage。舊的 localStorage 存檔會自動搬過去並刪掉。
  var ST = { cache: {}, db: null, ok: false };
  var MINE = /^abyss-(slot-\d+|shared)$/;
  S.storeGet = function (k) {
    if (Object.prototype.hasOwnProperty.call(ST.cache, k)) return ST.cache[k];
    try { return localStorage.getItem(k); } catch (e) { return null; }
  };
  function idbDo(mode, fn) {
    return new Promise(function (res, rej) {
      var tx = ST.db.transaction('kv', mode), r = fn(tx.objectStore('kv'));
      tx.oncomplete = function () { res(r && r.result); }; tx.onerror = tx.onabort = function () { rej(tx.error); };
    });
  }
  S.storeSet = function (k, v) {
    if (!ST.ok) { localStorage.setItem(k, v); return; }          // 退回 localStorage：滿了會丟錯，交給呼叫的人
    ST.cache[k] = v;
    idbDo('readwrite', function (os) { return os.put(v, k); }).catch(function () { saveFail(); });
  };
  S.storeDel = function (k) {
    delete ST.cache[k]; ST.cache[k] = null;
    try { localStorage.removeItem(k); } catch (e) { /* */ }
    if (ST.ok) idbDo('readwrite', function (os) { return os.delete(k); }).catch(function () {});
  };
  S.storeKeys = function () {
    var out = Object.keys(ST.cache).filter(function (k) { return ST.cache[k] != null; });
    try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (MINE.test(k) && out.indexOf(k) < 0 && !(k in ST.cache)) out.push(k); } } catch (e) { /* */ }
    return out;
  };
  // 每個存檔用了多少空間 (KB)
  S.storeSize = function (k) { var v = S.storeGet(k); return v ? Math.round(v.length * 2 / 1024) : 0; };
  S.storeInit = function () {
    return new Promise(function (done) {
      var finish = function () { done(); };
      try {
        if (!window.indexedDB) return finish();
        var rq = indexedDB.open('abyss', 1);
        rq.onupgradeneeded = function () { rq.result.createObjectStore('kv'); };
        rq.onerror = rq.onblocked = finish;
        rq.onsuccess = function () {
          ST.db = rq.result;
          var keys, vals;
          idbDo('readonly', function (os) { keys = os.getAllKeys(); vals = os.getAll(); return null; }).then(function () {
            keys.result.forEach(function (k, i) { ST.cache[k] = vals.result[i]; });
            ST.ok = true;
            // 搬家：localStorage 裡的舊存檔 → IndexedDB，寫好了才刪
            var move = [];
            for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (MINE.test(k)) move.push(k); }
            return Promise.all(move.map(function (k) {
              var v = localStorage.getItem(k);
              if (ST.cache[k] != null) { localStorage.removeItem(k); return null; }
              ST.cache[k] = v;
              return idbDo('readwrite', function (os) { return os.put(v, k); }).then(function () { localStorage.removeItem(k); });
            }));
          }).then(function () {
            if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});   // 請瀏覽器不要自動清掉
            finish();
          }, function () { ST.ok = false; ST.cache = {}; finish(); });
        };
      } catch (e) { finish(); }
    });
  };
  S.loadSlot = function (slot) { try { return capReq(JSON.parse(S.storeGet(key(slot)))); } catch (e) { return null; } };
  // 共用寶箱：所有存檔共用，存在 localStorage 'abyss-shared'
  var SHARED_KEY = 'abyss-shared', SHARED_MAX = 1000;
  function sharedBox() {
    if (!G.shared) { try { G.shared = compact(capReq(JSON.parse(S.storeGet(SHARED_KEY)) || [])); } catch (e) { G.shared = []; } }
    return G.shared;
  }
  function SB() { return G.stashMode === 'shared' ? sharedBox() : G.hero.stash; }
  S.sharedBox = sharedBox;
  // ---- 堆疊：同一種符石、同一種稀有藥水疊成一格 (it.n = 數量) ----
  function stackKey(it) { return it.rune != null ? 'r' + it.rune : it.elixir ? 'e' + it.elixir : null; }
  function findStack(list, it) { var k = stackKey(it); if (k) for (var i = 0; i < list.length; i++) if (list[i] !== it && stackKey(list[i]) === k) return list[i]; return null; }
  function canPut(list, it, max) { return list.length < max || !!findStack(list, it); }
  // 放進清單 (能疊就疊)；放不下回傳 false
  function putItem(list, it, max) {
    var st = findStack(list, it);
    if (st) { st.n = (st.n || 1) + (it.n || 1); return true; }
    if (list.length >= max) return false;
    list.push(it); return true;
  }
  // 從第 i 格拿出一個 (一疊就拆一個出來)
  function takeOne(list, i) {
    var it = list[i];
    if ((it.n || 1) > 1) { it.n--; var one = JSON.parse(JSON.stringify(it)); one.n = 1; one.id = S.newId(); return one; }
    list.splice(i, 1); delete it.n; return it;
  }
  function compact(list) { var out = []; (list || []).forEach(function (it) { if (it) putItem(out, it, 1e9); }); return out; }
  S.stackKey = stackKey; S.putItem = putItem; S.canPut = canPut; S.takeOne = takeOne;
  var saveWarnT = -99;
  function saveFail() { if ((G.time || 0) - saveWarnT > 30) { saveWarnT = G.time || 0; if (G.msg) G.msg('存檔失敗：瀏覽器存檔空間不足' + (ST.ok ? '（請檢查磁碟空間）' : '，請清掉一些倉庫物品或刪除存檔'), '#ff8080'); } }
  G.save = function () {
    if (G.shared) { try { S.storeSet(SHARED_KEY, JSON.stringify(G.shared)); } catch (e) { saveFail(); } }
    if (!G.hero || G.slot == null) return;
    var h = G.hero, keep = h._st;
    delete h._st;
    try { S.storeSet(key(G.slot), JSON.stringify(h)); } catch (e) { saveFail(); }
    h._st = keep;
  };

  // ======================= 選角畫面 =======================
  function iconURL(sprite, pal, size) {
    var img = S.spriteImg(sprite, pal, 0, false);
    var c = document.createElement('canvas'); c.width = c.height = size || 48;
    var g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL();
  }
  function heroPal(cls) { return S.mergePal(S.SIDE_PALETTES[0], S.CLASSES[cls].pal); }

  function showTitle() {
    $('title').hidden = false; $('game').hidden = true;
    var h = '<div class="slots">';
    for (var i = 0; i < SLOTS; i++) {
      var d = S.loadSlot(i);
      h += '<div class="slot' + (d ? '' : ' free') + '"><i class="no">' + (i + 1) + '</i>';
      if (d) {
        h += '<img src="' + iconURL(S.CLASSES[d.cls].sprite, heroPal(d.cls)) + '"><div class="info"><b>' + esc(d.name) + '</b><br>' + S.CLASSES[d.cls].name + ' ' + d.lvl + ' 級　' +
             S.DIFFS[d.diff].name + '・最遠到 ' + areaName(d.wp[d.diff] || 1) + '<br><small class="sz">存檔 ' + S.storeSize(key(i)) + ' KB</small></div><div class="act"><button data-load="' + i + '">繼續</button><button class="small" data-del="' + i + '">刪除</button></div>';
      } else h += '<div class="info empty">空的存檔欄</div><div class="act"><button data-new="' + i + '">建立角色</button></div>';
      h += '</div>';
    }
    h += '</div><p class="hint storehint">' + (ST.ok ? '存檔放在瀏覽器的 IndexedDB（空間很大，不會跟其他網頁遊戲搶 5MB 的 localStorage）' : '存檔放在 localStorage（約 5MB，跟同網域的其他遊戲共用）') + '</p><div id="picker" hidden></div>';
    $('title-body').innerHTML = h;
  }
  function showPicker(slot) {
    var h = '<h2>選擇職業</h2><div class="classes">';
    S.CLASS_KEYS.forEach(function (k) {
      var C = S.CLASSES[k];
      h += '<button class="cls" data-cls="' + k + '"><img src="' + iconURL(C.sprite, heroPal(k), 64) + '"><b>' + C.name + '</b><small>' + C.desc +
           '</small>' + (S.CLASS_TRAITS[k] ? '<em class="trait">天性「' + S.CLASS_TRAITS[k].name + '」：' + S.CLASS_TRAITS[k].desc + '</em>' : '') + '<span>' + C.trees.slice(0, 6).join('・') + '…共 20 棵技能樹</span></button>';
    });
    h += '</div><label>名字 <input id="hero-name" maxlength="10" placeholder="（可留空）"></label>';
    var p = $('picker'); p.hidden = false; p.innerHTML = h; p.dataset.slot = slot;
    p.scrollIntoView({ behavior: 'smooth' });
  }
  $('title-body').addEventListener('click', function (ev) {
    var b = ev.target.closest('button');
    if (!b) return;
    if (b.dataset.load != null) startGame(+b.dataset.load, S.loadSlot(+b.dataset.load));
    else if (b.dataset.new != null) showPicker(+b.dataset.new);
    else if (b.dataset.del != null) {           // 刪除要問兩次，以免誤刪
      var di = +b.dataset.del, dd = S.loadSlot(di);
      var who = dd ? '「' + dd.name + '」（' + (S.CLASSES[dd.cls] ? S.CLASSES[dd.cls].name + ' ' : '') + dd.lvl + ' 級）' : '這個角色';
      if (confirm('確定要刪除存檔 ' + (di + 1) + '：' + who + '？') &&
          confirm('再確認一次：刪除後無法復原。\n真的要刪除 ' + who + ' 嗎？')) { S.storeDel(key(di)); showTitle(); }
    }
    else if (b.dataset.cls) {
      var slot = +$('picker').dataset.slot, name = ($('hero-name').value || '').trim();
      var hero = S.newHero(b.dataset.cls, name || S.CLASSES[b.dataset.cls].name);
      startGame(slot, hero);
    }
  });

  // ======================= 開始 / 地圖切換 =======================
  function startGame(slot, hero) {
    G.slot = slot; G.hero = hero; G.tree = 0; G.world = {}; if (S.Auto.on) S.Auto.toggle(false);
    fixHero(hero);
    if (S.Legend) S.Legend.reset();
    // 還沒鑑定完的暗金 (上次關掉時還在排隊)：重新鑑定
    if (S.Legend) hero.inv.concat(hero.stash).forEach(function (it) { if (it && it.pending) S.Legend.identify(it); });
    if (S.LLM && S.LLM.wanted()) S.LLM.start();
    G.stashPage = 0; G.stashFilter = 'all';
    $('title').hidden = true; $('game').hidden = false;
    G.me = new S.Ent({ kind: 'hero', side: 0, x: 0, y: 0, hp: 1, maxHp: 1, mp: 1, maxMp: 1, scale: 1, lvl: hero.lvl });
    G.town = S.makeTown();
    G.dungeon = null; G.portal = null;
    G.refresh();
    G.me.hp = G.me.maxHp; G.me.mp = G.me.maxMp;
    enter(G.town, G.town.start.x, G.town.start.y);
    Rd.resize(canvas);
    G.save();
    G.msg('歡迎，' + hero.name + '。走到傳送點（藍色石台）進入地城。按 H 看操作說明。', '#f0e0a0');
    renderAll();
  }
  function fixHero(h) {
    // 2026-12 職業特色改版：換掉的技能樹退回技能點
    if ((h.treeV || 1) < 2 && S.TREE_REWORK) {
      var idx = S.TREE_REWORK[h.cls] || [], back = 0;
      Object.keys(h.skills || {}).forEach(function (id) {
        var p = id.split('.');
        if (p[0] === h.cls && idx.indexOf(+p[1]) >= 0) { back += h.skills[id]; delete h.skills[id]; h.bar = (h.bar || []).map(function (b) { return b === id ? null : b; }); if (h.aura === id) h.aura = null; }
      });
      h.skillPts = (h.skillPts || 0) + back; h.treeV = 2;
      if (back) G.later && setTimeout(function () { G.msg && G.msg('職業特色改版：換掉的技能樹退回了 ' + back + ' 個技能點', '#f0d080'); }, 1500);
    }
    // 技能樹改版：不存在的技能退回技能點；技能點補到「每級 2 點」
    var spent = 0;
    Object.keys(h.skills || {}).forEach(function (id) { if (!S.SKILLS[id]) delete h.skills[id]; else spent += h.skills[id]; });
    var should = 2 + (h.lvl - 1) * S.SKILL_PER_LVL;
    if (spent + h.skillPts < should) h.skillPts = should - spent;
    h.bar = (h.bar || []).map(function (id) { return id && S.SKILLS[id] && h.skills[id] ? id : null; });
    if (h.aura && !S.SKILLS[h.aura]) h.aura = null;
    h.bar = h.bar || [null, null, null, null, null, null, null, null];
    h.pots = h.pots || { hp: 0, mp: 0 };
    h.wp = h.wp || [1, 0, 0];
    h.stash = compact(h.stash);
    h.inv = compact(h.inv);
    h.wwp = h.wwp || [[], [], []];
    // 傳送點改版：舊存檔「到過第 N 層」→ 啟動 N 以內的所有傳送點
    if (!h.wps) h.wps = h.wp.map(function (n) { return S.WP_AREAS.filter(function (f) { return f <= n; }).concat(n ? [1] : []).filter(function (f, i, a) { return a.indexOf(f) === i; }); });
  }
  var areaName = S.areaName;

  function enter(L, x, y) {
    var me = G.me, old = G.L;
    var minions = old ? old.ents.filter(function (e) { return e.kind === 'minion' && !e.dead; }) : [];
    if (old) old.ents = old.ents.filter(function (e) { return e !== me && e.kind !== 'minion' && e.kind !== 'trap'; });
    if (old) old.projs = [];
    G.L = L;
    me.x = x + 0.5; me.y = y + 0.5; me.path = null; me.dead = false;
    G.pending = null;
    L.ents = L.ents.filter(function (e) { return e !== me; });
    L.ents.push(me);
    minions.forEach(function (m) { m.x = me.x + (Math.random() - 0.5) * 2; m.y = me.y + (Math.random() - 0.5) * 2; if (L.solid(m.x, m.y)) { m.x = me.x; m.y = me.y; } m.path = null; L.ents.push(m); });
    L.flowT = 0;
    if (old && old.maze && !L.maze && G.hero) G.refresh();      // 離開死亡迷宮：抗性懲罰拿掉
    if (L.town) {
      L.objs = L.objs.filter(function (o) { return o.kind !== 'portal'; });
      if (G.portal) L.objs.push({ kind: 'portal', x: 18.5, y: 11.5, floor: G.portal.L.floor });
      G.save();
    }
    updateTopbar();
  }
  G.enter = enter;

  // 這次遊戲產生過的地圖 (同一個地區來回走是同一張圖)；換到別的地區就丟掉舊的
  G.world = {};
  function areaLevel(f, diff, fresh) {
    var A = S.AREAS[f], key = diff + ':' + A.act + ':' + (A.kind === 'out' ? 'out' : f);
    Object.keys(G.world).forEach(function (k) { if (k.split(':')[1] !== String(A.act) || k.split(':')[0] !== String(diff)) delete G.world[k]; });
    if (fresh || !G.world[key]) G.world[key] = S.makeArea(f, diff);
    return G.world[key];
  }
  // at: 'wp' 傳送點 / 'entry' 區域入口 / 'cave' 洞穴入口 / 'exit' 地下城出口 / {x,y}
  function goFloor(floor, diff, opts) {
    var h = G.hero;
    opts = opts || {};
    if (diff == null) diff = h.diff;
    h.diff = diff;
    var A = S.AREAS[floor], L = areaLevel(floor, diff, opts.fresh);
    G.dungeon = L;
    if (G.portal) G.portal = null;
    var pos = null, at = opts.at || 'wp';
    if (typeof at === 'object') pos = at;
    else if (L.outdoor && /^side/.test(at)) { var sd = L.objs.filter(function (o) { return o.kind === 'sidedoor' && o.to === +at.slice(4); })[0]; if (sd) pos = { x: sd.x, y: sd.y + 1.2 }; }
    else if (L.outdoor) pos = at === 'cave' ? L.caveAt : (at === 'wp' && L.wps[floor]) || L.entry[floor];
    else if (at === 'exit') { var ex = L.objs.filter(function (o) { return o.kind === 'exit'; })[0]; if (ex) pos = { x: ex.x - 1, y: ex.y }; }
    pos = pos || L.start;
    if (L.solid(pos.x, pos.y)) pos = L.start;
    if (L.outdoor) setZone(L, floor, true);
    enter(L, Math.floor(pos.x), Math.floor(pos.y));
    if (A.kind !== 'side') reachArea(floor);
    G.refresh();
    if (!L.outdoor) G.msg((diff ? S.DIFFS[diff].name + '・' : '') + A.name + (L.bossFloor ? '（首領）' : A.kind === 'side' ? '（' + S.SIDE_TYPES[A.side] + '・支線）' : ''), '#f0e0a0');
    G.save();
  }
  G.goFloor = goFloor;
  var _update = G.update;
  G.update = function (dt) { _update(dt); if (G.hero && G.L) trackZone(); };
  function reachArea(f) {
    var h = G.hero;
    h.wp[h.diff] = Math.max(h.wp[h.diff] || 0, f);
    h.best = Math.max(h.best || 0, f + h.diff * S.MAX_FLOOR);
  }
  // 野外：英雄走到哪一區，就換成那一區的名稱與怪物等級
  function setZone(L, f, quiet) {
    L.floor = f; L.mlvl = f + S.DIFFS[L.diff].mlvl; L.areaName = S.AREAS[f].name;
    if (G.hero && !quiet) { reachArea(f); updateTopbar(); }
    G.msg('進入 ' + (L.diff ? S.DIFFS[L.diff].name + '・' : '') + S.AREAS[f].name, '#f0e0a0');
  }
  function trackZone() {
    var L = G.L, me = G.me;
    if (!L || L.town || me.dead) return;
    if (L.zoneId) {
      var z = L.zoneId[Math.floor(me.y) * L.w + Math.floor(me.x)];
      if (z && L.zones[z] !== L.floor) setZone(L, L.zones[z]);
    }
    // 靠近傳送點就啟動
    L.objs.forEach(function (o) {
      if (o.kind !== 'waypoint' || !o.floor || Math.abs(o.x - me.x) > 2.5 || Math.abs(o.y - me.y) > 2.5) return;
      G.hero.wps = G.hero.wps || [[], [], []];
      var list = G.hero.wps[G.hero.diff] = G.hero.wps[G.hero.diff] || [];
      if (list.indexOf(o.floor) < 0) { list.push(o.floor); G.msg('啟動傳送點：' + areaName(o.floor), '#a0c8ff'); S.sound('shrine', me); G.save(); }
    });
  }

  G.onBossKilled = function (b) {
    var L = G.L, h = G.hero;
    if (L.maze && S.Maze) { S.Maze.onBoss(b); return; }
    G.msg('擊敗 ' + b.name + '！', '#f8d040');
    S.sound('win');
    if (L.floor >= S.MAX_FLOOR) {
      if (h.diff < S.DIFFS.length - 1) {
        h.wp[h.diff + 1] = Math.max(1, h.wp[h.diff + 1] || 0);
        h.wps[h.diff + 1] = h.wps[h.diff + 1] || []; if (h.wps[h.diff + 1].indexOf(1) < 0) h.wps[h.diff + 1].push(1);
        G.msg('通關' + S.DIFFS[h.diff].name + '難度！傳送點可以選擇「' + S.DIFFS[h.diff + 1].name + '」難度了。', '#f8d040');
      } else G.msg('你通關了煉獄難度，魔域已被平定！', '#f8d040');
      L.objs.push({ kind: 'portal', x: b.x, y: b.y, town: true });
    } else {
      L.objs.push({ kind: 'exit', x: Math.floor(b.x) + 0.5, y: Math.floor(b.y) + 0.5, to: L.floor + 1, next: 1 });
    }
    G.save();
  };

  G.onHeroDeath = function () {
    var h = G.hero, lost = Math.floor(h.gold * 0.1);
    h.gold -= lost;
    G.msg('你倒下了……失去 ' + lost + ' 金，回到營地。', '#ff6060');
    S.sound('lose');
    G.dead = 2;
    S.Auto.onDeath();
  };

  G.refresh = function () {
    var h = G.hero, me = G.me;
    me.buffs = me.buffs.filter(function (b) { return b.id !== 'aura'; });
    if (h.aura && (!S.slvl(h, h.aura) || !S.SKILLS[h.aura] || S.SKILLS[h.aura].cls !== h.cls)) h.aura = null;
    if (h.aura) {
      var sk = S.SKILLS[h.aura];
      S.heroStats(h);
      if (sk.stats) me.buffs.push({ id: 'aura', stats: S.buffVals(sk, S.slvl(h, h.aura)), t: 1e9 });
    }
    var hpR = me.maxHp > 1 ? me.hp / me.maxHp : 1, mpR = me.maxMp > 1 ? me.mp / me.maxMp : 1;
    G.st = S.heroStats(h, me);
    if (h.aura && S.SKILLS[h.aura].stats && G.st.auraPct) {
      me.buffs = me.buffs.filter(function (b) { return b.id !== 'aura'; });
      me.buffs.push({ id: 'aura', stats: S.buffVals(S.SKILLS[h.aura], S.slvl(h, h.aura), 1 + G.st.auraPct / 100), t: 1e9 });
      G.st = S.heroStats(h, me);
    }
    me.maxHp = G.st.lifeMax; me.maxMp = G.st.manaMax; me.lvl = h.lvl;
    me.hp = Math.min(me.maxHp, Math.max(me.dead ? 0 : 1, me.maxHp * hpR)); me.mp = Math.min(me.maxMp, me.maxMp * mpR);
    if (openPanel) renderPanel();
  };

  // ======================= 互動 =======================
  G.interact = function (o) {
    var h = G.hero, L = G.L, me = G.me;
    if (o.kind === 'waypoint') { open('wp'); return; }
    if (o.kind === 'mazegate') { open('maze'); return; }
    if (o.maze && S.Maze) { S.Maze.use(o); return; }
    if (o.kind === 'road') { S.Relief.travel(o); return; }
    if (o.kind === 'exit') { goFloor(o.to || L.floor + 1, null, { at: 'wp' }); return; }
    if (o.kind === 'sidedoor') { o.done = 1; goFloor(o.to, null, { at: 'start' }); return; }
    if (o.kind === 'up') { goFloor(o.to, null, { at: o.side ? 'side' + o.side : S.AREAS[o.to].kind === 'out' ? 'cave' : 'exit' }); return; }
    if (o.kind === 'portal') {
      if (o.town) { G.portal = L.town ? null : { L: L, x: o.x, y: o.y }; if (!L.town) { G.portal = null; L.objs = L.objs.filter(function (p) { return p !== o; }); } enter(G.town, G.town.start.x, G.town.start.y); return; }
      var P = G.portal;
      if (P) { G.portal = null; G.dungeon = P.L; P.L.objs = P.L.objs.filter(function (p) { return p.kind !== 'portal' || !p.town || p.x !== P.x; }); enter(P.L, Math.floor(P.x), Math.floor(P.y)); }
      return;
    }
    if (o.kind === 'chest') {
      if (o.open) return;
      o.open = true;
      S.sound('chest', me);
      var n = o.rare ? 3 : 1 + (Math.random() < 0.4 ? 1 : 0);
      for (var i = 0; i < n; i++) S.dropItem(L, o.x, o.y + 0.6, S.makeItem(L.mlvl, S.rollQuality(G.st.mf, o.rare ? 2.5 : 1.2), { cls: h.cls }));
      S.dropGold(L, o.x, o.y + 0.6, Math.round(L.mlvl * (5 + Math.random() * 10) * (1 + G.st.gf / 100)));
      if (S.makeRune && Math.random() < (o.rare ? 0.35 : 0.08)) S.dropItem(L, o.x, o.y + 0.6, S.makeRune(S.rollRune(L.mlvl)));
      if (Math.random() < 0.4) S.dropItem(L, o.x, o.y + 0.6, { id: S.newId(), potion: Math.random() < 0.6 ? 'hp' : 'mp', aff: [], q: 'normal' });
      return;
    }
    if (o.kind === 'shrine') {
      if (o.used) return;
      o.used = true;
      var sh = S.SHRINES[o.shrine];
      S.sound('shrine', me);
      G.msg(sh.name + '：' + sh.desc, sh.color);
      if (sh.refill) { me.hp = me.maxHp; me.mp = me.maxMp; }
      if (sh.loot) for (var j = 0; j < 3; j++) S.dropItem(L, o.x, o.y + 0.8, S.makeItem(L.mlvl, S.rollQuality(G.st.mf, 2), { cls: h.cls }));
      if (sh.buff) { S.addBuff(me, { id: 'shrine', name: sh.name, stats: sh.buff, t: sh.dur, max: sh.dur }); G.refresh(); }
      return;
    }
    if (o.kind === 'npc') {
      if (o.npc === 'shop') { if (!G.stock || G.stockLvl !== h.lvl) restock(); open('shop'); }
      else if (o.npc === 'stash') { G.stashMode = 'own'; open('stash'); }
      else if (o.npc === 'shared') { G.stashMode = 'shared'; G.shared = null; open('stash'); }
      else if (o.npc === 'smith') open('smith');
      else if (o.npc === 'gamble') open('gamble');
    }
  };
  G.pickup = function (g) {
    var L = G.L, h = G.hero;
    if (g.gold) { h.gold += g.gold; S.sound('coin', G.me); }
    else if (g.it.potion) h.pots[g.it.potion]++;
    else {
      if (!putItem(h.inv, g.it, INV_MAX)) { G.msg('背包已滿', '#ff8080'); return; }
      S.sound('equip', G.me);
    }
    L.items = L.items.filter(function (x) { return x !== g; });
    if (openPanel === 'inv') renderPanel();
  };

  function restock() {
    var h = G.hero, lv = Math.max(1, h.wp[h.diff] + S.DIFFS[h.diff].mlvl);
    G.stock = [];
    for (var i = 0; i < 12; i++) G.stock.push(S.makeItem(lv, Math.random() < 0.7 ? 'magic' : 'normal', { cls: h.cls, slot: i < 3 ? 'weapon' : undefined }));
    if (S.maxSockets) ['weapon', 'armor', 'helm', 'offhand'].forEach(function (slot) {   // 有孔的白色底材
      var b = S.makeItem(lv, 'normal', { cls: h.cls, slot: slot, plain: 1 }); b.sockets = 2 + Math.floor(Math.random() * (S.maxSockets(b) - 1)); b.runes = []; G.stock.push(b);
    });
    G.stockLvl = h.lvl;
  }
  function potPrice() { return 20 + G.hero.lvl * 4; }

  // ======================= 輸入 =======================
  var mouse = { x: 0, y: 0, down: false, right: false };
  function worldMouse() { var r = canvas.getBoundingClientRect(); return Rd.toWorld(mouse.x - r.left, mouse.y - r.top); }
  function findHover() {
    var L = G.L, w = worldMouse(), best = null, bd = 0.8;
    if (!L) return;
    L.ents.forEach(function (e) {
      if (e.dead || e.kind !== 'mon' || !e.awake && !L.seen[Math.floor(e.y) * L.w + Math.floor(e.x)]) return;
      var d = Math.hypot(e.x - w.x, e.y - 0.3 * (e.scale || 1) - w.y) / (e.scale || 1);
      if (d < bd) { bd = d; best = e; }
    });
    G.hover = best;
    G.hoverObj = null;
    if (!best) L.objs.forEach(function (o) { if (Math.abs(o.x - w.x) < 0.7 && Math.abs(o.y - 0.3 - w.y) < 0.9 && (L.town || L.seen[Math.floor(o.y) * L.w + Math.floor(o.x)])) G.hoverObj = o; });
    G.hoverItem = null;
    var r = canvas.getBoundingClientRect(), px = (mouse.x - r.left) * Rd.dpr, py = (mouse.y - r.top) * Rd.dpr;
    Rd.labels.forEach(function (lb) { if (px >= lb.x && px <= lb.x + lb.w && py >= lb.y && py <= lb.y + lb.h) G.hoverItem = lb.ref; });
    canvas.style.cursor = best ? 'crosshair' : (G.hoverObj || G.hoverItem) ? 'pointer' : 'default';
  }
  canvas.addEventListener('mousemove', function (ev) { mouse.x = ev.clientX; mouse.y = ev.clientY; });
  canvas.addEventListener('contextmenu', function (ev) { ev.preventDefault(); });
  canvas.addEventListener('mousedown', function (ev) {
    if (S.Auto.on) G.autoHold = 2;
    mouse.x = ev.clientX; mouse.y = ev.clientY;
    if (!G.me || G.me.dead) return;
    findHover();
    if (ev.button === 2) { mouse.right = true; castRight(); return; }
    if (ev.button !== 0) return;
    mouse.down = true; G.holding = true;
    leftClick(ev.shiftKey);
  });
  window.addEventListener('mouseup', function (ev) {
    if (ev.button === 0) { mouse.down = false; G.holding = false; if (G.pending && G.pending.keep) G.pending.keep = false; }
    if (ev.button === 2) mouse.right = false;
  });
  canvas.addEventListener('wheel', function (ev) {
    ev.preventDefault();
    Rd.zoom = Math.max(2, Math.min(5, Rd.zoom + (ev.deltaY < 0 ? 0.5 : -0.5)));
  }, { passive: false });

  function leftClick(inPlace) {
    var me = G.me, w = worldMouse();
    if (G.hoverItem) { G.pending = { item: G.hoverItem }; me.path = S.findPath(G.L, me.x, me.y, G.hoverItem.x, G.hoverItem.y); return; }
    if (G.hover) { G.pending = { target: G.hover, keep: true, melee: !G.st.ranged }; me.path = null; return; }
    if (inPlace) { S.attack(S.nearestEnemy(me, 0, 1.6), w.x, w.y); return; }
    if (G.hoverObj) { G.pending = { obj: G.hoverObj }; me.path = S.findPath(G.L, me.x, me.y, G.hoverObj.x, G.hoverObj.y + 0.6) || S.findPath(G.L, me.x, me.y, G.hoverObj.x, G.hoverObj.y); return; }
    G.pending = null;
    me.path = S.findPath(G.L, me.x, me.y, w.x, w.y);
  }
  function castSlot(i) {
    var id = G.hero.bar[i];
    if (!id || !G.me || G.me.dead) return;
    G.rightSlot = i;
    var w = worldMouse(), sk = S.SKILLS[id];
    findHover();
    var tgt = G.hover;
    if (sk.type === 'melee') {
      tgt = tgt || S.nearestEnemy(G.me, 0, 3, w.x, w.y);
      if (!tgt) return;
      G.pending = { id: id, target: tgt, keep: mouse.right };
      return;
    }
    var tx = tgt ? tgt.x : w.x, ty = tgt ? tgt.y : w.y;
    if (S.cast(id, tx, ty, tgt)) G.me.path = null;
  }
  function castRight() { if (G.rightSlot != null) castSlot(G.rightSlot); }

  window.addEventListener('keydown', function (ev) {
    if (!G.hero || $('game').hidden || /^(INPUT|TEXTAREA|SELECT)$/.test(ev.target.tagName)) return;
    var k = ev.key.toLowerCase();
    if (/^[1-8]$/.test(k)) {
      if (openPanel === 'skills' && G.hoverSkill) { assign(+k - 1, G.hoverSkill); return; }
      castSlot(+k - 1); return;
    }
    if (k === 'q') drink('hp');
    else if (k === 'e') drink('mp');
    else if (k === 'c') toggle('char');
    else if (k === 'i' || k === 'b') toggle('inv');
    else if (k === 'k' || k === 's' || k === 't') toggle('skills');
    else if (k === 'h') toggle('help');
    else if (k === 'tab' || k === 'm') { ev.preventDefault(); G.showMap = !G.showMap; }
    else if (k === 'r') townPortal();
    else if (k === 'a') S.Auto.toggle();
    else if (k === 'o') toggle('auto');
    else if (k === 'v') toggle('advisor');
    else if (k === 'n') toggle('notes');
    else if (k === 'p') toggle('para');
    else if (k === 'escape' || k === ' ') { if (openPanel) close(); else if (k === ' ') ev.preventDefault(); }
  });

  function drink(kind) {
    var h = G.hero, me = G.me;
    if (!h.pots[kind] || me.dead) return;
    h.pots[kind]--;
    if (kind === 'hp') { me.hp = Math.min(me.maxHp, me.hp + me.maxHp * 0.4); S.text(me, '+' + Math.round(me.maxHp * 0.4), '#ff8080'); }
    else { me.mp = Math.min(me.maxMp, me.mp + me.maxMp * 0.4); S.text(me, '+' + Math.round(me.maxMp * 0.4), '#8080ff'); }
    S.sound('heal', me);
  }
  function townPortal() {
    var L = G.L;
    if (!L || L.town) return;
    if (L.objs.some(function (o) { return o.kind === 'portal' && o.town; })) { G.msg('這裡已經有一個傳送門', '#a0c8ff'); return; }
    var o = { kind: 'portal', town: true, x: G.me.x, y: G.me.y - 1 };
    if (L.solid(o.x, o.y)) o.y = G.me.y;
    L.objs.push(o);
    S.sound('summon', G.me);
    G.msg('打開了回營地的傳送門', '#a0c8ff');
  }
  // 從地城走進傳送門：記下位置，營地也會出現回去的傳送門
  var _interact = G.interact;
  G.interact = function (o) {
    if (o.kind === 'portal' && o.town && !G.L.town) {
      G.portal = { L: G.L, x: o.x, y: o.y };
      G.L.objs = G.L.objs.filter(function (p) { return p !== o; });
      enter(G.town, G.town.start.x, G.town.start.y);
      return;
    }
    _interact(o);
  };

  // ======================= 面板 =======================
  var openPanel = null;
  function open(p) { openPanel = p; renderPanel(); }
  function close() { openPanel = null; $('panel').hidden = true; G.hoverSkill = null; hideTip(); }
  function toggle(p) { if (openPanel === p) close(); else open(p); }
  G.open = open;
  document.querySelectorAll('[data-panel]').forEach(function (b) { b.addEventListener('click', function () { toggle(b.dataset.panel); }); });
  $('btn-portal').addEventListener('click', townPortal);
  $('btn-map').addEventListener('click', function () { G.showMap = !G.showMap; });
  $('btn-sound').addEventListener('click', function () { S.Sound.cycle(); $('btn-sound').textContent = S.Sound.icon(); });
  $('btn-menu').addEventListener('click', function () { G.save(); G.hero = null; G.L = null; close(); showTitle(); });

  function renderPanel() {
    var p = $('panel'), h = G.hero;
    if (!openPanel || !h) return;
    p.hidden = false;
    var html = '<button class="x" data-close>✕</button>';
    if (openPanel === 'char') html += charPanel(h);
    else if (openPanel === 'inv') html += invPanel(h);
    else if (openPanel === 'skills') html += skillPanel(h);
    else if (openPanel === 'shop') html += shopPanel(h);
    else if (openPanel === 'stash') html += stashPanel(h);
    else if (openPanel === 'runes') html += runePanel(h);
    else if (openPanel === 'smith') html += smithPanel(h);
    else if (openPanel === 'gamble') html += gamblePanel(h);
    else if (openPanel === 'wp') html += wpPanel(h);
    else if (openPanel === 'help') html += helpPanel();
    else if (openPanel === 'auto') html += S.Auto.panel();
    else if (openPanel === 'ai') html += aiPanel();
    else if (openPanel === 'advisor') {
      var AV = S.Advisor;
      html += AV.panel(h);
      if (!(AV.last && AV.last.hero === h && AV.last.mode === AV.mode)) AV.run(h, function () { if (openPanel === 'advisor') renderPanel(); });
    }
    else if (openPanel === 'notes') html += S.Advisor.notesPanel(h);
    else if (openPanel === 'para') html += S.Para.panel(h);
    else if (openPanel === 'maze') html += S.Maze.panel(h);
    p.className = 'panel panel-' + openPanel;
    p.innerHTML = html;
  }

  function charPanel(h) {
    var st = G.st, C = S.CLASSES[h.cls], names = ['力量', '敏捷', '體力', '精力'], keys = ['str', 'dex', 'vit', 'ene'];
    var html = '<h2>' + esc(h.name) + '　<small>' + C.name + '　' + h.lvl + ' 級</small></h2>';
    var PP = S.Para.of(h);
    html += h.lvl >= 99 ? '<div class="xp">巔峰 ' + PP.lvl + ' 級　經驗 ' + PP.xp.toLocaleString() + ' / ' + S.Para.need().toLocaleString() + '</div>' : '<div class="xp">經驗 ' + h.xp + ' / ' + S.xpNeed(h.lvl) + '</div>';
    html += '<p><button data-para="open">巔峰等級（P）' + (PP.pts ? '　<b class="up">剩 ' + PP.pts + ' 點</b>' : '') + '</button></p>';
    html += '<table class="attr">';
    keys.forEach(function (k, i) {
      html += '<tr><td>' + names[i] + '</td><td><b>' + st[k] + '</b></td><td>' + (h.statPts ? '<button data-attr="' + i + '">+</button>' : '') + '</td></tr>';
    });
    html += '</table>' + (h.statPts ? '<p class="pts">剩餘能力點：' + h.statPts + '（Shift+點擊一次加 5 點）</p>' : '');
    var TRt = S.CLASS_TRAITS[h.cls]; if (TRt) html += '<p class="trait">天性「' + TRt.name + '」：' + TRt.desc + '</p>';
    html += '<p class="hint">' + (C.main === 'dex' ? '敏捷' : '力量') + '每點 +1% 武器傷害；體力每點 +3 生命；精力每點 +2 法力；敏捷每 4 點 +1 防禦。</p>';
    var rows = [
      ['生命', Math.round(G.me.hp) + ' / ' + st.lifeMax], ['法力', Math.round(G.me.mp) + ' / ' + st.manaMax],
      ['武器傷害', st.wmin + ' - ' + st.wmax + (st.ranged ? '（遠程）' : '')], ['攻擊速度', st.aps.toFixed(2) + ' 次/秒'],
      ['施法時間', st.castTime.toFixed(2) + ' 秒'], ['防禦', st.def], ['致命一擊', st.crit + '%'], ['格擋 / 閃避', st.block + '% / ' + st.dodge + '%'],
      ['火焰抗性', st.resFire + '%'], ['冰冷抗性', st.resCold + '%'], ['閃電抗性', st.resLight + '%'], ['毒素抗性', st.resPoison + '%'],
      ['移動速度', st.speed.toFixed(1) + ' 格/秒'], ['生命 / 法力吸取', st.leech + '% / ' + st.mleech + '%'], ['找到魔法物品', st.mf + '%'], ['金幣掉落', st.gf + '%']
    ];
    if (st.skillsAll || st.skillsCls) rows.push(['技能等級加成', '+' + (st.skillsAll + st.skillsCls)]);
    var RV = S.reviveInfo && S.reviveInfo(); if (RV && RV.pct > 0) rows.push(['涅槃復活', '回復 ' + RV.pct + '% 生命・冷卻 ' + RV.cd + ' 秒' + (RV.left ? '（還要 ' + RV.left + ' 秒）' : '（可用）')]);
    if (S.DIFFS[h.diff].res) rows.push(['難度抗性懲罰', S.DIFFS[h.diff].res + '%']);
    html += '<table class="stats">' + rows.map(function (r) { return '<tr><td>' + r[0] + '</td><td>' + r[1] + '</td></tr>'; }).join('') + '</table>';
    return html;
  }

  function itemCell(it, attrs) {
    var name = S.itemName(it);
    return '<div class="cell q-' + (it.potion ? 'pot' : it.q) + (G.hero.lvl < (it.req || 0) ? ' low' : '') + (G.runeSel && it.id === G.runeSel ? ' runesel' : '') + '" ' + attrs + ' style="border-color:' + S.itemColor(it) + '">' +
           '<img class="icon" src="' + S.itemIconURL(it) + '"><span>' + esc(name) + '</span>' + ((it.n || 1) > 1 ? '<b class="qty">×' + it.n + '</b>' : '') + '</div>';
  }

  // ---- 背包 / 倉庫：篩選、排序、多選 ----
  var VCAT = [['all', '全部種類'], ['weapon', '武器'], ['armor', '防具'], ['jewel', '首飾'], ['rune', '符石'], ['sock', '有孔裝備'], ['misc', '藥水・其他']];
  var VQ = [['all', '全部品質'], ['normal', '白色'], ['magic', '藍色'], ['rare', '黃色'], ['set', '套裝'], ['unique', '暗金'], ['runeword', '符文之語'], ['special', '特殊數值']];
  var VSORT = [['none', '原本順序'], ['q', '品質'], ['slot', '部位'], ['ilvl', '物品等級'], ['req', '需求等級'], ['val', '賣價'], ['name', '名稱']];
  var QR = { unique: 0, runeword: 0.5, set: 1, rare: 2, magic: 3, normal: 4 };
  function vf(kind) { G.vf = G.vf || {}; return G.vf[kind] || (G.vf[kind] = { cat: 'all', q: 'all', sort: 'none', cls: 'all' }); }
  function isGear(it) { return !it.potion && !it.elixir && it.rune == null; }
  function passCat(it, c) {
    if (c === 'all') return true;
    if (c === 'rune') return it.rune != null;
    if (c === 'misc') return !isGear(it) && it.rune == null;
    if (!isGear(it)) return false;
    if (c === 'weapon') return it.slot === 'weapon';
    if (c === 'jewel') return it.slot === 'amulet' || it.slot === 'ring1' || it.slot === 'ring2';
    if (c === 'armor') return ['helm', 'armor', 'gloves', 'boots', 'belt', 'offhand'].indexOf(it.slot) >= 0;
    if (c === 'sock') return !!it.sockets;
    return true;
  }
  function passQ(it, q) {
    if (q === 'all') return true;
    if (!isGear(it)) return false;
    if (q === 'special') return (it.lk || 0) >= 0.08 || !!it.godBase || (it.aff || []).some(function (a) { return a.god; });
    return it.q === q;
  }
  function sortKey(it, k) {
    if (k === 'q') return it.rune != null ? 6 + (29 - it.rune) / 100 : !isGear(it) ? 9 : QR[it.q] != null ? QR[it.q] - (it.lk || 0) / 10 : 5;
    if (k === 'slot') return !isGear(it) ? 99 : S.SLOT_KEYS.indexOf(it.slot === 'ring2' ? 'ring1' : it.slot);
    if (k === 'ilvl') return -(it.ilvl || it.lvl || 0);
    if (k === 'req') return -(it.req || 0);
    if (k === 'val') return -S.itemValue(it) * (it.n || 1);
    return 0;
  }
  function viewIdx(list, kind) {
    var F = vf(kind), idx = [];
    list.forEach(function (it, i) { if (it && passCat(it, F.cat) && passQ(it, F.q) && (!F.cls || F.cls === 'all' || S.classFit(it, F.cls))) idx.push(i); });
    if (F.sort === 'name') idx.sort(function (a, b) { return S.itemName(list[a]).localeCompare(S.itemName(list[b]), 'zh-Hant') || a - b; });
    else if (F.sort !== 'none') idx.sort(function (a, b) { return sortKey(list[a], F.sort) - sortKey(list[b], F.sort) || sortKey(list[a], 'q') - sortKey(list[b], 'q') || a - b; });
    return idx;
  }
  function viewPlain(kind) { var F = vf(kind); return F.cat === 'all' && F.q === 'all' && F.sort === 'none' && (!F.cls || F.cls === 'all'); }
  // 多選：用物品本身當 key (重畫後還在)
  function msel(kind) { G.msel = G.msel || {}; return G.msel[kind] || (G.msel[kind] = new Set()); }
  function mselOn() { return !!G.mselOn; }
  function selOpt(attr, opts, cur) { return '<select ' + attr + '>' + opts.map(function (o) { return '<option value="' + o[0] + '"' + (cur === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>'; }
  function viewBar(kind, list) {
    var F = vf(kind), set = msel(kind), n = 0, val = 0;
    list.forEach(function (it) { if (set.has(it)) { n++; val += S.itemValue(it) * (it.n || 1); } });
    var html = '<div class="viewbar">' + selOpt('data-vf="' + kind + ':cat"', VCAT, F.cat) + selOpt('data-vf="' + kind + ':q"', VQ, F.q) +
               selOpt('data-vf="' + kind + ':cls" title="只顯示這個職業適合的裝備"', [['all', '全部職業']].concat(S.CLASS_KEYS.map(function (c) { return [c, S.CLASSES[c].name + '的裝備' + (c === G.hero.cls ? '（目前）' : '')]; })), F.cls || 'all') + '<span>排序</span>' + selOpt('data-vf="' + kind + ':sort"', VSORT, F.sort) +
               '<button data-vsort="' + kind + '" title="照目前的排序方式真的把東西重新排好">整理</button>' +
               '<span class="sp"></span><button data-msel="mode"' + (mselOn() ? ' class="on"' : '') + '>' + (mselOn() ? '✔ 多選中' : '多選') + '</button></div>';
    if (mselOn()) {
      html += '<div class="viewbar msel"><span>已選 <b>' + n + '</b> 件' + (n ? '（值 ' + val + ' 金）' : '') + '</span>' +
              '<button data-msel="all:' + kind + '">全選（目前篩選）</button><button data-msel="none:' + kind + '">清除</button>';
      if (G.L.town) html += '<button data-msel="sell:' + kind + '"' + (n ? '' : ' disabled') + '>賣出選取</button>';
      if (openPanel === 'stash') html += kind === 'inv' ? '<button data-msel="put"' + (n ? '' : ' disabled') + '>存入倉庫</button>' : '<button data-msel="take"' + (n ? '' : ' disabled') + '>拿回背包</button>';
      html += '</div>';
    }
    return html;
  }
  function pickCell(list, i, kind, attrs) {
    var it = list[i];
    if (!mselOn()) return itemCell(it, attrs);
    return itemCell(it, 'data-pick="' + kind + ':' + i + '"').replace('class="cell', 'class="cell' + (msel(kind).has(it) ? ' picked' : ''));
  }
  function listOf(kind) { return kind === 'inv' ? G.hero.inv : SB(); }
  function mselAction(cmd) {
    var h = G.hero, p = cmd.split(':'), op = p[0], kind = p[1];
    if (op === 'mode') { G.mselOn = !G.mselOn; G.msel = {}; return; }
    if (op === 'all') { var L0 = listOf(kind), st = msel(kind); viewIdx(L0, kind).forEach(function (i) { st.add(L0[i]); }); return; }
    if (op === 'none') { msel(kind).clear(); return; }
    if (op === 'sell') {
      if (!G.L.town) return;
      var L1 = listOf(kind), s1 = msel(kind), gain = 0, nn = 0, keep = [];
      L1.forEach(function (it) { if (s1.has(it) && !it.pending) { gain += S.itemValue(it) * (it.n || 1); nn++; } else keep.push(it); });
      L1.length = 0; keep.forEach(function (it) { L1.push(it); });
      s1.clear(); h.gold += gain;
      if (nn) { S.sound('coin'); G.msg('賣掉 ' + nn + ' 件，得到 ' + gain + ' 金', '#f8d838'); }
      if (kind === 'stash' && G.stashMode === 'shared' && S.saveShared) S.saveShared();
      return;
    }
    if (op === 'put' || op === 'take') {
      var from = op === 'put' ? h.inv : SB(), to = op === 'put' ? SB() : h.inv, max = op === 'put' ? (G.stashMode === 'shared' ? SHARED_MAX : STASH_MAX) : INV_MAX;
      var s2 = msel(op === 'put' ? 'inv' : 'stash'), moved = 0, full = false, rest = [];
      from.forEach(function (it) {
        if (s2.has(it) && !full) { if (op === 'take' && G.stashMode === 'shared') it.id = S.newId(); if (putItem(to, it, max)) { moved++; return; } full = true; }
        rest.push(it);
      });
      from.length = 0; rest.forEach(function (it) { from.push(it); });
      s2.clear();
      G.msg((op === 'put' ? '存入 ' : '拿回 ') + moved + ' 件' + (full ? '（' + (op === 'put' ? '倉庫' : '背包') + '已滿）' : ''), full ? '#ff8080' : '#c8c8c8');
    }
  }
  function physSort(kind) {
    var L2 = listOf(kind), F = vf(kind), k = F.sort === 'none' ? 'q' : F.sort;
    var keep = F.sort; F.sort = k; var cat = F.cat, q = F.q; F.cat = 'all'; F.q = 'all';
    var order = viewIdx(L2, kind).map(function (i) { return L2[i]; });
    F.sort = 'none'; F.cat = cat; F.q = q;
    L2.length = 0; order.forEach(function (it) { L2.push(it); });
    if (keep === 'none') F.sort = 'none';
  }

  // ---- 符文鑲嵌台 ----
  function canSock(it) { return it && it.sockets && it.q === 'normal' && (it.runes || []).length < it.sockets; }
  function runeSrc() {   // 背包 + (在營地) 個人倉庫 的符石
    var h = G.hero, out = [];
    h.inv.forEach(function (it, i) { if (it.rune != null) out.push({ list: h.inv, i: i, it: it, ref: 'inv:' + i }); });
    if (G.L.town) h.stash.forEach(function (it, i) { if (it && it.rune != null) out.push({ list: h.stash, i: i, it: it, ref: 'own:' + i }); });
    return out;
  }
  function runeCount() { var c = {}; runeSrc().forEach(function (r) { c[r.it.rune] = (c[r.it.rune] || 0) + (r.it.n || 1); }); return c; }
  function rsItems() {
    var h = G.hero, out = [];
    S.SLOT_KEYS.forEach(function (s) { if (canSock(h.equip[s])) out.push({ it: h.equip[s], where: '身上' }); });
    h.inv.forEach(function (it) { if (canSock(it)) out.push({ it: it, where: '背包' }); });
    if (G.L.town) h.stash.forEach(function (it) { if (canSock(it)) out.push({ it: it, where: '倉庫' }); });
    return out;
  }
  function rwFits(it) {
    var cur = it.runes || [];
    return S.RUNEWORDS.filter(function (W) { return W.n === it.sockets && S.rwTypeOk(W.type, it) && cur.every(function (r, k) { return W.runes[k] === r; }); });
  }
  function runePanel(h) {
    var items = rsItems(), sel = G.rsItem;
    if (sel && !canSock(sel)) sel = null;
    if (!sel && items.length) sel = items[0].it;
    G.rsItem = sel;
    var html = '<h2>符文鑲嵌台　<small><button data-open="inv">← 回背包</button>' + (G.L.town ? '　（含個人倉庫裡的裝備和符石）' : '　（在營地時也會列出倉庫裡的）') + '</small></h2>' +
               '<p class="hint">左邊選一件有空孔的白色裝備，右邊點符石就鑲進去。中間列出這件裝備還能湊成的符文之語：符石都有的話，按「一鍵鑲完」照順序全部鑲好。鑲錯了可以找鐵匠敲掉。</p><div class="rsgrid"><div class="rscol"><h3>有空孔的裝備</h3><div class="bag rsbag">';
    if (!items.length) html += '<p>沒有可以鑲的裝備（要白色、有孔、孔沒滿）</p>';
    items.forEach(function (o, k) { html += itemCell(o.it, 'data-rsi="' + k + '"').replace('class="cell', 'class="cell' + (o.it === sel ? ' picked' : '')).replace('</div>', '<small class="where">' + o.where + '</small></div>'); });
    html += '</div></div><div class="rscol mid">';
    var cnt = runeCount();
    if (sel) {
      var cur = sel.runes || [];
      html += '<h3 style="color:' + S.itemColor(sel) + '">' + esc(S.itemName(sel)) + '</h3><div class="socks">';
      for (var k = 0; k < sel.sockets; k++) html += '<div class="sock' + (k < cur.length ? ' full' : '') + '">' + (k < cur.length ? S.RUNES[cur[k]].name : '空') + '</div>';
      html += '</div><h3>可以湊成的符文之語</h3><div class="rwlist">';
      var fits = rwFits(sel);
      if (!fits.length) html += '<p class="hint">這個順序已經湊不出任何符文之語了（只會是普通的鑲孔裝備）。</p>';
      fits.slice(0, 40).forEach(function (W) {
        var need = {}, ok = true, lvOk = true;
        W.runes.slice(cur.length).forEach(function (r) { need[r] = (need[r] || 0) + 1; if (S.RUNES[r].lvl > h.lvl) lvOk = false; });
        Object.keys(need).forEach(function (r) { if ((cnt[r] || 0) < need[r]) ok = false; });
        html += '<div class="rw' + (ok ? ' ok' : '') + '" data-rwtip="' + S.RUNEWORDS.indexOf(W) + '"><b>' + W.name + '</b> <small>' + S.RW_TYPES[W.type] + '・' + W.lvl + ' 級</small><div>' +
                W.runes.map(function (r, j) { return '<span class="' + (j < cur.length ? 'done' : (cnt[r] || 0) ? 'have' : 'miss') + '">' + S.RUNES[r].name + '</span>'; }).join('・') + '</div>' +
                (ok && lvOk ? '<button data-rwfill="' + S.RUNEWORDS.indexOf(W) + '">一鍵鑲完</button>' : ok ? '<em>等級不足</em>' : '') + '</div>';
      });
      if (fits.length > 40) html += '<p class="hint">還有 ' + (fits.length - 40) + ' 種…</p>';
      html += '</div>';
    } else html += '<p>先在左邊選一件裝備</p>';
    html += '</div><div class="rscol"><h3>符石</h3><div class="bag rsbag">';
    var src = runeSrc().sort(function (a, b) { return a.it.rune - b.it.rune; });
    var nextR = {}; if (sel) rwFits(sel).forEach(function (W) { nextR[W.runes[(sel.runes || []).length]] = 1; });
    if (!src.length) html += '<p>沒有符石</p>';
    src.forEach(function (o) { html += itemCell(o.it, 'data-rput="' + o.ref + '"').replace('class="cell', 'class="cell' + (nextR[o.it.rune] ? ' hint-next' : '') + (S.RUNES[o.it.rune].lvl > h.lvl ? ' low' : '')).replace('</div>', '<small class="where">' + (o.ref[0] === 'o' ? '倉庫' : '背包') + '</small></div>'); });
    return html + '</div></div></div>';
  }
  function rsRef(ref) { var h = G.hero, k = +ref.slice(4); return ref.indexOf('inv:') === 0 ? { list: h.inv, i: k } : { list: h.stash, i: +ref.slice(4) }; }
  function rsSocket(list, i) {
    var h = G.hero, it = G.rsItem, rune = list[i];
    if (!canSock(it)) { G.msg('先選一件有空孔的裝備', '#ff8080'); return false; }
    if (h.lvl < S.RUNES[rune.rune].lvl) { G.msg('等級不足，要 ' + S.RUNES[rune.rune].lvl + ' 級才能用這顆符石', '#ff8080'); return false; }
    S.socketRune(it, takeOne(list, i));
    if (it.q === 'runeword') { G.msg('符文之語「' + S.itemName(it) + '」誕生了！', S.QUALITY.runeword.color); S.sound('loot_unique'); }
    else { G.msg('鑲入「' + S.RUNES[rune.rune].name + '」（' + it.runes.length + ' / ' + it.sockets + '）', '#e09040'); S.sound('equip'); }
    G.refresh();
    return true;
  }
  function rsFill(wi) {
    var W = S.RUNEWORDS[wi], it = G.rsItem; if (!W || !canSock(it)) return;
    while (canSock(it)) {
      var want = W.runes[(it.runes || []).length], src = runeSrc().filter(function (o) { return o.it.rune === want; })[0];
      if (!src || !rsSocket(src.list, src.i)) break;
    }
  }
  // 紙娃娃預覽 (跟著裝備換)
  var dollURLCache = {};
  function dollURL(h) {
    var sig = S.dollSig(h);
    if (dollURLCache[sig]) return dollURLCache[sig];
    var src = S.dollImg(h, 0, null), c = document.createElement('canvas'); c.width = 120; c.height = 120;
    var g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    var m = 6, k = 120 / (40 - 2 * m);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.ellipse(60, (40 * src.foot - m) * k, 26, 7, 0, 0, 6.283); g.fill();
    g.drawImage(src, m, m, 40 - 2 * m, 40 - 2 * m, 0, 0, 120, 120);
    return (dollURLCache[sig] = c.toDataURL());
  }
  function invPanel(h) {
    var html = '<h2>裝備與背包　<small>金幣 ' + h.gold + '　背包 ' + h.inv.length + ' / ' + INV_MAX + '</small></h2><div class="eqwrap"><img class="dollpic" src="' + dollURL(h) + '" alt=""><div class="equip">';
    ['weapon', 'offhand', 'helm', 'armor', 'gloves', 'boots', 'belt', 'amulet', 'ring1', 'ring2'].forEach(function (s) {
      var it = h.equip[s];
      html += '<div class="eslot"><small>' + S.SLOTS[s] + '</small>' + (it ? itemCell(it, 'data-uneq="' + s + '"') : '<div class="cell empty"></div>') + '</div>';
    });
    html += '</div></div><div class="belt">生命藥水 ×' + h.pots.hp + '（Q）　法力藥水 ×' + h.pots.mp + '（E）</div>';
    html += '<p class="hint">' + (mselOn() ? '多選中：點物品＝選取／取消，再用上面的按鈕一起處理。' : '點背包裡的物品＝裝備' + (G.L.town ? '；右鍵＝賣掉' : '；右鍵＝丟到地上') + '。滑過去看說明。') + '　<button data-open="runes">符文鑲嵌台</button></p>' + viewBar('inv', h.inv) + '<div class="bag">';
    viewIdx(h.inv, 'inv').forEach(function (i) { html += pickCell(h.inv, i, 'inv', 'data-inv="' + i + '"'); });
    if (viewPlain('inv')) for (var k = h.inv.length; k < INV_MAX; k++) html += '<div class="cell empty"></div>';
    html += '</div>';
    if (G.L.town) html += sellRow('inv') +
      '<div class="sellrow"><span class="hint">藍、黃裝有特殊數值的不賣：</span><select data-aset="keep">' + S.KEEP_LEVELS.map(function (o) { return '<option value="' + o[0] + '"' + (S.Auto.cfg().keep === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></div>';
    return html;
  }

  function treePoints(h, ti) { var n = 0; S.CLASS_SKILLS[h.cls].forEach(function (id) { if (S.SKILLS[id].tree === ti) n += h.skills[id] || 0; }); return n; }
  function skillPanel(h) {
    var C = S.CLASSES[h.cls], sel = G.tree || 0;
    if (sel !== 'style' && !C.trees[sel]) sel = 0;
    var html = '<h2>技能　<small>剩餘技能點：' + h.skillPts + '（每升一級 +' + S.SKILL_PER_LVL + '）</small></h2>' +
               '<p class="hint">左邊選技能樹（20 棵），右邊左鍵學技能；滑鼠指著技能按 1–8 設定快捷鍵。同一棵樹要依序學。<b>連動</b>：每個技能都會從同樹和別棵樹的指定技能拿到每點 +N% 加成（滑過技能看）。<b>流派</b>：兩棵樹一起投點會開啟流派特效（最上面「流派」）。</p>';
    var stOn = (h._styles || []).length;
    html += '<div class="tree-wrap"><div class="tree-list"><button data-tree="style" class="stylebtn' + (sel === 'style' ? ' sel' : '') + (stOn ? ' used' : '') + '">流派' + (stOn ? '<em>' + stOn + '</em>' : '') + '<small>雙樹組合</small></button>';
    C.trees.forEach(function (tn, ti) {
      var pts = treePoints(h, ti), can = S.CLASS_SKILLS[h.cls].some(function (id) { return S.SKILLS[id].tree === ti && S.canLearn(h, id); });
      html += '<button data-tree="' + ti + '" class="' + (ti === sel ? 'sel' : '') + (pts ? ' used' : '') + (can && h.skillPts ? ' can' : '') + '">' + tn + (pts ? '<em>' + pts + '</em>' : '') + '<small>' + KIND[C.treeKind[ti]] + '</small></button>';
    });
    if (sel === 'style') return html + '</div>' + stylePanel(h) + '</div>';
    html += '</div><div class="tree"><h3>' + C.trees[sel] + '　<small>' + KIND[C.treeKind[sel]] + '</small></h3>';
    S.CLASS_SKILLS[h.cls].filter(function (id) { return S.SKILLS[id].tree === sel; }).forEach(function (id) {
      var sk = S.SKILLS[id], pts = h.skills[id] || 0, lv = S.slvl(h, id), can = S.canLearn(h, id);
      var bar = h.bar.indexOf(id);
      html += '<button class="skill t-' + sk.type + (pts ? ' learned' : '') + (can ? ' can' : '') + (h.lvl < sk.req || (sk.pre && !h.skills[sk.pre]) ? ' locked' : '') + (h.aura === id ? ' on' : '') + '" data-skill="' + id + '">' +
              '<b>' + sk.name + '</b><small>' + typeName(sk) + '　需求 ' + sk.req + ' 級</small><em>' + (pts ? lv : '') + '</em>' + (bar >= 0 ? '<kbd>' + (bar + 1) + '</kbd>' : '') +
              '<span class="sdesc">' + S.skillDesc(id, Math.max(1, lv)).slice(0, 2).join('，') + '</span></button>';
    });
    return html + '</div></div>';
  }
  var KIND = { melee: '近戰', heavy: '重擊', blade: '連擊', elemMelee: '元素武技', bow: '射擊', bow2: '連射', elemBow: '元素射擊', spell: '法術', spell2: '大法術',
               summon: '召喚', army: '統御', curse: '詛咒', aura: '光環', aura2: '光環', cry: '戰吼', holy: '治療', trap: '機關', guard: '防禦', move: '身法',
               poison: '毒', beast: '化形', crit: '致命', mind: '心法', shadow: '影', song: '樂曲', echo: '迴響', flysword: '飛劍', swordheart: '劍心' };
  function typeName(sk) {
    return { melee: '近戰', shot: '射擊', spin: '範圍攻擊', bolt: '法術', nova: '新星', area: '範圍法術', buff: '增益', aura: '光環', summon: '召喚',
             passive: '被動', dash: '位移', trap: '機關', curse: '詛咒', heal: '治療' }[sk.type];
  }

  // 技能說明：目前等級與下一級
  S.skillDesc = function (id, lv) {
    var sk = S.SKILLS[id], h = G.hero, st = G.st, out = [];
    var spell = function (base, elem) {
      var v = base * S.spellPower(h.lvl) * (1 + 0.14 * (lv - 1)) * S.synMul(h, sk) * (1 + (st.dmgPct + st.spellPct + (st[elem + 'Pct'] || 0)) / 100);
      return Math.round(v * 0.85) + ' - ' + Math.round(v * 1.15) + ' ' + S.ELEMS[elem] + '傷害';
    };
    var pct = (sk.pct || 0) + (lv - 1) * (sk.pct > 0 ? 12 : 8);
    if (sk.type === 'melee' || sk.type === 'shot' || sk.type === 'spin' || (sk.type === 'dash' && !sk.blink)) {
      out.push('武器傷害 ' + (pct >= 0 ? '+' : '') + pct + '%' + (sk.hits > 1 ? '，連擊 ' + sk.hits + ' 次' : ''));
      if (sk.elem) Object.keys(sk.elem).forEach(function (k) { out.push('附加 ' + Math.round(sk.elem[k] * (1 + 0.15 * h.lvl) * (1 + 0.12 * (lv - 1))) + ' ' + S.ELEMS[k] + '傷害'); });
    }
    if (sk.type === 'bolt' || sk.type === 'nova' || sk.type === 'area') out.push(sk.weapon ? '武器傷害 ×' + (sk.base / 10 * (1 + 0.1 * (lv - 1))).toFixed(2) : spell(sk.base, sk.elem) + (sk.dur ? '（每秒）' : ''));
    if (sk.count || sk.per) out.push('數量 ' + ((sk.count || 1) + (sk.per ? Math.floor((lv - 1) / sk.per) : 0)));
    if (sk.volley) out.push('連射 ' + sk.volley + ' 輪');
    if (sk.aoe) out.push('波及半徑 ' + sk.aoe + ' 格');
    if (sk.radius && sk.type !== 'curse') out.push('半徑 ' + sk.radius + ' 格');
    if (sk.pierce) out.push('穿透');
    if (sk.explode) out.push('爆炸半徑 ' + sk.explode + ' 格');
    if (sk.chain) out.push('連鎖 ' + sk.chain + ' 次');
    if (sk.homing) out.push('追蹤目標');
    if (sk.delay) out.push(sk.delay + ' 秒後落下');
    if (sk.dur && sk.type === 'area') out.push('持續 ' + sk.dur + ' 秒');
    if (sk.slow) out.push('緩速 ' + sk.slow + '%');
    if (sk.stun) out.push('擊暈 ' + sk.stun + ' 秒');
    if (sk.knock) out.push('擊退');
    if (sk.crit) out.push('額外致命一擊 +' + sk.crit + '%');
    if (sk.leech) out.push('生命吸取 ' + sk.leech + '%');
    if (sk.bleed) out.push('造成流血');
    if (sk.range) out.push((sk.blink ? '瞬移' : '衝刺') + '距離 ' + sk.range + ' 格');
    if (sk.stats && (sk.type === 'buff' || sk.type === 'aura')) { var v = S.buffVals(sk, lv); Object.keys(v).forEach(function (k) { out.push(k === 'manaShield' ? '承受傷害的 ' + Math.round(v[k]) + '% 由法力吸收' : S.statLine(k, Math.round(v[k] * 10) / 10)); }); }
    if (sk.storm) out.push('每 ' + sk.storm.rate + ' 秒雷擊附近敵人：' + spell(sk.storm.base, 'light'));
    if (sk.dps) Object.keys(sk.dps).forEach(function (k) { out.push('周圍 ' + sk.radius + ' 格的敵人每秒受到 ' + Math.round(sk.dps[k] * S.spellPower(h.lvl) * (1 + 0.16 * (lv - 1))) + ' ' + S.ELEMS[k] + '傷害'); });
    if (sk.type === 'aura') out.push('光環同時只能開一個，再按一次關閉');
    if (sk.type === 'buff' || sk.type === 'curse') out.push('持續 ' + (sk.dur + (sk.type === 'curse' ? lv * 0.5 : 0)) + ' 秒' + (sk.party ? '（含召喚物）' : ''));
    if (sk.revive) { var rv = S.reviveSkill(Math.max(1, lv)); out.push('學會後：倒下時原地復活，回復 ' + rv.pct + '% 生命'); out.push('復活冷卻縮短 ' + rv.cdr + '%（基本 120 秒）'); }
    if (sk.type === 'passive') Object.keys(sk.stats).forEach(function (k) { out.push(S.statLine(k, Math.round(sk.stats[k] * lv * 10) / 10)); });
    if (sk.type === 'summon') {
      var M = S.MINIONS[sk.minion], mul = 1 + st.minionPct / 100;
      out.push('召喚 ' + M.name + '，最多 ' + Math.min(sk.max || 1, (sk.count || 1) + (sk.per ? Math.floor((lv - 1) / sk.per) : 0)) + ' 隻' + (sk.dur ? '，持續 ' + sk.dur + ' 秒' : ''));
      out.push('生命 ' + Math.round(30 * (1 + 0.3 * h.lvl) * Math.pow(1.03, h.lvl) * M.hp * (sk.hp || 1) * (1 + 0.1 * (lv - 1)) * mul) +
               '，傷害約 ' + Math.round((3 + 1.3 * h.lvl) * Math.pow(1.025, h.lvl) * M.dmg * (sk.dmg || 1) * (1 + 0.12 * (lv - 1)) * mul));
    }
    if (sk.type === 'trap') {
      out.push('放置機關（最多 ' + sk.max + ' 個，' + (sk.mine ? '敵人靠近就爆炸' : '每 ' + sk.rate + ' 秒攻擊一次') + '，持續 ' + Math.round(sk.dur + lv * 0.3) + ' 秒）');
      out.push(sk.shot.weapon ? '武器傷害 ×' + (sk.shot.base / 10 * (1 + 0.1 * (lv - 1))).toFixed(2) : spell(sk.shot.base, sk.shot.elem));
      if (sk.shot.count) out.push('一次射 ' + sk.shot.count + ' 發');
      if (sk.shot.chain) out.push('連鎖 ' + sk.shot.chain + ' 次');
      if (sk.shot.explode) out.push('爆炸半徑 ' + sk.shot.explode + ' 格');
    }
    if (sk.type === 'curse') {
      var dn = { def: '防禦', dmg: '傷害', slow: '緩速', res: '抗性', leech: '攻擊者吸血', stun: '恐懼（無法行動）秒數' };
      Object.keys(sk.debuff).forEach(function (k) { var v2 = sk.debuff[k] * (k === 'stun' ? 1 : 1 + 0.04 * (lv - 1)); out.push(dn[k] + ' ' + (v2 > 0 && k !== 'stun' ? '+' : '') + Math.round(v2) + (k === 'stun' ? '' : '%')); });
      out.push('半徑 ' + (sk.radius + 0.1 * lv).toFixed(1) + ' 格');
    }
    if (sk.type === 'heal') out.push('回復 ' + (sk.pct + sk.per * (lv - 1)) + '% 最大生命' + (sk.party ? '（含身邊的召喚物）' : '') + (sk.cleanse ? '，解除毒、冰凍、擊暈、詛咒' : ''));
    if (sk.cd) out.push('冷卻 ' + sk.cd + ' 秒');
    if (sk.mp) out.push('消耗法力 ' + Math.round(sk.mp + Math.floor(lv / 4)));
    var tr = S.Terrain && S.Terrain.ofSkill(sk); if (tr) out.push('<span style="color:#c8b880">地形・' + S.Terrain.DESC[tr] + '</span>');
    return out;
  };
  function stylePanel(h) {
    var C = S.CLASSES[h.cls], R = S.STYLE_REQ;
    var html = '<div class="tree styles"><h3>流派　<small>兩棵樹各投 ' + R[0].each + ' 點、合計 ' + R[0].sum + ' 點＝入門；各 ' + R[1].each + ' 點、合計 ' + R[1].sum + ' 點＝大成。可以同時開好幾個流派。</small></h3>';
    (S.STYLES[h.cls] || []).forEach(function (sy) {
      var t = S.styleTier(h, sy), a = S.treePts(h, sy.trees[0]), b = S.treePts(h, sy.trees[1]);
      html += '<div class="style' + (t ? ' on t' + t : '') + '"><div class="sh"><b>' + sy.name + '</b><span>' + (t ? R[t - 1].name : '未開啟') + '</span><small>' + sy.desc + '</small></div>' +
              '<div class="sreq"><button data-tree="' + sy.trees[0] + '">' + C.trees[sy.trees[0]] + ' ' + a + '</button>＋<button data-tree="' + sy.trees[1] + '">' + C.trees[sy.trees[1]] + ' ' + b + '</button></div>';
      [1, 2].forEach(function (k) {
        html += '<div class="sperk' + (t >= k ? ' got' : '') + '"><em>' + R[k - 1].name + '</em>' + S.styleText(sy, k, h.lvl).join('；') + '</div>';
      });
      html += '</div>';
    });
    return html + '</div>';
  }

  function skillTip(id) {
    var sk = S.SKILLS[id], h = G.hero, lv = S.slvl(h, id);
    var html = '<div class="tt-name">' + sk.name + '</div><div class="tt-sub">' + S.CLASSES[sk.cls].trees[sk.tree] + '・' + typeName(sk) + '　需求等級 ' + sk.req +
               (sk.pre ? '　前置：' + S.SKILLS[sk.pre].name : '') + '</div>';
    if (lv) html += '<div class="tt-h">目前 ' + lv + ' 級</div>' + S.skillDesc(id, lv).map(function (l) { return '<div>' + l + '</div>'; }).join('');
    if ((h.skills[id] || 0) < S.SKILL_MAX) html += '<div class="tt-h">' + (lv ? '下一級' : '第 1 級') + '</div>' + S.skillDesc(id, lv + 1).map(function (l) { return '<div class="tt-next">' + l + '</div>'; }).join('');
    if (S.synText) html += S.synText(h, sk);
    return html;
  }

  function shopPanel(h) {
    var html = '<h2>商人 老陳　<small>金幣 ' + h.gold + '</small></h2>';
    html += '<div class="sellrow"><button data-buypot="hp">生命藥水 ' + potPrice() + ' 金</button><button data-buypot="mp">法力藥水 ' + potPrice() + ' 金</button>' +
            '<button data-buypot="hp5">生命藥水 ×5</button><button data-buypot="mp5">法力藥水 ×5</button></div>';
    html += '<p class="hint">點商品＝買（價格是價值的 3 倍）。賣東西：打開背包（I）右鍵點物品。</p><div class="bag">';
    (G.stock || []).forEach(function (it, i) { html += itemCell(it, 'data-buy="' + i + '"'); });
    return html + '</div>';
  }
  // 快速賣出：依品質一鍵賣，或賣掉目前篩選 (種類 / 品質 / 職業) 的全部
  function sellRow(kind) {
    var p = kind === 'inv' ? '' : kind + ':', list = listOf(kind), F = vf(kind), n = 0, val = 0;
    if (!viewPlain(kind)) viewIdx(list, kind).forEach(function (i) { var it = list[i]; if (!it.pending) { n++; val += S.itemValue(it) * (it.n || 1); } });
    return '<div class="sellrow"><button data-sellq="' + p + 'normal">賣掉所有白色</button><button data-sellq="' + p + 'magic">賣掉所有藍色</button><button data-sellq="' + p + 'rare">賣掉所有黃色</button><button data-sellq="' + p + 'sock">賣掉所有有孔的</button>' +
      (viewPlain(kind) ? '<span class="hint">用上面的種類 / 品質 / 職業篩選，就能整批賣掉同一種東西</span>' : '<button data-sellview="' + kind + '"' + (n ? '' : ' disabled') + '>賣掉目前篩選的全部（' + n + ' 件，' + val + ' 金）</button>') + '</div>';
  }
  function sellWhere(list, test) {
    var gain = 0, nn = 0, keep = [];
    list.forEach(function (it) { if (!it.pending && test(it)) { gain += S.itemValue(it) * (it.n || 1); nn++; } else keep.push(it); });
    list.length = 0; keep.forEach(function (it) { list.push(it); });
    G.hero.gold += gain;
    if (nn) { S.sound('coin'); G.msg('賣掉 ' + nn + ' 件，得到 ' + gain + ' 金', '#f8d838'); if (list !== G.hero.inv && G.stashMode === 'shared' && S.saveShared) S.saveShared(); G.save(); }
    else G.msg('沒有可以賣的東西', '#c0b090');
    return nn;
  }
  S.sellWhere = sellWhere;
  function stashPanel(h) {
    var F = viewPlain('stash') ? 'all' : 'f', idx = viewIdx(SB(), 'stash');
    var pages = Math.max(1, Math.ceil(Math.max(idx.length, F === 'all' ? (G.stashMode === 'shared' ? SHARED_MAX : STASH_MAX) : 1) / STASH_PAGE));
    G.stashPage = Math.min(G.stashPage || 0, pages - 1);
    var sh = G.stashMode === 'shared', MAX = sh ? SHARED_MAX : STASH_MAX;
    var html = '<div class="stashbar"><button data-smode="own"' + (sh ? '' : ' class="on"') + '>個人倉庫</button><button data-smode="shared"' + (sh ? ' class="on"' : '') + '>共用寶箱</button></div>' +
               '<h2>' + (sh ? '共用寶箱' : '倉庫') + '　<small>' + SB().length + ' / ' + MAX + '</small></h2><p class="hint">' + (sh ? '共用寶箱裡的東西所有存檔（所有角色）都拿得到：把裝備放進來，換別的角色就能拿出來用。' : '點倉庫的物品＝拿回背包；點下面背包的物品＝存入。') + '</p>';
    html += viewBar('stash', SB()) + '<div class="stashpages">';
    for (var p = 0; p < pages; p++) html += '<button data-spage="' + p + '"' + (p === G.stashPage ? ' class="on"' : '') + '>' + (p + 1) + '</button>';
    html += '</div><div class="bag">';
    idx.slice(G.stashPage * STASH_PAGE, (G.stashPage + 1) * STASH_PAGE).forEach(function (i) { html += pickCell(SB(), i, 'stash', 'data-unstash="' + i + '"'); });
    if (F === 'all') for (var k = Math.max(0, Math.min(STASH_PAGE, SB().length - G.stashPage * STASH_PAGE)); k < STASH_PAGE && G.stashPage * STASH_PAGE + k < (G.stashMode === 'shared' ? SHARED_MAX : STASH_MAX); k++) html += '<div class="cell empty"></div>';
    html += '</div>';
    if (G.L.town) html += '<div class="sellbox"><b>快速賣出' + (sh ? '（共用寶箱）' : '（倉庫）') + '</b>' + sellRow('stash') +
      '<div class="sellrow"><span class="hint">藍、黃裝有特殊數值的不賣：</span><select data-aset="keep">' + S.KEEP_LEVELS.map(function (o) { return '<option value="' + o[0] + '"' + (S.Auto.cfg().keep === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></div></div>';
    html += '<h3>背包　<small><button data-open="runes">符文鑲嵌台</button></small></h3>' + viewBar('inv', h.inv).replace(/<button data-msel="mode"[^<]*<\/button>/, '') + '<div class="bag">';
    viewIdx(h.inv, 'inv').forEach(function (i) { html += pickCell(h.inv, i, 'inv', 'data-stash="' + i + '"'); });
    return html + '</div>';
  }
  function smithPanel(h) {
    var html = '<h2>鐵匠 王五　<small>金幣 ' + h.gold + '</small></h2><p class="hint">重鑄：花錢把一件魔法 / 稀有物品的詞綴重新隨機（品質不變）。點背包或身上的物品。</p><div class="bag">';
    var list = [];
    h.inv.forEach(function (it, i) { if (!it.potion && (it.q === 'magic' || it.q === 'rare')) list.push(itemCell(it, 'data-reforge="inv:' + i + '"')); });
    S.SLOT_KEYS.forEach(function (s) { var it = h.equip[s]; if (it && (it.q === 'magic' || it.q === 'rare')) list.push(itemCell(it, 'data-reforge="eq:' + s + '"')); });
    html += list.join('') || '<p>沒有可以重鑄的物品</p>';
    html += '</div><p class="hint">拆除符石：把裝備上的符石全部敲掉（符石會碎掉，符文之語會變回白裝），費用 ' + unsocketCost() + ' 金。</p><div class="bag">';
    var ul = [];
    h.inv.forEach(function (it, i) { if (it.runes && it.runes.length) ul.push(itemCell(it, 'data-unsock="inv:' + i + '"')); });
    S.SLOT_KEYS.forEach(function (s) { var it = h.equip[s]; if (it && it.runes && it.runes.length) ul.push(itemCell(it, 'data-unsock="eq:' + s + '"')); });
    html += ul.join('') || '<p>沒有鑲了符石的裝備</p>';
    return html + '</div>';
  }
  function gamblePrice() { var h = G.hero; return Math.round((60 + h.lvl * h.lvl * 3) * (1 + h.diff)); }
  function gamblePanel(h) {
    var html = '<h2>賭坊 阿九　<small>金幣 ' + h.gold + '</small></h2><p class="hint">花 ' + gamblePrice() + ' 金買一件看不見詞綴的物品，品質隨機（比較容易開出稀有、傳奇）。</p><div class="sellrow">';
    ['weapon', 'offhand', 'helm', 'armor', 'gloves', 'boots', 'belt', 'amulet', 'ring1'].forEach(function (s) { html += '<button data-gamble="' + s + '">' + S.SLOTS[s] + '</button>'; });
    return html + '</div>';
  }
  function wpPanel(h) {
    var html = '<h2>傳送點</h2>';
    S.DIFFS.forEach(function (d, di) {
      var max = h.wp[di] || 0;
      if (!max) return;
      html += '<h3>' + d.name + '</h3><div class="wps">';
      if (!G.L.town) html += '<button data-wp="town" data-diff="' + di + '">營地</button>';
      html += '</div>';
      var on = (h.wps || [])[di] || [];
      S.THEMES.forEach(function (t, act) {
        var list = S.WP_AREAS.filter(function (f) { return S.AREAS[f].act === act; });
        if (!list.some(function (f) { return on.indexOf(f) >= 0; })) return;
        html += '<div class="wps"><b class="act">' + t.name + '</b>';
        list.forEach(function (f) {
          var ok = on.indexOf(f) >= 0;
          html += '<button ' + (ok ? 'data-wp="' + f + '" data-diff="' + di + '"' : 'disabled') + (S.AREAS[f].kind === 'dun' ? ' class="dun"' : '') + '>' + (ok ? S.AREAS[f].name : '？？？') + '<small>' + (S.AREAS[f].kind === 'dun' ? '地下城' : '野外') + '</small></button>';
        });
        html += '</div>';
      });
    });
    return html + (S.Relief ? S.Relief.wpHtml(h) : '') + (S.Maze ? S.Maze.wpHtml(h) : '');
  }
  // ---- AI 暗金裝備 (WebLLM) ----
  function aiPanel() {
    var L = S.LLM, on = L.wanted(), cur = L.model();
    var html = '<h2>AI 暗金裝備　<small>WebLLM</small></h2>';
    html += '<p>打開後，打怪掉落的暗金裝備會交給在你瀏覽器裡執行的語言模型，依照<b>你殺的那隻怪物</b>（種類、元素、詞綴、地區）設計名字、傳說、屬性、觸發特效、特殊規則。' +
            '每一件都不一樣，可能很瘋狂。數值會經過遊戲的檢查與預算，不會強到破壞遊戲。</p>' +
            '<p>同一個模型也是<b>配裝專家</b>（配裝顧問 V 裡的「問配裝專家」）：它會拿到遊戲真正的攻擊、防禦、掉落公式、相關的裝備資料，以及程式替你的角色實際算好的數值，用專家的口吻回答。' +
            '小模型偶爾會講錯，要問得準建議選「大」或「專家」。</p>';
    html += '<p class="hint">需要支援 WebGPU 的瀏覽器（新版 Chrome / Edge）。第一次會下載模型，之後存在瀏覽器裡。模型在你自己的電腦上跑，不會連到任何 AI 伺服器。' +
            '沒打開或不支援時，暗金裝備由程式依怪物特性隨機產生（一樣有特效與規則）。</p>';
    html += '<div class="aibox"><button data-aion="' + (on ? 0 : 1) + '" class="' + (on ? 'on' : '') + '">' + (on ? '✔ 已開啟（點擊關閉）' : '開啟 AI 暗金裝備') + '</button>';
    html += '<div class="aimodels">' + L.MODELS.map(function (m) { return '<label><input type="radio" name="aimodel" data-aimodel="' + m.id + '"' + (m.id === cur ? ' checked' : '') + '> ' + m.name + '</label>'; }).join('') + '</div>';
    var stTxt = !L.hasGPU() ? '這個瀏覽器不支援 WebGPU，會改用程式產生' : !on ? '未開啟' : L.text || L.state;
    html += '<div class="aistat">狀態：' + esc(stTxt) + (L.queue.length ? '　排隊中 ' + L.queue.length + ' 件' : '') + '</div>';
    if (L.state === 'loading') html += '<div class="aibar"><i style="width:' + Math.round(L.pct * 100) + '%"></i></div>';
    html += '</div>';
    return html;
  }
  G.onLLM = function () {
    var b = $('btn-ai'); if (b) { b.classList.toggle('on', S.LLM.wanted() && S.LLM.state === 'ready'); b.textContent = S.LLM.state === 'loading' ? 'AI ' + Math.round(S.LLM.pct * 100) + '%' : S.LLM.busy ? 'AI 設計中…' : 'AI 暗金'; }
    if (openPanel === 'ai') renderPanel();
  };
  G.refreshUI = function () { if (openPanel === 'inv' || openPanel === 'stash' || openPanel === 'runes') renderPanel(); };
  function helpPanel() {
    return '<h2>操作說明　<small><a class="gal-link" href="gallery.html" target="_blank">🖼 美術圖鑑</a></small></h2><table class="stats">' + [
      ['左鍵', '移動 / 攻擊 / 撿東西 / 跟物件互動（按住可連續攻擊）'], ['Shift + 左鍵', '原地攻擊'],
      ['1–8', '在滑鼠位置施放快捷列的技能'], ['右鍵', '施放最近用過的快捷技能'], ['Q / E', '喝生命 / 法力藥水'],
      ['C', '角色能力'], ['I', '背包與裝備'], ['K', '技能樹'], ['Tab / M', '地圖'], ['R', '打開回營地的傳送門'], ['A', '自動練功 開／關'], ['O', '自動練功設定'], ['滾輪', '縮放畫面'], ['Esc', '關閉視窗']
    ].map(function (r) { return '<tr><td>' + r[0] + '</td><td>' + r[1] + '</td></tr>'; }).join('') + '</table>' +
    '<p>地城共 30 層，每 5 層換一個地區，第 5、10…30 層是首領。打倒第 30 層的魔王可以開啟艱難難度，打倒艱難的魔王再開啟煉獄難度：怪物等級 +30 / +60，血量 ×2.6 / ×5.5、傷害 ×2 / ×3.6，菁英更多、抗性懲罰 -40% / -80%，但掉寶品質與經驗也更高。</p>' +
    '<p>共用寶箱：營地倉庫旁邊藍色的箱子，所有存檔（所有角色）共用，最多 200 件，可以把裝備轉給別的角色。</p>' +
    '<p>煉獄魔能：煉獄魔物、還有煉獄難度的菁英與首領會帶著誇張的特殊能力（隕石雨、彈幕、黑洞、換位、分身、分裂、時光倒流、偷金幣、鏡盾、死亡標記…），滑鼠指著怪物可以看到。有開「AI 暗金」時，煉獄魔物王的能力組合與稱號由 AI 設計。</p>' +
    '<p>天下行：從營地東門走出去就是大地圖，十八個地區往東一直相連（長城古道、沙海金字塔、石像之島、巨石荒原、天柱雪峰、焚天火山，之後是世界奇景：大峽谷、黃石公園、約書亞樹、圓明園、張家界、桂林山水、吳哥窟、富士山、馬丘比丘、羅馬競技場、維多利亞瀑布、泰姬瑪哈陵），地形有真正的高低差，要找坡道、石階才能爬上城牆、金字塔、山頂。每區西邊有傳送點。</p>' +
    '<p>暗金裝備依照掉落它的怪物產生，會有觸發特效、特殊規則、條件屬性，也可能有負面代價；按上方「AI 暗金」可以改由瀏覽器裡的 AI（WebLLM）設計。倉庫可以放 400 件。</p>' +
    '<p>符石與符文之語：白色裝備有時帶孔（名字後面寫幾孔）。在背包點一顆符石，再點有孔的裝備就會鑲進去；照正確順序把剛好孔數鑲滿，就會變成符文之語（共 160 種，配方可以在美術圖鑑的「符文」分頁查）。鐵匠可以花錢敲掉符石。</p>' +
    '<p>野外每一幕的第 1、2 區各藏著一個<b>支線洞口</b>（紫色標記）：巢穴滿滿都是同一種怪、寶庫寶箱特別多、聖所神龕特別多。走到最深處打倒「區域之主」，必掉一件暗金裝備。</p>' +
    '<p>藍色名字是勇猛怪，金色名字是頭目，掉寶比較多。地上的神龕會給增益。每一層都有傳送點，下次可以直接傳送過來。</p>';
  }

  // ---- 面板點擊 ----
  $('panel').addEventListener('click', function (ev) {
    var t = ev.target.closest('[data-para],[data-adv],[data-advmode],[data-note],[data-aion],[data-aimodel],[data-smode],[data-sfilter],[data-spage],[data-ssort],[data-close],[data-autogo],[data-tree],[data-attr],[data-inv],[data-uneq],[data-skill],[data-buy],[data-buypot],[data-sellq],[data-sellview],[data-stash],[data-unstash],[data-reforge],[data-unsock],[data-gamble],[data-wp],[data-wwp],[data-maze],[data-mazeopen],[data-pick],[data-msel],[data-vsort],[data-open],[data-rsi],[data-rput],[data-rwfill]');
    if (!t) return;
    var h = G.hero, d = t.dataset;
    if (d.close != null) { close(); return; }
    if (d.open) { G.mselOn = false; G.msel = {}; open(d.open); return; }
    if (d.pick) { var pp = d.pick.split(':'), pl = listOf(pp[0]), pit = pl[+pp[1]], ps = msel(pp[0]); if (pit) { if (ps.has(pit)) ps.delete(pit); else ps.add(pit); } hideTip(); renderPanel(); return; }
    if (d.msel) { mselAction(d.msel); hideTip(); renderPanel(); G.save(); return; }
    if (d.vsort) { physSort(d.vsort); renderPanel(); G.save(); return; }
    if (d.rsi != null) { var ro = rsItems()[+d.rsi]; if (ro) G.rsItem = ro.it; renderPanel(); return; }
    if (d.rput) { var rr = rsRef(d.rput); if (rr.list[rr.i]) rsSocket(rr.list, rr.i); hideTip(); renderPanel(); G.save(); return; }
    if (d.rwfill != null) { rsFill(+d.rwfill); hideTip(); renderPanel(); G.save(); return; }
    if (d.para === 'open') { open('para'); return; }
    if (d.mazeopen) { open('maze'); return; }
    if (d.maze) { close(); S.Maze.click(d); return; }
    if (d.para) { S.Para.click(d, h, ev); renderPanel(); return; }
    if (d.adv || d.advmode) { S.Advisor.click(d, h, renderPanel); return; }
    if (d.note) { S.Advisor.noteClick(d, h, renderPanel, open); return; }
    if (d.aion != null) { S.LLM.enable(d.aion === '1'); renderPanel(); return; }
    if (d.aimodel) { var was = S.LLM.wanted(); S.LLM.enable(was, d.aimodel); if (was && S.LLM.state === 'ready') { S.LLM.state = 'off'; S.LLM.start(); } renderPanel(); return; }
    if (d.smode) { G.stashMode = d.smode; if (d.smode === 'shared') G.shared = null; G.stashPage = 0; renderPanel(); return; }
    if (d.sfilter) { G.stashFilter = d.sfilter; G.stashPage = 0; renderPanel(); return; }
    if (d.spage != null) { G.stashPage = +d.spage; renderPanel(); return; }
    if (d.ssort != null) {
      var QR = { unique: 0, runeword: 0.5, set: 1, rare: 2, magic: 3, normal: 4 };
      SB().sort(function (a, b) { return (a.rune != null ? 5 + (29 - a.rune) / 100 : 0) - (b.rune != null ? 5 + (29 - b.rune) / 100 : 0) || (a.potion ? 9 : QR[a.q]) - (b.potion ? 9 : QR[b.q]) || S.SLOT_KEYS.indexOf(a.slot) - S.SLOT_KEYS.indexOf(b.slot) || (b.ilvl || 0) - (a.ilvl || 0); });
      renderPanel(); G.save(); return;
    }
    if (d.autogo != null) { S.Auto.toggle(); if (S.Auto.on) close(); else renderPanel(); return; }
    if (d.tree != null) { G.tree = d.tree === 'style' ? 'style' : +d.tree; renderPanel(); return; }
    if (d.attr != null) { var n = ev.shiftKey ? Math.min(5, h.statPts) : 1; h.attr[+d.attr] += n; h.statPts -= n; G.refresh(); }
    else if (d.inv != null) equip(+d.inv);
    else if (d.uneq && G.runeSel && trySocket(h.equip[d.uneq])) { G.refresh(); }
    else if (d.uneq) { if (h.inv.length >= INV_MAX) G.msg('背包已滿', '#ff8080'); else { h.inv.push(h.equip[d.uneq]); h.equip[d.uneq] = null; S.sound('equip'); G.refresh(); } }
    else if (d.skill) learn(d.skill);
    else if (d.buy != null) { var it = G.stock[+d.buy], price = S.itemValue(it) * 3; if (h.gold < price) G.msg('金幣不夠（要 ' + price + '）', '#ff8080'); else if (!canPut(h.inv, it, INV_MAX)) G.msg('背包已滿', '#ff8080'); else { h.gold -= price; putItem(h.inv, it, INV_MAX); G.stock.splice(+d.buy, 1); S.sound('coin'); } }
    else if (d.buypot) { var kind = d.buypot.slice(0, 2), cnt = d.buypot.length > 2 ? 5 : 1, pp = potPrice() * cnt; if (h.gold < pp) G.msg('金幣不夠', '#ff8080'); else { h.gold -= pp; h.pots[kind] += cnt; S.sound('coin'); } }
    else if (d.sellq) {
      var sq = d.sellq.split(':'), sk = sq.length > 1 ? sq[0] : 'inv', q = sq[sq.length - 1];
      if (G.L.town) sellWhere(listOf(sk), function (it) { return q === 'sock' ? it.sockets && it.q === 'normal' && !(it.runes || []).length : it.q === q && it.rune == null && !it.elixir && !it.sockets && !S.keepSpecial(it, S.Auto.cfg().keep); });
    }
    else if (d.sellview) {
      var vk = d.sellview, vl = listOf(vk), pick = new Set(viewIdx(vl, vk).map(function (i) { return vl[i]; }));
      var rare = 0; pick.forEach(function (it) { if (it.rune != null || it.q === 'set' || it.q === 'unique' || it.q === 'runeword' || it.elixir) rare++; });
      if (G.L.town && pick.size && confirm('賣掉目前篩選的 ' + pick.size + ' 件' + (rare ? '（其中 ' + rare + ' 件是符石 / 靈藥 / 套裝 / 暗金 / 符文之語）' : '') + '？')) sellWhere(vl, function (it) { return pick.has(it); });
    }
    else if (d.stash != null) { if (!putItem(SB(), h.inv[+d.stash], G.stashMode === 'shared' ? SHARED_MAX : STASH_MAX)) G.msg('倉庫已滿', '#ff8080'); else h.inv.splice(+d.stash, 1); }
    else if (d.unstash != null) { var got = SB()[+d.unstash]; if (!canPut(h.inv, got, INV_MAX)) G.msg('背包已滿', '#ff8080'); else { SB().splice(+d.unstash, 1); if (G.stashMode === 'shared') got.id = S.newId(); putItem(h.inv, got, INV_MAX); } }
    else if (d.reforge) reforge(d.reforge);
    else if (d.unsock) unsock(d.unsock);
    else if (d.gamble) gamble(d.gamble);
    else if (d.wwp != null) { close(); S.Relief.go(+d.wwp, +d.diff, 'wp'); return; }
    else if (d.wp) { close(); if (d.wp === 'town') enter(G.town, G.town.start.x, G.town.start.y); else goFloor(+d.wp, +d.diff); return; }
    hideTip();
    renderPanel();
    G.save();
  });
  $('panel').addEventListener('contextmenu', function (ev) {
    var t = ev.target.closest('[data-inv]');
    if (!t) return;
    ev.preventDefault();
    var h = G.hero, i = +t.dataset.inv, it = h.inv[i];
    if (G.L.town) { var val = S.itemValue(it) * (it.n || 1); h.gold += val; h.inv.splice(i, 1); S.sound('coin'); G.msg('賣掉 ' + S.itemName(it) + ((it.n || 1) > 1 ? ' ×' + it.n : '') + '，得到 ' + val + ' 金', '#f8d838'); }
    else { h.inv.splice(i, 1); S.dropItem(G.L, G.me.x, G.me.y, it); }
    hideTip(); renderPanel(); G.save();
  });
  $('panel').addEventListener('mouseover', function (ev) {
    var t = ev.target.closest('[data-inv],[data-uneq],[data-skill],[data-buy],[data-stash],[data-unstash],[data-reforge],[data-unsock],[data-pick],[data-rsi],[data-rput],[data-rwtip]');
    if (!t) { hideTip(); G.hoverSkill = null; return; }
    var h = G.hero, d = t.dataset, it = null;
    if (d.rwtip != null) { showTip(S.rwTooltip(S.RUNEWORDS[+d.rwtip]), ev); return; }
    if (d.pick) { var pq = d.pick.split(':'); it = listOf(pq[0])[+pq[1]]; }
    else if (d.rsi != null) { var rso = rsItems()[+d.rsi]; it = rso && rso.it; }
    else if (d.rput) { var rq = rsRef(d.rput); it = rq.list[rq.i]; }
    if (d.skill) { G.hoverSkill = d.skill; showTip(skillTip(d.skill), ev); return; }
    G.hoverSkill = null;
    if (d.inv != null) it = h.inv[+d.inv];
    else if (d.uneq) it = h.equip[d.uneq];
    else if (d.buy != null) it = G.stock[+d.buy];
    else if (d.stash != null) it = h.inv[+d.stash];
    else if (d.unstash != null) it = SB()[+d.unstash];
    else if (d.unsock) it = d.unsock.indexOf('inv:') === 0 ? h.inv[+d.unsock.slice(4)] : h.equip[d.unsock.slice(3)];
    else if (d.reforge) it = d.reforge.indexOf('inv:') === 0 ? h.inv[+d.reforge.slice(4)] : h.equip[d.reforge.slice(3)];
    if (!it) { hideTip(); return; }
    var tip = S.itemTooltip(it, h);
    if (d.buy != null) tip += '<div class="tt-h">售價 ' + S.itemValue(it) * 3 + ' 金</div>';
    if (d.reforge) tip += '<div class="tt-h">重鑄費用 ' + reforgeCost(it) + ' 金</div>';
    var cmp = !it.potion && (d.inv != null || d.buy != null) && (it.slot === 'ring1' ? h.equip.ring1 : h.equip[it.slot]);
    if (cmp) tip += '<hr><div class="tt-sub">身上的：</div>' + S.itemTooltip(cmp, h);
    showTip(tip, ev);
  });
  $('panel').addEventListener('mousemove', function (ev) { moveTip(ev); });
  $('panel').addEventListener('input', function (ev) {
    if (ev.target.id === 'adv-q' && S.Expert) { S.Expert.draft = ev.target.value; return; }
    if (ev.target.dataset && ev.target.dataset.nf) S.Advisor.noteInput(ev.target, G.hero);
  });
  $('panel').addEventListener('keydown', function (ev) {     // 問專家：Enter 送出、Shift+Enter 換行
    if (ev.target.id === 'adv-q' && ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing && S.Expert) { ev.preventDefault(); S.Expert.send(G.hero, ev.target.value, renderPanel); }
  });

  // 稀有藥水：點兩下才喝 (怕誤點)
  function drinkElixir(i) {
    var h = G.hero, it = h.inv[i];
    if (G.elixirArm !== it.id || (G.time || 0) - G.elixirArmT > 4) { G.elixirArm = it.id; G.elixirArmT = G.time || 0; G.msg('再點一次就會喝下 ' + S.itemName(it) + '：' + S.ELIXIRS[it.elixir].desc, S.itemColor(it)); return; }
    G.elixirArm = null;
    takeOne(h.inv, i);
    if (it.elixir === 'skill') {
      var n = 0; Object.keys(h.skills).forEach(function (k) { n += h.skills[k]; });
      h.skills = {}; h.skillPts += n; h.bar = [null, null, null, null, null, null, null, null]; h.aura = null;
      G.msg('你忘掉了所有技能，拿回 ' + n + ' 點技能點。', S.itemColor(it));
    } else {
      var m = h.attr.reduce(function (a, b) { return a + b; }, 0);
      h.attr = [0, 0, 0, 0]; h.statPts += m;
      G.msg('全身筋骨重塑，拿回 ' + m + ' 點能力點。', S.itemColor(it));
    }
    S.sound('loot_set'); G.refresh(); G.save(); renderPanel();
  }
  G.drinkElixir = drinkElixir;
  // 把選好的符石鑲進 it
  function trySocket(it) {
    var h = G.hero, ri = -1;
    h.inv.forEach(function (x, k) { if (x.id === G.runeSel) ri = k; });
    if (ri < 0) { G.runeSel = null; return false; }
    if (!it || !it.sockets) { G.msg('這件裝備沒有孔', '#ff8080'); return true; }
    if (it.q !== 'normal' || (it.runes || []).length >= it.sockets) { G.msg('孔已經滿了', '#ff8080'); return true; }
    var rune = h.inv[ri], stackN = rune.n || 1;
    if (h.lvl < S.RUNES[rune.rune].lvl) { G.msg('等級不足，要 ' + S.RUNES[rune.rune].lvl + ' 級才能用這顆符石', '#ff8080'); return true; }
    S.socketRune(it, takeOne(h.inv, ri)); G.runeSel = stackN > 1 ? rune.id : null;
    if (it.q === 'runeword') { G.msg('符文之語「' + S.itemName(it) + '」誕生了！', S.QUALITY.runeword.color); S.sound('loot_unique'); }
    else { G.msg('鑲入「' + S.RUNES[rune.rune].name + '」（' + it.runes.length + ' / ' + it.sockets + '）', '#e09040'); S.sound('equip'); }
    G.refresh();
    return true;
  }
  function equip(i) {
    var h = G.hero, it = h.inv[i];
    if (it.potion) { h.inv.splice(i, 1); h.pots[it.potion]++; return; }
    if (it.elixir) { drinkElixir(i); return; }
    if (it.rune != null) { G.runeSel = G.runeSel === it.id ? null : it.id; if (G.runeSel) G.msg('選好了「' + S.RUNES[it.rune].name + '」符石，再點一件有空孔的白色裝備（背包或身上）就會鑲進去', '#e09040'); return; }
    if (G.runeSel && trySocket(it)) return;
    if (h.lvl < it.req) { G.msg('等級不足（需要 ' + it.req + ' 級）', '#ff8080'); return; }
    if (it.pending) { G.msg('這件暗金裝備還在鑑定中', '#d8a040'); return; }
    var slot = it.slot;
    if (slot === 'ring1') slot = !h.equip.ring1 ? 'ring1' : !h.equip.ring2 ? 'ring2' : 'ring1';
    var old = h.equip[slot];
    h.equip[slot] = it;
    h.inv.splice(i, 1);
    if (old) h.inv.splice(i, 0, old);
    S.sound('equip');
    G.refresh();
  }
  function learn(id) {
    var h = G.hero, sk = S.SKILLS[id];
    if (!S.canLearn(h, id)) {
      if (h.lvl < sk.req) G.msg('需要 ' + sk.req + ' 級', '#ff8080');
      else if (sk.pre && !h.skills[sk.pre]) G.msg('要先學會「' + S.SKILLS[sk.pre].name + '」', '#ff8080');
      else if (!h.skillPts) G.msg('沒有技能點了（升級獲得）', '#ff8080');
      return;
    }
    var first = !h.skills[id];
    h.skills[id] = (h.skills[id] || 0) + 1;
    h.skillPts--;
    if (first && sk.type !== 'passive' && h.bar.indexOf(id) < 0) {
      var e = h.bar.indexOf(null);
      if (e >= 0) h.bar[e] = id;
    }
    S.sound('click');
    G.refresh();
  }
  function assign(slot, id) {
    var h = G.hero, sk = S.SKILLS[id];
    if (!h.skills[id] || sk.type === 'passive') { G.msg(sk.type === 'passive' ? '被動技能不用設定快捷鍵' : '還沒學會這個技能', '#ff8080'); return; }
    var old = h.bar.indexOf(id);
    if (old >= 0) h.bar[old] = h.bar[slot];
    h.bar[slot] = id;
    renderPanel(); G.save();
  }
  function unsocketCost() { return Math.round(200 + G.hero.lvl * G.hero.lvl * 4); }
  function unsock(ref) {
    var h = G.hero, it = ref.indexOf('inv:') === 0 ? h.inv[+ref.slice(4)] : h.equip[ref.slice(3)], c = unsocketCost();
    if (!it) return;
    if (h.gold < c) { G.msg('金幣不夠（要 ' + c + '）', '#ff8080'); return; }
    h.gold -= c; S.unsocket(it); S.sound('coin'); G.msg('敲掉了符石：' + S.itemName(it), '#a8a8a8'); G.refresh();
  }
  function reforgeCost(it) { return Math.round(S.itemValue(it) * 1.5); }
  function reforge(ref) {
    var h = G.hero, it = ref.indexOf('inv:') === 0 ? h.inv[+ref.slice(4)] : h.equip[ref.slice(3)];
    var cost = reforgeCost(it);
    if (h.gold < cost) { G.msg('金幣不夠（要 ' + cost + '）', '#ff8080'); return; }
    h.gold -= cost;
    var fresh = S.makeItem(it.ilvl, it.q, { slot: it.slot, kind: it.kind, cls: h.cls });
    it.aff = fresh.aff; if (fresh.rname) it.rname = fresh.rname;
    S.sound('equip');
    G.msg('重鑄完成：' + S.itemName(it), S.itemColor(it));
    G.refresh();
  }
  function gamble(slot) {
    var h = G.hero, price = gamblePrice();
    if (h.gold < price) { G.msg('金幣不夠（要 ' + price + '）', '#ff8080'); return; }
    if (h.inv.length >= INV_MAX) { G.msg('背包已滿', '#ff8080'); return; }
    h.gold -= price;
    var r = Math.random(), q = r < 0.003 ? 'unique' : r < 0.007 ? 'set' : r < 0.18 ? 'rare' : 'magic';
    var it = S.makeItem(Math.max(1, h.lvl + S.DIFFS[h.diff].mlvl * 0 + Math.floor(Math.random() * 5) - 2), q, { slot: slot, cls: h.cls });
    h.inv.push(it);
    S.sound(q === 'magic' ? 'coin' : 'loot_' + q);
    G.msg('賭到：' + S.itemName(it), S.itemColor(it));
  }

  // ---- 提示框 ----
  function showTip(html, ev) { var t = $('tip'); t.innerHTML = html; t.hidden = false; moveTip(ev); }
  function moveTip(ev) {
    var t = $('tip'); if (t.hidden) return;
    var x = ev.clientX + 16, y = ev.clientY + 12, r = t.getBoundingClientRect();
    if (x + r.width > window.innerWidth - 8) x = ev.clientX - r.width - 16;
    if (y + r.height > window.innerHeight - 8) y = Math.max(8, window.innerHeight - r.height - 8);
    t.style.left = x + 'px'; t.style.top = y + 'px';
  }
  function hideTip() { $('tip').hidden = true; }

  // ======================= 介面 (HUD) =======================
  var lastMsg = {};
  G.msg = function (txt, color) {
    var now = Date.now();
    if (lastMsg[txt] && now - lastMsg[txt] < 2000) return;    // 同一句話 2 秒內不重複
    lastMsg[txt] = now;
    var box = $('msgs'), d = document.createElement('div');
    d.textContent = txt; d.style.color = color || '#e8e8f0';
    box.appendChild(d);
    while (box.children.length > 6) box.removeChild(box.firstChild);
    setTimeout(function () { d.classList.add('fade'); }, 5000);
    setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 7000);
  };
  function updateTopbar() {
    var L = G.L, h = G.hero;
    if (L.maze) { $('where').textContent = L.areaName + (L.bossFloor ? '（首領）' : ''); return; }
    if (L.relief) { $('where').textContent = (h.diff ? S.DIFFS[h.diff].name + '・' : '') + '天下行・' + L.areaName; return; }
    $('where').textContent = L.town ? '營地' : (h.diff ? S.DIFFS[h.diff].name + '・' : '') + L.theme.name + '・' + (L.side ? L.areaName : areaName(L.floor)) + (L.bossFloor ? '（首領）' : '');
  }
  var hudT = 0;
  function updateHud() {
    var h = G.hero, me = G.me, st = G.st;
    var ab = $('btn-auto'); ab.classList.toggle('on', S.Auto.on); ab.textContent = S.Auto.on ? '自動：' + (S.Auto.state || '…') : '自動練功';
    $('hp-fill').style.height = (100 * me.hp / me.maxHp) + '%';
    $('mp-fill').style.height = (100 * me.mp / me.maxMp) + '%';
    $('hp-txt').textContent = Math.max(0, Math.round(me.hp)) + '/' + me.maxHp;
    $('mp-txt').textContent = Math.round(me.mp) + '/' + me.maxMp;
    $('xp-fill').style.width = (100 * h.xp / S.xpNeed(h.lvl)) + '%';
    $('lvl').textContent = h.lvl + ' 級';
    $('gold').textContent = h.gold + ' 金';
    $('pot-hp').textContent = h.pots.hp; $('pot-mp').textContent = h.pots.mp;
    $('pts').textContent = (h.statPts ? '能力點 ' + h.statPts + '　' : '') + (h.skillPts ? '技能點 ' + h.skillPts : '');
    var bar = '';
    h.bar.forEach(function (id, i) {
      var sk = id && S.SKILLS[id], cd = sk && sk.cd ? (me.cds[id] || 0) : 0, mp = sk ? (sk.mp || 0) + Math.floor(S.slvl(h, id) / 4) : 0;
      bar += '<button class="bslot' + (G.rightSlot === i ? ' sel' : '') + (sk && me.mp < mp ? ' nomp' : '') + (sk && h.aura === id ? ' on' : '') + (sk ? ' t-' + sk.type : '') + '" data-slot="' + i + '">' +
             '<kbd>' + (i + 1) + '</kbd>' + (sk ? '<b>' + sk.name + '</b>' : '') + (cd > 0 ? '<i style="height:' + (100 * cd / sk.cd) + '%"></i>' : '') + '</button>';
    });
    if ($('bar').innerHTML !== bar) $('bar').innerHTML = bar;
    var buffs = me.buffs.filter(function (b) { return b.name && b.t < 1e8; }).map(function (b) { return '<span>' + b.name + ' ' + Math.ceil(b.t) + '</span>'; });
    if (h.aura) buffs.unshift('<span class="aura">' + S.SKILLS[h.aura].name + '</span>');
    var nMin = G.L.ents.filter(function (e) { return e.kind === 'minion' && !e.dead; }).length;
    if (nMin) buffs.push('<span>召喚物 ' + nMin + '</span>');
    var bh = buffs.join('');
    if ($('buffs').innerHTML !== bh) $('buffs').innerHTML = bh;
  }
  $('bar').addEventListener('click', function (ev) { var b = ev.target.closest('[data-slot]'); if (b) { G.rightSlot = +b.dataset.slot; } });
  $('pot-hp-btn').addEventListener('click', function () { drink('hp'); });
  $('pot-mp-btn').addEventListener('click', function () { drink('mp'); });

  // ======================= 主迴圈 =======================
  var last = 0, saveT = 0;
  function frame(t) {
    requestAnimationFrame(frame);
    var dt = Math.min(0.05, (t - last) / 1000 || 0);
    last = t;
    if (!G.hero || !G.L) return;
    if (G.dead) {
      G.dead -= dt;
      if (G.dead <= 0) {
        G.dead = 0; G.me.dead = false; G.me.buffs = [];
        G.L.ents.forEach(function (e) { if (e.kind === 'minion') e.dead = true; });
        enter(G.town, G.town.start.x, G.town.start.y);
        G.refresh(); G.me.hp = G.me.maxHp; G.me.mp = G.me.maxMp;
      }
    }
    findHover();
    // 按住左鍵：持續往滑鼠方向走
    if (mouse.down && !G.me.dead && (!G.pending || (!G.pending.target && !G.pending.obj && !G.pending.item))) {
      G.moveT = (G.moveT || 0) - dt;
      if (G.moveT <= 0) { G.moveT = 0.15; var w = worldMouse(); G.me.path = S.findPath(G.L, G.me.x, G.me.y, w.x, w.y, 2500); }
    }
    if (mouse.right && !G.me.busy) castRight();
    S.Auto.tick(dt);
    G.update(dt);
    Rd.draw(canvas);
    hudT -= dt;
    if (hudT <= 0) { hudT = 0.1; updateHud(); }
    saveT += dt;
    if (saveT > 30) { saveT = 0; G.save(); }
  }
  window.addEventListener('resize', function () { if (!$('game').hidden) Rd.resize(canvas); });
  function renderAll() { updateHud(); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  S.startGame = startGame;    // 測試用
  G.api = { putItem: putItem, canPut: canPut, townPortal: townPortal, drink: drink, potPrice: potPrice, INV_MAX: INV_MAX, STASH_MAX: STASH_MAX, open: open };
  $('panel').addEventListener('change', function (ev) {
    var vt = ev.target.closest('[data-vf]');
    if (vt) { var vp = vt.dataset.vf.split(':'); vf(vp[0])[vp[1]] = vt.value; if (vp[0] === 'stash') G.stashPage = 0; renderPanel(); return; }
    var t = ev.target.closest('[data-aset]'); if (!t) return;
    var c = S.Auto.cfg(), k = t.dataset.aset;
    c[k] = t.type === 'checkbox' ? t.checked : /^\d+$/.test(t.value) ? +t.value : t.value;
    G.save(); renderPanel();
  });
  $('btn-auto').addEventListener('click', function () { toggle('auto'); });
  S.storeInit().then(showTitle);
  requestAnimationFrame(frame);
})(window.Sango);

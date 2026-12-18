// 支線區域：每幕野外都有 2 個洞口，走得到；支線地圖入口走得到區域之主
global.window = {}; const vm = require('vm'), fs = require('fs'), path = require('path');
for (const f of ['data.js', 'beasts.js', 'trees.js', 'items.js', 'world.js']) vm.runInThisContext(fs.readFileSync(path.join(__dirname, '../js/', f), 'utf8'));
const S = window.Sango; let bad = 0;
function ok(c, m) { if (!c) { bad++; console.log('FAIL', m); } }
for (let act = 0; act < 6; act++) for (let diff = 0; diff < 3; diff++) for (let s = 1; s <= 4; s++) {
  const O = S.makeOutdoor(act, diff, act * 1000 + diff * 100 + s);
  const doors = O.objs.filter(o => o.kind === 'sidedoor');
  ok(doors.length === 2, `act ${act} seed ${s}: ${doors.length} side doors`);
  const d = O.dist(Math.floor(O.start.x), Math.floor(O.start.y));
  doors.forEach(o => {
    ok(d[Math.floor(o.y) * O.w + Math.floor(o.x)] > 0, `act ${act} seed ${s}: door ${o.to} unreachable`);
    ok(!O.solid(o.x, o.y + 1.2), `act ${act}: exit spot below door ${o.to} solid`);
    const A = S.AREAS[o.to]; ok(O.zoneId[Math.floor(o.y) * O.w + Math.floor(o.x)] === A.k, `door ${o.to} in zone ${O.zoneId[Math.floor(o.y) * O.w + Math.floor(o.x)]} not ${A.k}`);
    const L = S.makeSide(o.to, diff, s * 77 + o.to);
    const up = L.objs.find(x => x.kind === 'up'), b = L.sideBossAt, dd = L.dist(Math.floor(L.start.x), Math.floor(L.start.y));
    ok(up && up.to === A.from && up.side === o.to, 'up link');
    ok(dd[b.y * L.w + b.x] > 0, `side ${o.to}: boss unreachable`);
    ok(Math.hypot(up.x - L.start.x, up.y - L.start.y) < 3, 'start next to the way out');
    ok(L.spawns.filter(x => x.sideBoss).length === 1, 'one side boss');
    ok(!L.objs.some(x => x.kind === 'exit' || x.kind === 'waypoint'), 'no main-path exits in a side area');
    if (A.side === 'nest') ok(new Set(L.spawns.map(x => x.type)).size === 1, 'nest has one monster type');
    if (A.side === 'vault') ok(L.objs.filter(x => x.kind === 'chest').length >= 8, 'vault has many chests');
    if (A.side === 'shrine') ok(L.objs.filter(x => x.kind === 'shrine').length >= 4, 'shrine has many shrines');
    ok(L.mlvl === A.lvl + S.DIFFS[diff].mlvl, 'monster level follows the zone');
  });
}
console.log(bad ? bad + ' failures' : 'ok   side areas: 6 acts x 3 diffs x 4 seeds, doors reachable, bosses reachable');
process.exit(bad ? 1 : 0);

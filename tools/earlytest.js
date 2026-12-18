// 開新角色時：第一個區域的怪要打得死。node tools/earlytest.js
const fs = require('fs'), path = require('path'), vm = require('vm');
global.window = {};
for (const f of ['data.js', 'beasts.js', 'trees.js', 'items.js', 'world.js', 'game.js', 'legend.js', 'wild.js', 'catalog.js', 'events.js']) vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'), { filename: f });
const S = window.Sango, G = S.G;
const A = S.AREAS[1]; const L = S.makeArea ? S.makeArea(1, 0) : S.makeFloor(1, 0, 1);
G.L = L;
console.log('area1 mlvl', L.mlvl, 'mobs', L.theme.mobs.join(','));
for (const cls of S.CLASS_KEYS) {
  G.hero = S.newHero(cls); G.me = new S.Ent({ kind: 'hero', side: 0, x: 5, y: 5, hp: 1, maxHp: 1, mp: 1, maxMp: 1, scale: 1, lvl: 1 }); L.ents.push(G.me);
  G.refresh ? G.refresh() : null; const st = S.heroStats ? S.heroStats(G.hero, G.me) : G.st; G.st = st;
  const row = [];
  for (const type of L.theme.mobs) {
    const m = S.spawnMonster(L, type, 6, 5, {});
    let dealt = 0; for (let i = 0; i < 50; i++) { const h0 = m.hp; m.hp = 1e9; S.hit(G.me, m, S.weaponPacket(null, 1), { melee: 1 }); dealt += 1e9 - m.hp; m.hp = h0; }
    row.push(type + ' hp ' + Math.round(m.maxHp) + ' def ' + m.def + ' hit ' + (dealt / 50).toFixed(1) + ' → ' + (m.maxHp / (dealt / 50)).toFixed(1) + ' hits; mon dmg ' + m.dmg.toFixed(1));
    m.dead = true;
  }
  console.log(cls, 'wpn', JSON.stringify(G.hero.equip.weapon.dmg), 'life', st && st.lifeMax, '\n   ' + row.join('\n   '));
}

// 新角色第一場戰鬥：每個職業都要打得贏第一張地圖的怪。node tools/firstfight.mjs [職業,...]
import { createRequire } from 'module';
const require = createRequire('C:/WulinBricks/package.json');
const puppeteer = require('puppeteer-core'); const fs = require('fs'), path = require('path');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '..');
const only = process.argv[2] ? process.argv[2].split(",") : null;
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' });
const page = await b.newPage(); await page.setViewport({ width: 1200, height: 760 });
const errs = []; page.on('pageerror', e => errs.push(e.message));
await page.setRequestInterception(true);
page.on('request', r => { const u = new URL(r.url()); if (u.host !== 'local.test') return r.abort(); const f = path.join(root, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname));
  const ext = path.extname(f); r.respond({ status: fs.existsSync(f) ? 200 : 404, contentType: { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' }[ext] || 'application/octet-stream', body: fs.existsSync(f) ? fs.readFileSync(f) : '' }); });
const wait = ms => new Promise(r => setTimeout(r, ms));
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
await page.goto('http://local.test/'); await wait(400);
await page.evaluate(() => { for (let i = 0; i < 12; i++) localStorage.removeItem('abyss-slot-' + i); });
const classes = only || await page.evaluate(() => Sango.CLASS_KEYS);
for (const cls of classes) {
  await page.goto('http://local.test/'); await wait(300);
  await page.evaluate(() => { for (let i = 0; i < 12; i++) localStorage.removeItem('abyss-slot-' + i); });
  await page.reload(); await wait(300);
  await page.click('[data-new="0"]'); await wait(200); await page.click('[data-cls="' + cls + '"]'); await wait(400);
  const r = await page.evaluate(async () => {
    const G = Sango.G, S = Sango; G.goFloor(1, 0); const L = G.L, me = G.me;
    const info = { life: me.maxHp, hp: me.hp, def: G.st.def, wpn: G.hero.equip.weapon && G.hero.equip.weapon.dmg, res: [G.st.resFire, G.st.resCold], aps: G.st.aps, ranged: !!G.st.ranged };
    // 等第一隻怪靠近，記錄受到的傷害
    const taken = []; const oh = S.hit; S.hit = function (src, t, pk, o) { const h0 = t.hp, r = oh.apply(this, arguments); if (t === me) taken.push(Math.round((h0 - t.hp) * 10) / 10); return r; };
    L.ents.forEach(e => { if (e.kind === 'mon') e.dead = true; }); L.spawns = [];
    let foe = null; for (let k = 0; k < 60 && !foe; k++) { const x = me.x + 2 + k % 3, y = me.y + (k % 5) - 2; if (!L.solid(x, y) && L.los(me.x, me.y, x, y)) foe = S.spawnMonster(L, 'wolf', x, y, {}); }
    foe.awake = true; info.foeHp = Math.round(foe.maxHp); info.foeDmg = Math.round(foe.dmg * 10) / 10;
    const t0 = performance.now();
    while (!foe.dead && !me.dead && performance.now() - t0 < 15000) { G.pending = { target: foe, keep: true, melee: !G.st.ranged }; await new Promise(r => setTimeout(r, 100)); }
    S.hit = oh;
    return Object.assign(info, { killed: foe.dead, died: me.dead, hpLeft: Math.round(me.hp), secs: Math.round((performance.now() - t0) / 100) / 10, taken: taken.slice(0, 8), foeLeft: Math.round(foe.hp) });
  });
  ok(r.killed && !r.died, cls + ' ' + JSON.stringify(r));
}
ok(!errs.length, 'no page errors ' + errs.slice(0, 3));
await b.close();

// 瀏覽器測試：選角、進地城、戰鬥、打開各面板、截圖。node tools/browsertest.mjs [截圖資料夾]
import { createRequire } from 'module';
const require = createRequire('C:/WulinBricks/package.json');
const puppeteer = require('puppeteer-core'); const fs = require('fs'), path = require('path');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '..');
const shots = process.argv[2];
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' });
const page = await b.newPage(); await page.setViewport({ width: 1400, height: 860 });
const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await page.setRequestInterception(true);
page.on('request', r => { const u = new URL(r.url()); if (u.host !== 'local.test') return r.abort(); const f = path.join(root, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname));
  const ext = path.extname(f); r.respond({ status: fs.existsSync(f) ? 200 : 404, contentType: { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' }[ext] || 'application/octet-stream', body: fs.existsSync(f) ? fs.readFileSync(f) : '' }); });
const wait = ms => new Promise(r => setTimeout(r, ms));
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const shot = async n => { if (shots) await page.screenshot({ path: path.join(shots, n + '.png') }); };
// 閃現帶召喚物：各種瞬間移動之後，召喚物都要在主角身邊
await page.goto('http://local.test/'); await wait(400);
async function hero(cls) {
  await page.evaluate(() => { for (let i = 0; i < 12; i++) localStorage.removeItem('abyss-slot-' + i); }); await page.reload(); await wait(400);
  await page.click('[data-new="0"]'); await wait(200); await page.click('[data-cls="' + cls + '"]'); await wait(400);
  return page.evaluate(() => { const S = Sango, G = S.G, h = G.hero; while (h.lvl < 30) S.gainXp(S.xpNeed(h.lvl) - h.xp + 1); G.refresh(); G.onHeroDeath = () => { G.me.dead = false; G.me.hp = G.me.maxHp; }; G.goFloor(4); return true; });
}
// 在主角身邊召 3 隻狼，找一個遠處看得到的空地
const prep = () => page.evaluate(() => { const S = Sango, G = S.G, L = G.L, me = G.me;
  L.ents = L.ents.filter((e) => e === me || e.kind === 'minion');
  for (let k = 0; k < 5000; k++) { const x = 4 + Math.random() * (L.w - 8), y = 4 + Math.random() * (L.h - 8); if (L.solid(x, y)) continue;
    const a = Math.random() * 6.28, fx = x + Math.cos(a) * 6, fy = y + Math.sin(a) * 6; if (L.solid(fx, fy) || !L.los(x, y, fx, fy)) continue;
    me.x = x; me.y = y; window._far = { x: fx, y: fy }; break; }
  G.update(1 / 60);
  L.ents.filter((e) => e.kind === 'minion').forEach((e) => { e.dead = true; });
  for (let i = 0; i < 3; i++) { const w = S.summon({ id: 'test.wolf', minion: 'wolf', dur: 60 }, 1, me.x + 0.6 * i - 0.6, me.y + 0.7); w.life = 60; }
  G.update(1 / 60); return window._far; });
const check = (name) => page.evaluate((name) => { const G = Sango.G, me = G.me; for (let i = 0; i < 3; i++) G.update(1 / 60);
  const ms = G.L.ents.filter((e) => e.kind === 'minion' && !e.dead), d = ms.map((m) => +Math.hypot(m.x - me.x, m.y - me.y).toFixed(1));
  return { name, n: ms.length, d, ok: ms.length === 3 && d.every((v) => v < 3), solid: ms.some((m) => G.L.solid(m.x, m.y)) }; }, name);
const res = [];
// 1. 閃現技能 (任何職業有 blink 的 dash)
const bl = await page.evaluate(() => { const S = Sango; const id = Object.keys(S.SKILLS).find((k) => S.SKILLS[k].blink && S.SKILLS[k].type === 'dash'); return { id, cls: S.SKILLS[id].cls }; });
await hero(bl.cls); await prep();
await page.evaluate((id) => { const S = Sango, G = S.G, h = G.hero, me = G.me; h.skills[id] = 5; G.refresh(); me.mp = me.maxMp; me.busy = 0; Object.keys(me.cds || {}).forEach((k) => me.cds[k] = 0); window._x0 = [me.x, me.y]; S.cast(id, window._far.x, window._far.y, null); }, bl.id);
res.push(Object.assign(await check('閃現技能 ' + bl.id), await page.evaluate(() => ({ moved: +Math.hypot(Sango.G.me.x - window._x0[0], Sango.G.me.y - window._x0[1]).toFixed(1) }))));
// 2. 方士走遠路自動瞬移、3. 刺客走路閃現
for (const cls of ['elementalist', 'assassin']) {
  await hero(cls); await prep();
  await page.evaluate(() => { const S = Sango, G = S.G, me = G.me; window._x0 = [me.x, me.y]; me.path = S.findPath(G.L, me.x, me.y, window._far.x, window._far.y, 4000); for (let i = 0; i < 12; i++) G.update(1 / 60); });
  res.push(Object.assign(await check(cls + ' 走路瞬移'), await page.evaluate(() => ({ moved: +Math.hypot(Sango.G.me.x - window._x0[0], Sango.G.me.y - window._x0[1]).toFixed(1) }))));
}
// 4. 刺客普攻影襲：瞬移到怪背後
await page.evaluate(() => { const S = Sango, G = S.G, L = G.L, me = G.me; const e = S.spawnMonster(L, 'bandit', window._far.x, window._far.y, {}); e.pat = null; e.hp = e.maxHp = 1e7; me.busy = 0; me.shadowCd = 0;
  for (let i = 0; i < 40; i++) { me.x = me.x; } window._x0 = [me.x, me.y]; G.pending = null; S.attack(e, e.x, e.y); });
res.push(Object.assign(await check('刺客影襲'), await page.evaluate(() => ({ moved: +Math.hypot(Sango.G.me.x - window._x0[0], Sango.G.me.y - window._x0[1]).toFixed(1) }))));
for (const r of res) ok(r.moved > 1.5 ? r.ok && !r.solid : true, r.name + '：主角移動 ' + r.moved + ' 格，召喚物 ' + r.n + ' 隻距離 ' + r.d.join('/') + (r.moved > 1.5 ? '' : '（這次沒有瞬移，略過）'));
ok(res.filter((r) => r.moved > 1.5).length >= 3, '至少三種瞬移有測到');
ok(!errs.length, '沒有錯誤 ' + errs.slice(0, 3).join(' | '));
await b.close();

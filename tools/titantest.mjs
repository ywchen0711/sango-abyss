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
await page.goto('http://local.test/'); await wait(500);
// 超巨型巨獸 + 新怪物形體
await page.evaluate(() => { for (let i = 0; i < 12; i++) localStorage['removeItem']('abyss-slot-' + i); });
await page.reload(); await wait(400);
await page.click('[data-new="0"]'); await wait(200);
await page.click('[data-cls="guardian"]'); await wait(500);
// 主角不會死 (絕學的增益會重算生命上限，所以不能只靠把上限設很高)
await page.evaluate(() => { const G = Sango.G; G.onHeroDeath = () => { G.me.dead = false; G.me.hp = G.me.maxHp; }; setInterval(() => { if (G.me) G.me.hp = G.me.maxHp; }, 50); });
const m = await page.evaluate(() => { const S = Sango; const ks = ['mammoth', 'crystal', 'hydra', 'scorpion', 'centipede', 'raptor', 'wraith', 'mantis', 'jelly', 'urchin', 'flame', 'hornbug'];
  return { n: Object.keys(S.MONSTERS).filter(k => S.MONSTERS[k].beast).length, sprites: ks.filter(k => S.SPRITE_DATA['b_' + k] && S.SPRITE_DATA['b_' + k].length === 2).length,
           inThemes: ks.every(k => S.THEMES.some(t => t.mobs.some(id => id.indexOf(k) === 0))) }; });
ok(m.n === 88 && m.sprites === 12 && m.inThemes, '新怪物 12 種形體 × 4 色，都分到地區 ' + JSON.stringify(m));
// 野外第 3 區有巨獸洞口
const door = await page.evaluate(() => { const S = Sango, out = []; for (let act = 1; act <= 5; act++) { const L = S.makeOutdoor(act, 0, 1234 + act); out.push(L.objs.some(o => o.kind === 'sidedoor' && o.to === 120 + act)); } return out; });
ok(door.every(Boolean), '第 2~6 章野外都有巨獸洞口 ' + door);
for (const [i, k] of ['turtle', 'bones', 'worm', 'kraken', 'dragon'].entries()) {
  const act = i + 1;
  const r = await page.evaluate((act) => { const S = Sango, G = S.G, h = G.hero; h.lvl = 60; G.refresh();
    G.goFloor(120 + act, 0, { at: 'start' }); const L = G.L, Ti = L.titan;
    let body = 0; for (let j = 0; j < L.tiles.length; j++) if (L.tiles[j] === 6) body++;
    const path = L.dmap[Math.floor(Ti.cy + 3) * L.w + Math.floor(Ti.cx)];
    G.me.x = Ti.cx; G.me.y = Ti.cy + 1.5; G.me.path = null; G.me.maxHp = G.me.hp = 1e9;
    return { k: Ti && Ti.k, body, path, name: L.areaName }; }, act);
  ok(r.k === k && r.body > 60 && r.path > 0, k + ' 地圖：身體 ' + r.body + ' 格、走得到競技場 (' + r.path + ')');
  await wait(4500);
  const s = await page.evaluate(() => { const G = Sango.G, L = G.L, Ti = L.titan; G.me.hp = G.me.maxHp; return { awake: Ti.awake, parts: Ti.parts.length, areas: L.areas.length + L.projs.length, hidden: Ti.hidden.length }; });
  ok(s.awake && s.parts >= 2, k + ' 甦醒、部位 ' + s.parts + '、攻擊中 ' + s.areas);
  if (shots) await page.screenshot({ path: path.join(shots, 'titan_' + k + '.png') });
  // 把部位全部打倒 (巨蛸還有第二階段)
  for (let round = 0; round < 3; round++) {
    await page.evaluate(() => { const S = Sango, G = S.G, Ti = G.L.titan; Ti.hidden.forEach(e => { e.hideT = 0; }); Ti.parts.forEach(e => { if (!e.dead && G.L.ents.indexOf(e) >= 0) S.hit(G.me, e, { magic: 1e12 }, {}); }); });
    await wait(1600);
  }
  const d = await page.evaluate(() => { const G = Sango.G, L = G.L; return { dead: L.titan.dead, clear: L.sideClear, items: L.items.filter(i => i.it && (i.it.q === 'unique' || i.it.q === 'set')).length, phase: L.titan.phase }; });
  ok(d.dead && d.clear && d.items >= 3, k + ' 討伐成功、掉落傳奇/套裝 ' + d.items + (k === 'kraken' ? '，第二階段 ' + d.phase : ''));
}
ok(!errs.length, '沒有錯誤 ' + errs.slice(0, 3).join(' | '));
// 圖鑑
await page.goto('http://local.test/gallery.html'); await wait(800);
const tabs = await page.$$eval('[data-tab]', l => l.map(e => e.dataset.tab));
if (tabs.indexOf('monsters') >= 0) { await page.click('[data-tab="monsters"]'); await wait(800); }
const gt = await page.evaluate(() => document.body.innerText.indexOf('超巨型巨獸') >= 0);
ok(gt, '圖鑑有超巨型巨獸');
if (shots) { await page.evaluate(() => { const h = [...document.querySelectorAll('h2')].find(e => e.textContent.indexOf('超巨型') >= 0); h && h.scrollIntoView(); }); await wait(300); await page.screenshot({ path: path.join(shots, 'titan_gallery.png') }); }
ok(!errs.length, '圖鑑沒有錯誤 ' + errs.slice(0, 3).join(' | '));
await b.close();

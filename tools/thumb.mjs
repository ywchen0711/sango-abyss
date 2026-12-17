// 縮圖：node tools/thumb.mjs out.png
import { createRequire } from 'module';
const require = createRequire('C:/WulinBricks/package.json');
const puppeteer = require('puppeteer-core'); const fs = require('fs'), path = require('path');
const root = 'C:/pixellab/abyss';
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' });
const page = await b.newPage(); await page.setViewport({ width: 960, height: 540, deviceScaleFactor: 2 });
await page.setRequestInterception(true);
page.on('request', r => { const u = new URL(r.url()); if (u.host !== 'local.test') return r.abort(); const f = path.join(root, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname));
  const ext = path.extname(f); r.respond({ status: 200, contentType: { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }[ext] || 'application/octet-stream', body: fs.existsSync(f) ? fs.readFileSync(f) : '' }); });
const wait = ms => new Promise(r => setTimeout(r, ms));
await page.goto('http://local.test/'); await wait(400);
await page.evaluate(() => {
  const S = Sango, G = S.G, h = S.newHero('necro', '鬼師'); h.lvl = 22; h.skillPts = 0;
  ['raiseSkeleton', 'raiseMage', 'corpseGolem', 'boneSpear', 'poisonNova', 'summonMastery', 'weaken'].forEach(k => h.skills['necro.' + k] = 6);
  h.bar = ['necro.boneSpear', 'necro.poisonNova', 'necro.raiseSkeleton', 'necro.raiseMage', 'necro.corpseGolem', 'necro.weaken', null, null];
  S.startGame(2, h); G.goFloor(12, 0); S.Render.zoom = 2.5;
  G.refresh(); G.me.hp = G.me.maxHp; G.me.mp = 9999; G.me.maxMp = 9999;
  for (let i = 0; i < 4; i++) S.cast('necro.raiseSkeleton', G.me.x + 1, G.me.y); 
  for (let i = 0; i < 2; i++) { G.me.busy = 0; S.cast('necro.raiseMage', G.me.x - 1, G.me.y); }
  G.me.busy = 0; S.cast('necro.corpseGolem', G.me.x, G.me.y + 1);
  const types = ['zombie', 'skelBow', 'ghost', 'tombGuard'];
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28; const x = G.me.x + Math.cos(a) * 5, y = G.me.y + Math.sin(a) * 3.5; if (!G.L.solid(x, y)) { const m = S.spawnMonster(G.L, types[i % 4], x, y, i === 0 ? { elite: 'unique' } : {}); m.awake = true; } }
  for (let i = 0; i < 5; i++) S.dropItem(G.L, G.me.x + 2, G.me.y + 2, S.makeItem(20, ['rare', 'unique', 'magic'][i % 3], { cls: 'necro' }));
  window.__hold = true;
});
await wait(1600);
await page.evaluate(() => { const S = Sango, G = S.G; G.me.busy = 0; const f = S.nearestEnemy(G.me, 0, 9); if (f) S.cast('necro.boneSpear', f.x, f.y, f); });
await wait(200);
await page.evaluate(() => { const S = Sango, G = S.G; G.me.busy = 0; S.cast('necro.poisonNova', G.me.x, G.me.y); });
await wait(150);
await page.screenshot({ path: process.argv[2] });
await b.close();

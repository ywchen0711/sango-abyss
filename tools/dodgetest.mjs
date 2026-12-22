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
// 自動練功躲法術圈：每秒在主角腳下丟一個 1 秒後爆炸的圈 (怪物的預警圈 / 煉獄隕石 / 持續燃燒地面)
await page.goto('http://local.test/'); await wait(400);
await page.evaluate(() => { for (let i = 0; i < 12; i++) localStorage.removeItem('abyss-slot-' + i); }); await page.reload(); await wait(400);
await page.click('[data-new="0"]'); await wait(200); await page.click('[data-cls="' + (process.argv[3] || 'berserker') + '"]'); await wait(400);
const run = (auto, kind) => page.evaluate(async (auto, kind) => {
  const S = Sango, G = S.G; G.goFloor(1, 0); await new Promise((r) => setTimeout(r, 300));
  const me = G.me, L = G.L; G.onHeroDeath = () => {};
  const src = L.ents.find((e) => e.kind === 'mon'); 
  if (S.Auto.on !== auto) S.Auto.toggle(auto);
  let hits = 0, n = 0; const orig = S.hit;
  S.hit = function (a, t, pk, o) { if (t === me && o && o.zoneTest) { hits++; (window._hs = window._hs || []).push(G.st.speed.toFixed(1) + '|' + (S.Auto.dodgeTo ? Math.hypot(S.Auto.dodgeTo.x - me.x, S.Auto.dodgeTo.y - me.y).toFixed(2) : '-') + '|' + G.L.areas.length + '|' + S.Auto.state + '|busy' + me.busy.toFixed(2) + '|path' + (me.path ? me.path.length : 0) + '|pend' + !!G.pending); } return orig.apply(this, arguments); };
  const iv = setInterval(() => { me.hp = me.maxHp; n++;
    const r = kind === 'big' ? 2.4 : 1.4;
    S.areaAt(me.x, me.y, { r: r, side: 1, src: src, delay: 0.9, dur: kind === 'pool' ? 3 : 0, color: '#c04040', warn: kind === 'warn' ? 1 : 0, fire: kind !== 'warn', pkFn: () => ({ fire: 1 }), o: { zoneTest: 1 } });
  }, 1100);
  await new Promise((r) => setTimeout(r, 12000));
  clearInterval(iv); S.hit = orig; S.Auto.toggle(false);
  const hs = window._hs; window._hs = []; return { hits, n, dodges: S.Auto.dodges || 0, hs: auto ? (hs || []).slice(0, 12) : 0 };
}, auto, kind);
for (const kind of (process.argv[4] || 'warn,big,pool').split(',')) {
  const off = await run(false, kind), on = await run(true, kind);
  console.log(kind, 'off', JSON.stringify(off), 'on', JSON.stringify(on));
  ok(on.hits <= Math.max(1, off.hits * 0.3), kind + '：自動練功躲開法術圈（被打 ' + on.hits + ' 次 / 不躲 ' + off.hits + ' 次）');
}
ok(!errs.length, '沒有錯誤 ' + errs.slice(0, 3).join(' | '));
await b.close();

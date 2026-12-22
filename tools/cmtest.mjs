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
// 職業絕學測試：每個職業 30 級，自動練功加速跑一段時間，看各自的絕學有沒有觸發、量表有沒有動、沒有錯誤
await page.goto('http://local.test/'); await wait(500);
const WANT = { berserker: ['血怒'], guardian: ['反震', '不動如山'], ranger: ['破綻', '連珠', '定步專注'], elementalist: ['蒸散', '碎裂', '爆燃', '腐蝕', '元素潮汐'], necro: ['起屍', '屍爆'],
  assassin: ['絕命', '背刺'], beastmaster: ['化身・熊', '化身・狼'], monk: ['化勁', '百裂拳'], lancer: ['無雙', '踐踏'], engineer: ['過熱爆發', '臨界'], qinshi: ['合拍', '終曲'], jianxian: ['萬劍歸宗'] };
const SECS = +(process.argv[2] || 120);
for (const cls of Object.keys(WANT)) {
  await page.evaluate(() => { for (let i = 0; i < 12; i++) localStorage.removeItem('abyss-slot-' + i); });
  await page.reload(); await wait(400);
  await page.click('[data-new="0"]'); await wait(200);
  await page.click('[data-cls="' + cls + '"]'); await wait(400);
  const r = await page.evaluate((secs) => { const S = Sango, G = S.G, seen = {}, h = G.hero;
    const t0 = S.text; S.text = function (e, txt) { seen[txt] = (seen[txt] || 0) + 1; return t0.apply(this, arguments); };
    while (h.lvl < 30) S.gainXp(S.xpNeed(h.lvl) - h.xp + 1);
    G.onHeroDeath = () => { G.me.dead = false; G.me.hp = G.me.maxHp; };
    G.refresh(); G.goFloor(4); S.Auto.toggle(true);
    let maxV = 0, maxN = 0, buffs = {};
    for (let i = 0; i < secs * 30; i++) { S.Auto.tick(1 / 30); G.update(1 / 30); if (G.me.hp < G.me.maxHp * 0.3) G.me.hp = G.me.maxHp * 0.6;
      const c = G.me._cm; if (c) { maxV = Math.max(maxV, c.v); maxN = Math.max(maxN, c.n || 0); } G.me.buffs.forEach((b) => { if (b.id === 'cm' || b.id === 'cm2') buffs[b.name] = 1; }); }
    const bar = document.getElementById('cmbar');
    return { seen, maxV: Math.round(maxV), maxN, buffs: Object.keys(buffs), lvl: h.lvl, bar: bar && bar.textContent };
  }, SECS);
  const hit = WANT[cls].filter((w) => Object.keys(r.seen).some((k) => k.startsWith(w)) || r.buffs.includes(w));
  ok(hit.length > 0, cls + ' 絕學觸發：' + hit.join('、') + '　未見：' + WANT[cls].filter((w) => !hit.includes(w)).join('、') + '　量表最高 ' + r.maxV + ' 層數 ' + r.maxN + '　HUD「' + r.bar + '」');
}
ok(!errs.length, '沒有錯誤 ' + errs.slice(0, 3).join(' | '));
await b.close();

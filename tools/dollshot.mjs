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
// 紙娃娃特寫：每種武器的攻擊動作 8 格放大。node tools/dollshot.mjs 資料夾
await page.goto('http://local.test/gallery.html'); await wait(300);
const url = await page.evaluate(() => {
  const S = Sango, ks = S.WEAPON_KEYS, Z = 4, cw = 40 * Z;
  const who = { sword: 'guardian', axe: 'berserker', mace: 'monk', spear: 'lancer', staff: 'elementalist', wand: 'necro', claw: 'assassin', bow: 'ranger', crossbow: 'engineer' };
  const c = document.createElement('canvas'); c.width = cw * 9; c.height = cw * ks.length; const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
  g.fillStyle = '#3a4a2a'; g.fillRect(0, 0, c.width, c.height);
  ks.forEach((k, r) => {
    const h = { cls: who[k], equip: { weapon: { slot: 'weapon', kind: k, base: S.WEAPONS[k].names[3], q: 'normal' }, armor: { slot: 'armor', base: '鎖子甲' }, helm: { slot: 'helm', base: '鐵盔' }, offhand: k === 'sword' ? { slot: 'offhand', base: '虎頭盾' } : null } };
    const kind = S.WEAPONS[k].ranged ? 'ranged' : S.WEAPONS[k].caster ? 'cast' : 'melee';
    for (let i = 0; i < 9; i++) g.drawImage(S.dollImg(h, 0, i ? { kind, p: (i - 1) / 7 } : null), i * cw, r * cw, cw, cw);
  });
  return c.toDataURL();
});
fs.writeFileSync(path.join(shots, 'doll-frames.png'), Buffer.from(url.split(',')[1], 'base64'));
ok(!errs.length, 'no page errors ' + errs.slice(0, 3));
await b.close();

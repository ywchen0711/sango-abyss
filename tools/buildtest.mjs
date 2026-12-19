// 連動加成、流派、新職業：node tools/buildtest.mjs [截圖資料夾]
import { createRequire } from 'module';
const require = createRequire('C:/WulinBricks/package.json');
const puppeteer = require('puppeteer-core'); const fs = require('fs'), path = require('path');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '..');
const shots = process.argv[2];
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
await page.goto('http://local.test/'); await wait(400);
await page.evaluate(() => { for (let i = 0; i < 12; i++) localStorage.removeItem('abyss-slot-' + i); });
await page.reload(); await wait(400);
await page.click('[data-new="0"]'); await wait(300);
const ncls = await page.$$eval('[data-cls]', b => b.length);
ok(ncls === 12, '12 classes on the title screen ' + ncls);
if (shots) await page.screenshot({ path: path.join(shots, 'build-classes.png') });
await page.click('[data-cls="jianxian"]'); await wait(500);
// 投點：御劍 + 劍意 → 萬劍歸宗流派大成
const st = await page.evaluate(() => { const S = Sango, G = S.G, h = G.hero; h.lvl = 40;
  const before = S.heroStats(h).crit;
  S.CLASS_SKILLS.jianxian.forEach(id => { const sk = S.SKILLS[id]; if (sk.tree === 0 || sk.tree === 10) h.skills[id] = 5; }); G.refresh();
  const sk = S.SKILLS[S.findSkill('jianxian', '萬劍歸宗')];
  return { styles: h._styles, crit: [before, G.st.crit], fx: G.st.lg.fx.length, syn: S.synMul(h, sk), exec: G.st.lg.rules.execute }; });
ok(st.styles.length === 1 && st.styles[0].tier === 2 && st.crit[1] > st.crit[0] + 10 && st.fx >= 2 && st.exec > 0, 'style 大成 gives stats, effects and rules ' + JSON.stringify(st));
ok(st.syn > 1.5, 'synergy multiplies damage ' + st.syn);
// 連動真的讓傷害變高
const dmg = await page.evaluate(() => { const S = Sango, G = S.G, h = G.hero, id = S.findSkill('jianxian', '御劍術');
  const avg = () => { let s = 0; for (let i = 0; i < 200; i++) { const p = S.weaponPacket ? null : null; } return s; };
  const sk = S.SKILLS[id]; const m1 = S.synMul(h, sk); const keep = Object.assign({}, h.skills); sk.syn.forEach(s => h.skills[s.id] = 0); const m0 = S.synMul(h, sk); Object.assign(h.skills, keep); return [m0, m1]; });
ok(dmg[0] === 1 && dmg[1] > 1, 'synergy needs the source skills ' + dmg);
// 技能面板：流派分頁、技能說明有連動
await page.keyboard.press('s'); await wait(300);
const panelOpen = await page.$('[data-tree="style"]');
if (!panelOpen) { await page.evaluate(() => Sango.G.api.open('skills')); await wait(300); }
await page.click('[data-tree="style"]'); await wait(300);
const sty = await page.$$eval('.styles .style', s => s.map(x => x.className + ':' + x.querySelector('b').textContent));
ok(sty.length === 6 && sty.filter(s => / on/.test(s)).length === 1, 'style tab lists 6 styles, 1 on ' + sty.join(','));
if (shots) await page.screenshot({ path: path.join(shots, 'build-styles.png') });
await page.click('[data-tree="0"]'); await wait(300);
const sks = await page.$$('[data-skill]'); await sks[3].hover(); await wait(300);
const tip = await page.evaluate(() => document.getElementById('tip') ? document.getElementById('tip').innerText : document.querySelector('.tip, #tooltip')?.innerText || '');
ok(/連動加成/.test(tip), 'skill tooltip shows synergies ' + tip.replace(/\n/g, ' ').slice(0, 120));
if (shots) await page.screenshot({ path: path.join(shots, 'build-tip.png') });
// 新職業每個主動技能都能施放
const res = await page.evaluate(() => { const S = Sango, G = S.G, out = [];
  ['qinshi', 'jianxian'].forEach(cls => { const h = G.hero; h.cls = cls; h.lvl = 40; h.skills = {}; S.CLASS_SKILLS[cls].forEach(id => h.skills[id] = 3); G.refresh();
    S.CLASS_SKILLS[cls].forEach(id => { const sk = S.SKILLS[id]; if (sk.type === 'passive') return; G.me.mp = 9999; G.me.busy = 0; G.me.cds = {};
      const foe = S.spawnMonster(G.L, 'wolf', G.me.x + 2, G.me.y); try { S.cast(id, foe.x, foe.y, foe); for (let k = 0; k < 20; k++) G.update(1 / 30); } catch (e) { out.push(id + ': ' + e.message); } }); });
  return out; });
ok(!res.length, 'new classes cast every skill ' + res.join(' | '));
ok(!errs.length, 'no page errors ' + errs.join(' | '));
await b.close();

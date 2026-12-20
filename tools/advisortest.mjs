// 配裝顧問＋筆記本測試。node tools/advisortest.mjs [截圖資料夾]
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
await page.evaluate(() => { for (let i = 0; i < 12; i++) localStorage['removeItem']('abyss-slot-' + i); });
await page.reload(); await wait(400);
await page.click('[data-new="0"]'); await wait(200);
await page.click('[data-cls="berserker"]'); await wait(500);
const setup = await page.evaluate(() => { const S = Sango, G = S.G, h = G.hero;
  h.lvl = 18; h.skillPts = 12; h.statPts = 25;
  const w = S.makeItem(18, 'rare', { slot: 'weapon', kind: 'axe' }); w.req = 10; w.aff.push({ k: 'wdmgPct', v: 120 }); w.dmg = [w.dmg[0] * 4, w.dmg[1] * 4]; h.inv.push(w);
  const ar = S.makeItem(18, 'magic', { slot: 'armor' }); ar.req = 10; ar.aff.push({ k: 'life', v: 60 }); h.stash.push(ar);
  for (let i = 0; i < 30; i++) h.inv.push(S.makeItem(14, ['normal', 'magic', 'rare'][i % 3], {}));
  G.refresh(); return { w: w.id, ar: ar.id }; });
await page.keyboard.press('v'); await wait(200);
let R = null;
for (let i = 0; i < 60 && !R; i++) { await wait(250); R = await page.evaluate(() => { const A = Sango.Advisor; return A.last && A.last.R ? { text: A.last.R.text, ms: A.last.R.ms, ch: A.last.R.gear.changes.map(c => c.to && c.to.id), steps: A.last.R.sp.steps.length, add: A.last.R.stp.add } : null; }); }
ok(R && /現況/.test(R.text) && /技能點/.test(R.text), 'report generated in ' + (R && R.ms) + ' ms');
console.log(R.text);
ok(R.ch.indexOf(setup.w) >= 0, 'suggests the strong weapon from the bag');
ok(R.ch.indexOf(setup.ar) >= 0, 'suggests the armor from the stash');
ok(R.steps >= 12 && R.add.reduce((a, b) => a + b, 0) >= 25, 'plans skill and stat points');
if (shots) await page.screenshot({ path: path.join(shots, 'advisor.png') });
await page.click('[data-adv="apply"]'); await wait(300);
for (let i = 0; i < 40; i++) { await wait(200); if (await page.evaluate(() => !!(Sango.Advisor.last && Sango.Advisor.last.R && !Sango.Advisor.running && document.querySelector(".adv-body")))) break; }
const eq = await page.evaluate((s) => { const h = Sango.G.hero; return { w: h.equip.weapon && h.equip.weapon.id === s.w, ar: h.equip.armor && h.equip.armor.id === s.ar, stash: h.stash.some(x => x.id === s.ar), changes: Sango.Advisor.last.R.gear.changes.length }; }, setup);
ok(eq.w && eq.ar && !eq.stash && eq.changes === 0, 'apply equips them ' + JSON.stringify(eq));
await page.click('[data-adv="learn"]'); await wait(300);
for (let i = 0; i < 40; i++) { await wait(200); if (await page.evaluate(() => !!(Sango.Advisor.last && Sango.Advisor.last.R && !Sango.Advisor.running && document.querySelector(".adv-body")))) break; }
await page.click('[data-adv="stats"]'); await wait(300);
for (let i = 0; i < 40; i++) { await wait(200); if (await page.evaluate(() => !!(Sango.Advisor.last && Sango.Advisor.last.R && !Sango.Advisor.running && document.querySelector(".adv-body")))) break; }
const pts = await page.evaluate(() => { const h = Sango.G.hero; return { sp: h.skillPts, st: h.statPts, learned: Object.keys(h.skills).length, attr: h.attr }; });
ok(pts.sp === 0 && pts.st === 0 && pts.learned > 0, 'points spent ' + JSON.stringify(pts));
await page.click('[data-adv="save"]'); await wait(200);
await page.keyboard.press('n'); await wait(300);
await page.click('[data-note="new"]'); await wait(200);
await page.type('.note textarea.memo', '撿到 符石 再做');
await wait(900);
const notes = await page.evaluate(() => { Sango.G.save(); const d = Sango.loadSlot(0); return d.notes.map(n => [n.kind, n.memo, n.body.length]); });
ok(notes.length === 2 && notes.some(n => n[0] === 'advice' && n[2] > 100) && notes.some(n => n[1] === '撿到 符石 再做'), 'notebook saved ' + JSON.stringify(notes));
const keysOk = await page.evaluate(() => Sango.G.hero.skillPts === 0 && !Sango.S);
if (shots) await page.screenshot({ path: path.join(shots, 'notes.png') });
// 每個職業、各種模式都算得出來
const all = await page.evaluate(() => { const S = Sango, out = [];
  S.CLASS_KEYS.forEach((cls, i) => { const h = S.newHero(cls); h.lvl = 30; h.skillPts = 40; h.statPts = 100;
    for (let j = 0; j < 40; j++) h.inv.push(S.makeItem(28, ['magic', 'rare', 'set', 'unique'][j % 4], { cls }));
    const t0 = performance.now(); const R = S.Advisor.analyze(h, Object.keys(S.Advisor.MODES)[i % 4]);
    out.push([cls, Math.round(performance.now() - t0), S.SKILLS[R.far.steps[R.far.steps.length - 1].id].name, R.now.off.main.id ? 1 : 0, isFinite(R.now.score)]); });
  return out; });
console.log(JSON.stringify(all));
ok(all.every(r => r[4] && r[1] < 8000), 'all classes analyze');
ok(!errs.length, 'no page errors ' + errs.slice(0, 3));
await b.close();

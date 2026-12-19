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
await page.evaluate(() => { for (let i = 0; i < 12; i++) localStorage['removeItem']('abyss-slot-' + i); });
await page.reload(); await wait(400);
await page.click('[data-new="0"]'); await wait(200); await page.click('[data-cls="sorceress"]').catch(() => page.click('[data-cls]')); await wait(500);
// 存一則「輸出」模式的建議到筆記本
await page.evaluate(() => { const S = Sango, h = S.G.hero; h.lvl = 12; h.skillPts = 0; h.statPts = 0; S.Advisor.mode = 'off'; });
await page.keyboard.press('v'); await wait(2500);
await page.click('[data-adv="save"]'); await wait(200);
const note = await page.evaluate(() => { const h = Sango.G.hero, n = h.notes[0]; return { has: !!n.plan, steps: n.plan.order.length, mode: n.plan.mode, id: n.id }; });
ok(note.has && note.steps > 20 && note.mode === 'off', 'advice note stores a plan ' + JSON.stringify(note));
// 從筆記本指定
await page.keyboard.press('n'); await wait(300);
await page.click('[data-note="useplan"]'); await wait(200);
const used = await page.evaluate(() => String(Sango.G.hero.auto.plan));
ok(used === String(note.id), 'notebook button sets auto plan');
ok(!!(await page.$('.note-plan.on')), 'notebook shows plan in use');
// 自動配點照計畫
const pts = await page.evaluate(() => { const S = Sango, h = S.G.hero, P = h.notes[0].plan;
  const want = []; const sk = Object.assign({}, h.skills);
  h.skillPts = 4; h.statPts = 20; const a0 = h.attr.slice();
  S.Auto.spendPoints();
  const got = Object.keys(h.skills).filter(k => (h.skills[k] || 0) > (sk[k] || 0));
  const firstPlan = []; for (const o of P.order) { if ((sk[o[0]] || 0) < o[1] && !firstPlan.includes(o[0])) firstPlan.push(o[0]); if (firstPlan.length >= 4) break; }
  const add = h.attr.map((v, i) => v - a0[i]);
  return { left: h.skillPts, got, firstPlan, add, stat: P.stat.map(x => +x.toFixed(2)) }; });
ok(pts.left === 0 && pts.got.every(id => pts.firstPlan.includes(id)), 'skills follow plan order ' + JSON.stringify(pts));
ok(pts.add.reduce((a, b) => a + b, 0) === 20 && pts.add.every((v, i) => Math.abs(v - pts.stat[i] * 20) <= 1), 'stats follow plan ratio ' + JSON.stringify(pts.add));
// 自動換裝用顧問公式 (背包裡放一件很強的武器)
const eq = await page.evaluate(() => { const S = Sango, G = S.G, h = G.hero;
  const w = S.makeItem(20, 'rare', { cls: h.cls, slot: 'weapon' }); w.req = 1; if (w.dmg) w.dmg = [w.dmg[0] * 4, w.dmg[1] * 4]; w.aff = (w.aff || []).concat([{ k: 'allSkills', v: 3 }, { k: 'dmgPct', v: 200 }]); h.inv.push(w);
  S.Auto.gearSig = null; const ch = S.Auto.equipBetter(); return { ch, on: h.equip.weapon === w }; });
ok(eq.ch && eq.on, 'plan equip uses advisor ' + JSON.stringify(eq));
// 自動練功面板有選單
await page.keyboard.press('Escape'); await page.evaluate(() => Sango.G.api.open('auto')); await wait(300);
const opt = await page.evaluate(() => { const s = document.querySelector('[data-aset="plan"]'); return s ? [s.options.length, s.value] : null; });
ok(opt && opt[0] === 2 && opt[1] === String(note.id), 'auto panel plan select ' + JSON.stringify(opt));
// 計畫用完會重算
const rn = await page.evaluate(() => { const S = Sango, h = S.G.hero, n = h.notes[0]; h.lvl = n.plan.until + 1; n.plan.order = []; h.skillPts = 1; S.Auto.spendPoints(); return { until: n.plan.until, steps: n.plan.order.length, left: h.skillPts }; });
ok(rn.until > 40 && rn.steps > 0 && rn.left === 0, 'plan renews when used up ' + JSON.stringify(rn));
// 自動練功跑 15 秒沒有錯
await page.evaluate(() => { const S = Sango; S.G.hero.lvl = 12; S.Auto.toggle(true); }); await wait(15000);
ok(!errs.length, 'no page errors ' + errs.slice(0, 3));
await b.close();

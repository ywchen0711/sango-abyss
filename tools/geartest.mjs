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
// 自動換裝由配裝模型決定：每個職業塞一堆隨機裝備，檢查換完分數不會變差、武器類型對、跟舊的粗略分數比
await page.goto('http://local.test/'); await wait(500);
await page.evaluate(() => { for (let i = 0; i < 12; i++) localStorage.removeItem('abyss-slot-' + i); });
await page.reload(); await wait(500);
await page.click('[data-new="0"]'); await wait(300);
await page.click('[data-cls="guardian"]'); await wait(600);
await page.evaluate(() => Sango.G.goFloor(1, 0)); await wait(300);
const res = await page.evaluate(() => { const S = Sango, G = S.G, A = S.Advisor, out = [];
  const wcat = k => { const W = S.WEAPONS[k] || {}; return W.ranged ? 'r' : W.caster ? 'c' : 'm'; };
  const crude = it => !it ? -1 : S.itemValue(it) + (it.dmg ? (it.dmg[0] + it.dmg[1]) * 15 : 0) + (it.def || 0) * 3;
  for (const cls of S.CLASS_KEYS) {
    const h = G.hero; h.cls = cls; h.lvl = 40; h.equip = {}; h.inv = []; h.stash = [];
    h.skills = {}; S.CLASS_SKILLS[cls].slice(0, 40).forEach((id, i) => { if (i % 4 === 0) h.skills[id] = 8; });
    h.auto = {}; S.Auto.cfg();
    for (let i = 0; i < 36; i++) { const it = S.makeItem(30 + (i % 10), ['magic', 'rare', 'rare', 'unique'][i % 4], {}); if (it.slot) h.inv.push(it); }
    // 舊方法：每件比粗略分數 (武器一樣只挑職業本來的類型，才公平)
    const c0 = A.clone(h); c0.equip = {};
    h.inv.forEach(it => { if (it.req > h.lvl || (it.slot === 'weapon' && wcat(it.kind) !== wcat(S.CLASSES[cls].weapon))) return; let s = it.slot; if (s === 'ring1') s = !c0.equip.ring1 ? 'ring1' : !c0.equip.ring2 ? 'ring2' : crude(c0.equip.ring1) < crude(c0.equip.ring2) ? 'ring1' : 'ring2'; if (crude(it) > crude(c0.equip[s]) * 1.05) c0.equip[s] = it; });
    const oldSc = A.evaluate(c0, 'bal').score;
    const t0 = performance.now(); A.gearSig = null; S.Auto.equipBetter(true); const ms = performance.now() - t0;
    const newSc = A.evaluate(A.clone(h), 'bal').score, w = h.equip.weapon;
    const again = A.bestGear(h, 'bal', { keepKind: true });
    out.push({ cls, ms: Math.round(ms), ratio: newSc / oldSc, wok: !w || wcat(w.kind) === wcat(S.CLASSES[cls].weapon), n: Object.keys(h.equip).filter(k => h.equip[k]).length, stable: again.gain < 0.01 });
  }
  return out; });
for (const r of res) ok(r.wok && r.stable && r.ratio >= 0.999, `${r.cls}: ${r.n} 件、比舊方法 ×${r.ratio.toFixed(2)}、${r.ms}ms、武器類型${r.wok ? '對' : '錯'}`);
ok(!errs.length, '沒有錯誤 ' + errs.slice(0, 3).join(' | '));
await b.close();

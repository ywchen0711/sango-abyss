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
// 配裝專家：知識庫、檢索、角色實算、沒開 AI 的程式回答、假 AI 的提示詞、畫面
await page.evaluate(() => { for (let i = 0; i < 12; i++) localStorage['removeItem']('abyss-slot-' + i); });
await page.reload(); await wait(400);
await page.click('[data-new="0"]'); await wait(200);
await page.click('[data-cls="berserker"]'); await wait(500);
const r = await page.evaluate(() => { const S = Sango, G = S.G, h = G.hero, X = S.Expert;
  h.lvl = 20; h.statPts = 5;
  const hm = S.makeItem(18, 'rare', { slot: 'helm' }); hm.req = 10; hm.aff.push({ k: 'life', v: 80 }); h.inv.push(hm);
  const w = S.makeItem(18, 'rare', { slot: 'weapon', kind: 'axe' }); w.req = 10; w.dmg = [w.dmg[0] * 3, w.dmg[1] * 3]; h.inv.push(w);
  G.refresh();
  const K = X.kb(), t0 = performance.now();
  const titles = q => X.retrieve(q, 2600).map(c => c.t);
  const out = {
    n: K.length, rw: K.filter(c => /^符文之語/.test(c.t)).length, sets: K.filter(c => /^套裝/.test(c.t)).length, fixed: K.filter(c => /^傳世/.test(c.t)).length,
    phys: titles('我的物理減免怎麼算？要堆多少防禦？'), crit: titles('暴擊和攻速哪個划算'), mie: titles('滅天裝備怎麼來的'),
    res: titles('煉獄的抗性要怎麼補'), mf: titles('MF 要堆多少'), set: titles('赤壁烽火套裝好不好')
  };
  out.ms = Math.round(performance.now() - t0);
  out.facts1 = X.facts(h, '頭盔要換哪一頂？');
  out.facts2 = X.facts(h, '能力點該加力量還是體力？');
  out.facts3 = X.facts(h, '整套最好的配裝是什麼');
  const P = X.build(h, '背包裡哪把武器最適合我？'); out.userLen = P.user.length; out.sysLen = P.system.length;
  return out; });
console.log(JSON.stringify({ n: r.n, rw: r.rw, sets: r.sets, fixed: r.fixed, ms: r.ms, phys: r.phys, crit: r.crit, mie: r.mie, res: r.res, mf: r.mf, set: r.set, userLen: r.userLen }, null, 1));
console.log(r.facts1); console.log(r.facts2); console.log(r.facts3);
ok(r.n > 150 && r.rw >= 100 && r.sets >= 7 && r.fixed >= 5, '知識庫包含全部裝備資料 (' + r.n + ' 段)');
ok(r.phys[0] === '受到傷害的結算' || r.phys.indexOf('受到傷害的結算') >= 0, '物理減免 → 受到傷害的結算');
ok(r.crit.some(t => /致命一擊/.test(t)) && r.crit.some(t => /攻擊速度/.test(t)), '暴擊/攻速 → 能力說明');
ok(r.mie.indexOf('傳奇、套裝、符文之語、滅天') >= 0, '滅天 → 傳奇系統');
ok(r.res.some(t => /抗性/.test(t)) && r.res.indexOf('怪物數值') >= 0 || r.res.indexOf('角色能力公式') >= 0, '煉獄抗性');
ok(r.mf.indexOf('掉落與品質') >= 0, 'MF → 掉落');
ok(r.set[0] === '套裝：赤壁烽火', '套裝名稱 → 那個套裝');
ok(/物理減免/.test(r.facts1) && /程式試穿/.test(r.facts1) && /頭盔/.test(r.facts1), '角色實算 + 頭盔試穿');
ok(/每多 10 點/.test(r.facts2), '能力點比較');
ok(/最佳整套/.test(r.facts3), '最佳整套');
ok(r.userLen < 6500, '提示詞長度合理 (' + r.userLen + ' 字)');
// 沒開 AI：程式回答
await page.keyboard.press('v'); await wait(300);
await page.type('#adv-q', '冰抗要堆到多少？'); await page.keyboard.press('Enter');
for (let i = 0; i < 30; i++) { await wait(150); if (await page.evaluate(() => Sango.Expert.chat.length)) break; }
const off = await page.evaluate(() => ({ m: Sango.Expert.chat[0], html: document.querySelector('.adv-chat') && document.querySelector('.adv-chat').innerText }));
ok(off.m && off.m.by === 'proc' && /抗性/.test(off.m.a) && /程式實算/.test(off.m.a), '沒開 AI：程式回答');
ok(/冰抗要堆到多少/.test(off.html), '畫面顯示問答');
await page.click('[data-adv="asksave"]'); await wait(100);
ok(await page.evaluate(() => /問專家/.test(Sango.G.hero.notes[0].title)), '存到筆記本');
// 假 AI
const fa = await page.evaluate(async () => { const S = Sango, L = S.LLM, sent = [];
  L.state = 'ready'; L.engine = { chat: { completions: { create: req => { sent.push(req.messages); return Promise.resolve({ choices: [{ message: { content: '結論：先換頭盔。' } }] }); } } } };
  const a = await S.Expert.ask(S.G.hero, '頭盔要換哪一頂？');
  const b = await S.Expert.ask(S.G.hero, '那武器呢？');
  return { a, sys: sent[0][0].content, user: sent[0][sent[0].length - 1].content, n2: sent[1].length };
});
ok(fa.a.by === 'ai' && fa.a.a === '結論：先換頭盔。', '假 AI 回答');
ok(/專家/.test(fa.sys) && /【遊戲知識】/.test(fa.user) && /【角色資料】/.test(fa.user) && /物理減免/.test(fa.user), '提示詞包含知識與角色資料');
if (shots) await page.screenshot({ path: path.join(shots, 'expert.png') });
ok(!errs.length, '沒有錯誤 ' + errs.join(' | '));
await b.close();

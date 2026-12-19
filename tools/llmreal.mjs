// 真的跑 WebLLM：node tools/llmreal.mjs [模型 id 前綴]  (需要 WebGPU 顯卡；第一次會下載模型)
import { createRequire } from 'module';
const require = createRequire('C:/WulinBricks/package.json');
const puppeteer = require('puppeteer-core'); const fs = require('fs'), path = require('path');
const root = 'C:/pixellab/abyss', MODEL = process.argv[2] || 'Qwen2.5-1.5B-Instruct';
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', protocolTimeout: 1800000, userDataDir: process.env.LLM_PROFILE || path.join(require('os').tmpdir(), 'abyss-llm-chrome') });
const page = await b.newPage(); await page.setViewport({ width: 1400, height: 860 });
const errs = []; page.on('pageerror', e => errs.push(e.message));
page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 200)); });
await page.setRequestInterception(true);
page.on('request', r => { const u = new URL(r.url()); if (u.host !== 'local.test') return r.continue();
  const f = path.join(root, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname));
  if (!fs.existsSync(f)) return r.respond({ status: 404, body: '' });
  const ext = path.extname(f), type = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' }[ext] || 'application/octet-stream';
  r.respond({ status: 200, contentType: type, body: fs.readFileSync(f) }); });
const wait = ms => new Promise(r => setTimeout(r, ms));
await page.goto('https://local.test/'); await wait(500);
await page.evaluate(m => { for (let i = 0; i < 12; i++) localStorage.removeItem('abyss-slot-' + i); localStorage.setItem('abyss-llm', '1'); localStorage.setItem('abyss-llm-model', m); }, MODEL);
await page.reload(); await wait(500);
await page.click('[data-new="0"]'); await wait(200); await page.click('[data-cls="berserker"]'); await wait(500);
const t0 = Date.now(); let last = '';
for (;;) {
  const s = await page.evaluate(() => ({ state: Sango.LLM.state, text: Sango.LLM.text }));
  if (s.text !== last) { last = s.text; if (!/%$/.test(s.text) || /0%$/.test(s.text)) console.log(Math.round((Date.now() - t0) / 1000) + 's', s.state, s.text); }
  if (s.state === 'ready' || s.state === 'error') break;
  if (Date.now() - t0 > 1500000) { console.log('timeout loading'); break; }
  await wait(1000);
}
console.log('load time', Math.round((Date.now() - t0) / 1000) + 's');
const out = await page.evaluate(async () => {
  const S = Sango, G = S.G, raws = [];
  const orig = S.Legend.apply; S.Legend.apply = function (it, raw, by) { raws.push({ by, raw }); return orig.apply(this, arguments); };
  const cases = [['wolf', 1, '', 'boots'], ['iceBear', 21, 'unique', 'weapon'], ['ghost', 11, 'champion', 'amulet'], ['scorpion', 16, '', 'gloves'], ['demonMage', 28, 'unique', 'helm'], ['warElephant', 19, '', 'armor']];
  const res = [];
  for (const [type, f, elite, slot] of cases) {
    G.goFloor(f, 0);
    const src = S.spawnMonster(G.L, type, G.me.x + 3, G.me.y, elite ? { elite } : {});
    const t = performance.now();
    const it = S.makeItem(G.L.mlvl + 2, 'unique', { cls: 'berserker', src, slot, kind: slot === 'weapon' ? 'axe' : undefined });
    while (it.pending) await new Promise(r => setTimeout(r, 200));
    const raw = raws[raws.length - 1];
    res.push({ mon: src.name, area: S.areaName(f), secs: Math.round((performance.now() - t) / 100) / 10, by: it.lg.by, name: it.uname, lore: it.lg.lore,
      stats: it.aff.map(a => S.statLine(a.k, a.v, a)).join('、'), fx: it.lg.fx.map(x => S.Legend.fxText(x, it)), rules: it.lg.rules.map(S.Legend.ruleText), cond: it.lg.cond.map(S.Legend.condText),
      look: it.lg.look, raw: JSON.stringify(raw.raw).slice(0, 900) });
  }
  return res;
});
for (const o of out) console.log('\n' + JSON.stringify(o, null, 1));
console.log('\nerrors:', errs.slice(0, 5));
await b.close();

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
// 暗金裝備 + AI 流程 (用假的模型) + 倉庫 400 格。node tools/legendtest.mjs [截圖資料夾]
await page.goto('http://local.test/'); await wait(400);
await page.evaluate(() => { for (let i = 0; i < 3; i++) localStorage.removeItem('abyss-slot-' + i); localStorage.removeItem('abyss-llm'); });
await page.reload(); await wait(400);
await page.click('[data-new="0"]'); await wait(200); await page.click('[data-cls="ranger"]'); await wait(500);
// 1) 沒開 AI：掉落直接是程式產生的暗金
let r = await page.evaluate(() => {
  const S = Sango, G = S.G; G.goFloor(3, 0);
  const src = S.spawnMonster(G.L, 'wolf', G.me.x + 2, G.me.y, { elite: 'unique' });
  const it = S.makeItem(20, 'unique', { cls: 'ranger', src });
  return { pending: !!it.pending, by: it.lg && it.lg.by, name: it.uname, fx: it.lg && it.lg.fx.length, from: it.lg && it.lg.from };
});
console.log(JSON.stringify(r));
ok(!r.pending && r.by === 'proc' && r.fx >= 1 && /野狼/.test(r.from), 'without AI: unique is generated from the monster');
// 2) 開 AI 但沒有 WebGPU (無頭瀏覽器)：自動退回程式產生
r = await page.evaluate(() => {
  const S = Sango; window.__gpu = S.LLM.hasGPU; const gpu = S.LLM.hasGPU(); S.LLM.hasGPU = () => false;
  S.LLM.enable(true);
  const it = S.makeItem(20, 'unique', { cls: 'ranger' });
  const out = { realGPU: gpu, state: S.LLM.state, pending: !!it.pending, by: it.lg && it.lg.by };
  S.LLM.enable(false); S.LLM.hasGPU = window.__gpu; S.LLM.state = 'off';
  return out;
});
console.log(JSON.stringify(r));
ok(r.state === 'error' && !r.pending && r.by === 'proc', 'AI on but no WebGPU: falls back to procedural');
// 3) 假的模型：正常回答 / 胡言亂語 / 太慢
r = await page.evaluate(async () => {
  const S = Sango, G = S.G, L = S.LLM, prompts = [];
  let call = 0;
  const answers = [
    JSON.stringify({ name: '嚎月狼王弓', lore: '狼群的嚎叫聲還留在弓弦上。', look: { metal: '#8090a0', wood: '#4a3020', gem: '#6080c0' },
      stats: [{ k: 'dex', v: 25 }, { k: 'frw', v: 30 }, { k: 'lifePct', v: -15 }],
      effects: [{ on: 'kill', do: 'summon', elem: 'phys', chance: 30, power: 100, minion: 'victim', count: 2, dur: 10 }],
      rules: [{ rule: 'multishot', count: 2 }], cond: [{ when: 'moving', k: 'dodge', v: 10 }] }),
    '我覺得這把武器很酷 {"name": 123, "stats": "很多"',
    null
  ];
  L.hasGPU = () => true; localStorage.setItem('abyss-llm', '1');
  L.state = 'ready'; L.fails = 0;
  L.engine = { chat: { completions: { create: (req) => { prompts.push(req.messages[1].content); const a = answers[call++ % 3];
    return a == null ? new Promise(() => {}) : Promise.resolve({ choices: [{ message: { content: a } }] }); } } } };
  const src = S.spawnMonster(G.L, 'snowWolf', G.me.x + 2, G.me.y, { elite: 'champion' });
  const items = [0, 1].map(() => S.makeItem(25, 'unique', { cls: 'ranger', src, slot: 'weapon', kind: 'bow' }));
  const pend = items.map(it => !!it.pending);
  G.hero.inv.push(items[0], items[1]);
  await new Promise(res => setTimeout(res, 300));
  return { pend, by: items.map(it => it.lg && it.lg.by), names: items.map(it => it.uname), prompt: prompts[0], rules: items[0].lg && items[0].lg.rules,
    neg: items[0].aff.find(a => a.k === 'lifePct'), state: L.state };
});
console.log(JSON.stringify(r).slice(0, 600));
ok(r.pend[0] && r.pend[1] && r.by[0] === 'ai' && r.names[0] === '嚎月狼王弓' && r.by[1] === 'proc', 'fake AI: answer applied, garbage falls back');
ok(/雪狼/.test(r.prompt) && /冰冷/.test(r.prompt) && /勇猛/.test(r.prompt), 'prompt contains the monster, element and elite type');
// 鑑定中不能穿；存檔讀檔後還在排隊的會重新鑑定
r = await page.evaluate(() => {
  const S = Sango, G = S.G, h = G.hero;
  const it = S.makeItem(25, 'unique', { cls: 'ranger' });       // 第三個回答 = 永遠不回 → 一直鑑定中
  h.inv.push(it); const i = h.inv.indexOf(it);
  const before = h.equip.weapon;
  return { pending: !!it.pending, idx: i, sameWeapon: before === h.equip.weapon };
});
await page.keyboard.press('i'); await wait(200);
await page.evaluate(i => { document.querySelector('[data-inv="' + i + '"]').click(); }, r.idx); await wait(100);
r.blocked = await page.evaluate(i => !!Sango.G.hero.inv[i].pending && Sango.G.hero.equip.weapon !== Sango.G.hero.inv[i], r.idx);
ok(r.pending && r.blocked, 'pending unique cannot be equipped');
if (shots) { await page.hover('[data-inv="0"]'); await wait(200); await page.screenshot({ path: path.join(shots, 'leg-tooltip.png') }); }
await page.keyboard.press('i');
// 4) 倉庫 400 格、分頁、篩選、整理
r = await page.evaluate(() => {
  const S = Sango, G = S.G, h = G.hero;
  S.LLM.hasGPU = window.__gpu; S.LLM.enable(false); S.LLM.state = 'off';
  for (let i = 0; i < 395; i++) h.stash.push(S.makeItem(10 + i % 50, ['normal', 'magic', 'rare', 'unique'][i % 4], {}));
  G.goFloor(1, 0); G.interact(G.town.objs.find(o => o.chest) || G.town.objs.find(o => o.npc === 'stash'));
  return h.stash.length;
});
await wait(200);
const cells = await page.$$eval('[data-unstash]', l => l.length);
await page.click('[data-sfilter="unique"]'); await wait(100);
const uniqCells = await page.$$eval('[data-unstash]', l => l.length);
await page.click('[data-sfilter="all"]'); await wait(50);
await page.click('[data-spage="4"]'); await wait(100);
const lastPage = await page.$$eval('[data-unstash]', l => l.length);
await page.click('[data-ssort]'); await wait(100);
const sorted = await page.evaluate(() => Sango.G.hero.stash[0].q);
if (shots) await page.screenshot({ path: path.join(shots, 'leg-stash.png') });
console.log(JSON.stringify({ stash: r, cells, uniqCells, lastPage, sorted }));
ok(r === 395 && cells === 80 && uniqCells === 80 && lastPage === 75 && sorted === 'unique', 'stash holds 400 with pages, filter and sort');
// 5) AI 設定畫面
await page.evaluate(() => { document.querySelector('[data-close]') && document.querySelector('[data-close]').click(); });
await page.click('#btn-ai'); await wait(200);
ok(await page.$('[data-aion]') !== null && await page.$$eval('[data-aimodel]', l => l.length) === 3, 'AI settings panel');
if (shots) await page.screenshot({ path: path.join(shots, 'leg-ai.png') });
ok(!errs.length, 'no page errors ' + errs.slice(0, 3));
await b.close();

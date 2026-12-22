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
// 背包 / 倉庫：篩選、排序、多選賣出、多選存取；符文鑲嵌台；死前判定低血補血
await page.goto('http://local.test/'); await wait(400);
await page.evaluate(() => { for (let i = 0; i < 12; i++) localStorage.removeItem('abyss-slot-' + i); }); await page.reload(); await wait(400);
await page.click('[data-new="0"]'); await wait(200); await page.click('[data-cls="ranger"]'); await wait(400);
await page.evaluate(() => { const G = Sango.G; G.enter(G.town, 18, 14); });
await page.evaluate(() => { const S = Sango, h = S.G.hero;
  h.inv = []; ['normal', 'magic', 'rare', 'magic', 'rare', 'normal', 'unique'].forEach((q, i) => h.inv.push(S.makeItem(10 + i * 3, q, {}))); h.inv.push(S.makeRune(0)); h.gold = 0; });
await page.keyboard.press('i'); await wait(150);
const cells = () => page.$$eval('#panel .bag .cell:not(.empty)', (a) => a.length);
await shot('inv0'); ok(await cells() === 8, '背包 8 件');
await page.select('[data-vf="inv:q"]', 'rare'); await wait(100);
ok(await cells() === 2, '篩選黃色剩 2 件');
await page.select('[data-vf="inv:q"]', 'all'); await page.select('[data-vf="inv:cat"]', 'rune'); await wait(100);
ok(await cells() === 1, '篩選符石剩 1 件');
await page.select('[data-vf="inv:cat"]', 'all'); await page.select('[data-vf="inv:sort"]', 'val'); await wait(100);
const vals = await page.evaluate(() => [...document.querySelectorAll('#panel .bag [data-inv]')].map((c) => Sango.itemValue(Sango.G.hero.inv[+c.dataset.inv])));
ok(vals.every((v, i) => !i || vals[i - 1] >= v), '依賣價排序 ' + vals.join(','));
await page.click('[data-vsort="inv"]'); await wait(100);
const phys = await page.evaluate(() => Sango.G.hero.inv.map((it) => Sango.itemValue(it)));
ok(phys.every((v, i) => !i || phys[i - 1] >= v), '整理後背包真的排好 ' + phys.join(','));
await page.click('[data-msel="mode"]'); await wait(100);
const picks = await page.$$('[data-pick]'); await picks[0].click(); await wait(60); await (await page.$$('[data-pick]'))[1].click(); await wait(60);
const before = await page.evaluate(() => Sango.G.hero.inv.length);
await page.click('[data-msel="sell:inv"]'); await wait(100);
const after = await page.evaluate(() => ({ n: Sango.G.hero.inv.length, g: Sango.G.hero.gold }));
ok(after.n === before - 2 && after.g > 0, '多選賣出 2 件 → ' + after.n + ' 件、' + after.g + ' 金');
await page.click('[data-msel="all:inv"]'); await wait(60);
await shot('inv1'); const allSel = await page.$$eval('.cell.picked', (a) => a.length);
ok(allSel === after.n, '全選 ' + allSel);
await page.click('[data-msel="none:inv"]'); await wait(60);
ok(await page.$$eval('.cell.picked', (a) => a.length) === 0, '清除選取');
// 倉庫多選存入 / 拿回
await page.evaluate(() => { Sango.G.stashMode = 'own'; Sango.G.hero.stash = []; Sango.G.api.open('stash'); }); await wait(120);
ok(await page.evaluate(() => Sango.G.mselOn) === true, '倉庫裡也在多選模式');
await page.click('[data-msel="all:inv"]'); await wait(60);
await page.click('[data-msel="put"]'); await wait(100);
let r = await page.evaluate(() => ({ inv: Sango.G.hero.inv.length, st: Sango.G.hero.stash.length }));
ok(r.inv === 0 && r.st === after.n, '全部存入倉庫 ' + JSON.stringify(r));
await page.select('[data-vf="stash:q"]', 'normal'); await wait(80);
await page.click('[data-msel="all:stash"]'); await wait(60); await page.click('[data-msel="take"]'); await wait(100);
r = await page.evaluate(() => ({ inv: Sango.G.hero.inv.map((it) => it.q).join(), st: Sango.G.hero.stash.length }));
ok(/^(normal,?)+$/.test(r.inv), '篩選白色後全部拿回 ' + JSON.stringify(r));
await page.select('[data-vf="stash:q"]', 'all'); await page.click('[data-msel="mode"]'); await wait(60);
// 符文鑲嵌台：選一個 2 孔鎧甲的符文之語，符石一半在背包一半在倉庫
const rw = await page.evaluate(() => { const S = Sango, h = S.G.hero;
  const W = S.RUNEWORDS.find((w) => w.type === 'armor' && w.n === 2 && w.runes[0] !== w.runes[1]);
  h.lvl = 99; const a = S.makeItem(30, 'normal', { slot: 'armor', plain: 1 }); a.sockets = 2; a.runes = []; a.q = 'normal'; h.inv = [a, S.makeRune(W.runes[0])]; h.stash = [S.makeRune(W.runes[1])];
  S.G.rsItem = a; S.G.api.open('runes'); return W.name; });
await wait(150);
await shot('runes'); ok(await page.$('.rsgrid') != null, '符文鑲嵌台打開了');
const btn = await page.$('[data-rwfill]'); ok(!!btn, '有「一鍵鑲完」按鈕（' + rw + '）');
if (btn) await btn.click(); await wait(120);
r = await page.evaluate(() => { const h = Sango.G.hero; return { q: h.inv[0].q, name: Sango.itemName(h.inv[0]), inv: h.inv.length, st: h.stash.length }; });
ok(r.q === 'runeword' && r.name.indexOf(rw) >= 0 && r.inv === 1 && r.st === 0, '一鍵鑲成符文之語 ' + JSON.stringify(r));
// 一顆一顆點
await page.evaluate(() => { const S = Sango, h = S.G.hero; const a = S.makeItem(30, 'normal', { slot: 'armor', plain: 1 }); a.sockets = 3; a.runes = []; h.inv.push(a, S.makeRune(2), S.makeRune(5)); S.G.rsItem = a; S.G.api.open('runes'); }); await wait(120);
for (let k = 0; k < 2; k++) { const c = await page.$('[data-rput]'); if (c) await c.click(); await wait(80); }
r = await page.evaluate(() => Sango.G.rsItem && Sango.G.rsItem.runes.length);
ok(r === 2, '點符石鑲進選好的裝備 ' + r);
await page.keyboard.press('Escape'); await wait(60);
// 死前判定：低血補血特效要在倒下前發動
await page.evaluate(() => Sango.G.goFloor(1, 0)); await wait(400);
r = await page.evaluate(() => { const S = Sango, G = S.G, me = G.me;
  G.st.lg.fx = [{ fx: { on: 'lowhp', do: 'heal', power: 40, cd: 20, chance: 100 }, ilvl: 30, key: 'tst' }]; S.Legend.cd = S.Legend.cd || {}; S.Legend.cd.tst = 0;
  me.hp = 50; S.hit(null, me, { magic: me.maxHp * 5 }, {});
  const a = { dead: me.dead, hp: Math.round(me.hp), gdead: !!G.dead };
  S.hit(null, me, { magic: me.maxHp * 5 }, {});          // 冷卻中：這次真的倒下
  return Object.assign(a, { dead2: me.dead }); });
ok(!r.dead && r.hp > 0 && !r.gdead, '致命一擊前先觸發低血補血，沒有回城 ' + JSON.stringify(r));
ok(r.dead2, '冷卻中就照常倒下');
ok(!errs.length, '沒有錯誤 ' + errs.slice(0, 3).join(' | '));
await b.close();

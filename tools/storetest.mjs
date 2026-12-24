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
// 存檔搬到 IndexedDB：舊的 localStorage 存檔自動搬家、刪掉；存超過 5MB 也存得下；重新整理還在
await page.goto('http://local.test/'); await wait(600);
// 先做一個角色，再把它「變回」舊版 localStorage 存檔
await page.click('[data-new="0"]'); await wait(300); await page.click('[data-cls="ranger"]'); await wait(600);
await page.evaluate(() => { const G = Sango.G; G.hero.name = '搬家測試'; G.save(); });
await wait(300);
await page.evaluate(async () => { const v = Sango.storeGet('abyss-slot-0'); Sango.storeDel('abyss-slot-0'); await new Promise(r => setTimeout(r, 200)); localStorage.setItem('abyss-slot-3', v); });
await page.reload(); await wait(900);
const m = await page.evaluate(() => ({ ls: localStorage.getItem('abyss-slot-3'), title: document.querySelector('#title-body').innerText.includes('搬家測試'), hint: document.querySelector('.storehint').innerText }));
ok(m.ls === null && m.title, '舊存檔搬到 IndexedDB、localStorage 清掉了；標題畫面看得到');
ok(m.hint.includes('IndexedDB'), m.hint);
// 塞一個 8MB 的倉庫 (localStorage 放不下)
await page.click('[data-load="3"]'); await wait(800);
const big = await page.evaluate(() => { const S = Sango, G = S.G; G.hero.stash = []; for (let i = 0; i < 2000; i++) { const it = S.makeItem(60, 'rare', {}); it.pad = 'x'.repeat(2000); G.hero.stash.push(it); }
  G.save(); return Math.round(S.storeGet('abyss-slot-3').length * 2 / 1048576); });
await wait(1500);
await page.reload(); await wait(1500);
const back = await page.evaluate(() => { const d = Sango.loadSlot(3); return d && d.stash.length; });
ok(big >= 8 && back === 2000, `存了 ${big}MB 的存檔，重新整理後倉庫還有 ${back} 件`);
ok(await page.$eval('.slot .sz', e => e.innerText.includes('KB')), '標題畫面顯示存檔大小');
ok(!errs.length, '沒有錯誤 ' + errs.slice(0, 3).join(' | '));
await b.close();

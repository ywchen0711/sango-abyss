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
await page.click('[data-new="0"]'); await wait(200); await page.click('[data-cls="ranger"]'); await wait(500);
await page.evaluate(() => Sango.G.save()); await page.reload(); await wait(500);
const msgs = []; let answers = [];
page.on('dialog', async d => { msgs.push(d.message()); await (answers.shift() ? d.accept() : d.dismiss()); });
const has = () => page.evaluate(() => !!localStorage.getItem('abyss-slot-0'));
// 第一次就取消
answers = [false]; await page.click('[data-del="0"]'); await wait(300);
ok(await has() && msgs.length === 1, 'cancel at first ask keeps save');
// 第一次確定、第二次取消
answers = [true, false]; await page.click('[data-del="0"]'); await wait(300);
ok(await has() && msgs.length === 3, 'cancel at second ask keeps save');
ok(/再確認一次/.test(msgs[2]) && /級/.test(msgs[1]), 'asks name/level then confirms again: ' + msgs[1] + ' / ' + msgs[2].replace(/\n/g, ' '));
// 兩次都確定才刪
answers = [true, true]; await page.click('[data-del="0"]'); await wait(300);
ok(!(await has()), 'two confirms delete save');
ok(!errs.length, 'no page errors ' + errs.slice(0, 3));
await b.close();

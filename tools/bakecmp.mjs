// 瀏覽器測試：選角、進地城、戰鬥、打開各面板、截圖。node tools/browsertest.mjs [截圖資料夾]
const OLD = process.env.OLD_TILES || "";
import { createRequire } from 'module';
const require = createRequire('C:/WulinBricks/package.json');
const puppeteer = require('puppeteer-core'); const fs = require('fs'), path = require('path');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '..');
const shots = process.argv[2];
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: "new", args: ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist", "--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--disable-gpu-vsync", "--disable-frame-rate-limit"] });
const page = await b.newPage(); await page.setViewport({ width: 1400, height: 860 });
const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await page.setRequestInterception(true);
page.on('request', r => { const u = new URL(r.url()); if (u.host !== 'local.test') return r.abort(); let f = path.join(root, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname)); if (OLD && /tiles.js$/.test(u.pathname)) f = OLD;
  const ext = path.extname(f); r.respond({ status: fs.existsSync(f) ? 200 : 404, contentType: { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' }[ext] || 'application/octet-stream', body: fs.existsSync(f) ? fs.readFileSync(f) : '' }); });
const wait = ms => new Promise(r => setTimeout(r, ms));
// 效能探測：實際時間跑自動練功，量每一格畫面花多少時間、花在哪裡 (AI / 遊戲邏輯 / 繪圖 / 存檔 / 其他)
// node tools/perfprobe.mjs [秒數/場景] [職業]
// 烘焙結果的雜湊 + 時間 (OLD_TILES=舊檔 可比較)
await page.goto('http://local.test/'); await wait(800);
const r = await page.evaluate(() => { const S = Sango, out = [];
  for (const f of [1, 2, 4, 5, 9, 14, 20, 26, 28, 30, 101]) { if (!S.AREAS[f]) continue; const L = S.makeArea(f, 0, 77 + f); const t0 = performance.now(); const c = S.bakeLevel(L); const ms = performance.now() - t0;
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let h = 0; for (let i = 0; i < d.length; i++) h = (h * 31 + d[i]) | 0; out.push(f + ':' + h + ':' + Math.round(ms)); }
  const T = S.makeTown(); const t0 = performance.now(); const c = S.bakeLevel(T); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let h = 0; for (let i = 0; i < d.length; i++) h = (h * 31 + d[i]) | 0; out.push('town:' + h + ':' + Math.round(performance.now() - t0));
  return out; });
console.log(r.join(' '));
await b.close();

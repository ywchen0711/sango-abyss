// 瀏覽器測試：選角、進地城、戰鬥、打開各面板、截圖。node tools/browsertest.mjs [截圖資料夾]
import { createRequire } from 'module';
const require = createRequire('C:/WulinBricks/package.json');
const puppeteer = require('puppeteer-core'); const fs = require('fs'), path = require('path');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '..');
const shots = process.argv[2];
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: "new", args: ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist", "--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--disable-gpu-vsync", "--disable-frame-rate-limit"] });
const page = await b.newPage(); await page.setViewport({ width: 1400, height: 860 });
const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await page.setRequestInterception(true);
page.on('request', r => { const u = new URL(r.url()); if (u.host !== 'local.test') return r.abort(); const f = path.join(root, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname));
  const ext = path.extname(f); r.respond({ status: fs.existsSync(f) ? 200 : 404, contentType: { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' }[ext] || 'application/octet-stream', body: fs.existsSync(f) ? fs.readFileSync(f) : '' }); });
const wait = ms => new Promise(r => setTimeout(r, ms));
// 效能探測：實際時間跑自動練功，量每一格畫面花多少時間、花在哪裡 (AI / 遊戲邏輯 / 繪圖 / 存檔 / 其他)
// node tools/perfprobe.mjs [秒數/場景] [職業]
// 換地圖時烘焙地圖的 CPU 剖析
await page.goto('http://local.test/'); await wait(500);
await page.evaluate(() => { for (let i = 0; i < 12; i++) localStorage.removeItem('abyss-slot-' + i); });
await page.reload(); await wait(400);
await page.click('[data-new="0"]'); await wait(200);
await page.click('[data-cls="necro"]'); await wait(600);
const cdp = await page.createCDPSession(); await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 100 });
await cdp.send('Profiler.start');
const t = await page.evaluate(() => { const S = Sango, out = []; for (const f of [1, 4, 26, 28]) { const L = S.makeArea(f, 0, 77 + f); const t0 = performance.now(); S.bakeLevel(L); out.push(f + ':' + L.w + 'x' + L.h + ' ' + Math.round(performance.now() - t0) + 'ms'); } return out; });
const { profile } = await cdp.send('Profiler.stop');
console.log(t.join('  '));
const nodes = new Map(profile.nodes.map((n) => [n.id, n])), all = new Map();
profile.samples.forEach((id, i) => { const cf = nodes.get(id).callFrame, k = (cf.functionName || '(anon)') + ' ' + cf.url.split('/').pop() + ':' + (cf.lineNumber + 1); all.set(k, (all.get(k) || 0) + (profile.timeDeltas[i] || 0) / 1000); });
const lines = new Map(); for (const n of profile.nodes) if (/tiles\.js/.test(n.callFrame.url)) for (const pt of n.positionTicks || []) lines.set(pt.line, (lines.get(pt.line) || 0) + pt.ticks);
console.log('tiles.js 熱點行 (樣本數):', [...lines.entries()].sort((a, b) => b[1] - a[1]).slice(0, 15).map(([l, t]) => l + ':' + t).join('  '));
console.log([...all.entries()].sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, v]) => v.toFixed(0).padStart(6) + 'ms  ' + k).join('\n'));
await b.close();

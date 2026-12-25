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
// 死而復生：裝備 (涅槃)、套裝、職業技能。node tools/revivetest.mjs [截圖資料夾]
await page.goto('http://local.test/'); await wait(500);
await page.evaluate(() => { for (let i = 0; i < 12; i++) Sango.storeDel('abyss-slot-' + i); });
await page.reload(); await wait(500);
await page.click('[data-new="0"]'); await wait(300);
await page.click('[data-cls="berserker"]'); await wait(600);
await page.evaluate(() => Sango.G.goFloor(1, 0)); await wait(400);
const r = await page.evaluate(async () => { const S = Sango, G = S.G, h = G.hero, W = S.Wild, out = {};
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const mon = () => G.L.ents.find(e => e.kind === 'mon' && !e.dead) || { x: G.me.x + 1, y: G.me.y, side: 1, buffSum: () => 0 };
  const slay = () => { G.me.hp = 1; S.hit(mon(), G.me, { phys: 1e9 }, {}); };
  h.lvl = 40;
  // 1) 戒指帶涅槃 40%
  const ring = S.makeItem(40, 'normal', { slot: 'ring1', plain: 1 }); ring.q = 'unique'; ring.lg = { fx: [], rules: [{ rule: 'rebirth', pct: 40 }], cond: [] };
  h.equip.ring1 = ring; G.refresh();
  out.info1 = S.reviveInfo();
  out.ruleText = S.Legend.ruleText(ring.lg.rules[0]);
  slay();
  out.rev1 = { dead: !!G.me.dead, gdead: !!G.dead, hpPct: Math.round(G.me.hp / G.me.maxHp * 100), inv: W.invT > 0, left: S.reviveInfo().left };
  const hp0 = G.me.hp; S.hit(mon(), G.me, { phys: 1e9 }, {}); out.invHit = G.me.hp === hp0 && !G.me.dead;
  await sleep(300);
  // 2) 職業技能：狂戰士「不屈」10 級
  const rid = S.REVIVE_SKILLS.berserker; out.skillName = S.SKILLS[rid].name;
  h.skills[rid] = 10; G.refresh(); out.info2 = S.reviveInfo();
  delete h.equip.ring1; G.refresh(); out.info3 = S.reviveInfo();
  // 3) 套裝：天機 6 件
  h.skills = {}; h.lvl = 60;
  S.SETS.tianji.pieces.forEach((p, i) => { h.equip[p.slot] = S.makeSetItem(60, { set: 'tianji', piece: i }); });
  G.refresh(); out.info4 = S.reviveInfo();
  out.setTip = /涅槃/.test(S.itemTooltip(h.equip.helm));
  out.sets = S.SET_KEYS.filter(k => S.SETS[k].bonus.some(b => (b.rules || []).some(x => x.rule === 'rebirth'))).map(k => S.SETS[k].name);
  // 每個職業都有復活技能
  out.cls = S.CLASS_KEYS.map(c => S.CLASSES[c].name + ':' + S.SKILLS[S.REVIVE_SKILLS[c]].name + '/' + S.SKILLS[S.REVIVE_SKILLS[c]].req);
  // 符文之語生命主題 / 隨機能力會出現涅槃
  let n = 0; for (let i = 0; i < 400; i++) { const it = S.makeItem(40, 'normal', { slot: 'armor', plain: 1 }); const x = S.Legend.extra(it, null, true); if (x && x.rule === 'rebirth') n++; }
  out.extraN = n;
  // 自動配點：30 級後會去學復活技能
  h.equip = {}; h.skills = {}; h.lvl = 40; h.skillPts = 45; h.bar = [null, null, null, null, null, null, null, null];
  S.Auto.spendPoints(); out.autoLv = h.skills[rid] || 0;
  // 冷卻中再倒下就是真的倒下
  h.skills = {}; G.refresh(); W.invT = 0; W.reviveAt = 0; h.equip.ring1 = ring; G.refresh();
  slay(); const first = !G.me.dead; W.invT = 0; await sleep(100); slay(); out.cdDeath = first && !!G.me.dead;
  return out; });
console.log(JSON.stringify(r, null, 1));
ok(r.info1.pct === 40 && r.info1.cd === 120, '涅槃戒指：回復 40%、冷卻 120 秒');
ok(/涅槃/.test(r.ruleText), '規則說明：' + r.ruleText);
ok(!r.rev1.dead && !r.rev1.gdead && r.rev1.hpPct === 40 && r.rev1.inv && r.rev1.left > 100, '倒下時原地復活，回 40% 生命，進入冷卻');
ok(r.invHit, '剛復活有無敵時間');
ok(r.info2.pct === 74 && r.info2.cd === 93, `戒指 + 職業技能「${r.skillName}」10 級：回復 ${r.info2.pct}%、冷卻 ${r.info2.cd} 秒`);
ok(r.info3.pct === 34 && r.info3.cd === 108, `只有職業技能：回復 ${r.info3.pct}%、冷卻 ${r.info3.cd} 秒`);
ok(r.info4.pct === 60 && r.setTip, '天機 6 件：涅槃 60%，套裝說明看得到');
ok(r.sets.length === 5, '有涅槃的套裝：' + r.sets.join('、'));
ok(r.cls.length === 12, '12 職業的復活技能：' + r.cls.join(' '));
ok(r.extraN > 0, `隨機特殊能力會出現涅槃 (${r.extraN}/400)`);
ok(r.autoLv > 0, `自動配點學了復活技能 ${r.autoLv} 級`);
ok(r.cdDeath, '冷卻中再倒下就真的倒下');
await page.evaluate(() => { Sango.G.dead = 0; }); await wait(200);
await page.keyboard.press('c'); await wait(300);
const sheet = await page.evaluate(() => document.body.innerText.includes('涅槃復活'));
await shot('revive-sheet');
ok(sheet, '角色面板有涅槃復活一列');
ok(!errs.length, '沒有錯誤 ' + errs.join(' | '));
await b.close();

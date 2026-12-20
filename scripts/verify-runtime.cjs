/* 真 Chrome + Playwright 运行时核对（Web Audio 移除 / 无设置模拟器 /
 * 中英文标识切换 / 提示开关 / 连线铺满视口 / 高 zoom 掉帧修复 / 无外链与错误）。
 * 用法：node scripts/verify-runtime.cjs [url] [out.json]
 */
const { chromium } = (() => {
  try { return require('playwright'); }
  catch { return require('/opt/yb/runtimes/node/24/lib/node_modules/playwright'); }
})();
const fs = require('fs');
const path = require('path');
const { URL: URLCtor } = require('node:url');
const URL = process.argv[2] || 'http://127.0.0.1:5310/';
const OUT = process.argv[3] || path.join(__dirname, '../docs/verify-runtime.json');

const checks = [];
let pass = 0, fail = 0;
const ok = (c, m, x = '') => {
  checks.push({ name: m, ok: !!c, detail: String(x) });
  if (c) pass++; else { fail++; console.log('  ✗ ' + m + (x ? ' · ' + String(x).slice(0, 160) : '')); }
};

async function sample(p, label, ms) {
  await p.evaluate(() => {
    window.__frames = [];
    let last = performance.now();
    const loop = (t) => { window.__frames.push(t - last); last = t; requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  });
  await p.waitForTimeout(ms);
  const f = await p.evaluate(() => window.__frames.slice(2).sort((a, b) => a - b));
  const q = (x) => f[Math.floor(f.length * x)] || 0;
  return {
    label, n: f.length,
    p50: +q(0.5).toFixed(1), p95: +q(0.95).toFixed(1),
    max: +f[f.length - 1].toFixed(1),
    over32: f.filter((x) => x > 32).length,
    over50: f.filter((x) => x > 50).length,
    avg: +(f.reduce((s, x) => s + x, 0) / f.length).toFixed(1),
  };
}

(async () => {
  const b = await chromium.launch({
    executablePath: '/usr/bin/google-chrome', headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });
  const p = await b.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const httpFail = [], errs = [], external = [];
  const host = new URLCtor(URL).host;
  p.on('request', (r) => {
    const u = new URLCtor(r.url());
    if (u.host && u.host !== host) external.push(r.url());
  });
  p.on('response', (r) => { if (r.status() >= 400) httpFail.push([r.status(), r.url()]); });
  p.on('pageerror', (e) => errs.push(String(e.message).slice(0, 160)));
  await p.addInitScript(() => {
    window.__audioCtor = 0;
    window.__bigArcs = 0;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) {
      const Wrapped = function (...a) { window.__audioCtor++; return new AC(...a); };
      Wrapped.prototype = AC.prototype;
      try {
        window.AudioContext = Wrapped;
        window.__wrapOk = window.AudioContext === Wrapped;
      } catch (e) { window.__wrapErr = String(e); }
    }
    const proto = CanvasRenderingContext2D.prototype;
    const orig = proto.arc;
    proto.arc = function (x, y, r, ...rest) {
      if (r * this.getTransform().a > 4000) window.__bigArcs++;
      return orig.call(this, x, y, r, ...rest);
    };
  });
  await p.goto(URL, { waitUntil: 'networkidle', timeout: 60000 });
  await p.waitForSelector('header', { timeout: 30000 });

  // 1. 移植标准：无音频、无设置模拟器
  let st = await p.evaluate(() => ({
    audioCtor: window.__audioCtor,
    wrapOk: window.__wrapOk,
    wrapErr: window.__wrapErr || null,
    htmlLang: document.documentElement.lang,
    buttons: [...document.querySelectorAll('header button')].map((x) => (x.textContent || '').trim()),
    body: document.body.innerText.slice(0, 3000),
    langKey: localStorage.getItem('android17.egg.lang'),
  }));
  ok(st.wrapOk === true, 'AudioContext 探针已确认生效（非假阳性断言）', st.wrapErr);
  ok(st.audioCtor === 0, '未构造任何 AudioContext（Web Audio 已移除）', st.audioCtor);
  ok(st.buttons.length === 6, '顶栏 6 个按钮：三阶段 + 屏保 + 提示开关 + 语言', JSON.stringify(st.buttons));
  ok(!/About phone|Android version|Tap repeatedly|Mute audio|Unmute audio/i.test(st.body),
    '无 About Phone 三连击与静音入口', st.body.slice(0, 80));
  ok(st.htmlLang === 'en' && st.buttons.includes('中'), '默认英文（原版全英文）', st.htmlLang);

  // 2. 中英文标识切换（原允许的唯一偏离）
  await p.locator('[data-lang-toggle="true"]').click();
  await p.waitForTimeout(120);
  st = await p.evaluate(() => ({
    htmlLang: document.documentElement.lang,
    body: document.body.innerText,
    langKey: localStorage.getItem('android17.egg.lang'),
    toggle: document.querySelector('[data-lang-toggle="true"]').textContent.trim(),
  }));
  ok(st.htmlLang === 'zh-CN' && st.toggle === 'EN' && st.langKey === 'zh', '切中文：html lang / 按钮 / 本地存储同步');
  ok(st.body.includes('十七星') && st.body.includes('划过全部'), '中文标识生效（顶栏与提示）');
  ok(!st.body.includes('Drag across all 17 stars'), '英文提示已换下');

  // 进入 Landroid，检查中文只换标识：遥测标签中文、星系名/数据表仍英文
  await p.locator('header button').nth(2).click();
  await p.waitForTimeout(700);
  const zh = await p.evaluate(() => {
    const pre = [...document.querySelectorAll('pre')].map((x) => x.textContent).join('\n');
    return { pre, hasCnLabel: /恒星:|光谱:|半径:|质量:|天体:/.test(pre), hasEnData: /CLASS:|BODIES:/.test(pre) === false };
  });
  ok(zh.hasCnLabel, '中文模式遥测标识为中文', zh.pre.slice(0, 100));
  ok(!/CLASS:|BODIES:|STAR:/.test(zh.pre), '遥测英文标签已换下（数据表内容仍原样）');

  // 刷新保持中文，再切回英文逐字还原
  await p.reload({ waitUntil: 'networkidle' });
  await p.waitForSelector('header');
  const persisted = await p.evaluate(() => ({
    lang: document.documentElement.lang,
    hasZh: document.body.innerText.includes('十七星'),
  }));
  ok(persisted.lang === 'zh-CN' && persisted.hasZh, '语言偏好刷新后保持');
  await p.locator('[data-lang-toggle="true"]').click();
  await p.waitForTimeout(120);
  const back = await p.evaluate(() => ({
    lang: document.documentElement.lang,
    text: document.body.innerText,
    key: localStorage.getItem('android17.egg.lang'),
  }));
  ok(back.lang === 'en' && back.key === 'en' && back.text.includes('17 Stars') &&
     !back.text.includes('十七星'), '切回英文逐字还原原版标识');

  // 3. 高 zoom 近景（穿太阳 / 着陆段）帧率与超大圆
  await p.locator('header button').nth(2).click();
  await p.waitForTimeout(500);
  await p.evaluate(() => { window.__bigArcs = 0; });
  await p.mouse.move(640, 400);
  for (let i = 0; i < 10; i++) { await p.mouse.wheel(0, -500); await p.waitForTimeout(40); }
  const zoom = await sample(p, '高 zoom 近景', 2500);
  const big = await p.evaluate(() => window.__bigArcs);
  // 判据按「真实掉帧」而非「一帧抖动」设定：修复前 p50=83.3 / p95=83.4 /
  // over50=197，此处任一条件都会失败；headless 软合成偶发 33ms 帧只记入
  // over32 观察值，不影响结论（与 §7.4 留口一致）。
  ok(zoom.p50 <= 20 && zoom.p95 <= 20 && zoom.over50 === 0,
    '高 zoom 近景稳定 60fps（无真实掉帧）',
    JSON.stringify({ ...zoom, note: 'over32 为 headless 合成抖动观察值' }));
  ok(big <= 2, '超大圆已被视口裁剪/切线近似（>4000px arc 近零）', big);

  // 4. warp 星场：中位帧率达标；偶发长帧留作 headless 软合成留口
  await p.locator('header button').nth(0).click();
  await p.waitForTimeout(400);
  await p.keyboard.down('Space');
  const warp = await sample(p, 'warp 星场', 2500);
  await p.keyboard.up('Space');
  // 同为「真实掉帧」判据：修复前 p95=33.4 / >32ms=50 占 16%，任一条件即失败；
  // headless 软合成偶发 1~2 帧 66.7ms 只按占比观察，不作为回归（§7.4 留口）。
  ok(warp.p50 <= 20 && warp.p95 <= 20 && warp.over50 <= Math.ceil(warp.n * 0.02),
    'warp 星场中位 60fps 且长帧占比达标',
    JSON.stringify({ ...warp, over50Ratio: +(warp.over50 / warp.n).toFixed(4) }));

  // 5. 十七星画布铺满视口：拖拽到屏幕边缘时紫线不再在 600px 舞台边界截断
  await p.locator('header button').nth(0).click();
  await p.waitForTimeout(400);
  const hepta = p.locator('canvas[aria-label*="Heptadecagram"]');
  const box = await hepta.boundingBox();
  ok(box && box.width === 1280 && box.height === 800,
    '十七星画布铺满视口（真源 Drawable bounds 同构）', JSON.stringify(box));
  const disc = await p.evaluate(() => {
    const c = document.querySelector('canvas[aria-label*="Heptadecagram"]');
    const ctx = c.getContext('2d');
    const at = (x, y) => [...ctx.getImageData(x, y, 1, 1).data];
    // 圆盘半径仍为 270（stageSize 600 / 2 * 0.9）：沿水平方向避开 17 颗星，
    // 内侧取纯黑、外侧取透明，由此确认视觉尺寸与位置未被全屏画布改动。
    const cx = Math.floor(c.width / 2), cy = Math.floor(c.height / 2);
    return { inside: at(cx + 260, cy), outside: at(cx + 285, cy), center: at(cx, cy) };
  });
  ok(disc.inside[3] === 255 && disc.inside[0] === 0 &&
     disc.outside[3] === 0 && disc.center[0] === 0,
    '星环视觉尺寸与位置不变（圆盘半径仍 270）', JSON.stringify(disc));
  await p.evaluate(() => {
    window.__lineTo = [];
    const P = CanvasRenderingContext2D.prototype, o = P.lineTo;
    P.lineTo = function (x, y, ...a) { window.__lineTo.push([x, y]); return o.call(this, x, y, ...a); };
  });
  await p.mouse.move(640, 130);
  await p.mouse.down();
  await p.mouse.move(1279, 400, { steps: 6 });
  await p.mouse.move(1279, 790, { steps: 3 });
  const reach = await p.evaluate(() => ({
    maxX: Math.max(...window.__lineTo.map((v) => v[0])),
    maxY: Math.max(...window.__lineTo.map((v) => v[1])),
    n: window.__lineTo.length,
  }));
  ok(reach.maxX >= 1270 && reach.maxY >= 780,
    '拖到屏幕边缘时连线端点同步到视口边缘（不再中途截断）', JSON.stringify(reach));
  const edgePurple = await p.evaluate(() => {
    const c = document.querySelector('canvas[aria-label*="Heptadecagram"]');
    const d = c.getContext('2d').getImageData(c.width - 24, 0, 24, c.height).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i] > 120 && d[i + 1] < 90 && d[i + 2] > 80) n++;
    }
    return n;
  });
  ok(edgePurple > 0, '右缘 24px 内确有紫色连线像素（视觉层面未截断）', edgePurple);
  await p.mouse.up();

  // 6. 底部提示为 Web 自加内容，可开/关且持久化
  const hintOn = await p.evaluate(() => document.body.innerText.includes('Drag across all 17 stars'));
  ok(hintOn, '默认显示底部提示（保持既有可见状态）');
  await p.locator('[data-hint-toggle="true"]').click();
  await p.waitForTimeout(120);
  const off = await p.evaluate(() => ({
    text: document.body.innerText,
    key: localStorage.getItem('android17.egg.hints'),
    pressed: document.querySelector('[data-hint-toggle="true"]').getAttribute('aria-pressed'),
  }));
  ok(!off.text.includes('Drag across all 17 stars') && off.key === 'off' && off.pressed === 'false',
    '关提示：底部文字消失 + 本地存储 + aria-pressed 同步');
  await p.reload({ waitUntil: 'networkidle' });
  await p.waitForSelector('header');
  ok(!(await p.evaluate(() => document.body.innerText.includes('Drag across all 17 stars'))),
    '提示开关偏好刷新后保持');
  await p.locator('[data-hint-toggle="true"]').click();
  await p.waitForTimeout(120);
  ok(await p.evaluate(() => document.body.innerText.includes('Drag across all 17 stars')),
    '再点开：提示恢复');

  ok(external.length === 0, '无任何跨域请求（字体/CDN/遥测全部为 0）', external.slice(0, 2));
  ok(httpFail.length === 0, 'HTTP >=400 共 0', httpFail.slice(0, 2));
  ok(errs.length === 0, 'pageerror 共 0', errs.slice(0, 2));
  await b.close();

  const out = {
    url: URL,
    summary: { pass, fail },
    frames: { zoom, warp },
    bigArcs: big,
    checks,
    note: '无 Web Audio / 无 About Phone 模拟器 / 中文仅作用于 UI 标识 / 提示开关 / 连线铺满视口 / 高 zoom 掉帧已修复',
  };
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(out, null, 2) + '\n');
  console.log(`\n  运行时核对 ${pass} 通过 / ${fail} 失败`);
  if (fail) process.exitCode = 1;
})().catch((e) => { console.error('ERR', e.message); process.exit(1); });

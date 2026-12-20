import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const checks = [];
const ok = (name, pass, detail = '') => {
  checks.push({ name, pass: Boolean(pass), detail });
  console.log(`  ${name.padEnd(48)} ${pass ? '✅' : `❌ ${detail}`}`);
};

const pkg = read('package.json');
const viteConfig = read('vite.config.ts');
const html = read('index.html');
const app = read('src/App.tsx');
const platLogo = read('src/components/PlatLogoStage.tsx');
const landroid = read('src/components/LandroidStage.tsx');
const universe = read('src/engine/universe.ts');
const renderer = read('src/engine/renderer.ts');
const strings = read('src/data/landroidStrings.ts');
const platData = read('src/data/platlogoData.ts');
const assets = read('src/data/landroidAssets.ts');
const i18n = read('src/data/i18n.ts');
const icons = read('src/components/Icons.tsx');
const exists = (p) => fs.existsSync(path.join(root, p));
const allSrc = (function collect(dir) {
  return fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((e) => {
    const rel = path.join(dir, e.name);
    if (e.isDirectory()) return collect(rel);
    return /\.(ts|tsx|js|css)$/.test(e.name) ? [read(rel)] : [];
  }).join('\n');
})('src');

// ---- Template exclusion -------------------------------------------------
ok('package.name 已脱离 react-example', pkg.includes('"name": "android17-easter-egg-web"'));
ok('无 Gemini / Express / dotenv / motion 模板依赖',
  !/(@google\/genai|express|dotenv|"motion")/.test(pkg));
ok('无冲突显式 esbuild 依赖', !pkg.includes('"esbuild"'));
ok('无全量图标库依赖，改用内联 SVG',
  !pkg.includes('lucide-react') && fs.existsSync(path.join(root, 'src/components/Icons.tsx')));
ok('metadata.json / .env.example 已排除',
  !fs.existsSync(path.join(root, 'metadata.json')) &&
  !fs.existsSync(path.join(root, '.env.example')));
ok('.gitignore 无模板白名单', !read('.gitignore').includes('!.env.example'));
ok('vite.config 无 AI Studio 插件/开关',
  !viteConfig.includes('DISABLE_HMR') && !viteConfig.includes('copy-unbundled-src-assets'));
ok('vite.config 为 ESM 且支持 Pages 子路径',
  viteConfig.includes('fileURLToPath') && viteConfig.includes('VITE_BASE_PATH'));
ok('index.html 无 Google Fonts 外链', !html.includes('fonts.googleapis.com') && !html.includes('fonts.gstatic.com'));

// ---- PlatLogoActivity / A17 puzzle -------------------------------------
const requiredConstants = [
  'const LAUNCH_TIME = 5000',
  'const EXTRA_HOLD_TIME = 1000',
  'const MIN_WARP = 1',
  'const MAX_WARP = 16',
  'const NUM_STARS = 128',
  'const NUM_PLANES = 4',
  'const MAX_DOTS = 17',
];
ok('PlatLogo 常量全量命中', requiredConstants.every((x) => platLogo.includes(x)));
ok('Space 按下开始 / 抬起停止 warp',
  /onKeyDown[\s\S]{0,500}startWarp\(\)/.test(platLogo) &&
  /onKeyUp[\s\S]{0,300}stopWarp\(\)/.test(platLogo));
ok('Logo 长按使用 pointer capture', platLogo.includes('setPointerCapture') && !platLogo.includes('onPointerLeave={stopWarp}'));
ok('星图完成释放 pointer capture', /completed = true;[\s\S]{0,200}releasePointerCapture/.test(platLogo));
ok('星点震动调用有 navigator 保护', !/^\s*navigator\.vibrate\?\.\(10\);/m.test(platLogo));
ok('三阶段 App 路由齐全',
  app.includes("'HEPTADECAGRAM'") && app.includes("'PLATLOGO'") && app.includes("'LANDROID'"));
ok('阶段回写不重置 warp hold', app.includes('platLogoEntry') && app.includes('do not re-seed'));
ok('onExitDream 使用稳定回调', app.includes('useCallback(() => {\n    setDreamMode(false);'));

// ---- 回归移植标准：无 Web Audio / 无设置模拟器 -----------------------------
ok('Web Audio 合成层已整体移除',
  !exists('src/audio/soundEngine.ts') &&
  !/AudioContext|OscillatorNode|BiquadFilterNode|createGain\(|soundEngine/.test(allSrc));
ok('静音按钮与音频/手机图标已移除',
  !app.includes('Unmute audio') && !icons.includes('export const Volume') && !icons.includes('export const Smartphone'));
ok('About Phone 三连击模拟器已移除',
  !exists('src/components/AboutPhoneModal.tsx') &&
  !app.includes('showAboutPhone') && !/REQUIRED_TAPS|TAP_WINDOW_MS|Android version/.test(allSrc));
ok('顶栏只留阶段跳转、提示开关与语言切换',
  app.includes('data-lang-toggle="true"') && app.includes('data-hint-toggle="true"') &&
  (app.match(/type="button"/g) || []).length === 6);

// ---- 唯一允许的偏离：界面标识中英文切换 -----------------------------------
ok('中英文字典与切换存在',
  exists('src/data/i18n.ts') && i18n.includes("export type Lang = 'en' | 'zh'") && app.includes('readLang'));
ok('默认英文逐字等于原版',
  i18n.includes("stars: '17 Stars'") && i18n.includes("inFlight: 'STS: IN FLIGHT'") &&
  i18n.includes("hintDrag: 'Drag across all 17 stars and close the loop · Space to skip'"));
const enBlock = i18n.split('  en: {')[1].split('  },\n  zh: {')[0];
const zhBlock = i18n.split('  zh: {')[1].split('  },\n};')[0];
const keys = (b) => [...b.matchAll(/^\s*(\w+): '/gm)].map((m) => m[1]);
ok('中文只换 UI 标识，数据表保持原样',
  !/CONSTELLATIONS|ACTIVITIES|PLANET_DESCRIPTORS|LIFE_DESCRIPTORS|STAR_SUFFIXES/.test(i18n) &&
  exists('src/data/landroidStrings.ts') && strings.includes('PLANET_DESCRIPTORS') &&
  !/[\u4e00-\u9fff]/.test(strings));
ok('en / zh 键集合严格一致',
  JSON.stringify(keys(enBlock)) === JSON.stringify(keys(zhBlock)) && keys(enBlock).length >= 40,
  JSON.stringify([keys(enBlock).length, keys(zhBlock).length]));
ok('等价近似前提：Star.pos 恒为零点（引力场 world/局部坐标一致）',
  universe.includes('this.pos = { ...Vec2Zero };') && universe.includes('public override update(_sim: Simulator, dt: number): void {\n    this.anim += dt;'));
ok('旋转上下文的切线近似已补偿',
  renderer.includes('Math.atan2(n.y - wy, n.x - wx) - rot') && renderer.includes('(autopilot.universe.now * PI2) / 10'));
ok('两阶段消费 UI 字典并持久化偏好',
  platLogo.includes('UI[lang]') && landroid.includes('UI[lang]') && i18n.includes('android17.egg.lang'));

// ---- 渲染性能（等价绘制优化，不改物理数值） --------------------------------
ok('视口裁剪与大圆等价近似就位',
  renderer.includes('circleMayBeVisible') && renderer.includes('discCoversView') &&
  renderer.includes('BIG_CIRCLE_PX') && renderer.includes('circlePath'));
ok('warp 进度 15Hz + 静态 SVG 引用', platLogo.includes('lastProgressTs') && platLogo.includes('useMemo'));
ok('HDR 闪白改独立合成层', platLogo.includes('flashRef') && platLogo.includes('style.opacity = inWarp'));
ok('十七星画布铺满视口（连线不再被 600px 舞台裁断）',
  platLogo.includes('viewW = window.innerWidth') &&
  platLogo.includes('ctx.clearRect(0, 0, viewW, viewH)') &&
  platLogo.includes('absolute inset-0 w-full h-full block touch-none'));
ok('底部提示为可开关的 Web 自加内容',
  platLogo.includes('showHints') && app.includes('data-hint-toggle') &&
  i18n.includes("HINT_KEY = 'android17.egg.hints'"));
ok('Spark 视口判定为保守包围盒（不误切跨界尾迹/光环）',
  renderer.includes('Math.min(spark.opos.x, spark.pos.x)') &&
  renderer.includes('Math.max(spark.opos.x, spark.pos.x)') &&
  !renderer.includes('spark.pos.x < vb.left'));

// ---- Landroid physics / seeds / renderer --------------------------------
const universeConstants = [
  'UNIVERSE_RANGE = 200_000',
  'NUM_PLANETS_RANGE = [1, 10]',
  'STAR_RADIUS_RANGE = [1_000, 8_000]',
  'PLANET_RADIUS_RANGE = [50, 2_000]',
  'GRAVITATION = 1e-2',
  'KEPLER_CONSTANT = 50',
  'PLANETARY_DENSITY = 2.5',
  'STELLAR_DENSITY = 0.5',
  'SPACECRAFT_MASS = 10',
  'CRAFT_SPEED_LIMIT = 5_000',
  'MAIN_ENGINE_ACCEL = 1000',
  'LAUNCH_MECO = 2',
  'LANDING_REMOVAL_TIME = 60 * 15',
  'SCALED_THRUST = true',
  'TRACK_LENGTH = 10_000',
  'FIXED_RANDOM_SEED = 5038',
];
ok('Universe 常量全量命中', universeConstants.every((x) => universe.includes(x)));
ok('dailySeed 使用零基月份', universe.includes('getMonth() * 100'));
ok('designation 前缀为 17 而非 API 37', universe.includes("return '17'") && !universe.includes("return '37'"));
ok('STAR_POINTS = 37 (API 37)', renderer.includes('STAR_POINTS = 37'));
ok('Dream 退出会交回手动控制',
  landroid.includes('Exiting the screensaver must hand control back') && landroid.includes('targetManualZoomRef.current = cameraZoomRef.current'));
ok('无 Exact port 过度声明',
  !read('src/engine/math.ts').includes('Exact port') &&
  !read('src/engine/universe.ts').includes('Exact port') &&
  !read('src/engine/renderer.ts').includes('Exact port'));

// ---- Assets / data ------------------------------------------------------
const arrayCounts = {};
for (const m of strings.matchAll(/export const (\w+): string\[\] = \[([\s\S]*?)\n\];/g)) {
  arrayCounts[m[1]] = (m[2].match(/"(?:[^"\\]|\\.)*"/g) || []).length;
}
const expectedArrayCounts = {
  PLANET_DESCRIPTORS: 32, LIFE_DESCRIPTORS: 50, ANY_DESCRIPTORS: 86,
  CONSTELLATIONS: 50, CONSTELLATIONS_RARE: 22, STAR_SUFFIXES: 36,
  STAR_SUFFIXES_RARE: 12, PLANET_TYPES: 20, ATMO_DESCRIPTORS: 27,
  FAUNA_GENERIC_PLURALS: 10, FLORA_GENERIC_PLURALS: 12,
  ATMO_GENERIC_PLURALS: 5, ACTIVITIES: 31,
};
ok('13 张 Namer 字符串表齐全',
  Object.keys(expectedArrayCounts).every((k) => arrayCounts[k] === expectedArrayCounts[k]),
  JSON.stringify(arrayCounts));
const platPathCount = (platData.match(/"name":/g) || []).length;
const textureCount = (assets.match(/name:\s*"/g) || []).length;
ok('PLATLOGO_PATHS = 95', platPathCount === 95, String(platPathCount));
ok('PLANET_TEXTURES = 10', textureCount === 10, String(textureCount));
ok('SVG path 数据无空 d', !platData.includes('"d": ""') && !assets.includes('d: ""'));

const failed = checks.filter((c) => !c.pass);
fs.mkdirSync(path.join(root, 'docs'), { recursive: true });
fs.writeFileSync(
  path.join(root, 'docs/verify-static.json'),
  JSON.stringify({ generatedBy: 'npm run verify:static', checks, passed: checks.length - failed.length, total: checks.length }, null, 2)
);
console.log(`\n  静态核对 ${checks.length - failed.length}/${checks.length}`);
if (failed.length) process.exitCode = 1;

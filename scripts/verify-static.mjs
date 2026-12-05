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
const metadata = read('metadata.json');
const env = read('.env.example');
const viteConfig = read('vite.config.ts');
const html = read('index.html');
const app = read('src/App.tsx');
const platLogo = read('src/components/PlatLogoStage.tsx');
const landroid = read('src/components/LandroidStage.tsx');
const about = read('src/components/AboutPhoneModal.tsx');
const audio = read('src/audio/soundEngine.ts');
const universe = read('src/engine/universe.ts');
const renderer = read('src/engine/renderer.ts');
const strings = read('src/data/landroidStrings.ts');
const platData = read('src/data/platlogoData.ts');
const assets = read('src/data/landroidAssets.ts');

// ---- Template exclusion -------------------------------------------------
ok('package.name 已脱离 react-example', pkg.includes('"name": "android17-easter-egg-web"'));
ok('无 Gemini / Express / dotenv / motion 模板依赖',
  !/(@google\/genai|express|dotenv|"motion")/.test(pkg));
ok('无冲突显式 esbuild 依赖', !pkg.includes('"esbuild"'));
ok('无全量图标库依赖，改用内联 SVG',
  !pkg.includes('lucide-react') && fs.existsSync(path.join(root, 'src/components/Icons.tsx')));
ok('metadata 无 SERVER_SIDE_GEMINI 能力', !metadata.includes('MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API'));
ok('.env.example 无 API key 模板', !env.includes('GEMINI_API_KEY') && !env.includes('MY_APP_URL'));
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

// ---- Settings unlock ----------------------------------------------------
ok('About Phone 三连击解锁', about.includes('const REQUIRED_TAPS = 3') && about.includes('const TAP_WINDOW_MS = 500'));
ok('About Phone 无 android17-qpr2 未核验声明', !about.includes('android17-qpr2-release'));

// ---- Audio --------------------------------------------------------------
ok('静音使用 masterGain 统一控制', audio.includes('masterGain') && audio.includes('setTargetAtTime(muted ? 0 : 1'));
ok('warp 音频链释放全部节点', audio.includes('filter?.disconnect()') && audio.includes('gain?.disconnect()'));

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

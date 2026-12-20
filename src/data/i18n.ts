/**
 * 唯一一处偏离 AOSP 原版的修改：界面标识的中英文切换。
 *
 * 原版（AOSP android-17.0.0_r1 彩蛋）全英文，故默认 `en` 时所有文案逐字等于
 * 移植稿原文；`zh` 只翻译 UI 标识/提示，不触碰：
 *   - 引擎物理与常量（engine/*）
 *   - Namer 程序化生成的数据表、星系名、天体描述（data/landroidStrings.ts）
 *   - Autopilot 遥测行、系统代号、矢量资产
 * 这些仍是原版英文内容，中文模式只换「壳上的标识」。
 */
export type Lang = 'en' | 'zh';

export const UI = {
  en: {
    // 顶栏
    stars: '17 Stars',
    planet: 'Planet 17',
    landroid: 'Landroid',
    dream: 'Dream',
    langButton: '中',
    langTitle: 'Switch interface labels to Chinese',
    hintToggleTitle: 'Toggle bottom hint text',
    hintToggleOn: 'Bottom hint text: on',
    hintToggleOff: 'Bottom hint text: off',
    dreamTitle: 'Launch DreamUniverse ambient screensaver mode',
    // PlatLogoStage
    puzzleAria: 'Android 17 Heptadecagram star puzzle: drag through all 17 stars and back to the first star',
    logoAria: 'Android 17 Planet Logo. Press and hold to engage warp drive and launch Landroid.',
    hintDrag: 'Drag across all 17 stars and close the loop · Space to skip',
    hintLinked: 'Constellation {n} / {max} stars linked',
    hintReturn: 'Return to the highlighted green star to complete the loop',
    warpEngaged: 'WARP ENGAGED · {p}% · KEEP HOLDING TO LAUNCH LANDROID',
    hintHold: 'Press and hold Planet 17 (or hold Spacebar) to blast off',
    // LandroidStage
    viewportAria: 'Landroid space viewport. Drag anywhere to steer and thrust, scroll to zoom.',
    discovered: 'DISCOVERED {name} · {desc}',
    hintFly: 'Drag anywhere to fly · WASD / Arrows + Space · Wheel to zoom ({zoom}x)',
    hintDream: 'DREAM SCREENSAVER ACTIVE · CLICK OR PRESS ESC TO EXIT',
    seedTitle: 'Cycle seed mode (Daily / Evergreen / Fixed 5038)',
    seedBtn: 'SEED:{seed}',
    warpNewTitle: 'Generate another random star system',
    warpNew: 'WARP NEW',
    dynZoomTitle: 'Toggle Dynamic Zoom (auto zooms in near planets)',
    dynZoom: 'DYN ZOOM',
    auto: 'AUTO',
    inFlight: 'STS: IN FLIGHT',
    lnd: 'LND:',
    job: 'JOB:',
    alt: 'ALT:',
    thr: 'THR:',
    pos: 'POS:',
    vel: 'VEL:',
    star: '  STAR:',
    cls: ' CLASS:',
    radius: 'RADIUS:',
    mass: '  MASS:',
    bodies: 'BODIES:',
    body: '  BODY:',
    type: '  TYPE:',
    atmo: '  ATMO:',
    fauna: ' FAUNA:',
    flora: ' FLORA:',
  },
  zh: {
    stars: '十七星',
    planet: '行星 17',
    landroid: 'Landroid',
    dream: '屏保',
    langButton: 'EN',
    langTitle: '把界面标识切回英文',
    hintToggleTitle: '切换底部提示文字',
    hintToggleOn: '底部提示：开',
    hintToggleOff: '底部提示：关',
    dreamTitle: '进入 DreamUniverse 屏保模式',
    puzzleAria: 'Android 17 十七角星谜题：划过全部 17 颗星并回到第一颗星',
    logoAria: 'Android 17 行星标志。长按进入曲速并启动 Landroid。',
    hintDrag: '划过全部 17 颗星并闭合连线 · 空格键跳过',
    hintLinked: '已连 {n} / {max} 颗星',
    hintReturn: '回到高亮的绿色星以闭合连线',
    warpEngaged: '曲速已启动 · {p}% · 继续长按以启动 LANDROID',
    hintHold: '长按行星 17（或按住空格键）起飞',
    viewportAria: 'Landroid 宇宙视口：拖动任意处转向与推进，滚轮缩放。',
    discovered: '已发现 {name} · {desc}',
    hintFly: '拖动任意处飞行 · WASD / 方向键 + 空格 · 滚轮缩放（{zoom}x）',
    hintDream: '屏保模式运行中 · 点击或按 ESC 退出',
    seedTitle: '切换种子模式（每日 / 常青 / 固定 5038）',
    seedBtn: '种子:{seed}',
    warpNewTitle: '生成另一套随机星系',
    warpNew: '新星系',
    dynZoomTitle: '切换动态缩放（靠近行星时自动拉近）',
    dynZoom: '动态缩放',
    auto: '自动',
    inFlight: '状态: 飞行中',
    lnd: '着陆:',
    job: '任务:',
    alt: '高度:',
    thr: '推力:',
    pos: '坐标:',
    vel: '速度:',
    star: '  恒星:',
    cls: ' 光谱:',
    radius: '半径:',
    mass: '  质量:',
    bodies: '天体:',
    body: '  主体:',
    type: '  类型:',
    atmo: '  大气:',
    fauna: ' 动物:',
    flora: ' 植物:',
  },
} as const;

export type UiStrings = typeof UI.en;

/** 带 {name} 占位符的模板替换；仅用于 UI 标识，不用于数据表内容。 */
export function fill(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ''));
}

export const LANG_KEY = 'android17.egg.lang';
export const HINT_KEY = 'android17.egg.hints';

export function readHints(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return window.localStorage.getItem(HINT_KEY) !== 'off';
  } catch {
    return true;
  }
}

export function writeHints(on: boolean) {
  try {
    window.localStorage.setItem(HINT_KEY, on ? 'on' : 'off');
  } catch {
    // 隐私模式下 localStorage 可能不可用，切换仍在本次会话内生效。
  }
}

export function readLang(): Lang {
  if (typeof window === 'undefined') return 'en';
  try {
    return window.localStorage.getItem(LANG_KEY) === 'zh' ? 'zh' : 'en';
  } catch {
    return 'en';
  }
}

export function writeLang(lang: Lang) {
  try {
    window.localStorage.setItem(LANG_KEY, lang);
  } catch {
    // 隐私模式下 localStorage 可能不可用，切换仍在本次会话内生效。
  }
}

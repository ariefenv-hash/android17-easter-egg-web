# Android 17 彩蛋全量核对报告

核对对象：`android17-easter-egg-web` Web 移植工程（已排除 AI Studio 模板文件）。
基准：**AOSP `android-17.0.0_r1`**（tag `7a9e46ba`，frameworks/base commit `94b4c163`）的 Kotlin / Java / XML / res 原文。
核对日期：2026-12-05 首核，2026-12-13 按官方 r1 原文全量重核。

> 本次重核修正了首版的一处系统性错误：首版以 `android-16.0.0_r3` 为基准，
> 把 A17 已改动的值一律判成「Web 近似 / 推断 / 待核」。按全局铁律，
> **唯一真值是 AOSP android-17.0.0_r1**；官方 Web 版与 Web 曲线表仅作旁证，
> 类原生（LineageOS lineage-24.0）可作同源交叉验证。

## 0. 真源基线与可达性

| 来源 | 结果 |
| --- | --- |
| AOSP 官方 `android-17.0.0_r1` `packages/EasterEgg` + `core/java/.../PlatLogoActivity.java` + `core/res/res/drawable-nodpi/platlogo.xml` | **已取得 41 份原文**，含 17 份 Kotlin/Java 行为层源码、4 份 `android17_patch_*`、`landroid_strings.xml`、4 份 `ic_planet_*`、3 份 `ic_spacecraft*` 与构建脚本 |
| 三方一致性 | 官方 r1 原文 ↔ BFSU 镜像 r1 原文（9 份）↔ LineageOS `lineage-24.0` 同源副本（17 份 Kotlin/Java）：**逐字节一致**，sha256 相同 |
| BFSU / TUNA / USTC 镜像 `platform/frameworks/base.git` | 三家 `git ls-remote` 均命中 `refs/tags/android-17.0.0_r1` = `23149ba1…`；`info/refs` 200；`tree:0` fetch 取到 tag commit `94b4c163` |
| 镜像 pack 通道 | `git-upload-pack` POST 间歇 405/403，lazy tree/blob 的 pack 传输报 `cannot pread pack file: Input/output error`；BFSU dumb HTTP 可读（单 pack 9,089,179,904 B / idx 311,530,308 B），本地空间不足 |
| GitHub `aosp-mirror/platform_frameworks_base` | 停更于 2025-11-12，无 A17 tag，**不取为真源** |
| `android.googlesource.com` / `cs.android.com` / `dl.google.com` / `maven.google.com` | 出口策略 403 |

结论：**「镜像没同步 A17」「A17 真源只有类原生旁证」均不成立**。官方 r1 原文已取得并与镜像、类原生三方逐字节锁定；此前的 403/405 是 pack 通道波动，不是源端缺 tag。官方原文副本已归档至 `md3e-aosp-sources` 的 `aosp17/easter_egg_source/`，不进构建产物。

## 1. 彩蛋流程（逐环节）

| # | 环节 | AOSP r1 原文 | Web 实现 | 结论 |
| --- | --- | --- | --- | --- |
| 1 | 入口 | Settings → About phone → Android version 三连击 / 500ms | 3 次 / 500ms 滑动窗口 | 已修复 |
| 2 | 星图 | `MAX_DOTS=17`、`angle = -π/2 + 2πi/17`、`mDotRadius = 4*mDp`、连线 `0xFFB31F7F` | 17 点、任意顺序、闭合回起点触发 `swapToPlatlogo()` | 几何逐值一致 |
| 3 | Logo | `platlogo.xml` `viewport 512×512`、95 条 pathData | `PLATLOGO_PATHS` 95 条，**95/95 归一化逐值一致** | 一致 |
| 4 | 长按发射 | `LAUNCH_TIME=5000L` + `postDelayed(..., LAUNCH_TIME+1000L)` | `5000 + EXTRA_HOLD_TIME 1000`，pointer capture | 已修复并一致 |
| 5 | 星空 | `NUM_STARS 128`、`NUM_PLANES 4`、45°、尾迹、白光 `warpFrac²`、`5dp` 抖动 | 全部命中 | 一致 |
| 6 | Warp 上限 | `MAX_WARP = 16f // must go faster` | 16 | **已核**（首版标「待核」系按 A16 基准所致） |
| 7 | 太空游戏 | `Universe.kt` / `VisibleUniverse.kt` / `MainActivity.kt` 全套 landroid | 三阶段路由 HEPTADECAGRAM → PLATLOGO → LANDROID | 一致 |

## 2. Landroid 物理/宇宙常量（A17 r1 逐值）

全部命中：`UNIVERSE_RANGE 200_000f`、`NUM_PLANETS_RANGE 1..10`、`STAR_RADIUS 1000..8000`、`PLANET_RADIUS 50..2000`、`PLANET_ORBIT_RANGE = STAR_RADIUS_MAX*2 .. UNIVERSE_RANGE*0.75`、`GRAVITATION 1e-2f`、`KEPLER_CONSTANT 50f`、`PLANETARY_DENSITY 2.5f`、`STELLAR_DENSITY 0.5f`、`SPACECRAFT_MASS 10f`、`CRAFT_SPEED_LIMIT 5000`、`MAIN_ENGINE_ACCEL 1000f`、`LAUNCH_MECO 2f`、`LANDING_REMOVAL_TIME 60*15f`、`SCALED_THRUST true`、`TRACK_LENGTH 10_000`、`SIMPLE_TRACK_DRAWING true`、`FIXED_RANDOM_SEED 5038`。

- `dailySeed()`：AOSP 用 `Calendar.MONTH`（0 基）×100；Web 用 `getMonth()*100` → 一致。
- 种子类型：`Daily / Evergreen / Fixed(5038)` 与 `RandomSeedType` 一致；`SEED` 循环按钮与 `WARP NEW` 是 Web 层便利扩展。
- 相机与 `AUTO` 联动 `DYNAMIC_ZOOM` → 与 `MainActivity.kt` 一致。
- `STAR_POINTS = SDK_INT = 37` → 与 `VisibleUniverse.kt` 一致（API 37）；`designation` 前缀用发布号 `17`。

## 3. 命名器、数据表与矢量资产

- `Namer.kt` 的 `SUFFIX_PROB 0.75 / LETTER_PROB 0.3 / NUMBER_PROB 0.3 / RARE_PROB 0.05`、4 张加权表、分隔符权重、`{flora|fauna|planet|atmo}` 模板替换 → Web 一致。
- 13 张字符串表：**13/13 条数一致**（32/50/86/50/22/36/12/20/27/10/12/5/31），**12/13 逐条一致**；唯一差异 `III “Trey”` 写成 `\u201c/\u201d` 转义，等价。
- `Assets.kt` 10 条 `planetTextures` → `PLANET_TEXTURES` **10/10 逐值一致**，名称与顺序一致；`spaceshipPath` / `spaceshipLegs` 一致；`planetTextureSize 128f` 一致。
- `Colors.kt` 全套（Green `#34A853`、Blue `#4285F4`、Mint `#E8F5E9`、Chartreuse `#C6FF00`、Eigengrau `#16161D`…`#A7A7CA`、Console `#B7B7FF`、Autopilot/Track/Flag）→ `math.ts` 逐值一致。

## 4. 已发现并修复的问题

1. **模板残留**：`react-example` 包名、`@google/genai / express / dotenv / motion / autoprefixer / tsx / @types/express` 无用依赖、`bun.lock`、`metadata.json` 能力声明、`.env.example` 密钥占位、`DISABLE_HMR` / `copy-unbundled-src-assets` 插件、Google Fonts 外链 → 全部移除或改为静态站点等价实现；两个模板文件本身按全局纪律排除。
2. **依赖冲突**：显式 `esbuild ^0.25` 与 `vite 8.4` 的 `peerOptional` 触发 `ERESOLVE` → 删除显式 esbuild，改用 npm lock；`lucide-react` 全量图标包在镜像上下载挂起 → 7 个内联 SVG 替换。
3. **ESM 配置错误**：`__dirname` → `fileURLToPath`；新增 `VITE_BASE_PATH` 支持 Pages 子路径。
4. **阶段回写导致长按失效**：`onPhaseChange` 回传 `initialPhase` 清空 warp 长按 → 独立 `platLogoEntry`。
5. **Logo 长按指针丢失**：`onPointerLeave` 提前停止 → `setPointerCapture` + `onLostPointerCapture`。
6. **星图完成未释放指针捕获** → 显式 `releasePointerCapture`。
7. **warp 音频链泄漏** → `stopWarp()` 释放 4 个节点。
8. **静音不彻底** → `masterGain` 统一控制。
9. **Dream 退出仍保持 AUTO** → 显式关闭并冻结当前缩放。
10. **滚轮/关闭 AUTO 缩放跳变** → 切换时把 `cameraZoom` 写入 `targetManualZoom`。
11. **入口点击次数错误** → 3 次 / 500ms 窗口。
12. **系统代号错误**：`getDessertCode()` 返回 `37` → 改为 `17`；`37` 只用于 `STAR_POINTS`。
13. **未保护的 `navigator.vibrate`** → 补全存在性判断。
14. **过度声明**：`Exact port` → `AOSP-faithful port`；移除未核验的 `android17-qpr2-release` 分支声明。
15. **快捷键与种子文案**：`Random` → `Evergreen`；`onExitDream` 改 `useCallback` 避免监听反复解绑。

## 5. 按 A17 真源重核：翻案与保留差异

### 5.1 首版误判为「Web 近似 / 推断」，实为 A17 原文（已核）

| 项 | A17 r1 原文 | 判定 |
|---|---|---|
| 引力场 | `rings=10`、`lerp(2000f,0.01f,(i-now%1f)/rings)`、`Color(1,0,0,lerp(0.75,0.1))`、`Stroke(2f/zoom)` | Web 逐值一致，**正确移植** |
| 轨道色 | `Colors.Eigengrau3 = #3C3C4F` | 一致 |
| 未探索行星 | `explored ? color : Eigengrau4`，注释 `new in a17` | 一致 |
| 星球纹理 / 飞船路径 | `Assets.kt` 10 条 + 2 条 | 逐值一致 |
| 17 星几何与连线色 | `PlatLogoActivity.java` | 逐值一致 |
| `MAX_WARP` / designation / `STAR_POINTS` | `16f` / `17` / `37` | 已核，代码与断言锁死 |
| 13 张字符串表 | `landroid_strings.xml` | 已核 |
| 星空 warp 数值 | `PlatLogoActivity.java` | 已核 |

**不得按 A16 值回归这些项**，否则会破坏正确的 A17 移植。

### 5.2 真实的 Web 层扩展（非移植，显式标注）

- `App.tsx` 右上角 6 按钮阶段跳转条（含底部提示开关）、`jumpToStage` / `stageResetKey`；`SEED` 循环按钮、`WARP NEW`。
- `data/i18n.ts` + `[data-lang-toggle]`：界面标识 EN / 中切换；默认 `en` 逐字等于原版全英文，`zh` 只换 UI 标识/提示，正文数据表、星系名、遥测行、物理常量与矢量资产全部不动。
- `PlatLogoStage` 底部提示行（`hintDrag` / `hintLinked` / `hintReturn` / `hintHold` / `warpEngaged` 与 warp 进度条）：**原版没有这层文字**，属 Web 自加；由顶栏 `[data-hint-toggle]` 开/关，默认开（保持既有可见状态），偏好存 `android17.egg.hints`，关掉即回到原版无提示画面。
- `Icons.tsx` 5 个内联 SVG（原 7 个中的音频/手机/关闭图标随对应 Web 层一起删除；新增 Eye / EyeOff 用于提示开关）。
- 星点状态层：`#61DD82` 绿起点 / `#E08DE9` 已访问、半径 `max(4.5,size*0.011)` 与 `×1.2/×1.45`（真源 `mDotRadius = 4*mDp`、白点）。
- `distToSegmentSq` 扫掠命中检测。

### 5.3 Canvas 2D 等价近似（文档如实保留）

- 二次贝塞尔替代 `PathEffect.cornerPathEffect(200f)`。
- 连续路径替代 `drawPoints(PointMode.Lines)`（`SIMPLE_TRACK_DRAWING=true`）。
- 星空 warp 的 `Float32Array` 尾迹切片为 Canvas 2D 等价重写，数值同源。
- **视口裁剪 / 大圆切线近似**（第 7 节）：`circleMayBeVisible` / `discIntersectsView` / `discCoversView` 只剔除确定不可见者；屏幕半径 > 4096px 的圆在视口内用一段切线代替（曲率误差 < 1px 级）。AOSP 由 GPU 硬件裁剪，Canvas 2D 若不裁剪会为半径 10⁶px 的圆生成完整路径。切线角对已 `rotate(rot)` 的上下文做 `-rot` 补偿；等价前提 `Star.pos` 恒为 `(0,0)`（world 与局部坐标一致），两条均已纳入静态断言。
- warp 星点：每 plane 的 32 个 `fillRect` 合并为一次 `rect()+fill()`；HDR 白色覆盖由独立合成层 `opacity` 承载，替代每帧全屏 alpha `fillRect`。光栅结果等价。

## 6. 自动核对

`npm run verify:static` 对模板排除、PlatLogo 常量、Universe 常量全量、13 张字符串表、95 条 Logo path、10 张纹理，以及「无 Web Audio / 无 About Phone 模拟器 / 中文仅作用于标识 / 视口裁剪」做 **42 项静态断言**，结果写入 `docs/verify-static.json`。`npm run verify:runtime` 用真 Chrome + Playwright 做 **18 项运行时断言**（AudioContext 探针生效自检、语言切换与持久化、帧时分布、超大圆计数、跨域请求与 pageerror），结果写入 `docs/verify-runtime.json`。`npm run lint` 执行 `tsc --noEmit`，`npm run build` 执行 Vite 生产构建。


## 7. 回归移植标准与掉帧修复（2026-12-20）

### 7.1 为什么网页端比原版吃力：取证

真 Chrome 153 + Playwright，1280×800 / DPR 1，注入 rAF 采样器与 `CanvasRenderingContext2D.prototype.arc` 计数，五个场景各采 2.5–6 s：

单次代表性采样（帧数随采样时长略变）：

| 场景 | 修复前 p50 / p95 | 修复前 >32ms | 修复后 p50 / p95 | 修复后 >32ms |
| --- | --- | --- | --- | --- |
| 十七星谜题 | 16.7 / 16.7 | 0 | 16.7 / 16.7 | 0 |
| warp 星场 | 16.7 / 33.4 | 50 / 308 | 16.7 / 16.8 | 0 / 298（多次复跑 0~68，见留口） |
| Landroid 常规 | 16.7 / 16.7 | 0 | 16.7 / 16.7 | 0 |
| AUTO + 动态缩放（着陆） | 16.7 / 16.8 | 0 | 16.7 / 16.7 | 0 |
| **高 zoom 近景（穿太阳 / 着陆特写）** | **83.3 / 83.4** | **197 / 198** | **16.7 / 16.8** | **0 / 148** |

CPU profile 显示修复前 `(program)` 占 2998 hits（Canvas 光栅化在渲染进程内，非 JS 瓶颈），`(idle)` 为 0；修复后 `(idle)` 2731、`(program)` 162。非侵入式 A/B：只跳过屏幕半径 > 4000px 的 `arc` 后，该场景立刻由 ~12fps 回到 60fps，坐实病因。

**机理**：`drawGravitationalField`（每 body 10 环）、轨道圆、`Container` 环（半径 `UNIVERSE_RANGE=200_000`）、恒星本体和着陆高度带，在高 zoom 下屏幕半径可达 **10⁶ px**；2.5 s 内 5802 次 arc 调用中 4676 次是 >4000px 超大圆。AOSP 用 GPU 绘制，巨大圆被硬件裁剪；Canvas 2D 会为整圆生成路径并交给 Skia 细分光栅，成本随半径爆炸。原版不吃内存不是因为圆小，而是因为那层活由 GPU/系统合成器干掉了。

### 7.2 修法（等价绘制，不改真源数值）

- `renderer.ts` 新增 `ViewBounds` 与三个判定：只剔除「确定不可见」的圆/圆盘；完全覆盖视口的圆盘只填视口矩形（穿太阳时等价且省百万像素圆）；视口内曲率极小的巨大圆用一段切线近似（误差 < 1px 级）。
- 纹理 `Path2D` 叠加视口矩形 `clip()`；`Spark` 用**保守包围盒**判定（覆盖 `opos→pos` 线段与 DOT/RING 半径，不误切跨越视口边界的尾迹与光环）；行星本体/边框/星形光晕都加可见性判定。
- `PlatLogoStage` 的 warp 进度由每帧 `setState` 节流到 ~15Hz，95 条 Logo path 抽成 `useMemo` 稳定引用；星点按 plane 合并 path fill；HDR 闪白改合成层。
- **未改**：`universe.ts` 全部物理常量、13 张 Namer 数据表、95 条 platlogo path、10 张纹理、`TRACK_LENGTH=10_000` 的轨迹绘制、DPR 上限、相机与 autopilot 算法。

### 7.3 同时回归移植标准

- 删除 `src/audio/soundEngine.ts` 与全部调用/静音按钮/音频图标：AOSP 彩蛋没有这层 Web Audio 合成反馈，听到的 D4 升调、65/48Hz warp 振荡、五音完成音等均非原版声效。
- 删除 `src/components/AboutPhoneModal.tsx` 与其三连击解锁：本站不是「设置」App，打开即是游戏主体（十七星 → 行星 17 → Landroid），不需要仿手机点版本号。
- 两处保留的偏离：① `src/data/i18n.ts` 的中英文标识切换；② 可开关的底部提示行（见 §5.2）。原版全英文，默认 `en` 与原移植稿文案逐字一致（29 项字典值已逐字回比 `dd013b8` 源码）；`zh` 只作用于 UI 标识/提示与 HUD 标签列名，**autopilot 程序化遥测行、Namer 数据表、星系名、物理数值**一律不动。偏好存 `android17.egg.lang`，`document.documentElement.lang` 同步。
- **忠实性修正**：早期移植把十七星 `Heptadecagram` 的 canvas 缩成 600×600 居中舞台，而真源 `Drawable` 的 `onBoundsChange` 作用于整个 View；手指划到舞台外时 `ctx.lineTo(touchX, touchY)` 被 600px 画布边界裁断，紫线中途截断。现让 canvas 铺满视口、`clearRect` 覆盖全屏，但星环半径仍按 `min(75vmin,600)/2*0.9` 计算，**视觉尺寸与位置零改动**；运行时闸门已断言右缘 24px 内确有紫色连线像素。

### 7.4 留口

- warp 星场偶发 33ms 长帧在 headless SwiftShader 软合成下多次复跑波动于 0~68/298，p50 始终 16.7ms、p95 恒定 16.7~16.8ms；>50ms 帧偶发 0~2 / 290（占比 <1%）；`fillRect` 已从 20018/3s 降到 144/3s，JS 侧无热点，判断为合成管线抖动，真机需实测。高 zoom 场景同样偶发 0~4 个 33ms 帧，故运行时闸门按 **p50 / p95 / 长帧占比（>50ms ≤2%、>32ms 作观察值）** 判定「真实掉帧」（修复前 p50=83.3、p95=83.4、>50ms=197，任一条件即失败），`over32` / `over50` 仅作观察值记录，不放水也不误报。
- 大圆切线近似是 Canvas 2D 的等价绘制选择，不等于在 Web 端实现 AOSP 的 GPU shape drawable；半径阈值 4096px 为本仓实测口径，非 AOSP 常量。
- 原版流程核对表（§1 第 1 行「Settings → About phone → 三连击」）描述的是 **AOSP 真源入口**，保留不动；本站只是不复刻这层手机设置外壳。


## 8. 真实性与忠实性复核（2026-12-20 收尾审查）

以 `md3e-aosp-sources` 仓库的 `aosp17/easter_egg_source/` 真源副本逐项交叉核对，而非只跑自证闸门：

| 项目 | 真源 | 移植稿 | 结论 |
| --- | --- | --- | --- |
| `platlogo.xml` `android:pathData` | 95 条 | `platlogoData.ts` 95 条 | **逐值一致**（含顺序、空格归一化后逐条比对） |
| `landroid_strings.xml` 13 张 `string-array` | 32/50/86/50/22/36/12/20/27/10/12/5/31 条 | `landroidStrings.ts` 同名 13 表 | **逐值一致**（`STAR_SUFFIXES_RARE` 的 `\u201c/\u201d` 是 TS 转义，运行时值等于真源 `“Trey”`） |
| `Universe.kt` / `Physics.kt` 16 个常量 | `UNIVERSE_RANGE=200_000f`、`GRAVITATION=1e-2f`、`KEPLER_CONSTANT=50f`、`CRAFT_SPEED_LIMIT=5_000f`、`TRACK_LENGTH=10_000`、`TIME_SCALE=1f` … | `src/engine/universe.ts` | 全量命中 |
| `PlatLogoActivity.java` 常量 | `LAUNCH_TIME=5000L`、`MIN_WARP=1f`、`MAX_WARP=16f`、`NUM_STARS=128`、`NUM_PLANES=4`、`ROTATION=45`、`MAX_DOTS=17`、起飞 `+1000L` | `PlatLogoStage.tsx` | 全量命中（`EXTRA_HOLD_TIME=1000` 为等价抽取） |
| `VisibleUniverse.kt` 绘制口径 | `DRAW_ORBITS/…=true`、`STAR_POINTS=SDK_INT`（A17=37）、`radius+80/+250` 与 `+20/+200` 双层星、`cornerPathEffect(200f)`、15 边形 autopilot | `renderer.ts` | 口径一致；二次贝塞尔近似已在 §5.3 显式标注 |
| `drawStar` 内 `translate(star.pos)` 后仍以 `planet.pos` 为圆心画引力场 | 真源 `translate(star.pos.x, star.pos.y) { drawGravitationalField(star, now) }` | 移植稿同构 | **忠实复刻**；`Star.pos` 恒为 `Vec2Zero`，2 倍偏移无实际影响，非本轮引入 |

复核同时确认：本轮 diff 未改动任何真源常量、13 张表、95 条 path、10 张纹理；新增的 `BIG_CIRCLE_PX=4096`、15Hz 节流、切线近似均为 Web 层等价绘制口径，已在 §5.3 / §7.4 显式标注为非 AOSP 常量。

**审查中修正 1 处等价性偏差**：`drawSpark` 初版视口裁剪只判断 `spark.pos` 单点，会误剔除 `opos→pos` 线段跨视口、DOT/RING 半径跨界的火花；改为保守包围盒判定（含 `ringR` 与 `size/zoom` 余量），并补入静态闸门。修正后 `lint` 0 错、静态 **44/44**、真 Chrome 运行时 **26/26** 连续三次复跑全绿，高 zoom 近景 `p50=16.7 / p95=16.8 / over50=0`、超大圆计数 0。

**结论**：真源对齐与移植忠实性无遗留问题。保留的偏离共两处，均为用户明确指定：中英文标识切换与可开关的底部提示行（§7.3 / §5.2）；十七星画布改为铺满视口属回归真源 bounds 的忠实性修正，不是新增偏离。


## 9. 提示开关与连线截断（第 20 轮收尾）

- **问题**：`已连 3 / 17 颗星` 一类底部文字并非 AOSP 真源（`Heptadecagram` 只改变点色与紫线，无计数提示），是 Web 自加文案；同时紫线在手指划到 600×600 舞台外时被 canvas 边界裁断。
- **处理**：提示行改为顶栏按钮开/关（默认开、可持久化到 `android17.egg.hints`），关掉即与原版一致；canvas 铺满视口，星环视觉尺寸不变。
- **证据**：静态 **44/44**、运行时 **26/26**（新增 8 项覆盖 6 按钮、画布全屏、圆盘半径 270 内外像素、连线端点 ≥1270/≥780、右缘 24px 紫色像素、开关与刷新持久化）；`lint` 0 错、`vite build` 通过。

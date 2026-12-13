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

- `soundEngine.ts`：Web Audio 合成（D4 半音阶逐点升调、65/48Hz warp 振荡、五音完成音、220Hz 起飞音）；AOSP 用系统音效/触觉。
- `App.tsx` 右上角 6 按钮阶段跳转条、`jumpToStage` / `stageResetKey`；`SEED` 循环按钮、`WARP NEW`。
- `AboutPhoneModal.tsx`、`Icons.tsx` 7 个内联 SVG。
- 星点状态层：`#61DD82` 绿起点 / `#E08DE9` 已访问、半径 `max(4.5,size*0.011)` 与 `×1.2/×1.45`（真源 `mDotRadius = 4*mDp`、白点）。
- `distToSegmentSq` 扫掠命中检测。

### 5.3 Canvas 2D 等价近似（文档如实保留）

- 二次贝塞尔替代 `PathEffect.cornerPathEffect(200f)`。
- 连续路径替代 `drawPoints(PointMode.Lines)`（`SIMPLE_TRACK_DRAWING=true`）。
- 星空 warp 的 `Float32Array` 尾迹切片为 Canvas 2D 等价重写，数值同源。

## 6. 自动核对

`npm run verify:static` 对模板排除（含「两文件已排除」「`.gitignore` 无白名单」）、PlatLogo 常量、17 星、三连击、Universe 常量、字符串表条数、95 条 Logo path、10 张纹理、修复项做 **31 项静态断言**，结果写入 `docs/verify-static.json`。`npm run lint` 执行 `tsc --noEmit`，`npm run build` 执行 Vite 生产构建。

# Android 17 彩蛋全量核对报告

核对对象：`android17-easter-egg-web.zip` 解压后的 Web 移植工程（排除 AI Studio 模板文件后）。
核对日期：2026-12-05。

## 0. 真源基线与可达性

| 来源 | 结果 |
| --- | --- |
| AOSP `frameworks/base` tag `android-16.0.0_r3`（GitHub aosp-mirror raw） | 成功取得 `packages/EasterEgg` 全部 Kotlin 源码、`landroid_strings.xml`、`MainActivity.kt`、`core/java/.../PlatLogoActivity.java` |
| AOSP tag `android-17.0.0_r1` / `r2` | TUNA / USTC / BFSU 的 Git 服务返回 403/405；`android.googlesource.com`、`cs.android.com` 返回 403；GitHub aosp-mirror 无对应 raw tag（404） |
| A17 公开信息 | Android Authority / IT之家 / Droid Life 对 Beta 4 彩蛋流程的报道、AOSP 代码搜索索引 |

因此：**Landroid 模拟器以 A16 真源逐值对照**（A17 沿用同一套 `packages/EasterEgg/landroid`，公开报道称为「Android 16 同款太空小游戏」）；**A17 新增部分**（17 星连线、Planet 17 漩涡 Logo、探索后星球纹理）以 AOSP 索引与公开报道交叉确认，并在下文标注为「推断/待核」。取得的真源副本仅用于本地比对，不纳入仓库与构建产物。

## 1. 彩蛋流程（逐环节）

| # | 环节 | AOSP / 报道 | Web 实现 | 结论 |
| --- | --- | --- | --- | --- |
| 1 | 入口 | Settings → About phone → Android version 快速连点；`mHits` 三连击 500ms 窗口 | 原为 5 次点击，已改为 3 次 / 500ms 滑动窗口 | 已修复 |
| 2 | 星图 | A17 新增：一圈菱形星点，任意顺序连接，回到起点闭合后显示 Logo | 17 个点、任意顺序、闭合回起点触发 `swapToPlatlogo()`；起点绿色高亮、逐点升调、震动 | 一致 [citation:49][citation:54] |
| 3 | Logo | `platlogo.xml`：绿色行星 + 中央漩涡 + 洋红星形轮廓 + 数字 17 | `PLATLOGO_PATHS` 95 条 path，`viewBox 0 0 512 512`，无空 `d` | 一致 [citation:5][citation:51] |
| 4 | 长按发射 | 长按 Logo 约 5–6 秒，震动 + 星空加速后进入太空游戏 | `LAUNCH_TIME 5000 + EXTRA_HOLD_TIME 1000`；pointer capture 保证移出元素不误停 | 已修复并一致 |
| 5 | 星空 | `NUM_STARS 128`、`NUM_PLANES 4`、45° 旋转、尾迹、白光 `warpFrac²`、`5dp` Logo 抖动、震动 | 全部命中 | 一致（A16 真源） |
| 6 | Warp 上限 | A16 真源 `MAX_WARP = 16f // must go faster`；AOSP 索引另见 `MAX_WARP = 10f // after all these years` 的其他分支 | `MAX_WARP = 16` | 保留 16；A17 tag 未取到，**待核** [citation:3][citation:47] |
| 7 | 太空游戏 | A17 沿用 A16 同款 Landroid | 三阶段路由 HEPTADECAGRAM → PLATLOGO → LANDROID | 一致 [citation:52] |

## 2. Landroid 物理/宇宙常量（A16 真源逐值）

全部命中：`UNIVERSE_RANGE 200000`、`NUM_PLANETS_RANGE 1..10`、`STAR_RADIUS 1000..8000`、`PLANET_RADIUS 50..2000`、`PLANET_ORBIT_RANGE = STAR_RADIUS_MAX*2 .. UNIVERSE_RANGE*0.75`、`GRAVITATION 1e-2`、`KEPLER_CONSTANT 50`、`PLANETARY_DENSITY 2.5`、`STELLAR_DENSITY 0.5`、`SPACECRAFT_MASS 10`、`CRAFT_SPEED_LIMIT 5000`、`MAIN_ENGINE_ACCEL 1000`、`LAUNCH_MECO 2`、`LANDING_REMOVAL_TIME 900`、`SCALED_THRUST true`、`TRACK_LENGTH 10000`、`FIXED_RANDOM_SEED 5038`、`TIME_SCALE 1`、`MAX_VALID_DT 1`。

- `dailySeed()`：AOSP 用 `Calendar.MONTH`（0 基）×100；Web 用 `getMonth()`×100 → 一致。
- 种子类型：`Daily / Evergreen / Fixed(5038)` 与 `RandomSeedType` 一致；`SEED` 循环按钮与 `WARP NEW` 是 Web 便利扩展。
- 相机：`DEFAULT_CAMERA_ZOOM 1`、`MIN_CAMERA_ZOOM 250/200000`、`MAX_CAMERA_ZOOM 5`、动态缩放 `500/dist`、平滑速度 `1.5` → 与 `MainActivity.kt` 一致。
- `AUTO` 按钮联动 `DYNAMIC_ZOOM`（AOSP `MainActivity.kt` L259–268）→ Web 一致。
- `STAR_POINTS = SDK_INT = 37` → 与 `VisibleUniverse.kt` 一致（API 37）。

## 3. 命名器与数据表

`Namer.kt` 的 `SUFFIX_PROB 0.75 / LETTER_PROB 0.3 / NUMBER_PROB 0.3 / RARE_PROB 0.05`、4 张加权表、分隔符权重（15/3/1…/0.1）、`{flora|fauna|planet|atmo}` 模板替换，Web 实现全部一致。

13 张字符串表均存在；Web 表为 **A17 移植数据**（如 32/50/86/50/22/36/12/20/27/10/12/5/31 条），条目数普遍多于 A16 真源（31/49/76/48/19/36/12/20/26/9/8/5/23）。逐条包含性检查：A16 的 362 个条目中仅 4 项存在版本差异（`Cuckoo` 被移入 `CONSTELLATIONS_RARE`、`Petit Four → Petitfour`、`Nat` 缺失、`III “Trey”` 以 Unicode 转义保留），属于数据表版本演进，不判定为缺陷。

## 4. 已发现并修复的问题

1. **模板残留**：`react-example` 包名、`@google/genai / express / dotenv / motion / autoprefixer / tsx / @types/express` 无用依赖、`bun.lock`、`metadata.json` 的 `MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API`、`.env.example` 的密钥占位、AI Studio 专用 `DISABLE_HMR` / `copy-unbundled-src-assets` 插件、Google Fonts 外链 → 全部移除或改为静态站点等价实现。
2. **依赖冲突**：显式 `esbuild ^0.25` 与 `vite 8.4` 的 `peerOptional esbuild ^0.27/^0.28` 触发 `ERESOLVE` → 删除显式 esbuild，改用 npm lock。
   **安装卡点**：`lucide-react` 全量图标包（数千文件）在该镜像上下载/解压挂起 → 用 7 个内联 SVG 图标替换，依赖树全部命中本地缓存。
3. **ESM 配置错误**：`vite.config.ts` 混用 CommonJS `__dirname` → 改用 `fileURLToPath`；新增 `VITE_BASE_PATH` 支持 GitHub Pages 子路径。
4. **阶段回写导致长按失效**：`onPhaseChange` 把 `stage` 回传为 `initialPhase`，触发子组件重置 effect，清空正在进行的 warp 长按 → 新增独立的 `platLogoEntry` 只在显式跳阶段时更新。
5. **Logo 长按指针丢失**：`onPointerLeave` 会在手指移出元素时提前停止 → 改用 `setPointerCapture` + `onLostPointerCapture`。
6. **星图完成未释放指针捕获** → 完成时显式 `releasePointerCapture`。
7. **warp 音频链泄漏**：`BiquadFilterNode` 与 `GainNode` 从未断开 → `stopWarp()` 完整释放 4 个节点。
8. **静音不彻底**：静音只停 warp，已排程的提示音仍会响完 → 增加 `masterGain` 统一控制。
9. **Dream 退出仍保持 AUTO**：屏保退出后自动驾驶和动态缩放未交回手动 → 显式关闭并冻结当前缩放。
10. **滚轮/关闭 AUTO 缩放跳变** → 切换时把当前 `cameraZoom` 写入 `targetManualZoom`。
11. **入口点击次数错误** → 5 次改为 AOSP 式 3 次 / 500ms 窗口。
12. **系统代号错误**：`getDessertCode()` 返回 `37`（API level），AOSP 实际为 `RELEASE_OR_CODENAME` 去小写字母 → 改为 `17`；`37` 只用于 `STAR_POINTS`。**（A17 精确值待核，见风险项）**
13. **未保护的 `navigator.vibrate`** → 补全存在性判断。
14. **过度声明**：源码注释中的 "Exact port" → 改为 "AOSP-faithful port" 并注明差异；`AboutPhoneModal` 中未核验的 `android17-qpr2-release` 分支声明移除。
15. **快捷键与种子文案**：`Random` → `Evergreen`，与 AOSP 枚举对齐；`onExitDream` 改为 `useCallback` 避免事件监听反复解绑。

## 5. 保留差异与风险项

- **A17 真源未直接取得**（网络出口限制）；MAX_WARP、designation 前缀、A17 专属渲染改动属于基于 A16 真源 + AOSP 索引 + 公开报道的最佳推断。
- **引力场绘制**：A16 真源 `rings 8 / force 200→0.01 / alpha 0.5→0.1`；Web 为 `10 / 2000 / 0.75` 且带 `now%1` 动画偏移，属于 Web 视觉近似（A17 可能改过，未取到真源，不擅自回改）。
- **轨道颜色 / 轨迹 / 角点圆滑**：AOSP `Color(0x8000FFFF)`、`drawPoints(PointMode.Lines)`、`PathEffect.cornerPathEffect(200)`；Web 用 `Eigengrau3`、连续 path、二次贝塞尔近似 —— 均为 Canvas 2D 等价近似。
- **星球纹理**：A17 新增特性（A16 真源无），Web 用 10 张 `PLANET_TEXTURES` + 探索后上色实现，无法逐值对照。
- **音频**：AOSP 使用系统音效/触觉，Web 用 Web Audio 合成，属于合理替代。
- **数据表**：采用 A17 移植条目，与 A16 真源存在 4 项命名/归组差异（见第 3 节）。

## 6. 自动核对

`npm run verify:static` 对模板排除、PlatLogo 常量、17 星、三连击、Universe 常量、字符串表条数、95 条 Logo path、10 张纹理、修复项做 31 项静态断言，结果写入 `docs/verify-static.json`。`npm run lint` 执行 `tsc --noEmit`，`npm run build` 执行 Vite 生产构建。

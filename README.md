# Android 17 Easter Egg · Cinnamon Bun (Web)

A static, dependency-light Web port of the Android 17 Easter Egg:

1. **17 Stars** — connect the 17 diamond stars in any order and return to the highlighted first star to close the loop.
2. **Planet 17** — the Cinnamon Bun swirl logo appears; hold it (or hold <kbd>Space</kbd>) for 6 seconds to engage warp.
3. **Landroid** — fly the spacecraft, discover planets, toggle `AUTO`, `DYN ZOOM`, seed modes (`Daily / Evergreen / Fixed 5038`), or enter the `Dream` screensaver.

Baseline: **AOSP `android-17.0.0_r1`** (`94b4c163`). The 41-file official Easter Egg source is archived under `aosp17/easter_egg_source/` in `md3e-aosp-sources`; official Web documentation and Web motion curves are reference only. LineageOS `lineage-24.0` is used as byte-identical cross-check.

The simulator is an AOSP-faithful port of `frameworks/base/packages/EasterEgg` (`Universe.kt`, `Physics.kt`, `Autopilot.kt`, `Namer.kt`, `VisibleUniverse.kt`) and `PlatLogoActivity.java`. See [docs/AOSP_VERIFICATION.md](docs/AOSP_VERIFICATION.md) for the full source-by-source audit, fixes, and known limitations.

## Quick start

```bash
npm install
npm run dev          # http://localhost:3000
npm run lint         # tsc --noEmit
npm run verify:static
npm run build        # dist/
npm run preview
```

No API keys, server, or environment variables are required. Everything runs in the browser (Canvas 2D + vibration API); **no Web Audio synthesis** — the original egg has no such feedback layer. Fonts use system fallbacks; there are no external network requests.

### GitHub Pages / sub-path deploy

```bash
VITE_BASE_PATH=/<repo-name>/ npm run build
```

## Controls

| Where | Input |
| --- | --- |
| Star puzzle | drag across all 17 stars, then back to the green first star |
| Planet 17 | pointer hold, or hold <kbd>Space</kbd> (5 s warp + 1 s hold) |
| Landroid | drag anywhere / <kbd>WASD</kbd> + <kbd>Space</kbd> / wheel to zoom |
| Shortcuts | <kbd>P</kbd> autopilot, <kbd>Z</kbd> dynamic zoom, <kbd>Esc</kbd> exits Dream |
| Header | jump between stages, `Dream` screensaver, **EN / 中** label switch |

## Layout

```
src/
  App.tsx                     three-stage router
  components/PlatLogoStage.tsx star puzzle + Starfield + warp
  components/LandroidStage.tsx simulation loop, HUD, flight stick
  engine/                     math, universe physics, autopilot, namer, renderer
  data/                       platlogo paths, Landroid strings, SVG assets, i18n labels
docs/AOSP_VERIFICATION.md     full audit (incl. §7 runtime evidence)
scripts/verify-static.mjs     static assertions
scripts/verify-runtime.cjs    real-Chrome runtime assertions
```

## Notes

- This is a study/port, not an official Google product. AOSP-derived assets and string tables belong to their respective copyright holders (Apache-2.0).
- `STAR_POINTS = 37` reflects Android 17's API level; the system designation prefix uses the release number `17`.
- Vibration is best-effort and device-dependent; no audio is synthesized in the browser.
- AI Studio template files (`.env.example`, `metadata.json`, `bun.lock`) are excluded; `npm run verify:static` asserts their absence.
- Web-layer extensions (stage-jump header, seed loop, star state colors) are labeled in `docs/AOSP_VERIFICATION.md` §5.2.
- Intentional deviations from the all-English original: the EN / 中 interface-label switch (`src/data/i18n.ts`, default `en` reproduces the original strings verbatim), and the bottom hint line (Web-added, toggleable via the header eye button, pref `android17.egg.hints`, default on). Namer tables, star-system names, telemetry lines, physics constants and SVG assets are untouched.
- The Settings → About phone → triple-tap unlock simulator has been removed: this port opens directly into the egg itself, not a phone-settings mock.
- Rendering is viewport-culled with an equivalent tangent approximation for circles far larger than the viewport; see §7 for the frame-time evidence behind the high-zoom / solar-transit / landing stutter fix.

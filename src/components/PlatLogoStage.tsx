import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { PLATLOGO_PATHS, PLATLOGO_VIEWBOX } from '../data/platlogoData';
import { Lang, UI, fill } from '../data/i18n';

const LAUNCH_TIME = 5000;
const EXTRA_HOLD_TIME = 1000;
const MIN_WARP = 1;
const MAX_WARP = 16;
const NUM_STARS = 128;
const NUM_PLANES = 4;
const ROTATION_RAD = (45 * Math.PI) / 180;
const MAX_DOTS = 17;

export type PlatLogoPhase = 'HEPTADECAGRAM' | 'PLATLOGO';

interface PlatLogoStageProps {
  lang: Lang;
  /** 底部提示文字为 Web 自加内容，由顶栏开关控制；关闭后回到原版无提示状态。 */
  showHints: boolean;
  initialPhase?: PlatLogoPhase;
  onPhaseChange?: (phase: PlatLogoPhase) => void;
  onLaunchLandroid: () => void;
}

// Segment-to-point distance squared helper so fast pointer sweeps never skip a star
function distToSegmentSq(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const vx = bx - ax;
  const vy = by - ay;
  const wx = px - ax;
  const wy = py - ay;
  const lenSq = vx * vx + vy * vy;
  if (lenSq === 0) return wx * wx + wy * wy;
  const t = Math.max(0, Math.min(1, (wx * vx + wy * vy) / lenSq));
  const projX = ax + t * vx;
  const projY = ay + t * vy;
  const dx = px - projX;
  const dy = py - projY;
  return dx * dx + dy * dy;
}

export const PlatLogoStage: React.FC<PlatLogoStageProps> = ({
  lang,
  showHints,
  initialPhase = 'HEPTADECAGRAM',
  onPhaseChange,
  onLaunchLandroid,
}) => {
  const starCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const heptaCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const logoWrapRef = useRef<HTMLDivElement | null>(null);
  const logoPointerIdRef = useRef<number | null>(null);
  const flashRef = useRef<HTMLDivElement | null>(null);

  const [phase, setPhase] = useState<PlatLogoPhase>(initialPhase);
  const [connectedCount, setConnectedCount] = useState(0);
  const [isWarping, setIsWarping] = useState(false);
  const [warpProgress, setWarpProgress] = useState(0);
  const [heptaFadingOut, setHeptaFadingOut] = useState(false);
  const t = UI[lang];

  // 95 条 pathData 是静态真源资产，抽成稳定元素引用，避免 warp 进度更新时
  // 每帧重新 diff 整棵 SVG（Web 层渲染优化，不改 platlogoData 一个字节）。
  const logoPaths = useMemo(() => PLATLOGO_PATHS.map((p, idx) => (
    <path
      key={`${p.name}-${idx}`}
      d={p.d}
      fill={p.fill ?? 'none'}
      stroke={p.stroke ?? 'none'}
      strokeWidth={p.strokeWidth}
      strokeLinecap={p.strokeLineCap}
    />
  )), []);

  const phaseRef = useRef<PlatLogoPhase>(initialPhase);
  const warpRef = useRef<number>(initialPhase === 'HEPTADECAGRAM' ? 0.1 : MIN_WARP);
  const warpTargetAnimRef = useRef<{
    active: boolean;
    from: number;
    to: number;
    startTime: number;
    duration: number;
  }>({ active: false, from: 0.1, to: 1, startTime: 0, duration: 250 });

  const isHoldingWarpRef = useRef(false);
  const warpStartTsRef = useRef<number | null>(null);
  const lastRumbleTsRef = useRef<number>(0);

  const prefersReducedMotion = useRef<boolean>(
    typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );

  // Sync external initialPhase resets (e.g., replay stage 1 or skip to stage 2)
  useEffect(() => {
    phaseRef.current = initialPhase;
    setPhase(initialPhase);
    setHeptaFadingOut(false);
    setIsWarping(false);
    setWarpProgress(0);
    isHoldingWarpRef.current = false;
    logoPointerIdRef.current = null;
    warpStartTsRef.current = null;
    warpTargetAnimRef.current.active = false;
    warpRef.current = initialPhase === 'HEPTADECAGRAM' ? 0.1 : MIN_WARP;
  }, [initialPhase]);

  const swapToPlatlogo = useCallback(() => {
    if (phaseRef.current === 'PLATLOGO') return;
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate?.([25, 40, 35]);
    }
    setHeptaFadingOut(true);
    phaseRef.current = 'PLATLOGO';
    setPhase('PLATLOGO');
    onPhaseChange?.('PLATLOGO');

    // Animate warp from 0.1 -> MIN_WARP (1.0) over 250ms like AOSP ObjectAnimator
    warpTargetAnimRef.current = {
      active: true,
      from: warpRef.current,
      to: MIN_WARP,
      startTime: performance.now(),
      duration: 250,
    };
  }, [onPhaseChange]);

  const startWarp = useCallback(() => {
    if (isHoldingWarpRef.current) return;
    if (phaseRef.current !== 'PLATLOGO') {
      swapToPlatlogo();
    }
    isHoldingWarpRef.current = true;
    warpStartTsRef.current = performance.now();
    warpTargetAnimRef.current = {
      active: true,
      from: MIN_WARP,
      to: MAX_WARP,
      startTime: performance.now(),
      duration: LAUNCH_TIME,
    };
    setIsWarping(true);
  }, [swapToPlatlogo]);

  const stopWarp = useCallback(() => {
    if (!isHoldingWarpRef.current) return;
    isHoldingWarpRef.current = false;
    const pointerId = logoPointerIdRef.current;
    if (
      pointerId !== null &&
      logoWrapRef.current?.hasPointerCapture(pointerId)
    ) {
      logoWrapRef.current.releasePointerCapture(pointerId);
    }
    logoPointerIdRef.current = null;
    warpStartTsRef.current = null;
    warpTargetAnimRef.current.active = false;
    warpRef.current = MIN_WARP;
    setIsWarping(false);
    setWarpProgress(0);
    if (logoWrapRef.current) {
      logoWrapRef.current.style.transform = 'translate3d(0px, 0px, 0px)';
    }
  }, []);

  // Keyboard Spacebar shortcut (matches PlatLogoActivity.onKeyDown / onKeyUp)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !e.repeat) {
        // Ignore if user focused a header button
        if (document.activeElement instanceof HTMLButtonElement) return;
        e.preventDefault();
        startWarp();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        stopWarp();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [startWarp, stopWarp]);

  // Starfield animation loop (AOSP PlatLogoActivity.Starfield faithful Web port)
  useEffect(() => {
    const canvas = starCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const stars = new Float32Array(NUM_STARS * 4);
    let width = 0;
    let height = 0;
    let radius = 0;
    let buffer = 0;
    let starSize = 2;

    const initStars = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      starSize = 2;
      buffer = starSize * NUM_PLANES * 2 * MAX_WARP;
      radius = Math.hypot(width, height) / 2 + buffer;

      for (let i = 0; i < NUM_STARS; i++) {
        const angle = Math.random() * 2 * Math.PI;
        const dist = Math.random() * radius;
        stars[4 * i + 2] = Math.cos(angle) * dist;
        stars[4 * i + 3] = Math.sin(angle) * dist;
        stars[4 * i + 0] = -10000;
        stars[4 * i + 1] = -10000;
      }
    };

    initStars();
    window.addEventListener('resize', initStars);

    let rafId = 0;
    let lastTs = performance.now();
    let launched = false;
    // Warp 百分比与进度条只需 ~15Hz；旧实现每帧 setState 会重渲染整棵 SVG。
    let lastProgressTs = 0;

    const frame = (now: number) => {
      const dt = now - lastTs;
      lastTs = now;

      // Update warp animation if active
      const anim = warpTargetAnimRef.current;
      if (anim.active) {
        const t = Math.min(1, (now - anim.startTime) / anim.duration);
        warpRef.current = anim.from + (anim.to - anim.from) * t;
        if (t >= 1) {
          anim.active = false;
        }
      }

      const warp = warpRef.current;
      const dtSec = dt / 1000;
      const inWarp = warp > 1;
      const warpFrac = Math.max(0, Math.min(1, (warp - MIN_WARP) / (MAX_WARP - MIN_WARP)));

      // Check launch trigger (LAUNCH_TIME + 1000ms hold)
      if (isHoldingWarpRef.current && warpStartTsRef.current !== null && !launched) {
        const elapsed = now - warpStartTsRef.current;
        if (now - lastProgressTs > 66) {
          lastProgressTs = now;
          setWarpProgress(Math.min(1, elapsed / (LAUNCH_TIME + EXTRA_HOLD_TIME)));
        }

        if (now - lastRumbleTsRef.current > 65 && warpFrac > 0.05) {
          lastRumbleTsRef.current = now;
          if (typeof navigator !== 'undefined' && 'vibrate' in navigator && Math.random() < warpFrac) {
            navigator.vibrate?.(Math.round(8 + warpFrac * 24));
          }
        }

        if (elapsed >= LAUNCH_TIME + EXTRA_HOLD_TIME) {
          launched = true;
          isHoldingWarpRef.current = false;
          if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
            navigator.vibrate?.([60, 30, 120]);
          }
          onLaunchLandroid();
          return;
        }
      }

      // Logo vibration / shake during warp (exact AOSP translationX/Y)
      if (logoWrapRef.current) {
        if (warpFrac > 0 && !prefersReducedMotion.current) {
          const sx = Math.random() * warpFrac * 5 * 2;
          const sy = Math.random() * warpFrac * 5 * 2;
          logoWrapRef.current.style.transform = `translate3d(${sx.toFixed(2)}px, ${sy.toFixed(2)}px, 0px)`;
        } else {
          logoWrapRef.current.style.transform = 'translate3d(0px, 0px, 0px)';
        }
      }

      // Draw black cosmic sky
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, width, height);

      ctx.save();
      ctx.translate(width / 2, height / 2);
      ctx.rotate(ROTATION_RAD);

      if (dt > 0 && dt < 1000) {
        if (inWarp && !prefersReducedMotion.current) {
          ctx.translate(Math.random() * (warp - 1), Math.random() * (warp - 1));
        }

        const speedBase = 0.05 * dtSec * warp;
        for (let i = 0; i < NUM_STARS; i++) {
          const plane = Math.floor((i / NUM_STARS) * NUM_PLANES) + 1;
          let x = stars[4 * i + 2];
          let y = stars[4 * i + 3];
          const speed = speedBase * plane;
          x += x * speed;
          y += y * speed;

          if (x * x + y * y >= radius * radius) {
            const angle = Math.random() * 2 * Math.PI;
            const dist = Math.random() * 0.1 * radius;
            x = Math.cos(angle) * dist;
            y = Math.sin(angle) * dist;
          }

          stars[4 * i + 2] = x;
          stars[4 * i + 3] = y;
          if (inWarp) {
            const tailScale = 1 / (1 + speed * warp);
            stars[4 * i + 0] = x * tailScale;
            stars[4 * i + 1] = y * tailScale;
          } else {
            stars[4 * i + 0] = -10000;
            stars[4 * i + 1] = -10000;
          }
        }
      }

      const slice = Math.floor(NUM_STARS / NUM_PLANES);
      for (let p = 0; p < NUM_PLANES; p++) {
        const value = Math.min(1, (p + 1) / (NUM_PLANES - 1));
        const c = Math.round(value * 255);
        const w = starSize * (p + 1);
        ctx.strokeStyle = `rgb(${c}, ${c}, ${c})`;
        ctx.fillStyle = `rgb(${c}, ${c}, ${c})`;
        ctx.lineWidth = w;
        ctx.lineCap = 'round';

        const start = p * slice;
        const end = p === NUM_PLANES - 1 ? NUM_STARS : (p + 1) * slice;

        if (inWarp) {
          ctx.beginPath();
          for (let i = start; i < end; i++) {
            const x0 = stars[4 * i + 0];
            const y0 = stars[4 * i + 1];
            const x1 = stars[4 * i + 2];
            const y1 = stars[4 * i + 3];
            if (x0 > -9000) {
              ctx.moveTo(x0, y0);
              ctx.lineTo(x1, y1);
            }
          }
          ctx.stroke();
        }

        // 每个 plane 的 32 个星点合并成一次 path fill（fillRect ×32 → fill ×1，
        // 光栅结果逐像素等价），消除每帧上百次小矩形提交。
        ctx.beginPath();
        for (let i = start; i < end; i++) {
          const x1 = stars[4 * i + 2];
          const y1 = stars[4 * i + 3];
          ctx.rect(x1 - w / 2, y1 - w / 2, w, w);
        }
        ctx.fill();
      }

      ctx.restore();

      // HDR white flash overlay during warp (frac * frac)
      // Web 端用独立合成层的 opacity 承载，等价于 AOSP 在 canvas 上叠白色
      // alpha 覆盖，省掉每帧一次全屏半透明 fillRect。
      if (flashRef.current) {
        flashRef.current.style.opacity = inWarp && warpFrac > 0
          ? (warpFrac * warpFrac).toFixed(4)
          : '0';
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', initStars);
    };
  }, [onLaunchLandroid]);

  // Heptadecagram 17-star connect-the-dots Canvas & pointer handler
  useEffect(() => {
    if (phase !== 'HEPTADECAGRAM') return;
    const canvas = heptaCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // 真源 Heptadecagram 的 Drawable bounds 是整个 View，手指划到屏幕边缘时
    // mDrawingPath 仍可延伸到 bounds 内任意处。早期移植把 canvas 缩成 600×600
    // 的居中舞台，导致 ctx.lineTo(touchX, touchY) 在画布边界被裁断；这里让
    // canvas 铺满视口，但星环的视觉尺寸/位置仍按同一基准计算，不改变画面。
    let viewW = 0;
    let viewH = 0;
    let cx = 0;
    let cy = 0;
    let ringRadius = 0;
    let dotRadius = 5;
    let hitRadius = 26;
    let lineWidth = 5;
    const dotsXY = new Float32Array(MAX_DOTS * 2);

    let path: number[] = [];
    let isTracking = false;
    let touchX = 0;
    let touchY = 0;
    let prevTouchX = 0;
    let prevTouchY = 0;
    let completed = false;

    const layout = () => {
      viewW = window.innerWidth;
      viewH = window.innerHeight;
      const stageSize = Math.min(Math.round(Math.min(viewW, viewH) * 0.75), 600);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(viewW * dpr);
      canvas.height = Math.floor(viewH * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      cx = viewW / 2;
      cy = viewH / 2;
      ringRadius = (stageSize / 2) * 0.9;
      dotRadius = Math.max(4.5, stageSize * 0.011);
      hitRadius = Math.max(24, stageSize * 0.078);
      lineWidth = Math.max(4, stageSize * 0.011);

      for (let i = 0; i < MAX_DOTS; i++) {
        const angle = -Math.PI / 2 + (2 * Math.PI * i) / MAX_DOTS;
        dotsXY[i * 2] = cx + Math.cos(angle) * ringRadius;
        dotsXY[i * 2 + 1] = cy + Math.sin(angle) * ringRadius;
      }
      draw();
    };

    const drawTargetDot = (x: number, y: number, r: number, visited: boolean, isStartNext: boolean) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.PI / 4);
      if (isStartNext) {
        ctx.fillStyle = '#61DD82';
        ctx.shadowColor = '#61DD82';
        ctx.shadowBlur = 14;
      } else if (visited) {
        ctx.fillStyle = '#E08DE9';
        ctx.shadowColor = '#E08DE9';
        ctx.shadowBlur = 8;
      } else {
        ctx.fillStyle = '#FFFFFF';
        ctx.shadowColor = 'rgba(255,255,255,0.6)';
        ctx.shadowBlur = 6;
      }
      const drawR = isStartNext ? r * 1.45 : visited ? r * 1.2 : r;
      ctx.fillRect(-drawR, -drawR, drawR * 2, drawR * 2);
      ctx.restore();
    };

    const draw = () => {
      ctx.clearRect(0, 0, viewW, viewH);

      // Black cosmic disc behind the 17 stars (matches AOSP mBgPaint drawCircle)
      ctx.beginPath();
      ctx.arc(cx, cy, ringRadius, 0, Math.PI * 2);
      ctx.fillStyle = '#000000';
      ctx.fill();

      // Subtle guide ring inside the 17 stars
      ctx.beginPath();
      ctx.arc(cx, cy, ringRadius, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
      ctx.lineWidth = 1;
      ctx.stroke();

      if (path.length > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(dotsXY[path[0] * 2], dotsXY[path[0] * 2 + 1]);
        for (let i = 1; i < path.length; i++) {
          ctx.lineTo(dotsXY[path[i] * 2], dotsXY[path[i] * 2 + 1]);
        }
        if (isTracking && path.length <= MAX_DOTS) {
          ctx.lineTo(touchX, touchY);
        }
        ctx.strokeStyle = '#B31F7F';
        ctx.lineWidth = lineWidth;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.stroke();
        ctx.restore();
      }

      const visitedSet = new Set(path);
      const readyToClose = path.length === MAX_DOTS;
      for (let i = 0; i < MAX_DOTS; i++) {
        drawTargetDot(
          dotsXY[i * 2],
          dotsXY[i * 2 + 1],
          dotRadius,
          visitedSet.has(i),
          readyToClose && path[0] === i
        );
      }
    };

    const checkDotAtSegment = (ax: number, ay: number, bx: number, by: number): boolean => {
      let hitAny = false;
      const hitSq = hitRadius * hitRadius;

      // Sample along segment for accurate ordering when dragging quickly across adjacent dots
      const dist = Math.hypot(bx - ax, by - ay);
      const steps = Math.max(1, Math.ceil(dist / (hitRadius * 0.45)));
      for (let s = 1; s <= steps; s++) {
        const t = s / steps;
        const sx = ax + (bx - ax) * t;
        const sy = ay + (by - ay) * t;

        for (let i = 0; i < MAX_DOTS; i++) {
          const dx = dotsXY[i * 2];
          const dy = dotsXY[i * 2 + 1];
          const dSq =
            steps === 1
              ? distToSegmentSq(dx, dy, ax, ay, bx, by)
              : (sx - dx) * (sx - dx) + (sy - dy) * (sy - dy);
          if (dSq < hitSq) {
            if (path.length === 0) {
              path.push(i);
              hitAny = true;
              if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate?.(10);
            } else {
              const lastDot = path[path.length - 1];
              if (lastDot !== i) {
                const visited = path.includes(i);
                if (!visited || (path.length === MAX_DOTS && path[0] === i)) {
                  path.push(i);
                  hitAny = true;
                  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate?.(10);
                }
              }
            }
          }
        }
      }
      if (hitAny) {
        setConnectedCount(Math.min(MAX_DOTS, path.length));
      }
      return hitAny;
    };

    const getLocalXY = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      };
    };

    const onPointerDown = (e: PointerEvent) => {
      if (completed) return;
      canvas.setPointerCapture(e.pointerId);
      const { x, y } = getLocalXY(e);
      path = [];
      isTracking = true;
      touchX = x;
      touchY = y;
      prevTouchX = x;
      prevTouchY = y;
      setConnectedCount(0);
      checkDotAtSegment(x, y, x, y);
      draw();
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!isTracking || completed) return;
      const { x, y } = getLocalXY(e);
      prevTouchX = touchX;
      prevTouchY = touchY;
      touchX = x;
      touchY = y;
      checkDotAtSegment(prevTouchX, prevTouchY, touchX, touchY);
      draw();

      if (path.length > MAX_DOTS) {
        completed = true;
        isTracking = false;
        if (canvas.hasPointerCapture(e.pointerId)) {
          canvas.releasePointerCapture(e.pointerId);
        }
        draw();
        swapToPlatlogo();
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (completed) return;
      if (canvas.hasPointerCapture(e.pointerId)) {
        canvas.releasePointerCapture(e.pointerId);
      }
      isTracking = false;
      path = [];
      setConnectedCount(0);
      draw();
    };

    layout();
    window.addEventListener('resize', layout);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);

    return () => {
      window.removeEventListener('resize', layout);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
    };
  }, [phase, swapToPlatlogo]);

  return (
    <div className="relative w-full h-full overflow-hidden bg-black select-none">
      {/* Starfield background canvas */}
      <canvas ref={starCanvasRef} className="absolute inset-0 w-full h-full block" />
      {/* Warp HDR 闪白合成层（等价替代每帧全屏 alpha fillRect） */}
      <div ref={flashRef} className="pointer-events-none absolute inset-0 bg-white opacity-0" aria-hidden="true" />

      {/* Center Stage Container (75% of min viewport side, max 600px) */}
      <div className="relative z-10 w-full h-full flex items-center justify-center">
        {/* Stage 1: Heptadecagram 17-Star Constellation */}
        {(phase === 'HEPTADECAGRAM' || heptaFadingOut) && (
          <div
            className={`absolute inset-0 flex items-center justify-center transition-opacity duration-500 ${
              heptaFadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
            }`}
          >
            <canvas
              ref={heptaCanvasRef}
              className="absolute inset-0 w-full h-full block touch-none cursor-crosshair"
              aria-label={t.puzzleAria}
            />
          </div>
        )}

        {/* Stage 2: Android 17 Cinnamon Bun Swirl PlatLogo (platlogo.xml) */}
        <div
          ref={logoWrapRef}
          onPointerDown={(e) => {
            e.preventDefault();
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
              logoPointerIdRef.current = e.pointerId;
            } catch {
              // Pointer capture is best-effort; keyboard and fallback path still work.
            }
            startWarp();
          }}
          onPointerUp={(e) => {
            if (e.currentTarget.hasPointerCapture(e.pointerId)) {
              e.currentTarget.releasePointerCapture(e.pointerId);
            }
            logoPointerIdRef.current = null;
            stopWarp();
          }}
          onLostPointerCapture={stopWarp}
          onPointerCancel={stopWarp}
          role="button"
          tabIndex={phase === 'PLATLOGO' ? 0 : -1}
          aria-label={t.logoAria}
          className={`relative flex items-center justify-center transition-opacity duration-500 touch-none ${
            phase === 'PLATLOGO'
              ? 'opacity-100 cursor-grab active:cursor-grabbing pointer-events-auto'
              : 'opacity-0 pointer-events-none'
          }`}
          style={{
            width: 'min(75vmin, 560px)',
            height: 'min(75vmin, 560px)',
          }}
        >
          <svg
            viewBox={PLATLOGO_VIEWBOX}
            className="w-full h-full drop-shadow-[0_0_40px_rgba(179,31,127,0.35)]"
            aria-hidden="true"
          >
            {logoPaths}
          </svg>
        </div>
      </div>

      {/* Subtle bottom instruction line (Web-added hint text, toggleable) */}
      {showHints && <div className="pointer-events-none fixed bottom-6 inset-x-0 z-20 flex flex-col items-center justify-center px-4 text-center">
        {phase === 'HEPTADECAGRAM' ? (
          <p className="font-mono text-xs tracking-wide text-[#A7A7CA] tabular-nums">
            {connectedCount === 0
              ? t.hintDrag
              : connectedCount < MAX_DOTS
              ? fill(t.hintLinked, { n: connectedCount, max: MAX_DOTS })
              : t.hintReturn}
          </p>
        ) : (
          <div className="flex flex-col items-center gap-2">
            <p className="font-mono text-xs tracking-wide text-[#B7B7FF] tabular-nums">
              {isWarping
                ? fill(t.warpEngaged, { p: Math.round(warpProgress * 100) })
                : t.hintHold}
            </p>
            <div className="w-56 h-0.5 bg-white/15 overflow-hidden">
              <div
                className="h-full bg-[#61DD82] transition-[transform] duration-75 origin-left"
                style={{ transform: `scaleX(${warpProgress})` }}
              />
            </div>
          </div>
        )}
      </div>}
    </div>
  );
};

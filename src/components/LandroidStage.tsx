import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  COLORS,
  PI2,
  Vec2,
  Vec2Zero,
  clamp,
  expSmooth,
  lexp,
  vAngle,
  vDist,
  vFromAngleMag,
  vMag,
  vStr,
  vSub,
} from '../engine/math';
import { Namer } from '../engine/namer';
import { Autopilot } from '../engine/autopilot';
import {
  Planet,
  RandomSeedType,
  UNIVERSE_RANGE,
  Universe,
  getSeedForType,
  getSystemDesignation,
} from '../engine/universe';
import { renderUniverseFrame } from '../engine/renderer';
import { soundEngine } from '../audio/soundEngine';

const DEFAULT_CAMERA_ZOOM = 1;
const MIN_CAMERA_ZOOM = 250 / UNIVERSE_RANGE; // 0.00125
const MAX_CAMERA_ZOOM = 5;
const STICK_MIN_RADIUS = 50;
const STICK_MAX_RADIUS = 100;

interface TelemetrySnapshot {
  starName: string;
  designation: string;
  starClass: string;
  starRadius: number;
  starMass: number;
  totalPlanets: number;
  exploredPlanets: Array<{
    name: string;
    description: string;
    atmosphere: string;
    fauna: string;
    flora: string;
  }>;
  autopilotEnabled: boolean;
  autopilotLines: string[];
  landingPlanetName: string | null;
  landingActivity: string | null;
  altToClosest: number | null;
  thrustPct: number;
  posStr: string;
  vel: number;
  cameraZoom: number;
}

interface LandroidStageProps {
  dreamMode: boolean;
  onExitDream: () => void;
}

function capitalize(str: string): string {
  if (!str) return str;
  return str.charAt(0).toUpperCase() + str.slice(1);
}

export const LandroidStage: React.FC<LandroidStageProps> = ({ dreamMode, onExitDream }) => {
  const spaceCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const stickCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [seedType, setSeedType] = useState<RandomSeedType>('Daily');
  const [seedCounter, setSeedCounter] = useState(0);
  const [autoEnabled, setAutoEnabled] = useState(dreamMode);
  const [dynamicZoom, setDynamicZoom] = useState(dreamMode);
  const [toastDiscovery, setToastDiscovery] = useState<string | null>(null);
  const [telemetry, setTelemetry] = useState<TelemetrySnapshot | null>(null);

  const universeRef = useRef<Universe | null>(null);
  const cameraZoomRef = useRef<number>(DEFAULT_CAMERA_ZOOM);
  const targetManualZoomRef = useRef<number>(DEFAULT_CAMERA_ZOOM);
  const dynamicZoomRef = useRef<boolean>(dreamMode);
  const keysPressedRef = useRef<Set<string>>(new Set());
  const stickActiveRef = useRef<{ origin: Vec2; target: Vec2 } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Sync dreamMode prop into autopilot & dynamicZoom.
  // Exiting the screensaver must hand control back instead of leaving AUTO engaged.
  useEffect(() => {
    const u = universeRef.current;
    if (dreamMode) {
      setAutoEnabled(true);
      setDynamicZoom(true);
      dynamicZoomRef.current = true;
      if (u?.ship.autopilot) {
        u.ship.autopilot.enabled = true;
      }
    } else {
      if (u?.ship.autopilot) {
        u.ship.autopilot.enabled = false;
        u.ship.thrust = { ...Vec2Zero };
      }
      setAutoEnabled(false);
      setDynamicZoom(false);
      dynamicZoomRef.current = false;
      targetManualZoomRef.current = cameraZoomRef.current;
    }
  }, [dreamMode]);

  useEffect(() => {
    dynamicZoomRef.current = dynamicZoom;
  }, [dynamicZoom]);

  // Create/rebuild universe when seedType or seedCounter changes
  useEffect(() => {
    const seed = getSeedForType(seedType);
    const namer = new Namer();
    const u = new Universe(namer, seed);
    u.initRandom(dreamMode);

    u.callbacks.onPlanetDiscovered = (planet: Planet, isFirstTime: boolean) => {
      if (isFirstTime) {
        soundEngine.playPlanetDiscovered();
        if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
          navigator.vibrate?.([20, 30, 40]);
        }
        setToastDiscovery(`DISCOVERED ${planet.name.toUpperCase()} · ${planet.description.toUpperCase()}`);
        if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
        toastTimerRef.current = window.setTimeout(() => setToastDiscovery(null), 4000);
      }
    };

    u.callbacks.onBounce = () => {
      soundEngine.playBounce();
    };

    const autopilot = new Autopilot(u.ship, u);
    u.ship.autopilot = autopilot;
    u.addEntity(autopilot);
    autopilot.enabled = dreamMode || autoEnabled;
    if (dreamMode) {
      dynamicZoomRef.current = true;
      setDynamicZoom(true);
    }

    universeRef.current = u;
    cameraZoomRef.current = DEFAULT_CAMERA_ZOOM;
    targetManualZoomRef.current = DEFAULT_CAMERA_ZOOM;

    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seedType, seedCounter]);

  const toggleAutopilot = useCallback(() => {
    const u = universeRef.current;
    if (!u?.ship.autopilot) return;
    const next = !u.ship.autopilot.enabled;
    u.ship.autopilot.enabled = next;
    if (!next) {
      u.ship.thrust = { ...Vec2Zero };
      targetManualZoomRef.current = cameraZoomRef.current;
    }
    setAutoEnabled(next);
    setDynamicZoom(next);
    dynamicZoomRef.current = next;
  }, []);

  const toggleDynamicZoom = useCallback(() => {
    setDynamicZoom((prev) => {
      const next = !prev;
      dynamicZoomRef.current = next;
      if (!next) {
        targetManualZoomRef.current = cameraZoomRef.current;
      }
      return next;
    });
  }, []);

  const cycleSeed = useCallback(() => {
    setSeedType((prev) => {
      const next: RandomSeedType =
        prev === 'Daily' ? 'Evergreen' : prev === 'Evergreen' ? 'Fixed' : 'Daily';
      return next;
    });
    setSeedCounter((c) => c + 1);
  }, []);

  const generateNewRandomSystem = useCallback(() => {
    setSeedType('Evergreen');
    setSeedCounter((c) => c + 1);
  }, []);

  // Keyboard flight controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (dreamMode && (e.code === 'Escape' || e.code === 'Space')) {
        onExitDream();
        return;
      }
      if (e.code === 'KeyP' && !e.repeat && !dreamMode) {
        toggleAutopilot();
        return;
      }
      if (e.code === 'KeyZ' && !e.repeat && !dreamMode) {
        toggleDynamicZoom();
        return;
      }
      keysPressedRef.current.add(e.code);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysPressedRef.current.delete(e.code);
      const u = universeRef.current;
      if (
        u &&
        !u.ship.autopilot?.enabled &&
        !stickActiveRef.current &&
        ['ArrowUp', 'KeyW', 'Space'].includes(e.code)
      ) {
        u.ship.thrust = { ...Vec2Zero };
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [dreamMode, onExitDream, toggleAutopilot, toggleDynamicZoom]);

  // Main simulation + rendering loop
  useEffect(() => {
    const canvas = spaceCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    let rafId = 0;
    let lastHudUpdate = 0;

    const tick = (nowMs: number) => {
      const u = universeRef.current;
      if (u) {
        // Apply keyboard controls if autopilot is off and stick is idle
        const keys = keysPressedRef.current;
        if (!u.ship.autopilot?.enabled && !stickActiveRef.current) {
          const turnSpeed = 3.2;
          const dtApprox = Math.min(0.05, u.dt || 1 / 60);
          if (keys.has('ArrowLeft') || keys.has('KeyA')) {
            u.ship.angle = (u.ship.angle - turnSpeed * dtApprox) % PI2;
          }
          if (keys.has('ArrowRight') || keys.has('KeyD')) {
            u.ship.angle = (u.ship.angle + turnSpeed * dtApprox) % PI2;
          }
          if (keys.has('ArrowUp') || keys.has('KeyW') || keys.has('Space')) {
            u.ship.thrust = vFromAngleMag(u.ship.angle, 1);
          } else {
            u.ship.thrust = { ...Vec2Zero };
          }
        }

        u.step(nowMs);

        const closest = u.closestPlanet();
        const distToNearestSurf = Math.max(0, vMag(vSub(u.ship.pos, closest.pos)) - closest.radius * 1.2);
        const targetZoom = dynamicZoomRef.current
          ? clamp(500 / Math.max(1, distToNearestSurf), MIN_CAMERA_ZOOM, MAX_CAMERA_ZOOM)
          : targetManualZoomRef.current;

        cameraZoomRef.current = expSmooth(
          cameraZoomRef.current,
          targetZoom,
          u.dt || 1 / 60,
          dynamicZoomRef.current ? 1.5 : 8
        );

        const followPos = u.follow ? u.follow.pos : Vec2Zero;
        const cameraOffset = { x: -followPos.x, y: -followPos.y };

        renderUniverseFrame(ctx, u, width, height, cameraZoomRef.current, cameraOffset);

        // Throttle React HUD updates to ~15Hz for zero stutter
        if (nowMs - lastHudUpdate > 66) {
          lastHudUpdate = nowMs;
          const distToClosest = Math.round(vDist(closest.pos, u.ship.pos) - closest.radius);
          setTelemetry({
            starName: u.star.name,
            designation: getSystemDesignation(u),
            starClass: u.star.cls,
            starRadius: Math.round(u.star.radius),
            starMass: u.star.mass,
            totalPlanets: u.planets.length,
            exploredPlanets: u.planets
              .filter((p) => p.explored)
              .map((p) => ({
                name: p.name,
                description: capitalize(p.description),
                atmosphere: capitalize(p.atmosphere),
                fauna: capitalize(p.fauna),
                flora: capitalize(p.flora),
              })),
            autopilotEnabled: Boolean(u.ship.autopilot?.enabled),
            autopilotLines: u.ship.autopilot?.telemetryLines ?? [],
            landingPlanetName: u.ship.landing ? u.ship.landing.planet.name.toUpperCase() : null,
            landingActivity: u.ship.landing ? u.ship.landing.text.toUpperCase() : null,
            altToClosest: distToClosest < 10_000 ? distToClosest : null,
            thrustPct: Math.round(vMag(u.ship.thrust) * 100),
            posStr: vStr(u.ship.pos),
            vel: Math.round(vMag(u.ship.velocity)),
            cameraZoom: cameraZoomRef.current,
          });
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  // Virtual FlightStick Canvas & Mouse Wheel Zoom
  useEffect(() => {
    const stickCanvas = stickCanvasRef.current;
    if (!stickCanvas) return;
    const ctx = stickCanvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = window.innerWidth;
      const h = window.innerHeight;
      stickCanvas.width = Math.floor(w * dpr);
      stickCanvas.height = Math.floor(h * dpr);
      stickCanvas.style.width = `${w}px`;
      stickCanvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const drawStick = () => {
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      const stick = stickActiveRef.current;
      if (!stick) return;

      const delta = vSub(stick.target, stick.origin);
      const mag = Math.min(STICK_MAX_RADIUS, vMag(delta));
      const r = Math.max(STICK_MIN_RADIUS, mag);
      const a = vAngle(delta);
      const end = {
        x: stick.origin.x + Math.cos(a) * mag,
        y: stick.origin.y + Math.sin(a) * mag,
      };

      ctx.save();
      ctx.strokeStyle = '#00FF00';
      ctx.lineWidth = 2;
      if (mag < STICK_MIN_RADIUS) {
        ctx.setLineDash([2, 4]);
      } else {
        ctx.setLineDash([]);
      }
      ctx.beginPath();
      ctx.arc(stick.origin.x, stick.origin.y, r, 0, PI2);
      ctx.stroke();

      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(stick.origin.x, stick.origin.y);
      ctx.lineTo(end.x, end.y);
      ctx.stroke();
      ctx.restore();
    };

    const applyStickVector = (vec: Vec2) => {
      const u = universeRef.current;
      if (!u) return;
      // Manual flight overrides autopilot if user grabs stick (except in Dream mode)
      if (dreamMode) return;
      if (u.ship.autopilot?.enabled) {
        u.ship.autopilot.enabled = false;
        setAutoEnabled(false);
        setDynamicZoom(false);
        dynamicZoomRef.current = false;
      }

      const ship = u.ship;
      if (vec.x === 0 && vec.y === 0) {
        ship.thrust = { ...Vec2Zero };
      } else {
        const a = vAngle(vec);
        ship.angle = a;
        const m = vMag(vec);
        if (m < STICK_MIN_RADIUS) {
          ship.thrust = { ...Vec2Zero };
        } else {
          const scaled = clamp(lexp(STICK_MIN_RADIUS, STICK_MAX_RADIUS, m), 0, 1);
          ship.thrust = vFromAngleMag(a, scaled);
        }
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (dreamMode) {
        onExitDream();
        return;
      }
      stickCanvas.setPointerCapture(e.pointerId);
      const pos = { x: e.clientX, y: e.clientY };
      stickActiveRef.current = { origin: pos, target: pos };
      drawStick();
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!stickActiveRef.current) return;
      stickActiveRef.current.target = { x: e.clientX, y: e.clientY };
      applyStickVector(vSub(stickActiveRef.current.target, stickActiveRef.current.origin));
      drawStick();
    };

    const onPointerUp = (e: PointerEvent) => {
      if (stickCanvas.hasPointerCapture(e.pointerId)) {
        stickCanvas.releasePointerCapture(e.pointerId);
      }
      stickActiveRef.current = null;
      applyStickVector(Vec2Zero);
      drawStick();
    };

    const onWheel = (e: WheelEvent) => {
      if (dreamMode) return;
      e.preventDefault();
      if (dynamicZoomRef.current) {
        dynamicZoomRef.current = false;
        setDynamicZoom(false);
        targetManualZoomRef.current = cameraZoomRef.current;
      }
      const zoomFactor = Math.exp(-e.deltaY * 0.0012);
      targetManualZoomRef.current = clamp(
        targetManualZoomRef.current * zoomFactor,
        MIN_CAMERA_ZOOM,
        MAX_CAMERA_ZOOM
      );
    };

    stickCanvas.addEventListener('pointerdown', onPointerDown);
    stickCanvas.addEventListener('pointermove', onPointerMove);
    stickCanvas.addEventListener('pointerup', onPointerUp);
    stickCanvas.addEventListener('pointercancel', onPointerUp);
    stickCanvas.addEventListener('wheel', onWheel, { passive: false });

    return () => {
      window.removeEventListener('resize', resize);
      stickCanvas.removeEventListener('pointerdown', onPointerDown);
      stickCanvas.removeEventListener('pointermove', onPointerMove);
      stickCanvas.removeEventListener('pointerup', onPointerUp);
      stickCanvas.removeEventListener('pointercancel', onPointerUp);
      stickCanvas.removeEventListener('wheel', onWheel);
    };
  }, [dreamMode, onExitDream]);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#16161D] select-none">
      {/* Main Universe Canvas */}
      <canvas ref={spaceCanvasRef} className="absolute inset-0 w-full h-full block" />

      {/* Virtual FlightStick Overlay Canvas */}
      <canvas
        ref={stickCanvasRef}
        className={`absolute inset-0 w-full h-full block touch-none ${
          dreamMode ? 'cursor-pointer' : 'cursor-crosshair'
        }`}
        aria-label="Landroid space viewport. Drag anywhere to steer and thrust, scroll to zoom."
      />

      {/* First-time Discovery Banner */}
      {toastDiscovery && (
        <div className="pointer-events-none fixed top-16 inset-x-0 z-30 flex justify-center px-4">
          <div className="bg-[#16161D]/90 border border-[#34A853]/60 px-4 py-2 font-mono text-xs tracking-wider text-[#61DD82]">
            {toastDiscovery}
          </div>
        </div>
      )}

      {/* AOSP Telemetry HUD */}
      {telemetry && (
        <div className="pointer-events-none fixed inset-0 z-20 p-4 sm:p-6 flex flex-col justify-between">
          {/* Top-Left Star & Discovered Bodies Catalog (with AOSP flicker-in) */}
          <div className="animate-flicker-in-delay-1000 max-w-md max-h-[58vh] overflow-y-auto pr-2 pointer-events-auto">
            <pre className="font-mono text-[11px] sm:text-xs leading-[1.25] tracking-[0.06em] text-[#B7B7FF] tabular-nums whitespace-pre-wrap">
{`  STAR: ${telemetry.starName} (${telemetry.designation})
 CLASS: ${telemetry.starClass}
RADIUS: ${telemetry.starRadius}
  MASS: ${telemetry.starMass.toExponential(2)}
BODIES: ${telemetry.exploredPlanets.length} / ${telemetry.totalPlanets}

${telemetry.exploredPlanets
  .map(
    (p) =>
      `  BODY: ${p.name}
  TYPE: ${p.description}
  ATMO: ${p.atmosphere}
 FAUNA: ${p.fauna}
 FLORA: ${p.flora}`
  )
  .join('\n\n')}`}
            </pre>
          </div>

          {/* Bottom Telemetry & Controls */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            {/* Left hint on desktop when manual */}
            <div className="hidden md:block pointer-events-none">
              {!dreamMode && (
                <p className="font-mono text-[11px] text-[#A7A7CA]/70 tracking-wide tabular-nums">
                  Drag anywhere to fly · WASD / Arrows + Space · Wheel to zoom ({telemetry.cameraZoom.toFixed(2)}x)
                </p>
              )}
              {dreamMode && (
                <p className="font-mono text-[11px] text-[#B7B7FF]/80 tracking-wide">
                  DREAM SCREENSAVER ACTIVE · CLICK OR PRESS ESC TO EXIT
                </p>
              )}
            </div>

            {/* AOSP Bottom Telemetry Block */}
            <div className="w-full sm:w-[440px] flex flex-col gap-2">
              {telemetry.autopilotEnabled && (
                <div className="animate-flicker-in">
                  <pre className="font-mono text-xs leading-[1.25] tracking-[0.06em] text-[#4285F4] tabular-nums whitespace-pre-wrap">
                    {telemetry.autopilotLines.join('\n')}
                  </pre>
                </div>
              )}

              <div className="flex items-end justify-between gap-3">
                <div className="animate-flicker-in">
                  <pre className="font-mono text-xs leading-[1.25] tracking-[0.06em] text-[#B7B7FF] tabular-nums whitespace-pre">
{`${
  telemetry.landingPlanetName
    ? `LND: ${telemetry.landingPlanetName}\nJOB: ${telemetry.landingActivity}`
    : telemetry.altToClosest !== null
    ? `ALT: ${telemetry.altToClosest}`
    : 'STS: IN FLIGHT'
}
THR: ${telemetry.thrustPct}%
POS: ${telemetry.posStr}
VEL: ${telemetry.vel}`}
                  </pre>
                </div>

                {/* Console Buttons (hidden in DreamUniverse screensaver mode, matching DreamUniverse.kt) */}
                {!dreamMode && (
                  <div className="animate-flicker-in-delay-500 pointer-events-auto flex flex-wrap items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={cycleSeed}
                      title="Cycle seed mode (Daily / Evergreen / Fixed 5038)"
                      className="min-h-[40px] px-3 py-2 font-mono text-xs tracking-wider text-[#B7B7FF] border border-[#B7B7FF]/60 hover:border-[#B7B7FF] bg-[#16161D]/80 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      SEED:{seedType.toUpperCase()}
                    </button>
                    {seedType === 'Evergreen' && (
                      <button
                        type="button"
                        onClick={generateNewRandomSystem}
                        title="Generate another random star system"
                        className="min-h-[40px] px-3 py-2 font-mono text-xs tracking-wider text-[#B7B7FF] border border-[#B7B7FF]/60 hover:border-[#B7B7FF] bg-[#16161D]/80 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        WARP NEW
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={toggleDynamicZoom}
                      aria-pressed={dynamicZoom}
                      title="Toggle Dynamic Zoom (auto zooms in near planets)"
                      className={`min-h-[40px] px-3 py-2 font-mono text-xs tracking-wider border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        dynamicZoom
                          ? 'bg-[#292936] text-white border-[#B7B7FF]'
                          : 'bg-transparent text-[#B7B7FF] border-[#B7B7FF]/60 hover:border-[#B7B7FF]'
                      }`}
                    >
                      DYN ZOOM
                    </button>
                    <button
                      type="button"
                      onClick={toggleAutopilot}
                      aria-pressed={autoEnabled}
                      className={`min-h-[40px] px-4 py-2 font-mono text-xs tracking-wider border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        autoEnabled
                          ? 'bg-[#4285F4] text-white border-[#B7B7FF]'
                          : 'bg-transparent text-[#B7B7FF] border-[#B7B7FF] hover:bg-[#4285F4]/20'
                      }`}
                    >
                      AUTO
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

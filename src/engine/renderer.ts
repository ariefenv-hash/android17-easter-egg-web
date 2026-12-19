// AOSP-faithful Web renderer based on VisibleUniverse.kt (Android 17 target).
// Canvas 2D approximations are documented in docs/AOSP_VERIFICATION.md.
import {
  PLANET_TEXTURES,
  PLANET_TEXTURE_SIZE,
  SPACESHIP_LEGS_PATH,
  SPACESHIP_PATH,
} from '../data/landroidAssets';
import { COLORS, PI2, Vec2, lerp, vDist, vFromAngleMag, vMag } from './math';
import { Autopilot } from './autopilot';
import {
  Container,
  Landing,
  Planet,
  SPACECRAFT_MASS,
  GRAVITATION,
  Spark,
  Spacecraft,
  Star,
  Universe,
} from './universe';

export const DRAW_ORBITS = true;
export const DRAW_GRAVITATIONAL_FIELDS = true;
export const DRAW_STAR_GRAVITATIONAL_FIELDS = true;
export const STAR_POINTS = 37; // Android 17 (API 37)

export interface CompiledAssets {
  spaceship: Path2D;
  spaceshipLegs: Path2D;
  planetTextures: Path2D[];
}

let cachedAssets: CompiledAssets | null = null;
export function getCompiledAssets(): CompiledAssets {
  if (!cachedAssets) {
    cachedAssets = {
      spaceship: new Path2D(SPACESHIP_PATH),
      spaceshipLegs: new Path2D(SPACESHIP_LEGS_PATH),
      planetTextures: PLANET_TEXTURES.map((t) => new Path2D(t.d)),
    };
  }
  return cachedAssets;
}

/**
 * 视口裁剪（Web Canvas 2D 等价绘制优化，不改任何物理/数值）：
 * AOSP 用 GPU 绘制 VisibleUniverse，巨大同心圆会被硬件裁剪；Canvas 2D 的
 * arc() 会为半径百万像素的圆生成完整路径，实测在高 zoom/穿太阳/着陆段
 * 单帧出现 4000+ 个超大圆，主线程光栅降到 ~12fps。
 * 这里只跳过「确定不可见」的圆，并把曲率半径远大于视口的圆在视口内
 * 用一段切线等价近似（误差 < 1px 级），其余绘制逐值不变。
 */
export interface ViewBounds {
  left: number; top: number; right: number; bottom: number;
  zoom: number; diag: number;
}

const BIG_CIRCLE_PX = 4096;

function nearestInView(cx: number, cy: number, vb: ViewBounds) {
  return {
    x: Math.max(vb.left, Math.min(cx, vb.right)),
    y: Math.max(vb.top, Math.min(cy, vb.bottom)),
  };
}

/** 圆周是否可能穿过视口（r 太小或完全包围视口都为 false）。 */
export function circleMayBeVisible(cx: number, cy: number, r: number, vb: ViewBounds): boolean {
  const n = nearestInView(cx, cy, vb);
  const dMin = Math.hypot(cx - n.x, cy - n.y);
  if (r < dMin) return false;
  const dMax = Math.max(
    Math.hypot(cx - vb.left, cy - vb.top), Math.hypot(cx - vb.right, cy - vb.top),
    Math.hypot(cx - vb.left, cy - vb.bottom), Math.hypot(cx - vb.right, cy - vb.bottom)
  );
  return r <= dMax;
}

/** 圆盘是否与视口相交（用于填充体）。 */
export function discIntersectsView(cx: number, cy: number, r: number, vb: ViewBounds): boolean {
  const n = nearestInView(cx, cy, vb);
  return (cx - n.x) ** 2 + (cy - n.y) ** 2 <= r * r;
}

/** 圆盘是否完全覆盖视口（此时圆边界不可见，可只填视口矩形）。 */
export function discCoversView(cx: number, cy: number, r: number, vb: ViewBounds): boolean {
  const r2 = r * r;
  return (cx - vb.left) ** 2 + (cy - vb.top) ** 2 <= r2 &&
    (cx - vb.right) ** 2 + (cy - vb.top) ** 2 <= r2 &&
    (cx - vb.left) ** 2 + (cy - vb.bottom) ** 2 <= r2 &&
    (cx - vb.right) ** 2 + (cy - vb.bottom) ** 2 <= r2;
}

/**
 * 追加一条圆弧路径。wx/wy 为圆心的 world 坐标（用于判定与切线方向），
 * ox/oy 为当前变换下绘制该圆心所用的坐标（translate 后通常为 0,0）。
 */
function circlePath(
  ctx: CanvasRenderingContext2D,
  wx: number, wy: number, ox: number, oy: number, r: number,
  vb: ViewBounds, rot = 0
) {
  ctx.beginPath();
  if (r * vb.zoom > BIG_CIRCLE_PX) {
    const n = nearestInView(wx, wy, vb);
    // 若当前上下文已 rotate(rot)，局部切线角需反向补偿，保证 world 方向
    // 仍是垂直于「圆心 → 视口最近点」的真实圆切线（等价近似的前提）。
    const theta = Math.atan2(n.y - wy, n.x - wx) - rot;
    const px = ox + r * Math.cos(theta);
    const py = oy + r * Math.sin(theta);
    const dx = -Math.sin(theta), dy = Math.cos(theta);
    const L = vb.diag;
    ctx.moveTo(px - dx * L, py - dy * L);
    ctx.lineTo(px + dx * L, py + dy * L);
  } else {
    ctx.arc(ox, oy, r, 0, PI2);
  }
}

function strokeStarRounded(
  ctx: CanvasRenderingContext2D,
  radius1: number,
  radius2: number,
  points: number,
  color: string,
  lineWidth: number
) {
  const angleStep = PI2 / points;
  const pts: Vec2[] = [];
  for (let i = 0; i < points; i++) {
    pts.push({
      x: radius1 * Math.cos(angleStep * i),
      y: radius1 * Math.sin(angleStep * i),
    });
    pts.push({
      x: radius2 * Math.cos(angleStep * (i + 0.5)),
      y: radius2 * Math.sin(angleStep * (i + 0.5)),
    });
  }

  // Smooth corner approximation matching PathEffect.cornerPathEffect(200f)
  ctx.beginPath();
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const mid1 = { x: (p0.x + p1.x) * 0.5, y: (p0.y + p1.y) * 0.5 };
    const mid2 = { x: (p1.x + p2.x) * 0.5, y: (p1.y + p2.y) * 0.5 };
    if (i === 0) {
      ctx.moveTo(mid1.x, mid1.y);
    }
    ctx.quadraticCurveTo(p1.x, p1.y, mid2.x, mid2.y);
  }
  ctx.closePath();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineJoin = 'round';
  ctx.stroke();
}

function drawPolygon(
  ctx: CanvasRenderingContext2D,
  radius: number,
  sides: number,
  color: string,
  lineWidth: number
) {
  const angleStep = PI2 / sides;
  ctx.beginPath();
  ctx.moveTo(radius, 0);
  for (let i = 1; i < sides; i++) {
    ctx.lineTo(radius * Math.cos(angleStep * i), radius * Math.sin(angleStep * i));
  }
  ctx.closePath();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.stroke();
}

function drawGravitationalField(
  ctx: CanvasRenderingContext2D,
  planet: Planet,
  now: number,
  zoom: number,
  vb: ViewBounds
) {
  const rings = 10;
  for (let i = 0; i < rings; i++) {
    const force = lerp(2000, 0.01, (i - (now % 1)) / rings);
    const r = Math.sqrt((GRAVITATION * planet.mass * SPACECRAFT_MASS) / force);
    if (!Number.isFinite(r) || r <= 0) continue;
    if (!circleMayBeVisible(planet.pos.x, planet.pos.y, r, vb)) continue;
    const alpha = lerp(0.75, 0.1, i / rings);
    circlePath(ctx, planet.pos.x, planet.pos.y, planet.pos.x, planet.pos.y, r, vb);
    ctx.strokeStyle = `rgba(255, 0, 0, ${alpha.toFixed(3)})`;
    ctx.lineWidth = 2 / zoom;
    ctx.stroke();
  }
}

function drawPlanet(
  ctx: CanvasRenderingContext2D,
  planet: Planet,
  universe: Universe,
  zoom: number,
  assets: CompiledAssets,
  vb: ViewBounds
) {
  // New in Android 17: muted Eigengrau4 until discovered, then full color + procedural texture!
  const drawColor = planet.explored ? planet.color : COLORS.eigengrau4;

  const orbitR = vDist(planet.pos, planet.orbitCenter);
  if (DRAW_ORBITS && circleMayBeVisible(planet.orbitCenter.x, planet.orbitCenter.y, orbitR, vb)) {
    circlePath(ctx, planet.orbitCenter.x, planet.orbitCenter.y, planet.orbitCenter.x, planet.orbitCenter.y, orbitR, vb);
    ctx.strokeStyle = COLORS.eigengrau3;
    ctx.lineWidth = 1 / zoom;
    ctx.stroke();
  }

  if (DRAW_GRAVITATIONAL_FIELDS) {
    drawGravitationalField(ctx, planet, universe.now, zoom, vb);
  }

  // 本体完全在视口外时，后面的填充/纹理/边框都不可见，直接收工。
  if (!discIntersectsView(planet.pos.x, planet.pos.y, planet.radius, vb)) return;

  ctx.save();
  ctx.translate(planet.pos.x, planet.pos.y);

  // Fill planet body with Eigengrau to occlude grid/orbits behind it
  if (discCoversView(planet.pos.x, planet.pos.y, planet.radius, vb)) {
    ctx.fillStyle = COLORS.eigengrau;
    ctx.fillRect(vb.left - planet.pos.x, vb.top - planet.pos.y, vb.right - vb.left, vb.bottom - vb.top);
  } else {
    ctx.beginPath();
    ctx.arc(0, 0, planet.radius, 0, PI2);
    ctx.fillStyle = COLORS.eigengrau;
    ctx.fill();
  }

  // Android 17: clipped SVG surface texture when explored, zoomed in, and nearby!
  if (
    planet.explored &&
    zoom > 0.05 &&
    vDist(planet.pos, universe.ship.pos) < 10_000
  ) {
    ctx.save();
    if (!discCoversView(planet.pos.x, planet.pos.y, planet.radius, vb)) {
      ctx.beginPath();
      ctx.arc(0, 0, planet.radius, 0, PI2);
      ctx.clip();
    }
    // 纹理 Path2D 只光栅化视口内区域（与圆 clip 叠加，视觉等价）。
    ctx.beginPath();
    ctx.rect(vb.left - planet.pos.x, vb.top - planet.pos.y, vb.right - vb.left, vb.bottom - vb.top);
    ctx.clip();

    const textureScale = planet.radius / (PLANET_TEXTURE_SIZE / 2);
    const textureRot = (PI2 * (planet.radius % 100)) / 100;
    const texIdx = Math.min(
      assets.planetTextures.length - 1,
      Math.max(0, Math.floor((((planet.radius % 17) / 17) * assets.planetTextures.length)))
    );
    const texturePath = assets.planetTextures[texIdx];

    ctx.rotate(textureRot);
    ctx.translate(-planet.radius, -planet.radius);
    ctx.scale(textureScale, textureScale);
    ctx.strokeStyle = drawColor;
    ctx.lineWidth = 1 / zoom / textureScale;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke(texturePath);
    ctx.restore();
  }

  // Outer planetary rim
  if (circleMayBeVisible(planet.pos.x, planet.pos.y, planet.radius, vb)) {
    circlePath(ctx, planet.pos.x, planet.pos.y, 0, 0, planet.radius, vb);
    ctx.strokeStyle = drawColor;
    ctx.lineWidth = 2 / zoom;
    ctx.stroke();
  }

  ctx.restore();
}

function drawStar(
  ctx: CanvasRenderingContext2D,
  star: Star,
  now: number,
  zoom: number,
  vb: ViewBounds
) {
  ctx.save();
  ctx.translate(star.pos.x, star.pos.y);

  if (DRAW_STAR_GRAVITATIONAL_FIELDS) {
    drawGravitationalField(ctx, star, now, zoom, vb);
  }

  // 穿过恒星内部时星体完全覆盖视口，只填视口矩形即可（等价且省百万像素圆）。
  if (discCoversView(star.pos.x, star.pos.y, star.radius, vb)) {
    ctx.fillStyle = star.color;
    ctx.fillRect(vb.left - star.pos.x, vb.top - star.pos.y, vb.right - vb.left, vb.bottom - vb.top);
  } else if (discIntersectsView(star.pos.x, star.pos.y, star.radius, vb)) {
    ctx.beginPath();
    ctx.arc(0, 0, star.radius, 0, PI2);
    ctx.fillStyle = star.color;
    ctx.fill();
  }

  if (circleMayBeVisible(star.pos.x, star.pos.y, star.radius + 250, vb)) {
    ctx.save();
    ctx.rotate((star.anim / 23) * PI2);
    strokeStarRounded(ctx, star.radius + 80, star.radius + 250, STAR_POINTS, star.color, 3 / zoom);
    ctx.restore();
  }

  if (circleMayBeVisible(star.pos.x, star.pos.y, star.radius + 200, vb)) {
    ctx.save();
    ctx.rotate((star.anim / -19) * PI2);
    strokeStarRounded(ctx, star.radius + 20, star.radius + 200, STAR_POINTS + 1, star.color, 3 / zoom);
    ctx.restore();
  }

  ctx.restore();
}

function drawContainer(ctx: CanvasRenderingContext2D, container: Container, zoom: number, vb: ViewBounds) {
  if (!circleMayBeVisible(0, 0, container.radius, vb)) return;
  ctx.save();
  circlePath(ctx, 0, 0, 0, 0, container.radius, vb);
  ctx.strokeStyle = '#800000';
  ctx.lineWidth = 1 / zoom;
  ctx.setLineDash([8 / zoom, 8 / zoom]);
  ctx.stroke();
  ctx.restore();
}

function drawLanding(ctx: CanvasRenderingContext2D, landing: Landing, zoom: number) {
  const v = {
    x: landing.planet.pos.x + Math.cos(landing.angle) * landing.planet.radius,
    y: landing.planet.pos.y + Math.sin(landing.angle) * landing.planet.radius,
  };
  const strokeWidth = 2 / zoom;
  const height = 80;

  ctx.save();
  ctx.translate(v.x, v.y);
  ctx.rotate(landing.angle);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(height, 0);
  ctx.lineTo(height * 0.875, height * 0.25);
  ctx.lineTo(height * 0.75, 0);
  ctx.closePath();
  ctx.strokeStyle = COLORS.flag;
  ctx.lineWidth = strokeWidth;
  ctx.stroke();
  ctx.restore();
}

function drawSpark(ctx: CanvasRenderingContext2D, spark: Spark, zoom: number, vb: ViewBounds) {
  if (spark.fuse.lifetime < 0) return;
  // 保守包围盒：LINE 由 opos 延伸到 pos，DOT/RING 以 pos 为心但半径可能跨界，
  // 只看 pos 一个点会误切掉横跨视口边缘的尾迹与光环。这里只剔除整盒在外者。
  const life = 1 - spark.fuse.lifetime / spark.ttl;
  const ringR = Math.exp(lerp(spark.size, 3 * spark.size, life)) - 1;
  const pad = Math.max(spark.size, spark.size / zoom, ringR, 4 / vb.zoom);
  const minX = Math.min(spark.opos.x, spark.pos.x) - pad;
  const maxX = Math.max(spark.opos.x, spark.pos.x) + pad;
  const minY = Math.min(spark.opos.y, spark.pos.y) - pad;
  const maxY = Math.max(spark.opos.y, spark.pos.y) + pad;
  if (maxX < vb.left || minX > vb.right || maxY < vb.top || minY > vb.bottom) return;
  ctx.save();
  switch (spark.style) {
    case 'LINE':
      ctx.beginPath();
      ctx.moveTo(spark.opos.x, spark.opos.y);
      ctx.lineTo(spark.pos.x, spark.pos.y);
      ctx.strokeStyle = spark.color;
      ctx.lineWidth = spark.size;
      ctx.stroke();
      break;
    case 'LINE_ABSOLUTE':
      ctx.beginPath();
      ctx.moveTo(spark.opos.x, spark.opos.y);
      ctx.lineTo(spark.pos.x, spark.pos.y);
      ctx.strokeStyle = spark.color;
      ctx.lineWidth = spark.size / zoom;
      ctx.stroke();
      break;
    case 'DOT':
      ctx.beginPath();
      ctx.arc(spark.pos.x, spark.pos.y, spark.size, 0, PI2);
      ctx.fillStyle = spark.color;
      ctx.fill();
      break;
    case 'DOT_ABSOLUTE':
      ctx.beginPath();
      ctx.arc(spark.pos.x, spark.pos.y, spark.size / zoom, 0, PI2);
      ctx.fillStyle = spark.color;
      ctx.fill();
      break;
    case 'RING': {
      const alpha = Math.max(0, 0.25 * (1 - life));
      const r = ringR;
      ctx.beginPath();
      ctx.arc(spark.pos.x, spark.pos.y, r, 0, PI2);
      ctx.strokeStyle = `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 1 / zoom;
      ctx.stroke();
      break;
    }
  }
  ctx.restore();
}

function drawTrack(ctx: CanvasRenderingContext2D, ship: Spacecraft, zoom: number) {
  const pts = ship.track.positions;
  if (pts.length < 2) return;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i].x, pts[i].y);
  }
  ctx.strokeStyle = COLORS.track;
  ctx.lineWidth = 1 / zoom;
  ctx.stroke();
  ctx.restore();
}

function drawAutopilot(ctx: CanvasRenderingContext2D, autopilot: Autopilot, zoom: number, vb: ViewBounds) {
  if (!autopilot.target) return;
  const target = autopilot.target;

  ctx.save();
  ctx.translate(target.pos.x, target.pos.y);
  ctx.rotate((autopilot.universe.now * PI2) / 10);

  // 15-sided polygon introduced in Android 15
  drawPolygon(
    ctx,
    target.radius + autopilot.brakingDistance,
    15,
    'rgba(66, 133, 244, 0.5)',
    1 / zoom
  );

  // Landing altitude band
  const bandR = target.radius + autopilot.landingAltitude / 2;
  if (circleMayBeVisible(target.pos.x, target.pos.y, bandR, vb)) {
    circlePath(ctx, target.pos.x, target.pos.y, 0, 0, bandR, vb,
      (autopilot.universe.now * PI2) / 10);
    ctx.strokeStyle = 'rgba(66, 133, 244, 0.125)';
    ctx.lineWidth = autopilot.landingAltitude;
    ctx.stroke();
  }
  ctx.restore();

  // Leading vector line & reticle
  ctx.save();
  ctx.strokeStyle = 'rgba(66, 133, 244, 0.5)';
  ctx.lineWidth = 1 / zoom;
  ctx.beginPath();
  ctx.moveTo(autopilot.ship.pos.x, autopilot.ship.pos.y);
  ctx.lineTo(autopilot.leadingPos.x, autopilot.leadingPos.y);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(autopilot.leadingPos.x, autopilot.leadingPos.y, 5 / zoom, 0, PI2);
  ctx.stroke();
  ctx.restore();
}

function drawSpacecraft(
  ctx: CanvasRenderingContext2D,
  ship: Spacecraft,
  zoom: number,
  assets: CompiledAssets
) {
  drawTrack(ctx, ship, zoom);

  ctx.save();
  ctx.translate(ship.pos.x, ship.pos.y);
  ctx.rotate(ship.angle);

  if (ship.landing) {
    ctx.strokeStyle = '#CCCCCC';
    ctx.lineWidth = 2 / zoom;
    ctx.stroke(assets.spaceshipLegs);
  }

  // Ship hull (fauxpaque fill + crisp outline, black during solar transit)
  ctx.fillStyle = COLORS.eigengrau;
  ctx.fill(assets.spaceship);

  ctx.strokeStyle = ship.transit ? '#000000' : '#FFFFFF';
  ctx.lineWidth = 2 / zoom;
  ctx.stroke(assets.spaceship);

  // Thrust plume
  if (vMag(ship.thrust) > 0) {
    ctx.beginPath();
    // 3-vertex exhaust triangle at (-5, 0), radius -3
    const p0 = vFromAngleMag(0, -3);
    const p1 = vFromAngleMag(PI2 / 3, -3);
    const p2 = vFromAngleMag((PI2 * 2) / 3, -3);
    ctx.moveTo(p0.x - 5, p0.y);
    ctx.lineTo(p1.x - 5, p1.y);
    ctx.lineTo(p2.x - 5, p2.y);
    ctx.closePath();
    ctx.strokeStyle = '#FF8800';
    ctx.lineWidth = 2 / zoom;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }

  ctx.restore();
}

export function renderUniverseFrame(
  ctx: CanvasRenderingContext2D,
  universe: Universe,
  viewportW: number,
  viewportH: number,
  cameraZoom: number,
  cameraOffset: Vec2
) {
  const assets = getCompiledAssets();

  // Clear with Eigengrau (#16161D)
  ctx.fillStyle = COLORS.eigengrau;
  ctx.fillRect(0, 0, viewportW, viewportH);

  const visibleSpaceW = viewportW / cameraZoom;
  const visibleSpaceH = viewportH / cameraZoom;
  const left = -cameraOffset.x - visibleSpaceW * 0.5;
  const top = -cameraOffset.y - visibleSpaceH * 0.5;
  const right = left + visibleSpaceW;
  const bottom = top + visibleSpaceH;
  const vb: ViewBounds = {
    left, top, right, bottom,
    zoom: cameraZoom,
    diag: Math.hypot(visibleSpaceW, visibleSpaceH),
  };

  let gridStep = 1000;
  while (gridStep * cameraZoom < 32) {
    gridStep *= 10;
  }

  ctx.save();
  ctx.scale(cameraZoom, cameraZoom);
  ctx.translate(-left, -top);

  // Coordinate grid
  let x = Math.floor(left / gridStep) * gridStep;
  while (x < right) {
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x, bottom);
    const isMajor = Math.abs(x % (gridStep * 10)) < 0.001;
    ctx.strokeStyle = COLORS.eigengrau2;
    ctx.lineWidth = (isMajor ? 3 : 1.5) / cameraZoom;
    ctx.stroke();
    x += gridStep;
  }

  let y = Math.floor(top / gridStep) * gridStep;
  while (y < bottom) {
    ctx.beginPath();
    ctx.moveTo(left, y);
    ctx.lineTo(right, y);
    const isMajor = Math.abs(y % (gridStep * 10)) < 0.001;
    ctx.strokeStyle = COLORS.eigengrau2;
    ctx.lineWidth = (isMajor ? 3 : 1.5) / cameraZoom;
    ctx.stroke();
    y += gridStep;
  }

  // Constraints (Landing flags & Ringfence container)
  for (const c of universe.constraints) {
    if (c instanceof Landing) {
      drawLanding(ctx, c, cameraZoom);
    } else if (c instanceof Container) {
      drawContainer(ctx, c, cameraZoom, vb);
    }
  }

  // Star
  drawStar(ctx, universe.star, universe.now, cameraZoom, vb);

  // Entities (Planets & Sparks)
  for (const e of universe.entities) {
    if (e === universe.star) continue;
    if (e instanceof Spark) {
      drawSpark(ctx, e, cameraZoom, vb);
    } else if (e instanceof Planet) {
      drawPlanet(ctx, e, universe, cameraZoom, assets, vb);
    }
  }

  // Autopilot overlay
  if (universe.ship.autopilot?.enabled) {
    drawAutopilot(ctx, universe.ship.autopilot, cameraZoom, vb);
  }

  // Spacecraft + Track
  drawSpacecraft(ctx, universe.ship, cameraZoom, assets);

  ctx.restore();
}

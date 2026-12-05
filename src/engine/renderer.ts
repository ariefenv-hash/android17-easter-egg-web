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
  zoom: number
) {
  const rings = 10;
  ctx.lineWidth = 2 / zoom;
  for (let i = 0; i < rings; i++) {
    const force = lerp(2000, 0.01, (i - (now % 1)) / rings);
    const r = Math.sqrt((GRAVITATION * planet.mass * SPACECRAFT_MASS) / force);
    if (!Number.isFinite(r) || r <= 0) continue;
    const alpha = lerp(0.75, 0.1, i / rings);
    ctx.beginPath();
    ctx.arc(planet.pos.x, planet.pos.y, r, 0, PI2);
    ctx.strokeStyle = `rgba(255, 0, 0, ${alpha.toFixed(3)})`;
    ctx.stroke();
  }
}

function drawPlanet(
  ctx: CanvasRenderingContext2D,
  planet: Planet,
  universe: Universe,
  zoom: number,
  assets: CompiledAssets
) {
  // New in Android 17: muted Eigengrau4 until discovered, then full color + procedural texture!
  const drawColor = planet.explored ? planet.color : COLORS.eigengrau4;

  if (DRAW_ORBITS) {
    ctx.beginPath();
    ctx.arc(planet.orbitCenter.x, planet.orbitCenter.y, vDist(planet.pos, planet.orbitCenter), 0, PI2);
    ctx.strokeStyle = COLORS.eigengrau3;
    ctx.lineWidth = 1 / zoom;
    ctx.stroke();
  }

  if (DRAW_GRAVITATIONAL_FIELDS) {
    drawGravitationalField(ctx, planet, universe.now, zoom);
  }

  ctx.save();
  ctx.translate(planet.pos.x, planet.pos.y);

  // Fill planet body with Eigengrau to occlude grid/orbits behind it
  ctx.beginPath();
  ctx.arc(0, 0, planet.radius, 0, PI2);
  ctx.fillStyle = COLORS.eigengrau;
  ctx.fill();

  // Android 17: clipped SVG surface texture when explored, zoomed in, and nearby!
  if (
    planet.explored &&
    zoom > 0.05 &&
    vDist(planet.pos, universe.ship.pos) < 10_000
  ) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, planet.radius, 0, PI2);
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
  ctx.beginPath();
  ctx.arc(0, 0, planet.radius, 0, PI2);
  ctx.strokeStyle = drawColor;
  ctx.lineWidth = 2 / zoom;
  ctx.stroke();

  ctx.restore();
}

function drawStar(
  ctx: CanvasRenderingContext2D,
  star: Star,
  now: number,
  zoom: number
) {
  ctx.save();
  ctx.translate(star.pos.x, star.pos.y);

  if (DRAW_STAR_GRAVITATIONAL_FIELDS) {
    drawGravitationalField(ctx, star, now, zoom);
  }

  ctx.beginPath();
  ctx.arc(0, 0, star.radius, 0, PI2);
  ctx.fillStyle = star.color;
  ctx.fill();

  ctx.save();
  ctx.rotate((star.anim / 23) * PI2);
  strokeStarRounded(ctx, star.radius + 80, star.radius + 250, STAR_POINTS, star.color, 3 / zoom);
  ctx.restore();

  ctx.save();
  ctx.rotate((star.anim / -19) * PI2);
  strokeStarRounded(ctx, star.radius + 20, star.radius + 200, STAR_POINTS + 1, star.color, 3 / zoom);
  ctx.restore();

  ctx.restore();
}

function drawContainer(ctx: CanvasRenderingContext2D, container: Container, zoom: number) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, container.radius, 0, PI2);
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

function drawSpark(ctx: CanvasRenderingContext2D, spark: Spark, zoom: number) {
  if (spark.fuse.lifetime < 0) return;
  const life = 1 - spark.fuse.lifetime / spark.ttl;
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
      const r = Math.exp(lerp(spark.size, 3 * spark.size, life)) - 1;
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

function drawAutopilot(ctx: CanvasRenderingContext2D, autopilot: Autopilot, zoom: number) {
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
  ctx.beginPath();
  ctx.arc(0, 0, target.radius + autopilot.landingAltitude / 2, 0, PI2);
  ctx.strokeStyle = 'rgba(66, 133, 244, 0.125)';
  ctx.lineWidth = autopilot.landingAltitude;
  ctx.stroke();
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
      drawContainer(ctx, c, cameraZoom);
    }
  }

  // Star
  drawStar(ctx, universe.star, universe.now, cameraZoom);

  // Entities (Planets & Sparks)
  for (const e of universe.entities) {
    if (e === universe.star) continue;
    if (e instanceof Spark) {
      drawSpark(ctx, e, cameraZoom);
    } else if (e instanceof Planet) {
      drawPlanet(ctx, e, universe, cameraZoom, assets);
    }
  }

  // Autopilot overlay
  if (universe.ship.autopilot?.enabled) {
    drawAutopilot(ctx, universe.ship.autopilot, cameraZoom);
  }

  // Spacecraft + Track
  drawSpacecraft(ctx, universe.ship, cameraZoom, assets);

  ctx.restore();
}

// AOSP-faithful port of Physics.kt and Universe.kt (Android 17 target).
import {
  PI,
  PI2,
  SeededRandom,
  Vec2,
  Vec2Zero,
  hsvToHex,
  lerp,
  normalizeAngleDiff,
  vAdd,
  vAngle,
  vDist,
  vFromAngleMag,
  vMag,
  vScale,
  vSub,
} from './math';
import { Namer } from './namer';
import type { Autopilot } from './autopilot';

export const TIME_SCALE = 1;
export const MAX_VALID_DT = 1;

export const UNIVERSE_RANGE = 200_000;
export const NUM_PLANETS_RANGE = [1, 10] as const;
export const STAR_RADIUS_RANGE = [1_000, 8_000] as const;
export const PLANET_RADIUS_RANGE = [50, 2_000] as const;
export const PLANET_ORBIT_RANGE = [
  STAR_RADIUS_RANGE[1] * 2,
  UNIVERSE_RANGE * 0.75,
] as const;

export const GRAVITATION = 1e-2;
export const KEPLER_CONSTANT = 50;
export const PLANETARY_DENSITY = 2.5;
export const STELLAR_DENSITY = 0.5;
export const SPACECRAFT_MASS = 10;
export const CRAFT_SPEED_LIMIT = 5_000;
export const MAIN_ENGINE_ACCEL = 1000;
export const LAUNCH_MECO = 2;
export const LANDING_REMOVAL_TIME = 60 * 15;
export const SCALED_THRUST = true;
export const TRACK_LENGTH = 10_000;

export type RandomSeedType = 'Daily' | 'Fixed' | 'Evergreen';
export const FIXED_RANDOM_SEED = 5038;

export function dailySeed(): number {
  const now = new Date();
  return now.getFullYear() * 10_000 + now.getMonth() * 100 + now.getDate();
}

export function getSeedForType(type: RandomSeedType): number {
  switch (type) {
    case 'Fixed':
      return FIXED_RANDOM_SEED;
    case 'Daily':
      return dailySeed();
    case 'Evergreen':
    default:
      return Math.abs(Math.floor(Math.random() * 10_000_000));
  }
}

export function getDessertCode(): string {
  // AOSP MainActivity.getDessertCode() falls through for API > 35 and strips
  // lowercase letters from Build.VERSION.RELEASE_OR_CODENAME. Android 17 is
  // "17"; API level 37 is used separately for VisibleUniverse.STAR_POINTS.
  return '17';
}

export interface Entity {
  update(sim: Simulator, dt: number): void;
  postUpdate(sim: Simulator, dt: number): void;
  canBeRemoved?(): boolean;
}

export interface Constraint {
  solve(sim: Simulator, dt: number): void;
  canBeRemoved?(): boolean;
}

export class Fuse {
  public lifetime: number;
  constructor(lifetime: number) {
    this.lifetime = lifetime;
  }
  public update(dt: number) {
    this.lifetime -= dt;
  }
  public canBeRemoved(): boolean {
    return this.lifetime < 0;
  }
}

export class Body implements Entity {
  public name = 'Unknown';
  public pos: Vec2 = { ...Vec2Zero };
  public opos: Vec2 = { ...Vec2Zero };
  public velocity: Vec2 = { ...Vec2Zero };
  public mass = 0;
  public angle = 0;
  public radius = 0;
  public collides = true;

  constructor(name = 'Unknown') {
    this.name = name;
  }

  public update(_sim: Simulator, dt: number): void {
    if (dt <= 0) return;
    const vscaled = vScale(this.velocity, dt);
    this.opos = { ...this.pos };
    this.pos = vAdd(this.pos, vscaled);
  }

  public postUpdate(_sim: Simulator, dt: number): void {
    if (dt <= 0) return;
    this.velocity = vScale(vSub(this.pos, this.opos), 1 / dt);
  }
}

export class Container implements Constraint {
  public radius: number;
  private list = new Set<Body>();
  private softness = 0.0;

  constructor(radius: number) {
    this.radius = radius;
  }

  public add(b: Body) {
    this.list.add(b);
  }

  public solve(_sim: Simulator, _dt: number): void {
    for (const p of this.list) {
      if (vMag(p.pos) + p.radius > this.radius) {
        const clamped = vFromAngleMag(vAngle(p.pos), this.radius - p.radius);
        p.pos = vAdd(vScale(p.pos, this.softness), vScale(clamped, 1 - this.softness));
      }
    }
  }
}

export class Simulator {
  public randomSeed: number;
  private wallClockSec = 0;
  public now = 0;
  public dt = 0;
  public rng: SeededRandom;
  public entities = new Set<Entity>();
  public constraints = new Set<Constraint>();

  constructor(randomSeed: number) {
    this.randomSeed = randomSeed;
    this.rng = new SeededRandom(randomSeed);
  }

  public addEntity(e: Entity) {
    this.entities.add(e);
  }
  public removeEntity(e: Entity) {
    this.entities.delete(e);
  }
  public addConstraint(c: Constraint) {
    this.constraints.add(c);
  }
  public removeConstraint(c: Constraint) {
    this.constraints.delete(c);
  }

  public updateAll(dt: number, entities: Entity[]) {
    for (const e of entities) e.update(this, dt);
  }

  public solveAll(dt: number, constraints: Constraint[]) {
    for (const c of constraints) c.solve(this, dt);
  }

  public postUpdateAll(dt: number, entities: Entity[]) {
    for (const e of entities) e.postUpdate(this, dt);
  }

  public step(nowMs: number): boolean {
    const timeSec = nowMs / 1000;
    const firstFrame = this.wallClockSec === 0;
    this.dt = (timeSec - this.wallClockSec) * TIME_SCALE;
    this.wallClockSec = timeSec;

    if (firstFrame || this.dt > MAX_VALID_DT || this.dt <= 0) {
      return false;
    }

    this.now += this.dt;

    const localEntities = Array.from(this.entities);
    const localConstraints = Array.from(this.constraints);

    this.updateAll(this.dt, localEntities);
    this.solveAll(this.dt, localConstraints);
    this.postUpdateAll(this.dt, localEntities);
    return true;
  }
}

export class Planet extends Body {
  public orbitCenter: Vec2;
  public speed: number;
  public color: string;
  public atmosphere = '';
  public description = '';
  public flora = '';
  public fauna = '';
  public explored = false;
  public orbitRadius: number;

  constructor(
    orbitCenter: Vec2,
    radius: number,
    pos: Vec2,
    speed: number,
    color = '#FFFFFF'
  ) {
    super('Planet');
    this.orbitCenter = orbitCenter;
    this.radius = radius;
    this.pos = pos;
    this.speed = speed;
    this.color = color;
    this.orbitRadius = vDist(pos, orbitCenter);
    this.mass = (4 / 3) * PI * Math.pow(radius, 3) * PLANETARY_DENSITY;
  }

  public override update(sim: Simulator, dt: number): void {
    const orbitAngle = vAngle(vSub(this.pos, this.orbitCenter));
    this.velocity = vFromAngleMag(orbitAngle + PI / 2, this.speed);
    super.update(sim, dt);
  }

  public override postUpdate(sim: Simulator, dt: number): void {
    const orbitAngle = vAngle(vSub(this.pos, this.orbitCenter));
    this.pos = vAdd(this.orbitCenter, vFromAngleMag(orbitAngle, this.orbitRadius));
    super.postUpdate(sim, dt);
  }
}

export type StarClass = 'O' | 'B' | 'A' | 'F' | 'G' | 'K' | 'M';
const STAR_CLASSES: StarClass[] = ['O', 'B', 'A', 'F', 'G', 'K', 'M'];

export function starColor(cls: StarClass): string {
  switch (cls) {
    case 'O': return '#6666FF';
    case 'B': return '#CCCCFF';
    case 'A': return '#EEEEFF';
    case 'F': return '#FFFFFF';
    case 'G': return '#FFFF66';
    case 'K': return '#FFCC33';
    case 'M': return '#FF8800';
  }
}

export class Star extends Planet {
  public cls: StarClass;
  public anim = 0;

  constructor(cls: StarClass, radius: number) {
    super({ ...Vec2Zero }, radius, { ...Vec2Zero }, 0, starColor(cls));
    this.cls = cls;
    this.pos = { ...Vec2Zero };
    this.mass = (4 / 3) * PI * Math.pow(radius, 3) * STELLAR_DENSITY;
    this.collides = false;
  }

  public override update(_sim: Simulator, dt: number): void {
    this.anim += dt;
  }
}

export class Landing implements Constraint {
  public ship: Spacecraft | null;
  public planet: Planet;
  public angle: number;
  public text: string;
  private fuse = new Fuse(LANDING_REMOVAL_TIME);

  constructor(ship: Spacecraft | null, planet: Planet, angle: number, text = '') {
    this.ship = ship;
    this.planet = planet;
    this.angle = angle;
    this.text = text;
  }

  public solve(_sim: Simulator, dt: number): void {
    if (this.ship) {
      const landingVec = vFromAngleMag(this.angle, this.ship.radius + this.planet.radius);
      const desiredPos = vAdd(this.planet.pos, landingVec);
      this.ship.pos = vAdd(vScale(this.ship.pos, 0.5), vScale(desiredPos, 0.5));
      this.ship.angle = this.angle;
    }
    this.fuse.update(dt);
  }

  public canBeRemoved(): boolean {
    return this.fuse.canBeRemoved();
  }
}

export type SparkStyle = 'LINE' | 'LINE_ABSOLUTE' | 'DOT' | 'DOT_ABSOLUTE' | 'RING';

export class Spark extends Body {
  public ttl: number;
  public style: SparkStyle;
  public color: string;
  public size: number;
  public fuse: Fuse;

  constructor(opts: {
    ttl: number;
    collides?: boolean;
    mass?: number;
    style?: SparkStyle;
    color?: string;
    size?: number;
  }) {
    super('Spark');
    this.ttl = opts.ttl;
    this.collides = opts.collides ?? false;
    this.mass = opts.mass ?? 0;
    this.style = opts.style ?? 'LINE';
    this.color = opts.color ?? '#888888';
    this.size = opts.size ?? 2;
    this.fuse = new Fuse(this.ttl);
  }

  public override update(sim: Simulator, dt: number): void {
    super.update(sim, dt);
    this.fuse.update(dt);
  }

  public canBeRemoved(): boolean {
    return this.fuse.canBeRemoved();
  }
}

export class Track {
  public positions: Vec2[] = [];

  public add(x: number, y: number) {
    if (this.positions.length >= TRACK_LENGTH - 1) {
      this.positions.shift();
      this.positions.shift();
    }
    this.positions.push({ x, y });
  }
}

export class Spacecraft extends Body {
  public thrust: Vec2 = { ...Vec2Zero };
  public launchClock = 0;
  public transit = false;
  public track = new Track();
  public landing: Landing | null = null;
  public autopilot: Autopilot | null = null;

  constructor() {
    super('Spacecraft');
    this.mass = SPACECRAFT_MASS;
    this.radius = 12;
  }

  public override update(sim: Simulator, dt: number): void {
    const thrustMag = vMag(this.thrust);
    if (thrustMag > 0) {
      let deltaV = MAIN_ENGINE_ACCEL * dt;
      if (SCALED_THRUST) deltaV *= Math.min(1, Math.max(0, thrustMag));

      if (this.landing) {
        if (this.launchClock === 0) this.launchClock = sim.now + 1;
        if (sim.now > this.launchClock) {
          this.landing.ship = null;
          this.landing = null;
        } else {
          deltaV = 0;
        }
      }

      this.velocity = vAdd(this.velocity, vFromAngleMag(this.angle, deltaV));
    } else {
      if (this.launchClock !== 0) this.launchClock = 0;
    }

    const speed = vMag(this.velocity);
    if (speed > CRAFT_SPEED_LIMIT) {
      this.velocity = vFromAngleMag(vAngle(this.velocity), CRAFT_SPEED_LIMIT);
    }

    super.update(sim, dt);
  }

  public override postUpdate(sim: Simulator, dt: number): void {
    super.postUpdate(sim, dt);
    this.track.add(this.pos.x, this.pos.y);

    const mag = vMag(this.thrust);
    if (sim.rng.nextFloat() < mag) {
      const spark = new Spark({
        ttl: sim.rng.nextFloatInRange(0.5, 1.0),
        collides: true,
        mass: 1,
        style: 'RING',
        size: 1,
        color: 'rgba(255, 255, 255, 0.25)',
      });
      spark.pos = { ...this.pos };
      spark.opos = { ...this.pos };
      spark.velocity = vAdd(
        this.velocity,
        vFromAngleMag(
          this.angle + sim.rng.nextFloatInRange(-0.2, 0.2),
          -MAIN_ENGINE_ACCEL * mag * 10 * dt
        )
      );
      sim.addEntity(spark);
    }
  }
}

export interface UniverseCallbacks {
  onPlanetDiscovered?: (planet: Planet, isFirstTime: boolean) => void;
  onBounce?: () => void;
}

export class Universe extends Simulator {
  public namer: Namer;
  public latestDiscovery: Planet | null = null;
  public star!: Star;
  public ship!: Spacecraft;
  public planets: Planet[] = [];
  public follow: Body | null = null;
  public ringfence = new Container(UNIVERSE_RANGE);
  public callbacks: UniverseCallbacks = {};

  constructor(namer: Namer, randomSeed: number) {
    super(randomSeed);
    this.namer = namer;
  }

  public initRandom(useTrueRandomShipSpawn = false) {
    const systemName = this.namer.nameSystem(this.rng);
    this.star = new Star(
      this.rng.choose(STAR_CLASSES),
      this.rng.nextFloatInRange(STAR_RADIUS_RANGE[0], STAR_RADIUS_RANGE[1])
    );
    this.star.name = systemName;

    const numPlanets = this.rng.nextInt(NUM_PLANETS_RANGE[0], NUM_PLANETS_RANGE[1] + 1);
    for (let i = 0; i < numPlanets; i++) {
      const radius = this.rng.nextFloatInRange(PLANET_RADIUS_RANGE[0], PLANET_RADIUS_RANGE[1]);
      const orbitRadius = lerp(PLANET_ORBIT_RANGE[0], PLANET_ORBIT_RANGE[1], this.rng.nextFloat());
      const period = Math.sqrt(Math.pow(orbitRadius, 3) / this.star.mass) * KEPLER_CONSTANT;
      const speed = (PI2 * orbitRadius) / period;
      const hue = radius % 360;

      const p = new Planet(
        this.star.pos,
        radius,
        vAdd(this.star.pos, vFromAngleMag(this.rng.nextFloat() * PI2, orbitRadius)),
        speed,
        hsvToHex(hue, 0.75, 1)
      );
      p.description = this.namer.describePlanet(this.rng);
      p.atmosphere = this.namer.describeAtmo(this.rng);
      p.flora = this.namer.describeLife(this.rng);
      p.fauna = this.namer.describeLife(this.rng);
      this.planets.push(p);
      this.addEntity(p);
    }

    this.planets.sort((a, b) => vDist(a.pos, this.star.pos) - vDist(b.pos, this.star.pos));
    this.planets.forEach((planet, idx) => {
      planet.name = `${systemName} ${idx + 1}`;
    });
    this.addEntity(this.star);

    this.ship = new Spacecraft();
    if (useTrueRandomShipSpawn) {
      this.ship.pos = vAdd(
        this.star.pos,
        vFromAngleMag(
          Math.random() * PI2,
          PLANET_ORBIT_RANGE[0] + Math.random() * (PLANET_ORBIT_RANGE[1] - PLANET_ORBIT_RANGE[0])
        )
      );
    } else {
      this.ship.pos = vAdd(
        this.star.pos,
        vFromAngleMag(
          this.rng.nextFloat() * PI2,
          this.rng.nextFloatInRange(PLANET_ORBIT_RANGE[0], PLANET_ORBIT_RANGE[1])
        )
      );
    }
    this.ship.angle = this.rng.nextFloat() * PI2;
    this.addEntity(this.ship);

    this.ringfence.add(this.ship);
    this.addConstraint(this.ringfence);
    this.follow = this.ship;
  }

  public closestPlanet(): Planet {
    let best: Planet = this.star;
    let bestDist = vMag(vSub(this.star.pos, this.ship.pos));
    for (const p of this.planets) {
      const d = vMag(vSub(p.pos, this.ship.pos));
      if (d < bestDist) {
        bestDist = d;
        best = p;
      }
    }
    return best;
  }

  public override updateAll(dt: number, entities: Entity[]): void {
    this.ship.transit = false;
    const bodies: Planet[] = [...this.planets, this.star];
    for (const planet of bodies) {
      const vector = vSub(planet.pos, this.ship.pos);
      const d = vMag(vector);
      if (d < planet.radius) {
        if (planet instanceof Star) this.ship.transit = true;
      } else if (this.now > this.ship.launchClock + LAUNCH_MECO) {
        const gForce = (GRAVITATION * (this.ship.mass * planet.mass)) / (d * d);
        this.ship.velocity = vAdd(
          this.ship.velocity,
          vScale(vFromAngleMag(vAngle(vector), gForce), dt)
        );
      }
    }
    super.updateAll(dt, entities);
  }

  public override solveAll(dt: number, constraints: Constraint[]): void {
    if (!this.ship.landing) {
      const planet = this.closestPlanet();
      if (planet.collides) {
        const d = vMag(vSub(this.ship.pos, planet.pos)) - this.ship.radius - planet.radius;
        const a = vAngle(vSub(this.ship.pos, planet.pos));
        if (d < 0) {
          const aDiff = normalizeAngleDiff(this.ship.angle - a);
          if (aDiff < PI / 4) {
            const landing = new Landing(
              this.ship,
              planet,
              a,
              this.namer.describeActivity(this.rng, planet)
            );
            this.ship.landing = landing;
            this.ship.velocity = { ...planet.velocity };
            this.addConstraint(landing);

            const wasExplored = planet.explored;
            planet.explored = true;
            this.latestDiscovery = planet;
            this.callbacks.onPlanetDiscovered?.(planet, !wasExplored);
          } else {
            const impact = vAdd(planet.pos, vFromAngleMag(a, planet.radius));
            this.ship.pos = vAdd(
              planet.pos,
              vFromAngleMag(a, planet.radius + this.ship.radius - d)
            );
            this.callbacks.onBounce?.();
            for (let i = 0; i < 10; i++) {
              const sp = new Spark({
                ttl: this.rng.nextFloatInRange(0.5, 2),
                style: 'DOT',
                color: '#FFFFFF',
                size: 1,
              });
              sp.pos = vAdd(
                impact,
                vFromAngleMag(
                  this.rng.nextFloatInRange(0, PI2),
                  this.rng.nextFloatInRange(0.1, 0.5)
                )
              );
              sp.opos = { ...sp.pos };
              sp.velocity = vAdd(
                vScale(this.ship.velocity, 0.8),
                vFromAngleMag(
                  this.rng.nextFloatInRange(0, PI2),
                  this.rng.nextFloatInRange(0.1, 0.5)
                )
              );
              this.addEntity(sp);
            }
          }
        }
      }
    }
    super.solveAll(dt, constraints);
  }

  public override postUpdateAll(dt: number, entities: Entity[]): void {
    super.postUpdateAll(dt, entities);
    for (const e of Array.from(this.entities)) {
      if (e.canBeRemoved?.()) this.removeEntity(e);
    }
    for (const c of Array.from(this.constraints)) {
      if (c.canBeRemoved?.()) this.removeConstraint(c);
    }
  }
}

export function getSystemDesignation(universe: Universe): string {
  return `${getDessertCode()}-${universe.randomSeed % 100_000}`;
}

// AOSP-faithful port of Autopilot.kt.
import {
  Vec2,
  Vec2Zero,
  expSmooth,
  vAdd,
  vAngle,
  vDot,
  vFromAngleMag,
  vMag,
  vScale,
  vSub,
} from './math';
import {
  Entity,
  MAIN_ENGINE_ACCEL,
  Planet,
  Simulator,
  Spacecraft,
  Universe,
} from './universe';

export class Autopilot implements Entity {
  public readonly BRAKING_TIME = 5;
  public readonly SIGHTSEEING_TIME = 15;
  public readonly LAUNCH_THRUST_TIME = 5;
  public readonly STRATEGY_MIN_TIME = 0.5;

  public ship: Spacecraft;
  public universe: Universe;
  public enabled = false;
  public target: Planet | null = null;
  public landingAltitude = 0;
  public nextStrategyTime = 0;
  public brakingDistance = 0;

  public leadingPos: Vec2 = { ...Vec2Zero };
  public leadingVector: Vec2 = { ...Vec2Zero };
  public strategy = 'NONE';
  private debug = '';

  constructor(ship: Spacecraft, universe: Universe) {
    this.ship = ship;
    this.universe = universe;
  }

  public get telemetryLines(): string[] {
    if (!this.enabled) return [];
    return [
      '---- AUTOPILOT ENGAGED ----',
      `TGT: ${this.target ? this.target.name.toUpperCase() : 'SELECTING...'}`,
      `EXE: ${this.strategy}${this.debug ? ` (${this.debug})` : ''}`,
    ];
  }

  public update(sim: Simulator, _dt: number): void {
    if (!this.enabled) return;
    if (sim.now < this.nextStrategyTime) return;

    const currentStrategy = this.strategy;

    if (this.ship.landing) {
      if (this.target) {
        this.strategy = 'LANDED';
        this.debug = '';
        this.target = null;
        this.landingAltitude = 0;
        this.nextStrategyTime = sim.now + this.SIGHTSEEING_TIME;
      } else {
        this.ship.thrust = vFromAngleMag(this.ship.angle, 1);
        this.strategy = 'LAUNCHING';
        this.debug = '';
        this.nextStrategyTime = sim.now + this.LAUNCH_THRUST_TIME;
      }
    } else {
      if (!this.target) {
        const unexplored = this.universe.planets
          .filter((p) => !p.explored)
          .sort((a, b) => vMag(vSub(a.pos, this.ship.pos)) - vMag(vSub(b.pos, this.ship.pos)));
        this.target = unexplored[0] ?? null;
        this.brakingDistance = 0;

        if (!this.target && this.universe.planets.length > 0) {
          const idx = Math.floor(Math.random() * this.universe.planets.length);
          this.target = this.universe.planets[idx];
        }
      }

      if (this.target) {
        const target = this.target;
        const shipV = this.ship.velocity;
        const targetV = target.velocity;
        const targetVector = vSub(target.pos, this.ship.pos);
        const dist = vMag(targetVector);
        const altitude = dist - target.radius;

        this.landingAltitude = Math.min(target.radius, 100);

        const relativeV = vSub(shipV, targetV);
        const targetDir = dist > 0 ? vScale(targetVector, 1 / dist) : { x: 1, y: 0 };
        const projection = vDot(relativeV, targetDir);
        const relativeSpeed = vMag(relativeV) * Math.sign(projection);
        const timeToTarget = relativeSpeed !== 0 ? altitude / relativeSpeed : 1_000;

        const newBrakingDistance =
          this.BRAKING_TIME * (relativeSpeed > 0 ? relativeSpeed : MAIN_ENGINE_ACCEL);
        this.brakingDistance = expSmooth(this.brakingDistance, newBrakingDistance, sim.dt || 1 / 60, 5);

        this.leadingPos = vAdd(
          target.pos,
          vFromAngleMag(vAngle(target.velocity), Math.min(altitude / 2, vMag(target.velocity)))
        );
        this.leadingVector = vSub(this.leadingPos, this.ship.pos);

        if (altitude < this.landingAltitude) {
          this.strategy = 'LANDING';
          this.ship.angle = vAngle(vSub(this.ship.pos, target.pos));
          this.ship.thrust = { ...Vec2Zero };
        } else if (relativeSpeed < 0 || altitude > this.brakingDistance) {
          this.strategy = 'CHASING';
          this.ship.angle = vAngle(this.leadingVector);
          this.ship.thrust = vFromAngleMag(this.ship.angle, 1.0);
        } else {
          this.strategy = 'APPROACHING';
          this.ship.angle = vAngle(vScale(this.ship.velocity, -1));
          const decel = relativeSpeed / timeToTarget;
          const decelThrust = clampThrust((decel / MAIN_ENGINE_ACCEL) * 0.9);
          this.ship.thrust = vFromAngleMag(this.ship.angle, decelThrust);
        }

        const tStr = (timeToTarget >= 0 ? '+' : '') + timeToTarget.toFixed(1);
        this.debug = `DV=${Math.round(relativeSpeed)} D=${Math.round(altitude)} T${tStr}`;
      }

      if (this.strategy !== currentStrategy) {
        this.nextStrategyTime = sim.now + this.STRATEGY_MIN_TIME;
      }
    }
  }

  public postUpdate(_sim: Simulator, _dt: number): void {
    // no-op
  }
}

function clampThrust(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(1, v));
}

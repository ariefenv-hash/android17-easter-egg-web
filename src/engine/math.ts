// AOSP-faithful port of Maths.kt, Vec2.kt, Randomness.kt, Colors.kt.
// Web determinism uses Mulberry32 instead of kotlin.Random; see docs/AOSP_VERIFICATION.md.

export const PI = Math.PI;
export const PI2 = Math.PI * 2;

export const COLORS = {
  androidGreen: '#34A853',
  androidBlue: '#4285F4',
  androidMint: '#E8F5E9',
  androidChartreuse: '#C6FF00',
  eigengrau: '#16161D',
  eigengrau2: '#292936',
  eigengrau3: '#3C3C4F',
  eigengrau4: '#A7A7CA',
  console: '#B7B7FF',
  autopilot: '#4285F4',
  track: '#34A853',
  flag: '#C6FF00',
} as const;

export interface Vec2 {
  x: number;
  y: number;
}

export const Vec2Zero: Vec2 = { x: 0, y: 0 };

export function vec2(x: number, y: number): Vec2 {
  return { x, y };
}

export function vAdd(a: Vec2, b: Vec2): Vec2 {
  return { x: a.x + b.x, y: a.y + b.y };
}

export function vSub(a: Vec2, b: Vec2): Vec2 {
  return { x: a.x - b.x, y: a.y - b.y };
}

export function vScale(a: Vec2, s: number): Vec2 {
  return { x: a.x * s, y: a.y * s };
}

export function vMag(a: Vec2): number {
  return Math.hypot(a.x, a.y);
}

export function vDist(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function vAngle(a: Vec2): number {
  return Math.atan2(a.y, a.x);
}

export function vDot(a: Vec2, b: Vec2): number {
  return a.x * b.x + a.y * b.y;
}

export function vFromAngleMag(angle: number, mag: number): Vec2 {
  return { x: mag * Math.cos(angle), y: mag * Math.sin(angle) };
}

export function vStr(a: Vec2): string {
  const fx = (a.x >= 0 ? '+' : '') + Math.round(a.x).toString();
  const fy = (a.y >= 0 ? '+' : '') + Math.round(a.y).toString();
  return `<${fx.padStart(7, ' ')},${fy.padStart(7, ' ')}>`;
}

export function lerp(start: number, end: number, t: number): number {
  return start + (end - start) * t;
}

export function lexp(start: number, end: number, progress: number): number {
  return (progress - start) / (end - start);
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function expSmooth(current: number, target: number, dt = 1 / 60, speed = 5): number {
  return current + (target - current) * (1 - Math.exp(-dt * speed));
}

export function normalizeAngleDiff(diff: number): number {
  let d = diff % PI2;
  if (d > PI) d -= PI2;
  if (d < -PI) d += PI2;
  return Math.abs(d);
}

export function hsvToHex(hDeg: number, s: number, v: number): string {
  const h = ((hDeg % 360) + 360) % 360;
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let r = 0, g = 0, b = 0;
  if (h < 60) { r = c; g = x; b = 0; }
  else if (h < 120) { r = x; g = c; b = 0; }
  else if (h < 180) { r = 0; g = c; b = x; }
  else if (h < 240) { r = 0; g = x; b = c; }
  else if (h < 300) { r = x; g = 0; b = c; }
  else { r = c; g = 0; b = x; }

  const toHex = (n: number) => Math.round((n + m) * 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

// Deterministic seeded PRNG (Mulberry32)
export class SeededRandom {
  private state: number;

  constructor(seed: number) {
    this.state = (seed >>> 0) || 1;
  }

  public nextFloat(): number {
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  public nextInt(minOrMax: number, max?: number): number {
    if (max === undefined) {
      return Math.floor(this.nextFloat() * minOrMax);
    }
    return minOrMax + Math.floor(this.nextFloat() * (max - minOrMax));
  }

  public nextFloatInRange(from: number, until: number): number {
    return from + (until - from) * this.nextFloat();
  }

  public choose<T>(arr: readonly T[]): T {
    return arr[this.nextInt(arr.length)];
  }
}

export class Bag<T> {
  private remaining: T[];
  private next: number;

  constructor(items: readonly T[]) {
    this.remaining = [...items];
    this.next = this.remaining.length;
  }

  public pull(rng: SeededRandom): T {
    if (this.next >= this.remaining.length) {
      for (let i = this.remaining.length - 1; i > 0; i--) {
        const j = rng.nextInt(i + 1);
        const tmp = this.remaining[i];
        this.remaining[i] = this.remaining[j];
        this.remaining[j] = tmp;
      }
      this.next = 0;
    }
    return this.remaining[this.next++];
  }
}

export class RandomTable<T> {
  private pairs: Array<[number, T]>;
  private total: number;

  constructor(...pairs: Array<[number, T]>) {
    this.pairs = pairs;
    this.total = pairs.reduce((sum, p) => sum + p[0], 0);
  }

  public roll(rng: SeededRandom): T {
    let x = rng.nextFloatInRange(0, this.total);
    for (const [weight, result] of this.pairs) {
      x -= weight;
      if (x < 0) return result;
    }
    return this.pairs[this.pairs.length - 1][1];
  }
}

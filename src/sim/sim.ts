/*
 * Car-following: the Intelligent Driver Model. x is each car's front bumper in metres, v in m/s.
 * Ported from the artifact in its original order of floating-point operations, rnd() calls and
 * iteration, because the goldens compare floats exactly (AGENTS.md).
 */
import { A, B, CAR, CYCLE, GAP, RAMP_LANE } from "./constants";
import { SCENES, type Scene, type SceneName } from "./scenes";

export interface Car {
  id: number;
  lane: number;
  /** Drawn lane position; eases toward `lane`. */
  y: number;
  x: number;
  v: number;
  acc: number;
  len: number;
  /** Personal speed factor. */
  k: number;
  /** Seconds before the next lane change is allowed. */
  hold: number;
  /** Seconds of forced braking left. */
  brake: number;
  /** Set only on the loop once a fix has run: 1 for a steady driver. */
  steady?: number;
  /** Set to 1 when the ramp meter releases this car. */
  go?: number;
  /** The lane this car last left. */
  from?: number;
}

export interface SimParams {
  fix?: boolean;
  flow?: number;
  T?: number;
  v0?: number;
}

export interface SimOptions {
  /** Keep logged legacy bugs for golden runs (D-008). No fix branches on it yet. */
  legacyCompat?: boolean;
}

/** Lanes keyed by index. A plain object on purpose: for…in visits integer keys in ascending order. */
type Lanes = Record<number, Car[]>;

export class Sim {
  readonly name: SceneName;
  readonly L: number;
  readonly rnd: () => number;
  readonly legacyCompat: boolean;
  lanes: number;
  loop: number | undefined;
  show: number;
  flow: number;
  T: number;
  v0: number;
  a: number;
  at: number | undefined;
  pre: number;
  ramp: number | undefined;
  t0: number | undefined;
  fix: boolean;
  t = 0;
  id = 0;
  cars: Car[] = [];
  /** Times cars left the road, for the flow counter. */
  out: number[] = [];
  X: number;
  next: number[] = Array(4).fill(0);
  cleared = 0;
  by: Lanes = {};
  meter: number | undefined;

  constructor(
    name: SceneName,
    L: number,
    p: SimParams = {},
    rnd: () => number = Math.random,
    opts: SimOptions = {},
  ) {
    const s: Scene & SimParams = { ...SCENES[name], ...p };
    this.lanes = s.lanes;
    this.loop = s.loop;
    this.show = s.show;
    this.flow = s.flow;
    this.T = s.T;
    this.v0 = s.v0;
    this.at = s.at;
    this.pre = s.pre;
    this.ramp = s.ramp;
    this.t0 = s.t0;
    this.name = name;
    this.L = L;
    this.rnd = rnd;
    this.legacyCompat = !!opts.legacyCompat;
    this.a = s.a || A;
    this.fix = !!p.fix;
    // The loop has no bottleneck: `at` is undefined and X is NaN, as in the artifact.
    this.X = (this.at as number) * L;
    this.fill();
  }

  /** Steady-state bumper-to-bumper gap at speed v. */
  gapAt(v: number): number {
    return (GAP + v * this.T) / Math.sqrt(Math.max(0.02, 1 - (v / this.v0) ** 4));
  }

  /** Steady-state speed at gap g, by bisection. */
  speedAt(g: number): number {
    let lo = 0;
    let hi = this.v0;
    for (let i = 0; i < 30; i++) {
      const m = (lo + hi) / 2;
      if (this.gapAt(m) < g) lo = m;
      else hi = m;
    }
    return lo;
  }

  add(lane: number, x: number, v: number): Car {
    // Object-literal order fixes the rnd() order: k, then hold.
    const c: Car = {
      id: ++this.id,
      lane,
      y: lane,
      x,
      v,
      acc: 0,
      len: CAR,
      k: 0.95 + this.rnd() * 0.1,
      hold: this.rnd() * 3,
      brake: 0,
    };
    this.cars.push(c);
    return c;
  }

  fill(): void {
    const { L } = this;
    if (this.loop) {
      this.setCount();
      return;
    }
    for (let l = 0; l < this.lanes; l++) {
      const v = this.v0 * 0.85;
      const d = Math.max(this.gapAt(v) + CAR, (v * 3600) / this.flow);
      for (let x = L + this.rnd() * d; x > -60; x -= d)
        if (!(this.dead(l) && x > this.X - 30)) this.add(l, x, v);
    }
  }

  /** Loop only: flow means cars per km per lane, so the count is fixed. */
  setCount(): void {
    const n = Math.round((this.flow * this.L) / 1000);
    for (let l = 0; l < this.lanes; l++) {
      const mine = this.cars.filter((c) => c.lane === l);
      if (!mine.length) {
        const d = this.L / n;
        const v = this.speedAt(d - CAR);
        for (let i = 0; i < n; i++) this.add(l, i * d + (this.rnd() - 0.5) * 1.5, v);
      } else {
        while (mine.length > n) {
          const c = mine.splice((this.rnd() * mine.length) | 0, 1)[0] as Car;
          this.cars.splice(this.cars.indexOf(c), 1);
        }
        for (let k = mine.length; k < n; k++) {
          mine.sort((a, b) => a.x - b.x);
          let best = 0;
          let at = 0;
          mine.forEach((c, i) => {
            const m = mine[(i + 1) % mine.length] as Car;
            const g = (m.x - c.x + this.L) % this.L || this.L;
            if (g > best) {
              best = g;
              at = i;
            }
          });
          const gap = mine[at] as Car;
          mine.push(this.add(l, (gap.x + best / 2) % this.L, gap.v));
        }
      }
    }
  }

  /** Is lane l blocked at X? */
  dead(l: number): boolean {
    return (
      (this.name === "closure" && l === 1) || (this.name === "crash" && this.crashed && l === 2)
    );
  }

  get crashed(): boolean {
    return !this.fix && this.t > (this.t0 as number);
  }

  get rampEnd(): number {
    return this.X + 55;
  }

  get green(): boolean {
    return this.t % CYCLE < CYCLE * (this.fix ? 0.68 : 0.42);
  }

  idm(c: Car, gap: number, dv: number, v0: number, T: number): number {
    const s = GAP + Math.max(0, c.v * T + (c.v * dv) / (2 * Math.sqrt(this.a * B)));
    return this.a * (1 - (c.v / v0) ** 4 - (s / Math.max(gap, 0.3)) ** 2);
  }

  want(c: Car): number {
    let v = this.v0 * c.k;
    if (this.name === "gawk") {
      const d = c.x - this.X;
      if (d > 0 && d < 45) v *= this.fix ? 0.85 : 0.24;
    }
    if (c.steady) v = Math.min(v, this.speedAt(1000 / this.flow - CAR) * 0.65);
    if (c.lane === RAMP_LANE) v = Math.min(v, 17);
    return v;
  }

  /** Acceleration of c if it followed `lead` in `lane`. */
  drive(c: Car, lead: Car | null | undefined, lane: number): number {
    const T = this.T * (c.steady ? 1.3 : 1);
    let a = this.idm(c, 1e4, 0, this.want(c), T);
    if (lead) {
      let g = lead.x - lead.len - c.x;
      if (this.loop && g < -CAR) g += this.L;
      a = Math.min(a, this.idm(c, g, c.v - lead.v, this.want(c), T));
    }
    let wall = 0;
    if (this.dead(lane)) wall = this.X;
    if (lane === RAMP_LANE)
      wall = this.fix && c.x < this.X - 40 && !c.go ? this.X - 40 : this.rampEnd;
    if (wall && c.x < wall + 1) a = Math.min(a, this.idm(c, wall - c.x, c.v, this.want(c), T));
    if (this.name === "light" && !this.green && c.x < this.X && c.v ** 2 / 2 / 5 < this.X - c.x)
      a = Math.min(a, this.idm(c, this.X - c.x, c.v, this.want(c), T));
    return Math.max(a, -8);
  }

  step(h: number): void {
    this.t += h;
    const lanes: Lanes = {};
    for (const c of this.cars) {
      lanes[c.lane] ||= [];
      (lanes[c.lane] as Car[]).push(c);
    }
    for (const k in lanes) (lanes[k] as Car[]).sort((p, q) => q.x - p.x);
    this.by = lanes;
    if (this.name === "ramp" && this.fix) {
      // Ramp meter: release one car at a time.
      const r = (lanes[RAMP_LANE] || []).find((c) => !c.go && c.x < this.X - 39);
      if (r && r.x > this.X - 47 && this.t > (this.meter || 0)) {
        r.go = 1;
        this.meter = this.t + 12;
      }
    }
    if (this.loop)
      for (let l = 0; l < this.lanes; l++) {
        const m = lanes[l] as Car[];
        const n = this.fix ? Math.round(this.L / 90) : 0;
        if (m.filter((c) => c.steady).length !== n)
          m.forEach((c, i) => {
            c.steady = n && i % Math.ceil(m.length / n) === 0 ? 1 : 0;
          });
      }
    for (const k in lanes) {
      const m = lanes[k] as Car[];
      m.forEach((c, i) => {
        const lead = m[i - 1] || (this.loop && m.length > 1 ? m[m.length - 1] : null);
        c.acc = this.drive(c, lead, c.lane);
        c.acc += (this.rnd() - 0.5) * (c.v > 1 ? 1.2 : 0);
        if (c.brake > 0) {
          c.brake -= h;
          c.acc = Math.min(c.acc, c.v > 1.5 ? -5 : 0);
        }
      });
    }
    if (!this.loop) this.change(h);
    for (const c of this.cars) {
      const v = Math.max(0, c.v + c.acc * h);
      c.x += ((c.v + v) / 2) * h;
      c.v = v;
      const y = c.lane === RAMP_LANE ? this.lanes : c.lane;
      c.y += Math.sign(y - c.y) * Math.min(Math.abs(y - c.y), h * 0.55);
    }
    // Never let bumpers overlap. `lanes` is `this.by`, so it already reflects lane changes.
    for (const k in lanes) {
      const m = lanes[k] as Car[];
      for (let i = 1; i < m.length; i++) {
        const p = m[i - 1] as Car;
        const c = m[i] as Car;
        if (p.lane === c.lane && c.x > p.x - p.len - 0.4 && c.x < p.x) {
          c.x = p.x - p.len - 0.4;
          c.v = Math.min(c.v, p.v);
        }
      }
    }
    if (this.loop) {
      for (const c of this.cars)
        if (c.x >= this.L) {
          c.x -= this.L;
          this.out.push(this.t);
        }
    } else {
      this.cars = this.cars.filter((c) => {
        if (c.x < this.L + 30) return true;
        this.out.push(this.t);
        return false;
      });
      for (let l = 0; l < this.lanes; l++)
        this.feed(l, l, this.flow * (this.name === "closure" && this.fix ? 0.3 : 1), h);
      if (this.name === "ramp") this.feed(RAMP_LANE, 3, this.ramp as number, h);
    }
    while ((this.out[0] as number) < this.t - 30) this.out.shift();
  }

  /** Spawn cars at the left edge at rate q (cars an hour) into `lane`, using counter i. */
  feed(lane: number, i: number, q: number, h: number): void {
    this.next[i] = Math.min(
      1.5,
      (this.next[i] as number) + (q / 3600) * h * (0.4 + 1.2 * this.rnd()),
    );
    if ((this.next[i] as number) < 1) return;
    const x0 = -60;
    const last = Math.min(...this.cars.filter((c) => c.lane === lane).map((c) => c.x - c.len), 1e4);
    const g = last - x0;
    if (g < GAP + 1) return;
    const lead = this.cars.find((c) => c.lane === lane && c.x - c.len === last);
    const v = Math.min(
      this.v0 * 0.9,
      lane === RAMP_LANE ? 15 : 99,
      Math.max(this.speedAt(g), 0),
      lead ? lead.v + Math.sqrt(2 * g) : 99,
    );
    if (lead && g < GAP + v * this.T * 0.8) return;
    this.add(lane, x0, v);
    (this.next[i] as number)--;
  }

  change(h: number): void {
    for (const c of this.cars) {
      // hold counts down for every car, even ones skipped below.
      c.hold -= h;
      if (c.hold > 0 || c.x < -20) continue;
      const must = c.lane === RAMP_LANE || (this.dead(c.lane) && c.x < this.X + 2);
      const end = c.lane === RAMP_LANE ? this.rampEnd : this.X;
      if (c.lane === RAMP_LANE && c.x < this.X) continue;
      if (this.name === "light" && this.X - c.x < 40) continue;
      const near = must ? Math.max(0, 1 - (end - c.x) / (c.lane === RAMP_LANE ? 55 : 150)) : 0;
      for (const l of c.lane === RAMP_LANE ? [this.lanes - 1] : [c.lane - 1, c.lane + 1]) {
        if (
          l < 0 ||
          l >= this.lanes ||
          (this.dead(l) && (this.name === "closure" || c.x < this.X + 12))
        )
          continue;
        let F: Car | null = null;
        let R: Car | null = null;
        for (const o of this.by[l] || [])
          if (o.x > c.x) F = o;
          else {
            R = o;
            break;
          }
        if ((F && F.x - F.len - c.x < 1) || (R && c.x - c.len - R.x < 1)) continue;
        const mine = this.drive(c, F, l);
        const theirs = R ? this.drive(R, c, l) : 0;
        if (theirs < -(must ? 2 + 2.5 * near : 1.5) || mine < -(must ? 2 + 2.5 * near : 1.5))
          continue;
        if (!must && mine - c.acc < 0.5 + 0.3 * Math.max(0, (R ? R.acc : 0) - theirs)) continue;
        c.from = c.lane;
        c.lane = l;
        c.hold = must ? 2 : 6;
        c.acc = mine;
        this.by[l] ||= [];
        (this.by[l] as Car[]).push(c);
        (this.by[l] as Car[]).sort((p, q) => q.x - p.x);
        const o = this.by[c.from] as Car[];
        o.splice(o.indexOf(c), 1);
        break;
      }
      // Let-in: the car just behind a waiting merger eases off.
      if (
        must &&
        c.lane !== c.from &&
        end - c.x < 70 &&
        (c.lane === RAMP_LANE || this.dead(c.lane))
      ) {
        const l = c.lane === RAMP_LANE ? this.lanes - 1 : c.lane - 1;
        const R = (this.by[l] || []).find((o) => o.x < c.x - c.len - 1.6);
        if (R) R.acc = Math.min(R.acc, Math.max(-2.2, this.drive(R, c, l)));
      }
    }
  }

  poke(c: Car): void {
    c.brake = 3.2;
  }

  stats(): { v: number; n: number; slow: number; flow: number } {
    const on = this.cars.filter((c) => c.x > 0 && c.x < this.L && c.lane !== RAMP_LANE);
    const n = on.length || 1;
    return {
      v: on.reduce((s, c) => s + c.v, 0) / n,
      n: on.length,
      slow: this.cars.filter((c) => c.x > 0 && c.x < this.L && c.v < 3).length,
      flow: (this.out.length * 3600) / Math.min(30, Math.max(5, this.t)),
    };
  }
}

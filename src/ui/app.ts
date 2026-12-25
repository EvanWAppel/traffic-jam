/*
 * The page: road, trail, curve and controls. Ported from the artifact's page script. Canvas
 * calls keep their original order, because the page goldens compare the call logs (D-002).
 */
import { TEXT } from "../content";
import { CAR } from "../sim/constants";
import { SCENES, type SceneName } from "../sim/scenes";
import { type Car, Sim, type SimParams } from "../sim/sim";
import { heat, LANE, smooth, spd, TRAIL, type Unit } from "./color";

type Row = [number[], string | 0];

const WINDOW = 90;
const $ = <T extends HTMLElement = HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`#${id} missing from the page`);
  return el as T;
};

export function boot(): void {
  const root = document.documentElement;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const road = $<HTMLCanvasElement>("road");
  const trail = $<HTMLCanvasElement>("trail");
  const R = road.getContext("2d") as CanvasRenderingContext2D;
  const D = trail.getContext("2d") as CanvasRenderingContext2D;
  const back = document.createElement("canvas");
  let sim!: Sim;
  let name!: SceneName;
  let W = 0;
  let H = 0;
  let TH = 0;
  let dpr = 1;
  let sx = 0;
  let laneH = 0;
  let top0 = 0;
  let rows: Row[] = [];
  let rowT = 0;
  let tracer = 0;
  let playing = !still;
  let rate = 3;
  let unit: Unit = "mph";
  let dots: [number, number][] = [];
  let params: SimParams = {};
  try {
    unit = (localStorage.getItem("jam-unit") as Unit | null) || unit;
  } catch {}
  const night = () =>
    getComputedStyle(root).colorScheme === "dark" ||
    (getComputedStyle(root).colorScheme !== "light" &&
      matchMedia("(prefers-color-scheme: dark)").matches);

  /* geometry */
  const rampDrop = (x: number) => (1 - smooth((x - sim.X + 95) / 85)) * laneH * 2.1;
  const yOf = (lane: number, x: number) =>
    top0 + (lane + 0.5) * laneH + (sim.name === "ramp" && lane > sim.lanes - 0.5 ? rampDrop(x) : 0);
  function size() {
    W = innerWidth && road.clientWidth;
    dpr = Math.min(2, devicePixelRatio || 1);
    laneH = W < 520 ? 21 : 27;
    H = W < 520 ? 168 : 200;
    TH = W < 520 ? 230 : Math.max(220, Math.min(300, innerHeight * 0.3)) | 0;
    for (const [c, h] of [
      [road, H],
      [trail, TH],
      [back, H],
    ] as const) {
      c.width = W * dpr;
      c.height = h * dpr;
      c.style.height = `${h}px`;
    }
  }
  const roadLen = () => Math.round(Math.max(200, Math.min(400, W / 3.6)));
  const box = (
    g: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
    f: string,
  ) => {
    g.fillStyle = f;
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    g.fill();
  };

  /* the still scenery, drawn once */
  function scenery() {
    const g = back.getContext("2d") as CanvasRenderingContext2D;
    const n = night();
    sx = W / sim.L;
    top0 = (H - sim.lanes * laneH) / 2 - (sim.name === "ramp" ? 12 : 0);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const grass = n ? "#2b3a2c" : "#8fa765";
    const shade = n ? "#1d281f" : "#6f8a4e";
    const tar = n ? "#303437" : "#4a4f52";
    const line = n ? "#aeb4b6" : "#f3f4f2";
    g.fillStyle = grass;
    g.fillRect(0, 0, W, H);
    g.fillStyle = shade;
    g.globalAlpha = 0.35;
    for (let i = 0; i < W / 90; i++) {
      g.beginPath();
      g.ellipse(i * 97 + 20, i % 2 ? 8 : H - 6, 60, 14, 0, 0, 7);
      g.fill();
    }
    g.globalAlpha = 1;
    const X = sim.X * sx;
    const bot = top0 + sim.lanes * laneH;
    const busy = sim.name;
    // Trees from a fixed-seed generator, so the scenery is the same on every draw.
    let s = 7;
    const rnd = () => {
      s = (s * 16807) % 2147483647;
      return s / 2147483647;
    };
    for (let i = 0; i < W / 26; i++) {
      const up = rnd() < 0.5;
      const x = rnd() * W;
      const r = 6 + rnd() * 8;
      const y = up ? 4 + rnd() * (top0 - 30) : bot + 24 + rnd() * (H - bot - 22);
      if (
        ((busy === "light" || busy === "gawk") && Math.abs(x - X) < 90) ||
        (busy === "ramp" && !up && x < X + 80 * sx) ||
        (up && x < 150)
      )
        continue;
      g.fillStyle = shade;
      g.beginPath();
      g.arc(x + 4, y + 5, r, 0, 7);
      g.fill();
      g.fillStyle = n ? "#3c5540" : "#587d3f";
      g.beginPath();
      g.arc(x, y, r, 0, 7);
      g.fill();
      g.fillStyle = n ? "#4d6a50" : "#7a9f55";
      g.beginPath();
      g.arc(x - r * 0.28, y - r * 0.3, r * 0.55, 0, 7);
      g.fill();
    }
    if (busy === "light") {
      g.fillStyle = tar;
      g.fillRect(X + 14, 0, 58, H);
      g.strokeStyle = "#e3b000";
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(X + 43, 0);
      g.lineTo(X + 43, top0 - 8);
      g.moveTo(X + 43, bot + 8);
      g.lineTo(X + 43, H);
      g.stroke();
    }
    if (busy === "ramp") {
      g.lineWidth = laneH + 10;
      g.strokeStyle = tar;
      g.beginPath();
      for (let x = -5; x <= sim.rampEnd; x += 2) g.lineTo(x * sx, yOf(sim.lanes, x));
      g.stroke();
      g.beginPath();
      g.moveTo(sim.rampEnd * sx - 1, bot);
      g.lineTo((sim.rampEnd + 18) * sx, bot);
      g.lineTo(sim.rampEnd * sx - 1, bot + laneH + 5);
      g.fillStyle = tar;
      g.fill();
    }
    g.fillStyle = tar;
    g.fillRect(0, top0 - 9, W, sim.lanes * laneH + 18);
    g.fillStyle = line;
    g.fillRect(0, top0 - 2, W, 2);
    if (busy === "ramp") {
      g.fillRect(0, bot, (sim.X - 6) * sx, 2);
      g.fillRect((sim.rampEnd + 14) * sx, bot, W, 2);
      for (let x = sim.X - 4; x < sim.rampEnd + 12; x += 6) g.fillRect(x * sx, bot, 3 * sx, 2);
    } else g.fillRect(0, bot, W, 2);
    for (let l = 1; l < sim.lanes; l++)
      for (let x = 0; x < sim.L; x += 12)
        if (busy !== "light" || Math.abs(x * sx - X - 40) > 50)
          g.fillRect(x * sx, top0 + l * laneH - 1, 4 * sx, 2);
    if (busy === "light") {
      g.fillStyle = tar;
      g.fillRect(X + 14, top0 - 10, 58, sim.lanes * laneH + 20);
      g.fillStyle = line;
      g.fillRect(X + 2, top0, 4, sim.lanes * laneH);
    }
    if (busy === "gawk") {
      g.globalAlpha = 0.16;
      g.fillStyle = "#fff";
      g.fillRect(X, top0, 45 * sx, sim.lanes * laneH);
      g.globalAlpha = 1;
    }
  }

  /** A car pointing right; x is the front bumper. */
  function body(
    g: CanvasRenderingContext2D,
    x: number,
    y: number,
    len: number,
    wid: number,
    col: string,
    ang: number,
    c?: Car,
  ) {
    g.save();
    g.translate(x, y);
    g.rotate(ang);
    box(g, -len + 2, -wid / 2 + 2.5, len, wid, wid * 0.3, "#0005");
    box(g, -len, -wid / 2, len, wid, wid * 0.32, col);
    box(g, -len * 0.72, -wid * 0.38, len * 0.42, wid * 0.76, wid * 0.2, "#1b2124");
    box(g, -len * 0.64, -wid * 0.36, len * 0.24, wid * 0.72, 1, col);
    if (c && (c.acc < -1.1 || c.v < 0.5)) {
      g.fillStyle = "#ff1500";
      g.fillRect(-len - 1.5, -wid / 2, 3, wid * 0.32);
      g.fillRect(-len - 1.5, wid / 2 - wid * 0.32, 3, wid * 0.32);
    }
    g.restore();
  }

  function tag(
    g: CanvasRenderingContext2D,
    s: string,
    x: number,
    y: number,
    bg = "#16181a",
    fg = "#fff",
  ) {
    g.font = "700 13px Overpass,Arial,sans-serif";
    const w = g.measureText(s).width + 14;
    const left = Math.max(6, Math.min(W - w - 6, x - w / 2));
    box(g, left, y, w, 21, 4, bg);
    g.fillStyle = fg;
    g.fillText(s, left + 7, y + 15.5);
  }

  function drawRoad() {
    const g = R;
    const n = sim.name;
    const X = sim.X * sx;
    const bot = top0 + sim.lanes * laneH;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(back, 0, 0);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const len = CAR * sx;
    const wid = Math.min(laneH * 0.56, Math.max(6, len * 0.54));
    const blink = still ? 1 : ((performance.now() / 350) % 2) | 0;
    if (n === "closure") {
      for (let i = 0; i < 8; i++) {
        const x = X + 2 + i * 4;
        const y = bot - 3 - (i * (laneH - 5)) / 7;
        g.fillStyle = "#fff";
        g.beginPath();
        g.arc(x, y, 3.6, 0, 7);
        g.fill();
        g.fillStyle = "#ff6a13";
        g.beginPath();
        g.arc(x, y, 2.6, 0, 7);
        g.fill();
      }
      for (let x = X + 40; x < W; x += 9 * sx) {
        g.fillStyle = "#ff6a13";
        g.beginPath();
        g.arc(x, bot - laneH + 2, 3, 0, 7);
        g.fill();
      }
      box(g, X + 54, bot - laneH + 8, 46, laneH - 12, 3, "#ffb300");
      box(g, X + 88, bot - laneH + 9, 10, laneH - 14, 2, "#2b2f31");
      tag(g, "Lane closed", X + 30, bot + 16);
    }
    if (n === "crash" && sim.crashed) {
      const y = yOf(2, 0);
      body(g, X + len + 6, y + 2, len, wid, "#3f7fc4", 0.5);
      body(g, X + len * 2 + 6, y - 1, len, wid, "#b9bec0", -0.7);
      body(g, X + len * 3.4 + 6, y, len * 1.1, wid * 1.05, "#fff", 0);
      box(g, X + len * 2.7 + 6, y - 4, 4, 4, 1, blink ? "#ff2a12" : "#1d6bff");
      box(g, X + len * 2.7 + 6, y + 1, 4, 4, 1, blink ? "#1d6bff" : "#ff2a12");
      tag(g, "Crash", X + 24, bot + 16);
    }
    if (n === "gawk") {
      const y = Math.max(22, top0 - 32);
      const m = X + 22 * sx;
      body(g, m, y, len * 1.1, wid * 1.1, "#3f7fc4", 0.6);
      body(g, m + len * 1.2, y + 2, len * 1.1, wid * 1.1, "#e7e9e8", -0.4);
      box(g, m + len * 1.8, y - wid * 0.7, len * 1.9, wid * 1.3, 2, "#d3261a");
      box(g, m + len * 2.2, y - 3, 6, 6, 1, blink ? "#fff" : "#1d6bff");
      if (sim.fix) box(g, X - 6, top0 - 17, 46 * sx, 6, 1, "#f3f4f2");
      tag(g, sim.fix ? "View blocked" : "Drivers slow to look", X + 22 * sx, bot + 16);
    }
    if (n === "light") {
      const y = top0 - 34;
      box(g, X - 26, y, 44, 20, 5, "#16181a");
      ["#ff2a12", "#3a3a24", "#22c55e"].forEach((c, i) => {
        g.fillStyle = i === 1 ? c : (i === 0) !== sim.green ? c : "#33383a";
        g.beginPath();
        g.arc(X - 17 + i * 13, y + 10, 4.8, 0, 7);
        g.fill();
      });
    }
    if (n === "ramp") {
      if (sim.fix) {
        const x = sim.X - 40;
        const y = yOf(2, x);
        const go = sim.cars.some((c) => c.go && c.lane === 9 && c.x < x + 12);
        g.save();
        g.translate(x * sx + 3, y);
        g.rotate(-0.12);
        g.fillStyle = "#fff";
        g.fillRect(0, -laneH / 2, 3, laneH);
        g.restore();
        box(g, x * sx - 6, y + laneH / 2 + 4, 30, 16, 4, "#16181a");
        (
          [
            ["#ff2a12", !go],
            ["#22c55e", go],
          ] as const
        ).forEach(([c, o], i) => {
          g.fillStyle = o ? c : "#33383a";
          g.beginPath();
          g.arc(x * sx + 3 + i * 12, y + laneH / 2 + 12, 4.4, 0, 7);
          g.fill();
        });
      }
      tag(g, "Cars join here", (sim.X + 26) * sx, bot + laneH + 14);
    }
    const lit = night();
    for (const c of sim.cars) {
      const x = c.x * sx;
      const y = yOf(c.y, c.x);
      const ang =
        c.lane === 9
          ? Math.atan2(yOf(sim.lanes, c.x) - yOf(sim.lanes, c.x - 4), 4 * sx)
          : (c.lane - c.y) * 0.12;
      if (lit) {
        g.fillStyle = "#fff3b81c";
        g.beginPath();
        g.moveTo(x, y - wid * 0.3);
        g.lineTo(x + len * 1.8, y - wid);
        g.lineTo(x + len * 1.8, y + wid);
        g.lineTo(x, y + wid * 0.3);
        g.fill();
      }
      if (c.id === tracer) box(g, x - len - 4, y - wid / 2 - 4, len + 8, wid + 8, 5, "#16181a");
      body(g, x, y, len, wid, c.id === tracer ? "#ffd400" : heat(c.v, LANE, sim.v0), ang, c);
      if (c.steady) {
        g.strokeStyle = "#4cc3ff";
        g.lineWidth = 2.5;
        g.beginPath();
        g.roundRect(x - len - 3, y - wid / 2 - 3, len + 6, wid + 6, 5);
        g.stroke();
      }
      if (c.brake > 0) tag(g, "Braking", x - len / 2, y - wid / 2 - 26, "#c9200c");
    }
    if (n === "phantom" && sim.fix)
      tag(g, "Blue outline: steady drivers", W / 2, bot + 16, "#0b5f94");
    g.font = "700 13px Overpass,Arial,sans-serif";
    tag(g, "Traffic moves right", 80, 10);
    g.fillStyle = "#fff";
  }

  /* trails: one pixel row per slice of time */
  function record() {
    const a: number[] = [];
    for (const c of sim.cars)
      if (c.x > -5 && c.x < sim.L + 25 && (c.id === tracer || Math.abs(c.y - sim.show) < 0.5))
        a.push(c.x, c.v, c.id === tracer ? 1 : 0);
    const n = sim.name;
    const m =
      n === "light"
        ? sim.green
          ? 0
          : "#ff3b25"
        : n === "closure" || (n === "crash" && sim.crashed)
          ? "#fff"
          : 0;
    rows.unshift([a, m]);
    if (rows.length > TH * dpr) rows.pop();
  }
  function drawRow(r: Row, y: number) {
    const g = D;
    const k = sx * dpr;
    const dt = WINDOW / (TH * dpr);
    const w = trail.width;
    g.fillStyle = "#25282a";
    g.fillRect(0, y, w, 1);
    const [a, m] = r;
    let T = -1;
    for (let i = 0; i < a.length; i += 3) {
      if (a[i + 2]) {
        T = i;
        continue;
      }
      const v = a[i + 1] as number;
      const l = Math.max(2.6, v * dt) * k;
      g.fillStyle = heat(v, TRAIL, sim.v0);
      g.fillRect((a[i] as number) * k - l, y, l, 1);
    }
    if (T >= 0) {
      const l = Math.max(CAR, (a[T + 1] as number) * dt * 1.1) * k;
      g.fillStyle = "#ffd400";
      g.fillRect((a[T] as number) * k - l, y, l, 1);
    }
    if (m) {
      g.fillStyle = m;
      g.fillRect(sim.X * k + 2 * dpr, y, 2 * dpr, 1);
    }
  }
  function redraw() {
    D.fillStyle = "#25282a";
    D.fillRect(0, 0, trail.width, trail.height);
    rows.forEach((r, i) => {
      drawRow(r, i);
    });
  }
  /** Keep one yellow car to follow; pick a new one as it leaves the road. */
  function follow() {
    const c = sim.cars.find((c) => c.id === tracer);
    if (c && c.x < sim.L) return;
    const next = sim.cars
      .filter((c) => c.lane === sim.show && c.x < sim.L * 0.12)
      .sort((a, b) => b.x - a.x)[0];
    tracer = next ? next.id : 0;
  }
  function advance(seconds: number, paint?: boolean) {
    const dt = WINDOW / (TH * dpr);
    let made = 0;
    let s = seconds;
    while (s > 0) {
      const h = Math.min(0.07, s);
      sim.step(h);
      s -= h;
      rowT += h;
      follow();
      while (rowT >= dt) {
        rowT -= dt;
        record();
        made++;
      }
    }
    if (paint && made) {
      D.drawImage(trail, 0, made);
      for (let i = 0; i < made && i < rows.length; i++) drawRow(rows[i] as Row, i);
    }
  }

  /* numbers and the flow curve */
  function sample() {
    const q = sim.stats();
    const end = sim.loop || !sim.X ? sim.L : sim.X;
    const near = sim.cars.filter((c) => c.lane < 9 && c.x > 0 && c.x < end);
    const k = ((near.length / end) * 1000) / sim.lanes;
    const v = near.reduce((s, c) => s + c.v, 0) / (near.length || 1);
    dots.push([k, k * v * 3.6]);
    if (dots.length > 40) dots.shift();
    $("sv").textContent = String(Math.round(spd(q.v, unit)));
    $("ss").textContent = String(q.slow);
    $("sq").textContent = (Math.round(q.flow / sim.lanes / 20) * 20).toLocaleString("en-US");
    plot();
  }
  function plot() {
    const s = $("curve");
    const w = s.clientWidth;
    const h = s.clientHeight;
    const l = 48;
    const b = 44;
    const K = 150;
    const Q = 2600;
    const x = (k: number) => l + (k / K) * (w - l - 10);
    const y = (q: number) => h - b - (q / Q) * (h - b - 14);
    if (!w) return;
    let p = "";
    let best = [0, 0] as [number, number];
    for (let k = 1; k <= K; k += 1.5) {
      const v = sim.speedAt(1000 / k - CAR);
      const q = Math.max(0, k * v * 3.6);
      if (q > best[1]) best = [k, q];
      p += `${p ? "L" : "M"}${x(k).toFixed(1)} ${y(Math.min(q, Q)).toFixed(1)}`;
    }
    const d = dots[dots.length - 1] || [0, 0];
    const c = ([k, q]: [number, number]) => `cx="${x(Math.min(k, K))}" cy="${y(Math.min(q, Q))}"`;
    s.innerHTML =
      [0, 1000, 2000]
        .map(
          (q) =>
            `<path d="M${l} ${y(q)}H${w - 10}" stroke="#565c60"/><text x="${l - 8}" y="${y(q) + 5}" text-anchor="end">${q ? `${q / 1000}k` : 0}</text>`,
        )
        .join("") +
      [50, 100, 150]
        .map(
          (k) =>
            `<text x="${x(k)}" y="${h - b + 20}" text-anchor="${k === K ? "end" : "middle"}">${k}</text>`,
        )
        .join("") +
      `<text x="${l}" y="${h - 4}">Cars per km of lane</text><text x="${l + 4}" y="${y(Q) + 4}">Cars an hour, per lane</text>` +
      `<path d="${p}" fill="none" stroke="#f1f1ee" stroke-width="3"/><path d="M${x(best[0])} ${y(best[1])}V${y(0)}" stroke="#f1f1ee" stroke-dasharray="3 5"/><text x="${x(best[0]) + 8}" y="${y(0) - 10}">tipping point</text>` +
      dots
        .map(
          (q, i) =>
            `<circle ${c(q)} r="4" fill="#ffd400" opacity="${((i / dots.length) * 0.4).toFixed(2)}"/>`,
        )
        .join("") +
      `<circle ${c(d)} r="9" fill="#ffd400" stroke="#25282a" stroke-width="3"/>`;
  }

  /* controls */
  function labels() {
    const t = TEXT[name];
    const base = SCENES[name];
    $("watch").textContent = t.watch;
    $("cause").textContent = t.cause;
    $("cure").textContent = t.cure;
    $("fix").textContent = sim.fix ? t.on : t.off;
    $("fix").setAttribute("aria-pressed", String(sim.fix));
    $("play").textContent = playing ? "Pause" : "Play";
    $<HTMLInputElement>("flow").value = String(sim.flow / base.flow);
    $<HTMLInputElement>("T").value = String(sim.T);
    $<HTMLInputElement>("v0").value = String(sim.v0);
    $("oflow").textContent = sim.loop
      ? `${Math.round((sim.flow * sim.L) / 1000)} cars in each lane`
      : `${Math.round(sim.flow / 10) * 10} cars an hour per lane`;
    $("oT").textContent = `${(+sim.T).toFixed(1)} seconds`;
    $("ov0").textContent = `${Math.round(spd(sim.v0, unit))} ${unit}`;
    $("lv").textContent = `${unit} average speed`;
    for (const b of document.querySelectorAll<HTMLElement>("#tabs button"))
      b.setAttribute("aria-pressed", String(b.dataset.k === name));
    for (const b of document.querySelectorAll<HTMLElement>("#rate button"))
      b.setAttribute("aria-pressed", String(Number(b.dataset.k) === rate));
    for (const b of document.querySelectorAll<HTMLElement>("#unit button"))
      b.setAttribute("aria-pressed", String(b.dataset.k === unit));
  }
  function start(n: SceneName, p: SimParams = {}, pre?: number) {
    name = n;
    params = p;
    sim = new Sim(n, roadLen(), p);
    rows = [];
    rowT = 0;
    tracer = 0;
    dots = [];
    scenery();
    advance(still ? WINDOW : (pre ?? sim.pre));
    redraw();
    labels();
    sample();
    drawRoad();
  }
  const tune = (k: "flow" | "T" | "v0", v: number) => {
    sim[k] = params[k] = v;
    if (k === "flow" && sim.loop) sim.setCount();
    labels();
    sample();
    if (!playing) drawRoad();
  };
  // Own keys only: `in` also matches inherited ones like #toString, which crashed boot (D-010).
  const isScene = (k: string | undefined): k is SceneName => !!k && Object.hasOwn(TEXT, k);
  const key = (e: Event) => (e.target as HTMLElement).dataset.k;
  $("tabs").innerHTML = Object.keys(TEXT)
    .map((k) => `<button data-k="${k}">${TEXT[k as SceneName].tab}</button>`)
    .join("");
  $("rate").innerHTML = [1, 3, 8].map((k) => `<button data-k="${k}">${k}×</button>`).join("");
  $("unit").innerHTML = ["mph", "km/h"].map((k) => `<button data-k="${k}">${k}</button>`).join("");
  $("tabs").onclick = (e) => {
    const k = key(e);
    if (!isScene(k)) return;
    start(k);
    try {
      history.replaceState(null, "", `#${k}`);
    } catch {}
  };
  $("rate").onclick = (e) => {
    const k = key(e);
    if (k) {
      rate = +k;
      labels();
    }
  };
  $("unit").onclick = (e) => {
    const k = key(e);
    if (k) {
      unit = k as Unit;
      try {
        localStorage.setItem("jam-unit", unit);
      } catch {}
      labels();
      sample();
    }
  };
  $("fix").onclick = () => {
    sim.fix = params.fix = !sim.fix;
    if (!playing) sim.step(0.01);
    labels();
    drawRoad();
  };
  $("play").onclick = () => {
    playing = !playing;
    labels();
  };
  $("again").onclick = () => start(name, params, still ? undefined : 2);
  const value = (e: Event) => (e.target as HTMLInputElement).value;
  $("flow").oninput = (e) => tune("flow", SCENES[name].flow * Number(value(e)));
  $("T").oninput = (e) => tune("T", +value(e));
  $("v0").oninput = (e) => tune("v0", +value(e));
  $("poke").onclick = () => {
    const c = sim.cars
      .filter((c) => c.lane === sim.show && c.x > sim.L * 0.3 && c.x < sim.L * 0.95)
      .sort((a, b) => b.v - a.v)[0];
    if (c) sim.poke(c);
    drawRoad();
  };
  road.onclick = (e) => {
    const r = road.getBoundingClientRect();
    const px = e.clientX - r.left;
    const py = e.clientY - r.top;
    let best = 34;
    let hit: Car | undefined;
    for (const c of sim.cars) {
      const d = Math.hypot((c.x - CAR / 2) * sx - px, yOf(c.y, c.x) - py);
      if (d < best) {
        best = d;
        hit = c;
      }
    }
    if (hit) {
      sim.poke(hit);
      drawRoad();
    }
  };
  const wanted = (): SceneName | "" => {
    const h = location.hash.slice(1);
    return isScene(h) ? h : "";
  };
  addEventListener("hashchange", () => {
    const h = wanted();
    if (h && h !== name) start(h);
  });
  let last = 0;
  let tick = 0;
  function frame(now: number) {
    const dt = Math.min(0.05, (now - last) / 1000 || 0);
    last = now;
    if (playing) {
      advance(dt * rate, true);
      drawRoad();
      tick += dt;
      if (tick > 0.3) {
        tick = 0;
        sample();
      }
    }
    requestAnimationFrame(frame);
  }
  let was = 0;
  const ro = new ResizeObserver(() => {
    if (!sim || road.clientWidth === was) return;
    was = road.clientWidth;
    const h = TH;
    size();
    if (Math.abs(roadLen() / sim.L - 1) > 0.12) start(name, params);
    else {
      if (TH !== h) rows.length = Math.min(rows.length, TH * dpr);
      scenery();
      redraw();
      drawRoad();
      plot();
    }
  });
  const theme = new MutationObserver(() => {
    scenery();
    drawRoad();
  });

  size();
  was = road.clientWidth;
  start(wanted() || "phantom", {});
  ro.observe(road);
  theme.observe(root, { attributes: true, attributeFilter: ["data-theme"] });
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
    scenery();
    drawRoad();
  });
  requestAnimationFrame(frame);
}

import { createHash } from "node:crypto";
import { JSDOM, VirtualConsole } from "jsdom";
import { mulberry32 } from "../helpers/rng";

/**
 * One jsdom harness for both pages (the boot contract, PRD "Page oracle"). The page runs as
 * classic scripts in jsdom's own realm, and every stub goes in before any script runs.
 */
export interface PageOptions {
  html: string;
  /** Hash included, e.g. "#ramp". */
  hash?: string;
  seed: number;
  width: number;
  height?: number;
  dpr?: number;
  dark?: boolean;
  reduced?: boolean;
  theme?: "light" | "dark";
  storage?: Record<string, string>;
}

export type Action =
  /** `ms` per frame, default 50 (the page clamps dt at 50 ms). */
  | { frames: number; ms?: number }
  | { click: string }
  | { input: string; value: string }
  | { tap: [number, number] }
  | { hash: string }
  | { resize: number }
  | { scheme: "dark" | "light" }
  | { theme: "dark" | "light" | null };

type Call = (string | number | boolean | null)[];

/**
 * Golden hashes of canvas logs round numbers to 9 significant digits and keep -0, NaN and
 * ±Infinity distinct (D-009). Lockstep diffs use the raw logs.
 */
const encodeLog = (log: unknown): string =>
  JSON.stringify(log, (_k, v) => {
    if (typeof v !== "number") return v;
    if (Object.is(v, -0)) return "#-0";
    return Number.isFinite(v) ? Number(v.toPrecision(9)) : `#${v}`;
  });

/** One canvas's drawing log: method calls and property sets, in order. */
class Recorder {
  log: Call[] = [];
  private props: Record<string, unknown> = {
    fillStyle: "#000000",
    strokeStyle: "#000000",
    globalAlpha: 1,
    lineWidth: 1,
    font: "10px sans-serif",
  };

  constructor(readonly canvas: HTMLCanvasElement) {}

  context(names: Map<HTMLCanvasElement, string>): CanvasRenderingContext2D {
    const arg = (a: unknown) =>
      a && typeof a === "object" && names.has(a as HTMLCanvasElement)
        ? `canvas:${names.get(a as HTMLCanvasElement)}`
        : (a as Call[number]);
    return new Proxy({} as CanvasRenderingContext2D, {
      get: (_t, key: string) => {
        if (key === "canvas") return this.canvas;
        if (key in this.props) return this.props[key];
        if (key === "measureText") {
          return (s: string) => {
            this.log.push(["measureText", s]);
            // Deterministic: every glyph 7 px wide.
            return { width: s.length * 7 };
          };
        }
        return (...args: unknown[]) => {
          this.log.push([key, ...args.map(arg)]);
        };
      },
      set: (_t, key: string, value: unknown) => {
        this.props[key] = value;
        this.log.push([`=${key}`, value as Call[number]]);
        return true;
      },
    });
  }
}

export interface PageRecord {
  label: string;
  text: Record<string, string | null>;
  pressed: Record<string, string[]>;
  sliders: Record<string, string>;
  sizes: Record<string, [number, number, string]>;
  hash: string;
  unit: string | null;
  curve: string;
  canvases: Record<string, { calls: number; hash: string }>;
}

const TEXT_IDS = [
  "watch",
  "cause",
  "cure",
  "fix",
  "play",
  "oflow",
  "oT",
  "ov0",
  "lv",
  "sv",
  "sq",
  "ss",
] as const;

export class Page {
  readonly dom: JSDOM;
  private layout: { width: number; height: number; dpr: number };
  private dark: boolean;
  private readonly reduced: boolean;
  private raf: FrameRequestCallback[] = [];
  private now = 0;
  private resizers: ResizeObserverCallback[] = [];
  private schemeListeners: ((e: { matches: boolean }) => void)[] = [];
  private readonly recorders = new Map<HTMLCanvasElement, Recorder>();
  private readonly names = new Map<HTMLCanvasElement, string>();
  /** Uncaught script errors; jsdom would otherwise only print them. */
  readonly errors: string[] = [];
  /** Full logs since the last record, for lockstep diffs against another page. */
  lastLogs: Record<string, Call[]> = {};

  constructor(o: PageOptions) {
    this.layout = { width: o.width, height: o.height ?? 900, dpr: o.dpr ?? 2 };
    this.dark = !!o.dark;
    this.reduced = !!o.reduced;
    const html = o.theme ? o.html.replace("<html", `<html data-theme="${o.theme}"`) : o.html;
    const virtualConsole = new VirtualConsole();
    virtualConsole.on("jsdomError", (e) => this.errors.push(e.stack ?? e.message));
    this.dom = new JSDOM(html, {
      virtualConsole,
      url: `http://localhost/${o.hash ?? ""}`,
      runScripts: "dangerously",
      pretendToBeVisual: false,
      beforeParse: (w) => this.stub(w as unknown as Window & typeof globalThis, o),
    });
  }

  get window(): Window & typeof globalThis {
    return this.dom.window as unknown as Window & typeof globalThis;
  }

  private stub(w: Window & typeof globalThis, o: PageOptions): void {
    const page = this;
    w.Math.random = mulberry32(o.seed);
    for (const [k, v] of Object.entries(o.storage ?? {})) w.localStorage.setItem(k, v);
    w.requestAnimationFrame = (cb: FrameRequestCallback) => {
      this.raf.push(cb);
      return this.raf.length;
    };
    Object.defineProperty(w.performance, "now", { value: () => this.now });
    const L = this.layout;
    Object.defineProperty(w, "innerWidth", { get: () => L.width });
    Object.defineProperty(w, "innerHeight", { get: () => L.height });
    Object.defineProperty(w, "devicePixelRatio", { get: () => L.dpr });
    // Layout for the elements the script measures: the canvases span the page; the curve
    // sits in the right column of the tipping-point band (one column below 900 px).
    const size = (el: Element): [number, number] => {
      const id = (el as HTMLElement).id;
      if (id === "road" || id === "trail") return [L.width, 0];
      if (id === "curve") {
        const gutter = Math.max(16, (L.width - 1240) / 2, L.width * 0.04);
        const inner = L.width - 2 * gutter;
        return [L.width <= 900 ? inner : ((inner - 56) * 3) / 5, L.width <= 520 ? 280 : 340];
      }
      return [0, 0];
    };
    Object.defineProperty(w.Element.prototype, "clientWidth", {
      get: function (this: Element) {
        return size(this)[0];
      },
    });
    Object.defineProperty(w.Element.prototype, "clientHeight", {
      get: function (this: Element) {
        return size(this)[1];
      },
    });
    w.HTMLElement.prototype.getBoundingClientRect = () =>
      ({
        left: 0,
        top: 0,
        right: L.width,
        bottom: 0,
        width: L.width,
        height: 0,
        x: 0,
        y: 0,
      }) as DOMRect;
    w.ResizeObserver = class {
      constructor(private cb: ResizeObserverCallback) {}
      observe() {
        page.resizers.push(this.cb);
      }
      unobserve() {}
      disconnect() {}
    } as unknown as typeof ResizeObserver;
    w.matchMedia = (q: string) => {
      const isDark = q.includes("prefers-color-scheme: dark");
      const isReduced = q.includes("prefers-reduced-motion: reduce");
      return {
        get matches() {
          return isDark ? page.dark : isReduced ? page.reduced : false;
        },
        media: q,
        addEventListener: (_t: string, fn: (e: { matches: boolean }) => void) => {
          if (isDark) page.schemeListeners.push(fn);
        },
        removeEventListener() {},
      } as unknown as MediaQueryList;
    };
    // jsdom doesn't compute color-scheme; mirror the page's cascade for :root.
    const real = w.getComputedStyle.bind(w);
    w.getComputedStyle = (el: Element, pseudo?: string | null) => {
      const cs = real(el, pseudo);
      if (el !== w.document.documentElement) return cs;
      const t = el.getAttribute("data-theme");
      const scheme = t === "dark" ? "dark" : t === "light" ? "light" : "light dark";
      return new Proxy(cs, { get: (c, k) => (k === "colorScheme" ? scheme : Reflect.get(c, k)) });
    };
    const recorder = (c: HTMLCanvasElement): Recorder => {
      let r = page.recorders.get(c);
      if (!r) {
        r = new Recorder(c);
        page.recorders.set(c, r);
        const unnamed = [...page.names.values()].filter((n) => n.startsWith("back")).length;
        page.names.set(c, c.id || (unnamed ? `back${unnamed + 1}` : "back"));
      }
      return r;
    };
    w.HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement) {
      return recorder(this).context(page.names) as never;
    } as never;
    // Setting width or height clears a real canvas, so a port that resizes in the wrong place
    // would wipe the trail; log the writes so the goldens see them.
    for (const prop of ["width", "height"] as const) {
      const desc = Object.getOwnPropertyDescriptor(w.HTMLCanvasElement.prototype, prop);
      if (!desc?.set || !desc.get) throw new Error(`jsdom canvas has no ${prop} accessor`);
      const { get, set } = desc;
      Object.defineProperty(w.HTMLCanvasElement.prototype, prop, {
        get,
        set(this: HTMLCanvasElement, v: number) {
          recorder(this).log.push([`=canvas.${prop}`, v]);
          set.call(this, v);
        },
        configurable: true,
      });
    }
  }

  async act(a: Action): Promise<void> {
    const w = this.window;
    const d = w.document;
    if ("frames" in a) {
      for (let i = 0; i < a.frames; i++) {
        this.now += a.ms ?? 50;
        const q = this.raf;
        this.raf = [];
        for (const cb of q) cb(this.now);
      }
    } else if ("click" in a) {
      const el = d.querySelector<HTMLElement>(a.click);
      if (!el) throw new Error(`no element ${a.click}`);
      el.click();
    } else if ("input" in a) {
      const el = d.querySelector<HTMLInputElement>(a.input);
      if (!el) throw new Error(`no element ${a.input}`);
      el.value = a.value;
      el.dispatchEvent(new w.Event("input", { bubbles: true }));
    } else if ("tap" in a) {
      const road = d.getElementById("road");
      if (!road) throw new Error("no #road");
      road.dispatchEvent(
        new w.MouseEvent("click", { clientX: a.tap[0], clientY: a.tap[1], bubbles: true }),
      );
    } else if ("hash" in a) {
      w.location.hash = a.hash;
      await new Promise((r) => setTimeout(r, 20));
    } else if ("resize" in a) {
      this.layout.width = a.resize;
      for (const cb of this.resizers) cb([], {} as ResizeObserver);
    } else if ("scheme" in a) {
      this.dark = a.scheme === "dark";
      for (const fn of this.schemeListeners) fn({ matches: this.dark });
    } else {
      if (a.theme) d.documentElement.setAttribute("data-theme", a.theme);
      else d.documentElement.removeAttribute("data-theme");
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  record(label: string): PageRecord {
    const d = this.window.document;
    const text = Object.fromEntries(
      TEXT_IDS.map((id) => [id, d.getElementById(id)?.textContent ?? null]),
    );
    const pressedIn = (sel: string) =>
      [...d.querySelectorAll(`${sel} button`)].map(
        (b) => `${b.textContent}:${b.getAttribute("aria-pressed")}`,
      );
    const pressed = {
      tabs: pressedIn("#tabs"),
      rate: pressedIn("#rate"),
      unit: pressedIn("#unit"),
      fix: [d.getElementById("fix")?.getAttribute("aria-pressed") ?? "null"],
    };
    const sliders = Object.fromEntries(
      ["flow", "T", "v0"].map((id) => [
        id,
        (d.getElementById(id) as HTMLInputElement | null)?.value ?? "",
      ]),
    );
    const sizes: PageRecord["sizes"] = {};
    for (const c of d.querySelectorAll("canvas")) sizes[c.id] = [c.width, c.height, c.style.height];
    for (const [el] of this.recorders)
      if (!el.isConnected)
        sizes[this.names.get(el) ?? "?"] = [el.width, el.height, el.style.height];
    const canvases: PageRecord["canvases"] = {};
    this.lastLogs = {};
    // Sorted, so the order contexts were first created in doesn't matter.
    const order = [...this.recorders].sort(([a], [b]) =>
      (this.names.get(a) ?? "").localeCompare(this.names.get(b) ?? ""),
    );
    for (const [el, r] of order) {
      const name = this.names.get(el) ?? "?";
      canvases[name] = {
        calls: r.log.length,
        hash: createHash("sha256").update(encodeLog(r.log)).digest("hex"),
      };
      this.lastLogs[name] = r.log;
      r.log = [];
    }
    let unit: string | null = null;
    try {
      unit = this.window.localStorage.getItem("jam-unit");
    } catch {
      unit = "<storage error>";
    }
    return {
      label,
      text,
      pressed,
      sliders,
      sizes,
      hash: this.window.location.hash,
      unit,
      curve: createHash("sha256")
        .update(d.getElementById("curve")?.innerHTML ?? "")
        .digest("hex"),
      canvases,
    };
  }

  /** Static copy and links, checked once per boot. */
  staticText(): { text: string; links: string[]; a11y: string[] } {
    const d = this.window.document;
    // Script and style text is code, not copy; the TS page inlines a different bundle.
    const body = d.body.cloneNode(true) as HTMLElement;
    for (const el of body.querySelectorAll("script, style")) el.remove();
    return {
      text: (body.textContent ?? "").replace(/\s+/g, " ").trim(),
      links: [...d.querySelectorAll("a")].map(
        (a) => `${a.textContent} -> ${a.getAttribute("href")}`,
      ),
      a11y: [
        `lang=${d.documentElement.lang}`,
        `title=${d.title}`,
        ...[...d.querySelectorAll("[role], [aria-label]")].map(
          (el) =>
            `${el.tagName.toLowerCase()}#${el.id} role=${el.getAttribute("role")} label=${el.getAttribute("aria-label")}`,
        ),
      ],
    };
  }

  close(): void {
    this.window.close();
  }
}

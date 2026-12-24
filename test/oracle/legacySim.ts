import { readFileSync } from "node:fs";
import { createContext, runInContext } from "node:vm";
import { legacyPath } from "../helpers/paths";
import type { SimCtor } from "./simDriver";

/** The legacy page's `<script id="sim">`, verbatim. */
export function legacySimSource(): string {
  const html = readFileSync(legacyPath, "utf8");
  const m = html.match(/<script id="sim">([\s\S]*?)<\/script>/);
  if (!m?.[1]) throw new Error('legacy/index.html has no <script id="sim"> block');
  return m[1];
}

export interface LegacySimModule {
  Sim: SimCtor;
  SCENES: Record<string, Record<string, number>>;
  A: number;
  B: number;
  GAP: number;
  CAR: number;
  CYCLE: number;
}

/**
 * Evaluate the sim script in its own vm context. Top-level const/class are lexical bindings,
 * not context properties, so the appended expression hands them back as the completion value.
 */
export function loadLegacySim(): LegacySimModule {
  const code = `${legacySimSource()}\n;({ Sim, SCENES, A, B, GAP, CAR, CYCLE })`;
  return runInContext(code, createContext({}), { filename: "legacy-sim.js" }) as LegacySimModule;
}

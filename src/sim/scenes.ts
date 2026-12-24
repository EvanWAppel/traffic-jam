/** Per-scene parameters, verbatim from the artifact. flow: cars an hour per lane (per km on the loop). */
export interface Scene {
  lanes: number;
  /** 1 for the ring road. */
  loop?: number;
  /** The lane the trail diagram follows. */
  show: number;
  flow: number;
  T: number;
  v0: number;
  a?: number;
  /** Where the bottleneck sits, as a share of the road. */
  at?: number;
  /** Seconds to pre-run before the first frame. */
  pre: number;
  /** On-ramp flow, cars an hour. */
  ramp?: number;
  /** Crash time, seconds. */
  t0?: number;
}

export const SCENES = {
  phantom: { lanes: 2, loop: 1, show: 0, flow: 78, T: 1.0, v0: 25, a: 0.85, pre: 150 },
  ramp: { lanes: 2, show: 1, flow: 1300, T: 1.2, v0: 27, at: 0.66, pre: 92, ramp: 800, a: 1.3 },
  closure: { lanes: 2, show: 0, flow: 1200, T: 1.2, v0: 25, at: 0.74, pre: 92, a: 1.5 },
  crash: { lanes: 3, show: 1, flow: 1600, T: 1.3, v0: 27, at: 0.7, pre: 92, t0: 35 },
  gawk: { lanes: 2, show: 0, flow: 1750, T: 1.3, v0: 27, at: 0.62, pre: 92 },
  light: { lanes: 2, show: 0, flow: 850, T: 1.3, v0: 14, at: 0.72, pre: 92 },
} satisfies Record<string, Scene>;

export type SceneName = keyof typeof SCENES;
export const SCENE_NAMES = Object.keys(SCENES) as SceneName[];

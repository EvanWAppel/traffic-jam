import { describe, expect, it } from "vitest";
import { heat, LANE, mix, smooth, spd } from "../src/ui/color";

describe("display helpers", () => {
  it("converts m/s to mph and km/h", () => {
    expect(spd(10, "mph")).toBeCloseTo(22.37, 2);
    expect(spd(10, "km/h")).toBe(36);
  });

  it("mixes colors with truncation, as the artifact did", () => {
    expect(mix([0, 0, 0], [255, 255, 255], 0.5)).toBe("rgb(127,127,127)");
  });

  it("colors stopped cars red and free cars the lane color", () => {
    expect(heat(0, LANE, 25)).toBe("rgb(255,52,32)");
    expect(heat(9, LANE, 25)).toBe("rgb(242,245,244)");
    // "Slow" is relative to min(v0, 9): at a 5 m/s limit, 5 m/s is free-flowing.
    expect(heat(5, LANE, 5)).toBe("rgb(242,245,244)");
  });

  it("smoothsteps between 0 and 1, clamped", () => {
    expect(smooth(-1)).toBe(0);
    expect(smooth(0.5)).toBe(0.5);
    expect(smooth(2)).toBe(1);
  });
});

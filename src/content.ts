/* Scenario copy, verbatim from the artifact. */
import type { SceneName } from "./sim/scenes";

export interface SceneText {
  tab: string;
  on: string;
  off: string;
  watch: string;
  cause: string;
  cure: string;
}

export const TEXT: Record<SceneName, SceneText> = {
  phantom: {
    tab: "Phantom jam",
    on: "Remove the steady drivers",
    off: "Add a few steady drivers",
    watch:
      "Nothing blocks this road. It is a loop, so cars leaving on the right return on the left. Watch the red bands: cars drive forward, but the jam rolls backward.",
    cause:
      "One driver slows a little. The next reacts late and brakes harder, and the one after that harder still, until someone stops. Cars leave the front of the jam one at a time while new ones join the back, so the jam itself travels backward, at about 12 mph (20 km/h) on real roads.",
    cure: "A steady driver holds one even speed and lets the gap ahead stretch and shrink. The gap soaks up the braking, so the wave has nothing to pass on. Longer following gaps for everyone do the same, if there is road to spare. A jam that has already formed takes a minute or two of road time to fade.",
  },
  ramp: {
    tab: "On-ramp",
    on: "Turn off the ramp signal",
    off: "Turn on a ramp signal",
    watch:
      "The highway flows well until ramp traffic squeezes in. Watch where the red starts: at the merge, then spreading back up the highway behind it.",
    cause:
      "The highway was nearly full before the ramp. Each merging car takes a gap someone was using, and the driver behind brakes to rebuild it. Once drivers are stop-and-go, they leave the merge slower than they reached it, so the queue keeps growing.",
    cure: "A ramp signal lets cars on one at a time. Ramp drivers wait, but the highway stays closer to its peak and moves more people overall. Switched on late, it has to drain the existing queue first.",
  },
  closure: {
    tab: "Closed lane",
    on: "End the detour",
    off: "Detour most of the traffic",
    watch:
      "Two lanes become one at the cones. The queue starts there and its tail grows back up the road. Past the cones, cars speed away freely.",
    cause:
      "One lane cannot carry two lanes of traffic. Everyone who arrives beyond what the open lane can take has to wait, so the queue grows by the difference. Stopping to merge makes it worse, because each car must pull away from a crawl.",
    cure: "Only sending fewer cars than the open lane can carry will shrink the queue. That is why roadworks run at night and detours are signed miles ahead. Taking turns at the cones keeps the queue shorter and calmer but does not add a lane.",
  },
  crash: {
    tab: "Crash",
    on: "Block the lane again",
    off: "Clear the crash",
    watch:
      "A crash blocks one lane of three. Let the queue build, then clear it. The road is open again, yet cars keep joining the back of the jam.",
    cause:
      "Losing one lane costs more than a third of the road, because drivers in the other lanes brake for people cutting in. The queue stores every car that could not get past.",
    cure: "Clear it fast. After the lane opens, the queue releases only from its front, while its tail is still catching new arrivals. That is why you can crawl for ages and find nothing at the end: the cause left long before you came.",
  },
  gawk: {
    tab: "Rubbernecking",
    on: "Take the screen away",
    off: "Put up a screen",
    watch:
      "The crash is off the road and every lane is open. Drivers slow down to look for a few seconds each, and that alone is enough.",
    cause:
      "A lane moves fewer cars when each one passes slowly. A short stretch of slow driving limits the whole road, just like a closed lane. Steep hills, sharp bends and sun glare do this too.",
    cure: "Hide the view or move the wreck out of sight, and drivers hold their speed. The bottleneck disappears at once, then the queue drains from the front.",
  },
  light: {
    tab: "Red light",
    on: "Shorten the green",
    off: "Lengthen the green",
    watch:
      "Each red builds a queue. When the light turns green, the start ripples backward car by car. If the queue does not clear in one green, the next red adds to it.",
    cause:
      "Cars at a light do not leave together. Each waits for the one in front, so the first seconds of every green are lost. When more cars arrive per cycle than one green can release, some wait through two reds, then three.",
    cure: "A longer green spends a smaller share of the time on starting up and releases more cars than arrive. The cross street pays for it with a longer wait.",
  },
};

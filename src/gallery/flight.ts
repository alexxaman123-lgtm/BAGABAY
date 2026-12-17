/** Choreography for the canvas-to-wall move. Pure maths, shared by every artwork and by both directions. */
export interface Pose {
  /** Centre of the canvas, in CSS px from the top left of the stage. */
  x: number; y: number;
  /** CSS px per centimetre of real canvas. */
  scale: number;
  /** Distance between the wall and the back of the canvas, px. */
  lift: number;
  /** Degrees. Positive yaw turns the right-hand edge away from the viewer. */
  yaw: number; pitch: number; roll: number;
  /** 0 = no wall behind the canvas yet, 1 = full shadow on the wall. */
  shadow: number;
}

/** Seconds. Opening: 2.3 s of movement, the room around the canvas from 1 s, details from 2.1 s, finished by 2.95 s. */
export const TIMING = { flight: 2.3, details: 2.1, reveal: .5, stagger: .05, close: 1.25, resize: .9, slide: .95 } as const;

/** The canvas turns all the way round by hand; tilting stays gentle. */
export const TILT = 24;

const clamp = (value: number, low = 0, high = 1) => Math.max(low, Math.min(high, value));
export const smooth = (from: number, to: number, value: number) => { const t = clamp((value - from) / (to - from)); return t * t * (3 - 2 * t); };
/** A single swell that starts and ends at rest. */
const swell = (from: number, to: number, value: number) => Math.sin(Math.PI * clamp((value - from) / (to - from))) ** 2;

/**
 * `progress` 0 is the artwork where it was clicked; 1 is mounted on the wall.
 * The canvas lifts forward, turns far enough to show its wrapped edge, squares up, then closes the last gap to the wall.
 */
export function flightPose(progress: number, start: Pose, end: Pose, viewport: { width: number; height: number }): Pose {
  const t = clamp(progress), travel = smooth(.06, .86, t);
  const side = end.x >= start.x ? 1 : -1;
  // Quadratic curve whose control point sits above the straight line, so the canvas sweeps rather than slides.
  const bendX = (start.x + end.x) / 2 - side * viewport.width * .04;
  // A canvas that already hangs high has no room to rise, so its curve stays level with the middle of the screen.
  const bendY = Math.max(Math.min(start.y, end.y) - viewport.height * .07, viewport.height * .44);
  const along = (a: number, bend: number, b: number) => (1 - travel) ** 2 * a + 2 * (1 - travel) * travel * bend + travel ** 2 * b;
  const forward = Math.min(viewport.width, viewport.height) * .2;
  return {
    x: along(start.x, bendX, end.x),
    y: along(start.y, bendY, end.y),
    scale: start.scale * (end.scale / start.scale) ** smooth(.08, .84, t),
    lift: start.lift + (end.lift - start.lift) * t + forward * smooth(0, .3, t) * (1 - smooth(.6, 1, t)),
    yaw: start.yaw * (1 - smooth(0, .34, t)) + end.yaw * smooth(.7, 1, t) + side * (-50 * swell(.08, .66, t) + 17 * swell(.5, .96, t)),
    pitch: start.pitch * (1 - t) + end.pitch * t + 8 * swell(.1, .8, t),
    roll: start.roll * (1 - t) + end.roll * t - side * 2.2 * swell(.12, .74, t),
    shadow: smooth(.1, .42, t),
  };
}

export interface Region { left: number; top: number; width: number; height: number }

/** The artwork's own proportions at a nominal size: its longer side takes the listed length, nothing is cropped or stretched. */
export function printedSize(ratio: number, nominalWidth: number, nominalHeight: number) {
  return ratio <= 1 ? { width: nominalHeight * ratio, height: nominalHeight } : { width: nominalWidth, height: nominalWidth / ratio };
}
